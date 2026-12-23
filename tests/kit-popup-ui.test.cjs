// 공통 부품 팝업 · 알림 화면 시험 (리빌딩 1단계, 2026-12-11) — Playwright, js/kit/popup.js · css/kit.css
// 기기 네 종류(폰·태블릿·노트북·전자칠판)에서 모양을, 노트북·폰에서 동작을 본다. 화면 사진은 KIT_SHOTS=<폴더> 를 줄 때만 저장.
// 팝업 자리: 폰 · 태블릿은 아래에서 올라오는 창, 넓은 화면(노트북 · 전자칠판)은 화면 가운데 (2026-12-15).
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
// 팝업 모양 재기
const measure = page => page.evaluate(() => {
    const d = document.documentElement, layer = document.querySelector('.kit-layer'), box = document.querySelector('.kit-popup');
    const r = box.getBoundingClientRect(), lr = layer.getBoundingClientRect();
    const btns = Array.from(box.querySelectorAll('button, input')).filter(e => e.getClientRects().length);
    return {
        vw: d.clientWidth, vh: innerHeight, hOver: d.scrollWidth - d.clientWidth, locked: d.classList.contains('kit-open'),
        layer: [Math.round(lr.left), Math.round(lr.top), Math.round(lr.width), Math.round(lr.height)],
        left: r.left, right: r.right, top: r.top, bottom: r.bottom, w: r.width, h: r.height,
        scrolls: box.scrollHeight > box.clientHeight + 1, minBtn: Math.min(...btns.map(e => e.getBoundingClientRect().height)),
        inside: btns.every(e => { const b = e.getBoundingClientRect(); return b.left >= r.left - 0.5 && b.right <= r.right + 0.5; }),
        role: box.getAttribute('role'), modal: box.getAttribute('aria-modal'), named: !!(box.getAttribute('aria-labelledby') && document.getElementById(box.getAttribute('aria-labelledby'))),
        focusIn: box.contains(document.activeElement),
        handle: getComputedStyle(box.querySelector('.kit-handle')).display !== 'none',
    };
});
// 넓은 화면(마우스를 쓰는 노트북 · 모니터, 전자칠판)에서는 가운데에, 폰 · 태블릿에서는 아래에 붙음
const WIDE = { phone: false, tablet: false, laptop: true, board: true };
const placed = (m, dev) => WIDE[dev]
    ? Math.abs((m.top + m.bottom) / 2 - m.vh / 2) <= 1 && m.top >= 0 && m.bottom <= m.vh && !m.handle
    : Math.abs(m.bottom - m.vh) <= 1 && m.handle;
const active = page => page.evaluate(() => { const a = document.activeElement; return a ? (a.id || a.textContent || a.tagName).trim() : ''; });

