// 공통 부품 실험 틀 · 블록: 계산만 하는 부분과 파일 약속 (리빌딩 2단계 ③ ④, 2026-12-16) — 화면은 tests/kit-frame-ui.test.cjs
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const REPO = path.join(__dirname, '..');
const Kit = require('../js/kit/frame.js');
const SC = require('../tools/screen-contract.cjs');
const JS = fs.readFileSync(path.join(REPO, 'js/kit/frame.js'), 'utf8'), CSS = fs.readFileSync(path.join(REPO, 'css/kit.css'), 'utf8');
const C = Kit._frameCalc;
const SEVEN = ['purpose', 'theory', 'materials', 'procedure', 'data', 'result', 'conclusion'];
// 시험용 블록 종류 표 (기본 표를 건드리지 않게 따로)
const T = {
    text: { kind: 'optional', side: 'main' }, tool: { kind: 'must', side: 'main' },
    chart: { kind: 'extra', side: 'side' }, runs: { kind: 'must', side: 'wide' }
};
const B = (key, type, step, more) => Object.assign({ key, type, step }, more || {});

test('일곱 단계와 그 순서는 고정', () => {
    assert.deepEqual(C.STEP_KEYS, SEVEN);
    assert.deepEqual(C.STEPS.map(s => s.no + ' ' + s.name), ['1 목적', '2 이론', '3 준비물', '4 과정', '5 데이터', '6 결과', '7 결론']);
    // 수업 연결(js/class-cloud.js)이 여는 단계 키와 같아야 단계 열기가 그대로 움직임
    const CC = require('../js/class-cloud.js');
    assert.deepEqual(CC.gateSteps('vrocket', 'report'), SEVEN, '수업이 하나씩 여는 단계 키와 같음');
});

test('이전 · 다음 단추의 글은 예전 페이지와 같은 말', () => {
    assert.deepEqual(C.nextLabels(0), { prev: null, next: { go: 'theory', label: '다음: 2. 이론 →' } });
    assert.deepEqual(C.nextLabels(4), { prev: { go: 'procedure', label: '← 이전: 4. 과정' }, next: { go: 'result', label: '다음: 6. 결과 →' } });
    assert.deepEqual(C.nextLabels(6), { prev: { go: 'result', label: '← 이전: 6. 결과' }, next: null });
});

test('약속 점검: 단계 일곱 개 · 이름표 모양 · 겹친 이름표 · 모르는 종류 · 단계 밖의 것', () => {
    const ok = { steps: SEVEN, blocks: [B('look', 'text', 'purpose'), B('timer', 'tool', 'data')], stray: [] };
    assert.deepEqual(C.check(ok, T), []);
    assert.match(C.check({ steps: SEVEN.slice(0, 6), blocks: [] }, T)[0], /일곱 개가 이 순서로/);
    assert.match(C.check({ steps: ['theory', 'purpose'].concat(SEVEN.slice(2)), blocks: [] }, T)[0], /이 순서로/, '순서가 바뀌어도 알림');
    const bad = C.check({ steps: SEVEN, blocks: [B('', 'text', 'purpose'), B('Look', 'text', 'purpose'), B('a', 'text', 'purpose'), B('a', 'text', 'data'), B('b', 'what', 'data')], stray: ['단계 밖: <p>'] }, T);
    assert.equal(bad.length, 5);
    assert.match(bad[0], /이름표\(data-key\)가 없거나/);
    assert.match(bad[1], /"Look"/, '대문자는 이름표로 못 씀');
    assert.match(bad[2], /겹쳐요: "a" \(purpose · data\)/);
    assert.match(bad[3], /모르는 블록 종류예요: "what"/);
    assert.equal(bad[4], '단계 밖: <p>');
    assert.ok(C.KEY_RE.test('concept-1') && !C.KEY_RE.test('1a') && !C.KEY_RE.test('a_b') && !C.KEY_RE.test('a'.repeat(41)));
});

