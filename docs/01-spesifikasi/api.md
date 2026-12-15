# API

## Alasan penolakan detail Pelanggan

- `GET pelanggan/api/orders.php?id=...` mengirim `alasan_penolakan` seperti respons daftar Riwayat. Nilai dapat NULL bila tidak ada alasan. Akses detail tetap dibatasi role Pelanggan dan `user_id` pemilik pesanan; pesanan akun lain tidak dikirim.

## Validasi telepon pendaftaran

- `POST api/auth.php?a=register` memeriksa `phone` sebelum INSERT: harus berupa string berisi 8-15 digit, boleh diawali `+` dan memakai pemisah spasi, kurung, titik, atau tanda hubung.
- Pemisah dibuang sebelum nomor disimpan. Nomor dengan seluruh digit sama (termasuk semua nol), karakter lain, panjang tidak sesuai, atau tipe bukan string ditolak HTTP 422 tanpa membuat akun.
- Pemeriksaan ini hanya memvalidasi pola, bukan kepemilikan atau keaktifan nomor. Akun lama dan alur login tidak diubah; CSRF tetap wajib untuk pendaftaran.

## Tanggal pilihan Menu

- Tanggal Menu disimpan pada `sessionStorage` dengan kunci `senoesa.catalogDeliveryDate` selama tab yang sama terbuka. Pilihan dipulihkan sebelum request katalog, termasuk setelah navigasi ke Riwayat/Notifikasi dan kembali ke Menu.
- Perubahan tanggal checkout ikut disimpan. Tanggal rusak atau lebih awal dari minimum H+7 yang diberikan server diganti dengan default terbaru.
- Jika penyimpanan browser diblokir, katalog tetap berjalan dengan tanggal default. Kontrak endpoint dan pemeriksaan kuota/tanggal di server tetap berlaku.

## Konfirmasi penerimaan pesanan

- `POST pelanggan/api/orders.php` dengan `{action: 'confirm_received', id}` dan CSRF mengubah pesanan online milik pelanggan dari `selesai` menjadi `diterima` serta menyimpan waktu melalui `status_updated_at`. Respons berhasil `{ok: true, status: 'diterima'}`. ID tidak valid menerima HTTP 422. Pesanan milik akun lain, offline, belum selesai, atau sudah diterima menerima HTTP 409. Percobaan ulang tidak mengubah catatan pertama.
- `GET pelanggan/api/orders.php?id=...` mengirim `can_confirm_received`; daftar `status=selesai` mencakup `selesai` dan `diterima`. Detail menyajikan foto kiriman seperti sebelumnya.
- Admin dan Owner memakai `tab=selesai` untuk kedua status. `counts.completed` menghitung keduanya dan item tetap membawa status aslinya. Detail membawa `status_updated_at` dan `can_confirm_received` untuk menampilkan waktu konfirmasi atau keterangan menunggu. Owner tetap hanya baca.

Integrasi ikon dari `public/assets/component/` hanya mengubah presentasi halaman; endpoint, parameter, respons JSON, dan aksi tetap sama.

Box `Info pemesanan` (`.catalog-policy`, termasuk keterangan `Pemesanan minimal H-7`) tampil di katalog (`public/pelanggan/index.php`) tepat di atas pemilih tanggal pengiriman serta di dialog checkout (`public/pelanggan/partials/layout.php`) sebelum field tanggal kirim; nama merek di UI Pelanggan dan splash ditulis `se.noesa`. Logo login/register dan background pola Pelanggan merupakan perubahan presentasi tanpa perubahan endpoint/payload.
Posisi dan ukuran logo login/register desktop serta animasi pattern hanya diatur oleh CSS.
Pada `public/assets/css/app.css`, breakpoint `< 760px` (`@media (max-width: 759px)`) yang di-scope ke `body[data-page="login"]` dan `body[data-page="register"]` membuat `.app.auth` memenuhi lebar dan tinggi viewport (`100vh`/`100dvh`) tanpa margin, border, radius, atau bayangan luar, serta mempertemukan `.hero` dan `.sheet` secara rata (`margin-top: 0`, `border-radius: 0`) dengan safe-area padding, penyesuaian lebar sempit (`< 360px`), dan viewport pendek (`max-height: 560px`). Layout desktop dua kolom `>= 760px` tetap dipertahankan (dengan penyesuaian layar pendek `max-height: 540px`). Perubahan ini hanya presentasi CSS tanpa mengubah endpoint atau payload autentikasi.
Helper layout bersama memakai URL `assets/` untuk halaman autentikasi di public
root dan `../assets/` untuk halaman Owner agar aset tetap termuat pada subdirektori.

## Pemberitahuan pembayaran dan angka sisa Pelanggan

