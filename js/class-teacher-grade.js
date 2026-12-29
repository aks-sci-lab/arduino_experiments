/* 수업 연결 (교사) — ③ 📝 보고서 채점 (2026-12-14, projects/class-teacher.html)
   제출한 보고서를 📝 평가 계획서(assessPlans)의 채점 기준표로 AI 가 먼저 채점(초안)하고, 선생님이 고쳐 확정한다.
   - AI 는 ③ 의 같은 회사·모델·키로 선생님 브라우저에서 바로 부름(ReportAI.callAI). 키는 어디로도 보내지 않음
   - 학생 한 명 = 같은 조·같은 번호(기기를 바꿔 쓴 보고서는 한 묶음, 제출한 것 → 최근 것을 채점), 붙여넣기 수는 묶음 전체를 더함
   - 채점은 labClasses/{수업}/grades/{조 코드~n번호} (주인 교사만, expireAt), 학생 화면에는 안 보임
   계산·프롬프트·CSV 는 js/assess-grade.js, 계획서 모양은 js/assess-plan.js. */
(function () {
    'use strict';
    var RA = window.ReportAI, LS = window.LabStore, CC = window.ClassCloud, AP = window.AssessPlan, AG = window.AssessGrade;
    var $ = function (id) { return document.getElementById(id); };
    if (!$('grDlg') || !AG || !AP) return;
    if (window.VRocketMath && window.VRocketMath.RUBRIC) AP.registerRubric(window.VRocketMath.RUBRIC);
    var esc = AP.esc;
    var dlg = $('grDlg');
    var st = { cls: null, plan: null, planMine: false, seats: [], grades: {}, asks: [], sel: '', running: false, stop: false };

    function call(space, body) { return LS.call('lab:' + space, body); }
    function viewClass() { var t = window.__teacherAI; if (!t) return null; var s = t.state; return s.classes.filter(function (c) { return c.space === s.view; })[0] || null; }
    function keyNow() { return ($('aiKey') && $('aiKey').value || '').trim(); }
    function modelNow() { return ($('aiModel') && $('aiModel').value || '').trim(); }
    function provNow() { return $('aiProvider') ? $('aiProvider').value : ''; }
    function expName(c) { var e = CC && CC.expInfo ? CC.expInfo(c.exp) : null; return e ? e.name : c.exp; }
    function msg(t, err) { var m = $('grMsg'); m.className = 'note' + (err ? ' err' : ''); m.textContent = t || ''; }

    // 같은 조·같은 번호 = 한 학생. 번호 없는 예전 보고서는 기기마다 따로
    function seatsOf(reports, asks, defs) {
        defs = defs || [];
        var m = {}, order = [];
        reports.forEach(function (r) {
            var uid = String(r.id).split('~')[1] || '';
            var k = r.group + '~' + (r.num ? 'n' + r.num : uid);
            if (!m[k]) { m[k] = { id: k, group: r.group, jo: r.jo, num: r.num || 0, reports: [] }; order.push(k); }
            m[k].reports.push(r);
        });
        return order.map(function (k) {
            var s = m[k], L = s.reports.slice().sort(function (a, b) { return String(b.updatedAt).localeCompare(String(a.updatedAt)); });
            s.rep = L.filter(function (x) { return x.submitted; })[0] || L[0];
            s.submitted = L.some(function (x) { return x.submitted; });
            var uids = L.map(function (x) { return String(x.id).split('~')[1] || ''; });
            s.paste = { n: 0, big: 0 }; L.forEach(function (x) { var p = x.paste || {}; s.paste.n += Number(p.n) || 0; s.paste.big += Number(p.big) || 0; });
            s.asks = asks.filter(function (q) { return q.group === s.group && q.uid && uids.indexOf(q.uid) >= 0; });
            // 🎓 디펜스: 이 학생 보고서들 가운데 답이 가장 많은 것 (같으면 마친 것). 디펜스에서 막은 붙여넣기도 감점에 더함
            var ids = L.map(function (x) { return x.id; }), AD = window.AssessDefense;
            s.def = defs.filter(function (d) { return ids.indexOf(d.id) >= 0; }).sort(function (a, b) {
                return (AD ? AD.answered(b) - AD.answered(a) : 0) || (b.status === 'done') - (a.status === 'done'); })[0] || null;
            if (s.def) s.paste.n += Number(s.def.paste) || 0;
            return s;
        }).sort(function (a, b) { return a.jo - b.jo || (a.num || 99) - (b.num || 99); });
    }

    async function open() {
        var c = viewClass();
        if (!c) { LabKit.info('수업을 먼저 고르기', { text: '위 "조별 보고서 · AI 기록"에서 고름.' }); return; }
        st.cls = c; st.sel = ''; st.stop = false;
        $('grTitle').textContent = '📝 보고서 채점 — ' + c.classCode + ' · ' + expName(c);
        $('grRows').innerHTML = ''; $('grDetail').innerHTML = '<p class="note">왼쪽에서 학생을 고르기.</p>';
        if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
        await load();
    }
    async function load() {
        var c = st.cls; msg('⏳ 불러오는 중…');
        // 채점 기준: 수업에 붙여 둔 것(학생이 본 기준)이 먼저. 없는 예전 수업은 내 평가 계획서 → 기본 틀
        var a = await call(c.space, { action: 'aiList' }), mine = await window.ClassRule.planFor(c), rule = a.ok ? a.rule : null;
        st.planMine = mine.mine; st.rule = rule; st.limit = a.limit; st.plan = rule ? AP.normalize(rule) : mine.plan;
        $('grPlan').innerHTML = (rule ? '📏 이 수업의 기준 (학생이 본 것과 같음)' + (AP.sameCriteria(rule, mine.plan) ? '' : ' · ⚠️ 저장한 평가 계획서와 다름 (바꾸는 곳: ③ 보고서 AI 의 📏 이 수업의 AI 규칙)') : st.planMine ? '📝 내 평가 계획서' : '📝 기본 채점 기준표 (평가 계획서를 저장하지 않음 — ⚙ 설정 → 📖 수업 자료 → 📝 평가 계획서)') +
            ' · 요소 ' + st.plan.items.length + '개 · 만점 ' + AP.total(st.plan) + '점 · 붙여넣기 1회 −' + esc(st.plan.deduct.per) + '점 (최대 −' + esc(st.plan.deduct.max) + ')';
        var r = await call(c.space, { action: 'reportList' }), g = await call(c.space, { action: 'gradeList' });
        var df = await call(c.space, { action: 'defenseList' });
        if (!a.ok || !r.ok || !g.ok) { msg('⚠️ ' + (a.error || r.error || g.error), true); return; }
        st.asks = a.asks; st.seats = seatsOf(r.reports, a.asks, df.ok ? df.defenses : []); st.grades = {};
        g.grades.forEach(function (x) { var d = AG.unpack(x.data); if (d && d.grade) st.grades[x.id] = { status: x.status, grade: d.grade, cancel: Number(d.cancel) || 0, rep: d.rep || '', at: x.updatedAt }; });
        msg(st.seats.length ? '학생 ' + st.seats.length + '명 · 제출 ' + st.seats.filter(function (s) { return s.submitted; }).length + '명' : '아직 보고서가 없음.');
        renderRows();
        if (st.sel) renderDetail();
    }
    function gOf(s) { return st.grades[s.id] || null; }
    function rowState(s) { var g = gOf(s); return !g ? '' : g.status === 'done' ? '✅ 확정' : '🤖 AI 초안'; }
    function renderRows() {
        $('grRows').innerHTML = st.seats.length ? '<table class="ct-detail-table ct-gr-table"><thead><tr><th>학생</th><th>보고서</th><th>채점</th><th>총점</th></tr></thead><tbody>' +
            st.seats.map(function (s) {
                var g = gOf(s), t = g ? AG.totals(st.plan, g.grade, s.paste, g.cancel) : null, pn = s.paste.n + s.paste.big;
                return '<tr class="' + (s.id === st.sel ? 'on' : '') + '"><td><button type="button" class="secondary ct-gr-pick" data-gr="' + esc(s.id) + '">' + esc(s.jo) + '조 ' + (s.num ? esc(s.num) + '번' : '(번호 없음)') + '</button></td>' +
                    '<td>' + (s.submitted ? '✅ 제출' : '✏️ 쓰는 중') + (s.def ? ' · 🎓' + (s.def.status === 'done' ? '✅' : ' 진행 중') : '') + (pn ? ' · ⚠️📋' + pn : '') + '</td><td>' + (rowState(s) || '–') + '</td>' +
                    '<td>' + (t ? t.total + ' / ' + t.max + (t.open ? ' (' + t.open + ' 남음)' : '') : '–') + '</td></tr>';
            }).join('') + '</tbody></table>' : '';
    }
    function seatById(id) { return st.seats.filter(function (s) { return s.id === id; })[0] || null; }

    // ---------- AI 채점 ----------
    async function gradeOne(s) {
        if (!keyNow() || !modelNow()) return { ok: false, error: '위 🔑 API 키·모델을 먼저 넣기.' };
        var pr = AG.buildPrompt(st.plan, s.rep, s.asks, expName(st.cls), s.def, RA.expFacts(st.plan.exp));
        var res = await RA.callAI({ provider: provNow(), model: modelNow(), key: keyNow(), system: pr.system, user: RA.maskPersonal(pr.user), maxTokens: pr.maxTokens, cache: { len: pr.system.length }, timeoutMs: 120000 });
        if (!res.ok) return { ok: false, error: res.error };
        var p = AG.parseAnswer(res.text, st.plan, s.rep, s.asks, s.def, { aiOff: st.limit === 0 });
        if (!p.ok) return p;
        var old = gOf(s), cancel = old ? old.cancel : 0;
        var sv = await save(s, p.grade, cancel, 'ai');
        if (!sv.ok) return sv;
        return { ok: true, missing: p.missing };
    }
    async function save(s, grade, cancel, status) {
        var t = AG.totals(st.plan, grade, s.paste, cancel);
        var data = AG.pack({ v: 1, rep: s.rep.id, grade: grade, cancel: cancel, plan: st.plan.title || '' });
        if (!data) return { ok: false, error: '채점 내용이 너무 긺.' };
        var r = await call(st.cls.space, { action: 'gradeSave', id: s.id, jo: s.jo, num: s.num, status: status, total: t.total, max: t.max, data: data });
        if (r.ok) st.grades[s.id] = { status: status, grade: grade, cancel: cancel, rep: s.rep.id, at: new Date().toISOString() };
        return r;
    }
    async function gradeAll() {
        var list = st.seats.filter(function (s) { return s.submitted && !(gOf(s) && gOf(s).status === 'done'); });
        if (!list.length) { msg('AI 채점할 보고서가 없음 (제출한 보고서만, 확정한 학생은 뺌).'); return; }
        if (!keyNow() || !modelNow()) { msg('⚠️ 위 🔑 API 키·모델을 먼저 넣기.', true); return; }
        var redo = list.filter(function (s) { return gOf(s); }).length;
        if (redo && !await LabKit.confirm('초안이 이미 있는 학생 ' + redo + '명도 다시 채점할까?', { text: '선생님이 고친 초안도 바뀜.', ok: '다시 채점' })) return;
        if (st.running) return;
        st.running = true; st.stop = false; $('grStop').hidden = false; $('grAll').disabled = true;
        var ok = 0, bad = [];
        for (var i = 0; i < list.length && !st.stop; i++) {
            msg('🤖 ' + (i + 1) + ' / ' + list.length + ' — ' + list[i].jo + '조 ' + (list[i].num || '') + '번 채점하는 중…');
            var r = await gradeOne(list[i]);
            if (r.ok) ok++; else { bad.push(list[i].jo + '조 ' + (list[i].num || '') + '번: ' + r.error); if (/키|key|401|403/i.test(r.error)) break; }
            renderRows();
        }
        st.running = false; $('grStop').hidden = true; $('grAll').disabled = false;
        msg((st.stop ? '■ 멈춤. ' : '') + '✅ ' + ok + '명 AI 초안' + (bad.length ? ' · ⚠️ ' + bad.length + '명 못 함 — ' + bad[0] : '') + '. 학생을 눌러 확인하고 ✅ 확정하기.', !!bad.length);
        renderRows(); if (st.sel) renderDetail();
    }

    // ---------- 학생 한 명 보기 ----------
    function secName(k) { return AG.secLabel(k, st.plan.flow); }
    // keep = 선생님이 고치는 중인 것(st.draft)을 그대로 두고 다시 그림
    function renderDetail(keep) {
        var s = seatById(st.sel), el = $('grDetail');
        if (!s) { el.innerHTML = '<p class="note">왼쪽에서 학생을 고르기.</p>'; return; }
        var g = gOf(s);
        if (!keep || !st.draft || st.draft.id !== s.id) st.draft = { id: s.id, grade: g ? JSON.parse(JSON.stringify(g.grade)) : { items: {}, marks: [] }, cancel: g ? g.cancel : 0, dirty: false };
        var grade = st.draft.grade, cancel = st.draft.cancel;
        var head = '<h3>' + esc(s.jo) + '조 ' + (s.num ? esc(s.num) + '번' : '') + ' · ' + (s.submitted ? '✅ 제출' : '✏️ 쓰는 중 (제출 전)') + ' · ' + (rowState(s) || '미채점') + (st.draft.dirty ? ' · ✏️ 고친 것 저장 전' : '') +
            (s.reports.length > 1 ? ' <small>(기기 ' + s.reports.length + '대 — ' + (s.rep.submitted ? '제출한' : '최근') + ' 보고서를 채점)</small>' : '') + '</h3>';
        var items = st.plan.items.map(function (it) {
            var x = grade.items[it.key] || { li: -1, score: null, why: '', quote: '', qok: false, by: '' };
            var opts = '<option value="-1">— 고르기</option>' + (it.kind === 'prompt' || it.kind === 'defense' ? '<option value="skip"' + (x.skip ? ' selected' : '') + '>빼고 환산 (할 수 없었음)</option>' : '') + it.levels.map(function (l, i) { return '<option value="' + i + '"' + (i === x.li ? ' selected' : '') + '>' + esc(l.label) + ' (' + esc(l.score) + '점)</option>'; }).join('');
            return '<div class="ct-gr-item" data-key="' + esc(it.key) + '"><div class="ct-gr-ihead"><b>' + esc(it.name) + '</b> <small>배점 ' + esc(it.max) + '</small>' +
                '<select data-lv="' + esc(it.key) + '" aria-label="' + esc(it.name) + ' 수준">' + opts + '</select>' +
                (x.by === 'teacher' ? ' <small>✏️ 선생님</small>' : x.by === 'ai' ? ' <small>🤖 AI</small>' : '') + '</div>' +
                (x.li >= 0 && it.levels[x.li] && it.levels[x.li].desc ? '<p class="note">기준: ' + esc(it.levels[x.li].desc) + '</p>' : '') +
                (x.why ? '<p>💬 ' + esc(x.why) + '</p>' : '') +
                (x.quote ? '<p class="ct-gr-quote">' + (x.qok ? '✔ ' : '⚠ 학생 글에서 찾지 못한 인용 — ') + '“' + esc(x.quote) + '”</p>' : '') + '</div>';
        }).join('');
        var marks = (grade.marks || []).length ? '<details class="ct-gr-marks"><summary>🤖 AI 질문 ' + grade.marks.length + '개 — 프롬프트 평가</summary><ol>' +
            grade.marks.map(function (m, i) { var q = AG.usedAsks(s.asks)[i] || {};
                return '<li>' + esc(String(q.prompt || '').slice(0, 160)) + '<br><small>' + [m.specific ? '✔ 구체적' : '✘ 구체성 부족', m.thinking ? '✔ 생각을 물음' : '✘ 답을 대신 써 달라', m.basis ? '✔ 자료 붙임' : '✘ 자료 없음', m.verify ? '✔ 답을 확인하거나 고침' : '✘ 확인 · 고침 없음'].join(' · ') + '</small></li>'; }).join('') + '</ol></details>' : '';
        var pn = s.paste.n + s.paste.big;
        var paste = '<div class="ct-gr-paste">📋 붙여넣기 ' + s.paste.n + '번' + (s.paste.big ? ' · 한꺼번에 많이 입력 ' + s.paste.big + '번' : '') +
            (pn ? ' · 감점에서 뺄 횟수 <input type="number" id="grCancel" min="0" max="' + pn + '" value="' + esc(cancel) + '" aria-label="감점에서 뺄 횟수"> <small>(학생 말을 듣고 정당한 입력이면)</small>' : '') + '</div>';
        var text = '<details class="ct-gr-text"><summary>📄 보고서 글 보기</summary>' + Object.keys(s.rep.sections || {}).map(function (k) {
            return '<h4>' + esc(secName(k)) + '</h4><p>' + esc(s.rep.sections[k] || '(비어 있음)').replace(/\n/g, '<br>') + '</p>'; }).join('') + '</details>';
        var AD = window.AssessDefense, hasDefItem = st.plan.items.some(function (it) { return it.kind === 'defense'; });
        var def = s.def && AD ? '<details class="ct-gr-text ct-gr-def"' + (hasDefItem ? ' open' : '') + '><summary>🎓 AI 디펜스 — ' + (s.def.status === 'done' ? '✅ 마침' : '진행 중') + ' · 답 ' + AD.answered(s.def) + '개' +
            (s.def.paste ? ' · 📋 막은 붙여넣기 ' + esc(s.def.paste) + '번' : '') + '</summary><ol>' + AD.turns(s.def).map(function (x) {
                return '<li><b>🤖 ' + esc(x.q) + '</b><br>' + (x.a ? (x.how === 'say' ? '🎤 ' : '⌨️ ') + esc(x.a).replace(/\n/g, '<br>') : '<span class="note">(답 없음)</span>') + '</li>'; }).join('') + '</ol></details>' :
            hasDefItem ? '<p class="note">🎓 이 학생은 아직 AI 디펜스를 하지 않음.</p>' : '';
        el.innerHTML = head + '<div id="grTot" class="ct-gr-total"></div>' + items + compareHtml(s, grade) + marks + paste + def + text +
            '<div class="ct-row ct-gr-btns"><button type="button" id="grSave" class="secondary">💾 초안으로 저장</button><button type="button" id="grDone" class="good">✅ 확정</button>' +
            '<button type="button" id="grRedo" class="secondary">🤖 이 학생 다시 AI 채점</button></div><p id="grDMsg" class="note" role="status" aria-live="polite"></p>';
        showTotal();
    }
    // 🔎 AI 답과 비교: 항목마다 그때 초안·질문 | 사이트 AI 힌트 | 최종 글을 나란히, 아래에 AI 의 비교와 선생님 판단
    function compareHtml(s, grade) {
        var secs = AG.compareSecs(s.asks, st.plan.flow), rej = s.asks.filter(function (q) { return q.status === 'reject'; }).length;
        var note = rej ? ' <small>되물은 질문 ' + rej + '번</small>' : '';
        if (!secs.length) return '<p class="note">🔎 사이트 AI 답을 받은 질문이 없어 비교할 것이 없음.' + note + '</p>';
        var br = function (t) { return esc(t).replace(/\n/g, '<br>'); };
        return '<section class="ct-gr-cmp"><h4>🔎 AI 답과 비교' + note + '</h4><p class="note">다르다고 다른 AI 를 썼다는 뜻은 아님. ⚠️ 가 붙은 항목은 읽어 보고 판단을 고르기. 점수에는 저절로 들어가지 않음.</p>' + secs.map(function (c) {
            var x = (grade.compare || []).filter(function (y) { return y.key === c.key; })[0], fl = AG.flagged(x);
            return '<details' + (fl ? ' open' : '') + ' class="' + (fl ? 'flag' : '') + '"><summary>' + (fl ? '⚠️ ' : '') + '<b>' + esc(c.name) + '</b> — ' + (x ? esc(AG.REL[x.rel] || 'AI 가 비교하지 못함') : 'AI 채점을 하면 비교가 나옴') + (x && x.judge ? ' · 👩‍🏫 ' + esc(AG.JUDGE[x.judge]) : '') + '</summary>' +
                '<div class="ct-gr-cols"><div><h5>① 그때 초안과 질문</h5>' + c.asks.map(function (q) { return '<p>' + (q.draft ? br(q.draft) : '<span class="note">(초안을 함께 보내지 않음)</span>') + '</p>' + (q.think ? '<p><b>내 생각</b> ' + br(q.think) + '</p>' : '') + '<p>🙋 ' + br(q.prompt) + '</p>'; }).join('<hr>') + '</div>' +
                '<div><h5>② 사이트 AI 힌트</h5>' + c.asks.map(function (q) { return '<p>' + br(q.answer) + '</p>' + (q.verify ? '<p>✍️ ' + br(q.verify) + '</p>' : ''); }).join('<hr>') + '</div>' +
                '<div><h5>③ 낸 보고서</h5><p>' + (br((s.rep.sections || {})[c.key] || '') || '<span class="note">(비어 있음)</span>') + '</p></div></div>' +
                (x ? (x.why ? '<p>💬 ' + esc(x.why) + '</p>' : '') + (x.aq ? '<p class="ct-gr-quote">' + (x.aok ? '✔' : '⚠ AI 답에서 찾지 못한 인용') + ' 힌트 “' + esc(x.aq) + '”</p>' : '') + (x.rq ? '<p class="ct-gr-quote">' + (x.rok ? '✔' : '⚠ 보고서에서 찾지 못한 인용') + ' 보고서 “' + esc(x.rq) + '”</p>' : '') +
                    (x.run ? '<p>📎 힌트와 글자까지 같은 부분: “' + esc(x.run) + '”</p>' : '') +
                    '<label class="ct-gr-judge">👩‍🏫 선생님 판단 <select data-cj="' + esc(c.key) + '"><option value="">— 판단 전</option>' + Object.keys(AG.JUDGE).map(function (k) { return '<option value="' + k + '"' + (x.judge === k ? ' selected' : '') + '>' + esc(AG.JUDGE[k]) + '</option>'; }).join('') + '</select></label>' : '') + '</details>';
        }).join('') + '</section>';
    }
    // 확정 전에 판단해야 하는 항목 (⚠️ 인데 판단 전 · 아직 학생과 이야기하기로 둔 것)
    function toJudge(grade) { return (grade.compare || []).filter(function (x) { return x.judge === 'talk' || AG.flagged(x) && !x.judge; }); }
    function showTotal() {
        var s = seatById(st.sel); if (!s || !$('grTot')) return;
        var t = AG.totals(st.plan, st.draft.grade, s.paste, st.draft.cancel);
        $('grTot').innerHTML = '총점 <b>' + t.total + '</b> / ' + t.max + ' <small>(요소 합 ' + (t.skipped ? t.raw + ' → ' + t.max + '점 만점으로 환산 ' + t.sum : t.sum) + (t.deduct ? ' − 붙여넣기 ' + t.deduct : '') + ')' + (t.open ? ' · 아직 안 정한 요소 ' + t.open + '개' : '') + '</small>';
    }

    $('grOpen').addEventListener('click', open);
    $('grClose').addEventListener('click', function () { st.stop = true; dlg.close ? dlg.close() : dlg.removeAttribute('open'); });
    dlg.addEventListener('cancel', function () { st.stop = true; });
    $('grAll').addEventListener('click', gradeAll);
    $('grStop').addEventListener('click', function () { st.stop = true; msg('■ 지금 학생을 마치고 멈추기…'); });
    $('grCsv').addEventListener('click', function () {
        if (!st.plan) return;
        var rows = st.seats.map(function (s) { var g = gOf(s); return { jo: s.jo, num: s.num, group: s.group, submitted: s.submitted, status: g ? g.status : '', grade: g ? g.grade : null, paste: s.paste, cancel: g ? g.cancel : 0 }; });
        var blob = new Blob([AG.gradeCsv(st.plan, rows)], { type: 'text/csv;charset=utf-8' }), a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = '채점-' + st.cls.classCode + '.csv'; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    });
    $('grRows').addEventListener('click', async function (e) { var b = e.target.closest('[data-gr]'); if (!b) return;
        if (st.draft && st.draft.dirty && st.draft.id !== b.getAttribute('data-gr') && !await LabKit.confirm('저장하지 않고 다른 학생으로 갈까?', { text: '고친 점수를 아직 저장하지 않음.', ok: '저장하지 않고 가기', danger: true })) return;
        st.sel = b.getAttribute('data-gr'); renderRows(); renderDetail();
        if (getComputedStyle($('grRows').parentNode.parentNode).gridTemplateColumns.split(' ').length < 2 && $('grDetail').scrollIntoView) $('grDetail').scrollIntoView({ block: 'start' });   // 한 칸(세로)일 때 아래 학생 보기로
    });
    $('grDetail').addEventListener('change', function (e) {
        var k = e.target.getAttribute('data-lv');
        if (k != null && e.target.value === 'skip') { AG.setSkip(st.draft.grade, k); st.draft.dirty = true; renderDetail(true); return; }
        var cj = e.target.getAttribute('data-cj');
        if (cj != null) { (st.draft.grade.compare || []).forEach(function (x) { if (x.key === cj) x.judge = e.target.value; }); st.draft.dirty = true; return; }
        if (k != null) { AG.setLevel(st.plan, st.draft.grade, k, Number(e.target.value)); if (Number(e.target.value) < 0) st.draft.grade.items[k].score = null; st.draft.dirty = true; renderDetail(true); return; }
        if (e.target.id === 'grCancel') { st.draft.cancel = Math.max(0, Math.floor(Number(e.target.value) || 0)); st.draft.dirty = true; showTotal(); }
    });
    $('grDetail').addEventListener('click', async function (e) {
        var id = e.target.id, s = seatById(st.sel); if (!s || !/^gr(Save|Done|Redo)$/.test(id)) return;
        var m = $('grDMsg'); m.className = 'note';
        if (id === 'grRedo') {
            if (gOf(s) && !await LabKit.confirm('이 학생을 AI 로 다시 채점할까?', { text: '고친 내용이 바뀜.', ok: '다시 채점' })) return;
            m.textContent = '🤖 채점하는 중…'; e.target.disabled = true;
            var r = await gradeOne(s); e.target.disabled = false;
            if (!r.ok) { m.className = 'note err'; m.textContent = '⚠️ ' + r.error; return; }
            renderRows(); renderDetail(); $('grDMsg').textContent = '✅ AI 초안을 새로 만듦' + (r.missing.length ? ' — ' + r.missing.join('·') + ' 은 선생님이 고르기.' : '.');
            return;
        }
        var done = id === 'grDone', t = AG.totals(st.plan, st.draft.grade, s.paste, st.draft.cancel);
        if (done && t.open) { m.className = 'note err'; m.textContent = '⚠️ 아직 안 정한 요소가 ' + t.open + '개 있음. 수준을 고르기.'; return; }
        var tj = done ? toJudge(st.draft.grade) : [];
        if (tj.length) { m.className = 'note err'; m.textContent = '⚠️ AI 답과 비교에서 판단이 남은 항목: ' + tj.map(function (x) { return secName(x.key); }).join(' · ') + '. 인정함 / 인정하지 않음을 고르기.'; return; }
        m.textContent = '⏳ 저장하는 중…';
        var sv = await save(s, st.draft.grade, st.draft.cancel, done ? 'done' : 'ai');
        if (!sv.ok) { m.className = 'note err'; m.textContent = '⚠️ ' + sv.error; return; }
        renderRows(); renderDetail(); $('grDMsg').textContent = done ? '✅ 확정함 (' + t.total + ' / ' + t.max + '점).' : '💾 초안으로 저장함.';
    });
    window.__teacherGrade = { state: st, open: open, load: load };
})();
