// 블록 실험 제작기 — 로컬 백업 · 5중 자동 검사 · AI 마감 재시도 하네스 · AI 3방향 병합 단위 시험
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../js/lab-blocks-math.js');
const Store = require('../js/lab-maker-store.js');
const AI = require('../js/lab-maker-ai.js');

test('5중 자동 검사: 교과서 용어 경고 · API 키 차단 · 자유 칸 위험 API 차단', () => {
    const spec = M.defaultSpec({ id: 't1', title: '열평형' });
    spec.menus[0].blocks.push({ k: 'b1', type: 'intro', heading: '실험', body: '값이 흔들림 없이 나오는지 봐요' });
    const chk1 = AI.checkSpec(spec);
    assert.equal(chk1.ok, true);
    assert.ok(chk1.warnings.some(w => /교과서 용어/.test(w)));

    // 비밀 키 포함 시 오류로 차단
    const secretSpec = JSON.parse(JSON.stringify(spec));
    secretSpec.menus[0].blocks[0].body = 'AIzaSyTestSecretKey12345678901234567890';
    const chk2 = AI.checkSpec(secretSpec);
    assert.equal(chk2.ok, false);
    assert.ok(chk2.errors.some(e => /보안/.test(e)));
});

test('AI 마감 하네스: 코드 펜스 JSON 파싱 · 검사 실패 시 자동 1회 재요청', async () => {
    const base = M.defaultSpec({ id: 't2', title: '원본' });
    let calls = 0;
    const res = await AI.finishWithAI({
        spec: base,
        request: '제목을 열평형으로 바꿔 줘',
        decisions: ['중3 수준으로'],
        callAI: async ({ user }) => {
            calls++;
            if (calls === 1) {
                // 첫 답은 의도적으로 빈 제목(검사 실패 유도)
                const bad = JSON.parse(JSON.stringify(base));
                bad.title = '';
                return { ok: true, text: '```json\n' + JSON.stringify({ summary: '실패', spec: bad }) + '\n```' };
            }
            assert.match(user, /이전 답에서 고쳐야 할 문제/);
            const good = JSON.parse(JSON.stringify(base));
            good.title = '중3 열평형 실험';
            return { ok: true, text: '설명입니다.\n' + JSON.stringify({ summary: '제목을 고쳤어요', spec: good }) };
        }
    });
    assert.equal(calls, 2);
    assert.equal(res.ok, true);
    assert.equal(res.spec.title, '중3 열평형 실험');
    assert.equal(res.summary, '제목을 고쳤어요');
});

test('블록 단위 AI 3방향 병합: 충돌 블록 1개만 AI 로 합치기 + 로컬 스냅샷/백업', async () => {
    const base = M.defaultSpec({ id: 'exp', version: '1.0.0', title: '로켓' });
    base.menus[0].blocks = [{ k: 'b1', type: 'intro', heading: '처음', body: '원본 글' }];
    const local = JSON.parse(JSON.stringify(base));
    local.menus[0].blocks[0].body = '우리 반 글';
    const next = JSON.parse(JSON.stringify(base));
    next.version = '1.1.0';
    next.menus[0].blocks[0].heading = '개선된 제목';

    const plan = M.classifyMerge(base, local, next);
    assert.equal(plan.conflicts.length, 1);

    const mRes = await AI.mergeConflictWithAI({
        conflict: plan.conflicts[0],
        decisions: ['우리 반 글 유지'],
        callAI: async ({ user }) => {
            assert.match(user, /원본 구버전/);
            assert.match(user, /교사 커스텀/);
            assert.match(user, /원본 신버전/);
            return {
                ok: true,
                text: JSON.stringify({
                    summary: '새 제목과 우리 반 글을 함께 살렸어요',
                    menuKey: 'purpose',
                    block: { k: 'b1', type: 'intro', heading: '개선된 제목', body: '우리 반 글' }
                })
            };
        }
    });
    assert.equal(mRes.ok, true);
    assert.equal(mRes.block.heading, '개선된 제목');
    assert.equal(mRes.block.body, '우리 반 글');

    // 스냅샷 되돌리기 & 백업 파일 파싱
    const proj = Store.makeProject(local, { baseSpec: base });
    Store.addSnapshot(proj, '병합 전');
    proj.spec.title = '바뀐 제목';
    proj.baseSpec = Object.assign({}, base, { version: '1.1.0' });  // 병합하면 기준(원본)도 새 판으로 바뀜
    assert.equal(Store.restoreSnapshot(proj, 0), true);
    assert.equal(proj.spec.title, '로켓');
    assert.equal(proj.baseSpec.version, base.version, '되돌리면 병합 기준(원본)도 그 시점으로');

    const backup = Store.exportBackup(proj);
    const parsed = Store.parseBackup(backup);
    assert.equal(parsed.ok, true);
    assert.notEqual(parsed.project.id, proj.id, '불러올 때는 덮어쓰지 않고 새 id');
});

test('finishWithAI: OpenUI 증분 패치(ops) 모드 적용 및 오류 시 1회 자동 재시도', async () => {
    const sys = AI.finishSystemPrompt();
    assert.match(sys, /"ops"/);
    assert.match(sys, /무선 센서 측정/);

    const base = M.defaultSpec({ id: 'patch-exp', title: '열평형' });
    base.menus[0].blocks.push({ k: 'th-intro', type: 'intro', heading: '원래 도입', body: '원래 설명' });
    let calls = 0;
    const res = await AI.finishWithAI({
        spec: base,
        request: '중3 수준으로 도입 글을 쉽게 고치고 안전 확인 블록을 넣어 줘',
        callAI: async ({ user }) => {
            calls++;
            if (calls === 1) {
                // 1차: 없는 블록 키를 잘못 보냄 → 자동 재시도
                return { ok: true, text: JSON.stringify({ summary: '수정', ops: [{ op: 'updateBlock', k: 'wrong-k', patch: { heading: 'x' } }] }) };
            }
            assert.match(user, /wrong-k/);
            return {
                ok: true,
                text: JSON.stringify({
                    summary: '도입 설명을 쉽게 바꾸고 안전 확인 블록을 추가했어요',
                    ops: [
                        { op: 'updateBlock', k: 'th-intro', patch: { body: '뜨거운 물과 찬물이 만나면 온도가 같아져요.' } },
                        { op: 'addBlock', menuKey: 'materials', block: { k: 'th-safe2', type: 'list', heading: '안전 확인', checkable: true, items: ['내열 장갑 착용'] } }
                    ]
                })
            };
        }
    });
    assert.equal(res.ok, true, res.error);
    assert.equal(res.mode, 'patch');
    assert.equal(calls, 2);
    assert.equal(res.applied.length, 2);
    assert.equal(res.spec.menus[0].blocks[0].body, '뜨거운 물과 찬물이 만나면 온도가 같아져요.');
    assert.equal(res.spec.menus[2].blocks[0].k, 'th-safe2');
});

