// Uji revisi Admin (VM + opsional browser Edge headless):
// 1. confirmDialog Escape/cancel/backdrop cleanup & guard dialog.open
// 2. Pesanan Offline #offline-menu-capacity ("Sisa kuota dapur: ... porsi")
// 3. orderDetail offer_reschedule & reject confirmDialog
// 4. late-payments.js tidak_valid danger dialog + #late-record-form & #late-follow-form
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');

const adminSource = fs.readFileSync('public/admin/assets/admin.js', 'utf8');
const lateSource = fs.readFileSync('public/admin/assets/late-payments.js', 'utf8');

// --- 1. VM test: confirmDialog() ---
// Memeriksa dialog konfirmasi Admin di lingkungan DOM tiruan.
async function testConfirmDialogVm() {
    const fnStart = adminSource.indexOf('function confirmDialog(');
    const fnEnd = adminSource.indexOf('\nfunction badge(', fnStart);
    assert.notEqual(fnStart, -1, 'confirmDialog exists');
    assert.notEqual(fnEnd, -1, 'confirmDialog end boundary exists');

    let closeCalls = 0;
    const listeners = new Map();
    const dialog = {
        open: false,
        onclick: null,
        showModal() { this.open = true; },
        close() {
            closeCalls++;
            if (!this.open) throw new Error('dialog.close called while closed');
            this.open = false;
        },
        addEventListener(type, fn) {
            if (!listeners.has(type)) listeners.set(type, new Set());
            listeners.get(type).add(fn);
        },
        removeEventListener(type, fn) {
            listeners.get(type)?.delete(fn);
        },
        dispatch(type, event = {}) {
            for (const fn of [...(listeners.get(type) || [])]) fn(event);
        },
    };
    const cancelBtn = { onclick: null };
    const btnYes = { textContent: '', className: '', onclick: null };
    const titleEl = { textContent: '' };
    const msgEl = { innerHTML: '' };
    const iconEl = { className: '', innerHTML: '' };

    const map = {
        '#app-confirm-dialog': dialog,
        '#confirm-title': titleEl,
        '#confirm-message': msgEl,
        '#confirm-yes-btn': btnYes,
        '#confirm-icon': iconEl,
    };
    const context = {
        window: {},
        $: selector => map[selector] || null,
        $$: (selector, root) => (selector === '[data-close-confirm]' && root === dialog ? [cancelBtn] : []),
        esc: value => String(value ?? ''),
        confirm: () => { throw new Error('fallback window.confirm should not run'); },
    };
    vm.createContext(context);
    vm.runInContext(adminSource.slice(fnStart, fnEnd), context);

    // Case A: Escape (cancel event) calls preventDefault, resolves false, cleans up
    let prevented = false;
    const pCancel = context.confirmDialog('Hapus', 'Yakin?', 'Ya', 'danger');
    assert.equal(dialog.open, true);
    assert.equal(btnYes.className, 'button danger');
    assert.equal(listeners.get('cancel')?.size, 1);
    assert.equal(listeners.get('close')?.size, 1);
    dialog.dispatch('cancel', { preventDefault() { prevented = true; } });
    assert.equal(await pCancel, false, 'Escape/cancel must resolve false');
    assert.equal(prevented, true, 'cancel event preventDefault must be called');
    assert.equal(dialog.open, false);
    assert.equal(cancelBtn.onclick, null);
    assert.equal(btnYes.onclick, null);
    assert.equal(dialog.onclick, null);
    assert.equal(listeners.get('cancel')?.size, 0, 'cancel listener must be cleaned up');
    assert.equal(listeners.get('close')?.size, 0, 'close listener must be cleaned up');

    // Case B: Native close while dialog.open is already false does not call dialog.close()
    const beforeCloseCalls = closeCalls;
    const pNativeClose = context.confirmDialog('Tutup', 'Pesan');
    dialog.open = false;
    dialog.dispatch('close');
    assert.equal(await pNativeClose, false);
    assert.equal(closeCalls, beforeCloseCalls, 'close() must not be called when dialog.open === false');

    // Case C: Backdrop click resolves false and cleans up
    const pBackdrop = context.confirmDialog('Backdrop', 'Klik luar');
    dialog.onclick({ target: dialog });
    assert.equal(await pBackdrop, false);
    assert.equal(dialog.onclick, null);
    assert.equal(listeners.get('cancel')?.size, 0);

    // Case D: Cancel button click resolves false
    const pCloseBtn = context.confirmDialog('Batal', 'Klik batal');
    cancelBtn.onclick();
    assert.equal(await pCloseBtn, false);
    assert.equal(cancelBtn.onclick, null);

    // Case E: Confirm button click resolves true
    const pYes = context.confirmDialog('Setuju', 'Klik ya', 'Ya, Kirim', 'primary');
    assert.equal(btnYes.className, 'button primary');
    btnYes.onclick();
    assert.equal(await pYes, true);
    assert.equal(btnYes.onclick, null);
    assert.equal(listeners.get('close')?.size, 0);

    // Case F: Stale queued close event from previous dialog.close() while dialog.open === true is ignored
    const pReopened = context.confirmDialog('Buka Ulang', 'Abaikan close lama');
    assert.equal(dialog.open, true);
    dialog.dispatch('close');
    assert.equal(dialog.open, true, 'stale close event while dialog.open === true must not close reopened dialog');
    btnYes.onclick();
    assert.equal(await pReopened, true);
}

