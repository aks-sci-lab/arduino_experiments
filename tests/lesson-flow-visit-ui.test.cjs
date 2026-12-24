// 🔍 수업 흐름 점검: 장에서 다른 수업에 한 번 더 입장하는 교사 연수(1교시 로켓 · 2교시 플랑크)는 입장한 것으로 하고 그 학생 화면을 보임
// (2026-12-24 선생님 '처음에 입장을 안하면 계속 제자리에 있네, 검증단계에서는 그냥 넘어가도록')
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const LM = require('../tools/lesson-match.cjs');
const LS = require('../js/lesson-slides.js').LessonSlides || require('../js/lesson-slides.js');
const training = require('../js/lesson-content/training.js').lesson;
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }

test('선생님이 고친 자료에도 visit 이 남음', () => {
    const def = LS.applyEdit(training, { v: 1, exp: 'training', stages: {} });
    const v = d => Object.values(d.stages).flat().filter(s => s.visit).map(s => s.visit.exp + '/' + (s.visit.step || ''));
    assert.deepEqual(v(training), ['rocket/', 'planck/procedure', 'planck/conclusion']);
    assert.deepEqual(v(def), v(training));
    assert.deepEqual(LS.check('training', training), []);
});

test('연수 점검: 로켓 · 플랑크 수업에 자동으로 입장한 화면', { skip: !chromium && 'playwright 없음', timeout: 240000 }, async () => {
    const browser = await chromium.launch();
    try {
        const { page, errors } = await LM.open(browser, 'training', { cap: 700 });
        await page.setViewportSize({ width: 1366, height: 768 });
        await page.evaluate(() => localStorage.setItem('class-share:me:2-0001', '{"c":"2-0001","jo":4,"num":2}'));   // 진짜로 참여했던 자리
        const go = async title => {
            await page.evaluate(t => LessonFlow.goTo(LessonFlow.state.slides.findIndex(x => x.slide.title.includes(t))), title);
            await page.waitForFunction(t => { const s = LessonFlow.state, x = s.slides[s.cur]; return !s.busy && x && x.slide.title.includes(t); }, title, { timeout: 90000 });
        };
        const shown = () => page.evaluate(() => [...document.querySelectorAll('.lf-visit')].filter(f => !f.hidden).map(f => f.id));
        const planckAt = step => page.waitForFunction(step => ['lfLaptop-planck', 'lfPhone-planck'].every(id => { const f = document.getElementById(id), b = f && !f.hidden && f.contentDocument.querySelector('nav.steps [aria-selected="true"]'); return b && b.dataset.step === step; }), step, { timeout: 30000 });

        await go('로켓 수업 체험');
        assert.deepEqual(await shown(), ['lfPhone-rocket'], '로켓은 폰으로만 입장');
        await page.waitForFunction(() => { const a = document.getElementById('lfPhone-rocket').contentDocument.getElementById('ev-app'); return a && a.dataset.screen && a.dataset.screen !== 'enter'; }, null, { timeout: 30000 });

        // 입장하는 장: 아직 연수 화면. 코드를 넣지 않고 입장 단추를 눌러도 그 자리에서 입장
        await go('고등학교 2학년 학생이 되어');
        assert.deepEqual(await shown(), []);
        assert.equal(await page.isVisible('#lfVisit'), false);
        await page.evaluate(() => document.getElementById('lfLaptop').contentDocument.querySelector('#tr-join button').click());
        await planckAt('procedure');
        assert.equal(await page.evaluate(() => document.getElementById('lfLaptop').contentDocument.getElementById('tr-pop').open), false, '수업 코드 안내 팝업이 뜨지 않음');

        // 누르지 않고 넘겨도 입장해 있고, 미션 장에서는 7. 결론
        await go('플랑크 수업 체험'); await planckAt('procedure');
        assert.match(await page.textContent('#lfLaptopCap'), /자동으로 입장한 화면/);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, '가로 스크롤 없음');
        assert.ok(await page.evaluate(() => { const r = document.getElementById('lfClose').getBoundingClientRect(); return r.right <= innerWidth; }), '닫기 단추가 화면 안');
        await go('보고서 AI 깨보기'); await planckAt('conclusion');
        assert.doesNotMatch(await page.evaluate(() => document.getElementById('lfLaptop-planck').contentDocument.querySelector('.step-panel[data-step="conclusion"]').textContent), /아직 안 골랐어요/, '변인 카드는 대신 채움');
        await page.click('#lfVisit');
        assert.deepEqual(await shown(), [], '↔ 원래 화면 보기');
        await page.click('#lfVisit');
        assert.equal((await shown()).length, 2);

        // 응답 장으로 가면 연수 화면으로 돌아오고, 걸린 장은 없음
        await go('보고서 AI 는 어떻게');
        assert.deepEqual(await shown(), []);
        assert.deepEqual(await page.evaluate(() => LessonFlow.state.res.map((r, i) => r && r.some(c => !c.ok) ? i + 1 : 0).filter(Boolean)), []);
        // 닫으면 자리 기억을 되돌림
        await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
        assert.equal(await page.evaluate(() => localStorage.getItem('class-share:me:2-0001')), '{"c":"2-0001","jo":4,"num":2}');
        assert.equal(await page.evaluate(() => localStorage.getItem('class-share:me:1-0004')), null);
        assert.deepEqual(errors, []);
    } finally { await browser.close(); }
});
