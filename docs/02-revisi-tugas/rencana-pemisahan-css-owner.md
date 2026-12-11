# Rencana pemisahan CSS Owner

Status: implementasi selesai; verifikasi visual menyeluruh belum dilakukan.
Tanggal: 11 Desember 2026.

## Tujuan

Memindahkan CSS khusus halaman Owner dari `public/assets/css/app.css` ke
`public/owner/assets/owner.css`, mengikuti struktur stylesheet per role yang
sudah digunakan Admin dan Pelanggan. Hasil pemindahan harus mempertahankan
tampilan dan perilaku responsif yang tersedia sekarang.

## Temuan awal

- `public/owner/partials/layout.php` memuat `app.css`, `icons.css`, dan
  `date-picker.css`. Fungsi `head()` juga dipakai halaman autentikasi dengan
  argumen `$auth = true`; `data-role="owner"` sendiri belum cukup untuk
  membedakan halaman Owner dari autentikasi.
- `public/index.php` memuat `app.css` untuk splash. `public/partials/layout.php`
  juga merujuk file ini; pemakai layout tersebut perlu diperiksa saat inventarisasi.
- `app.css` mencampur reset, variabel, animasi, autentikasi, splash, navigasi
  Owner, dashboard, pesanan, detail, produk, dan media query. Aturan serta
  override tersebar di beberapa bagian, sehingga pemindahan tidak dapat
  ditentukan hanya dari nama class atau satu rentang baris.
- Selector generik seperti `.app`, `.row`, tombol, dialog, dan animasi perlu
  diperiksa pemakaiannya oleh autentikasi maupun Owner sebelum dipindahkan.
- `public/owner/dashboard.php` masih mempunyai `<style>` dan style inline,
  termasuk style dinamis untuk tinggi batang grafik. Hal ini dicatat sebagai
  dependensi; pemindahan stylesheet utama tidak sekaligus merombak grafik.
- `scripts/owner/test-owner-revisions.cjs` membaca dan memeriksa selector dari
  `app.css`, serta menyusun fixture browser dari daftar stylesheet eksplisit.
  `scripts/shared/test-date-picker.cjs` juga menganggap CSS Owner ada di
  `app.css`. Fixture autentikasi Pelanggan membaca stylesheet tersebut pula.
- Ada perubahan lokal audit format CSS/PHP yang sedang dikerjakan terpisah.
  Implementasi pemisahan perlu mempertahankan perubahan tersebut.

## Struktur tujuan

| File | Tanggung jawab setelah pemindahan |
| --- | --- |
| `public/assets/css/app.css` | Dasar yang masih dipakai bersama, autentikasi, dan splash |
| `public/owner/assets/owner.css` | Layout, navigasi, komponen dan halaman khusus Owner, termasuk media query serta override khusus Owner |
| `public/assets/css/date-picker.css` | Pemilih tanggal bersama seluruh role |
| `public/assets/component/icons.css` | Ikon bersama seluruh role |

Pada halaman Owner, muat `owner.css` setelah `app.css`. Pertahankan urutan
relatif terhadap stylesheet ikon dan pemilih tanggal sesuai dependensi hasil
inventarisasi. Halaman autentikasi yang memakai layout Owner tidak memuat
`owner.css`. Gunakan kondisi `$auth` yang sudah ada dan versioning `filemtime()`
untuk aset baru.

## Batas pekerjaan

- Pemisahan file, penyesuaian pemuatan aset, dokumentasi, dan fixture terkait.
- Pertahankan nama class, nilai deklarasi, breakpoint, animasi, serta hak akses
  Owner yang bersifat baca saja.
- Terapkan format blok CSS terbaca dengan indentasi empat spasi pada file baru.
- Perubahan desain, aktivasi Bootstrap, pergantian font, penghapusan aturan
  yang dianggap mati, dan refactor JavaScript berada di luar tahap ini.
- Ekstraksi `<style>` atau style inline dashboard ditunda agar pemindahan
  `app.css` mempunyai cakupan yang jelas. Catat sisa gaya lokal setelah selesai.

## Langkah implementasi

### 1. Inventarisasi selector dan dependensi

- [ ] Catat kondisi branch dan diff lokal; gunakan branch kerja dari `dev`
  sesuai aturan proyek tanpa menyertakan perubahan tugas lain dalam commit.
- [x] Telusuri seluruh pemuat `app.css`, termasuk pemakai layout bersama.
- [x] Kelompokkan setiap blok menjadi khusus Owner, khusus autentikasi/splash,
  atau dipakai bersama. Catat selector, media query, keyframes, variabel,
  urutan sumber, serta halaman pemakainya.
- [x] Periksa penggunaan class pada markup PHP dan markup yang dibuat
  `public/assets/js/app.js`, termasuk dialog, status pesanan, dan kondisi kosong.
- [ ] Rekam tampilan acuan Owner dan autentikasi pada ukuran dalam matriks
  verifikasi sebelum mengubah stylesheet.

### 2. Ekstraksi CSS Owner

- [x] Buat `public/owner/assets/owner.css`; pindahkan semua blok khusus Owner
  beserta override dan media query dalam urutan relatif yang sama.
- [x] Pertahankan aturan yang dipakai bersama di `app.css`. Bila sebuah aturan
  mencampur selector Owner dan autentikasi, pecah sesuai pemakaiannya tanpa
  mengubah spesifisitas.
- [x] Periksa interaksi cascade: aturan bersama yang semula berada setelah
  aturan Owner dapat menghasilkan nilai berbeda setelah ekstraksi. Pastikan
  nilai akhir pada kondisi yang sama tetap setara, lalu tempatkan override
  Owner secara eksplisit bila diperlukan.
