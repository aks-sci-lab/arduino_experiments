// LED 플랑크 상수 — 🧪 연습용 값 넣기 (장비 없이 화면 연습 · 교사 연수에서 '재지 않은 LED' 를 채워 h 까지 가 보기)
//   2026-12-28 사용자 '실험이 70퍼센트 분량을 차지하고 나머지는 인사이트' → 연수에서 플랑크 상수 값을 실제로 보게 하려고 만듦.
//   약속: 재지 않은 LED 만 채움(잰 값은 그대로) · 줄마다 🧪 · 6. 결과에 '실제 측정 결과로 쓰지 않기' · 되돌리기 · 브라우저 알림 창 안 씀.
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
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 1366, height: 768 } }, opt || {}));
    await ctx.route('**/*', async route => {
        const u = new URL(route.request().url());
        if (u.hostname === 'script.google.com') {
            const req = route.request();
            const body = req.method() === 'POST' ? await app.post(req.postData() || '{}') : await app.get(Object.fromEntries(u.searchParams));
            return route.fulfill({ contentType: 'application/json', body: JSON.stringify(body), headers: { 'access-control-allow-origin': '*' } });
        }
        if (u.origin !== ORIGIN) return route.fulfill({ contentType: 'application/javascript', body: /qrcode/.test(u.pathname) ? QR : '' });
        const file = path.join(ROOT, decodeURIComponent(u.pathname));
        if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: '' });
        return route.fulfill({ contentType: TYPES[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
    });
    await ctx.addInitScript(t => {
        window.LAB_STORE_FAKE_URL = 'https://script.google.com/macros/s/FAKE_LAB_STORE/exec';
        try { localStorage.setItem('lab-flow', 'report'); if (t) localStorage.setItem('lab-store:fake-user', JSON.stringify({ uid: 'teacher-1', google: true, teacher: true })); } catch (e) { /* 무시 */ }
    }, !!teacher);
    const page = await ctx.newPage();
    const errors = [], dialogs = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', d => { dialogs.push(d.message()); d.accept(); });
    return { page, errors, dialogs, ctx };
}

// 수업 없이 연 화면: 4. 과정의 변인 카드를 채워야 5. 데이터가 열린다
async function openData(page) {
    await page.goto(ORIGIN + '/projects/planck-led.html');
    await page.waitForSelector('nav.steps button[data-step="procedure"]');
    await page.click('nav.steps button[data-step="procedure"]');
    await page.locator('input[data-vc="change"]').first().check();
    await page.locator('input[data-vc="val1"]').first().fill('빨강');
    await page.locator('input[data-vc="val2"]').first().fill('파랑');
    await page.locator('input[data-vc="predict"]').first().check();
    await page.click('nav.steps button[data-step="data"]');
    await page.waitForSelector('section[data-step="data"]:not([hidden]) #btn-add-iv');
}
const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('planck-led-v1')).leds.map(l => ({ name: l.name, on: l.on, n: l.iv.length, sim: l.iv.filter(p => p.src === 'sim').length })));
const noticeText = page => page.evaluate(() => [...document.querySelectorAll('.kit-notice')].map(e => e.innerText.replace(/\s+/g, ' ')).join(' | '));

