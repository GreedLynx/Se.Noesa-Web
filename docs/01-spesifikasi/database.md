# Database

Migrasi `029_order_receipt_confirmation.sql` memperluas CHECK `pesanan.status` agar menerima `diterima`. Waktu konfirmasi menggunakan `status_updated_at` saat pelanggan mengubah status dari `selesai`. `v_kuota_harian` tetap menghitung pemakaian pesanan yang diterima. `v_rekap_produksi_harian` sudah memasukkan status tersebut melalui aturan yang hanya mengecualikan pesanan ditolak dan dibatalkan.

Pilihan jam pengiriman Pelanggan disimpan bersama tanggal pada `pesanan.tgl_kirim` (`TIMESTAMPTZ`) dalam zona Asia/Jakarta. Input waktu di form dan tampilan jam pada riwayat memakai kolom yang sudah ada, tanpa migrasi.

Tenggat satu jam hanya berlaku untuk unggah bukti pertama saat status `menunggu_pembayaran`. Setelah bukti tersimpan, status `menunggu_validasi` mengizinkan penggantian tanpa tenggat asli sampai Admin memvalidasi. Perubahan ini memakai kolom dan status yang sudah ada, tanpa migrasi.

Bar tahap pada detail riwayat Pelanggan memakai `pesanan.status`. `menunggu_pembayaran` menyorot sampai Pembayaran, `menunggu_validasi` sampai Verifikasi, dan `diproses` sampai Diproses. Pemetaan tahap ada di UI.

Penerapan ikon SVG pada website uji tidak mengubah tabel, kolom, VIEW, migrasi, atau data tersimpan.

Urutan info checkout, penulisan merek, logo autentikasi, dan pola background
Pelanggan tidak memerlukan perubahan skema atau migrasi. Background memakai
salinan aset `foto/Pattern_Se.Noesa_Background.png` di `public/assets/img/Pattern_Se.Noesa_Background.png`;
opacity dekorasi 40% hanya diterapkan lewat CSS, tanpa state database baru.
Pembesaran dan pemusatan logo login/register desktop serta animasi pattern juga hanya perubahan CSS.

Pemberitahuan kegagalan pembayaran Pelanggan hanya state UI lokal; tidak disimpan
sebagai notifikasi database. Penanganan ulang status memakai endpoint baca yang
sudah ada, tanpa perubahan skema, mutasi upload otomatis, atau aturan pembayaran.
Visibilitas angka sisa di bawah 50% memakai `kuota` efektif dan `sisa` dari katalog;
pilihan jumlah lokal pada detail tidak mengubah kuota tersimpan. Tidak ada migrasi
untuk kedua revisi ini.

Header sticky, pintasan search katalog, animasi sidebar mobile, dan kalender bersama tidak memerlukan perubahan skema atau migrasi; state interaksi hanya berada di browser.

Sidebar dan hamburger Pelanggan menggunakan state tampilan di browser tanpa penyimpanan database.

Ringkasan panel tanggal katalog hanya mengubah tampilan pesan berdasarkan respons katalog; tidak mengubah tabel, kuota tersimpan, atau migrasi.

Produk dengan sisa nol kini tetap dikirim dalam daftar katalog agar pelanggan melihat statusnya. Perubahan ini hanya pada filter respons API dan tampilan; perhitungan sisa, validasi checkout, dan skema database tetap sama.
Kartu mobile dan label stok habis hanya perubahan CSS/HTML; tidak memerlukan migrasi.
Pemindahan label ke pojok kartu juga hanya mengubah struktur kartu dan CSS.
Pilihan gaya pita abu pada label tetap tidak mengubah skema maupun data.

Kontrol jumlah di keranjang Pelanggan mengubah pilihan lokal sebelum checkout. Perubahan kontrol ini tidak memerlukan migrasi atau penulisan kuota. Checkout tetap memeriksa kuota pada tanggal kirim.

