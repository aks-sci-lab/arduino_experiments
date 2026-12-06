// 필름통 로켓 최종 가상 수업 — '시간 모형'·흥미·누가 눌렀나·학습 기록 (2026-12-06, 시나리오 film-rocket-final.md 3장)
//   가상 수업은 측정을 몇 초 만에 끝내므로 '시간표 분'만 적으면 늘 계획대로 끝난다(5차 판정의 낙관).
//   이 도구는 가족이 실제로 걸릴 시간을 나이·부모 성향·한 일로 셈해, 팀마다 시계를 따로 굴린다.
//   학생 세션: 걸음 안에서 R.C (team.cjs 가 넘겨 줌)
//     R.C.slide(S, 'gas', 14.5, 1.5)                  ← 교사 메시지: 14.5분에 그 장, 앞 장 끝 풀이 이야기 1.5분 (그 앞 틈 = 기다림, 하던 일이 남으면 = 넘침)
//     R.C.act(S, 'A', 'answer', { chars: 160, who: '아이' })   ← 한 일 (아래 KIND)
//     R.C.mood(S, 'A', 2, '직접 골라 신남')           ← 흥미 0~3 (4장 규칙)
//     R.C.would(S, 'A', 'trial1', { pop: 12.4 }, 40)   ← 지금 하면 몇 분에 끝나나 · 40분 안인가 (넘으면 이번 차례에 하지 않음)
//     return R.C.status(S)                            ← 팀마다 지금 시각·이 장에서 끝난 시각·k 번째로 끝난 시각 (교사에게 보냄)
//     return R.C.learn(S, pg.A)                       ← 폰 상태에서 학습 지표만 (처음·지금 생각·퀴즈·계획·정리·결과 카드)
//     return R.C.table(S)                             ← 수업 끝: 팀별 활동 시간·기다림·흥미·아이가 누른 비율 (판정용)
//   교사 세션은 학생 메시지의 status 로 다음 장 시각을 정한다(시나리오 3-3 '넘기는 규칙').
'use strict';
const fs = require('node:fs'), path = require('node:path');

// 8팀 인물 (시나리오 2장과 같게 — 바꾸면 둘 다)
const TEAMS = {
    A: { name: '별빛가족',   age: '초3', parent: '맡김' },
    B: { name: '꼬마 박사',  age: '초3', parent: '다해줌' },
    C: { name: '달님 탐험대', age: '초4', parent: '서툼' },
    D: { name: '무지개',     age: '초5', parent: '과학' },
    E: { name: '번개팀',     age: '초6', parent: '맡김' },
    F: { name: '할머니와 나', age: '중1', parent: '서툼', slowBuild: 3 },
    G: { name: '하늘 탐험대', age: '중2', parent: '맡김', bored: true },
    H: { name: '별똥별',     age: '중2', parent: '과학' }
};
// 아이가 눈으로 읽는 빠르기(글자/분, 띄어쓰기 뺀 글자) · 손 빠르기 배수(실물 일) · 폰 한 번 누르기(초)
const READ = { 초3: 150, 초4: 200, 초5: 250, 초6: 300, 중1: 350, 중2: 400 };
const HAND = { 초3: 1.3, 초4: 1.2, 초5: 1.1, 초6: 1.05, 중1: 1.0, 중2: 1.0 };
const TAP = { 초3: 5, 초4: 4, 초5: 3, 초6: 3, 중1: 2, 중2: 2 };
// 부모 성향: 아이가 읽나(아니면 부모가 소리 내 읽어 줌 300자/분) · 폰 일 배수 · 실물 일 배수 · 의논 더하기(초)
const PARENT = {
    맡김:   { kidReads: true,  phone: 1.0, hand: 1.0,  talk: 0 },
    다해줌: { kidReads: false, phone: 0.8, hand: 0.85, talk: -10 },
    서툼:   { kidReads: false, phone: 1.5, hand: 1.1,  talk: 10 },
    과학:   { kidReads: true,  phone: 1.0, hand: 1.0,  talk: 30 }
};
// 한 일의 기본 초 (중학생·맡김 기준). o.pop = 1차시 '펑' 까지 초, o.cam = 2차시 🎥(세 곳 누르기) 인지 👀 인지
const KIND = {
    enter:     t => phone(t, 40) + tap(t, 3),                                   // QR 찍고 팀 이름 넣기
    answer:    (t, o) => read(t, o.chars || 120) + 25 + talk(t) + tap(t, o.taps || 2),   // 물음 읽고 의논하고 고르기
    plan:      (t, o) => read(t, o.chars || 220) + 60 + talk(t) + tap(t, o.taps || 6),   // 바꿀 것 · ① → ② · 🔮 · 까닭
    safe:      t => read(t, 90) + 15 + tap(t, 5),                                // 안전 체크 네 칸
    trial1:    (t, o) => hand(t, 30 + 15 + 10 + 30) + (o.powder ? hand(t, 40) : 0) + (o.pop || 15) + phone(t, 15) + tap(t, 4),   // 물 붓기·조각·뚜껑·(펑)·기록·헹굼
    trial2:    (t, o) => hand(t, 20 + 20 + 20 + 30) + 15 + (o.cam === false ? phone(t, 10) : phone(t, 60) + tap(t, 6)),   // 넣고 세우기·물러나기·(발사)·줍기·닦기 + 고르기
    build:     t => hand(t, 660) + (t.slowBuild || 0) * 60,                      // 🛠 네 단계 (몸체 3 · 날개 4 · 앞코 3 · 점토 1 분)
    concl:     (t, o) => read(t, o.chars || 260) + 60 + talk(t) + tap(t, o.taps || 6),   // 정리 문장 (차시 둘)
    card:      t => phone(t, 40) + tap(t, 2),                                    // 결과 카드 보고 저장
    redo:      (t, o) => o.sec || 60,                                            // 그 밖 (지우고 다시·새로고침 등): 초를 직접
    talkT:     (t, o) => o.sec || 30                                             // 교사 말 듣기 (팀 일 아님 — 기록만)
};
function read(t, n) { return Math.round(n / (PARENT[t.parent].kidReads ? READ[t.age] : 300) * 60 * PARENT[t.parent].phone); }
function tap(t, n) { return Math.round(n * TAP[t.age] * PARENT[t.parent].phone); }
function phone(t, s) { return Math.round(s * PARENT[t.parent].phone); }
function hand(t, s) { return Math.round(s * HAND[t.age] * PARENT[t.parent].hand); }
function talk(t) { return PARENT[t.parent].talk; }

