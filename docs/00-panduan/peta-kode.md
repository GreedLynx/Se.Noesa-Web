# Peta Kode

Setup database kosong memakai `php scripts/migrate.php --init`: `database/baseline.sql` membuat tabel inti tanpa DROP/seed, lalu runner menjalankan seluruh migrasi lewat ledger. Database yang sudah digunakan memakai runner tanpa `--init`. Pengujian terisolasi: `scripts/shared/test-database-bootstrap.php`; harness CSRF dan pembatalan juga memakai baseline sebelum migrasi. `database/schema.sql` adalah snapshot lama, bukan jalur setup baru. Ringkasan tindak lanjut QA: `docs/02-revisi-tugas/tindak-lanjut-qa-dots.md`.

Tombol `Tambah ke Keranjang` pada detail menu dirender dan diperbarui oleh `showProduct()` di `public/pelanggan/assets/customer.js`; tombol tersebut menambahkan item ke keranjang sebelum alur checkout.

Path foto produk dari `uploads/products/<nama-file>` divalidasi dan dibentuk oleh `productImagePath()` di `public/admin/assets/admin.js` (Admin) serta `productImage()` di `public/assets/js/app.js` (Owner). Nama file upload acak dan nama file dari data dummy sama-sama didukung.

Alasan penolakan pada daftar/detail Pelanggan berasal dari `public/pelanggan/api/orders.php` dan ditampilkan oleh `openHistoryDetail()` di `public/pelanggan/assets/customer.js`. Uji field dan pembatasan akses detail: `php scripts/pelanggan/test-customer-rejection-detail.php`.

Routing hosting dengan document root di root proyek memakai `.htaccess` dan fallback `index.php`. Router meneruskan beranda/folder ke `public/<folder>/index.php`, clean URL ke file `.php`, dan hanya melayani file yang hasil resolusinya berada di dalam `public/`. `.cpanel.yml` menyalin `.htaccess` root serta `public/.htaccess`. Aturan redirect clean URL di `.htaccess` dan `public/.htaccess` dibatasi pada `GET|HEAD` dan mengecualikan `admin/api/` langsung di pola rule agar tidak terpengaruh rewrite internal `/public/`. Uji terisolasi: `node scripts/shared/test-root-router.cjs` dan `node scripts/shared/test-htaccess-rules.cjs`.

Pemuatan konfigurasi `.env` berada di `config/config.php`: folder induk proyek diperiksa lebih dahulu (hosting), lalu root proyek sebagai fallback (lokal). Jika keduanya ada, file di folder induk dipakai. Uji terisolasi tanpa `.env`: `node scripts/shared/test-config-path.cjs`.

Gaya halaman Owner berada di `public/owner/assets/owner.css`, dimuat sesudah `public/assets/css/app.css` oleh `public/owner/partials/layout.php` hanya saat `$auth` bernilai false. Gaya autentikasi dan splash tetap di `app.css`; kalender bersama tetap di `public/assets/css/date-picker.css`.

## Validasi telepon dan pilihan tanggal Pelanggan

- Form pendaftaran: `public/register.php`. Validasi telepon sebelum INSERT dan penyimpanan nomor tanpa pemisah berada di `public/api/auth.php`; uji endpoint tanpa database: `php scripts/shared/test-registration-phone.php`.
- `wireCatalogDate()` di `public/pelanggan/assets/customer.js` memulihkan dan menyimpan tanggal Menu ke `sessionStorage` (`senoesa.catalogDeliveryDate`) sebelum pemuatan katalog. Minimum H+7 diberikan oleh `public/pelanggan/index.php`; perubahan tanggal checkout meneruskan event `input` ke tanggal katalog.
- Uji persistensi tanggal, batas H+7, nilai rusak, dan penyimpanan browser diblokir: `node scripts/pelanggan/test-customer-date-persistence.cjs`.

## Konfirmasi penerimaan pesanan

- Alur Pelanggan: `public/pelanggan/riwayat.php`, `public/pelanggan/assets/customer.js` (`openHistoryDetail()`), dan `public/pelanggan/api/orders.php` (`confirm_received`, `can_confirm_received`).
- Daftar dan detail Admin/Owner: `public/admin/api/orders.php` (dipakai pula oleh `public/owner/api/orders.php`), `public/admin/assets/admin.js`, `public/assets/js/app.js`. Agregat selesai ada di API `dashboard.php` masing-masing role.
- Kuota dan VIEW: `app/daily-quota.php`, `database/migrations/029_order_receipt_confirmation.sql`. Uji PostgreSQL terisolasi: `scripts/shared/test-order-cancellation.php --receipt-only`. Uji browser dengan API tiruan: `scripts/pelanggan/test-customer-revisions-browser.cjs <edge> --receipt` dan `scripts/owner/test-owner-revisions.cjs <edge>`.