Kredensial koneksi PDO tidak disertakan sebagai argumen di stack trace PHP. Perubahan ini tidak memerlukan migrasi.

Navigasi kembali Admin menyimpan konteks asal pada query URL halaman, tanpa
perubahan tabel, kolom, VIEW, migrasi, atau data pesanan. Filter navigasi bukan
data sesi/database dan tidak mengubah perhitungan kuota maupun pembayaran.

Foto bukti pesanan tersimpan melalui path `pesanan.foto_kiriman`. Penyelesaian
pesanan mempertahankan path dan file foto; perbaikan tampilannya tidak mengubah skema.

## Sumber kuota aktif

Skema awal `database/schema.sql` dilanjutkan seluruh migrasi melalui
`php scripts/migrate.php`. Runner memakai advisory lock prepared dan transaksi
per file; nama file tercatat di schema_migrations.

- `produk.kuota_harian`: default per hari, integer tidak negatif, default 50
  porsi setelah migrasi 017.
- `kuota_harian(produk_id,tanggal,kuota)`: override kapasitas total per tanggal;
  UNIQUE produk/tanggal dan indeks tanggal/produk berasal dari migrasi 008.
- Efektif `COALESCE(override.kuota, produk.kuota_harian)`; override 0 valid.
- Rentang inklusif dimaterialisasi menggunakan generate_series dan satu UPSERT
  ON CONFLICT per request. Save terbaru menimpa overlap. Reset menghapus override
  terpilih dan kembali ke default, bukan histori override lama.
- Checkout tidak mengurangi kuota. Pemakaian aktif penahan kuota dihitung dari
  `detail_pesanan.qty` pada tanggal kirim Asia/Jakarta berdasarkan
  `daily_reserved_clause()` (`menunggu_validasi`, `diproses`, `selesai`, serta
  `menunggu_pembayaran` tanpa `bukti_bayar` yang tenggat 1 jam belum habis);
  `ditolak`, `dibatalkan`, dan unpaid kedaluwarsa tidak dihitung. Sisa minimal 0.
- Perubahan kuota default maupun override tidak dapat menurunkan kuota efektif di
  bawah pemakaian aktif tanggal terdampak (ditolak HTTP 409). Aturan ini
  diperiksa dari tabel yang ada tanpa migrasi skema baru.

## Tanggal libur operasional

Migrasi `019_operational_holidays.sql` membuat tabel `tanggal_libur_operasional`
dengan rentang `tanggal_mulai` dan `tanggal_selesai` inklusif. `daily_quota_snapshot`
menerapkan overlay kuota efektif 0 untuk seluruh produk dan kapasitas dapur
tanpa mengubah `produk.kuota_harian` atau `kuota_harian.kuota`; nilai aslinya
kembali berlaku saat rentang libur dihapus. Checkout dan perubahan rentang
libur memakai lock tabel yang sama agar checkout tidak lolos saat penutupan
sedang disimpan. Pesanan lama tidak diubah oleh migrasi atau pencatatan libur.
`jadwal_po` tetap dipertahankan sebagai FK `pesanan.jadwal_id`, bukan sumber
aturan tanggal operasional di UI.

Edit tanggal libur memperbarui rentang berdasarkan ID dalam transaksi dengan
lock tabel yang sama seperti tambah/hapus dan checkout. Tidak memerlukan
perubahan skema; tanggal yang keluar dari rentang kembali memakai kuota asal
kecuali masih tercakup rentang libur lain.
GET daftar libur membaca pesanan aktif yang tanggal kirim WIB-nya tertutup
melalui `EXISTS`, sehingga rentang tumpang tindih tidak menggandakan pesanan.
Daftar ini tidak mengubah status atau kuota dan tidak memerlukan migrasi baru.

## Rekap produksi harian

