const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('public/admin/assets/admin.js', 'utf8');
const start = source.indexOf('async function orderDetail() {');
const end = source.indexOf('\nshell();', start);
const uploadStart = source.indexOf('async function uploadDispatchPhoto(');
const uploadEnd = source.indexOf('\nfunction toast(', uploadStart);
// Helper CSRF didefinisikan sebelum api(); sertakan agar upload langsung punya token.
const csrfStart = source.indexOf('const csrfToken = () =>');
const apiStart = source.indexOf('async function api(', csrfStart);
assert.notEqual(csrfStart, -1, 'csrfToken helper exists');
assert.notEqual(apiStart, -1, 'api boundary after csrfToken exists');
const csrfHelpers = source.slice(csrfStart, apiStart);
assert.notEqual(start, -1, 'orderDetail function exists');
assert.notEqual(end, -1, 'orderDetail function boundary exists');
assert.notEqual(uploadStart, -1, 'uploadDispatchPhoto function exists');
assert.notEqual(uploadEnd, -1, 'uploadDispatchPhoto function boundary exists');

const elements = new Map();
const element = () => ({ innerHTML: '', outerHTML: '', hidden: false, style: {} });
const rescheduleFields = { tanggal_usulan: { value: '' }, alasan: { value: '' } };
const rescheduleForm = { elements: rescheduleFields, reset() {
    rescheduleFields.tanggal_usulan.value = '';
    rescheduleFields.alasan.value = '';
} };
const rescheduleDialog = { open: false, showModal() { this.open = true; }, close() { this.open = false; } };
let uploadForm = null;
let fileInput = { files: [] };
let uploadHandler;
const uploadedPhotos = [];
const postedActions = [];
const itemBox = { dataset: { itemCheck: '1' }, checked: true, disabled: true };
let itemBoxes = [];
const timers = [];
let reviewFails = false, confirmed = true, confirmation = '', reloaded = 0;
const actionButtons = ['reject', 'validate', 'complete', 'review_cancellation', 'offer_reschedule'].map(orderAction => ({ dataset: { orderAction }, hidden: false, disabled: false, style: {} }));
const orderResponse = {
    id: 42,
    kode: 'ORD-42',
    status: 'selesai',
    foto_kiriman_list: ['uploads/dispatch/dispatch-42.jpg'],
};
const context = {
    URLSearchParams,
    location: { search: '?id=42', reload() { reloaded++; } },
    $: (selector) => {
        if (selector === '#dispatch-photo-form') return uploadForm;
        if (selector === '#reschedule-order-form') return rescheduleForm;
        if (selector === '#reschedule-order-dialog') return rescheduleDialog;
        if (selector === 'button') return { disabled: false };
        if (selector === 'input[type="file"]') return fileInput;
        if (!elements.has(selector)) elements.set(selector, element());
        return elements.get(selector);
    },
    $$: (selector) => {
        if (selector === '[data-order-action]') return actionButtons;
        if (selector === '[data-item-check]') return itemBoxes;
        return [];
    },
    api: async (url, options) => {
        if (options?.method === 'POST') {
            postedActions.push(JSON.parse(JSON.stringify(options.body)));
            if (reviewFails) throw new Error('Tinjauan belum dapat disimpan');
            return { ok: true };
        }
        return orderResponse;
    },
    dateLabel: () => '-',
    esc: (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
    })[char]),
    money: () => 'Rp 0',
    uploadDispatchPhoto: async (id, photo) => uploadedPhotos.push({ id, photo }),
    toast: () => {},
    setTimeout: callback => timers.push(callback),
    confirmDialog: async (title, message) => { confirmation = message; return confirmed; },
};

vm.createContext(context);
vm.runInContext(source.slice(source.indexOf('function badge('), source.indexOf('function dateLabel(')), context);
vm.runInContext(source.slice(source.indexOf('function cancellationSourceLabel('), source.indexOf('function countUp(')), context);
vm.runInContext(source.slice(start, end), context);

