// 화면 계약 도구(tools/screen-contract.cjs)의 계산 부분 — 브라우저 없이 (리빌딩 0단계 ②, 2026-12-10)
// 실험 목록·기기·기준, 한 단계 판정, '다음' 자리 수, 실험 × 기기 요약, 기본 알림 창 세기, 옵션, 기록 문서(docs/screen-contract.md)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const SC = require('../tools/screen-contract.cjs');
const REPO = path.join(__dirname, '..');

// 계약을 모두 지키는 단계 한 줄 (필요한 칸만 바꿔 씀)
const row = (o) => Object.assign({ exp: 'x', device: 'laptop', step: 'purpose', no: 1, panelShown: true, hOver: 0, headH: 56, pageH: 900, screens: 1.17, small: 0, minBtn: 44, banned: [], next: { right: 16, fromBottom: 16 } }, o);
const seven = (o) => SC.STEPS.map((s, i) => row(Object.assign({ step: s, no: i + 1, next: i < 6 ? { right: 16, fromBottom: 16 } : null }, typeof o === 'function' ? o(s, i) : o)));
const res = (rows, dialogs) => ({ exps: [{ exp: 'x', name: '실험 X', page: 'projects/x.html' }], devices: ['laptop'], rows, dialogs: { x: { total: dialogs || 0, by: {} } }, site: { total: 0, files: 0 }, errors: [] });

test('보고서 실험 목록은 7단계 실험 모두, 기기는 네 종류', () => {
    const exps = SC.reportExps().map(e => e.exp);
    ['planck', 'pendulum', 'idealgas', 'malus', 'eminduction', 'freefall', 'qdot', 'thermal', 'vrocket'].forEach(e => assert.ok(exps.includes(e), e));
    exps.forEach(e => assert.ok(fs.existsSync(path.join(REPO, SC.reportExps().find(x => x.exp === e).page.split('?')[0])), e + ' 페이지 파일'));
    assert.deepEqual(Object.keys(SC.DEVICES), ['phone', 'tablet', 'laptop', 'board']);
    assert.deepEqual(SC.STEPS, ['purpose', 'theory', 'materials', 'procedure', 'data', 'result', 'conclusion']);
    assert.equal(SC.RULES.btnMin, 44); assert.equal(SC.RULES.screensMax, 1.5); assert.equal(SC.RULES.hOver, 0);
    SC.MIGRATED.forEach(e => assert.ok(exps.includes(e), '새 틀로 옮긴 실험 이름이 실험 목록에 있어야: ' + e));
    assert.ok(SC.bannedWords().some(x => x.word === '흔들림'), '쓰지 않는 말 표를 읽음');
});

test('한 단계 판정: 어긴 항목 이름을 돌려줌', () => {
    assert.deepEqual(SC.judgeRow(row({})), []);
    assert.deepEqual(SC.judgeRow(row({ hOver: 12 })), ['가로 스크롤']);
    assert.deepEqual(SC.judgeRow(row({ headH: 130 })), ['머리 한 줄']);
    assert.deepEqual(SC.judgeRow(row({ screens: 1.51 })), ['한 화면 반']);
    assert.deepEqual(SC.judgeRow(row({ screens: 1.5 })), [], '딱 한 화면 반은 지킴');
    assert.deepEqual(SC.judgeRow(row({ small: 2, minBtn: 23 })), ['단추 44px']);
    assert.deepEqual(SC.judgeRow(row({ banned: ['흔들림×1'] })), ['쓰지 않는 말']);
    assert.deepEqual(SC.judgeRow(row({ panelShown: false })), ['단계가 안 열림']);
});

test("'다음' 자리 수: 1~6단계가 같은 자리면 1, 없는 단계도 셈", () => {
    assert.deepEqual(SC.nextSpots(seven({})), { n: 1, missing: 0 });
    assert.deepEqual(SC.nextSpots(seven((s, i) => (i === 2 ? { next: { right: 16, fromBottom: 150 } } : {}))), { n: 2, missing: 0 });
    assert.deepEqual(SC.nextSpots(seven((s, i) => (i === 4 ? { next: null } : {}))), { n: 2, missing: 1 });
});