## Ikon komponen dan website uji

- Sumber 46 SVG transparan dan stylesheet CSS mask: `public/assets/component/*.svg`, `public/assets/component/icons.css`. Kelas `ui-icon icon-<nama>` memakai warna `currentColor`.
- Layout Pelanggan, Admin, dan Owner memuat stylesheet tersebut. Navigasi dan dialog ada di masing-masing `partials/layout.php`; pemilih tanggal bersama ada di `public/assets/js/date-picker.js`.
- Dialog produk dan pesanan offline Admin pada `public/admin/assets/admin.js` menutup saat backdrop ditekan; klik di isi dialog tidak menutupnya.
- `confirmDialog()` (`#app-confirm-dialog`) pada `public/admin/assets/admin.js` menangani penutupan via `Escape`/`cancel` (dengan guard `close` agar event tertunda tidak membatalkan dialog baru) serta dipakai oleh konfirmasi mutasi Admin termasuk `reject`, `offer_reschedule`, `#holiday-form`, `#product-form`, dan seluruh aksi di `public/admin/assets/late-payments.js` (`verify` `terverifikasi`/`tidak_valid`, `#late-record-form`, `#late-follow-form`); label kapasitas form Pesanan Offline (`#offline-menu-capacity` di `public/admin/orders.php`) menampilkan `Sisa kuota dapur: <N> porsi`. Regresi UI & Edge headless Admin berada di `scripts/admin/test-admin-revisions.cjs`.
- Kontrol keranjang/status Pelanggan ada di `public/pelanggan/assets/customer.js`; ringkasan kapasitas dan status Admin ada di `public/admin/dashboard.php`, `orders.php`, dan `assets/admin.js`; filter/status Owner (*read-only*, termasuk tab `Dibatalkan`, penanganan `[Dine-in]`, tawaran jadwal, pembatalan, dan penghapusan checklist mati) ada di `public/owner/dashboard.php`, `orders.php`, `order-detail.php`, `products.php`, `public/assets/js/app.js`, dan `public/owner/assets/owner.css`, dengan regresi VM & Edge headless di `scripts/owner/test-owner-revisions.cjs`.
- Halaman uji statis di `public/assets/component/preview.html`; katalog, preview, dan laporan uji ada di `docs/04-implementasi/`.

## Identitas, checkout, dan background Pelanggan

- Pemilih jam pengiriman WIB berada di `public/pelanggan/partials/layout.php` pada form `#checkout-form`. `submitOrder()` di `public/pelanggan/assets/customer.js` mengirim `waktu_kirim` melalui `FormData`, sedangkan kartu/detail riwayat menampilkan jam dari `tgl_kirim` melalui `dateLabel(..., true)`. Uji browser form dan riwayat ada di `scripts/pelanggan/test-customer-revisions-browser.cjs` dengan opsi `--delivery-time`.
- `public/login.php` dan `public/register.php` memakai gambar `.auth-logo` dari
  `public/assets/img/logo-icon.png`; aturan mobile penuh rata tanpa bingkai luar
  pada `< 760px` (`@media (max-width: 759px)` untuk `body[data-page="login"]` dan
  `body[data-page="register"]`, `.auth-logo` `height: 168px; width: auto; top: auto;`
  dengan `bottom: 24px` pada `login` dan `bottom: 12px` pada `register`),
  penyesuaian `< 360px`/layar pendek `max-height: 560px` (`112px`/`92px`), serta
  layout desktop dua kolom `>= 760px` dengan logo tengah hero berada di
  `public/assets/css/app.css`. Referensi ada di `public/assets/img/desain/`.
- Pattern animasi login/register memakai `.drift` dengan tile 402 x 260 px;
  `@keyframes drift` menggeser lapisan dengan `transform` sejauh satu tile.
- `public/owner/partials/layout.php` menyimpan flag autentikasi untuk memilih prefix
  aset `assets/` pada halaman auth public root, `../assets/` pada halaman Owner.
