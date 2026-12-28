// 수업 연결(교사 구글 로그인, 학생 로그인 없이): 조 나누기·코드·학생 링크·진행 요약, 그리고 저장소(js/lab-store.js, 가짜 메모리 DB)의 수업·진행
const test = require('node:test');
const assert = require('node:assert/strict');
const CC = require('../js/class-cloud.js');
const PD = require('../js/pendulum-cloud.js');
const { loadLabStore } = require('./fake-lab-store.cjs');

test('조 나누기: 인원을 고르게 (26명·4명 → 4·4·4·4·4·3·3), 저장소와 같음', async () => {
    assert.deepEqual(CC.splitGroups(26, 4), [4, 4, 4, 4, 4, 3, 3]);
    assert.deepEqual(CC.splitGroups(24, 4), [4, 4, 4, 4, 4, 4]);
    assert.deepEqual(CC.splitGroups(5, 4), [3, 2]);
    assert.deepEqual(CC.splitGroups(1, 4), [1]);
    assert.deepEqual(CC.splitGroups(0, 4), []);
    assert.deepEqual(CC.splitGroups(30, 11), []);
    const app = loadLabStore();
    for (const [n, g] of [[26, 4], [7, 4], [30, 6], [13, 3], [1, 1]]) {
        const r = await app.post({ action: 'createClass', ban: 2, nStudents: n, groupSize: g, exp: 'planck' });
        assert.deepEqual(r.groups.map(x => x.size), CC.splitGroups(n, g), n + '/' + g);
    }
    for (let n = 1; n <= 60; n++) for (let g = 1; g <= 10; g++) {
        const a = CC.splitGroups(n, g);
        assert.equal(a.reduce((x, y) => x + y, 0), n);
        assert.ok(Math.max(...a) <= g && Math.max(...a) - Math.min(...a) <= 1);
    }
});

test('수업 코드·학생 링크·주소 읽기', () => {
    assert.ok(CC.isClassCode('2-4821'));
    for (const bad of ['', '2-482', '2-3-4821', 'a-4821', '123-4821']) assert.equal(CC.isClassCode(bad), false, bad);
    assert.equal(CC.normalizeClass(' ２ – ４８２１ '), '2-4821');
    assert.equal(CC.studentUrl('https://x.web.app/', 'planck', '2-4821', 'AKfyc_abcdefghijklmnopqrstuv'),
        'https://x.web.app/projects/planck-led.html?c=2-4821&s=AKfyc_abcdefghijklmnopqrstuv');
    assert.equal(CC.studentUrl('https://x.web.app', 'planck', '2-4821', ''), 'https://x.web.app/projects/planck-led.html?c=2-4821');
    assert.equal(CC.studentUrl('https://x', 'nope', '2-4821'), '');
    assert.equal(CC.readClassParam('?c=2-4821&s=abc'), '2-4821');
    assert.equal(CC.readClassParam('?s=abc&c=2%2D4821'), '2-4821');
    assert.equal(CC.readClassParam('?c=<script>'), '');
    assert.equal(CC.readClassParam(''), '');
});

test('진행 요약: 들어옴·활동 중·쉬는 중(5분)·측정값 보낸 조', () => {
    const now = '2026-11-16T01:00:00.000Z';
    const st = {
        exp: 'planck', now,
        groups: [{ jo: 1, code: '2-1-4821', size: 2 }, { jo: 2, code: '2-2-4821', size: 2 }],
        students: [
            { jo: 1, num: 1, step: 'data', points: 4, submitted: true, lastSeen: '2026-11-16T00:59:30.000Z' },
            { jo: 1, num: 2, step: 'theory', points: 0, submitted: false, lastSeen: '2026-11-16T00:50:00.000Z' },
            { jo: 2, num: 1, step: 'result', points: 8, submitted: false, lastSeen: '2026-11-16T00:58:00.000Z' }
        ],
        submissions: [{ code: '2-1-4821', rows: 3, leds: ['빨강'] }, { code: '2-2-4821', rows: 0, leds: [] }]
    };
    const s = CC.summarize(st);
    assert.deepEqual([s.total, s.joined, s.active, s.idle, s.submittedGroups], [4, 3, 2, 1, 1]);
    assert.equal(s.groups[0].members[1].state.cls, 'idle');
    assert.equal(s.groups[1].members[1].state.cls, 'none');
    assert.equal(CC.agoText(s.groups[0].members[0].state.ago), '30초 전');
    assert.equal(CC.agoText(s.groups[1].members[0].state.ago), '2분 전');
    assert.equal(CC.stepName('planck', 'data'), '5 데이터');
});

