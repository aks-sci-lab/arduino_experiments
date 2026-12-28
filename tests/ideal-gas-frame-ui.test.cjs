// 이상기체 실험을 실험 틀(js/kit/frame.js)로 옮긴 뒤의 화면 시험 (리빌딩 4단계, Playwright · 가짜 저장소)
//  ① 노트북 7단계: 틀 약속을 어긴 곳 없음 · 머리 한 줄 · 1~3 단계는 스크롤 없이 한 화면 · 5 데이터는 기록 칸 왼쪽 · 센서 오른쪽, 표 옆에 그래프 ·
//     6 결과는 작은 탭 넷(탭을 옮기면 그 탭의 그래프가 그려져 있음) · 7 결론은 보고서 왼쪽 · 결론과 검토(작은 탭) 오른쪽
//     · 인쇄 칸은 이름만 받음(학번 칸 없음, 기기에 남아 있던 학번은 지움)
//  ② 노트북 가설연역: ① 탐구 문제 칸은 목표 오른쪽, ② 가설 칸은 이론 오른쪽 — 이론의 작은 탭을 옮겨도 가설 칸이 그대로 보임
//  ③ 기록 지우기: 한 줄 삭제 → ↶ 되돌리기, '실험 1 기록 지우기' · '모든 측정값 지우기'는 공통 팝업 — 기본 알림 창은 한 번도 뜨지 않음
//  ④ 폰: 가로 스크롤 없음, 6 결과의 작은 탭 이름이 두 줄을 넘지 않음, 새로 기록한 줄이 표 안에서 보임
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
const PLAN = '[바꿀 것] 용기 압력 P (실험 1 — 감압)\n[바꿀 값] 100 kPa → 60 kPa\n[예상] 커진다\n[까닭] 누르는 힘이 줄면 공기가 퍼질 것 같아서';
// 실험 1: 감압 8점 + 복귀 4점 (PV ≈ 2020 kPa·mL), 실험 2: 22 → 45 °C 24점
const BOYLE = [[20, 101.2], [22, 92.0], [24, 84.5], [26, 77.9], [28, 72.4], [30, 67.3], [33, 61.4], [36, 56.0], [32, 63.2, 'up'], [27, 75.1, 'up'], [23, 88.0, 'up'], [20, 101.0, 'up']]
    .map(([v, p, dir]) => ({ v, p, t: 22.4, dir: dir || 'down', src: 'hand' }));
const GAY = Array.from({ length: 24 }, (_, i) => { const t = 22 + i; return { at: 1798000000000 + i * 5000, t, p: +(70 * (t + 273.15) / 295.15 + (i % 3 - 1) * 0.04).toFixed(3), src: 'hand' }; });
const STATE = { tab: 'purpose', method: 'boyle', dir: 'down', setup: { vMax: '60', vStart: '20', dead: '0', vol: '1.2' }, boyle: BOYLE, gay: GAY, gInt: '5', extend: false,
    draft: { v: '', p: '', t: '', gp: '', gt: '' }, text: { hypo: '', result: '', concl: '', a1: '', a2: '', a3: '', a4: '', a5: '' }, student: { id: '', name: '', members: '' }, ext: {} };
const seed = (flow, extra) => Object.assign({ 'lab-flow': flow || 'report', 'ideal-gas-v1': JSON.stringify(Object.assign({}, STATE, extra || {})) });

