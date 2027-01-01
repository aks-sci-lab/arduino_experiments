/* 📝 실험 보고서 평가 계획서 · 채점 기준표 — 계산만 (브라우저·Node 공용, 화면은 js/assess.js)
   2026-12-09 선생님 "실험 웹앱으로 할 수 있는 학생 평가 계획서 작성 및 실험 보고서 AI 채점, 세부능력 특기사항 작성"
   - 계획서 하나 = 선생님 한 명 × 실험 하나 (Firestore assessPlans/{uid}/plans/{exp}, 본인만)
   - 채점 기준표: 평가 요소(보고서 항목·AI 활용(프롬프트)·직접 넣는 요소)마다 배점과 상·중·하 기준
   - 감점: 붙여넣기 기록(js/report-ai.js 가 센 report.paste)을 코드가 셈 — AI 가 정하지 않음
   - teacher-desk 의 과목별 평가계획서(영역 줄: 비율·시기·방법)와 같은 틀을 실험 하나에 맞춤 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.AssessPlan = factory();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    var LIMITS = { items: 12, levels: 5, name: 40, desc: 300, standard: 300, standards: 8, field: 120, max: 20, points: 6 };
    var KINDS = { report: '보고서 항목', prompt: 'AI 활용 (프롬프트)', defense: '🎓 AI 디펜스 (질문 답변)', other: '그 밖 (선생님이 직접)' };
    // 🎓 AI 디펜스 기본 기준 (2026-12-14 평가 PR 4 — 학생 한 명씩 AI 가 보고서를 두고 묻고, 채점은 보고서 채점과 함께 AI 초안 → 선생님 확정)
    var DEFENSE_LEVELS = ['자기 데이터·숫자를 근거로 변인·오차·결론을 정확히 설명하고 꼬리 질문에도 앞뒤가 맞게 답함',
        '대체로 맞게 답하나 근거가 약하거나 몇 질문에 모호하게 답함', '보고서 내용을 설명하지 못하거나 답이 보고서와 어긋남'];
    // AI 활용(프롬프트) 평가 기준 — 질문마다 몇 가지를 갖췄는지로 셈 (채점 PR 에서 AI 가 질문마다 표시, 선생님이 확인)
    var PROMPT_POINTS = [
        '구체성: 무엇을 모르는지·무엇을 봐 달라는지 분명히 밝힘',
        '근거 제공: 내 초안·데이터(계산 결과)를 근거로 함께 냄',
        '생각을 묻기: 답을 대신 써 달라 하지 않고 확인·반례·개념을 물음',
        '검증: 받은 답을 검증·수정 메모로 확인하거나 고침'
    ];
    // 보고서 항목별 기본 상·중·하 기준 (선생님이 고침)
    var BASE = {
        purpose: ['목적', 2, '무엇을 재고 무엇과 무엇의 관계를 알아보는지 분명함', '목적은 있으나 재는 양이 모호함', '목적이 없거나 실험과 맞지 않음'],
        theory: ['이론', 3, '개념·식을 자기 말로 정확히 쓰고 이 실험과 연결함', '개념은 맞으나 실험과의 연결이 약함', '개념이 빠지거나 틀림'],
        design: ['탐구 설계 · 변인', 3, '조작 변인 하나·종속 변인·통제 변인이 분명하고 예상과 까닭이 있음', '변인은 있으나 통제 변인이나 까닭이 빠짐', '변인 구분이 없거나 조작 변인을 두 가지 이상 함께 바꿈'],
        method: ['방법', 2, '실험 순서가 다시 따라 할 수 있을 만큼 구체적임', '순서는 있으나 중요한 단계가 빠짐', '순서가 없거나 실제와 다름'],
        analysis: ['데이터 분석', 4, '표·그래프의 값을 숫자로 인용해 경향을 해석하고 오차 범위를 말함', '경향은 말하나 숫자 근거가 약함', '데이터를 인용하지 않거나 해석이 틀림'],
        conclusion: ['결론 및 검토', 4, '목적에 답하고 오차 원인을 데이터 근거로 들며 개선 방법이 구체적임', '결론은 있으나 오차 원인이 일반론(‘측정 실수’ 등)에 그침', '결론이 목적과 맞지 않거나 근거가 없음'],
        problem: ['탐구 문제', 2, '실험으로 답할 수 있는 질문이고 무엇과 무엇의 관계인지 분명함', '질문은 있으나 재는 양이 모호함', '질문이 없거나 실험으로 답할 수 없음'],
        hypothesis: ['가설', 3, '"~하면 ~할 것이다, 왜냐하면" 꼴로 이론 근거가 있음', '가설은 있으나 근거가 약하거나 확인하기 어려운 꼴', '가설이 없거나 실험과 관계없음'],
        verdict: ['결론 · 가설 판정', 4, '판정(지지·기각·판단 보류)을 데이터 숫자로 뒷받침하고 오차·개선을 말함', '판정은 있으나 데이터 근거가 약함', '판정이 없거나 근거 없이 판정함']
    };
    var FLOW_SECS = { report: ['theory', 'design', 'analysis', 'conclusion'], hd: ['problem', 'hypothesis', 'design', 'analysis', 'verdict'] };

    function str(v, n) { v = v == null ? '' : String(v); return v.length > n ? v.slice(0, n) : v; }
    function int(v, lo, hi, d) { var n = Math.round(Number(v)); return isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; }
    function levelScores(max) { return [max, Math.round(max * 0.6), Math.round(max * 0.3)]; }
    function makeLevels(max, descs) { var s = levelScores(max); return ['상', '중', '하'].map(function (l, i) { return { label: l, score: s[i], desc: descs[i] || '' }; }); }
    function sectionItem(sec) {
        var b = BASE[sec]; if (!b) return null;
        return { key: sec, name: b[0], kind: 'report', secs: [sec], max: b[1], levels: makeLevels(b[1], b.slice(2)) };
    }
    function promptItem() {
        return { key: 'prompt', name: 'AI 활용 (프롬프트)', kind: 'prompt', secs: [], max: 4, points: PROMPT_POINTS.slice(),
            levels: [{ label: '상', score: 4, desc: '질문 대부분이 네 가지를 거의 갖춤' }, { label: '중', score: 2, desc: '두 가지 정도를 갖춤 (근거·검증이 자주 빠짐)' }, { label: '하', score: 0, desc: '답을 대신 써 달라고 하거나 질문이 막연함' }] };
    }
    // 실험 페이지가 학생에게 보여 주는 평가 기준이 따로 있으면(예: 비타민 로켓 VRocketMath.RUBRIC) 그 기준을 그대로 기본 틀로 —
    // 학생 결론 화면과 선생님 채점 기준표가 같은 요소·같은 비중이 되게. 비중(%)은 20점 만점으로 바꿈(20% → 4점).
    var PRESETS = {};
    var FLOW_KEYS = { report: ['purpose', 'problem', 'theory', 'design', 'method', 'analysis', 'conclusion'], hd: ['problem', 'hypothesis', 'design', 'analysis', 'verdict'] };
    function registerRubric(r) {
        if (!r || !r.exp || !Array.isArray(r.criteria)) return;
        PRESETS[String(r.exp)] = r;
    }
    function rubricItems(r, flow) {
        var keys = FLOW_KEYS[flow];
        return r.criteria.slice(0, LIMITS.items - 1).map(function (c) {
            var max = int((Number(c.weight) || 0) / 5, 0, LIMITS.max, 0);
            var secs = (c.from || []).filter(function (k) { return keys.indexOf(k) >= 0; }).slice(0, 4);
            var lv = Array.isArray(r.levels) && r.levels.length ? r.levels : ['상', '중', '하'];
            var sc = levelScores(max);
            return { key: str(c.key, 20), name: str(c.name, LIMITS.name), kind: secs.length ? 'report' : 'other', secs: secs, max: max,
                levels: lv.slice(0, LIMITS.levels).map(function (l, i) { return { label: str(l, 10), score: sc[i] != null ? sc[i] : 0, desc: str(c.desc && c.desc[l], LIMITS.desc) }; }) };
        });
    }
    // 🤖 학생 AI 규칙 (2026-12-29 선생님 결정): per = 학생 한 명이 보고서 항목마다 물을 수 있는 횟수(되물은 질문은 빼고 셈), think = 내 생각을 먼저 써야 물을 수 있음
    var AI_RULE = { per: 2, perMax: 10, think: true };
    function aiRule(a) { a = a && typeof a === 'object' ? a : {}; return { per: int(a.per == null || a.per === '' ? AI_RULE.per : a.per, 1, AI_RULE.perMax, AI_RULE.per), think: a.think !== false }; }
    // 수업에 붙여 두는 기준(labClasses/{수업}/aiDesk/rule): 학생 화면 · AI 힌트 · 채점 · 디펜스가 모두 이것 하나를 봄 → 계획서를 나중에 고쳐도 학생이 본 기준 그대로
    function classRule(plan) { var p = normalize(plan); return { v: 1, exp: p.exp, flow: p.flow, title: p.title, ai: p.ai, items: p.items, deduct: p.deduct }; }
    // 두 기준의 평가 요소 · 감점이 같은가 (횟수처럼 수업마다 다르게 정할 수 있는 것은 보지 않음)
    function sameCriteria(a, b) { var f = function (x) { x = normalize(x); return JSON.stringify([x.items, x.deduct]); }; return f(a) === f(b); }
    // 실험별 기본 성취기준 (2022 개정 과학과 교육과정) — 새 계획서에 미리 채워 두고 선생님이 학교 교육과정에 맞게 고침.
    //  문장은 교육부 고시 원문 파일이 아니라 그것을 옮겨 적은 자료에서 확인함(2026-12-28) — 화면에 '교육과정 원문과 견주어 확인하기'를 함께 보임(projects/assess.html #stdNote).
    //  2026-12-28 교사 연수 주제(과학탐구실험1 · 물리학 [12물리01-03] · [12물리03-04~05])에 맞춘 두 실험만. 다른 실험은 비워 둠(선생님이 적음).
    var STANDARDS = {
        vrocket: ['[10과탐1-02-02] 가설 설정을 포함한 과학사의 대표적인 탐구실험을 수행하고, 연역적 탐구 방법의 특징을 예증할 수 있다.',
            '[12물리01-03] 작용과 반작용 관계와 운동량 보존 법칙을 알고, 스포츠, 교통수단, 발사체 등에 적용할 수 있다.'],
        planck: ['[12물리03-04] 원자 내의 전자는 양자화된 에너지 준위를 가지고 있음을 스펙트럼 관찰 증거를 바탕으로 논증할 수 있다.',
            '[12물리03-05] 고체의 에너지띠 구조로부터 도체와 부도체의 차이를 알고, 반도체 소자의 원리를 설명할 수 있다.']
    };
    // 새 계획서 기본 틀. flow: 'report'(7단계) | 'hd'(가설연역)
    function defaultPlan(exp, opts) {
        opts = opts || {};
        var flow = opts.flow === 'hd' ? 'hd' : 'report';
        var preset = PRESETS[String(exp || '')];
        var items = preset ? rubricItems(preset, flow) : FLOW_SECS[flow].map(sectionItem).filter(Boolean);
        items.push(promptItem());
        return { v: 1, exp: String(exp || ''), flow: flow, title: (opts.expName ? opts.expName + ' ' : '') + '실험 보고서', grade: '', subject: '', area: '수행평가 · 실험 보고서',
            weight: 20, when: '', method: '실험 뒤 웹앱 보고서 쓰기(AI 피드백 포함) → 최종 제출 → 채점 기준표로 채점(AI 초안 + 교사 확정)',
            standards: (STANDARDS[String(exp || '')] || []).slice(), items: items, deduct: { per: 1, max: 3, big: true }, ai: aiRule() };
    }
    // 받은 계획서를 모양에 맞게 (저장 전·불러온 뒤 늘 거침)
    function normalize(p) {
        p = p && typeof p === 'object' ? p : {};
        var out = { v: 1, exp: str(p.exp, 40), flow: p.flow === 'hd' ? 'hd' : 'report', title: str(p.title, LIMITS.field), grade: str(p.grade, 40), subject: str(p.subject, 40),
            area: str(p.area, LIMITS.field), weight: int(p.weight, 0, 100, 0), when: str(p.when, LIMITS.field), method: str(p.method, LIMITS.desc),
            standards: (Array.isArray(p.standards) ? p.standards : []).map(function (s) { return str(s, LIMITS.standard).trim(); }).filter(Boolean).slice(0, LIMITS.standards),
            items: [], deduct: { per: 0, max: 0, big: true }, ai: aiRule(p.ai) };
        var seen = {};
        (Array.isArray(p.items) ? p.items : []).slice(0, LIMITS.items).forEach(function (it, i) {
            if (!it || typeof it !== 'object') return;
            var key = /^[a-z0-9_-]{1,20}$/.test(String(it.key || '')) && !seen[it.key] ? String(it.key) : 'i' + (i + 1) + (seen['i' + (i + 1)] ? 'x' : '');
            seen[key] = true;
            var kind = KINDS[it.kind] ? it.kind : 'other', max = int(it.max, 0, LIMITS.max, 0);
            var o = { key: key, name: str(it.name, LIMITS.name) || '평가 요소', kind: kind,
                secs: (Array.isArray(it.secs) ? it.secs : []).filter(function (s) { return /^[a-z0-9_-]{1,20}$/.test(String(s)); }).slice(0, 4).map(String), max: max,
                levels: (Array.isArray(it.levels) ? it.levels : []).slice(0, LIMITS.levels).map(function (l) { l = l || {}; return { label: str(l.label, 10) || '-', score: int(l.score, 0, max, 0), desc: str(l.desc, LIMITS.desc) }; }) };
            if (kind === 'prompt') o.points = (Array.isArray(it.points) && it.points.length ? it.points : PROMPT_POINTS).map(function (s) { return str(s, LIMITS.desc); }).slice(0, LIMITS.points);
            if (!o.levels.length) o.levels = makeLevels(max, []);
            out.items.push(o);
        });
        var d = p.deduct && typeof p.deduct === 'object' ? p.deduct : {};
        out.deduct = { per: int(d.per, 0, 10, 1), max: int(d.max, 0, 20, 3), big: d.big !== false };
        return out;
    }
    function total(p) { return (p.items || []).reduce(function (s, it) { return s + (Number(it.max) || 0); }, 0); }
    // 붙여넣기 감점: 시도 횟수(+ 켜 두면 '한꺼번에 많이 입력') × 1회 감점, 최대 감점까지. 선생님이 회수를 뺄 수 있게 cancel 을 받음
    function pasteDeduct(paste, deduct, cancel) {
        paste = paste || {}; deduct = deduct || {};
        var times = (Number(paste.n) || 0) + (deduct.big !== false ? Number(paste.big) || 0 : 0) - (Number(cancel) || 0);
        times = Math.max(0, times);
        return { times: times, points: Math.min(Number(deduct.max) || 0, times * (Number(deduct.per) || 0)) };
    }
    // 기본 틀에서 항목 하나 새로 (화면 ➕)
    function defenseItem() { return { key: 'defense', name: 'AI 디펜스 (질문 답변)', kind: 'defense', secs: [], max: 4, levels: makeLevels(4, DEFENSE_LEVELS) }; }
    function newItem(n) { return { key: 'my' + n, name: '새 평가 요소', kind: 'other', secs: [], max: 2, levels: makeLevels(2, ['', '', '']) }; }

    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    // 학생 AI 사용 규칙 글 (계획서 화면 · 인쇄가 함께 씀)
    function aiRuleLines(ai) {
        ai = aiRule(ai);
        return ['보고서에는 웹앱 안의 AI 만 씀. 모든 학생이 선생님이 정한 같은 AI 를 씀 (다른 AI 를 쓴 글은 인정하지 않음)',
            '질문은 학생 한 명이 보고서 항목마다 ' + ai.per + '번. 되물은 질문은 횟수에서 뺌',
            '과정을 묻는 질문만 받음. "그냥 해 줘" · "모르겠어"에는 답하지 않고 무엇을 해 봤는지 되물음. 다듬으면 좋아질 질문에는 고칠 방향을 알려 주고 다시 묻게 함']
            .concat(ai.think ? ['질문하기 전에 지금까지 해 본 것 · 내 생각을 먼저 씀'] : [])
            .concat(['AI 는 답이 아니라 힌트만 줌',
                '질문의 질과, 힌트를 받아 글을 어떻게 고쳤는지를 평가함. AI 가 학생 글과 AI 답을 비교해 근거를 보이고 점수는 교사가 확정함',
                'AI 답을 받지 못한 학생(교사 화면이 꺼짐 · AI 고장)은 AI 활용 요소를 빼고 환산함',
                '질문과 답 기록은 평가에만 쓰고 수업을 만든 날부터 183일 뒤 지움. 이름 · 학번 · 연락처는 쓰지 않고, 연락처 같은 것은 AI 로 보내기 전에 지움']);
    }
    // 인쇄용 한 장 (평가 계획서 + 채점 기준표)
    function planHtml(p, expName) {
        p = normalize(p);
        var row = function (k, v) { return '<tr><th>' + esc(k) + '</th><td>' + esc(v) + '</td></tr>'; };
        var nLv = Math.max.apply(null, p.items.map(function (it) { return it.levels.length; }).concat([3]));
        return '<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"><title>' + esc(p.title || '평가 계획서') + '</title><style>' +
            'body{font-family:"Malgun Gothic","Apple SD Gothic Neo",sans-serif;margin:16mm;color:#111;font-size:10.5pt}h1{font-size:16pt;margin:0 0 8px}h2{font-size:12pt;margin:16px 0 6px}' +
            'table{border-collapse:collapse;width:100%}th,td{border:1px solid #888;padding:4px 6px;vertical-align:top;text-align:left}th{background:#eef2f7;white-space:nowrap}.c{text-align:center}' +
            '@page{size:A4;margin:12mm}</style></head><body><h1>' + esc(p.title || '실험 보고서 평가 계획서') + '</h1>' +
            '<table>' + row('실험', expName || p.exp) + row('학년 · 과목', [p.grade, p.subject].filter(Boolean).join(' · ')) + row('평가 영역', p.area) + row('반영 비율', p.weight + ' %') +
            row('시기', p.when) + row('방법', p.method) + row('진행 방법', p.flow === 'hd' ? '가설연역 6단계' : '보고서 7단계') + '</table>' +
            '<h2>성취기준</h2>' + (p.standards.length ? '<ul>' + p.standards.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>' : '<p>(적지 않음)</p>') +
            '<h2>채점 기준표 (총 ' + total(p) + '점)</h2><table><thead><tr><th>평가 요소</th><th class="c">배점</th>' +
            Array.apply(null, Array(nLv)).map(function (_, i) { return '<th>' + esc((p.items[0] && p.items[0].levels[i] && p.items[0].levels[i].label) || ['상', '중', '하', '-', '-'][i]) + '</th>'; }).join('') + '</tr></thead><tbody>' +
            p.items.map(function (it) {
                return '<tr><th>' + esc(it.name) + (it.points ? '<br><small style="font-weight:400">' + it.points.map(esc).join('<br>') + '</small>' : '') + '</th><td class="c">' + it.max + '</td>' +
                    Array.apply(null, Array(nLv)).map(function (_, i) { var l = it.levels[i]; return '<td>' + (l ? '<b>' + l.score + '점</b> ' + esc(l.desc) : '') + '</td>'; }).join('') + '</tr>';
            }).join('') + '</tbody></table>' +
            '<h2>감점</h2><p>붙여넣기 시도' + (p.deduct.big ? '·한꺼번에 많이 입력한 것' : '') + ' 1회마다 ' + p.deduct.per + '점, 최대 ' + p.deduct.max + '점 (웹앱이 기록, 교사가 확인 후 확정)</p>' +
            '<h2>AI 사용 규칙</h2><ul>' + aiRuleLines(p.ai).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '<li>붙여넣기는 막히고 시도는 기록되어 감점</li>' +
            (p.items.some(function (it) { return it.kind === 'defense'; }) ? '<li>🎓 AI 디펜스: 최종 제출 뒤 학생 한 명씩 AI 가 보고서를 두고 질문(꼬리 질문 포함)하고 학생이 말하거나 써서 답함. AI 가 초안을 매기고 교사가 확정</li>' : '') + '</ul></body></html>';
    }

    return { AI_RULE: AI_RULE, aiRule: aiRule, aiRuleLines: aiRuleLines, classRule: classRule, sameCriteria: sameCriteria, LIMITS: LIMITS, KINDS: KINDS, PROMPT_POINTS: PROMPT_POINTS, BASE: BASE, FLOW_SECS: FLOW_SECS, STANDARDS: STANDARDS,
        defaultPlan: defaultPlan, registerRubric: registerRubric, hasPreset: function (e) { return !!PRESETS[String(e || '')]; }, normalize: normalize, total: total, pasteDeduct: pasteDeduct, newItem: newItem, defenseItem: defenseItem, DEFENSE_LEVELS: DEFENSE_LEVELS, makeLevels: makeLevels, planHtml: planHtml, esc: esc };
});
