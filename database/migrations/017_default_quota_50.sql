-- Gunakan 50 porsi sebagai kuota default untuk setiap produk dan tanggal tanpa override.
-- QUERY: Memperbarui data pada tabel produk.
UPDATE produk
SET kuota_harian = 50;

-- QUERY: Mengubah struktur tabel produk.
ALTER TABLE produk
  ALTER COLUMN kuota_harian SET DEFAULT 50;