async function newPage(browser, app, opt, store) {
    const ctx = await browser.newContext(Object.assign({}, opt || {}));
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
    await ctx.addInitScript(() => { window.LAB_STORE_FAKE_URL = 'https://script.google.com/macros/s/FAKE_LAB_STORE/exec'; });
    await ctx.addInitScript(o => { try { if (!sessionStorage.getItem('seeded')) { Object.keys(o).forEach(k => localStorage.setItem(k, o[k])); sessionStorage.setItem('seeded', '1'); } } catch (e) { /* 무시 */ } }, store || {});
    const page = await ctx.newPage();
    const errors = [], dialogs = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', d => { dialogs.push(d.message()); d.accept(); });   // 기본 알림 창이 뜨면 적어 둠 (뜨지 않아야 함)
    return { ctx, page, errors, dialogs };
}
async function open(page, plan) {
    await page.goto(ORIGIN + '/projects/ideal-gas.html');
    await page.waitForFunction(() => window.ReportAI && ReportAI.current && document.querySelector('[data-lab]')._kitFrame);
    if (plan !== false) await page.evaluate(p => ReportAI.current.setSection('design', p), PLAN);   // 변인 카드를 정해 5단계부터 열림
    await settle(page);
}
const go = async (page, step) => { await page.click('nav.steps button[data-step="' + step + '"]'); await page.evaluate(() => window.scrollTo(0, 0)); await settle(page); };
const box = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, sel);
const over = page => page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
const sideScroll = page => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
// 그래프가 그려졌는지: 캔버스에 흰색 · 투명이 아닌 점이 충분히 있음
const drawn = (page, id) => page.evaluate(i => {
    const c = document.getElementById(i); if (!c || !c.width || !c.height) return 0;
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0;
    for (let k = 0; k < d.length; k += 16) if (d[k + 3] > 0 && (d[k] < 235 || d[k + 1] < 235 || d[k + 2] < 235)) n++;
    return n;
}, id);
const stored = page => page.evaluate(() => { const o = JSON.parse(localStorage.getItem('ideal-gas-v1')); return { boyle: o.boyle.length, gay: o.gay.length }; });

