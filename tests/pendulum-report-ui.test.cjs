// 스마트폰 진자 분석 화면을 실험 틀로 옮긴 뒤의 화면 시험 (projects/pendulum-report.html, 2026-12-21) — Playwright, 가짜 저장소
//  ① 수업 없이(노트북): 틀의 약속 0곳 · 머리 한 줄 · '다음' 한 곳 · 5. 데이터는 왼쪽 표 · 오른쪽 QR · 6. 결과는 왼쪽 그래프 · 오른쪽 계산 결과,
//     L 이 없는 CSV → 공통 팝업으로 묻기, 'QR 크게'가 단추 줄 위까지 덮음. 기본 알림 창은 한 번도 뜨지 않음
//  ② 수업(노트북): 수업 띠는 머리 아래, 조 · 번호를 고르면 그 조의 조 코드 QR, '조 코드 바꾸기'는 공통 팝업으로 묻기
//  ③ 좁은 화면(폰에서 '그래도 여기서 보기'): QR 카드가 표보다 먼저, 가로 스크롤 없음
//  ⑤ 넓은 가로 화면에서 이웃 단계 합치기(2026-12-22): 1 목적 + 2 이론, 3 준비물 + 4 과정이 한 화면(노트북에서 스크롤 없이),
//     변인 카드를 다 정하기 전에는 합친 화면의 '다음: 5. 데이터'가 꺼져 있고 까닭 안내가 왼쪽 칸 빈 자리에 보임. 폰은 한 단계씩 · 4 과정은 변인 카드 → 순서 그대로
// 폰 안내 · 기기 고르기는 tests/pendulum-device.test.cjs, 변인 카드 · 보고서는 tests/vars-gate-ui · report-ai-ui, 설명 장은 tests/pendulum-lesson-ui
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const K = require('./kit-page.cjs');
const { loadLabStore, TEACHER } = require('./fake-lab-store.cjs');
const PM = require('../js/pendulum-math.js');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const SKIP = !chromium && 'playwright 없음';
const PAGE = 'projects/pendulum-report.html';
const PAIR = { group: '99-7-1234', space: 'pabcdefghjkmnpqrstuvwxyz' };
const ITEMS = [[0.50, 1.502, 0.004], [0.60, 1.641, 0.005], [0.70, 1.750, 0.005], [0.90, 1.967, 0.004], [1.10, 2.165, 0.021]].map((r, i) =>
    ({ id: 'csv-demo' + i, from: 'csv', L: r[0], T: r[1], Tstd: r[2], n: 10, amplitude: 5, note: 'pendulum_L' + r[0].toFixed(2) + '.csv', kind: 'gyro', source: 'sensor' }));
const PLAN = '[바꿀 것] 줄 길이 L\n[바꿀 값] 0.5 m → 1.1 m\n[예상] 커진다\n[까닭] 줄이 길면 한 번 왕복하는 길이 길어져서';

let browser = null;
test.before(async () => { if (chromium) browser = await chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); });

// 이 노트북에 짝 공간과 표가 이미 있는 것으로 (수업 없이 연 화면)
const seedSolo = ctx => ctx.addInitScript(o => {
    localStorage.setItem('pendulum-report:pair', JSON.stringify(o.pair));
    localStorage.setItem('pendulum-report:data:' + o.pair.group, JSON.stringify({ items: o.items, excluded: [] }));
}, { pair: PAIR, items: ITEMS });
const ready = page => page.waitForFunction(() => document.readyState === 'complete' && window.ReportAI && ReportAI.current && document.querySelector('[data-lab]')._kitFrame);
const lab = (page, fn, arg) => page.evaluate(new Function('arg', 'var lab = document.querySelector("[data-lab]")._kitFrame; return (' + fn.toString() + ')(lab, arg);'), arg);
const show = async (page, step) => { await lab(page, (l, s) => l.show(s), step); await K.frames(page); };
const box = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, r: r.right, b: r.bottom }; }, sel);
// 여러 자리를 한 번에 잼(같은 순간의 배치). 위아래 자리를 견줄 때는 이것으로 — 하나씩 재는 사이에 화면이 바뀌면 서로 다른 모습을 견주게 됨
const boxes = (page, sels) => page.evaluate(m => { const out = {}; Object.keys(m).forEach(k => { const e = document.querySelector(m[k]), r = e && e.getBoundingClientRect(); out[k] = r ? { x: r.left, y: r.top, w: r.width, h: r.height, r: r.right, b: r.bottom } : null; }); return out; }, sels);
const nextRows = page => page.evaluate(() => Array.from(document.querySelectorAll('.step-next')).filter(e => e.getClientRects().length).length);

