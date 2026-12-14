// ✏️ 빠른 편집 (2026-12-11 선생님 "편집 기능도 최대한 빠르게, 로그인 된 상태에서만 편집할 수 있게"):
// ① 수업 자료 편집 — 손잡이 ⠿ 끌어 놓기로 순서, ⋯ 아래 작은 창(복제·맨 위로·지우기), 지우기 → 알림의 ↶ 되돌리기, 새 장 숨기기 저장
// ② 실험 페이지 — 로그인한 선생님 브라우저에만 ✏️ 편집 단추, 로그인 전 ?pedit=1 은 잠김(글 눌러도 팝업 없음). 가짜 저장소. SHOTS=폴더 면 화면을 찍음
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { loadLabStore, labServer, configJs } = require('./fake-lab-store.cjs');
let chromium = null, devices = {}; try { ({ chromium, devices } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..');
const SHOTS = process.env.SHOTS || '';
const T1 = { uid: 'teacher-1', google: true, teacher: true };

async function setup() {
    const app = loadLabStore(), api = labServer(app);
    const stat = http.createServer((req, res) => {
        const p = path.join(REPO, decodeURIComponent(new URL(req.url, 'http://x').pathname));
        fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end(); }
            res.writeHead(200, { 'Content-Type': ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }[path.extname(p)] || 'text/plain') + '; charset=utf-8' }); res.end(d); });
    });
    await new Promise(r => api.listen(0, r)); await new Promise(r => stat.listen(0, r));
    const API = 'http://127.0.0.1:' + api.address().port + '/exec', ROOT = 'http://127.0.0.1:' + stat.address().port + '/';
    const browser = await chromium.launch(), errors = [];
    const ctx = async (opt, name, user) => {
        const c = await browser.newContext(Object.assign({ deviceScaleFactor: SHOTS ? 2 : 1 }, opt));
        await c.route('**/js/pendulum-config.js', r => r.fulfill({ contentType: 'text/javascript', body: configJs(API) }));
        await c.route(/cdn\.jsdelivr|cdnjs/, r => r.fulfill({ contentType: 'text/javascript', body: '' }));
        await c.route(/gstatic|accounts\.google/, r => r.abort());
        if (user) await c.addInitScript(u => { localStorage.setItem('lab-store:fake-user', JSON.stringify(u)); }, user);
        const pg = await c.newPage();
        pg.on('pageerror', e => errors.push(name + ': ' + e.message));
        pg.on('dialog', d => { errors.push(name + ': 브라우저 기본 창 ' + d.message()); d.accept(); });
        return pg;
    };
    const shot = async (pg, f) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await pg.screenshot({ path: path.join(SHOTS, f) }); } };
    const close = async () => { await browser.close(); api.close(); stat.close(); };
    return { app, ROOT, ctx, shot, errors, close };
}
const titles = pg => pg.$$eval('#slideList .le-ttl', els => els.map(e => e.textContent));
async function drag(pg, from, to) {
    const a = await pg.locator('#slideList [data-grip="' + from + '"]').boundingBox(), b = await pg.locator('#slideList .le-item').nth(to).boundingBox();
    await pg.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await pg.mouse.down();
    const ty = b.y + b.height / 2 + (to > from ? 6 : -6);
    for (let k = 1; k <= 8; k++) await pg.mouse.move(a.x + a.width / 2, a.y + a.height / 2 + (ty - a.y - a.height / 2) * k / 8);
    await pg.mouse.up();
}

