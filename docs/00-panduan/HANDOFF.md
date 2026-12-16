# Handoff Se.Noesa-Web

## Commit dokumentasi kode per bagian (16 Desember 2026)

- Pengguna meminta perubahan komentar di-commit per bagian pada branch `fix/ringkasan-kuota-owner`: backend/konfigurasi, API PHP, JavaScript, CSS, deployment, dan handoff.
- Seluruh perubahan pada tugas ini hanya komentar serta dokumentasi; tidak mengubah perilaku aplikasi. `git diff --check` lulus. Tidak menjalankan tes runtime atau melakukan push.
- Catatan belum commit pada entri audit sebelumnya menggambarkan kondisi sebelum permintaan commit ini. Masalah HTTP 403 hosting tetap memerlukan pemeriksaan log Zenhosta.

## Pemeriksaan komentar di luar perubahan gambar (16 Desember 2026)

- Pemeriksaan dibagi ke tiga subagent: 11 file PHP `app/` dan `config/`, inventaris 65 file PHP `public/` dengan pembacaan rinci pada API terkait, serta 17 file JS/CSS produksi selain dua JS utama yang diperiksa agent utama.
- Komentar ditambahkan pada alur konfigurasi, validasi isi gambar, transaksi, penguncian kuota/notifikasi, autentikasi, reset sandi, upload, kalender, rekonsiliasi, navigasi kembali, dan peran beberapa stylesheet. Router root serta worker kedaluwarsa mendapat penjelasan tambahan.
- Sebagian besar fungsi utama sudah memiliki komentar tujuan. Template deklaratif dan aturan CSS sederhana tidak diberi komentar per baris. Pemeriksaan ini tidak menjamin setiap blok di seluruh repositori sudah terdokumentasi; vendor, SQL, dan skrip pengujian tidak diaudit.
- Perubahan hanya komentar dan handoff, tanpa perubahan perilaku. Diff ditinjau dan `git diff --check` lulus; tes runtime tidak dijalankan dan belum dibuat commit.

## Dokumentasi path gambar produk dan deploy cPanel (16 Desember 2026)

- Komentar ditambahkan pada helper gambar di `public/admin/assets/admin.js` dan `public/assets/js/app.js`: path upload `uploads/products/` diterima hanya untuk nama file dengan karakter dan ekstensi yang diizinkan; path lama dibatasi menjadi nama file agar pemisah direktori tidak ikut menjadi traversal.
- `.cpanel.yml` menjelaskan bahwa gambar produk contoh disalin ke folder upload publik dan `cp -n` dipakai agar file di hosting tidak ditimpa. Perilaku ini mencakup file dummy yang tersedia di repositori.
- Tidak ada perubahan perilaku aplikasi. Pemeriksaan tes tidak dijalankan; perubahan dokumentasi kode ditinjau lewat diff.

## Perbaikan path foto produk dari data dummy (16 Desember 2026)

- Produk dummy menyimpan path seperti `uploads/products/boba.png`, sedangkan helper gambar Admin dan Owner sebelumnya hanya menerima nama file acak heksadesimal. Path bernama ditolak lalu sanitasi menghapus `/`; helper kini menerima nama file aman pada `uploads/products/`.
- Screenshot terbaru menunjukkan browser meminta URL yang sudah benar (`/uploads/products/ayam-sambel-ijo.png`) tetapi mendapat GET 404. `.cpanel.yml` sebelumnya tidak menyalin aset di `public/uploads/products/`; deployment kini menyalin enam gambar dummy dengan `cp -n` agar tidak menimpa file yang sudah ada.
- Respons POST yang diberikan pengguna adalah halaman HTML generik LiteSpeed `403 Forbidden` (“Access to this resource on the server is denied!”), bukan JSON aplikasi. Ini memastikan penolakan berasal dari lapisan webserver/hosting; aturan spesifik (mis. ModSecurity/WAF, kebijakan direktori, atau batas request) masih perlu dikonfirmasi dari log Zenhosta. `.htaccess` proyek tidak memiliki larangan POST khusus untuk endpoint tersebut. Minta Zenhosta memeriksa log pada waktu request dan memberi rule ID; jangan menonaktifkan WAF global. Belum dites atau di-commit.
- Pengguna mengirim header `PHPSESSID` dalam detail Network; sarankan logout Admin untuk membatalkan sesi yang terekspos. Belum menjalankan tes atau commit.

## Metode POST eksplisit pada form autentikasi (16 Desember 2026)

- Form login dan registrasi di `public/login.php` dan `public/register.php` kini menetapkan `method="post"`. Jika JavaScript belum memasang handler, browser tidak lagi menaruh nilai field sensitif ke URL melalui GET.
- Handler JavaScript yang ada tetap menangani submit normal dan mengirim permintaan POST seperti sebelumnya. Fallback autentikasi tanpa JavaScript belum menjadi alur halaman penuh.
- Perubahan belum di-commit dan tidak menjalankan tes; tinjauan diff memastikan kedua form memiliki atribut tersebut.

## Perbaikan HTTP 302 pada endpoint API Admin (16 Desember 2026)

- **Akar masalah:** Pada deployment dengan `DocumentRoot` di root proyek, `.htaccess` root me-rewrite `/admin/api/*.php` ke `public/admin/api/*.php` sehingga `%{REQUEST_URI}` berubah menjadi `/public/admin/api/...`. Pengecualian lama `RewriteCond %{REQUEST_URI} !^/admin/api/ [NC]` di `public/.htaccess` lolos dan memicu `302 Found` ke `/admin/api/<nama>`. Pada `POST /admin/api/orders.php` (`action=reject`), `fetch()` mengikuti 302 dengan mengubah method menjadi `GET` dan membuang payload JSON, lalu mendapat `200` daftar pesanan tanpa field `error` sehingga `admin.js` menganggap penolakan berhasil (*silent failure*).
- **Perbaikan:** `public/.htaccess` membatasi redirect clean-URL Admin ke `GET|HEAD` dan mengecualikan `admin/api/` langsung pada pola `THE_REQUEST` serta `RewriteRule` (`^admin/(?!api/)(.+)\.php$`). `.htaccess` root juga membatasi redirect clean-URL ke `GET|HEAD`. `public/admin/assets/admin.js` menolak respons `response.redirected` pada request non-GET di `api()` agar redirect server tidak pernah dianggap sukses diam-diam.
- **Verifikasi:** `node --check public/admin/assets/admin.js`, `node --check scripts/shared/test-htaccess-rules.cjs`, `node scripts/shared/test-htaccess-rules.cjs`, `node scripts/shared/test-root-router.cjs`, `node scripts/admin/test-admin-revisions.cjs`, dan `git diff --check` lulus (tanpa `.env`, database, atau deploy langsung ke hosting).
- **Langkah berikutnya:** Deploy ke hosting lalu verifikasi di DevTools Network bahwa `GET /admin/api/proof.php?order=156` dan `POST /admin/api/orders.php` (`action=reject`) langsung mengembalikan `200` tanpa `302`.

## Ukuran bukti pembayaran terlalu besar (15 Desember 2026)

- `public/pelanggan/assets/customer.js` menolak file di atas 2 MB sebelum POST dengan pesan ukuran yang jelas, tanpa mengunci tombol atau meminta muat ulang status. HTTP 413 untuk multipart ditangani sebelum parsing JSON sehingga respons HTML dari server tidak dianggap hasil upload yang belum pasti.
- `public/pelanggan/api/orders.php` memvalidasi file lewat helper bersama sebelum penyimpanan; kesalahan file menjadi HTTP 422, sedangkan konflik status/tenggat tetap 409. Multipart dengan POST/FILES kosong dan body di atas 2 MB mendapat 413 setelah pemeriksaan role/CSRF.
- Sintaks PHP/JS, 15 kasus validasi endpoint mock, regresi error pembayaran, regresi UI pembatalan, dan review lulus. Batas tepat 2 MB serta pemilihan ulang file setelah penolakan diuji. Tidak mengubah konfigurasi PHP atau menguji hosting; pembuangan POST oleh PHP disimulasikan dalam harness.

## QA Dots: jalur setup database kosong (15 Desember 2026)

- QA mengonfirmasi `schema.sql` lalu seluruh migrasi berbenturan di 019; snapshot juga mencakup ALTER lain sehingga hanya menambah `IF NOT EXISTS` pada satu tabel tidak cukup.
- `scripts/migrate.php --init` kini membangun lima tabel inti dari `database/baseline.sql` tanpa DROP/seed, lalu menerapkan seluruh migrasi lewat ledger asli. Flag menolak schema berisi relasi, fungsi, atau tipe; database yang sudah digunakan tetap memakai runner tanpa flag. Jika proses berhenti setelah baseline dibuat, lanjutkan tanpa `--init`. Tidak ada migrasi lama atau bentuk tabel bisnis yang diubah.
- README, spesifikasi database, panduan skrip, peta kode, dan catatan `docs/02-revisi-tugas/tindak-lanjut-qa-dots.md` diperbarui. Dua harness yang menerapkan seluruh migrasi kini memakai baseline, bukan snapshot. Lint dan review lulus.
- Pada PostgreSQL 15 terisolasi localhost, uji bootstrap lulus 14 pemeriksaan: 34 migrasi, 18 tabel, tiga VIEW, default minimum 4/kuota 50, rerun tanpa perubahan, serta penolakan schema berisi tabel/fungsi/domain tanpa mengubah data. Uji CSRF/sesi lulus 13 pemeriksaan dan penerimaan pesanan (`--receipt-only`) lulus 20 pemeriksaan. Tidak membaca `.env` atau mengakses database aplikasi/hosting.
- Uji awal sandbox gagal membuat restricted token Windows. Retry berhasil menyalakan PostgreSQL, tetapi wrapper `pg_ctl` menahan pipe output; uji dilanjutkan lewat proses terpisah dan semuanya lulus. Wrapper stop timeout 20 detik karena checkpoint shutdown memerlukan 26 detik; server telah dipastikan berhenti melalui hilangnya `postmaster.pid` dan log `database system is shut down`.
- Cluster dan helper sementara telah dibersihkan. Audit akhir menemukan harness lama `scripts/admin/test-offline-order.php` masih memakai snapshot dan subset migrasi 005/008/019; harness tersebut belum disesuaikan atau dijalankan dalam tugas ini. Jangan menghitung seluruh suite regresi sebagai lulus; jalur setup baru dan tiga suite PostgreSQL yang disebut di atas sudah terverifikasi.

## QA Dots: label tambah menu ke keranjang (15 Desember 2026)

- Tombol detail menu pada `showProduct()` di `public/pelanggan/assets/customer.js` memakai label `Tambah ke Keranjang`, sesuai aksinya. Label saat render awal dan setelah jumlah porsi berubah disamakan; alur checkout tetap melalui keranjang.
- Pemeriksaan sintaks JavaScript dan regresi persistensi tanggal lulus. Belum diuji visual di hosting.

## QA Dots: alasan penolakan pada detail Pelanggan (15 Desember 2026)

- Query detail `public/pelanggan/api/orders.php?id=...` kini memilih `alasan_penolakan`, sehingga detail konsisten dengan daftar Riwayat dan UI dapat menampilkan alasan dari Admin. Filter ID/pemilik dan pemeriksaan role tetap berlaku.
- Lint PHP dan enam kasus `php scripts/pelanggan/test-customer-rejection-detail.php` lulus dengan query mock tanpa `.env`/database: alasan pesanan ditolak, nilai NULL, pesanan akun lain/tidak ada, role salah, dan tanpa sesi. Belum diuji di hosting.

## QA tanggal pilihan Menu (15 Desember 2026)

- `wireCatalogDate()` di `public/pelanggan/assets/customer.js` menyimpan tanggal pada `sessionStorage` (`senoesa.catalogDeliveryDate`) dan memulihkannya sebelum request katalog setelah navigasi Riwayat/Notifikasi. Perubahan tanggal checkout ikut disimpan; tanggal rusak/kedaluwarsa mengikuti default H+7 terbaru dari server. Penyimpanan diblokir tidak menghalangi katalog.
- Uji VM persistensi tanggal, regresi pemulihan checkout, dan review lulus. Uji browser Edge `--customer` mengalami timeout pada kasus pertama di sandbox; belum ada hasil browser yang terverifikasi. Spesifikasi API, aturan bisnis, dan peta kode diperbarui. Belum diuji pada hosting.
- Uji keranjang `scripts/pelanggan/test-customer-cart-quantity.cjs` juga gagal pada baseline HEAD: fixture belum menyediakan `checkoutState`; setelah itu ada asumsi batas total 50 yang sudah tidak sesuai perilaku baseline. Perbaikan fixture ini tidak dimasukkan karena tidak terkait dua temuan QA.

## QA nomor telepon pendaftaran (15 Desember 2026)

- `public/api/auth.php` menolak nomor pendaftaran dengan seluruh digit sama (termasuk semua nol), panjang di luar 8-15 digit, karakter yang tidak sesuai, atau tipe bukan string sebelum INSERT. Awalan `+` dan pemisah spasi/kurung/titik/tanda hubung diterima; nomor disimpan tanpa pemisah. Validasi hanya pola, tidak memverifikasi kepemilikan nomor atau mengubah login akun lama. Form `public/register.php` mengikuti pengetatan ini.
- Lint PHP, 19 kasus validasi telepon tanpa database, dan review lulus. Temuan batas panjang `users.phone` ditangani dengan menyimpan nomor kanonik; uji mencakup nomor berformat yang melebihi panjang kolom sebelum dinormalisasi. Spesifikasi API, aturan bisnis, dan peta kode diperbarui. Belum diuji pada hosting.

## Teks loading simpan password baru (15 Desember 2026)

- Pada handler lupa password di `public/assets/js/app.js`, label tombol saat menyimpan password baru diganti dari teks dengan elipsis rusak (`Menyimpanâ€¦`) menjadi `Menyimpan` tanpa simbol tambahan.
- Perubahan hanya teks UI; alur OTP, validasi, dan penanganan kegagalan tetap mengikuti kode yang ada. Pemeriksaan sintaks JavaScript dan `git diff --check` lulus. Belum diuji langsung di browser/hosting atau di-commit.

## Kompatibilitas path konfigurasi lokal dan hosting (15 Desember 2026)

- Pengguna mengonfirmasi kelambatan hosting sudah diperbaiki rekan tim; versi terbaru `config/config.php` dari commit `673abce` hanya mencari `.env` di folder induk sehingga konfigurasi lokal di root proyek tidak terbaca.
- Pencarian kini tetap memprioritaskan folder induk (mempertahankan pilihan hosting), lalu fallback ke root proyek bila file di folder induk tidak ada. Jika kedua file ada, folder induk menang. Tidak membaca, membuat, atau mengubah `.env`.
- Lint PHP dan empat kasus `node scripts/shared/test-config-path.cjs` lulus: hanya parent, hanya root, keduanya, dan tidak tersedia. Fixture memakai `config-fixture.ini` dengan penanda nonrahasia, tanpa database. Peta kode diperbarui; `git diff --check` lulus. Belum diuji langsung pada koneksi database lokal/hosting atau di-commit.

## Diagnosis kelambatan hosting setelah perubahan konfigurasi (15 Desember 2026)

- Audit baca-saja melalui subagent: beranda splash dan halaman login sebelum submit hanya memuat sesi/HTML/aset, tanpa memanggil `cfg()`/`db()`/`q()`. Perubahan prioritas path konfigurasi belum terbukti sebagai penyebab. `.env` tidak dibaca atau diubah.
- Screenshot katalog menunjukkan document 589 ms, Load 2,39 detik, Finish 47,70 detik dengan Keep log aktif. Load tidak mengukur selesainya Fetch/XHR; Finish juga bukan durasi satu request. Request lambat belum teridentifikasi.
- Katalog memuat satu request awal, tanpa polling periodik. Jalur kalender `public/pelanggan/api/availability.php` memanggil `daily_quota_snapshot()` per tanggal; rentang maksimum 63 tanggal dapat menghasilkan 189 SELECT. Ini kandidat hambatan saat kalender dibuka, belum bukti penyebab lambat awal. Sesi belum ditutup lebih awal sehingga request dengan sesi sama berpotensi antre.
- Pengukuran login publik dari lingkungan agent gagal tersambung; belum ada timing server/DB. Belum mengubah kode aplikasi. Langkah berikutnya: ambil nama dan durasi Fetch/XHR terlama pada Network, lalu bedakan katalog/availability/aset sebelum menerapkan perbaikan.

## Perbaikan routing beranda dan deploy cPanel (13 Desember 2026)

- `index.php` root sekarang memetakan beranda/folder ke `index.php` di dalam `public/` dan clean URL ke file `.php`; pemeriksaan batas direktori setelah `realpath()` tetap berlaku.
- `.cpanel.yml` menambahkan copy `.htaccess` root dan `public/.htaccess` ke lokasi deploy masing-masing. Peta kode diperbarui.
- Lint PHP dan 12 kasus `node scripts/shared/test-root-router.cjs` lulus: beranda, query string, folder, clean URL, PHP langsung, aset, 404, dan traversal keluar `public/`. Fixture sementara tidak memuat bootstrap, konfigurasi, atau database aplikasi. `git diff --check` lulus.
- Belum deploy atau menguji Apache/cPanel langsung. Langkah berikutnya: deploy lalu cek beranda, login, aset, dan endpoint API pada hosting; pastikan server mengizinkan aturan `.htaccess`.

## Pertukaran panel detail pesanan ditolak Admin (11 Desember 2026)

- Pada `public/admin/assets/admin.js`, panel Daftar menu dipindahkan sebelum Alasan penolakan: ringkasan di kiri dan daftar menu di kanan pada desktop, alasan penolakan di baris berikutnya. Mobile mengikuti urutan ringkasan, daftar menu, lalu alasan penolakan.
- Fixture browser di `scripts/admin/test-admin-revisions.cjs` disesuaikan dengan urutan baru. Pemeriksaan sintaks JavaScript, regresi VM Admin, dan `git diff --check` lulus. Verifikasi browser belum dijalankan untuk perubahan ini.

## Tinjauan efisiensi skema database (11 Desember 2026)

- Audit baca-saja skema, migrasi indeks, VIEW kuota, dan `daily_quota_snapshot()` dibandingkan dengan pedoman resmi PostgreSQL. Jumlah tabel dinilai wajar untuk fitur saat ini; relasi inti, constraint, dan snapshot transaksi memiliki alasan yang jelas.
- Kandidat audit lanjutan: `detail_pesanan.pesanan_id`/`produk_id` masih nullable, kolom warisan `produk.kuota`/`produk.terpakai`, `pesanan.foto_kiriman`, `jadwal_po.kapasitas`, `pesanan.pax`, tabel `password_resets`, serta indeks `idx_kuota_harian_produk` yang mungkin tumpang tindih dengan indeks UNIQUE `(produk_id, tanggal)`. Periksa statistik penggunaan dan `EXPLAIN (ANALYZE, BUFFERS)` pada query SELECT terarah sebelum mengubah indeks/skema; VIEW kuota biasa menghitung ulang saat dibaca.
- Tidak ada perubahan skema atau pengukuran database aplikasi. Referensi utama: dokumentasi PostgreSQL tentang constraint, indeks, VIEW, EXPLAIN, dan statistik penggunaan indeks.

## Peta fungsi tabel dan relasi database (11 Desember 2026)

- Audit baca-saja `database/schema.sql`, seluruh `database/migrations/`, dan `scripts/migrate.php` untuk menjelaskan 17 tabel domain ditambah `schema_migrations`, serta tiga VIEW laporan. Tabel notifikasi menu lama dihapus oleh migrasi 031. `schema.sql` masih memerlukan migrasi untuk tabel `metode_pembayaran` dan `kuota_harian` pada instalasi baru; jangan dijalankan pada database berisi data karena memiliki `DROP TABLE`.
- Dokumentasi minimum 4 porsi diperbaiki dari nomor migrasi 026 ke nama file aktual `027_minimum_order_4.sql` di spesifikasi database dan peta kode. Belum memeriksa ledger atau skema database aplikasi secara langsung; daftar tabel mencerminkan kode setelah seluruh migrasi diterapkan.

## Label opsional formulir pembayaran terlambat Admin (11 Desember 2026)

- Pada `public/admin/late-payments.php`, judul label Referensi transaksi dan Catatan Admin dibungkus bersama teks `(opsional)` agar tetap satu baris dalam grid. Teks opsional berukuran sama dan berbobot reguler, dipisahkan satu spasi dari judul; aturan CSS `span` lama yang memecah baris dihapus.
- Pemeriksaan lint PHP dan `git diff --check` lulus; verifikasi visual browser belum dijalankan.

## Pencarian path konfigurasi `.env` (11 Desember 2026)

- `config/config.php` sekarang mencari `.env` di root proyek terlebih dahulu, lalu di folder induk proyek sebagai fallback. Perubahan path dari pengguna dirapikan dengan menghapus dua baris kode lama yang dikomentari dan memakai `$projectEnvPath` untuk menghindari pengulangan.
- File `.env` tidak dibaca atau diubah selama tugas ini. Lint PHP dan `git diff --check` lulus.