Bar perkembangan pada detail riwayat menyorot sampai tahap **Pembayaran** saat GET detail mengembalikan `menunggu_pembayaran`. Saat bukti menunggu pemeriksaan Admin (`menunggu_validasi`), bar menyorot sampai **Verifikasi**. Validasi Admin memindahkan pesanan ke tahap **Diproses**. Pemetaan ini memakai status dari respons API yang sudah ada.

Kontrak `pelanggan/api/orders.php` (GET detail dan POST `action=upload_proof`) serta
`pelanggan/api/payment-methods.php` tetap. `customer.js` menampilkan kegagalan
pemuatan detail/metode/QRIS dan upload langsung di bagian pembayaran, bukan
menyimpan error ke halaman Notifikasi. Ada aksi muat ulang; POST upload tidak
diulang otomatis. Keberhasilan upload yang sudah dikonfirmasi server dibedakan
dari kegagalan refresh. Jika hasil upload belum dapat dipastikan karena koneksi
atau respons tidak valid, pelanggan harus memuat ulang status sebelum mengirim
lagi. Sesi berakhir tetap menuju login; konflik status/tenggat memuat ulang izin
upload dari server.

Sebelum POST bukti, browser menolak file di atas 2 MB dengan pesan ukuran dan tetap mengizinkan pemilihan file lain. API mengembalikan 422 untuk validasi file (termasuk batas PHP `UPLOAD_ERR_INI_SIZE`/`UPLOAD_ERR_FORM_SIZE`), sementara konflik status/tenggat tetap 409. Multipart dengan POST/FILES kosong dan body di atas 2 MB ditolak 413 setelah role/CSRF. Respons HTTP 413 multipart, termasuk HTML dari server, ditampilkan sebagai kesalahan ukuran tanpa meminta muat ulang status. Batas tepat 2 MB tetap diterima oleh validasi aplikasi; batas konfigurasi hosting tidak diubah.

Detail Riwayat mengambil metode pembayaran dan menampilkan QRIS selama pesanan `menunggu_pembayaran`, izin unggah aktif, dan tenggat masih berlaku. Saat tenggat habis, detail menutup bagian QRIS sebelum memuat ulang status. Bukti tersimpan dan izin penggantian pada `menunggu_validasi` mengikuti respons server.

Kartu katalog menampilkan angka sisa hanya saat `sisa < kuota * 0.5` dengan kuota
efektif positif dan valid untuk tanggal pilihan. Tepat 50% tidak ditampilkan.
Detail menerapkan ambang yang sama pada sisa setelah pilihan lokal/keranjang dan
memperbarui visibilitas saat jumlah berubah. Label Stok habis tetap tersedia;
aturan ketersediaan, kuota checkout, minimum/maksimum porsi, dan payload tidak berubah.

Header sticky Pelanggan, pintasan pencarian katalog, animasi sidebar mobile, dan animasi kalender bersama hanya mengubah UI; kontrak endpoint serta payload tetap sama. Tombol pintasan pencarian tidak memicu request katalog.

Navigasi Pelanggan memakai sidebar dengan tombol Keluar yang memanggil alur logout bersama. Hamburger mobile hanya mengatur visibilitas sidebar dan fokus keyboard.

Keranjang Pelanggan mengubah jumlah satu porsi per klik. Tambah dibatasi sisa kuota tiap menu. Kurangi berhenti di minimum menu, sekurang-kurangnya 4 porsi atau nilai `min_pesan` produk yang lebih tinggi, dan Hapus mengeluarkan menu dari keranjang. Checkout mengirim `items: [{id, qty}]` dan server memeriksa ulang kuota produk serta sisa kapasitas dapur.

Bootstrap menyembunyikan argumen fungsi dari stack trace PHP untuk melindungi kredensial. Format respons endpoint tetap sama.

## Query navigasi UI Admin

`admin/order-detail.php?id=...&return_to=...` menerima tujuan kembali opsional.
Nilainya hanya nama relatif `dashboard.php` atau `orders.php`, dengan query
`tgl_kirim`; khusus daftar juga `tab`, `review`, `source`, dan `q`. Query di-encode
sebagai satu nilai `return_to`. URL absolut, direktori lain, parameter asing,
duplikat/array, tanggal tidak valid, dan tujuan bersarang kembali ke `orders.php`.
`review` dan `source` hanya dipertahankan untuk tab `dibatalkan`.

Daftar menyimpan tab/tinjauan/sumber/pencarian ke URL tanpa menambah entri history;
tanggal yang sudah dipilih dipertahankan. Tombol kembali memakai href tervalidasi
server; klik biasa mengganti entri detail, sedangkan tab baru tetap native.
Parameter ini bukan parameter API JSON atau POST; kontrak endpoint tidak berubah.

