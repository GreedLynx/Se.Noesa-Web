<?php
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit("Not found\n");
}

require __DIR__ . '/../app/bootstrap.php';

$migrationDir = __DIR__ . '/../database/migrations';
$files = glob($migrationDir . '/*.sql') ?: [];
sort($files, SORT_STRING);

if (!$files) {
    fwrite(STDOUT, "No migrations found.\n");
    exit(0);
}

$pdo = db();
$lockKey = 'senoesa_schema_migrations';
// Advisory lock memastikan hanya satu proses migrasi berjalan pada satu waktu.
// QUERY: Mengunci proses migrasi agar hanya satu runner mengubah skema pada satu waktu.
$acquireLock = $pdo->prepare('SELECT pg_advisory_lock(hashtext(?))');
$acquireLock->execute([$lockKey]);

try {
    if (in_array('--init', $argv, true)) {
        // Inisialisasi tidak boleh menimpa objek yang sudah ada pada schema tujuan.
        $existing = $pdo->query("SELECT EXISTS (
            SELECT 1 FROM pg_class c
            JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE n.nspname = current_schema()
            UNION ALL
            SELECT 1 FROM pg_proc p
            JOIN pg_namespace n ON n.oid = p.pronamespace
            WHERE n.nspname = current_schema()
            UNION ALL
            SELECT 1 FROM pg_type t
            JOIN pg_namespace n ON n.oid = t.typnamespace
            WHERE n.nspname = current_schema()
        )")->fetchColumn();
        if ($existing) {
            throw new RuntimeException('Initialization requires an empty schema; use migrate.php without --init for an existing database.');
        }
        $baseline = file_get_contents(__DIR__ . '/../database/baseline.sql');
        if ($baseline === false || trim($baseline) === '') {
            throw new RuntimeException('Could not read database baseline.');
        }
        $pdo->beginTransaction();
        try {
            $pdo->exec($baseline);
            $pdo->commit();
            fwrite(STDOUT, "Initialized database baseline.\n");
        } catch (Throwable $error) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $error;
        }
    }
    // Buat tabel pencatat versi migrasi jika belum tersedia.
    // QUERY: Membuat tabel ledger yang mencatat migrasi yang sudah diterapkan.
    $pdo->exec("CREATE TABLE IF NOT EXISTS schema_migrations (
        version VARCHAR(255) PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )");

    // Siapkan query untuk mengecek versi dan mencatat migrasi yang berhasil.
    // QUERY: Memeriksa apakah nama file migrasi sudah tercatat pada ledger.
    $check = $pdo->prepare('SELECT 1
        FROM schema_migrations
        WHERE version = ?');
    // QUERY: Mencatat versi migrasi setelah file SQL berhasil dijalankan.
    $record = $pdo->prepare('INSERT INTO schema_migrations (version)
        VALUES (?)');

    foreach ($files as $file) {
        $version = basename($file);
        $check->execute([$version]);
        if ($check->fetchColumn()) {
            fwrite(STDOUT, "Already applied: {$version}\n");
            continue;
        }

        $sql = file_get_contents($file);
        if ($sql === false || trim($sql) === '') {
            throw new RuntimeException("Could not read migration: {$version}");
        }

        $pdo->beginTransaction();
        try {
            // QUERY: Menjalankan pernyataan DDL/DML dari file migrasi yang sedang diproses.
            $pdo->exec($sql);
            $record->execute([$version]);
            $pdo->commit();
            fwrite(STDOUT, "Applied: {$version}\n");
        } catch (Throwable $error) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw new RuntimeException("Migration failed: {$version}", 0, $error);
        }
    }
} finally {
    // Lepaskan advisory lock walaupun proses migrasi gagal.
    // QUERY: Melepaskan kunci proses migrasi setelah seluruh proses selesai.
    $releaseLock = $pdo->prepare('SELECT pg_advisory_unlock(hashtext(?))');
    $releaseLock->execute([$lockKey]);
}

fwrite(STDOUT, "Migrations are up to date.\n");