Migrasi `020_daily_production_report.sql` membuat VIEW
`v_rekap_produksi_harian`, yang mengelompokkan jumlah porsi per menu, pesanan,
dan tanggal kirim Asia/Jakarta. Pesanan `ditolak` dan `dibatalkan` dikecualikan.
Dashboard Admin memfilter VIEW tersebut menurut tanggal pilihan, lalu memakai
id pesanan untuk tautan ke detail dan checklist yang sudah ada.

VIEW ini harus tersedia di database aplikasi sebelum rekap digunakan. Ledger
memakai nama file lengkap: migrasi lain bernomor 020 tidak menggantikan
`020_daily_production_report.sql`.

## Migrasi 015 dan VIEW

`015_default_product_quota.sql` mengisi default produk lama dari override bertanggal
terbesar (DISTINCT ON, tanggal DESC, id DESC). Produk tanpa override mempertahankan
defaultnya. Override lama dipertahankan. Backfill hanya sekali melalui ledger;
jangan menjalankan file manual lagi setelah Admin mengubah default.

Migrasi menambahkan CHECK produk_kuota_harian_nonnegative_check serta mengganti
VIEW v_kuota_harian dengan urutan/tipe kolom tetap:
produk_id,tanggal,kuota,terpakai,sisa. FULL JOIN mempertahankan pemakaian tanpa
override dan mengambil default produk. Produk/tanggal tanpa override maupun
transaksi tidak membentuk baris VIEW; helper laporan memakai LEFT JOIN dan
fallback default. Tidak menghasilkan deret tanggal tanpa batas.

Preflight read-only memeriksa nilai negatif dan dry-run selalu rollback sebelum
penerapan aktif. Data negatif tidak diperbaiki otomatis.

## Kuota default 50 porsi

Migrasi 017 mengatur `produk.kuota_harian` ke 50 untuk produk yang sudah ada
dan default kolom untuk produk baru. Nilai ini berlaku setiap tanggal tanpa
override di `kuota_harian`; override tanggal yang sudah tersimpan tetap berlaku.

## Batas pembayaran

Migrasi 018 mengizinkan status `dibatalkan`, membuat indeks pesanan yang belum
dibayar, dan mengecualikan pesanan `ditolak`/`dibatalkan` dari VIEW kuota.
`app/order-expiration.php` membatalkan pesanan `menunggu_pembayaran` setelah
satu jam berdasarkan `created_at`, hanya bila tidak ada bukti; jadwalkan
`scripts/expire-unpaid-orders.php --apply` setiap menit setelah inventaris/dry-run.
Katalog dan riwayat tidak memicu perubahan status. Helper memakai UPDATE
bersyarat atomik; CLI mempertahankan guard kegagalan dan mode read-only.

Dua migrasi bernomor 016 memiliki nama file berbeda dan tetap dipertahankan
untuk kompatibilitas ledger instalasi kedua branch. Runner mengurutkan nama
file lengkap; migrasi 018 mengulang constraint/VIEW yang setara dengan
016_order_cancellation tanpa menghapus data atau mengubah tipe kolom.

## Pesanan offline Admin

Migrasi 019 menambah `pesanan.sumber`, bernilai `online` (default untuk transaksi
lama dan checkout pelanggan) atau `offline`. Pesanan yang dicatat Admin langsung
berstatus `diproses`, menyimpan snapshot harga/detail, dan memakai perhitungan,
lock, kuota produk, serta batas dapur tanggal kirim yang sama dengan checkout.
Dengan demikian pesanan offline segera mengurangi sisa kuota pesanan online.

## Alasan penolakan pembayaran

Migrasi 020 menambahkan `pesanan.alasan_penolakan` (maksimal 500 karakter).
Penolakan pembayaran oleh Admin mewajibkan alasan; detail API pelanggan dan
riwayat menampilkan alasan tersebut untuk pesanan berstatus `ditolak`.

## Pemberitahuan perubahan menu

