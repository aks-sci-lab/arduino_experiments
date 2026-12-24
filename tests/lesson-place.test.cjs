// 설명 장이 말하는 자리(data-lesson-at) 약속 (2026-12-24 실제 화면 점검 '작은 탭이 달라요 · 말하는 그래프가 화면 아래에 있어요 · 잠긴 단계의 일을 시켜요')
//  페이지의 자리마다 짝인 설명 장이 있고, 그 장은 ✍️ 내 화면에서 하는 장이며, 자리가 있는 단계와 같은 단계에 있음
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const CC = require('../js/class-cloud.js');
const REPO = path.join(__dirname, '..');
const EXPS = fs.readdirSync(path.join(REPO, 'js/lesson-content')).filter(f => f.endsWith('.js')).map(f => f.slice(0, -3)).filter(e => !['rocket', 'training'].includes(e));

for (const exp of EXPS) test(exp + ': 말하는 자리 ↔ 설명 장', () => {
    const { lesson } = require('../js/lesson-content/' + exp + '.js');
    const html = fs.readFileSync(path.join(REPO, CC.expInfo(exp).page.replace(/^(projects\/)?/, 'projects/')), 'utf8');
    const slides = new Map();
    Object.keys(lesson.stages).forEach(st => lesson.stages[st].forEach(s => { if (s.key) slides.set(s.key, { st, mode: s.mode, title: s.title }); }));
    const places = [];
    let step = '';
    for (const m of html.matchAll(/<section[^>]*data-step="([a-z]+)"|<(\/?)[a-z0-9]+[^>]*data-lesson-at="([^"]+)"/g)) {
        if (m[1]) step = m[1];
        else { assert.equal(m[2], '', '닫는 태그에 적힘: ' + m[0]); m[3].split(' ').forEach(k => places.push({ k, step })); }
    }
    assert.ok(places.length >= 3, '자리 ' + places.length + '곳');
    places.forEach(p => {
        const s = slides.get(p.k);
        assert.ok(s, p.k + ' 와 짝인 설명 장이 없음');
        assert.equal(s.mode, 'phone', p.k + ' 장은 ✍️ 내 화면에서 하는 장 (앞을 보는 장은 학생 화면을 비움)');
        assert.equal(p.step, s.st, p.k + ' 자리의 단계 = 장의 단계');
    });
});
