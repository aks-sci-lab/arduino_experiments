// 이상기체 — 수업이면 기록할 때마다 선생님께 저절로 보내기 · 6. 결과 '🔎 우리 조 점검' (2026-12-09 가상 수업 뒤, 선생님이 고른 '상 2개')
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const G = require('../js/ideal-gas-math.js');
const { loadLabStore } = require('./fake-lab-store.cjs');
const pickVars = require('./vars-pick.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }

const ROOT = path.join(__dirname, '..');
const ORIGIN = 'https://lab.test';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml' };

const boyle = (rows, dead) => G.boyleAnalysis(rows, { dead: dead || 0 });
const good = [60, 50, 40, 32, 26, 22].map(v => ({ v, p: +(3000 / v).toFixed(2), t: 20 }));

test('우리 조 점검: 고른 자료면 아무것도 없음', () => {
    assert.deepEqual(G.groupCheck(boyle(good), null), []);
});
test('우리 조 점검: 튀는 점 · 식은 채 기록 · 공기 샘', () => {
    const odd = good.map((q, i) => i === 3 ? Object.assign({}, q, { p: q.p * 1.25 }) : q);
    assert.deepEqual(G.groupCheck(boyle(odd), null).map(c => [c.kind, c.nos]), [['outlier', [4]]]);
    const cool = good.map((q, i) => i >= 4 ? Object.assign({}, q, { t: 18.2 }) : q);
    const c = G.groupCheck(boyle(cool), null);
    assert.deepEqual(c.map(x => [x.kind, x.nos]), [['cool', [5, 6]]]);
    assert.ok(Math.abs(c[0].dt - 1.8) < 1e-9);
    const P = t => 70 * (t + 273.15) / 293.15;
    const gayRows = [20, 25, 30, 35, 40, 35, 30, 25, 20.4].map((t, i) => ({ t, p: +(P(t) - (i >= 5 ? 1.5 : 0)).toFixed(3) }));
    const l = G.groupCheck(null, G.gayLussacAnalysis(gayRows));
    assert.deepEqual(l.map(x => [x.kind, x.nos]), [['leak', [9]]]);
    const ok = G.groupCheck(null, G.gayLussacAnalysis([20, 25, 30, 35, 40, 35, 30, 25, 20.4].map(t => ({ t, p: P(t) }))));
    assert.deepEqual(ok, []);
});

async function newPage(browser, app, teacher) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await ctx.route('**/*', async route => {
        const u = new URL(route.request().url());
        if (u.hostname === 'script.google.com') {
            const req = route.request();
            const body = req.method() === 'POST' ? await app.post(req.postData() || '{}') : await app.get(Object.fromEntries(u.searchParams));
            return route.fulfill({ contentType: 'application/json', body: JSON.stringify(body), headers: { 'access-control-allow-origin': '*' } });
        }
        if (/cdn\.jsdelivr|cdnjs/.test(u.hostname)) return route.fulfill({ contentType: 'application/javascript', body: '' });
        if (u.origin !== ORIGIN) return route.abort();
        const file = path.join(ROOT, decodeURIComponent(u.pathname));
        if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: '' });
        return route.fulfill({ contentType: TYPES[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
    });
    await ctx.addInitScript(t => {
        window.LAB_STORE_FAKE_URL = 'https://script.google.com/macros/s/FAKE_LAB_STORE/exec';
        try { localStorage.setItem('lab-flow', 'report'); if (t) localStorage.setItem('lab-store:fake-user', JSON.stringify({ uid: 'teacher-1', google: true, teacher: true })); } catch (e) { /* 무시 */ }
    }, !!teacher);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', d => d.accept());
    return { page, errors };
}

test('수업이면 기록할 때마다 저절로 보내고 ✅ 표시 · 수업 없이 열면 표시 없음 · 6 결과 점검', { skip: !chromium && 'playwright 없음', timeout: 180000 }, async () => {
    const app = loadLabStore();
    const browser = await chromium.launch();
    try {
        const cls = await app.post({ action: 'createClass', ban: 2, nStudents: 4, groupSize: 2, exp: 'idealgas', stage: 99 });
        assert.equal(cls.ok, true, cls.error);
        const L = await newPage(browser, app);
        const pg = L.page;
        await pg.goto(ORIGIN + '/projects/ideal-gas.html?c=' + cls.classCode + '&s=' + cls.space);
        await pg.waitForSelector('#cs-cpick:not([hidden])');
        await pg.selectOption('#cs-cjo', '1'); await pg.selectOption('#cs-cnum', '1'); await pg.click('#cs-cjoin');
        await pg.waitForSelector('.cs-chip:visible, #cs-cjoined:visible');
        await pickVars(pg);
        await pg.click('nav.steps [data-step="data"]');
        await pg.click('label:has(input[name=method][value=boyle])').catch(() => {});
        const pts = good.map((q, i) => i === 3 ? Object.assign({}, q, { p: +(q.p * 1.25).toFixed(2) }) : q);
        for (const q of pts) {
            await pg.fill('#in-v', String(q.v)); await pg.fill('#in-p', String(q.p)); await pg.fill('#in-t', String(q.t)); await pg.click('#btn-add-boyle');
        }
        await pg.waitForFunction(() => { const e = document.querySelector('[data-step="data"] .ig-sent:not([hidden])'); return e && e.dataset.sent === 'ok' && /실험 1 6점/.test(e.textContent); }, null, { timeout: 15000 });
        // 선생님이 받은 줄: 실험 1 여섯 점
        const got = await app.post({ action: 'classExport', space: cls.space, classCode: cls.classCode });
        const items = (got.items || []).filter(it => it.exp === 'idealgas');
        assert.ok(items.length >= 1, '선생님 쪽에 이상기체 줄이 있어야 함: ' + JSON.stringify(got).slice(0, 300));
        assert.ok(JSON.stringify(items).includes('"v":32') || /32/.test(JSON.stringify(items)), '보낸 자료에 측정값');
        // 6. 결과: 튀는 점 물음 (답은 안 줌)
        await pg.click('nav.steps [data-step="result"]');
        await pg.waitForSelector('#res-check [data-check="outlier"]');
        assert.match(await pg.textContent('#res-check'), /4번 점/);
        // 보낸 표시는 어느 단계에서나 머리 한 줄에 (실험 틀로 옮긴 뒤, 2026-12-22)
        assert.equal(await pg.isVisible('.kit-head #sentLine'), true);
        assert.match(await pg.textContent('#sentLine'), /선생님께 보냄 · 실험 1 6점/);
        // 한 점 지우면 다시 보냄
        await pg.click('nav.steps [data-step="data"]');
        await pg.click('[data-del-b="3"]');
        await pg.waitForFunction(() => { const e = document.querySelector('[data-step="data"] .ig-sent'); return e.dataset.sent === 'ok' && /실험 1 5점/.test(e.textContent); }, null, { timeout: 15000 });
        assert.deepEqual(L.errors, []);

        // 수업 없이 연 화면: 보낸 표시 없음, 점검은 그대로
        const S = await newPage(browser, app);
        await S.page.goto(ORIGIN + '/projects/ideal-gas.html');
        await pickVars(S.page);
        await S.page.click('nav.steps [data-step="data"]');
        await S.page.click('label:has(input[name=method][value=boyle])').catch(() => {});
        for (const q of good) { await S.page.fill('#in-v', String(q.v)); await S.page.fill('#in-p', String(q.p)); await S.page.fill('#in-t', String(q.t)); await S.page.click('#btn-add-boyle'); }
        await S.page.waitForTimeout(1500);
        assert.equal(await S.page.locator('.ig-sent:not([hidden])').count(), 0);
        await S.page.click('nav.steps [data-step="result"]');
        await S.page.waitForSelector('#res-check [data-check="none"]');
        assert.deepEqual(S.errors, []);
    } finally { await browser.close(); }
});
