// 공통 부품 실험 틀 · 블록 화면 시험 (리빌딩 2단계 ③ ④, 2026-12-16) — Playwright, js/kit/frame.js · css/kit.css
// 시험용 페이지 tests/fixtures/frame/sample.html 을 기기 네 종류로 열어 틀의 화면 약속을 잰다:
//   머리 한 줄 · 가로 스크롤 없음 · 단추 44px(이전 · 다음은 48px) · '다음' 단추가 모든 단계에서 같은 자리 · 넓은 가로 화면 두 칸.
// 그리고 단계 넘기기 · 순서 바꾸기와 숨기기 · 블록 그리기 · 진행 방법(가설연역) · 발표 보기 · 크게 보기. 화면 사진은 KIT_SHOTS=<폴더> 를 줄 때
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const K = require('./kit-page.cjs');
const { loadLabStore } = require('./fake-lab-store.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const SKIP = !chromium && 'playwright 없음';
const SHOTS = process.env.KIT_SHOTS ? path.resolve(process.env.KIT_SHOTS) : '';
const PAGE = 'tests/fixtures/frame/sample.html';
const SEVEN = ['purpose', 'theory', 'materials', 'procedure', 'data', 'result', 'conclusion'];
const BROKEN = '블록을 그리다 오류: "broken" — 일부러 낸 오류';   // 시험용 페이지가 일부러 넣어 둔 것

let browser = null;
test.before(async () => { if (chromium) browser = await chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); });

const open = (dev, query, more) => K.openKit(browser, dev, Object.assign({ path: PAGE + (query ? '?' + query : '') }, more || {}));
const shot = async (page, dev, name) => {
    if (!SHOTS) return;
    fs.mkdirSync(path.join(SHOTS, dev), { recursive: true });
    await page.screenshot({ path: path.join(SHOTS, dev, name + '.png') });
};
const show = async (page, step) => { await page.evaluate(s => window.lab.show(s), step); await K.frames(page); };
// 지금 화면에서 잰 값 (모두 화면 px)
const measure = page => page.evaluate(() => {
    const box = e => { if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, r: r.right, b: r.bottom }; };
    const one = s => document.querySelector(s), all = s => Array.from(document.querySelectorAll(s));
    const panel = one('.step-panel:not([hidden])'), root = one('[data-lab]');
    return {
        vw: innerWidth, vh: innerHeight, scrollW: document.documentElement.scrollWidth,
        root: box(root), head: box(one('.kit-head')), h1: box(one('.kit-head > h1')), back: box(one('.kit-back')), backText: box(one('.kit-back-text')),
        nav: box(one('nav.steps')), navScroll: one('nav.steps').scrollWidth - one('nav.steps').clientWidth,
        tabs: all('nav.steps button').map(box), on: box(one('nav.steps button[aria-selected="true"]')),
        step: panel ? panel.getAttribute('data-step') : '',
        row: box(panel && panel.querySelector(':scope > .step-next')),
        prev: box(panel && panel.querySelector(':scope > .step-next [data-go].secondary')),
        next: box(panel && panel.querySelector(':scope > .step-next [data-go]:not(.secondary)')),
        buttons: all('.step-panel:not([hidden]) button, .kit-head a, .kit-head button').filter(b => b.getClientRects().length).map(b => ({ t: b.textContent.trim().slice(0, 14), h: b.getBoundingClientRect().height, w: b.getBoundingClientRect().width })),
    };
});
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= (tol == null ? 1 : tol), (msg || '') + ' (' + a + ' ≠ ' + b + ')');

