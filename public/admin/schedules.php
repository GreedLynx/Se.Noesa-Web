<?php
require __DIR__ . '/partials/layout.php';
admin_head('Tanggal Libur', 'schedules');
?>
<section class="page-intro">
    <div>
        <p class="eyebrow">
            KALENDER OPERASIONAL
        </p>
        <h2>
            Tanggal Libur
        </h2>
        <p class="muted">
            Operasional selalu buka. Tambahkan tanggal atau rentang libur untuk menutup semua kuota produk.
        </p>
    </div>
    <button class="button primary" id="new-holiday">
        <span>
            +
        </span>
        Tambah tanggal libur
    </button>
</section>
<section class="panel products-panel">
    <table>
        <thead>
            <tr>
                <th>
                    Rentang libur
                </th>
                <th>
                    Aksi
                </th>
            </tr>
        </thead>
        <tbody id="holiday-rows">
        </tbody>
    </table>
</section>
<dialog id="holiday-dialog" class="product-dialog" aria-labelledby="holiday-form-title">
    <form id="holiday-form">
        <input type="hidden" name="id">
        <div class="dialog-heading">
            <div>
                <p class="eyebrow">
                    KALENDER OPERASIONAL
                </p>
                <h2 id="holiday-form-title">
                    Tambah tanggal libur
                </h2>
            </div>
            <button type="button" class="icon-close" data-close-dialog aria-label="Tutup">
                <span class="ui-icon icon-tutup" aria-hidden="true"></span>
            </button>
        </div>
        <div class="form-row">
            <label>
                Tanggal mulai libur
                <input name="tanggal_mulai" type="date" min="<?= (new DateTimeImmutable('tomorrow', new DateTimeZone('Asia/Jakarta')))->format('Y-m-d') ?>" required>
            </label>
            <label>
                Tanggal akhir libur
                <input name="tanggal_selesai" type="date" min="<?= (new DateTimeImmutable('tomorrow', new DateTimeZone('Asia/Jakarta')))->format('Y-m-d') ?>" required>
            </label>
        </div>
        <p class="muted">Tanggal mulai dan akhir harus setelah hari ini. Pelanggan online dengan pesanan terdampak akan diberi tahu dan dapat mengganti tanggal atau menghubungi Admin soal refund dalam 24 jam. Pesanan tanpa respons dibatalkan otomatis; pesanan offline perlu dihubungi manual.</p>
        <p class="form-error" id="holiday-error" role="alert">
        </p>
        <div class="dialog-actions">
            <button type="button" class="button secondary"
                data-close-dialog>
                Batal
            </button>
            <button class="button primary">
                Simpan tanggal libur
            </button>
        </div>
    </form>
</dialog>
<?php admin_foot(); ?>
