const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('public/pelanggan/assets/customer.js', 'utf8');
const checkout = source.slice(source.indexOf('function toggleAddressFields()'), source.indexOf('const statusLabels ='));
assert.match(source, /\$\('#continue-checkout'\)\.onclick = openCheckout/);

// Membuat lingkungan DOM tiruan untuk menguji pemulihan alur checkout.
function fixture(api) {
    const dialog = open => ({open, close() { this.open = false; }, showModal() { this.open = true; }});
    const address = {id: 7, label: 'Rumah', nama_penerima: 'Dewi', telepon: '081234567890', alamat: 'Jalan Uji', is_default: true};
    const field = value => ({value});
    const form = {elements: {
        nama_pemesan: field('Dewi'), nama_penerima: field(address.nama_penerima), telepon: field(address.telepon),
        label_alamat: field(address.label), alamat: field(address.alamat), alamat_id: field(''),
        tgl_kirim: {...field('2030-11-18'), removeAttribute() {}}, waktu_kirim: field('12:00'),
        keterangan: field('Catatan pesanan'), simpan_alamat: {checked: true}, jadikan_default: {checked: false}
    }};
    const actions = [], methods = [];
    const retry = {disabled: false};
    const errorMessage = {textContent: ''};
    const elements = {
        '#cart-dialog': dialog(true), '#checkout-dialog': dialog(false), '#continue-checkout': {disabled: false},
        '#cart-checkout-error': {textContent: ''}, '#checkout-form': form, '#checkout-retry': retry,
        '#checkout-error': {textContent: '', innerHTML: '', querySelector: () => errorMessage},
        '#submit-order': {disabled: false, focus() {}}, '#schedule-note': {}, '#address-select': form.elements.alamat_id,
        '#address-fields': {querySelectorAll: () => [form.elements.alamat]},
        '#catalog-delivery-date': {value: '2030-11-18', min: '2030-11-17'},
    };
    const context = {
        $: selector => elements[selector], cart: {1: 4}, catalogClosed: false, savedAddresses: [], checkoutState: '',
        window: {customerInfo: {name: 'Dewi'}}, esc: String, location: {}, toast() {},
        FormData: class { constructor(target) { return Object.entries(target.elements).map(([name, {value}]) => [name, value]); } },
        api: async (url, options) => {
            actions.push(options?.body);
            methods.push(options?.method || 'GET');
            return api(url, options?.body);
        },
    };
    vm.createContext(context);
    vm.runInContext(checkout, context);
    const submit = () => context.submitOrder({preventDefault() {}, currentTarget: form});
    return {context, elements, form, address, actions, methods, retry, submit};
}

