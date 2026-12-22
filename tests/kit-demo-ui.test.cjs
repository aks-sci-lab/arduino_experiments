// 부품 모아 보기 페이지 화면 시험 (리빌딩 1단계 ⑤, 2026-12-15) — Playwright, projects/kit-demo.html · js/kit-demo.js · css/kit-demo.css
// 기기 네 종류에서 진짜 페이지를 열어 세 탭(팝업 · 알림 / 끌어 놓기 / 회차 목록)을 손으로 쓰듯 한 번씩 써 보고,
// 나머지(팝업 다섯 가지의 결과 줄 · '바꿀 것' 칸은 한 장만 · CSV · 크게 보기)는 한 기기에서 본다. 화면 사진은 KIT_SHOTS=<폴더> 를 줄 때만 저장.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const K = require('./kit-page.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const SKIP = !chromium && 'playwright 없음';
const SHOTS = process.env.KIT_SHOTS ? path.resolve(process.env.KIT_SHOTS) : '';

let browser = null;
test.before(async () => { if (chromium) browser = await chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); });

const shot = async (page, dev, name) => {
    if (!SHOTS) return;
    fs.mkdirSync(path.join(SHOTS, dev), { recursive: true });
    await page.screenshot({ path: path.join(SHOTS, dev, name + '.png') });
};
const open = async (dev, kitOpt) => {
    const r = await K.openKit(browser, dev, Object.assign({ path: 'projects/kit-demo.html', scale: SHOTS ? 2 : 1 }, kitOpt || {}));
    await r.page.waitForSelector('nav.subtabs button');
    await K.frames(r.page);
    r.hand = await K.hand(r.page, !!r.device.playwright);
    return r;
};
const tab = async (page, name) => { await page.locator('nav.subtabs button', { hasText: name }).click(); await K.frames(page); };
const box = async (page, sel) => { const b = await page.locator(sel).boundingBox(); assert.ok(b, sel + ' 가 보임'); return b; };
const mid = async (page, sel) => { const b = await box(page, sel); return [b.x + b.width / 2, b.y + b.height / 2]; };
const say = page => page.textContent('#kdSay');
// 그 글이 든 알림이 뜰 때까지 (앞 장면의 알림이 아직 떠 있을 수 있으므로 글로 찾음)
const notice = (page, text) => page.locator('.kit-notice', { hasText: text }).last().waitFor();
// 화면 사진을 찍을 때만: 앞 장면의 알림이 사라진 뒤에 찍음 (시험만 돌릴 때는 기다리지 않음)
const clear = async page => { if (SHOTS) await page.waitForFunction(() => !document.querySelector('.kit-notice'), null, { timeout: 15000 }); };
const undo = (page, text) => page.locator('.kit-notice', { hasText: text }).last().locator('button').click();
const order = page => page.evaluate(() => Array.from(document.querySelectorAll('#kdList .kd-item')).map(e => e.dataset.name));
const where = page => page.evaluate(() => Object.fromEntries(Array.from(document.querySelectorAll('.kd-zone')).map(z => [z.dataset.zone, Array.from(z.querySelectorAll('.kd-chip')).map(c => c.dataset.name)])));
const cards = page => page.evaluate(() => Array.from(document.querySelectorAll('.kit-run')).map(b => b.innerText.replace(/\s+/g, ' ').trim()));
// 지금 보이는 탭의 모양: 가로로 넘친 폭 · 44px 보다 낮은 단추 · 페이지 높이
const look = page => page.evaluate(() => {
    const d = document.documentElement, seen = e => e.getClientRects().length > 0;
    return {
        hOver: d.scrollWidth - d.clientWidth, pageH: d.scrollHeight, viewH: window.innerHeight,
        small: Array.from(document.querySelectorAll('button, a')).filter(seen).filter(e => e.getBoundingClientRect().height < 43.5).map(e => (e.innerText || e.getAttribute('aria-label') || e.className).trim().slice(0, 14)),
        tabs: Array.from(document.querySelectorAll('nav.subtabs button')).map(b => b.textContent.trim()), tabRows: new Set(Array.from(document.querySelectorAll('nav.subtabs button')).map(b => Math.round(b.getBoundingClientRect().top))).size,
        h1: document.querySelector('h1').textContent, panels: Array.from(document.querySelectorAll('.tab-panel')).filter(p => !p.hidden).length,
    };
});
const ITEMS = ['준비물 확인하기', '가설 세우기', '측정하기', '그래프 그리기', '결론 쓰기'];
const CHIPS = ['물의 온도', '물의 양', '발포 비타민 양', '통의 크기'];
const CHIP = name => '.kd-chip[data-name="' + name + '"]';
const ZONE = z => '.kd-zone[data-zone=' + z + ']';
// 끌기가 끝나고(미끄러져 들어가는 움직임까지) 화면이 멈출 때까지
const idle = async page => {
    await page.waitForFunction(() => !document.querySelector('.kit-dragging, .kit-drag-space') && !document.documentElement.classList.contains('kit-drag-on'));
    await K.still(page);
};
const lifted = page => page.waitForSelector('.kit-dragging', { state: 'attached' });
// 끄는 곳을 화면 가운데로 (화면 가장자리에서는 끄는 동안 화면을 밀어 주므로, 밀리지 않는 자리에서 봄)
const centre = async (page, sel) => { await page.evaluate(sel => document.querySelector(sel).scrollIntoView({ block: 'center' }), sel); await K.frames(page); };
// 손잡이로 a 번째 줄을 b 번째 줄 아래로 끌어다 놓음
async function dragRow(r, a, b, during) {
    const { page, hand } = r;
    await centre(page, '#kdList');
    const [ax, ay] = await mid(page, '#kdList .kd-item:nth-child(' + a + ') .kit-grip'), t = await box(page, '#kdList .kd-item:nth-child(' + b + ')');
    const ty = t.y + t.height * 0.8;
    await hand.down(ax, ay);
    await K.glide(page, hand, ax, ay, ax + 3, ty);
    await lifted(page);
    if (during) await during();
    await hand.up();
    await idle(page);
}
// 카드를 칸으로 끌어다 놓음 (손가락이면 길게 눌러 들어 올린 뒤)
async function dragChip(r, name, z, during) {
    const { page, hand } = r;
    await centre(page, '#kdBoard');
    const [cx, cy] = await mid(page, CHIP(name)), [zx, zy] = await mid(page, ZONE(z) + ' .kd-chips');
    await hand.down(cx, cy);
    if (hand.touch) await lifted(page);
    await K.glide(page, hand, cx, cy, zx, zy);
    await lifted(page);
    if (during) await during();
    await hand.up();
    await idle(page);
}
const tap = async (r, sel) => {
    const [x, y] = await mid(r.page, sel);
    if (r.hand.touch) { await r.hand.down(x, y); await r.hand.up(); } else await r.page.mouse.click(x, y);
};