// --- 2. VM test: ordersPage() Pesanan Offline #offline-menu-capacity ---
// Memeriksa validasi kapasitas pesanan offline dan pembaruan label kuotanya.
async function testOfflineCapacityVm() {
    const start = adminSource.indexOf('function ordersPage() {');
    const end = adminSource.indexOf('\nfunction productsPage()', start);
    assert.notEqual(start, -1, 'ordersPage exists');
    assert.notEqual(end, -1, 'ordersPage end exists');

    const makeEl = () => ({
        value: '',
        textContent: '',
        innerHTML: '',
        hidden: false,
        disabled: false,
        dataset: {},
        classList: { toggle() {} },
        addEventListener() {},
        closest() { return { hidden: false }; },
    });

    const elements = new Map();
    const getEl = selector => {
        if (!elements.has(selector)) elements.set(selector, makeEl());
        return elements.get(selector);
    };
    const offlineFormElements = {
        alamat: makeEl(),
        nama_pemesan: makeEl(),
        nama_penerima: makeEl(),
        waktu_kirim: makeEl(),
        keterangan: makeEl(),
    };
    const offlineForm = {
        elements: offlineFormElements,
        reset() {
            Object.values(offlineFormElements).forEach(el => { el.value = ''; });
        },
    };
    const offlineDialog = { open: false, showModal() { this.open = true; }, close() { this.open = false; }, addEventListener() {} };
    const newOfflineBtn = makeEl();
    const deliveryDateEl = makeEl();
    const productListEl = makeEl();
    const capacityEl = makeEl();

    let productBatch = [
        { id: 1, nama: 'Nasi Kuning', harga: 25000, kuota: 50, terpakai: 15, sisa: 35 },
        { id: 2, nama: 'Ayam Bakar', harga: 30000, kuota: 50, terpakai: 5, sisa: 45 },
    ];
    const context = {
        URLSearchParams,
        Intl,
        Date,
        location: { search: '' },
        setTimeout: () => 1,
        clearTimeout: () => {},
        syncOrderUrl: () => {},
        loadOrders: async () => {},
        esc: value => String(value ?? ''),
        money: n => 'Rp ' + Number(n || 0).toLocaleString('id-ID'),
        confirmDialog: async () => true,
        api: async url => {
            if (url.startsWith('api/products.php')) return { items: productBatch };
            return { ok: true };
        },
        $: selector => {
            if (selector === '#offline-order-form') return offlineForm;
            if (selector === '#offline-order-dialog') return offlineDialog;
            if (selector === '#offline-menu-list') return productListEl;
            if (selector === '#offline-delivery-date') return deliveryDateEl;
            if (selector === '#offline-menu-capacity') return capacityEl;
            if (selector === '#new-offline-order') return newOfflineBtn;
            return getEl(selector);
        },
        $$: () => [],
    };
    vm.createContext(context);
    vm.runInContext('let orderTab = "semua", cancellationReview = "", filterCancellationSource = "", orderTimer, offlineProducts = [];\n' + adminSource.slice(start, end), context);
    context.ordersPage();

    newOfflineBtn.onclick();
    await new Promise(resolve => setTimeout(resolve, 0));
    assert.equal(capacityEl.textContent, 'Sisa kuota dapur: 60 porsi');

    productBatch = [{ id: 1, nama: 'Nasi Kuning', harga: 25000, kuota: 2000, terpakai: 400, sisa: 1600 }];
    await deliveryDateEl.onchange();
    assert.equal(capacityEl.textContent, 'Sisa kuota dapur: 1.200 porsi');

    productBatch = [{ id: 1, nama: 'Nasi Kuning', harga: 25000, kuota: 50, terpakai: 45, sisa: 5 }];
    await deliveryDateEl.onchange();
    assert.equal(capacityEl.textContent, 'Sisa kuota dapur: 0 porsi');
}

