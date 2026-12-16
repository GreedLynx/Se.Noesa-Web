const MIN_ORDER_QTY = 4;
// Menghitung seluruh porsi yang saat ini tersimpan di keranjang.
const cartTotalQty = () => Object.values(cart).reduce((sum, qty) => sum + Number(qty || 0), 0);
// Membantu memilih satu atau banyak elemen HTML dari dokumen.
const $ = (s, r = document) => r.querySelector(s),
    $$ = (s, r = document) => [...r.querySelectorAll(s)];
// Memformat nilai uang ke bentuk rupiah untuk ditampilkan.
const money = n => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
// Mengubah teks menjadi teks HTML aman agar tidak dibaca sebagai markup.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
}[c]));

// Token CSRF dari meta tag layout; hanya dilampirkan pada permintaan mutasi (D1).
const csrfToken = () =>
    document.querySelector('meta[name="csrf-token"]')?.content || "";

// Mengirim permintaan API pelanggan dengan token CSRF dan menangani responsnya.
async function api(url, options = {}) {
    const headers = {...options.headers};
    if (!(options.body instanceof FormData)) headers['Content-Type'] = 'application/json';
    if (options.method && options.method.toUpperCase() !== 'GET') {
        headers['X-CSRF-Token'] = csrfToken();
    }

    const response = await fetch(url, {
        ...options,
        headers,
        body: options.body instanceof FormData
            ? options.body
            : options.body ? JSON.stringify(options.body) : undefined
    });
    if (response.status === 401) {
        location.href = '../login.php';
        throw Object.assign(Error('Sesi berakhir. Silakan masuk kembali.'), {status: 401})
    }
    if (response.status === 413 && options.body instanceof FormData) {
        throw Object.assign(Error('Ukuran bukti pembayaran maksimal 2 MB. Pilih gambar yang lebih kecil.'), {status: 413});
    }
    const data = await response.json().catch(() => {
        throw Object.assign(Error('Respons server tidak valid. Silakan muat ulang.'), {status: response.status, uncertain: true})
    });
    if (!response.ok) throw Object.assign(Error(data.error || 'Terjadi kesalahan'), {status: response.status});

    return data
}

// Menampilkan pesan sementara kepada pelanggan.
function toast(message) {
    const el = $('#customer-toast');
    if (!el) return;

    el.textContent = message;
    el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), 2600)
}

// Menampilkan dialog konfirmasi dan mengembalikan jawaban pelanggan.
function confirmDialog(title, message, confirmLabel = 'Ya, Lanjutkan') {
    return new Promise(resolve => {
        const dialog = document.createElement('dialog');
        dialog.className = 'customer-dialog customer-logout-confirm';
        dialog.setAttribute('aria-labelledby', 'customer-confirm-title');
        dialog.innerHTML = '<div class="cancel-order-icon" aria-hidden="true">?</div><h2 id="customer-confirm-title"></h2><p class="cancel-order-message"></p><div class="customer-logout-actions"><button type="button" data-cancel>Batal</button><button type="button" data-confirm></button></div>';
        dialog.querySelector('#customer-confirm-title').textContent = title;
        dialog.querySelector('.cancel-order-message').textContent = message;
        dialog.querySelector('[data-confirm]').textContent = confirmLabel;
        // Menutup dialog, membersihkan elemennya, lalu mengembalikan pilihan.
        const done = value => { dialog.close(); dialog.remove(); resolve(value); };
        dialog.querySelector('[data-cancel]').onclick = () => done(false);
        dialog.querySelector('[data-confirm]').onclick = () => done(true);
        dialog.oncancel = event => { event.preventDefault(); done(false); };
        dialog.onclick = event => { if (event.target === dialog) done(false); };
        document.body.appendChild(dialog);
        dialog.showModal();
    });
}

// Memastikan pelanggan memahami dampak pembatalan sebelum pesanan dibatalkan.
function confirmCancelOrder(message) {
    return new Promise(resolve => {
        const dialog = document.createElement('dialog');
        dialog.className = 'customer-dialog cancel-order-dialog';
        dialog.setAttribute('aria-labelledby', 'cancel-order-title');
        dialog.innerHTML = '<div class="cancel-order-icon" aria-hidden="true">!</div><h2 id="cancel-order-title">Batalkan Pesanan</h2><p class="cancel-order-message"></p><div class="cancel-order-actions"><button type="button" class="customer-button secondary" data-cancel>Batal</button><button type="button" class="customer-button" data-confirm>Ya, Batalkan</button></div>';
        dialog.querySelector('.cancel-order-message').textContent = message;
        // Menutup dialog pembatalan dan mengembalikan jawaban pelanggan.
        const done = value => { dialog.close(); dialog.remove(); resolve(value); };
        dialog.querySelector('[data-cancel]').onclick = () => done(false);
        dialog.querySelector('[data-confirm]').onclick = () => done(true);
        dialog.oncancel = event => { event.preventDefault(); done(false); };
        dialog.onclick = event => { if (event.target === dialog) done(false); };
        document.body.appendChild(dialog);
        dialog.showModal();
    });
}

// Menghubungkan tombol keluar akun ke konfirmasi dan permintaan logout.
function wireLogout() {
    $$('[data-logout]').forEach(b => b.onclick = async () => {
        const confirmed = await confirmDialog(
            'Keluar Akun',
            'Apakah Anda yakin ingin keluar dari akun pelanggan se.noesa?',
            'Ya, Keluar',
            'primary'
        );
        if (!confirmed) return;
        b.disabled = true;
        try {
            await api('../api/auth.php?a=logout');
            location.href = '../login.php'
        } catch (e) {
            b.disabled = false;
            toast(e.message)
        }
    })
}

