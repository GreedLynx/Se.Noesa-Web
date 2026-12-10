<?php
require __DIR__ . '/../../../app/bootstrap.php';
require_once __DIR__ . '/../../../app/holiday-notifications.php';
require_role('admin');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    json(['error' => 'Metode tidak diizinkan'], 405);
}

function holiday_notifications_json(array $data, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function holiday_notifications_iso(?string $value): ?string
{
    if ($value === null || $value === '') return null;
    return (new DateTimeImmutable($value))
        ->setTimezone(new DateTimeZone('Asia/Jakarta'))
        ->format(DateTimeInterface::ATOM);
}

if (!holiday_notice_table_available()) {
    holiday_notifications_json(['error' => 'Notifikasi libur belum tersedia. Jalankan migrasi database terbaru.'], 503);
}

$statuses = [
    'menunggu_respons',
    'dijadwalkan_ulang',
    'refund_via_whatsapp',
    'dibatalkan_timeout',
    'pesanan_dibatalkan',
    'ditarik',
];
$rawStatus = $_GET['status'] ?? 'semua';
if (!is_string($rawStatus)) {
    holiday_notifications_json(['error' => 'Filter status tidak valid.'], 422);
}
$status = trim($rawStatus);
if ($status !== 'semua' && !in_array($status, $statuses, true)) {
    holiday_notifications_json(['error' => 'Filter status tidak valid.'], 422);
}

$rawQuery = $_GET['q'] ?? '';
if (!is_string($rawQuery)) {
    holiday_notifications_json(['error' => 'Kata pencarian tidak valid.'], 422);
}
$query = trim($rawQuery);
if (mb_strlen($query) > 100) {
    holiday_notifications_json(['error' => 'Pencarian maksimal 100 karakter.'], 422);
}
$limit = filter_var($_GET['limit'] ?? 20, FILTER_VALIDATE_INT);
$limit = $limit === false || $limit < 1 ? 20 : min($limit, 100);
$offset = filter_var($_GET['offset'] ?? 0, FILTER_VALIDATE_INT);
$offset = $offset === false || $offset < 0 ? 0 : $offset;

$where = [];
$params = [];
if ($status !== 'semua') {
    $where[] = 'n.status = ?';
    $params[] = $status;
}
if ($query !== '') {
    $where[] = '(p.kode ILIKE ? OR p.nama_pemesan ILIKE ? OR COALESCE(p.telepon_penerima, \'\') ILIKE ? OR n.tanggal_asal::text ILIKE ?)';
    $pattern = '%' . $query . '%';
    array_push($params, $pattern, $pattern, $pattern, $pattern);
}
$whereSql = $where ? 'WHERE ' . implode(' AND ', $where) : '';

$summary = q("SELECT COUNT(*) AS total,
        COUNT(*) FILTER (WHERE status = 'menunggu_respons') AS pending,
        COUNT(*) FILTER (WHERE status = 'dijadwalkan_ulang') AS rescheduled,
        COUNT(*) FILTER (WHERE status = 'refund_via_whatsapp') AS refund,
        COUNT(*) FILTER (WHERE dibuat_at >= clock_timestamp() - interval '7 days') AS recent
    FROM pemberitahuan_libur_pesanan")->fetch();
$total = (int) q("SELECT COUNT(*)
    FROM pemberitahuan_libur_pesanan n
    JOIN pesanan p ON p.id = n.pesanan_id
    $whereSql", $params)->fetchColumn();
$items = q("SELECT n.id, n.status, n.tanggal_asal, n.tanggal_baru,
        n.dibuat_at, n.berlaku_sampai, n.dibaca_at, n.direspons_at,
        p.id AS pesanan_id, p.kode, p.nama_pemesan, p.telepon_penerima,
        p.status AS status_pesanan, p.sumber, p.total
    FROM pemberitahuan_libur_pesanan n
    JOIN pesanan p ON p.id = n.pesanan_id
    $whereSql
    ORDER BY n.dibuat_at DESC, n.id DESC
    LIMIT CAST(? AS INTEGER) OFFSET CAST(? AS INTEGER)", [...$params, $limit, $offset])->fetchAll();

foreach ($items as &$item) {
    foreach (['id', 'pesanan_id', 'total'] as $field) {
        $item[$field] = $item[$field] !== null ? (int) $item[$field] : null;
    }
    foreach (['dibuat_at', 'berlaku_sampai', 'dibaca_at', 'direspons_at'] as $field) {
        $item[$field] = holiday_notifications_iso($item[$field]);
    }
}
unset($item);

holiday_notifications_json([
    'items' => $items,
    'total' => $total,
    'limit' => $limit,
    'offset' => $offset,
    'summary' => array_map('intval', $summary),
]);