test('자리 정하기: 적힌 순서 그대로, 오른쪽 칸 블록이 없으면 한 줄로', () => {
    const r = C.arrange([B('look', 'text', 'purpose'), B('ask', 'text', 'purpose'), B('how', 'text', 'procedure')], null, T);
    assert.deepEqual(r.problems, []);
    assert.deepEqual(r.steps.purpose, { split: false, top: ['look', 'ask'], main: [], side: [], bottom: [], off: [] });
    assert.deepEqual(r.steps.procedure.top, ['how']);
    assert.deepEqual(r.steps.data, { split: false, top: [], main: [], side: [], bottom: [], off: [] }, '블록이 없는 단계도 자리는 있음');
    assert.deepEqual(r.order.purpose, ['look', 'ask']);
    assert.deepEqual(r.hide, []);
});

test('자리 정하기: 두 칸 — 왼쪽 측정 도구, 오른쪽 그래프, 길게 놓는 블록은 위나 아래', () => {
    const blocks = [B('plan', 'text', 'data', { side: 'wide' }), B('timer', 'tool', 'data'), B('graph', 'chart', 'data'), B('runs', 'runs', 'data'), B('memo', 'text', 'data')];
    const r = C.arrange(blocks, null, T);
    assert.deepEqual(r.steps.data, { split: true, top: ['plan'], main: ['timer', 'memo'], side: ['graph'], bottom: ['runs'], off: [] });
    // 블록 하나만 data-side 로 자리를 바꿀 수 있음 (종류의 자리보다 먼저)
    const r2 = C.arrange([B('timer', 'tool', 'data', { side: 'side' }), B('graph', 'chart', 'data', { side: 'main' })], null, T);
    assert.deepEqual([r2.steps.data.main, r2.steps.data.side], [['graph'], ['timer']]);
    assert.equal(C.sideOf(B('x', 'chart', 'data', { side: 'nowhere' }), T), 'side', '모르는 자리 값은 종류의 자리로');
    assert.equal(C.sideOf(B('x', 'nothing', 'data'), T), 'main');
});

test('순서 바꾸기: 목록에 적힌 것 먼저, 안 적힌 것은 원래 순서로 뒤에 — 다른 단계로는 못 옮김', () => {
    const blocks = [B('look', 'text', 'purpose'), B('ask', 'text', 'purpose'), B('goal', 'text', 'purpose'), B('timer', 'tool', 'data'), B('runs', 'runs', 'data')];
    const r = C.arrange(blocks, { order: { purpose: ['goal', 'look', 'goal', 'timer', 'ghost'], data: ['runs'] } }, T);
    assert.deepEqual(r.order.purpose, ['goal', 'look', 'ask']);
    assert.deepEqual(r.order.data, ['runs', 'timer']);
    assert.deepEqual(r.steps.data.top, ['runs', 'timer'], '오른쪽 칸 블록이 없으면 순서대로 한 줄');
    assert.equal(r.problems.length, 2);
    assert.match(r.problems[0], /\[purpose\] 다른 단계\(data\)의 블록은 옮길 수 없어요: "timer"/);
    assert.match(r.problems[1], /\[purpose\] 순서에 적힌 블록이 없어요: "ghost"/);
    // 순서를 바꿔도 이름표는 그대로라 저장 모양이 달라지지 않음
    assert.deepEqual(Object.keys(r.order).sort(), SEVEN.slice().sort());
});

test('숨기기: 꼭 있는 블록(종류가 must 이거나 data-must)은 숨기지 않고 알림', () => {
    const blocks = [B('look', 'text', 'purpose'), B('safety', 'text', 'materials', { must: true }), B('timer', 'tool', 'data'), B('graph', 'chart', 'data'), B('runs', 'runs', 'data')];
    const r = C.arrange(blocks, { hide: ['look', 'look', 'safety', 'timer', 'graph', 'ghost'] }, T);
    assert.deepEqual(r.hide, ['look', 'graph']);
    assert.deepEqual(r.steps.purpose, { split: false, top: [], main: [], side: [], bottom: [], off: ['look'] });
    assert.deepEqual(r.steps.materials.top, ['safety']);
    assert.deepEqual(r.steps.data, { split: false, top: ['timer', 'runs'], main: [], side: [], bottom: [], off: ['graph'] }, '오른쪽 칸 블록을 숨기면 한 줄로 돌아감');
    assert.deepEqual(r.problems, ['꼭 있는 블록은 숨길 수 없어요: "safety"', '꼭 있는 블록은 숨길 수 없어요: "timer"', '숨길 블록이 없어요: "ghost"']);
    assert.equal(C.kindOf(B('x', 'text', 'data', { must: true }), T), 'must');
    assert.equal(C.kindOf(B('x', 'chart', 'data'), T), 'extra');
    assert.equal(C.kindOf(B('x', 'nothing', 'data'), T), 'optional');
});