- `public/pelanggan/index.php` menempatkan `.catalog-policy--catalog` (`Info pemesanan`, termasuk butir `Pemesanan minimal H-7`) langsung di atas `.date-panel--delivery`, sedangkan `public/pelanggan/partials/layout.php` menempatkan `.catalog-policy` (dengan butir `Pemesanan minimal H-7`) di `#checkout-dialog` sebelum `#checkout-date`. Aturan lebar penuh dan jaraknya berada di `public/pelanggan/assets/customer.css`. Teks merek UI Pelanggan/shared splash memakai `se.noesa`.
- `public/pelanggan/assets/customer.css` menempatkan pola 6% pada
  `.customer-main::after`, di atas latar mobile dan di bawah `.customer-content`.
  Aset public `public/assets/img/Pattern_Se.Noesa_Background.png` disalin dari
  `foto/Pattern_Se.Noesa_Background.png`; dekorasi tidak menerima pointer events.
- `scripts/pelanggan/test-customer-revisions-browser.cjs` memeriksa login/register responsif
  (termasuk mode `--auth` untuk `320, 390, 430, 431, 759, 760, 1280` x `900`,
  `390x480`, dan `844x390`, serta ukuran dan kesejajaran `.auth-logo` mobile),
  identitas, urutan info, background, dan alur pelanggan dengan API fixture.

Splash awal `public/index.php` memakai `public/assets/img/logo-icon.png`; ukuran responsif dan animasi `.logo-pop` berada di `public/assets/css/app.css`.

Toast keberhasilan form login, registrasi, dan lupa sandi memakai `#toast` dari `public/owner/partials/layout.php`, dipicu oleh `toast()` di `public/assets/js/app.js`, dan ditata oleh aturan autentikasi di `public/assets/css/app.css` agar tetap muncul pada halaman yang tidak memuat CSS Owner.

Logo sidebar Pelanggan memakai `public/assets/img/logo-icon.png`, salinan `foto/Icon_Logo.png`, melalui layout bersama dan tautan ke katalog.

Teks merek pada sidebar Admin dan Owner memakai font Belleza dari Google Fonts. Tautan font berada di `public/admin/partials/layout.php` dan `public/owner/partials/layout.php`; aturan teksnya berada di `public/admin/assets/admin.css` dan `public/owner/assets/owner.css`.

Header sticky semua halaman Pelanggan berada pada `.customer-top` di `public/pelanggan/assets/customer.css`, dengan override mobile di `catalog-mobile.css`. Tombol `.catalog-search-shortcut` di `public/pelanggan/index.php` diamati oleh `IntersectionObserver` dalam `catalogPage()` (`customer.js`); tombol menggulir dan memfokuskan input pencarian asli. Animasi sidebar memakai transform/opacity dan visibility tertunda pada `catalog-mobile.css`; animasi pembukaan kalender semua role ada di `public/assets/css/date-picker.css`. Keduanya menghormati reduced motion.

Sidebar Pelanggan berada di `public/pelanggan/partials/layout.php`, dengan tombol Keluar di bagian bawah. `customer.js` mengatur hamburger, Escape, fokus keyboard, dan latar penutup. Gaya mobile berada di `assets/catalog-mobile.css` dan gaya tombol Keluar di `assets/customer.css`.

Panel tanggal katalog Pelanggan ada di `public/pelanggan/index.php`; `assets/customer.js` hanya menampilkan pesan libur atau kuota bermasalah. Gaya panel ada di `assets/customer.css` dan kalender bersama di `public/assets/css/date-picker.css`.
Filter kategori katalog (Semua, Makanan, Minuman, Snack) berada di `public/pelanggan/index.php`; lebar pill, grid, dan kartu produk mobile diatur oleh `assets/catalog-mobile.css`.

Katalog menampilkan semua produk termasuk yang kuotanya nol lewat `public/pelanggan/api/catalog.php`. Kartu, detail menu, penanda stok habis, dan dialog Keluar dirender oleh `public/pelanggan/assets/customer.js`; CSS desktop di `assets/customer.css` dan mobile di `assets/catalog-mobile.css`.
Label `Stok habis` menjadi anak langsung `.menu-card` agar berada di pojok kanan atas kartu pada kedua ukuran layar; gaya pita abu berada di `assets/customer.css`.
Uji jarak kartu, label stok habis, tombol nonaktif, dan overflow pada beberapa lebar browser ada di `scripts/pelanggan/test-catalog-card-layout.cjs`.

## Jumlah porsi katalog dan keranjang Pelanggan

