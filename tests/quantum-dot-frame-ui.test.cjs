// 탄소 양자점 실험을 실험 틀(js/kit/frame.js)로 옮긴 뒤의 화면 시험 (리빌딩 4단계, Playwright · 가짜 저장소)
//  ① 노트북: 틀 약속을 어긴 곳 없음 · 머리 한 줄 · 1 목적(그림 | 우리 생각) · 7 결론(보고서 | 예상 ↔ 결과)이 두 칸 · 그래프 둘은 공통 그래프
//  ② 태블릿 가로: 카메라 왼쪽 · 기록 칸 오른쪽, '📸 기록' 단추가 스크롤 없이 한 화면에 (전에는 카메라가 화면을 다 차지해 아래로 밀렸음)
//  ③ 이 기기에서 잰 시료: 카드 줄(형광 색 점) → 자세히 팝업 → 이 시료 지우기 → ↶ 되돌리기, 보정 지우기도 팝업으로 — 기본 알림 창은 한 번도 뜨지 않음
//  ④ 노트북 QR 로 연 폰 화면: 단계 탭 · 단추 줄 · 진행 방법 고르기 없이 측정만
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
const QR = 'window.qrcode=function(){return{addData(){},make(){},createSvgTag(){return "<svg viewBox=\\"0 0 10 10\\"></svg>"}}};';
const PLAN = '[바꿀 것] 가열 시간\n[바꿀 값] 60초 → 300초\n[예상] 길어진다 (빨강 쪽으로)\n[까닭] 오래 가열하면 알갱이가 커질 것 같아서';

