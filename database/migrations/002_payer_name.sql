-- DDL: tambahkan kolom nama pembayar pada data pesanan.
-- QUERY: Mengubah struktur tabel pesanan.
ALTER TABLE pesanan
  ADD COLUMN IF NOT EXISTS nama_pembayar VARCHAR(100);