Detail pesanan Admin tetap menampilkan `foto_kiriman` setelah status `selesai`.
Form upload hanya tampil saat `diproses`; endpoint dan payload tidak berubah.

## Kuota default dan override tanggal

Endpoint per role tetap di `public/<role>/api/`. Tanggal memakai YYYY-MM-DD dalam
Asia/Jakarta. Kalender bersama mengisi input dan memicu input/change; parameter
filter `tgl_kirim` tidak ditambahkan pada POST.

### Produk Admin

GET `admin/api/products.php` menerima `tgl_kirim` (default hari ini), kategori, q.
Respons `{items,count,tanggal}`. Setiap item menyertakan `kuota_default` (nilai produk),
`kuota` dan alias `kuota_harian` (kapasitas efektif tanggal filter), `terpakai`
(detail pesanan selain ditolak/dibatalkan), serta `sisa` minimal 0.

POST produk menyimpan metadata/gambar/min_pesan dan field `kuota_default`,
integer 0–2147483647 (default 50 bila tidak dikirim). Alias request `kuota_harian` diterima bila canonical tidak
dikirim. Nilai disimpan pada `produk.kuota_harian`; override tidak diubah.
Harga >=1, minimum >=4. Gambar baru wajib untuk produk baru, edit boleh mempertahankan
gambar. Respons sukses `{ok,id,gambar}`; input invalid HTTP 422. Role wajib Admin.
Saat edit (`id > 0`), endpoint membungkus simpan dalam transaksi dengan `daily_quota_lock_tables()` dan memeriksa pemakaian aktif (`daily_reserved_clause()`) pada tanggal tanpa override melalui `daily_quota_find_usage_conflict(..., false)` sebelum `UPDATE` atau `move_uploaded_file()`. Bila `kuota_default` baru di bawah porsi terpakai pada salah satu tanggal non-override, server menolak **HTTP 409** dengan payload `{error, tanggal, terpakai, minimum_kuota}` tanpa mengubah metadata atau meninggalkan file upload baru (dan me-rollback serta menghapus upload baru pada kegagalan). Tanggal yang sudah memiliki override di `kuota_harian` tidak membatasi edit default; nilai `0` diizinkan bila tidak ada pemakaian aktif. UI Admin (`public/admin/assets/admin.js`) menampilkan pesan error ke `#product-error`.

### Pesanan offline Admin

POST `admin/api/orders.php` menerima `action=create_offline`, `jenis_pesanan` (`dine_in` atau `delivery` sebagai nilai default), identitas
pemesan/penerima, `telepon`, `alamat`, `tgl_kirim`, `waktu_kirim`, catatan
opsional, dan `items:[{id,qty}]`. Pesanan dibuat dengan sumber `offline` dan
status `diproses`; kuota produk serta kapasitas dapur pada tanggal kirim
diperiksa dan dikunci secara atomik seperti checkout online. Respons sukses
`{ok,id,kode,total,status}` HTTP 201; kuota tidak cukup HTTP 422. Hanya Admin.
Delivery memerlukan alamat dan minimum produk. Form Dine-in memakai alamat internal dan menerima minimal satu porsi per menu.

POST `admin/api/orders.php` dengan `action=reject` wajib menyertakan
`alasan_penolakan` (1–500 karakter). Nilai disimpan bersama status ditolak dan
dikirim ke detail/riwayat pesanan milik pelanggan agar alasan penolakan jelas.


### Override Admin

POST `admin/api/kuota-harian.php` menerima:

- `action=save` (default), produk_id, tanggal_mulai, tanggal_selesai, kuota:
  UPSERT seluruh tanggal inklusif secara atomik. Kuota integer 0–2147483647.
- `action=reset`, produk_id, tanggal_mulai, tanggal_selesai: hapus override
  rentang sehingga kembali memakai default.
- Kompatibilitas: `tanggal` tunggal menggantikan tanggal_mulai; tanggal_selesai
  yang tidak dikirim sama dengan tanggal_mulai.
- `action=delete,id`: hapus satu override lama berdasarkan ID.

Save/reset mengembalikan `{ok,jumlah_tanggal}`, jumlah baris tersimpan/terhapus.
Tanggal harus nyata, urut, maksimal 366 tanggal inklusif. Input invalid/aksi tidak
dikenal HTTP 422; produk/baris tidak ditemukan HTTP 404. Kuota 0 menutup produk pada
tanggal itu bila tidak ada pemakaian aktif. Save terbaru menimpa tanggal overlap. Reset tidak memulihkan histori.
Seluruh aksi tulis (`save`, `reset`, `delete`) berjalan dalam transaksi dengan `daily_quota_lock_tables()` (`delete` juga mengunci baris dengan `FOR UPDATE OF k`) dan memeriksa pemakaian aktif (`daily_reserved_clause()`) sebelum menulis: `save` memeriksa tiap tanggal dalam rentang terhadap `kuota` baru, sedangkan `reset` (`hasOverride = true`) dan `delete` memeriksa tanggal terdampak terhadap `produk.kuota_harian` (default) yang kembali berlaku. Bila ada tanggal konflik, seluruh rentang/penghapusan dibatalkan secara atomik dan server mengembalikan **HTTP 409** dengan payload `{error, tanggal, terpakai, minimum_kuota}`. Pada UI Admin (`public/admin/assets/admin.js`), pesan error dari form/rentang maupun tombol hapus tunggal `[data-delete-kuota]` ditampilkan pada `#product-error` (serta `toast()` untuk hapus tunggal).

