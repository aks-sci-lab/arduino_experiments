// 전자기 유도 — 🎬 설명 장(js/lesson-content/eminduction.js) 분량·응답 물음, 학생 화면 답 가리기 (2026-12-09 '다른 실험도 진행', 플랑크 PR #234 틀)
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

const KEYS = ['em-purpose', 'em-faraday', 'em-lenz', 'em-area', 'em-shunt'];
const hiddenMap = pg => pg.evaluate(keys => Object.fromEntries(keys.map(k => {
    const els = [...document.querySelectorAll('[data-lesson-answer="' + k + '"]')];
    return [k, els.length ? els.every(e => e.classList.contains('cs-ans-hide')) : null];
})), KEYS);
const waitHidden = (pg, hid) => pg.waitForFunction(([keys, hid]) => keys.every(k => {
    const els = [...document.querySelectorAll('[data-lesson-answer="' + k + '"]')];
    return els.length && els.every(e => e.classList.contains('cs-ans-hide') === hid.includes(k));
}), [KEYS, hid], { timeout: 15000 });
const title = pg => pg.evaluate(() => { const s = document.querySelector('#presentPane.ls-on #pSlides .ls-title'); return s ? s.textContent : ''; });

test('전자기 유도 설명 장: 4차시 분량 · 80자 · 응답 물음 · 학생 화면 key 짝', () => {
    const { key, lesson } = require('../js/lesson-content/eminduction.js');
    assert.equal(key, 'eminduction');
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
    const keys = all.map(s => s.key).filter(Boolean);
    assert.equal(new Set(keys).size, keys.length, 'key 겹침 없음');
    // 응답 물음(my-em-…): 2~5개, 띄우면 학생에게 가는 물음(정답 빠짐)
    const LS = require('../js/lesson-slides.js').LessonSlides;
    const resp = all.filter(s => s.resp);
    assert.ok(resp.length >= 2 && resp.length <= 5, '응답 물음 ' + resp.length);
    resp.forEach(s => { assert.match(s.key, /^my-em-[a-z0-9-]+$/); const q = LS.respQ(s); assert.ok(q && !('answer' in q), s.title); assert.equal(s.mode, 'phone'); });
    // 같은 것을 두 번 묻지 않기: 빠르기 ↔ 봉우리 예상은 변인 카드(vars) 하나에만
    assert.equal(all.filter(s => /예상|예측/.test(s.ask || '')).length, 0);
    assert.equal(all.filter(s => s.kind === 'vars').length, 1);
    // 학생 화면 답 가리기 key 짝
    const page = fs.readFileSync(path.join(ROOT, 'projects', 'em-induction.html'), 'utf8');
    const own = new Set(keys.filter(k => !/^my-/.test(k)));
    for (const k of KEYS) { assert.ok(own.has(k), k + ' 장'); assert.match(page, new RegExp('data-lesson-answer="' + k + '"')); }
    assert.match(page, /<script src="\.\.\/js\/class-share\.js">/);
});

