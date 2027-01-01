// 교사 연수 — 전자칠판 설명 장(js/lesson-content/training.js) + 참여 교사 노트북(projects/training.html) (2026-12-09 '연수용 웹페이지')
const test = require('node:test');
const assert = require('node:assert/strict');
const { resize } = require('./ui-settle.cjs');
const { openBand, closeBand } = require('./class-band.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { loadLabStore } = require('./fake-lab-store.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }

const ROOT = path.join(__dirname, '..');
const ORIGIN = 'https://lab.test';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
const QR = 'window.qrcode=function(){return{addData(){},make(){},createSvgTag(){return "<svg viewBox=\\"0 0 10 10\\"></svg>"}}};';
const SHOTS = process.env.TR_SHOTS;

async function newPage(browser, app, opt, teacher) {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 1366, height: 768 } }, opt || {}));
    await ctx.route('**/*', async route => {
        const u = new URL(route.request().url());
        if (u.hostname === 'script.google.com') {
            const req = route.request();
            const body = req.method() === 'POST' ? await app.post(req.postData() || '{}') : await app.get(Object.fromEntries(u.searchParams));
            return route.fulfill({ contentType: 'application/json', body: JSON.stringify(body), headers: { 'access-control-allow-origin': '*' } });
        }
        if (/cdn\.jsdelivr|cdnjs/.test(u.hostname)) return route.fulfill({ contentType: 'application/javascript', body: /qrcode/.test(u.pathname) ? QR : '' });
        if (u.origin !== ORIGIN) return route.abort();
        const file = path.join(ROOT, decodeURIComponent(u.pathname));
        if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: '' });
        return route.fulfill({ contentType: TYPES[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
    });
    await ctx.addInitScript(t => {
        window.LAB_STORE_FAKE_URL = 'https://script.google.com/macros/s/FAKE_LAB_STORE/exec';
        try { if (t) localStorage.setItem('lab-store:fake-user', JSON.stringify({ uid: 'teacher-1', google: true, teacher: true })); } catch (e) { /* 무시 */ }
    }, !!teacher);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', d => d.accept());
    return { page, errors };
}

test('연수 설명 장: 약속(80자·장마다 분·50분 × 4교시) · 응답 물음 · 노트북 답 가리기 짝', () => {
    const { key, lesson } = require('../js/lesson-content/training.js');
    assert.equal(key, 'training');
    const LS = require('../js/lesson-slides.js').LessonSlides;
    assert.deepEqual(LS.check('training', lesson), []);
    const CC = require('../js/class-cloud.js');
    assert.deepEqual(Object.keys(lesson.stages), CC.gateSteps('training'), '단계 = 교사가 여는 단계');
    const text = h => String(h || '').replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, ' ').length;
    const all = Object.values(lesson.stages).flat();
    assert.deepEqual(all.map(s => [s.title, text(s.body) + text(s.ask), text(s.reveal)]).filter(x => x[1] > 80 || x[2] > 80), [], '80자 넘는 장');
    all.forEach(s => assert.ok(s.min > 0, s.title + ' 분'));
    const min = all.reduce((a, s) => a + s.min, 0);
    assert.ok(min >= 190 && min <= 210, '약 4시간(200분): ' + min + '분');
    // 교시마다 약 50분 (1교시 = 시작 + 로켓 실험, 4교시 = 돌아보기 + 마무리)
    const PERIODS = [['1교시', ['intro', 'rocket']], ['2교시', ['p1']], ['3교시', ['p2']], ['4교시', ['p3', 'wrap']]];
    const sum = l => l.reduce((a, s) => a + s.min, 0), of = ks => ks.flatMap(k => lesson.stages[k]);
    for (const [name, ks] of PERIODS) assert.ok(sum(of(ks)) >= 45 && sum(of(ks)) <= 55, name + ' ' + sum(of(ks)) + '분');
    // 2026-12-28 사용자 '실험이 70퍼센트 분량을 차지하고 나머지는 인사이트를 주는 느낌으로' · 같은 날 카드 '인사이트는 4교시에 모음':
    //  실험 장 = 로켓 · 플랑크 수업을 여는 장(key tr-go-…) · 그 실험의 응답 물음(my-tr-ai) · 교사 자리 장(key tr-desk-…). 전체의 68~72 % = 로켓 70분 + 플랑크 70분
    const lab = s => /^tr-(go|desk)-/.test(s.key || '') || s.key === 'my-tr-ai';
    const labMin = sum(all.filter(lab));
    //  2027-01-02 사용자 카드 '1교시 미리 보기 + 보내 보기'(실험 약 62 %): 로켓 측정 67 → 62분, 플랑크는 조마다 한 색 + 반 전체 값으로 73 → 62분. 그 시간은 미리 보기 5분 · 부탁 글 보내고 고치기 14분
    assert.ok(labMin / min >= 0.60 && labMin / min <= 0.64, '실험 ' + labMin + ' / ' + min + '분 = ' + Math.round(labMin / min * 100) + ' %');
    const firstPk = all.findIndex(s => /^tr-go-planck/.test(s.key || ''));
    assert.deepEqual([sum(all.slice(0, firstPk).filter(lab)), sum(all.slice(firstPk).filter(lab))], [62, 62], '로켓 · 플랑크 실험 분');   // 2026-12-29 시작이 3 → 6분(어려운 이유 조사 · Claude 의 도움)이 되어 로켓 70 → 67, 3교시 끝 정리가 줄어 플랑크 70 → 73
    //  1~3교시는 실험만: 실험이 아닌 시간은 시작 6분 + 3교시 끝의 4분(줄어든 어려움 확인 · 실험 정리)뿐(10분 안), 단계마다 실험 장이 맨 앞에 이어짐
    const P13 = of(['intro', 'rocket', 'p1', 'p2']), P4 = of(['p3', 'wrap']);
    //   2027-01-01: 시작 6 → 11분(미리 보기) · 3교시 끝에 학생 AI 다섯 장 11분(4교시에서 옮김)
    assert.ok(sum(P13) - sum(P13.filter(lab)) <= 26, '1~3교시의 실험 아닌 시간 ' + (sum(P13) - sum(P13.filter(lab))) + '분');
    for (const k of ['rocket', 'p1', 'p2']) { const l = lesson.stages[k], n = l.filter(lab).length; assert.ok(n > 0 && l.slice(0, n).every(lab), k + ': 실험 장이 먼저'); }
    assert.deepEqual([lesson.stages.rocket.every(lab), lesson.stages.p1.every(lab)], [true, true], '1 · 2교시는 모두 실험 장');
    //  4교시 50분이 돌아보기(인사이트): 실험 장이 없고, 하네스 이야기가 한 교시에 이어짐(세 원칙 → 학생의 AI → 하네스의 확인), 라이브 시연 13분
    assert.equal(P4.filter(lab).length, 0, '4교시에는 실험 장이 없음');
    assert.deepEqual(P4.filter(s => s.key).map(s => s.key), ['tr-three', 'tr-shortcut', 'tr-criteria', 'tr-tab-seed', 'tr-tab-seed-2', 'my-tr-next', 'tr-tab-mine']);
    assert.equal(P4.find(s => /라이브 시연/.test(s.title)).min, 10, '라이브 시연 10분');
    // 2026-12-29 사용자 '이 연수의 목적은 나의 노력을 어필하는게 아니라 교사들이 클로드를 이용해 쉽게 실험 수업을 계획하고 수행할 수 있는 여건을 마련해 주는거야
    //   1. 실험 수업을 하기 어려운 이유 조사 2. 클로드가 어떻게 도움을 주는가 3. 그래서 실제 실험이 어떻게 이루어지는가 — 이런 내용을 꼭 넣고 싶어'
    //   · 같은 날 카드 '내 수업 첫걸음으로 바꿈'(4교시에서 사이트를 만든 과정 이야기를 빼고, 부탁 글을 직접 쓰고, 시연은 참여 교사의 주제로)
    //  ① 시작: 어려운 이유를 묻고(선택지 여섯 = 전국 조사의 항목) 답을 열면 조사 결과 그림 → 바로 다음 장이 Claude 의 도움 → 오늘의 순서
    const intro = lesson.stages.intro, hard = intro.find(s => s.key === 'my-tr-hard');
    assert.deepEqual(intro.map(s => s.key || ''), ['', 'my-tr-hard', '', 'tr-preview', ''], '시작 다섯 장');
    assert.match(hard.ask, /실험 수업을 하기 어려운/);
    assert.equal(hard.resp.choices.length, 6);
    assert.match(hard.revealImg, /814명[\s\S]*64 %[\s\S]*20 %/, '답을 열면 전국 조사 결과(대상 수 · 가장 큰 값 63.9 → 64 % · 가장 작은 값 20.1 → 20 %)');
    assert.match(intro[2].title, /Claude 는 어떻게 도울까/);
    assert.match(intro[3].title, /미리 보기/);
    for (const p of ['prompt-example.html', 'prompt-example-made.html']) assert.ok(fs.existsSync(path.join(ROOT, 'projects', p)), p);
    assert.match(intro[4].title, /실제 실험[\s\S]*오늘의 순서/);
    assert.equal(sum(intro), 11, '시작 11분');
    //  ② 3교시 끝: 처음에 고른 어려움 가운데 무엇이 줄었는지 — 선택지 글이 처음 질문과 글자까지 같아야 견줄 수 있음('안전 문제' 대신 '줄어든 것이 없음')
    const eased = lesson.stages.p2.find(s => s.key === 'my-tr-eased');
    assert.deepEqual(eased.resp.choices.slice(0, 5), hard.resp.choices.slice(0, 5));
    assert.equal(eased.resp.choices[5], '줄어든 것이 없음');
    //  ③ 마무리: 내 실험 수업 부탁 글을 직접 쓰는 8분(참여 화면의 🌱 탭이 따라옴) → 다음 주에 해 볼 한 가지 → 가져갈 자료
    assert.deepEqual(lesson.stages.wrap.map(s => [s.key, s.min, s.mode]), [['tr-tab-seed', 8, 'phone'], ['tr-tab-seed-2', 14, 'phone'], ['my-tr-next', 2, 'phone'], ['tr-tab-mine', 2, 'phone']]);
    assert.match(P4.find(s => /라이브 시연/.test(s.title)).title, /내 실험/, '시연은 참여 교사의 실험 주제로');
    //  ④ 전자칠판 장에는 사이트를 만든 과정의 숫자(안내문 458줄 · 약 13만 자)를 싣지 않음 — 참여 화면의 🌳 규칙 카드 탭에만 남음
    assert.doesNotMatch(JSON.stringify(all.map(s => [s.title, s.body, s.ask, s.reveal, s.flow, s.img, s.revealImg])), /458줄|13만 자/);
    // 로켓 · 플랑크를 설계 → 측정 → 판정 → 평가까지: 여는 장의 순서와 수업 (같은 수업 · 같은 단계를 다시 여는 장은 key 끝에 -숫자, js/class-cloud.js visitKey)
    assert.deepEqual(all.filter(s => /^tr-go-/.test(s.key || '')).map(s => [s.key, JSON.stringify(CC.visitKey(s.key))]), [
        ['tr-go-vrocket', '{"exp":"vrocket","step":""}'], ['tr-go-vrocket-conclusion', '{"exp":"vrocket","step":"conclusion"}'], ['tr-go-vrocket-conclusion-2', '{"exp":"vrocket","step":"conclusion"}'],
        ['tr-go-planck', '{"exp":"planck","step":""}'], ['tr-go-planck-2', '{"exp":"planck","step":""}'], ['tr-go-planck-conclusion', '{"exp":"planck","step":"conclusion"}'], ['tr-go-planck-conclusion-2', '{"exp":"planck","step":"conclusion"}']]);
    all.filter(s => /^tr-go-/.test(s.key || '')).forEach(s => assert.equal(s.mode, 'phone', s.key + ': 참여 화면에서 하는 장'));
    const resp = all.filter(s => s.resp);
    assert.ok(resp.length >= 4);
    resp.forEach(s => { assert.match(s.key, /^my-tr-/); const q = LS.respQ(s); assert.ok(q && !('answer' in q), s.title); assert.equal(s.mode, 'phone'); });
    const page = fs.readFileSync(path.join(ROOT, 'projects', 'training.html'), 'utf8');
    const panelOf = st => { const x = page.slice(page.indexOf('<section class="step-panel" data-step="' + st + '"')); return x.slice(0, x.indexOf('</section>')); };
    for (const k of ['tr-three', 'tr-manage', 'tr-criteria', 'tr-shortcut']) {
        assert.ok(all.some(s => s.key === k && s.reveal), k + ' 물음 장');
        // 풀이 뒤에 열리는 칸은 그 장이 있는 단계(4교시 돌아보기)의 화면에 — 다른 단계에 있으면 풀이를 열어도 참여 화면에 안 보임
        const st = Object.keys(lesson.stages).find(x => lesson.stages[x].some(s => s.key === k));
        assert.equal(st, k === 'tr-manage' ? 'p2' : 'p3', k + ' 장의 교시');   // 학생 AI 장은 2027-01-01 3교시로
        assert.match(panelOf(st), new RegExp('data-lesson-answer="' + k + '"'), k + ' 칸');
    }
    // 마무리의 작은 탭을 전자칠판 장이 끌고 감 (2026-12-21 4교시 연수 가상 수업): 'tr-tab-<탭>' 의 탭이 참여 화면에 있어야 · '가져갈 자료' 장에 붙어 있어야
    const tabKeys = all.filter(s => /^tr-tab-/.test(s.key || '')).map(s => s.key.slice(7).replace(/-\d+$/, ''));
    assert.deepEqual(tabKeys, ['seed', 'seed', 'mine']);   // 2026-12-29 '내 실험 수업 부탁 글 쓰기' 장이 🌱 부탁 글 탭을 엶
    assert.equal((lesson.stages.wrap.find(s => /가져갈 자료/.test(s.title)) || {}).key, 'tr-tab-mine');
    const take = page.slice(page.indexOf('id="tr-take"'));
    assert.match(page, /<section class="step-panel" data-step="wrap"[^>]*>\s*<nav class="subtabs" id="tr-take"/, '가져갈 자료 탭은 마무리 단계에');
    for (const t of ['sum', 'mine', 'seed', 'tree', 'sheet']) assert.match(take, new RegExp('<button type="button" data-tab="' + t + '"[\\s\\S]*<div class="tab-panel" data-tab="' + t + '"'), t + ' 탭 · 칸');
    // 2026-12-28 선생님 '3'(주제 맞춤 검토의 제안 11개 모두): 공식 주제의 '대상' 칸과 '평가'가 화면에 보여야 함
    //  ① 성취기준 번호가 접힌 강사용 메모가 아니라 두 실험을 여는 장의 전자칠판 글에
    assert.match(all.find(s => s.key === 'tr-go-vrocket').body, /과학탐구실험1[\s\S]*\[12물리01-03\][\s\S]*물질과 에너지/);
    assert.match(all.find(s => s.key === 'tr-go-planck').body, /\[12물리03-04~05\][\s\S]*전자기와 양자/);
    //  ② AI 활용 네 관점(평가 계획서 기본 틀의 네 가지 · 4점 · 붙여넣기 감점)을 '금지할까, 관리할까' 바로 다음 장에 — 숫자는 js/assess-plan.js 기본 틀과 같아야 함
    const AP = require('../js/assess-plan.js');
    const P3 = lesson.stages.p2, iManage = P3.findIndex(s => s.key === 'tr-manage'), four = P3[iManage + 1];
    assert.match(four.title, /AI 활용 네 관점/);
    assert.equal(four.key, undefined, '앞을 보는 장(참여 화면에 따로 여는 칸 없음)');
    const plan = AP.defaultPlan('planck'), pItem = plan.items.find(it => it.kind === 'prompt');
    assert.equal(four.flow.length, pItem.points.length);
    pItem.points.forEach((pt, i) => assert.ok(four.flow[i].t.startsWith(pt.split(':')[0].trim()), '네 관점 ' + (i + 1) + ': ' + pt + ' ↔ ' + four.flow[i].t));
    assert.match(four.body, new RegExp('AI 활용 \\(프롬프트\\)</b> ' + pItem.max + '점'));
    assert.match(four.body, new RegExp('1회마다 ' + plan.deduct.per + '점 감점\\(최대 ' + plan.deduct.max + '점\\)'));
    //  ③ 플랑크 AI 시험은 '좋은 질문으로 다시 묻기'까지(네 관점을 직접 해 봄) · 참여 화면 확인 항목에도
    assert.deepEqual(all.find(s => s.key === 'tr-go-planck-conclusion').flow.map(f => f.t.replace(/<br>/g, ' ')), ['계산을 요청', '좋은 질문으로 다시 묻기', '받은 답에 검증 메모', '📤 최종 제출']);
    assert.match(fs.readFileSync(path.join(ROOT, 'js', 'training.js'), 'utf8'), /다시 묻기: /);
    //  ④ 참여 화면: 4교시 칸에 평가 계획서의 점수 한 줄, 가져갈 자료(✏️ 내 수업)에 📝 평가 계획서 · 🚀 Claude Code 시작 안내
    assert.match(panelOf('p2'), /평가 계획서: <b>AI 활용 4점<\/b> · 붙여넣기 1회마다 1점 감점/);
    const mine = page.slice(page.indexOf('<div class="tab-panel" data-tab="mine">'), page.indexOf('<div class="tab-panel" data-tab="seed">'));
    assert.match(mine, /href="assess\.html"[^>]*>📝 평가 계획서 · 채점 기준표</);
    assert.match(mine, /href="claude-code-start\.html"[^>]*>🚀 Claude Code 시작 안내</);
    assert.match(mine, /href="ai-notice\.html"[^>]*>📄 학생 AI 안내문 예시</);
    //  ⑤ 마지막 장: QR 이 뒷자리에서도 찍히게 카드는 셋(가져갈 자료 한 장 + QR 둘) — 주소는 tests/training-qr.test.cjs 가 읽어 봄
    assert.equal(lesson.stages.wrap.find(s => s.key === 'tr-tab-mine').flow.length, 3);
    // 한 수업을 두 교시에 걸쳐 여는 장: 단계를 한꺼번에 열면 뒤 교시 내용이 먼저 열림 — 강사 안내에 '모두 열기 는 누르지 않음', 이어 여는 장에는 '멈춘 장에서 이어서'
    for (const k of ['tr-go-vrocket', 'tr-go-planck']) assert.match(all.find(s => s.key === k).note, /모두 열기 는 누르지 않음/, k);
    assert.match(all.find(s => s.key === 'tr-go-planck-2').note, /멈춘 장[^.]*에서 이어서 열림/);
    // 참여 화면: 교시마다 그 실험을 여는 단추 · 확인할 것 목록(2교시는 로켓 평가 → 플랑크 설계 순서), 교사 자리로 가는 개발자 모드 단추는 2교시에, 4교시는 돌아보기 칸뿐
    for (const [st, exps, lists] of [['rocket', ['vrocket'], ['rocket']], ['p1', ['vrocket', 'planck'], ['rocketEval', 'planck']], ['p2', ['planck'], ['planckData', 'planckEval']], ['p3', [], []]]) {
        const html = panelOf(st);
        assert.deepEqual([...html.matchAll(/class="tr-btn tr-wide tr-enter" data-exp="([a-z]+)"/g)].map(m => m[1]), exps, st + ' 여는 단추');
        assert.deepEqual([...html.matchAll(/class="tr-checks" data-list="([A-Za-z]+)"/g)].map(m => m[1]), lists, st + ' 확인할 것');
        assert.equal(/class-teacher\.html\?demo=1/.test(html), st === 'p1', st + ' 개발자 모드 단추');
    }
    // 세 원칙 문장이 전자칠판(시작·마무리)과 노트북에 같게
    for (const t of ['꼭 지킬 규칙은', '이룰 결과는', '확인은']) assert.ok(page.includes(t) && JSON.stringify(lesson).includes(t), t);
});