async function newPage(browser, app, opt, store) {
    const ctx = await browser.newContext(Object.assign({}, opt || {}));
    const asked = [];   // 페이지가 부른 바깥 스크립트 주소
    await ctx.route('**/*', async route => {
        const u = new URL(route.request().url());
        if (u.hostname === 'script.google.com') {
            const req = route.request();
            const body = req.method() === 'POST' ? await app.post(req.postData() || '{}') : await app.get(Object.fromEntries(u.searchParams));
            return route.fulfill({ contentType: 'application/json', body: JSON.stringify(body), headers: { 'access-control-allow-origin': '*' } });
        }
        if (/cdn\.jsdelivr|cdnjs/.test(u.hostname)) { asked.push(u.href); return route.fulfill({ contentType: 'application/javascript', body: /qrcode/.test(u.pathname) ? QR : '' }); }
        if (u.origin !== ORIGIN) return route.abort();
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
    return { ctx, page, errors, dialogs, asked };
}
const grid = peak => Array.from({ length: 186 }, (_, i) => { const nm = 380 + i * 2; return nm < 400 || nm > 700 ? null : Math.round(Math.exp(-0.5 * Math.pow((nm - peak) / 30, 2)) * 1000) / 1000; });
const sample = (no, heatS, peak, extra) => Object.assign({ no, at: '2026-12-22T01:0' + no + ':00Z', heatS, citric: 1, urea: 1, water: 10, dilution: '1:10', light: '365 nm', memo: '',
    photo: { r: 80, g: 200, b: 255, lambda: peak, Y: 0.4, clip: 0 }, spec: { peakPx: 100, peakNm: peak, fwhmNm: 60, clip: 0, grid: grid(peak) }, cam: { exposureMs: 20, iso: 200, locked: true } }, extra || {});
const seed = extra => Object.assign({ 'lab-flow': 'report', 'quantum-dot-v1': JSON.stringify({ samples: [sample(1, 60, 452), sample(2, 180, 487), sample(3, 300, 506)] }) }, extra || {});
const go = async (page, step) => { await page.click('nav.steps button[data-step="' + step + '"]'); await settle(page); };
const box = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, sel);
const samplesNow = page => page.evaluate(() => JSON.parse(localStorage.getItem('quantum-dot-v1')).samples.map(s => s.no));

test('양자점 틀: 노트북 — 틀 약속 · 머리 한 줄 · 두 칸 · 공통 그래프', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const app = loadLabStore(), browser = await chromium.launch();
    try {
        const L = await newPage(browser, app, { viewport: { width: 1366, height: 768 } }, seed());
        const page = L.page;
        await page.goto(ORIGIN + '/projects/quantum-dot.html');
        await page.waitForFunction(() => window.ReportAI && ReportAI.current && document.querySelector('[data-lab]')._kitFrame);
        assert.deepEqual(await page.evaluate(() => document.querySelector('[data-lab]')._kitFrame.problems), [], '틀 약속을 어긴 곳 없음');
        assert.equal(await page.evaluate(() => document.querySelectorAll('[data-lab] [data-block]').length), 23, '블록 23개');
        // 머리는 한 줄: ← 메인 · 제목 · 기기 고르기 · 진행 방법
        const head = await box(page, '.kit-head');
        assert.ok(head.h <= 64, '머리 한 줄 ' + head.h + 'px');
        assert.equal(await page.isVisible('.kit-head #device-switch select'), true, '기기 고르기는 머리 안');
        assert.equal(await page.locator('nav.steps').count(), 1, '단계 탭은 틀이 그린 하나');
        assert.equal(await page.locator('.step-panel:not([hidden]) > .step-next').count(), 1, '이전 · 다음 단추 줄 하나');
        // 1 목적: 왼쪽 그림 · 오른쪽 우리 생각 — 노트북 한 화면에 (스크롤 없음)
        await go(page, 'purpose');
        const look = await box(page, '.qd-look'), ask = await box(page, '[data-step="purpose"] .rai-inline[data-sec="problem"]');
        assert.ok(ask.x >= look.r - 1 && Math.abs(ask.y - look.y) < 8, '우리 생각 칸이 그림 오른쪽에 나란히');
        assert.equal(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), 0, '1 목적은 스크롤 없이 한 화면');
        // 2 이론: 7단계에서는 가설 쓰기 칸이 없으니 이론(작은 탭 여섯)이 온 폭을 씀
        await go(page, 'theory');
        assert.equal(await page.locator('[data-key="theory"] nav.subtabs button').count(), 6, '이론 작은 탭 여섯');
        assert.equal(await page.isVisible('[data-step="theory"] .lab-side'), false, '7단계: 오른쪽 칸은 접힘');
        const th = await box(page, '[data-key="theory"]');
        assert.ok(th.w > 1366 * 0.9, '7단계: 이론이 온 폭 ' + Math.round(th.w) + 'px');
        // 4 과정: 변인 카드 왼쪽 · 순서(작은 탭 넷) 오른쪽
        await page.evaluate(x => ReportAI.current.setSection('design', x), PLAN);
        await go(page, 'procedure');
        const vars = await box(page, '.rai-inline.rai-vc[data-sec="design"]'), order = await box(page, '[data-key="order"]');
        assert.ok(order.x >= vars.r - 1 && Math.abs(order.y - vars.y) < 2, '순서는 변인 카드 오른쪽, 윗선이 같음');
        assert.equal(await page.locator('[data-key="order"] nav.subtabs button').count(), 4, '과정 작은 탭 넷');
        // 6 결과: 그래프 둘은 공통 그래프(그래프 칸 블록), 나란히
        await go(page, 'result');
        await page.waitForFunction(() => { const a = LabChart.layout(document.getElementById('xy-chart')), b = LabChart.layout(document.getElementById('spec-chart')); return !!a && !!b && b.series.length === 3; }, null, { timeout: 5000 });
        assert.deepEqual(await page.evaluate(() => LabChart.layout(document.getElementById('xy-chart')).series.map(s => s.label)), ['이 기기', '최소제곱 직선']);
        const xy = await box(page, '[data-key="xy"]'), sp = await box(page, '[data-key="spectra"]');
        assert.ok(sp.x >= xy.r - 1 && Math.abs(sp.y - xy.y) < 8, '그래프 둘이 나란히');
        assert.match(await page.textContent('#tbody'), /시료 1[\s\S]*452\.0[\s\S]*시료 3[\s\S]*506\.0/);
        // 7 결론: 왼쪽 보고서 · 오른쪽 예상 ↔ 결과와 내는 곳, 보고서 항목 탭은 한 줄
        await go(page, 'conclusion');
        const rep = await box(page, '#report-ai'), cmp = await box(page, '[data-step="conclusion"] [data-rai-compare="design"]'), hand = await box(page, '.qd-hand');
        assert.ok(cmp.x >= rep.r - 1 && hand.x >= rep.r - 1, '예상 ↔ 결과 · 내는 곳은 보고서 오른쪽');
        const tabTops = await page.evaluate(() => [...document.querySelectorAll('#rai-tabs button')].filter(b => b.getClientRects().length).map(b => Math.round(b.getBoundingClientRect().top)));   // 지금 진행 방법에 있는 탭만
        assert.equal(tabTops.length, 8); assert.equal(new Set(tabTops).size, 1, '보고서 항목 탭 여덟 개가 한 줄');
        // 가설연역으로 바꿔도 틀 약속 그대로. ② 가설 설정: 이론 왼쪽 · 가설 쓰기 칸 오른쪽 — 이론의 어느 작은 탭을 봐도 쓰기 칸은 그대로 보임
        await page.click('.kit-head .flow-pick button[data-flow="hd"]');
        await settle(page);
        await go(page, 'hypothesis');
        for (const n of [0, 5]) {
            await page.locator('[data-key="theory"] nav.subtabs button').nth(n).click();
            await settle(page);
            const t2 = await box(page, '[data-key="theory"]'), hy = await box(page, '[data-step="theory"] .rai-inline[data-sec="hypothesis"]');
            assert.ok(hy && hy.w > 300 && hy.x >= t2.r - 1 && Math.abs(hy.y - t2.y) < 2, '가설 쓰기 칸이 이론 오른쪽에 윗선을 맞춰 나란히 (작은 탭 ' + (n + 1) + ') ' + JSON.stringify([t2, hy].map(b => b && [b.x, b.y, b.r, b.b].map(Math.round))));
            assert.ok(hy.b <= 768, '가설 쓰기 칸이 스크롤 없이 한 화면에');
        }
        assert.deepEqual(await page.evaluate(() => document.querySelector('[data-lab]')._kitFrame.problems), []);
        assert.equal(typeof await page.evaluate(() => window.Chart), 'undefined', 'Chart.js 를 불러오지 않음');
        assert.deepEqual(L.asked.filter(u => !/qrcode/.test(u)), [], 'QR 말고 바깥 스크립트를 부르지 않음');
        assert.deepEqual(L.errors, []); assert.deepEqual(L.dialogs, []);
    } finally { await browser.close(); }
});

