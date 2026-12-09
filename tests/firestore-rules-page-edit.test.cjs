// Firestore 규칙 — ✏️ 선생님이 고친 실험 페이지 글 pageEdits/{uid}/pages/{page}: 쓰기·목록·지우기는 구글 로그인한 본인만,
// 읽기는 로그인한 누구나(그 선생님 수업 학생 화면이 읽음, 글 바꾸기·숨기기 목록만 있음), 모양 검사, expireAt 없음
// 실행: FIRESTORE_EMULATOR_HOST 가 있고 @firebase/rules-unit-testing·firebase 를 찾을 수 있을 때만 (없으면 건너뜀)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const LabStore = require('../js/lab-store.js');

let RUT = null, firebase = null;
try { RUT = require('@firebase/rules-unit-testing'); firebase = require('firebase/compat/app'); require('firebase/compat/firestore'); } catch (e) { RUT = null; }
const HOST = process.env.FIRESTORE_EMULATOR_HOST;
const skip = (!HOST && 'FIRESTORE_EMULATOR_HOST 없음') || (!RUT && '@firebase/rules-unit-testing 없음');

test('규칙: 고친 페이지 글 pageEdits (에뮬레이터)', { skip, timeout: 120000 }, async () => {
    const [host, port] = HOST.split(':');
    const env = await RUT.initializeTestEnvironment({ projectId: 'demo-pedit-' + Date.now(), firestore: { host, port: Number(port), rules: fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8') } });
    const ctxs = {};
    const ctx = (uid, provider) => { if (!ctxs[uid]) { const c = env.authenticatedContext(uid, { firebase: { sign_in_provider: provider } }); let f = null; ctxs[uid] = { firestore: () => f || (f = c.firestore()) }; } return ctxs[uid]; };
    const as = (uid, provider, auth) => { const fsx = ctx(uid, provider).firestore(); const core = LabStore.core(LabStore.firestoreDb({ firestore: () => fsx, raw: firebase.default || firebase })); return b => core.handle(b, auth); };
    const T1 = as('t1', 'google.com', { uid: 't1', google: true });
    const T2 = as('t2', 'google.com', { uid: 't2', google: true });
    try {
        const ops = [{ tag: 'h2', near: '', of: '1. 실험 목적', n: 0, text: '1. 오늘 알아낼 것' }, { tag: 'p', near: '', of: '안내', n: 0, hide: true }];
        assert.equal((await T1({ action: 'pageEditSave', page: 'planck-led', ops })).ok, true);
        assert.equal((await T1({ action: 'pageEditGet', page: 'planck-led' })).ops.length, 2);
        assert.deepEqual((await T1({ action: 'pageEditList' })).edits.map(e => e.page), ['planck-led']);
        const ts = firebase.default.firestore.FieldValue.serverTimestamp();
        const d = (uid, prov, p) => ctx(uid, prov).firestore().doc(p);
        const ok = { v: 1, page: 'planck-led', ops: [], updatedAt: ts };
        await RUT.assertSucceeds(d('s1', 'anonymous', 'pageEdits/t1/pages/planck-led').get(), '학생(익명)은 읽음');
        await RUT.assertFails(env.unauthenticatedContext().firestore().doc('pageEdits/t1/pages/planck-led').get(), '로그인 없이는 못 읽음');
        await RUT.assertFails(ctx('t2', 'google.com').firestore().collection('pageEdits/t1/pages').get(), '다른 선생님은 목록 못 봄');
        await RUT.assertFails(d('t2', 'google.com', 'pageEdits/t1/pages/planck-led').set(ok), '다른 선생님은 못 씀');
        await RUT.assertFails(d('t2', 'google.com', 'pageEdits/t1/pages/planck-led').delete(), '다른 선생님은 못 지움');
        await RUT.assertFails(d('s1', 'anonymous', 'pageEdits/s1/pages/planck-led').set(ok), '익명은 자기 uid 라도 못 씀');
        await RUT.assertFails(d('t1', 'google.com', 'pageEdits/t1/pages/planck-led').set(Object.assign({}, ok, { page: 'other' })), 'page 는 문서 이름과 같게');
        await RUT.assertFails(d('t1', 'google.com', 'pageEdits/t1/pages/Bad_Page').set(Object.assign({}, ok, { page: 'Bad_Page' })), '페이지 키 모양');
        await RUT.assertFails(d('t1', 'google.com', 'pageEdits/t1/pages/planck-led').set(Object.assign({}, ok, { extra: 1 })), '모르는 칸');
        await RUT.assertFails(d('t1', 'google.com', 'pageEdits/t1/pages/planck-led').set(Object.assign({}, ok, { v: 2 })), '판 번호');
        await RUT.assertFails(d('t1', 'google.com', 'pageEdits/t1/pages/planck-led').set(Object.assign({}, ok, { ops: {} })), 'ops 는 목록');
        await RUT.assertFails(d('t1', 'google.com', 'pageEdits/t1/pages/planck-led').set(Object.assign({}, ok, { ops: new Array(201).fill(1) })), '200곳까지');
        await RUT.assertFails(d('t1', 'google.com', 'pageEdits/t1/pages/planck-led').set(Object.assign({}, ok, { updatedAt: new Date(2020, 1, 1) })), '서버 시각');
        await RUT.assertSucceeds(d('t1', 'google.com', 'pageEdits/t1/pages/planck-led').set(ok));
        assert.equal((await T1({ action: 'pageEditReset', page: 'planck-led' })).ok, true);
        assert.deepEqual((await T1({ action: 'pageEditGet', page: 'planck-led' })).ops, []);
        void T2;
    } finally { await env.cleanup(); }
});
