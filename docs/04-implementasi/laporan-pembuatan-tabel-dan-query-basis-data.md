# Laporan Pembuatan Tabel dan Query Basis Data

**Proyek:** Se.Noesa  
**Mata kuliah:** Basis Data  
**DBMS:** PostgreSQL  
**Sumber:** `database/schema.sql` dan `database/migrations/`  
**Versi skema pada repository:** sampai migrasi 028

## 1. Pendahuluan

Basis data Se.Noesa digunakan untuk mengelola akun, produk, pesanan, pembayaran, kuota harian, pengiriman, dan perubahan menu. Struktur awal ditulis dalam `database/schema.sql`. Perubahan setelahnya dikelola melalui file migrasi SQL bernomor agar skema dapat dikembangkan secara bertahap.

Nomor 028 adalah migrasi terbaru yang ditemukan di repository. Ini menjelaskan versi skema yang tersedia pada kode proyek, bukan bukti bahwa seluruh migrasi telah diterapkan pada server database.

## 2. Tujuan

1. Menyimpan data transaksi dan data pendukung secara terstruktur.
2. Menghubungkan pengguna, pesanan, dan produk dengan foreign key.
3. Menjaga konsistensi data menggunakan primary key, unique constraint, check constraint, dan aturan penghapusan relasi.
4. Menyediakan query laporan untuk kebutuhan operasional dan pembelajaran SQL.

## 3. Tabel utama

| Tabel | Fungsi | Relasi penting |
|---|---|---|
| `users` | Menyimpan akun pelanggan, Admin, dan Owner. | Direferensikan oleh pesanan, reset password, dan catatan Admin. |
| `produk` | Menyimpan katalog menu, kategori, harga, dan kuota default harian. | Satu produk dapat muncul pada banyak `detail_pesanan`. |
| `pesanan` | Menyimpan data utama transaksi, pelanggan, tanggal kirim, total, sumber, dan status. | Terhubung ke `users`, `jadwal_po`, serta memiliki banyak detail. |
| `detail_pesanan` | Menyimpan item produk, jumlah, dan harga saat dipesan. | Menghubungkan `pesanan` dengan `produk`; menerapkan pola tabel detail transaksi. |
| `kuota_harian` | Menyimpan override kuota suatu produk pada tanggal tertentu. | Foreign key ke `produk`; pasangan produk dan tanggal harus unik. |
| `penawaran_jadwal_ulang` | Menyimpan tawaran tanggal pengiriman pengganti untuk pesanan. | Maksimal satu tawaran per pesanan. |
| `tanggal_libur_operasional` | Menyimpan rentang tanggal libur operasional. | Dipakai untuk menentukan ketersediaan tanggal dan kuota. |
| `pemberitahuan_perubahan_menu` | Menyimpan pengumuman perubahan menu dari Admin dan snapshot produk. | Memiliki opsi dan target item pesanan. |
| `pemberitahuan_perubahan_menu_opsi` | Menyimpan pilihan respons atas pemberitahuan menu. | Terhubung ke satu pemberitahuan. |
| `pemberitahuan_perubahan_menu_pesanan` | Menyimpan respons dan snapshot item sebelum/sesudah perubahan. | Menghubungkan pemberitahuan dengan `detail_pesanan`. |
| `pembayaran_terlambat` | Mencatat pembayaran yang masuk setelah pesanan dibatalkan untuk ditinjau Admin. | Satu catatan rekonsiliasi per pesanan. |
| `pembayaran_terlambat_log` | Menyimpan riwayat tindakan rekonsiliasi. | Terhubung ke `pembayaran_terlambat`; dirancang sebagai audit append-only. |
| `pesanan_foto_kiriman` | Menyimpan beberapa foto pengiriman untuk satu pesanan. | Terhubung ke `pesanan`. |
| `alamat_pelanggan` | Menyimpan alamat milik pengguna. | Terhubung ke `users`. |

Tabel pendukung lain pada skema mencakup `jadwal_po`, `metode_pembayaran`, `password_resets`, dan `password_reset_otps`.

## 4. Tabel baru dari migrasi penting

### 4.1 `kuota_harian` — migrasi 008

Tabel ini menyimpan kuota khusus per produk dan tanggal. Jika tidak ada baris override, aplikasi memakai nilai default pada `produk.kuota_harian`. Constraint unik pada `(produk_id, tanggal)` mencegah dua kuota untuk kombinasi produk dan tanggal yang sama.

### 4.2 `tanggal_libur_operasional` — migrasi 019

Tabel ini menyimpan rentang tanggal libur, dengan `tanggal_mulai` dan `tanggal_selesai`. CHECK constraint memastikan tanggal akhir tidak mendahului tanggal mulai. Rentang bersifat inklusif.

### 4.3 Tabel pemberitahuan perubahan menu — migrasi 021