GET dengan produk_id mengembalikan `{items}` override per tanggal urut terbaru;
tambahan tanggal mengembalikan satu baris atau null. Seluruh aksi wajib Admin.

### Tanggal libur operasional Admin

Halaman Jadwal mengelola tanggal libur; tanggal operasional lain selalu dianggap
buka. GET `admin/api/holidays.php` mengembalikan
`{items:[{id,tanggal_mulai,tanggal_selesai}]}`. Dengan query
`preview_start` dan `preview_end` bertanggal YYYY-MM-DD, endpoint mengembalikan
`{items:[{id,kode,nama_pemesan,tanggal_kirim,status}]}` berisi pesanan aktif
dalam rentang tersebut. UI menampilkan hasil ini pada konfirmasi sebelum libur
disimpan. POST menerima `action=save`
(default) dengan `tanggal_mulai` dan `tanggal_selesai` YYYY-MM-DD, atau
`action=delete` dengan `id`. Rentang inklusif dan harus berurutan. Role wajib
Admin. `action=save` dengan `id` integer positif memperbarui rentang libur yang
ada; tanpa `id` menambahkan rentang baru. ID invalid menghasilkan 422 dan ID
yang sudah tidak ditemukan menghasilkan 404. Rentang tidak mengubah pesanan
lama atau kuota produk/override tersimpan.

Saat `action=save` berhasil, pesanan online aktif dalam rentang libur menerima
notifikasi in-app otomatis. Respons POST menyertakan jumlah pelanggan yang
diberi tahu dan jumlah pesanan yang perlu dihubungi manual. Pesanan offline
tidak menerima in-app. Pelanggan dapat memilih tanggal pengganti yang tersedia;
server mengunci dan memvalidasi ulang libur, kuota dapur, dan kuota setiap menu,
lalu memindahkan tanggal kirim sambil mempertahankan jam. Aksi refund mencatat
pembatalan pesanan lalu membuka WhatsApp Admin dengan kode pesanan dan ringkasan
pembayaran pada pesan awal. Dana tidak dipindahkan oleh aplikasi.

API pelanggan `pelanggan/api/holiday-notifications.php` menampilkan riwayat
notifikasi libur pada `pelanggan/notifikasi.php`. POST `{action:"reschedule",id,tanggal_baru}` langsung
memindahkan pesanan setelah validasi; POST `{action:"refund_whatsapp",id}`
membatalkan pesanan dan mengembalikan tautan WhatsApp Admin. Notifikasi yang
belum dijawab berakhir 24 jam sejak dikirim dan job membatalkan pesanan bila
tanggal tersebut masih libur. Tenggat pembayaran satu jam yang sudah berlaku
tetap berjalan lebih dulu untuk pesanan tanpa bukti bayar. Perubahan atau
penghapusan tanggal libur menarik notifikasi terbuka bila tanggal pesanan tidak
lagi termasuk hari libur.

GET `admin/api/holiday-notifications.php?status=semua&q=...&limit=20&offset=0`
menampilkan riwayat semua notifikasi pelanggan, terbaru lebih dulu, termasuk
status respons, tanggal asal/pengganti, batas respons, dan waktu tindak lanjut.
Filter status dan pencarian kode pesanan/nama/kontak tersedia. Respons juga
menyertakan ringkasan total, menunggu respons, jadwal dipindahkan, dan jumlah
yang dibuat dalam tujuh hari terakhir. Halaman Admin berada di
`admin/notifications.php`.

### Pembayaran terlambat Admin

GET `admin/api/late-payments.php?eligible=1&q=...` mencari pesanan
`dibatalkan` yang belum mempunyai catatan rekonsiliasi menurut nama pemesan
atau kode, lalu mengembalikan maksimal 100 hasil terbaru. GET
`admin/api/late-payments.php?q=...` mencari catatan rekonsiliasi yang sudah
dibuat dengan kriteria sama; tanpa `q` mengembalikan semua catatan. `q`
harus string, atau respons 422. Pencarian tidak mengubah pesanan dan tidak
membuktikan dana sudah diterima. POST `action=record`, `verify`, dan
`follow_up` tetap mengikuti validasi dan audit yang sudah ada. Pencatatan
bukti memakai multipart/form-data, sedangkan verifikasi memakai JSON.
Tab Pembayaran terlambat pada daftar Pesanan menampilkan catatan tercatat;
saat kata kunci diisi, tab juga menampilkan pesanan batal yang belum dicatat
dengan tautan ke form pencatatan.

