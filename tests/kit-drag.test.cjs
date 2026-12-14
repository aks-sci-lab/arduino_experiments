// 공통 부품 끌어 놓기: 계산만 하는 부분과 파일 약속 (리빌딩 1단계 ②, 2026-12-15) — 화면은 tests/kit-drag-ui.test.cjs
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const REPO = path.join(__dirname, '..');
const Drag = require('../js/kit/drag.js');
const SC = require('../tools/screen-contract.cjs');
const JS = fs.readFileSync(path.join(REPO, 'js/kit/drag.js'), 'utf8'), CSS = fs.readFileSync(path.join(REPO, 'css/kit.css'), 'utf8');
const box = (left, top, w, h) => ({ left, top, right: left + w, bottom: top + h });

test('놓인 모양 알아보기: 위아래로 쌓인 목록은 y, 옆으로 나란한 카드(줄 바꿈 포함)는 x', () => {
    const { axisOf } = Drag._dragCalc;
    assert.equal(axisOf([box(0, 0, 300, 52), box(0, 58, 300, 52), box(0, 116, 300, 52)]), 'y');
    assert.equal(axisOf([box(0, 0, 80, 44), box(88, 0, 80, 44), box(176, 0, 80, 44)]), 'x');
    assert.equal(axisOf([box(0, 0, 80, 44), box(88, 0, 80, 44), box(0, 52, 80, 44)]), 'x', '줄이 바뀌어도 x');
    assert.equal(axisOf([box(0, 0, 80, 44)]), 'y', '하나뿐이면 y');
    assert.equal(axisOf([]), 'y');
    assert.equal(axisOf(null), 'y');
});

test('놓일 자리: 목록은 가운데 높이로, 카드는 읽는 차례(윗줄 먼저, 같은 줄은 왼쪽 먼저)로', () => {
    const { insertAt } = Drag._dragCalc;
    const rows = [box(0, 0, 300, 50), box(0, 60, 300, 50), box(0, 120, 300, 50)];
    assert.equal(insertAt(rows, 10, -20, 'y'), 0, '맨 위보다 위');
    assert.equal(insertAt(rows, 10, 20, 'y'), 0, '첫 줄 위쪽 절반');
    assert.equal(insertAt(rows, 10, 30, 'y'), 1, '첫 줄 아래쪽 절반');
    assert.equal(insertAt(rows, 10, 100, 'y'), 2);
    assert.equal(insertAt(rows, 10, 400, 'y'), 3, '맨 아래보다 아래');
    const chips = [box(0, 0, 80, 44), box(90, 0, 80, 44), box(0, 54, 80, 44)];   // 두 줄: [0][1] / [2]
    assert.equal(insertAt(chips, 10, 20, 'x'), 0);
    assert.equal(insertAt(chips, 60, 20, 'x'), 1, '첫 카드 가운데를 지남');
    assert.equal(insertAt(chips, 250, 20, 'x'), 2, '윗줄 끝');
    assert.equal(insertAt(chips, 10, 70, 'x'), 2, '아랫줄 맨 앞');
    assert.equal(insertAt(chips, 60, 70, 'x'), 3, '아랫줄 첫 카드 뒤');
    assert.equal(insertAt(chips, 10, 300, 'x'), 3, '모두보다 아래');
    assert.equal(insertAt([], 10, 10, 'x'), 0, '빈 칸');
    assert.equal(insertAt(null, 10, 10, 'y'), 0);
});

test('가장자리로 끌면 화면을 밀어 줌: 가까울수록 빠르게, 가운데서는 가만히', () => {
    const { edgeSpeed } = Drag._dragCalc;
    assert.equal(edgeSpeed(400, 0, 800), 0, '가운데');
    assert.equal(edgeSpeed(56, 0, 800), 0, '띠 바로 밖');
    assert.ok(edgeSpeed(40, 0, 800) < 0, '위쪽 띠 = 위로');
    assert.ok(edgeSpeed(780, 0, 800) > 0, '아래쪽 띠 = 아래로');
    assert.ok(Math.abs(edgeSpeed(5, 0, 800)) > Math.abs(edgeSpeed(50, 0, 800)), '깊이 들어갈수록 빠름');
    assert.equal(edgeSpeed(-200, 0, 800), -16, '화면 밖까지 나가도 가장 빠른 값까지만');
    assert.equal(edgeSpeed(2000, 0, 800), 16);
    assert.equal(edgeSpeed(55, 0, 800), -1, '띠에 막 들어서면 1');
    assert.equal(edgeSpeed(30, 0, 100), 0, '보이는 범위가 띠 두 개보다 좁으면 밀지 않음');
    assert.equal(edgeSpeed(105, 100, 500, 40, 12), -11, '띠 · 빠르기를 따로 줄 수 있음');
});

