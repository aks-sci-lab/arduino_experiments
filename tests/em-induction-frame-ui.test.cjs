// 전자기 유도 실험을 실험 틀(js/kit/frame.js)로 옮긴 뒤의 화면 시험 (리빌딩 4단계, Playwright · 가짜 저장소)
//  ① 노트북 7단계: 틀 약속을 어긴 곳 없음 · 머리 한 줄 · 1 · 2 · 3 · 5 · 6 단계는 스크롤 없이 한 화면(4 과정은 변인 카드만큼만) ·
//     2 이론은 탭 없이 두 단 · 4 과정은 변인 카드 옆에 작은 탭 다섯 · 5 데이터는 연결 · 설정 · 지금 값 | 측정 그래프 ·
//     6 결과는 작은 탭 둘(그래프 옆에 분석 값 / 비교 표), 표의 📈 를 누르면 그래프 탭으로 · 7 결론은 보고서 왼쪽
//  ② 노트북 가설연역: ① 탐구 문제 칸은 목적 오른쪽, ② 가설 칸은 이론 오른쪽(한 화면), ③ 에 변인 카드
//  ③ 태블릿: 측정 한 줄 삭제 → ↶ 되돌리기(같은 자리로) — 기본 알림 창은 한 번도 뜨지 않음. 태블릿 안내가 보임
//  ④ 폰: 모든 단계 · 작은 탭에서 가로 스크롤 없음
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadLabStore } = require('./fake-lab-store.cjs');
const { settle } = require('./ui-settle.cjs');
const ES = require('../js/em-induction-share.js');
let chromium = null, devices = null; try { ({ chromium, devices } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }

const ROOT = path.join(__dirname, '..');
const ORIGIN = 'https://lab.test';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml' };
// 저장한 측정 셋: 높이 5 · 15 · 30 cm 에서 떨어뜨린 것처럼 (들어갈 때 + 봉우리, 나올 때 − 봉우리, 넓이는 같음)
function trial(i, name, hCm) {
    const v1 = Math.sqrt(2 * 9.8 * hCm / 100), v2 = Math.sqrt(2 * 9.8 * (hCm + 4) / 100), s1 = 0.012 / v1, s2 = 0.012 / v2, k = 5 / Math.sqrt(2 * Math.PI), g = (x, s) => Math.exp(-(x * x) / (2 * s * s));
    const rec = [];
    for (let n = 0; n <= 400; n++) { const t = n * 0.005, e = k / s1 * g(t - 1, s1) - k / s2 * g(t - 1.1, s2); rec.push({ t, v: e * 10 / 15, i: e / 15 }); }
    const maxV = Math.max(...rec.map(d => d.v)), minV = Math.min(...rec.map(d => d.v));
    return { id: 'tframe0' + i + 'xyz', name, N: 200, maxV, minV, tMax: 1, tMin: 1.1, order: '+ 먼저, − 나중', maxAbsI: maxV / 10, integral: 0.01, intPos: 3.33, intNeg: -3.32, dPhi: -0.05, dPhiPos: 16.65, dPhiNeg: 16.6, samples: rec.length, wave: ES.downsample(rec) };
}
const TRIALS = [trial(1, '5cm-1', 5), trial(2, '15cm-1', 15), trial(3, '30cm-1', 30)];
const seed = flow => ({ 'lab-flow': flow || 'report', emTrials: JSON.stringify(TRIALS) });

async function newPage(browser, app, opt, store) {
    const ctx = await browser.newContext(Object.assign({}, opt || {}));
    await ctx.route('**/*', async route => {
        const u = new URL(route.request().url());
        if (u.hostname === 'script.google.com') {
            const req = route.request();
            const body = req.method() === 'POST' ? await app.post(req.postData() || '{}') : await app.get(Object.fromEntries(u.searchParams));
            return route.fulfill({ contentType: 'application/json', body: JSON.stringify(body), headers: { 'access-control-allow-origin': '*' } });
        }
        if (u.origin !== ORIGIN) return route.fulfill({ contentType: 'application/javascript', body: '' });   // gstatic · jsdelivr: 빈 파일
        const file = path.join(ROOT, decodeURIComponent(u.pathname));
        if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: '' });
        return route.fulfill({ contentType: TYPES[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
    });
    await ctx.addInitScript(() => { window.LAB_STORE_FAKE_URL = 'https://script.google.com/macros/s/FAKE_LAB_STORE/exec'; });
    await ctx.addInitScript(o => { try { if (!sessionStorage.getItem('seeded')) { Object.keys(o).forEach(k => localStorage.setItem(k, o[k])); sessionStorage.setItem('seeded', '1'); } } catch (e) { /* 무시 */ } }, store || {});
    const page = await ctx.newPage();
    const errors = [], dialogs = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', d => { dialogs.push(d.message()); d.accept(); });   // 기본 알림 창이 뜨면 적어 둠 (뜨지 않아야 함)
    return { ctx, page, errors, dialogs };
}
async function open(page, query) {
    await page.goto(ORIGIN + '/projects/em-induction.html' + (query || ''));
    await page.waitForFunction(() => window.ReportAI && ReportAI.current && document.querySelector('[data-lab]')._kitFrame);
    await settle(page);
}
const go = async (page, step) => { await page.click('nav.steps button[data-step="' + step + '"]'); await page.evaluate(() => window.scrollTo(0, 0)); await settle(page); };
const tabs = (page, step) => page.$$eval('.step-panel[data-step="' + step + '"] [data-subtabs] > nav.subtabs button', bs => bs.map(b => b.textContent.trim()));
const tab = async (page, step, i) => { await page.evaluate(o => { document.querySelectorAll('.step-panel[data-step="' + o.step + '"] [data-subtabs] > nav.subtabs button')[o.i].click(); window.scrollTo(0, 0); }, { step, i }); await settle(page); };
const box = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, sel);
const over = page => page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
const sideScroll = page => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const P = step => '.step-panel[data-step="' + step + '"] ';
// 변인 카드를 채움 (채워야 5 데이터가 열림)
async function fillVars(page) {
    const VC = '.rai-inline.rai-vc[data-sec="design"]';
    await go(page, 'procedure');
    await page.check(VC + ' input[data-vc="change"][value="speed"]');
    await page.check(VC + ' input[data-vc="predict"][value="up"]');
    await page.fill(VC + ' input[data-vc="val1"]', '5 cm 높이'); await page.fill(VC + ' input[data-vc="val2"]', '45 cm 높이');
    await settle(page);
}
// 시뮬레이션으로 2초 잼
async function measure(page) {
    await go(page, 'data');
    await page.click('#btnDemo');
    await page.fill('#duration', '2');
    await page.waitForTimeout(400);
    await page.click('#btnZero');
    await page.click('#btnRec');
    await page.waitForFunction(() => !document.querySelector('#btnSave').disabled, null, { timeout: 15000 });
    await settle(page);
}

test('전자기 유도 틀: 노트북 — 틀 약속 · 머리 한 줄 · 한 화면 · 두 칸과 작은 탭 · 표의 📈 는 그래프 탭으로', { skip: !chromium && 'playwright 없음', timeout: 180000 }, async () => {
    const browser = await chromium.launch(), app = loadLabStore();
    try {
        const { page, errors, dialogs } = await newPage(browser, app, { viewport: { width: 1366, height: 768 } }, seed());
        await open(page, '?device=laptop');
        assert.deepEqual(await page.evaluate(() => document.querySelector('[data-lab]')._kitFrame.problems), [], '틀 약속을 어긴 곳 없음');
        const head = await box(page, '.kit-head');
        assert.ok(head.h <= 64, '머리 한 줄: ' + head.h);
        assert.equal(await page.$('#class-bar-mount'), null, '수업 띠 자리는 틀이 만듦');

        // 1 목적: 목표 · 하는 일 왼쪽, 우리 생각 쓰는 칸 오른쪽
        await go(page, 'purpose');
        assert.equal(await over(page), 0, '1 목적 한 화면');
        const goal = await box(page, P('purpose') + '[data-key="goal"]'), ask = await box(page, P('purpose') + '[data-key="problem"]');
        assert.ok(ask.x > goal.r - 1, '쓰는 칸이 목표 오른쪽');
        // 2 이론: 탭 없이 두 단
        await go(page, 'theory');
        assert.equal(await over(page), 0, '2 이론 한 화면');
        assert.deepEqual(await tabs(page, 'theory'), [], '2 이론에는 작은 탭 없음');
        const tops = await page.$$eval(P('theory') + '.em-topic', els => els.map(e => Math.round(e.getBoundingClientRect().left)));
        assert.equal(tops.length, 5);
        assert.ok(tops[4] > tops[0] + 100, '이론 글이 두 단: ' + tops);
        await go(page, 'materials');
        assert.equal(await over(page), 0, '3 준비물 한 화면');
        // 4 과정: 변인 카드 옆에 과정(작은 탭 다섯). 변인 카드가 화면보다 조금 길어 그만큼만 넘침
        await fillVars(page);
        assert.deepEqual(await tabs(page, 'procedure'), ['회로', '연결 순서', '스케치', '검증', '측정']);
        const vars = await box(page, P('procedure') + '[data-key="vars"]'), order = await box(page, P('procedure') + '[data-key="order"]');
        assert.ok(order.x > vars.r - 1, '과정이 변인 카드 오른쪽');
        for (let i = 0; i < 5; i++) { await tab(page, 'procedure', i); const o = await over(page); assert.ok(o <= 40, '4 과정 탭 ' + (i + 1) + ' 넘침 ' + o); assert.ok((await box(page, P('procedure') + '[data-key="order"]')).b <= 699, '과정 카드는 한 화면 안'); }
        assert.match(await page.textContent(P('procedure') + '.tab-panel:not([hidden])'), /측정 시작/);

        // 5 데이터: 연결 · 설정 · 지금 값(왼쪽) | 측정 그래프(오른쪽), 조 공유 칸은 왼쪽 아래 — 재고 난 뒤에도 한 화면
        await measure(page);
        assert.equal(await over(page), 0, '5 데이터 한 화면');
        const con = await box(page, P('data') + '[data-key="connect"]'), rec = await box(page, P('data') + '[data-key="record"]'), share = await box(page, '#share-mount');
        assert.ok(rec.x > con.r - 1, '측정 그래프가 오른쪽');
        assert.ok(share.y > con.b - 1 && share.x < rec.x, '조 공유 칸은 왼쪽 칸 아래');
        for (const id of ['#turns', '#btnZero', '#rV', '#chart']) assert.ok((await box(page, id)).b <= 699, id + ' 가 첫 화면에');
        assert.match(await page.textContent('#recInfo'), /샘플/);

        // 6 결과: ① 그래프 옆에 분석 값, ② 비교 표. 📈 를 누르면 ① 탭으로 가서 그 측정을 보임
        await go(page, 'result');
        assert.deepEqual(await tabs(page, 'result'), ['① 그래프 · 분석', '② 측정 비교']);
        assert.equal(await over(page), 0, '6 결과 ① 한 화면');
        const cv = await box(page, '#chartResult'), res = await box(page, '#results');
        assert.ok(res.x > cv.r - 1 && cv.h >= 200, '그래프 옆에 분석 값');
        assert.match(await page.textContent('#results'), /양\(\+\) 넓이/);
        await tab(page, 'result', 1);
        assert.equal(await over(page), 0, '6 결과 ② 한 화면');
        assert.equal(await page.$$eval('#trials tr', r => r.length), 3);
        assert.equal(await page.isVisible('#chartResult'), false);
        await page.click('#trials tr:nth-child(2) button[title="이 측정의 그래프 보기"]');
        await settle(page);
        assert.equal(await page.isVisible('#chartResult'), true, '📈 를 누르면 그래프 탭이 열림');
        assert.match(await page.textContent('#viewTitle'), /15cm-1/);

        // 7 결론: 보고서 왼쪽, 분석 질문 · 점검(작은 탭) 오른쪽
        await go(page, 'conclusion');
        assert.deepEqual(await tabs(page, 'conclusion'), ['분석 질문', '점검 · 오차']);
        const rep = await box(page, '#report-ai'), rev = await box(page, P('conclusion') + '[data-key="review"]');
        assert.ok(rev.x > rep.r - 1, '보고서가 왼쪽');
        assert.deepEqual(errors, []);
        assert.deepEqual(dialogs, [], '기본 알림 창 없음');
    } finally { await browser.close(); }
});

test('전자기 유도 틀: 노트북 가설연역 — 탐구 문제 · 가설 칸이 옆에, 가설 설정은 한 화면', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const browser = await chromium.launch(), app = loadLabStore();
    try {
        const { page, errors } = await newPage(browser, app, { viewport: { width: 1366, height: 768 } }, seed('hd'));
        await open(page, '?device=laptop');
        await go(page, 'problem');
        const goal = await box(page, P('purpose') + '[data-key="goal"]'), ask = await box(page, P('purpose') + '[data-key="problem"]');
        assert.ok(ask && ask.h > 60 && ask.x > goal.r - 1, '탐구 문제 칸이 목적 오른쪽');
        await go(page, 'hypothesis');
        const th = await box(page, P('theory') + '[data-key="theory"]'), hy = await box(page, P('theory') + '[data-key="hypothesis"]');
        assert.ok(hy && hy.h > 60 && hy.x > th.r - 1, '가설 칸이 이론 오른쪽');
        assert.equal(await over(page), 0, '② 가설 설정 한 화면');
        await go(page, 'design');
        assert.equal(await page.isVisible('.rai-inline.rai-vc[data-sec="design"]'), true, '③ 탐구 설계에 변인 카드');
        assert.deepEqual(errors, []);
    } finally { await browser.close(); }
});

