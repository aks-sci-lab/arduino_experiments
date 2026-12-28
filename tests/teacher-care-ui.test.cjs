// 교사 📋 진행 상황 (보고서 실험): 단계를 연 직후에는 '↩ 앞 단계' 학생을 챙길 조로 세지 않음 — 하던 일을 마치는 중 (2026-12-28, 로켓에는 있던 2분 여유를 똑같이)
// + 물음 팝업(js/kit/popup.js)이 진행 상황 팝업 · 채점 창 위에 보이고 눌림
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { yes } = require('./kit-yes.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const ROOT = path.join(__dirname, '..'), ORIGIN = 'https://lab.test', SHOTS = process.env.CARE_SHOTS || '';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml' };

test('진행 상황: 단계를 연 뒤 2분은 ↩ 를 세지 않음 · 물음 팝업은 맨 위에', { skip: !chromium && 'playwright 없음', timeout: 90000 }, async () => {
    const browser = await chromium.launch();
    try {
        const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
        await ctx.route('**/*', async route => {
            const u = new URL(route.request().url());
            if (/cdn\.jsdelivr|cdnjs/.test(u.hostname)) return route.fulfill({ contentType: 'application/javascript', body: '' });
            if (u.origin !== ORIGIN) return route.abort();
            const f = path.join(ROOT, decodeURIComponent(u.pathname));
            if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return route.fulfill({ status: 404, body: '' });
            return route.fulfill({ contentType: TYPES[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
        });
        // 시계를 앞으로 돌려 '2분 뒤'를 만듦
        await ctx.addInitScript(() => { const real = Date.now.bind(Date); window.__ahead = 0; Date.now = () => real() + window.__ahead; });
        const p = await ctx.newPage(), errors = [];
        p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => { errors.push('기본 창: ' + d.message()); d.dismiss(); });
        await p.goto(ORIGIN + '/projects/class-teacher.html?demo=1#class=cdemoplanck0000000000000&view=present');
        await p.waitForSelector('#presentPane.ls-on #pSlides .ls-slide', { timeout: 20000 });
        await p.click('#btnPExit'); await p.waitForSelector('#runPop:not([hidden])');
        await p.waitForFunction(() => document.querySelectorAll('#rpCells .ct-rp-cell').length > 0, null, { timeout: 15000 });
        const care = () => p.textContent('#rpCare');
        const name = () => p.textContent('#stageMsg');

        // 물음 팝업: 진행 상황 팝업 위에서 진짜로 눌림, 그만두면 그대로
        for (let i = 0; i < 2; i++) {   // 두 단계를 열어 예시 학생들이 앞 단계에 남게
            await p.click('#btnStageNext'); await p.waitForFunction(() => /까지 엶/.test(document.getElementById('stageMsg').textContent));
            if (!await p.isVisible('#runPop')) { await p.click('#btnPExit'); await p.waitForSelector('#runPop:not([hidden])'); }
        }
        await p.waitForTimeout(500);
        assert.doesNotMatch(await care(), /↩/, '연 직후에는 세지 않음');
        if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'care-fresh.png') });
        const before = await name();
        await p.click('#btnStagePrev');
        const box = p.locator('.kit-popup'); await box.waitFor();
        assert.match(await box.innerText(), /다시 잠글까[\s\S]*앞 단계로 돌아감/);
        await p.waitForTimeout(300);
        if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'relock.png') });
        await box.locator('.kit-btn:has-text("그만두기")').click(); await box.waitFor({ state: 'detached' });
        assert.equal(await name(), before, '그만두면 그대로');
        assert.equal(await p.isVisible('#runPop'), true, '진행 상황 팝업은 남아 있음');

        // 2분이 지나면 셈
        await p.evaluate(() => { window.__ahead = 130000; });
        await p.evaluate(() => document.getElementById('btnRefresh').click());
        await p.waitForFunction(() => /↩/.test(document.getElementById('rpCare').textContent), null, { timeout: 10000 });
        if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'care-later.png') });

        await p.click('#btnStagePrev'); await yes(p, /다시 잠글까/);
        await p.waitForFunction(b => document.getElementById('stageMsg').textContent !== b, before, { timeout: 10000 });
        assert.deepEqual(errors, []);
    } finally { await browser.close(); }
});
