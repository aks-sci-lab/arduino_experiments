// 화면 말투 지키기 (2026-12-25 사용자 '말투는 개조식으로 전부 변경'):
// 화면 글(HTML·JS 문자열, 주석은 뺌)은 개조식(~함 · ~음 · ~기 · 명사). 해요체 · 합니다체 · 하세요가 남아 있으면 실패.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');

// 존댓말 문장 끝: '…요' '…니다' '…시오' 뒤가 낱말이 아님
const POLITE = /[가-힣]*(?:[아어여해돼봐줘워와춰켜져려쳐겨셔펴내네지예에게대재세까나가데러혀라써커떠꺼둬눠꿔쏴놔]요|[습합됩입옵갑봅줍읍킵립깁집십칩답릅찍둡늡큽슴쓉웁]니다|십시오)(?![가-힣])/g;
// 말끝이 아닌 낱말
const WORD = /^(필요|중요|주요|수요|개요|요|동요|가요|소요|고요|강요)$/;

function strip(src, html) {
    let s = src.replace(/(^|\n)[ \t]*\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')).replace(/\/\*[^\n]*?\*\//g, m => m.replace(/./g, ' '));
    if (html) s = s.replace(/<!--[\s\S]*?-->/g, m => m.replace(/[^\n]/g, ' '));
    return s.split('\n').map(l => {
        if (/^\s*\/\//.test(l)) return '';
        const i = l.search(/(^|[^:'"\\])\/\/ /);
        return i >= 0 ? l.slice(0, i + 1) : l;
    }).join('\n');
}
function walk(dir, re, out) {
    fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).forEach(d => {
        const p = dir + '/' + d.name;
        if (d.isDirectory()) walk(p, re, out); else if (re.test(d.name)) out.push(p);
    });
    return out;
}
function polite(line) { return (line.match(POLITE) || []).filter(w => !WORD.test(w)); }

test('말투 검사: 존댓말은 잡고 개조식 · 낱말은 지나감', () => {
    ['다시 재요', '저장했습니다', '눌러 보세요', '선생님이 정해요', '누르십시오', '없어요'].forEach(t => assert.ok(polite(t).length, t));
    ['다시 재기', '저장함', '눌러 보기', '더 필요', '개요 · 주요 값', '어느 쪽일까?'].forEach(t => assert.deepEqual(polite(t), [], t));
});

test('화면 글이 모두 개조식 (docs/ui-rules.md 말투)', () => {
    const hits = [];
    ['index.html', ...walk('projects', /\.html$/, []), ...walk('js', /\.js$/, [])].forEach(f => {
        strip(fs.readFileSync(path.join(ROOT, f), 'utf8'), /\.html$/.test(f)).split('\n').forEach((line, i) => {
            if (/쓰지 않음|개조식/.test(line)) return;   // 그 말투를 쓰지 말라고 가리키는 AI 규칙
            polite(line).forEach(w => hits.push(f + ':' + (i + 1) + ' ' + w));
        });
    });
    assert.deepEqual(hits, [], '존댓말이 남은 화면 글:\n' + hits.join('\n'));
});
