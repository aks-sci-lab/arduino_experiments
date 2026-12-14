// ✏️ 실험 페이지 글 고치기 (2026-12-09): 선생님이 ?pedit=1 로 글 바꾸기·숨기기·🤖 AI 부탁 → 💾 저장 →
// 그 선생님 수업(?c=)으로 연 학생 화면에만 보임. 다른 선생님 수업·수업 없이 연 화면은 그대로. 가짜 저장소·가짜 Claude. SHOTS=폴더 면 화면을 찍음
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { loadLabStore, labServer, configJs } = require('./fake-lab-store.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..');
const SHOTS = process.env.SHOTS || '';

test('페이지 글 고치기 → 저장 → 내 수업 학생 화면에만', { skip: !chromium && 'playwright 없음', timeout: 240000 }, async () => {
    const app = loadLabStore(), api = labServer(app);
    const stat = http.createServer((req, res) => {
        const p = path.join(REPO, decodeURIComponent(new URL(req.url, 'http://x').pathname));
        fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end(); }
            res.writeHead(200, { 'Content-Type': ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }[path.extname(p)] || 'text/plain') + '; charset=utf-8' }); res.end(d); });
    });
    await new Promise(r => api.listen(0, r)); await new Promise(r => stat.listen(0, r));
    const API = 'http://127.0.0.1:' + api.address().port + '/exec', ROOT = 'http://127.0.0.1:' + stat.address().port + '/';
    const browser = await chromium.launch(), errors = [], aiCalls = [];
    const ctx = async (opt, user, name) => {
        const c = await browser.newContext(opt);
        await c.route('**/js/pendulum-config.js', r => r.fulfill({ contentType: 'text/javascript', body: configJs(API) }));
        await c.route(/cdn\.jsdelivr|cdnjs/, r => r.fulfill({ contentType: 'text/javascript', body: '' }));
        await c.route(/gstatic|accounts\.google/, r => r.abort());
        await c.route(/api\.anthropic\.com/, r => {
            const body = JSON.parse(r.request().postData() || '{}');
            aiCalls.push({ headers: r.request().headers(), body });
            const user = body.messages[0].content, at = user.indexOf('[이 페이지 글]'), list = JSON.parse(user.slice(user.indexOf('[{', at)));
            const note = list.find(x => /^관련 개념/.test(x.text)), btn = list.find(x => x.tag === 'button');
            const j = { summary: '관련 개념 글을 짧게 바꿨어요.', changes: [{ id: note.id, text: '<b>관련 개념</b>: 광자, 에너지띠, 다이오드' }, { id: btn.id, hide: true }, { id: 'p9999', text: '없는 곳' }] };
            r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ content: [{ type: 'text', text: '```json\n' + JSON.stringify(j) + '\n```' }] }) });
        });
        if (user) await c.addInitScript(u => { localStorage.setItem('lab-store:fake-user', JSON.stringify(u)); }, user);
        const pg = await c.newPage();
        pg.on('pageerror', e => errors.push(name + ': ' + e.message)); pg.on('dialog', d => d.accept());
        return pg;
    };
    const shot = async (pg, f) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await pg.screenshot({ path: path.join(SHOTS, f) }); } };
    const T1 = { uid: 'teacher-1', google: true, teacher: true };
    try {
        // ---- 선생님 편집 ----
        const T = await ctx({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: SHOTS ? 2 : 1 }, T1, 'T');
        await T.goto(ROOT + 'projects/planck-led.html?pedit=1');
        await T.waitForSelector('.pe-bar');
        await T.waitForFunction(() => /고친 것이 없어요/.test(document.getElementById('peMsg').textContent));
        // 제목 누르기 → 팝업 → 바꾸기
        await T.click('section[data-step="purpose"] h2');
        await T.waitForSelector('.pe-pop[open]');
        assert.match(await T.textContent('#peWas'), /1\. 실험 목적/);
        await T.fill('#peText', '1. 오늘 알아낼 것');
        await shot(T, '1-글-고치기.png');
        await T.click('.pe-pop[open] [data-act="text"]');
        assert.equal(await T.textContent('section[data-step="purpose"] h2'), '1. 오늘 알아낼 것');
        // 단추는 눌러도 페이지가 넘어가지 않고 고치기 팝업 (다음 단계로 안 감)
        // 안내 글 숨기기
        await T.click('text=이 페이지의 탭 순서는');
        await T.click('.pe-pop[open] [data-act="hide"]');
        assert.equal(await T.$eval('section[data-step="purpose"] p.note:nth-of-type(2)', e => e.classList.contains('pe-hid-edit')), true);
        // ↶ 되돌리기 → 다시 보임, 다시 숨김
        await T.click('#peUndo');
        assert.equal(await T.$$eval('.pe-hid-edit', l => l.length), 0);
        await T.click('text=이 페이지의 탭 순서는');
        await T.click('.pe-pop[open] [data-act="hide"]');
        assert.match(await T.textContent('#peCount'), /고친 곳 2 · ● 저장 안 함/);
        // 💬 AI 채팅 (이 페이지)
        await T.click('#peAI');
        await T.waitForSelector('.pe-chat:not([hidden])');
        await T.fill('#peChatIn', '짧게');
        await T.click('#peSend');
        assert.match(await T.textContent('#peLog .pe-msgb:last-child'), /API 키/);
        await T.selectOption('#peAiProv', 'claude');
        await T.fill('#peAiKey', 'sk-ant-pe-1');
        await T.fill('#peChatIn', '짧게');
        await T.click('#peSend');
        await T.waitForSelector('.pe-card');
        assert.equal(aiCalls[0].headers['x-api-key'], 'sk-ant-pe-1');
        assert.match(aiCalls[0].body.messages[0].content, /\[고친 기록\][\s\S]*1\. 오늘 알아낼 것/, 'AI 가 고친 기록을 봄');
        assert.equal(await T.$$eval('.pe-card li', l => l.length), 2, '없는 id 는 버림');
        await shot(T, '2-AI-고친-안.png');
        // 단추 숨기기는 고르지 않음
        await T.uncheck('.pe-card input[data-i="1"]');
        await T.click('.pe-card [data-go="apply"]');
        await T.click('#peChatX');
        const note = await T.textContent('section[data-step="purpose"] p.note');
        assert.equal(note, '관련 개념: 광자, 에너지띠, 다이오드', '태그 없이 글자만');
        assert.equal(await T.evaluate(() => window.__x), undefined);
        await T.click('#peSave');
        await T.waitForFunction(() => /저장했어요/.test(document.getElementById('peMsg').textContent));
        await shot(T, '3-저장.png');
        const doc = app.db.docs.get('pageEdits/teacher-1/pages/planck-led');
        assert.equal(doc.ops.length, 3);
        assert.ok(!JSON.stringify(doc).includes('sk-ant'), '키는 저장소로 가지 않음');
        // 375px: 가로 스크롤 없음·띠 단추 44px
        await T.setViewportSize({ width: 375, height: 780 });
        assert.equal(await T.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, '375 가로 스크롤');
        assert.deepEqual(await T.$$eval('.pe-bar button, .pe-bar .pe-btn', l => l.filter(e => e.offsetParent && e.getBoundingClientRect().height < 43.5).map(e => e.textContent)), []);
        await shot(T, '4-375.png');

        // ---- 학생: 내 수업 / 다른 선생님 수업 / 수업 없이 ----
        const mine = await app.post({ action: 'createClass', exp: 'planck', ban: 2, nStudents: 4, groupSize: 2 });
        const other = await app.post({ action: 'createClass', exp: 'planck', ban: 3, nStudents: 4, groupSize: 2 }, { uid: 'teacher-2', google: true });
        assert.ok(mine.ok && other.ok, JSON.stringify(mine));
        const S = await ctx({ viewport: { width: 1280, height: 800 } }, null, 'S');
        await S.goto(ROOT + 'projects/planck-led.html?c=' + mine.classCode + '&s=' + mine.space);
        await S.waitForFunction(() => document.documentElement.classList.contains('pe-applied'));
        assert.equal(await S.textContent('section[data-step="purpose"] h2'), '1. 오늘 알아낼 것');
        assert.equal(await S.textContent('section[data-step="purpose"] p.note'), '관련 개념: 광자, 에너지띠, 다이오드');
        assert.equal(await S.isVisible('text=이 페이지의 탭 순서는'), false);
        assert.equal(await S.$$eval('.pe-bar', l => l.length), 0, '학생 화면에 편집 띠 없음');
        await shot(S, '5-학생-화면.png');
        const S2 = await ctx({ viewport: { width: 1280, height: 800 } }, null, 'S2');
        await S2.goto(ROOT + 'projects/planck-led.html?c=' + other.classCode + '&s=' + other.space);
        await S2.waitForTimeout(1500);
        assert.equal(await S2.textContent('section[data-step="purpose"] h2'), '1. 실험 목적', '다른 선생님 수업은 그대로');
        const S3 = await ctx({ viewport: { width: 1280, height: 800 } }, null, 'S3');
        await S3.goto(ROOT + 'projects/planck-led.html');
        await S3.waitForTimeout(800);
        assert.equal(await S3.textContent('section[data-step="purpose"] h2'), '1. 실험 목적');
        assert.equal(await S3.evaluate(() => !!window.PageEdit), false, '수업 없이 연 화면은 편집 도구를 안 받음');

        // ---- 모두 원래대로 → 저장하면 문서가 지워짐 ----
        await T.setViewportSize({ width: 1366, height: 900 });
        await T.click('#peReset');
        assert.equal(await T.textContent('section[data-step="purpose"] h2'), '1. 실험 목적');
        await T.click('#peSave');
        await T.waitForFunction(() => /저장했어요/.test(document.getElementById('peMsg').textContent));
        assert.equal(app.db.docs.has('pageEdits/teacher-1/pages/planck-led'), false);
        assert.deepEqual(errors, []);
    } finally { await browser.close(); api.close(); stat.close(); }
});

