// 💬 AI 채팅으로 고치기 (2026-12-14, js/edit-chat.js): 세 범위(이 페이지 / 이 실험 전체 / 사이트 전체), 💡 다른 곳에도 고르기, 📷 사진,
// 📱 학생 화면 칸에서 고치기, 💾 저장(다른 페이지·설명 장·사이트 전체), 사이트 전체 낱말이 모든 방문자 화면에 (js/site-edit.js).
// 가짜 저장소·가짜 Claude·가짜 Firestore REST. SHOTS=폴더 면 화면을 찍음
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { loadLabStore, labServer, configJs } = require('./fake-lab-store.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..');
const SHOTS = process.env.SHOTS || '';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

// Firestore REST 모양으로 (js/site-edit.js 가 읽는 문서)
function toRest(v) {
    if (Array.isArray(v)) return { arrayValue: { values: v.map(toRest) } };
    if (v && typeof v === 'object') return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toRest(x)])) } };
    if (typeof v === 'number') return { integerValue: String(v) };
    if (typeof v === 'boolean') return { booleanValue: v };
    return { stringValue: String(v) };
}
function section(user, name) {
    const at = user.indexOf('[' + name + ']'); if (at < 0) return null;
    const from = user.indexOf('\n', at) + 1, end = user.indexOf('\n\n[', from);
    return JSON.parse(user.slice(from, end < 0 ? undefined : end));
}