for (const dev of ['phone', 'tablet', 'laptop', 'board']) {
    test('틀 모양 — ' + K.DEVICES[dev].label + ': 머리 한 줄 · 가로 스크롤 없음 · 단추 크기 · 다음 단추가 같은 자리', { skip: SKIP }, async () => {
        const { ctx, page, errors } = await open(dev);
        try {
            await K.frames(page);
            assert.deepEqual(await page.evaluate(() => window.lab.problems), [BROKEN], '시험용 페이지는 일부러 낸 오류 하나만');
            const seen = {};
            for (const step of SEVEN) {
                await show(page, step);
                const m = await measure(page);
                assert.equal(m.step, step);
                assert.ok(m.scrollW <= m.vw, step + ': 가로 스크롤 없음 (' + m.scrollW + ' > ' + m.vw + ')');
                // 머리 한 줄: ← 메인 · 제목이 같은 줄, 제목은 한 줄
                assert.ok(m.head.h <= 56, step + ': 머리 높이 ' + m.head.h);
                assert.ok(m.h1.h <= 40, step + ': 제목은 한 줄 (' + m.h1.h + ')');
                assert.ok(m.back.r <= m.h1.x + 1 && Math.abs((m.back.y + m.back.h / 2) - (m.h1.y + m.h1.h / 2)) <= 4, step + ': ← 메인과 제목이 같은 줄');
                assert.ok(m.back.w >= 44 && m.back.h >= 44, '메인으로 단추 44px');
                assert.ok(m.h1.r <= m.vw && m.h1.w >= 120, step + ': 제목이 화면 안');
                // 단계 탭: 한 줄, 44px, 고른 탭이 보이는 곳에
                assert.equal(m.tabs.length, 7);
                assert.ok(m.tabs.every(t => t.h >= 44), step + ': 단계 탭 44px');
                assert.ok(m.tabs.every(t => Math.abs(t.y - m.tabs[0].y) <= 1), step + ': 단계 탭은 한 줄');
                assert.ok(m.on.x >= -1 && m.on.r <= m.vw + 1, step + ': 고른 탭이 화면 안 (' + m.on.x + '…' + m.on.r + ')');
                // 단추: 모두 44px, 이전 · 다음은 48px
                for (const b of m.buttons) assert.ok(b.h >= 44, step + ': 단추 "' + b.t + '" 높이 ' + b.h);
                for (const b of [m.prev, m.next]) if (b) assert.ok(b.h >= 48, step + ': 이전 · 다음 단추 48px');
                // 단추 줄은 화면 맨 아래, 주 단추(다음)는 오른쪽
                near(m.row.b, m.vh, 1, step + ': 단추 줄이 화면 아래에 붙음');
                if (m.next) { near(m.next.r, m.root.r - 16, 1, step + ': 다음 단추는 오른쪽 끝'); seen.next = seen.next || m.next; near(m.next.y, seen.next.y, 1, step + ': 다음 단추 높이가 같은 자리'); near(m.next.r, seen.next.r, 1, step + ': 다음 단추가 같은 자리'); }
                if (m.prev) { near(m.prev.x, m.root.x + 16, 1, step + ': 이전 단추는 왼쪽 끝'); seen.prev = seen.prev || m.prev; near(m.prev.y, seen.prev.y, 1, step + ': 이전 단추가 같은 자리'); }
                if (m.prev && m.next) assert.ok(m.prev.r <= m.next.x, step + ': 이전 · 다음 단추가 겹치지 않음');
                assert.equal(!!m.prev, step !== 'purpose'); assert.equal(!!m.next, step !== 'conclusion');
                if (step === 'purpose' || step === 'data') await shot(page, dev, step);
            }
            if (dev === 'phone') {
                const m = await measure(page);
                assert.ok(m.navScroll > 0, '폰: 탭 줄만 옆으로 넘김');
                assert.ok(m.backText.w <= 2, '폰: ← 만 보임 (글은 읽어 주는 기기용)');
                assert.equal(await page.getAttribute('.kit-back', 'aria-label'), '메인 페이지로');
            } else {
                assert.equal((await measure(page)).navScroll, 0, '넓은 화면: 탭이 한 줄에 다 보임');
            }
            // 5 데이터: 넓은 가로 화면은 두 칸(왼쪽 측정 도구, 오른쪽 그래프), 길게 놓는 블록은 위 · 아래. 폰은 한 줄로
            await show(page, 'data');
            const pos = await page.evaluate(() => {
                const y = k => { const r = document.querySelector('[data-key="' + k + '"]').getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom }; };
                return { plan: y('plan'), timer: y('timer'), graph: y('graph'), runs: y('runs'), split: !!document.querySelector('.step-panel[data-step="data"] > .lab-split > .lab-main > [data-key="timer"]') && !!document.querySelector('.lab-split > .lab-side > [data-key="graph"]') };
            });
            assert.ok(pos.split, '틀이 두 칸 묶음(.lab-split)을 만듦');
            assert.ok(pos.plan.b <= pos.timer.y && pos.plan.b <= pos.graph.y, '길게 놓는 블록(계획)은 두 칸 위');
            assert.ok(pos.runs.y >= pos.timer.b - 1 && pos.runs.y >= pos.graph.b - 1, '길게 놓는 블록(회차)은 두 칸 아래');
            if (dev === 'phone') assert.ok(pos.graph.y >= pos.timer.b - 1, '폰: 그래프는 측정 도구 아래');
            else { assert.ok(pos.graph.x >= pos.timer.r - 1, dev + ': 그래프는 측정 도구 오른쪽'); near(pos.graph.y, pos.timer.y, 2, dev + ': 두 칸의 윗선이 같음'); }
            assert.deepEqual(errors, []);
        } finally { await ctx.close(); }
    });
}

