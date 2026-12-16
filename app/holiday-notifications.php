<?php

const HOLIDAY_NOTICE_ACTIVE_STATUSES = ['menunggu_pembayaran', 'menunggu_validasi', 'diproses'];

/** Memeriksa apakah tabel notifikasi libur tersedia dan menyimpan hasil ceknya. */
function holiday_notice_table_available(): bool
{
    static $available = null;
    if ($available === null) {
        try {
            $available = (bool) q("SELECT to_regclass('public.pemberitahuan_libur_pesanan')")->fetchColumn();
        } catch (Throwable $error) {
            $available = false;
        }
    }
    return $available;
}

/** Menghitung notifikasi libur yang belum dibaca oleh seorang pelanggan. */
function holiday_notice_customer_unread_count(int $userId): int
{
    if ($userId < 1 || !holiday_notice_table_available()) return 0;
    return (int) q("SELECT COUNT(*) FROM pemberitahuan_libur_pesanan
        WHERE user_id = ? AND status = 'menunggu_respons' AND dibaca_at IS NULL", [$userId])->fetchColumn();
}

/** Membuat notifikasi untuk pesanan aktif yang tanggal kirimnya masuk rentang libur. */
function holiday_notice_create_for_range(int $holidayId, string $start, string $end): array
{
    if (!holiday_notice_table_available()) {
        throw new RuntimeException('Fitur notifikasi libur belum aktif. Jalankan migrasi database terbaru.');
    }

    $inserted = q("INSERT INTO pemberitahuan_libur_pesanan
            (tanggal_libur_id, pesanan_id, user_id, tanggal_asal)
        SELECT ?, p.id, p.user_id, (p.tgl_kirim AT TIME ZONE 'Asia/Jakarta')::date
        FROM pesanan p
        WHERE p.status IN ('menunggu_pembayaran', 'menunggu_validasi', 'diproses')
          AND p.sumber = 'online' AND p.user_id IS NOT NULL AND p.tgl_kirim IS NOT NULL
          AND (p.tgl_kirim AT TIME ZONE 'Asia/Jakarta')::date BETWEEN ? AND ?
        ON CONFLICT DO NOTHING", [$holidayId, $start, $end])->rowCount();

    if ((bool) q("SELECT to_regclass('public.penawaran_jadwal_ulang')")->fetchColumn()) {
        q("UPDATE penawaran_jadwal_ulang r
            SET status_tawaran = 'kedaluwarsa', ditanggapi_at = clock_timestamp()
            FROM pesanan p
            WHERE r.pesanan_id = p.id AND r.status_tawaran = 'menunggu'
              AND p.status IN ('menunggu_pembayaran', 'menunggu_validasi', 'diproses')
              AND (p.tgl_kirim AT TIME ZONE 'Asia/Jakarta')::date BETWEEN ? AND ?", [$start, $end]);
    }

    $manual = (int) q("SELECT COUNT(*) FROM pesanan p
        WHERE p.status IN ('menunggu_pembayaran', 'menunggu_validasi', 'diproses')
          AND p.tgl_kirim IS NOT NULL
          AND (p.tgl_kirim AT TIME ZONE 'Asia/Jakarta')::date BETWEEN ? AND ?
          AND (p.sumber = 'offline' OR p.user_id IS NULL)", [$start, $end])->fetchColumn();

    return ['notified' => $inserted, 'manual' => $manual];
}

/** Menarik notifikasi yang sudah tidak berlaku karena pesanan atau tanggalnya berubah. */
function holiday_notice_withdraw_stale(int $holidayId): int
{
    return q("UPDATE pemberitahuan_libur_pesanan n
        SET status = CASE WHEN p.status = 'dibatalkan' THEN 'pesanan_dibatalkan' ELSE 'ditarik' END,
            direspons_at = clock_timestamp()
        FROM pesanan p
        WHERE n.tanggal_libur_id = ? AND n.pesanan_id = p.id
          AND n.status = 'menunggu_respons'
          AND (
            p.status NOT IN ('menunggu_pembayaran', 'menunggu_validasi', 'diproses')
            OR (p.tgl_kirim AT TIME ZONE 'Asia/Jakarta')::date <> n.tanggal_asal
            OR NOT EXISTS (
                SELECT 1 FROM tanggal_libur_operasional h
                WHERE h.tanggal_mulai <= (p.tgl_kirim AT TIME ZONE 'Asia/Jakarta')::date
                  AND h.tanggal_selesai >= (p.tgl_kirim AT TIME ZONE 'Asia/Jakarta')::date
            )
          )", [$holidayId])->rowCount();
}

/** Menutup semua notifikasi yang masih menunggu respons untuk satu pesanan. */
function holiday_notice_close_for_order(int $orderId): int
{
    if ($orderId < 1 || !holiday_notice_table_available()) return 0;
    return q("UPDATE pemberitahuan_libur_pesanan
        SET status = 'pesanan_dibatalkan', direspons_at = COALESCE(direspons_at, clock_timestamp())
        WHERE pesanan_id = ? AND status = 'menunggu_respons'", [$orderId])->rowCount();
}

/** Batalkan pesanan yang tidak merespons notifikasi libur dalam 24 jam. */
function expire_holiday_order_notifications(?int $userId = null): int
{
    if (!holiday_notice_table_available()) return 0;

    $db = db();
    $ownsTransaction = !$db->inTransaction();
    if ($ownsTransaction) $db->beginTransaction();

    try {
        $params = [];
        $userFilter = '';
        if ($userId !== null) {
            $userFilter = ' AND n.user_id = ?';
            $params[] = $userId;
        }
        // Batasi satu proses ke 100 pesanan; SKIP LOCKED melewati pesanan yang sedang ditangani proses lain.
        $ids = q("SELECT p.id
            FROM pesanan p
            JOIN pemberitahuan_libur_pesanan n ON n.pesanan_id = p.id
            WHERE n.status = 'menunggu_respons' $userFilter
              AND (n.berlaku_sampai <= clock_timestamp()
                OR p.status NOT IN ('menunggu_pembayaran', 'menunggu_validasi', 'diproses')
                OR (p.tgl_kirim AT TIME ZONE 'Asia/Jakarta')::date <> n.tanggal_asal
                OR NOT EXISTS (
                    SELECT 1 FROM tanggal_libur_operasional h
                    WHERE h.tanggal_mulai <= (p.tgl_kirim AT TIME ZONE 'Asia/Jakarta')::date
                      AND h.tanggal_selesai >= (p.tgl_kirim AT TIME ZONE 'Asia/Jakarta')::date
                ))
            ORDER BY n.berlaku_sampai, p.id
            LIMIT 100
            FOR UPDATE OF p SKIP LOCKED", $params)->fetchAll(PDO::FETCH_COLUMN);

        $changed = 0;
        foreach ($ids as $id) {
            $order = q("SELECT id, status, tgl_kirim
                FROM pesanan WHERE id = ? FOR UPDATE", [(int) $id])->fetch();
            $notice = q("SELECT * FROM pemberitahuan_libur_pesanan
                WHERE pesanan_id = ? AND status = 'menunggu_respons'
                ORDER BY id DESC LIMIT 1 FOR UPDATE", [(int) $id])->fetch();
            if (!$order || !$notice) continue;

            $stillClosed = $order['tgl_kirim'] !== null && (bool) q("SELECT CASE WHEN EXISTS (
                SELECT 1 FROM tanggal_libur_operasional h
                WHERE h.tanggal_mulai <= (CAST(? AS timestamptz) AT TIME ZONE 'Asia/Jakarta')::date
                  AND h.tanggal_selesai >= (CAST(? AS timestamptz) AT TIME ZONE 'Asia/Jakarta')::date
            ) THEN 1 ELSE 0 END", [$order['tgl_kirim'], $order['tgl_kirim']])->fetchColumn();
            $sameDate = $order['tgl_kirim'] !== null && (string) q(
                "SELECT (CAST(? AS timestamptz) AT TIME ZONE 'Asia/Jakarta')::date", [$order['tgl_kirim']]
            )->fetchColumn() === (string) $notice['tanggal_asal'];
            $active = in_array($order['status'], HOLIDAY_NOTICE_ACTIVE_STATUSES, true);
            $expired = (bool) q("SELECT CASE WHEN CAST(? AS timestamptz) <= clock_timestamp() THEN 1 ELSE 0 END", [$notice['berlaku_sampai']])->fetchColumn();

            // Perubahan status, jadwal, atau libur menarik notifikasi lama tanpa membatalkan pesanan.
            if (!$active || !$stillClosed || !$sameDate) {
                $status = $order['status'] === 'dibatalkan' ? 'pesanan_dibatalkan' : 'ditarik';
                q("UPDATE pemberitahuan_libur_pesanan SET status = ?, direspons_at = clock_timestamp() WHERE id = ?", [$status, $notice['id']]);
                continue;
            }
            if (!$expired) continue;

            $cancelled = q("UPDATE pesanan
                SET status = 'dibatalkan', status_updated_at = clock_timestamp(),
                    sumber_pembatalan = 'otomatis', status_sebelum_batal = status
                WHERE id = ? AND status IN ('menunggu_pembayaran', 'menunggu_validasi', 'diproses')", [(int) $id])->rowCount();
            if ($cancelled !== 1) continue;

            q("UPDATE pemberitahuan_libur_pesanan
                SET status = 'dibatalkan_timeout', direspons_at = clock_timestamp()
                WHERE id = ?", [$notice['id']]);
            $changed++;
        }

        if ($ownsTransaction) $db->commit();
        return $changed;
    } catch (Throwable $error) {
        if ($ownsTransaction && $db->inTransaction()) $db->rollBack();
        throw $error;
    }
}