for (const dev of Object.keys(K.DEVICES)) {
    test('팝업 · 알림 모양: ' + K.DEVICES[dev].label, { skip: SKIP, timeout: 120000 }, async () => {
        const { ctx, page, errors } = await K.openKit(browser, dev, { scale: SHOTS ? 2 : 1 });
        try {
            // ① 고르기
            await page.evaluate(() => { window.__r = LabKit.pick('저장한 회차 더 보기', [
                { label: '연습 회차 하나 넣기', value: 'practice' }, { label: 'CSV 파일 불러오기', detail: '전에 내려받은 파일을 다시 열어요', value: 'in' },
                { label: 'CSV 파일로 내려받기', value: 'out' }, { label: '회차 모두 지우기', value: 'clear', danger: true }], { value: 'in' }); });
            await K.shown(page); await K.frames(page);
            let m = await measure(page);
            assert.deepEqual(m.layer, [0, 0, m.vw, m.vh], '팝업 바탕이 화면 전체를 덮음');
            assert.ok(placed(m, dev), (WIDE[dev] ? '화면 가운데(손잡이 없음): ' : '아래에 붙음(손잡이 있음): ') + [m.top, m.bottom, m.vh, m.handle]);
            assert.ok(m.w <= 560.5 && m.w <= m.vw + 0.5, '폭 560px 안: ' + m.w);
            assert.ok(Math.abs((m.left + m.right) / 2 - m.vw / 2) <= 1, '가로로 가운데');
            assert.equal(m.hOver, 0, '가로 스크롤 없음');
            assert.ok(m.minBtn >= 52, '고르기 줄 52px 이상: ' + m.minBtn);
            assert.ok(m.inside && m.locked && m.focusIn);
            assert.deepEqual([m.role, m.modal, m.named], ['dialog', 'true', true]);
            await shot(page, dev, '1-고르기');
            await page.click('.kit-item >> text=CSV 파일로 내려받기');
            assert.equal(await page.evaluate(() => window.__r), 'out');
            await K.gone(page);
            assert.equal(await page.evaluate(() => document.documentElement.classList.contains('kit-open')), false, '닫으면 뒤 화면이 다시 움직임');

            // ② 확인 (지우기)
            await page.evaluate(() => { window.__r = LabKit.confirm('3회차를 지울까요?', { text: '지운 회차는 선생님 화면에서도 사라져요.', ok: '지우기', danger: true }); });
            await K.shown(page); await K.frames(page);
            m = await measure(page);
            assert.ok(m.minBtn >= 48 && m.inside && placed(m, dev) && m.hOver === 0, JSON.stringify(m));
            await shot(page, dev, '2-확인');
            await page.click('.kit-btn.danger');
            assert.equal(await page.evaluate(() => window.__r), true);
            await K.gone(page);

            // ③ 입력
            await page.evaluate(() => { window.__r = LabKit.ask('팀 이름을 정해요', { text: '여섯 글자 안으로 써요.', value: '번개', maxLength: 6, placeholder: '예: 별똥별' }); });
            await K.shown(page); await K.frames(page);
            m = await measure(page);
            assert.ok(m.minBtn >= 48 && m.inside && m.hOver === 0, JSON.stringify(m));
            assert.ok(await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.kit-input')).fontSize)) >= 16, '입력칸 글자 16px 이상');
            await shot(page, dev, '3-입력');
            await page.click('.kit-btn >> text=그만두기');
            assert.equal(await page.evaluate(() => window.__r), null);
            await K.gone(page);

            // ④ 긴 목록: 화면의 86 % 까지만 커지고 안에서 스크롤
            await page.evaluate(() => { window.__r = LabKit.pick('조를 골라요', Array.from({ length: 40 }, (x, i) => ({ label: (i + 1) + '조', value: i + 1 }))); });
            await K.shown(page); await K.frames(page);
            m = await measure(page);
            assert.ok(m.h <= m.vh * 0.86 + 1 && m.top >= 0 && m.bottom <= m.vh + 1, '화면의 86 % 안: ' + m.h + ' / ' + m.vh);
            assert.ok(m.scrolls && m.hOver === 0, '팝업 안에서 스크롤');
            await shot(page, dev, '4-긴-목록');
            await page.keyboard.press('Escape');
            assert.equal(await page.evaluate(() => window.__r), null);
            await K.gone(page);

            // ⑤ 알림 (되돌리기)
            await page.evaluate(() => { window.__u = 0; window.__n = LabKit.notice('3회차를 지웠어요', { undo: () => { window.__u++; }, ms: 0 }); });
            await page.waitForSelector('.kit-notice'); await K.still(page);
            const n = await page.evaluate(() => {
                const d = document.documentElement, e = document.querySelector('.kit-notice'), r = e.getBoundingClientRect(), b = e.querySelector('button').getBoundingClientRect();
                return { vw: d.clientWidth, vh: innerHeight, hOver: d.scrollWidth - d.clientWidth, left: r.left, right: r.right, bottom: r.bottom, w: r.width, btnH: b.height,
                    role: e.parentNode.getAttribute('role'), fixed: getComputedStyle(e.parentNode).position };
            });
            assert.ok(n.left >= 0 && n.right <= n.vw && n.w <= 520.5 && n.hOver === 0, JSON.stringify(n));
            assert.ok(n.bottom <= n.vh && n.bottom >= n.vh - 60, '화면 아래쪽: ' + n.bottom + ' / ' + n.vh);
            assert.ok(Math.abs((n.left + n.right) / 2 - n.vw / 2) <= 1, '가운데');
            assert.ok(n.btnH >= 44, '되돌리기 단추 44px 이상');
            assert.deepEqual([n.role, n.fixed], ['status', 'fixed']);
            await shot(page, dev, '5-알림');
            await page.click('.kit-notice button');
            assert.equal(await page.evaluate(() => window.__u), 1);
            await page.waitForFunction(() => !document.querySelector('.kit-notice'));
            assert.deepEqual(errors, [], '페이지 오류·기본 알림 창 없음');
        } finally { await ctx.close(); }
    });
}

test('확인: 예 · 아니오 · Esc · 바깥 누르기, 초점이 돌아옴, dismiss: false 는 단추로만', { skip: SKIP, timeout: 120000 }, async () => {
    const { ctx, page, errors } = await K.openKit(browser, 'laptop');
    try {
        const open = (o) => page.evaluate(opt => { document.getElementById('opener').focus(); window.__r = LabKit.confirm('보낼까요?', opt); }, o || {});
        const result = () => page.evaluate(() => window.__r);
        await open(); await K.shown(page);
        assert.equal(await active(page), '확인', '처음 초점은 하는 단추');
        await page.keyboard.press('Enter');
        assert.equal(await result(), true);
        assert.equal(await active(page), 'opener', '닫으면 연 단추로 초점이 돌아옴');
        await K.gone(page);

        await open({ ok: '보내기', cancel: '아직' }); await K.shown(page);
        assert.deepEqual(await page.$$eval('.kit-btn', bs => bs.map(b => b.textContent)), ['아직', '보내기']);
        await page.click('.kit-btn >> text=아직');
        assert.equal(await result(), false);
        await K.gone(page);

        await open(); await K.shown(page);
        await page.keyboard.press('Escape');
        assert.equal(await result(), false, 'Esc = 아니오');
        await K.gone(page);

        await open(); await K.shown(page);
        await page.mouse.click(20, 20);   // 팝업 바깥(어두운 바탕)
        assert.equal(await result(), false, '바깥 누르기 = 아니오');
        await K.gone(page);

        await open({ danger: true, ok: '지우기' }); await K.shown(page);
        assert.equal(await active(page), '그만두기', '되돌릴 수 없는 일은 처음 초점이 그만두기');
        assert.ok(await page.$('.kit-btn.danger'));
        await page.keyboard.press('Enter');
        assert.equal(await result(), false);
        await K.gone(page);

        // 단추로만 닫히는 팝업
        await open({ dismiss: false }); await K.shown(page);
        await page.keyboard.press('Escape'); await page.mouse.click(20, 20); await K.frames(page);
        assert.equal(await page.evaluate(() => LabKit.isOpen()), true, 'Esc·바깥 누르기로 안 닫힘');
        assert.equal(await page.$('.kit-handle.can-drag'), null, '끌어 내리는 손잡이도 없음');
        await page.click('.kit-btn.primary');
        assert.equal(await result(), true);
        await K.gone(page);

        // 알려 주기
        await page.evaluate(() => { window.__r = LabKit.info('센서를 찾지 못했어요', { text: '전원을 켜고 다시 눌러 주세요.' }).then(() => 'read'); });
        await K.shown(page);
        assert.deepEqual(await page.$$eval('.kit-btn', bs => bs.map(b => b.textContent)), ['알겠어요']);
        assert.equal(await page.textContent('.kit-text'), '전원을 켜고 다시 눌러 주세요.');
        await page.click('.kit-btn');
        assert.equal(await result(), 'read');
        await K.gone(page);
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});

test('고르기: 지금 값 표시 · 못 고르는 줄 · Tab 이 팝업 안에서만 돎 · 값 0 도 돌려줌', { skip: SKIP, timeout: 120000 }, async () => {
    const { ctx, page, errors } = await K.openKit(browser, 'laptop');
    try {
        await page.evaluate(() => { document.getElementById('opener').focus(); window.__r = LabKit.pick('물의 양', [
            { label: '없음', value: 0 }, { label: '10 mL', value: 10 }, { label: '20 mL', value: 20, detail: '예비 실험 값' }, { label: '30 mL', value: 30, disabled: true }], { value: 20, text: '하나만 바꿔요.' }); });
        await K.shown(page);
        assert.equal(await page.getAttribute('.kit-item.is-on', 'aria-current'), 'true');
        assert.match(await active(page), /^20 mL/, '지금 값에 초점');
        assert.equal(await page.textContent('.kit-item.is-on small'), '예비 실험 값');
        assert.equal(await page.isDisabled('.kit-item >> text=30 mL'), true);
        // Tab 을 여러 번 눌러도 초점은 팝업 안 (고를 수 있는 줄 3개)
        const seen = [];
        for (let i = 0; i < 7; i++) { await page.keyboard.press('Tab'); seen.push(await page.evaluate(() => document.querySelector('.kit-popup').contains(document.activeElement) ? document.activeElement.textContent.replace('예비 실험 값', '').trim() : '밖')); }
        assert.ok(!seen.includes('밖'), seen.join(' → '));
        assert.deepEqual(seen.slice(0, 4), ['없음', '10 mL', '20 mL', '없음'], seen.join(' → '));
        await page.keyboard.press('Shift+Tab');
        assert.match(await active(page), /^20 mL/, 'Shift+Tab 은 첫 줄에서 마지막 줄로');
        await page.click('.kit-item >> text=없음');
        assert.equal(await page.evaluate(() => window.__r), 0, '값 0 도 그대로');
        await K.gone(page);

        // 글만 준 항목, 코드에서 닫기
        await page.evaluate(() => { window.__p = LabKit.pick('기기', ['노트북', '태블릿', '폰']); });
        await K.shown(page);
        assert.deepEqual(await page.$$eval('.kit-item', bs => bs.map(b => b.textContent)), ['노트북', '태블릿', '폰']);
        assert.equal(await page.evaluate(() => { window.__p.close('코드로'); return window.__p; }), '코드로');
        await K.gone(page);
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});

test('입력: 처음 글 · Enter · 고칠 점 보이기 · 빈칸 · 그만두기', { skip: SKIP, timeout: 120000 }, async () => {
    const { ctx, page, errors } = await K.openKit(browser, 'laptop');
    try {
        await page.evaluate(() => { window.__r = LabKit.ask('팀 이름', { value: '번개', maxLength: 6, check: v => (v === '번개' ? '이미 있는 이름이에요' : '') }); });
        await K.shown(page);
        assert.equal(await page.evaluate(() => document.activeElement.className), 'kit-input', '입력칸에 초점');
        assert.equal(await page.inputValue('.kit-input'), '번개');
        assert.equal(await page.evaluate(() => { const i = document.querySelector('.kit-input'); return i.selectionEnd - i.selectionStart; }), 2, '처음 글이 골라져 있어 바로 덮어씀');
        await page.keyboard.press('Enter');
        assert.equal(await page.textContent('.kit-error'), '이미 있는 이름이에요');
        assert.deepEqual(await page.evaluate(() => [document.querySelector('.kit-input').getAttribute('aria-invalid'), document.querySelector('.kit-error').getAttribute('role'), LabKit.isOpen()]), ['true', 'alert', true]);
        await page.fill('.kit-input', '  별똥별123456  ');
        assert.equal(await page.textContent('.kit-error'), '', '고치기 시작하면 고칠 점이 사라짐');
        assert.equal((await page.inputValue('.kit-input')).length, 6, '글자 수 한도');
        await page.fill('.kit-input', ' 별똥별 ');
        await page.keyboard.press('Enter');
        assert.equal(await page.evaluate(() => window.__r), '별똥별', '앞뒤 빈칸은 뗌');
        await K.gone(page);

        await page.evaluate(() => { window.__r = LabKit.ask('우리 생각', { required: true, ok: '저장' }); });
        await K.shown(page);
        await page.click('.kit-btn.primary');
        assert.match(await page.textContent('.kit-error'), /빈칸/);
        await page.click('.kit-btn >> text=그만두기');
        assert.equal(await page.evaluate(() => window.__r), null);
        await K.gone(page);

        await page.evaluate(() => { window.__r = LabKit.ask('메모'); });
        await K.shown(page);
        await page.click('.kit-btn.primary');
        assert.equal(await page.evaluate(() => window.__r), '', '빈 글도 낼 수 있음 (required 가 아니면)');
        await K.gone(page);
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});

test('알림: 잠깐 보였다 사라짐 · 되돌리기 한 번만 · 되돌리기 알림은 하나만 · 누르면 닫힘 · 셋까지 · 코드에서 닫기', { skip: SKIP, timeout: 120000 }, async () => {
    const { ctx, page, errors } = await K.openKit(browser, 'laptop');
    try {
        await page.evaluate(() => { LabKit.notice('보냈어요', { ms: 250 }); });
        await page.waitForSelector('.kit-notice');
        assert.equal(await page.textContent('.kit-notice'), '보냈어요');
        assert.equal(await page.$('.kit-notice button'), null, '되돌릴 것이 없으면 단추 없음');
        await page.waitForFunction(() => !document.querySelector('.kit-notice'));

        // 되돌리기: 두 번 눌러도 한 번만
        await page.evaluate(() => { window.__u = 0; LabKit.notice('2회차를 지웠어요', { undo: () => { window.__u++; }, undoLabel: '되살리기', ms: 0 }); });
        await page.waitForSelector('.kit-notice button');
        assert.equal(await page.textContent('.kit-notice button'), '되살리기');
        await page.evaluate(() => { const b = document.querySelector('.kit-notice button'); b.click(); b.click(); });
        assert.equal(await page.evaluate(() => window.__u), 1);
        await page.waitForFunction(() => !document.querySelector('.kit-notice'));

        // 되돌리기가 있는 알림은 가장 새 것 하나만 (앞의 것은 닫힘 — 옛 되돌리기를 누르면 그 뒤에 한 일을 무시하고 옛 모습이 됨). 다른 알림은 그대로
        await page.evaluate(() => { window.__u = []; LabKit.notice('보냈어요', { ms: 0 }); ['하나', '둘', '셋'].forEach(t => LabKit.notice(t + '를 옮겼어요', { undo: () => { window.__u.push(t); }, ms: 0 })); });
        await page.waitForFunction(() => document.querySelectorAll('.kit-notice:not(.closing)').length === 2);
        assert.deepEqual(await page.$$eval('.kit-notice:not(.closing)', es => es.map(e => e.querySelector('span').textContent)), ['보냈어요', '셋를 옮겼어요']);
        await page.click('.kit-notice:not(.closing) button');
        assert.deepEqual(await page.evaluate(() => window.__u), ['셋']);
        // 알림(단추 밖)을 누르면 바로 닫힘 — 밑에 가려진 단추를 누르려고 기다리지 않게. 되돌리기는 불리지 않음
        await page.evaluate(() => { LabKit.notice('넷을 옮겼어요', { undo: () => { window.__u.push('넷'); }, ms: 0 }); });
        await page.waitForFunction(() => document.querySelectorAll('.kit-notice:not(.closing)').length === 2);
        await page.click('.kit-notice:not(.closing) >> text=넷을 옮겼어요');
        await page.waitForFunction(() => document.querySelectorAll('.kit-notice:not(.closing)').length === 1);
        await page.click('.kit-notice:not(.closing) >> text=보냈어요');
        await page.waitForFunction(() => !document.querySelector('.kit-notice'));
        assert.deepEqual(await page.evaluate(() => window.__u), ['셋'], '알림을 눌러 닫을 때 되돌리기는 불리지 않음');

        // 한 번에 셋까지: 넷째가 오면 가장 오래된 것이 닫힘
        await page.evaluate(() => { window.__h = ['하나', '둘', '셋', '넷'].map(t => LabKit.notice(t, { ms: 0, kind: t === '넷' ? 'warn' : '' })); });
        await page.waitForFunction(() => document.querySelectorAll('.kit-notice:not(.closing)').length === 3);
        assert.deepEqual(await page.$$eval('.kit-notice:not(.closing)', es => es.map(e => e.textContent)), ['둘', '셋', '넷']);
        assert.ok(await page.$('.kit-notice.warn'));
        await page.evaluate(() => window.__h.forEach(h => h.close()));
        await page.waitForFunction(() => !document.querySelector('.kit-notice'));

        // 팝업이 떠 있어도 알림은 그 위에 보임
        await page.evaluate(() => { window.__r = LabKit.confirm('보낼까요?'); LabKit.notice('저장했어요', { ms: 0 }); });
        await K.shown(page);
        assert.ok(await page.evaluate(() => Number(getComputedStyle(document.querySelector('.kit-notices')).zIndex) > Number(getComputedStyle(document.querySelector('.kit-layer')).zIndex)));
        await page.evaluate(() => LabKit.closeAll());
        assert.equal(await page.evaluate(() => window.__r), false);
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});

for (const dev of ['phone', 'tablet']) {   // 넓은 화면(노트북 · 전자칠판)의 가운데 창에는 손잡이가 없음 — 모양 시험에서 봄
    test('끌어 내려 닫기 (' + K.DEVICES[dev].name + '): 많이 내리면 닫히고 조금 내리면 제자리', { skip: SKIP, timeout: 120000 }, async () => {
        const { ctx, page, errors } = await K.openKit(browser, dev);
        try {
            // 손잡이에 손가락(마우스)을 대고 dy 만큼 내렸다 뗌
            const drag = (dy, wait) => page.evaluate(async ([dy, wait]) => {
                const h = document.querySelector('.kit-handle'), r = h.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
                const ev = (type, yy) => h.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: 'touch', isPrimary: true, button: 0, clientX: x, clientY: yy }));
                ev('pointerdown', y);
                for (let i = 1; i <= 5; i++) ev('pointermove', y + dy * i / 5);
                const moved = document.querySelector('.kit-popup').style.transform;
                await new Promise(done => setTimeout(done, wait));
                ev('pointerup', y + dy);
                return moved;
            }, [dy, wait]);
            await page.evaluate(() => { window.__r = LabKit.pick('더 보기', ['하나', '둘', '셋']); });
            await K.shown(page); await K.frames(page);
            assert.ok(await page.$('.kit-handle.can-drag'));
            assert.equal(await drag(20, 300), 'translateY(20px)', '끄는 동안 손가락을 따라 내려옴');
            await K.frames(page);
            assert.deepEqual(await page.evaluate(() => [LabKit.isOpen(), document.querySelector('.kit-popup').style.transform]), [true, ''], '조금 내리면 제자리');
            await drag(-60, 50);
            assert.equal(await page.evaluate(() => LabKit.isOpen()), true, '위로는 끌리지 않음');
            await drag(200, 300);
            assert.equal(await page.evaluate(() => window.__r), null, '많이 내리면 닫힘');
            await K.gone(page);
            assert.deepEqual(errors, []);
        } finally { await ctx.close(); }
    });
}

test('글은 글 그대로 보임 (HTML 로 읽지 않음) · 팝업이 겹치면 맨 위만 닫힘', { skip: SKIP, timeout: 120000 }, async () => {
    const { ctx, page, errors } = await K.openKit(browser, 'laptop');
    try {
        const bad = '<img src=x onerror="window.__x=1"><b>굵게</b>';
        await page.evaluate(t => { window.__r = LabKit.pick(t, [{ label: t, detail: t, value: 1 }], { text: t }); LabKit.notice(t, { ms: 0, undo() { }, undoLabel: t }); }, bad);
        await K.shown(page); await K.frames(page);
        assert.equal(await page.evaluate(() => document.querySelectorAll('.kit-layer img, .kit-layer b, .kit-notices img, .kit-notices b').length), 0);
        assert.equal(await page.textContent('.kit-title'), bad);
        assert.equal(await page.textContent('.kit-notice span'), bad);
        assert.equal(await page.evaluate(() => window.__x), undefined);
        await page.evaluate(() => LabKit.closeAll());
        await K.gone(page);

        // 팝업 위에 팝업: Esc 는 맨 위 것만
        await page.evaluate(() => { window.__a = LabKit.pick('아래 팝업', ['가', '나']); window.__b = LabKit.confirm('위 팝업'); });
        await page.waitForFunction(() => document.querySelectorAll('.kit-layer').length === 2);
        await page.keyboard.press('Escape');
        assert.equal(await page.evaluate(() => window.__b), false);
        await page.waitForFunction(() => document.querySelectorAll('.kit-layer').length === 1);
        assert.deepEqual(await page.evaluate(() => [LabKit.isOpen(), document.documentElement.classList.contains('kit-open'), document.querySelector('.kit-title').textContent]), [true, true, '아래 팝업']);
        await page.keyboard.press('Escape');
        assert.equal(await page.evaluate(() => window.__a), null);
        await K.gone(page);
        assert.equal(await page.evaluate(() => document.documentElement.classList.contains('kit-open')), false);
        assert.deepEqual(errors.filter(e => !/onerror/.test(e)), []);
    } finally { await ctx.close(); }
});

test('움직임 줄이기 설정이면 닫자마자 사라짐', { skip: SKIP, timeout: 60000 }, async () => {
    const { ctx, page, errors } = await K.openKit(browser, 'laptop', { reducedMotion: true });
    try {
        const left = await page.evaluate(() => { LabKit.confirm('보낼까요?').close(true); const n = LabKit.notice('저장했어요'); n.close(); return document.querySelectorAll('.kit-layer, .kit-notice').length; });
        assert.equal(left, 0);
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});

// 화면 가득 팝업 (2026-12-23, 자유 낙하 카메라): 화면을 다 덮고, 손잡이 대신 제목 줄 오른쪽에 '✕ 닫기'
for (const dev of ['phone', 'tablet', 'laptop']) {
    test('화면 가득 팝업 (' + K.DEVICES[dev].name + "): 화면을 다 덮음 · 내용이 남는 높이를 다 씀 · '✕ 닫기' · Esc · 코드에서 닫기", { skip: SKIP, timeout: 60000 }, async () => {
        const { ctx, page, errors } = await K.openKit(browser, dev);
        try {
            const openFull = o => page.evaluate(o => {
                const body = document.createElement('div'); body.id = 'full-body'; body.style.cssText = 'display:flex;flex-direction:column';
                const fill = document.createElement('div'); fill.id = 'full-fill'; fill.style.cssText = 'flex:1 1 auto;min-height:0;background:#000';
                body.appendChild(fill);
                window.__full = LabKit.popup(Object.assign({ title: '📷 찍기', body, full: true }, o || {}));
                window.__fullValue = 'open'; window.__full.then(v => { window.__fullValue = v; });
            }, o);
            await openFull(); await K.shown(page);
            const m = await page.evaluate(() => {
                const d = document.documentElement, r = e => { const b = document.querySelector(e).getBoundingClientRect(); return { l: b.left, t: b.top, w: b.width, h: b.height, b: b.bottom, r: b.right }; };
                return { vw: d.clientWidth, vh: innerHeight, box: r('.kit-popup'), title: r('.kit-title'), x: r('.kit-x'), fill: r('#full-fill'), hOver: d.scrollWidth - d.clientWidth,
                    handle: getComputedStyle(document.querySelector('.kit-handle')).display, locked: d.classList.contains('kit-open'),
                    named: !!document.getElementById(document.querySelector('.kit-popup').getAttribute('aria-labelledby')), focusIn: document.querySelector('.kit-popup').contains(document.activeElement),
                    focusOnX: document.activeElement === document.querySelector('.kit-x') };
            });
            assert.ok(Math.abs(m.box.l) < 1 && Math.abs(m.box.t) < 1 && Math.abs(m.box.w - m.vw) < 1 && Math.abs(m.box.h - m.vh) < 1, '화면을 다 덮음: ' + JSON.stringify(m.box));
            assert.equal(m.handle, 'none', '손잡이 없음 (끌어 내릴 바깥이 없음)');
            assert.ok(m.x.h >= 44 && m.x.r <= m.vw && m.x.t >= 0 && m.title.r <= m.x.l, "'✕ 닫기' 는 제목 줄 오른쪽에, 44px 이상");
            assert.ok(m.fill.h > m.vh - 120 && m.fill.b <= m.vh, '내용이 남는 높이를 다 씀: ' + JSON.stringify(m.fill));
            assert.equal(m.hOver, 0); assert.equal(m.locked, true); assert.equal(m.named, true); assert.equal(m.focusIn, true);
            assert.equal(m.focusOnX, false, '열자마자 닫기 단추에 초점을 두지 않음 (Enter 한 번에 닫히지 않게)');
            if (SHOTS) await shot(page, dev, 'full');

            await page.click('.kit-x'); await K.gone(page);
            assert.equal(await page.evaluate(() => window.__fullValue), null, "'✕ 닫기' → null");
            await openFull(); await K.shown(page);
            await page.keyboard.press('Escape'); await K.gone(page);
            assert.equal(await page.evaluate(() => window.__fullValue), null, 'Esc → null');
            await openFull(); await K.shown(page);
            await page.evaluate(() => window.__full.close('done', true));
            assert.equal(await page.evaluate(() => document.querySelectorAll('.kit-layer').length), 0, '코드에서 바로 닫기');
            assert.equal(await page.evaluate(() => window.__fullValue), 'done');
            // dismiss: false 면 닫기 단추가 없음 (코드로만 닫힘)
            await openFull({ dismiss: false }); await K.shown(page);
            assert.equal(await page.locator('.kit-x').count(), 0);
            await page.keyboard.press('Escape'); await K.frames(page);
            assert.equal(await page.evaluate(() => window.__fullValue), 'open');
            await page.evaluate(() => window.__full.close(null, true));
            // head: 제목 줄에 단추 하나를 더 놓음 (2026-12-23 자유 낙하 점 찍기의 ⚙️ 설정). 제목과 '✕ 닫기' 사이, 44px 이상, 눌러도 팝업은 그대로
            await page.evaluate(() => {
                const b = document.createElement('button'); b.type = 'button'; b.id = 'full-head'; b.textContent = '⚙️ 설정';
                b.addEventListener('click', () => { window.__headClicks = (window.__headClicks || 0) + 1; });
                const body = document.createElement('div'); body.textContent = '내용';
                window.__full = LabKit.popup({ title: '✏️ 점 찍기', body, head: b, full: true });
            });
            await K.shown(page);
            const h = await page.evaluate(() => {
                const r = s => document.querySelector(s).getBoundingClientRect(), t = r('.kit-title'), b = r('#full-head'), x = r('.kit-x');
                return { seat: document.getElementById('full-head').parentNode.className, tr: t.right, bl: b.left, br: b.right, bh: b.height, xl: x.left, xr: x.right, sameRow: Math.abs((b.top + b.bottom) - (x.top + x.bottom)) < 2, vw: document.documentElement.clientWidth };
            });
            assert.equal(h.seat, 'kit-top', 'head 단추는 제목 줄 안에');
            assert.ok(h.tr <= h.bl + 1 && h.br <= h.xl + 1 && h.xr <= h.vw && h.bh >= 44 && h.sameRow, "head 단추는 제목과 '✕ 닫기' 사이, 44px 이상: " + JSON.stringify(h));
            await page.click('#full-head');
            assert.equal(await page.evaluate(() => window.__headClicks), 1);
            assert.equal(await page.evaluate(() => document.querySelectorAll('.kit-layer').length), 1, 'head 단추를 눌러도 팝업은 그대로');
            await page.evaluate(() => window.__full.close(null, true));
            assert.equal(await page.evaluate(() => document.documentElement.classList.contains('kit-open')), false);
            assert.deepEqual(errors, []);
        } finally { await ctx.close(); }
    });
}

test('팝업이 떠 있는 동안 알림은 화면 위쪽: 팝업의 줄 · 단추를 가리지 않고, 팝업이 닫히면 다시 아래로', { skip: SKIP, timeout: 60000 }, async () => {
    for (const dev of ['phone', 'laptop']) {
        const { ctx, page, errors } = await K.openKit(browser, dev);
        try {
            // 되돌리기 알림이 떠 있는 채로 고르기 팝업을 엶 (카드를 옮기고 곧바로 다음 카드를 누른 때)
            await page.evaluate(() => {
                window.__undone = 0;
                LabKit.notice('물의 온도 카드를 옮겼어요', { undo: () => { window.__undone++; } }); LabKit.notice('보냈어요', { ms: 0 }); LabKit.notice('인터넷이 끊겼어요', { kind: 'warn', ms: 0 });
            });
            await page.waitForFunction(() => document.querySelectorAll('.kit-notice').length === 3);
            const where = () => page.evaluate(() => {
                const ns = Array.from(document.querySelectorAll('.kit-notice')).map(n => n.getBoundingClientRect()), p = document.querySelector('.kit-layer:not(.closing) .kit-popup');
                return { top: Math.min(...ns.map(r => r.top)), bottom: Math.max(...ns.map(r => r.bottom)), left: Math.min(...ns.map(r => r.left)), right: Math.max(...ns.map(r => r.right)), vh: innerHeight, vw: document.documentElement.clientWidth, popTop: p ? p.getBoundingClientRect().top : null };
            });
            const n0 = await where();
            assert.ok(n0.bottom > n0.vh - 40 && n0.bottom <= n0.vh, dev + ' 팝업이 없으면 아래: ' + JSON.stringify(n0));
            page.evaluate(() => LabKit.pick('어디로 옮길까요?', ['변인 카드 모음', '바꿀 것', '같게 둘 것', '위로 한 칸', '아래로 한 칸'])).catch(() => { });
            await K.shown(page);
            const n1 = await where();
            assert.ok(n1.top >= 8 && n1.top < 40, dev + ' 팝업이 뜨면 위쪽: ' + JSON.stringify(n1));
            assert.ok(n1.bottom <= n1.popTop, dev + ' 알림 셋이 팝업과 겹치지 않음: ' + JSON.stringify(n1));
            assert.ok(n1.left >= 0 && n1.right <= n1.vw, JSON.stringify(n1));
            // 팝업의 맨 아래 줄을 바로 누를 수 있음 (가리는 것이 없음)
            const hit = await page.evaluate(() => { const b = Array.from(document.querySelectorAll('.kit-item')).pop(), r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); });
            assert.equal(hit, true, dev + ' 맨 아래 줄 위에 다른 것이 없음');
            if (dev === 'phone') await shot(page, 'phone', '7-팝업-위의-알림');
            // 위로 올라간 알림의 되돌리기도 그대로 눌림
            await page.click('.kit-notice button');
            assert.equal(await page.evaluate(() => window.__undone), 1);
            await page.click('.kit-item >> text=같게 둘 것');
            await K.gone(page);
            const n2 = await where();
            assert.ok(n2.bottom > n2.vh - 40 && n2.bottom <= n2.vh, dev + ' 팝업이 닫히면 다시 아래: ' + JSON.stringify(n2));
            assert.deepEqual(errors, []);
        } finally { await ctx.close(); }
    }
});

test('크게 보기(Alt+B, 화면 1.35배)에서도 화면을 덮고 제자리에: 전자칠판은 가운데, 태블릿은 아래', { skip: SKIP, timeout: 60000 }, async () => {
    for (const dev of ['board', 'tablet']) {
        const { ctx, page, errors } = await K.openKit(browser, dev);
        try {
            await page.evaluate(() => { document.documentElement.classList.add('big-view'); window.__r = LabKit.confirm('3회차를 지울까요?', { ok: '지우기', danger: true }); LabKit.notice('저장했어요', { ms: 0 }); });
            await K.shown(page);
            const m = await measure(page);
            assert.ok(Math.abs(m.layer[2] - m.vw) <= 2 && Math.abs(m.layer[3] - m.vh) <= 2 && m.layer[0] === 0 && m.layer[1] === 0, dev + ' 바탕이 화면 전체: ' + m.layer + ' / ' + m.vw + '×' + m.vh);
            if (WIDE[dev]) assert.ok(Math.abs((m.top + m.bottom) / 2 - m.vh / 2) <= 2 && !m.handle, dev + ' 화면 가운데: ' + [m.top, m.bottom, m.vh]);
            else assert.ok(Math.abs(m.bottom - m.vh) <= 2 && m.handle, dev + ' 아래에 붙음: ' + m.bottom + ' / ' + m.vh);
            assert.ok(m.w > 700 && m.w <= 560 * 1.35 + 1, dev + ' 팝업도 1.35배로 커짐: ' + m.w);
            assert.ok(m.minBtn >= 48 * 1.35 - 1 && m.hOver === 0 && m.inside, JSON.stringify(m));
            const n = await page.evaluate(() => { const r = document.querySelector('.kit-notice').getBoundingClientRect(); return { l: r.left, r: r.right, b: r.bottom, vw: document.documentElement.clientWidth, vh: innerHeight }; });
            assert.ok(n.l >= 0 && n.r <= n.vw && n.b <= n.vh && Math.abs((n.l + n.r) / 2 - n.vw / 2) <= 2, JSON.stringify(n));
            if (dev === 'board') await shot(page, 'board', '6-크게-보기');
            await page.evaluate(() => LabKit.closeAll());
            assert.deepEqual(errors, []);
        } finally { await ctx.close(); }
    }
});

// 뒤로 가기(안드로이드 뒤로 단추 · 옆으로 쓸기): 팝업이 떠 있으면 페이지를 떠나지 않고 맨 위 팝업만 닫는다 (2026-12-15 MCP 확인에서 찾음)
test('뒤로 가기: 팝업만 닫히고 페이지는 그대로 · 겹친 팝업은 하나씩 · 단추로 닫으면 방문 기록이 남지 않음 · 끌 수 있음', { skip: SKIP, timeout: 120000 }, async () => {
    const { ctx, page, errors } = await K.openKit(browser, 'tablet');
    try {
        const url = page.url();
        const back = () => page.evaluate(() => { history.back(); });
        const state = () => page.evaluate(() => [LabKit.isOpen(), document.querySelectorAll('.kit-layer:not(.closing)').length, !!(history.state && history.state.kitPopup)]);
        const settled = want => page.waitForFunction(w => !!(history.state && history.state.kitPopup) === w, want);
        await page.evaluate(() => { window.__mark = '그대로'; });   // 페이지를 떠났다 오면 사라지는 표시

        // ① 뒤로 가기 → 팝업만 닫힘
        await page.evaluate(() => { window.__r = LabKit.pick('더 보기', ['하나', '둘']); });
        await K.shown(page);
        assert.deepEqual(await state(), [true, 1, true], '팝업이 뜨면 방문 기록에 막이 한 칸');
        await back(); await K.gone(page);
        assert.equal(await page.evaluate(() => window.__r), null, '고르지 않고 닫힌 것으로');
        assert.deepEqual([page.url(), await page.evaluate(() => window.__mark)], [url, '그대로'], '페이지를 떠나지 않음');
        assert.deepEqual(await state(), [false, 0, false]);

        // ② 단추 · Esc 로 닫으면 막이 칸을 되물림 (뒤로 가기를 한 번 더 눌러야 하는 일이 없게)
        const len = await page.evaluate(() => history.length);
        await page.evaluate(() => { window.__r = LabKit.confirm('보낼까요?'); });
        await K.shown(page);
        await page.click('.kit-btn.primary'); await K.gone(page);
        await settled(false);
        assert.equal(await page.evaluate(() => window.__r), true);
        await page.evaluate(() => { window.__r = LabKit.info('알려 드려요'); });
        await K.shown(page);
        await page.keyboard.press('Escape'); await K.gone(page);
        await settled(false);
        assert.equal(await page.evaluate(() => history.length), len, '팝업을 여러 번 여닫아도 방문 기록이 늘지 않음 (막이 한 칸 자리만 씀)');

        // ③ 겹친 팝업: 뒤로 가기 한 번에 맨 위 것만
        await page.evaluate(() => { window.__a = LabKit.pick('아래 팝업', ['가', '나']); window.__b = LabKit.confirm('위 팝업'); });
        await page.waitForFunction(() => document.querySelectorAll('.kit-layer').length === 2);
        await back();
        await page.waitForFunction(() => document.querySelectorAll('.kit-layer:not(.closing)').length === 1);
        assert.equal(await page.evaluate(() => window.__b), false);
        await settled(true);
        assert.deepEqual(await state(), [true, 1, true], '아래 팝업이 남아 있으면 다시 막음');
        await back(); await K.gone(page);
        assert.deepEqual([await page.evaluate(() => window.__a), page.url(), await page.evaluate(() => window.__mark)], [null, url, '그대로']);

        // ④ 닫자마자 다른 팝업을 띄워도(더 보기 → 확인) 뒤로 가기가 새 팝업을 닫음
        await page.evaluate(() => { window.__r = 'x'; LabKit.pick('더 보기', ['모두 지우기']).then(() => { window.__r = LabKit.confirm('모두 지울까요?', { danger: true }); }); });
        await K.shown(page);
        await page.click('.kit-item');
        await page.waitForFunction(() => { const t = document.querySelector('.kit-layer:not(.closing) .kit-title'); return t && t.textContent === '모두 지울까요?'; });
        await settled(true);
        await back(); await K.gone(page);
        assert.deepEqual([await page.evaluate(() => window.__r), page.url(), await page.evaluate(() => window.__mark)], [false, url, '그대로']);
        await settled(false);

        // ⑤ 단추로만 닫는 팝업(dismiss: false)은 뒤로 가기로 닫히지 않음
        await page.evaluate(() => { window.__r = LabKit.confirm('꼭 골라요', { dismiss: false }); });
        await K.shown(page);
        await back();
        await settled(false);
        assert.deepEqual([(await state())[0], page.url()], [true, url], '팝업은 그대로, 페이지도 그대로');
        await page.click('.kit-btn.primary'); await K.gone(page);

        // ⑥ 새로 고친 뒤 남은 막이 칸은 되물림
        await page.evaluate(() => { LabKit.pick('더 보기', ['하나']); });
        await K.shown(page); await settled(true);
        await page.reload();
        await page.waitForFunction(() => !!(window.LabKit && document.body));
        await settled(false);
        assert.deepEqual([await page.evaluate(() => LabKit.isOpen()), page.url()], [false, url]);

        // ⑦ 끄기: LabKit.backCloses = false 면 방문 기록을 건드리지 않음
        const len2 = await page.evaluate(() => { LabKit.backCloses = false; return history.length; });
        await page.evaluate(() => { window.__r = LabKit.pick('더 보기', ['하나']); });
        await K.shown(page);
        assert.deepEqual([await page.evaluate(() => history.length), (await state())[2]], [len2, false]);
        await page.keyboard.press('Escape'); await K.gone(page);
        assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
});
