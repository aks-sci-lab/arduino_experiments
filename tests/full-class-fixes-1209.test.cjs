// 2026-12-09 전체 기능 가상 수업에서 나온 실험별 고침 (가벼운 확인)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const R = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('전자기 유도: 저장할 때 브라우저 입력 창(prompt)을 띄우지 않고 이름 칸을 씀', () => {
    const h = R('projects/em-induction.html');
    assert.doesNotMatch(h, /prompt\(/);
    assert.match(h, /id="trialName"/);
});
test('자유낙하 폰 카드: 기기 이름을 태블릿·노트북에 맞게, 받은 뒤에는 기다리는 중을 바꿈', () => {
    const s = R('js/class-share.js');
    assert.match(s, /function devWord\(\)/);
    assert.doesNotMatch(s, /📤 보내면 몇 초 안에 이 노트북에 들어와요/);
    assert.match(s, /폰에서 받은 측정/);
});
test('로켓 처음·지금 비교: 정의 글 앞 낱말을 두 번 쓰지 않음', () => {
    const M = require('../js/film-rocket-math.js');
    const c = M.CONCEPTS.filter(x => x.key === 'force')[0];
    assert.equal(String(c.def).replace(/^[^=]{1,12}=\s*/, ''), '물체의 모양이나 운동 상태를 바꾸는 원인');
});
test('열평형: 열손실률이 음수면 측정 오차로 표시', () => {
    assert.match(R('js/thermal-equilibrium.js'), /측정 오차/);
});
