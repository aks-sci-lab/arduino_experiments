// 공통 부품 회차 목록 · CSV: 계산만 하는 부분과 파일 약속 (리빌딩 1단계 ③, 2026-12-15) — 화면은 tests/kit-runs-ui.test.cjs
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const REPO = path.join(__dirname, '..');
const Runs = require('../js/kit/runs.js');
const SC = require('../tools/screen-contract.cjs');
const JS = fs.readFileSync(path.join(REPO, 'js/kit/runs.js'), 'utf8'), CSS = fs.readFileSync(path.join(REPO, 'css/kit.css'), 'utf8');
const { cell, make, table, parse, fileName } = Runs.csv;

test('CSV 한 칸: 쉼표 · 따옴표 · 줄바꿈은 감싸고, 수식처럼 보이는 글은 수식으로 읽히지 않게', () => {
    assert.equal(cell('물의 온도'), '물의 온도');
    assert.equal(cell(17.9), '17.9');
    assert.equal(cell(-3.5), '-3.5', '음수는 그대로');
    assert.equal(cell(0), '0');
    assert.equal(cell(null), '');
    assert.equal(cell(undefined), '');
    assert.equal(cell(NaN), '', '숫자가 아닌 값은 빈칸');
    assert.equal(cell(Infinity), '');
    assert.equal(cell('가, 나'), '"가, 나"');
    assert.equal(cell('그는 "네" 했다'), '"그는 ""네"" 했다"');
    assert.equal(cell('첫 줄\n둘째 줄'), '"첫 줄\n둘째 줄"');
    assert.equal(cell('=SUM(A1:A9)'), "'=SUM(A1:A9)");
    assert.equal(cell('+82-10-0000'), "'+82-10-0000");
    assert.equal(cell('@이름'), "'@이름");
    assert.equal(cell('-내림'), "'-내림");
    assert.equal(cell('-5'), '-5', '숫자 글은 그대로');
    assert.equal(cell('+1.5e3'), '+1.5e3');
    assert.equal(cell('=1+1,2'), '"\'=1+1,2"', '수식 막기 + 감싸기 함께');
    assert.equal(cell(true), 'true');
});

test('CSV 만들기: 줄 끝은 \\r\\n, 회차들은 columns 의 get · key 로', () => {
    assert.equal(make([['a', 'b'], [1, '가,나']]), 'a,b\r\n1,"가,나"\r\n');
    assert.equal(make([]), '\r\n');
    const cols = [{ label: 'no', get: (r, i) => i + 1 }, { label: 'temp_C', key: 'temp' }, { label: 't', get: r => r.t }, { label: 'memo' }];
    assert.equal(table(cols, [{ temp: 20, t: 31.2, memo: '첫 회차' }, { temp: 40, t: NaN }]), 'no,temp_C,t,memo\r\n1,20,31.2,첫 회차\r\n2,40,,\r\n');
    assert.equal(table(cols, []), 'no,temp_C,t,memo\r\n', '회차가 없으면 첫 줄만');
});

test('CSV 읽기: BOM · 줄 끝 세 가지 · 따옴표 안의 쉼표와 줄바꿈 · 빈 줄 건너뛰기', () => {
    const t = parse('﻿no,이름 ,t\r\n1,"가, ""나""",31.2\n\n2,"두\n줄",\r3,끝,29.8');
    assert.deepEqual(t.head, ['no', '이름', 't'], '첫 줄 이름의 앞뒤 빈칸은 뗌');
    assert.deepEqual(t.rows, [['1', '가, "나"', '31.2'], ['2', '두\n줄', ''], ['3', '끝', '29.8']]);
    assert.deepEqual(t.items[0], { no: '1', '이름': '가, "나"', t: '31.2' });
    assert.deepEqual(parse(''), { head: [], rows: [], items: [] });
    assert.deepEqual(parse(null), { head: [], rows: [], items: [] });
    assert.deepEqual(parse('a,b\r\n').rows, []);
    assert.deepEqual(parse('a,b\n1').items, [{ a: '1', b: '' }], '칸이 모자라면 빈 글');
    assert.deepEqual(parse('a,b\n1,""').rows, [['1', '']], '따옴표만 있는 빈칸');
    assert.deepEqual(parse('a\n""\n,\n').rows, [['', '']], '칸이 하나뿐인 빈 줄은 건너뜀 (쉼표가 있으면 줄로 봄)');
    assert.deepEqual(parse('a,,b\n1,2,3').items, [{ a: '1', b: '3' }], '이름 없는 칸은 묶음에서 뺌 (rows 에는 있음)');
});

test('내려받은 CSV 를 다시 읽으면 같은 값 (수식 막기 표시도 떼어짐) · 예전 실험 파일도 읽힘', () => {
    const cols = [{ label: '이름', key: 'n' }, { label: '값', key: 'v' }, { label: '메모', key: 'm' }];
    const items = [{ n: '=SUM("a")', v: -3.5, m: '가, 나' }, { n: '@조', v: 2, m: '줄\n바꿈' }, { n: '-5', v: 0, m: '' }];
    const back = parse('﻿' + table(cols, items));
    assert.deepEqual(back.items, [{ '이름': '=SUM("a")', '값': '-3.5', '메모': '가, 나' }, { '이름': '@조', '값': '2', '메모': '줄\n바꿈' }, { '이름': '-5', '값': '0', '메모': '' }]);
    // 발포 비타민 로켓이 지금 내려 주는 모양 (줄 끝 \n, 맨 앞 BOM)
    const old = parse('﻿no,water_mL,tablet,temp_C,piece,clay_g,t_wait_s,t_flight_s,h_m\n1,10,0.5,40,whole,0,17.9,,\n2,10,0.5,40,whole,0,18.6,1.2,1.77\n');
    assert.equal(old.head.length, 9);
    assert.deepEqual(old.items.map(x => [x.temp_C, x.t_wait_s, x.t_flight_s]), [['40', '17.9', ''], ['40', '18.6', '1.2']]);
});

