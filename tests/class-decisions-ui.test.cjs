// 2026-12-28 선생님이 정한 것: 풀이 뒤 답 잠금 · 앞 단계로 되돌리면 따라감 · 발표 보기 전 답 가림 · 수업 띠는 단추 + 팝업 · 결론은 보고서 한 곳
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { loadLabStore, routeHandler, configJs } = require('./fake-lab-store.cjs');
const { openBand, closeBand } = require('./class-band.cjs');
let chromium = null, devices = null; try { ({ chromium, devices } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..'), ORIGIN = 'https://lab.test', API = 'https://store.test/exec';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
const SKIP = !chromium && 'playwright 없음';

async function open(browser, app, opt, init) {
    const ctx = await browser.newContext(opt || { viewport: { width: 1366, height: 768 } });
    await ctx.route('**/*', async route => {
        const u = new URL(route.request().url());
        if (u.href.startsWith(API)) return routeHandler(app)(route);
        if (u.origin !== ORIGIN) return route.fulfill({ contentType: 'application/javascript', body: '' });
        if (/\/js\/pendulum-config\.js$/.test(u.pathname)) return route.fulfill({ contentType: 'application/javascript', body: configJs(API, { pollSeconds: 2 }) });
        const f = path.join(REPO, decodeURIComponent(u.pathname));
        if (!f.startsWith(REPO) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return route.fulfill({ status: 404, body: '' });
        return route.fulfill({ contentType: TYPES[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
    });
    if (init) await ctx.addInitScript(init.fn, init.arg);
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    return { page, errors };
}
const make = async (app, exp, stage, more) => { const c = await app.post(Object.assign({ action: 'createClass', ban: 2, nStudents: 4, groupSize: 2, exp, stage }, more)); assert.equal(c.ok, true, c.error); return c; };
async function join(page, file, cls) {
    await page.goto(ORIGIN + '/projects/' + file + '?c=' + cls.classCode + '&s=' + cls.space);
    await page.waitForSelector('#cs-cpick:not([hidden])');
    await page.selectOption('#cs-cjo', '1'); await page.selectOption('#cs-cnum', '1'); await page.click('#cs-cjoin');
    await page.waitForSelector('.cs-chip:visible');
}
const lesson = (app, cls, L, open) => app.post({ action: 'classLesson', space: cls.space, classCode: cls.classCode, lesson: Object.assign({ on: true, i: 0, mode: 'phone' }, L), open: open || [] });
const step = page => page.evaluate(() => (document.querySelector('nav.steps button[aria-selected="true"]') || {}).dataset?.step);
const isStep = (page, k) => page.waitForFunction(s => (document.querySelector('nav.steps button[aria-selected="true"]') || { dataset: {} }).dataset.step === s, k, { timeout: 15000 });

test('풀이를 연 물음은 답을 바꿀 수 없음 · 쓰던 글은 남음 · 되돌려도 잠긴 채', { skip: SKIP, timeout: 120000 }, async () => {
    const app = loadLabStore(), browser = await chromium.launch();
    try {
        const cls = await make(app, 'planck', 2), { page, errors } = await open(browser, app);
        await join(page, 'planck-led.html', cls);
        const pick = { stage: 'theory', key: 'my-x1', q: { type: 'pick', text: '어느 쪽?', choices: ['가', '나'] } };
        await lesson(app, cls, pick);
        await page.click('.cs-resp [data-ch="0"]');
        await page.waitForFunction(() => /✅ 보냄/.test(document.querySelector('.cs-resp').textContent));
        assert.equal(await page.isEnabled('.cs-resp [data-ch="1"]'), true, '풀이 전에는 바꿀 수 있음');
        await lesson(app, cls, Object.assign({ reveal: true }, pick), ['my-x1']);
        await page.waitForFunction(() => /더 바꿀 수 없음/.test(document.querySelector('.cs-resp').textContent), null, { timeout: 15000 });
        assert.equal(await page.isDisabled('.cs-resp [data-ch="1"]'), true);
        assert.equal(await page.getAttribute('.cs-resp [data-ch="0"]', 'aria-pressed'), 'true', '고른 답 표시는 그대로');
        await lesson(app, cls, pick);   // 풀이 전으로 되돌림
        await page.waitForTimeout(3000);
        assert.equal(await page.isDisabled('.cs-resp [data-ch="1"]'), true, '되돌려도 잠긴 채');
        const text = { stage: 'theory', key: 'my-x2', q: { type: 'text', text: '까닭은?' } };
        await lesson(app, cls, text);
        await page.waitForSelector('.cs-resp textarea:enabled', { timeout: 15000 });
        await page.fill('.cs-resp textarea', '쓰던 글');
        await lesson(app, cls, Object.assign({ reveal: true }, text), ['my-x2']);
        await page.waitForSelector('.cs-resp textarea:disabled', { timeout: 15000 });
        assert.equal(await page.inputValue('.cs-resp textarea'), '쓰던 글');
        assert.equal(await page.isDisabled('.cs-resp [data-send]'), true);
        assert.deepEqual(errors, []);
    } finally { await browser.close(); }
});

test('선생님이 설명 장을 앞 단계로 되돌리면 학생 화면도 그 단계로 · 그 뒤에는 자유롭게', { skip: SKIP, timeout: 120000 }, async () => {
    const app = loadLabStore(), browser = await chromium.launch();
    try {
        const cls = await make(app, 'pendulum', 3), { page, errors } = await open(browser, app);
        await join(page, 'pendulum-report.html', cls);
        await isStep(page, 'materials');
        await lesson(app, cls, { stage: 'materials', key: 'zz-a' });
        await page.waitForSelector('.cs-look-band.phone:not([hidden])', { timeout: 15000 });
        await lesson(app, cls, { stage: 'purpose', key: 'zz-b' });
        await isStep(page, 'purpose');
        await page.click('nav.steps button[data-step="theory"]');
        await lesson(app, cls, { stage: 'purpose', key: 'zz-c', i: 1 });   // 같은 단계의 다른 장
        await page.waitForTimeout(3500);
        assert.equal(await step(page), 'theory', '같은 단계 안에서 넘길 때는 학생이 간 곳 그대로');
        await lesson(app, cls, { stage: 'materials', key: 'zz-a' });
        await isStep(page, 'materials');
        assert.deepEqual(errors, []);
    } finally { await browser.close(); }
});

test('발표 보기를 시작하기 전: 지금 단계의 답은 가림 → 뒤 단계를 열면 앞 단계 답이 보임 · 모두 열린 수업은 그대로', { skip: SKIP, timeout: 120000 }, async () => {
    const app = loadLabStore(), browser = await chromium.launch();
    const map = p => p.evaluate(() => Array.from(document.querySelectorAll('.step-panel [data-lesson-answer]')).map(e => e.closest('.step-panel').dataset.step + ':' + e.classList.contains('cs-ans-hide')));
    try {
        const cls = await make(app, 'pendulum', 1), { page } = await open(browser, app);
        await join(page, 'pendulum-report.html', cls);
        const all = await map(page);
        assert.ok(all.length > 2 && all.every(x => /true$/.test(x)), '모두 가림 ' + all);
        await app.post({ action: 'classStage', space: cls.space, stage: 2 });
        await page.waitForFunction(() => Array.from(document.querySelectorAll('.step-panel[data-step="purpose"] [data-lesson-answer]')).every(e => !e.classList.contains('cs-ans-hide')), null, { timeout: 15000 });
        assert.ok((await map(page)).filter(x => !/^purpose/.test(x)).every(x => /true$/.test(x)), '아직 안 지난 단계는 가림');
        const c7 = await make(app, 'pendulum', 7), B = await open(browser, app);
        await join(B.page, 'pendulum-report.html', c7);
        assert.ok((await map(B.page)).every(x => /false$/.test(x)));
    } finally { await browser.close(); }
});

test('수업 띠: 들어온 뒤에는 단추 하나 → 팝업에 같은 내용 · 못 보내면 ⚠ · 조·번호 바꾸기 (틀 페이지와 플랑크, 폰까지)', { skip: SKIP, timeout: 180000 }, async () => {
    const app = loadLabStore(), browser = await chromium.launch();
    try {
        for (const [exp, file] of [['malus', 'malus-law.html'], ['planck', 'planck-led.html']]) for (const opt of [undefined, { viewport: { width: 375, height: 700 }, hasTouch: true }]) {
            const cls = await make(app, exp, 1), { page, errors } = await open(browser, app, opt), at = file + (opt ? ' 폰' : ' 노트북');
            await join(page, file, cls);
            assert.equal(await page.isVisible('.cs-bar'), false, at);
            const c = await page.locator('.cs-chip').boundingBox();
            assert.ok(c.height >= 44 && c.x >= 0 && c.x + c.width <= page.viewportSize().width, at + ' 단추 ' + JSON.stringify(c));
            assert.match(await page.textContent('.cs-chip'), /1조 1번/);
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), at + ' 가로 스크롤 없음');
            await openBand(page);
            assert.match(await page.textContent('.cs-bar-pop'), /2반 수업[\s\S]*조 코드/);
            await closeBand(page);
            assert.equal(await page.evaluate(() => !document.querySelector('.cs-bar').closest('.kit-popup')), true, '띠는 제자리로');
            // 진행 상황을 못 보내면 단추가 ⚠ 로, 까닭은 팝업에
            await page.evaluate(() => { ClassCloud.heartbeat = async () => ({ ok: false, error: '끊김' }); document.dispatchEvent(new Event('visibilitychange')); });
            await page.waitForFunction(() => /⚠/.test(document.querySelector('.cs-chip').textContent), null, { timeout: 15000 });
            await openBand(page);
            assert.match(await page.textContent('.cs-bar-pop'), /보내지 못함: 끊김/);
            await page.click('#cs-cchange');
            await page.locator('.kit-popup .kit-btn.primary').last().click();
            await page.waitForFunction(() => document.documentElement.classList.contains('cs-choose'));
            assert.equal(await page.isVisible('#cs-cjo'), true, at + ' 다시 고르는 화면');
            assert.equal(await page.isVisible('.cs-chip'), false);
            await page.selectOption('#cs-cjo', '2'); await page.click('#cs-cjoin');
            await page.waitForFunction(() => /2조 1번/.test(document.querySelector('.cs-chip').textContent));
            assert.deepEqual(errors, [], at);
            await page.context().close();
        }
    } finally { await browser.close(); }
});

test('폰: 막 참여한 직후 수업 단추 팝업을 열어도 알림이 닫기 단추를 가리지 않음', { skip: SKIP, timeout: 60000 }, async () => {
    const app = loadLabStore(), browser = await chromium.launch();
    try {
        const cls = await make(app, 'malus', 1), { page, errors } = await open(browser, app, { viewport: { width: 390, height: 664 }, hasTouch: true });
        await join(page, 'malus-law.html', cls);
        const toast = page.locator('.cs-toast');
        assert.match(await toast.textContent(), /참여함/);
        assert.equal(await toast.isVisible(), true, '들어온 직후에는 알림이 보임');
        await openBand(page);
        assert.equal(await toast.isVisible(), false, '팝업을 열면 참여함 알림은 내려감');
        // 팝업이 떠 있을 때 새로 뜬 알림은 위쪽에 → 아래 닫기 단추가 그대로 눌림
        await page.evaluate(() => { document.querySelector('.cs-toast').hidden = false; });
        const t = await toast.boundingBox(), b = await page.locator('.kit-popup:has(.cs-bar-pop) .kit-actions .kit-btn').boundingBox();
        assert.ok(t.y < 30 && t.y + t.height < b.y, JSON.stringify([t, b]));
        assert.ok(t.height < 90, '위아래로 늘어나지 않음 ' + t.height);
        await closeBand(page);
        assert.deepEqual(errors, []);
    } finally { await browser.close(); }
});

test('결론은 보고서 한 곳: 예전 결론 칸에 쓴 글은 보고서로 한 번 옮김 (말루스 · 이상기체, 인쇄에도 나옴)', { skip: SKIP, timeout: 120000 }, async () => {
    const app = loadLabStore(), browser = await chromium.launch();
    try {
        const M = await open(browser, app, undefined, { fn: () => { if (!localStorage.getItem('malus-law-notes-v1')) localStorage.setItem('malus-law-notes-v1', JSON.stringify({ claim: '주장 글', evidence: '증거 글', reasoning: '' })); } });
        await M.page.goto(ORIGIN + '/projects/malus-law.html');
        await M.page.waitForFunction(() => window.ReportAI && ReportAI.current && ReportAI.current.conclusion());
        const want = '(주장) 주장 글\n\n(증거) 증거 글';
        assert.equal(await M.page.evaluate(() => ReportAI.current.conclusion()), want);
        await M.page.reload();
        await M.page.waitForFunction(() => window.ReportAI && ReportAI.current && ReportAI.current.conclusion());
        assert.equal(await M.page.evaluate(() => ReportAI.current.conclusion()), want, '다시 열어도 한 번만');
        const G = await open(browser, app, undefined, { fn: () => {
            const k = 'ideal-gas-v1'; if (localStorage.getItem(k)) return;
            localStorage.setItem(k, JSON.stringify({ text: { concl: '결론 글', a1: '검토 하나', a5: '검토 다섯' } }));
        } });
        await G.page.goto(ORIGIN + '/projects/ideal-gas.html');
        await G.page.waitForFunction(() => window.ReportAI && ReportAI.current && ReportAI.current.conclusion());
        assert.equal(await G.page.evaluate(() => ReportAI.current.conclusion()), '결론 글\n\n(개선 방법) 검토 다섯');
        assert.equal(await G.page.inputValue('#rai-t-analysis'), '(PV 는 일정했을까?) 검토 하나');
        await G.page.evaluate(() => document.getElementById('btn-print').click());
        const rv = await G.page.textContent('#rv-body');
        assert.match(rv, /데이터 분석[\s\S]*검토 하나[\s\S]*결론 글[\s\S]*검토 다섯/);
        assert.equal((rv.match(/검토 다섯/g) || []).length, 1, '두 번 나오지 않음');
        assert.deepEqual(M.errors.concat(G.errors), []);
    } finally { await browser.close(); }
});
