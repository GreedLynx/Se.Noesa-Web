const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');

const DEFAULT_EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const edgeArg = process.argv.slice(2).find((arg) => !arg.startsWith('--'));
const screenshotDirArg = process.argv.slice(2).find((arg) => arg.startsWith('--screenshot-dir='));
const screenshotDir = screenshotDirArg
    ? path.resolve(screenshotDirArg.slice('--screenshot-dir='.length))
    : (process.env.OWNER_SCREENSHOT_DIR ? path.resolve(process.env.OWNER_SCREENSHOT_DIR) : '');
const edgePath = edgeArg || process.env.EDGE_PATH || DEFAULT_EDGE;

const read = (file) => fs.readFileSync(file, 'utf8');
const fileUrl = (file) => pathToFileURL(path.resolve(file)).href;
const stripPhp = (html) => html.replace(/<\?(?:php|=)[\s\S]*?\?>/g, '');
const inlineCssUrls = (files) => files.map((file) =>
    read(file).replace(/url\((['"]?)(?!data:|https?:)([^)'"\s]+)\1\)/g,
        (_, _q, val) => `url("${fileUrl(path.resolve(path.dirname(file), val))}")`),
).join('\n');

// ---------------------------------------------------------------------------
// 1. Static PHP / HTML / CSS Contract Assertions
// ---------------------------------------------------------------------------
// Memeriksa kontrak markup, CSS, dan isi skrip Owner tanpa membuka browser.
function runStaticContractTests() {
    const ordersPhp = read('public/owner/orders.php');
    assert.match(
        ordersPhp,
        /<button\b[^>]*data-tab="dibatalkan"[^>]*>\s*Dibatalkan\s*<b\b[^>]*id="cancelled-count"[^>]*>0<\/b>\s*<\/button>/,
        'public/owner/orders.php memiliki tombol tab data-tab="dibatalkan" dengan #cancelled-count',
    );
    assert.doesNotMatch(
        ordersPhp,
        /data-st="dibatalkan"/,
        'public/owner/orders.php tidak memakai data-st yang salah',
    );

    const dashboardPhp = read('public/owner/dashboard.php');
    assert.match(
        dashboardPhp,
        /getElementById\('items'\)\.textContent\s*=\s*Number\(data\.items\)\.toLocaleString\('id-ID'\)\s*\+\s*' Porsi'/,
        'public/owner/dashboard.php memakai suffix Porsi pada #items',
    );
    assert.doesNotMatch(
        dashboardPhp,
        /getElementById\('items'\)\.textContent[^;]*' Item'/,
        'public/owner/dashboard.php tidak lagi memakai suffix Item pada #items',
    );
    assert.match(
        dashboardPhp,
        /<small id="l2">KUANTITAS PAX<\/small>/,
        'public/owner/dashboard.php mempertahankan KUANTITAS PAX (Keputusan #13 PENDING)',
    );

    const productsPhp = read('public/owner/products.php');
    assert.match(
        productsPhp,
        /topbar\('Produk & Kuota'\)/,
        'public/owner/products.php memanggil topbar(\'Produk & Kuota\') tanpa entity HTML ganda',
    );
    assert.doesNotMatch(
        productsPhp,
        /topbar\('Produk &amp; Kuota'\)/,
        'public/owner/products.php tidak memanggil topbar(\'Produk &amp; Kuota\')',
    );

    const appCss = read('public/assets/css/app.css');
    const ownerCss = read('public/owner/assets/owner.css');
    assert.match(appCss, /\.btn-ic\s*\{[^}]*flex:\s*none;/, 'app.css memiliki .btn-ic { flex: none; }');
    assert.match(
        ownerCss,
        /body\[data-page="detail"\]\s+#order-detail\s+\.jd\.jd-schedule\s*\{[^}]*margin-top:\s*14px;/,
        'owner.css memiliki aturan .jd.jd-schedule ter-scope di #order-detail',
    );
    for (const selector of [
        'body[data-page="orders"] .owner-order-badges',
        'body[data-page="orders"] .owner-reschedule-tag',
        'body[data-page="orders"] .owner-cancellation-summary',
        'body[data-page="detail"] #order-detail .owner-reschedule',
        'body[data-page="detail"] #order-detail .owner-reschedule-reason',
        'body[data-page="detail"] #order-detail .owner-reschedule-note',
        'body[data-page="detail"] #order-detail .owner-cancellation',
        'body[data-page="detail"] #order-detail .owner-cancellation-eyebrow',
        'body[data-page="detail"] #order-detail .owner-cancellation-note',
        'body[data-page="detail"] #order-detail .owner-cancellation-review.is-reviewed',
        'body[data-page="detail"] #order-detail .owner-cancellation-review.is-unreviewed',
    ]) {
        assert.ok(ownerCss.includes(selector), `owner.css memuat selector ter-scope: ${selector}`);
    }

    const appJs = read('public/assets/js/app.js');
    assert.doesNotMatch(appJs, /Centang setiap menu/, 'app.js tidak lagi memuat teks instruksi checklist');
    assert.doesNotMatch(appJs, /data-item-check/, 'app.js tidak lagi memuat atribut data-item-check');
    assert.doesNotMatch(appJs, /action:\s*["']check_item["']/, 'app.js tidak lagi memuat handler check_item');
    assert.doesNotMatch(appJs, /Offline \(dicatat owner\)/, 'app.js tidak lagi memuat label Offline (dicatat owner)');
    console.log('PASS: Kontrak statis PHP/HTML/CSS/JS Owner valid');
}

// ---------------------------------------------------------------------------
// 2. VM Unit Tests on public/assets/js/app.js
// ---------------------------------------------------------------------------
// Membuat elemen DOM tiruan untuk menjalankan skrip Owner di VM.
function makeEl(initial = {}) {
    const classes = new Set();
    return Object.assign({
        innerHTML: '',
        textContent: '',
        value: '',
        hidden: false,
        disabled: false,
        dataset: {},
        style: {},
        inert: false,
        classList: {
            add: (...c) => c.forEach((x) => classes.add(x)),
            remove: (...c) => c.forEach((x) => classes.delete(x)),
            toggle: (c, force) => (force === undefined ? (classes.has(c) ? classes.delete(c) : classes.add(c)) : (force ? classes.add(c) : classes.delete(c))),
            contains: (c) => classes.has(c),
        },
        querySelector: () => null,
        querySelectorAll: () => [],
        addEventListener: () => {},
        removeEventListener: () => {},
        setAttribute: () => {},
    }, initial);
}

// Menjalankan skenario interaksi Owner memakai DOM dan API tiruan.
async function runVmTests() {
    const appSource = read('public/assets/js/app.js');
    // Hapus eksekusi auto-init di baris terakhir agar PAGES bisa dipanggil per skenario uji.
    const initMarker = '\n(page === "login" || page === "register"';
    const initIdx = appSource.lastIndexOf(initMarker);
    assert.notEqual(initIdx, -1, 'Auto-init marker di akhir app.js ditemukan');
    const testableSource = appSource.slice(0, initIdx);

    const elements = new Map();
    const tabButtons = ['semua', 'pembayaran', 'validasi', 'proses', 'selesai', 'ditolak', 'dibatalkan']
        .map((tab) => makeEl({ dataset: { tab } }));
    const getEl = (selector) => {
        if (!elements.has(selector)) elements.set(selector, makeEl());
        return elements.get(selector);
    };

    const requests = [];
    let ordersPayload = {
        counts: { total: 4, payment: 1, pending: 1, processing: 1, completed: 0, rejected: 0, cancelled: 1 },
        capacity: { kapasitas: 120, pakai: 45 },
        items: [],
    };
    let detailPayload = {};

    const context = {
        console,
        URL,
        URLSearchParams,
        FormData,
        Intl,
        Date,
        Number,
        String,
        Array,
        Object,
        Math,
        Boolean,
        JSON,
        Promise,
        setTimeout: (fn) => fn,
        clearTimeout: () => {},
        requestAnimationFrame: (fn) => fn(),
        confirm: () => true,
        matchMedia: () => ({ matches: true }),
        addEventListener: () => {},
        location: { pathname: '/owner/orders.php', search: '', href: 'http://localhost/owner/orders.php', reload() {} },
        window: { innerWidth: 1280, addEventListener() {} },
        document: {
            body: { dataset: { page: 'orders', role: 'owner' }, classList: makeEl().classList },
            querySelector: (selector) => {
                if (selector === 'meta[name="csrf-token"]') return { content: 'owner-vm-csrf' };
                if (selector === '#detail-actions') return null;
                if (selector === '#quota-date') return null;
                return getEl(selector);
            },
            querySelectorAll: (selector) => {
                if (selector === '#order-tabs button') return tabButtons;
                return [];
            },
            addEventListener: () => {},
        },
        fetch: async (url) => {
            requests.push(String(url));
            const payload = String(url).includes('?id=') ? detailPayload : ordersPayload;
            return { ok: true, status: 200, json: async () => payload };
        },
    };

    vm.createContext(context);
    vm.runInContext(testableSource + '\nthis.__PAGES = PAGES;', context);

    // 2A. Test PAGES.orders()
    ordersPayload = {
        counts: { total: 7, payment: 1, pending: 1, processing: 2, completed: 1, rejected: 1, cancelled: 1 },
        capacity: { kapasitas: 150, pakai: 60 },
        items: [
            {
                id: 101,
                kode: 'ORD-<script>alert(1)</script>',
                sumber: 'offline',
                reschedule_pending: true,
                status: 'diproses',
                nama_pemesan: '<b>Rina</b>',
                keterangan: 'Catatan <img src=x onerror=alert(1)>',
                tgl_kirim: '2030-11-25T12:00:00+07:00',
                total: 350000,
                created_at: '2030-11-18T09:00:00+07:00',
                status_updated_at: '2030-11-18T10:00:00+07:00',
            },
            {
                id: 102,
                kode: 'ORD-102',
                sumber: 'online',
                reschedule_pending: false,
                status: 'dibatalkan',
                nama_pemesan: 'Budi Santoso',
                keterangan: '[Dine-in] Ruang Tengah',
                tgl_kirim: '2030-11-26T14:00:00+07:00',
                total: 200000,
                created_at: '2030-11-18T08:00:00+07:00',
                cancellation_source: 'pelanggan',
                cancelled_at: '2030-11-18T09:30:00+07:00',
                reviewed_at: null,
            },
            {
                id: 103,
                kode: 'ORD-103',
                sumber: 'online',
                reschedule_pending: false,
                status: 'dibatalkan',
                nama_pemesan: 'Siti',
                keterangan: '',
                tgl_kirim: '2030-11-27T11:00:00+07:00',
                total: 150000,
                created_at: '2030-11-18T07:00:00+07:00',
                cancellation_source: 'otomatis',
                cancelled_at: '2030-11-18T08:00:00+07:00',
                reviewed_at: '2030-11-18T12:00:00+07:00',
            },
        ],
    };

    const flush = () => new Promise((resolve) => setImmediate(resolve));
    context.__PAGES.orders();
    await flush();

    assert.equal(getEl('#all-count').textContent, 7);
    assert.equal(getEl('#cancelled-count').textContent, 1);
    assert.equal(getEl('#owner-quota-capacity').textContent, '150');
    assert.equal(getEl('#owner-quota-used').textContent, '60');
    assert.equal(getEl('#owner-quota-remaining').textContent, '90');

    const listHtml = getEl('#order-list').innerHTML;
    assert.ok(!listHtml.includes('Â·'), 'Order list has no mojibake');
    assert.match(listHtml, /class="owner-source">Offline<\/i>/);
    assert.match(listHtml, /class="owner-order-badges"/);
    assert.match(listHtml, /class="owner-reschedule-tag">Menunggu konfirmasi jadwal<\/span>/);
    assert.match(listHtml, /class="owner-cancellation-summary"/);
    assert.match(listHtml, /Dibatalkan oleh pelanggan/);
    assert.match(listHtml, /Otomatis · 1 jam tanpa bukti bayar/);
    assert.match(listHtml, /Belum ditinjau/);
    assert.match(listHtml, /Sudah ditinjau/);
    assert.match(listHtml, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
    assert.doesNotMatch(listHtml, /<script>/);
    assert.doesNotMatch(listHtml, /<img src=x/);

    // Klik tab dibatalkan
    const cancelBtn = tabButtons.find((b) => b.dataset.tab === 'dibatalkan');
    cancelBtn.onclick();
    await flush();
    assert.ok(requests.at(-1).includes('tab=dibatalkan'), 'Klik tab dibatalkan memanggil api dengan tab=dibatalkan');

    ordersPayload.counts.completed = 2;
    ordersPayload.items = [
        { id: 103, kode: 'ORD-103', nama_pemesan: 'Rina', status: 'selesai' },
        { id: 104, kode: 'ORD-104', nama_pemesan: 'Budi', status: 'diterima' },
    ];
    tabButtons.find((button) => button.dataset.tab === 'selesai').onclick();
    await flush();
    assert.match(requests.at(-1), /tab=selesai/);
    assert.equal(getEl('#completed-count').textContent, 2);
    assert.match(getEl('#order-list').innerHTML, />Selesai<\/span>/);
    assert.match(getEl('#order-list').innerHTML, />✓ Diterima<\/span>/);

    // 2B. Test PAGES.detail() - Cancelled + Reschedule pending + Offline + XSS
    getEl('#order-detail').dataset.id = '42';
    detailPayload = {
        id: 42,
        kode: 'ORD-42',
        status: 'dibatalkan',
        sumber: 'offline',
        akun_pemesan: 'akun_budi',
        nama_pemesan: 'Budi <script>x</script>',
        telepon_penerima: '081234567890',
        alamat_pengiriman: 'Jl. Melati No. 10',
        keterangan: 'Tolong pisah sambal',
        tgl_kirim: '2030-11-28T13:30:00+07:00',
        created_at: '2030-11-18T08:00:00+07:00',
        status_updated_at: '2030-11-18T10:00:00+07:00',
        total: 180000,
        nama_pembayar: 'Budi',
        bukti_bayar: 'uploads/payments/bukti.jpg',
        cancellation_source: 'pelanggan',
        status_before_cancel: 'diproses',
        cancelled_at: '2030-11-18T10:00:00+07:00',
        production_stop_required: true,
        reviewed_at: '2030-11-18T11:30:00+07:00',
        reviewed_by_name: 'Admin <Sari>',
        reschedule_offer: {
            id: 9,
            status_tawaran: 'menunggu',
            tanggal_asal: '2030-11-25',
            tanggal_usulan: '2030-11-28',
            alasan: 'Dapur penuh <script>alert(2)</script>',
            berlaku_sampai: '2030-11-19T18:00:00+07:00',
        },
        menu: [
            { item_id: 1, nama: 'Nasi Kuning', qty: 6, harga: 30000, subtotal: 180000, sudah_dicek: true },
        ],
        foto_kiriman_list: [],
    };
    await context.__PAGES.detail();
    const detailHtml = getEl('#order-detail').innerHTML;

    assert.match(detailHtml, /Offline \(dicatat Admin\)/);
    assert.doesNotMatch(detailHtml, /Offline \(dicatat owner\)/);
    assert.match(detailHtml, /<span>Akun pemesan<\/span><b>akun_budi<\/b>/);
    assert.match(detailHtml, /<span>Jenis pesanan<\/span><b>Delivery \/ Diantar<\/b>/);
    assert.match(detailHtml, /<span>Nama penerima<\/span>/);
    assert.match(detailHtml, /<span>Alamat pengiriman<\/span><b>Jl\. Melati No\. 10<\/b>/);
    assert.match(detailHtml, /class="jd jd-created"/);
    assert.match(detailHtml, /class="jd jd-schedule"><span>Jadwal pengiriman<\/span>/);

    // Read-only reschedule card assertions
    assert.match(detailHtml, /class="dbox owner-reschedule"/);
    assert.match(detailHtml, /Tawaran jadwal pengganti/);
    assert.match(detailHtml, /Menunggu/);
    assert.match(detailHtml, /Tanggal asal/);
    assert.match(detailHtml, /Tanggal usulan/);
    assert.match(detailHtml, /Berlaku sampai/);
    assert.match(detailHtml, /Dapur penuh &lt;script&gt;alert\(2\)&lt;\/script&gt;/);
    assert.match(detailHtml, /Menunggu jawaban pelanggan\. Produksi dijeda sementara sampai pelanggan menanggapi\./);

    // Read-only cancellation card assertions
    assert.match(detailHtml, /class="dbox owner-cancellation"/);
    assert.match(detailHtml, /Pembatalan pesanan/);
    assert.match(detailHtml, /Dibatalkan oleh pelanggan/);
    assert.match(detailHtml, /Sedang diproses/);
    assert.match(detailHtml, /Prioritas: hentikan persiapan\/pengiriman/);
    assert.match(detailHtml, /Sudah ditinjau oleh <b>Admin &lt;Sari&gt;<\/b>/);

    // Read-only / no checklist / no mutation controls
    assert.doesNotMatch(detailHtml, /Centang setiap menu/);
    assert.doesNotMatch(detailHtml, /<input\b[^>]*type="checkbox"/);
    assert.doesNotMatch(detailHtml, /data-item-check/);
    assert.doesNotMatch(detailHtml, /review_cancellation|offer_reschedule|accept_reschedule|reject_reschedule/);
    assert.doesNotMatch(detailHtml, /<button\b|<form\b/);
    assert.doesNotMatch(detailHtml, /<script>/);

    // 2C. Test PAGES.detail() - [Dine-in] + diproses + legacy unreviewed cancellation fallback
    detailPayload = {
        id: 43,
        kode: 'ORD-43',
        status: 'diproses',
        sumber: 'online',
        akun_pemesan: 'dinein_guest',
        nama_pemesan: 'Tamu VIP',
        telepon_penerima: '08111111111',
        alamat_pengiriman: 'Tidak boleh tampil',
        keterangan: '[Dine-in] Meja 4',
        tgl_kirim: '2030-11-30T19:00:00+07:00',
        created_at: '2030-11-18T08:00:00+07:00',
        total: 240000,
        reschedule_offer: {
            status_tawaran: 'diterima',
            tanggal_asal: '2030-11-28',
            tanggal_usulan: '2030-11-30',
            alasan: 'Permintaan tamu',
            berlaku_sampai: '2030-11-20T12:00:00+07:00',
            ditanggapi_at: '2030-11-19T09:00:00+07:00',
        },
        menu: [{ item_id: 2, nama: 'Ayam Bakar', qty: 8, harga: 30000, subtotal: 240000, sudah_dicek: false }],
        foto_kiriman_list: [],
    };
    await context.__PAGES.detail();
    const dineInHtml = getEl('#order-detail').innerHTML;
    assert.match(dineInHtml, /Dine-in \(Makan di tempat\)/);
    assert.match(dineInHtml, /<span>Nama tamu<\/span><b>Tamu VIP<\/b>/);
    assert.match(dineInHtml, /class="jd jd-schedule"><span>Jadwal Dine-in<\/span>/);
    assert.doesNotMatch(dineInHtml, /Alamat pengiriman/);
    assert.doesNotMatch(dineInHtml, /Tidak boleh tampil/);
    assert.doesNotMatch(dineInHtml, /id="dispatch-photo-form"/, 'Owner tidak mendapat form upload dispatch photo');
    assert.doesNotMatch(dineInHtml, /Centang setiap menu|<input\b[^>]*type="checkbox"|data-item-check/);
    assert.match(dineInHtml, /Ditanggapi pada/);
    assert.doesNotMatch(dineInHtml, /Produksi dijeda sementara/);

    // 2D. Legacy unreviewed cancellation
    detailPayload = {
        id: 44,
        kode: 'ORD-44',
        status: 'dibatalkan',
        sumber: 'online',
        nama_pemesan: 'Lama',
        tgl_kirim: '2030-11-30T10:00:00+07:00',
        created_at: '2030-11-18T08:00:00+07:00',
        total: 100000,
        cancellation_source: null,
        status_before_cancel: null,
        cancelled_at: null,
        reviewed_at: null,
        menu: [],
    };
    await context.__PAGES.detail();
    const legacyCancelHtml = getEl('#order-detail').innerHTML;
    assert.match(legacyCancelHtml, /Sumber belum tercatat \(data lama\)/);
    assert.match(legacyCancelHtml, /Waktu status tercatat/);
    assert.match(legacyCancelHtml, /Belum tercatat \(data lama\)/);
    assert.match(legacyCancelHtml, /class="owner-cancellation-review is-unreviewed">Belum ditinjau oleh Admin\.<\/p>/);

    detailPayload = {
        id: 42, kode: 'ORD-42', status: 'selesai', sumber: 'online', akun_pemesan: 'rinase',
        status_updated_at: '2030-11-18T18:30:00Z', bukti_bayar: 'uploads/payments/proof.jpg',
        foto_kiriman_list: ['uploads/dispatch/dispatch-42.jpg'],
    };
    await context.__PAGES.detail();
    assert.match(getEl('#order-detail').innerHTML, /Menunggu konfirmasi penerimaan/);
    for (const settings of [
        { sumber: 'offline', akun_pemesan: 'rinase' },
        { sumber: 'online', akun_pemesan: null },
        { sumber: 'online', akun_pemesan: 'Nama pemesan', can_confirm_received: false },
    ]) {
        Object.assign(detailPayload, settings);
        await context.__PAGES.detail();
        assert.doesNotMatch(getEl('#order-detail').innerHTML, /Menunggu konfirmasi penerimaan/);
    }
    detailPayload.status = 'diterima';
    await context.__PAGES.detail();
    const receivedHtml = getEl('#order-detail').innerHTML;
    assert.match(receivedHtml, />✓ Diterima<\/span>/);
    assert.match(receivedHtml, /Dikonfirmasi pelanggan<\/span><b>19 Nov 2030,? 01[.:]30 WIB/);
    assert.match(receivedHtml, /api\/proof\.php\?order=42/);
    assert.match(receivedHtml, /dispatch-42\.jpg/);
    assert.doesNotMatch(receivedHtml, /Menunggu konfirmasi penerimaan|<form\b|data-order-action|data-item-check/);

    console.log('PASS: VM test PAGES.orders() dan PAGES.detail() Owner read-only lulus');
}

// ---------------------------------------------------------------------------
// 3. Edge Headless Browser Checks (1280x900 & 390x900)
// ---------------------------------------------------------------------------
// Menyiapkan satu halaman HTML sementara lalu membukanya untuk pemeriksaan Edge.
function runEdgeFixture({ name, page, role, baseHref, markup, styles, bodyAttrs = '', scriptCode = '', width, height = 900, screenshotPath = '', tmpDir }) {
    const frame = `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="csrf-token" content="edge-test"><base href="${baseHref}"><style>${styles}\n.rise{animation:none;opacity:1}</style></head><body data-page="${page}" ${bodyAttrs}>${markup}<script>window.fixtureErrors=[];window.addEventListener('unhandledrejection',e=>fixtureErrors.push(String(e.reason)));window.addEventListener('error',e=>fixtureErrors.push(e.message));</script><script>${scriptCode}</script></body></html>`;
    const htmlFile = path.join(tmpDir, `${name}-${width}.html`);
    const frameWrapper = `<!doctype html><html><body style="margin:0"><iframe title="Fixture ${name}" style="border:0;width:${width}px;height:${height}px" srcdoc="${frame.replaceAll('&', '&amp;').replaceAll('"', '&quot;')}"></iframe></body></html>`;
    fs.writeFileSync(htmlFile, frameWrapper);

    const args = [
        '--headless',
        '--disable-gpu',
        '--no-first-run',
        '--no-default-browser-check',
        '--allow-file-access-from-files',
        `--user-data-dir=${path.join(tmpDir, 'edge-profile')}`,
        `--window-size=${Math.max(width, 500)},${height}`,
        '--virtual-time-budget=2500',
        '--dump-dom',
    ];
    if (screenshotPath) {
        fs.mkdirSync(path.dirname(screenshotPath), { recursive: true });
        args.push(`--screenshot=${screenshotPath}`);
    }
    const result = spawnSync(edgePath, [...args, pathToFileURL(htmlFile).href], { encoding: 'utf8', timeout: 30000 });
    assert.equal(result.status, 0, result.error?.message || result.stderr || `Edge exit ${result.status}`);
    const dataResult = result.stdout.match(/data-result="([^"]*)"/)?.[1];
    assert.equal(dataResult, 'PASS', `${name} ${width}x${height}: ${result.stdout.slice(-1600)}`);
    console.log(`PASS: Edge ${name} ${width}x${height}`);
}

// Menggabungkan markup halaman Owner dengan layout dan skrip sesuai jenis halaman.
function buildOwnerMarkup(pageFile, pageName, backButton = false) {
    const layout = read('public/owner/partials/layout.php');
    const headerStart = layout.indexOf('<header class="top rise">');
    const mainEnd = layout.indexOf('</main>');
    let headerChunk = layout.slice(headerStart, layout.indexOf('<?php if (in_array'));
    headerChunk = headerChunk
        .replace(/<\?php if \(\$back\): \?>([\s\S]*?)<\?php endif; \?>/, backButton ? '$1' : '')
        .replace('<?= htmlspecialchars($title, ENT_QUOTES, \'UTF-8\') ?>', pageName === 'orders' ? 'Pesanan' : 'Detail Pesanan')
        .replace('<?= htmlspecialchars($todayText, ENT_QUOTES, \'UTF-8\') ?>', 'Senin, 1 Desember 2026');

    const datePanel = pageName === 'orders'
        ? (layout.match(/<section class="date-panel"[\s\S]*?<\/section>/)[0]
            + layout.match(/<section class="owner-quota-summary[\s\S]*?<\/section>/)[0])
            .replace(/value="[^"]*"/, 'value="2030-11-28"')
        : '';

    const pageBody = stripPhp(read(pageFile).slice(read(pageFile).indexOf('?>') + 2));
    const navStart = layout.indexOf('<nav class="nav"');
    const navHtml = stripPhp(layout.slice(navStart, mainEnd)
        .replace(/<\?php foreach[\s\S]*?\?>([\s\S]*?)<\?php endforeach; \?>/,
            '<a href="dashboard.php"><span class="ui-icon icon-dashboard" aria-hidden="true"></span><span>Dashboard</span></a>' +
            '<a href="orders.php" class="on"><span class="ui-icon icon-pesanan" aria-hidden="true"></span><span>Pesanan</span></a>' +
            '<a href="products.php"><span class="ui-icon icon-produk" aria-hidden="true"></span><span>Produk</span></a>'));

    const bodyCloseIdx = layout.indexOf('</body>');
    const footerTail = stripPhp(layout.slice(mainEnd, bodyCloseIdx === -1 ? undefined : bodyCloseIdx));
    const cleanedTail = footerTail.replace(/<script src=[\s\S]*?<\/script>/g, '');
    return `<main class="app">${headerChunk}${datePanel}${pageBody}${navHtml}${cleanedTail}`.replace('data-id=""', 'data-id="42"');
}

// Menjalankan seluruh skenario browser Owner pada Edge headless.
function runBrowserTests() {
    assert.ok(fs.existsSync(edgePath), `Browser Edge tidak ditemukan di ${edgePath}`);
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'senoesa-owner-edge-'));
    try {
        const ownerCss = inlineCssUrls([
            'public/assets/css/app.css',
            'public/owner/assets/owner.css',
            'public/assets/component/icons.css',
            'public/assets/css/date-picker.css',
        ]);
        const authCss = inlineCssUrls([
            'public/assets/css/app.css',
            'public/assets/component/icons.css',
        ]);
        const ownerBase = fileUrl('public/owner/') + '/';
        const publicBase = fileUrl('public/') + '/';
        const appJs = read('public/assets/js/app.js');

        const ordersMock = `
            const ordersData = {
                semua: {
                    counts: { total: 3, payment: 1, pending: 0, processing: 1, completed: 0, rejected: 0, cancelled: 1 },
                    capacity: { kapasitas: 150, pakai: 50 },
                    items: [
                        { id: 10, kode: 'ORD-10', sumber: 'offline', reschedule_pending: true, status: 'diproses', nama_pemesan: 'Dewi', keterangan: 'Tanpa sambal', tgl_kirim: '2030-11-28T12:00:00+07:00', total: 240000, created_at: '2030-11-18T08:00:00+07:00' },
                        { id: 11, kode: 'ORD-11', sumber: 'online', reschedule_pending: false, status: 'dibatalkan', nama_pemesan: 'Budi', keterangan: '[Dine-in] Meja 2', tgl_kirim: '2030-11-29T18:00:00+07:00', total: 180000, created_at: '2030-11-18T09:00:00+07:00', cancellation_source: 'pelanggan', cancelled_at: '2030-11-18T09:45:00+07:00', reviewed_at: null }
                    ]
                },
                dibatalkan: {
                    counts: { total: 3, payment: 1, pending: 0, processing: 1, completed: 0, rejected: 0, cancelled: 1 },
                    capacity: { kapasitas: 150, pakai: 50 },
                    items: [
                        { id: 11, kode: 'ORD-11', sumber: 'online', reschedule_pending: false, status: 'dibatalkan', nama_pemesan: 'Budi', keterangan: '[Dine-in] Meja 2', tgl_kirim: '2030-11-29T18:00:00+07:00', total: 180000, created_at: '2030-11-18T09:00:00+07:00', cancellation_source: 'pelanggan', cancelled_at: '2030-11-18T09:45:00+07:00', reviewed_at: null }
                    ]
                }
            };
            window.fetch = async (url) => {
                const tab = new URL(String(url), 'http://localhost/owner/').searchParams.get('tab') || 'semua';
                return { ok: true, status: 200, json: async () => ordersData[tab] || ordersData.semua };
            };
        `;

        const ordersCheck = `
            ${ordersMock}
            ${appJs}
            const fail = (ok, msg) => { if (!ok) throw Error(msg); };
            window.addEventListener('load', () => setTimeout(async () => {
                try {
                    fail(document.querySelector('#cancelled-count').textContent === '1', 'Counter tab dibatalkan terisi 1');
                    const quotaSummary = document.querySelector('#quota-summary');
                    fail(!!quotaSummary && quotaSummary.querySelectorAll('.owner-quota-metric').length === 3, 'Ringkasan kuota memiliki tiga metrik');
                    fail(document.querySelector('#owner-quota-capacity').textContent === '150', 'Kapasitas tampil');
                    fail(document.querySelector('#owner-quota-used').textContent === '50', 'Kuota terpakai tampil');
                    fail(document.querySelector('#owner-quota-remaining').textContent === '100', 'Sisa kapasitas tampil');
                    fail(!document.querySelector('#order-list').innerHTML.includes('Â·'), 'Daftar bebas mojibake');
                    fail(!!document.querySelector('.owner-reschedule-tag'), 'Badge reschedule_pending tampil');
                    document.querySelector('button[data-tab="dibatalkan"]').click();
                    await new Promise((r) => setTimeout(r, 80));
                    const summary = document.querySelector('.owner-cancellation-summary');
                    fail(!!summary && summary.textContent.includes('Dibatalkan oleh pelanggan'), 'Tab Dibatalkan memuat ringkasan pembatalan');
                    const bodyKids = [...document.body.children].map(el => el.tagName + '#' + el.id + '.' + el.className + '(l=' + Math.round(el.getBoundingClientRect().left) + ',r=' + Math.round(el.getBoundingClientRect().right) + ',sw=' + el.scrollWidth + ',pos=' + getComputedStyle(el).position + ')');
                    fail(document.documentElement.scrollWidth <= window.innerWidth, 'Orders bebas overflow horizontal (sw=' + document.documentElement.scrollWidth + ', iw=' + window.innerWidth + ', kids=' + bodyKids.join('|') + ')');
                    fail(!fixtureErrors.length, 'Tidak ada JS error: ' + fixtureErrors.join(', '));
                    parent.document.body.dataset.result = 'PASS';
                } catch (err) {
                    parent.document.body.dataset.result = 'FAIL: ' + err.message;
                }
            }, 150));
        `;

        const ordersMarkup = buildOwnerMarkup('public/owner/orders.php', 'orders', false);
        for (const width of [1280, 390]) {
            runEdgeFixture({
                name: 'owner-orders',
                page: 'orders',
                bodyAttrs: 'data-role="owner"',
                baseHref: ownerBase,
                markup: ordersMarkup,
                styles: ownerCss,
                scriptCode: ordersCheck,
                width,
                tmpDir,
            });
        }

        const detailMock = `
            window.fetch = async () => ({
                ok: true,
                status: 200,
                json: async () => ({
                    id: 42,
                    kode: 'ORD-042',
                    status: 'dibatalkan',
                    sumber: 'offline',
                    akun_pemesan: 'pelanggan_uji',
                    nama_pemesan: 'Siti Rahmawati',
                    telepon_penerima: '081298765432',
                    alamat_pengiriman: 'Jl. Merdeka No. 12, Jakarta',
                    keterangan: 'Kirim sebelum jam makan siang',
                    tgl_kirim: '2030-11-29T11:30:00+07:00',
                    created_at: '2030-11-18T08:15:00+07:00',
                    status_updated_at: '2030-11-18T10:20:00+07:00',
                    total: 320000,
                    nama_pembayar: 'Siti Rahmawati',
                    bukti_bayar: '',
                    cancellation_source: 'pelanggan',
                    status_before_cancel: 'diproses',
                    cancelled_at: '2030-11-18T10:20:00+07:00',
                    production_stop_required: true,
                    reviewed_at: '2030-11-18T11:05:00+07:00',
                    reviewed_by_name: 'Admin Ayu',
                    reschedule_offer: {
                        status_tawaran: 'menunggu',
                        tanggal_asal: '2030-11-25',
                        tanggal_usulan: '2030-11-29',
                        alasan: 'Tanggal asal mendekati hari libur operasional dapur.',
                        berlaku_sampai: '2030-11-20T17:00:00+07:00',
                    },
                    menu: [
                        { item_id: 1, nama: 'Nasi Kuning Komplit', qty: 8, harga: 25000, subtotal: 200000, sudah_dicek: true },
                        { item_id: 2, nama: 'Ayam Bakar Madu', qty: 4, harga: 30000, subtotal: 120000, sudah_dicek: false },
                    ],
                                foto_kiriman_list: [],
                }),
            });
        `;

        const detailCheck = `
            ${detailMock}
            ${appJs}
            const fail = (ok, msg) => { if (!ok) throw Error(msg); };
            window.addEventListener('load', () => setTimeout(() => {
                try {
                    const btnIc = document.querySelector('.btn-ic');
                    fail(!!btnIc, 'Tombol .btn-ic tersedia');
                    const btnBox = btnIc.getBoundingClientRect();
                    const btnStyle = getComputedStyle(btnIc);
                    fail(Math.abs(btnBox.width - 42) < 0.5 && Math.abs(btnBox.height - 42) < 0.5, '.btn-ic berukuran 42x42 (' + btnBox.width + 'x' + btnBox.height + ')');
                    fail(btnStyle.flexShrink === '0', '.btn-ic flexShrink === 0 (' + btnStyle.flexShrink + ')');

                    const createdRow = document.querySelector('#order-detail .jd-created');
                    const scheduleRow = document.querySelector('#order-detail .jd.jd-schedule');
                    fail(!!createdRow && !!scheduleRow, 'Baris .jd-created dan .jd.jd-schedule tersedia');
                    const schedStyle = getComputedStyle(scheduleRow);
                    fail(parseFloat(schedStyle.marginTop) >= 14 && parseFloat(schedStyle.paddingTop) >= 10, '.jd-schedule memiliki margin-top dan padding-top pemisah');
                    fail(scheduleRow.getBoundingClientRect().top > createdRow.getBoundingClientRect().bottom, '.jd-schedule berada di bawah Dibuat');

                    const detailEl = document.querySelector('#order-detail');
                    fail(!!detailEl.querySelector('.owner-reschedule'), 'Kartu .owner-reschedule tampil');
                    fail(!!detailEl.querySelector('.owner-cancellation'), 'Kartu .owner-cancellation tampil');
                    fail(detailEl.textContent.includes('Offline (dicatat Admin)'), 'Label Offline (dicatat Admin) tampil');
                    fail(detailEl.textContent.includes('pelanggan_uji'), 'Akun pemesan tampil');
                    fail(detailEl.querySelectorAll('input[type="checkbox"]').length === 0, 'Nol checkbox pada detail Owner');
                    fail(!detailEl.textContent.includes('Centang setiap menu'), 'Tidak ada teks Centang setiap menu');
                    fail(detailEl.querySelectorAll('button, form').length === 0, 'Detail Owner read-only tanpa tombol/form mutasi');
                    fail(document.documentElement.scrollWidth <= document.documentElement.clientWidth, 'Order detail bebas overflow horizontal');
                    fail(!fixtureErrors.length, 'Tidak ada JS error: ' + fixtureErrors.join(', '));
                    parent.document.body.dataset.result = 'PASS';
                } catch (err) {
                    parent.document.body.dataset.result = 'FAIL: ' + err.message;
                }
            }, 150));
        `;

        const detailMarkup = buildOwnerMarkup('public/owner/order-detail.php', 'detail', true);
        for (const width of [1280, 390]) {
            const shot = screenshotDir ? path.join(screenshotDir, `owner-order-detail-${width}.png`) : '';
            runEdgeFixture({
                name: 'owner-order-detail',
                page: 'detail',
                bodyAttrs: 'data-role="owner"',
                baseHref: ownerBase,
                markup: detailMarkup,
                styles: ownerCss,
                scriptCode: detailCheck,
                width,
                screenshotPath: shot,
                tmpDir,
            });
        }

        // Login regression check
        const loginRaw = read('public/login.php');
        const loginMarkup = `<main class="app auth">${stripPhp(loginRaw.slice(loginRaw.indexOf('<section'), loginRaw.lastIndexOf('<?php foot')))}</main>`;
        const loginCheck = `
            const fail = (ok, msg) => { if (!ok) throw Error(msg); };
            window.addEventListener('load', () => {
                try {
                    const app = document.querySelector('.app.auth');
                    const hero = document.querySelector('.hero');
                    const sheet = document.querySelector('.sheet');
                    const logo = document.querySelector('.auth-logo');
                    fail(!!app && !!hero && !!sheet && !!logo, 'Elemen auth login tersedia');
                    fail(logo.getBoundingClientRect().height > 0, 'Logo login terlihat');
                    fail(document.documentElement.scrollWidth <= document.documentElement.clientWidth, 'Login bebas overflow horizontal');
                    fail(!fixtureErrors.length, 'Login bebas JS error');
                    parent.document.body.dataset.result = 'PASS';
                } catch (err) {
                    parent.document.body.dataset.result = 'FAIL: ' + err.message;
                }
            });
        `;
        for (const width of [1280, 390]) {
            runEdgeFixture({
                name: 'login-regression',
                page: 'login',
                bodyAttrs: 'data-role="owner"',
                baseHref: publicBase,
                markup: loginMarkup,
                styles: authCss,
                scriptCode: loginCheck,
                width,
                tmpDir,
            });
        }

        // Splash regression check
        const splashRaw = read('public/index.php');
        const splashMarkup = splashRaw.slice(splashRaw.indexOf('<main class="app splash">'), splashRaw.indexOf('</main>') + 7);
        const splashCheck = `
            const fail = (ok, msg) => { if (!ok) throw Error(msg); };
            window.addEventListener('load', () => {
                try {
                    const app = document.querySelector('.app.splash');
                    const logo = document.querySelector('.logo-pop');
                    const drift = document.querySelector('.drift');
                    fail(!!app && !!logo && !!drift, 'Elemen splash tersedia');
                    const ab = app.getBoundingClientRect();
                    const lb = logo.getBoundingClientRect();
                    fail(ab.height >= window.innerHeight - 1, 'Splash memenuhi tinggi viewport');
                    fail(lb.width > 0 && lb.height > 0, 'Logo splash terlihat');
                    fail(document.documentElement.scrollWidth <= document.documentElement.clientWidth, 'Splash bebas overflow horizontal');
                    fail(!fixtureErrors.length, 'Splash bebas JS error');
                    parent.document.body.dataset.result = 'PASS';
                } catch (err) {
                    parent.document.body.dataset.result = 'FAIL: ' + err.message;
                }
            });
        `;
        for (const width of [1280, 390]) {
            runEdgeFixture({
                name: 'splash-regression',
                page: 'splash',
                bodyAttrs: 'data-next="login.php"',
                baseHref: publicBase,
                markup: splashMarkup,
                styles: authCss,
                scriptCode: splashCheck,
                width,
                tmpDir,
            });
        }
    } finally {
        try {
            fs.rmSync(tmpDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
        } catch (err) {
            if (err?.code !== 'EBUSY' && err?.code !== 'EPERM') throw err;
        }
    }
}

(async () => {
    runStaticContractTests();
    await runVmTests();
    runBrowserTests();
})().catch((err) => {
    console.error(err);
    process.exitCode = 1;
});
