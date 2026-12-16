-- ============================================================================
-- Se.Noesa Catering — Data Dummy Demo-Ready (WIB / Asia/Jakarta)
-- ============================================================================
-- Kredensial Demo:
--   Owner     : owner@senoesa.id     / owner123     (username: hendra)
--   Admin     : admin@senoesa.id     / admin123     (username: admin)
--   Pelanggan : heundjok@gmail.com   / pelanggan123 (username: andi)
--   Pelanggan : robsgery@gmail.com   / pelanggan123 (username: sari)
--
-- Catatan:
--   1. Seluruh tanggal dihitung relatif terhadap (NOW() AT TIME ZONE 'Asia/Jakarta')::date
--      agar siap digunakan untuk demo kapan saja.
--   2. Menggunakan TRUNCATE ... RESTART IDENTITY CASCADE karena tabel
--      pembayaran_terlambat_log memiliki trigger append-only (blokir UPDATE/DELETE).
--   3. Jangan jalankan di database produksi remote/Supabase.
-- ============================================================================

BEGIN;

TRUNCATE TABLE
  pembayaran_terlambat_log,
  pembayaran_terlambat,
  pemberitahuan_stok_pesanan,
  pemberitahuan_libur_pesanan,
  penawaran_jadwal_ulang,
  pesanan_foto_kiriman,
  detail_pesanan,
  pesanan,
  kuota_harian,
  tanggal_libur_operasional,
  alamat_pelanggan,
  metode_pembayaran,
  jadwal_po,
  produk,
  password_reset_otps,
  password_resets,
  users
RESTART IDENTITY CASCADE;

-- ============================================================================
-- 1. USERS (Owner, Admin, 2 Pelanggan)
-- ============================================================================
INSERT INTO users (id, username, email, password_hash, phone, role, created_at)
VALUES
  (1, 'hendra', 'owner@senoesa.id', '$2y$12$qWPNCZo4VgwDnzEbpRO9GeWfbA6EYRqktvsjl9mAJIrKhqpuzVXdW', '08123456789', 'owner', now() - interval '60 days'),
  (2, 'admin',  'admin@senoesa.id', '$2y$10$hYZXd1SRD.jomFJaaTrvD.rEVDSMFcaO2mGCvUeuk/Md0sevanr2i', '081290001122', 'admin', now() - interval '60 days'),
  (3, 'andi',   'heundjok@gmail.com', '$2y$12$2tI1xZ7Et3mnGlF7CfqK5uvdpRWDcSbzBh/XOZBTauaBuxZyuqNce', '0811111111',   'pelanggan', now() - interval '45 days'),
  (4, 'sari',   'robsgery@gmail.com', '$2y$10$a8pxpTq.eAaWRI9wzybM4O6tnZIQeEkXkGUeaudwsHPQXwLWmoDYe', '081298765432', 'pelanggan', now() - interval '40 days');

-- ============================================================================
-- 2. ALAMAT PELANGGAN
-- ============================================================================
INSERT INTO alamat_pelanggan (id, user_id, label, nama_penerima, telepon, alamat, is_default, created_at)
VALUES
  (1, 3, 'Rumah',  'Andi Pratama',     '0811111111',   'Jl. Melati No. 14, Lowokwaru, Kota Malang', TRUE,  now() - interval '40 days'),
  (2, 3, 'Kantor', 'Andi Pratama',     '0811111111',   'Jl. Soekarno Hatta No. 88, Lowokwaru, Kota Malang', FALSE, now() - interval '30 days'),
  (3, 4, 'Rumah',  'Sari Dewi Lestari','081298765432', 'Jl. Ijen No. 25, Klojen, Kota Malang', TRUE,  now() - interval '35 days');

-- ============================================================================
-- 3. METODE PEMBAYARAN (QRIS Aktif)
-- ============================================================================
INSERT INTO metode_pembayaran (id, nama, gambar, aktif, created_at, updated_at)
VALUES
  (1, 'QRIS Se.Noesa', 'uploads/payment-methods/method-88523f407916741df7176817.jpg', TRUE, now() - interval '60 days', now() - interval '60 days');

-- ============================================================================
-- 4. PRODUK (6 Menu Nyata — Makanan, Minuman, Snack, satuan porsi)
-- ============================================================================
INSERT INTO produk (id, kode, nama, kategori, harga, kuota, kuota_harian, min_pesan, terpakai, gambar)
VALUES
  (1, 'MK-01', 'Ayam Sambel Ijo',      'makanan', 35000, 50, 50, 4, 0, 'uploads/products/ayam-sambel-ijo.png'),
  (2, 'MK-02', 'Bebek Sambel Ijo',     'makanan', 45000, 50, 50, 4, 0, 'uploads/products/bebek-sambel-ijo.png'),
  (3, 'MN-01', 'Es Boba Gula Aren',    'minuman', 18000, 50, 50, 4, 0, 'uploads/products/boba.png'),
  (4, 'MN-02', 'Matcha Latte Dingin',  'minuman', 22000, 50, 50, 4, 0, 'uploads/products/matcha.png'),
  (5, 'SN-01', 'Donat Matcha',         'snack',   12000, 50, 50, 4, 0, 'uploads/products/donut.png'),
  (6, 'SN-02', 'Salad Buah Segar',     'snack',   20000, 50, 50, 4, 0, 'uploads/products/fruit-salad.png');

-- ============================================================================
-- 5. JADWAL PO AKTIF
-- ============================================================================
INSERT INTO jadwal_po (id, nama, tgl_buka, tgl_tutup, kapasitas, aktif)
VALUES
  (1, 'PO Reguler Se.Noesa',
   ((NOW() AT TIME ZONE 'Asia/Jakarta')::date - 45),
   ((NOW() AT TIME ZONE 'Asia/Jakarta')::date + 60),
   4000, TRUE);

