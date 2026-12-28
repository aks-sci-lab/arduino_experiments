// 탄소 양자점 가상 수업(2026-12-09) 뒤 고친 것 — 화면 시험 (Playwright, 가짜 저장소)
//  ① 수업 태블릿: 시료를 저장·지울 때마다 선생님께 저절로 → '✅ 선생님께 보냄' · 선생님 쪽에 qdot 줄
//  ② 두 가지 바뀐 시료(⚠ mix) 뒤에도 다음 시료는 '기준 시료'(mix 없는 마지막)와 견줌
//  ③ 결과 표: 포화 ⚠ · 🔓 노출 고정 안 함 + 시료마다 노출이 다르면 안내 한 줄
//  ④ 수업 없이 연 화면에는 보낸 표시 없음
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadLabStore } = require('./fake-lab-store.cjs');
let chromium = null, devices = null; try { ({ chromium, devices } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }

const ROOT = path.join(__dirname, '..');
const ORIGIN = 'https://lab.test';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml' };
const QR = 'window.qrcode=function(){return{addData(){},make(){},createSvgTag(){return "<svg viewBox=\\"0 0 10 10\\"></svg>"}}};';

async function newPage(browser, app, opt, store) {
    const ctx = await browser.newContext(Object.assign({}, devices['Galaxy Tab S4 landscape'] || devices['Galaxy Tab S4'], opt || {}));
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
    await ctx.addInitScript(() => { window.LAB_STORE_FAKE_URL = 'https://script.google.com/macros/s/FAKE_LAB_STORE/exec'; });
    await ctx.addInitScript(o => { try { if (!sessionStorage.getItem('seeded')) { Object.keys(o).forEach(k => localStorage.setItem(k, o[k])); sessionStorage.setItem('seeded', '1'); } } catch (e) { /* 무시 */ } }, store);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const dialogs = [];   // 브라우저 기본 알림 창이 뜨면 여기에 (뜨지 않아야 함 — 공통 부품의 팝업 · 알림만 씀)
    page.on('dialog', d => { dialogs.push(d.message()); d.accept(); });
    return { page, errors, dialogs };
}
const sample = (no, heatS, lambda, extra) => Object.assign({ no, at: '2026-12-09T01:0' + no + ':00Z', heatS, citric: 1, urea: 1, water: 10, dilution: '1:10', light: '365 nm', memo: '',
    photo: { r: 80, g: 200, b: 255, lambda, Y: 0.4, clip: 0 }, cam: { exposureMs: 20, iso: 200, locked: true } }, extra || {});
const seedStore = () => ({
    'lab-flow': 'report',
    'quantum-dot-v1': JSON.stringify({
        samples: [
            sample(1, 60, 450, { cam: { exposureMs: 33, iso: 400, locked: false } }),
            sample(2, 120, 470, { cam: { exposureMs: 12, iso: 100, locked: false } }),
            sample(3, 180, 490),
            // 앞에서 빛을 395 nm 로 바꿔 ⚠ 두 가지가 바뀐 시료 (맞춤에서 뺌)
            sample(4, 240, 500, { light: '395 nm', mix: { with: ['비춘 빛'], use: 'out', why: '' }, photo: { r: 80, g: 200, b: 255, lambda: 500, Y: 0.4, clip: 0.12 } })
        ],
        // 지금 재는 시료도 395 nm — 바로 앞(시료 4, ⚠)이 아니라 기준 시료 3 과 견줘야 ⚠
        draft: { heatS: 300, citric: 1, urea: 1, water: 10, dilution: '1:10', light: '395 nm', memo: '', photo: null, spec: null, cam: null, specCam: null }
    })
});
async function pickHeat(pg) {
    await pg.click('nav.steps button[data-step="procedure"]');
    const vc = '.rai-inline.rai-vc[data-sec="design"]';
    await pg.check(vc + ' input[data-vc="change"][value="heat"]');
    await pg.fill(vc + ' input[data-vc="val1"]', '60초').catch(() => {});
    await pg.fill(vc + ' input[data-vc="val2"]', '240초').catch(() => {});
    await pg.check(vc + ' input[data-vc="predict"][value="up"]');
}

test('양자점 가상 수업 뒤: 태블릿 저절로 보내기 · 기준 시료 · 포화·노출 표시', { skip: !chromium && 'playwright 없음', timeout: 180000 }, async () => {
    const app = loadLabStore();
    const browser = await chromium.launch();
    try {
        const cls = await app.post({ action: 'createClass', ban: 2, nStudents: 4, groupSize: 2, exp: 'qdot', stage: 99 });
        assert.equal(cls.ok, true, cls.error);
        const T = await newPage(browser, app, {}, seedStore());
        const pg = T.page;
        await pg.goto(ORIGIN + '/projects/quantum-dot.html?c=' + cls.classCode + '&s=' + cls.space);
        await pg.waitForSelector('#cs-cpick:not([hidden])');
        await pg.selectOption('#cs-cjo', '1'); await pg.selectOption('#cs-cnum', '1'); await pg.click('#cs-cjoin');
        await pg.waitForSelector('.cs-chip:visible, #cs-cjoined:visible');
        await pickHeat(pg);
        await pg.click('nav.steps button[data-step="data"]');
        // ② 기준 시료(시료 3)와 견줌 — 빛이 달라 ⚠, 되돌리기 단추도 시료 3
        const warn = await pg.waitForSelector('[data-var-warn]:not([hidden])', { timeout: 10000 });
        const wt = await warn.textContent();
        assert.match(wt, /비춘 빛/); assert.match(wt, /기준 시료\(시료 3\)/);
        assert.match(await pg.textContent('[data-var-warn]:not([hidden]) [data-var-fix]'), /시료 3와 같게/);
        await pg.click('[data-var-warn]:not([hidden]) [data-var-fix]');
        assert.equal(await pg.locator('[data-var-warn]:not([hidden])').count(), 0, '되돌리면 ⚠ 사라짐');
        // ① 시료 하나 지우면 저절로 보냄 → ✅
        await pg.click('[data-step="data"] button[data-tab="save"]');
        // 카드 → 자세히 팝업 → 이 시료 지우기 (묻지 않고 지운 뒤 ↶ 되돌리기 알림)
        await pg.click('#mine-list .kit-run >> nth=2');
        assert.match(await pg.textContent('.kit-popup'), /시료 3[\s\S]*가열 시간[\s\S]*분광 봉우리/);
        await pg.click('.kit-popup button:has-text("이 시료 지우기")');
        await pg.waitForSelector('.kit-notice:has-text("시료 3을 지움")');
        assert.deepEqual(T.dialogs, [], '기본 알림 창으로 묻지 않음');
        await pg.waitForFunction(() => [...document.querySelectorAll('.qd-sent')].some(e => !e.hidden && e.dataset.sent === 'ok' && /시료 3개/.test(e.textContent)), null, { timeout: 15000 });
        const got = await app.post({ action: 'classExport', space: cls.space, classCode: cls.classCode });
        const items = (got.items || []).filter(it => it.exp === 'qdot');
        assert.equal(items.length, 3, '선생님 쪽에 시료 3줄: ' + JSON.stringify(got).slice(0, 300));
        // ③ 6 결과 표
        await pg.click('nav.steps button[data-step="result"]');
        const tbl = await pg.textContent('section.step-panel[data-step="result"]');
        assert.match(tbl, /포화 12%/);
        assert.match(tbl, /고정 안 됨/);
        assert.equal(await pg.isVisible('#lock-note'), true);
        assert.match(await pg.textContent('#lock-note'), /보정 밝기/);
        assert.deepEqual(T.errors, []);

        // ④ 수업 없이 연 화면: 보낸 표시 없음
        const S = await newPage(browser, app, {}, seedStore());
        await S.page.goto(ORIGIN + '/projects/quantum-dot.html');
        await S.page.click('nav.steps button[data-step="data"]');
        await S.page.waitForTimeout(800);
        assert.equal(await S.page.locator('.qd-sent:not([hidden])').count(), 0);
        assert.deepEqual(S.errors, []);
    } finally { await browser.close(); }
});
