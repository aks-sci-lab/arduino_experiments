// 공통 부품 회차 목록 · CSV 화면 시험 (리빌딩 1단계 ③, 2026-12-15) — Playwright, js/kit/runs.js · css/kit.css
// 기기 네 종류에서 모양과 세 가지 일(카드 줄 · 자세히 팝업에서 지우고 되돌리기 · 더 보기)을 보고,
// 나머지(빈 목록 · 새 회차 · 모두 지우기 · CSV 내려받기와 불러오기 · 키보드 · 마우스 바퀴 · 크게 보기)는 한 기기에서 본다. 화면 사진은 KIT_SHOTS=<폴더> 를 줄 때만 저장.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const K = require('./kit-page.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const SKIP = !chromium && 'playwright 없음';
const SHOTS = process.env.KIT_SHOTS ? path.resolve(process.env.KIT_SHOTS) : '';
const SCRIPTS = ['js/kit/popup.js', 'js/kit/runs.js'];

let browser = null;
test.before(async () => { if (chromium) browser = await chromium.launch(); });
test.after(async () => { if (browser) await browser.close(); });

const shot = async (page, dev, name) => {
    if (!SHOTS) return;
    fs.mkdirSync(path.join(SHOTS, dev), { recursive: true });
    await page.screenshot({ path: path.join(SHOTS, dev, name + '.png') });
};

// 시험 페이지: 실험 화면의 '저장한 회차' 카드 하나 (발포 비타민 로켓 시안의 값)
const BODY = `<style>.t-card{background:var(--c-card);border:1px solid var(--c-line);border-radius:14px;padding:12px 16px;margin:12px 0}</style>
<section class="t-card"><div id="runs"></div></section>`;

// o: { n(처음 회차 수, 기본 5), other(마지막 회차는 같은 조 다른 기기 것 — 지울 수 없음), noCsv, noClear, lateFill(만든 뒤에 채움), csvMine(CSV 에는 내 회차만),
//      actions(자세히 팝업에 화면이 더한 단추 '⬇ CSV 저장' — 이름이 없는 것은 빠짐),
//      noun(한 줄을 부르는 말, 예: '시료' — 안 주면 '회차'), dot(카드 값 앞에 색 점) }
const setup = (page, o) => page.evaluate(o => {
    const seed = [[20, 31.2], [20, 29.8], [20, 30.5], [40, 17.9], [40, 18.6]];
    const mk = (i, temp, t) => ({ id: 'r' + i, temp, t, mine: true });
    window.__runs = []; window.__calls = [];
    for (let i = 0; i < (o.n == null ? 5 : o.n); i++) { const s = seed[i % seed.length]; window.__runs.push(mk(i + 1, s[0], s[1])); }
    if (o.other && window.__runs.length) window.__runs[window.__runs.length - 1].mine = false;
    const show = () => window.__list.set(window.__runs);
    window.__add = (temp, t) => { window.__runs = window.__runs.concat([mk(Date.now() + Math.random(), temp, t)]); show(); };
    const opt = {
        empty: '아직 저장한 회차가 없어요. 위에서 시간을 재면 여기에 쌓여요.',
        card: r => ({ sub: r.temp + ' °C', value: r.t.toFixed(2), unit: 's', flag: r.mine ? '' : '다른 기기' }),
        detail: r => [['물의 온도 (조작 변인)', r.temp + ' °C'], ['발사까지 걸린 시간 (종속 변인)', r.t.toFixed(2) + ' s'], ['물의 양', '10 mL'], ['발포 비타민', '½알 · 통째로']],
        canDelete: r => r.mine,
        onDelete: (r, i) => { window.__calls.push('delete ' + i); const before = window.__runs; window.__runs = before.filter(x => x !== r); show(); return () => { window.__calls.push('undo'); window.__runs = before; show(); }; },
        more: [{ label: '연습 회차 하나 넣기', run: () => { window.__calls.push('practice'); window.__add(40, 18.11); } }],
    };
    if (!o.noClear) opt.onClear = () => { window.__calls.push('clear'); const before = window.__runs; window.__runs = before.filter(r => !r.mine); show(); return () => { window.__calls.push('undo'); window.__runs = before; show(); }; };
    if (!o.noCsv) opt.csv = {
        file: '발포 비타민 로켓',
        columns: [{ label: 'no', get: (r, i) => i + 1 }, { label: 'temp_C', key: 'temp' }, { label: 't_s', key: 't' }],
        onImport: (t, name) => {
            window.__calls.push('import ' + name + ' ' + t.head.join('|'));
            if (t.head.indexOf('t_s') < 0) return '이 실험의 CSV 파일이 아니에요';
            const add = t.items.filter(x => x.t_s !== '' && isFinite(Number(x.t_s))).map((x, k) => mk('c' + k, Number(x.temp_C), Number(x.t_s)));
            window.__runs = window.__runs.concat(add); show();
            return add.length;
        },
    };
    if (o.csvMine && opt.csv) opt.csv.items = () => window.__runs.filter(r => r.mine);
    if (o.actions) opt.actions = [{ label: '⬇ CSV 저장', run: (r, i) => { window.__calls.push('action ' + i + ' ' + r.id); } }, { label: '', run: () => { window.__calls.push('no'); } }, { label: '할 일 없음' }];
    if (o.noun) { opt.noun = o.noun; delete opt.empty; }
    if (o.dot) { const card = opt.card; opt.card = r => Object.assign(card(r), { dot: r.temp === 20 ? 'rgb(80, 200, 255)' : '' }); }
    if (!o.lateFill) opt.items = window.__runs;
    window.__list = window.LabKit.runs(document.getElementById('runs'), opt);
    // 내려받기를 가로채 파일 이름과 내용을 적어 둠 (진짜 파일은 만들지 않음)
    window.__files = [];
    const click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
        if (!this.download) return click.call(this);
        const a = this;
        fetch(a.href).then(r => r.arrayBuffer()).then(b => window.__files.push({ name: a.download, head: Array.from(new Uint8Array(b).slice(0, 3)), text: new TextDecoder('utf-8', { ignoreBOM: true }).decode(b) }));
    };
}, o || {});