-- ============================================================================
-- 6. TANGGAL LIBUR OPERASIONAL (Rentang masa depan di dalam H+7..H+37)
-- ============================================================================
INSERT INTO tanggal_libur_operasional (id, tanggal_mulai, tanggal_selesai)
VALUES
  (1,
   ((NOW() AT TIME ZONE 'Asia/Jakarta')::date + 14),
   ((NOW() AT TIME ZONE 'Asia/Jakarta')::date + 15));

-- ============================================================================
-- 7. KUOTA HARIAN OVERRIDE (Hari ini kritis & H+7..H+37 variasi status)
-- ============================================================================
INSERT INTO kuota_harian (id, produk_id, tanggal, kuota)
VALUES
  -- Hari ini (WIB): MK-01 sisa <= 20% (8 terpesan dari 10 -> sisa 2), SN-02 habis (0)
  (1, 1, (NOW() AT TIME ZONE 'Asia/Jakarta')::date, 10),
  (2, 6, (NOW() AT TIME ZONE 'Asia/Jakarta')::date, 0),
  -- H+7: MN-02 stok 0 (untuk demo label Stok Habis & notifikasi kekurangan stok)
  (3, 4, ((NOW() AT TIME ZONE 'Asia/Jakarta')::date + 7), 0),
  -- H+8: kuota ketat / hampir penuh & beberapa menu habis
  (4, 1, ((NOW() AT TIME ZONE 'Asia/Jakarta')::date + 8), 12),
  (5, 2, ((NOW() AT TIME ZONE 'Asia/Jakarta')::date + 8), 12),
  (6, 3, ((NOW() AT TIME ZONE 'Asia/Jakarta')::date + 8), 10),
  (7, 4, ((NOW() AT TIME ZONE 'Asia/Jakarta')::date + 8), 10),
  (8, 5, ((NOW() AT TIME ZONE 'Asia/Jakarta')::date + 8), 10),
  (9, 6, ((NOW() AT TIME ZONE 'Asia/Jakarta')::date + 8), 10);