test('끌기를 시작하는 때: 손잡이 · 마우스 · 펜은 바로, 손가락으로 카드를 통째로 끌 때만 길게 누르기', () => {
    const { holdFor } = Drag._dragCalc;
    assert.equal(holdFor('mouse', false), 0);
    assert.equal(holdFor('pen', false), 0);
    assert.equal(holdFor('touch', true), 0, '손잡이가 있으면 바로');
    assert.equal(holdFor('touch', false), 300);
    assert.equal(holdFor('touch', false, 500), 500);
    assert.equal(holdFor('touch', false, 0), 0, '0 을 주면 바로');
    assert.equal(holdFor('touch', false, -5), 300);
    assert.equal(holdFor('touch', false, 'x'), 300);
    assert.equal(holdFor('touch', false, NaN), 300);
});

test('몇 번째: 범위를 벗어나면 맨 앞 · 맨 뒤로', () => {
    const { clampIndex } = Drag._dragCalc;
    assert.equal(clampIndex(2, 5), 2);
    assert.equal(clampIndex(-1, 5), 0);
    assert.equal(clampIndex(9, 5), 5);
    assert.equal(clampIndex(1.6, 5), 2);
    assert.equal(clampIndex('3', 5), 3);
    assert.equal(clampIndex(NaN, 5), 5, '숫자가 아니면 맨 뒤');
    assert.equal(clampIndex(undefined, 5), 5);
});

test('브라우저 없이 불러도 오류 없이 계산만 됨, 화면 함수는 까닭을 말함', () => {
    assert.equal(typeof Drag.drag, 'function');
    assert.throws(() => Drag.drag({}, { item: '.x' }), /화면이 준비된 뒤/);
});

test('팝업 부품과 함께 불러도 서로의 것을 지우지 않음 (LabKit 하나에 모임)', () => {
    const POP = fs.readFileSync(path.join(REPO, 'js/kit/popup.js'), 'utf8');
    for (const order of [[POP, JS], [JS, POP]]) {
        const win = {};
        for (const src of order) new Function('window', 'module', src)(win, undefined);
        for (const k of ['popup', 'confirm', 'pick', 'notice', 'drag']) assert.equal(typeof win.LabKit[k], 'function', k);
        assert.equal(typeof win.LabKit._calc.normItems, 'function', '팝업의 계산 함수가 그대로');
        assert.equal(typeof win.LabKit._dragCalc.insertAt, 'function');
    }
});

test('파일 약속: 글은 글 그대로(HTML 로 읽지 않음) · 기본 알림 창을 부르지 않음 · 스크립트가 쓰는 모양 이름이 모두 css/kit.css 에 있음', () => {
    assert.ok(!/innerHTML|insertAdjacentHTML|outerHTML|document\.write/.test(JS), 'HTML 로 넣는 곳 없음');
    assert.equal(SC.countDialogs(JS, false), 0, 'alert·confirm·prompt 를 부르지 않음');
    const used = new Set(JS.match(/kit-[a-z-]*[a-z]/g) || []);
    assert.ok(used.size >= 9, '모양 이름을 찾음: ' + [...used].join(' '));
    for (const c of used) assert.ok(new RegExp('\\.' + c + '(?![a-z-])').test(CSS), c + ' 가 css/kit.css 에 없음');
    assert.match(CSS, /\.kit-grip\s*\{[^}]*touch-action:\s*none/, '손잡이는 손가락으로 잡아도 화면이 밀리지 않음');
    assert.match(CSS, /\.kit-grip\s*\{[^}]*(min-)?width:\s*44px/, '손잡이 44px 이상');
});
