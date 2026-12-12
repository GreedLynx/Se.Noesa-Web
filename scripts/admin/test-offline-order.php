<?php
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit("Not found\n");
}

ini_set('session.save_path', sys_get_temp_dir());

// Menyediakan konfigurasi database terisolasi untuk uji pesanan offline.
function offline_test_config(): array
{
    $port = getenv('SENOESA_TEST_PGPORT');
    if (!$port || !ctype_digit($port) || (int) $port < 1 || (int) $port > 65535) {
        throw new RuntimeException('Isi SENOESA_TEST_PGPORT untuk database lokal senoesa_cancellation_test.');
    }
    return ['db' => [
        'host' => '127.0.0.1', 'port' => $port, 'name' => 'senoesa_cancellation_test',
        'user' => getenv('SENOESA_TEST_PGUSER') ?: 'postgres',
        'pass' => getenv('SENOESA_TEST_PGPASSWORD') ?: '', 'sslmode' => 'disable',
    ]];
}

class OfflineTestResponse extends RuntimeException
{
    // Menyimpan isi dan kode HTTP respons yang ditangkap oleh harness.
    public function __construct(public array $data, public int $status) {}
}

$bootstrap = file_get_contents(__DIR__ . '/../../app/bootstrap.php');
$bootstrap = str_replace("require __DIR__ . '/../config/config.php'", 'offline_test_config()', $bootstrap, $configReplaced);
if ($configReplaced !== 1) throw new RuntimeException('Konfigurasi bootstrap uji tidak dapat disiapkan.');
$bootstrap = preg_replace('/function json\(\$data, int \$code = 200\): void\s*\{.*?\n\}/s',
    'function json($data, int $code = 200): void { throw new OfflineTestResponse($data, $code); }', $bootstrap);
eval('?>' . $bootstrap);

// Menjalankan API pesanan offline dengan payload dan peran tiruan.
function offline_request(array $payload, int $status, string $role = 'admin'): array
{
    $_SESSION = ['user' => ['id' => 1, 'role' => $role], 'csrf_token' => 'offline-test'];
    $_SERVER['REQUEST_METHOD'] = 'POST';
    $_SERVER['HTTP_X_CSRF_TOKEN'] = 'offline-test';
    $_POST = ['action' => 'create_offline'] + $payload;

    $path = __DIR__ . '/../../public/admin/api/orders.php';
    $source = file_get_contents($path);
    $source = str_replace("require __DIR__ . '/../../../app/bootstrap.php';", '', $source, $bootstrapRemoved);
    if ($bootstrapRemoved !== 1) throw new RuntimeException('Bootstrap endpoint uji tidak dapat dipisahkan.');
    $source = str_replace('__DIR__', var_export(dirname($path), true), $source);
    $source = str_replace('catch (Throwable $error) {', 'catch (Throwable $error) { if ($error instanceof OfflineTestResponse) throw $error;', $source);
    try {
        eval('?>' . $source);
    } catch (OfflineTestResponse $response) {
        offline_check($response->status === $status, "Harap HTTP {$status}, diterima {$response->status} " . json_encode($response->data));
        return $response->data;
    }
    throw new RuntimeException('Endpoint offline tidak menghasilkan respons.');
}

// Memastikan skenario pesanan offline lulus dan menampilkan keterangannya.
function offline_check(bool $condition, string $message): void
{
    if (!$condition) throw new RuntimeException($message);
}

$db = db();
$schema = 'offline_test_' . bin2hex(random_bytes(6));
$db->exec('CREATE SCHEMA ' . $schema);

