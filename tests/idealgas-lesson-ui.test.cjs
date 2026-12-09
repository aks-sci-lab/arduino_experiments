// 이상기체 — 🎬 설명 장(js/lesson-content/idealgas.js) 분량·응답 물음, 학생 화면 답 가리기 (2026-12-09 '다른 실험도 진행', 플랑크 #234 와 같은 틀)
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

const KEYS1 = ['ig-goal', 'ig-press', 'ig-boyle', 'ig-gay', 'ig-zero'];          // 1차시(목표·이론)에 열리는 답
const KEYS = KEYS1.concat(['ig-syringe', 'my-ig-wait', 'ig-vinv']);
const waitHidden = (pg, hid) => pg.waitForFunction(([keys, hid]) => keys.every(k => {
    const els = [...document.querySelectorAll('[data-lesson-answer="' + k + '"]')];
    return els.length && els.every(e => e.classList.contains('cs-ans-hide') === hid.includes(k));
}), [KEYS, hid], { timeout: 15000 });
const title = pg => pg.evaluate(() => { const s = document.querySelector('#presentPane.ls-on #pSlides .ls-title'); return s ? s.textContent : ''; });

test('이상기체 설명 장: 4차시 분량 · 80자 · 응답 물음 · 학생 화면 key 짝', () => {
    const { key, lesson } = require('../js/lesson-content/idealgas.js');
    assert.equal(key, 'idealgas');
    const LS = require('../js/lesson-slides.js').LessonSlides;
    assert.deepEqual(LS.check ? LS.check('idealgas', lesson) : [], []);
    const st = lesson.stages;
    assert.deepEqual(Object.keys(st), ['purpose', 'theory', 'materials', 'procedure', 'data', 'result', 'conclusion']);
    const text = h => String(h || '').replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, ' ').length;
    const all = Object.values(st).flat();
    assert.deepEqual(all.map(s => [s.title, text(s.body) + text(s.ask), text(s.reveal)]).filter(x => x[1] > 80 || x[2] > 80), [], '80자 넘는 장');
    // 2차시 = 준비물·과정 + 5 데이터 첫 장(실험 1 을 재려면 5. 데이터 탭이 열려야 함), 3차시 = 5 데이터 나머지·결과
    assert.match(st.data[0].title, /이제 노트북·태블릿으로 재요/);
    const per = [st.purpose.concat(st.theory), st.materials.concat(st.procedure, st.data.slice(0, 1)), st.data.slice(1).concat(st.result), st.conclusion];
    per.forEach((list, i) => {
        assert.ok(list.length >= 4 && list.length <= 9, (i + 1) + '차시 장 수 ' + list.length);
        const min = list.reduce((a, s) => a + s.min, 0);
        assert.ok(min <= 32, (i + 1) + '차시 설명 ' + min + '분');
    });
    const resp = all.filter(s => s.resp);
    assert.ok(resp.length >= 2 && resp.length <= 5, '응답 물음 ' + resp.length);
    resp.forEach(s => { assert.match(s.key, /^my-ig-/); const q = LS.respQ(s); assert.ok(q && !('answer' in q), s.title); assert.equal(s.mode, 'phone'); });
    // 같은 것을 두 번 묻지 않기: 변인 카드 예측은 vars 장에만
    assert.equal(all.filter(s => /예상|예측/.test(s.ask || '')).length, 0);
    const keys = all.map(s => s.key).filter(Boolean);
    assert.equal(new Set(keys).size, keys.length, 'key 겹침 없음');
    const page = fs.readFileSync(path.join(ROOT, 'projects', 'ideal-gas.html'), 'utf8');
    for (const k of KEYS) { assert.ok(keys.includes(k), k + ' 장'); assert.match(page, new RegExp('data-lesson-answer="' + k + '"')); }
    // 가설 칸 보기 글이 먼저 보기 물음의 답(부피가 커짐)을 알려 주지 않음
    assert.doesNotMatch(page, /placeholder="[^"]*커질 것이다/);
});

