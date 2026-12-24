// Firestore 규칙 — 💬 수업 흐름 점검 코멘트 flowNotes · PC 연결 flowLinks (2026-12-24 선생님 'cli로 연동'): PC 쪽은 진짜 도구(tools/flow-notes.cjs 의 client)로
//  번호 + 선생님 승인이 있어야 읽고, 읽은 뒤에도 '고침' 표시만. 다른 선생님 · 승인 안 된 PC · 끊긴 PC · 시간 지난 연결 · 학생은 막힘
// 실행: FIRESTORE_EMULATOR_HOST 가 있고 @firebase/rules-unit-testing·firebase 를 찾을 수 있을 때만 (없으면 건너뜀)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const LabStore = require('../js/lab-store.js');
const { client, describe } = require('../tools/flow-notes.cjs');

let RUT = null, firebase = null;
try { RUT = require('@firebase/rules-unit-testing'); firebase = require('firebase/compat/app'); require('firebase/compat/firestore'); } catch (e) { RUT = null; }
const HOST = process.env.FIRESTORE_EMULATOR_HOST;
const skip = (!HOST && 'FIRESTORE_EMULATOR_HOST 없음') || (!RUT && '@firebase/rules-unit-testing 없음');

test('규칙: 점검 코멘트와 PC 연결 (에뮬레이터)', { skip, timeout: 120000 }, async () => {
    const [host, port] = HOST.split(':'), projectId = 'demo-flow-notes-' + Date.now();
    const env = await RUT.initializeTestEnvironment({ projectId, firestore: { host, port: Number(port), rules: fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8') } });
    const ctxs = {};
    const F = uid => { if (!ctxs[uid]) ctxs[uid] = env.authenticatedContext(uid, { firebase: { sign_in_provider: uid[0] === 't' ? 'google.com' : 'anonymous' } }).firestore(); return ctxs[uid]; };
    const as = (uid, google) => { const core = LabStore.core(LabStore.firestoreDb({ firestore: () => F(uid), raw: firebase.default || firebase })); return b => core.handle(b, { uid, google }); };
    const T1 = as('t1', true), T2 = as('t2', true);
    const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
    const pc = uid => client({ base: 'http://' + HOST, projectId, uid, token: async () => b64({ alg: 'none', typ: 'JWT' }) + '.' + b64({ sub: uid, user_id: uid, iss: 'https://securetoken.google.com/' + projectId, aud: projectId, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600, firebase: { sign_in_provider: 'anonymous', identities: {} } }) + '.' });
    const P1 = pc('p1'), P2 = pc('p2'), no = p => assert.rejects(p, e => e.code === 'PERMISSION_DENIED' || /승인하지/.test(e.message));
    const ts = () => (firebase.default || firebase).firestore.FieldValue.serverTimestamp();
    try {
        const note = { k: 3, gate: 'process', i: 0, title: '회로 만들기', dev: 'phone', x: 500, y: 300, text: '글자를 크게' };
        const s = await T1({ action: 'flowNoteSave', exp: 'planck', note }); assert.equal(s.ok, true, s.error);
        const s2 = await T1({ action: 'flowNoteSave', exp: 'qdot', note: Object.assign({}, note, { text: '단추를 위로' }) }); assert.equal(s2.ok, true, s2.error);
        assert.equal((await T1({ action: 'flowNoteList', exp: 'planck' })).notes.length, 1);
        assert.equal((await T2({ action: 'flowNoteList' })).notes.length, 0, '다른 선생님은 자기 것만');
        const doc = 'flowNotes/t1/notes/' + s.id;
        for (const u of ['t2', 's1']) { await RUT.assertFails(F(u).doc(doc).get()); await RUT.assertFails(F(u).collection('flowNotes/t1/notes').get()); await RUT.assertFails(F(u).doc(doc).delete()); }
        await RUT.assertFails(env.unauthenticatedContext().firestore().doc(doc).get());

        // 승인 전 PC 는 못 읽음
        await no(P1.list());
        const code = await P1.pair(); assert.match(code, /^\d{6}$/);
        await no(P1.list());
        assert.equal((await T1({ action: 'flowPcLink', code: code === '111111' ? '222222' : '111111' })).ok, false, '틀린 번호');
        // PC 가 스스로 승인하거나, 번호 없이 남의 PC 를 연결하지 못함
        const link = o => Object.assign({ owner: 't1', code, createdAt: ts(), expireAt: new Date(Date.now() + 86400000) }, o);
        await RUT.assertFails(F('p1').doc('flowLinks/p1').set(link()), 'PC 스스로 승인 불가');
        await RUT.assertFails(F('t1').doc('flowLinks/p9').set(link()), '번호의 주인이 아닌 PC');
        await RUT.assertFails(F('t2').doc('flowLinks/p1').set(link()), '남의 계정으로 승인 불가');
        await RUT.assertFails(F('t1').doc('flowLinks/p1').set(link({ expireAt: new Date(Date.now() + 300 * 86400000) })), '너무 긴 연결');
        const ok = await T1({ action: 'flowPcLink', code }); assert.equal(ok.ok, true, ok.error);

        // 연결된 PC: 읽기 + 고침 표시
        const rows = await P1.list();
        assert.deepEqual(rows.map(r => [r.exp, r.note.text, r.state]), [['planck', '글자를 크게', 'open'], ['qdot', '단추를 위로', 'open']]);
        assert.match(describe(rows[0]), /글자를 크게[\s\S]*4장 "회로 만들기"[\s\S]*학생 폰[\s\S]*js\/lesson-content\/planck\.js/);
        await P1.mark(s.id, 'fixed', 'PR 1: 글자를 키움');
        let n = (await T1({ action: 'flowNoteList', exp: 'planck' })).notes[0];
        assert.equal(n.state, 'fixed'); assert.equal(n.reply, 'PR 1: 글자를 키움'); assert.equal(n.note.text, '글자를 크게', '글은 그대로');
        await P1.mark(s.id, 'open', ''); await P1.mark(s.id, 'fixed', '다시');
        // 글 바꾸기 · 지우기 · 새로 달기 · 다른 자료는 막힘
        await RUT.assertFails(F('p1').doc(doc).update({ data: '{}', updatedAt: ts() }));
        await RUT.assertFails(F('p1').doc(doc).update({ state: 'x', updatedAt: ts() }));
        await RUT.assertFails(F('p1').doc(doc).delete());
        await RUT.assertFails(F('p1').doc('flowNotes/t1/notes/naaaaaaaaaaaaaaa').set({ v: 1, exp: 'planck', data: '{}', state: 'open', reply: '', createdAt: ts(), updatedAt: ts() }));
        await RUT.assertFails(F('p1').doc('lessonEdits/t1/exps/planck').get());
        await RUT.assertFails(F('p1').doc('assessPlans/t1/plans/planck').get());
        await RUT.assertFails(F('p1').collection('flowNotes/t2/notes').get(), '다른 선생님 코멘트');
        await no(P2.list());
        // 이미 연결된 PC 를 다른 선생님이 빼앗지 못함
        assert.equal((await T2({ action: 'flowPcLink', code })).ok, false);
        await RUT.assertFails(F('t2').doc('flowLinks/p1').get());

        // 선생님이 고치면 다시 고칠 것으로
        assert.equal((await T1({ action: 'flowNoteSave', exp: 'planck', id: s.id, note: Object.assign({}, note, { text: '더 크게' }) })).ok, true);
        n = (await T1({ action: 'flowNoteList', exp: 'planck' })).notes[0]; assert.equal(n.state, 'open'); assert.equal(n.note.text, '더 크게');
        // 모양 검사
        const base = { v: 1, exp: 'planck', data: '{}', state: 'open', reply: '', createdAt: ts(), updatedAt: ts() }, put = o => F('t1').doc('flowNotes/t1/notes/nbbbbbbbbbbbbbbb').set(Object.assign({}, base, o));
        await RUT.assertFails(put({ data: 'x'.repeat(6001) })); await RUT.assertFails(put({ extra: 1 })); await RUT.assertFails(put({ exp: 'A/B' })); await RUT.assertSucceeds(put({}));
        await RUT.assertFails(F('s1').doc('flowNotes/s1/notes/nbbbbbbbbbbbbbbb').set(base), '학생(익명)은 자기 자리에도 못 씀');

        // 시간이 지난 연결 · 끊은 연결은 못 읽음
        await env.withSecurityRulesDisabled(a => a.firestore().doc('flowLinks/p1').update({ expireAt: new Date(Date.now() - 1000) }));
        await no(P1.list()); await RUT.assertFails(F('p1').doc(doc).get());
        await env.withSecurityRulesDisabled(a => a.firestore().doc('flowLinks/p1').update({ expireAt: new Date(Date.now() + 86400000) }));
        assert.equal((await P1.list()).length, 3);
        assert.equal((await T1({ action: 'flowPcList' })).pcs.length, 1);
        assert.equal((await T1({ action: 'flowPcEnd', pc: 'p1' })).ok, true);
        await no(P1.list()); await RUT.assertFails(F('p1').doc(doc).get());
        // PC 가 스스로 끊기
        const c2 = await P2.pair(); assert.equal((await T1({ action: 'flowPcLink', code: c2 })).ok, true); assert.equal((await P2.list()).length, 3);
        await P2.unlink(); await no(P2.list());
    } finally { await env.cleanup(); }
});