test('단계를 설계도에서 읽는 곳(블록 실험 엔진): 넘긴 단계 목록으로 점검 · 자리 정하기 · 단추 글', () => {
    // 목록이 없으면 일곱 단계. 키가 약속과 다르거나 겹친 단계는 빼고, 번호 · 이름이 없으면 채움
    assert.equal(C.stepList(), C.STEPS);
    assert.equal(C.stepList([]), C.STEPS);
    assert.equal(C.stepList([{ key: 'Bad Key' }]), C.STEPS, '하나도 안 남으면 일곱 단계');
    const S = C.stepList([{ key: 'purpose', no: '1', name: '목적' }, { key: 'data', name: '측정' }, { key: 'data', name: '겹침' }, { key: '한글' }, { key: 'wrap', no: '끝' }]);
    assert.deepEqual(S, [{ key: 'purpose', no: '1', name: '목적' }, { key: 'data', no: 2, name: '측정' }, { key: 'wrap', no: '끝', name: 'wrap' }]);
    assert.deepEqual(C.nextLabels(1, S), { prev: { go: 'purpose', label: '← 이전: 1. 목적' }, next: { go: 'wrap', label: '다음: 끝. wrap →' } });
    assert.deepEqual(C.nextLabels(0, [S[0]]), { prev: null, next: null }, '단계가 하나면 단추 없음');
    assert.deepEqual(C.check({ steps: ['purpose', 'data', 'wrap'], blocks: [B('a', 'text', 'data')] }, T, S), []);
    assert.match(C.check({ steps: ['purpose', 'data'], blocks: [] }, T, S)[0], /purpose · data · wrap 3개가 이 순서로/);
    const r = C.arrange([B('tool', 'tool', 'data'), B('graph', 'chart', 'data'), B('note', 'text', 'wrap'), B('lost', 'text', 'theory')], null, T, S);
    assert.deepEqual(Object.keys(r.steps), ['purpose', 'data', 'wrap'], '넘긴 단계만');
    assert.deepEqual([r.steps.data.split, r.steps.data.main, r.steps.data.side, r.steps.wrap.top], [true, ['tool'], ['graph'], ['note']]);
});

test('이웃 단계 합치기(data-join): 짝 · 칸 묶음 · 한 칸에 묶음이 하나면 그 칸을 혼자 씀', () => {
    const blocks = [
        { key: 'purpose', step: 'purpose' }, { key: 'problem', step: 'purpose' }, { key: 'theory', step: 'theory' },
        { key: 'things', step: 'materials' }, { key: 'vars', step: 'procedure' }, { key: 'order', step: 'procedure', joinSide: 'left' },
        { key: 'table', step: 'data' },
    ];
    const r = C.joinPlan(null, ['theory', 'procedure'], blocks);
    assert.deepEqual(r.problems, []);
    assert.deepEqual(r.pairs, [{ a: 'purpose', b: 'theory' }, { a: 'materials', b: 'procedure' }], '적힌 단계가 앞 단계와 짝');
    // 앞 단계는 왼쪽(1) · 뒤 단계는 오른쪽(2)
    assert.deepEqual(r.parts.purpose, [{ col: 1, keys: ['purpose', 'problem'], span: true }]);
    assert.deepEqual(r.parts.theory, [{ col: 2, keys: ['theory'], span: true }]);
    // 블록에 data-join-side="left": 뒤 단계의 블록 하나가 왼쪽 칸으로. 묶음 순서는 적힌 순서(좁은 화면에서 변인 카드 → 순서 그대로)
    assert.deepEqual(r.parts.materials, [{ col: 1, keys: ['things'], span: false }], '왼쪽 칸에 묶음이 둘이라 혼자 쓰지 않음');
    assert.deepEqual(r.parts.procedure, [{ col: 2, keys: ['vars'], span: true }, { col: 1, keys: ['order'], span: false }]);
    assert.equal(r.parts.data, undefined, '합치지 않는 단계는 묶지 않음');
    assert.deepEqual(C.joinPlan(null, [], blocks.filter(b => !b.joinSide)), { pairs: [], parts: {}, problems: [] }, '적지 않으면 아무것도 합치지 않음');
});