// Menghasilkan jalur gambar produk yang aman, termasuk gambar bawaan.
function imagePath(name) {
    const raw = String(name || '');
    if (/^uploads\/(products|payment-methods)\//i.test(raw)) return '../' + raw;

    const file = raw.replace(/[^a-zA-Z0-9_.-]/g, '');
    return file ? '../assets/img/produk/' + file : '../assets/img/produk/NK-01.png'
}

let catalog = [], productCache = {
}, category = '', schedule = null, catalogClosed = false, cart = {
}, activeProduct = null, activeQty = 1, searchTimer, savedAddresses = [];
let checkoutState = '';
// Mempertahankan tanggal katalog selama navigasi dalam tab yang sama.
function wireCatalogDate() {
    const input = $('#catalog-delivery-date');
    const storageKey = 'senoesa.catalogDeliveryDate';
    try {
        const saved = sessionStorage.getItem(storageKey);
        if (/^\d{4}-\d{2}-\d{2}$/.test(saved) && saved >= input.min) {
            const date = new Date(saved + 'T00:00:00Z');
            if (!Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === saved) {
                input.value = saved;
            }
        }
    } catch {
        // Tanggal tetap bisa dipilih saat penyimpanan browser diblokir.
    }
    const saveDate = () => {
        try {
            if (input.value && input.value >= input.min) {
                sessionStorage.setItem(storageKey, input.value);
            } else {
                sessionStorage.removeItem(storageKey);
            }
        } catch {
            // Penyimpanan bersifat opsional; jangan menghalangi pemuatan katalog.
        }
    };
    saveDate();
    input.addEventListener('input', saveDate);
}
// Menyiapkan pencarian, filter, kalender, dan keranjang pada halaman katalog.
function catalogPage() {
    wireCatalogDate();
    const shortcut = document.querySelector('.catalog-search-shortcut');
    const contactShortcut = document.querySelector('.catalog-contact-shortcut');
    const searchField = document.querySelector('.customer-search');
    if (shortcut && searchField && 'IntersectionObserver' in window) {
        const header = document.querySelector('.customer-top');
        const observer = new IntersectionObserver(([entry]) => {
            shortcut.hidden = entry.boundingClientRect.bottom > entry.rootBounds.top;
        }, { rootMargin: `-${header.getBoundingClientRect().height}px 0px 0px 0px`, threshold: [0, 1] });
        observer.observe(searchField);
        shortcut.onclick = () => {
            const input = document.querySelector('#catalog-search');
            input.focus({ preventScroll: true });
            input.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'center' });
        };
    }
    if (contactShortcut) {
        const digits = String(window.snoesaContact?.adminWhatsapp || '').replace(/\D/g, '');
        if (digits) {
            contactShortcut.href = `https://wa.me/${encodeURIComponent(digits)}`;
            contactShortcut.target = '_blank';
            contactShortcut.rel = 'noopener';
        } else {
            contactShortcut.remove();
        }
    }
    const search = $('#catalog-search'),
        filters = $$('#catalog-category-tabs [data-category]');
    // Menyamakan tampilan tombol kategori dengan kategori katalog aktif.
    const syncFilters = () => filters.forEach(x => {
        const active = x.dataset.category === category;
        x.classList.toggle('active', active);
        x.setAttribute('aria-pressed', active);
    });

    syncFilters();
    filters.forEach(b => b.onclick = () => {
        if (category === b.dataset.category) return;

        category = b.dataset.category;
        syncFilters();
        $('#menu-grid').scrollTo({top: 0, behavior: 'smooth'});
        refreshCatalog();
    });

    search.oninput = () => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(refreshCatalog, 200)
    };
    $('#checkout-button').onclick = openCart;
    $('#continue-checkout').onclick = openCheckout;
    $$('[data-close-cart]').forEach(b => b.onclick = () => $('#cart-dialog').close());
    $$('[data-close-detail]').forEach(b => b.onclick = () => $('#detail-dialog').close());

    const detailDialog = $('#detail-dialog'),
        detailContent = $('#detail-content'),
        cartDialog = $('#cart-dialog'),
        checkoutDialog = $('#checkout-dialog');
    detailContent.addEventListener('click', e => {
        if (e.target.closest('.quantity-control')) e.stopPropagation()
    });
    // Pola yang sama dengan detail/history dialog: klik backdrop menutup,
    // klik di dalam konten tidak menutup. Escape/fokus tetap ditangani native <dialog>.
    detailDialog.addEventListener('click', e => {
        if (e.target === detailDialog) detailDialog.close()
    });
    cartDialog.addEventListener('click', e => {
        if (e.target === cartDialog) cartDialog.close()
    });
    checkoutDialog.addEventListener('click', e => {
        if (e.target === checkoutDialog) checkoutDialog.close()
    });
    $$('[data-close-checkout]').forEach(b => b.onclick = () => checkoutDialog.close());
    $('#address-select').onchange = () => toggleAddressFields();
    $('#checkout-form').onsubmit = submitOrder;
    $('#catalog-delivery-date').onchange = () => refreshCatalog();
    $('#checkout-form').elements.tgl_kirim.onchange = async e => {
        $('#catalog-delivery-date').value = e.target.value;
        $('#catalog-delivery-date').dispatchEvent(new Event('input', { bubbles: true }));
        try {
            await loadCatalog();
            $('#schedule-note').textContent = catalogClosed
                ? 'Tanggal ini libur. Pesanan untuk tanggal tersebut tidak dapat dikirim.'
                : 'Sisa kapasitas mengikuti tanggal ' + e.target.value + '. Kuota diperiksa kembali saat pesanan dikirim.';
            $('#submit-order').disabled = catalogClosed || checkoutBlocked();
        } catch (err) {
            if (!checkoutBlocked()) $('#checkout-error').textContent = err.message;
        }
    };

    refreshCatalog();
}
// Meminta ulang katalog sesuai tanggal pengiriman yang sedang dipilih.
async function refreshCatalog() {
    try {
        await loadCatalog();
    } catch (err) {
        const grid = $('#menu-grid');
        grid.innerHTML = '<div class="empty-state catalog-error"><p>' + esc(err.message) + '</p><button type="button" class="customer-button secondary" data-retry-catalog>Coba lagi</button></div>';
        $('[data-retry-catalog]').onclick = refreshCatalog;
    }
}
// Mengambil data katalog lalu menggambar kartu menu dan ketersediaannya.
async function loadCatalog() {
    const grid = $('#menu-grid');
    const day = $('#catalog-delivery-date').value;
    const d = await api('api/catalog.php?tgl_kirim=' + encodeURIComponent(day));
    if (day !== $('#catalog-delivery-date').value) return;
    catalogClosed = Boolean(d.tanggal_libur);
    const deliveryHint = $('#delivery-hint');
    deliveryHint.textContent = catalogClosed ? 'Tanggal ini libur. Pilih tanggal lain.' : '';
    deliveryHint.hidden = !catalogClosed;
    const fullHint = $('#quota-full-hint');
    if (fullHint) {
        const full = Array.isArray(d.habis) ? d.habis : [];
        if (full.length && !catalogClosed) {
            const label = new Date(d.tanggal + 'T00:00:00+07:00').toLocaleDateString('id-ID', {
                day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta'
            });
            fullHint.textContent = 'Beberapa menu habis pada ' + label + '. Pilih menu atau tanggal lain.';
            fullHint.hidden = false;
        } else {
            fullHint.textContent = '';
            fullHint.hidden = true;
        }
    }
    $('#checkout-button').disabled = catalogClosed;
    const previous = productCache;
    productCache = Object.fromEntries(d.items.map(p => [p.id, p]));
    const invalid = Object.entries(cart)
        .filter(([id, qty]) => !productCache[id] || qty > Number(productCache[id].sisa))
        .map(([id]) => id);
    for (const id of invalid)
        if (!productCache[id] && previous[id])
            productCache[id] = {...previous[id], sisa: 0, kuota_harian: 0};
    if (invalid.length) toast('Sebagian menu keranjang tidak tersedia untuk tanggal ini. Periksa keranjang sebelum melanjutkan.');

    catalog = d.items.filter(p =>
        (!category || p.kategori === category)
        && (!$('#catalog-search').value.trim()
            || (p.nama + ' ' + p.kode).toLowerCase().includes($('#catalog-search').value.trim().toLowerCase()))
    );
    schedule = d.schedule;
    grid.innerHTML = catalog.length ? catalog.map((p, i) => {
        const pSisa = Number(p.sisa);
        const state = p.stok_status || (pSisa <= 0 ? 'full' : 'available');
        const available = p.available !== false && state !== 'full' && state !== 'closed';
        return '<article class="menu-card stock-' + esc(state) + (available ? '' : ' menu-unavailable')
            + '" data-product="' + Number(p.id) + '"' + (available ? '' : ' role="button" tabindex="0" aria-label="Lihat detail ' + esc(p.nama) + ', sisa kuota ' + pSisa + ' porsi"')
            + ' style="--i:' + i + '">'
            + (pSisa <= 0 ? '<span class="menu-warning">Stok habis</span>' : '')
            + '<div class="menu-photo"><img class="menu-image" data-open-product="' + Number(p.id) + '" src="' + esc(imagePath(p.gambar))
            + '" alt="' + esc(p.nama) + '" onerror="this.src=\'../assets/img/produk/NK-01.png\'"></div><div class="menu-card-copy"><span class="category-pill">'
            + esc(p.kategori) + '</span><h3>' + esc(p.nama) + '</h3><p>Min. ' + Number(p.minimum || Math.max(MIN_ORDER_QTY, Number(p.min_pesan))) + ' porsi'
            + (showRemainingStock(p, pSisa) ? ' · Sisa kuota: ' + pSisa + ' porsi' : '') + '</p><strong class="menu-price">' + money(p.harga) + '</strong></div><div class="menu-action">'
            + '<button class="menu-add" data-add="' + Number(p.id) + '" aria-label="Lihat ' + esc(p.nama) + '"' + (available ? '' : ' disabled') + '>+</button></div></article>';
    }).join(''): '<div class="empty-state">Menu tidak ditemukan.</div>';

    $$('[data-product]').forEach(card => {
        // Membuka detail produk yang terhubung dengan kartu katalog ini.
        const open = () => showProduct(catalog.find(p => Number(p.id) === Number(card.dataset.product)));
        card.onclick = e => {
            if (!e.target.closest('[data-add]')) open();
        };
        card.onkeydown = e => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                open();
            }
        };
    });
    $$('[data-add]').forEach(b => b.onclick = e => {
        e.stopPropagation();
        if (b.disabled) return;
        const product = catalog.find(p => Number(p.id) === Number(b.dataset.add));
        if (product) showProduct(product)
    });
    $$('[data-open-product]').forEach(image => image.onclick = e => {
        e.stopPropagation();
        const product = catalog.find(p => Number(p.id) === Number(image.dataset.openProduct));
        if (product) showProduct(product)
    });
    renderCart();
}
// Menentukan apakah sisa stok menu sudah berada di bawah setengah kuotanya.
function showRemainingStock(product, remaining) {
    const quota = Number(product.kuota);
    return Number.isFinite(quota) && quota > 0 && Number.isFinite(remaining) && remaining < quota * 0.5;
}
// Membuka detail menu dan mengatur pilihan jumlah porsinya.
function showProduct(product) {
    if (!product) return;
    activeProduct = product;
    const inCart = Number(cart[product.id] || 0);
    const productMinimum = Math.max(MIN_ORDER_QTY, Number(product.min_pesan));
    const minimum = Math.max(1, productMinimum - inCart);
    const available = Math.max(0, Number(product.sisa) - inCart);
    const maximum = available;
    activeQty = Math.min(maximum, minimum);
    const sisaAfter = available - activeQty;
    $('#detail-content').innerHTML = '<div class="detail-product detail-compact"><div class="detail-compact-hero"><img class="detail-compact-image" src="'
        + esc(imagePath(product.gambar)) + '" alt="' + esc(product.nama) + '" onerror="this.src=\'../assets/img/produk/NK-01.png\'"><div class="detail-compact-copy"><span class="category-pill">'
        + esc(product.kategori) + '</span><h2>' + esc(product.nama) + '</h2><b>Deskripsi</b><p>Menu pilihan se.noesa, dibuat segar untuk menemani acara dan waktu makan Anda.</p></div><div class="product-facts"><span>Min. Pesan<b>'
        + productMinimum + ' porsi</b></span><span id="detail-stock"' + (showRemainingStock(product, sisaAfter) ? '' : ' hidden') + '>Sisa kuota<b id="detail-sisa">' + sisaAfter + ' porsi</b></span></div></div><div class="detail-compact-price">' + money(product.harga)
        + ' / porsi</div><div class="quantity-line"><label for="quantity-value">Atur jumlah porsi</label><div class="quantity-control"><button type="button" data-qty="minus" aria-label="Kurangi"><span class="ui-icon icon-kurang" aria-hidden="true"></span></button><input id="quantity-value" type="number" min="'
        + minimum + '" max="' + maximum + '" step="1" inputmode="numeric" value="' + activeQty + '" aria-label="Jumlah porsi"><button type="button" data-qty="plus" aria-label="Tambah"><span class="ui-icon icon-tambah" aria-hidden="true"></span></button></div></div><button class="customer-button primary detail-add" id="add-to-cart">Tambah ke Keranjang</button></div>';
    const input = $('#quantity-value'), add = $('#add-to-cart'), sisaEl = $('#detail-sisa');
    // Menjaga jumlah menu sesuai batas minimum, stok, dan nilai yang diminta.
    function setQuantity(value, normalize = false) {
        if (value === '' && !normalize) {
            add.disabled = true;
            return
        }

        let quantity = Number(value);
        if (!Number.isFinite(quantity)) {
            add.disabled = true;
            return
        }
        quantity = Math.floor(quantity);
        if (normalize) quantity = Math.max(minimum, Math.min(maximum, quantity));
        if (quantity < minimum || quantity > maximum) {
            add.disabled = true;
            return
        }
        activeQty = quantity;
        input.value = quantity;
        const remaining = available - quantity;
        sisaEl.textContent = remaining + ' porsi';
        $('#detail-stock').hidden = !showRemainingStock(product, remaining);
        add.textContent = 'Tambah ke Keranjang';
        add.disabled = false
    }
    input.addEventListener('input', () => setQuantity(input.value));
    input.addEventListener('change', () => setQuantity(input.value, true));
    input.addEventListener('blur', () => setQuantity(input.value, true));
    $$('[data-qty]').forEach(b => b.onclick = e => {
        e.preventDefault();
        e.stopPropagation();
        setQuantity(activeQty + (b.dataset.qty === 'plus' ? 1: -1), true)
    });
    input.addEventListener('click', e => e.stopPropagation());
    if (maximum < minimum) {
        input.disabled = true;
        add.disabled = true;
        add.textContent = catalogClosed ? 'Tanggal ini libur'
            : inCart ? 'Kuota tidak cukup untuk menambah porsi'
            : Number(product.sisa) <= 0 ? 'Kuota habis' : 'Stok kurang dari minimal pesanan';
    }
    add.onclick = () => {
        if (add.disabled) return;
        cart[product.id] = (cart[product.id] || 0) + activeQty;
        $('#detail-dialog').close();
        renderCart();
        toast(product.nama + ' ditambahkan ke keranjang')
    };
    $('#detail-dialog').showModal()
}

