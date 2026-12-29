// 교사 연수 페이지도 실험 페이지와 같은 편집 기능 (2026-12-21 선생님 "이것도 원래 실험실의 편집 기능 다 사용할 수 있게 해줘"):
// ① 로그인한 선생님에게 ✏️ 편집 단추 → ?pedit=1 편집 띠 → 글 고치기 · 💬 AI 채팅(이 실험 전체 범위) → 💾 저장 → 내 연수 수업(?c=) 화면에만
// ② 📖 수업 자료 편집에 연수 설명 장 · '이 페이지 글 고치기' 링크
// ③ 메인 화면: 교사 화면에만 '교사 연수' 카드 → 누르면 수업 팝업, ✏️ 화면 편집 모드에서는 연수 페이지 ?pedit=1
// 가짜 저장소 · 가짜 Firebase. SHOTS=폴더 면 화면을 찍음
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { loadLabStore, labServer, configJs } = require('./fake-lab-store.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..');
const SHOTS = process.env.SHOTS || '';
const T1 = { uid: 'teacher-1', google: true, teacher: true };

function statServer() {
    return http.createServer((req, res) => {
        const p = path.join(REPO, decodeURIComponent(new URL(req.url, 'http://x').pathname));
        fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end(); }
            res.writeHead(200, { 'Content-Type': ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }[path.extname(p)] || 'text/plain') + '; charset=utf-8' }); res.end(d); });
    });
}
const shot = async (pg, f) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await pg.waitForTimeout(300); await pg.screenshot({ path: path.join(SHOTS, f) }); } };

