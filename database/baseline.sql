-- Struktur inti sebelum migrasi 001. Jalankan melalui scripts/migrate.php --init.
-- Tidak memuat DROP, data contoh, atau fitur yang sudah disediakan migrasi.
-- Tabel pengguna menyimpan akun, kredensial terenkripsi, dan pembagian peran.
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    phone VARCHAR(20),
    role VARCHAR(10) NOT NULL DEFAULT 'pelanggan'
        CHECK (role IN ('pelanggan', 'admin', 'owner')),
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Tabel produk menyimpan katalog dan kuota dasar sebelum kuota harian diperkenalkan.
CREATE TABLE produk (
    id SERIAL PRIMARY KEY,
    kode VARCHAR(10) UNIQUE NOT NULL,
    nama VARCHAR(100) NOT NULL,
    kategori VARCHAR(10) NOT NULL CHECK (kategori IN ('makanan', 'minuman', 'snack')),
    harga INT NOT NULL,
    kuota INT NOT NULL DEFAULT 0,
    terpakai INT NOT NULL DEFAULT 0,
    gambar VARCHAR(120)
);

-- Tabel jadwal PO menyimpan rentang pemesanan dan kapasitas produksi.
CREATE TABLE jadwal_po (
    id SERIAL PRIMARY KEY,
    nama VARCHAR(80),
    tgl_buka DATE,
    tgl_tutup DATE,
    kapasitas INT NOT NULL,
    aktif BOOLEAN DEFAULT true
);

-- Tabel pesanan menyimpan data utama pemesan, pembayaran, status, dan waktu kirim.
CREATE TABLE pesanan (
    id SERIAL PRIMARY KEY,
    kode VARCHAR(20) UNIQUE NOT NULL,
    user_id INT REFERENCES users(id),
    jadwal_id INT REFERENCES jadwal_po(id),
    nama_pemesan VARCHAR(100) NOT NULL,
    keterangan VARCHAR(120),
    pax INT NOT NULL DEFAULT 0,
    total INT NOT NULL DEFAULT 0,
    status VARCHAR(24) NOT NULL DEFAULT 'menunggu_pembayaran',
    bukti_bayar VARCHAR(200),
    tgl_kirim TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Detail pesanan menghubungkan tiap pesanan dengan produk, jumlah, dan harga saat dibeli.
CREATE TABLE detail_pesanan (
    id SERIAL PRIMARY KEY,
    pesanan_id INT REFERENCES pesanan(id) ON DELETE CASCADE,
    produk_id INT REFERENCES produk(id),
    qty INT NOT NULL,
    harga INT NOT NULL
);

-- Indeks ini mempercepat pencarian pesanan berdasarkan status dan waktu pembuatan.
CREATE INDEX ON pesanan(status, created_at);
-- Indeks ini mempercepat pencarian seluruh item untuk satu pesanan.
CREATE INDEX ON detail_pesanan(pesanan_id);