(async () => {
    let rejectAddresses;
    let failLoading = true;
    const loading = fixture(() => failLoading ? new Promise((_, reject) => { rejectAddresses = reject; }) : {addresses: []});
    const firstLoad = loading.context.openCheckout();
    await loading.context.openCheckout();
    assert.deepEqual(loading.methods, ['GET'], 'Klik berulang hanya memuat alamat sekali');
    rejectAddresses(new TypeError('Failed to fetch'));
    await firstLoad;
    assert.equal(loading.elements['#cart-dialog'].open, true);
    assert.equal(loading.elements['#checkout-dialog'].open, false);
    assert.match(loading.elements['#cart-checkout-error'].textContent, /Daftar alamat belum dapat dimuat/);
    failLoading = false;
    await loading.context.openCheckout();
    assert.equal(loading.elements['#cart-dialog'].open, false);
    assert.equal(loading.elements['#checkout-dialog'].open, true);

    let orderAttempts = 0;
    const quota = fixture((_, body) => {
        if (!body) return {addresses: [{...quota.address, id: 2}, ...(orderAttempts ? [{...quota.address, is_default: false}] : [])]};
        if (body.action === 'save_address') return {ok: true, id: 7, is_default: false};
        if (++orderAttempts === 1) throw Object.assign(Error('Kuota tidak cukup'), {status: 422});
        return {ok: true, id: 31};
    });
    await quota.context.openCheckout();
    assert.equal(quota.form.elements.alamat_id.value, '2');
    quota.form.elements.alamat_id.value = '';
    quota.form.elements.waktu_kirim.value = '16:30';
    await quota.submit();
    assert.equal(quota.form.elements.alamat_id.value, '7');
    assert.equal(quota.elements['#address-fields'].hidden, true);
    assert.equal(quota.elements['#submit-order'].disabled, false);
    assert.equal(quota.elements['#checkout-error'].textContent, 'Kuota tidak cukup');
    assert.equal(quota.form.elements.keterangan.value, 'Catatan pesanan');
    quota.elements['#checkout-dialog'].close();
    await quota.context.openCheckout();
    assert.equal(quota.form.elements.alamat_id.value, '7');
    assert.equal(quota.form.elements.waktu_kirim.value, '16:30');
    assert.equal(quota.elements['#checkout-error'].textContent, 'Kuota tidak cukup');
    quota.elements['#checkout-dialog'].close();
    quota.elements['#catalog-delivery-date'].value = '2030-11-19';
    await quota.context.openCheckout();
    assert.equal(quota.form.elements.tgl_kirim.value, '2030-11-19');
    assert.equal(quota.form.elements.nama_pemesan.value, 'Dewi');
    await quota.submit();
    assert.equal(quota.actions.filter(body => body?.action === 'save_address').length, 1);
    const orders = quota.actions.filter(body => body?.items);
    assert.deepEqual(orders.map(body => String(body.alamat_id)), ['7', '7']);
    assert.deepEqual(orders.map(body => body.waktu_kirim), ['16:30', '16:30']);
    assert.deepEqual(orders.map(body => body.tgl_kirim), ['2030-11-18', '2030-11-19']);
    assert.equal(quota.context.location.href, 'riwayat.php?order=31');

    let stored = false;
    const lostAddress = fixture((_, body) => {
        if (!body) return {addresses: stored ? [lostAddress.address] : []};
        if (body.action === 'save_address') {
            stored = true;
            throw new TypeError('Failed to fetch');
        }
        return {ok: true, id: 31};
    });
    await lostAddress.context.openCheckout();
    await lostAddress.submit();
    assert.equal(lostAddress.elements['#submit-order'].disabled, true);
    assert.match(lostAddress.elements['#checkout-error'].innerHTML, /Muat ulang alamat/);
    await lostAddress.submit();
    assert.deepEqual(lostAddress.methods, ['GET', 'POST']);
    await lostAddress.retry.onclick();
    assert.deepEqual(lostAddress.methods, ['GET', 'POST', 'GET']);
    assert.equal(lostAddress.form.elements.alamat_id.value, '7');
    await lostAddress.submit();
    assert.equal(lostAddress.actions.filter(body => body?.action === 'save_address').length, 1);

    const lostOrder = fixture((_, body) => {
        if (!body) return {addresses: [lostOrder.address]};
        throw Object.assign(Error('Respons server tidak valid'), {status: 502, uncertain: true});
    });
    await lostOrder.context.openCheckout();
    await lostOrder.submit();
    assert.match(lostOrder.elements['#checkout-error'].innerHTML, /href="riwayat.php" target="_blank"/);
    lostOrder.elements['#checkout-dialog'].close();
    await lostOrder.context.openCheckout();
    assert.equal(lostOrder.elements['#submit-order'].disabled, true);
    assert.equal(lostOrder.context.cart[1], 4);
    await lostOrder.submit();
    assert.deepEqual(lostOrder.methods, ['GET', 'POST']);
    await lostOrder.retry.onclick();
    assert.equal(lostOrder.elements['#submit-order'].disabled, false);
    assert.deepEqual(lostOrder.methods, ['GET', 'POST'], 'Konfirmasi cek Riwayat tidak mengirim pesanan');
    console.log('PASS: checkout mempertahankan keranjang, memilih kembali alamat tersimpan, dan menunggu konfirmasi saat hasil POST belum pasti');
})().catch(error => { console.error(error); process.exitCode = 1; });
