// 고등학교 발포 비타민 로켓 — 계산·변인 통제 점검·가설 판정·평가 기준 (js/vitamin-rocket-math.js)
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../js/vitamin-rocket-math.js');

function mk(list) { return list.map((x, i) => ({ no: i + 1, cond: x[0], tWait: x[1], tFlight: x[2], at: i + 1 })); }
const PLAN = { change: 'water', val1: '5 mL', val2: '15 mL', predict: 'faster' };

test('높이 h = g t²/8, 값 이름', () => {
    assert.equal(M.height(1.4), 2.4);
    assert.ok(isNaN(M.height(0)));
    assert.equal(M.valLabel('tablet', 0.25), '¼ 알');
    assert.equal(M.valLabel('piece', 'quarter'), '4조각');
    assert.equal(M.parsePlanVal('tablet', '½ 알'), 0.5);
    assert.equal(M.parsePlanVal('tablet', '1/4'), 0.25);
    assert.equal(M.parsePlanVal('water', '15 mL'), 15);
    assert.equal(M.parsePlanVal('piece', '4조각'), 'quarter');
    assert.equal(M.parsePlanVal('piece', '통째로'), 'whole');
});

test('변인 통제: 바꿀 것 말고 바뀐 회차는 견주기에서 빼고 이름을 알려 줌 (온도 ±3 °C 는 같은 조건)', () => {
    const runs = mk([[{ water: 5 }, 16, 1.4], [{ water: 5, temp: 22 }, 17, 1.4], [{ water: 15 }, 12, 1.4], [{ water: 15, temp: 35 }, 7, 1.4]]);
    const c = M.control(runs, 'water');
    assert.equal(c.mixed.length, 1);
    assert.deepEqual(c.mixed[0].names, ['물의 온도']);
    assert.equal(c.levels.length, 2);
    assert.deepEqual(c.levels.map(l => l.runs.length), [2, 1]);
    // 바꿀 것을 안 정했으면 두 가지 넘게 바뀐 회차만 ⚠, 하나만 바뀌었으면 그것을 짐작
    const c2 = M.control(mk([[{ water: 5 }, 16, 1], [{ water: 15 }, 12, 1]]), '');
    assert.equal(c2.mixed.length, 0); assert.equal(c2.guess, 'water');
    assert.equal(M.control(mk([[{ water: 5 }, 16, 1], [{ water: 15, tablet: 0.5 }, 12, 1]]), '').mixed.length, 1);
});

test('가설 판정: 차이 > 오차면 방향으로 지지·기각, 아니면 판단 보류, 반복 없으면 보류', () => {
    const clear = mk([[{ water: 5 }, 16.8, 1.4], [{ water: 5 }, 17.5, 1.4], [{ water: 5 }, 16.2, 1.4], [{ water: 15 }, 12.1, 1.4], [{ water: 15 }, 12.9, 1.4], [{ water: 15 }, 11.8, 1.4]]);
    let v = M.verdict(clear, PLAN);
    assert.equal(v.state, 'clear'); assert.equal(v.verdict, 'support'); assert.equal(v.metric, 'wait');
    assert.equal(M.resultDir(v), 'faster');
    assert.equal(M.verdict(clear, Object.assign({}, PLAN, { predict: 'slower' })).verdict, 'reject');
    assert.equal(M.verdict(clear, Object.assign({}, PLAN, { predict: 'same' }), 'wait').verdict, 'reject');
    assert.equal(M.verdict(clear, Object.assign({}, PLAN, { predict: 'same' })).metric, 'h', '물의 양은 높이를 먼저 견줌(첫 물음과 같게)');
    // ①·② 를 거꾸로 적어도 계획 값에 맞춰 견줌
    v = M.verdict(clear, Object.assign({}, PLAN, { val1: '15 mL', val2: '5 mL', predict: 'slower' }));
    assert.equal(v.a.label, '15 mL'); assert.equal(v.verdict, 'support');
    // 오차보다 작은 차이
    const fuzzy = mk([[{ water: 5 }, 15, 1], [{ water: 5 }, 16, 1], [{ water: 5 }, 14, 1], [{ water: 15 }, 14.8, 1], [{ water: 15 }, 15.6, 1], [{ water: 15 }, 14.2, 1]]);
    v = M.verdict(fuzzy, PLAN);
    assert.equal(v.state, 'unclear'); assert.equal(v.verdict, 'hold'); assert.equal(M.resultDir(v), 'same');
    assert.equal(M.verdict(fuzzy, Object.assign({}, PLAN, { predict: 'same' }), 'wait').verdict, 'support');
    // 한 번씩만
    v = M.verdict(mk([[{ water: 5 }, 16, 1], [{ water: 15 }, 10, 1]]), PLAN);
    assert.equal(v.state, 'norep'); assert.equal(v.verdict, 'hold');
    // 두 번씩만: 차이가 커도 방향만 말하고 보류, 점검은 보류라고 쓴 글을 낮추지 않음 (2027-01-02)
    const two = mk([[{ water: 5 }, 16.8, 1.4], [{ water: 5 }, 17.5, 1.4], [{ water: 15 }, 12.1, 1.4], [{ water: 15 }, 12.9, 1.4]]);
    v = M.verdict(two, PLAN);
    assert.equal(v.verdict, 'hold'); assert.equal(v.lean, 'support'); assert.match(v.why, /3번 이상/); assert.equal(M.resultDir(v), 'faster');
    assert.equal(M.autoCheck(two, PLAN, { verdict: '판단 보류. 차이 4.65 초, 오차 0.8 초지만 두 번씩만 잼' }).verify.level, '상');
    assert.equal(M.autoCheck(two, PLAN, { verdict: '가설을 지지함. 차이 4.65 초 > 오차 0.8 초' }).verify.level, '중');
    // 조건 하나
    assert.equal(M.verdict(mk([[{ water: 5 }, 16, 1]]), PLAN).state, 'onelevel');
    // 높이 (점토)
    const mass = mk([[{ mass: 0 }, 15, 1.5], [{ mass: 0 }, 15, 1.45], [{ mass: 0 }, 15, 1.52], [{ mass: 10 }, 15, 1.0], [{ mass: 10 }, 15, 1.05], [{ mass: 10 }, 15, 0.98]]);
    v = M.verdict(mass, { change: 'mass', val1: '0 g', val2: '10 g', predict: 'lower' });
    assert.equal(v.metric, 'h'); assert.equal(v.verdict, 'support'); assert.equal(M.resultDir(v), 'lower');
});