-- ============================================================================
-- 8. PESANAN (Semua status, online & offline, tren 7 hari & bulanan)
-- ============================================================================
INSERT INTO pesanan (
  id, kode, user_id, jadwal_id, nama_pemesan, keterangan, pax, total, sumber,
  status, bukti_bayar, nama_pembayar, alasan_penolakan, foto_kiriman,
  tgl_kirim, status_updated_at, created_at,
  alamat_pengiriman, telepon_penerima,
  sumber_pembatalan, status_sebelum_batal, pembatalan_ditinjau_at, pembatalan_ditinjau_oleh
)
VALUES
  -- #1: menunggu_pembayaran (segar <1 jam, countdown aktif, bisa upload & batal)
  (1, '#SN-1001', 3, 1, 'Andi Pratama', 'Acara syukuran keluarga 20 porsi', 20, 530000, 'online',
   'menunggu_pembayaran', NULL, NULL, NULL, NULL,
   (((NOW() AT TIME ZONE 'Asia/Jakarta')::date + 9)::timestamp + time '10:00') AT TIME ZONE 'Asia/Jakarta',
   now() - interval '15 minutes', now() - interval '15 minutes',
   'Jl. Melati No. 14, Lowokwaru, Kota Malang', '0811111111',
   NULL, NULL, NULL, NULL),

  -- #2: menunggu_validasi (antrean prioritas Admin #1)
  (2, '#SN-1002', 3, 1, 'Andi Pratama', 'Rapat tim divisi pemasaran 15 porsi', 15, 675000, 'online',
   'menunggu_validasi', 'uploads/payments/payment-14-1713e40be04a15518a2dae9d.png', 'Andi Pratama', NULL, NULL,
   (((NOW() AT TIME ZONE 'Asia/Jakarta')::date + 10)::timestamp + time '11:00') AT TIME ZONE 'Asia/Jakarta',
   now() - interval '2 hours', now() - interval '2 hours',
   'Jl. Soekarno Hatta No. 88, Lowokwaru, Kota Malang', '0811111111',
   NULL, NULL, NULL, NULL),

  -- #3: menunggu_validasi (antrean prioritas Admin #2 + kena notifikasi stok MN-02 di H+7)
  (3, '#SN-1003', 4, 1, 'Sari Dewi Lestari', 'Konsumsi seminar komunitas 14 porsi', 14, 412000, 'online',
   'menunggu_validasi', 'uploads/payments/payment-16-d81db5b9bebcbf1f45abbf7a.jpg', 'Sari Dewi Lestari', NULL, NULL,
   (((NOW() AT TIME ZONE 'Asia/Jakarta')::date + 7)::timestamp + time '09:30') AT TIME ZONE 'Asia/Jakarta',
   now() - interval '90 minutes', now() - interval '90 minutes',
   'Jl. Ijen No. 25, Klojen, Kota Malang', '081298765432',
   NULL, NULL, NULL, NULL),

  -- #4: diproses (online, kirim hari ini, checklist parsial -> MK-01 kritis)
  (4, '#SN-1004', 3, 1, 'Andi Pratama', 'Konsumsi kerja bakti warga 16 porsi', 16, 376000, 'online',
   'diproses', 'uploads/payments/payment-21-26f62b39838103119963daad.png', 'Andi Pratama', NULL, NULL,
   (((NOW() AT TIME ZONE 'Asia/Jakarta')::date)::timestamp + time '12:00') AT TIME ZONE 'Asia/Jakarta',
   now() - interval '20 hours', now() - interval '1 day',
   'Jl. Melati No. 14, Lowokwaru, Kota Malang', '0811111111',
   NULL, NULL, NULL, NULL),

  -- #5: diproses (online, semua checklist selesai + 2 foto kiriman, siap ditandai selesai)
  (5, '#SN-1005', 4, 1, 'Sari Dewi Lestari', 'Jamuan tamu kantor 24 porsi', 24, 756000, 'online',
   'diproses', 'uploads/payments/payment-22-18e845df78265567ee4dda9b.png', 'Sari Dewi Lestari', NULL, 'uploads/dispatch/dispatch-14-e35bddaca15dcf28c4ee.png',
   (((NOW() AT TIME ZONE 'Asia/Jakarta')::date + 11)::timestamp + time '10:30') AT TIME ZONE 'Asia/Jakarta',
   now() - interval '18 hours', now() - interval '1 day',
   'Jl. Ijen No. 25, Klojen, Kota Malang', '081298765432',
   NULL, NULL, NULL, NULL),

  -- #6: diproses (offline Dine-in, qty < 4 diperbolehkan)
  (6, '#SN-1006', NULL, 1, 'Budi Santoso', '[Dine-in] Makan siang keluarga 4 porsi', 4, 134000, 'offline',
   'diproses', NULL, NULL, NULL, NULL,
   (((NOW() AT TIME ZONE 'Asia/Jakarta')::date)::timestamp + time '13:00') AT TIME ZONE 'Asia/Jakarta',
   now() - interval '3 hours', now() - interval '3 hours',
   'Dine-in di tempat', '08135550101',
   NULL, NULL, NULL, NULL),

  -- #7: diproses (offline Delivery)
  (7, '#SN-1007', NULL, 1, 'Ibu Ratna Wijaya', '[Delivery] Pengantaran area Klojen 10 porsi', 10, 350000, 'offline',
   'diproses', NULL, NULL, NULL, NULL,
   (((NOW() AT TIME ZONE 'Asia/Jakarta')::date + 1)::timestamp + time '11:00') AT TIME ZONE 'Asia/Jakarta',
   now() - interval '4 hours', now() - interval '4 hours',
   'Jl. Bandung No. 12, Klojen, Kota Malang', '08135550202',
   NULL, NULL, NULL, NULL),

  -- #8: selesai (online, siap dikonfirmasi diterima oleh pelanggan)
  (8, '#SN-1008', 3, 1, 'Andi Pratama', 'Konsumsi diskusi pagi 20 porsi', 20, 470000, 'online',
   'selesai', 'uploads/payments/payment-24-b018fc4889709628797a7284.jpg', 'Andi Pratama', NULL, 'uploads/dispatch/dispatch-24-7032d83850af8d6db3da.jpg',
   (((NOW() AT TIME ZONE 'Asia/Jakarta')::date)::timestamp + time '08:30') AT TIME ZONE 'Asia/Jakarta',
   now() - interval '2 hours', now() - interval '2 days',
   'Jl. Melati No. 14, Lowokwaru, Kota Malang', '0811111111',
   NULL, NULL, NULL, NULL),

  -- #9: diterima (hari ini — grafik 7 hari & rekap produksi hari ini)
  (9, '#SN-1009', 3, 1, 'Andi Pratama', 'Sarapan panitia lomba 10 porsi', 10, 450000, 'online',
   'diterima', 'uploads/payments/payment-27-cf1e0e05ed416cdc4287cfbb.png', 'Andi Pratama', NULL, 'uploads/dispatch/dispatch-37-f96a3370a8ac36787db8.jpg',
   (((NOW() AT TIME ZONE 'Asia/Jakarta')::date)::timestamp + time '07:30') AT TIME ZONE 'Asia/Jakarta',
   now() - interval '4 hours', now() - interval '5 hours',
   'Jl. Soekarno Hatta No. 88, Lowokwaru, Kota Malang', '0811111111',
   NULL, NULL, NULL, NULL),

  -- #10: diterima (H-2)
  (10, '#SN-1010', 4, 1, 'Sari Dewi Lestari', 'Konsumsi arisan bulanan 20 porsi', 20, 630000, 'online',
   'diterima', 'uploads/payments/payment-28-57e80bd2d7af4ab3afbca45d.png', 'Sari Dewi Lestari', NULL, 'uploads/dispatch/dispatch-82-d44440c71b3162cd85b9.png',
   (((NOW() AT TIME ZONE 'Asia/Jakarta')::date - 2)::timestamp + time '11:00') AT TIME ZONE 'Asia/Jakarta',
   now() - interval '2 days', now() - interval '2 days',
   'Jl. Ijen No. 25, Klojen, Kota Malang', '081298765432',
   NULL, NULL, NULL, NULL),

  -- #11: diterima (H-4)
  (11, '#SN-1011', 3, 1, 'Andi Pratama', 'Syukuran ulang tahun kantor 20 porsi', 20, 380000, 'online',
   'diterima', 'uploads/payments/payment-82-892b1812d666ea0b6b796635.png', 'Andi Pratama', NULL, 'uploads/dispatch/dispatch-88-dfa58f997345d0f4db77.png',
   (((NOW() AT TIME ZONE 'Asia/Jakarta')::date - 4)::timestamp + time '12:00') AT TIME ZONE 'Asia/Jakarta',
   now() - interval '4 days', now() - interval '4 days',
   'Jl. Melati No. 14, Lowokwaru, Kota Malang', '0811111111',
   NULL, NULL, NULL, NULL),

  -- #12: diterima (H-6)
  (12, '#SN-1012', 4, 1, 'Sari Dewi Lestari', 'Konsumsi pelatihan staf 24 porsi', 24, 684000, 'online',
   'diterima', 'uploads/payments/payment-88-caec7bc93dd4f69017a938da.png', 'Sari Dewi Lestari', NULL, 'uploads/dispatch/dispatch-112-f70d1f3dc9f40c96095b.jpg',
   (((NOW() AT TIME ZONE 'Asia/Jakarta')::date - 6)::timestamp + time '10:00') AT TIME ZONE 'Asia/Jakarta',
   now() - interval '6 days', now() - interval '6 days',
   'Jl. Ijen No. 25, Klojen, Kota Malang', '081298765432',
   NULL, NULL, NULL, NULL),

  -- #13: diterima (H-12, bulan berjalan untuk grafik Owner)
  (13, '#SN-1013', 3, 1, 'Andi Pratama', 'Pertemuan mitra bisnis 30 porsi', 30, 705000, 'online',
   'diterima', 'uploads/payments/payment-14-1713e40be04a15518a2dae9d.png', 'Andi Pratama', NULL, 'uploads/dispatch/dispatch-113-32f95ad873f05405d888.jpg',
   (((NOW() AT TIME ZONE 'Asia/Jakarta')::date - 12)::timestamp + time '11:30') AT TIME ZONE 'Asia/Jakarta',
   now() - interval '12 days', now() - interval '12 days',
   'Jl. Soekarno Hatta No. 88, Lowokwaru, Kota Malang', '0811111111',
   NULL, NULL, NULL, NULL),

  -- #14: diterima (bulan lalu untuk perbandingan pertumbuhan Owner)
  (14, '#SN-1014', 4, 1, 'Sari Dewi Lestari', 'Konsumsi rapat akhir bulan 30 porsi', 30, 830000, 'online',
   'diterima', 'uploads/payments/payment-16-d81db5b9bebcbf1f45abbf7a.jpg', 'Sari Dewi Lestari', NULL, 'uploads/dispatch/dispatch-22-a99d8c060b89aa88a555.jpg',
   (((NOW() AT TIME ZONE 'Asia/Jakarta')::date - 35)::timestamp + time '10:00') AT TIME ZONE 'Asia/Jakarta',
   now() - interval '35 days', now() - interval '35 days',
   'Jl. Ijen No. 25, Klojen, Kota Malang', '081298765432',
   NULL, NULL, NULL, NULL),

  -- #15: ditolak (dengan alasan penolakan, belum ada rekonsiliasi terlambat)
  (15, '#SN-1015', 3, 1, 'Andi Pratama', 'Pesanan makan siang divisi 8 porsi', 8, 280000, 'online',
   'ditolak', 'uploads/payments/payment-27-cf1e0e05ed416cdc4287cfbb.png', 'Andi Pratama',
   'Nominal transfer pada bukti pembayaran tidak sesuai dengan total tagihan pesanan.', NULL,
   (((NOW() AT TIME ZONE 'Asia/Jakarta')::date + 12)::timestamp + time '10:00') AT TIME ZONE 'Asia/Jakarta',
   now() - interval '2 days', now() - interval '3 days',
   'Jl. Melati No. 14, Lowokwaru, Kota Malang', '0811111111',
   NULL, NULL, NULL, NULL),

  -- #16: dibatalkan (pelanggan dari diproses, belum ditinjau Admin -> alert merah)
  (16, '#SN-1016', 3, 1, 'Andi Pratama', 'Acara keluarga batal 10 porsi', 10, 350000, 'online',
   'dibatalkan', 'uploads/payments/payment-28-57e80bd2d7af4ab3afbca45d.png', 'Andi Pratama', NULL, NULL,
   (((NOW() AT TIME ZONE 'Asia/Jakarta')::date + 13)::timestamp + time '11:00') AT TIME ZONE 'Asia/Jakarta',
   now() - interval '6 hours', now() - interval '2 days',
   'Jl. Melati No. 14, Lowokwaru, Kota Malang', '0811111111',
   'pelanggan', 'diproses', NULL, NULL),

  -- #17: dibatalkan (otomatis timeout, belum ditinjau, belum ada pembayaran_terlambat -> bisa dicatat)
  (17, '#SN-1017', 4, 1, 'Sari Dewi Lestari', 'Konsumsi workshop 10 porsi', 10, 450000, 'online',
   'dibatalkan', NULL, NULL, NULL, NULL,
   (((NOW() AT TIME ZONE 'Asia/Jakarta')::date + 18)::timestamp + time '09:00') AT TIME ZONE 'Asia/Jakarta',
   now() - interval '5 hours', now() - interval '1 day',
   'Jl. Ijen No. 25, Klojen, Kota Malang', '081298765432',
   'otomatis', 'menunggu_pembayaran', NULL, NULL),

  -- #18: dibatalkan (otomatis, tgl_kirim masa depan -> terverifikasi menunggu tindak lanjut)
  (18, '#SN-1018', 3, 1, 'Andi Pratama', 'Konsumsi rapat koordinasi 12 porsi', 12, 420000, 'online',
   'dibatalkan', NULL, NULL, NULL, NULL,
   (((NOW() AT TIME ZONE 'Asia/Jakarta')::date + 19)::timestamp + time '10:00') AT TIME ZONE 'Asia/Jakarta',
   now() - interval '1 day', now() - interval '2 days',
   'Jl. Melati No. 14, Lowokwaru, Kota Malang', '0811111111',
   'otomatis', 'menunggu_pembayaran', now() - interval '1 day', 2),

  -- #19: dibatalkan (pelanggan dari menunggu_validasi -> pembayaran_terlambat menunggu_verifikasi)
  (19, '#SN-1019', 4, 1, 'Sari Dewi Lestari', 'Pesanan kunjungan tamu 8 porsi', 8, 160000, 'online',
   'dibatalkan', NULL, NULL, NULL, NULL,
   (((NOW() AT TIME ZONE 'Asia/Jakarta')::date - 3)::timestamp + time '11:00') AT TIME ZONE 'Asia/Jakarta',
   now() - interval '2 days', now() - interval '4 days',
   'Jl. Ijen No. 25, Klojen, Kota Malang', '081298765432',
   'pelanggan', 'menunggu_validasi', now() - interval '2 days', 2),

  -- #20: diproses pada tanggal libur (H+14) -> punya pemberitahuan_libur_pesanan aktif
  (20, '#SN-1020', 3, 1, 'Andi Pratama', 'Konsumsi pertemuan warga 12 porsi', 12, 420000, 'online',
   'diproses', 'uploads/payments/payment-82-892b1812d666ea0b6b796635.png', 'Andi Pratama', NULL, NULL,
   (((NOW() AT TIME ZONE 'Asia/Jakarta')::date + 14)::timestamp + time '10:00') AT TIME ZONE 'Asia/Jakarta',
   now() - interval '2 days', now() - interval '3 days',
   'Jl. Melati No. 14, Lowokwaru, Kota Malang', '0811111111',
   NULL, NULL, NULL, NULL),

  -- #21: menunggu_validasi pada tanggal libur (H+15) -> punya penawaran_jadwal_ulang aktif
  (21, '#SN-1021', 4, 1, 'Sari Dewi Lestari', 'Konsumsi rapat evaluasi 10 porsi', 10, 450000, 'online',
   'menunggu_validasi', 'uploads/payments/payment-88-caec7bc93dd4f69017a938da.png', 'Sari Dewi Lestari', NULL, NULL,
   (((NOW() AT TIME ZONE 'Asia/Jakarta')::date + 15)::timestamp + time '11:00') AT TIME ZONE 'Asia/Jakarta',
   now() - interval '2 days', now() - interval '3 days',
   'Jl. Ijen No. 25, Klojen, Kota Malang', '081298765432',
   NULL, NULL, NULL, NULL),

  -- #22: diproses pada tanggal libur (H+15) -> eligible untuk Admin tawarkan jadwal ulang
  (22, '#SN-1022', 3, 1, 'Andi Pratama', 'Jamuan makan siang tim 10 porsi', 10, 350000, 'online',
   'diproses', 'uploads/payments/payment-21-26f62b39838103119963daad.png', 'Andi Pratama', NULL, NULL,
   (((NOW() AT TIME ZONE 'Asia/Jakarta')::date + 15)::timestamp + time '13:00') AT TIME ZONE 'Asia/Jakarta',
   now() - interval '2 days', now() - interval '3 days',
   'Jl. Soekarno Hatta No. 88, Lowokwaru, Kota Malang', '0811111111',
   NULL, NULL, NULL, NULL),

  -- #23: dibatalkan (pelanggan menolak tawaran jadwal ulang)
  (23, '#SN-1023', 3, 1, 'Andi Pratama', 'Pesanan acara lapangan 10 porsi', 10, 350000, 'online',
   'dibatalkan', 'uploads/payments/payment-22-18e845df78265567ee4dda9b.png', 'Andi Pratama', NULL, NULL,
   (((NOW() AT TIME ZONE 'Asia/Jakarta')::date + 20)::timestamp + time '10:00') AT TIME ZONE 'Asia/Jakarta',
   now() - interval '1 day', now() - interval '4 days',
   'Jl. Melati No. 14, Lowokwaru, Kota Malang', '0811111111',
   'pelanggan', 'diproses', now() - interval '1 day', 2),

  -- #24: dibatalkan (riwayat pembayaran_terlambat -> refund)
  (24, '#SN-1024', 4, 1, 'Sari Dewi Lestari', 'Konsumsi diskusi alumni 10 porsi', 10, 450000, 'online',
   'dibatalkan', NULL, NULL, NULL, NULL,
   (((NOW() AT TIME ZONE 'Asia/Jakarta')::date - 5)::timestamp + time '10:00') AT TIME ZONE 'Asia/Jakarta',
   now() - interval '6 days', now() - interval '7 days',
   'Jl. Ijen No. 25, Klojen, Kota Malang', '081298765432',
   'otomatis', 'menunggu_pembayaran', now() - interval '5 days', 2),

  -- #25: dibatalkan (riwayat pembayaran_terlambat -> tidak_valid)
  (25, '#SN-1025', 3, 1, 'Andi Pratama', 'Konsumsi kerja kelompok 8 porsi', 8, 160000, 'online',
   'dibatalkan', NULL, NULL, NULL, NULL,
   (((NOW() AT TIME ZONE 'Asia/Jakarta')::date - 7)::timestamp + time '09:00') AT TIME ZONE 'Asia/Jakarta',
   now() - interval '8 days', now() - interval '9 days',
   'Jl. Melati No. 14, Lowokwaru, Kota Malang', '0811111111',
   'otomatis', 'menunggu_pembayaran', now() - interval '7 days', 2),

  -- #26: diproses (H+8, mengisi kuota agar MK-01 & MK-02 hampir penuh/habis)
  (26, '#SN-1026', 4, 1, 'Sari Dewi Lestari', 'Konsumsi seminar regional 22 porsi', 22, 890000, 'online',
   'diproses', 'uploads/payments/payment-24-b018fc4889709628797a7284.jpg', 'Sari Dewi Lestari', NULL, NULL,
   (((NOW() AT TIME ZONE 'Asia/Jakarta')::date + 8)::timestamp + time '11:00') AT TIME ZONE 'Asia/Jakarta',
   now() - interval '1 day', now() - interval '2 days',
   'Jl. Ijen No. 25, Klojen, Kota Malang', '081298765432',
   NULL, NULL, NULL, NULL);

