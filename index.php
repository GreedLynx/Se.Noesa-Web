<?php
declare(strict_types=1);

// Preserve root-relative URLs used throughout the app when the hosting
// provider cannot point its document root directly at /public.
$requestPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
$requestPath = is_string($requestPath) ? rawurldecode($requestPath) : '/';

$publicDir = realpath(__DIR__ . '/public');
$publicPath = __DIR__ . '/public' . $requestPath;
// Folder memakai index.php, sedangkan URL tanpa ekstensi dicoba sebagai halaman PHP.
if (is_dir($publicPath)) {
    $publicPath = rtrim($publicPath, '/\\') . '/index.php';
} elseif (!is_file($publicPath) && pathinfo($publicPath, PATHINFO_EXTENSION) === '') {
    $publicPath = rtrim($publicPath, '/\\') . '.php';
}
$publicPath = realpath($publicPath);

// Periksa hasil resolusi agar URL dengan traversal atau symlink tidak keluar dari public.
if ($publicDir !== false && $publicPath !== false
    && str_starts_with($publicPath, $publicDir . DIRECTORY_SEPARATOR)
    && is_file($publicPath)) {
    if (strtolower(pathinfo($publicPath, PATHINFO_EXTENSION)) === 'php') {
        require $publicPath;
        exit;
    }

    $mime = function_exists('mime_content_type') ? mime_content_type($publicPath) : false;
    if (is_string($mime)) {
        header('Content-Type: ' . $mime);
    }
    header('Content-Length: ' . (string) filesize($publicPath));
    readfile($publicPath);
    exit;
}

http_response_code(404);
echo 'Halaman tidak ditemukan.';