- `public/pelanggan/assets/customer.js` mengelola indikator sisa porsi, perubahan satu porsi, penghapusan menu, dan jumlah pada payload checkout. `showRemainingStock(product, remaining)` mengatur angka sisa hanya di bawah 50% kuota efektif; wrapper `#detail-stock` diperbarui saat jumlah berubah dan aturan hidden berada di `customer.css`.
- `scripts/pelanggan/test-customer-cart-quantity.cjs` menguji ambang sisa porsi, batas jumlah, total, penghapusan, dan payload checkout.
- `scripts/admin/test-quota-ui.cjs` juga memeriksa angka sisa kartu pada batas 50% dan kuota efektif berbeda.

## Error pembayaran Pelanggan

- Tenggat unggah pertama dan izin ganti bukti berada di `public/pelanggan/api/orders.php`; timer riwayat di `public/pelanggan/assets/customer.js`. `app/order-expiration.php` hanya membatalkan pesanan tanpa bukti. Uji batas waktu dan ganti bukti ada di `scripts/shared/test-order-cancellation.php`.

- Bar status pada pop up detail riwayat dirender oleh `statusProgress()` di `public/pelanggan/assets/customer.js`. Tahap terakhir yang disorot adalah **Pembayaran** untuk `menunggu_pembayaran`, **Verifikasi** untuk `menunggu_validasi`, dan **Diproses** setelah Admin memvalidasi. Regresi ada di `scripts/pelanggan/test-customer-status-progress.cjs` dan fixture browser `scripts/pelanggan/test-customer-revisions-browser.cjs`.

- `public/pelanggan/assets/customer.js`: `api()` meneruskan status HTTP dan hasil respons tidak valid; `openHistoryDetail(id)` menangani kegagalan detail/metode/QRIS, aksi muat ulang, dan submit bukti. Pesan tampil lokal dalam dialog pembayaran, tidak masuk halaman Notifikasi. POST yang berhasil dipisahkan dari refresh yang gagal; hasil belum pasti harus diperiksa melalui muat ulang tanpa auto-retry upload.
- `public/pelanggan/assets/customer.css`: `.payment-load-error` memberi ruang untuk tombol tutup dialog.
- `scripts/pelanggan/test-customer-payment-errors.cjs`: regresi pemuatan detail/metode/QRIS, validasi/konflik/sesi/server/jaringan/respons upload, submit ganda, dan upload sukses dengan refresh gagal.
- Batas ukuran bukti: validasi browser dan HTTP 413 di `public/pelanggan/assets/customer.js`; validasi file/HTTP 422 serta multipart terpotong di `public/pelanggan/api/orders.php`, menggunakan `proof_upload_extension()` yang tetap menjaga pemanggil penyimpanan lain. Uji endpoint mock: `php scripts/pelanggan/test-customer-proof-validation.php`; regresi browser VM juga mencakup ukuran di atas/tepat 2 MB dan pemilihan ulang file.
- `scripts/pelanggan/test-order-cancellation-ui.cjs`: izin upload/pembatalan, tenggat, dan detail foto/tawaran jadwal tetap diuji.

## Navigasi kembali Admin

| Kebutuhan                                                                  | File                                                             |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| URL asal semua tautan detail Dashboard/daftar dan redirect pesanan offline | `public/admin/assets/admin.js`, `orderDetailUrl()`               |
| Simpan/pulihkan tab, tinjauan, pencarian, dan tanggal pada URL daftar      | `public/admin/assets/admin.js`, `ordersPage()`, `syncOrderUrl()` |
| Validasi tujuan kembali dan href tanpa JavaScript                          | `public/admin/order-detail.php`                                  |
| Klik kembali biasa memakai replace; klik tab baru tetap native             | `public/admin/assets/admin.js`, `bindOrderBack()`                |
| Uji konteks asal, debounce, click modifiers, dan validator PHP tanpa DB    | `scripts/admin/test-admin-back-navigation.cjs`                         |

Rencana dan progress: `docs/02-revisi-tugas/rencana-navigasi-kembali-admin.md`.

## Kalender libur operasional

| Kebutuhan                                                               | File                                                                                                                                                                                   |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UI Admin tambah/edit/hapus rentang libur inklusif                       | `public/admin/schedules.php`, `public/admin/assets/admin.js`                                                                                                                           |
| CRUD tanggal libur role Admin                                           | `public/admin/api/holidays.php`                                                                                                                                                        |
| Pratinjau pesanan aktif terdampak pada konfirmasi rentang libur         | `public/admin/api/holidays.php`, `public/admin/assets/admin.js`                                                                                                                        |
| Uji form tambah/edit dan validasi API libur tanpa database aplikasi     | `scripts/admin/test-holidays.cjs`                                                                                                                                                            |
| Overlay kuota efektif semua produk menjadi 0                            | `app/daily-quota.php`, `database/migrations/019_operational_holidays.sql`                                                                                                              |
| Peringatan tanggal libur dan blokir checkout pelanggan                  | `public/pelanggan/api/catalog.php`, `public/pelanggan/api/orders.php`, `public/pelanggan/assets/customer.js`                                                                           |
| Rekap porsi per menu pada tanggal pilihan, dengan tautan detail pesanan | `database/migrations/020_daily_production_report.sql`, `public/admin/dashboard.php`, `public/admin/api/dashboard.php`, `public/admin/assets/admin.js`, `public/admin/assets/admin.css` |
| Uji Dashboard saat rekap hilang/kosong/berisi/tidak valid dan error API | `scripts/admin/test-admin-dashboard.cjs`                                                                                                                                                     |

