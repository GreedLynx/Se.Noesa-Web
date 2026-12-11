<?php
require __DIR__ . '/partials/layout.php';

$customer = customer_head('Pilih Menu', 'catalog');
// SELECT mengambil nama dan nomor telepon pelanggan untuk mengisi informasi katalog.
// QUERY: Membaca/memeriksa data users (SELECT).
$profile = q('SELECT username, phone FROM users WHERE id = ?', [$customer['id']])->fetch();
$firstDelivery = (new DateTimeImmutable('now', new DateTimeZone('Asia/Jakarta')))->modify('+7 days')->format('Y-m-d');
?>
<section class="catalog-intro">
    <div>
        <p class="eyebrow">MENU se.noesa</p>
        <h2>Pilih Menu</h2>
        <p class="catalog-description">Pilih menu favorit untuk pesanan berikutnya.</p>
    </div>
</section>
<section class="catalog-policy catalog-policy--catalog" aria-label="Info pemesanan">
    <ul>
        <li>Pemesanan minimal H-7 (7 hari sebelum tanggal pengiriman).</li>
        <li>Pastikan tanggal kirim dan jumlah porsi sesuai kebutuhan acara.</li>
        <li>Kuota menu mengikuti tanggal pengiriman yang dipilih.</li>
    </ul>
</section>
<section class="date-panel date-panel--delivery" aria-label="Pilih tanggal pengiriman">
    <div class="date-field">
        <label for="catalog-delivery-date">Tanggal pengiriman</label>
        <input class="form-control" id="catalog-delivery-date" type="date" min="<?= $firstDelivery ?>" value="<?= $firstDelivery ?>"
            aria-describedby="delivery-hint quota-full-hint" data-date-picker data-availability-url="api/availability.php" required>
    </div>
    <p class="date-panel-hint" id="delivery-hint" role="status" hidden></p>
    <p class="date-panel-hint" id="quota-full-hint" role="status" hidden></p>
</section>
<div class="catalog-toolbar">
    <div class="category-tabs" id="catalog-category-tabs" aria-label="Filter kategori">
        <button type="button" class="active" data-category="" aria-label="Semua menu" aria-pressed="true">Semua</button>
        <button type="button" data-category="makanan" aria-label="Makanan" aria-pressed="false">Makanan</button>
        <button type="button" data-category="minuman" aria-label="Minuman" aria-pressed="false">Minuman</button>
        <button type="button" data-category="snack" aria-label="Snack" aria-pressed="false">Snack</button>
    </div>
    <label class="customer-search">
        <input id="catalog-search" type="search" placeholder="Cari menu" aria-label="Cari menu">
        <span class="ui-icon icon-cari" aria-hidden="true"></span>
    </label>
</div>
<section class="menu-grid" id="menu-grid" aria-live="polite"></section>
<button type="button" class="catalog-search-shortcut" aria-label="Kembali ke pencarian menu" hidden>
    <span class="ui-icon icon-cari" aria-hidden="true"></span>
</button>
<a class="catalog-contact-shortcut" href="#" aria-label="Hubungi Admin via WhatsApp">
    <span class="ui-icon icon-whatsapp" aria-hidden="true"></span>
</a>
<div class="cart-bar" id="cart-bar" hidden>
    <div class="cart-icon"><span class="ui-icon icon-keranjang" aria-hidden="true"></span><b id="cart-count">0</b></div>
    <span><strong id="cart-total">Rp 0</strong><small id="cart-summary">0 menu dipilih</small></span>
    <button id="checkout-button" class="customer-button primary">Lihat pesanan <span class="ui-icon icon-panah-kanan" aria-hidden="true"></span></button>
</div>
<dialog id="cart-dialog" class="customer-dialog cart-dialog" aria-labelledby="cart-title">
    <button class="dialog-close" data-close-cart aria-label="Tutup"><span class="ui-icon icon-tutup" aria-hidden="true"></span></button>
    <p class="eyebrow">ISI KERANJANG</p> <!-- TEKS SUDAH DIUBAH -->
    <h2 id="cart-title">Menu pilihan</h2>
    <div id="cart-lines"></div>
    <div class="cart-total-row"><span>Total sementara</span><b id="cart-dialog-total">Rp 0</b></div>
    <p id="cart-checkout-error" class="form-error" role="alert"></p>
    <button id="continue-checkout" class="customer-button primary">Lanjutkan</button>
</dialog>
<script>
    window.customerInfo = {
        name: <?= json_encode($profile['username'] ?? '', JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_AMP) ?>,
        phone: <?= json_encode($profile['phone'] ?? '', JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_AMP) ?>,
    };
</script>
<?php customer_foot(); ?>
