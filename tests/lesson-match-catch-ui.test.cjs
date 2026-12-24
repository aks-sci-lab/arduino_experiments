// 화면 맞춤 점검이 '어긋난 화면'을 정말 잡아내는지 (점검을 점검하는 시험)
//
// 2026-12-23 선생님 '여전히 안맞아': 그동안의 점검은 눈에 보이는 화면이 달라도 '모두 일치'라고 했다 (단계 이름만 견줌 · 칸이 문서에 '있는지'만 봄 · 옆 학생 화면은 안 봄).
// 그래서 여기서는 교사 연수 수업을 실제로 넘기다가 화면 하나를 일부러 어긋나게 만들고, 🔍 수업 흐름 점검(js/lesson-flow.js)이 그 규칙으로 잡는지 본다.
// 어긋남을 되돌리면 다시 통과해야 한다 (걸림이 그 어긋남 때문이라는 뜻). 점검 규칙을 고칠 때 이 시험이 실패하면 점검이 눈을 감은 것이다.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const LM = require('../tools/lesson-match.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }

test('화면 맞춤 점검: 일부러 어긋나게 만든 화면(안 보이는 답 칸 · 다른 물음 · 다른 단계 · 옆 학생 화면 · 비우지 않은 화면)을 모두 잡고, 되돌리면 통과', { skip: !chromium && 'playwright 없음', timeout: 240000 }, async () => {
    const browser = await chromium.launch();
    try {
        const { page, errors } = await LM.open(browser, 'training', { cap: 700 });   // 걸린 화면을 0.7초만 기다림 (여기서는 일부러 만든 걸림이라 기다릴 까닭이 없음)
        const bad = () => page.evaluate(() => LessonFlow.checkNow().then(r => (r || []).filter(c => !c.ok).map(c => c.id + ': ' + c.text)));
        const ids = list => list.map(x => x.split(':')[0]).sort().join(',');
        const here = () => page.evaluate(() => { const s = LessonFlow.state, l = s.log[s.log.length - 1]; return { k: l.k, mode: l.mode, resp: l.resp, reveal: l.reveal, blank: l.lookBlank, side: !!(l.side && l.side.ready), sideCard: !!(l.side && l.side.resp && l.side.resp.shown) }; });
        const next = async () => { await page.evaluate(() => LessonFlow.stepOne(1)); await page.waitForFunction(() => !LessonFlow.state.busy, null, { timeout: 30000 }); return here(); };
        // 틀(학생 노트북 · 폰 · 전자칠판 · 옆 학생 화면) 안에서 한 가지를 바꿈
        const inFrame = (which, fn, arg) => page.evaluate(([which, src, arg]) => {
            const board = document.getElementById('lfBoard').contentWindow;
            const w = which === 'side' ? board.document.getElementById('presentFrame').contentWindow : which === 'board' ? board : document.getElementById(which === 'laptop' ? 'lfLaptop' : 'lfPhone').contentWindow;
            return new Function('w', 'd', 'arg', 'return (' + src + ')(w, d, arg)')(w, w.document, arg);
        }, [which, fn.toString(), arg]);
        // 어긋나게 만들기 → 그 규칙에 그 글로 걸림 → 되돌리기 → 처음과 같음
        const caught = async (name, base, breakIt, rule, textRe, fixIt) => {
            await breakIt();
            const now = await bad(), hit = now.filter(x => x.startsWith(rule + ':'));
            assert.ok(hit.length === 1 && textRe.test(hit[0]), name + ' → ‘' + rule + '’ 규칙이 잡아야 함. 지금 걸린 것: ' + (now.join(' / ') || '없음'));
            await fixIt();
            assert.equal(ids(await bad()), ids(base), name + ': 되돌리면 처음과 같아야 함');
        };

        // ---- 1장: 👀 앞 화면을 보는 장 ----
        let at = await here();
        assert.equal(at.mode, 'look', '연수 첫 장은 앞 화면을 보는 장');
        assert.ok(at.side, '전자칠판을 ⇔ 나란히로 열어 옆 학생 화면도 읽음');
        const base1 = await bad();
        // 전자칠판에 보이는 장이 학생에게 알린 장과 다름 (전자칠판만 넘어가고 학생에게는 안 알려진 때)
        await caught('전자칠판에 다른 장이 보임', base1,
            () => inFrame('board', (w, d) => { const t = d.querySelector('#pSlides .ls-title'); t.dataset.was = t.innerHTML; t.textContent = '전혀 다른 장'; }),
            'same', /전자칠판에는 ‘전혀 다른 장’ 장이 보이는데/,
            () => inFrame('board', (w, d) => { const t = d.querySelector('#pSlides .ls-title'); t.innerHTML = t.dataset.was; }));
        // 앞을 볼 때 화면을 비우는 사이트(기록의 site.lookBlank)에서: 폰만 비우지 않음 · 옆 학생 화면만 비우지 않음
        assert.equal(at.blank, !!(LM.readKnown().site || {}).lookBlank, '앞을 볼 때 화면을 비우는 사이트인지가 기록과 같음');
        if (at.blank) {
            for (const dev of ['phone', 'side']) {
                await caught(dev + ' 화면을 비우지 않음', base1,
                    () => inFrame(dev, (w, d) => d.documentElement.classList.remove('cs-blank')),
                    'look', dev === 'phone' ? /폰 화면에 다른 글이 보여요/ : /옆 학생 화면에 다른 글이 보여요/,
                    () => inFrame(dev, (w, d) => d.documentElement.classList.add('cs-blank')));
            }
        }

        // ---- 2장: 📱 응답 물음 (2026-12-23 올려 주신 장면) ----
        at = await next();
        assert.ok(at.resp && at.mode === 'phone' && !at.reveal, '연수 2장은 응답 물음');
        const base2 = await bad();
        if (at.sideCard) assert.deepEqual(base2, [], '옆 학생 화면에도 답 칸이 있는 사이트: 걸린 것 없음');
        // 옆 학생 화면에 답 칸이 없는 사이트(고치기 전)는 그것 하나가 걸려 있어야 함 — 올려 주신 사진 그대로
        else assert.ok(base2.length === 1 && /^side: .*학생 노트북에는 답 칸이 있는데 옆 학생 화면에는 없어요/.test(base2[0]), '옆 학생 화면에 답 칸이 없으면 걸려야 함: ' + base2.join(' / '));
        // 답 칸이 문서에는 있지만 눈에 안 보임 (예전 점검은 '있다'고 했음)
        await caught('노트북 답 칸이 가려져 안 보임', base2,
            () => inFrame('laptop', (w, d) => { d.querySelector('.cs-resp').style.visibility = 'hidden'; }),
            'resp', /노트북 화면에 답 칸이 안 보여요/,
            () => inFrame('laptop', (w, d) => { d.querySelector('.cs-resp').style.visibility = ''; }));
        // 앞 물음이 남은 답 칸 (물음 글이 전자칠판과 다름)
        await caught('폰 답 칸의 물음이 다름', base2,
            () => inFrame('phone', (w, d) => { const q = d.querySelector('.cs-resp-q'); q.dataset.was = q.textContent; q.textContent = '📱 지난 시간에 무엇을 했습니까?'; }),
            'resp', /폰 답 칸의 물음\(‘지난 시간에 무엇을 했습니까\?’\)이 전자칠판 물음과 달라요/,
            () => inFrame('phone', (w, d) => { const q = d.querySelector('.cs-resp-q'); q.textContent = q.dataset.was; }));
        // 고를 답이 전자칠판과 다름
        await caught('폰 답 칸의 고를 답이 다름', base2,
            () => inFrame('phone', (w, d) => { const b = d.querySelector('.cs-resp-choices button'); b.dataset.was = b.innerHTML; b.textContent = 'A 다른 답'; }),
            'resp', /폰 답 칸의 고를 답이 전자칠판과 달라요/,
            () => inFrame('phone', (w, d) => { const b = d.querySelector('.cs-resp-choices button'); b.innerHTML = b.dataset.was; }));
        // 옆 학생 화면의 맨 위 안내가 진짜 학생 화면과 다름
        await caught('옆 학생 화면의 안내가 다름', base2,
            () => inFrame('side', (w, d) => d.querySelector('.cs-look-band').classList.remove('phone')),
            'side', /맨 위 안내가 달라요 \(옆 학생 화면 👀 앞 화면 · 노트북 ✍️ 내 화면\)/,
            () => inFrame('side', (w, d) => d.querySelector('.cs-look-band').classList.add('phone')));
        // 옆 학생 화면에서만 답 칸이 사라짐 (답 칸이 있는 사이트에서)
        if (at.sideCard) await caught('옆 학생 화면의 답 칸이 사라짐', base2,
            () => inFrame('side', (w, d) => { d.querySelector('.cs-resp').style.display = 'none'; }),
            'side', /학생 노트북에는 답 칸이 있는데 옆 학생 화면에는 없어요/,
            () => inFrame('side', (w, d) => { d.querySelector('.cs-resp').style.display = ''; }));

        // ---- ✍️ 내 화면에서 하는 장 (응답 물음이 아닌 첫 장) ----
        for (let i = 0; i < 12 && !(at.mode === 'phone' && !at.resp); i++) at = await next();
        assert.ok(at.mode === 'phone' && !at.resp, '내 화면에서 하는 장까지 넘김');
        const base3 = await bad();
        // 노트북만 다른 단계에 있음
        const tabs = (w, d, go) => { const b = Array.from(d.querySelectorAll('nav.steps button[data-step]')), cur = b.find(x => x.getAttribute('aria-selected') === 'true'); if (go) { b.find(x => x.dataset.step === go).click(); return ''; } const o = b.find(x => x !== cur && !x.disabled && !x.classList.contains('cs-locked')); o.click(); return cur.dataset.step; };
        let was = '';
        await caught('노트북만 다른 단계', base3,
            async () => { was = await inFrame('laptop', tabs, ''); },
            'same', /노트북은 ‘/,
            () => inFrame('laptop', tabs, was));
        // 옆 학생 화면만 다른 단계
        await caught('옆 학생 화면만 다른 단계', base3,
            async () => { was = await inFrame('side', tabs, ''); },
            'side', /단계가 달라요/,
            () => inFrame('side', tabs, was));
        // 응답 장이 아닌데 앞 물음의 답 칸이 남아 있음
        await caught('앞 물음의 답 칸이 남음', base3,
            () => inFrame('phone', (w, d) => { d.querySelector('.cs-resp').hidden = false; }),
            'resp', /응답 장이 아닌데 폰 화면에 앞 물음의 답 칸이 남아 있어요/,
            () => inFrame('phone', (w, d) => { d.querySelector('.cs-resp').hidden = true; }));
        assert.deepEqual(errors, [], '페이지 오류 없음');
    } finally { await browser.close(); }
});