test('이상기체 틀: 노트북 7단계 — 틀 약속 · 머리 한 줄 · 두 칸 · 작은 탭', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const app = loadLabStore(), browser = await chromium.launch();
    try {
        // 예전에 이 기기에 적어 둔 학번이 남아 있는 상태에서 시작 (학번은 받지 않음 — 읽지 않고 지움)
        const L = await newPage(browser, app, { viewport: { width: 1366, height: 768 } }, seed('report', { student: { id: '20105', name: '김하늘', members: '' } }));
        const page = L.page;
        await open(page);
        assert.deepEqual(await page.evaluate(() => document.querySelector('[data-lab]')._kitFrame.problems), [], '틀 약속을 어긴 곳 없음');
        assert.equal(await page.evaluate(() => document.querySelectorAll('[data-lab] [data-block]').length), 18, '블록 18개');
        const head = await box(page, '.kit-head');
        assert.ok(head.h <= 64, '머리 한 줄 ' + head.h + 'px');
        assert.equal(await page.locator('nav.steps').count(), 1, '단계 탭은 틀이 그린 하나');
        assert.equal(await page.locator('.step-panel:not([hidden]) > .step-next').count(), 1, '이전 · 다음 단추 줄 하나');
        assert.equal(await page.locator('.row.next').count(), 0, '예전 다음 단추 줄은 없음');
        // 1 목표: 왼쪽 목표 · 오른쪽 실험 전 예상, 스크롤 없이 한 화면
        await go(page, 'purpose');
        const goal = await box(page, '[data-key="goal"]'), guess = await box(page, '[data-key="guess"]');
        assert.ok(guess.x >= goal.r - 1, '실험 전 예상 칸이 목표 오른쪽');
        assert.equal(await over(page), 0, '1 목표는 스크롤 없이 한 화면');
        // 2 이론: 7단계에서는 가설 칸이 없어 오른쪽 칸이 접힘, 작은 탭 넷
        await go(page, 'theory');
        assert.equal(await page.locator('[data-key="theory"] > nav.subtabs button').count(), 4, '이론 작은 탭 넷');
        assert.equal(await page.isVisible('[data-step="theory"] .lab-side'), false, '7단계: 오른쪽 칸은 접힘');
        assert.equal(await over(page), 0, '2 이론은 스크롤 없이 한 화면');
        // 3 준비물: 왼쪽 표 · 오른쪽 우리 모둠 장치 값, 수량 칸이 한 줄
        await go(page, 'materials');
        const things = await box(page, '[data-key="things"]'), setup = await box(page, '[data-key="setup"]');
        assert.ok(setup.x >= things.r - 1 && Math.abs(setup.y - things.y) < 8, '장치 값 칸이 준비물 표 오른쪽에 나란히');
        assert.equal(await over(page), 0, '3 준비물은 스크롤 없이 한 화면');
        assert.ok(await page.evaluate(() => [...document.querySelectorAll('#mat-table tbody td:last-child')].every(td => { const r = document.createRange(); r.selectNodeContents(td); return r.getClientRects().length === 1; })), '수량 칸이 두 줄로 꺾이지 않음');
        // 4 과정: 왼쪽 변인 카드 · 오른쪽 실험 순서(작은 탭 다섯)
        await go(page, 'procedure');
        const vars = await box(page, '[data-step="procedure"] .rai-inline.rai-vc'), order = await box(page, '[data-key="order"]');
        assert.ok(order.x >= vars.r - 1, '실험 순서가 변인 카드 오른쪽');
        assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('[data-key="order"] > nav.subtabs button')].map(b => b.textContent)), ['역할', '장치', '실험 1', '실험 2', '주의']);
        // 5 데이터: 기록 칸 왼쪽 · 센서 오른쪽, 기록 단추가 한 화면에, 표 옆에 그래프, 조 공유 칸은 그 아래
        await go(page, 'data');
        const rec = await box(page, '[data-key="record"]'), sensor = await box(page, '[data-key="sensor"]');
        assert.ok(sensor.x >= rec.r - 1 && Math.abs(sensor.y - rec.y) < 8, '센서 칸이 기록 칸 오른쪽에 나란히');
        const add = await box(page, '#btn-add-boyle'), tbl = await box(page, '#box-boyle .tbl-wrap'), pv = await box(page, '#chart-pv');
        assert.ok(add.b <= 768 - 70, '기록 단추가 스크롤 없이 보임 (아래 ' + Math.round(add.b) + 'px)');
        assert.ok(pv.x >= tbl.r - 1 && pv.b <= 768 - 60, '기록 표 옆에 그래프, 그래프도 첫 화면에');
        assert.ok(await drawn(page, 'chart-pv') > 30, 'P–V 그래프가 그려짐');
        assert.ok((await box(page, '#share-mount')).y >= rec.b - 1, '조 공유 칸은 기록 칸 아래');
        assert.ok(await page.evaluate(() => { const d = document.querySelector('[data-key="record"] [data-del-b]'); const r = d.getBoundingClientRect(), w = d.closest('.tbl-wrap').getBoundingClientRect(); return r.right <= w.right + 1; }), '표의 삭제 단추가 잘리지 않음');
        // 실험 2 로 바꾸면 그 기록 칸과 그래프
        await page.click('label:has(input[name=method][value=gay])'); await settle(page);
        assert.equal(await page.isVisible('#box-boyle'), false);
        assert.ok(await drawn(page, 'chart-pt') > 30, 'P–t 그래프가 그려짐');
        await page.click('label:has(input[name=method][value=boyle])');
        // 6 결과: 작은 탭 넷. 실험 1 탭은 표 왼쪽 · 그래프 둘 나란히 오른쪽
        await go(page, 'result');
        const tabs = '[data-key="results"] > nav.subtabs button';
        assert.deepEqual(await page.evaluate(s => [...document.querySelectorAll(s)].map(b => b.textContent), tabs), ['실험 1 (보일)', '실험 2 (게이뤼삭)', '종합 · 정리', '💾 저장']);
        const t1 = await box(page, '#res-boyle-table'), c1 = await box(page, '#chart-pv2'), c2 = await box(page, '#chart-vinv');
        assert.ok(c1.x >= t1.r - 1 && c2.x >= c1.r - 1 && Math.abs(c1.y - c2.y) < 4, '표 · 그래프 1 · 그래프 2 가 나란히');
        assert.ok(await drawn(page, 'chart-pv2') > 30 && await drawn(page, 'chart-vinv') > 30, '실험 1 그래프 둘이 그려짐');
        assert.ok(await over(page) < 160, '6 결과 실험 1 탭은 거의 한 화면 (넘친 높이 ' + await over(page) + 'px)');
        assert.match(await page.textContent('#res-check'), /우리 조 점검/);
        // 탭을 옮기면 숨어 있던 그래프가 바로 그려져 있음
        await page.click(tabs + ':has-text("실험 2")'); await settle(page);
        assert.equal(await page.isVisible('#chart-pv2'), false);
        const pt = await box(page, '#chart-pt2');
        assert.ok(pt.w > 250 && await drawn(page, 'chart-pt2') > 30, '실험 2 탭의 그래프가 제 크기로 그려짐 (' + Math.round(pt.w) + 'px)');
        await page.check('#chk-extend'); await settle(page);
        assert.ok(await drawn(page, 'chart-pt2') > 30, '직선 연장을 켜도 그려짐');
        // 종합 · 정리: 종합 표 왼쪽 · 예상과 결과 + 결과 정리 오른쪽
        await page.click(tabs + ':has-text("종합")'); await settle(page);
        const comb = await box(page, '#res-comb'), tx = await box(page, '#tx-result');
        assert.ok(tx.x >= comb.r - 1, '결과 정리 칸이 종합 표 오른쪽');
        assert.equal(await page.isVisible('[data-step="result"] .rai-cmp'), true, '예상과 결과 견주기가 이 탭에');
        await page.click(tabs + ':has-text("저장")'); await settle(page);
        assert.equal(await page.isVisible('#btn-csv'), true);
        // 7 결론: 보고서 왼쪽 · 결론과 검토 오른쪽(작은 탭 둘)
        await go(page, 'conclusion');
        const rep = await box(page, '#report-ai'), wr = await box(page, '[data-key="write"]');
        assert.ok(wr.x >= rep.r - 1 && Math.abs(wr.y - rep.y) < 8, '결론과 검토 칸이 보고서 오른쪽에 나란히');
        const wt = '[data-key="write"] > nav.subtabs button';
        assert.deepEqual(await page.evaluate(s => [...document.querySelectorAll(s)].map(b => b.textContent), wt), ['요약', '📤 내기']);
        assert.equal(await page.isVisible('#concl-sum'), true);
        assert.equal(await page.isVisible('[data-key="write"] .rai-cmp'), true, '예상과 결과 견주기는 요약 아래');
        assert.equal(await page.locator('#tx-concl, [data-text="a1"]').count(), 0, '결론은 보고서 한 곳에만');
        assert.match(await page.textContent('#rai-q-conclusion'), /실험 목적 1~3[\s\S]*오차의 원인[\s\S]*개선 방법/);
        assert.match(await page.textContent('#rai-q-analysis'), /PV 는 일정했을까[\s\S]*절대 영도[\s\S]*이상기체/);
        assert.equal(await page.isVisible('#btn-print'), false, '인쇄 단추는 내기 탭에');
        await page.click(wt + ':has-text("내기")'); await settle(page);
        assert.equal(await page.isVisible('#btn-print'), true);
        assert.equal(await page.isVisible('#btn-send2'), false, '수업 없이 연 화면에는 선생님께 보내기 단추가 없음');
        // 인쇄 칸은 이름만 받음 — 학번 칸이 없고, 기기에 남아 있던 학번도 지워짐
        assert.equal(await page.locator('#st-id, [data-student="id"]').count(), 0, '학번 칸 없음');
        assert.doesNotMatch(await page.textContent('[data-key="write"]'), /학번/);
        assert.equal(await page.inputValue('#st-name'), '김하늘', '이름은 그대로');
        assert.equal(await page.evaluate(() => 'id' in (JSON.parse(localStorage.getItem('ideal-gas-v1')).student || {})), false, '저장돼 있던 학번을 지움');
        // 보고서 미리보기: 틀은 숨고 보고서만, 돌아오면 그 단계 그대로
        await page.click('#btn-print');
        await page.waitForSelector('#rv-body h2');
        assert.equal(await page.isVisible('main[data-lab]'), false, '미리보기에서는 틀이 숨음');
        assert.match(await page.textContent('#rv-body'), /실험 목적[\s\S]*준비물/);
        assert.match(await page.textContent('#rv-body'), /이름 김하늘/);
        assert.doesNotMatch(await page.textContent('#rv-body'), /학번|20105/, '인쇄용 보고서에 학번이 없음');
        await page.click('#rv-back'); await settle(page);
        assert.equal(await page.isVisible('[data-key="write"]'), true);
        assert.equal(await sideScroll(page), 0, '가로 스크롤 없음');
        assert.deepEqual(L.dialogs, [], '기본 알림 창은 뜨지 않음');
        assert.deepEqual(L.errors, []);
    } finally { await browser.close(); }
});

