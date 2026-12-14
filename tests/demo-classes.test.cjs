// 🧪 개발자 모드 예시 수업 목록은 수업 실험 목록(js/class-cloud.js EXPS)에서 저절로 만들어진다 (리빌딩 0단계 ③, 2026-12-10)
// 왜: 새 실험을 만드는 대화마다 js/lab-store.js 의 같은 자리에 한 줄씩 더해 번번이 충돌했다 → 새 실험은 줄을 더하지 않아도 예시 수업이 생긴다.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const LabStore = require('../js/lab-store.js');
const ClassCloud = require('../js/class-cloud.js');

// 2026-12-09 까지 손으로 넣은 예시 수업 — 반·인원·조 크기·코드·순서가 바뀌면 안 됨 (교사 화면 주소·안내에 쓰임)
const OLD = [
    { exp: 'planck', ban: 2, n: 24, size: 3, code: '2-0001' },
    { exp: 'qdot', ban: 3, n: 18, size: 3, code: '3-0002' },
    { exp: 'thermal', ban: 1, n: 18, size: 3, code: '1-0003' },
    { exp: 'malus', ban: 2, n: 18, size: 2, code: '2-0005' },
    { exp: 'rocket', ban: 1, n: 6, size: 1, code: '1-0004', team: true },
    { exp: 'eminduction', ban: 2, n: 18, size: 3, code: '2-0016' },
    { exp: 'freefall', ban: 1, n: 18, size: 3, code: '1-0005' },
    { exp: 'idealgas', ban: 2, n: 16, size: 2, code: '2-0006' },
    { exp: 'pendulum', ban: 2, n: 18, size: 3, code: '2-0007' },
    { exp: 'training', ban: 1, n: 24, size: 4, code: '1-0009' },
    { exp: 'vrocket', ban: 3, n: 18, size: 3, code: '3-0008' },
];

test('지금 있는 예시 수업 11개는 그대로 (실험 목록을 못 읽는 곳에서도)', () => {
    assert.deepEqual(LabStore.demo.classes(null), OLD);
    assert.deepEqual(LabStore.demo.classes(ClassCloud).slice(0, OLD.length), OLD);
});

test('단계를 하나씩 여는 실험은 모두 예시 수업이 하나씩, 한 화면 실험은 없음', () => {
    const list = LabStore.demo.classes(ClassCloud), exps = list.map(d => d.exp);
    const gated = Object.keys(ClassCloud.EXPS).filter(k => ClassCloud.gateSteps(k));
    assert.deepEqual(exps.slice().sort(), gated.slice().sort());
    assert.equal(new Set(exps).size, exps.length, '실험마다 하나');
    for (const k of ['env', 'light', 'uv', 'accel', 'nano', 'phoneaccel', 'heartrate']) assert.ok(!exps.includes(k), k + ' 는 한 화면 실험');
});

test('새 실험은 줄을 더하지 않아도 기본값으로 뒤에 붙음 (팀 실험은 6팀)', () => {
    const EXPS = Object.assign({}, ClassCloud.EXPS, {
        newlab: { name: '새 보고서 실험', steps: ClassCloud.EXPS.planck.steps, flows: true },
        fest: { name: '새 행사', steps: { a: '가', b: '나' }, gate: ['a', 'b'], team: true },
        dash: { name: '새 한 화면 실험', steps: { live: '측정 중' } },
    });
    const fake = { EXPS, gateSteps: e => (e === 'newlab' ? ['purpose', 'theory'] : e === 'fest' ? ['a', 'b'] : e === 'dash' ? null : ClassCloud.gateSteps(e)) };
    const list = LabStore.demo.classes(fake), added = list.slice(OLD.length);
    assert.deepEqual(list.slice(0, OLD.length), OLD);
    assert.deepEqual(added, [
        { exp: 'newlab', ban: 1, n: 18, size: 3, code: '1-0101' },
        { exp: 'fest', ban: 2, n: 6, size: 1, code: '2-0102', team: true },
    ]);
});

test('코드는 모두 수업 코드 모양이고 겹치지 않음, 실험 목록에서 빠진 실험은 예시 수업도 빠짐', () => {
    const many = {};
    for (let i = 0; i < 40; i++) many['lab' + i] = { name: 'x', steps: { a: '가' }, gate: ['a'] };
    const fake = { EXPS: Object.assign({ planck: ClassCloud.EXPS.planck }, many), gateSteps: () => ['a'] };
    const list = LabStore.demo.classes(fake), codes = list.map(d => d.code);
    assert.equal(list.length, 41);
    assert.deepEqual(list[0], OLD[0]);
    assert.ok(!list.some(d => d.exp === 'qdot'), '목록에 없는 실험은 빠짐');
    for (const c of codes) assert.match(c, /^[1-3]-\d{4}$/);
    assert.equal(new Set(codes).size, codes.length);
    assert.equal(new Set(list.map(d => d.exp)).size, list.length);
});

test('예시 수업을 실제로 심으면 수업·수업 코드·자리가 생김', async () => {
    // 브라우저 밖(실험 목록 없음)에서도 개발자 모드 저장소가 예시 수업을 돌려줌
    const r = await LabStore.demo.handle({ action: 'myClasses' }, LabStore.demo.user);
    assert.equal(r.ok, true);
    const exps = (r.classes || []).map(c => c.exp).sort();
    assert.deepEqual(exps, OLD.map(d => d.exp).sort());
    const pk = r.classes.find(c => c.exp === 'planck');
    assert.equal(pk.classCode, '2-0001'); assert.equal(pk.nStudents, 24); assert.equal(pk.groups.length, 8);
});