test('설명 장: 끌어 놓기·복제·지우기 되돌리기·새 장 숨기기', { skip: !chromium && 'playwright 없음', timeout: 240000 }, async () => {
    const S = await setup();
    try {
        for (const [name, opt] of [['노트북', { viewport: { width: 1280, height: 900 } }], ['폰', devices['iPhone 13']]]) {
            const T = await S.ctx(opt, name, T1);
            await T.goto(S.ROOT + 'projects/lesson-editor.html#exp=rocket');
            await T.waitForSelector('#slideList .le-item');
            const base = await titles(T);
            // 끌어 놓기: 1번 → 3번 자리
            await drag(T, 0, 2);
            assert.deepEqual((await titles(T)).slice(0, 3), [base[1], base[2], base[0]], name + ' 끌어 놓기');
            assert.match(await T.textContent('#dirtyMsg'), /저장하지 않은/);
            await T.waitForSelector('.le-toast');
            // ⋯ → 복제 (3번 장 바로 아래, 새 장)
            await T.click('#slideList button[data-op="more"][data-i="2"]');
            await T.waitForSelector('#slideMenu[open]');
            await T.waitForFunction(() => document.getAnimations().every(a => a.playState !== 'running'));   // 올라오는 동안 재지 않음
            const sheet = await T.$eval('#slideMenu', e => { const r = e.getBoundingClientRect(); return { bottom: Math.round(innerHeight - r.bottom), w: r.width }; });
            assert.ok(sheet.bottom <= 1, name + ' 작은 창은 화면 아래에 붙음 ' + sheet.bottom);
            await S.shot(T, 'editor-' + name + '-1-더하기창.png');
            await T.click('#slideMenu [data-mop="dup"]');
            let t = await titles(T);
            assert.equal(t[3], base[0] + ' (복제)', name + ' 복제');
            assert.match(await T.textContent('#slideList .le-item:nth-child(4)'), /새 장/);
            // ⋯ → 맨 위로
            await T.click('#slideList button[data-op="more"][data-i="3"]');
            await T.click('#slideMenu [data-mop="top"]');
            assert.equal((await titles(T))[0], base[0] + ' (복제)', name + ' 맨 위로');
            // ⋯ → 지우기 (새 장은 곧바로) → 알림의 ↶ 되돌리기
            const n0 = (await titles(T)).length;
            await T.click('#slideList button[data-op="more"][data-i="0"]');
            assert.equal(await T.isVisible('#slideMenu [data-mop="del"]'), true);
            await T.click('#slideMenu [data-mop="del"]');
            assert.equal((await titles(T)).length, n0 - 1, name + ' 지움');
            await S.shot(T, 'editor-' + name + '-2-지운뒤-되돌리기.png');
            await T.click('.le-toast button');
            assert.equal((await titles(T))[0], base[0] + ' (복제)', name + ' 되돌리기');
            // 기본 장은 ⋯ 에 지우기가 없음 (숨기기만)
            await T.click('#slideList button[data-op="more"][data-i="1"]');
            assert.equal(await T.isVisible('#slideMenu [data-mop="del"]'), false, '기본 장은 지우기 없음');
            await T.click('#slideMenu [data-mop="close"]');
            // 새 장도 👁 로 숨김 (지우지 않음)
            await T.click('#slideList button[data-op="hide"][data-i="0"]');
            assert.match(await T.textContent('#slideList .le-item:nth-child(1)'), /숨김/);
            assert.equal(await T.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, name + ' 가로 스크롤');
            const small = await T.$$eval('#slideList button', els => els.filter(e => e.getBoundingClientRect().height < 43.5).length);
            assert.equal(small, 0, name + ' 단추 44px');
            if (name === '노트북') {
                await T.click('#btnSave');
                await T.waitForFunction(() => /저장했어요/.test(document.getElementById('saveMsg').textContent));
                const doc = S.app.db.docs.get('lessonEdits/teacher-1/exps/rocket');
                assert.match(doc.stages.think[0].add, /^my-/);
                assert.equal(doc.stages.think[0].hide, true, '새 장 숨김 저장');
                assert.equal(doc.stages.think[0].title, base[0] + ' (복제)');
            }
            await T.context().close();
        }
        assert.deepEqual(S.errors, []);
    } finally { await S.close(); }
});

test('실험 페이지: 로그인한 선생님에게만 ✏️ 편집 단추, 로그인 전에는 잠김', { skip: !chromium && 'playwright 없음', timeout: 240000 }, async () => {
    const S = await setup();
    try {
        // 학생·로그인 안 한 브라우저: 단추 없음
        const P = await S.ctx(devices['iPhone 13'], '학생', null);
        await P.goto(S.ROOT + 'projects/planck-led.html');
        await P.waitForLoadState('load');
        assert.equal(await P.$('#labEditFab'), null, '학생 화면에는 편집 단추 없음');
        // 로그인 전 ?pedit=1: 잠김, 글을 눌러도 팝업 없음
        await P.goto(S.ROOT + 'projects/planck-led.html?pedit=1');
        await P.waitForFunction(() => /로그인한 선생님만/.test((document.getElementById('peMsg') || {}).textContent || ''));
        assert.equal(await P.isVisible('#peSave'), false);
        assert.equal(await P.isVisible('#peLogin'), true);
        await P.click('section[data-step="purpose"] h2');
        assert.equal(await P.$('.pe-pop[open]'), null, '로그인 전에는 고치기 팝업이 안 열림');
        await S.shot(P, 'page-폰-로그인전-잠김.png');
        await P.context().close();

        // 선생님: 한 번 로그인하면(표시) 실험 페이지마다 ✏️ 단추 → 누르면 편집 띠
        for (const [name, opt] of [['노트북', { viewport: { width: 1366, height: 900 } }], ['폰', devices['iPhone 13']]]) {
            const T = await S.ctx(opt, name, T1);
            await T.goto(S.ROOT + 'projects/lesson-editor.html');   // 저장소가 로그인을 알려 표시를 남김
            await T.waitForSelector('#viewPick:not([hidden])');
            await T.goto(S.ROOT + 'projects/planck-led.html');
            await T.waitForSelector('#labEditFab');
            const fab = await T.$eval('#labEditFab', e => { const r = e.getBoundingClientRect(); return { h: r.height, left: r.left, bottom: innerHeight - r.bottom }; });
            assert.ok(fab.h >= 44, name + ' 단추 44px');
            await S.shot(T, 'page-' + name + '-편집단추.png');
            await T.click('#labEditFab');
            await T.waitForSelector('.pe-bar');
            assert.match(T.url(), /pedit=1/);
            assert.equal(await T.$('#labEditFab'), null, '편집 중에는 단추 없음');
            await T.waitForFunction(() => /고친 것이 없어요/.test(document.getElementById('peMsg').textContent));
            assert.equal(await T.isVisible('#peSave'), true);
            await T.click('section[data-step="purpose"] h2');
            await T.waitForSelector('.pe-pop[open]');
            await S.shot(T, 'page-' + name + '-글고치기.png');
            await T.context().close();
        }
        // 🎬 발표 보기에는 단추 없음
        const B = await S.ctx({ viewport: { width: 1920, height: 1080 } }, '칠판', T1);
        await B.goto(S.ROOT + 'projects/lesson-editor.html'); await B.waitForSelector('#viewPick:not([hidden])');
        await B.goto(S.ROOT + 'projects/planck-led.html?present=1');
        await B.waitForLoadState('load');
        assert.equal(await B.$('#labEditFab'), null, '발표 보기에는 단추 없음');
        assert.deepEqual(S.errors, []);
    } finally { await S.close(); }
});
