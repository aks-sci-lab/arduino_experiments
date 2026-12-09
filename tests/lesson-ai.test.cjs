// 🤖 수업 자료 AI 고치기 (js/lesson-ai.js): 프롬프트·답 읽기·고친 안 적용(기본 장은 숨김, 새 장만 지움)·규칙 점검(80자·같은 물음·묶인 장)
const test = require('node:test');
const assert = require('node:assert/strict');
const { LessonSlides: L, LessonContent: C } = require('../js/lesson-slides.js');
global.LessonContent = C;
require('../js/lesson-content/rocket.js');
const A = require('../js/lesson-ai.js');

const stageOf = (exp, k) => L.resolveEdit(C.get(exp), null).stages[k];

test('buildPrompt: 받은 장·다른 장 물음·묶인 장 표시, 그림은 안 보냄', () => {
    const list = stageOf('rocket', 'think');
    const p = A.buildPrompt({ expName: '필름통 로켓', stageName: '들어가기', scope: 'stage', request: '더 짧게', slides: list, others: [{ where: '1차시 2번 장', ask: '무엇이 로켓을 밀까?' }] });
    assert.match(p.system, /80자/); assert.match(p.system, /JSON/);
    assert.match(p.user, /\[선생님 부탁\]\n더 짧게/);
    assert.match(p.user, /무엇이 로켓을 밀까/);
    assert.match(p.user, /"n": 1/);
    assert.ok(!/<svg/.test(p.user), '그림 글은 보내지 않음');
    assert.ok(p.maxTokens >= 4000);
    if (list.some(e => e.base.key)) assert.match(p.user, /"linked": true/);
});

test('parseReply: 코드 블록·앞뒤 글도 읽고, 깨진 답은 쉬운 말 오류', () => {
    const ok = A.parseReply('여기요\n```json\n{"summary":"짧게","slides":[{"from":1,"title":"가"}]}\n```');
    assert.equal(ok.ok, true); assert.equal(ok.summary, '짧게'); assert.equal(ok.slides.length, 1);
    assert.equal(A.parseReply('모르겠어요').ok, false);
    assert.equal(A.parseReply('{"slides":[').ok, false);
    assert.equal(A.parseReply('{"summary":"x"}').ok, false);
});

test('applyPlan: 고침·새 장·빠진 기본 장은 숨김·새 장은 지움·허용 태그만', () => {
    const list = stageOf('rocket', 't1').slice(0, 3);
    const mine = { add: 'my-abc', kind: 'concept', title: '내 장', body: '<p>내 글</p>' };
    const win = [list[0], list[1], mine, list[2]];
    const r = A.applyPlan(win, [
        { from: 2, title: '바꾼 제목', body: '<p>짧게 <b>굵게</b></p><script>x()</script><img src=x onerror=1>' },
        { from: 1 },
        { from: null, kind: 'ask', title: '새 물음', ask: '어느 쪽이 더 멀리?', reveal: '같아요', resp: { type: 'pick', choices: ['가', '나'], answer: 1 } }
    ]);
    assert.deepEqual(r.rows.map(x => x.type), ['edit', 'same', 'new', 'remove', 'hide']);
    assert.equal(r.list[0].set.title, '바꾼 제목');
    assert.equal(r.list[0].set.body, '<p>짧게 <b>굵게</b></p>', '스크립트·그림은 거름');
    assert.equal(r.list[0].base, list[1].base, '기본 장 원본은 그대로');
    assert.ok(r.rows[1].moved && r.rows[0].moved, '두 장 자리를 바꿈');
    assert.match(r.list[2].add, L.NEW_KEY_RE); assert.equal(r.list[2].kind, 'ask'); assert.equal(r.list[2].resp.answer, 1);
    assert.equal(r.list.length, 4, '새로 더한 장(my-abc)은 빠짐, 기본 장은 숨김으로 남음');
    assert.equal(r.list[3].hide, true); assert.equal(r.list[3].base, list[2].base);
    assert.deepEqual(list[1].set, {}, '원래 목록은 바뀌지 않음');
    // 원래 글과 같으면 고친 표시 없음, 기본 장에 응답 칸은 못 담 → 알림
    const r2 = A.applyPlan([list[0]], [{ from: 1, title: L.plain(list[0].base.title), resp: { type: 'text' } }]);
    assert.deepEqual(r2.list[0].set, {}); assert.equal(r2.rows[0].type, 'same'); assert.equal(r2.notes.length, 1);
    // 물음이 없어지면 풀이도 없어짐
    const withAsk = { add: 'my-q1', kind: 'ask', title: 'Q', ask: '왜?', reveal: '까닭' };
    const r3 = A.applyPlan([withAsk], [{ from: 1, ask: '' }]);
    assert.equal(r3.list[0].ask, undefined); assert.equal(r3.list[0].reveal, undefined);
});