test('이웃 단계 합치기: 한 화면에는 두 단계까지 · 첫 단계 · 잘못 적은 칸은 알림', () => {
    const r = C.joinPlan(null, ['purpose', 'theory', 'materials', 'result'], [
        { key: 'a', step: 'data', joinSide: 'up' }, { key: 'b', step: 'conclusion', joinSide: 'left' }, { key: 'c', step: 'result', joinSide: 'left' },
    ]);
    assert.deepEqual(r.pairs, [{ a: 'purpose', b: 'theory' }, { a: 'data', b: 'result' }]);
    assert.equal(r.problems.length, 4);
    assert.match(r.problems[0], /\[purpose\] 첫 단계는 합칠 앞 단계가 없어요/);
    assert.match(r.problems[1], /\[materials\] 앞 단계\(theory\)가 이미 다른 단계와 합쳐져 있어요/);
    assert.match(r.problems[2], /data-join-side 는 left 나 right 예요: "a"/);
    assert.match(r.problems[3], /\[conclusion\] 합치지 않는 단계의 블록에 data-join-side 가 있어요: "b"/);
    // 단계를 설계도에서 읽는 곳도 같은 규칙
    const own = [{ key: 'ready', no: 1, name: '준비' }, { key: 'measure', no: 2, name: '측정' }, { key: 'wrap', no: 3, name: '정리' }];
    assert.deepEqual(C.joinPlan(own, ['measure'], []).pairs, [{ a: 'ready', b: 'measure' }]);
});

test('블록 종류 더하기: 이름 모양 · 기본값 · 기본 둘(글 · 그림 칸, 측정 도구)', () => {
    assert.deepEqual([Kit.block('text').kind, Kit.block('text').side], ['optional', 'main']);
    assert.deepEqual([Kit.block('tool').kind, Kit.block('tool').side], ['must', 'main'], '측정 도구는 꼭 있는 블록');
    assert.equal(Kit.block('no-such-block'), null);
    const t = Kit.block('unit-test-block', { kind: 'nope', side: 'up', label: '시험' });
    assert.deepEqual([t.kind, t.side, t.label, t.render], ['optional', 'main', '시험', null], '모르는 값은 기본값으로');
    assert.throws(() => Kit.block('Bad Name', {}), /영문 소문자/);
});

test('파일 약속: HTML 로 넣지 않음 · 기본 알림 창 없음 · 쓰는 모양이 css/kit.css 에 있음', () => {
    assert.ok(!/innerHTML|insertAdjacentHTML|outerHTML|document\.write/.test(JS), 'HTML 로 넣는 곳 없음');
    assert.equal(SC.countDialogs(JS, false), 0, 'alert·confirm·prompt 를 부르지 않음');
    // kit-head-seat 은 자리 표시만 하는 이름(모양은 kit-head-slot 이 정함)
    const used = Array.from(new Set((JS.match(/kit-[a-z-]+/g) || []))).filter(c => c !== 'kit-head-seat');
    for (const c of used) assert.ok(new RegExp('\\.' + c + '(?![a-z-])').test(CSS), c + ' 가 css/kit.css 에 없음');
    assert.match(CSS, /\.kit-lab > \.step-panel > \.step-next button\s*\{[^}]*min-height:\s*48px/, '이전 · 다음 단추 48px');
    assert.match(CSS, /\.kit-lab > nav\.kit-steps button\s*\{[^}]*min-height:\s*44px/, '단계 탭 44px');
    assert.match(CSS, /a\.kit-back\s*\{[^}]*min-width:\s*44px;\s*min-height:\s*44px/, '메인으로 단추 44px');
    // 틀이 만드는 것은 단계 부품(js/lab-ui.js) · 수업 연결(js/class-share.js)이 찾는 모양 그대로
    for (const word of ["'steps kit-steps'", "'step-panel'", "'step-next'", "'lab-split'", "'lab-main'", "'lab-side'", "'data-step'", "'data-go'", "'lab-head kit-head'"]) assert.ok(JS.includes(word), word + ' 를 만듦');
});
