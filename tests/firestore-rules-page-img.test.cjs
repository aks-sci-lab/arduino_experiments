// Firestore 규칙 — 🖼 선생님이 실험 페이지에 바꿔 넣은 그림 pageEdits/{uid}/imgs/{id}: 하나씩 읽기는 로그인한 누구나(그 선생님 수업 학생 화면),
// 목록·지우기·만들기는 구글 로그인한 본인만, 고쳐 쓰기 없음, WebP·JPEG·PNG data URL 만(SVG 안 됨), expireAt 없음
// 실행: FIRESTORE_EMULATOR_HOST 가 있고 @firebase/rules-unit-testing·firebase 를 찾을 수 있을 때만 (없으면 건너뜀)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const LabStore = require('../js/lab-store.js');

let RUT = null, firebase = null;
try { RUT = require('@firebase/rules-unit-testing'); firebase = require('firebase/compat/app'); require('firebase/compat/firestore'); } catch (e) { RUT = null; }
const HOST = process.env.FIRESTORE_EMULATOR_HOST;
const skip = (!HOST && 'FIRESTORE_EMULATOR_HOST 없음') || (!RUT && '@firebase/rules-unit-testing 없음');

test('규칙: 페이지에 바꿔 넣은 그림 pageEdits/{uid}/imgs (에뮬레이터)', { skip, timeout: 120000 }, async () => {
    const [host, port] = HOST.split(':');
    const env = await RUT.initializeTestEnvironment({ projectId: 'demo-pimg-' + Date.now(), firestore: { host, port: Number(port), rules: fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8') } });
    const ctxs = {};
    const ctx = (uid, provider) => { if (!ctxs[uid]) { const c = env.authenticatedContext(uid, { firebase: { sign_in_provider: provider } }); let f = null; ctxs[uid] = { firestore: () => f || (f = c.firestore()) }; } return ctxs[uid]; };
    const as = (uid, provider, auth) => { const fsx = ctx(uid, provider).firestore(); const core = LabStore.core(LabStore.firestoreDb({ firestore: () => fsx, raw: firebase.default || firebase })); return b => core.handle(b, auth); };
    const T1 = as('t1', 'google.com', { uid: 't1', google: true });
    try {
        // 저장소 길 그대로: 올리기 → 고친 목록 저장 → 읽기(그림 함께) → 안 쓰는 그림 지우기
        const up = await T1({ action: 'pageImgSave', page: 'quantum-dot', data: 'data:image/png;base64,AAAA' });
        assert.equal(up.ok, true, JSON.stringify(up));
        const up2 = await T1({ action: 'pageImgSave', page: 'quantum-dot', data: 'data:image/webp;base64,BBBB' });
        const op = { tag: 'svg', near: '', of: 'svg 0 0 360 170', n: 0, img: up.id };
        assert.equal((await T1({ action: 'pageEditSave', page: 'quantum-dot', ops: [op] })).ok, true);
        const got = await T1({ action: 'pageEditGet', page: 'quantum-dot' });
        assert.equal(got.imgs[up.id], 'data:image/png;base64,AAAA');
        const ts = firebase.default.firestore.FieldValue.serverTimestamp();
        const d = (uid, prov, p) => ctx(uid, prov).firestore().doc(p);
        assert.equal((await d('t1', 'google.com', 'pageEdits/t1/imgs/' + up2.id).get()).exists, false, '안 쓰는 그림은 저장 때 지워짐');
        await RUT.assertSucceeds(d('s1', 'anonymous', 'pageEdits/t1/imgs/' + up.id).get(), '학생(익명)은 하나씩 읽음');
        await RUT.assertFails(env.unauthenticatedContext().firestore().doc('pageEdits/t1/imgs/' + up.id).get(), '로그인 없이는 못 읽음');
        await RUT.assertFails(ctx('s1', 'anonymous').firestore().collection('pageEdits/t1/imgs').get(), '학생은 목록 못 봄');
        await RUT.assertFails(ctx('t2', 'google.com').firestore().collection('pageEdits/t1/imgs').get(), '다른 선생님은 목록 못 봄');
        const ok = { page: 'quantum-dot', data: 'data:image/jpeg;base64,CCCC', createdAt: ts };
        const id = 'pabcdefghijk2345';
        await RUT.assertFails(d('t2', 'google.com', 'pageEdits/t1/imgs/' + id).set(ok), '다른 선생님은 못 씀');
        await RUT.assertFails(d('s1', 'anonymous', 'pageEdits/s1/imgs/' + id).set(ok), '익명은 자기 uid 라도 못 씀');
        await RUT.assertFails(d('t1', 'google.com', 'pageEdits/t1/imgs/' + id).set(Object.assign({}, ok, { data: 'data:image/svg+xml;base64,PHN2Zy8+' })), 'SVG 안 됨');
        await RUT.assertFails(d('t1', 'google.com', 'pageEdits/t1/imgs/' + id).set(Object.assign({}, ok, { data: 'https://x.example/a.png' })), '주소 안 됨');
        await RUT.assertFails(d('t1', 'google.com', 'pageEdits/t1/imgs/' + id).set(Object.assign({}, ok, { data: 'data:image/png;base64,' + 'A'.repeat(410000) })), '너무 큼');
        await RUT.assertFails(d('t1', 'google.com', 'pageEdits/t1/imgs/' + id).set(Object.assign({}, ok, { extra: 1 })), '모르는 칸');
        await RUT.assertFails(d('t1', 'google.com', 'pageEdits/t1/imgs/' + id).set(Object.assign({}, ok, { page: 'Bad_Page' })), '페이지 키 모양');
        await RUT.assertFails(d('t1', 'google.com', 'pageEdits/t1/imgs/i12345678901234x').set(ok), '그림 번호 모양');
        await RUT.assertFails(d('t1', 'google.com', 'pageEdits/t1/imgs/' + id).set(Object.assign({}, ok, { createdAt: new Date(2020, 1, 1) })), '서버 시각');
        await RUT.assertSucceeds(d('t1', 'google.com', 'pageEdits/t1/imgs/' + id).set(ok));
        await RUT.assertFails(d('t1', 'google.com', 'pageEdits/t1/imgs/' + id).set(ok), '고쳐 쓰기 없음');
        await RUT.assertFails(d('t2', 'google.com', 'pageEdits/t1/imgs/' + id).delete(), '다른 선생님은 못 지움');
        await RUT.assertSucceeds(d('t1', 'google.com', 'pageEdits/t1/imgs/' + id).delete());
        assert.equal((await T1({ action: 'pageEditReset', page: 'quantum-dot' })).ok, true);
        assert.equal((await d('t1', 'google.com', 'pageEdits/t1/imgs/' + up.id).get()).exists, false, '되돌리면 그림도 지워짐');
    } finally { await env.cleanup(); }
});
