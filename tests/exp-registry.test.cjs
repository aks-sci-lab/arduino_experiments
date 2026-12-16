// 실험 등록은 한 곳 — js/class-cloud.js 의 EXPS (리빌딩 2단계 ①, 2026-12-15)
// 왜: 새 실험마다 실험 목록 세 곳(class-cloud EXPS · lab-store GENERIC_EXPS/CLASS_EXPS · edit-chat EXP_OF)을 함께 고쳐야 했고, 대화 여러 개가 같은 줄에서 충돌했다.
//     이제 저장소 · 예시 수업 · 편집 채팅이 EXPS 에서 저절로 만든다. 이 시험은 ① 결과가 전과 같은지 ② 새 실험이 한 줄로 되는지 ③ 목록을 다시 따로 적지 않는지 본다.
// 새 실험을 더할 때 이 파일은 고치지 않는다 (아래 목록은 '2026-12-15 에 있던 실험이 그대로인지'만 본다).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname, '..');
const CC = require('../js/class-cloud.js');
const LS = require('../js/lab-store.js');
const { loadLabStore } = require('./fake-lab-store.cjs');

// 2026-12-15 까지 js/lab-store.js 에 손으로 적혀 있던 목록
const OLD_GENERIC = ['idealgas', 'accel', 'env', 'light', 'uv', 'phoneaccel', 'malus', 'eminduction', 'freefall', 'nano', 'heartrate', 'qdot', 'rocket', 'thermal', 'vrocket'];
const OLD_CLASS_ONLY = ['planck', 'pendulum', 'training'];
// 2026-12-15 까지 js/edit-chat.js 에 손으로 적혀 있던 '페이지 → 실험', '같은 실험의 다른 페이지'
const OLD_PAGE_EXP = {
    'planck-led': 'planck', 'pendulum-report': 'pendulum', 'pendulum-measure': 'pendulum', 'ideal-gas': 'idealgas', 'malus-law': 'malus',
    'em-induction': 'eminduction', 'free-fall': 'freefall', 'quantum-dot': 'qdot', 'thermal-equilibrium': 'thermal', 'vitamin-rocket': 'vrocket',
    'film-rocket': 'rocket', 'training': 'training', 'heart-rate': 'heartrate', 'data-lab': 'heartrate'
};
const OLD_SIBLINGS = { 'pendulum-report': ['pendulum-measure'], 'pendulum-measure': ['pendulum-report'], 'heart-rate': ['data-lab'], 'data-lab': ['heart-rate'] };

function pages() {
    return ['index.html'].concat(fs.readdirSync(path.join(ROOT, 'projects')).filter(f => /\.html$/.test(f)).map(f => 'projects/' + f));
}

test('저장소의 실험 목록은 전과 같다 (공용 저장 15개 · 수업만 3개)', () => {
    OLD_GENERIC.forEach(k => { assert.equal(LS.isGenericExp(k), true, k); assert.equal(LS.isClassExp(k), true, k); });
    OLD_CLASS_ONLY.forEach(k => { assert.equal(LS.isGenericExp(k), false, k); assert.equal(LS.isClassExp(k), true, k); });
    // 예전 이름으로 읽어도 같은 목록
    OLD_GENERIC.forEach(k => assert.equal(LS.GENERIC_EXPS[k], 1, k));
    OLD_CLASS_ONLY.forEach(k => assert.equal(k in LS.GENERIC_EXPS, false, k));
    // 선생님이 만든 실험은 둘 다, 모르는 이름 · 이름이 아닌 값은 둘 다 아님
    assert.equal(LS.isClassExp('custom:abc_1'), true); assert.equal(LS.isGenericExp('custom:abc_1'), true);
    ['nope', '', 'custom:', 'custom:bad id', 'constructor', 'toString', '__proto__', undefined, null, 3, {}].forEach(v => {
        assert.equal(LS.isClassExp(v), false, String(v)); assert.equal(LS.isGenericExp(v), false, String(v));
    });
});