// --- 3. VM test: orderDetail() reject confirmation ---
// Memeriksa alur penolakan pesanan dan alasan penolakan pada halaman detail.
async function testOrderDetailRejectVm() {
    const start = adminSource.indexOf('async function orderDetail() {');
    const end = adminSource.indexOf('\nshell();', start);
    const elements = new Map();
    const rejectionReason = { value: '', focus() {} };
    const rejectionError = { textContent: '' };
    const rejectionFormListeners = new Map();
    const rejectionForm = {
        addEventListener(type, fn) { rejectionFormListeners.set(type, fn); },
        removeEventListener(type) { rejectionFormListeners.delete(type); },
    };
    const rejectionDialogListeners = new Map();
    const rejectionDialog = {
        open: false,
        showModal() { this.open = true; },
        close() { this.open = false; },
        addEventListener(type, fn) { rejectionDialogListeners.set(type, fn); },
        removeEventListener(type) { rejectionDialogListeners.delete(type); },
    };
    const rescheduleFields = { tanggal_usulan: { value: '' }, alasan: { value: '' } };
    const rescheduleForm = { elements: rescheduleFields, reset() {} };
    const rescheduleDialog = { open: false, showModal() {}, close() {} };
    const actionButtons = ['reject', 'validate', 'complete', 'review_cancellation', 'offer_reschedule']
        .map(orderAction => ({ dataset: { orderAction }, hidden: false, disabled: false, style: {} }));

    let confirmCalls = [];
    let confirmResult = false;
    const posted = [];
    const context = {
        URLSearchParams,
        location: { search: '?id=99', reload() {} },
        $: selector => {
            if (selector === '#dispatch-photo-form') return null;
            if (selector === '#reject-order-form') return rejectionForm;
            if (selector === '#reject-order-dialog') return rejectionDialog;
            if (selector === '#rejection-reason') return rejectionReason;
            if (selector === '#rejection-reason-error') return rejectionError;
            if (selector === '#reschedule-order-form') return rescheduleForm;
            if (selector === '#reschedule-order-dialog') return rescheduleDialog;
            if (selector === 'button') return { disabled: false };
            if (!elements.has(selector)) elements.set(selector, { innerHTML: '', outerHTML: '', hidden: false, style: {}, textContent: '' });
            return elements.get(selector);
        },
        $$: selector => (selector === '[data-order-action]' ? actionButtons : []),
        api: async (_url, options) => {
            if (options?.method === 'POST') {
                posted.push(JSON.parse(JSON.stringify(options.body)));
                return { ok: true };
            }
            return { id: 99, kode: 'ORD-99', status: 'menunggu_validasi', menu: [] };
        },
        badge: () => '<span>Menunggu</span>',
        dateLabel: () => '-',
        esc: s => String(s ?? ''),
        money: () => 'Rp 0',
        uploadDispatchPhoto: async () => {},
        toast: () => {},
        setTimeout: () => {},
        confirmDialog: async (...args) => { confirmCalls.push(args); return confirmResult; },
    };
    vm.createContext(context);
    vm.runInContext(adminSource.slice(adminSource.indexOf('function cancellationSourceLabel('), adminSource.indexOf('function countUp(')), context);
    vm.runInContext(adminSource.slice(start, end), context);
    await context.orderDetail();

    const rejectBtn = actionButtons.find(b => b.dataset.orderAction === 'reject');
    assert.equal(rejectBtn.hidden, false);

    // Reject cancelled at confirmDialog
    let clickPromise = rejectBtn.onclick();
    rejectionReason.value = 'Bukti buram';
    rejectionFormListeners.get('submit')({ preventDefault() {} });
    await clickPromise;
    assert.equal(confirmCalls.length, 1);
    assert.equal(confirmCalls[0][0], 'Tolak Pembayaran');
    assert.equal(confirmCalls[0][3], 'danger');
    assert.equal(posted.length, 0, 'Canceling reject confirmation must abort POST');

    // Reject confirmed
    confirmResult = true;
    clickPromise = rejectBtn.onclick();
    rejectionReason.value = 'Bukti buram';
    rejectionFormListeners.get('submit')({ preventDefault() {} });
    await clickPromise;
    assert.equal(posted.length, 1);
    assert.deepEqual(posted[0], { id: 99, action: 'reject', alasan_penolakan: 'Bukti buram' });
}