Migrasi 021 menambahkan tiga tabel tanpa mengubah `pesanan`, `detail_pesanan`,
status pesanan, status pembayaran, atau mekanisme kuota:

- `pemberitahuan_perubahan_menu` menyimpan produk sumber, snapshot kode/nama
  produk, catatan Admin, pembuat, dan waktu pembuatan.
- `pemberitahuan_perubahan_menu_opsi` menyimpan opsi yang tersedia untuk satu
  pemberitahuan (`menu_pengganti`, `hubungi_admin`, atau `tunggu_informasi`).
- `pemberitahuan_perubahan_menu_pesanan` menghubungkan pemberitahuan dengan satu
  `detail_pesanan`, menyimpan status respons, snapshot menu/kuantitas/harga lama
  dan pengganti, serta audit konfirmasi dan penyelesaian selisih harga.

Satu detail pesanan hanya dapat ditautkan satu kali pada pemberitahuan yang sama.
Relasi pemberitahuan, opsi, dan detail memakai `ON DELETE RESTRICT`; menghapus
pesanan/detail yang menjadi target tidak menghapus riwayat pemberitahuan.
Referensi produk lama/pengganti dapat menjadi NULL bila produk dihapus, tetapi
snapshot kode, nama, dan harga tetap tersimpan. Perubahan kuota atau penonaktifan
produk tidak menghapus tabel-tabel ini.

`status_respons` dan `status_penyelesaian_selisih` hanya mencatat alur pemberitahuan
dan penyelesaian selisih; keduanya bukan status pesanan maupun pembayaran.
`selisih_total` menyimpan selisih bertanda: positif untuk tagihan pelanggan dan
negatif untuk pengembalian. Status penyelesaian dapat menandai tindak lanjut
manual tanpa memindahkan dana atau mengubah status pembayaran.

Target pemberitahuan mengacu ke detail pesanan, sehingga kepemilikan pelanggan
harus selalu ditentukan melalui `detail_pesanan.pesanan_id` dan
`pesanan.user_id` pada query/API pelanggan. Pesanan offline tetap dapat ditautkan
untuk tindak lanjut manual karena target menggunakan detail pesanan dan tidak
mewajibkan `pesanan.user_id`.

Status pesanan aktif untuk pemilihan target adalah `menunggu_pembayaran`,
`menunggu_validasi`, dan `diproses`, mengikuti status yang masih dapat
ditindaklanjuti dalam alur pesanan saat ini. Status terminal tetap tersimpan
sebagai riwayat, tetapi tidak menjadi target pemberitahuan baru. Migrasi tidak
membuat pemberitahuan historis dan tidak menjalankan penggantian, pembatalan,
atau perubahan status otomatis.

Migrasi 022 menambahkan snapshot total pesanan sebelum/sesudah persetujuan serta
audit Admin dan catatan untuk tindak lanjut manual. Persetujuan memperbarui detail
menu dan total pesanan secara transaksional; status pesanan/pembayaran tidak
diubah. Selisih bertanda dicatat sebagai menunggu tagihan atau pengembalian.
Penyelesaian tersebut tetap manual dan tidak memindahkan uang.

Migrasi 023 menambahkan audit penutupan respons (`jenis_penutupan`,
`alasan_penutupan`, `ditutup_oleh`, `ditutup_at`) sehingga penolakan penggantian
serta penutupan otomatis oleh pembatalan/kedaluwarsa pesanan terekam tanpa
menghapus riwayat.

Migrasi 024 menambahkan audit harga katalog pada konfirmasi penggantian:
`harga_katalog_saat_konfirmasi` (harga produk pengganti pada tabel `produk`
saat Admin menyetujui) dan `perbedaan_harga_katalog` (selisih harga katalog
terhadap snapshot pelanggan, bertanda). Keduanya hanya audit: total pesanan
tetap memakai harga snapshot yang dikunci saat pelanggan memilih
(`MENU_NOTICE_PRICE_POLICY = 'snapshot_saat_pelanggan_memilih'`), dan
pembayaran tidak diubah. CHECK idempoten memastikan kedua kolom selalu
terisi bersama dan harga katalog tidak negatif.

