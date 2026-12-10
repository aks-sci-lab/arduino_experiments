#!/usr/bin/env node
// 시험 돌리기 — PR 자동 시험(.github/workflows/pr-tests.yml)과 사람·AI 대화가 같은 방법으로 돌린다.
//
//   node tools/run-tests.cjs calc    계산 시험 (브라우저 없이 도는 것)
//   node tools/run-tests.cjs ui      화면 시험 (Playwright). 브라우저를 한꺼번에 많이 띄우지 않게 동시에 도는 수를 줄임
//   node tools/run-tests.cjs heavy   카메라를 쓰는 화면 시험(심박수·얼굴 심박·자유낙하 촬영 등). 시간에 민감해 하나씩 줄 세워 돌림
//   node tools/run-tests.cjs rules   Firestore 규칙 시험. 에뮬레이터 안에서 돌린다:
//                                    firebase emulators:exec --only firestore "node tools/run-tests.cjs rules"
//   node tools/run-tests.cjs all     위 넷을 차례로
//
//   --jobs N      동시에 돌릴 시험 파일 수 (기본: calc 는 CPU 수, ui 는 CPU 의 절반, heavy·rules 는 1)
//   --shard i/n   시험 파일을 n 묶음으로 나눈 것 가운데 i 번째만 (PR 자동 시험이 화면 시험을 나눠 돌릴 때)
//   --strict      건너뛴 시험이 하나라도 있으면 실패. PR 자동 시험은 늘 이렇게 돌린다
//                 (Playwright·에뮬레이터가 안 깔려 시험이 조용히 건너뛰어지는 것을 막음)
//   --only 글자   파일 이름에 그 글자(정규식)가 들어간 시험만 (실패한 것만 다시 돌릴 때: --only 'lesson|present')
//   --list        돌릴 파일 이름만 보여 줌
//
// 시험 파일은 저마다 따로 돌리고(node --test 파일), 파일마다 결과와 걸린 시간을 한 줄씩 보여 준다.
// 실패한 파일만 출력 전체를 보여 준다. 실패한 시험을 다시 돌려 통과시키지 않는다(가끔 실패하는 시험을 숨기지 않게).
'use strict';
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const { spawn } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const TESTS = path.join(ROOT, 'tests');
const KINDS = ['calc', 'ui', 'heavy', 'rules'];
const NAMES = { calc: '계산 시험', ui: '화면 시험', heavy: '카메라 화면 시험(하나씩)', rules: '규칙 시험(에뮬레이터)' };
// 카메라를 쓰는 화면 시험(가짜 카메라가 실제 시간에 맞춰 그림을 보냄): 다른 시험과 함께 돌면 프레임 시각이 밀려
// 숫자가 달라질 수 있어 하나씩 돌린다. 이름이 아니라 내용으로 가려서, 새 카메라 시험도 저절로 이 묶음에 들어간다.
//  (2026-12-10: 둘씩 돌린 GitHub 실행에서 자유낙하 촬영 시험 freefall-pair-ui 의 g 가 달라져 실패)
const CAMERA = /getUserMedia|captureStream|use-fake-device-for-media-stream/;
const FILE_TIMEOUT_MS = 10 * 60 * 1000;   // 시험 파일 하나가 이보다 오래 걸리면 멈추고 실패로 침

