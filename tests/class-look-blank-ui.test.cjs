// 👀 앞 화면을 보는 장에서는 학생 화면을 비움 (2026-12-23 선생님 '앞을 보라고 할때는 화면에 아무것도 표시 안되게') — Playwright, 가짜 저장소
//  조·번호를 고르기 전에는 고르는 화면(class-choose-first-ui) → 고르면 비움 · 눌러도 뒤 화면에 닿지 않음 · ✍️ 내 화면 장이면 쓰던 글까지 그대로 돌아옴
//  · 설명을 닫거나 수업을 마치면 돌아옴 · 발표 보기 옆 학생 화면도 같음
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { loadLabStore } = require('./fake-lab-store.cjs');
let chromium = null, devices = null; try { ({ chromium, devices } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const ROOT = path.join(__dirname, '..'), ORIGIN = 'https://lab.test', SHOTS = process.env.LOOK_SHOTS || '';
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

// 화면에 실제로 보이는 글 (덮인 것·숨긴 것 빼고): 여러 자리에서 맨 위에 있는 것이 모두 안내인가
const top = p => p.evaluate(() => {
    const out = new Set();
    for (let x = 0.05; x < 1; x += 0.15) for (let y = 0.03; y < 1; y += 0.1) { const e = document.elementFromPoint(innerWidth * x, innerHeight * y); out.add(e && e.closest('.cs-look-band') ? 'band' : (e ? e.tagName + '.' + e.className : 'none')); }
    return [...out];
});
const blank = (p, on) => p.waitForFunction(v => document.documentElement.classList.contains('cs-blank') === v, on, { timeout: 15000 });

for (const [exp, page, say] of [['planck', 'planck-led', '앞 화면을 봐요'], ['training', 'training', '전자칠판을 봐 주세요']]) {
    test(exp + ': 앞을 보는 장 = 학생 화면에 안내 한마디만, 내 화면 장이면 그대로 돌아옴', { skip: !chromium && 'playwright 없음', timeout: 180000 }, async () => {
        const app = loadLabStore(), browser = await chromium.launch();
        try {
            for (const [dev, opt] of [['폰', devices['iPhone 13']], ['노트북', { viewport: { width: 1366, height: 768 } }]]) {
                const cls = await app.post({ action: 'createClass', ban: 1, nStudents: 4, groupSize: 2, exp });
                const lesson = (mode, on) => app.post({ action: 'classLesson', space: cls.space, classCode: cls.classCode, lesson: { on: on !== false, stage: exp === 'planck' ? 'purpose' : 'intro', i: 0, key: 'x-' + mode, mode } });
                const { page: p, errors } = await newPage(browser, app, opt);
                await lesson('look');
                await p.goto(ORIGIN + '/projects/' + page + '.html?c=' + cls.classCode + '&s=' + cls.space);
                await p.waitForSelector('.cs-look-band:not([hidden])', { state: 'attached', timeout: 15000 });
                assert.equal(await p.evaluate(() => document.documentElement.classList.contains('cs-blank')), false, dev + ': 조·번호를 고르기 전에는 비우지 않음');
                await p.selectOption('#cs-cjo', '1'); await p.selectOption('#cs-cnum', '1'); await p.click('#cs-cjoin');
                await blank(p, true);
                assert.deepEqual(await top(p), ['band'], dev + ': 안내 말고 보이는 것 없음');
                assert.equal((await p.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').trim(), '👀 ' + say, dev);
                if (SHOTS) await p.screenshot({ path: SHOTS + '/' + exp + '-' + dev + '-앞을-보는-장.png' });
                // 키보드로도 뒤 화면에 닿지 않음
                await p.keyboard.press('Tab'); await p.keyboard.press('Tab');
                assert.equal(await p.evaluate(() => { const a = document.activeElement; return !a || a === document.body || a === document.documentElement; }), true, dev + ': 뒤 단추로 가지 않음');
                // ✍️ 내 화면 장 → 돌아옴, 쓰던 글·내려 보던 자리는 앞을 봤다 와도 그대로
                await lesson('phone'); await blank(p, false);
                assert.equal(await p.isVisible('nav.steps'), true, dev + ': 단계 탭이 돌아옴');
                await p.evaluate(() => { const t = document.createElement('textarea'); t.id = 'my-note'; document.querySelector('main, .wrap, body').appendChild(t); t.value = '쓰던 글'; document.documentElement.style.minHeight = '3000px'; window.scrollTo(0, 300); });
                await p.waitForTimeout(400);   // 내려 읽으면 ✍️ 띠가 얇아지며 자리가 조금 밀림 → 자리 잡은 뒤에 잼
                const y = await p.evaluate(() => scrollY);
                await lesson('look'); await blank(p, true);
                await lesson('phone'); await blank(p, false);
                await p.waitForTimeout(400);
                assert.equal(await p.inputValue('#my-note'), '쓰던 글', dev);
                const y2 = await p.evaluate(() => scrollY); assert.ok(Math.abs(y2 - y) <= 2, dev + ': 보던 자리 ' + y + ' → ' + y2);
                if (SHOTS) await p.screenshot({ path: SHOTS + '/' + exp + '-' + dev + '-내-화면-장.png' });
                // 설명을 닫으면 돌아옴
                await lesson('look'); await blank(p, true);
                await lesson('look', false); await blank(p, false);
                // 앞을 보는 장에서 수업을 마쳐도 화면이 빈 채로 남지 않음
                await lesson('look'); await blank(p, true);
                await app.post({ action: 'classDone', space: cls.space, classCode: cls.classCode, done: true });
                await p.waitForSelector('#cs-done-band:not([hidden])', { timeout: 15000 }); await blank(p, false);
                assert.deepEqual(errors, []);
                await p.context().close();
            }
        } finally { await browser.close(); }
    });
}
