// 말루스 법칙 가상 수업 — 교사(4K 전자칠판, 손가락) + 조 태블릿·노트북을 시나리오(docs/virtual-class/scenario/malus.md)대로 끝까지.
//   node tools/virtual-class/malus/run.cjs /tmp/vc-malus
// 결과: <폴더>/report.json (지표), <폴더>/shots/*.png, <폴더>/student-view/*.txt (학생 역할에게 줄 '보이는 글')
// 제품 코드는 고치지 않는다. 열평형 도구(../thermal/lib.cjs)의 가짜 저장소·파일 서버·기기 흉내를 그대로 씀.
// 카메라 대신 '🖼️ 사진 불러오기' 에 각도마다 짠 사진(레이저 번짐)을 넣는다 — 사진은 학생 브라우저 캔버스로 그림.
'use strict';
const fs = require('node:fs'), path = require('node:path');
const VC = require('../thermal/lib.cjs');
const DIR = path.resolve(process.argv[2] || '/tmp/vc-malus');
fs.mkdirSync(path.join(DIR, 'student-view'), { recursive: true });

const NG = 6, TABLET_ONLY = [1, 2, 3, 4], PAIRED = [5, 6], LOW = [3, 6];
const PLAN = {
    1: { start: 0, end: 180, step: 15, custom: '0,15,30,40,45,50,55,60,65,75,90,105,120,135,150,165,180', runs: 2 },
    2: { start: 0, end: 90, step: 15, runs: 2 },
    3: { start: 0, end: 180, step: 30, runs: 1 },
    4: { start: 0, end: 180, step: 15, runs: 2 },
    5: { start: 0, end: 180, step: 15, runs: 2 },
    6: { start: 0, end: 180, step: 20, runs: 2 }
};
const HYP = { 1: 'cos2', 2: 'cos', 3: null, 4: 'linear', 5: 'cos', 6: 'other' };
const REASON = { 1: '진폭이 cos θ 이고 세기는 진폭의 제곱이라서', 2: '진폭이 cos θ 배가 되니까', 4: '많이 돌릴수록 많이 가려지니까', 5: '성분만 지나가니까 cos', 6: '잘 모르겠음' };
const ANS = { 'my-ml-look': [1, 1, 0, 1, 2, 1], 'my-ml-laser': [1, 1, 0, 1, 0, 1], 'my-ml-dense': [1, 1, 0, 1, 1, 2], 'my-ml-model': [2, 2, 1, 2, 2, 0], 'my-ml-cause': [0, 2, 3, 1, 0, 3] };
const KEYS = ['ml-purpose', 'ml-wave', 'ml-law', 'ml-camera', 'ml-norm', 'ml-resid'];
function rng(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
// 조·회차·각도 → 사진 모양 (선형 세기 peak, 배경, 번짐 위치)
function scene(jo, run, theta, r) {
    const th0 = { 1: 4, 2: -3, 3: 8, 4: 0, 5: -5, 6: 6 }[jo];
    let A = 0.55, B = 0.012, cx = 320, cy = 180;
    if (jo === 1 && run === 2) A *= 0.7;
    if (jo === 3) A = 1.6;                 // 포화: 가운데가 1 을 넘어 잘림
    if (jo === 4) B = 0.09;               // 커튼 안 침
    if (jo === 5 && run === 2) A *= 1.25;
    if (jo === 6 && run === 2 && theta >= 80) { cx = 400; cy = 205; }   // 태블릿이 밀림
    const c = Math.cos((theta - th0) * Math.PI / 180);
    return { peak: A * c * c * (1 + (r() - 0.5) * 0.04), bg: B, cx, cy };
}

(async () => {
    const S = await VC.start({ dir: DIR, role: 'teacher' });
    const rep = { slides: [], resp: {}, gate: {}, groups: {}, keyPresses: 0, pred: {}, notes: [] };
    const tdump = (name, txt) => fs.writeFileSync(path.join(DIR, 'student-view', name + '.txt'), txt);
    const fast = ctx => ctx.addInitScript(() => { try { localStorage.setItem('malus-law-settings-v1', JSON.stringify({ delay: 0 })); localStorage.setItem('lab-flow', 'report'); } catch (e) { /* 무시 */ } });
    try {
        const cls = await S.app.post({ action: 'createClass', ban: 2, nStudents: NG * 2, groupSize: 2, exp: 'malus', stage: 1 });
        if (!cls.ok) throw new Error(cls.error);
        const url = S.ROOT + 'projects/malus-law.html?c=' + cls.classCode + '&s=' + cls.space;
        const G = {};
        for (let jo = 1; jo <= NG; jo++) {
            const tab = TABLET_ONLY.includes(jo);
            const pg = tab ? await S.phone(jo + '조', 'Galaxy Tab S4') : await S.laptop(jo + '조-노트북', 1366);
            await fast(pg.context());
            await pg.goto(url);
            await pg.waitForSelector('#cs-cpick:not([hidden])', { timeout: 20000 });
            await pg.selectOption('#cs-cjo', String(jo)); await pg.selectOption('#cs-cnum', '1'); await pg.click('#cs-cjoin');
            await pg.waitForSelector('#cs-cjoined:not([hidden])', { timeout: 15000 });
            G[jo] = { pg, tab, dev: tab ? '태블릿' : '노트북', r: rng(jo * 97 + 13) };
        }
        await S.shot(G[1].pg, '입장-태블릿'); await S.shot(G[5].pg, '입장-노트북');
        tdump('01-입장-태블릿', await S.seen(G[1].pg)); tdump('01-입장-노트북', await S.seen(G[5].pg));

        // 교사: 4K 전자칠판 150 %, 터치
        const tctx = await S.browser.newContext({ viewport: { width: 2560, height: 1440 }, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
        await tctx.route('**/js/pendulum-config.js', r => r.fulfill({ contentType: 'text/javascript', body: require(path.join(VC.REPO, 'tests', 'fake-lab-store.cjs')).configJs(S.API, { pollSeconds: 3 }) }));
        await tctx.route(/cdn\.jsdelivr|cdnjs/, r => r.fulfill({ contentType: 'text/javascript', body: '' }));
        await tctx.route(/gstatic|accounts\.google|firestore\.googleapis|identitytoolkit|securetoken/, r => r.abort());
        await tctx.addInitScript(u => { localStorage.setItem('lab-store:fake-user', u); }, JSON.stringify(VC.TEACHER));
        const TP = await tctx.newPage(); TP.vcName = 'T';
        TP.on('pageerror', e => S.log.push({ who: 'T', kind: 'pageerror', text: e.message }));
        TP.on('dialog', d => { S.log.push({ who: 'T', kind: 'dialog', text: d.message() }); d.accept().catch(() => {}); });
        await TP.goto(S.ROOT + 'projects/class-teacher.html#class=' + cls.space + '&view=present');
        await TP.waitForSelector('#presentPane.ls-on #pSlides .ls-slide', { timeout: 20000 });

        const swipe = dx => TP.evaluate(dx => { const d = document.getElementById('pSlides'), r = d.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 3;
            const ev = (t, cx) => d.dispatchEvent(new PointerEvent(t, { pointerId: 9, pointerType: 'touch', clientX: cx, clientY: y, bubbles: true })); ev('pointerdown', x); ev('pointerup', x + dx); }, dx);
        const tapT = async sel => { const b = await TP.$(sel); if (!b || !(await b.isVisible())) return false; const bb = await b.boundingBox(); await TP.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); await TP.waitForTimeout(500); return true; };
        const slideInfo = () => TP.evaluate(() => {
            const s = document.querySelector('#pSlides .ls-slide'); if (!s) return null;
            const box = document.getElementById('pSlides');
            let min = 999, at = '';
            const w = document.createTreeWalker(s, NodeFilter.SHOW_TEXT); let t;
            while ((t = w.nextNode())) { const p = t.parentElement, v = t.nodeValue.trim(); if (!v || !p.offsetParent || p.closest('details:not([open]), .ls-teach, svg')) continue; const f = parseFloat(getComputedStyle(p).fontSize); if (f < min) { min = f; at = v.slice(0, 24); } }
            return { title: (s.querySelector('.ls-title') || {}).textContent, over: Math.max(s.scrollHeight - s.clientHeight, box.scrollHeight - box.clientHeight), minPx: min, minAt: at, ratio: +(min / innerHeight * 100).toFixed(2) };
        });
        const lessonDoc = () => S.app.db.docs.get('labClasses/' + cls.space) || {};
        const hiddenOn = pg => pg.evaluate(keys => keys.reduce((o, k) => { const e = document.querySelector('[data-lesson-answer="' + k + '"]'); o[k] = e ? e.classList.contains('cs-ans-hide') : null; return o; }, {}), KEYS);
        const step = (pg, k) => pg.click('nav.steps button[data-step="' + k + '"]').catch(() => {});

        // ── 학생 활동 ──
        // 작은 탭 안에 든 칸이면 그 탭을 엶 (틀로 옮긴 뒤: 6 결과는 점검 · 모델 비교 · 정규화, 7 결론은 결론 쓰기 · 내기)
        const openTabOf = (pg, sel) => pg.evaluate(q => {
            const el = document.querySelector(q), box = el && el.closest('.tab-panel');
            if (!box || box.getClientRects().length) return;
            const b = box.parentElement.querySelector(':scope > nav.subtabs button[data-tab="' + box.dataset.tab + '"]');
            if (b) b.click();
        }, sel).catch(() => {});
        async function predictAndPlan(jo) {
            const g = G[jo], pg = g.pg, p = PLAN[jo];
            await step(pg, 'procedure'); await pg.waitForTimeout(300);
            const lockedTab = await pg.$eval('nav.steps button[data-step="procedure"]', b => b.classList.contains('cs-locked')).catch(() => null);
            const subtab = name => pg.locator('#tutorial-box ~ * , .subtabs button').filter({ hasText: name }).first().click().catch(() => {});
            await subtab('① 예측');
            const canPredict = await pg.isVisible('#hyp-list').catch(() => false);
            rep.pred[jo] = { lockedTab, canPredict };
            if (canPredict && HYP[jo]) { await pg.check('#hyp-list input[value="' + HYP[jo] + '"]').catch(() => {}); await pg.fill('#hyp-reason', REASON[jo] || '').catch(() => {}); }
            if (jo === 1) { await S.shot(pg, '예측'); tdump('04-예측-태블릿', await S.seen(pg)); }
            await subtab('② 계획');
            await pg.fill('#plan-start', String(p.start)).catch(() => {}); await pg.fill('#plan-end', String(p.end)).catch(() => {}); await pg.fill('#plan-step', String(p.step)).catch(() => {});
            if (p.custom) await pg.fill('#plan-custom', p.custom).catch(() => {});
            await pg.fill('#plan-reason', jo === 1 ? '45~60° 에서 모델이 가장 달라서 촘촘히' : '').catch(() => {});
            await pg.dispatchEvent('#plan-start', 'change').catch(() => {});
            if (jo === 1) { await S.shot(pg, '계획'); }
            const start = pg.locator('#btn-plan-start');
            if (await start.isVisible().catch(() => false)) await start.click().catch(() => {});
            rep.pred[jo].planMsg = (await pg.textContent('#plan-msg').catch(() => '')).trim();
        }
        // 측정할 화면: 태블릿 조는 그 태블릿, 노트북 조는 노트북의 '폰 주소'를 태블릿으로 연 화면
        async function measurePage(jo) {
            const g = G[jo];
            if (g.tab) return g.pg;
            if (g.mpg) return g.mpg;
            await step(g.pg, 'data'); await g.pg.waitForTimeout(800);
            let href = await g.pg.$eval('#phone-card a[href*="role=phone"]', a => a.href).catch(() => '');
            if (!href) href = await g.pg.$eval('a[href*="role=phone"]', a => a.href).catch(() => '');
            g.qr = !!href;
            if (jo === 5) { await S.shot(g.pg, '노트북-데이터-QR'); tdump('05-노트북-데이터', await S.seen(g.pg)); }
            if (!href) return null;
            const m = await S.phone(jo + '조-측정태블릿', 'Galaxy Tab S4'); await fast(m.context());
            await m.goto(S.local(href)); await m.waitForTimeout(1500);
            g.mpg = m;
            return m;
        }
        async function photo(pg, sc) {
            const b64 = await pg.evaluate(sc => {
                const c = document.createElement('canvas'); c.width = 640; c.height = 360; const x = c.getContext('2d'), im = x.createImageData(640, 360);
                const enc = v => { v = Math.max(0, Math.min(1, v)); return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)); };
                for (let y = 0; y < 360; y++) for (let X = 0; X < 640; X++) {
                    const d2 = (X - sc.cx) ** 2 + (y - sc.cy) ** 2, lin = sc.bg + sc.peak * Math.exp(-d2 / (2 * 40 * 40)), i = (y * 640 + X) * 4;
                    im.data[i] = enc(lin); im.data[i + 1] = enc(lin * 0.08 + sc.bg * 0.5); im.data[i + 2] = enc(lin * 0.06 + sc.bg * 0.5); im.data[i + 3] = 255;
                }
                x.putImageData(im, 0, 0); return c.toDataURL('image/png').split(',')[1];
            }, sc);
            await pg.setInputFiles('#file-photo', { name: 'shot.png', mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') });
            await pg.waitForFunction(() => !document.getElementById('btn-record').disabled, null, { timeout: 8000 });
        }
        async function measure(jo) {
            const g = G[jo], pg = await measurePage(jo), p = PLAN[jo];
            if (!pg) { g.measured = 'QR 없음'; return; }
            await step(pg, 'data'); await pg.waitForTimeout(500);
            await pg.evaluate(() => { const s = document.getElementById('roi-size'); if (s) { s.value = 260; s.dispatchEvent(new Event('input', { bubbles: true })); } });
            const angles = p.custom ? p.custom.split(',').map(Number) : (() => { const a = []; for (let t = p.start; t <= p.end; t += p.step) a.push(t); return a; })();
            let n = 0;
            for (let run = 1; run <= p.runs; run++) {
                if (run > 1) { await pg.click('#btn-new-run').catch(() => {}); await pg.waitForTimeout(300); }
                for (const th of angles) {
                    await photo(pg, scene(jo, run, th, g.r));
                    await pg.fill('#angle', String(th));
                    await pg.click('#btn-record');
                    await pg.waitForFunction(() => /기록 완료/.test(document.getElementById('rec-status').textContent), null, { timeout: 8000 }).catch(() => {});
                    await pg.waitForTimeout(80);
                    n++;
                }
            }
            g.measured = n;
            g.recStatus = (await pg.textContent('#rec-status').catch(() => '')).trim();
            g.warns = await pg.$$eval('#sat-warn:not([hidden]), #move-warn:not([hidden]), #edge-warn:not([hidden])', es => es.map(e => e.id + ': ' + e.textContent.trim().slice(0, 80))).catch(() => []);
            if (jo === 1 || jo === 3 || jo === 6) { await S.shot(pg, jo + '조-측정'); tdump('05-측정-' + jo + '조', await S.seen(pg)); }
            if (!g.tab) {   // 고른 회차 보내기 → 노트북
                await pg.$$eval('#cs-runs input[type=checkbox]', es => es.forEach(e => { if (!e.checked) e.click(); })).catch(() => {});
                await pg.click('#cs-rsend').catch(() => {}); await pg.waitForTimeout(2500);
                g.sendMsg = (await pg.textContent('#cs-pmsg, .cs-pmsg').catch(() => '')).trim();
                await S.shot(pg, jo + '조-태블릿-보내기'); tdump('05-폰측정-보내기-' + jo + '조', await S.seen(pg));
            }
            g.hscroll = await S.hscroll(pg);
        }
        async function analyse(jo) {
            const g = G[jo], pg = g.pg;
            if (!g.tab) await pg.waitForTimeout(3500);   // 노트북: 자동 불러오기
            await step(pg, 'result'); await pg.waitForTimeout(600);
            await openTabOf(pg, '#model-list');
            for (const k of ['linear', 'cos', 'cos2']) await pg.check('#model-list input[value="' + k + '"]').catch(() => {});
            await pg.waitForTimeout(400);
            g.cnt = (await pg.textContent('#cnt').catch(() => '')).trim();
            g.model = (await pg.textContent('#model-table').catch(() => '')).replace(/\s+/g, ' ').trim();
            g.flags = await pg.$$eval('#tbody tr', rs => rs.filter(r => /⚠|의심|포화/.test(r.textContent)).length).catch(() => 0);
            g.critSummary = (await pg.textContent('#crit-summary').catch(() => '')).trim();
            await openTabOf(pg, '#norm-body');
            if (await pg.isVisible('#norm-gate')) {
                g.normGate = true;
                await pg.fill('#norm-answer', LOW.includes(jo) ? '모르겠음' : '최대 밝기로 나눠서 비율로 본다');
                await pg.click('#btn-norm-open'); await pg.waitForTimeout(500);
            }
            g.norm = (await pg.textContent('#norm-results').catch(() => '')).replace(/\s+/g, ' ').trim().slice(0, 300);
            g.hscrollResult = await S.hscroll(pg);
            if ([1, 2, 3, 4, 5, 6].includes(jo)) { await S.shot(pg, jo + '조-결과'); tdump('06-결과-' + jo + '조-' + g.dev, await S.seen(pg)); }
        }
        async function conclude(jo) {
            const g = G[jo], pg = g.pg;
            await step(pg, 'conclusion'); await pg.waitForTimeout(400);
            await pg.fill('#cer-claim', LOW.includes(jo) ? '각도가 커지면 어두워진다' : '밝기는 cos²θ 에 비례한다').catch(() => {});
            await pg.fill('#cer-evidence', 'cos² 모델 R² 가 가장 큼').catch(() => {});
            await openTabOf(pg, '#btn-send2');
            await pg.click('#btn-send2').catch(() => {}); await pg.waitForTimeout(1500);
            g.send2 = (await pg.textContent('#send2-status').catch(() => '')).trim();
            if (jo === 1) { await S.shot(pg, '결론'); tdump('07-결론-태블릿', await S.seen(pg)); }
        }

        // ── 교사가 수업을 끝까지 ──
        for (let w = 0; w < 30 && !(lessonDoc().lesson || {}).key; w++) await TP.waitForTimeout(300);
        await TP.waitForTimeout(3000);
        rep.gate['첫장'] = await hiddenOn(G[1].pg);
        const seen = new Set(); let guard = 0, lastTitle = '';
        const chasiOf = { purpose: 1, theory: 1, materials: 2, procedure: 2, data: 3, result: 3, conclusion: 4 };
        while (guard++ < 70) {
            const info = await slideInfo(); if (!info) break;
            const L = lessonDoc().lesson || {}, key = L.key || '';
            if (info.title !== lastTitle) {
                lastTitle = info.title;
                const row = Object.assign({ key, stage: L.stage, chasi: chasiOf[L.stage] }, info);
                rep.slides.push(row);
                row.shot = path.basename(await S.shot(TP, 'slide-' + String(rep.slides.length).padStart(2, '0')));
                if (/^my-ml-/.test(key)) {
                    await TP.waitForTimeout(300);
                    let cards = 0;
                    for (let jo = 1; jo <= NG; jo++) {
                        const pg = G[jo].pg;
                        const ok = await pg.waitForSelector('.cs-resp:not([hidden]) .cs-resp-q', { timeout: 12000 }).then(() => true).catch(() => false);
                        if (!ok) continue; cards++;
                        if (jo === 1 || jo === 5) { await S.shot(pg, 'resp-' + key + '-' + G[jo].dev); tdump('03-응답-' + key + '-' + G[jo].dev, await S.seen(pg)); }
                        await pg.click('.cs-resp-choices button[data-ch="' + ANS[key][jo - 1] + '"]');
                    }
                    await TP.waitForTimeout(4500);
                    const cnt = await TP.$$eval('#pSlides .ls-cnt', es => es.map(e => +e.textContent || 0)).catch(() => []);
                    rep.resp[key] = { cards, of: NG, counted: cnt.reduce((a, b) => a + b, 0) };
                    await S.shot(TP, 'resp-' + key + '-모음');
                }
                // 단계 처음: 가림 확인 + 조 활동
                const sk = L.stage || '';
                if (sk && !seen.has('stage:' + sk) && (L.mode !== 'look' || /purpose|theory|materials/.test(sk))) {
                    seen.add('stage:' + sk);
                    rep.gate['시작-' + sk] = await hiddenOn(G[1].pg);
                    if (sk === 'procedure') for (let jo = 1; jo <= NG; jo++) await predictAndPlan(jo);
                    if (sk === 'data') { for (let jo = 1; jo <= NG; jo++) await measure(jo); }
                    if (sk === 'result') for (let jo = 1; jo <= NG; jo++) await analyse(jo);
                    if (sk === 'conclusion') for (let jo = 1; jo <= NG; jo++) await conclude(jo);
                }
            }
            // 풀이 연 뒤 가림 확인용: ml-law 장 전·후
            if (key === 'ml-law' && !seen.has('law-before')) { seen.add('law-before'); rep.gate['ml-law-풀이전'] = await hiddenOn(G[1].pg); }
            const before = JSON.stringify([lessonDoc().lesson, info.title]);
            await swipe(-260); await TP.waitForTimeout(900);
            if (await tapT('#pOpenPop .kit-btn.primary')) await TP.waitForTimeout(1200);
            if (key === 'ml-law' && !seen.has('law-after')) { seen.add('law-after'); await TP.waitForTimeout(1500); rep.gate['ml-law-풀이뒤'] = await hiddenOn(G[1].pg); }
            const after = JSON.stringify([lessonDoc().lesson, (await slideInfo() || {}).title]);
            if (after === before) { rep.end = { title: info.title, toast: ((await TP.textContent('#pToast').catch(() => '')) || '').trim() }; break; }
        }
        rep.gate['끝'] = await hiddenOn(G[1].pg);
        const content = require('../../../js/lesson-content/malus.js').lesson, mins = {};
        Object.values(content.stages).flat().forEach(s => { mins[s.title] = s.min; });
        rep.slides.forEach(s => { s.min = mins[s.title] || 0; });
        rep.chasiMin = [1, 2, 3, 4].map(c => rep.slides.filter(s => s.chasi === c).reduce((a, s) => a + s.min, 0));
        // 교사 📋 진행 상황 → 제출
        if (await tapT('#btnPExit')) {
            await TP.waitForTimeout(1500);
            await S.shot(TP, '진행상황');
            for (const b of await TP.$$('#rpTabs button')) if (/제출/.test(await b.textContent())) { await b.click(); await TP.waitForTimeout(2000); }
            rep.teacherSubmit = (await TP.textContent('#runPop').catch(() => '')).replace(/\s+/g, ' ').slice(0, 2500);
            await S.shot(TP, '진행상황-제출');
        }
        for (let jo = 1; jo <= NG; jo++) { const g = G[jo]; rep.groups[jo] = { dev: g.dev, qr: g.qr, measured: g.measured, recStatus: g.recStatus, warns: g.warns, sendMsg: g.sendMsg, cnt: g.cnt, model: g.model, flags: g.flags, crit: g.critSummary, normGate: g.normGate, norm: g.norm, send2: g.send2, hscroll: g.hscroll, hscrollResult: g.hscrollResult }; }
        rep.errors = S.log.filter(l => /pageerror/.test(l.kind));
        rep.dialogs = S.log.filter(l => /dialog/.test(l.kind));
    } catch (e) { rep.crash = String(e && e.stack || e); }
    finally {
        fs.writeFileSync(path.join(DIR, 'report.json'), JSON.stringify(rep, null, 1));
        await S.close();
        console.log(JSON.stringify({ slides: rep.slides.length, crash: rep.crash, end: rep.end, resp: rep.resp, chasiMin: rep.chasiMin, errors: (rep.errors || []).length }, null, 1));
    }
})();
