// 최종 가상 수업(시간 배분) — 설명 장 21장마다 프로젝터에 보이는 글자 수(풀이 전/뒤, '🔧 선생님용' 접기 빼고)와
//   선생님 말 속도(분당 300자)로 읽어 주는 데 걸리는 초를 잼. 수업 전 시간표 바탕 자료.
//   node tools/virtual-class/rocket5/timing.cjs [작업 폴더]
'use strict';
const path = require('node:path');
const VC = require('./lib.cjs');
(async () => {
    const S = await VC.start({ dir: path.resolve(process.argv[2] || '/tmp/vc-final-timing'), role: 'teacher' });
    const rows = [];
    try {
        const c = await S.app.post({ action: 'createClass', ban: 1, mode: 'team', nTeams: 8, exp: 'rocket', stage: 99 });
        const T = await S.teacher({ width: 3840, height: 2160 }, 1.5, 'Ttime');
        await T.goto(S.ROOT + 'projects/class-teacher.html#class=' + c.space + '&view=present');
        await T.waitForSelector('#pSlides .ls-slide', { timeout: 15000 });
        for (let k = 0; k < 40; k++) { await T.click('#btnPPrev'); await T.waitForTimeout(60); }
        let last = '';
        for (let k = 0; k < 60; k++) {
            const t = await S.title(T), rev = await T.evaluate(() => (document.querySelector('#pSlides .ls-slide') || {}).dataset?.revealed === '1');
            const n = await T.evaluate(() => { const box = document.querySelector('#pSlides .ls-slide'); if (!box) return 0; let s = ''; const w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT); let x;
                while ((x = w.nextNode())) { const p = x.parentElement; if (!p || !p.offsetParent || p.closest('details') ) continue; s += x.nodeValue; } return s.replace(/\s+/g, '').length; });
            const key = t + (rev ? ' (풀이)' : '');
            if (key !== last) rows.push({ 장: key, 글자: n, 읽기초: Math.round(n / 300 * 60) });
            last = key;
            await T.click('#btnPNext'); await T.waitForTimeout(400);
            if (await T.isVisible('#pOpenPop')) { await T.waitForTimeout(750); await T.click('#pOpenPop .kit-btn.primary'); await T.waitForTimeout(700); }
            const t2 = await S.title(T), r2 = await T.evaluate(() => (document.querySelector('#pSlides .ls-slide') || {}).dataset?.revealed === '1');
            if (k > 2 && t2 === t && r2 === rev) break;
        }
    } catch (e) { rows.push({ error: String(e && e.stack || e).slice(0, 800) }); }
    finally { console.log(JSON.stringify(rows)); await S.close(); }
})();