-- ============================================================================
-- 9. DETAIL PESANAN (100% konsisten dengan pax & total header)
-- ============================================================================
INSERT INTO detail_pesanan (id, pesanan_id, produk_id, qty, harga, sudah_dicek)
VALUES
  -- #1 (20 porsi, 530.000)
  (1,  1, 1, 10, 35000, FALSE),
  (2,  1, 3, 10, 18000, FALSE),
  -- #2 (15 porsi, 675.000)
  (3,  2, 2, 15, 45000, FALSE),
  -- #3 (14 porsi, 412.000 — MN-02 pada H+7 habis stok)
  (4,  3, 1,  8, 35000, FALSE),
  (5,  3, 4,  6, 22000, FALSE),
  -- #4 (16 porsi, 376.000 — checklist parsial, MK-01 kritis hari ini)
  (6,  4, 1,  8, 35000, FALSE),
  (7,  4, 5,  8, 12000, TRUE),
  -- #5 (24 porsi, 756.000 — semua dicek)
  (8,  5, 2, 12, 45000, TRUE),
  (9,  5, 3, 12, 18000, TRUE),
  -- #6 (4 porsi, 134.000 — offline dine-in)
  (10, 6, 2,  2, 45000, TRUE),
  (11, 6, 4,  2, 22000, TRUE),
  -- #7 (10 porsi, 350.000 — offline delivery)
  (12, 7, 1, 10, 35000, FALSE),
  -- #8 (20 porsi, 470.000 — selesai)
  (13, 8, 1, 10, 35000, TRUE),
  (14, 8, 5, 10, 12000, TRUE),
  -- #9 (10 porsi, 450.000 — diterima hari ini)
  (15, 9, 2, 10, 45000, TRUE),
  -- #10 (20 porsi, 630.000 — diterima H-2)
  (16, 10, 2, 10, 45000, TRUE),
  (17, 10, 3, 10, 18000, TRUE),
  -- #11 (20 porsi, 380.000 — diterima H-4)
  (18, 11, 3, 10, 18000, TRUE),
  (19, 11, 6, 10, 20000, TRUE),
  -- #12 (24 porsi, 684.000 — diterima H-6)
  (20, 12, 1, 12, 35000, TRUE),
  (21, 12, 4, 12, 22000, TRUE),
  -- #13 (30 porsi, 705.000 — diterima H-12)
  (22, 13, 1, 15, 35000, TRUE),
  (23, 13, 5, 15, 12000, TRUE),
  -- #14 (30 porsi, 830.000 — diterima bulan lalu)
  (24, 14, 2, 10, 45000, TRUE),
  (25, 14, 3, 10, 18000, TRUE),
  (26, 14, 6, 10, 20000, TRUE),
  -- #15 (8 porsi, 280.000 — ditolak)
  (27, 15, 1,  8, 35000, FALSE),
  -- #16 (10 porsi, 350.000 — dibatalkan belum ditinjau)
  (28, 16, 1, 10, 35000, FALSE),
  -- #17 (10 porsi, 450.000 — dibatalkan otomatis)
  (29, 17, 2, 10, 45000, FALSE),
  -- #18 (12 porsi, 420.000 — dibatalkan, menunggu tindak lanjut terlambat)
  (30, 18, 1, 12, 35000, FALSE),
  -- #19 (8 porsi, 160.000 — dibatalkan, pembayaran_terlambat menunggu verifikasi)
  (31, 19, 6,  8, 20000, FALSE),
  -- #20 (12 porsi, 420.000 — kena libur H+14)
  (32, 20, 1, 12, 35000, FALSE),
  -- #21 (10 porsi, 450.000 — tawaran jadwal ulang H+15)
  (33, 21, 2, 10, 45000, FALSE),
  -- #22 (10 porsi, 350.000 — kena libur H+15, siap ditawari jadwal ulang)
  (34, 22, 1, 10, 35000, FALSE),
  -- #23 (10 porsi, 350.000 — tolak tawaran jadwal ulang)
  (35, 23, 1, 10, 35000, FALSE),
  -- #24 (10 porsi, 450.000 — terlambat refund)
  (36, 24, 2, 10, 45000, FALSE),
  -- #25 (8 porsi, 160.000 — terlambat tidak_valid)
  (37, 25, 6,  8, 20000, FALSE),
  -- #26 (22 porsi, 890.000 — H+8 kuota ketat)
  (38, 26, 1, 10, 35000, FALSE),
  (39, 26, 2, 12, 45000, FALSE);

