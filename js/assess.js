/* 📝 평가 계획서 · 채점 기준표 화면 (projects/assess.html, 2026-12-09)
   - 실험 + 진행 방법(7단계/가설연역) 고르기 → ① 기본 정보 ② 채점 기준표(카드 끌어 순서·누르면 고치는 창) ③ 감점·AI 규칙 ④ 미리보기
   - 저장: 선생님 구글 계정 (js/lab-store.js assessPlanSave → Firestore assessPlans/{uid}/plans/{exp 또는 exp-hd})
   - 모양·기본 틀·인쇄 글: js/assess-plan.js */
(function () {
    'use strict';
    var $ = function (id) { return document.getElementById(id); };
    var AP = window.AssessPlan, CC = window.ClassCloud, Store = window.LabStore, LabUI = window.LabUI;
    // 실험 페이지가 학생에게 보이는 평가 기준을 그대로 기본 틀로 (학생 화면과 같은 요소·비중)
    if (window.VRocketMath && window.VRocketMath.RUBRIC) AP.registerRubric(window.VRocketMath.RUBRIC);
    var SEC_NAMES = Object.keys(AP.BASE).map(function (k) { return { key: k, name: AP.BASE[k][0] }; });
    var st = { user: null, flow: 'report', exp: '', plan: null, saved: {}, dirty: false, edit: -1, tabs: null };

    function esc(s) { return AP.esc(s); }
    function call(body) { return Store.call('lab:', body); }
    function expList() { return Object.keys(CC.EXPS).filter(function (k) { return /^[a-z0-9]+$/.test(k) && CC.EXPS[k].flows; }); }
    function planId(exp, flow) { return exp + (flow === 'hd' ? '-hd' : ''); }
    function expName(exp) { return (CC.EXPS[exp] && CC.EXPS[exp].name) || exp; }

    // ---------- 로그인 ----------
    function showLogin() {
        $('loginCard').hidden = false; $('viewPick').hidden = true; $('viewEdit').hidden = true;
        $('loginNow').textContent = '선생님 구글 로그인이 필요함.';
        $('btnLogin').hidden = false;
    }
    $('btnLogin').addEventListener('click', function () {
        $('loginMsg').textContent = '⏳ 로그인 창을 여는 중…';
        Store.signInGoogle().then(function () { $('loginMsg').textContent = ''; }, function (e) { $('loginMsg').textContent = '⚠ 로그인하지 못함: ' + (e && e.message || e); });
    });
    Store.onUser(function (u) {
        if (st.user && u && u.google && st.user.uid === u.uid) return;
        st.user = u;
        if (!u || !u.google) { showLogin(); return; }
        $('loginCard').hidden = true;
        var m = /[#&]plan=([a-z0-9]+)(-hd)?/.exec(location.hash);
        if (m && expList().indexOf(m[1]) >= 0) openPlan(m[1], m[2] ? 'hd' : 'report'); else showPick();
    });

    // ---------- 1) 실험 고르기 ----------
    async function showPick() {
        if (st.dirty) {
            if (!await LabKit.confirm('저장하지 않은 내용이 있음. 버리고 나갈까?', { ok: '버리고 나가기', danger: true })) return;
            await LabKit.settled();   // 바로 아래에서 주소를 바꿈
        }
        setDirty(false); st.exp = '';
        if (location.hash) history.replaceState(null, '', location.pathname + location.search);
        $('viewEdit').hidden = true; $('viewPick').hidden = false;
        drawPick();
        $('pickMsg').textContent = '⏳ 저장해 둔 계획서를 확인하는 중…';
        call({ action: 'assessPlanList' }).then(function (r) {
            st.saved = {};
            if (r && r.ok) { r.plans.forEach(function (p) { st.saved[p.id] = p.updatedAt || true; }); $('pickMsg').textContent = ''; }
            else $('pickMsg').textContent = '⚠ ' + ((r && r.error) || '확인하지 못함');
            drawPick();
        });
    }
    function drawPick() {
        Array.prototype.forEach.call($('flowSeg').querySelectorAll('button'), function (b) { b.classList.toggle('on', b.dataset.flow === st.flow); b.setAttribute('aria-pressed', b.dataset.flow === st.flow ? 'true' : 'false'); });
        $('pickGrid').innerHTML = expList().map(function (k) {
            var e = CC.EXPS[k];
            return '<button type="button" class="pick-card" data-exp="' + k + '"><span class="ic">' + esc(e.icon || '🧪') + '</span><b>' + esc(e.name) + '</b>' +
                '<small>' + (st.saved[planId(k, st.flow)] ? '✏️ 저장한 계획서 있음' : '기본 틀') + '</small></button>';
        }).join('');
    }
    $('flowSeg').addEventListener('click', function (ev) { var b = ev.target.closest('[data-flow]'); if (b) { st.flow = b.dataset.flow; drawPick(); } });
    $('pickGrid').addEventListener('click', function (ev) { var b = ev.target.closest('[data-exp]'); if (b) openPlan(b.dataset.exp, st.flow); });
    $('btnBack').addEventListener('click', showPick);

    // ---------- 2) 고치기 ----------
    function openPlan(exp, flow) {
        st.exp = exp; st.flow = flow;
        $('viewPick').hidden = true; $('viewEdit').hidden = false;
        $('expTitle').textContent = (CC.EXPS[exp].icon || '') + ' ' + expName(exp) + ' · ' + (flow === 'hd' ? '가설연역' : '7단계');
        history.replaceState(null, '', '#plan=' + planId(exp, flow));
        $('saveMsg').textContent = '⏳ 불러오는 중…';
        if (!st.tabs) st.tabs = LabUI.initTabs($('asTabs'), { start: 'info', onShow: function (t) { if (t === 'preview') drawPreview(); } });
        call({ action: 'assessPlanGet', id: planId(exp, flow) }).then(function (r) {
            if (!r || !r.ok) { $('saveMsg').textContent = '⚠ ' + ((r && r.error) || '불러오지 못함'); st.plan = AP.defaultPlan(exp, { flow: flow, expName: expName(exp) }); }
            else if (r.plan) { st.plan = AP.normalize(r.plan); st.plan.exp = exp; st.plan.flow = flow; $('saveMsg').textContent = '✅ 저장한 계획서를 불러옴' + (r.updatedAt ? ' (' + r.updatedAt.slice(0, 10) + ')' : ''); }
            else { st.plan = AP.defaultPlan(exp, { flow: flow, expName: expName(exp) }); $('saveMsg').textContent = '기본 틀임. 고친 뒤 💾 저장하면 내 계정에 남음.'; }
            setDirty(false); fillInfo(); drawItems(); stdNote(!(r && r.ok && r.plan));
        });
    }
    // 기본 틀에 성취기준을 미리 채운 실험(발포 비타민 로켓 · 플랑크)이면 '학교 교육과정에 맞게 고치기' 한 줄을 보임. 저장한 계획서를 불러왔으면 숨김
    function stdNote(isDefault) { $('stdNote').hidden = !(isDefault && st.plan && st.plan.standards.length); }
    function setDirty(on) { st.dirty = !!on; $('dirtyMsg').textContent = on ? '● 저장 안 함' : ''; }
    window.addEventListener('beforeunload', function (e) { if (st.dirty) { e.preventDefault(); e.returnValue = ''; } });

    // ① 기본 정보
    var INFO = { fTitle: 'title', fGrade: 'grade', fSubject: 'subject', fArea: 'area', fWeight: 'weight', fWhen: 'when', fMethod: 'method' };
    function fillInfo() {
        var p = st.plan;
        Object.keys(INFO).forEach(function (id) { $(id).value = p[INFO[id]] == null ? '' : p[INFO[id]]; });
        $('fStandards').value = p.standards.join('\n');
        $('fPer').value = p.deduct.per; $('fMax').value = p.deduct.max; $('fBig').checked = !!p.deduct.big;
        p.ai = AP.aiRule(p.ai); $('fAiPer').value = p.ai.per; $('fAiThink').checked = p.ai.think; drawRules();
    }
    function readInfo() {
        var p = st.plan;
        Object.keys(INFO).forEach(function (id) { p[INFO[id]] = id === 'fWeight' ? Number($(id).value) || 0 : $(id).value; });
        p.standards = $('fStandards').value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
        p.deduct = { per: Number($('fPer').value) || 0, max: Number($('fMax').value) || 0, big: $('fBig').checked };
        p.ai = AP.aiRule({ per: $('fAiPer').value, think: $('fAiThink').checked }); drawRules();
    }
    function drawRules() { $('aiRules').innerHTML = AP.aiRuleLines(st.plan.ai).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join(''); }
    Object.keys(INFO).concat(['fStandards', 'fPer', 'fMax', 'fBig', 'fAiPer', 'fAiThink']).forEach(function (id) {
        $(id).addEventListener('input', function () { if (st.plan) { readInfo(); setDirty(true); } });
        $(id).addEventListener('change', function () { if (st.plan) { readInfo(); setDirty(true); } });
    });

    // ② 채점 기준표 카드
    function drawItems() {
        var p = st.plan;
        $('totalPts').textContent = AP.total(p);
        $('itemList').innerHTML = p.items.map(function (it, i) {
            var secs = it.secs.map(function (s) { return AP.BASE[s] ? AP.BASE[s][0] : s; }).join('·');
            return '<li class="as-item" draggable="true" data-i="' + i + '"><span class="grip" aria-hidden="true">⠿</span>' +
                '<button type="button" class="main" data-open="' + i + '"><b>' + esc(it.name) + '</b><small>' + esc(AP.KINDS[it.kind]) + (secs ? ' · ' + esc(secs) : '') + ' · ' +
                it.levels.map(function (l) { return esc(l.label) + ' ' + l.score; }).join(' / ') + '</small></button>' +
                '<span class="pts">' + it.max + '점</span>' +
                '<span class="mv"><button type="button" data-up="' + i + '" aria-label="위로"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
                '<button type="button" data-down="' + i + '" aria-label="아래로"' + (i === p.items.length - 1 ? ' disabled' : '') + '>↓</button></span></li>';
        }).join('');
        $('btnAdd').disabled = p.items.length >= AP.LIMITS.items;
    }
    function move(from, to) {
        var items = st.plan.items;
        if (to < 0 || to >= items.length || from === to) return;
        items.splice(to, 0, items.splice(from, 1)[0]);
        setDirty(true); drawItems();
    }
    $('itemList').addEventListener('click', function (ev) {
        var t = ev.target.closest('button'); if (!t) return;
        if (t.dataset.up != null) move(+t.dataset.up, +t.dataset.up - 1);
        else if (t.dataset.down != null) move(+t.dataset.down, +t.dataset.down + 1);
        else if (t.dataset.open != null) openItem(+t.dataset.open);
    });
    // 끌어 놓기 (마우스: HTML 끌기, 손가락: 꾹 눌러 끌기)
    var dragFrom = -1;
    $('itemList').addEventListener('dragstart', function (ev) { var li = ev.target.closest('.as-item'); if (!li) return; dragFrom = +li.dataset.i; li.classList.add('drag'); try { ev.dataTransfer.setData('text/plain', String(dragFrom)); ev.dataTransfer.effectAllowed = 'move'; } catch (e) { /* 무시 */ } });
    $('itemList').addEventListener('dragover', function (ev) { var li = ev.target.closest('.as-item'); if (!li || dragFrom < 0) return; ev.preventDefault(); markOver(li); });
    $('itemList').addEventListener('drop', function (ev) { var li = ev.target.closest('.as-item'); if (!li || dragFrom < 0) return; ev.preventDefault(); var to = +li.dataset.i; var f = dragFrom; dragFrom = -1; move(f, to); });
    $('itemList').addEventListener('dragend', function () { dragFrom = -1; markOver(null); Array.prototype.forEach.call(document.querySelectorAll('.as-item.drag'), function (x) { x.classList.remove('drag'); }); });
    function markOver(li) { Array.prototype.forEach.call(document.querySelectorAll('.as-item.over'), function (x) { if (x !== li) x.classList.remove('over'); }); if (li) li.classList.add('over'); }
    var touch = null;
    $('itemList').addEventListener('touchstart', function (ev) {
        var g = ev.target.closest('.grip'); if (!g) return;
        var li = g.closest('.as-item'); touch = { from: +li.dataset.i, li: li }; li.classList.add('drag');
    }, { passive: true });
    $('itemList').addEventListener('touchmove', function (ev) {
        if (!touch) return; ev.preventDefault();
        var p = ev.touches[0], el = document.elementFromPoint(p.clientX, p.clientY), li = el && el.closest && el.closest('.as-item');
        touch.to = li ? +li.dataset.i : touch.to; markOver(li);
    }, { passive: false });
    $('itemList').addEventListener('touchend', function () { if (!touch) return; var t = touch; touch = null; t.li.classList.remove('drag'); markOver(null); if (t.to != null) move(t.from, t.to); });
    $('btnAdd').addEventListener('click', function () {
        var n = 1; while (st.plan.items.some(function (it) { return it.key === 'my' + n; })) n++;
        st.plan.items.push(AP.newItem(n)); setDirty(true); drawItems(); openItem(st.plan.items.length - 1);
    });

    // 평가 요소 고치기 창
    $('dKind').innerHTML = Object.keys(AP.KINDS).map(function (k) { return '<option value="' + k + '">' + esc(AP.KINDS[k]) + '</option>'; }).join('');
    function openItem(i) {
        var it = st.plan.items[i]; if (!it) return;
        st.edit = i;
        $('dName').value = it.name; $('dKind').value = it.kind; $('dMax').value = it.max;
        $('dSecs').innerHTML = SEC_NAMES.map(function (s) { return '<label><input type="checkbox" value="' + s.key + '"' + (it.secs.indexOf(s.key) >= 0 ? ' checked' : '') + '> ' + esc(s.name) + '</label>'; }).join('');
        $('dPoints').value = (it.points || AP.PROMPT_POINTS).join('\n');
        drawLevels(it.levels); kindShow();
        $('itemDlg').showModal();
    }
    function kindShow() {
        var k = $('dKind').value;
        $('dSecsBox').hidden = k !== 'report';
        $('dPointsBox').hidden = k !== 'prompt';
    }
    $('dKind').addEventListener('change', function () {
        // 🎓 디펜스로 바꿨는데 수준 설명이 비어 있으면 기본 기준을 채움
        var lv = readLevels();
        if ($('dKind').value === 'defense' && lv.every(function (l) { return !String(l.desc || '').trim(); })) {
            var max = Number($('dMax').value) || 4; drawLevels(AP.makeLevels(max, AP.DEFENSE_LEVELS));
        }
        kindShow();
    });
    // 🎓 AI 디펜스 요소 더하기 (하나만)
    $('btnAddDef').addEventListener('click', function () {
        if (!st.plan) return;
        var at = st.plan.items.map(function (x) { return x.kind; }).indexOf('defense');
        if (at >= 0) { openItem(at); return; }
        if (st.plan.items.length >= AP.LIMITS.items) { LabKit.notice('평가 요소는 ' + AP.LIMITS.items + '개까지임', { kind: 'warn' }); return; }
        var it = AP.defenseItem(); if (st.plan.items.some(function (x) { return x.key === it.key; })) it.key = 'defense2';
        st.plan.items.push(it); setDirty(true); drawItems(); openItem(st.plan.items.length - 1);
    });
    function drawLevels(levels) {
        $('dLevels').innerHTML = levels.map(function (l, j) {
            return '<div class="as-lv" data-j="' + j + '"><input class="lvLabel" maxlength="10" value="' + esc(l.label) + '" aria-label="수준 이름">' +
                '<input class="lvScore" type="number" min="0" max="20" inputmode="numeric" value="' + l.score + '" aria-label="점수">' +
                '<textarea class="lvDesc" rows="2" maxlength="300" aria-label="이 수준의 설명">' + esc(l.desc) + '</textarea>' +
                '<button type="button" data-rmlv="' + j + '" aria-label="이 수준 빼기"' + (levels.length <= 2 ? ' disabled' : '') + '>✕</button></div>';
        }).join('');
        $('dAddLv').disabled = levels.length >= AP.LIMITS.levels;
    }
    function readLevels() {
        return Array.prototype.map.call($('dLevels').querySelectorAll('.as-lv'), function (row) {
            return { label: row.querySelector('.lvLabel').value.trim() || '-', score: Number(row.querySelector('.lvScore').value) || 0, desc: row.querySelector('.lvDesc').value };
        });
    }
    $('dLevels').addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-rmlv]'); if (!b) return;
        var lv = readLevels(); lv.splice(+b.dataset.rmlv, 1); drawLevels(lv);
    });
    $('dAddLv').addEventListener('click', function () { var lv = readLevels(); lv.push({ label: '', score: 0, desc: '' }); drawLevels(lv); });
    $('dAuto').addEventListener('click', function () {
        var max = Number($('dMax').value) || 0, lv = readLevels(), n = lv.length;
        lv.forEach(function (l, j) { l.score = n > 1 ? Math.round(max * (n - 1 - j) / (n - 1)) : max; });
        drawLevels(lv);
    });
    $('dCancel').addEventListener('click', function () { $('itemDlg').close(); });
    $('dDel').addEventListener('click', async function () {
        if (!await LabKit.confirm('이 평가 요소를 뺄까?', { ok: '빼기', danger: true })) return;
        st.plan.items.splice(st.edit, 1); st.edit = -1; $('itemDlg').close(); setDirty(true); drawItems();
    });
    $('itemForm').addEventListener('submit', function (ev) {
        ev.preventDefault();
        var it = st.plan.items[st.edit]; if (!it) return;
        var max = Math.max(0, Math.min(AP.LIMITS.max, Math.round(Number($('dMax').value) || 0)));
        var lv = readLevels().map(function (l) { l.score = Math.max(0, Math.min(max, Math.round(l.score))); return l; });
        it.name = $('dName').value.trim() || '평가 요소'; it.kind = $('dKind').value; it.max = max; it.levels = lv;
        it.secs = it.kind === 'report' ? Array.prototype.map.call($('dSecs').querySelectorAll('input:checked'), function (x) { return x.value; }).slice(0, 4) : [];
        if (it.kind === 'prompt') it.points = $('dPoints').value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean); else delete it.points;
        st.plan = AP.normalize(st.plan);
        $('itemDlg').close(); setDirty(true); drawItems();
    });

    // ④ 미리보기·인쇄
    function drawPreview() { if (st.plan) $('preview').srcdoc = AP.planHtml(st.plan, expName(st.exp)); }
    $('btnPrint').addEventListener('click', function () {
        if (!st.plan) return;
        st.tabs && st.tabs.show ? st.tabs.show('preview') : drawPreview();
        var f = $('preview');
        f.srcdoc = AP.planHtml(st.plan, expName(st.exp));
        f.onload = function () { f.onload = null; try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { $('saveMsg').textContent = '⚠ 인쇄 창을 열지 못함. ④ 미리보기에서 Ctrl+P 를 누르기.'; } };
    });

    // 저장·되돌리기
    $('btnSave').addEventListener('click', function () {
        readInfo();
        var plan = AP.normalize(st.plan);
        $('btnSave').disabled = true; $('saveMsg').textContent = '⏳ 저장하는 중…';
        call({ action: 'assessPlanSave', id: planId(st.exp, st.flow), plan: plan }).then(function (r) {
            $('btnSave').disabled = false;
            if (r && r.ok) { st.plan = plan; st.saved[planId(st.exp, st.flow)] = true; setDirty(false); $('saveMsg').textContent = '✅ 내 계정에 저장함'; }
            else $('saveMsg').textContent = '⚠ 저장하지 못함: ' + ((r && r.error) || '알 수 없음');
        });
    });
    $('btnReset').addEventListener('click', async function () {
        if (!await LabKit.confirm('저장한 계획서를 지우고 기본 틀로 되돌릴까?', { ok: '기본 틀로 되돌리기', danger: true })) return;
        call({ action: 'assessPlanReset', id: planId(st.exp, st.flow) }).then(function (r) {
            if (r && r.ok) { delete st.saved[planId(st.exp, st.flow)]; st.plan = AP.defaultPlan(st.exp, { flow: st.flow, expName: expName(st.exp) }); setDirty(false); fillInfo(); drawItems(); stdNote(true); $('saveMsg').textContent = '↩ 기본 틀로 되돌림'; }
            else $('saveMsg').textContent = '⚠ 되돌리지 못함: ' + ((r && r.error) || '알 수 없음');
        });
    });
})();
