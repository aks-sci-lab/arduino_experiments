// Firestore 규칙 — 📺 전자칠판 연결 (2026-12-11 선생님 "교사용 입장시 로그인 안하고도 인증번호로 입장"):
//  칠판(익명)이 6자리 번호를 만들고, 그 수업 주인 교사가 번호로 승인해야만 칠판이 그 수업 하나를 봄 (진행·응답 읽기, 단계·설명 장·마침 쓰기)
//  번호만 아는 사람·다른 교사·다른 수업·시간 지난 연결은 막힘. 행사 설정·지우기·보고서·AI·사진은 칠판도 못 함
// 실행: FIRESTORE_EMULATOR_HOST 가 있고 @firebase/rules-unit-testing·firebase 를 찾을 수 있을 때만 (없으면 건너뜀)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const LabStore = require('../js/lab-store.js');

let RUT = null, firebase = null;
try { RUT = require('@firebase/rules-unit-testing'); firebase = require('firebase/compat/app'); require('firebase/compat/firestore'); } catch (e) { RUT = null; }
const HOST = process.env.FIRESTORE_EMULATOR_HOST;
const skip = (!HOST && 'FIRESTORE_EMULATOR_HOST 없음') || (!RUT && '@firebase/rules-unit-testing 없음');

test('규칙: 전자칠판 연결 — 번호 + 주인 승인, 그 수업 하나, 할 수 있는 일만 (에뮬레이터)', { skip, timeout: 120000 }, async () => {
    const [host, port] = HOST.split(':');
    const env = await RUT.initializeTestEnvironment({ projectId: 'demo-board-' + Date.now(), firestore: { host, port: Number(port), rules: fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8') } });
    const ctxs = {};
    const ctx = (uid, provider) => { if (!ctxs[uid]) { const c = env.authenticatedContext(uid, { firebase: { sign_in_provider: provider } }); let f = null; ctxs[uid] = { firestore: () => f || (f = c.firestore()) }; } return ctxs[uid]; };
    const as = (c, auth) => { const fsx = c.firestore(); const core = LabStore.core(LabStore.firestoreDb({ firestore: () => fsx, raw: firebase.default || firebase })); return b => core.handle(b, auth); };
    const T1 = as(ctx('t1', 'google.com'), { uid: 't1', google: true });
    const T2 = as(ctx('t2', 'google.com'), { uid: 't2', google: true });
    const B1 = as(ctx('b1', 'anonymous'), { uid: 'b1' });
    const B2 = as(ctx('b2', 'anonymous'), { uid: 'b2' });
    const S1 = as(ctx('s1', 'anonymous'), { uid: 's1' });
    const F = uid => ctx(uid, uid[0] === 't' ? 'google.com' : 'anonymous').firestore();
    try {
        const c = await T1({ action: 'createClass', ban: 1, nStudents: 4, groupSize: 2, exp: 'malus' });
        const c2 = await T1({ action: 'createClass', ban: 2, nStudents: 4, groupSize: 2, exp: 'malus' });
        const o = await T2({ action: 'createClass', ban: 3, nStudents: 4, groupSize: 2, exp: 'malus' });
        assert.equal(c.ok && c2.ok && o.ok, true);
        // 학생 한 명 참여 (진행 신호)
        assert.equal((await S1({ action: 'heartbeat', space: c.space, 'class': c.classCode, jo: 1, num: 1, step: 'purpose', device: 'dev-s1' })).ok, true);

        // 연결 전: 칠판은 진행을 못 읽고 단계도 못 바꿈
        assert.equal((await B1({ action: 'classStatus', space: c.space })).ok, false, '연결 전 진행 못 봄');
        await RUT.assertFails(F('b1').collection('labClasses/' + c.space + '/progress').get());

        // ① 칠판 번호
        const p = await B1({ action: 'boardStart' });
        assert.equal(p.ok, true, p.error); assert.match(p.code, /^[0-9]{6}$/);
        await RUT.assertFails(F('b2').doc('labBoardPairs/' + p.code).set({ uid: 'b2', createdAt: firebase.firestore.FieldValue.serverTimestamp(), expireAt: new Date(Date.now() + 3600000) }), '남의 번호 덮어쓰기 불가');
        await RUT.assertFails(F('b2').doc('labBoardPairs/' + p.code).get(), '다른 익명 기기는 번호 문서를 못 읽음');
        await RUT.assertFails(F('t1').collection('labBoardPairs').get(), '번호 목록은 아무도 못 훑음');
        await RUT.assertFails(F('b2').doc('labBoardPairs/123456x').set({ uid: 'b2', createdAt: firebase.firestore.FieldValue.serverTimestamp(), expireAt: new Date(Date.now() + 3600000) }), '번호 모양');

        // 번호만 알아서는 스스로 승인 못 함 (익명은 labBoards 못 만듦), 다른 교사는 남의 수업으로 못 엶
        await RUT.assertFails(F('b1').doc('labBoards/b1').set({ owner: 't1', space: c.space, code: p.code, until: new Date(Date.now() + 3600000), createdAt: firebase.firestore.FieldValue.serverTimestamp(), expireAt: new Date(Date.now() + 86400000) }));
        assert.equal((await T2({ action: 'boardLink', space: c.space, code: p.code })).ok, false, '남의 수업으로는 연결 못 함');
        await RUT.assertFails(F('t1').doc('labBoards/b1').set({ owner: 't1', space: c.space, code: p.code, until: new Date(Date.now() + 20 * 3600000), createdAt: firebase.firestore.FieldValue.serverTimestamp(), expireAt: new Date(Date.now() + 86400000 * 2) }), '8시간 넘게는 안 됨');
        await RUT.assertFails(F('t1').doc('labBoards/b2').set({ owner: 't1', space: c.space, code: p.code, until: new Date(Date.now() + 3600000), createdAt: firebase.firestore.FieldValue.serverTimestamp(), expireAt: new Date(Date.now() + 86400000) }), '번호와 다른 칠판은 안 됨');
        assert.equal((await T1({ action: 'boardLink', space: c.space, code: '000000' })).ok, false, '없는 번호');

        // ② 주인 교사 승인
        const L = await T1({ action: 'boardLink', space: c.space, code: p.code });
        assert.equal(L.ok, true, L.error); assert.equal(L.board, 'b1');
        const mine = await B1({ action: 'boardMine', code: p.code });
        assert.equal(mine.ok, true, mine.error); assert.equal(mine.space, c.space); assert.equal(mine.classCode, c.classCode);
        assert.equal((await T1({ action: 'boardMine' })).board, null, '교사 계정 자신은 칠판 아님');
        // 연결되면 번호 문서는 지워짐
        await RUT.assertSucceeds(F('t1').doc('labBoardPairs/' + p.code).get());
        assert.equal((await F('t1').doc('labBoardPairs/' + p.code).get()).exists, false, '번호 문서 지움');
        // 다른 교사가 같은 칠판을 빼앗지 못함
        await RUT.assertFails(F('t2').doc('labBoards/b1').set({ owner: 't2', space: o.space, code: p.code, until: new Date(Date.now() + 3600000), createdAt: firebase.firestore.FieldValue.serverTimestamp(), expireAt: new Date(Date.now() + 86400000) }));

        // ③ 칠판이 할 수 있는 일
        const st = await B1({ action: 'classStatus', space: c.space });
        assert.equal(st.ok, true, st.error); assert.equal(st.students.length, 1, '진행 읽음');
        assert.equal((await B1({ action: 'classStage', space: c.space, stage: 3 })).ok, true, '단계 열기');
        const ls = await B1({ action: 'classLesson', space: c.space, lesson: { on: true, stage: 'purpose', i: 0, key: 'ml-look' } });
        assert.equal(ls.ok, true, ls.error);
        assert.equal((await B1({ action: 'answerList', space: c.space, key: 'my-ml-look' })).ok, true, '응답 모음 읽음');
        assert.equal((await B1({ action: 'classExport', space: c.space, live: true })).ok, true, '발표 보기 실시간 모음');
        assert.equal((await B1({ action: 'classDone', space: c.space, done: true })).ok, true, '수업 마치기');
        assert.equal((await B1({ action: 'classDone', space: c.space, done: false })).ok, true);
        // 못 하는 일
        assert.equal((await B1({ action: 'classStatus', space: c2.space })).ok, false, '연결 안 된 다른 수업');
        await RUT.assertFails(F('b1').collection('labClasses/' + c2.space + '/progress').get(), '다른 수업 진행');
        await RUT.assertFails(F('b1').doc('labClasses/' + c2.space).update({ stage: 2 }), '다른 수업 단계');
        await RUT.assertFails(F('b1').doc('labClasses/' + c.space).update({ setup: { a: 1 } }), '행사 설정은 주인만');
        await RUT.assertFails(F('b1').doc('labClasses/' + c.space).update({ groups: [] }), '조 바꾸기 불가');
        await RUT.assertFails(F('b1').doc('labClasses/' + c.space).delete(), '지우기 불가');
        assert.equal((await B1({ action: 'deleteClass', space: c.space })).ok, false, '수업 지우기 불가');
        assert.equal((await B1({ action: 'myClasses' })).ok, false, '내 수업 목록 불가');
        await RUT.assertFails(F('b1').collection('labClasses/' + c.space + '/reports').get(), '보고서 못 읽음');
        await RUT.assertFails(F('b1').collection('labClasses/' + c.space + '/aiAsk').get(), 'AI 질문 못 읽음');
        await RUT.assertFails(F('b1').collection('labClasses/' + c.space + '/media').get(), '사진 못 읽음');
        await RUT.assertFails(F('b1').collection('labBoards').get(), '칠판 목록 못 봄');
        // 선생님이 고친 설명 자료: 연결한 선생님 것만 읽음
        await F('t1').doc('lessonEdits/t1/exps/malus').set({ v: 1, exp: 'malus', stages: {}, updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
        await F('t2').doc('lessonEdits/t2/exps/malus').set({ v: 1, exp: 'malus', stages: {}, updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
        const ed = await B1({ action: 'lessonEditGet', exp: 'malus' });
        assert.equal(ed.ok, true, ed.error); assert.ok(ed.edit, '연결한 선생님이 고친 자료');
        await RUT.assertFails(F('b1').doc('lessonEdits/t2/exps/malus').get(), '다른 선생님 자료');
        await RUT.assertFails(F('b1').doc('lessonEdits/t1/exps/malus').set({ v: 1, exp: 'malus', stages: {}, updatedAt: firebase.firestore.FieldValue.serverTimestamp() }), '고치기 불가');
        await RUT.assertFails(F('s1').doc('lessonEdits/t1/exps/malus').get(), '학생은 못 읽음');

        // 선생님: 목록·다른 수업으로 바꾸기·끊기
        const bl = await T1({ action: 'boardList' });
        assert.equal(bl.ok, true, bl.error); assert.deepEqual(bl.boards.map(b => b.board), ['b1']);
        assert.equal((await T2({ action: 'boardList' })).boards.length, 0);
        assert.equal((await T1({ action: 'boardLink', space: c2.space, board: 'b1' })).ok, true, '번호 없이 다른 수업으로');
        assert.equal((await B1({ action: 'boardMine' })).space, c2.space);
        assert.equal((await B1({ action: 'classStatus', space: c.space })).ok, false, '앞 수업은 이제 못 봄');
        assert.equal((await T2({ action: 'boardEnd', board: 'b1' })).ok, false, '남의 칠판 끊기 불가');
        assert.equal((await T1({ action: 'boardEnd', board: 'b1' })).ok, true);
        assert.equal((await B1({ action: 'boardMine' })).board, null, '끊은 뒤 칠판은 빈 화면');
        assert.equal((await B1({ action: 'classStatus', space: c2.space })).ok, false);

        // 연수 수업에 연결하면 함께 만든 로켓 · 플랑크 수업도 봄 (2026-12-24), 그 밖의 수업 · 남의 수업은 여전히 막힘
        const tr = await T1({ action: 'createClass', ban: 1, nStudents: 4, groupSize: 2, exp: 'training' });
        assert.equal(tr.ok, true, tr.error);
        const sp = e => tr.also.filter(x => x.exp === e)[0].space, p4 = await B1({ action: 'boardStart' });
        assert.equal((await T1({ action: 'boardLink', space: tr.space, code: p4.code })).ok, true);
        assert.equal((await B1({ action: 'boardMine' })).space, tr.space);
        for (const e of ['planck', 'vrocket']) {
            assert.equal((await B1({ action: 'boardMine', visit: e })).space, sp(e), e);
            assert.equal((await B1({ action: 'classStatus', space: sp(e) })).ok, true, e + ' 진행 읽음');
            assert.equal((await B1({ action: 'classStage', space: sp(e), stage: 2 })).ok, true, e + ' 단계 열기');
        }
        const lv = await B1({ action: 'classLesson', space: sp('planck'), lesson: { on: true, stage: 'purpose', i: 0, key: 'pk-look' } });
        assert.equal(lv.ok, true, lv.error);
        assert.equal((await B1({ action: 'boardMine', visit: 'malus' })).board, null, '함께 만들지 않은 실험');
        assert.equal((await B1({ action: 'classStatus', space: c2.space })).ok, false);
        await RUT.assertFails(F('b1').collection('labClasses/' + c2.space + '/progress').get(), '같은 선생님의 다른 수업');
        await RUT.assertFails(F('b1').doc('labClasses/' + sp('planck')).update({ setup: { a: 1 } }), '설정은 주인만');
        await RUT.assertFails(F('b1').doc('labClasses/' + sp('planck')).delete(), '지우기 불가');
        // 다른 선생님의 수업을 '함께 만든 수업'으로 적어 넣어도 그 수업은 못 봄
        await env.withSecurityRulesDisabled(async a => { await a.firestore().doc('labClasses/' + tr.space).update({ setup: { visits: { planck: { c: o.classCode, s: o.space } } } }); });
        await RUT.assertFails(F('b1').collection('labClasses/' + o.space + '/progress').get(), '남의 수업 진행');
        await RUT.assertFails(F('b1').doc('labClasses/' + o.space).update({ stage: 2 }), '남의 수업 단계');
        assert.equal((await T1({ action: 'boardEnd', board: 'b1' })).ok, true);

        // 시간 지난 연결은 막힘 (규칙의 until)
        const p2 = await B2({ action: 'boardStart' });
        await env.withSecurityRulesDisabled(async a => { await a.firestore().doc('labBoards/b2').set({ owner: 't1', space: c.space, code: p2.code, until: new Date(Date.now() - 60000), createdAt: new Date(), expireAt: new Date(Date.now() + 86400000) }); });
        await RUT.assertFails(F('b2').collection('labClasses/' + c.space + '/progress').get(), '시간 지남');
        assert.equal((await B2({ action: 'boardMine' })).board, null);
        // 칠판 스스로 끊기
        assert.equal((await B2({ action: 'boardEnd', code: p2.code })).ok, true);
        // 10분 지난 번호로는 승인 못 함
        const p3 = await B2({ action: 'boardStart' });
        await env.withSecurityRulesDisabled(async a => { await a.firestore().doc('labBoardPairs/' + p3.code).update({ createdAt: new Date(Date.now() - 11 * 60000) }); });
        assert.equal((await T1({ action: 'boardLink', space: c.space, code: p3.code })).ok, false, '10분 지난 번호');
    } finally { await env.cleanup(); }
});
