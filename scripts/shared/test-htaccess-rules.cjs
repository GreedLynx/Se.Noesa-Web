#!/usr/bin/env node
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '../..');
const rootHtaccess = fs.readFileSync(path.join(repoRoot, '.htaccess'), 'utf8');
const publicHtaccess = fs.readFileSync(path.join(repoRoot, 'public/.htaccess'), 'utf8');
const adminJs = fs.readFileSync(path.join(repoRoot, 'public/admin/assets/admin.js'), 'utf8');

function extractRuleBlock(content, marker) {
    const lines = content.split(/\r?\n/);
    const idx = lines.findIndex((line) => line.includes(marker));
    assert.notEqual(idx, -1, `Marker tidak ditemukan: ${marker}`);

    const conds = [];
    let rule = null;
    for (let i = idx + 1; i < lines.length; i++) {
        const trimmed = lines[i].trim();
        if (!trimmed || trimmed.startsWith('#')) {
            continue;
        }
        if (trimmed.startsWith('RewriteCond ')) {
            conds.push(trimmed);
            continue;
        }
        if (trimmed.startsWith('RewriteRule ')) {
            rule = trimmed;
            break;
        }
        break;
    }
    assert.ok(rule, `RewriteRule tidak ditemukan setelah: ${marker}`);
    return { conds, rule };
}

function parseCondition(condLine) {
    const m = condLine.match(/^RewriteCond\s+%\{([A-Z_]+)\}\s+(!?)(\S+)(?:\s+\[([^\]]+)\])?$/);
    assert.ok(m, `Format RewriteCond tidak dikenali: ${condLine}`);
    const [, variable, negate, pattern, flags = ''] = m;
    const regexFlags = flags.split(',').includes('NC') ? 'i' : '';
    return {
        variable,
        negate: negate === '!',
        regex: new RegExp(pattern, regexFlags),
    };
}

function parseRule(ruleLine) {
    const m = ruleLine.match(/^RewriteRule\s+(\S+)\s+(\S+)\s+\[([^\]]+)\]$/);
    assert.ok(m, `Format RewriteRule tidak dikenali: ${ruleLine}`);
    const [, pattern, target, flags = ''] = m;
    const flagList = flags.split(',');
    const regexFlags = flagList.includes('NC') ? 'i' : '';
    return {
        regex: new RegExp(pattern, regexFlags),
        target,
        flags: flagList,
    };
}

function matchesCleanRedirect(block, { method, urlPath, relPath }) {
    const conds = block.conds.map(parseCondition);
    const rule = parseRule(block.rule);
    const theRequest = `${method} ${urlPath} HTTP/1.1`;

    if (!rule.regex.test(relPath)) {
        return false;
    }

    for (const cond of conds) {
        let value = '';
        if (cond.variable === 'REQUEST_METHOD') {
            value = method;
        } else if (cond.variable === 'THE_REQUEST') {
            value = theRequest;
        } else if (cond.variable === 'REQUEST_URI') {
            value = urlPath.split('?')[0];
        } else {
            assert.fail(`Variabel RewriteCond belum didukung uji: ${cond.variable}`);
        }
        const matched = cond.regex.test(value);
        if (cond.negate ? matched : !matched) {
            return false;
        }
    }
    return true;
}

const rootBlock = extractRuleBlock(rootHtaccess, '# Redirect page requests to clean URLs.');
const publicBlock = extractRuleBlock(publicHtaccess, '# Redirect browser requests for admin pages');

const noRedirectCases = [
    { method: 'GET', urlPath: '/admin/api/proof.php?order=156', relPath: 'admin/api/proof.php' },
    { method: 'POST', urlPath: '/admin/api/orders.php', relPath: 'admin/api/orders.php' },
    { method: 'POST', urlPath: '/admin/api/products.php', relPath: 'admin/api/products.php' },
    { method: 'GET', urlPath: '/admin/api/orders.php?status=menunggu_validasi', relPath: 'admin/api/orders.php' },
    { method: 'POST', urlPath: '/pelanggan/api/orders.php', relPath: 'pelanggan/api/orders.php' },
    { method: 'GET', urlPath: '/owner/api/orders.php', relPath: 'owner/api/orders.php' },
    { method: 'POST', urlPath: '/api/auth.php', relPath: 'api/auth.php' },
    { method: 'POST', urlPath: '/admin/orders.php', relPath: 'admin/orders.php' },
    { method: 'GET', urlPath: '/admin/orders', relPath: 'admin/orders' },
    { method: 'GET', urlPath: '/admin/order-detail?id=156', relPath: 'admin/order-detail' },
];

for (const c of noRedirectCases) {
    assert.equal(
        matchesCleanRedirect(rootBlock, c),
        false,
        `Root .htaccess tidak boleh redirect 302 untuk ${c.method} ${c.urlPath}`,
    );
    assert.equal(
        matchesCleanRedirect(publicBlock, c),
        false,
        `public/.htaccess tidak boleh redirect 302 untuk ${c.method} ${c.urlPath}`,
    );
}

const adminPageRedirectCases = [
    { method: 'GET', urlPath: '/admin/orders.php', relPath: 'admin/orders.php' },
    { method: 'GET', urlPath: '/admin/order-detail.php?id=156', relPath: 'admin/order-detail.php' },
    { method: 'HEAD', urlPath: '/admin/index.php', relPath: 'admin/index.php' },
];

for (const c of adminPageRedirectCases) {
    assert.equal(
        matchesCleanRedirect(publicBlock, c),
        true,
        `public/.htaccess harus redirect 302 clean URL untuk ${c.method} ${c.urlPath}`,
    );
}

assert.match(
    adminJs,
    /if\s*\(method\s*!==\s*"GET"\s*&&\s*response\.redirected\)/,
    'admin.js harus menolak respons redirect pada request non-GET',
);

console.log('PASS: Aturan .htaccess tidak me-redirect API Admin (GET/POST) dan admin.js menolak redirect mutasi');