for (const dev of Object.keys(K.DEVICES)) {
    test('부품 모아 보기를 손으로 써 봄: ' + K.DEVICES[dev].label, { skip: SKIP, timeout: 180000 }, async () => {
        const r = await open(dev), { ctx, page, errors } = r;
        try {
            // 모양: 탭 셋이 한 줄 · 가로로 넘치지 않음 · 단추 44px 이상
            const l0 = await look(page);
            assert.equal(l0.h1, '부품 모아 보기');
            assert.deepEqual(l0.tabs, ['팝업 · 알림', '끌어 놓기', '회차 목록']);
            assert.equal(l0.tabRows, 1, '탭 셋이 한 줄');
            assert.equal(l0.panels, 1, '한 번에 탭 하나만 보임');
            assert.equal(l0.hOver, 0);
            assert.deepEqual(l0.small, []);
            await shot(page, dev, '1-팝업-알림-탭');

            // ① 팝업 · 알림: 고르기 팝업에서 고르면 결과 줄에 나옴 · 되돌리기가 있는 알림
            await page.click('#kdPick');
            await K.shown(page);
            assert.equal(await page.textContent('.kit-item.is-on'), '100 mL지난번에 고른 값');
            await shot(page, dev, '2-고르기-팝업');
            await page.click('.kit-item >> text=150 mL');
            await K.gone(page);
            assert.equal(await say(page), '고른 값: 150 mL');
            await page.click('#kdUndo');
            await notice(page, '3회차를 지웠어요');
            await undo(page, '3회차를 지웠어요');
            await notice(page, '3회차를 되살렸어요');

            // ② 끌어 놓기: 손잡이로 순서 바꾸기 → 되돌리기
            await tab(page, '끌어 놓기');
            const l1 = await look(page);
            assert.equal(l1.hOver, 0);
            assert.deepEqual(l1.small, []);
            if (dev !== 'phone') assert.ok(l1.pageH <= l1.viewH + 1, '넓은 화면에서는 끌어 놓기 두 가지가 한 화면에: ' + l1.pageH + ' / ' + l1.viewH);
            assert.equal(await page.getAttribute('#kdList .kit-grip', 'aria-label'), '준비물 확인하기 옮기기');
            await dragRow(r, 1, 3, () => shot(page, dev, '3-순서-바꾸는-중'));
            assert.deepEqual(await order(page), ['가설 세우기', '측정하기', '준비물 확인하기', '그래프 그리기', '결론 쓰기']);
            await notice(page, '준비물 확인하기: 3번째로 옮겼어요');
            await undo(page, '준비물 확인하기: 3번째로 옮겼어요');
            await page.waitForFunction(first => document.querySelector('#kdList .kd-item').dataset.name === first, ITEMS[0]);
            assert.deepEqual(await order(page), ITEMS);

            // 카드를 '바꿀 것' 칸으로 끌어 놓고, 다른 카드는 눌러서 팝업으로 '같게 둘 것' 칸에
            await dragChip(r, '물의 온도', 'main');
            assert.deepEqual((await where(page)).main, ['물의 온도']);
            await notice(page, "'물의 온도' 카드를 '바꿀 것' 칸에 놓았어요");
            await centre(page, '#kdBoard');
            await tap(r, CHIP('물의 양'));
            await K.shown(page);
            assert.equal(await page.isDisabled('.kit-item >> text=바꿀 것'), true, "한 장이 놓인 '바꿀 것' 칸은 고를 수 없음");
            assert.match(await page.textContent('.kit-popup'), /'바꿀 것' 칸에는 한 장만 놓을 수 있어요/);
            await page.click('.kit-item >> text=같게 둘 것');
            await K.gone(page);
            await idle(page);
            assert.deepEqual(await where(page), { tray: ['발포 비타민 양', '통의 크기'], main: ['물의 온도'], ctl: ['물의 양'] });
            await centre(page, '#kdBoard');
            await clear(page);
            await shot(page, dev, '4-칸으로-옮긴-뒤');
            assert.equal((await look(page)).hOver, 0);

            // ③ 회차 목록: 연습 회차 넣기 → 카드를 눌러 자세히 → 지우고 되돌리기
            await tab(page, '회차 목록');
            const l2 = await look(page);
            assert.equal(l2.hOver, 0);
            assert.deepEqual(l2.small, []);
            assert.deepEqual(await cards(page), ['1회차 · 20 °C 31.20 s', '2회차 · 20 °C 29.80 s', '3회차 · 40 °C 17.90 s']);
            await page.click('#kdAdd');
            await page.waitForFunction(() => document.querySelectorAll('.kit-run').length === 4);
            assert.match((await cards(page))[3], /^4회차 · 20 °C \d+\.\d\d s$/);
            if (SHOTS) await K.still(page);   // 새 회차 표시(1.6초)가 끝난 뒤에 찍음
            await shot(page, dev, '5-회차-목록');
            await page.locator('.kit-run').first().click();
            await K.shown(page);
            assert.match(await page.locator('.kit-popup').innerText(), /물의 온도 \(조작 변인\)\s*20 °C/);
            await shot(page, dev, '6-회차-자세히');
            await page.click('.kit-btn >> text=이 회차 지우기');
            await K.gone(page);
            await page.waitForFunction(() => document.querySelectorAll('.kit-run').length === 3);
            await notice(page, '1회차를 지웠어요');
            await undo(page, '1회차를 지웠어요');
            await page.waitForFunction(() => document.querySelectorAll('.kit-run').length === 4);
            assert.equal((await cards(page))[0], '1회차 · 20 °C 31.20 s');
            // 자세히 팝업에 더한 단추(actions): 그 회차의 조건으로 하나 더
            await page.evaluate(() => document.querySelectorAll('.kit-notice').forEach(n => n.remove()));
            await page.locator('.kit-run').nth(2).click();
            await K.shown(page);
            assert.deepEqual(await page.evaluate(() => Array.from(document.querySelectorAll('.kit-actions .kit-btn')).map(b => b.textContent)), ['이 회차 지우기', '같은 조건 하나 더', '닫기']);
            await page.click('.kit-btn >> text=같은 조건 하나 더');
            await K.gone(page);
            await page.waitForFunction(() => document.querySelectorAll('.kit-run').length === 5);
            assert.match((await cards(page))[4], /^5회차 · 40 °C \d+\.\d\d s$/);
            await notice(page, '40 °C 연습 회차를 하나 더 넣었어요');
            assert.deepEqual(errors, []);
        } finally { await ctx.close(); }
    });
}

