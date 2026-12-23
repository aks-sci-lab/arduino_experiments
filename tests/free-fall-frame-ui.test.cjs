// 자유낙하 실험을 실험 틀(js/kit/frame.js)로 옮긴 뒤의 화면 시험 (리빌딩 4단계, Playwright · 가짜 저장소)
//  ① 노트북 7단계: 틀 약속을 어긴 곳 없음 · 머리 한 줄 · 1 · 2 · 3 단계는 스크롤 없이 한 화면 · 2 이론은 탭 없이 여러 단 ·
//     4 과정은 변인 카드 옆에 작은 탭 다섯 · 5 데이터는 탭 없이 QR 카드 | 측정값 표(찍기 · 점 찍기는 없음) ·
//     6 결과는 그래프 · 맞춤 왼쪽 | 회차 표 오른쪽, 회차 삭제는 묻지 않고 지운 뒤 되돌리기(같은 자리로) · 7 결론은 보고서 왼쪽
//  ② 노트북 가설연역: ① 탐구 문제 칸은 목적 오른쪽, ② 가설 칸은 이론 오른쪽(한 화면), ③ 에 변인 카드
//  ③ 태블릿(가로): 5 데이터는 작은 탭 ① 찍기 · ② 점 찍기 · ③ 표 · 사진. 장면이 준비되면 ②, 합성하면 ③ 으로 저절로 넘어감.
//     장면과 프레임 줄이 첫 화면에 다 보임 · ↩️ 취소 · 🗑️ 초기화가 보임 · 초기화는 묻지 않고 지운 뒤 되돌리기
//  ④ 노트북의 QR 로 연 폰: 카메라 켜기가 첫 화면에, '고른 회차 보내기' 띠는 ③ 사진 · 보내기 안에(보내기 단추가 회차 목록보다 먼저)
//  ⑤ 폰: 모든 단계 · 작은 탭에서 가로 스크롤 없음, 회차 표 첫 칸 글자가 세로로 서지 않음
//  장면은 카메라 없이 프레임 그림을 넣어 만든다(tests/accelerometer-ui-helpers.cjs 의 fakeFrames) — 카메라로 찍는 길은 free-fall-camera-ui 가 봄
const test = require('node:test');
const assert = require('node:assert/strict');
const { settle } = require('./ui-settle.cjs');
const { loadLabStore, chromium, devices, servers, open, overflow, smallButtons, fakeFrames, setMm, reopenPick, pickFit, tapFall } = require('./accelerometer-ui-helpers.cjs');

// 저장한 회차 넷: ① 골프공 두 번, ② 탁구공 두 번 (60 fps, 점 10개, y = ½ g t² mm)
function rowsOf(g, seed) {
    let z = seed; const rnd = () => { z = (z * 1103515245 + 12345) % 2147483648; return z / 2147483648 - 0.5; };
    const rows = [];
    for (let i = 0; i < 10; i++) { const t = i / 60, tt = t + 0.05; rows.push({ t: +t.toFixed(4), x: +(rnd() * 2).toFixed(2), y: +(0.5 * g * 1000 * (tt * tt - 0.0025) + rnd() * 1.5).toFixed(2) }); }
    return rows;
}
const RUNS = [[9.81, 1, '골프공'], [9.74, 1, '골프공'], [9.48, 2, '탁구공'], [9.52, 2, '탁구공']].map(([g, val, nm], i) => ({
    id: 'vtest' + i + 'f', num: i + 1, title: (i + 1) + '회 자유낙하', at: '2026-12-22T01:0' + i + ':00.000Z', mode: 'free-fall', rows: rowsOf(g, 11 + i * 7), mmPerPx: 10, fps: 60,
    fit: { g, r2: 0.9995 - i * 0.0002, errPct: Math.abs(g - 9.8) / 9.8 * 100 }, val, valName: nm }));
const seed = (flow, runs) => ({ 'lab-flow': flow || 'report', 'free-fall:runs': JSON.stringify(runs === undefined ? RUNS : runs) });

