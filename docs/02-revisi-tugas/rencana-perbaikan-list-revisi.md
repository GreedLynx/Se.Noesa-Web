# Rencana Perbaikan Daftar Revisi Tersisa (`list-revisi.md`)

Status: **Fase 1–4.2 (termasuk drill-down grafik Owner, penyelarasan warna logo mobile Owner, format `Kode | Nama` produk Owner, perbaikan `$search` `late-payments.php`, penyelarasan 6 skrip uji Node, dan QA browser Edge) selesai dan terverifikasi; tersisa pembaruan spreadsheet eksternal & checklist deploy Azure** (disusun dari hasil audit branch `feature/perbaikan-ui-pelanggan` tanpa membaca `.env`).

## Tujuan

1. Menutup seluruh bug fungsional kritis dan celah konsistensi UI yang **masih tersisa** dari `docs/02-revisi-tugas/list-revisi.md` berdasarkan kondisi kode aktual saat ini.
2. Memisahkan secara tegas item yang **sudah selesai** di kode agar tidak dikerjakan ulang, serta memisahkan kegagalan *test harness* pra-ada (*test drift*) dari bug produksi.
3. Menjaga kepatuhan terhadap `AGENTS.md` dan keputusan bisnis yang masih berstatus `PENDING` di `docs/05-keputusan-bisnis/KEPUTUSAN-BISNIS-SE.NOESA.md`.

---

## Prasyarat & Batasan Keputusan Terbuka

