<?php
require __DIR__ . '/../../../app/bootstrap.php';
require_once __DIR__ . '/../../../app/daily-quota.php';
require_once __DIR__ . '/../../../app/stock-notifications.php';

if (me() && me()['role'] !== 'pelanggan') {
    json(['error' => 'Akses ditolak'], 403);
}
$customer = require_role('pelanggan');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
if (!stock_notice_table_available()) {
    json(['error' => 'Notifikasi stok belum aktif. Hubungi Admin.'], 503);
}

/** Mengubah kesalahan API notifikasi stok menjadi respons JSON yang aman. */
function stock_api_error(Throwable $error): void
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
    error_log('[se.noesa stock notification API] ' . $error);
    json(['error' => 'Pemberitahuan stok belum dapat diproses. Muat ulang dan coba lagi.'], 500);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    csrf_require();
    $request = body();
    $action = (string)($request['action'] ?? '');
    expire_stock_order_notifications((int)$customer['id']);
    if ($action === 'read_all') {
        q("UPDATE pemberitahuan_stok_pesanan SET dibaca_at = clock_timestamp()
            WHERE user_id = ? AND status = 'menunggu_respons' AND dibaca_at IS NULL", [(int)$customer['id']]);
        json(['ok' => true, 'belum_dibaca' => stock_notice_customer_unread_count((int)$customer['id'])]);
    }
    if (!in_array($action, ['replace', 'refund_whatsapp'], true)) {
        json(['error' => 'Aksi tidak valid'], 422);
    }
    $noticeId = filter_var($request['id'] ?? null, FILTER_VALIDATE_INT);
    if (!$noticeId || $noticeId < 1) {
        json(['error' => 'Notifikasi tidak valid'], 422);
    }
    $replacementId = filter_var($request['produk_pengganti_id'] ?? null, FILTER_VALIDATE_INT);
    if ($action === 'replace' && (!$replacementId || $replacementId < 1)) {
        json(['error' => 'Pilih menu pengganti.'], 422);
    }
    $digits = '';
    if ($action === 'refund_whatsapp') {
        $digits = preg_replace('/\D+/', '', (string)(cfg()['contact']['admin_whatsapp'] ?? '')) ?? '';
        if (str_starts_with($digits, '0')) {
            $digits = '62' . substr($digits, 1);
        }
        if ($digits === '') {
            json(['error' => 'Nomor WhatsApp Admin belum tersedia.'], 503);
        }
    }

    $db = db();
    $db->beginTransaction();
    try {
        // Kunci kuota sebelum notifikasi/pesanan agar penggantian menu tidak berlomba dengan checkout.
        daily_quota_lock_tables();
        $notice = q("SELECT n.*, p.kode, p.status AS status_pesanan, p.total, p.tgl_kirim, p.bukti_bayar,
                p.user_id AS owner_id, p.sumber
            FROM pemberitahuan_stok_pesanan n JOIN pesanan p ON p.id = n.pesanan_id
            WHERE n.id = ? AND n.user_id = ? AND p.user_id = ? AND p.sumber = 'online'
            FOR UPDATE OF n, p", [$noticeId, (int)$customer['id'], (int)$customer['id']])->fetch();
        if (!$notice) {
            throw new OutOfBoundsException('Notifikasi tidak ditemukan.');
        }
        if ($notice['status'] !== 'menunggu_respons') {
            throw new DomainException('Notifikasi ini sudah ditindaklanjuti.');
        }
        if (!in_array($notice['status_pesanan'], STOCK_NOTICE_ACTIVE_ORDER_STATUSES, true)) {
            throw new DomainException('Pesanan sudah tidak aktif.');
        }
        if (!(bool)q('SELECT CAST(? AS timestamptz) > clock_timestamp()', [$notice['berlaku_sampai']])->fetchColumn()) {
            throw new DomainException('Batas respons 24 jam sudah lewat. Pesanan akan dibatalkan otomatis.');
        }
        $date = (string)q("SELECT (CAST(? AS timestamptz) AT TIME ZONE 'Asia/Jakarta')::date", [$notice['tgl_kirim']])->fetchColumn();
        if ($date !== (string)$notice['tanggal_kirim']) {
            throw new DomainException('Tanggal pesanan sudah berubah. Muat ulang halaman.');
        }
        $orderId = (int)$notice['pesanan_id'];

        if ($action === 'replace') {
            $replacement = q('SELECT id, nama, harga, min_pesan FROM produk WHERE id = ?', [(int)$replacementId])->fetch();
            if (!$replacement || (int)$replacement['id'] === (int)$notice['produk_id']) {
                throw new DomainException('Menu pengganti tidak valid.');
            }
            $snapshot = daily_quota_snapshot($date);
            $available = null;
            foreach ($snapshot['items'] as $item) {
                if ((int)$item['id'] === (int)$replacementId) {
                    $available = $item;
                    break;
                }
            }
            // Sisa snapshot sudah mengurangi reservasi pesanan ini; tambahkan reservasi menu pengganti saat memeriksa kapasitasnya.
            $alreadyInOrder = (int)q('SELECT COALESCE(SUM(qty), 0) FROM detail_pesanan WHERE pesanan_id = ? AND produk_id = ?', [$orderId, (int)$replacementId])->fetchColumn();
            if (!$available || (int)$available['kuota_harian'] <= 0 || (int)$available['sisa'] + $alreadyInOrder < (int)$notice['qty']) {
                throw new DomainException('Stok menu pengganti tidak mencukupi untuk tanggal kirim ini.');
            }
            if ((int)$notice['qty'] < max(4, (int)$replacement['min_pesan'])) {
                throw new DomainException('Jumlah pesanan belum memenuhi minimal menu pengganti.');
            }
            $newSubtotal = (int)$notice['qty'] * (int)$replacement['harga'];
            $delta = $newSubtotal - (int)$notice['subtotal_asal'];
            $totalBefore = (int)$notice['total'];
            $totalAfter = max(0, $totalBefore + $delta);
            $paymentSubmitted = $notice['status_pesanan'] !== 'menunggu_pembayaran' || trim((string)$notice['bukti_bayar']) !== '';
            $needsSettlement = $paymentSubmitted && $delta !== 0;
            $adjustmentPhone = '';
            if ($needsSettlement) {
                $adjustmentPhone = preg_replace('/\\D+/', '', (string)(cfg()['contact']['admin_whatsapp'] ?? '')) ?? '';
                if (str_starts_with($adjustmentPhone, '0')) {
                    $adjustmentPhone = '62' . substr($adjustmentPhone, 1);
                }
                if ($adjustmentPhone === '') {
                    throw new DomainException('Nomor WhatsApp Admin belum tersedia. Hubungi Admin sebelum menyetujui penggantian dengan selisih harga.');
                }
            }
            $updatedLines = q('UPDATE detail_pesanan SET produk_id = ?, harga = ? WHERE pesanan_id = ? AND produk_id = ?',
                [(int)$replacementId, (int)$replacement['harga'], $orderId, (int)$notice['produk_id']])->rowCount();
            if ($updatedLines < 1) {
                throw new DomainException('Rincian menu pesanan berubah. Hubungi Admin untuk bantuan.');
            }
            q('UPDATE pesanan SET total = GREATEST(0, total + ?) WHERE id = ?', [$delta, $orderId]);
            q("UPDATE pemberitahuan_stok_pesanan SET status = 'diganti', produk_pengganti_id = ?, nama_pengganti = ?,
                    harga_pengganti = ?, selisih_total = ?, perlu_penyesuaian_pembayaran = ?,
                    direspons_at = clock_timestamp(), dibaca_at = COALESCE(dibaca_at, clock_timestamp()) WHERE id = ?",
                [(int)$replacementId, (string)$replacement['nama'], (int)$replacement['harga'], $delta, $needsSettlement ? 'true' : 'false', (int)$noticeId]);
            $unread = stock_notice_customer_unread_count((int)$customer['id']);
            $db->commit();
            $response = ['ok' => true, 'status' => 'diganti', 'menu' => (string)$replacement['nama'], 'total_baru' => $totalAfter,
                'selisih' => $delta, 'perlu_penyesuaian_pembayaran' => $needsSettlement, 'belum_dibaca' => $unread];
            if ($needsSettlement) {
                $direction = $delta > 0 ? 'Kekurangan pembayaran yang perlu saya bayar' : 'Kelebihan pembayaran yang perlu ditindaklanjuti refund';
                $response['whatsapp_url'] = 'https://wa.me/' . $adjustmentPhone . '?' . http_build_query(['text' => 'Halo Admin Se.Noesa, saya menyetujui penggantian menu pesanan ' . $notice['kode'] . ' menjadi ' . $replacement['nama'] . '. Total baru Rp ' . number_format($totalAfter, 0, ',', '.') . '. ' . $direction . ' Rp ' . number_format(abs($delta), 0, ',', '.') . '. Mohon bantu tindak lanjut.']);
            }
            json($response);
        }

        q("UPDATE pesanan SET status = 'dibatalkan', status_updated_at = clock_timestamp(),
                sumber_pembatalan = 'pelanggan', status_sebelum_batal = status
            WHERE id = ? AND status IN ('menunggu_pembayaran','menunggu_validasi','diproses')", [$orderId]);
        q("UPDATE pemberitahuan_stok_pesanan SET status = 'refund_via_whatsapp', direspons_at = clock_timestamp(),
                dibaca_at = COALESCE(dibaca_at, clock_timestamp()) WHERE id = ?", [(int)$noticeId]);
        $total = (int)$notice['total'];
        $db->commit();
        $message = 'Halo Admin Se.Noesa, saya memilih membatalkan pesanan ' . $notice['kode'] . ' karena stok ' . $notice['nama_produk'] . ' habis untuk ' . $date . '. Total pesanan Rp ' . number_format($total, 0, ',', '.') . '. Mohon dibantu menindaklanjuti refund.';
        json(['ok' => true, 'status' => 'refund_via_whatsapp', 'whatsapp_url' => 'https://wa.me/' . $digits . '?text=' . rawurlencode($message),
            'belum_dibaca' => stock_notice_customer_unread_count((int)$customer['id'])]);
    } catch (Throwable $error) {
        stock_api_error($error);
    }
}

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    json(['error' => 'Metode tidak didukung'], 405);
}
try {
    expire_stock_order_notifications((int)$customer['id']);
    $items = q("SELECT n.id, n.produk_id, n.nama_produk, n.tanggal_kirim AS tanggal_asal, n.qty, n.status,
            n.produk_pengganti_id, n.nama_pengganti, n.harga_asal, n.subtotal_asal, n.harga_pengganti,
            n.selisih_total, n.perlu_penyesuaian_pembayaran,
            n.dibuat_at, n.berlaku_sampai, n.dibaca_at, n.direspons_at,
            p.id AS pesanan_id, p.kode, p.status AS status_pesanan, p.total, p.bukti_bayar
        FROM pemberitahuan_stok_pesanan n JOIN pesanan p ON p.id = n.pesanan_id
        WHERE n.user_id = ? AND p.user_id = ? AND p.sumber = 'online'
        ORDER BY n.dibuat_at DESC, n.id DESC LIMIT 50", [(int)$customer['id'], (int)$customer['id']])->fetchAll();
    foreach ($items as &$item) {
        $snapshot = daily_quota_snapshot((string)$item['tanggal_asal']);
        $ordered = array_column(q('SELECT produk_id, SUM(qty)::int AS qty FROM detail_pesanan WHERE pesanan_id = ? GROUP BY produk_id', [(int)$item['pesanan_id']])->fetchAll(), 'qty', 'produk_id');
        $choices = [];
        foreach ($snapshot['items'] as $product) {
            if ((int)$product['id'] === (int)$item['produk_id'] || (int)$product['kuota_harian'] <= 0) {
                continue;
            }
            if ((int)$product['sisa'] + (int)($ordered[$product['id']] ?? 0) < (int)$item['qty']) {
                continue;
            }
            if ((int)$item['qty'] < (int)$product['min_pesan']) {
                continue;
            }
            $choices[] = ['id' => (int)$product['id'], 'nama' => (string)$product['nama'], 'harga' => (int)$product['harga'],
                'total_baru' => (int)$item['total'] - (int)$item['subtotal_asal'] + (int)$item['qty'] * (int)$product['harga'],
                'selisih_total' => (int)$item['qty'] * (int)$product['harga'] - (int)$item['subtotal_asal']];
        }
        $item['pilihan_menu'] = $choices;
        foreach (['dibuat_at','berlaku_sampai','dibaca_at','direspons_at'] as $field) {
            if ($item[$field] !== null) {
                $item[$field] = (new DateTimeImmutable($item[$field]))->setTimezone(new DateTimeZone('Asia/Jakarta'))->format(DateTimeInterface::ATOM);
            }
        }
        $item['total'] = (int)$item['total'];
        $item['qty'] = (int)$item['qty'];
        $item['ada_bukti_bayar'] = trim((string)$item['bukti_bayar']) !== '';
        unset($item['bukti_bayar']);
    }
    unset($item);
    json(['items' => $items, 'belum_dibaca' => stock_notice_customer_unread_count((int)$customer['id'])]);
} catch (Throwable $error) {
    error_log('[se.noesa stock notification list] ' . $error);
    json(['error' => 'Pemberitahuan stok belum dapat dimuat.'], 500);
}