test('전자기 유도 틀: 태블릿 — 측정 삭제는 묻지 않고 지운 뒤 되돌리기 (기본 알림 창 없음)', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const browser = await chromium.launch(), app = loadLabStore();
    try {
        const { page, errors, dialogs } = await newPage(browser, app, Object.assign({}, devices['Galaxy Tab S4 landscape']), seed());
        await open(page, '?device=tablet');
        await fillVars(page);
        await go(page, 'data');
        assert.equal(await page.isVisible('#tabletWarn'), true, '태블릿 안내');
        await go(page, 'result');
        await tab(page, 'result', 1);
        const names = () => page.$$eval('#trials tr td:first-child', tds => tds.map(td => td.textContent.trim()));
        assert.deepEqual(await names(), ['5cm-1', '15cm-1', '30cm-1']);
        await page.click('#trials tr:nth-child(2) button.rec');
        await page.waitForSelector(".kit-notice:has-text(\"'15cm-1' 측정을 지웠어요\")");
        assert.deepEqual(await names(), ['5cm-1', '30cm-1']);
        assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('emTrials')).length), 2, '지운 것이 저장됨');
        await page.click('.kit-notice button:has-text("되돌리기")');
        assert.deepEqual(await names(), ['5cm-1', '15cm-1', '30cm-1'], '같은 자리로 되돌아옴');
        assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('emTrials'))[1].name), '15cm-1');
        assert.deepEqual(errors, []);
        assert.deepEqual(dialogs, [], '기본 알림 창 없음');
    } finally { await browser.close(); }
});

test('전자기 유도 틀: 폰 — 모든 단계 · 작은 탭에서 가로 스크롤 없음', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const browser = await chromium.launch(), app = loadLabStore();
    try {
        const { page, errors } = await newPage(browser, app, Object.assign({}, devices['iPhone 13']), seed());
        await open(page, '?device=phone');
        await fillVars(page);
        for (const step of ['purpose', 'theory', 'materials', 'procedure', 'data', 'result', 'conclusion']) {
            await go(page, step);
            assert.ok(await sideScroll(page) <= 0, step + ' 가로 스크롤 없음');
            const n = (await tabs(page, step)).length;
            for (let i = 1; i < n; i++) { await tab(page, step, i); assert.ok(await sideScroll(page) <= 0, step + ' 탭 ' + (i + 1) + ' 가로 스크롤 없음'); }
        }
        const nav = await box(page, P('procedure') + 'nav.subtabs');
        await go(page, 'procedure');
        assert.ok((await box(page, P('procedure') + 'nav.subtabs')).h <= 120, '작은 탭 줄은 두 줄 안: ' + JSON.stringify(nav));
        assert.deepEqual(errors, []);
    } finally { await browser.close(); }
});