Terdiri atas tiga tabel: `pemberitahuan_perubahan_menu`, `pemberitahuan_perubahan_menu_opsi`, dan `pemberitahuan_perubahan_menu_pesanan`. Pemisahan ini mengikuti normalisasi: data pengumuman disimpan satu kali, opsi respons disimpan terpisah, dan respons setiap item pesanan memiliki baris sendiri. Snapshot nama, kode, harga, serta jumlah menjaga konteks histori ketika informasi produk berubah.

### 4.4 `penawaran_jadwal_ulang` — migrasi 022

Tabel ini mencatat usulan tanggal baru, alasan, status jawaban, waktu berlaku, dan Admin pembuat. `pesanan_id` diberi UNIQUE sehingga satu pesanan memiliki paling banyak satu tawaran aktif/tercatat.

### 4.5 `pembayaran_terlambat` dan `pembayaran_terlambat_log` — migrasi 026

Tabel utama menyimpan bukti, nominal, waktu transaksi, status verifikasi, dan tindak lanjut. Tabel log menyimpan aksi dan aktor sebagai audit. Constraint memastikan status verifikasi dan tindak lanjut memiliki pasangan waktu/aktor yang sesuai. Migrasi 028 memperbarui aturan tindak lanjut agar dapat mencatat melanjutkan pesanan asal, membuat pesanan baru, atau refund setelah pembayaran diverifikasi.

## 5. Relasi data

```text
users 1 ─── N pesanan 1 ─── N detail_pesanan N ─── 1 produk
  │                         │
  ├── alamat_pelanggan      ├── pemberitahuan_perubahan_menu_pesanan
  └── catatan Admin         │
                            ├── pesanan_foto_kiriman
pesanan 1 ─── 0..1 penawaran_jadwal_ulang
pesanan 1 ─── 0..1 pembayaran_terlambat 1 ─── N pembayaran_terlambat_log
produk 1 ─── N kuota_harian
pemberitahuan_perubahan_menu 1 ─── N opsi / target pesanan
```

`pesanan` berperan sebagai tabel header transaksi, sedangkan `detail_pesanan` adalah tabel baris transaksi. Karena satu pesanan dapat berisi beberapa produk dan satu produk dapat ada pada banyak pesanan, relasi konseptual pesanan-produk adalah many-to-many yang direalisasikan melalui `detail_pesanan`.

## 6. Contoh query terbaru

Semua contoh berikut menggunakan PostgreSQL dan bersifat baca-saja.

### 6.1 Melihat migrasi yang tercatat di database

```sql
SELECT version, applied_at
FROM schema_migrations
ORDER BY version;
```

Tabel `schema_migrations` dibuat dan diisi oleh runner migrasi aplikasi. Query ini menunjukkan migrasi yang tercatat pada database yang sedang diakses.

### 6.2 Rekap jumlah produk per kategori

```sql
SELECT kategori,
       COUNT(*) AS jumlah_produk,
       ROUND(AVG(harga), 0) AS rata_rata_harga
FROM produk
GROUP BY kategori
ORDER BY kategori;
```

Query ini menggunakan `GROUP BY` dan fungsi agregat `COUNT` serta `AVG`.

### 6.3 Rekap pesanan dan total belanja per pelanggan

```sql
SELECT u.id AS user_id,
       u.username,
       COUNT(p.id) AS jumlah_pesanan,
       COALESCE(SUM(p.total), 0) AS total_nilai_pesanan
FROM users u
LEFT JOIN pesanan p ON p.user_id = u.id
GROUP BY u.id, u.username
ORDER BY total_nilai_pesanan DESC;
```

`LEFT JOIN` mempertahankan pengguna yang belum mempunyai pesanan. `COALESCE` mengubah hasil `NULL` menjadi nol.

### 6.4 Detail transaksi dengan nama produk

```sql
SELECT p.kode AS kode_pesanan,
       p.nama_pemesan,
       p.status,
       pr.kode AS kode_produk,
       pr.nama AS nama_produk,
       d.qty,
       d.harga,
       d.qty * d.harga AS subtotal
FROM pesanan p
JOIN detail_pesanan d ON d.pesanan_id = p.id
JOIN produk pr ON pr.id = d.produk_id
ORDER BY p.created_at DESC, p.id, d.id;
```

Query ini menggabungkan tiga tabel memakai foreign key dan menghitung subtotal tiap baris transaksi.

### 6.5 Rekap produksi harian

```sql
SELECT tanggal,
       menu,
       SUM(porsi) AS total_porsi
FROM v_rekap_produksi_harian
WHERE tanggal = DATE '2026-12-02'
GROUP BY tanggal, menu
ORDER BY menu;
```