// 페이지 열기: 가짜 저장소 + (수업 없이 열 때) 심어 둔 자료. tests/kit-page.cjs 의 openKit 과 같은 길 — 페이지를 열기 전에 자료를 심어야 해서 여기에 둠
async function openSeeded(dev, app, query, seed) {
    const { devices } = require('playwright');
    const fs = require('node:fs'), path = require('node:path');
    const REPO = path.join(__dirname, '..'), TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
    const d = K.DEVICES[dev];
    const opt = d.playwright ? Object.assign({}, devices[d.playwright]) : { viewport: d.viewport };
    const ctx = await browser.newContext(opt);
    await ctx.addInitScript(() => { window.LAB_STORE_FAKE_URL = 'https://script.google.com/macros/s/FAKE_LAB_STORE/exec'; });
    if (seed !== false) await seedSolo(ctx);
    await ctx.route('**/*', async route => {
        const u = new URL(route.request().url());
        if (u.hostname === 'script.google.com') {
            const req = route.request();
            const body = req.method() === 'POST' ? await app.post(req.postData() || '{}') : await app.get(Object.fromEntries(u.searchParams));
            return route.fulfill({ contentType: 'application/json', body: JSON.stringify(body), headers: { 'access-control-allow-origin': '*' } });
        }
        if (u.origin !== K.ORIGIN) return route.fulfill({ contentType: 'application/javascript', body: '' });
        const file = path.join(REPO, decodeURIComponent(u.pathname));
        if (!file.startsWith(REPO) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: '' });
        return route.fulfill({ contentType: TYPES[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
    });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', x => errors.push(x.message));
    page.on('dialog', x => { errors.push('기본 알림 창이 뜸: ' + x.message()); x.dismiss().catch(() => {}); });
    await page.goto(K.ORIGIN + '/' + PAGE + '?device=' + d.kind + (query || ''));
    return { ctx, page, errors };
}

test('진자 분석 ① 수업 없이(노트북): 틀의 약속 · 두 칸 자리 · 그래프 · 공통 팝업 · QR 크게', { skip: SKIP, timeout: 120000 }, async () => {
    const app = loadLabStore();
    const o = await openSeeded('laptop', app);
    try {
        const pg = o.page;
        await ready(pg);
        assert.deepEqual(await lab(pg, l => l.problems), [], '틀의 약속을 어긴 곳 없음');
        assert.equal(await lab(pg, l => l.blocks().length), 18, '블록 18개');
        assert.ok((await box(pg, '.kit-head')).h <= 64, '머리 한 줄');
        assert.equal(await pg.evaluate(() => getComputedStyle(document.querySelector('#phoneNotice')).display), 'none', '노트북에서는 폰 안내가 보이지 않음');
        await pg.evaluate(p => ReportAI.current.setSection('design', p), PLAN);
        for (const step of ['purpose', 'theory', 'materials', 'procedure', 'data', 'result', 'conclusion']) {
            await show(pg, step);
            assert.equal(await nextRows(pg), 1, step + ": '다음' 단추 줄은 한 곳");
            assert.ok(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), step + ': 가로 스크롤 없음');
        }
        // 5. 데이터: 왼쪽 표(더 넓게) · 왼쪽 QR 카드(먼저 할 일). 조 코드 칸은 없음(수업 없이)
        await show(pg, 'data');
        await pg.waitForSelector('#qrCard:not([hidden])');
        const table = await box(pg, '[data-key="table"]'), qr = await box(pg, '#qrCard');
        assert.ok(table.x >= qr.r - 1, '넓은 가로 화면: QR 카드는 표의 왼쪽(먼저 할 일)');
        assert.ok(table.w > qr.w * 1.3, '표 쪽이 더 넓음 (' + table.w + ' : ' + qr.w + ')');
        assert.equal(await pg.isVisible('#groupCard'), false);
        assert.equal(await pg.locator('#mTable tbody tr[data-id]').count(), 5, '이 노트북에 있던 표가 그대로');
        assert.match(await pg.textContent('#serverInfo'), /짝 공간/);
        // 표의 작은 단추는 흰 단추(틀의 기본 단추는 채운 파랑)
        assert.equal(await pg.evaluate(() => getComputedStyle(document.querySelector('#mTable button[data-act="del"]')).backgroundColor), 'rgb(255, 255, 255)');
        // L 이 없는 CSV → 공통 팝업으로 물음. 그만두면 넣지 않고, 값을 적으면 표에 들어감
        const s = PM.simulate({ L: 0.8, duration: 25, seed: 5 }), r = PM.analyze(s, { nPeriods: 10 });
        const csv = PM.toCsv({ group: PAIR.group, L: '', amplitude: 5, note: '', source: 'sensor', kind: 'gyro', nPeriods: r.n, T_mean: r.T, T_std: r.Tstd }, r, s);
        const file = { name: 'no-length.csv', mimeType: 'text/csv', buffer: Buffer.from(csv, 'utf8') };
        await pg.setInputFiles('#fileInput', file);
        await K.shown(pg);
        assert.match(await pg.textContent('.kit-popup'), /줄 길이 L[\s\S]*no-length\.csv/);
        await pg.keyboard.press('Escape'); await K.gone(pg);
        await pg.waitForFunction(() => /no-length\.csv: 진자 측정 CSV 가 아니거나/.test(document.getElementById('importMsg').textContent));
        assert.equal(await pg.locator('#mTable tbody tr[data-id]').count(), 5, '그만두면 넣지 않음');
        await pg.setInputFiles('#fileInput', file);
        await K.shown(pg);
        await pg.fill('.kit-popup input', '0'); await pg.keyboard.press('Enter');
        assert.match(await pg.textContent('.kit-popup .kit-error'), /0 보다 큰 수/, '0 은 받지 않음');
        await pg.fill('.kit-popup input', '0.8'); await pg.keyboard.press('Enter'); await K.gone(pg);
        await pg.waitForFunction(() => document.querySelectorAll('#mTable tbody tr[data-id]').length === 6);
        assert.match(await pg.textContent('#mTable tbody'), /0\.800/);
        // 주소 복사가 막힌 브라우저: 공통 팝업에 주소를 보여 줌 (예전에는 기본 입력 창)
        await pg.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.reject(new Error('막힘')) } }); });
        await pg.click('#btnCopy'); await K.shown(pg);
        assert.equal(await pg.inputValue('.kit-popup input'), await pg.getAttribute('#qrUrl', 'href'), '팝업의 칸에 측정 화면 주소');
        await pg.keyboard.press('Escape'); await K.gone(pg);
        // QR 크게: 화면 전체를 덮고(이전 · 다음 단추 줄 위까지), 닫기로 닫힘
        await pg.click('#btnBigQr');
        const top = await pg.evaluate(() => { const e = document.elementFromPoint(innerWidth - 60, innerHeight - 30); return !!(e && e.closest('#bigQr')); });
        assert.equal(top, true, "'QR 크게'가 단추 줄 위를 덮음");
        assert.ok((await box(pg, '#btnBigClose')).h >= 44, '닫기 단추 44px');
        await pg.click('#btnBigClose');
        assert.equal(await pg.isVisible('#bigQr'), false);
        // 6. 결과: 왼쪽 그래프(공통 그래프) · 오른쪽 계산 결과
        await show(pg, 'result');
        const g = await box(pg, '[data-key="graph"]'), fit = await box(pg, '[data-key="fit"]');
        assert.ok(fit.x >= g.r - 1 && g.w > fit.w * 1.3, '그래프 왼쪽(더 넓게) · 계산 결과 오른쪽');
        assert.match(await pg.textContent('#fitBox'), /g = 9\.\d+/);
        const drawn = await pg.evaluate(() => { const c = document.getElementById('fitChart'); return { inBlock: !!c.closest('[data-key="graph"] .kit-graph'), w: c.width, h: c.height, label: c.getAttribute('aria-label') }; });
        assert.ok(drawn.inBlock && drawn.w > 200 && drawn.h > 200, '그래프 칸에 그려짐 (' + drawn.w + '×' + drawn.h + ')');
        assert.equal(drawn.label, 'T²–L 그래프');
        assert.deepEqual(o.errors, [], '오류 · 기본 알림 창 없음');
    } finally { await o.ctx.close(); }
});

