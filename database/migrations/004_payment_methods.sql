-- DDL: buat tabel metode pembayaran beserta status aktif dan timestamp.
-- QUERY: Membuat tabel metode_pembayaran beserta kolom dan constraint.
CREATE TABLE IF NOT EXISTS metode_pembayaran (
  id SERIAL PRIMARY KEY,
  nama VARCHAR(80) NOT NULL,
  gambar VARCHAR(200) NOT NULL,
  aktif BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