### Katalog dan checkout pelanggan

GET `pelanggan/api/catalog.php` menerima kategori,q,tgl_kirim (default H+7).
Respons `{items,schedule,tanggal,tanggal_libur,maxKitchen,kitchenUsed,kitchenRemaining}`.
Field kuota item sama dengan produk Admin. `items` memuat semua produk yang cocok
dengan filter, termasuk yang sisa kuotanya 0 atau di bawah minimum. Produk yang
tidak dapat dipesan memiliki `available:false`; UI menonaktifkan tombol tambah,
tetapi detail dan sisa kuota tetap dapat dilihat. `habis` tetap memuat daftar
produk yang tidak dapat dipesan untuk peringatan. Tanggal invalid HTTP 422.
Produk dengan sisa 0 diberi label `Stok habis` di pojok kanan atas kartu;
label berbentuk pita abu dan tidak mengubah respons API atau aturan checkout.
GET `pelanggan/api/availability.php?start=YYYY-MM-DD&end=YYYY-MM-DD` mengembalikan
status per tanggal: `available`, `nearly_full`, `full`, `menu_empty`, atau `closed`.
Kapasitas dapur adalah 80% jumlah kuota efektif tanggal; kalender menandai status
dengan titik warna di bawah angka. Tombol `Tanggal tersedia` memilih status
`available` terdekat mulai H+7, hingga 12 bulan pencarian. Kapasitas checkout
Admin, Owner, Pelanggan, dan pesanan offline memakai snapshot bersama yang sama.
Saat `tanggal_libur` true, semua kuota dan kapasitas efektif 0; UI memberi
peringatan tanggal libur.
Panel tanggal katalog hanya menampilkan label dan pemilih tanggal saat normal;
pesan libur, kuota penuh/hampir penuh, dan menu habis muncul sesuai respons
katalog. Kontrak endpoint dan batas H+7 tidak berubah.

POST `pelanggan/api/orders.php` mengambil identitas dari session pelanggan, tgl_kirim,
dan `items:[{id,qty}]`. Produk berulang digabung dan minimum tiap menu mengikuti
`max(4, min_pesan)`. Harga dari database disimpan sebagai snapshot; alamat
harus milik pelanggan. Kuota dan batas dapur 80% diperiksa dalam transaksi terkunci.
Form Data pemesanan mengirim `waktu_kirim` dalam format `HH:mm` dengan nilai awal `12:00` yang dapat diubah. API menggabungkannya dengan `tgl_kirim` dalam zona Asia/Jakarta; pemanggil lama tanpa jam tetap memakai `12:00`. Respons daftar dan detail mengembalikan `tgl_kirim` yang memuat jam agar riwayat Pelanggan menampilkannya dalam WIB.
Sukses `{ok,id,kode,total}` HTTP 201, validasi `{error}` HTTP 422.
Checkout tetap di keranjang bila `GET ?addresses=1` gagal. Setelah `save_address` berhasil, form memilih ID alamat dari respons dan memakainya pada percobaan checkout berikutnya. Saat penolakan sudah pasti, alamat dan jam dipertahankan ketika dialog dibuka ulang. Jika hasil POST belum diketahui, pelanggan memuat ulang alamat atau memeriksa Riwayat sebelum mengirim lagi.
Penurunan kuota atau tanggal libur mempertahankan pesanan lama dan membatasi
checkout baru; checkout tanggal libur ditolak dengan HTTP 422 meskipun request
melewati UI. `jadwal_po` tetap menjadi referensi FK pesanan, tetapi tidak lagi
dikelola dari halaman Jadwal.
Pesanan berstatus `menunggu_pembayaran` dibatalkan otomatis satu jam sejak
`created_at` bila bukti belum dikirim. Jalankan `php scripts/expire-unpaid-orders.php`
melalui scheduler setiap menit; GET katalog dan pesanan pelanggan tidak
menjalankan pembersihan atau perubahan status. Status `dibatalkan` tidak memakai kuota.

### Laporan Admin dan Owner

GET produk/pesanan/dashboard Admin dan produk/pesanan Owner menerima tgl_kirim
(default hari ini) untuk ringkasan, tanpa mengubah filter daftar transaksi.
Kategori kritis memakai kuota efektif. Produk Owner mengembalikan juga
maxKitchen,kitchenUsed,kitchenRemaining dan `tanggal_libur`. Owner tetap GET-only/read-only.
Laporan memakai VIEW; checkout memakai prepared query langsung dengan hasil setara.