async function newPage(browser, S, opt, store, errors, name) {
    const { ctx, page } = await open(browser, S, opt, name || 'P', errors);
    await ctx.addInitScript(o => { try { if (!sessionStorage.getItem('seeded')) { Object.keys(o).forEach(k => localStorage.setItem(k, o[k])); sessionStorage.setItem('seeded', '1'); } } catch (e) { /* 무시 */ } }, store || {});
    const dialogs = [];
    page.on('dialog', d => { dialogs.push(d.message()); d.accept(); });   // 기본 알림 창이 뜨면 적어 둠 (뜨지 않아야 함)
    return { ctx, page, dialogs };
}
async function load(page, url) {
    await page.goto(url);
    await page.waitForFunction(() => document.readyState === 'complete' && window.ReportAI && ReportAI.current && document.querySelector('[data-lab]')._kitFrame);
    await settle(page);
}
const go = async (page, step) => { await page.click('nav.steps button[data-step="' + step + '"]'); await page.evaluate(() => window.scrollTo(0, 0)); await settle(page); };
const tabs = (page, step) => page.$$eval('.step-panel[data-step="' + step + '"] [data-subtabs] > nav.subtabs button', bs => bs.map(b => b.textContent.trim()));
const tab = async (page, step, i) => { await page.evaluate(o => { document.querySelectorAll('.step-panel[data-step="' + o.step + '"] [data-subtabs] > nav.subtabs button')[o.i].click(); window.scrollTo(0, 0); }, { step, i }); await settle(page); };
const tabOn = (page, n) => page.getAttribute('.ff-measure > nav.subtabs button:nth-of-type(' + n + ')', 'aria-selected');
const box = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, sel);
const over = page => page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
const P = step => '.step-panel[data-step="' + step + '"] ';
// 맨 아래 단추 줄(이전 · 다음)의 윗변: 이보다 위에 있으면 스크롤 없이 보임
const floor = (page, step) => page.evaluate(s => document.querySelector('.step-panel[data-step="' + s + '"] .step-next').getBoundingClientRect().top, step);
// 변인 카드를 채움 (채워야 5 데이터가 열림): 바꿀 것 = 공의 질량, ① 골프공 → ② 탁구공, 예상 = 거의 같다
async function fillVars(page) {
    const VC = '.rai-inline.rai-vc[data-sec="design"]';
    await go(page, 'procedure');
    await page.check(VC + ' input[data-vc="change"][value="ball"]');
    await page.check(VC + ' input[data-vc="predict"][value="same"]');
    await page.fill(VC + ' input[data-vc="val1"]', '골프공'); await page.fill(VC + ' input[data-vc="val2"]', '탁구공');
    await settle(page);
}
const runTitles = page => page.$$eval('#group-table-body tr td:first-child', tds => tds.map(td => td.textContent.replace(/\s+/g, ' ').trim()));

