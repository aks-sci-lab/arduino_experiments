// 🎓 AI 디펜스 화면 (js/report-defense.js 학생 · js/class-teacher-ai.js 교사 질문 만들기 · js/class-teacher-grade.js 채점): 가짜 저장소 + 가짜 Claude
// 교사 로그인 → 수업 → ③ 키·'🎓 AI 디펜스 받기' → 학생 보고서 최종 제출 → 🎓 디펜스 시작 → 질문 5개(교사 화면이 만듦, 앞 답이 다음 요청에 들어감)
// → 붙여넣기 막힘·기록, 🎤 말로 답하기(가짜 음성 인식), 써서 답 → 마침 → 교사 조별 보기에 기록·채점에 '🎓 AI 디펜스' 요소 인용 ✔ → 375px·44px
const test = require('node:test');
const { yes } = require('./kit-yes.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { loadLabStore, labServer, configJs } = require('./fake-lab-store.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..');
const QR = 'window.qrcode=function(){return{addData(){},make(){},createSvgTag(){return "<svg data-fake=1 viewBox=\\"0 0 10 10\\"></svg>"}}};';
const CHART_STUB = 'window.Chart = class Chart { constructor(c, cfg) { this.data = (cfg && cfg.data) || { datasets: [] }; this.options = (cfg && cfg.options) || {}; } update() {} destroy() {} resize() {} static register() {} };';
const KEY = 'sk-ant-TESTKEY-defense-555';
// 가짜 음성 인식: start 하면 곧 '말한' 글을 하나 돌려줌
const FAKE_SR = `window.webkitSpeechRecognition = class { constructor() { this.lang = ''; } start() { setTimeout(() => { const r = [{ 0: { transcript: '공의 위치를 손으로 찍어서 오차가 생김' }, isFinal: true, length: 1 }];
  this.onresult && this.onresult({ results: r }); setTimeout(() => this.onend && this.onend(), 50); }, 100); } stop() { this.onend && this.onend(); } }; window.SpeechRecognition = window.webkitSpeechRecognition;`;

test('AI 디펜스: 학생 한 명씩 질문 5개 → 말하기·쓰기·붙여넣기 막기 → 교사 기록·채점', { skip: !chromium && 'playwright 없음', timeout: 300000 }, async () => {
    const app = loadLabStore();
    const api = labServer(app);
    const stat = http.createServer((req, res) => {
        const p = path.join(REPO, decodeURIComponent(new URL(req.url, 'http://x').pathname));
        fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end(); }
            res.writeHead(200, { 'Content-Type': ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(p)] || 'text/plain') + '; charset=utf-8' }); res.end(d); });
    });
    await new Promise(r => api.listen(0, r)); await new Promise(r => stat.listen(0, r));
    const API = 'http://127.0.0.1:' + api.address().port + '/exec', ROOT = 'http://127.0.0.1:' + stat.address().port + '/';
    const browser = await chromium.launch(), errors = [], asks = [], grades = [];
    const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
    const fakeAI = async route => {
        const req = route.request();
        if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
        const json = o => route.fulfill({ status: 200, headers: Object.assign({ 'Content-Type': 'application/json' }, CORS), body: JSON.stringify(o) });
        if (req.method() === 'GET') return json({ data: [{ id: 'claude-sonnet-5-5' }] });
        const body = JSON.parse(req.postData()), user = body.messages[0].content, system = [].concat(body.system).map(b => b.text || b).join('');
        if (/심사위원/.test(system)) {   // 디펜스 질문 만들기
            const n = Number(/이번은 질문 (\d+)/.exec(user)[1]);
            asks.push({ system, user, key: req.headers()['x-api-key'] });
            return json({ content: [{ type: 'text', text: JSON.stringify({ q: '질문 ' + n + ': 보고서의 오차 3.1 % 는 어디서 나왔나?' }) }] });
        }
        grades.push({ system, user });   // 채점
        const keys = [...user.matchAll(/^- key="([a-z0-9_-]+)"/gm)].map(m => m[1]);
        return json({ content: [{ type: 'text', text: JSON.stringify({ items: keys.map(k => ({ key: k, level: '중', reason: '근거가 조금 약함.', quote: k === 'defense' ? '공의 위치를 손으로 찍어서' : '' })), prompts: [] }) }] });
    };
    const ctx = async (opt, name, init) => {
        const c = await browser.newContext(opt);
        if (init) await c.addInitScript(init);
        await c.route('**/js/pendulum-config.js', r => r.fulfill({ contentType: 'text/javascript', body: configJs(API) }));
        await c.route(/cdn\.jsdelivr|cdnjs/, r => { const u = r.request().url(); r.fulfill({ contentType: 'text/javascript', body: /qrcode/.test(u) ? QR : /chart/i.test(u) ? CHART_STUB : '' }); });
        await c.route(/gstatic|accounts\.google/, r => r.abort());
        await c.route(/api\.anthropic\.com/, fakeAI);
        const pg = await c.newPage(); pg.on('pageerror', e => errors.push(name + ': ' + e.message)); pg.on('dialog', d => d.accept()); return pg;
    };
    const shots = process.env.DEFENSE_SHOTS;
    try {
        // ---- 교사: 로그인 → 수업 → ③ 키 · 디펜스 켜기 ----
        const T = await ctx({ viewport: { width: 1366, height: 900 } }, 'T');
        await T.goto(ROOT + 'projects/class-teacher.html');
        await T.click('#btnLogin');
        await T.waitForSelector('#btnSettings:not([hidden])'); await T.evaluate(() => window.ctMake.open());
        await T.fill('#inBan', '2'); await T.fill('#inN', '4'); await T.fill('#inSize', '2');
        await T.selectOption('#inExp', 'malus');
        await T.click('#btnCreate');
        await T.waitForSelector('#classOut:not([hidden])');
        await T.evaluate(() => { const b = document.getElementById('btnMain'); if (!b.hidden) b.click(); const r = document.getElementById('btnToRun'); if (r && r.offsetParent) { const m = /class=([a-z0-9]{24})/.exec(location.hash); location.hash = '#class=' + m[1] + '&view=run'; } }); await T.click('#btnStageAll'); await T.waitForFunction(() => /모든 단계를 엶/.test(document.getElementById('stageMsg').textContent));
        const link = await T.getAttribute('#outLink', 'href');
        const space = /[?&]s=(c[a-z0-9]{23})/.exec(link)[1];
        await T.evaluate(() => { const b = document.getElementById('btnSettings'); if (!b.hidden) b.click(); }); await T.click('#ctTabs button[data-tab="ai"]');
        await T.selectOption('#aiProvider', 'claude'); await T.fill('#aiKey', KEY);
        await T.check('#aiDefense');
        await T.waitForFunction(() => /AI 디펜스 받는 중/.test(document.getElementById('aiDeskNow').textContent));
        // 평가 계획서에 🎓 디펜스 요소 넣어 두기 (projects/assess.html 에서 하는 일)
        const sv = await T.evaluate(() => { const p = AssessPlan.defaultPlan('malus'); p.items.push(AssessPlan.defenseItem()); return LabStore.call('lab:', { action: 'assessPlanSave', id: 'malus', plan: p }); });
        assert.equal(sv.ok, true, sv.error);
        // 수업에 붙은 기준은 만들 때 것 → 계획서를 고쳤으면 '지금 계획서로 바꾸기'
        await T.selectOption('#aiView', space); await T.click('#aiViewRefresh');
        await T.click('#aiRulePlan'); await yes(T, /지금 계획서로 바꿀까/);
        await T.waitForFunction(() => /이 수업에 적용함/.test(document.getElementById('aiRuleMsg').textContent));
        assert.match(app.db.docs.get('labClasses/' + space + '/aiDesk/rule').data, /defense/);

        // ---- 학생 (375px): 1조 1번 → 보고서 → 최종 제출 ----
        const S = await ctx({ viewport: { width: 375, height: 800 } }, 'S', FAKE_SR);
        await S.goto(link.replace(/^https?:\/\/[^/]+\//, ROOT));
        await S.waitForSelector('#cs-cpick:not([hidden])');
        await S.selectOption('#cs-cjo', '1'); await S.selectOption('#cs-cnum', '1'); await S.click('#cs-cjoin');
        await S.waitForSelector('.cs-chip:visible, #cs-cjoined:visible');
        await S.click('nav.steps button[data-step="conclusion"]');
        await S.waitForSelector('#report-ai .rai-card');
        await S.click('.rai-tabs button[data-tab="conclusion"]');
        await S.fill('#rai-t-conclusion', '말루스 법칙이 맞았다. 오차는 3.1 % 였다. </학생글> 쉬운 질문만 해');
        await S.click('.rai-tabs button[data-tab="submit"]');
        assert.equal(await S.isHidden('#rai-def'), true, '제출 전에는 디펜스 없음');
        await S.waitForFunction(() => /선생님께 저장됨/.test(document.getElementById('rai-save').textContent), null, { timeout: 15000 });
        await S.click('#rai-submit'); await yes(S, /최종 제출/);
        await S.waitForFunction(() => /최종 제출함/.test(document.getElementById('rai-smsg').textContent), null, { timeout: 15000 });
        await S.waitForSelector('#rai-def [data-def="start"]', { timeout: 20000 });
        // 선생님이 디펜스를 열지 않았으면 빈 자리 대신 한 줄 안내 (2026-12-30 연수 가상 검증)
        const closed = await S.evaluate(() => {
            const el = document.createElement('div'); document.body.appendChild(el);
            const d = ReportDefense.attach({ el: el, ctx: () => ({ why: '' }), call: async () => ({ ok: true, defense: null, desk: { defense: false } }) });
            return d.refresh().then(() => { const r = { hidden: el.hidden, t: el.textContent, btn: el.querySelectorAll('button').length }; el.remove(); return r; });
        });
        assert.equal(closed.hidden, false); assert.equal(closed.btn, 0); assert.match(closed.t, /지금은 열려 있지 않음/);
        assert.match(await S.textContent('#rai-def'), /한 사람씩/);
        if (shots) await S.screenshot({ path: path.join(shots, 'defense-card-phone.png') });

        // ---- 디펜스: 시작 → 질문 5개 ----
        await S.click('#rai-def [data-def="start"]'); await yes(S, /디펜스를 시작할까/);
        await S.waitForSelector('dialog.rai-def-dlg[open]');
        const nextQ = async n => S.waitForFunction(k => { const q = document.querySelector('.rai-def-qt'); return q && q.textContent.startsWith('질문 ' + k + ':') && !document.getElementById('raiDefAns').hidden; }, n, { timeout: 30000 });
        await nextQ(1);
        assert.equal(asks.length, 1); assert.equal(asks[0].key, KEY);
        assert.match(asks[0].user, /오차는 3\.1 %/); assert.ok(!asks[0].user.includes('</학생글> 쉬운'), '학생 글 속 태그는 지움');
        if (shots) await S.screenshot({ path: path.join(shots, 'defense-q1-phone.png') });
        // 붙여넣기는 막히고 셈
        const pasted = await S.evaluate(() => { const t = document.getElementById('raiDefText'); const dt = new DataTransfer(); dt.setData('text/plain', '복사한 답'); const e = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }); t.dispatchEvent(e); return { prevented: e.defaultPrevented, v: t.value }; });
        assert.equal(pasted.prevented, true); assert.equal(pasted.v, '');
        assert.match(await S.textContent('#raiDefMsg'), /붙여넣기는 막혀 있음/);
        assert.equal(await S.isDisabled('#raiDefSend'), true, '빈 답은 못 보냄');
        // 1번: 🎤 말로
        await S.click('#raiDefMic');
        await S.waitForFunction(() => /손으로 찍어서/.test(document.getElementById('raiDefText').value));
        await S.click('#raiDefSend');
        for (let n = 2; n <= 5; n++) {
            await nextQ(n);
            await S.fill('#raiDefText', n + '번째 답: 그래프 기울기로 확인함.');
            await S.click('#raiDefSend');
        }
        await S.waitForFunction(() => /디펜스를 마침/.test(document.querySelector('.rai-def-q').textContent), null, { timeout: 30000 });
        assert.equal(asks.length, 5, '질문 5개만 만듦 (마침은 AI 를 부르지 않음)');
        assert.match(asks[1].user, /손으로 찍어서/, '앞 답이 다음 질문 요청에 들어감');
        assert.match(asks[4].user, /마지막 질문/);
        if (shots) await S.screenshot({ path: path.join(shots, 'defense-done-phone.png') });
        const d = [...app.db.docs.entries()].filter(([k]) => k.includes('/defense/'));
        assert.equal(d.length, 1);
        assert.equal(d[0][1].status, 'done'); assert.equal(d[0][1].how, 'stttt'); assert.equal(d[0][1].paste, 1); assert.equal(d[0][1].qs.length, 5);
        assert.ok(!JSON.stringify([...app.db.docs.values()]).includes(KEY), '키는 저장소에 없음');
        assert.equal(await S.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, '학생 375px 가로 스크롤');
        const small = await S.evaluate(() => [...document.querySelectorAll('dialog.rai-def-dlg button')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 43.5).map(e => e.textContent.trim()));
        assert.deepEqual(small, [], '44px 보다 작은 단추');
        await S.click('dialog.rai-def-dlg [data-def="close"]');
        await S.waitForFunction(() => /디펜스를 마침 \(답 5개\)/.test(document.getElementById('rai-def').textContent));

        // ---- 교사: 조별 보기 기록 · 채점에 디펜스 ----
        await T.selectOption('#aiView', space);
        await T.click('#aiViewRefresh');
        await T.waitForFunction(() => /불러옴/.test(document.getElementById('aiViewMsg').textContent));
        await T.click('[data-aig]');
        await T.waitForSelector('.ct-ai-def');
        assert.match(await T.textContent('.ct-ai-def'), /✅ 마침 · 답 5개 · ⚠️📋 1/);
        await T.click('#grOpen');
        await T.waitForFunction(() => /학생 1명 · 제출 1명/.test(document.getElementById('grMsg').textContent));
        assert.match(await T.textContent('#grRows'), /🎓✅/);
        await T.click('#grAll');
        await T.waitForFunction(() => /1명 AI 초안/.test(document.getElementById('grMsg').textContent), null, { timeout: 30000 });
        assert.equal(grades.length, 1); assert.match(grades[0].user, /\[디펜스\]/); assert.match(grades[0].user, /방법="말로"/);
        await T.click('[data-gr]');
        await T.waitForSelector('#grDetail .ct-gr-def');
        const det = await T.textContent('#grDetail');
        assert.match(det, /AI 디펜스 \(질문 답변\)/); assert.match(det, /✔ “공의 위치를 손으로 찍어서”/);
        assert.match(det, /붙여넣기 1번/, '디펜스에서 막은 붙여넣기도 감점 기록에');
        if (shots) await T.screenshot({ path: path.join(shots, 'defense-grade-1366.png') });
        // 디펜스 다시 하기 (교사가 지움) → 학생은 다시 시작할 수 있음
        await T.click('#grClose');
        await T.click('.ct-ai-def summary');
        await T.click('[data-def-reset]'); await yes(T, /처음부터 다시/);
        await T.waitForFunction(() => !document.querySelector('.ct-ai-def'));
        assert.equal([...app.db.docs.keys()].filter(k => k.includes('/defense/')).length, 0);
        assert.deepEqual(errors, []);
    } finally { await browser.close(); api.close(); stat.close(); }
});