test('양자점 틀: 태블릿 가로 — 카메라 왼쪽 · 기록 칸 오른쪽, 기록 단추가 한 화면에', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const app = loadLabStore(), browser = await chromium.launch();
    try {
        const T = await newPage(browser, app, devices['Galaxy Tab S4 landscape'], seed());
        const page = T.page;
        await page.goto(ORIGIN + '/projects/quantum-dot.html');
        await page.waitForFunction(() => window.ReportAI && ReportAI.current);
        await page.evaluate(x => ReportAI.current.setSection('design', x), PLAN);
        await go(page, 'data');
        assert.equal(await page.isVisible('.qd-measure'), true, '태블릿은 측정도 함');
        // 측정 도구가 조 공유 칸보다 먼저
        const meas = await box(page, '.qd-measure'), share = await box(page, '#share-mount');
        assert.ok(meas.y < share.y, '측정 탭이 조 공유 칸보다 위');
        for (const [tab, rec, boxSel] of [['color', '#btn-color', '#color-box'], ['spec', '#btn-spec', '#spec-box']]) {
            await page.click('#qdTabs button[data-tab="' + tab + '"]');
            await settle(page);
            await page.evaluate(() => { const e = document.getElementById('qdTabs'); window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 70); });   // 탭 줄을 단계 탭 바로 아래로
            await settle(page);
            const cam = await box(page, '#cam-card'), side = await box(page, boxSel), btn = await box(page, rec), next = await box(page, '.step-panel:not([hidden]) > .step-next');
            assert.ok(side.x >= cam.r - 1, tab + ': 기록 칸이 카메라 오른쪽');
            assert.ok(cam.w > side.w, tab + ': 카메라 칸이 더 넓음');
            assert.ok(btn.y > 0 && btn.b <= next.y, tab + ': 기록 단추가 단추 줄 위 화면 안에 (' + Math.round(btn.b) + ' ≤ ' + Math.round(next.y) + ')');
            const stage = await box(page, '#cam-card .stage');
            assert.ok(stage.b <= next.y, tab + ': 카메라 화면도 한 화면 안에');
        }
        // 다른 탭에서는 카메라 자리가 숨음
        await page.click('#qdTabs button[data-tab="sample"]');
        assert.equal(await page.isVisible('.qd-cams'), false);
        assert.deepEqual(T.errors, []); assert.deepEqual(T.dialogs, []);
    } finally { await browser.close(); }
});