GET `admin/api/dashboard.php` menambahkan `production_date`, `tanggal_libur`, dan `production`.
Field `priority` memuat maksimal dua pesanan `menunggu_validasi` terlama, diurutkan berdasarkan `created_at` lalu `id` secara menaik. `pending` tetap menghitung seluruh antrean dan tautan **Lihat semua** membuka daftar pesanan Admin.
Data dikelompokkan per menu untuk tanggal kirim yang diminta; `total_porsi`
menjumlahkan detail pesanan selain `ditolak`/`dibatalkan`, dan setiap menu
menyertakan daftar `pesanan` berisi id, kode, status, dan jumlah porsinya.
Data bersumber dari VIEW `v_rekap_produksi_harian`. Dashboard menautkan setiap
pesanan ke detail Admin yang sudah memuat checklist dan tindakan status. Filter
tanggal memakai parameter `tgl_kirim` yang sama.

Frontend membedakan `production: []` (tidak ada pesanan pada tanggal pilihan)
dari field rekap yang hilang/tidak valid (gagal dimuat). Rekap yang gagal
ditampilkan sebagai pesan tetap tanpa menghentikan statistik Dashboard lain.
Payload `error` dari server tetap dianggap gagal meskipun HTTP berstatus 200.

GET `owner/api/dashboard.php` (wajib role Owner melalui `require_owner()`) menerima rentang tanggal kustom `start_date` dan `end_date` (keduanya berformat `YYYY-MM-DD`, `Asia/Jakarta`) beserta parameter opsional `selected=YYYY-MM-DD` untuk drill-down satu hari, atau parameter kompatibilitas lama `period=today|week|month` (opsional `selected`). Pada mode rentang kustom, `start_date` dan `end_date` wajib valid secara kalender, memenuhi `start_date <= end_date`, dan berada dalam bulan serta tahun `Y-m` yang sama; jika salah satu tidak valid, `start_date > end_date`, atau rentang melintasi dua bulan berbeda, server menolak dengan **HTTP 422** `{ "error": "..." }`. Bila `selected` dikirim (tidak kosong), nilainya wajib berformat `YYYY-MM-DD`, valid secara kalender dalam `Asia/Jakarta`, dan berada dalam `[start_date, end_date]` (selain itu **HTTP 422** `{ "error": "..." }`). Saat `selected` aktif pada mode rentang kustom, `chart`, `start`, dan `end` tetap dihitung pada rentang penuh `[start_date, end_date]` agar semua batang tetap tampil, sedangkan `omzet`, `tiket`, `orders`, `items`, `kategori`, dan `top` difilter hanya untuk tanggal `selected` (dan `growth` membandingkan `selected` terhadap `selected - 1 day`), dengan field respons `selected` berisi `YYYY-MM-DD` (atau `null` bila tidak dipilih).

Ringkasan, pembanding `growth`, dan grafik Owner memakai batas kalender `Asia/Jakarta` dari `pesanan.created_at`. Awal rentang inklusif pada pukul 00.00 WIB dan akhir rentang eksklusif pada pukul 00.00 WIB setelah tanggal terakhir. Mode `today`/`week` memakai grafik tujuh hari hingga hari ini WIB dan grafik `month` memakai tahun berjalan WIB.

Penolakan Admin action=reject tetap mengubah menunggu_validasi ke ditolak; sisa
pulih melalui agregasi tanpa counter. Kalender, status HTTP lama, pembayaran,
dispatch, dan alias respons laporan Owner tetap, kecuali tambahan pembatalan berikut.

### Pembatalan dan bukti pembayaran pelanggan

POST `pelanggan/api/orders.php` dengan `{action:"cancel_order",id}` membatalkan
pesanan milik pelanggan sendiri. ID harus integer positif. Status asal yang sah:
`menunggu_pembayaran`, `menunggu_validasi`, `diproses`. Tanggal kirim harus minimal
dua tanggal kalender dari hari ini dalam Asia/Jakarta (sampai akhir hari H-2).
Sukses `{ok:true,status:"dibatalkan"}`. Payload invalid 422, role login selain
pelanggan 403, belum login 401, tidak ada/bukan milik sendiri 404. Konflik
status/tenggat 409 (sebelumnya cancel mengembalikan 422). Identitas dari session.
Refund penuh ditangani Admin di luar aplikasi; endpoint tidak memindahkan uang.

