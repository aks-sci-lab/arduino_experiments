// 📝 평가 계획서 모양 (js/assess-plan.js): 기본 틀·정리·총점·붙여넣기 감점·인쇄 글
const test = require('node:test');
const assert = require('node:assert/strict');
const AP = require('../js/assess-plan.js');

test('기본 틀: 7단계·가설연역 항목 + AI 활용, 총점', () => {
    const r = AP.defaultPlan('planck', { expName: 'LED 플랑크' });
    assert.deepEqual(r.items.map(i => i.key), ['theory', 'design', 'analysis', 'conclusion', 'prompt']);
    assert.equal(r.flow, 'report');
    assert.match(r.title, /LED 플랑크/);
    const h = AP.defaultPlan('planck', { flow: 'hd' });
    assert.deepEqual(h.items.map(i => i.key), ['problem', 'hypothesis', 'design', 'analysis', 'verdict', 'prompt']);
    assert.equal(AP.total(r), r.items.reduce((s, i) => s + i.max, 0));
    r.items.forEach(i => { assert.ok(i.levels.length >= 3); i.levels.forEach(l => assert.ok(l.score <= i.max)); });
    assert.equal(r.items.at(-1).points.length, AP.PROMPT_POINTS.length);
});

test('정리: 이상한 값·너무 긴 글·겹친 key·한도', () => {
    const p = AP.normalize({ flow: 'x', weight: 300, title: 'a'.repeat(500), standards: Array(20).fill('s'),
        items: [{ key: 'a', kind: 'bad', max: 99, levels: [{ label: '상', score: 50 }] }, { key: 'a', max: 3 }, null, ...Array(20).fill({ max: 1 })],
        deduct: { per: -3, max: 999 } });
    assert.equal(p.flow, 'report'); assert.equal(p.weight, 100); assert.equal(p.title.length, AP.LIMITS.field);
    assert.equal(p.standards.length, AP.LIMITS.standards);
    assert.ok(p.items.length <= AP.LIMITS.items);
    assert.equal(p.items[0].kind, 'other'); assert.equal(p.items[0].max, AP.LIMITS.max); assert.equal(p.items[0].levels[0].score, AP.LIMITS.max);
    assert.notEqual(p.items[1].key, 'a', '겹친 key 는 새 이름');
    assert.equal(new Set(p.items.map(i => i.key)).size, p.items.length);
    assert.deepEqual(p.deduct, { per: 0, max: 20, big: true });
    assert.deepEqual(AP.normalize(null).items, []);
});

test('붙여넣기 감점: 횟수 × 1회 감점, 최대, 한꺼번에 입력 끄기, 선생님이 빼 주기', () => {
    const d = { per: 1, max: 3, big: true };
    assert.deepEqual(AP.pasteDeduct({ n: 2, big: 1 }, d), { times: 3, points: 3 });
    assert.deepEqual(AP.pasteDeduct({ n: 5, big: 5 }, d), { times: 10, points: 3 });
    assert.deepEqual(AP.pasteDeduct({ n: 2, big: 4 }, { per: 1, max: 3, big: false }), { times: 2, points: 2 });
    assert.deepEqual(AP.pasteDeduct({ n: 2, big: 1 }, d, 2), { times: 1, points: 1 });
    assert.deepEqual(AP.pasteDeduct({ n: 1 }, d, 9), { times: 0, points: 0 });
    assert.deepEqual(AP.pasteDeduct(null, d), { times: 0, points: 0 });
});

test('인쇄 글: 받은 글은 HTML 로 실행하지 않음, 총점·감점 문장', () => {
    const p = AP.defaultPlan('qdot');
    p.title = '<script>alert(1)</script>'; p.standards = ['<img src=x onerror=alert(1)>'];
    p.items[0].levels[0].desc = '<b onclick=x>굵게</b>';
    const h = AP.planHtml(p, '양자점');
    assert.ok(!/<script>alert|<img src=x|<b onclick/.test(h));
    assert.match(h, /&lt;script&gt;/);
    assert.match(h, new RegExp('총 ' + AP.total(p) + '점'));
    assert.match(h, /1회마다 1점, 최대 3점/);
});

test('비타민 로켓: 학생 결론 화면의 평가 기준과 같은 요소·비중', () => {
    const VR = require('../js/vitamin-rocket-math.js');
    AP.registerRubric(VR.RUBRIC);
    for (const flow of ['report', 'hd']) {
        const p = AP.normalize(AP.defaultPlan('vrocket', { flow }));
        const rub = p.items.filter(it => it.kind !== 'prompt');
        assert.deepEqual(rub.map(it => it.name), VR.RUBRIC.criteria.map(c => c.name));
        const sum = rub.reduce((s, it) => s + it.max, 0);
        // 비중(%) 그대로: 각 요소 점수 / 합 = 학생 화면의 %
        VR.RUBRIC.criteria.forEach((c, i) => assert.equal(Math.round(rub[i].max / sum * 100), c.weight));
        rub.forEach((it, i) => assert.equal(it.levels[0].desc, VR.RUBRIC.criteria[i].desc['상']));
        assert.ok(p.items.some(it => it.kind === 'prompt'), '프롬프트 평가는 따로 남음');
    }
    // 다른 실험은 보고서 공통 요소 그대로
    assert.equal(AP.defaultPlan('planck').items[0].key, 'theory');
});

// 2026-12-28 교사 연수 주제 맞춤 검토(제안 중 3): 연수의 두 실험은 새 계획서에 2022 개정 성취기준을 미리 채움 — 선생님이 고칠 수 있고, 다른 실험은 비워 둠
test('기본 틀의 성취기준: 발포 비타민 로켓 · 플랑크만 미리 채움 (번호로 시작 · 한도 안 · 고쳐도 기본값은 그대로)', () => {
    const codes = p => p.standards.map(s => (s.match(/^\[[0-9가-힣]+-[0-9]+(?:-[0-9]+)?\]/) || [''])[0]);
    const v = AP.defaultPlan('vrocket'), k = AP.defaultPlan('planck', { flow: 'hd' });
    assert.deepEqual(codes(v), ['[10과탐1-02-02]', '[12물리01-03]']);
    assert.deepEqual(codes(k), ['[12물리03-04]', '[12물리03-05]']);
    for (const p of [v, k]) {
        p.standards.forEach(s => { assert.ok(s.length <= AP.LIMITS.standard, s); assert.match(s, /할 수 있다\.$/); });
        assert.deepEqual(AP.normalize(p).standards, p.standards, '정리해도 그대로');
        assert.match(AP.planHtml(p, '실험'), /<h2>성취기준<\/h2><ul><li>\[1[02]/);
    }
    v.standards.push('x'); v.standards[0] = 'y';
    assert.deepEqual(codes(AP.defaultPlan('vrocket')), ['[10과탐1-02-02]', '[12물리01-03]'], '고친 것은 그 계획서에만');
    for (const exp of ['qdot', 'thermal', 'malus', '']) assert.deepEqual(AP.defaultPlan(exp).standards, [], exp + ' 는 비워 둠');
});