test('양자점 틀: 잰 시료 카드 줄 — 자세히 · 지우기 · 되돌리기, 보정 지우기도 팝업 (기본 알림 창 없음)', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const app = loadLabStore(), browser = await chromium.launch();
    try {
        const cal = { a: 380, b: 0.5, n: 2, r2: 1, rmse: 0, at: '2026-12-22T00:00:00Z' };
        const P = await newPage(browser, app, devices['iPhone 13'], seed({ 'quantum-dot-cal-v1': JSON.stringify(cal) }));
        const page = P.page;
        await page.goto(ORIGIN + '/projects/quantum-dot.html');
        await page.waitForFunction(() => window.ReportAI && ReportAI.current);
        await page.evaluate(x => ReportAI.current.setSection('design', x), PLAN);
        await go(page, 'data');
        await page.click('#qdTabs button[data-tab="save"]');
        // 카드 줄: 시료 셋, 값 앞에 형광 색 점
        assert.equal(await page.locator('#mine-list .kit-run').count(), 3);
        assert.match(await page.textContent('#mine-list .kit-runs-title'), /이 기기에서 잰 시료\s*3개/);
        assert.match(await page.textContent('#mine-list .kit-run >> nth=1'), /시료 2 · 180초 · 1:1[\s\S]*487\s*nm/);
        assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#mine-list .kit-run .kit-run-dot')).backgroundColor), 'rgb(80, 200, 255)', '형광 색 점');
        assert.equal(await page.isVisible('#mine-mix'), false, '두 가지가 바뀐 시료가 없으면 고르는 칸도 없음');
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, '폰 가로 스크롤 없음');
        // 자세히 팝업: 이름이 폰에서 한 줄
        await page.click('#mine-list .kit-run >> nth=1');
        await page.waitForSelector('.kit-popup .kit-facts');
        const facts = await page.evaluate(() => [...document.querySelectorAll('.kit-popup .kit-facts dt')].map(dt => ({ t: dt.textContent, lines: Math.round(dt.getBoundingClientRect().height / parseFloat(getComputedStyle(dt).lineHeight)) })));
        assert.deepEqual(facts.map(f => f.t), ['가열 시간', '구연산 : 요소', '물 · 희석 · 빛', '형광 색', '분광 봉우리', 'E = hc/λ', '보정 밝기', '노출', '잰 때']);
        assert.deepEqual(facts.filter(f => f.lines > 1), [], '이름이 두 줄로 꺾이지 않음');
        assert.match(await page.textContent('.kit-popup'), /180 초[\s\S]*487\.0 nm · 반치폭 60 nm[\s\S]*2\.55 eV[\s\S]*🔒 고정/);
        // 이 시료 지우기 → 묻지 않고 지움 + ↶ 되돌리기
        await page.click('.kit-popup button:has-text("이 시료 지우기")');
        await page.waitForSelector('.kit-notice:has-text("시료 2를 지웠어요")');
        assert.deepEqual(await samplesNow(page), [1, 3]);
        assert.equal(await page.locator('#mine-list .kit-run').count(), 2);
        await page.click('.kit-notice button:has-text("되돌리기")');
        await page.waitForFunction(() => document.querySelectorAll('#mine-list .kit-run').length === 3);
        assert.deepEqual(await samplesNow(page), [1, 2, 3], '되돌리면 제자리(번호 순서)로');
        // 보정 지우기: 팝업으로 한 번 물음
        await page.click('#qdTabs button[data-tab="spec"]');
        await page.click('#cal-sum');
        assert.match(await page.textContent('#cal-sum'), /✅ 보정됨/);
        await page.click('#btn-cal-clear');
        await page.waitForSelector('.kit-popup:has-text("저장한 보정을 지울까요?")');
        await page.click('.kit-popup button:has-text("그만두기")');
        await page.waitForSelector('.kit-popup', { state: 'detached' });
        assert.notEqual(await page.evaluate(() => localStorage.getItem('quantum-dot-cal-v1')), null, '그만두면 그대로');
        await page.click('#btn-cal-clear');
        await page.click('.kit-popup .kit-btn.danger:has-text("지우기")');
        await page.waitForFunction(() => localStorage.getItem('quantum-dot-cal-v1') === null);
        assert.match(await page.textContent('#cal-sum'), /아직 안 함/);
        assert.deepEqual(P.dialogs, [], '기본 알림 창은 한 번도 뜨지 않음');
        assert.deepEqual(P.errors, []);
    } finally { await browser.close(); }
});

