// 설명 장 그림이 자기 칸 안에 다 들어가는지 (Playwright) — js/lesson-content/*.js 의 모든 그림(svg)을 그려서 잼
//  왜 (2026-12-28 전수 조사 다시 보기): 고등 로켓 '이제 ① 조건 재기' 첫 카드가 너비 240 짜리 그림을 160 칸에 넣어 오른쪽이 잘려 있었음.
//  글 · 자리 숫자로는 안 보이고 그려 봐야 보이는 문제라, 그림마다 내용의 테두리(getBBox)를 그림 칸(viewBox)과 견줌.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { LessonContent } = require('../js/lesson-slides.js');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const DIR = path.join(__dirname, '..', 'js', 'lesson-content');
const OVER = 6;   // 그림 단위. 글자 위쪽 여백이 조금 나가는 것(2 안팎)은 잘려 보이지 않음

// 수업 자료 안에서 그림이 든 글을 모두 모음: [{ title, html }]
function figures(def) {
    const out = [], seen = new Set();
    const walk = (o, title) => {
        if (typeof o === 'string') { if (o.includes('<svg')) out.push({ title, html: o }); return; }
        if (!o || typeof o !== 'object' || seen.has(o)) return;
        seen.add(o);
        Object.keys(o).forEach(k => walk(o[k], o.title || title));
    };
    walk(def, '');
    return out;
}

test('설명 장 그림: 잘린 그림 없음 (모든 실험)', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const browser = await chromium.launch();
    try {
        const p = await browser.newPage({ viewport: { width: 1400, height: 900 } });
        await p.setContent('<!doctype html><meta charset="utf-8"><body style="font-family: Inter, \'Noto Sans KR\', sans-serif"><div id="host"></div>');
        let n = 0; const cut = [];
        for (const f of fs.readdirSync(DIR).filter(x => x.endsWith('.js'))) {
            const box = { LessonContent }; box.window = box; box.self = box;
            vm.runInNewContext(fs.readFileSync(path.join(DIR, f), 'utf8'), box, { filename: f });
            const found = await p.evaluate(list => {
                const host = document.getElementById('host'), out = [];
                list.forEach(x => {
                    host.innerHTML = x.html;
                    host.querySelectorAll('svg').forEach(s => {
                        const v = (s.getAttribute('viewBox') || '').split(/[ ,]+/).map(Number);
                        if (s.parentElement.closest('svg') || v.length < 4 || v.some(isNaN)) return;
                        const b = s.getBBox();
                        out.push({ title: x.title, text: s.textContent.trim().replace(/\s+/g, ' ').slice(0, 40), over: [v[0] - b.x, v[1] - b.y, b.x + b.width - v[0] - v[2], b.y + b.height - v[1] - v[3]].map(Math.round) });
                    });
                });
                return out;
            }, figures(LessonContent.get(f.replace(/\.js$/, ''))));
            n += found.length;
            found.forEach(r => { if (Math.max(...r.over) > OVER) cut.push(f + ' · ' + r.title + ' · 왼 위 오른 아래로 나감 ' + r.over + ' · ' + r.text); });
        }
        assert.ok(n > 150, '그림을 제대로 모았는지: ' + n);
        assert.deepEqual(cut, [], '칸 밖으로 나가 잘린 그림 없음');
    } finally { await browser.close(); }
});