test('요약: 모두 지키면 통과, 새 틀로 옮긴 실험만 어김으로 침', () => {
    let s = SC.summarize(res(seven({})));
    assert.equal(s.length, 1); assert.equal(s[0].pass, true); assert.deepEqual(s[0].bad, []);
    assert.deepEqual(SC.violations(s), [], '옮기지 않은 실험은 어겨도 시험 실패가 아님');

    s = SC.summarize(res(seven((st, i) => (i === 6 ? { screens: 2.2, pageH: 1688 } : {})), 11));
    assert.equal(s[0].pass, false);
    assert.deepEqual(s[0].bad, ['한 화면 반', '기본 알림 창']);
    assert.equal(s[0].long, 1); assert.deepEqual(s[0].longest, { no: 7, screens: 2.2, px: 1688 });
    assert.deepEqual(SC.violations(s), []);
    s[0].migrated = true;
    assert.deepEqual(SC.violations(s), ['x · 노트북: 한 화면 반, 기본 알림 창']);
    assert.match(SC.table(s, 'laptop'), /\| x \(새 틀\) \| 없음 \| 56px \| 1 \/ 7 \| 7단계 2\.2화면 \(1688px\) \| 없음 \| 1가지 \| 11곳 \| 0곳 \| 5 \/ 7 \|/);
});

test('요약: 그 기기에서 안내만 하는 페이지는 해당 없음, 일부 단계만 안 열리면 실패', () => {
    let s = SC.summarize(res(seven({ panelShown: false, next: null, headH: 0 })));
    assert.equal(s[0].na, true); assert.equal(s[0].pass, false);
    assert.deepEqual(SC.notOpened(s), []); s[0].migrated = true; assert.deepEqual(SC.violations(s), []);
    assert.match(SC.table(s, 'laptop'), /해당 없음/);

    s = SC.summarize(res(seven((st, i) => (i >= 4 ? { panelShown: false } : {}))));
    assert.equal(s[0].na, false);
    assert.deepEqual(SC.notOpened(s), ['x · 노트북: 단계 3개가 안 열림']);
});

test('기본 알림 창 세기: 부르는 곳만 (주석 · 다른 이름 · 글 속 낱말은 빼고)', () => {
    assert.equal(SC.countDialogs("if (!confirm('지울까?')) return;\nalert('끝'); var x = window.prompt('이름');", false), 3);
    assert.equal(SC.countDialogs("// alert('주석')\n/* confirm('주석') */\nobj.confirm('내 것'); showAlert('x'); var s = 'alert(1)';", false), 0);
    assert.equal(SC.countDialogs('<!-- <button onclick="alert(1)"> -->\n<button onclick="alert(2)">', true), 1);
    const p = SC.pageDialogs('projects/planck-led.html');
    assert.equal(p.total, Object.values(p.by).reduce((a, b) => a + b, 0));
    assert.equal(p.by['js/planck-led.js'] || 0, 0, '플랑크는 물음 팝업(js/kit/popup.js)만 씀');
    assert.ok(SC.siteDialogs().total >= p.total);
});

test('옵션: 기기·실험 고르기, 잘못 쓰면 알려 줌', () => {
    assert.deepEqual(SC.parseArgs(['--device', 'phone,tablet', '--only', 'malus|planck']).devices, ['phone', 'tablet']);
    assert.equal(SC.parseArgs(['--scale', '2']).scale, 2);
    assert.equal(SC.parseArgs(['--write']).write, true);
    assert.throws(() => SC.parseArgs(['--device', 'watch']), /모르는 기기/);
    assert.throws(() => SC.parseArgs(['--scale', '9']), /1~3/);
    assert.throws(() => SC.parseArgs(['--write', '--only', 'malus']), /모든 실험/);
    assert.throws(() => SC.parseArgs(['--shots']), /값이 없음/);
    assert.throws(() => SC.parseArgs(['--nope']), /모르는 옵션/);
});

