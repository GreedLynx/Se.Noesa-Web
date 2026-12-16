<?php
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit("Not found\n");
}

require __DIR__ . '/../app/bootstrap.php';
require_once __DIR__ . '/../app/order-expiration.php';
require_once __DIR__ . '/../app/stock-notifications.php';

$interval = max(30, (int) (getenv('EXPIRATION_INTERVAL_SECONDS') ?: 60));
fwrite(STDOUT, "Payment expiration worker started; interval={$interval}s\n");

// Satu putaran menutup tenggat pembayaran dan tawaran jadwal tanpa menghentikan worker bila gagal.
while (true) {
    $startedAt = microtime(true);

    try {
        $cancelled = expire_unpaid_orders();
        $holidayCancelled = expire_holiday_order_notifications();
        $stockCancelled = expire_stock_order_notifications();
        fwrite(STDOUT, sprintf(
            "[%s] Order expiration completed; payment_cancelled=%d holiday_cancelled=%d stock_cancelled=%d\n",
            (new DateTimeImmutable('now', new DateTimeZone('Asia/Jakarta')))->format(DATE_ATOM),
            $cancelled,
            $holidayCancelled,
            $stockCancelled
        ));
    } catch (Throwable $error) {
        fwrite(STDERR, sprintf(
            "[%s] Payment expiration failed (%s)\n",
            (new DateTimeImmutable('now', new DateTimeZone('Asia/Jakarta')))->format(DATE_ATOM),
            get_class($error)
        ));
    }

    // Kurangi waktu kerja dari jeda agar interval dihitung dari awal setiap putaran.
    $remaining = $interval - (microtime(true) - $startedAt);
    if ($remaining > 0) {
        usleep((int) ($remaining * 1_000_000));
    }
}
