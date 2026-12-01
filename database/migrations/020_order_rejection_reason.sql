-- QUERY: Mengubah struktur tabel pesanan.
ALTER TABLE pesanan
  ADD COLUMN IF NOT EXISTS alasan_penolakan VARCHAR(500);