test('진자 분석 ② 수업(노트북): 수업 띠는 머리 아래 · 조 코드 QR · 조 코드 바꾸기는 공통 팝업', { skip: SKIP, timeout: 120000 }, async () => {
    const app = loadLabStore();
    const cls = await app.post({ action: 'createClass', ban: 3, nStudents: 8, groupSize: 4, exp: 'pendulum', stage: 7, flow: 'report' }, TEACHER);
    assert.equal(cls.ok, true, cls.error);
    const o = await openSeeded('laptop', app, '&c=' + cls.classCode + '&s=' + cls.space, false);
    try {
        const pg = o.page;
        await ready(pg);
        await pg.waitForSelector('#cs-cpick:not([hidden])');
        // 수업 띠: 틀의 띠 자리(머리 아래 · 단계 탭 위)
        assert.equal(await pg.evaluate(() => document.querySelector('.cs-bar').parentNode.className), 'kit-bar');
        // 고르기 전에는 고르는 화면만(2026-12-24) → 고른 뒤 제자리
        await pg.selectOption('#cs-cjo', '1'); await pg.selectOption('#cs-cnum', '1'); await pg.click('#cs-cjoin');
        await pg.waitForSelector('#cs-cjoined:not([hidden])');
        // 머리 · 수업 띠 · 단계 탭은 한 번에 잼: 고른 직후 띠에 '✅ …참여했습니다' 한 줄이 떴다가 진행 상황 보내기의 답이 오면 지워져(js/class-share.js beat) 띠가 한 줄 낮아진다.
        //  하나씩 재면 그 사이에 줄이 지워져 띠는 앞 모습 · 단계 탭은 뒤 모습으로 재어 가끔 실패했다(2026-12-24 PR 351 자동 시험에서 한 번, 답을 붙잡아 두고 다시 만들어 확인)
        const { head, bar, nav } = await boxes(pg, { head: '.kit-head', bar: '.cs-bar', nav: 'nav.steps' });
        assert.ok(head.h <= 64 && bar.y >= head.b - 1 && bar.b <= nav.y + 1, '머리 한 줄 → 수업 띠 → 단계 탭 ' + JSON.stringify({ head, bar, nav }));
        await pg.evaluate(p => ReportAI.current.setSection('design', p), PLAN);
        await show(pg, 'data');
        await pg.waitForSelector('#qrCard:not([hidden])');
        const code = await pg.textContent('#codeShow');
        assert.match(code, /^3-1-\d{4}$/, '그 조의 조 코드');
        const one = await pg.evaluate(() => { const e = document.getElementById('codeShow'), r = e.getBoundingClientRect(); return r.height < parseFloat(getComputedStyle(e).fontSize) * 1.9; });
        assert.equal(one, true, '조 코드가 한 줄');
        assert.equal(await pg.isVisible('#groupCard'), false);
        // 조 코드 바꾸기: 공통 팝업으로 물음 — 그만두면 그대로, 바꾸기를 누르면 조 코드 만들기 칸이 보임
        await pg.click('#btnLeave'); await K.shown(pg);
        assert.match(await pg.textContent('.kit-popup'), /조 코드를 바꿀까\?[\s\S]*같은 조 코드로 다시 연결하면/);
        await pg.keyboard.press('Escape'); await K.gone(pg);
        assert.equal(await pg.isVisible('#qrCard'), true, '그만두면 그대로');
        await pg.click('#btnLeave'); await K.shown(pg);
        await pg.locator('.kit-popup button', { hasText: '바꾸기' }).click(); await K.gone(pg);
        await pg.waitForSelector('#groupCard:not([hidden])');
        assert.equal(await pg.isVisible('#qrCard'), false);
        // 조 코드 칸도 왼쪽 칸에 섬
        const table = await box(pg, '[data-key="table"]'), group = await box(pg, '#groupCard');
        assert.ok(table.x >= group.r - 1, '조 코드 만들기 칸은 표의 왼쪽');
        assert.deepEqual(await lab(pg, l => l.problems), []);
        assert.deepEqual(o.errors, [], '오류 · 기본 알림 창 없음');
    } finally { await o.ctx.close(); }
});

