// 공통 부품 끌어 놓기 화면 시험 (리빌딩 1단계 ②, 2026-12-15) — Playwright, js/kit/drag.js · css/kit.css
// 기기 네 종류(폰·태블릿은 진짜 터치 입력, 노트북·전자칠판은 마우스)에서 세 가지 방법(손잡이로 순서 바꾸기 · 카드를 다른 칸으로 · 눌러서 팝업)을 보고,
// 나머지 동작(놓을 수 없는 칸 · 되돌리기 · 키보드 · 화면 밀기와 구별 · 크게 보기 · 긴 목록)은 한 기기에서 본다. 화면 사진은 KIT_SHOTS=<폴더> 를 줄 때만 저장.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const K = require('./kit-page.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const SKIP = !chromium && 'playwright 없음';
const SHOTS = process.env.KIT_SHOTS ? path.resolve(process.env.KIT_SHOTS) : '';
const SCRIPTS = ['js/kit/popup.js', 'js/kit/drag.js'];

let browser = null;
test.before(async () => { if (chromium) browser = await chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); });

const shot = async (page, dev, name) => {
    if (!SHOTS) return;
    fs.mkdirSync(path.join(SHOTS, dev), { recursive: true });
    await page.screenshot({ path: path.join(SHOTS, dev, name + '.png') });
};

// 시험 페이지: 위는 손잡이가 달린 목록(설명 장 순서), 아래는 카드를 칸으로 옮기는 판(변인 카드)
const BODY = `<style>
.t-h{margin:14px 0 8px;font-size:1rem}
.t-list{list-style:none;margin:0 0 8px;padding:0;display:flex;flex-direction:column;gap:6px}
.t-row{display:flex;align-items:center;gap:6px;min-height:52px;padding:0 12px 0 0;border:1px solid var(--c-line);border-radius:12px;background:var(--c-card)}
.t-board{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:16px}
.t-zone{flex:1 1 150px;min-width:0;min-height:128px;box-sizing:border-box;border:2px solid var(--c-line);border-radius:14px;padding:10px;background:var(--c-card)}
.t-zone[data-z=tray]{flex-basis:100%;min-height:0;background:var(--c-bg)}
.t-zone h3{margin:0 0 8px;font-size:.95rem}
.t-cards{display:flex;flex-wrap:wrap;gap:8px;min-height:44px}
.t-chip{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 14px;border:1px solid #cfd6de;border-radius:22px;background:#fff;font-weight:700}
.t-chip button{min-width:44px;min-height:44px;margin:0 -12px 0 0;border:0;background:none;font:inherit}
.t-box{max-height:236px;overflow-y:auto;border:1px solid var(--c-line);border-radius:12px;padding:6px}
</style>
<h2 class="t-h">설명 장 순서</h2><ul class="t-list" id="list"></ul>
<h2 class="t-h">변인 카드</h2><div class="t-board" id="board"></div>`;

// o: { rows, refuse(재는 것 칸은 '열리는 시간'만 받음. 'why' 면 canDrop 이 까닭 글을 돌려줌), sort, hold, tap, notice(옮긴 뒤 되돌리기 알림) }
const setup = (page, o) => page.evaluate(o => {
    const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
    const list = document.getElementById('list'), board = document.getElementById('board');
    window.__rows = (n, into) => {
        (into || list).replaceChildren();
        for (let i = 1; i <= n; i++) { const li = mk('li', 't-row'); li.dataset.name = i + '번 장'; const g = mk('button', 'kit-grip'); g.type = 'button'; li.append(g, mk('span', '', i + '번 장')); (into || list).append(li); }
    };
    window.__rows(o.rows || 6);
    [['tray', '변인 카드 모음', ['물의 양', '물의 온도', '비타민 양', '통의 크기']], ['main', '바꿀 것', []], ['dep', '재는 것', ['열리는 시간']], ['ctl', '같게 둘 것', []]].forEach(([z, name, chips]) => {
        const s = mk('section', 't-zone'); s.dataset.z = z; s.dataset.name = name; const c = mk('div', 't-cards'); s.append(mk('h3', '', name), c);
        chips.forEach(t => { const ch = mk('div', 't-chip', t); ch.dataset.name = t; c.append(ch); }); board.append(s);
    });
    window.__log = []; window.__last = null; window.__deny = false; window.__notes = [];
    window.__rec = e => {
        window.__log.push({ name: e.item.dataset.name, from: e.from.dataset.z || 'list', to: e.to.dataset.z || 'list', oldIndex: e.oldIndex, index: e.index, undo: e.undo });
        window.__last = e;
        if (window.__deny) return false;
        if (o.notice && !e.undo) window.__notes.push(window.LabKit.notice(e.to.dataset.z ? e.item.dataset.name + ' 카드를 ' + e.to.dataset.name + ' 칸에 놓았어요' : e.item.dataset.name + '을 ' + (e.index + 1) + '번째로 옮겼어요', { undo: e.revert }));
    };
    window.__d1 = window.LabKit.drag(list, { item: '.t-row', handle: '.kit-grip', onDrop: window.__rec });
    const bo = { item: '.t-chip', zone: '.t-zone', list: '.t-cards', onDrop: window.__rec };
    if (o.refuse) bo.canDrop = (it, z) => !(z.dataset.z === 'dep' && it.dataset.name !== '열리는 시간') || (o.refuse === 'why' ? "'재는 것' 칸에는 열리는 시간 카드만 놓아요" : false);
    if (o.sort === false) bo.sort = false;
    if (o.hold != null) bo.hold = o.hold;
    if (o.tap === false) bo.tap = false;
    window.__d2 = window.LabKit.drag(board, bo);
}, o || {});

