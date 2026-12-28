// 보조 단추(.secondary) 글자가 바탕과 구별되는지 (2026-12-28) — 실험 틀(.kit-lab) 안의 수업 연결 · 보고서 AI 단추가 짙은 회색 바탕에 검은 글자가 되던 것
// 실험 페이지마다 세 종류의 보조 단추를 틀 안에 놓고, 가만히 있을 때와 마우스를 올렸을 때 글자와 바탕의 밝기 차이를 잼 (4.5배 이상)
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const K = require('./kit-page.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const ROOT = path.join(__dirname, '..');
const PAGES = fs.readdirSync(path.join(ROOT, 'projects')).filter(f => /\.html$/.test(f) && /\bdata-lab\b/.test(fs.readFileSync(path.join(ROOT, 'projects', f), 'utf8')) && /kit\.css/.test(fs.readFileSync(path.join(ROOT, 'projects', f), 'utf8')));

test('실험 틀 안의 보조 단추는 글자가 잘 보임 (가만히 · 마우스 올림)', { skip: !chromium && 'playwright 없음' }, async () => {
    assert.ok(PAGES.length >= 8, '틀을 쓰는 실험 페이지를 찾음: ' + PAGES.join(', '));
    const browser = await chromium.launch(), low = [];
    try {
        for (const f of PAGES) {
            const { page, ctx } = await K.openKit(browser, 'laptop', { path: 'projects/' + f });
            await page.waitForSelector('.kit-lab', { state: 'attached' });
            await page.evaluate(() => {
                const box = document.createElement('div'); box.className = 'rai'; box.id = 'tb-box';
                box.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;background:#fff';
                box.innerHTML = '<button type="button" class="cs-btn secondary">가</button><button type="button" class="rai-btn secondary">나</button><button type="button" class="secondary">다</button>';
                document.querySelector('.kit-lab').appendChild(box);
                const st = document.createElement('style'); st.textContent = '#tb-box button{transition:none!important}'; document.head.appendChild(st);
            });
            for (let i = 0; i < 3; i++) for (const hover of [false, true]) {
                const b = page.locator('#tb-box button').nth(i);
                if (hover) await b.hover(); else await page.mouse.move(600, 600);
                const r = await b.evaluate(e => {
                    const lum = c => { const v = c.match(/[\d.]+/g).slice(0, 3).map(x => x / 255).map(x => x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4)); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
                    const s = getComputedStyle(e), a = lum(s.color), z = lum(s.backgroundColor);
                    return { cls: e.className, ratio: (Math.max(a, z) + .05) / (Math.min(a, z) + .05) };
                });
                if (r.ratio < 4.5) low.push(f + ' ' + r.cls + (hover ? ' (올림)' : '') + ' ' + r.ratio.toFixed(1));
            }
            await ctx.close();
        }
    } finally { await browser.close(); }
    assert.deepEqual(low, []);
});