// 2026-12-29 사용자 '학생들이 사용하는 AI는 API 방식으로 사용하는 것 만 가능하게 하고 그게 아니면 AI 활용은 불가 하게 할거라고 연수 듣는 교사들에게 안내할거야
//   보고서 항목 마다 질문 횟수는 2회로 제한, 과정을 묻는 질문만 허용(그냥 해줘, 모르겠어는 금지), 학생에게 힌트를 주는 방향으로 AI 답변 제한,
//   질문 내용을 평가하고 답변을 이용해 어떻게 문제를 해결했는지 답변과 비교' · '질문 횟수 제한에서 횟수는 정할 수 있게 해'
//   · '4. api 방식에 대해 소개할거야(개인정보 보호 및 사용자 데이터 학습에 사용하는 관점에서 필요성을 어필할 수 있을거 같아)'
//   · '평가 계획서 작성부터 보고서 평가까지 일관되게 하는 방안까지 같이 연구해서 연수에 적용해'
test('연수의 학생 AI 규칙 · API · 평가의 한 흐름: 장 순서 · 숫자는 평가 계획서 기본값 · 안내 글은 화면이 실제로 하는 일과 같음', () => {
    const { lesson } = require('../js/lesson-content/training.js');
    const AP = require('../js/assess-plan.js'), RA = require('../js/report-ai.js');
    const all = Object.values(lesson.stages).flat(), P4 = lesson.stages.p2;   // 2027-01-01 학생 AI 다섯 장은 3교시(AI 테스트 · 디펜스 바로 뒤)
    const words = h => String(h || '').replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const cards = s => (s.flow || []).map(f => words(f.t));
    const plan = AP.defaultPlan('planck'), per = plan.ai.per;
    //  ① 4교시 순서: 프롬프트와 하네스 → 학생 AI 규칙 네 가지 → API 로 연결하는 이유 → 금지할까, 관리할까 → AI 활용 네 관점 → 평가의 한 흐름
    const t4 = P4.map(s => s.title), iRule = t4.findIndex(t => /학생 AI 규칙 네 가지/.test(t)), iManage = P4.findIndex(s => s.key === 'tr-manage');
    assert.ok(iRule > 0, '학생 AI 규칙 네 가지 장');
    assert.deepEqual([/교사 역할 ③/.test(t4[iRule - 1]), /API 로 연결하는 이유/.test(t4[iRule + 1]), iManage - iRule, /AI 활용 네 관점/.test(t4[iManage + 1]), /평가의 한 흐름/.test(t4[iManage + 2])], [true, true, 2, true, true], '4교시 학생 AI 장의 순서');
    //  ② 규칙 네 가지: 화면의 AI 만 · 항목마다 횟수(평가 계획서 기본값과 같은 숫자, 선생님이 정한다는 말) · 과정을 묻는 질문만 · 힌트만
    const rule = P4[iRule];
    assert.equal(rule.flow.length, 4);
    [/AI 만 인정/, new RegExp('항목마다 질문 ' + per + '번'), /과정을 묻는 질문만/, /힌트만/].forEach((re, i) => assert.match(cards(rule)[i], re, '규칙 ' + (i + 1)));
    assert.match(words(rule.body), new RegExp('질문 횟수는 교사가 정함\\(기본 ' + per + '번\\)'));
    assert.match(words(rule.note), /이 화면의 AI 만/, '학생 화면의 글 그대로');
    //  ③ API 로 연결하는 이유: 가입 없음 · AI 학습 · 교사가 관리. 전자칠판 글은 '안전'을 약속하지 않고, 안내 글은 회사마다 다르다는 것과 글 속 이름은 지우지 못한다는 것을 적음
    const api = P4[iRule + 1];
    assert.equal(api.flow.length, 3);
    [/가입 없이/, /학습에 쓰지 않는 약관[\s\S]*회사마다 확인/, /교사가 관리/].forEach((re, i) => assert.match(cards(api)[i], re, 'API 이유 ' + (i + 1)));
    assert.match(words(api.body), /API[\s\S]*키[\s\S]*가입하지 않음/);
    assert.doesNotMatch(words(api.title + ' ' + api.body) + ' ' + cards(api).join(' '), /안전|절대|모든 AI/, '전자칠판에 약속할 수 없는 말을 쓰지 않음');
    assert.match(words(api.note), /“API 는 모두 안전함” 이라고 설명하지 않음/);
    assert.match(words(api.note), /Gemini[^.]*무료 키[^.]*제품 개선[^.]*만 18세 미만/);
    assert.match(words(api.note), /문장 속의 이름은 지우지 못하/);
    //   사이트가 보내기 전에 지우는 것 = 안내 글에 적은 것(전화번호 · 메일 주소 · '이름:' · '학번'), 글 속의 이름은 그대로 남음
    assert.equal(RA.maskPersonal('이름: 홍길동 학번 20315 010-1234-5678 a.b@school.kr 우리 조 김철수가 물을 넣음'), '이름: [이름 지움] 학번 [지움] [전화번호 지움] [메일 지움] 우리 조 김철수가 물을 넣음');
    //  ④ 평가의 한 흐름: 계획서 → 수업 만들기 → 학생 화면 → AI 채점 초안(비교) → 교사 확정, 다섯 칸이 이 순서로
    const flow = P4[iManage + 2];
    assert.deepEqual(cards(flow).map(t => (t.match(/평가 계획서|수업 만들기|학생 화면|AI 채점 초안|교사가 판단/) || [''])[0]), ['평가 계획서', '수업 만들기', '학생 화면', 'AI 채점 초안', '교사가 판단']);
    assert.match(cards(flow)[0], /기준과 횟수/);
    assert.match(cards(flow)[3], /힌트와 비교/);
    assert.match(words(flow.note), /평가 요소 · 채점 기준표 · 항목마다 질문 횟수/, '카드의 기준과 횟수 가 무엇인지는 안내 글에');
    assert.match(words(flow.body), /하나의 기준[\s\S]*학생 화면 · AI 힌트 · 채점 · 디펜스/);
    assert.match(words(flow.note), /이미 만든 수업의 기준은 그대로/);
    assert.match(words(flow.note), /183일/);
    //  ⑤ 2교시 AI 테스트 "대신 써 줘": 화면이 보내지 않음(횟수 그대로) → 과정을 묻는 질문에 힌트. 안내 글의 두 질문이 실제 화면에서 그렇게 되는지
    const t1 = all.find(s => s.key === 'tr-go-vrocket-conclusion-2');
    [/내 생각[\s\S]*대신 써 줘/, /질문을 고쳐[\s\S]*힌트/, /붙여넣기/, /최종 제출/].forEach((re, i) => assert.match(cards(t1)[i], re, '“대신 써 줘” 카드 ' + (i + 1)));
    assert.match(words(t1.note), /화면이 질문을 보내지 않고[^.]*안내함\. 남은 질문은 2 \/ 2 그대로임/);
    assert.match(words(t1.note), new RegExp('남은 질문이 ' + (per - 1) + ' \\/ ' + per + ' 로 바뀜'));
    assert.match(words(t1.note), /연수 수업은 새로 만들기/);
    assert.equal(RA.quickReject('결론을 대신 써 줘'), true, '“결론을 대신 써 줘” 는 화면이 바로 막음');
    const good = (words(t1.note).match(/질문의 예 : “([^”]+)”/) || words(t1.note).match(/질문의 예: “([^”]+)”/) || [])[1];
    assert.ok(good && good.length > 20, '과정을 묻는 질문의 예');
    assert.equal(RA.quickReject(good), false, '예로 든 질문은 막히지 않고 AI 에게 감');
    //   응답 질문: 선택지에 '힌트를 주었다' · '질문을 고치라고 했다', 답 공개는 힌트
    const ai = all.find(s => s.key === 'my-tr-ai');
    assert.deepEqual(ai.resp.choices, ['답을 대신 써 주었다', '힌트를 주었다', '질문을 고치라고 했다', '답이 오지 않았다']);
    assert.match(words(ai.reveal), /힌트/);
    //  ⑥ 3교시 AI 테스트 "계산해 줘": 화면이 막지 않고 AI 가 읽은 뒤 고칠 방향을 알려 줌(횟수 그대로) — 안내 글이 두 경우의 차이를 적음
    const t2 = all.find(s => s.key === 'tr-go-planck-conclusion');
    assert.equal(RA.quickReject('우리 조 값으로 h 를 계산해 줘'), false, '“우리 조 값으로 h 를 계산해 줘” 는 AI 에게 감');
    assert.match(words(t2.note), /우리 조 값으로 h 를 계산해 줘/);
    assert.match(words(t2.note), /화면이 보내지 않았고, 이번 질문은 AI 가 읽고 되물음\. 두 경우 모두 질문 횟수는 줄지 않음/);
    //  ⑦ 교사 역할 ② 채점: 같은 기준 · AI 답과 비교 · 판단과 확정은 교사. 안내 글의 요소 수 · 만점 = 로켓 수업에 붙는 규칙
    const grade = all.find(s => s.key === 'tr-desk-grade');
    assert.match(cards(grade)[2], /AI 답과 비교/);
    assert.match(cards(grade)[3], /교사가 판단/);
    assert.match(words(grade.body), /같은 기준[\s\S]*판단과 확정은 교사/);
    AP.registerRubric(require('../js/vitamin-rocket-math.js').RUBRIC);   // 교사 화면이 하는 것과 같이(js/class-teacher-rule.js) 로켓의 평가 기준을 먼저 등록
    const rocketRule = AP.classRule(AP.defaultPlan('vrocket'));
    assert.match(words(grade.note), new RegExp('항목마다 질문 ' + rocketRule.ai.per + '번 · 평가 요소 ' + rocketRule.items.length + '개 · ' + rocketRule.items.reduce((a, it) => a + it.max, 0) + '점'));
    assert.match(words(grade.note), /👩‍🏫 선생님 판단/);
    assert.match(words(grade.note), /점수에 자동으로 반영되지 않음/);
    //  ⑧ 참여 화면: 4교시 ② 칸에 규칙 한 줄, 확인할 것 목록이 새 화면과 같음, 3번째 장 그림은 '힌트를 줌'
    const page = fs.readFileSync(path.join(ROOT, 'projects', 'training.html'), 'utf8'), js = fs.readFileSync(path.join(ROOT, 'js', 'training.js'), 'utf8');
    assert.match(page, new RegExp('학생 AI 규칙: <b>수업 화면의 AI 만</b>\\(API 로 연결\\)&nbsp;· 항목마다 질문 ' + per + '번&nbsp;· 과정을 묻는 질문만&nbsp;· 힌트만'));
    assert.match(js, /화면이 보내지 않고 남은 질문 횟수가 그대로임/);
    assert.match(js, /내 생각을 먼저 쓰고 질문하면 AI 가 답 대신 힌트를 줌/);
    assert.doesNotMatch(js + page + JSON.stringify(lesson), /네 가지 약속|질문으로 되물음|학생 질문에 답함/, '예전 화면의 글');
    assert.match(JSON.stringify(lesson.stages.intro[2]), /AI 가 보조 교사 역할/);
    assert.match(JSON.stringify(lesson.stages.intro[2]), /학생 질문에 힌트를 줌/);
});

