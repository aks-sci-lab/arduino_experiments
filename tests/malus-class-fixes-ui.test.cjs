'use strict';
// 말루스 가상 수업(2026-12-09) 뒤 고친 네 가지: 포화 ⚠ 기본 · 노트북 '선생님께 보내기' 안내 · 정규화 생각해 보기 막다른 곳 · 태블릿 '📱 폰으로 측정하기' 숨김
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadLabStore } = require('./fake-lab-store.cjs');
let chromium, devices;
try { ({ chromium, devices } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }

const ROOT = path.join(__dirname, '..');
const ORIGIN = 'https://lab.test';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml' };
const QR = 'window.qrcode=function(){return{addData(){},make(){},createSvgTag(){return "<svg viewBox=\\"0 0 10 10\\"></svg>"}}};';

async function newPage(browser, app, opt, seed) {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 1280, height: 900 } }, opt || {}));
    await ctx.route('**/*', async route => {
        const u = new URL(route.request().url());
        if (u.hostname === 'script.google.com') {
            const req = route.request();
            const body = req.method() === 'POST' ? await app.post(req.postData() || '{}') : await app.get(Object.fromEntries(u.searchParams));
            return route.fulfill({ contentType: 'application/json', body: JSON.stringify(body), headers: { 'access-control-allow-origin': '*' } });
        }
        if (/cdn\.jsdelivr|cdnjs/.test(u.hostname)) return route.fulfill({ contentType: 'application/javascript', body: /qrcode/.test(u.pathname) ? QR : '' });
        if (u.origin !== ORIGIN) return route.abort();
        const file = path.join(ROOT, decodeURIComponent(u.pathname));
        if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: '' });
        return route.fulfill({ contentType: TYPES[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
    });
    await ctx.addInitScript(s => {
        window.LAB_STORE_FAKE_URL = 'https://script.google.com/macros/s/FAKE_LAB_STORE/exec';
        try {
            localStorage.setItem('lab-flow', 'report');
            if (s && !localStorage.getItem('malus-law-v1')) localStorage.setItem('malus-law-v1', JSON.stringify(s));
        } catch (e) { /* 무시 */ }
    }, seed || null);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', d => d.accept());
    return { page, errors };
}

// 작은 탭 안에 든 칸이면 그 탭을 엶 (틀로 옮긴 뒤: 6 결과는 점검 · 모델 비교 · 정규화, 7 결론은 결론 쓰기 · 내기)
const openTabOf = (pg, sel) => pg.evaluate(s => {
    const el = document.querySelector(s), box = el && el.closest('.tab-panel');
    if (!box || box.getClientRects().length) return;
    const b = box.parentElement.querySelector(':scope > nav.subtabs button[data-tab="' + box.dataset.tab + '"]');
    if (b) b.click();
}, sel);

// 태블릿이 잰 한 회차: 0~90°, 30° 한 점은 포화(sat 5 %)
const PTS = [0, 15, 30, 45, 60, 75, 90].map((th, i) => ({ run: 1, theta: th, raw: 0.9 * Math.cos(th * Math.PI / 180) ** 2 + 0.02, sd: 0.002, sat: th === 30 ? 0.05 : 0, ch: 'r', gamma: 'srgb', t: 1765000000000 + i * 1000 }));

test('말루스 가상 수업 고침: 포화 ⚠ · 태블릿 폰 단추 숨김 · 노트북 보내기 안내 · 정규화 문턱', { skip: !chromium && 'playwright 없음', timeout: 180000 }, async () => {
    const app = loadLabStore();
    const browser = await chromium.launch();
    try {
        const cls = await app.post({ action: 'createClass', ban: 2, nStudents: 4, groupSize: 2, exp: 'malus' });
        assert.equal(cls.ok, true, cls.error);
        app.db.docs.get('labClasses/' + cls.space).stage = 99;   // 모든 단계 열림
        const url = ORIGIN + '/projects/malus-law.html?c=' + cls.classCode + '&s=' + cls.space;
        const join = async (P, jo, num) => {
            await P.page.goto(url);
            await P.page.waitForSelector('#cs-cpick:not([hidden])');
            await P.page.selectOption('#cs-cjo', String(jo)); await P.page.selectOption('#cs-cnum', String(num)); await P.page.click('#cs-cjoin');
            await P.page.waitForSelector('.cs-chip:visible, #cs-cjoined:visible');
        };
        // 태블릿: 기준을 따로 안 골라도 포화 ⚠, 수업 띠 '📱 폰으로 측정하기' 없음
        const B = await newPage(browser, app, devices['Galaxy Tab S4'], { points: PTS, run: 1, ch: 'r', gamma: 'srgb' });
        await join(B, 1, 1);
        assert.equal(await B.page.isChecked('#crit-sat'), true, '포화 기준 기본으로 켬');
        for (const id of ['#cs-cphone', '#cs-phone']) {
            const shown = await B.page.$$eval(id, els => els.some(e => getComputedStyle(e).display !== 'none'));
            assert.equal(shown, false, '태블릿에서 ' + id + ' 숨김');
        }
        await B.page.click('nav.steps button[data-step="result"]');
        await B.page.waitForFunction(() => document.querySelectorAll('#tbody tr').length === 7);
        const flagged = await B.page.$$eval('#tbody tr', trs => trs.map(t => t.cells[3].textContent));
        assert.match(flagged[2], /포화/);
        assert.equal(flagged.filter(f => /포화/.test(f)).length, 1);
        // 정규화 생각해 보기: '모르겠음' 처럼 짧게 적어도 열림, 비면 안내
        assert.equal(await B.page.isVisible('#norm-gate'), false, '정규화는 작은 탭 ③ 안에 (열기 전에는 안 보임)');
        await openTabOf(B.page, '#norm-gate');
        assert.equal(await B.page.isVisible('#norm-gate'), true, '학습 모드는 생각해 보기부터');
        {
            await B.page.click('#btn-norm-open');
            assert.match(await B.page.textContent('#norm-gate-msg'), /모르겠음/);
            await B.page.fill('#norm-answer', '모르겠음');
            await B.page.click('#btn-norm-open');
            await B.page.waitForSelector('#norm-body:not([hidden])');
        }
        // 태블릿이 선생님께 보냄
        await B.page.click('nav.steps button[data-step="conclusion"]');
        await openTabOf(B.page, '#btn-send2');
        await B.page.click('#btn-send2');
        await B.page.waitForFunction(() => /보냄|✅/.test(document.querySelector('#send2-status').textContent), null, { timeout: 15000 });

        // 같은 조 노트북: 직접 잰 값 없이 받은 값만 → 오류 대신 '이미 선생님께 갔어요'
        const L = await newPage(browser, app);
        await join(L, 1, 2);
        await L.page.click('nav.steps button[data-step="result"]');
        await L.page.waitForFunction(() => document.querySelectorAll('#tbody tr').length === 7, null, { timeout: 20000 });
        await L.page.click('nav.steps button[data-step="conclusion"]');
        await L.page.waitForFunction(() => document.querySelectorAll('#tbody tr').length === 7, null, { timeout: 20000 });
        await openTabOf(L.page, '#btn-send2');
        await L.page.click('#btn-send2');
        const msg = await L.page.textContent('#send2-status');
        assert.match(msg, /이미 선생님께 감/);
        assert.doesNotMatch(msg, /보낼 측정값이 없음/);
        assert.deepEqual(B.errors, []); assert.deepEqual(L.errors, []);
    } finally {
        await browser.close();
    }
});
