const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

// Fixture memakai nama lain agar pengujian tidak membaca atau membuat .env.
const source = fs.readFileSync('config/config.php', 'utf8').replaceAll("'/.env'", "'/config-fixture.ini'");
const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'senoesa-config-'));
try {
    const cases = [
        { name: 'parent', parent: true, root: false, expected: 'PARENT' },
        { name: 'root', parent: false, root: true, expected: 'ROOT' },
        { name: 'both', parent: true, root: true, expected: 'PARENT' },
        { name: 'missing', parent: false, root: false, expected: 'File .env tidak ditemukan!' },
    ];
    for (const test of cases) {
        const parent = path.join(fixture, test.name);
        const project = path.join(parent, 'project');
        const configDir = path.join(project, 'config');
        fs.mkdirSync(configDir, { recursive: true });
        fs.writeFileSync(path.join(configDir, 'config.php'), source);
        if (test.parent) fs.writeFileSync(path.join(parent, 'config-fixture.ini'), 'DB_HOST=PARENT');
        if (test.root) fs.writeFileSync(path.join(project, 'config-fixture.ini'), 'DB_HOST=ROOT');
        const result = spawnSync('php', ['-r', '$config = require "config/config.php"; echo $config["db"]["host"];'], {
            cwd: project,
            encoding: 'utf8',
        });
        assert.equal(result.status, 0, result.stderr);
        assert.equal(result.stderr, '', test.name);
        assert.equal(result.stdout, test.expected, test.name);
    }
    console.log('PASS: path konfigurasi parent, root, keduanya, dan tidak tersedia');
} finally {
    fs.rmSync(fixture, { recursive: true, force: true });
}
