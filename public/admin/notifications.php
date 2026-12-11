<?php
require __DIR__ . '/partials/layout.php';
admin_head('Notifikasi', 'notifications');
?>
<section class="page-intro notifications-intro">
    <div>
        <p class="eyebrow">PEMBERITAHUAN OPERASIONAL</p>
        <h2>Notifikasi pelanggan</h2>
        <p class="muted">Pantau pesanan pelanggan yang terdampak jadwal libur atau stok menu habis.</p>
    </div>
    <a class="button secondary" href="schedules.php">Kelola jadwal libur</a>
</section>

<section class="notification-stats" id="holiday-notification-stats" aria-label="Ringkasan notifikasi">
    <article><span>Total dikirim</span><b data-stat="total">—</b></article>
    <article><span>Perlu respons</span><b data-stat="pending">—</b></article>
    <article><span>Jadwal dipindahkan</span><b data-stat="rescheduled">—</b></article>
    <article><span>Dibuat 7 hari terakhir</span><b data-stat="recent">—</b></article>
</section>

<section class="panel notification-panel">
    <div class="notification-panel-heading">
        <div>
            <p class="notification-kicker">RIWAYAT PEMBERITAHUAN</p>
            <h2>Semua notifikasi</h2>
            <p class="muted">Notifikasi terbaru tampil lebih dulu. Setiap baris mewakili satu pesanan pelanggan.</p>
        </div>
        <button class="button small secondary" type="button" id="notification-refresh">Muat ulang</button>
    </div>
    <form class="notification-filters" id="notification-filters">
        <label for="notification-search">Cari kode pesanan atau pelanggan</label>
        <input id="notification-search" type="search" maxlength="100" placeholder="Contoh: SN-261210 atau nama pelanggan">
        <label for="notification-type">Jenis</label>
        <select id="notification-type"><option value="semua">Semua jenis</option><option value="libur">Libur</option><option value="stok_habis">Stok habis</option></select>
        <label for="notification-status">Status</label>
        <select id="notification-status">
            <option value="semua">Semua status</option>
            <option value="menunggu_respons">Perlu respons</option>
            <option value="dijadwalkan_ulang">Jadwal dipindahkan</option>
            <option value="diganti">Menu diganti</option>
            <option value="refund_via_whatsapp">Refund via WhatsApp</option>
            <option value="dibatalkan_timeout">Dibatalkan otomatis</option>
            <option value="pesanan_dibatalkan">Pesanan dibatalkan</option>
            <option value="ditarik">Pemberitahuan ditarik</option>
        </select>
    </form>
    <div id="holiday-notification-list" class="notification-list" aria-live="polite">
        <p class="notification-empty">Memuat riwayat notifikasi…</p>
    </div>
    <div class="notification-pagination">
        <span id="notification-range" class="muted"></span>
        <div>
            <button class="button small secondary" type="button" id="notification-prev" disabled>Sebelumnya</button>
            <button class="button small secondary" type="button" id="notification-next" disabled>Berikutnya</button>
        </div>
    </div>
</section>
<?php admin_foot(); ?>