test('자유낙하 틀: 노트북 — 틀 약속 · 머리 한 줄 · 한 화면 · QR 카드 | 표 · 그래프 | 회차 표 · 회차 삭제 되돌리기', { skip: !chromium && 'playwright 없음', timeout: 180000 }, async () => {
    const app = loadLabStore(), S = await servers(app), browser = await chromium.launch(), errors = [];
    try {
        const { page, dialogs } = await newPage(browser, S, { viewport: { width: 1366, height: 768 } }, seed(), errors);
        await load(page, S.BASE + '/projects/free-fall.html?device=laptop');
        assert.deepEqual(await page.evaluate(() => document.querySelector('[data-lab]')._kitFrame.problems), [], '틀 약속을 어긴 곳 없음');
        const head = await box(page, '.kit-head');
        assert.ok(head.h <= 64, '머리 한 줄: ' + head.h);

        // 1 목적: 목표 · 실험 종류 고르기 왼쪽, 우리 생각 쓰는 칸 오른쪽
        await go(page, 'purpose');
        assert.equal(await over(page), 0, '1 목적 한 화면');
        const goal = await box(page, P('purpose') + '[data-key="purpose"]'), ask = await box(page, P('purpose') + '[data-key="problem"]');
        assert.ok(ask.x > goal.r - 1, '쓰는 칸이 목적 오른쪽');
        assert.equal(await page.isVisible('.mode-switch [data-tab="projectile"]'), true, '자유낙하 / 2차원 운동 고르기');
        // 2 이론: 탭 없이 여러 단
        await go(page, 'theory');
        assert.equal(await over(page), 0, '2 이론 한 화면');
        assert.deepEqual(await tabs(page, 'theory'), [], '2 이론에는 작은 탭 없음');
        const lefts = await page.$$eval(P('theory') + '.ff-topic', els => els.map(e => Math.round(e.getBoundingClientRect().left)));
        assert.equal(lefts.length, 3);
        assert.ok(lefts[2] > lefts[0] + 100, '이론 글이 여러 단: ' + lefts);
        await go(page, 'materials');
        assert.equal(await over(page), 0, '3 준비물 한 화면');
        // 4 과정: 변인 카드 옆에 과정(작은 탭 다섯). 변인 카드가 화면보다 조금 길어 그만큼만 넘침
        await fillVars(page);
        assert.deepEqual(await tabs(page, 'procedure'), ['① 촬영 준비', '② 찍기', '③ 기준 길이', '④ 점 찍기', '📱 폰으로']);
        const vars = await box(page, P('procedure') + '[data-key="vars"]'), order = await box(page, P('procedure') + '[data-key="order"]');
        assert.ok(order.x > vars.r - 1, '과정이 변인 카드 오른쪽');
        for (let i = 0; i < 5; i++) { await tab(page, 'procedure', i); const o = await over(page); assert.ok(o <= 40, '4 과정 탭 ' + (i + 1) + ' 넘침 ' + o); }

        // 5 데이터: 노트북은 분석만 — 작은 탭 없이 QR 카드(왼쪽) | 측정값 표(오른쪽). 찍기 · 점 찍기는 없음
        await go(page, 'data');
        await page.waitForSelector('#phone-card a[href*="role=phone"]');
        assert.equal(await page.isVisible('.ff-measure > nav.subtabs'), false, '노트북에는 작은 탭 줄 없음');
        assert.equal(await page.isVisible('#cam-box'), false, '노트북: 찍기 없음');
        assert.equal(await page.isVisible('#canvas'), false, '노트북: 점 찍기 없음');
        const qr = await box(page, '.ff-qr'), tbl = await box(page, '.ff-table');
        assert.ok(tbl.x > qr.r - 1 && Math.abs(tbl.y - qr.y) < 2, 'QR 카드 | 측정값 표');
        assert.ok(await over(page) <= 20, '5 데이터 한 화면: ' + await over(page));

        // 6 결과: 📈 보기 → 그래프 · 맞춤(왼쪽) | 회차 표(오른쪽)
        await go(page, 'result');
        await page.click('#group-table-body [data-view]');
        await settle(page);
        assert.match(await page.textContent('#fit-result'), /g = 2c/);
        const fit = await box(page, P('result') + '[data-key="fit"]'), runs = await box(page, '#group-results'), chart = await box(page, '#chart');
        assert.ok(runs.x > fit.r - 1, '회차 표가 그래프 오른쪽');
        assert.ok(chart.h >= 160 && chart.b <= await floor(page, 'result') + 1, '그래프가 첫 화면에: ' + JSON.stringify(chart));
        assert.ok(await over(page) <= 90, '6 결과 넘침 ' + await over(page));
        assert.equal(await page.$$eval('#group-table thead th', ths => ths.filter(th => th.getBoundingClientRect().width > 0).length), 6, '자유낙하: 종류 · 수평 속도 칸은 숨김');
        // 회차 삭제: 묻지 않고 지운 뒤 ↶ 되돌리기 (같은 자리로)
        const before = await runTitles(page);
        assert.equal(before.length, 4);
        await page.click('#group-table-body tr:nth-child(2) [data-del]');
        await page.waitForSelector(".kit-notice:has-text(\"'2회 자유낙하' 회차를 지웠어요\")");
        assert.equal((await runTitles(page)).length, 3);
        assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('free-fall:runs')).length), 3, '지운 것이 저장됨');
        await page.click('.kit-notice button:has-text("되돌리기")');
        assert.deepEqual(await runTitles(page), before, '같은 자리로 되돌아옴');
        assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('free-fall:runs'))[1].title), '2회 자유낙하');
        // 2차원 운동으로 바꾸면 수평 속도 칸이 나옴
        await go(page, 'purpose');
        await page.click('.mode-switch [data-tab="projectile"]');
        await go(page, 'result');
        assert.equal(await page.evaluate(() => document.body.dataset.ffMode), 'projectile');
        await go(page, 'purpose');
        await page.click('.mode-switch [data-tab="free-fall"]');

        // 7 결론: 보고서 왼쪽, 분석 질문 · 오차 원인 점검(작은 탭) 오른쪽
        await go(page, 'conclusion');
        assert.deepEqual(await tabs(page, 'conclusion'), ['분석 질문', '오차 원인 점검']);
        const rep = await box(page, '#report-ai'), rev = await box(page, P('conclusion') + '[data-key="review"]');
        assert.ok(rev.x > rep.r - 1, '보고서가 왼쪽');
        assert.equal(await overflow(page), 0);
        assert.deepEqual(errors, []);
        assert.deepEqual(dialogs, [], '기본 알림 창 없음');
    } finally { await browser.close(); S.api.close(); S.site.close(); }
});

