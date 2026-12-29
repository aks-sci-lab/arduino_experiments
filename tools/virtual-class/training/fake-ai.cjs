// 교사 연수 가상 수업용 가짜 AI (api.anthropic.com 으로 가는 요청을 가로채 답함). 실제 키 · 실제 AI 답의 질은 확인하지 못함.
//   const FAI = require('./fake-ai.cjs'); await ctx.route(/api\.anthropic\.com/, FAI.handler);   FAI.log = [{ kind, q, draft, calc }]
//   · 연결 확인("한 단어") → "준비"
//   · 🎓 디펜스(규칙 글에 '심사위원') → { q: 질문 }
//   · 📝 채점(규칙 글에 '보조 채점자') → { items: [...], prompts: [...], compare: [...] }  수준은 이름 대신 순서(0 = 가장 높은 수준, 1 = 그다음)로 답함 — 요소마다 수준 이름이 달라도 맞게
//     compare(🔎 AI 답과 비교, 2026-12-29): 힌트를 받은 항목마다 하나. 보고서마다 번갈아 'own'(자기 말로 고침) · 'other'(이어지지 않는 내용, ⚠️ 선생님 판단이 필요) — 두 길을 모두 보게
//   · 보고서 질문(2026-12-29 질문 거르기에 맞춤) → 첫 줄에 [받음] 또는 [되묻기].
//     대신 해 달라는 말(써 줘 · 계산해 줘 · 알려 줘)뿐이면 [되묻기] + 고칠 방향, 아니면 [받음] + 힌트(잘한 점 · 다시 볼 곳 · 생각해 볼 질문).
//     질문 안에 해 본 것 · 막힌 곳 · 물음이 보이면(…했는데 · 막힘 · 왜 · ~까?) 끝이 '알려 줘' 여도 받음. 고쳐 왔어도 또 '써 줘' 뿐이면 다시 되물음(실제 AI 도 그렇게 하도록 지시되어 있음).
//     화면 사진에서 실제 답과 헷갈리지 않게 답 앞에 '(가짜 AI)'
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
        const cmp = [...new Set([...user.matchAll(/항목="그때 초안 · 질문" key="([a-z0-9_-]+)"/g)].map(m => m[1]))];
        const rel = user.length % 2 ? 'other' : 'own';
        log.push({ kind: 'grade', keys: keys.length, asks: ns.length, compare: cmp.length, rel: cmp.length ? rel : '' });
        return JSON.stringify({ items: keys.map((k, i) => ({ key: k, level: i % 3 === 0 ? 0 : 1, reason: '(가짜 AI) 기준의 말 가운데 일부만 글에 있음.', quote: '' })), prompts: ns.map(n => ({ n, specific: n % 2 === 1, thinking: false })),
            compare: cmp.map(k => ({ key: k, relation: rel, reason: rel === 'own' ? '(가짜 AI) 힌트에서 다시 볼 곳을 찾아 자기 말로 고침.' : '(가짜 AI) 힌트 · 앞 초안에 없던 내용이 최종 글에 새로 있음.', answerQuote: '', reportQuote: '' })) });
    }
    const q = part(user, '[학생 질문]', '[학생 초안]'), think = part(user, '[학생이 먼저 쓴 내 생각 · 해 본 것]', '[학생 질문]'), draft = part(user, '[학생 초안]', '[페이지가 코드로 계산한 결과]'), calc = part(user, '[페이지가 코드로 계산한 결과]');
    const hasDraft = !!draft && !/^\((비어 있음|함께 보내지 않음)\)/.test(draft), hasCalc = !!calc && !/^\((아직 계산 결과 없음|함께 보내지 않음)\)/.test(calc);
    const again = /\[바로 앞에 되물은 질문\]/.test(user);
    const begs = /(써|적어|계산해|알려|풀어|만들어|작성해|완성해) ?(줘|주세요|달라)|정답/.test(q), process = /(해 봤|했는데|썼는데|구했는데|나왔는데|막힘|막혔|헷갈|다름|왜|까\?|어떻게|무엇을|어디를)/.test(q);
    const lazy = begs && !process;
    log.push({ kind: 'report', q: q.slice(0, 120), think: !!think, draft: hasDraft, calc: hasCalc, again, gate: lazy ? 'reject' : 'done' });
    if (lazy) return '[되묻기]\n(가짜 AI) 어디까지 해 봤고 어디서 막혔을까? 어느 값을 두고 묻는지와 내 짐작 한 가지를 넣어 다시 묻기.';
    if (/계산|기울기|h /.test(q)) return '[받음]\n(가짜 AI) 잘한 점: 막힌 곳을 스스로 밝힘.\n다시 볼 곳: ' + (hasCalc ? '보내 준 계산 결과의 기울기와 초안에 쓴 값이 같은지.' : '코드로 계산한 결과를 함께 보내면 그 숫자를 두고 볼 수 있음.') + '\n생각해 볼 질문: 문턱 전압을 읽는 기준을 바꾸면 기울기는 어떻게 달라질까?';
    return '[받음]\n(가짜 AI) 잘한 점: 해 본 것을 먼저 밝힘.\n다시 볼 곳: ' + (hasDraft ? '초안에서 주장을 받치는 숫자가 있는 문장.' : '쓰려는 문장의 근거가 되는 측정값.') + '\n생각해 볼 질문: 두 조건의 평균 차이는 오차 범위보다 클까?';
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
