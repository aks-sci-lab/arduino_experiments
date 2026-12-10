// 화면 계약 시험 (리빌딩 0단계 ②, 2026-12-10) — Playwright, tools/screen-contract.cjs
// 보고서 실험을 모두, 단계 7개, 기기 네 종류(폰·태블릿·노트북·전자칠판)로 열어 잰다.
//  · 모든 실험: 단계가 다 열리고 페이지 오류가 없음. 이미 모든 실험이 지키는 항목(가로 스크롤 없음 · 쓰지 않는 말 없음)은 지켜야 함
//  · 새 실험 틀로 옮긴 실험(tools/screen-contract.cjs MIGRATED): 화면 계약 일곱 항목을 모두 지켜야 함
//  · 아직 안 옮긴 실험의 나머지 항목(머리 한 줄·한 화면 반·단추 44px·'다음' 자리·기본 알림 창)은 기록만 (docs/screen-contract.md)
const test = require('node:test');
const assert = require('node:assert/strict');
const SC = require('../tools/screen-contract.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }

for (const dev of Object.keys(SC.DEVICES)) {
    test('화면 계약: ' + SC.DEVICES[dev].label, { skip: !chromium && 'playwright 없음', timeout: 300000 }, async (t) => {
        const res = await SC.measureAll({ devices: [dev] });
        const summary = SC.summarize(res);
        assert.equal(res.rows.length, res.exps.length * SC.STEPS.length, '실험마다 단계 7개를 잼');
        assert.deepEqual(res.errors, [], '페이지 오류 없음');
        assert.deepEqual(SC.notOpened(summary), [], '단계가 모두 열림 (4. 과정의 변인 카드를 채운 뒤)');
        assert.deepEqual(res.rows.filter(r => r.hOver > 0).map(r => r.exp + ' ' + r.no + '단계 ' + r.hOver + 'px'), [], '가로 스크롤 없음');
        assert.deepEqual(res.rows.filter(r => r.banned.length).map(r => r.exp + ' ' + r.no + '단계 ' + r.banned.join(' ')), [], '보이는 글에 쓰지 않는 말 없음');
        assert.deepEqual(SC.violations(summary), [], '새 틀로 옮긴 실험은 화면 계약을 모두 지킴');
        // 그 기기에서 단계 화면을 보이지 않는 실험은 스마트폰 진자(폰 측정 · 노트북 분석의 노트북 페이지)뿐
        assert.deepEqual(summary.filter(s => s.na).map(s => s.exp), dev === 'phone' ? ['pendulum'] : []);
        t.diagnostic(SC.DEVICES[dev].name + ': 실험 ' + summary.length + '개 가운데 모두 지킨 것 ' + summary.filter(s => s.pass).length + '개, 한 화면 반을 넘는 단계 화면 ' + res.rows.filter(r => r.panelShown && r.screens > SC.RULES.screensMax).length + '개');
    });
}
