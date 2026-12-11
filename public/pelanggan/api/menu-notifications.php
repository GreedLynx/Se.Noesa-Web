<?php
require __DIR__ . '/../../../app/bootstrap.php';
require_role('pelanggan');
json(['error' => 'Alur notifikasi perubahan menu sudah dinonaktifkan. Lihat notifikasi jadwal libur.'], 410);