test('파일 이름: 쓸 수 없는 글자를 빼고 .csv 를 한 번만 붙임', () => {
    assert.equal(fileName('발포 비타민 로켓'), '발포 비타민 로켓.csv');
    assert.equal(fileName('runs.CSV'), 'runs.csv');
    assert.equal(fileName('3조: 물/온도?*'), '3조 물 온도.csv');
    assert.equal(fileName(''), 'data.csv');
    assert.equal(fileName(null), 'data.csv');
    assert.equal(fileName('가'.repeat(200)).length, 84);
});

test('조사 고르기: 받침이 있으면 을, 없으면 를 (숫자는 읽는 소리로)', () => {
    const { josa } = Runs._runsCalc;
    assert.equal(josa('3회차', '을', '를'), '를');
    assert.equal(josa('연습', '을', '를'), '을');
    assert.equal(josa('물', '을', '를'), '을');
    assert.equal(josa('회차 3', '을', '를'), '을', '삼');
    assert.equal(josa('회차 2', '을', '를'), '를', '이');
    assert.equal(josa('회차 10', '을', '를'), '을', '십(영 소리로 끝나는 글자)');
    assert.equal(josa('run A', '을', '를'), '을(를)', '알 수 없으면 둘 다');
    assert.equal(josa('', '을', '를'), '을(를)');
});

test('카드 · 자세히 줄: 간단히 줘도 자세히 줘도 같은 모양으로', () => {
    const { cardOf, factsOf } = Runs._runsCalc;
    assert.deepEqual(cardOf('17.90'), { sub: '', value: '17.90', unit: '', flag: '', dot: '' });
    assert.deepEqual(cardOf(17.9), { sub: '', value: '17.9', unit: '', flag: '', dot: '' });
    assert.deepEqual(cardOf({ sub: '40 °C', value: 17.9, unit: 's' }), { sub: '40 °C', value: '17.9', unit: 's', flag: '', dot: '' });
    assert.deepEqual(cardOf({ value: 487, unit: 'nm', dot: 'rgb(80,200,255)' }), { sub: '', value: '487', unit: 'nm', flag: '', dot: 'rgb(80,200,255)' }, '값 앞에 찍을 점의 색');
    assert.deepEqual(cardOf(null), { sub: '', value: '', unit: '', flag: '', dot: '' });
    assert.deepEqual(factsOf([['물의 온도', '40 °C'], { label: '걸린 시간', value: 17.9 }, null, ['', '']]), [{ label: '물의 온도', value: '40 °C' }, { label: '걸린 시간', value: '17.9' }]);
    assert.deepEqual(factsOf(null), []);
});

test('브라우저 없이 불러도 오류 없이 계산만 됨, 화면 함수는 까닭을 말함', () => {
    assert.equal(typeof Runs.runs, 'function');
    assert.throws(() => Runs.runs({}, {}), /화면이 준비된 뒤/);
    assert.throws(() => Runs.csv.save('a', 'b'), /화면이 준비된 뒤/);
    assert.throws(() => Runs.csv.pickFile(), /화면이 준비된 뒤/);
});

test('다른 부품과 함께 불러도 서로의 것을 지우지 않음 (LabKit 하나에 모임)', () => {
    const POP = fs.readFileSync(path.join(REPO, 'js/kit/popup.js'), 'utf8'), DRAG = fs.readFileSync(path.join(REPO, 'js/kit/drag.js'), 'utf8');
    for (const order of [[POP, DRAG, JS], [JS, DRAG, POP]]) {
        const win = {};
        for (const src of order) new Function('window', 'module', src)(win, undefined);
        for (const k of ['popup', 'pick', 'notice', 'drag', 'runs']) assert.equal(typeof win.LabKit[k], 'function', k);
        assert.equal(typeof win.LabKit.csv.parse, 'function');
        assert.equal(typeof win.LabKit._calc.normItems, 'function');
        assert.equal(typeof win.LabKit._dragCalc.insertAt, 'function');
        assert.equal(typeof win.LabKit._runsCalc.josa, 'function');
    }
});

test('파일 약속: 글은 글 그대로(HTML 로 읽지 않음) · 기본 알림 창을 부르지 않음 · 스크립트가 쓰는 모양 이름이 모두 css/kit.css 에 있음', () => {
    assert.ok(!/innerHTML|insertAdjacentHTML|outerHTML|document\.write/.test(JS), 'HTML 로 넣는 곳 없음');
    assert.equal(SC.countDialogs(JS, false), 0, 'alert·confirm·prompt 를 부르지 않음');
    const used = new Set(JS.match(/kit-[a-z-]*[a-z]/g) || []);
    assert.ok(used.size >= 12, '모양 이름을 찾음: ' + [...used].join(' '));
    for (const c of used) assert.ok(new RegExp('\\.' + c + '(?![a-z-])').test(CSS), c + ' 가 css/kit.css 에 없음');
    assert.match(CSS, /\.kit-runs-more\s*\{[^}]*width:\s*44px;\s*height:\s*44px/, '더 보기 단추 44px');
    assert.match(CSS, /\.kit-run\s*\{[^}]*min-height:\s*64px/, '카드는 손가락으로 누르기 좋은 높이');
});