test('이상기체 틀: 노트북 가설연역 — 탐구 문제 · 가설 칸이 오른쪽 칸에, 이론 탭을 옮겨도 가설 칸이 보임', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const app = loadLabStore(), browser = await chromium.launch();
    try {
        const L = await newPage(browser, app, { viewport: { width: 1366, height: 768 } }, seed('hd'));
        const page = L.page;
        await open(page);
        assert.equal(await page.evaluate(() => document.documentElement.classList.contains('flow-hd')), true, '가설연역으로 열림');
        await page.click('nav.steps button[data-step="problem"]'); await settle(page);
        const goal = await box(page, '[data-key="goal"]'), ask = await box(page, '[data-step="purpose"] .rai-inline[data-sec="problem"]');
        assert.ok(ask && ask.w > 0 && ask.x >= goal.r - 1, '① 탐구 문제 칸이 목표 오른쪽');
        assert.equal(await over(page), 0, '① 은 스크롤 없이 한 화면');
        await page.click('nav.steps button[data-step="hypothesis"]'); await settle(page);
        const hy = '[data-step="theory"] .rai-inline[data-sec="hypothesis"]';
        const th = await box(page, '[data-key="theory"]');
        let h = await box(page, hy);
        assert.ok(h && h.w > 0 && h.x >= th.r - 1 && Math.abs(h.y - th.y) < 8, '② 가설 칸이 이론 오른쪽에 나란히');
        // 이론의 작은 탭을 끝까지 옮겨도 가설 칸은 탭 밖에 있어 그대로 보임 (탭 안에 들어가 숨던 일을 막음)
        for (const name of ['샤를 법칙', '상태 방정식', '최소제곱법']) {
            await page.click('[data-key="theory"] > nav.subtabs button:has-text("' + name + '")'); await settle(page);
            assert.equal(await page.isVisible(hy), true, name + ' 탭에서도 가설 칸이 보임');
        }
        assert.equal(await page.evaluate(s => !!document.querySelector(s).closest('.tab-panel'), hy), false, '가설 칸은 작은 탭 안에 있지 않음');
        // ⑥ 결론 도출: 가설 판정 칸은 보고서 위(왼쪽 칸)
        await page.evaluate(p => ReportAI.current.setSection('design', p), PLAN);
        await page.click('nav.steps button[data-step="conclude"]'); await settle(page);
        const vd = await box(page, '[data-step="conclusion"] .rai-inline[data-sec="verdict"]'), rep = await box(page, '#report-ai');
        assert.ok(vd && vd.w > 0 && rep && vd.b <= rep.y + 1, '가설 판정 칸이 보고서 위');
        assert.deepEqual(L.dialogs, []);
        assert.deepEqual(L.errors, []);
    } finally { await browser.close(); }
});

