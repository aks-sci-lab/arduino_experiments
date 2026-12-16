// 공통 부품 기본 블록: 계산만 하는 부분과 파일 약속 (리빌딩 2단계 ⑤, 2026-12-16) — 화면은 tests/kit-blocks-ui.test.cjs
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const REPO = path.join(__dirname, '..');
const Frame = require('../js/kit/frame.js');
const Blocks = require('../js/kit/blocks.js');
const C = Blocks._blocksCalc;
const read = f => fs.readFileSync(path.join(REPO, f), 'utf8');
// 기본 블록 아홉 가지: 종류 이름 → [화면에 쓰는 이름, 꼭 있는 · 뺄 수 있는 · 더할 수 있는, 설 자리]
const NINE = {
    look: ['먼저 보기 그림', 'optional', 'main'], ask: ['물음 칸', 'extra', 'main'], vars: ['변인 카드', 'must', 'main'],
    compare: ['예상과 결과 견주기', 'optional', 'wide'], report: ['보고서 항목', 'must', 'wide'], runs: ['회차 목록', 'must', 'wide'],
    graph: ['그래프 칸', 'extra', 'side'], table: ['측정 표', 'must', 'wide'], check: ['우리 조 점검', 'optional', 'main']
};

test('기본 블록 아홉 가지가 실험 틀의 블록 종류 표에 들어감 (이름 · 종류 · 설 자리)', () => {
    Object.keys(NINE).forEach(name => {
        const t = Frame.block(name);
        assert.ok(t, name + ' 이 등록돼 있음');
        assert.deepEqual([t.label, t.kind, t.side], NINE[name], name);
    });
    // 틀의 기본 둘은 그대로
    assert.equal(Frame.block('text').kind, 'optional');
    assert.equal(Frame.block('tool').kind, 'must');
    // 보고서 부품이 채울 자리는 숨긴 블록이어도 잡아 둠 — 안 그러면 보고서 부품이 그 단계 맨 아래에 칸을 만들어 숨긴 것이 다시 보임
    assert.equal(Frame.block('ask').always, true);
    assert.equal(Frame.block('vars').always, true);
    assert.equal(Frame.block('compare').always, false, '견주기는 자리가 없으면 그리지 않으므로 숨기면 그만');
});

test('굵게 표시: ** 로 감싼 곳만 굵게, 나머지는 글자 그대로', () => {
    assert.deepEqual(C.richParts('바꿀 것: **물의 온도** 하나'), [{ text: '바꿀 것: ' }, { text: '물의 온도', bold: true }, { text: ' 하나' }]);
    assert.deepEqual(C.richParts('**앞** 과 **뒤**'), [{ text: '앞', bold: true }, { text: ' 과 ' }, { text: '뒤', bold: true }]);
    assert.deepEqual(C.richParts('짝이 안 맞는 ** 는 그대로'), [{ text: '짝이 안 맞는 ** 는 그대로' }]);
    assert.deepEqual(C.richParts('<b>태그</b>는 글자'), [{ text: '<b>태그</b>는 글자' }], 'HTML 로 읽지 않음');
    assert.deepEqual(C.richParts(''), []);
    assert.deepEqual(C.richParts(null), []);
    assert.deepEqual(C.richParts(12), [{ text: '12' }]);
});

