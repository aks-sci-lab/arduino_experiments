// 스마트폰 진자 — 🎬 설명 장(js/lesson-content/pendulum.js) 분량·응답 물음, 학생 화면 답 가리기 (2026-12-09 '다른 실험도 진행')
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

const KEYS = ['pd-purpose', 'pd-d', 'pd-sq', 'pd-slope'];
const hiddenMap = pg => pg.evaluate(keys => Object.fromEntries(keys.map(k => {
    const els = [...document.querySelectorAll('[data-lesson-answer="' + k + '"]')];
    return [k, els.length ? els.every(e => e.classList.contains('cs-ans-hide')) : null];
})), KEYS);
const waitHidden = (pg, hid) => pg.waitForFunction(([keys, hid]) => keys.every(k => {
    const els = [...document.querySelectorAll('[data-lesson-answer="' + k + '"]')];
    return els.length && els.every(e => e.classList.contains('cs-ans-hide') === hid.includes(k));
}), [KEYS, hid], { timeout: 15000 });
const title = pg => pg.evaluate(() => { const s = document.querySelector('#presentPane.ls-on #pSlides .ls-title'); return s ? s.textContent : ''; });

test('진자 설명 장: 4차시 분량 · 80자 · 응답 물음 · 학생 화면 key 짝', () => {
    const { key, lesson } = require('../js/lesson-content/pendulum.js');
    assert.equal(key, 'pendulum');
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
    const LS = require('../js/lesson-slides.js').LessonSlides;
    const resp = all.filter(s => s.resp);
    assert.ok(resp.length >= 2 && resp.length <= 5, '응답 물음 ' + resp.length);
    resp.forEach(s => { assert.match(s.key, /^my-pd-/); const q = LS.respQ(s); assert.ok(q && !('answer' in q), s.title); assert.equal(s.mode, 'phone'); });
    // 같은 것을 두 번 묻지 않기: 변인 카드 예측(L ↔ T 방향)은 vars 장 하나에만
    assert.equal(all.filter(s => /예상|예측/.test(s.ask || '')).length, 0);
    const page = fs.readFileSync(path.join(ROOT, 'projects', 'pendulum-report.html'), 'utf8');
    const keys = new Set(all.map(s => s.key).filter(k => k && !/^my-/.test(k)));
    for (const k of KEYS) { assert.ok(keys.has(k), k + ' 장'); assert.match(page, new RegExp('data-lesson-answer="' + k + '"')); }
});

test('진자 수업: 발표 보기 설명 장 → 응답 모음 → 풀이를 열면 학생 화면 답이 열림', { skip: !chromium && 'playwright 없음', timeout: 240000 }, async () => {
    const app = loadLabStore();
    const browser = await chromium.launch();
    try {
        const cls = await app.post({ action: 'createClass', ban: 2, nStudents: 4, groupSize: 2, exp: 'pendulum', stage: 1 });
        assert.equal(cls.ok, true, cls.error);
        const url = ORIGIN + '/projects/pendulum-report.html?c=' + cls.classCode + '&s=' + cls.space;
        const join = async (P, jo, num) => {
            await P.page.goto(url);
            await P.page.waitForSelector('#cs-cpick:not([hidden])');
            await P.page.selectOption('#cs-cjo', String(jo)); await P.page.selectOption('#cs-cnum', String(num)); await P.page.click('#cs-cjoin');
            await P.page.waitForSelector('#cs-cjoined:not([hidden])');
        };
        const L = await newPage(browser, app);
        await join(L, 1, 1);
        assert.deepEqual(Object.values(await hiddenMap(L.page)), [false, false, false, false], '설명 전에는 다 보임');
        const B = await newPage(browser, app, devices['Galaxy Tab S4']);
        await join(B, 2, 1);

        const T = await newPage(browser, app, { viewport: { width: 1920, height: 1080 } }, true);
        await T.page.goto(ORIGIN + '/projects/class-teacher.html#class=' + cls.space + '&view=present');
        await T.page.waitForFunction(() => document.querySelector('#presentPane.ls-on #pSlides .ls-choices'), null, { timeout: 20000 });
        assert.match(await title(T.page), /빨리 왕복/);
        for (const P of [L, B]) await waitHidden(P.page, KEYS);
        // 노트북·태블릿 답 칸 → 거의 같다 · 무거운 추
        for (const [P, ch] of [[B, 2], [L, 0]]) {
            await P.page.waitForSelector('.cs-resp:not([hidden]) .cs-resp-choices button', { timeout: 15000 });
            assert.match(await P.page.textContent('.cs-resp-q'), /주기/);
            await P.page.click('.cs-resp-choices button[data-ch="' + ch + '"]');
            await P.page.waitForFunction(() => /보냈어요/.test(document.querySelector('.cs-resp').textContent));
        }
        await T.page.waitForFunction(() => [...document.querySelectorAll('#pSlides .ls-choices .ls-cnt')].map(e => e.textContent).join() === '1,0,1', null, { timeout: 15000 });
        assert.equal(await T.page.locator('#pSlides .ls-choices li.ok').count(), 0, '풀이 전 정답 없음');
        if (process.env.PD_SHOTS) { await T.page.screenshot({ path: process.env.PD_SHOTS + '/pd-look-proj.png' }); await B.page.screenshot({ path: process.env.PD_SHOTS + '/pd-look-tab.png' }); }
        await T.page.keyboard.press('ArrowRight');
        await T.page.waitForSelector('#pSlides .ls-choices li.ok');
        assert.match(await T.page.textContent('#pSlides .ls-choices li.ok'), /거의 같다 ✅/);
        // 전자칠판 손가락: 왼쪽으로 밀어 → 오늘 알아낼 것 → 풀이 → 1 목적 글 열림
        await T.page.evaluate(() => {
            const d = document.getElementById('pSlides'), r = d.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 3;
            const ev = (t, cx) => d.dispatchEvent(new PointerEvent(t, { pointerId: 7, pointerType: 'touch', clientX: cx, clientY: y, bubbles: true }));
            ev('pointerdown', x); ev('pointerup', x - 200);
        });
        await T.page.waitForFunction(() => /오늘 알아낼 것/.test(document.querySelector('#pSlides .ls-title').textContent));
        await T.page.keyboard.press('ArrowRight');
        for (const P of [L, B]) await waitHidden(P.page, KEYS.filter(k => k !== 'pd-purpose'));
        // 이론 장까지 (1 단계만 연 수업: 목적 마지막 장 다음은 '열까요?' → 확인)
        const open = () => app.db.docs.get('labClasses/' + cls.space).lessonOpen || [];
        for (let n = 0; n < 30 && !KEYS.every(k => open().includes(k)); n++) {
            await T.page.keyboard.press('ArrowRight');
            await T.page.waitForTimeout(200);
            const ask = T.page.locator('#pAsk:not([hidden]) button, .ct-ask:not([hidden]) button.good').first();
            if (await ask.count()) await ask.click().catch(() => {});
        }
        assert.deepEqual(KEYS.filter(k => !open().includes(k)), [], '1차시 장 풀이를 모두 열면');
        for (const P of [L, B]) await waitHidden(P.page, []);
        if (process.env.PD_SHOTS) { await T.page.screenshot({ path: process.env.PD_SHOTS + '/pd-theory-proj.png' }); await B.page.screenshot({ path: process.env.PD_SHOTS + '/pd-theory-tab.png' }); }
        assert.equal(await B.page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, '태블릿 가로 스크롤 없음');
        assert.deepEqual(L.errors, []); assert.deepEqual(B.errors, []); assert.deepEqual(T.errors, []);
    } finally {
        await browser.close();
    }
});