test('자유낙하 틀: 노트북 가설연역 — 탐구 문제 · 가설 칸이 옆에, 가설 설정은 한 화면', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const app = loadLabStore(), S = await servers(app), browser = await chromium.launch(), errors = [];
    try {
        const { page } = await newPage(browser, S, { viewport: { width: 1366, height: 768 } }, seed('hd'), errors);
        await load(page, S.BASE + '/projects/free-fall.html?device=laptop');
        await go(page, 'problem');
        const goal = await box(page, P('purpose') + '[data-key="purpose"]'), ask = await box(page, P('purpose') + '[data-key="problem"]');
        assert.ok(ask && ask.h > 60 && ask.x > goal.r - 1, '탐구 문제 칸이 목적 오른쪽');
        await go(page, 'hypothesis');
        const th = await box(page, P('theory') + '[data-key="theory"]'), hy = await box(page, P('theory') + '[data-key="hypothesis"]');
        assert.ok(hy && hy.h > 60 && hy.x > th.r - 1, '가설 칸이 이론 오른쪽');
        assert.equal(await over(page), 0, '② 가설 설정 한 화면');
        await go(page, 'design');
        assert.equal(await page.isVisible('.rai-inline.rai-vc[data-sec="design"]'), true, '③ 탐구 설계에 변인 카드');
        assert.deepEqual(errors, []);
    } finally { await browser.close(); S.api.close(); S.site.close(); }
});

