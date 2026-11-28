// Firestore 규칙 — 팀 자리를 새 폰에 넘기기 (필름통 로켓 6차 상 1, js/lab-store.js teamRelease·teamJoin)
//  ① 주인 교사만 자리를 풂(uid → '') ② 풀린 자리는 같은 이름으로 들어온 폰이 자기 uid 로 잡음 ③ 이름·key·조 번호는 못 바꿈
//  ④ 다른 팀 폰·남의 교사는 풀지 못함 ⑤ 넘겨 받은 폰만 그 팀 줄을 씀, 예전 폰은 못 씀
//  (통합 관리 점검) 빈 자리인 동안 아무도 팀 줄·사진을 못 씀 · 새 폰은 그 팀 사진·하트비트를 고쳐 씀 · 이미 잡힌 자리는 주인 교사 말고 못 바꿈 · 수업 지우기에 풀린 자리도 지워짐
// 실행: FIRESTORE_EMULATOR_HOST 가 있고 @firebase/rules-unit-testing·firebase 를 찾을 수 있을 때만 (없으면 건너뜀)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const LabStore = require('../js/lab-store.js');

let RUT = null, firebase = null;
try { RUT = require('@firebase/rules-unit-testing'); firebase = require('firebase/compat/app'); require('firebase/compat/firestore'); } catch (e) { RUT = null; }
const HOST = process.env.FIRESTORE_EMULATOR_HOST;
const skip = (!HOST && 'FIRESTORE_EMULATOR_HOST 없음') || (!RUT && '@firebase/rules-unit-testing 없음');

