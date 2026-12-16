<?php
// POST ?a=login|register  GET ?a=logout
require __DIR__ . '/../../app/bootstrap.php';

$action = $_GET['a'] ?? '';
$request = body();

if ($action === 'logout') {
    // Hapus data sesi dan cookie browser agar ID sesi lama tidak lagi mempertahankan login.
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'], $params['secure'], $params['httponly']);
    }
    session_destroy();
    json(['ok' => true]);
}

if ($action === 'login') {
    // Login adalah permintaan mutasi (membuat sesi baru) dan wajib CSRF (D1).
    csrf_require();
    $identity = trim($request['identity'] ?? '');
    // SELECT mencari akun melalui email atau username dengan parameter terikat.
    // QUERY: Membaca/memeriksa data users (SELECT).
    $user = q(
        "SELECT *
            FROM users
            WHERE (email = :email OR username = :username) AND role IN ('owner', 'admin', 'pelanggan')",
        [':email' => $identity, ':username' => $identity]
    )->fetch();
    if (!$user || !password_verify($request['password'] ?? '', $user['password_hash'])) {
        json(['error' => 'Email/username atau password salah'], 401);
    }
    // Ganti ID sesi setelah autentikasi untuk mencegah pemakaian ulang ID sesi sebelum login.
    session_regenerate_id(true);
    $_SESSION['user'] = ['id' => $user['id'], 'username' => $user['username'], 'role' => $user['role']];
    $redirect = ['owner' => 'owner/dashboard.php', 'admin' => 'admin/dashboard.php', 'pelanggan' => 'pelanggan/index.php'][$user['role']] ?? 'login.php';
    json(['ok' => true, 'redirect' => $redirect]);
}

if ($action === 'register') {
    csrf_require();
    foreach (['username', 'email', 'password', 'phone'] as $field) {
        if (empty($request[$field])) {
            json(['error' => "Kolom $field wajib diisi"], 422);
        }
    }
    if (!filter_var($request['email'], FILTER_VALIDATE_EMAIL)) {
        json(['error' => 'Format email tidak valid'], 422);
    }
    $phone = is_string($request['phone']) ? trim($request['phone']) : '';
    // Simpan nomor tanpa pemisah; pola berikut menolak panjang tidak valid dan digit sama berulang.
    $phoneDigits = str_replace([' ', '(', ')', '.', '-'], '', $phone);
    if (!preg_match('/^\+?[0-9]{8,15}$/D', $phoneDigits)
        || preg_match('/^([0-9])\1+$/D', ltrim($phoneDigits, '+'))) {
        json(['error' => 'Nomor telepon harus berisi 8-15 digit dan bukan angka yang sama berulang.'], 422);
    }
    if (strlen($request['password']) < 6) {
        json(['error' => 'Password minimal 6 karakter'], 422);
    }
    if ($request['password'] !== ($request['confirm'] ?? '')) {
        json(['error' => 'Konfirmasi password tidak cocok'], 422);
    }
    try {
        // INSERT mendaftarkan akun baru dengan peran pelanggan.
        // QUERY: Menambahkan data users (INSERT INTO).
        q(
            "INSERT INTO users (username, email, password_hash, phone, role)
                VALUES (?, ?, ?, ?, 'pelanggan')",
            [$request['username'], $request['email'], password_hash($request['password'], PASSWORD_DEFAULT), $phoneDigits]
        );
    } catch (PDOException $e) {
        json(['error' => 'Username atau email sudah dipakai'], 409);
    }
    json(['ok' => true, 'redirect' => 'login.php']);
}
json(['error' => 'Not found'], 404);
