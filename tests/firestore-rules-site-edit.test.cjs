// Firestore 규칙 — 🌐 사이트 전체 고치기 siteEdits/site: 누구나(로그인 전 포함) 하나 읽기, 목록 불가,
// 쓰기·지우기는 사이트 관리 교사(roles/{uid}.isTeacher)만, 모양 검사, 문서 이름은 site 하나
// 실행: FIRESTORE_EMULATOR_HOST 가 있고 @firebase/rules-unit-testing·firebase 를 찾을 수 있을 때만 (없으면 건너뜀)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const LabStore = require('../js/lab-store.js');

let RUT = null, firebase = null;
try { RUT = require('@firebase/rules-unit-testing'); firebase = require('firebase/compat/app'); require('firebase/compat/firestore'); } catch (e) { RUT = null; }
const HOST = process.env.FIRESTORE_EMULATOR_HOST;
const skip = (!HOST && 'FIRESTORE_EMULATOR_HOST 없음') || (!RUT && '@firebase/rules-unit-testing 없음');

test('규칙: 사이트 전체 고치기 siteEdits (에뮬레이터)', { skip, timeout: 120000 }, async () => {
    const [host, port] = HOST.split(':');
    const env = await RUT.initializeTestEnvironment({ projectId: 'demo-site-edit-' + Date.now(), firestore: { host, port: Number(port), rules: fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8') } });
    await env.withSecurityRulesDisabled(async c => { await c.firestore().doc('roles/admin').set({ isTeacher: true }); });
    const ctxs = {};
    const ctx = (uid, provider) => { if (!ctxs[uid]) { const c = env.authenticatedContext(uid, { firebase: { sign_in_provider: provider } }); let f = null; ctxs[uid] = { firestore: () => f || (f = c.firestore()) }; } return ctxs[uid]; };
    const as = (uid, provider, auth) => { const fsx = ctx(uid, provider).firestore(); const core = LabStore.core(LabStore.firestoreDb({ firestore: () => fsx, raw: firebase.default || firebase })); return b => core.handle(b, auth); };
    const A = as('admin', 'google.com', { uid: 'admin', google: true });
    const T2 = as('t2', 'google.com', { uid: 't2', google: true });
    try {
        const words = [{ from: '흔들림', to: '오차' }], pages = { 'planck-led': [{ tag: 'h2', near: '', of: '1. 실험 목적', n: 0, text: '1. 오늘 알아낼 것' }] };
        assert.equal((await A({ action: 'siteEditSave', words, pages })).ok, true, '관리 교사는 저장');
        const got = await A({ action: 'siteEditGet' });
        assert.deepEqual(got.words, words); assert.equal(got.pages['planck-led'].length, 1);
        const r2 = await T2({ action: 'siteEditSave', words: [{ from: '오차', to: '틀림' }] }).catch(e => ({ ok: false, error: String(e && e.message || e) }));
        assert.equal(r2.ok, false, '다른 선생님은 못 씀');
        assert.deepEqual((await A({ action: 'siteEditGet' })).words, words, '다른 선생님 시도 뒤에도 그대로');
        const ts = firebase.default.firestore.FieldValue.serverTimestamp();
        const d = (uid, prov, p) => ctx(uid, prov).firestore().doc(p);
        const ok = { v: 1, words: [], pages: {}, updatedAt: ts };
        await RUT.assertSucceeds(env.unauthenticatedContext().firestore().doc('siteEdits/site').get(), '로그인 전에도 읽음');
        await RUT.assertSucceeds(d('s1', 'anonymous', 'siteEdits/site').get(), '학생(익명)도 읽음');
        await RUT.assertFails(env.unauthenticatedContext().firestore().collection('siteEdits').get(), '목록 불가');
        await RUT.assertFails(d('admin', 'google.com', 'siteEdits/other').get(), 'site 말고는 못 읽음');
        await RUT.assertFails(d('t2', 'google.com', 'siteEdits/site').set(ok), '관리 교사가 아니면 못 씀');
        await RUT.assertFails(d('t2', 'google.com', 'siteEdits/site').delete(), '관리 교사가 아니면 못 지움');
        await RUT.assertFails(d('s1', 'anonymous', 'siteEdits/site').set(ok), '익명은 못 씀');
        await RUT.assertFails(d('admin', 'google.com', 'siteEdits/other').set(ok), '문서 이름은 site 하나');
        await RUT.assertFails(d('admin', 'google.com', 'siteEdits/site').set(Object.assign({}, ok, { extra: 1 })), '모르는 칸');
        await RUT.assertFails(d('admin', 'google.com', 'siteEdits/site').set(Object.assign({}, ok, { v: 2 })), '판 번호');
        await RUT.assertFails(d('admin', 'google.com', 'siteEdits/site').set(Object.assign({}, ok, { words: {} })), 'words 는 목록');
        await RUT.assertFails(d('admin', 'google.com', 'siteEdits/site').set(Object.assign({}, ok, { words: new Array(101).fill(1) })), '100개까지');
        await RUT.assertFails(d('admin', 'google.com', 'siteEdits/site').set(Object.assign({}, ok, { pages: [] })), 'pages 는 맵');
        await RUT.assertFails(d('admin', 'google.com', 'siteEdits/site').set(Object.assign({}, ok, { updatedAt: new Date(2020, 1, 1) })), '서버 시각');
        await RUT.assertSucceeds(d('admin', 'google.com', 'siteEdits/site').set(ok));
        assert.equal((await A({ action: 'siteEditSave', words: [], pages: {} })).ok, true, '비우면 지움');
        assert.deepEqual((await A({ action: 'siteEditGet' })).words, []);
    } finally { await env.cleanup(); }
});