function file(S) { return path.join(S.dir, 'clock.json'); }
function load(S) {
    try { return JSON.parse(fs.readFileSync(file(S), 'utf8')); } catch (e) {
        const L = { slide: null, slides: [], team: {} };
        for (const k of Object.keys(TEAMS)) L.team[k] = { clock: null, acts: [], idle: [], mood: [], kid: 0, parent: 0 };
        return L;
    }
}
function save(S, L) { fs.writeFileSync(file(S), JSON.stringify(L, null, 1)); }
const r1 = x => Math.round(x * 10) / 10;

// 교사가 그 장을 at 분에 띄움 → 일 없이 그 시각보다 앞선 팀은 그 틈이 '기다림'
function slide(S, key, at, talk, look) {   // look = 이 장은 선생님 말을 듣는 장(⑤ 핵심·⑦ 안전·⑫ 날개 등) — 이 장 동안 빈 시간은 '기다림'이 아니라 '듣기'   // talk = 앞 장 끝에 교사가 풀이·이야기한 분 (모두 듣는 시간이라 기다림이 아님)
    const L = load(S);
    L.slide = { key, at }; L.slides.push({ key, at }); if (look) { L.look = L.look || {}; L.look[key] = true; }
    for (const k of Object.keys(L.team)) {
        const m = L.team[k];
        if (m.clock == null) continue;   // 아직 안 들어온 팀
        const until = at - (talk || 0);
        if (m.clock < until) m.idle.push({ key: L.slides.length > 1 ? L.slides[L.slides.length - 2].key : '-', from: r1(m.clock), to: r1(until), min: r1(until - m.clock) });
        else if (m.clock > at) m.spill = (m.spill || []).concat({ key: L.slides.length > 1 ? L.slides[L.slides.length - 2].key : '-', over: r1(m.clock - at) });   // 장이 넘어갔는데 아직 하던 일
        if (m.clock < at) m.clock = at;
    }
    save(S, L);
    return { 장: key, 시각: at };
}
// 한 일: 그 팀 시계를 그만큼 앞으로. who = '아이'|'부모'|'둘' (누가 눌렀나·했나)
function act(S, team, kind, o) {
    o = o || {};
    const L = load(S), t = TEAMS[team], m = L.team[team];
    if (!t) throw new Error('없는 팀 ' + team);
    if (!KIND[kind]) throw new Error('없는 일 ' + kind + ' (' + Object.keys(KIND).join(' · ') + ')');
    const sec = KIND[kind](t, o);
    const start = Math.max(m.clock == null ? (o.at != null ? o.at : (L.slide ? L.slide.at : 0)) : m.clock, o.at != null ? o.at : 0);
    m.clock = r1(start + sec / 60);
    m.acts.push({ slide: L.slide && L.slide.key, kind, sec, start: r1(start), end: m.clock, who: o.who || '', note: o.note || '' });
    if (o.who === '아이') m.kid++; else if (o.who === '부모') m.parent++; else if (o.who === '둘') { m.kid += 0.5; m.parent += 0.5; }
    save(S, L);
    return { 팀: team, 일: kind, 초: sec, 시작: r1(start), 끝: m.clock };
}
// 흥미 0~3 (시나리오 4장 규칙). 이 장에서 기다림이 2분 넘으면 1 넘게 못 줌, 4분 넘으면 0
function mood(S, team, score, why) {
    const L = load(S), m = L.team[team], key = L.slide && L.slide.key;
    const prevKey = L.slides.length > 1 ? L.slides[L.slides.length - 2].key : '-';
    const waited = (L.look || {})[prevKey] ? 0 : m.idle.filter(x => x.key === prevKey).reduce((a, x) => a + x.min, 0);
    let s = score; const cap = waited > 4 ? 0 : waited > 2 ? 1 : 3;
    if (s > cap) s = cap;
    m.mood.push({ slide: key, at: L.slide && L.slide.at, score: s, asked: score, why: why || '', capBy: s < score ? '기다림 ' + r1(waited) + '분' : '' });
    save(S, L);
    return { 팀: team, 흥미: s, 메모: s < score ? '기다림 ' + r1(waited) + '분이라 ' + score + ' → ' + s : '' };
}
// 지금 팀 시각 · 이 장을 띄운 뒤 몇 분 걸렸나 · k 번째로 끝난 시각 (교사 '넘기는 규칙'에 씀)
function status(S) {
    const L = load(S), at = L.slide ? L.slide.at : 0, rows = {};
    const ends = [];
    for (const k of Object.keys(L.team)) {
        const m = L.team[k];
        if (m.clock == null) { rows[k] = '아직 안 들어옴'; continue; }
        rows[k] = r1(m.clock) + '분 (이 장 ' + r1(m.clock - at) + '분)';
        ends.push(m.clock);
    }
    ends.sort((a, b) => a - b);
    return { 장: L.slide && L.slide.key, 띄운시각: at, 팀: rows, 끝난차례: ends.map(r1), '6번째': ends.length >= 6 ? r1(ends[5]) : null, 마지막: ends.length ? r1(ends[ends.length - 1]) : null };
}
// 폰 상태에서 학습 지표만 뽑음 (처음 생각·정의 퀴즈·계획·잰 값·정리 문장·만들기)
function learn(S, pg) {
    return pg.evaluate(() => {
        const s = window.__filmRocket && window.__filmRocket.state(); if (!s) return null;
        const pick = (o, ks) => ks.reduce((a, k) => { if (o && o[k] !== undefined) a[k] = o[k]; return a; }, {});
        const part = p => p ? { 바꿀것: p.changed, 계획: p.plan, 예측: p.guess, 잰값: (p.trials || []).map(x => x.value + ':' + (x.y != null ? x.y : x.pct) + (x.method === 'hand' ? '(눈)' : '')), 도전: (p.challenge || []).map(x => x.value + ':' + (x.y != null ? x.y : x.pct) + (x.ok ? '✅' : x.ok === false ? '❌' : '')) } : null;
        return { 팀: s.team && s.team.name, 처음생각: s.think, 퀴즈: s.quiz, 1: part(s.t1), 2: part(s.t2), 정리: s.concl, 만들기: s.build, 점수: s.score != null ? s.score : undefined, 화면: s.screen };
    });
}
// 수업 끝 판정표: 팀마다 활동별 시간·기다림 합·흥미 평균·아이가 누른 비율
function table(S) {
    const L = load(S), out = {};
    for (const k of Object.keys(L.team)) {
        const m = L.team[k], t = TEAMS[k], by = {};
        for (const a of m.acts) by[a.kind] = r1((by[a.kind] || 0) + a.sec / 60);
        const moods = m.mood.map(x => x.score);
        out[k] = { 이름: t.name, 나이: t.age, 부모: t.parent, 끝: m.clock, 일별분: by, 기다림분: r1(m.idle.filter(x => !(L.look || {})[x.key]).reduce((a, x) => a + x.min, 0)), 듣기분: r1(m.idle.filter(x => (L.look || {})[x.key]).reduce((a, x) => a + x.min, 0)), 기다림: m.idle.filter(x => x.min >= 1 && !(L.look || {})[x.key]), 넘침: m.spill || [],
            흥미평균: moods.length ? r1(moods.reduce((a, b) => a + b, 0) / moods.length) : null, 흥미: m.mood.map(x => x.slide + ':' + x.score), 아이비율: (m.kid + m.parent) ? Math.round(m.kid / (m.kid + m.parent) * 100) + '%' : null };
    }
    return { 장시각: L.slides, 팀: out };
}
// 이 일을 지금 하면 몇 분에 끝나나 (기록 안 함). cap(분)을 주면 그 안에 끝나는지도 — 넘으면 이번 차례에는 하지 않고 다음 차례로 넘김(시나리오 3-3)
function would(S, team, kind, o, cap) {
    const L = load(S), m = L.team[team], start = m.clock == null ? (L.slide ? L.slide.at : 0) : m.clock;
    const end = r1(start + KIND[kind](TEAMS[team], o || {}) / 60);
    return cap == null ? end : { 끝: end, 됨: end <= cap };
}
// 한 일이 몇 초인지 미리 보기만 (기록 안 함) — 시나리오 시간표를 짤 때 씀
function est(team, kind, o) { return KIND[kind](TEAMS[team], o || {}); }
module.exports = { TEAMS, READ, HAND, TAP, PARENT, KIND, slide, act, mood, status, learn, table, est, would };
