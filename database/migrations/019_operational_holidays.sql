-- QUERY: Membuat tabel tanggal_libur_operasional beserta kolom dan constraint.
CREATE TABLE IF NOT EXISTS tanggal_libur_operasional (
    id SERIAL PRIMARY KEY,
    tanggal_mulai DATE NOT NULL,
    tanggal_selesai DATE NOT NULL,
    CHECK (tanggal_selesai >= tanggal_mulai)
);