// 점검이 '못 보고 지나간 장'이 없어야 한다: 전자칠판 틀 안으로 초점이 들어가도(다음 단계 '열까요?' 팝업이 초점을 가져감)
// 선생님이 누른 → 키는 전자칠판이 아니라 점검이 받아야 한다. 그렇지 않으면 전자칠판만 넘어가고 점검은 그 장들을 건너뛴다
// (2026-12-23 다른 고침들과 합쳤을 때 '26장 가운데 22장만 봄'으로 드러남 — 걸린 장이 0개여도 안 본 장이 있으면 '모두 통과'가 아님).
test('수업 흐름 점검: 전자칠판 틀 안에 초점이 있어도 사람이 누른 → 는 점검이 받아 한 장도 건너뛰지 않음', { skip: !chromium && 'playwright 없음', timeout: 240000 }, async () => {
    const browser = await chromium.launch();
    try {
        const { page, errors } = await LM.open(browser, 'planck', { cap: 700 });
        const idle = () => page.waitForFunction(() => !LessonFlow.state.busy, null, { timeout: 30000 });
        // 전자칠판 틀 안의 단추에 초점을 줌 (팝업이 초점을 가져간 것과 같은 상태)
        const focusBoard = () => page.evaluate(() => { const f = document.getElementById('lfBoard'); f.contentWindow.focus(); f.contentDocument.getElementById('btnPNext').focus(); return document.activeElement === f; });
        const state = () => page.evaluate(() => {
            const s = LessonFlow.state, d = document.getElementById('lfBoard').contentDocument, t = d.querySelector('#pSlides .ls-slide .ls-title');
            return { n: s.log.length, cur: s.cur, sum: !!s.sum, board: t ? LessonFlow.plain(t.innerHTML) : '', title: s.cur >= 0 ? LessonFlow.plain(s.slides[s.cur].slide.title) : '', inBoard: document.activeElement === document.getElementById('lfBoard') };
        });
        // Enter · 스페이스: 틀 안 단추에 초점이 있어도 전자칠판이 받지 않음 (점검 모르게 넘어가지 않게)
        const s0 = await state();
        for (const key of ['Enter', ' ']) {
            assert.equal(await focusBoard(), true, '전자칠판 틀 안에 초점');
            await page.keyboard.press(key); await page.waitForTimeout(400); await idle();
            const s = await state();
            assert.deepEqual([s.board, s.n], [s0.board, s0.n], JSON.stringify(key) + ' 키로 전자칠판이 혼자 넘어가지 않음');
        }
        // → 키로 끝까지: 누를 때마다 다시 틀 안에 초점을 줌
        let last = await state();
        for (let i = 0; i < 90 && !last.sum; i++) {
            assert.equal(await focusBoard(), true, '전자칠판 틀 안에 초점');
            await page.keyboard.press('ArrowRight'); await page.waitForTimeout(60); await idle();
            const s = await state();
            if (s.sum) { last = s; break; }
            assert.equal(s.n, last.n + 1, (i + 1) + '번째 →: 점검이 그 걸음을 읽음 (전자칠판 ‘' + s.board + '’)');
            assert.equal(s.board, s.title, (i + 1) + '번째 →: 점검이 보는 장과 전자칠판에 보이는 장이 같음');
            assert.equal(s.inBoard, false, '걸음이 끝나면 초점을 점검 화면으로 되찾음');
            last = s;
        }
        assert.ok(last.sum, '끝까지 넘김');
        const seen = await page.evaluate(() => ({ all: LessonFlow.state.slides.length, unseen: LessonFlow.state.res.map((r, k) => r ? 0 : k + 1).filter(Boolean) }));
        assert.deepEqual(seen.unseen, [], '못 본 장 없음 (' + seen.all + '장)');
        assert.deepEqual(errors, [], '페이지 오류 없음');
    } finally { await browser.close(); }
});