test('옵션: 그 밖의 화면(--more)은 사진 찍을 때만, 견주기(--compare)는 폴더 둘 + --out 만', () => {
    assert.equal(SC.parseArgs(['--shots', '/tmp/a', '--more']).more, true);
    assert.throws(() => SC.parseArgs(['--more']), /--shots 와 함께/);
    assert.throws(() => SC.parseArgs(['--write', '--shots', '/tmp/a', '--more']), /--more 없이/);
    const o = SC.parseArgs(['--compare', '/tmp/a', '/tmp/b', '--out', '/tmp/c']);
    assert.deepEqual(o.compare, ['/tmp/a', '/tmp/b']); assert.equal(o.out, '/tmp/c');
    assert.throws(() => SC.parseArgs(['--compare', '/tmp/a']), /값이 없음/);
    assert.throws(() => SC.parseArgs(['--compare', '/tmp/a', '/tmp/b', '--shots', '/tmp/c']), /--out 하고만/);
    assert.throws(() => SC.parseArgs(['--out', '/tmp/c']), /--compare 와 함께/);
});

test('그 밖의 화면 목록: 메인 · 교사 화면 예시 수업 · 수업 실험의 나머지 페이지 · 그 밖의 페이지 (보고서 실험 · 넘김 페이지는 뺌)', () => {
    const more = SC.moreScreens(), names = more.map(m => m.name), files = more.map(m => m.page.split(/[?#]/)[0]);
    assert.equal(new Set(names).size, names.length, '이름이 겹치지 않음 (사진 파일 이름)');
    names.forEach(n => assert.match(n, /^[a-z0-9-]+$/, n));
    files.forEach(f => assert.ok(fs.existsSync(path.join(REPO, f)), f + ' 파일'));
    ['index', 'teacher-list', 'teacher-qr-planck', 'teacher-run-planck', 'teacher-present-planck', 'teacher-present-rocket', 'exp-rocket', 'exp-training', 'exp-env', 'exp-light', 'kit-demo', 'lesson-editor', 'assess'].forEach(n => assert.ok(names.includes(n), n));
    const report = SC.reportExps().map(e => e.page.split('?')[0]);
    report.forEach(f => assert.ok(!files.includes(f), '보고서 실험은 단계별 사진에 이미 있음: ' + f));
    // projects/ 의 모든 페이지가 단계별 사진이나 그 밖의 화면 가운데 한 곳에는 들어감 (다른 페이지로 넘기기만 하는 페이지만 빠짐)
    fs.readdirSync(path.join(REPO, 'projects')).filter(f => /\.html$/.test(f)).forEach(f => {
        const file = 'projects/' + f, skip = SC.isRedirectPage(fs.readFileSync(path.join(REPO, file), 'utf8'));
        assert.equal(report.includes(file) || files.includes(file), !skip, file);
    });
    assert.deepEqual(fs.readdirSync(path.join(REPO, 'projects')).filter(f => /\.html$/.test(f) && SC.isRedirectPage(fs.readFileSync(path.join(REPO, 'projects', f), 'utf8'))).sort(), ['figure-maker.html', 'light-lab.html', 'uv-lab.html'], '넘김 페이지는 이 셋뿐');
    assert.equal(SC.isRedirectPage('<meta http-equiv="refresh" content="0; url=a.html">'), true);
    assert.equal(SC.isRedirectPage('<script>setTimeout(() => location.replace(go.href), 2500);</script>'), true);
    assert.equal(SC.isRedirectPage('<script>if (old) location.replace(x);</script>' + 'x'.repeat(3000)), false, '넘기기도 하는 보통 페이지는 찍음');
    // 교사 화면 예시 수업 주소는 저장소(js/lab-store.js)가 만드는 예시 수업 공간 이름과 같아야 열림
    const store = fs.readFileSync(path.join(REPO, 'js/lab-store.js'), 'utf8');
    assert.match(store, /function demoPad\(s\) \{ return \('cdemo' \+ s \+ '0{24}'\)\.slice\(0, 24\); \}/);
    assert.match(more.find(m => m.name === 'teacher-run-planck').page, /\?demo=1#class=cdemoplanck0{13}&view=run$/);
    assert.equal(SC.pageUrl('projects/class-teacher.html?demo=1#class=x&view=run', 'laptop'), 'https://lab.test/projects/class-teacher.html?demo=1&device=laptop#class=x&view=run', '?device= 는 # 앞에');
    assert.equal(SC.pageUrl('index.html', 'phone'), 'https://lab.test/index.html?device=phone');
});

test('늘 같은 사진: 무작위 값은 씨앗 하나에서 같은 차례로 나옴', () => {
    const keep = Math.random, run = () => { SC.fixedRandom(SC.FIXED.seed); return [Math.random(), Math.random(), Math.random()]; };
    try {
        const a = run(), b = run();
        assert.deepEqual(a, b);
        a.forEach(v => assert.ok(v >= 0 && v < 1));
        assert.equal(new Set(a).size, 3, '값은 서로 다름');
        SC.fixedRandom(SC.FIXED.seed + 1); assert.notEqual(Math.random(), a[0], '씨앗이 다르면 다른 값');
    } finally { Math.random = keep; }
    assert.ok(!Number.isNaN(Date.parse(SC.FIXED.time)));
});

test('사진 견주기 판정: 같음 · 그리기 잡음(색 차이 · 점 수가 모두 작을 때만) · 다름', () => {
    assert.equal(SC.classify({ n: 0, max: 0 }), 'same');
    assert.equal(SC.classify({ n: 44, max: 1 }), 'noise');
    assert.equal(SC.classify({ n: 300, max: 3 }), 'noise', '옅게 넓게');
    assert.equal(SC.classify({ n: 301, max: 1 }), 'diff', '점이 많으면 다름 (넓은 곳의 색이 조금 바뀜)');
    assert.equal(SC.classify({ n: 15, max: 18 }), 'noise', '몇 점만 (짙은 테두리의 둥근 모서리)');
    assert.equal(SC.classify({ n: 30, max: 32 }), 'noise');
    assert.equal(SC.classify({ n: 31, max: 18 }), 'diff', '색 차이가 3 을 넘으면 30점까지만');
    assert.equal(SC.classify({ n: 5, max: 33 }), 'diff', '색 차이가 크면 점이 적어도 다름 (글자 · 선이 바뀜)');
    assert.equal(SC.classify({ n: 305, max: 202 }), 'diff', '숫자 하나가 1px 옮겨 그려진 것도 다름');
    assert.equal(SC.classify({ size: [390, 800, 390, 900] }), 'diff', '화면 길이가 달라짐');
    assert.deepEqual(SC.NOISE, { faint: { max: 3, n: 300 }, few: { max: 32, n: 30 } }, '잡음 기준을 넓히지 않음 (넓히려면 까닭을 docs/history 에)');
    const res = { a: '/a', b: '/b', total: 3, same: 1, noise: [{ file: 'p/x.png', n: 7, max: 1, box: [1, 2, 3, 4] }], diff: [{ file: 'p/y.png', n: 0, max: 0, box: null, size: [10, 20, 10, 30] }], onlyA: ['p/z.png'], onlyB: [], ok: false };
    const t = SC.compareText(res);
    assert.match(t, /함께 있는 사진 3장: 같음 1장 · 그리기 잡음 1장 · 다름 1장/);
    assert.match(t, /그리기 잡음 \(같다고 봄 — 색 차이 3 이하 · 300점 이하, 또는 색 차이 32 이하 · 30점 이하\)/);
    assert.match(t, /p\/y\.png — 사진 크기가 다름 \(10×20 → 10×30\)/);
    assert.match(t, /p\/x\.png — 7점, 색 차이 최대 1, 자리 \(1,2\)~\(3,4\)/);
    assert.match(t, /앞에만 있는 사진 1장/); assert.match(t, /달라진 화면이 있음/);
    assert.match(SC.compareText(Object.assign({}, res, { diff: [], onlyA: [], ok: true })), /화면이 달라지지 않음/);
});

test('기록 문서(docs/screen-contract.md)에 모든 실험과 기기가 있음 — 실험을 더했으면 --write 로 다시 씀', () => {
    const md = fs.readFileSync(path.join(REPO, 'docs/screen-contract.md'), 'utf8');
    Object.values(SC.DEVICES).forEach(d => assert.ok(md.includes('## ' + d.label), d.label));
    SC.reportExps().forEach(e => assert.equal(md.split('\n').filter(l => l.startsWith('| ' + e.exp + ' ')).length, Object.keys(SC.DEVICES).length, e.exp + ' 줄이 기기마다 하나'));
    assert.match(md, /사이트 전체 기본 알림 창: \*\*\d+곳\*\*/);
});
