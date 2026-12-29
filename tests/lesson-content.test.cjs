// 🎬 발표 보기 설명 화면 내용 파일 검사: js/lesson-content/*.js 를 모두 읽어 kind·필수 칸·단계 키 확인 (js/lesson-slides.js LessonSlides.check)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { LessonContent, LessonSlides } = require('../js/lesson-slides.js');
const CC = require('../js/class-cloud.js');
const DIR = path.join(__dirname, '..', 'js', 'lesson-content');

test('설명 화면 내용 파일: 모양·단계 키', () => {
    const files = fs.readdirSync(DIR).filter(f => f.endsWith('.js'));
    assert.ok(files.includes('rocket.js'));
    for (const f of files) {
        const exp = f.replace(/\.js$/, '');
        const box = { LessonContent }; box.window = box; box.self = box;   // 내용 파일은 window.LessonContent 로 넣기도 함
        vm.runInNewContext(fs.readFileSync(path.join(DIR, f), 'utf8'), box, { filename: f });
        const def = LessonContent.get(exp);
        assert.ok(def, f + ': LessonContent.add(\'' + exp + '\', …) 로 넣어야 함 (파일 이름 = 실험 키)');
        assert.deepEqual(LessonSlides.check(exp, def), [], f);
        // 단계 키는 그 실험이 여는 단계(7단계 패널 키·가설연역 키 포함)
        const info = CC.EXPS[exp];
        assert.ok(info, f + ': ClassCloud EXPS 에 있는 실험');
        const ok = new Set([...(CC.gateSteps(exp) || []), ...(CC.gateSteps(exp, 'hd') || []), ...Object.keys(info.steps)]);
        for (const k of Object.keys(def.stages)) assert.ok(ok.has(k), f + ': 모르는 단계 키 ' + k);
    }
});

test('로켓 설명 장: 폰 답(data-lesson-answer)과 key 짝, 초3 쉬운 말이 폰과 같은 말', () => {
    const box = { LessonContent }; box.window = box;
    vm.runInNewContext(fs.readFileSync(path.join(DIR, 'rocket.js'), 'utf8'), box);
    const def = LessonContent.get('rocket'), M = require('../js/film-rocket-math.js');
    // 장 key + opens(두 장을 합친 장이 풀이와 함께 여는 다른 퀴즈 key, 2026-11-27 분량 조절)
    const keys = new Set([].concat(...Object.values(def.stages)).flatMap(s => [s.key].concat(s.opens || [])).filter(Boolean));
    const page = fs.readFileSync(path.join(__dirname, '..', 'js', 'film-rocket.js'), 'utf8');
    for (const k of Object.keys(M.KEY_WORDS)) assert.ok(keys.has(k), '폰 📘 정의 ' + k + ' 의 풀이 장이 있어야 함');
    for (const c of M.CONCEPTS) assert.ok(keys.has(c.key));
    assert.match(page, /data-lesson-answer/);
    const src = fs.readFileSync(path.join(DIR, 'rocket.js'), 'utf8');
    for (const [w, m] of Object.entries(M.EASY)) assert.ok(src.includes(m), '쉬운 말 ‘' + w + '’ = ' + m + ' 이(가) 설명 장에도 같은 말로');
    assert.deepEqual(LessonSlides.check('x', { title: 't', stages: { a: [{ kind: 'why', title: 't', body: 'b', key: 'k1' }], b: [{ kind: 'why', title: 't', body: 'b', key: 'k1' }] } }).length, 1, '한 실험 안 key 겹침');
    assert.equal(LessonSlides.check('x', { title: 't', stages: { a: [{ kind: 'why', title: 't', body: 'b', key: 'Bad Key' }] } }).length, 1, 'key 모양');
});

test('LessonSlides: 먼저 불린 내용 파일 대기열(_wait)', () => {
    const box = {}; box.window = box;
    vm.runInNewContext(fs.readFileSync(path.join(DIR, 'rocket.js'), 'utf8'), box);
    assert.ok(box.LessonContent._wait.rocket, '부품 없이 불리면 대기열에');
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'lesson-slides.js'), 'utf8'), Object.assign(box, { self: box }));
    assert.ok(box.LessonContent.get('rocket'), '부품이 대기열을 가져감');
});