// 2026-12-24 실제 화면 점검: 단계는 같은데 학생 노트북의 작은 탭이 장과 다르거나, 말하는 자리가 화면 아래에 있던 것을 예전 규칙은 못 봤음
test('화면 맞춤 점검: 노트북이 다른 작은 탭에 있거나 말하는 자리를 지나쳐 내려가 있으면 잡음 (플랑크 회로 꾸미기)', { skip: !chromium && 'playwright 없음', timeout: 240000 }, async () => {
    const browser = await chromium.launch();
    try {
        const { page, errors } = await LM.open(browser, 'planck', { cap: 700 });
        const idle = () => page.waitForFunction(() => !LessonFlow.state.busy, null, { timeout: 30000 });
        const key = () => page.evaluate(() => (LessonFlow.state.slides[LessonFlow.state.cur] || { slide: {} }).slide.key);
        for (let i = 0; i < 40 && await key() !== 'pk-circuit'; i++) { await page.evaluate(() => LessonFlow.stepOne(1)); await idle(); }
        assert.equal(await key(), 'pk-circuit');
        const place = () => page.evaluate(() => LessonFlow.checkNow().then(r => (r || []).filter(c => c.id === 'place')[0]));
        const lap = src => page.evaluate(src => { const w = document.getElementById('lfLaptop').contentWindow; new Function('w', 'd', src)(w, w.document); }, src);
        const tab = name => lap("Array.from(d.querySelectorAll('.step-panel[data-step=\"procedure\"] nav.subtabs button')).find(b => b.textContent.trim() === '" + name + "').click()");
        assert.equal((await place()).ok, true, '저절로 회로 탭이 열려 보임');
        await tab('준비');
        assert.match((await place()).text, /노트북에서 안 보여요/);
        await tab('회로');
        await lap('w.scrollTo(0, d.documentElement.scrollHeight)');
        assert.equal((await place()).ok, false, '지나쳐 내려가 있으면 안 보이는 것');
        await lap("d.querySelector('[data-lesson-at~=\"pk-circuit\"]').scrollIntoView({ block: 'center' })");
        assert.equal((await place()).ok, true);
        assert.deepEqual(errors, [], '페이지 오류 없음');
    } finally { await browser.close(); }
});
