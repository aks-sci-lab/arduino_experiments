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
    assert.equal(SC.countDialogs("if (!confirm('지울까요?')) return;\nalert('끝'); var x = window.prompt('이름');", false), 3);
    assert.equal(SC.countDialogs("// alert('주석')\n/* confirm('주석') */\nobj.confirm('내 것'); showAlert('x'); var s = 'alert(1)';", false), 0);
    assert.equal(SC.countDialogs('<!-- <button onclick="alert(1)"> -->\n<button onclick="alert(2)">', true), 1);
    const p = SC.pageDialogs('projects/planck-led.html');
    assert.equal(p.total, Object.values(p.by).reduce((a, b) => a + b, 0));
    assert.ok(SC.siteDialogs().total >= p.by['js/planck-led.js']);
});

test('옵션: 기기·실험 고르기, 잘못 쓰면 알려 줌', () => {
    assert.deepEqual(SC.parseArgs(['--device', 'phone,tablet', '--only', 'malus|planck']).devices, ['phone', 'tablet']);
    assert.equal(SC.parseArgs(['--scale', '2']).scale, 2);
    assert.equal(SC.parseArgs(['--write']).write, true);
    assert.throws(() => SC.parseArgs(['--device', 'watch']), /모르는 기기/);
    assert.throws(() => SC.parseArgs(['--scale', '9']), /1~3/);
    assert.throws(() => SC.parseArgs(['--write', '--only', 'malus']), /모든 실험/);
    assert.throws(() => SC.parseArgs(['--shots']), /값이 없어요/);
    assert.throws(() => SC.parseArgs(['--nope']), /모르는 옵션/);
});

test('기록 문서(docs/screen-contract.md)에 모든 실험과 기기가 있음 — 실험을 더했으면 --write 로 다시 씀', () => {
    const md = fs.readFileSync(path.join(REPO, 'docs/screen-contract.md'), 'utf8');
    Object.values(SC.DEVICES).forEach(d => assert.ok(md.includes('## ' + d.label), d.label));
    SC.reportExps().forEach(e => assert.equal(md.split('\n').filter(l => l.startsWith('| ' + e.exp + ' ')).length, Object.keys(SC.DEVICES).length, e.exp + ' 줄이 기기마다 하나'));
    assert.match(md, /사이트 전체 기본 알림 창: \*\*\d+곳\*\*/);
});
