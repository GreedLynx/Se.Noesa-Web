<?php
require __DIR__ . '/partials/layout.php';

customer_head('Notifikasi', 'notifications'); ?>
<div id="mnc-page" data-api="api/menu-notifications.php" data-holiday-api="api/holiday-notifications.php">
<section class="catalog-intro">
    <div>
        <p class="eyebrow">PEMBERITAHUAN</p>
        <h2>Notifikasi</h2>
        <p class="catalog-description">Lihat perubahan menu dan jadwal libur yang berdampak pada pesananmu.</p>
    </div>
</section>
    <section class="holiday-notice-section" aria-labelledby="holiday-notice-title">
        <div class="holiday-notice-heading">
            <div>
                <p class="eyebrow">JADWAL OPERASIONAL</p>
                <h2 id="holiday-notice-title">Jadwal libur yang berdampak</h2>
                <p class="catalog-description">Pilih tanggal baru atau hubungi Admin soal refund. Pesanan tanpa respons dalam 24 jam akan dibatalkan.</p>
            </div>
        </div>
        <div class="holiday-notice-list" id="holiday-notice-list" aria-live="polite">
            <p class="mnc-empty">Memuat pemberitahuan jadwal libur…</p>
        </div>
    </section>
    <section aria-labelledby="menu-notice-title">
        <div class="holiday-notice-heading">
            <div>
                <p class="eyebrow">PERUBAHAN MENU</p>
                <h2 id="menu-notice-title">Notifikasi menu</h2>
            </div>
        </div>
    <div class="mnc-toolbar">
        <button type="button" class="customer-button secondary" id="mnc-refresh">Muat ulang</button>
    </div>
    <section class="mnc-list" id="mnc-list" aria-live="polite">
        <p class="mnc-empty">Memuat notifikasi…</p>
    </section>
    <button type="button" class="customer-button secondary mnc-more" id="mnc-more" hidden>Muat lebih banyak</button>
    </section>
</div>
<dialog id="mnc-detail-dialog" class="customer-dialog mnc-dialog" aria-label="Detail notifikasi menu">
    <button class="dialog-close" type="button" data-mnc-close aria-label="Tutup"><span class="ui-icon icon-tutup" aria-hidden="true"></span></button>
    <div id="mnc-detail"></div>
</dialog>
<?php customer_foot(); ?>