test('양자점 틀: 노트북 QR 로 연 폰 화면은 측정만 (단계 탭 · 단추 줄 · 진행 방법 없음)', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const app = loadLabStore(), browser = await chromium.launch();
    try {
        const L = await newPage(browser, app, { viewport: { width: 1366, height: 768 } }, seed());
        await L.page.goto(ORIGIN + '/projects/quantum-dot.html');
        await L.page.waitForFunction(() => window.ReportAI && ReportAI.current);
        await L.page.evaluate(x => ReportAI.current.setSection('design', x), PLAN);
        await go(L.page, 'data');
        assert.equal(await L.page.isVisible('.qd-measure'), false, '노트북에는 측정 없음');
        const link = await (await L.page.waitForSelector('#phone-card a[href*="role=phone"]')).getAttribute('href');
        const P = await newPage(browser, app, devices['iPhone 13'], {});
        await P.page.goto(new URL(link, ORIGIN + '/projects/').href);
        await P.page.waitForFunction(() => document.body.classList.contains('qd-phone') && document.querySelector('[data-lab]')._kitFrame);
        assert.deepEqual(await P.page.evaluate(() => document.querySelector('[data-lab]')._kitFrame.problems), []);
        for (const sel of ['nav.steps', '.step-panel[data-step="data"] > .step-next', '.kit-head .flow-pick', '#share-mount']) assert.equal(await P.page.isVisible(sel), false, sel + ' 은 폰 화면에 없음');
        assert.equal(await P.page.isVisible('.qd-measure #qdTabs'), true, '측정 탭');
        assert.equal(await P.page.isVisible('.step-panel[data-step="purpose"]'), false);
        assert.equal(await P.page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, '폰 가로 스크롤 없음');
        assert.deepEqual(P.errors, []); assert.deepEqual(L.errors, []);
    } finally { await browser.close(); }
});
