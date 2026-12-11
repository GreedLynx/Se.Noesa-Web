<?php
require __DIR__ . '/../../../app/bootstrap.php';
$user = me();
if (!$user || !in_array($user['role'] ?? '', ['admin', 'owner'], true)) {
    json(['error' => 'Unauthorized'], 401);
}
json(['error' => 'Notifikasi perubahan menu sudah dihapus. Gunakan halaman Notifikasi untuk riwayat pemberitahuan tanggal libur.'], 410);
