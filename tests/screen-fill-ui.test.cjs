// 화면 채움 (2026-12-24 선생님 '고등학교 버전도 화면에 정보가 최소 70퍼센트 있도록') — Playwright, 저장소 파일만(개발자 모드 예시 수업)
// 재는 법 · 약속은 tools/screen-fill.cjs 맨 위와 docs/ui-rules.md '화면 채움'
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const SF = require('../tools/screen-fill.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const SKIP = { skip: !chromium && 'playwright 없음', timeout: 600000 };

test('고등 발포 비타민 로켓: 전자칠판 기본 화면(⇔ 나란히 · 1920×1080)의 모든 화면이 70 % 넘게 차 있고 넘치지 않음', SKIP, async () => {
    const browser = await chromium.launch();
    try {
        const rows = await SF.measure(browser, 'vrocket', { lays: ['side'] }), s = SF.summary(rows, 70);
        assert.ok(rows.length >= 40, '화면 ' + rows.length + '개');
        assert.deepEqual(s.low, [], '70 % 아래 화면');
        assert.deepEqual(s.over, [], '넘친 화면');
        assert.ok(rows.every(r => r.minText == null || r.minText >= 18), '그림 속 글자가 18px 보다 작은 화면: ' + rows.filter(r => r.minText != null && r.minText < 18).map(r => r.stage + r.i + ' ' + r.minText).join(', '));
    } finally { await browser.close(); }
});

test('화면 채움(grow)을 쓰는 수업은 어느 화면 배치에서도 넘치지 않고, 평균 70 % 넘게 차 있음', SKIP, async () => {
    const browser = await chromium.launch();
    try {
        const exps = SF.growLessons();
        assert.ok(exps.includes('vrocket') && exps.includes('training'), exps.join());
        for (const exp of exps) {
            const rows = await SF.measure(browser, exp, { lays: ['side', 'solo'] });
            for (const lay of ['side', 'solo']) {
                const s = SF.summary(rows.filter(r => r.lay === lay), 70);
                assert.deepEqual(s.over, [], exp + ' ' + lay + ' 넘친 화면');
                assert.deepEqual(s.cut, [], exp + ' ' + lay + ' 카드 글의 낱말 가운데가 끊긴 화면');
                // 약속(70 %)은 기준 화면 ⇔ 나란히. ⬜ 설명만은 칸이 넓어 값이 낮음 → 장을 다시 그린 두 수업은 70, 글만 키운 보고서 실험(2026-12-25)은 65 아래로 내려가지 않게
                const min = lay === 'side' || exp === 'vrocket' || exp === 'training' ? 70 : 65;
                assert.ok(s.fill >= min, exp + ' ' + lay + ' 평균 ' + s.fill + ' %');
            }
        }
        // 노트북 크기(1366×768)로 띄워도 넘치지 않고, 카드 글의 낱말이 끊기지 않음
        for (const exp of ['vrocket', 'training']) {
            const small = SF.summary(await SF.measure(browser, exp, { lays: ['side'], size: [1366, 768] }), 0);
            assert.deepEqual(small.over, [], exp + ' 1366×768 넘친 화면');
            assert.deepEqual(small.cut, [], exp + ' 1366×768 카드 글의 낱말 가운데가 끊긴 화면');
        }
    } finally { await browser.close(); }
});

test('키우는 규칙 · 겹침 재기: grow 가 없으면 그대로, 있으면 넘치지 않는 데까지 — 제목 · 카드 글의 줄 수와 카드 그림은 그대로', SKIP, async () => {
    const browser = await chromium.launch();
    try {
        const { ctx, page, errors } = await SF.open(browser, 'vrocket');
        await SF.layout(page, 'side');
        const draw = (slide) => SF.drawAndMeasure(page, { slide, rows: SF.ROWS });
        // 글 한 줄뿐인 장
        const plain = { kind: 'concept', title: '짧은 글', body: '<p>글 한 줄임.</p>' };
        const a = await draw(plain), b = await draw(Object.assign({ grow: 1.35 }, plain));
        assert.equal(a.scale, 1, 'grow 없는 장은 그대로');
        assert.ok(b.scale >= 1.3 && b.scale <= 1.35, 'grow 장은 커짐 ' + b.scale);
        assert.equal(b.over, false);
        assert.ok(b.fill > a.fill, '채움 ' + a.fill + ' → ' + b.fill);
        assert.ok(a.fill < 40, '거의 빈 장은 낮게 나옴(' + a.fill + ' %) — 늘 높게 나오는 자가 아님');
        // 카드 다섯 장: 글이 커져도 카드 글이 더 여러 줄로 끊기지 않고, 카드 속 그림 글자도 작아지지 않음
        const icon = '<svg viewBox="0 0 120 100"><rect x="10" y="10" width="100" height="80" fill="#e3f2fd" stroke="#1565c0" stroke-width="3"/><text x="60" y="62" font-size="24" text-anchor="middle">가</text></svg>';
        const cards = { kind: 'how', title: '카드 다섯 장이 한 줄에 놓이는 장', body: '<p>카드 아래 글 한 줄임.</p>',
            flow: ['초안', '프롬프트', 'AI 답', '검증 메모', '최종 보고서'].map((t, i) => ({ n: i + 1, img: icon, t })) };
        const c = await draw(cards), d = await draw(Object.assign({ grow: 1.35 }, cards));
        assert.equal(c.scale, 1);
        assert.ok(d.scale >= 1, String(d.scale));
        assert.equal(d.over, false);
        assert.deepEqual(d.labelLines, c.labelLines, '카드 글 줄 수');
        assert.deepEqual([c.cut, d.cut], [[], []], "칸보다 긴 낱말('프롬프트')은 가운데를 끊지 않고 카드 글을 줄임 (2026-12-28)");
        assert.equal(d.labelLines[1], 1, "'프롬프트' 는 한 줄");
        assert.equal(d.titleLines, c.titleLines, '제목 줄 수');
        assert.ok(d.minText >= c.minText - 0.5, '카드 그림 글자 ' + c.minText + ' → ' + d.minText);
        // 긴 제목: 제목은 처음 줄 수를 지키고 본문은 커짐
        const long = { kind: 'concept', title: '제목이 화면 너비에 거의 닿을 만큼 긴 장은 제목을 덜 키움 가나다라', body: '<p>글 한 줄임.</p>' };
        const e = await draw(long), f = await draw(Object.assign({ grow: 1.35 }, long));
        assert.equal(f.titleLines, e.titleLines, '제목 줄 수');
        assert.ok(f.scale > 1.1, '본문은 커짐 ' + f.scale);
        assert.equal(f.over, false);
        // 겹침 재기(자가 맞는지): 본문에 상자를 하나 넣어 장 표시 점 위에 올리면 '점', '선생님용' 글자 위에 올리면 '선생님용', 3px 만 걸치면 세지 않음
        const h0 = await draw(Object.assign({ note: '선생님용 메모' }, plain));
        assert.deepEqual(h0.hit, [], '짧은 장은 겹침 없음');
        const probe = (sel, inset) => page.evaluate(([sel, inset]) => {
            const el = document.querySelector('#pSlides .ls-slide'), main = el.querySelector('.ls-main'), t = el.querySelector(sel);
            const rect = () => { if (t.tagName !== 'SUMMARY') return t.getBoundingClientRect(); const rg = document.createRange(); rg.selectNodeContents(t); return rg.getBoundingClientRect(); };
            let b = main.querySelector('.__probe');
            if (!b) { b = document.createElement('div'); b.className = '__probe'; main.appendChild(b); }
            // 상자의 아래 끝이 표적의 위 끝에서 inset px 내려온 자리. 놓은 뒤 실제 자리를 재서 한 번 바로잡음
            const r = rect(), want = { left: r.left - 5, top: r.top - 40 + inset };
            b.style.cssText = 'position:fixed;box-sizing:border-box;width:' + (r.width + 10) + 'px;height:40px;border:2px solid red;left:' + want.left + 'px;top:' + want.top + 'px';
            const got = b.getBoundingClientRect();
            b.style.left = (want.left + (want.left - got.left)) + 'px'; b.style.top = (want.top + (want.top - got.top)) + 'px';
            return window.__footHit(el);
        }, [sel, inset]);
        assert.deepEqual(await probe('.ls-foot .ls-dots', 10), ['점'], '점 위에 10px 겹친 상자');
        assert.deepEqual(await probe('.ls-foot .ls-dots', 3), [], '3px 만 걸친 것은 세지 않음');
        assert.deepEqual(await probe('.ls-foot summary', 10), ['선생님용'], "'선생님용' 글자 위에 10px 겹친 상자");
        // 보기 네 개 + 설명 세 줄인 물음 장(키우지 않으면 맨 아래 안내 줄이 점까지 내려오는 장): grow 를 적으면 본문이 제 칸에 들어갈 때까지 줄어 넘침 · 겹침이 없음
        const tall = { kind: 'ask', title: '보기가 네 개인 물음', key: 'my-test-tall', mode: 'phone', img: icon,
            body: '<p>설명 글 첫째 줄임.</p><p>설명 글 둘째 줄임.</p><p>설명 글 셋째 줄임.</p>',
            ask: '어느 것일까?', resp: { type: 'pick', choices: ['하나', '둘', '셋', '넷'], answer: 0 } };
        const g = await draw(Object.assign({ grow: 1.35 }, tall));
        assert.equal(g.over, false, 'grow 장은 넘치지 않음(' + g.scale + '배)');
        assert.deepEqual(g.hit, []);
        assert.deepEqual(errors, []);
        await ctx.close();
    } finally { await browser.close(); }
});