test('이상기체 틀: 기록 지우기 — 한 줄 삭제는 되돌리기, 모두 지우기는 공통 팝업 (기본 알림 창 없음)', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const app = loadLabStore(), browser = await chromium.launch();
    try {
        const L = await newPage(browser, app, { viewport: { width: 1366, height: 768 } }, seed());
        const page = L.page;
        await open(page);
        await go(page, 'data');
        // 한 줄 삭제 → 바로 지우고 알림의 ↶ 되돌리기로 제자리에
        const third = await page.evaluate(() => JSON.parse(localStorage.getItem('ideal-gas-v1')).boyle[2].v);
        await page.click('[data-del-b="2"]');
        await page.waitForSelector('.kit-notice:has-text("실험 1 3번 기록을 지움")');
        assert.equal((await stored(page)).boyle, 11);
        await page.click('.kit-notice button:has-text("되돌리기")');
        await page.waitForFunction(() => JSON.parse(localStorage.getItem('ideal-gas-v1')).boyle.length === 12);
        assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('ideal-gas-v1')).boyle[2].v), third, '지운 줄이 제자리로');
        // 실험 1 기록 지우기 → 팝업. 그만두면 그대로, 지우면 되돌리기 알림
        await page.click('#btn-clear-boyle');
        await page.waitForSelector('.kit-popup:has-text("실험 1 기록을 모두 지울까?")');
        assert.match(await page.textContent('.kit-popup'), /12점/);
        await page.click('.kit-popup button:has-text("그만두기")');
        await page.waitForSelector('.kit-popup', { state: 'detached' });
        assert.equal((await stored(page)).boyle, 12);
        await page.click('#btn-clear-boyle');
        await page.click('.kit-popup .kit-btn.danger:has-text("지우기")');
        await page.waitForSelector('.kit-notice:has-text("실험 1 기록을 지움")');
        assert.deepEqual(await stored(page), { boyle: 0, gay: 24 });
        assert.match(await page.textContent('#boyle-body'), /아직 기록이 없음/);
        await page.click('.kit-notice:has-text("실험 1 기록을 지움") button:has-text("되돌리기")');
        await page.waitForFunction(() => JSON.parse(localStorage.getItem('ideal-gas-v1')).boyle.length === 12);
        // 6 결과 → 💾 저장 → 모든 측정값 지우기
        await go(page, 'result');
        await page.click('[data-key="results"] > nav.subtabs button:has-text("저장")');
        await page.click('#btn-clear-all');
        await page.waitForSelector('.kit-popup:has-text("모든 측정값을 지울까?")');
        await page.click('.kit-popup .kit-btn.danger:has-text("모두 지우기")');
        await page.waitForSelector('.kit-notice:has-text("모든 측정값을 지움")');
        assert.deepEqual(await stored(page), { boyle: 0, gay: 0 });
        await page.click('.kit-notice:has-text("모든 측정값을 지움") button:has-text("되돌리기")');
        await page.waitForFunction(() => { const o = JSON.parse(localStorage.getItem('ideal-gas-v1')); return o.boyle.length === 12 && o.gay.length === 24; });
        assert.deepEqual(L.dialogs, [], '기본 알림 창은 한 번도 뜨지 않음');
        assert.deepEqual(L.errors, []);
    } finally { await browser.close(); }
});