// tests/ 의 시험 파일을 네 묶음으로 나눈다. 모든 *.test.cjs 는 꼭 한 묶음에 들어간다.
function classify(dir) {
    dir = dir || TESTS;
    const groups = { calc: [], ui: [], heavy: [], rules: [] };
    const src = {};
    fs.readdirSync(dir).filter(f => f.endsWith('.cjs')).sort().forEach(f => { src[f] = fs.readFileSync(path.join(dir, f), 'utf8'); });
    // 그 파일이나 그 파일이 불러 쓰는 도우미 파일(./…-helpers.cjs)에 찾는 글자가 있는지
    const has = (f, what, seen) => {
        if (seen[f] || src[f] == null) return false;
        seen[f] = true;
        if (what.test(src[f])) return true;
        const re = /require\(\s*['"]\.\/([^'"]+)['"]\s*\)/g;
        let m;
        while ((m = re.exec(src[f]))) { if (has(m[1].endsWith('.cjs') ? m[1] : m[1] + '.cjs', what, seen)) return true; }
        return false;
    };
    const BROWSER = /require\(\s*['"]playwright['"]\s*\)/;   // 브라우저를 띄우면 화면 시험
    Object.keys(src).filter(f => f.endsWith('.test.cjs')).forEach(f => {
        if (/process\.env\.FIRESTORE_EMULATOR_HOST/.test(src[f])) groups.rules.push(f);
        else if (!has(f, BROWSER, {})) groups.calc.push(f);
        else if (has(f, CAMERA, {})) groups.heavy.push(f);
        else groups.ui.push(f);
    });
    return groups;
}

// '2/3' → 세 묶음 가운데 두 번째. 이름순으로 번갈아 나눠서 비슷한 시험이 한 묶음에 몰리지 않게 한다.
function shard(files, spec) {
    if (!spec) return files.slice();
    const m = /^(\d+)\/(\d+)$/.exec(spec);
    const i = m ? Number(m[1]) : 0, n = m ? Number(m[2]) : 0;
    if (!(i >= 1 && i <= n)) throw new Error('--shard 는 2/3 처럼 적어요 (받은 값: ' + spec + ')');
    return files.filter((_, k) => k % n === i - 1);
}

// node --test 의 TAP 출력 끝에 있는 요약 줄(# tests 3 …)과 건너뛴 시험 이름을 읽는다
function parseSummary(out) {
    const num = k => { const m = new RegExp('^# ' + k + ' (\\d+)', 'm').exec(out); return m ? Number(m[1]) : 0; };
    const skippedNames = [];
    const re = /^\s*ok \d+ - (.*?) # SKIP\b/gm;
    let m;
    while ((m = re.exec(out))) skippedNames.push(m[1]);
    return { tests: num('tests'), pass: num('pass'), fail: num('fail'), cancelled: num('cancelled'), skipped: num('skipped'), skippedNames };
}

// 파일 하나의 결과를 통과(ok)·실패(fail)·건너뜀(skip)으로 가른다
function verdict(r, strict) {
    if (r.timedOut) return 'fail';
    if (r.code !== 0 || r.fail > 0 || r.cancelled > 0) return 'fail';
    if (r.tests === 0) return 'fail';                       // 시험이 하나도 없는 시험 파일은 잘못 만든 것
    if (r.skipped > 0) return strict ? 'fail' : 'skip';
    return 'ok';
}

const running = new Set();   // 지금 돌고 있는 시험 (도구를 멈출 때 함께 멈추려고)
function stop(p) {
    try { process.platform !== 'win32' ? process.kill(-p.pid, 'SIGKILL') : p.kill('SIGKILL'); } catch (e) { /* 이미 끝남 */ }
}

function runFile(file, timeoutMs) {
    return new Promise(resolve => {
        const t0 = Date.now();
        let out = '', timedOut = false, done = false;
        // detached: 시간 초과 때 시험이 띄운 것까지 한꺼번에 멈추려고 따로 묶음(process group)으로 띄운다
        const p = spawn(process.execPath, ['--test', '--test-reporter=tap', path.join('tests', file)], { cwd: ROOT, env: process.env, detached: process.platform !== 'win32' });
        running.add(p);
        p.stdout.on('data', d => { out += d; });
        p.stderr.on('data', d => { out += d; });
        const timer = setTimeout(() => { timedOut = true; stop(p); }, timeoutMs || FILE_TIMEOUT_MS);
        const finish = code => {
            if (done) return;
            done = true;
            clearTimeout(timer);
            running.delete(p);
            resolve(Object.assign({ file, code, out, timedOut, sec: (Date.now() - t0) / 1000 }, parseSummary(out)));
        };
        p.on('error', e => { out += '\n시험을 띄우지 못함: ' + e.message; finish(-1); });
        p.on('close', finish);
    });
}

async function pool(files, jobs, onDone) {
    const res = [];
    let k = 0;
    const worker = async () => {
        while (k < files.length) {
            const r = await runFile(files[k++]);
            res.push(r);
            onDone(r);
        }
    };
    await Promise.all(Array.from({ length: Math.max(1, Math.min(jobs, files.length)) }, worker));
    return res;
}

function defaultJobs(kind) {
    const cpus = os.availableParallelism ? os.availableParallelism() : os.cpus().length;
    if (kind === 'calc') return cpus;
    if (kind === 'ui') return Math.max(1, Math.floor(cpus / 2));
    return 1;
}

function parseArgs(argv) {
    const opt = { kind: '', jobs: 0, shard: '', only: '', strict: false, list: false };
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a === '--strict') opt.strict = true;
        else if (a === '--list') opt.list = true;
        else if (a === '--jobs') { opt.jobs = Number(argv[++i]); if (!(Number.isInteger(opt.jobs) && opt.jobs >= 1)) throw new Error('--jobs 는 1 이상의 정수로 적어요'); }
        else if (a === '--shard') opt.shard = String(argv[++i]);
        else if (a === '--only') { opt.only = String(argv[++i] || ''); new RegExp(opt.only); }
        else if (!opt.kind) opt.kind = a;
        else throw new Error('모르는 값: ' + a);
    }
    if (opt.kind !== 'all' && !KINDS.includes(opt.kind)) throw new Error('무엇을 돌릴지 적어요: ' + KINDS.join(' | ') + ' | all');
    return opt;
}

