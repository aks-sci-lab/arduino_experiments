// 🔍 수업 흐름 점검 규칙 (js/lesson-flow.js judge): 같은 단계 · 잠긴 단계 · 응답 칸 · 글 넘침 · 앞 장과 이어짐 — AI 없이 규칙만
const test = require('node:test');
const assert = require('node:assert/strict');
const LF = require('../js/lesson-flow.js');

const STEPS = ['purpose', 'theory', 'materials', 'procedure', 'data', 'result', 'conclusion'].map((k, i) => ({ key: k, n: i + 1, name: ['목적', '이론', '준비물', '과정', '데이터', '결과', '결론·분석'][i] }));
const stud = (dev, step, o) => Object.assign({ dev, ready: true, step, hscroll: 0, resp: null, answerHidden: [], hasKey: null }, o || {});
const base = (o) => Object.assign({ slide: { kind: 'how', title: 't', body: '<p>짧은 글</p>' }, stage: 'procedure', open: ['purpose', 'theory', 'materials', 'procedure'], steps: STEPS, resp: false, reveal: false, openKeys: [], board: { scale: 1 }, dup: -1,
    students: [stud('laptop', 'procedure'), stud('phone', 'procedure')] }, o || {});
const by = (r, id) => r.find(c => c.id === id);

test('모두 맞으면 여섯 가지 모두 통과', () => {
    const r = LF.judge(base());
    assert.deepEqual(r.map(c => c.id), ['same', 'lock', 'resp', 'over', 'link', 'scroll']);
    assert.ok(r.every(c => c.ok), JSON.stringify(r.filter(c => !c.ok)));
});

test('① 같은 단계: 전자칠판과 학생 화면 단계가 다르면 걸림 · 수업에 못 들어온 화면도', () => {
    const r = LF.judge(base({ students: [stud('laptop', 'procedure'), stud('phone', 'materials')] }));
    assert.equal(by(r, 'same').ok, false);
    assert.match(by(r, 'same').text, /전자칠판은 ‘4 과정’ 인데 폰은 ‘3 준비물’/);
    assert.match(LF.judge(base({ students: [stud('laptop', '', { ready: false })] })).find(c => c.id === 'same').text, /노트북 화면이 수업에 들어오지 못했어요/);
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
    const s = { kind: 'how', title: '💻 이제 노트북으로 재요', body: '<p>5. 데이터 → LED 고르기 → 값 넣기</p>', note: '6. 결과 는 다음 시간' };
    const r = LF.judge(base({ slide: s }));
    assert.equal(by(r, 'lock').ok, false);
    assert.match(by(r, 'lock').text, /5\. 데이터/);
    assert.doesNotMatch(by(r, 'lock').text, /결과/);
    assert.match(by(r, 'lock').fix, /5 데이터’ 단계 첫 장/);
    assert.equal(by(LF.judge(base({ slide: s, open: STEPS.map(x => x.key) })), 'lock').ok, true, '열려 있으면 통과');
    assert.deepEqual(LF.stepMentions('‘데이터’ 단계에서 해요', STEPS).map(x => x.key), ['data']);
    assert.deepEqual(LF.stepMentions('15 데이터', STEPS).map(x => x.key), [], '15 는 5 가 아님');
    // 풀이는 연 뒤에만 봄
    const rv = { kind: 'ask', title: 'q', ask: '무엇일까?', reveal: '<p>6. 결과 표에 들어가요</p>' };
    assert.equal(by(LF.judge(base({ slide: rv })), 'lock').ok, true);
    assert.equal(by(LF.judge(base({ slide: rv, reveal: true })), 'lock').ok, false);
});

test('③ 응답 칸: 응답 장인데 답 칸이 없거나 화면 밖이면 걸림', () => {
    const ok = { shown: true, inView: true };
    assert.equal(by(LF.judge(base({ resp: true, students: [stud('laptop', 'procedure', { resp: ok }), stud('phone', 'procedure', { resp: ok })] })), 'resp').ok, true);
    const miss = LF.judge(base({ resp: true, students: [stud('laptop', 'procedure', { resp: ok }), stud('phone', 'procedure', { resp: null })] }));
    assert.match(by(miss, 'resp').text, /폰 화면에 답 칸이 안 보여요/);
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