test('단계 넘기기: 다음 · 이전 단추, 탭, 본 단계 표시, 작은 탭이 있는 단계', { skip: SKIP }, async () => {
    const { ctx, page, errors } = await open('tablet');
    try {
        await K.frames(page);
        assert.equal(await page.evaluate(() => window.lab.current()), 'purpose');
        await page.click('.step-panel:not([hidden]) > .step-next [data-go="theory"]');
        await K.frames(page);
        assert.equal(await page.evaluate(() => window.lab.current()), 'theory');
        // 2 이론: 작은 탭(data-subtab)은 예전처럼 저절로 만들어지고, 단추 줄은 여전히 맨 아래
        assert.deepEqual(await page.$$eval('.step-panel[data-step="theory"] nav.subtabs button', b => b.map(x => x.textContent)), ['주기', '용수철 상수']);
        const m = await measure(page);
        near(m.row.b, m.vh, 1, '작은 탭이 있어도 단추 줄이 화면 아래');
        assert.equal(await page.$eval('.step-panel[data-step="theory"]', p => p.lastElementChild.className), 'step-next');
        await page.click('nav.steps button[data-step="data"]');
        await K.frames(page);
        assert.equal(await page.evaluate(() => window.lab.current()), 'data');
        await page.click('.step-panel:not([hidden]) > .step-next [data-go="procedure"]');
        await K.frames(page);
        assert.equal(await page.evaluate(() => window.lab.current()), 'procedure');
        assert.deepEqual(await page.evaluate(() => window.shown), ['purpose', 'theory', 'data', 'procedure'], '페이지의 onShow 가 단계마다 불림');
        assert.deepEqual(await page.$$eval('nav.steps button.done', b => b.map(x => x.dataset.step)), ['purpose', 'theory', 'procedure', 'data']);
        // 화살표 키로도 (단계 부품 그대로)
        await page.focus('nav.steps button[aria-selected="true"]');
        await page.keyboard.press('ArrowRight');
        assert.equal(await page.evaluate(() => window.lab.current()), 'data');
        // 다시 열면 보던 단계에서 이어짐 (실험 이름으로 기억)
        await page.reload(); await page.waitForFunction(() => !!window.lab); await K.frames(page);
        assert.equal(await page.evaluate(() => window.lab.current()), 'data');
        assert.ok(await page.evaluate(() => !!localStorage.getItem('lab-steps:frame-sample')), '저장 이름은 실험 이름');
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});

test('순서 바꾸기 · 숨기기: 코드의 목록만 바꿔도 화면이 따라오고, 꼭 있는 블록은 남음', { skip: SKIP }, async () => {
    const { ctx, page, errors } = await open('laptop', 'layout=b');
    try {
        await K.frames(page);
        const r = await page.evaluate(() => ({
            problems: window.lab.problems, layout: window.lab.layout(),
            data: Array.from(document.querySelectorAll('.step-panel[data-step="data"] [data-key]')).map(e => e.dataset.key),
            split: !!document.querySelector('.step-panel[data-step="data"] .lab-split'),
            purpose: Array.from(document.querySelectorAll('.step-panel[data-step="purpose"] [data-key]')).map(e => e.dataset.key),
            materials: Array.from(document.querySelectorAll('.step-panel[data-step="materials"] [data-key]')).map(e => e.dataset.key),
            off: Array.from(document.querySelectorAll('.kit-off > [data-key]')).map(e => e.dataset.key),
            offShown: !!document.querySelector('.kit-off').getClientRects().length,
            kinds: window.lab.blocks('data').map(b => b.key + ':' + b.kind + ':' + b.side + ':' + b.hidden),
            look: window.lab.block('look').hidden, none: window.lab.block('nothing'),
        }));
        // data: runs 를 맨 앞으로 — runs(길게) 가 첫 칸 블록보다 앞이라 위로, plan(길게)도 위, timer 는 왼쪽, graph 는 오른쪽
        assert.deepEqual(r.layout.order.data, ['runs', 'timer', 'plan', 'graph']);
        assert.deepEqual(r.data, ['runs', 'timer', 'graph', 'plan'], '화면 순서: 위(runs) → 두 칸(timer | graph) → 아래(plan)');
        assert.ok(r.split);
        assert.deepEqual(r.purpose, ['ask'], '숨긴 look 은 단계에서 빠짐');
        assert.deepEqual(r.materials, ['safety'], '꼭 있는 블록(data-must)은 남고 things 만 숨음');
        assert.deepEqual(r.off.sort(), ['look', 'things']);
        assert.equal(r.offShown, false, '숨긴 블록은 화면에 없음(문서에는 남아 있어 id 가 깨지지 않음)');
        assert.deepEqual(r.layout.hide, ['look', 'things']);
        assert.deepEqual(r.kinds, ['plan:optional:wide:false', 'timer:must:main:false', 'graph:extra:side:false', 'runs:optional:wide:false']);
        assert.equal(r.look, true); assert.equal(r.none, null);
        assert.deepEqual(r.problems, [
            '꼭 있는 블록은 숨길 수 없어요: "timer"', '꼭 있는 블록은 숨길 수 없어요: "safety"',
            '[purpose] 다른 단계(data)의 블록은 옮길 수 없어요: "runs"', '[purpose] 순서에 적힌 블록이 없어요: "nothing"', BROKEN]);
        // 순서를 바꾼 뒤에도 화면 약속은 그대로
        await show(page, 'data');
        const m = await measure(page);
        assert.ok(m.scrollW <= m.vw); near(m.row.b, m.vh, 1, '단추 줄이 화면 아래');
        await shot(page, 'laptop', 'layout-b-data');
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});

test('두 칸 모양(data-split): 왼쪽을 더 넓게 · 좁은 화면에서는 오른쪽 칸이 먼저, 적지 않으면 예전 그대로', { skip: SKIP }, async () => {
    const read = page => page.evaluate(() => {
        const sp = document.querySelector('.step-panel[data-step="data"] .lab-split');
        const a = sp.querySelector(':scope > .lab-main').getBoundingClientRect(), b = sp.querySelector(':scope > .lab-side').getBoundingClientRect();
        return { cls: sp.className, order: Array.from(sp.children).map(e => e.className), display: getComputedStyle(sp).display,
            main: { x: a.left, y: a.top, w: a.width }, side: { x: b.left, y: b.top, w: b.width }, problems: window.lab.problems };
    });
    // 넓은 가로 화면: 왼쪽(main)이 더 넓고, 문서에서는 오른쪽 칸이 먼저여도 자리는 왼쪽 main · 오른쪽 side
    {
        const { ctx, page, errors } = await open('laptop', 'split=main-wide+side-first');
        try {
            await K.frames(page); await show(page, 'data');
            const r = await read(page);
            assert.equal(r.cls, 'lab-split main-wide');
            assert.deepEqual(r.order, ['lab-side', 'lab-main'], '문서 순서는 오른쪽 칸 먼저');
            assert.equal(r.display, 'grid');
            assert.ok(r.side.x > r.main.x + r.main.w - 1, '넓은 화면의 자리는 그대로: main 왼쪽 · side 오른쪽');
            assert.ok(r.main.w > r.side.w * 1.3, '왼쪽이 더 넓음 (' + r.main.w + ' : ' + r.side.w + ')');
            near(r.main.y, r.side.y, 1, '두 칸이 같은 높이에서 시작');
            assert.deepEqual(r.problems, [BROKEN]);
            assert.deepEqual(errors, []);
        } finally { await ctx.close(); }
    }
    // 좁은 화면(한 칸): 오른쪽 칸 블록이 먼저
    {
        const { ctx, page, errors } = await open('phone', 'split=main-wide+side-first');
        try {
            await K.frames(page); await show(page, 'data');
            const r = await read(page);
            assert.equal(r.display, 'block');
            assert.ok(r.side.y < r.main.y, '한 칸에서는 오른쪽 칸 블록이 위');
            const m = await measure(page);
            assert.ok(m.scrollW <= m.vw, '가로 스크롤 없음');
            assert.deepEqual(errors, []);
        } finally { await ctx.close(); }
    }
    // 적지 않은 페이지: 예전 그대로 (main 먼저, 덧붙는 모양 없음)
    {
        const { ctx, page } = await open('laptop', '');
        try {
            await K.frames(page); await show(page, 'data');
            const r = await read(page);
            assert.equal(r.cls, 'lab-split');
            assert.deepEqual(r.order, ['lab-main', 'lab-side']);
        } finally { await ctx.close(); }
    }
});

test('머리 · 띠 자리(data-slot): 단계 밖에 적은 것이 그 자리로 가고, 머리의 기기 고르기는 한 칸 화면에서 작은 고르기로', { skip: SKIP }, async () => {
    const read = page => page.evaluate(() => {
        const box = e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, b: r.bottom }; };
        const one = s => document.querySelector(s), sel = one('.kit-head .device-switch select'), sw = one('.kit-head .device-switch');
        return {
            deviceIn: one('#slotDevice').parentNode.className, noteIn: one('#slotNote').parentNode.className, badIn: one('#slotBad').parentNode.getAttribute('data-lab') != null,
            head: box(one('.kit-head')), h1: box(one('.kit-head > h1')), sel: box(sel), note: box(one('#slotNote')), nav: box(one('nav.steps')),
            labelSize: parseFloat(getComputedStyle(sw).fontSize), selColor: getComputedStyle(sel).color, mark: getComputedStyle(sw, '::before').content,
            optionColor: getComputedStyle(sel.options[0]).color,
            problems: window.lab.problems, scrollW: document.documentElement.scrollWidth, vw: innerWidth
        };
    });
    for (const dev of ['phone', 'laptop']) {
        const { ctx, page, errors } = await open(dev, 'slot=1&flows=1');
        try {
            await K.frames(page);
            const r = await read(page);
            assert.match(r.deviceIn, /kit-head-status/, dev + ': status 자리 = 머리 한 줄 안');
            assert.equal(r.noteIn, 'kit-bar', dev + ': bar 자리 = 머리 아래 띠');
            assert.ok(r.note.y >= r.head.b - 1 && r.note.b <= r.nav.y + 1, dev + ': 안내는 머리와 단계 탭 사이');
            assert.equal(r.badIn, true, dev + ': 모르는 자리의 것은 옮기지 않음');
            assert.equal(r.problems.filter(p => /모르는 자리예요: data-slot="nowhere"/.test(p)).length, 1, dev + ': 모르는 자리는 알림 한 번');
            assert.equal(r.problems.length, 2, dev + ': 그 밖에는 일부러 낸 오류 하나만 (' + r.problems.join(' | ') + ')');
            assert.ok(r.head.h <= 64, dev + ': 기기 고르기 · 진행 방법이 함께 있어도 머리 한 줄 (' + r.head.h + 'px)');
            assert.ok(r.sel.h >= 44, dev + ': 고르기 높이 44px 이상');
            assert.ok(r.scrollW <= r.vw, dev + ': 가로 스크롤 없음');
            if (dev === 'phone') {
                assert.ok(r.sel.w <= 60, '폰: 작은 고르기 (' + r.sel.w + 'px)');
                assert.equal(r.labelSize, 0, "폰: '이 기기:' 글은 숨김");
                assert.match(r.mark, /📱/, '폰: 지금 기기의 그림 글자가 보임');
                assert.match(r.selColor, /rgba\(0, 0, 0, 0\)|transparent/, '폰: 고르기 칸의 글은 감춤');
                assert.doesNotMatch(r.optionColor, /rgba\(0, 0, 0, 0\)|transparent/, '폰: 펼친 목록의 글은 그대로 보임');
                assert.ok(r.h1.w >= 90, '폰: 제목 자리가 남음 (' + r.h1.w + 'px)');
                // 기기를 바꾸면 그림 글자도 따라 바뀜
                await page.selectOption('.kit-head .device-switch select', 'tablet');
                assert.match(await page.evaluate(() => getComputedStyle(document.querySelector('.kit-head .device-switch'), '::before').content), /📟/);
            } else {
                assert.ok(r.labelSize > 0 && r.sel.w > 100, "넓은 가로 화면: '이 기기:' 글과 고르기가 그대로 (" + r.sel.w + 'px)');
            }
            assert.deepEqual(errors, []);
        } finally { await ctx.close(); }
    }
});

