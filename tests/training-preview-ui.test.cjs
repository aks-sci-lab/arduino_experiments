// 2027-01-02 사용자 카드 '1교시 미리 보기 + 보내 보기': 부탁 글 예시 페이지 · 수업 조건 칸 · ✏️ 보내고 고치기 팝업
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
let chromium = null, devices = null; try { ({ chromium, devices } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const ROOT = path.join(__dirname, '..'), ORIGIN = 'https://lab.test';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
async function open(browser, opt, url) {
    const c = await browser.newContext(opt), errors = [];
    await c.route('**/*', r => {
        const u = new URL(r.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname));
        if (u.origin !== ORIGIN) return r.fulfill({ contentType: 'application/javascript', body: '' });
        if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
        return r.fulfill({ contentType: TYPES[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
    });
    const p = await c.newPage(); p.on('pageerror', e => errors.push(e.message));
    await p.goto(ORIGIN + url); return { p, errors };
}

test('부탁 글 예시 페이지: 한 화면 · 만들어진 화면을 눌러 보면 계산과 경고가 부탁 글대로', { skip: !chromium && 'playwright 없음' }, async () => {
    const b = await chromium.launch();
    try {
        for (const [n, o, one] of [['노트북', { viewport: { width: 1366, height: 768 } }, true], ['전자칠판', { viewport: { width: 1920, height: 1080 } }, true], ['폰', devices['iPhone 13'], false]]) {
            const { p, errors } = await open(b, o, '/projects/prompt-example.html');
            const m = await p.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight]);
            assert.ok(m[0] <= 0, n + ' 가로'); if (one) assert.ok(m[1] <= 0, n + ' 세로 ' + m[1]);
            const f = p.frameLocator('iframe'), num = f.locator('input');
            await num.nth(0).fill('0.8'); for (const [i, v] of ['1.20', '1.25', '2.10'].entries()) await num.nth(i + 1).fill(v);
            assert.match(await f.locator('main').textContent(), /0\.9초 \(0\.3초 넘음\)[\s\S]*1\.52[\s\S]*0\.53/, n);
            await f.locator('button', { hasText: '제외' }).nth(2).click();
            const t = await f.locator('main').textContent();
            assert.match(t, /0\.65/, n + ': 1.20 · 1.25 의 평균 시간으로 0.8 ÷ 1.225 = 0.65'); assert.doesNotMatch(t, /0\.3초 넘음/, n);
            assert.deepEqual(errors, []);
        }
    } finally { await b.close(); }
});

test('부탁 글: 수업 조건은 비워도 되고 쓰면 부탁 글에 들어감 · ✏️ 보내고 고치기 문장을 누르면 복사', { skip: !chromium && 'playwright 없음' }, async () => {
    const b = await chromium.launch();
    try {
        const { p, errors } = await open(b, { viewport: { width: 1366, height: 768 }, permissions: ['clipboard-read', 'clipboard-write'] }, '/projects/training.html');
        await p.click('nav.steps button[data-step="wrap"]'); await p.click('#tr-take button[data-tab="seed"]');
        const text = async () => { await p.click('#tr-make'); const t = await p.locator('.kit-popup, #tr-pop').last().innerText(); await p.click('#tr-pop-close'); return t; };
        assert.doesNotMatch(await text(), /\[수업 조건\]/);
        await p.fill('#tr-cond', '고1, 염산은 보안경 쓰고 사용');
        assert.match(await text(), /\[수업 조건\]\s+고1, 염산은 보안경 쓰고 사용\s+\[꼭 지킬 것\]/);
        await p.click('#tr-fix');
        assert.equal(await p.getAttribute('a[href="https://claude.ai/new"]', 'rel'), 'noopener');
        assert.ok(await p.locator('.tr-fixline').count() >= 3);
        for (const h of await p.$$eval('.tr-fixline', l => l.map(e => e.getBoundingClientRect().height))) assert.ok(h >= 44);
        await p.locator('.tr-fixline').first().click();
        await p.waitForFunction(() => /복사함/.test(document.getElementById('tr-fix-msg').textContent));
        assert.match(await p.evaluate(() => navigator.clipboard.readText()), /한 칸에 ___ 를 잘못 넣었더니/);
        assert.deepEqual(errors, []);
    } finally { await b.close(); }
});
