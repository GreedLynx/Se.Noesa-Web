<?php
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
ini_set('zend.exception_ignore_args', '1');
ini_set('session.save_path', sys_get_temp_dir());

// Menyediakan koneksi uji terisolasi untuk dashboard Owner.
function owner_wib_test_config(): array
{
    $port = filter_var(getenv('SENOESA_TEST_PGPORT'), FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 65535]]);
    if (!$port) {
        throw new RuntimeException('Isi SENOESA_TEST_PGPORT untuk database uji senoesa_cancellation_test.');
    }
    return ['db' => [
        'host' => '127.0.0.1', 'port' => $port, 'name' => 'senoesa_cancellation_test', 'sslmode' => 'disable',
        'user' => getenv('SENOESA_TEST_PGUSER') ?: 'postgres', 'pass' => getenv('SENOESA_TEST_PGPASSWORD') ?: '',
    ]];
}

// Gunakan PDO dan pemeriksaan role asli dengan koneksi yang khusus untuk uji lokal.
$bootstrap = str_replace(
    "require __DIR__ . '/../config/config.php'",
    'owner_wib_test_config()',
    file_get_contents(__DIR__ . '/../../app/bootstrap.php'),
    $replacements
);
if ($replacements !== 1) {
    throw new RuntimeException('Bootstrap uji perlu diperbarui untuk memakai koneksi PostgreSQL terisolasi.');
}
eval('?>' . $bootstrap);

if (($argv[1] ?? '') === '--request') {
    [$schema, $timezone, $_GET, $role] = json_decode(base64_decode($argv[2]), true, 512, JSON_THROW_ON_ERROR);
    if (!preg_match('/\Aowner_wib_[0-9a-f]{12}\z/', $schema)) {
        throw new RuntimeException('Nama schema uji tidak valid.');
    }
    q("SELECT set_config('search_path', ?, false), set_config('TimeZone', ?, false)", [$schema, $timezone]);
    $_SESSION['user'] = ['id' => 1, 'username' => 'penguji', 'role' => $role];
    $_SERVER['REQUEST_METHOD'] = 'GET';
    $source = preg_replace('/^require __DIR__ .*;\R/m', '', file_get_contents(__DIR__ . '/../../public/owner/api/dashboard.php'), 1, $removed);
    if ($removed !== 1) {
        throw new RuntimeException('Endpoint uji perlu memakai bootstrap yang sudah disiapkan.');
    }
    eval('?>' . $source);
    throw new RuntimeException('Endpoint Owner tidak mengirim respons.');
}

// Menjalankan API dashboard pada schema dan zona waktu yang ditentukan.
function owner_wib_request(string $schema, string $timezone, array $query, string $role = 'owner'): array
{
    $request = base64_encode(json_encode([$schema, $timezone, $query, $role], JSON_THROW_ON_ERROR));
    $process = proc_open([PHP_BINARY, __FILE__, '--request', $request], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes);
    if (!is_resource($process)) {
        throw new RuntimeException('Proses uji endpoint Owner gagal dimulai.');
    }
    $output = stream_get_contents($pipes[1]);
    $error = stream_get_contents($pipes[2]);
    fclose($pipes[1]);
    fclose($pipes[2]);
    if (proc_close($process) !== 0 || $error !== '') {
        throw new RuntimeException('Endpoint Owner gagal: ' . $error);
    }
    return json_decode($output, true, 512, JSON_THROW_ON_ERROR);
}

// Menyiapkan data pesanan fixture untuk skenario laporan Owner.
function owner_wib_orders(array $fixtures): void
{
    q('TRUNCATE detail_pesanan, pesanan');
    foreach ($fixtures as $index => [$status, $timestamp, $qty]) {
        q('INSERT INTO pesanan (id, status, created_at, total) VALUES (?, ?, ?, ?)', [$index + 1, $status, $timestamp, $qty * 1000]);
        q('INSERT INTO detail_pesanan (pesanan_id, produk_id, qty, harga) VALUES (?, 1, ?, 1000)', [$index + 1, $qty]);
    }
}

// Memastikan hasil pengujian WIB sesuai harapan dan mencetak status lulus.
function owner_wib_check(bool $ok, string $message): void
{
    if (!$ok) {
        throw new RuntimeException($message);
    }
    echo "PASS: $message\n";
}