VIEW `v_rekap_produksi_harian` dibuat oleh migrasi `020_daily_production_report.sql`. VIEW menghitung porsi per tanggal kirim zona Asia/Jakarta dan mengecualikan pesanan ditolak atau dibatalkan. Ganti tanggal contoh sesuai kebutuhan laporan.

### 6.6 Daftar pembayaran terlambat yang menunggu verifikasi

```sql
SELECT pt.id,
       p.kode AS kode_pesanan,
       p.nama_pemesan,
       pt.nominal_dilaporkan,
       pt.waktu_transaksi,
       pt.dicatat_at
FROM pembayaran_terlambat pt
JOIN pesanan p ON p.id = pt.pesanan_id
WHERE pt.status_rekonsiliasi = 'menunggu_verifikasi'
ORDER BY pt.dicatat_at DESC;
```

Query memakai kondisi `WHERE` dan `ORDER BY` untuk menampilkan antrean verifikasi terbaru.

### 6.7 Produk yang belum memiliki override kuota pada tanggal tertentu

```sql
SELECT pr.id,
       pr.nama,
       COALESCE(kh.kuota, pr.kuota_harian) AS kuota_efektif
FROM produk pr
LEFT JOIN kuota_harian kh
       ON kh.produk_id = pr.id
      AND kh.tanggal = DATE '2026-12-02'
ORDER BY pr.nama;
```

`COALESCE` memilih kuota override jika tersedia, atau kuota default produk jika tidak ada. Contoh ini belum menghitung porsi terpakai.

### 6.8 Menambahkan data contoh (`INSERT`)

Contoh berikut menunjukkan query penambahan data. Jalankan hanya pada database latihan/terisolasi dan gunakan kode/identitas contoh yang belum dipakai. Aplikasi sebenarnya memasukkan data melalui backend agar validasi, otorisasi, transaksi, dan prepared statement ikut dijalankan.

```sql
-- Menambahkan produk latihan.
INSERT INTO produk (kode, nama, kategori, harga, kuota_harian, min_pesan)
VALUES ('LAT001', 'Menu Latihan', 'makanan', 15000, 50, 4)
RETURNING id, kode, nama;
```

```sql
-- Menambahkan rentang hari libur operasional untuk latihan.
INSERT INTO tanggal_libur_operasional (tanggal_mulai, tanggal_selesai)
VALUES (DATE '2030-01-01', DATE '2030-01-02')
RETURNING id, tanggal_mulai, tanggal_selesai;
```

```sql
-- Menambahkan atau memperbarui override kuota untuk tanggal latihan.
INSERT INTO kuota_harian (produk_id, tanggal, kuota)
VALUES (1, DATE '2030-01-03', 20)
ON CONFLICT (produk_id, tanggal)
DO UPDATE SET kuota = EXCLUDED.kuota
RETURNING produk_id, tanggal, kuota;
```

`RETURNING` menampilkan baris yang baru dibuat/diubah. `ON CONFLICT` mencegah duplikasi pasangan produk-tanggal dan memperbarui kuota jika baris tersebut sudah ada.

## 7. Query tulis yang digunakan backend

Query tulis dijalankan oleh aplikasi melalui helper PDO dengan parameter terikat, setelah validasi request dan pemeriksaan role.

| Proses | Operasi database | File backend |
|---|---|---|
| Registrasi akun | `INSERT INTO users` | `public/api/auth.php` |
| Membuat/mengubah produk | `INSERT INTO produk` / `UPDATE produk` | `public/admin/api/products.php` |
| Membuat pesanan online dan detail item | `INSERT INTO pesanan`, `INSERT INTO detail_pesanan` | `public/pelanggan/api/orders.php` |
| Membuat pesanan offline | `INSERT INTO pesanan`, `INSERT INTO detail_pesanan` | `app/offline-orders.php` |
| Menambah rentang libur | `INSERT INTO tanggal_libur_operasional` | `public/admin/api/holidays.php` |
| Mengatur kuota per tanggal | `INSERT ... ON CONFLICT` ke `kuota_harian` | `app/daily-quota.php` |
| Membuat pemberitahuan perubahan menu | `INSERT` ke tiga tabel pemberitahuan | `public/admin/api/menu-notifications.php` |
| Membuat tawaran jadwal ulang | `INSERT INTO penawaran_jadwal_ulang` | `public/admin/api/orders.php` |
| Mencatat pembayaran terlambat | `INSERT` ke tabel rekonsiliasi dan log | `app/late-payment.php` |

Contoh sederhana query pesanan online yang digunakan backend:

