// Firestore 규칙 — 만든 지 2일 넘은 수업 지우기 (2026-12-11 선생님 '지우려고 하니까 ⚠ 저장소가 요청을 막았어요 (권한 없음)'):
//  수업 코드 찾기 기간(2일)이 지나면 그 문서를 아무도 못 읽어서 deleteClass 가 멈췄음 → 주인 교사는 기간이 지나도 읽고 지움. 학생·다른 교사는 여전히 못 읽음
// 실행: FIRESTORE_EMULATOR_HOST 가 있고 @firebase/rules-unit-testing·firebase 를 찾을 수 있을 때만 (없으면 건너뜀)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const LabStore = require('../js/lab-store.js');

let RUT = null, firebase = null;
try { RUT = require('@firebase/rules-unit-testing'); firebase = require('firebase/compat/app'); require('firebase/compat/firestore'); } catch (e) { RUT = null; }
const HOST = process.env.FIRESTORE_EMULATOR_HOST;
const skip = (!HOST && 'FIRESTORE_EMULATOR_HOST 없음') || (!RUT && '@firebase/rules-unit-testing 없음');

test('규칙: 만든 지 2일 넘은 수업도 주인 교사가 지움 (에뮬레이터)', { skip, timeout: 120000 }, async () => {
    const [host, port] = HOST.split(':');
    const env = await RUT.initializeTestEnvironment({ projectId: 'demo-delold-' + Date.now(), firestore: { host, port: Number(port), rules: fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8') } });
    const F = (uid, p) => env.authenticatedContext(uid, { firebase: { sign_in_provider: p } }).firestore();
    const as = (fsx, auth) => { const core = LabStore.core(LabStore.firestoreDb({ firestore: () => fsx, raw: firebase.default || firebase })); return b => core.handle(b, auth); };
    const t1 = F('t1', 'google.com'), T1 = as(t1, { uid: 't1', google: true });
    const S1 = as(F('s1', 'anonymous'), { uid: 's1' });
    try {
        const c = await T1({ action: 'createClass', ban: 1, nStudents: 4, groupSize: 2, exp: 'malus' });
        assert.equal(c.ok, true, c.error);
        assert.equal((await S1({ action: 'heartbeat', space: c.space, 'class': c.classCode, jo: 1, num: 1, step: 'purpose', device: 'dev-s1' })).ok, true);
        // 3일 지남: 코드 찾기 기간 끝
        await env.withSecurityRulesDisabled(async a => { await a.firestore().doc('labClassCodes/' + c.classCode).update({ joinUntil: new Date(Date.now() - 86400000) }); });
        await RUT.assertFails(F('s2', 'anonymous').doc('labClassCodes/' + c.classCode).get(), '학생은 기간 뒤 못 읽음');
        await RUT.assertFails(F('t2', 'google.com').doc('labClassCodes/' + c.classCode).get(), '다른 교사도 못 읽음');
        await RUT.assertSucceeds(t1.doc('labClassCodes/' + c.classCode).get(), '주인은 읽음');
        const d = await T1({ action: 'deleteClass', space: c.space });
        assert.equal(d.ok, true, d.error);
        assert.equal((await t1.doc('labClasses/' + c.space).get()).exists, false, '수업 지움');
        await env.withSecurityRulesDisabled(async a => { assert.equal((await a.firestore().doc('labClassCodes/' + c.classCode).get()).exists, false, '코드 문서도 지움'); });
        // 다른 교사가 그 코드를 다시 쓰고 있어도 내 수업은 지워짐 (그 코드 문서는 그대로)
        const c2 = await T1({ action: 'createClass', ban: 2, nStudents: 4, groupSize: 2, exp: 'malus' });
        await env.withSecurityRulesDisabled(async a => { await a.firestore().doc('labClassCodes/' + c2.classCode).set({ space: 'c' + 'r'.repeat(23), owner: 't2', joinUntil: new Date(Date.now() + 86400000), expireAt: new Date(Date.now() + 86400000) }); });
        assert.equal((await T1({ action: 'deleteClass', space: c2.space })).ok, true);
        await env.withSecurityRulesDisabled(async a => { assert.equal((await a.firestore().doc('labClassCodes/' + c2.classCode).get()).data().owner, 't2', '남의 코드 문서는 그대로'); });
    } finally { await env.cleanup(); }
});