Operasional selalu buka secara default. Kuota tersimpan tidak diubah saat
rentang libur dibuat. Pesanan lama tidak berubah otomatis; Admin menangani
pesanan terdampak satu per satu lewat tawaran jadwal pengganti di bawah.
`jadwal_po` dipertahankan sebagai referensi pesanan; UI Jadwal tidak lagi
mengelola periode PO.

## Tawaran jadwal pengganti

| Kebutuhan | File |
|---|---|
| Migrasi tabel tawaran satu baris per pesanan | `database/migrations/022_order_reschedule_offer.sql`, `database/schema.sql` |
| Admin membuat/memperbarui tawaran dan menampilkan statusnya | `public/admin/api/orders.php`, `public/admin/order-detail.php`, `public/admin/assets/admin.js`, `public/admin/assets/admin.css` |
| Owner membaca badge `reschedule_pending` & detail tawaran (*read-only*) | `public/owner/orders.php`, `public/owner/order-detail.php`, `public/assets/js/app.js`, `public/owner/assets/owner.css` |
| Pelanggan menerima/menolak tawaran dan melihat riwayatnya | `public/pelanggan/api/orders.php`, `public/pelanggan/assets/customer.js` |
| Arahan ringkas saat tawaran aktif dan kontak Admin/refund setelah ditolak | `public/pelanggan/assets/customer.js`, `public/pelanggan/assets/customer.css`, `public/pelanggan/partials/layout.php` |
| Validasi kuota tujuan saat tawaran diterima | `app/daily-quota.php`, `public/pelanggan/api/orders.php` |
| Tutup tawaran unpaid saat tenggat pembayaran | `app/order-expiration.php`, `scripts/expire-unpaid-orders.php` |

## Notifikasi otomatis tanggal libur

| Kebutuhan | File |
|---|---|
| Tabel status/respons notifikasi libur | `database/migrations/030_operational_holiday_order_notifications.sql`, `database/schema.sql` |
| Buat notifikasi saat rentang libur disimpan dan tarik notifikasi yang tak lagi berlaku | `public/admin/api/holidays.php`, `app/holiday-notifications.php` |
| Admin melihat seluruh riwayat, status, dan notifikasi terbaru | `public/admin/notifications.php`, `public/admin/api/holiday-notifications.php`, `public/admin/assets/notifications.js` |
| Respons pelanggan: pindah tanggal langsung atau buka WhatsApp untuk refund | `public/pelanggan/api/holiday-notifications.php`, `public/pelanggan/notifikasi.php`, `public/pelanggan/assets/holiday-notifications.js` |
| Badge unread notifikasi libur | `app/holiday-notifications.php`, `public/pelanggan/partials/layout.php` |
| Tutup otomatis setelah 24 jam, job scheduler | `app/holiday-notifications.php`, `scripts/expire-unpaid-orders.php`, `scripts/expire-unpaid-orders-worker.php` |
| Riwayat pindah tanggal terlihat Admin | `public/admin/api/orders.php`, `public/admin/assets/admin.js` |

Notifikasi libur hanya dikirim in-app ke pesanan online. Pesanan offline perlu
kontak manual. Pindah tanggal memvalidasi ulang kuota dalam transaksi; permintaan
refund membatalkan pesanan dan meneruskan pelanggan ke WhatsApp Admin. Tenggat
pembayaran satu jam tetap berlaku lebih dulu untuk pesanan unpaid tanpa bukti.

## Pencarian pembayaran terlambat