async function main(argv) {
    const opt = parseArgs(argv);
    const groups = classify();
    const kinds = opt.kind === 'all' ? KINDS : [opt.kind];
    const all = [];
    for (const kind of kinds) {
        const only = opt.only ? new RegExp(opt.only) : null;
        const files = shard(groups[kind], opt.shard).filter(f => !only || only.test(f));
        if (only && !files.length) continue;
        if (opt.list) { files.forEach(f => console.log(kind + '\t' + f)); continue; }
        const jobs = opt.jobs || defaultJobs(kind);
        console.log('\n== ' + NAMES[kind] + ': 파일 ' + files.length + '개, 동시에 ' + jobs + '개 ==');
        const res = await pool(files, jobs, r => {
            const v = verdict(r, opt.strict);
            const mark = v === 'ok' ? '✔' : v === 'skip' ? '△' : '✖';
            const more = (r.fail ? ' 실패 ' + r.fail : '') + (r.skipped ? ' 건너뜀 ' + r.skipped : '') + (r.timedOut ? ' 시간 초과' : '');
            console.log(mark + ' ' + r.sec.toFixed(1).padStart(6) + 's  ' + r.file + '  (시험 ' + r.tests + ', 통과 ' + r.pass + more + ')');
        });
        res.forEach(r => { r.kind = kind; all.push(r); });
    }
    if (opt.list) return 0;
    // 돌린 시험이 하나도 없으면 통과가 아니라 실패 (--only 를 잘못 적었거나 묶음이 비었을 때 조용히 지나가지 않게)
    if (!all.length) { console.log('돌릴 시험 파일이 없어요' + (opt.only ? ' (--only ' + opt.only + ')' : '')); return 1; }

    const failed = all.filter(r => verdict(r, opt.strict) === 'fail');
    const skipped = all.filter(r => r.skipped > 0);
    const sum = k => all.reduce((a, r) => a + r[k], 0);
    const onGitHub = !!process.env.GITHUB_ACTIONS;
    failed.forEach(r => {
        console.log(onGitHub ? '::group::✖ ' + r.file : '\n──── ✖ ' + r.file + ' ────');
        console.log(r.out.trimEnd());
        if (onGitHub) console.log('::endgroup::');
    });
    console.log('\n== 결과 ==');
    console.log('시험 파일 ' + all.length + '개 · 시험 ' + sum('tests') + '개 · 통과 ' + sum('pass') + ' · 실패 ' + sum('fail') + ' · 건너뜀 ' + sum('skipped'));
    all.slice().sort((a, b) => b.sec - a.sec).slice(0, 5).forEach(r => console.log('  오래 걸린 파일: ' + r.sec.toFixed(1) + 's  ' + r.file));
    if (skipped.length) {
        console.log('건너뛴 시험' + (opt.strict ? ' (--strict 라서 실패로 침)' : '') + ':');
        skipped.forEach(r => r.skippedNames.forEach(n => console.log('  △ ' + r.file + ' — ' + n)));
        console.log('  화면 시험은 Playwright 가, 규칙 시험은 에뮬레이터(FIRESTORE_EMULATOR_HOST)와 @firebase/rules-unit-testing·firebase 가 있어야 돌아요.');
    }
    if (failed.length) {
        console.log('실패한 시험 파일 ' + failed.length + '개:');
        failed.forEach(r => console.log('  ✖ ' + r.file));
    } else console.log('모두 통과');
    if (process.env.GITHUB_STEP_SUMMARY) {
        const lines = ['### ' + kinds.map(k => NAMES[k]).join(' · ') + (opt.shard ? ' (' + opt.shard + ')' : ''), '',
            '시험 파일 ' + all.length + '개 · 시험 ' + sum('tests') + '개 · 통과 ' + sum('pass') + ' · 실패 ' + sum('fail') + ' · 건너뜀 ' + sum('skipped'), ''];
        failed.forEach(r => lines.push('- ✖ `' + r.file + '`'));
        try { fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n'); } catch (e) { /* 요약을 못 써도 결과는 그대로 */ }
    }
    return failed.length ? 1 : 0;
}

module.exports = { classify, shard, parseSummary, verdict, parseArgs, defaultJobs, CAMERA, KINDS };

if (require.main === module) {
    // Ctrl+C 나 GitHub 의 '멈춤'을 받으면 돌던 시험도 함께 멈춘다 (따로 묶어 띄웠기 때문에 저절로 멈추지 않음)
    ['SIGINT', 'SIGTERM'].forEach(sig => process.on(sig, () => { running.forEach(stop); process.exit(130); }));
    main(process.argv.slice(2)).then(code => { process.exitCode = code; }, e => { console.error(String(e && e.message || e)); process.exitCode = 2; });
}
