// 교사 연수 — 전자칠판 설명 장(js/lesson-content/training.js) + 참여 교사 노트북(projects/training.html) (2026-12-09 '연수용 웹페이지')
const test = require('node:test');
const assert = require('node:assert/strict');
const { resize } = require('./ui-settle.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { loadLabStore } = require('./fake-lab-store.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }

const ROOT = path.join(__dirname, '..');
const ORIGIN = 'https://lab.test';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
const QR = 'window.qrcode=function(){return{addData(){},make(){},createSvgTag(){return "<svg viewBox=\\"0 0 10 10\\"></svg>"}}};';
const SHOTS = process.env.TR_SHOTS;

async function newPage(browser, app, opt, teacher) {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 1366, height: 768 } }, opt || {}));
    await ctx.route('**/*', async route => {
        const u = new URL(route.request().url());
        if (u.hostname === 'script.google.com') {
            const req = route.request();
            const body = req.method() === 'POST' ? await app.post(req.postData() || '{}') : await app.get(Object.fromEntries(u.searchParams));
            return route.fulfill({ contentType: 'application/json', body: JSON.stringify(body), headers: { 'access-control-allow-origin': '*' } });
        }
        if (/cdn\.jsdelivr|cdnjs/.test(u.hostname)) return route.fulfill({ contentType: 'application/javascript', body: /qrcode/.test(u.pathname) ? QR : '' });
        if (u.origin !== ORIGIN) return route.abort();
        const file = path.join(ROOT, decodeURIComponent(u.pathname));
        if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: '' });
        return route.fulfill({ contentType: TYPES[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
    });
    await ctx.addInitScript(t => {
        window.LAB_STORE_FAKE_URL = 'https://script.google.com/macros/s/FAKE_LAB_STORE/exec';
        try { if (t) localStorage.setItem('lab-store:fake-user', JSON.stringify({ uid: 'teacher-1', google: true, teacher: true })); } catch (e) { /* 무시 */ }
    }, !!teacher);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', d => d.accept());
    return { page, errors };
}

test('연수 설명 장: 약속(80자·장마다 분·50분 × 4교시) · 응답 물음 · 노트북 답 가리기 짝', () => {
    const { key, lesson } = require('../js/lesson-content/training.js');
    assert.equal(key, 'training');
    const LS = require('../js/lesson-slides.js').LessonSlides;
    assert.deepEqual(LS.check('training', lesson), []);
    const CC = require('../js/class-cloud.js');
    assert.deepEqual(Object.keys(lesson.stages), CC.gateSteps('training'), '단계 = 교사가 여는 단계');
    const text = h => String(h || '').replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, ' ').length;
    const all = Object.values(lesson.stages).flat();
    assert.deepEqual(all.map(s => [s.title, text(s.body) + text(s.ask), text(s.reveal)]).filter(x => x[1] > 80 || x[2] > 80), [], '80자 넘는 장');
    all.forEach(s => assert.ok(s.min > 0, s.title + ' 분'));
    const min = all.reduce((a, s) => a + s.min, 0);
    assert.ok(min >= 190 && min <= 210, '약 4시간(200분): ' + min + '분');
    // 교시마다 약 50분 (1교시 = 시작 + 로켓, 4교시 = 만들어 보기 + 마무리) — 안티그래비티 기획안 docs/teacher-training-4h-plan.md
    const m = k => lesson.stages[k].reduce((a, s) => a + s.min, 0);
    for (const [name, v] of [['1교시', m('intro') + m('rocket')], ['2교시', m('p1')], ['3교시', m('p2')], ['4교시', m('p3') + m('wrap')]]) assert.ok(v >= 45 && v <= 55, name + ' ' + v + '분');
    const resp = all.filter(s => s.resp);
    assert.ok(resp.length >= 4);
    resp.forEach(s => { assert.match(s.key, /^my-tr-/); const q = LS.respQ(s); assert.ok(q && !('answer' in q), s.title); assert.equal(s.mode, 'phone'); });
    const page = fs.readFileSync(path.join(ROOT, 'projects', 'training.html'), 'utf8');
    for (const k of ['tr-three', 'tr-manage', 'tr-criteria', 'tr-shortcut']) {
        assert.ok(all.some(s => s.key === k && s.reveal), k + ' 물음 장');
        assert.match(page, new RegExp('data-lesson-answer="' + k + '"'));
    }
    // 4교시 작은 탭을 칠판 장이 끌고 감 (2026-12-21 4교시 연수 가상 수업): 'tr-tab-<탭>' 의 탭이 노트북에 있어야 · B-1·B-2 장에 붙어 있어야
    const tabKeys = lesson.stages.p3.filter(s => /^tr-tab-/.test(s.key || '')).map(s => s.key.slice(7));
    tabKeys.filter(t => t !== 'pick').forEach(t => assert.match(page, new RegExp('id="tr-p3tabs"[\\s\\S]*?data-tab="' + t + '"'), t + ' 탭'));
    for (const [re, t] of [[/실습 A/, 'mine'], [/실습 B-1/, 'pick'], [/실습 B-2/, 'sheet']]) assert.equal((lesson.stages.p3.find(s => re.test(s.title)) || {}).key, 'tr-tab-' + t, String(re));
    // 2교시 미션: 플랑크 수업 단계를 다 열어야 변인 카드·7 결론에 감 — 강사 안내에 '모두 열기'
    assert.ok(lesson.stages.p1.filter(s => /플랑크 수업 체험|미션/.test(s.title)).every(s => /모두 열기/.test(s.note)), '플랑크 단계 모두 열기 안내');
    // 세 원칙 문장이 전자칠판(시작·마무리)과 노트북에 같게
    for (const t of ['꼭 지킬 규칙은', '이룰 결과는', '확인은']) assert.ok(page.includes(t) && JSON.stringify(lesson).includes(t), t);
});

