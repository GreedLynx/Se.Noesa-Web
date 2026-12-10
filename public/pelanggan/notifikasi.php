<?php
require __DIR__ . '/partials/layout.php';

customer_head('Notifikasi', 'notifications'); ?>
<div id="holiday-notice-page" data-api="api/holiday-notifications.php">
    <section class="customer-notification-intro">
        <div>
            <p class="eyebrow">PEMBERITAHUAN</p>
            <h2>Notifikasi</h2>
            <p>Info perubahan jadwal operasional yang berdampak pada pesananmu.</p>
        </div>
    </section>
    <section class="holiday-notification-panel">
        <header class="holiday-notification-heading">
            <div>
                <p class="eyebrow">JADWAL OPERASIONAL</p>
                <h2>Pesanan terdampak</h2>
                <p>Pilih tanggal baru atau hubungi Admin terkait refund sebelum batas respons.</p>
            </div>
            <div class="holiday-notification-tools">
                <span id="holiday-notice-total" class="holiday-notice-total">Memuat…</span>
                <button type="button" class="customer-button secondary" id="holiday-notice-refresh">Muat ulang</button>
            </div>
        </header>
        <div class="holiday-notice-list" id="holiday-notice-list" aria-live="polite">
            <p class="holiday-notice-empty">Memuat notifikasi…</p>
        </div>
    </section>
</div>
<?php customer_foot(); ?>
