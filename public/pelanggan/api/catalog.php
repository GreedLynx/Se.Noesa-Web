<?php
require __DIR__ . '/../../../app/bootstrap.php';
require_role('pelanggan');
require_once __DIR__ . '/../../../app/daily-quota.php';

header('Cache-Control: no-store');
$date = $_GET['tgl_kirim'] ?? (new DateTimeImmutable('now', new DateTimeZone('Asia/Jakarta')))->modify('+7 days')->format('Y-m-d');

try {
    $snapshot = daily_quota_snapshot($date);
} catch (DomainException $e) {
    json(['error' => $e->getMessage()], 422);
}

$category = $_GET['kategori'] ?? '';
$query = trim($_GET['q'] ?? '');
// Memeriksa apakah produk cocok dengan kategori dan teks pencarian pelanggan.
$matchesView = static function (array $product) use ($category, $query): bool {
    return (!in_array($category, ['makanan', 'minuman', 'snack'], true) || $product['kategori'] === $category)
        && ($query === '' || stripos($product['nama'], $query) !== false || stripos($product['kode'], $query) !== false);
};
$holiday = !empty($snapshot['tanggal_libur']);
// Menentukan label ketersediaan produk berdasarkan hari libur dan sisa kuota.
$stockState = static function (array $product) use ($holiday): string {
    if ($holiday) {
        return 'closed';
    }
    if (!daily_product_available($product, $holiday)) {
        return 'full';
    }
    $sisa = (int) $product['sisa'];
    $kuota = (int) $product['kuota'];
    if ($kuota > 0 && $sisa <= intdiv($kuota, 5)) {
        return 'nearly_full';
    }
    return 'available';
};
// Menambahkan status stok dan minimum pemesanan pada data produk katalog.
$decorate = static function (array $product) use ($stockState, $holiday): array {
    // $stockState diteruskan eksplisit agar closure tidak bergantung pada scope luar.
    $product['stok_status'] = $stockState($product);
    $product['minimum'] = daily_product_min_qty($product);
    $product['available'] = daily_product_available($product, $holiday);
    return $product;
};
// Memilih menu yang cocok untuk ditampilkan dan mengubahnya ke format respons katalog.
$items = array_map($decorate, array_values(array_filter($snapshot['items'], static function ($product) use ($matchesView) {
    return $matchesView($product);
})));
// Daftar terpisah ini dipakai untuk peringatan menu yang tidak dapat dipesan.
// Membentuk ringkasan terpisah berisi menu yang tidak bisa dipesan.
$habis = array_map(static function (array $product) use ($stockState): array {
    return [
        'id' => (int) $product['id'],
        'nama' => $product['nama'],
        'kode' => $product['kode'],
        'sisa' => (int) $product['sisa'],
        'stok_status' => $stockState($product),
        'minimum' => daily_product_min_qty($product),
        'available' => false,
    ];
// Menyaring menu yang habis atau tutup agar dapat ditampilkan sebagai peringatan.
}, array_values(array_filter($snapshot['items'], static function ($product) use ($matchesView, $holiday) {
    return !daily_product_available($product, $holiday) && $matchesView($product);
})));
// SELECT memilih satu jadwal PO aktif yang tanggal bukanya paling awal.
// QUERY: Membaca/memeriksa data jadwal_po (SELECT).
$schedule = q('SELECT id, tgl_buka, tgl_tutup, nama FROM jadwal_po WHERE aktif ORDER BY tgl_buka LIMIT 1')->fetch();

json([
    'items' => $items,
    'habis' => $habis,
    'schedule' => $schedule,
    'tanggal' => $snapshot['tanggal'],
    'tanggal_libur' => $snapshot['tanggal_libur'],
]);