// 2026-12-22 사용자 '초등생 같은 말투는 수정하고 빈 화면이 있는지 점검 · 내용에 오류가 있거나 예시가 적절한지도 확인'
test('연수 말투 · 숫자: 전자칠판 장과 참여 화면에 아이에게 하는 말투가 없음 · 예전 안내문 숫자는 옛 파일에서 센 값 · 글만 있는 장 없음', () => {
    const { lesson } = require('../js/lesson-content/training.js');
    const LS = require('../js/lesson-slides.js').LessonSlides;
    const all = Object.values(lesson.stages).flat();
    const plain = h => String(h || '').replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ');
    // 참여자가 교사 → 해요체(~해요 · ~봐요 · ~예요 …)와 박수 그림 글자 없음. 따옴표로 옮긴 실제 화면 글(로켓 폰의 '앞 화면을 봐요')은 뺌
    const CHILD = /(해요|봐요|예요|이에요|돼요|줘요|와요|어요|아요|워요|👏|🧒)/;
    const QUOTED = /'[^']*'|"[^"]*"|“[^”]*”/g;
    const bad = [];
    all.forEach((s, i) => {
        for (const k of ['title', 'body', 'ask', 'reveal', 'note']) { const t = plain(s[k]).replace(QUOTED, ' '); if (CHILD.test(t)) bad.push((i + 1) + ' ' + k + ': ' + t.match(CHILD)[0]); }
        (s.flow || []).forEach(f => { if (CHILD.test(plain(f.t))) bad.push((i + 1) + ' flow: ' + plain(f.t)); });
        ((s.resp && s.resp.choices) || []).forEach(c => { if (CHILD.test(c)) bad.push((i + 1) + ' choice: ' + c); });
    });
    assert.deepEqual(bad, [], '전자칠판 장의 말투');
    const html = fs.readFileSync(path.join(ROOT, 'projects', 'training.html'), 'utf8').replace(/<!--[\s\S]*?-->/g, ' ');
    const js = fs.readFileSync(path.join(ROOT, 'js', 'training.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:'"])\/\/.*$/gm, '$1');
    const strings = (js.match(/'(?:[^'\\\n]|\\.)*'/g) || []).map(x => x.slice(1, -1)).filter(x => /[가-힣]/.test(x));
    const pageBad = [plain(html)].concat(strings).map(t => t.replace(/\\'[^']*\\'/g, ' ').replace(QUOTED, ' ')).filter(t => CHILD.test(t)).map(t => t.match(CHILD)[0] + ' ← ' + t.trim().slice(0, 40));
    assert.deepEqual(pageBad, [], '참여 화면의 말투');
    // 장마다 그림(큰 그림 · 그림 카드 줄 · 옆 그림)이나 응답 칸이 있음 — 글만 있어 화면이 비어 보이던 장을 채움
    assert.deepEqual(all.filter(s => !(s.flow || s.img || (s.resp && s.resp.type === 'pick'))).map(s => s.title), [], '그림 없는 장');
    // 강사용 글(words)은 연수 말투 · 받아 주는 글만
    all.forEach(s => assert.deepEqual(Object.keys(s.words).sort(), ['kind', 'note', 'resp', 'wait'], s.title));
    assert.match(LS.render(all[1], false, { i: 1, n: 5, stageName: '시작' }), /응답 물음[\s\S]*노트북 · 폰에서 응답합니다/);
    assert.match(LS.render(all[3], false, { i: 3, n: 5, stageName: '시작' }), /의견을 나눈 뒤 다음으로 넘기면 풀이가 열립니다/);
    assert.doesNotMatch(LS.render(all[3], false, { i: 3, n: 5, stageName: '시작' }), /선생님용|넘기면 풀이가 나와요/);
    // 강사가 📖 수업 자료 편집에서 더한 새 장도 연수 말투의 머리말 · 안내 글 (수업 전체의 words)
    const added = LS.applyEdit(lesson, { v: 1, exp: 'training', stages: { intro: [{ add: 'my-new00001', kind: 'ask', title: '새 물음', ask: '무엇입니까?', reveal: '<p>답</p>', note: '말할 거리', resp: { type: 'pick', choices: ['가', '나'] } }] } }).stages.intro;
    const addedHtml = LS.render(added.filter(s => s.mine)[0], false, {});
    assert.match(addedHtml, /class="ls-kicker">응답 물음/);
    assert.match(addedHtml, /🔧 강사용/);
    assert.doesNotMatch(addedHtml, /생각해 봐요|답해요|나와요|선생님용/);
    // 예전 안내문: 2026-12-09 나누기 직전 main 의 AGENTS.md = 458줄 · 241KB(약 13만 자), 진행 기록이 글자 수의 68 %(줄 수로는 58 %), 날짜 줄 195건
    const whole = JSON.stringify(lesson) + html + js;
    assert.doesNotMatch(whole, /450줄|459줄|23만 자|189줄|1~5단계/, '틀렸던 숫자');
    assert.match(whole, /458줄/); assert.match(whole, /약 13만 자/);
    // 실제 화면과 다른 이름: 지금 단추는 '✨ 실험 골라 새 수업', 사전 낱말은 '붙여넣기' · '말뤼스'
    assert.doesNotMatch(whole, /➕ 새 수업|➕ 내 수업을|붙여 넣기|말루스|교사 화면 ③|설정 ③/);
    // 이 사이트는 학생 이름을 받음(그 수업 주인 교사만 읽음) → '이름을 받지 않는다'는 예시는 틀림
    assert.doesNotMatch(js, /이름[·\s]*학번은 받지/);
});

test('연수 수업: 전자칠판 발표 보기 → 노트북 답 칸·막대 → 풀이를 열면 노트북 세 원칙이 열림 · 4K 넘침 없음', { skip: !chromium && 'playwright 없음', timeout: 240000 }, async () => {
    const app = loadLabStore();
    const browser = await chromium.launch();
    try {
        const cls = await app.post({ action: 'createClass', ban: 1, nStudents: 8, groupSize: 4, exp: 'training', stage: 1 });
        assert.equal(cls.ok, true, cls.error);
        const L = await newPage(browser, app);
        await L.page.goto(ORIGIN + '/projects/training.html?c=' + cls.classCode + '&s=' + cls.space);
        await L.page.waitForSelector('#cs-cpick:not([hidden])');
        await L.page.selectOption('#cs-cjo', '1'); await L.page.selectOption('#cs-cnum', '2'); await L.page.click('#cs-cjoin');
        await L.page.waitForSelector('#cs-cjoined:not([hidden])');
        // 열린 단계는 '시작' 하나 — 1부는 🔒
        assert.equal(await L.page.locator('nav.steps button[data-step="p1"].locked, nav.steps button[data-step="p1"][aria-disabled="true"]').count() > 0 || await L.page.evaluate(() => /🔒/.test(document.querySelector('nav.steps button[data-step="p1"]').textContent)), true, '1부 잠김');

        const T = await newPage(browser, app, { viewport: { width: 3840, height: 2160 } }, true);
        await T.page.goto(ORIGIN + '/projects/class-teacher.html#class=' + cls.space + '&view=present');
        await T.page.waitForSelector('#presentPane.ls-on #pSlides .ls-slide', { timeout: 20000 });
        assert.match(await T.page.textContent('#pSlides .ls-title'), /웹앱 하나로/);
        if (SHOTS) await T.page.screenshot({ path: SHOTS + '/1-전자칠판-첫장-4K.png' });
        // → 응답 물음 (AI 에게 맡겨 본 적)
        await T.page.keyboard.press('ArrowRight');
        await T.page.waitForFunction(() => document.querySelector('#pSlides .ls-choices'));
        await L.page.waitForSelector('.cs-resp:not([hidden]) .cs-resp-choices button', { timeout: 15000 });
        assert.match(await L.page.textContent('.cs-resp-q'), /AI 를 얼마나/);
        assert.match(await L.page.textContent('.cs-look-band'), /이 화면에서 활동합니다/);
        assert.match(await L.page.textContent('.cs-resp .cs-note'), /강사 화면에 집계/);
        await L.page.click('.cs-resp-choices button[data-ch="1"]');
        await L.page.waitForFunction(() => /전송했습니다/.test(document.querySelector('.cs-resp .cs-note').textContent), null, { timeout: 15000 });
        await T.page.waitForFunction(() => [...document.querySelectorAll('#pSlides .ls-choices .ls-cnt')].map(e => e.textContent).join() === '0,1,0,0', null, { timeout: 15000 });
        if (SHOTS) { await T.page.screenshot({ path: SHOTS + '/2-전자칠판-응답모음-4K.png' }); await L.page.screenshot({ path: SHOTS + '/3-노트북-답칸-1366.png' }); }
        // 세 원칙 물음: 풀이 전에는 노트북에서도 가림 → 풀이를 열면 열림
        await T.page.keyboard.press('ArrowRight');   // 풀이(먼저 맡겨 본 적)
        await T.page.keyboard.press('ArrowRight');   // 비유: 유능하지만 우리 교실은 모르는 아이
        await T.page.waitForFunction(() => /모르는 아이/.test(document.querySelector('#pSlides .ls-title').textContent));
        // 참여자는 교사 → 안내 띠가 연수 말투('앞 화면' 대신 전자칠판, '선생님' 대신 강사)
        await L.page.waitForFunction(() => document.documentElement.classList.contains('cs-blank') && /전자칠판을 봐 주세요/.test((document.querySelector('.cs-look-band') || {}).textContent || ''), null, { timeout: 15000 });
        await T.page.keyboard.press('ArrowRight');
        await T.page.waitForFunction(() => /맡기려면/.test(document.querySelector('#pSlides .ls-title').textContent));
        await L.page.waitForFunction(() => document.querySelector('[data-lesson-answer="tr-three"]').classList.contains('cs-ans-hide'), null, { timeout: 15000 });
        assert.deepEqual(await L.page.evaluate(() => { const el = document.querySelector('[data-lesson-answer="tr-three"]'); return [el.getAttribute('aria-label'), getComputedStyle(el, '::after').content.replace(/"/g, '')]; }),
            ['🔒 강사의 설명 뒤에 열립니다', '🔒 강사의 설명 뒤에 열립니다'], '가린 칸 글');
        // 앞을 보는 장 → 참여 화면은 비움 (2026-12-23). 말투는 비우기를 잠깐 풀고 화면 전체에서 확인
        assert.equal((await L.page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').trim(), '👀 전자칠판을 봐 주세요');
        assert.doesNotMatch(await L.page.evaluate(() => { const h = document.documentElement; h.classList.remove('cs-blank'); const t = document.body.innerText; h.classList.add('cs-blank'); return t; }), /선생님|앞 화면|해요|봐요/, '참여 화면에 학생용 말투 없음');
        // 측정값이 없는 수업 → 전자칠판 아래 띠에 빈 화면만 나오던 🧩 모아 보기 단추를 보이지 않음
        assert.equal(await T.page.evaluate(() => document.getElementById('btnPGather').hidden), true, '연수 수업엔 🧩 모아 보기 없음');
        if (SHOTS) await L.page.screenshot({ path: SHOTS + '/4-노트북-풀이전-가림-1366.png' });
        await T.page.keyboard.press('ArrowRight');
        await T.page.waitForSelector('#pSlides .ls-reveal');
        await L.page.waitForFunction(() => !document.querySelector('[data-lesson-answer="tr-three"]').classList.contains('cs-ans-hide'), null, { timeout: 15000 });
        if (SHOTS) await T.page.screenshot({ path: SHOTS + '/5-전자칠판-세원칙-4K.png' });
        // 모든 장을 풀이까지 4K 배율 100·150·200% 에 그려 넘침 없음
        for (const [w, h] of [[3840, 2160], [2560, 1440], [1920, 1080]]) {
            await resize(T.page, w, h);
            const r = await T.page.evaluate(() => {
                const d = LessonContent.get('training'), box = document.getElementById('pSlides'), bad = [];
                let n = 0, min = 1;
                const saved = box.innerHTML;
                Object.keys(d.stages).forEach(k => d.stages[k].forEach((sl, i) => [false, true].forEach(rev => {
                    if (rev && !sl.reveal) return;
                    n++;
                    box.innerHTML = LessonSlides.render(sl, rev, { i, n: d.stages[k].length, stageName: k });
                    const s = LessonSlides.fit(box), el = box.querySelector('.ls-slide');
                    min = Math.min(min, s);
                    if (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) bad.push(k + (i + 1) + (rev ? '풀이' : '') + ' 넘침');
                    if (s < 0.85) bad.push(k + (i + 1) + (rev ? '풀이' : '') + ' 글자 ' + s + '배');
                })));
                box.innerHTML = saved;
                return { n, min, bad };
            });
            assert.ok(r.n >= 35, '장 + 풀이 ' + r.n);
            assert.deepEqual(r.bad, [], w + '×' + h + ' (가장 작은 배율 ' + r.min + ')');
        }
        assert.deepEqual(L.errors, []); assert.deepEqual(T.errors, []);
    } finally {
        await browser.close();
    }
});

// 2026-12-23 사용자 '여전히 안맞아': 칠판은 응답 물음인데 옆 학생 화면은 답 칸 없이 본문만 보였음 · 참가자 화면도 답 칸 아래에 다른 본문이 함께 보였음
test('응답 물음: 칠판 · 옆 학생 화면 · 참가자 폰이 같은 물음 — 다른 본문은 숨김, 늦게 자리를 골라도 바로, 넘기면 되돌아옴', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const app = loadLabStore();
    const browser = await chromium.launch();
    try {
        const cls = await app.post({ action: 'createClass', ban: 1, nStudents: 8, groupSize: 4, exp: 'training', stage: 1 });
        const L = await newPage(browser, app, { viewport: { width: 390, height: 844 } });
        await L.page.goto(ORIGIN + '/projects/training.html?c=' + cls.classCode + '&s=' + cls.space);
        await L.page.waitForSelector('#cs-cpick:not([hidden])');
        const T = await newPage(browser, app, { viewport: { width: 1840, height: 1000 } }, true);
        await T.page.goto(ORIGIN + '/projects/class-teacher.html#class=' + cls.space + '&view=present');
        await T.page.waitForSelector('#presentPane.ls-on #pSlides .ls-slide', { timeout: 20000 });
        const fr = T.page.frameLocator('#presentFrame');
        await fr.locator('.step-panel[data-step="intro"]').waitFor({ state: 'attached' });   // 첫 장은 앞을 보는 장이라 옆 학생 화면이 비어 있음(PR 337) → 보이기가 아니라 문서에 있는지만 기다림
        await T.page.keyboard.press('ArrowRight');
        const ask = '수업 준비에 AI 를 얼마나 활용해 보셨습니까?';
        // 옆 학생 화면: 같은 물음 · 같은 선택지(누를 수 없음), 다른 본문은 안 보임
        await fr.locator('.cs-resp .cs-resp-choices button').first().waitFor({ timeout: 5000 });
        assert.match(await T.page.textContent('#pSlides'), new RegExp(ask.replace('?', '\\?')));
        assert.equal(await fr.locator('.cs-resp-q').textContent(), '📱 ' + ask);
        assert.equal(await fr.locator('.cs-resp-choices button:disabled').count(), 4);
        assert.equal(await fr.locator('.wrap').isVisible(), false, '옆 화면 본문 숨김');
        // 물음이 뜬 뒤에 자리를 고른 폰: 다음 확인(20초)을 기다리지 않고 바로 답 칸
        await L.page.waitForSelector('.cs-look-band.phone', { state: 'attached', timeout: 15000 });
        assert.equal(await L.page.isVisible('#cs-cpick'), true, '자리를 고르기 전에는 고르는 칸이 보임');
        await L.page.selectOption('#cs-cjo', '1'); await L.page.selectOption('#cs-cnum', '2'); await L.page.click('#cs-cjoin');
        await L.page.waitForSelector('.cs-resp:not([hidden]) .cs-resp-choices button', { timeout: 2500 });
        assert.equal(await L.page.isVisible('.wrap'), false, '폰 본문 숨김');
        assert.equal(await L.page.locator('.cs-resp-choices button:enabled').count(), 4);
        if (SHOTS) { await T.page.screenshot({ path: SHOTS + '/9-칠판과-옆화면-응답물음.png' }); await L.page.screenshot({ path: SHOTS + '/10-폰-응답물음.png' }); }
        // 다음 장(비유)으로 넘기면 답 칸이 걷히고 본문이 되돌아옴
        await T.page.keyboard.press('ArrowRight'); await T.page.keyboard.press('ArrowRight');
        await T.page.waitForFunction(() => /모르는 아이/.test(document.querySelector('#pSlides .ls-title').textContent));
        await fr.locator('.cs-resp').waitFor({ state: 'hidden', timeout: 5000 });
        await L.page.waitForSelector('.cs-resp', { state: 'hidden', timeout: 15000 });
        for (const f of [fr.locator('html'), L.page.locator('html')]) assert.doesNotMatch(await f.getAttribute('class') || '', /cs-resp-only/);
        assert.deepEqual(L.errors, []); assert.deepEqual(T.errors, []);
    } finally { await browser.close(); }
});

test('연수 노트북(수업 없이): 1366 한 화면 · 끌어 놓기·누르고 놓기로 부탁 글 · 규칙 카드 맞춰 보기 · 375px 가로 스크롤 없음', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const app = loadLabStore();
    const browser = await chromium.launch();
    try {
        const S = await newPage(browser, app);
        const pg = S.page;
        await pg.goto(ORIGIN + '/projects/training.html');
        assert.equal(await pg.locator('.cs-band, #cs-cpick:not([hidden])').count(), 0, '수업 없이 연 화면엔 조 고르기 없음');
        for (const st of ['intro', 'rocket', 'p1', 'p2', 'p3', 'wrap']) {
            await pg.click('nav.steps button[data-step="' + st + '"]');
            const h = await pg.evaluate(() => document.documentElement.scrollHeight);
            assert.ok(h <= 768, st + ' 높이 ' + h + ' (1366×768 한 화면)');
        }
        for (const tab of ['mine', 'seed', 'tree', 'sheet']) {
            await pg.click('nav.steps button[data-step="p3"]'); await pg.click('#tr-p3tabs button[data-tab="' + tab + '"]');
            const h = await pg.evaluate(() => document.documentElement.scrollHeight);
            assert.ok(h <= 768, '4교시 ' + tab + ' 높이 ' + h + ' (1366×768 한 화면)');
        }
        // 1교시 로켓: 잘못된 코드는 팝업 안내 (새 탭 안 엶)
        await pg.click('nav.steps button[data-step="rocket"]');
        await pg.fill('#tr-join-vrocket .tr-code', '12');
        await pg.click('#tr-join-vrocket button[type=submit]');
        await pg.waitForSelector('#tr-pop[open]');
        assert.match(await pg.textContent('#tr-pop'), /반-숫자 4개/);
        await pg.keyboard.press('Escape');
        // 📄 설계서: 칸을 채우면 n/5 · 복사할 글에 다섯 제목 · 마무리에 남음
        await pg.click('nav.steps button[data-step="p3"]'); await pg.click('#tr-p3tabs button[data-tab="sheet"]');
        await pg.click('#tr-sheet-show');
        assert.match(await pg.textContent('#tr-sheet-msg'), /0 \/ 5/);
        await pg.fill('.tr-sheet[data-k="q"]', '진자의 길이를 바꾸면 주기는?');
        await pg.fill('.tr-sheet[data-k="ai"]', '주기를 계산해 주지 않기');
        assert.match(await pg.textContent('#tr-sheet-msg'), /2 \/ 5/);
        await pg.click('#tr-sheet-show');
        const sheet = await pg.textContent('#tr-pop .tr-pre');
        assert.match(sheet, /■ 실험 주제 · 핵심 탐구 질문\n진자의 길이를 바꾸면 주기는\?/);
        assert.match(sheet, /■ 📥 평가\(세특\) 근거로 남길 학생 기록\n\(비어 있음\)/);
        await pg.keyboard.press('Escape');
        await pg.click('nav.steps button[data-step="p3"]');
        await pg.click('#tr-p3tabs button[data-tab="seed"]');
        // 끌어 놓기(마우스): '학생의 학번 · 성별은 수집하지 않습니다' → 🔒
        const drag = async (sel, zone) => {
            const a = await pg.locator(sel).boundingBox(), b = await pg.locator(zone).boundingBox();
            await pg.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await pg.mouse.down();
            await pg.mouse.move(a.x + 40, a.y + 20, { steps: 4 });
            await pg.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
            if (SHOTS && zone.includes('goal')) await pg.screenshot({ path: SHOTS + '/6-노트북-끌어놓기-1366.png' });
            await pg.mouse.up();
        };
        await drag('#tr-tray .tr-chip[data-id="c1"]', '#tr-zones .tr-zone[data-zone="rule"]');
        assert.equal(await pg.locator('#tr-zones [data-zone="rule"] .tr-chip[data-id="c1"]').count(), 1);
        await drag('#tr-tray .tr-chip[data-id="c11"]', '#tr-zones .tr-zone[data-zone="goal"]');
        assert.match(await pg.textContent('#tr-seed-tips'), /숫자가 없습니다/);
        assert.match(await pg.textContent('#tr-seed-tips'), /모호한 표현/);
        // 누르고 → 칸 누르기
        await pg.click('#tr-tray .tr-chip[data-id="c4"]');
        await pg.click('#tr-zones .tr-zone[data-zone="goal"] h3');
        await drag('#tr-zones .tr-zone[data-zone="goal"] .tr-chip[data-id="c11"]', '#tr-tray');   // 모호한 표현은 조각 상자로 되돌림
        assert.equal(await pg.locator('#tr-tray .tr-chip[data-id="c11"]').count(), 1);
        await pg.click('#tr-tray .tr-chip[data-id="c8"]');
        await pg.click('#tr-zones .tr-zone[data-zone="check"]');
        assert.match(await pg.textContent('#tr-seed-tips'), /세 칸이 모두 채워졌습니다/);
        await pg.click('#tr-make');
        const txt = await pg.textContent('#tr-pop .tr-pre');
        assert.match(txt, /\[꼭 지킬 것\]\n- 학생의 학번 · 성별은 수집하지 않습니다/);
        assert.match(txt, /\[이룰 결과: 이것이 되면 끝\]\n- 전자칠판 한 장의 글은 80자 이내/);
        assert.match(txt, /\[확인 방법\]\n- 수정 전 · 후 화면 사진을 보여 주세요/);
        if (SHOTS) await pg.screenshot({ path: SHOTS + '/7-노트북-부탁글-팝업-1366.png' });
        await pg.keyboard.press('Escape');
        // 🌳 규칙 카드: 모두 새 안내문 자리에 → 12/12
        await pg.click('#tr-p3tabs button[data-tab="tree"]');
        const ans = { r1: 'rule', r2: 'rule', r3: 'rule', r4: 'drop', r5: 'goal', r6: 'goal', r7: 'check', r8: 'check', r9: 'drop', r10: 'drop', r11: 'check', r12: 'goal' };
        await pg.click('#tr-compare');
        assert.match(await pg.textContent('#tr-tree-msg'), /12장이 남았습니다/);
        for (const [id, z] of Object.entries(ans)) {
            if (id === 'r4') { await drag('#tr-cards .tr-chip[data-id="r4"]', '#tr-bins .tr-zone[data-zone="rule"]'); continue; }   // 하나는 틀리게
            await pg.click('#tr-cards .tr-chip[data-id="' + id + '"]'); await pg.click('#tr-bins .tr-zone[data-zone="' + z + '"] h3');
        }
        assert.equal(await pg.textContent('#tr-rule-n'), '4장 / 최대 7장');
        await pg.click('#tr-compare');
        assert.match(await pg.textContent('#tr-tree-msg'), /11 \/ 12/);
        assert.match(await pg.textContent('#tr-tree-msg'), /🔒 칸에 4장/);
        // 카드 12장을 모두 놓고 비교한 뒤에도 1366×768 한 화면 (예전엔 카드 상자가 세로로 길어 200px 넘게 내려갔음)
        assert.ok(await pg.evaluate(() => document.documentElement.scrollHeight) <= 768, '🌳 모두 놓은 뒤 높이 ' + await pg.evaluate(() => document.documentElement.scrollHeight));
        await pg.click('#tr-bins .tr-chip[data-id="r4"]');
        assert.match(await pg.textContent('#tr-pop'), /빼도 됨/);
        if (SHOTS) await pg.screenshot({ path: SHOTS + '/8-노트북-규칙카드-까닭-1366.png' });
        await pg.keyboard.press('Escape');
        await pg.click('#tr-p3tabs button[data-tab="tree"]');
        await pg.locator('.tab-panel[data-tab="tree"] .tr-done').click();
        await pg.click('nav.steps button[data-step="wrap"]');
        assert.match(await pg.textContent('#tr-mine'), /11 \/ 12/);
        // 다시 열어도 남아 있음
        await pg.reload();
        await pg.click('nav.steps button[data-step="wrap"]');
        assert.match(await pg.textContent('#tr-mine'), /부탁 글 만듦/);
        assert.match(await pg.textContent('#tr-mine'), /하네스 설계서 2 \/ 5/);
        // 폰 폭: 가로 스크롤 없음
        await pg.setViewportSize({ width: 375, height: 800 });
        for (const st of ['intro', 'rocket', 'p1', 'p2', 'p3', 'wrap']) {
            await pg.click('nav.steps button[data-step="' + st + '"]');
            for (const tab of st === 'p3' ? ['mine', 'seed', 'tree', 'sheet'] : ['']) {
                if (tab) await pg.click('#tr-p3tabs button[data-tab="' + tab + '"]');
                assert.equal(await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, st + tab + ' 375px 가로 스크롤');
            }
        }
        assert.deepEqual(S.errors, []);
    } finally {
        await browser.close();
    }
});