$schema = 'owner_wib_' . bin2hex(random_bytes(6));
q('CREATE SCHEMA ' . $schema);
try {
    q("SELECT set_config('search_path', ?, false)", [$schema]);
    q('CREATE TABLE pesanan (id INT PRIMARY KEY, status TEXT, created_at TIMESTAMPTZ, total INT)');
    q('CREATE TABLE detail_pesanan (pesanan_id INT, produk_id INT, qty INT, harga INT)');
    q('CREATE TABLE produk (id INT PRIMARY KEY, nama TEXT, gambar TEXT, harga INT, kategori TEXT)');
    q("INSERT INTO produk VALUES (1, 'Menu uji', NULL, 1000, 'Kategori uji')");

    $today = new DateTimeImmutable('today', new DateTimeZone('Asia/Jakarta'));
    $yesterday = $today->modify('-1 day');
    $firstMonth = $today->modify('first day of January');
    $secondMonth = $firstMonth->modify('+1 month');
    $timestamp = static fn(DateTimeImmutable $date): string => $date->format('Y-m-d H:i:s.uP');

    foreach (['UTC', 'Asia/Jakarta', 'America/New_York'] as $timezone) {
        owner_wib_orders([
            ['selesai', '2030-11-30 16:59:59.999999+00', 1],
            ['diterima', '2030-11-30 17:00:00+00', 2],
            ['selesai', '2030-12-31 16:59:59.999999+00', 3],
            ['diterima', '2030-12-31 17:00:00+00', 4],
            ['selesai', '2031-01-01 16:59:59.999999+00', 5],
            ['selesai', '2031-01-01 17:00:00+00', 6],
            ['dibatalkan', '2031-01-01 18:00:00+00', 99],
            ['selesai', '2031-01-02 17:00:00+00', 8],
        ]);
        $range = ['start_date' => '2031-01-01', 'end_date' => '2031-01-02'];
        $custom = owner_wib_request($schema, $timezone, $range);
        $days = array_column($custom['chart'], 'v', 'k');
        owner_wib_check($custom['omzet'] === 15000 && $custom['orders'] === 3 && $custom['items'] === 15
            && $custom['tiket'] === 5000 && $custom['growth'] === 400
            && $days === ['2031-01-01' => 9000, '2031-01-02' => 6000]
            && $custom['kategori'][0]['n'] === 15 && $custom['top'][0]['n'] === 15,
            "$timezone: agregat dan grafik custom mengikuti batas hari dan tahun WIB");
        $selected = owner_wib_request($schema, $timezone, $range + ['selected' => '2031-01-01']);
        owner_wib_check($selected['omzet'] === 9000 && $selected['items'] === 9 && $selected['growth'] === 200
            && $selected['selected'] === '2031-01-01' && $selected['chart'] === $custom['chart'],
            "$timezone: filter satu hari membandingkan hari sebelumnya dan grafik mempertahankan rentang penuh");
        $december = owner_wib_request($schema, $timezone, ['start_date' => '2030-12-01', 'end_date' => '2030-12-01']);
        owner_wib_check($december['omzet'] === 2000 && $december['growth'] === 100,
            "$timezone: transaksi tepat tengah malam masuk bulan baru");

        owner_wib_orders([
            ['selesai', $timestamp($today->modify('-1 microsecond')), 1],
            ['diterima', $timestamp($today), 2],
            ['selesai', $timestamp($today->modify('+1 day')), 3],
        ]);
        $daily = owner_wib_request($schema, $timezone, ['period' => 'today']);
        $week = owner_wib_request($schema, $timezone, ['period' => 'week', 'selected' => $yesterday->format('Y-m-d')]);
        owner_wib_check($daily['omzet'] === 2000 && $daily['growth'] === 100 && $week['omzet'] === 1000
            && $week['chart'] === $daily['chart'] && count($daily['chart']) === 7
            && array_slice($daily['chart'], -2)[0]['v'] === 1000
            && array_slice($daily['chart'], -1)[0]['k'] === $today->format('Y-m-d')
            && array_slice($daily['chart'], -1)[0]['v'] === 2000,
            "$timezone: periode today/week dan pemilihan hari memakai kalender WIB");

        owner_wib_orders([
            ['selesai', $timestamp($firstMonth->modify('-1 microsecond')), 1],
            ['diterima', $timestamp($firstMonth), 2],
            ['selesai', $timestamp($secondMonth->modify('-1 microsecond')), 3],
            ['selesai', $timestamp($secondMonth), 4],
        ]);
        $month = owner_wib_request($schema, $timezone, ['period' => 'month', 'selected' => $firstMonth->format('Y-m')]);
        owner_wib_check($month['omzet'] === 5000 && $month['growth'] === 400 && count($month['chart']) === 12
            && $month['chart'][0]['k'] === $firstMonth->format('Y-m') && $month['chart'][0]['v'] === 5000
            && $month['chart'][1]['k'] === $secondMonth->format('Y-m') && $month['chart'][1]['v'] === 4000,
            "$timezone: periode month mengelompokkan transaksi pada bulan dan tahun WIB");
    }

    owner_wib_check(isset(owner_wib_request($schema, 'UTC', ['period' => 'today'], 'pelanggan')['error']),
        'Laporan tetap membutuhkan akun Owner');
} finally {
    q('DROP SCHEMA ' . $schema . ' CASCADE');
}
