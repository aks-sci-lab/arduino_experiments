// ✏️ 메인 화면에서 편집 시작 (2026-12-15 선생님 "편집 기능을 메인 메뉴부터 출발할 수 있게"):
// 교사 화면 첫 줄 '✏️ 화면 편집' 카드 — 구글 로그인한 선생님만·폰에서는 숨김 → 팝업 '무엇을 고칠까요?' → 📖 설명 장(수업 자료 편집) / ✏️ 실험 페이지 → 실험 고르기 → ?pedit=1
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

test('메인 화면 ✏️ 화면 편집: 로그인한 선생님만 · 폰 숨김 · 팝업으로 편집 화면까지', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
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
        // 팝업: 무엇을 고칠까요? → 실험 페이지 → 실험 고르기 → ?pedit=1
        await L.click('#editEntry');
        await L.waitForSelector('.kit-popup', { state: 'visible' });
        assert.match(await L.textContent('.kit-popup'), /무엇을 고칠까요[\s\S]*수업 설명 장[\s\S]*실험 페이지/);
        if (SHOTS) { await L.waitForTimeout(400); await L.screenshot({ path: path.join(SHOTS, '2-무엇을-고칠까요.png') }); }
        await L.click('.kit-popup >> text=✏️ 실험 페이지');
        await L.waitForFunction(() => /어느 실험 페이지/.test(document.body.textContent));
        const labels = await L.$$eval('.kit-popup .kit-item', l => l.map(b => b.textContent));
        assert.ok(labels.some(t => /플랑크/.test(t)) && labels.some(t => /양자점/.test(t)), labels.join(' | '));
        assert.equal(labels.filter(t => /조도 센서|자외선 센서/.test(t)).length, 0, '같은 페이지(환경 센서)는 한 번만');
        if (SHOTS) { await L.waitForTimeout(400); await L.screenshot({ path: path.join(SHOTS, '3-실험-고르기.png') }); }
        await Promise.all([L.waitForURL(/planck-led\.html\?pedit=1$/), L.click('.kit-popup >> text=LED 로 플랑크 상수 측정')]);
        // 📖 설명 장 → 수업 자료 편집 화면
        const L2 = await open({ viewport: { width: 1366, height: 800 } }, T, 'L2');
        await L2.waitForSelector('#editEntry:not([hidden])');
        await L2.click('#editEntry');
        await Promise.all([L2.waitForURL(/projects\/lesson-editor\.html$/), L2.click('.kit-popup >> text=📖 수업 설명 장')]);
        assert.deepEqual(errors.filter(e => !/planck|lesson-editor/i.test(e)), []);
    } finally { await browser.close(); stat.close(); }
});
