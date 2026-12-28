// 말루스 법칙 실험을 실험 틀(js/kit/frame.js)로 옮긴 뒤의 화면 시험 (리빌딩 4단계, Playwright · 가짜 저장소)
//  ① 노트북 7단계: 틀 약속을 어긴 곳 없음 · 머리 한 줄 · 1~6 단계는 스크롤 없이 한 화면 (4 과정 · 6 결과는 작은 탭마다) ·
//     6 결과의 ② 모델 비교는 표 | 모델 그래프 | 잔차 그래프, ③ 정규화는 그래프 셋이 옆으로 — 탭을 열면 그 탭의 그래프가 그려져 있음 ·
//     7 결론은 보고서 왼쪽 · 결론 쓰기와 📤 내기(작은 탭) 오른쪽
//  ② 노트북 가설연역: ① 탐구 문제 칸은 목적 오른쪽, ② 가설 칸은 이론 오른쪽 — 이론의 작은 탭을 옮겨도 그대로, ③ 탐구 설계 칸은 순서 아래
//  ③ 태블릿: 5 데이터에서 카메라 화면 · 지금 값 · ✅ 측정 기록 단추가 한 화면에. 한 줄 삭제 → ↶ 되돌리기, 결측 사유는 공통 팝업(빈칸이면 안 닫힘),
//     모두 지우기는 공통 팝업 뒤 되돌리기 — 기본 알림 창은 한 번도 뜨지 않음
//  ④ 폰: 가로 스크롤 없음, 예측 없이 측정을 시작하려 하면 공통 팝업으로 물음
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadLabStore } = require('./fake-lab-store.cjs');
const { settle } = require('./ui-settle.cjs');
let chromium = null, devices = null; try { ({ chromium, devices } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }

const ROOT = path.join(__dirname, '..');
const ORIGIN = 'https://lab.test';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml' };
// 회차 셋: 0~180° 15° 간격 13점씩 (I = A cos²(θ − θ₀) + B, 회차마다 A · B · θ₀ 가 조금 다름)
const RUNS = [[0.90, 0.020, 3], [0.74, 0.035, -2], [0.82, 0.028, 5]];
const POINTS = [];
RUNS.forEach(([A, B, t0], r) => { for (let k = 0; k <= 12; k++) { const th = k * 15, n = ((k * 7 + r * 3) % 5 - 2) * 0.004;
    POINTS.push({ run: r + 1, theta: th, raw: +(A * Math.cos((th - t0) * Math.PI / 180) ** 2 + B + n).toFixed(4), sd: 0.002, sat: 0, ch: 'r', gamma: 'srgb', t: 1798000000000 + (r * 20 + k) * 4000 }); } });
const STATE = { points: POINTS, dark: null, ch: 'r', gamma: 'srgb', angle: '0', frames: '30', zoom: false, refPos: null, run: 3, models: ['cos2', 'cos'], residModel: 'cos2', normView: 'both', ext: {}, extFile: {}, share: null };
const NOTES = { normAnswer: '회차마다 가장 밝을 때와 어두울 때를 맞춰서 비교한다', normOpen: true, claim: '', evidence: '', reasoning: '' };
const seed = (flow, extra) => Object.assign({ 'lab-flow': flow || 'report', 'malus-law-v1': JSON.stringify(Object.assign({}, STATE, extra || {})), 'malus-law-notes-v1': JSON.stringify(NOTES) });

async function newPage(browser, app, opt, store) {
    const ctx = await browser.newContext(Object.assign({}, opt || {}));
    await ctx.route('**/*', async route => {
        const u = new URL(route.request().url());
        if (u.hostname === 'script.google.com') {
            const req = route.request();
            const body = req.method() === 'POST' ? await app.post(req.postData() || '{}') : await app.get(Object.fromEntries(u.searchParams));
            return route.fulfill({ contentType: 'application/json', body: JSON.stringify(body), headers: { 'access-control-allow-origin': '*' } });
        }
        if (u.origin !== ORIGIN) return route.fulfill({ contentType: 'application/javascript', body: '' });   // gstatic · jsdelivr (Firebase · QR): 빈 파일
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
    await page.goto(ORIGIN + '/projects/malus-law.html' + (query || ''));
    await page.waitForFunction(() => window.ReportAI && ReportAI.current && document.querySelector('[data-lab]')._kitFrame);
    await settle(page);
}
const go = async (page, step) => { await page.click('nav.steps button[data-step="' + step + '"]'); await page.evaluate(() => window.scrollTo(0, 0)); await settle(page); };
const tabs = (page, step) => page.$$eval('.step-panel[data-step="' + step + '"] [data-subtabs] > nav.subtabs button', bs => bs.map(b => b.textContent.trim()));
const tab = async (page, step, i) => { await page.evaluate(o => { document.querySelectorAll('.step-panel[data-step="' + o.step + '"] [data-subtabs] > nav.subtabs button')[o.i].click(); window.scrollTo(0, 0); }, { step, i }); await settle(page); };
const box = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, sel);
const over = page => page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
const sideScroll = page => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
// 그래프가 그려졌는지: 캔버스에 흰색 · 투명이 아닌 점이 충분히 있음
const drawn = (page, id) => page.evaluate(i => {
    const c = document.getElementById(i); if (!c || !c.width || !c.height || !c.getClientRects().length) return 0;
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0;
    for (let k = 0; k < d.length; k += 16) if (d[k + 3] > 0 && (d[k] < 235 || d[k + 1] < 235 || d[k + 2] < 235)) n++;
    return n;
}, id);
const stored = page => page.evaluate(() => { const o = JSON.parse(localStorage.getItem('malus-law-v1')); return { n: o.points.length, ex: o.points.filter(p => p.excluded).length, reason: (o.points.find(p => p.excluded) || {}).reason || '' }; });

test('말루스 틀: 노트북 7단계 — 틀 약속 · 머리 한 줄 · 한 화면 · 작은 탭 안 그래프', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const app = loadLabStore(), browser = await chromium.launch();
    try {
        const L = await newPage(browser, app, { viewport: { width: 1366, height: 768 } }, seed('report'));
        const page = L.page;
        await open(page);
        assert.deepEqual(await page.evaluate(() => document.querySelector('[data-lab]')._kitFrame.problems), [], '틀 약속을 어긴 곳 없음');
        const head = await box(page, '.kit-head');
        assert.ok(head.h <= 64, '머리 한 줄: ' + head.h);
        assert.equal(await page.$('.wrap > a.back, #class-bar-mount'), null, '예전 뼈대(뒤로 가기 줄 · 수업 띠 자리)는 없음');
        assert.match(await page.textContent('.kit-head #device-switch'), /이 기기/, '기기 고르기는 머리 한 줄 안');

        // 1 ~ 6 단계: 노트북 한 화면 (4 과정 · 6 결과는 작은 탭마다)
        for (const step of ['purpose', 'theory', 'materials', 'procedure', 'data', 'result']) {
            await go(page, step);
            assert.ok(await over(page) <= 0, step + ' 한 화면: 넘친 높이 ' + await over(page));
            const names = await tabs(page, step);
            for (let i = 1; i < names.length; i++) { await tab(page, step, i); assert.ok(await over(page) <= 0, step + ' ' + names[i] + ' 한 화면: 넘친 높이 ' + await over(page)); }
            if (names.length) await tab(page, step, 0);
        }
        // 1 목적: 목적 왼쪽 | 우리 생각 쓰기 오른쪽
        await go(page, 'purpose');
        const goal = await box(page, '[data-key="purpose"]'), ask = await box(page, '[data-rai-slot="problem"]');
        assert.ok(ask.x >= goal.r - 1 && Math.abs(ask.y - goal.y) < 120, '우리 생각 쓰기는 목적 오른쪽');
        // 4 과정: 예측 · 계획 · 판단 기준(작은 탭) 왼쪽 | 순서 오른쪽, ① 예측 안은 고르기 | 그리기
        await go(page, 'procedure');
        assert.deepEqual(await tabs(page, 'procedure'), ['① 예측', '② 계획', '③ 판단 기준']);
        const tut = await box(page, '#tutorial-box'), order = await box(page, '[data-key="order"]');
        assert.ok(order.x >= tut.r - 1, '순서는 오른쪽 칸');
        const hyp = await box(page, '#hyp-list'), sk = await box(page, '#sketch');
        assert.ok(sk.x >= hyp.r - 1 && sk.w >= 300, '예상 그래프는 고르기 오른쪽: 폭 ' + sk.w);
        // 5 데이터: 노트북은 QR 카드만 (카메라 · 측정 카드는 숨김)
        await go(page, 'data');
        assert.equal(await page.isVisible('#phone-card'), true);
        assert.equal(await page.isVisible('#btn-cam'), false, '노트북에는 카메라 카드 없음');

        // 6 결과: 작은 탭 셋
        await go(page, 'result');
        assert.deepEqual(await tabs(page, 'result'), ['① 점검', '② 모델 비교', '③ 정규화']);
        assert.equal(await page.$$eval('#tbody tr', t => t.length), 39);
        await tab(page, 'result', 1);
        const tbl = await box(page, '#model-table-wrap'), cm = await box(page, '#chart-models'), cr = await box(page, '#chart-resid');
        assert.ok(cm.x >= tbl.r - 1 && cr.x >= cm.r - 1, '② 모델 비교: 표 | 모델 그래프 | 잔차 그래프');
        assert.ok(Math.abs(cm.b - cr.b) <= 4, '두 그래프의 아랫선이 맞음: ' + cm.b + ' / ' + cr.b);
        assert.ok(await drawn(page, 'chart-models') > 300 && await drawn(page, 'chart-resid') > 100, '탭을 열면 그래프가 그려져 있음');
        await tab(page, 'result', 2);
        const cb = await box(page, '#chart-before'), ca = await box(page, '#chart-after'), cl = await box(page, '#chart-line');
        assert.ok(ca.x >= cb.r - 1 && cl.x >= ca.r - 1 && Math.abs(cb.y - cl.y) <= 2, '③ 정규화: 전 | 후 | 직선 그래프가 옆으로');
        for (const id of ['chart-before', 'chart-after', 'chart-line']) assert.ok(await drawn(page, id) > 200, id + ' 그려짐');
        // 보기 고르기: '정규화 전' 만 → 후 그래프는 칸째로 숨고 남은 그래프가 넓어짐
        await page.click('#norm-view button[data-view="before"]');
        await settle(page);
        assert.equal(await page.isVisible('#chart-after'), false);
        assert.equal(await page.isVisible('#show-pred'), false, '겹쳐 보기 고르기도 후 그래프와 함께 숨음');
        const cb2 = await box(page, '#chart-before');
        assert.ok(cb2.w > cb.w + 100 && await drawn(page, 'chart-before') > 200, '남은 그래프가 넓어지고 다시 그려짐');
        await page.click('#norm-view button[data-view="both"]');

        // 7 결론: 보고서 왼쪽 | 결론 쓰기 · 내기(작은 탭) 오른쪽
        await go(page, 'conclusion');
        const rep = await box(page, '#report-ai'), write = await box(page, '[data-key="write"]');
        assert.ok(write.x >= rep.r - 1, '결론 전에 보기는 보고서 오른쪽');
        assert.deepEqual(await tabs(page, 'conclusion'), ['🔎 결론 전에', '📤 내기']);
        assert.equal(await page.locator('#cer-claim, #cer-evidence, #cer-reasoning').count(), 0, '결론은 보고서 한 곳에만');
        assert.match(await page.textContent('#rai-q-conclusion'), /주장[\s\S]*증거[\s\S]*추론과 한계/, '예전 칸의 물음은 보고서 결론 칸 위에');
        await tab(page, 'conclusion', 1);
        assert.equal(await page.isVisible('details.more-export'), true, '내기 탭에 다른 내보내기');
        assert.equal(await page.isVisible('#btn-send2'), false, '수업 없이 열면 선생님께 보내기 없음');
        for (const step of ['purpose', 'procedure', 'result', 'conclusion']) { await go(page, step); assert.ok(await sideScroll(page) <= 0, step + ' 가로 스크롤 없음'); }
        assert.deepEqual(L.errors, []); assert.deepEqual(L.dialogs, []);
    } finally { await browser.close(); }
});

test('말루스 틀: 노트북 가설연역 — 탐구 문제 · 가설 · 탐구 설계 쓰기 칸의 자리', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const app = loadLabStore(), browser = await chromium.launch();
    try {
        const L = await newPage(browser, app, { viewport: { width: 1366, height: 768 } }, seed('hd'));
        const page = L.page;
        await open(page);
        assert.equal(await page.evaluate(() => document.documentElement.classList.contains('flow-hd')), true);
        await go(page, 'problem');
        const goal = await box(page, '[data-key="purpose"]'), prob = await box(page, '[data-rai-slot="problem"]');
        assert.ok(prob && prob.h > 60 && prob.x >= goal.r - 1, '① 탐구 문제 칸은 목적 오른쪽');
        assert.ok(await over(page) <= 0, '① 한 화면');
        await go(page, 'hypothesis');
        const th = await box(page, '[data-key="theory"]'), hy = await box(page, '[data-rai-slot="hypothesis"]');
        assert.ok(hy && hy.h > 60 && hy.x >= th.r - 1, '② 가설 칸은 이론 오른쪽');
        const names = await tabs(page, 'theory');
        assert.deepEqual(names, ['편광', '말루스 법칙', '정규화', '카메라']);
        for (let i = 1; i < names.length; i++) { await tab(page, 'theory', i); assert.equal(await page.isVisible('[data-rai-slot="hypothesis"] textarea'), true, names[i] + ' 탭에서도 가설 칸이 보임'); }
        assert.ok(await over(page) <= 0, '② 한 화면');
        await go(page, 'design');
        const order = await box(page, '[data-key="order"]'), de = await box(page, '[data-rai-slot="design"]');
        assert.ok(de && de.h > 60 && Math.abs(de.x - order.x) < 4 && de.y >= order.b - 1, '③ 탐구 설계 칸은 순서 아래(오른쪽 칸)');
        assert.deepEqual(L.errors, []); assert.deepEqual(L.dialogs, []);
    } finally { await browser.close(); }
});