test('이상기체 틀: 폰 — 가로 스크롤 없음 · 작은 탭 이름 두 줄 안 · 새로 기록한 줄이 표 안에서 보임', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const app = loadLabStore(), browser = await chromium.launch();
    try {
        const P = await newPage(browser, app, Object.assign({}, devices['iPhone 13']), seed());
        const page = P.page;
        await open(page);
        for (const st of ['purpose', 'theory', 'materials', 'procedure', 'data', 'result', 'conclusion']) {
            await go(page, st);
            assert.ok(await sideScroll(page) <= 0, st + ' 단계 가로 스크롤 없음');
        }
        // 좁은 화면의 순서: 5 데이터는 센서 → 기록 칸 → 조 공유, 7 결론은 결론과 검토 → 보고서 (옮기기 전과 같은 순서)
        await go(page, 'data');
        const s = await box(page, '[data-key="sensor"]'), r = await box(page, '[data-key="record"]'), sh = await box(page, '#share-mount');
        assert.ok(s.b <= r.y + 1 && r.b <= sh.y + 1, '센서 → 기록 칸 → 조 공유 순서');
        // 새로 기록한 줄(13번째)이 표 안에서 보임 — 표는 표 안에서만 스크롤
        await page.fill('#in-v', '21'); await page.fill('#in-p', '96.3'); await page.fill('#in-t', '22.4'); await page.click('#btn-add-boyle');
        await settle(page);
        assert.ok(await page.evaluate(() => { const row = document.getElementById('boyle-body').rows[12], w = row.closest('.tbl-wrap'); const a = row.getBoundingClientRect(), b = w.getBoundingClientRect(); return a.bottom <= b.bottom + 1 && a.top >= b.top - 1; }), '방금 기록한 줄이 표 안에 보임');
        await go(page, 'result');
        const hs = await page.evaluate(() => [...document.querySelectorAll('[data-key="results"] > nav.subtabs button')].map(b => Math.round(b.getBoundingClientRect().height)));
        assert.ok(hs.every(h => h <= 60), '작은 탭 이름이 두 줄을 넘지 않음 (' + hs.join(', ') + ')');
        await go(page, 'conclusion');
        const wr = await box(page, '[data-key="write"]'), rep = await box(page, '#report-ai');
        assert.ok(wr.b <= rep.y + 1, '결론과 검토가 보고서보다 먼저');
        assert.deepEqual(P.dialogs, []);
        assert.deepEqual(P.errors, []);
    } finally { await browser.close(); }
});
