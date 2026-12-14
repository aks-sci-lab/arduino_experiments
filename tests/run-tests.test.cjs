// 시험 돌리기 도구(tools/run-tests.cjs)와 PR 자동 시험 설정(.github/workflows/pr-tests.yml) 점검
//  - 모든 시험 파일이 네 묶음(계산·화면·카메라 화면·규칙) 가운데 꼭 한 곳에 들어가는지
//  - 나눠 돌리기(--shard)가 시험을 빠뜨리거나 두 번 돌리지 않는지
//  - 건너뛴 시험을 --strict 에서 실패로 치는지 (도구가 안 깔려 조용히 건너뛰는 것 막기)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { spawnSync } = require('node:child_process');
const RT = require('../tools/run-tests.cjs');

const ROOT = path.join(__dirname, '..');
// 이 파일이 화면 시험·규칙 시험으로 잘못 묶이지 않게, 찾는 글자는 이어 붙여 만든다
const PW = "require('play" + "wright')";
const EMU = 'process.env.FIRESTORE_' + 'EMULATOR_HOST';
const CAM = 'navigator.mediaDevices.getUser' + 'Media', CAM2 = 'canvas.capture' + 'Stream(60)';

test('시험 파일은 모두 꼭 한 묶음에 들어간다', () => {
    const g = RT.classify();
    const all = fs.readdirSync(__dirname).filter(f => f.endsWith('.test.cjs')).sort();
    const got = [].concat(g.calc, g.ui, g.heavy, g.rules).sort();
    assert.deepEqual(got, all, '빠지거나 두 번 들어간 시험 파일이 없어야');
    assert.deepEqual(Object.keys(g).sort(), RT.KINDS.slice().sort());
    const src = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
    // 규칙 시험 = 에뮬레이터 주소를 보는 파일 모두
    assert.deepEqual(g.rules, all.filter(f => src(f).includes(EMU)));
    assert.ok(g.rules.includes('firestore-rules.test.cjs') && g.rules.includes('report-ai-rules.test.cjs'));
    // 브라우저를 직접 부르는 파일은 계산 시험에 없어야 (있으면 Playwright 없는 곳에서 조용히 건너뜀)
    g.calc.forEach(f => assert.ok(!src(f).includes(PW), f + ' 는 브라우저를 쓰는데 계산 시험으로 묶임'));
    assert.ok(g.calc.includes('run-tests.test.cjs'), '이 시험은 계산 시험');
    assert.ok(g.calc.includes('heart-rate-math.test.cjs'), '이름이 heart-rate 여도 브라우저를 안 쓰면 계산 시험');
    // 카메라를 쓰는 화면 시험은 하나씩 도는 묶음에 (이름과 상관없이 내용으로)
    ['heart-rate-ui.test.cjs', 'face-hr-ui.test.cjs', 'freefall-pair-ui.test.cjs', 'free-fall-camera-ui.test.cjs'].forEach(f => assert.ok(g.heavy.includes(f), f));
    g.ui.forEach(f => assert.ok(!RT.CAMERA.test(src(f)), f + ' 는 카메라를 쓰는데 함께 도는 화면 시험으로 묶임'));
    assert.ok(g.ui.length > 50 && g.calc.length > 20 && g.heavy.length >= 5);
});

