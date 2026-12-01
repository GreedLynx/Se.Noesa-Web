-- DDL: sediakan timestamp untuk mencatat perubahan status pesanan.
-- QUERY: Mengubah struktur tabel pesanan.
ALTER TABLE pesanan ADD COLUMN IF NOT EXISTS status_updated_at TIMESTAMPTZ;
-- QUERY: Mengubah struktur tabel pesanan.
ALTER TABLE pesanan ALTER COLUMN status_updated_at SET DEFAULT now();
