// 말루스 법칙 — 🎬 설명 장(js/lesson-content/malus.js) 분량·응답 물음, 학생 화면 답 가리기 (2026-12-09 '다른 실험도 진행', 플랑크 PR #234 방식)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadLabStore } = require('./fake-lab-store.cjs');
let chromium = null, devices = null; try { ({ chromium, devices } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }

const ROOT = path.join(__dirname, '..');
const ORIGIN = 'https://lab.test';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml' };
const QR = 'window.qrcode=function(){return{addData(){},make(){},createSvgTag(){return "<svg viewBox=\\"0 0 10 10\\"></svg>"}}};';

async function newPage(browser, app, opt, teacher) {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 1280, height: 900 } }, opt || {}));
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
        try { localStorage.setItem('lab-flow', 'report'); if (t) localStorage.setItem('lab-store:fake-user', JSON.stringify({ uid: 'teacher-1', google: true, teacher: true })); } catch (e) { /* 무시 */ }
    }, !!teacher);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', d => d.accept());
    return { page, errors };
}

const KEYS = ['ml-purpose', 'ml-wave', 'ml-law', 'ml-camera', 'ml-norm', 'ml-resid'];
const hiddenMap = pg => pg.evaluate(keys => Object.fromEntries(keys.map(k => {
    const els = [...document.querySelectorAll('[data-lesson-answer="' + k + '"]')];
    return [k, els.length ? els.every(e => e.classList.contains('cs-ans-hide')) : null];
})), KEYS);
const waitHidden = (pg, hid) => pg.waitForFunction(([keys, hid]) => keys.every(k => {
    const els = [...document.querySelectorAll('[data-lesson-answer="' + k + '"]')];
    return els.length && els.every(e => e.classList.contains('cs-ans-hide') === hid.includes(k));
}), [KEYS, hid], { timeout: 15000 });
const title = pg => pg.evaluate(() => { const s = document.querySelector('#presentPane.ls-on #pSlides .ls-title'); return s ? s.textContent : ''; });

test('말루스 설명 장: 4차시 분량 · 80자 · 응답 물음 · 학생 화면 key 짝 · cos² 는 3차시에', () => {
    const { key, lesson } = require('../js/lesson-content/malus.js');
    assert.equal(key, 'malus');
    const LS = require('../js/lesson-slides.js').LessonSlides;
    assert.deepEqual(LS.check('malus', lesson), []);
    const st = lesson.stages;
    assert.deepEqual(Object.keys(st), ['purpose', 'theory', 'materials', 'procedure', 'data', 'result', 'conclusion']);
    const text = h => String(h || '').replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, ' ').length;
    const all = Object.values(st).flat();
    assert.deepEqual(all.map(s => [s.title, text(s.body) + text(s.ask), text(s.reveal)]).filter(x => x[1] > 80 || x[2] > 80), [], '80자 넘는 장');
    const per = [['purpose', 'theory'], ['materials', 'procedure'], ['data', 'result'], ['conclusion']];
    per.forEach((ks, i) => {
        const list = ks.flatMap(k => st[k]);
        assert.ok(list.length >= 4 && list.length <= 9, (i + 1) + '차시 장 수 ' + list.length);
        const min = list.reduce((a, s) => a + s.min, 0);
        assert.ok(min <= 32, (i + 1) + '차시 설명 ' + min + '분');
    });
    const resp = all.filter(s => s.resp);
    assert.ok(resp.length >= 2 && resp.length <= 5, '응답 물음 ' + resp.length);
    resp.forEach(s => { assert.match(s.key, /^my-ml-/); const q = LS.respQ(s); assert.ok(q && !('answer' in q), s.title); assert.equal(s.mode, 'phone'); });
    // 같은 것을 두 번 묻지 않기: 밝기 모양 예측은 학생 화면 4. 과정 ① 에만 — 설명 장 물음으로 다시 묻지 않음
    assert.equal(all.filter(s => /예상|예측/.test(s.ask || '')).length, 0);
    // 비계: 1차시(개념)는 cos² 를 말하지 않음 — 2차시 예측 후보로만 나오고, 세기 ∝ 진폭²(법칙)은 6 결과에서 처음
    const early = ['purpose', 'theory'].flatMap(k => st[k]);
    const said = s => [s.title, s.body, s.ask, s.reveal].join(' ');
    assert.deepEqual(early.filter(s => /cos²|진폭²/.test(said(s))).map(s => s.title), []);
    assert.deepEqual(['materials', 'procedure', 'data'].flatMap(k => st[k]).filter(s => /진폭²|I₀ cos²/.test(said(s))).map(s => s.title), []);
    // 학생 화면 답 가리기 key 짝 (가린 자리에 언제 열리는지)
    const page = fs.readFileSync(path.join(ROOT, 'projects', 'malus-law.html'), 'utf8');
    const keys = new Set(all.map(s => s.key).filter(k => k && !/^my-/.test(k)));
    for (const k of KEYS) { assert.ok(keys.has(k), k + ' 장'); assert.match(page, new RegExp('data-lesson-answer="' + k + '" data-lesson-stage="')); }
    // 응답 물음 '레이저 빛은?' 의 답이 학생 화면 2-1 글에 그대로 있어 그 문단도 풀이까지 가림 (가상 수업 2026-12-09)
    assert.match(page, /data-lesson-answer="my-ml-laser"[^>]*>레이저 포인터의 빛은 대부분/);
    // 학생 화면 1. 목적이 말루스 법칙 식을 미리 알려 주지 않음
    assert.doesNotMatch(page.slice(page.indexOf('data-lesson-answer="ml-purpose"'), page.indexOf('이 실험에서 하는 일')), /I₀ cos²/);
});