test("진자 분석 ③ 좁은 화면(폰에서 '그래도 여기서 보기'): QR 카드가 표보다 먼저 · 머리 한 줄 · 가로 스크롤 없음", { skip: SKIP, timeout: 120000 }, async () => {
    const app = loadLabStore();
    const o = await openSeeded('phone', app);
    try {
        const pg = o.page;
        await ready(pg);
        // 처음에는 머리 한 줄과 안내만
        assert.equal(await pg.isVisible('#phoneNotice'), true);
        assert.equal(await pg.isVisible('nav.steps'), false);
        assert.equal(await pg.evaluate(() => document.getElementById('phoneNotice').parentNode.className), 'kit-bar', '안내는 틀의 띠 자리');
        assert.equal(await pg.isVisible('.kit-head .flow-pick'), false, '안내만 보일 때는 진행 방법 고르기도 숨김');
        assert.ok((await box(pg, '.kit-head')).h <= 64, '머리 한 줄');
        await pg.click('#btnForce'); await K.frames(pg);
        assert.equal(await pg.isVisible('#phoneNotice'), false);
        assert.ok((await box(pg, '.kit-head')).h <= 64, '다 보일 때도 머리 한 줄');
        await pg.evaluate(p => ReportAI.current.setSection('design', p), PLAN);
        await show(pg, 'data');
        await pg.waitForSelector('#qrCard:not([hidden])');
        const table = await box(pg, '[data-key="table"]'), qr = await box(pg, '#qrCard');
        assert.ok(qr.b <= table.y + 1, '한 칸 화면: QR 카드가 표보다 먼저');
        for (const step of ['data', 'result', 'conclusion']) {
            await show(pg, step);
            assert.ok(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), step + ': 가로 스크롤 없음');
            assert.equal(await nextRows(pg), 1, step + ": '다음' 단추 줄은 한 곳");
        }
        assert.deepEqual(o.errors, []);
    } finally { await o.ctx.close(); }
});

