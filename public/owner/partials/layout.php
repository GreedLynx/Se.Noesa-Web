<?php
require_once __DIR__ . '/../../../app/bootstrap.php';

/** Menyiapkan kepala HTML dan aset yang sesuai untuk halaman Owner atau autentikasi. */
function head(string $title, string $page, bool $auth = false)
{
    if (!$auth) {
        require_owner(false);
    }
    $GLOBALS['owner_page'] = $page;
    $GLOBALS['owner_auth'] = $auth;
    $assetPrefix = $auth ? 'assets/' : '../assets/';
    $u = me();
    ?>
<!doctype html>
<html lang="id">

<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
    <meta name="csrf-token" content="<?= htmlspecialchars(csrf_token(), ENT_QUOTES, 'UTF-8') ?>">
    <title><?= htmlspecialchars($title) ?> · <?= $auth ? 'se.noesa' : 'se.noesa' ?></title>
    <link rel="icon" type="image/png" sizes="16x16 32x32" href="<?= $auth ? 'assets/img/logo-icon.png' : '../assets/img/logo-icon.png' ?>">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Belleza&family=Outfit:wght@400;500;600;700&display=swap">
    <link rel="stylesheet" href="<?= $assetPrefix ?>css/app.css?v=<?= filemtime(__DIR__ . '/../../assets/css/app.css') ?>">
    <?php if (!$auth): ?>
    <link rel="stylesheet" href="assets/owner.css?v=<?= filemtime(__DIR__ . '/../assets/owner.css') ?>">
    <?php endif; ?>
    <link rel="stylesheet" href="<?= $assetPrefix ?>component/icons.css?v=<?= filemtime(__DIR__ . '/../../assets/component/icons.css') ?>">
    <link rel="stylesheet" href="<?= $assetPrefix ?>css/date-picker.css?v=<?= filemtime(__DIR__ . '/../../assets/css/date-picker.css') ?>">
</head>

<body data-page="<?= htmlspecialchars($page, ENT_QUOTES, 'UTF-8') ?>" data-role="owner">
    <main class="app<?= $auth ? ' auth' : '' ?>">
<?php
}

