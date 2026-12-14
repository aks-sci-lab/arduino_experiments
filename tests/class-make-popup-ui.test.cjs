// 실험을 누르면 수업 만들기 (2026-12-11 선생님 "새 수업 만들기를 따로 두지 않고 교사 모드에서 실험을 클릭하면 팝업을 띄워서
// 새 실험 수업으로 만들건지 바로 입장할건지 선택", "새 실험 수업 만들기를 선택하면 수업에 필요한 자료를 입력하게")
// 메인(교사): 실험 카드 → 아래에서 올라오는 팝업(새 실험 수업 만들기 / 바로 입장) → 새 수업: class-teacher.html?new=실험 → 입력 팝업 → 큰 QR
// 학생 화면·수업으로 열 수 없는 카드는 그대로 열림. 로그인 전이면 로그인 뒤 팝업. 375px·노트북·전자칠판 가로 스크롤 없음·단추 44px
// 화면 사진: CLASS_MAKE_SHOTS=<폴더> 를 줄 때만 저장
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { loadLabStore, labServer, configJs } = require('./fake-lab-store.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..');
const SHOTS = process.env.CLASS_MAKE_SHOTS || '';
const QR = 'window.qrcode=function(){return{addData(){},make(){},createSvgTag(){return "<svg data-fake=1 viewBox=\\"0 0 10 10\\"><rect width=10 height=10 /></svg>"}}};';

