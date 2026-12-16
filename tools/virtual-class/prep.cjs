// 수업 전 선생님 준비(노트북 1366): 📖 수업 자료 편집 🤖 AI 로 설명 장 고치기 → 💾, ✏️ 실험 페이지 글 고치기(직접 + 💬 AI 채팅) → 💾
// 가짜 AI(Claude 흉내). 실제 키·실제 AI 답의 질은 확인 못 함.
'use strict';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS' };
const AI = { lesson: null, calls: [], report: [] };
const reply = (r, obj) => r.fulfill({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify(obj) });

// 모든 AI 요청을 한 곳에서: 설명 장(slides) / 페이지 글(changes) / 보고서 질문(소크라테스식 되묻기)
async function fakeAI(route) {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    if (req.method() === 'GET') return reply(route, { data: [{ id: 'claude-sonnet-5-5' }] });
    const body = JSON.parse(req.postData() || '{}');
    const sys = typeof body.system === 'string' ? body.system : JSON.stringify(body.system || '');
    const user = JSON.stringify(body.messages || '');
    AI.calls.push(sys.slice(0, 80));
    const text = t => reply(route, { content: [{ type: 'text', text: t }] });
    if (/한 단어/.test(sys)) return text('준비');
    const u0 = (body.messages && body.messages[0] && body.messages[0].content) || '';
    const u = typeof u0 === 'string' ? u0 : JSON.stringify(u0);
    if (AI.lesson && /slides|설명 장|발표/.test(sys + u) && !/"changes"|페이지 글/.test(sys)) {
        const j = AI.lesson; return text('```json\n' + JSON.stringify(j) + '\n```');
    }
    if (u.indexOf('[{') >= 0 && /id/.test(u)) {
        try {
            const list = JSON.parse(u.slice(u.indexOf('[{'), u.lastIndexOf('}]') + 2));
            const long = list.filter(x => x.tag === 'p' && (x.text || '').length > 25).slice(0, 2);
            const j = { summary: '긴 안내 글 두 곳을 한 문장으로 줄였어요.', changes: long.map(x => ({ id: x.id, text: (x.text.split(/(?<=[.!?요다])\s/)[0] || x.text).slice(0, 70) })) };
            return text('```json\n' + JSON.stringify(j) + '\n```');
        } catch (e) { /* 아래로 */ }
    }
    // 보고서 AI: 답을 주지 않고 되묻기
    const q = ['가설에서 조작 변인과 종속 변인이 무엇인지 한 문장에 함께 들어 있나요?',
        '두 조건 평균의 차이가 반복 측정의 오차 범위보다 큰지 숫자로 비교해 보았나요?',
        '통제 변인 가운데 실제로 같게 지키기 어려웠던 것은 무엇이었나요?',
        '손으로 초시계를 누를 때 생기는 오차를 줄이려면 무엇을 바꿀 수 있을까요?'];
    AI.report.push(u.slice(0, 120));
    return text('(가짜 AI) ' + q[AI.report.length % q.length]);
}

async function route(ctx) { await ctx.route(/api\.anthropic\.com/, fakeAI); }