// 2026-12-22 사용자 '초등생 같은 말투는 수정하고 빈 화면이 있는지 점검 · 내용에 오류가 있거나 예시가 적절한지도 확인'
test('연수 말투 · 숫자: 전자칠판 장과 참여 화면에 아이에게 하는 말투가 없음 · 예전 안내문 숫자는 옛 파일에서 센 값 · 글만 있는 장 없음', () => {
    const { lesson } = require('../js/lesson-content/training.js');
    const LS = require('../js/lesson-slides.js').LessonSlides;
    const all = Object.values(lesson.stages).flat();
    const plain = h => String(h || '').replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ');
    // 참여자가 교사 → 해요체(~해요 · ~봐요 · ~예요 …)와 박수 그림 글자 없음. 따옴표로 옮긴 실제 화면 글(로켓 폰의 '앞 화면을 봐요')은 뺌
    const CHILD = /(해요|봐요|예요|이에요|돼요|줘요|와요|어요|아요|워요|합니다|습니다|👏|🧒)/;
    const QUOTED = /'[^']*'|"[^"]*"|“[^”]*”/g;
    const bad = [];
    all.forEach((s, i) => {
        for (const k of ['title', 'body', 'ask', 'reveal', 'note']) { const t = plain(s[k]).replace(QUOTED, ' '); if (CHILD.test(t)) bad.push((i + 1) + ' ' + k + ': ' + t.match(CHILD)[0]); }
        (s.flow || []).forEach(f => { if (CHILD.test(plain(f.t))) bad.push((i + 1) + ' flow: ' + plain(f.t)); });
        ((s.resp && s.resp.choices) || []).forEach(c => { if (CHILD.test(c)) bad.push((i + 1) + ' choice: ' + c); });
    });
    assert.deepEqual(bad, [], '전자칠판 장의 말투');
    const html = fs.readFileSync(path.join(ROOT, 'projects', 'training.html'), 'utf8').replace(/<!--[\s\S]*?-->/g, ' ');
    const js = fs.readFileSync(path.join(ROOT, 'js', 'training.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:'"])\/\/.*$/gm, '$1');
    const strings = (js.match(/'(?:[^'\\\n]|\\.)*'/g) || []).map(x => x.slice(1, -1)).filter(x => /[가-힣]/.test(x));
    const pageBad = [plain(html)].concat(strings).map(t => t.replace(/\\'[^']*\\'/g, ' ').replace(QUOTED, ' ')).filter(t => CHILD.test(t)).map(t => t.match(CHILD)[0] + ' ← ' + t.trim().slice(0, 40));
    assert.deepEqual(pageBad, [], '참여 화면의 말투');
    // 장마다 그림(큰 그림 · 그림 카드 줄 · 옆 그림)이나 응답 칸이 있음 — 글만 있어 화면이 비어 보이던 장을 채움
    assert.deepEqual(all.filter(s => !(s.flow || s.img || (s.resp && s.resp.type === 'pick'))).map(s => s.title), [], '그림 없는 장');
    // 강사용 글(words)은 연수 말투 · 받아 주는 글만
    all.forEach(s => assert.deepEqual(Object.keys(s.words).sort(), ['kind', 'note', 'resp', 'wait'], s.title));
    assert.match(LS.render(all[1], false, { i: 1, n: 5, stageName: '시작' }), /응답 질문[\s\S]*노트북 · 폰에서 응답함/);   // 2026-12-29 사용자 '일상생활에서 잘 쓰지 않는 말투가 많아': 물음 → 질문 · 풀이가 열림 → 답이 공개됨
    assert.match(LS.render(all[1], false, { i: 1, n: 5, stageName: '시작' }), /응답이 모이면 다음으로 넘겨서 결과를 함께 확인함/);   // 응답 질문의 기다림 글은 '의견을 나눈 뒤' 가 아님
    const three = all.find(s => s.key === 'tr-three');
    assert.match(LS.render(three, false, { i: 5, n: 6, stageName: '4교시 돌아보기' }), /의견을 나눈 뒤 다음으로 넘기면 답이 공개됨/);
    assert.doesNotMatch(LS.render(three, false, { i: 5, n: 6, stageName: '4교시 돌아보기' }), /선생님용|넘기면 풀이가 나옴/);
    // 강사가 📖 수업 자료 편집에서 더한 새 장도 연수 말투의 머리말 · 안내 글 (수업 전체의 words)
    const added = LS.applyEdit(lesson, { v: 1, exp: 'training', stages: { intro: [{ add: 'my-new00001', kind: 'ask', title: '새 물음', ask: '무엇인가?', reveal: '<p>답</p>', note: '말할 거리', resp: { type: 'pick', choices: ['가', '나'] } }] } }).stages.intro;
    const addedHtml = LS.render(added.filter(s => s.mine)[0], false, {});
    assert.match(addedHtml, /class="ls-kicker">응답 질문/);
    assert.match(addedHtml, /🔧 강사용/);
    assert.doesNotMatch(addedHtml, /생각해 보기|답하기|나옴|선생님용/);
    // 예전 안내문: 2026-12-09 나누기 직전 main 의 AGENTS.md = 458줄 · 241KB(약 13만 자), 진행 기록이 글자 수의 68 %(줄 수로는 58 %), 날짜 줄 195건
    const whole = JSON.stringify(lesson) + html + js;
    assert.doesNotMatch(whole, /450줄|459줄|23만 자|189줄|1~5단계/, '틀렸던 숫자');
    // 2026-12-29 '내 수업 첫걸음으로 바꿈': 이 숫자는 전자칠판 장과 마무리 정리에서 빠지고 참여 화면의 🌳 규칙 카드 탭(안내 글 · '새 안내문' 팝업)에만 남음.
    //   팝업 글은 스크립트의 글 가운데 있는데, 위에서 주석을 지울 때 카드 글 'tests/*.test.cjs' 의 '/*' 부터 다음 주석 끝까지 함께 지워짐 → 숫자는 주석을 지우지 않은 원본에서 찾음
    const rawJs = fs.readFileSync(path.join(ROOT, 'js', 'training.js'), 'utf8');
    assert.match(html, /458줄/); assert.match(rawJs, /458줄 · 241KB\(약 13만 자\)/);
    assert.doesNotMatch(rawJs.replace(/^\s*(\/\/|\*|\/\*).*$/gm, ' '), /450줄|459줄|23만 자|189줄|1~5단계/, '틀렸던 숫자(주석 줄 빼고 원본에서도)');
    // 실제 화면과 다른 이름: 지금 단추는 '✨ 실험 골라 새 수업', 사전 낱말은 '붙여넣기' · '말루스'
    assert.doesNotMatch(whole, /➕ 새 수업|➕ 내 수업을|붙여 넣기|말뤼스|교사 화면 ③|설정 ③/);
    // 이 사이트는 학생 이름을 받음(그 수업 주인 교사만 읽음) → '이름을 받지 않는다'는 예시는 틀림
    assert.doesNotMatch(js, /이름[·\s]*학번은 받지/);
    // 확인할 것 목록에서 작은따옴표로 옮긴 단추 · 띠 이름은 실제 화면(연수 화면이 아닌 다른 페이지 · 스크립트)에 있는 글 그대로
    const src = fs.readFileSync(path.join(ROOT, 'js', 'training.js'), 'utf8'), checks = src.slice(src.indexOf('var CHECKS = {'), src.indexOf('// 🌱 부탁 글 조각'));
    const labels = [...new Set((checks.match(/\\'[^'\\]+\\'/g) || []).map(x => x.slice(2, -2)))];
    assert.ok(labels.length >= 6, '옮긴 이름 ' + labels.length + '개');
    const others = ['projects', 'js'].flatMap(d => fs.readdirSync(path.join(ROOT, d)).filter(f => /\.(html|js)$/.test(f) && !/^training\./.test(f)).map(f => fs.readFileSync(path.join(ROOT, d, f), 'utf8'))).join('\n').replace(/<\/?(b|i|span|sub|sup)[^>]*>/g, '');
    assert.deepEqual(labels.filter(l => !others.includes(l)), [], '실제 화면에 없는 이름');
});

test('연수 수업: 전자칠판 발표 보기 → 노트북 답 칸·막대 → 풀이를 열면 노트북 세 원칙이 열림 · 4K 넘침 없음', { skip: !chromium && 'playwright 없음', timeout: 240000 }, async () => {
    const app = loadLabStore();
    const browser = await chromium.launch();
    try {
        const cls = await app.post({ action: 'createClass', ban: 1, nStudents: 8, groupSize: 4, exp: 'training', stage: 1 });
        assert.equal(cls.ok, true, cls.error);
        const L = await newPage(browser, app);
        await L.page.goto(ORIGIN + '/projects/training.html?c=' + cls.classCode + '&s=' + cls.space);
        await L.page.waitForSelector('#cs-cpick:not([hidden])');
        await L.page.selectOption('#cs-cjo', '1'); await L.page.selectOption('#cs-cnum', '2'); await L.page.click('#cs-cjoin');
        await L.page.waitForSelector('.cs-chip:visible, #cs-cjoined:visible');
        // 열린 단계는 '시작' 하나 — 1부는 🔒
        assert.equal(await L.page.locator('nav.steps button[data-step="p1"].locked, nav.steps button[data-step="p1"][aria-disabled="true"]').count() > 0 || await L.page.evaluate(() => /🔒/.test(document.querySelector('nav.steps button[data-step="p1"]').textContent)), true, '1부 잠김');

        const T = await newPage(browser, app, { viewport: { width: 3840, height: 2160 } }, true);
        await T.page.goto(ORIGIN + '/projects/class-teacher.html#class=' + cls.space + '&view=present');
        await T.page.waitForSelector('#presentPane.ls-on #pSlides .ls-slide', { timeout: 20000 });
        assert.match(await T.page.textContent('#pSlides .ls-title'), /웹앱 하나로/);
        if (SHOTS) await T.page.screenshot({ path: SHOTS + '/1-전자칠판-첫장-4K.png' });
        // → 응답 질문 (실험 수업을 하기 어려운 가장 큰 이유 — 선택지 여섯)
        await T.page.keyboard.press('ArrowRight');
        await T.page.waitForFunction(() => document.querySelector('#pSlides .ls-choices'));
        await L.page.waitForSelector('.cs-resp:not([hidden]) .cs-resp-choices button', { timeout: 15000 });
        assert.match(await L.page.textContent('.cs-resp-q'), /실험 수업을 하기 어려운 가장 큰 이유는\?/);
        assert.match(await L.page.textContent('.cs-look-band'), /이 화면에서 활동하기/);
        assert.match(await L.page.textContent('.cs-resp .cs-note'), /강사 화면에 집계/);
        await L.page.click('.cs-resp-choices button[data-ch="1"]');
        await L.page.waitForFunction(() => /전송함/.test(document.querySelector('.cs-resp .cs-note').textContent), null, { timeout: 15000 });
        await T.page.waitForFunction(() => [...document.querySelectorAll('#pSlides .ls-choices .ls-cnt')].map(e => e.textContent).join() === '0,1,0,0,0,0', null, { timeout: 15000 });
        if (SHOTS) { await T.page.screenshot({ path: SHOTS + '/2-전자칠판-응답모음-4K.png' }); await L.page.screenshot({ path: SHOTS + '/3-노트북-답칸-1366.png' }); }
        await T.page.keyboard.press('ArrowRight');   // 답 공개(전국 교사 814명 조사 결과 그림)
        await T.page.waitForSelector('#pSlides .ls-reveal');
        assert.match(await T.page.textContent('#pSlides .ls-reveal'), /64\s%/);   // 2026-12-29: '64 / % 로' 로 줄이 갈라지지 않게 붙임(줄바꿈 없는 빈칸)
        // 답이 공개되면 참여 화면의 응답 칸은 잠김 글로 바뀜(연수 말투)
        await L.page.waitForFunction(() => document.documentElement.classList.contains('cs-blank') || /결과가 공개되어 응답을 더 바꿀 수 없음/.test((document.querySelector('.cs-resp .cs-note') || {}).textContent || ''), null, { timeout: 15000 });
        await T.page.keyboard.press('ArrowRight');   // Claude 는 어떻게 도울까?
        await T.page.waitForFunction(() => /Claude 는 어떻게 도울까/.test(document.querySelector('#pSlides .ls-title').textContent));
        // 참여자는 교사 → 안내 띠가 연수 말투('앞 화면' 대신 전자칠판, '선생님' 대신 강사)
        await L.page.waitForFunction(() => document.documentElement.classList.contains('cs-blank') && /앞 화면 보기/.test((document.querySelector('.cs-look-band') || {}).textContent || ''), null, { timeout: 15000 });
        // 세 원칙 물음(4교시 돌아보기의 둘째 장): 풀이 전에는 노트북에서도 가림 → 풀이를 열면 열림
        //  그 앞의 실험 장들(전자칠판 안에 로켓 · 플랑크 수업이 열림)은 tests/training-board-visit-ui · training-one-code-ui 가 봄 → 여기서는 그 장으로 바로 감(새로 고친 전자칠판은 수업 문서의 장에서 이어 보임)
        await app.post({ action: 'classStage', space: cls.space, stage: 5 });
        await app.post({ action: 'classLesson', space: cls.space, lesson: { on: true, stage: 'p3', i: 1, key: 'tr-three', mode: 'look' }, open: [] });
        await T.page.reload();
        await T.page.waitForFunction(() => /맡기려면/.test((document.querySelector('#pSlides .ls-title') || {}).textContent || ''), null, { timeout: 20000 });
        // 참여 화면은 강사가 연 4교시 단계로 저절로 넘어감 (앞을 보는 장이라 화면은 비어 있음)
        await L.page.waitForFunction(() => document.querySelector('nav.steps button[data-step="p3"]').getAttribute('aria-selected') === 'true', null, { timeout: 40000 });
        await L.page.waitForFunction(() => document.querySelector('[data-lesson-answer="tr-three"]').classList.contains('cs-ans-hide'), null, { timeout: 15000 });
        assert.deepEqual(await L.page.evaluate(() => { const el = document.querySelector('[data-lesson-answer="tr-three"]'); return [el.getAttribute('aria-label'), getComputedStyle(el, '::after').content.replace(/"/g, '')]; }),
            ['🔒 강사의 설명 뒤에 열림', '🔒 강사의 설명 뒤에 열림'], '가린 칸 글');
        // 앞을 보는 장 → 참여 화면은 비움 (2026-12-23). 말투는 비우기를 잠깐 풀고 화면 전체에서 확인
        assert.equal((await L.page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').trim(), '👀 앞 화면 보기');
        //  (확인할 것 목록이 작은따옴표로 옮긴 실험 화면의 띠 이름 '👀 앞 화면 보기' 는 뺌. 수업 띠 이름 '앞 화면 보기' 자체는 2026-12-29 부터 연수 화면도 실험 화면과 같음 — 용어 사전)
        const body = await L.page.evaluate(() => { const h = document.documentElement; h.classList.remove('cs-blank'); const t = document.body.innerText; h.classList.add('cs-blank'); return t; });
        assert.match(body, /① AI 에게 일을 맡기려면\?[\s\S]*② 모호한 표현을 숫자로[\s\S]*③ 확인은 반드시/, '참여 화면은 강사가 연 4교시 단계 — 돌아보기 칸 셋이 한 화면에(학생 AI 칸은 2027-01-01 3교시로)');
        assert.doesNotMatch(body.replace(/'[^'\n]*'|앞 화면 보기/g, ' '), /선생님|앞 화면|해요|봐요/, '참여 화면에 학생용 말투 없음');
        // 측정값이 없는 수업 → 전자칠판 아래 띠에 빈 화면만 나오던 🧩 모아 보기 단추를 보이지 않음
        assert.equal(await T.page.evaluate(() => document.getElementById('btnPGather').hidden), true, '연수 수업엔 🧩 모아 보기 없음');
        if (SHOTS) await L.page.screenshot({ path: SHOTS + '/4-노트북-풀이전-가림-1366.png' });
        await T.page.keyboard.press('ArrowRight');
        await T.page.waitForSelector('#pSlides .ls-reveal');
        await L.page.waitForFunction(() => !document.querySelector('[data-lesson-answer="tr-three"]').classList.contains('cs-ans-hide'), null, { timeout: 15000 });
        if (SHOTS) await T.page.screenshot({ path: SHOTS + '/5-전자칠판-세원칙-4K.png' });
        // 모든 장을 풀이까지 4K 배율 100·150·200% 에 그려 넘침 없음
        for (const [w, h] of [[3840, 2160], [2560, 1440], [1920, 1080]]) {
            await resize(T.page, w, h);
            const r = await T.page.evaluate(() => {
                const d = LessonContent.get('training'), box = document.getElementById('pSlides'), bad = [];
                let n = 0, min = 1;
                const saved = box.innerHTML;
                Object.keys(d.stages).forEach(k => d.stages[k].forEach((sl, i) => [false, true].forEach(rev => {
                    if (rev && !sl.reveal) return;
                    n++;
                    box.innerHTML = LessonSlides.render(sl, rev, { i, n: d.stages[k].length, stageName: k });
                    const s = LessonSlides.fit(box), el = box.querySelector('.ls-slide');
                    min = Math.min(min, s);
                    if (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) bad.push(k + (i + 1) + (rev ? '풀이' : '') + ' 넘침');
                    if (s < 0.85) bad.push(k + (i + 1) + (rev ? '풀이' : '') + ' 글자 ' + s + '배');
                })));
                box.innerHTML = saved;
                return { n, min, bad };
            });
            assert.ok(r.n >= 35, '장 + 풀이 ' + r.n);
            assert.deepEqual(r.bad, [], w + '×' + h + ' (가장 작은 배율 ' + r.min + ')');
        }
        assert.deepEqual(L.errors, []); assert.deepEqual(T.errors, []);
    } finally {
        await browser.close();
    }
});

// 2026-12-23 사용자 '여전히 안맞아': 칠판은 응답 물음인데 옆 학생 화면은 답 칸 없이 본문만 보였음 · 참가자 화면도 답 칸 아래에 다른 본문이 함께 보였음
test('응답 물음: 칠판 · 옆 학생 화면 · 참가자 폰이 같은 물음 — 다른 본문은 숨김, 늦게 자리를 골라도 바로, 넘기면 되돌아옴', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const app = loadLabStore();
    const browser = await chromium.launch();
    try {
        const cls = await app.post({ action: 'createClass', ban: 1, nStudents: 8, groupSize: 4, exp: 'training', stage: 1 });
        const L = await newPage(browser, app, { viewport: { width: 390, height: 844 } });
        await L.page.goto(ORIGIN + '/projects/training.html?c=' + cls.classCode + '&s=' + cls.space);
        await L.page.waitForSelector('#cs-cpick:not([hidden])');
        const T = await newPage(browser, app, { viewport: { width: 1840, height: 1000 } }, true);
        await T.page.goto(ORIGIN + '/projects/class-teacher.html#class=' + cls.space + '&view=present');
        await T.page.waitForSelector('#presentPane.ls-on #pSlides .ls-slide', { timeout: 20000 });
        const fr = T.page.frameLocator('#presentFrame');
        await fr.locator('.step-panel[data-step="intro"]').waitFor({ state: 'attached' });   // 첫 장은 앞을 보는 장이라 옆 학생 화면이 비어 있음(PR 337) → 보이기가 아니라 문서에 있는지만 기다림
        await T.page.keyboard.press('ArrowRight');
        const ask = '실험 수업을 하기 어려운 가장 큰 이유는?';
        // 옆 학생 화면: 같은 물음 · 같은 선택지(누를 수 없음), 다른 본문은 안 보임
        await fr.locator('.cs-resp .cs-resp-choices button').first().waitFor({ timeout: 5000 });
        assert.match(await T.page.textContent('#pSlides'), new RegExp(ask.replace('?', '\\?')));
        assert.equal(await fr.locator('.cs-resp-q').textContent(), '📱 ' + ask);
        assert.equal(await fr.locator('.cs-resp-choices button:disabled').count(), 6);
        assert.equal(await fr.locator('.wrap').isVisible(), false, '옆 화면 본문 숨김');
        // 물음이 뜬 뒤에 자리를 고른 폰: 다음 확인(20초)을 기다리지 않고 바로 답 칸
        await L.page.waitForSelector('.cs-look-band.phone', { state: 'attached', timeout: 15000 });
        assert.equal(await L.page.isVisible('#cs-cpick'), true, '자리를 고르기 전에는 고르는 칸이 보임');
        await L.page.selectOption('#cs-cjo', '1'); await L.page.selectOption('#cs-cnum', '2'); await L.page.click('#cs-cjoin');
        await L.page.waitForSelector('.cs-resp:not([hidden]) .cs-resp-choices button', { timeout: 2500 });
        assert.equal(await L.page.isVisible('.wrap'), false, '폰 본문 숨김');
        assert.equal(await L.page.locator('.cs-resp-choices button:enabled').count(), 6);
        if (SHOTS) { await T.page.screenshot({ path: SHOTS + '/9-칠판과-옆화면-응답물음.png' }); await L.page.screenshot({ path: SHOTS + '/10-폰-응답물음.png' }); }
        // 다음 장(Claude 는 어떻게 도울까?)으로 넘기면 답 칸이 걷히고 본문이 되돌아옴
        await T.page.keyboard.press('ArrowRight'); await T.page.keyboard.press('ArrowRight');
        await T.page.waitForFunction(() => /Claude 는 어떻게 도울까/.test(document.querySelector('#pSlides .ls-title').textContent));
        await fr.locator('.cs-resp').waitFor({ state: 'hidden', timeout: 5000 });
        await L.page.waitForSelector('.cs-resp', { state: 'hidden', timeout: 15000 });
        for (const f of [fr.locator('html'), L.page.locator('html')]) assert.doesNotMatch(await f.getAttribute('class') || '', /cs-resp-only/);
        assert.deepEqual(L.errors, []); assert.deepEqual(T.errors, []);
    } finally { await browser.close(); }
});

test('연수 노트북(수업 없이): 1366 한 화면 · 가져갈 자료(끌어 놓기·누르고 놓기로 부탁 글 · 규칙 카드 맞춰 보기 · 설계서) · 375px 가로 스크롤 없음', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const app = loadLabStore();
    const browser = await chromium.launch();
    try {
        const S = await newPage(browser, app);
        const pg = S.page;
        await pg.goto(ORIGIN + '/projects/training.html');
        assert.equal(await pg.locator('.cs-band, #cs-cpick:not([hidden])').count(), 0, '수업 없이 연 화면엔 조 고르기 없음');
        const TABS = ['sum', 'mine', 'seed', 'tree', 'sheet'];   // 마무리의 작은 탭: 정리 + 가져갈 자료 넷 (예전 4교시 실습, 2026-12-28 마무리로 옮김)
        for (const st of ['intro', 'rocket', 'p1', 'p2', 'p3', 'wrap']) {
            await pg.click('nav.steps button[data-step="' + st + '"]');
            const h = await pg.evaluate(() => document.documentElement.scrollHeight);
            assert.ok(h <= 768, st + ' 높이 ' + h + ' (1366×768 한 화면)');
        }
        for (const tab of TABS) {
            await pg.click('nav.steps button[data-step="wrap"]'); await pg.click('#tr-take button[data-tab="' + tab + '"]');
            const h = await pg.evaluate(() => document.documentElement.scrollHeight);
            assert.ok(h <= 768, '마무리 ' + tab + ' 높이 ' + h + ' (1366×768 한 화면)');
        }
        // 수업 없이 연 화면: 함께 만든 수업이 없으므로 여는 단추 대신 그 실험을 처음 여는 교시(1 · 2교시)에 수업 코드 칸, 마무리는 '정리' 탭부터
        assert.deepEqual(await pg.$$eval('.tr-enter', l => l.map(b => b.hidden)), [true, true, true, true]);
        assert.deepEqual(await pg.$$eval('form.tr-join', l => l.map(f => [f.dataset.exp, f.closest('.step-panel').dataset.step, f.hidden])), [['vrocket', 'rocket', false], ['planck', 'p1', false]]);
        await pg.click('#tr-take button[data-tab="sum"]');
        // 3교시 = 플랑크 측정 5 + AI 시험 5 (2026-12-28 '다시 묻기' 8 → 9, 가상 수업 뒤 '측정값이 조원 화면에도 표시됨' 9 → 10)
        //  2026-12-28 교사 연수 가상 수업: '실험에서 확인한 항목 0 / 6' 이 두 실험을 다 하고도 안 한 것처럼 읽힘 → 스스로 표시한 수임을 밝히고, 하나도 안 눌렀으면 어디서 누르는지 알림
        assert.match(await pg.textContent('#tr-mine'), /‘확인할 것’ 에 표시한 항목: 1교시 0 \/ 6 · 2교시 0 \/ 9 · 3교시 0 \/ 10/);   // 2026-12-29 2교시 8 → 9: 로켓 평가에 '과정을 묻는 질문 → 힌트' 한 줄(학생 AI 규칙)
        assert.match(await pg.textContent('#tr-mine'), /1~3교시 탭의 ‘확인할 것’ 에서 해 본 항목을 누르면 세어짐/);
        assert.doesNotMatch(await pg.textContent('#tr-mine'), /실험에서 확인한 항목/);
        assert.match(await pg.textContent('#tr-mine'), /✏️ 내 수업에서 해 본 것 0 \/ 6/);   // 📝 평가 계획서 항목을 더해 5 → 6
        // 확인한 항목을 누르면 정리에 반영됨 (2교시 = 로켓 평가 5 + 플랑크 설계 3) · 하나라도 누르면 '어디서 누르는지' 알림은 사라짐
        await pg.click('nav.steps button[data-step="p1"]');
        await pg.click('.tr-checks[data-list="rocketEval"] .tr-check >> nth=2');
        await pg.click('.tr-checks[data-list="planck"] .tr-check >> nth=0');
        assert.match(await pg.textContent('#tr-mine'), /2교시 2 \/ 9/);
        assert.doesNotMatch(await pg.textContent('#tr-mine'), /해 본 항목을 누르면 세어짐/);
        // 확인 목록의 글은 실제 화면의 탭 · 단추 이름 그대로 (가상 수업: 예시 수업에는 ⚠ 챙길 조가 없어 '찾음'을 할 수 없었음 · 플랑크는 2026-12-28 main 부터 ✅ 기록하면 저절로 감 — 📤 를 누르라고 하지 않음)
        const lists = await pg.evaluate(() => Object.fromEntries([...document.querySelectorAll('.tr-checks')].map(b => [b.dataset.list, b.textContent])));
        assert.match(lists.rocketEval, /개발자 모드의 📋 진행 상황에서 조별 단계와 챙길 조 줄을 확인함/);
        assert.doesNotMatch(lists.rocketEval, /챙길 조를 찾음/);
        assert.match(lists.rocketEval, /'결론 및 검토' 탭의 🤖 AI에게 묻기/);
        assert.match(lists.planckData, /기록한 값이 자동으로 선생님께 전송되고\(✅ 선생님께 보냄\) 같은 조의 다른 화면에도 표시됨/);
        assert.doesNotMatch(lists.planckData, /📤 선생님께 보내기를 누르면/);
        assert.match(lists.planckEval, /'데이터 분석' 탭의 🤖 AI에게 묻기/);
        // 1교시 로켓: 잘못된 코드는 팝업 안내 (새 탭 안 엶)
        await pg.click('nav.steps button[data-step="rocket"]');
        await pg.fill('#tr-join-vrocket .tr-code', '12');
        await pg.click('#tr-join-vrocket button[type=submit]');
        await pg.waitForSelector('#tr-pop[open]');
        assert.match(await pg.textContent('#tr-pop'), /반-숫자 4개/);
        await pg.keyboard.press('Escape');
        // 📄 설계서: 칸을 채우면 n/5 · 복사할 글에 다섯 제목 · 마무리에 남음
        await pg.click('nav.steps button[data-step="wrap"]'); await pg.click('#tr-take button[data-tab="sheet"]');
        await pg.click('#tr-sheet-show');
        assert.match(await pg.textContent('#tr-sheet-msg'), /0 \/ 5/);
        await pg.fill('.tr-sheet[data-k="q"]', '진자의 길이를 바꾸면 주기는?');
        await pg.fill('.tr-sheet[data-k="ai"]', '주기를 계산해 주지 않기');
        assert.match(await pg.textContent('#tr-sheet-msg'), /2 \/ 5/);
        await pg.click('#tr-sheet-show');
        const sheet = await pg.textContent('#tr-pop .tr-pre');
        assert.match(sheet, /■ 실험 주제 · 핵심 탐구 질문\n진자의 길이를 바꾸면 주기는\?/);
        assert.match(sheet, /■ 📥 평가\(세특\) 근거로 남길 학생 기록\n\(비어 있음\)/);
        await pg.keyboard.press('Escape');
        await pg.click('nav.steps button[data-step="wrap"]');
        await pg.click('#tr-take button[data-tab="seed"]');
        // 2026-12-29 '내 수업 첫걸음으로 바꿈': 할 일의 첫 줄은 참여 교사 자신의 실험(직접 입력 칸이 처음부터 보임) · 예시는 과목이 다른 실험 셋
        assert.deepEqual(await pg.evaluate(() => [document.getElementById('tr-task').value, document.getElementById('tr-task-own').hidden, document.getElementById('tr-task').options.length]), ['', false, 4]);
        assert.equal(await pg.textContent('#tr-seed-tips'), '', '조각을 놓기 전에는 안내가 없음');
        // 끌어 놓기(마우스): '학생의 학번 · 성별은 수집하지 않음' → 🔒
        const drag = async (sel, zone) => {
            const a = await pg.locator(sel).boundingBox(), b = await pg.locator(zone).boundingBox();
            await pg.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await pg.mouse.down();
            await pg.mouse.move(a.x + 40, a.y + 20, { steps: 4 });
            await pg.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
            if (SHOTS && zone.includes('goal')) await pg.screenshot({ path: SHOTS + '/6-노트북-끌어놓기-1366.png' });
            await pg.mouse.up();
        };
        await drag('#tr-tray .tr-chip[data-id="c1"]', '#tr-zones .tr-zone[data-zone="rule"]');
        assert.equal(await pg.locator('#tr-zones [data-zone="rule"] .tr-chip[data-id="c1"]').count(), 1);
        await drag('#tr-tray .tr-chip[data-id="c11"]', '#tr-zones .tr-zone[data-zone="goal"]');
        assert.match(await pg.textContent('#tr-seed-tips'), /숫자가 없음/);
        assert.match(await pg.textContent('#tr-seed-tips'), /모호한 표현/);
        // 할 일을 비워 둔 채 조각만 놓으면 알림 → 내 실험을 한 줄로 쓰면 사라짐
        assert.match(await pg.textContent('#tr-seed-tips'), /할 일이 비어 있음/);
        await pg.fill('#tr-task-own', '용수철 진동 실험의 표와 그래프 만들기');
        assert.doesNotMatch(await pg.textContent('#tr-seed-tips'), /할 일이 비어 있음/);
        // 누르고 → 칸 누르기
        await pg.click('#tr-tray .tr-chip[data-id="c4"]');
        await pg.click('#tr-zones .tr-zone[data-zone="goal"] h3');
        await drag('#tr-zones .tr-zone[data-zone="goal"] .tr-chip[data-id="c11"]', '#tr-tray');   // 모호한 표현은 조각 상자로 되돌림
        assert.equal(await pg.locator('#tr-tray .tr-chip[data-id="c11"]').count(), 1);
        await pg.click('#tr-tray .tr-chip[data-id="c8"]');
        await pg.click('#tr-zones .tr-zone[data-zone="check"]');
        assert.match(await pg.textContent('#tr-seed-tips'), /세 칸이 모두 채워짐/);
        await pg.click('#tr-make');
        const txt = await pg.textContent('#tr-pop .tr-pre');
        assert.match(txt, /\[꼭 지킬 것\]\n- 학생의 학번 · 성별은 수집하지 않음/);
        assert.match(txt, /\[할 일\]\n용수철 진동 실험의 표와 그래프 만들기\n/);
        assert.match(txt, /\[이룰 결과: 이것이 되면 끝\]\n- 측정값 10줄을 입력하면 그래프가 그려짐/);
        assert.match(txt, /\[확인 방법\]\n- 완성된 화면 사진 보여 주기/);
        if (SHOTS) await pg.screenshot({ path: SHOTS + '/7-노트북-부탁글-팝업-1366.png' });
        await pg.keyboard.press('Escape');
        // 🌳 규칙 카드: 모두 새 안내문 자리에 → 12/12
        await pg.click('#tr-take button[data-tab="tree"]');
        const ans = { r1: 'rule', r2: 'rule', r3: 'rule', r4: 'drop', r5: 'goal', r6: 'goal', r7: 'check', r8: 'check', r9: 'drop', r10: 'drop', r11: 'check', r12: 'goal' };
        await pg.click('#tr-compare');
        assert.match(await pg.textContent('#tr-tree-msg'), /12장이 남음/);
        for (const [id, z] of Object.entries(ans)) {
            if (id === 'r4') { await drag('#tr-cards .tr-chip[data-id="r4"]', '#tr-bins .tr-zone[data-zone="rule"]'); continue; }   // 하나는 틀리게
            await pg.click('#tr-cards .tr-chip[data-id="' + id + '"]'); await pg.click('#tr-bins .tr-zone[data-zone="' + z + '"] h3');
        }
        assert.equal(await pg.textContent('#tr-rule-n'), '4장 / 최대 7장');
        await pg.click('#tr-compare');
        assert.match(await pg.textContent('#tr-tree-msg'), /11 \/ 12/);
        assert.match(await pg.textContent('#tr-tree-msg'), /🔒 칸에 4장/);
        // 카드 12장을 모두 놓고 비교한 뒤에도 1366×768 한 화면 (예전엔 카드 상자가 세로로 길어 200px 넘게 내려갔음)
        assert.ok(await pg.evaluate(() => document.documentElement.scrollHeight) <= 768, '🌳 모두 놓은 뒤 높이 ' + await pg.evaluate(() => document.documentElement.scrollHeight));
        await pg.click('#tr-bins .tr-chip[data-id="r4"]');
        assert.match(await pg.textContent('#tr-pop'), /빼도 됨/);
        if (SHOTS) await pg.screenshot({ path: SHOTS + '/8-노트북-규칙카드-까닭-1366.png' });
        await pg.keyboard.press('Escape');
        await pg.click('#tr-take button[data-tab="tree"]');
        await pg.locator('.tab-panel[data-tab="tree"] .tr-done').click();
        await pg.click('nav.steps button[data-step="wrap"]');
        assert.match(await pg.textContent('#tr-mine'), /11 \/ 12/);
        // 다시 열어도 남아 있음
        await pg.reload();
        await pg.click('nav.steps button[data-step="wrap"]');
        assert.match(await pg.textContent('#tr-mine'), /부탁 글 만듦/);
        assert.match(await pg.textContent('#tr-mine'), /하네스 설계서 2 \/ 5/);
        // 폰 폭: 가로 스크롤 없음
        await pg.setViewportSize({ width: 375, height: 800 });
        for (const st of ['intro', 'rocket', 'p1', 'p2', 'p3', 'wrap']) {
            await pg.click('nav.steps button[data-step="' + st + '"]');
            for (const tab of st === 'wrap' ? TABS : ['']) {
                if (tab) await pg.click('#tr-take button[data-tab="' + tab + '"]');
                assert.equal(await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, st + tab + ' 375px 가로 스크롤');
            }
        }
        assert.deepEqual(S.errors, []);
    } finally {
        await browser.close();
    }
});

// 2026-12-28 폰에서 접어 두는 칸(details[data-phone-fold], js/lab-ui.js phoneFold):
//  ① 가로로 돌린 큰 폰(폭 900px 이상)은 넓은 화면 배치가 되지만 칸은 폰이라 접혀 있음 → 제목 줄을 눌러 펼 수 있어야 함
//     (넓은 화면에서 제목 줄을 못 누르게 한 CSS 가 폰에도 걸려 접힌 칸을 열 길이 없었음. 시험 도구의 기본 가로 폰은 900px 아래라 화면 크기를 직접 줌)
//  ② 수업 중 마지막 장('가져갈 자료')에서 폰의 '✏️ 내 수업' 탭이 한 화면 반 안 (docs/ui-rules.md '학생 폰 화면은 스크롤을 줄이기' —
//     📝 평가 계획서 · 🚀 시작 안내 단추와 항목 하나를 더한 뒤 1.9화면이 되었음 → '해 본 것' 목록은 폰에서 접어 둠)
test('연수 폰: 접어 둔 칸을 눌러 펴기(세로 · 가로로 돌린 큰 폰) · 수업 중 가져갈 자료 탭은 한 화면 반 안', { skip: !chromium && 'playwright 없음', timeout: 180000 }, async () => {
    const { devices } = require('playwright');
    const app = loadLabStore();
    const browser = await chromium.launch();
    try {
        const FOLD = '.step-panel:not([hidden]) details[data-phone-fold]:visible';
        const folds = pg => pg.locator(FOLD).evaluateAll(l => l.map(d => d.open));
        const N = { intro: 1, rocket: 1, p1: 2, p2: 3, p3: 3, wrap: 1 };   // 단계마다 접는 칸 수 (마무리는 '✏️ 내 수업' 탭의 '해 본 것')
        for (const [name, dev, size] of [['세로 폰', 'iPhone 13', { width: 390, height: 844 }], ['가로로 돌린 큰 폰', 'Galaxy S9+', { width: 915, height: 412 }]]) {
            const S = await newPage(browser, app, Object.assign({}, devices[dev], { viewport: size }));
            const pg = S.page;
            await pg.goto(ORIGIN + '/projects/training.html');
            assert.match(await pg.getAttribute('html', 'class'), /device-phone/, name);
            for (const st of Object.keys(N)) {
                await pg.click('nav.steps button[data-step="' + st + '"]');
                if (st === 'wrap') await pg.click('#tr-take button[data-tab="mine"]');
                assert.deepEqual(await folds(pg), Array(N[st]).fill(false), name + ' ' + st + ': 폰에서는 접혀 있음');
                for (let i = 0; i < N[st]; i++) {
                    await pg.locator(FOLD + ' > summary').nth(i).tap({ timeout: 5000 });
                    assert.equal((await folds(pg))[i], true, name + ' ' + st + ' ' + (i + 1) + '번째 칸이 눌러서 펴짐');
                }
                assert.equal(await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, name + ' ' + st + ' 가로 스크롤');
            }
            // 펼친 '해 본 것' 항목을 누르면 표시됨
            await pg.locator('.tr-checks[data-list="take"] .tr-check').first().tap();
            await pg.click('#tr-take button[data-tab="sum"]');
            assert.match(await pg.textContent('#tr-mine'), /✏️ 내 수업에서 해 본 것 1 \/ 6/, name);
            assert.deepEqual(S.errors, [], name);
            await pg.context().close();
        }
        // 수업 중: 강사가 마지막 장(key tr-tab-mine)을 열면 폰이 마무리의 '✏️ 내 수업' 탭으로 따라옴 — 수업 단추까지 넣어 한 화면 반 안
        const cls = await app.post({ action: 'createClass', ban: 1, nStudents: 8, groupSize: 4, exp: 'training', stage: 1 });
        assert.equal(cls.ok, true, cls.error);
        const P = await newPage(browser, app, Object.assign({}, devices['iPhone 13'], { viewport: { width: 390, height: 844 } }));
        await P.page.goto(ORIGIN + '/projects/training.html?c=' + cls.classCode + '&s=' + cls.space);
        await P.page.waitForSelector('#cs-cpick:not([hidden])');
        await P.page.selectOption('#cs-cjo', '1'); await P.page.selectOption('#cs-cnum', '2'); await P.page.click('#cs-cjoin');
        await P.page.waitForSelector('.cs-chip:visible, #cs-cjoined:visible');
        // 들어온 뒤 수업 띠는 단추 하나 + 팝업 (2026-12-28 선생님 '줄이기'): 연수 화면도 팝업 부품(js/kit/popup.js)을 불러 다른 실험 화면과 같은 모양
        const chip = await P.page.evaluate(() => { const c = document.querySelector('.cs-chip'), b = document.querySelector('.cs-bar');
            return { text: c ? c.textContent : '', h: c ? Math.round(c.getBoundingClientRect().height) : 0, bar: !!(b && b.offsetParent) }; });
        assert.match(chip.text, /1조 2번/, '수업 단추에 내 자리');
        assert.ok(chip.h >= 44, '수업 단추 높이 ' + chip.h + 'px');
        assert.equal(chip.bar, false, '들어온 뒤 띠는 접힘(단추만 보임)');
        await openBand(P.page);
        assert.equal(await P.page.locator('.cs-bar-pop #cs-cchange').isVisible(), true, '단추를 누르면 팝업 안에 조·번호 바꾸기');
        await closeBand(P.page);
        const wrap = require('../js/lesson-content/training.js').lesson.stages.wrap, iTake = wrap.findIndex(s => s.key === 'tr-tab-mine');
        // 2026-12-29 '내 수업 첫걸음': 부탁 글 쓰기(key tr-tab-seed)가 연수 시간의 활동이 됨 → 수업 중 화면으로 확인
        //  ① 수업 단추는 제목 줄 안(폰은 '← 메인 페이지' 줄 오른쪽) — 단추 한 줄만큼 활동이 위로
        const headPhone = await P.page.evaluate(() => { const c = document.querySelector('.lab-head > .cs-chip'), b = document.querySelector('.lab-head > a.back'), h = document.querySelector('.lab-head > h1');
            const r = e => e && e.getBoundingClientRect(); return { in: !!c, sameRow: !!c && r(c).top < r(b).bottom && r(c).bottom > r(b).top, aboveTitle: !!c && r(c).bottom <= r(h).top + 1, over: document.documentElement.scrollWidth - innerWidth }; });
        assert.deepEqual(headPhone, { in: true, sameRow: true, aboveTitle: true, over: 0 }, '폰: 수업 단추는 ← 메인 페이지 줄의 오른쪽');
        const iSeed = wrap.findIndex(s => s.key === 'tr-tab-seed');
        await app.post({ action: 'classStage', space: cls.space, stage: 6 });
        await app.post({ action: 'classLesson', space: cls.space, lesson: { on: true, stage: 'wrap', i: iSeed, key: 'tr-tab-seed', mode: 'phone' }, open: [] });
        const onSeed = pg => pg.waitForFunction(() => document.querySelector('nav.steps button[data-step="wrap"]').getAttribute('aria-selected') === 'true'
            && document.querySelector('#tr-take button[data-tab="seed"]').getAttribute('aria-selected') === 'true', null, { timeout: 40000 });
        await onSeed(P.page);
        //  ② 폰: 조각 상자와 칸이 위아래로 멀어서, 조각을 누르면 팝업에서 칸을 선택함(화면을 오르내리지 않음). 놓인 조각을 누르면 되돌리기도 있음
        await P.page.click('#tr-tray .tr-chip[data-id="c4"]');
        await P.page.waitForSelector('.kit-popup .kit-item');
        assert.deepEqual(await P.page.$$eval('.kit-popup .kit-item', l => l.map(x => x.textContent.trim())), ['🔒 꼭 지킬 것', '🎯 이룰 결과', '✅ 확인 방법']);
        assert.match(await P.page.textContent('.kit-popup .kit-text'), /측정값 10줄을 입력하면 그래프가 그려짐/, '팝업에 누른 조각의 글');
        await P.page.click('.kit-popup .kit-item:has-text("이룰 결과")');
        await P.page.waitForSelector('#tr-zones [data-zone="goal"] .tr-chip[data-id="c4"]');
        await P.page.click('#tr-zones [data-zone="goal"] .tr-chip[data-id="c4"]');
        await P.page.waitForSelector('.kit-popup .kit-item');
        assert.equal(await P.page.locator('.kit-popup .kit-item', { hasText: '조각 상자로 되돌리기' }).count(), 1);
        await P.page.click('.kit-popup .kit-item:has-text("조각 상자로 되돌리기")');
        await P.page.waitForSelector('#tr-tray .tr-chip[data-id="c4"]');
        //  ②-2 (2026-12-29 가상 수업의 폰 참여 교사) 놓는 방법 안내는 '누른 뒤 칸 선택'(끌기 안내는 넓은 화면에만).
        //       복사하지 못하는 브라우저에서 폰에는 'Ctrl+C' 가 아니라 '길게 눌러 복사' (예전 '선택해 둠 (Ctrl+C 로 복사)' 는 폰에서 따라 할 수 없었음)
        assert.deepEqual(await P.page.$$eval('.tab-panel[data-tab="seed"] .tr-how-wide, .tab-panel[data-tab="seed"] .tr-how-narrow', l => l.map(e => [e.className.replace(/note /, ''), !!e.offsetParent])),
            [['tr-how-wide', false], ['tr-how-narrow', true]]);
        await P.page.click('#tr-make');
        await P.page.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true }); document.execCommand = () => false; });
        await P.page.click('#tr-pop-copy');
        assert.equal(await P.page.textContent('#tr-pop-copy'), '전체 선택됨. 길게 눌러 복사하기');
        assert.match(await P.page.evaluate(() => String(getSelection())), /\[할 일\][\s\S]*먼저 질문하기/, '복사하지 못하면 글 전체를 선택해 둠');
        await P.page.click('#tr-pop-close');
        //  ③ 노트북 1366×768: 수업 중에도 부탁 글 쓰기가 한 화면(수업 단추가 제목 줄 오른쪽 끝) · 조각을 눌러도 팝업은 뜨지 않음(끌어 놓기 · 눌러 놓기 그대로)
        const L = await newPage(browser, app, { viewport: { width: 1366, height: 768 } });
        await L.page.goto(ORIGIN + '/projects/training.html?c=' + cls.classCode + '&s=' + cls.space);
        await L.page.waitForSelector('#cs-cpick:not([hidden])');
        await L.page.selectOption('#cs-cjo', '1'); await L.page.selectOption('#cs-cnum', '1'); await L.page.click('#cs-cjoin');
        await L.page.waitForSelector('.cs-chip:visible');
        await onSeed(L.page);
        const headLap = await L.page.evaluate(() => { const c = document.querySelector('.lab-head > .cs-chip'), h = document.querySelector('.lab-head > h1'); const r = e => e && e.getBoundingClientRect();
            return { row: !!c && r(c).top < r(h).bottom && r(c).bottom > r(h).top, right: !!c && r(c).left > r(h).right, h: document.documentElement.scrollHeight, over: document.documentElement.scrollWidth - innerWidth }; });
        assert.deepEqual([headLap.row, headLap.right, headLap.over], [true, true, 0], '노트북: 수업 단추는 제목 줄 오른쪽');
        assert.ok(headLap.h <= 768, '수업 중 노트북의 부탁 글 쓰기 높이 ' + headLap.h + ' (1366×768 한 화면)');
        await L.page.click('#tr-tray .tr-chip[data-id="c4"]');
        assert.deepEqual([await L.page.locator('.kit-popup').count(), await L.page.locator('#tr-tray .tr-chip.picked').count()], [0, 1], '노트북은 팝업 없이 선택만');
        await L.page.click('#tr-zones .tr-zone[data-zone="goal"] h3');
        assert.equal(await L.page.locator('#tr-zones [data-zone="goal"] .tr-chip[data-id="c4"]').count(), 1);
        //  ④ (2026-12-29 가상 수업의 노트북 참여 교사) 조각을 선택한 채 칸 안의 다른 조각을 눌러도 그 칸에 놓임
        //     — 칸이 조각으로 차 있으면 빈 곳을 누르기 어려움. 예전에는 놓으려던 조각 대신 칸 안의 조각이 선택되어 두 번 안 들어갔음
        await L.page.click('#tr-tray .tr-chip[data-id="c6"]');
        await L.page.click('#tr-zones [data-zone="goal"] .tr-chip[data-id="c4"]');
        const goalIds = () => L.page.$$eval('#tr-zones [data-zone="goal"] .tr-chip', l => l.map(c => c.dataset.id));
        assert.deepEqual(await goalIds(), ['c4', 'c6'], '칸 안의 조각을 누르면 그 칸에 놓임 · 칸 안의 순서는 놓은 순서');
        assert.equal(await L.page.locator('.tr-chip.picked').count(), 0, '놓은 뒤에는 선택이 풀림');
        //     같은 조각을 다시 누르면 선택, 한 번 더 누르면 선택이 풀림(예전 그대로)
        await L.page.click('#tr-zones [data-zone="goal"] .tr-chip[data-id="c6"]');
        assert.equal(await L.page.locator('#tr-zones .tr-chip.picked[data-id="c6"]').count(), 1);
        await L.page.click('#tr-zones [data-zone="goal"] .tr-chip[data-id="c6"]');
        assert.equal(await L.page.locator('.tr-chip.picked').count(), 0);
        //     먼저 놓은 조각을 다른 칸으로 옮겼다가 다시 놓으면 맨 뒤로(방금 놓은 자리)
        await L.page.click('#tr-zones [data-zone="goal"] .tr-chip[data-id="c4"]');
        await L.page.click('#tr-zones .tr-zone[data-zone="rule"] h3');
        await L.page.click('#tr-zones [data-zone="rule"] .tr-chip[data-id="c4"]');
        await L.page.click('#tr-zones [data-zone="goal"] .tr-chip[data-id="c6"]');
        assert.deepEqual(await goalIds(), ['c6', 'c4']);
        //  ⑤ 직접 입력 칸: 한 줄일 때는 44px, 글이 길어지면 아래로 늘어나 쓴 문장이 모두 표시됨(예전 한 줄 칸은 '…조별 뷰렛' 에서 잘렸음)
        const ownBox = () => L.page.evaluate(() => { const o = document.getElementById('tr-task-own'); return { h: Math.round(o.getBoundingClientRect().height), cut: o.scrollHeight - o.clientHeight, tag: o.tagName }; });
        await L.page.fill('#tr-task-own', '용수철 진동 실험');
        const own1 = await ownBox();
        assert.ok(own1.h >= 44 && own1.h <= 48, '한 줄일 때 입력 칸 높이 ' + own1.h);
        await L.page.fill('#tr-task-own', '식초 속 아세트산 함량 중화 적정 실험: 조별 뷰렛 눈금을 입력하면 아세트산 함량(%)이 계산되는 웹 페이지 만들기');
        const own2 = await ownBox();
        assert.ok(own2.h >= own1.h + 20 && own2.cut <= 2, '긴 문장이면 칸이 늘어나 모두 보임: ' + JSON.stringify(own2));
        //     고르는 칸과 입력 칸의 윗선이 같음(입력 칸이 늘어나도 이름표 아래에 나란히)
        const tops = await L.page.evaluate(() => ['tr-task', 'tr-task-own'].map(id => Math.round(document.getElementById(id).getBoundingClientRect().top)));
        assert.ok(Math.abs(tops[0] - tops[1]) <= 1, '고르는 칸 · 입력 칸 윗선 ' + tops);
        //  ⑥ 부탁 글 창: 1366×768 에서 글 전체가 창 안의 스크롤 없이 표시됨 · 칸에 놓인 순서대로 나옴 · 클립보드를 쓰지 못해도 복사됨
        await L.page.click('#tr-tray .tr-chip[data-id="c1"]'); await L.page.click('#tr-zones .tr-zone[data-zone="rule"] h3');
        await L.page.click('#tr-tray .tr-chip[data-id="c9"]'); await L.page.click('#tr-zones .tr-zone[data-zone="check"] h3');
        await L.page.click('#tr-tray .tr-chip[data-id="c10"]'); await L.page.click('#tr-zones [data-zone="check"] .tr-chip[data-id="c9"]');
        await L.page.click('#tr-make');
        const pre = await L.page.evaluate(() => { const p = document.querySelector('#tr-pop .tr-pre'), d = document.getElementById('tr-pop').getBoundingClientRect();
            return { text: p.textContent, cut: p.scrollHeight - p.clientHeight, inView: d.top >= 0 && d.bottom <= innerHeight, warn: document.querySelectorAll('#tr-pop .tr-tip.warn').length }; });
        assert.match(pre.text, /\[이룰 결과: 이것이 되면 끝\]\n- 3번 측정한 값의 평균이 계산됨\n- 측정값 10줄을 입력하면 그래프가 그려짐\n/, '부탁 글의 순서 = 칸에 놓인 순서');
        assert.match(pre.text, /\[확인 방법\]\n- 예시 값으로 계산 결과 보여 주기\n- 학생 역할로 해 보고 어려운 부분 알려 주기\n/);
        assert.deepEqual([pre.cut <= 1, pre.inView, pre.warn], [true, true, 0], '부탁 글 전체가 창 안의 스크롤 없이 표시됨: ' + JSON.stringify({ cut: pre.cut, inView: pre.inView }));
        if (SHOTS) await L.page.screenshot({ path: SHOTS + '/13-노트북-수업중-부탁글-창.png' });
        await L.page.context().grantPermissions(['clipboard-read']);
        await L.page.evaluate(() => { window.__clip = navigator.clipboard; Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true }); });
        await L.page.click('#tr-pop-copy');
        assert.equal(await L.page.textContent('#tr-pop-copy'), '✅ 복사함', '클립보드를 쓰지 못하는 브라우저에서도 복사됨');
        const clip = await L.page.evaluate(() => window.__clip.readText().catch(e => 'ERR ' + e.message));
        assert.equal(clip.replace(/\r\n/g, '\n').trim(), pre.text.trim(), '복사된 글 = 창에 보이는 부탁 글');
        //     그 방법도 안 되면 글을 선택해 두고 알림(노트북은 Ctrl+C)
        await L.page.evaluate(() => { document.execCommand = () => false; });
        await L.page.click('#tr-pop-copy');
        assert.equal(await L.page.textContent('#tr-pop-copy'), '전체 선택됨. Ctrl+C 로 복사하기');
        await L.page.click('#tr-pop-close');
        if (SHOTS) await L.page.screenshot({ path: SHOTS + '/12-노트북-수업중-부탁글.png' });
        assert.deepEqual(L.errors, []);
        await L.page.context().close();
        //  ⑦ (2026-12-29 실제 화면 확인) 강사가 다음 장으로 넘기면 내 화면에 떠 있던 창(칸 선택 · 부탁 글)은 닫힘
        //     — 부탁 글 창을 띄워 둔 폰에서 다음 장의 응답 질문이 창 뒤에 가려져 있었음
        const onMine = () => P.page.waitForFunction(() => document.querySelector('nav.steps button[data-step="wrap"]').getAttribute('aria-selected') === 'true'
            && document.querySelector('#tr-take button[data-tab="mine"]').getAttribute('aria-selected') === 'true', null, { timeout: 40000 });
        await P.page.click('#tr-tray .tr-chip[data-id="c5"]');
        await P.page.waitForSelector('.kit-popup .kit-item');
        await app.post({ action: 'classLesson', space: cls.space, lesson: { on: true, stage: 'wrap', i: iTake, key: 'tr-tab-mine', mode: 'phone' }, open: [] });
        await onMine();
        await P.page.waitForFunction(() => !document.querySelector('.kit-popup'), null, { timeout: 5000 });   // 닫히는 움직임이 끝날 때까지
        await app.post({ action: 'classLesson', space: cls.space, lesson: { on: true, stage: 'wrap', i: iSeed, key: 'tr-tab-seed', mode: 'phone' }, open: [] });
        await onSeed(P.page);
        assert.equal(await P.page.locator('#tr-tray .tr-chip[data-id="c5"]').count(), 1, '창이 닫혀도 조각은 그 자리에 있음');
        await P.page.click('#tr-make');
        assert.equal(await P.page.evaluate(() => document.getElementById('tr-pop').open), true);
        await app.post({ action: 'classStage', space: cls.space, stage: 6 });
        await app.post({ action: 'classLesson', space: cls.space, lesson: { on: true, stage: 'wrap', i: iTake, key: 'tr-tab-mine', mode: 'phone' }, open: [] });
        await onMine();
        assert.equal(await P.page.evaluate(() => document.getElementById('tr-pop').open), false, '장이 넘어가면 부탁 글 창이 닫힘');
        await P.page.waitForFunction(() => /이 화면에서 활동하기/.test((document.querySelector('.cs-look-band') || {}).textContent || ''), null, { timeout: 15000 });
        const m = await P.page.evaluate(() => ({ h: document.documentElement.scrollHeight, over: document.documentElement.scrollWidth - innerWidth,
            links: [...document.querySelectorAll('.tab-panel[data-tab="mine"] a.tr-btn')].map(a => Math.round(a.getBoundingClientRect().height)),
            done: !!document.querySelector('.tab-panel[data-tab="mine"] .tr-done').offsetParent }));
        assert.ok(m.h <= 844 * 1.5, '수업 중 폰의 ✏️ 내 수업 탭 길이 ' + m.h + 'px = ' + (m.h / 844).toFixed(2) + '화면 (한 화면 반 = 1266px 안)');
        // 짧은 폰(아이폰 SE · 주소 줄이 큰 브라우저, 390×664)에서도 (2026-12-28 연수 가상 수업: 1.63화면이었음)
        await resize(P.page, 390, 664);
        const short = await P.page.evaluate(() => document.documentElement.scrollHeight);
        assert.ok(short <= 664 * 1.5, '짧은 폰의 ✏️ 내 수업 탭 길이 ' + short + 'px = ' + (short / 664).toFixed(2) + '화면 (한 화면 반 = 996px 안)');
        assert.equal(m.over, 0, '가로 스크롤');
        assert.equal(m.links.length, 7); assert.ok(Math.min(...m.links) >= 44, '단추 44px 이상: ' + m.links);
        assert.equal(m.done, true, '✅ 활동 완료 단추는 접지 않고 보임');
        if (SHOTS) await P.page.screenshot({ path: SHOTS + '/11-폰-수업중-가져갈자료.png', fullPage: true });
        //  ⑧ 폰의 🌳 규칙 카드: 카드를 누르면 칸 선택 창(칸 넷), 비교한 뒤에는 카드를 누르면 '이유' 창 하나만
        //     (2026-12-29: 폰에서 칸 선택 창을 넣은 뒤, 비교한 카드를 누르면 이유 창과 칸 선택 창이 함께 열렸음)
        await P.page.click('#tr-take button[data-tab="tree"]');
        const ans = { r1: 'rule', r2: 'rule', r3: 'rule', r4: 'drop', r5: 'goal', r6: 'goal', r7: 'check', r8: 'check', r9: 'drop', r10: 'drop', r11: 'check', r12: 'goal' };
        for (const [id, z] of Object.entries(ans)) {
            await P.page.click('#tr-cards .tr-chip[data-id="' + id + '"]');
            await P.page.waitForSelector('.kit-popup .kit-item');
            if (id === 'r1') assert.equal(await P.page.locator('.kit-popup .kit-item').count(), 4, '규칙 카드는 칸이 넷');
            await P.page.locator('.kit-popup .kit-item').nth(['rule', 'goal', 'check', 'drop'].indexOf(z)).click();
            await P.page.waitForSelector('#tr-bins .tr-zone[data-zone="' + z + '"] .tr-chip[data-id="' + id + '"]');
            await P.page.waitForFunction(() => !document.querySelector('.kit-popup'), null, { timeout: 5000 });
        }
        await P.page.click('#tr-compare');
        assert.match(await P.page.textContent('#tr-tree-msg'), /12 \/ 12/);
        await P.page.click('#tr-bins .tr-chip[data-id="r4"]');
        await P.page.waitForFunction(() => document.getElementById('tr-pop').open);
        assert.match(await P.page.textContent('#tr-pop-h'), /같은 자리/);
        await P.page.waitForTimeout(400);
        assert.equal(await P.page.locator('.kit-popup').count(), 0, '비교한 카드를 누르면 이유 창만 열림(칸 선택 창이 함께 열리지 않음)');
        await P.page.click('#tr-pop-close');
        assert.equal(await P.page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, '🌳 탭 가로 스크롤');
        assert.deepEqual(P.errors, []);
    } finally {
        await browser.close();
    }
});