-- ============================================================================
-- 10. FOTO KIRIMAN PESANAN (Multi-foto pada pesanan diproses/selesai/diterima)
-- ============================================================================
INSERT INTO pesanan_foto_kiriman (id, pesanan_id, path, created_at)
VALUES
  (1,  5,  'uploads/dispatch/dispatch-14-e35bddaca15dcf28c4ee.png', now() - interval '12 hours'),
  (2,  5,  'uploads/dispatch/dispatch-22-a99d8c060b89aa88a555.jpg', now() - interval '12 hours'),
  (3,  8,  'uploads/dispatch/dispatch-24-7032d83850af8d6db3da.jpg', now() - interval '2 hours'),
  (4,  8,  'uploads/dispatch/dispatch-37-f96a3370a8ac36787db8.jpg', now() - interval '2 hours'),
  (5,  9,  'uploads/dispatch/dispatch-37-f96a3370a8ac36787db8.jpg', now() - interval '4 hours'),
  (6,  10, 'uploads/dispatch/dispatch-82-d44440c71b3162cd85b9.png', now() - interval '2 days'),
  (7,  11, 'uploads/dispatch/dispatch-88-dfa58f997345d0f4db77.png', now() - interval '4 days'),
  (8,  12, 'uploads/dispatch/dispatch-112-f70d1f3dc9f40c96095b.jpg', now() - interval '6 days'),
  (9,  13, 'uploads/dispatch/dispatch-113-32f95ad873f05405d888.jpg', now() - interval '12 days'),
  (10, 14, 'uploads/dispatch/dispatch-22-a99d8c060b89aa88a555.jpg', now() - interval '35 days');

