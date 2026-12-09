// 용어 사전 지키기 (2026-12-09 사용자 '사용하는 용어 정의를 먼저 정리하고 정의된 용어만 사용하도록'):
// docs/GLOSSARY.md 의 '3. 쓰지 않는 말' 표를 읽어, 화면 글(HTML·JS 문자열, 주석은 뺌)에 남아 있으면 실패.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DOC = fs.readFileSync(path.join(ROOT, 'docs/GLOSSARY.md'), 'utf8');

function banned() {
    const part = DOC.split(/^## 3\./m)[1] || '';
    return part.split('\n').filter(l => /^\|/.test(l) && !/^\|\s*(쓰지 않는 말|---)/.test(l)).map(l => {
        const c = l.split('|').slice(1, -1).map(s => s.trim());
        return { word: c[0], use: c[1], ok: (c[2] || '').split(/[,，]/).map(s => s.trim()).filter(Boolean) };
    }).filter(x => x.word);
}
// 주석 빼기: /* … */, <!-- … -->, 줄 앞 // 와 코드 뒤 ' // ' (주소 :// 는 남김)
function strip(src, html) {
    // 여러 줄 주석은 줄 앞에서 시작하는 것만, 한 줄 안 /* … */ 은 그 줄 안에서만 (문자열·정규식 속 '/*' 에 속지 않게)
    let s = src.replace(/(^|\n)[ \t]*\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')).replace(/\/\*[^\n]*?\*\//g, m => m.replace(/./g, ' '));
    if (html) s = s.replace(/<!--[\s\S]*?-->/g, m => m.replace(/[^\n]/g, ' '));
    return s.split('\n').map(l => {
        if (/^\s*\/\//.test(l)) return '';
        const i = l.search(/(^|[^:'"\\])\/\/ /);
        return i >= 0 ? l.slice(0, i + 1) : l;
    }).join('\n');
}
function files() {
    const out = ['index.html'];
    const add = (dir, re) => fs.readdirSync(path.join(ROOT, dir)).filter(f => re.test(f)).forEach(f => out.push(dir + '/' + f));
    add('projects', /\.html$/); add('js', /\.js$/); add('js/lesson-content', /\.js$/);
    return out.filter(f => fs.existsSync(path.join(ROOT, f)));
}

test('용어 사전: 표가 있고 말이 여럿', () => {
    const b = banned();
    assert.ok(b.length >= 10, '쓰지 않는 말 표를 읽지 못함');
    assert.ok(b.some(x => x.word === '흔들림'));
});

test('화면 글에 쓰지 않는 말이 없음 (docs/GLOSSARY.md 3.)', () => {
    const b = banned(), hits = [];
    files().forEach(f => {
        const s = strip(fs.readFileSync(path.join(ROOT, f), 'utf8'), /\.html$/.test(f));
        s.split('\n').forEach((line, i) => {
            b.forEach(x => {
                let t = line;
                x.ok.forEach(o => { t = t.split(o).join(''); });
                // 그 말을 쓰지 말라고 가리키는 줄(AI 규칙 '"흔들림"이 아니라 "오차"', 용어 점검 /흔들림/ … '대신')은 괜찮음
                if (/아니라|대신/.test(line) && new RegExp('["\'‘“/]' + x.word + '["\'’”/]').test(line)) return;
                if (t.includes(x.word)) hits.push(f + ':' + (i + 1) + ' "' + x.word + '" → ' + x.use);
            });
        });
    });
    assert.deepStrictEqual(hits, [], '쓰지 않는 말:\n' + hits.join('\n'));
});
