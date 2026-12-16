<?php
require __DIR__ . '/../../../app/bootstrap.php';
require_once __DIR__ . '/../../../app/holiday-notifications.php';
require_once __DIR__ . '/../../../app/stock-notifications.php';
require_role('admin');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    json(['error' => 'Metode tidak diizinkan'], 405);
}

/** Mengirim respons JSON notifikasi Admin dengan kode HTTP yang ditentukan. */
function admin_notice_json(array $data, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}
/** Mengubah waktu notifikasi ke format ISO 8601 zona Jakarta untuk respons API. */
function admin_notice_iso(?string $value): ?string
{
    if ($value === null || $value === '') {
        return null;
    }
    return (new DateTimeImmutable($value))->setTimezone(new DateTimeZone('Asia/Jakarta'))->format(DateTimeInterface::ATOM);
}
if (!holiday_notice_table_available()) {
    admin_notice_json(['error' => 'Notifikasi belum tersedia. Jalankan migrasi database terbaru.'], 503);
}

$statuses = ['menunggu_respons','dijadwalkan_ulang','diganti','refund_via_whatsapp','dibatalkan_timeout','pesanan_dibatalkan','ditarik'];
$status = trim((string)($_GET['status'] ?? 'semua'));
$type = trim((string)($_GET['jenis'] ?? 'semua'));
if ($status !== 'semua' && !in_array($status, $statuses, true)) {
    admin_notice_json(['error' => 'Filter status tidak valid.'], 422);
}
if (!in_array($type, ['semua','libur','stok_habis'], true)) {
    admin_notice_json(['error' => 'Filter jenis tidak valid.'], 422);
}
$query = trim((string)($_GET['q'] ?? ''));
if (mb_strlen($query) > 100) {
    admin_notice_json(['error' => 'Pencarian maksimal 100 karakter.'], 422);
}
$limit = filter_var($_GET['limit'] ?? 20, FILTER_VALIDATE_INT);
$limit = $limit === false || $limit < 1 ? 20 : min($limit, 100);
$offset = filter_var($_GET['offset'] ?? 0, FILTER_VALIDATE_INT);
$offset = $offset === false || $offset < 0 ? 0 : $offset;

// Satukan notifikasi libur dan stok dalam bentuk kolom yang sama; stok hanya disertakan bila tabelnya tersedia.
$stockUnion = stock_notice_table_available() ? "UNION ALL
    SELECT n.id, 'stok_habis'::text AS jenis, n.status, n.tanggal_kirim AS tanggal_asal, NULL::date AS tanggal_baru,
        n.dibuat_at, n.berlaku_sampai, n.dibaca_at, n.direspons_at, p.id AS pesanan_id, p.kode, p.nama_pemesan,
        p.telepon_penerima, p.status AS status_pesanan, p.sumber, p.total, n.nama_produk, n.nama_pengganti, n.qty
        , n.selisih_total, n.perlu_penyesuaian_pembayaran
    FROM pemberitahuan_stok_pesanan n JOIN pesanan p ON p.id = n.pesanan_id" : '';
$cte = "WITH notices AS (
    SELECT n.id, 'libur'::text AS jenis, n.status, n.tanggal_asal, n.tanggal_baru,
        n.dibuat_at, n.berlaku_sampai, n.dibaca_at, n.direspons_at, p.id AS pesanan_id, p.kode, p.nama_pemesan,
        p.telepon_penerima, p.status AS status_pesanan, p.sumber, p.total, NULL::text AS nama_produk, NULL::text AS nama_pengganti, NULL::int AS qty,
        NULL::int AS selisih_total, FALSE AS perlu_penyesuaian_pembayaran
    FROM pemberitahuan_libur_pesanan n JOIN pesanan p ON p.id = n.pesanan_id
    $stockUnion
)";
$filters = [];
$params = [];
if ($status !== 'semua') {
    $filters[] = 'status = ?';
    $params[] = $status;
}
if ($type !== 'semua') {
    $filters[] = 'jenis = ?';
    $params[] = $type;
}
if ($query !== '') {
    $filters[] = '(kode ILIKE ? OR nama_pemesan ILIKE ? OR COALESCE(telepon_penerima, \'\') ILIKE ? OR tanggal_asal::text ILIKE ? OR COALESCE(nama_produk, \'\') ILIKE ?)';
    $pattern = '%' . $query . '%';
    array_push($params, $pattern, $pattern, $pattern, $pattern, $pattern);
}
$where = $filters ? 'WHERE ' . implode(' AND ', $filters) : '';
// Ringkasan mencakup semua notifikasi; total dan daftar di bawah mengikuti filter pencarian serta paginasi.
$summary = q("$cte SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE status='menunggu_respons') AS pending,
        COUNT(*) FILTER (WHERE status IN ('dijadwalkan_ulang','diganti')) AS rescheduled,
        COUNT(*) FILTER (WHERE status='refund_via_whatsapp') AS refund,
        COUNT(*) FILTER (WHERE dibuat_at >= clock_timestamp() - interval '7 days') AS recent FROM notices")->fetch();
$total = (int)q("$cte SELECT COUNT(*) FROM notices $where", $params)->fetchColumn();
$items = q("$cte SELECT * FROM notices $where ORDER BY dibuat_at DESC, id DESC LIMIT CAST(? AS INTEGER) OFFSET CAST(? AS INTEGER)", [...$params,$limit,$offset])->fetchAll();
foreach ($items as &$item) {
    foreach (['id','pesanan_id','total','qty','selisih_total'] as $field) {
        $item[$field] = $item[$field] !== null ? (int)$item[$field] : null;
    }
    foreach (['dibuat_at','berlaku_sampai','dibaca_at','direspons_at'] as $field) {
        $item[$field] = admin_notice_iso($item[$field]);
    }
}
unset($item);
admin_notice_json(['items'=>$items,'total'=>$total,'limit'=>$limit,'offset'=>$offset,'summary'=>array_map('intval',$summary)]);