// Menghitung jumlah item, porsi, dan harga total keranjang saat ini.
function cartTotals() {
    let count = 0, total = 0;
    for (const [id, qty] of Object.entries(cart)) {
        const p = productCache[id];
        if (p) {
            count += Number(qty);
            total += Number(qty) * Number(p.harga)
        }
    }
    return {count, total}
}

// Menggambar ulang isi keranjang, jumlah porsi, dan total harga.
function renderCart() {
    const {count, total} = cartTotals(),
        bar = $('#cart-bar');
    if (!count && checkoutState === 'retry') checkoutState = '';
    bar.hidden = count === 0;
    document.body.classList.toggle('has-cart', count > 0);
    $('#cart-count').textContent = count;
    $('#cart-total').textContent = money(total);
    $('#cart-summary').textContent = count + ' porsi dari ' + Object.keys(cart).length + ' menu';
    $('#cart-dialog-total').textContent = money(total)
}

// Membuka panel keranjang dan menampilkan isinya yang terbaru.
function openCart() {
    if (catalogClosed) {
        toast('Tanggal pengiriman ini libur. Silakan pilih tanggal lain.');
        return;
    }
    const lines = $('#cart-lines');
    lines.innerHTML = Object.entries(cart).map(([id, qty]) => {
        const p = productCache[id];
        const min = Math.max(MIN_ORDER_QTY, Number(p?.min_pesan || 0));
        return p ? '<div class="cart-line"><img src="' + esc(imagePath(p.gambar)) + '" alt=""><span><b>' + esc(p.nama) + '</b><small>'
            + Number(qty) + ' × ' + money(p.harga) + '</small></span><div class="cart-qty-control"><button type="button" data-dec="' + Number(id) + '" aria-label="Kurangi"' + (qty <= min ? ' disabled' : '') + '><span class="ui-icon icon-kurang" aria-hidden="true"></span></button><span>' + Number(qty) + '</span><button type="button" data-inc="' + Number(id) + '" aria-label="Tambah"' + (qty >= Number(p.sisa) ? ' disabled' : '') + '><span class="ui-icon icon-tambah" aria-hidden="true"></span></button></div><strong>' + money(Number(qty) * Number(p.harga)) + '</strong><button type="button" data-remove="' + Number(id) + '" aria-label="Hapus ' + esc(p.nama) + ' dari keranjang"><span class="ui-icon icon-hapus" aria-hidden="true"></span></button></div>': ''
    }).join('');
    $$('[data-dec]').forEach(b => b.onclick = () => {
        const id = b.dataset.dec;
        const p = productCache[id];
        const min = Math.max(MIN_ORDER_QTY, Number(p?.min_pesan || 0));
        if (cart[id] <= min) return;
        cart[id] -= 1;
        renderCart();
        openCart()
    });
    $$('[data-inc]').forEach(b => b.onclick = () => {
        const id = b.dataset.inc;
        const p = productCache[id];
        if (cart[id] >= Number(p?.sisa || 0)) return;
        cart[id] += 1;
        renderCart();
        openCart()
    });
    $$('[data-remove]').forEach(b => b.onclick = () => {
        delete cart[b.dataset.remove];
        renderCart();
        openCart()
    });
    if (!Object.keys(cart).length) {
        $('#cart-dialog').close();
        return
    }
    const dialog = $('#cart-dialog');
    if (!dialog.open) dialog.showModal();
}

// Menampilkan atau menyembunyikan field alamat sesuai pilihan metode pengiriman.
function toggleAddressFields() {
    const useSaved = !!$('#address-select').value;
    $('#address-fields').hidden = useSaved;
    $('#address-fields').querySelectorAll('input:not([type=checkbox]),textarea')
        .forEach(x => x.required = !useSaved)
}
// Memeriksa apakah checkout harus dihentikan karena tanggal atau keranjang kosong.
function checkoutBlocked() {
    return checkoutState === 'sending' || checkoutState === 'review';
}
// Mengambil alamat tersimpan milik pelanggan untuk pilihan saat checkout.
async function loadCheckoutAddresses() {
    const d = await api('api/orders.php?addresses=1');
    if (!Array.isArray(d?.addresses)) throw Error('Daftar alamat belum dapat dimuat.');
    savedAddresses = d.addresses;
}

// Menampilkan pilihan alamat tersimpan dan mengisi alamat yang dipilih.
function renderCheckoutAddresses(addressId) {
    const select = $('#address-select');
    select.innerHTML = '<option value="">+ Tambah alamat baru</option>' + savedAddresses.map(a =>
        '<option value="' + Number(a.id) + '">'
            + esc(a.label) + ' — ' + esc(a.nama_penerima) + ' (' + esc(a.telepon) + ')'
            + (a.is_default ? ' · Default' : '') + '</option>'
    ).join('');
    select.value = String(addressId ?? '');
    toggleAddressFields();
}