const open = async (dev, o, kitOpt) => {
    const r = await K.openKit(browser, dev, Object.assign({ scripts: SCRIPTS, body: BODY, scale: SHOTS ? 2 : 1 }, kitOpt || {}));
    await setup(r.page, o);
    await K.frames(r.page);
    return r;
};
const cards = page => page.evaluate(() => Array.from(document.querySelectorAll('.kit-run')).map(b => b.innerText.replace(/\s+/g, ' ').trim()));
const look = page => page.evaluate(() => {
    const d = document.documentElement, root = document.getElementById('runs').getBoundingClientRect(), strip = document.querySelector('.kit-runs-strip');
    const cs = Array.from(document.querySelectorAll('.kit-run')).map(b => b.getBoundingClientRect()), more = document.querySelector('.kit-runs-more').getBoundingClientRect();
    return {
        hOver: d.scrollWidth - d.clientWidth, count: document.querySelector('.kit-runs-count').textContent,
        stripIn: strip.getBoundingClientRect().right <= root.right + 0.5 && strip.getBoundingClientRect().left >= root.left - 0.5,
        scrolls: strip.scrollWidth > strip.clientWidth + 1, left: Math.round(strip.scrollLeft), max: strip.scrollWidth - strip.clientWidth,
        cardH: cs.length ? Math.min(...cs.map(b => b.height)) : 0, cardW: cs.length ? Math.min(...cs.map(b => b.width)) : 0,
        oneRow: cs.length ? Math.max(...cs.map(b => b.top)) - Math.min(...cs.map(b => b.top)) < 1 : true,
        more: [Math.round(more.width), Math.round(more.height)], moreName: document.querySelector('.kit-runs-more').getAttribute('aria-label'),
        emptyShown: !document.querySelector('.kit-runs-empty').hidden, stripShown: !strip.hidden, fresh: document.querySelectorAll('.kit-run.is-new').length,
    };
});
const notice = page => page.locator('.kit-notice').last().innerText();
const noNotes = page => page.evaluate(() => { document.querySelectorAll('.kit-notice').forEach(n => n.remove()); });
const items = page => page.evaluate(() => Array.from(document.querySelectorAll('.kit-item')).map(b => b.innerText.replace(/\s+/g, ' ').trim() + (b.disabled ? ' (꺼짐)' : '')));
const pickItem = async (page, text) => { await page.locator('.kit-item', { hasText: text }).click(); await K.gone(page); };
const openMore = async page => { await page.locator('.kit-runs-more').click(); await K.shown(page); };
// 모두 지우기: 더 보기에서 고르면 한 번 묻는다(빨간 확인, 처음 초점은 '그만두기'). 물음의 제목과 초점이 있는 단추를 돌려줌
const askClear = async page => {
    await page.locator('.kit-item', { hasText: '회차 모두 지우기' }).click();
    await page.waitForFunction(() => { const t = document.querySelector('.kit-layer:not(.closing) .kit-title'); return !!t && /모두 지울까요/.test(t.textContent); });
    await K.still(page);
    return page.evaluate(() => { const l = document.querySelector('.kit-layer:not(.closing)'); return [l.querySelector('.kit-title').textContent, document.activeElement.textContent, !!l.querySelector('.kit-btn.danger')]; });
};
const answerClear = async (page, text) => { await page.locator('.kit-layer:not(.closing) .kit-btn', { hasText: text }).click(); await K.gone(page); };

