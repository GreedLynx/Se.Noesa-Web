<?php
require __DIR__ . '/owner/partials/layout.php';
if (me()) {
    $u = me();
    header('Location: ' . (['admin' => 'admin/dashboard.php', 'pelanggan' => 'pelanggan/index.php', 'owner' => 'owner/dashboard.php'][$u['role']] ?? 'login.php'));
    exit;
}
head('Login', 'login', true);
?>
<section class="hero">
    <div class="drift"></div>
    <img class="auth-logo" src="assets/img/logo-icon.png" alt="se.noesa" width="48" height="160">
    <div class="hello rise">
        <h2>Hello!</h2>
        <p>Welcome to se.noesa</p>
    </div>
</section>
<section class="sheet">
    <h2 class="title rise">Login</h2>
    <form id="f" class="rise" method="post" data-api="api/auth.php?a=login" autocomplete="on">
        <label class="field">
            <svg viewBox="0 0 24 24">
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
            </svg>
            <input name="identity" placeholder="Email atau Username" required>
        </label>

        <label class="field" style="margin-bottom: 8px;">
            <svg viewBox="0 0 24 24">
                <rect x="5" y="10" width="14" height="10" rx="2" />
                <path d="M8 10V7a4 4 0 0 1 8 0v3" />
            </svg>
            <input name="password" type="password" placeholder="Password" required>
            <button type="button" class="eye" aria-label="Tampilkan password"><span class="ui-icon icon-mata-tutup" aria-hidden="true"></span></button>
        </label>
        <p class="err" id="err"></p>
        <button class="btn-main">Login</button>
    </form>
    <p class="alt rise"><a href="forgot-password.php">Lupa password?</a></p>
    <p class="alt rise">Belum punya akun? <a href="register.php">Register</a></p>
</section>
<?php foot();
