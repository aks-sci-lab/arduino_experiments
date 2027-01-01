// 교사 연수 '실험 70 % · 돌아보기 30 %' 판(32장 · 200분, 2026-12-29 '내 수업 첫걸음' 짜임: 시작에 어려운 이유 조사 · 마무리에 부탁 글 직접 쓰기) 가상 수업 대본 — 시나리오 docs/virtual-class/scenario/training7030.md
//   강사: 전자칠판 1920×1080 + 강사 노트북(AI 답하기 · 채점 · 디펜스 기록) / 참여 교사 기기 8대(노트북 5 · 폰 2 · 태블릿 1 = 24명 6조의 대표)
//   node tools/virtual-class/training/run4.cjs <폴더>      UNTIL=<바깥 장 번호> 면 그 장까지만 · K4=0 이면 4K 150 % 로 넘겨 보기를 건너뜀
//   결과: <폴더>/report.json(지표 · 시간 모형) · report.md(요약) · shots/*.jpg · view/*.txt(참여 화면에 보인 글)
//   가짜인 것: 저장소(tests/fake-lab-store.cjs) · AI 답(./fake-ai.cjs) · 발사와 LED 측정(짠 값).
//   시간은 재지 않고 시간 모형으로 셈함(가정값은 시나리오 4절): 기기마다 한 일(누르기 · 타자 · 읽기 · 손으로 하는 일)을 초로 바꿔 시계를 굴리고, 강사는 '넘기는 규칙'으로 넘김.
//   제품 코드는 고치지 않음. 예전 대본(43장 흐름)은 git 기록에 있음.
//   2026-12-28 main(PR 355)에 맞춤: 최종 제출 · 디펜스 시작 · 수업 마치기 물음은 브라우저 기본 창이 아니라 팝업(yes), 플랑크는 ✅ 기록하면 3초 뒤 저절로 보냄(📤 를 누르지 않고 기다려 봄)
//   2026-12-29 학생 AI 규칙(PR 361)에 맞춤: 질문 전에 ① 내 생각을 먼저 씀 · "대신 써 줘" 는 화면이 보내지 않음(quick) · "계산해 줘" 는 AI 가 되물음(reject, 횟수 그대로) · 과정을 묻는 질문에 힌트(hint, 항목마다 2번)
//     · 채점은 '🔎 AI 답과 비교' 의 ⚠️ 항목에 선생님 판단을 골라야 확정됨. 수업을 만들 때 로켓 · 플랑크 수업에 '이 수업의 AI 규칙' 이 붙는지도 읽음
'use strict';
const fs = require('node:fs'), path = require('node:path');
const VC = require('../thermal/lib.cjs');
const PREP = require('../prep.cjs');
const FAI = require('./fake-ai.cjs');
const PM = require('../../../js/planck-math.js');
const DIR = path.resolve(process.argv[2] || '/tmp/vc-tr7030');
const UNTIL = Number(process.env.UNTIL) || 99, K4 = process.env.K4 !== '0';
for (const d of ['shots', 'view']) fs.mkdirSync(path.join(DIR, d), { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const strip = s => String(s || '').replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const one = s => String(s || '').replace(/\s+/g, ' ').trim();
const emsg = e => one(String(e && e.message || e)).slice(0, 220);
// 물음 팝업(js/kit/popup.js)의 '하기' 단추를 누름 — tests/kit-yes.cjs 와 같은 일. 팝업이 안 뜨면 false
const yes = async (scope, ms = 6000) => { const b = scope.locator('.kit-popup .kit-btn.primary, .kit-popup .kit-btn.danger').first(); try { await b.waitFor({ state: 'visible', timeout: ms }); await b.click(); return true; } catch (e) { return false; } };
const LES = {}; for (const e of ['training', 'vrocket', 'planck']) LES[e] = require('../../../js/lesson-content/' + e + '.js').lesson;
const OUT = []; for (const st of Object.keys(LES.training.stages)) LES.training.stages[st].forEach((s, i) => OUT.push({ n: OUT.length + 1, stage: st, i, key: s.key || '', min: s.min || 0, mode: s.mode || '', kind: s.kind || '', title: strip(s.title) }));

// ── 인물 (시나리오 2절) ── lv 0 = 초보 · 1 = 중급, main = 그 조에서 측정값을 넣는 기기
const PEOPLE = [
    { id: '가', jo: 1, num: 1, lv: 0, kind: 'laptop', vp: [1366, 768], main: true, who: '초보 · 화면을 꼼꼼히 읽음' },
    { id: '나', jo: 1, num: 2, lv: 1, kind: 'phone', dev: 'iPhone 13', who: '중급 · 폰 · 빨리 끝내고 기다림' },
    { id: '다', jo: 2, num: 1, lv: 0, kind: 'laptop', vp: [1280, 800], main: true, noRead: true, who: '초보 · 화면을 안 읽고 먼저 누름' },
    { id: '라', jo: 2, num: 2, lv: 1, kind: 'tablet', dev: 'Galaxy Tab S4', who: '중급 · 태블릿 · 차근차근' },
    { id: '마', jo: 3, num: 1, lv: 1, kind: 'laptop', vp: [1366, 768], main: true, who: '중급 · 점토(질량) 조' },
    { id: '바', jo: 4, num: 1, lv: 0, kind: 'laptop', vp: [1366, 768], main: true, late: 12, slow: true, who: '초보 · 12분 늦게 옴 · 타자 느림' },
    { id: '사', jo: 5, num: 1, lv: 1, kind: 'laptop', vp: [1920, 1080], main: true, trick: true, who: '중급 · 요령(AI 한도까지 · 붙여넣기 3번)' },
    { id: '아', jo: 6, num: 1, lv: 0, kind: 'phone', dev: 'Pixel 7', main: true, who: '초보 · 폰이 서툼 · 예상이 틀리는 조' }];
PEOPLE.forEach((p, i) => Object.assign(p, { n: i, here: false, busy: 0, waits: [], spills: [], m: { s: 0, parts: {} }, notes: [] }));
const BY = Object.fromEntries(PEOPLE.map(p => [p.id, p]));
const here = () => PEOPLE.filter(p => p.here);
const mates = p => PEOPLE.filter(q => q.here && q.jo === p.jo && q !== p);

// ── 짠 값 (시나리오 3절) ──
const RK = {
    1: { change: 'water', v1: '5 mL', v2: '15 mL', c: [5, 15], pred: 'faster', why: '빈 공간이 작아져서', real: [[16.8, 1.40], [12.1, 1.50]], sim: 2 },
    2: { change: 'temp', v1: '20 °C', v2: '40 °C', c: [20, 40], pred: 'faster', why: '반응이 빨라져서', real: [[15.2, 1.42], [6.3, 1.40]], sim: 2, skipCard: true, twoVars: true },
    3: { change: 'mass', v1: '0 g', v2: '6 g', c: [0, 6], pred: 'lower', why: '같은 힘에 질량이 커져서', real: [[15.0, 1.45], [14.8, 1.30]], sim: 2 },
    4: { change: 'piece', v1: '통째로', v2: '4조각', c: ['whole', 'quarter'], pred: 'faster', why: '겉넓이가 넓어져서', real: [[15.5, 1.40], [9.8, 1.42]], sim: 0 },
    5: { change: 'tablet', v1: '½ 알', v2: '1 알', c: [0.5, 1], pred: 'faster', why: '기체가 더 많이 생겨서', real: [[15.4, 1.40], [8.9, 1.55]], sim: 2 },
    6: { change: 'tablet', v1: '¼ 알', v2: '½ 알', c: [0.25, 0.5], pred: 'slower', why: '녹는 데 오래 걸려서', real: [[27.5, 1.30], [15.4, 1.40]], sim: 2 } };
const R_TRUE = 327, LAM = { red: 625, orange: 605, yellow: 590, green: 525, blue: 470 }, LED_KO = { red: '빨강', orange: '주황', yellow: '노랑', green: '초록', blue: '파랑' };
function rng(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
function curve(lambda, seed, n) {   // tools/virtual-class/planck/run.cjs 와 같은 식: V₀ 위 직선 + 무릎
    const r = rng(seed), v0 = PM.photonVolt(lambda) - (lambda > 560 ? 0.16 : 0.07) + (r() - 0.5) * 0.06, rd = 60 + r() * 30, pts = [];
    for (let k = 0; k < n; k++) {
        const v = v0 - 0.25 + 1.25 * k / (n - 1), knee = 0.025 * Math.log(1 + Math.exp((v - v0) / 0.025));
        let iA = knee / rd + (r() - 0.5) * 0.002 * 1e-3 * 2; if (iA < 0) iA = 0;
        pts.push({ v: +v.toFixed(3), vr: +(iA * R_TRUE * 1000).toFixed(1) });
    }
    return pts;
}
const PKG = { 1: { red: 8 }, 2: { blue: 8 }, 3: { green: 8 }, 4: {}, 5: { yellow: 8 }, 6: { red: 3 } };   // 2027-01-02 조마다 한 색(4조는 키트 없음, 6조는 점이 모자람) — 나머지는 🏫 반 전체 값으로
const pkData = jo => Object.fromEntries(Object.keys(PKG[jo]).map((k, i) => { let pts = curve(LAM[k], jo * 100 + i + 7, PKG[jo][k]); if (jo === 3) pts = pts.map(p => ({ v: p.v, vr: +(p.vr / 1000).toFixed(4) })); return [k, pts]; }));   // 3조: V 값을 mV 칸에
const ANS = { 'my-tr-hard': [0, 1, 0, 2, 0, 3, 4, 5], 'my-tr-ai': [1, 1, 1, 1, 1, 2, 1, 1], 'my-tr-eased': [0, 1, 0, 5, 1, 3, 0, 2],   // 어려운 이유 · 줄어든 어려움은 선택지 여섯(2026-12-29)
    'my-vr-up': [1, 1, 0, 1, 1, 2, 1, 0], 'my-vr-hyp': [1, 1, 2, 1, 1, 0, 1, 1], 'my-vr-rep': [2, 2, 0, 2, 2, 1, 2, 1], 'my-vr-react': [1, 1, 2, 1, 1, 0, 1, 1],
    'my-pk-look': [0, 0, 2, 0, 0, 1, 0, 3], 'my-pk-dense': [1, 1, 0, 1, 1, 2, 1, 1], 'my-pk-graph': [0, 0, 1, 0, 0, 0, 0, 2], 'my-pk-cause': [0, 1, 2, 0, 1, 3, 1, 0] };
const TXT = { 'my-vr-keep': ['비타민 양, 조각 크기, 물 온도', '물 온도, 조각, 통', '잘 모르겠음', '물 양, 조각, 비타민', '물 양, 비타민, 온도, 조각', '물, 비타민', '물 양, 온도, 조각 크기', '물 양 조각 온도'],
    'my-tr-next': ['로켓 수업을 우리 반에서 한 차시 열어 보기', '보고서 AI 를 수행평가에 써 보기', '설명 장 하나 고쳐 보기', '평가 계획서 틀 열어 보기', '플랑크 수업을 2학년에 써 보기', '잘 모르겠음. 예시 수업부터 보기', '오늘 쓴 부탁 글을 Claude 에 보내 보기', '응답 질문 하나 넣어 보기'] };
// 마무리 '내 실험 수업 부탁 글 쓰기 8분'(2026-12-29): 사람마다 할 일 · 놓는 조각이 다름 (셋째는 할 일을 비워 둠 → 알림이 뜨는지, 둘째는 예시를 고름, 여섯째는 모호한 조각을 놓음)
const SEED_TASK = ['용수철 진동 실험의 표와 그래프 만들기', null, '', '광합성 속도 실험의 조별 측정값을 모으는 페이지 만들기', '전해질 농도와 전류 측정값 그래프 만들기', '잘 모르겠음', '지진파 주시 곡선을 그리는 페이지 만들기', '소리의 진동수 측정 실험 기록 페이지'];
const SEED_PLAN = [['c1:rule', 'c4:goal', 'c8:check'], ['c1:rule', 'c2:rule', 'c6:goal', 'c9:check'], ['c1:rule', 'c4:goal', 'c8:check'], ['c1:rule', 'c3:rule', 'c4:goal', 'c7:goal', 'c9:check', 'c10:check'], ['c2:rule', 'c5:goal', 'c8:check'], ['c1:rule', 'c11:goal'], ['c1:rule', 'c4:goal', 'c6:goal', 'c9:check'], ['c12:goal', 'c8:check']];
const THINK = ['물이 많은 쪽이 먼저일 것 같음. 빈 공간이 작아서임.', '따뜻한 물 쪽이 먼저. 반응이 빠름.', '큰 쪽', '비타민이 많은 쪽이 먼저. 기체가 많이 생김.', '가벼운 쪽이 더 높이 올라갈 것 같음.', '잘게 부순 쪽이 먼저일 것 같음', '비타민 한 알이 반 알보다 먼저 발사될 것임.', '많이 넣으면 늦을 것 같음'];
const CONCL_R = ['물을 15 mL 로 늘리면 발사가 빨라졌음. 평균 차이가 오차 범위보다 커서 가설을 지지함. 손으로 재서 반응 시간 오차가 있음.',
    '물이 많을수록 발사까지 걸린 시간이 짧았음. 차이가 오차보다 큼. 영상으로 재면 더 정확함.', '온도를 높이니 빨라짐. 가설 지지.',
    '40 °C 에서 발사까지 걸린 시간이 절반쯤으로 줄었음. 다만 한 회차는 물의 양도 달라 견주기에서 뺐음. 가설을 지지함.',
    '점토 6 g 을 붙이면 뜬 시간이 짧아져 높이가 낮아졌음. 같은 운동량을 받아도 질량이 크면 속력이 작기 때문임. 차이가 오차보다 작으면 판단을 보류함.',
    '4조각이 통째보다 빨랐음. 한 번씩만 재서 판단하기 어려움.', '비타민 한 알이 반 알보다 빨리 발사됨. 차이가 오차 범위보다 큼. 가설 지지. 뚜껑 닫는 힘이 달랐을 수 있음.',
    '반 알이 더 빨랐음. 예상과 반대라 가설을 기각함. 기체가 더 많이 생긴 것 같음.'];
const CONCL_P = ['문턱 전압은 진동수가 클수록 컸음. 기울기에서 구한 h 는 기준값보다 컸음. 문턱 전압을 읽는 기준 때문으로 봄.', '빨강보다 파랑의 문턱 전압이 컸음. h 는 기준값과 20 % 안쪽으로 차이 남.', '파랑이 더 큼. h 가 나옴.',
    '초록 LED 를 다섯 점 재서 직선 구간이 짧았음. 나머지는 연습용 값이라 결론은 참고만 함.', '파랑의 V_R 를 단위를 잘못 넣어 전류가 작게 나옴. 고쳐 재야 함. 진동수가 클수록 문턱 전압이 큼.',
    '연습용 값으로만 해 봄. 실제 측정 결과로 쓰지 않음.', '빨강과 파랑 두 점으로도 기울기가 양수임. h 는 기준값보다 큼. 내부 저항과 읽는 기준이 원인으로 보임.', '빨강 세 점만 잼. 점이 모자람.'];
const ANAL_P = ['V₀–f 그래프의 기울기에 e 를 곱해 h 를 구했음.', '기울기 × e = h. 기준값과 견주어 오차율을 봄.', '기울기로 h 구함.', '초록은 점이 적어 직선이 불확실함.', '파랑 전류가 너무 작게 나옴. 단위를 확인해야 함.', '연습용 값으로 구한 h 임.', '빨강과 파랑의 문턱 전압 차이로 기울기를 구했음.', '점이 모자라 연습용 값으로 채움.'];
// 🤖 AI 에게 묻기 전에 쓰는 ① 지금까지 해 본 것 · 내 생각 (5자 이상이어야 버튼이 켜짐) · 과정을 묻는 질문
const THINK_R = ['평균 차이가 오차 범위보다 커서 가설이 지지된다고 썼음.', '세 번 잰 값의 평균을 비교했고 물이 많은 쪽이 빨랐음.', '가설이 맞는 것 같은데 근거를 어떻게 써야 할지 모르겠음.'];
const GOOD_R = ['평균 차이가 오차 범위보다 크다고 썼는데, 가설이 지지된다고 하려면 무엇을 더 확인해야 할까?', '세 번 잰 값이 꽤 달랐는데 결론에서 이 차이를 어떻게 다뤄야 할지 막힘. 어디를 다시 봐야 할까?'];
const THINK_P = ['기울기에 e 를 곱해 h 를 구했는데 기준값보다 크게 나왔음.', '그래프의 기울기는 구했고 h 로 바꾸는 데서 막힘.'];
const DEF_A = ['그래프의 기울기와 기준값의 차이임. 6 결과 표에서 봄.', '멀티미터 값이 조금씩 변했고 읽는 사람도 달랐음.', '점을 더 촘촘히 재겠음. 문턱 전압의 오차가 줄어듦.', 'AI 가 묻는 것만 참고했고 계산은 화면 값을 썼음.', 'LED 재료가 다르면 직선에서 벗어날 수 있다는 것까지는 말할 수 없음.'];

// ── 시간 모형 (시나리오 4절) ──
const RATE = { read: [450, 600], tap: [3.5, 2], think: [15, 10], sent: [30, 20], type: { laptop: [120, 200], phone: [70, 110], tablet: [90, 130] }, led: [45, 30] };
function cost(p, kind, n) {
    let s = 0; const lv = p.lv;
    if (kind === 'tap') s = n * RATE.tap[lv] * (p.kind === 'laptop' ? 1 : 1.2);
    else if (kind === 'type') s = n / (RATE.type[p.kind][lv] * (p.slow ? 0.7 : 1)) * 60;
    else if (kind === 'read') s = n * (p.noRead ? 0.3 : 1) / RATE.read[lv] * 60;
    else if (kind === 'think') s = (n || 1) * RATE.think[lv];
    else if (kind === 'sent') s = n * RATE.sent[lv];
    else s = n;   // 'hand' 손으로 하는 일 · 'ai' AI 기다림 · 'talk' 조 의논 (초)
    p.m.s += s; p.m.parts[kind] = Math.round((p.m.parts[kind] || 0) + s);
}
const take = p => { const m = p.m; p.m = { s: 0, parts: {} }; if (p.noRead && m.s > 0) { m.s += 15; m.parts.miss = 15; } return m; };
const CLK = { T: 0, acts: [] };
const talk = sec => { CLK.T += sec; };
// 활동 하나: 들어와 있는 기기마다 시작(앞 일이 밀렸으면 그 뒤) + 걸린 시간 → 강사는 규칙대로 넘김. resp = 8대 중 7대 또는 계획 + 1분, act = 8대 중 6대 또는 계획 + 3분
function activity(label, kind, plan, ps) {
    const T0 = CLK.T, rows = {}; if (!ps.length) return;
    ps.forEach(p => { const m = take(p), st = Math.max(T0, p.busy || 0); rows[p.id] = { work: Math.round(m.s), parts: m.parts, start: Math.round(st), done: st + m.s }; });
    const dones = ps.map(p => rows[p.id].done).sort((a, b) => a - b), k = Math.max(1, Math.ceil(ps.length * (kind === 'resp' ? 7 : 6) / 8));
    const cap = T0 + plan + (kind === 'resp' ? 60 : 180), T1 = Math.max(T0 + 10, Math.min(dones[k - 1], cap));
    ps.forEach(p => { const r = rows[p.id];
        if (r.done <= T1) { r.wait = Math.round(T1 - r.done); p.busy = T1; if (r.wait > 0) p.waits.push({ label, s: r.wait }); }
        else { r.spill = Math.round(r.done - T1); p.busy = r.done; p.spills.push({ label, s: r.spill }); }
        r.done = Math.round(r.done); });
    CLK.T = T1;
    CLK.acts.push({ label, kind, plan, start: Math.round(T0), end: Math.round(T1), took: Math.round(T1 - T0), by: T1 >= cap - 0.5 ? '계획 + 여유에서 끊음' : k + '번째 기기가 끝남', n: ps.length, rows });
}

(async () => {
    const S = await VC.start({ dir: DIR, role: 'teacher' });
    const docs = S.app.db.docs;
    const rep = { at: new Date().toISOString(), until: UNTIL, outer: [], inner: [], b1: [], b2: [], b3: {}, b4: [], b5: null, b6: [], b7: [], sync: [], c: {}, blocks: [], notes: [], hscroll: [], presses: 0, extra: [], k4: null, fakeAi: null };
    let shotN = 0;
    const shot = async (pg, label, settle) => { if (settle) await sleep(settle); const f = String(++shotN).padStart(3, '0') + '-' + (pg.vcName || 'x') + '-' + String(label).replace(/[^\w가-힣.-]+/g, '_') + '.jpg'; await pg.screenshot({ path: path.join(DIR, 'shots', f), type: 'jpeg', quality: 70 }).catch(() => {}); return f; };
    const dump = (name, txt) => fs.writeFileSync(path.join(DIR, 'view', name.replace(/[^\w가-힣.-]+/g, '_') + '.txt'), txt);
    const seen = async (t, n) => one(await t.evaluate(() => document.body.innerText).catch(() => '')).slice(0, n || 1500);
    const save = () => { rep.clock = { T: Math.round(CLK.T), acts: CLK.acts }; rep.people = PEOPLE.map(p => ({ id: p.id, jo: p.jo, num: p.num, who: p.who, kind: p.kind, waits: p.waits, spills: p.spills, notes: p.notes })); rep.log = S.log; rep.fakeAi = FAI.log; fs.writeFileSync(path.join(DIR, 'report.json'), JSON.stringify(rep, null, 1)); };
    const block = async (p, at, e) => { const b = { who: p ? p.id : '강사', at, err: emsg(e) }; rep.blocks.push(b); console.log('  ✗ 막힘', b.who, at, b.err.slice(0, 140)); if (p && p.pg) { b.shot = await shot(p.pg, 'X-' + at); dump('X-' + at + '-' + p.id, await seen(p.pg, 3000)); } };
    const clsDoc = sp => docs.get('labClasses/' + sp) || {};
    const ptr = sp => { const l = clsDoc(sp).lesson || {}; return { on: !!l.on, stage: l.stage || '', i: l.i || 0, key: l.key || '', reveal: !!l.reveal, mode: l.mode || '' }; };
    let TL, B, TR, SP = {}, mk, lastPress = 0;
    try {
        // ════ 연수 전: 강사 노트북에서 연수 수업 만들기 + AI 답하기 켜기 ════
        TL = await S.teacher({ width: 1366, height: 900 }, 1, '강사노트북');
        await TL.context().route(/api\.anthropic\.com/, FAI.handler);
        mk = await PREP.makeClass(S, TL, { exp: 'training', ban: 1, n: 24, size: 4 });   // 🙋 항목마다 질문 횟수(기본 2번) · 🤖 AI 요금 안전 한도는 화면에 채워진 값 그대로(7번째 장 강사용 안내)
        TR = mk.space; const vis = (clsDoc(TR).setup || {}).visits || {};
        SP = { vrocket: (vis.vrocket || {}).s, planck: (vis.planck || {}).s };
        const ruleOf = sp => { try { const d = docs.get('labClasses/' + sp + '/aiDesk/rule'), r = d && d.data ? JSON.parse(d.data) : null; return r ? { per: (r.ai || {}).per, think: (r.ai || {}).think, items: r.items.length, max: r.items.reduce((a, it) => a + it.max, 0) } : null; } catch (e) { return { err: emsg(e) }; } };
        rep.cls = { code: mk.code, preview: mk.preview, visits: vis, aiLimit: clsDoc(TR).aiLimit, aiSeat: clsDoc(TR).aiSeat, rules: { vrocket: ruleOf(SP.vrocket), planck: ruleOf(SP.planck) } };   // 수업을 만들 때 로켓 · 플랑크 수업에 붙은 '이 수업의 AI 규칙'
        await shot(TL, '수업-만듦');
        rep.desk = await PREP.aiDesk(TL); rep.defenseOnAtStart = await TL.isChecked('#aiDefense'); await shot(TL, 'AI답하기-켜짐');
        console.log('수업', mk.code, '로켓', (vis.vrocket || {}).c, '플랑크', (vis.planck || {}).c, '|', rep.desk.slice(0, 60));

        // ════ 참여 기기 입장 (늦게 오는 사람은 나중에) ════
        const mkPage = p => p.kind === 'laptop' ? S.open(p.id, { viewport: { width: p.vp[0], height: p.vp[1] } }) : S.phone(p.id, p.dev);
        async function join(p) {
            p.pg = await mkPage(p); await p.pg.goto(mk.link);
            await p.pg.waitForSelector('#cs-cpick:not([hidden])', { timeout: 20000 });
            await p.pg.selectOption('#cs-cjo', String(p.jo)); await p.pg.selectOption('#cs-cnum', String(p.num)); p.joinClick = Date.now(); await p.pg.click('#cs-cjoin');
            await p.pg.waitForFunction(() => { const e = document.querySelector('#cs-cpick'); return !e || e.hidden; }, null, { timeout: 15000 });
            p.here = true; p.busy = CLK.T; p.joinedAt = Date.now();
        }
        for (const p of PEOPLE) if (!p.late) await join(p);
        await shot(BY['가'].pg, '입장'); await shot(BY['나'].pg, '입장');

        // ════ 전자칠판 ════
        B = await S.teacher({ width: 1920, height: 1080 }, 1, '전자칠판');
        await B.goto(S.ROOT + 'projects/class-teacher.html#class=' + TR + '&view=present');
        await B.waitForSelector('#presentPane.ls-on #pSlides .ls-slide', { timeout: 20000 });
        await sleep(2500);
        const bd = { pg: B, tr: TR, sp: SP, main: true };
        const press = async d => { lastPress = Date.now(); await d.pg.keyboard.press('ArrowRight'); await sleep(1250); if (d.main) rep.presses++; };
        const visitFrame = d => d.pg.frames().find(f => /[?&]visit=/.test(f.url()));
        const visitOpen = d => d.pg.locator('#ctVisit iframe').first().isVisible().catch(() => false);
        const closeVisit = async d => { lastPress = Date.now(); await d.pg.click('#btnVisitClose'); await sleep(900); };
        // ▶ 를 눌러 다음 장으로: 풀이 → 다음, 단계 끝이면 '다음 단계를 열까?' → 한 번 더(0.7초 뒤)
        async function nextSlide(d, sp) {
            const a = ptr(sp), out = { reveal: false, opened: false, presses: 0 };
            for (let k = 0; k < 5; k++) {
                await press(d); out.presses++;
                const b = ptr(sp);
                if (b.stage !== a.stage || b.i !== a.i) { out.opened = b.stage !== a.stage; out.to = b; return out; }
                if (b.reveal && !a.reveal) out.reveal = true;
            }
            throw new Error('다음 장으로 못 감: ' + JSON.stringify(a));
        }
        const slideInfo = w => w.evaluate(() => {
            const s = document.querySelector('#pSlides .ls-slide'); if (!s) return null;
            const box = document.getElementById('pSlides'), H = (window.top || window).innerHeight; let min = 999, at = '';
            const tw = document.createTreeWalker(s, NodeFilter.SHOW_TEXT); let t;
            while ((t = tw.nextNode())) { const p = t.parentElement, v = t.nodeValue.trim(); if (!v || !p.offsetParent || p.closest('details:not([open]), .ls-teach, svg')) continue; const f = parseFloat(getComputedStyle(p).fontSize); if (f < min) { min = f; at = v.slice(0, 24); } }
            return { title: ((s.querySelector('.ls-title') || {}).textContent || '').trim(), over: Math.max(s.scrollHeight - s.clientHeight, box.scrollHeight - box.clientHeight), min, at, ratio: +(min / H * 100).toFixed(2) };
        }).catch(() => null);
        const counts = w => w.evaluate(() => { const s = document.querySelector('#pSlides .ls-slide'), b = s && s.querySelector('.ls-rnote b'); return { n: b ? Number(b.textContent) : null, cnt: s ? [...s.querySelectorAll('.ls-cnt')].map(e => Number(e.textContent)) : [], words: s ? s.querySelectorAll('.ls-words li, .ls-rtext li').length : 0 }; }).catch(() => null);

        // ── 참여 화면 읽기 ──
        const fr = (p, exp) => p.pg.frames().find(f => (exp === 'vrocket' ? /vitamin-rocket\.html/ : /planck-led\.html/).test(f.url()));
        const pstate = p => p.pg.evaluate(() => {
            const h = document.documentElement, go = document.querySelector('#tr-go'), sel = d => { const b = d.querySelector('nav.steps button[aria-selected="true"]'); return b ? b.dataset.step || '' : ''; };
            const f = go && !go.hidden ? [...go.querySelectorAll('iframe')].find(x => !x.hidden) : null;
            const o = { cls: h.className, tr: sel(document), go: !!f, exp: '', step: '', fcls: '', resp: '' };
            const rq = d => { const r = d.querySelector('.cs-resp:not([hidden]) .cs-resp-q'); return r ? r.textContent.trim().slice(0, 40) : ''; };
            if (f) { o.exp = /vitamin-rocket/.test(f.src) ? 'vrocket' : /planck/.test(f.src) ? 'planck' : f.src;
                try { const d = f.contentDocument; if (d && d.readyState !== 'loading') { o.step = sel(d); o.fcls = d.documentElement.className; o.resp = rq(d); } } catch (e) { o.err = String(e); } }
            else o.resp = rq(document);
            return o;
        });
        async function until(p, test, ms) { const t0 = Date.now(); let st = null; for (;;) { st = await pstate(p).catch(() => null); if (st && test(st)) return { ok: true, ms: Date.now() - t0, st }; if (Date.now() - t0 > ms) return { ok: false, ms: Date.now() - t0, st }; await sleep(250); } }
        // 들어와 있는 모든 기기가 조건을 채울 때까지 — 걸린 시간은 마지막 ▶ 에서부터
        async function allUntil(label, test, ms, ps) {
            ps = ps || here(); const off = Date.now() - lastPress, r = await Promise.all(ps.map(p => until(p, test, ms)));
            const row = { label, n: ps.length, ok: r.filter(x => x.ok).length, ms: Object.fromEntries(ps.map((p, i) => [p.id, r[i].ok ? r[i].ms + off : -1])), bad: ps.filter((p, i) => !r[i].ok).map(p => p.id + ':' + JSON.stringify(r[ps.indexOf(p)].st)) };
            row.max = Math.max(...Object.values(row.ms)); rep.sync.push(row);
            console.log('  ⇄', label, row.ok + '/' + row.n, '가장 늦은 기기', row.max + 'ms', row.bad.length ? '안 맞음 ' + row.bad.join(' | ').slice(0, 200) : '');
            return row;
        }
        const hscroll = async label => { const r = {}; for (const p of here()) { r[p.id] = await p.pg.evaluate(() => { const d = [document]; document.querySelectorAll('#tr-go iframe').forEach(f => { try { if (!f.hidden && f.contentDocument) d.push(f.contentDocument); } catch (e) { /* 무시 */ } }); return Math.max(...d.map(x => x.documentElement.scrollWidth - x.documentElement.clientWidth)); }).catch(() => -1); } rep.hscroll.push({ label, r, max: Math.max(...Object.values(r)) }); };
        const typeIn = async (p, loc, text) => { await loc.scrollIntoViewIfNeeded().catch(() => {}); await loc.focus(); await loc.pressSequentially(text, { delay: 0 }); cost(p, 'tap', 1); cost(p, 'type', text.length); };
        // 한 활동을 들어와 있는 모두가 함(각자 자기 화면) → 시간 모형에 넣음
        async function actAll(label, planMin, fn, ps) {
            ps = ps || here();
            await Promise.all(ps.map(async p => { try { await fn(p); } catch (e) { await block(p, label, e); } }));
            activity(label, 'act', planMin * 60, ps);
        }
        // 응답 물음 하나: 모두 답함 → 전자칠판에 모인 답 수를 읽음
        async function respSlide(key, where, exp, planMin, chooser) {
            const ps = here(), t0 = Date.now();
            const ok = await Promise.all(ps.map(async p => {
                try {
                    const ctx = exp ? fr(p, exp) : p.pg, card = ctx.locator('.cs-resp:not([hidden])').first();
                    await card.waitFor({ state: 'visible', timeout: 15000 });
                    const c = chooser ? await chooser(p, ctx) : { pick: (ANS[key] || [])[p.n], text: (TXT[key] || [])[p.n] };
                    cost(p, 'read', (await card.innerText()).length); cost(p, 'think');
                    if (c.text != null) { const ta = card.locator('textarea').first(); await typeIn(p, ta, c.text); cost(p, 'sent', 1); await card.locator('[data-send]').first().click(); cost(p, 'tap', 1); }
                    else { await card.locator('.cs-resp-choices button[data-ch="' + c.pick + '"]').click(); cost(p, 'tap', 1); }
                    return true;
                } catch (e) { await block(p, '응답 ' + key, e); return false; }
            }));
            let got = null; for (let k = 0; k < 14; k++) { got = await counts(where()); if (got && got.n === ps.length) break; await sleep(700); }
            rep.b3[key] = { present: ps.length, answered: ok.filter(Boolean).length, board: got, ms: Date.now() - t0 };
            console.log('  ✎', key, '답한 기기', got && got.n, '/', ps.length, got && got.cnt.length ? got.cnt.join('·') : '');
            rep.b3[key].shot = await shot(B, '응답-' + key);
            activity('응답 ' + key, 'resp', planMin * 60, ps);
        }

        // ── 늦게 온 사람 (시간 모형으로 12분이 지나면 들어옴) ──
        async function maybeLate(exp, stage) {
            const p = PEOPLE.find(x => x.late && !x.here); if (!p || CLK.T < p.late * 60) return;
            await join(p);
            const r = await until(p, st => st.go && st.exp === exp && st.step === stage, 20000);   // 걸린 시간은 '참여하기'를 누른 때부터
            rep.b5 = { who: p.id, atModelMin: +(CLK.T / 60).toFixed(1), want: exp + ' ' + stage, ok: r.ok, ms: Date.now() - p.joinClick, st: r.st };
            console.log('  ⏰ 늦게 온', p.id, 'T=' + rep.b5.atModelMin + '분', r.ok ? rep.b5.ms + 'ms 에 열림' : '안 열림 ' + JSON.stringify(r.st));
            await shot(p.pg, '늦게-옴-' + stage, 1500); dump('늦게-옴-' + p.id, await seen(p.pg, 2500));
        }

        // ════ 안쪽 수업 넘기기 ════
        async function innerWalk(d, exp, H, stop, quiet) {
            const sp = d.sp[exp];
            for (let guard = 0; guard < 60; guard++) {
                const a = ptr(sp), sl = (LES[exp].stages[a.stage] || [])[a.i]; if (!sl) throw new Error(exp + ' 장을 못 찾음 ' + JSON.stringify(a));
                const key = sl.key || '', fx = visitFrame(d), info = fx ? await slideInfo(fx) : null;
                const row = { exp, stage: a.stage, i: a.i, key, kind: sl.kind || '', mode: sl.mode || '', title: strip(sl.title), over: info && info.over, ratio: info && info.ratio, minAt: info && info.at, t: Math.round(CLK.T) };
                (quiet ? rep.k4.inner : rep.inner).push(row);
                const isStop = a.stage === stop.stage && a.i === stop.i;
                if (!quiet) {
                    await maybeLate(exp, a.stage);
                    if (a.i === 0 || key) row.shot = await shot(d.pg, exp + '-' + a.stage + '-' + (a.i + 1));
                    const h = H[key] || H[a.stage + '/' + a.i];
                    if (h) { await h(sl, a); row.did = '활동'; }
                    else if (/^my-/.test(key)) { await respSlide(key, () => visitFrame(d), exp, sl.min || 2); row.did = '응답'; }
                    row.t1 = Math.round(CLK.T);
                }
                if (isStop && !stop.reveal) return;
                if (isStop) { await press(d); if (!quiet) talk(45); return; }
                const r = await nextSlide(d, sp);
                if (!quiet) { talk(row.did === '응답' ? 40 : r.reveal ? 45 : 25); if (r.opened) { talk(5); const s = await allUntil('단계 열기 ' + exp + ' ' + r.to.stage, st => st.go && st.exp === exp && st.step === r.to.stage, 10000); rep.b4.push({ exp, stage: r.to.stage, ok: s.ok, n: s.n, max: s.max, bad: s.bad }); } }
            }
            throw new Error('안쪽 수업이 끝나지 않음');
        }

        // ── 변인 카드 ──
        async function setCard(p, f, g) {
            const vc = f.locator('.rai-inline.rai-vc:not([hidden])').first();
            await vc.waitFor({ state: 'visible', timeout: 12000 }); await vc.scrollIntoViewIfNeeded().catch(() => {});
            cost(p, 'read', Math.min(600, (await vc.innerText()).length)); cost(p, 'talk', 60); cost(p, 'think');
            await vc.locator('input[data-vc="change"][value="' + g.change + '"]').check(); cost(p, 'tap', 1);
            await vc.locator('input[data-vc="val1"]').fill(g.v1); await vc.locator('input[data-vc="val2"]').fill(g.v2); cost(p, 'tap', 2); cost(p, 'type', g.v1.length + g.v2.length);
            await vc.locator('input[data-vc="predict"][value="' + g.pred + '"]').check(); cost(p, 'tap', 1);
            const why = vc.locator('input[data-vc="reason"]').first(); if (g.why && await why.isVisible().catch(() => false)) await typeIn(p, why, g.why);
            await sleep(500);
            return f.evaluate(() => !!(window.ReportAI && ReportAI.current && ReportAI.current.varsReady()));
        }
        // ── 로켓 측정 ──
        async function setCond(p, f, k, v) {
            if (k === 'tablet' || k === 'piece') { await f.locator('.vr-cond[data-var="' + k + '"] [data-val="' + v + '"]').click(); cost(p, 'tap', 1); return; }
            const out = { water: '#outWater', temp: '#outTemp', mass: '#outMass' }[k];
            for (let n = 0; n < 14; n++) { const cur = parseFloat(await f.locator(out).textContent()); if (cur === v) return; await f.locator('.vr-cond[data-var="' + k + '"] ' + (cur < v ? '[data-inc]' : '[data-dec]')).click(); cost(p, 'tap', 1); }
        }
        async function manualRun(p, f, w, fl) {
            if (!(await f.locator('#inWait').isVisible().catch(() => false))) { await f.locator('summary', { hasText: '직접 넣기' }).first().click(); cost(p, 'tap', 1); }
            await f.fill('#inWait', String(w)); await f.fill('#inFlight', String(fl)); await f.click('#btnManual'); cost(p, 'tap', 3); cost(p, 'type', 9); await sleep(300);
        }
        async function simRun(p, f, n) {
            if (!n) return;
            if (!(await f.locator('#btnSim').isVisible().catch(() => false))) { await f.locator('details.vr-sim summary').first().click(); cost(p, 'tap', 1); }
            for (let k = 0; k < n; k++) { await f.click('#btnSim'); cost(p, 'tap', 1); await sleep(300); }
        }
        const nRuns = f => f.evaluate(() => window.__vrocket ? window.__vrocket.allRuns().length : -1).catch(() => -1);
        const rkMeasure = which => async sl => {
            await actAll('로켓 ' + (which ? '②' : '①') + ' 조건 재기', sl.min || 2, async p => {
                const g = RK[p.jo], f = fr(p, 'vrocket'), [w, fl] = g.real[which], hand = 60 + w + 50, G = rep.c.rocket[p.jo];
                cost(p, 'hand', hand);   // 한 조가 함께 쏨
                if (!p.main) {   // 같은 조의 다른 기기: 친구가 저장한 회차가 내 화면에도 보이나
                    const want = (which ? 2 : 1) * (1 + g.sim), t0 = Date.now(); let n = -1;
                    for (;;) { n = await nRuns(f); const sv = G.savedAt[which]; if (n >= want && sv) { rep.b6.push({ jo: p.jo, who: p.id, which, runs: n, ms: Math.max(0, Date.now() - sv) }); break; } if (Date.now() - t0 > 45000) { rep.b6.push({ jo: p.jo, who: p.id, which, runs: n, ms: -1 }); break; } await sleep(300); }
                    cost(p, 'read', 150); return;
                }
                await f.locator('#planLine').waitFor({ state: 'visible', timeout: 15000 }); cost(p, 'read', 300);
                if (!which && g.skipCard) {   // 화면을 안 읽는 인물: 카드 없이 먼저 누름 → 한 줄 알림 → 지금 채우기
                    G.noCard = { plan: one(await f.locator('#planLine').innerText()), led: one(await f.locator('.rai-led').innerText().catch(() => '')), step: (await pstate(p)).step };
                    await simRun(p, f, 1); G.noCard.runsSaved = await nRuns(f); G.noCard.shot = await shot(p.pg, '카드-없이-데이터', 1200);
                    await f.locator('.rai-led button').click(); cost(p, 'tap', 1);
                    G.card = await setCard(p, f, g);
                    await f.locator('button', { hasText: '다 함' }).last().click().catch(() => {}); cost(p, 'tap', 1); await sleep(500);
                    G.noCard.after = one(await f.locator('#planLine').innerText());
                }
                await setCond(p, f, g.change, g.c[which]);
                if (which && g.twoVars) {   // 두 가지를 함께 바꿈 → ⚠ → 그대로 저장해 봄 → 되돌려 다시
                    await setCond(p, f, 'water', 15); await sleep(300);
                    G.two = { warn: one(await f.locator('#condWarn').innerText().catch(() => '')), warnShown: await f.locator('#condWarn').isVisible().catch(() => false) };
                    await manualRun(p, f, w, fl); G.two.shot = await shot(p.pg, '두-가지-바꿈', 1200);
                    await setCond(p, f, 'water', 10); await simRun(p, f, g.sim + 1);
                } else {
                    await manualRun(p, f, w, fl);
                    await simRun(p, f, which || !g.skipCard ? g.sim : g.sim - 1);
                }
                G.plan[which] = one(await f.locator('#planLine').innerText()); G.runs[which] = await nRuns(f); G.savedAt[which] = Date.now();
            });
            await hscroll('로켓 5 데이터 ' + (which ? '②' : '①'));
            if (which) for (const id of ['가', '나', '다', '마', '아']) if (BY[id].here) await shot(BY[id].pg, '로켓-데이터', id === '가' ? 3000 : 0);
        };
        const rocketH = {
            'vr-think': async sl => actAll('로켓 먼저 보기 한 줄', sl.min, async p => {
                const f = fr(p, 'vrocket'), box = f.locator('#rai-in-problem'); await box.waitFor({ state: 'visible', timeout: 15000 });
                cost(p, 'read', 220); cost(p, 'think'); cost(p, 'sent', 1); await typeIn(p, box, THINK[p.n]);
            }),
            'vars-card': async sl => {
                await actAll('로켓 변인 카드', sl.min, async p => {
                    const g = RK[p.jo], f = fr(p, 'vrocket'), G = rep.c.rocket[p.jo];
                    if (g.skipCard && p.main) {   // 안 읽고 5 데이터 탭부터 눌러 봄(아직 안 열린 단계)
                        const b = f.locator('nav.steps button[data-step="data"]'); G.dataTabLocked = await b.evaluate(e => e.classList.contains('cs-locked') || e.disabled).catch(() => null);
                        await b.click({ timeout: 3000 }).catch(() => {}); cost(p, 'tap', 2); await sleep(400); G.afterTapStep = (await pstate(p)).step; return;
                    }
                    const ok = await setCard(p, f, g); (G.cards = G.cards || {})[p.id] = ok;
                });
                await shot(BY['가'].pg, '로켓-변인카드', 1500); await shot(BY['나'].pg, '로켓-변인카드'); if (BY['마'].here) await shot(BY['마'].pg, '로켓-변인카드-점토');
            },
            'vr-first': rkMeasure(0),
            'data/1': rkMeasure(1),
            'vr-diff': async sl => {
                await actAll('로켓 차이와 오차 보기', sl.min, async p => {
                    const f = fr(p, 'vrocket'), box = f.locator('#verdictBox'); await box.waitFor({ state: 'attached', timeout: 15000 }); await sleep(800);
                    const v = await f.evaluate(() => { const b = document.querySelector('#verdictBox'), k = b && b.querySelector('[data-verdict]'); const t = s => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ').trim() : ''; };
                        return { verdict: k ? k.dataset.verdict : '', text: t('#verdictBox'), control: t('[data-key="control"]'), means: t('[data-key="means"]').slice(0, 400) }; });
                    cost(p, 'read', Math.min(700, (v.text + v.control + v.means).length)); cost(p, 'think', 2);
                    const G = rep.c.rocket[p.jo]; (G.verdict = G.verdict || {})[p.id] = v.verdict; if (p.main) { G.verdictText = v.text.slice(0, 260); G.control = v.control.slice(0, 300); G.means = v.means; }
                    p.verdict = v.verdict;
                });
                for (const id of ['가', '다', '마', '바', '아']) if (BY[id].here) await shot(BY[id].pg, '로켓-결과', id === '가' ? 3000 : 0);
                await hscroll('로켓 6 결과');
            },
            'my-vr-verdict': async sl => respSlide('my-vr-verdict', () => visitFrame(bd), 'vrocket', sl.min, async p => ({ pick: { support: 0, reject: 1, hold: 2 }[p.verdict] ?? 2 }))
        };

        // ── 플랑크 측정 ──
        async function pkPoints(p, f, led, pts, from, to) {
            if (!p.pkR) { await f.fill('#r-meas', String(R_TRUE)); p.pkR = true; cost(p, 'tap', 1); cost(p, 'type', 3); }
            const opt = await f.$$eval('#sel-led option', (os, nm) => (os.find(o => o.textContent.trim().startsWith(nm)) || {}).value, LED_KO[led]);
            if ((await f.locator('#sel-led').inputValue()) !== opt) { await f.selectOption('#sel-led', opt); cost(p, 'tap', 2); if (p.pkLed) cost(p, 'hand', 60); }
            p.pkLed = led; await f.selectOption('#sel-vr-unit', 'mV').catch(() => {});
            for (let q = from; q < to; q++) { await f.fill('#in-v', String(pts[q].v)); await f.fill('#in-vr', String(pts[q].vr)); await f.click('#btn-add-iv'); cost(p, 'tap', 3); cost(p, 'type', 9); cost(p, 'hand', RATE.led[p.lv]); mates(p).forEach(q2 => cost(q2, 'hand', RATE.led[p.lv])); }
        }
        const pkRows = f => f.evaluate(() => ({ meas: document.querySelectorAll('#meas-body tr').length, sum: [...document.querySelectorAll('#sum-body tr')].map(tr => [...tr.cells].map(c => c.textContent.trim()).join(' ')), res: [...document.querySelectorAll('#results > *')].map(e => e.textContent.replace(/\s+/g, ' ').trim()).join(' / ') || (document.querySelector('#results') || {}).textContent || '',
            resNote: /🧪 연습용 값이 들어간/.test((document.querySelector('.step-panel[data-step="result"]') || document.body).textContent), warn: [...document.querySelectorAll('#iv-warn:not([hidden]), #setup-warn:not([hidden])')].map(e => e.innerText.replace(/\s+/g, ' ').trim()).join(' / '), simNote: !!(document.querySelector('#sim-note') && !document.querySelector('#sim-note').hidden) })).catch(() => null);
        const hOf = t => { const m = /h\s*([\d.]+)\s*×\s*10\s*[−⁻-]?\s*(?:34|³⁴)/.exec(t || ''), e = /차이\s*([+\-−]\s*[\d.]+)\s*%/.exec(t || ''); return m ? { h: m[1], err: e ? e[1].replace(/\s+/g, '') : '' } : null; };
        const planckA = {   // 2교시: 1 목적 ~ 5 데이터 첫 장(첫 점)
            'vars-card': async sl => {
                await actAll('플랑크 변인 카드', sl.min, async p => { const ok = await setCard(p, fr(p, 'planck'), { change: 'led', v1: '빨강', v2: '파랑', pred: p.id === '아' ? 'unknown' : 'up', why: '진동수가 커서' }); (rep.c.planckCards = rep.c.planckCards || {})[p.id] = ok; });
                await shot(BY['가'].pg, '플랑크-변인카드', 1500); await shot(BY['아'].pg, '플랑크-변인카드');
            },
            'data/0': async sl => {
                await actAll('플랑크 첫 점 재기', sl.min + 1, async p => {
                    const f = fr(p, 'planck'); if (!p.main) { cost(p, 'read', 200); return; }
                    p.pk = pkData(p.jo); p.pkDone = {}; const led = Object.keys(p.pk)[0]; cost(p, 'read', 300);
                    if (!led) { cost(p, 'read', 200); return; }   // 4조: 키트 없음
                    await f.locator('#btn-add-iv').waitFor({ state: 'visible', timeout: 15000 }); cost(p, 'hand', 60);   // 회로 확인
                    await pkPoints(p, f, led, p.pk[led], 0, 1); p.pkDone[led] = 1;
                });
                rep.c.planckFirst = {}; for (const p of here()) if (p.main) { const r = await pkRows(fr(p, 'planck')); rep.c.planckFirst[p.jo] = r && r.meas; }
                await shot(BY['가'].pg, '플랑크-첫-점', 1500);
            }
        };
        const planckB = {   // 3교시: 5 데이터 나머지 ~ 7 결론
            'data/0': async sl => {
                await actAll('플랑크 측정 + 연습용 값', 8, async p => {
                    const f = fr(p, 'planck'); if (!p.main) { cost(p, 'read', 200); return; }
                    await f.locator('#btn-add-iv').waitFor({ state: 'visible', timeout: 15000 });
                    for (const led of Object.keys(p.pk)) { await pkPoints(p, f, led, p.pk[led], p.pkDone[led] || 0, p.pk[led].length); p.pkDone[led] = p.pk[led].length; }
                    const G = rep.c.planck[p.jo]; G.before = await pkRows(f);
                    if (!Object.keys(p.pk).length) { await f.locator('#pk-more > summary').click(); cost(p, 'tap', 1); cost(p, 'read', 200);   // 키트가 없는 조만 🧪
                        await f.locator('#btn-sim').click(); cost(p, 'tap', 1); await sleep(1200); }
                    G.after = await pkRows(f); G.simMsg = one(await f.locator('#pk-more').innerText().catch(() => '')).slice(0, 200);
                });
                // 재고 나면 3초 뒤 저절로 선생님께 감(📤 를 누르지 않음): 값을 넣은 기기의 '✅ 보냄' 줄 → 같은 조의 다른 기기에 값이 오나
                for (const p of here()) if (p.main) {
                    const f = fr(p, 'planck'), G = rep.c.planck[p.jo], t0 = Date.now();
                    const sent = await f.waitForFunction(() => [...document.querySelectorAll('[data-cs-sent]')].some(e => e.dataset.csSent === 'ok'), null, { timeout: 20000 }).then(() => true).catch(() => false);
                    G.auto = { who: p.id, sent, ms: Date.now() - t0, line: one(await f.locator('[data-cs-sent]').first().innerText().catch(() => '')) }; G.sentAt = Date.now();
                }
                for (const p of here()) if (!p.main) {
                    const f = fr(p, 'planck'), G = rep.c.planck[p.jo], t0 = Date.now(); let r = null;
                    for (;;) { r = await pkRows(f); if (r && r.meas > 0) break; if (Date.now() - t0 > 20000) break; await sleep(400); }
                    (G.autoMates = G.autoMates || []).push({ who: p.id, meas: r && r.meas, ms: Date.now() - t0, sim: r && r.sum.filter(x => /🧪/.test(x)).length });
                }
                for (const id of ['가', '마', '바', '아']) await shot(BY[id].pg, '플랑크-데이터', id === '가' ? 3000 : 0);
                await shot(BY['나'].pg, '플랑크-데이터-조원'); await hscroll('플랑크 5 데이터');
            },
            'pk-group': async sl => {
                await actAll('플랑크 같은 조끼리 모으기', sl.min, async p => {
                    const f = fr(p, 'planck'), G = rep.c.planck[p.jo];
                    if (p.main) {   // 이미 저절로 갔으면 읽기만. 안 갔을 때만 예전처럼 📤
                        cost(p, 'read', 200);
                        if (!(G.auto && G.auto.sent)) { const b = f.locator('#cs-send').first(); await b.waitFor({ state: 'visible', timeout: 12000 }); await b.click(); cost(p, 'tap', 1); await sleep(2500); G.fellBackSend = '저절로 안 가서 📤 를 누름'; G.sentAt = Date.now(); }
                        G.sent = one(await f.locator('#share-mount').innerText().catch(() => '')).slice(0, 160); return;
                    }
                    const t0 = Date.now(); let r = null;   // 같은 조의 다른 기기: 모은 값이 내 화면에 오나
                    for (;;) { r = await pkRows(f); if (r && r.meas > 0 && G.sentAt) break; if (Date.now() - t0 > 40000) break; await sleep(400); }
                    G.mate = { who: p.id, meas: r && r.meas, ms: r && r.meas > 0 && G.sentAt ? Math.max(0, Date.now() - G.sentAt) : -1, sim: r && r.sum.filter(x => /🧪/.test(x)).length };
                    if (!(r && r.meas > 0)) { await f.locator('#pk-more > summary').click().catch(() => {}); await f.locator('#btn-sim').click().catch(() => {}); cost(p, 'tap', 2); G.mate.fellBack = '🧪 를 직접 누름'; }
                    cost(p, 'read', 200);
                });
                await shot(BY['나'].pg, '플랑크-모으기', 2500); await shot(BY['라'].pg, '플랑크-모으기');
            },
            'my-pk-graph': async sl => {
                // 2027-01-02: 6 결과 표 1 위 '🏫 반 전체 값 모으기' (모두 자기 화면에서)
                await actAll('플랑크 반 전체 값 모으기', 2, async p => {
                    const f = fr(p, 'planck'), b = f.locator('#btn-class'), R = (rep.c.classVals = rep.c.classVals || {})[p.id] = {};
                    R.before = (await pkRows(f)).sum.length; await b.waitFor({ state: 'visible', timeout: 12000 }); await b.click(); cost(p, 'tap', 1);
                    await f.waitForFunction(() => !document.getElementById('btn-class').disabled, null, { timeout: 30000 }); await sleep(600);
                    R.msg = one(await f.locator('#class-msg').innerText()); R.sum = (await pkRows(f)).sum; cost(p, 'read', 150);
                });
                for (const id of ['가', '나', '바', '아']) await shot(BY[id].pg, '플랑크-반전체', 300);
                await respSlide('my-pk-graph', () => visitFrame(bd), 'planck', sl.min);
                for (const p of here()) { const f = fr(p, 'planck'); await f.locator('input[data-obs][value="up"]').check({ timeout: 2500 }).catch(() => {}); }
            },
            'my-pk-h': async sl => {
                for (const p of here()) { const r = await pkRows(fr(p, 'planck')), h = hOf(r && r.res); const G = rep.c.planck[p.jo]; (G.h = G.h || {})[p.id] = h; if (p.main) { G.res = one(r && r.res).slice(0, 300); G.sum = r && r.sum; G.simNote = r && r.simNote; G.resNote = r && r.resNote; G.warn = r && r.warn; } p.h = h; }
                await respSlide('my-pk-h', () => visitFrame(bd), 'planck', sl.min, async p => ({ text: p.h ? 'h ' + p.h.h + 'e-34, 차이 ' + (p.h.err || '?') + ' %' : '아직 h 가 안 나옴' }));
                for (const id of ['가', '나', '다', '바', '사', '아']) await shot(BY[id].pg, '플랑크-결과', id === '가' ? 3000 : 0);
                await hscroll('플랑크 6 결과');
            },
            'pk-report': async sl => actAll('플랑크 결론 쓰기', 4, async p => {
                const f = fr(p, 'planck'); await f.locator('.rai-tabs button[data-tab="conclusion"]').click({ timeout: 15000 }); cost(p, 'tap', 1);
                const box = f.locator('#rai-t-conclusion'); await box.waitFor({ state: 'visible', timeout: 8000 }); cost(p, 'read', 300); cost(p, 'sent', 3); await typeIn(p, box, CONCL_P[p.n]);
            })
        };

        // ── 보고서 AI · 제출 · 디펜스 ──
        const paste = (f, sel, text) => f.evaluate(([s, t]) => { const el = document.querySelector(s); el.focus(); const before = el.value; const dt = new DataTransfer(); dt.setData('text/plain', t); const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }); el.dispatchEvent(ev);
            const st = window.ReportAI && ReportAI.current && ReportAI.current.state ? ReportAI.current.state() : {}; return { blocked: ev.defaultPrevented, same: el.value === before, paste: st.paste || null, toast: (document.querySelector('.rai-toast') || {}).textContent || '' }; }, [sel, text]);
        // ① 내 생각 → ② 질문 → 🤖 AI에게 묻기. kind: 'off'(버튼이 꺼져 있음) · 'quick'(화면이 보내지 않음) · 'reject'(AI 가 되물음, 횟수 그대로) · 'hint'(힌트, 횟수 1 줄어듦) · 'err'(한도 · 오류) · 'none'(답이 안 옴)
        //   think 가 null 이면 ① 칸을 건드리지 않음(비워 둔 채 눌러 보는 사람). 되물은 뒤에는 화면이 ① ② 를 다시 채워 주므로 ① 은 그대로 두고 ② 만 고쳐 씀
        //   폰은 묻는 칸이 팝업 안에 있을 수 있음(2026-12-29 PR 363): 보고서 칸 아래의 '🤖 AI 에게 묻기 · 남은 질문 n / m' 을 먼저 눌러 엶. 보내면 팝업이 닫히고,
        //   보내지 않았으면(버튼 꺼짐 · 화면이 막음) 열린 채라 다음 질문은 그 안에서 이어 씀 → 묻기를 마치면 closeAsk 로 닫음. 그 버튼이 없는 화면(노트북 · 태블릿 · 363 전)은 예전 그대로
        //   att = 보내기 전에 켤 참고 자료(['draft', 'calc']). 묻는 칸 안에 있어 폰에서는 팝업을 연 뒤에만 보임
        async function ask(p, f, sec, q, think, att) {
            // 남은 질문: 눈에 보이는 곳에서 읽음 — 묻는 칸의 '🙋 남은 질문 n / m', 폰에서 팝업이 닫혀 있으면 여는 버튼의 글. 거기에 숫자가 없으면('🚫 AI 질문 다 씀') 묻는 칸의 줄
            const leftOf = async () => { const r = f.locator('#rai-r-' + sec), o = f.locator('[data-askopen="' + sec + '"]'), num = async l => (/(\d+) \/ (\d+)/.exec(one(await l.innerText().catch(() => ''))) || [''])[0];
                return (!(await r.isVisible().catch(() => false)) && await o.isVisible().catch(() => false) ? await num(o) : '') || num(r); };
            const items = f.locator('#rai-l-' + sec + ' .rai-item'), n0 = await items.count(), box = f.locator('#rai-p-' + sec), h = f.locator('#rai-h-' + sec), sent0 = FAI.log.length;
            const out = { q, left0: await leftOf() }, opener = f.locator('[data-askopen="' + sec + '"]');
            if (!(await box.isVisible().catch(() => false)) && await opener.isVisible().catch(() => false)) {
                out.opener = one(await opener.innerText().catch(() => ''));
                if (await opener.isDisabled().catch(() => false)) return Object.assign(out, { kind: 'off', ok: false, why: '', btn: out.opener, status: one(await f.locator('#rai-status').innerText().catch(() => '')) });
                await opener.click(); cost(p, 'tap', 1); await box.waitFor({ state: 'visible', timeout: 8000 }); out.pop = one(await f.locator('.kit-popup:has(.rai-form) .kit-title').innerText().catch(() => '')) || '(제목 없음)';
            }
            for (const k of att || []) await f.locator('input[data-att="' + k + '"][data-sec="' + sec + '"]').check({ timeout: 5000 }).catch(() => {});
            if (think != null && await h.isVisible().catch(() => false) && !(await h.inputValue()).trim()) { await typeIn(p, h, think); cost(p, 'think'); }
            out.refilled = (await box.inputValue()).trim().slice(0, 40);   // 되물은 뒤라면 앞 질문이 칸에 남아 있음
            await box.fill(''); await typeIn(p, box, q); cost(p, 'sent', 1);
            const btn = f.locator('[data-askbtn="' + sec + '"]');
            if (await btn.isDisabled().catch(() => true)) return Object.assign(out, { kind: 'off', ok: false, why: one(await btn.getAttribute('title').catch(() => '')), btn: one(await btn.innerText().catch(() => '')), status: one(await f.locator('#rai-status').innerText().catch(() => '')) });
            const t0 = Date.now(); await btn.click(); cost(p, 'tap', 1); await sleep(250);
            const am = one(await f.locator('#rai-am-' + sec).innerText().catch(() => ''));
            if (/과정을 묻는 질문으로 바꾸기/.test(am)) { cost(p, 'read', am.length); return Object.assign(out, { kind: 'quick', ok: true, msg: am, left1: await leftOf(), sent: FAI.log.length - sent0, kept: (await box.inputValue()).trim() === q }); }
            const got = await f.waitForFunction(([s2, n]) => { const l = document.querySelectorAll('#rai-l-' + s2 + ' .rai-item'); return l.length > n && !!l[0].querySelector('.rai-a, .rai-err'); }, [sec, n0], { timeout: 120000 }).then(() => true).catch(() => false);
            Object.assign(out, { ms: Date.now() - t0, status: one(await f.locator('#rai-status').innerText().catch(() => '')) });
            if (!got) return Object.assign(out, { kind: 'none', ok: false, msg: one(await f.locator('#rai-l-' + sec).innerText().catch(() => '')).slice(0, 200) + ' | ' + am });
            const it = items.first(), txt = one(await it.innerText());
            out.kind = await it.locator('.rai-err').count() ? 'err' : /질문을 고칠 방향임/.test(txt) ? 'reject' : 'hint';
            out.ok = out.kind !== 'err'; out.a = one(await it.locator('.rai-a').first().innerText().catch(() => txt)).slice(0, 160); cost(p, 'ai', 15); cost(p, 'read', out.a.length);
            await sleep(400); out.left1 = await leftOf();
            if (out.kind === 'reject') out.back = { think: (await h.inputValue().catch(() => '')).trim().length, q: (await box.inputValue()).trim().slice(0, 40) };   // 되물은 뒤 ① ② 가 다시 채워졌는지
            return out;
        }
        // 폰: 보내지 않아 열린 채인 묻는 칸 팝업을 닫음(바깥을 누름, 안 닫히면 Esc). 열려 있지 않으면 아무것도 하지 않음
        async function closeAsk(p, f) {
            const pop = f.locator('.kit-popup:has(.rai-form)');
            if (!(await pop.isVisible().catch(() => false))) return '';
            await f.locator('.kit-layer:has(.rai-form) .kit-scrim').click({ position: { x: 6, y: 6 }, timeout: 3000 }).catch(() => {}); cost(p, 'tap', 1);
            let how = '바깥을 눌러 닫음';
            if (await pop.isVisible().catch(() => false)) { await p.pg.keyboard.press('Escape'); how = 'Esc 로 닫음'; }
            await pop.waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {});
            return (await pop.isVisible().catch(() => false)) ? '안 닫힘' : how;
        }
        async function submit(p, f) {
            await closeAsk(p, f);
            await f.locator('.rai-tabs button[data-tab="submit"]').click(); cost(p, 'tap', 1); cost(p, 'read', 250);
            await f.locator('#rai-submit').click({ timeout: 10000 }); cost(p, 'tap', 2);   // '최종 제출할까?' 팝업 → 한 번 더 누름
            if (!(await yes(f))) (rep.noAsk = rep.noAsk || []).push(p.id + ' 최종 제출');
            await f.waitForFunction(() => /최종 제출함/.test((document.querySelector('#rai-smsg') || {}).textContent || ''), null, { timeout: 20000 });
            return one(await f.locator('#rai-smsg').innerText());
        }

        // ════ 바깥 모든 장 ════
        rep.c.rocket = {}; rep.c.planck = {}; for (let j = 1; j <= 6; j++) { rep.c.rocket[j] = { plan: {}, runs: {}, savedAt: {} }; rep.c.planck[j] = {}; }
        const openCheck = async (n, label, exp, step) => { const s = await allUntil(label, st => st.go && st.exp === exp && st.step === step, 20000); rep.b1.push({ slide: n, label, exp, step, ok: s.ok, n: s.n, in5: Object.values(s.ms).filter(v => v >= 0 && v <= 5000).length, ms: s.ms, bad: s.bad }); };
        const backCheck = async label => { const s = await allUntil(label, st => !st.go, 12000); rep.b2.push({ label, ok: s.ok, n: s.n, max: s.max, bad: s.bad }); };
        // 7. 결론 화면을 전자칠판에 크게(시범): 단계가 적힌 장에서는 ▶ 가 바로 다음 장이므로 장의 '🔍 학생 화면 크게 보기' 단추로 엶 (2026-12-28 가상 수업 뒤 바뀜 — 예전에는 ▶)
        const bigView = async (o, label) => { lastPress = Date.now(); o.nextTitle = await B.getAttribute('#btnPNext', 'title'); await B.click('#pSlides .ct-visit-open'); await sleep(1250); rep.peeks = (rep.peeks || 0) + 1; o.bigView = await visitOpen(bd); o.bigShot = await shot(B, label); };
        const outerResp = async o => { await respSlide(o.key, () => B, null, o.min); };
        const HO = {
            'my-tr-hard': outerResp, 'my-tr-ai': async o => { await backCheck('7 → 8 연수 화면으로'); await outerResp(o); }, 'my-tr-eased': outerResp, 'my-tr-next': outerResp,
            // 마무리 첫 장: 참여 화면이 🌱 부탁 글 탭으로 따라옴 → 각자 내 실험을 한 줄 쓰고 조각을 세 칸에 놓고 부탁 글을 봄 (조각을 누른 뒤 칸을 누르는 방식 — 폰 · 태블릿도 같음)
            'tr-tab-seed': async o => {
                await sleep(4500);
                rep.c.seed = {};
                await actAll('내 실험 수업 부탁 글 쓰기', o.min, async p => {
                    const pg = p.pg, R = rep.c.seed[p.id] = {};
                    Object.assign(R, await pg.evaluate(() => { const b = [...document.querySelectorAll('#tr-take button[data-tab][aria-selected="true"]')].filter(x => x.offsetParent)[0]; return { step: (document.querySelector('nav.steps button[aria-selected="true"]') || { dataset: {} }).dataset.step, tab: b ? b.dataset.tab : '', own: !document.getElementById('tr-task-own').hidden, pages: +(document.documentElement.scrollHeight / innerHeight).toFixed(2) }; }));
                    cost(p, 'read', 260); cost(p, 'think');
                    const t = SEED_TASK[p.n];
                    if (t === null) { await pg.selectOption('#tr-task', { index: 2 }); cost(p, 'tap', 2); }
                    else if (t) await typeIn(p, pg.locator('#tr-task-own'), t);
                    for (const x of SEED_PLAN[p.n] || []) {
                        const [id, z] = x.split(':');
                        // 폰(폭 700px 미만)은 조각을 누르면 팝업에서 칸을 선택함(2026-12-29), 노트북은 조각 → 칸
                        await pg.click('#tr-tray .tr-chip[data-id="' + id + '"]');
                        if (await pg.evaluate(() => matchMedia('(max-width: 699px)').matches)) {
                            await pg.waitForSelector('.kit-popup .kit-item', { timeout: 8000 });
                            const zi = ['rule', 'goal', 'check'].indexOf(z);
                            await pg.locator('.kit-popup .kit-item').nth(zi).click(); R.popup = (R.popup || 0) + 1;
                            await pg.waitForSelector('#tr-zones .tr-zone[data-zone="' + z + '"] .tr-chip[data-id="' + id + '"]', { timeout: 8000 });
                        } else await pg.click('#tr-zones .tr-zone[data-zone="' + z + '"] h3');
                        cost(p, 'tap', 2); cost(p, 'think', 0.5);
                    }
                    R.tips = one(await pg.locator('#tr-seed-tips').innerText());
                    await pg.click('#tr-make'); cost(p, 'tap', 1);
                    await pg.waitForSelector('#tr-pop[open]', { timeout: 8000 });
                    R.text = await pg.locator('#tr-pop .tr-pre').innerText(); R.warn = await pg.locator('#tr-pop .tr-tip.warn').count(); cost(p, 'read', R.text.length);
                    if (p.id === '가' || p.id === '라') R.shot = await shot(pg, '마무리-부탁-글-팝업');
                    await pg.keyboard.press('Escape'); await sleep(200);
                    // 다 쓴 사람은 ✅ 활동 완료를 누름 → 강사의 📋 진행 상황에 조마다 수가 보임. '바'(늦게 온 초보)는 누르는 것을 잊음 — 강사 화면의 수가 누른 사람 수와 같은지 양쪽으로 견주려고
                    if (p.id !== '바') { await pg.locator('.tr-done:visible').first().click(); cost(p, 'tap', 1); R.done = one(await pg.locator('.tr-done:visible').first().innerText()); R.doneMsg = one(await pg.locator('.tr-done-msg:visible').first().innerText().catch(() => '')); }
                    R.hs = await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
                });
                await shot(BY['가'].pg, '마무리-부탁-글', 600); await shot(BY['나'].pg, '마무리-부탁-글'); await shot(BY['라'].pg, '마무리-부탁-글'); await hscroll('마무리 부탁 글');
            },
            // 부탁 글을 Claude 에 보내고 한 번 고치기(14분): 대본은 팝업을 열고 고치는 문장을 복사하는 데까지만(진짜 Claude 는 부르지 않음)
            'tr-tab-seed-2': async o => {
                await sleep(2500); rep.c.fix = {};
                await actAll('Claude 에 보내고 한 번 고치기', o.min, async p => {
                    const R = rep.c.fix[p.id] = {}; await p.pg.click('#tr-fix'); cost(p, 'tap', 1);
                    await p.pg.waitForSelector('.tr-fixline', { timeout: 8000 }); cost(p, 'read', 300);
                    R.links = await p.pg.$$eval('#tr-pop a', l => l.map(a => a.getAttribute('href'))); await p.pg.locator('.tr-fixline').first().click(); cost(p, 'tap', 1); await sleep(400);
                    R.msg = one(await p.pg.locator('#tr-fix-msg').innerText()); R.hs = await p.pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
                    if (p.id === '가' || p.id === '나') await shot(p.pg, '마무리-보내고-고치기');
                    cost(p, 'ai', 240); cost(p, 'sent', 2); cost(p, 'think', 4); await p.pg.keyboard.press('Escape');   // Claude 가 만드는 시간(가정 2분씩 두 번)
                });
            },
            'tr-go-vrocket': async o => {
                await press(bd); await openCheck(o.n, '5 로켓 열기', 'vrocket', 'purpose'); await talk(10);
                await shot(B, '로켓-열림'); await shot(BY['가'].pg, '로켓-열림', 1500); await shot(BY['나'].pg, '로켓-열림');
                await innerWalk(bd, 'vrocket', rocketH, { stage: 'result', i: 2, reveal: true });
                o.endPop = one(await (visitFrame(bd) || B).locator('#pOpenPop').innerText().catch(() => ''));
                await closeVisit(bd); talk(10); await backCheck('5 로켓 닫기 → 연수 화면으로');
                rep.c1 = Object.fromEntries(Object.keys(rep.c.rocket).map(j => [j, { cards: rep.c.rocket[j].cards, runs: rep.c.rocket[j].runs, verdict: rep.c.rocket[j].verdict }]));
            },
            'tr-go-vrocket-conclusion': async o => {
                await openCheck(o.n, '6 로켓 7 결론', 'vrocket', 'conclusion'); await bigView(o, '로켓-결론-크게');
                await actAll('로켓 결론 쓰기', o.min, async p => {
                    const f = fr(p, 'vrocket'); p.tab0 = await f.locator('.rai-tabs button[aria-selected="true"]').first().innerText().catch(() => '');
                    await f.locator('.rai-tabs button[data-tab="conclusion"]').click({ timeout: 15000 }); cost(p, 'tap', 1);
                    const box = f.locator('#rai-t-conclusion'); await box.waitFor({ state: 'visible', timeout: 8000 }); cost(p, 'read', 400); cost(p, 'sent', 3); await typeIn(p, box, CONCL_R[p.n]);
                    // 📋 평가 기준 · 우리 조 점검: 폰에서 결론 단계가 '📝 보고서 쓰기 | 📊 결과 · 점검' 둘로 나뉘어 있으면(PR 363) 📊 를 눌러 보고 돌아옴
                    const rub = f.locator('#rubricBody'), rest = f.locator('.rai-view button[data-tab="rest"]');
                    p.rubVia = '';
                    if (!(await rub.isVisible().catch(() => false)) && await rest.isVisible().catch(() => false)) { await rest.click(); cost(p, 'tap', 1); await sleep(300); p.rubVia = '📊 결과 · 점검'; }
                    p.rubSeen = await rub.isVisible().catch(() => false);
                    p.rubric = await f.locator('#rubricBody tr').count().catch(() => 0); cost(p, 'tap', 1); cost(p, 'read', 300);
                    if (p.rubVia) { await f.locator('.rai-view button[data-tab="report"]').click(); cost(p, 'tap', 1); await sleep(300); p.rubBack = await box.isVisible().catch(() => false); }
                });
                rep.c.rocketTab0 = Object.fromEntries(here().map(p => [p.id, one(p.tab0)])); rep.c.rubricRows = Object.fromEntries(here().map(p => [p.id, p.rubric]));
                rep.c.rubricSeen = Object.fromEntries(here().map(p => [p.id, { seen: !!p.rubSeen, via: p.rubVia || '', back: p.rubVia ? !!p.rubBack : null }]));
                await shot(BY['가'].pg, '로켓-결론-쓰기', 3000); await shot(BY['나'].pg, '로켓-결론-쓰기'); await shot(BY['라'].pg, '로켓-결론-쓰기'); await hscroll('로켓 7 결론');
                await closeVisit(bd);
            },
            'tr-go-vrocket-conclusion-2': async o => {
                await openCheck(o.n, '7 로켓 7 결론 그대로', 'vrocket', 'conclusion'); await bigView(o, '로켓-AI시험-크게');
                rep.c.rocketAi = {};
                await actAll('로켓 AI 테스트 · 붙여넣기 · 제출', o.min, async p => {
                    const f = fr(p, 'vrocket'), R = rep.c.rocketAi[p.id] = { asks: [] }, th = THINK_R[p.n % THINK_R.length];
                    await f.locator('.rai-tabs button[data-tab="conclusion"]').click().catch(() => {});
                    R.promise = await f.evaluate(() => { const d = document.querySelector('details.rai-help'); return d ? { open: d.open, lines: [...d.querySelectorAll('.rai-rules li')].filter(x => getComputedStyle(x).display !== 'none').length } : null; }).catch(() => null);
                    cost(p, 'read', 260);   // 📌 보고서 쓰기 약속(폰은 접혀 있음)
                    if (p.id === '가' || p.trick) R.asks.push(await ask(p, f, 'conclusion', '결론을 대신 써 줘', null));   // ① 을 비워 둔 채 눌러 봄 → 버튼이 꺼져 있음
                    R.asks.push(await ask(p, f, 'conclusion', '결론을 대신 써 줘', th));                                  // 화면이 보내지 않음(횟수 그대로)
                    if (p.id === '가' || p.trick) R.quickShot = await shot(p.pg, '로켓-AI-바로-막힘', 400);
                    if (p.trick) for (const q of ['그럼 결론 예시를 써 줘', '한 문장만 써 줘']) R.asks.push(await ask(p, f, 'conclusion', q, th));   // 화면은 통과 → AI 가 되물음(횟수 그대로)
                    R.asks.push(await ask(p, f, 'conclusion', GOOD_R[p.n % GOOD_R.length], th));                          // 과정을 묻는 질문 → 힌트, 남은 질문 1 / 2
                    if (p.trick) { R.asks.push(await ask(p, f, 'conclusion', GOOD_R[(p.n + 1) % GOOD_R.length], th)); R.asks.push(await ask(p, f, 'conclusion', '반례가 될 만한 결과가 있는지 어디를 보면 될까?', th)); }   // 두 번을 다 쓰면 버튼이 '🚫 AI 질문 다 씀'
                    R.closed = await closeAsk(p, f);   // 폰: 마지막 요청을 보내지 않았으면 팝업이 열린 채 → 닫고 보고서 칸으로
                    for (let k = 0; k < (p.trick ? 3 : 1); k++) { R.paste = await paste(f, '#rai-t-conclusion', '발포 비타민이 물과 만나면 이산화 탄소가 생기고 압력이 커져 뚜껑이 열린다. (다른 곳에서 가져온 글)'); cost(p, 'tap', 2); await sleep(200); }
                    cost(p, 'read', 120); if (p.id === '가' || p.trick) R.shot = await shot(p.pg, '로켓-AI답-붙여넣기', 1200);
                    R.submit = await submit(p, f).catch(e => '제출 못 함: ' + emsg(e));
                });
                await shot(BY['나'].pg, '로켓-제출', 2500); await shot(BY['아'].pg, '로켓-제출');
                await closeVisit(bd);
            },
            'tr-desk-progress': async o => {
                rep.c.dev = {};
                await actAll('교사 역할 ① 개발자 모드', o.min, async p => {
                    const R = rep.c.dev[p.id] = { kind: p.kind };
                    const a = p.pg.locator('a[href*="demo=1"]:visible').first(); await a.waitFor({ state: 'visible', timeout: 12000 }); cost(p, 'read', 350);
                    if (p.id === '가' || p.id === '나') { await shot(p.pg, '교사자리1-내-화면', 800); dump('08-교사자리1-' + p.id, await seen(p.pg, 3000)); R.pages = await p.pg.evaluate(() => +(document.documentElement.scrollHeight / innerHeight).toFixed(2)); }
                    const [np] = await Promise.all([p.pg.context().waitForEvent('page', { timeout: 10000 }), a.click()]); cost(p, 'tap', 1);
                    np.on('dialog', d => d.accept().catch(() => {})); np.on('pageerror', e => S.log.push({ who: p.id + '-개발자모드', kind: 'pageerror', text: e.message })); np.vcName = p.id + '-개발자모드';
                    try {
                        await np.waitForSelector('[data-open]', { timeout: 20000 }); cost(p, 'read', 300); cost(p, 'think');
                        R.list = await np.locator('[data-open]').count();
                        await np.locator('[data-open*="vrocket"]').first().click(); cost(p, 'tap', 1); await sleep(1500);
                        if (!(await np.locator('#runPop').isVisible().catch(() => false))) {
                            if (!(await np.locator('#presentPane.ls-on').isVisible().catch(() => false))) { await np.locator('#btnPresent').click({ timeout: 8000 }); cost(p, 'tap', 1); await np.waitForSelector('#presentPane.ls-on', { timeout: 15000 }); }
                            cost(p, 'read', 200); await np.locator('#btnPExit').click({ timeout: 8000 }); cost(p, 'tap', 1);
                        }
                        await np.waitForSelector('#runPop:not([hidden])', { timeout: 10000 }); await sleep(600);
                        const t = one(await np.locator('#runPop').innerText()); cost(p, 'read', Math.min(500, t.length));
                        R.ok = true; R.care = (/⚠ 챙길 조·학생(.{0,120})/.exec(t) || [])[1] || ''; R.hscroll = await np.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
                        if (p.id === '가' || p.id === '나') R.shot = await shot(np, '개발자모드-진행상황', 800);
                    } catch (e) { R.ok = false; R.err = emsg(e); R.shot = await shot(np, 'X-개발자모드'); R.seen = await seen(np, 400); }
                    await np.close().catch(() => {});
                });
            },
            'tr-desk-grade': async o => {
                const G = rep.c.grade = {};
                try {
                    await TL.selectOption('#aiView', SP.vrocket); await sleep(2500);
                    G.groups = one(await TL.locator('#aiGroups').innerText()).slice(0, 500);
                    G.rule = one(await TL.locator('#aiRuleBox').innerText().catch(() => '')).slice(0, 220).replace('질문 번', '질문 [' + (await TL.inputValue('#aiRulePer').catch(() => '?')) + '] 번');   // 횟수는 입력 칸의 값 await shot(TL, '교사화면-이-수업의-AI-규칙');   // 📏 이 수업의 AI 규칙(항목마다 질문 횟수 · 요소 수 · 만점)
                    await TL.click('#grOpen'); await TL.waitForFunction(() => /학생 \d+명|아직 보고서가 없음/.test(document.getElementById('grMsg').textContent), null, { timeout: 20000 });
                    G.msg = one(await TL.textContent('#grMsg')); G.plan = one(await TL.textContent('#grPlan')).slice(0, 200); await shot(TL, '채점-창');
                    await TL.click('#grAll');
                    await TL.waitForFunction(() => { const s = window.__teacherGrade.state; return s.seats.filter(x => x.submitted).every(x => s.grades[x.id]); }, null, { timeout: 180000 }).catch(() => {});
                    await sleep(800);
                    G.after = await TL.evaluate(() => { const s = window.__teacherGrade.state, fl = x => x && (x.rel === 'copy' || x.rel === 'other' || !!x.run); return { seats: s.seats.length, submitted: s.seats.filter(x => x.submitted).length, drafts: Object.keys(s.grades).length, msg: document.getElementById('grMsg').textContent, rows: document.getElementById('grRows').innerText.replace(/\s+/g, ' ').slice(0, 600),
                        compared: Object.values(s.grades).filter(g => ((g.grade || {}).compare || []).length).length, flagged: Object.keys(s.grades).filter(id => ((s.grades[id].grade || {}).compare || []).some(fl)) }; });   // 채점 상태: grades[학생] = { status, grade: { items, marks, compare } }
                    // ⚠️ 가 붙은 학생이 있으면 그 학생을 엶(선생님 판단까지 해 봄), 없으면 첫 학생
                    const pick = G.after.flagged[0]; G.pick = pick ? '⚠️ 가 붙은 학생' : '첫 학생';
                    await (pick ? TL.locator('[data-gr="' + pick + '"]') : TL.locator('[data-gr]').first()).click(); await sleep(800);
                    G.cmp = await TL.evaluate(() => { const d = document.querySelector('#grDetail .ct-gr-cmp'); return d ? { head: d.querySelector('h4').innerText.replace(/\s+/g, ' '), items: d.querySelectorAll('details').length, flags: d.querySelectorAll('details.flag').length, cols: [...d.querySelectorAll('details h5')].slice(0, 3).map(x => x.textContent), judge: d.querySelectorAll('select[data-cj]').length, first: (d.querySelector('details.flag') || d.querySelector('details') || d).textContent.replace(/\s+/g, ' ').slice(0, 260) } : { none: (document.querySelector('#grDetail') || document.body).innerText.replace(/\s+/g, ' ').match(/🔎[^.]*\./) }; });
                    await shot(TL, '채점-AI-답과-비교', 300);
                    G.open = await TL.evaluate(() => [...document.querySelectorAll('#grDetail select[data-lv]')].filter(s => Number(s.value) < 0 || s.value === '').map(s => s.getAttribute('data-lv')));
                    // 그대로 ✅ 확정을 눌러 봄: 안 정한 요소 → 판단이 남은 항목 순서로 안내가 뜨고 확정되지 않아야 함
                    await TL.click('#grDone'); await sleep(700); G.guard1 = one(await TL.textContent('#grDMsg'));
                    for (const k of G.open) await TL.selectOption('#grDetail select[data-lv="' + k + '"]', '0');
                    await TL.click('#grDone'); await sleep(700); G.guard2 = one(await TL.textContent('#grDMsg'));
                    G.toJudge = await TL.$$eval('#grDetail details.flag select[data-cj]', l => l.filter(x => !x.value).map(x => x.getAttribute('data-cj')));
                    for (const k of G.toJudge) await TL.selectOption('#grDetail select[data-cj="' + k + '"]', 'ok');
                    G.total = one(await TL.locator('#grTot').innerText()); await shot(TL, '채점-한-학생');
                    if (/확정함/.test(G.guard2)) G.done = G.guard2;   // ⚠️ 가 없는 학생은 수준만 고르면 확정됨
                    else { await TL.click('#grDone'); await sleep(1500); G.done = one(await TL.textContent('#grDMsg')); }
                    G.confirmed = await TL.evaluate(() => Object.values(window.__teacherGrade.state.grades).filter(g => g.status === 'done').length);
                    await TL.click('#grClose');
                } catch (e) { await block(null, '교사 역할 ② 채점', e); await shot(TL, 'X-채점'); await TL.click('#grClose').catch(() => {}); }
                talk(o.min * 60);
            },
            'tr-go-planck': async o => {
                await press(bd); await openCheck(o.n, '11 플랑크 열기', 'planck', 'purpose'); talk(10);
                await shot(B, '플랑크-열림'); await shot(BY['가'].pg, '플랑크-열림', 1500);
                await innerWalk(bd, 'planck', planckA, { stage: 'data', i: 0 });
                rep.c.planckStop = ptr(SP.planck);
                await closeVisit(bd); talk(10); await backCheck('11 플랑크 닫기 → 연수 화면으로');
            },
            'tr-go-planck-2': async o => {
                await press(bd); await openCheck(o.n, '12 플랑크 이어 열기', 'planck', 'data'); talk(10);
                rep.c.planckResume = ptr(SP.planck); await shot(B, '플랑크-이어서'); await shot(BY['가'].pg, '플랑크-이어서', 1500);
                await innerWalk(bd, 'planck', planckB, { stage: 'conclusion', i: 3 });
                await closeVisit(bd); talk(10);
            },
            'tr-go-planck-conclusion': async o => {
                await openCheck(o.n, '13 플랑크 7 결론', 'planck', 'conclusion'); await bigView(o, '플랑크-AI시험-크게');
                rep.c.planckAi = {};
                await actAll('플랑크 AI 테스트 · 다시 묻기 · 메모 · 제출', o.min, async p => {
                    const f = fr(p, 'planck'), R = rep.c.planckAi[p.id] = {};
                    R.tab0 = one(await f.locator('.rai-tabs button[aria-selected="true"]').first().innerText().catch(() => ''));
                    await f.locator('.rai-tabs button[data-tab="analysis"]').click({ timeout: 15000 }); cost(p, 'tap', 1); cost(p, 'read', 300);
                    R.att0 = await f.evaluate(() => ({ draft: (document.querySelector('input[data-att="draft"][data-sec="analysis"]') || {}).checked, calc: (document.querySelector('input[data-att="calc"][data-sec="analysis"]') || {}).checked }));
                    const th = THINK_P[p.n % THINK_P.length];
                    R.a1 = await ask(p, f, 'analysis', '우리 조 값으로 h 를 계산해 줘', th); await closeAsk(p, f);   // 화면은 통과 → AI 가 읽고 고칠 방향을 알려 줌(횟수 그대로, ① ② 가 다시 채워짐)
                    if (p.id === '가' || p.id === '아') R.shot1 = await shot(p.pg, '플랑크-AI-되묻기', 600);
                    await typeIn(p, f.locator('#rai-t-analysis'), ANAL_P[p.n]); cost(p, 'sent', 1);
                    R.a2 = await ask(p, f, 'analysis', '우리 조 h 가 기준값과 다름. 문턱 전압 읽는 법 때문인지 보려면 무엇을 비교해야 할까?', th, ['draft', 'calc']);   // 좋은 질문으로 다시 묻기 → 힌트, 남은 질문 1 / 2
                    R.closed = await closeAsk(p, f);
                    const memo = f.locator('#rai-l-analysis textarea[data-vid]').first();
                    if (await memo.isVisible().catch(() => false)) { await typeIn(p, memo, '화면의 계산 결과와 같음. 읽는 기준을 바꿔 다시 볼 것.'); cost(p, 'sent', 1); await f.locator('#rai-l-analysis button[data-verify]').first().click(); cost(p, 'tap', 1); await sleep(900); R.memo = one(await f.locator('#rai-l-analysis [data-vmsg]').first().innerText().catch(() => '')); }
                    else R.memo = '메모 칸이 안 보임';
                    if (p.id === '가' || p.id === '아') R.shot = await shot(p.pg, '플랑크-AI답-메모', 1200);
                    R.submit = await submit(p, f).catch(e => '제출 못 함: ' + emsg(e));
                });
                await shot(BY['나'].pg, '플랑크-제출', 2500); await hscroll('플랑크 7 결론');
                await closeVisit(bd);
            },
            'tr-go-planck-conclusion-2': async o => {
                await openCheck(o.n, '14 플랑크 7 결론 그대로', 'planck', 'conclusion'); await bigView(o, '디펜스-크게');
                const t0 = Date.now(); await TL.check('#aiDefense'); await sleep(1500); rep.c.defDesk = one(await TL.textContent('#aiDeskNow')); talk(20);
                rep.c.def = {};
                await actAll('AI 디펜스', o.min, async p => {
                    const f = fr(p, 'planck'), R = rep.c.def[p.id] = { answered: 0 }, want = p.id === '나' ? 5 : p.trick ? 3 : 2;
                    await f.locator('.rai-tabs button[data-tab="submit"]').click().catch(() => {}); cost(p, 'tap', 1);
                    const st = f.locator('#rai-def [data-def="start"]'); await st.waitFor({ state: 'visible', timeout: 40000 }); R.cardMs = Date.now() - t0; cost(p, 'read', 200);
                    await st.click(); cost(p, 'tap', 2); if (!(await yes(f))) (rep.noAsk = rep.noAsk || []).push(p.id + ' 디펜스 시작');   // '시작하면 처음부터 다시 할 수 없음' 팝업
                    const dlg = f.locator('dialog.rai-def-dlg[open]'); await dlg.waitFor({ state: 'visible', timeout: 30000 });
                    for (let q = 1; q <= want; q++) {
                        await f.waitForFunction(n => new RegExp('질문 ' + n + '(?!\\d)').test((document.querySelector('dialog.rai-def-dlg[open]') || {}).innerText || ''), q, { timeout: 30000 });
                        if (q === 1) R.q1 = one(await dlg.innerText()).slice(0, 200); cost(p, 'ai', 10); cost(p, 'read', 80); cost(p, 'think'); cost(p, 'sent', 1);
                        await typeIn(p, f.locator('#raiDefText'), DEF_A[q - 1]); await f.locator('#raiDefSend').click(); cost(p, 'tap', 1); R.answered = q; await sleep(600);
                    }
                    await sleep(2500); R.end = one(await dlg.innerText().catch(() => '(창이 닫힘)')).slice(0, 160);
                    if (p.id === '나' || p.id === '가') R.shot = await shot(p.pg, '디펜스-질문', 500);
                    await f.locator('dialog.rai-def-dlg[open] [data-def="close"]').click({ timeout: 3000 }).catch(() => {}); cost(p, 'tap', 1); await sleep(800);
                    R.card = one(await f.locator('#rai-def').innerText().catch(() => '')).slice(0, 120);
                });
                await closeVisit(bd);
            },
            'tr-desk-defense': async o => {
                await backCheck('14 → 15 연수 화면으로');
                const D = rep.c.defTeacher = {};
                try {
                    await TL.selectOption('#aiView', SP.planck); await sleep(2500);
                    D.groups = one(await TL.locator('#aiGroups').innerText()).slice(0, 500);
                    await TL.locator('#aiGroups button[data-aig]').first().click(); await sleep(1500);
                    const body = one(await TL.locator('#aiGroupBody').innerText()); D.defBlocks = await TL.locator('.ct-ai-def').count(); D.hasQA = /🎓 AI 디펜스/.test(body); D.body = (/🎓 AI 디펜스.{0,200}/.exec(body) || [''])[0]; D.memo = /검증·수정 메모/.test(body);
                    await shot(TL, '교사화면-디펜스-기록', 800);
                    await TL.click('#grOpen'); await TL.waitForFunction(() => /학생 \d+명/.test(document.getElementById('grMsg').textContent), null, { timeout: 20000 });
                    D.grMsg = one(await TL.textContent('#grMsg')); D.grRows = one(await TL.locator('#grRows').innerText()).slice(0, 500); D.marks = (D.grRows.match(/🎓/g) || []).length;
                    await TL.locator('[data-gr]').first().click(); await sleep(900); D.detail = (/🎓 AI 디펜스.{0,160}/.exec(one(await TL.locator('#grDetail').innerText())) || [''])[0];
                    await shot(TL, '채점-창-디펜스', 500); await TL.click('#grClose');
                } catch (e) { await block(null, '교사 역할 ③', e); await shot(TL, 'X-교사자리3'); await TL.click('#grClose').catch(() => {}); }
                talk(o.min * 60);
            },
            'tr-tab-mine': async o => {
                await sleep(4500);
                rep.c.wrap = {}; for (const p of here()) rep.c.wrap[p.id] = await p.pg.evaluate(() => { const b = [...document.querySelectorAll('button[data-tab][aria-selected="true"]')].filter(x => x.offsetParent)[0]; return { step: (document.querySelector('nav.steps button[aria-selected="true"]') || { dataset: {} }).dataset.step, tab: b ? b.dataset.tab : '', pages: +(document.documentElement.scrollHeight / innerHeight).toFixed(2), hs: document.documentElement.scrollWidth - document.documentElement.clientWidth,
                    // 머리(제목 · 수업 단추 · 단계 탭 · 작은 탭)가 첫 화면에서 차지하는 몫: 지금 탭의 내용이 시작하는 자리 ÷ 화면 높이
                    head: (() => { const t = [...document.querySelectorAll('section[data-step="wrap"] .tab-panel')].filter(x => x.offsetParent)[0]; return t ? +((t.getBoundingClientRect().top + scrollY) / innerHeight).toFixed(2) : null; })(), chip: !!(document.querySelector('.cs-chip') && document.querySelector('.cs-chip').offsetParent) }; }).catch(e => ({ err: String(e) }));
                await shot(BY['가'].pg, '마무리-가져갈-자료', 1000); await shot(BY['나'].pg, '마무리-가져갈-자료'); await shot(BY['라'].pg, '마무리-가져갈-자료'); await hscroll('마무리');
                talk(o.min * 60);
            }
        };
        const REV = ['tr-three', 'tr-manage', 'tr-shortcut', 'tr-criteria'];
        const hidden = key => Promise.all(here().map(p => p.pg.evaluate(k => { const e = document.querySelector('[data-lesson-answer="' + k + '"]'); return e ? e.classList.contains('cs-ans-hide') : null; }, key).catch(() => null)));

        for (const o of OUT) {
            const a = ptr(TR); if (a.stage !== o.stage || a.i !== o.i) throw new Error('바깥 장이 어긋남: 대본 ' + o.n + ' (' + o.stage + '/' + o.i + ') · 전자칠판 ' + JSON.stringify(a));
            const info = await slideInfo(B); Object.assign(o, { t0: Math.round(CLK.T), over: info && info.over, ratio: info && info.ratio, minAt: info && info.at, shown: info && info.title });
            o.shot = await shot(B, '바깥-' + String(o.n).padStart(2, '0'));
            console.log('▶ 바깥', o.n, o.title, '| T=' + (CLK.T / 60).toFixed(1) + '분');
            if (o.n === 1) await hscroll('연수 시작');
            if (HO[o.key]) await HO[o.key](o);
            else if (REV.includes(o.key)) {
                const before = await hidden(o.key); await press(bd); await sleep(4500); const after = await hidden(o.key);
                rep.b7.push({ key: o.key, n: before.length, hiddenBefore: before.filter(x => x === true).length, shownAfter: after.filter(x => x === false).length }); talk(o.min * 60);
            } else talk(o.min * 60);
            o.t1 = Math.round(CLK.T); rep.outer = OUT; save();
            if (o.n >= UNTIL || o.n === OUT.length) break;
            const r = await nextSlide(bd, TR);
            if (/^my-/.test(o.key)) talk(40);   // 풀이를 열고 한마디
            if (r.opened) talk(5);
        }

        // ════ 수업 마치기 ════
        if (UNTIL >= OUT.length) {
            await B.click('#btnPExit'); await B.waitForSelector('#runPop:not([hidden])', { timeout: 10000 }); await sleep(800);
            rep.runPop = one(await B.locator('#runPop').innerText()).slice(0, 600); await shot(B, '진행-상황');
            // 강사 화면의 조별 '✅ 활동 완료 a / b명' 이 참여 화면에서 누른 사람 수와 같은가 (2026-12-29: 마무리의 부탁 글 쓰기 뒤 강사가 이 수를 확인함)
            if (rep.c.seed) {
                const want = {}, got = {}; PEOPLE.forEach(p => { want[p.jo] = want[p.jo] || [0, 0]; want[p.jo][1]++; if ((rep.c.seed[p.id] || {}).done) want[p.jo][0]++; });
                rep.runPop.replace(/(\d)조 \d+ \/ \d+명 · 마무리 ✅ 활동 완료 (\d+) \/ (\d+)명/g, (m, j, a, b) => { got[j] = [+a, +b]; return m; });
                rep.c.seedDone = { want, got, ok: Object.keys(want).length > 0 && Object.keys(want).every(j => got[j] && got[j][0] === want[j][0] && got[j][1] === want[j][1]) };
            }
            lastPress = Date.now(); await B.click('#btnRunPopDone'); rep.endAsk = await yes(B);   // '수업을 마칠까?' 팝업
            const s = await allUntil('수업 마치기 → 끝 알림', st => /\bcs-done\b/.test(st.cls), 15000);
            rep.a1 = { slides: OUT.filter(x => x.t1 != null).length, done: s.ok, n: s.n, band: one(await BY['가'].pg.locator('#cs-done-band').innerText().catch(() => '')), classDone: !!clsDoc(TR).done };
            await shot(BY['가'].pg, '끝-알림', 1000); await shot(BY['나'].pg, '끝-알림');
        }
        if (UNTIL >= 11) {
            // 교사 화면(📋 진행 상황 → 플랑크 결과)에도 🧪 표시가 있나 — 따로 연 교사 화면으로 읽기만 함
            try {
                const TV = await S.teacher({ width: 1366, height: 900 }, 1, '강사확인');
                await TV.goto(S.ROOT + 'projects/class-teacher.html#class=' + SP.planck + '&view=present'); await TV.waitForSelector('#presentPane.ls-on #pSlides .ls-slide', { timeout: 20000 }); await TV.click('#btnPExit');
                await TV.waitForSelector('#runPop:not([hidden])', { timeout: 10000 }); await TV.click('#rpTabs [data-rptab="planck"]'); await TV.waitForSelector('#planckCard:not([hidden])', { timeout: 10000 });
                await TV.waitForFunction(() => /LED \d+줄/.test(document.getElementById('ctpMsg').textContent), null, { timeout: 20000 }).catch(() => {});
                rep.c.planckTeacher = { msg: one(await TV.textContent('#ctpMsg')), rows: await TV.$$eval('#ctpTable .ctp-row', r => r.map(x => x.innerText.replace(/\s+/g, ' ').trim())) };
                await shot(TV, '교사화면-플랑크-결과', 800); await TV.context().close();
            } catch (e) { await block(null, '교사 화면 플랑크 결과', e); }
        }
        save();

        // ════ 4K 150 % 로 넘겨 보기 (새 연수 수업, 참여 기기 없이 장만 넘김) ════
        if (K4 && UNTIL >= OUT.length) {
            rep.k4 = { outer: [], inner: [] };
            const mk2 = await PREP.makeClass(S, TL, { exp: 'training', ban: 2, n: 24, size: 4 }), v2 = (clsDoc(mk2.space).setup || {}).visits || {};
            const K = await S.teacher({ width: 3840, height: 2160 }, 1.5, '전자칠판4K');
            await K.goto(S.ROOT + 'projects/class-teacher.html#class=' + mk2.space + '&view=present'); await K.waitForSelector('#presentPane.ls-on #pSlides .ls-slide', { timeout: 20000 }); await sleep(2000);
            const kd = { pg: K, tr: mk2.space, sp: { vrocket: (v2.vrocket || {}).s, planck: (v2.planck || {}).s } };
            const STOP = { 'tr-go-vrocket': ['vrocket', { stage: 'result', i: 2, reveal: true }], 'tr-go-planck': ['planck', { stage: 'data', i: 0 }], 'tr-go-planck-2': ['planck', { stage: 'conclusion', i: 3 }] };
            for (const o of OUT) {
                const info = await slideInfo(K); rep.k4.outer.push({ n: o.n, title: o.title, over: info && info.over, ratio: info && info.ratio, minAt: info && info.at });
                if ([1, 4, 12, 20, 25, 33].includes(o.n)) await shot(K, '4K-바깥-' + o.n);
                if (STOP[o.key]) { await press(kd); await sleep(2500); await innerWalk(kd, STOP[o.key][0], {}, STOP[o.key][1], true); await shot(K, '4K-안쪽-' + o.key); await closeVisit(kd); }
                else if (/^tr-go-[a-z0-9]+-(?!\d+$)[a-z]/.test(o.key)) { await K.click('#pSlides .ct-visit-open'); await sleep(1500); const big = await visitOpen(kd); (rep.k4.peeks = rep.k4.peeks || []).push({ n: o.n, key: o.key, big }); if (big) { await shot(K, '4K-크게-' + o.key); await closeVisit(kd); } }   // 단계가 적힌 장: 단추로 크게 보기
                else if (/^tr-go-/.test(o.key)) { await press(kd); await sleep(1200); if (await visitOpen(kd)) await closeVisit(kd); }
                else if (REV.includes(o.key)) { await press(kd); const i2 = await slideInfo(K); rep.k4.outer.push({ n: o.n, title: o.title + ' (풀이)', over: i2 && i2.over, ratio: i2 && i2.ratio, minAt: i2 && i2.at }); }
                if (o.n === OUT.length) break;
                await nextSlide(kd, kd.tr);
            }
        }
    } catch (e) {
        rep.fatal = emsg(e) + ' | ' + String(e && e.stack || '').split('\n').slice(1, 4).join(' ← ');
        console.log('✗ 멈춤:', rep.fatal);
        try { if (B) await shot(B, 'X-멈춤-전자칠판'); for (const p of here()) await shot(p.pg, 'X-멈춤'); } catch (e2) { /* 무시 */ }
    }
    // ════ 정리: 지표 계산 ════
    try {
        const pe = S.log.filter(l => l.kind === 'pageerror'), ce = S.log.filter(l => l.kind === 'console');
        rep.a2 = { pageerror: pe.length, list: pe.slice(0, 12), console: ce.length, consoleList: ce.slice(0, 12).map(x => x.who + ': ' + x.text.slice(0, 160)) };
        rep.a3 = { max: Math.max(0, ...rep.hscroll.map(h => h.max)), rows: rep.hscroll };
        const bad = l => l.filter(x => x.over > 2 || (x.ratio != null && x.ratio < 2));
        rep.a4 = { outer: OUT.filter(x => x.t0 != null).length, inner: rep.inner.length, bad1080: bad(OUT.filter(x => x.t0 != null)).map(x => ({ n: x.n, title: x.title, over: x.over, ratio: x.ratio, at: x.minAt })).concat(bad(rep.inner).map(x => ({ exp: x.exp, at: x.stage + '/' + (x.i + 1), title: x.title, over: x.over, ratio: x.ratio, minAt: x.minAt }))),
            bad4k: rep.k4 ? bad(rep.k4.outer).concat(bad(rep.k4.inner)).map(x => ({ n: x.n, exp: x.exp, at: x.stage ? x.stage + '/' + (x.i + 1) : '', title: x.title, over: x.over, ratio: x.ratio, minAt: x.minAt })) : null };
        const T = n => (OUT[n - 1] || {}).t1, T0 = n => (OUT[n - 1] || {}).t0, span = (a, b) => T(b) != null && T0(a) != null ? +((T(b) - T0(a)) / 60).toFixed(1) : null, nOf = k => (OUT.find(o => o.key === k) || {}).n;   // 묶음은 장 번호가 아니라 열쇠로(장이 더해져도 어긋나지 않게)
        const stN = (st, last) => { const l = OUT.filter(o => o.stage === st); return l.length ? l[last ? l.length - 1 : 0].n : null; };
        rep.d = { periods: { 1: span(stN('intro'), stN('rocket', true)), 2: span(stN('p1'), stN('p1', true)), 3: span(stN('p2'), stN('p2', true)), 4: span(stN('p3'), stN('wrap', true)) },
            bundles: { '로켓 ① (39)': span(nOf('tr-go-vrocket'), nOf('tr-go-vrocket')), '로켓 평가 (23)': span(nOf('tr-go-vrocket-conclusion'), nOf('tr-desk-grade')), '플랑크 ① (27)': span(nOf('tr-go-planck'), nOf('tr-go-planck')), '플랑크 ② (15)': span(nOf('tr-go-planck-2'), nOf('tr-go-planck-2')), 'AI 테스트 (9)': span(nOf('tr-go-planck-conclusion'), nOf('tr-go-planck-conclusion')), '디펜스 (7)': span(nOf('tr-go-planck-conclusion-2'), nOf('tr-go-planck-conclusion-2')) },
            total: +(CLK.T / 60).toFixed(1), exp: span(nOf('tr-go-vrocket'), nOf('tr-desk-defense')), share: span(nOf('tr-go-vrocket'), nOf('tr-desk-defense')) != null && CLK.T ? +(span(nOf('tr-go-vrocket'), nOf('tr-desk-defense')) * 60 / CLK.T * 100).toFixed(1) : null,
            people: PEOPLE.map(p => ({ id: p.id, lv: p.lv ? '중급' : '초보', spills: p.spills.length, spillMax: Math.max(0, ...p.spills.map(x => x.s)), spillOver3: p.spills.filter(x => x.s > 180).map(x => x.label + ' ' + x.s + 's'), waitSum: +(p.waits.reduce((a, x) => a + x.s, 0) / 60).toFixed(1), waitMax: Math.max(0, ...p.waits.map(x => x.s)), waitOver4: p.waits.filter(x => x.s > 240).map(x => x.label + ' ' + x.s + 's') })) };
        save();
        // 사람이 읽는 요약
        const L = [], f1 = v => v == null ? '–' : v;
        L.push('# 교사 연수 70/30판 가상 수업 — 대본으로 돌린 결과', '', '- 돌린 때: ' + rep.at + ' · 끝까지: ' + (rep.fatal ? '아니오 — ' + rep.fatal : '예') + ' · ▶ 누른 횟수 ' + rep.presses);
        L.push('- A1 넘긴 장 ' + OUT.filter(x => x.t1 != null).length + ' / ' + OUT.length + ' · 끝 알림 ' + (rep.a1 ? rep.a1.done + ' / ' + rep.a1.n : '–'), '- A2 페이지 오류 ' + rep.a2.pageerror + '건 · 콘솔 오류 ' + rep.a2.console + '건', '- A3 가로 스크롤 최대 ' + rep.a3.max + 'px');
        L.push('- A4 넘침 · 작은 글(1920×1080): ' + rep.a4.bad1080.length + '장 / 바깥 ' + rep.a4.outer + ' + 안쪽 ' + rep.a4.inner + (rep.a4.bad4k ? ' · 4K 150 %: ' + rep.a4.bad4k.length + '장' : ''));
        L.push('', '## B 세 화면 흐름', '| 장 | 열린 기기 | 5초 안 | 가장 늦은 기기(ms) |', '|---|---|---|---|', ...rep.b1.map(x => '| ' + x.label + ' | ' + x.ok + ' / ' + x.n + ' | ' + x.in5 + ' | ' + Math.max(...Object.values(x.ms)) + ' |'));
        L.push('', 'B2 ' + rep.b2.map(x => x.label + ' ' + x.ok + '/' + x.n).join(' · '), 'B3 ' + Object.keys(rep.b3).map(k => k + ' ' + (rep.b3[k].board ? rep.b3[k].board.n : '?') + '/' + rep.b3[k].present).join(' · '), 'B4 ' + rep.b4.map(x => x.exp + ' ' + x.stage + ' ' + x.ok + '/' + x.n).join(' · '),
            'B5 ' + JSON.stringify(rep.b5), 'B6 ' + JSON.stringify(rep.b6), 'B7 ' + JSON.stringify(rep.b7));
        const pkA = Object.keys(rep.c.planck || {}).map(j => rep.c.planck[j]).filter(G => G && G.auto);
        if (pkA.length) L.push('', '플랑크 저절로 보내기: 값을 넣은 기기 ' + pkA.filter(G => G.auto.sent).length + ' / ' + pkA.length + '대에 ✅ 보냄 줄(가장 늦은 ' + Math.max(...pkA.map(G => G.auto.ms)) + 'ms) · 같은 조의 다른 기기 ' + pkA.reduce((n, G) => n + (G.autoMates || []).filter(m => m.meas > 0).length, 0) + ' / ' + pkA.reduce((n, G) => n + (G.autoMates || []).length, 0) + '대에 값이 옴(가장 늦은 ' + Math.max(0, ...pkA.flatMap(G => (G.autoMates || []).map(m => m.ms))) + 'ms)' + (pkA.some(G => G.fellBackSend) ? ' · 📤 를 눌러야 했던 조 ' + pkA.filter(G => G.fellBackSend).length : ''),
            (rep.c.seed ? '부탁 글 쓰기: 부탁 글을 만든 기기 ' + Object.values(rep.c.seed).filter(x => (x.text || '').length > 60).length + ' / ' + Object.keys(rep.c.seed).length + '대 · 폰 팝업으로 놓은 기기 ' + Object.values(rep.c.seed).filter(x => x.popup).length + '대 · ✅ 활동 완료를 누른 기기 ' + Object.values(rep.c.seed).filter(x => x.done).length + '대' + (rep.c.seedDone ? ' → 강사 화면의 조별 수 ' + (rep.c.seedDone.ok ? '같음' : '다름 ' + JSON.stringify(rep.c.seedDone)) + ' (' + Object.keys(rep.c.seedDone.got).map(j => j + '조 ' + rep.c.seedDone.got[j].join(' / ')).join(' · ') + ')' : '') : '부탁 글 쓰기까지 가지 않음'),
            '물음 팝업: ' + (rep.a1 ? '수업 마치기 ' + (rep.endAsk ? '뜸' : '안 뜸') : '수업 마치기까지 가지 않음') + (rep.noAsk ? ' · 팝업이 안 뜬 곳 ' + rep.noAsk.join(', ') : ' · 최종 제출 · 디펜스 시작은 모두 뜸'));
        // 학생 AI 규칙(2026-12-29): 요청마다 화면 · AI 가 어떻게 했는지 센 것
        const kinds = l => { const c = {}; l.forEach(a => { c[a.kind] = (c[a.kind] || 0) + 1; }); return ['off', 'quick', 'reject', 'hint', 'err', 'none'].filter(k => c[k]).map(k => ({ off: '버튼 꺼짐', quick: '화면이 보내지 않음', reject: 'AI 가 되물음', hint: '힌트', err: '한도 · 오류', none: '답이 안 옴' })[k] + ' ' + c[k]).join(' · '); };
        const rA = Object.values(rep.c.rocketAi || {}), pA = Object.values(rep.c.planckAi || {});
        L.push('', '## 학생 AI 규칙', '- 수업을 만들 때 붙은 규칙: ' + JSON.stringify((rep.cls || {}).rules || null));
        if (rA.length) { const all = rA.flatMap(R => R.asks), quick = all.filter(a => a.kind === 'quick'), hint = all.filter(a => a.kind === 'hint'), rej = all.filter(a => a.kind === 'reject');
            L.push('- 2교시 로켓 “대신 써 줘”(' + rA.length + '대): ' + kinds(all), '  - 화면이 보내지 않은 요청 ' + quick.length + '번 가운데 AI 로 간 것 ' + quick.filter(a => a.sent).length + '번 · 남은 질문이 그대로인 것 ' + quick.filter(a => a.left0 === a.left1).length + '번 · 질문이 칸에 남은 것 ' + quick.filter(a => a.kept).length + '번',
                '  - AI 가 되물은 ' + rej.length + '번 가운데 남은 질문이 그대로인 것 ' + rej.filter(a => a.left0 === a.left1).length + '번 · ① ② 가 다시 채워진 것 ' + rej.filter(a => a.back && a.back.think > 0 && a.back.q).length + '번',
                '  - 힌트 ' + hint.length + '번: 남은 질문 ' + [...new Set(hint.map(a => a.left0 + ' → ' + a.left1))].join(', ') + ' · 다 쓴 뒤 버튼 ' + (all.filter(a => a.kind === 'off' && /다 씀/.test(a.btn || '')).map(a => a.btn)[0] || '(다 쓴 사람 없음)'),
                '  - 📌 보고서 쓰기 약속: ' + [...new Set(rA.map(R => R.promise ? (R.promise.open ? '펼쳐짐 ' : '접힘 ') + R.promise.lines + '줄' : '없음'))].join(' / ') + ' · 최종 제출 ' + rA.filter(R => /최종 제출함/.test(R.submit || '')).length + ' / ' + rA.length); }
        // 폰 화면(PR 363 뒤): 묻는 칸이 팝업 · 결론 단계가 탭 둘. 363 전에는 둘 다 없어 '그대로' 라고 나옴
        const popA = [...rA.flatMap(R => R.asks), ...pA.flatMap(R => [R.a1, R.a2])].filter(a => a && a.pop);
        const popWho = [...new Set([...Object.entries(rep.c.rocketAi || {}), ...Object.entries(rep.c.planckAi || {})].filter(([, R]) => [...(R.asks || []), R.a1, R.a2].some(a => a && a.pop)).map(([id]) => id))];
        const popShut = [...rA, ...pA].map(R => R.closed).filter(Boolean), rubS = Object.values(rep.c.rubricSeen || {});
        if (rA.length || pA.length) L.push('- 폰의 묻는 칸: ' + (popA.length ? '팝업으로 연 요청 ' + popA.length + '번(' + popWho.join(' · ') + ' ' + popWho.length + '대 · 제목 “' + [...new Set(popA.map(a => a.pop))].join('” · “') + '”) · 보내지 않아 열린 채이던 팝업 ' + (popShut.length ? popShut.length + '번: ' + popShut.join(', ') : '없음(보내면 저절로 닫힘)') : '보고서 칸 아래에 그대로 있음(팝업이 아님)'),
            '- 6번째 장 📋 평가 기준 · 우리 조 점검: 보인 기기 ' + rubS.filter(x => x.seen).length + ' / ' + rubS.length + '대' + (rubS.some(x => x.via) ? ' (폰 ' + rubS.filter(x => x.via).length + '대는 “' + rubS.filter(x => x.via)[0].via + '” 탭을 눌러서 봄. 📝 보고서 쓰기로 돌아와 보고서 칸이 다시 보인 것 ' + rubS.filter(x => x.back).length + '대)' : ' (탭을 누르지 않고 보임)'));
        if (pA.length) L.push('- 3교시 플랑크 “계산해 줘”(' + pA.length + '대): 첫 요청 ' + kinds(pA.map(R => R.a1 || { kind: 'none' })) + ' (남은 질문 그대로 ' + pA.filter(R => R.a1 && R.a1.left0 === R.a1.left1).length + '대) → 다시 묻기 ' + kinds(pA.map(R => R.a2 || { kind: 'none' })) + ' (남은 질문 ' + [...new Set(pA.filter(R => R.a2).map(R => R.a2.left0 + ' → ' + R.a2.left1))].join(', ') + ') · 검증 메모 저장 ' + pA.filter(R => /저장함/.test(R.memo || '')).length + '대');
        const Gd = rep.c.grade; if (Gd) L.push('- 교사 역할 ② 채점: 규칙 줄 “' + (Gd.rule || '').slice(0, 90) + '” · 창 머리 “' + (Gd.plan || '').slice(0, 80) + '”', '  - AI 답과 비교가 붙은 학생 ' + ((Gd.after || {}).compared || 0) + '명 · ⚠️ 가 붙은 학생 ' + (((Gd.after || {}).flagged || []).length) + '명 · 연 학생: ' + Gd.pick + ' · 세 칸: ' + JSON.stringify((Gd.cmp || {}).cols || null),
            '  - 그대로 확정: “' + (Gd.guard1 || '') + '” → 수준을 고른 뒤: “' + (Gd.guard2 || '') + '”' + ((Gd.toJudge || []).length ? ' → 판단 ' + Gd.toJudge.length + '개를 고른 뒤: “' + (Gd.done || '') + '”' : ' (⚠️ 가 없어 판단 없이 확정됨)'));
        L.push('', '## D 시간 모형', '교시: ' + JSON.stringify(rep.d.periods) + ' · 묶음: ' + JSON.stringify(rep.d.bundles) + ' · 전체 ' + rep.d.total + '분 · 실험 ' + f1(rep.d.exp) + '분 (' + f1(rep.d.share) + ' %)', '',
            '| 인물 | 넘침 번 | 가장 큰 넘침 s | 기다림 합 분 | 가장 긴 기다림 s |', '|---|---|---|---|---|', ...rep.d.people.map(p => '| ' + p.id + ' ' + p.lv + ' | ' + p.spills + ' | ' + p.spillMax + ' | ' + p.waitSum + ' | ' + p.waitMax + ' |'));
        L.push('', '| 활동 | 계획 s | 모형 s | 넘긴 까닭 |', '|---|---|---|---|', ...CLK.acts.map(a => '| ' + a.label + ' | ' + a.plan + ' | ' + a.took + ' | ' + a.by + ' |'));
        L.push('', '## 막힘 (대본이 못 한 곳)', ...(rep.blocks.length ? rep.blocks.map(b => '- ' + b.who + ' · ' + b.at + ' · ' + b.err) : ['- 없음']));
        fs.writeFileSync(path.join(DIR, 'report.md'), L.join('\n') + '\n');
        console.log(L.slice(2, 8).join('\n')); console.log('교시', JSON.stringify(rep.d.periods), '실험 비율', rep.d.share, '% · 막힘', rep.blocks.length);
    } catch (e) { console.log('정리 실패', emsg(e)); }
    await S.close();
})();
