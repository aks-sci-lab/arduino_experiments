// 필름통 로켓: 설명 중에 늦게 들어온 팀 — Playwright, 가짜 저장소, iPhone 13 · 교사 노트북
//  선생님이 설명 장을 띄워 둔 동안 팀이 들어오면 폰은 바로 '👀 앞 화면을 봐요'(대기)로 간다.
//  이때 '하던 곳'이 이름 화면(enter)으로 남아 있으면, 선생님이 설명을 닫을 때 폰이 팀 이름 넣는 화면으로 돌아갔다
//  (2026-12-21 찾음, tests/class-stage-ui.test.cjs 가 가끔 실패하던 까닭). 그래서
//  ① 설명 중에 들어와도 '하던 곳'은 첫 화면(think-intro)
//  ② 설명 중에 새로고침해도 이름 화면이 아니라 대기 화면
//  ③ 선생님이 설명을 닫으면 이름 화면이 아니라 첫 화면, 단계 탭이 보임
//  ④ 고치기 전에 들어와 '하던 곳'이 이름 화면으로 저장된 폰도 이름 화면으로 돌아가지 않음
//  ⑤ 풀이가 열린 뒤 온 팀: 고르는 칸은 닫혀 있고 까닭('풀이가 이미 열림')이 보임 (2026-12-28 전수 조사 14 — 안내가 숨겨져 있었음)
//  ⑥ 설명 중에 온 폰의 이름 화면(위에 '👀 앞 화면 보기' 띠): '시작하기'가 밀지 않고 보임 — 아이폰 SE · 아이폰 13 (전수 조사 15)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { loadLabStore, labServer, configJs } = require('./fake-lab-store.cjs');
let chromium = null, devices = null; try { ({ chromium, devices } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..');
const QR = 'window.qrcode=function(){return{addData(){},make(){},createSvgTag(){return "<svg data-fake=1 viewBox=\\"0 0 10 10\\"><rect width=10 height=10 /></svg>"}}};';
const CHART_STUB = 'window.Chart = class Chart { constructor(c, cfg) { this.data = (cfg && cfg.data) || { datasets: [] }; this.options = {}; } update() {} destroy() {} resize() {} };';

test('로켓: 설명 중에 들어온 팀은 설명이 닫혀도 · 새로고침해도 이름 화면으로 돌아가지 않음', { skip: !chromium && 'playwright 없음', timeout: 180000 }, async () => {
    const app = loadLabStore(), api = labServer(app);
    const stat = http.createServer((req, res) => {
        const p = path.join(REPO, decodeURIComponent(new URL(req.url, 'http://x').pathname));
        fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end(); }
            res.writeHead(200, { 'Content-Type': ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }[path.extname(p)] || 'text/plain') + '; charset=utf-8' }); res.end(d); });
    });
    await new Promise(r => api.listen(0, r)); await new Promise(r => stat.listen(0, r));
    const API = 'http://127.0.0.1:' + api.address().port + '/exec', ROOT = 'http://127.0.0.1:' + stat.address().port + '/';
    const browser = await chromium.launch(), errors = [];
    const ctx = async (opt, name, teacher) => {
        const c = await browser.newContext(opt);
        await c.route('**/js/pendulum-config.js', r => r.fulfill({ contentType: 'text/javascript', body: configJs(API, { pollSeconds: 3 }) }));
        await c.route(/cdn\.jsdelivr|cdnjs/, r => { const u = r.request().url(); r.fulfill({ contentType: 'text/javascript', body: /qrcode/.test(u) ? QR : /chart/i.test(u) ? CHART_STUB : '' }); });
        await c.route(/gstatic/, r => r.abort());
        await c.addInitScript(t => { if (t) localStorage.setItem('lab-store:fake-user', JSON.stringify({ uid: 'teacher-1', google: true, teacher: true })); }, !!teacher);
        const pg = await c.newPage();
        pg.on('pageerror', e => errors.push(name + ': ' + e.message)); pg.on('dialog', d => d.accept());
        return pg;
    };
    const go = (pg, id, t) => pg.waitForSelector('#ev-app[data-screen="' + id + '"]', { timeout: t || 15000 });
    const scr = pg => pg.getAttribute('#ev-app', 'data-screen');
    const lessonOn = pg => pg.waitForFunction(() => { const s = window.__filmRocket && window.__filmRocket.share(); return !!(s && s.lessonNow && s.lessonNow().on); }, null, { timeout: 15000 });
    const lessonOff = pg => pg.waitForFunction(() => !document.documentElement.classList.contains('ev-following'), null, { timeout: 15000 });
    try {
        const c = await app.post({ action: 'createClass', ban: 3, mode: 'team', nTeams: 4, exp: 'rocket', stage: 1 });
        const famUrl = ROOT + 'projects/film-rocket.html?c=' + c.classCode + '&s=' + c.space;
        const classUrl = ROOT + 'projects/class-teacher.html#class=' + c.space + '&view=present';

        // 교사가 먼저 설명 장을 띄워 둠
        const T = await ctx({ viewport: { width: 1920, height: 1080 } }, 'T', true);
        await T.goto(classUrl);
        await T.waitForSelector('#pSlides .ls-slide');

        // ① 늦게 온 팀: 폰이 '설명 중'인 것을 안 뒤에 이름을 넣고 시작 → 바로 대기 화면, 하던 곳은 첫 화면
        const F = await ctx(devices['iPhone 13'], 'F');
        await F.goto(famUrl); await go(F, 'enter');
        await lessonOn(F);
        await F.fill('#ev-name', '늦은 가족'); await F.click('#ev-start');
        await go(F, 'wait');
        assert.match(await F.textContent('.ev-screen'), /앞 화면 보기[\s\S]*늦은 가족/);
        assert.equal(await F.evaluate(() => window.__filmRocket.state().lastReal), 'think-intro', '설명 중에 들어와도 하던 곳은 첫 화면');

        // ② 설명 중에 새로고침 → 이름 화면이 아니라 다시 대기 화면
        await F.reload(); await go(F, 'wait', 20000);
        assert.equal(await F.isVisible('#ev-name'), false, '새로고침해도 이름 넣는 칸이 다시 나오지 않음');

        // ③ 선생님이 발표 보기를 떠남(설명이 닫힘) → 첫 화면으로, 단계 탭 보임
        await T.click('#btnPExit'); await T.click('#btnRunPopList');
        await lessonOff(F);
        await go(F, 'think-intro');
        assert.equal(await F.isVisible('#ev-name'), false, '설명이 닫혀도 이름 넣는 칸으로 돌아가지 않음');
        assert.equal(await F.isVisible('#ev-stages'), true, '단계 탭 보임');
        assert.equal(await F.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, '375px 가로 스크롤 없음');

        // ④ 고치기 전에 들어온 폰(하던 곳이 이름 화면으로 저장됨)도 설명이 닫히면 이름 화면으로 가지 않음
        await T.goto(classUrl); await T.reload();   // 주소의 # 뒤만 바뀌면 다시 읽지 않으므로 새로고침
        await T.waitForSelector('#pSlides .ls-slide');
        await go(F, 'wait');
        await F.evaluate(() => { window.__filmRocket.state().lastReal = 'enter'; });
        await T.click('#btnPExit'); await T.click('#btnRunPopList');
        await lessonOff(F);
        assert.notEqual(await scr(F), 'enter', '저장된 하던 곳이 이름 화면이어도 그리로 가지 않음');
        assert.notEqual(await scr(F), 'wait');
        assert.equal(await F.isVisible('#ev-name'), false);

        // ⑤ 풀이가 열린 뒤에야 물음을 본 팀: 답 칸은 닫혀 있고 까닭이 보임
        await T.goto(classUrl); await T.reload();
        await T.waitForSelector('#pSlides .ls-slide');
        await go(F, 'wait');
        const onForce = () => T.evaluate(() => { const e = document.querySelector('#pSlides .ls-slide'); return !!e && /축구공/.test(e.querySelector('.ls-title').textContent) && e.getAttribute('data-revealed') === '1'; });
        for (let i = 0; i < 6 && !(await onForce()); i++) { await T.keyboard.press('ArrowRight'); await T.waitForTimeout(250); }
        assert.equal(await onForce(), true, '칠판에 축구공 장의 풀이가 열림');
        await F.waitForSelector('.ev-think1.late', { timeout: 15000 });
        assert.equal(await F.isVisible('.ev-think1.late p[role="status"]'), true, '까닭이 보임');
        assert.match(await F.textContent('.ev-think1.late p[role="status"]'), /풀이가 이미 열림/);
        assert.equal(await F.locator('.ev-think1.late .ev-choice:not([disabled])').count(), 0, '늦은 답은 받지 않음');

        // ⑥ 설명 중에 온 폰의 이름 화면: 띠가 붙어도 시작하기 단추가 첫 화면 안 (아이폰 SE 1세대 · SE 3세대 사파리에서 보이는 높이 · 아이폰 13)
        for (const size of [{ width: 320, height: 568 }, { width: 375, height: 553 }, { width: 390, height: 664 }]) {
            const S = await ctx(Object.assign({}, devices['iPhone SE'], { viewport: size }), 'S' + size.width);
            await S.goto(famUrl); await go(S, 'enter');
            await S.waitForSelector('.cs-look-band', { timeout: 15000 });
            const q = await S.evaluate(() => ({ bottom: document.querySelector('#ev-start').getBoundingClientRect().bottom, h: innerHeight, side: document.documentElement.scrollWidth - innerWidth }));
            assert.ok(q.bottom <= q.h, size.width + '×' + size.height + ' 시작하기 아래 끝 ' + Math.round(q.bottom) + ' ≤ ' + q.h);
            assert.equal(q.side, 0, '가로 스크롤 없음');
        }

        assert.deepEqual(errors, []);
    } finally { await browser.close(); api.close(); stat.close(); }
});
