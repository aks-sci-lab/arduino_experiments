// 공통 부품 기본 블록 화면 시험 (리빌딩 2단계 ⑤, 2026-12-16) — Playwright, js/kit/blocks.js · js/kit/frame.js · css/kit.css
// 시험용 페이지 tests/fixtures/frame/blocks.html (꾸며 낸 용수철 실험, 기본 블록 아홉 가지를 모두 씀)을 기기 네 종류로 연다:
//   측정 표 · 우리 조 점검 · 그래프 칸 · 회차 목록이 값에 따라 바뀜, 가로 스크롤 없음, 넓은 가로 화면 두 칸,
//   물음 칸 · 변인 카드 · 견주기 · 보고서가 보고서 부품(js/report-ai.js)과 이어짐, 숨긴 블록, 받은 글을 HTML 로 읽지 않음.
// 화면 사진은 KIT_SHOTS=<폴더> 를 줄 때만
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const K = require('./kit-page.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const SKIP = !chromium && 'playwright 없음';
const SHOTS = process.env.KIT_SHOTS ? path.resolve(process.env.KIT_SHOTS) : '';
const PAGE = 'tests/fixtures/frame/blocks.html';
const RUNS = [[50, 10.1], [50, 9.9], [50, 10.0], [200, 19.8], [200, 20.1]];   // [질량 g, 10번 오르내린 시간 s]

let browser = null;
test.before(async () => { if (chromium) browser = await chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); });

const open = (dev, query) => K.openKit(browser, dev, { path: PAGE + (query ? '?' + query : '') });
const shot = async (page, dev, name) => {
    if (!SHOTS) return;
    fs.mkdirSync(path.join(SHOTS, dev), { recursive: true });
    await page.screenshot({ path: path.join(SHOTS, dev, 'blocks-' + name + '.png') });
};
const show = async (page, step) => { await page.evaluate(s => window.lab.show(s), step); await K.frames(page); };
const addRuns = page => page.evaluate(rs => rs.forEach(r => window.addRun(r[0], r[1])), RUNS);
const noSideScroll = async (page, where) => {
    const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, vw: innerWidth }));
    assert.ok(m.sw <= m.vw, where + ': 가로 스크롤 없음 (' + m.sw + ' > ' + m.vw + ')');
};
// 블록(이름표)이 지금 화면에 자리를 차지하는지
const visible = (page, key) => page.evaluate(k => { const e = document.querySelector('[data-key="' + k + '"]'); return !!(e && e.getClientRects().length && e.getBoundingClientRect().height > 0); }, key);
const box = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, r: r.right, b: r.bottom }; }, sel);