test('💬 AI 채팅: 세 범위 · 다른 곳에도 · 사진 · 학생 화면 · 저장', { skip: !chromium && 'playwright 없음', timeout: 300000 }, async () => {
    const app = loadLabStore(), api = labServer(app);
    const stat = http.createServer((req, res) => {
        const p = path.join(REPO, decodeURIComponent(new URL(req.url, 'http://x').pathname));
        fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end(); }
            res.writeHead(200, { 'Content-Type': ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.md': 'text/markdown' }[path.extname(p)] || 'text/plain') + '; charset=utf-8' }); res.end(d); });
    });
    await new Promise(r => api.listen(0, r)); await new Promise(r => stat.listen(0, r));
    const API = 'http://127.0.0.1:' + api.address().port + '/exec', ROOT = 'http://127.0.0.1:' + stat.address().port + '/';
    const browser = await chromium.launch(), errors = [], aiCalls = [], pick = {};
    const ctx = async (opt, user, name, site) => {
        const c = await browser.newContext(opt);
        await c.route('**/js/pendulum-config.js', r => r.fulfill({ contentType: 'text/javascript', body: configJs(API) }));
        await c.route(/cdn\.jsdelivr|cdnjs/, r => r.fulfill({ contentType: 'text/javascript', body: '' }));
        await c.route(/gstatic|accounts\.google/, r => r.abort());
        await c.route(/firestore\.googleapis\.com/, r => {
            const d = app.db.docs.get('siteEdits/site');
            if (!d) return r.fulfill({ status: 404, contentType: 'application/json', body: '{}', headers: { 'access-control-allow-origin': '*' } });
            r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ fields: toRest({ words: d.words, pages: d.pages }).mapValue.fields }) });
        });
        await c.route(/api\.anthropic\.com/, r => {
            const body = JSON.parse(r.request().postData() || '{}');
            aiCalls.push(body);
            const content = body.messages[0].content, user = Array.isArray(content) ? content.find(x => x.type === 'text').text : content;
            const page = section(user, '이 페이지 글') || [];
            let j;
            if (/^\[범위\] 🧪/.test(user)) {
                const other = section(user, '다른 페이지 pendulum-measure 글') || [], slides = section(user, '설명 장') || [];
                const h = page.find(x => x.tag === 'h1'), oh = other.find(x => x.tag === 'h1');
                pick.page = h.text; pick.other = oh.text; pick.slide = slides[0].title;
                j = { reply: '제목을 맞췄어요. 다른 페이지와 설명 장에도 같게 할까요?', changes: [{ id: h.id, text: '진자로 g 구하기' }],
                    also: [{ id: oh.id, text: '진자로 g 구하기 (폰)', why: '같은 실험 제목을 맞춤' }, { id: slides[0].id, field: 'title', text: '진자로 g 구하기', why: '설명 장 첫 장' }] };
            } else if (/^\[범위\] 🌐/.test(user)) {
                j = { reply: '모든 페이지에서 바꿀게요.', changes: [], words: [{ from: '측정값', to: '잰 값' }, { from: '흔', to: '짧음' }] };
            } else {
                const img = Array.isArray(content) && content.find(x => x.type === 'image');
                pick.img = img ? img.source.media_type : '';
                const p = page.find(x => x.tag === 'h2');
                j = { reply: '사진 속 제목을 바꿨어요.', changes: [{ id: p.id, text: '흔들림 없는 제목' }] };
            }
            r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ content: [{ type: 'text', text: JSON.stringify(j) }] }) });
        });
        await c.addInitScript(([u, s]) => { if (u) localStorage.setItem('lab-store:fake-user', JSON.stringify(u)); if (s) window.SITE_EDIT_TEST = true;
            sessionStorage.setItem('report-ai-teacher:key:claude', 'sk-ant-chat'); localStorage.setItem('report-ai-teacher:provider', 'claude'); }, [user, site]);
        const pg = await c.newPage();
        pg.on('pageerror', e => errors.push(name + ': ' + e.message)); pg.on('dialog', d => d.accept());
        return pg;
    };
    const shot = async (pg, f) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await pg.screenshot({ path: path.join(SHOTS, f) }); } };
    const T1 = { uid: 'teacher-1', google: true, teacher: true };
    try {
        const T = await ctx({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: SHOTS ? 2 : 1 }, T1, 'T');
        await T.goto(ROOT + 'projects/pendulum-report.html?pedit=1');
        await T.waitForFunction(() => /고친 것이 없어요/.test((document.getElementById('peMsg') || {}).textContent || ''));
        await T.waitForFunction(() => !!window.EditChat);
        await T.click('#peAI');
        await T.waitForSelector('.pe-chat:not([hidden])');
        await T.waitForFunction(() => !document.querySelector('[data-scope="site"]').hidden, null, { timeout: 5000 });

        // ---- 📄 이 페이지 + 📷 사진 ----
        await T.setInputFiles('#pePhotoIn', { name: 'shot.png', mimeType: 'image/png', buffer: PNG });
        await T.waitForSelector('#peThumbs img');
        await T.fill('#peChatIn', '사진 속 제목 바꿔 줘');
        await T.press('#peChatIn', 'Enter');
        await T.waitForSelector('.pe-card');
        assert.equal(pick.img, 'image/jpeg', '사진은 JPEG 로 줄여 AI 에게');
        assert.match(await T.textContent('.pe-card'), /‘흔들림’ 대신 ‘오차/, '용어 사전 점검');
        await T.click('.pe-card [data-go="skip"]');
        assert.equal(await T.$$eval('[data-pe-text]', l => l.length), 0, '안 해요 = 그대로');

        // ---- 🧪 이 실험 전체: 다른 페이지·설명 장은 💡 (골라 두지 않음) ----
        await T.click('[data-scope="exp"]');
        await T.fill('#peChatIn', '실험 제목을 "진자로 g 구하기"로');
        await T.click('#peSend');
        await T.waitForSelector('.pe-card:not(.done)');
        const boxes = await T.$$eval('.pe-card:not(.done) input[data-i]', l => l.map(e => e.checked));
        assert.deepEqual(boxes, [true, false, false], '💡 다른 곳은 골라 두지 않음');
        assert.match(await T.textContent('.pe-card:not(.done)'), /다른 곳에도[\s\S]*pendulum-measure[\s\S]*설명 장/);
        await shot(T, 'chat-1-실험-전체.png');
        await T.check('.pe-card:not(.done) input[data-i="1"]');
        await T.check('.pe-card:not(.done) input[data-i="2"]');
        await T.click('.pe-card:not(.done) [data-go="apply"]');
        assert.equal(await T.textContent('h1'), '진자로 g 구하기');
        assert.match(await T.textContent('#peCount'), /고친 곳 1 · 다른 페이지 1 · 설명 장 1 · ● 저장 안 함/);
        // ↶ 되돌리기는 다른 곳까지 함께
        await T.click('#peUndo');
        assert.match(await T.textContent('#peCount'), /^고친 곳 0 · ● 저장 안 함/);
        assert.notEqual(await T.textContent('h1'), '진자로 g 구하기');
        // 다시 받아 적용
        await T.fill('#peChatIn', '다시');
        await T.click('#peSend');
        await T.waitForSelector('.pe-card:not(.done)');
        await T.check('.pe-card:not(.done) input[data-i="1"]');
        await T.check('.pe-card:not(.done) input[data-i="2"]');
        await T.click('.pe-card:not(.done) [data-go="apply"]');
        assert.ok(aiCalls.at(-1).messages[0].content.includes('[지난 대화]\n선생님:'), '지난 대화를 함께 보냄');

        // ---- 🌐 사이트 전체 낱말 ----
        await T.click('[data-scope="site"]');
        await T.fill('#peChatIn', '측정값을 잰 값으로 모든 페이지에서');
        await T.click('#peSend');
        await T.waitForSelector('.pe-card:not(.done)');
        assert.equal(await T.$$eval('.pe-card:not(.done) li', l => l.length), 1, '바꿀 말을 품은 낱말(흔 → 짧음)… 한 글자는 버림');
        await T.click('.pe-card:not(.done) [data-go="apply"]');
        await T.waitForFunction(() => document.body.innerText.includes('잰 값'));
        await shot(T, 'chat-2-사이트-전체.png');

        // ---- 💾 저장: 이 페이지 · 다른 페이지 · 설명 장 · 사이트 전체 ----
        await T.click('#peSave');
        await T.waitForFunction(() => /저장했어요/.test(document.getElementById('peMsg').textContent));
        const me = app.db.docs.get('pageEdits/teacher-1/pages/pendulum-report'), other = app.db.docs.get('pageEdits/teacher-1/pages/pendulum-measure');
        assert.equal(me.ops[0].text, '진자로 g 구하기');
        assert.equal(other.ops[0].text, '진자로 g 구하기 (폰)');
        assert.equal(other.ops[0].of, pick.other);
        const les = app.db.docs.get('lessonEdits/teacher-1/exps/pendulum');
        assert.ok(JSON.stringify(les.stages).includes('진자로 g 구하기'), '설명 장 저장');
        assert.deepEqual(app.db.docs.get('siteEdits/site').words, [{ from: '측정값', to: '잰 값' }]);
        assert.ok(!JSON.stringify([...app.db.docs.values()]).includes('sk-ant'), '키는 저장소로 가지 않음');

        // 다른 페이지를 편집 화면으로 열면 정적 글을 찾아 바꿔 둠
        const T2 = await ctx({ viewport: { width: 1280, height: 800 } }, T1, 'T2');
        await T2.goto(ROOT + 'projects/pendulum-measure.html?pedit=1');
        await T2.waitForFunction(() => document.querySelector('h1') && document.querySelector('h1').textContent === '진자로 g 구하기 (폰)');

        // ---- 📱 학생 화면 칸에서 고치기 ----
        await T.click('#peChatX');
        await T.click('#pePhone');
        await T.waitForSelector('.pe-phone[open] iframe');
        const fr = await (await T.$('#pePhoneFrame')).contentFrame();
        await fr.waitForFunction(() => document.documentElement.classList.contains('pe-embed') && !document.documentElement.classList.contains('pe-locked'));
        await fr.waitForFunction(() => document.querySelector('h1').textContent === '진자로 g 구하기', null, { timeout: 8000 });
        assert.equal(await fr.evaluate(() => getComputedStyle(document.querySelector('.pe-bar')).display), 'none', '칸 안에는 띠 없음');
        assert.ok((await fr.evaluate(() => innerWidth)) <= 390);
        await shot(T, 'chat-3-학생-화면.png');
        await fr.click('h1');
        await fr.waitForSelector('.pe-pop[open]');
        await fr.fill('#peText', '진자 실험');
        await fr.click('.pe-pop[open] [data-act="text"]');
        await T.waitForFunction(() => /고친 곳 1/.test(document.getElementById('peCount').textContent) && document.querySelector('h1').textContent === '진자 실험');
        await T.keyboard.press('Escape');

        // ---- 학생(로그인 없음): 사이트 전체 낱말은 수업 없이 연 화면에도 ----
        const S = await ctx({ viewport: { width: 1280, height: 800 } }, null, 'S', true);
        await S.goto(ROOT + 'projects/pendulum-report.html');
        await S.waitForFunction(() => document.body.textContent.includes('잰 값'), null, { timeout: 8000 });
        assert.equal(await S.evaluate(() => document.body.textContent.includes('측정값')), false);
        assert.equal(await S.evaluate(() => !!window.PageEdit), false);

        // ---- 사이트 관리 교사가 아니면 🌐 단추가 없음 ----
        const N = await ctx({ viewport: { width: 1280, height: 800 } }, { uid: 'teacher-2', google: true, teacher: false }, 'N');
        await N.goto(ROOT + 'projects/planck-led.html?pedit=1');
        await N.waitForFunction(() => !!window.EditChat);
        await N.click('#peAI');
        await N.waitForTimeout(400);
        assert.equal(await N.isVisible('[data-scope="site"]'), false);
        // 폰: 채팅 칸이 아래에서 올라오고 가로 스크롤 없음
        await N.setViewportSize({ width: 375, height: 760 });
        assert.equal(await N.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
        const r = await N.$eval('.pe-chat', e => e.getBoundingClientRect().toJSON());
        assert.ok(r.left === 0 && Math.round(r.bottom) === 760 && r.top > 100, JSON.stringify(r));
        assert.deepEqual(await N.$$eval('.pe-chat button', l => l.filter(e => e.offsetParent && !e.closest('.pe-thumb') && e.getBoundingClientRect().height < 43.5).map(e => e.textContent)), []);
        await shot(N, 'chat-4-폰.png');
        assert.deepEqual(errors, []);
    } finally { await browser.close(); api.close(); stat.close(); }
});