// Membuka formulir checkout setelah memeriksa keranjang dan data alamat.
async function openCheckout() {
    if (!Object.keys(cart).length) {
        toast('Keranjang masih kosong');
        return;
    }

    const proceed = $('#continue-checkout'), cartDialog = $('#cart-dialog');
    if (proceed.disabled) return;
    const fromCart = cartDialog.open;
    const cartError = $('#cart-checkout-error');
    proceed.disabled = true;
    cartError.textContent = '';
    try {
        const form = $('#checkout-form');
        if (!checkoutState) {
            await loadCheckoutAddresses();
            if (fromCart && !cartDialog.open) return;

            const defaultAddress = savedAddresses.find(a => a.is_default);
            form.elements.nama_pemesan.value = window.customerInfo?.name || '';
            if (defaultAddress) {
                form.elements.nama_penerima.value = defaultAddress.nama_penerima;
                form.elements.telepon.value = defaultAddress.telepon;
                form.elements.alamat.value = defaultAddress.alamat;
            }
            renderCheckoutAddresses(defaultAddress?.id);
            form.elements.waktu_kirim.value = '12:00';
            $('#checkout-error').textContent = '';
        }
        if (!checkoutBlocked()) {
            form.elements.tgl_kirim.min = $('#catalog-delivery-date').min;
            form.elements.tgl_kirim.removeAttribute('max');
            form.elements.tgl_kirim.value = $('#catalog-delivery-date').value;
            $('#schedule-note').textContent = catalogClosed
                ? 'Tanggal ini libur. Pesanan untuk tanggal tersebut tidak dapat dikirim.'
                : 'Kuota mengikuti tanggal pengiriman yang dipilih. Pemesanan minimal 7 hari sebelumnya.';
            $('#submit-order').disabled = catalogClosed;
        }
        if (cartDialog.open) cartDialog.close();
        $('#checkout-dialog').showModal();
    } catch (err) {
        if (err.status !== 401) cartError.textContent = 'Daftar alamat belum dapat dimuat. Tekan Lanjutkan untuk mencoba lagi.';
    } finally {
        proceed.disabled = false;
    }
}

// Menampilkan langkah pemulihan ketika checkout mendeteksi pesanan serupa.
function showCheckoutRecovery(addressToCheck) {
    checkoutState = 'review';
    const error = $('#checkout-error');
    error.innerHTML = addressToCheck
        ? '<span>Alamat belum dapat dipastikan tersimpan. Muat ulang daftar alamat sebelum mengirim lagi.</span> '
            + '<button type="button" id="checkout-retry">Muat ulang alamat</button>'
        : '<span>Status pesanan belum dapat dipastikan. Periksa apakah pesanan sudah tercatat di </span>'
            + '<a href="riwayat.php" target="_blank" rel="noopener">Riwayat</a>. '
            + '<button type="button" id="checkout-retry">Lanjutkan setelah cek Riwayat</button>';
    const retry = $('#checkout-retry');
    retry.onclick = async () => {
        if (retry.disabled) return;
        retry.disabled = true;
        if (addressToCheck) {
            try {
                await loadCheckoutAddresses();
            } catch (err) {
                if (err.status !== 401) error.querySelector('span').textContent = 'Daftar alamat belum dapat dimuat. Coba lagi.';
                retry.disabled = false;
                return;
            }
            const existing = savedAddresses.find(address =>
                ['label', 'nama_penerima', 'telepon', 'alamat'].every(field => address[field] === addressToCheck[field]));
            renderCheckoutAddresses(existing?.id);
        }
        checkoutState = 'retry';
        $('#submit-order').disabled = catalogClosed;
        error.textContent = '';
        if (!catalogClosed) $('#submit-order').focus();
    };
}

// Memvalidasi lalu mengirim data pesanan dan bukti pembayaran ke server.
async function submitOrder(e) {
    e.preventDefault();
    const form = e.currentTarget,
        button = $('#submit-order');
    if (checkoutBlocked()) return;
    const deliveryTime = form.elements.waktu_kirim.value;
    if (deliveryTime < '07:00' || deliveryTime > '17:00') {
        const contact = (window.snoesaContact?.adminWhatsapp || '').trim();
        const digits = contact.replace(/\D/g, '');
        const link = digits ? ` <a href="https://wa.me/${esc(digits)}" target="_blank" rel="noopener">Hubungi Admin via WhatsApp ${esc(contact)}</a>.` : ' Silakan hubungi Admin.';
        $('#checkout-error').innerHTML = 'Jam pengiriman hanya tersedia pukul 07.00–17.00 WIB.' + link;
        return;
    }
    if (catalogClosed) {
        $('#checkout-error').textContent = 'Tanggal pengiriman ini libur. Silakan pilih tanggal lain.';
        return;
    }
    const waktuKirim = form.elements.waktu_kirim.value;
    if (!waktuKirim || waktuKirim < '07:00' || waktuKirim > '17:00') {
        $('#checkout-error').textContent = 'Jam pengiriman hanya tersedia pada pukul 07.00–17.00 WIB.';
        return;
    }
    checkoutState = 'sending';
    button.disabled = true;
    $('#checkout-error').textContent = '';
    let addressToCheck = null;
    try {
        const values = Object.fromEntries(new FormData(form));
        values.items = Object.entries(cart).map(([id, qty]) => ({id: Number(id), qty: Number(qty)}));
        if (!values.alamat_id && form.elements.simpan_alamat.checked) {
            addressToCheck = {
                label: (form.elements.label_alamat?.value || 'Rumah').trim(),
                nama_penerima: form.elements.nama_penerima.value.trim(),
                telepon: form.elements.telepon.value.trim(),
                alamat: form.elements.alamat.value.trim(),
            };
            const saved = await api('api/orders.php', {
                method: 'POST',
                body: {action: 'save_address', ...addressToCheck, is_default: form.elements.jadikan_default.checked}
            });
            if (!Number.isInteger(saved?.id) || saved.id < 1) throw Error('Respons simpan alamat tidak valid.');
            if (saved.is_default) savedAddresses.forEach(address => address.is_default = false);
            savedAddresses.push({...addressToCheck, id: saved.id, is_default: saved.is_default});
            values.alamat_id = saved.id;
            renderCheckoutAddresses(saved.id);
            addressToCheck = null;
        }
        const d = await api('api/orders.php', {method: 'POST', body: values});
        if (!Number.isInteger(d?.id) || d.id < 1) throw Error('Respons checkout tidak valid.');
        cart = {};
        location.href = 'riwayat.php?order=' + d.id + '&success=1'
    } catch (err) {
        if (err.uncertain || !err.status || err.status >= 500) {
            showCheckoutRecovery(addressToCheck);
            return;
        }
        checkoutState = 'retry';
        $('#checkout-error').textContent = err.message;
        button.disabled = catalogClosed;
    }
}
const statusLabels = {
    menunggu_pembayaran: 'Menunggu pembayaran', 
    menunggu_validasi: 'Menunggu verifikasi', 
    diproses: 'Diproses',
    selesai: 'Selesai', 
    diterima: 'Diterima',
    ditolak: 'Ditolak',
    dibatalkan: 'Dibatalkan'
};
// Menentukan tahap progres yang perlu ditampilkan untuk status pesanan pelanggan.
function statusProgress(status) {
    const steps = ['Pesanan', 'Pembayaran', 'Verifikasi', 'Diproses', 'Selesai'];
    if (status === 'dibatalkan' || status === 'ditolak') {
        return '<div class="detail-status-line"><span class="detail-step" style="color:var(--red); font-weight:700;">Pesanan ' + statusLabels[status] + '</span></div>';
    }
    const complete = ['selesai', 'diterima'].includes(status) ? 5
        : status === 'diproses' ? 4
        : status === 'menunggu_validasi' ? 3
        : status === 'menunggu_pembayaran' ? 2 : 1;
    return '<div class="detail-status-line">' + steps.map((s, i) => '<span class="detail-step ' + (i < complete ? 'done': '')
        + '">' + s + '</span>').join('') + '</div>'
}

let historyStatus = '', historyTimer, paymentExpiryTimer = null, paymentCountdownInterval = null;
const pendingReceiptOrders = new Set();
// Menyiapkan filter status dan interaksi halaman riwayat pesanan.
function historyPage() {
    const dialog = $('#history-dialog');
    $$('[data-close-history]').forEach(b => b.onclick = () => {
        clearTimeout(paymentExpiryTimer);
        clearInterval(paymentCountdownInterval);
        dialog.close();
    });
    dialog.addEventListener('click', e => {
        if (e.target === dialog) {
            clearTimeout(paymentExpiryTimer);
            clearInterval(paymentCountdownInterval);
            dialog.close();
        }
    });
    $$('#history-tabs button').forEach(b => b.onclick = () => {
        $$('#history-tabs button').forEach(x => x.classList.toggle('active', x === b));
        historyStatus = b.dataset.status;
        loadHistory()
    });
    loadHistory();
    const id = new URLSearchParams(location.search).get('order');
    if (id) setTimeout(() => openHistoryDetail(Number(id)), 350)
}