const open = async (dev, o, kitOpt) => {
    const r = await K.openKit(browser, dev, Object.assign({ scripts: SCRIPTS, body: BODY, scale: SHOTS ? 2 : 1 }, kitOpt || {}));
    await setup(r.page, o);
    await K.frames(r.page);
    r.hand = await K.hand(r.page, !!r.device.playwright);
    return r;
};
const ROW = n => '#list .t-row:nth-child(' + n + ')';
const CHIP = name => '.t-chip[data-name="' + name + '"]';
const ZONE = z => '.t-zone[data-z=' + z + ']';
const box = async (page, sel) => { const b = await page.locator(sel).boundingBox(); assert.ok(b, sel + ' 가 보임'); return b; };
const mid = async (page, sel) => { const b = await box(page, sel); return [b.x + b.width / 2, b.y + b.height / 2]; };
const order = page => page.evaluate(() => Array.from(document.querySelectorAll('#list .t-row')).map(e => parseInt(e.dataset.name, 10)).join(' '));
const where = page => page.evaluate(() => Object.fromEntries(Array.from(document.querySelectorAll('.t-zone')).map(z => [z.dataset.z, Array.from(z.querySelectorAll('.t-chip')).map(c => c.dataset.name)])));
const log = page => page.evaluate(() => window.__log);
const marks = page => page.evaluate(() => ({
    dragging: document.querySelectorAll('.kit-dragging').length, space: document.querySelectorAll('.kit-drag-space').length,
    on: document.documentElement.classList.contains('kit-drag-on'),
    over: Array.from(document.querySelectorAll('.kit-zone-over')).map(z => z.dataset.z), no: Array.from(document.querySelectorAll('.kit-zone-no')).map(z => z.dataset.z),
    styled: Array.from(document.querySelectorAll('.t-row[style], .t-chip[style]')).length, styledWhat: Array.from(document.querySelectorAll('.t-row[style], .t-chip[style]')).map(e => e.dataset.name + '=' + e.getAttribute('style')).join(';'), sy: Math.round(window.scrollY),
    hOver: document.documentElement.scrollWidth - document.documentElement.clientWidth,
}));
const CLEAN = { dragging: 0, space: 0, on: false, over: [], no: [], styled: 0 };
// 떠 있는 알림을 모두 닫음 (다음 장면에 앞 장면의 알림이 남지 않게)
const noNotes = async page => { await page.evaluate(() => { window.__notes.splice(0).forEach(n => n.close()); }); await page.waitForFunction(() => !document.querySelector('.kit-notice')); };
const isClean = m => assert.deepEqual({ dragging: m.dragging, space: m.space, on: m.on, over: m.over, no: m.no, styled: m.styled }, CLEAN, '끌기 흔적이 남지 않음 ' + m.styledWhat);
// 끌기가 끝나고(미끄러져 들어가는 움직임까지) 화면이 멈출 때까지
const idle = async page => {
    await page.waitForFunction(() => !document.querySelector('.kit-dragging, .kit-drag-space') && !document.documentElement.classList.contains('kit-drag-on'));
    await K.still(page);
};
const lifted = page => page.waitForSelector('.kit-dragging', { state: 'attached' });
// 빈자리 표시가 그 칸(또는 그 줄 바로 뒤)에 올 때까지
const spaceIn = (page, z) => page.waitForFunction(z => !!document.querySelector('.t-zone[data-z=' + z + '] .kit-drag-space'), z);
const spaceAfter = (page, n) => page.waitForFunction(n => {
    const s = document.querySelector('#list .kit-drag-space'); if (!s) return false;
    let p = s.previousElementSibling; while (p && p.classList.contains('kit-dragging')) p = p.previousElementSibling;
    return n === 0 ? !p : !!p && parseInt(p.dataset.name, 10) === n;
}, n);
// 손잡이로 a 번째 줄을 b 번째 줄 아래쪽(below) 또는 위쪽으로 끌어다 놓음. 놓기 전에 during(page) 를 부름
async function dragRow(r, a, b, below, during) {
    const { page, hand } = r;
    const [ax, ay] = await mid(page, ROW(a) + ' .kit-grip'), t = await box(page, ROW(b));
    const ty = t.y + t.height * (below ? 0.8 : 0.2);
    await hand.down(ax, ay);
    await K.glide(page, hand, ax, ay, ax + 3, ty);
    await lifted(page);
    if (during) await during(ax + 3, ty);
    await hand.up();
    await idle(page);
}
// 카드 판을 화면 가운데로 (화면 가장자리에서는 끄는 동안 화면을 밀어 주므로, 밀리지 않는 자리에서 봄)
const centre = async page => { await page.evaluate(() => document.getElementById('board').scrollIntoView({ block: 'center' })); await K.frames(page); };
// 카드를 칸으로 끌어다 놓음 (손가락이면 길게 눌러 들어 올린 뒤)
async function dragChip(r, name, z, during, noDrop) {
    const { page, hand } = r;
    await centre(page);
    const [cx, cy] = await mid(page, CHIP(name)), [zx, zy] = await mid(page, ZONE(z) + ' .t-cards');
    await hand.down(cx, cy);
    if (hand.touch) await lifted(page);
    await K.glide(page, hand, cx, cy, zx, zy);
    await lifted(page);
    if (during) await during(zx, zy);
    if (noDrop) return [zx, zy];
    await hand.up();
    await idle(page);
}
const tap = async (r, sel) => {
    const [x, y] = await mid(r.page, sel);
    if (r.hand.touch) { await r.hand.down(x, y); await r.hand.up(); } else await r.page.mouse.click(x, y);
};

