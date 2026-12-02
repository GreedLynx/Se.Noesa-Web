-- DDL: ganti batasan status agar mendukung alur pembayaran dan penolakan pesanan.
-- QUERY: Mengubah struktur tabel pesanan.
ALTER TABLE pesanan DROP CONSTRAINT IF EXISTS pesanan_status_check;
-- QUERY: Mengubah struktur tabel pesanan.
ALTER TABLE pesanan ALTER COLUMN status TYPE VARCHAR(24);
-- QUERY: Mengubah struktur tabel pesanan.
ALTER TABLE pesanan ALTER COLUMN status SET DEFAULT 'menunggu_pembayaran';
-- QUERY: Mengubah struktur tabel pesanan.
ALTER TABLE pesanan ADD CONSTRAINT pesanan_status_check CHECK (
  status IN ('menunggu_pembayaran','menunggu_validasi','diproses','selesai','ditolak')
);
