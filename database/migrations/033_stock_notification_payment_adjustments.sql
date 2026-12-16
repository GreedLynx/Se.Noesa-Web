-- Simpan selisih nilai dan penanda penyesuaian pembayaran pada pemberitahuan stok.
ALTER TABLE pemberitahuan_stok_pesanan
    ADD COLUMN IF NOT EXISTS selisih_total INT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS perlu_penyesuaian_pembayaran BOOLEAN NOT NULL DEFAULT FALSE;