// Mengambil riwayat pesanan pelanggan dan menggambar daftar hasilnya.
async function loadHistory() {
    let d;
    try {
        d = await api('api/orders.php' + (historyStatus ? '?status=' + encodeURIComponent(historyStatus): ''));
    } catch (err) {
        $('#history-list').innerHTML = '<div class="empty-state" role="alert">Riwayat pesanan belum dapat dimuat. ' + esc(err.message) + '</div>';
        return;
    }
    $('#history-list').innerHTML = d.orders.length ? d.orders.map((o, i) => {
        const first = o.items[0] || {};
        return '<button type="button" class="history-card" data-order="' + Number(o.id) + '" style="--i:' + i + '"><div class="history-card-top"><div><b>'
            + esc(o.kode) + '</b><p class="history-date">Dibuat ' + dateLabel(o.created_at) + ' · Kirim ' + (o.tgl_kirim ? dateLabel(o.tgl_kirim, true) + ' WIB' : '-')
            + '</p><p class="history-date">' + (o.status_updated_at ? 'Status sejak ' + dateLabel(o.status_updated_at, true)
                : 'Waktu perubahan status belum tercatat') + '</p></div><span class="status-label ' + esc(o.status) + '">'
            + esc(statusLabels[o.status] || o.status) + '</span></div>' +
            (o.status === 'ditolak' && o.alasan_penolakan
                ? '<p class="history-rejection-reason"><b>Alasan penolakan:</b> ' + esc(o.alasan_penolakan) + '</p>'
                : '') + '<div class="history-products">' + (first.gambar ? '<img src="'
            + esc(imagePath(first.gambar)) + '" alt="">': '<span class="history-icon"><span class="ui-icon icon-kosong" aria-hidden="true"></span></span>') + '<span><b>' + esc(first.nama || 'Pesanan se.noesa')
            + '</b><small>' + Number(first.qty || o.pax) + ' porsi' + (o.items.length > 1 ? ' + ' + (o.items.length - 1) + ' menu lainnya' : '')
            + '</small></span></div>' + (o.reschedule_pending ? '<p class="history-rejection-reason">Menunggu konfirmasi jadwal</p>' : '')
            + '<div class="history-total"><span><small>TOTAL</small><strong>' + money(o.total) + '</strong></span><span class="open-detail">Detail <span class="ui-icon icon-panah-kanan" aria-hidden="true"></span></span></div></button>'
    }).join(''): '<div class="empty-state">Belum ada pesanan pada kategori ini.</div>';
    $$('[data-order]').forEach(card => card.onclick = () => openHistoryDetail(Number(card.dataset.order)))
}

// Memformat tanggal atau waktu pesanan untuk zona waktu Jakarta.
function dateLabel(value, withTime = false) {
    if (value === null || value === undefined) return '-';
    const d = new Date(value);
    return d.toLocaleString('id-ID', withTime ? {
        day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta'
    }: {
        day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta'
    })
}

