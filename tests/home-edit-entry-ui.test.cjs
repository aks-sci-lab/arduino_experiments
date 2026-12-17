// ✏️ 메인 화면에서 편집 시작 (2026-12-15 선생님 "편집 기능을 메인 메뉴부터 출발할 수 있게"):
// 교사 화면 첫 줄 '✏️ 화면 편집' 카드 — 구글 로그인한 선생님만·폰에서는 숨김 → 누르면 편집 모드(12-16 선생님) → 실험 카드 → 그 페이지 ?pedit=1, 띠의 📖 설명 장
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
let chromium = null, devices = null; try { ({ chromium, devices } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const ROOT_DIR = path.join(__dirname, '..');
const SHOTS = process.env.SHOTS || '';

// 메인 화면은 사이트 관리용 Firebase(gstatic compat)를 직접 씀 → 그 자리에 가짜 firebase (user = null 이면 로그인 안 함)
const fakeFirebase = user => `window.firebase = {
  initializeApp() {},
  auth() { return { onAuthStateChanged(cb) { setTimeout(() => cb(${JSON.stringify(user)}), 0); return () => {}; }, signOut() { return Promise.resolve(); } }; },
  firestore() { return { collection() { return { doc() { return { get: async () => ({ exists: true, data: () => ({ isTeacher: true }) }) }; }, where() { return this; }, orderBy() { return this; }, limit() { return this; }, get: async () => ({ docs: [], forEach() {}, empty: true, size: 0 }) }; } }; }
};`;

test('메인 화면 ✏️ 화면 편집: 로그인한 선생님만 · 폰 숨김 · 편집 모드에서 누른 실험부터 편집', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const stat = http.createServer((req, res) => {
        const p = path.join(ROOT_DIR, decodeURIComponent(new URL(req.url, 'http://x').pathname));
        fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end(); }
            res.writeHead(200, { 'Content-Type': ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }[path.extname(p)] || 'text/plain') + '; charset=utf-8' }); res.end(d); });
    });
    await new Promise(r => stat.listen(0, r));
    const ROOT = 'http://127.0.0.1:' + stat.address().port + '/';
    const browser = await chromium.launch(), errors = [];
    const open = async (opt, user, name) => {
        const c = await browser.newContext(opt);
        await c.route(/cdn\.jsdelivr|cdnjs/, r => r.fulfill({ contentType: 'text/javascript', body: '' }));
        await c.route(/gstatic/, r => /firebase-app-compat/.test(r.request().url()) ? r.fulfill({ contentType: 'text/javascript', body: fakeFirebase(user) }) : r.fulfill({ contentType: 'text/javascript', body: '' }));
        await c.route(/accounts\.google/, r => r.abort());
        await c.addInitScript(() => localStorage.setItem('home-role:v1', 'teacher'));
        const pg = await c.newPage();
        pg.on('pageerror', e => errors.push(name + ': ' + e.message));
        await pg.goto(ROOT + 'index.html');
        await pg.waitForSelector('#homeTeacher:not([hidden])');
        return pg;
    };
    const T = { uid: 't1', email: 't@example.com', displayName: '선생님', isAnonymous: false };
    try {
        // 로그인 안 함 / 익명(학생 기기) → 카드 없음
        const N = await open({ viewport: { width: 1366, height: 800 } }, null, 'N');
        await N.waitForTimeout(500);
        assert.equal(await N.isVisible('#editEntry'), false, '로그인 전에는 없음');
        const A = await open({ viewport: { width: 1366, height: 800 } }, { uid: 's1', isAnonymous: true }, 'A');
        await A.waitForTimeout(500);
        assert.equal(await A.isVisible('#editEntry'), false, '익명 로그인은 선생님이 아님');
        // 폰 → 카드 없음
        const P = await open(Object.assign({}, devices['iPhone 13']), T, 'P');
        await P.waitForFunction(() => /선생님/.test(document.getElementById('userInfo').textContent));
        assert.equal(await P.isVisible('#editEntry'), false, '폰에서는 숨김');

        // 노트북(24인치) 로그인 → 첫 줄에 카드 (수업 진행 화면과 같은 줄)
        const L = await open({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: SHOTS ? 2 : 1 }, T, 'L');
        await L.waitForSelector('#editEntry:not([hidden])');
        const box = await L.evaluate(() => { const a = document.querySelector('.act-main').getBoundingClientRect(), e = document.getElementById('editEntry').getBoundingClientRect(); return { sameRow: Math.abs(a.top - e.top) < 2, h: e.height }; });
        assert.ok(box.sameRow, '수업 진행 화면과 한 줄'); assert.ok(box.h >= 44);
        if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await L.screenshot({ path: path.join(SHOTS, '1-메인-편집-카드.png') }); }
        // 누르면 편집 모드: 띠 · 카드 점선 · 실험 카드 → 그 실험 페이지 ?pedit=1 (실험 수업 팝업은 안 뜸)
        await L.click('#editEntry');
        await L.waitForSelector('#editBar:not([hidden])');
        assert.equal(await L.getAttribute('#editEntry', 'aria-pressed'), 'true');
        assert.match(await L.textContent('#labsLead'), /편집할 실험 카드/);
        if (SHOTS) { await L.waitForTimeout(600); await L.screenshot({ path: path.join(SHOTS, '2-편집-모드.png') }); }
        await Promise.all([L.waitForURL(/planck-led\.html\?pedit=1$/), L.click('#labsList a[href="projects/planck-led.html"]')]);
        assert.equal(await L.evaluate(() => sessionStorage.getItem('home-edit:v1')), '1');
        // 돌아오면 편집 모드 그대로 → 끝내기 → 카드는 원래대로 실험 수업 팝업
        await L.goBack(); await L.waitForSelector('#editBar:not([hidden])');
        await L.click('#editDone');
        assert.equal(await L.isVisible('#editBar'), false);
        await L.click('#labsList a[href="projects/planck-led.html"]');
        await L.waitForSelector('#expSheet:not([hidden])');
        // 카드 글 고치기 ✏️ (12-16 선생님 "이 카드도 편집할 수 있게"): 사이트 관리 선생님 → 🌐 사이트 전체 pages.index
        const C = await open({ viewport: { width: 1366, height: 800 } }, T, 'C');
        await C.waitForSelector('#editEntry:not([hidden])');
        await C.evaluate(() => {   // 저장소 대신 기억만 (siteEdits/site 문서 하나)
            window.__site = { words: [{ from: '가나', to: '다라' }], pages: { other: [{ tag: 'p', near: '', of: 'x', n: 0, text: 'y' }] } }; window.__calls = [];
            LabStore.call = async (u, b) => { window.__calls.push(b.action); if (b.action === 'siteEditGet') return Object.assign({ ok: true }, JSON.parse(JSON.stringify(window.__site))); if (b.action === 'siteEditSave') { window.__site = { words: b.words, pages: b.pages }; return { ok: true }; } return { ok: false }; };
        });
        // 사이트 관리 선생님이 아니면 안내만
        await C.evaluate(() => { window.homeDev.ls = false; });
        await C.click('#editEntry');
        const th = 'a[href="projects/thermal-equilibrium.html"]';
        await C.click(th + ' .card-edit');
        await C.waitForSelector('.kit-popup >> text=사이트 관리 선생님만');
        assert.equal(await C.evaluate(() => location.pathname.endsWith('index.html')), true, '카드로 넘어가지 않음');
        await C.keyboard.press('Escape'); await C.waitForSelector('.kit-popup', { state: 'detached' });
        await C.evaluate(() => { window.homeDev.ls = true; });
        await C.click(th + ' .card-edit');
        await C.waitForSelector('.card-edit-form input');
        const inputs = C.locator('.card-edit-form input');
        assert.equal(await inputs.nth(0).inputValue(), '열평형 실험');
        await inputs.nth(1).fill('비커 두 개 · 온도 센서 2대');
        if (SHOTS) { await C.waitForTimeout(400); await C.screenshot({ path: path.join(SHOTS, '4-카드-글-고치기.png') }); }
        await C.click('.kit-popup >> text=💾 저장');
        await C.waitForFunction(() => /비커 두 개/.test(document.querySelector('a[href="projects/thermal-equilibrium.html"] small').textContent));
        let site = await C.evaluate(() => window.__site);
        assert.deepEqual(site.words, [{ from: '가나', to: '다라' }], '다른 낱말은 그대로');
        assert.ok(site.pages.other, '다른 페이지는 그대로');
        assert.deepEqual(site.pages.index, [{ tag: 'small', near: 'labsList', of: await C.evaluate(() => document.querySelector('a[href="projects/thermal-equilibrium.html"] small').dataset.seOf), n: 0, text: '비커 두 개 · 온도 센서 2대' }]);
        assert.match(site.pages.index[0].of, /큰 비커/);
        // 원래 글로 → 그 카드 것만 빠짐
        await C.click(th + ' .card-edit');
        await C.click('.kit-popup >> text=원래 글로');
        await C.waitForFunction(() => /큰 비커/.test(document.querySelector('a[href="projects/thermal-equilibrium.html"] small').textContent));
        site = await C.evaluate(() => window.__site);
        assert.equal(site.pages.index, undefined); assert.ok(site.pages.other);
        // 편집 모드가 아니면 ✏️ 안 보임
        await C.click('#editDone');
        assert.equal(await C.isVisible(th + ' .card-edit'), false);
        // 📖 설명 장 → 수업 자료 편집 화면
        const L2 = await open({ viewport: { width: 1366, height: 800 } }, T, 'L2');
        await L2.waitForSelector('#editEntry:not([hidden])');
        await L2.click('#editEntry');
        await Promise.all([L2.waitForURL(/projects\/lesson-editor\.html$/), L2.click('#editBar >> text=📖 수업 설명 장')]);
        // 로그인 안 한 화면에서는 편집 모드가 켜지지 않음 (같은 탭 기억이 있어도)
        await N.evaluate(() => { sessionStorage.setItem('home-edit:v1', '1'); window.homeEdit.auth(); });
        assert.equal(await N.isVisible('#editBar'), false);
        assert.deepEqual(errors.filter(e => !/planck|lesson-editor/i.test(e)), []);
    } finally { await browser.close(); stat.close(); }
});
