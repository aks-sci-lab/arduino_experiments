// 이상기체 — 변인 카드가 고른 실험에 맞게(재는 것·같게 둘 것·예상 물음), 태블릿 기록 칸 이름을 칸 위에 (가상 수업 2026-12-09 남은 것)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
let chromium = null, devices = null; try { ({ chromium, devices } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }

const ROOT = path.join(__dirname, '..');
const ORIGIN = 'https://lab.test';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml' };

test('이상기체 변인 카드: 압력/온도에 따라 재는 것·🔒·예상 물음이 바뀜 · 기록 칸 이름이 칸 위에', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const browser = await chromium.launch();
    try {
        const ctx = await browser.newContext(devices['Galaxy Tab S4']);
        await ctx.route('**/*', route => {
            const u = new URL(route.request().url());
            if (u.origin !== ORIGIN) return route.fulfill({ contentType: 'application/javascript', body: '' });
            const f = path.join(ROOT, decodeURIComponent(u.pathname));
            if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return route.fulfill({ status: 404, body: '' });
            return route.fulfill({ contentType: TYPES[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
        });
        await ctx.addInitScript(() => { try { localStorage.setItem('lab-flow', 'report'); } catch (e) { /* 무시 */ } });
        const p = await ctx.newPage();
        const errors = []; p.on('pageerror', e => errors.push(e.message));
        await p.goto(ORIGIN + '/projects/ideal-gas.html');
        await p.click('nav.steps button[data-step="procedure"]');
        const vc = p.locator('.rai-inline.rai-vc:not([hidden])').first();
        const measure = () => vc.locator('[data-vc-measure]').textContent();
        const keep = () => vc.locator('[data-vc-keep]').innerText();
        const q = () => vc.locator('[data-vc-q]').textContent();
        assert.match(await measure(), /실험 1.*부피.*실험 2.*압력/);
        await vc.locator('input[data-vc="change"][value="pres"]').check();
        assert.equal(await measure(), '주사기 부피(V)');
        assert.match(await keep(), /온도 t \(방 온도 그대로/);
        assert.doesNotMatch(await keep(), /실험 2|부피 V/);
        assert.match(await q(), /낮추면\(감압\) 주사기 부피\(V\)는/);
        await vc.locator('input[data-vc="change"][value="temp"]').check();
        assert.equal(await measure(), '용기 압력(P)');
        assert.match(await keep(), /부피 V \(밀폐 용기 그대로\)/);
        assert.doesNotMatch(await keep(), /압력|온도/);
        assert.match(await q(), /높이면 용기 압력\(P\)은/);
        await vc.locator('input[data-vc="val1"]').fill('20 °C'); await vc.locator('input[data-vc="val2"]').fill('60 °C');
        assert.match(await q(), /20 °C → 60 °C 로 바꾸면 용기 압력\(P\)은\?/);
        // 보고서 글에도 고른 실험의 재는 것·같게 둘 것
        await vc.locator('input[data-vc="predict"][value="up"]').check();
        const saved = await p.evaluate(() => Object.keys(localStorage).filter(k => /report-ai/.test(k)).map(k => localStorage.getItem(k)).join('\n'));
        assert.match(saved, /\[재는 것\] 용기 압력\(P\)/);
        assert.match(saved, /\[같게 둘 것\] 부피 V \(밀폐 용기 그대로\), 기체의 양/);
        // 기록 칸: 이름이 칸 위(굵게), 단위는 칸 오른쪽 — 이름·단위가 옆 칸과 한 줄에 섞이지 않음
        await p.click('nav.steps button[data-step="data"]');
        const box = await p.$$eval('#box-boyle .entry .ig-field', fs => fs.map(f => {
            const l = f.querySelector('.ig-fl').getBoundingClientRect(), i = f.querySelector('input').getBoundingClientRect(), u = f.querySelector('.ig-unit').getBoundingClientRect();
            return { name: f.querySelector('.ig-fl').textContent, above: l.bottom <= i.top + 1, unitRight: u.left >= i.right, bold: +getComputedStyle(f.querySelector('.ig-fl')).fontWeight >= 700 };
        }));
        assert.deepEqual(box.map(b => b.name), ['주사기 눈금 V', '압력 P', '온도 t']);
        assert.ok(box.every(b => b.above && b.unitRight && b.bold), JSON.stringify(box));
        assert.equal(await p.$$eval('#box-gay .entry .ig-field', fs => fs.length), 2);
        assert.deepEqual(errors, []);
        await ctx.close();
        // 휴대폰 폭에서도 가로 스크롤 없음
        const c2 = await browser.newContext({ viewport: { width: 375, height: 800 } });
        await c2.route('**/*', route => { const u = new URL(route.request().url()); if (u.origin !== ORIGIN) return route.fulfill({ contentType: 'application/javascript', body: '' }); const f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return route.fulfill({ status: 404, body: '' }); return route.fulfill({ contentType: TYPES[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) }); });
        const p2 = await c2.newPage();
        await p2.goto(ORIGIN + '/projects/ideal-gas.html#step-5');
        await p2.waitForTimeout(300);
        assert.equal(await p2.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    } finally {
        await browser.close();
    }
});
