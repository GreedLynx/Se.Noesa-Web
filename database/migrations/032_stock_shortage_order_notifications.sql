-- Catat respons pelanggan saat produk dalam pesanan tidak lagi tersedia.
CREATE TABLE IF NOT EXISTS pemberitahuan_stok_pesanan (
    id BIGSERIAL PRIMARY KEY,
    pesanan_id INT NOT NULL REFERENCES pesanan(id) ON DELETE CASCADE,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    produk_id INT REFERENCES produk(id) ON DELETE SET NULL,
    nama_produk VARCHAR(100) NOT NULL,
    tanggal_kirim DATE NOT NULL,
    qty INT NOT NULL CHECK (qty > 0),
    status VARCHAR(32) NOT NULL DEFAULT 'menunggu_respons'
        CHECK (status IN ('menunggu_respons','diganti','refund_via_whatsapp','dibatalkan_timeout','pesanan_dibatalkan')),
    produk_pengganti_id INT REFERENCES produk(id) ON DELETE SET NULL,
    nama_pengganti VARCHAR(100),
    harga_asal INT NOT NULL DEFAULT 0 CHECK (harga_asal >= 0),
    subtotal_asal INT NOT NULL DEFAULT 0 CHECK (subtotal_asal >= 0),
    harga_pengganti INT CHECK (harga_pengganti >= 0),
    selisih_total INT NOT NULL DEFAULT 0,
    perlu_penyesuaian_pembayaran BOOLEAN NOT NULL DEFAULT FALSE,
    dibuat_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    berlaku_sampai TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '24 hours'),
    dibaca_at TIMESTAMPTZ,
    direspons_at TIMESTAMPTZ
);
-- Cegah pemberitahuan stok aktif ganda untuk item pesanan yang sama.
CREATE UNIQUE INDEX IF NOT EXISTS pemberitahuan_stok_satu_aktif_per_order_produk
    ON pemberitahuan_stok_pesanan (pesanan_id, produk_id, tanggal_kirim)
    WHERE status = 'menunggu_respons';
-- Percepat pencarian pemberitahuan yang belum dibaca oleh pelanggan.
CREATE INDEX IF NOT EXISTS pemberitahuan_stok_user_unread
    ON pemberitahuan_stok_pesanan (user_id, dibuat_at DESC)
    WHERE status = 'menunggu_respons' AND dibaca_at IS NULL;
-- Percepat pencarian pemberitahuan yang sudah melewati batas waktu respons.
CREATE INDEX IF NOT EXISTS pemberitahuan_stok_expiration
    ON pemberitahuan_stok_pesanan (berlaku_sampai, id)
    WHERE status = 'menunggu_respons';