test('자유낙하 틀: 태블릿 — 작은 탭 ① 찍기 → ② 점 찍기(화면 가득 팝업) → ③ 표 · 사진이 저절로 넘어감 · 닫아도 점은 그대로 · 초기화 되돌리기 · 다시 열어 고치기', { skip: !chromium && 'playwright 없음', timeout: 180000 }, async () => {
    const app = loadLabStore(), S = await servers(app), browser = await chromium.launch(), errors = [];
    try {
        const { page: T, dialogs } = await newPage(browser, S, Object.assign({}, devices['Galaxy Tab S4 landscape']), seed('report', []), errors, 'T');
        await load(T, S.BASE + '/projects/free-fall.html?device=tablet');
        await fillVars(T);
        await go(T, 'data');
        // ① 찍기: QR 카드 | 카메라 카드, 한 화면
        assert.deepEqual(await tabs(T, 'data'), ['① 찍기', '② 점 찍기', '③ 표 · 사진']);
        assert.equal(await tabOn(T, 1), 'true');
        await T.waitForSelector('#phone-card a[href*="role=phone"]');
        const qr = await box(T, '.ff-qr'), cam = await box(T, '#cam-box');
        assert.ok(cam.x > qr.r - 1 && Math.abs(cam.y - qr.y) < 2, '① 찍기: QR 카드 | 카메라');
        assert.equal(await T.isVisible('#cam-on'), true);
        assert.equal(await over(T), 0, '① 찍기 한 화면');
        assert.equal(await T.isVisible('#share-mount'), false, '조 공유 칸은 ③ 안에 (찍는 화면을 길게 하지 않음)');

        // 장면이 준비되면 ② 점 찍기가 화면 가득 팝업으로 저절로 열림 (2026-12-23 선생님 '폰에서 점 찍기도 팝업으로 옮기기').
        //  가로 화면: 장면 왼쪽(넓게) | 안내 · 프레임 줄 · 단추 · 설정 오른쪽
        await fakeFrames(T, 8);
        await settle(T);
        assert.equal(await tabOn(T, 2), 'true', '장면이 준비되면 ② 점 찍기');
        await T.waitForSelector('.kit-layer.kit-full .pick-pop');
        assert.match(await T.textContent('.kit-layer.kit-full .kit-top'), /점 찍기/);
        assert.equal(await T.isVisible('#btn-calibrate'), true);
        assert.equal(await T.isVisible('#btn-strobo'), false, '점 찍기를 시작하기 전에는 합성 실행 없음');
        assert.equal(await T.isVisible('#btn-pick-set'), false, '넓은 화면은 설정이 늘 보여 ⚙️ 설정 단추가 없음');
        await setMm(T, 2);
        await T.click('#btn-manual-track');
        await settle(T);
        const f = await pickFit(T);
        assert.ok(f.pop.w >= f.vw - 1 && f.pop.h >= f.vh - 1, '팝업이 화면을 다 덮음: ' + JSON.stringify(f.pop));
        assert.ok(f.msg.x > f.cv.r - 1 && f.nav.x > f.cv.r - 1 && f.go.x > f.cv.r - 1, '안내 · 프레임 줄 · 합성 실행이 장면 오른쪽');
        assert.ok(f.cv.h >= f.vh * 0.7 && f.nav.b <= f.vh + 1 && f.go.b <= f.vh + 1 && f.set.b <= f.vh + 1 && f.scroll <= 0, '장면 · 프레임 줄 · 합성 실행 · 설정이 스크롤 없이 한 화면에: ' + JSON.stringify(f));
        assert.ok(Math.abs(f.cv.w / f.cv.h - 400 / 300) < 0.02, '장면의 가로세로 비 그대로');
        assert.deepEqual(f.small, [], '단추 44px');
        await tapFall(T, 5);
        assert.equal(await T.evaluate(() => dataPoints.length), 5);
        // ↩️ 취소 · 🗑️ 초기화가 보임 (옮기기 전에는 과정 설명에만 있고 화면에는 숨어 있었음)
        assert.equal(await T.isVisible('#btn-undo-point'), true, '↩️ 취소');
        assert.equal(await T.isVisible('#btn-clear-points'), true, '🗑️ 초기화');
        await T.click('#btn-undo-point');
        assert.equal(await T.evaluate(() => dataPoints.length), 4);
        await T.click('#btn-clear-points');
        await T.waitForSelector('.kit-notice:has-text("찍은 점 4개를 모두 지웠어요")');
        assert.equal(await T.evaluate(() => dataPoints.length), 0, '묻지 않고 바로 지움');
        await T.click('.kit-notice button:has-text("되돌리기")');
        assert.equal(await T.evaluate(() => dataPoints.length), 4, '되돌리면 찍은 점이 그대로');

        // '✕ 닫기': 찍은 점은 그대로. ② 점 찍기 카드에는 안내와 '✏️ 점 찍기 이어 하기'만 (한 화면) → 다시 열면 하던 곳부터
        await T.click('.kit-layer.kit-full .kit-x');
        await T.waitForFunction(() => !document.querySelector('.kit-layer'));
        await settle(T);
        const bottom = await floor(T, 'data');
        assert.equal(await T.evaluate(() => dataPoints.length), 4, '닫아도 찍은 점은 그대로');
        assert.match(await T.textContent('#btn-pick-open'), /점 찍기 이어 하기/);
        assert.equal(await T.isVisible('#canvas'), false, '닫혀 있을 때 장면은 카드에 없음');
        assert.equal(await T.isVisible('#status-msg'), true, '안내 한 줄은 카드에');
        assert.ok((await box(T, '#btn-pick-open')).b <= bottom + 1 && await over(T) === 0, '닫힌 ② 점 찍기는 한 화면 (넘침 ' + await over(T) + ')');
        await T.click('#btn-pick-open');
        await T.waitForSelector('.kit-layer.kit-full .pick-pop');
        assert.equal(await T.isVisible('#frame-nav-controls'), true, '다시 열면 하던 곳부터');

        // ✓ 합성 실행 → 팝업이 닫히고 ③ 표 · 사진이 저절로 열림: 합성 사진 | 측정값 표
        await T.click('#btn-strobo');
        await settle(T);
        assert.equal(await T.evaluate(() => document.querySelectorAll('.kit-layer').length), 0, '합성하면 팝업이 닫힘');
        assert.equal(await tabOn(T, 3), 'true', '합성하면 ③ 표 · 사진');
        const st = await box(T, '#strobo-container'), tb = await box(T, '.ff-table');
        assert.ok(tb.x > st.r - 1 && Math.abs(tb.y - st.y) < 2, '합성 사진 | 측정값 표');
        assert.equal(await T.locator('#data-table-body tr').count(), 4);
        assert.ok((await box(T, '#btn-csv')).b <= bottom + 1 && (await box(T, '#canvas-strobo')).b <= bottom + 1, '합성 사진과 CSV 단추가 첫 화면에');
        assert.match(await T.textContent('#status-msg'), /③ 표 · 사진/);
        // 합성한 뒤 다시 열면 점을 고칠 수 있음: 같은 장면이라 다시 합성하면 같은 회차가 고쳐짐 (회차가 늘지 않음)
        await reopenPick(T);
        assert.match(await T.textContent('#status-msg'), /점을 고칠 수 있어요/);
        assert.equal(await T.isVisible('#frame-nav-controls'), true, '다시 열면 프레임 줄 · ↩️ 취소가 보임');
        await tapFall(T, 1, 4);
        assert.equal(await T.evaluate(() => dataPoints.length), 5, '점을 하나 더 찍음');
        await T.click('#btn-strobo');
        await settle(T);
        assert.equal(await T.locator('#data-table-body tr').count(), 5, '고친 점으로 표가 바뀜');
        // 📈 6. 결과 보기 → 결과 단계
        await T.click('#btn-go-result');
        await settle(T);
        assert.equal(await T.isVisible(P('result') + '#fit-result'), true);
        assert.match(await T.textContent('#fit-result'), /g = 2c/);
        assert.equal((await runTitles(T)).length, 1, '회차 하나가 생김');
        assert.equal(await overflow(T), 0);
        assert.deepEqual(errors, []);
        assert.deepEqual(dialogs, [], '기본 알림 창 없음');
    } finally { await browser.close(); S.api.close(); S.site.close(); }
});

