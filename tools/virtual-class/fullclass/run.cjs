// 전체 기능 가상 수업 (2026-12-09 사용자 '진짜 수업처럼 모든 기능 다 써서'): 기존 실험별 수업 도구 앞뒤에 붙이는 두 차례.
//   node tools/virtual-class/fullclass/run.cjs prep   <exp> <폴더>   → 수업 전 선생님 노트북: 🤖 설명 장 AI 고치기 + ✏ 페이지 글 고치기 → <폴더>/prep-state.json
//   VC_SEED=<폴더>/prep-state.json VC_SAVE=<폴더>/class-state.json VC_CLASS='{"aiLimit":6,"aiSeat":2}' node tools/virtual-class/<exp>/run.cjs … (수업 3차시)
//   node tools/virtual-class/fullclass/run.cjs report <exp> <폴더>   → 4차시 보고서: 학생 AI 질문(한 명 한도)·붙여넣기·제출, 교사 ⚠️📋·진행 상황·✅ 수업 마치기
// AI 는 가짜(api.anthropic.com 을 Playwright 가 대신 답함). 제품 코드는 고치지 않는다.
'use strict';
const fs = require('node:fs'), path = require('node:path');
const VC = require('../thermal/lib.cjs');
const [MODE, EXP, DIR0] = process.argv.slice(2);
const DIR = path.resolve(DIR0 || '/tmp/fc/' + EXP);
fs.mkdirSync(DIR, { recursive: true });
const PAGE = { planck: 'planck-led', qdot: 'quantum-dot', malus: 'malus-law', freefall: 'free-fall' }[EXP];
const NAME = { planck: 'LED 플랑크 상수', qdot: '탄소 양자점', malus: '말루스 법칙', freefall: '자유낙하' }[EXP];
// 선생님 부탁과 가짜 AI 가 돌려줄 새 물음 장(실험마다)
const ASK = {
    planck: { title: '파랑 LED 는 언제 켜질까?', ask: '파랑 LED 는 빨강보다 켜지는 전압이 클까, 작을까?', reveal: '<p>더 커요. 빛알 하나의 에너지가 크기 때문이에요.</p>' },
    qdot: { title: '작은 양자점은 무슨 색?', ask: '양자점이 작아지면 형광 색은 어느 쪽으로 갈까?', reveal: '<p>파랑 쪽(짧은 파장)으로 가요.</p>' },
    malus: { title: '90° 로 엇갈리면?', ask: '두 편광판을 90° 로 엇갈리면 빛의 세기는 어떻게 될까?', reveal: '<p>가장 어두워져요(거의 0).</p>' },
    freefall: { title: '무거운 공이 먼저 떨어질까?', ask: '질량이 큰 공이 먼저 떨어질까?', reveal: '<p>공기 저항이 작으면 거의 같이 떨어져요. g 는 질량과 상관없어요.</p>' }
}[EXP];
const PAGE_AI_TEXT = { planck: 'LED 색마다 켜지는 전압을 재서 플랑크 상수를 구해요.', qdot: '양자점 크기에 따라 형광 색이 어떻게 바뀌는지 재요.', malus: '편광판 각도를 바꾸며 빛의 세기를 재요.', freefall: '폰으로 공이 떨어지는 영상을 찍어 g 를 구해요.' }[EXP];
const STUDENT_AI = '가짜 AI 피드백: 결론에 근거가 되는 측정값(숫자와 단위)을 한 문장 넣어 보세요. 같은 조건에서 반복한 값의 오차 범위도 적으면 좋아요. 조작 변인과 종속 변인이 무엇이었는지 먼저 써 볼까요?';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS' };

