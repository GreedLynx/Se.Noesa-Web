<?php
require __DIR__ . '/../../../app/bootstrap.php';
require_role('admin');
require_once __DIR__ . '/../../../app/daily-quota.php';
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
// Mengubah peringatan PHP yang aktif menjadi exception agar transaksi dapat dibatalkan.
set_error_handler(static function (int $severity, string $message, string $file, int $line): bool {
    if (!(error_reporting() & $severity)) {
        return false;
    }
    throw new ErrorException($message, 0, $severity, $file, $line);
});
// Membatalkan transaksi yang gagal dan mengirim respons JSON generik ke pemanggil.
set_exception_handler(static function (Throwable $error): void {
    if (db()->inTransaction()) {
        db()->rollBack();
    }
    error_log('[se.noesa kuota-harian API] ' . $error);
    if (!headers_sent()) {
        http_response_code(500);
        header('Content-Type: application/json; charset=utf-8');
    }
    echo json_encode(['error' => 'Kuota harian belum dapat disimpan'], JSON_UNESCAPED_UNICODE);
});

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    csrf_require();
    $request = body();
    $action = $request['action'] ?? 'save';
    if (!in_array($action, ['save', 'reset', 'delete'], true)) {
        json(['error' => 'Aksi tidak valid'], 422);
    }

    if ($action === 'delete') {
        $id = filter_var($request['id'] ?? null, FILTER_VALIDATE_INT);
        if ($id === false || $id < 1) {
            json(['error' => 'ID tidak valid'], 422);
        }
        $db = db();
        $db->beginTransaction();
        // Lock kanonik (produk -> kuota_harian -> tanggal_libur_operasional) menghindari deadlock dengan checkout.
        daily_quota_lock_tables();
        // QUERY: Membaca/memeriksa data kuota_harian, produk, OF (SELECT).
        $row = q(
            'SELECT k.id, k.produk_id, k.tanggal, p.kuota_harian AS kuota_default
             FROM kuota_harian k
             JOIN produk p ON p.id = k.produk_id
             WHERE k.id = ?
             FOR UPDATE OF k',
            [$id]
        )->fetch();
        if (!$row) {
            $db->rollBack();
            json(['error' => 'Kuota harian tidak ditemukan'], 404);
        }
        $defaultQuota = (int) $row['kuota_default'];
        $conflict = daily_quota_find_usage_conflict(
            (int) $row['produk_id'],
            $defaultQuota,
            (string) $row['tanggal'],
            (string) $row['tanggal']
        );
        if ($conflict !== null) {
            $db->rollBack();
            json(daily_quota_conflict_payload($conflict, $defaultQuota, 'reset'), 409);
        }
        // DELETE menghapus konfigurasi kuota harian berdasarkan ID.
        // QUERY: Menghapus data kuota_harian (DELETE FROM).
        $affectedRows = q('DELETE
            FROM kuota_harian
            WHERE id = ?', [$id])->rowCount();
        $db->commit();
        json($affectedRows ? ['ok' => true] : ['error' => 'Kuota harian tidak ditemukan'], $affectedRows ? 200 : 404);
    }

    $produkId = filter_var($request['produk_id'] ?? null, FILTER_VALIDATE_INT);
    $tanggal = $request['tanggal_mulai'] ?? $request['tanggal'] ?? '';
    $tanggalSelesai = $request['tanggal_selesai'] ?? $tanggal;
    $kuota = filter_var($request['kuota'] ?? null, FILTER_VALIDATE_INT);

    if ($produkId === false || $produkId < 1) {
        json(['error' => 'produk_id tidak valid'], 422);
    }
    try {
        [$tanggal, $tanggalSelesai] = daily_quota_range($tanggal, $tanggalSelesai);
    } catch (DomainException $e) {
        json(['error' => $e->getMessage()], 422);
    }
    if ($action === 'save' && ($kuota === false || $kuota < 0 || $kuota > 2147483647)) {
        json(['error' => 'kuota harus angka 0 sampai 2147483647'], 422);
    }

    $db = db();
    $db->beginTransaction();
    // Lock kanonik menserialisasi penulisan kuota agar tidak berbenturan dengan checkout.
    daily_quota_lock_tables();

    // SELECT memastikan produk yang akan diberi kuota memang terdaftar.
    // QUERY: Membaca/memeriksa data produk (SELECT).
    $product = q('SELECT id, kuota_harian
        FROM produk
        WHERE id = ?', [$produkId])->fetch();
    if (!$product) {
        $db->rollBack();
        json(['error' => 'Produk tidak ditemukan'], 404);
    }

    // Reset menghapus override sehingga kuota default berlaku lagi; kedua jalur tetap memeriksa pesanan aktif.
    if ($action === 'reset') {
        $defaultQuota = (int) $product['kuota_harian'];
        $conflict = daily_quota_find_usage_conflict($produkId, $defaultQuota, $tanggal, $tanggalSelesai, true);
        if ($conflict !== null) {
            $db->rollBack();
            json(daily_quota_conflict_payload($conflict, $defaultQuota, 'reset'), 409);
        }
    } else {
        $conflict = daily_quota_find_usage_conflict($produkId, (int) $kuota, $tanggal, $tanggalSelesai);
        if ($conflict !== null) {
            $db->rollBack();
            json(daily_quota_conflict_payload($conflict, (int) $kuota, 'override'), 409);
        }
    }

    $affected = daily_quota_write_range($produkId, $tanggal, $tanggalSelesai, $action === 'reset' ? null : (int) $kuota);
    $db->commit();
    json(['ok' => true, 'jumlah_tanggal' => $affected]);
}

$produkId = $_GET['produk_id'] ?? null;
$tanggal = $_GET['tanggal'] ?? null;
if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    json(['error' => 'Method tidak didukung'], 405);
}
if ($tanggal !== null) {
    try {
        daily_quota_snapshot($tanggal);
    } catch (DomainException $e) {
        json(['error' => $e->getMessage()], 422);
    }
}

if ($produkId !== null && $tanggal !== null) {
    // SELECT mengambil satu konfigurasi kuota untuk kombinasi produk dan tanggal.
    // QUERY: Membaca/memeriksa data kuota_harian (SELECT).
    $row = q('SELECT id, produk_id, tanggal, kuota
        FROM kuota_harian
        WHERE produk_id = ? AND tanggal = ?', [(int) $produkId, $tanggal])->fetch();
    json($row ?: null);
}

if ($produkId !== null) {
    // SELECT menampilkan seluruh konfigurasi kuota produk, dari tanggal terbaru.
    // QUERY: Membaca/memeriksa data kuota_harian (SELECT).
    $items = q('SELECT id, produk_id, tanggal, kuota
        FROM kuota_harian
        WHERE produk_id = ?
        ORDER BY tanggal DESC', [(int) $produkId])->fetchAll();
    json(['items' => $items]);
}

json(['items' => []]);
