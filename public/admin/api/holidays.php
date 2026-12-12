<?php
require __DIR__ . '/../../../app/bootstrap.php';
require_once __DIR__ . '/../../../app/holiday-notifications.php';
require_role('admin');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

/** Memeriksa apakah nilai masukan merupakan tanggal kalender YYYY-MM-DD yang sah. */
function valid_holiday_date($value): bool
{
    if (!is_string($value) || !preg_match('/^\d{4}-\d{2}-\d{2}$/D', $value) || substr($value, 0, 4) === '0000') {
        return false;
    }
    $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value, new DateTimeZone('Asia/Jakarta'));
    return $date && $date->format('Y-m-d') === $value;
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    csrf_require();
    $request = body();
    $action = $request['action'] ?? 'save';
    $db = db();
    $db->beginTransaction();
    try {
        // QUERY: Mengunci data tanggal_libur_operasional (LOCK TABLE).
        q('LOCK TABLE tanggal_libur_operasional IN SHARE ROW EXCLUSIVE MODE');

        if ($action === 'delete') {
            $id = filter_var($request['id'] ?? null, FILTER_VALIDATE_INT);
            if (!$id || $id < 1) {
                $db->rollBack();
                json(['error' => 'ID tanggal libur tidak valid'], 422);
            }
            if (holiday_notice_table_available()) {
                q("UPDATE pemberitahuan_libur_pesanan n
                    SET status = 'ditarik', direspons_at = clock_timestamp()
                    FROM pesanan p
                    WHERE n.tanggal_libur_id = ? AND n.pesanan_id = p.id
                      AND n.status = 'menunggu_respons'
                      AND NOT EXISTS (
                        SELECT 1 FROM tanggal_libur_operasional h
                        WHERE h.id <> ?
                          AND h.tanggal_mulai <= (p.tgl_kirim AT TIME ZONE 'Asia/Jakarta')::date
                          AND h.tanggal_selesai >= (p.tgl_kirim AT TIME ZONE 'Asia/Jakarta')::date
                      )", [$id, $id]);
            }
            // QUERY: Menghapus data tanggal_libur_operasional (DELETE FROM).
            $deleted = q('DELETE FROM tanggal_libur_operasional WHERE id = ?', [$id])->rowCount();
            $db->commit();
            json($deleted ? ['ok' => true] : ['error' => 'Tanggal libur tidak ditemukan'], $deleted ? 200 : 404);
        }

        if ($action !== 'save') {
            $db->rollBack();
            json(['error' => 'Aksi tidak valid'], 422);
        }

        $id = null;
        if (array_key_exists('id', $request)) {
            $id = filter_var($request['id'], FILTER_VALIDATE_INT);
            if (!$id || $id < 1) {
                $db->rollBack();
                json(['error' => 'ID tanggal libur tidak valid'], 422);
            }
        }

        $start = $request['tanggal_mulai'] ?? '';
        $end = $request['tanggal_selesai'] ?? '';
        if (!valid_holiday_date($start) || !valid_holiday_date($end)) {
            $db->rollBack();
            json(['error' => 'Tanggal libur harus berupa tanggal valid YYYY-MM-DD'], 422);
        }
        if ($start > $end) {
            $db->rollBack();
            json(['error' => 'Tanggal mulai harus sama dengan atau sebelum tanggal akhir'], 422);
        }

        // Seluruh rentang libur wajib berada setelah hari ini, termasuk saat mengedit.
        $today = q("SELECT (clock_timestamp() AT TIME ZONE 'Asia/Jakarta')::date")->fetchColumn();
        if ($start <= $today || $end <= $today) {
            $db->rollBack();
            json(['error' => 'Tanggal libur harus setelah tanggal hari ini'], 422);
        }

        if (!holiday_notice_table_available()) {
            throw new RuntimeException('Fitur notifikasi libur belum aktif. Jalankan migrasi database terbaru.');
        }

        if ($id !== null) {
            // QUERY: Memperbarui data tanggal_libur_operasional (UPDATE).
            $updated = q('UPDATE tanggal_libur_operasional
                SET tanggal_mulai = ?, tanggal_selesai = ?
                WHERE id = ?', [$start, $end, $id])->rowCount();
            if (!$updated) {
                $db->rollBack();
                json(['error' => 'Tanggal libur tidak ditemukan'], 404);
            }
            $holidayId = $id;
        } else {
            // QUERY: Menambahkan data tanggal_libur_operasional (INSERT INTO).
            $holidayId = (int) q('INSERT INTO tanggal_libur_operasional (tanggal_mulai, tanggal_selesai) VALUES (?, ?) RETURNING id', [$start, $end])->fetchColumn();
        }

        holiday_notice_withdraw_stale($holidayId);
        $noticeCounts = holiday_notice_create_for_range($holidayId, $start, $end);
        $db->commit();
        json(['ok' => true, 'id' => $holidayId, 'notified' => $noticeCounts['notified'], 'manual' => $noticeCounts['manual']]);
    } catch (Throwable $error) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }
        error_log('[se.noesa holidays API] ' . $error->getMessage());
        json(['error' => 'Tanggal libur belum dapat disimpan'], 500);
    }
}

// QUERY: Membaca/memeriksa data tanggal_libur_operasional (SELECT).
$rows = q('SELECT id, tanggal_mulai, tanggal_selesai
    FROM tanggal_libur_operasional
    ORDER BY tanggal_mulai DESC, id DESC')->fetchAll();
if (isset($_GET['preview_start']) || isset($_GET['preview_end'])) {
    $start = $_GET['preview_start'] ?? '';
    $end = $_GET['preview_end'] ?? '';
    if (!valid_holiday_date($start) || !valid_holiday_date($end) || $start > $end) {
        json(['error' => 'Rentang pratinjau libur tidak valid'], 422);
    }
    // QUERY: Membaca/memeriksa data pesanan (SELECT).
    $affected = q("SELECT id, kode, nama_pemesan, sumber, user_id,
            (tgl_kirim AT TIME ZONE 'Asia/Jakarta')::date AS tanggal_kirim, status
        FROM pesanan
        WHERE status IN ('menunggu_pembayaran', 'menunggu_validasi', 'diproses')
          AND (tgl_kirim AT TIME ZONE 'Asia/Jakarta')::date BETWEEN ? AND ?
        ORDER BY tgl_kirim, id", [$start, $end])->fetchAll();
    json(['items' => $affected]);
}
json(['items' => $rows]);