test('진자 분석 ④ 태블릿 가로: 두 칸 · 측정값 표가 카드 안에 다 들어옴(옆으로 밀지 않음)', { skip: SKIP, timeout: 120000 }, async () => {
    const app = loadLabStore();
    const o = await openSeeded('tablet', app);
    try {
        const pg = o.page;
        await ready(pg);
        assert.equal(await pg.isVisible('#phoneNotice'), false, '태블릿은 안내 없이 바로 분석 화면');
        assert.ok((await box(pg, '.kit-head')).h <= 64, '머리 한 줄');
        await pg.evaluate(p => ReportAI.current.setSection('design', p), PLAN);
        await show(pg, 'data');
        await pg.waitForSelector('#qrCard:not([hidden])');
        const table = await box(pg, '[data-key="table"]'), qr = await box(pg, '#qrCard');
        assert.ok(qr.r <= table.x + 1, '두 칸: QR 왼쪽 · 표 오른쪽');
        assert.equal(await pg.locator('#mTable tbody tr[data-id]').count(), 5);
        const w = await pg.evaluate(() => { const t = document.getElementById('mTable'), wrap = t.parentElement, del = t.querySelector('button[data-act="del"]').getBoundingClientRect(), wr = wrap.getBoundingClientRect(); return { table: t.scrollWidth, wrap: wrap.clientWidth, delRight: del.right, wrapRight: wr.right }; });
        assert.ok(w.table <= w.wrap, '표가 카드 안에 들어옴: 표 ' + w.table + 'px · 자리 ' + w.wrap + 'px');
        assert.ok(w.delRight <= w.wrapRight, "줄 끝의 '지우기' 단추가 잘리지 않음");
        assert.ok(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '가로 스크롤 없음');
        assert.equal(await nextRows(pg), 1);
        assert.deepEqual(o.errors, []);
    } finally { await o.ctx.close(); }
});

