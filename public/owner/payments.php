<?php
require __DIR__ . '/partials/layout.php';
head('Metode Pembayaran', 'payments');
topbar('Metode Pembayaran');
?>
<section class="payment-admin-intro rise">
    <div>
        <p class="eyebrow">PENGATURAN PEMBAYARAN</p>
        <h2>QRIS pembayaran pelanggan</h2>
        <p>Unggah QRIS baru untuk mengganti QRIS yang tersimpan. Foto sebelumnya otomatis dihapus setelah foto baru berhasil disimpan.
        </p>
    </div>
</section>
<section class="payment-admin-grid rise">
    <form class="card payment-method-form" id="payment-method-form" enctype="multipart/form-data">
        <h3 id="payment-form-title">Tambah QRIS</h3>
        <input type="hidden" name="id">
        <label>
            Nama metode
            <input name="nama" maxlength="80" placeholder="Contoh: QRIS se.noesa" required>
        </label>
        <label>
            Gambar pembayaran
            <input name="gambar" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" required>
            <small>JPG, PNG, atau WebP · maksimal 2 MB</small>
        </label>
        <div class="payment-preview" id="payment-preview">
            <span>Pratinjau QR / instruksi pembayaran</span>
        </div>
        <p class="payment-form-error" id="payment-form-error"></p>
        <div class="payment-form-actions">
            <button class="btn-main" type="submit">Simpan QRIS</button>
        </div>
    </form>
    <section class="payment-method-list" id="payment-method-list" aria-live="polite">
        <div class="card center">Memuat metode pembayaran...</div>
    </section>
</section>
<?php
nav('payments');
foot();
?>
<script defer src="../assets/js/payments.js?v=<?= filemtime(__DIR__ . '/../assets/js/payments.js') . '-' . filemtime(__DIR__ . '/api/payments.php') ?>"></script>
