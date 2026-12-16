-- Simpan notifikasi libur per pesanan agar respons pelanggan dan tenggat 24 jam dapat dilacak.
CREATE TABLE IF NOT EXISTS pemberitahuan_libur_pesanan (
    id BIGSERIAL PRIMARY KEY,
    tanggal_libur_id INT REFERENCES tanggal_libur_operasional(id) ON DELETE SET NULL,
    pesanan_id INT NOT NULL REFERENCES pesanan(id) ON DELETE CASCADE,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    tanggal_asal DATE NOT NULL,
    tanggal_baru DATE,
    status VARCHAR(32) NOT NULL DEFAULT 'menunggu_respons'
        CHECK (status IN (
            'menunggu_respons',
            'dijadwalkan_ulang',
            'refund_via_whatsapp',
            'dibatalkan_timeout',
            'pesanan_dibatalkan',
            'ditarik'
        )),
    dibuat_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    berlaku_sampai TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '24 hours'),
    dibaca_at TIMESTAMPTZ,
    direspons_at TIMESTAMPTZ,
    CHECK (status <> 'dijadwalkan_ulang' OR tanggal_baru IS NOT NULL),
    UNIQUE (tanggal_libur_id, pesanan_id, tanggal_asal)
);

-- Batasi satu pemberitahuan libur aktif untuk setiap pesanan.
CREATE UNIQUE INDEX IF NOT EXISTS pemberitahuan_libur_satu_aktif_per_pesanan
    ON pemberitahuan_libur_pesanan (pesanan_id)
    WHERE status = 'menunggu_respons';

-- Percepat pemuatan pemberitahuan libur yang belum dibaca oleh pelanggan.
CREATE INDEX IF NOT EXISTS pemberitahuan_libur_user_unread
    ON pemberitahuan_libur_pesanan (user_id, dibuat_at DESC)
    WHERE status = 'menunggu_respons' AND dibaca_at IS NULL;

-- Percepat pencarian pemberitahuan libur yang telah melewati tenggat respons.
CREATE INDEX IF NOT EXISTS pemberitahuan_libur_expiration
    ON pemberitahuan_libur_pesanan (berlaku_sampai, id)
    WHERE status = 'menunggu_respons';