- **Branch kerja (`AGENTS.md` §4):** Buat branch perbaikan dari `dev` setelah memastikan `dev` lokal (`62e3a23`) sinkron dengan `origin/dev` (`68f58a7` / `8efca7a`).
- **Desain Admin & Owner (`AGENTS.md` §2):** Desain Admin dan Owner masih menunggu konfirmasi/revisi dari Mitra sebelum difinalisasi. Perubahan tata letak/filter Owner pada **Fase 3** perlu dikonfirmasi atau siap disesuaikan jika Mitra memberi masukan.
- **Metrik Owner (`KEPUTUSAN-BISNIS-SE.NOESA.md` #13 — `PENDING`):** Menghapus `PAGES.dashboard()` di `public/assets/js/app.js` aman untuk menghentikan *race condition* dan menghilangkan teks `"Botol minuman"` (yang juga melanggar `AGENTS.md` §2). Namun label metrik `PENDAPATAN /Hari` dan `KUANTITAS PAX` di `public/owner/dashboard.php:24-25` bersinggungan dengan keputusan #13 yang masih `PENDING` serta aturan `AGENTS.md` agar tidak memakai kata `pax` di UI baru — konfirmasikan dengan tim/Mitra sebelum mengubah definisi atau label kartu statistik tersebut.
- **Status pembayaran (`KEPUTUSAN-BISNIS-SE.NOESA.md` #12 — `PENDING`):** Penyeragaman label UI menjadi `Verifikasi` aman dan sesuai tampilan lain, tetapi **dilarang** mengubah nilai enum DB `menunggu_validasi`, tab key `validasi`, atau nama class CSS tanpa migrasi dan persetujuan tim.
- **SMTP & PIC Lupa Password (`AGENTS.md` §3):** Pengaktifan kredensial `SMTP_*` di `.env` produksi dan penunjukan PIC operasional lupa password masih menunggu keputusan tim.
- **Konfigurasi & DB (`AGENTS.md` §2):** Dilarang membaca, membuat, atau mengubah `.env`, serta dilarang menjalankan pengujian destruktif pada database aplikasi.

---

## Dilewati (Sudah Dikerjakan)

Item atau bagian item berikut sudah terverifikasi ada/lulus pada kode branch saat ini sehingga **tidak** dimasukkan ke langkah implementasi:

| Item / Cakupan | Bukti di Kode & Test Saat Ini | Sisa yang Tetap Dikerjakan |
| --- | --- | --- |
| Backend proxy bukti bayar Admin | `public/admin/api/proof.php:1-25` sudah ada (guard role `['admin', 'owner']`, `?order=` & `?late=`, `proof_stream()` via `app/proof-storage.php`, lulus `php -l`). | Hanya `proofUrl` di `public/admin/assets/admin.js` (**Fase 1.1**). |
| `F7` Pelanggan — detail, fallback QRIS, placeholder kosong, & submit upload | `public/pelanggan/assets/customer.js:611-620` (`try/catch` detail), `L645` (alert error gambar QRIS tanpa `NK-01.png`), `L646` (placeholder kosong), `L892-930` (guard submit ganda, status error upload, pemisahan POST sukses vs refresh gagal). | Hanya `try/catch` & fallback `api/payment-methods.php` + status awal `#retry-payment` (**Fase 1.2**). |
| `B7` Popup backdrop close (dialog yang sudah ada) | `#product-dialog` (`public/admin/assets/admin.js:983-986`), `#offline-order-dialog` (`admin.js:650-652`), `#app-confirm-dialog` (`admin.js:156-158`), dan `#mn-detail-dialog` / `#mn-create-dialog` (`public/assets/js/menu-notifications.js:464-466,625-627`). | Hanya `#holiday-dialog`, `#reject-order-dialog`, dan `#reschedule-order-dialog` (**Fase 2.2**). |
| `F35` Konsistensi istilah `Validasi` → `Verifikasi` (Pelanggan & sebagian Admin/Owner) | **Pelanggan tuntas** (`public/pelanggan/riwayat.php:15`, `customer.js:533,540`, `public/pelanggan/assets/menu-notifications.js:60`). **Admin** sudah pada `admin.js:167,1367-1369`, `dashboard.php:49-50,131`, `orders.php:42`, `late-payments.php:13,53,59`, `late-payments.js:16,119,143-144,148`. **Owner/shared** sudah pada `app.js:493,618`, `owner/orders.php:22`, `public/assets/js/menu-notifications.js:63`. *(Nilai enum DB `menunggu_validasi` & key tab `validasi` tetap dipertahankan.)* | Hanya sisa label UI di `admin.js:448,457,1199` dan `app.js:644,733,735,737` (**Fase 2.3**). |
| Definisi worker kedaluwarsa & service Compose | `compose.yaml:1-9` sudah mendefinisikan `web` dan `payment-expiration-worker` (`php scripts/expire-unpaid-orders-worker.php`), memanggil `expire_unpaid_orders()` (`app/order-expiration.php`). | Hanya verifikasi env/worker saat deploy Azure (**Catatan Deploy**). |
| Item spreadsheet `B45`, `F23`, `F24`, `F26` (`list-revisi.md:65`) | Tercatat di `list-revisi.md:65` sebagai item selesai sebelum daftar revisi tersisa ini; tidak ada temuan kode aktif di repositori. | Hanya pembaruan status chip pada spreadsheet eksternal setelah QA browser (**Fase 4.3**). |
| Suite test yang sudah lulus | `test-customer-status-progress.cjs`, `test-customer-cart-quantity.cjs`, `test-order-cancellation-ui.cjs`, dan `test-admin-completed-order-sort.cjs` sudah **PASS**. | Jalankan ulang sebagai cek regresi (**Fase 4.1**). |

---

## Fase 1 — Perbaikan Bug Kritis & Fungsional (Prioritas Tinggi)

### 1.1 Admin — Bukti Pembayaran 404 via Proxy Terautentikasi
- **Target:** `public/admin/assets/admin.js:1115-1120, 1125`
- **Masalah aktual:** `proofUrl` masih membentuk path langsung `"../" + raw.replace(/^\.\//, "")` sehingga bukti di `storage/payments/` gagal dimuat (`404`) dan `node scripts/admin/test-admin-order-detail.cjs` gagal di baris `142`.
- **Perubahan:**
  - Ubah pembentukan `proofUrl` ketika `raw` tidak kosong menjadi `api/proof.php?order=${Number(o.id)}` (selaras dengan `public/assets/js/app.js:630` dan `public/pelanggan/assets/customer.js:640`).
  - Pertahankan fallback `<div class="proof-empty">` ketika `raw` kosong (`admin.js:1126-1131`).
- **Verifikasi:** `node scripts/admin/test-admin-order-detail.cjs` lulus penuh (assertions `api/proof.php?order=42` pada L142 terpenuhi).

### 1.2 Pelanggan — Error Handling `api/payment-methods.php` (`F7`)
- **Target:** `public/pelanggan/assets/customer.js:642-646, 790, 804`
- **Masalah aktual:** `const paymentData = await api('api/payment-methods.php');` (`customer.js:642`) tidak dibungkus `try/catch` lokal dan tidak memeriksa `Array.isArray(paymentData.items)`. Saat endpoint gagal, seluruh `openHistoryDetail(id)` melempar error sehingga detail pesanan dan `#proof-form` gagal tampil (`node scripts/pelanggan/test-customer-payment-errors.cjs` gagal di baris `53` dengan `Error: gagal`). Selain itu `#retry-payment` dibuat dengan atribut `hidden` (`L790`) dan hanya ditampilkan oleh `paymentNotice()` (`L797-803`), belum diaktifkan saat pemuatan metode gagal.
- **Perubahan:**
  - Bungkus pemanggilan `api('api/payment-methods.php')` di `openHistoryDetail(id)` dengan `try/catch` lokal yang mencatat `paymentError = true` (tanpa me-throw keluar) serta memvalidasi `Array.isArray(paymentData?.items)`.
  - Tambahkan cabang fallback pada bagian `qris` (`L643-646`) ketika `paymentError` bernilai `true`: tampilkan pesan error lokal di bagian pembayaran yang memuat kalimat `"Metode pembayaran belum dapat dimuat"` (sesuai kontrak `scripts/pelanggan/test-customer-payment-errors.cjs:54`), tanpa memblokir rendering ringkasan pesanan dan `#proof-form`.
  - Setelah markup `#history-detail` dirender (`L796-805`), set `$('#retry-payment').hidden = !paymentError;` agar tombol muat ulang langsung terlihat saat metode pembayaran gagal dimuat, dengan `onclick` tetap memanggil `openHistoryDetail(id)` (`L804`).
- **Verifikasi:** `node scripts/pelanggan/test-customer-payment-errors.cjs` lulus seluruh 9 skenario (`detail`, `methods`, `qr`, `422`, `500`, `network`, `invalid`, `409`, `401`, `pending` + failed refresh, serta unit test `api()`).

### 1.3 Owner — Hapus Race Condition `PAGES.dashboard()` & Teks `"Botol minuman"` (`F48`)
- **Target:** `public/assets/js/app.js:376-476, 855-857` (dan tinjau `public/owner/dashboard.php:24-25`)
- **Masalah aktual:** `public/owner/dashboard.php:3` memanggil `head('Dashboard', 'dashboard')` yang menghasilkan `data-page="dashboard"`, sementara `public/owner/partials/layout.php:148` memuat `public/assets/js/app.js`. Di akhir `app.js:855-857`, `PAGES.dashboard()` (`app.js:376-476`) tetap dieksekusi bersamaan dengan skrip inline `DOMContentLoaded` di `public/owner/dashboard.php:93-305`, menimpa angka/grafik dengan endpoint legacy `api/dashboard.php?period=today` dan memunculkan string lama `"Botol minuman"` (`app.js:454`), `"KUANTITAS PAX"` (`app.js:381,391`), serta mojibake (`app.js:425,460`).
- **Perubahan:**
  - Hapus atau nonaktifkan `PAGES.dashboard()` di `public/assets/js/app.js:376-476` (pastikan tidak ada halaman lain yang masih bergantung pada `PAGES.dashboard()` sebelum dihapus).
  - **Catatan Keputusan Terbuka (`#13 PENDING` & `AGENTS.md` §2):** Pada `public/owner/dashboard.php:25` masih terdapat label HTML statis `KUANTITAS PAX` (dan `PENDAPATAN /Hari` di `L24`). Karena `AGENTS.md` melarang satuan `pax` di UI baru sedangkan `#13` (`KEPUTUSAN-BISNIS-SE.NOESA.md:120-127`) belum difinalisasi pemilik/Mitra, konfirmasikan apakah `KUANTITAS PAX` diubah menjadi `TOTAL PORSI` sekarang atau menunggu konfirmasi Mitra bersama Fase 3.
- **Verifikasi:** Buka `owner/dashboard.php` di browser: hanya satu request `api/dashboard.php?start_date=...&end_date=...` yang dijalankan saat load awal, tidak ada request `period=today`, dan teks `"Botol minuman"` tidak muncul lagi.

---

## Fase 2 — Perbaikan Admin Minor & Konsistensi UI

### 2.1 Jadwal Libur — Format Tanggal `DD/MM/YY` (`D26`)
- **Target:** `public/admin/assets/admin.js:229` (fungsi `loadHolidays()`)
- **Masalah aktual:** Kolom rentang libur pada `#holiday-rows` (`public/admin/schedules.php:36`) masih merender `${esc(holiday.tanggal_mulai)} s/d ${esc(holiday.tanggal_selesai)}` dalam format mentah `YYYY-MM-DD`. *(Catatan: `admin.js:283` pada dialog konfirmasi simpan libur juga masih memakai `${start} s/d ${end}`; tentukan saat implementasi apakah teks dialog konfirmasi ikut diformat atau tetap mengacu kontrak uji.)*
- **Perubahan:**
  - Tambahkan helper pemformat tanggal singkat (mis. `shortDate(ymd)`) untuk mengonversi `YYYY-MM-DD` menjadi `DD/MM/YY` dengan aman (fallback ke nilai asli bila format tidak valid).
  - Terapkan pada `holiday.tanggal_mulai` dan `holiday.tanggal_selesai` di `loadHolidays()` (`admin.js:229`).
- **Catatan Test Drift (`scripts/admin/test-holidays.cjs`):** `node scripts/admin/test-holidays.cjs` saat ini gagal di `L132` bukan karena `D26`, melainkan karena `admin.js:283-291` sudah memindahkan rincian pesanan terdampak ke argumen ke-5 (`messageHtml`), sedangkan `test-holidays.cjs:105,132` hanya membaca argumen ke-2 (`message`) dan mengharapkan format lama `/ORD-42.*Siti.*2030-11-21.*diproses/`. Tangani sinkronisasi *test harness* tersebut di Fase 4.1.

### 2.2 Popup Backdrop Close pada 3 Dialog Admin Tersisa (`B7`)
- **Target:** `public/admin/assets/admin.js` pada `schedulesPage()` (`L260-310`) dan `orderDetail()` (`L1275-1303`), terkait markup:
  - `#holiday-dialog` (`public/admin/schedules.php:40`)
  - `#reject-order-dialog` (`public/admin/order-detail.php:75`)
  - `#reschedule-order-dialog` (`public/admin/order-detail.php:96`)
- **Perubahan:**
  - Pasang listener `click` satu kali pada inisialisasi masing-masing dialog (jangan di dalam handler tombol pembuka agar tidak terdaftar berulang): tutup dialog saat `event.target === dialog` (`dialog.close()`).
  - Untuk `#reject-order-dialog`, pastikan `rejectionDialog.close()` memicu handler `onClose` (`admin.js:1355-1360`) agar Promise menolak aksi (`resolve(null)`) dan tidak terjadi penolakan pesanan tidak sengaja. Pastikan klik di dalam konten/form dialog tidak menutup popup.

### 2.3 Konsistensi Istilah `Validasi` → `Verifikasi` (`F35`)
- **Target Admin (`public/admin/assets/admin.js`):**
  - `L448`: `'Menunggu validasi'` → `'Menunggu verifikasi'` (label antrean prioritas Dashboard)
  - `L457`: `'Tidak ada pesanan yang menunggu validasi.'` → `'Tidak ada pesanan yang menunggu verifikasi.'`
  - `L1199`: `'VALIDASI QRIS'` → `'VERIFIKASI QRIS'` (temuan tambahan pada `validationView` di `orderDetail()`)
- **Target Owner / Shared (`public/assets/js/app.js`):**
  - `L644`: `"VALIDASI PEMBAYARAN"` → `"VERIFIKASI PEMBAYARAN"`
  - `L733`: `"Validasi Pembayaran"` → `"Verifikasi Pembayaran"`
  - `L735`: `"Validasi pembayaran pesanan ini? Status akan berubah menjadi Diproses."` → `"Verifikasi pembayaran pesanan ini? Status akan berubah menjadi Diproses."`
  - `L737`: `"Ya, Validasi"` → `"Ya, Verifikasi"`
- **Batasan (`AGENTS.md` / `KEPUTUSAN-BISNIS-SE.NOESA.md` #12):** Jangan mengubah enum DB `'menunggu_validasi'`, key tab `'validasi'` (`orders.php:41`, `order-detail.php:24`, `api/orders.php:400`, `admin.js:584`), class CSS `icon-validasi` (`late-payments.php:12`), atau nama action API (`action: "validate"`).

---

## Fase 3 — Revisi UI/UX Owner (`D42`, `F45`, `B43`, `F50`)

> **Peringatan (`AGENTS.md` §2):** Desain halaman Admin & Owner masih menunggu revisi/konfirmasi dari Mitra. Selaraskan rincian tampilan Fase 3 dengan arahan Mitra sebelum dikunci sebagai tampilan final.

### 3.1 Tren Pesanan — Pilih Bulan lalu Tanggal (`D42`, `F45`)
- **Target:** `public/owner/dashboard.php:33-43, 94-183` dan `public/owner/api/dashboard.php:12-27, 96-105`
- **Masalah aktual:** Saat ini `#btn-start` dan `#btn-end` (`dashboard.php:34-42`) mengizinkan `openModal('start')` dengan `minDate: null` (`L153`) dan `openModal('end')` dengan `minDate: startDate` (`L156`), serta `api/dashboard.php:12-27` menerima `start_date` dan `end_date` bebas lintas bulan tanpa pembatasan.
- **Perubahan:**
  - **Frontend (`public/owner/dashboard.php`):** Sediakan pemilih **Bulan** (atau mode `Hari / Minggu / Bulan` + pemilih bulan) terlebih dahulu sebelum memilih tanggal di dalam bulan tersebut. Kunci batas `minDate` dan `maxDate` Flatpickr pada awal bulan terpilih hingga akhir bulan terpilih (atau `today` jika bulan berjalan) sehingga rentang tidak dapat melintasi dua bulan.
  - **Backend (`public/owner/api/dashboard.php`):** Tambahkan validasi untuk mode custom range agar `startDate` dan `endDate` berada pada bulan & tahun yang sama (`format('Y-m')` harus identik); kembalikan HTTP 422 dengan pesan jelas bila lintas bulan (atau sediakan parameter bulan eksplisit). Perbarui `docs/01-spesifikasi/api.md` jika parameter endpoint berubah.

### 3.2 Detail Pesanan — Whitespace Grid & Drawer Mobile (`B43`, `F50`)
- **Target:** `public/assets/css/app.css:1140-1143, 2054-2062`, `public/assets/js/app.js:687`, dan `public/owner/order-detail.php:6`
- **Masalah aktual:**
  1. Di `public/assets/css/app.css:1140-1143` (`@media (max-width: 480px)`), masih ada aturan lama `body[data-page="detail"] .nav { display: none; }`. Saat ini tertutup oleh `body[data-role="owner"] .nav` (`app.css:2556`, spesifisitas sama dan muncul lebih bawah), tetapi berisiko rapuh terhadap urutan CSS dan memutus halaman `data-page="detail"` non-owner.
  2. Di `public/assets/css/app.css:2054-2062` (`@media (min-width: 900px)`), `#order-detail` memakai `display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: start;`, sementara `app.js:687` merender semua `.dbox` secara datar (`summary + paymentProof + rejection + menu + menuNoticeSection + dispatch`). Kartu pendek seperti `Data pembayaran` (`receipt`, `app.js:637-641`) menyisakan ruang kosong besar di bawahnya ketika bersebelahan dengan kartu yang jauh lebih tinggi.
- **Perubahan:**
  - Hapus rule `body[data-page="detail"] .nav { display: none; }` dari `public/assets/css/app.css:1141-1143` (drawer mobile Owner dikendalikan penuh oleh `.nav` / `.owner-menu-toggle` di `L2556+`).
  - Tata ulang struktur `#order-detail` pada `app.js:687` dan `app.css:2054-2062` dengan mengelompokkan kartu ke dalam dua kolom vertikal (`flex-direction: column` per kolom pada `>= 900px`, atau pemetaan kolom kiri/kanan yang seimbang seperti ringkasan + daftar menu di satu kolom dan bukti transfer + data pembayaran + foto siap kirim di kolom lainnya), sehingga kartu pendek di bawah/samping kartu tinggi tidak menghasilkan whitespace besar, sementara pada layar `< 900px` tetap tersusun 1 kolom secara alami.

---

## Fase 4 — Penyelarasan Test, Verifikasi Akhir, Dokumentasi & Catatan Deploy

### 4.1 Uji Otomatis & Penanganan Test Drift
- **Uji target perbaikan (wajib lulus setelah Fase 1–2):**
  - `node scripts/admin/test-admin-order-detail.cjs`
  - `node scripts/pelanggan/test-customer-payment-errors.cjs`
- **Uji regresi yang sudah lulus (pastikan tetap lulus):**
  - `node scripts/admin/test-admin-completed-order-sort.cjs`
  - `node scripts/pelanggan/test-customer-status-progress.cjs`
  - `node scripts/pelanggan/test-customer-cart-quantity.cjs`
  - `node scripts/pelanggan/test-order-cancellation-ui.cjs`
- **Penanganan *pre-existing test-harness drift* (laporkan terpisah bila disesuaikan):**
  - `scripts/admin/test-quota-ui.cjs:11` (dan `scripts/admin/test-admin-dashboard.cjs:100`) gagal `context.api is not a function` karena mencari komentar `"// Token CSRF dari meta tag layout"` yang sudah tidak ada di `public/admin/assets/admin.js:40-65`.
  - `scripts/admin/test-holidays.cjs:105, 132` gagal karena tidak membaca argumen ke-5 `messageHtml` pada `confirmDialog` di `admin.js:285-291`.
  - *(Catatan `HANDOFF.md:24`: `test-customer-revisions-browser.cjs` tanpa flag `--auth` juga memiliki kegagalan pra-ada pada kasus `catalog 320px` di luar cakupan revisi ini.)*
- **Lint & kebersihan diff:**
  - `php -l` pada file PHP yang disentuh (`public/owner/dashboard.php`, `public/owner/api/dashboard.php`).
  - `node --check` pada `public/admin/assets/admin.js`, `public/pelanggan/assets/customer.js`, dan `public/assets/js/app.js`.
  - `git diff --check`.

### 4.2 Verifikasi Browser Desktop & Mobile
- Verifikasi di viewport desktop (`>= 1280px` / `900px`) dan mobile (`320px`, `390px`, `<= 480px`):
  - **Admin:** bukti bayar tampil via `api/proof.php?order=...`, tabel libur berformat `DD/MM/YY`, klik backdrop menutup `#holiday-dialog`, `#reject-order-dialog`, dan `#reschedule-order-dialog` tanpa menutup saat klik isi dialog, serta label UI memakai `Verifikasi`.
  - **Pelanggan:** saat `api/payment-methods.php` gagal, pesan error lokal + `#retry-payment` tampil dan `#proof-form` tetap dapat digunakan.
  - **Owner:** Dashboard bebas dari *race condition* dan teks `"Botol minuman"`, filter Tren Pesanan tidak mengizinkan rentang lintas bulan, drawer `.nav` pada detail pesanan `<= 480px` tetap bisa dibuka/ditutup, dan grid `#order-detail` desktop tidak menyisakan whitespace berlebih.

### 4.3 Pembaruan Dokumentasi (`AGENTS.md` §4)
- Perbarui `docs/01-spesifikasi/api.md` jika kontrak filter bulan/rentang di `public/owner/api/dashboard.php` ditambah validasi baru.
- Perbarui `docs/00-panduan/peta-kode.md` bila ada helper atau struktur baru.
- Tambahkan entri terbaru di bagian atas `docs/00-panduan/HANDOFF.md` setelah implementasi dan verifikasi selesai.
- Perbarui status item di `docs/02-revisi-tugas/list-revisi.md` dan spreadsheet eksternal **Kumpulan REVISI** (termasuk `B45`, `F23`, `F24`, `F26`) **hanya setelah** uji otomatis dan QA browser selesai.

### 4.4 Catatan Deploy & Operasional Azure (Di Luar Perubahan Kode)
- `compose.yaml:1-9` sudah mendefinisikan `web` dan `payment-expiration-worker`, tetapi belum mengatur `env_file:`, `environment:`, atau `restart:`. Saat deploy ke Azure:
  1. Pastikan container/service `payment-expiration-worker` (`php scripts/expire-unpaid-orders-worker.php`) berjalan aktif, dan lakukan inspeksi awal via `php scripts/expire-unpaid-orders.php --dry-run` sesuai `HANDOFF.md:85` sebelum aktivasi penuh.
  2. Pastikan variabel lingkungan platform Azure menyuplai kunci `DB_*` serta kunci `SMTP_*` (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM_EMAIL`, `SMTP_FROM_NAME`, referensi `.env.example:18-25`) agar `public/forgot-password.php` / `public/api/password-reset.php` / `app/mailer.php` (`password_reset_mail_configured()`) dapat mengirim OTP setelah PIC & kredensial SMTP disetujui tim (`AGENTS.md` §3).
