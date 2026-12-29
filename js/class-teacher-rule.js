/* 📏 이 수업의 AI 규칙 · 평가 기준 (교사 화면, 2026-12-29)
   평가 계획서(js/assess-plan.js) → 수업 문서 labClasses/{수업}/aiDesk/rule 하나로 붙여 둠. 학생 화면 · AI 힌트 · 채점 · 디펜스가 모두 그것을 봄.
   - ClassRule.planFor(수업)      : 이 실험의 내 평가 계획서 (없으면 기본 틀) → { plan, mine }
   - ClassRule.publish(수업, per) : 계획서의 기준을 그 수업에 붙임 (per 를 주면 항목마다 질문 횟수만 그것으로)
   - ③ 🤖 보고서 AI 의 '📏 이 수업의 AI 규칙' 줄 (#aiRuleBox): 횟수 바꾸기 · 계획서와 다르면 알림 */
(function () {
    'use strict';
    var LS = window.LabStore, CC = window.ClassCloud, AP = window.AssessPlan;
    if (!LS || !AP) return;
    if (window.VRocketMath && window.VRocketMath.RUBRIC) AP.registerRubric(window.VRocketMath.RUBRIC);
    function expName(exp) { var e = CC && CC.expInfo ? CC.expInfo(exp) : null; return e ? e.name : exp; }
    // 보고서가 있는 수업인가 (가족 행사 · 교사 연수처럼 보고서가 없는 수업에는 붙이지 않음)
    function hasReport(c) { return !!(c && c.mode !== 'team' && (CC.canFlow(c.exp) || /^custom:/.test(c.exp) && !(CC.isBlockExp && CC.isBlockExp(c.exp)))); }
    async function planFor(c) {
        var hd = c.flow === 'hd', pid = c.exp + (hd ? '-hd' : ''), plan = null;
        if (/^[a-z0-9]{1,20}(-hd)?$/.test(pid)) {
            var r = await LS.call('lab:', { action: 'assessPlanGet', id: pid }).catch(function () { return null; });
            if (r && r.ok && r.plan) plan = r.plan;
        }
        return { plan: AP.normalize(plan || AP.defaultPlan(c.exp, { flow: hd ? 'hd' : 'report', expName: expName(c.exp) })), mine: !!plan };
    }
    async function save(c, rule) { return LS.call('lab:' + c.space, { action: 'aiRuleSave', rule: rule }); }
    async function publish(c, per) {
        var rule = AP.classRule((await planFor(c)).plan);
        if (per) rule.ai = AP.aiRule({ per: per, think: rule.ai.think });
        var r = await save(c, rule);
        return r.ok ? { ok: true, rule: rule } : r;
    }
    // ---------- ③ 의 한 줄 ----------
    var box = document.getElementById('aiRuleBox'), cur = null, seq = 0;
    async function show(c, rule) {
        if (!box) return;
        var my = ++seq; cur = null;
        if (!c || !hasReport(c)) { box.hidden = true; return; }
        var p = await planFor(c); if (my !== seq) return;
        cur = { c: c, rule: rule, plan: p.plan };
        var ai = rule ? AP.aiRule(rule.ai) : p.plan.ai, diff = !!rule && !AP.sameCriteria(rule, p.plan);
        box.hidden = false;
        box.innerHTML = '<div class="ct-row"><b>📏 이 수업의 AI 규칙</b><label class="ct-field ct-inline">항목마다 질문 <input type="number" id="aiRulePer" min="1" max="' + AP.AI_RULE.perMax + '" inputmode="numeric" value="' + ai.per + '"> 번</label>' +
            '<button type="button" class="secondary" id="aiRuleSet">' + (rule ? '횟수 바꾸기' : '이 수업에 규칙 붙이기') + '</button>' +
            (diff ? '<button type="button" class="secondary" id="aiRulePlan">📝 지금 계획서로 바꾸기</button>' : '') + '</div>' +
            '<p class="note" id="aiRuleMsg" role="status" aria-live="polite">' + (!rule ? '⚠️ 규칙이 붙기 전에 만든 수업이라 조 한도만 적용됨.' :
                diff ? '⚠️ 저장한 평가 계획서가 이 수업의 기준과 다름. 채점은 학생이 본 이 수업의 기준으로 함.' :
                    '학생 화면 · AI 힌트 · 채점 · 디펜스가 같은 기준을 씀 (평가 요소 ' + rule.items.length + '개 · ' + AP.total(rule) + '점).') + '</p>';
    }
    function done(c, rule, text) { return show(c, rule).then(function () { var m = document.getElementById('aiRuleMsg'); if (m) m.textContent = text; window.dispatchEvent(new CustomEvent('lab-class-rule', { detail: { space: c.space, rule: rule } })); }); }
    if (box) box.addEventListener('click', async function (e) {
        var id = e.target.id, x = cur; if (!x || (id !== 'aiRuleSet' && id !== 'aiRulePlan')) return;
        var per = AP.aiRule({ per: document.getElementById('aiRulePer').value }).per, m = document.getElementById('aiRuleMsg');
        if (id === 'aiRulePlan' && !await LabKit.confirm('이 수업의 평가 기준을 지금 계획서로 바꿀까?', { text: '학생 화면의 기준도 바로 바뀜. 이미 채점한 학생은 다시 확인하기.', ok: '바꾸기' })) return;
        e.target.disabled = true; m.textContent = '⏳ 저장하는 중…';
        var rule = id === 'aiRuleSet' && x.rule ? Object.assign({}, x.rule, { ai: AP.aiRule({ per: per, think: (x.rule.ai || {}).think }) }) : null;
        var r = rule ? await save(x.c, rule) : await publish(x.c, per);
        if (!r.ok) { e.target.disabled = false; m.textContent = '⚠️ ' + r.error; return; }
        await done(x.c, rule || r.rule, '✅ 이 수업에 적용함. 학생 화면도 곧 바뀜.');
    });
    window.ClassRule = { planFor: planFor, publish: publish, hasReport: hasReport, show: show };
})();