// 합친 화면에서 잰 값
const joinedNow = page => page.evaluate(() => {
    const lab = document.querySelector('[data-lab]')._kitFrame;
    const vis = e => !!(e && e.getClientRects().length);
    const box = k => { const e = document.querySelector('[data-key="' + k + '"]'); if (!vis(e)) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom, w: r.width }; };
    const row = Array.from(document.querySelectorAll('.step-next')).filter(vis)[0], rr = row.getBoundingClientRect();
    const note = document.querySelector('.rai-gate-note'), nr = vis(note) ? note.getBoundingClientRect() : null;
    return {
        joined: lab.joined(), vw: innerWidth, vh: innerHeight, scrollW: document.documentElement.scrollWidth, docH: document.documentElement.scrollHeight,
        rowTop: rr.top, rowBottom: rr.bottom, text: Array.from(row.querySelectorAll('button')).filter(vis).map(b => b.textContent.trim()),
        next: (b => b ? { disabled: b.disabled, go: b.dataset.go } : null)(Array.from(row.querySelectorAll('[data-go]:not(.secondary)')).filter(vis)[0]),
        note: nr ? { x: nr.left, y: nr.top, r: nr.right, b: nr.bottom, text: note.textContent } : null,
        purpose: box('purpose'), problem: box('problem'), theory: box('theory'), things: box('things'), vars: box('vars'), order: box('order'),
    };
});