for (const dev of Object.keys(K.DEVICES)) {
    test('끌어 놓기 세 가지 방법: ' + K.DEVICES[dev].label, { skip: SKIP, timeout: 120000 }, async () => {
        const r = await open(dev, { refuse: true, notice: true }), { ctx, page, errors, hand } = r;
        try {
            // 모양: 손잡이 44px 이상 · 이름이 붙음 · 가로로 넘치지 않음
            const g = await page.evaluate(() => {
                const gs = Array.from(document.querySelectorAll('.kit-grip')).map(e => e.getBoundingClientRect());
                return { min: Math.min(...gs.map(b => Math.min(b.width, b.height))), label: document.querySelector('.kit-grip').getAttribute('aria-label'),
                         chipTab: document.querySelector('.t-chip').getAttribute('tabindex'), marked: document.querySelectorAll('.t-row.kit-drag-item.kit-has-grip').length };
            });
            assert.ok(g.min >= 44, '손잡이 ' + g.min + 'px');
            assert.equal(g.label, '1번 장 옮기기');
            assert.equal(g.chipTab, '0', '손잡이 없는 카드는 키보드로 갈 수 있음');
            assert.equal(g.marked, 6);
            const m0 = await marks(page);
            assert.equal(m0.hOver, 0);

            // ① 손잡이를 잡고 끌어 1번 장을 3번 장 아래로
            await dragRow(r, 1, 3, true, async (x, y) => {
                await spaceAfter(page, 3);
                await K.still(page);
                const d = await page.evaluate(() => {
                    const it = document.querySelector('.kit-dragging'), gr = it.querySelector('.kit-grip').getBoundingClientRect(), sp = document.querySelector('.kit-drag-space').getBoundingClientRect(), ir = it.getBoundingClientRect();
                    return { gx: gr.left + gr.width / 2, gy: gr.top + gr.height / 2, spaceH: sp.height, spaceW: sp.width, h: ir.height, w: ir.width, name: it.dataset.name };
                });
                assert.equal(d.name, '1번 장');
                assert.ok(Math.abs(d.gx - x) <= 2 && Math.abs(d.gy - y) <= 2, '잡은 곳이 손끝을 따라옴: ' + JSON.stringify(d) + ' / ' + x + ',' + y);
                assert.ok(Math.abs(d.spaceH - d.h) <= 1 && Math.abs(d.spaceW - d.w) <= 1, '빈자리 표시가 카드와 같은 크기: ' + JSON.stringify(d));
                const m = await marks(page);
                assert.ok(m.on && m.dragging === 1 && m.space === 1 && m.hOver === 0, JSON.stringify(m));
                assert.equal(m.sy, m0.sy, '손잡이를 잡고 끄는 동안 화면은 밀리지 않음');
                await shot(page, dev, '1-순서-바꾸기');
            });
            assert.equal(await order(page), '2 3 1 4 5 6');
            assert.deepEqual((await log(page)).pop(), { name: '1번 장', from: 'list', to: 'list', oldIndex: 0, index: 2, undo: false });
            isClean(await marks(page));
            assert.match(await page.locator('.kit-notice').last().innerText(), /1번 장을 3번째로 옮겼어요/);
            await noNotes(page);

            // ② 카드를 잡고 끌어 '바꿀 것' 칸으로 (손가락은 길게 누른 뒤). 판을 화면 가운데에 두고 (가장자리에서는 화면을 밀어 주므로)
            await centre(page);
            const s1 = (await marks(page)).sy;
            await dragChip(r, '물의 양', 'main', async () => {
                await spaceIn(page, 'main');
                await K.still(page);
                const m = await marks(page);
                assert.deepEqual(m.over, ['main'], '놓일 칸이 표시됨');
                assert.deepEqual(m.no, []);
                assert.equal(m.sy, s1, '끄는 동안 화면은 밀리지 않음');
                await shot(page, dev, '2-칸으로-옮기기');
            });
            let w = await where(page);
            assert.deepEqual(w.main, ['물의 양']);
            assert.deepEqual(w.tray, ['물의 온도', '비타민 양', '통의 크기']);
            assert.deepEqual((await log(page)).pop(), { name: '물의 양', from: 'tray', to: 'main', oldIndex: 0, index: 0, undo: false });
            isClean(await marks(page));
            // 옮긴 뒤 알림의 '되돌리기' 로 제자리에
            await page.waitForSelector('.kit-notice');
            assert.match(await page.locator('.kit-notice').last().innerText(), /물의 양 카드를 바꿀 것 칸에 놓았어요/);
            await shot(page, dev, '3-되돌리기-알림');
            await page.locator('.kit-notice button').last().click();
            await K.still(page);
            w = await where(page);
            assert.deepEqual(w.tray, ['물의 양', '물의 온도', '비타민 양', '통의 크기'], '되돌리면 원래 자리(맨 앞)로');
            assert.deepEqual(w.main, []);
            assert.deepEqual((await log(page)).pop(), { name: '물의 양', from: 'main', to: 'tray', oldIndex: 0, index: 0, undo: true });
            await noNotes(page);

            // ③ 끌지 않고 눌러서: 팝업에서 옮길 칸을 고름
            await tap(r, CHIP('비타민 양'));
            await K.shown(page);
            const p = await page.evaluate(() => ({
                title: document.querySelector('.kit-title').textContent, text: document.querySelector('.kit-text').textContent,
                rows: Array.from(document.querySelectorAll('.kit-item')).map(b => b.innerText.replace(/\s+/g, ' ').trim() + (b.disabled ? ' (꺼짐)' : '')),
                hOver: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            }));
            assert.equal(p.title, '비타민 양');
            assert.equal(p.text, '어디로 옮길까요?');
            assert.deepEqual(p.rows.slice(0, 4), ['변인 카드 모음 지금 여기', '바꿀 것', '재는 것 여기에는 놓을 수 없어요 (꺼짐)', '같게 둘 것']);
            assert.equal(p.rows.length, 6, '칸 넷 + 한 칸 앞 · 뒤: ' + p.rows.join(' | '));
            assert.equal(p.hOver, 0);
            await shot(page, dev, '4-눌러서-옮기기');
            await page.locator('.kit-item', { hasText: '같게 둘 것' }).click();
            await K.gone(page);
            await K.still(page);
            w = await where(page);
            assert.deepEqual(w.ctl, ['비타민 양']);
            assert.deepEqual((await log(page)).pop(), { name: '비타민 양', from: 'tray', to: 'ctl', oldIndex: 2, index: 0, undo: false });
            assert.equal(hand.touch, dev === 'phone' || dev === 'tablet', '폰 · 태블릿은 터치 입력으로 봄');
            assert.deepEqual(errors, []);
        } finally { await ctx.close(); }
    });
}