- [x] Telusuri setiap `url(...)` pada aturan yang dipindah. Sesuaikan path dari
  direktori baru agar gambar atau aset tetap menunjuk berkas yang sama.
- [x] Pastikan variabel dan keyframes tersedia bagi kedua kelompok halaman;
  hindari menyalin seluruh `app.css` sebagai solusi pemisahan.

### 3. Integrasi layout dan fixture

- [x] Tambahkan pemuatan `owner.css` hanya untuk `!$auth` pada
  `public/owner/partials/layout.php`, dengan path dan `filemtime()` yang benar.
- [x] Sesuaikan pemeriksaan selector dan fixture Owner pada
  `scripts/owner/test-owner-revisions.cjs` agar memuat susunan CSS sebenarnya.
- [x] Sesuaikan pemetaan CSS Owner pada `scripts/shared/test-date-picker.cjs`
  agar pemeriksaannya tetap mencakup gaya dasar dan gaya khusus Owner.
- [x] Pertahankan fixture autentikasi dengan stylesheet yang benar-benar
  dimuat halaman autentikasi.

### 4. Verifikasi dan dokumentasi

- [x] Jalankan pemeriksaan whitespace diff dan sintaks PHP layout yang diubah.
- [x] Jalankan regresi Owner dan pemilih tanggal yang relevan; gunakan API
  fixture atau lingkungan uji terisolasi, tanpa mengubah database aplikasi.
- [ ] Bandingkan tampilan sebelum/sesudah sesuai matriks di bawah, periksa
  computed style komponen yang terdampak cascade, serta kegagalan muat aset.
- [x] Perbarui `docs/00-panduan/peta-kode.md` untuk seluruh referensi CSS Owner
  yang berpindah; perbarui daftar struktur aset di `README.md` bila terdampak.
- [x] Perbarui HANDOFF dan status rencana hanya berdasarkan hasil yang benar-benar
  dijalankan. Catat kegagalan atau bagian yang belum terverifikasi.

## Matriks verifikasi

| Area | Kondisi yang diperiksa |
| --- | --- |
| Dashboard Owner | Filter tanggal, grafik, tooltip, ringkasan, kondisi data kosong dan gagal muat |
| Pesanan Owner | Tab/status, pencarian, filter tanggal, daftar kosong, status pembatalan dan tawaran jadwal |
| Detail pesanan | Navigasi kembali, foto, status, dialog, dan isi panjang |
| Produk Owner | Kartu, status ketersediaan, kalender, ringkasan kuota, dan grid desktop |
| Metode pembayaran Owner | Daftar/detail yang sudah tersedia dan layout baca saja |
| Navigasi Owner | Sidebar/menu mobile, backdrop, fokus keyboard, dan dialog Keluar |
| Autentikasi dan splash | Login, register, lupa password, logo, background, dan navigasi |
| Komponen bersama | Kalender dan ikon tetap benar pada Owner, Admin, dan Pelanggan |

Ukuran acuan: lebar 320, 390, 759, 760, 899, 900, dan 1280 piksel;
tambahkan layar pendek 390 × 480 serta kondisi reduced motion. Bandingkan
halaman yang relevan pada batas breakpoint, tanpa mengharuskan setiap kondisi
data diuji di seluruh ukuran.

## Kriteria selesai

- Gaya khusus Owner yang telah diinventarisasi berada di `owner.css` dan tidak
  lagi dimuat oleh halaman autentikasi/splash.
- Aturan bersama tetap tersedia tanpa duplikasi seluruh stylesheet.
- Seluruh halaman dalam matriks mempertahankan tampilan, fokus, interaksi,
  responsivitas, dan pemuatan aset pada kondisi yang diverifikasi.
- Fixture mengikuti struktur CSS baru dan pemeriksaan terkait lulus.
- Peta kode dan catatan hasil verifikasi mencerminkan lokasi kode sebenarnya.

## Pemisahan commit dan pemulihan

Usulan commit implementasi: `refactor: pisahkan stylesheet khusus owner`.
Sertakan pemindahan CSS, integrasi layout, penyesuaian fixture, dan peta kode
dalam commit yang sama agar struktur aset selalu konsisten. Pemulihan dilakukan
dengan membalik commit pemisahan tersebut; hindari reset perubahan lokal tugas
lain. Dokumen ini hanya rencana dan belum menyatakan implementasi atau pengujian
telah selesai.

## Hasil pelaksanaan (11 Desember 2026)

- CSS khusus Owner dipindahkan ke `public/owner/assets/owner.css`; `app.css` menyimpan reset, autentikasi, splash, variabel, dan animasi bersama. Tidak ada `url(...)` di blok yang dipindahkan. Halaman Owner memuat stylesheet baru setelah `app.css`; halaman autentikasi tetap memakai `app.css`.
- Regresi Owner: kontrak statis dan VM lulus; Edge headless lulus untuk pesanan dan detail pada 390/1280 piksel, login dan splash pada 390/1280 piksel. Regresi kalender bersama lulus untuk Owner 320/390/1280 piksel, Admin 1280 piksel, dan Pelanggan 320/390/1280 piksel. Lint PHP layout dan pemeriksaan whitespace lulus. Percobaan Edge pertama di sandbox gagal karena proses GPU; pengulangan dengan izin luar sandbox lulus.
- Matriks screenshot acuan sebelum pemindahan dan perbandingan computed style menyeluruh belum dijalankan. Dashboard masih memakai `<style>` dan style inline untuk grafik sesuai batas pekerjaan.
- Pekerjaan dilakukan pada branch aktif `fix/perbaikan-audit-lintas-role` setelah commit audit PHP, bukan pada branch baru langsung dari `dev`. Commit pemisahan CSS berdiri sendiri (`28a28e5`).
