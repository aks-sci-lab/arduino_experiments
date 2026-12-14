// Firestore 규칙 — 📝 평가 계획서 assessPlans/{uid}/plans/{id}: 구글 로그인한 본인만 읽고 쓰고 지움, 모양 검사, expireAt 없음
// 실행: FIRESTORE_EMULATOR_HOST 가 있고 @firebase/rules-unit-testing·firebase 를 찾을 수 있을 때만 (없으면 건너뜀)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const LabStore = require('../js/lab-store.js');

let RUT = null, firebase = null;
try { RUT = require('@firebase/rules-unit-testing'); firebase = require('firebase/compat/app'); require('firebase/compat/firestore'); } catch (e) { RUT = null; }
const HOST = process.env.FIRESTORE_EMULATOR_HOST;
const skip = (!HOST && 'FIRESTORE_EMULATOR_HOST 없음') || (!RUT && '@firebase/rules-unit-testing 없음');

test('규칙: 평가 계획서 assessPlans (에뮬레이터)', { skip, timeout: 120000 }, async () => {
    const [host, port] = HOST.split(':');
    const env = await RUT.initializeTestEnvironment({ projectId: 'demo-assess-' + Date.now(), firestore: { host, port: Number(port), rules: fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8') } });
    const ctxs = {};
    const ctx = (uid, provider) => { if (!ctxs[uid]) { const c = env.authenticatedContext(uid, { firebase: { sign_in_provider: provider } }); let f = null; ctxs[uid] = { firestore: () => f || (f = c.firestore()) }; } return ctxs[uid]; };
    const as = (uid, provider, auth) => { const fsx = ctx(uid, provider).firestore(); const core = LabStore.core(LabStore.firestoreDb({ firestore: () => fsx, raw: firebase.default || firebase })); return b => core.handle(b, auth); };
    const T1 = as('t1', 'google.com', { uid: 't1', google: true });
    const T2 = as('t2', 'google.com', { uid: 't2', google: true });
    const AP = require('../js/assess-plan.js');
    try {
        const plan = AP.defaultPlan('planck', { expName: '플랑크' });
        const r = await T1({ action: 'assessPlanSave', id: 'planck', plan });
        assert.equal(r.ok, true, r.error);
        assert.equal((await T1({ action: 'assessPlanGet', id: 'planck' })).plan.items.length, plan.items.length);
        assert.equal((await T1({ action: 'assessPlanSave', id: 'planck-hd', plan: AP.defaultPlan('planck', { flow: 'hd' }) })).ok, true);
        assert.deepEqual((await T1({ action: 'assessPlanList' })).plans.map(p => p.id).sort(), ['planck', 'planck-hd']);
        assert.equal((await T2({ action: 'assessPlanGet', id: 'planck' })).plan, null, '다른 선생님 계정에는 없음');
        const ts = firebase.default.firestore.FieldValue.serverTimestamp();
        const d = (uid, prov, p) => ctx(uid, prov).firestore().doc(p);
        const ok = { v: 1, id: 'qdot', plan: '{}', updatedAt: ts };
        await RUT.assertFails(d('t2', 'google.com', 'assessPlans/t1/plans/planck').get(), '다른 선생님은 못 읽음');
        await RUT.assertFails(ctx('t2', 'google.com').firestore().collection('assessPlans/t1/plans').get(), '다른 선생님은 목록도 못 봄');
        await RUT.assertFails(d('t2', 'google.com', 'assessPlans/t1/plans/qdot').set(ok), '다른 선생님은 못 씀');
        await RUT.assertFails(d('t2', 'google.com', 'assessPlans/t1/plans/planck').delete(), '다른 선생님은 못 지움');
        await RUT.assertFails(d('s1', 'anonymous', 'assessPlans/s1/plans/qdot').set(ok), '익명(학생)은 자기 uid 라도 못 씀');
        await RUT.assertFails(d('s1', 'anonymous', 'assessPlans/t1/plans/planck').get(), '학생은 못 읽음');
        await RUT.assertFails(env.unauthenticatedContext().firestore().doc('assessPlans/t1/plans/planck').get(), '로그인 없이는 못 읽음');
        await RUT.assertFails(d('t1', 'google.com', 'assessPlans/t1/plans/qdot').set(Object.assign({}, ok, { id: 'planck' })), 'id 는 문서 이름과 같게');
        await RUT.assertFails(d('t1', 'google.com', 'assessPlans/t1/plans/Bad').set(Object.assign({}, ok, { id: 'Bad' })), '이름 모양');
        await RUT.assertFails(d('t1', 'google.com', 'assessPlans/t1/plans/qdot').set(Object.assign({}, ok, { extra: 1 })), '모르는 칸');
        await RUT.assertFails(d('t1', 'google.com', 'assessPlans/t1/plans/qdot').set(Object.assign({}, ok, { plan: { a: 1 } })), 'plan 은 글');
        await RUT.assertFails(d('t1', 'google.com', 'assessPlans/t1/plans/qdot').set(Object.assign({}, ok, { plan: 'x'.repeat(60001) })), '60000자까지');
        await RUT.assertFails(d('t1', 'google.com', 'assessPlans/t1/plans/qdot').set(Object.assign({}, ok, { updatedAt: new Date(2020, 1, 1) })), 'updatedAt 은 서버 시각');
        await RUT.assertSucceeds(d('t1', 'google.com', 'assessPlans/t1/plans/qdot').set(ok));
        await RUT.assertSucceeds(d('t1', 'google.com', 'assessPlans/t1/plans/qdot-hd').set(Object.assign({}, ok, { id: 'qdot-hd' })));
        assert.equal((await T1({ action: 'assessPlanReset', id: 'planck' })).ok, true);
        assert.equal((await T1({ action: 'assessPlanGet', id: 'planck' })).plan, null);
    } finally { await env.cleanup(); }
});
