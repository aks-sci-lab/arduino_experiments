// Firestore 규칙 — 📝 보고서 채점 labClasses/{수업}/grades/{조 코드~n번호}: 수업 주인 교사만 읽고·쓰고·지움, 모양 검사, expireAt
// 실행: FIRESTORE_EMULATOR_HOST 가 있고 @firebase/rules-unit-testing·firebase 를 찾을 수 있을 때만 (없으면 건너뜀)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const LabStore = require('../js/lab-store.js');

let RUT = null, firebase = null;
try { RUT = require('@firebase/rules-unit-testing'); firebase = require('firebase/compat/app'); require('firebase/compat/firestore'); } catch (e) { RUT = null; }
const HOST = process.env.FIRESTORE_EMULATOR_HOST;
const skip = (!HOST && 'FIRESTORE_EMULATOR_HOST 없음') || (!RUT && '@firebase/rules-unit-testing 없음');

test('규칙: 보고서 채점 grades (에뮬레이터)', { skip, timeout: 120000 }, async () => {
    const [host, port] = HOST.split(':');
    const PID = 'demo-grades-' + Date.now();
    const env = await RUT.initializeTestEnvironment({ projectId: PID, firestore: { host, port: Number(port), rules: fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8') } });
    const ctxs = {};
    const ctx = (uid, provider) => { if (!ctxs[uid]) { const c = env.authenticatedContext(uid, { firebase: { sign_in_provider: provider } }); let f = null; ctxs[uid] = { firestore: () => f || (f = c.firestore()) }; } return ctxs[uid]; };
    const FB = firebase.default || firebase;
    const as = (uid, provider, auth) => { const fsx = ctx(uid, provider).firestore(); const core = LabStore.core(LabStore.firestoreDb({ firestore: () => fsx, raw: FB })); return b => core.handle(b, auth); };
    const T1 = as('t1', 'google.com', { uid: 't1', google: true }), T2 = as('t2', 'google.com', { uid: 't2', google: true });
    const S1 = as('s1', 'anonymous', { uid: 's1' });
    const f = uid => ctx(uid, uid[0] === 't' ? 'google.com' : 'anonymous').firestore();
    const ts = () => FB.firestore.FieldValue.serverTimestamp();
    const later = () => new Date(Date.now() + 86400000);
    try {
        const count = async coll => { const r = await fetch('http://' + HOST + '/v1/projects/' + PID + '/databases/(default)/documents/' + coll, { headers: { Authorization: 'Bearer owner' } }); const j = await r.json(); return (j.documents || []).length; };
        const c = await T1({ action: 'createClass', ban: 2, nStudents: 4, groupSize: 2, exp: 'malus' });
        assert.equal(c.ok, true, c.error);
        const sp = c.space, g1 = c.groups[0].code, base = 'labClasses/' + sp, id = g1 + '~n1';
        const r = await T1({ action: 'gradeSave', space: sp, id, jo: 1, num: 1, status: 'ai', total: 12, max: 18, data: '{"v":1}' });
        assert.equal(r.ok, true, r.error);
        const L = await T1({ action: 'gradeList', space: sp });
        assert.equal(L.ok, true, L.error); assert.equal(L.grades.length, 1); assert.equal(L.grades[0].total, 12);
        assert.equal((await T1({ action: 'gradeSave', space: sp, id, jo: 1, num: 1, status: 'done', total: 13, max: 18, data: '{"v":1}' })).ok, true, '고쳐 쓰기');
        assert.equal((await T1({ action: 'gradeSave', space: sp, id: 'bad id', jo: 1, num: 1, status: 'ai', total: 1, max: 1, data: '{}' })).ok, false);
        assert.equal((await T2({ action: 'gradeList', space: sp })).ok, false, '다른 선생님 목록 못 봄');
        assert.equal((await S1({ action: 'gradeList', space: sp })).ok, false, '학생 목록 못 봄');
        await RUT.assertFails(f('t2').doc(base + '/grades/' + id).get(), '다른 선생님 못 읽음');
        await RUT.assertFails(f('s1').doc(base + '/grades/' + id).get(), '학생 못 읽음');
        await RUT.assertFails(f('s1').collection(base + '/grades').get(), '학생 목록 못 봄');
        const ok = { group: g1, jo: 1, num: 2, status: 'ai', total: 1, max: 18, data: '{}', updatedAt: ts(), expireAt: later() };
        await RUT.assertFails(f('s1').doc(base + '/grades/' + g1 + '~n2').set(ok), '학생 못 씀');
        await RUT.assertFails(f('t2').doc(base + '/grades/' + g1 + '~n2').set(ok), '다른 선생님 못 씀');
        await RUT.assertFails(f('t2').doc(base + '/grades/' + id).delete(), '다른 선생님 못 지움');
        await RUT.assertFails(f('t1').doc(base + '/grades/' + g1 + '~n2').set(Object.assign({}, ok, { extra: 1 })), '모르는 칸');
        await RUT.assertFails(f('t1').doc(base + '/grades/' + g1 + '~n2').set(Object.assign({}, ok, { status: 'final' })), '상태 모양');
        await RUT.assertFails(f('t1').doc(base + '/grades/' + g1 + '~n2').set(Object.assign({}, ok, { data: 'x'.repeat(30001) })), '30000자까지');
        await RUT.assertFails(f('t1').doc(base + '/grades/' + g1 + '~n2').set(Object.assign({}, ok, { expireAt: new Date(Date.now() + 400 * 86400000) })), 'expireAt 범위');
        await RUT.assertFails(f('t1').doc(base + '/grades/' + g1 + '~n2').set(Object.assign({}, ok, { updatedAt: new Date(2020, 1, 1) })), '서버 시각');
        await RUT.assertSucceeds(f('t1').doc(base + '/grades/' + g1 + '~n2').set(ok));
        await RUT.assertSucceeds(f('t1').doc(base + '/grades/' + g1 + '~n2').delete());
        // 수업 지우기 때 채점도 지움
        assert.equal((await T1({ action: 'deleteClass', space: sp })).ok, true);
        assert.equal(await count(base + '/grades'), 0);
    } finally { await env.cleanup(); }
});
