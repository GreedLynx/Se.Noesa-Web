# Rencana perbaikan empat temuan audit Se.Noesa

## Tujuan utama

Admin bisa mencatat pesanan offline. Pelanggan bisa melanjutkan checkout saat terjadi gangguan alamat dan hanya melihat QRIS selama pembayaran dibuka. Laporan Owner menghitung transaksi pada hari yang tepat menurut WIB.

**Cakupan** Pesanan offline Admin, checkout Pelanggan, QRIS di detail Riwayat, dan zona waktu laporan Owner. Hak akses metode pembayaran dan foto produk lama berada di luar pilihan perbaikan ini.

## Fase 0 — Pastikan aturan dan siapkan pengujian

> **Kontribusi ke tujuan** Keempat perubahan memakai aturan operasional, kontrak API, dan data uji yang konsisten.

| Bagian | Kontrak dan pola yang dipakai |
| --- | --- |
| Offline | `create_offline_order(array $request): array` via `POST admin/api/orders.php` dengan `action=create_offline`, sesi Admin, dan token CSRF. Gunakan `daily_quota_lock_tables()` dan `daily_quota_snapshot($date)` dari `app/daily-quota.php`. Respons berhasil HTTP 201 dengan `{ok,id,kode,total,status}`. |
| Checkout | `GET pelanggan/api/orders.php?addresses=1` untuk daftar alamat. `POST` `action=save_address` mengembalikan `{ok,id,is_default}`. `POST` checkout menerima `alamat_id` serta `items: [{id,qty}]`. Gunakan `api()` dan tampilan alamat di `public/pelanggan/assets/customer.js`. |
| Pembayaran | Detail `GET pelanggan/api/orders.php?id=...` menyediakan `status`, `can_upload_proof`, `payment_expires_at`, `bukti_bayar`, dan data tawaran jadwal. `api/payment-methods.php` menyediakan QRIS. Gunakan timer dan penanganan kegagalan yang sudah ada. |
| Laporan | `GET owner/api/dashboard.php` menerima `start_date`, `end_date`, `selected` serta mode lama `period=today\|week\|month`. `created_at` bertipe `TIMESTAMPTZ`. Gunakan `AT TIME ZONE 'Asia/Jakarta'`, prepared statement `q()`, dan indeks waktu yang tercatat di `database/migrations/010_stateless_quota_indexes.sql`. |

