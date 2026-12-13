const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'senoesa-router-'));
try {
    fs.mkdirSync(path.join(fixture, 'public', 'pelanggan'), { recursive: true });
    fs.mkdirSync(path.join(fixture, 'public', 'empty'));
    fs.copyFileSync('index.php', path.join(fixture, 'index.php'));
    fs.writeFileSync(path.join(fixture, 'public', 'index.php'), '<?php echo "HOME";');
    fs.writeFileSync(path.join(fixture, 'public', 'login.php'), '<?php echo "LOGIN";');
    fs.writeFileSync(path.join(fixture, 'public', 'pelanggan', 'index.php'), '<?php echo "CATALOG";');
    fs.writeFileSync(path.join(fixture, 'public', 'asset.css'), 'body {}');
    fs.writeFileSync(path.join(fixture, 'private.php'), '<?php echo "PRIVATE";');

    const cases = [
        ['/', 'HOME', 200],
        ['/?demo=1', 'HOME', 200],
        ['/pelanggan/', 'CATALOG', 200],
        ['/pelanggan', 'CATALOG', 200],
        ['/login', 'LOGIN', 200],
        ['/login/', 'LOGIN', 200],
        ['/login.php', 'LOGIN', 200],
        ['/asset.css', 'body {}', 200],
        ['/empty/', 'Halaman tidak ditemukan.', 404],
        ['/missing', 'Halaman tidak ditemukan.', 404],
        ['/%2e%2e/private.php', 'Halaman tidak ditemukan.', 404],
        ['/../private', 'Halaman tidak ditemukan.', 404],
    ];
    for (const [uri, body, status] of cases) {
        const result = spawnSync('php', ['-r',
            '$_SERVER["REQUEST_URI"] = $argv[1]; register_shutdown_function(function () { fwrite(STDERR, (string) (http_response_code() ?: 200)); }); require "index.php";',
            uri,
        ], { cwd: fixture, encoding: 'utf8' });
        assert.equal(result.status, 0, result.stderr);
        assert.equal(result.stdout, body, uri);
        assert.equal(result.stderr, String(status), uri);
    }
    console.log(`PASS: ${cases.length} kasus router root (fixture tanpa database/konfigurasi aplikasi)`);
} finally {
    fs.rmSync(fixture, { recursive: true, force: true });
}