test('연습용 값 넣기: 재지 않은 LED 다섯 개에 8점씩 · 🧪 표시 · h 까지 계산 · 되돌리기', { skip: !chromium && 'Playwright 없음' }, async () => {
    const browser = await chromium.launch();
    try {
        const { page, errors, dialogs } = await newPage(browser, loadLabStore());
        await openData(page);
        // 접힌 칸 — 펼치기 전에는 단추가 안 보이고, 측정 칸을 밀어내지 않는다
        assert.equal(await page.locator('#btn-sim').isVisible(), false);
        await page.locator('#pk-more > summary').click();
        const box = await page.locator('#btn-sim').boundingBox();
        assert.ok(box.height >= 44, '단추 높이 ' + box.height);
        await page.locator('#btn-sim').click();
        await page.waitForFunction(() => document.querySelectorAll('#meas-body tr').length === 8);
        assert.deepEqual((await stored(page)).filter(l => l.on).map(l => [l.n, l.sim]), [[8, 8], [8, 8], [8, 8], [8, 8], [8, 8]]);
        assert.deepEqual((await stored(page)).filter(l => !l.on).map(l => l.n), [0, 0], '안 쓰는 LED 는 그대로');
        const rows = await page.evaluate(() => [...document.querySelectorAll('#meas-body tr')].map(tr => tr.innerText.replace(/\s+/g, ' ')));
        assert.ok(rows.every(r => r.includes('🧪')), rows.join(' / '));
        assert.equal(await page.locator('#sim-note').isVisible(), true);
        assert.match(await page.locator('#thr-out').innerText(), /문턱 전압 V₀ = \d\.\d{3} V/);
        assert.match(await noticeText(page), /LED 5개에 연습용 값을 8점씩 넣음/);

        // 한 번 더 눌러도 겹쳐 들어가지 않는다
        await page.locator('#btn-sim').click();
        await page.waitForFunction(() => /넣을 LED 가 없음/.test(document.body.innerText));
        assert.deepEqual((await stored(page)).filter(l => l.on).map(l => l.n), [8, 8, 8, 8, 8]);

        // 6. 결과: h 가 나오고, 연습용 값임을 알린다
        await page.click('nav.steps button[data-step="result"]');
        await page.waitForFunction(() => /플랑크 상수 h/.test(document.getElementById('results').innerText));
        const res = await page.evaluate(() => ({ r: document.getElementById('results').innerText.replace(/\s+/g, ' '), v: document.getElementById('verdict').innerText.replace(/\s+/g, ' '), names: [...document.querySelectorAll('#sum-body tr td:first-child')].map(td => td.innerText.trim()) }));
        const m = /기준값과 차이\s*\+?(-?[\d.]+) %/.exec(res.r);
        assert.ok(m && Number(m[1]) > 3 && Number(m[1]) < 22, res.r);
        assert.match(res.v, /🧪 연습용 값이 들어간 LED 가 있음 — 실제 측정 결과로 쓰지 않기/);
        assert.ok(res.names.every(n => n.includes('🧪')), res.names.join(','));
        // 7. 결론 요약도 '측정하지 않음' 이 아니라 값이 보인다
        await page.click('nav.steps button[data-step="conclusion"]');
        await page.waitForFunction(() => /전류 기준 \(본 실험\) \(LED 5개\)/.test(document.getElementById('concl-sum').innerText));

        // 되돌리기: 방금 넣은 연습용 값만 지운다
        await page.click('nav.steps button[data-step="data"]');
        await page.locator('#btn-clear-led').scrollIntoViewIfNeeded();
        await page.evaluate(() => { JSON.parse(localStorage.getItem('planck-led-v1')); });
        // 값을 지우고 다시 넣은 뒤 알림의 '되돌리기'
        await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('planck-led-v1')); s.leds.forEach(l => { l.iv = []; }); localStorage.setItem('planck-led-v1', JSON.stringify(s)); });
        await page.reload();
        await page.waitForSelector('section[data-step="data"]:not([hidden]) #btn-add-iv');
        await page.locator('#pk-more > summary').click();
        await page.locator('#btn-sim').click();
        await page.waitForFunction(() => document.querySelectorAll('#meas-body tr').length === 8);
        await page.locator('.kit-notice button', { hasText: '되돌리기' }).last().click();
        await page.waitForFunction(() => document.querySelectorAll('#meas-body tr').length === 0);
        assert.deepEqual((await stored(page)).map(l => l.n), [0, 0, 0, 0, 0, 0, 0]);
        assert.equal(await page.locator('#sim-note').isVisible(), false);

        assert.deepEqual(dialogs, [], '브라우저 알림 창을 쓰지 않음');
        assert.deepEqual(errors, []);
    } finally { await browser.close(); }
});

test('연습용 값 넣기: 손으로 잰 LED 는 그대로 두고 나머지만 채움 · 폰 폭에서도 가로로 넘치지 않음', { skip: !chromium && 'Playwright 없음' }, async () => {
    const browser = await chromium.launch();
    try {
        const { page, errors, dialogs } = await newPage(browser, loadLabStore(), devices['iPhone 13']);
        await openData(page);
        // 빨강을 손으로 두 점 잰다
        for (const [v, vr] of [['1.95', '0.40'], ['2.10', '1.10']]) {
            await page.fill('#in-v', v); await page.fill('#in-vr', vr); await page.click('#btn-add-iv');
        }
        await page.locator('#pk-more > summary').click();
        await page.locator('#btn-sim').click();
        await page.waitForFunction(() => /LED 4개에 연습용 값을 8점씩 넣음/.test(document.body.innerText));
        const st = (await stored(page)).filter(l => l.on);
        assert.deepEqual(st.map(l => [l.name, l.n, l.sim]), [['빨강', 2, 0], ['주황', 8, 8], ['노랑', 8, 8], ['초록', 8, 8], ['파랑', 8, 8]]);
        const rows = await page.evaluate(() => [...document.querySelectorAll('#meas-body tr')].map(tr => tr.innerText.replace(/\s+/g, ' ')));
        assert.equal(rows.length, 2);
        assert.ok(rows.every(r => !r.includes('🧪')), '잰 값에는 표시가 없음: ' + rows.join(' / '));
        assert.equal(await page.locator('#sim-note').isVisible(), false);
        const wide = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, h: document.getElementById('btn-sim').getBoundingClientRect().height }));
        assert.ok(wide.sw <= wide.iw + 1, '가로 넘침 ' + JSON.stringify(wide));
        assert.ok(wide.h >= 44, '단추 높이 ' + wide.h);
        assert.deepEqual(dialogs, []);
        assert.deepEqual(errors, []);
    } finally { await browser.close(); }
});

