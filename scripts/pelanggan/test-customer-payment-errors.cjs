const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const source = fs.readFileSync('public/pelanggan/assets/customer.js', 'utf8');
const elements = new Map();
const node = selector => {
    if (!elements.has(selector)) elements.set(selector, {
        innerHTML: '', textContent: '', hidden: false, disabled: false,
        showModal() { this.open = true; },
        remove() { this.removed = true; },
        insertAdjacentHTML(position, html) { this.innerHTML = html + this.innerHTML; },
        querySelector() { return node('#submit-proof'); },
    });
    return elements.get(selector);
};
const startTime = Date.parse('2030-11-10T12:00:00+07:00');
let now = startTime;
class FixtureDate extends Date { static now() { return now; } }
const timeouts = new Map();
let detail, mode, postCount = 0, methodCount = 0, detailCount = 0, pending, failPending, pendingMethods;
const context = {
    $: selector => ['#history-detail', '#history-dialog'].includes(selector)
        || node('#history-detail').innerHTML.includes('id="' + selector.slice(1) + '"') ? node(selector) : null,
    api: async (url, options = {}) => {
        if (options.method === 'POST') {
            postCount++;
            if (mode === 'pending') return new Promise((resolve, reject) => { pending = resolve; failPending = reject; });
            if (mode === 'network') throw new TypeError('Failed to fetch');
            if ([422, 413, 409, 401, 500].includes(mode)) {
                if (mode === 409) detail.can_upload_proof = false;
                throw Object.assign(Error(mode === 413 ? 'Ukuran bukti pembayaran maksimal 2 MB' : 'Pesan validasi server'), {status: mode});
            }
            if (mode === 'invalid') throw Object.assign(Error('Respons tidak valid'), {status: 200, uncertain: true});
            return {ok: true};
        }
        if (url.includes('payment-methods')) {
            methodCount++;
            if (mode === 'methods') throw Error('gagal');
            if (mode === 'slow-methods') return new Promise(resolve => pendingMethods = resolve);
            return {items: mode === 'qr' ? [{nama: 'QRIS', gambar: 'uploads/payment-methods/qris.png'}] : []};
        }
        detailCount++;
        if (mode === 'detail' || mode === 'refresh') throw Error('gagal');
        return detail;
    },
    clearTimeout(id) { timeouts.delete(id); }, clearInterval() {}, paymentExpiryTimer: null,
    setTimeout(fn) { const id = Symbol(); timeouts.set(id, fn); return id; },
    imagePath: String, esc: String, money: String, dateLabel: String,
    statusLabels: {}, statusProgress: () => '', toast() {}, loadHistory() {},
    FormData: class {}, Date: FixtureDate,
};
vm.createContext(context);
vm.runInContext(source.slice(source.indexOf('async function openHistoryDetail('), source.indexOf('\nconst page =')), context);
const reset = async (newMode, overrides = {}) => {
    elements.clear(); timeouts.clear(); postCount = 0; methodCount = 0; detailCount = 0; mode = newMode; now = startTime;
    detail = {id: 1, items: [], status: 'menunggu_pembayaran', can_upload_proof: true,
        payment_expires_at: new Date(startTime + 3600000).toISOString(), ...overrides};
    await context.openHistoryDetail(1);
};
const submit = () => node('#proof-form').onsubmit({preventDefault() {}});
// Menjalankan simulasi sampai batas waktu pembayaran berakhir untuk memeriksa UI-nya.
function reachPaymentDeadline() {
    now = Date.parse(detail.payment_expires_at);
    const [expire] = timeouts.values();
    assert.equal(typeof expire, 'function');
    expire();
}
(async () => {
    await reset('detail');
    assert.match(node('#history-detail').innerHTML, /Detail pesanan belum dapat dimuat/);
    assert.equal(typeof node('#retry-payment').onclick, 'function');
    await reset('methods');
    assert.match(node('#history-detail').innerHTML, /Metode pembayaran belum dapat dimuat/);
    assert.match(node('#history-detail').innerHTML, /id="proof-form"/);
    assert.equal(node('#retry-payment').hidden, false);
    await reset('qr');
    assert.match(node('#history-detail').innerHTML, /Gambar pembayaran belum dapat dimuat/);
    assert.doesNotMatch(node('#history-detail').innerHTML, /NK-01/);
    const qrImage = {hidden: false, nextElementSibling: {hidden: true}};
    const qrError = node('#history-detail').innerHTML.match(/onerror="([^"]+)"/)[1];
    new Function(qrError).call(qrImage);
    assert.equal(qrImage.hidden, true); assert.equal(qrImage.nextElementSibling.hidden, false);
    for (const status of ['menunggu_validasi', 'diproses', 'selesai', 'diterima', 'ditolak', 'dibatalkan']) {
        await reset('qr', {status, can_upload_proof: status === 'menunggu_validasi', bukti_bayar: 'uploads/payments/fixture.png'});
        const html = node('#history-detail').innerHTML;
        assert.equal(methodCount, 0, status);
        assert.doesNotMatch(html, /id="payment-methods"/);
        assert.match(html, /class="uploaded-proof"/);
        assert.equal(html.includes('id="replace-proof"'), status === 'menunggu_validasi');
    }
    for (const closed of [
        {payment_expires_at: new Date(startTime).toISOString()},
        {payment_expires_at: 'invalid'},
        {can_upload_proof: false},
        {can_respond_reschedule: true},
    ]) {
        await reset('qr', closed);
        assert.equal(methodCount, 0);
        assert.doesNotMatch(node('#history-detail').innerHTML, /id="(?:payment-methods|proof-form|payment-countdown)"/);
    }
    const slowDetails = reset('slow-methods');
    await new Promise(resolve => setImmediate(resolve));
    now = Date.parse(detail.payment_expires_at);
    pendingMethods({items: [{nama: 'QRIS', gambar: 'uploads/payment-methods/qris.png'}]});
    await slowDetails;
    assert.equal(methodCount, 1);
    assert.doesNotMatch(node('#history-detail').innerHTML, /id="payment-methods"/);

    await reset('methods');
    const expiredMethods = node('#payment-methods');
    const methodRetry = node('#retry-payment');
    mode = 'detail';
    reachPaymentDeadline();
    assert.equal(expiredMethods.removed, true, 'Metode hilang sebelum menunggu refresh');
    assert.equal(methodRetry.hidden, true);
    await new Promise(resolve => setImmediate(resolve));
    assert.match(node('#history-detail').innerHTML, /Detail pesanan belum dapat dimuat/);
    assert.doesNotMatch(node('#history-detail').innerHTML, /id="payment-methods"/);
    await reset('qr');
    node('#proof-file').files = [{size: 2 * 1024 * 1024 + 1}];
    await submit();
    assert.equal(postCount, 0, 'Bukti terlalu besar tidak dikirim ke server');
    assert.match(node('#proof-error').textContent, /maksimal 2 MB/);
    assert.equal(node('#submit-proof').disabled, false);
    assert.equal(node('#retry-payment').hidden, true, 'Validasi ukuran tidak meminta muat ulang status');
    node('#proof-file').files = [{size: 2 * 1024 * 1024}];
    await submit();
    assert.equal(postCount, 1, 'Batas tepat 2 MB diterima setelah memilih ulang file');
    for (const status of [422, 413, 500]) {
        await reset(status); await submit();
        assert.equal(node('#submit-proof').disabled, false);
        assert.match(node('#proof-error').textContent, status === 413 ? /maksimal 2 MB/ : status === 422 ? /Pesan validasi/ : /Server belum dapat/);
        assert.equal(node('#retry-payment').hidden, true);
    }
    for (const failure of ['network', 'invalid']) {
        await reset(failure); await submit();
        assert.match(node('#payment-status').textContent, /belum dapat dipastikan/);
        assert.equal(node('#submit-proof').disabled, true);
        assert.equal(node('#retry-payment').hidden, false);
        assert.equal(postCount, 1);
    }
    await reset(409); await submit();
    assert.doesNotMatch(node('#history-detail').innerHTML, /id="proof-form"/);
    assert.match(node('#payment-status').textContent, /Status pesanan/);
    await reset(401); await submit(); assert.equal(postCount, 1);
    await reset('pending');
    const first = submit(); await submit(); assert.equal(postCount, 1);
    const uploadingMethods = node('#payment-methods');
    reachPaymentDeadline();
    assert.equal(uploadingMethods.removed, true);
    assert.equal(detailCount, 1, 'Loader tidak mengganti form saat POST upload masih berlangsung');
    mode = 'refresh'; pending({ok: true}); await first;
    assert.match(node('#history-detail').innerHTML, /Bukti pembayaran berhasil dikirim/);
    assert.doesNotMatch(node('#history-detail').innerHTML, /id="proof-form"/);
    assert.equal(postCount, 1);
    await reset('pending');
    const rejected = submit();
    reachPaymentDeadline();
    mode = 'qr';
    failPending(Object.assign(Error('Gagal sementara'), {status: 500}));
    await rejected;
    assert.doesNotMatch(node('#history-detail').innerHTML, /id="(?:payment-methods|proof-form)"/);
    assert.match(node('#payment-status').textContent, /tenggat pembayaran berubah/);
    assert.equal(methodCount, 1, 'Refresh setelah tenggat tidak memuat metode pembayaran lagi');

    const apiContext = {FormData: class {}, csrfToken: () => '', location: {}, fetch: async () => ({status: 200, ok: true, json: async () => {throw Error('bad JSON');}})};
    vm.createContext(apiContext);
    vm.runInContext(source.slice(source.indexOf('async function api('), source.indexOf('\nfunction toast(')), apiContext);
    await assert.rejects(apiContext.api('test'), err => err.uncertain === true);
    apiContext.fetch = async () => ({status: 413, ok: false, json: async () => {throw Error('HTML response');}});
    await assert.rejects(apiContext.api('test', {method: 'POST', body: new apiContext.FormData()}),
        err => err.status === 413 && !err.uncertain && /maksimal 2 MB/.test(err.message));
    apiContext.fetch = async () => ({status: 401, ok: false});
    await assert.rejects(apiContext.api('test'), err => err.status === 401);
    assert.equal(apiContext.location.href, '../login.php');
    console.log('PASS: Payment detail/method/QR failures, upload validation/conflict/session/network/JSON, duplicate guard and confirmed upload with failed refresh');
})().catch(error => {console.error(error); process.exitCode = 1;});