test('LessonSlides: 가설연역은 같은 패널 키 장을 이어 붙임, 물음 뒤 풀이, 검사', () => {
    const def = { title: 'x', stages: { materials: [{ kind: 'how', title: 'a', body: '1' }], procedure: [{ kind: 'how', title: 'b', body: '2' }], purpose: [{ kind: 'why', title: 'c', body: '3' }] } };
    assert.deepEqual(LessonSlides.slidesFor(def, 'design', 'hd').map(s => s.title), ['a', 'b']);
    assert.deepEqual(LessonSlides.slidesFor(def, 'problem', 'hd').map(s => s.title), ['c']);
    assert.deepEqual(LessonSlides.slidesFor(def, 'materials').map(s => s.title), ['a']);
    assert.deepEqual(LessonSlides.slidesFor(def, 'data'), []);
    const s = { kind: 'ask', title: 'Q', ask: '왜?', reveal: '<p>풀이</p>', note: '말할 것' };
    assert.doesNotMatch(LessonSlides.render(s, false), /<p>풀이/, '열기 전에는 풀이를 넣지 않음');
    assert.match(LessonSlides.render(s, true), /class="ls-reveal"><p>풀이/);
    assert.match(LessonSlides.render(s, false), /details class="ct-teach ls-note"/);
    // 선생님용 말: 문장이 끝난 뒤의 ① ~ ⑨ 는 줄을 바꿔 순서가 보이게, 문장 가운데의 ① 은 그대로 (2026-12-28 연수 가상 수업)
    const n = LessonSlides.render({ kind: 'how', title: 'N', note: '▶ 를 누르면 열림. ① 10분 — 값을 ① · ② 로 맞춤(응답). ② 9분 — ‘이제 ① 조건 재기’ 를 띄움. “무엇을 견줄까?” ③ 받은 답을 봄.' }, false);
    assert.match(n, /열림\.<br>① 10분 — 값을 ① · ② 로 맞춤\(응답\)\.<br>② 9분 — ‘이제 ① 조건 재기’ 를 띄움\. “무엇을 견줄까\?”<br>③ 받은 답을 봄\./);
    assert.ok(LessonSlides.check('x', { title: 't', stages: { a: [{ kind: 'nope', title: '' }] } }).length >= 2);
    assert.ok(LessonSlides.check('x', { title: 't', stages: { a: [{ kind: 'why', title: 't', body: '<img onerror=alert(1)>' }] } }).length === 1);
    assert.ok(LessonSlides.check('x', { title: 't', stages: { a: [{ kind: 'vars', title: 't', vars: { change: 'a' } }] } }).length === 1);
});

// 2026-12-22 교사 연수(듣는 사람이 학생이 아님): 그 장만의 머리말 · 안내 글(words), 나란한 묶음(flowArrow: false)
test('LessonSlides: 장마다 바꾸는 글(words) · 화살표 없는 그림 카드 줄(flowArrow) — 기본 글은 그대로, 글만 받음', () => {
    const base = { kind: 'ask', title: 'Q', ask: '왜?', reveal: '<p>풀이</p>', note: '말할 것', key: 'my-x', mode: 'phone', resp: { type: 'pick', choices: ['a', 'b'] } };
    const plain = LessonSlides.render(base, false);
    assert.match(plain, /📱 노트북·태블릿·폰에서 답하기/); assert.match(plain, /🔧 선생님용/);
    const s = Object.assign({}, base, { words: { kind: '응답 물음', wait: '→ 의견을 나눈 뒤 넘김', resp: '📱 노트북 · 폰에서 응답함', note: '🔧 강사용' } });
    const out = LessonSlides.render(s, false);
    for (const t of ['응답 물음', '📱 노트북 · 폰에서 응답함', '🔧 강사용']) assert.ok(out.includes(t), t);
    assert.doesNotMatch(out, /답하기|선생님용/);
    assert.match(LessonSlides.render({ kind: 'ask', title: 'Q', ask: '왜?', reveal: '<p>풀이</p>', words: { wait: '→ 의견을 나눈 뒤 넘김' } }, false), /의견을 나눈 뒤 넘김/);
    // 글만 받음: 태그는 글자로 보임
    assert.doesNotMatch(LessonSlides.render(Object.assign({}, base, { words: { note: 'a&b' } }), false), /a&b[^;]/);
    const ok = { title: 't', stages: { a: [Object.assign({}, s)] } };
    assert.deepEqual(LessonSlides.check('x', ok), []);
    for (const w of [{ kind: '<b>굵게</b>' }, { other: '모르는 이름' }, { note: 'x'.repeat(61) }, 'words', ['a']]) assert.equal(LessonSlides.check('x', { title: 't', stages: { a: [Object.assign({}, base, { words: w })] } }).length, 1, JSON.stringify(w));
    // flowArrow: false → 칸 사이 ➜ 없음, 묶음 표시(ls-flow-set)
    const flow = [{ n: '1', img: '<svg viewBox="0 0 10 10"></svg>', t: '하나' }, { n: '2', img: '<svg viewBox="0 0 10 10"></svg>', t: '둘' }];
    assert.match(LessonSlides.render({ kind: 'how', title: 'f', flow }, false), /class="ls-arr"/);
    const set = LessonSlides.render({ kind: 'how', title: 'f', flow, flowArrow: false }, false);
    assert.doesNotMatch(set, /class="ls-arr"/); assert.match(set, /ls-flow-set/);
    assert.deepEqual(LessonSlides.check('x', { title: 't', stages: { a: [{ kind: 'how', title: 'f', flow, flowArrow: false }] } }), []);
    assert.equal(LessonSlides.check('x', { title: 't', stages: { a: [{ kind: 'how', title: 'f', flow, flowArrow: 'no' }] } }).length, 1);
});