Locking: urutan lock tabel kanonik `produk` → `kuota_harian` →
`tanggal_libur_operasional` (SHARE ROW EXCLUSIVE) dibungkus
`daily_quota_lock_tables()` dan dipakai checkout pelanggan, pesanan offline,
respons penggantian pelanggan, konfirmasi/penolakan Admin, edit produk Admin
(`products.php`), serta `save`/`reset`/`delete` override (`kuota-harian.php`). Urutan sama
pada semua pemanggil mencegah deadlock; pengecekan kuota dan tanggal libur
berlangsung dalam satu transaksi dengan penyimpanan pesanan atau perubahan kuota.

Runner `scripts/migrate.php` mengurutkan nama file migrasi lengkap, merekam nama
file di `schema_migrations`, dan menjalankan setiap file dalam transaksi.
Migrasi 021 menggunakan `CREATE TABLE IF NOT EXISTS` dan `CREATE INDEX IF NOT
EXISTS`; migrasi 022 menambahkan kolom secara idempoten. Pemanggilan ulang
melalui runner melewati file yang sudah tercatat. Definisi akhir tabel dan
indeks juga ada pada `database/schema.sql` untuk instalasi baru. File skema
tersebut menghapus tabel saat inisialisasi; jangan jalankan pada database yang
sudah berisi data.

## Penguncian

Checkout dan seluruh jalur penulisan kuota menggunakan transaksi dengan lock
tabel kanonik `produk` → `kuota_harian` → `tanggal_libur_operasional` dalam
`SHARE ROW EXCLUSIVE MODE` melalui `daily_quota_lock_tables()`
(`app/daily-quota.php`). Pemanggilnya meliputi checkout pelanggan, pesanan
offline, respons penggantian pelanggan, konfirmasi/penolakan penggantian Admin,
penjadwalan libur, edit produk di `public/admin/api/products.php` (`$id > 0`),
serta `save`, `reset`, dan `delete` (bersama `FOR UPDATE OF k`) di
`public/admin/api/kuota-harian.php`. Pertahankan urutan lock ini pada semua
pemanggil agar bebas deadlock dan checkout baru tidak menyelinap di antara
pemeriksaan pemakaian dan penyimpanan kuota.

Penjagaan kuota terpakai menghitung pemakaian aktif per tanggal kirim
Asia/Jakarta (`(p.tgl_kirim AT TIME ZONE 'Asia/Jakarta')::date`) dari
`detail_pesanan.qty` dan `daily_reserved_clause('p')`, menolak HTTP 409 bila
kuota efektif target di bawah porsi aktif pada tanggal terdampak (tanpa
mengubah pesanan lama), serta tidak memerlukan migrasi skema baru. Batas dapur
80% tetap berasal dari jumlah kuota efektif tanggal itu (override/default
semua produk, 0 saat libur) sebelum mengambil `floor` 80%-nya; VIEW laporan dan
checkout memakai kuota produk efektif yang sama.

## Migrasi 026: minimum pemesanan 4 porsi

`produk.min_pesan` memiliki default dan batas minimum 4 porsi. Migrasi 026
memulihkan nilai 10 menjadi 4 setelah normalisasi pada migrasi 025; nilai di
atas 10 tetap menjadi minimum khusus produk.

## Migrasi 021: metadata dan tinjauan pembatalan Admin

`021_cancellation_admin_review.sql` menambahkan empat kolom nullable pada `pesanan`:

- `sumber_pembatalan VARCHAR(12)`: CHECK hanya `pelanggan` atau `otomatis`.
- `status_sebelum_batal VARCHAR(24)`: CHECK hanya tiga status asal pembatalan.
- `pembatalan_ditinjau_at TIMESTAMPTZ`: waktu tinjauan pertama.
- `pembatalan_ditinjau_oleh INT REFERENCES users(id) ON DELETE SET NULL`:
  Admin peninjau pertama. Penghapusan akun mempertahankan waktu tinjauan.

Migrasi tidak mengisi sumber/status asal yang tidak diketahui pada data lama.
Pembatalan lama tetap belum ditinjau sampai Admin menandainya. Sumber/status asal
pembatalan baru disimpan bersama perubahan status dalam satu UPDATE: pelanggan
berasal dari endpoint pemilik pesanan, otomatis berasal dari job kedaluwarsa.
Tenggat H-2/satu jam dan ketentuan bukti pembayaran tetap berlaku.

VIEW `v_pembatalan_pesanan` memuat satu baris per status batal, metadata tinjauan,
nama peninjau dari LEFT JOIN users, dan dua flag pemeriksaan pembayaran/produksi.
Keberadaan bukti bukan kepastian uang diterima; VIEW tidak mengklaim refund selesai.
`idx_pesanan_pembatalan_belum_ditinjau` adalah indeks parsial berdasarkan
`status_updated_at DESC, id DESC` untuk status batal yang belum ditinjau.

POST tinjauan Admin memakai `SELECT ... FOR UPDATE` dan UPDATE bersyarat
`pembatalan_ditinjau_at IS NULL`. Pembatalan ditinjau bersama untuk seluruh Admin;
dua request bersamaan/ulang mempertahankan peninjau dan waktu pertama. UPDATE
tinjauan tidak menyentuh `status_updated_at`, sehingga waktu pembatalan tetap utuh.
Riwayat tetap dapat dibaca setelah tinjauan dan tidak ada kolom status refund baru.
UI detail menampilkan metadata pembatalan dalam grid ringkasan terpisah dari
header, tanpa menggandakan badge status pesanan.

Pemberitahuan Dashboard memfilter VIEW dengan `reviewed_at IS NULL` tanpa batas
umur atau filter tanggal kirim. Terapkan migrasi 021 sebelum kode yang membaca
kolom/VIEW ini. Penerapan terarah 021 pada database aplikasi sudah diverifikasi;
47 pesanan tidak berubah dan 15 pesanan batal terbaca pada VIEW. Pengujian mutasi
tetap dijalankan hanya di PostgreSQL terisolasi.

## Migrasi dan kompatibilitas lain

- Migrasi 010: idx_pesanan_created_status, idx_detail_pesanan_produk,
  idx_pesanan_delivery_status.
- Migrasi 012/013: token/OTP reset password memakai IF NOT EXISTS.
- Migrasi 014: CHECK harga/kuota/total/kapasitas tidak negatif, qty positif,
  minimum produk 4 porsi, urutan tanggal jadwal.
- Kolom lama produk.kuota dan produk.terpakai tetap ada tetapi tidak dipakai sebagai
  sumber kuota/counter. pesanan.pax mengikuti skema sampai rename disetujui.
- Dispatch memakai detail_pesanan.sudah_dicek dan tabel pesanan_foto_kiriman
  untuk menyimpan banyak foto. Kolom pesanan.foto_kiriman tetap dipertahankan
  sebagai kompatibilitas foto lama dan di-backfill oleh migrasi 016.
- Status penolakan ditolak; produk.status_aktif belum ada.
- jadwal_po, kalender dan konfigurasi rahasia tidak diubah.

## Migrasi 016: pembatalan

Pemulihan tampilan kartu pembatalan pelanggan tidak mengubah skema atau kontrak waktu.

`016_order_cancellation.sql` menambahkan `dibatalkan` ke `pesanan_status_check`
tanpa mengubah lima status lama. VIEW `v_kuota_harian` diganti dengan kolom/tipe
tetap, mengecualikan `ditolak` dan `dibatalkan`, sama dengan helper checkout.
Migrasi 006/015 tidak diubah. Tidak ada kolom, tabel, indeks, atau counter baru.
Skema awal juga menerima status batal; tetap jalankan seluruh migrasi sesudahnya.