// --- 4. VM test: late-payments.js ---
// Memeriksa tampilan dan tindakan verifikasi rekonsiliasi pembayaran terlambat.
async function testLatePaymentsVm() {
    const confirmCalls = [];
    let confirmResult = false;
    const posts = [];
    const toasts = [];

    const verifyButtons = [
        { dataset: { lateVerify: 'terverifikasi' }, disabled: false },
        { dataset: { lateVerify: 'tidak_valid' }, disabled: false },
    ];
    let currentItem = {
        id: 7,
        pesanan_id: 70,
        kode_pesanan: 'SN-261124-TEST',
        nama_pemesan: 'Budi',
        status_pesanan: 'dibatalkan',
        status_rekonsiliasi: 'menunggu_verifikasi',
        nominal_dilaporkan: 100000,
    };

    const followSubmitBtn = { disabled: false };
    const followTypeSelect = { value: 'lanjutkan_pesanan', onchange: null };
    const followForm = {
        elements: { tindak_lanjut: followTypeSelect },
        reportValidity: () => true,
        querySelector: s => (s === 'button[type="submit"]' ? followSubmitBtn : null),
        onsubmit: null,
        _data: { tindak_lanjut: 'lanjutkan_pesanan', tindak_lanjut_catatan: 'Setuju via WA', konfirmasi_pelanggan: '1' },
    };

    const recordSubmitBtn = { disabled: false };
    const recordOrderSelect = { value: '', disabled: false, innerHTML: '' };
    const recordError = { textContent: '' };
    const recordForm = {
        elements: {
            nominal_dilaporkan: { value: '150000' },
            waktu_transaksi: { value: '2030-11-20T10:00' },
            proof: { files: [{ name: 'bukti.jpg' }], value: 'bukti.jpg' },
        },
        reportValidity: () => true,
        querySelector: s => (s === 'button[type="submit"]' ? recordSubmitBtn : null),
        reset() {},
        onsubmit: null,
    };
    const verifyComment = { value: '' };
    const detailPanel = { hidden: true };
    const detailBox = { innerHTML: '' };
    const logBox = { innerHTML: '' };
    const listBox = { innerHTML: '' };
    const orderCodeInput = { value: '', onkeydown: null, oninput: null };

    const domMap = {
        '#late-record-form': recordForm,
        '#late-record-error': recordError,
        '#late-order': recordOrderSelect,
        '#late-order-code': orderCodeInput,
        '#late-order-search-button': { onclick: null },
        '#late-order-search-result': { textContent: '' },
        '#late-refresh': { onclick: null },
        '#late-close': { onclick: null },
        '#late-list': listBox,
        '#late-detail-panel': detailPanel,
        '#late-detail': detailBox,
        '#late-log': logBox,
        '#late-verify-comment': verifyComment,
        '#late-follow-form': followForm,
        '#late-follow-type': followTypeSelect,
    };

    class MockFormData {
        constructor(form) {
            this.entries = Object.entries(form?._data || {});
        }
        append(k, v) { this.entries.push([k, v]); }
        [Symbol.iterator]() { return this.entries[Symbol.iterator](); }
    }

    const detailButton = { dataset: { lateDetail: '7' }, onclick: null };
    const context = {
        FormData: MockFormData,
        document: {
            readyState: 'complete',
            querySelector: s => (s === 'meta[name="csrf-token"]' ? { content: 'late-csrf' } : null),
        },
        $: s => domMap[s] || null,
        $$: s => {
            if (s === '[data-late-verify]') return verifyButtons;
            if (s === '[data-late-detail]') return [detailButton];
            return [];
        },
        api: async (url, options) => {
            if (options?.method === 'POST') {
                posts.push(options.body instanceof MockFormData ? options.body : JSON.parse(JSON.stringify(options.body)));
                return { ok: true };
            }
            if (url.includes('?id=')) return { item: currentItem, logs: [] };
            return { items: [currentItem] };
        },
        toast: msg => toasts.push(msg),
        confirmDialog: async (...args) => { confirmCalls.push(args); return confirmResult; },
    };

    vm.createContext(context);
    vm.runInContext(lateSource, context);
    await new Promise(resolve => setTimeout(resolve, 0));

    // Open pending reconciliation detail
    await detailButton.onclick();
    await new Promise(resolve => setTimeout(resolve, 0));

    // 4a. tidak_valid without note -> toast only, no confirmDialog
    const rejectVerifyBtn = verifyButtons.find(b => b.dataset.lateVerify === 'tidak_valid');
    const okVerifyBtn = verifyButtons.find(b => b.dataset.lateVerify === 'terverifikasi');
    await rejectVerifyBtn.onclick();
    assert.equal(confirmCalls.length, 0);
    assert.match(toasts.at(-1), /Alasan penolakan wajib diisi/);

    // 4b. tidak_valid with note -> danger dialog, cancel aborts POST
    verifyComment.value = 'Mutasi tidak ditemukan';
    confirmResult = false;
    await rejectVerifyBtn.onclick();
    assert.equal(confirmCalls.length, 1);
    assert.equal(confirmCalls[0][0], 'Tolak bukti pembayaran');
    assert.match(confirmCalls[0][1], /tidak valid/i);
    assert.equal(confirmCalls[0][2], 'Ya, Tolak');
    assert.equal(confirmCalls[0][3], 'danger');
    assert.equal(posts.length, 0);
    assert.equal(rejectVerifyBtn.disabled, false);

    // Confirm tidak_valid sends POST
    confirmResult = true;
    await rejectVerifyBtn.onclick();
    assert.deepEqual(posts.at(-1), { action: 'verify', id: 7, status: 'tidak_valid', hasil_catatan: 'Mutasi tidak ditemukan' });

    // 4c. terverifikasi uses primary verification dialog
    confirmResult = false;
    await okVerifyBtn.onclick();
    assert.equal(confirmCalls.at(-1)[0], 'Verifikasi pembayaran');
    assert.equal(confirmCalls.at(-1)[3], 'primary');

    // 4d. #late-follow-form requires confirmation & tailors lanjutkan_pesanan message
    currentItem = {
        ...currentItem,
        id: 8,
        status_rekonsiliasi: 'terverifikasi',
        tindak_lanjut: null,
    };
    detailButton.dataset.lateDetail = '8';
    await detailButton.onclick();
    await new Promise(resolve => setTimeout(resolve, 0));
    const postCountBeforeFollow = posts.length;
    confirmResult = false;
    await followForm.onsubmit({ preventDefault() {} });
    assert.match(confirmCalls.at(-1)[1], /diproses/i);
    assert.equal(posts.length, postCountBeforeFollow, 'Canceling follow-up confirmation must abort POST');
    assert.equal(followSubmitBtn.disabled, false);

    confirmResult = true;
    await followForm.onsubmit({ preventDefault() {} });
    assert.equal(posts.length, postCountBeforeFollow + 1);
    assert.equal(posts.at(-1).action, 'follow_up');
    assert.equal(posts.at(-1).tindak_lanjut, 'lanjutkan_pesanan');
    assert.equal(followSubmitBtn.disabled, false);

    // 4e. #late-record-form validates first, then confirms before POST
    const callsBeforeInvalidRecord = confirmCalls.length;
    await recordForm.onsubmit({ preventDefault() {}, currentTarget: recordForm });
    assert.equal(confirmCalls.length, callsBeforeInvalidRecord, 'Missing #late-order must not open confirmDialog');
    assert.match(recordError.textContent, /Cari dan pilih kode pesanan/);

    recordOrderSelect.value = '70';
    const postCountBeforeRecord = posts.length;
    confirmResult = false;
    await recordForm.onsubmit({ preventDefault() {}, currentTarget: recordForm });
    assert.equal(confirmCalls.at(-1)[0], 'Catat Pembayaran Terlambat');
    assert.equal(posts.length, postCountBeforeRecord, 'Canceling record confirmation must abort POST');
    assert.equal(recordSubmitBtn.disabled, false);

    confirmResult = true;
    await recordForm.onsubmit({ preventDefault() {}, currentTarget: recordForm });
    assert.equal(posts.length, postCountBeforeRecord + 1);
    assert.ok(posts.at(-1) instanceof MockFormData);
    assert.deepEqual(posts.at(-1).entries, [['action', 'record']]);
    assert.equal(recordSubmitBtn.disabled, false);
}

