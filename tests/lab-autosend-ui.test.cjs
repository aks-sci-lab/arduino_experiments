// 저절로 보내기 (js/class-share.js opts.autoSend, 2026-12-28): 수업이면 플랑크 · 말루스 · 전자기 유도도
// 재거나 지울 때 저절로 선생님께 가고, 화면에 '✅ 선생님께 보냄' 한 줄이 보인다. 화면을 열기 전부터 있던 값은 저절로 보내지 않고 단추로.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { yes } = require('./kit-yes.cjs');
const pickVars = require('./vars-pick.cjs');
const { loadLabStore } = require('./fake-lab-store.cjs');
let chromium = null, devices = null; try { ({ chromium, devices } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }

const ROOT = path.join(__dirname, '..');
const ORIGIN = 'https://lab.test';
const SHOTS = process.env.AUTOSEND_SHOTS || '';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml' };
const opt = { skip: !chromium && 'playwright 없음', timeout: 120000 };

async function open(browser, app, page, o) {
    o = o || {};
    const ctx = await browser.newContext(o.device || { viewport: { width: 1366, height: 768 } });
    const net = { down: false };
    await ctx.route('**/*', async route => {
        const u = new URL(route.request().url());
        if (u.hostname === 'script.google.com') {
            const req = route.request();
            if (net.down) return route.abort();
            const body = req.method() === 'POST' ? await app.post(req.postData() || '{}') : await app.get(Object.fromEntries(u.searchParams));
            return route.fulfill({ contentType: 'application/json', body: JSON.stringify(body), headers: { 'access-control-allow-origin': '*' } });
        }
        if (/cdn\.jsdelivr|cdnjs/.test(u.hostname)) return route.fulfill({ contentType: 'application/javascript', body: '' });
        if (u.origin !== ORIGIN) return route.abort();
        const file = path.join(ROOT, decodeURIComponent(u.pathname));
        if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: '' });
        return route.fulfill({ contentType: TYPES[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
    });
    await ctx.addInitScript(seed => {
        window.LAB_STORE_FAKE_URL = 'https://script.google.com/macros/s/FAKE_LAB_STORE/exec';
        try {
            localStorage.setItem('lab-flow', 'report');
            if (seed && !localStorage.getItem(seed.key)) localStorage.setItem(seed.key, JSON.stringify(seed.value));
        } catch (e) { /* 무시 */ }
    }, o.seed || null);
    const p = await ctx.newPage(), errors = [];
    p.on('pageerror', e => errors.push(e.message));
    p.on('dialog', d => { errors.push('브라우저 기본 창: ' + d.message()); d.dismiss(); });
    await p.goto(ORIGIN + '/projects/' + page + (o.cls ? '?c=' + o.cls.classCode + '&s=' + o.cls.space : ''));
    if (o.cls) {
        await p.waitForSelector('#cs-cpick:not([hidden])');
        await p.selectOption('#cs-cjo', '1'); await p.selectOption('#cs-cnum', '1'); await p.click('#cs-cjoin');
        await p.waitForSelector('.cs-chip:visible, #cs-cjoined:visible');
        await pickVars(p);
    }
    await p.click('nav.steps [data-step="data"]');
    return { p, errors, net };
}
const newClass = async (app, exp) => { const c = await app.post({ action: 'createClass', ban: 2, nStudents: 4, groupSize: 2, exp, stage: 99 }); assert.equal(c.ok, true, c.error); return c; };
const sent = (p, k) => p.waitForFunction(x => Array.from(document.querySelectorAll('[data-cs-sent]')).some(e => !e.hidden && e.dataset.csSent === x && e.getClientRects().length), k, { timeout: 15000 });
const addIv = async (p, v, vr) => { await p.fill('#in-v', String(v)); await p.fill('#in-vr', String(vr)); await p.click('#btn-add-iv'); };

test('플랑크: 기록하면 저절로 보냄 · 바뀐 LED 만 · 지운 LED 는 비움 · 끊기면 알리고 다시 보내기', opt, async () => {
    const app = loadLabStore(), browser = await chromium.launch();
    try {
        const cls = await newClass(app, 'planck');
        const { p, errors, net } = await open(browser, app, 'planck-led.html', { cls });
        const rows = () => app.items('planck').filter(r => Number(r.nIV) + Number(r.nGlow) > 0);
        assert.equal(await p.locator('[data-cs-sent]:visible').count(), 0, '잰 것이 없으면 보이지 않음');
        await addIv(p, 1.8, 0.1); await addIv(p, 1.9, 0.6);
        await sent(p, 'ok');
        assert.equal(rows().length, 1); assert.equal(Number(rows()[0].nIV), 2);
        assert.match(await p.textContent('[data-cs-sent]'), /선생님께 보냄 · 측정 2점/);
        if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'planck.png') });

        // 다른 LED 를 재면 그 LED 만 보냄
        const first = rows()[0].sentAt, ids = await p.$$eval('#sel-led option', o => o.map(x => x.value));
        await p.selectOption('#sel-led', ids[1]); await addIv(p, 2.4, 0.3);
        await p.waitForTimeout(100); await sent(p, 'busy'); await sent(p, 'ok');
        assert.equal(rows().length, 2);
        assert.equal(rows().filter(r => r.sentAt === first).length, 1, '안 바뀐 LED 는 다시 보내지 않음');

        // 인터넷이 끊기면 알리고, 단추로 다시
        net.down = true; await addIv(p, 2.5, 0.8); await sent(p, 'no');
        assert.match(await p.locator('[data-cs-sent]:visible').first().textContent(), /아직 선생님께 못 보냄/);
        net.down = false; await p.locator('[data-cs-resend]:visible').first().click(); await sent(p, 'ok');
        assert.deepEqual(rows().map(r => Number(r.nIV)).sort(), [2, 2]);

        // 이미 보낸 LED 를 목록에서 지우면 선생님 화면에서도 빠짐
        await p.click('nav.steps [data-step="materials"]');
        await p.click('#led-body tr[data-id="' + ids[1] + '"] [data-del]'); await yes(p, /삭제할까/);
        await p.click('nav.steps [data-step="data"]'); await sent(p, 'ok');
        for (let i = 0; i < 60 && rows().length !== 1; i++) await p.waitForTimeout(100);
        assert.equal(rows().length, 1);
        assert.deepEqual(errors, []);
    } finally { await browser.close(); }
});

