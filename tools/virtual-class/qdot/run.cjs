// 탄소 양자점 형광 가상 수업 — 교사(4K 전자칠판, 손가락) + 노트북 5조(조 폰으로 재기) + 태블릿 3조를 시나리오(docs/virtual-class/scenario/qdot.md)대로 끝까지.
//   node tools/virtual-class/qdot/run.cjs /tmp/vc-qdot
// 결과: <폴더>/report.json (지표), <폴더>/shots/*.png, <폴더>/student-view/*.txt (학생 역할에게 줄 '보이는 글')
// 제품 코드는 고치지 않는다. 열평형 도구(../thermal/lib.cjs)의 가짜 저장소·파일 서버·기기 흉내를 그대로 씀.
// 카메라는 가짜(캔버스 captureStream): window.__qd = { mode: 'color'|'spec'|'cal', peak, fwhm, inten } 로 장면을 바꿈.
//   자동 노출이면 화면 밝기가 늘 비슷하고 노출 시간이 바뀜, 🔒(exposureMode manual)이면 노출이 그대로라 화면 밝기가 세기를 따라감.
'use strict';
const fs = require('node:fs'), path = require('node:path');
const VC = require('../thermal/lib.cjs');
const DIR = path.resolve(process.argv[2] || '/tmp/vc-qdot');
fs.mkdirSync(path.join(DIR, 'student-view'), { recursive: true });

