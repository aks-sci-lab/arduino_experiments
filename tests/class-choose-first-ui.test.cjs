// 🪑 수업으로 처음 들어오면 조·번호 고르는 화면만 (2026-12-24 선생님 '시작할때는 조 선택 화면만 보이게') — Playwright, 가짜 저장소
//  모든 수업 실험 × 폰·노트북: 고르기 전에는 고르는 칸 말고 아무것도 안 보임 → 고르면 본문 · 새로 고쳐도 다시 묻지 않음 · '조·번호 바꾸기'면 다시 고르는 화면만
//  · 앞을 보는 장이 떠 있어도 고르는 화면이 먼저 · 수업을 못 찾거나 끝난 수업이면 덮지 않음 · 필름통 로켓은 제 팀 이름 화면 그대로
const { openBand } = require('./class-band.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { yes } = require('./kit-yes.cjs');
const { loadLabStore } = require('./fake-lab-store.cjs');
const CC = require('../js/class-cloud.js');
let chromium = null, devices = null; try { ({ chromium, devices } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const ROOT = path.join(__dirname, '..'), ORIGIN = 'https://lab.test', SHOTS = process.env.CHOOSE_SHOTS || '';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml' };
const QR = 'window.qrcode=function(){return{addData(){},make(){},createSvgTag(){return "<svg viewBox=\\"0 0 10 10\\"></svg>"}}};';

// Chart.js 대역 (그래프 그리기는 이 시험의 대상이 아님)
const CHART = 'window.Chart=class{constructor(e,c){Object.assign(this,c);this.data=this.data||{datasets:[]};this.options=this.options||{};this.scales={}}update(){}destroy(){}resize(){}static register(){}};window.Chart.helpers={};window.Chart.defaults={font:{},plugins:{}};';

async function newPage(browser, app, opt) {
    const ctx = await browser.newContext(opt);
    await ctx.route('**/*', async route => {
        const u = new URL(route.request().url());
        if (u.hostname === 'script.google.com') {
            const req = route.request();
            const body = req.method() === 'POST' ? await app.post(req.postData() || '{}') : await app.get(Object.fromEntries(u.searchParams));
            return route.fulfill({ contentType: 'application/json', body: JSON.stringify(body), headers: { 'access-control-allow-origin': '*' } });
        }
        if (/cdn\.jsdelivr|cdnjs/.test(u.hostname)) return route.fulfill({ contentType: 'application/javascript', body: /qrcode/.test(u.pathname) ? QR : /chart\.js/.test(u.pathname) ? CHART : '' });
        if (u.origin !== ORIGIN) return route.abort();
        const file = path.join(ROOT, decodeURIComponent(u.pathname));
        if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: '' });
        return route.fulfill({ contentType: TYPES[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
    });
    await ctx.addInitScript(() => { window.LAB_STORE_FAKE_URL = 'https://script.google.com/macros/s/FAKE_LAB_STORE/exec'; });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', d => d.accept());
    return { page, errors };
}
// 화면 곳곳에서 맨 위에 있는 것이 모두 고르는 화면인가
const only = p => p.evaluate(() => {
    const out = new Set();
    for (let x = 0.03; x < 1; x += 0.11) for (let y = 0.02; y < 1; y += 0.07) { const e = document.elementFromPoint(innerWidth * x, innerHeight * y); out.add(e && e.closest('.cs-bar') ? 'bar' : (e ? e.tagName + '.' + e.className : 'none')); }
    return [...out];
});
const choosing = (p, on) => p.waitForFunction(v => document.documentElement.classList.contains('cs-choose') === v, on, { timeout: 15000 });
const DEVS = () => [['폰', devices['iPhone 13']], ['노트북', { viewport: { width: 1366, height: 768 } }]];
const open = (p, cls, exp) => p.goto(ORIGIN + '/' + CC.expInfo(exp).page.replace(/\?.*$/, '') + '?c=' + cls.classCode + '&s=' + cls.space);
const make = (app, exp) => app.post({ action: 'createClass', ban: 1, nStudents: 4, groupSize: 2, exp });

for (const exp of ['planck', 'training', 'qdot', 'thermal', 'malus', 'idealgas', 'pendulum', 'freefall', 'eminduction', 'vrocket', 'env', 'nano', 'accel', 'phoneaccel', 'heartrate']) {
    test(exp + ': 고르기 전에는 조 선택 화면만, 고르면 본문', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
        const app = loadLabStore(), browser = await chromium.launch();
        try {
            for (const [dev, opt] of DEVS()) {
                const cls = await make(app, exp);
                assert.ok(cls.ok, JSON.stringify(cls));
                const { page: p, errors } = await newPage(browser, app, opt);
                await open(p, cls, exp);
                await p.waitForSelector('#cs-cjo', { state: 'visible', timeout: 15000 });
                assert.deepEqual(await only(p), ['bar'], dev + ': 고르는 화면 말고 보이는 것 없음');
                assert.equal(await p.textContent('#cs-cask'), '조와 번호를 고르기');
                assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, dev + ': 가로 스크롤 없음');
                if (SHOTS) await p.screenshot({ path: SHOTS + '/' + exp + '-' + dev + '-1-고르기.png' });
                await p.selectOption('#cs-cjo', '1'); await p.selectOption('#cs-cnum', '2'); await p.click('#cs-cjoin');
                await choosing(p, false);
                assert.equal(await p.isVisible('#cs-cask'), false);
                assert.notDeepEqual(await only(p), ['bar'], dev + ': 본문이 나옴');
                if (SHOTS) await p.screenshot({ path: SHOTS + '/' + exp + '-' + dev + '-2-고른-뒤.png' });
                await p.reload();
                await p.waitForSelector('#cs-cjoined:not([hidden])', { state: 'attached', timeout: 15000 });
                assert.equal(await p.evaluate(() => document.documentElement.classList.contains('cs-choose')), false, dev + ': 자리를 기억하면 다시 묻지 않음');
                assert.deepEqual(errors, []);
                await p.context().close();
            }
        } finally { await browser.close(); }
    });
}

test('바꾸기 · 앞을 보는 장 · 끝난 수업 · 없는 수업 · 필름통 로켓', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const app = loadLabStore(), browser = await chromium.launch();
    try {
        const opt = { viewport: { width: 1366, height: 768 } }, cls = await make(app, 'planck');
        const { page: p } = await newPage(browser, app, opt);
        await app.post({ action: 'classLesson', space: cls.space, classCode: cls.classCode, lesson: { on: true, stage: 'purpose', i: 0, key: 'x', mode: 'look' } });
        await open(p, cls, 'planck');
        await p.waitForSelector('.cs-look-band:not([hidden])', { state: 'attached', timeout: 15000 });
        assert.deepEqual(await only(p), ['bar'], '앞을 보는 장이어도 고르는 화면이 먼저');
        await p.selectOption('#cs-cjo', '1'); await p.click('#cs-cjoin');
        await p.waitForFunction(() => document.documentElement.classList.contains('cs-blank'));
        await choosing(p, false);
        await app.post({ action: 'classLesson', space: cls.space, classCode: cls.classCode, lesson: { on: false, stage: 'purpose', i: 0, key: 'x', mode: 'look' } });
        await p.waitForFunction(() => !document.documentElement.classList.contains('cs-blank'), null, { timeout: 15000 });
        await openBand(p); await p.click('#cs-cchange'); await yes(p, /다시 고를까/); await choosing(p, true);
        assert.deepEqual(await only(p), ['bar'], '바꾸기를 누르면 다시 고르는 화면만');
        await app.post({ action: 'classDone', space: cls.space, classCode: cls.classCode, done: true });
        await choosing(p, false);
        assert.equal(await p.isVisible('nav.steps'), true, '끝난 수업은 덮지 않음');
        await p.goto(ORIGIN + '/projects/planck-led.html?c=9-9999&s=' + cls.space);
        await p.waitForFunction(() => /⚠/.test(document.getElementById('cs-cmsg').textContent), null, { timeout: 15000 });
        await choosing(p, false);
        const rk = await app.post({ action: 'createClass', ban: 1, mode: 'team', nTeams: 4, nStudents: 4, groupSize: 1, exp: 'rocket' });
        const { page: q } = await newPage(browser, app, devices['iPhone 13']);
        await open(q, rk, 'rocket'); await q.waitForTimeout(1500);
        assert.equal(await q.evaluate(() => document.documentElement.classList.contains('cs-choose')), false);
        if (SHOTS) await q.screenshot({ path: SHOTS + '/rocket-폰.png' });
    } finally { await browser.close(); }
});
