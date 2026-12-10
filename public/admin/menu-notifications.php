<?php
require_once __DIR__ . '/../../app/bootstrap.php';
require_role('admin', false);
header('Location: notifications.php', true, 302);
exit;
