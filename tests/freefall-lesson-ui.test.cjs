// 자유낙하 — 🎬 설명 장(js/lesson-content/freefall.js) 분량·응답 물음, 학생 화면 답 가리기 (2026-12-09 '다른 실험도 진행')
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

const KEYS = ['ff-purpose', 'ff-quad', 'ff-fit'];
const hiddenMap = pg => pg.evaluate(keys => Object.fromEntries(keys.map(k => {
    const els = [...document.querySelectorAll('[data-lesson-answer="' + k + '"]')];
    return [k, els.length ? els.every(e => e.classList.contains('cs-ans-hide')) : null];
})), KEYS);
const waitHidden = (pg, hid) => pg.waitForFunction(([keys, hid]) => keys.every(k => {
    const els = [...document.querySelectorAll('[data-lesson-answer="' + k + '"]')];
    return els.length && els.every(e => e.classList.contains('cs-ans-hide') === hid.includes(k));
}), [KEYS, hid], { timeout: 15000 });
const title = pg => pg.evaluate(() => { const s = document.querySelector('#presentPane.ls-on #pSlides .ls-title'); return s ? s.textContent : ''; });

test('자유낙하 설명 장: 4차시 분량 · 80자 · 응답 물음 · 학생 화면 key 짝', () => {
    const { key, lesson } = require('../js/lesson-content/freefall.js');
    assert.equal(key, 'freefall');
    const LS = require('../js/lesson-slides.js').LessonSlides;
    assert.deepEqual(LS.check(key, lesson), []);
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
    assert.ok(resp.length >= 4 && resp.length <= 5);
    resp.forEach(s => { assert.match(s.key, /^my-ff-/); const q = LS.respQ(s); assert.ok(q && !('answer' in q), s.title); assert.equal(s.mode, 'phone'); });
    // 같은 것을 두 번 묻지 않기: 무게·높이 → g 예상은 변인 카드(vars 장)에만
    assert.equal(all.filter(s => /예상|예측/.test(s.ask || '')).length, 0);
    // 답이 먼저 보이지 않게: '모든 물체가 같은 g' 는 프로젝터 글에 없음(변인 카드에서 학생이 예측)
    assert.equal(all.filter(s => /같은 (가속도|g)/.test(String(s.body || '') + (s.reveal || ''))).length, 0);
    const page = fs.readFileSync(path.join(ROOT, 'projects', 'free-fall.html'), 'utf8');
    const keys = new Set(all.map(s => s.key).filter(k => k && !/^my-/.test(k)));
    for (const k of KEYS) { assert.ok(keys.has(k), k + ' 장'); assert.match(page, new RegExp('data-lesson-answer="' + k + '"')); }
});

test('자유낙하 수업: 발표 보기 설명 장 → 태블릿·노트북 응답 모음 → 풀이를 열면 학생 화면 답이 열림', { skip: !chromium && 'playwright 없음', timeout: 240000 }, async () => {
    const app = loadLabStore();
    const browser = await chromium.launch();
    try {
        const cls = await app.post({ action: 'createClass', ban: 1, nStudents: 4, groupSize: 2, exp: 'freefall', stage: 1 });
        assert.equal(cls.ok, true, cls.error);
        const url = ORIGIN + '/projects/free-fall.html?c=' + cls.classCode + '&s=' + cls.space;
        const join = async (P, jo, num) => {
            await P.page.goto(url);
            await P.page.waitForSelector('#cs-cpick:not([hidden])');
            await P.page.selectOption('#cs-cjo', String(jo)); await P.page.selectOption('#cs-cnum', String(num)); await P.page.click('#cs-cjoin');
            await P.page.waitForSelector('#cs-cjoined:not([hidden])');
        };
        const L = await newPage(browser, app);
        await join(L, 1, 1);
        assert.deepEqual(Object.values(await hiddenMap(L.page)), [false, false, false], '설명 전에는 다 보임');
        const B = await newPage(browser, app, devices['Galaxy Tab S4']);
        await join(B, 2, 1);

        const T = await newPage(browser, app, { viewport: { width: 1920, height: 1080 } }, true);
        await T.page.goto(ORIGIN + '/projects/class-teacher.html#class=' + cls.space + '&view=present');
        await T.page.waitForFunction(() => document.querySelector('#presentPane.ls-on #pSlides .ls-choices'), null, { timeout: 20000 });
        assert.match(await title(T.page), /떨어지는 공/);
        assert.equal(await T.page.locator('#pSlides .ls-fig svg[aria-label*="거리가 길어진다"]').count(), 0, '풀이 전 다중섬광 그림 없음');
        for (const P of [L, B]) await waitHidden(P.page, KEYS);
        for (const [P, ch] of [[B, 1], [L, 0]]) {
            await P.page.waitForSelector('.cs-resp:not([hidden]) .cs-resp-choices button', { timeout: 15000 });
            assert.match(await P.page.textContent('.cs-resp-q'), /0\.1초마다/);
            await P.page.click('.cs-resp-choices button[data-ch="' + ch + '"]');
            await P.page.waitForFunction(() => /보냈어요/.test(document.querySelector('.cs-resp').textContent));
        }
        await T.page.waitForFunction(() => [...document.querySelectorAll('#pSlides .ls-choices .ls-cnt')].map(e => e.textContent).join() === '1,1,0', null, { timeout: 15000 });
        assert.equal(await T.page.locator('#pSlides .ls-choices li.ok').count(), 0, '풀이 전 정답 없음');
        if (process.env.FF_SHOTS) { await T.page.screenshot({ path: process.env.FF_SHOTS + '/ff-look-proj.png' }); await B.page.screenshot({ path: process.env.FF_SHOTS + '/ff-look-tab.png' }); }
        await T.page.keyboard.press('ArrowRight');
        await T.page.waitForSelector('#pSlides .ls-choices li.ok');
        assert.match(await T.page.textContent('#pSlides .ls-choices li.ok'), /길어진다 ✅/);
        assert.equal(await T.page.locator('#pSlides .ls-fig svg[aria-label*="거리가 길어진다"]').count(), 1, '풀이 뒤 다중섬광 그림');
        if (process.env.FF_SHOTS) await T.page.screenshot({ path: process.env.FF_SHOTS + '/ff-look-reveal.png' });
        const open = () => app.db.docs.get('labClasses/' + cls.space).lessonOpen || [];
        for (let n = 0; n < 30 && !KEYS.every(k => open().includes(k)); n++) {
            await T.page.keyboard.press('ArrowRight');
            await T.page.waitForTimeout(200);
            if (n === 1) for (const P of [L, B]) await waitHidden(P.page, KEYS.filter(k => k !== 'ff-purpose'));
            const ask = T.page.locator('#pAsk:not([hidden]) button, .ct-ask:not([hidden]) button.good').first();
            if (await ask.count()) await ask.click().catch(() => {});
        }
        assert.deepEqual(KEYS.filter(k => !open().includes(k)), [], '1차시 장 풀이를 모두 열면');
        for (const P of [L, B]) await waitHidden(P.page, []);
        if (process.env.FF_SHOTS) await T.page.screenshot({ path: process.env.FF_SHOTS + '/ff-theory-proj.png' });
        assert.equal(await B.page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, '태블릿 가로 스크롤 없음');
        assert.deepEqual(L.errors, []); assert.deepEqual(B.errors, []); assert.deepEqual(T.errors, []);
    } finally {
        await browser.close();
    }
});