- Cocokkan [peta kode](../00-panduan/peta-kode.md), [aturan bisnis](../01-spesifikasi/aturan-bisnis.md), [API](../01-spesifikasi/api.md), dan [database](../01-spesifikasi/database.md). Commit `ff44ced` telah menghapus batas global 50 porsi per pesanan pada alur utama. Angka 50 tetap menjadi kuota default **per produk per hari**. Gunakan stok efektif, kapasitas dapur 80%, dan minimum yang berlaku untuk tipe pesanan.
- Gunakan PHP 8.5 sebagai target deploy sesuai `Dockerfile` dan PHP 8.1 sebagai pemeriksaan kompatibilitas. `DateTimeImmutable::getLastErrors()` mengembalikan `false` saat parsing bersih sejak PHP 8.2. [Manual PHP](https://www.php.net/manual/en/datetimeimmutable.getlasterrors.php)
- Siapkan PostgreSQL uji dengan pola penggantian konfigurasi dan skema acak di `scripts/shared/test-order-cancellation.php`. Skrip `scripts/admin/test-offline-order.php` lama memuat koneksi aplikasi, sehingga uji offline fase ini perlu jalur konfigurasi uji eksplisit. Catat kegagalan dasar suite luas dari handoff agar hasil skenario baru bisa diperiksa sendiri.

## Fase 1 — Pulihkan pesanan offline Admin

> **Kontribusi ke tujuan** Admin dapat menyimpan pesanan valid dan menerima alasan yang jelas saat input atau kuotanya bermasalah.

1. Di `app/offline-orders.php`, ganti tiga penggunaan `SENOESA_MAX_ORDER_QTY` dengan alur validasi yang mengandalkan stok produk dan sisa dapur dalam transaksi yang sudah ada. Pertahankan pemeriksaan ID dan porsi positif, jumlah baris menu, penggabungan varian yang sama, dan penolakan angka yang melampaui tipe penyimpanan `INT`.
2. Susun ulang kondisi alamat dan tanggal dengan `&&`/`||` agar variabel berisi boolean. Ikuti pola tanggal checkout di `public/pelanggan/api/orders.php` untuk memeriksa hasil parsing dan kesesuaian format tanggal/jam. Delivery tetap mensyaratkan alamat dan minimum produk. Dine-in tetap mengikuti perilaku form yang sudah ada di `public/admin/orders.php` dan memakai aturan waktu Admin.
3. Pertahankan urutan penguncian produk, kuota, dan libur. Setelah pemeriksaan stok dan kapasitas lulus, simpan pesanan dan detail dengan harga snapshot pada transaksi yang sama. Handler `public/admin/api/orders.php` tetap menjadi jalur otorisasi dan respons 201/422.

**Verifikasi** Jalankan fixture HTTP/API offline untuk Dine-in dan delivery valid, alamat delivery kosong, waktu invalid atau lampau, tanggal libur, stok tidak cukup, kapasitas penuh, jumlah ekstrem, dan total di atas 50 yang masih muat kuota. Pastikan pesanan sukses berstatus `diproses`, sumber `offline`, dan mengurangi kuota tanggal yang tepat. Jalankan target dengan PHP 8.5 dan uji kompatibilitas PHP 8.1 bila runtime tersedia. Ikuti fixture di `scripts/admin/test-offline-order.php` melalui konfigurasi uji.

## Fase 2 — Buat checkout bisa dilanjutkan saat alamat bermasalah

> **Kontribusi ke tujuan** Pelanggan tetap punya akses ke keranjang saat alamat gagal dimuat dan dapat mencoba lagi tanpa menyimpan alamat baru dua kali.

1. Di `public/pelanggan/assets/customer.js`, tahan perpindahan dari `#cart-dialog` ke `#checkout-dialog` sampai alamat selesai dimuat. Cegah klik ganda selama pemuatan dan tampilkan pesan yang bisa ditindaklanjuti jika gagal. Pakai penanganan sesi yang sudah ada di `api()`.
2. Setelah `save_address` sukses, masukkan alamat ke daftar dan pilih ID yang dikembalikan API di `#address-select`. Selaraskan `savedAddresses` dan elemen form lewat `toggleAddressFields()`. Gunakan ID tersebut saat pesanan dikirim, termasuk ketika pelanggan mencoba ulang setelah penolakan kuota yang sudah pasti. Pilihan menambah alamat baru tetap tersedia ketika pelanggan memang memilihnya.
3. Gunakan aksi pelanggan yang eksplisit untuk mencoba ulang. Jika respons simpan alamat terputus dan hasilnya belum diketahui, arahkan pelanggan untuk memuat ulang daftar dan memeriksa alamat yang baru tersimpan. Jika hasil checkout belum diketahui, arahkan pelanggan memeriksa Riwayat sebelum mengirim lagi. Simpan masukan form dan keranjang selama penanganan gangguan.

**Verifikasi** Gunakan fixture di `scripts/pelanggan/test-customer-revisions-browser.cjs`. Simulasikan alamat gagal dimuat lalu berhasil saat dicoba ulang. Simulasikan simpan alamat sukses dengan `id`, pesanan pertama ditolak, lalu pesanan berhasil pada percobaan berikutnya. Pastikan hanya ada satu request `save_address`, kedua percobaan checkout memakai ID yang sama, dan input lain tetap tersedia. Periksa pembatalan dialog, sesi berakhir, serta checkout dengan alamat lama.

## Fase 3 — Tampilkan QRIS hanya selama pembayaran dibuka

> **Kontribusi ke tujuan** Pelanggan melihat instruksi transfer hanya ketika pesanan masih bisa dibayar dan tetap bisa melihat bukti atau langkah tindak lanjut.

1. Di `openHistoryDetail()` pada `public/pelanggan/assets/customer.js`, tentukan kapan pembayaran terbuka dari status `menunggu_pembayaran`, izin unggah server, dan tenggat pembayaran. Batasi pengambilan `api/payment-methods.php` serta render bagian QRIS pada kondisi tersebut. Pemberitahuan metode pembayaran dan tombol coba lagi mengikuti kondisi yang sama.
2. Pakai timer yang sudah ada untuk menutup QRIS ketika waktu habis, lalu muat ulang detail. Hilangkan QRIS dari keadaan kedaluwarsa saat render awal maupun saat timer berakhir. Pertahankan tombol ganti bukti pada `menunggu_validasi` sesuai izin server, foto bukti tersimpan, serta kartu pembatalan, refund, dan penolakan tawaran.

**Verifikasi** Perluas `scripts/pelanggan/test-customer-payment-errors.cjs` dan fixture Riwayat browser. QRIS muncul untuk unpaid sebelum tenggat dan hilang saat tenggat atau tawaran aktif memblokir pembayaran, termasuk ketika refresh gagal. Untuk `menunggu_validasi`, `diproses`, `selesai`, `diterima`, `ditolak`, dan `dibatalkan`, periksa bagian QRIS serta request metode pembayaran, lalu uji bukti tersimpan, refund, dan penggantian bukti secara terpisah.

## Fase 4 — Hitung laporan Owner berdasarkan WIB

> **Kontribusi ke tujuan** Ringkasan dan grafik menempatkan transaksi pada hari atau bulan yang sama dengan kalender yang dilihat Owner.

1. Di `public/owner/api/dashboard.php`, terapkan batas awal inklusif pada tengah malam WIB dan batas akhir eksklusif pada tengah malam setelah tanggal terakhir. Pakai pola yang sama untuk omzet saat ini, periode pembanding, jumlah pesanan, porsi, kategori, dan produk terlaris, dengan parameter tanggal yang sudah divalidasi oleh endpoint. Kolom `created_at` tetap menjadi sisi kiri predikat agar indeks waktu bisa dipakai.

   ```sql
   created_at >= (CAST(? AS date)::timestamp AT TIME ZONE 'Asia/Jakarta')
   AND created_at < ((CAST(? AS date) + 1)::timestamp AT TIME ZONE 'Asia/Jakarta')
   ```

2. Buat seri grafik dari kalender WIB. Untuk custom, pertahankan seluruh rentang hari saat `selected` membatasi ringkasan. Untuk `today`/`week`, pertahankan tujuh hari sampai hari ini WIB. Untuk `month`, pertahankan 12 bulan tahun berjalan menurut WIB. Buat seri lokal bertipe `timestamp` dan ubah batas setiap hari atau bulan ke `TIMESTAMPTZ` saat mencocokkannya dengan transaksi. Ambil jangkar hari/tahun berjalan dari WIB, terpisah dari tanggal drill-down. [Dokumentasi konversi waktu PostgreSQL](https://www.postgresql.org/docs/current/functions-datetime.html#FUNCTIONS-DATETIME-ZONECONVERT)
3. Pertahankan format JSON, rumus `growth`, `require_owner()`, dan penghitungan pendapatan untuk `selesai` serta `diterima`. Perubahan menerapkan WIB pada query laporan tanpa perubahan konfigurasi global Supabase.

**Verifikasi** Jalankan endpoint asli memakai PostgreSQL uji dengan pola `cancellation_dashboard()` di `scripts/shared/test-order-cancellation.php`. Gunakan subproses baru per permintaan agar fungsi endpoint tidak didefinisikan ulang. Masukkan transaksi pada `16:59:59.999999Z` dan `17:00:00Z` di pergantian hari, bulan, dan tahun. Ulangi pada zona sesi UTC, Asia/Jakarta dan America/New_York. Pastikan omzet, porsi, kategori, top produk, growth dan grafik sama, termasuk `selected`, mode legacy, serta pengecualian pesanan batal.

## Fase 5 — Verifikasi lintas role dan commit per bagian

> **Kontribusi ke tujuan** Setiap perbaikan bisa diperiksa dan dirilis secara terpisah dengan bukti pengujian yang jelas.

- Jalankan pemeriksaan sintaks PHP/JavaScript, uji per fase, browser dengan fixture Pelanggan, dan `git diff --check`. Cocokkan ulang seluruh keluaran terhadap kontrak pada Fase 0 dan catat perbedaan antara kegagalan dasar dengan regresi baru.
- Lakukan review terarah pada transaksi offline, checkout, tampilan pembayaran, dan laporan. Catat hasil di handoff dan selaraskan dokumentasi yang terdampak. Semua pengujian transaksi menggunakan PostgreSQL terisolasi.
- Buat empat Conventional Commits, masing-masing untuk offline Admin, checkout, QRIS, dan laporan WIB. Simpan rencana dalam commit dokumentasi terpisah agar empat diff implementasi mudah ditinjau. Catat hasil pengujian sebelum menandai bagian selesai.

## Hasil eksekusi (4 Desember 2026)

| Bagian | Hasil verifikasi |
| --- | --- |
| Offline Admin | `test-offline-order.php` lulus di PHP 8.1.10 dan 8.5.13 dengan PostgreSQL 15 terisolasi. Dine-in, delivery, batas stok dan kapasitas, akses Admin, serta rollback penyimpanan lulus. |
| Checkout Pelanggan | `test-customer-checkout-recovery.cjs` lulus untuk kegagalan pemuatan, satu penyimpanan alamat untuk dua percobaan, hasil POST yang belum diketahui, serta buka kembali draft berisi alamat dan jam pilihan. Fixture Edge checkout pada 320, 390, dan 1280 piksel lulus setelah diselaraskan dengan pilihan jam yang dipakai formulir. |
| QRIS di Riwayat | `test-customer-payment-errors.cjs`, `test-order-cancellation-ui.cjs`, dan fixture Edge `--payment` lulus. Metode ditutup saat tenggat, bukti yang tersimpan tetap tampil, dan penggantian bukti masih tersedia sesuai izin. |
| Laporan WIB | `test-owner-dashboard-wib.php` lulus 16 pemeriksaan di PHP 8.1.10 dan 8.5.13. Agregat dan grafik konsisten pada sesi UTC, Asia/Jakarta, dan America/New_York. |

Lint, review, `git diff --check`, dan regresi konfirmasi penerimaan PostgreSQL `--receipt-only` lulus. Percobaan suite browser Pelanggan yang luas sempat mencapai batas waktu Edge. Verifikasi fitur memakai fixture browser terarah. Pengujian memakai data uji dan skema aplikasi yang sudah ada.
