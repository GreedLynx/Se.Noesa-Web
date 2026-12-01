-- Pesanan yang belum dibayar dapat kedaluwarsa otomatis.
-- QUERY: Mengubah struktur tabel pesanan.
ALTER TABLE pesanan
  DROP CONSTRAINT IF EXISTS pesanan_status_check,
  ADD CONSTRAINT pesanan_status_check CHECK (
    status IN ('menunggu_pembayaran', 'menunggu_validasi', 'diproses', 'selesai', 'ditolak', 'dibatalkan')
  );

-- QUERY: Membuat indeks untuk mempercepat pencarian pada struktur database.
CREATE INDEX IF NOT EXISTS pesanan_unpaid_expiration_idx
  ON pesanan(created_at)
  WHERE status = 'menunggu_pembayaran';

-- Pesanan ditolak atau dibatalkan tidak lagi memakai kuota harian.
-- QUERY: Membuat atau memperbarui VIEW v_kuota_harian untuk menyajikan hasil query laporan.
CREATE OR REPLACE VIEW v_kuota_harian AS
-- QUERY: Membaca/mendefinisikan data untuk struktur database.
WITH pemakaian AS (
    -- QUERY: Membaca/mendefinisikan data untuk struktur database.
    SELECT d.produk_id, (p.tgl_kirim AT TIME ZONE 'Asia/Jakarta')::date tanggal,
           SUM(d.qty)::bigint terpakai
    FROM pesanan p JOIN detail_pesanan d ON d.pesanan_id = p.id
    WHERE p.status NOT IN ('ditolak', 'dibatalkan') AND p.tgl_kirim IS NOT NULL
    GROUP BY d.produk_id, (p.tgl_kirim AT TIME ZONE 'Asia/Jakarta')::date
)
-- QUERY: Membaca/mendefinisikan data untuk struktur database.
SELECT COALESCE(k.produk_id, u.produk_id) produk_id,
       COALESCE(k.tanggal, u.tanggal) tanggal,
       COALESCE(k.kuota, pr.kuota_harian) kuota,
       COALESCE(u.terpakai, 0::bigint) terpakai,
       GREATEST(0::bigint, COALESCE(k.kuota, pr.kuota_harian) - COALESCE(u.terpakai, 0)) sisa
FROM kuota_harian k FULL JOIN pemakaian u
    ON u.produk_id = k.produk_id AND u.tanggal = k.tanggal
JOIN produk pr ON pr.id = COALESCE(k.produk_id, u.produk_id);