// 2026-12-22: 강사가 📖 수업 자료 편집에서 연수에 새 장을 더해도 머리말 · 안내 글이 연수 말투로 (수업 전체의 words)
test('LessonSlides: 수업 전체의 words — 선생님이 더한 새 장도 같은 글, 저장된 자료의 words 는 쓰지 않음, 없는 수업은 그대로', () => {
    const W = { kinds: { how: '활동 안내', ask: '함께 생각할 물음' }, kindResp: '응답 물음', wait: '→ 의견을 나눈 뒤 넘김', resp: '📱 응답함', note: '🔧 강사용' };
    const def = { title: 't', words: W, stages: { a: [{ kind: 'how', title: '기본 장', body: '<p>b</p>', words: { kind: '활동 안내', note: '🔧 강사용' } }] } };
    assert.deepEqual(LessonSlides.check('x', def), []);
    const edit = { v: 1, exp: 'x', stages: { a: [
        { ref: 'i:0', of: '기본 장', set: { body: '<p>고친 글</p>' } },
        { add: 'my-new00001', kind: 'how', title: '새 활동', body: '<p>본문</p>', words: { kind: '남이 넣은 글' } },
        { add: 'my-new00002', kind: 'ask', title: '새 물음', ask: '무엇일까?', reveal: '<p>답</p>', resp: { type: 'pick', choices: ['가', '나'] } },
        { add: 'my-new00003', kind: 'concept', title: '머리말이 없는 종류', body: '<p>본문</p>' }] } };
    const out = LessonSlides.applyEdit(def, edit), list = out.stages.a;
    assert.equal(list.length, 4);
    assert.equal(out.words, W, '고친 자료에도 수업 전체 words 가 남음');
    assert.equal(list[0].words.kind, '활동 안내', '기본 장은 고쳐도 제 words 그대로');
    assert.deepEqual(list[1].words, { kind: '활동 안내', wait: W.wait, resp: W.resp, note: W.note }, '저장된 자료의 words 는 버리고 내용 파일 것으로');
    assert.equal(list[2].words.kind, '응답 물음');
    assert.equal(list[3].words.kind, undefined, '그 종류의 머리말이 없으면 기본 머리말');
    const h1 = LessonSlides.render(list[1], false, {}), h2 = LessonSlides.render(list[2], false, {}), h3 = LessonSlides.render(list[3], false, {});
    assert.match(h1, /class="ls-kicker">활동 안내/); assert.doesNotMatch(h1, /이렇게 하기|남이 넣은 글/);
    assert.match(h2, /class="ls-kicker">응답 물음/); assert.match(h2, /의견을 나눈 뒤 넘김/); assert.match(h2, /📱 응답함/); assert.doesNotMatch(h2, /답하기|나옴/);
    assert.match(h3, /class="ls-kicker">💡 개념 풀이/);
    // words 가 없는 수업은 새 장도 기본 글 그대로
    const plainOut = LessonSlides.applyEdit({ title: 't', stages: { a: [{ kind: 'how', title: '기본 장', body: 'b' }] } }, { v: 1, exp: 'x', stages: { a: [{ add: 'my-new00001', kind: 'how', title: '새 활동', body: '<p>본문</p>', words: { kind: '남이 넣은 글' } }] } });
    assert.equal(plainOut.words, undefined);
    assert.equal(plainOut.stages.a[0].words, undefined);
    assert.match(LessonSlides.render(plainOut.stages.a[0], false, {}), /class="ls-kicker">🛠 이렇게 하기/);
    // 모양 검사: 모르는 이름 · 모르는 장 종류 · 태그 · 61자
    for (const w of [{ other: 'x' }, { kinds: { nope: 'x' } }, { kinds: { how: '<b>x</b>' } }, { wait: 'x'.repeat(61) }, 'words', ['a']]) {
        assert.equal(LessonSlides.check('x', { title: 't', words: w, stages: { a: [{ kind: 'how', title: 'f', body: 'b' }] } }).length, 1, JSON.stringify(w));
    }
});