Multipart `action=upload_proof` mempertahankan field `id`, `nama_pembayar`, `proof`
dan format file yang berlaku. Unpaid hanya menerima upload sebelum
`created_at + 1 jam`, diperiksa memakai waktu database setelah row lock.
Status `menunggu_validasi` boleh mengganti bukti tanpa tenggat satu jam lagi. Setelah Admin memvalidasi dan status menjadi `diproses`, penggantian ditutup.
Konflik akibat kedaluwarsa/perubahan status menghasilkan 409 dan file baru dibuang.
Bukti lama tetap disimpan. Respons sukses lama tetap `{ok,bukti_bayar}`.

GET detail `pelanggan/api/orders.php?id=...` menambah:

- `can_cancel`, `can_upload_proof`: boolean izin saat respons dibuat; server tetap
  memeriksa ulang pada POST.
- `payment_expires_at`: ISO 8601 ber-offset +07:00 hanya saat status `menunggu_pembayaran`; NULL setelah bukti diterima atau status berubah.
- `cancel_before`: ISO 8601 +07:00, awal H-1 sebagai batas eksklusif, atau NULL.
- `cancellation_source`, `status_before_cancel`: sumber dan status sebelum batal dari pesanan milik pelanggan. Nilainya NULL jika belum tercatat atau pesanan tidak berstatus `dibatalkan`. Detail menampilkan pesan tenggat habis sesudah pembatalan hanya untuk sumber `otomatis` dari `menunggu_pembayaran` tanpa bukti.

Frontend memakai field tersebut untuk tombol/form, menampilkan hitung mundur hanya sebelum bukti pertama diterima,
dan ketentuan refund sebelum konfirmasi. Hitung mundur berhenti setelah upload berhasil. Job kedaluwarsa berjalan terpisah dari JavaScript.
Tampilan pembatalan mempertahankan tombol merah penuh, kartu syarat, dan pesan
batas H-2 terlewati yang sudah ada; izin tombol tetap mengikuti `can_cancel`.
Pada kartu pembatalan, bukti yang sudah tersimpan memicu petunjuk untuk menghubungi Admin dengan kode pesanan. Jika belum ada bukti, petunjuk pengembalian dana meminta bukti transfer hanya jika pelanggan sudah membayar.

GET pesanan Admin menambah `tab=dibatalkan`; `tab=semua` mencakup status batal dan
`counts.cancelled` menghitungnya. Owner menambah `tab=semua|dibatalkan` dan
`count.cancelled`, tetap GET-only. Pendapatan tetap berasal dari selesai.
Upload foto kiriman Admin kini menghasilkan 409 dan membuang foto baru bila
pembatalan sudah menang; tidak menimpa foto pesanan batal.

### Visibilitas dan tinjauan pembatalan Admin

Migrasi `021_cancellation_admin_review.sql` harus tersedia sebelum endpoint
membaca metadata ini. Sumber serta status sebelum pembatalan ditentukan server
pada UPDATE pelanggan/job yang berhasil, bukan dari payload pengguna.

GET `admin/api/orders.php?tab=dibatalkan` menerima `review=unreviewed` atau
`review=reviewed`; tanpa parameter/nilai kosong mencakup keduanya. Filter tinjauan
hanya diterapkan pada tab batal, sedangkan `q` tetap mencari kode/nama pemesan.
Nilai review tidak dikenal menghasilkan 422. Tab batal diurutkan berdasarkan
`status_updated_at DESC NULLS LAST, id DESC`; tab lainnya mempertahankan urutan lama.
`counts.cancelled` adalah total seluruh pembatalan, dan
`counts.cancellation_unreviewed` adalah total yang belum ditinjau; keduanya tidak
dibatasi pencarian atau filter tinjauan.

Daftar/detail Admin serta item pemberitahuan Dashboard menambahkan:

| Field                      | Isi                                                                                                                    |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `cancellation_source`      | `pelanggan`, `otomatis`, atau NULL untuk riwayat yang belum tercatat.                                                  |
| `status_before_cancel`     | Status asal pembatalan, atau NULL bila tidak tercatat.                                                                 |
| `cancelled_at`             | Waktu status pembatalan tercatat, ISO 8601 +07:00 atau NULL.                                                           |
| `reviewed_at`              | Waktu tinjauan pertama, ISO 8601 +07:00 atau NULL.                                                                     |
| `reviewed_by`              | ID Admin peninjau pertama; NULL jika belum ditinjau/akun sudah dihapus.                                                |
| `reviewed_by_name`         | Nama peninjau yang masih tersedia, atau NULL.                                                                          |
| `needs_payment_review`     | Boolean: bukti tersimpan atau status asal menunggu_validasi/diproses. Ini bukan bukti pembayaran/refund sudah selesai. |
| `production_stop_required` | Boolean: status asal diproses, sehingga persiapan perlu dihentikan.                                                    |

Pada pesanan bukan batal, metadata tinjauan/pembatalan NULL dan kedua flag false.
Pesanan batal lama tetap memiliki sumber/status asal NULL dan tidak ditebak dari
bukti transfer; waktu status yang tercatat tetap dapat ditampilkan sebagai riwayat.