// ── 짠 측정값 (시나리오 3장) ──
function rng(seed) { let s = seed * 7919 + 12345; for (let i = 0; i < 5; i++) s = (s * 16807) % 2147483647; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
const truth = (heat, ratio, r) => ({
    peak: 452 + 0.30 * (heat - 60) - 6 * (ratio - 1) + (r() - 0.5) * 6,
    fwhm: 70 + 0.15 * (heat - 60),
    inten: (heat <= 180 ? 0.45 + 0.35 * (heat - 60) / 120 : 0.8 - 0.3 * (heat - 180) / 60) * (1 + 0.08 * (ratio - 1))
});
const NG = 8, TABLET = [6, 7, 8], LOW = [3, 6];
const PLAN = {
    1: { change: 'heat', s: [60, 120, 180, 240].map(h => ({ heat: h })) },
    2: { change: 'heat', nolock: true, s: [60, 120, 180, 240].map(h => ({ heat: h })) },
    3: { change: 'heat', s: [{ heat: 60 }, { heat: 120 }, { heat: 180, dilution: '원액' }, { heat: 240, dilution: '원액' }], ignoreWarn: true, noSend: true },
    4: { change: 'ratio', s: [0.5, 1, 2, 3].map(u => ({ heat: 120, urea: u })) },
    5: { change: 'ratio', s: [1, 2, 1, 2].map(u => ({ heat: 120, urea: u })) },
    6: { change: 'heat', s: [60, 180, 240].map(h => ({ heat: h })), noSpec: true },
    7: { change: 'heat', s: [{ heat: 60 }, { heat: 120 }, { heat: 180, light: '395 nm' }, { heat: 240, light: '395 nm' }], ignoreWarn: true },
    8: { change: 'heat', s: [{ heat: 60, close: true }, { heat: 120 }, { heat: 180 }, { heat: 240 }] }
};
const VCARD = { 1: ['60초', '240초', 'up'], 2: ['60초', '240초', 'up'], 3: ['60초', '240초', 'down'], 4: ['1:0.5', '1:3', 'up'], 5: ['1:1', '1:2', 'up'], 6: ['60초', '240초', 'down'], 7: ['60초', '240초', 'up'], 8: ['60초', '240초', 'up'] };
const THINK = { 1: '가열하면 알갱이 크기가 달라져서 색이 다르다?', 2: '탄 정도가 달라서?', 3: '모르겠음', 4: '오래 데우면 더 진해져서 색이 변한다', 5: '구조가 바뀌어 띠 틈이 달라졌을 것 같다', 6: '색이 다름', 7: '가열 시간에 따라 에너지가 달라서', 8: '크기가 커지면 빨강 쪽?' };
const ANS = { 'my-qd-look': [2, 0, 3, 2, 0, 1, 0, 2], 'my-qd-mix': [2, 2, 1, 2, 2, 2, 0, 2], 'my-qd-size': [1, 1, 0, 1, 1, 0, 1, 1] };
const KEYS = ['qd-measure', 'qd-box', 'qd-energy', 'qd-stokes', 'qd-heat-dir', 'qd-hue', 'qd-auto', 'qd-microwave'];

// 가짜 카메라 (학생 기기 init script)
const FAKE_CAM = () => {
    const cv = document.createElement('canvas'); cv.width = 960; cv.height = 540; const c = cv.getContext('2d');
    window.__qd = window.__qd || { mode: 'color', peak: 470, fwhm: 80, inten: 0.6, close: false };
    const set = { exposureMode: 'continuous', exposureTime: 333, iso: 400, colorTemperature: 5000, whiteBalanceMode: 'continuous' };
    let lockGain = null;
    function wl(l) { let r = 0, g = 0, b = 0;
        if (l < 440) { r = -(l - 440) / 60; b = 1; } else if (l < 490) { g = (l - 440) / 50; b = 1; } else if (l < 510) { g = 1; b = -(l - 510) / 20; }
        else if (l < 580) { r = (l - 510) / 70; g = 1; } else if (l < 645) { r = 1; g = -(l - 645) / 65; } else { r = 1; }
        return [r, g, b]; }
    function gain() {
        const q = window.__qd, I = q.inten * (q.close ? 3 : 1);
        if (set.exposureMode === 'manual') { if (lockGain == null) lockGain = 0.6 / I; set.exposureTime = 333 * lockGain / (0.6 / 0.6); return I * lockGain; }
        lockGain = null; set.exposureTime = Math.round(333 * 0.6 / I); return Math.min(1.6, 0.85 * (q.close ? 1.8 : 1));
    }
    function draw() {
        const q = window.__qd, W = cv.width, H = cv.height, k = gain();
        c.fillStyle = '#050508'; c.fillRect(0, 0, W, H);
        if (q.mode === 'color') {
            const [r, g, b] = wl(q.peak), wh = Math.min(0.45, (q.fwhm - 60) / 200);
            const col = [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(255 * k * ((1 - wh) * v + wh * 0.8)))));
            const grd = c.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, H * 0.45);
            grd.addColorStop(0, 'rgb(' + col + ')'); grd.addColorStop(0.6, 'rgb(' + col + ')'); grd.addColorStop(1, '#050508');
            c.fillStyle = grd; c.fillRect(0, 0, W, H);
        } else {
            const x0 = 0.05 * W, x1 = 0.95 * W;
            for (let x = Math.floor(x0); x <= x1; x++) {
                const l = 380 + (x - x0) / (x1 - x0) * 340; let a;
                if (q.mode === 'cal') a = [435.8, 546.1, 611.6].reduce((s, m, i) => s + [0.8, 1, 0.7][i] * Math.exp(-((l - m) ** 2) / 8), 0) + 0.04;
                else { const sd = q.fwhm / 2.355; a = Math.exp(-((l - q.peak) ** 2) / (2 * sd * sd)) * Math.min(1.4, k); }
                const [r, g, b] = wl(l); c.fillStyle = 'rgb(' + [r, g, b].map(v => Math.min(255, Math.round(255 * a * (0.35 + 0.65 * v)))) + ')';
                c.fillRect(x, H * 0.42, 1, H * 0.16);
            }
        }
        requestAnimationFrame(draw);
    }
    draw();
    navigator.mediaDevices = navigator.mediaDevices || {};
    navigator.mediaDevices.getUserMedia = async () => {
        const s = cv.captureStream(30), tr = s.getVideoTracks()[0];
        tr.getCapabilities = () => ({ exposureMode: ['continuous', 'manual'], exposureTime: { min: 1, max: 5000, step: 1 }, iso: { min: 50, max: 3200, step: 1 }, whiteBalanceMode: ['continuous', 'manual'], colorTemperature: { min: 2500, max: 7500, step: 100 } });
        tr.getSettings = () => Object.assign({}, set);
        tr.applyConstraints = async k => { (k.advanced || []).forEach(x => Object.assign(set, x)); };
        return s;
    };
};