// Membuka detail pesanan, termasuk status pembayaran, revisi, dan tindakan yang tersedia.
async function openHistoryDetail(id, loadErrorMessage = 'Detail pesanan belum dapat dimuat. Periksa koneksi lalu coba lagi.') {
    let d;
    try {
        d = await api('api/orders.php?id=' + id);
        if (!d || typeof d !== 'object' || !d.id) throw Error('Detail tidak valid');
    } catch (err) {
        $('#history-detail').innerHTML = '<div class="payment-load-error"><p class="form-error" role="alert">' + esc(loadErrorMessage) + '</p><button type="button" class="customer-button secondary" id="retry-payment">Muat ulang detail</button></div>';
        $('#retry-payment').onclick = () => openHistoryDetail(id);
        if (!$('#history-dialog').open) $('#history-dialog').showModal();
        return false;
    }
    const pageParams = new URLSearchParams(location.search);
    const justSubmitted = pageParams.get('success') === '1'
        && Number(pageParams.get('order')) === Number(d.id);
    const orderSuccessNotice = justSubmitted
        ? '<section class="order-success-notice" role="status" aria-live="polite"><strong>Pesanan berhasil dikirim!</strong><p>Pesanan dengan kode '
            + esc(d.kode) + ' sudah tercatat. Silakan cek instruksi pembayaran dan unggah bukti sebelum batas waktunya.</p></section>'
        : '';
    if (justSubmitted) {
        const cleanUrl = new URL(location.href);
        cleanUrl.searchParams.delete('success');
        window.history.replaceState(window.history.state, '', cleanUrl);
    }
    const itemsArray = Array.isArray(d.items) ? d.items : [];
    const items = itemsArray.map(i => '<div class="detail-menu-line"><span><b>' + esc(i.nama !== undefined && i.nama !== null ? i.nama : 'Menu') + '</b><small>' + Number(i.qty)
        + ' porsi × ' + money(i.harga !== undefined && i.harga !== null ? Number(i.harga) : 0) + '</small></span><strong>' + money(i.subtotal !== undefined && i.subtotal !== null ? Number(i.subtotal) : 0) + '</strong></div>').join('');
    const proof = d.bukti_bayar ? '<img class="uploaded-proof" src="api/proof.php?order=' + Number(d.id)
        + '" alt="Bukti pembayaran" onerror="this.onerror=null;this.alt=\'Bukti tidak dapat ditampilkan\';this.style.opacity=\'.4\'">' : '';
    const isInitialPayment = d.status === 'menunggu_pembayaran';
    const expiresAt = Date.parse(d.payment_expires_at);
    const paymentAllowed = isInitialPayment && d.can_upload_proof === true && d.can_respond_reschedule !== true;
    let paymentError = false;
    let paymentItems = [];
    if (paymentAllowed && expiresAt > Date.now()) {
        try {
            const paymentData = await api('api/payment-methods.php');
            if (!Array.isArray(paymentData?.items)) throw Error('Metode pembayaran tidak valid');
            paymentItems = paymentData.items;
        } catch (_) {
            paymentError = true;
        }
    }
    const hasPaymentWindow = paymentAllowed && expiresAt > Date.now();
    let qris = '';
    if (hasPaymentWindow) {
        const methods = paymentError
            ? '<div class="payment-load-error"><p class="form-error" role="alert">Metode pembayaran belum dapat dimuat. Muat ulang status atau hubungi Admin sebelum membayar.</p></div>'
            : paymentItems.length ? paymentItems.map(method => {
                return '<div class="payment-method-card"><span>' + esc(method.nama) + '</span><div class="qris-display"><img src="'
                    + esc(imagePath(method.gambar)) + '" alt="' + esc(method.nama) + '" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><p class="form-error" role="alert" hidden>Gambar pembayaran belum dapat dimuat. Muat ulang detail atau hubungi Admin sebelum membayar.</p></div></div>';
            }).join('') : '<div class="payment-method-card"><span>Metode Pembayaran</span><div class="qris-display"><div class="qris-placeholder"><strong>Belum tersedia</strong><small>Silakan hubungi owner untuk informasi pembayaran.</small></div></div></div>';
        qris = '<section class="detail-section" id="payment-methods"><h3>Pembayaran</h3>' + methods + '</section>';
    }
    const canUploadProof = d.can_upload_proof === true && (!isInitialPayment || hasPaymentWindow);
    const hasProof = !!d.bukti_bayar;
    const proofForm = canUploadProof ? '<form class="proof-upload" id="proof-form" ' + (hasProof ? 'hidden': '') + '><label for="payer-name">Atas nama</label><input id="payer-name" name="nama_pembayar" type="text" maxlength="100" value="'
        + esc(d.nama_pembayar || d.nama_pemesan || '') + '" placeholder="Nama yang membayar" required><label for="proof-file">'
        + (hasProof ? 'Pilih bukti pembayaran baru': 'Upload bukti transfer') + '</label><input id="proof-file" name="proof" type="file" accept="image/jpeg,image/png,image/webp" required><small class="upload-hint">Format JPG, PNG, WebP · Maksimal 2 MB</small><input type="hidden" name="id" value="'
        + Number(d.id) + '"><input type="hidden" name="action" value="upload_proof"><button class="customer-button primary">'
        + (hasProof ? 'Kirim bukti baru': 'Kirim bukti pembayaran') + '</button><p class="form-error" id="proof-error" role="alert"></p></form>': '';

    const snoesaContact = typeof window !== 'undefined' ? window.snoesaContact : null;
    const adminWhatsapp = (snoesaContact && snoesaContact.adminWhatsapp || '').trim();
    const whatsappDigits = adminWhatsapp.replace(/\D/g, '');
    const contactLine = adminWhatsapp && whatsappDigits
        ? `<a class="admin-wa-text" href="https://wa.me/${esc(whatsappDigits)}" target="_blank" rel="noopener">Hubungi Admin via WhatsApp <span>${esc(adminWhatsapp)}</span></a>`
        : '<p class="admin-wa-text">Nomor HP/WhatsApp Admin belum tersedia. Silakan isi ADMIN_WHATSAPP pada file .env agar nomor tampil di website.</p>';
    const expiredAdminContact = `
        <div class="payment-expired-notice">
            <b>Tenggat waktu upload bukti pembayaran telah berakhir.</b>
            <p>Jika Anda sudah melakukan pembayaran namun belum sempat mengunggah bukti transfer, silakan hubungi Admin dengan menyertakan kode pesanan <b>${esc(d.kode)}</b> dan bukti transfer Anda.</p>
            ${contactLine}
        </div>
    `;

    const rejectedReschedule = d.status === 'dibatalkan' && d.reschedule_offer?.status_tawaran === 'ditolak';
    const isPaymentExpiredWithoutProof = !rejectedReschedule && !hasProof && (
        (isInitialPayment && Number.isFinite(expiresAt) && !canUploadProof && d.can_respond_reschedule !== true) ||
        (d.status === 'dibatalkan' && d.cancellation_source === 'otomatis' && d.status_before_cancel === 'menunggu_pembayaran')
    );

    const proofSection = canUploadProof
        ? '<section class="detail-section"><h3>Bukti Pembayaran</h3>'
            + (hasProof
                ? '<div class="proof-display-row">' + proof + '<button type="button" class="customer-button secondary replace-proof" id="replace-proof">Ganti Bukti</button></div>'
                : proof)
            + proofForm + '</section>'
        : (proof
            ? '<section class="detail-section"><h3>Bukti Pembayaran</h3>' + proof + '</section>'
            : (isPaymentExpiredWithoutProof
                ? '<section class="detail-section"><h3>Bukti Pembayaran</h3>' + expiredAdminContact + '</section>'
                : ''));

    const deliveryPhotos = Array.isArray(d.foto_kiriman_list)
        ? d.foto_kiriman_list
        : d.foto_kiriman
          ? [d.foto_kiriman]
          : [];
    const deliveryPhotoSection = deliveryPhotos.length
        ? '<section class="detail-section"><h3>Selesai dan Siap Kirim</h3><div class="dispatch-photos">' + deliveryPhotos.map(path => {
            const photoUrl = /^https?:\/\//.test(path) || path.startsWith('/')
                ? path
                : '../' + path.replace(/^\.\//, '');
            return '<a class="dispatch-photo-link" href="' + esc(photoUrl) + '" target="_blank" rel="noopener"><img class="uploaded-proof" src="'
                + esc(photoUrl) + '" alt="Foto pesanan siap kirim"></a>';
        }).join('') + '</div></section>'
        : '';

    const refundNotice = 'Jika sudah mentransfer, refund penuh ditangani Admin di luar aplikasi. Hubungi Admin untuk mengurus refund.';
    const offer = d.reschedule_offer;
    const offerPending = d.can_respond_reschedule === true;
    const offerPanel = offer ? '<section class="detail-section reschedule-offer" role="status"><h3>'
        + (offer.status_tawaran === 'menunggu' ? 'Tawaran jadwal pengganti' : 'Riwayat tawaran jadwal')
        + '</h3><p><b>Alasan:</b> ' + esc(offer.alasan) + '</p><div class="detail-schedule"><span>Tanggal sebelumnya<b>'
        + dateLabel(offer.tanggal_asal) + '</b></span><span>Tanggal usulan<b>' + dateLabel(offer.tanggal_usulan)
        + '</b></span></div>' + (offer.status_tawaran === 'menunggu'
            ? '<p class="reschedule-deadline">Jawab sebelum <b>' + dateLabel(offer.berlaku_sampai, true) + ' WIB</b>.'
                + (d.status === 'menunggu_pembayaran' ? ' Tenggat pembayaran satu jam tetap berlaku.' : '') + '</p>'
                + '<p class="reschedule-payment-help">Sudah transfer? Simpan bukti pembayaran. Jika menolak jadwal, hubungi Admin untuk pemeriksaan dan refund.</p>'
                + '<button type="button" class="customer-button primary" id="accept-reschedule">Terima jadwal</button> '
                + '<button type="button" class="customer-button danger" id="reject-reschedule">Tolak jadwal</button><p class="form-error" id="reschedule-error" role="alert"></p>'
            : '<p>Status tawaran: ' + esc(offer.status_tawaran) + '</p>') + '</section>' : '';
    const isStatusCancellable = !offerPending && ['menunggu_pembayaran', 'menunggu_validasi', 'diproses'].includes(d.status);
    const cancelLimitDate = d.cancel_before ? new Date(new Date(d.cancel_before).getTime() - 1) : null;
    const cancelLimitLabel = cancelLimitDate ? cancelLimitDate.toLocaleDateString('id-ID', {
        day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta'
    }) : 'belum tersedia';
    const jakartaCalendar = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jakarta' });
    const daysLeftToCancel = cancelLimitDate ? Math.max(0, Math.round((Date.parse(jakartaCalendar.format(cancelLimitDate))
        - Date.parse(jakartaCalendar.format(new Date()))) / 86400000)) : 0;
    let cancelSection = '';
    if (isStatusCancellable) {
        if (d.can_cancel === true) {
            cancelSection = `
                <div style="margin-top:24px; padding-top:16px; border-top:1px solid var(--line); text-align:center;">
                    <button type="button" class="customer-button danger" id="cancel-order-btn" style="width:100%; background:var(--red); color:#fff; border:0; margin-bottom:12px;">Batalkan Pesanan</button>
                    <details class="cancellation-terms">
                        <summary>Syarat Pembatalan</summary>
                        <div class="cancellation-terms-content">
                        Pesanan hanya dapat dibatalkan maksimal <b>2 hari (H-2)</b> sebelum tanggal pengiriman.<br>
                        Batas akhir pembatalan: <b>${cancelLimitLabel}, akhir hari WIB</b>.<br>
                        Sisa waktu Anda untuk membatalkan: <b>${daysLeftToCancel} hari lagi</b>.<br>
                        ${refundNotice}
                        ${contactLine}
                        </div>
                    </details>
                </div>
            `;
        } else {
            cancelSection = `
                <div style="margin-top:24px; padding-top:16px; border-top:1px solid var(--line);">
                    <div style="background:#fdf2f2; border:1px solid #f5c6c6; padding:12px; border-radius:10px; font-size:11px; line-height:1.5; color:var(--red); text-align:center;">
                        <b>Batas Waktu Pembatalan Terlewati</b><br>
                        Pesanan tidak dapat dibatalkan karena batas H-2 sudah terlewati atau tanggal pengiriman belum tersedia.
                    </div>
                </div>
            `;
        }
    } else if (d.status === 'dibatalkan' && !isPaymentExpiredWithoutProof) {
        const title = hasProof || rejectedReschedule ? 'Refund' : 'Pembatalan';
        const cancellationMessage = d.cancellation_source === 'pelanggan'
            ? 'Pesanan dibatalkan atas permintaan Anda.'
            : 'Pesanan telah dibatalkan.';
        const message = rejectedReschedule ? 'Tawaran jadwal ditolak. Pesanan telah dibatalkan.' : cancellationMessage;
        const orderCode = `<strong>${esc(d.kode)}</strong>`;
        const refundHelp = hasProof
            ? `Bukti pembayaran Anda sudah tersimpan. Hubungi Admin dengan kode pesanan ${orderCode} untuk pemeriksaan pembayaran dan pengembalian dana penuh di luar aplikasi.`
            : `Bukti pembayaran belum diunggah. Jika Anda sudah transfer, kirim bukti transfer dan kode pesanan ${orderCode} ke Admin untuk pemeriksaan dan pengembalian dana penuh di luar aplikasi.`;
        cancelSection = `<section class="detail-section"><h3>${title}</h3><div class="payment-expired-notice">
            <b>${message}</b><p>${refundHelp}</p>${contactLine}
        </div></section>`;
    }

    const rejectionNotice = d.status === 'ditolak' && d.alasan_penolakan
        ? '<section class="rejection-notice" role="alert"><b>Pesanan ditolak</b><p>Alasan: ' + esc(d.alasan_penolakan) + '</p></section>'
        : '';
    const paymentTimerBox = hasPaymentWindow
        ? '<section class="payment-countdown" role="status"><b>Batas waktu pembayaran</b><p>Unggah bukti pembayaran sebelum waktu ini habis.</p><strong id="payment-countdown" data-expires="' + esc(d.payment_expires_at) + '">Menghitung sisa waktu…</strong><small>Jika belum ada bukti saat waktu habis, pesanan akan dibatalkan otomatis.</small></section>'
        : '';
    const receiptSection = d.can_confirm_received === true && d.status === 'selesai'
        ? `<section class="detail-section">
            <button type="button" class="customer-button primary" id="confirm-received" data-receipt-order="${Number(d.id)}"${pendingReceiptOrders.has(id) ? ' disabled' : ''}>Konfirmasi Pesanan Diterima</button>
            <p id="receipt-error" class="form-error" role="alert"></p>
            <button type="button" class="customer-button secondary" id="reload-receipt" hidden>Muat ulang status pesanan</button>
        </section>`
        : '';
    $('#history-detail').innerHTML = '<div class="detail-product"><p class="eyebrow">DETAIL PESANAN</p><h2>' + esc(d.kode)
        + '</h2>' + orderSuccessNotice + '<div class="status-meta-row"><span class="status-label ' + esc(d.status) + '">' + esc(statusLabels[d.status] || d.status) + '</span><p class="history-date status-changed-at">'
        + (d.status_updated_at ? 'Status sejak ' + dateLabel(d.status_updated_at, true): 'Waktu perubahan status belum tercatat')
        + '</p></div>' + statusProgress(d.status) + rejectionNotice + offerPanel + paymentTimerBox + '<section class="detail-section"><h3>Pesanan</h3>' + items + '</section><section class="detail-section"><h3>Alamat pengiriman</h3><div class="detail-schedule"><span>'
        + esc(d.nama_pemesan) + ' · ' + esc(d.telepon_penerima || '') + '<b>' + esc(d.alamat_pengiriman || 'Alamat belum tercatat')
        + '</b></span><span>Tanggal kirim<b>' + (d.tgl_kirim ? dateLabel(d.tgl_kirim, true) + ' WIB' : '-') + '</b></span></div></section>' + qris + '<div class="detail-total"><span>Total</span><b>'
        + (d.total !== undefined && d.total !== null ? money(d.total) : 'Rp 0') + '</b></div>' 
        + '<p id="payment-status" class="form-error" role="alert" tabindex="-1"></p><button type="button" id="retry-payment" class="customer-button secondary" hidden>Muat ulang status pembayaran</button>'
        + proofSection 
        + deliveryPhotoSection 
        + receiptSection
        + cancelSection 
        + '</div>';
        
    if (!$('#history-dialog').open) $('#history-dialog').showModal();
    // Menampilkan pesan pembayaran dan mengatur apakah tombol coba lagi terlihat.
    const paymentNotice = (message, retry = false) => {
        const notice = $('#payment-status');
        notice.textContent = message;
        notice.focus?.();
        notice.scrollIntoView?.({block: 'nearest'});
        $('#retry-payment').hidden = !retry;
    };
    const retryPaymentButton = $('#retry-payment');
    if (retryPaymentButton) {
        retryPaymentButton.hidden = !hasPaymentWindow || !paymentError;
        retryPaymentButton.onclick = () => openHistoryDetail(id);
    }
    const paymentMethods = $('#payment-methods');
    // Menyembunyikan pilihan metode pembayaran saat pesanan tidak lagi bisa dibayar.
    const hidePaymentMethods = () => {
        paymentMethods?.remove();
        if (paymentError && retryPaymentButton) retryPaymentButton.hidden = true;
    };

    const receiptButton = $('#confirm-received');
    if (receiptButton) {
        // Mengambil ulang tombol konfirmasi yang masih berada di dialog terbuka.
        const currentReceiptButton = () => $('#history-dialog').open
            ? $(`[data-receipt-order="${Number(d.id)}"]`)
            : null;
        $('#reload-receipt').onclick = () => Promise.all([openHistoryDetail(id), loadHistory()]);
        receiptButton.onclick = async () => {
            if (receiptButton.disabled || pendingReceiptOrders.has(id)) return;
            pendingReceiptOrders.add(id);
            receiptButton.disabled = true;
            try {
                const confirmed = await confirmDialog('Konfirmasi Pesanan Diterima',
                    'Apakah Anda sudah menerima pesanan ' + d.kode + '?', 'Ya, Sudah Diterima');
                if (!confirmed) {
                    receiptButton.disabled = false;
                    return;
                }
                $('#receipt-error').textContent = '';
                const result = await api('api/orders.php', {method: 'POST', body: {action: 'confirm_received', id: d.id}});
                if (result?.ok !== true) throw Error('Hasil konfirmasi belum dapat dipastikan.');
            } catch (err) {
                const button = currentReceiptButton();
                if (!button || err.status === 401) return;
                const needsReload = !err.status || err.uncertain || err.status === 409;
                $('#receipt-error').textContent = needsReload
                    ? 'Muat ulang status pesanan sebelum mencoba konfirmasi lagi.'
                    : err.message;
                $('#reload-receipt').hidden = !needsReload;
                button.disabled = needsReload;
                return;
            } finally {
                pendingReceiptOrders.delete(id);
            }
            toast('Penerimaan pesanan berhasil dikonfirmasi');
            const refreshDetail = currentReceiptButton()
                ? openHistoryDetail(id, 'Penerimaan pesanan berhasil dikonfirmasi. Muat ulang detail untuk melihat status terbaru.')
                : null;
            await Promise.all([refreshDetail, loadHistory()]);
        };
    }

    // --- AUTO REFRESH SAAT WAKTU PEMBAYARAN HABIS ---
    clearTimeout(paymentExpiryTimer);
    if (typeof paymentCountdownInterval !== 'undefined') clearInterval(paymentCountdownInterval);
    const form = $('#proof-form');
    let uploadingProof = false;
    if (hasPaymentWindow) {
        const countdown = $('#payment-countdown');
        // Mengubah panel pembayaran saat batas waktu pembayaran sudah lewat.
        const showExpired = () => {
            countdown.textContent = 'Waktu pembayaran telah habis';
            hidePaymentMethods();
            if (form) form.hidden = true;
        };
        // Memperbarui hitung mundur pembayaran dan menutupnya saat waktunya habis.
        const renderCountdown = () => {
            const remainingMs = expiresAt - Date.now();
            if (remainingMs <= 0) {
                showExpired();
                return;
            }
            const totalSeconds = Math.ceil(remainingMs / 1000);
            const hours = Math.floor(totalSeconds / 3600);
            const minutes = Math.floor((totalSeconds % 3600) / 60);
            const seconds = totalSeconds % 60;
            countdown.textContent = [hours, minutes, seconds].map(value => String(value).padStart(2, '0')).join(':');
        };
        renderCountdown();
        if (typeof paymentCountdownInterval !== 'undefined') {
            clearInterval(paymentCountdownInterval);
            paymentCountdownInterval = setInterval(renderCountdown, 1000);
        }
        paymentExpiryTimer = setTimeout(() => {
            if (typeof paymentCountdownInterval !== 'undefined') clearInterval(paymentCountdownInterval);
            if (!$('#history-dialog')?.open || $('#payment-countdown') !== countdown) return;
            showExpired();
            if (!uploadingProof) {
                openHistoryDetail(id);
                loadHistory();
            }
        }, Math.max(0, expiresAt - Date.now()));
    }
    // -----------------------------------------------
    for (const decision of ['accept', 'reject']) {
        const button = $('#'+ decision + '-reschedule');
        if (!button) continue;
        button.onclick = async () => {
            const accepted = decision === 'accept';
            if (!confirm(accepted
                ? 'Terima jadwal pengiriman pengganti ini? Ketersediaan akan diperiksa ulang.'
                : 'Tolak jadwal ini dan batalkan pesanan? ' + (hasProof ? refundNotice : ''))) return;
            button.disabled = true;
            try {
                await api('api/orders.php', { method: 'POST', body: {
                    action: 'respond_reschedule', id: d.id, decision,
                    offer_version: offer.dibuat_at
                }});
                toast(accepted ? 'Jadwal pengiriman diperbarui' : 'Pesanan dibatalkan');
                await openHistoryDetail(id);
                loadHistory();
            } catch (err) {
                const error = $('#reschedule-error');
                if (error) error.textContent = err.message;
                button.disabled = false;
            }
        };
    }
    
    // --- EVENT LISTENER UNTUK TOMBOL BATAL ---
    const cancelBtn = $('#cancel-order-btn');
    if (cancelBtn) {
        cancelBtn.onclick = async () => {
            if (!await confirmCancelOrder('Tindakan ini tidak dapat dikembalikan. ' + refundNotice)) return;
            
            cancelBtn.disabled = true;
            cancelBtn.textContent = 'Membatalkan...';
            try {
                await api('api/orders.php', { method: 'POST', body: { action: 'cancel_order', id: d.id } });
                toast('Pesanan berhasil dibatalkan');
                hidePaymentMethods();
                await openHistoryDetail(id); // Refresh detail
                loadHistory(); // Refresh list
            } catch (err) {
                toast(err.message);
                cancelBtn.disabled = false;
                cancelBtn.textContent = 'Batalkan Pesanan';
            }
        };
    }
    // -----------------------------------------

    const replaceButton = $('#replace-proof');
    if (replaceButton) replaceButton.onclick = () => {
        replaceButton.hidden = true;
        form.hidden = false
    };
    if (form) form.onsubmit = async e => {
        e.preventDefault();
        const button = form.querySelector('button');
        if (button.disabled || (hasPaymentWindow && expiresAt <= Date.now())) return;
        const file = $('#proof-file')?.files?.[0];
        if (file && file.size > 2 * 1024 * 1024) {
            const message = 'Ukuran bukti pembayaran maksimal 2 MB. Pilih gambar yang lebih kecil.';
            $('#proof-error').textContent = message;
            paymentNotice(message);
            return;
        }
        button.disabled = true;
        uploadingProof = true;
        $('#proof-error').textContent = '';
        try {
            const body = new FormData(form);
            const result = await api('api/orders.php', { method: 'POST', body });
            if (result.ok !== true) throw Object.assign(Error('Hasil upload belum dapat dipastikan.'), {uncertain: true});
        } catch (err) {
            if (err.status === 401) return;
            const uncertain = !err.status || err.uncertain;
            const expired = hasPaymentWindow && expiresAt <= Date.now();
            const needsRefresh = expired || err.status === 409;
            const message = uncertain
                ? 'Hasil pengiriman bukti belum dapat dipastikan. Muat ulang status sebelum mencoba mengirim lagi.'
                : needsRefresh ? 'Status pesanan atau tenggat pembayaran berubah. Muat ulang status untuk melanjutkan.'
                : err.status >= 500 ? 'Server belum dapat menyimpan bukti pembayaran. Silakan coba lagi.'
                : err.message;
            $('#proof-error').textContent = message;
            paymentNotice(message, uncertain || needsRefresh);
            button.disabled = uncertain || needsRefresh;
            if (needsRefresh) {
                hidePaymentMethods();
                if (await openHistoryDetail(id)) paymentNotice(message, true);
                if (expired) loadHistory();
            }
            return;
        } finally {
            uploadingProof = false;
        }
        // Bukti sudah tersimpan; kegagalan refresh tidak boleh menawarkan upload ulang.
        clearTimeout(paymentExpiryTimer);
        if (typeof paymentCountdownInterval !== 'undefined') clearInterval(paymentCountdownInterval);
        $('#history-detail .payment-countdown')?.remove();
        hidePaymentMethods();
        form.hidden = true;
        if ($('#replace-proof')) $('#replace-proof').hidden = true;
        toast('Bukti pembayaran berhasil dikirim');
        const refreshed = await openHistoryDetail(id);
        if (!refreshed) {
            $('#history-detail').insertAdjacentHTML('afterbegin', '<p role="status">Bukti pembayaran berhasil dikirim. Status terbaru belum dapat dimuat; muat ulang detail tanpa mengirim bukti lagi.</p>');
        }
        loadHistory();
    };
    return true;
}

const page = document.body.dataset.page;
(() => {
    const sidebar = document.getElementById('customer-sidebar');
    const toggle = document.querySelector('.customer-sidebar-toggle');
    const close = document.querySelector('.customer-sidebar-close');
    const backdrop = document.querySelector('.customer-sidebar-backdrop');
    if (!sidebar || !toggle || !close || !backdrop) return;
    const mobile = window.matchMedia('(max-width: 700px)');
    // Membuka atau menutup menu samping pelanggan dan mengatur fokusnya.
    function setOpen(open, restoreFocus = false) {
        const visible = open && mobile.matches;
        sidebar.classList.toggle('is-open', visible);
        sidebar.inert = mobile.matches && !visible;
        toggle.setAttribute('aria-expanded', String(visible));
        backdrop.hidden = !visible;
        if (visible) close.focus();
        else if (restoreFocus) toggle.focus();
    }
    toggle.addEventListener('click', () => setOpen(true));
    close.addEventListener('click', () => setOpen(false, true));
    backdrop.addEventListener('click', () => setOpen(false, true));
    document.addEventListener('keydown', event => {
        if (backdrop.hidden || document.querySelector('dialog[open]')) return;
        if (event.key === 'Escape') setOpen(false, true);
        if (event.key === 'Tab') {
            const controls = [...sidebar.querySelectorAll('a[href], button:not([disabled])')];
            const first = controls[0], last = controls[controls.length - 1];
            if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
            else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        }
    });
    mobile.addEventListener('change', () => setOpen(false));
    setOpen(false);
})();
wireLogout();
if (page === 'catalog') catalogPage();
if (page === 'history') historyPage();

/* ==========================================================================
   FITUR CEK KETERSEDIAAN MENU DI CHECKOUT
   ========================================================================== */
// Menginisialisasi fitur halaman setelah elemen HTML siap digunakan.
document.addEventListener("DOMContentLoaded", function () {
    const checkoutForm = $('#checkout-form');
    const checkoutDateInput = checkoutForm?.elements?.tgl_kirim || document.getElementById('checkout-date');
    if (!checkoutDateInput) return;

    const scheduleNote = document.getElementById('schedule-note');
    if (scheduleNote) scheduleNote.style.display = 'none';

    let alertBox = document.getElementById('checkout-quota-alert');
    if (!alertBox) {
        alertBox = document.createElement('div');
        alertBox.id = 'checkout-quota-alert';
        alertBox.style.cssText = 'display:none; margin:10px 0 15px; padding:12px 14px; border-radius:12px; font-size:12px; line-height:1.5; border:1px solid transparent;';
        const dateLabel = checkoutDateInput.closest('label') || checkoutDateInput;
        dateLabel.parentNode.insertBefore(alertBox, dateLabel.nextSibling);
    }

    // Mengambil status kuota tanggal pilihan untuk memberi tahu pelanggan lebih awal.
    async function cekKetersediaanMenu(selectedDate) {
        const cartIds = Object.keys(cart).filter(id => Number(cart[id]) > 0);
        if (!selectedDate) return;

        alertBox.style.display = 'block';
        alertBox.style.background = '#f7f8f7';
        alertBox.style.borderColor = '#e4ece5';
        alertBox.style.color = '#666';
        alertBox.innerHTML = '⏳ Memeriksa ketersediaan menu...';

        try {
            const d = await api('api/catalog.php?tgl_kirim=' + encodeURIComponent(selectedDate));

            if (d.tanggal_libur) {
                alertBox.style.background = '#fff3cd';
                alertBox.style.borderColor = '#ffeeba';
                alertBox.style.color = '#856404';
                alertBox.innerHTML = '<b><span class="ui-icon icon-peringatan" aria-hidden="true"></span> Tanggal Libur</b><br>se.noesa tidak beroperasi pada tanggal ini. Silakan ganti tanggal pengiriman.';
                return;
            }

            if (cartIds.length === 0) {
                alertBox.style.background = '#e0f2fe';
                alertBox.style.borderColor = '#bae6fd';
                alertBox.style.color = '#0369a1';
                alertBox.innerHTML = '<b><span class="ui-icon icon-informasi" aria-hidden="true"></span> Informasi</b><br>Keranjang masih kosong. Silakan pilih menu terlebih dahulu.';
                return;
            }

            const items = Array.isArray(d.items) ? d.items : [];
            let hasError = false;
            let listHtml = '<div style="font-weight:600; margin-bottom:6px; color:#333;">Status Menu di Keranjang:</div>';
            listHtml += '<ul style="margin:0; padding:0; list-style:none; display:grid; gap:6px;">';

            for (const id of cartIds) {
                const qty = Number(cart[id]);
                const produk = items.find(p => String(p.id) === String(id));
                const fallbackName = productCache[id]?.nama || 'Menu #' + id;

                if (!produk) {
                    hasError = true;
                    listHtml += `<li style="display:flex; gap:6px; color:#dc3545;"><span class="ui-icon icon-gagal" aria-hidden="true"></span><span><b>${esc(fallbackName)}</b> tidak tersedia di tanggal ini.</span></li>`;
                    continue;
                }

                const sisa = Number(produk.sisa ?? produk.kuota ?? 0);
                if (sisa <= 0) {
                    hasError = true;
                    listHtml += `<li style="display:flex; gap:6px; color:#dc3545;"><span class="ui-icon icon-gagal" aria-hidden="true"></span><span><b>${esc(produk.nama)}</b> (Habis)</span></li>`;
                } else if (qty > sisa) {
                    hasError = true;
                    listHtml += `<li style="display:flex; gap:6px; color:#dc3545;"><span class="ui-icon icon-gagal" aria-hidden="true"></span><span><b>${esc(produk.nama)}</b> sisa ${sisa} porsi (Anda pesan ${qty}).</span></li>`;
                } else {
                    listHtml += `<li style="display:flex; gap:6px; color:#155724;"><span class="ui-icon icon-berhasil" aria-hidden="true"></span><span><b>${esc(produk.nama)}</b> tersedia (Sisa: ${sisa} porsi).</span></li>`;
                }
            }
            listHtml += '</ul>';

            alertBox.style.background = hasError ? '#fff5f5' : '#f0fdf4';
            alertBox.style.borderColor = hasError ? '#feb2b2' : '#bbf7d0';
            alertBox.style.color = hasError ? '#c53030' : '#276749';
            alertBox.innerHTML = listHtml;
        } catch (error) {
            alertBox.style.background = '#fef2f2';
            alertBox.style.borderColor = '#fecaca';
            alertBox.style.color = '#991b1b';
            alertBox.innerHTML = `<span class="ui-icon icon-gagal" aria-hidden="true"></span> Gagal memeriksa menu: <b>${esc(error.message)}</b>.`;
        }
    }

    checkoutDateInput.addEventListener('change', () => cekKetersediaanMenu(checkoutDateInput.value));

    const checkoutDialog = document.getElementById('checkout-dialog');
    if (checkoutDialog) {
        new MutationObserver(() => {
            if (checkoutDialog.hasAttribute('open') && checkoutDateInput.value) {
                cekKetersediaanMenu(checkoutDateInput.value);
            }
        }).observe(checkoutDialog, { attributes: true, attributeFilter: ['open'] });
    }
});