test('check: 80자·풀이 80자·같은 물음·물음 둘·묶인 장 물음 없어짐·숨긴 장은 안 셈', () => {
    const long = '가'.repeat(81);
    const list = [
        { add: 'my-a', kind: 'concept', title: '하나', body: long },
        { add: 'my-b', kind: 'ask', title: '둘', ask: '로켓은 왜 날아갈까?', reveal: long },
        { add: 'my-c', kind: 'ask', title: '셋', ask: '로켓은 왜 날아갈까요', hide: true },
        { add: 'my-d', kind: 'ask', title: '넷', ask: '무엇이 로켓을 밀어 올릴까?' }
    ];
    const msgs = A.check(list, [{ where: '정리 1번 장', e: { add: 'my-z', kind: 'ask', title: 'z', ask: '로켓은 왜 날아갈까?' } }]);
    assert.deepEqual(msgs.map(m => m.at), [1, 2, 2]);
    assert.match(msgs[0].msg, /81자/); assert.match(msgs[1].msg, /풀이/); assert.match(msgs[2].msg, /정리 1번 장/);
    // only: 고친 장만 점검 (손대지 않은 장의 예전 글은 안 알림), 같은 물음은 그래도 견줌
    assert.deepEqual(A.check(list, [], [list[3]]), []);
    assert.deepEqual(A.check(list.concat([{ add: 'my-e', kind: 'ask', title: '다섯', ask: '로켓은 왜 날아갈까!' }]), [], [list[3]]).length, 0);
    const keyed = stageOf('rocket', 'think').find(e => e.base.key && e.base.ask);
    if (keyed) {
        const r = A.applyPlan([keyed], [{ from: 1, ask: '' }]);
        assert.ok(A.check(r.list, []).some(m => /묶인 장/.test(m.msg)));
    }
    // 고친 안이 기본 장과 같은 물음을 만들면 알림
    const tl = stageOf('rocket', 't1'), q = tl.find(e => L.plain(e.base.ask).length > 6);
    if (q) { const r = A.applyPlan([tl[0]], [{ from: 1 }, { from: null, kind: 'ask', title: '또', ask: L.plain(q.base.ask) }]); assert.ok(A.check(r.list, [{ where: '1차시 n번 장', e: q }], r.touched).some(m => /같아요/.test(m.msg))); }
    assert.match(A.fixRequest('짧게', [{ at: 2, msg: '풀이가 90자예요' }]), /2번 장: 풀이가 90자예요/);
});

test('용어 점검: 고친 글에 ‘흔들림’이 있으면 ‘오차’로 알림, 프롬프트에 용어 규칙', () => {
    const LA = require('../js/lesson-ai.js');
    assert.match(LA.SYSTEM, /오차/); assert.match(LA.SYSTEM, /조작 변인·종속 변인·통제 변인/); assert.match(LA.SYSTEM, /질량/); assert.match(LA.SYSTEM, /지지된다·기각된다/);
    assert.deepEqual(LA.termIssues('차이가 흔들림보다 커요'), ['‘흔들림’ 대신 ‘오차’라고 써요']);
    assert.deepEqual(LA.termIssues('차이가 오차보다 커요'), []);
    const list = [{ add: 'my-t1', kind: 'how', title: '반복', body: '<p>흔들림을 봐요</p>' }];
    assert.ok(LA.check(list, [], list).some(p => /오차/.test(p.msg)));
});