for (const dev of Object.keys(K.DEVICES)) {
    test('회차 목록: ' + K.DEVICES[dev].label, { skip: SKIP, timeout: 120000 }, async () => {
        const { ctx, page, errors } = await open(dev, {});
        try {
            // 모양: 카드가 한 줄 · 페이지는 가로로 넘치지 않음 · 누르기 좋은 크기
            const m = await look(page);
            assert.equal(m.hOver, 0, '페이지가 가로로 넘치지 않음');
            assert.ok(m.stripIn && m.oneRow, '카드 줄이 틀 안에 한 줄로: ' + JSON.stringify(m));
            assert.ok(m.cardH >= 64 && m.cardW >= 132, '카드 크기: ' + m.cardW + '×' + m.cardH);
            assert.deepEqual(m.more, [44, 44]);
            assert.equal(m.moreName, '저장한 회차 더 보기');
            assert.equal(m.count, '5개 · 누르면 자세히');
            assert.equal(m.fresh, 0, '처음 채울 때는 새 회차 표시를 하지 않음');
            assert.equal(m.left, 0);
            if (dev === 'phone') assert.ok(m.scrolls, '폰에서는 카드 줄을 옆으로 넘김');
            assert.deepEqual(await cards(page), ['1회차 · 20 °C 31.20 s', '2회차 · 20 °C 29.80 s', '3회차 · 20 °C 30.50 s', '4회차 · 40 °C 17.90 s', '5회차 · 40 °C 18.60 s']);
            await shot(page, dev, '1-회차-목록');

            // 카드를 누르면 자세히
            await page.locator('.kit-run').nth(1).click();
            await K.shown(page);
            const p = await page.evaluate(() => ({
                title: document.querySelector('.kit-title').textContent,
                facts: Array.from(document.querySelectorAll('.kit-facts dt')).map((dt, i) => dt.textContent + ' = ' + document.querySelectorAll('.kit-facts dd')[i].textContent),
                btns: Array.from(document.querySelectorAll('.kit-actions .kit-btn')).map(b => b.textContent + (b.classList.contains('primary') ? ' (주)' : '') + (b.classList.contains('danger') ? ' (빨강)' : '')),
                hOver: document.documentElement.scrollWidth - document.documentElement.clientWidth,
                factsIn: (() => { const pr = document.querySelector('.kit-popup').getBoundingClientRect(); return Array.from(document.querySelectorAll('.kit-facts > *')).every(e => { const b = e.getBoundingClientRect(); return b.left >= pr.left && b.right <= pr.right; }); })(),
            }));
            assert.equal(p.title, '2회차');
            assert.deepEqual(p.facts, ['물의 온도 (조작 변인) = 20 °C', '발사까지 걸린 시간 (종속 변인) = 29.80 s', '물의 양 = 10 mL', '발포 비타민 = ½알 · 통째로']);
            assert.deepEqual(p.btns, ['이 회차 지우기', '닫기 (주)'], '되살릴 수 있는 지우기라 빨간 단추가 아님');
            assert.ok(p.hOver === 0 && p.factsIn, JSON.stringify(p));
            await shot(page, dev, '2-자세히');

            // 지우기: 묻지 않고 바로 → 알림의 되돌리기
            await page.locator('.kit-btn', { hasText: '이 회차 지우기' }).click();
            await K.gone(page);
            assert.deepEqual(await cards(page), ['1회차 · 20 °C 31.20 s', '2회차 · 20 °C 30.50 s', '3회차 · 40 °C 17.90 s', '4회차 · 40 °C 18.60 s'], '뒤 회차 번호가 당겨짐');
            assert.match(await notice(page), /2회차를 지웠어요\s*↶ 되돌리기/);
            assert.equal((await look(page)).count, '4개 · 누르면 자세히');
            await K.still(page);
            await shot(page, dev, '3-지운-뒤-알림');
            await page.locator('.kit-notice button').last().click();
            await page.waitForFunction(() => document.querySelectorAll('.kit-run').length === 5);
            assert.equal((await cards(page))[1], '2회차 · 20 °C 29.80 s', '제자리로 되살아남');
            assert.equal((await look(page)).fresh, 1, '되살아난 회차도 새 카드로 표시 (하나 늘었으므로)');
            assert.deepEqual(await page.evaluate(() => window.__calls), ['delete 1', 'undo']);
            await noNotes(page);

            // ⋯ 더 보기
            await openMore(page);
            assert.equal(await page.evaluate(() => document.querySelector('.kit-title').textContent), '저장한 회차 더 보기');
            assert.deepEqual(await items(page), ['연습 회차 하나 넣기', 'CSV 파일 불러오기', 'CSV 파일로 내려받기', '회차 모두 지우기']);
            await shot(page, dev, '4-더-보기');
            await pickItem(page, '연습 회차 하나 넣기');
            await page.waitForFunction(() => document.querySelectorAll('.kit-run').length === 6);
            await K.still(page);
            const m2 = await look(page);
            assert.equal(m2.hOver, 0);
            assert.ok(!m2.scrolls || m2.left >= m2.max - 2, '새 회차가 보이게 끝으로 밀림: ' + JSON.stringify(m2));
            assert.deepEqual(errors, []);
        } finally { await ctx.close(); }
    });
}

