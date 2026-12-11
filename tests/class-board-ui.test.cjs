// 📺 전자칠판 연결 (2026-12-11 선생님 "교사용 입장시 로그인 안하고도 인증번호로 입장", 고른 방식 '칠판에 번호·QR, 폰으로 승인') — Playwright, 가짜 저장소
//  전자칠판(1920, 로그인 없음): '📺 전자칠판 — 로그인 없이 열기' → 6자리 연결 번호·QR
//  선생님 폰(iPhone 13, 구글 로그인): QR 주소(#board=번호)로 열면 아래에서 올라오는 창 → 수업 누름 → 전자칠판이 그 수업 발표 보기로
//  전자칠판은 ⚙ 설정·지우기 없음, 새로고침해도 그대로, 폰에서 '끊기' 뒤에는 처음 화면. 수업 화면의 '📺 전자칠판 연결'로 번호 넣기도
//  화면 사진: BOARD_SHOTS=<폴더> 를 주면 저장
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { loadLabStore, labServer, configJs } = require('./fake-lab-store.cjs');
let chromium = null, devices = null; try { ({ chromium, devices } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..');
const SHOTS = process.env.BOARD_SHOTS || '';
const CHART_STUB = 'window.Chart = class Chart { constructor(c, cfg) { this.data = (cfg && cfg.data) || { datasets: [] }; this.options = {}; } update() {} destroy() {} resize() {} };';
const QR = 'window.qrcode=function(){return{addData(){},make(){},createSvgTag(){return "<svg data-fake=1 viewBox=\\"0 0 10 10\\"><rect width=10 height=10 /></svg>"}}};';

test('전자칠판 연결: 번호·QR → 폰 승인 → 발표 보기, 새로고침 유지, 끊기', { skip: !chromium && 'playwright 없음', timeout: 240000 }, async () => {
    const app = loadLabStore(), api = labServer(app);
    const stat = http.createServer((req, res) => {
        const p = path.join(REPO, decodeURIComponent(new URL(req.url, 'http://x').pathname));
        fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end(); }
            res.writeHead(200, { 'Content-Type': ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(p)] || 'text/plain') + '; charset=utf-8' }); res.end(d); });
    });
    await new Promise(r => api.listen(0, r)); await new Promise(r => stat.listen(0, r));
    const API = 'http://127.0.0.1:' + api.address().port + '/exec', ROOT = 'http://127.0.0.1:' + stat.address().port + '/';
    const browser = await chromium.launch(), errors = [];
    let realQr = QR; try { realQr = fs.readFileSync(require.resolve('qrcode-generator/qrcode.js'), 'utf8'); } catch (e) { /* 없으면 가짜 QR */ }
    const ctx = async (opt, name, teacher) => {
        const c = await browser.newContext(opt);
        await c.route('**/js/pendulum-config.js', r => r.fulfill({ contentType: 'text/javascript', body: configJs(API, { pollSeconds: 3 }) }));
        await c.route(/cdn\.jsdelivr|cdnjs/, r => { const u = r.request().url(); r.fulfill({ contentType: 'text/javascript', body: /qrcode/.test(u) ? realQr : /chart/i.test(u) ? CHART_STUB : '' }); });
        await c.route(/gstatic/, r => r.abort());
        await c.addInitScript(t => { if (t && !localStorage.getItem('lab-store:fake-user')) localStorage.setItem('lab-store:fake-user', JSON.stringify({ uid: 'teacher-1', google: true, teacher: true })); }, !!teacher);
        const pg = await c.newPage();
        pg.on('pageerror', e => errors.push(name + ': ' + e.message)); pg.on('console', m => { if (/BOARD-/.test(m.text())) errors.push(name + ' ' + m.text()); }); pg.on('dialog', d => d.accept());
        return pg;
    };
    const dump = async pg => pg.url() + ' | ' + await pg.evaluate(() => ['loginCard', 'viewMain', 'viewList', 'viewClass', 'presentPane', 'boardPair'].map(i => i + ':' + document.getElementById(i).hidden).join(',') + ' | ' + document.getElementById('bpMsg').textContent) + ' | ' + errors.join(';');
    const waitShown = (pg, sel) => pg.waitForSelector(sel, { timeout: 20000 }).catch(async e => { throw new Error(sel + ' 안 보임: ' + await dump(pg)); });
    const shot = async (pg, n) => { if (SHOTS) { await pg.waitForFunction(() => document.getAnimations().every(a => a.playState !== 'running')).catch(() => {}); fs.mkdirSync(SHOTS, { recursive: true }); await pg.screenshot({ path: path.join(SHOTS, n + '.png') }); } };
    const noHScroll = async (pg, n) => assert.equal(await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, n + ' 가로 스크롤');
    try {
        const q = await app.post({ action: 'createClass', ban: 3, nStudents: 4, groupSize: 2, exp: 'qdot', stage: 1 });
        const q2 = await app.post({ action: 'createClass', ban: 4, nStudents: 4, groupSize: 2, exp: 'malus', stage: 1 });
        const other = await app.post({ action: 'createClass', ban: 5, nStudents: 4, groupSize: 2, exp: 'malus' }, { uid: 'teacher-2', google: true });

        // ① 전자칠판: 로그인 없이
        const B = await ctx({ viewport: { width: 1920, height: 1080 } }, 'B', false);
        await B.goto(ROOT + 'projects/class-teacher.html');
        await B.waitForSelector('#btnBoardStart:visible');
        await shot(B, '1-전자칠판-첫화면');
        await B.click('#btnBoardStart');
        await B.waitForFunction(() => /^\d{3} \d{3}$/.test(document.getElementById('bpCode').textContent), null, { timeout: 8000 }).catch(async e => { throw new Error(await B.textContent('#bpMsg') + ' | ' + errors.join(';')); });
        const code = (await B.textContent('#bpCode')).replace(/\D/g, '');
        assert.equal(await B.isVisible('#loginCard'), false, '로그인 카드 대신 번호 화면');
        assert.ok(await B.locator('#bpQr svg').count(), 'QR');
        assert.match(await B.textContent('#bpLeft'), /분 .*초 동안/);
        await noHScroll(B, '전자칠판 번호');
        await shot(B, '2-전자칠판-연결번호');

        // 다른 선생님이 번호를 넣어도 남의 수업은 못 엶 / 없는 번호
        assert.equal((await app.post({ action: 'boardLink', space: q.space, code }, { uid: 'teacher-2', google: true })).ok, false, '남의 수업');

        // ② 선생님 폰: QR 주소로 열기 → 창 → 수업 누르기
        const P = await ctx(devices['iPhone 13'], 'P', true);
        await P.goto(ROOT + 'projects/class-teacher.html#board=' + code);
        await P.waitForSelector('.cb-sheet');
        assert.equal(await P.inputValue('#cbCode'), code.slice(0, 3) + ' ' + code.slice(3), '번호가 미리 들어감');
        assert.equal(await P.locator('.cb-cls').count(), 2, '진행 중인 내 수업 둘 (남의 수업 없음)');
        assert.doesNotMatch(await P.textContent('.cb-sheet'), /5반/);
        await noHScroll(P, '폰 창');
        const tall = await P.evaluate(() => [...document.querySelectorAll('.cb-sheet button')].filter(b => b.getClientRects().length).map(b => b.getBoundingClientRect().height));
        assert.ok(tall.every(h => h >= 44), '단추 44px 이상 ' + tall);
        await shot(P, '3-폰-수업고르기');
        await P.click('.cb-cls[data-space="' + q.space + '"]');
        await P.waitForSelector('#boardToast:not([hidden])');
        assert.match(await P.textContent('#boardToast'), /3반 수업을 열었어요/);
        assert.equal(await P.locator('.cb-sheet').count(), 0, '창 닫힘');
        await shot(P, '4-폰-열었어요');

        // ③ 전자칠판: 저절로 발표 보기
        await waitShown(B, '#presentPane:not([hidden])');
        assert.match(B.url(), new RegExp('class=' + q.space + '&view=present'));
        assert.equal(await B.isVisible('#btnPBoardEnd'), true, '발표 띠에 끊기');
        assert.equal(await B.isVisible('#btnSettings'), false, '⚙ 설정 없음');
        for (let i = 0; i < 60 && !B.frames().some(f => /present=1/.test(f.url())); i++) await B.waitForTimeout(250);
        assert.ok(B.frames().some(f => /present=1/.test(f.url())), '발표용 학생 화면');
        await shot(B, '5-전자칠판-발표보기');
        // 단계 열기는 됨
        await B.click('#btnPOpen').catch(() => {});
        await B.waitForTimeout(300);
        if (await B.isVisible('#btnPAskYes')) await B.click('#btnPAskYes');
        await B.waitForFunction(() => /2 /.test(document.getElementById('pStage').textContent), null, { timeout: 10000 }).catch(() => {});
        assert.equal((await app.get({ action: 'joinInfo', space: q.space })).stage, 2, '전자칠판에서 단계 열기');
        // 수업 목록에는 이 수업 하나, 지우기 단추 없음
        await B.goto(ROOT + 'projects/class-teacher.html');
        await B.waitForSelector('#presentPane:not([hidden])', { timeout: 15000 }).catch(async e => { throw new Error(B.url() + ' | ' + await B.evaluate(() => ['loginCard', 'viewMain', 'viewList', 'viewClass', 'classOut', 'runPane', 'presentPane', 'boardPair'].map(i => i + ':' + document.getElementById(i).hidden).join(',')) + ' | ' + errors.join(';')); });   // 새로고침해도 그 수업 발표 보기로 바로
        await B.evaluate(() => { location.hash = '#x'; });
        await B.waitForSelector('#viewList:not([hidden]) .ct-cls');
        assert.equal(await B.locator('.ct-cls').count(), 1, '연결된 수업 하나만 (새로고침해도 연결 유지)');
        assert.equal(await B.isVisible('[data-del]'), false, '지우기 없음');
        assert.equal(await B.isVisible('#boardBadge'), true);
        assert.match(await B.textContent('#boardBadge'), /전자칠판 연결 · .*까지/);
        await shot(B, '6-전자칠판-새로고침-목록');

        // ④ 폰: 수업 화면의 '📺 전자칠판 연결' → 연결된 전자칠판 목록 → 지금 수업(4반)으로 바꾸기
        await P.goto(ROOT + 'projects/class-teacher.html#class=' + q2.space);
        await P.waitForSelector('#btnBoardLink:visible');
        await P.click('#btnBoardLink');
        await P.waitForSelector('.cb-board');
        assert.match(await P.textContent('.cb-board'), /3반/);
        await shot(P, '7-폰-전자칠판연결-창');
        await P.click('.cb-board button:has-text("지금 수업으로")');
        await P.waitForSelector('#boardToast:not([hidden])');
        assert.equal((await app.post({ action: 'boardList' })).boards[0].space, q2.space);

        // ⑤ 폰에서 끊기 → 전자칠판은 처음 화면 (1분마다 확인 → 시험은 새로고침으로)
        await P.click('#btnBoardLink');
        await P.waitForSelector('.cb-board');
        await P.click('.cb-board button:has-text("끊기")');
        await P.waitForSelector('#boardToast:has-text("끊었어요")');
        assert.equal((await app.post({ action: 'boardList' })).boards.length, 0);
        await B.reload();
        await B.waitForSelector('#btnBoardStart:visible');
        assert.equal(await B.isVisible('#boardBadge'), false);

        // ⑥ 번호를 직접 넣기 + 전자칠판에서 스스로 끊기
        await B.click('#btnBoardStart');
        await B.waitForFunction(() => /^\d{3} \d{3}$/.test(document.getElementById('bpCode').textContent));
        const code2 = (await B.textContent('#bpCode')).replace(/\D/g, '');
        await P.keyboard.press('Escape');   // 끊은 뒤 열려 있던 창 닫기
        assert.equal(await P.locator('.cb-sheet').count(), 0, 'Esc 로 닫힘');
        await P.click('#btnBoardLink');
        await P.waitForSelector('.cb-sheet');
        await P.click('.cb-cls >> nth=0');
        assert.match(await P.textContent('.cb-sheet'), /6자리 번호를 넣어/, '번호 없이 누르면 안내');
        await P.fill('#cbCode', code2);
        await P.click('.cb-cls >> nth=0');
        await P.waitForSelector('#boardToast:not([hidden])');
        await B.waitForSelector('#presentPane:not([hidden]), #viewClass:not([hidden])', { timeout: 15000 });
        assert.match(B.url(), new RegExp('class=' + q2.space));
        await B.click('#btnPBoardEnd');
        await B.waitForSelector('.cb-sheet');
        await shot(B, '8-전자칠판-끊기확인');
        await B.click('.cb-sheet button.danger');
        await B.waitForSelector('#loginCard:not([hidden])');
        assert.match(await B.textContent('#loginMsg'), /끊었어요/);
        assert.equal(await B.isVisible('#presentPane'), false);
        assert.equal((await app.post({ action: 'boardList' })).boards.length, 0);
        assert.equal(other.ok, true);
        assert.deepEqual(errors.filter(e => !/BOARD-/.test(e)), []);
    } finally { await browser.close(); api.close(); stat.close(); }
});
