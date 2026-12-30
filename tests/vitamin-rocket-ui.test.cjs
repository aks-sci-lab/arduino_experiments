// 고등학교 발포 비타민 로켓 화면 (projects/vitamin-rocket.html) — Playwright, 가짜 저장소(tests/fake-lab-store.cjs)
//  ① 수업 없이: 처음엔 가설연역 6단계, 변인 카드 → ⏱ 초시계 세 번 → 저장, 바꿀 것 말고 다른 조건을 바꾸면 ⚠, 6 결과 변인 통제 점검·판정, 7 평가 기준 🤖
//  ② 태블릿(Galaxy Tab S4 세로) 375 폭 가로 스크롤 없음·단추 44px
//  ③ 수업: 저장하면 저절로 선생님께, classStatus 요약에 '함께 바뀜'·'최소 반복', 교사 📋 진행 상황 챙길 조
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadLabStore } = require('./fake-lab-store.cjs');
let chromium = null, devices = {}; try { ({ chromium, devices } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }

const ROOT = path.join(__dirname, '..');
const ORIGIN = 'https://lab.test';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml' };
const QR = 'window.qrcode=function(){return{addData(){},make(){},createSvgTag(){return "<svg viewBox=\\"0 0 10 10\\"></svg>"}}};';
const CHART_STUB = 'window.Chart = class Chart { constructor(c, cfg) { this.data = (cfg && cfg.data) || { datasets: [] }; this.options = (cfg && cfg.options) || {}; } update() {} destroy() {} resize() {} };';
const PLAN = '[바꿀 것] 물의 양\n[바꿀 값] 5 mL → 15 mL\n[예상] ② 에서 더 빨리 발사될 것이다 (걸린 시간이 짧아짐)\n[까닭] 빈 공간이 줄어 압력이 빨리 커져서';

async function newPage(browser, app, opt, o) {
    o = o || {};
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 1366, height: 768 } }, opt || {}));
    await ctx.route('**/*', async route => {
        const u = new URL(route.request().url());
        if (u.hostname === 'script.google.com') {
            const req = route.request();
            const body = req.method() === 'POST' ? await app.post(req.postData() || '{}') : await app.get(Object.fromEntries(u.searchParams));
            return route.fulfill({ contentType: 'application/json', body: JSON.stringify(body), headers: { 'access-control-allow-origin': '*' } });
        }
        if (/cdn\.jsdelivr|cdnjs/.test(u.hostname)) return route.fulfill({ contentType: 'application/javascript', body: /qrcode/.test(u.pathname) ? QR : /chart/i.test(u.pathname) && !o.realChart ? CHART_STUB : /chart/i.test(u.pathname) ? fs.readFileSync(require.resolve('chart.js/dist/chart.umd.js')) : '' });
        if (u.origin !== ORIGIN) return route.abort();
        const file = path.join(ROOT, decodeURIComponent(u.pathname));
        if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: '' });
        return route.fulfill({ contentType: TYPES[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
    });
    await ctx.addInitScript(t => {
        window.LAB_STORE_FAKE_URL = 'https://script.google.com/macros/s/FAKE_LAB_STORE/exec';
        try { if (t) localStorage.setItem('lab-store:fake-user', JSON.stringify({ uid: 'teacher-1', google: true, teacher: true })); } catch (e) { /* 무시 */ }
    }, !!o.teacher);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', d => d.accept());
    return { page, errors, ctx };
}
const go = (pg, step) => pg.evaluate(s => LabUI.steps().show(s), step);
const addRuns = (pg, list) => pg.evaluate(list => list.forEach(([c, w, f]) => { Object.assign(window.__vrocket.state.cond, c); window.__vrocket.addRun(w, f, 'test'); }), list);
const BASE = { water: 5, tablet: 1, temp: 20, piece: 'whole', mass: 0 };
const W5 = [[BASE, 16.8, 1.4], [BASE, 17.5, 1.35], [BASE, 16.2, 1.5]];
const W15 = [[Object.assign({}, BASE, { water: 15 }), 12.1, 1.5], [Object.assign({}, BASE, { water: 15 }), 12.9, 1.45], [Object.assign({}, BASE, { water: 15 }), 11.8, 1.48]];

