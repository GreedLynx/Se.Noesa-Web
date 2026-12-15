const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('public/pelanggan/assets/customer.js', 'utf8');
const wireDate = source.slice(source.indexOf('function wireCatalogDate()'), source.indexOf('// Menyiapkan pencarian,'));
const storage = new Map();
const key = 'senoesa.catalogDeliveryDate';
const minimum = '2030-12-22';
const sessionStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: key => storage.delete(key),
};

// Setiap fixture mewakili dokumen Menu baru setelah navigasi dalam tab yang sama.
function menu(storageApi = sessionStorage, min = minimum) {
    const input = { value: min, min, addEventListener(type, listener) { this[type] = listener; } };
    const context = { $: () => input, sessionStorage: storageApi };
    vm.createContext(context);
    vm.runInContext(wireDate, context);
    context.wireCatalogDate();
    return input;
}

const first = menu();
assert.equal(first.value, minimum);
first.value = '2030-12-23';
first.input();
assert.equal(storage.get(key), '2030-12-23');
assert.equal(menu().value, '2030-12-23', 'Tanggal tetap setelah Menu → Riwayat → Menu');
assert.equal(menu().value, '2030-12-23', 'Tanggal tetap setelah Menu → Notifikasi → Menu');

const checkoutDate = menu();
checkoutDate.value = '2030-12-24';
checkoutDate.input();
assert.equal(menu().value, '2030-12-24', 'Perubahan dari checkout ikut tersimpan');
assert.equal(menu(sessionStorage, '2030-12-25').value, '2030-12-25', 'Tanggal lama mengikuti minimum H+7 terbaru');

for (const saved of ['2030-12-21', 'bukan tanggal', '2030-12-99', '2031-02-29', '2030-13-01', '']) {
    storage.set(key, saved);
    assert.equal(menu().value, minimum, 'Tanggal tidak valid atau kedaluwarsa: ' + saved);
    assert.equal(storage.get(key), minimum);
}

const empty = menu();
empty.value = '';
empty.input();
assert.equal(storage.has(key), false, 'Tanggal kosong tidak disimpan');
const blocked = {
    getItem() { throw new Error('Storage diblokir'); },
    setItem() { throw new Error('Storage diblokir'); },
    removeItem() { throw new Error('Storage diblokir'); },
};
const fallback = menu(blocked);
assert.equal(fallback.value, minimum);
fallback.value = '2030-12-23';
assert.doesNotThrow(() => fallback.input());

assert.match(source, /function catalogPage\(\)\s*\{\s*wireCatalogDate\(\);/, 'Pulihkan sebelum permintaan katalog pertama');
assert.match(source, /\$\('#catalog-delivery-date'\)\.value = e\.target\.value;\s*\$\('#catalog-delivery-date'\)\.dispatchEvent\(new Event\('input'/, 'Checkout memperbarui tanggal tersimpan');
console.log('PASS: tanggal tetap saat navigasi, sinkron checkout, batas H+7, nilai rusak, dan storage diblokir');