test('말루스 수업: 발표 보기 설명 장 → 응답 모음 → 1차시 풀이만 열리고 cos² 는 그대로 가림', { skip: !chromium && 'playwright 없음', timeout: 240000 }, async () => {
    const app = loadLabStore();
    const browser = await chromium.launch();
    try {
        const cls = await app.post({ action: 'createClass', ban: 2, nStudents: 4, groupSize: 2, exp: 'malus', stage: 1 });
        assert.equal(cls.ok, true, cls.error);
        const url = ORIGIN + '/projects/malus-law.html?c=' + cls.classCode + '&s=' + cls.space;
        const join = async (P, jo, num) => {
            await P.page.goto(url);
            await P.page.waitForSelector('#cs-cpick:not([hidden])');
            await P.page.selectOption('#cs-cjo', String(jo)); await P.page.selectOption('#cs-cnum', String(num)); await P.page.click('#cs-cjoin');
            await P.page.waitForSelector('#cs-cjoined:not([hidden])');
        };
        const L = await newPage(browser, app);
        await join(L, 1, 1);
        assert.deepEqual(Object.values(await hiddenMap(L.page)), KEYS.map(() => false), '설명 전에는 다 보임');
        const B = await newPage(browser, app, devices['Galaxy Tab S4']);
        await join(B, 2, 1);

        const T = await newPage(browser, app, { viewport: { width: 1920, height: 1080 } }, true);
        await T.page.goto(ORIGIN + '/projects/class-teacher.html#class=' + cls.space + '&view=present');
        await T.page.waitForFunction(() => document.querySelector('#presentPane.ls-on #pSlides .ls-choices'), null, { timeout: 20000 });
        assert.match(await title(T.page), /편광판을 돌리면/);
        for (const P of [L, B]) await waitHidden(P.page, KEYS);
        // 가린 자리에 언제 열리는지
        const lock = await B.page.$eval('details.theory[data-lesson-answer="ml-law"]', e => getComputedStyle(e, '::after').content);
        assert.match(lock, /6\. 결과 설명 뒤에/);
        // 태블릿·노트북 답 칸
        for (const [P, ch] of [[B, 1], [L, 0]]) {
            await P.page.waitForSelector('.cs-resp:not([hidden]) .cs-resp-choices button', { timeout: 15000 });
            assert.match(await P.page.textContent('.cs-resp-q'), /밝기는 어떻게/);
            await P.page.click('.cs-resp-choices button[data-ch="' + ch + '"]');
            await P.page.waitForFunction(() => /보냈어요/.test(document.querySelector('.cs-resp').textContent));
        }
        await T.page.waitForFunction(() => [...document.querySelectorAll('#pSlides .ls-choices .ls-cnt')].map(e => e.textContent).join() === '1,1,0', null, { timeout: 15000 });
        assert.equal(await T.page.locator('#pSlides .ls-choices li.ok').count(), 0, '풀이 전 정답 없음');
        if (process.env.ML_SHOTS) { await T.page.screenshot({ path: process.env.ML_SHOTS + '/ml-look-proj.png' }); await B.page.screenshot({ path: process.env.ML_SHOTS + '/ml-look-tab.png' }); }
        await T.page.keyboard.press('ArrowRight');
        await T.page.waitForSelector('#pSlides .ls-choices li.ok');
        assert.match(await T.page.textContent('#pSlides .ls-choices li.ok'), /되풀이 ✅/);
        // 1차시 끝(밝기도 cos θ 배일까?)까지 — 목적 마지막 장 다음은 '열까요?' → 확인
        const open = () => app.db.docs.get('labClasses/' + cls.space).lessonOpen || [];
        for (let n = 0; n < 30 && !open().includes('ml-bright'); n++) {
            await T.page.keyboard.press('ArrowRight');
            await T.page.waitForTimeout(200);
            const ask = T.page.locator('#pAsk:not([hidden]) button, .ct-ask:not([hidden]) button.good').first();
            if (await ask.count()) await ask.click().catch(() => {});
            if (n === 3 && process.env.ML_SHOTS) await T.page.screenshot({ path: process.env.ML_SHOTS + '/ml-wave-proj.png' });
        }
        assert.ok(['ml-purpose', 'ml-wave', 'ml-amp', 'ml-bright'].every(k => open().includes(k)), '1차시 풀이 ' + open());
        for (const P of [L, B]) await waitHidden(P.page, ['ml-law', 'ml-camera', 'ml-norm', 'ml-resid']);
        await B.page.waitForFunction(() => !document.querySelector('[data-lesson-answer="my-ml-laser"]').classList.contains('cs-ans-hide'), null, { timeout: 15000 });   // 레이저 풀이 뒤 열림
        assert.equal(await B.page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, '태블릿 가로 스크롤 없음');
        assert.deepEqual(L.errors, []); assert.deepEqual(B.errors, []); assert.deepEqual(T.errors, []);
    } finally {
        await browser.close();
    }
});