test('블록 그리기: 종류의 render 가 한 번 불리고, 하나가 실패해도 나머지 화면은 그대로 · 제목은 페이지 것', { skip: SKIP }, async () => {
    const { ctx, page, errors } = await open('laptop');
    try {
        await K.frames(page);
        const r = await page.evaluate(() => ({
            rendered: document.querySelector('[data-key="graph"]').getAttribute('data-rendered'),
            again: window.LabKit.frame() === window.lab,
            heads: document.querySelectorAll('.kit-head').length, navs: document.querySelectorAll('nav.steps').length, rows: document.querySelectorAll('.step-next').length,
            h1: document.querySelector('.kit-head > h1').textContent, h1s: document.querySelectorAll('h1').length,
            marks: Array.from(document.querySelectorAll('.kit-block')).length, kindAttr: document.querySelector('[data-key="timer"]').getAttribute('data-kind'),
            slots: ['status', 'seat', 'bar', 'nope'].map(n => { const s = window.lab.slot(n); return s ? s.className : null; }),
            framed: document.documentElement.classList.contains('kit-framed'), steps: window.lab.steps.length,
        }));
        assert.equal(r.rendered, 'graph@data@frame-sample', 'render(el, { key, step, exp })');
        assert.equal(r.again, true, '두 번 불러도 틀은 하나');
        assert.deepEqual([r.heads, r.navs, r.rows], [1, 1, 7]);
        assert.match(r.h1, /용수철에 매단 추의 주기/, '페이지에 적은 제목을 씀');
        assert.equal(r.h1s, 1);
        assert.equal(r.marks, 14, '블록마다 표시'); assert.equal(r.kindAttr, 'must');
        assert.deepEqual(r.slots, ['kit-head-slot kit-head-status', 'kit-head-slot kit-head-seat', 'kit-bar', null]);
        assert.ok(r.framed); assert.equal(r.steps, 7);
        // 실패한 블록이 있는 단계도 열리고 글이 보임
        await show(page, 'result');
        assert.ok(await page.isVisible('[data-key="broken"]'));
        assert.ok(await page.isVisible('[data-key="compare"]'));
        // 틀의 알림 자리: 이전 · 다음 단추 줄 위
        await page.evaluate(() => { window.LabKit.notice('3회차를 지웠어요', { undo: () => { } }); });
        await K.frames(page);
        const n = await page.evaluate(() => ({ n: document.querySelector('.kit-notice').getBoundingClientRect().bottom, row: document.querySelector('.step-panel:not([hidden]) > .step-next').getBoundingClientRect().top }));
        assert.ok(n.n <= n.row + 1, '알림이 단추 줄을 가리지 않음 (' + n.n + ' > ' + n.row + ')');
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});

for (const dev of ['phone', 'laptop']) {
    test('진행 방법(가설연역) — ' + K.DEVICES[dev].name + ': 고르기가 머리에 들어가고, 여섯 단계로 바뀌어도 화면 약속 그대로', { skip: SKIP }, async () => {
        const { ctx, page, errors } = await open(dev, 'flows=1');
        try {
            await K.frames(page);
            assert.ok(await page.isVisible('.kit-head > .flow-pick'), '진행 방법 고르기는 머리 안');
            let m = await measure(page);
            assert.ok(m.scrollW <= m.vw);
            assert.ok(m.h1.w >= 120, '제목이 눌려 사라지지 않음 (' + m.h1.w + ')');
            assert.ok(m.head.h <= 56, '고르기까지 머리 한 줄 (' + m.head.h + ')');
            if (dev === 'laptop') await page.click('.flow-pick button[data-flow="hd"]');
            else {
                // 좁은 화면: 지금 고른 방법 하나만 알약으로 보이고, 누르면 팝업에서 고름
                assert.deepEqual(await page.$$eval('.kit-head > .flow-pick button', bs => bs.map(b => b.dataset.flow + ':' + (b.getBoundingClientRect().width > 40))), ['report:true', 'hd:false']);
                const chip = await page.evaluate(() => { const r = document.querySelector('.flow-pick button[aria-pressed="true"]').getBoundingClientRect(); return { h: r.height, r: r.right, vw: innerWidth }; });
                assert.ok(chip.h >= 44 && chip.r <= chip.vw, '알약 44px, 화면 안 ' + JSON.stringify(chip));
                await page.click('.flow-pick button[aria-pressed="true"]');
                await K.shown(page);
                assert.deepEqual(await page.$$eval('.kit-popup .kit-item', is => is.map(i => i.querySelector('.kit-item-label, b, span').textContent.trim())), ['📋 7단계', '🔍 가설연역']);
                await shot(page, dev, 'flow-pick-popup');
                await page.locator('.kit-popup .kit-item', { hasText: '가설연역' }).click();
                await K.gone(page);
                assert.equal(await page.getAttribute('.flow-pick button[data-flow="hd"]', 'aria-pressed'), 'true');
            }
            await K.frames(page);
            m = await measure(page);
            assert.ok(m.head.h <= 56, '방법을 바꾼 뒤에도 머리 한 줄 (' + m.head.h + ')');
            assert.deepEqual(await page.$$eval('nav.steps button', b => b.map(x => x.textContent)), ['①문제 인식', '②가설 설정', '③탐구 설계', '④탐구 수행', '⑤자료 해석', '⑥결론 도출']);
            for (const step of ['problem', 'design', 'perform', 'conclude']) {
                await show(page, step);
                m = await measure(page);
                assert.ok(m.scrollW <= m.vw, step + ': 가로 스크롤 없음');
                assert.ok(m.tabs.every(t => t.h >= 44) && m.tabs.every(t => Math.abs(t.y - m.tabs[0].y) <= 1), step + ': 탭 한 줄 44px');
                assert.ok(m.on.x >= -1 && m.on.r <= m.vw + 1, step + ': 고른 탭이 화면 안');
                // 묶인 단계(③ = 준비물 + 과정)는 마지막 패널의 단추 줄만 보임
                const rows = await page.$$eval('.step-panel:not([hidden]) > .step-next', rs => rs.filter(r => r.getClientRects().length).map(r => ({ b: r.getBoundingClientRect().bottom, t: r.textContent })));
                assert.equal(rows.length, 1, step + ': 단추 줄 하나');
                near(rows[0].b, m.vh, 1, step + ': 단추 줄이 화면 아래');
                const bs = await page.$$eval('.step-panel:not([hidden]) > .step-next:not([hidden]) button', b => b.map(x => { const r = x.getBoundingClientRect(); return { h: r.height, x: r.left, r: r.right, t: x.textContent }; }));
                assert.ok(bs.every(b => b.h >= 48 && b.x >= 0 && b.r <= m.vw), step + ': 이전 · 다음 단추가 화면 안 48px ' + JSON.stringify(bs));
                if (bs.length === 2) assert.ok(bs[0].r <= bs[1].x, step + ': 겹치지 않음');
            }
            await shot(page, dev, 'hd-perform');
            assert.deepEqual(errors, []);
        } finally { await ctx.close(); }
    });
}

test('발표 보기(?present=1) · 크게 보기: 머리는 숨고 단추 줄은 제자리, 크게 보기에서도 가로 스크롤 없음', { skip: SKIP }, async () => {
    const a = await open('laptop', 'present=1');
    try {
        await K.frames(a.page);
        const r = await a.page.evaluate(() => ({
            present: document.documentElement.classList.contains('lab-present'),
            head: document.querySelector('.kit-head').getClientRects().length,
            pos: getComputedStyle(document.querySelector('.step-panel:not([hidden]) > .step-next')).position,
            nav: document.querySelector('nav.steps').getClientRects().length,
        }));
        assert.deepEqual(r, { present: true, head: 0, pos: 'static', nav: 1 });
        assert.deepEqual(a.errors, []);
    } finally { await a.ctx.close(); }
    const b = await open('laptop');
    try {
        await K.frames(b.page);
        await b.page.evaluate(() => window.LabUI.toggleBigView());
        await K.frames(b.page);
        assert.ok(await b.page.evaluate(() => document.documentElement.classList.contains('big-view')));
        for (const step of ['purpose', 'data']) {
            await show(b.page, step);
            const m = await measure(b.page);
            assert.ok(m.scrollW <= m.vw, '크게 보기 ' + step + ': 가로 스크롤 없음 (' + m.scrollW + ')');
            assert.ok(m.next.b <= m.vh + 1 && m.next.r <= m.vw + 1, '크게 보기 ' + step + ': 다음 단추가 화면 안');
        }
        await shot(b.page, 'laptop', 'big-view-data');
        assert.deepEqual(b.errors, []);
    } finally { await b.ctx.close(); }
});

test('수업 연결과 함께: 수업 띠는 머리 아래, 선생님이 열지 않은 단계는 틀의 탭에서도 잠김, 제목은 실험 목록에서', { skip: SKIP, timeout: 60000 }, async () => {
    const app = loadLabStore();
    const cls = await app.post({ action: 'createClass', ban: 3, nStudents: 4, groupSize: 2, exp: 'vrocket', stage: 2 });
    assert.equal(cls.ok, true, cls.error);
    const { ctx, page, errors } = await open('phone', 'exp=vrocket&share=1&noh1=1&c=' + cls.classCode + '&s=' + cls.space, { store: app });
    try {
        await page.waitForSelector('#cs-cpick:not([hidden])');
        assert.equal(await page.$eval('.kit-head > h1', h => h.textContent), '🚀 발포 비타민 로켓 (고등 · 가설 검증)', '제목을 적지 않으면 실험 목록의 그림 글자 + 이름');
        assert.ok(await page.evaluate(() => !!document.querySelector('.kit-bar .cs-bar')), '수업 띠가 틀의 띠 자리에 들어감');
        await page.selectOption('#cs-cjo', '1'); await page.selectOption('#cs-cnum', '1'); await page.click('#cs-cjoin');
        await page.waitForSelector('#cs-cjoined:not([hidden])');
        await page.waitForFunction(() => document.querySelectorAll('nav.steps button.cs-locked').length > 0);
        await K.frames(page);
        const r = await page.evaluate(() => {
            const b = s => document.querySelector(s).getBoundingClientRect();
            return {
                head: b('.kit-head').bottom, bar: [b('.kit-bar').top, b('.kit-bar').bottom], nav: b('nav.steps').top,
                locked: Array.from(document.querySelectorAll('nav.steps button.cs-locked')).map(x => x.dataset.step),
                me: window.lab.share.me(), code: window.lab.share.classCode(), cur: window.lab.current(),
                problems: window.lab.problems.length, scrollW: document.documentElement.scrollWidth, vw: innerWidth,
            };
        });
        assert.ok(r.head <= r.bar[0] + 1 && r.bar[1] <= r.nav + 1, '머리 → 수업 띠 → 단계 탭 순서');
        assert.deepEqual(r.locked, ['materials', 'procedure', 'data', 'result', 'conclusion'], '2단계까지만 열림');
        assert.deepEqual([r.me && r.me.jo, r.me && r.me.num], [1, 1]);
        assert.equal(r.code, cls.classCode);
        assert.equal(r.problems, 1, '일부러 낸 오류 하나만');
        assert.ok(r.scrollW <= r.vw, '수업 띠가 있어도 가로 스크롤 없음');
        // 잠긴 단계는 탭으로도 다음 단추로도 못 감
        await page.click('nav.steps button[data-step="theory"]'); await K.frames(page);
        assert.equal(await page.evaluate(() => window.lab.current()), 'theory');
        await page.click('nav.steps button[data-step="data"]', { force: true }); await K.frames(page);
        assert.equal(await page.evaluate(() => window.lab.current()), 'theory', '잠긴 탭을 눌러도 그대로');
        await page.click('.step-panel:not([hidden]) > .step-next [data-go="materials"]'); await K.frames(page);
        assert.equal(await page.evaluate(() => window.lab.current()), 'theory', '잠긴 단계로 가는 다음 단추도 그대로');
        const m = await measure(page);
        near(m.row.b, m.vh, 1, '수업 띠가 있어도 단추 줄이 화면 아래');
        // 수업의 '🔒 아직 잠겨 있어요' 알림이 이전 · 다음 단추를 가리지 않음
        const toast = await page.evaluate(() => { const t = document.querySelector('.cs-toast'); return t && !t.hidden ? t.getBoundingClientRect().bottom : null; });
        assert.ok(toast != null && toast <= m.row.y + 1, '잠김 알림은 단추 줄 위 (' + toast + ' > ' + m.row.y + ')');
        await shot(page, 'phone', 'class-theory');
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});