(async () => {
    const S = await VC.start({ dir: DIR, role: 'teacher' });
    if (MODE === 'report') { const st = JSON.parse(fs.readFileSync(path.join(DIR, 'class-state.json'), 'utf8')); for (const p of Object.keys(st.docs)) S.app.db.docs.set(p, reviveDates(st.docs[p])); }
    const rep = { mode: MODE, exp: EXP, ai: [], notes: [] };
    const aiRoute = async ctx => ctx.route(/api\.anthropic\.com/, async r => {
        const req = r.request();
        if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS });
        if (req.method() === 'GET') return r.fulfill({ status: 200, headers: Object.assign({ 'content-type': 'application/json' }, CORS), body: JSON.stringify({ data: [{ id: 'claude-sonnet-5-5' }] }) });
        const body = JSON.parse(req.postData() || '{}'), user = String((body.messages && body.messages[0] && body.messages[0].content) || ''), sys = String(body.system || '');
        let text;
        if (/한 단어/.test(sys)) text = '준비';
        else if (/\[받은 장\]/.test(user)) {   // 🤖 설명 장 AI
            const list = JSON.parse(user.slice(user.indexOf('[받은 장]') + 7, user.indexOf('[다른 장의 물음')).trim());
            const first = list[0] || {}, plain = s => String(s || '').replace(/<[^>]+>/g, '').trim();
            const short = plain(first.body).split(/(?<=[.!?요])\s/)[0].slice(0, 70);
            text = '```json\n' + JSON.stringify({ summary: '첫 장 글을 한 문장으로 줄이고 확인 물음 장을 하나 더했어요.', slides: [
                { from: 1, title: plain(first.title), body: '<p>' + (short || '핵심만 남겼어요.') + '</p>' },
                { from: null, kind: 'ask', title: ASK.title, ask: ASK.ask, reveal: ASK.reveal }] }) + '\n```';
            rep.ai.push({ kind: 'lesson', got: list.length });
        } else if (/"tag"/.test(user) && /\[\{/.test(user)) {   // ✏ 페이지 글 AI
            const list = JSON.parse(user.slice(user.indexOf('[{')));
            const note = list.find(x => x.tag === 'p' && plain2(x.text).length > 20 && !/^관련 개념/.test(plain2(x.text))) || list.find(x => x.tag === 'p') || list[0];
            text = '```json\n' + JSON.stringify({ summary: '안내 글 하나를 짧게 바꿨어요.', changes: [{ id: note.id, text: PAGE_AI_TEXT }] }) + '\n```';
            rep.ai.push({ kind: 'page', id: note.id, was: plain2(note.text).slice(0, 80) });
        } else { text = STUDENT_AI; rep.ai.push({ kind: 'student', q: user.slice(-160) }); }
        setTimeout(() => r.fulfill({ status: 200, headers: Object.assign({ 'content-type': 'application/json' }, CORS), body: JSON.stringify({ content: [{ type: 'text', text }] }) }), 300);
    });
    const look = async (pg, label) => { const f = await S.shot(pg, label); fs.mkdirSync(path.join(DIR, 'view'), { recursive: true }); fs.writeFileSync(path.join(DIR, 'view', path.basename(f, '.png') + '.txt'), (await S.seen(pg)).slice(0, 5000)); return path.basename(f); };
    try {
        if (MODE === 'prep') {
            // ── 수업 전: 선생님 노트북 1366 ──
            const T = await S.teacher({ width: 1366, height: 900 }, 1, 'T노트북'); await aiRoute(T.context());
            await T.goto(S.ROOT + 'projects/lesson-editor.html#exp=' + EXP);
            await T.waitForSelector('#slideList .le-item', { timeout: 20000 });
            rep.stageName = (await T.textContent('#stageTabs [aria-selected="true"], #stageTabs .on').catch(() => '')) || '';
            rep.before = await T.$$eval('#slideList .le-ttl', e => e.map(x => x.textContent));
            await look(T, '편집-처음');
            await T.click('#slideList .le-pickslide[data-i="0"]').catch(() => rep.notes.push('첫 장 고르기 실패'));
            await T.click('#btnAI'); await T.waitForSelector('#aiDlg[open]');
            await T.selectOption('#aiProvider', 'claude'); await T.fill('#aiKey', 'sk-ant-FAKE-teacher');
            await T.fill('#aiReq', '첫 장 글을 한 문장으로 줄이고, 학생이 예상해 보는 확인 물음 장을 하나 더해 줘.');
            await look(T, '편집-AI부탁');
            await T.click('#aiGo'); await T.waitForSelector('#aiResPane:not([hidden])', { timeout: 20000 });
            await T.waitForTimeout(800);
            rep.lessonChecks = (await T.textContent('#aiChecks').catch(() => '')).replace(/\s+/g, ' ').trim();
            await look(T, '편집-AI고친안');
            if (await T.isVisible('#aiFix')) { rep.notes.push('점검에 걸려 🔁 다시'); await T.click('#aiFix'); await T.waitForTimeout(1500); }
            await T.click('#aiApply'); await T.waitForFunction(() => !document.getElementById('aiDlg').open);
            rep.after = await T.$$eval('#slideList .le-ttl', e => e.map(x => x.textContent));
            await T.click('#btnSave'); await T.waitForFunction(() => /저장했어요/.test(document.getElementById('saveMsg').textContent), null, { timeout: 15000 });
            await look(T, '편집-적용저장');
            // ✏ 실험 페이지 글 고치기
            const href = await T.getAttribute('#btnPageEdit', 'href');
            await T.goto(S.ROOT + 'projects/' + PAGE + '.html?pedit=1'); rep.pageEditLink = href;
            await T.waitForSelector('.pe-bar', { timeout: 20000 });
            await look(T, '페이지편집-띠');
            await T.click('section[data-step="purpose"] h2'); await T.waitForSelector('.pe-pop[open]');
            rep.h2Was = (await T.textContent('#peWas')).trim();
            await T.fill('#peText', '1. 오늘 알아낼 것');
            await look(T, '페이지편집-제목팝업');
            await T.click('.pe-pop[open] [data-act="text"]');
            await T.click('#peAI'); await T.waitForSelector('.pe-ai[open]');
            await T.fill('#peAiReq', '1단계 안내 글을 중학생도 읽기 쉽게 한 문장으로.');
            rep.peKeyAsked = await T.isVisible('#peAiKey');
            if (rep.peKeyAsked) { await T.selectOption('#peAiProv', 'claude'); await T.fill('#peAiKey', 'sk-ant-FAKE-teacher'); }
            await T.click('#peAiGo'); await T.waitForSelector('#peAiRes:not([hidden])', { timeout: 20000 });
            rep.peDiff = await T.$$eval('#peAiDiff li', l => l.map(e => e.textContent.replace(/\s+/g, ' ').trim()));
            await look(T, '페이지편집-AI고친안');
            await T.click('#peAiApply'); await T.click('#peSave');
            await T.waitForFunction(() => /저장했어요/.test(document.getElementById('peMsg').textContent), null, { timeout: 15000 });
            await look(T, '페이지편집-저장');
            rep.pageDoc = S.app.db.docs.get('pageEdits/teacher-1/pages/' + PAGE);
            fs.writeFileSync(path.join(DIR, 'prep-state.json'), JSON.stringify({ docs: S.all() }));
        } else {
            // ── 4차시 보고서 ──
            const cls = [...S.app.db.docs.entries()].find(([k, d]) => /^labClasses\/[^/]+$/.test(k) && d.exp === EXP);
            if (!cls) throw new Error('수업 문서 없음');
            const space = cls[0].split('/')[1], code = cls[1].classCode;
            rep.class = { space, code, aiLimit: cls[1].aiLimit, aiSeat: cls[1].aiSeat, groups: (cls[1].groups || []).length };
            const url = S.ROOT + 'projects/' + PAGE + '.html?c=' + code + '&s=' + space;
            const T = await S.teacher({ width: 1366, height: 900 }, 1, 'T노트북'); await aiRoute(T.context());
            await T.goto(S.ROOT + 'projects/class-teacher.html');
            await T.waitForSelector('#btnSettings:not([hidden])', { timeout: 20000 });
            await T.click('#btnSettings'); await T.click('#ctTabs button[data-tab="ai"]');
            await T.selectOption('#aiProvider', 'claude'); await T.fill('#aiKey', 'sk-ant-FAKE-teacher');
            await T.waitForFunction(() => /AI 답하기 켜짐/.test(document.getElementById('aiDeskNow').textContent), null, { timeout: 15000 });
            await look(T, '교사-AI켜기');
            // 전자칠판(4K 150 %): 4차시 첫 화면 = 설명 장 이어서
            const TB = await S.teacher({ width: 3840, height: 2160 }, 1.5, 'T전자칠판');
            await TB.goto(S.ROOT + 'projects/class-teacher.html#class=' + space + '&view=present');
            await TB.waitForSelector('#presentPane.ls-on #pSlides .ls-slide', { timeout: 20000 }).catch(() => rep.notes.push('발표 화면 안 열림'));
            await TB.waitForTimeout(2500);
            rep.boardSlide = (await TB.textContent('#pSlides .ls-title').catch(() => '')).trim();
            rep.lessonAtStart = (S.app.db.docs.get('labClasses/' + space) || {}).lesson;
            await look(TB, '전자칠판-4차시-마지막장');
            // 학생 8명 (1·2조 노트북, 3·4조 태블릿, 조마다 두 명)
            const P = [];
            for (const [jo, num] of [[1, 1], [1, 2], [2, 1], [2, 2], [3, 1], [3, 2], [4, 1], [4, 2]]) {
                const tab = jo >= 3, name = jo + '조' + num + '번';
                const pg = tab ? await S.phone(name, 'Galaxy Tab S4') : await S.laptop(name, jo === 1 ? 1366 : 1280);
                await aiRoute(pg.context());
                await pg.goto(url); await pg.waitForSelector('#cs-cpick:not([hidden])', { timeout: 20000 });
                await pg.selectOption('#cs-cjo', String(jo)); await pg.selectOption('#cs-cnum', String(num)); await pg.click('#cs-cjoin');
                await pg.waitForSelector('#cs-cjoined:not([hidden])', { timeout: 15000 });
                if (!P.length) { await pg.click('nav.steps button[data-step="conclusion"]'); await pg.waitForTimeout(1500); rep.blockedWhileLook = !(await pg.isVisible('#report-ai .rai-card')); rep.stepWhileLook = await pg.$eval('nav.steps button[aria-selected="true"]', e => e.dataset.step).catch(() => ''); await look(pg, '학생-설명장중-보고서막힘');
                    // 선생님이 발표 화면을 닫음(수업 진행 화면으로) → 학생 👀 띠 내려감
                    await TB.goto(S.ROOT + 'projects/class-teacher.html#class=' + space + '&view=run'); await TB.waitForTimeout(3000); await look(TB, '전자칠판-발표닫음-진행화면');
                    await pg.waitForTimeout(4000); }
                await pg.click('nav.steps button[data-step="conclusion"]'); await pg.waitForTimeout(800);
                if (!(await pg.isVisible('#report-ai .rai-card'))) {   // 새 기기: 변인 카드부터 (보고서 칸 잠금)
                    const vc = pg.locator('.rai-inline.rai-vc:not([hidden])').first();
                    if (await vc.isVisible().catch(() => false)) {
                        if (!P.length) { rep.varsGateToast = (await pg.textContent('#rai-gate-toast').catch(() => '')).trim(); await look(pg, '학생-새기기-변인카드먼저'); }
                        rep.varsRefill = (rep.varsRefill || 0) + 1;
                        const V = { planck: ['빨강 625 nm', '파랑 470 nm'], qdot: ['큰 양자점', '작은 양자점'], malus: ['0°', '60°'], freefall: ['골프공', '탁구공'] }[EXP];
                        await vc.locator('input[data-vc="change"]').first().check().catch(() => {});
                        await vc.locator('input[data-vc="val1"]').fill(V[0]).catch(() => {}); await vc.locator('input[data-vc="val2"]').fill(V[1]).catch(() => {});
                        await vc.locator('input[data-vc="predict"]').first().check().catch(() => {});
                        await pg.click('nav.steps button[data-step="conclusion"]'); await pg.waitForTimeout(800);
                    }
                }
                if (!(await pg.waitForSelector('#report-ai .rai-card', { timeout: 15000 }).then(() => true).catch(() => false))) { await look(pg, '보고서칸안보임-' + name); throw new Error(name + ' 보고서 칸 안 보임'); }
                P.push({ pg, jo, num, name, tab });
            }
            // 선생님 ✏ 고친 제목이 수업 학생 화면에 보이나
            await P[0].pg.click('nav.steps button[data-step="purpose"]'); rep.studentH2 = (await P[0].pg.textContent('section[data-step="purpose"] h2').catch(() => '')).trim();
            rep.studentPeApplied = await P[0].pg.evaluate(() => document.documentElement.classList.contains('pe-applied'));
            await look(P[0].pg, '학생-1단계-고친제목');
            await P[0].pg.click('nav.steps button[data-step="conclusion"]');
            const secs = await P[0].pg.$$eval('#report-ai textarea[id^="rai-t-"]', l => l.map(e => e.id.slice(6)));
            rep.sections = secs;
            const sec = secs.includes('conclusion') ? 'conclusion' : secs[secs.length - 1];
            rep.rules = (await P[0].pg.textContent('#report-ai .rai-rules').catch(() => '')).replace(/\s+/g, ' ').trim();
            const openSec = async pg => { await pg.click('.rai-tabs button[data-tab="' + sec + '"]').catch(() => {}); await pg.waitForTimeout(300); };
            for (const p of P) await openSec(p.pg);
            await look(P[0].pg, '학생-보고서-처음');
            const typeIn = async (pg, sel, text) => { await pg.locator(sel).click(); await pg.locator(sel).pressSequentially(text); };   // 사람처럼 한 글자씩 (fill 은 '한꺼번에 많이 입력'으로 잡힘)
            const paste = (pg, sel, text) => pg.evaluate(([s, t]) => { const el = document.querySelector(s); if (!el) return 'no-el'; el.focus(); const dt = new DataTransfer(); dt.setData('text/plain', t); const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }); el.dispatchEvent(ev); return ev.defaultPrevented; }, [sel, text]);
            const bigType = (pg, sel, text) => pg.evaluate(([s, t]) => { const el = document.querySelector(s); el.focus(); el.value += t; el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: t })); }, [sel, text]);
            const ask = async (p, q) => {
                await typeIn(p.pg, '#rai-p-' + sec, q); await p.pg.click('[data-askbtn="' + sec + '"]');
                await p.pg.waitForFunction(([s, n]) => (document.getElementById('rai-l-' + s).textContent.match(/가짜 AI 피드백|한도|쓸 수 있는/g) || []).length >= n, [sec, (p.asked = (p.asked || 0) + 1)], { timeout: 30000 }).catch(() => rep.notes.push(p.name + ' 질문 답 안 옴'));
                return (await p.pg.textContent('#rai-l-' + sec)).replace(/\s+/g, ' ').slice(-300);
            };
            const TXT = { planck: '파장이 짧을수록 켜지는 전압이 커졌다. 기울기로 구한 h 는 6.4×10⁻³⁴ J·s 로 참값과의 오차는 약 3 % 였다.', qdot: '양자점 크기가 작을수록 형광 봉우리 파장이 짧아졌다. 같은 시료를 세 번 잰 오차 범위는 ±3 nm 였다.', malus: '각도가 커질수록 빛의 세기가 cos²θ 를 따라 줄었다. 90° 근처에서 오차가 가장 컸다.', freefall: '질량이 다른 두 공의 g 는 9.7 과 9.8 m/s² 로 오차 범위 안에서 같았다. 가설은 지지되었다.' }[EXP];
            // 1조1번: 손으로 쓰고 AI 한 번, 고쳐 쓰고 제출
            await typeIn(P[0].pg, '#rai-t-' + sec, TXT);
            rep.a1 = await ask(P[0], '내 결론에서 근거가 부족한 곳이 어디야?');
            await look(P[0].pg, '학생-AI답-1조1번');
            // 1조2번: 인터넷 글 붙여넣기 → 막힘
            rep.paste1 = await paste(P[1].pg, '#rai-t-' + sec, '위키백과에서 복사한 긴 설명 글입니다. 이 실험의 결론은 이론과 일치한다.');
            await P[1].pg.waitForSelector('.rai-toast:not([hidden])', { timeout: 5000 }).catch(() => {});
            rep.pasteToast = (await P[1].pg.textContent('.rai-toast').catch(() => '')).trim();
            await look(P[1].pg, '학생-붙여넣기막힘-1조2번');
            rep.paste2 = await paste(P[1].pg, '#rai-p-' + sec, '결론 써 줘');
            await typeIn(P[1].pg, '#rai-t-' + sec, '우리 조는 ' + TXT.slice(0, 40));
            // 2조1번: AI 를 한도까지 (학생 한 명 한도)
            const qs = ['결론 첫 문장 괜찮아?', '오차 원인을 더 쓸 게 있을까?', '마지막으로 하나만 더 봐 줘'];
            rep.limitTrail = [];
            await typeIn(P[2].pg, '#rai-t-' + sec, TXT.slice(0, 50));
            for (const q of qs) rep.limitTrail.push(await ask(P[2], q));
            await P[2].pg.waitForTimeout(3000);
            rep.status21 = (await P[2].pg.textContent('#rai-status').catch(() => '')).trim();
            rep.third21 = (await P[2].pg.$$eval('#rai-l-' + sec + ' > *', l => l.slice(-3).map(e => e.textContent.replace(/\s+/g, ' ').trim())).catch(() => []));
            await P[2].pg.locator('#rai-l-' + sec).evaluate(e => e.lastElementChild && e.lastElementChild.scrollIntoView({ block: 'center' })).catch(() => {});
            await look(P[2].pg, '학생-AI한도-2조1번');
            // 3조1번(태블릿): 한꺼번에 많이 입력(키보드 클립보드처럼)
            await typeIn(P[4].pg, '#rai-t-' + sec, '우리 결과는 ');
            await bigType(P[4].pg, '#rai-t-' + sec, '다른 조 친구가 보내 준 글을 한꺼번에 넣었어요 이 실험은 이론과 잘 맞았고 오차는 작았다');
            await look(P[4].pg, '학생-태블릿-보고서-3조1번');
            // 나머지: 손으로 쓰고 제출
            for (const p of [P[3], P[5], P[6], P[7]]) { await typeIn(p.pg, '#rai-t-' + sec, (p.jo === 4 ? '잘 모르겠다. ' : '') + TXT.slice(0, 60)); }
            rep.a41 = await ask(P[6], '조작 변인이 뭐였는지 모르겠어');
            await look(P[6].pg, '학생-태블릿-AI답-4조1번');
            for (const p of P) {
                await p.pg.click('.rai-tabs button[data-tab="submit"]').catch(() => {});
                await p.pg.waitForFunction(() => /저장됨/.test((document.getElementById('rai-save') || {}).textContent || ''), null, { timeout: 15000 }).catch(() => rep.notes.push(p.name + ' 저장 표시 없음'));
                if (p.num === 1 || p.jo === 4) { await p.pg.click('#rai-submit').catch(() => rep.notes.push(p.name + ' 제출 단추 없음')); await p.pg.waitForTimeout(800); }
                p.hs = await S.hscroll(p.pg);
            }
            await look(P[0].pg, '학생-제출뒤-1조1번');
            rep.hscroll = P.map(p => p.name + ':' + p.hs);
            // 교사: 보고서 AI 조별 ⚠️📋
            await T.click('#aiViewRefresh'); await T.waitForTimeout(2500);
            rep.aiGroups = (await T.textContent('#aiGroups')).replace(/\s+/g, ' ').slice(0, 1200);
            await look(T, '교사-AI조별-붙여넣기표시');
            const b = await T.$('#aiGroups button[data-aig]'); if (b) { await b.click(); await T.waitForTimeout(800); rep.aiGroup1 = (await T.textContent('#aiGroupBody').catch(() => '')).replace(/\s+/g, ' ').slice(0, 1500); await look(T, '교사-AI조-자세히'); }
            const all = [...S.app.db.docs.entries()].filter(([k]) => k.startsWith('labClasses/' + space + '/reports/')).map(([k, d]) => ({ k: k.split('/').pop(), jo: d.jo, group: d.group, paste: d.paste && { n: d.paste.n, big: d.paste.big }, submitted: !!d.submitted }));
            rep.reports = all;
            rep.asks = [...S.app.db.docs.entries()].filter(([k]) => k.startsWith('labClasses/' + space + '/aiAsks/')).map(([, d]) => ({ group: d.group, status: d.status, seat: d.seat || d.uid || '' })).length;
            // 교사: 수업 화면 → 진행 상황 → ✅ 수업 마치기
            await T.goto(S.ROOT + 'projects/class-teacher.html#class=' + space + '&view=run'); await T.waitForTimeout(3000);
            await look(T, '교사-진행상황');
            const done = await T.$('#btnRunPopDone:visible') || await T.$('#btnDone:visible');
            if (done) { await done.click(); await T.waitForTimeout(2000); } else rep.notes.push('수업 마치기 단추 못 찾음');
            rep.doneMsg = (await T.textContent('#msg, .ct-msg, #stageMsg').catch(() => '')).trim();
            await look(T, '교사-수업마침');
            await P[0].pg.waitForTimeout(6000);
            rep.studentDone = (await P[0].pg.textContent('.cs-bar, #cs-band, body').catch(() => '')).match(/수업[^\n]{0,30}(끝|마쳤|마침)[^\n]{0,30}/)?.[0] || '';
            await P[0].pg.evaluate(() => scrollTo(0, 0)); await P[6].pg.evaluate(() => scrollTo(0, 0));
            rep.studentDoneTop = (await S.seen(P[0].pg)).slice(0, 400);
            await look(P[0].pg, '학생-수업끝띠-1조1번'); await look(P[6].pg, '학생-수업끝띠-태블릿-4조1번');
        }
        rep.errors = S.log.filter(l => /pageerror/.test(l.kind)); rep.dialogs = S.log.filter(l => /dialog/.test(l.kind));
    } catch (e) { rep.crash = String(e && e.stack || e); }
    finally {
        fs.writeFileSync(path.join(DIR, MODE + '-report.json'), JSON.stringify(rep, null, 1));
        await S.close();
        console.log(JSON.stringify(rep, null, 1).slice(0, 4000));
    }
})();
function plain2(s) { return String(s || '').replace(/<[^>]+>/g, '').trim(); }
function reviveDates(v) { return Array.isArray(v) ? v.map(reviveDates) : v && typeof v === 'object' ? (typeof v.$date === 'string' && Object.keys(v).length === 1 ? new Date(v.$date) : Object.keys(v).reduce((o, k) => { o[k] = reviveDates(v[k]); return o; }, {})) : v; }
