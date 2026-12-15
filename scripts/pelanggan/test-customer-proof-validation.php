<?php
// Uji endpoint dan validator asli dengan query/storage tiruan, tanpa .env atau database.
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

class ProofValidationResponse extends RuntimeException
{
    public function __construct(public array $data, public int $status) {}
}

function json($data, int $code = 200): void
{
    throw new ProofValidationResponse($data, $code);
}

function me(): ?array { return $GLOBALS['testCustomer']; }

function require_role(string $role): array
{
    if (!me() || me()['role'] !== $role) {
        json(['error' => 'Unauthorized'], 401);
    }
    return me();
}

function csrf_require(): void
{
    if (!$GLOBALS['validCsrf']) {
        json(['error' => 'Token CSRF tidak valid'], 419);
    }
}

function body(): array
{
    $GLOBALS['bodyReads']++;
    return $_POST;
}

function proof_store(array $file, string $prefix): string
{
    proof_upload_extension($file);
    $GLOBALS['stores']++;
    return 'storage/payments/proof-validation.png';
}

function proof_delete_if_unreferenced(string $path): void
{
    $GLOBALS['deletes']++;
}

function db(): object { return $GLOBALS['testDb']; }

function q(string $sql, array $params = []): object
{
    $GLOBALS['queries']++;
    $row = false;
    $column = 0;
    $affected = 0;
    if (str_contains($sql, 'SELECT id, status, bukti_bayar, created_at FROM pesanan')) {
        if (!str_contains($sql, 'WHERE id = ? AND user_id = ?')) {
            throw new RuntimeException('Filter kepemilikan berubah');
        }
        if ($params === [17, 11]) $row = $GLOBALS['testOrder'];
    } elseif (str_contains($sql, 'clock_timestamp() < ?::timestamptz')) {
        $column = $GLOBALS['paymentOpen'] ? 1 : 0;
    } elseif (str_contains($sql, 'FROM penawaran_jadwal_ulang')) {
        $column = 0;
    } elseif (str_contains($sql, 'SELECT id FROM pesanan')) {
        $row = $GLOBALS['lockExists'] ? ['id' => 17] : false;
    } elseif (str_contains($sql, 'UPDATE pesanan')) {
        $GLOBALS['updates']++;
        $affected = 1;
    } else {
        throw new RuntimeException('Query di luar cakupan upload');
    }
    return new class($row, $column, $affected) {
        public function __construct(private array|false $row, private int $column, private int $affected) {}
        public function fetch(): array|false { return $this->row; }
        public function fetchColumn(): int { return $this->column; }
        public function rowCount(): int { return $this->affected; }
    };
}