(async () => {
    const S = await VC.start({ dir: DIR, role: 'teacher' });
    const rep = { slides: [], resp: {}, gate: {}, groups: {}, touchOnly: true, times: {} };
    const tdump = (name, txt) => fs.writeFileSync(path.join(DIR, 'student-view', name + '.txt'), txt);
    const camCtx = async pg => { await pg.context().addInitScript(FAKE_CAM); };
    try {
        const cls = await S.app.post({ action: 'createClass', ban: 2, nStudents: NG * 2, groupSize: 2, exp: 'qdot', stage: 1 });
        if (!cls.ok) throw new Error(cls.error);
        const url = S.ROOT + 'projects/quantum-dot.html?c=' + cls.classCode + '&s=' + cls.space;
        const G = {};
        for (let jo = 1; jo <= NG; jo++) {
            const tab = TABLET.includes(jo);
            const pg = tab ? await S.phone(jo + '조', 'Galaxy Tab S4 landscape') : await S.laptop(jo + '조', jo % 2 ? 1366 : 1280);
            if (tab) await camCtx(pg);
            await pg.goto(url);
            await pg.waitForSelector('#cs-cpick:not([hidden])', { timeout: 20000 });
            await pg.selectOption('#cs-cjo', String(jo)); await pg.selectOption('#cs-cnum', '1'); await pg.click('#cs-cjoin');
            await pg.waitForSelector('.cs-chip:visible, #cs-cjoined:visible', { timeout: 15000 });
            G[jo] = { pg, tab, dev: tab ? '갤럭시 탭 가로' : (jo % 2 ? '노트북 1366' : '노트북 1280'), n: 0, min: 0, msgs: [] };
        }
        await S.shot(G[1].pg, '입장-노트북'); await S.shot(G[6].pg, '입장-태블릿');
        tdump('01-입장-노트북', await S.seen(G[1].pg)); tdump('01-입장-태블릿', await S.seen(G[6].pg));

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
            const clone = s.cloneNode(true); clone.querySelectorAll('svg, details, .ls-teach, .ls-note').forEach(e => e.remove());
            return { title: (s.querySelector('.ls-title') || {}).textContent, chars: clone.textContent.replace(/\s+/g, '').length,
                over: Math.max(s.scrollHeight - s.clientHeight, box.scrollHeight - box.clientHeight), minPx: min, minAt: at, ratio: +(min / innerHeight * 100).toFixed(2) };
        });
        const lessonDoc = () => S.app.db.docs.get('labClasses/' + cls.space) || {};
        const hiddenOn = pg => pg.evaluate(keys => keys.reduce((o, k) => { const e = document.querySelector('[data-lesson-answer="' + k + '"]'); o[k] = e ? e.classList.contains('cs-ans-hide') : null; return o; }, {}), KEYS);
        const step = async (pg, s) => { await pg.click('nav.steps button[data-step="' + s + '"]').catch(() => {}); await pg.waitForTimeout(400); };

        // ── 측정: 한 기기(폰 또는 태블릿)에서 시료 하나 ──
        async function measureOne(jo, M, k, first) {
            const P = PLAN[jo], sp = P.s[k], r = rng(jo * 97 + k * 13);
            const t = truth(sp.heat, sp.urea || 1, r);
            const tab = async name => { await M.click('#qdTabs button[data-tab="' + name + '"]'); await M.waitForTimeout(300); };
            await tab('sample');
            if (first && await M.$('#var-now input[value="' + P.change + '"]')) await M.check('#var-now input[value="' + P.change + '"]');
            await M.fill('#in-heat', String(sp.heat)); await M.fill('#in-citric', '1'); await M.fill('#in-urea', String(sp.urea || 1));
            await M.selectOption('#in-dilution', sp.dilution || '1:10'); await M.selectOption('#in-light', sp.light || '365 nm');
            await M.waitForTimeout(300);
            const warn = M.locator('.tab-panel[data-tab="sample"] [data-var-warn]');
            const out = { heat: sp.heat, urea: sp.urea || 1, peakTrue: +t.peak.toFixed(1) };
            if (await warn.isVisible().catch(() => false)) {
                out.warn = (await warn.textContent()).replace(/\s+/g, ' ').slice(0, 200);
                if (k === 2 && [3, 7].includes(jo)) { await S.shot(M, jo + '조-두가지경고'); tdump('05-경고-' + jo + '조', await S.seen(M)); }
                if (P.ignoreWarn) await warn.locator('[data-var-ok]').click(); else await warn.locator('[data-var-fix]').click();
            }
            await M.evaluate(o => Object.assign(window.__qd, o), { mode: 'color', peak: t.peak, fwhm: t.fwhm, inten: t.inten, close: !!sp.close });
            await tab('color');
            if (first) {
                await M.click('#btn-cam'); await M.waitForTimeout(800);
                if (!P.nolock) { await M.click('#btn-lock'); await M.waitForTimeout(300); }
                out.camMsg = ((await M.textContent('#cam-msg').catch(() => '')) || '').trim();
            }
            await M.waitForTimeout(500);
            out.clip = await M.isVisible('#clip-warn');
            if (out.clip && jo === 8) { await S.shot(M, '8조-포화'); }
            await M.click('#btn-color'); await M.waitForTimeout(700);
            out.colorMsg = ((await M.textContent('#color-msg')) || '').trim();
            if (!P.noSpec) {
                await tab('spec');
                if (first) {
                    await M.evaluate(() => { window.__qd.mode = 'cal'; document.getElementById('cal-box').open = true; }); await M.waitForTimeout(500);
                    await M.click('#btn-cal-shot'); await M.waitForTimeout(800); await M.click('#btn-cal-auto'); await M.waitForTimeout(200);
                    if (!(await M.isDisabled('#btn-cal-save'))) await M.click('#btn-cal-save');
                    out.cal = ((await M.textContent('#cal-msg')) || '').trim().slice(0, 160);
                    if (jo === 1 || jo === 6) { await S.shot(M, jo + '조-분광기보정'); }
                }
                await M.evaluate(() => { window.__qd.mode = 'spec'; }); await M.waitForTimeout(500);
                await M.click('#btn-spec'); await M.waitForTimeout(800);
                out.specMsg = ((await M.textContent('#spec-msg')) || '').trim();
            }
            await tab('save');
            await M.click('#btn-save'); await M.waitForTimeout(400);
            out.saveMsg = ((await M.textContent('#save-msg')) || '').trim();
            if (k === 0 && (jo === 1 || jo === 7)) { await S.shot(M, jo + '조-저장'); tdump('05-저장-' + jo + '조', await S.seen(M)); }
            return out;
        }
        async function measureGroup(jo) {
            const g = G[jo], P = PLAN[jo], L = LOW.includes(jo) ? 1.4 : 1;
            let M = g.pg;
            if (!g.tab) {
                await step(g.pg, 'data');
                await g.pg.waitForSelector('#phone-card a[href*="role=phone"]', { state: 'attached', timeout: 15000 });
                const link = await g.pg.getAttribute('#phone-card a[href*="role=phone"]', 'href');
                if (jo === 1) { await S.shot(g.pg, '노트북-폰QR카드'); tdump('05-노트북-QR카드', await S.seen(g.pg)); }
                M = await S.phone(jo + '조-폰'); await camCtx(M);
                await M.goto(new URL(link, S.ROOT + 'projects/').href);
                await M.waitForSelector('#qdTabs', { state: 'attached', timeout: 15000 });
                g.phone = M;
                if (jo === 1) { await S.shot(M, '폰-첫화면'); tdump('05-폰-첫화면', await S.seen(M)); }
            } else await step(M, 'data');
            let used = 0; g.samples = [];
            for (let k = 0; k < P.s.length; k++) {
                const cost = (k === 0 ? 6 : (g.tab ? 3.5 : 3)) * L * (P.noSpec ? 0.7 : 1);
                if (used + cost > 20) { g.cut = P.s.length - k; break; }
                g.samples.push(await measureOne(jo, M, k, k === 0)); used += cost;
            }
            g.used = +used.toFixed(1);
            // 보내기
            if (!g.tab) {
                if (!P.noSend) { await M.click('#cs-rall').catch(() => {}); await M.click('#cs-rsend').catch(() => {}); await M.waitForTimeout(1500); }
                g.sendMsg = ((await M.textContent('#cs-pmsg').catch(() => '')) || '').trim();
                if (jo === 1 || jo === 3) { await S.shot(M, jo + '조-폰-보내기'); tdump('05-폰-보내기-' + jo + '조', await S.seen(M)); }
                g.hscrollPhone = await S.hscroll(M);
            } else {
                // 태블릿: 사람처럼 — 보이는 '보내기' 단추를 찾음. 없으면 중(7·8조)은 '👥 조 공유' 접기를 열어 📤, 하(6조)는 못 찾음
                const vis = await M.locator('button:visible').filter({ hasText: /보내기/ }).count();
                g.sendVisible = vis;
                if (!vis && jo !== 6) { await M.evaluate(() => { const d = document.getElementById('cs-share'); if (d) d.open = true; }); await M.waitForTimeout(300); }
                if (jo !== 6) { const b = M.locator('#cs-send'); if (await b.isVisible().catch(() => false)) { await b.click(); await M.waitForTimeout(1500); } }
                g.sendMsg = ((await M.textContent('#cs-status').catch(() => '')) || '').trim();
                g.sentLine = ((await M.textContent('.tab-panel[data-tab="save"] .qd-sent').catch(() => '')) || '').trim();
                if (jo === 6) { await S.shot(M, '6조-태블릿-저장뒤'); tdump('05-태블릿-저장뒤-6조', await S.seen(M)); }
            }
        }

        // ── 교사가 수업을 끝까지 ──
        for (let w = 0; w < 30 && !(lessonDoc().lesson || {}).key && !(lessonDoc().lesson || {}).stage; w++) await TP.waitForTimeout(300);
        await TP.waitForTimeout(4000);
        for (const jo of [1, 6]) rep.gate[jo + '조-첫장'] = await hiddenOn(G[jo].pg);
        const seen = new Set();
        let guard = 0, lastTitle = '';
        const CHASI = { purpose: 1, theory: 1, materials: 2, procedure: 2, data: 3, result: 3, conclusion: 4 };
        while (guard++ < 80) {
            const info = await slideInfo(); if (!info) break;
            const L = lessonDoc().lesson || {};
            if (info.title !== lastTitle) {
                lastTitle = info.title;
                const row = Object.assign({ key: L.key || '', stage: L.stage || '', mode: L.mode || '', q: !!L.q, chasi: CHASI[L.stage] || 0 }, info);
                rep.slides.push(row);
                row.shot = path.basename(await S.shot(TP, 'slide-' + String(rep.slides.length).padStart(2, '0')));
                if (/^my-qd-/.test(L.key || '')) {   // 응답 물음: 조마다 답 → 전자칠판 수
                    let cards = 0;
                    for (let jo = 1; jo <= NG; jo++) {
                        const pg = G[jo].pg;
                        const ok = await pg.waitForSelector('.cs-resp:not([hidden]) .cs-resp-q', { timeout: 12000 }).then(() => true).catch(() => false);
                        if (!ok) continue; cards++;
                        if (jo === 1 || jo === 6) { await S.shot(pg, 'resp-' + L.key); tdump('03-응답-' + L.key + '-' + G[jo].dev, await S.seen(pg)); }
                        if (ANS[L.key]) await pg.click('.cs-resp-choices button[data-ch="' + ANS[L.key][jo - 1] + '"]');
                        else { const g = G[jo], sm = (g.samples || []).filter(x => x.peakTrue != null); const d = sm.length > 1 ? Math.round(sm[sm.length - 1].peakTrue - sm[0].peakTrue) : null;
                            await pg.fill('.cs-resp textarea', d == null ? '모르겠음' : (d > 0 ? '+' : '') + d); await pg.click('.cs-resp [data-send]'); }
                    }
                    await TP.waitForTimeout(4500);
                    const cnt = await TP.$$eval('#pSlides .ls-cnt', es => es.map(e => +e.textContent || 0)).catch(() => []);
                    const txt = await TP.$$eval('#pSlides .ls-rtext li, #pSlides .ls-texts li, #pSlides .ls-resp li', es => es.length).catch(() => 0);
                    rep.resp[L.key] = { cards, of: NG, counted: cnt.length ? cnt.reduce((a, b) => a + b, 0) : txt };
                    await S.shot(TP, 'resp-' + L.key + '-모음');
                }
                if (L.mode === 'phone' && !rep.phoneBand) { rep.phoneBand = ((await G[1].pg.textContent('.cs-look-band, #cs-look, .cs-band').catch(() => '')) || '').trim().slice(0, 120); await S.shot(G[1].pg, '응답장-학생띠'); tdump('02-응답장-학생띠', await S.seen(G[1].pg)); }
                // 1 목적 첫 장: 모든 조 '나의 생각'
                if (L.stage === 'purpose' && !seen.has('think')) { seen.add('think');
                    for (let jo = 1; jo <= NG; jo++) { const pg = G[jo].pg; await step(pg, 'purpose'); const ta = pg.locator('[data-step="purpose"] .rai-inline[data-sec="problem"] textarea'); if (await ta.isVisible().catch(() => false)) { await ta.fill(THINK[jo]); G[jo].think = 'ok'; } else G[jo].think = 'none'; }
                    await S.shot(G[1].pg, '1목적-우리생각'); tdump('02-1목적-노트북', await S.seen(G[1].pg)); }
                // 4 과정 변인 장 뒤: 노트북·태블릿 변인 카드
                if (L.stage === 'procedure' && /실험 ② 재료 비율/.test(info.title) && !seen.has('vc')) { seen.add('vc');
                    for (let jo = 1; jo <= NG; jo++) {
                        const pg = G[jo].pg, vc = '.rai-inline.rai-vc[data-sec="design"]';
                        await step(pg, 'procedure');
                        if (!(await pg.isVisible(vc).catch(() => false))) { G[jo].vc = 'none'; continue; }
                        await pg.check(vc + ' input[data-vc="change"][value="' + PLAN[jo].change + '"]');
                        G[jo].vcQ = ((await pg.textContent(vc + ' [data-vc-q]')) || '').trim();
                        await pg.fill(vc + ' input[data-vc="val1"]', VCARD[jo][0]); await pg.fill(vc + ' input[data-vc="val2"]', VCARD[jo][1]);
                        await pg.check(vc + ' input[data-vc="predict"][value="' + VCARD[jo][2] + '"]');
                        G[jo].vcQ2 = ((await pg.textContent(vc + ' [data-vc-q]')) || '').trim();
                        G[jo].vc = 'ok';
                        if (jo === 4) { await S.shot(pg, '4조-변인카드-비율'); tdump('04-변인카드-비율-4조', await S.seen(pg)); }
                        if (jo === 6) { await S.shot(pg, '6조-변인카드-태블릿'); }
                    }
                }
                // 3차시 측정: 5 데이터 마지막 장(재는 동안 점검)을 띄운 채 20분
                if (/재는 동안 점검/.test(info.title) && !seen.has('m')) { seen.add('m');
                    for (let jo = 1; jo <= NG; jo++) await measureGroup(jo);
                    await TP.waitForTimeout(5000);
                    const ex = await S.app.post({ action: 'classExport', space: cls.space, classCode: cls.classCode });
                    const by = {}; (ex.items || []).forEach(it => { const jo = String(it.group || '').split('-')[1]; by[jo] = (by[jo] || 0) + 1; });
                    rep.teacherGot = { items: (ex.items || []).length, byJo: by };
                }
                // 6 결과 마지막 장 전: 노트북·태블릿 결과 읽기
                if (L.stage === 'result' && /뺀 점은/.test(info.title) && !seen.has('res')) { seen.add('res');
                    for (let jo = 1; jo <= NG; jo++) { const pg = G[jo].pg; await step(pg, 'result');
                        if (PLAN[jo].change === 'ratio') await pg.selectOption('#sel-x', 'ratio').catch(() => {});
                        await pg.waitForTimeout(500);
                        G[jo].rows = await pg.$$eval('#tbl tbody tr', t => t.length).catch(() => 0);
                        G[jo].fit = ((await pg.textContent('#xy-fit').catch(() => '')) || '').replace(/\s+/g, ' ').trim().slice(0, 300);
                        G[jo].cmp = ((await pg.textContent('[data-rai-compare="design"]').catch(() => '')) || '').replace(/\s+/g, ' ').trim().slice(0, 400);
                        G[jo].mixBox = ((await pg.textContent('#mix-box').catch(() => '')) || '').replace(/\s+/g, ' ').trim().slice(0, 300);
                        G[jo].hscroll = await S.hscroll(pg);
                        if ([1, 2, 3, 5, 7].includes(jo)) { await S.shot(pg, '6결과-' + jo + '조'); tdump('06-결과-' + jo + '조-' + G[jo].dev, await S.seen(pg)); }
                    }
                }
                if (L.stage === 'conclusion' && !seen.has('gate-final')) { seen.add('gate-final');
                    for (const jo of [1, 6]) rep.gate[jo + '조-결론때'] = await hiddenOn(G[jo].pg);
                    await step(G[1].pg, 'conclusion'); await S.shot(G[1].pg, '7결론'); tdump('07-결론-노트북', await S.seen(G[1].pg));
                }
            }
            const before = JSON.stringify([lessonDoc().lesson, info.title]);
            await swipe(-260); await TP.waitForTimeout(900);
            if (await tapT('#pOpenPop .kit-btn.primary')) await TP.waitForTimeout(1200);
            const after = JSON.stringify([lessonDoc().lesson, (await slideInfo() || {}).title]);
            if (after === before) { rep.end = { title: info.title, toast: ((await TP.textContent('#pToast').catch(() => '')) || '').trim() }; break; }
        }
        const content = require('../../../js/lesson-content/qdot.js').lesson;
        const mins = {}; Object.keys(content.stages).forEach(k => content.stages[k].forEach(s => { mins[s.title] = s.min; }));
        rep.slides.forEach(s => { s.min = mins[s.title] || 0; });
        rep.chasiMin = [1, 2, 3, 4].map(c => rep.slides.filter(s => s.chasi === c).reduce((a, s) => a + s.min, 0));
        // 교사 📋 진행 상황
        if (await tapT('#btnPExit')) { await TP.waitForTimeout(1500); await S.shot(TP, '진행상황'); rep.care = ((await TP.textContent('#rpCare').catch(() => '')) || '').trim(); rep.teacherPop = ((await TP.textContent('#runPop').catch(() => '')) || '').replace(/\s+/g, ' ').slice(0, 2500); }
        for (let jo = 1; jo <= NG; jo++) { const g = G[jo]; rep.groups[jo] = { dev: g.dev, think: g.think, vc: g.vc, vcQ: g.vcQ, vcQ2: g.vcQ2, used: g.used, cut: g.cut, samples: g.samples, sendVisible: g.sendVisible, sentLine: g.sentLine, sendMsg: g.sendMsg, rows: g.rows, fit: g.fit, cmp: g.cmp, mixBox: g.mixBox, hscroll: g.hscroll, hscrollPhone: g.hscrollPhone }; }
        rep.errors = S.log.filter(l => /pageerror/.test(l.kind));
        rep.dialogs = S.log.filter(l => /dialog/.test(l.kind));
    } catch (e) { rep.crash = String(e && e.stack || e); }
    finally {
        fs.writeFileSync(path.join(DIR, 'report.json'), JSON.stringify(rep, null, 1));
        await S.close();
        console.log(JSON.stringify({ slides: rep.slides.length, crash: rep.crash, end: rep.end, chasiMin: rep.chasiMin, teacherGot: rep.teacherGot, errors: (rep.errors || []).length }, null, 1));
    }
})();