test('팝업 다섯 가지와 알림 세 가지: 누른 대로 결과 줄이 바뀜', { skip: SKIP, timeout: 60000 }, async () => {
    const { ctx, page, errors } = await open('laptop');
    try {
        assert.equal(await say(page), '단추를 눌러 보세요.');
        // 고르기: 바깥을 눌러 닫으면 고르지 않은 것
        await page.click('#kdPick'); await K.shown(page);
        await page.mouse.click(20, 20); await K.gone(page);
        assert.equal(await say(page), '고르지 않고 닫았어요.');
        // 고르기: 뒤로 가기를 하면 페이지를 떠나지 않고 팝업만 닫힘
        const url = page.url();
        await page.click('#kdPick'); await K.shown(page);
        await page.evaluate(() => { history.back(); }); await K.gone(page);
        assert.deepEqual([page.url(), await say(page)], [url, '고르지 않고 닫았어요.']);
        // 확인: 시작하기 / 그만두기
        await page.click('#kdConfirm'); await K.shown(page);
        assert.equal(await page.locator('.kit-btn.danger').count(), 0, '되돌릴 수 있는 일은 빨간 단추가 아님');
        await page.click('.kit-btn.primary'); await K.gone(page);
        assert.equal(await say(page), '시작하기를 눌렀어요.');
        await page.click('#kdConfirm'); await K.shown(page);
        await page.keyboard.press('Escape'); await K.gone(page);
        assert.equal(await say(page), '그만두었어요.');
        // 되돌릴 수 없는 일: 빨간 단추
        await page.click('#kdDanger'); await K.shown(page);
        assert.equal(await page.textContent('.kit-btn.danger'), '지우기');
        await page.click('.kit-btn.danger'); await K.gone(page);
        assert.match(await say(page), /^지우기를 눌렀어요/);
        // 입력: 한 글자는 받지 않고 까닭을 보임 → 고쳐 쓰면 받음
        await page.click('#kdAsk'); await K.shown(page);
        await page.keyboard.type('번');
        await page.keyboard.press('Enter');
        await page.waitForFunction(() => /두 글자 이상 써 주세요/.test(document.querySelector('.kit-popup').textContent));
        await page.keyboard.type('개 로켓');
        await page.keyboard.press('Enter'); await K.gone(page);
        assert.equal(await say(page), '쓴 이름: 번개 로켓');
        // 알려 주기
        await page.click('#kdInfo'); await K.shown(page);
        assert.match(await page.textContent('.kit-popup'), /센서 전원을 켜고 다시 눌러 주세요/);
        await page.click('.kit-btn'); await K.gone(page);
        assert.equal(await say(page), '알려 주기를 닫았어요.');
        // 알림 세 가지가 차례로 쌓임 (경고는 모양이 다름)
        await page.click('#kdNote'); await page.click('#kdUndo'); await page.click('#kdWarn');
        await page.waitForFunction(() => document.querySelectorAll('.kit-notice').length === 3);
        const ns = await page.evaluate(() => Array.from(document.querySelectorAll('.kit-notice')).map(n => ({ text: n.textContent, warn: n.classList.contains('warn'), btn: !!n.querySelector('button') })));
        assert.ok(ns.some(n => /선생님께 보냈어요/.test(n.text) && !n.btn && !n.warn), JSON.stringify(ns));
        assert.ok(ns.some(n => /3회차를 지웠어요/.test(n.text) && n.btn), JSON.stringify(ns));
        assert.ok(ns.some(n => /인터넷이 끊겼어요/.test(n.text) && n.warn), JSON.stringify(ns));
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});

test("'바꿀 것' 칸은 한 장만: 둘째 카드는 제자리로 돌아가고, 되돌리기 알림을 누르면 첫 카드도 돌아감", { skip: SKIP, timeout: 60000 }, async () => {
    const r = await open('laptop'), { ctx, page, errors } = r;
    try {
        await tab(page, '끌어 놓기');
        await dragChip(r, '물의 온도', 'main');
        assert.deepEqual((await where(page)).main, ['물의 온도']);
        // 둘째 카드를 같은 칸 위로 → 놓을 수 없는 칸 표시 → 놓으면 제자리
        await dragChip(r, '물의 양', 'main', async () => {
            await page.waitForSelector(ZONE('main') + '.kit-zone-no');
            assert.equal(await page.locator(ZONE('main') + ' .kit-drag-space').count(), 0, '빈자리 표시는 그 칸에 생기지 않음');
        });
        assert.deepEqual(await where(page), { tray: ['물의 양', '발포 비타민 양', '통의 크기'], main: ['물의 온도'], ctl: [] });
        await notice(page, "'바꿀 것' 칸에는 한 장만 놓을 수 있어요");   // 말없이 돌아가지 않고 까닭을 알림
        assert.equal(await page.locator('.kit-notice.warn', { hasText: '한 장만' }).count(), 1, '경고 알림');
        // 같게 둘 것 칸은 여러 장 · 놓은 순서대로 (sort: false)
        await dragChip(r, '통의 크기', 'ctl');
        await dragChip(r, '물의 양', 'ctl');
        assert.deepEqual((await where(page)).ctl, ['통의 크기', '물의 양']);
        // 마지막 알림의 되돌리기 → 그 카드만 모음으로
        await notice(page, "'물의 양' 카드를 '같게 둘 것' 칸에 놓았어요");
        await undo(page, "'물의 양' 카드를 '같게 둘 것' 칸에 놓았어요");
        await page.waitForFunction(() => document.querySelectorAll('.kd-zone[data-zone=ctl] .kd-chip').length === 1);
        assert.deepEqual((await where(page)).tray.slice().sort(), ['물의 양', '발포 비타민 양'].sort());
        // 키보드: 카드에 초점을 두고 Enter → 옮길 칸 팝업
        await page.focus(CHIP('발포 비타민 양'));
        await page.keyboard.press('Enter');
        await K.shown(page);
        assert.match(await page.textContent('.kit-popup'), /어디로 옮길까요\?/);
        await page.keyboard.press('Escape'); await K.gone(page);
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});

test('회차 목록: CSV 로 내려받아 다시 불러오면 회차가 늘고 · 다른 CSV 는 받지 않고 · 모두 지우기도 되돌림', { skip: SKIP, timeout: 60000 }, async () => {
    const { ctx, page, errors } = await open('laptop');
    try {
        await tab(page, '회차 목록');
        // 내려받기를 가로채 파일 이름과 내용을 적어 둠 (진짜 파일은 만들지 않음)
        await page.evaluate(() => {
            window.__files = [];
            HTMLAnchorElement.prototype.click = function () {
                const a = this; if (!a.download) return;
                fetch(a.href).then(r => r.arrayBuffer()).then(b => window.__files.push({ name: a.download, text: new TextDecoder('utf-8', { ignoreBOM: true }).decode(b) }));
            };
        });
        const more = async () => { await page.click('.kit-runs-more'); await K.shown(page); };
        await more();
        assert.deepEqual(await page.$$eval('.kit-item', bs => bs.map(b => b.textContent)), ['CSV 파일 불러오기', 'CSV 파일로 내려받기', '회차 모두 지우기']);
        await page.click('.kit-item >> text=CSV 파일로 내려받기');
        await K.gone(page);
        await page.waitForFunction(() => window.__files.length === 1);
        const f = await page.evaluate(() => window.__files[0]);
        assert.equal(f.name, '부품 모아 보기 연습.csv');
        assert.equal(f.text, '\uFEFFno,temp_C,t_s\r\n1,20,31.2\r\n2,20,29.8\r\n3,40,17.9\r\n');
        await notice(page, 'CSV 파일로 내려받았어요');

        const pick = async (name, text) => {
            await more();
            const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.locator('.kit-item', { hasText: 'CSV 파일 불러오기' }).click()]);
            await chooser.setFiles({ name, mimeType: 'text/csv', buffer: Buffer.from(text, 'utf8') });
            await K.gone(page);
        };
        // 방금 내려받은 파일을 그대로 다시 불러옴 → 3개가 늘어 6개
        await pick(f.name, f.text);
        await page.waitForFunction(() => document.querySelectorAll('.kit-run').length === 6);
        await notice(page, 'CSV 파일에서 회차 3개를 넣었어요');
        assert.deepEqual((await cards(page)).slice(3), ['4회차 · 20 °C 31.20 s', '5회차 · 20 °C 29.80 s', '6회차 · 40 °C 17.90 s']);
        // 다른 곳의 CSV → 까닭을 경고 알림으로, 회차는 그대로
        await pick('다른 표.csv', 'time,value\r\n1,2\r\n');
        await notice(page, '여기서 내려받은 CSV 파일만 불러올 수 있어요');
        assert.equal((await cards(page)).length, 6);
        // 모두 지우기 → 빈 목록 안내 → 되돌리기
        await more();
        await page.click('.kit-item >> text=회차 모두 지우기');
        await page.waitForFunction(() => { const t = document.querySelector('.kit-layer:not(.closing) .kit-title'); return !!t && t.textContent === '회차 6개를 모두 지울까요?'; });   // 한 번 물음
        await K.still(page);
        await page.click('.kit-layer:not(.closing) .kit-btn.danger');
        await K.gone(page);
        await page.waitForFunction(() => document.querySelectorAll('.kit-run').length === 0);
        assert.match(await page.locator('.kit-runs-empty').innerText(), /아직 저장한 회차가 없어요/);
        await notice(page, '회차 6개를 모두 지웠어요');
        await undo(page, '회차 6개를 모두 지웠어요');
        await page.waitForFunction(() => document.querySelectorAll('.kit-run').length === 6);
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});

test('크게 보기(폰): 세 탭 모두 가로로 넘치지 않고 단추가 화면 안에 · 다시 열면 처음 모습(저장하지 않음)', { skip: SKIP, timeout: 60000 }, async () => {
    const r = await open('phone'), { ctx, page, errors } = r;
    try {
        await page.evaluate(() => document.documentElement.classList.add('big-view'));
        await K.frames(page);
        for (const name of ['팝업 · 알림', '끌어 놓기', '회차 목록']) {
            await tab(page, name);
            const l = await look(page);
            assert.equal(l.hOver, 0, name + ' 탭 가로 넘침 ' + l.hOver);
            assert.deepEqual(l.small, [], name + ' 탭의 낮은 단추');
            const out = await page.evaluate(() => Array.from(document.querySelectorAll('.kd-btn, .kit-grip, .kd-chip, nav.subtabs button')).filter(e => e.getClientRects().length).filter(e => { const b = e.getBoundingClientRect(); return b.left < -0.5 || b.right > window.innerWidth + 0.5; }).length);
            assert.equal(out, 0, name + ' 탭에서 화면 밖으로 나간 단추');
            await shot(page, 'phone', '7-크게-보기-' + name.replace(/[ ·]+/g, '-'));
        }
        // 크게 보기에서도 끌어 놓기가 됨
        await tab(page, '끌어 놓기');
        await dragRow(r, 1, 2);
        assert.deepEqual((await order(page)).slice(0, 2), ['가설 세우기', '준비물 확인하기']);
        // 여기서 한 일은 저장하지 않음: 다시 열면 처음 순서 · 처음 회차 · 첫 탭
        await page.click('nav.subtabs button >> text=회차 목록');
        await page.click('#kdAdd');
        await page.waitForFunction(() => document.querySelectorAll('.kit-run').length === 4);
        await page.reload();
        await page.waitForSelector('nav.subtabs button');
        assert.deepEqual(await order(page), ITEMS);
        assert.deepEqual((await where(page)).tray, CHIPS);
        assert.equal(await page.evaluate(() => document.querySelectorAll('.kit-run').length), 3);
        assert.equal((await page.textContent('nav.subtabs button[aria-selected="true"]')).trim(), '팝업 · 알림');
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});