test('빈 목록 → 첫 회차 → 모두 지우기(한 번 물음) → 되돌리기', { skip: SKIP, timeout: 60000 }, async () => {
    const { ctx, page, errors } = await open('phone', { n: 0 });
    try {
        let m = await look(page);
        assert.ok(m.emptyShown && !m.stripShown, '빈 목록 안내가 보임');
        assert.equal(await page.locator('.kit-runs-empty').innerText(), '아직 저장한 회차가 없어요. 위에서 시간을 재면 여기에 쌓여요.');
        assert.equal(m.count, '');
        await openMore(page);
        assert.deepEqual(await items(page), ['연습 회차 하나 넣기', 'CSV 파일 불러오기', 'CSV 파일로 내려받기 (꺼짐)', '회차 모두 지우기 (꺼짐)'], '없을 때는 내려받기 · 모두 지우기가 꺼짐');
        await page.keyboard.press('Escape');
        await K.gone(page);

        // 회차가 생기면 카드 줄로 바뀌고 새 카드로 표시
        await page.evaluate(() => { window.__add(20, 31.2); });
        m = await look(page);
        assert.ok(!m.emptyShown && m.stripShown && m.fresh === 1, JSON.stringify(m));
        await page.evaluate(() => { window.__add(20, 29.8); window.__add(40, 17.9); window.__add(40, 18.6); });
        await K.still(page);
        m = await look(page);
        assert.ok(m.scrolls && m.left >= m.max - 2, '늘어날 때마다 끝(새 회차)이 보임: ' + JSON.stringify(m));
        assert.equal(m.hOver, 0);

        // 모두 지우기는 한 번 묻는다: 그만두면 그대로
        await openMore(page);
        assert.deepEqual(await askClear(page), ['회차 4개를 모두 지울까요?', '그만두기', true], "빨간 확인, 처음 초점은 '그만두기'");
        await answerClear(page, '그만두기');
        assert.deepEqual([await page.evaluate(() => window.__calls), (await cards(page)).length], [[], 4], '그만두면 지우지 않음');
        // 모두 지우기 → 되돌리기
        await openMore(page);
        await askClear(page);
        await answerClear(page, '모두 지우기');
        assert.match(await notice(page), /회차 4개를 모두 지웠어요\s*↶ 되돌리기/);
        assert.ok((await look(page)).emptyShown);
        await page.locator('.kit-notice button').last().click();
        await page.waitForFunction(() => document.querySelectorAll('.kit-run').length === 4);
        assert.deepEqual(await page.evaluate(() => window.__calls), ['clear', 'undo']);
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});

test('지울 수 없는 회차(같은 조 다른 기기 것)는 지우기 단추가 없고, 모두 지우기는 내 것만', { skip: SKIP, timeout: 60000 }, async () => {
    const { ctx, page, errors } = await open('tablet', { other: true });
    try {
        assert.equal((await cards(page))[4], '5회차 · 40 °C 18.60 s 다른 기기');
        await page.locator('.kit-run').nth(4).click();
        await K.shown(page);
        assert.deepEqual(await page.evaluate(() => Array.from(document.querySelectorAll('.kit-actions .kit-btn')).map(b => b.textContent)), ['닫기']);
        await page.locator('.kit-btn', { hasText: '닫기' }).click();
        await K.gone(page);
        await openMore(page);
        assert.equal((await askClear(page))[0], '회차 4개를 모두 지울까요?', '지울 수 있는 것만 셈 (다른 기기 것 하나는 뺌)');
        await answerClear(page, '모두 지우기');
        assert.match(await notice(page), /회차 4개를 모두 지웠어요/, '화면이 지운 만큼만 셈');
        assert.deepEqual(await cards(page), ['1회차 · 40 °C 18.60 s 다른 기기']);
        await openMore(page);
        assert.ok((await items(page)).includes('회차 모두 지우기 (꺼짐)'), '지울 수 있는 것이 없으면 꺼짐');
        await page.keyboard.press('Escape');
        await K.gone(page);
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});

test('자세히 팝업에 화면이 더한 단추(actions): 지우기와 닫기 사이에 놓이고 · 누르면 그 회차로 일을 하고 닫힘 · 지울 수 없는 회차에도 있음 · 폰에서는 닫기를 아래 줄에', { skip: SKIP, timeout: 60000 }, async () => {
    const { ctx, page, errors } = await open('phone', { other: true, actions: true });
    try {
        const names = () => page.evaluate(() => Array.from(document.querySelectorAll('.kit-actions .kit-btn')).map(b => b.textContent));
        await page.locator('.kit-run').nth(1).click();
        await K.shown(page);
        assert.deepEqual(await names(), ['이 회차 지우기', '⬇ CSV 저장', '닫기'], '이름과 할 일이 다 있는 것만');
        // 폰: 단추 셋을 한 줄에 두면 글이 두 줄로 꺾임 → 앞의 둘이 한 줄, '닫기' 는 아래 줄에 넓게. 글은 모두 한 줄
        const row = await page.evaluate(() => {
            const els = Array.from(document.querySelectorAll('.kit-actions .kit-btn')), bs = els.map(b => b.getBoundingClientRect()), d = document.documentElement;
            const lines = b => { const r = document.createRange(); r.selectNodeContents(b); return new Set(Array.from(r.getClientRects()).map(x => Math.round(x.top))).size; };
            return { topSame: Math.abs(bs[0].top - bs[1].top) < 1, lastBelow: bs[2].top >= bs[0].bottom, lastWide: bs[2].width > bs[0].width + bs[1].width, minH: Math.min(...bs.map(b => b.height)),
                right: Math.max(...bs.map(b => b.right)), vw: d.clientWidth, hOver: d.scrollWidth - d.clientWidth, lines: els.map(lines) };
        });
        assert.ok(row.topSame && row.lastBelow && row.lastWide, '앞의 둘은 한 줄 · 닫기는 아래 줄에 넓게: ' + JSON.stringify(row));
        assert.ok(row.minH >= 44 && row.right <= row.vw && row.hOver === 0, '44px 이상 · 넘치지 않음: ' + JSON.stringify(row));
        assert.deepEqual(row.lines, [1, 1, 1], '단추 글이 두 줄로 꺾이지 않음');
        await page.locator('.kit-btn', { hasText: 'CSV 저장' }).click();
        await K.gone(page);
        assert.deepEqual(await page.evaluate(() => window.__calls), ['action 1 r2'], '그 회차와 자리를 넘겨 부름 (지우지 않음)');
        assert.equal((await cards(page)).length, 5);
        // 지울 수 없는 회차: 지우기는 없고 더한 단추는 있음
        await page.locator('.kit-run').nth(4).click();
        await K.shown(page);
        assert.deepEqual(await names(), ['⬇ CSV 저장', '닫기']);
        await page.locator('.kit-btn', { hasText: '닫기' }).click();
        await K.gone(page);
        assert.deepEqual(await page.evaluate(() => window.__calls), ['action 1 r2'], '닫기는 아무 일도 하지 않음');
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});

test('CSV: 내려받은 파일은 엑셀이 읽는 모양(BOM · 첫 줄 이름) · 불러오면 회차가 늘고 · 다른 파일은 까닭을 알림', { skip: SKIP, timeout: 60000 }, async () => {
    const { ctx, page, errors } = await open('laptop', { n: 2 });
    try {
        // 내려받기
        await openMore(page);
        await pickItem(page, 'CSV 파일로 내려받기');
        await page.waitForFunction(() => window.__files.length === 1);
        const f = await page.evaluate(() => window.__files[0]);
        assert.equal(f.name, '발포 비타민 로켓.csv');
        assert.deepEqual(f.head, [0xEF, 0xBB, 0xBF], '맨 앞에 BOM (엑셀이 한글을 바로 읽음)');
        assert.equal(f.text, '﻿no,temp_C,t_s\r\n1,20,31.2\r\n2,20,29.8\r\n');
        assert.match(await notice(page), /CSV 파일로 내려받았어요/);
        await noNotes(page);

        // 불러오기: 방금 그 모양의 파일 (한 줄은 숫자가 아니라 빠짐)
        const pick = async (name, text) => {
            await openMore(page);
            const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.locator('.kit-item', { hasText: 'CSV 파일 불러오기' }).click()]);
            await chooser.setFiles({ name, mimeType: 'text/csv', buffer: Buffer.from(text, 'utf8') });
            await K.gone(page);
        };
        await pick('3조.csv', '﻿no,temp_C,t_s\r\n1,40,17.9\r\n2,40,아직\r\n3,40,18.6\r\n');
        await page.waitForFunction(() => document.querySelectorAll('.kit-run').length === 4);
        assert.match(await notice(page), /CSV 파일에서 회차 2개를 넣었어요/);
        assert.deepEqual((await cards(page)).slice(2), ['3회차 · 40 °C 17.90 s', '4회차 · 40 °C 18.60 s']);
        assert.equal((await look(page)).fresh, 2);
        assert.equal(await page.evaluate(() => document.querySelectorAll('.kit-file').length), 0, '파일 고르기 칸을 남기지 않음');
        await noNotes(page);

        // 다른 실험의 파일 → 화면이 돌려준 까닭을 경고 알림으로
        await pick('다른 실험.csv', 'time,value\r\n1,2\r\n');
        await page.waitForSelector('.kit-notice.warn');
        assert.match(await notice(page), /이 실험의 CSV 파일이 아니에요/);
        await noNotes(page);
        // 맞는 모양이지만 넣을 줄이 없음
        await pick('빈 파일.csv', 'no,temp_C,t_s\r\n');
        await page.waitForSelector('.kit-notice.warn');
        assert.match(await notice(page), /넣을 회차가 없어요/);
        assert.equal((await cards(page)).length, 4);
        assert.deepEqual(await page.evaluate(() => window.__calls), ['import 3조.csv no|temp_C|t_s', 'import 다른 실험.csv time|value', 'import 빈 파일.csv no|temp_C|t_s']);
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});

test('CSV 에 담을 회차를 화면이 고름(csv.items): 같은 조 다른 기기에서 받은 회차는 빼고 내려받음 · 담을 것이 없으면 내려받기가 꺼짐', { skip: SKIP, timeout: 60000 }, async () => {
    const { ctx, page, errors } = await open('laptop', { n: 3, other: true, csvMine: true });
    try {
        assert.equal((await cards(page)).length, 3, '목록에는 받은 회차까지 셋');
        await openMore(page);
        await pickItem(page, 'CSV 파일로 내려받기');
        await page.waitForFunction(() => window.__files.length === 1);
        assert.equal(await page.evaluate(() => window.__files[0].text), '﻿no,temp_C,t_s\r\n1,20,31.2\r\n2,20,29.8\r\n', '내 회차 둘만');
        await noNotes(page);
        // 내 회차가 하나도 없으면(받은 것만 남음) 내려받기는 꺼짐
        await page.evaluate(() => { window.__runs = window.__runs.filter(r => !r.mine); window.__list.set(window.__runs); });
        await openMore(page);
        assert.ok((await items(page)).indexOf('CSV 파일로 내려받기 (꺼짐)') >= 0, (await items(page)).join(' / '));
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});

test('키보드: Tab 으로 카드에 가서 Enter 로 열고, 닫으면 그 카드로 · 지우면 그 자리의 카드로 초점', { skip: SKIP, timeout: 60000 }, async () => {
    const { ctx, page, errors } = await open('laptop', {});
    try {
        const focused = () => page.evaluate(() => { const a = document.activeElement; return a ? (a.getAttribute('aria-label') || a.innerText || a.tagName).replace(/\s+/g, ' ').trim() : ''; });
        await page.locator('#opener').focus();
        await page.keyboard.press('Tab');
        assert.equal(await focused(), '저장한 회차 더 보기');
        await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
        assert.equal(await focused(), '2회차 · 20 °C 29.80 s');
        await page.keyboard.press('Enter');
        await K.shown(page);
        await page.keyboard.press('Escape');
        await K.gone(page);
        assert.equal(await focused(), '2회차 · 20 °C 29.80 s', '닫으면 누른 카드로');
        await page.keyboard.press('Enter');
        await K.shown(page);
        await page.locator('.kit-btn', { hasText: '이 회차 지우기' }).focus();
        await page.keyboard.press('Enter');
        await K.gone(page);
        assert.equal(await focused(), '2회차 · 20 °C 30.50 s', '지운 자리에 온 카드로');
        // 마지막 하나까지 지우면 더 보기로
        await page.evaluate(() => { window.__runs = window.__runs.slice(0, 1); window.__list.set(window.__runs); });
        await page.locator('.kit-run').focus();
        await page.keyboard.press('Enter');
        await K.shown(page);
        await page.locator('.kit-btn', { hasText: '이 회차 지우기' }).click();
        await K.gone(page);
        assert.equal(await focused(), '저장한 회차 더 보기');
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});

test('회차가 많을 때: 한 줄을 지키고 옆으로 넘김 · 마우스 바퀴는 화면을 그대로 움직임 · Tab 으로 가면 그 카드가 보임 · 크게 보기에서도 넘치지 않음', { skip: SKIP, timeout: 60000 }, async () => {
    const { ctx, page, errors } = await open('laptop', { n: 24 });
    try {
        let m = await look(page);
        assert.ok(m.oneRow && m.scrolls && m.hOver === 0, JSON.stringify(m));
        // 카드 줄 위에서 바퀴를 굴려도 화면이 움직임 (카드 줄이 바퀴를 가로채지 않음)
        const b = await page.locator('.kit-runs-strip').boundingBox();
        await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
        await page.mouse.wheel(0, 300);
        await page.waitForFunction(() => window.scrollY > 100);
        assert.equal(await page.evaluate(() => Math.round(document.querySelector('.kit-runs-strip').scrollLeft)), 0);
        // 키보드로 끝 카드에 가면 그 카드가 보이게 줄이 넘어감
        await page.locator('.kit-run').last().focus();
        const seen = await page.evaluate(() => { const s = document.querySelector('.kit-runs-strip').getBoundingClientRect(), c = document.activeElement.getBoundingClientRect(); return c.left >= s.left - 1 && c.right <= s.right + 1; });
        assert.ok(seen, '초점이 간 카드가 카드 줄 안에 보임');
        // 크게 보기
        await page.evaluate(() => { window.scrollTo(0, 0); document.documentElement.classList.add('big-view'); });
        await K.frames(page);
        m = await look(page);
        assert.ok(m.oneRow && m.hOver === 0 && m.stripIn, '크게 보기: ' + JSON.stringify(m));
        assert.ok(m.cardH >= 64 * 1.35 - 1 && m.more[0] >= 59, '1.35배로 커짐: ' + JSON.stringify(m));
        await shot(page, 'laptop', '5-많은-회차-크게-보기');
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});

test('만든 뒤에 채우면 조용히(새 회차 표시 없음) · CSV · 모두 지우기를 주지 않으면 그 줄이 없음 · destroy() 는 흔적을 지움', { skip: SKIP, timeout: 60000 }, async () => {
    const { ctx, page, errors } = await open('phone', { lateFill: true, noCsv: true, noClear: true });
    try {
        let m = await look(page);
        assert.ok(m.emptyShown, '채우기 전에는 빈 목록 안내');
        await page.evaluate(() => window.__list.set(window.__runs));
        m = await look(page);
        assert.equal(m.fresh, 0, '처음 채울 때는 조용히');
        assert.equal(m.left, 0);
        await openMore(page);
        assert.deepEqual(await items(page), ['연습 회차 하나 넣기']);
        await page.keyboard.press('Escape');
        await K.gone(page);
        assert.deepEqual(await page.evaluate(() => window.__list.items().map(r => r.id)), ['r1', 'r2', 'r3', 'r4', 'r5']);
        await page.evaluate(() => window.__list.destroy());
        assert.deepEqual(await page.evaluate(() => { const r = document.getElementById('runs'); return [r.children.length, r.className]; }), [0, '']);
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});

test('한 줄을 부르는 말(noun)을 바꾸면 제목 · 이름 · 단추 · 알림이 그 말로 · 카드 값 앞의 색 점(dot)', { skip: SKIP, timeout: 60000 }, async () => {
    const { ctx, page, errors } = await open('phone', { noun: '시료', dot: true });
    try {
        assert.deepEqual(await page.evaluate(() => [document.querySelector('.kit-runs-title').firstChild.textContent, document.querySelector('.kit-runs-count').textContent, document.querySelector('.kit-runs-more').getAttribute('aria-label')]), ['저장한 시료', '5개 · 누르면 자세히', '저장한 시료 더 보기']);
        assert.deepEqual((await cards(page)).slice(0, 2), ['시료 1 · 20 °C 31.20 s', '시료 2 · 20 °C 29.80 s']);
        // 색 점: 색을 준 카드에만, 값 앞에, 읽어 주지 않음
        const dots = await page.evaluate(() => Array.from(document.querySelectorAll('.kit-run')).map(b => { const d = b.querySelector('.kit-run-dot'); return d ? [getComputedStyle(d).backgroundColor, d.getAttribute('aria-hidden'), d.nextSibling.textContent, Math.round(d.getBoundingClientRect().width)] : null; }));
        assert.deepEqual(dots, [['rgb(80, 200, 255)', 'true', '31.20', 14], ['rgb(80, 200, 255)', 'true', '29.80', 14], ['rgb(80, 200, 255)', 'true', '30.50', 14], null, null]);
        // 자세히 팝업: 제목과 지우기 단추
        await page.locator('.kit-run').nth(2).click();
        await K.shown(page);
        assert.equal(await page.textContent('.kit-title'), '시료 3');
        assert.deepEqual(await page.evaluate(() => Array.from(document.querySelectorAll('.kit-actions .kit-btn')).map(b => b.textContent)), ['이 시료 지우기', '닫기']);
        await page.locator('.kit-actions .kit-btn', { hasText: '이 시료 지우기' }).click();
        await K.gone(page);
        assert.match(await notice(page), /시료 3을 지웠어요\s*↶ 되돌리기/);
        // 더 보기: 모두 지우기와 묻는 말
        await openMore(page);
        assert.ok((await items(page)).includes('시료 모두 지우기'));
        await page.locator('.kit-item', { hasText: '시료 모두 지우기' }).click();
        await page.waitForFunction(() => { const t = document.querySelector('.kit-layer:not(.closing) .kit-title'); return !!t && /모두 지울까요/.test(t.textContent); });
        assert.equal(await page.textContent('.kit-layer:not(.closing) .kit-title'), '시료 4개를 모두 지울까요?');
        await answerClear(page, '모두 지우기');
        assert.match(await notice(page), /시료 4개를 모두 지웠어요\s*↶ 되돌리기/);
        assert.equal(await page.textContent('.kit-runs-empty'), '아직 저장한 시료가 없어요.');
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});
