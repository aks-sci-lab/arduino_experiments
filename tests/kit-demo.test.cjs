// 부품 모아 보기 페이지 계산 시험 (리빌딩 1단계 ⑤, 2026-12-15) — projects/kit-demo.html · js/kit-demo.js 가 페이지 규칙을 지키는지 파일만 읽어 봄
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const REPO = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(REPO, f), 'utf8');
const { pageDialogs } = require('../tools/screen-contract.cjs');
const html = read('projects/kit-demo.html'), js = read('js/kit-demo.js'), css = read('css/kit-demo.css');

test('부품 모아 보기: viewport 바로 다음에 lab-base.css · lab-ui.js, 그다음 부품 파일을 순서대로', () => {
    const head = html.slice(0, html.indexOf('</head>'));
    const at = s => { const i = head.indexOf(s); assert.ok(i >= 0, s + ' 가 head 에 있음'); return i; };
    const v = at('<meta name="viewport"'), base = at('../css/lab-base.css'), ui = at('<script src="../js/lab-ui.js"></script>');
    assert.ok(v < base && base < ui, 'viewport → lab-base.css → lab-ui.js');
    assert.equal(head.slice(v, base).split('\n').length, 2, 'viewport 바로 다음 줄이 lab-base.css');
    assert.ok(ui < at('../css/kit.css') && at('../css/kit.css') < at('../css/kit-demo.css'), '부품 모양(kit.css) 다음에 페이지 모양');
    const scripts = Array.from(html.matchAll(/<script src="([^"]+)"/g)).map(m => m[1]);
    assert.deepEqual(scripts, ['../js/lab-ui.js', '../js/kit/popup.js', '../js/kit/drag.js', '../js/kit/runs.js', '../js/kit-demo.js']);
    scripts.concat(['../css/kit.css', '../css/kit-demo.css', '../css/lab-base.css']).forEach(s => assert.ok(fs.existsSync(path.join(REPO, 'projects', s)), s + ' 파일이 있음'));
});

test('부품 모아 보기: 검색에 걸리지 않고(noindex) 다른 페이지에서 걸지 않음 — 주소를 아는 사람만', () => {
    assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
    const pages = ['index.html'].concat(fs.readdirSync(path.join(REPO, 'projects')).filter(f => /\.html$/.test(f) && f !== 'kit-demo.html').map(f => 'projects/' + f));
    pages.forEach(p => assert.ok(!read(p).includes('kit-demo'), p + ' 에 부품 모아 보기 링크가 없음'));
});

test('부품 모아 보기: 기본 알림 창 0 · 저장도 인터넷도 쓰지 않음 · 바깥 파일을 부르지 않음', () => {
    assert.equal(pageDialogs('projects/kit-demo.html').total, 0);
    assert.doesNotMatch(js, /localStorage|sessionStorage|indexedDB|fetch\(|XMLHttpRequest|firebase|LabStore|ClassShare|innerHTML/);
    assert.doesNotMatch(html, /https?:\/\//, '바깥 주소 없음');
    assert.doesNotMatch(html, /\son[a-z]+="/, 'HTML 안에 동작을 적지 않음');
});

test('부품 모아 보기: 탭 셋(팝업 · 알림 / 끌어 놓기 / 회차 목록) · 색은 lab-base.css 변수만', () => {
    assert.deepEqual(Array.from(html.matchAll(/data-subtab="([^"]+)"/g)).map(m => m[1]), ['팝업 · 알림', '끌어 놓기', '회차 목록']);
    // 색을 직접 적은 곳은 부품(kit.css)과 같은 단추 테두리 색 하나와 흰 글자뿐
    const raw = (css.replace(/\/\*[\s\S]*?\*\//g, '').match(/#[0-9a-fA-F]{3,8}\b/g) || []).filter(c => c !== '#cfd6de' && c !== '#fff');
    assert.deepEqual(raw, []);
    // 변인 이름은 교과서 용어를 괄호로
    assert.match(js, /바꿀 것', '\(조작 변인\)/);
    assert.match(js, /같게 둘 것', '\(통제 변인\)/);
    assert.match(js, /\(종속 변인\)/);
});