test('자유낙하 틀: 노트북의 QR 로 연 폰 — 카메라 켜기가 첫 화면에, 보내기 띠는 ③ 사진 · 보내기 안에', { skip: !chromium && 'playwright 없음', timeout: 180000 }, async () => {
    const app = loadLabStore(), S = await servers(app), browser = await chromium.launch(), errors = [];
    try {
        const { page: L } = await newPage(browser, S, { viewport: { width: 1366, height: 768 } }, seed('report', []), errors, 'L');
        await L.goto(S.BASE + '/projects/free-fall.html#step-5');
        await L.waitForSelector('#phone-card a[href*="role=phone"]');
        const link = await L.getAttribute('#phone-card a[href*="role=phone"]', 'href');

        const { page: Ph, dialogs } = await newPage(browser, S, Object.assign({}, devices['iPhone 13']), seed('report', []), errors, 'P');
        await load(Ph, link);
        assert.equal(await Ph.evaluate(() => document.body.classList.contains('is-phone')), true);
        assert.deepEqual(await tabs(Ph, 'data'), ['① 찍기', '② 점 찍기', '③ 사진 · 보내기']);
        assert.equal(await Ph.evaluate(() => !!document.querySelector('.ff-out > .cs-phone')), true, '보내기 띠는 ③ 안에');
        assert.equal(await Ph.isVisible('.cs-phone'), false, '찍기 전에는 보내기 띠가 카메라를 밀어내지 않음');
        const on = await box(Ph, '#cam-on');
        assert.ok(on.h >= 56 && on.b <= await floor(Ph, 'data') + 1, '📷 카메라 켜기가 첫 화면에: ' + JSON.stringify(on));
        assert.equal(await Ph.isVisible('.ff-qr'), false, '폰에는 QR 카드 없음');
        assert.equal(await Ph.isVisible('.ff-phone-steps'), true, '폰에서 하는 순서(접힌 안내)');
        assert.ok(await over(Ph) <= 80, '① 찍기 넘침 ' + await over(Ph));
        assert.equal(await overflow(Ph), 0, '가로 스크롤 없음');

        await fakeFrames(Ph, 8);
        await settle(Ph);
        assert.equal(await tabOn(Ph, 2), 'true', '장면이 준비되면 ② 점 찍기');
        // 2026-12-23 점 찍기는 화면 가득 팝업 안에서. 폰은 설정(자 길이 · mm/px)이 접혀 있고 ⚙️ 설정을 눌러야 펼쳐짐 (장면을 크게)
        await Ph.waitForSelector('.kit-layer.kit-full .pick-pop');
        assert.equal(await Ph.isVisible('#track-controls'), false, '폰: 설정은 접혀 있음');
        assert.equal(await Ph.isVisible('#btn-pick-set'), true, '폰: ⚙️ 설정 단추');
        await setMm(Ph, 2);
        assert.equal(await Ph.getAttribute('#btn-pick-set', 'aria-expanded'), 'true');
        await Ph.click('#btn-manual-track');
        await settle(Ph);
        assert.equal(await Ph.isVisible('#track-controls'), false, '점 찍기를 시작하면 설정을 접음');
        // 가로로 긴 장면: 프레임 줄(⬅️ 이전 · 번호 · 다음 ➡️ · ↩️ 취소 · 🗑️ 초기화)이 장면 바로 아래 한 줄, 그 아래 재기 · 회차 값 · ✓ 합성 실행. 스크롤 없이 한 화면
        const f = await pickFit(Ph);
        const prev = await box(Ph, '#btn-prev-frame'), next = await box(Ph, '#btn-next-frame'), undo = await box(Ph, '#btn-undo-point'), clear = await box(Ph, '#btn-clear-points');
        assert.ok(f.pop.w >= f.vw - 1 && f.pop.h >= f.vh - 1, '팝업이 화면을 다 덮음: ' + JSON.stringify(f.pop));
        assert.ok(next.x > prev.r && undo.x > next.r - 1 && clear.x > undo.r - 1 && [next, undo, clear].every(b => Math.abs(b.y - prev.y) < 2), '프레임 줄 한 줄');
        assert.ok(f.nav.y >= f.cv.b - 1 && f.go.y >= f.nav.b - 1 && f.go.b <= f.vh + 1 && f.scroll <= 0, '장면 · 프레임 줄 · 합성 실행이 스크롤 없이 한 화면에: ' + JSON.stringify(f));
        assert.ok(f.cv.w >= f.vw * 0.9 && Math.abs(f.cv.w / f.cv.h - 400 / 300) < 0.02, '장면이 화면 폭을 거의 다 씀');
        assert.equal(f.side, 0, '가로 스크롤 없음 (② 점 찍기)');
        assert.deepEqual(f.small, [], '폰 44px');
        await tapFall(Ph, 5);
        assert.equal(await Ph.evaluate(() => dataPoints.length), 5);
        await Ph.click('#btn-strobo');
        await settle(Ph);
        // 합성하면 ③ 사진 · 보내기: 보내기 단추가 회차 목록보다 먼저, 첫 화면에
        assert.equal(await tabOn(Ph, 3), 'true', '합성하면 ③ 사진 · 보내기');
        assert.match(await Ph.textContent('#status-msg'), /③ 사진 · 보내기/);
        await Ph.waitForFunction(() => document.querySelectorAll('.cs-run').length === 1);
        await Ph.evaluate(() => window.scrollTo(0, 0));
        const send = await box(Ph, '#cs-rsend'), list = await box(Ph, '#cs-runs');
        assert.ok(send.y < list.y && send.b <= await floor(Ph, 'data') + 1, '📤 고른 회차 보내기가 목록 위 · 첫 화면에: ' + JSON.stringify(send));
        assert.equal(await overflow(Ph), 0, '가로 스크롤 없음 (③)');
        assert.deepEqual(await smallButtons(Ph), [], '폰 44px (③)');
        await Ph.click('#cs-rsend');
        await Ph.waitForFunction(() => /보냈/.test(document.getElementById('cs-pmsg').textContent), null, { timeout: 15000 });
        const group = /group=([\d-]+)/.exec(link)[1];
        assert.equal((await app.get({ action: 'list', exp: 'freefall', group })).items.length, 1, '회차 하나를 보냄');
        // 노트북: 받은 회차가 6. 결과에
        await L.waitForFunction(() => /📱 폰/.test(document.getElementById('group-table-body').textContent), null, { timeout: 15000 });
        assert.deepEqual(errors, []);
        assert.deepEqual(dialogs, [], '기본 알림 창 없음');
    } finally { await browser.close(); S.api.close(); S.site.close(); }
});