## Font teks merek sidebar Admin dan Owner (11 Desember 2026)

- Nama `se.noesa` pada sidebar Admin dan Owner memakai Belleza dari Google Fonts, dengan fallback Georgia/serif. Label kecil `ADMIN PANEL` dan `OWNER PANEL` tetap memakai Outfit; ikon logo memakai aturan gambar yang ada.
- Tautan Google Fonts pada kedua layout memuat Belleza bersama Outfit. Lint PHP kedua layout dan `git diff --check` lulus; verifikasi visual browser belum dijalankan.

## Tata letak detail pesanan Ditolak Admin (11 Desember 2026)

- Pada branch `fix/ringkasan-kuota-owner`, aturan bentang dua kolom untuk `.rejection-reason` di `public/admin/assets/admin.css` dihapus. Panel alasan penolakan sekarang berada di kanan `.order-summary` pada desktop dan di bawahnya pada mobile.
- Fixture status Ditolak ditambahkan ke `scripts/admin/test-admin-revisions.cjs`. Uji VM dan Edge pada lebar 1280 dan 390 piksel lulus.

## Ringkasan kuota Pesanan dan Produk Owner (11 Desember 2026)

- Panel tiga metrik di `public/owner/partials/layout.php` sekarang muncul pada halaman Produk dan Pesanan. Kartu kapasitas lama di `public/owner/orders.php` dihapus; pemuatan angka keduanya memakai `updateOwnerQuotaSummary()` di `public/assets/js/app.js`.
- Aturan panel bersama di `public/owner/assets/owner.css` dan fixture Owner diperbarui. Uji VM, lint PHP/JavaScript, serta fixture Edge Owner pada lebar 1280 dan 390 piksel lulus. Jalur Edge di sandbox sempat gagal karena proses GPU; pengulangan di luar sandbox lulus.

## Warna logo sidebar Admin (11 Desember 2026)

- Pada branch `fix/ringkasan-kuota-owner`, filter putih pada gambar `.brand-mark img` di `public/admin/assets/admin.css` dihapus. Admin dan Owner memakai `public/assets/img/logo-icon.png` yang sama; keduanya kini menampilkan warna asli ikon (hitam dengan aksen coklat) di atas latar hijau.
- Perubahan hanya pada warna gambar logo. Pemeriksaan `git diff --check` lulus; verifikasi visual browser belum dijalankan.

## Perbaikan toast login setelah pemisahan CSS (11 Desember 2026)

- Perbaikan dari branch `fix/notifikasi-login` digabung ke `fix/ringkasan-kuota-owner` agar keduanya dapat diajukan dalam satu PR. Setelah CSS Owner dipisahkan, `.toast` hanya berada di `public/owner/assets/owner.css`, sedangkan login, registrasi, dan lupa sandi memakai `public/assets/css/app.css`. Akibatnya pesan berhasil login tampil sebagai teks biasa di sisi halaman.
- Menambahkan gaya toast khusus autentikasi di `app.css`: posisi tetap di tengah bawah, latar abu 40%, dan transisi tampil. Waktu pesan berhasil pada `public/assets/js/app.js` diperpanjang menjadi 1,2 detik sebelum transisi halaman. Fixture autentikasi memeriksa posisi, visibilitas, dan warna latar toast.
- `git diff --check` dan pemeriksaan sintaks JavaScript lulus. Fixture Edge autentikasi tidak menghasilkan keluaran dan dihentikan setelah menunggu; verifikasi browser toast masih diperlukan.

## Kartu ringkasan kuota Produk Owner (11 Desember 2026)

- Branch `fix/ringkasan-kuota-owner` dibuat dari `origin/dev` dan kini juga memuat perbaikan toast login.
- `#quota-summary` pada `public/owner/partials/layout.php` diubah dari paragraf kosong menjadi panel berisi tanggal dan tiga metrik: kapasitas dapur, terpakai, dan sisa kapasitas. `public/assets/js/app.js` mengisi angka dari respons API produk yang sudah ada; `public/owner/assets/owner.css` mengatur kartu responsif.
- Fixture kalender Owner kini memakai markup ringkasan asli dan memeriksa jumlah metrik serta grid pada ukuran desktop/mobile. Pemeriksaan sintaks PHP dan JavaScript lulus. Fixture Edge lulus untuk Owner pada lebar 320, 390, dan 1280 piksel serta regresi kalender Admin/Pelanggan.

## Audit PHP public dan pemisahan CSS Owner (11 Desember 2026)

- Audit seluruh file PHP di `public/` menemukan blok kondisi/loop satu baris, pernyataan yang digabung pada satu baris, dan indentasi dua spasi pada reset sandi. Refactor format diterapkan pada 13 endpoint API. Lint PHP lulus untuk file yang diubah; review tidak menemukan perubahan perilaku. Empat commit: `8c8e1af` (reset sandi), `89fe254` (Admin), `6ffaf53` (Owner), `9090204` (Pelanggan).
- CSS Owner dipisahkan dari `public/assets/css/app.css` ke `public/owner/assets/owner.css`, dimuat hanya untuk halaman Owner oleh layout. Fixture Owner dan kalender bersama serta peta kode/README diperbarui. Tidak ada URL aset pada blok yang dipindahkan.
- Implementasi CSS dan penyesuaian fixture/dokumentasi kode dicatat pada commit `28a28e5` (`refactor: pisahkan stylesheet khusus Owner`).
- Regresi Owner VM dan Edge untuk orders/detail/login/splash lulus pada 390/1280 piksel; regresi kalender lulus pada Owner 320/390/1280, Admin 1280, Pelanggan 320/390/1280. Lint PHP layout dan diff whitespace lulus. Edge pertama kali gagal di sandbox akibat GPU, lalu lulus di luar sandbox. Perbandingan screenshot baseline dan computed style menyeluruh belum dilakukan.
- Langkah berikutnya: verifikasi visual matriks lengkap sebelum menyatakan kesetaraan tampilan penuh.

## Commit refactor per bagian (11 Desember 2026)

- Perubahan dipisahkan di branch `fix/perbaikan-audit-lintas-role`: PHP notifikasi stok (`94069c1`), CSS pembayaran terlambat Admin (`0c78569`), CSS notifikasi Admin (`73b469d`), CSS notifikasi Pelanggan (`532caa3`), dan CSS kalender (`05899ed`). Pesan commit memakai bahasa Indonesia dengan awalan `refactor:`.
- Catatan audit dan handoff disimpan dalam commit dokumentasi tersendiri. Belum melakukan push. Pemeriksaan whitespace lulus; tes aplikasi dan visual belum dijalankan untuk refactor format ini.

## Refactor format CSS (11 Desember 2026)

- Lanjutan: merapikan blok status kalender, legend, footer, fokus keyboard, dan media query pada `public/assets/css/date-picker.css` (semula baris 133 sampai akhir file), memakai indentasi 4 spasi dan satu deklarasi per baris.
- Memecah aturan satu baris menjadi blok terbaca pada `public/admin/assets/admin.css` (notifikasi pembayaran terlambat), `public/admin/assets/notifications.css` (baris 63–102), dan `public/pelanggan/assets/holiday-notifications.css` (baris 51–146).
- Hanya format dan indentasi yang diubah; selector, deklarasi CSS, dan perilaku visual dipertahankan.
- `git diff --check` lulus. Belum menjalankan tes visual atau lint CSS.

## Audit gaya kode notifikasi stok (11 Desember 2026)

- Meninjau kode notifikasi stok terhadap `docs/00-panduan/gaya-kode.md` dan pola file sekitarnya.
- Merapikan blok `try/catch` satu baris, assignment transaksi beruntun, dan loop pencarian produk pada `app/stock-notifications.php`, `public/admin/api/stock-notifications.php`, dan `public/pelanggan/api/stock-notifications.php`. Perubahan hanya format dan keterbacaan; perilaku tidak diubah.
- Tidak menjalankan tes atau lint. Tindak lanjut bila diperlukan: jalankan lint PHP dan uji terarah notifikasi stok.

## Rencana empat perbaikan audit (4 Desember 2026)

- Pengguna memilih pesanan offline, checkout alamat, QRIS pada detail Pelanggan, dan laporan Owner dalam WIB. Rencana implementasi, verifikasi, dan pemisahan commit ada di [rencana perbaikan audit lintas role](../02-revisi-tugas/rencana-perbaikan-audit-lintas-role.md). Pengguna meminta eksekusi dan pengujian setelah rencana dibuat.
- Implementasi dan review selesai di branch `fix/perbaikan-audit-lintas-role`. Checkout menyimpan draft setelah penolakan, memakai ulang alamat yang sudah tersimpan, dan memberi langkah pemeriksaan ketika hasil POST belum pasti. QRIS hanya tampil saat pembayaran terbuka, lalu ditutup sebelum refresh ketika waktu habis.
- Uji PostgreSQL offline dan 16 pemeriksaan laporan WIB lulus pada PHP 8.1.10 dan 8.5.13. Uji Node, fixture checkout dan pembayaran di Edge pada 320/390/1280 piksel, dan konfirmasi penerimaan `--receipt-only` lulus. Suite Edge yang luas sempat mencapai batas waktu dan fixture jam checkout lama diselaraskan dengan pilihan jam formulir sebelum tes terarah diulang. PostgreSQL uji sudah dihentikan.
- Pembaruan aplikasi memakai skema yang sudah tersedia. Commit disiapkan per bagian dan pengujian dilakukan dengan data uji. Deploy dan verifikasi produksi masih di luar sesi ini.

## Audit fitur lintas role (4 Desember 2026)

- Audit baca-saja pada `dev` lokal (`d5aaec9`), dibandingkan dengan `origin/dev` (`811f431`). Selisih hanya `public/forgot-password.php`, sehingga file temuan sama. Checklist Notion Revisi Bu Dinny mencentang empat revisi wajib. Penanda produk kritis berdasarkan tanggal masih opsional dan ditunda.
- Prioritas: API metode pembayaran menerima mutasi Owner yang seharusnya hanya baca (`public/owner/api/payments.php`). Fixture Owner sah mencapai query UPDATE tanpa database. Pesanan offline Admin memakai konstanta `SENOESA_MAX_ORDER_QTY` yang tidak didefinisikan dan memiliki ekspresi PHP yang salah untuk tanggal/alamat (`app/offline-orders.php`). Kedua blocker direproduksi dengan helper lokal.
- Fixture JavaScript mereproduksi dua masalah checkout saat pemuatan alamat gagal atau pemesanan gagal setelah alamat disimpan (`public/pelanggan/assets/customer.js`). QRIS juga tetap tampil pada pesanan Dibatalkan, Ditolak, dan Diterima. Di Owner, query laporan memakai tanggal zona sesi PostgreSQL dan gambar lama seperti `NK-02.png` dirender dari path yang keliru.
- Uji: 12 dari 17 suite Node lulus. Lima gagal pada daftar pembatalan Admin, keranjang, jadwal libur, ikon, dan petunjuk kuota. PostgreSQL uji lulus untuk CSRF/sesi dan API kuota. Suite pembatalan berhenti pada unggah usia 59:59 dan suite notifikasi konkuren pada assertion urutan lock. Penyebab runner belum dikonfirmasi untuk kedua kegagalan database tersebut.
- Tanggapan pengguna: lingkungan deploy memakai PHP 8.5, sehingga reproduksi tanggal valid ditolak di PHP 8.1 tidak berlaku di sana. Konstanta offline yang hilang tetap relevan. Akses metode pembayaran Owner tidak diprioritaskan pada audit ini. Verifikasi kode menunjukkan unggahan produk baru wajib dan disimpan sebagai `uploads/products/...`, sehingga temuan foto terbatas pada format path lama. Untuk laporan, `Asia/Jakarta` dapat diterapkan langsung pada query tanpa mengubah data yang tersimpan.
- Tidak ada perubahan kode aplikasi, migrasi, atau data produksi.

## Tahap pembayaran sebelum unggah bukti (3 Desember 2026)

- Detail Riwayat Pelanggan kini menyorot hingga **Pembayaran** pada `menunggu_pembayaran`. `statusProgress()` tetap menyorot hingga **Verifikasi** pada `menunggu_validasi`. Penyesuaian di `public/pelanggan/assets/customer.js` memakai status API yang sudah ada.
- Pemeriksaan sintaks, uji progres, pembatalan UI, dan error pembayaran Pelanggan lulus. Fixture Riwayat lulus di Edge pada 320, 390, dan 1280 piksel. Reviewer tidak menemukan regresi. Peta kode dan spesifikasi diselaraskan.

## Penyesuaian isi kartu pembatalan Pelanggan (3 Desember 2026)

- Sesuai arahan pengguna, perubahan dikerjakan langsung di worktree `dev` yang aktif. Detail pembatalan dengan bukti tersimpan meminta pelanggan menghubungi Admin dengan kode pesanan. Untuk pelanggan tanpa bukti, petunjuk meminta bukti transfer jika sudah membayar. Penolakan tawaran jadwal memakai petunjuk yang sama sesuai kondisi bukti dan tetap menyebut penolakannya.
- Uji Node pembatalan dan error pembayaran lulus, termasuk pembatalan manual, penolakan tawaran, dan pembatalan otomatis. Reviewer tidak menemukan regresi. Perubahan lokal belum dideploy dan tidak mengubah API atau database.

## Pesan pembatalan Pelanggan dan panel verifikasi Admin (3 Desember 2026)

- Tujuan: detail Riwayat Pelanggan harus membedakan batal atas permintaan pelanggan dengan batal otomatis karena tenggat bukti pembayaran. Pengguna melaporkan contoh `SN-261129-EA084D`. Dashboard Admin menampilkan maksimal dua pesanan di panel **Pesanan menunggu verifikasi**.
- `public/pelanggan/api/orders.php` mengirim sumber dan status asal pembatalan milik pelanggan. `public/pelanggan/assets/customer.js` menampilkan kartu pembatalan dan info refund yang sesuai. Riwayat lama tanpa metadata mendapat pesan umum. `public/admin/api/dashboard.php` mengambil dua pesanan menunggu verifikasi tertua dan mempertahankan hitungan seluruh antrean.
- Regresi Node dan PHP lint lulus. Edge lulus untuk katalog, riwayat, dan notifikasi di 320, 390, dan 1280 piksel. Uji PostgreSQL terisolasi lulus untuk metadata, kepemilikan, dan dua pesanan prioritas. Suite penuh berhenti pada uji unggah usia 59:59 dan salinan `origin/dev` menghasilkan kegagalan yang sama. Reviewer tidak menemukan regresi pada diff.
- Perubahan memakai skema yang sudah ada. Berikutnya, deploy kode untuk memeriksa tampilan pesanan yang dilaporkan pada situs. Data produksi belum diperiksa.
- Setelah pengguna menarik `origin/dev` (`0ff1c4f`), merge di branch perbaikan (`004589f`) memuat revisi halaman lupa kata sandi. Tidak ada tumpang tindih dengan file perbaikan. Empat suite Node dan lint PHP lulus saat diuji ulang sebelum integrasi ke `dev` lokal.

## Konfirmasi penerimaan berhasil di senosa.my.id (3 Desember 2026)

- Pengguna melaporkan bahwa migrasi `029_order_receipt_confirmation.sql` berhasil diterapkan di Supabase dan tombol **Konfirmasi Pesanan Diterima** berhasil digunakan di `senosa.my.id`. Pencatatan di `schema_migrations` belum diperiksa.
- Pengguna melaporkan `php scripts/migrate.php` berhenti di PowerShell dengan `File .env tidak ditemukan!`. `config/config.php` mencari konfigurasi di folder induk repo (`Coding_PBL/.env` pada checkout ini), sehingga percobaan lokal belum membuka koneksi atau menerapkan migrasi. Gunakan terminal hosting yang sudah dikonfigurasi atau koneksi Supabase yang benar dari PowerShell.
- Pengguna mengonfirmasi error muncul setelah menekan **Konfirmasi Pesanan Diterima**. Request terkait adalah `POST /pelanggan/api/orders.php` dengan `action=confirm_received`. Akses publik tanpa sesi ke endpoint mendapat 401 JSON dan aset `customer.js` mendapat 200.
- PostgreSQL 15 terisolasi mereproduksi HTTP 500 saat CHECK lama menolak `diterima` dengan SQLSTATE `23514` pada `pesanan_status_check`. Setelah migrasi `029_order_receipt_confirmation.sql`, suite konfirmasi lulus, termasuk dua POST paralel, foto, filter, kuota, dan laporan. Percobaan pertama membuat salinan harness sementara gagal karena penggantian `__DIR__` mengenai literal PHP. Pengulangan yang menjaga literal lulus.
- Versi SQL yang benar sudah ada di `origin/dev` setelah PR #109 dan belum ada pada `origin/main` saat pemeriksaan. Investigasi ini tidak mengubah kode aplikasi atau mengakses database produksi.

## Sinkronisasi PR #106 dengan dev (3 Desember 2026)

- GitHub melaporkan konflik saat `feature/konfirmasi-penerimaan` (`c75e79a`) dibandingkan dengan `dev` (`92935cc`). Merge lokal berjalan bersih dan menghasilkan isi aplikasi yang sama dengan branch konfirmasi. Commit merge membawa riwayat `dev` terbaru agar GitHub dapat menghitung ulang status PR.

## Konfirmasi Penerimaan Pesanan (3 Desember 2026)

- Poin 2 Revisi Bu Dinny sudah diimplementasikan di `feature/konfirmasi-penerimaan`. Pelanggan mengonfirmasi dari detail Riwayat untuk pesanan online miliknya yang berstatus `selesai`. Admin dan Owner melihat **✓ Diterima** dengan waktu WIB di tab **Selesai**. Poin produk kritis berdasarkan tanggal tetap ditunda.
- Migrasi `029_order_receipt_confirmation.sql` menambah status `diterima` pada CHECK dan mempertahankan pemakaian dalam VIEW kuota. Kuota, rekap, pendapatan serta akses foto dipertahankan. Waktu penerimaan memakai `status_updated_at`. Jalankan migrasi tersebut sebelum memakai fitur di lingkungan aplikasi.
- `scripts/shared/test-order-cancellation.php --receipt-only` lulus pada PostgreSQL 15 terisolasi, termasuk satu keberhasilan dari dua POST paralel, kepemilikan, foto, filter, kuota, produksi, dan omzet. Tes Edge Pelanggan, suite Admin/Owner, lint dan diff check lulus. Suite penuh gagal pada upload usia 59:59 yang juga gagal di HEAD. Tes kuota UI masih gagal pada hint katalog dari baseline.
- API, aturan bisnis, database, peta kode, dan rencana sudah diperbarui. Belum menerapkan migrasi pada database aplikasi atau memperbarui tracker eksternal.

## Tampilan Konfirmasi Penerimaan Admin dan Owner (3 Desember 2026)

- Poin 2 sudah disetujui. `public/admin/assets/admin.js` dan `public/assets/js/app.js` menampilkan **Selesai** serta **✓ Diterima** dalam tab **Selesai** yang sudah ada. Detail menggunakan `status_updated_at` dalam WIB dan menampilkan keterangan menunggu hanya untuk pesanan online dengan akun yang memenuhi syarat.
- Bukti pembayaran dan foto kiriman tetap terlihat. Aksi perubahan pada detail Admin terkunci setelah penerimaan, dan detail Owner hanya baca. Backend, migrasi, dan alur Pelanggan dikerjakan paralel.
- Uji detail Admin, navigasi Admin, dashboard Admin, serta kontrak, VM, dan delapan skenario Edge Owner lulus. Edge memerlukan eksekusi di luar sandbox karena gagal menjalankan GPU. `test-quota-ui.cjs` gagal pada pemeriksaan hint katalog Pelanggan, dan kegagalan yang sama muncul dengan kode JavaScript dari `HEAD`.
- Berikutnya, verifikasi integrasi gabungan pada PostgreSQL uji terisolasi. Sesi UI Admin/Owner tidak mengakses `.env` atau database aplikasi.

## Persiapan Konfirmasi Penerimaan (3 Desember 2026)

- Pengguna meminta eksekusi poin 2 pada rencana Revisi Bu Dinny. Poin 3 tetap ditunda. Persetujuan tim untuk perubahan CHECK status di database lama diminta sebelum implementasi.
- Baseline lulus untuk `scripts/pelanggan/test-customer-status-progress.cjs`, `scripts/admin/test-admin-order-detail.cjs`, dan lint `public/pelanggan/api/orders.php`. PostgreSQL 15 dan `pdo_pgsql` tersedia, tetapi `SENOESA_TEST_PGPORT` belum tersedia. Belum menjalankan migrasi, memakai `.env`, atau mengubah kode aplikasi.

## Rencana Revisi Bu Dinny (3 Desember 2026)

