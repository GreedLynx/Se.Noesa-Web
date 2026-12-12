<?php
require __DIR__ . '/../../../app/bootstrap.php';
require_role('admin');
require_once __DIR__ . '/../../../app/daily-quota.php';
require_once __DIR__ . '/../../../app/stock-notifications.php';
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

if (!stock_notice_table_available()) {
    json(['error' => 'Notifikasi stok belum aktif. Jalankan migrasi 032.'], 503);
}

/** Mengambil pelanggan yang perlu diberi kabar ketika menu tersedia kembali. */
function stock_notice_targets(int $productId, string $date): array
{
    return q("SELECT p.id AS pesanan_id, p.kode, p.nama_pemesan, p.telepon_penerima, p.sumber,
            p.user_id, p.total, SUM(d.qty)::int AS qty, MAX(d.harga)::int AS harga_asal,
            SUM(d.qty * d.harga)::int AS subtotal_asal
        FROM pesanan p JOIN detail_pesanan d ON d.pesanan_id = p.id
        WHERE d.produk_id = ? AND p.status IN ('menunggu_pembayaran','menunggu_validasi','diproses')
          AND p.tgl_kirim >= (?::date::timestamp AT TIME ZONE 'Asia/Jakarta')
          AND p.tgl_kirim < ((?::date + interval '1 day')::timestamp AT TIME ZONE 'Asia/Jakarta')
        GROUP BY p.id ORDER BY p.id", [$productId, $date, $date])->fetchAll();
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    if (($_GET['action'] ?? '') !== 'preview') {
        json(['error' => 'Aksi tidak valid'], 422);
    }
    $productId = filter_var($_GET['produk_id'] ?? null, FILTER_VALIDATE_INT);
    $date = trim((string)($_GET['tanggal'] ?? ''));
    if (!$productId || $productId < 1) {
        json(['error' => 'Produk tidak valid'], 422);
    }
    try {
        daily_quota_range($date, $date);
    } catch (DomainException $error) {
        json(['error' => $error->getMessage()], 422);
    }
    $product = q('SELECT id, nama FROM produk WHERE id = ?', [$productId])->fetch();
    if (!$product) {
        json(['error' => 'Produk tidak ditemukan'], 404);
    }
    $orders = stock_notice_targets((int)$productId, $date);
    json(['product' => $product, 'tanggal' => $date, 'orders' => $orders,
        'online' => count(array_filter($orders, static fn($row) => $row['sumber'] === 'online' && $row['user_id'] !== null)),
        'manual' => count(array_filter($orders, static fn($row) => $row['sumber'] !== 'online' || $row['user_id'] === null))]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json(['error' => 'Metode tidak didukung'], 405);
}
csrf_require();
$request = body();
if (($request['action'] ?? '') !== 'report') {
    json(['error' => 'Aksi tidak valid'], 422);
}
$productId = filter_var($request['produk_id'] ?? null, FILTER_VALIDATE_INT);
$date = trim((string)($request['tanggal'] ?? ''));
if (!$productId || $productId < 1) {
    json(['error' => 'Produk tidak valid'], 422);
}
try {
    daily_quota_range($date, $date);
} catch (DomainException $error) {
    json(['error' => $error->getMessage()], 422);
}

$db = db();
$db->beginTransaction();
try {
    daily_quota_lock_tables();
    $product = q('SELECT id FROM produk WHERE id = ?', [$productId])->fetchColumn();
    if (!$product) {
        throw new DomainException('Produk tidak ditemukan.');
    }
    // Lock affected orders under the same quota locks before taking the final snapshot.
    q("SELECT p.id FROM pesanan p JOIN detail_pesanan d ON d.pesanan_id = p.id
        WHERE d.produk_id = ? AND p.status IN ('menunggu_pembayaran','menunggu_validasi','diproses')
          AND p.tgl_kirim >= (?::date::timestamp AT TIME ZONE 'Asia/Jakarta')
          AND p.tgl_kirim < ((?::date + interval '1 day')::timestamp AT TIME ZONE 'Asia/Jakarta')
        ORDER BY p.id FOR UPDATE OF p", [(int)$productId, $date, $date])->fetchAll();
    // The explicit incident action is the only path allowed to set zero below active usage.
    $orders = stock_notice_targets((int)$productId, $date);
    if (!$orders) {
        throw new DomainException('Tidak ada pesanan aktif yang terdampak. Gunakan kuota khusus biasa bila hanya ingin menutup menu.');
    }
    daily_quota_write_range((int)$productId, $date, $date, 0);
    $createdNotices = 0;
    foreach ($orders as $order) {
        if ($order['sumber'] !== 'online' || $order['user_id'] === null) {
            continue;
        }
        $createdNotices += q("INSERT INTO pemberitahuan_stok_pesanan
                (pesanan_id, user_id, produk_id, nama_produk, tanggal_kirim, qty, harga_asal, subtotal_asal)
            SELECT ?, ?, ?, (SELECT nama FROM produk WHERE id = ?), ?::date, ?, ?, ?
            WHERE NOT EXISTS (
                SELECT 1 FROM pemberitahuan_stok_pesanan existing
                WHERE existing.pesanan_id = ? AND existing.produk_id = ? AND existing.tanggal_kirim = ?
            )
            ON CONFLICT DO NOTHING",
            [(int)$order['pesanan_id'], (int)$order['user_id'], (int)$productId, (int)$productId, $date,
                (int)$order['qty'], (int)$order['harga_asal'], (int)$order['subtotal_asal'],
                (int)$order['pesanan_id'], (int)$productId, $date])->rowCount();
    }
    $db->commit();
    $onlineTargets = count(array_filter($orders, static fn($row) => $row['sumber'] === 'online' && $row['user_id'] !== null));
    json(['ok' => true, 'terdampak' => count($orders), 'notifikasi' => $createdNotices,
        'sudah_ada' => max(0, $onlineTargets - $createdNotices), 'tanggal' => $date]);
} catch (Throwable $error) {
    if ($db->inTransaction()) {
        $db->rollBack();
    }
    if ($error instanceof DomainException) {
        json(['error' => $error->getMessage()], 409);
    }
    error_log('[se.noesa stock notice admin API] ' . $error);
    json(['error' => 'Stok habis belum dapat disimpan. Coba muat ulang.'], 500);
}
