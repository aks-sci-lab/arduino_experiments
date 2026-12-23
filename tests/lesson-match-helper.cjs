// 화면 맞춤 시험의 공통 부분 (tests/lesson-match-1…4-ui.test.cjs 가 부름 — 파일 넷으로 나눈 것은 PR 자동 시험이 묶음을 나눠 함께 돌리게)
//
// 2026-12-23 선생님 '여전히 안맞아'(전자칠판은 응답 물음인데 옆 학생 화면에는 답 칸 없이 다른 글), '이런 문제가 발생하지 않게 원인을 찾고 검증 수단을 만들어'.
// 그동안의 점검은 '단계 이름이 같은지 · 칸이 문서에 있는지'만 봐서 눈에 보이는 화면이 달라도 '모두 일치'라고 했다.
// 이 시험은 설명 장이 있는 실험을 모두, 첫 장부터 끝 장까지 실제로 넘기며(▶ · 풀이 열기 · 다음 단계 열기)
//   📺 전자칠판 · 그 옆 학생 화면 · 💻 학생 노트북 · 📱 학생 폰에 '눈에 보이는 것'이 약속(docs/ui-rules.md '화면 맞춤')대로인지 잰다.
// 재는 것은 사이트의 🔍 수업 흐름 점검(js/lesson-flow.js)이고, 넘기고 모으는 것은 tools/lesson-match.cjs.
//
// 실패하는 때
//   · 기록(tests/lesson-match.known.json)에 없는 장이 걸림 → 화면을 고친다 (사용자가 그대로 두기로 한 것만 --write --accept '까닭')
//   · 기록에 있는 장이 이제 안 걸림 → node tools/lesson-match.cjs --write 로 기록에서 지운다 (지워야 다음에 다시 어긋날 때 잡힘)
//   · 못 본 장이 있음(점검이 장을 건너뜀) · 페이지 오류
// 걸림에는 '새로 들어온 화면'도 들어 있다: 지금 새로 들어온(새로 고침한) 학생 화면이 계속 따라온 화면과 같은 화면이 되는지 (응답 장마다 · 단계마다 첫 👀 장 · 첫 ✍️ 장).
// 새 수업 자료(js/lesson-content/<실험>.js)는 저절로 점검 대상이 된다.
'use strict';
const assert = require('node:assert/strict');
const LM = require('../tools/lesson-match.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const PARTS = 4;

function matchTest(test, i) {
    const exps = LM.part(i, PARTS);
    test('화면 맞춤 (' + (i + 1) + '/' + PARTS + ') ' + exps.join(' · ') + ': 모든 장에서 전자칠판 · 옆 학생 화면 · 학생 노트북 · 폰이 약속대로 — 기록에 없는 걸림 0', { skip: !chromium && 'playwright 없음', timeout: 540000 }, async () => {
        const known = LM.readKnown();
        const browser = await chromium.launch();
        let res;
        try {
            // 기록에 없는 걸림은 5초를 기다려도 안 맞을 때만 걸림으로 봄 (느린 시험 기기에서 덜 따라온 화면을 어긋남으로 잡지 않게)
            // 실험마다 한 줄(걸린 시간 · 걸음 수 · 걸린 장)을 남김 — 시험이 오래 걸리거나 실패했을 때 어느 실험인지 바로 보이게
            res = await LM.runAll({ browser, exps, ledger: known, cap: 5000, log: s => console.log('# ' + s) });
        } finally { await browser.close(); }
        assert.equal(res.length, exps.length);
        res.forEach(r => {
            assert.deepEqual(r.errors, [], r.exp + ': 페이지 오류');
            assert.ok(r.slides.length > 0 && r.steps.length >= r.slides.length, r.exp + ': 모든 장을 넘김 (' + r.steps.length + '걸음 / ' + r.slides.length + '장)');
            assert.deepEqual(r.unseen, [], r.exp + ': 못 본 장 (점검이 장을 건너뜀)');
            // 걸음마다 학생 화면을 실제로 읽었는지 (수업에 들어온 화면이 하나도 없으면 견준 것이 아님)
            assert.ok(r.steps.every(l => (l.students || []).some(s => s.ready)), r.exp + ': 걸음마다 학생 화면을 읽음');
            // 전자칠판 옆 학생 화면도 걸음마다 읽었는지 (발표 보기를 '⇔ 나란히'로 엶)
            assert.ok(r.steps.every(l => l.side && l.side.ready), r.exp + ': 걸음마다 옆 학생 화면을 읽음');
            assert.ok(r.freshN > 0, r.exp + ': 새로 들어온 화면도 견줌');
        });
        const d = LM.diffKnown(res, known);
        assert.deepEqual(d.added.map(LM.flagLine), [], '새로 걸린 장 (기록에 없음) — 화면을 고쳐야 해요. 사용자가 그대로 두기로 한 것이면 node tools/lesson-match.cjs --write --accept \'까닭\'');
        assert.deepEqual(d.gone.map(LM.flagLine), [], '기록에는 있는데 이제 안 걸리는 장 — node tools/lesson-match.cjs --write 로 기록에서 지우세요');
        assert.deepEqual(d.site.map(LM.siteLine), [], '사이트가 기록과 달라짐 — 일부러 바꾼 것이면 node tools/lesson-match.cjs --write');
    });
}

module.exports = { matchTest, PARTS, chromium };
