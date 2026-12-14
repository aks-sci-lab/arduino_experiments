// 폰이 실시간 연결과 따로 수업 문서를 읽는 길 (2026-12-12 선생님 '폰에서 새로고침 안 하면 화면이 안 넘어가'):
// Firestore REST 응답 → watchClassDoc 과 같은 모양 { stage, setup, done, lesson, lessonOpen }
const test = require('node:test');
const assert = require('node:assert/strict');
const LabStore = require('../js/lab-store.js');

test('REST 수업 문서 → 실시간 듣기와 같은 모양', () => {
    const json = { name: 'x', fields: {
        stage: { integerValue: '3' }, done: { booleanValue: false },
        setup: { mapValue: { fields: { goal: { doubleValue: 1.5 } } } },
        lesson: { mapValue: { fields: { on: { booleanValue: true }, stage: { stringValue: 't1' }, i: { integerValue: '4' }, key: { stringValue: 'gas' }, reveal: { booleanValue: false }, mode: { stringValue: 'phone' }, at: { timestampValue: '2026-12-12T01:00:00Z' } } } },
        lessonOpen: { arrayValue: { values: [{ stringValue: 'force' }, { stringValue: 'bubble' }] } },
        owner: { stringValue: 'teacher1' }
    } };
    const d = LabStore.classDocFromRest(json);
    assert.equal(d.stage, 3);
    assert.equal(d.done, false);
    assert.deepEqual(d.setup, { goal: 1.5 });
    assert.deepEqual(d.lesson, { on: true, stage: 't1', i: 4, key: 'gas', reveal: false, mode: 'phone' });
    assert.deepEqual(d.lessonOpen, ['force', 'bubble']);
});

test('빈 칸·없는 칸', () => {
    const d = LabStore.classDocFromRest({ fields: { lessonOpen: { arrayValue: {} } } });
    assert.equal(d.stage, null);
    assert.equal(d.lesson, null);
    assert.deepEqual(d.lessonOpen, []);
    assert.equal(LabStore.classDocFromRest(null).stage, null);
});