| Kebutuhan                                                                 | File                                                                                                                    |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Cari pesanan batal yang belum dicatat, sebelum batas 100 hasil            | `public/admin/late-payments.php`, `public/admin/assets/late-payments.js`, `public/admin/api/late-payments.php`          |
| Cari rekonsiliasi tercatat dan calon pesanan belum dicatat di tab Pesanan | `public/admin/orders.php`, `public/admin/assets/admin.js`, `public/admin/api/late-payments.php`, `app/late-payment.php` |
| Uji parameter pencarian, query, dan pemuatan pilihan                      | `scripts/admin/test-admin-late-payment-search.cjs`                                                                            |

## Pembatalan pesanan dan kedaluwarsa pembayaran

| Kebutuhan | File |
|---|---|
| Admin mencatat pesanan offline langsung berstatus diproses dan memakai kuota tanggal kirim | `public/admin/orders.php`, `public/admin/assets/admin.js`, `public/admin/api/orders.php`, `app/offline-orders.php`, `database/migrations/019_offline_orders.sql` |
| Alasan penolakan Admin tersimpan dan terlihat pada detail pelanggan/Admin | `public/admin/api/orders.php`, `public/admin/assets/admin.js`, `public/pelanggan/api/orders.php`, `public/pelanggan/assets/customer.js`, `database/migrations/020_order_rejection_reason.sql` |
| Cancel milik sendiri sampai H-2, upload sebelum satu jam, izin/waktu detail | `public/pelanggan/api/orders.php` |
| Tampilan pembatalan lama (tombol merah/kartu syarat/pesan H-2), izin server dan refund | `public/pelanggan/assets/customer.js` |
| Keterangan pembatalan manual, otomatis, dan riwayat lama di detail Pelanggan | `public/pelanggan/api/orders.php`, `public/pelanggan/assets/customer.js`, `scripts/pelanggan/test-order-cancellation-ui.cjs` |
| Inventaris/dry-run dan job CLI kedaluwarsa, tanpa route publik | `scripts/expire-unpaid-orders.php` |
| UPDATE kedaluwarsa bersama untuk job; tidak dipanggil GET katalog/riwayat | `app/order-expiration.php` |
| Galeri foto kiriman (kandidat dari perubahan masuk) dan backfill foto lama | `database/migrations/016_multiple_dispatch_photos.sql`, API/detail Admin dan pelanggan |
| Default semua produk 50 porsi saat migrasi dan default produk baru | `database/migrations/017_default_quota_50.sql`, `public/admin/api/products.php` |
| Constraint dibatalkan dan VIEW pelepas kuota | `database/migrations/016_order_cancellation.sql`, `database/schema.sql` |
| Kuota checkout/katalog setara VIEW | `app/daily-quota.php` |
| Sumber/status asal pembatalan, waktu/ID peninjau, dan VIEW notifikasi | `database/migrations/021_cancellation_admin_review.sql` |
| Normalisasi metadata pembatalan dan tanggal ISO WIB lintas API | `app/order-cancellation.php`, `cancellation_metadata()` |
| Tinjauan Admin atomik/idempotent, filter belum/sudah ditinjau | `public/admin/api/orders.php`, action `review_cancellation` |
| Pemberitahuan belum ditinjau seluruh umur dan maksimal dua tautan prioritas di bawah rekap produksi | `public/admin/api/dashboard.php`, `public/admin/dashboard.php`, `public/admin/assets/admin.js` |
| Tab/count Dibatalkan, ringkasan detail terstruktur, bukti/foto read-only, tombol Sudah ditinjau | `public/admin/orders.php`, `public/admin/order-detail.php`, `public/admin/assets/admin.js`, `public/admin/assets/admin.css` |
| Hierarki antrean Dashboard, alasan prioritas, dan penjelasan tinjauan/refund | `public/admin/dashboard.php`, `public/admin/assets/admin.js`, `public/admin/assets/admin.css` |
| Panel **Pesanan menunggu verifikasi** menampilkan dua pesanan tertua | `public/admin/api/dashboard.php` (`priority`), `public/admin/dashboard.php` (`priority-panel`), `scripts/admin/test-admin-dashboard.cjs` |
| Filter/count batal Admin/Owner, foto kiriman bersyarat status | `public/admin/api/orders.php`, `public/owner/api/orders.php` |
| Tab/count `Dibatalkan`, ringkasan daftar & kartu pembatalan Owner (*read-only*) | `public/owner/orders.php`, `public/owner/order-detail.php`, `public/assets/js/app.js`, `public/owner/assets/owner.css` |
| Uji revisi Owner VM & Edge headless (`orders`, `order-detail`, `login`/`splash`) | `scripts/owner/test-owner-revisions.cjs` |
| Uji PostgreSQL terisolasi, migrasi, endpoint, batas waktu dan balapan | `scripts/shared/test-order-cancellation.php`, `scripts/shared/test-daily-quota.php` |
| Uji metadata/tinjauan pertama, notifikasi, balapan tinjauan dan fixture job | `scripts/shared/test-order-cancellation.php`, `scripts/shared/test-payment-deadline.php` |
| Uji tab/count/filter tinjauan dan tautan daftar Admin desktop/mobile | `scripts/admin/test-admin-cancellation-list.cjs` |
| Uji izin tombol/form dan pesan refund pelanggan | `scripts/pelanggan/test-order-cancellation-ui.cjs` |
| Aturan dan urutan aktivasi job setiap menit | `docs/01-spesifikasi/aturan-bisnis.md`, `README.md` |