test('측정 표: 칸 값은 get 또는 key, 없는 값은 –, 줄 강조는 정해진 말만', () => {
    const m = C.tableModel({
        columns: [{ label: '조건', key: 'label', head: true }, { label: '평균 (s)', get: r => r.mean, num: true }, null, { label: '횟수', get: (r, i) => i + 1 }],
        rows: [{ label: '20 °C', mean: 17.9, mixed: true }, { label: '40 °C', mean: NaN }, { label: '60 °C' }],
        flag: r => r.mixed ? 'warn' : r.mean == null ? 'nonsense' : '', empty: '아직 없어요', label: '조건별 평균'
    });
    assert.deepEqual(m.head, ['조건', '평균 (s)', '횟수']);
    assert.deepEqual(m.cols.map(c => [c.num, c.head]), [[false, true], [true, false], [false, false]]);
    assert.deepEqual(m.rows.map(r => r.cells), [['20 °C', 17.9, 1], ['40 °C', '–', 2], ['60 °C', '–', 3]]);
    assert.deepEqual(m.rows.map(r => r.flag), ['warn', '', ''], '모르는 강조 말은 버림');
    assert.equal(m.empty, '아직 없어요');
    assert.equal(m.label, '조건별 평균');
    // 0 은 값이다 (– 로 바꾸지 않음)
    assert.deepEqual(C.tableModel({ columns: [{ label: 'n', key: 'n' }], rows: [{ n: 0 }] }).rows[0].cells, [0]);
    // 칸 계산이 실패해도 표는 그려짐
    const broken = C.tableModel({ columns: [{ label: 'x', get: () => { throw new Error('x'); } }], rows: [{}], flag: () => { throw new Error('y'); } });
    assert.deepEqual(broken.rows, [{ flag: '', cells: ['–'] }]);
    // 아무것도 안 줘도
    const none = C.tableModel();
    assert.deepEqual([none.head, none.rows, none.empty], [[], [], '아직 값이 없어요.']);
});

test('우리 조 점검: 상태는 네 가지(ok · warn · bad · info), 두 칸 배열도 받음', () => {
    assert.deepEqual(C.STATES, ['ok', 'warn', 'bad', 'info']);
    assert.deepEqual(C.checkItems([{ state: 'ok', text: '좋아요' }, ['warn', '한 번만 쟀어요', '더 재요'], '그냥 글', null, { state: '??', text: 'x' }]), [
        { state: 'ok', text: '좋아요', note: '' }, { state: 'warn', text: '한 번만 쟀어요', note: '더 재요' },
        { state: 'info', text: '그냥 글', note: '' }, { state: 'info', text: 'x', note: '' }
    ]);
    assert.deepEqual(C.checkItems(), []);
});

test('보고서 항목 자리 이름: data-sec 가 이름표 모양일 때만 쓰고 아니면 기본값', () => {
    assert.equal(C.secOf('hypothesis', 'think'), 'hypothesis');
    assert.equal(C.secOf('', 'think'), 'think');
    assert.equal(C.secOf(null, 'design'), 'design');
    assert.equal(C.secOf('a"] , body [x="', 'design'), 'design', '고르는 말을 깨는 글자는 받지 않음');
});

test('파일 약속: HTML 로 읽는 코드 없음 · 색은 공통 변수 · 문서와 용어 사전에 아홉 가지가 모두 있음', () => {
    const js = read('js/kit/blocks.js'), css = read('css/kit.css'), kit = read('docs/kit.md'), glossary = read('docs/GLOSSARY.md');
    const code = js.split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');
    assert.ok(!/innerHTML|insertAdjacentHTML|outerHTML|document\.write/.test(code), '받은 글을 HTML 로 읽지 않음');
    assert.ok(!/\b(alert|confirm|prompt)\(/.test(code), '브라우저 기본 알림 창을 쓰지 않음');
    // 코드가 붙이는 class 는 css/kit.css 에 규칙이 있음
    const classes = new Set();
    code.replace(/make\('[a-z]+', '([^']+)'/g, (m, c) => { c.split(/\s+/).forEach(x => x && classes.add(x)); return m; });
    assert.ok(classes.size >= 6, '찾은 class: ' + Array.from(classes).join(' '));
    classes.forEach(c => assert.ok(css.indexOf('.' + c) >= 0, 'css/kit.css 에 .' + c + ' 규칙이 있음'));
    Object.keys(NINE).forEach(name => {
        assert.ok(kit.indexOf('`' + name + '`') >= 0, 'docs/kit.md 에 블록 종류 ' + name);
        assert.ok(kit.indexOf(NINE[name][0]) >= 0, 'docs/kit.md 에 ' + NINE[name][0]);
        assert.ok(glossary.indexOf(NINE[name][0]) >= 0, 'docs/GLOSSARY.md 에 ' + NINE[name][0]);
    });
    // 시험용 페이지는 사이트에 걸지 않음 (tests/ 는 배포하지 않음)
    assert.ok(fs.existsSync(path.join(REPO, 'tests/fixtures/frame/blocks.html')));
    assert.ok(JSON.parse(read('firebase.json')).hosting.ignore.some(g => /^tests\b/.test(g)), 'tests/ 는 배포에서 빠짐');
});
