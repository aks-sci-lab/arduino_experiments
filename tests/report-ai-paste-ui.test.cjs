// 보고서 AI 학생 규칙(붙여넣기 막기·기록, 학생 한 명 한도). 원래 파일 머리:
// 보고서 AI 화면 (js/report-ai.js 학생 · js/class-teacher-ai.js 교사): 가짜 저장소 + 가짜 AI 서버 3곳(Playwright 라우트)
// 교사 로그인 → 키 넣기(3곳 키 시험) → 수업(한도 2) → 학생 질문 → 교사 화면이 답 → 학생에게 표시 → 교사 꺼짐 안내 → 한도 넘음
// → 검증 메모·최종 제출 → 교사 조별 보기·CSV. 키가 학생 화면·저장소 문서에 없는지, 375px·44px
const test = require('node:test');
const { yes } = require('./kit-yes.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { loadLabStore, labServer, configJs } = require('./fake-lab-store.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..');
const CHART_STUB = 'window.Chart = class Chart { constructor(c, cfg) { this.data = (cfg && cfg.data) || { datasets: [] }; this.options = (cfg && cfg.options) || {}; } update() {} destroy() {} resize() {} static register() {} }; window.Chart.helpers = { getRelativePosition: () => ({ x: 0, y: 0 }) };';
const QR = 'window.qrcode=function(){return{addData(){},make(){},createSvgTag(){return "<svg data-fake=1 viewBox=\\"0 0 10 10\\"></svg>"}}};';
const KEYS = { claude: 'sk-ant-TESTKEY-claude-123', gemini: 'AIzaTESTKEY-gemini-456', gpt: 'sk-TESTKEY-gpt-789' };


test('보고서 AI 규칙: 붙여넣기 막기·기록 · 학생 한 명 질문 한도 · 교사 화면 표시 · 수업 밖은 막지 않음', { skip: !chromium && 'playwright 없음', timeout: 240000 }, async () => {
    const app = loadLabStore();
    const api = labServer(app);
    const stat = http.createServer((req, res) => {
        const p = path.join(REPO, decodeURIComponent(new URL(req.url, 'http://x').pathname));
        fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end(); }
            res.writeHead(200, { 'Content-Type': ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(p)] || 'text/plain') + '; charset=utf-8' }); res.end(d); });
    });
    await new Promise(r => api.listen(0, r)); await new Promise(r => stat.listen(0, r));
    const API = 'http://127.0.0.1:' + api.address().port + '/exec', ROOT = 'http://127.0.0.1:' + stat.address().port + '/';
    const browser = await chromium.launch(), errors = [];
    let aiN = 0;
    const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
    const fakeAI = async route => {
        const req = route.request();
        if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
        const json = o => route.fulfill({ status: 200, headers: Object.assign({ 'Content-Type': 'application/json' }, CORS), body: JSON.stringify(o) });
        if (req.method() === 'GET') return json({ data: [{ id: 'claude-sonnet-5-5' }] });
        const body = JSON.parse(req.postData());
        const test = /한 단어/.test(body.system); if (!test) aiN++;
        return json({ content: [{ type: 'text', text: test ? '준비' : !/내 이론에서 빠진 개념/.test(body.messages[0].content) ? '[되묻기]\n식의 어느 글자가 막혔을까?' : '[받음]\n가짜 답: 근거가 되는 값은?' }] });
    };
    const ctx = async (opt, name) => {
        const c = await browser.newContext(opt);
        await c.route('**/js/pendulum-config.js', r => r.fulfill({ contentType: 'text/javascript', body: configJs(API) }));
        await c.route(/cdn\.jsdelivr|cdnjs/, r => { const u = r.request().url(); r.fulfill({ contentType: 'text/javascript', body: /qrcode/.test(u) ? QR : /chart/i.test(u) ? CHART_STUB : '' }); });
        await c.route(/gstatic|accounts\.google/, r => r.abort());
        await c.route(/api\.anthropic\.com/, fakeAI);
        const pg = await c.newPage(); pg.on('pageerror', e => errors.push(name + ': ' + e.message)); pg.on('dialog', d => d.accept()); return pg;
    };
    // 진짜 붙여넣기처럼: paste 이벤트(clipboardData) → 막혀야 함
    //  페이지는 한 번의 붙여넣기에서 연달아 오는 paste·beforeinput 을 한 번으로 세려고 타이머(0ms) 한 번 동안 더 세지 않는다(js/report-ai.js guardBusy).
    //  사람은 그 사이에 두 번 붙여넣지 못하지만 시험은 몇 ms 만에 두 번 보내므로, 그 타이머가 지난 뒤에 돌아온다(먼저 건 타이머가 먼저 돈다).
    //  기다리지 않으면 두 번째 붙여넣기가 가끔 세어지지 않았다(2026-12-10 PR 자동 시험 '1 !== 2', 같은 순서로 180번에 9번)
    const paste = (pg, sel, text) => pg.evaluate(([s, t]) => { const el = document.querySelector(s); el.focus(); const dt = new DataTransfer(); dt.setData('text/plain', t); const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }); el.dispatchEvent(ev); return new Promise(done => setTimeout(() => done(ev.defaultPrevented), 0)); }, [sel, text]);
    // 키보드 클립보드처럼 paste 이벤트 없이 한꺼번에 들어온 글
    const bigType = (pg, sel, text) => pg.evaluate(([s, t]) => { const el = document.querySelector(s); el.focus(); el.value += t; el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: t })); }, [sel, text]);
    try {
        const T = await ctx({ viewport: { width: 1280, height: 900 } }, 'T');
        await T.goto(ROOT + 'projects/class-teacher.html');
        await T.click('#btnLogin');
        await T.waitForSelector('#btnSettings:not([hidden])'); await T.evaluate(() => { const b = document.getElementById('btnSettings'); if (!b.hidden) b.click(); }); await T.evaluate(() => window.ctMake.open());
        await T.fill('#inBan', '2'); await T.fill('#inN', '4'); await T.fill('#inSize', '2'); await T.fill('#inAiLimit', '10'); await T.fill('#inAiSeat', '1');
        await T.selectOption('#inExp', 'malus');
        assert.match(await T.textContent('#preview'), /조마다 10번·학생 한 명 1번/);
        await T.click('#btnCreate');
        await T.waitForSelector('#classOut:not([hidden])');
        await T.evaluate(() => { const b = document.getElementById('btnMain'); if (!b.hidden) b.click(); const r = document.getElementById('btnToRun'); if (r && r.offsetParent) { const m = /class=([a-z0-9]{24})/.exec(location.hash); location.hash = '#class=' + m[1] + '&view=run'; } }); await T.click('#btnStageAll'); await T.waitForFunction(() => /모든 단계를 엶/.test(document.getElementById('stageMsg').textContent));
        const link = await T.getAttribute('#outLink', 'href');
        const space = /[?&]s=(c[a-z0-9]{23})/.exec(link)[1];
        assert.equal(app.db.docs.get('labClasses/' + space).aiSeat, 1);
        await T.evaluate(() => { const b = document.getElementById('btnSettings'); if (!b.hidden) b.click(); }); await T.click('#ctTabs button[data-tab="ai"]');
        await T.selectOption('#aiProvider', 'claude'); await T.fill('#aiKey', 'sk-ant-TEST');
        await T.waitForFunction(() => /AI 답하기 켜짐/.test(document.getElementById('aiDeskNow').textContent), null, { timeout: 10000 });

        const S = await ctx({ viewport: { width: 1280, height: 900 } }, 'S');
        await S.goto(link.replace(/^https?:\/\/[^/]+\//, ROOT));
        await S.waitForSelector('#cs-cpick:not([hidden])');
        await S.selectOption('#cs-cjo', '1'); await S.selectOption('#cs-cnum', '1'); await S.click('#cs-cjoin');
        await S.waitForSelector('.cs-chip:visible, #cs-cjoined:visible');
        await S.click('nav.steps button[data-step="conclusion"]');
        await S.waitForSelector('#report-ai .rai-card');
        const rules = await S.textContent('#report-ai .rai-rules');
        assert.match(rules, /붙여넣기가 막혀 있음/); assert.match(rules, /과정을 묻는 질문만 받음/); assert.match(rules, /이 화면의 AI 만 쓰기/);
        assert.equal(await S.isVisible('#report-ai .rai-class-only'), true);

        // 붙여넣기: 보고서 칸·프롬프트 칸 모두 막히고 셈, 글은 안 들어감
        await S.click('.rai-tabs button[data-tab="theory"]');   // 첫 탭은 1. 목적 '우리 생각'
        await S.fill('#rai-t-theory', '내가 쓴 이론');
        assert.equal(await paste(S, '#rai-t-theory', '인터넷에서 복사한 긴 글'), true);
        assert.equal(await S.inputValue('#rai-t-theory'), '내가 쓴 이론');
        assert.equal(await paste(S, '#rai-p-theory', '복사한 질문'), true);
        await S.waitForSelector('.rai-toast:not([hidden])');
        assert.match(await S.textContent('.rai-toast'), /붙여넣기는 막혀 있음/);
        // 손으로 조금씩 치는 것은 괜찮고, 한꺼번에 30자 넘게 들어오면 '많이 입력'
        await bigType(S, '#rai-t-theory', ' 추가');
        await bigType(S, '#rai-t-theory', ' 가나다라마바사아자차카타파하 가나다라마바사아자차카타파하 가나다');
        let p = await S.evaluate(() => ReportAI.current.state().paste);
        assert.equal(p.n, 2); assert.equal(p.big, 1);
        assert.deepEqual(p.log.map(x => x.w + ':' + x.k), ['theory:paste', 'prompt:theory:paste', 'theory:big']);

        // 학생 한 명 한도 1: 두 번째 질문은 AI 를 부르지 않음
        await S.fill('#rai-h-theory', '각도와 밝기를 잇는 말이 빠진 듯함');
        // AI 가 되물은 질문은 횟수에서 뺌 (2026-12-29)
        await S.fill('#rai-p-theory', '이거 어려운데'); await S.click('[data-askbtn="theory"]');
        await S.waitForFunction(() => /어느 글자가 막혔을까/.test(document.getElementById('rai-l-theory').textContent), null, { timeout: 20000 });
        assert.ok(!/되묻기/.test(await S.textContent('#rai-l-theory .rai-a')));
        assert.equal(aiN, 1); aiN = 0;
        assert.match(await S.textContent('#rai-status'), /나는 0 \/ 1번/);
        await S.fill('#rai-p-theory', '내 이론에서 빠진 개념이 있을까?');
        await S.click('[data-askbtn="theory"]');
        await S.waitForFunction(() => /가짜 답/.test(document.getElementById('rai-l-theory').textContent), null, { timeout: 20000 });
        assert.match(await S.textContent('#rai-status'), /나는 1 \/ 1번/);
        // 한도를 다 쓰면 단추가 꺼지고 띠에 알림 (2026-12-09 전체 기능 가상 수업)
        await S.fill('#rai-p-theory', '한 번 더');
        await S.waitForFunction(() => document.querySelector('[data-askbtn="theory"]').disabled && /학생 한 명 AI 질문 1번을 다 씀/.test(document.getElementById('rai-status').textContent), null, { timeout: 20000 });
        assert.equal(aiN, 1);

        // 저장소에 붙여넣기 기록이 감 (보고서 문서 paste)
        await S.click('.rai-tabs button[data-tab="submit"]');
        await S.waitForFunction(() => /선생님께 저장됨/.test(document.getElementById('rai-save').textContent), null, { timeout: 15000 });
        const rep = [...app.db.docs.entries()].filter(([k]) => k.startsWith('labClasses/' + space + '/reports/'))[0][1];
        assert.equal(rep.paste.n, 2); assert.equal(rep.paste.big, 1); assert.equal(rep.paste.log.length, 3);
        // 제출한 뒤에는 칸이 읽기 전용이라 더 세지 않음
        await S.click('#rai-submit'); await yes(S, /최종 제출/);
        await S.waitForFunction(() => /최종 제출함/.test(document.getElementById('rai-smsg').textContent), null, { timeout: 15000 });

        // 교사: 조 표에 ⚠️📋, 자세히 보기에 붙여넣기 줄, CSV 열
        await T.click('#aiViewRefresh');
        await T.waitForFunction(() => /⚠️📋3/.test(document.getElementById('aiGroups').textContent), null, { timeout: 10000 });
        await T.click('#aiGroups button[data-aig]');
        assert.match(await T.textContent('#aiGroupBody'), /붙여넣기 시도 2번 · 한꺼번에 많이 입력 1번/);
        const csv = LabStoreCsv(app);
        assert.match(csv, /붙여넣기 시도/);

        // 수업 밖(?c= 없음)에서는 막지 않음
        const P = await ctx({ viewport: { width: 1280, height: 900 } }, 'P');
        await P.goto(ROOT + 'projects/malus-law.html#step-7');
        await P.waitForSelector('#report-ai .rai-card', { state: 'attached' });
        assert.equal(await paste(P, '.rai-text', '복사'), false);
        assert.equal(await P.evaluate(() => ReportAI.current.state().paste.n), 0);
        assert.deepEqual(errors, []);
    } finally { await browser.close(); api.close(); stat.close(); }
});

function LabStoreCsv(app) {
    const LS = require('../js/lab-store.js');
    const reps = [...app.db.docs.entries()].filter(([k]) => /\/reports\//.test(k)).map(([, d]) => ({ group: d.group, jo: d.jo, device: d.device, sections: d.sections, external: d.external, paste: d.paste, submitted: d.submitted }));
    return LS.reportCsv(reps, [], []).csv;
}
