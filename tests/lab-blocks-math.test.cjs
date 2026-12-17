// 메뉴·블록 조립형 새 실험 틀 계산 · 안전 수식 · 반복 오차 · 3방향 병합 · 경량 HTML 내보내기 시험
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const M = require('../js/lab-blocks-math.js');
const Shell = require('../js/lab-shell.js');

const REPO = path.join(__dirname, '..');

test('안전 수식 계산기: 물리 공식 계산과 위험한 코드 주입 거절', () => {
    assert.ok(Math.abs(M.evalFormula('g * t_air ^ 2 / 8', { t_air: 2 }) - 4.9) < 1e-9);
    assert.ok(Math.abs(M.evalFormula('4 * pi ^ 2 * L / T ^ 2', { L: 1, T: 2 }) - Math.PI * Math.PI) < 1e-6);
    assert.equal(M.evalFormula('sqrt(16) + abs(-3) * 2'), 10);
    assert.equal(M.evalFormula('round(log(1000))'), 3);
    assert.ok(Number.isNaN(M.evalFormula('1 / 0')));
    // 코드 주입 시도 모두 NaN 으로 차단
    assert.ok(Number.isNaN(M.evalFormula('process.exit(1)')));
    assert.ok(Number.isNaN(M.evalFormula('alert("x")')));
    assert.ok(Number.isNaN(M.evalFormula('(() => 1)()')));
    assert.ok(Number.isNaN(M.evalFormula('constructor')));
});

test('표준 회차 · 파생 수식 · 같은 조건 반복 오차 판정', () => {
    const formulas = [{ key: 'height', expr: 'g * t_air ^ 2 / 8', digits: 2 }];
    const mk = (water, tLaunch, tAir) => {
        const r = M.normalizeRun({ conditions: { water }, values: { t_launch: tLaunch, t_air: tAir } });
        r.values = M.calcDerived(r, formulas);
        return r;
    };
    const runs = [mk(5, 18.0, 1.2), mk(5, 18.4, 1.2), mk(15, 9.2, 1.4), mk(15, 9.6, 1.4)];
    assert.equal(runs[0].values.height, 1.76);

    const clear = M.repeatGroups(runs, ['water'], 't_launch');
    assert.equal(clear.groups.length, 2);
    assert.equal(clear.groups[0].n, 2);
    assert.equal(clear.verdict.status, 'clear');

    // 반복 오차가 커서 조건 차이와 겹치는 경우
    const overlap = M.repeatGroups([mk(5, 10, 1), mk(5, 16, 1), mk(15, 12, 1), mk(15, 18, 1)], ['water'], 't_launch');
    assert.equal(overlap.verdict.status, 'overlap');

    // 조건당 1번씩만 잰 경우
    const once = M.repeatGroups([mk(5, 18, 1), mk(15, 9, 1)], ['water'], 't_launch');
    assert.equal(once.verdict.status, 'need-repeat');
});

test('공식 시범 설계도(manifest · vrocket-blocks.json) 검사 및 경량 HTML 내보내기', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(REPO, 'data/experiments-manifest.json'), 'utf8'));
    assert.ok(Array.isArray(manifest.experiments) && manifest.experiments.length >= 1);
    const entry = manifest.experiments[0];
    const spec = JSON.parse(fs.readFileSync(path.join(REPO, entry.file), 'utf8'));
    assert.equal(spec.id, entry.id);
    assert.equal(spec.version, entry.version);
    const check = M.validateSpec(spec);
    assert.equal(check.ok, true, check.errors.join(', '));

    // 위험한 자유 칸 코드 차단 검사
    const bad = JSON.parse(JSON.stringify(spec));
    bad.menus[0].blocks.push({ k: 'evil', type: 'custom', code: 'localStorage.getItem("secret")' });
    assert.equal(M.validateSpec(bad).ok, false);

    // 단일 HTML 내보내기 (공통 부품은 본체 주소 참조, 40KB 미만 초경량)
    const html = Shell.exportHtml(spec);
    assert.match(html, /https:\/\/aks-sci-lab\.web\.app\/js\/lab-shell\.js/);
    assert.match(html, /LabShell\.mount/);
    assert.ok(Buffer.byteLength(html, 'utf8') < 40000, '내보낸 HTML 이 40KB 아래여야 함');
});

