<?php
require_once __DIR__ . '/../../app/bootstrap.php';
require_owner(false);
header('Location: dashboard.php', true, 302);
exit;