test('묶는 규칙: 도우미 파일을 거쳐 브라우저를 쓰는 시험도 화면 시험', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'run-tests-'));
    try {
        const w = (f, s) => fs.writeFileSync(path.join(dir, f), s);
        w('a-math.test.cjs', "const test = require('node:test');");
        w('b-ui.test.cjs', 'let c; try { c = ' + PW + '; } catch (e) {}');
        w('c-ui.test.cjs', "const H = require('./ui-helpers.cjs');");
        w('d-ui.test.cjs', "const H = require('./ui-helpers');");
        w('ui-helpers.cjs', 'module.exports = ' + PW + ';');
        w('cam-ui.test.cjs', 'const p = ' + PW + '; // ' + CAM);
        w('cam-far-ui.test.cjs', "const H = require('./cam-helpers.cjs');");
        w('cam-helpers.cjs', 'const p = ' + PW + '; const s = ' + CAM2 + ';');
        w('heart-rate-math.test.cjs', '// 계산만 (' + CAM + ' 이야기는 하지만 브라우저를 안 띄움)');
        w('rules-x.test.cjs', 'const HOST = ' + EMU + '; const p = ' + PW + ';');
        w('fake-store.cjs', '// 시험이 아닌 도우미');
        w('loop-a.test.cjs', "require('./loop-b.cjs');");
        w('loop-b.cjs', "require('./loop-a.test.cjs');");
        assert.deepEqual(RT.classify(dir), {
            calc: ['a-math.test.cjs', 'heart-rate-math.test.cjs', 'loop-a.test.cjs'],
            ui: ['b-ui.test.cjs', 'c-ui.test.cjs', 'd-ui.test.cjs'],
            heavy: ['cam-far-ui.test.cjs', 'cam-ui.test.cjs'],
            rules: ['rules-x.test.cjs']
        });
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('나눠 돌리기: 빠뜨리지도 두 번 돌리지도 않는다', () => {
    const files = Array.from({ length: 11 }, (_, i) => 'f' + String(i).padStart(2, '0'));
    for (const n of [1, 2, 3, 4, 11, 20]) {
        const parts = Array.from({ length: n }, (_, i) => RT.shard(files, (i + 1) + '/' + n));
        assert.deepEqual([].concat(...parts).sort(), files, n + ' 묶음');
        if (n <= files.length) parts.forEach(p => assert.ok(p.length >= Math.floor(files.length / n)));
    }
    assert.deepEqual(RT.shard(files, ''), files);
    assert.deepEqual(RT.shard(files, '2/3'), ['f01', 'f04', 'f07', 'f10']);
    ['0/3', '4/3', '3', 'a/b', '1/0'].forEach(s => assert.throws(() => RT.shard(files, s), /--shard/));
});

test('결과 읽기: 요약 줄과 건너뛴 시험 이름', () => {
    const out = ['TAP version 13', '# Subtest: 가', 'ok 1 - 가', '  ---', '  duration_ms: 1', '  ...',
        '# Subtest: 나 (375px)', 'ok 2 - 나 (375px) # SKIP playwright 없음', 'not ok 3 - 다', '1..3',
        '# tests 3', '# suites 0', '# pass 1', '# fail 1', '# cancelled 0', '# skipped 1', '# todo 0', '# duration_ms 12.5'].join('\n');
    assert.deepEqual(RT.parseSummary(out), { tests: 3, pass: 1, fail: 1, cancelled: 0, skipped: 1, skippedNames: ['나 (375px)'] });
    assert.deepEqual(RT.parseSummary('엉뚱한 출력'), { tests: 0, pass: 0, fail: 0, cancelled: 0, skipped: 0, skippedNames: [] });
});

test('판정: 건너뛴 시험은 --strict 에서 실패, 시험이 0개인 파일도 실패', () => {
    const ok = { code: 0, tests: 3, pass: 3, fail: 0, cancelled: 0, skipped: 0 };
    assert.equal(RT.verdict(ok, true), 'ok');
    assert.equal(RT.verdict(Object.assign({}, ok, { pass: 2, skipped: 1 }), false), 'skip');
    assert.equal(RT.verdict(Object.assign({}, ok, { pass: 2, skipped: 1 }), true), 'fail');
    assert.equal(RT.verdict(Object.assign({}, ok, { code: 1, pass: 2, fail: 1 }), false), 'fail');
    assert.equal(RT.verdict(Object.assign({}, ok, { code: 1 }), false), 'fail', '끝난 코드가 0 이 아니면 실패');
    assert.equal(RT.verdict(Object.assign({}, ok, { cancelled: 1 }), false), 'fail');
    assert.equal(RT.verdict(Object.assign({}, ok, { timedOut: true }), false), 'fail');
    assert.equal(RT.verdict({ code: 0, tests: 0, pass: 0, fail: 0, cancelled: 0, skipped: 0 }, false), 'fail');
});

test('명령 줄: 값 읽기와 --list', () => {
    assert.deepEqual(RT.parseArgs(['ui', '--strict', '--shard', '2/3', '--jobs', '2']), { kind: 'ui', jobs: 2, shard: '2/3', only: '', strict: true, list: false });
    assert.equal(RT.parseArgs(['all', '--only', 'lesson|present']).only, 'lesson|present');
    assert.throws(() => RT.parseArgs(['all', '--only', '(']));
    assert.throws(() => RT.parseArgs([]), /무엇을 돌릴지/);
    assert.throws(() => RT.parseArgs(['everything']), /무엇을 돌릴지/);
    assert.throws(() => RT.parseArgs(['calc', '--jobs', '0']), /--jobs/);
    assert.ok(RT.defaultJobs('calc') >= 1 && RT.defaultJobs('ui') >= 1);
    assert.equal(RT.defaultJobs('heavy'), 1);
    assert.equal(RT.defaultJobs('rules'), 1);
    const run = args => spawnSync(process.execPath, [path.join(ROOT, 'tools/run-tests.cjs')].concat(args), { cwd: ROOT, encoding: 'utf8' });
    const list = run(['all', '--list']);
    assert.equal(list.status, 0);
    const rows = list.stdout.trim().split('\n').map(l => l.split('\t'));
    assert.equal(rows.length, fs.readdirSync(__dirname).filter(f => f.endsWith('.test.cjs')).length);
    assert.ok(rows.some(r => r[0] === 'calc' && r[1] === 'run-tests.test.cjs'));
    const some = run(['all', '--list', '--only', '^run-tests']);
    assert.equal(some.stdout.trim(), 'calc\trun-tests.test.cjs');
    const none = run(['calc', '--only', 'no-such-test-file']);
    assert.equal(none.status, 1, '돌린 시험이 없으면 실패');
    assert.match(none.stdout, /돌릴 시험 파일이 없어요/);
    const bad = run(['nothing']);
    assert.equal(bad.status, 2);
    assert.match(bad.stderr, /무엇을 돌릴지/);
});

test('PR 자동 시험 설정: 네 묶음을 모두 --strict 로 돌리고, 나눈 묶음 수가 맞다', () => {
    const yml = fs.readFileSync(path.join(ROOT, '.github/workflows/pr-tests.yml'), 'utf8');
    assert.match(yml, /^on:\n(?:.*\n)*?  pull_request:/m, 'PR 마다 돈다');
    assert.match(yml, /^permissions:\n  contents: read$/m, '읽기 권한만');
    assert.ok(!/secrets\./.test(yml), '비밀값을 쓰지 않는다 (남이 올린 PR 에서도 안전하게)');
    RT.KINDS.forEach(k => assert.match(yml, new RegExp('run-tests\\.cjs ' + k + ' --strict'), k + ' 묶음을 --strict 로'));
    assert.match(yml, /python3 -I -m unittest discover -s tests -p 'test_\*\.py'/, '파이썬 시험');
    // 나눠 도는 일(화면·카메라 화면): 그 일의 matrix 번호와 --shard 의 분모가 같아야 빠지는 시험이 없다
    const jobs = yml.split(/\n  (?=[a-z]+:\n    name:)/).slice(1);
    const split = jobs.filter(j => /matrix\.shard/.test(j));
    assert.deepEqual(split.map(j => /^[a-z]+/.exec(j)[0]).sort(), ['heavy', 'ui'], '나눠 도는 일');
    split.forEach(j => {
        const m = /shard: \[([\d, ]+)\]/.exec(j), d = /--shard \$\{\{ matrix\.shard \}\}\/(\d+)/.exec(j);
        assert.ok(m && d, 'matrix.shard 와 --shard 가 있어야');
        assert.deepEqual(m[1].split(',').map(s => Number(s.trim())), Array.from({ length: Number(d[1]) }, (_, i) => i + 1), j.slice(0, 20));
        assert.match(j, new RegExp('name: [^\\n]*\\(\\$\\{\\{ matrix\\.shard \\}\\}/' + d[1] + '\\)'), '일 이름의 분모도 같게');
    });
    assert.match(jobs.filter(j => /^heavy:/.test(j))[0], /run-tests\.cjs heavy --strict[^\n]*--jobs 1/, '카메라 화면 시험은 하나씩');
    // 브라우저 설치: 다른 회사 apt 저장소가 잠깐 막혀도(403) 시험이 돌게 — 그 목록을 치우고 세 번까지 해 본다 (2026-12-15 PR 290)
    const installs = jobs.filter(j => /playwright" install/.test(j));
    assert.equal(installs.length, 2, '브라우저를 까는 일은 화면 · 카메라 화면 둘');
    installs.forEach(j => {
        assert.match(j, /for i in 1 2 3; do\n\s+"\$RUNNER_TEMP[^\n]*playwright" install --with-deps chromium && break\n/, '설치를 세 번까지');
        assert.match(j, /grep -rl "packages\.microsoft\.com" \/etc\/apt\/sources\.list\.d[^\n]*\|\| true\n/, '다른 회사 apt 저장소 목록 치우기');
    });
    // 마지막 '시험 통과' 가 앞의 일을 모두 기다린다
    const needs = /needs: \[([a-z, ]+)\]/.exec(yml);
    assert.ok(needs, "'시험 통과' 의 needs");
    assert.deepEqual(needs[1].split(',').map(s => s.trim()).sort(), ['calc', 'heavy', 'rules', 'ui']);
});