Manual menerima menunggu_pembayaran/menunggu_validasi/diproses sampai akhir H-2
WIB; refund penuh ditangani Admin di luar aplikasi. Kontak WhatsApp menyusul.
Job hanya membatalkan unpaid tanpa bukti sejak satu jam created_at; inventaris
dan dry-run wajib sebelum aktivasi pesanan lama. Migrasi tinjauan 021 diterapkan
terpisah; job kedaluwarsa tetap belum diaktifkan.

Tinjauan pembatalan berlaku untuk seluruh Admin. Waktu/peninjau pertama disimpan
tanpa mengganti waktu pembatalan; menandai sudah ditinjau bukan konfirmasi refund.
Pemberitahuan bertahan sampai ditinjau tanpa batas tujuh hari, termasuk data lama
yang sumber/status sebelumnya belum tercatat. GET hanya membaca data.

## Foto bukti pesanan Admin

- `public/admin/api/orders.php`: upload foto kiriman dan transisi status selesai.
- `public/admin/assets/admin.js`, fungsi `orderDetail()`: foto terlihat saat
  diproses maupun selesai; upload hanya saat diproses.
- `scripts/admin/test-quota-ui.cjs`: uji rendering foto dan pembatasan form upload.

## Pemilih tanggal bersama

| Kebutuhan                                                                                                                    | File                                                                                                                                                                      |
| ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kalender dialog, status/titik warna tanggal, pencarian tanggal tersedia terdekat, navigasi keyboard, dan batas tanggal input | `public/assets/js/date-picker.js`                                                                                                                                         |
| Tampilan kartu pengiriman, kalender sage, titik status, dan legend                                                           | `public/assets/css/date-picker.css`                                                                                                                                       |
| Grid desktop Owner dan kartu ringkasan kuota tiga metrik pada halaman Produk dan Pesanan                                       | `public/owner/partials/layout.php`, `public/owner/orders.php`, `public/assets/js/app.js`, `public/owner/assets/owner.css`                                                  |
| Kartu tanggal pengiriman pelanggan                                                                                           | `public/pelanggan/index.php`                                                                                                                                              |
| Pemuatan aset bersama dan filter tanggal Admin/Owner                                                                         | `public/pelanggan/partials/layout.php`, `public/admin/partials/layout.php`, `public/owner/partials/layout.php`                                                            |
| Sinkronisasi tanggal katalog saat checkout berubah                                                                           | `public/pelanggan/assets/customer.js`                                                                                                                                     |
| Uji status kapasitas dan kalender browser dengan API fixture                                                                 | `scripts/shared/test-calendar-status.php`, `scripts/shared/test-calendar-availability-ui.cjs`, `scripts/shared/test-date-picker.cjs`                                                           |
| Minimum pesanan 4 porsi, validasi produk Admin, dan migrasi database                                                         | `app/daily-quota.php`, `public/pelanggan/assets/customer.js`, `public/admin/products.php`, `public/admin/api/products.php`, `database/migrations/027_minimum_order_4.sql` |

`app/daily-quota.php` adalah sumber kapasitas dapur bersama: floor 80% total
kuota efektif produk pada tanggal. Kapasitas/sisa ini dipakai checkout, laporan
Admin/Owner, pesanan offline, katalog, dan status tanggal.

Kalender memperbarui input tanggal yang sudah ada dan memicu event `input`/`change`.
Browser tanpa dukungan dialog atau JavaScript tetap memakai input tanggal bawaan.
Perubahan ini terbatas pada pemilih tanggal katalog dan filter kuota, bukan editor
jadwal/kuota maupun form checkout. Kalender bawaan checkout tetap dipertahankan.

Panel tanggal memenuhi seluruh kolom grid halaman Owner. Uji browser memuat
markup panel dari layout Owner beserta pembungkus `.app` pada halaman Produk dan
Pesanan agar benturan grid desktop ikut diuji.