test('평가 기준: 가설 검증·변인 통제 중심 5가지(합 100%), 자료로 매기는 기준 셋', () => {
    assert.equal(M.RUBRIC.criteria.reduce((a, c) => a + c.weight, 0), 100);
    assert.deepEqual(M.RUBRIC.criteria.filter(c => c.auto).map(c => c.key), ['ctrl', 'data', 'verify']);
    M.RUBRIC.criteria.forEach(c => M.RUBRIC.levels.forEach(l => assert.ok(c.desc[l], c.key + l)));
    const good = mk([[{ water: 5 }, 16.8, 1.4], [{ water: 5 }, 17.5, 1.4], [{ water: 5 }, 16.2, 1.4], [{ water: 15 }, 12.1, 1.4], [{ water: 15 }, 12.9, 1.4], [{ water: 15 }, 11.8, 1.4]]);
    let a = M.autoCheck(good, PLAN, { verdict: '[판정] 지지\n차이 4.6 s 가 오차(범위) 1.3 s 보다 큼' });
    assert.deepEqual([a.ctrl.level, a.data.level, a.verify.level], ['상', '상', '상']);
    a = M.autoCheck(good, PLAN, { verdict: '[판정] 지지\n빨라졌다' });
    assert.equal(a.verify.level, '중');
    a = M.autoCheck(good, PLAN, { verdict: '[판정] 기각' });
    assert.equal(a.verify.level, '하');
    a = M.autoCheck(good.concat(mk([[{ water: 15, temp: 40 }, 6, 1.4]])), PLAN, {});
    assert.equal(a.ctrl.level, '중'); assert.equal(a.verify.level, '하');
    a = M.autoCheck(good.slice(0, 4), PLAN, {});
    assert.equal(a.data.level, '하');
    assert.equal(M.autoCheck(good, {}, {}).ctrl.level, '하');
    assert.equal(M.studentVerdict('결론: 가설은 기각되었다'), 'reject');
});

