<?php
// Uji cabang detail endpoint asli; query dimock tanpa konfigurasi atau database.
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

class RejectionDetailResponse extends RuntimeException
{
    public function __construct(public array $data, public int $status) {}
}

function json($data, int $code = 200): void
{
    throw new RejectionDetailResponse($data, $code);
}

function me(): ?array
{
    return $GLOBALS['testCustomer'];
}

function require_role(string $role): array
{
    if (!me() || me()['role'] !== $role) {
        json(['error' => 'Unauthorized'], 401);
    }
    return me();
}

function reschedule_table_available(): bool
{
    return false;
}

function q(string $sql, array $params = []): object
{
    $GLOBALS['detailQueries']++;
    $row = false;
    if (preg_match('/FROM pesanan\b/', $sql)) {
        if (!preg_match('/WHERE id = \? AND user_id = \?/', $sql)) {
            throw new RuntimeException('Batas kepemilikan query detail berubah');
        }
        foreach ($GLOBALS['testOrders'] as $candidate) {
            if ($candidate['id'] === $params[0] && $candidate['user_id'] === $params[1]) {
                $row = $candidate;
                // Seperti PostgreSQL, field yang tidak dipilih tidak dikirim ke konsumen.
                if (!preg_match('/\balasan_penolakan\b/', $sql)) {
                    unset($row['alasan_penolakan']);
                }
            }
        }
    } elseif (!str_contains($sql, 'FROM detail_pesanan') && !str_contains($sql, 'FROM pesanan_foto_kiriman')) {
        throw new RuntimeException('Query di luar cakupan detail');
    }
    return new class($row) {
        public function __construct(private array|false $row) {}
        public function fetch(): array|false { return $this->row; }
        public function fetchAll(int $mode = 0): array { return []; }
    };
}

$source = file_get_contents(__DIR__ . '/../../public/pelanggan/api/orders.php');
$source = preg_replace('/^<\?php\s*/', '', $source);
$source = preg_replace('/^require(?:_once)? __DIR__ .*;\R/m', '', $source);
$guards = substr($source, 0, strpos($source, '// Fitur reschedule'));
$start = strpos($source, "if (isset(\$_GET['id'])) {");
$detail = substr($source, $start, strpos($source, "\$status = \$_GET['status']", $start) - $start);
$GLOBALS['testOrders'] = [
    ['id' => 17, 'user_id' => 11, 'status' => 'ditolak', 'sumber' => 'online',
        'alasan_penolakan' => 'Nominal pembayaran tidak sesuai.', 'payment_expires_at' => null,
        'cancel_before' => null, 'foto_kiriman' => null],
    ['id' => 18, 'user_id' => 11, 'status' => 'menunggu_pembayaran', 'sumber' => 'online',
        'alasan_penolakan' => null, 'payment_expires_at' => null, 'cancel_before' => null, 'foto_kiriman' => null],
];
$cases = [
    [['id' => 11, 'role' => 'pelanggan'], 17, 200, 'Nominal pembayaran tidak sesuai.'],
    [['id' => 11, 'role' => 'pelanggan'], 18, 200, null],
    [['id' => 12, 'role' => 'pelanggan'], 17, 404, null],
    [['id' => 11, 'role' => 'pelanggan'], 99, 404, null],
    [['id' => 11, 'role' => 'admin'], 17, 403, null],
    [null, 17, 401, null],
];
foreach ($cases as [$customer, $id, $status, $reason]) {
    $GLOBALS['testCustomer'] = $customer;
    $GLOBALS['detailQueries'] = 0;
    $_GET = ['id' => $id];
    try {
        eval($guards . $detail);
        throw new RuntimeException('Endpoint tidak menghasilkan respons');
    } catch (RejectionDetailResponse $response) {
        if ($response->status !== $status) {
            throw new RuntimeException('Status detail tidak sesuai');
        }
        if ($status === 200 && (!array_key_exists('alasan_penolakan', $response->data)
            || $response->data['alasan_penolakan'] !== $reason)) {
            throw new RuntimeException('Alasan penolakan detail tidak sesuai');
        }
        if ($status !== 200 && array_key_exists('alasan_penolakan', $response->data)) {
            throw new RuntimeException('Alasan penolakan bocor ke akses yang ditolak');
        }
        if (in_array($status, [401, 403], true) && $GLOBALS['detailQueries'] !== 0) {
            throw new RuntimeException('Akses tanpa role pelanggan mencapai query detail');
        }
    }
}
echo 'PASS: 6 kasus alasan penolakan detail, kepemilikan, dan role pelanggan' . PHP_EOL;