test('블록 단위 3방향 병합: 원본만 바뀐 블록 자동 반영 · 나만 바뀐 블록 유지 · 둘 다 바뀐 블록만 충돌', () => {
    const base = M.defaultSpec({ id: 'exp1', version: '1.0.0', title: '열평형' });
    base.menus[0].blocks = [{ k: 'b1', type: 'intro', heading: '원본 제목', body: '설명 1' }];
    base.menus[4].blocks = [{ k: 'b2', type: 'sensor', heading: '센서 v1' }];
    base.menus[5].blocks = [{ k: 'b3', type: 'chart', heading: '그래프 v1', fit: 'none' }];

    // 교사 커스텀: b1 수정 + 내 자유 칸 b_mine 추가 (b2 는 안 건드림), b3 도 수정
    const local = JSON.parse(JSON.stringify(base));
    local.menus[0].blocks[0].body = '우리 반 맞춤 설명';
    local.menus[0].blocks.push({ k: 'b_mine', type: 'list', heading: '우리 반 안내', items: ['모둠별 준비'] });
    local.menus[5].blocks[0].heading = '우리 반 그래프';

    // 주인 원본 v1.1.0: b2 버그 수정 + 새 블록 b_new 추가 + b3 추세선 추가 (b1 은 안 건드림)
    const next = JSON.parse(JSON.stringify(base));
    next.version = '1.1.0';
    next.menus[4].blocks[0].heading = '센서 v2 (끊김 고침)';
    next.menus[5].blocks[0].fit = 'linear';
    next.menus[5].blocks.push({ k: 'b_new', type: 'repeatStats', heading: '반복 오차 판정' });

    const plan = M.classifyMerge(base, local, next);
    const byKey = {};
    plan.items.forEach(it => { byKey[it.k] = it.status; });
    assert.equal(byKey.b1, 'keepLocal');
    assert.equal(byKey.b2, 'takeNext');
    assert.equal(byKey.b3, 'conflict');
    assert.equal(byKey.b_mine, 'addedLocal');
    assert.equal(byKey.b_new, 'addedNext');
    assert.equal(plan.conflicts.length, 1);

    // AI 가 b3 충돌을 합쳐서 resolutions 에 넣으면 자동 반영 완료
    const merged = M.applyAutoMerge(base, local, next, {
        b3: { menuKey: 'result', block: { k: 'b3', type: 'chart', heading: '우리 반 그래프', fit: 'linear' } }
    });
    assert.deepEqual(merged.unresolved, []);
    assert.equal(merged.spec.version, '1.1.0');
    assert.equal(merged.spec.upstream.baseVersion, '1.1.0');
    assert.equal(merged.spec.menus[0].blocks.find(b => b.k === 'b1').body, '우리 반 맞춤 설명');
    assert.ok(merged.spec.menus[0].blocks.find(b => b.k === 'b_mine'));
    assert.equal(merged.spec.menus[4].blocks.find(b => b.k === 'b2').heading, '센서 v2 (끊김 고침)');
    assert.equal(merged.spec.menus[5].blocks.find(b => b.k === 'b3').heading, '우리 반 그래프');
    assert.equal(merged.spec.menus[5].blocks.find(b => b.k === 'b3').fit, 'linear');
    assert.ok(merged.spec.menus[5].blocks.find(b => b.k === 'b_new'));
});

