<?php
// Uji validasi endpoint asli tanpa konfigurasi, database, atau pembuatan akun.
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

class RegistrationPhoneResponse extends RuntimeException
{
    public function __construct(public array $data, public int $status) {}
}

function body(): array
{
    return $GLOBALS['registrationPayload'];
}

function csrf_require(): void {}

function json($data, int $code = 200): void
{
    throw new RegistrationPhoneResponse($data, $code);
}

function q(string $sql, array $params = []): void
{
    if (!str_contains($sql, 'INSERT INTO users')) {
        throw new RuntimeException('Query di luar cakupan pengujian');
    }
    if (strlen($params[3]) > 20) {
        throw new RuntimeException('Nomor melebihi batas kolom users.phone');
    }
    $GLOBALS['registrationInserts'][] = $params;
}

$source = file_get_contents(__DIR__ . '/../../public/api/auth.php');
$source = preg_replace('/^require __DIR__ .*;\R/m', '', $source);
$_GET = ['a' => 'register'];
$cases = [
    ['000000000000', false],
    ['0000-0000-0000', false],
    ['+0000000000', false],
    ['1111111111', false],
    ['0812ABC56789', false],
    ['0812/3456789', false],
    ['08+123456789', false],
    ['0812345', false],
    ['0812345678901234', false],
    ['   ', false],
    [['081234567890'], false],
    [81234567890, false],
    ['081234567890', true],
    ['+6281234567890', true],
    ['62 812-3456-7890', true],
    [' (021) 555-1234 ', true],
    ['02123456', true],
    ['+123456789012345', true],
    ['+1 (234) 567-890-12345', true],
];
foreach ($cases as [$phone, $valid]) {
    $GLOBALS['registrationPayload'] = [
        'username' => 'uji', 'email' => 'uji@example.test',
        'password' => 'rahasia123', 'confirm' => 'rahasia123', 'phone' => $phone,
    ];
    $GLOBALS['registrationInserts'] = [];
    try {
        eval('?>' . $source);
        throw new RuntimeException('Endpoint tidak mengembalikan respons');
    } catch (RegistrationPhoneResponse $response) {
        if ($response->status !== ($valid ? 200 : 422)
            || count($GLOBALS['registrationInserts']) !== ($valid ? 1 : 0)) {
            throw new RuntimeException('Validasi nomor gagal: ' . json_encode($phone));
        }
        if ($valid && $GLOBALS['registrationInserts'][0][3] !== str_replace([' ', '(', ')', '.', '-'], '', trim($phone))) {
            throw new RuntimeException('Nomor tersimpan tidak sesuai');
        }
    }
}
echo 'PASS: ' . count($cases) . ' kasus nomor pendaftaran; nomor tidak valid tidak mencapai INSERT' . PHP_EOL;
