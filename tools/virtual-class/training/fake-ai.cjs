// 교사 연수 가상 수업용 가짜 AI (api.anthropic.com 으로 가는 요청을 가로채 답함). 실제 키 · 실제 AI 답의 질은 확인하지 못함.
//   const FAI = require('./fake-ai.cjs'); await ctx.route(/api\.anthropic\.com/, FAI.handler);   FAI.log = [{ kind, q, draft, calc }]
//   · 연결 확인("한 단어") → "준비"
//   · 🎓 디펜스(규칙 글에 '심사위원') → { q: 질문 }
//   · 📝 채점(규칙 글에 '보조 채점자') → { items: [...], prompts: [...] }  수준은 이름 대신 순서(0 = 가장 높은 수준, 1 = 그다음)로 답함 — 요소마다 수준 이름이 달라도 맞게
//   · 보고서 질문 → 답을 대신 쓰지 않고 되묻는 글. 화면 사진에서 실제 답과 헷갈리지 않게 맨 앞에 '(가짜 AI)'
'use strict';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS' };
const log = [];
const DEF_Q = ['보고서에 쓴 결론의 근거가 된 숫자 두 개는 무엇이고, 어디에서 나왔나?', '같은 조건을 여러 번 쟀을 때 값이 달랐던 까닭은 무엇이라고 보나?', '다시 한다면 무엇을 하나만 바꾸겠나? 그러면 무엇이 줄어드나?',
    'AI 에게 물은 것 가운데 그대로 받아들이지 않은 것은 무엇인가?', '이 실험 결과로 말할 수 없는 것은 무엇인가?'];
const part = (u, a, b) => { const i = u.indexOf(a); if (i < 0) return ''; const j = b ? u.indexOf(b, i + a.length) : -1; return u.slice(i + a.length, j < 0 ? undefined : j).trim(); };

function answer(body) {
    const sys = typeof body.system === 'string' ? body.system : JSON.stringify(body.system || '');
    const u0 = body.messages && body.messages[0] && body.messages[0].content;
    const user = typeof u0 === 'string' ? u0 : JSON.stringify(u0 || '');
    if (/한 단어/.test(sys)) { log.push({ kind: 'ping' }); return '준비'; }
    if (/심사위원/.test(sys)) {
        const n = Number((/이번은 질문 (\d+)/.exec(user) || [])[1]) || 1;
        log.push({ kind: 'defense', n });
        return JSON.stringify({ q: DEF_Q[(n - 1) % DEF_Q.length] });
    }
    if (/보조 채점자/.test(sys)) {
        const keys = [...user.matchAll(/^- key="([a-z0-9_-]+)"/gm)].map(m => m[1]);
        const ns = [...user.matchAll(/항목="AI 질문" n="(\d+)"/g)].map(m => Number(m[1]));
        log.push({ kind: 'grade', keys: keys.length, asks: ns.length });
        return JSON.stringify({ items: keys.map((k, i) => ({ key: k, level: i % 3 === 0 ? 0 : 1, reason: '(가짜 AI) 기준의 말 가운데 일부만 글에 있음.', quote: '' })), prompts: ns.map(n => ({ n, specific: n % 2 === 1, thinking: false })) });
    }
    const q = part(user, '[학생 질문]', '[학생 초안]'), draft = part(user, '[학생 초안]', '[페이지가 코드로 계산한 결과]'), calc = part(user, '[페이지가 코드로 계산한 결과]');
    const hasDraft = !!draft && !/^\((비어 있음|함께 보내지 않음)\)/.test(draft), hasCalc = !!calc && !/^\((아직 계산 결과 없음|함께 보내지 않음)\)/.test(calc);
    log.push({ kind: 'report', q: q.slice(0, 120), draft: hasDraft, calc: hasCalc });
    if (/대신|써 ?줘|써줘/.test(q)) return '(가짜 AI) 결론을 대신 쓰지는 않음. 먼저 하나 묻기: 두 조건 평균의 차이는 오차 범위보다 컸나? 그 두 숫자를 넣어 한 문장으로 써 보기.';
    if (/계산/.test(q)) return hasCalc
        ? '(가짜 AI) 보내 준 계산 결과와 초안의 값이 같은지 먼저 견주어 보기. 기울기에 무엇을 곱하면 h 가 되나? 오차율은 기준값과 견주어 몇 % 인가?'
        : '(가짜 AI) 계산을 대신 하지는 않음. 우리 조 표의 어느 두 값으로 기울기를 구하나? 초안과 코드로 계산한 결과를 함께 보내면 그 숫자를 두고 물을 수 있음.';
    return '(가짜 AI) ' + (hasDraft ? '초안에서 주장과 증거가 한 문장에 함께 있나? 증거가 된 숫자를 하나 짚어 보기.' : '지금 쓰려는 문장의 근거가 되는 측정값은 무엇인가?');
}

async function handler(route) {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    const json = o => route.fulfill({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify(o) });
    if (req.method() === 'GET') return json({ data: [{ id: 'claude-sonnet-5-5' }] });
    let body = {}; try { body = JSON.parse(req.postData() || '{}'); } catch (e) { /* 빈 요청 */ }
    return json({ content: [{ type: 'text', text: answer(body) }] });
}

module.exports = { handler, answer, log };