test('이상기체 수업: 발표 보기 설명 장 → 태블릿·노트북 응답 모음 → 풀이를 열면 학생 화면 답이 열림', { skip: !chromium && 'playwright 없음', timeout: 240000 }, async () => {
    const app = loadLabStore();
    const browser = await chromium.launch();
    try {
        const cls = await app.post({ action: 'createClass', ban: 2, nStudents: 4, groupSize: 2, exp: 'idealgas', stage: 1 });
        assert.equal(cls.ok, true, cls.error);
        const url = ORIGIN + '/projects/ideal-gas.html?c=' + cls.classCode + '&s=' + cls.space;
        const join = async (P, jo, num) => {
            await P.page.goto(url);
            await P.page.waitForSelector('#cs-cpick:not([hidden])');
            await P.page.selectOption('#cs-cjo', String(jo)); await P.page.selectOption('#cs-cnum', String(num)); await P.page.click('#cs-cjoin');
            await P.page.waitForSelector('#cs-cjoined:not([hidden])');
        };
        const L = await newPage(browser, app);
        await join(L, 1, 1);
        const Tb = await newPage(browser, app, devices['Galaxy Tab S4']);
        await join(Tb, 2, 1);

        const T = await newPage(browser, app, { viewport: { width: 1920, height: 1080 } }, true);
        await T.page.goto(ORIGIN + '/projects/class-teacher.html#class=' + cls.space + '&view=present');
        await T.page.waitForFunction(() => document.querySelector('#presentPane.ls-on #pSlides .ls-choices'), null, { timeout: 20000 });
        assert.match(await title(T.page), /주사기 피스톤/);
        for (const P of [L, Tb]) await waitHidden(P.page, KEYS);
        for (const [P, ch] of [[Tb, 0], [L, 1]]) {
            await P.page.waitForSelector('.cs-resp:not([hidden]) .cs-resp-choices button', { timeout: 15000 });
            assert.match(await P.page.textContent('.cs-resp-q'), /피스톤/);
            await P.page.click('.cs-resp-choices button[data-ch="' + ch + '"]');
            await P.page.waitForFunction(() => /보냈어요/.test(document.querySelector('.cs-resp').textContent));
        }
        await T.page.waitForFunction(() => [...document.querySelectorAll('#pSlides .ls-choices .ls-cnt')].map(e => e.textContent).join() === '1,1,0', null, { timeout: 15000 });
        assert.equal(await T.page.locator('#pSlides .ls-choices li.ok').count(), 0, '풀이 전 정답 없음');
        if (process.env.IG_SHOTS) { await T.page.screenshot({ path: process.env.IG_SHOTS + '/ig-look-proj.png' }); await Tb.page.screenshot({ path: process.env.IG_SHOTS + '/ig-look-tab.png' }); }
        await T.page.keyboard.press('ArrowRight');
        await T.page.waitForSelector('#pSlides .ls-choices li.ok');
        assert.match(await T.page.textContent('#pSlides .ls-choices li.ok'), /밀려 나온다 \(부피 커짐\) ✅/);
        // 1차시 장 풀이를 모두 열면 학생 화면 목표·이론 답이 열림 (2차시 답은 그대로 가림)
        const open = () => app.db.docs.get('labClasses/' + cls.space).lessonOpen || [];
        for (let n = 0; n < 30 && !KEYS1.every(k => open().includes(k)); n++) {
            await T.page.keyboard.press('ArrowRight');
            await T.page.waitForTimeout(200);
            const ask = T.page.locator('#pAsk:not([hidden]) button, .ct-ask:not([hidden]) button.good').first();
            if (await ask.count()) await ask.click().catch(() => {});
        }
        assert.deepEqual(KEYS1.filter(k => !open().includes(k)), [], '1차시 장 풀이를 모두 열면');
        for (const P of [L, Tb]) await waitHidden(P.page, KEYS.filter(k => !KEYS1.includes(k)));
        if (process.env.IG_SHOTS) await T.page.screenshot({ path: process.env.IG_SHOTS + '/ig-zero-proj.png' });
        assert.equal(await Tb.page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, '태블릿 가로 스크롤 없음');
        assert.deepEqual(L.errors, []); assert.deepEqual(Tb.errors, []); assert.deepEqual(T.errors, []);
    } finally {
        await browser.close();
    }
});
