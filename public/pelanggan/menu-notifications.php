<?php
require_once __DIR__ . '/../../app/bootstrap.php';
require_role('pelanggan', false);
header('Location: notifikasi.php', true, 302);
exit;
