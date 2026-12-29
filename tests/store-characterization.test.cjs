// 저장소 지금 동작 기준 (리빌딩 2단계 ② 저장소 나누기의 바탕)
// 정해진 요청 줄을 js/lab-store.js 의 core(메모리 DB)에 차례로 넣고, 답 하나하나와 마지막에 저장된 문서가
// 기록(tests/fixtures/store/characterization.json)과 한 글자도 다르지 않은지 본다.
// 저장소를 여러 파일로 나눌 때(몸통을 그대로 옮김) '바깥에서 보는 답이 그대로'임을 보이는 기준이다.
//   - 시각은 고정 시계(부를 때마다 1초씩), 무작위 값은 씨앗이 정해진 난수 → 몇 번을 돌려도 같은 답
//   - 저장소가 받는 요청(action)은 모두 이 줄에 한 번 이상 성공하는 모습으로 들어 있어야 한다(맨 아래 시험)
//   - 2026-12-16 에 core 안의 이름 있는 함수 132개를 하나씩 '처음에 오류를 던지게' 바꿔 보니 132개 모두 이 시험이 잡았다
//     (요청 줄이 모든 함수를 지나감). 글자 수 · 개수 같은 한도의 경계값은 다 넣지 않았다 — 그것은 요청별 시험이 본다.
// 일부러 동작을 바꿨거나 새 요청을 만들었으면: 아래 줄에 걸음을 더한 뒤
//   STORE_FIXTURE_WRITE=1 node --test tests/store-characterization.test.cjs
// 로 기록을 다시 쓰고, PR 에 무엇이 왜 달라졌는지 적는다(기록 파일의 바뀐 줄이 곧 바뀐 동작).
// 다른 PR 과 기록 파일이 겹치면(둘 다 저장소 동작을 바꿈) main 을 합친 뒤 위 명령으로 다시 쓰면 된다.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const LabStore = require('../js/lab-store.js');

const FIXTURE = path.join(__dirname, 'fixtures', 'store', 'characterization.json');
const SOURCE = path.join(__dirname, '..', 'js', 'lab-store.js');

// 요청을 보내는 사람들 (auth). 선생님은 구글 로그인, 학생 · 전자칠판은 익명 로그인
const WHO = {
    T1: { uid: 'teacher-1', google: true, teacher: true },
    T2: { uid: 'teacher-2', google: true, teacher: true },
    S1: { uid: 'anon-1' }, S2: { uid: 'anon-2' }, S3: { uid: 'anon-3' },
    B1: { uid: 'board-1' },
    ADMIN: { admin: true },
    NONE: {}
};
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const GIF = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const JPG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

const plain = v => JSON.parse(JSON.stringify(v === undefined ? null : v));