test('공식 블록 설계도 매니페스트 전체(9종) 5중 검사 및 수식 계산 확인', () => {
    const AI = require('../js/lab-maker-ai.js');
    const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/experiments-manifest.json'), 'utf8'));
    assert.ok(manifest.experiments.length >= 9, '공식 설계도 9종 이상');
    const byId = {};
    manifest.experiments.forEach(entry => {
        const spec = JSON.parse(fs.readFileSync(path.join(__dirname, '..', entry.file), 'utf8'));
        assert.equal(spec.id, entry.id);
        const v = M.validateSpec(spec);
        assert.equal(v.ok, true, entry.id + ': ' + v.errors.join(', '));
        const c = AI.checkSpec(spec);
        assert.equal(c.ok, true, entry.id + ' 5중 검사: ' + c.errors.join(', '));
        assert.deepEqual(c.warnings.filter(w => /교과서 용어/.test(w)), [], entry.id + ' 용어 경고 없음');
        byId[entry.id] = spec;
    });

    // 스마트폰 진자: L=1.0 m, 10회 왕복 20.07 s → T=2.007 s, T²≈4.028, g≈9.80 m/s²
    const pdVals = M.calcDerived({ conditions: { L: 1.0, amp: 10 }, values: { T_10: 20.07 } }, byId['pendulum-blocks'].formulas);
    assert.equal(pdVals.T, 2.007);
    assert.equal(pdVals.T2, 4.028);
    assert.ok(Math.abs(pdVals.g_est - 9.8) < 0.05, 'g_est=' + pdVals.g_est);

    // 열평형: 뜨거운 물 100g 60°C + 찬물 100g 20°C → 이론 40.0°C, 측정 38.5°C → 차이 -1.5°C
    const thVals = M.calcDerived({ conditions: { m_hot: 100, m_cold: 100, T_hot: 60, T_cold: 20 }, values: { T_eq: 38.5 } }, byId['thermal-blocks'].formulas);
    assert.equal(thVals.T_theory, 40);
    assert.equal(thVals.T_diff, -1.5);

    // 말루스 법칙: θ=60°, I₀=200, I=50 → cos²60°=0.25, I/I₀=0.25
    const mlVals = M.calcDerived({ conditions: { angle: 60, I0: 200 }, values: { I: 50 } }, byId['malus-blocks'].formulas);
    assert.equal(mlVals.cos2, 0.25);
    assert.equal(mlVals.I_ratio, 0.25);

    // 이상기체: V=40 mL, P=101.5 kPa → 1/V=0.025, PV=4060
    const igVals = M.calcDerived({ conditions: { V: 40, T_c: 22 }, values: { P: 101.5 } }, byId['idealgas-blocks'].formulas);
    assert.equal(igVals.invV, 0.025);
    assert.equal(igVals.PV, 4060);

    // 자유낙하: h=2.0 m, t=0.639 s → t²≈0.408, g≈9.80 m/s²
    const ffVals = M.calcDerived({ conditions: { h: 2.0, mass: 50 }, values: { t_fall: 0.639 } }, byId['freefall-blocks'].formulas);
    assert.equal(ffVals.t2, 0.408);
    assert.ok(Math.abs(ffVals.g_est - 9.8) < 0.05, 'g_est=' + ffVals.g_est);

    // 플랑크 상수(LED): λ=625 nm, V₀=1.98 V → f=4.8×10¹⁴ Hz, E≈1.98 eV, h≈6.6×10⁻³⁴ J·s
    const plVals = M.calcDerived({ conditions: { lambda: 625, R: 330 }, values: { V0: 1.98 } }, byId['planck-blocks'].formulas);
    assert.equal(plVals.f14, 4.8);
    assert.equal(plVals.E_eV, 1.98);
    assert.ok(Math.abs(plVals.h_est - 6.63) < 0.1, 'h_est=' + plVals.h_est);

    // 전자기 유도: N=200, 최대 전압 0.5 V, h=20 cm → 한 바퀴당 2.5 mV, 속력≈1.98 m/s
    const emVals = M.calcDerived({ conditions: { N: 200, h: 20 }, values: { Vpk: 0.5 } }, byId['eminduction-blocks'].formulas);
    assert.equal(emVals.Vper, 2.5);
    assert.equal(emVals.speed, 1.98);

    // 탄소 양자점: 시료 120 lux, 바탕 15 lux, 365 nm → 형광 밝기 105 lux, 광자 에너지 3.40 eV
    const qdVals = M.calcDerived({ conditions: { t: 4, uv: 365 }, values: { L: 120, L0: 15 } }, byId['qdot-blocks'].formulas);
    assert.equal(qdVals.dL, 105);
    assert.equal(qdVals.Euv, 3.4);
});

test('OpenUI 패턴: 블록 스키마 자동 프롬프트(blocksPromptGuide)와 증분 패치(applyPatchOps)', () => {
    const guide = M.blocksPromptGuide();
    assert.match(guide, /sensor \(무선 센서 측정\)/);
    assert.match(guide, /driver\(pico\|godirect\|sciencecube\)/);
    assert.match(guide, /chart \(공통 그래프/);

    const base = M.defaultSpec({ id: 'p1', title: '원래 제목' });
    base.menus[0].blocks.push({ k: 'b-intro', type: 'intro', heading: '처음', body: '설명' });

    const res = M.applyPatchOps(base, [
        { op: 'setMeta', title: '바뀐 제목', subtitle: '중3 맞춤' },
        { op: 'updateBlock', k: 'b-intro', patch: { heading: '새 도입', k: 'hacked', type: 'custom' } },
        { op: 'addBlock', menuKey: 'materials', block: { k: 'b-safe', type: 'list', heading: '안전', checkable: true, items: ['보안경'] } },
        { op: 'setCondition', condition: { key: 'temp', label: '온도', unit: '°C', options: [20, 40], default: 20 } },
        { op: 'setFormula', formula: { key: 'double_t', expr: 'temp * 2', digits: 1 } }
    ]);
    assert.equal(res.ok, true, res.errors.join(', '));
    assert.equal(res.spec.title, '바뀐 제목');
    assert.equal(res.spec.menus[0].blocks[0].k, 'b-intro', 'k 는 유지');
    assert.equal(res.spec.menus[0].blocks[0].type, 'intro', 'type 은 유지');
    assert.equal(res.spec.menus[0].blocks[0].heading, '새 도입');
    assert.equal(res.spec.menus[2].blocks[0].k, 'b-safe');
    assert.equal(res.spec.conditions[0].key, 'temp');
    assert.equal(res.spec.formulas[0].expr, 'temp * 2');
    assert.equal(res.applied.length, 5);
    assert.equal(base.title, '원래 제목', '원본은 수정하지 않음');

    // 잘못된 수식·없는 블록은 거절
    const bad = M.applyPatchOps(base, [
        { op: 'updateBlock', k: 'missing', patch: { heading: 'x' } },
        { op: 'setFormula', formula: { key: 'x', expr: 'alert(1);' } }
    ]);
    assert.equal(bad.ok, false);
    assert.equal(bad.errors.length, 2);
});