test('전자기 유도 수업: 발표 보기 설명 장 → 응답 모음 → 풀이를 열면 학생 화면 답이 열림', { skip: !chromium && 'playwright 없음', timeout: 240000 }, async () => {
    const app = loadLabStore();
    const browser = await chromium.launch();
    try {
        const cls = await app.post({ action: 'createClass', ban: 2, nStudents: 4, groupSize: 2, exp: 'eminduction', stage: 1 });
        assert.equal(cls.ok, true, cls.error);
        const url = ORIGIN + '/projects/em-induction.html?c=' + cls.classCode + '&s=' + cls.space;
        const join = async (P, jo, num) => {
            await P.page.goto(url);
            await P.page.waitForSelector('#cs-cpick:not([hidden])');
            await P.page.selectOption('#cs-cjo', String(jo)); await P.page.selectOption('#cs-cnum', String(num)); await P.page.click('#cs-cjoin');
            await P.page.waitForSelector('.cs-chip:visible, #cs-cjoined:visible');
        };
        const L = await newPage(browser, app);
        await join(L, 1, 1);
        assert.ok(Object.values(await hiddenMap(L.page)).every(v => v === true), '발표 보기를 시작하기 전에도 가림 (2026-12-28)');
        const S = await newPage(browser, app, devices['Galaxy Tab S4']);
        await join(S, 2, 1);

        const T = await newPage(browser, app, { viewport: { width: 1920, height: 1080 } }, true);
        await T.page.goto(ORIGIN + '/projects/class-teacher.html#class=' + cls.space + '&view=present');
        await T.page.waitForFunction(() => document.querySelector('#presentPane.ls-on #pSlides .ls-choices'), null, { timeout: 20000 });
        assert.match(await title(T.page), /건전지 없이 전류가/);
        for (const P of [L, S]) await waitHidden(P.page, KEYS);
        for (const [P, ch] of [[S, 1], [L, 0]]) {
            await P.page.waitForSelector('.cs-resp:not([hidden]) .cs-resp-choices button', { timeout: 15000 });
            assert.match(await P.page.textContent('.cs-resp-q'), /바늘/);
            await P.page.click('.cs-resp-choices button[data-ch="' + ch + '"]');
            await P.page.waitForFunction(() => /보냄/.test(document.querySelector('.cs-resp').textContent));
        }
        await T.page.waitForFunction(() => [...document.querySelectorAll('#pSlides .ls-choices .ls-cnt')].map(e => e.textContent).join() === '1,1,0', null, { timeout: 15000 });
        assert.equal(await T.page.locator('#pSlides .ls-choices li.ok').count(), 0, '풀이 전 정답 없음');
        if (process.env.EM_SHOTS) await T.page.screenshot({ path: process.env.EM_SHOTS + '/em-look-proj.png' });
        await T.page.keyboard.press('ArrowRight');
        await T.page.waitForSelector('#pSlides .ls-choices li.ok');
        assert.match(await T.page.textContent('#pSlides .ls-choices li.ok'), /0 으로 ✅/);
        // 1차시 장 풀이를 모두 열면 (목적 마지막 장 다음은 '열까요?' → 확인)
        const open = () => app.db.docs.get('labClasses/' + cls.space).lessonOpen || [];
        const first = KEYS.filter(k => k !== 'em-shunt');
        for (let n = 0; n < 30 && !first.every(k => open().includes(k)); n++) {
            await T.page.keyboard.press('ArrowRight');
            await T.page.waitForTimeout(200);
            const ask = T.page.locator('#pOpenPop .kit-btn.primary').first();
            if (await ask.count()) await ask.click().catch(() => {});
        }
        assert.deepEqual(first.filter(k => !open().includes(k)), [], '1차시 장 풀이를 모두 열면');
        for (const P of [L, S]) await waitHidden(P.page, ['em-shunt']);
        if (process.env.EM_SHOTS) await T.page.screenshot({ path: process.env.EM_SHOTS + '/em-theory-proj.png' });
        for (const P of [L, S]) assert.equal(await P.page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, '가로 스크롤 없음');
        assert.deepEqual(L.errors, []); assert.deepEqual(S.errors, []); assert.deepEqual(T.errors, []);
    } finally {
        await browser.close();
    }
});

test('개발자 모드: 전자기 유도 예시 수업 발표 보기', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const browser = await chromium.launch();
    try {
        const T = await newPage(browser, loadLabStore(), { viewport: { width: 1920, height: 1080 } });
        await T.page.goto(ORIGIN + '/projects/class-teacher.html?demo=1#class=cdemoeminduction00000000&view=present');
        await T.page.waitForFunction(() => /건전지 없이 전류가/.test((document.querySelector('#presentPane.ls-on #pSlides .ls-title') || {}).textContent || ''), null, { timeout: 20000 });
        assert.deepEqual(T.errors, []);
    } finally {
        await browser.close();
    }
});