test('놓을 수 없는 칸은 빨간 점선으로 알리고 받지 않음 · 칸 밖에서 놓으면 빈자리 표시가 있던 곳으로 · Esc 는 그만두기', { skip: SKIP, timeout: 60000 }, async () => {
    const r = await open('laptop', { refuse: true }), { ctx, page, errors, hand } = r;
    try {
        // 받지 않는 칸 위
        await dragChip(r, '물의 양', 'dep', async () => {
            await page.waitForFunction(() => document.querySelector('.t-zone[data-z=dep]').classList.contains('kit-zone-no'));
            const m = await marks(page);
            assert.deepEqual(m.no, ['dep']);
            assert.deepEqual(m.over, ['tray'], '지나온 칸이 아니라 제자리가 표시됨 (놓으면 그대로)');
            assert.equal(await page.evaluate(() => !!document.querySelector('.t-zone[data-z=tray] .kit-drag-space')), true);
        });
        assert.deepEqual((await where(page)).tray, ['물의 양', '물의 온도', '비타민 양', '통의 크기']);
        assert.deepEqual(await log(page), [], '옮겨지지 않았으니 onDrop 도 부르지 않음');
        isClean(await marks(page));
        // 받는 카드는 그 칸에 들어감
        await dragChip(r, '열리는 시간', 'ctl');
        assert.deepEqual((await where(page)).ctl, ['열리는 시간']);
        await page.evaluate(() => window.__d2.move(document.querySelector('.t-chip[data-name="열리는 시간"]'), document.querySelector('.t-zone[data-z=dep]')));
        await K.still(page);

        // 칸 밖(판 아래 빈 곳)에서 놓음 → 마지막으로 빈자리 표시가 있던 '바꿀 것' 에 놓임
        await dragChip(r, '물의 온도', 'main', async (zx, zy) => {
            await spaceIn(page, 'main');
            const zb = await box(page, ZONE('main'));
            await K.glide(page, hand, zx, zy, zx, zb.y + zb.height + 50);
            assert.equal(await page.evaluate(([x, y]) => !document.elementFromPoint(x, y).closest('.t-zone'), [zx, zb.y + zb.height + 50]), true, '손끝이 칸 밖');
            const m = await marks(page);
            assert.deepEqual(m.over, ['main'], '칸 밖으로 나가도 놓일 칸은 계속 표시');
        });
        assert.deepEqual((await where(page)).main, ['물의 온도']);

        // Esc: 끌던 것을 그만두고 제자리로. 그 뒤 손을 떼도 팝업이 뜨지 않음
        const n = (await log(page)).length;
        await dragChip(r, '비타민 양', 'ctl', async () => { await spaceIn(page, 'ctl'); }, true);
        await page.keyboard.press('Escape');
        await idle(page);
        assert.deepEqual((await where(page)).ctl, []);
        assert.deepEqual((await where(page)).tray, ['물의 양', '비타민 양', '통의 크기']);
        const [bx, by] = await mid(page, CHIP('비타민 양'));
        await hand.move(bx, by);
        await hand.up();
        await K.frames(page);
        assert.equal(await page.evaluate(() => window.LabKit.isOpen()), false, 'Esc 뒤 손을 뗄 때 팝업이 뜨지 않음');
        assert.equal((await log(page)).length, n);
        isClean(await marks(page));
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});

// 놓을 수 없는 칸에서 손을 떼면 말없이 돌아가지 않고 까닭을 알려 준다 (2026-12-15 MCP 확인에서 찾음)
test('놓을 수 없는 칸에서 손을 떼면 까닭을 경고 알림으로: 기본 글 · canDrop 이 준 글 · 팝업의 줄에도 · 다른 데서 떼면 알림 없음', { skip: SKIP, timeout: 90000 }, async () => {
    const warns = page => page.$$eval('.kit-notice.warn:not(.closing)', es => es.map(e => e.textContent));
    const noWarn = page => page.evaluate(() => { document.querySelectorAll('.kit-notice').forEach(n => n.click()); }).then(() => page.waitForFunction(() => !document.querySelector('.kit-notice')));
    for (const [dev, refuse, why, line] of [['tablet', true, "'재는 것' 칸에는 놓을 수 없어요", '여기에는 놓을 수 없어요'], ['laptop', 'why', "'재는 것' 칸에는 열리는 시간 카드만 놓아요", "'재는 것' 칸에는 열리는 시간 카드만 놓아요"]]) {
        const r = await open(dev, { refuse }), { ctx, page, errors, hand } = r;
        try {
            // 받지 않는 칸 위에서 뗌 → 제자리 + 경고 알림 (화면 읽어 주기에도 같은 글)
            await dragChip(r, '물의 양', 'dep', () => page.waitForFunction(() => document.querySelector('.t-zone[data-z=dep]').classList.contains('kit-zone-no')));
            await page.waitForSelector('.kit-notice.warn');
            assert.deepEqual(await warns(page), [why], dev);
            assert.equal(await page.textContent('.kit-live'), why, dev + ' 화면 읽어 주기');
            assert.deepEqual((await where(page)).tray, ['물의 양', '물의 온도', '비타민 양', '통의 크기']);
            assert.deepEqual(await log(page), [], dev + ' 옮겨지지 않았으니 onDrop 도 부르지 않음');
            isClean(await marks(page));
            await noWarn(page);

            // 받지 않는 칸을 지나 제자리 칸으로 돌아와서 뗌 → 알림 없음
            await dragChip(r, '물의 양', 'dep', async (zx, zy) => {
                await page.waitForFunction(() => document.querySelector('.t-zone[data-z=dep]').classList.contains('kit-zone-no'));
                const [tx, ty] = await mid(page, ZONE('tray') + ' h3');
                await K.glide(page, hand, zx, zy, tx, ty);
                await page.waitForFunction(() => !document.querySelector('.kit-zone-no'));
            });
            await K.frames(page);
            assert.deepEqual(await warns(page), [], dev + ' 받는 칸에서 떼면 알림 없음');

            // 눌러서 옮기는 팝업: 그 칸의 줄은 꺼져 있고 까닭이 적혀 있음
            await page.waitForTimeout(450);   // 끌기 바로 뒤 0.4초 안의 누르기는 부품이 무시함(끌기에 따라오는 누르기)
            await tap(r, CHIP('물의 양'));
            await K.shown(page);
            const row = page.locator('.kit-item', { hasText: '재는 것' });
            assert.equal(await row.isDisabled(), true);
            assert.equal(await row.locator('small').textContent(), line, dev + ' 팝업의 줄');
            await page.evaluate(() => window.LabKit.closeAll());
            await K.gone(page);
            assert.deepEqual(errors, []);
        } finally { await ctx.close(); }
    }
});

test('onDrop 이 false 를 돌려주면 제자리로 · e.revert() 는 한 번만 되돌리고 undo 로 알림 · move() 로도 옮김', { skip: SKIP, timeout: 60000 }, async () => {
    const r = await open('laptop', { refuse: true }), { ctx, page, errors } = r;
    try {
        await page.evaluate(() => { window.__deny = true; });
        await dragRow(r, 1, 4, true);
        await K.still(page);
        assert.equal(await order(page), '1 2 3 4 5 6', '받지 않으면 제자리');
        assert.deepEqual(await log(page), [{ name: '1번 장', from: 'list', to: 'list', oldIndex: 0, index: 3, undo: false }]);
        await page.evaluate(() => { window.__deny = false; });

        await dragRow(r, 5, 2, false);
        assert.equal(await order(page), '1 5 2 3 4 6');
        const back = await page.evaluate(() => { const e = window.__last; return [e.revert(), e.revert()]; });
        assert.deepEqual(back, [true, false], '되돌리기는 한 번만');
        await K.still(page);
        assert.equal(await order(page), '1 2 3 4 5 6');
        assert.deepEqual((await log(page)).pop(), { name: '5번 장', from: 'list', to: 'list', oldIndex: 1, index: 4, undo: true });

        // 코드로 옮기기
        const res = await page.evaluate(() => {
            const q = s => document.querySelector(s), d = window.__d2, chip = q('.t-chip[data-name="통의 크기"]');
            return [d.move(chip, q('.t-zone[data-z=dep]')), d.move(chip, q('.t-zone[data-z=ctl]')), d.move(chip, q('.t-zone[data-z=ctl]'), 0), d.move(chip, q('.t-zone[data-z=tray]'), 1), d.move(q('h1'), q('.t-zone[data-z=ctl]'))];
        });
        assert.deepEqual(res, [false, true, false, true, false], '받지 않는 칸 · 같은 자리 · 카드가 아닌 것은 false');
        await K.still(page);
        assert.deepEqual((await where(page)).tray, ['물의 양', '통의 크기', '물의 온도', '비타민 양']);
        assert.match(await page.evaluate(() => new Promise(done => setTimeout(() => done(document.querySelector('.kit-live').textContent), 80))), /통의 크기: 변인 카드 모음 2번째로 옮겼어요/);
        isClean(await marks(page));
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});

test('키보드: 손잡이에서 ↑ ↓ Home End 로 순서, 카드에서 Enter 로 팝업 · 화살표로 한 칸씩', { skip: SKIP, timeout: 60000 }, async () => {
    const r = await open('laptop', {}), { ctx, page, errors } = r;
    try {
        const focused = () => page.evaluate(() => { const a = document.activeElement, row = a && a.closest('.t-row, .t-chip'); return (row ? row.dataset.name : '') + (a && a.classList.contains('kit-grip') ? ' 손잡이' : ''); });
        await page.locator(ROW(2) + ' .kit-grip').focus();
        await page.keyboard.press('ArrowDown');
        assert.equal(await order(page), '1 3 2 4 5 6');
        assert.equal(await focused(), '2번 장 손잡이', '옮긴 뒤에도 같은 손잡이에 머무름');
        await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowUp');
        assert.equal(await order(page), '2 1 3 4 5 6');
        const n = (await log(page)).length;
        await page.keyboard.press('ArrowUp');
        assert.equal((await log(page)).length, n, '맨 위에서는 더 올라가지 않음');
        await page.keyboard.press('End');
        assert.equal(await order(page), '1 3 4 5 6 2');
        await page.keyboard.press('Home');
        assert.equal(await order(page), '2 1 3 4 5 6');
        assert.equal(await focused(), '2번 장 손잡이');
        // 손잡이에서 Enter → 팝업 (순서만: 위 · 아래 · 맨 위 · 맨 아래)
        await page.keyboard.press('Enter');
        await K.shown(page);
        assert.deepEqual(await page.evaluate(() => Array.from(document.querySelectorAll('.kit-item')).map(b => b.textContent + (b.disabled ? ' (꺼짐)' : ''))), ['위로 한 칸 (꺼짐)', '아래로 한 칸', '맨 위로 (꺼짐)', '맨 아래로']);
        await page.locator('.kit-item', { hasText: '맨 아래로' }).click();
        await K.gone(page);
        assert.equal(await order(page), '1 3 4 5 6 2');
        assert.equal(await focused(), '2번 장 손잡이', '팝업이 닫히면 누른 손잡이로 돌아옴');

        // 손잡이 없는 카드
        await page.locator(CHIP('물의 온도')).focus();
        await page.keyboard.press('ArrowRight');
        assert.deepEqual((await where(page)).tray, ['물의 양', '비타민 양', '물의 온도', '통의 크기']);
        assert.equal(await focused(), '물의 온도');
        await page.keyboard.press('Enter');
        await K.shown(page);
        assert.equal(await page.evaluate(() => document.querySelector('.kit-title').textContent), '물의 온도');
        await page.keyboard.press('Escape');
        await K.gone(page);
        assert.deepEqual((await where(page)).tray, ['물의 양', '비타민 양', '물의 온도', '통의 크기'], 'Esc 로 닫으면 그대로');
        await page.locator(CHIP('물의 온도')).focus();
        await page.keyboard.press(' ');
        await K.shown(page);
        await page.locator('.kit-item', { hasText: '바꿀 것' }).click();
        await K.gone(page);
        assert.deepEqual((await where(page)).main, ['물의 온도']);
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});

test('손가락: 카드 위에서 바로 밀면 화면이 움직이고, 길게 누른 뒤에 끌면 카드가 움직임 (손잡이는 바로)', { skip: SKIP, timeout: 90000 }, async () => {
    const r = await open('phone', { rows: 3 }), { ctx, page, errors, hand } = r;
    try {
        const sy = () => page.evaluate(() => Math.round(window.scrollY));
        // 카드 위에서 바로 위로 밀기 → 화면이 밀리고 카드는 그대로
        let [x, y] = await mid(page, CHIP('물의 온도'));
        await hand.down(x, y);
        await K.glide(page, hand, x, y, x, y - 160, 8);
        assert.equal((await marks(page)).dragging, 0, '끌기가 시작되지 않음');
        await hand.up();
        await page.waitForFunction(() => window.scrollY > 60);
        assert.deepEqual((await where(page)).tray, ['물의 양', '물의 온도', '비타민 양', '통의 크기']);
        assert.deepEqual(await log(page), []);
        assert.equal(await page.evaluate(() => window.LabKit.isOpen()), false, '밀기는 누르기가 아님 (팝업 없음)');
        // 줄의 글(손잡이가 아닌 곳)을 밀어도 화면이 움직임
        await page.evaluate(() => window.scrollTo(0, 0)); await K.frames(page);
        [x, y] = await mid(page, ROW(3) + ' span');
        await hand.down(x, y);
        await K.glide(page, hand, x, y, x, y - 160, 8);
        await hand.up();
        await page.waitForFunction(() => window.scrollY > 60);
        assert.equal(await order(page), '1 2 3');

        // 길게 누른 뒤 끌기 → 화면은 그대로, 카드가 옮겨짐
        await centre(page);
        const s0 = await sy();
        await dragChip(r, '물의 온도', 'ctl', async () => { await spaceIn(page, 'ctl'); assert.equal(await sy(), s0, '끄는 동안 화면이 밀리지 않음'); });
        assert.equal(await sy(), s0);
        assert.deepEqual((await where(page)).ctl, ['물의 온도']);
        // 길게 누르기만 하고 떼면 아무 일도 없음 (팝업도 뜨지 않음)
        [x, y] = await mid(page, CHIP('비타민 양'));
        await hand.down(x, y); await lifted(page); await hand.up(); await idle(page);
        assert.equal(await page.evaluate(() => window.LabKit.isOpen()), false);
        assert.deepEqual((await where(page)).tray, ['물의 양', '비타민 양', '통의 크기']);
        // 손잡이는 길게 누르지 않아도 바로 끌림
        await page.evaluate(() => window.scrollTo(0, 0)); await K.frames(page);
        await dragRow(r, 3, 1, false, async () => { assert.equal(await sy(), 0); });
        assert.equal(await order(page), '3 1 2');
        isClean(await marks(page));
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});

test('hold: 0 이면 손가락으로도 바로 끌림 · sort: false 면 칸만 옮기고 맨 뒤에 · tap: false 면 눌러도 팝업 없음', { skip: SKIP, timeout: 60000 }, async () => {
    const r = await open('tablet', { hold: 0, sort: false, tap: false }), { ctx, page, errors, hand } = r;
    try {
        assert.equal(await page.evaluate(() => document.querySelectorAll('.t-chip.kit-drag-now').length), 5);
        await centre(page);
        const s0 = (await marks(page)).sy;
        // 길게 누르지 않고 바로 움직여도 끌림
        const [cx, cy] = await mid(page, CHIP('물의 양')), [zx, zy] = await mid(page, ZONE('dep') + ' .t-cards');
        await hand.down(cx, cy);
        await K.glide(page, hand, cx, cy, zx - 60, zy);   // '열리는 시간' 카드의 앞쪽에 놓아도
        await lifted(page);
        await spaceIn(page, 'dep');
        assert.equal((await marks(page)).sy, s0);
        await hand.up(); await idle(page);
        assert.deepEqual((await where(page)).dep, ['열리는 시간', '물의 양'], 'sort: false → 맨 뒤');
        assert.deepEqual((await log(page)).pop(), { name: '물의 양', from: 'tray', to: 'dep', oldIndex: 0, index: 1, undo: false });
        // 눌러도 팝업 없음, 화살표로 순서도 바꾸지 않음
        await tap(r, CHIP('통의 크기'));
        await K.frames(page);
        assert.equal(await page.evaluate(() => window.LabKit.isOpen()), false);
        await page.locator(CHIP('통의 크기')).focus();
        await page.keyboard.press('ArrowLeft'); await page.keyboard.press('Enter');
        await K.frames(page);
        assert.deepEqual((await where(page)).tray, ['물의 온도', '비타민 양', '통의 크기']);
        assert.equal(await page.evaluate(() => window.LabKit.isOpen()), false);
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});

test('크게 보기(화면 1.35배)에서도 잡은 곳이 손끝을 따라오고 제자리에 놓임', { skip: SKIP, timeout: 60000 }, async () => {
    const r = await open('tablet', {}), { ctx, page, errors } = r;
    try {
        await page.evaluate(() => document.documentElement.classList.add('big-view'));
        await K.frames(page);
        assert.ok((await box(page, ROW(1))).height >= 52 * 1.35 - 1, '줄이 1.35배');
        await dragRow(r, 2, 4, true, async (x, y) => {
            await spaceAfter(page, 4);
            await K.still(page);
            const d = await page.evaluate(() => {
                const it = document.querySelector('.kit-dragging'), gr = it.querySelector('.kit-grip').getBoundingClientRect(), ir = it.getBoundingClientRect(), sp = document.querySelector('.kit-drag-space').getBoundingClientRect();
                return { gx: gr.left + gr.width / 2, gy: gr.top + gr.height / 2, w: ir.width, h: ir.height, sw: sp.width, sh: sp.height };
            });
            assert.ok(Math.abs(d.gx - x) <= 3 && Math.abs(d.gy - y) <= 3, '손끝과 잡은 곳: ' + JSON.stringify(d) + ' / ' + x + ',' + y);
            assert.ok(Math.abs(d.w - d.sw) <= 2 && Math.abs(d.h - d.sh) <= 2, '띄운 카드와 빈자리 표시가 같은 크기: ' + JSON.stringify(d));
            await shot(page, 'tablet', '5-크게-보기');
        });
        assert.equal(await order(page), '1 3 4 2 5 6');
        await dragChip(r, '통의 크기', 'ctl', async () => { await spaceIn(page, 'ctl'); });
        assert.deepEqual((await where(page)).ctl, ['통의 크기']);
        isClean(await marks(page));
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});

test('긴 목록: 가장자리로 끌고 가면 화면(또는 목록 상자)이 따라 밀려 먼 곳에도 놓을 수 있음', { skip: SKIP, timeout: 90000 }, async () => {
    const r = await open('laptop', { rows: 30 }), { ctx, page, errors, hand } = r;
    try {
        // 화면 아래 가장자리
        const vh = await page.evaluate(() => window.innerHeight);
        let [x, y] = await mid(page, ROW(1) + ' .kit-grip');
        await hand.down(x, y);
        await K.glide(page, hand, x, y, x + 3, vh - 6, 10);
        await page.waitForFunction(() => window.scrollY > 500);
        await hand.move(x + 3, vh - 200);
        await K.frames(page);
        const at = await page.evaluate(() => { const s = document.querySelector('#list .kit-drag-space'); let n = 0, p = s; while ((p = p.previousElementSibling)) if (!p.classList.contains('kit-dragging')) n++; return n; });
        assert.ok(at >= 8, '화면이 밀려 아래쪽 줄 사이로 감: ' + at + '번째');
        await page.waitForFunction(() => { const y0 = window.scrollY; return new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(window.scrollY === y0)))); });
        await hand.up(); await idle(page);
        const last = (await log(page)).pop();
        assert.equal(last.name, '1번 장');
        assert.ok(last.index >= 8 && last.oldIndex === 0, JSON.stringify(last));
        assert.equal((await order(page)).split(' ')[last.index], '1');

        // 목록 상자 안 (overflow: auto)
        await page.evaluate(() => {
            window.scrollTo(0, 0);
            const wrap = document.createElement('div'); wrap.className = 't-box'; wrap.id = 'box';
            const ul = document.createElement('ul'); ul.className = 't-list'; ul.id = 'list2'; wrap.append(ul);
            document.querySelector('main').insertBefore(wrap, document.getElementById('opener').nextSibling);
            window.__rows(14, ul);
            window.__d3 = window.LabKit.drag(ul, { item: '.t-row', handle: '.kit-grip', onDrop: window.__rec });
        });
        await K.frames(page);
        const b = await box(page, '#box');
        [x, y] = await mid(page, '#list2 .t-row:nth-child(1) .kit-grip');
        await hand.down(x, y);
        await K.glide(page, hand, x, y, x + 3, b.y + b.height - 8, 8);
        await page.waitForFunction(() => { const bx = document.getElementById('box'); return bx.scrollTop >= bx.scrollHeight - bx.clientHeight - 1; });
        assert.equal(await page.evaluate(() => Math.round(window.scrollY)), 0, '화면은 그대로, 상자만 밀림');
        await hand.up(); await idle(page);
        const l2 = (await log(page)).pop();
        assert.ok(l2.name === '1번 장' && l2.index >= 10, JSON.stringify(l2));
        isClean(await marks(page));
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});

test('움직임 줄이기를 켠 기기: 미끄러지는 움직임 없이 바로 놓임', { skip: SKIP, timeout: 60000 }, async () => {
    const r = await open('laptop', {}, { reducedMotion: true }), { ctx, page, errors, hand } = r;
    try {
        const [ax, ay] = await mid(page, ROW(1) + ' .kit-grip'), t = await box(page, ROW(3));
        await hand.down(ax, ay);
        await K.glide(page, hand, ax, ay, ax + 3, t.y + t.height * 0.8);
        await spaceAfter(page, 3);
        assert.equal(await page.evaluate(() => document.getAnimations().length), 0, '다른 줄이 비켜 줄 때도 움직임 없음');
        await hand.up();
        isClean(await marks(page));   // 기다리지 않고 바로
        assert.equal(await order(page), '2 3 1 4 5 6');
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});

test('목록을 다시 그려도 끌림 · 카드 안의 단추는 그대로 눌림 · destroy() 뒤에는 끌리지 않음', { skip: SKIP, timeout: 60000 }, async () => {
    const r = await open('laptop', {}), { ctx, page, errors, hand } = r;
    try {
        // 다시 그린 목록
        await page.evaluate(() => window.__rows(4));
        await page.waitForFunction(() => document.querySelectorAll('#list .t-row.kit-drag-item.kit-has-grip').length === 4);
        await dragRow(r, 4, 1, false);
        assert.equal(await order(page), '4 1 2 3');
        // 카드 안의 단추: 눌러도 팝업이 뜨지 않고, 단추에서 시작하면 끌리지 않음
        await page.evaluate(() => {
            const chip = document.querySelector('.t-chip[data-name="통의 크기"]'), b = document.createElement('button');
            b.type = 'button'; b.textContent = '✕'; b.setAttribute('aria-label', '통의 크기 빼기'); b.addEventListener('click', () => { window.__x = (window.__x || 0) + 1; }); chip.append(b);
        });
        await page.locator(CHIP('통의 크기') + ' button').click();
        await K.frames(page);
        assert.equal(await page.evaluate(() => window.__x), 1);
        assert.equal(await page.evaluate(() => window.LabKit.isOpen()), false);
        const [bx, by] = await mid(page, CHIP('통의 크기') + ' button'), [zx, zy] = await mid(page, ZONE('ctl') + ' .t-cards');
        await hand.down(bx, by);
        await K.glide(page, hand, bx, by, zx, zy);
        assert.equal((await marks(page)).dragging, 0);
        await hand.up();
        assert.deepEqual((await where(page)).ctl, []);
        // 글 부분을 잡으면 끌림
        await dragChip(r, '통의 크기', 'ctl');
        assert.deepEqual((await where(page)).ctl, ['통의 크기']);

        // destroy
        const n = (await log(page)).length;
        await page.evaluate(() => { window.__d1.destroy(); window.__d2.destroy(); });
        const [ax, ay] = await mid(page, ROW(1) + ' .kit-grip'), t = await box(page, ROW(3));
        await hand.down(ax, ay);
        await K.glide(page, hand, ax, ay, ax + 3, t.y + t.height * 0.8);
        assert.equal((await marks(page)).dragging, 0);
        await hand.up();
        await page.locator(CHIP('물의 양')).click();
        await K.frames(page);
        assert.equal(await page.evaluate(() => window.LabKit.isOpen()), false);
        assert.equal(await order(page), '4 1 2 3');
        assert.equal((await log(page)).length, n);
        isClean(await marks(page));
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});