// 수업 안에서: 연습용 값을 보내면 같은 조 노트북과 교사 화면에도 🧪 표시가 남는다 (센서로 잰 값처럼 보이지 않게, js/lab-store.js cleanPoints)
test('연습용 값 넣기(수업): 같은 조 노트북 · 교사 화면에도 🧪 표시 · 같은 조는 겹쳐 넣지 않음', { skip: !chromium && 'Playwright 없음', timeout: 240000 }, async () => {
    const app = loadLabStore();
    const browser = await chromium.launch();
    try {
        const cls = await app.post({ action: 'createClass', ban: 2, nStudents: 4, groupSize: 2, exp: 'planck', stage: 99 });
        assert.equal(cls.ok, true, cls.error);
        const url = ORIGIN + '/projects/planck-led.html?c=' + cls.classCode + '&s=' + cls.space;
        const join = async (page, jo, num) => {
            await page.goto(url);
            await page.waitForSelector('#cs-cpick:not([hidden])');
            await page.selectOption('#cs-cjo', String(jo)); await page.selectOption('#cs-cnum', String(num)); await page.click('#cs-cjoin');
            await page.waitForSelector('.cs-chip:visible, #cs-cjoined:visible');
            await page.click('nav.steps button[data-step="procedure"]');
            const vc = page.locator('.rai-inline.rai-vc:not([hidden])').first();
            await vc.locator('input[data-vc="change"]').first().check();
            await vc.locator('input[data-vc="val1"]').fill('빨강'); await vc.locator('input[data-vc="val2"]').fill('파랑');
            await vc.locator('input[data-vc="predict"]').first().check();
            await page.click('nav.steps button[data-step="data"]');
            await page.waitForSelector('#btn-add-iv');
        };
        const A = await newPage(browser, app), B = await newPage(browser, app);
        await join(A.page, 1, 1);
        await A.page.locator('#pk-more > summary').click();
        await A.page.locator('#btn-sim').click();
        await A.page.waitForFunction(() => document.querySelectorAll('#meas-body tr').length === 8);
        await A.page.click('nav.steps button[data-step="result"]');
        await A.page.click('#btn-send2');
        await A.page.waitForFunction(() => /보냄/.test(document.getElementById('send2-status').textContent), null, { timeout: 20000 });
        // 저장소에 남은 값: 다섯째 칸이 2 (연습용 값). 1(블루투스 센서)로 바뀌지 않음
        const saved = (await app.get({ action: 'list', exp: 'planck', group: await A.page.evaluate(() => JSON.parse(localStorage.getItem('planck-led-v1')).share.group) })).items;
        assert.equal(saved.length, 5);
        assert.ok(saved.every(x => JSON.parse(x.ivData).every(p => p[4] === 2)), saved.map(x => x.ivData).join(' ').slice(0, 200));

        // 같은 조 노트북: 받은 값에 🧪, 다시 눌러도 겹쳐 들어가지 않음
        await join(B.page, 1, 2);
        await B.page.waitForFunction(() => document.querySelectorAll('#meas-body tr').length === 8, null, { timeout: 30000 });
        const rows = await B.page.evaluate(() => [...document.querySelectorAll('#meas-body tr')].map(tr => tr.innerText.replace(/\s+/g, ' ')));
        assert.ok(rows.every(r => r.includes('🧪')), rows.join(' / '));
        assert.equal(await B.page.locator('#sim-note').isVisible(), true);
        await B.page.locator('#pk-more > summary').click();
        await B.page.locator('#btn-sim').click();
        await B.page.waitForFunction(() => /넣을 LED 가 없음/.test(document.body.innerText));
        assert.deepEqual((await stored(B.page)).map(l => l.n), [0, 0, 0, 0, 0, 0, 0], '받은 값은 내 값이 아님 · 내 값은 그대로 0');

        // 교사 화면 📋 진행 상황 → 플랑크 결과: 조 줄과 LED 줄에 🧪, 알림 한 줄
        const T = await newPage(browser, app, { viewport: { width: 1920, height: 1080 } }, true);
        await T.page.goto(ORIGIN + '/projects/class-teacher.html#class=' + cls.space + '&view=present');
        await T.page.waitForSelector('#presentPane.ls-on #pSlides .ls-slide', { timeout: 20000 });
        await T.page.click('#btnPExit'); await T.page.waitForSelector('#runPop:not([hidden])');
        await T.page.click('#rpTabs [data-rptab="planck"]');
        await T.page.waitForSelector('#planckCard:not([hidden])', { timeout: 10000 });
        await T.page.waitForFunction(() => /LED 5줄/.test(document.getElementById('ctpMsg').textContent), null, { timeout: 20000 });
        assert.match(await T.page.textContent('#ctpMsg'), /🧪 = 연습용 값이 들어간 조 \(실제 측정값 아님\)/);
        assert.match(await T.page.locator('#ctpTable .ctp-row').first().innerText(), /🧪/);
        await T.page.click('#ctpTable .ctp-row');
        const ledNames = await T.page.evaluate(() => [...document.querySelectorAll('#ctpLeds tr td:first-child')].map(td => td.innerText.trim()));
        assert.equal(ledNames.length, 5);
        assert.ok(ledNames.every(n => n.includes('🧪')), ledNames.join(','));
        for (const P of [A, B, T]) { assert.deepEqual(P.dialogs, []); assert.deepEqual(P.errors, []); }
    } finally { await browser.close(); }
});