// 가상 수업(2026-12-09) 뒤: 결과 표 들어갈 때·나올 때 |ΔΦ| 칸, 잘림·영점 안내, 태블릿 안내·시뮬레이션 높이
test('전자기 유도 가상 수업 뒤: |ΔΦ₊|·|ΔΦ₋| 칸 · 잘림·영점 안내 · 태블릿 시뮬레이션 높이', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const browser = await chromium.launch();
    try {
        const S = await newPage(browser, loadLabStore(), devices['Galaxy Tab S4']);
        const p = S.page;
        await p.goto(ORIGIN + '/projects/em-induction.html');
        await p.click('nav.steps button[data-step="procedure"]');
        const vc = p.locator('.rai-inline.rai-vc:not([hidden])').first();
        await vc.locator('input[data-vc="change"]').first().check();
        await vc.locator('input[data-vc="val1"]').fill('5 cm'); await vc.locator('input[data-vc="val2"]').fill('30 cm');
        await vc.locator('input[data-vc="predict"]').first().check();
        await p.click('nav.steps button[data-step="data"]');
        await p.waitForSelector('#tabletWarn', { state: 'visible', timeout: 5000 });
        await p.click('#btnDemo');
        await p.waitForSelector('#demoH:not([hidden])');
        const run = async (h, opt) => {
            opt = opt || {};
            if (opt.pga) await p.selectOption('#pga', opt.pga);
            await p.selectOption('#demoH', String(h));
            await p.waitForTimeout(1200);
            if (!opt.noZero) await p.click('#btnZero');
            await p.fill('#duration', '2');
            await p.click('#btnRec');
            await p.waitForFunction(() => /측정 시작/.test(document.getElementById('btnRec').textContent), null, { timeout: 10000 });
            await p.click('#btnSave');
        };
        await run(5);
        assert.equal(await p.$('#emCheck'), null, '깨끗한 측정은 안내 없음');
        await run(45);                         // 기본 ±256 mV → 잘림
        assert.match(await p.textContent('#emCheck'), /잘림/);
        await run(45, { pga: '3' });           // ±1.024 V
        assert.equal(await p.$('#emCheck'), null);
        await p.click('#btnDisconnect'); await p.click('#btnDemo'); await p.waitForTimeout(300);
        await run(15, { noZero: true });       // 영점 안 누름 → 1.2 mV 어긋남
        assert.match(await p.textContent('#emCheck'), /영점 보정/);
        // 결과 표: 들어갈 때·나올 때 |ΔΦ| 는 높이와 상관없이 비슷(N 200, 단자 전압이라 이상값 25 × 10/15 ≈ 16.7 µWb), 순 넓이는 0 근처.
        // 시뮬레이션에서는 들어갈 때·나올 때 봉우리가 조금 겹쳐 이상값보다 작게 5 cm ≈ 15.2, 45 cm ≈ 14.7 이 나온다(잡음에 따라 ±0.15).
        // 예전 기준 '16.7 ± 2' 는 45 cm 값이 아래 경계 14.7 에 딱 걸려 잡음에 따라 가끔 실패했다(따로 돌려도 8번에 2번)
        //  → 범위를 값에 맞게 13.7~17.7 로 옮기고, '높이가 달라도 비슷' 을 따로 본다.
        await p.click('nav.steps button[data-step="result"]');
        const head = await p.$$eval('#trials', t => [...t[0].closest('table').querySelectorAll('thead th')].map(h => h.textContent));
        const ip = head.findIndex(h => /들어갈 때/.test(h)), ineg = head.findIndex(h => /나올 때/.test(h));
        assert.ok(ip > 0 && ineg > 0);
        const rows = await p.$$eval('#trials tr', (rs, c) => rs.map(r => [+r.children[c[0]].textContent, +r.children[c[1]].textContent]), [ip, ineg]);
        const [a, , c] = rows;
        const near = x => x > 13.7 && x < 17.7;
        assert.ok(near(a[0]) && near(a[1]), '5 cm |ΔΦ| ' + a);
        assert.ok(near(c[0]) && near(c[1]), '45 cm (이득 넓힘) |ΔΦ| ' + c);
        assert.ok(Math.abs(a[0] - c[0]) < 1.5 && Math.abs(a[1] - c[1]) < 1.5, '높이가 달라도 |ΔΦ| 는 비슷 ' + a + ' / ' + c);
        assert.ok(rows[1][0] < c[0] - 0.5, '잘린 측정은 넓이가 작음 ' + rows[1]);
        assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
        assert.deepEqual(S.errors, []);
    } finally {
        await browser.close();
    }
});
