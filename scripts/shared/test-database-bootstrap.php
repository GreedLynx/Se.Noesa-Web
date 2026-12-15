<?php
// PostgreSQL uji terisolasi; tidak memuat konfigurasi atau database aplikasi.
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
ini_set('zend.exception_ignore_args', '1');
$port = getenv('SENOESA_TEST_PGPORT');
if (!$port || !ctype_digit($port)) {
    throw new RuntimeException('Isi SENOESA_TEST_PGPORT untuk PostgreSQL uji dengan database senoesa_bootstrap_test.');
}
$GLOBALS['bootstrapPdo'] = new PDO(
    "pgsql:host=127.0.0.1;port={$port};dbname=senoesa_bootstrap_test;sslmode=disable",
    getenv('SENOESA_TEST_PGUSER') ?: 'postgres',
    getenv('SENOESA_TEST_PGPASSWORD') ?: '',
    [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]
);

function db(): PDO
{
    return $GLOBALS['bootstrapPdo'];
}

function bootstrap_check(bool $condition, string $message): void
{
    if (!$condition) {
        throw new RuntimeException($message);
    }
    fwrite(STDOUT, 'PASS: ' . $message . PHP_EOL);
}

// Jalankan runner asli dengan koneksi uji; resolusi path tetap mengikuti file runner.
function bootstrap_migrate(bool $initialize): void
{
    $file = __DIR__ . '/../migrate.php';
    $source = file_get_contents($file);
    $source = preg_replace('/^require __DIR__ .*;\R/m', '', $source);
    $resolved = '';
    foreach (token_get_all($source) as $token) {
        $resolved .= is_array($token) ? match ($token[0]) {
            T_DIR => var_export(dirname($file), true),
            default => $token[1],
        } : $token;
    }
    $argv = $initialize ? ['migrate.php', '--init'] : ['migrate.php'];
    eval('?>' . $resolved);
}