// --- 5. Edge headless browser checks (when Edge path is provided) ---
// Menjalankan pemeriksaan halaman Admin di Edge headless dan menyimpan bukti layar.
function runEdgeBrowserChecks(edgePath, screenshotDir) {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'senoesa-admin-rev-'));
    const read = file => fs.readFileSync(file, 'utf8');
    const url = file => pathToFileURL(path.resolve(file)).href;
    const stripPhp = html => html.replace(/<\?(?:php|=)[\s\S]*?\?>/g, '');
    const css = files => files.map(file => read(file).replace(/url\((['"]?)(?!data:|https?:)([^)'"\s]+)\1\)/g,
        (_, _q, value) => `url("${url(path.resolve(path.dirname(file), value))}")`)).join('\n');

    const adminCss = css([
        'public/admin/assets/admin.css',
        'public/assets/component/icons.css',
        'public/assets/css/date-picker.css',
    ]);

    const layout = read('public/admin/partials/layout.php');
    const shellStart = layout.indexOf('<div class="admin-shell">');
    const shellPrePage = layout.slice(shellStart, layout.indexOf('<?php if (in_array($page', shellStart));
    const quotaSection = layout.slice(
        layout.indexOf('<section class="date-panel"'),
        layout.indexOf('</section>', layout.indexOf('<section class="date-panel"')) + '</section>'.length,
    ).replace(/<\?=[\s\S]*?\?>/g, '2030-11-20');
    const footStart = layout.indexOf('</div>\r\n        </main>') !== -1
        ? layout.indexOf('</div>\r\n        </main>')
        : layout.indexOf('</div>\n        </main>');
    const footMarkup = stripPhp(layout.slice(footStart, layout.indexOf('    <script src="assets/admin.js')));
    const pageMarkup = (file, includeQuota) => {
        const raw = read(file);
        const body = stripPhp(raw.slice(raw.indexOf('?>') + 2));
        return stripPhp(shellPrePage) + (includeQuota ? quotaSection : '') + body + footMarkup;
    };

    const adminBase = url('public/admin/') + '/';
    const mockScript = `
        window.fixtureErrors = [];
        window.fixturePosts = [];
        window.addEventListener('unhandledrejection', e => fixtureErrors.push(String(e.reason)));
        window.addEventListener('error', e => fixtureErrors.push(e.message));
        try {
            const origReplace = history.replaceState.bind(history);
            history.replaceState = (...args) => { try { return origReplace(...args); } catch {} };
        } catch {}
        window.fixtureOrderDetail = {
            id: 42,
            kode: 'SN-261124-0042',
            status: 'menunggu_validasi',
            nama_pemesan: 'Siti Aminah',
            nama_penerima: 'Siti Aminah',
            telepon_penerima: '08123456789',
            alamat: 'Jl. Melati No. 1',
            tgl_kirim: '2030-11-20T12:00:00+07:00',
            created_at: '2030-11-10T09:00:00+07:00',
            total: 150000,
            pax: 6,
            can_offer_reschedule: true,
            menu: [{ item_id: 1, nama: 'Nasi Kuning', qty: 6, harga: 25000, subtotal: 150000, sudah_dicek: false }],
            foto_kiriman_list: [],
        };
        window.fixtureLateItems = [
            { id: 10, pesanan_id: 42, kode: 'SN-261124-0042', kode_pesanan: 'SN-261124-0042', nama_pemesan: 'Siti Aminah', telepon_penerima: '08123456789', tanggal_pesanan: '2030-11-10T09:00:00+07:00', tgl_kirim: '2030-11-20T12:00:00+07:00', total: 150000, status_pesanan: 'dibatalkan', status_rekonsiliasi: 'menunggu_verifikasi', nominal_dilaporkan: 150000, waktu_transaksi: '2030-11-11T10:00:00+07:00', dicatat_at: '2030-11-11T10:05:00+07:00', bukti_url: 'api/proof.php?order=42' },
            { id: 11, pesanan_id: 43, kode: 'SN-261124-0043', kode_pesanan: 'SN-261124-0043', nama_pemesan: 'Rina', telepon_penerima: '08129876543', tanggal_pesanan: '2030-11-10T09:00:00+07:00', tgl_kirim: '2030-11-20T12:00:00+07:00', total: 200000, status_pesanan: 'dibatalkan', status_rekonsiliasi: 'terverifikasi', nominal_dilaporkan: 200000, waktu_transaksi: '2030-11-11T11:00:00+07:00', dicatat_at: '2030-11-11T11:05:00+07:00', bukti_url: 'api/proof.php?order=43', tindak_lanjut: null },
        ];
        window.fetch = async (input, options = {}) => {
            const u = String(input);
            if (options.method === 'POST') {
                const payload = options.body instanceof FormData ? Object.fromEntries(options.body.entries()) : JSON.parse(options.body);
                window.fixturePosts.push({ url: u, payload });
                return { ok: true, status: 200, json: async () => ({ ok: true }) };
            }
            if (u.includes('api/products.php')) {
                return { ok: true, status: 200, json: async () => ({ items: [
                    { id: 1, nama: 'Nasi Kuning Nusantara', harga: 25000, kuota: 50, terpakai: 15, sisa: 35 },
                    { id: 2, nama: 'Ayam Bakar Madu', harga: 30000, kuota: 50, terpakai: 5, sisa: 45 },
                ] }) };
            }
            if (u.includes('api/orders.php?id=')) {
                return { ok: true, status: 200, json: async () => window.fixtureOrderDetail };
            }
            if (u.includes('api/orders.php')) {
                return { ok: true, status: 200, json: async () => ({
                    counts: { total: 1, payment: 0, pending: 1, processing: 0, completed: 0, rejected: 0, cancelled: 0, cancellation_unreviewed: 0 },
                    capacity: { pakai: 20, kapasitas: 80 },
                    items: [{ id: 42, kode: 'SN-261124-0042', nama_pemesan: 'Siti Aminah', keterangan: 'Tanpa sambal', status: 'menunggu_validasi', pax: 6, total: 150000, created_at: '2030-11-10T09:00:00+07:00', tgl_kirim: '2030-11-20T12:00:00+07:00' }],
                }) };
            }
            if (u.includes('api/late-payments.php?id=')) {
                const id = Number(new URLSearchParams(u.split('?')[1]).get('id'));
                return { ok: true, status: 200, json: async () => ({ item: window.fixtureLateItems.find(x => x.id === id) || window.fixtureLateItems[0], logs: [] }) };
            }
            if (u.includes('api/late-payments.php')) {
                return { ok: true, status: 200, json: async () => ({ items: window.fixtureLateItems, feature_available: true }) };
            }
            return { ok: true, status: 200, json: async () => ({}) };
        };
    `;

    const captureFullWindowScreenshot = (name, page, markup, extraScripts, checkBody, width, height, screenshotPath) => {
        const frameHtml = `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="csrf-token" content="edge-test"><base href="${adminBase}"><style>${adminCss}\n.rise{animation:none;opacity:1}</style></head><body data-page="${page}">${markup}<script>${mockScript}</script>${extraScripts}<script>${checkBody}</script></body></html>`;
        const frameFile = path.join(tmpDir, `${name}-${width}-shot.html`);
        fs.writeFileSync(frameFile, frameHtml);
        const args = [
            '--headless',
            '--disable-gpu',
            '--no-first-run',
            '--no-default-browser-check',
            '--allow-file-access-from-files',
            `--user-data-dir=${path.join(tmpDir, 'profile')}`,
            `--window-size=${width},${height}`,
            '--virtual-time-budget=2000',
            `--screenshot=${path.resolve(screenshotPath)}`,
            '--dump-dom',
            pathToFileURL(frameFile).href,
        ];
        const res = spawnSync(edgePath, args, { encoding: 'utf8', timeout: 30000 });
        assert.equal(res.status, 0, res.error?.message || res.stderr);
    };

    const runScenario = (name, page, markup, extraScripts, checkBody, width, height = 900, query = '', screenshotPath = null) => {
        const frameHtml = `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="csrf-token" content="edge-test"><base href="${adminBase}"><style>${adminCss}\n.rise{animation:none;opacity:1}</style></head><body data-page="${page}">${markup}<script>${mockScript}</script>${extraScripts}<script>${checkBody}</script></body></html>`;
        const frameFile = path.join(tmpDir, `${name}-${width}-frame.html`);
        fs.writeFileSync(frameFile, frameHtml);

        const hostFile = path.join(tmpDir, `${name}-${width}-host.html`);
        const iframeSrc = pathToFileURL(frameFile).href + query;
        fs.writeFileSync(hostFile, `<!doctype html><html><body style="margin:0"><iframe title="${name}" style="border:0;width:${width}px;height:${height}px" src="${iframeSrc}"></iframe></body></html>`);

        const winW = Math.max(width + 40, 800);
        const winH = screenshotPath ? height : height + 40;
        const args = [
            '--headless',
            '--disable-gpu',
            '--no-first-run',
            '--no-default-browser-check',
            '--allow-file-access-from-files',
            `--user-data-dir=${path.join(tmpDir, 'profile')}`,
            `--window-size=${winW},${winH}`,
            '--virtual-time-budget=2000',
            '--dump-dom',
        ];
        if (screenshotPath) args.push(`--screenshot=${path.resolve(screenshotPath)}`);
        const res = spawnSync(edgePath, [...args, pathToFileURL(hostFile).href], { encoding: 'utf8', timeout: 30000 });
        assert.equal(res.status, 0, res.error?.message || res.stderr);
        const marker = res.stdout.match(/data-result="([^"]*)"/)?.[1];
        assert.equal(marker, 'PASS', `${name} ${width}px failed: ${marker || res.stdout.slice(-1600)}`);
        console.log(`PASS: Edge ${name} ${width}x${height}`);
    };

    const failHelpers = `const check=(v,m)=>{if(!v)throw Error(m)}; const wait=(ms=50)=>new Promise(r=>setTimeout(r,ms)); const report=(v)=>{document.body.dataset.result=v; if(parent&&parent!==window)parent.document.body.dataset.result=v;};`;

    // A. Orders + Pesanan Offline modal + #offline-menu-capacity
    const ordersChecks = `${failHelpers}
        window.addEventListener('load', () => setTimeout(async () => {
            try {
                await wait(120);
                document.querySelector('#new-offline-order').click();
                await wait(150);
                const dlg = document.querySelector('#offline-order-dialog');
                const cap = document.querySelector('#offline-menu-capacity');
                check(dlg.open, 'Dialog Pesanan Offline terbuka');
                check(cap.textContent === 'Sisa kuota dapur: 60 porsi', 'Teks kapasitas: ' + cap.textContent);
                const box = dlg.getBoundingClientRect();
                check(box.left >= 0 && box.right <= innerWidth + 1, 'Dialog muat di viewport');
                check(document.documentElement.scrollWidth <= innerWidth, 'Tidak ada overflow horizontal (scrollWidth=' + document.documentElement.scrollWidth + ', innerWidth=' + innerWidth + ')');
                check(!fixtureErrors.length, 'Tidak ada error runtime: ' + fixtureErrors.join('; '));
                report('PASS');
            } catch (e) { report('FAIL: ' + e.message); }
        }, 120));
    `;

    // B. Order detail + offer_reschedule + confirmDialog Escape
    const detailChecks = `${failHelpers}
        window.addEventListener('load', () => setTimeout(async () => {
            try {
                await wait(120);
                // 1. Standalone confirmDialog Escape test in real <dialog>
                const pEsc = confirmDialog('Uji Escape', 'Tekan Escape', 'Ya', 'primary');
                const confirmDlg = document.querySelector('#app-confirm-dialog');
                check(confirmDlg.open, 'confirmDialog terbuka');
                confirmDlg.dispatchEvent(new Event('cancel', { cancelable: true }));
                const escRes = await pEsc;
                check(escRes === false && !confirmDlg.open, 'Escape resolve false & tutup dialog');

                // 2. offer_reschedule -> confirmDialog Escape aborts POST and keeps reschedule dialog open
                document.querySelector('[data-order-action="offer_reschedule"]').click();
                const resDlg = document.querySelector('#reschedule-order-dialog');
                const resForm = document.querySelector('#reschedule-order-form');
                check(resDlg.open, 'Dialog tawaran jadwal terbuka');
                resForm.elements.tanggal_usulan.value = '2030-11-25';
                resForm.elements.alasan.value = 'Libur operasional';
                const submitPromise = resForm.onsubmit({ preventDefault() {} });
                await wait(30);
                check(confirmDlg.open, 'confirmDialog muncul setelah submit offer_reschedule');
                check(document.querySelector('#confirm-message').textContent.includes('dianggap valid'), 'Pesan validasi pembayaran muncul');
                confirmDlg.dispatchEvent(new Event('cancel', { cancelable: true }));
                await submitPromise;
                check(fixturePosts.length === 0, 'Escape pada confirmDialog membatalkan POST');
                check(resDlg.open, 'Dialog tawaran jadwal tetap terbuka untuk diedit');

                // 3. Confirming sends POST (prevent reload from navigating)
                const origTimeout = window.setTimeout;
                window.setTimeout = (fn, ms, ...rest) => {
                    if (String(fn).includes('location.reload')) return 0;
                    return origTimeout(fn, ms, ...rest);
                };
                const submitPromise2 = resForm.onsubmit({ preventDefault() {} });
                await wait(30);
                document.querySelector('#confirm-yes-btn').click();
                await submitPromise2;
                check(fixturePosts.length === 1 && fixturePosts[0].payload.action === 'offer_reschedule', 'Konfirmasi mengirim POST offer_reschedule');
                check(document.documentElement.scrollWidth <= innerWidth, 'Tidak ada overflow horizontal (scrollWidth=' + document.documentElement.scrollWidth + ', innerWidth=' + innerWidth + ')');
                check(!fixtureErrors.length, 'Tidak ada error runtime: ' + fixtureErrors.join('; '));
                report('PASS');
            } catch (e) { report('FAIL: ' + e.message); }
        }, 120));
    `;

    const rejectedDetailChecks = `${failHelpers}
        window.addEventListener('load', () => setTimeout(() => {
            try {
                const summary = document.querySelector('#order-detail .order-summary');
                const reason = document.querySelector('#order-detail .rejection-reason');
                check(!!summary && !!reason, 'Ringkasan dan alasan penolakan tampil');
                const checklist = summary.nextElementSibling;
                check(checklist.querySelector('h2')?.textContent === 'Daftar menu', 'Daftar menu setelah ringkasan');
                check(checklist.nextElementSibling === reason, 'Alasan penolakan setelah daftar menu');
                const summaryBox = summary.getBoundingClientRect();
                const checklistBox = checklist.getBoundingClientRect();
                const reasonBox = reason.getBoundingClientRect();
                if (innerWidth >= 800) {
                    check(checklistBox.left >= summaryBox.right - 1, 'Daftar menu di kanan ringkasan');
                    check(Math.abs(checklistBox.top - summaryBox.top) <= 1, 'Kedua panel sejajar');
                    check(reasonBox.top >= Math.max(summaryBox.bottom, checklistBox.bottom) - 1, 'Alasan penolakan di baris berikutnya');
                } else {
                    check(checklistBox.top >= summaryBox.bottom - 1 && reasonBox.top >= checklistBox.bottom - 1, 'Panel tersusun vertikal di mobile');
                }
                report('PASS');
            } catch (e) { report('FAIL: ' + e.message); }
        }, 120));
    `;

    // C. Late payments + tidak_valid danger dialog + forms confirmDialog
    const lateChecks = `${failHelpers}
        window.addEventListener('load', () => setTimeout(async () => {
            try {
                await wait(120);
                // Open detail for pending item 10
                document.querySelector('[data-late-detail="10"]').click();
                await wait(120);
                document.querySelector('#late-verify-comment').value = 'Nominal salah';
                const rejectPromise = document.querySelector('[data-late-verify="tidak_valid"]').onclick();
                await wait(30);
                const confirmDlg = document.querySelector('#app-confirm-dialog');
                const yesBtn = document.querySelector('#confirm-yes-btn');
                check(confirmDlg.open, 'confirmDialog tidak_valid terbuka');
                check(yesBtn.classList.contains('danger'), 'Tombol konfirmasi bertipe danger');
                check(document.querySelector('#confirm-message').textContent.includes('tidak valid'), 'Pesan penolakan sesuai');
                confirmDlg.dispatchEvent(new Event('cancel', { cancelable: true }));
                await rejectPromise;
                check(fixturePosts.length === 0, 'Cancel tidak_valid membatalkan POST');

                // Open detail for verified item 11 -> follow-up form confirmation
                document.querySelector('[data-late-detail="11"]').click();
                await wait(120);
                const followForm = document.querySelector('#late-follow-form');
                followForm.querySelector('input[name="konfirmasi_pelanggan"]').checked = true;
                const followPromise = followForm.onsubmit({ preventDefault() {} });
                await wait(30);
                check(confirmDlg.open && document.querySelector('#confirm-message').textContent.includes('diproses'), 'Konfirmasi follow-up muncul');
                confirmDlg.dispatchEvent(new Event('cancel', { cancelable: true }));
                await followPromise;
                check(fixturePosts.length === 0, 'Cancel follow-up membatalkan POST');

                check(document.documentElement.scrollWidth <= innerWidth, 'Tidak ada overflow horizontal (scrollWidth=' + document.documentElement.scrollWidth + ', innerWidth=' + innerWidth + ')');
                check(!fixtureErrors.length, 'Tidak ada error runtime: ' + fixtureErrors.join('; '));
                report('PASS');
            } catch (e) { report('FAIL: ' + e.message); }
        }, 120));
    `;

    const adminScriptTag = `<script>${adminSource}</script>`;
    const lateScriptTag = `<script>${adminSource}</script><script>${lateSource}</script>`;

    for (const width of [1280, 390]) {
        const ordersShot = screenshotDir
            ? path.join(screenshotDir, `admin-pesanan-offline-${width}x900.png`)
            : null;
        runScenario('orders', 'orders', pageMarkup('public/admin/orders.php', true), adminScriptTag, ordersChecks, width, 900, '', width < 800 ? ordersShot : null);
        if (ordersShot && width >= 800) {
            const shotCheck = `${failHelpers}
                window.addEventListener('load', () => setTimeout(async () => {
                    await wait(120);
                    document.querySelector('#new-offline-order').click();
                    await wait(150);
                    report('PASS');
                }, 120));
            `;
            captureFullWindowScreenshot('orders', 'orders', pageMarkup('public/admin/orders.php', true), adminScriptTag, shotCheck, width, 900, ordersShot);
        }
        runScenario('order-detail', 'order-detail', pageMarkup('public/admin/order-detail.php', false), adminScriptTag, detailChecks, width, 900, '?id=42');
        runScenario('order-detail-rejected', 'order-detail', pageMarkup('public/admin/order-detail.php', false),
            '<script>fixtureOrderDetail.status="ditolak"; fixtureOrderDetail.alasan_penolakan="Bukti buram";</script>' + adminScriptTag,
            rejectedDetailChecks, width, 900, '?id=42');
        runScenario('late-payments', 'late-payments', pageMarkup('public/admin/late-payments.php', false), lateScriptTag, lateChecks, width, 900);
    }

    fs.rmSync(tmpDir, { recursive: true, force: true });
}

(async () => {
    await testConfirmDialogVm();
    console.log('PASS: confirmDialog VM (Escape/cancel, close guard, backdrop, confirm/danger cleanup)');
    await testOfflineCapacityVm();
    console.log('PASS: ordersPage VM (#offline-menu-capacity menampilkan "Sisa kuota dapur: ... porsi" dan clamp 0)');
    await testOrderDetailRejectVm();
    console.log('PASS: orderDetail VM (reject meminta confirmDialog danger dan membatalkan POST jika ditolak)');
    await testLatePaymentsVm();
    console.log('PASS: late-payments VM (tidak_valid danger, #late-follow-form & #late-record-form konfirmasi)');

    if (process.argv[2]) {
        runEdgeBrowserChecks(process.argv[2], process.argv[3] || '');
    }
})().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
