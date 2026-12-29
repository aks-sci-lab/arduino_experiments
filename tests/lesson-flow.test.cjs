// 🔍 수업 흐름 점검 규칙 (js/lesson-flow.js judge): 같은 단계 · 잠긴 단계 · 응답 칸 · 글 넘침 · 앞 장과 이어짐 · 폰 스크롤 · 앞을 볼 때 · 옆 학생 화면 — AI 없이 규칙만
// 2026-12-23 '화면 맞춤': 칸이 '있는지'가 아니라 학생 화면에 '눈에 보이는 것'(shown · quiet · band · 물음 글)을 전자칠판 장과 견줌 (약속은 docs/ui-rules.md '화면 맞춤')
const test = require('node:test');
const assert = require('node:assert/strict');
const LF = require('../js/lesson-flow.js');

const STEPS = ['purpose', 'theory', 'materials', 'procedure', 'data', 'result', 'conclusion'].map((k, i) => ({ key: k, n: i + 1, name: ['목적', '이론', '준비물', '과정', '데이터', '결과', '결론·분석'][i] }));
const stud = (dev, step, o) => Object.assign({ dev, ready: true, step, hscroll: 0, resp: null, answerHidden: [], hasKey: null }, o || {});
const base = (o) => Object.assign({ slide: { kind: 'how', title: 't', body: '<p>짧은 글</p>' }, stage: 'procedure', open: ['purpose', 'theory', 'materials', 'procedure'], steps: STEPS, resp: false, reveal: false, openKeys: [], board: { scale: 1 }, dup: -1,
    students: [stud('laptop', 'procedure'), stud('phone', 'procedure')] }, o || {});
const by = (r, id) => r.find(c => c.id === id);

test('모두 맞으면 여덟 가지 모두 통과', () => {
    const r = LF.judge(base());
    assert.deepEqual(r.map(c => c.id), ['same', 'lock', 'resp', 'over', 'link', 'scroll', 'look', 'side', 'place']);
    assert.ok(r.every(c => c.ok), JSON.stringify(r.filter(c => !c.ok)));
});

test('① 같은 단계: 전자칠판과 학생 화면 단계가 다르면 걸림 · 수업에 못 들어온 화면도', () => {
    const r = LF.judge(base({ students: [stud('laptop', 'procedure'), stud('phone', 'materials')] }));
    assert.equal(by(r, 'same').ok, false);
    assert.match(by(r, 'same').text, /전자칠판은 ‘4 과정’ 인데 폰은 ‘3 준비물’/);
    assert.match(LF.judge(base({ students: [stud('laptop', '', { ready: false })] })).find(c => c.id === 'same').text, /노트북 화면이 수업에 들어오지 못함/);
    // 행사형 폰이 🔒 기다리는 화면
    assert.match(LF.judge(base({ students: [stud('phone', 'locked')] })).find(c => c.id === 'same').text, /기다리는 화면/);
});

test('① 같은 단계: 넓은 화면에서 이웃 단계를 합친 학생 화면(탭 두 개 켜짐)은 앞 · 뒤 단계 모두 맞음', () => {
    // docs/kit.md '이웃 단계 합치기': 3 준비물 + 4 과정이 한 화면, 고른 탭은 하나 + 옆 탭 .kit-also
    const j = stud('laptop', 'procedure', { steps: ['materials', 'procedure'] });
    assert.equal(by(LF.judge(base({ stage: 'materials', students: [j, stud('phone', 'materials')] })), 'same').ok, true);
    assert.equal(by(LF.judge(base({ stage: 'procedure', students: [j, stud('phone', 'procedure')] })), 'same').ok, true);
    assert.equal(by(LF.judge(base({ stage: 'data', open: STEPS.map(x => x.key), students: [j] })), 'same').ok, false, '다른 단계면 그대로 걸림');
    assert.equal(LF.onStep(stud('phone', 'theory'), 'purpose'), false);
});

test('⑥ 폰 스크롤: 폰 화면이 1.5 화면 길이를 넘으면 참고(걸림은 아님)', () => {
    const r = LF.judge(base({ students: [stud('laptop', 'procedure', { pages: 3 }), stud('phone', 'procedure', { pages: 2.3 })] }));
    assert.equal(by(r, 'scroll').ok, true);
    assert.equal(by(r, 'scroll').soft, true);
    assert.match(by(r, 'scroll').text, /2\.3화면/);
    assert.equal(by(LF.judge(base({ students: [stud('phone', 'procedure', { pages: 1.2 })] })), 'scroll').soft, undefined);
});

