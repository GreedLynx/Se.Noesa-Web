-- Default awal mengikuti override bertanggal paling akhir; produk tanpa override tetap.
-- QUERY: Memperbarui data pada tabel produk.
UPDATE produk pr
SET kuota_harian = latest.kuota
FROM (
    -- QUERY: Membaca/mendefinisikan data untuk struktur database.
    SELECT DISTINCT ON (produk_id) produk_id, kuota
    FROM kuota_harian
    ORDER BY produk_id, tanggal DESC, id DESC
) latest
WHERE latest.produk_id = pr.id;

-- QUERY: Mengubah struktur tabel produk.
ALTER TABLE produk
    DROP CONSTRAINT IF EXISTS produk_kuota_harian_nonnegative_check,
    ADD CONSTRAINT produk_kuota_harian_nonnegative_check CHECK (kuota_harian >= 0);

-- QUERY: Membuat atau memperbarui VIEW v_kuota_harian untuk menyajikan hasil query laporan.
CREATE OR REPLACE VIEW v_kuota_harian AS
-- QUERY: Membaca/mendefinisikan data untuk struktur database.
WITH pemakaian AS (
    -- QUERY: Membaca/mendefinisikan data untuk struktur database.
    SELECT d.produk_id, (p.tgl_kirim AT TIME ZONE 'Asia/Jakarta')::date tanggal,
           SUM(d.qty)::bigint terpakai
    FROM pesanan p JOIN detail_pesanan d ON d.pesanan_id = p.id
    WHERE p.status <> 'ditolak' AND p.tgl_kirim IS NOT NULL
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