## Revisi kuota stateless

| Kebutuhan                                                                                                                                                                              | File                                                                                             |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Checkout, alamat, bukti bayar, riwayat pelanggan                                                                                                                                       | `public/pelanggan/api/orders.php`                                                                |
| Katalog pelanggan                                                                                                                                                                      | `public/pelanggan/api/catalog.php`                                                               |
| Penyimpanan, daftar produk admin, dan batas kuota default non-override                                                                                                                 | `public/admin/api/products.php`                                                                  |
| Penolakan dan validasi pembayaran                                                                                                                                                      | `public/admin/api/orders.php`                                                                    |
| Save/reset/delete override tanggal dan rentang inklusif dengan cek atomik kuota terpakai                                                                                               | `public/admin/api/kuota-harian.php`                                                              |
| Form default produk, override rentang, dan tampilan `#product-error` termasuk `[data-delete-kuota]`                                                                                    | `public/admin/products.php`, `public/admin/assets/admin.js`                                      |
| Koneksi PDO, prepared statement, session, role                                                                                                                                         | `app/bootstrap.php`                                                                              |
| Sembunyikan argumen fungsi dari stack trace                                                                                                                                            | `app/bootstrap.php`, `zend.exception_ignore_args`                                                |
| Pelaksana migrasi dengan pencatatan versi                                                                                                                                              | `scripts/migrate.php`                                                                            |
| Autentikasi bersama dan validasi field registrasi                                                                                                                                      | `public/api/auth.php`                                                                            |
| Token dan OTP reset password                                                                                                                                                           | `database/migrations/012_password_resets.sql`, `database/migrations/013_password_reset_otps.sql` |
| Constraint numerik dan urutan tanggal                                                                                                                                                  | `database/migrations/014_numeric_check_constraints.sql`                                          |
| Laporan dashboard Owner dengan alias respons kompatibel                                                                                                                                | `public/owner/api/dashboard.php`                                                                 |
| Kolom kuota harian master, sudah ada dalam working tree                                                                                                                                | `database/migrations/009_produk_kuota_harian.sql`                                                |
| Indeks agregasi baru                                                                                                                                                                   | `database/migrations/010_stateless_quota_indexes.sql`                                            |
| Snapshot kuota, validasi produk/dapur, lock kanonik, dan guard kuota terpakai (`daily_quota_product_usage_by_date`, `daily_quota_find_usage_conflict`, `daily_quota_conflict_payload`) | `app/daily-quota.php`                                                                            |
| Pemilih tanggal kirim katalog                                                                                                                                                          | `public/pelanggan/index.php`, `public/pelanggan/assets/customer.js`                              |
| Kapasitas dan produk kritis admin                                                                                                                                                      | `public/admin/api/dashboard.php`                                                                 |
| Produk owner, baca kuota tanpa aksi tulis                                                                                                                                              | `public/owner/api/products.php`                                                                  |
| Pengujian PostgreSQL dengan tabel sementara                                                                                                                                            | `scripts/shared/test-daily-quota.php`                                                                   |
| Uji endpoint default/rentang/hapus Admin, role-check, dan fixture batas 40 porsi dengan tabel TEMP                                                                                     | `scripts/admin/test-quota-api.php`                                                                     |
| VIEW ringkasan per tanggal                                                                                                                                                             | `database/migrations/011_daily_quota_report.sql`                                                 |
| Default dari override terbaru, CHECK default, dan VIEW efektif                                                                                                                         | `database/migrations/015_default_product_quota.sql`                                              |
| Uji filter tanggal dan keranjang JavaScript                                                                                                                                            | `scripts/admin/test-quota-ui.cjs`                                                                      |
| Filter tanggal Admin dan Owner                                                                                                                                                         | `public/admin/partials/layout.php`, `public/owner/partials/layout.php`                           |

Kuota mengikuti tanggal kirim Asia/Jakarta. Kuota efektif memakai override
`kuota_harian.kuota` bila ada, selain itu default `produk.kuota_harian`. Override 0
menonaktifkan produk. Save rentang menimpa overlap; reset kembali ke default.
Helper bersama menjaga kesesuaian checkout, katalog, daftar produk admin, dan
ringkasan kapasitas admin. Penolakan memulihkan ketersediaan melalui agregasi status.

## Notifikasi perubahan menu lama

Alur notifikasi perubahan menu sudah dihapus. Migrasi 031 menghapus tabel dan
data lamanya; notifikasi tanggal libur adalah satu-satunya alur yang aktif.