test('진자 분석 ⑤ 이웃 단계 합치기(노트북 · 태블릿 가로): 목적 + 이론, 준비물 + 과정이 한 화면 · 변인 카드 잠금은 그대로 · 폰은 한 단계씩', { skip: SKIP, timeout: 120000 }, async () => {
    const app = loadLabStore();
    const o = await openSeeded('laptop', app);
    try {
        const pg = o.page;
        await ready(pg);
        assert.deepEqual(await lab(pg, l => l.problems), []);
        // 1 목적 + 2 이론: 왼쪽 목적 · 우리 생각, 오른쪽 이론. 노트북 한 화면에 다 들어옴
        await show(pg, 'purpose');
        let s = await joinedNow(pg);
        assert.deepEqual(s.joined, ['purpose', 'theory']);
        assert.ok(s.purpose.r <= s.theory.x && s.problem.r <= s.theory.x && s.problem.y >= s.purpose.b - 1, '왼쪽 목적 · 우리 생각, 오른쪽 이론');
        assert.ok(s.docH <= s.vh && s.theory.b <= s.rowTop && s.problem.b <= s.rowTop, '스크롤 없이 한 화면 (문서 ' + s.docH + ' · 화면 ' + s.vh + ')');
        assert.deepEqual(s.text, ['다음: 3. 준비물 →']);
        // 3 준비물 + 4 과정: 변인 카드를 정하기 전에는 '다음: 5. 데이터' 가 꺼져 있고, 안내가 단추 줄 바로 위에
        await show(pg, 'materials');
        s = await joinedNow(pg);
        assert.deepEqual(s.joined, ['materials', 'procedure']);
        assert.deepEqual(s.text, ['← 이전: 2. 이론', '다음: 5. 데이터 →']);
        assert.deepEqual(s.next, { disabled: true, go: 'data' }, '변인 카드를 정하기 전에는 다음 단추가 꺼져 있음');
        assert.ok(s.note && /변인 카드/.test(s.note.text), '까닭을 한 줄로 알림');
        assert.ok(s.note.y >= s.order.b - 1 && s.note.r <= s.vars.x && s.note.b <= s.rowTop, '안내는 왼쪽 칸 순서 카드 아래 빈 자리에 (카드도 단추 줄도 덮지 않음: ' + s.note.y + '~' + s.note.b + ' · 단추 줄 ' + s.rowTop + ')');
        assert.ok(s.docH <= s.vh, '안내가 보여도 스크롤이 생기지 않음 (문서 ' + s.docH + ')');
        await pg.evaluate(p => ReportAI.current.setSection('design', p), PLAN);
        await K.frames(pg);
        s = await joinedNow(pg);
        assert.deepEqual([s.next, s.note], [{ disabled: false, go: 'data' }, null], '다 정하면 켜짐');
        // 왼쪽 준비물 · 순서, 오른쪽 변인 카드(더 넓게). 노트북 한 화면에 다 들어옴
        assert.ok(s.things.r <= s.vars.x && s.order.r <= s.vars.x && s.order.y >= s.things.b - 1, '왼쪽 준비물 아래에 순서, 오른쪽 변인 카드');
        assert.ok(s.vars.w > s.things.w * 1.3, '변인 카드 칸이 더 넓음 (' + s.vars.w + ' · ' + s.things.w + ')');
        assert.ok(s.docH <= s.vh && s.vars.b <= s.rowTop && s.order.b <= s.rowTop, '스크롤 없이 한 화면 (변인 카드 끝 ' + s.vars.b + ' · 단추 줄 ' + s.rowTop + ')');
        assert.ok(s.scrollW <= s.vw);
        await pg.click('.step-next [data-go="data"]:not(.secondary) >> visible=true'); await K.frames(pg);
        assert.deepEqual(await lab(pg, l => [l.current(), l.joined()]), ['data', null]);
        assert.deepEqual(o.errors, []);
    } finally { await o.ctx.close(); }
    // 가설연역(노트북): ① 문제 인식 + ② 가설 설정이 한 화면 — 쓰는 칸 둘(탐구 문제 · 가설)은 왼쪽, 이론은 오른쪽. 스크롤 없음
    const h = await openSeeded('laptop', app);
    try {
        const pg = h.page;
        await ready(pg);
        await pg.click('.flow-pick button[data-flow="hd"]'); await K.frames(pg);
        await pg.click('nav.steps button[data-step="hypothesis"]'); await K.frames(pg);
        const s = await pg.evaluate(() => {
            const box = k => { const r = document.querySelector('[data-key="' + k + '"]').getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom }; };
            const row = Array.from(document.querySelectorAll('.step-next')).filter(e => e.getClientRects().length)[0];
            return { joined: document.querySelector('[data-lab]')._kitFrame.joined(), docH: document.documentElement.scrollHeight, vh: innerHeight, rowTop: row.getBoundingClientRect().top,
                text: Array.from(row.querySelectorAll('button')).filter(b => b.getClientRects().length).map(b => b.textContent.trim()), problem: box('problem'), hypothesis: box('hypothesis'), theory: box('theory') };
        });
        assert.deepEqual(s.joined, ['purpose', 'theory']);
        assert.ok(s.hypothesis.y >= s.problem.b - 1 && s.hypothesis.r <= s.theory.x, '가설 쓰기 칸은 왼쪽 탐구 문제 아래');
        assert.ok(s.docH <= s.vh && s.hypothesis.b <= s.rowTop && s.theory.b <= s.rowTop, '스크롤 없이 한 화면 (문서 ' + s.docH + ')');
        assert.deepEqual(s.text, ['다음: ③ 탐구 설계 →']);
        assert.deepEqual(h.errors, []);
    } finally { await h.ctx.close(); }
    // 태블릿 가로: 합쳐짐 · 가로 스크롤 없음
    const t = await openSeeded('tablet', app);
    try {
        await ready(t.page);
        await t.page.evaluate(p => ReportAI.current.setSection('design', p), PLAN);
        await show(t.page, 'procedure');
        const s = await joinedNow(t.page);
        assert.deepEqual(s.joined, ['materials', 'procedure']);
        assert.ok(s.things.r <= s.vars.x && s.scrollW <= s.vw);
        assert.equal(await nextRows(t.page), 1);
        assert.deepEqual(t.errors, []);
    } finally { await t.ctx.close(); }
    // 폰: 합치지 않음. 4 과정은 변인 카드 → 순서(예전 순서 그대로)
    const ph = await openSeeded('phone', app);
    try {
        await ready(ph.page);
        await ph.page.click('#btnForce'); await K.frames(ph.page);
        await ph.page.evaluate(p => ReportAI.current.setSection('design', p), PLAN);
        await show(ph.page, 'procedure');
        const s = await joinedNow(ph.page);
        assert.equal(s.joined, null);
        assert.equal(s.things, null, '3 준비물은 따로');
        assert.ok(s.order.y >= s.vars.b - 1 && Math.abs(s.order.x - s.vars.x) <= 1, '변인 카드 아래에 순서');
        assert.deepEqual(s.text, ['← 이전: 3. 준비물', '다음: 5. 데이터 →']);
        assert.deepEqual(ph.errors, []);
    } finally { await ph.ctx.close(); }
});