test('말루스(태블릿): 열기 전부터 있던 값은 단추로, 지우면 저절로 · 수업 없이 열면 없음', opt, async () => {
    const app = loadLabStore(), browser = await chromium.launch();
    const pts = [0, 30, 60, 90].map((theta, i) => ({ run: 1, theta, raw: 0.9 * Math.cos(theta * Math.PI / 180) ** 2 + 0.02, sd: 0.002, sat: 0, ch: 'r', gamma: 'srgb', t: 1000 + i }));
    const seed = { key: 'malus-law-v1', value: { points: pts, run: 1, ch: 'r', gamma: 'srgb' } };
    try {
        const cls = await newClass(app, 'malus');
        const { p, errors } = await open(browser, app, 'malus-law.html', { cls, seed, device: devices['Galaxy Tab S4 landscape'] });
        await sent(p, 'no');
        await p.waitForTimeout(1500);
        assert.equal(app.items('malus').length, 0, '열기 전부터 있던 값은 저절로 보내지 않음');
        await p.locator('[data-cs-resend]:visible').first().click(); await sent(p, 'ok');
        assert.equal(Number(app.items('malus')[0].n), 4);
        if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'malus.png') });
        await p.locator('button:has-text("삭제"):visible').first().click();
        await sent(p, 'busy'); await sent(p, 'ok');
        assert.equal(Number(app.items('malus')[0].n), 3);
        assert.deepEqual(errors, []);
        // 폭 375px · 768px 에서도 머리 한 줄이 옆으로 넘치지 않음 (보냄 · 아직 못 보냄 모두)
        for (const width of [375, 768]) {
            const n = await open(browser, app, 'malus-law.html', { cls, seed, device: { viewport: { width, height: 800 } } });
            const fits = () => n.p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth && [...document.querySelectorAll('.kit-head [data-cs-sent]')].every(e => e.getBoundingClientRect().right <= innerWidth));
            await sent(n.p, 'no'); assert.ok(await fits(), width + 'px 아직');
            if (SHOTS) await n.p.screenshot({ path: path.join(SHOTS, 'malus-' + width + '.png') });
            await n.p.locator('[data-cs-resend]:visible').first().click(); await sent(n.p, 'ok'); assert.ok(await fits(), width + 'px 보냄');
        }
        const solo = await open(browser, app, 'malus-law.html', { seed });
        assert.equal(await solo.p.locator('[data-cs-sent]:visible').count(), 0);
        assert.deepEqual(solo.errors, []);
    } finally { await browser.close(); }
});

test('전자기 유도: 저장하면 저절로 · 지우면 비우고 되돌리면 다시', opt, async () => {
    const app = loadLabStore(), browser = await chromium.launch();
    try {
        const cls = await newClass(app, 'eminduction');
        const { p, errors } = await open(browser, app, 'em-induction.html', { cls });
        const rows = () => app.items('eminduction').filter(r => Number(r.n) > 0);
        await p.click('#btnDemo'); await p.waitForTimeout(400); await p.click('#btnRec');
        await p.waitForFunction(() => !document.querySelector('#btnSave').disabled && /측정 시작/.test(document.getElementById('btnRec').textContent), null, { timeout: 15000 });
        await p.fill('#trialName', '15cm-1'); await p.click('#btnSave');
        assert.match(await p.textContent('#recInfo'), /저절로 보냄/);
        await sent(p, 'ok'); assert.equal(rows().length, 1);
        if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'em.png') });
        await p.click('nav.steps [data-step="result"]'); await p.locator('nav.subtabs button:has-text("측정 비교")').click();
        await p.locator('button:has-text("삭제"):visible').first().click();
        await sent(p, 'busy'); await sent(p, 'ok'); assert.equal(rows().length, 0);
        await p.click('.kit-notice button:has-text("되돌리기")');
        await sent(p, 'busy'); await sent(p, 'ok'); assert.equal(rows().length, 1);
        assert.deepEqual(errors, []);
    } finally { await browser.close(); }
});
