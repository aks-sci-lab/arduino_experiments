// 수업 띠 '✍️ 내 화면에서 해요' 가 안내 줄을 가리지 않게 (2026-12-09 전자기 유도 가상 수업 남은 것, js/class-share.js bandFit·bandSlim)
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


test('✍️ 띠: 넘어간 줄을 덮지 않음 · 내려 읽으면 얇게 · 맨 위면 다시 크게 · 화면 돌려도 탭이 띠 아래', { skip: !chromium && 'playwright 없음', timeout: 180000 }, async () => {
    const app = loadLabStore();
    const browser = await chromium.launch();
    try {
        const cls = await app.post({ action: 'createClass', ban: 2, nStudents: 4, groupSize: 2, exp: 'eminduction' });
        const url = ORIGIN + '/projects/em-induction.html?c=' + cls.classCode + '&s=' + cls.space;
        for (const opt of [devices['Galaxy Tab S4'], { viewport: { width: 1366, height: 768 } }]) {
            const P = await newPage(browser, app, opt);
            const p = P.page;
            await p.goto(url);
            await p.waitForSelector('#cs-cpick:not([hidden])');
            await p.selectOption('#cs-cjo', '1'); await p.selectOption('#cs-cnum', '1'); await p.click('#cs-cjoin');
            await p.waitForSelector('.cs-chip:visible, #cs-cjoined:visible');
            await app.post({ action: 'classLesson', space: cls.space, classCode: cls.classCode, lesson: { on: true, stage: 'result', i: 0, key: 'em-x', mode: 'phone' } });
            await p.waitForSelector('.cs-look-band.phone:not([hidden])', { timeout: 15000 });
            await p.click('nav.steps button[data-step="procedure"]');
            const vc = p.locator('.rai-inline.rai-vc:not([hidden])').first();
            await vc.locator('input[data-vc="change"]').first().check();
            await vc.locator('input[data-vc="val1"]').fill('5 cm'); await vc.locator('input[data-vc="val2"]').fill('30 cm');
            await vc.locator('input[data-vc="predict"]').first().check();
            await p.click('nav.steps button[data-step="result"]');
            await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(300);
            const cover = () => p.evaluate(() => {
                const b = document.querySelector('.cs-look-band').getBoundingClientRect(), n = document.querySelector('nav.steps').getBoundingClientRect();
                return { band: Math.round(b.height), bottom: Math.max(b.bottom, n.bottom), navTop: n.top, slim: document.querySelector('.cs-look-band').classList.contains('slim') };
            });
            const full = await cover();
            assert.equal(full.slim, false, '맨 위에서는 크게');
            // 안내 줄로 넘어가면(scrollIntoView) 띠·단계 탭 아래에서 멈춤
            await p.evaluate(() => { document.documentElement.style.minHeight = '4000px'; document.getElementById('viewTitle').closest('.step-panel').style.paddingTop = '240px'; document.getElementById('viewTitle').scrollIntoView(); });
            await p.waitForTimeout(300);
            const c = await cover();
            const top = await p.evaluate(() => document.getElementById('viewTitle').getBoundingClientRect().top);
            assert.ok(top >= c.bottom - 1, '안내 줄 ' + top + ' 이 띠·탭(' + c.bottom + ') 아래');
            assert.equal(c.slim, true, '내려 읽는 동안 얇게');
            assert.ok(c.band < full.band, '얇은 띠 ' + c.band + ' < ' + full.band);
            assert.ok(Math.abs(c.navTop - c.band) <= 1, '단계 탭이 띠 바로 아래');
            await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(300);
            assert.equal((await cover()).slim, false, '맨 위로 오면 다시 크게');
            // 👀 앞 화면을 보는 장은 화면을 비움 → ✍️ 장으로 돌아오면 다시 띠
            await app.post({ action: 'classLesson', space: cls.space, classCode: cls.classCode, lesson: { on: true, stage: 'result', i: 1, key: 'em-y', mode: 'look' } });
            await p.waitForSelector('.cs-look-band:not(.phone):not([hidden])', { timeout: 15000 });
            await p.waitForFunction(() => document.documentElement.classList.contains('cs-blank'));
            assert.equal((await cover()).slim, false);
            assert.equal((await cover()).band, await p.evaluate(() => innerHeight), '앞을 보는 장은 화면을 모두 덮음 (2026-12-23)');
            await app.post({ action: 'classLesson', space: cls.space, classCode: cls.classCode, lesson: { on: true, stage: 'result', i: 0, key: 'em-x', mode: 'phone' } });
            await p.waitForFunction(() => !document.documentElement.classList.contains('cs-blank'), null, { timeout: 15000 });
            await p.evaluate(() => window.scrollTo(0, 500)); await p.waitForTimeout(300);   // 수업 띠가 단추로 줄어 화면이 짧아짐(2026-12-28) → 본문 안에서 재게
            // 좁은 화면으로 돌려 띠가 두 줄이 되어도 단계 탭은 띠 바로 아래 (높이를 다시 잼)
            await p.setViewportSize({ width: 360, height: 740 }); await p.waitForTimeout(400);
            const r = await cover();
            assert.ok(Math.abs(r.navTop - r.band) <= 1, '돌린 뒤 탭 ' + r.navTop + ' / 띠 ' + r.band);
            assert.deepEqual(P.errors, []);
            await p.context().close();
        }
    } finally {
        await browser.close();
    }
});