try {
    q('SELECT set_config(?, ?, false)', ['search_path', $schema]);
    $ddl = strstr(file_get_contents(__DIR__ . '/../../database/schema.sql'), 'CREATE TABLE users (');
    $db->exec(strstr($ddl, '-- SEED', true));
    foreach (['005_customer_addresses.sql', '008_kuota_harian.sql', '019_operational_holidays.sql'] as $migration) {
        $db->exec(file_get_contents(__DIR__ . '/../../database/migrations/' . $migration));
    }
    q("INSERT INTO produk (id,kode,nama,kategori,harga,min_pesan,kuota_harian) VALUES
        (101,'UJI-A','Menu A','makanan',10000,12,45), (102,'UJI-B','Menu B','makanan',20000,4,40)");

    $now = new DateTimeImmutable('now', new DateTimeZone('Asia/Jakarta'));
    $deliveryDate = $now->modify('+1 day')->format('Y-m-d');
    $otherDate = $now->modify('+2 days')->format('Y-m-d');
    $holiday = $now->modify('+3 days')->format('Y-m-d');
    q('INSERT INTO tanggal_libur_operasional (tanggal_mulai,tanggal_selesai) VALUES (?,?)', [$holiday, $holiday]);
    $delivery = [
        'nama_pemesan' => 'Tes Pesanan Offline',
        'nama_penerima' => 'Penerima Tes',
        'telepon' => '08123456789',
        'alamat' => 'Alamat pengujian',
        'tgl_kirim' => $deliveryDate,
        'waktu_kirim' => '12:00',
        'items' => [['id' => 101, 'qty' => 12]],
    ];
    $dineIn = array_replace($delivery, ['jenis_pesanan' => 'dine_in', 'alamat' => '', 'items' => [['id' => 101, 'qty' => 1]]]);

    offline_request($dineIn, 401, 'owner');
    $savedDineIn = offline_request($dineIn, 201);
    offline_check($savedDineIn['total'] === 10000, 'Dine-in satu porsi harus diterima.');
    offline_check(q('SELECT alamat_pengiriman FROM pesanan WHERE id = ?', [$savedDineIn['id']])->fetchColumn() === 'Dine-in di tempat', 'Alamat internal Dine-in harus tersimpan.');

    $deliveryItems = [['id' => 101, 'qty' => 12], ['id' => 101, 'qty' => 13], ['id' => 102, 'qty' => 28]];
    $savedDelivery = offline_request(array_replace($delivery, ['items' => $deliveryItems]), 201);
    $order = q('SELECT status, sumber, pax, alamat_pengiriman FROM pesanan WHERE id = ?', [$savedDelivery['id']])->fetch();
    $lines = q('SELECT qty, harga FROM detail_pesanan WHERE pesanan_id = ? ORDER BY produk_id', [$savedDelivery['id']])->fetchAll();
    offline_check($order['status'] === 'diproses' && $order['sumber'] === 'offline' && (int) $order['pax'] === 53
        && $order['alamat_pengiriman'] === 'Alamat pengujian', 'Delivery harus menyimpan status, sumber, jumlah, dan alamat.');
    offline_check($lines === [['qty' => 25, 'harga' => 10000], ['qty' => 28, 'harga' => 20000]]
        && $savedDelivery['total'] === 810000, 'Varian yang sama harus digabung dan harga tersimpan sebagai snapshot.');
    $quota = daily_quota_snapshot($deliveryDate);
    offline_check($quota['kitchenUsed'] === 54 && $quota['kitchenRemaining'] === 14
        && daily_quota_snapshot($otherDate)['kitchenUsed'] === 0, 'Pesanan memakai kuota dapur pada tanggal yang dipilih.');

    $invalid = [
        ['alamat' => ''],
        ['tgl_kirim' => '2030-02-30'],
        ['tgl_kirim' => $now->modify('-1 day')->format('Y-m-d')],
        ['waktu_kirim' => '25:00'],
        ['tgl_kirim' => $holiday],
        ['tgl_kirim' => $otherDate, 'items' => [['id' => 102, 'qty' => 41]]],
        ['items' => [['id' => 101, 'qty' => 15]]],
        ['items' => [['id' => 101, 'qty' => 11]]],
        ['items' => [['id' => 101, 'qty' => 0]]],
        ['items' => [['id' => 101, 'qty' => 2147483647], ['id' => 101, 'qty' => 1]]],
        ['items' => array_fill(0, 51, ['id' => 101, 'qty' => 1])],
    ];
    foreach ($invalid as $overrides) {
        offline_request(array_replace($delivery, $overrides), 422);
    }
    offline_check((int) q('SELECT COUNT(*) FROM pesanan')->fetchColumn() === 2, 'Pesanan gagal tidak boleh tersimpan.');

    q('ALTER TABLE detail_pesanan ADD CHECK (qty <> 7)');
    try {
        create_offline_order(array_replace($dineIn, ['items' => [['id' => 101, 'qty' => 7]]]));
        throw new RuntimeException('Fixture seharusnya menolak penyimpanan detail.');
    } catch (PDOException $error) {
        offline_check($error->getCode() === '23514', 'Kegagalan harus berasal dari constraint fixture.');
    }
    offline_check(!$db->inTransaction() && (int) q('SELECT COUNT(*) FROM pesanan')->fetchColumn() === 2,
        'Kegagalan detail harus membatalkan penyimpanan header pesanan.');

    echo "PASS: API offline Admin menerima Dine-in dan delivery, menjaga kuota, menolak input invalid, dan rollback bila detail gagal.\n";
} finally {
    if ($db->inTransaction()) $db->rollBack();
    $db->exec('DROP SCHEMA ' . $schema . ' CASCADE');
}