- Rencana poin 2 dan 3 tersimpan di `docs/02-revisi-tugas/rencana-revisi-bu-dinny-penerimaan-produk-kritis.md`. Jam pengiriman sudah tersedia dan berada di luar cakupan.
- Konfirmasi penerimaan sudah punya handler API. Berikutnya, minta persetujuan perubahan CHECK untuk database lama, jaga perhitungan kuota dan laporan untuk status `diterima`, lalu pasang aksi di riwayat Pelanggan.
- Tampilan Admin dan Owner disetujui: **Selesai** dan **✓ Diterima** dibedakan lewat label dalam tab **Selesai**, dengan status menunggu atau waktu konfirmasi WIB di detail.
- Penanda produk kritis berdasarkan tanggal ditunda atas arahan pengguna. Jika dibuka kembali, konfirmasi apakah acuannya tanggal kuota/pengiriman atau kedaluwarsa produk/batch. Belum ada perubahan kode, migrasi, atau pengujian aplikasi pada tugas ini.

## Resolusi Konflik PR ke dev (2 Desember 2026)

- Menggabungkan origin/dev (e0b81b2) ke feature/perbaikan-ui-pelanggan. Peta kode mempertahankan referensi Owner. CSS mempertahankan panel Info pemesanan, ukuran tombol ikon Owner, animasi splash, dan kapitalisasi nama aset dari dev.
- Hasil merge otomatis sempat mengembalikan perilaku lama. Versi dev dipulihkan untuk kuota, konfirmasi penerimaan, jam pengiriman, dan tanggal libur. Tambahan keterangan H-7 dan perubahan bar Verifikasi dari branch fitur tetap diterapkan.
- Verifikasi: tes bar status, lint orders.php, dan suite Owner Edge lulus. Edge dalam sandbox gagal menjalankan GPU. Di luar sandbox, percobaan awal sempat timeout. Percobaan terakhir lulus untuk katalog, riwayat, dan notifikasi pada 320, 390, dan 1280 piksel. Tes detail Admin lulus. Tes Node keranjang gagal juga dengan customer.js dari origin/dev, dan tes kuota UI gagal pada pemeriksaan hint yang tidak ditampilkan oleh versi dev. Tidak menjalankan migrasi atau menguji database aplikasi.


## Perbaikan Double-Escaping Judul Topbar Produk Owner (2 Desember 2026)
- Tujuan: memperbaiki judul topbar pada halaman Produk Owner (`Sheet1!F56:G56`, `menu Produk > judulnya`) yang sebelumnya tampil literal `Produk &amp; Kuota` akibat double-escaping.
- Perubahan selesai (`docs/02-revisi-tugas/rencana-eksekusi-revisi-owner.md` §4):
  - `public/owner/products.php:4`: mengubah `topbar('Produk &amp; Kuota');` menjadi `topbar('Produk & Kuota');` sehingga `htmlspecialchars($title, ENT_QUOTES, 'UTF-8')` di `public/owner/partials/layout.php:55` merender `<h1>Produk &amp; Kuota</h1>` (`Produk & Kuota` di UI).
  - `scripts/owner/test-owner-revisions.cjs`: menambah asersi kontrak statis untuk `public/owner/products.php` (memastikan `topbar('Produk & Kuota')` ada dan `topbar('Produk &amp; Kuota')` tidak ada) serta guard `EBUSY`/`EPERM` (`maxRetries: 10, retryDelay: 200`) pada cleanup direktori sementara Edge di Windows.
  - Dokumentasi diperbarui: `docs/02-revisi-tugas/rencana-eksekusi-revisi-owner.md` dan `docs/00-panduan/HANDOFF.md`.