test('규칙: 등록된 실험은 모두 수업을 만들 수 있고, own · noData 가 아니면 공용 저장', () => {
    Object.keys(CC.EXPS).forEach(k => {
        const e = CC.EXPS[k];
        assert.equal(LS.isClassExp(k), true, k);
        assert.equal(LS.isGenericExp(k), !e.own && !e.noData, k);
        assert.match(k, /^[a-z]{1,20}$/, k + ' — 실험 이름은 영문 소문자 20자 안 (firestore.rules 가 같은 모양만 받음)');
        assert.ok(e.name && e.icon && /^projects\/[a-z0-9-]+\.html(\?[a-z]+=[a-z]+)?$/.test(e.page), k + ' — name · icon · page');
        assert.ok(fs.existsSync(path.join(ROOT, e.page.replace(/\?.*$/, ''))), k + ' — 페이지 파일이 있음');
        (e.also || []).forEach(p => assert.ok(/^projects\/[a-z0-9-]+\.html$/.test(p) && fs.existsSync(path.join(ROOT, p)), k + ' — also ' + p));
    });
    // 저장 형식이 따로 있는 실험은 플랑크 · 진자뿐 (새 실험은 공용 저장 형식을 쓴다)
    assert.deepEqual(Object.keys(CC.EXPS).filter(k => CC.EXPS[k].own), ['planck', 'pendulum']);
});

