<?php
require __DIR__ . '/partials/layout.php';

customer_head('Riwayat Pesanan', 'history'); ?>
<section class="catalog-intro">
    <div>
    <p class="eyebrow">PESANAN SAYA</p>
    <h2>Riwayat Pesanan</h2>
    </div>
    <a class="history-link" href="index.php"><span>+</span> Pesan menu</a>
</section>
<div class="history-tabs" id="history-tabs">
    <button class="active" data-status="">Semua</button>
    <button data-status="menunggu_pembayaran">Menunggu pembayaran</button>
    <button data-status="menunggu_validasi">Menunggu verifikasi</button>
    <button data-status="diproses">Diproses</button>
    <!-- Filter Selesai mencakup pesanan selesai dan diterima. -->
    <button type="button" data-status="selesai">Selesai</button>
    <button data-status="ditolak">Ditolak</button>
    <button data-status="dibatalkan">Dibatalkan</button> <!-- Tombol Baru Ditambahkan -->
</div>
<section class="history-list" id="history-list">
    <div class="loading">Memuat riwayat pesanan...</div>
</section>
<dialog id="history-dialog" class="customer-dialog history-dialog" aria-label="Detail pesanan">
    <button class="dialog-close" data-close-history aria-label="Tutup"><span class="ui-icon icon-tutup" aria-hidden="true"></span></button>
    <div id="history-detail"></div>
</dialog>
<?php customer_foot(); ?>