for (const dev of ['phone', 'tablet', 'laptop', 'board']) {
    test('기본 블록 — ' + K.DEVICES[dev].label + ': 표 · 점검 · 그래프 · 회차 목록이 값에 따라 바뀌고 화면 밖으로 나가지 않음', { skip: SKIP }, async () => {
        const { ctx, page, errors } = await open(dev);
        try {
            await K.frames(page);
            assert.deepEqual(await page.evaluate(() => window.lab.problems), [], '약속을 어긴 곳 없음');

            // 값이 없을 때: 표는 빈 줄 하나, 점검은 한 줄, 회차 목록은 빈 글
            await show(page, 'result');
            assert.equal(await page.locator('[data-key="means"] td.kit-table-empty').textContent(), '회차를 저장하면 같은 조건끼리 묶여요.');
            assert.equal(await page.locator('[data-key="means"] td.kit-table-empty').getAttribute('colspan'), '3');
            assert.equal(await page.locator('[data-key="control"] .kit-check > li').count(), 1);
            // 받은 글은 글자 그대로 — <b> 를 태그로 읽지 않음
            assert.equal(await page.locator('[data-key="control"] .kit-check > li').textContent(), '<b>아직</b> 잰 회차가 없어요');
            assert.equal(await page.locator('[data-key="control"] .kit-check > li b').count(), 0);
            await shot(page, dev, 'result-empty');

            await addRuns(page);
            // 5. 데이터: 회차 목록 카드 다섯 장, 그래프가 그려짐
            await show(page, 'data');
            await noSideScroll(page, '5. 데이터');
            assert.equal(await page.locator('[data-key="runs"] .kit-run').count(), 5);
            const cv = await page.evaluate(() => {
                const c = document.querySelector('[data-key="graph"] canvas'), r = c.getBoundingClientRect();
                const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
                let ink = 0; for (let i = 3; i < d.length; i += 4 * 97) if (d[i]) ink++;
                return { w: r.width, h: r.height, ink };
            });
            assert.ok(cv.w > 200 && cv.h > 120, '그래프 크기 ' + cv.w + '×' + cv.h);
            assert.ok(cv.ink > 20, '그래프에 그린 것이 있음 (' + cv.ink + ')');
            const graph = await box(page, '[data-key="graph"]'), timer = await box(page, '[data-key="timer"]'), runs = await box(page, '[data-key="runs"]');
            const wide = dev !== 'phone';   // 가로로 넓은 화면(태블릿 가로 · 노트북 · 전자칠판)은 두 칸
            if (wide) {
                assert.ok(graph.x >= timer.r - 1, '넓은 가로 화면: 그래프는 측정 도구 오른쪽');
                assert.ok(Math.abs(graph.y - timer.y) <= 2, '두 칸의 윗선이 같음');
            } else assert.ok(graph.y >= timer.b - 1, '좁은 화면: 그래프는 측정 도구 아래');
            assert.ok(runs.y >= Math.max(graph.b, timer.b) - 1, '회차 목록은 두 칸 아래에 길게');
            await shot(page, dev, 'data');

            // 6. 결과: 표 두 줄(세 번보다 적게 잰 조건은 강조), 점검 세 줄
            await show(page, 'result');
            await noSideScroll(page, '6. 결과');
            const table = await page.evaluate(() => {
                const t = document.querySelector('[data-key="means"] table');
                return {
                    head: Array.from(t.querySelectorAll('thead th')).map(h => h.textContent + (h.scope === 'col' ? '' : '!')),
                    rows: Array.from(t.querySelectorAll('tbody tr')).map(r => ({ state: r.getAttribute('data-state') || '', cells: Array.from(r.children).map(c => c.tagName + ':' + c.textContent), bold: r.querySelectorAll('b').length })),
                    numRight: getComputedStyle(t.querySelector('tbody td.kit-num')).textAlign,
                    label: t.parentNode.getAttribute('aria-label')
                };
            });
            assert.deepEqual(table.head, ['추의 질량', '횟수', '평균 주기 (s)']);
            assert.deepEqual(table.rows.map(r => r.cells), [['TH:50 g', 'TD:3', 'TD:1.00 ↕ 0.02'], ['TH:200 g', 'TD:2', 'TD:2.00 ↕ 0.03']]);
            assert.deepEqual(table.rows.map(r => r.state), ['', 'warn']);
            assert.deepEqual(table.rows.map(r => r.bold), [1, 1], 'LabKit.rich 로 준 곳만 굵게');
            assert.equal(table.numRight, 'right');
            assert.equal(table.label, '조건별 평균 주기');
            const items = await page.evaluate(() => Array.from(document.querySelectorAll('[data-key="control"] .kit-check > li')).map(li => li.getAttribute('data-state') + ':' + li.textContent));
            assert.deepEqual(items, [
                'ok:바꾼 것(조작 변인): 추의 질량 · 재는 것(종속 변인): 주기', 'ok:✅ 조건 2가지를 쟀어요',
                'warn:↕ 세 번보다 적게 잰 조건이 있어요세 번씩 재면 오차를 알 수 있어요'
            ]);
            const control = await box(page, '[data-key="control"]'), means = await box(page, '[data-key="means"]');
            if (wide) assert.ok(means.x >= control.r - 1, '넓은 가로 화면: 표(오른쪽 칸으로 옮긴 것)는 점검 오른쪽');
            else assert.ok(means.y >= control.b - 1, '좁은 화면: 표는 점검 아래');
            // 표가 화면보다 넓어지면 표만 옆으로 넘김 (칸을 길게 만들어 봄)
            await page.evaluate(() => window.lab.block('means').part.set({ columns: Array.from({ length: 9 }, (x, i) => ({ label: '아주 긴 칸 이름 ' + i, get: () => '값 ' + i })), rows: [{}] }));
            await K.frames(page);
            await noSideScroll(page, '칸이 아홉 개인 표');
            await shot(page, dev, 'result');
            assert.deepEqual(errors, []);
        } finally { await ctx.close(); }
    });
}