$helper = file_get_contents(__DIR__ . '/../../app/proof-storage.php');
$helper = substr($helper, 0, strpos($helper, '/** Menyimpan bukti pembayaran'));
// File fixture bukan upload HTTP; semua pemeriksaan ukuran/MIME tetap memakai helper asli.
$helper = str_replace('bool $fromUpload = true', 'bool $fromUpload = false', $helper);
eval('?>' . $helper);
$source = file_get_contents(__DIR__ . '/../../public/pelanggan/api/orders.php');
$source = preg_replace('/^<\?php\s*/', '', $source);
$source = preg_replace('/^require(?:_once)? __DIR__ .*;\R/m', '', $source);
$guards = substr($source, 0, strpos($source, '// Fitur reschedule'));
$postStart = strpos($source, "if (\$_SERVER['REQUEST_METHOD'] === 'POST') {");
$postPrefix = substr($source, $postStart, strpos($source, "    if ((\$request['action'] ?? '') === 'confirm_received')", $postStart) - $postStart);
$uploadStart = strpos($source, "    if ((\$_POST['action'] ?? '') === 'upload_proof') {");
$upload = substr($source, $uploadStart, strpos($source, "    \$name = trim(\$request['nama_pemesan']", $uploadStart) - $uploadStart);
$fixture = tempnam(sys_get_temp_dir(), 'senoesa-proof-');
$textFixture = tempnam(sys_get_temp_dir(), 'senoesa-proof-text-');
try {
    file_put_contents($fixture, base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6K9sAAAAASUVORK5CYII='));
    file_put_contents($textFixture, 'bukan gambar');
    $cases = [
        ['oversize', 422, ['size' => 2 * 1024 * 1024 + 1]],
        ['php_limit', 422, ['error' => UPLOAD_ERR_INI_SIZE, 'size' => 0, 'tmp_name' => '']],
        ['form_limit', 422, ['error' => UPLOAD_ERR_FORM_SIZE, 'size' => 0, 'tmp_name' => '']],
        ['mime', 422, ['tmp_name' => $textFixture]],
        ['partial', 422, ['error' => UPLOAD_ERR_PARTIAL]],
        ['valid', 200, []],
        ['boundary', 200, ['size' => 2 * 1024 * 1024]],
        ['wrong_owner', 404, []],
        ['closed_status', 409, []],
        ['expired', 409, []],
        ['lock_conflict', 409, []],
        ['discarded_post', 413, []],
        ['csrf', 419, []],
        ['wrong_role', 403, []],
        ['anonymous', 401, []],
    ];
    foreach ($cases as [$name, $status, $fileOverrides]) {
        $GLOBALS['testCustomer'] = ['id' => $name === 'wrong_owner' ? 12 : 11, 'role' => 'pelanggan'];
        if ($name === 'wrong_role') $GLOBALS['testCustomer']['role'] = 'admin';
        if ($name === 'anonymous') $GLOBALS['testCustomer'] = null;
        $GLOBALS['testOrder'] = ['id' => 17, 'status' => $name === 'closed_status' ? 'diproses' : 'menunggu_pembayaran', 'bukti_bayar' => null, 'created_at' => '2030-12-15 12:00:00+07'];
        $GLOBALS['validCsrf'] = $name !== 'csrf';
        $GLOBALS['paymentOpen'] = $name !== 'expired';
        $GLOBALS['lockExists'] = $name !== 'lock_conflict';
        foreach (['queries', 'stores', 'updates', 'deletes', 'bodyReads'] as $counter) $GLOBALS[$counter] = 0;
        $GLOBALS['testDb'] = new class {
            private bool $active = false;
            public function beginTransaction(): void { $this->active = true; }
            public function commit(): void { $this->active = false; }
            public function rollBack(): void { $this->active = false; }
            public function inTransaction(): bool { return $this->active; }
        };
        $_SERVER = ['REQUEST_METHOD' => 'POST', 'CONTENT_TYPE' => 'multipart/form-data; boundary=fixture', 'CONTENT_LENGTH' => 1024];
        $_POST = ['action' => 'upload_proof', 'id' => 17, 'nama_pembayar' => 'Dewi'];
        $_FILES = ['proof' => array_replace(['error' => UPLOAD_ERR_OK, 'size' => 100, 'tmp_name' => $fixture], $fileOverrides)];
        if ($name === 'discarded_post') {
            $_POST = $_FILES = [];
            $_SERVER['CONTENT_LENGTH'] = 9 * 1024 * 1024;
        }
        try {
            eval($guards . $postPrefix . $upload . '}');
            throw new RuntimeException('Endpoint tidak menghasilkan respons');
        } catch (ProofValidationResponse $response) {
            if ($response->status !== $status) throw new RuntimeException($name . ': status ' . $response->status . ' bukan ' . $status);
            if (in_array($name, ['oversize', 'php_limit', 'form_limit', 'discarded_post'], true)
                && !str_contains($response->data['error'] ?? '', '2 MB')) {
                throw new RuntimeException($name . ': pesan ukuran tidak jelas');
            }
            $stored = in_array($name, ['valid', 'boundary', 'lock_conflict'], true) ? 1 : 0;
            if ($GLOBALS['stores'] !== $stored || $GLOBALS['updates'] !== ($status === 200 ? 1 : 0)) {
                throw new RuntimeException($name . ': penyimpanan/mutasi tidak sesuai');
            }
            if ($name === 'lock_conflict' && $GLOBALS['deletes'] !== 1) throw new RuntimeException('File baru saat konflik tidak dibersihkan');
            if (in_array($name, ['discarded_post', 'csrf', 'wrong_role', 'anonymous'], true) && $GLOBALS['queries'] !== 0) {
                throw new RuntimeException($name . ': mencapai query');
            }
        }
    }
    echo 'PASS: ' . count($cases) . ' kasus validasi bukti, batas PHP, kepemilikan, CSRF, dan konflik status' . PHP_EOL;
} finally {
    unlink($fixture);
    unlink($textFixture);
}
