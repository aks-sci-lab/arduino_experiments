// 가족 필름통 로켓 가상 수업 (모든 기능): 수업 전 준비(설명 장 AI 고치기 · 페이지 글 고치기) → 수업 만들기(팀) → 🎬 발표 보기 → 폰 입장
//   → 들어가기 · 1차시 열리는 시간 · 2차시 로켓 높이 · 정리까지. 2026-12-09 전체 기능 가상 수업에서 쓴 대본을 저장소로 옮김 (리빌딩 0단계 ②).
//   node tools/virtual-class/rocket/run.cjs [작업 폴더]        맨 끝에 "ok": true 가 나오면 끝까지 간 것 (아니면 "error" 와 함께 끝 코드 1)
// 예전 tools/virtual-class/rocket5/smoke.cjs 는 '처음 생각 한 화면'(PR #246) 뒤로 중간에서 멈춘다 — 이 파일을 쓴다. 공통 부품은 ../rocket5/lib.cjs · team.cjs · ../prep.cjs
'use strict';
const path = require('node:path'), assert = require('node:assert/strict');
const VC = require('../rocket5/lib.cjs'), R = require('../rocket5/team.cjs'), P = require('../prep.cjs');
(async () => {
    const S = await VC.start({ dir: path.resolve(process.argv[2] || '/tmp/vc-rocket'), role: 'teacher' });
    const res = {};
    try {
        // 교사: ⚙ 설정 → 수업 만들기 → 실험 필름통 로켓 → 팀 수 6 → 만들기 → 큰 QR → 🎬 발표 보기 (4K 100 %)
        // 수업 전 (선생님 노트북): 설명 장 AI 고치기 · 페이지 글 고치기
        const TL = await S.teacher({ width: 1366, height: 900 }, 1, 'TL'); await P.route(TL.context());
        res.prep = await P.prep(S, TL, { exp: 'rocket', page: 'film-rocket.html', slide: 0, req: '첫 장을 초등학생도 읽게 더 짧고 쉽게',
            lesson: t => ({ summary: '첫 장을 짧게 고침.', slides: [{ from: 1, title: t[0], body: '<p>필름통에 물과 발포비타민을 넣고 뚜껑을 닫으면 <b>펑!</b> 날아감.</p>' }] }),
            peClick: 'h1, h2', peText: '🚀 우리 가족 필름통 로켓' }, (pg, l) => S.shot(pg, l));
        const T = await S.teacher({ width: 3840, height: 2160 }, 1.5);
        await T.goto(S.ROOT + 'projects/class-teacher.html');
        await T.waitForSelector('#btnGoMake:visible', { timeout: 15000 });
        await T.click('#btnGoMake');
        await T.selectOption('#inExp', 'rocket');
        await T.waitForSelector('#rowTeams:not([hidden])');
        await T.fill('#inBan', '1'); await T.fill('#inTeams', '6');
        await S.shot(T, '수업만들기');
        await T.click('#btnCreate');
        await T.waitForSelector('#classOut:not([hidden])', { timeout: 15000 });
        await S.shot(T, '큰QR');
        res.code = (await T.textContent('#outCode')).trim();
        res.link = S.local(await T.getAttribute('#outLink', 'href'));
        res.toRun = (await T.textContent('#btnToRun')).trim();
        await T.click('#btnToRun');
        await T.waitForSelector('#presentPane:not([hidden]) #pSlides .ls-slide', { timeout: 15000 });
        res.first = await S.title(T);
        res.font100 = await S.minFont(T);
        // 폰 둘: A iPhone 13, C Pixel 7
        await S.shot(T, '첫장-고친장');
        const A = await S.phone('A'), C = await S.phone('C', 'Pixel 7'), D = await S.phone('D', 'Galaxy S9+');
        res.enterA = await S.enter(A, res.link, '별빛가족');
        res.enterC = await S.enter(C, res.link, '할머니와 나');
        res.enterD = await S.enter(D, res.link, '초3 민준이네');
        await S.shot(A, '입장');
        res.hscrollA = await S.hscroll(A);
        // 들어가기: 처음 생각 세 가지 한 화면 (힘·가속도·압력)
        res.force = await S.toSlide(T, /내 생각은/);
        await A.waitForTimeout(4000);
        await S.shot(T, '처음생각-장');
        res.A_force = await S.scr(A, 300);
        const think = async (pg, picks, shotAt) => { for (const [c, k] of picks) { const b = pg.locator('.ev-think1[data-c="' + c + '"] .ev-choice[data-k="' + k + '"]'); if (await b.count()) { await b.first().click(); await pg.waitForTimeout(600); if (shotAt === c) await S.shot(pg, '처음생각-' + c); } } };
        await think(A, [['force', 'ok'], ['accel', 'ok'], ['pressure', 'ok']], 'force');
        await think(C, [['force', 'have'], ['accel', 'fast'], ['pressure', 'push']], 'accel');
        await think(D, [['force', 'fast'], ['accel', 'fast']], '');   // 초3: 둘만 고르고 멈춤
        res.D_think = await S.scr(D, 300);
        await S.shot(C, '처음생각-셋다고름');
        await S.sendNow(A); await S.sendNow(C); await S.sendNow(D);
        await T.waitForTimeout(5000);
        res.ans_force = (await S.answers(T)).slice(0, 500);
        await S.shot(T, '처음생각-모음');
        await S.next(T); await T.waitForTimeout(1500); res.reveal = await S.title(T); await S.shot(T, '핵심개념-풀이');
        await A.waitForTimeout(3000); res.A_after_reveal = await S.scr(A, 400); await S.shot(A, '풀이뒤-폰');
        // 1차시 열기까지
        res.askT1 = await S.toSlide(T, /펑/);
        if (await T.isVisible('#pOpenPop')) { await T.waitForTimeout(750); await T.click('#pOpenPop .kit-btn.primary'); await T.waitForTimeout(1500); }
        res.t1first = await S.title(T);
        res.plan = await S.toSlide(T, /우리 팀 실험 계획/);
        await A.waitForTimeout(4000);
        res.A_plan0 = await S.scr(A, 300);
        // 놓친 퀴즈가 먼저 나올 수 있음 (고친 판: 다음 응답 장 앞에 한 번)
        for (let g = 0; g < 4; g++) { const id = await S.screen(A); if (id === 'q-gas') await S.pick(A, '이산화'); else if (id === 'q-control') await S.pick(A, '무엇 때문에'); else break; await A.waitForTimeout(800); }
        await S.waitScreen(A, 't1-var');
        await S.pick(A, '물의 양');
        res.planVals = [await R.planTo(S, A, 0, '10 mL'), await R.planTo(S, A, 1, '20 mL')];
        await S.pick(A, '길어질');
        await A.click('#ev-plan-send'); await S.waitScreen(A, 'sent');
        // C(할머니와 나): 같은 계획 화면을 사람처럼 — 비타민 양
        try { for (let g = 0; g < 4; g++) { const id = await S.screen(C); if (id === 'q-gas') await S.pick(C, '무거워'); else if (id === 'q-control') await S.pick(C, '여러 가지'); else break; await C.waitForTimeout(800); }
            res.C_plan0 = await S.scr(C, 400); await S.pick(C, '비타민'); res.C_planVals = [await R.planTo(S, C, 0, '½ 알'), await R.planTo(S, C, 1, '1 알')]; await S.pick(C, '짧아질'); await C.click('#ev-plan-send'); } catch (e) { res.C_planErr = String(e.message).slice(0, 200); res.C_planNow = await S.scr(C, 400); }
        res.D_plan = await S.scr(D, 400); await S.shot(D, '계획-초3');
        await S.sendNow(A); await S.sendNow(C); await T.waitForTimeout(5000);
        res.ans_plan = (await S.answers(T)).slice(0, 400);
        await S.shot(T, '계획-모음');
        // do-t1 → 안전 → 조건 → ⏱ 3초 한 번 (스모크라 짧게)
        res.do = await S.toSlide(T, /이제 폰으로 재기/);
        await A.waitForTimeout(4000);
        // 지금 흐름(PR #225): ① 한 번 → ② 한 번 → 도전 (맞출 때까지). 예전의 '같은 조건 한 번 더'는 없어져서 뺌 (2026-12-10 저장소로 옮기며)
        res.run1 = await R.run1(S, A, [{ v: 0, s: 1.5 }, { v: 1, s: 2.2 }]);
        res.runC = await R.run1(S, C, [{ v: 0, s: 2.5 }, { v: 1, s: 1.6 }]).catch(e => [{ err: e.message }]);
        await S.shot(C, '1차시-결과');
        await S.toSlide(T, /도전: 목표 시간/); await A.waitForTimeout(4000);
        res.ch1 = await R.challenge(S, A, 't1', { to: '10 mL', s: 2.0 });
        res.ch1b = await R.challenge(S, A, 't1', { to: '20 mL', s: 15.0 });   // 다시 도전
        res.ch1val = await A.evaluate(() => window.__filmRocket.state().t1.challenge.map(c => c.value + ':' + c.y));
        res.trials = await A.evaluate(() => window.__filmRocket.state().t1.trials.map(t => [t.value, t.y, t.method]));
        // 2차시 열기 (#209: 마지막 장 다음 = 열까요?)
        res.askT2 = await S.toSlide(T, /로켓을 만들기/);
        if (await T.isVisible('#pOpenPop')) { await T.waitForTimeout(750); await T.click('#pOpenPop .kit-btn.primary'); await T.waitForTimeout(2500); }
        res.t2first = await S.title(T);
        await S.waitScreen(A, 't2-build', 20000);
        for (const k of ['body', 'fins', 'nose', 'clay']) await A.click('[data-build="' + k + '"]');
        await A.click('#ev-build-done'); await S.sendNow(A); await T.waitForTimeout(5000);
        res.ans_build = (await S.answers(T)).slice(0, 200);
        // 2차시 계획 → do-t2 → 🎥 한 발 80 %
        await S.toSlide(T, /로켓은 왜 솟고/); await A.waitForTimeout(4000);
        for (let g = 0; g < 4; g++) { const id = await S.screen(A); if (id === 'q-action') await A.click('.ev-choice[data-k="ok"]'); else if (id === 'q-mass') await A.click('.ev-choice[data-k="ok"]'); else break; await A.waitForTimeout(800); }
        await S.toSlide(T, /우리 팀 실험 계획/); await A.waitForTimeout(4000);
        await S.waitScreen(A, 't2-var'); await S.pick(A, '몸체 질량'); await S.planStep(A, 1, 1); await S.pick(A, '낮아질');
        await A.click('#ev-plan-send'); await S.waitScreen(A, 'sent');
        await S.toSlide(T, /이제 폰으로 쏘기/); await A.waitForTimeout(4000);
        res.A_do2 = await S.scr(A, 300);
        res.run2 = await R.run2(S, A, [{ v: 0, pct: 80 }, { v: 1, hand: 'low' }]);
        res.trials2 = await A.evaluate(() => window.__filmRocket.state().t2.trials.map(t => [t.value, t.pct, t.method]));
        // 최종 판(2026-12-06): 2차시 도전 → 정리(처음·지금 생각 → 정리 문장) → 결과 카드 → ✅ 수업 마치기 (6차는 여기까지 못 감)
        await S.toSlide(T, /도전: 딱 아이 키/); await A.waitForTimeout(4000);
        res.ch2 = await R.challenge(S, A, 't2', { pct: 96 });
        res.askEnd = await S.toSlide(T, /처음 생각, 지금 생각/);
        if (await T.isVisible('#pOpenPop')) { await T.waitForTimeout(750); await T.click('#pOpenPop .kit-btn.primary'); await T.waitForTimeout(2500); }
        await A.waitForTimeout(4000);
        const endThink = async (pg, picks, tag) => { const seen = [];
            for (let g = 0; g < 10; g++) { const id = await S.screen(pg); seen.push(id);
                if (/^q-/.test(id)) { await pg.click('.ev-choice[data-k="ok"]').catch(() => {}); }
                else if (/^end-(force|accel|pressure)$/.test(id)) { await pg.click('.ev-choice[data-k="' + (picks[id.slice(4)] || 'ok') + '"]').catch(() => {});  }
                else break;
                await pg.waitForTimeout(700);
                if ((await S.screen(pg)) !== id) continue;
                const nb = pg.locator('.ev-screen button:visible:not([disabled])').filter({ hasText: /다음|→/ }).last();
                if (!(await nb.count())) break; await nb.click(); await pg.waitForTimeout(700); }
            return seen; };
        await S.shot(A, '다시풀기-A-첫화면');
        res.endSeen = await endThink(A, {}, 'A'); await S.shot(A, '다시풀기-A-끝');
        res.endSeenC = await endThink(C, { force: 'have', accel: 'ok', pressure: 'push' }, 'C');
        res.endSeenD = await endThink(D, { force: 'fast', accel: 'fast', pressure: 'push' }, '');
        await S.sendNow(A); await S.sendNow(C); await S.sendNow(D); await T.waitForTimeout(5000);
        res.ans_end = (await S.answers(T)).slice(0, 600);
        await S.shot(T, '다시풀기-모음');
        res.confused = await T.evaluate(() => (document.body.innerText.match(/아직 헷갈리는[^\n]*(\n[^\n]*){0,4}/) || [''])[0]);
        await S.next(T); await A.waitForTimeout(4000); res.A_compare = await S.scr(A, 300); res.C_compare = await S.scr(C, 500);
        await S.shot(C, '처음지금-비교-C'); await S.shot(T, '처음지금-장');
        await S.toSlide(T, /무엇이 결과를/); await A.waitForTimeout(4000);
        res.A_sent0 = await S.scr(A, 500);
        const box = A.locator('[data-concl]').first();
        if (await box.locator('[data-dir="up"]').count()) { await box.locator('[data-dir="up"]').click(); await A.waitForTimeout(300); res.numcheck = await box.locator('.ev-numcheck').isVisible(); await box.locator('[data-why]').first().click(); }
        if (await A.isVisible('#ev-concl-send')) await A.click('#ev-concl-send');
        await S.sendNow(A); await T.waitForTimeout(4000);
        res.ans_cause = (await S.answers(T)).slice(0, 400);
        await S.toSlide(T, /오늘의 결과 카드/); await A.waitForTimeout(4000);
        res.A_card = await S.scr(A, 300);
        await S.shot(A, '결과카드');
        T.once('dialog', d => { res.doneDialog = d.message().slice(0, 200); });
        await T.click('#btnPExit'); await T.waitForTimeout(1500); await S.shot(T, '진행상황'); res.pop = (await T.textContent('#rpCare').catch(() => '')).replace(/\s+/g, ' ').slice(0, 500);
        await T.click('#btnRunPopDone'); await T.click('.kit-popup .kit-btn.primary, .kit-popup .kit-btn.danger'); await T.waitForTimeout(3000);
        await A.waitForTimeout(6000); res.A_done = await S.scr(A, 300); res.C_done = await S.scr(C, 300); res.D_done = await S.scr(D, 300);
        await S.shot(A, '수업끝-A'); await S.shot(D, '수업끝-D'); await S.shot(T, '수업끝-전자칠판');
        res.over = await S.overflow(T);
        res.out = S.out('smoke');
        res.log = S.log.filter(l => l.kind === 'pageerror');
        assert.deepEqual(res.trials.map(t => t[1]), [1.5, 2.2], '1차시: ① 한 번 · ② 한 번');
        assert.deepEqual(res.trials2.map(t => t[0]), [0, 2], '2차시: ① 한 번 · ② 한 번');
        assert.deepEqual(res.log, [], '페이지 오류 없음');
        res.ok = true;
    } catch (e) { res.error = String(e && e.stack || e).slice(0, 1500); }
    finally { console.log(JSON.stringify(res, null, 1)); await S.close(); if (!res.ok) process.exitCode = 1; }
})();