/** Menggambar bilah judul Owner beserta tombol kembali bila diperlukan. */
function topbar(string $title, bool $back = false)
{
    $hari = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    $bulan = [1 => 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    $now = new DateTimeImmutable('now', new DateTimeZone('Asia/Jakarta'));
    $todayText = $hari[(int) $now->format('w')] . ', ' . $now->format('j') . ' ' . $bulan[(int) $now->format('n')] . ' ' . $now->format('Y');
    ?>
        <header class="top rise">
            <div class="row">
                <button class="owner-menu-toggle" type="button" aria-label="Buka menu" aria-expanded="false" aria-controls="owner-navigation">
                    <span class="ui-icon icon-menu-navigasi" aria-hidden="true"></span>
                </button>
                <?php if ($back): ?>
                    <a class="btn-ic" href="orders.php" aria-label="Kembali ke pesanan">
                        <span class="ui-icon icon-panah-kiri" aria-hidden="true"></span>
                    </a>
                <?php endif; ?>
                <div class="owner-top-copy">
                    <small>Se.Noesa / Owner</small>
                    <h1><?= htmlspecialchars($title, ENT_QUOTES, 'UTF-8') ?></h1>
                </div>
            </div>
            <div class="row">
                <span class="today-label" id="today-label"><?= htmlspecialchars($todayText, ENT_QUOTES, 'UTF-8') ?></span>
            </div>
        </header>
        <?php if (in_array($GLOBALS['owner_page'] ?? '', ['products', 'orders'], true)):
                $quotaDay = $_GET['tgl_kirim'] ?? $now->format('Y-m-d');
                if (!is_string($quotaDay)) {
                    $quotaDay = '';
                }
                ?>
            <section class="date-panel" aria-label="Filter tanggal kuota">
                <div>
                    <span class="date-eyebrow">RINGKASAN KUOTA</span>
                    <p class="date-panel-hint" id="quota-date-hint">Lihat kuota dan kapasitas pada tanggal pilihan.</p>
                </div>
                <div class="date-field">
                    <label for="quota-date">Tanggal kuota dapur dan produk</label>
                    <input class="form-control" id="quota-date" type="date" value="<?= htmlspecialchars($quotaDay, ENT_QUOTES, 'UTF-8') ?>"
                        aria-describedby="quota-date-hint" data-date-picker>
                </div>
            </section>
            <section class="owner-quota-summary rise" id="quota-summary" aria-labelledby="owner-quota-title">
                <div class="owner-quota-summary-heading">
                    <div>
                        <span class="date-eyebrow">KAPASITAS DAPUR</span>
                        <h2 id="owner-quota-title">Ringkasan kuota</h2>
                    </div>
                    <span class="owner-quota-date" id="owner-quota-date">Memuat tanggal...</span>
                </div>
                <div class="owner-quota-metrics" role="status" aria-live="polite">
                    <div class="owner-quota-metric">
                        <span>Kapasitas dapur</span>
                        <strong id="owner-quota-capacity">—</strong>
                        <small>porsi</small>
                    </div>
                    <div class="owner-quota-metric">
                        <span>Terpakai</span>
                        <strong id="owner-quota-used">—</strong>
                        <small>porsi</small>
                    </div>
                    <div class="owner-quota-metric owner-quota-metric--remaining">
                        <span>Sisa kapasitas</span>
                        <strong id="owner-quota-remaining">—</strong>
                        <small>porsi</small>
                    </div>
                </div>
            </section>
        <?php endif; ?>
<?php
}

/** Menggambar navigasi Owner dan menandai halaman yang sedang aktif. */
function nav(string $on)
{
    $u = me();
    $i = [
        'dashboard' => ['Dashboard', 'dashboard', 'dashboard.php'],
        'orders' => ['Pesanan', 'pesanan', 'orders.php'],
        'products' => ['Produk', 'produk', 'products.php'],
        'payments' => ['Metode Pembayaran', 'pembayaran', 'payments.php']
    ];
    ?>
        <nav class="nav" id="owner-navigation" aria-label="Navigasi owner">
            <a class="owner-brand" href="dashboard.php">
                <span class="owner-brand-mark"><img src="../assets/img/logo-icon.png" alt=""></span>
                <span>se.noesa<small>OWNER PANEL</small></span>
            </a>
            <span class="pill" id="pill"></span>
            <?php foreach ($i as $k => [$l, $icon, $href]): ?>
                <a href="<?= htmlspecialchars($href, ENT_QUOTES, 'UTF-8') ?>" class="<?= $on === $k ? 'on' : '' ?>">
                    <span class="ui-icon icon-<?= $icon ?>" aria-hidden="true"></span>
                    <span><?= $l ?></span>
                </a>
            <?php endforeach; ?>
            <div class="owner-sidebar-bottom">
                <div class="owner-profile">
                    <span class="avatar"><?= htmlspecialchars(strtoupper(substr($u['username'] ?? 'O', 0, 1)), ENT_QUOTES, 'UTF-8') ?></span>
                    <span><b><?= htmlspecialchars($u['username'] ?? 'Owner', ENT_QUOTES, 'UTF-8') ?></b><small>Owner</small></span>
                </div>
                <button class="owner-signout" type="button" data-logout>
                    <span class="ui-icon icon-keluar" aria-hidden="true"></span>
                    <span>Keluar</span>
                </button>
            </div>
        </nav>
        <button type="button" class="owner-sidebar-backdrop" aria-label="Tutup menu owner" tabindex="-1"></button>
<?php
}

/** Menutup layout Owner dan memuat skrip yang dipakai halaman. */
function foot()
{
    $assetPrefix = !empty($GLOBALS['owner_auth']) ? 'assets/' : '../assets/';
    ?>
    </main>

    <!-- DIALOG KONFIRMASI CUSTOM -->
    <dialog id="app-confirm-dialog" class="confirm-dialog">
        <div class="confirm-content">
            <div class="confirm-icon" id="confirm-icon"><span class="ui-icon icon-berhasil" aria-hidden="true"></span></div>
            <h2 id="confirm-title" style="text-align:center; font-size: 22px; margin: 15px 0 10px; color: var(--gd);">Konfirmasi</h2>
            <p class="muted" id="confirm-message" style="text-align:center; font-size: 13px; line-height: 1.5; margin-bottom: 25px;">Apakah Anda yakin?</p>
        </div>
        <div class="dialog-actions" style="justify-content:center; display: flex; gap: 10px; width: 100%;">
            <button type="button" class="btn-main" data-close-confirm style="flex: 1; background: #e2e8e1; color: var(--br);">Batal</button>
            <button type="button" class="btn-main" id="confirm-yes-btn" style="flex: 1;">Ya, Lanjutkan</button>
        </div>
    </dialog>

    <div class="toast" id="toast"></div>
    <script src="<?= $assetPrefix ?>js/app.js?v=<?= filemtime(__DIR__ . '/../../assets/js/app.js') ?>"></script>
    <script src="<?= $assetPrefix ?>js/date-picker.js?v=<?= filemtime(__DIR__ . '/../../assets/js/date-picker.js') ?>"></script>
</body>

</html>
<?php
}