test('② 잠긴 단계: 장 글이 아직 안 연 단계를 말하면 걸림 (선생님용 글은 보지 않음)', () => {
    const s = { kind: 'how', title: '💻 이제 노트북으로 재기', body: '<p>5. 데이터 → LED 고르기 → 값 넣기</p>', note: '6. 결과 는 다음 시간' };
    const r = LF.judge(base({ slide: s }));
    assert.equal(by(r, 'lock').ok, false);
    assert.match(by(r, 'lock').text, /5\. 데이터/);
    assert.doesNotMatch(by(r, 'lock').text, /결과/);
    assert.match(by(r, 'lock').fix, /5 데이터’ 단계 첫 장/);
    assert.equal(by(LF.judge(base({ slide: s, open: STEPS.map(x => x.key) })), 'lock').ok, true, '열려 있으면 통과');
    assert.deepEqual(LF.stepMentions('‘데이터’ 단계에서 하기', STEPS).map(x => x.key), ['data']);
    assert.deepEqual(LF.stepMentions('15 데이터', STEPS).map(x => x.key), [], '15 는 5 가 아님');
    // 풀이는 연 뒤에만 봄
    const rv = { kind: 'ask', title: 'q', ask: '무엇일까?', reveal: '<p>6. 결과 표에 들어가기</p>' };
    assert.equal(by(LF.judge(base({ slide: rv })), 'lock').ok, true);
    assert.equal(by(LF.judge(base({ slide: rv, reveal: true })), 'lock').ok, false);
});

test('③ 응답 칸: 응답 장인데 답 칸이 없거나 화면 밖이면 걸림', () => {
    const ok = { shown: true, inView: true };
    assert.equal(by(LF.judge(base({ resp: true, students: [stud('laptop', 'procedure', { resp: ok }), stud('phone', 'procedure', { resp: ok })] })), 'resp').ok, true);
    const miss = LF.judge(base({ resp: true, students: [stud('laptop', 'procedure', { resp: ok }), stud('phone', 'procedure', { resp: null })] }));
    assert.match(by(miss, 'resp').text, /폰 화면에 답 칸이 안 보임/);
    const below = LF.judge(base({ resp: true, students: [stud('laptop', 'procedure', { resp: ok }), stud('phone', 'procedure', { resp: { shown: true, inView: false } })] }));
    assert.match(by(below, 'resp').text, /폰 화면에서 답 칸이 화면 밖/);
    assert.equal(by(LF.judge(base({ resp: true, students: [stud('phone', 'procedure', { respNA: true })] })), 'resp').ok, true, '행사형 폰은 제 화면으로 답함');
});

test('④ 글 넘침: 전자칠판 글자 줄임 · 80자 · 학생 화면 가로 스크롤', () => {
    assert.match(by(LF.judge(base({ board: { scale: 0.72 } })), 'over').text, /72%/);
    const long = { kind: 'how', title: 't', body: '<p>' + '가'.repeat(81) + '</p>' };
    assert.match(by(LF.judge(base({ slide: long })), 'over').text, /81자/);
    assert.equal(LF.textLen({ kind: 'vars', vars: { change: '색', keep: ['전압', '저항'], measure: 'V', predict: '커질까?' } }), 10);
    assert.match(by(LF.judge(base({ students: [stud('laptop', 'procedure'), stud('phone', 'procedure', { hscroll: 30 })] })), 'over').text, /폰 화면이 옆으로 30px/);
    assert.equal(by(LF.judge(base({ board: { scale: 0.85 } })), 'over').ok, true);
});

test('⑤ 앞 장과 이어짐: 연 풀이가 학생 화면에서 가려짐 · 같은 물음 두 번 · 짝 답 없음은 참고', () => {
    const hid = LF.judge(base({ students: [stud('laptop', 'procedure', { answerHidden: ['pk-v0'] })] }));
    assert.match(by(hid, 'link').text, /노트북 화면에서는 ‘pk-v0’ 답이 아직 가려져/);
    assert.deepEqual(LF.dupAsks([{ ask: '가장 큰 오차 원인은?' }, { ask: '짧다' }, { ask: '<b>가장 큰</b> 오차 원인은 ?' }]), [-1, -1, 0]);
    const dup = LF.judge(base({ dup: 2, dupTitle: '🔍 원인' }));
    assert.match(by(dup, 'link').text, /3장 ‘🔍 원인’ 과 같은 물음/);
    const soft = by(LF.judge(base({ slide: { kind: 'ask', title: 'q', key: 'pk-res', ask: '왜?' }, students: [stud('laptop', 'procedure', { hasKey: false })] })), 'link');
    assert.equal(soft.ok, true); assert.equal(soft.soft, true); assert.match(soft.text, /짝인 답/);
});