test('조 공유: 요약에 조 점검 먼저, NaN 없음, 받은 회차 합치기', () => {
    const runs = mk([[{ water: 5 }, 16, null], [{ water: 15, temp: 40 }, 8, 1.4]]);
    const items = M.buildItems(runs, PLAN);
    assert.deepEqual(Object.keys(items[0].summary).slice(0, 4), ['조건 수', '함께 바뀜', '최소 반복', '자료 판정']);
    assert.equal(items[0].summary['함께 바뀜'], 1);
    assert.equal(items[0].summary['높이(m)'], null);
    Object.values(items[0].summary).forEach(v => assert.ok(v === null || typeof v === 'string' || isFinite(v)));
    assert.ok(Object.keys(items[0].summary).length <= 20);
    const r = M.applyIncoming({}, items.map(x => Object.assign({ device: 'AB12' }, x)));
    assert.equal(r.changed, true); assert.equal(Object.keys(r.ext).length, 2);
    assert.equal(M.applyIncoming(r.ext, items.map(x => Object.assign({ device: 'AB12' }, x))).changed, false);
    // 누가 쟀는지: 기기 번호(nab3k9z 같은 글자)를 그대로 보이지 않고 읽기 쉬운 이름으로
    const who = (extra) => Object.values(M.applyIncoming({}, [Object.assign({}, items[0], extra)]).ext)[0].from;
    assert.equal(who({ device: 'nab3k9z', from: '노트북 3K9Z' }), '노트북 3K9Z');
    assert.equal(who({ device: 'pab3k9z', from: '📱 폰 3K9Z' }), '폰 3K9Z');
    assert.equal(who({ device: 'nab3k9z' }), '기기 3K9Z');
    assert.equal(who({}), '조원');
});

test('가설과 다른 값으로 판정하지 않음: 가설은 높이, 예상은 발사 시간이면 보류', () => {
    assert.equal(M.metricOfText('물이 많을수록 더 높이 올라갈 것이다'), 'h');
    assert.equal(M.metricOfText('물이 많으면 더 빨리 발사될 것이다'), 'wait');
    assert.equal(M.metricOfText('더 빨리 발사되고 더 높이 올라간다'), ''); assert.equal(M.metricOfText(''), '');
    const runs = mk([[{ water: 5 }, 16.8, 1.4], [{ water: 5 }, 17.2, 1.4], [{ water: 5 }, 17, 1.4], [{ water: 15 }, 12.1, 1.5], [{ water: 15 }, 12.5, 1.5], [{ water: 15 }, 12.3, 1.5]]);
    assert.equal(M.verdict(runs, PLAN).verdict, 'support');
    const v = M.verdict(runs, Object.assign({ hypMetric: 'h' }, PLAN));
    assert.equal(v.verdict, 'hold'); assert.equal(v.state, 'othermetric'); assert.match(v.why, /최고 높이.*예상/);
    assert.equal(M.verdict(runs, Object.assign({ hypMetric: 'wait' }, PLAN)).verdict, 'support');
});

test('연습용 값은 측정값과 섞이지 않음: 따로 묶고, 판정 · 자동 점검 · 요약에서 뺌', () => {
    const real = mk([[{ water: 5 }, 16.8, 1.4], [{ water: 5 }, 17.2, 1.4], [{ water: 15 }, 12.1, 1.5], [{ water: 15 }, 12.5, 1.5]]);
    const sim = mk([[{ water: 5 }, 3, 1.4], [{ water: 15 }, 30, 1.5], [{ water: 15, temp: 40 }, 6, 1.4]]).map((r, i) => Object.assign(r, { no: 10 + i, how: 'sim' }));
    const all = real.concat(sim);
    assert.deepEqual(M.verdict(all, PLAN), M.verdict(real, PLAN));
    assert.deepEqual(M.autoCheck(all, PLAN, {}), M.autoCheck(real, PLAN, {}));
    assert.equal(M.verdict(sim, PLAN).state, 'none', '연습용 값만으로는 판정하지 않음');
    assert.equal(M.verdict(sim, PLAN, null, true).state === 'none', false, '연습이라고 밝힌 줄에서만 넣어 봄');
    assert.equal(M.groups(all).length, 5); assert.equal(M.groups(all).filter(g => g.sim).length, 3);
    const s = M.summaryOf(all, PLAN);
    assert.equal(s['최소 반복'], 2); assert.equal(s['함께 바뀜'], 0); assert.match(s['🧪 연습용 값'], /3개/);
    assert.equal('🧪 연습용 값' in M.summaryOf(real, PLAN), false);
    assert.match(M.buildItems(all, PLAN)[4].title, /^🧪 연습용/);
});

test('연습용 값: 물이 많으면·따뜻하면·잘게 나누면 빨리, 점토를 붙이면 덜 높이', () => {
    let k = 0; const rnd = () => ((k = (k * 9301 + 49297) % 233280) / 233280);
    const avg = c => { let s = 0, h = 0; for (let i = 0; i < 20; i++) { const x = M.simulate(c, rnd); s += x.tWait; h += M.height(x.tFlight); } return [s / 20, h / 20]; };
    assert.ok(avg({ water: 15 })[0] < avg({ water: 5 })[0]);
    assert.ok(avg({ temp: 40 })[0] < avg({ temp: 20 })[0]);
    assert.ok(avg({ piece: 'quarter' })[0] < avg({ piece: 'whole' })[0]);
    assert.ok(avg({ mass: 10 })[1] < avg({ mass: 0 })[1]);
});