```sql
-- Menambahkan header pesanan; backend mengikat setiap parameter secara aman.
INSERT INTO pesanan
    (kode, user_id, jadwal_id, nama_pemesan, keterangan, pax, total,
     status, tgl_kirim, alamat_pengiriman, telepon_penerima)
VALUES
    (:kode, :user_id, :jadwal_id, :nama_pemesan, :keterangan, :pax, :total,
     'menunggu_pembayaran', :tgl_kirim, :alamat, :telepon)
RETURNING id;

-- Menambahkan produk pesanan sebagai baris detail transaksi.
INSERT INTO detail_pesanan (pesanan_id, produk_id, qty, harga)
VALUES (:pesanan_id, :produk_id, :qty, :harga);
```

Contoh memakai placeholder bernama agar mudah dibaca. Implementasi PHP memakai parameter PDO sesuai helper proyek dan menjalankan validasi kuota serta transaksi sebelum menyimpan pesanan.

## 8. Daftar screenshot untuk lampiran tugas

Ambil screenshot dari editor SQL (misalnya pgAdmin Query Tool atau DBeaver) dan hasil eksekusi pada **database latihan**, serta editor kode untuk query backend. Pastikan identitas database latihan terlihat dan jangan tampilkan password, `.env`, token, bukti pembayaran, atau data pelanggan nyata.

| No. | Screenshot | Isi yang perlu terlihat |
|---:|---|---|
| 1 | Struktur tabel inti | Tabel `users`, `produk`, `pesanan`, `detail_pesanan`; tampilkan kolom dan tipe data setidaknya untuk satu tabel. |
| 2 | Tabel hasil migrasi | Struktur `kuota_harian`, `tanggal_libur_operasional`, dan salah satu tabel baru seperti `penawaran_jadwal_ulang` atau `pembayaran_terlambat`. Bisa beberapa gambar. |
| 3 | DDL tabel | Potongan `CREATE TABLE` dengan primary key, foreign key, dan constraint terlihat. |
| 4 | Query INSERT | Query tambah produk atau hari libur beserta grid hasil `RETURNING` di database latihan. |
| 5 | Query JOIN | Query bagian 6.4 dan hasil kode pesanan, produk, qty, harga, subtotal memakai fixture latihan. |
| 6 | Query agregasi | Query kategori atau rekap produksi dengan hasil `GROUP BY`. |
| 7 | Query backend | Editor menampilkan query `INSERT` dari file PHP yang disebut di tabel bagian 7 dan konteks validasi/transaksi di sekitarnya. Jangan tampilkan `.env` atau rahasia. |
| 8 | Ledger migrasi | Query `SELECT version, applied_at FROM schema_migrations ORDER BY version` dan hasil pada database latihan. |

Tambahkan caption berupa nomor gambar, nama query/tabel, dan hasil yang dibuktikan. Jangan mengambil hasil query sensitif dari database bersama/produksi.

## 9. Penerapan integritas dan indeks

- **Primary key** (`id`) membedakan setiap baris.
- **Foreign key** memastikan referensi antar tabel menunjuk ke baris yang valid.
- **UNIQUE** mencegah duplikasi, misalnya kode pesanan dan kombinasi kuota produk-tanggal.
- **CHECK** membatasi nilai yang sah, misalnya jumlah pesanan harus positif dan status harus termasuk daftar yang diizinkan.
- **ON DELETE CASCADE** digunakan pada relasi tertentu yang data turunannya tidak bermakna tanpa induk; **RESTRICT** menjaga catatan transaksi/audit agar tidak terhapus tanpa sengaja; **SET NULL** mempertahankan histori saat akun terkait dihapus.
- **Index** pada kolom pencarian, relasi, status, dan waktu membantu query yang sering dipakai, dengan konsekuensi ruang penyimpanan dan biaya tambahan saat data ditulis.

## 10. Kesimpulan

Skema Se.Noesa memisahkan data akun, katalog, header transaksi, detail transaksi, dan catatan operasional. Relasi foreign key menjaga keterhubungan data, sedangkan constraint membantu mencegah nilai tidak valid. Migrasi terbaru di repository adalah 028 dan memperbarui aturan tindak lanjut rekonsiliasi pembayaran terlambat. Contoh query pada laporan menunjukkan penggunaan SELECT, JOIN, agregasi, GROUP BY, filter, pengurutan, dan COALESCE.

**Catatan verifikasi:** koneksi ke database aktual tidak tersedia saat laporan ini disusun. Karena itu isi laporan merangkum skema/migrasi di repository; daftar migrasi yang benar-benar diterapkan perlu dikonfirmasi dengan query pada bagian 6.1 setelah database dapat diakses.

## Referensi proyek

- `database/schema.sql`
- `database/migrations/008_kuota_harian.sql`
- `database/migrations/019_operational_holidays.sql`
- `database/migrations/020_daily_production_report.sql`
- `database/migrations/021_menu_change_notifications.sql`
- `database/migrations/022_order_reschedule_offer.sql`
- `database/migrations/026_late_payment_reconciliation.sql`
- `database/migrations/028_late_payment_reactivation.sql`
- `docs/01-spesifikasi/database.md`
