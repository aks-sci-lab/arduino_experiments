// 메뉴·블록 조립형 시범 실행 화면 시험 (projects/block-lab.html?exp=vrocket-blocks)
// 단계 이동 · 변인 카드 · 표 입력 회차 저장 · 수식 자동 계산 · LabKit 회차 목록 · LabChart 그래프 · 반복 오차 판정 · 375px·44px
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const pickVars = require('./vars-pick.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..');

test('블록 실험 실행: vrocket-blocks 단계·측정·수식·회차·그래프·반복 오차 (375px)', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
    const stat = http.createServer((req, res) => {
        const p = path.join(REPO, decodeURIComponent(new URL(req.url, 'http://x').pathname));
        fs.readFile(p, (e, d) => {
            if (e) { res.writeHead(404); return res.end(); }
            res.writeHead(200, { 'Content-Type': (types[path.extname(p)] || 'text/plain') + '; charset=utf-8' });
            res.end(d);
        });
    });
    await new Promise(r => stat.listen(0, r));
    const ROOT = 'http://127.0.0.1:' + stat.address().port + '/';
    const browser = await chromium.launch();
    const errors = [];
    try {
        const ctx = await browser.newContext({ viewport: { width: 375, height: 800 } });
        await ctx.route('**/js/pendulum-config.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.PENDULUM_CONFIG={};' }));
        await ctx.route(/gstatic|accounts\.google|cdn\.jsdelivr|cdnjs/, r => r.abort());
        const pg = await ctx.newPage();
        pg.on('pageerror', e => errors.push(e.message));
        await pg.goto(ROOT + 'projects/block-lab.html?exp=vrocket-blocks');
        await pg.waitForSelector('nav.steps button[data-step]');

        // 변인 카드('골라야 다음', 4단계 숨은 패널 안)가 붙을 때까지 기다린 뒤 채우기
        await pg.waitForSelector('.rai-inline.rai-vc', { state: 'attached' });
        assert.equal(await pickVars(pg), true, '변인 카드가 나타나야 함');

        // 7단계/가설연역 전환 및 5. 데이터 단계 이동
        await pg.click('nav.steps button[data-step="data"], nav.steps button[data-step="perform"]');
        await pg.waitForSelector('[data-ti-save]', { state: 'visible' });

        // 표 입력 블록으로 2가지 조건 × 2회 반복 저장 (총 4회차)
        const add = async (water, tl, ta) => {
            await pg.selectOption('[data-block-type="tableInput"] [data-cond="water"]', String(water));
            await pg.fill('[data-block-type="tableInput"] [data-val="t_launch"]', String(tl));
            await pg.fill('[data-block-type="tableInput"] [data-val="t_air"]', String(ta));
            await pg.click('[data-ti-save]');
        };
        await add(5, 18.0, 1.2);
        await add(5, 18.4, 1.2);
        await add(15, 9.2, 1.4);
        await add(15, 9.6, 1.4);

        // LabKit 회차 카드 4개 + 수식 자동 계산(height = g*t_air^2/8) 확인
        await pg.waitForFunction(() => document.querySelectorAll('.kit-run').length === 4);
        const saved = await pg.evaluate(() => window.app.classLab.getRuns());
        assert.equal(saved.length, 4);
        assert.equal(saved[0].values.height, 1.76);

        // 6. 결과 단계 → 그래프 + 반복 오차 '뚜렷한 차이' 판정
        await pg.click('nav.steps button[data-step="result"], nav.steps button[data-step="interpret"]');
        await pg.waitForSelector('.ls-verdict.clear', { state: 'visible' });
        assert.match(await pg.textContent('.ls-verdict'), /뚜렷한 차이/);
        assert.match(await pg.textContent('[data-ch-info]'), /R²/);

        // 375px 가로 스크롤 0 + 44px 버튼 크기 확인
        assert.equal(await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, '375px 가로 스크롤');
        const small = await pg.evaluate(() => [...document.querySelectorAll('.ls-btn, .ls-sw-btn')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 43.5).map(e => e.textContent.trim()));
        assert.deepEqual(small, [], '44px 보다 작은 단추');
        assert.deepEqual(errors, []);
    } finally {
        await browser.close();
        stat.close();
    }
});