`created_at` TIMESTAMPTZ menjadi dasar tenggat satu jam. Batas H-2 memakai tanggal
pengiriman/hari sekarang pada Asia/Jakarta, bebas dari zona sesi database.
Cancel/upload pembayaran dan upload galeri mengunci baris pesanan sebelum menulis.
Cancel/upload pembayaran memakai UPDATE bersyarat dan memeriksa
waktu aktual database setelah lock. Job memakai UPDATE bersyarat atomik yang
mengecek ulang status/bukti setelah menunggu lock. Urutan lock checkout tidak diubah.

Tidak ada penghapusan pesanan, detail, bukti, maupun foto. Refund manual di luar
aplikasi; tidak ada tabel status refund baru. Inventaris/dry-run job read-only;
lihat urutan aktivasi di README. Migrasi 021 sudah diterapkan; job kedaluwarsa
tetap memerlukan aktivasi terpisah sesuai urutan di README.

## Migrasi 022: tawaran jadwal pengganti

`022_order_reschedule_offer.sql` membuat `penawaran_jadwal_ulang`, satu baris per
pesanan dengan status asal, snapshot tanggal asal, alasan Admin, tanggal usulan,
status tawaran, Admin pembuat, waktu pembuatan, batas berlaku, dan waktu jawaban.
FK pesanan memakai ON DELETE CASCADE; akun Admin memakai ON DELETE SET NULL.
Status pesanan tidak ditambah. Tawaran yang menunggu tidak mengubah pesanan atau
memesan kuota tanggal tujuan. Saat diterima, endpoint membaca rincian menu dari
database dan memakai helper/lock kuota yang sama dengan checkout sebelum
memindahkan tanggal. Job tenggat satu jam membatalkan unpaid dan sekaligus
menandai tawarannya kedaluwarsa.

Admin dapat memperbarui tawaran selama belum dijawab; `dibuat_at` diperbarui
sebagai token versi agar pelanggan tidak dapat mengirim jawaban dari halaman
tawaran lama. Penolakan pelanggan mengalihkan pesanan ke `dibatalkan` dengan
metadata sumber pelanggan yang sudah tersedia pada migrasi 021. Informasi
kontak dan arahan refund ditampilkan dari konfigurasi serta status tawaran yang
sudah ada, tanpa kolom atau migrasi baru.

## Pencarian rekonsiliasi pembayaran terlambat

Migrasi `026_late_payment_reconciliation.sql` tetap menjadi sumber tabel
`pembayaran_terlambat`. Pencarian calon pesanan dilakukan pada `pesanan`
berstatus `dibatalkan` yang belum tercatat, sebelum `LIMIT 100`. Pencarian
catatan yang sudah ada memakai JOIN ke `pesanan`; keduanya memfilter nama
pemesan atau kode melalui parameter PDO. Tidak ada perubahan skema, status
pesanan, kuota, atau audit log untuk pencarian ini.

## Migrasi 030: notifikasi tanggal libur per pesanan

`030_operational_holiday_order_notifications.sql` membuat
`pemberitahuan_libur_pesanan` untuk menyimpan tanggal asal, tanggal baru, status
pilihan pelanggan, waktu baca/respons, dan tenggat 24 jam. Satu pesanan hanya
memiliki satu notifikasi yang sedang menunggu; riwayat selesai tetap disimpan.
Jadwal ulang memakai lock dan validasi kuota yang sama dengan checkout.
Permintaan WhatsApp membatalkan pesanan, sementara refund uang tetap ditangani
Admin di luar aplikasi. Job expiration membatalkan pesanan yang belum merespons
jika tanggal asal masih tercatat sebagai hari libur.