test('저장소: 수업 만들기 → 수업 코드·조 코드·수업 공간, 학생용 정보에는 주인 정보 없음', async () => {
    const app = loadLabStore();
    const r = await app.post({ action: 'createClass', ban: 2, nStudents: 26, groupSize: 4, exp: 'planck' });
    assert.equal(r.ok, true, r.error);
    assert.match(r.classCode, /^2-\d{4}$/);
    const four = r.classCode.split('-')[1];
    assert.deepEqual(r.groups.map(g => g.code), [1, 2, 3, 4, 5, 6, 7].map(j => '2-' + j + '-' + four));
    r.groups.forEach(g => assert.ok(PD.isGroupCode(g.code)));
    assert.match(r.space, /^c[a-z0-9]{23}$/);
    const j = await app.post({ action: 'joinInfo', class: r.classCode }, {});
    assert.equal(j.ok, true, j.error);
    assert.deepEqual(j.groups, r.groups);
    assert.ok(!JSON.stringify(j).includes('teacher-1'), '학생용 정보에 선생님 uid 없음');
    assert.match((await app.post({ action: 'joinInfo', class: '2-3-4821' }, {})).error, /형식/);
});

test('저장소: 수업 만들기 값 검사', async () => {
    const app = loadLabStore();
    const bad = async o => (await app.post(Object.assign({ action: 'createClass', ban: 2, nStudents: 20, groupSize: 4, exp: 'planck' }, o))).error;
    assert.match(await bad({ ban: 0 }), /반/);
    assert.match(await bad({ nStudents: 61 }), /학생 수/);
    assert.match(await bad({ groupSize: 0 }), /조별 인원/);
    assert.match(await bad({ exp: 'nope' }), /수업 연결을 쓸 수 없음/);
    assert.equal((await app.post({ action: 'createClass', ban: 2, nStudents: 8, groupSize: 4, exp: 'custom:abcDEF_12' })).ok, true);
});

test('저장소: 학생 신호는 조·번호마다 하나, 없는 자리는 거절, 진행 요약까지', async () => {
    const app = loadLabStore();
    const c = await app.post({ action: 'createClass', ban: 3, nStudents: 7, groupSize: 4, exp: 'planck' });   // 4·3
    const STU = { uid: 'stu-1', anonymous: true };
    const beat = o => app.post(Object.assign({ action: 'heartbeat', class: c.classCode, space: c.space, jo: 1, num: 2, step: 'data', points: 4, submitted: false, device: 'nab12cd' }, o), STU);
    assert.equal((await beat({})).ok, true);
    assert.equal((await beat({ step: 'result', points: 9, submitted: true })).ok, true);
    assert.equal((await beat({ jo: 2, num: 3 })).ok, true);
    assert.match((await beat({ jo: 2, num: 4 })).error, /없는 조·번호/);
    assert.equal(app.progress().length, 2, '같은 자리는 고쳐 씀');
    const st = await app.post({ action: 'classStatus', class: c.classCode, space: c.space });
    assert.equal(st.ok, true, st.error);
    const sum = CC.summarize(st);
    assert.equal(sum.joined, 2);
});