-- ============================================================================
-- 11. PENAWARAN JADWAL ULANG
-- ============================================================================
INSERT INTO penawaran_jadwal_ulang (
  id, pesanan_id, status_asal, tanggal_asal, alasan, tanggal_usulan,
  status_tawaran, dibuat_oleh, dibuat_at, berlaku_sampai, ditanggapi_at
)
VALUES
  -- Aktif menunggu respons Sari (pesanan #21 pada libur H+15 -> usul H+18)
  (1, 21, 'menunggu_validasi',
   ((NOW() AT TIME ZONE 'Asia/Jakarta')::date + 15),
   'Tanggal kirim bertepatan dengan hari libur operasional dapur. Kami menawarkan penjadwalan ulang ke tanggal yang tersedia.',
   ((NOW() AT TIME ZONE 'Asia/Jakarta')::date + 18),
   'menunggu', 2, now() - interval '2 hours', now() + interval '24 hours', NULL),

  -- Riwayat ditolak (pesanan #23)
  (2, 23, 'diproses',
   ((NOW() AT TIME ZONE 'Asia/Jakarta')::date + 20),
   'Penyesuaian jadwal produksi dapur untuk tanggal tersebut.',
   ((NOW() AT TIME ZONE 'Asia/Jakarta')::date + 22),
   'ditolak', 2, now() - interval '2 days', now() - interval '1 day', now() - interval '30 hours');

-- ============================================================================
-- 12. PEMBERITAHUAN LIBUR PESANAN (1 aktif + riwayat)
-- ============================================================================
INSERT INTO pemberitahuan_libur_pesanan (
  id, tanggal_libur_id, pesanan_id, user_id, tanggal_asal, tanggal_baru,
  status, dibuat_at, berlaku_sampai, dibaca_at, direspons_at
)
VALUES
  -- Aktif belum dibaca untuk Andi (pesanan #20 pada libur H+14)
  (1, 1, 20, 3,
   ((NOW() AT TIME ZONE 'Asia/Jakarta')::date + 14), NULL,
   'menunggu_respons', now() - interval '3 hours', now() + interval '21 hours', NULL, NULL),

  -- Riwayat dijadwalkan_ulang
  (2, 1, 13, 3,
   ((NOW() AT TIME ZONE 'Asia/Jakarta')::date + 14),
   ((NOW() AT TIME ZONE 'Asia/Jakarta')::date - 12),
   'dijadwalkan_ulang', now() - interval '15 days', now() - interval '14 days', now() - interval '15 days', now() - interval '14 days'),

  -- Riwayat refund_via_whatsapp
  (3, 1, 23, 3,
   ((NOW() AT TIME ZONE 'Asia/Jakarta')::date + 14), NULL,
   'refund_via_whatsapp', now() - interval '3 days', now() - interval '2 days', now() - interval '3 days', now() - interval '2 days'),

  -- Riwayat dibatalkan_timeout
  (4, 1, 24, 4,
   ((NOW() AT TIME ZONE 'Asia/Jakarta')::date + 15), NULL,
   'dibatalkan_timeout', now() - interval '7 days', now() - interval '6 days', NULL, now() - interval '6 days');

-- ============================================================================
-- 13. PEMBERITAHUAN STOK PESANAN (1 aktif dengan penyesuaian pembayaran + riwayat)
-- ============================================================================
INSERT INTO pemberitahuan_stok_pesanan (
  id, pesanan_id, user_id, produk_id, nama_produk, tanggal_kirim, qty,
  status, produk_pengganti_id, nama_pengganti,
  harga_asal, subtotal_asal, harga_pengganti, selisih_total, perlu_penyesuaian_pembayaran,
  dibuat_at, berlaku_sampai, dibaca_at, direspons_at
)
VALUES
  -- Aktif belum dibaca untuk Sari (pesanan #3 di H+7: MN-02 stok 0)
  (1, 3, 4, 4, 'Matcha Latte Dingin',
   ((NOW() AT TIME ZONE 'Asia/Jakarta')::date + 7), 6,
   'menunggu_respons', NULL, NULL,
   22000, 132000, NULL, 0, FALSE,
   now() - interval '1 hour', now() + interval '23 hours', NULL, NULL),

  -- Riwayat diganti dengan selisih total & perlu penyesuaian pembayaran
  (2, 11, 3, 4, 'Matcha Latte Dingin',
   ((NOW() AT TIME ZONE 'Asia/Jakarta')::date - 4), 10,
   'diganti', 3, 'Es Boba Gula Aren',
   22000, 220000, 18000, -40000, TRUE,
   now() - interval '5 days', now() - interval '4 days', now() - interval '5 days', now() - interval '4 days'),

  -- Riwayat refund_via_whatsapp
  (3, 19, 4, 6, 'Salad Buah Segar',
   ((NOW() AT TIME ZONE 'Asia/Jakarta')::date - 3), 8,
   'refund_via_whatsapp', NULL, NULL,
   20000, 160000, NULL, 0, FALSE,
   now() - interval '4 days', now() - interval '3 days', now() - interval '4 days', now() - interval '3 days'),

  -- Riwayat dibatalkan_timeout
  (4, 25, 3, 6, 'Salad Buah Segar',
   ((NOW() AT TIME ZONE 'Asia/Jakarta')::date - 7), 8,
   'dibatalkan_timeout', NULL, NULL,
   20000, 160000, NULL, 0, FALSE,
   now() - interval '9 days', now() - interval '8 days', NULL, now() - interval '8 days');

-- ============================================================================
-- 14. REKONSILIASI PEMBAYARAN TERLAMBAT & AUDIT LOG (APPEND-ONLY)
-- ============================================================================
INSERT INTO pembayaran_terlambat (
  id, pesanan_id, bukti_path, nominal_dilaporkan, waktu_transaksi, referensi_transaksi,
  status_rekonsiliasi, catatan_admin, dicatat_oleh, dicatat_at,
  diverifikasi_oleh, diverifikasi_at, hasil_catatan,
  tindak_lanjut, tindak_lanjut_order_id, tindak_lanjut_catatan,
  refund_nominal, refund_tanggal, refund_referensi,
  tindak_lanjut_oleh, tindak_lanjut_at
)
VALUES
  -- #1: menunggu_verifikasi (pesanan #19)
  (1, 19, 'storage/payments/late-108-663b57e3b90d85c0894870fa.jpg', 160000,
   now() - interval '36 hours', 'QRIS-REF-1019',
   'menunggu_verifikasi', 'Pelanggan mengirim bukti transfer terlambat via WhatsApp.', 2, now() - interval '12 hours',
   NULL, NULL, NULL,
   NULL, NULL, NULL,
   NULL, NULL, NULL,
   NULL, NULL),

  -- #2: terverifikasi, menunggu tindak lanjut pada pesanan masa depan H+19 (#18)
  (2, 18, 'storage/payments/payment-111-247e078107b418cc933fa50d.png', 420000,
   now() - interval '20 hours', 'QRIS-REF-1018',
   'terverifikasi', 'Mutasi QRIS ditemukan sesuai nominal pesanan.', 2, now() - interval '18 hours',
   2, now() - interval '10 hours', 'Dana masuk terkonfirmasi di mutasi bank.',
   NULL, NULL, NULL,
   NULL, NULL, NULL,
   NULL, NULL),

  -- #3: terverifikasi + tindak_lanjut = refund (pesanan #24)
  (3, 24, 'storage/payments/payment-112-a5e2123fec3c58f0b60dc612.jpg', 450000,
   now() - interval '6 days', 'QRIS-REF-1024',
   'terverifikasi', 'Dana masuk setelah pesanan kedaluwarsa.', 2, now() - interval '5 days',
   2, now() - interval '5 days', 'Mutasi valid.',
   'refund', NULL, 'Pengembalian dana penuh ke rekening pelanggan.',
   450000, now() - interval '4 days', 'TRF-REFUND-1024',
   2, now() - interval '4 days'),

  -- #4: tidak_valid (pesanan #25)
  (4, 25, 'storage/payments/payment-113-b523d84f8dcfb9652242c072.jpg', 160000,
   now() - interval '8 days', 'QRIS-REF-1025',
   'tidak_valid', 'Bukti transfer perlu pengecekan mutasi.', 2, now() - interval '7 days',
   2, now() - interval '7 days', 'Tidak ditemukan dana masuk pada mutasi QRIS untuk referensi tersebut.',
   NULL, NULL, NULL,
   NULL, NULL, NULL,
   NULL, NULL);

INSERT INTO pembayaran_terlambat_log (
  id, rekonsiliasi_id, aksi, status_sebelum, status_sesudah, alasan, actor_id, created_at
)
VALUES
  (1, 1, 'dicatat',       NULL,                  'menunggu_verifikasi', 'Pencatatan bukti pembayaran terlambat dari pelanggan.', 2, now() - interval '12 hours'),
  (2, 2, 'dicatat',       NULL,                  'menunggu_verifikasi', 'Pencatatan bukti pembayaran terlambat dari pelanggan.', 2, now() - interval '18 hours'),
  (3, 2, 'diverifikasi',  'menunggu_verifikasi', 'terverifikasi',       'Dana masuk terkonfirmasi di mutasi bank.', 2, now() - interval '10 hours'),
  (4, 3, 'dicatat',       NULL,                  'menunggu_verifikasi', 'Pencatatan bukti pembayaran terlambat.', 2, now() - interval '5 days'),
  (5, 3, 'diverifikasi',  'menunggu_verifikasi', 'terverifikasi',       'Mutasi valid.', 2, now() - interval '5 days'),
  (6, 3, 'tindak_lanjut', 'terverifikasi',       'terverifikasi',       'Refund penuh telah ditransfer ke pelanggan.', 2, now() - interval '4 days'),
  (7, 4, 'dicatat',       NULL,                  'menunggu_verifikasi', 'Pencatatan bukti pembayaran terlambat.', 2, now() - interval '7 days'),
  (8, 4, 'ditolak',       'menunggu_verifikasi', 'tidak_valid',         'Tidak ditemukan dana masuk pada mutasi QRIS.', 2, now() - interval '7 days');

-- ============================================================================
-- 15. RESET SEQUENCES
-- ============================================================================
SELECT setval(pg_get_serial_sequence('users', 'id'), COALESCE((SELECT MAX(id) FROM users), 1), TRUE);
SELECT setval(pg_get_serial_sequence('alamat_pelanggan', 'id'), COALESCE((SELECT MAX(id) FROM alamat_pelanggan), 1), TRUE);
SELECT setval(pg_get_serial_sequence('metode_pembayaran', 'id'), COALESCE((SELECT MAX(id) FROM metode_pembayaran), 1), TRUE);
SELECT setval(pg_get_serial_sequence('produk', 'id'), COALESCE((SELECT MAX(id) FROM produk), 1), TRUE);
SELECT setval(pg_get_serial_sequence('jadwal_po', 'id'), COALESCE((SELECT MAX(id) FROM jadwal_po), 1), TRUE);
SELECT setval(pg_get_serial_sequence('tanggal_libur_operasional', 'id'), COALESCE((SELECT MAX(id) FROM tanggal_libur_operasional), 1), TRUE);
SELECT setval(pg_get_serial_sequence('kuota_harian', 'id'), COALESCE((SELECT MAX(id) FROM kuota_harian), 1), TRUE);
SELECT setval(pg_get_serial_sequence('pesanan', 'id'), COALESCE((SELECT MAX(id) FROM pesanan), 1), TRUE);
SELECT setval(pg_get_serial_sequence('detail_pesanan', 'id'), COALESCE((SELECT MAX(id) FROM detail_pesanan), 1), TRUE);
SELECT setval(pg_get_serial_sequence('pesanan_foto_kiriman', 'id'), COALESCE((SELECT MAX(id) FROM pesanan_foto_kiriman), 1), TRUE);
SELECT setval(pg_get_serial_sequence('penawaran_jadwal_ulang', 'id'), COALESCE((SELECT MAX(id) FROM penawaran_jadwal_ulang), 1), TRUE);
SELECT setval(pg_get_serial_sequence('pemberitahuan_libur_pesanan', 'id'), COALESCE((SELECT MAX(id) FROM pemberitahuan_libur_pesanan), 1), TRUE);
SELECT setval(pg_get_serial_sequence('pemberitahuan_stok_pesanan', 'id'), COALESCE((SELECT MAX(id) FROM pemberitahuan_stok_pesanan), 1), TRUE);
SELECT setval(pg_get_serial_sequence('pembayaran_terlambat', 'id'), COALESCE((SELECT MAX(id) FROM pembayaran_terlambat), 1), TRUE);
SELECT setval(pg_get_serial_sequence('pembayaran_terlambat_log', 'id'), COALESCE((SELECT MAX(id) FROM pembayaran_terlambat_log), 1), TRUE);

COMMIT;