(async () => {
    await context.orderDetail();
    const detail = elements.get('#order-detail').innerHTML;
    assert.match(detail, /Data daftar menu tidak tersedia/);
    assert.match(detail, /dispatch-42\.jpg/);
    assert.equal(elements.get('#detail-actions').hidden, true);

    Object.assign(orderResponse, {
        sumber: 'online',
        akun_pemesan: 'rinase',
        status_updated_at: '2030-11-18T18:30:00Z',
        bukti_bayar: 'uploads/payments/proof.jpg',
        menu: [{ nama: 'Menu uji', qty: 4, harga: 0, subtotal: 0, item_id: 1, sudah_dicek: true }],
    });
    await context.orderDetail();
    assert.match(elements.get('#detail-status').outerHTML, />Selesai</);
    assert.match(elements.get('#order-detail').innerHTML, /Menunggu konfirmasi penerimaan/);
    for (const settings of [
        { sumber: 'offline', akun_pemesan: 'rinase' },
        { sumber: 'online', akun_pemesan: null },
        { sumber: 'online', akun_pemesan: 'Nama pemesan', can_confirm_received: false },
    ]) {
        Object.assign(orderResponse, settings);
        await context.orderDetail();
        assert.doesNotMatch(elements.get('#order-detail').innerHTML, /Menunggu konfirmasi penerimaan/);
    }
    orderResponse.status = 'diterima';
    orderResponse.can_offer_reschedule = true;
    itemBoxes = [itemBox];
    await context.orderDetail();
    const receivedDetail = elements.get('#order-detail').innerHTML;
    assert.match(elements.get('#detail-status').outerHTML, />✓ Diterima</);
    assert.match(receivedDetail, /Dikonfirmasi pelanggan<\/span><b>19 Nov 2030,? 01[.:]30 WIB/);
    assert.match(receivedDetail, /api\/proof\.php\?order=42/);
    assert.match(receivedDetail, /dispatch-42\.jpg/);
    assert.match(receivedDetail, /data-item-check="1" checked disabled/);
    assert.doesNotMatch(receivedDetail, /Menunggu konfirmasi penerimaan|id="dispatch-photo-form"/);
    assert.equal(elements.get('#detail-actions').hidden, true);
    for (const button of actionButtons) await button.onclick();
    await itemBox.onchange();
    await rescheduleForm.onsubmit({ preventDefault() {} });
    assert.equal(postedActions.length, 0, 'Received orders cannot be mutated from the detail UI');
    itemBoxes = [];
    delete orderResponse.menu;
    delete orderResponse.can_offer_reschedule;
    delete orderResponse.bukti_bayar;

    for (const [status, photo] of [['diproses', 'uploads/dispatch/old.jpg'], ['selesai', 'uploads/dispatch/old.jpg'], ['selesai', ''], ['diproses', ''], ['menunggu_validasi', '']]) {
        orderResponse.status = status;
        orderResponse.foto_kiriman = photo;
        delete orderResponse.foto_kiriman_list;
        await context.orderDetail();
        const html = elements.get('#order-detail').innerHTML;
        assert.equal(html.includes('class="dispatch-photo"'), Boolean(photo));
        assert.equal(html.includes('id="dispatch-photo-form"'), status === 'diproses');
    }
    orderResponse.status = 'selesai';
    orderResponse.foto_kiriman_list = ['uploads/dispatch/one.jpg', 'uploads/dispatch/two.jpg', 'uploads/dispatch/three.jpg'];
    await context.orderDetail();
    assert.equal((elements.get('#order-detail').innerHTML.match(/class="dispatch-photo"/g) || []).length, 3);

    orderResponse.menu = [{ nama: 'Menu uji', qty: 2, harga: 0, subtotal: 0, item_id: 1 }];
    await context.orderDetail();
    const completeDetail = elements.get('#order-detail').innerHTML;
    assert.match(completeDetail, /Menu uji/);
    assert.match(completeDetail, /Centang setiap menu/);
    assert.doesNotMatch(completeDetail, /Data daftar menu tidak tersedia/);

    orderResponse.status = 'diproses';
    uploadForm = { addEventListener: (event, handler) => { uploadHandler = handler; } };
    fileInput.files = [{ name: 'menu-1.jpg', size: 1024 }, { name: 'menu-2.jpg', size: 1024 }];
    await context.orderDetail();
    await uploadHandler({ preventDefault() {} });
    assert.deepEqual(uploadedPhotos.map(({ id, photo }) => [id, photo.name]), [
        [42, 'menu-1.jpg'],
        [42, 'menu-2.jpg'],
    ]);

    uploadedPhotos.length = 0;
    fileInput.files = [{ name: 'too-large.jpg', size: 2 * 1024 * 1024 + 1 }];
    await context.orderDetail();
    await uploadHandler({ preventDefault() {} });
    assert.equal(uploadedPhotos.length, 0);

    uploadForm = null;
    orderResponse.status = 'dibatalkan';
    orderResponse.bukti_bayar = 'uploads/payments/kept.png';
    orderResponse.nama_pembayar = 'Pembayar';
    orderResponse.cancellation_source = 'pelanggan';
    orderResponse.status_before_cancel = 'diproses';
    orderResponse.cancelled_at = '2030-11-18T08:00:00+07:00';
    orderResponse.production_stop_required = true;
    orderResponse.reviewed_at = null;
    await context.orderDetail();
    const cancelled = elements.get('#order-detail').innerHTML;
    assert.match(cancelled, /Dibatalkan oleh pelanggan/);
    assert.match(cancelled, /class="panel-heading"[^]*<\/div><div class="cancellation-meta">/);
    assert.doesNotMatch(cancelled.slice(cancelled.indexOf('class="panel-heading"'), cancelled.indexOf('class="cancellation-meta"')), /class="detail-pair"/);
    assert.doesNotMatch(cancelled.slice(cancelled.indexOf('class="order-summary"')), /<span>Selesai<\/span>/, 'canceled status is not repeated inside the order summary');
    assert.match(cancelled, /api\/proof\.php\?order=42/, 'proof is loaded through authenticated proxy');
    assert.match(cancelled, /Foto pesanan tersimpan/);
    assert.match(cancelled, /Daftar menu disimpan sebagai riwayat/);
    assert.match(cancelled, /data-item-check="1"[^>]*disabled/);
    assert.doesNotMatch(cancelled, /id="dispatch-photo-form"/);
    assert.match(cancelled, /bukan konfirmasi refund selesai/);
    assert.match(cancelled, /Yang perlu diperiksa/);
    assert.match(cancelled, /Bukti bayar yang diunggah belum memastikan dana diterima/);
    const reviewButton = actionButtons.find(button => button.dataset.orderAction === 'review_cancellation');
    assert.equal(reviewButton.hidden, false);
    assert.equal(actionButtons.filter(button => !button.hidden).length, 1);
    assert.equal(postedActions.length, 0, 'Opening a canceled order must not mark it reviewed');
    confirmed = false;
    await reviewButton.onclick();
    assert.equal(postedActions.length, 0);
    confirmed = true;
    reviewFails = true;
    await reviewButton.onclick();
    assert.equal(reviewButton.disabled, false);
    assert.equal(elements.get('#review-cancellation-error').textContent, 'Tinjauan belum dapat disimpan');
    assert.match(confirmation, /bukan konfirmasi.*refund/i);
    reviewFails = false;
    timers.length = 0;
    await reviewButton.onclick();
    assert.deepEqual(postedActions.at(-1), { id: 42, action: 'review_cancellation' });
    assert.equal(reviewButton.disabled, true);
    timers.at(-1)();
    assert.equal(reloaded, 1);
    orderResponse.reviewed_at = '2030-11-19T09:00:00+07:00';
    orderResponse.reviewed_by_name = 'Admin Penguji';
    await context.orderDetail();
    assert.equal(reviewButton.hidden, true);
    assert.equal(elements.get('#detail-actions').hidden, true);
    assert.match(elements.get('#order-detail').innerHTML, /Admin Penguji/);
    orderResponse.cancellation_source = null;
    orderResponse.status_before_cancel = null;
    orderResponse.cancelled_at = null;
    await context.orderDetail();
    assert.match(elements.get('#order-detail').innerHTML, /Sumber belum tercatat/);
    assert.match(elements.get('#order-detail').innerHTML, /Waktu status tercatat/);

    orderResponse.status = 'ditolak';
    orderResponse.alasan_penolakan = '<script>alert(1)</script>Nominal transfer tidak sesuai.';
    await context.orderDetail();
    const rejectedDetail = elements.get('#order-detail').innerHTML;
    assert.match(rejectedDetail, /Alasan penolakan/);
    assert.match(rejectedDetail, /&lt;script&gt;/);
    assert.doesNotMatch(rejectedDetail, /<script>/);

    orderResponse.status = 'diproses';
    orderResponse.menu = [{ nama: 'Menu uji', qty: 2, harga: 10, subtotal: 20, item_id: 1, sudah_dicek: false }];
    orderResponse.reschedule_offer = { status_tawaran: 'menunggu', status_asal: 'diproses', tanggal_asal: '2030-11-20',
        tanggal_usulan: '2030-11-22', alasan: 'Tanggal lama ditutup', dibuat_at: '2030-11-18T10:00:00+07:00', berlaku_sampai: '2030-11-19T10:00:00+07:00' };
    orderResponse.can_offer_reschedule = true;
    await context.orderDetail();
    const pendingOfferDetail = elements.get('#order-detail').innerHTML;
    assert.match(pendingOfferDetail, /Jeda produksi/);
    assert.match(pendingOfferDetail, /data-item-check="1"[^>]*disabled/);
    assert.doesNotMatch(pendingOfferDetail, /id="dispatch-photo-form"/);
    assert.equal(actionButtons.find(button => button.dataset.orderAction === 'complete').hidden, true);
    const offerButton = actionButtons.find(button => button.dataset.orderAction === 'offer_reschedule');
    assert.equal(offerButton.hidden, false);
    await offerButton.onclick();
    assert.equal(rescheduleDialog.open, true);
    assert.equal(rescheduleFields.tanggal_usulan.value, '2030-11-22');
    rescheduleFields.tanggal_usulan.value = '2030-11-23';
    rescheduleFields.alasan.value = 'Tanggal lama libur';
    const postsBeforeReschedule = postedActions.length;
    confirmed = false;
    confirmation = '';
    await rescheduleForm.onsubmit({ preventDefault() {} });
    assert.match(confirmation, /2030-11-23/);
    assert.equal(postedActions.length, postsBeforeReschedule, 'Canceling offer_reschedule confirmation must abort POST');
    assert.equal(rescheduleDialog.open, true, 'Canceling offer_reschedule keeps dialog open');
    confirmed = true;
    confirmation = '';
    await rescheduleForm.onsubmit({ preventDefault() {} });
    assert.match(confirmation, /2030-11-23/);
    assert.deepEqual(postedActions.at(-1), { action: 'offer_reschedule', id: 42,
        tanggal_usulan: '2030-11-23', alasan: 'Tanggal lama libur' });
    assert.equal(rescheduleDialog.open, false);
    timers.at(-1)();
    assert.equal(reloaded, 2);
    orderResponse.can_offer_reschedule = false;
    await context.orderDetail();
    assert.equal(offerButton.hidden, true);

    const formEntries = [];
    let responseText = '<br /><b>Warning</b>: POST Content-Length exceeded {"ok":true}';
    const uploadContext = {
        FormData: class {
            append(...entry) { formEntries.push(entry); }
        },
        // Meta tag CSRF seperti layout asli (D1).
        document: {
            querySelector: (selector) =>
                selector === 'meta[name="csrf-token"]' ? { content: 'detail-test' } : null,
        },
        fetch: async () => ({ text: async () => responseText, ok: true }),
    };
    vm.createContext(uploadContext);
    vm.runInContext(csrfHelpers + source.slice(uploadStart, uploadEnd), uploadContext);
    await uploadContext.uploadDispatchPhoto(42, { name: 'menu.jpg' });
    assert.deepEqual(formEntries.map(([name]) => name), ['action', 'id', 'foto_kiriman[]']);
    responseText = '<br /><b>Warning</b>: POST Content-Length exceeds post_max_size';
    await assert.rejects(
        uploadContext.uploadDispatchPhoto(42, { name: 'menu.jpg' }),
        /Ukuran total upload melewati batas server/,
    );
    console.log('PASS: Detail Admin menjaga bukti dan foto, menampilkan penerimaan WIB, mengunci aksi setelah diterima, dan menangani tinjauan pembatalan.');
})().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
