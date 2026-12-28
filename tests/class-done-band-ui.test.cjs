// 🏁 수업 마치기 → 모든 실험 학생 화면에 '수업이 끝났어요' 띠, 👀 띠는 걷음 (2026-12-09 전체 기능 가상 수업, js/class-share.js doneMark)
// + 다른 기기로 4차시에 들어온 학생: 변인 카드로 막지 않고 안내만 (js/report-ai.js lateFresh)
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


test('🏁 수업 마치기: 보고서 실험·비타민 로켓·연수 학생 화면에 끝 띠 · 👀 띠는 걷힘 · 다시 진행하면 띠 없어짐', { skip: !chromium && 'playwright 없음', timeout: 180000 }, async () => {
    const app = loadLabStore();
    const browser = await chromium.launch();
    try {
        for (const [exp, page] of [['planck', 'planck-led.html'], ['vrocket', 'vitamin-rocket.html'], ['training', 'training.html']]) {
            const cls = await app.post({ action: 'createClass', ban: 2, nStudents: 4, groupSize: 2, exp });
            const P = await newPage(browser, app, { viewport: { width: 1366, height: 768 } });
            const p = P.page;
            await p.goto(ORIGIN + '/projects/' + page + '?c=' + cls.classCode + '&s=' + cls.space);
            await p.waitForSelector('#cs-cpick:not([hidden])');
            await p.selectOption('#cs-cjo', '1'); await p.selectOption('#cs-cnum', '1'); await p.click('#cs-cjoin');
            await p.waitForSelector('.cs-chip:visible, #cs-cjoined:visible');
            await app.post({ action: 'classLesson', space: cls.space, classCode: cls.classCode, lesson: { on: true, stage: 'purpose', i: 0, key: 'x-look', mode: 'look' } });
            await p.waitForSelector('.cs-look-band:not([hidden])', { timeout: 15000 });
            assert.equal(await p.locator('#cs-done-band:not([hidden])').count(), 0);
            await app.post({ action: 'classDone', space: cls.space, classCode: cls.classCode, done: true });
            await p.waitForSelector('#cs-done-band:not([hidden])', { timeout: 15000 });
            // 교사 연수는 참여자가 교사 → 끝 띠도 연수 말투 (js/training.js 의 words.done)
            assert.match(await p.textContent('#cs-done-band'), exp === 'training' ? /연수가 끝남/ : /수업이 끝남/, exp);
            assert.equal(await p.locator('.cs-look-band:not([hidden])').count(), 0, exp + ': 👀 띠가 남음');
            await app.post({ action: 'classDone', space: cls.space, classCode: cls.classCode, done: false });
            await p.waitForSelector('#cs-done-band', { state: 'hidden', timeout: 15000 });
            assert.deepEqual(P.errors, [], exp);
            await p.context().close();
        }
    } finally { await browser.close(); }
});

test('다른 기기로 4차시에 들어온 학생: 결론이 열려 있으면 변인 카드로 막지 않고 안내 · 보고서에 번호가 남음', { skip: !chromium && 'playwright 없음', timeout: 180000 }, async () => {
    const app = loadLabStore();
    const browser = await chromium.launch();
    try {
        const cls = await app.post({ action: 'createClass', ban: 2, nStudents: 4, groupSize: 2, exp: 'planck' });
        await app.post({ action: 'classStage', space: cls.space, classCode: cls.classCode, stage: 7 });
        const P = await newPage(browser, app, { viewport: { width: 1366, height: 768 } });
        const p = P.page;
        await p.goto(ORIGIN + '/projects/planck-led.html?c=' + cls.classCode + '&s=' + cls.space);
        await p.waitForSelector('#cs-cpick:not([hidden])');
        await p.selectOption('#cs-cjo', '1'); await p.selectOption('#cs-cnum', '2'); await p.click('#cs-cjoin');
        await p.waitForSelector('.cs-chip:visible, #cs-cjoined:visible');
        await p.click('nav.steps button[data-step="procedure"]');
        await p.waitForSelector('.rai-late-note', { timeout: 20000 });
        await p.click('nav.steps button[data-step="conclusion"]');
        await p.waitForFunction(() => document.querySelector('.step-panel[data-step="conclusion"]') && !document.querySelector('.step-panel[data-step="conclusion"]').hidden, null, { timeout: 10000 });
        await p.click('.rai-tabs button[data-tab="conclusion"]');
        await p.fill('#rai-t-conclusion', '새 기기에서 쓴 결론');
        await p.waitForFunction(() => /선생님께 저장됨/.test(document.getElementById('rai-save').textContent), null, { timeout: 20000 });
        const rep = [...app.db.docs.entries()].filter(([k]) => k.startsWith('labClasses/' + cls.space + '/reports/'))[0][1];
        assert.equal(rep.num, 2);
        // 교사 📋 진행 상황용 신호에 보고서 상황(1 쓰는 중)
        await p.waitForFunction(() => true);
        const prog = [...app.db.docs.entries()].filter(([k]) => k === 'labClasses/' + cls.space + '/progress/1-2')[0];
        assert.ok(prog && prog[1].rep === 1, '진행 신호에 rep 1');
        assert.deepEqual(P.errors, []);
    } finally { await browser.close(); }
});