$schema = 'bootstrap_test_' . bin2hex(random_bytes(6));
$occupiedSchema = 'bootstrap_test_' . bin2hex(random_bytes(6));
$functionSchema = 'bootstrap_test_' . bin2hex(random_bytes(6));
$domainSchema = 'bootstrap_test_' . bin2hex(random_bytes(6));
$pdo = db();
try {
    $pdo->exec('CREATE SCHEMA ' . $schema);
    $pdo->exec('SET search_path TO ' . $schema);
    bootstrap_migrate(true);
    $files = glob(__DIR__ . '/../../database/migrations/*.sql');
    $ledger = $pdo->query('SELECT version, applied_at FROM schema_migrations ORDER BY version')->fetchAll();
    bootstrap_check(count($ledger) === count($files), 'Semua nama file migrasi tercatat setelah inisialisasi kosong');
    bootstrap_check((int) $pdo->query("SELECT count(*) FROM pg_tables WHERE schemaname = current_schema()")->fetchColumn() === 18,
        'Seluruh 17 tabel domain dan ledger tersedia');
    bootstrap_check((int) $pdo->query("SELECT count(*) FROM pg_views WHERE schemaname = current_schema()")->fetchColumn() === 3,
        'Tiga VIEW laporan tersedia');

    $pdo->exec("INSERT INTO users (username, email, password_hash) VALUES ('uji', 'uji@example.test', 'fixture')");
    $pdo->exec("INSERT INTO produk (kode, nama, kategori, harga) VALUES ('UJI', 'Menu uji', 'makanan', 10000)");
    $product = $pdo->query('SELECT min_pesan, kuota_harian FROM produk')->fetch();
    bootstrap_check((int) $product['min_pesan'] === 4 && (int) $product['kuota_harian'] === 50,
        'Default akhir minimum 4 dan kuota 50 berasal dari migrasi');

    bootstrap_migrate(false);
    bootstrap_check($ledger === $pdo->query('SELECT version, applied_at FROM schema_migrations ORDER BY version')->fetchAll(),
        'Migrasi ulang tanpa --init tidak mengulang file atau mengubah ledger');
    try {
        bootstrap_migrate(true);
        throw new RuntimeException('Inisialisasi pada schema berisi data tidak ditolak');
    } catch (RuntimeException $error) {
        bootstrap_check(str_contains($error->getMessage(), 'empty schema'), 'Inisialisasi menolak schema yang sudah terisi');
    }
    bootstrap_check((int) $pdo->query('SELECT count(*) FROM users')->fetchColumn() === 1
        && (int) $pdo->query('SELECT count(*) FROM produk')->fetchColumn() === 1,
        'Penolakan inisialisasi tidak menghapus atau mengubah data yang sudah ada');
    bootstrap_check($ledger === $pdo->query('SELECT version, applied_at FROM schema_migrations ORDER BY version')->fetchAll(),
        'Penolakan inisialisasi tidak mengubah ledger');

    $pdo->exec('CREATE SCHEMA ' . $occupiedSchema);
    $pdo->exec('SET search_path TO ' . $occupiedSchema);
    $pdo->exec('CREATE TABLE sentinel (value INT NOT NULL)');
    $pdo->exec('INSERT INTO sentinel VALUES (123)');
    try {
        bootstrap_migrate(true);
        throw new RuntimeException('Schema terisi tanpa ledger tidak ditolak');
    } catch (RuntimeException $error) {
        bootstrap_check(str_contains($error->getMessage(), 'empty schema'), 'Schema berisi tabel tanpa ledger juga ditolak');
    }
    bootstrap_check((int) $pdo->query('SELECT value FROM sentinel')->fetchColumn() === 123
        && (int) $pdo->query("SELECT count(*) FROM pg_tables WHERE schemaname = current_schema()")->fetchColumn() === 1,
        'Schema tanpa ledger tetap utuh dan tidak menerima objek inisialisasi');

    $pdo->exec('CREATE SCHEMA ' . $functionSchema);
    $pdo->exec('SET search_path TO ' . $functionSchema);
    $pdo->exec("CREATE FUNCTION bootstrap_sentinel() RETURNS INT LANGUAGE SQL AS 'SELECT 123'");
    try {
        bootstrap_migrate(true);
        throw new RuntimeException('Schema berisi fungsi tidak ditolak');
    } catch (RuntimeException $error) {
        bootstrap_check(str_contains($error->getMessage(), 'empty schema'), 'Schema yang hanya berisi fungsi ditolak');
    }
    bootstrap_check((int) $pdo->query('SELECT bootstrap_sentinel()')->fetchColumn() === 123
        && (int) $pdo->query("SELECT count(*) FROM pg_tables WHERE schemaname = current_schema()")->fetchColumn() === 0,
        'Fungsi existing tetap utuh tanpa objek inisialisasi baru');

    $pdo->exec('CREATE SCHEMA ' . $domainSchema);
    $pdo->exec('SET search_path TO ' . $domainSchema);
    $pdo->exec('CREATE DOMAIN bootstrap_sentinel_domain AS INT CHECK (VALUE > 0)');
    try {
        bootstrap_migrate(true);
        throw new RuntimeException('Schema berisi domain tidak ditolak');
    } catch (RuntimeException $error) {
        bootstrap_check(str_contains($error->getMessage(), 'empty schema'), 'Schema yang hanya berisi domain ditolak');
    }
    bootstrap_check((int) $pdo->query('SELECT 123::bootstrap_sentinel_domain')->fetchColumn() === 123
        && (int) $pdo->query("SELECT count(*) FROM pg_tables WHERE schemaname = current_schema()")->fetchColumn() === 0,
        'Domain existing tetap utuh tanpa objek inisialisasi baru');
} finally {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    $pdo->exec('SET search_path TO public');
    foreach ([$schema, $occupiedSchema, $functionSchema, $domainSchema] as $testSchema) {
        if (preg_match('/^bootstrap_test_[a-f0-9]{12}$/D', $testSchema)) {
            $pdo->exec('DROP SCHEMA IF EXISTS ' . $testSchema . ' CASCADE');
        }
    }
}