test('수업 자료 편집 화면에서 실험 페이지 글 고치기로 가는 길', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const app = loadLabStore(), api = labServer(app);
    const stat = http.createServer((req, res) => {
        const p = path.join(REPO, decodeURIComponent(new URL(req.url, 'http://x').pathname));
        fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(p)] || 'text/plain') + '; charset=utf-8' }); res.end(d); });
    });
    await new Promise(r => api.listen(0, r)); await new Promise(r => stat.listen(0, r));
    const API = 'http://127.0.0.1:' + api.address().port + '/exec', ROOT = 'http://127.0.0.1:' + stat.address().port + '/';
    const browser = await chromium.launch();
    try {
        const c = await browser.newContext({ viewport: { width: 1280, height: 800 } });
        await c.route('**/js/pendulum-config.js', r => r.fulfill({ contentType: 'text/javascript', body: configJs(API) }));
        await c.route(/cdn\.jsdelivr|cdnjs|gstatic|accounts\.google/, r => r.abort());
        await c.addInitScript(() => localStorage.setItem('lab-store:fake-user', JSON.stringify({ uid: 'teacher-1', google: true, teacher: true })));
        const pg = await c.newPage();
        await pg.goto(ROOT + 'projects/lesson-editor.html#exp=thermal');
        await pg.waitForSelector('#slideList .le-item');
        const href = await pg.getAttribute('#btnPageEdit', 'href');
        assert.equal(href, '../projects/thermal-equilibrium.html?pedit=1');
        assert.ok((await pg.$eval('#btnPageEdit', e => e.getBoundingClientRect().height)) >= 43.5);
    } finally { await browser.close(); api.close(); stat.close(); }
});
