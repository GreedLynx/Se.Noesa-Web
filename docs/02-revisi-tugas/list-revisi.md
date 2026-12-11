# Daftar Perbaikan Tersisa — Se.Noesa-Web (`dev` @ `68f58a7`)

Hasil pencocokan spreadsheet **Kumpulan REVISI** dengan kode terbaru di branch `dev`.

---

## Prioritas Tinggi (Bug Fungsional / Kritis)

- [x] **Admin — Bukti Pembayaran 404 (`storage/payments/`)**
  - **Masalah:** `proofUrl` masih mengarah ke path langsung (`../storage/payments/...`), bukan melalui endpoint proxy terautentikasi, sehingga bukti transfer baru gagal dimuat (`404`) dan `scripts/admin/test-admin-order-detail.cjs` gagal.
  - **File:** `public/admin/assets/admin.js`
  - **Perbaikan:** Ubah `proofUrl` agar memakai `api/proof.php?order=${id}` (selaras dengan Owner & Pelanggan).

- [x] **Pelanggan — Error Handling Metode Pembayaran (`F7`)**
  - **Masalah:** Pemanggilan `api('api/payment-methods.php')` tidak dibungkus `try/catch` lokal, sehingga seluruh detail pesanan gagal terbuka jika API metode pembayaran error (`scripts/pelanggan/test-customer-payment-errors.cjs` gagal).
  - **File:** `public/pelanggan/assets/customer.js`
  - **Perbaikan:** Bungkus fetch `api/payment-methods.php` dengan `try/catch` lokal dan tampilkan pesan error di bagian pembayaran tanpa memblokir detail pesanan & form upload bukti.

- [x] **Owner — Race Condition Dashboard & Teks `"Botol minuman"` (`F48`)**
  - **Masalah:** `PAGES.dashboard()` di `app.js` masih ikut dieksekusi bersamaan dengan skrip inline `owner/dashboard.php`, menimpa omzet/grafik dengan endpoint lama (`period=today`) dan memunculkan teks `"Botol minuman"`.
  - **File:** `public/assets/js/app.js`, `public/owner/dashboard.php`
  - **Perbaikan:** Hapus/nonaktifkan `PAGES.dashboard()` lama di `app.js` agar tidak terjadi race condition dan duplikasi logika. *(Catatan: label statis `KUANTITAS PAX` di `owner/dashboard.php` masih menunggu keputusan bisnis `#13` `PENDING`.)*

---

## Role Owner (Revisi UI/UX dari Spreadsheet)

- [x] **Tren Pesanan — Pilih Bulan lalu Tanggal (`D42`, `F45` — *ada yg kurang*)**
  - **Masalah:** Filter masih memakai 2 tombol tanggal bebas (`start_date` s/d `end_date`), sehingga masih bisa menampilkan data lintas 2 bulan sekaligus.
  - **File:** `public/owner/dashboard.php`, `public/owner/api/dashboard.php`
  - **Perbaikan:** Ubah filter agar user memilih **Bulan** terlebih dahulu (atau mode `Hari / Minggu / Bulan`), lalu memilih rentang/tanggal di dalam bulan tersebut.

- [x] **Detail Pesanan — Whitespace & Tampilan Mobile (`B43` — *angkat tangan*, `F50` — *kosong*)**
  - **Masalah:**
    1. Pada layar `<= 480px`, rule `body[data-page="detail"] .nav { display: none; }` memutus drawer navigasi mobile.
    2. Grid 2 kolom `#order-detail` membuat ruang kosong besar di bawah kartu pendek (area `"Pemesan"` / `Data pembayaran`) saat bersebelahan dengan kartu bukti pembayaran yang tinggi.
  - **File:** `public/assets/css/app.css`, `public/assets/js/app.js`, `public/owner/order-detail.php`
  - **Perbaikan:** Hapus `display: none` pada `.nav` mobile `<= 480px` agar drawer tetap bisa dibuka, dan atur ulang tata letak kartu detail (misal susunan kolom/masonry atau pengelompokan kartu berpasangan) agar tidak ada whitespace berlebih.

---

## Role Admin (Minor & Konsistensi UI)

- [x] **Jadwal Libur — Format Tanggal `DD/MM/YY` (`D26`)**
  - **Masalah:** Kolom rentang libur di tabel Jadwal masih menampilkan format `YYYY-MM-DD`.
  - **File:** `public/admin/assets/admin.js` (`loadHolidays()`)
  - **Perbaikan:** Format tampilan `tanggal_mulai` dan `tanggal_selesai` ke `DD/MM/YY`.

- [x] **Popup Backdrop Close pada Dialog Admin Tersisa (`B7`)**
  - **Masalah:** `#product-dialog` dan `#offline-order-dialog` sudah bisa ditutup lewat klik backdrop, tetapi `#holiday-dialog`, `#reject-order-dialog`, dan `#reschedule-order-dialog` belum.
  - **File:** `public/admin/assets/admin.js`
  - **Perbaikan:** Tambahkan listener klik backdrop (`if (e.target === dialog) dialog.close()`) pada ketiga dialog tersebut.

- [x] **Konsistensi Istilah `Validasi` → `Verifikasi` (`F35`)**
  - **Masalah:** Masih ada sisa teks `"Menunggu validasi"` dan `"Validasi Pembayaran"` pada antrean prioritas Dashboard Admin dan dialog konfirmasi Owner.
  - **File:** `public/admin/assets/admin.js`, `public/assets/js/app.js`
  - **Perbaikan:** Ganti sisa label `"Validasi"` menjadi `"Verifikasi"`.

---

## Catatan Verifikasi & Deploy

- [x] Jalankan ulang seluruh test Node (`test-admin-order-detail.cjs`, `test-customer-payment-errors.cjs`, `test-holidays.cjs`, `test-quota-ui.cjs`) dan cek browser desktop/mobile setelah perbaikan.
- [ ] Saat deploy ke Azure (`compose.yaml`): pastikan worker `scripts/expire-unpaid-orders-worker.php` aktif dan variabel `SMTP_*` di `.env` terisi agar fitur lupa password (`forgot-password.php`) berjalan.
- [ ] Update status chip di spreadsheet **Kumpulan REVISI** (termasuk item yang sudah selesai seperti `B45`, `F23`, `F24`, `F26`) setelah QA ulang di browser.