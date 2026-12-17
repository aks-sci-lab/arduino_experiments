// 🤖 수업 자료 편집 'AI 에게 부탁하기' (2026-12-09): 키 넣기 → 부탁 → 고친 안(바뀐 곳·규칙 점검) → 🔁 걸린 것 다시 → ✅ 적용 → ↶ 되돌리기 → 💾 저장
// AI 는 가짜 Claude 서버 (브라우저에서 바로 부름, 키는 저장소로 가지 않음). 375px·1280 가로 스크롤 없음·단추 44px. SHOTS=폴더 면 화면을 찍음
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { loadLabStore, labServer, configJs } = require('./fake-lab-store.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..');
const SHOTS = process.env.SHOTS || '';

test('AI 에게 부탁하기 → 미리보기·점검 → 적용·되돌리기·저장', { skip: !chromium && 'playwright 없음', timeout: 240000 }, async () => {
    const app = loadLabStore(), api = labServer(app);
    const stat = http.createServer((req, res) => {
        const p = path.join(REPO, decodeURIComponent(new URL(req.url, 'http://x').pathname));
        fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end(); }
            res.writeHead(200, { 'Content-Type': ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }[path.extname(p)] || 'text/plain') + '; charset=utf-8' }); res.end(d); });
    });
    await new Promise(r => api.listen(0, r)); await new Promise(r => stat.listen(0, r));
    const API = 'http://127.0.0.1:' + api.address().port + '/exec', ROOT = 'http://127.0.0.1:' + stat.address().port + '/';
    const browser = await chromium.launch(), errors = [], aiCalls = [];
    // 가짜 AI: 첫 답은 80자 넘는 본문(점검에 걸림) + 새 응답 장, 다시 부탁하면 짧게
    const replies = [
        { summary: '둘째 장을 고치고 응답 물음 장을 더했어요.', slides: [
            { from: 1, title: '힘이란? (AI)', body: '<p>' + '공을 세게 차면 더 멀리 가요. '.repeat(5) + '</p><script>window.__x=1</script>' },
            { from: null, kind: 'ask', title: '어느 쪽이 더 셀까?', ask: '어느 쪽이 공을 더 세게 밀까요?', reveal: '<p>힘이 큰 쪽이에요.</p>', resp: { type: 'pick', choices: ['발로 세게', '발로 살살'], answer: 0 } }] },
        { summary: '본문을 80자 안으로 줄였어요.', slides: [
            { from: 1, title: '힘이란? (AI)', body: '<p>공을 <b>세게</b> 차면 더 멀리 가요.</p>', note: '<p>더 긴 설명은 여기에.</p>' },
            { from: null, kind: 'ask', title: '어느 쪽이 더 셀까?', ask: '어느 쪽이 공을 더 세게 밀까요?', reveal: '<p>힘이 큰 쪽이에요.</p>', resp: { type: 'pick', choices: ['발로 세게', '발로 살살'], answer: 0 } }] }
    ];
    const ctx = async (opt, name) => {
        const c = await browser.newContext(opt);
        await c.route('**/js/pendulum-config.js', r => r.fulfill({ contentType: 'text/javascript', body: configJs(API) }));
        await c.route(/cdn\.jsdelivr|cdnjs/, r => r.fulfill({ contentType: 'text/javascript', body: '' }));
        await c.route(/gstatic|accounts\.google/, r => r.abort());
        await c.route(/api\.anthropic\.com/, r => {
            const body = JSON.parse(r.request().postData() || '{}');
            aiCalls.push({ headers: r.request().headers(), body });
            const j = replies[Math.min(aiCalls.length - 1, replies.length - 1)];
            setTimeout(() => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ content: [{ type: 'text', text: '```json\n' + JSON.stringify(j) + '\n```' }] }) }), 200);
        });
        await c.addInitScript(u => { localStorage.setItem('lab-store:fake-user', JSON.stringify(u)); }, { uid: 'teacher-1', google: true, teacher: true });
        const pg = await c.newPage();
        pg.on('pageerror', e => errors.push(name + ': ' + e.message)); pg.on('dialog', d => d.accept());
        return pg;
    };
    const layout = async (pg, n) => {
        assert.equal(await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, n + ' 가로 스크롤');
        const small = await pg.evaluate(() => [...document.querySelectorAll('#aiDlg button, #aiDlg select, #aiDlg input[type=text], #aiDlg input[type=password], #btnAI')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 43.5).map(e => e.id || e.textContent.trim().slice(0, 20)));
        assert.deepEqual(small, [], n + ' 작은 단추');
        assert.equal(await pg.evaluate(() => { const d = document.getElementById('aiDlg'); return d.scrollWidth - d.clientWidth; }), 0, n + ' 팝업 가로 넘침');
    };
    const msgText = call => { const c = call.body.messages[0].content; return Array.isArray(c) ? c.filter(x => x.type === 'text').map(x => x.text).join('\n') : c; };
    const titles = pg => pg.$$eval('#slideList .le-ttl', els => els.map(e => e.textContent));
    const shot = async (pg, f) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await pg.screenshot({ path: path.join(SHOTS, f) }); } };
    try {
        const T = await ctx({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: SHOTS ? 2 : 1 }, 'T');
        await T.goto(ROOT + 'projects/lesson-editor.html#exp=rocket');
        await T.waitForSelector('#slideList .le-item');
        const base = await titles(T);
        await T.click('#slideList .le-pickslide[data-i="1"]');
        await T.click('#btnAI');
        await T.waitForSelector('#aiDlg[open]');
        assert.match(await T.textContent('#aiScope [data-scope="one"]'), /2번/);
        assert.equal(await T.evaluate(() => document.getElementById('aiSet').open), true, '키가 없으면 설정이 펼쳐짐');
        // 키 없이 → 안내
        await T.fill('#aiReq', '더 짧게');
        await T.click('#aiGo');
        assert.match(await T.textContent('#aiMsg'), /API 키/);
        await T.selectOption('#aiProvider', 'claude');
        await T.fill('#aiKey', 'sk-ant-test-123');
        assert.match(await T.textContent('#aiSetSum'), /✅ Claude/);
        await T.fill('#aiReq', '');
        await T.click('#aiChips [data-chip="0"]');
        assert.match(await T.inputValue('#aiReq'), /80자/);
        // 📷 캡처한 화면 붙여넣기 (2026-12-16 선생님) → 작은 사진 · 누르면 뺌 · AI 에게 이미지로
        const paste = () => T.evaluate(() => new Promise(res => {
            const c = document.createElement('canvas'); c.width = 40; c.height = 30; const g = c.getContext('2d'); g.fillStyle = '#e11'; g.fillRect(0, 0, 40, 30);
            c.toBlob(bl => { const dt = new DataTransfer(); dt.items.add(new File([bl], 'cap.png', { type: 'image/png' }));
                document.getElementById('aiReq').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); res(); }, 'image/png');
        }));
        await paste(); await paste();
        await T.waitForFunction(() => document.querySelectorAll('#aiThumbs .le-thumb').length === 2);
        await T.click('#aiThumbs .le-thumb[data-rm="1"]');
        await T.waitForFunction(() => document.querySelectorAll('#aiThumbs .le-thumb').length === 1);
        await shot(T, '1-부탁-팝업.png');
        await layout(T, '1366 부탁');
        await T.click('#aiGo');
        await T.waitForSelector('#aiResPane:not([hidden])');
        // 요청: 브라우저에서 바로, 키·받은 장·규칙
        assert.equal(aiCalls.length, 1);
        assert.equal(aiCalls[0].headers['x-api-key'], 'sk-ant-test-123');
        const content = aiCalls[0].body.messages[0].content;
        assert.ok(Array.isArray(content) && content[0].type === 'image' && content[0].source.media_type === 'image/jpeg', '붙인 사진이 AI 에게 감');
        assert.match(content[content.length - 1].text, /화면 사진 1장/);
        assert.equal(aiCalls[0].headers['anthropic-dangerous-direct-browser-access'], 'true');
        assert.ok(aiCalls[0].body.max_tokens >= 4000);
        assert.match(aiCalls[0].body.system, /80자/);
        assert.match(msgText(aiCalls[0]), /\[범위\] 이 장 하나/);
        assert.match(msgText(aiCalls[0]), new RegExp(base[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
        assert.ok(!app.calls.some(c => JSON.stringify(c.body).includes('sk-ant-test')), '키는 저장소로 가지 않음');
        // 결과: 바뀐 곳·점검(80자 걸림)·🔁 다시 단추
        assert.match(await T.textContent('#aiSummary'), /응답 물음/);
        const types = await T.$$eval('#aiDiff .le-dcard', els => els.map(e => e.className.match(/t-(\w+)/)[1]));
        assert.deepEqual(types, ['edit', 'new']);
        assert.match(await T.textContent('#aiChecks'), /2번 장 — 프로젝터 글이 \d+자/);
        assert.equal(await T.isVisible('#aiFix'), true);
        assert.equal(await T.$$eval('#aiDiff script, #aiDiff img', e => e.length), 0, 'AI 글의 스크립트는 거름');
        await T.waitForFunction(() => /AI/.test(document.querySelector('#aiPrevFrame').contentDocument.querySelector('.ls-title')?.textContent || ''));
        assert.equal(await T.evaluate(() => window.__x), undefined);
        assert.deepEqual(await titles(T), base, '적용 전에는 목록이 그대로');
        await shot(T, '2-고친안-점검걸림.png');
        // 🔁 걸린 것 다시 → 부탁에 걸린 것이 붙어 감 → 통과
        await T.click('#aiFix');
        await T.waitForFunction(() => /통과/.test(document.getElementById('aiChecks').textContent));
        assert.match(msgText(aiCalls[1]), /걸린 것[\s\S]*2번 장: 프로젝터 글이/);
        // 새 장 카드를 누르면 오른쪽 미리보기가 그 장
        await T.click('#aiDiff .le-dcard.t-new .le-dhead');
        await T.waitForFunction(() => /더 셀까/.test(document.querySelector('#aiPrevFrame').contentDocument.querySelector('.ls-title')?.textContent || ''));
        await shot(T, '3-고친안-통과.png');
        await T.click('#aiApply');
        await T.waitForFunction(() => !document.getElementById('aiDlg').open);
        const after = await titles(T);
        assert.equal(after[1], '힘이란? (AI)'); assert.equal(after[2], '어느 쪽이 더 셀까?'); assert.equal(after.length, base.length + 1);
        assert.match(await T.textContent('#dirtyMsg'), /저장하지 않은/);
        assert.equal(await T.isVisible('#btnAIUndo'), true);
        assert.match(await T.textContent('#slideList'), /📱 응답/);
        await shot(T, '4-적용뒤-편집화면.png');
        await T.click('#btnSave');
        await T.waitForFunction(() => /저장했어요/.test(document.getElementById('saveMsg').textContent));
        const doc = JSON.stringify(app.db.docs.get('lessonEdits/teacher-1/exps/rocket'));
        assert.match(doc, /힘이란\? \(AI\)/); assert.match(doc, /"resp"/); assert.ok(!/sk-ant/.test(doc));
        // ↶ 되돌리기 → 원래 목록, 다시 적용 후 저장
        await T.click('#btnAIUndo');
        assert.deepEqual(await titles(T), base);
        assert.equal(await T.isVisible('#btnAIUndo'), false);
        await T.click('#btnAI'); await T.waitForSelector('#aiDlg[open]');
        assert.equal(await T.inputValue('#aiKey'), 'sk-ant-test-123', '이 탭에서는 키를 기억');
        await T.click('#aiScope [data-scope="stage"]');
        await T.fill('#aiReq', '더 짧게'); await T.click('#aiGo');
        await T.waitForSelector('#aiResPane:not([hidden])');
        assert.match(msgText(aiCalls[2]), /\[범위\] 이 단계 전체/);
        // 단계 전체에서 첫 장만 받은 답 → 나머지 기본 장은 숨김으로 보여 줌
        assert.ok(await T.$$eval('#aiDiff .le-dcard.t-hide', e => e.length) >= 1);
        await T.click('#aiClose');
        assert.deepEqual(await titles(T), base, '닫으면 그대로');
        // 375px 폰 폭 팝업
        await T.setViewportSize({ width: 375, height: 760 });
        await T.click('#btnAI'); await T.waitForSelector('#aiDlg[open]');
        await layout(T, '375 부탁');
        await T.click('#aiClose');
        await T.close();
        assert.deepEqual(errors, []);
    } finally { await browser.close(); api.close(); stat.close(); }
});