test('같은 장을 물음 → 풀이로 두 번 보면 한 번이라도 걸린 것을 남김', () => {
    const a = LF.judge(base()), b = LF.judge(base({ board: { scale: 0.5 } }));
    assert.equal(by(LF.merge(a, b), 'over').ok, false);
    assert.equal(by(LF.merge(b, a), 'over').ok, false);
});

// ---------- 화면 맞춤 (2026-12-23 선생님 '여전히 안맞아' — 전자칠판은 응답 물음인데 옆 학생 화면에는 답 칸 없이 다른 글) ----------
const Q = { text: '수업 준비에 AI 를 얼마나 활용해 보셨나?', type: 'pick', choices: ['아직 써 보지 않음', '가끔 물어봄', '자주 씀', '수업 자료를 함께 만듦'] };
const card = (o) => Object.assign({ shown: true, inView: true, q: Q.text, choices: Q.choices.slice() }, o || {});
// 눈에 보이는 것까지 읽은 학생 화면 (band: 맨 위 안내, quiet: 안내 · 답 칸 말고는 글이 없음)
const seen = (dev, step, o) => stud(dev, step, Object.assign({ band: 'look', quiet: true, seen: [], tabs: [], hid: [] }, o || {}));

test('③ 응답 칸: 답 칸이 문서에 있어도 눈에 안 보이면 걸림 · 물음이나 고를 답이 전자칠판과 다르면 걸림', () => {
    const st = (S) => base({ resp: true, on: true, mode: 'phone', q: Q, students: S });
    assert.equal(by(LF.judge(st([seen('laptop', 'procedure', { band: 'phone', resp: card() }), seen('phone', 'procedure', { band: 'phone', resp: card() })])), 'resp').ok, true);
    // 가려져서(visibility) 안 보이는 답 칸: 예전 점검은 '있다'고 봤음
    const hid = by(LF.judge(st([seen('laptop', 'procedure', { resp: card() }), seen('phone', 'procedure', { resp: { shown: false, inView: false, q: null, choices: null } })])), 'resp');
    assert.equal(hid.ok, false); assert.match(hid.text, /폰 화면에 답 칸이 안 보임/);
    // 앞 물음이 그대로 남은 답 칸
    const old = by(LF.judge(st([seen('laptop', 'procedure', { resp: card({ q: '방금 수업에서 가장 인상 깊었던 장치는?' }) })])), 'resp');
    assert.equal(old.ok, false); assert.match(old.text, /노트북 답 칸의 물음\(‘방금 수업에서 가장 인상 깊었던 장치는\?’\)이 전자칠판 물음과 다름/);
    assert.match(old.fix, /사이트가 화면을 맞추지 못한 것/);
    const ch = by(LF.judge(st([seen('phone', 'procedure', { resp: card({ choices: ['아직 써 보지 않음', '가끔 물어봄'] }) })])), 'resp');
    assert.equal(ch.ok, false); assert.match(ch.text, /폰 답 칸의 고를 답이 전자칠판과 다름/);
    // 띄어쓰기 · 문장 부호만 다른 것은 같은 물음
    assert.equal(by(LF.judge(st([seen('phone', 'procedure', { resp: card({ q: '수업 준비에 AI를 얼마나 활용해 보셨나' }) })])), 'resp').ok, true);
    assert.equal(LF.sameText('<b>가</b> 나?', '가나'), true);
});

test('③ 응답 칸: 풀이를 열어 앞 화면을 보는 동안은 답 칸을 찾지 않음 · 응답 장이 아닌데 답 칸이 남아 있으면 걸림', () => {
    const after = LF.judge(base({ resp: true, reveal: true, on: true, mode: 'look', q: Q, students: [seen('laptop', 'procedure'), seen('phone', 'procedure')] }));
    assert.equal(by(after, 'resp').ok, true); assert.match(by(after, 'resp').text, /풀이를 연 뒤/);
    const stale = by(LF.judge(base({ on: true, mode: 'look', students: [seen('laptop', 'procedure'), seen('phone', 'procedure', { resp: card() })] })), 'resp');
    assert.equal(stale.ok, false); assert.match(stale.text, /응답 장이 아닌데 폰 화면에 앞 물음의 답 칸이 남아 있음/);
});