test('말루스 틀: 태블릿 — 카메라 · 지금 값 · 측정 기록이 한 화면, 지우기 · 결측은 공통 팝업과 되돌리기 (기본 알림 창 없음)', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const app = loadLabStore(), browser = await chromium.launch();
    try {
        const T = await newPage(browser, app, Object.assign({}, devices['Galaxy Tab S4 landscape']), seed('report'));
        const page = T.page;
        await open(page, '?device=tablet');
        assert.deepEqual(await page.evaluate(() => document.querySelector('[data-lab]')._kitFrame.problems), []);
        await go(page, 'data');
        const vh = await page.evaluate(() => innerHeight), bar = await box(page, '.step-panel[data-step="data"] .step-next');   // 아래에 붙어 있는 이전 · 다음 단추 줄
        const view = await box(page, '#view'), live = await box(page, '.live'), rec = await box(page, '#btn-record'), ang = await box(page, '#angle');
        assert.ok(view.y > 0 && live.b <= bar.y && rec.b <= bar.y, '카메라 화면 · 지금 값 · 측정 기록 단추가 아래 단추 줄 위에: ' + JSON.stringify({ vh, bar: bar.y, live: live.b, rec: rec.b }));
        assert.ok(rec.x >= view.r - 1 && ang.b <= rec.y + 1, '측정 칸은 카메라 오른쪽, 기록 단추는 각도 바로 아래');
        assert.equal(await page.isVisible('#phone-card'), false, '태블릿에는 QR 카드 없음');

        // 6 결과 ① 점검: 한 줄 삭제 → 바로 지우고 ↶ 되돌리기
        await go(page, 'result');
        const first = await page.textContent('#tbody tr:nth-child(2)');
        await page.click('#tbody tr:nth-child(2) button.danger');
        await page.waitForSelector('.kit-notice:has-text("1회차 15° 측정값을 삭제함")');
        assert.equal((await stored(page)).n, 38);
        await page.click('.kit-notice button:has-text("되돌리기")');
        await page.waitForFunction(() => document.querySelectorAll('#tbody tr').length === 39);
        assert.equal(await page.textContent('#tbody tr:nth-child(2)'), first, '제자리로 돌아옴');
        assert.equal((await stored(page)).n, 39);
        // 결측: 이유를 적는 팝업 — 학습 모드는 빈칸이면 닫히지 않음
        await page.click('#tbody tr:nth-child(3) button.secondary');
        await page.waitForSelector('.kit-popup:has-text("1회차 30° 를 결측 처리하는 이유")');
        await page.click('.kit-popup .kit-btn.primary');
        assert.match(await page.textContent('.kit-popup .kit-error'), /이유를 적어야/);
        assert.equal((await stored(page)).ex, 0);
        await page.fill('.kit-popup input', '측정 중 폰이 밀림');
        await page.click('.kit-popup .kit-btn.primary');
        await page.waitForSelector('.kit-popup', { state: 'detached' });
        assert.deepEqual(await stored(page), { n: 39, ex: 1, reason: '측정 중 폰이 밀림' });
        assert.match(await page.textContent('#tbody tr:nth-child(3)'), /측정 중 폰이 밀림[\s\S]*복원/);
        await page.click('#tbody tr:nth-child(3) button.secondary');   // 복원은 묻지 않음
        await page.waitForFunction(() => !document.querySelector('#tbody tr.excluded'));
        // 그만두면 그대로
        await page.click('#tbody tr:nth-child(3) button.secondary');
        await page.waitForSelector('.kit-popup');
        await page.click('.kit-popup button:has-text("그만두기")');
        await page.waitForSelector('.kit-popup', { state: 'detached' });
        assert.equal((await stored(page)).ex, 0);
        // 모두 지우기: 팝업에서 그만두면 그대로, 지우면 되돌리기 알림
        await page.click('#btn-clear');
        await page.waitForSelector('.kit-popup:has-text("측정 데이터를 모두 지울까?")');
        assert.match(await page.textContent('.kit-popup'), /39개/);
        await page.click('.kit-popup button:has-text("그만두기")');
        await page.waitForSelector('.kit-popup', { state: 'detached' });
        assert.equal((await stored(page)).n, 39);
        await page.click('#btn-clear');
        await page.click('.kit-popup .kit-btn.danger:has-text("모두 지우기")');
        await page.waitForSelector('.kit-notice:has-text("측정값 39개를 지움")');
        assert.equal((await stored(page)).n, 0);
        await page.click('.kit-notice button:has-text("되돌리기")');
        await page.waitForFunction(() => document.querySelectorAll('#tbody tr').length === 39);
        assert.equal((await stored(page)).n, 39);
        assert.equal(await page.textContent('#run-label'), '3회차', '회차 번호도 돌아옴');
        assert.deepEqual(T.errors, []); assert.deepEqual(T.dialogs, [], '기본 알림 창은 뜨지 않음');
    } finally { await browser.close(); }
});