test('교사: 실험 카드 팝업 → 새 수업 만들기(입력 팝업 → QR) / 바로 입장', { skip: !chromium && 'playwright 없음', timeout: 180000 }, async () => {
    const app = loadLabStore(), api = labServer(app);
    const stat = http.createServer((req, res) => {
        const p = path.join(REPO, decodeURIComponent(new URL(req.url, 'http://x').pathname));
        fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end(); }
            res.writeHead(200, { 'Content-Type': ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(p)] || 'text/plain') + '; charset=utf-8' }); res.end(d); });
    });
    await new Promise(r => api.listen(0, r)); await new Promise(r => stat.listen(0, r));
    const API = 'http://127.0.0.1:' + api.address().port + '/exec', ROOT = 'http://127.0.0.1:' + stat.address().port + '/';
    const browser = await chromium.launch(), errors = [];
    const ctx = async (opt, name, init) => {
        const c = await browser.newContext(opt);
        await c.route('**/js/pendulum-config.js', r => r.fulfill({ contentType: 'text/javascript', body: configJs(API) }));
        await c.route(/cdn\.jsdelivr|cdnjs/, r => r.fulfill({ contentType: 'text/javascript', body: /qrcode/.test(r.request().url()) ? QR : '' }));
        await c.route(/gstatic/, r => r.abort());
        if (init) await c.addInitScript(init);
        const pg = await c.newPage();
        pg.on('pageerror', e => errors.push(name + ': ' + e.message));
        pg.on('dialog', d => d.accept());
        return pg;
    };
    const layout = async (pg, n, root) => {
        assert.equal(await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, n + ' 가로 스크롤');
        const small = await pg.evaluate(r => [...document.querySelectorAll(r + ' button, ' + r + ' select, ' + r + ' a.exp-opt, ' + r + ' input[type=number]')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 43.5).map(e => e.id || e.textContent.trim().slice(0, 20)), root);
        assert.deepEqual(small, [], n + ' 작은 단추');
    };
    // 팝업이 다 올라온 뒤에 잼 (올라오는 0.24 초 동안은 아래가 화면 밖)
    const settled = pg => pg.waitForFunction(() => document.getAnimations().every(a => a.playState !== 'running'));
    const inView = async (pg, sel, n) => {
        const r = await pg.evaluate(s => { const b = document.querySelector(s).getBoundingClientRect(); return { top: b.top, bottom: b.bottom, h: innerHeight }; }, sel);
        assert.ok(r.top >= 0 && r.bottom <= r.h + 1, n + ' 팝업이 화면 안: ' + JSON.stringify(r));
    };
    const shot = async (pg, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await pg.screenshot({ path: path.join(SHOTS, name + '.png') }); } };
    const teacher = () => { localStorage.setItem('home-role:v1', 'teacher'); localStorage.setItem('lab-store:fake-user', JSON.stringify({ uid: 'teacher-1', google: true, teacher: true })); };
    try {
        // ---- 노트북(1366×768): 메인 실험 카드 → 팝업 ----
        const L = await ctx({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: SHOTS ? 2 : 1 }, 'L', teacher);
        await L.goto(ROOT + 'index.html');
        assert.match(await L.textContent('#labsLead'), /실험을 누르면 새 수업을 만들거나 바로 들어가요/);
        await L.click('a.pick-card[href="projects/planck-led.html"]');
        await L.waitForSelector('#expSheet:not([hidden])'); await settled(L);
        assert.match(L.url(), /index\.html$/, '바로 넘어가지 않음');
        assert.match(await L.textContent('#expSheetName'), /플랑크/);
        assert.equal(await L.getAttribute('#expNew', 'href'), 'projects/class-teacher.html?new=planck');
        assert.equal(await L.getAttribute('#expGo', 'href'), 'projects/planck-led.html');
        await inView(L, '.exp-sheet-box', '노트북 메인');
        await layout(L, '노트북 메인 팝업', '#expSheet');
        await shot(L, '1-노트북-실험카드-팝업');
        // Esc·바깥 누르기·그만두기로 닫힘
        await L.keyboard.press('Escape'); assert.equal(await L.isVisible('#expSheet'), false, 'Esc 로 닫힘');
        await L.click('a.pick-card[href="projects/malus-law.html"]'); await L.waitForSelector('#expSheet:not([hidden])');
        await L.mouse.click(10, 10); assert.equal(await L.isVisible('#expSheet'), false, '바깥 눌러 닫힘');
        // 바로 입장 = 수업 없이 실험 페이지
        await L.click('a.pick-card[href="projects/malus-law.html"]'); await L.waitForSelector('#expSheet:not([hidden])');
        await Promise.all([L.waitForURL(/malus-law\.html$/), L.click('#expGo')]);
        await L.goto(ROOT + 'index.html');
        // 수업으로 열 수 없는 카드(데이터 가공 실험실)는 그대로 열림
        await Promise.all([L.waitForURL(/data-lab\.html$/), L.click('a.pick-card[href="projects/data-lab.html"]')]);
        await L.goto(ROOT + 'index.html');

        // ---- 새 실험 수업 만들기 → 입력 팝업 (실험은 정해져 있음) → 만들면 큰 QR ----
        await L.click('a.pick-card[href="projects/planck-led.html"]'); await L.waitForSelector('#expSheet:not([hidden])');
        await Promise.all([L.waitForURL(/class-teacher\.html\?new=planck/), L.click('#expNew')]);
        await L.waitForSelector('#makeSheet:not([hidden])'); await settled(L);
        assert.match(await L.textContent('#makeExp'), /💡[\s\S]*LED 로 플랑크 상수 측정/);
        assert.equal(await L.isVisible('#rowExp'), false, '실험 고르기 칸 없음 (카드에서 골랐음)');
        assert.equal(await L.isVisible('#customRow'), false);
        assert.equal(await L.isVisible('#rowFlow'), true, '진행 방법 고르기');
        // 팝업은 올라오는 움직임(0.24초) 뒤 260ms 에 반 칸으로 옮겨 감 — 움직임이 끝났어도 아직 옮기기 전일 수 있어 기다림
        await L.waitForFunction(() => document.activeElement && document.activeElement.id === 'inBan', null, { timeout: 3000 }).catch(() => {});
        assert.equal(await L.evaluate(() => document.activeElement.id), 'inBan', '반 칸에 바로');
        await inView(L, '.ct-sheet-box', '노트북 입력');
        await layout(L, '노트북 입력 팝업', '#makeSheet');
        await L.fill('#inBan', '3'); await L.fill('#inN', '8'); await L.fill('#inSize', '4');
        assert.match(await L.textContent('#preview'), /8명 → 2개 조/);
        await shot(L, '2-노트북-새수업-입력팝업');
        await L.click('#btnCreate');
        await L.waitForSelector('#classOut:not([hidden])');
        assert.equal(await L.isVisible('#makeSheet'), false, '만든 뒤 팝업 닫힘');
        assert.doesNotMatch(L.url(), /new=/, '주소에서 new= 뺌 (새로고침해도 다시 안 열림)');
        assert.match(L.url(), /#class=[a-z0-9]{24}$/);
        const mine = await app.post({ action: 'myClasses' }, { uid: 'teacher-1', google: true });
        const made = (mine.classes || []).filter(c => c.exp === 'planck');
        assert.equal(made.length, 1, '플랑크 수업 하나 생김'); assert.equal(made[0].ban, 3);
        await shot(L, '3-노트북-만든뒤-QR');
        // 수업 목록의 단추는 '실험 골라 새 수업' (실험 고르기 칸이 보이는 같은 팝업)
        await L.click('#btnToList'); await L.waitForSelector('#viewList:not([hidden])');
        assert.match(await L.textContent('#btnGoMake'), /실험 골라 새 수업/);
        await L.click('#btnGoMake'); await L.waitForSelector('#makeSheet:not([hidden])');
        assert.equal(await L.isVisible('#rowExp'), true); assert.equal(await L.isVisible('#makeExp'), false);
        await L.keyboard.press('Escape'); assert.equal(await L.isVisible('#makeSheet'), false);
        assert.equal(await L.isVisible('#ctTabs'), false);
        assert.equal(await L.locator('#viewSettings #btnCreate').count(), 0, '⚙ 설정 안에 따로 두지 않음');

        // ---- 전자칠판(1920×1080): 가족 행사(팀) 실험 → 팀 수·예비 실험 값 ----
        const B = await ctx({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: SHOTS ? 2 : 1 }, 'B', teacher);
        await B.goto(ROOT + 'index.html');
        await B.click('a.pick-card[href="projects/film-rocket.html"]'); await B.waitForSelector('#expSheet:not([hidden])'); await settled(B);
        await inView(B, '.exp-sheet-box', '칠판 메인'); await layout(B, '칠판 메인 팝업', '#expSheet');
        await shot(B, '4-전자칠판-실험카드-팝업');
        await Promise.all([B.waitForURL(/new=rocket/), B.click('#expNew')]);
        await B.waitForSelector('#makeSheet:not([hidden])'); await settled(B);
        assert.equal(await B.isVisible('#rowTeams'), true, '팀 수'); assert.equal(await B.isVisible('#rowN'), false);
        assert.equal(await B.isVisible('#teamBox'), true, '예비 실험 값');
        await inView(B, '.ct-sheet-box', '칠판 입력'); await layout(B, '칠판 입력 팝업', '#makeSheet');
        await shot(B, '5-전자칠판-행사-입력팝업');
        // 손잡이를 끌어 내리면 닫힘
        const hb = await B.evaluate(() => { const r = document.querySelector('#makeSheet .ct-sheet-handle').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + 2 }; });
        await B.mouse.move(hb.x, hb.y); await B.mouse.down(); await B.mouse.move(hb.x, hb.y + 200, { steps: 8 }); await B.mouse.up();
        assert.equal(await B.isVisible('#makeSheet'), false, '끌어 내려 닫힘');
        assert.doesNotMatch(B.url(), /new=/);

        // ---- 폰(375): 로그인 전에 ?new= → 로그인 뒤 팝업 ----
        const P = await ctx({ viewport: { width: 375, height: 760 }, deviceScaleFactor: SHOTS ? 2 : 1, hasTouch: true, isMobile: true }, 'P', () => localStorage.setItem('home-role:v1', 'teacher'));
        await P.goto(ROOT + 'index.html');
        await P.click('a.pick-card[href="projects/ideal-gas.html"]'); await P.waitForSelector('#expSheet:not([hidden])'); await settled(P);
        await inView(P, '.exp-sheet-box', '폰 메인'); await layout(P, '폰 메인 팝업', '#expSheet');
        await shot(P, '6-폰-실험카드-팝업');
        await Promise.all([P.waitForURL(/new=idealgas/), P.click('#expNew')]);
        await P.waitForSelector('#loginNew:not([hidden])');
        assert.match(await P.textContent('#loginNew'), /로그인하면 ‘이상기체 상태 방정식 검증’ 새 수업 만들기 팝업이 열려요/);
        await P.evaluate(() => localStorage.setItem('lab-store:fake-user', JSON.stringify({ uid: 'teacher-2', google: true })));
        await P.click('#btnLogin');
        await P.waitForSelector('#makeSheet:not([hidden])'); await settled(P);
        assert.match(await P.textContent('#makeExp'), /이상기체/);
        await layout(P, '폰 입력 팝업', '#makeSheet');
        await shot(P, '7-폰-새수업-입력팝업');
        // 아래 '수업 만들기' 단추는 늘 보임 (팝업 안에서 길게 스크롤해도)
        const act = await P.evaluate(() => { const r = document.getElementById('btnCreate').getBoundingClientRect(); return r.bottom <= innerHeight + 1 && r.top >= 0; });
        assert.ok(act, '만들기 단추가 화면 안');
        await P.click('#btnCreate'); await P.waitForSelector('#classOut:not([hidden])');

        // ---- 학생 화면에서는 팝업 없이 그대로 열림 ----
        const S = await ctx({ viewport: { width: 375, height: 760 } }, 'S', () => localStorage.setItem('home-role:v1', 'student'));
        await S.goto(ROOT + 'index.html'); await S.click('#soloBtn');
        await Promise.all([S.waitForURL(/malus-law\.html$/), S.click('a.pick-card[href="projects/malus-law.html"]')]);
        assert.deepEqual(errors, []);
    } finally {
        await browser.close(); api.close(); stat.close();
    }
});
