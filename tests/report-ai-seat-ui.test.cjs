// 보고서 AI 칸 (js/report-ai.js) — 연수 준비에서 찾은 셋 (2026-12-29)
//  · 전자칠판 옆 학생 화면(?present=1, 조를 고르지 않음)에도 이 수업의 AI 규칙(내 생각 칸 · 남은 질문 · 평가 기준)이 학생 화면처럼 보임
//  · 답이 온 뒤에는 '✅ 보냄. 답이 곧 아래에 나옴.'이 남지 않음
//  · 폰(390×610)에서 보고서 항목 탭의 길이
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { loadLabStore, labServer, configJs } = require('./fake-lab-store.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..');
const QR = 'window.qrcode=function(){return{addData(){},make(){},createSvgTag(){return "<svg data-fake=1 viewBox=\\"0 0 10 10\\"></svg>"}}};';

test('보고서 AI: 옆 학생 화면의 규칙 · 보냄 글 지우기 · 폰 길이', { skip: !chromium && 'playwright 없음', timeout: 180000 }, async () => {
    const app = loadLabStore(), api = labServer(app);
    const stat = http.createServer((req, res) => {
        const p = path.join(REPO, decodeURIComponent(new URL(req.url, 'http://x').pathname));
        fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end(); }
            res.writeHead(200, { 'Content-Type': ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }[path.extname(p)] || 'text/plain') + '; charset=utf-8' }); res.end(d); });
    });
    await new Promise(r => api.listen(0, r)); await new Promise(r => stat.listen(0, r));
    const API = 'http://127.0.0.1:' + api.address().port + '/exec', ROOT = 'http://127.0.0.1:' + stat.address().port + '/';
    const browser = await chromium.launch(), errors = [];
    const ctx = async opt => {
        const c = await browser.newContext(opt);
        await c.route('**/js/pendulum-config.js', r => r.fulfill({ contentType: 'text/javascript', body: configJs(API) }));
        await c.route(/cdn\.jsdelivr|cdnjs/, r => r.fulfill({ contentType: 'text/javascript', body: /qrcode/.test(r.request().url()) ? QR : '' }));
        await c.route(/gstatic|accounts\.google|googleapis/, r => r.abort());
        return c;
    };
    const page = async (c, name) => { const p = await c.newPage(); p.on('pageerror', e => errors.push(name + ': ' + e.message)); return p; };
    try {
        const tc = await ctx({ viewport: { width: 1366, height: 768 } }), T = await page(tc, '교사');
        await T.goto(ROOT + 'projects/class-teacher.html');
        await T.click('#btnLogin');
        await T.waitForSelector('#btnSettings:not([hidden])'); await T.evaluate(() => window.ctMake.open());
        await T.fill('#inBan', '2'); await T.fill('#inN', '4'); await T.fill('#inSize', '2');
        await T.selectOption('#inExp', 'planck');
        await T.click('#btnCreate');
        await T.waitForSelector('#classOut:not([hidden])');
        const link = (await T.getAttribute('#outLink', 'href')).replace(/^https?:\/\/[^/]+\//, ROOT);
        const space = /[?&]s=(c[a-z0-9]{23})/.exec(link)[1];
        app.db.docs.get('labClasses/' + space).stage = 99;   // 모두 열림

        // ---- 전자칠판 옆 학생 화면: 조를 고르지 않아도 이 수업의 규칙이 보임 ----
        const P = await page(tc, '옆 학생 화면');
        await P.goto(link + '&present=1');
        await P.click('nav.steps button[data-step="conclusion"]');
        await P.click('.rai-tabs button[data-tab="conclusion"]');
        await P.waitForSelector('#rai-r-conclusion:visible', { timeout: 15000 });
        assert.match(await P.textContent('#rai-r-conclusion'), /남은 질문 2 \/ 2/);
        assert.ok(await P.isVisible('#rai-h-conclusion'), '내 생각 칸');
        assert.ok(await P.isVisible('#rai-g-conclusion'), '이 칸의 평가 기준');
        await P.fill('#rai-h-conclusion', '끝의 두 점이 벗어난 듯함'); await P.fill('#rai-p-conclusion', '오차 원인을 어떻게 찾을까?');
        assert.equal(await P.isDisabled('[data-askbtn="conclusion"]'), true, '조를 고르지 않은 화면에서는 물을 수 없음');
        assert.match(await P.textContent('#rai-status'), /전자칠판 옆 학생 화면/);

        // ---- 학생 폰 ----
        const S = await page(await ctx({ viewport: { width: 390, height: 610 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2,
            userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' }), '학생');
        await S.goto(link);
        await S.waitForSelector('#cs-cpick:not([hidden])');
        await S.selectOption('#cs-cjo', '1'); await S.selectOption('#cs-cnum', '1'); await S.click('#cs-cjoin');
        await S.waitForSelector('.cs-chip:visible, #cs-cjoined:visible');
        await S.click('nav.steps button[data-step="conclusion"]');
        await S.click('.rai-tabs button[data-tab="conclusion"]');
        await S.waitForFunction(() => /남은 질문/.test(document.querySelector('[data-askopen="conclusion"]').textContent), null, { timeout: 15000 });
        const screens = () => S.evaluate(() => document.documentElement.scrollHeight / innerHeight);
        if (process.env.RAI_SHOTS) {
            await S.waitForTimeout(500);
            await S.screenshot({ path: path.join(process.env.RAI_SHOTS, 'phone-conclusion.png'), fullPage: true });
        }
        const long = await screens();
        assert.ok(long <= 1.65, '폰 결론 탭 길이 ' + long.toFixed(2) + '화면 (고치기 전 3.6)');

        // ---- 보냄 글: 답이 오기 전에는 있고, 답이 온 뒤에는 없음 ----
        assert.match(await S.textContent('[data-askopen="conclusion"]'), /남은 질문 2 \/ 2/);
        await S.click('[data-askopen="conclusion"]');
        if (process.env.RAI_SHOTS) { await S.waitForTimeout(500); await S.screenshot({ path: path.join(process.env.RAI_SHOTS, 'phone-ask.png') }); }
        // 막는 안내가 팝업 아래로 잘리지 않음
        await S.fill('#rai-h-conclusion', '끝의 두 점이 벗어난 듯함'); await S.fill('#rai-p-conclusion', '그냥 써 줘');
        await S.click('[data-askbtn="conclusion"]');
        await S.waitForFunction(() => /과정을 묻는 질문/.test(document.getElementById('rai-am-conclusion').textContent));
        const cut = await S.evaluate(() => { const m = document.getElementById('rai-am-conclusion').getBoundingClientRect(); return m.bottom - innerHeight; });
        assert.ok(cut <= 0.5, '안내가 화면 아래로 ' + cut + 'px 잘림');
        await S.fill('#rai-p-conclusion', '오차 원인을 데이터에서 어떻게 확인할까?');
        await S.click('[data-askbtn="conclusion"]');
        await S.waitForFunction(() => /✅ 보냄/.test(document.getElementById('rai-am-conclusion').textContent));
        const key = [...app.db.docs.keys()].find(k => k.startsWith('labClasses/' + space + '/aiAsk/'));
        Object.assign(app.db.docs.get(key), { status: 'done', answer: '어느 점이 직선에서 벗어났나?', used: 1, limit: 20, answeredAt: new Date() });
        await S.waitForSelector('#rai-l-conclusion .rai-a', { timeout: 15000 });
        assert.equal((await S.textContent('#rai-am-conclusion')).trim(), '', '답이 온 뒤에는 보냄 글이 없음');
        assert.equal(await S.locator('.rai-pop').count(), 0, '보내면 팝업이 닫힘');
        if (process.env.RAI_SHOTS) await S.screenshot({ path: path.join(process.env.RAI_SHOTS, 'phone-answer.png'), fullPage: true });
        assert.match(await S.textContent('[data-askopen="conclusion"]'), /남은 질문 1 \/ 2/);
        // 결과 · 점검 쪽으로 바꿔 보기
        await S.click('.rai-view button[data-tab="rest"]');
        assert.ok(await S.isVisible('#concl-sum')); assert.equal(await S.isVisible('#report-ai'), false);
        await S.click('.rai-view button[data-tab="report"]');
        assert.equal(await S.isVisible('#concl-sum'), false); assert.ok(await S.isVisible('#rai-t-conclusion'));
        assert.match(await S.textContent('#rai-r-conclusion'), /남은 질문 1 \/ 2/);
        assert.deepEqual(errors, []);
    } finally {
        await browser.close(); api.closeAllConnections(); api.close(); stat.closeAllConnections(); stat.close();
    }
});