test('보고서 부품과 이어짐: 물음 칸 · 변인 카드 · 견주기 · 보고서가 제 블록 안에 놓이고 글이 같이 바뀜', { skip: SKIP }, async () => {
    const { ctx, page, errors } = await open('laptop');
    try {
        await K.frames(page);
        // 보고서 부품이 만든 칸이 어느 블록 안에 들어갔는지 (가설연역이 기본)
        const where = await page.evaluate(() => {
            const at = sel => { const e = document.querySelector(sel), b = e && e.closest('.kit-block'); return b ? b.getAttribute('data-key') : e ? '블록 밖' : '없음'; };
            return { problem: at('.rai-inline[data-sec="problem"]'), hypothesis: at('.rai-inline[data-sec="hypothesis"]'), design: at('.rai-inline.rai-vc[data-sec="design"]'), verdict: at('.rai-inline[data-sec="verdict"]'), report: at('.rai-card'), compare: at('.rai-cmp') };
        });
        assert.deepEqual(where, { problem: 'think', hypothesis: 'hypothesis', design: 'vars', verdict: 'verdict', report: 'report', compare: 'compare' });
        assert.ok(await page.evaluate(() => !!(window.lab.report && window.lab.report === window.ReportAI.current)), '틀이 보고서 부품을 붙임');
        assert.equal(await page.evaluate(() => document.querySelectorAll('.step-panel > .rai-inline').length), 0, '블록 밖(단계 맨 아래)에 따로 생긴 칸 없음');

        // 물음 칸에 쓴 글이 7. 결론의 보고서 항목에도 같이 들어감
        await show(page, 'purpose');
        assert.ok(await visible(page, 'think'));
        await page.locator('[data-key="think"] textarea').fill('추의 질량이 늘면 주기가 길어질 것이다.');
        await K.frames(page);
        assert.equal(await page.evaluate(() => window.ReportAI.current.state().sections.problem), '추의 질량이 늘면 주기가 길어질 것이다.');

        // 변인 카드를 다 고르기 전에는 '다음' 이 꺼져 있고(안내 한 줄), 고르면 켜짐 — 단추 줄은 틀이 만든 것
        await show(page, 'procedure');
        const next = page.locator('.step-panel[data-step="procedure"] > .step-next [data-go]:not(.secondary)');
        assert.equal(await next.isDisabled(), true);
        assert.match(await page.locator('.step-panel[data-step="procedure"] .rai-gate-note').textContent(), /변인 카드/);
        const card = page.locator('[data-key="vars"] .rai-vc');
        await card.locator('input[data-vc="change"][value="mass"]').check();
        await card.locator('input[data-vc="val1"]').fill('50 g');
        await card.locator('input[data-vc="val2"]').fill('200 g');
        await card.locator('input[data-vc="predict"][value="up"]').check();
        await K.frames(page);
        assert.equal(await next.isDisabled(), false, '변인 카드를 다 고르면 다음으로 갈 수 있음');
        await shot(page, 'laptop', 'procedure');

        // 견주기: 예상(길어진다)과 결과(재 보니 길어짐)가 나란히
        await addRuns(page);
        await show(page, 'result');
        const cmp = await page.locator('[data-key="compare"]').textContent();
        assert.match(cmp, /길어진다/);
        assert.match(cmp, /주기 1\.00 s → 2\.00 s/);
        assert.match(cmp, /예상과 같은 방향/);
        await shot(page, 'laptop', 'result-compare');
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});

test('진행 방법이 7단계뿐인 실험: 가설 · 판정 물음 칸은 자리를 차지하지 않고, 우리 생각 · 변인 카드는 그대로', { skip: SKIP }, async () => {
    const { ctx, page, errors } = await open('phone', 'flows=0');
    try {
        await K.frames(page);
        assert.deepEqual(await page.evaluate(() => window.lab.problems), []);
        await show(page, 'purpose');
        assert.equal(await visible(page, 'think'), true, '1. 목적의 우리 생각 칸');
        await show(page, 'theory');
        assert.equal(await visible(page, 'hypothesis'), false, '가설 칸은 가설연역에만 있음 → 빈 자리도 없음');
        await show(page, 'procedure');
        assert.equal(await visible(page, 'vars'), true);
        await show(page, 'conclusion');
        assert.equal(await visible(page, 'verdict'), false);
        assert.equal(await visible(page, 'report'), true);
        await noSideScroll(page, '7. 결론');
        await shot(page, 'phone', 'seven-conclusion');
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});

test('숨긴 블록: 물음 칸 · 견주기는 화면에서 빠지고(글은 보고서에 남음), 꼭 있는 블록은 숨겨지지 않음', { skip: SKIP }, async () => {
    const { ctx, page, errors } = await open('laptop', 'layout=b');
    try {
        await K.frames(page);
        const problems = await page.evaluate(() => window.lab.problems);
        assert.equal(problems.length, 3, problems.join(' / '));
        ['vars', 'report', 'means'].forEach(k => assert.ok(problems.some(p => p.indexOf('"' + k + '"') >= 0), k + ' 는 꼭 있는 블록이라 숨길 수 없다는 알림: ' + problems.join(' / ')));
        assert.deepEqual(await page.evaluate(() => window.lab.blocks().filter(b => b.hidden).map(b => b.key)), ['think', 'compare']);
        // 숨긴 물음 칸: 보고서 부품의 칸은 숨긴 자리 안에 생김 → 1. 목적 화면 어디에도 안 보임
        await show(page, 'purpose');
        assert.equal(await visible(page, 'think'), false);
        assert.equal(await page.evaluate(() => { const b = document.querySelector('.rai-inline[data-sec="problem"]'); return b ? (b.closest('.kit-off') ? '숨긴 자리' : '화면') : '없음'; }), '숨긴 자리');
        assert.equal(await page.evaluate(() => document.querySelectorAll('.step-panel[data-step="purpose"] .rai-inline').length), 0);
        // 그래도 보고서에는 그 항목이 있음 (숨긴 것은 단계 안의 칸뿐)
        assert.ok(await page.evaluate(() => !!document.querySelector('#rai-tabs [data-tab="problem"], .rai-tabs [data-tab="problem"]')), '보고서의 탐구 문제 항목은 그대로');
        await addRuns(page);
        await show(page, 'result');
        assert.equal(await visible(page, 'compare'), false);
        assert.equal(await visible(page, 'means'), true);
        // 5. 데이터: 회차 목록을 맨 앞으로 옮긴 순서
        await show(page, 'data');
        const runs = await box(page, '[data-key="runs"]'), timer = await box(page, '[data-key="timer"]');
        assert.ok(runs.b <= timer.y + 1, '회차 목록이 측정 도구 위');
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});

test('그래프 칸: 짚어 둔 자리에 들어가고(없으면 카드 맨 아래) 높이는 화면 높이의 0.42배(240~460px)', { skip: SKIP }, async () => {
    const where = async (dev, query) => {
        const { ctx, page, errors } = await open(dev, query);
        try {
            await addRuns(page);
            await show(page, 'data');
            const m = await page.evaluate(() => {
                const c = document.querySelector('[data-key="graph"] canvas').getBoundingClientRect(), n = document.getElementById('graphNote').getBoundingClientRect();
                return { top: c.top, bottom: c.bottom, h: c.height, noteTop: n.top, noteBottom: n.bottom, vh: innerHeight, inSpot: !!document.querySelector('[data-graph-spot] > .kit-graph > canvas') };
            });
            assert.deepEqual(errors, []);
            return m;
        } finally { await ctx.close(); }
    };
    for (const dev of ['phone', 'laptop']) {
        const a = await where(dev, '');
        assert.ok(a.inSpot && a.bottom <= a.noteTop + 1, dev + ': 그래프가 짚어 둔 자리(풀이 글 위)에 있음');
        const want = Math.min(460, Math.max(240, 0.42 * a.vh));
        assert.ok(Math.abs(a.h - want) <= 1, dev + ': 그래프 높이 ' + a.h + ' (바라는 값 ' + want.toFixed(1) + ')');
    }
    const b = await where('phone', 'spot=0');
    assert.ok(!b.inSpot && b.top >= b.noteBottom - 1, '자리를 짚어 두지 않으면 카드 맨 아래(풀이 글 아래)');
});

test('공통 그래프를 안 불러온 페이지: 그래프 칸만 알림에 적히고 나머지 화면은 그대로', { skip: SKIP }, async () => {
    const { ctx, page, errors } = await open('tablet', 'nograph=1');
    try {
        await K.frames(page);
        assert.deepEqual(await page.evaluate(() => window.lab.problems), ['블록을 그리다 오류: "graph" — 공통 그래프(js/lab-chart.js)를 불러오지 않았어요']);
        await addRuns(page);
        await show(page, 'data');
        assert.equal(await page.locator('[data-key="runs"] .kit-run').count(), 5);
        assert.equal(await page.evaluate(() => window.lab.block('graph').part), null);
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});