// 교사 연수의 체험 장 key (전자칠판 js/class-teacher.js · 참가자 화면 js/training.js · 흐름 점검 js/lesson-flow.js 가 모두 이 풀이를 씀)
test('체험 장 key: tr-go-<실험>[-<단계>][-<숫자>] → { exp, step }, 끝의 숫자는 같은 수업 · 단계를 여는 또 다른 장', () => {
    assert.deepEqual(CC.visitKey('tr-go-vrocket'), { exp: 'vrocket', step: '' });
    assert.deepEqual(CC.visitKey('tr-go-planck-conclusion'), { exp: 'planck', step: 'conclusion' });
    assert.deepEqual(CC.visitKey('tr-go-planck-2'), { exp: 'planck', step: '' }, '3교시에 같은 수업을 이어서 여는 장');
    assert.deepEqual(CC.visitKey('tr-go-vrocket-conclusion-2'), { exp: 'vrocket', step: 'conclusion' }, '7. 결론을 여는 둘째 장');
    assert.deepEqual(CC.visitKey('tr-go-planck-step2'), { exp: 'planck', step: 'step2' }, '글자로 시작하면 단계 이름');
    ['', null, undefined, 'tr-go-', 'tr-go', 'my-tr-ai', 'tr-desk-grade', 'tr-go-planck-', 'tr-go-planck-conclusion-2-3', 'tr-go-Planck', 'x-tr-go-planck'].forEach(k => assert.equal(CC.visitKey(k), null, String(k)));
    // 연수 설명 장의 체험 장은 모두 함께 만드는 수업(EXPS.training.visits)과 그 수업에 있는 단계만 가리킴
    const { lesson } = require('../js/lesson-content/training.js');
    const keys = [].concat(...Object.keys(lesson.stages).map(g => lesson.stages[g])).map(x => x.key).filter(k => /^tr-go-/.test(k || ''));
    assert.ok(keys.length >= 4);
    keys.forEach(k => {
        const v = CC.visitKey(k);
        assert.ok(v && CC.EXPS.training.visits.indexOf(v.exp) >= 0, k);
        if (v.step) assert.ok(CC.gateSteps(v.exp).indexOf(v.step) >= 0, k + ' 의 단계');
    });
    assert.equal(new Set(keys).size, keys.length, 'key 는 장마다 다름 (같으면 참가자 화면이 다시 열리지 않음)');
});

test('요청 도우미: 예전 시트 주소는 쓰지 않고 안내만', async () => {
    const r = await CC.joinInfo('https://script.google.com/macros/s/AKfycbx_abcdefghijklmnopqrstuvwxyz/exec', '2-4821');
    assert.equal(r.ok, false);
    assert.equal(r.legacy, true);
    assert.match(r.error, /새 QR/);
    assert.equal(typeof CC.update, 'undefined', '서버 업데이트 기능은 없앰');
    assert.equal(typeof CC.claimAdmin, 'undefined');
});

test('블록 실험(custom:blk_*): 실험 정보·학생 링크·커스텀 배포 주소·수업 만들기', async () => {
    assert.equal(CC.blockExpId('vrocket-blocks'), 'custom:blk_vrocket-blocks');
    assert.equal(CC.blockExpId('custom:blk_my_lab'), 'custom:blk_my_lab');
    assert.equal(CC.blockExpId('  한글!!  '), 'custom:blk_block');
    assert.equal(CC.isBlockExp('custom:blk_vrocket-blocks'), true);
    assert.equal(CC.isBlockExp('custom:abc123'), false);
    assert.equal(CC.isBlockExp('planck'), false);

    const info = CC.expInfo('custom:blk_vrocket-blocks');
    assert.equal(info.icon, '🧩');
    assert.equal(info.block, true);
    assert.equal(info.page, 'projects/block-lab.html?exp=vrocket-blocks');
    assert.equal(
        CC.studentUrl('https://aks-sci-lab.web.app', 'custom:blk_vrocket-blocks', '2-4821', 'c12345678901234567890123'),
        'https://aks-sci-lab.web.app/projects/block-lab.html?exp=vrocket-blocks&c=2-4821&s=c12345678901234567890123'
    );

    assert.equal(
        CC.customStudentUrl('https://teacher.github.io/my-lab.html#top', '2-4821', 'c12345678901234567890123'),
        'https://teacher.github.io/my-lab.html?c=2-4821&s=c12345678901234567890123'
    );
    assert.equal(CC.customStudentUrl('javascript:alert(1)', '2-4821', 'c1234'), '');
    assert.equal(CC.customStudentUrl('http://evil.example.com/a.html', '2-4821', 'c1234'), '');

    const app = loadLabStore();
    const c = await app.post({ action: 'createClass', ban: 1, nStudents: 12, groupSize: 3, exp: 'custom:blk_vrocket-blocks' });
    assert.equal(c.ok, true, c.error);
    assert.equal(c.exp, 'custom:blk_vrocket-blocks');
});