// 씨앗이 정해진 난수 (mulberry32). 저장소는 공간 번호를 crypto.getRandomValues 로, 수업 코드 · 연결 번호를 Math.random 으로 만든다
function seeded(seed) {
    let a = seed >>> 0;
    return function () {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// 정해진 요청 줄을 처음부터 끝까지 돌려 { steps: [{ who, body, result }], docs: 마지막 저장 내용 } 을 돌려준다
async function runScript() {
    const rand = seeded(20261215);
    const fill = function (arr) { for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(rand() * 256); return arr; };
    const realRandom = Math.random, cryptoObj = globalThis.crypto;
    const hadOwn = cryptoObj && Object.prototype.hasOwnProperty.call(cryptoObj, 'getRandomValues');
    Math.random = rand;
    if (cryptoObj) cryptoObj.getRandomValues = fill;
    else Object.defineProperty(globalThis, 'crypto', { value: { getRandomValues: fill }, configurable: true, writable: true });   // 전역 crypto 가 없는 Node 에서도 같은 난수
    try {
        let t = Date.UTC(2026, 11, 10, 1, 0, 0);
        const db = LabStore.memoryDb({ now: () => new Date(t += 1000) });
        const core = LabStore.core(db);
        const steps = [];
        const ask = async (who, body) => {
            const sent = plain(body);
            const result = plain(await core.handle(body, WHO[who]));
            steps.push({ who, body: sent, result });
            return result;
        };
        await script(ask);
        return { steps, docs: plain(db.dump()) };
    } finally {
        Math.random = realRandom;
        if (!cryptoObj) delete globalThis.crypto;
        else if (!hadOwn) delete cryptoObj.getRandomValues;
    }
}

// ---- 요청 줄: 한 수업이 처음부터 끝까지 가며 저장소의 모든 요청을 쓴다 ----
async function script(ask) {
    await ask('NONE', { action: 'ping' });
    await ask('S1', { action: 'nope' });

    // (1) 수업 없이 조 코드만으로: 진자 · 플랑크 · 공용 저장 형식
    await ask('S1', { action: 'save', id: 'mtest000001', group: '1-1-0001', L: 1, nPeriods: 10, T_mean: 2.0, T_std: 0.01, raw: ['P1|1|1', 'P2|2|1'] });
    await ask('S1', { action: 'save', id: 'mtest000002', group: '1-1-0001', L: 0.5, nPeriods: 10, T_mean: 1.42, raw: [] });
    await ask('S1', { action: 'save', id: 'bad id', group: '1-1-0001', L: 1, nPeriods: 10, T_mean: 2.0 });
    await ask('S2', { action: 'list', group: '1-1-0001' });
    await ask('S2', { action: 'raw', group: '1-1-0001', id: 'mtest000001' });
    await ask('S2', { action: 'raw', group: '1-1-0001', id: 'mnone000009' });
    await ask('S1', { action: 'save', exp: 'planck', group: '1-2-0002', id: 'pk-000001', device: 'nb01ab', led: '빨강', ledKey: 'red', lambda: 630, v0Current: 1.82, v0Glow: 1.75, nIV: 3, nGlow: 2,
        hCurrent: 6.5, errorPct: -1.9, r2: 0.99, hGlow: 6.3, curMode: 'current', iMin: 1, sentAt: '2026-12-10 10:00', iv: [[1.6, 0.1], [1.8, 2.5, 0.25, 100], [1.9, 8, null, 100, 1]], glow: [1.74, 1.76] });
    await ask('S1', { action: 'save', exp: 'planck', group: '1-2-0002', id: 'pk-000002', device: 'nb01ab', lambda: 630 });
    await ask('S1', { action: 'save', exp: 'planck', group: '1-2-0002', id: 'pk-000003', device: 'nb01ab', led: '파랑', lambda: 5000 });
    await ask('S1', { action: 'list', exp: 'planck', group: '1-2-0002' });
    await ask('S1', { action: 'save', exp: 'freefall', group: '1-3-0003', id: 'run-0001', device: 'nb01ab', title: '1회차', n: 12, data: { x: [1, 2, 3] }, summary: { 'g (m/s²)': 9.79, '점 수': 12 } });
    await ask('S1', { action: 'save', exp: 'heartrate', group: '1-3-0003', id: 'nabcd12-run1', device: 'nabcd12', title: '1회', n: 300, data: '{"v":1}', summary: { '심박수': 72 } });
    await ask('S1', { action: 'save', exp: 'nosuchexp', group: '1-3-0003', id: 'run-0002', device: 'nb01ab', title: 'x', n: 1, data: '{}' });
    await ask('S2', { action: 'list', exp: 'freefall', group: '1-3-0003' });
    await ask('S2', { action: 'list', exp: 'nosuchexp', group: '1-3-0003' });
    await ask('S2', { action: 'raw', exp: 'freefall', group: '1-3-0003', id: 'run-0001' });

    // (2) 수업 만들기 · 들어오기 · 자리 · 단계
    await ask('S1', { action: 'createClass', ban: 2, nStudents: 6, groupSize: 3, exp: 'malus' });
    await ask('T1', { action: 'createClass', ban: 2, nStudents: 6, groupSize: 3, exp: 'nosuchexp' });
    const c = await ask('T1', { action: 'createClass', ban: 2, nStudents: 6, groupSize: 3, exp: 'malus', aiLimit: 2, title: '2반 말루스' });
    const sp = c.space, g1 = c.groups[0].code, g2 = c.groups[1].code;
    await ask('T1', { action: 'myClasses' });
    await ask('T2', { action: 'myClasses' });
    await ask('S1', { action: 'joinInfo', class: c.classCode });
    await ask('S1', { action: 'joinInfo', space: sp });
    await ask('S1', { action: 'joinInfo', class: '9-9999' });
    await ask('S1', { action: 'classInfo', space: sp });
    await ask('S1', { action: 'heartbeat', class: c.classCode, space: sp, jo: 1, num: 1, name: '김하나' });
    await ask('S2', { action: 'heartbeat', class: c.classCode, space: sp, jo: 1, num: 2 });
    await ask('S3', { action: 'heartbeat', class: c.classCode, space: sp, jo: 2, num: 1 });
    await ask('S3', { action: 'heartbeat', class: c.classCode, space: sp, jo: 9, num: 1 });
    await ask('S2', { action: 'heartbeat', class: c.classCode, space: sp, jo: 1, num: 1 });
    await ask('S3', { action: 'leaveSeat', class: c.classCode, space: sp, jo: 2, num: 1 });
    await ask('S3', { action: 'heartbeat', class: c.classCode, space: sp, jo: 2, num: 2 });
    await ask('T1', { action: 'classStatus', space: sp });
    await ask('T2', { action: 'classStatus', space: sp });
    await ask('T1', { action: 'classStage', space: sp, stage: 3 });
    await ask('T2', { action: 'classStage', space: sp, stage: 5 });
    await ask('T1', { action: 'classSetup', space: sp, setup: { targetTime: 20 } });
    await ask('T1', { action: 'classLesson', space: sp, lesson: { on: true, i: 2, key: 'ml-purpose' } });
    await ask('T1', { action: 'classLesson', space: sp, lesson: { on: false } });
    await ask('S1', { action: 'classInfo', space: sp });

    // (3) 수업 안에서 측정값 보내기 · 목록
    await ask('S1', { action: 'save', exp: 'malus', space: sp, group: g1, class: c.classCode, id: 'pzz9999-r1', device: 'pzz9999', title: '1회차', n: 2, summary: { '점': 2 }, data: JSON.stringify({ v: 1, run: 1, pts: [{ a: 0, i: 100, t: 1 }, { a: 90, i: 3, t: 2 }] }) });
    await ask('S3', { action: 'save', exp: 'malus', space: sp, group: g2, class: c.classCode, id: 'pyy8888-r1', device: 'pyy8888', title: '1회차', n: 3, summary: { '점': 3 }, data: '{"v":1}' });
    await ask('S2', { action: 'list', exp: 'malus', space: sp, group: g1 });
    await ask('S2', { action: 'raw', exp: 'malus', space: sp, group: g1, id: 'pzz9999-r1' });
    await ask('T1', { action: 'classStatus', space: sp });
    await ask('T1', { action: 'classExport', space: sp });
    await ask('T2', { action: 'classExport', space: sp });

    // (4) 설명 장 응답
    await ask('S1', { action: 'answerSave', space: sp, jo: 1, num: 1, key: 'my-q1', choice: 2 });
    await ask('T1', { action: 'classLesson', space: sp, lesson: { on: true, stage: '1', i: 3, key: 'my-q1', mode: 'phone', q: { type: 'pick', text: '편광판을 돌리면?', choices: ['밝아진다', '어두워진다', '그대로'] } } });
    await ask('S1', { action: 'classInfo', space: sp });
    await ask('S1', { action: 'answerSave', space: sp, jo: 1, num: 1, key: 'my-q1', choice: 2 });
    await ask('S2', { action: 'answerSave', space: sp, jo: 1, num: 2, key: 'my-q1', choice: 1 });
    await ask('S3', { action: 'answerSave', space: sp, jo: 1, num: 1, key: 'my-q1', choice: 0 });
    await ask('S2', { action: 'answerSave', space: sp, jo: 1, num: 2, key: 'my-q1', choice: 9 });
    await ask('S1', { action: 'answerMine', space: sp, jo: 1, num: 1, key: 'my-q1' });
    await ask('S3', { action: 'answerMine', space: sp, jo: 1, num: 1, key: 'my-q1' });
    await ask('T1', { action: 'answerList', space: sp, key: 'my-q1' });
    await ask('T2', { action: 'answerList', space: sp, key: 'my-q1' });
    await ask('T1', { action: 'classLesson', space: sp, lesson: { on: true, stage: '1', i: 4, key: 'my-q2', reveal: true, q: { type: 'text', text: '왜 어두워질까?' } } });
    await ask('S2', { action: 'answerSave', space: sp, jo: 1, num: 2, key: 'my-q2', text: '빛의 세기가 줄어듦' });
    await ask('S2', { action: 'answerSave', space: sp, jo: 1, num: 2, key: 'my-q1', choice: 0 });
    await ask('T1', { action: 'answerList', space: sp, key: 'my-q2' });
    await ask('T1', { action: 'classStatus', space: sp });
    await ask('T1', { action: 'classLesson', space: sp, lesson: { on: false } });

    // (5) 보고서 AI 질문 · 보고서 · 채점 · AI 디펜스
    const q = await ask('S1', { action: 'aiAsk', space: sp, group: g1, section: 'conclusion', sectionName: '결론', prompt: '검토해 줘', attach: ['draft', 'calc', 'evil'], draft: '내 글', calc: 'R² = 0.98', answer: '위조' });
    await ask('S1', { action: 'aiAsk', space: sp, group: g1, section: 'conclusion', prompt: '  ' });
    await ask('S1', { action: 'aiAsk', space: sp, group: '9-9-9999', section: 'conclusion', prompt: 'x' });
    await ask('S2', { action: 'aiMine', space: sp });
    await ask('T2', { action: 'aiList', space: sp });
    await ask('T1', { action: 'aiList', space: sp });
    await ask('T1', { action: 'aiClaim', space: sp, id: q.id });
    await ask('T1', { action: 'aiClaim', space: sp, id: q.id });
    await ask('T1', { action: 'aiAnswer', space: sp, id: q.id, status: 'done', answer: '좋은 질문임', used: 1, limit: 2, provider: 'claude', model: 'm' });
    await ask('S1', { action: 'aiMine', space: sp });
    await ask('T1', { action: 'aiDeskBeat', space: sp, on: true, provider: 'claude', model: 'm' });
    await ask('T2', { action: 'aiDeskBeat', space: sp, on: true });
    await ask('S1', { action: 'aiMine', space: sp });
    await ask('S2', { action: 'aiVerify', space: sp, id: q.id, verify: '교과서로 확인' });
    await ask('S1', { action: 'aiVerify', space: sp, id: q.id, verify: '교과서로 확인' });
    const q2 = await ask('S1', { action: 'aiAsk', space: sp, group: g1, section: 'theory', prompt: '두 번째' });
    await ask('T1', { action: 'aiAnswer', space: sp, id: q2.id, status: 'wait' });
    await ask('S1', { action: 'aiAsk', space: sp, group: g1, section: 'theory', prompt: '세 번째' });
    await ask('S1', { action: 'aiMine', space: sp });
    await ask('T1', { action: 'aiList', space: sp });
    await ask('S1', { action: 'defenseStart', space: sp, group: g1 });
    await ask('S1', { action: 'reportSave', space: sp, group: g1, sections: { theory: '이론 글', conclusion: '결론' }, external: { prompt: 'p', adopted: 'a', verify: 'v' } });
    await ask('S2', { action: 'reportGet', space: sp, group: g1 });
    await ask('S1', { action: 'reportGet', space: sp, group: g1 });
    await ask('S1', { action: 'reportSave', space: sp, group: g1, sections: { 'Bad Key': 'x' } });
    await ask('S1', { action: 'reportSave', space: sp, group: g1, sections: { conclusion: '최종' }, submit: true });
    await ask('S1', { action: 'reportSave', space: sp, group: g1, sections: { conclusion: '고침' } });
    const RL = await ask('T1', { action: 'reportList', space: sp });
    const rid = RL.reports && RL.reports[0] ? RL.reports[0].id : g1 + '~anon-1';
    await ask('T2', { action: 'reportList', space: sp });
    await ask('T1', { action: 'gradeSave', space: sp, id: rid, jo: 1, num: 1, status: 'ai', total: 12, max: 18, data: '{"v":1}' });
    await ask('T2', { action: 'gradeSave', space: sp, id: rid, jo: 1, num: 1, status: 'ai', total: 1, max: 18, data: '{}' });
    await ask('T1', { action: 'gradeSave', space: sp, id: rid, jo: 1, num: 1, status: 'done', total: 14, max: 18, data: '{"v":1,"t":14}' });
    await ask('T1', { action: 'gradeList', space: sp });
    await ask('S1', { action: 'gradeList', space: sp });
    const did = g1 + '~anon-1';
    await ask('S1', { action: 'defenseStart', space: sp, group: g1 });
    await ask('S1', { action: 'defenseStart', space: sp, group: g1 });
    await ask('S1', { action: 'defenseAnswer', space: sp, group: g1, answer: '먼저 답' });
    await ask('T1', { action: 'defenseList', space: sp });
    await ask('T2', { action: 'defenseList', space: sp });
    await ask('T1', { action: 'defenseClaim', space: sp, id: did });
    await ask('T1', { action: 'defenseClaim', space: sp, id: did });
    await ask('T1', { action: 'defenseNext', space: sp, id: did, q: '오차 1.2 % 는 어떻게 구했나?' });
    await ask('T2', { action: 'defenseNext', space: sp, id: did, q: '남의 질문' });
    await ask('S1', { action: 'defenseMine', space: sp, group: g1 });
    await ask('S2', { action: 'defenseMine', space: sp, group: g1 });
    await ask('S1', { action: 'defenseAnswer', space: sp, group: g1, answer: '측정값 평균과 이론값 차이를 이론값으로 나눴음.', how: 's', paste: 2 });
    await ask('S1', { action: 'defenseAnswer', space: sp, group: g1, answer: '또 답' });
    await ask('T1', { action: 'defenseClaim', space: sp, id: did });
    await ask('T1', { action: 'defenseNext', space: sp, id: did, done: true, end: '마침' });
    await ask('S1', { action: 'defenseMine', space: sp, group: g1 });
    await ask('T1', { action: 'aiDeskBeat', space: sp, on: true, defense: true, provider: 'claude', model: 'm' });
    await ask('T1', { action: 'defenseReset', space: sp, id: did });
    await ask('T1', { action: 'reportReopen', space: sp, id: rid });
    await ask('S1', { action: 'reportSave', space: sp, group: g1, sections: { conclusion: '고침' } });

    // (6) 가족 체험(행사형) 수업: 팀 이름 · 사진 · 설정
    await ask('T1', { action: 'createClass', ban: 5, nStudents: 8, groupSize: 4, exp: 'rocket' });
    await ask('T1', { action: 'createClass', ban: 5, nTeams: 4, exp: 'malus', mode: 'team' });
    const r = await ask('T1', { action: 'createClass', ban: 5, nTeams: 4, exp: 'rocket', mode: 'team', setup: { targetTime: 20 } });
    const rs = r.space;
    await ask('S1', { action: 'teamJoin', space: rs, name: '해님', device: 'dvaaa111' });
    await ask('S2', { action: 'teamJoin', space: rs, name: '달님' });
    await ask('S3', { action: 'teamJoin', space: rs, name: '해님' });
    await ask('S1', { action: 'teamJoin', space: rs, name: '해님' });
    await ask('S1', { action: 'classInfo', space: rs });
    await ask('S1', { action: 'mediaSave', space: rs, jo: 1, part: 't1', kind: 'gif', data: GIF });
    await ask('S1', { action: 'mediaSave', space: rs, jo: 1, part: 't1', kind: 'photo', data: JPG });
    await ask('S2', { action: 'mediaSave', space: rs, jo: 1, part: 't1', kind: 'photo', data: JPG });
    await ask('T1', { action: 'mediaGet', space: rs, jo: 1, part: 't1', kind: 'photo' });
    await ask('T2', { action: 'mediaGet', space: rs, jo: 1, part: 't1', kind: 'photo' });
    await ask('S1', { action: 'save', exp: 'rocket', space: rs, group: r.groups ? r.groups[0].code : '', class: r.classCode, id: 'rk-000001', device: 'dvaaa111', title: '1회', n: 1, summary: { '시간 (s)': 21.3 }, data: '{"v":1,"t":21.3}' });
    await ask('T1', { action: 'classSetup', space: rs, setup: { targetTime: 25, pieces: 'whole,half,bad', pieceBase: 'half' } });
    await ask('T1', { action: 'classSetup', space: rs, setup: { targetTime: 99999 } });
    await ask('T1', { action: 'classStatus', space: rs });
    await ask('T1', { action: 'teamRelease', space: rs, jo: 1 });
    await ask('T2', { action: 'teamRelease', space: rs, jo: 2 });
    await ask('S3', { action: 'teamJoin', space: rs, name: '해님', device: 'dvccc333' });
    await ask('S1', { action: 'mediaSave', space: rs, jo: 1, part: 't1', kind: 'photo', data: JPG });
    await ask('S1', { action: 'teamJoin', space: rs, name: '별님' });
    await ask('T1', { action: 'classStatus', space: rs });
    await ask('T1', { action: 'classDone', space: rs, done: true });
    await ask('S1', { action: 'classInfo', space: rs });
    await ask('T1', { action: 'classDone', space: rs, done: false });
    await ask('T1', { action: 'reopenCode', space: rs });
    await ask('T2', { action: 'reopenCode', space: rs });

    // (7) 선생님 편집 자료: 설명 장 · 그림 · 페이지 글 · 사이트 낱말 · 평가 계획서
    await ask('T1', { action: 'lessonEditGet', exp: 'malus' });
    await ask('T1', { action: 'lessonEditSave', exp: 'malus', edit: { v: 1, slides: [] } });
    const img = await ask('T1', { action: 'lessonImgSave', exp: 'malus', data: PNG, w: 1, h: 1 });
    const img2 = await ask('T1', { action: 'lessonImgSave', exp: 'malus', data: PNG, w: 1, h: 1 });
    await ask('T1', { action: 'lessonEditSave', exp: 'malus', edit: { v: 1, stages: {
        '1': [
            { ref: 'k:ml-purpose', hide: true },
            { ref: 's:1:2', of: '편광이란', set: { title: '편광이란 (우리 반)', body: '빛이 한 방향으로만 진동하는 것', img: img.ref, bad: 'x' } },
            { add: 'my-q1', kind: 'ask', title: '편광판을 돌리면?', ask: '밝기가 어떻게 될까?', resp: { type: 'pick', choices: ['밝아진다', '어두워진다', '그대로', ''], answer: 1 } },
            { add: 'my-q2', kind: 'ask', title: '왜 어두워질까?', resp: { type: 'text' }, hide: true },
            { add: 'Bad Key', kind: 'ask', title: 'x' },
            { add: 'my-v1', kind: 'vars', title: '변인', vars: { change: '각도', measure: '빛의 세기', predict: 'cos² 에 비례', keep: ['광원 밝기', '거리'] } }
        ],
        'Bad Stage': [{ ref: 'k:x' }]
    } } });
    await ask('S1', { action: 'lessonEditSave', exp: 'malus', edit: { v: 1, stages: {} } });
    await ask('T1', { action: 'lessonImgGet', id: img2.id });
    await ask('T1', { action: 'lessonEditGet', exp: 'malus' });
    await ask('B1', { action: 'lessonEditGet', exp: 'malus' });
    await ask('T1', { action: 'lessonEditList' });
    await ask('T2', { action: 'lessonEditList' });
    await ask('T1', { action: 'lessonImgGet', id: img.id });
    await ask('T2', { action: 'lessonImgGet', id: img.id });
    await ask('S1', { action: 'lessonImgSave', exp: 'malus', data: PNG, w: 1, h: 1 });
    await ask('T1', { action: 'lessonImgSave', exp: 'malus', data: 'data:text/html;base64,AAAA', w: 1, h: 1 });
    await ask('T1', { action: 'pageEditGet', page: 'malus' });
    const pimg = await ask('T1', { action: 'pageImgSave', page: 'malus', data: PNG });
    await ask('T1', { action: 'pageImgSave', page: 'malus', data: PNG });
    await ask('S1', { action: 'pageImgSave', page: 'malus', data: PNG });
    await ask('T1', { action: 'pageEditSave', page: 'malus', ops: [
        { of: '말루스 법칙 실험', tag: 'h1', n: 0, text: '말루스 법칙 실험 (우리 반)' },
        { of: '준비물', tag: 'h2', near: '', n: 1, hide: true },
        { of: '편광판 그림', tag: 'img', n: 0, img: pimg.id },
        { of: '', tag: 'p', text: '원래 글이 없는 줄' },
        { of: '나쁜 태그', tag: 'script', text: 'x' }
    ] });
    await ask('S1', { action: 'pageEditSave', page: 'malus', ops: [{ of: 'x', tag: 'p', text: 'y' }] });
    await ask('T1', { action: 'pageEditSave', page: 'malus', ops: 'x' });
    await ask('T1', { action: 'pageEditGet', page: 'malus' });
    await ask('T2', { action: 'pageEditGet', page: 'malus' });
    await ask('T1', { action: 'pageEditList' });
    await ask('S1', { action: 'pageEditForClass', space: sp, page: 'malus' });
    await ask('S1', { action: 'pageEditForClass', space: sp, page: 'quantum-dot' });
    await ask('T1', { action: 'siteEditGet' });
    await ask('T1', { action: 'siteEditSave', words: [{ from: '실험실', to: '탐구실' }, { from: '같은 말', to: '같은 말' }, { from: 'x', to: 'y' }], pages: { 'quantum-dot': [{ of: '탄소 양자점', tag: 'h1', n: 0, text: '탄소 양자점 (우리 학교)' }], 'Bad Page!': [{ of: 'a', tag: 'p', text: 'b' }] } });
    await ask('T1', { action: 'siteEditGet' });
    await ask('S1', { action: 'siteEditSave', words: [], pages: {} });
    await ask('S1', { action: 'siteEditGet' });
    await ask('T1', { action: 'assessPlanGet', id: 'malus' });
    await ask('T1', { action: 'assessPlanSave', id: 'malus', plan: { v: 1, title: '말루스 평가 계획', items: [{ key: 'a1', name: '가설', max: 6 }] } });
    await ask('S1', { action: 'assessPlanSave', id: 'malus', plan: { v: 1 } });
    await ask('T1', { action: 'assessPlanGet', id: 'malus' });
    await ask('T1', { action: 'assessPlanList' });

    // (8) 전자칠판 연결
    const b = await ask('B1', { action: 'boardStart' });
    await ask('B1', { action: 'boardMine', code: b.code });
    await ask('S1', { action: 'boardLink', space: sp, code: b.code });
    await ask('T1', { action: 'boardLink', space: sp, code: '000000' });
    await ask('T1', { action: 'boardLink', space: sp, code: b.code });
    await ask('B1', { action: 'boardMine', code: b.code });
    await ask('B1', { action: 'classStatus', space: sp });
    const bl = await ask('T1', { action: 'boardList' });
    await ask('B1', { action: 'lessonEditGet', exp: 'malus' });
    await ask('B1', { action: 'classLesson', space: sp, lesson: { on: true, stage: '1', i: 1, key: 'ml-purpose' } });
    await ask('B1', { action: 'classStage', space: sp, stage: 4 });
    await ask('B1', { action: 'deleteClass', space: sp });
    await ask('T2', { action: 'boardEnd', board: bl.boards[0].board });
    await ask('T1', { action: 'boardEnd', board: bl.boards[0].board });
    await ask('B1', { action: 'classStatus', space: sp });
    const b2 = await ask('B1', { action: 'boardStart' });
    await ask('B1', { action: 'boardEnd', code: b2.code });
    await ask('T1', { action: 'boardList' });

    // (8-1) 편집 자료 되돌리기(지우기)
    await ask('T1', { action: 'lessonEditReset', exp: 'malus' });
    await ask('T1', { action: 'lessonEditGet', exp: 'malus' });
    await ask('T1', { action: 'pageEditReset', page: 'malus' });
    await ask('T1', { action: 'pageEditList' });
    await ask('T1', { action: 'siteEditSave', words: [], pages: {} });
    await ask('T1', { action: 'assessPlanReset', id: 'malus' });
    await ask('T1', { action: 'assessPlanList' });

    // (9) 개발용 자료 · 블루투스 센서 도구
    await ask('T1', { action: 'devSave', exp: 'heartrate', id: 'hr-abc-r1', device: 'dvabc123', measuredAt: '2026-12-10 10:00', summary: { '심박수': 72 }, data: '{"v":1}' });
    await ask('T1', { action: 'devSave', exp: 'heartrate', id: 'hr-abc-r1', device: 'dvabc123', data: { v: 2 } });
    await ask('S1', { action: 'devSave', exp: 'heartrate', id: 'hr-abc-r2', device: 'dvabc123', data: '{}' });
    await ask('T1', { action: 'devSave', exp: 'heartrate', id: 'bad id', device: 'dvabc123', data: '{}' });
    await ask('T1', { action: 'devSave', exp: 'malus', id: 'ml-abc-r1', device: 'dvabc123', data: '{}' });
    await ask('ADMIN', { action: 'devExport' });
    await ask('S1', { action: 'devExport' });
    await ask('T1', { action: 'bleSensorSave', id: 'Thermo-1', name: '온도 센서', json: { service: '0000181a-0000-1000-8000-00805f9b34fb', fields: [{ name: '온도', unit: '°C' }] }, experiments: ['thermal', 'Thermal', 'bad exp!'] });
    await ask('T1', { action: 'bleSensorSave', id: 'thermo-1', name: '', json: '{}' });
    await ask('T1', { action: 'bleSensorSave', id: 'thermo-1', name: '온도 센서', json: '{나쁜 JSON' });
    await ask('S1', { action: 'bleSensorSave', id: 'thermo-2', name: 'x', json: '{}' });
    await ask('S1', { action: 'bleSensorList' });
    await ask('T1', { action: 'bleSensorDelete', id: 'thermo-1' });
    await ask('S1', { action: 'bleSensorDelete', id: 'thermo-1' });

    // (9-2) 이 수업의 AI 규칙 붙이기
    await ask('T2', { action: 'aiRuleSave', space: sp, rule: { v: 1, ai: { per: 2, think: true }, items: [] } });
    await ask('T1', { action: 'aiRuleSave', space: sp, rule: { v: 1, ai: { per: 2, think: true }, items: [] } });
    await ask('S1', { action: 'aiMine', space: sp });

    // (10) 수업 지우기
    await ask('T2', { action: 'deleteClass', space: sp });
    await ask('T1', { action: 'deleteClass', space: rs });
    await ask('T1', { action: 'myClasses' });

    // (11) 수업 흐름 점검 코멘트 · PC 연결
    const note = { k: 3, gate: 'process', i: 0, title: '한 가지만 바꾸기', dev: 'phone', x: 500, y: 300, text: '글자를 크게' };
    const fn = await ask('T1', { action: 'flowNoteSave', exp: 'malus', note });
    await ask('T1', { action: 'flowNoteSave', exp: 'malus', id: fn.id, note: Object.assign({}, note, { text: '더 크게' }) });
    const fn2 = await ask('T1', { action: 'flowNoteSave', exp: 'planck', note });
    await ask('T1', { action: 'flowNoteSave', exp: 'malus', note: Object.assign({}, note, { text: ' ' }) });
    await ask('S1', { action: 'flowNoteSave', exp: 'malus', note });
    await ask('T1', { action: 'flowNoteList', exp: 'malus' });
    await ask('T2', { action: 'flowNoteList' });
    await ask('T1', { action: 'flowNoteDelete', id: fn2.id });
    await ask('T1', { action: 'flowNoteList' });
    const pc = await ask('S3', { action: 'boardStart' });
    await ask('T1', { action: 'flowPcLink', code: '000000' });
    await ask('S1', { action: 'flowPcLink', code: pc.code });
    await ask('T1', { action: 'flowPcLink', code: pc.code });
    await ask('T1', { action: 'flowPcList' });
    await ask('T2', { action: 'flowPcEnd', pc: 'anon-3' });
    await ask('T1', { action: 'flowPcEnd', pc: 'anon-3' });
    await ask('T1', { action: 'flowPcList' });
}

test('저장소 지금 동작: 정해진 요청 줄의 답과 저장 내용이 기록과 같음', async () => {
    const now = await runScript();
    if (process.env.STORE_FIXTURE_WRITE) {
        fs.mkdirSync(path.dirname(FIXTURE), { recursive: true });
        fs.writeFileSync(FIXTURE, JSON.stringify(now, null, 1) + '\n');
    }
    assert.ok(fs.existsSync(FIXTURE), '기록 파일이 없음. STORE_FIXTURE_WRITE=1 로 한 번 돌려 만듦.');
    const was = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
    assert.equal(now.steps.length, was.steps.length, '걸음 수가 기록과 다름');
    now.steps.forEach((s, i) => {
        assert.deepEqual(s, was.steps[i], (i + 1) + '번째 걸음(' + s.who + ' · ' + s.body.action + ')의 답이 기록과 다름');
    });
    assert.deepEqual(Object.keys(now.docs), Object.keys(was.docs), '마지막에 남은 문서 목록이 기록과 다름');
    Object.keys(now.docs).forEach(p => assert.deepEqual(now.docs[p], was.docs[p], '저장된 문서 ' + p + ' 가 기록과 다름'));
    // 칸의 차례까지 (위 견주기는 차례를 보지 않음)
    assert.equal(JSON.stringify(now) === JSON.stringify(was), true, '답 · 문서 안에서 칸의 차례가 기록과 다름');
});

test('저장소 지금 동작: 두 번 돌려도 같은 답 (시계 · 난수가 정해져 있음)', async () => {
    const a = await runScript(), b = await runScript();
    assert.deepEqual(a, b);
    assert.equal(typeof Math.random(), 'number');
});

test('저장소 지금 동작: 저장소가 받는 요청은 모두 요청 줄에 성공하는 모습으로 한 번 이상 들어 있음', async () => {
    const src = fs.readFileSync(SOURCE, 'utf8');
    const from = src.indexOf('async function handle(body, auth)'), to = src.indexOf("fail('알 수 없는 요청임.')", from);
    assert.ok(from > 0 && to > from, 'handle 을 찾지 못함');
    const actions = Array.from(new Set((src.slice(from, to).match(/a === '([A-Za-z]+)'/g) || []).map(m => m.slice(7, -1))));
    assert.ok(actions.length >= 70, '요청 종류를 읽지 못함: ' + actions.length);
    const now = await runScript();
    const okOnce = new Set(now.steps.filter(s => s.result && s.result.ok === true).map(s => s.body.action));
    const missing = actions.filter(a => !okOnce.has(a));
    assert.deepEqual(missing, [], '요청 줄에 성공하는 걸음이 없는 요청: ' + missing.join(', ') + ' — tests/store-characterization.test.cjs 의 요청 줄에 걸음을 더하고 기록을 다시 씀');
    // 막히는 모습(다른 선생님 · 학생 · 틀린 값)도 함께 적어 둠
    assert.ok(now.steps.filter(s => s.result && s.result.ok === false).length >= 30, '막히는 걸음이 너무 적음');
});