// opt: { exp, page, slide(고칠 장 번호), req(부탁 글), lesson: (titles)=>AI 답, peClick(누를 글), peText(바꿀 글) }
async function prep(S, T, opt, shot) {
    const out = {};
    await T.goto(S.ROOT + 'projects/lesson-editor.html#exp=' + opt.exp);
    await T.waitForSelector('#slideList .le-item', { timeout: 20000 });
    const titles = await T.$$eval('#slideList .le-ttl', els => els.map(e => e.textContent.trim()));
    out.slidesBefore = titles.length;
    AI.lesson = opt.lesson(titles);
    await T.click('#slideList .le-pickslide[data-i="' + opt.slide + '"]').catch(() => {});
    await T.click('#btnAI'); await T.waitForSelector('#aiDlg[open]');
    if (await T.isVisible('#aiProvider')) { await T.selectOption('#aiProvider', 'claude').catch(() => {}); }
    if (await T.isVisible('#aiKey')) await T.fill('#aiKey', 'sk-ant-FAKE-for-virtual-class');
    await T.fill('#aiReq', opt.req);
    await shot(T, '준비-1-설명장-AI부탁');
    await T.click('#aiGo');
    await T.waitForSelector('#aiResPane:not([hidden])', { timeout: 20000 });
    await T.waitForTimeout(800);
    out.checks = (await T.textContent('#aiChecks').catch(() => '')).replace(/\s+/g, ' ').trim().slice(0, 300);
    await shot(T, '준비-2-설명장-AI고친안');
    if (await T.isVisible('#aiFix') && !/통과/.test(out.checks)) { await T.click('#aiFix'); await T.waitForTimeout(1500); out.checks2 = (await T.textContent('#aiChecks')).replace(/\s+/g, ' ').trim().slice(0, 300); }
    await T.click('#aiApply'); await T.waitForFunction(() => !document.getElementById('aiDlg').open, null, { timeout: 10000 });
    await T.click('#btnSave'); await T.waitForFunction(() => /저장했어요/.test(document.getElementById('saveMsg').textContent), null, { timeout: 10000 });
    out.slidesAfter = (await T.$$eval('#slideList .le-ttl', els => els.map(e => e.textContent.trim()))).length;
    await shot(T, '준비-3-설명장-저장');
    // ✏️ 페이지 글
    await T.goto(S.ROOT + 'projects/' + opt.page + '?pedit=1');
    await T.waitForSelector('.pe-bar', { timeout: 20000 });
    await T.waitForTimeout(800);
    if (opt.peClick) {
        await T.locator(opt.peClick).first().click();
        await T.waitForSelector('.pe-pop[open]', { timeout: 8000 });
        await T.fill('#peText', opt.peText);
        await shot(T, '준비-4-페이지글-직접');
        await T.click('.pe-pop[open] [data-act="text"]');
    }
    // 💬 AI 채팅으로 고치기 (js/edit-chat.js — 2026-12-14 에 옛 🤖 AI 창 `.pe-ai` 를 대신함). 범위는 처음 그대로 '📄 이 페이지'
    await T.waitForFunction(() => !!window.EditChat, null, { timeout: 15000 });
    await T.click('#peAI'); await T.waitForSelector('.pe-chat:not([hidden])', { timeout: 8000 });
    await T.evaluate(() => { const d = document.getElementById('peAiSet'); if (d) d.open = true; });
    await T.selectOption('#peAiProv', 'claude').catch(() => {});
    await T.fill('#peAiKey', 'sk-ant-FAKE-for-virtual-class');
    await T.fill('#peChatIn', opt.peReq || '학생이 읽기 쉽게 긴 안내 글을 짧게');
    await T.click('#peSend');
    const ok = await T.waitForSelector('.pe-card:not(.done)', { timeout: 15000 }).then(() => true).catch(() => false);
    out.peAi = ok ? (await T.textContent('.pe-card:not(.done)')).replace(/\s+/g, ' ').slice(0, 400) : 'AI 고친 안이 안 뜸: ' + (await T.textContent('#peLog').catch(() => '')).replace(/\s+/g, ' ').slice(-200);
    await shot(T, '준비-5-페이지글-AI안');
    if (ok) await T.click('.pe-card:not(.done) [data-go="apply"]', { timeout: 3000 }).catch(() => {});
    out.peCount = (await T.textContent('#peCount').catch(() => '')).replace(/\s+/g, ' ').trim();
    if (await T.isVisible('.pe-chat:not([hidden])')) { await T.click('#peChatX').catch(() => {}); await T.waitForTimeout(300); }
    await T.click('#peSave'); await T.waitForFunction(() => /저장했어요/.test(document.getElementById('peMsg').textContent), null, { timeout: 10000 }).catch(() => {});
    out.peMsg = (await T.textContent('#peMsg')).trim();
    await shot(T, '준비-6-페이지글-저장');
    return out;
}

// 수업 만들기 (선생님 화면 그대로): 실험·반·학생 수·조 크기·AI 한도·학생 한 명 한도·진행 방법
async function makeClass(S, T, o) {
    await T.goto(S.ROOT + 'projects/class-teacher.html');
    await T.waitForSelector('#btnGoMake:visible', { timeout: 20000 });
    await T.click('#btnGoMake');
    await T.selectOption('#inExp', o.exp); await T.waitForTimeout(400);
    await T.fill('#inBan', String(o.ban || 1));
    if (o.teams) { await T.waitForSelector('#rowTeams:not([hidden])'); await T.fill('#inTeams', String(o.teams)); }
    if (o.n) await T.fill('#inN', String(o.n));
    if (o.size) await T.fill('#inSize', String(o.size));
    if (o.aiLimit != null && await T.isVisible('#inAiLimit')) await T.fill('#inAiLimit', String(o.aiLimit));
    if (o.aiSeat != null && await T.isVisible('#inAiSeat')) await T.fill('#inAiSeat', String(o.aiSeat));
    if (o.flow && await T.isVisible('#rowFlow')) await T.check('input[name=inFlow][value="' + o.flow + '"]');
    const preview = (await T.textContent('#preview').catch(() => '')).replace(/\s+/g, ' ').slice(0, 300);
    await T.click('#btnCreate');
    await T.waitForSelector('#classOut:not([hidden])', { timeout: 15000 });
    const link = S.local(await T.getAttribute('#outLink', 'href'));
    const space = (/[?&]s=(c[a-z0-9]{23})/.exec(link) || [])[1];
    return { preview, link, space, code: (await T.textContent('#outCode')).trim() };
}

// AI 답하기 켜기 (선생님 노트북이 수업 내내 열어 둠)
async function aiDesk(T) {
    await T.evaluate(() => { const b = document.getElementById('btnSettings'); if (b && !b.hidden) b.click(); });
    await T.click('#ctTabs button[data-tab="ai"]');
    await T.selectOption('#aiProvider', 'claude'); await T.fill('#aiKey', 'sk-ant-FAKE-for-virtual-class');
    await T.waitForFunction(() => /AI 답하기 켜짐/.test(document.getElementById('aiDeskNow').textContent), null, { timeout: 15000 });
    return (await T.textContent('#aiDeskNow')).trim();
}

const paste = (pg, sel, text) => pg.evaluate(([s, t]) => { const el = document.querySelector(s); el.focus(); const dt = new DataTransfer(); dt.setData('text/plain', t); const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }); el.dispatchEvent(ev); return ev.defaultPrevented; }, [sel, text]);
const bigType = (pg, sel, text) => pg.evaluate(([s, t]) => { const el = document.querySelector(s); el.focus(); el.value += t; el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: t })); }, [sel, text]);

module.exports = { AI, route, prep, makeClass, aiDesk, paste, bigType };