test('규칙: 팀 자리 넘기기 (에뮬레이터)', { skip, timeout: 120000 }, async () => {
    const [host, port] = HOST.split(':');
    const env = await RUT.initializeTestEnvironment({ projectId: 'demo-handover-' + Date.now(), firestore: { host, port: Number(port), rules: fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8') } });
    const ctxs = {};
    const ctx = (uid, provider) => {
        if (ctxs[uid]) return ctxs[uid];
        const c = env.authenticatedContext(uid, { firebase: { sign_in_provider: provider } });
        let fsx = null;
        return (ctxs[uid] = { firestore: () => fsx || (fsx = c.firestore()) });
    };
    const store = c => { const fsx = c.firestore(); return LabStore.firestoreDb({ firestore: () => fsx, raw: firebase.default || firebase }); };
    const as = (c, auth) => { const core = LabStore.core(store(c)); return body => core.handle(body, auth); };
    const T1 = as(ctx('t1', 'google.com'), { uid: 't1', google: true });
    const T2 = as(ctx('t2', 'google.com'), { uid: 't2', google: true });
    const S1 = as(ctx('s1', 'anonymous'), { uid: 's1' });
    const S2 = as(ctx('s2', 'anonymous'), { uid: 's2' });
    const S3 = as(ctx('s3', 'anonymous'), { uid: 's3' });
    const fsOf = uid => ctx(uid, uid[0] === 't' ? 'google.com' : 'anonymous').firestore();
    try {
        const c = await T1({ action: 'createClass', ban: 4, mode: 'team', nTeams: 3, exp: 'rocket' });
        assert.equal(c.ok, true, c.error);
        const a = await S1({ action: 'teamJoin', space: c.space, name: '별빛 가족', device: 'pabc111' });
        assert.equal(a.ok, true, a.error); assert.equal(a.jo, 1);
        const b = await S3({ action: 'teamJoin', space: c.space, name: '달님 가족', device: 'pabc333' });
        assert.equal(b.ok, true, b.error);
        const PHOTO = 'data:image/jpeg;base64,' + 'A'.repeat(5000);
        assert.equal((await S1({ action: 'mediaSave', space: c.space, jo: 1, part: 't1', kind: 'photo', data: PHOTO })).ok, true, '예전 폰이 찍은 도전 사진');
        const sv = await S1({ action: 'save', exp: 'rocket', group: a.group, space: c.space, id: 'pabc111-team', title: '별빛 가족', n: 3, summary: { '팀 점수': 20 }, data: '{"v":1}', device: 'pabc111', sentAt: new Date().toISOString() });
        assert.equal(sv.ok, true, sv.error);
        const teamDoc = 'labClasses/' + c.space + '/teams/1';

        // 새 폰(s2): 같은 이름은 막힘 + 선생님께 말하라는 안내
        const blocked = await S2({ action: 'teamJoin', space: c.space, name: '별빛 가족', device: 'pabc222' });
        assert.equal(blocked.ok, false); assert.equal(blocked.sameName, true); assert.match(blocked.error, /선생님께 팀 이름을 말해요/);
        // ④ 다른 팀 폰·남의 교사·학생은 자리를 풀지 못함
        await RUT.assertFails(fsOf('s3').doc(teamDoc).update({ uid: '', device: '' }));
        await RUT.assertFails(fsOf('s2').doc(teamDoc).update({ uid: '', device: '' }));
        assert.equal((await T2({ action: 'teamRelease', space: c.space, jo: 1 })).ok, false);
        // 주인 교사도 이름·key 는 못 바꿈, uid 를 남의 것으로 바꾸지도 못함
        await RUT.assertFails(fsOf('t1').doc(teamDoc).update({ uid: '', name: '바꾼 이름' }));
        await RUT.assertFails(fsOf('t1').doc(teamDoc).update({ uid: 's2' }));
        // ① 주인 교사가 자리를 풂
        const r = await T1({ action: 'teamRelease', space: c.space, jo: 1 });
        assert.equal(r.ok, true, r.error); assert.equal(r.name, '별빛 가족');
        // 빈 자리(uid '')인 동안: 아무도(예전 폰·다른 팀·새 폰) 그 팀 줄·사진을 못 씀 — 빈칸이 '누구나' 로 통하지 않음
        for (const [who, dev] of [[S1, 'pabc111'], [S2, 'pabc222'], [S3, 'pabc333']]) {
            assert.equal((await who({ action: 'save', exp: 'rocket', group: a.group, space: c.space, id: dev + '-team', title: '별빛 가족', n: 4, summary: {}, data: '{}', device: dev, sentAt: new Date().toISOString() })).ok, false, dev + ' 빈 자리 줄 쓰기');
            assert.equal((await who({ action: 'mediaSave', space: c.space, jo: 1, part: 't1', kind: 'photo', data: PHOTO })).ok, false, dev + ' 빈 자리 사진');
        }
        // 이미 잡힌 다른 팀 자리(달님, uid s3)는 주인 교사 말고 아무도 못 바꿈
        await RUT.assertFails(fsOf('s2').doc('labClasses/' + c.space + '/teams/2').update({ uid: 's2' }));
        await RUT.assertFails(fsOf('s2').doc('labClasses/' + c.space + '/teams/2').update({ uid: '' }));
        // ③ 풀린 자리: 이름·key 는 아무도 못 바꿈
        await RUT.assertFails(fsOf('s2').doc(teamDoc).update({ uid: 's2', key: 'other' }));
        await RUT.assertFails(fsOf('s2').doc(teamDoc).update({ uid: 's3' }));   // 남의 uid 로는 못 잡음
        // ② 같은 이름으로 들어온 새 폰이 그 자리(조 1)를 잡고, 예전 팀 줄을 이어 받음
        const t = await S2({ action: 'teamJoin', space: c.space, name: '별빛 가족', device: 'pabc222' });
        assert.equal(t.ok, true, t.error); assert.equal(t.takeover, true); assert.equal(t.jo, 1);
        assert.equal(t.prev && t.prev.data, '{"v":1}');
        // 이미 잡힌 자리는 다른 폰이 다시 못 잡음
        await RUT.assertFails(fsOf('s3').doc(teamDoc).update({ uid: 's3' }));
        // ⑤ 새 폰은 그 팀 줄을 씀, 예전 폰(s1)은 못 씀
        assert.equal((await S2({ action: 'save', exp: 'rocket', group: a.group, space: c.space, id: 'pabc222-team', title: '별빛 가족', n: 4, summary: { '팀 점수': 25 }, data: '{"v":1}', device: 'pabc222', sentAt: new Date().toISOString() })).ok, true);
        assert.equal((await S1({ action: 'save', exp: 'rocket', group: a.group, space: c.space, id: 'pabc111-team', title: '별빛 가족', n: 4, summary: { '팀 점수': 30 }, data: '{"v":1}', device: 'pabc111', sentAt: new Date().toISOString() })).ok, false);
        // 새 폰은 그 팀 도전 사진(문서 안에 예전 uid 가 있어도)·하트비트를 고쳐 씀, 예전 폰은 사진 못 씀
        assert.equal((await S2({ action: 'mediaSave', space: c.space, jo: 1, part: 't1', kind: 'photo', data: PHOTO.replace(/A{10}$/, 'BBBBBBBBBB') })).ok, true, '새 폰 사진 고쳐 쓰기');
        assert.equal((await S1({ action: 'mediaSave', space: c.space, jo: 1, part: 't1', kind: 'photo', data: PHOTO })).ok, false, '예전 폰 사진 막힘');
        assert.equal((await S1({ action: 'heartbeat', class: c.classCode, space: c.space, jo: 1, num: 1, step: 't1', points: 1, submitted: false, device: 'pabc111' })).ok, true, '(예전 폰의 하트비트)');
        assert.equal((await S2({ action: 'heartbeat', class: c.classCode, space: c.space, jo: 1, num: 1, step: 't2', points: 4, submitted: false, device: 'pabc222' })).ok, true, '새 폰 하트비트 고쳐 쓰기');
        // 예전 폰이 다시 들어오려 하면 같은 이름 안내 (자리는 새 폰 것)
        assert.equal((await S1({ action: 'teamJoin', space: c.space, name: '별빛 가족', device: 'pabc111' })).sameName, true);
        // 수업 지우기: 풀었다 다시 잡은 자리도 함께 지워짐 (정리 작업은 expireAt 그대로라 같은 기준)
        assert.equal((await T1({ action: 'teamRelease', space: c.space, jo: 2 })).ok, true);
        let t2 = null; await env.withSecurityRulesDisabled(async x => { t2 = (await x.firestore().doc('labClasses/' + c.space + '/teams/2').get()).data(); });
        assert.ok(t2.expireAt && t2.uid === '', '풀린 자리도 expireAt 그대로');
        assert.equal((await T1({ action: 'deleteClass', space: c.space })).ok, true);
        let left = -1; await env.withSecurityRulesDisabled(async x => { left = (await x.firestore().collection('labClasses/' + c.space + '/teams').get()).size; });
        assert.equal(left, 0, '수업 지우기에 팀 자리 모두 지워짐');
    } finally {
        await env.cleanup();
    }
});