test('자유낙하 틀: 폰 — 모든 단계 · 작은 탭에서 가로 스크롤 없음, 회차 표 첫 칸이 읽힘', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const app = loadLabStore(), S = await servers(app), browser = await chromium.launch(), errors = [];
    try {
        const { page } = await newPage(browser, S, Object.assign({}, devices['iPhone 13']), seed(), errors);
        await load(page, S.BASE + '/projects/free-fall.html?device=phone');
        await fillVars(page);
        for (const step of ['purpose', 'theory', 'materials', 'procedure', 'data', 'result', 'conclusion']) {
            await go(page, step);
            assert.ok(await overflow(page) <= 0, step + ' 가로 스크롤 없음');
            const n = (await tabs(page, step)).length;
            for (let i = 1; i < n; i++) { await tab(page, step, i); assert.ok(await overflow(page) <= 0, step + ' 탭 ' + (i + 1) + ' 가로 스크롤 없음'); }
        }
        await go(page, 'data');
        assert.equal(await over(page), 0, '5 데이터 ① 찍기 한 화면');
        await go(page, 'result');
        const first = await box(page, '#group-table-body tr td:first-child');
        assert.ok(first.w >= 90, '회차 표 첫 칸 글자가 세로로 서지 않음: 폭 ' + first.w);
        assert.deepEqual(errors, []);
    } finally { await browser.close(); S.api.close(); S.site.close(); }
});
