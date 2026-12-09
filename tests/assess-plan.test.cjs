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
