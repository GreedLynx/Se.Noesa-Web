<?php

const STOCK_NOTICE_ACTIVE_ORDER_STATUSES = ['menunggu_pembayaran', 'menunggu_validasi', 'diproses'];

/** Memeriksa apakah tabel notifikasi kekurangan stok tersedia di database. */
function stock_notice_table_available(): bool
{
    static $available = null;
    if ($available === null) {
        try {
            $available = (bool) q("SELECT to_regclass('public.pemberitahuan_stok_pesanan')")->fetchColumn();
        } catch (Throwable $error) {
            $available = false;
        }
    }
    return $available;
}

/** Menghitung notifikasi stok yang belum dibaca oleh pelanggan tertentu. */
function stock_notice_customer_unread_count(int $userId): int
{
    if ($userId < 1 || !stock_notice_table_available()) return 0;
    return (int) q("SELECT COUNT(*) FROM pemberitahuan_stok_pesanan
        WHERE user_id = ? AND status = 'menunggu_respons' AND dibaca_at IS NULL", [$userId])->fetchColumn();
}

/** Menutup notifikasi stok yang masih terbuka saat pesanan berubah atau dibatalkan. */
function stock_notice_close_for_order(int $orderId): int
{
    if ($orderId < 1 || !stock_notice_table_available()) return 0;
    return q("UPDATE pemberitahuan_stok_pesanan SET status = 'pesanan_dibatalkan', direspons_at = COALESCE(direspons_at, clock_timestamp())
        WHERE pesanan_id = ? AND status = 'menunggu_respons'", [$orderId])->rowCount();
}

/** Expire stock incident notices and cancel impacted orders after their 24h response window. */
/** Membatalkan pesanan yang tidak merespons pemberitahuan stok sampai batas waktunya. */
function expire_stock_order_notifications(?int $userId = null): int
{
    if (!stock_notice_table_available()) return 0;
    $params = [];
    $scope = '';
    if ($userId !== null) {
        $scope = ' AND n.user_id = ?';
        $params[] = $userId;
    }
    $db = db();
    $owns = !$db->inTransaction();
    if ($owns) $db->beginTransaction();
    try {
        // Kunci maksimal 100 pasangan notifikasi/pesanan, sambil melewati yang sedang diproses permintaan lain.
        $rows = q("SELECT n.id AS notice_id, n.pesanan_id, n.status AS notice_status, p.status AS order_status,
                (n.berlaku_sampai <= clock_timestamp()) AS expired
            FROM pemberitahuan_stok_pesanan n JOIN pesanan p ON p.id = n.pesanan_id
            WHERE n.status = 'menunggu_respons' $scope
              AND (n.berlaku_sampai <= clock_timestamp() OR p.status NOT IN ('menunggu_pembayaran','menunggu_validasi','diproses'))
            ORDER BY n.berlaku_sampai, n.id LIMIT 100 FOR UPDATE OF n, p SKIP LOCKED", $params)->fetchAll();
        $changed = 0;
        foreach ($rows as $row) {
            if (!in_array($row['order_status'], STOCK_NOTICE_ACTIVE_ORDER_STATUSES, true)) {
                q("UPDATE pemberitahuan_stok_pesanan SET status = 'pesanan_dibatalkan', direspons_at = clock_timestamp() WHERE id = ?", [(int)$row['notice_id']]);
                continue;
            }
            if (!(bool)$row['expired']) continue;
            $affected = q("UPDATE pesanan SET status = 'dibatalkan', status_updated_at = clock_timestamp(),
                    sumber_pembatalan = 'otomatis', status_sebelum_batal = status
                WHERE id = ? AND status IN ('menunggu_pembayaran','menunggu_validasi','diproses')", [(int)$row['pesanan_id']])->rowCount();
            if ($affected === 1) {
                q("UPDATE pemberitahuan_stok_pesanan SET status = 'dibatalkan_timeout', direspons_at = clock_timestamp() WHERE id = ?", [(int)$row['notice_id']]);
                $changed++;
            }
        }
        if ($owns) $db->commit();
        return $changed;
    } catch (Throwable $error) {
        if ($owns && $db->inTransaction()) $db->rollBack();
        throw $error;
    }
}