test('① 같은 단계: 전자칠판에 보이는 장이 학생에게 알린 장과 다르면 걸림', () => {
    const r = by(LF.judge(base({ slide: { kind: 'how', title: '🔌 회로 꾸미기', body: '' }, board: { scale: 1, title: '👥 두 사람 역할' } })), 'same');
    assert.equal(r.ok, false);
    assert.match(r.text, /전자칠판에는 ‘👥 두 사람 역할’ 장이 보이는데 학생 화면에는 ‘🔌 회로 꾸미기’ 장으로 알림/);
    assert.equal(by(LF.judge(base({ slide: { kind: 'how', title: '🔌 <b>회로</b> 꾸미기', body: '' }, board: { scale: 1, title: '🔌 회로 꾸미기' } })), 'same').ok, true);
});

test('④ 글 넘침: 응답 장에 답이 모인 뒤에는 전자칠판 글자 크기를 재지 않음 (모인 답 목록은 장에 쓴 글이 아님)', () => {
    const r = by(LF.judge(base({ board: { scale: null, title: 't' } })), 'over');
    assert.equal(r.ok, true); assert.match(r.text, /답이 모인 뒤/);
});

test('⑦ 앞을 볼 때: 👀 장이면 학생 화면 · 옆 학생 화면에 안내 말고 다른 글이 보이면 걸림 (화면을 비우는 사이트에서만)', () => {
    const look = (S, o) => base(Object.assign({ on: true, mode: 'look', lookBlank: true, students: S }, o || {}));
    assert.equal(by(LF.judge(look([seen('laptop', 'procedure'), seen('phone', 'procedure')])), 'look').ok, true);
    const busy = by(LF.judge(look([seen('laptop', 'procedure'), seen('phone', 'procedure', { quiet: false, seen: ['1. 목적 한 문장으로 적어 보기'] })])), 'look');
    assert.equal(busy.ok, false); assert.match(busy.text, /전자칠판을 보는 장인데 폰 화면에 다른 글이 보임 \(‘1\. 목적 한 문장으로 적어 보기’/);
    // 옆 학생 화면만 안 비어도 걸림
    const side = by(LF.judge(look([seen('laptop', 'procedure')], { side: seen('side', 'procedure', { quiet: false, seen: ['실험 순서'] }) })), 'look');
    assert.equal(side.ok, false); assert.match(side.text, /전자칠판을 보는 장인데 옆 학생 화면에 다른 글이 보임/);
    // ✍️ 내 화면에서 하는 장 · 설명 장을 안 띄움 · 화면을 스스로 그리는 행사형 · 비우지 않는 사이트는 보지 않음
    const full = [seen('laptop', 'procedure', { quiet: false, band: 'phone' })];
    assert.equal(by(LF.judge(base({ on: true, mode: 'phone', lookBlank: true, students: full })), 'look').ok, true);
    assert.equal(by(LF.judge(base({ on: false, mode: 'look', lookBlank: true, students: full })), 'look').ok, true);
    assert.equal(by(LF.judge(look([seen('phone', 'do', { quiet: false, own: true, screen: 'wait' })])), 'look').ok, true);
    assert.equal(by(LF.judge(look([seen('laptop', 'procedure', { quiet: false })], { lookBlank: false })), 'look').ok, true);
});

test('⑧ 옆 학생 화면: 전자칠판 옆 학생 화면이 진짜 학생 화면과 다르면 걸림 (올려 주신 장면: 답 칸이 옆 화면에만 없음)', () => {
    const lap = seen('laptop', 'intro', { band: 'phone', quiet: false, resp: card() });
    const st = (side, o) => base(Object.assign({ stage: 'intro', open: ['intro'], steps: [{ key: 'intro', n: 1, name: '시작' }], resp: true, on: true, mode: 'phone', q: Q, students: [lap, seen('phone', 'intro', { band: 'phone', quiet: false, resp: card() })], side: side }, o || {}));
    // 2026-12-23 사진 그대로: 옆 학생 화면은 ✍️ 안내와 그 단계 글만, 답 칸 없음
    const bad = by(LF.judge(st(seen('side', 'intro', { band: 'phone', quiet: false, resp: null }))), 'side');
    assert.equal(bad.ok, false);
    assert.match(bad.text, /전자칠판 옆 학생 화면이 진짜 학생 화면과 다름: 학생 노트북에는 답 칸이 있는데 옆 학생 화면에는 없음/);
    assert.match(bad.fix, /수업 자료를 고쳐서 풀리는 문제가 아님/);
    // 같은 물음의 답 칸이 있으면 통과, 물음이 다르면 걸림
    assert.equal(by(LF.judge(st(seen('side', 'intro', { band: 'phone', quiet: false, resp: card() }))), 'side').ok, true);
    assert.match(by(LF.judge(st(seen('side', 'intro', { band: 'phone', quiet: false, resp: card({ q: '다른 물음' }) }))), 'side').text, /답 칸의 물음이 서로 다름/);
    // 안내 띠 · 비었는지 · 단계 · 작은 탭 · 가려진 답
    const d = LF.sideDiff(seen('side', 'p2', { band: 'look', quiet: true, tabs: ['mine'], hid: ['a'] }), seen('laptop', 'p3', { band: 'phone', quiet: false, tabs: ['sheet'], hid: [] }));
    assert.equal(d.length, 5, d.join(' / '));
    assert.match(d.join(' / '), /옆 학생 화면은 비어 있는데 학생 노트북에는 글이 보임/);
    assert.match(d.join(' / '), /맨 위 안내가 다름 \(옆 학생 화면 👀 앞 화면 · 노트북 ✍️ 내 화면\)/);
    assert.match(d.join(' / '), /단계가 다름/);
    assert.match(d.join(' / '), /고른 작은 탭이 다름/);
    assert.match(d.join(' / '), /가려진 답이 다름/);
    // 옆 학생 화면을 띄우지 않았으면(⬜ 설명만) 보지 않음
    assert.equal(by(LF.judge(st(null)), 'side').ok, true);
    assert.match(by(LF.judge(st(null)), 'side').text, /띄우지 않음/);
});

test('⑧ 옆 학생 화면: 이웃 단계를 합친 노트북 · 화면을 스스로 그리는 행사형(필름통 로켓)', () => {
    // 노트북이 3 준비물 + 4 과정을 한 화면에 — 옆 학생 화면이 그 가운데 하나면 같은 단계
    assert.deepEqual(LF.sideDiff(seen('side', 'materials'), seen('laptop', 'procedure', { steps: ['materials', 'procedure'] })), []);
    const own = (screen) => seen('phone', 'do', { own: true, screen, quiet: false });
    // 장에 도착했을 때 화면 이름이 다르면 걸림, 같은 측정 차시(t1-…)면 같다고 봄, 답을 이미 낸 팀('sent')과 풀이를 연 뒤는 견주지 않음
    assert.match(LF.sideDiff(Object.assign(own('q-force'), { dev: 'side' }), own('wait')).join(''), /서로 다른 화면임 \(q-force · wait\)/);
    assert.deepEqual(LF.sideDiff(Object.assign(own('t1-make'), { dev: 'side' }), own('t1-shoot')), []);
    assert.deepEqual(LF.sideDiff(Object.assign(own('q-force'), { dev: 'side' }), own('sent')), []);
    assert.deepEqual(LF.sideDiff(Object.assign(own('q-force'), { dev: 'side' }), own('wait'), true), []);
});

test('⑨ 말하는 자리: 장의 key 와 짝인 자리가 노트북 · 옆 학생 화면의 첫 화면에 없으면 걸림 (2026-12-24 실제 화면 점검)', () => {
    const at = (a, more) => by(LF.judge(base(Object.assign({ on: true, mode: 'phone', students: [stud('laptop', 'procedure', { at: a }), stud('phone', 'procedure', { at: { shown: false, inView: false } })] }, more))), 'place');
    assert.equal(at({ shown: true, inView: true }).ok, true, '폰은 답만 하므로 보지 않음');
    assert.match(at({ shown: true, inView: false }).text, /노트북에서 화면 아래에 있어/);
    assert.match(at({ shown: false, inView: false }).text, /잠긴 단계이거나 다른 작은 탭/);
    assert.equal(at(null).ok, true, '자리를 정하지 않은 장');
    assert.equal(at({ shown: false, inView: false }, { mode: 'look' }).ok, true, '앞을 보는 장은 화면을 비움');
});

test('② 잠긴 단계: 칸 번호(5-1)로 말해도 그 단계 · ⑧ 옆 학생 화면: 진짜 화면의 QR 이 옆 화면에 없으면 걸림', () => {
    const s = { kind: 'how', title: '① 조건 넣고 센서 연결', body: '<ol><li><b>5-1</b> 액체·질량(g) 넣기</li></ol>' };
    assert.equal(by(LF.judge(base({ slide: s })), 'lock').ok, false);
    assert.deepEqual(LF.stepMentions('2026-5-12 · 15-1', STEPS).map(x => x.key), [], '날짜 · 다른 수는 아님');
    const L = q => stud('laptop', 'procedure', { qr: q }), S = q => stud('side', 'procedure', { qr: q });
    assert.match(by(LF.judge(base({ students: [L(true)], side: S(false) })), 'side').text, /QR 이 있는데 옆 학생 화면에는 없음/);
    assert.equal(by(LF.judge(base({ students: [L(true)], side: S(true) })), 'side').ok, true);
});

// ⑩ 체험 수업 (2026-12-24 선생님 '교사용 전자칠판 화면은 안가져온거같아'): 전자칠판과 학생 화면에 '눈에 보이는 수업'이 같은지
test('체험 수업: 전자칠판에 교사 화면이 없거나 학생 화면만 먼저 열리면 걸림, 함께 열리면 통과', () => {
    const LF = require('../js/lesson-flow.js');
    const visits = { rocket: { name: '로켓', team: true }, planck: { name: '플랑크', team: false } };
    const run = (key, board, lap, ph, side) => LF.judge({ slide: { title: '장', key }, stage: 'p1', open: ['p1'], steps: [], dup: -1, visits, board: Object.assign({ scale: 1, title: '장' }, board), side: side || null,
        students: [{ dev: 'laptop', ready: true, step: 'p1', visit: lap }, { dev: 'phone', ready: true, step: 'p1', visit: ph }] }).find(r => r.id === 'visit');
    const pk = { exp: 'planck', step: 'purpose', blank: false }, pc = { exp: 'planck', step: 'conclusion', blank: false };
    assert.equal(run('tr-go-planck', { visitBtn: true }, null, null).ok, true, '열기 전: 모두 연수 화면');
    assert.equal(run('tr-go-planck', { visitBtn: true }, pk, pk).ok, false, '학생 화면만 먼저 열림 (2026-12-24 의 문제)');
    assert.match(run('tr-go-planck', {}, null, null).text, /여는 단추가 없음/);
    assert.equal(run('tr-go-planck', { visit: { exp: 'planck' } }, pk, pk).ok, true, '함께 열림');
    assert.equal(run('tr-go-planck', { visit: { exp: 'planck' } }, null, pk).ok, false, '노트북이 안 따라옴');
    assert.equal(run('tr-go-rocket', { visit: { exp: 'rocket' } }, null, { exp: 'rocket', step: '' }).ok, true, '팀 수업은 폰만');
    assert.equal(run('tr-go-planck-conclusion', { visitBtn: true }, pc, pc, { dev: 'side', ready: true, visit: pc }).ok, true);
    assert.equal(run('tr-go-planck-conclusion', { visitBtn: true }, pc, pc, { dev: 'side', ready: true, visit: null }).ok, false, '옆 학생 화면이 다름');
    assert.equal(run('tr-go-planck-conclusion', { visitBtn: true }, pc, Object.assign({}, pc, { blank: true })).ok, false, '할 일이 있는데 비어 있음');
    assert.equal(run('my-tr-ai', {}, pc, null).ok, false, '체험이 끝났는데 남아 있음');
    // key 끝의 숫자 = 같은 수업 · 같은 단계를 여는 또 다른 장 (2026-12-28: 3교시에 플랑크 수업을 이어서 여는 장 · 7. 결론을 여는 둘째 장)
    assert.equal(run('tr-go-planck-2', { visit: { exp: 'planck' } }, pk, pk).ok, true, '이어서 여는 장도 함께 열림');
    assert.equal(run('tr-go-planck-2', { visitBtn: true }, pk, pk).ok, false, '이어서 여는 장: 학생 화면만 먼저 열림');
    assert.equal(run('tr-go-planck-conclusion-2', { visitBtn: true }, pc, pc).ok, true, '둘째 장도 그 단계');
    assert.equal(run('tr-go-planck-conclusion-2', { visitBtn: true }, pk, pc).ok, false, '둘째 장: 노트북이 그 단계에 없음');
    assert.equal(LF.judge({ slide: { title: '장' }, stage: 'p1', open: ['p1'], steps: [], dup: -1, board: {}, students: [] }).some(r => r.id === 'visit'), false, '함께 만든 수업이 없는 실험은 이 규칙이 없음');
});