// 가상 수업(2026-12-09) 뒤 고침: 튀는 측정 ⚠ · 서로 다른 길이 가짓수 · 길이 하나로 진폭만 바꾼 조
test('진자 분석 계산: 튀는 측정 · 가장 먼 점 · 길이 가짓수 · 같은 길이 견주기', () => {
    const PM = require('../js/pendulum-math.js');
    const T = (l, a) => 2 * Math.PI * Math.sqrt((l + 0.07) / 9.8) * (1 + Math.pow(a * Math.PI / 180, 2) / 16);
    const clean = [0.5, 0.7, 0.9, 1.1].map((L, i) => ({ id: 'a' + i, L, T: T(L, 6), Tstd: 0.006, amplitude: 6 }));
    assert.deepEqual(PM.shakyRows(clean), []);
    assert.equal(PM.farPoint(clean, PM.fitT2L(clean)), null, '깨끗한 자료는 ⚠ 없음');
    const spun = clean.map(p => p.id === 'a2' ? Object.assign({}, p, { Tstd: 0.09 }) : p);
    assert.deepEqual(PM.shakyRows(spun), ['a2']);
    const wrongL = clean.map(p => p.id === 'a3' ? Object.assign({}, p, { L: 1.15 }) : p);
    const far = PM.farPoint(wrongL, PM.fitT2L(wrongL));
    assert.equal(far && far.id, 'a3'); assert.equal(far.above, false);
    assert.equal(PM.lengthKinds([{ L: 0.7 }, { L: 0.7 }, { L: 0.9 }]), 2);
    const amp = [5, 10, 20, 30].map((a, i) => ({ id: 'b' + i, L: 0.8, T: T(0.8, a), Tstd: 0.006, amplitude: a }));
    const c = PM.compareSameL(amp);
    assert.equal(c.by, 'amp'); assert.equal(c.rows.length, 4); assert.equal(c.differ, true, '30° 는 흔들림보다 길어짐');
    const small = [5, 8].map((a, i) => ({ id: 'c' + i, L: 0.8, T: T(0.8, a), Tstd: 0.006, amplitude: a }));
    assert.equal(PM.compareSameL(small).differ, false, '5°·8° 는 거의 같음');
    assert.equal(PM.compareSameL(clean), null, '길이가 여럿이면 견주기 안 함');
});

test('진자 분석 화면: 튀는 측정 ⚠ · 직선에서 가장 먼 점 · 길이 가짓수', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const app = loadLabStore();
    const browser = await chromium.launch();
    try {
        const P = await newPage(browser, app, devices['Galaxy Tab S4']);
        const p = P.page;
        await p.goto(ORIGIN + '/projects/pendulum-report.html#step-5');
        await p.waitForSelector('#mTable');
        const add = async (L, Tm, S) => { await p.fill('#mL', String(L)); await p.fill('#mT', String(Tm)); await p.fill('#mS', String(S)); await p.click('#btnManual'); };
        await p.evaluate(() => { const d = document.querySelector('.pd-import details'); if (d) d.open = true; });
        await add(0.5, 1.5146, 0.006); await add(0.6, 1.6440, 0.006); await add(0.7, 1.7700, 0.006); await add(0.9, 1.9960, 0.09); await add(1.15, 2.1707, 0.006);
        assert.equal(await p.locator('#mTable tr.warn').count(), 1, '표준편차 큰 줄');
        assert.match(await p.textContent('#fitBrief'), /서로 다른 길이 5가지.*튀는 측정/);
        await p.click('nav.steps button[data-step="result"]');
        assert.match(await p.textContent('#fitBox'), /L = 1\.150 m 점이 직선에서 가장 멀어요/);
        assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
        assert.deepEqual(P.errors, []);
    } finally {
        await browser.close();
    }
});
