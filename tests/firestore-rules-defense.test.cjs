// Firestore 규칙 — 🎓 AI 디펜스 labClasses/{수업}/defense/{조 코드~uid}: 질문은 수업 주인 교사만, 답은 그 학생 기기만(답할 차례에만), 남은 못 읽음
// 실행: FIRESTORE_EMULATOR_HOST 가 있고 @firebase/rules-unit-testing·firebase 를 찾을 수 있을 때만 (없으면 건너뜀)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const LabStore = require('../js/lab-store.js');

let RUT = null, firebase = null;
try { RUT = require('@firebase/rules-unit-testing'); firebase = require('firebase/compat/app'); require('firebase/compat/firestore'); } catch (e) { RUT = null; }
const HOST = process.env.FIRESTORE_EMULATOR_HOST;
const skip = (!HOST && 'FIRESTORE_EMULATOR_HOST 없음') || (!RUT && '@firebase/rules-unit-testing 없음');

test('규칙: AI 디펜스 defense (에뮬레이터)', { skip, timeout: 120000 }, async () => {
    const [host, port] = HOST.split(':');
    const PID = 'demo-defense-' + Date.now();
    const env = await RUT.initializeTestEnvironment({ projectId: PID, firestore: { host, port: Number(port), rules: fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8') } });
    const ctxs = {};
    const ctx = (uid, provider) => { if (!ctxs[uid]) { const c = env.authenticatedContext(uid, { firebase: { sign_in_provider: provider } }); let f = null; ctxs[uid] = { firestore: () => f || (f = c.firestore()) }; } return ctxs[uid]; };
    const FB = firebase.default || firebase;
    const as = (uid, provider, auth) => { const fsx = ctx(uid, provider).firestore(); const core = LabStore.core(LabStore.firestoreDb({ firestore: () => fsx, raw: FB })); return b => core.handle(b, auth); };
    const T1 = as('t1', 'google.com', { uid: 't1', google: true }), T2 = as('t2', 'google.com', { uid: 't2', google: true });
    const S1 = as('s1', 'anonymous', { uid: 's1' }), S2 = as('s2', 'anonymous', { uid: 's2' });
    const f = uid => ctx(uid, uid[0] === 't' ? 'google.com' : 'anonymous').firestore();
    const ts = () => FB.firestore.FieldValue.serverTimestamp();
    const later = () => new Date(Date.now() + 86400000);
    try {
        const count = async coll => { const r = await fetch('http://' + HOST + '/v1/projects/' + PID + '/databases/(default)/documents/' + coll, { headers: { Authorization: 'Bearer owner' } }); const j = await r.json(); return (j.documents || []).length; };
        const c = await T1({ action: 'createClass', ban: 2, nStudents: 4, groupSize: 2, exp: 'malus' });
        assert.equal(c.ok, true, c.error);
        const sp = c.space, g1 = c.groups[0].code, base = 'labClasses/' + sp, id = g1 + '~s1', path1 = base + '/defense/' + id;
        // 제출 전에는 못 시작
        assert.equal((await S1({ action: 'reportSave', space: sp, group: g1, num: 1, sections: { conclusion: '오차는 1.2 %' } })).ok, true);
        assert.equal((await S1({ action: 'defenseStart', space: sp, group: g1 })).ok, false, '제출 전 시작 못 함');
        assert.equal((await S1({ action: 'reportSave', space: sp, group: g1, num: 1, sections: { conclusion: '오차는 1.2 %' }, submit: true })).ok, true);
        const st = await S1({ action: 'defenseStart', space: sp, group: g1 });
        assert.equal(st.ok, true, st.error); assert.equal(st.defense.status, 'wait');
        assert.equal((await S1({ action: 'defenseStart', space: sp, group: g1 })).ok, true, '두 번 눌러도 그대로');
        assert.equal((await S1({ action: 'defenseAnswer', space: sp, group: g1, answer: '먼저 답' })).ok, false, '질문 전에는 답 못 함');
        // 교사: 잡기 → 질문
        assert.equal((await T1({ action: 'defenseClaim', space: sp, id })).ok, true);
        assert.equal((await T1({ action: 'defenseClaim', space: sp, id })).ok, false, '두 화면이 같이 잡지 못함');
        assert.equal((await T1({ action: 'defenseNext', space: sp, id, q: '오차 1.2 % 는 어떻게 구했나요?' })).ok, true);
        assert.equal((await T2({ action: 'defenseNext', space: sp, id, q: '남의 질문' })).ok, false, '다른 선생님 못 씀');
        assert.equal((await T2({ action: 'defenseList', space: sp })).ok, false);
        // 실시간 듣기는 처음에 이 기기 캐시를 먼저 줄 수 있어 잠깐 기다림
        const until = async (fn, ok) => { let r; for (let i = 0; i < 40; i++) { r = await fn(); if (ok(r)) return r; await new Promise(z => setTimeout(z, 100)); } return r; };
        const mine = await until(() => S1({ action: 'defenseMine', space: sp, group: g1 }), r => r.defense && r.defense.status === 'ask');
        assert.equal(mine.defense.status, 'ask'); assert.equal(mine.defense.qs[0], '오차 1.2 % 는 어떻게 구했나요?'); assert.equal(mine.defense.uid, undefined);
        assert.equal((await S2({ action: 'defenseMine', space: sp, group: g1 })).defense, null, '남의 디펜스 안 보임');
        await RUT.assertFails(f('s2').doc(path1).get(), '다른 학생 못 읽음');
        await RUT.assertFails(f('t2').doc(path1).get(), '다른 선생님 못 읽음');
        await RUT.assertSucceeds(f('s1').doc(path1).get());
        // 학생이 질문을 바꾸거나 답 칸 수를 늘리면 막힘
        await RUT.assertFails(f('s1').doc(path1).update({ qs: ['쉬운 질문'], as: ['답'], status: 'wait', updatedAt: ts() }), '학생은 질문 못 고침');
        await RUT.assertFails(f('s1').doc(path1).update({ as: ['답', '더'], how: 't', status: 'wait', updatedAt: ts() }), '답 수 = 질문 수');
        await RUT.assertFails(f('s1').doc(path1).update({ as: ['답'], how: 't', status: 'done', updatedAt: ts() }), '학생은 마침으로 못 바꿈');
        await RUT.assertFails(f('s2').doc(path1).update({ as: ['남의 답'], how: 't', status: 'wait', updatedAt: ts() }), '다른 학생 못 답함');
        const an = await S1({ action: 'defenseAnswer', space: sp, group: g1, answer: '측정값 평균과 이론값 차이를 이론값으로 나눴어요.', how: 's', paste: 2 });
        assert.equal(an.ok, true, an.error);
        assert.equal((await S1({ action: 'defenseAnswer', space: sp, group: g1, answer: '또 답' })).ok, false, '차례가 아니면 못 답함');
        const L = await until(() => T1({ action: 'defenseList', space: sp }), r => r.ok && r.defenses[0] && r.defenses[0].status === 'wait');
        assert.equal(L.ok, true, L.error); assert.equal(L.defenses[0].as[0].slice(0, 6), '측정값 평균'); assert.equal(L.defenses[0].how, 's'); assert.equal(L.defenses[0].paste, 2);
        // 교사는 답을 못 고침
        await RUT.assertFails(f('t1').doc(path1).update({ as: ['선생님이 바꾼 답'], updatedAt: ts() }), '교사도 답은 못 고침');
        await RUT.assertFails(f('t1').doc(path1).update({ qs: ['1', '2', '3', '4', '5', '6'], status: 'ask', updatedAt: ts() }), '질문은 5개까지');
        assert.equal((await T1({ action: 'defenseClaim', space: sp, id })).ok, true);
        assert.equal((await T1({ action: 'defenseNext', space: sp, id, done: true, end: '마쳤어요' })).ok, true);
        assert.equal((await until(() => S1({ action: 'defenseMine', space: sp, group: g1 }), r => r.defense.status === 'done')).defense.status, 'done');
        // 학생이 직접 만들기: 질문을 미리 넣거나 남의 이름으로는 막힘
        const ok = { uid: 's2', group: g1, jo: 1, num: 2, exp: 'malus', status: 'wait', qs: [], as: [], how: '', paste: 0, createdAt: ts(), updatedAt: ts(), expireAt: later() };
        await RUT.assertFails(f('s2').doc(base + '/defense/' + g1 + '~s2').set(Object.assign({}, ok, { qs: ['내가 만든 쉬운 질문'] })), '질문 미리 넣기');
        await RUT.assertFails(f('s2').doc(base + '/defense/' + g1 + '~s1').set(ok), '남의 문서 번호');
        await RUT.assertFails(f('s2').doc(base + '/defense/' + g1 + '~s2').set(Object.assign({}, ok, { status: 'done' })), '처음은 기다림');
        await RUT.assertFails(f('s2').doc(base + '/defense/' + g1 + '~s2').set(Object.assign({}, ok, { expireAt: new Date(Date.now() + 400 * 86400000) })), 'expireAt 범위');
        await RUT.assertSucceeds(f('s2').doc(base + '/defense/' + g1 + '~s2').set(ok));
        await RUT.assertFails(f('s2').doc(base + '/defense/' + g1 + '~s2').delete(), '학생은 못 지움');
        // 교사: 디펜스 다시 (지우기)
        assert.equal((await T1({ action: 'defenseReset', space: sp, id: g1 + '~s2' })).ok, true);
        assert.equal(await count(base + '/defense'), 1);
        // 켜짐 신호의 defense 칸
        assert.equal((await T1({ action: 'aiDeskBeat', space: sp, on: true, defense: true, provider: 'claude', model: 'm' })).ok, true);
        assert.equal((await until(() => S1({ action: 'defenseMine', space: sp, group: g1 }), r => r.desk.defense)).desk.defense, true);
        // 수업 지우기 때 디펜스도 지움
        assert.equal((await T1({ action: 'deleteClass', space: sp })).ok, true);
        assert.equal(await count(base + '/defense'), 0);
    } finally { await env.cleanup(); }
});