test('페이지 → 실험, 같은 실험의 다른 페이지는 전과 같다 (편집 채팅의 🧪 이 실험 전체)', () => {
    const names = pages().map(p => p.replace(/^projects\//, '').replace(/\.html$/, ''));
    names.forEach(p => {
        assert.equal(CC.pageExp(p), OLD_PAGE_EXP[p] || '', p);
        assert.deepEqual(CC.pageSiblings(p), OLD_SIBLINGS[p] || [], p);
    });
    Object.keys(OLD_PAGE_EXP).forEach(p => assert.ok(names.includes(p), p + ' 페이지가 있음'));
    // 주소 모양이 달라도 같은 답, 빈 값은 ''
    assert.equal(CC.pageExp('projects/planck-led.html?c=2-4821#x'), 'planck');
    assert.equal(CC.pageExp('/projects/Pendulum-Measure.html'), 'pendulum');
    assert.equal(CC.pageExp(''), ''); assert.equal(CC.pageExp(null), ''); assert.equal(CC.pageExp('constructor'), '');
    // 한 화면 센서 실험은 페이지가 하나고 단계를 열지 않아 '' (한 페이지를 세 실험이 함께 쓰는 환경 센서도)
    ['environment-lab', 'accelerometer-lab', 'arduino-nano-lab', 'phone-accelerometer', 'custom-lab'].forEach(p => assert.equal(CC.pageExp(p), '', p));
    assert.deepEqual(CC.expPages('pendulum'), ['pendulum-report', 'pendulum-measure']);
    assert.deepEqual(CC.expPages('nope'), []);
});

test('새 실험은 EXPS 한 줄이면 된다: 수업 만들기 · 측정값 저장 · 예시 수업 · 페이지 찾기', async () => {
    const key = 'zznewlab';
    assert.equal(LS.isClassExp(key), false);
    CC.EXPS[key] = { name: '시험용 새 실험', icon: '🧪', page: 'projects/zz-new-lab.html', steps: CC.STEPS7, ready: true, flows: true };
    try {
        assert.equal(LS.isClassExp(key), true); assert.equal(LS.isGenericExp(key), true); assert.equal(LS.GENERIC_EXPS[key], 1);
        assert.equal(CC.pageExp('zz-new-lab'), key);
        assert.ok(LS.demo.classes(CC).some(d => d.exp === key), '예시 수업이 생김');
        const app = loadLabStore();
        const c = await app.post({ action: 'createClass', ban: 2, nStudents: 8, groupSize: 4, exp: key });
        assert.equal(c.ok, true, JSON.stringify(c));
        const r = await app.post({ action: 'save', exp: key, id: 'nabcd12-run1', group: '2-3-5376', device: 'nabcd12', title: '1회', n: 3,
            summary: { '값': 1 }, data: JSON.stringify({ t: [0, 1], v: [1, 2] }), sentAt: new Date().toISOString() });
        assert.equal(r.ok, true, JSON.stringify(r));
    } finally { delete CC.EXPS[key]; }
    assert.equal(LS.isClassExp(key), false, '지우면 다시 모르는 실험');
    const app2 = loadLabStore();
    const bad = await app2.post({ action: 'createClass', ban: 2, nStudents: 8, groupSize: 4, exp: key });
    assert.equal(bad.ok, false); assert.match(String(bad.error), /수업 연결을 쓸 수 없습니다/);
});

test('실험 이름 여러 개를 따로 적은 곳이 없다 (목록은 EXPS 에서 읽는다)', () => {
    const keys = Object.keys(CC.EXPS);
    const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
    const files = walk(path.join(ROOT, 'js')).filter(f => /\.js$/.test(f)).concat(pages().map(p => path.join(ROOT, p)));
    const found = [];
    files.forEach(f => {
        const rel = path.relative(ROOT, f).replace(/\\/g, '/');
        fs.readFileSync(f, 'utf8').split('\n').forEach((ln, i) => {
            // 한 줄에 실험 이름이 키('planck:') 나 글자('planck')로 셋 넘게 나오면 목록을 따로 적은 것
            const hit = keys.filter(k => new RegExp('(^|[^A-Za-z0-9_.-])[\'"]?' + k + '[\'"]?\\s*[:,\\]}]').test(ln));
            if (hit.length >= 3) found.push(rel + ':' + (i + 1) + ' (' + hit.join(', ') + ')');
        });
    });
    assert.deepEqual(found, [], '실험 목록을 따로 적지 말고 js/class-cloud.js 의 EXPS(ClassCloud.EXPS · LabStore.isGenericExp · ClassCloud.pageExp)에서 읽으세요');
    const store = fs.readFileSync(path.join(ROOT, 'js/lab-store.js'), 'utf8'), chat = fs.readFileSync(path.join(ROOT, 'js/edit-chat.js'), 'utf8');
    assert.doesNotMatch(store, /var\s+(GENERIC_EXPS|CLASS_EXPS)\s*=/);
    assert.doesNotMatch(chat, /EXP_OF/);
});

test('저장소를 싣는 페이지는 실험 목록(class-cloud.js)도 싣는다', () => {
    // 저장소는 실험 목록을 쓸 때 읽는다 → class-cloud.js 가 없는 페이지에서는 수업 만들기 · 조 공유 저장이 '모르는 실험'으로 막힌다.
    // 수업 · 조 공유를 쓰지 않는 페이지만 여기 적는다.
    const NO_CLASS = ['projects/ble-explorer.html'];
    const missing = [], extra = [];
    pages().forEach(p => {
        const html = fs.readFileSync(path.join(ROOT, p), 'utf8');
        const store = /<script[^>]+src="[^"]*js\/lab-store\.js"/.test(html), list = /<script[^>]+src="[^"]*js\/class-cloud\.js"/.test(html);
        if (store && !list && !NO_CLASS.includes(p)) missing.push(p);
        if (NO_CLASS.includes(p) && (list || !store)) extra.push(p);
    });
    assert.deepEqual(missing, [], '이 페이지에 <script src="../js/class-cloud.js"> 를 더하세요');
    assert.deepEqual(extra, [], 'NO_CLASS 목록에서 빼세요');
    // 그 페이지의 스크립트는 수업 · 조 공유 요청을 보내지 않는다
    const ble = fs.readFileSync(path.join(ROOT, 'js/ble-explorer.js'), 'utf8');
    assert.doesNotMatch(ble, /action:\s*'(createClass|save|list|joinInfo|heartbeat)'/);
});

test('브라우저에서는 저장소가 먼저 실린다: 실험 목록이 아직 없으면 모르는 실험, 실린 뒤에는 바로 읽는다', () => {
    const vm = require('node:vm');
    const win = {};
    win.self = win;
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/lab-store.js'), 'utf8'), win, { filename: 'js/lab-store.js' });
    const Store = win.LabStore;
    assert.equal(typeof Store.call, 'function');
    assert.equal(Store.isClassExp('planck'), false, '실험 목록이 없을 때는 오류 없이 false');
    assert.equal(Store.isClassExp('custom:abc'), true, '선생님이 만든 실험은 목록 없이도 앎');
    assert.deepEqual(Object.keys(Store.GENERIC_EXPS), []);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/class-cloud.js'), 'utf8'), win, { filename: 'js/class-cloud.js' });
    assert.equal(Store.isClassExp('planck'), true, 'class-cloud.js 가 실린 뒤');
    assert.equal(Store.isGenericExp('planck'), false);
    assert.equal(Store.isGenericExp('idealgas'), true);
    assert.deepEqual(Object.keys(Store.GENERIC_EXPS).sort(), OLD_GENERIC.slice().sort());
});