POST `admin/api/orders.php` dengan `{action:"review_cancellation",id}` hanya
dapat dijalankan Admin. ID wajib integer positif; invalid 422, pesanan tidak ada
404, status bukan batal 409, kegagalan penyimpanan 500. Sukses mengembalikan
`{ok:true,...metadata_pembatalan}` beserta id/kode/rincian VIEW yang sama. Row lock
menjamin hanya peninjau pertama yang mengisi waktu/ID; permintaan ulang berhasil
tanpa menimpa keduanya. Penanda berlaku bersama untuk semua Admin.

Tinjauan tidak mengubah status, `status_updated_at`, bukti, kuota, atau refund.
GET tidak pernah menandai pesanan ditinjau. Bukti/foto dan daftar menu pada detail
batal tetap tersedia read-only untuk pemeriksaan.
Pada detail pesanan batal, sumber/waktu/status sebelumnya ditampilkan dalam
blok ringkasan terpisah dari judul kartu; badge status utama ditampilkan sekali.


### Foto kiriman

Admin mengunggah foto saat pesanan berstatus `diproses` melalui POST
`admin/api/orders.php` dengan `action=upload_dispatch`, `id`, dan satu atau
beberapa file `foto_kiriman[]`. Format JPG, PNG, atau WebP didukung, maksimal
2 MB per foto. GET detail Admin dan pelanggan mengembalikan
`foto_kiriman_list`; foto lama di `pesanan.foto_kiriman` tetap disertakan.
Foto tetap tersedia di Admin dan detail riwayat pelanggan setelah status
berubah menjadi `selesai`. Migrasi database yang sudah ada: `016_multiple_dispatch_photos.sql`.
Upload galeri mengunci status `diproses` sebelum INSERT/UPDATE. Jika pembatalan
menang, transaksi dibatalkan, semua file baru dibuang, dan respons 409.
Respons upload menyertakan `foto_kiriman` (file pertama) serta `foto_kiriman_list`.
Katalog/riwayat GET tidak memicu job kedaluwarsa; scheduler CLI memakai `--apply`.

### Tawaran jadwal pengganti

Admin dapat mengirim POST `admin/api/orders.php` dengan
`{action:"offer_reschedule",id,alasan,tanggal_usulan}` untuk pesanan online
berstatus `menunggu_pembayaran`, `menunggu_validasi`, atau `diproses` yang
tanggal pengirimannya ditutup. Pesanan offline tanpa akun pelanggan tidak dapat
menerima tawaran. Untuk `menunggu_validasi`, adanya bukti menjadi syarat dan
tawaran berarti Admin menyatakan pembayaran valid. Alasan wajib 1–500 karakter;
tanggal tujuan harus tanggal nyata setelah hari ini, bukan tanggal libur, serta
kuota produk dan dapur harus tersedia. Kuota tujuan diperiksa lagi saat pelanggan
menerima dan tidak dipesan saat tawaran dibuat.

Tawaran disimpan terpisah pada satu baris per pesanan. Status pesanan/tanggal lama
tidak berubah saat tawaran dikirim. Tawaran unpaid berakhir pada tenggat asli
`created_at + 1 jam`; tawaran `menunggu_validasi`/`diproses` berlaku 24 jam.
Detail Admin dan pelanggan menambahkan `reschedule_offer` dengan tanggal asal,
tanggal usulan, alasan, status, `dibuat_at` (token versi), dan batas waktu.

Pelanggan pemilik pesanan menjawab lewat POST `pelanggan/api/orders.php` dengan
`{action:"respond_reschedule",id,decision:"accept"|"reject",offer_version}`.
Versi harus sama dengan `dibuat_at` yang ditampilkan. Accept memeriksa ulang
tanggal libur/kuota secara atomik, mengganti tanggal sambil mempertahankan jam,
dan mengubah `menunggu_validasi` menjadi `diproses`. Reject membatalkan pesanan
serta mencatat sumber/status asal pembatalan; refund yang sudah dibayar tetap
ditangani Admin di luar aplikasi. Versi lama, tawaran kedaluwarsa, atau status
pesanan yang berubah menghasilkan HTTP 409. Endpoint GET hanya membaca tawaran.
Detail pelanggan menampilkan arahan ringkas selama tawaran menunggu. Setelah
pelanggan menolak, bagian Refund menunjukkan kode pesanan dan kanal kontak Admin
yang sudah dikonfigurasi; tampilan ini tidak mengubah respons API atau status
pembayaran.

Background pola Pelanggan memakai aset statis `public/assets/img/Pattern_Se.Noesa_Background.png`; perubahan ini tidak mengubah kontrak endpoint API.
