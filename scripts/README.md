# Susunan skrip

Skrip yang berhubungan langsung dengan role aplikasi dikelompokkan ke folder masing-masing. Skrip lintas-role dan pengelolaan aplikasi ada di `shared/` atau tetap di root `scripts/` bila sudah menjadi entry point migrasi/scheduler.

## `admin/`

Skrip akun Admin dan pemeriksaan UI/API Admin, termasuk kuota, kalender libur, pesanan offline, dashboard, pembayaran, serta daftar/detail pesanan.

```text
create-admin.php
reset-admin-password.php
test-admin-*.cjs
test-default-product-quota.cjs
test-holidays.cjs
test-offline-order.php
test-quota-api.php
test-quota-ui.cjs
```

Contoh: `node scripts/admin/test-admin-dashboard.cjs`.

## `owner/`

Skrip pemeriksaan dashboard waktu WIB dan revisi tampilan/fitur Owner.

```text
test-owner-dashboard-wib.php
test-owner-revisions.cjs
```

## `pelanggan/`

Skrip reset akun demo pelanggan dan pemeriksaan katalog, keranjang, checkout, pembayaran, riwayat, status, serta pembatalan pesanan pelanggan.

```text
reset-demo-customer-password.php
test-catalog-card-layout.cjs
test-customer-*.cjs
test-order-cancellation-ui.cjs
```

## `shared/`

Pemeriksaan yang dipakai lintas role atau fokus pada aturan inti dan komponen bersama: CSRF/sesi, kalender, ikon, kuota, stok, pembayaran, bukti, dan pembatalan.

```text
test-calendar-availability-ui.cjs
test-calendar-status.php
test-csrf-session.php
test-daily-availability.php
test-daily-quota.php
test-database-bootstrap.php
test-date-picker.cjs
test-icons.cjs
test-late-payment-reconciliation.php
test-min-stock-availability.php
test-order-cancellation.php
test-order-rejection-reason.php
test-payment-deadline.php
test-proof-paths.php
```

## Skrip operasional di root

Entry point yang dipakai dokumentasi deploy, migrasi, dan scheduler tetap langsung di `scripts/` supaya perintah/cron yang sudah ada tidak berubah.

| File | Kegunaan |
|---|---|
| `migrate.php` | Menjalankan migrasi SQL yang belum tercatat; `--init` membuat baseline dan menjalankan migrasi hanya pada schema kosong. |
| `apply-product-migration.php` | Skrip migrasi produk lama; utamakan `migrate.php`. |
| `check-db-target.php` | Memeriksa koneksi dan target database sebelum tindakan. |
| `check-product-schema.php` | Diagnostik skema produk (skrip lama; periksa kecocokan query dengan skema aktif). |
| `expire-unpaid-orders.php` | Inventaris, dry-run, atau pembatalan pesanan dan notifikasi yang kedaluwarsa. |
| `expire-unpaid-orders-worker.php` | Worker berulang untuk tenggat pembayaran, libur, dan stok. |

## Cara menjalankan

Jalankan dari root repository agar skrip Node yang memakai `process.cwd()` menemukan file aplikasi.

```bash
node scripts/admin/test-admin-dashboard.cjs
node scripts/pelanggan/test-customer-cart-quantity.cjs
node scripts/owner/test-owner-revisions.cjs
php scripts/shared/test-daily-quota.php
php scripts/check-db-target.php
php scripts/migrate.php
```

`test-*` adalah skrip QA. Baca fixture-nya sebelum menjalankan tes yang memerlukan database. `reset-demo-customer-password.php` hanya untuk lokal/demo. Skrip kedaluwarsa mengubah data hanya dengan `--apply`; `--inventory` dan `--dry-run` bersifat baca-saja.

`php scripts/shared/test-database-bootstrap.php` menguji setup dan migrasi dengan PostgreSQL terisolasi melalui `SENOESA_TEST_PGPORT` dan database `senoesa_bootstrap_test`. Panduan setup kosong dan migrasi database yang sudah digunakan ada di [README proyek](../README.md#setup-teknis).