test('발포 비타민 로켓 ①: 가설연역 기본 · 변인 카드 → 초시계 → ⚠ → 판정 · 평가 기준', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const app = loadLabStore();
    const browser = await chromium.launch();
    try {
        const P = await newPage(browser, app);
        const pg = P.page;
        await pg.goto(ORIGIN + '/projects/vitamin-rocket.html');
        await pg.waitForFunction(() => window.__vrocket && window.ReportAI && ReportAI.current);
        // 처음 연 브라우저는 가설연역 6단계 (② 가설 설정)
        assert.equal(await pg.evaluate(() => document.querySelectorAll('nav.steps button[data-step]:not([hidden])').length), 6);
        assert.match(await pg.textContent('nav.steps'), /가설 설정/);
        // 1. 목적: 넓은 화면은 왼쪽 그림 · 오른쪽 쓰기 칸이 한 화면에 (2026-12-29 선생님)
        await go(pg, 'purpose');
        const [fig, box] = await pg.evaluate(() => ['.vr-fig svg', '.rai-inline textarea'].map(q => { const r = document.querySelector('[data-step="purpose"] ' + q).getBoundingClientRect(); return { l: r.left, r: r.right, b: r.bottom, h: r.height }; }));
        assert.ok(fig.r <= box.l && box.h >= 200 && Math.max(fig.b, box.b) < await pg.evaluate(() => innerHeight - 60), '그림 왼쪽 · 쓰기 칸 오른쪽: ' + JSON.stringify([fig, box]));
        // 변인 카드 안 정하면 ④ 탐구 수행으로 못 감 → 정하면 감
        assert.equal(await pg.evaluate(() => ReportAI.current.gate()), true);
        await pg.evaluate(t => ReportAI.current.setSection('design', t), PLAN);
        assert.equal(await pg.evaluate(() => ReportAI.current.varsReady()), true);
        await go(pg, 'data');
        assert.match(await pg.textContent('#planLine'), /물의 양/);
        assert.equal(await pg.evaluate(() => document.querySelector('.vr-cond.is-change').dataset.var), 'water');
        // 물은 변인 카드의 ① 값(5 mL)에서 시작 — 다시 맞추지 않아도 됨
        assert.equal(await pg.textContent('#outWater'), '5 mL');
        // ⏱ 시작 → 발사 → 착지 → 저장
        await pg.click('#btnTap'); await pg.waitForTimeout(250);
        await pg.click('#btnTap'); await pg.waitForTimeout(200);
        await pg.click('#btnTap');
        assert.match(await pg.textContent('#hOut'), /m$/);
        await pg.click('#btnSave');
        assert.equal(await pg.evaluate(() => window.__vrocket.state.runs.length), 1);
        assert.match(await pg.textContent('#planLine'), /①.*5 mL.*1번 잼 \(3번 권장\)/s);
        // 바꿀 것 말고 온도를 바꾸면 ⚠ (막지는 않음)
        await pg.click('.vr-cond[data-var="temp"] [data-inc]');
        assert.equal(await pg.isVisible('#condWarn'), true);
        assert.match(await pg.textContent('#condWarn'), /물의 온도.*견주기에서 빠짐/);
        await pg.evaluate(() => window.__vrocket.addRun(12, 1.4, 'test'));   // 온도까지 바뀐 회차 하나
        await pg.click('.vr-cond[data-var="temp"] [data-dec]');
        assert.equal(await pg.isVisible('#condWarn'), false);
        // 손으로 짧게 잰 첫 회차는 회차 목록에서 지우고(카드 → 이 회차 지우기, 묻지 않고 ↶ 되돌리기 알림) 준비한 값으로
        assert.equal(await pg.locator('[data-key="runs"] .kit-run').count(), 2);
        await pg.locator('[data-key="runs"] .kit-run').first().click();
        await pg.locator('.kit-popup .kit-btn', { hasText: '이 회차 지우기' }).click();
        await pg.waitForFunction(() => window.__vrocket.state.runs.length === 1);
        assert.match(await pg.textContent('.kit-notice'), /1회차를 지움/);
        // ↶ 되돌리기로 살아나는지 한 번 보고 다시 지움
        await pg.locator('.kit-notice button', { hasText: '되돌리기' }).click();
        await pg.waitForFunction(() => window.__vrocket.state.runs.length === 2);
        assert.deepEqual(await pg.evaluate(() => window.__vrocket.state.runs.map(r => r.no)), [1, 2]);
        await pg.locator('[data-key="runs"] .kit-run').first().click();
        await pg.locator('.kit-popup .kit-btn', { hasText: '이 회차 지우기' }).click();
        await pg.waitForFunction(() => window.__vrocket.state.runs.length === 1);
        await addRuns(pg, W5.concat(W15));
        await go(pg, 'result');
        const ctrl = await pg.textContent('[data-key="control"]');
        assert.match(ctrl, /바꿀 것\(조작 변인\): 물의 양/);
        assert.match(ctrl, /함께 바뀐 회차 1개 \(물의 온도\)/);
        assert.equal(await pg.locator('[data-key="runs"] .kit-run-flag', { hasText: '함께 바뀜' }).count(), 1, '온도까지 바뀐 회차 카드에 ⚠ 표시');
        assert.equal(await pg.locator('[data-key="means"] tbody tr[data-state="bad"]').count(), 1, '조건별 평균 표에서도 그 줄을 짚음');
        // 그래프는 공통 그래프로 (Chart.js 를 불러오지 않음)
        assert.equal(await pg.evaluate(() => typeof window.Chart), 'undefined');
        assert.ok(await pg.evaluate(() => { const c = document.querySelector('[data-key="graph"] canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4 * 89) if (d[i]) n++; return n; }) > 20, '그래프가 그려짐');
        // 예전 화면처럼 한 카드에 볼 값 고르기 → 그래프 → 판정 순서 (그래프와 판정이 카드 둘로 갈라지지 않게)
        const order = await pg.evaluate(() => {
            const card = document.querySelector('[data-key="graph"]'), y = e => e.getBoundingClientRect();
            const sel = y(document.getElementById('selMetric')), cv = y(card.querySelector('canvas')), v = y(document.getElementById('verdictBox'));
            return { same: card.contains(document.getElementById('selMetric')) && card.contains(document.getElementById('verdictBox')), ok: sel.bottom <= cv.top + 1 && cv.bottom <= v.top + 1, h: cv.height };
        });
        assert.ok(order.same && order.ok, '볼 값 → 그래프 → 판정이 한 카드에 차례로');
        assert.ok(order.h >= 240, '그래프 높이 ' + order.h);
        // 틀: 약속을 어긴 곳 없음, 머리는 한 줄(넓은 화면), 이전 · 다음은 틀이 그린 줄 하나
        assert.deepEqual(await pg.evaluate(() => window.__vrocket.lab.problems), []);
        assert.equal(await pg.locator('.step-panel:not([hidden]) > .step-next').count(), 1);
        assert.equal(await pg.getAttribute('#verdictBox [data-verdict]', 'data-verdict'), 'support');
        assert.match(await pg.textContent('#verdictBox'), /① 5 mL .* → ② 15 mL/);
        // 예상 ↔ 결과 칸은 페이지가 계산한 결과로
        assert.match(await pg.textContent('[data-step="result"] .rai-cmp'), /예상과 같은 방향/);
        // 🧪 연습용 값: 측정값과 섞이지 않음 — 표시가 붙고, 점검 · 판정 숫자는 그대로 (2026-12-30 연수 가상 검증)
        const before = await pg.evaluate(() => ({ v: document.querySelector('#verdictBox [data-verdict]').outerHTML, a: JSON.stringify(VRocketMath.autoCheck(window.__vrocket.state.runs, { change: 'water', val1: '5 mL', val2: '15 mL', predict: 'faster' }, {})) }));
        await go(pg, 'data');
        await pg.click('.vr-sim summary'); await pg.click('#btnSim'); await pg.click('#btnSim');
        assert.equal(await pg.locator('[data-key="runs"] .kit-run-flag', { hasText: '🧪 연습용 값' }).count(), 2, '연습용 회차 카드에 표시');
        await go(pg, 'result');
        const after = await pg.evaluate(() => ({ v: document.querySelector('#verdictBox [data-verdict]').outerHTML, a: JSON.stringify(VRocketMath.autoCheck(window.__vrocket.state.runs, { change: 'water', val1: '5 mL', val2: '15 mL', predict: 'faster' }, {})) }));
        assert.deepEqual(after, before, '연습용 값을 더해도 판정 · 자동 점검이 그대로');
        assert.match(await pg.textContent('[data-key="control"]'), /연습용 값 2개는 점검 · 판정에서 뺌/);
        assert.match(await pg.textContent('.vr-prac'), /연습용 값까지 넣어 보면/);
        assert.match(await pg.textContent('[data-key="means"]'), /🧪 연습용/);
        // 7 평가 기준: 자료로 변인 통제 '중'(⚠ 1회), 반복 '상', 판정 '하'(아직 안 씀) → 판정 쓰면 '상'
        await go(pg, 'conclusion');
        const lv = k => pg.textContent('#rubricBody tr[data-crit="' + k + '"] .vr-lv');
        assert.equal(await lv('ctrl'), '중'); assert.equal(await lv('data'), '상'); assert.equal(await lv('verify'), '하');
        await pg.evaluate(() => ReportAI.current.setSection('verdict', '[판정] 지지\n차이 4.6 s 가 오차 범위 1.3 s 보다 커서'));
        await pg.evaluate(() => window.__vrocket.renderAll());
        assert.equal(await lv('verify'), '상');
        assert.equal(await pg.locator('#rubricBody tr').count(), 5);
        assert.deepEqual(P.errors, []);
    } finally { await browser.close(); }
});

test('발포 비타민 로켓 ②: 폰 폭 375 · 태블릿 가로 스크롤 없음, 단추 44px', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const app = loadLabStore();
    const browser = await chromium.launch();
    try {
        for (const opt of [{ viewport: { width: 375, height: 800 } }, devices['Galaxy Tab S4']]) {
            const P = await newPage(browser, app, opt);
            const pg = P.page;
            await pg.goto(ORIGIN + '/projects/vitamin-rocket.html');
            await pg.waitForFunction(() => window.__vrocket && ReportAI.current);
            await pg.evaluate(t => ReportAI.current.setSection('design', t), PLAN);
            await addRuns(pg, W5.concat(W15));
            for (const st of ['data', 'result', 'conclusion']) {
                await go(pg, st);
                assert.equal(await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 1), true, st + ' 가로 스크롤');
                const small = await pg.evaluate(() => [...document.querySelectorAll('.step-panel:not([hidden]) button')].filter(b => b.offsetParent && !b.closest('td, th, .rai-wrap, #report-ai') && b.getBoundingClientRect().height < 43.5).map(b => b.textContent.trim().slice(0, 16)));
                assert.deepEqual(small, [], st + ' 작은 단추');
            }
            assert.deepEqual(P.errors, []);
            await P.ctx.close();
        }
    } finally { await browser.close(); }
});

test('발포 비타민 로켓 ③: 수업이면 저장할 때 저절로 선생님께 · 요약으로 챙길 조', { skip: !chromium && 'playwright 없음', timeout: 180000 }, async () => {
    const app = loadLabStore();
    const browser = await chromium.launch();
    try {
        const cls = await app.post({ action: 'createClass', ban: 3, nStudents: 4, groupSize: 2, exp: 'vrocket', stage: 99 });
        assert.equal(cls.ok, true, cls.error);
        const L = await newPage(browser, app, devices['Galaxy Tab S4']);
        const pg = L.page;
        await pg.goto(ORIGIN + '/projects/vitamin-rocket.html?c=' + cls.classCode + '&s=' + cls.space);
        await pg.waitForSelector('#cs-cpick:not([hidden])');
        await pg.selectOption('#cs-cjo', '1'); await pg.selectOption('#cs-cnum', '1'); await pg.click('#cs-cjoin');
        await pg.waitForSelector('.cs-chip:visible, #cs-cjoined:visible');
        await pg.evaluate(t => ReportAI.current.setSection('design', t), PLAN);
        await go(pg, 'data');
        await addRuns(pg, [W5[0], W5[1], W15[0], [Object.assign({}, BASE, { water: 15, temp: 40 }), 7, 1.4]]);
        await pg.waitForSelector('#sentLine [data-sent="ok"]', { timeout: 15000 });
        const sub = async () => (await app.post({ action: 'classStatus', space: cls.space })).submissions.find(s => String(s.jo) === '1');
        let s = null;
        for (let i = 0; i < 30 && !(s && s.rows === 4); i++) { s = await sub(); if (!(s && s.rows === 4)) await new Promise(r => setTimeout(r, 300)); }
        assert.equal(s.rows, 4);
        assert.equal(s.summary['함께 바뀜'], 1);
        assert.equal(s.summary['최소 반복'], 1);
        // 교사 📋 진행 상황: 챙길 조에 ⚠ 함께 바뀜 · ↕ 반복
        const T = await newPage(browser, app, { viewport: { width: 1920, height: 1080 } }, { teacher: true });
        await T.page.goto(ORIGIN + '/projects/class-teacher.html#class=' + cls.space + '&view=present');
        await T.page.waitForFunction(() => document.querySelector('#presentPane.ls-on .ls-slide'), null, { timeout: 20000 });
        await T.page.click('#btnPExit');
        await T.page.waitForFunction(() => /두 가지가 함께 바뀐 회차 1/.test(document.getElementById('rpCare').textContent), null, { timeout: 20000 });
        assert.match(await T.page.textContent('#rpCare'), /반복 1번 \(3번 권장\)/);
        assert.deepEqual(L.errors, []);
    } finally { await browser.close(); }
});
