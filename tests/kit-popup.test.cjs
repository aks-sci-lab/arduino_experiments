// 공통 부품 팝업 · 알림: 계산만 하는 부분과 파일 약속 (리빌딩 1단계, 2026-12-11) — 화면은 tests/kit-popup-ui.test.cjs
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const REPO = path.join(__dirname, '..');
const Kit = require('../js/kit/popup.js');
const SC = require('../tools/screen-contract.cjs');
const JS = fs.readFileSync(path.join(REPO, 'js/kit/popup.js'), 'utf8'), CSS = fs.readFileSync(path.join(REPO, 'css/kit.css'), 'utf8');

test('고르기 항목: 글만 줘도, 자세히 줘도 같은 모양으로', () => {
    const { normItems } = Kit._calc;
    assert.deepEqual(normItems(['가', 2]), [
        { label: '가', detail: '', value: '가', danger: false, disabled: false },
        { label: '2', detail: '', value: 2, danger: false, disabled: false }]);
    assert.deepEqual(normItems([{ label: '지우기', value: 'del', danger: true, detail: '되돌릴 수 있어요' }, null, '', { label: '안 됨', disabled: true }]), [
        { label: '지우기', detail: '되돌릴 수 있어요', value: 'del', danger: true, disabled: false },
        { label: '안 됨', detail: '', value: '안 됨', danger: false, disabled: true }]);
    assert.deepEqual(normItems([{ label: '영', value: 0 }, { label: '거짓', value: false }]).map(x => x.value), [0, false], '0·false 도 값');
    assert.deepEqual(normItems(null), []);
});

test('알림이 보이는 시간: 보통 3초, 되돌리기가 있으면 6초, 0 은 닫을 때까지', () => {
    const { noticeMs } = Kit._calc;
    assert.equal(noticeMs(), 3000);
    assert.equal(noticeMs({ undo() { } }), 6000);
    assert.equal(noticeMs({ ms: 0, undo() { } }), 0);
    assert.equal(noticeMs({ ms: 1200 }), 1200);
    assert.equal(noticeMs({ ms: -5 }), 3000);
    assert.equal(noticeMs({ ms: NaN }), 3000);
});

test('끌어 내려 닫기: 많이 내리거나 빠르게 휙 내릴 때만', () => {
    const { dragCloses } = Kit._calc;
    assert.equal(dragCloses(0, 100, 300), false);
    assert.equal(dragCloses(-30, 100, 300), false);
    assert.equal(dragCloses(30, 400, 300), false, '조금 천천히 = 그대로');
    assert.equal(dragCloses(110, 900, 300), true, '높이의 35 % 넘게');
    assert.equal(dragCloses(100, 900, 600), false, '큰 팝업은 120px 까지는 그대로');
    assert.equal(dragCloses(125, 900, 600), true);
    assert.equal(dragCloses(45, 900, 100), true, '작은 팝업도 40px 은 넘어야');
    assert.equal(dragCloses(35, 900, 100), false);
    assert.equal(dragCloses(30, 20, 300), true, '빠르게 휙');
    assert.equal(dragCloses(20, 5, 300), false, '너무 짧은 움직임은 누르기로 봄');
});

test('브라우저 없이 불러도 오류 없이 계산만 됨, 화면 함수는 까닭을 말함', () => {
    for (const k of ['popup', 'confirm', 'info', 'pick', 'ask', 'notice', 'closeAll', 'isOpen']) assert.equal(typeof Kit[k], 'function', k);
    assert.equal(Kit.isOpen(), false);
    assert.throws(() => Kit.notice('x'), /화면이 준비된 뒤/);
    assert.throws(() => Kit.confirm('x'), /화면이 준비된 뒤/);
});

test('파일 약속: 글은 글 그대로(HTML 로 읽지 않음) · 기본 알림 창을 부르지 않음 · 스크립트가 쓰는 모양 이름이 모두 css/kit.css 에 있음', () => {
    assert.ok(!/innerHTML|insertAdjacentHTML|outerHTML|document\.write/.test(JS), 'HTML 로 넣는 곳 없음');
    assert.equal(SC.countDialogs(JS, false), 0, 'alert·confirm·prompt 를 부르지 않음');
    const used = new Set(JS.match(/kit-[a-z-]*[a-z]/g) || []);
    used.delete('kit-err');   // 'kit-err-1' 같은 id 앞머리 (모양 이름이 아님)
    assert.ok(used.size >= 15, '모양 이름을 찾음');
    for (const c of used) assert.ok(new RegExp('\\.' + c + '(?![a-z-])').test(CSS), c + ' 가 css/kit.css 에 없음');
    for (const c of ['is-on', 'danger', 'primary', 'warn', 'closing', 'dragging', 'settling', 'can-drag']) assert.ok(CSS.includes('.' + c), c);
});

test('css/kit.css: 색·글꼴은 css/lab-base.css 변수로(없을 때 값도 함께), 움직임 줄이기 설정을 따름', () => {
    assert.match(CSS, /prefers-reduced-motion: reduce/);
    assert.ok(!/font-family:\s*(?!\s|var\()/.test(CSS), '글꼴은 var(--font) 로');
    for (const v of ['--c-card', '--c-text', '--c-line', '--c-primary', '--c-danger', '--c-muted']) assert.ok(CSS.includes('var(' + v + ','), v + ' 변수(없을 때 값 포함)');
    assert.match(CSS, /\.kit-input\s*\{[^}]*font-size:\s*16px/, '입력칸 글자는 16px (아이폰 확대 막기)');
    assert.match(CSS, /\.kit-item\s*\{[^}]*min-height:\s*52px/);
    assert.match(CSS, /\.kit-btn\s*\{[^}]*min-height:\s*48px/);
});