test('말루스 틀: 폰 — 가로 스크롤 없음, 예측 없이 시작하면 공통 팝업으로 물음', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const app = loadLabStore(), browser = await chromium.launch();
    try {
        const P = await newPage(browser, app, Object.assign({}, devices['iPhone 13']), seed('report'));
        const page = P.page;
        await open(page, '?device=phone');
        assert.deepEqual(await page.evaluate(() => document.querySelector('[data-lab]')._kitFrame.problems), []);
        for (const step of ['purpose', 'theory', 'materials', 'procedure', 'data', 'result', 'conclusion']) {
            await go(page, step);
            assert.ok(await sideScroll(page) <= 0, step + ' 가로 스크롤: ' + await sideScroll(page));
            const names = await tabs(page, step);
            for (let i = 1; i < names.length; i++) { await tab(page, step, i); assert.ok(await sideScroll(page) <= 0, step + ' ' + names[i] + ' 가로 스크롤'); }
            if (names.length) {
                const nav = await box(page, '.step-panel[data-step="' + step + '"] [data-subtabs] > nav.subtabs');
                assert.ok(nav.h <= 64, step + ' 작은 탭 이름은 한 줄: ' + nav.h);
                await tab(page, step, 0);
            }
        }
        // 4 과정 ③ 판단 기준의 '이 계획으로 측정 시작': 예측이 없으면 팝업으로 물음
        await go(page, 'procedure');
        await tab(page, 'procedure', 2);
        await page.click('#btn-plan-start');
        await page.waitForSelector('.kit-popup:has-text("아직 예측을 하지 않음")');
        await page.click('.kit-popup button:has-text("예측하러 가기")');
        await page.waitForSelector('.kit-popup', { state: 'detached' });
        assert.equal(await page.getAttribute('nav.steps button[data-step="procedure"]', 'aria-selected'), 'true', '그만두면 4 과정에 그대로');
        await page.click('#btn-plan-start');
        await page.click('.kit-popup button:has-text("예측 없이 시작")');
        await page.waitForFunction(() => document.querySelector('nav.steps button[data-step="data"]').getAttribute('aria-selected') === 'true');
        assert.match(await page.textContent('#plan-banner'), /내 계획/);
        assert.deepEqual(P.errors, []); assert.deepEqual(P.dialogs, []);
    } finally { await browser.close(); }
});