- Verifikasi yang dijalankan & hasil (`@owner-title-verifier`, #68):
  - Render check `php -r` (`public/owner/partials/layout.php` + `topbar('Produk & Kuota')`): menghasilkan `<h1>Produk &amp; Kuota</h1>` (bukan `&amp;amp;`).
  - `php -l public/owner/products.php` (**exit 0**): `No syntax errors detected in public/owner/products.php`.
  - `node --check scripts/owner/test-owner-revisions.cjs` (**exit 0**) dan `git diff --check` (**exit 0**).
  - `node scripts/owner/test-owner-revisions.cjs` (`BypassSandbox: true` untuk Edge headless setelah sandbox `ETIMEDOUT`, **exit 0**):
    - `PASS: Kontrak statis PHP/HTML/CSS/JS Owner valid`
    - `PASS: VM test PAGES.orders() dan PAGES.detail() Owner read-only lulus`
    - `PASS: Edge owner-orders 1280x900` & `PASS: Edge owner-orders 390x900`
    - `PASS: Edge owner-order-detail 1280x900` & `PASS: Edge owner-order-detail 390x900`
    - `PASS: Edge login-regression 1280x900` & `PASS: Edge login-regression 390x900`
    - `PASS: Edge splash-regression 1280x900` & `PASS: Edge splash-regression 390x900`
- Berikutnya: perubahan sudah siap di branch `feature/perbaikan-ui-pelanggan`; lanjutkan review/merge atau perbarui status spreadsheet bila diminta.

## Penuntasan Revisi Owner Read-Only & Sinkronisasi Catatan Pesanan (1 Desember 2026)
- Tujuan: menyinkronkan tampilan **Owner** (*read-only*) terhadap data pesanan aktual (`reschedule_offer`, `reschedule_pending`, metadata pembatalan, `[Dine-in]`, `akun_pemesan`, `Offline (dicatat Admin)`), menambahkan tab `Dibatalkan`, mengubah satuan `' Item'` menjadi `' Porsi'`, memperbaiki jarak `Dibuat` vs `Jadwal pengiriman`, menjaga tombol `.btn-ic` tetap `42x42`, dan menghapus checklist mati di detail Owner tanpa mengubah `KUANTITAS PAX` (`KEPUTUSAN-BISNIS-SE.NOESA.md` #13 `PENDING`) atau desain besar yang menunggu Mitra.
- Perubahan selesai (`docs/02-revisi-tugas/rencana-eksekusi-revisi-owner.md`):
  - `public/owner/orders.php:26` & `public/owner/dashboard.php:544` (`@owner-php-fixer`, #53): menambahkan `<button type="button" data-tab="dibatalkan">Dibatalkan <b id="cancelled-count">0</b></button>` di `#order-tabs` (memakai `data-tab` agar cocok dengan `app.js:410-415`) serta mengubah `#items` dari `' Item'` ke `' Porsi'`; `dashboard.php:129-130` (`PENDAPATAN /Hari` & `KUANTITAS PAX`) tetap utuh.
  - `public/assets/js/app.js` (`@owner-js-fixer`, #55):
    - `L210-228`: menambah helper pembatalan *read-only* (`ownerCancellationSourceLabel`, `ownerCancellationTime`, `ownerCancellationAttention`).
    - `L406-431` (`PAGES.orders()`): memperbarui `#cancelled-count`, memperbaiki mojibake `Â·` -> `·` (`L423, L427`), menambahkan badge `.owner-reschedule-tag` (`reschedule_pending`) dan ringkasan `.owner-cancellation-summary` dengan `esc()`.
    - `L546-646` (`PAGES.detail()`): menangani `[Dine-in]` (`Nama tamu`, `Jadwal Dine-in`, menyembunyikan `Alamat pengiriman`), memperbaiki `"Offline (dicatat owner)"` -> `"Offline (dicatat Admin)"`, menampilkan `Jenis pesanan` & `Akun pemesan`, memberi kelas `jd jd-schedule` (`L569`), merender kartu *read-only* `.owner-reschedule` & `.owner-cancellation` di `leftCards`, serta menghapus instruksi/checkbox checklist mati (`L615-616`) dan handler `check_item` (`L708-711`).
  - `public/assets/css/app.css` (`@owner-css-fixer`, #54): menambahkan `.btn-ic { flex: none; }` (`L1016`) serta gaya ter-scope di bawah `body[data-page="orders"]` dan `body[data-page="detail"] #order-detail` (`L2015-2152`) untuk `.jd.jd-schedule`, `.owner-order-badges`, `.owner-reschedule-tag`, `.owner-cancellation-summary`, `.owner-reschedule*`, dan `.owner-cancellation*` tanpa memengaruhi halaman auth (`.app.auth`) maupun splash (`.app.splash`).
  - `scripts/owner/test-owner-revisions.cjs` (`@owner-verifier`, #56): suite baru VM + kontrak statis + Edge headless (`1280x900` & `390x900`) untuk `owner-orders`, `owner-order-detail`, `login-regression`, dan `splash-regression`.
  - Dokumentasi diperbarui (`@owner-planner`, Task 5): `docs/00-panduan/peta-kode.md`, `docs/02-revisi-tugas/rencana-eksekusi-revisi-owner.md`, dan `docs/00-panduan/HANDOFF.md`.
- Verifikasi yang dijalankan & hasil (`@owner-verifier`, #56, setelah edit kode terakhir):
  - `php -l` (`public/owner/orders.php`, `order-detail.php`, `dashboard.php`, `partials/layout.php`): `No syntax errors detected` (4/4 **exit 0**).
  - `node --check public/assets/js/app.js`, `node --check scripts/owner/test-owner-revisions.cjs`, dan `git diff --check`: **exit 0**.
  - `node scripts/owner/test-owner-revisions.cjs` (`BypassSandbox: true` untuk Edge headless): **exit 0** (kontrak statis PASS, VM `PAGES.orders()` & `PAGES.detail()` PASS, Edge `1280x900` & `390x900` PASS untuk `owner-orders`, `owner-order-detail`, `login-regression`, dan `splash-regression`; tangkapan layar `1280x900` & `390x900` terverifikasi).
  - Suite `.cjs` existing PASS (**exit 0**): `test-date-picker.cjs`, `test-icons.cjs`, `test-quota-ui.cjs` (4 `PASS:`), `test-admin-order-detail.cjs`, dan `test-customer-revisions-browser.cjs ... --auth` (18/18 `PASS:`, `BypassSandbox: true`).
- Catatan non-blocking: `app.js:596` merender `<span>Alasan</span>` di `.owner-reschedule-reason` sedangkan `app.css:2090` menarget `.owner-reschedule-reason small`; label tetap terbaca baik pada `1280x900` & `390x900`.
- Berikutnya: tunggu keputusan pemilik/mitra pada `KEPUTUSAN-BISNIS-SE.NOESA.md` #13 (`KUANTITAS PAX`) & desain Owner/Admin dari Mitra sebelum perubahan lanjutan; lanjutkan perbaikan case-sensitivity `Pattern_Se.Noesa*.png` (`customer.css`/`app.css`) untuk deploy Linux serta pembaruan spreadsheet eksternal bila diminta.

## Penuntasan Revisi Admin `ada yg kurang` & `X` (1 Desember 2026)
- Tujuan: menuntaskan item Admin pada spreadsheet **Kumpulan REVISI** (`Sheet1`) yang berstatus **`X`** (teks kapasitas di sebelah `Pilih menu` pada Pesanan Offline) dan **`ada yg kurang`** (peringatan verifikasi keputusan FE dan perbaikan bug popup Admin) sesuai keputusan terkonfirmasi pengguna (`A1`: `"Sisa kuota dapur: <N> porsi"`, `A2`: tambah konfirmasi pada 4 form/aksi + perbaikan popup, kecualikan `check_item` dan 2 popup Pelanggan yang sudah aman).
- Perubahan selesai:
  - `public/admin/assets/admin.js` (`@admin-js-fixer`, #34 & #36):
    - `L755-756` (`loadOfflineProducts`): mengubah teks `#offline-menu-capacity` dari `"Sisa dapur "` menjadi `"Sisa kuota dapur: "` (`"Sisa kuota dapur: <N> porsi"`).
    - `L137-174` (`confirmDialog`): menambah guard `settled`, listener `cancel` (`Escape`) & `close` dengan `if (!dialog.open) onCancel();` (mencegah event `close` tertunda membatalkan dialog baru yang langsung dibuka kembali), membersihkan seluruh handler/listener pada `cleanup()`, dan menjaga `if (dialog.open !== false) dialog.close();` agar kompatibel dengan VM stub.
    - `L1318-1352` (`offer_reschedule` / `rescheduleForm.onsubmit`): validasi input lalu memanggil `confirmDialog("Kirim Tawaran Jadwal", ...)` (menyebutkan status pembayaran dianggap valid bila `o.status === "menunggu_validasi"`) sebelum `POST`; bila dibatalkan dialog form tetap terbuka/dapat diedit.
    - `L1416-1422` (`reject`): setelah alasan penolakan diisi di `#reject-order-dialog`, memanggil `confirmDialog("Tolak Pembayaran", ..., "Ya, Tolak", "danger")` sebelum `POST`.
    - `L317-334` (`#holiday-form`) & `L1088-1128` (`#product-form`): men-disable tombol submit selama `POST` berjalan dan mengaktifkan kembali pada `finally`.
  - `public/admin/assets/late-payments.js` (`@late-payment-fixer`, #33):
    - `L139-167` (`[data-late-verify]`): untuk `status === 'tidak_valid'` memanggil `confirmDialog('Tolak bukti pembayaran', 'Bukti pembayaran akan ditandai tidak valid dan tidak dapat dilanjutkan.', 'Ya, Tolak', 'danger')` dan men-disable tombol verifikasi selama `POST`.
    - `L188-218` (`#late-follow-form`): menjalankan `reportValidity()`, memanggil `confirmDialog('Simpan Tindak Lanjut', ...)` (dengan pesan khusus `lanjutkan_pesanan` yang mengubah status ke `diproses`) sebelum `POST`, dan men-disable tombol submit via `try/finally`.
    - `L238-291` (`#late-record-form`): memvalidasi `#late-order`, `nominal_dilaporkan`, `waktu_transaksi`, dan `proof` sebelum `confirmDialog('Catat Pembayaran Terlambat', ...)`, serta men-disable tombol submit via `try/finally`.
  - `scripts/admin/test-admin-order-detail.cjs` (`L210-225`) & `scripts/admin/test-admin-revisions.cjs` (`@admin-verifier`, #39): menambah uji `offer_reschedule` `confirmDialog` (`false` membatalkan `POST`, `true` mengirim `POST`) tanpa melonggarkan asersi lama, serta menambah suite VM & Edge headless untuk `confirmDialog` `Escape`/race guard, `#offline-menu-capacity`, `reject` danger dialog, dan `late-payments.js`.
  - Dokumentasi diperbarui (`@admin-planner`, Task 4): `docs/00-panduan/peta-kode.md`, `docs/02-revisi-tugas/rencana-eksekusi-revisi-admin.md`, dan `docs/00-panduan/HANDOFF.md`.
- Verifikasi yang dijalankan & hasil (`@admin-verifier`, #39, setelah edit kode terakhir):
  - `php -l` (`public/admin/orders.php`, `order-detail.php`, `late-payments.php`, `products.php`, `schedules.php`, `dashboard.php`, `partials/layout.php`): `No syntax errors detected` (7/7 **exit 0**).
  - `node --check` (`public/admin/assets/admin.js`, `public/admin/assets/late-payments.js`, `scripts/admin/test-admin-order-detail.cjs`, `scripts/admin/test-admin-revisions.cjs`) dan `git diff --check`: **exit 0**.
  - **8/8 suite Node `.cjs` Admin PASS (exit 0):** `test-admin-order-detail.cjs`, `test-admin-dashboard.cjs`, `test-admin-back-navigation.cjs`, `test-admin-late-payment-search.cjs`, `test-admin-completed-order-sort.cjs`, `test-holidays.cjs`, `test-quota-ui.cjs` (4 `PASS:`), dan `test-admin-revisions.cjs` (4 VM `PASS:`).
  - **Edge headless (`msedge.exe`, `BypassSandbox: true` setelah sandbox `ETIMEDOUT`):** `test-admin-revisions.cjs` (4 VM `PASS:` + 6 Edge `PASS:` pada `orders`, `order-detail`, `late-payments` di `1280x900` & `390x900`, termasuk tangkapan layar Pesanan Offline `Sisa kuota dapur: 60 porsi`) dan `test-date-picker.cjs` (1 VM `PASS:` + 8 DOM `PASS:`).
- Berikutnya: lanjutkan audit/eksekusi batch Owner bila disetujui, commit perubahan terverifikasi pada branch kerja, dan perbarui status spreadsheet **Kumpulan REVISI** bila diminta.

## Pembaruan Bar Status `menunggu_validasi` Pelanggan (1 Desember 2026)
- Tujuan: menyelaraskan bar progres `statusProgress('menunggu_validasi')` pada detail riwayat Pelanggan agar menandai tahap `Verifikasi` (`complete = 3`) selama menunggu verifikasi Admin, karena verifikasi Admin langsung mengubah status pesanan ke `diproses` (`complete = 4`).
- Perubahan selesai:
  - `public/pelanggan/assets/customer.js:544` (`@js-fixer`): mengubah `statusProgress(status)` untuk `status === 'menunggu_validasi'` dari `complete = 2` menjadi `complete = 3` (menyorot `'Pesanan'`, `'Pembayaran'`, `'Verifikasi'`); status lain tetap (`menunggu_pembayaran`: 1, `diproses`: 4, `selesai`: 5, `dibatalkan`/`ditolak` tidak berubah).
  - `scripts/pelanggan/test-customer-status-progress.cjs:13` & `scripts/pelanggan/test-customer-revisions-browser.cjs:174-180` (`@status-verifier`): memperbarui ekspektasi `menunggu_validasi` menjadi `['Pesanan', 'Pembayaran', 'Verifikasi']` tanpa melonggarkan asersi lain.
  - Dokumentasi diperbarui (`@docs-updater`): `docs/02-revisi-tugas/rencana-eksekusi-revisi-pelanggan.md`, `docs/00-panduan/peta-kode.md`, `docs/01-spesifikasi/api.md`, dan `docs/00-panduan/HANDOFF.md`.
- Verifikasi yang dijalankan & hasil:
  - `@js-fixer`: `node --check public/pelanggan/assets/customer.js` -> **exit 0**; `git diff --check` -> **exit 0**.
  - `@status-verifier` (setelah edit terakhir):
    - `node --check` (`public/pelanggan/assets/customer.js`, `scripts/pelanggan/test-customer-status-progress.cjs`, `scripts/pelanggan/test-customer-revisions-browser.cjs`) & `git diff --check`: **exit 0**.
    - **7/7 suite Node `.cjs` PASS (exit 0):**
      - `node scripts/pelanggan/test-customer-status-progress.cjs` -> `PASS: bar status riwayat pelanggan mengikuti verifikasi Admin`
      - `node scripts/pelanggan/test-order-cancellation-ui.cjs` -> `PASS: Detail mengikuti izin server, tenggat upload, konfirmasi refund, dan respons tawaran jadwal`
      - `node scripts/pelanggan/test-customer-payment-errors.cjs` -> `PASS: Payment detail/method/QR failures, upload validation/conflict/session/network/JSON, duplicate guard and confirmed upload with failed refresh`
      - `node scripts/pelanggan/test-customer-cart-quantity.cjs` -> `PASS: sisa porsi, batas cart, hapus, total, dan payload checkout`
      - `node scripts/admin/test-quota-ui.cjs` -> `PASS` (`admin.js`, `app.js`, Form Admin, Pergantian tanggal)
      - `node scripts/shared/test-icons.cjs` -> `PASS: 46 aset dan stylesheet cocok; tombol mata mengubah ikon serta label aksesibel`
      - `node scripts/shared/test-date-picker.cjs` -> `PASS: Kalender kabisat, pergantian bulan/tahun, tanggal tidak valid, dan batas min/max`
    - **Browser Edge headless (`msedge.exe`, `BypassSandbox: true` setelah sandbox `ETIMEDOUT`):**
      - `node scripts/pelanggan/test-customer-revisions-browser.cjs "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --payment --progress` -> **exit 0** (`PASS: history 320x900`, `PASS: history 390x900`, `PASS: history 1280x900`; screenshot `1280x900` modal detail riwayat `menunggu_validasi` dengan pill `Verifikasi` tersorot terverifikasi).
      - `node scripts/pelanggan/test-customer-revisions-browser.cjs "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --delivery-time` -> **exit 0** (`PASS: catalog 320x900`, `PASS: catalog 390x900`, `PASS: catalog 1280x900`, `PASS: history 320x900`, `PASS: history 390x900`, `PASS: history 1280x900`).
- Berikutnya: commit perubahan batch Pelanggan pada branch kerja, perbarui status spreadsheet **Kumpulan REVISI** bila diminta, dan jadwalkan batch berikutnya (termasuk perbaikan case-sensitivity `Pattern_Se.Noesa*.png` di `customer.css`/`app.css` untuk deploy Linux).

## Penuntasan Revisi Pelanggan `ada yg kurang` (1 Desember 2026)
- Tujuan: mengaudit dan menuntaskan item Pelanggan berstatus `ada yg kurang` sesuai arahan pengguna (fokus batch 1: Customer Hasil uji coba #4 & #10; Admin Pk.Unggul #1 #1 crosscheck customer dikonfirmasi sudah sesuai dan dikecualikan; item `Perubahan`/`under review`/out-of-scope dipisahkan ke batch berikutnya).
- Hasil audit & keputusan cakupan (`docs/02-revisi-tugas/rencana-eksekusi-revisi-pelanggan.md`):
  - **Already Done:** Customer Hasil uji coba #4 (`statusProgress()` & `statusLabels.menunggu_validasi` di `public/pelanggan/assets/customer.js:531-547, 794-796`, `public/pelanggan/riwayat.php:15`, `test-customer-status-progress.cjs` PASS) dan Admin Pk.Unggul #1 #1 crosscheck customer popups (`customer.js:72-87, 856-900`, `test-order-cancellation-ui.cjs` PASS, dikonfirmasi pengguna sudah aman).
  - **Out-of-scope / temuan batch berikutnya:** `customer.css:162` (`Pattern_se.noesa_Background.png`) dan `app.css:965` (`Pattern_se.noesa.png`) memakai casing huruf kecil yang berbeda dari file di `public/assets/img/` (`Pattern_Se.Noesa_Background.png` & `Pattern_Se.Noesa.png` — berisiko 404 pada Linux/Azure), serta `scripts/pelanggan/test-customer-revisions-browser.cjs:118-119` masih mengecek `Pattern_se.noesa.png` dan `opacity <= .08` (vs `0.40`). Mitra #2 warna tampilan tetap `PENDING` (`KEPUTUSAN-BISNIS-SE.NOESA.md` #14); `Perubahan` #15 tidak terbaca karena `gsheets` prompt izin timeout.
- Perubahan selesai (Customer Hasil uji coba #10):
  - `public/pelanggan/index.php` (`L16-22`): menambah `<section class="catalog-policy catalog-policy--catalog" aria-label="Info pemesanan">` tepat di atas `<section class="date-panel date-panel--delivery">` (`L23`) dengan 3 butir informasi yang diawali `Pemesanan minimal H-7 (7 hari sebelum tanggal pengiriman).`.
  - `public/pelanggan/partials/layout.php` (`L129-135`): menambah butir pertama `Pemesanan minimal H-7 (7 hari sebelum tanggal pengiriman).` pada `.catalog-policy` di `#checkout-dialog` (sebelum `label[for="checkout-date"]`).
  - `public/pelanggan/assets/customer.css` (`L231-233, 2050-2064`): menambahkan `body[data-page="catalog"] .catalog-policy` ke aturan `width: 100%; min-width: 0;` dan gaya `.catalog-policy--catalog` (`margin: 0 0 16px` desktop, `0 0 12px` `@media(max-width:700px)`, latar solid `var(--soft)`).
  - `scripts/pelanggan/test-customer-revisions-browser.cjs` (`L121-133`): menyelaraskan asersi untuk memverifikasi `.catalog-policy--catalog` di halaman `catalog` (sebelum `.date-panel--delivery`, berisi `Pemesanan minimal H-7`) dan `#checkout-dialog .catalog-policy` pada seluruh halaman Pelanggan (sebelum `label[for="checkout-date"]`, berisi `Pemesanan minimal H-7`), tanpa melonggarkan asersi lain.
  - Dokumentasi diperbarui: `docs/02-revisi-tugas/rencana-eksekusi-revisi-pelanggan.md`, `docs/00-panduan/peta-kode.md`, `docs/01-spesifikasi/api.md`, dan `docs/00-panduan/HANDOFF.md`.
- Verifikasi yang dijalankan & hasil:
  - `php -l public/pelanggan/index.php` & `php -l public/pelanggan/partials/layout.php`, `node --check public/pelanggan/assets/customer.js` & `scripts/pelanggan/test-customer-revisions-browser.cjs`, serta `git diff --check`: seluruhnya **exit 0**.
  - **7/7 suite Node `.cjs` PASS (exit 0):** `test-customer-status-progress.cjs`, `test-order-cancellation-ui.cjs`, `test-customer-payment-errors.cjs`, `test-customer-cart-quantity.cjs`, `test-quota-ui.cjs`, `test-icons.cjs`, dan `test-date-picker.cjs`.
  - **Edge headless (`msedge.exe`, `BypassSandbox: true`):** `test-date-picker.cjs` (9/9 PASS `1280/390/320px`), `test-customer-revisions-browser.cjs --delivery-time` (`catalog` & `history` PASS `320x900`, `390x900`, `1280x900`), cek DOM/layout katalog (`1280x900` `scrollWidth=1265`, `policyBottom=361 <= deliveryTop=377`, `policyWidth=1057 === deliveryWidth=1057`; `390x900` `scrollWidth=375`, `policyBottom=304 <= deliveryTop=316`, `policyWidth=347 === deliveryWidth=347`; `320x900` `scrollWidth=305`, `policyBottom=348 <= deliveryTop=360`, `policyWidth=277 === deliveryWidth=277`), serta blok asersi policy `L121-133` PASS pada `catalog`, `history`, dan `notifications` (dengan tangkapan layar desktop `1280x900` & mobile `390x900` terverifikasi oleh `@verifier`).
- Berikutnya: commit/review perubahan batch Pelanggan `ada yg kurang` pada branch kerja, perbarui status spreadsheet **Kumpulan REVISI** untuk Customer Hasil uji coba #4 & #10 bila diminta, dan jadwalkan batch berikutnya (termasuk perbaikan case-sensitivity `Pattern_Se.Noesa*.png` di `customer.css`/`app.css` untuk deploy Linux).

## Implementasi Fase 4, Perbaikan UI Owner, Test Drift, & QA Browser (30 November 2026)
- Tujuan: mengeksekusi Fase 4 dari `docs/02-revisi-tugas/rencana-perbaikan-list-revisi.md` (penyelarasan *test-harness drift*, QA browser desktop/mobile, dan pembaruan dokumen) sekaligus dua revisi UI Owner tambahan (samakan warna logo mobile Owner dengan desktop, dan pindahkan kode produk menjadi `"Kode produk | nama produk"`).
- Perubahan selesai:
  - `public/assets/css/app.css`:
    - Menghapus `filter: brightness(0) invert(1);` dari `body[data-role="owner"] .owner-brand-mark img` (`@media (max-width: 899px)`) sehingga logo mobile Owner memakai warna asli gelap yang sama dengan desktop Owner dan Pelanggan.
    - Menghapus class `.kode` yang tidak terpakai dan menambahkan `min-width: 0` pada `.pr` dan `.pr div` agar tata letak 2 anak (`img` + `div`) pada daftar produk Owner rapi di desktop 2 kolom maupun mobile.
    - Memperketat selektor mobile menjadi `body[data-role="owner"] .app:not(.auth):not(.splash)` (`L2577`) agar `padding-inline: 16px` tetap serasi dengan `.top` (`margin: -14px -16px 14px`) dan bebas overflow horizontal 2px pada viewport `390px` & `320px`.
  - `public/assets/js/app.js`:
    - `PAGES.products()` (`L721-723`): menghapus `<span class="kode">...</span>` di samping foto dan merender judul produk sebagai `<b>${esc(p.kode)} | ${esc(p.nama)}</b>` dengan escaping `esc()`/`Number()` yang aman.
    - `PAGES.detail()` (`L549`): memperbaiki mojibake `Â·` menjadi `·` pada baris menu.
  - `public/admin/api/late-payments.php:88`: memulihkan argumen `$search` pada `late_payment_list($search)` yang sempat hilang pada merge sebelumnya (ditemukan saat menyelaraskan `test-admin-late-payment-search.cjs`).
  - `scripts/`: menyelaraskan 6 skrip uji `.cjs` yang mengalami *harness drift* tanpa melonggarkan asersi:
    - `scripts/admin/test-admin-order-detail.cjs`, `scripts/admin/test-quota-ui.cjs`, `scripts/admin/test-admin-dashboard.cjs`: memperbarui ekstraksi potongan `csrfToken`/`api` dari `admin.js` (plus `addEventListener`/`close`/`confirmDialog` & cek `[data-product]` di `test-quota-ui.cjs`).
    - `scripts/admin/test-holidays.cjs`: memperbarui mock & asersi `confirmDialog` untuk argumen ke-5 `messageHtml` (`.holiday-impact-pill` `ORD-42` & `Siti`).
    - `scripts/admin/test-admin-back-navigation.cjs`: menyesuaikan jumlah call site `orderDetailUrl` di `admin.js` (`6`, sesuai penghapusan `#affected-order-rows` di `24b58f0`).
    - `scripts/admin/test-admin-late-payment-search.cjs`: menyelaraskan asersi SQL `?eligible=1` (`LEFT JOIN pembayaran_terlambat ... LIMIT 50`) dan pesan kosong (`late-payments.js:50`).
  - `docs/02-revisi-tugas/list-revisi.md`, `docs/02-revisi-tugas/rencana-perbaikan-list-revisi.md`, & `docs/00-panduan/HANDOFF.md`: menandai item Fase 1–4.2 selesai terverifikasi (menyisakan deploy Azure dan update spreadsheet eksternal).
- Verifikasi yang dijalankan & hasil (setelah edit kode terakhir):
  - `node --check public/assets/js/app.js`, `php -l` (`public/owner/dashboard.php`, `public/owner/api/dashboard.php`, `public/owner/products.php`, `public/admin/api/late-payments.php`), serta `git diff --check`: seluruhnya **exit 0**.
  - **13/13 skrip uji Node `.cjs` PASS (exit 0):** `test-admin-order-detail.cjs`, `test-quota-ui.cjs`, `test-admin-dashboard.cjs`, `test-holidays.cjs`, `test-admin-back-navigation.cjs`, `test-admin-late-payment-search.cjs`, `test-admin-completed-order-sort.cjs`, `test-customer-payment-errors.cjs`, `test-customer-status-progress.cjs`, `test-customer-cart-quantity.cjs`, `test-order-cancellation-ui.cjs`, `test-icons.cjs`, dan `test-date-picker.cjs`.
  - **QA Browser Edge Headless (`msedge.exe`):**
    - `node scripts/shared/test-date-picker.cjs ".../msedge.exe"`: **9/9 PASS** (`owner 1280px/390px/320px`, `pelanggan 1280px/390px/320px`, `admin 1280px`, `scrollWidth === 390` tanpa overflow).
    - `node scripts/pelanggan/test-customer-revisions-browser.cjs ".../msedge.exe" --auth`: **18/18 PASS** (`login` & `register` `320px–1280px`, pendek & landscape).
    - QA DOM/CSS/Layout simulasi API (`1280x900`, `390x844`, `320x700`): lulus untuk logo Owner desktop/mobile (`filter: "none"`), produk Owner `"Kode | Nama"` tanpa `.kode`/overflow, detail Owner 2 kolom & drawer mobile, dashboard Owner pilih bulan + drill-down, detail/jadwal Admin (`proofUrl`, `DD/MM/YY`, 3 backdrop dialog, `Verifikasi`), dan `F7` Pelanggan (`.payment-load-error` + `#retry-payment` + `#proof-form` tetap aktif).
- Berikutnya: commit perubahan Fase 4 + perbaikan UI Owner dalam Bahasa Indonesia jika diminta, lalu update status spreadsheet **Kumpulan REVISI** setelah izin CLI `gsheets` disetujui (atau secara manual) dan ikuti checklist deploy Azure.

## Implementasi Fase 3 & Drill-down Grafik Owner (30 November 2026)
- Tujuan: mengeksekusi Fase 3 dari `docs/02-revisi-tugas/rencana-perbaikan-list-revisi.md` (filter tren Owner pilih bulan lalu tanggal dan perbaikan whitespace grid + drawer mobile detail pesanan Owner) serta menambahkan filter berlapis (*drill-down* klik batang grafik) di Dashboard Owner setelah pull `origin/dev` (`5bb8f0a`, tanpa konflik dengan Fase 1–2).
- Perubahan selesai:
  - `public/owner/dashboard.php` (Fase 3.1 `D42`, `F45` + drill-down): menambah pemilih bulan & tahun (`#filter-month`, `#filter-year` dalam `.trend-filters` / `.month-filter-group`), mengunci batas `minDate`/`maxDate` Flatpickr dalam bulan terpilih (maksimal hari ini WIB untuk bulan berjalan, `#btn-today` disembunyikan pada bulan lampau), mereset rentang saat bulan berubah, menampilkan error HTTP 422 secara aman, serta menambahkan interaksi klik/Enter/Spasi pada batang `.chart-col` (`selectedBarDate`, `AbortController` + `latestRequestSeq`, `#chart-selection-bar` + `#btn-reset-selection`, serta label dinamis `#hLabel` & `#tot`) agar grafik rentang tetap utuh sambil menampilkan rincian tanggal terpilih. Label `PENDAPATAN /Hari` & `KUANTITAS PAX` tetap dipertahankan (`KEPUTUSAN-BISNIS-SE.NOESA.md` #13 `PENDING`).
  - `public/owner/api/dashboard.php` (Fase 3.1 + drill-down): menambah `owner_dashboard_validate_custom_range()` (format `YYYY-MM-DD`, `start_date <= end_date`, dan bulan `Y-m` identik) dan `owner_dashboard_validate_selected_date()` (opsional `selected=YYYY-MM-DD` dalam `[start_date, end_date]`, zona `Asia/Jakarta`, HTTP `422` jika invalid/di luar rentang). `$chart` serta `start`/`end` tetap memakai rentang penuh, sementara `$currentSummary`, `$items`, `$categories`, `$top`, dan `$growth` (`selected - 1 day`) mengikuti `selected` saat aktif; `require_owner()` dan mode `period=today|week|month` tetap terjaga.
  - `docs/01-spesifikasi/api.md`: memperbarui kontrak `GET owner/api/dashboard.php` untuk aturan satu bulan (`Y-m`), parameter opsional `selected=YYYY-MM-DD`, dan respons `422`.
  - `public/assets/css/app.css` & `public/assets/js/app.js` (Fase 3.2 `B43`, `F50` + CSS grafik): menghapus `body[data-page="detail"] .nav { display: none; }` dari `@media (max-width: 480px)` di `app.css`, mengelompokkan kartu `PAGES.detail()` (`app.js:574-579`) ke dua kolom `.detail-col` (`>= 900px` di `app.css:2057-2066`), serta memperbarui `.chart-container`/`.chart-col`/`.chart-bar` di `app.css` untuk scroll horizontal mobile (`min-width: 32px`), `touch-action: manipulation`, `:focus-visible`, `.is-loading`, dan highlight `.chart-col.selected`. `public/owner/order-detail.php` tidak perlu diubah.
  - `docs/02-revisi-tugas/rencana-perbaikan-list-revisi.md` & `docs/00-panduan/HANDOFF.md`: memperbarui status Fase 3 & tambahan drill-down.
- Verifikasi yang dijalankan & hasil:
  - `php -l public/owner/dashboard.php`, `php -l public/owner/api/dashboard.php`, `node --check public/assets/js/app.js`, cek sintaks JS inline `public/owner/dashboard.php` (`vm.Script`), dan `git diff --check`: seluruhnya **exit 0**.
  - Uji unit PHP non-DB sementara (`owner_dashboard_validate_selected_date` + stub query endpoint): **25/25 PASS** (skrip sementara sudah dihapus).
  - `node scripts/shared/test-icons.cjs`, `node scripts/shared/test-date-picker.cjs`, `node scripts/admin/test-admin-completed-order-sort.cjs`, `node scripts/pelanggan/test-customer-payment-errors.cjs`, `node scripts/pelanggan/test-customer-status-progress.cjs`, `node scripts/pelanggan/test-customer-cart-quantity.cjs`, dan `node scripts/pelanggan/test-order-cancellation-ui.cjs`: seluruhnya **PASS (exit 0)**.
  - Belum dilakukan: penyesuaian *test-harness drift* dan QA browser desktop/mobile di **Fase 4**, serta pembaruan status spreadsheet **Kumpulan REVISI** (menunggu persetujuan eksekusi CLI `gsheets`).
- Berikutnya: setelah commit Fase 3 selesai, lanjut ke **Fase 4** (perbaikan *test-harness drift* dan verifikasi browser desktop/mobile) dan sinkronisasi spreadsheet bila diminta.

## Implementasi Fase 2 perbaikan list-revisi.md (30 November 2026)
- Tujuan: mengeksekusi Fase 2 dari `docs/02-revisi-tugas/rencana-perbaikan-list-revisi.md` (format tanggal libur `DD/MM/YY`, backdrop close 3 dialog Admin tersisa, dan konsistensi istilah `Verifikasi`) tanpa mengubah enum DB, tab key, atau action API.
- Perubahan selesai:
  - `public/admin/assets/admin.js`:
    - Fase 2.1 (`D26`): menambah helper `shortDate(ymd)` (baris 250–253) untuk mengonversi `YYYY-MM-DD` menjadi `DD/MM/YY` dengan fallback aman, dan menerapkannya pada `loadHolidays()` (baris 229). Teks konfirmasi dialog simpan libur tetap dipertahankan.
    - Fase 2.2 (`B7`): memasang listener klik backdrop satu kali saat inisialisasi pada `#holiday-dialog` (`schedulesPage()`, baris 266–269) serta `#reject-order-dialog` dan `#reschedule-order-dialog` (`orderDetail()`, baris 1285–1290) dengan `if (event.target === dialog) dialog.close()`. Penutupan `#reject-order-dialog` via backdrop memicu `onClose` sehingga Promise menolak aksi (`null`) tanpa memanggil API penolakan.
    - Fase 2.3 (`F35`): mengganti sisa label UI Admin `'Menunggu validasi'` (baris 456), `'Tidak ada pesanan yang menunggu validasi.'` (baris 465), dan `'VALIDASI QRIS'` (baris 1203) menjadi `'Verifikasi'`, sambil mempertahankan `'menunggu_validasi'`, tab key `'validasi'`, dan action `'validate'`.
  - `public/assets/js/app.js` (Fase 2.3 `F35`): mengganti `"VALIDASI PEMBAYARAN"` (baris 531), `"Validasi Pembayaran"` (baris 620), `"Validasi pembayaran pesanan ini? Status akan berubah menjadi Diproses."` (baris 622), dan `"Ya, Validasi"` (baris 624) menjadi `Verifikasi`, sambil mempertahankan `'menunggu_validasi'` dan `"validate"`.
  - `docs/02-revisi-tugas/rencana-perbaikan-list-revisi.md` & `docs/00-panduan/HANDOFF.md`: memperbarui status Fase 2 menjadi selesai pada kode & uji Node.
- Verifikasi yang dijalankan & hasil:
  - `node --check public/admin/assets/admin.js`, `node --check public/assets/js/app.js`, dan `git diff --check`: seluruhnya **exit 0**.
  - `node scripts/shared/test-icons.cjs`, `node scripts/admin/test-admin-completed-order-sort.cjs`, `node scripts/pelanggan/test-customer-status-progress.cjs`, `node scripts/pelanggan/test-customer-cart-quantity.cjs`, dan `node scripts/pelanggan/test-order-cancellation-ui.cjs`: seluruhnya **PASS (exit 0)**.
  - Belum dilakukan: commit Fase 2, verifikasi browser live untuk dialog/tabel Admin & label Owner, pengerjaan **Fase 3** (UI/UX Owner yang menunggu konfirmasi/revisi Mitra per `AGENTS.md`), serta penyesuaian test harness di **Fase 4.1**.
- Catatan repo: branch `feature/perbaikan-ui-pelanggan` (`ahead 4` dari commit Fase 1+docs: `b6623ea`, `0b9fd31`, `2a9081a`, `1c9d79a`); `AGENTS.md` tetap untracked di working tree karena `.gitignore:40`, dan penghapusan pra-ada `Se.Noesa-Ikon-Semua-Role.figcraft` dibiarkan tidak tersentuh.
- Berikutnya: commit Fase 2 per fitur bila diminta, atau konfirmasi apakah **Fase 3** (revisi Owner) sudah disetujui Mitra untuk dikerjakan, lalu lanjut **Fase 4** (perbaikan test drift & QA browser).

## Implementasi Fase 1 perbaikan list-revisi.md (30 November 2026)
- Tujuan: mengeksekusi Fase 1 dari `docs/02-revisi-tugas/rencana-perbaikan-list-revisi.md` (3 bug prioritas tinggi pada Admin, Pelanggan, dan Owner) tanpa mengubah `.env`, test harness, maupun item keputusan terbuka `PENDING`.
- Perubahan selesai:
  - `public/admin/assets/admin.js` (Fase 1.1): mengubah `proofUrl` saat `o.bukti_bayar` terisi menjadi `` `api/proof.php?order=${Number(o.id)}` `` dan mempertahankan fallback `<div class="proof-empty">` saat kosong.
  - `public/pelanggan/assets/customer.js` (Fase 1.2): membungkus `api('api/payment-methods.php')` di `openHistoryDetail(id)` dengan `try/catch` lokal + validasi `Array.isArray(paymentData?.items)`, merender pesan error lokal `.payment-load-error` (`"Metode pembayaran belum dapat dimuat..."`) tanpa memblokir ringkasan maupun `#proof-form`, mengaktifkan `#retry-payment` saat `paymentError` bernilai `true`, serta menjaga akses `window.snoesaContact` dan `paymentCountdownInterval` agar kompatibel dengan VM uji.
  - `public/assets/js/app.js` (Fase 1.3): menghapus `PAGES.dashboard()` lama beserta helper tak terpakai `short()` dan `countUp()` (menghilangkan race condition `api/dashboard.php?period=today` serta teks `"Botol minuman"`, `"KUANTITAS PAX"`, dan mojibake). `public/owner/dashboard.php` (`KUANTITAS PAX`) tidak diubah karena bersinggungan dengan `KEPUTUSAN-BISNIS-SE.NOESA.md` #13 (`PENDING`).
  - `docs/02-revisi-tugas/rencana-perbaikan-list-revisi.md` & `docs/00-panduan/HANDOFF.md`: memperbarui status Fase 1 menjadi selesai diterapkan pada kode.
- Verifikasi yang dijalankan & hasil:
  - `node --check` pada `public/admin/assets/admin.js`, `public/pelanggan/assets/customer.js`, `public/assets/js/app.js` serta `git diff --check`: semuanya lulus (exit 0).
  - `node scripts/pelanggan/test-customer-payment-errors.cjs`, `node scripts/admin/test-admin-completed-order-sort.cjs`, `node scripts/pelanggan/test-customer-status-progress.cjs`, `node scripts/pelanggan/test-customer-cart-quantity.cjs`, `node scripts/pelanggan/test-order-cancellation-ui.cjs`, dan `node scripts/shared/test-icons.cjs`: seluruhnya **PASS** (exit 0).
  - `node scripts/admin/test-admin-order-detail.cjs`: asersi baris 83–218 (termasuk baris 142 `api/proof.php?order=42`) **PASS**, namun keluar dengan kode 1 di baris 234 (`ReferenceError: csrfToken is not defined` di `uploadDispatchPhoto`) akibat *pre-existing test-harness drift* di baris 12 (`'// Token CSRF dari meta tag layout'`).
  - Belum dilakukan: verifikasi browser live untuk dashboard Owner (`owner/dashboard.php`), detail Admin/Pelanggan, serta Fase 2–4 dari rencana.
- Catatan keputusan pengguna: halaman Notifikasi (`menu-notifications`) tetap dipertahankan apa adanya karena dampak penghapusannya belum sepenuhnya dipetakan.
- Berikutnya: lanjutkan ke **Fase 2** (Admin minor & konsistensi istilah `Verifikasi`) dan/atau penyesuaian test harness di **Fase 4.1**, serta verifikasi browser desktop/mobile.

## Plan perbaikan list-revisi.md (29 November 2026)
- Tujuan: menyusun rencana implementasi dari `docs/02-revisi-tugas/list-revisi.md` dengan memisahkan item yang sudah selesai dari item yang masih perlu dikerjakan berdasarkan kode aktual.
- Hasil: `docs/02-revisi-tugas/rencana-perbaikan-list-revisi.md` selesai disusun dan diverifikasi oleh swarm (audit Admin, Pelanggan, Owner, penyusunan plan, dan verifikasi kode/test/`AGENTS.md`).
  - **Dilewati (sudah ada/lulus):** backend `public/admin/api/proof.php`; `F7` Pelanggan untuk `try/catch` detail, fallback QRIS, placeholder kosong, dan handler upload; `B7` backdrop close pada `#product-dialog`, `#offline-order-dialog`, `#app-confirm-dialog`, `#mn-detail-dialog`, `#mn-create-dialog`; sebagian besar label `F35` yang sudah memakai `Verifikasi`; definisi `payment-expiration-worker` di `compose.yaml`; serta 4 suite regresi yang sudah PASS (`test-admin-completed-order-sort.cjs`, `test-customer-status-progress.cjs`, `test-customer-cart-quantity.cjs`, `test-order-cancellation-ui.cjs`).
  - **Masih perlu dikerjakan (Fase 1–4):** `proofUrl` Admin (`admin.js`), `try/catch` `api/payment-methods.php` & `#retry-payment` Pelanggan (`customer.js`), hapus `PAGES.dashboard()` di `app.js` (dengan catatan `KUANTITAS PAX` di `owner/dashboard.php` bersinggungan dengan `KEPUTUSAN-BISNIS-SE.NOESA.md` #13 `PENDING`), format tanggal `DD/MM/YY` libur + 3 dialog `B7` tersisa + sisa label `F35` (`admin.js` & `app.js`), serta filter bulan-lalu-tanggal dan layout/mobile `.nav` Owner (menunggu konfirmasi desain Mitra per `AGENTS.md`).
  - **Test:** `test-admin-order-detail.cjs` (FAIL L142) dan `test-customer-payment-errors.cjs` (FAIL L53) mengonfirmasi bug produksi; `test-holidays.cjs` (FAIL L132) dan `test-quota-ui.cjs` (FAIL L33) gagal karena *pre-existing test-harness drift*.
- Berikutnya: eksekusi implementasi bertahap dari `docs/02-revisi-tugas/rencana-perbaikan-list-revisi.md` setelah konfirmasi keputusan terbuka yang relevan.

## Pembaruan AGENTS.md (29 November 2026)
- Tujuan: menyelaraskan `AGENTS.md` di root repositori dengan struktur folder dokumentasi, spesifikasi, konfigurasi, serta status keputusan terbaru.
- Perubahan selesai:
  - `AGENTS.md`: memperbarui urutan baca ke `docs/00-panduan/HANDOFF.md`, `docs/00-panduan/peta-kode.md`, `docs/00-panduan/gaya-kode.md`, `docs/01-spesifikasi/aturan-bisnis.md`, `docs/01-spesifikasi/api.md`, `docs/01-spesifikasi/database.md`, dan `docs/02-revisi-tugas/` (serta mencatat bahwa `.opencode/revisi.md` tidak ada dan indeks dokumen ada di `docs/README.md`).
  - Menyelaraskan aturan bisnis (merek `se.noesa` huruf kecil, minimal 4 porsi, kuota default 50 porsi/produk dengan kapasitas dapur 80% dan batas minimum pemakaian aktif, minimal H+7), rincian teknologi (Bootstrap belum dimuat di branch aktif, lokasi CSS/ikon/date-picker saat ini, `composer.json`), daftar kunci `.env` dari `config/config.php` (`DB_*`, `ADMIN_WHATSAPP`, `INSTAGRAM_URL`, `TIKTOK_URL`, `SMTP_*`), catatan ledger migrasi paralel & larangan menjalankan `database/schema.sql` pada DB berisi data, serta referensi `docs/05-keputusan-bisnis/KEPUTUSAN-BISNIS-SE.NOESA.md`.
  - Memperbarui `## 3. Keputusan terbuka` (kuota harian sudah diimplementasikan, format upload aktif JPG/PNG/WebP maks. 2 MB; yang masih terbuka antara lain keputusan pemilik/mitra `PENDING`, rename `pesanan.pax`, cara muat Bootstrap, nasib CSS custom, dan pengaktifan SMTP/PIC lupa password) serta memperbarui path `docs/00-panduan/HANDOFF.md` di bagian Handoff.
- Status & catatan: hanya dokumentasi (`AGENTS.md` dan `docs/00-panduan/HANDOFF.md`) yang diubah pada branch `feature/perbaikan-ui-pelanggan`; belum commit/push. Perhatikan juga masih ada `docs/revisi-halaman-owner.md` di root `docs/` yang belum dipindahkan karena di luar cakupan permintaan.
- Berikutnya: lanjutkan verifikasi DB uji terisolasi untuk kuota atau tugas fitur berikutnya sesuai arahan pengguna.

## Implementasi auth mobile penuh dan batas kuota terpakai (27 November 2026)
- Tujuan: menerapkan Tahap 1–3 dari `docs/02-revisi-tugas/rencana-auth-mobile-dan-batas-kuota.md` agar halaman `login` dan `register` mobile (`< 760px`) tampil penuh layar secara rata tanpa bingkai luar atau sudut putih menimpa hero, serta mencegah Admin menyimpan kuota efektif produk di bawah porsi pesanan aktif pada tanggal terdampak (mis. terpakai 40: 39 ditolak HTTP 409, 40 diterima) tanpa mengubah pesanan lama.
- Perubahan selesai:
  - `public/assets/css/app.css`: aturan `@media (max-width: 759px)` khusus `body[data-page="login"]` dan `body[data-page="register"]` untuk `.app.auth` selebar/setinggi viewport (`100vh`/`100dvh`), tanpa margin/border/radius/shadow luar, `#fff` body, `.sheet` rata (`margin-top: 0`, `border-radius: 0`), safe-area padding, serta penyesuaian `.auth-logo` mobile (`height: 168px; width: auto; top: auto; right: max(clamp(36px, 12vw, 110px), env(safe-area-inset-right));` agar tergeser lebih ke arah tengah dari tepi kanan tanpa bertabrakan dengan `.hello` pada `320px`, dengan `bottom: 24px` pada `login` agar sejajar bawah `"Welcome to se.noesa"` dan `bottom: 12px` pada `register` agar muat di `.hero.short`); penyesuaian `< 360px` dan layar pendek `max-height: 560px` (`.auth-logo` `112px` dengan `bottom: 18px` pada `login`, `92px` dengan `bottom: 14px` pada `register`), sementara layout desktop dua kolom `>= 760px` beserta logo tengah dan `max-height: 540px` dipertahankan.
  - `scripts/pelanggan/test-customer-revisions-browser.cjs`: opsi `--auth` dan perluasan cek auth pada lebar `320, 390, 430, 431, 759, 760, 1280` (`900px` tinggi), `390x480`, dan `844x390`; pada mobile (`innerWidth < 760` dan `innerHeight > 560`) juga memeriksa tinggi `.auth-logo` `160..200px`, kesejajaran bawah dengan `.hello` (`<= 6px`), dan tidak menimpa teks secara horizontal.
  - `app/daily-quota.php`: menambah `daily_quota_product_usage_by_date()`, `daily_quota_find_usage_conflict()`, dan `daily_quota_conflict_payload()` berbasis `daily_reserved_clause('p')` dan `(p.tgl_kirim AT TIME ZONE 'Asia/Jakarta')::date`.
  - `public/admin/api/products.php`: membungkus simpan dalam transaksi; saat `$id > 0` mengambil `daily_quota_lock_tables()`, mengecek tanggal tanpa override via `daily_quota_find_usage_conflict(..., false)` sebelum `UPDATE` atau `move_uploaded_file()`, menolak HTTP 409 (`error`, `tanggal`, `terpakai`, `minimum_kuota`), serta me-rollback dan menghapus upload baru saat gagal.
  - `public/admin/api/kuota-harian.php`: memakai `daily_quota_lock_tables()` untuk `save`, `reset`, dan `delete` (dengan `FOR UPDATE OF k`), memeriksa konflik pemakaian secara atomik untuk seluruh rentang/baris sebelum menulis, dan mengembalikan HTTP 409 saat terjadi konflik.
  - `public/admin/assets/admin.js`: handler `[data-delete-kuota]` di `loadKuotaHarian()` kini mengosongkan dan menulis pesan error API ke `#product-error` di samping `toast()`.
  - `scripts/admin/test-quota-api.php`: menambah tabel TEMP (`tanggal_libur_operasional`, `pesanan`, `detail_pesanan`), dukungan `SENOESA_TEST_PGPORT`, quoting `session.save_path` aman Windows, dan fixture uji batas 40 porsi + atomisitas rentang.
  - Dokumentasi diperbarui: `docs/01-spesifikasi/aturan-bisnis.md`, `docs/01-spesifikasi/api.md`, `docs/01-spesifikasi/database.md`, `docs/00-panduan/peta-kode.md`, `docs/00-panduan/HANDOFF.md`. Tidak memerlukan migrasi skema baru.
- Verifikasi yang dijalankan & hasil:
  - `node scripts/pelanggan/test-customer-revisions-browser.cjs "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --auth`: **18/18 PASS** (`login` dan `register` pada `320x900`, `390x900`, `430x900`, `431x900`, `759x900`, `760x900`, `1280x900`, `390x480`, `844x390`). Percobaan ulang dengan Chrome headless gagal karena proses GPU crash; catatan sebelumnya menyebut suite penuh tanpa `--auth` berhenti di kasus pra-ada `catalog 320px` (`FAIL: Pola rendah opacity tersedia` pada `public/pelanggan/assets/customer.css`).
  - `php -l` pada `app/daily-quota.php`, `public/admin/api/products.php`, `public/admin/api/kuota-harian.php`, `scripts/admin/test-quota-api.php`: lulus tanpa error sintaks.
  - `node --check public/admin/assets/admin.js` dan `node --check scripts/pelanggan/test-customer-revisions-browser.cjs`: lulus (exit 0).
  - `git diff --check`: lulus (exit 0).
  - `php scripts/admin/test-quota-api.php` (dengan `SENOESA_TEST_PGPORT=55433`): **4/4** uji subproses `--role-check` (`pelanggan` dan `owner` ditolak `401 Unauthorized` pada `products` dan `kuota-harian`) lulus; asersi fixture tabel TEMP PostgreSQL belum dapat dijalankan karena koneksi ke `127.0.0.1:55433` ditolak. Percobaan sebelumnya juga mencatat blokir TCP sandbox (`0x0000271D/10013`) dan `initdb.exe` (`Illegal System DLL Relocation`). `.env` dan database aplikasi tidak dibaca atau diubah.
- Review kuota menemukan ID edit negatif dapat masuk jalur insert; `products.php` kini menolak ID negatif dengan HTTP 422, dan fixture `test-quota-api.php` mencakup kasus tersebut. Pemeriksaan inti default/override/reset/delete dan lock tidak menemukan penghalang lain pada review sumber.
- Catatan status repo: `.opencode/revisi.md` tidak ada pada checkout ini sehingga tidak ada item yang dicentang. Branch aktif `feature/perbaikan-ui-pelanggan`; perbaikan auth mobile sudah di-commit sebagai `e4bedae`, perbaikan kuota belum di-commit/merge ke `dev` pada saat catatan ini ditulis. Berikutnya saat PostgreSQL uji terisolasi tersedia: jalankan `php scripts/admin/test-quota-api.php` terhadap DB uji untuk mengeksekusi seluruh fixture tabel TEMP 40 porsi.

## Rencana auth mobile penuh dan batas kuota terpakai (27 November 2026)
- Pengguna meminta rencana untuk dua masalah; implementasi belum dilakukan. Dokumen: `docs/02-revisi-tugas/rencana-auth-mobile-dan-batas-kuota.md`.
- Keputusan tampilan: login/register di bawah 760 px memenuhi layar tanpa bingkai luar atau lengkungan putih yang menimpa hero; desktop dua kolom tetap. Keputusan kuota: Admin tidak boleh menyimpan kuota efektif produk di bawah porsi aktif pada tanggal terdampak; 39 ditolak bila terpakai 40, 40 diterima. Jalur default, override rentang, reset, dan delete perlu dijaga atomik.
- Sumber saat ini masih mengizinkan penurunan di bawah pemakaian; aturan bisnis/database perlu diperbarui saat implementasi. Rencana belum diuji di browser atau PostgreSQL. `.opencode/revisi.md` tidak ada pada checkout ini. Berikutnya saat diminta: buat branch fitur dari `dev`, implementasi, uji, lalu review perubahan kuota.

## Pemeriksaan bingkai putih login/register mobile (27 November 2026)
- Pertanyaan pengguna: penyebab area seperti border putih pada login dan register mobile. Pemeriksaan sumber menemukan `.sheet` berlatar putih, `border-radius: 40px 40px 0 0`, dan `margin-top: -30px` di `public/assets/css/app.css`, sehingga panel formulir menimpa bagian bawah hero berpola dan membentuk tepi putih melengkung. Selain itu `.app` memakai `max-width: 430px` hingga breakpoint desktop 760px; pada viewport 431–759px wadah auth lebih sempit dari layar.
- Tidak ada perubahan CSS atau uji render browser pada tugas penjelasan ini. Bila pengguna meminta perbaikan, pastikan dulu bagian tepi yang dimaksud lewat tangkapan layar atau ukuran viewport, lalu periksa 390px dan lebar 431–759px.

## Rencana pemilihan jam pengiriman Pelanggan (26 November 2026)
- Selesai pada kode: form Data pemesanan memiliki input waktu native berlabel WIB dengan nilai awal `12:00`; `FormData` mengirim jam yang dipilih. Kartu dan detail riwayat menampilkan tanggal beserta jam WIB, sedangkan data lama tanpa tanggal menampilkan `-`.
- Rencana ada di `docs/02-revisi-tugas/rencana-pemilihan-jam-pengiriman-pelanggan.md`. Fixture Edge `--delivery-time` lulus pada 320, 390, dan 1280 piksel untuk nilai awal, jam pilihan `16:30`, payload, pembukaan ulang dialog, riwayat, perubahan tanggal, dan data tanpa tanggal. PHP/JavaScript lint serta `git diff --check` lulus.
- API dan skema sudah mendukung `waktu_kirim` serta `tgl_kirim` Asia/Jakarta; tidak diubah. PostgreSQL uji di `127.0.0.1:55432` sebelumnya menolak koneksi, sehingga penyimpanan end-to-end database belum diverifikasi pada tugas ini.

Rencana hitung mundur bukti bayar ada di `docs/02-revisi-tugas/rencana-tenggat-bukti-pembayaran.md`. API GET/POST sekarang membatasi satu jam hanya pada unggah pertama, mengizinkan ganti bukti selama `menunggu_validasi`, dan menutupnya saat `diproses`. Timer detail berhenti saat upload berhasil dan tidak muncul lagi pada status menunggu validasi. Uji UI Node lulus; fixture Edge lulus pada lebar 320, 390, dan 1280 piksel untuk timer sebelum/sesudah upload dan setelah muat ulang. PHP lint, JS syntax, dan diff check lulus. Reviewer memeriksa balapan upload/validasi dan tidak menemukan penghalang. Uji PostgreSQL terisolasi belum berjalan karena 127.0.0.1:55432 menolak koneksi. Uji `scripts/pelanggan/test-customer-payment-errors.cjs` masih gagal pada kasus metode pembayaran `gagal` yang sudah ada. Belum ada uji API/database nyata atau dua koneksi bersamaan.

## Rencana bar status detail riwayat Pelanggan (26 November 2026)
- Tujuan tercapai pada kode: `statusProgress()` di `public/pelanggan/assets/customer.js` menandai hanya Pesanan dan Pembayaran untuk `menunggu_validasi`; Verifikasi baru ditandai saat status `diproses`. Badge `Menunggu verifikasi` dan transisi API tetap.
- Rencana ada di `docs/02-revisi-tugas/rencana-status-pembayaran-riwayat-pelanggan.md`. Uji `node scripts/pelanggan/test-customer-status-progress.cjs` lulus untuk enam status. Fixture Edge `node scripts/pelanggan/test-customer-revisions-browser.cjs <edge> --payment --progress` lulus pada 320, 390, dan 1280 piksel. Pemeriksaan sintaks dan `git diff --check` lulus.
- Review agent tidak menemukan masalah pada perubahan produksi. Uji browser memakai respons fixture; POST Admin dan PostgreSQL nyata belum diuji. Suite browser penuh masih gagal pada kasus `method-error` lama dengan pesan `Offline`; Chrome headless crash/timeout. `.opencode/revisi.md` tidak ditemukan, jadi tidak ada item yang dicentang.
- Langkah berikutnya bila lingkungan uji aplikasi tersedia: verifikasi upload Pelanggan dan validasi Admin pada pesanan uji terisolasi. Tidak ada perubahan API/skema atau `.env`.

## Lokasi file rencana revisi (26 November 2026)
- Aturan baru di `AGENTS.md`: semua plan revisi/perbaikan fitur disimpan di `docs/02-revisi-tugas/`; plan yang tersisa di root `docs/` harus segera dipindahkan beserta referensinya.
- Enam file `rencana-*.md` dipindahkan: bug libur/pesanan, navigasi kembali Admin, penolakan/reschedule, popup B7, revisi Pelanggan tersisa, dan scroll/animasi Pelanggan. Referensi pada dokumen terkait diperbarui; isi rencana dipertahankan.
- Perubahan ini hanya penataan dokumentasi. Perubahan lokal kode Admin dan dokumentasi dari tugas sebelumnya dipertahankan; tidak commit/push. Tidak ada percobaan pemindahan gagal; pemeriksaan file/tautan dan diff dilakukan sebelum penutupan tugas.

## Revisi popup B7 (26 November 2026)
- `public/admin/assets/admin.js` kini menutup `#product-dialog` dan `#offline-order-dialog` saat klik tepat pada elemen backdrop `<dialog>`; klik panel/form tidak menutup. Ini mencakup tambah/edit produk dan pesanan offline.
- Peta kode dan `docs/02-revisi-tugas/rencana-revisi-b7-popup.md` diperbarui. Perlu jalankan pemeriksaan sintaks/tes, kemudian cek browser Admin desktop/mobile bila sesi login tersedia. Status spreadsheet jangan ditandai selesai sebelum seluruh kasus tervalidasi.
- Tidak mengubah API atau database; `.env` tidak dibaca.

## Rencana revisi B7 popup (26 November 2026)
- Perbaikan diterapkan di `public/admin/assets/admin.js`: dialog produk dan pesanan offline menutup pada klik backdrop, tanpa menutup saat klik di dalam panel. Peta kode dan rencana diperbarui.
- `node --check public/admin/assets/admin.js` dan `git diff --check` lulus. Browser login langsung belum diuji; status spreadsheet tetap menunggu verifikasi browser.
- Tidak ada perubahan API/database; `.env` tidak dibaca.

## Error halaman Pesanan Admin (26 November 2026)
- `ordersPage()` mencoba mengatur `.hidden` pada `#late-payment-view`, tetapi elemen itu tidak ada di `public/admin/orders.php`. Assignment kini dijaga agar halaman Pesanan tidak crash saat filter disinkronkan.
- `node --check public/admin/assets/admin.js` dan `git diff --check` lulus. Jalur tampilan pembayaran terlambat perlu verifikasi tersendiri karena renderer juga merujuk elemen tersebut; browser/database belum diperiksa.

## Penyederhanaan tawaran dan informasi refund pelanggan (24 November 2026)
- Commit terakhir `a1122a9 fix: surface holiday orders and late payment search` berisi 19 file: peringatan/pratinjau pesanan terdampak libur dan UI tawaran Admin, pencarian pesanan belum dicatat serta rekonsiliasi pembayaran terlambat, transport FormData, dokumentasi, dan fixture UI. Commit itu tidak berisi perubahan UI refund terbaru.
- Pengguna mengonfirmasi kontak WhatsApp dan kanal sosial harus tampil pada bagian Refund setelah pelanggan menolak tawaran jadwal. Panel tawaran aktif diringkas menjadi batas respons, catatan singkat transfer, dan tombol keputusan; kontak lengkap ditempatkan setelah penolakan.
- `customer.js` mengenali tawaran `ditolak` pada pesanan `dibatalkan` dan memakai pola `payment-expired-notice` untuk kode pesanan, bukti transfer, WhatsApp Admin, dan kanal sosial. Pesan tenggat unggah bukti tidak dipakai pada kondisi penolakan tawaran. Nomor kontak tetap berasal dari konfigurasi layout, tidak di-hardcode. CSS hanya mengatur jarak dan teks ringkas.
- Perubahan UI refund, pratinjau libur berbentuk pil, serta pembaruan docs/handoff setelah commit masih di working tree branch `fix/fitur-admin`. Branch saat ini ahead 1 dan behind 3 dari `origin/dev`; belum sinkron, commit lanjutan, merge, atau push. `node --check public/pelanggan/assets/customer.js` dan `git diff --check` lulus; render browser belum diperiksa. `.env` tidak dibaca atau diubah.

## Implementasi bug Admin: libur dan pembayaran terlambat (24 November 2026)
- Branch aktif `fix/fitur-admin` dibuat dari `origin/dev` 8470f13; rencana ada di `docs/02-revisi-tugas/rencana-bug-libur-pesanan.md`. Perubahan plan/handoff lokal dari sesi sebelumnya dipertahankan. Belum merge/push.
- GET `admin/api/holidays.php` kini memuat pesanan aktif yang tanggal kirim WIB-nya berada dalam rentang libur. Halaman Jadwal menampilkan antrean dan tautan detail, termasuk pesanan offline untuk tindak lanjut manual. Detail Admin menampilkan status tawaran, mengirim satu tanggal/alasan lewat dialog, dan menjeda kontrol produksi saat tawaran menunggu. Navigasi kembali dari detail ke Jadwal diizinkan.
- Pencarian pembayaran terlambat dibagi dua: tab Pesanan mencari catatan rekonsiliasi yang sudah ada dan, saat kata kunci diisi, pesanan batal yang belum dicatat; form Pembayaran Terlambat mencari calon pesanan sebelum batas 100 opsi. Hasil tab yang belum dicatat menaut ke form dengan kode pencarian terisi; respons dua GET disaring agar satu pesanan tidak tampil ganda saat catatan dibuat di sela pemuatan. Query memakai parameter PDO. Helper API Admin kini mempertahankan `FormData` dan membiarkan browser menetapkan multipart boundary, sehingga bukti benar-benar terkirim; POST JSON tetap bekerja. Pesanan lama tidak dihidupkan kembali.
- Lulus: `test-holidays.cjs`, `test-admin-order-detail.cjs`, `test-admin-back-navigation.cjs`, `test-admin-late-payment-search.cjs`, `test-admin-dashboard.cjs`, `test-quota-ui.cjs`, `test-admin-completed-order-sort.cjs`; lint PHP enam file dan sintaks JS dua file. Reviewer menemukan masalah multipart dan mobile, keduanya diperbaiki; review ulang tidak menemukan blocker. Dokumentasi peta kode, API, database, aturan bisnis diselaraskan.
- Belum: transaksi PostgreSQL terisolasi, browser login desktop/mobile, penerapan/status migrasi 022/026, dan status scheduler aplikasi. `.env` tidak dibaca atau diubah; database aplikasi dan job `--apply` tidak disentuh. `.opencode/revisi.md` tidak tersedia di checkout ini. Uji lama `test-order-cancellation-ui.cjs` dan `test-admin-cancellation-list.cjs` dilaporkan reviewer gagal karena fixture yang tidak menyediakan elemen countdown/global window; tidak diubah dalam cakupan ini.
- Langkah berikutnya: verifikasi migrasi lewat ledger secara baca saja dan jalankan suite PostgreSQL pada database uji terisolasi, lalu cek tampilan browser serta alur pelanggan accept/reject dan pencatatan bukti. Periksa scheduler kedaluwarsa dengan inventaris/dry-run sebelum aktivasi pada lingkungan aplikasi.

## Tambahan plan: pembayaran terlambat tidak ditemukan (24 November 2026)
- Pengguna menambahkan kasus pelanggan sudah transfer tetapi tidak mengunggah bukti sebelum tenggat. Hanya plan `docs/02-revisi-tugas/rencana-bug-libur-pesanan.md` yang diperluas; tidak ada perubahan aplikasi, job, migrasi, atau database.
- Temuan sumber: tab Pembayaran terlambat pada `orders.php` menyembunyikan pencarian dan `loadOrders()` mengabaikan `q`; API `late-payments.php` hanya mendaftar rekonsiliasi yang sudah dicatat. Pilihan pencatatan `eligible=1` hanya memuat 100 pesanan `dibatalkan` terbaru tanpa pencarian. Pesanan tanpa bukti menjadi batal lewat job CLI, sehingga status scheduler dan migrasi 026 perlu dibuktikan sebelum menentukan penyebab data tidak muncul.
- Langkah berikutnya: reproduksi kedua jalur di PostgreSQL terisolasi; periksa scheduler/migrasi secara baca saja; tambahkan pencarian nama/kode untuk calon pesanan batal dan rekonsiliasi tercatat; uji lebih dari 100 pesanan, role, audit, dan alur kedaluwarsa. Uang yang benar-benar diterima tetap harus diverifikasi Admin; pesanan lama tidak dihidupkan otomatis.

## Rencana bug pesanan terdampak tanggal libur (24 November 2026)
- Tujuan sesi ini hanya menyusun plan; implementasi aplikasi, migrasi, dan pengujian transaksi belum dilakukan. Rencana ada di `docs/02-revisi-tugas/rencana-bug-libur-pesanan.md`.
- Temuan: checkout tanggal libur sudah ditolak server dengan lock bersama; pesanan yang dibuat sebelum tanggalnya ditutup tetap ada sesuai aturan bisnis. Halaman Jadwal Admin belum menampilkan pesanan terdampak. Dialog tawaran sudah ada di detail Admin dan endpoint Admin/Pelanggan sudah ada, tetapi handler tawaran tidak ditemukan di `public/admin/assets/admin.js` branch aktif `feature/perbaikan-ui-pelanggan`.
- Langkah berikutnya: cocokkan isi `dev` dan status migrasi 022 tanpa membaca `.env`; reproduksi di PostgreSQL terisolasi; tampilkan antrean pesanan terdampak; sambungkan handler tawaran Admin; uji accept/reject, kuota, role, dan balapan; minta review `reviewer` sebelum menyatakan selesai.
- Keputusan: satu tanggal usulan; pelanggan menerima atau menolak; refund pembayaran valid tetap manual. Tindakan jika tidak ada tanggal layak atau tawaran kedaluwarsa belum diputuskan. `.opencode/revisi.md` tidak ditemukan. Tidak ada percobaan implementasi yang gagal pada sesi plan ini.

## Respons daftar pesanan Admin (22 November 2026)
- Error sementara `Respons server tidak valid` pada `loadOrders()` dilaporkan pulih oleh pengguna. Status HTTP/body penyebab tidak tersedia; tidak ada perubahan kode, migrasi, atau database yang dipertahankan. Jika berulang, periksa respons Network `api/orders.php?tab=...` dan log PHP sebelum mengubah endpoint.

## Animasi pattern auth dan logo register desktop (20 November 2026)
- Pengguna meminta pattern login/register bergerak mulus dan logo register desktop disamakan dengan login. `pattern.png` berukuran 402 x 260 px; animasi sebelumnya mengubah `background-position` dengan jarak tepat satu tile. `.drift` kini menggerakkan lapisan yang diperluas satu tile memakai `translate3d(-402px, -260px, 0)`, sehingga area hero tetap tertutup dan siklus kembali ke gambar identik. Hero memotong kelebihan lapisan. Logo desktop login/register memakai aturan tengah dan ukuran yang sama; mobile tetap aturan dasar.
- Fixture browser auth kini memeriksa lapisan pattern menutup hero serta logo kedua halaman di tengah pada desktop. Perlu jalankan `node --check`, `git diff --check`, dan render browser jika tersedia. Tidak ada perubahan auth API/DB/aset.

## Logo login desktop (20 November 2026)
- Permintaan terbaru: logo login desktop diperbesar dan dipusatkan pada hero berpola bergerak. `public/assets/css/app.css` kini memiliki override khusus `body[data-page="login"]` pada breakpoint minimal 760px: logo berada di 50% panel dengan tinggi maksimal 300px dan 34vh untuk layar pendek. Posisi login mobile dan semua register tetap memakai aturan dasar kanan atas.
- Dokumentasi peta kode, API, dan database diperbarui. Fixture browser memeriksa pusat dan pembesaran logo login desktop. `node --check` fixture dan `git diff --check` lulus; render browser belum diverifikasi. Tidak ada endpoint, skema, atau aset baru.

## Eksekusi revisi Pelanggan (20 November 2026, status terbaru)
- Pengguna telah meminta menjalankan `docs/02-revisi-tugas/rencana-revisi-pelanggan-tersisa.md`. Phase 0–4 selesai pada `feature/perbaikan-ui-pelanggan`; Phase 5 baru sebagian dan verifikasi browser menyeluruh belum selesai. Catatan plan-only di bawah adalah riwayat, bukan status aktif.
- F7: GET detail/metode dan QRIS gagal memberikan pesan lokal pembayaran dan muat ulang; upload menangani validasi/status/sesi/jaringan/respons tidak valid, mencegah submit ganda, dan memisahkan POST sukses dari refresh gagal. Error tidak disimpan ke halaman Notifikasi; tidak ada auto-retry POST. F18: sisa angka hanya <50% kuota efektif; detail memperbarui pembungkus hidden saat jumlah berubah.
- F13/H4: info sebelum tanggal checkout; merek pelanggan/splash dan copy auth terkait memakai se.noesa. Login/register menampilkan `.auth-logo` di kanan atas hero. Shared Owner layout memilih assets/ untuk auth public root dan ../assets/ untuk Owner agar deployment subdirektori tidak kehilangan CSS/JS. Autentikasi/role tidak berubah.
- H7: aset `foto/Pattern_Se.Noesa_Background.png` disalin identik ke `public/assets/img/Pattern_Se.Noesa_Background.png`; `.customer-main::after` beropacity40%, pola402px, pointer-events none; konten di lapisan atas. Pseudo after menghindari konflik before mobile dan mencakup main kosong/panjang. Kartu/form/dialog tetap solid.
- File terkait: `public/pelanggan/assets/customer.js`, `customer.css`, `partials/layout.php`, `index.php`; `public/index.php`, `login.php`, `register.php`, `public/assets/css/app.css`, `public/owner/partials/layout.php`; test payment errors/cart/quota/cancellation serta `scripts/pelanggan/test-customer-revisions-browser.cjs`; docs peta/API/database/plan.
- Lulus: empat suite Node payment-errors/cart-quantity/quota-ui/cancellation-ui, PHP lint6 file, JS syntax, diffcheck, review F7/F18/final tanpa P1/P2. Regresi Chrome `test-catalog-card-layout.cjs`320/390/1280 lulus. Subset Chrome awal API-simulasi320/390/1280 lulus untuk F7 sebelum CSS akhir; screenshot menemukan close button menimpa pesan lalu diperbaiki. Tidak ada hasil/screenshot final terverifikasi untuk suite auth/background/pembayaran menyeluruh; jangan klaim seluruh plan selesai diuji.
- Percobaan gagal: Chrome sandbox GPU crash. Dua permintaan eksekusi/eskalasi browser menyeluruh dibatalkan, terakhir oleh pengguna setelah166detik tanpa hasil/sesi yang dapat diteruskan; tidak ada permintaan Chrome tambahan. Fixture tenggat2099 memicu overflow timer; diganti waktu sekarang+1jam. Tidak membaca .env, menjalankan transaksi DB aplikasi, mengubah spreadsheet, commit/push.
- Berikutnya saat eksekusi browser diizinkan: `node scripts/pelanggan/test-customer-revisions-browser.cjs "C:/Program Files/Google/Chrome/Application/chrome.exe"`, periksa screenshot dan tindak lanjuti kegagalan. Checkbox visual pada plan tetap terbuka; posisi logo/breakpoint, layering/kontras pola, dan error pembayaran akhir masih perlu diperiksa. Uji memakai markup/CSS/JS aktual+API simulasi, bukan login/database aplikasi nyata.

## Pembaruan plan: logo login/register (20 November 2026)
- Pengguna menambah ikon logo login dan register untuk semua tampilan. Referensi aktual ada di `public/assets/img/desain/Login Page - Owner.png` dan `Register Page - Owner.png` (bukan folder asset). Keduanya sudah dilihat: logo vertikal di kanan atas hero berpola.
- Tambahan masuk Phase 3 plan `docs/02-revisi-tugas/rencana-revisi-pelanggan-tersisa.md`, bersama informasi/merek; prioritas pembayaran dan stok tetap lebih awal. Reuse `public/assets/img/logo-icon.png`, markup pada `public/login.php`/`register.php`, CSS scoped auth di `public/assets/css/app.css`. Desktop menyesuaikan hero kiri layout dua kolom, mobile mengikuti referensi; cek kedua sisi breakpoint 760px, layar pendek, dan 320/390/1280px.
- Halaman autentikasi bersama berlaku bagi semua pengguna; registrasi tetap pelanggan. Tidak mengubah auth API, role, atau membuat login per role. Belum implementasi/render browser; yang selesai hanya discovery referensi dan pembaruan plan.

## Pembaruan plan: F7 aktif dan prioritas dampak (20 November 2026)
- Klarifikasi pengguna/teman: F7 adalah pemberitahuan ketika proses pembayaran mengalami error. F7 tidak lagi ditunda; bukan perubahan indikator tahap pesanan. F10/F21 tetap tuntas karena perubahan.
- `docs/02-revisi-tugas/rencana-revisi-pelanggan-tersisa.md` kini Phase 0–5: discovery, F7 error pembayaran, F18 angka sisa, F13/H4 informasi+merek, H7 pola background, verifikasi akhir. Urutan berdasarkan dampak pada kepastian pembayaran, keputusan jumlah pesanan, informasi, lalu visual.
- Discovery main+reader: submit bukti sudah catch error tetapi POST sukses dan refresh detail berada dalam try yang sama, berisiko pesan menyesatkan saat refresh gagal. GET detail/metode belum catch lokal; QRIS gagal memakai gambar produk. Plan mencakup pesan/retry yang sesuai, tidak auto-retry POST, status tidak pasti saat koneksi terputus, dan test upload sukses+refresh gagal.
- Hanya plan/handoff diperbarui; belum implementasi, suite/browser/DB atau commit/push. Temuan source belum direproduksi di browser. Berikutnya eksekusi Phase 1 F7 terlebih dahulu.

## Plan revisi Pelanggan tersisa (20 November 2026)
- Pengguna menetapkan F10 dan F21 tuntas karena perubahan; F7 dilewati dahulu karena maksud keluhan belum jelas. Keputusan ini menggantikan status belum pasti pada audit di bawah.
- Plan tersedia di `docs/02-revisi-tugas/rencana-revisi-pelanggan-tersisa.md`: H4 nama se.noesa lowercase; F13 info sebelum tanggal checkout; F18 angka sisa hanya <50% kuota efektif; H7 background dari `foto/Pattern_Se.Noesa_Background.png` beropasitas rendah.
- Aset sumber benar-benar ada dan sudah dilihat agent utama (sekitar 486 KB); belum ada salinan public bernama sama. Asumsi plan: latar area konten seluruh halaman Pelanggan dengan opacity awal 6%; kartu/dialog solid. Ambang F18 memakai sisa setelah pilihan lokal di detail dan diperbarui saat jumlah berubah; tepat 50% disembunyikan.
- Discovery main + reader selesai. Plan memiliki Phase 0–4, lokasi kode, pola yang dipakai, test edge case, regresi, dan verifikasi visual. Tidak ada perubahan kode/aset aplikasi, spreadsheet, DB, branch, commit, atau push. Belum menjalankan suite/browser; berikutnya implementasi sesuai plan dan evaluasi opacity dari render aktual.

## Audit spreadsheet revisi Pelanggan (20 November 2026)
- Tujuan: kelompokkan item CUSTOMER berstatus kosong dan Perubahan dari spreadsheet Kumpulan REVISI, Sheet1, ID 1SroL8Zhi4Epptb-3J_RBzjrmvMPU1vlIjwWK5BtTVY4. Pembacaan langsung menemukan 7 status kosong dan 2 Perubahan; Done/passed tidak diaudit ulang.
- Kode branch feature/perbaikan-ui-pelanggan: H6 logo resmi dan H9 galeri Foto Siap Kirim sudah tersedia; H4 nama huruf kecil belum konsisten; F13 informasi ada sebagai list sesudah tanggal checkout, belum persis permintaan di atas tanggal; F18 sisa kuota selalu tampil tanpa penyebut, belum aturan di bawah 50%. F7 indikator sudah dipetakan menurut status, tetapi perbaikan keluhan belum dibuktikan dengan uji alur.
- H7 background perlu acuan desain dan verifikasi visual. F10 Perubahan: ikon kiri atas kini logo resmi menuju katalog. F21 Perubahan: susunan empat menu Dashboard lama tidak ditemukan pada halaman katalog/riwayat saat ini.
- File bukti: public/pelanggan/partials/layout.php, index.php, assets/customer.js, assets/customer.css, api/orders.php; public/index.php. Tidak mengubah spreadsheet atau kode aplikasi, tidak menjalankan browser/test/DB. Status kode tidak membuktikan deployment atau kelulusan QA.
- Berikutnya: laporkan hasil; lakukan QA sebelum mencentang item. Path panduan lama docs/peta-kode.md dan HANDOFF.md root tidak ada; gunakan docs/00-panduan/. .opencode/revisi.md juga tidak ditemukan.

## Animasi logo splash
- Efek masuk splash memakai keyframe khusus splash-logo-enter (fade, naik, dan pop) dengan durasi 1.2 detik. URL app.css pada splash diberi versi filemtime untuk menyegarkan cache; redirect tetap mengikuti timer lama. Reduced-motion global tetap dihormati. PHP lint dan diff check dijalankan; visual browser belum diverifikasi.

## Logo resmi sidebar Pelanggan
- Ukuran gambar sidebar dibatasi eksplisit 32x40px dan overflow pembungkus disembunyikan agar tidak menimpa navigasi. Splash `public/index.php` kini memakai logo-icon.png dengan batas tinggi responsif; efek pop dan redirect lama dipertahankan.
- Ikon profil pada `.customer-logo` diganti logo resmi dari `foto/Icon_Logo.png`, disalin ke `public/assets/img/logo-icon.png` agar dapat diakses dari public root. Tautan menuju katalog, label aksesibel diperbarui, gambar memakai object-fit contain tanpa latar tambahan.
- PHP lint layout dan diff check lulus. Tampilan browser belum diperiksa; belum commit/push.

## Kondisi saat ini
- Branch `feature/full-stack`, HEAD sebelum Tahap 4A: `c54b4a9` (hardening notifikasi perubahan menu: closure audit, advisory lock MNOT, guard Owner read-only, `LIMIT 2` dashboard).
- Tahap 4A (data integrity & payment safety: D2, D3, C6) sudah diimplementasi dan seluruh pengujian lulus; perubahan belum di-commit.
- Tidak ada perubahan `.env`; database produksi tidak disentuh. Semua pengujian memakai PostgreSQL uji terisolasi `127.0.0.1:55432` (`SENOESA_TEST_PGPORT`).

## Fitur yang sudah masuk
- Rentang libur operasional dapat ditambah, diedit, dan dihapus; checkout tanggal libur diblokir tanpa mengubah pesanan lama.
- Dashboard Admin menampilkan rekap porsi per menu untuk tanggal pengiriman pilihan dengan tautan ke detail pesanan.
- Admin memiliki tab/filter riwayat pembatalan, antrean Dashboard maksimal dua pesanan di bawah rekap produksi, detail pembatalan, dan aksi `Sudah ditinjau`.
- Metadata sumber/status asal pembatalan dan peninjau pertama tersimpan. Peninjauan tidak mengubah status pembatalan atau menandakan refund telah selesai.
- Pesanan offline dan alasan penolakan pembayaran juga tercakup di `dev`.

## Verifikasi yang sudah dilakukan
- Uji PostgreSQL terisolasi untuk migrasi 001 sampai 021, pembatalan, role, metadata, transaksi bersamaan, kuota, dan job lulus.
- Uji UI Dashboard, Detail Pesanan, daftar/filter pembatalan, dan halaman terkait lulus.
- Uji `scripts/shared/test-order-rejection-reason.php` dan `scripts/admin/test-offline-order.php` lulus; keduanya membungkus data uji dalam transaksi yang di-rollback.
- Lint PHP dan `git diff --check` lulus.
- Migrasi 021 sebelumnya diterapkan secara terarah; pemeriksaan API Admin baca-saja menemukan jumlah pesanan tetap 47 dan 15 pesanan batal. Tidak ada POST tinjauan pada database aplikasi.
- Tahap 4A: seluruh 11 uji Node lulus; seluruh uji PHP lulus di database uji terisolasi (termasuk `test-menu-change-notifications.php` dengan D2/D3/C6 dan `test-menu-notification-concurrency.php` dengan skenario lock kanonik + tanpa deadlock). `test-payment-deadline.php` diverifikasi lewat harness pembatalan; mode standalone tidak dipakai karena menyambung ke DB konfigurasi aplikasi.

## Keputusan dan batas
- Tinjauan berlaku bersama bagi semua Admin, persisten sampai ditinjau, dan bukan konfirmasi refund. Refund penuh tetap ditangani di luar aplikasi.
- Dashboard hanya menampilkan dua pesanan prioritas, tetapi jumlah dan tautan daftar mencakup seluruh antrean.
- Job kedaluwarsa berjalan melalui CLI; endpoint GET Admin tidak menjalankannya.
- Migrasi dengan awalan 019/020 memiliki nama file berbeda untuk fitur libur/rekap dan fitur offline/penolakan. Periksa ledger berdasarkan nama file lengkap sebelum penerapan.
- Belum dilakukan pemeriksaan melalui sesi browser Admin login langsung.
- Tahap 4A (D2/D3/C6):
  - Harga penggantian dikunci saat pelanggan memilih (`MENU_NOTICE_PRICE_POLICY = 'snapshot_saat_pelanggan_memilih'`); konfirmasi Admin memakai harga snapshot untuk detail dan total, dan perubahan harga katalog hanya diaudit (`harga_katalog_saat_konfirmasi`, `perbedaan_harga_katalog` — migrasi `024_menu_change_price_audit.sql`, tersinkron di `database/schema.sql`).
  - Transparansi pembayaran hanya membaca data yang ada: `pembayaran` pada detail respons memuat status pembayaran, bukti, nominal tagihan dari `pesanan.total`, total lama/baru, selisih, dan status penyelesaian selisih. Tidak ada status pembayaran baru, charge, atau refund otomatis.
  - Urutan lock tabel kanonik `produk` → `kuota_harian` → `tanggal_libur_operasional` dibungkus `daily_quota_lock_tables()` (`app/daily-quota.php`) dan dipakai checkout pelanggan, pesanan offline, respons penggantian pelanggan, serta konfirmasi/penolakan Admin.
  - `scripts/shared/test-payment-deadline.php` hanya dijalankan lewat harness `scripts/shared/test-order-cancellation.php` (mode `--existing`); mode standalone menyambung ke DB konfigurasi aplikasi dan tidak boleh dipakai.

## Rujukan implementasi utama
- Aturan dan indeks file fitur: `docs/00-panduan/peta-kode.md` (kalender libur, rekap produksi, pembatalan, tinjauan Admin).
- Kalender libur: `public/admin/schedules.php`, `public/admin/api/holidays.php`, `app/daily-quota.php`; migrasi `019_operational_holidays.sql`.
- Rekap produksi: `public/admin/dashboard.php`, `public/admin/api/dashboard.php`, `public/admin/assets/admin.js`; VIEW pada `020_daily_production_report.sql`.
- Pembatalan pelanggan dan job kedaluwarsa: `public/pelanggan/api/orders.php`, `app/order-cancellation.php`, `app/order-expiration.php`, `scripts/expire-unpaid-orders.php`; migrasi terkait `016_order_cancellation.sql` dan `018_payment_deadline.sql`.
- Tinjauan pembatalan Admin: `public/admin/orders.php`, `public/admin/order-detail.php`, `public/admin/api/orders.php`, `public/admin/api/dashboard.php`; migrasi `021_cancellation_admin_review.sql`.
- Detail skema dan kontrak endpoint: `docs/01-spesifikasi/database.md` dan `docs/01-spesifikasi/api.md`. Nama migrasi harus dicocokkan lengkap karena awalan 019 dan 020 dipakai oleh migrasi fitur lain.

## Pekerjaan berikutnya
- Klarifikasi pengguna: pembatalan/penolakan oleh Admin mencakup status `Menunggu pembayaran`, `Menunggu Validasi`, dan `Diproses`, dilakukan manual per pesanan.
- `Menunggu pembayaran`: penanganan bergantung kondisi; kasus yang sudah ditetapkan adalah pesanan dibuat sebelum Admin melakukan close order pada tanggal pengiriman tersebut. Admin dapat membatalkan dengan catatan dan tawaran jadwal pengiriman pengganti.
- `Menunggu Validasi`: jika pembayaran tidak valid, Admin dapat menolak dengan catatan alasan kegagalan pembayaran. Jika pembayaran valid tetapi tanggal pengiriman ditutup oleh Admin, Admin dapat menolak dengan catatan dan tawaran jadwal pengganti.
- `Diproses`: pembatalan hanya ketika tanggal pengiriman ditutup oleh Admin setelah pesanan dibuat, disertai catatan dan tawaran jadwal pengganti.
- Pengguna menyetujui alur dalam aplikasi: Admin memberi satu tanggal usulan; pelanggan menerima atau menolak. Penerimaan memeriksa ulang tanggal libur dan kuota; penolakan membatalkan pesanan dan refund pembayaran valid tetap manual di luar aplikasi.
- Rencana minimum mempertahankan status pesanan selama tawaran menunggu dan menyimpan tawaran pada tabel terpisah. Tawaran paid/diproses berlaku 24 jam; unpaid tetap mengikuti tenggat pembayaran satu jam. Tanggal tujuan tidak memesan kuota sampai diterima.
- Rencana dan hasil eksekusi ada di `docs/02-revisi-tugas/rencana-penolakan-reschedule.md`. Migrasi 022 menambah tabel tawaran terpisah; Admin membuat/mengganti tawaran dan pelanggan menerima/menolak dengan token versi. Accept memeriksa kuota ulang; reject mencatat pembatalan pelanggan. Aksi pembayaran/produksi yang bentrok dijaga di server.
- Verifikasi yang lulus: PHP lint pada API Admin/Pelanggan dan job kedaluwarsa; JavaScript syntax check; `scripts/pelanggan/test-order-cancellation-ui.cjs`, `scripts/admin/test-admin-order-detail.cjs`, `scripts/admin/test-admin-cancellation-list.cjs`, `scripts/admin/test-admin-dashboard.cjs`; `git diff --check`.
- Verifikasi yang belum dilakukan: integrasi PostgreSQL/migrasi dan browser login. Tes `scripts/shared/test-payment-deadline.php` disesuaikan untuk tawaran aktif tetapi tidak dijalankan karena harness tersebut membaca konfigurasi proyek dan variabel koneksi PostgreSQL uji tidak tersedia. Tidak ada akses ke `.env` atau database aplikasi.
- Review sumber akhir selesai: tiga temuan tentang lock, tanggal kedaluwarsa, dan tombol Admin diperbaiki; reviewer tidak menemukan isu tambahan. Berikutnya, jalankan suite PostgreSQL terisolasi dan migrasi fresh/upgrade saat koneksi test tersedia, lalu commit dengan Conventional Commit. Jangan push/merge tanpa langkah eksplisit berikutnya.
- Percobaan awal membuat branch gagal karena sandbox tidak dapat menulis `.git`; operasi diulang dengan izin Git, lalu `dev` berhasil di-fast-forward dan branch fitur berhasil dibuat tanpa kehilangan perubahan handoff.
- Tidak ada perubahan `.env`; tidak ada push yang dilakukan pada tugas ini.

## Catatan lanjutan (16 Nov 2026)
- Saat endpoint `public/pelanggan/api/orders.php` memuat daftar pesanan, koneksi PostgreSQL gagal pada `PDO::__construct` dengan `SSL SYSCALL error: Connection reset by peer`; kegagalan terjadi sebelum query daftar pesanan berjalan, jadi ini belum menunjukkan bug SQL pada fitur reschedule.
- Log yang dibagikan memuat kredensial DB dalam trace argumen PDO. Rotasi password database dan pembaruan secret di konfigurasi/deployment diperlukan; kredensial tidak disimpan di repo/HANDOFF.
- Lingkungan sesi ini tidak menyediakan variabel koneksi PostgreSQL uji dan tidak ada utilitas `psql`/`pg_isready`; verifikasi DB terisolasi dan migrasi 022 tetap belum bisa dijalankan. Jangan menerapkan migrasi ke DB aplikasi sebagai pengganti.
- Syntax PHP endpoint tetap valid (`php -l`); `git diff --check` bersih.

## Pembacaan Notion (18 November 2026)
- Tujuan sesi: membaca Task Management dan halaman pendukung; tidak mengimplementasikan revisi.
- Dibaca: Task Management, seluruh 20 baris Tasks Tracker, rincian REVISI GEDE-GEDEAN, REVISI PAK UNGGUL#2/#3, REVISI MITRAA, Laporan Milestone 2, Manajemen Projek, Project Overview, Scope Statement, Model Kebutuhan (Use Case), serta Notulen & Catatan Evaluasi. Halaman Teknis: Web & Basis Data kosong.
- Tracker: 15 DONE, 4 DOING (Unggul#2, Unggul#3, Mitra, Laporan Milestone 2), 1 REVIEW (Revisi Gede-gedean). Status Notion belum diverifikasi terhadap implementasi.
- Unggul#2: tren pesanan Owner dengan pemilihan tanggal masih terbuka. Unggul#3: seluruh tujuh item terbuka: informasi kuota penuh, sudah bayar belum unggah bukti, WA Admin, libur saat ada pesanan, keterangan penolakan pembayaran pelanggan, tombol kembali Admin mengikuti riwayat, catatan pesanan Owner tidak sinkron.
- Mitra: nama se.noesa huruf kecil, warna, logo, background, dan tampilan foto siap kirim masih terbuka. Foto siap kirim dicentang di revisi besar tetapi belum dicentang di revisi mitra; perlu cek aplikasi sebelum menyimpulkan selesai.
- Notulen historis menyebut katering/minimal 10 sebagai contoh; aturan AGENTS.md tetap PO makanan biasa dan minimal 4 porsi per varian. Tidak ada keputusan bisnis baru dari sesi baca ini.
- Sumber utama: https://app.notion.com/p/f9a22397840283ccba2301273e1a3f99 dan https://app.notion.com/p/772223978402827d95f881b935f8fcca .
- Berikutnya: gunakan konteks ini untuk tugas yang diminta pengguna; pembacaan bukan izin mengerjakan seluruh backlog. Tidak mengubah Notion/kode aplikasi/database atau membaca .env. Lampiran PDF dan embed Drive/Figma tidak dibuka; tidak ada percobaan gagal.

## Plan navigasi kembali Admin (18 November 2026)
- Permintaan terbaru: buat plan dahulu untuk item Unggul#3 tombol kembali mengikuti halaman asal. Teman pengguna sedang mengerjakan navbar tiap role dan bug; Unggul#2 dikerjakan terpisah.
- Plan selesai: docs/02-revisi-tugas/rencana-navigasi-kembali-admin.md (Phase 0 discovery, Phase 1 konteks/filter, Phase 2 kembali berdasarkan asal, Phase 3 verifikasi/dokumentasi).
- Discovery read-only main + reader: tombol detail dan fallback error statis orders.php; empat sumber Dashboard, dua tautan daftar desktop/mobile, redirect sukses offline. Filter tab/review/source/q belum disinkronkan lengkap dengan URL. Reload detail setelah aksi harus mempertahankan asal.
- Rancangan diusulkan: return_to eksplisit pada tautan detail, validasi hanya Dashboard/Daftar Pesanan Admin pada origin/direktori instalasi yang sama, fallback orders.php; history.replaceState untuk filter; href server-side aman tanpa JS dan location.replace pada klik biasa agar tidak loop. Native Back/Forward browser tetap normal; tidak membuat stack global dan tidak memakai history.back secara buta.
- Batas: tidak mengubah navbar/layout/CSS/API/DB/role lain, tanpa library baru. admin.js berpotensi bentrok dengan perbaikan teman; cocokkan diff sebelum implementasi. Belum implementasi atau uji browser/aplikasi.
- Branch saat discovery feature/penolakan-reschedule ahead 7; HANDOFF sudah berubah dari tugas baca Notion. Plan dibuat tanpa mengganti branch; ketika implementasi siapkan feature/navigasi-kembali-admin dari dev dan cocokkan prasyarat, jangan membawa fitur lain diam-diam.
- .opencode/revisi.md tidak ditemukan saat dibaca. Tidak membaca .env, tidak mengubah Notion, tidak menjalankan migrasi, tidak commit/push/merge. Langkah selanjutnya adalah meninjau rancangan bersama pengguna sebelum implementasi.

## Implementasi navigasi kembali Admin (18 November 2026, status terbaru)
- Tujuan: pengguna meminta langkah 2 dan 3 sekaligus, beserta progress. Keduanya selesai pada feature/navigasi-kembali-admin, dibuat dari dev 62e3a23. Catatan branch/fitur sebelumnya di atas merupakan riwayat sesi terdahulu, bukan isi branch fitur ini.
- public/admin/assets/admin.js: orderDetailUrl untuk empat sumber Dashboard, dua daftar desktop/mobile, dan redirect offline; syncOrderUrl menyimpan tab/review/q dan mempertahankan tanggal, memulihkan pencarian, serta memperbarui href sebelum debounce. bindOrderBack memakai location.replace hanya untuk klik biasa; modifier/target tab baru tetap native. Error detail memakai tujuan tervalidasi yang sama.
- public/admin/order-detail.php: validasi return_to relatif hanya dashboard.php/orders.php, whitelist query dan validasi nilai, tolak duplikat/array/tujuan asing/control character, fallback orders.php. Href server-side tetap berfungsi tanpa JS. Guard Admin dan mutasi tidak diubah.
- Dev belum memiliki filter source; jangan membawa fitur branch reschedule diam-diam. Saat source terintegrasi, persistensi JS/allowlist PHP/tests perlu diperbarui bersama. Navbar/layout/CSS tidak disentuh.
- Docs api/database/peta dan progress di docs/02-revisi-tugas/rencana-navigasi-kembali-admin.md diperbarui. scripts/admin/test-admin-back-navigation.cjs baru; fixture dashboard dan cancellation-list disesuaikan dengan API browser.
- Lulus: test-admin-back-navigation.cjs, test-admin-dashboard.cjs, test-admin-order-detail.cjs, test-admin-cancellation-list.cjs, test-quota-ui.cjs, node --check admin.js, php -l order-detail.php, git diff --check. Tes PHP validator diekstrak tanpa bootstrap/DB.
- Belum: browser login desktop/mobile, native Back/Forward nyata, reload mutasi nyata dan offline end-to-end. Phase 3 masih sebagian. Tidak membaca .env, mengubah DB/Notion, atau commit/push/merge.
- Percobaan gagal: switch branch awal ditolak sandbox; setelah eskalasi tertahan perubahan HANDOFF. Catatan diamankan ke TEMP lalu dikembalikan sesudah switch. Uji awal gagal karena fixture VM belum menyediakan helper/History dan ekstraksi handler CRLF; disesuaikan, kemudian seluruh uji terarah lulus.
- Berikutnya: selesaikan verifikasi browser Phase 3, cocokkan perubahan admin.js dengan pekerjaan teman, dan rangkum sebelum commit. Jangan mencentang Notion sebagai selesai tanpa verifikasi dan instruksi pembaruan.

## Diagnosis koneksi Supabase
- Error pelanggan terjadi pada lookup DNS saat PDO dibuat, sebelum query dan autentikasi. DNS Windows dan PHP CLI berhasil saat diperiksa ulang. Tes TCP 5432 gagal di sandbox dan berhasil di luar sandbox. Login database dan runtime Laragon belum diverifikasi.
- `app/bootstrap.php` mengaktifkan `zend.exception_ignore_args` agar kredensial tidak tampil sebagai argumen dalam stack trace. Dokumentasi API, database, dan peta kode diperbarui. PHP lint dan simulasi kegagalan koneksi tanpa kredensial nyata dijalankan. Percobaan CLI pertama memakai direktori sesi Laragon yang tidak writable di sandbox, lalu memakai TEMP.
- Password asli tampil di error yang dilaporkan. Rotasi password Supabase dan perbarui secret di lingkungan aplikasi tanpa menyalinnya ke repo. `.env` tidak dibaca atau diubah. Perubahan lokal ada di working tree branch navigasi dan belum di-commit.
- Simulasi PDO akhir lulus tanpa warning setelah mengatur path sesi CLI ke workspace melalui ini_set dan menghapus sesi uji. Opsi -d dengan path TEMP Windows sempat gagal diparse karena nama pendek mengandung tilde.

## Verifikasi browser navigasi kembali Admin
- Langkah 4 lulus pada feature/navigasi-kembali-admin. Chrome headless memakai PHP dan aset asli, sesi Admin fixture, dan API mock pada subdirektori /demo/admin/.
- Lulus: empat sumber Dashboard dan tanggal, Back/Forward tanpa loop, mobile 390px dan klik selama debounce, review POST/reload dengan daftar diperbarui, simpan offline dan kembali ke filter, detail gagal, klik tab terpisah tanpa JS, dan fallback asal eksternal. Lima suite regresi Node, syntax PHP/JS, dan git diff HEAD --check lulus.
- Uji awal Chrome di sandbox tidak menghasilkan hasil. Percobaan di luar sandbox yang diizinkan berhasil. Login dan mutasi database aplikasi belum diuji.
- Perbandingan dengan referensi lokal origin/dev 329b4f0 menemukan navbar v1 83b76ca dan filter source yang sudah masuk. Saat integrasi, pertahankan navbar, persist filter source di URL dan validasi PHP, lalu uji ulang hasil integrasi. Working tree dan staging pengguna tetap dipertahankan. Belum commit, merge, push, atau ubah Notion.

## Resolusi konflik merge dev ke navigasi Admin
- Empat konflik dari dev 329b4f0 ditandai selesai di indeks. Catatan dari HANDOFF.md dan bagian API yang khusus navigasi dipindah ke lokasi dokumentasi baru.
- Bootstrap mempertahankan redaksi argumen stack trace dan pengamanan sesi/CSRF dari dev. admin.js mempertahankan tampilan dev dan seluruh tautan asal. Filter sumber pembatalan disimpan di URL serta divalidasi di order-detail.php bersama filter tinjauan.
- Uji navigasi, Dashboard, filter daftar, urutan pesanan, kuota UI, notifikasi UI, dan sintaks PHP/JS lulus. Uji Detail Pesanan gagal pada tawaran jadwal ulang karena JavaScript Admin untuk fitur tersebut sudah tidak ada pada sisi dev. Reviewer mengonfirmasi temuan. Dashboard fixture diperbarui untuk teks dev dan fixture kuota untuk DOMContentLoaded.
- Pengguna menetapkan cakupan hanya resolusi konflik. Pemulihan JavaScript tawaran jadwal ulang ditunda. Merge belum di-commit atau dipush. Belum menguji browser atau database aplikasi setelah resolusi.

## Revisi Pelanggan dari spreadsheet Kumpulan REVISI
- Branch feature/revisi-pelanggan-sheet dari origin/dev. Sheet1 baris 3–22 dibaca. Batch pertama mencakup jumlah satu porsi per klik, ambang sisa porsi yang diperbarui di modal, penghapusan duplikasi jumlah pada popup, dan tombol Keluar yang kembali aktif setelah Escape. Tidak mengedit spreadsheet.
- customer.js menghitung stok tersisa dengan memperhitungkan jumlah yang sudah masuk keranjang. Kurangi berhenti di minimum, Tambah berhenti di stok atau 500 porsi, dan hapus memakai tombol terpisah. Payload checkout tetap id/qty. Tidak mengubah PHP, skema, pembayaran, atau hak akses.
- Empat suite Node lulus: test-customer-cart-quantity, test-quota-ui, test-order-cancellation-ui, dan test-menu-notifications-ui. JS syntax serta diff check lulus. Fixture uji pembatalan diperbaiki untuk timer dan teks tenggat yang sudah ada. Reviewer menjalankan self-check tambahan untuk batas stok/minimum/500. Login browser dan database aplikasi belum diuji.
- Foto kiriman dan pembatalan H-5 pascaverifikasi tersedia di kode. Refund tetap manual. Belum membuktikan data foto atau QRIS aktif di aplikasi. QRIS membutuhkan metode aktif dan gambar yang valid, serta verifikasi pengelolaan di luar scope Pelanggan. Branding, susunan informasi, dan jeda filter kategori masih terbuka. Tidak commit atau push.

## Resolusi merge revisi Pelanggan
- Konflik tunggal customer.js pada feature/revisi-pelanggan-sheet diselesaikan dengan mempertahankan aturan incoming dev (minimum efektif 10 atau minimum menu yang lebih tinggi, total maksimal 50) dan perubahan satu porsi per klik. Tambahan memeriksa stok per menu setelah isi keranjang, dan indikator sisa memakai stok aktual alih-alih ruang total pesanan.
- Skrip uji jumlah menguji dua menu pada batas total 50. Fixture kuota diselaraskan dengan dataset status katalog dari dev. Uji jumlah, kuota UI, pembatalan UI, notifikasi UI, ketersediaan stok PHP tanpa DB, sintaks JS, dan review sumber lulus. Browser/database belum diuji; merge belum di-commit atau didorong.

## Ringkas header notifikasi Pelanggan
- Menghapus paragraf tanpa class di catalog-intro dan paragraf mnc-summary pada menu-notifications.php sesuai permintaan pengguna. Renderer ringkasan JS sudah mengabaikan elemen yang tidak ada. PHP lint dan uji UI notifikasi lulus.

## Header notifikasi responsive
- Tautan history-link pada header notifikasi Pelanggan dihapus di semua viewport. Wrapper mnc-page kini mencakup header. CSS grid mulai 901px menempatkan tombol Muat ulang di kanan header. Mobile tetap memakai alur header lalu toolbar, dengan satu tombol refresh dan handler lama.
- PHP lint, uji UI notifikasi, pemeriksaan struktur dan diff check lulus. Render browser belum dicek.

## Sidebar Pelanggan dan hamburger mobile
- customer-mobile-nav dihapus. Tombol logout dipindah dari header ke bawah customer-rail dengan margin-top:auto. Navigasi Riwayat mobile yang sebelumnya tersembunyi kini tampil dalam sidebar.
- Mobile <=700px memakai hamburger di header. Sidebar awalnya tersembunyi dan inert, dibuka dengan hamburger, ditutup dengan tombol/klik latar/Escape. Fokus berputar di sidebar dan dikembalikan ke hamburger. Desktop menampilkan rail biasa.
- Update layout.php, customer.js, customer.css, catalog-mobile.css, fixture quota-ui dan docs. Self-check VM buka/tutup/Escape/backdrop/desktop, suite kuota, keranjang, pembatalan, notifikasi, PHP lint dan JS syntax lulus. Render browser langsung belum diperiksa. Belum commit/push.

## Perataan katalog dan hamburger
- CSS katalog sebelumnya menyembunyikan customer-top sehingga hamburger tidak tampil. Header kini terlihat dan tidak menyusut dalam flex column. Padding konten dibuat simetris, judul/kategori di tengah, dan offset cart-bar mengikuti tengah viewport tanpa ruang sidebar lama. Padding kiri khusus <=360px dihapus.
- Uji keranjang dan kuota lulus. Chrome headless dengan fixture markup katalog dan CSS aktual mengukur viewport 504px serta 1262px tanpa overflow. Pada mobile hamburger 44x44 tampil dan pusat grid sama dengan pusat viewport. Permintaan window-size 320/390 dibatasi minimum jendela Chrome menjadi 504px sehingga viewport sempit itu belum diverifikasi. Tidak akses database.
- Header katalog mobile diperbarui sesuai arahan: div judul rata kiri, eyebrow dan catalog-description ditampilkan kembali. Ruang kanan 56px tetap disediakan untuk tautan Riwayat. Diff check lulus; render browser belum diulang.

## Scroll katalog dan toolbar mobile
- Kategori toolbar rata kiri. Menghapus penguncian tinggi viewport dan overflow hidden pada pembungkus katalog; grid menu mengikuti scroll dokumen. Saat keranjang ada, padding bawah 110px menjaga menu terakhir dari overlay keranjang.
- Chrome headless fixture katalog berhasil scrollY 400 dengan rentang scroll 968px, kategori flex-start, tanpa horizontal overflow. Uji kuota dan keranjang lulus. Panel tanggal belum diubah; pengguna meminta opsi peringkasan setelah dua perbaikan ini.

## Panel tanggal katalog minimal
- Pengguna memilih opsi 2: saat normal panel hanya menampilkan label dan pemilih tanggal. Eyebrow, judul, dan petunjuk H+7 yang panjang dihapus dari panel; batas H+7 tetap pada atribut input dan validasi server.
- `index.php` mempertahankan tiga area pesan tersembunyi dan relasi aksesibilitas input. `customer.js` menampilkan pesan singkat hanya saat libur, kuota harian penuh/hampir penuh, atau ada menu habis. Tanggal normal menyembunyikan kembali pesan. CSS memberi pesan yang muncul satu baris tersendiri.
- Uji quota-ui dan cart quantity lulus, PHP/JS syntax dan diff check lulus. Kalender DOM Chrome 320/390/1280 lulus pada fixture; login aplikasi dan database asli tidak diuji. Tidak commit/push.

## Katalog stok lengkap dan dialog Keluar
- Permintaan terbaru: pemilih tanggal desktop selebar panel dan pesan di bawahnya; tampilkan semua produk serta sisa kuota pada kartu/detail; ikon peringatan merah dan tombol tambah pudar untuk kuota nol; hapus tautan Riwayat pada katalog desktop/mobile; dialog Keluar berteks lebih besar dan rata tengah.
- `api/catalog.php` sekarang mengirim semua produk yang cocok filter dalam `items`, termasuk unavailable. Field `available` dan validasi checkout tetap membatasi pemesanan; `habis` tetap untuk pesan. Kartu produk tidak tersedia masih dapat membuka detail melalui klik atau Enter/Spasi, tetapi tombol tambah tetap nonaktif. Tidak ada migrasi/penulisan DB.
- `index.php`, `customer.js`, `customer.css`, dan `catalog-mobile.css` diperbarui. Reviewer menemukan detail stok habis awalnya tak terjangkau keyboard; diperbaiki dengan fokus serta Enter/Spasi dan uji fixture. Uji quota-ui, cart quantity, helper stok PHP, PHP/JS lint, diff check, dan kalender Chrome 320/390/1280 lulus. Login aplikasi/DB asli dan visual dialog Keluar belum diuji. Tidak commit/push.

## Kartu katalog mobile dan label stok habis
- Kartu mobile kini memiliki latar putih, batas, radius, bayangan, jarak antarkartu, dan ruang luar/dalam. Gambar, teks, label stok, dan tombol tidak menempel sisi kartu/halaman.
- Ikon peringatan pada kedua ukuran diganti label horizontal `Stok habis` dengan latar abu transparan dan teks abu gelap. Tombol tambah tetap pudar/nonaktif. Tanda kutip berlebih pada atribut kartu yang ditemukan saat pemeriksaan renderer diperbaiki.
- `scripts/admin/test-quota-ui.cjs`, `scripts/pelanggan/test-customer-cart-quantity.cjs`, sintaks JS, diff check, dan Chrome fixture 320/390/1280 lulus. Belum diuji dengan data/login aplikasi asli. Tidak commit/push.

## Label stok habis menimpa foto
- Sesuai permintaan terakhir, label `Stok habis` dipindah dari atas tombol tambah ke sudut kanan atas foto produk pada desktop dan mobile. Tombol tambah tetap pudar/nonaktif dan kartu tetap berjarak dari tepi.
- `customer.js` memakai pembungkus `.menu-photo` agar posisi label mengikuti foto; `customer.css` dan `catalog-mobile.css` mengatur ukuran. Fixture Chrome memastikan label berada dalam batas foto pada 320/390/1280px; tes kuota UI, keranjang, sintaks JS dan diff check lulus. Login aplikasi/DB asli belum diuji. Tidak commit/push.

## Label stok habis di pojok kartu
- Permintaan berikutnya memindahkan label ke pojok kanan atas `.menu-card`, bukan mengikuti foto. Renderer menempatkan label sebagai anak kartu dan CSS memakai posisi absolut 12px dari atas/kanan. Fixture Chrome 320/390/1280px memastikan posisi pojok kartu, tes kuota UI dan keranjang lulus.
- Pengguna memilih opsi 3: pita abu dengan sudut membulat kecil. CSS memakai abu gelap transparan, teks putih tebal, dan bayangan tipis. Chrome 320/390/1280px memeriksa posisi dan gaya; tes kuota UI, keranjang, sintaks JS, dan diff check lulus. Login aplikasi/DB asli belum diuji. Tidak commit/push.

## Status kuota pada kalender pelanggan dan kapasitas dapur
- Kalender memberi titik warna di bawah setiap tanggal dan legend untuk Tersedia, Hampir penuh, Penuh, Menu Habis, dan Libur. Status berasal dari kapasitas dapur dan sisa menu; tombol `Tanggal tersedia` mencari status `available` terdekat mulai H+7, hingga 12 bulan. Jika fetch gagal, tombol menampilkan coba lagi; data tak dikenal tidak dipilih otomatis.
- Kapasitas dapur bersama sekarang floor(0.8 * jumlah kuota efektif produk pada tanggal). Override sudah diterapkan; tanggal libur menurunkan semua kuota efektif ke nol. Perubahan helper berlaku pada checkout, offline, Admin/Owner, dan kalender; tidak ada migrasi. Status Hampir penuh untuk sisa 40% atau kurang (asumsi karena jawaban batas tepat40% belum diterima).
- Lulus: `test-calendar-status.php`, `test-daily-availability.php`, `test-daily-quota.php` (TEMP/rollback, VIEW dan lock), `test-calendar-availability-ui.cjs` Chrome 320/390/1280 termasuk next-month/error, `test-date-picker.cjs`, `test-quota-ui.cjs`, lint, JS syntax, diff check. Tidak uji login aplikasi langsung.
- Reviewer agent kalender gagal berjalan karena limit penggunaan. Reader memetakan konsumen dan mengonfirmasi lock transaksi checkout tetap mengambil produk/kuota sebelum snapshot; belum ada review reviewer final. Tidak commit/push. Working tree juga memiliki file upload JPG baru dan perubahan staged dari pengguna; jangan hapus atau reset.

## Minimum pemesanan 4 porsi
- Menyamakan minimum dasar ke 4 di helper kuota, UI Pelanggan, form/API Admin, schema baru, dan dokumentasi. Minimum khusus produk yang lebih tinggi dari 4 tetap dihormati.
- Migration 026 mengubah nilai 10 menjadi 4 karena migration 025 sebelumnya menaikkan semua nilai di bawah 10; nilai di atas 10 tetap. Migration lama tidak diubah.
- Memperbarui self-check stok, fixture API, dan uji keranjang supaya batas 4 terlihat. Belum menjalankan tes sesuai cakupan permintaan; perlu verifikasi migration/test PostgreSQL pada langkah berikutnya. Tidak commit/push; perubahan staged sebelumnya dan JPG user tetap dipertahankan.

## Lebar katalog mobile dan filter Snack
- Pill kategori pada mobile disamakan lebarnya; kartu produk memakai lebar penuh grid. Intro dan panel tanggal katalog diberi lebar penuh, dan gutter scrollbar stabil mencegah lebar konten berubah ketika kategori berganti.
- Menambahkan filter Snack; handler kategori yang sudah generik menangani filter tanpa perubahan JS.
- Belum menjalankan render/test browser. Perubahan staged sebelumnya dan JPG user tetap dipertahankan.
- Tindak lanjut: `menu-grid` mobile dipaksa `width:100%; min-width:0` agar ukuran min-content item kategori tidak melebarkan flex child. Belum diuji render browser.

## Lebar konten kategori katalog mobile
- `.customer-content` katalog mobile kini selalu selebar `.customer-main`, dapat menyusut tanpa overflow, dan tidak lagi memakai margin auto desktop. Lebar halaman tidak berubah ketika kategori dengan ukuran intrinsik menu berbeda dipilih.
- Fixture `test-catalog-card-layout.cjs` memeriksa lebar pembungkus sebelum dan sesudah nama menu diganti dari pendek ke panjang, selain pemeriksaan kartu, label stok, dan overflow yang sudah ada.
- Chrome headless lulus pada viewport 320, 390, dan 1280px. Percobaan awal di sandbox gagal menjalankan proses GPU Chrome; pengujian ulang di luar sandbox lulus seluruh assertion.

## Pergantian kategori tanpa animasi ulang
- Efek `category-transition` dihapus karena membuat pergantian filter terasa seperti katalog dimuat dua kali. Pemicu JavaScript, parameter `animate`, timer 750ms, aturan CSS, dan keyframe yang terkait ikut dibersihkan; filter dan pemuatan data tetap berjalan langsung.
- Lulus: syntax JavaScript, `test-quota-ui.cjs`, `test-customer-cart-quantity.cjs`, dan fixture Chrome katalog pada viewport 320, 390, dan 1280px.

## Rencana header sticky, akses search, dan animasi UI
- Rencana rinci dibuat di `docs/02-revisi-tugas/rencana-ui-pelanggan-scroll-dan-animasi.md`. Keputusan pengguna: header sticky untuk semua halaman Pelanggan di desktop/mobile; tombol search katalog scroll+focus ke input asli; animasi sidebar mobile; animasi pembukaan kalender bersama untuk Pelanggan, Admin, dan Owner.
- Discovery read-only memetakan layout bersama, search katalog, state/fokus sidebar, dialog kalender, konflik cart bar, safe area, reduced motion, dan fixture yang perlu diperluas. Belum ada implementasi kode dari rencana ini.

## Implementasi header sticky dan animasi UI
- Fase 1–4 diterapkan: header bersama sticky desktop/mobile; tombol search katalog muncul setelah input terlewati lalu scroll+focus; sidebar mobile memakai transisi transform/opacity dengan delayed visibility; kalender bersama memakai animasi pembukaan CSS untuk semua role.
- Sidebar mempertahankan state/fokus/keyboard JS yang ada. CSS mempertahankan backdrop dalam render selama fade keluar walau atribut hidden sudah aktif, dengan pointer-events langsung nonaktif. Reduced motion menonaktifkan transisi/animasi.
- Syntax JS/PHP, suite quota-ui dan customer-cart-quantity lulus. Verifikasi browser dikoordinasikan terpisah. API dan skema tidak berubah. Tidak commit/push.

## Aset background pola Pelanggan (22 November 2026)
- H7 sudah direncanakan dan diimplementasikan. CSS kini memakai Pattern_Se.Noesa_Background.png, aset disalin ke public, dan dokumentasi/peta kode diselaraskan. Opasitas lapisan dekorasi diatur ke 40% sesuai permintaan; endpoint dan skema tidak berubah.
- Belum dilakukan render browser untuk menilai pola pada seluruh halaman/ukuran layar.

## Pemeriksaan sumber ikon (23 November 2026)
- Membaca AGENTS.md dan handoff pada docs/00-panduan/. Ikon saat ini campuran: logo PNG lokal public/assets/img/logo-icon.png; navigasi Pelanggan memakai simbol Unicode (lingkaran, menu, amplop); tombol Keluar, navigasi Admin/Owner, dan kalender memakai SVG inline. customer.js juga memakai emoji peringatan libur dan centang ketersediaan.
- Tidak mengubah kode aplikasi. Pemeriksaan sumber saja; tidak menjalankan browser atau tes. Tidak ada percobaan implementasi yang gagal. Berikutnya: tunggu arahan pengguna bila ingin menyeragamkan ikon.

## Komponen ikon FigCraft semua role (24 November 2026)
- Tujuan: membuat pustaka ikon visual untuk layar Pelanggan, Admin, dan Owner. Pengguna menetapkan file FigCraft baru, daftar mengikuti layar yang ada, dan gaya mengikuti identitas Se.Noesa.
- Selesai: `Se.Noesa-Ikon-Semua-Role.figcraft` berisi frame `Component`, tiga kelompok role, dan 30 komponen ikon vektor berukuran 52 px dengan gambar garis 24 px. Palet mengacu pada sage dan coklat kayu di CSS aplikasi. Render FigCraft diperiksa secara visual; file disimpan.
- Berikutnya jika diminta: terapkan komponen ke UI aplikasi dan uji tiap halaman/breakpoint. Tidak ada kode aplikasi, endpoint, atau database yang diubah; tidak ada uji browser. Tidak ada percobaan gagal.

## Revisi pustaka ikon FigCraft siap review (24 November 2026)
- Tujuan: revisi berdasarkan hasil visual, selaraskan karakter logo, perjelas makna, lengkapi simbol Unicode UI, dan ekspor aset tanpa integrasi aplikasi. Setelah jeda atas permintaan pengguna, pekerjaan dilanjutkan dalam sesi yang sama.
- Selesai: dokumen editable `Se.Noesa-Ikon-Semua-Role.figcraft` memiliki halaman `Arsip awal`, `Komponen v2`, `Preview role`, dan `Uji ukuran`. Frame `Component` pada v2 memuat 46 komponen unik (sumber 24 × 24 px, garis 2 px, tanpa latar). Katalog dikelompokkan sebagai Navigasi, Aksi, dan Status. Preview role memakai instance yang sama pada ukuran pakai, dengan state aktif. Matriks memuat semua ikon pada 16/20/24/32 px pada latar terang dan hijau; sisi hijau memakai override garis putih pada instance.
- Keputusan: Menu Pelanggan berbentuk tudung hidangan; Dapur diubah menjadi panci agar berbeda. Terlambat adalah jam dan tanda peringatan; Kuota adalah pengukur kapasitas; Laporan adalah dokumen ringkasan batang; Validasi adalah centang dalam kotak. Tanggal/Jadwal berbagi satu ikon kalender. Sudut dan ujung garis mengikuti lengkung halus logo, tanpa ornamen tambahan pada tiap ikon.
- Aset: 46 SVG transparan per ikon kini di `public/assets/component/`; preview katalog, navigasi 1×, dan matriks di `docs/04-implementasi/preview-ikon/`. Daftar lengkap dan pemetaan ada di `docs/04-implementasi/katalog-ikon.md`. Seluruh SVG berhasil diekspor; fallback PNG 4× tidak diperlukan.
- Verifikasi: 46 file SVG diparse sebagai XML, semuanya memiliki `viewBox 0 0 24 24`, ukuran 24 × 24, `fill=none`, dan tidak memiliki persegi latar. Preview PNG berhasil diekspor dan diperiksa visual. Dokumen FigCraft disimpan setelah revisi. Tidak menjalankan browser aplikasi, API, database, atau uji integrasi karena penerapan ke kode menunggu review pengguna. Tidak ada percobaan ekspor yang gagal.
- Berikutnya: minta review desain/asset; setelah disetujui, integrasikan ke layout dan kontrol UI serta uji aksesibilitas, state, dan breakpoint. Jangan menganggap halaman Arsip awal sebagai sumber akhir.

## Penerapan ikon pada website uji (24 November 2026)
- Pengguna menyetujui desain dan meminta aset di `public/assets/component/`, integrasi website uji, dan laporan. Seluruh 46 SVG dipindah ke sana; stylesheet `icons.css` memakai CSS mask dan `currentColor`. Dokumen FigCraft editable tetap di root. Integrasi presentasi mencakup 34 ikon aktif pada navigasi tiga role, kalender bersama, katalog/keranjang, status/konfirmasi, dan mata password. Dua belas ikon lain menjadi cadangan tanpa mengubah alur bisnis.
- Halaman uji statis `public/assets/component/preview.html` tersedia di server lokal `127.0.0.1:8096`; screenshot desktop/mobile dan login ada di `docs/04-implementasi/preview-ikon/`. Laporan lengkap: `docs/04-implementasi/laporan-uji-ikon-2026-11-24.md`; katalog aset/pemetaan: `docs/04-implementasi/katalog-ikon.md`.
- Lulus: 46/46 aset dan mask di Chrome desktop/mobile, GET aset dan login 200, sesi PHP bersih setelah memakai direktori sementara, `test-icons`, date-picker, cart-quantity, quota-ui, admin-dashboard, admin-back-navigation, PHP/JS lint, dan diff check. Browser suite lama berhenti pada overlap logo landscape/ekspektasi opacity pola; empat suite lain gagal pada fixture/alur di luar patch ikon. Tidak ada pengujian login penuh role dengan data nyata.
- Tidak membaca atau mengubah `.env`, tidak menjalankan migrasi/database, tidak commit/push. Server uji menggunakan session.save_path sementara di folder Temp sistem. Berikutnya: review visual pengguna, lalu uji halaman role dengan sesi uji nyata dan tindak lanjuti kegagalan suite lama secara terpisah.
- Atas koreksi pengguna, laporan, katalog, dan enam preview dipusatkan di `docs/04-implementasi/`; semua tautan terkait diperbarui. Folder `design/` kosong. Dokumen FigCraft editable tetap di root dan SVG runtime tetap di `public/assets/component/`.
