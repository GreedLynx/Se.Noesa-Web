<?php
require __DIR__ . '/../../../app/bootstrap.php';
require_once __DIR__ . '/../../../app/daily-quota.php';
require_once __DIR__ . '/../../../app/holiday-notifications.php';

if (me() && me()['role'] !== 'pelanggan') {
    json(['error' => 'Akses ditolak'], 403);
}
$customer = require_role('pelanggan');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

/** Mengubah kesalahan API notifikasi libur menjadi respons JSON yang aman. */
function holiday_notice_api_error(Throwable $error): void
{
    if (db()->inTransaction()) {
        db()->rollBack();
    }
    if ($error instanceof OutOfBoundsException) {
        json(['error' => $error->getMessage()], 404);
    }
    if ($error instanceof DomainException) {
        json(['error' => $error->getMessage()], 409);
    }
    error_log('[se.noesa holiday notification API] ' . $error->getMessage());
    json(['error' => 'Pemberitahuan libur belum dapat diproses. Muat ulang dan coba lagi.'], 500);
}

if (!holiday_notice_table_available()) {
    json(['error' => 'Pemberitahuan libur belum aktif. Hubungi Admin.'], 503);
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
    csrf_require();
    $request = body();
    $action = (string) ($request['action'] ?? '');

    if ($action !== 'read_all') {
        expire_holiday_order_notifications((int) $customer['id']);
    }

    if ($action === 'read_all') {
        q("UPDATE pemberitahuan_libur_pesanan
            SET dibaca_at = clock_timestamp()
            WHERE user_id = ? AND status = 'menunggu_respons' AND dibaca_at IS NULL", [(int) $customer['id']]);
        json(['ok' => true, 'belum_dibaca' => holiday_notice_customer_unread_count((int) $customer['id'])]);
    }

    if (!in_array($action, ['reschedule', 'refund_whatsapp'], true)) {
        json(['error' => 'Aksi tidak valid'], 422);
    }
    $noticeId = filter_var($request['id'] ?? null, FILTER_VALIDATE_INT);
    if (!$noticeId || $noticeId < 1) {
        json(['error' => 'Notifikasi tidak valid'], 422);
    }
    $newDate = trim((string) ($request['tanggal_baru'] ?? ''));
    if ($action === 'reschedule') {
        $parsed = DateTimeImmutable::createFromFormat('!Y-m-d', $newDate, new DateTimeZone('Asia/Jakarta'));
        if (!$parsed || $parsed->format('Y-m-d') !== $newDate) {
            json(['error' => 'Pilih tanggal pengganti yang valid.'], 422);
        }
    }

    if ($action === 'refund_whatsapp') {
        $configuredPhone = (string) (cfg()['contact']['admin_whatsapp'] ?? '');
        $digits = preg_replace('/\D+/', '', $configuredPhone) ?? '';
        if (str_starts_with($digits, '0')) {
            $digits = '62' . substr($digits, 1);
        }
        if ($digits === '') {
            json(['error' => 'Nomor WhatsApp Admin belum tersedia. Hubungi Admin melalui kontak resmi.'], 503);
        }
    }

    $db = db();
    $db->beginTransaction();
    try {
        // Kunci kuota sebelum notifikasi/pesanan agar perubahan jadwal memakai kapasitas yang konsisten dengan checkout.
        daily_quota_lock_tables();
        $notice = q("SELECT n.*, p.kode, p.status AS status_pesanan, p.total,
                p.bukti_bayar, p.tgl_kirim, p.created_at
            FROM pemberitahuan_libur_pesanan n
            JOIN pesanan p ON p.id = n.pesanan_id
            WHERE n.id = ? AND n.user_id = ? AND p.user_id = ? AND p.sumber = 'online'
            FOR UPDATE OF p, n", [$noticeId, (int) $customer['id'], (int) $customer['id']])->fetch();
        if (!$notice) {
            throw new OutOfBoundsException('Notifikasi tidak ditemukan.');
        }
        if ($notice['status'] !== 'menunggu_respons') {
            throw new DomainException('Notifikasi ini sudah ditindaklanjuti. Muat ulang halaman untuk melihat status terbaru.');
        }
        if (!in_array($notice['status_pesanan'], HOLIDAY_NOTICE_ACTIVE_STATUSES, true)) {
            throw new DomainException('Pesanan sudah tidak aktif.');
        }
        if (!(bool) q("SELECT CASE WHEN CAST(? AS timestamptz) > clock_timestamp() THEN 1 ELSE 0 END", [$notice['berlaku_sampai']])->fetchColumn()) {
            throw new DomainException('Batas respons 24 jam sudah lewat. Pesanan akan dibatalkan otomatis.');
        }
        $currentDate = (string) q("SELECT (CAST(? AS timestamptz) AT TIME ZONE 'Asia/Jakarta')::date", [$notice['tgl_kirim']])->fetchColumn();
        if ($currentDate !== (string) $notice['tanggal_asal']) {
            throw new DomainException('Jadwal pesanan sudah berubah. Muat ulang halaman.');
        }
        // Notifikasi lama tidak boleh diproses jika Admin telah membuka kembali tanggal asal.
        $stillClosed = (bool) q("SELECT CASE WHEN EXISTS (
            SELECT 1 FROM tanggal_libur_operasional h
            WHERE h.tanggal_mulai <= ?::date AND h.tanggal_selesai >= ?::date
        ) THEN 1 ELSE 0 END", [$currentDate, $currentDate])->fetchColumn();
        if (!$stillClosed) {
            throw new DomainException('Tanggal libur sudah diperbarui oleh Admin. Muat ulang halaman.');
        }

        $orderId = (int) $notice['pesanan_id'];
        if ($action === 'reschedule') {
            $today = (string) q("SELECT (clock_timestamp() AT TIME ZONE 'Asia/Jakarta')::date")->fetchColumn();
            if ($newDate <= $today || $newDate === $currentDate) {
                throw new DomainException('Pilih tanggal mendatang yang berbeda dari tanggal lama.');
            }
            $quantities = [];
            foreach (q("SELECT produk_id, SUM(qty)::int AS qty
                FROM detail_pesanan WHERE pesanan_id = ? GROUP BY produk_id ORDER BY produk_id", [$orderId])->fetchAll() as $item) {
                $quantities[(int) $item['produk_id']] = (int) $item['qty'];
            }
            if (!$quantities) {
                throw new DomainException('Rincian pesanan tidak tersedia. Hubungi Admin.');
            }
            daily_quota_validate(daily_quota_snapshot($newDate), $quantities);

            $updated = q("UPDATE pesanan SET tgl_kirim =
                    ((CAST(? AS date) + (tgl_kirim AT TIME ZONE 'Asia/Jakarta')::time) AT TIME ZONE 'Asia/Jakarta')
                WHERE id = ? AND user_id = ? AND status IN ('menunggu_pembayaran', 'menunggu_validasi', 'diproses')",
                [$newDate, $orderId, (int) $customer['id']])->rowCount();
            if ($updated !== 1) {
                throw new DomainException('Pesanan berubah saat tanggal dipindahkan. Muat ulang halaman.');
            }
            q("UPDATE pemberitahuan_libur_pesanan
                SET status = 'dijadwalkan_ulang', tanggal_baru = ?, direspons_at = clock_timestamp(), dibaca_at = COALESCE(dibaca_at, clock_timestamp())
                WHERE id = ?", [$newDate, $noticeId]);
            if ((bool) q("SELECT to_regclass('public.penawaran_jadwal_ulang')")->fetchColumn()) {
                q("UPDATE penawaran_jadwal_ulang SET status_tawaran = 'kedaluwarsa', ditanggapi_at = clock_timestamp()
                    WHERE pesanan_id = ? AND status_tawaran = 'menunggu'", [$orderId]);
            }
            $unreadCount = holiday_notice_customer_unread_count((int) $customer['id']);
            $db->commit();
            json(['ok' => true, 'status' => 'dijadwalkan_ulang', 'tanggal_baru' => $newDate,
                'belum_dibaca' => $unreadCount]);
        }

        $cancelled = q("UPDATE pesanan
            SET status = 'dibatalkan', status_updated_at = clock_timestamp(),
                sumber_pembatalan = 'pelanggan', status_sebelum_batal = status
            WHERE id = ? AND user_id = ? AND status IN ('menunggu_pembayaran', 'menunggu_validasi', 'diproses')",
            [$orderId, (int) $customer['id']])->rowCount();
        if ($cancelled !== 1) {
            throw new DomainException('Pesanan sudah berubah. Muat ulang halaman.');
        }
        q("UPDATE pemberitahuan_libur_pesanan
            SET status = 'refund_via_whatsapp', direspons_at = clock_timestamp(), dibaca_at = COALESCE(dibaca_at, clock_timestamp())
            WHERE id = ?", [$noticeId]);
        $unreadCount = holiday_notice_customer_unread_count((int) $customer['id']);
        $db->commit();

        $paidState = $notice['status_pesanan'] === 'diproses'
            ? 'Pesanan sudah diproses dan pembayaran perlu ditindaklanjuti Admin.'
            : ($notice['status_pesanan'] === 'menunggu_validasi' && trim((string) $notice['bukti_bayar']) !== ''
                ? 'Bukti pembayaran menunggu verifikasi Admin; mohon bantu periksa pembayaran dan refund bila dana sudah diterima.'
                : 'Pesanan belum tercatat lunas; mohon bantu konfirmasi pembatalan.');
        $message = 'Halo Admin Se.Noesa, saya memilih membatalkan pesanan ' . $notice['kode']
            . ' karena tanggal kirim ' . $currentDate . ' merupakan hari libur. ' . $paidState
            . ' Total pesanan Rp ' . number_format((int) $notice['total'], 0, ',', '.') . '. Mohon dibantu.';
        $whatsappUrl = 'https://wa.me/' . $digits . '?text=' . rawurlencode($message);
        json(['ok' => true, 'status' => 'refund_via_whatsapp', 'whatsapp_url' => $whatsappUrl,
            'belum_dibaca' => $unreadCount]);
    } catch (Throwable $error) {
        holiday_notice_api_error($error);
    }
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    json(['error' => 'Metode tidak diizinkan'], 405);
}

try {
    expire_holiday_order_notifications((int) $customer['id']);
    $items = q("SELECT n.id, n.tanggal_asal, n.tanggal_baru, n.status,
            n.dibuat_at, n.berlaku_sampai, n.dibaca_at, n.direspons_at,
            p.id AS pesanan_id, p.kode, p.status AS status_pesanan, p.total,
            p.bukti_bayar
        FROM pemberitahuan_libur_pesanan n
        JOIN pesanan p ON p.id = n.pesanan_id
        WHERE n.user_id = ? AND p.user_id = ? AND p.sumber = 'online'
        ORDER BY n.dibuat_at DESC, n.id DESC LIMIT 50", [(int) $customer['id'], (int) $customer['id']])->fetchAll();
    foreach ($items as &$item) {
        foreach (['dibuat_at', 'berlaku_sampai', 'dibaca_at', 'direspons_at'] as $field) {
            if ($item[$field] !== null) {
                $item[$field] = (new DateTimeImmutable($item[$field]))->setTimezone(new DateTimeZone('Asia/Jakarta'))->format(DateTimeInterface::ATOM);
            }
        }
        $item['sudah_membayar'] = $item['status_pesanan'] === 'diproses';
        $item['ada_bukti_bayar'] = trim((string) $item['bukti_bayar']) !== '';
        unset($item['bukti_bayar']);
    }
    unset($item);
    json(['items' => $items, 'belum_dibaca' => holiday_notice_customer_unread_count((int) $customer['id'])]);
} catch (Throwable $error) {
    error_log('[se.noesa holiday notification list] ' . $error->getMessage());
    json(['error' => 'Pemberitahuan libur belum dapat dimuat.'], 500);
}