test('연수 페이지: ✏️ 편집 단추 → 글 고치기 · AI 채팅 → 저장 → 내 연수 수업에만', { skip: !chromium && 'playwright 없음', timeout: 240000 }, async () => {
    const app = loadLabStore(), api = labServer(app), stat = statServer();
    await new Promise(r => api.listen(0, r)); await new Promise(r => stat.listen(0, r));
    const API = 'http://127.0.0.1:' + api.address().port + '/exec', ROOT = 'http://127.0.0.1:' + stat.address().port + '/';
    const browser = await chromium.launch(), errors = [];
    const ctx = async (opt, user, name) => {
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
    try {
        // 로그인 안 한 브라우저: 단추 없음
        const N = await ctx({ viewport: { width: 1366, height: 900 } }, null, 'N');
        await N.goto(ROOT + 'projects/training.html'); await N.waitForLoadState('load');
        assert.equal(await N.$('#labEditFab'), null, '로그인 전에는 편집 단추 없음');

        // 선생님: 로그인 표시가 남은 뒤 연수 페이지에 ✏️ 단추
        const T = await ctx({ viewport: { width: 1366, height: 900 } }, T1, 'T');
        await T.goto(ROOT + 'projects/lesson-editor.html#exp=training');   // 저장소가 로그인을 알려 표시를 남김
        await T.waitForSelector('#slideList .le-item');
        assert.match(await T.textContent('#expTitle'), /교사 연수/);
        assert.equal(await T.getAttribute('#btnPageEdit', 'href'), '../projects/training.html?pedit=1', '수업 자료 편집 → 연수 페이지 글 고치기');
        await shot(T, '1-수업자료편집-연수.png');
        await T.goto(ROOT + 'projects/training.html');
        await T.waitForSelector('#labEditFab');
        assert.ok((await T.$eval('#labEditFab', e => e.getBoundingClientRect().height)) >= 44, '단추 44px');
        await shot(T, '2-연수-편집단추.png');
        await T.click('#labEditFab');
        await T.waitForSelector('.pe-bar');
        assert.match(T.url(), /training\.html\?pedit=1/);
        await T.waitForFunction(() => /고친 것이 없음/.test(document.getElementById('peMsg').textContent));
        // 글 고치기
        const h2 = 'section[data-step="intro"] .tr-split > .card h2';   // 시작 화면의 '참여 방법' (비유 칸은 4교시 돌아보기로 옮김, 2026-12-28)
        await T.click(h2);
        await T.waitForSelector('.pe-pop[open]');
        await T.fill('#peText', '참여 방법 (우리 학교)');
        await shot(T, '3-연수-글고치기.png');
        await T.click('.pe-pop[open] [data-act="text"]');
        assert.equal(await T.textContent(h2), '참여 방법 (우리 학교)');
        // 💬 AI 채팅: 이 실험 전체 범위가 연수 설명 장과 이어짐
        await T.click('#peAI');
        await T.waitForSelector('.pe-chat:not([hidden])');
        await T.click('.pe-chat [data-scope="exp"]');
        assert.match(await T.textContent('#peScopeNote'), /설명 장/, '이 실험 전체 = 연수 설명 장까지');
        await shot(T, '4-연수-AI채팅.png');
        await T.click('#peChatX');
        await T.click('#peSave');
        await T.waitForFunction(() => /저장함/.test(document.getElementById('peMsg').textContent));
        assert.equal(app.db.docs.get('pageEdits/teacher-1/pages/training').ops.length, 1);

        // 내 연수 수업으로 연 참여 교사 화면에만 고친 글
        const mine = await app.post({ action: 'createClass', exp: 'training', ban: 1, nStudents: 4, groupSize: 2 });
        assert.ok(mine.ok, JSON.stringify(mine));
        const S = await ctx({ viewport: { width: 1280, height: 800 } }, null, 'S');
        await S.goto(ROOT + 'projects/training.html?c=' + mine.classCode + '&s=' + mine.space);
        await S.waitForFunction(() => document.documentElement.classList.contains('pe-applied'));
        assert.equal(await S.textContent(h2), '참여 방법 (우리 학교)');
        assert.equal(await S.$$eval('.pe-bar', l => l.length), 0, '참여 교사 화면에 편집 띠 없음');
        const S2 = await ctx({ viewport: { width: 1280, height: 800 } }, null, 'S2');
        await S2.goto(ROOT + 'projects/training.html'); await S2.waitForTimeout(800);
        assert.equal(await S2.textContent(h2), '참여 방법', '수업 없이 연 화면은 그대로');
        assert.deepEqual(errors, []);
    } finally { await browser.close(); api.close(); stat.close(); }
});

// 메인 화면은 사이트 관리용 Firebase(gstatic compat)를 직접 씀 → 그 자리에 가짜 firebase
const fakeFirebase = user => `window.firebase = {
  initializeApp() {},
  auth() { return { onAuthStateChanged(cb) { setTimeout(() => cb(${JSON.stringify(user)}), 0); return () => {}; }, signOut() { return Promise.resolve(); } }; },
  firestore() { return { collection() { return { doc() { return { get: async () => ({ exists: true, data: () => ({ isTeacher: true }) }) }; }, where() { return this; }, orderBy() { return this; }, limit() { return this; }, get: async () => ({ docs: [], forEach() {}, empty: true, size: 0 }) }; } }; }
};`;

test('메인 화면: 교사 화면에만 교사 연수 카드 → 수업 팝업 · 편집 모드에서는 연수 페이지 편집', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const stat = statServer();
    await new Promise(r => stat.listen(0, r));
    const ROOT = 'http://127.0.0.1:' + stat.address().port + '/';
    const browser = await chromium.launch(), errors = [];
    const open = async (opt, user, role, name) => {
        const c = await browser.newContext(Object.assign({ deviceScaleFactor: SHOTS ? 2 : 1 }, opt));
        await c.route(/cdn\.jsdelivr|cdnjs/, r => r.fulfill({ contentType: 'text/javascript', body: '' }));
        await c.route(/gstatic/, r => /firebase-app-compat/.test(r.request().url()) ? r.fulfill({ contentType: 'text/javascript', body: fakeFirebase(user) }) : r.fulfill({ contentType: 'text/javascript', body: '' }));
        await c.route(/accounts\.google/, r => r.abort());
        await c.addInitScript(r => localStorage.setItem('home-role:v1', r), role);
        const pg = await c.newPage();
        pg.on('pageerror', e => errors.push(name + ': ' + e.message));
        await pg.goto(ROOT + 'index.html');
        return pg;
    };
    const T = { uid: 't1', email: 't@example.com', displayName: '선생님', isAnonymous: false };
    const card = '#labsList a[href="projects/training.html"]';
    try {
        // 학생 화면(수업 없이 실험해 보기)에는 연수 카드 없음
        const P = await open({ viewport: { width: 1366, height: 800 } }, null, 'student', 'P');
        await P.waitForSelector('#homeStudent:not([hidden])');
        await P.click('#soloBtn');
        await P.waitForSelector('#homeLabs:not([hidden])');
        assert.equal(await P.isVisible(card), false, '학생에게는 연수 카드 없음');
        // 교사 화면: 수업 도구에 연수 카드 → 누르면 새 수업/바로 입장 팝업
        const L = await open({ viewport: { width: 1920, height: 1080 } }, T, 'teacher', 'L');
        await L.waitForSelector('#editEntry:not([hidden])');
        assert.equal(await L.isVisible(card), true, '교사 화면에 연수 카드');
        assert.equal(await L.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
        await shot(L, '5-메인-연수카드.png');
        await L.click(card);
        await L.waitForSelector('#expSheet:not([hidden])');
        await shot(L, '6-메인-연수-수업팝업.png');
        await L.keyboard.press('Escape');
        // ✏️ 화면 편집 모드 → 연수 카드 → 연수 페이지 ?pedit=1
        await L.goto(ROOT + 'index.html');
        await L.waitForSelector('#editEntry:not([hidden])');
        await L.click('#editEntry');
        await L.waitForSelector('#editBar:not([hidden])');
        await shot(L, '7-메인-편집모드-연수카드.png');
        await Promise.all([L.waitForURL(/training\.html\?pedit=1$/), L.click(card)]);
        // 375px 교사 화면: 가로 스크롤 없음
        const M = await open({ viewport: { width: 375, height: 780 } }, null, 'teacher', 'M');
        await M.waitForSelector('#homeTeacher:not([hidden])');
        assert.equal(await M.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, '375 가로 스크롤');
        assert.deepEqual(errors.filter(e => !/training|lesson|ClassShare|LabStore/i.test(e)), []);
    } finally { await browser.close(); stat.close(); }
});
