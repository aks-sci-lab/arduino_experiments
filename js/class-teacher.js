/* 수업 연결 (교사) — projects/class-teacher.html (2026-11-18 Firestore 로 바꿈)
   구글 로그인(사이트 Firebase, js/lab-store.js) → 수업 주인 = 이 계정. 다른 컴퓨터에서 로그인해도 '내 수업'이 그대로 보인다.
   ① 수업 만들기: 반·학생 수·조별 인원 → 조 나누기 미리보기 → 수업 코드·QR(…?c=수업코드&s=수업 공간) → 내 수업 목록
   ② 진행 보기: 조별 카드(조원의 단계·마지막 활동·측정 점 수·제출) — 학생 신호가 오면 바로 바뀜 + 5초마다 다시 그림(읽기 비용 없음)
      📥 자료 내려받기: 수업 전체·조별 CSV(UTF-8 BOM, 한 줄 = 한 회차), 전체 자료 JSON
   학생 자료는 만든 날부터 183일 뒤 저절로 지워진다(expireAt). 이름·학번은 받지 않는다. */
(function () {
    'use strict';
    // 이 페이지는 주소(#class=…)와 뒤로 가기를 스스로 다룸 → 부품이 방문 기록에 칸을 더하지 않게 (docs/kit.md)
    LabKit.backCloses = false;
    // 물음 팝업 (브라우저 기본 창 대신, 2026-12-28): 제목 · 설명 · 단추 이름 → true | false
    function sure(title, text, ok, danger) { return LabKit.confirm(title, { text: text, ok: ok, danger: !!danger }); }
    var CC = window.ClassCloud, LS = window.LabStore, CONFIG = window.PENDULUM_CONFIG || {};
    var $ = function (id) { return document.getElementById(id); };
    var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var POLL_MS = 5000;
    var state = { user: null, classes: [], watching: null, timer: null, last: null, detail: null, busy: false, liveOff: null, liveSpace: '' };
    function siteRoot() { return new URL('../', location.href).href; }
    // 첫 화면 = 진행 화면(학생과 함께 보는 화면). 수업 만들기·내려받기·보고서 AI·계정은 ⚙ 설정 안 (2026-11-20 선생님 결정)
    state.view = 'main';
    var tabs = LabUI.initTabs('#ctTabs', { key: 'class-teacher-settings', onShow: function (t) { if (state.view === 'settings') window.dispatchEvent(new CustomEvent('lab-teacher-tab', { detail: t })); } });
    // 📺 전자칠판 연결 (js/class-board.js): 로그인하지 않은 전자칠판이 선생님 폰 승인으로 그 수업 하나만 — ⚙ 설정·수업 만들기·지우기·내려받기·AI 없음
    function isBoard() { return !!(state.user && state.user.board); }
    function signed() { return !!(state.user && (state.user.google || state.user.board)); }
    function setView(v, tab) {
        if (isBoard()) v = 'main';
        state.view = v;
        var ok = signed();
        $('viewMain').hidden = !ok || v !== 'main';
        $('viewSettings').hidden = !ok || v !== 'settings';
        $('btnSettings').hidden = !ok || v !== 'main' || isBoard();
        $('btnMain').hidden = !ok || v !== 'settings';
        if (v === 'settings') { if (tab) tabs.show(tab); window.dispatchEvent(new CustomEvent('lab-teacher-tab', { detail: tabs.current() })); stopWatch(); renderDlFor(); }
        renderSub();
        window.scrollTo(0, 0);
    }
    // ----- 첫 화면 = 내 수업 목록 → 수업(#class=공간): 큰 QR → 진행 보기(#class=공간&view=run). 뒤로 가기로 앞 화면 (2026-11-20 선생님 의견) -----
    state.sub = 'list';
    function parseHash() {
        var m = /class=([a-z0-9]{24})/.exec(location.hash || '');
        var v = /view=(run|present)/.exec(location.hash || '');
        return m ? { space: m[1], sub: v ? v[1] : 'qr' } : { space: '', sub: 'list' };
    }
    function go(space, sub) {
        var h = space ? '#class=' + space + (sub === 'run' || sub === 'present' ? '&view=' + sub : '') : '';
        if ((location.hash || '') !== h) {
            if (h) location.hash = h;   // hashchange → route
            else { history.pushState(null, '', location.pathname + location.search); route(); }
        } else route();
    }
    function route() {
        var h = parseHash();
        if (h.space && state.view === 'settings') state.view = 'main';
        if (h.space && !state.loaded) { state.pendingRoute = true; return; }   // 수업 목록을 받은 뒤 다시
        var c = h.space ? byId(h.space) : null;
        if (h.space && !c) { state.sub = 'list'; $('listMsg').className = 'note err'; $('listMsg').textContent = '⚠️ 그 수업을 찾지 못함 (지웠거나 다른 계정의 수업).'; }
        else state.sub = h.sub;
        if (c && state.watching !== c.space) {
            // 발표 보기를 띄운 채 주소로 다른 수업에 감(즐겨찾기 · 붙여 넣은 링크 · 뒤로 가기): 앞 수업의 발표 보기를 먼저 닫음.
            // 보는 수업을 먼저 바꾸면 닫을 때의 장 기록(lesson.on = false · 앞 수업의 단계 · 장)이 새 수업 문서에 적히고, 앞 수업 학생 화면에는 👀 띠가 남았음 (2026-12-28 연수 가상 수업)
            if (pres && pres.space && pres.space !== c.space) closePresent();
            state.watching = c.space; state.last = null; state.detail = null; $('detail').hidden = true;
        }
        setView(state.view);
    }
    window.addEventListener('hashchange', route);
    window.addEventListener('popstate', route);
    // 📋 진행 상황 팝업: 발표 보기를 떠나지 않고 진행 화면(#runPane)을 그 위에 띄움 (같은 요소를 옮겨 실시간 갱신 그대로, 닫으면 제자리)
    var runHome = null, teachHome = [];
    function runPop(on) {
        var pane = $('runPane'), pop = $('runPop');
        if (on) {
            if (!pop.hidden) return;
            runHome = { p: pane.parentNode, n: pane.nextSibling };
            $('runPopBody').appendChild(pane); pane.hidden = false; pop.hidden = false;
            pane.classList.add('in-pop');
            // 🔧 선생님용(풀이 열기·예비 실험 값)은 팝업 안 '🔧 선생님용' 탭으로 옮김 (닫으면 제자리)
            teachHome = ['lessonTeach', 'setupTeach'].map(function (id) { var el = $(id); if (!el) return null; var h = { el: el, p: el.parentNode, n: el.nextSibling }; $('rpTeach').appendChild(el); return h; }).filter(Boolean);
            Array.prototype.forEach.call(document.querySelectorAll('#runPane .ct-rp'), function (el) { el.hidden = false; });
            if (!pane.getAttribute('data-rptab')) pane.setAttribute('data-rptab', '');
            var c = watched();
            if ($('btnRunPopDone') && c) $('btnRunPopDone').textContent = c.done ? '↩ 다시 진행 중으로' : '✅ 수업 마치기';
            if ($('runPopMsg')) { $('runPopMsg').className = 'note'; $('runPopMsg').textContent = ''; }
            renderPop();
            try { $('btnRunPopClose').focus(); } catch (e) { /* 무시 */ }
        } else {
            if (pop.hidden) return;
            pop.hidden = true;
            pane.classList.remove('in-pop');
            Array.prototype.forEach.call(document.querySelectorAll('#runPane .ct-rp'), function (el) { el.hidden = true; });
            teachHome.forEach(function (h) { h.p.insertBefore(h.el, h.n); }); teachHome = [];
            if (runHome) runHome.p.insertBefore(pane, runHome.n);
            runHome = null; pane.hidden = state.sub !== 'run';
        }
    }
    /* ---------- 📋 진행 상황 팝업 재배치 (2026-11-23 선생님 "팝업창에서도 정보의 중요성을 판단해서 화면 재배치", 고른 것 '한 화면 두 칸')
       ① 다음으로 넘어가도 되나 → 맨 위 요약 한 줄 ② 누구를 도와야 하나 → ⚠ 챙길 팀·조(이름과 함께) ③ 반 전체 → 팀·조마다 작은 칸(챙길 팀이 앞)
       ④ 단계 조작 → 오른쪽(#stageCard 를 그대로) ⑤ 🏆 결과판·📤 제출·🧩 → 작은 탭 ⑥ 🔧 선생님용 → 탭. 아직 0 인 숫자는 값이 생길 때만 ---------- */
    function popOpen() { return !$('runPop').hidden; }
    function renderPop() {
        if (!popOpen()) return;
        var c = watched(), st = state.last; if (!c) return;
        var team = c.mode === 'team', si = CC.stageInfo(c.exp, c.stage, c.flow);
        $('rpCareH').textContent = team ? '⚠ 챙길 팀' : '⚠ 챙길 조·학생';
        $('rpCellsH').textContent = team ? '👥 팀별 지금' : '👥 조별 지금';
        var care = [], cells = [], sum = [];
        var chip = function (cls, t) { return '<span class="ct-rp-c ' + cls + '">' + t + '</span>'; };
        if (!st) { $('rpSum').textContent = '⏳ 진행 자료를 받는 중…'; $('rpCare').innerHTML = ''; $('rpCells').innerHTML = ''; }
        else if (team) {
            var rows = state.boardRows || boardRows(st), joined = rows.filter(function (r) { return r.joined; });
            var cur = si && !si.all ? si.cur : '', part = si && (si.cur === 't1' || si.cur === 't2') ? si.cur : '';
            // 설명 화면을 띄우는 동안은 지금 장의 차시로 셈 (모두 연 수업에서도 '한 가지 값만'·'한 번만 잰 값' 이 맞게)
            if (c.lesson && c.lesson.on && (c.lesson.stage === 't1' || c.lesson.stage === 't2')) part = c.lesson.stage;
            var wait = cur ? joined.filter(function (r) { return r.doneStage === cur; }) : [];
            var behind = joined.filter(function (r) { return r.behind; }), off = joined.filter(function (r) { return r.off; });
            var still = stillRows(c, joined, part, cur);
            var idle = joined.filter(function (r) { return !r.off && r.state && r.state.idle; });
            sum.push('들어옴 <b>' + joined.length + ' / ' + rows.length + '</b>');
            if (cur) { sum.push('⏳ 끝내고 기다림 <b>' + wait.length + '</b>'); sum.push('하는 중 <b>' + (joined.length - wait.length) + '</b>'); }
            if (behind.length) sum.push('↩ 앞 단계 <b>' + behind.length + '</b>');
            if (off.length) sum.push('🔌 끊김 <b>' + off.length + '</b>');
            var tOk = rows.filter(function (r) { return r.tOk; }).length, hOk = rows.filter(function (r) { return r.hOk; }).length;
            if (tOk) sum.push('⏱ 시간 도전 성공 <b>' + tOk + '</b>'); if (hOk) sum.push('🎯 높이 도전 성공 <b>' + hOk + '</b>');
            var why = {};
            behind.forEach(function (r) { (why[r.jo] = why[r.jo] || []).push('↩ 앞 단계 (' + esc(r.step) + ')'); });
            off.forEach(function (r) { (why[r.jo] = why[r.jo] || []).push('🔌 끊김 ' + esc(CC.agoText(r.state.ago))); });
            still.forEach(function (r) { (why[r.jo] = why[r.jo] || []).push('🔧 한 가지 값만 잼'); });
            // 측정 장이 지났는데 하나도 안 잰 팀 (2026-12-11 점검: 잰 것 0 인 팀이 '챙길 팀 없음'으로 보임)
            // 2026-12-12 점검: 1차시에 잰 팀이 정리에서 '아직 하나도 안 잼'으로 보임 → 못 잰 차시를 말함
            zeroRows(c, joined, part).forEach(function (r) { (why[r.jo] = why[r.jo] || []).push(r.zeroParts.length > 1 ? '🚫 아직 하나도 안 잼' : '🚫 ' + (r.zeroParts[0] === 't1' ? '1차시' : '2차시') + ' 아직 안 잼'); });
            // (2026-12-06 같은 조건 반복을 빼서 '📏 한 번만 잰 값' 은 띄우지 않음)
            newRows(rows, Date.now()).forEach(function (r) { (why[r.jo] = why[r.jo] || []).push('🆕 새로 들어옴'); });
            rows.filter(function (r) { return r.free; }).forEach(function (r) { (why[r.jo] = why[r.jo] || []).push('🔁 새 폰 기다림'); });
            var handed = handedGet(c.space);   // 넘긴 자리를 새 폰이 다시 잡음 → 알림 (챙길 팀이 아니라 팀 칸에)
            idle.forEach(function (r) { (why[r.jo] = why[r.jo] || []).push('💤 5분+'); });
            // 🛠 만들기를 아직 못 끝낸 팀 (가상 수업 5차 상 1)
            joined.filter(function (r) { return r.build === 0; }).forEach(function (r) { (why[r.jo] = why[r.jo] || []).push('🛠 만들기 미완'); });
            care = rows.filter(function (r) { return why[r.jo]; }).map(function (r) { return '<li><b>' + esc(r.name) + '</b> ' + why[r.jo].join(' · ') + '</li>'; });
            cells = rows.slice().sort(function (a, b) { return (why[b.jo] ? 1 : 0) - (why[a.jo] ? 1 : 0); }).map(function (r) {
                return '<div class="ct-rp-cell' + (why[r.jo] ? ' care' : '') + (r.joined ? '' : ' empty') + '"><b>' + esc(r.name) + '</b><span>' + (r.joined ? esc(r.step) : '아직 안 들어옴') + '</span>' +
                    (r.points != null ? '<span class="note">잰 것 ' + esc(r.points) + '</span>' : '') +
                    // 🔁 폰을 바꿨거나 기억을 잃어 '같은 이름' 으로 막힌 팀: 이 자리를 새 폰에 넘김 (6차 상 1)
                    (r.free ? '<span class="note ct-rp-free">🔁 새 폰을 기다리기 — 같은 이름으로 들어오면 이어짐</span>'
                        : handed[r.jo] ? '<span class="note ct-rp-free">🔁 새 폰으로 이어 함</span><button type="button" class="ct-rp-hand" data-handjo="' + esc(r.jo) + '" data-handname="' + esc(r.name) + '">🔁 새 폰에 넘기기</button>'
                        : '<button type="button" class="ct-rp-hand" data-handjo="' + esc(r.jo) + '" data-handname="' + esc(r.name) + '">🔁 새 폰에 넘기기</button>') + '</div>';
            });
        } else {
            var s = CC.summarize(st), curI = si && !si.all ? si.gate.indexOf(si.cur) : -1, idleN = 0, fresh = stageFresh(c);
            var resI = si ? Math.max(si.gate.indexOf('result'), si.gate.indexOf('interpret')) : -1, resOpen = resI >= 0 && si.n > resI;
            sum.push('들어온 학생 <b>' + s.joined + ' / ' + s.total + '</b>');
            sum.push('하는 중 <b>' + s.active + '</b>');
            if (s.idle) sum.push('💤 5분+ <b>' + s.idle + '</b>');
            var rp = hasReport(st.exp) ? repCount(st) : null;
            if (hasData(st.exp)) sum.push('📤 측정값 보낸 조 <b>' + s.submittedGroups + ' / ' + s.groups.length + '</b>');
            if (rp != null) sum.push('📝 보고서 제출 <b>' + rp + ' / ' + s.total + '</b>명');
            var gWhy = {};
            s.groups.forEach(function (g) {
                g.members.forEach(function (m) {
                    if (!m.state || !m.state.joined || !m.st) return;
                    var k = si ? si.gate.indexOf(m.st.step) : -1;
                    if (m.state.idle) { idleN++; (gWhy[g.jo] = gWhy[g.jo] || []).push('💤 ' + m.num + '번'); }
                    else if (!fresh && curI > 0 && k >= 0 && k < curI) (gWhy[g.jo] = gWhy[g.jo] || []).push('↩ ' + m.num + '번 (' + esc(CC.stepName(st.exp, m.st.step, st.flow)) + ')');
                });
                if (!g.members.some(function (m) { return m.state && m.state.joined; })) (gWhy[g.jo] = gWhy[g.jo] || []).push('아직 아무도 안 들어옴');
                // 6 결과·7 결론까지 왔는데 측정값을 한 번도 안 보낸 조 (2026-12-09 양자점 가상 수업: 폰에 저장만·태블릿 단추를 못 찾음)
                else if (!(g.sub && g.sub.rows) && g.members.some(function (m) { return m.state && m.state.joined && m.st && /^(result|conclusion)$/.test(m.st.step); })) (gWhy[g.jo] = gWhy[g.jo] || []).push('📤 측정값 아직 안 보냄');
                // 열평형: 결과 단계를 연 뒤에도 조건 한 가지만 잰 조 (② 를 안 잼, 2026-12-09 가상 수업)
                if (resOpen && g.sub && g.sub.rows && g.sub.summary && Number(g.sub.summary['조건 수']) === 1) (gWhy[g.jo] = gWhy[g.jo] || []).push('📏 조건 하나만 잼 (② 아직)');
                // 발포 비타민 로켓(고등): 바꿀 것 말고 다른 것도 바뀐 회차 · 조건마다 3번 안 됨 (summary '함께 바뀜'·'최소 반복' 을 보내는 실험만)
                if (g.sub && g.sub.rows && g.sub.summary && Number(g.sub.summary['함께 바뀜']) > 0) (gWhy[g.jo] = gWhy[g.jo] || []).push('⚠ 두 가지가 함께 바뀐 회차 ' + Number(g.sub.summary['함께 바뀜']));
                if (resOpen && g.sub && g.sub.rows && g.sub.summary && g.sub.summary['최소 반복'] != null && Number(g.sub.summary['조건 수']) > 1 && Number(g.sub.summary['최소 반복']) < 3) (gWhy[g.jo] = gWhy[g.jo] || []).push('↕ 반복 ' + Number(g.sub.summary['최소 반복']) + '번 (3번 권장)');
            });
            care = s.groups.filter(function (g) { return gWhy[g.jo]; }).map(function (g) { return '<li><b>' + esc(g.jo) + '조</b> ' + gWhy[g.jo].join(' · ') + '</li>'; });
            cells = s.groups.slice().sort(function (a, b) { return (gWhy[b.jo] ? 1 : 0) - (gWhy[a.jo] ? 1 : 0); }).map(function (g) {
                var j = g.members.filter(function (m) { return m.state && m.state.joined; }), steps = {};
                j.forEach(function (m) { var k = CC.stepName(st.exp, m.st.step, st.flow); steps[k] = (steps[k] || 0) + 1; });
                var top = Object.keys(steps).sort(function (a, b) { return steps[b] - steps[a]; })[0] || '';
                var pts = j.reduce(function (n, m) { return n + (Number(m.st.points) || 0); }, 0);
                return '<button type="button" class="ct-rp-cell' + (gWhy[g.jo] ? ' care' : '') + (j.length ? '' : ' empty') + '" data-rpjo="' + esc(g.jo) + '"><b>' + esc(g.jo) + '조</b><span>' + j.length + ' / ' + g.members.length + '명' + (top ? ' · ' + esc(top) : '') + '</span>' +
                    '<span class="note">' + (hasData(st.exp) ? (pts ? '점 ' + pts + ' · ' : '') + (g.sub && g.sub.rows ? '📤 보냄' : '아직 안 보냄')
                        // 측정값이 없는 수업(교사 연수): '아직 안 보냄' 대신 '✅ 활동 완료' 누른 사람 수 (2026-12-21 4교시 연수 가상 수업, 12-22 단추 이름을 연수 말투로)
                        : (j.length ? '✅ 활동 완료 ' + j.filter(function (m) { return m.st.submitted; }).length + ' / ' + j.length + '명' : '')) + '</span></button>';
            });
        }
        if (st) {
            $('rpSum').innerHTML = sum.join(' <span class="ct-rp-dot">·</span> ');
            $('rpCare').innerHTML = care.length ? '<ul>' + care.join('') + '</ul>' : '<p class="note">✅ 지금 챙길 ' + (team ? '팀이' : '조가') + ' 없음</p>';
            $('rpCells').innerHTML = cells.join('');
        }
        // 작은 탭: 팀 수업 = 🏆 결과판 · 🔧 선생님용 / 조 수업 = 📤 제출(조별 카드) · 🧩 모아 보기 · 🔬(있으면) · 🔧 선생님용
        var tabs = team ? [['board', '🏆 결과판']] : [['sub', '📤 제출']];
        if (!team && !$('gatherCard').hidden) tabs.push(['gather', '🧩 모아 보기']);
        if (!$('planckCard').hidden) tabs.push(['planck', '🔬 결과']);
        if ($('rpTeach').children.length) tabs.push(['teach', '🔧 선생님용']);
        var cur2 = $('runPane').getAttribute('data-rptab') || '';
        if (cur2 && !tabs.some(function (t) { return t[0] === cur2; })) { cur2 = ''; $('runPane').setAttribute('data-rptab', ''); }
        var html = tabs.map(function (t) { return '<button type="button" data-rptab="' + t[0] + '" aria-pressed="' + (cur2 === t[0]) + '">' + t[1] + '</button>'; }).join('');
        if ($('rpTabs').innerHTML !== html) $('rpTabs').innerHTML = html;
    }
    $('rpTabs').addEventListener('click', function (e) {
        var b = e.target.closest('[data-rptab]'); if (!b) return;
        var pane = $('runPane'), k = pane.getAttribute('data-rptab') === b.dataset.rptab ? '' : b.dataset.rptab;   // 다시 누르면 접음
        pane.setAttribute('data-rptab', k); renderPop();
        if (k === 'planck' && $('ctpReload')) $('ctpReload').click();   // 열 때마다 새로 (처음 불러온 'LED 0줄' 그대로 보이던 것, 2026-12-09)
    });
    // 조 칸을 누르면 📤 제출 탭(조별 카드)에서 그 조
    $('rpCells').addEventListener('click', async function (e) {
        // 🔁 팀 자리를 새 폰에 넘기기 (6차 상 1): 그 팀 폰만 풀고 이름·조 번호·점수·측정은 그대로 → 같은 이름으로 들어온 폰이 이어 받음
        var h = e.target.closest('[data-handjo]');
        if (h) {
            var c = watched(); if (!c) return;
            var nm = h.dataset.handname || '';
            if (!await sure('‘' + nm + '’ 팀 자리를 새 폰에 넘길까?', '지금 그 팀 폰은 더 보내지 못하고, 새 폰에서 같은 팀 이름(‘' + nm + '’)으로 들어오면 점수·측정을 이어 받기.\n폰을 바꿨거나, 다른 앱·사생활 보호 창으로 열어 ‘같은 이름’ 으로 막힌 팀일 때만 누르기.\n\n👉 넘긴 뒤 그 팀에게 ‘이 폰으로 지금 바로 다시 들어오기(시작하기)’ 라고 말하기.', '넘기기')) return;
            h.disabled = true;
            CC.teamRelease(c.space, Number(h.dataset.handjo)).then(function (r) {
                if (!r || !r.ok) { h.disabled = false; presentToast('넘기지 못함: ' + ((r && r.error) || '다시 누르기')); return; }
                var t = state.last && (state.last.teams || []).filter(function (x) { return x.jo === r.jo; })[0];
                if (t) t.free = true;
                handedSet(c.space, r.jo);
                state.boardRows = null; renderPop();
                presentToast('🔁 ‘' + r.name + '’ 팀 자리를 엶 — 새 폰에서 같은 이름으로 들어오면 이어짐');
            });
            return;
        }
        var b = e.target.closest('[data-rpjo]'); if (!b) return;
        $('runPane').setAttribute('data-rptab', 'sub'); renderPop();
        var sec = Array.prototype.filter.call(document.querySelectorAll('#groups .ct-group'), function (g) { var h = g.querySelector('h3 span'); return h && h.textContent === b.dataset.rpjo + '조'; })[0];
        if (sec) { sec.classList.add('ct-rp-hl'); setTimeout(function () { sec.classList.remove('ct-rp-hl'); }, 1600); try { sec.scrollIntoView({ block: 'nearest' }); } catch (x) { /* 무시 */ } }
    });
    function renderSub() {
        var ok = signed(), main = ok && state.view === 'main', sub = state.sub, c = watched();
        if (sub !== 'list' && !c) sub = 'list';
        $('viewList').hidden = sub !== 'list';
        $('viewClass').hidden = sub === 'list';
        $('classOut').hidden = sub !== 'qr';
        $('watchMsg').hidden = sub === 'qr';   // 큰 QR 화면은 들어온 수만 (🟢 받은 시각 줄이 QR 을 아래로 밀지 않게)
        // 큰 QR 화면도 학생 신호를 받음: 들어온 학생(팀) 수를 바로 보이려고 (2026-12-12)
        var live = sub === 'run' || sub === 'present' || sub === 'qr';
        $('runPane').hidden = sub !== 'run';
        if (!$('runPop').hidden) { if (sub === 'present') $('runPane').hidden = false; else runPop(false); }   // 팝업으로 띄운 진행 상황은 발표 보기 동안만
        $('presentPane').hidden = sub !== 'present';
        // 오른쪽 위 QR 은 진행 화면에만 — 🎬 발표 보기에서는 아래 띠의 '📱 QR' 로 (2026-11-23 '교사 조작은 한곳')
        $('cornerQr').hidden = !(main && sub === 'run');
        document.body.classList.toggle('ct-has-corner', main && sub === 'run');
        document.body.classList.toggle('ct-presenting', main && sub === 'present');
        if (c && sub !== 'list') {
            var e = CC.expInfo(c.exp);
            $('classTitle').innerHTML = (e ? e.icon + ' ' : '') + '<b>' + esc(e ? e.name : c.exp) + '</b> <span class="note">' + esc(c.ban) + '반 · 수업 코드 ' + esc(c.classCode) + (c.done ? ' · ✅ 마침' : '') + '</span>';
            $('btnDone').textContent = c.done ? '↩ 다시 진행 중으로' : '✅ 수업 마치기';
            if ($('btnRunPopDone')) $('btnRunPopDone').textContent = $('btnDone').textContent;
            $('btnShowQr').hidden = sub === 'qr';
            $('btnRefresh').hidden = sub !== 'run';
            $('btnPresent').hidden = !CC.gateSteps(c.exp);
            $('btnToRun').textContent = firstSub(c) === 'present' ? '다음 → 🎬 발표 보기' : '다음 → 진행 보기';
            // 설명 화면 내용이 있는 실험이면 '🔓 모든 풀이 열기'
            $('lessonTeach').hidden = true;
            if (window.LessonSlides && !/:/.test(c.exp)) window.LessonSlides.load(c.exp).then(function (d) { if (d && watched() === c) $('lessonTeach').hidden = false; });
            if (!state.shown || state.shown.space !== c.space) showClass(c);
            renderWatchSel();
        }
        if (main && live) startWatch(); else stopWatch();
        if (main && sub === 'present' && c) openPresent(c); else closePresent();
    }
    function isLive() { return state.sub === 'run' || state.sub === 'present' || state.sub === 'qr'; }
    $('btnToList').addEventListener('click', function () { $('doneMsg').textContent = ''; go('', 'list'); });
    $('btnShowQr').addEventListener('click', function () { var c = watched(); if (c) go(c.space, 'qr'); });
    // 큰 QR → '다음 →' (2026-11-23 선생님 '발표 보기를 첫 화면으로'): 단계 열기가 있는 실험은 🎬 발표 보기(그 단계 설명 장부터), 없으면 진행 화면
    function firstSub(c) { return c && CC.gateSteps(c.exp) ? 'present' : 'run'; }
    $('btnToRun').addEventListener('click', function () { var c = watched(); if (c) go(c.space, firstSub(c)); });
    $('btnPresent').addEventListener('click', function () { var c = watched(); if (c) go(c.space, 'present'); });
    async function toggleDone() {
        var c = watched(); if (!c) return;
        var to = !c.done;
        var warn = c.mode === 'team'
            ? '※ 팀들이 보낸 도전 장면 사진·영상은 지금 바로 지워지며 되돌릴 수 없음. 나머지 기록은 그대로임.'
            : '학생 화면과 자료는 그대로임. 다시 눌러 되돌릴 수 있음.';
        if (to && !await sure('수업 ' + c.classCode + ' 을 ‘마친 수업’으로 표시할까?', warn, '수업 마치기', c.mode === 'team')) return;
        var setMsg = function (cls, txt) {
            $('doneMsg').className = cls; $('doneMsg').textContent = txt;
            if ($('runPopMsg')) { $('runPopMsg').className = cls; $('runPopMsg').textContent = txt; }
        };
        setMsg('note', '⏳ 저장하는 중…');
        var r = await CC.classDone(c.space, to);
        if (!r.ok) { setMsg('note err', '⚠️ ' + r.error); return; }
        c.done = r.done; c.doneAt = r.done ? new Date().toISOString() : '';
        setMsg('note', r.done ? '✅ 마친 수업으로 표시함. 목록 아래 ‘마친 수업’에 있음.' : '⏳ 다시 진행 중인 수업임.');
        renderList(); renderSub();
    }
    $('btnDone').addEventListener('click', toggleDone);
    $('cornerQr').addEventListener('click', function () { $('btnBig').click(); });
    $('btnSettings').addEventListener('click', function () { setView('settings'); });
    $('btnMain').addEventListener('click', function () { setView('main'); });
    $('btnGoMake').addEventListener('click', function () { makeSheet.open(''); });
    function renderDlFor() { var c = watched(); $('dlFor').textContent = c ? '수업 ' + c.classCode + ' (' + c.ban + '반) 의 자료 — 다른 수업은 수업 목록에서 그 수업을 누른 뒤 오기.' : '수업 목록에서 수업을 먼저 고르기.'; }

    // ---------- 구글 로그인 ----------
    function renderLogin() {
        var u = state.user, el = $('loginNow');
        var ok = signed();
        document.documentElement.classList.toggle('ct-board-on', isBoard());
        if (window.ClassBoard) window.ClassBoard.renderBadge(isBoard() ? u : null);
        el.className = 'ct-status warn';
        el.innerHTML = '🔐 수업을 만들고 보려면 선생님 구글 계정으로 로그인하기. (학생은 로그인하지 않음)';
        $('loginCard').hidden = ok;
        // 계정 정보(이메일)는 ⚙ 설정 → 계정 안에만
        $('acctNow').className = 'ct-status' + (ok ? ' ok' : '');
        $('acctNow').innerHTML = ok ? '✅ 로그인됨: <b>' + esc(u.name || '선생님') + '</b>' + (u.email ? ' <span class="note">(' + esc(u.email) + ')</span>' : '') : '로그인하지 않음.';
        $('btnLogin').hidden = ok; $('btnLogout').hidden = !ok;
        setView(ok ? state.view : 'main');
        $('btnCreate').title = ok ? '' : '먼저 구글 로그인';
        renderPreview();
        renderDev();
    }
    $('btnLogin').addEventListener('click', async function () {
        $('loginMsg').className = 'note'; $('loginMsg').textContent = '⏳ 구글 로그인 창에서 계정을 고르기…';
        try { state.user = await LS.signInGoogle(); $('loginMsg').textContent = ''; }
        catch (e) {
            $('loginMsg').className = 'note err';
            $('loginMsg').textContent = '⚠️ 로그인하지 못함: ' + (/popup-blocked/.test(String(e && e.code)) ? '팝업이 막힘. 주소창 오른쪽의 팝업 허용을 누르기.' : /popup-closed|cancelled/.test(String(e && e.code)) ? '창을 닫음.' : String(e && e.message || e));
        }
        renderLogin(); loadClasses();
    });
    $('btnLogout').addEventListener('click', async function () {
        if (!await sure('로그아웃할까?', '만든 수업과 학생 자료는 그대로임.', '로그아웃')) return;
        await LS.signOut(); state.user = null; state.classes = []; state.watching = null; state.sub = 'list'; renderLogin(); renderList();
    });
    // 개발 데이터 수집: 선생님 폰으로 이 화면을 열어 같은 계정으로 로그인 (js/dev-collect.js)
    // 개발 메뉴는 사이트 관리 교사 계정(firestore.rules 의 isTeacher 와 같은 기준 — LabStore.isTeacher)으로 로그인했을 때만 (2026-11-20 선생님 결정)
    function renderDev() {
        var u = state.user;
        $('devBox').hidden = true;
        if (CONFIG.devCollect !== true || !u || !u.google) return;
        LS.isTeacher().then(function (yes) {
            if (!yes || state.user !== u) return;
            $('devBox').hidden = false;
            paintQr($('devQr'), location.href.split('#')[0].split('?')[0], 'M');
        }, function () { /* 확인 못 하면 숨김 */ });
    }

    // ---------- ① 수업 만들기 ----------
    // 실험 고르기: js/class-cloud.js 의 EXPS 전체 + 선생님이 만든 실험(번호 넣기)
    $('inExp').innerHTML = Object.keys(CC.EXPS).map(function (k) {
        var e = CC.EXPS[k];
        return '<option value="' + k + '">' + e.icon + ' ' + esc(e.name) + (e.ready ? '' : ' (페이지 연결 준비 중)') + '</option>';
    }).join('') + '<option value="custom">👩‍🏫 선생님이 만든 실험…</option>';
    function chosenExp() {
        var v = $('inExp').value;
        if (v !== 'custom') return v;
        var id = $('inCustom').value.trim().replace(/^.*[?&]id=/, '').replace(/[&#].*$/, '');
        return /^[A-Za-z0-9_-]{1,40}$/.test(id) ? 'custom:' + id : '';
    }
    // ----- 가족 행사 (팀 이름으로 입장): 예비 실험 값 -----
    var SETUP_FIELDS = [
        ['h', '💧 물의 양 (mL)'], ['waterMin', '최소', 5], ['waterMax', '최대', 20], ['waterStep', '간격', 5], ['waterBase', '기본(같게 할 값)', 10],
        ['h', '💊 발포비타민 양 (알)'], ['tabletMin', '최소', 1, 'tablet'], ['tabletMax', '최대', 4, 'tablet'], ['tabletBase', '기본', 2, 'tablet'],
        ['pieces'],
        ['h', '🎯 1차시 (뚜껑 열리는 시간)'], ['targetTime', '목표 시간 (초)', 15], ['tolTime', '‘맞췄다’ 허용 오차 (초)', 2],   // (2026-12-06 같은 조건 반복 횟수 칸은 뺌 — ① 한 번 · ② 한 번)
        ['h', '🚀 2차시 (아이 키만큼)'], ['targetPct', '목표 (아이 키의 %)', 100], ['tolPct', '‘맞췄다’ 허용 오차 (%)', 10]
    ];
    var PIECE_NAMES = { whole: '한 덩어리', half: '2조각', quarter: '4조각', powder: '가루' };
    function teamSetupHtml(prefix, v) {
        v = v || {};
        var pieces = String(v.pieces || 'whole,half,quarter,powder').split(','), base = v.pieceBase || 'whole';
        return '<div class="ct-setup">' + SETUP_FIELDS.map(function (f) {
            if (f[0] === 'h') return '<h4>' + esc(f[1]) + '</h4>';
            if (f[0] === 'pieces') return '<h4>🔪 조각 크기 (고를 수 있는 것 · 기본)</h4><div class="ct-pieces">' + Object.keys(PIECE_NAMES).map(function (k) {
                return '<label><input type="checkbox" data-piece="' + k + '"' + (pieces.indexOf(k) >= 0 ? ' checked' : '') + '> ' + PIECE_NAMES[k] + '</label>';
            }).join('') + '<label>기본 <select data-piecebase>' + Object.keys(PIECE_NAMES).map(function (k) { return '<option value="' + k + '"' + (k === base ? ' selected' : '') + '>' + PIECE_NAMES[k] + '</option>'; }).join('') + '</select></label></div>';
            // 발포비타민 양은 저장값이 ¼ 알 단위(2 = ½ 알)라 숫자 대신 폰과 같은 이름으로 고름 (2026-11-23 가상 수업 4차: 교사 '2 → 4' 가 폰에 '½ 알 → 1 알')
            if (f[3] === 'tablet') {
                var cur = Number(v[f[0]] != null ? v[f[0]] : f[2]), lab = window.FilmRocketMath && window.FilmRocketMath.tabletLabel;
                return '<label class="ct-field">' + esc(f[1]) + ' <select data-setup="' + f[0] + '" id="' + prefix + f[0] + '">' + [1, 2, 3, 4, 5, 6, 7, 8].map(function (q) {
                    return '<option value="' + q + '"' + (q === cur ? ' selected' : '') + '>' + esc(lab ? lab(q) : q + '/4 알') + '</option>';
                }).join('') + '</select></label>';
            }
            return '<label class="ct-field">' + esc(f[1]) + ' <input type="number" step="any" inputmode="decimal" data-setup="' + f[0] + '" id="' + prefix + f[0] + '" value="' + esc(v[f[0]] != null ? v[f[0]] : f[2]) + '"></label>';
        }).join('') + '</div>';
    }
    function readSetup(box) {
        var o = {};
        box.querySelectorAll('[data-setup]').forEach(function (i) { if (i.value !== '') o[i.dataset.setup] = Number(i.value); });
        var ps = []; box.querySelectorAll('[data-piece]').forEach(function (c) { if (c.checked) ps.push(c.dataset.piece); });
        o.pieces = (ps.length ? ps : ['whole']).join(',');
        var pb = box.querySelector('[data-piecebase]'); o.pieceBase = pb && ps.indexOf(pb.value) >= 0 ? pb.value : ps[0] || 'whole';
        return o;
    }
    $('teamSetup').innerHTML = teamSetupHtml('ts-', null);
    function isTeamExp(exp) { var e = CC.expInfo(exp); return !!(e && e.team); }
    function inputs() {
        var team = isTeamExp(chosenExp());
        var o = { ban: Number($('inBan').value), nStudents: Number($('inN').value), groupSize: Number($('inSize').value), exp: chosenExp(), aiLimit: $('inAiLimit').value === '' ? 20 : Number($('inAiLimit').value), aiSeat: $('inAiSeat') && $('inAiSeat').value !== '' ? Number($('inAiSeat').value) : 0, aiPer: Math.round(Number($('inAiPer').value)) };
        if (team) { o.mode = 'team'; o.nTeams = Number($('inTeams').value); o.nStudents = o.nTeams; o.groupSize = 1; o.aiLimit = 0; o.aiSeat = 0; o.setup = readSetup($('teamSetup')); }
        var fl = document.querySelector('input[name=inFlow]:checked');
        if (!team && CC.canFlow(o.exp) && fl && fl.value === 'hd') o.flow = 'hd';
        return o;
    }
    function renderPreview() {
        var o = inputs(), team = o.mode === 'team', g = team ? (o.nTeams >= 1 && o.nTeams <= 40 && o.nTeams % 1 === 0 ? [o.nTeams] : []) : CC.splitGroups(o.nStudents, o.groupSize);
        var ok = g.length && o.ban >= 1 && o.ban <= 99 && o.ban % 1 === 0 && !!o.exp && o.aiLimit >= 0 && o.aiLimit <= 200 && o.aiLimit % 1 === 0 && o.aiSeat >= 0 && o.aiSeat <= 200 && o.aiSeat % 1 === 0 && (team || o.aiPer >= 1 && o.aiPer <= 10);
        $('btnCreate').disabled = !ok;
        $('customRow').hidden = $('inExp').value !== 'custom' || !!state.makeFixed;
        $('rowN').hidden = $('rowSize').hidden = $('rowAi').hidden = $('rowAiSeat').hidden = $('rowAiPer').hidden = team; $('rowTeams').hidden = $('teamBox').hidden = !team;
        $('rowFlow').hidden = team || !CC.canFlow(o.exp);
        if (team) {
            $('expNote').innerHTML = '';
            $('preview').innerHTML = ok ? '👨‍👩‍👧 <b>팀 이름으로 입장</b> · 최대 ' + o.nTeams + '팀 · 1차시 목표 ' + esc(o.setup.targetTime) + '초(±' + esc(o.setup.tolTime) + '초) · 2차시 아이 키의 ' + esc(o.setup.targetPct) + '%(±' + esc(o.setup.tolPct) + '%)'
                : '반(1~99)과 팀 수(1~40)를 정수로 넣기.';
            return;
        }
        var e = o.exp && CC.expInfo(o.exp);
        $('expNote').innerHTML = $('inExp').value === 'custom' && !o.exp ? '선생님이 만든 실험의 번호(또는 학생 화면 주소)를 넣기.'
            : e && !e.ready ? '⚠️ 이 실험 페이지는 아직 수업 참여 띠를 붙이는 중임. 수업은 만들 수 있지만, 학생 화면에 조·번호 고르기가 아직 안 나올 수 있음.' : '';
        $('preview').innerHTML = ok
            ? '👥 ' + o.nStudents + '명 → <b>' + g.length + '개 조</b>: ' + g.map(function (k, i) { return (i + 1) + '조 ' + k + '명'; }).join(', ')
            + ' · 🙋 AI 질문 항목마다 ' + o.aiPer + '번 · 🤖 AI 질문 조마다 ' + o.aiLimit + '번' + (o.aiSeat > 0 ? '·학생 한 명 ' + o.aiSeat + '번' : '') + (CC.canFlow(o.exp) ? ' · ' + CC.FLOW_NAMES[CC.flowOf(o.flow)] : '')
            + (e && e.visits ? '<br>➕ ' + e.visits.map(function (k) { return CC.EXPS[k].icon + ' ' + esc(CC.EXPS[k].name); }).join(' · ') + ' 수업도 함께 만듦. 참가자는 이 수업 코드 하나로 모두 들어감.' : '') : '반(1~99), 학생 수(1~60), 조별 인원(1~10), AI 질문 한도(0~200)를 정수로 넣기.';
    }
    ['inBan', 'inN', 'inSize', 'inExp', 'inCustom', 'inAiLimit', 'inAiSeat', 'inTeams'].forEach(function (id) { $(id).addEventListener('input', renderPreview); });
    // 항목마다 질문 횟수는 평가 계획서 값에서 시작, 조 안전 한도는 그 횟수에 맞춰 넉넉히 (선생님이 직접 고친 칸은 건드리지 않음)
    var aiTouched = {}, perFor = '';
    ['inAiPer', 'inAiLimit'].forEach(function (id) { $(id).addEventListener('input', function () { aiTouched[id] = true; fitAi(); renderPreview(); }); });
    ['inSize', 'inExp'].forEach(function (id) { $(id).addEventListener('input', fitAi); $(id).addEventListener('change', fitAi); });
    document.querySelectorAll('input[name=inFlow]').forEach(function (r) { r.addEventListener('change', fitAi); });
    function fitAi() {
        var o = inputs();
        if (!aiTouched.inAiLimit && o.mode !== 'team') { var n = Math.min(200, Math.max(20, 6 * o.aiPer * o.groupSize)); if (n) $('inAiLimit').value = n; }
        var k = o.exp + '~' + (o.flow || '');
        if (k === perFor || aiTouched.inAiPer || !window.ClassRule || !state.user || !state.user.google || !ClassRule.hasReport(o)) return;
        perFor = k;
        ClassRule.planFor(o).then(function (p) { if (perFor !== k || aiTouched.inAiPer) return; $('inAiPer').value = p.plan.ai.per; fitAi(); renderPreview(); });
    }
    $('teamSetup').addEventListener('input', renderPreview); $('teamSetup').addEventListener('change', renderPreview);
    document.querySelectorAll('input[name=inFlow]').forEach(function (r) { r.addEventListener('change', renderPreview); });
    $('inExp').addEventListener('change', renderPreview);
    // 블록 실험 커스텀 배포 주소 저장(이 브라우저 localStorage 에만 보관 — 서버에 올리지 않음)
    function blockUrlGet(space) {
        if (!space) return '';
        try { return CC.cleanCustomUrl ? CC.cleanCustomUrl(localStorage.getItem('ct-block-url:' + space)) : ''; } catch (e) { return ''; }
    }
    function blockUrlSet(space, url) {
        if (!space) return '';
        var clean = CC.cleanCustomUrl ? CC.cleanCustomUrl(url) : '';
        try {
            if (clean) localStorage.setItem('ct-block-url:' + space, clean);
            else localStorage.removeItem('ct-block-url:' + space);
        } catch (e) { /* 무시 */ }
        return clean;
    }
    // 선생님이 만든 실험은 '공개'여야 학생이 열 수 있다 → 번호를 넣으면 확인해 알려 줌 (블록 실험 custom:blk_* 는 제외)
    var customState = { id: '', state: '', timer: null };
    function checkCustomNow() {
        var o = inputs(), el = $('customCheck');
        var id = $('inExp').value === 'custom' && /^custom:/.test(o.exp) ? o.exp.slice(7) : '';
        el.hidden = !id;
        if (CC.isBlockExp && CC.isBlockExp(o.exp)) {
            customState.id = id; customState.state = 'block';
            el.className = 'note';
            el.textContent = state.newUrl
                ? '🧩 블록 실험임. 올린 주소(' + state.newUrl + ')로 학생 QR 이 만들어짐.'
                : '🧩 블록 실험임. 기본 블록 실행 화면(또는 아래 선생님용 칸에서 바꾼 내 주소)으로 학생 QR 이 만들어짐.';
            return;
        }
        if (!id || id === customState.id) return;
        customState.id = id; customState.state = 'checking';
        el.className = 'note'; el.textContent = '⏳ 학생에게 공개된 실험인지 확인하는 중…';
        CC.checkCustom(id).then(function (r) {
            if (customState.id !== id) return;
            customState.state = r.state;
            if (r.state === 'public') { el.className = 'note'; el.textContent = '✅ 공개된 실험임' + (r.title ? ': ' + r.title : '') + '. 학생이 열 수 있음.'; }
            else if (r.state === 'hidden') { el.className = 'note err'; el.innerHTML = '⚠️ 학생이 열 수 없는 실험임 (비공개이거나 번호가 틀림). <b>메인 페이지 → 🔐 사이트 관리</b>에서 로그인해 그 실험을 고치고 <b>학생에게 공개</b>를 켜야 학생이 열 수 있음.'; }
            else { el.className = 'note'; el.textContent = 'ℹ️ 공개 여부를 확인하지 못함 (' + r.error + '). 공개된 실험만 학생이 열 수 있음.'; }
        });
    }
    ['inExp', 'inCustom'].forEach(function (id) { $(id).addEventListener('input', function () { clearTimeout(customState.timer); customState.timer = setTimeout(checkCustomNow, 400); }); });
    $('inExp').addEventListener('change', checkCustomNow);
    $('btnCreate').addEventListener('click', async function () {
        if (state.busy) return;
        var o = inputs(), msg = $('createMsg');
        if (!state.user || !state.user.google) { msg.className = 'note err'; msg.textContent = '⚠️ 먼저 맨 위에서 구글 로그인을 하기.'; return; }
        var isBlk = CC.isBlockExp && CC.isBlockExp(o.exp);
        if (/^custom:/.test(o.exp) && !isBlk && customState.state === 'hidden' && !await sure('공개하지 않은 실험으로 수업을 만들까?', '공개하기 전에는 학생이 이 실험을 열 수 없음. 나중에 공개로 바꾸면 됨.', '그래도 만들기')) return;
        if (state.busy) return;
        state.busy = true; $('btnCreate').disabled = true;
        msg.className = 'note'; msg.textContent = '⏳ 수업을 만드는 중…';
        var r = await CC.createClass('lab:', o);
        // 평가 계획서의 기준 · 학생 AI 규칙을 새 수업에 붙임 (교사 연수는 함께 만든 수업에도)
        var ruleBad = '';
        if (r.ok && window.ClassRule) for (var rc of [r].concat(r.also || [])) {
            if (!ClassRule.hasReport(rc)) continue;
            var rr = await ClassRule.publish(rc, o.aiPer).catch(function (e) { return { ok: false, error: String(e && e.message || e) }; });
            if (!rr.ok) ruleBad = rr.error;
        }
        state.busy = false; renderPreview();
        if (ruleBad) LabKit.notice('수업은 만들었지만 AI 규칙을 붙이지 못함. ⚙ 설정 → 🤖 보고서 AI 에서 붙이기', { kind: 'warn' });
        if (!r.ok) { msg.className = 'note err'; msg.textContent = '⚠️ ' + r.error; return; }
        if (isBlk && state.newUrl) blockUrlSet(r.space, state.newUrl);
        msg.className = 'note'; msg.textContent = '✅ 수업 ' + r.classCode + ' 을 만듦.';
        var news = [r].concat(r.also || []);   // 교사 연수는 로켓 · 플랑크 수업도 함께 만들어짐
        state.classes = news.concat(state.classes.filter(function (c) { return !news.some(function (x) { return x.space === c.space; }); }));
        state.watching = r.space; state.shown = null;
        renderList();
        makeSheet.close(true);
        state.view = 'main'; go(r.space, 'qr');   // 만든 수업의 첫 화면(큰 QR)으로
    });
    /* ---------- ✨ 새 수업 만들기 팝업 (2026-12-11 선생님 "새 수업 만들기를 따로 두지 않고 실험을 누르면 팝업") ----------
       메인 실험 카드 → '새 수업 만들기' → 이 화면 ?new=실험 → 로그인·수업 목록을 받은 뒤 이 팝업이 그 실험으로 열림.
       실험이 정해져 있으면 실험 고르기 칸은 숨기고 이름만 크게. 바깥 누르기·Esc·✕·손잡이 끌어 내리기로 닫힘 */
    var makeSheet = (function () {
        var el = $('makeSheet'), box = el.querySelector('.ct-sheet-box'), lastFocus = null;
        function isOpen() { return !el.hidden; }
        function open(exp) {
            if (!state.user || !state.user.google) return false;
            if (state.view !== 'main') setView('main');
            var fixed = !!(exp && CC.expInfo(exp));
            if (fixed) {
                if (/^custom:/.test(exp)) { $('inExp').value = 'custom'; $('inCustom').value = exp.slice(7); }
                else $('inExp').value = exp;
                var e = CC.expInfo(exp);
                $('makeExp').innerHTML = '<span class="ic" aria-hidden="true">' + esc(e.icon) + '</span><span>' + esc(state.newTitle && /^custom:/.test(exp) ? state.newTitle : e.name) + '</span>';
            }
            state.makeFixed = fixed;
            $('makeExp').hidden = !fixed;
            $('rowExp').hidden = fixed;
            $('makeTitle').textContent = '✨ 새 수업 만들기';
            $('createMsg').textContent = '';
            renderPreview(); checkCustomNow();
            lastFocus = document.activeElement;
            el.hidden = false; document.documentElement.classList.add('ct-sheet-on');
            box.style.transform = ''; box.scrollTop = 0;
            setTimeout(function () { try { (fixed ? $('inBan') : $('inExp')).focus({ preventScroll: true }); } catch (e) { /* 무시 */ } }, 260);
            return true;
        }
        function close(done) {
            if (!isOpen()) return;
            el.hidden = true; document.documentElement.classList.remove('ct-sheet-on');
            // ?new= 는 한 번만: 새로 고침·뒤로 가기로 다시 열리지 않게 주소에서 뺌
            if (/[?&]new=/.test(location.search)) history.replaceState(null, '', location.pathname + location.search.replace(/([?&])(new|t|u)=[^&#]*&?/g, '$1').replace(/[?&]$/, '') + location.hash);
            state.newExp = ''; state.newUrl = '';
            if (!done && lastFocus && lastFocus.focus) try { lastFocus.focus(); } catch (e) { /* 무시 */ }
        }
        el.querySelectorAll('[data-sheet-close]').forEach(function (b) { b.addEventListener('click', function () { close(); }); });
        $('btnMakeCancel').addEventListener('click', function () { close(); });
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && isOpen()) close(); });
        // 손잡이를 끌어 내리면 닫힘 (높이의 35 %(최대 120px) 넘게, 또는 빠르게 튕기기)
        var h = el.querySelector('.ct-sheet-handle'), drag = null;
        h.addEventListener('pointerdown', function (e) { drag = { y: e.clientY, t: Date.now(), id: e.pointerId }; box.classList.add('dragging'); try { h.setPointerCapture(e.pointerId); } catch (x) { /* 무시 */ } });
        h.addEventListener('pointermove', function (e) { if (!drag) return; var dy = Math.max(0, e.clientY - drag.y); box.style.transform = 'translateY(' + dy + 'px)'; });
        function end(e) {
            if (!drag) return;
            var dy = Math.max(0, e.clientY - drag.y), fast = dy > 30 && dy / Math.max(1, Date.now() - drag.t) > 0.6;
            drag = null; box.classList.remove('dragging'); box.style.transform = '';
            if (fast || dy > Math.min(120, box.offsetHeight * 0.35)) close();
        }
        h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end);
        return { open: open, close: close, isOpen: isOpen };
    })();
    // 메인 실험 카드·블록 제작기에서 온 ?new=실험 (&t=실험 이름 &u=내가 올린 주소)
    (function () {
        var m = /[?&]new=([^&#]*)/.exec(location.search), t = /[?&]t=([^&#]*)/.exec(location.search), u = /[?&]u=([^&#]*)/.exec(location.search);
        var exp = m ? decodeURIComponent(m[1]) : '';
        if (!exp || !CC.expInfo(exp)) return;
        state.newExp = exp; state.newTitle = t ? decodeURIComponent(t[1]).slice(0, 60) : '';
        state.newUrl = u && CC.cleanCustomUrl ? CC.cleanCustomUrl(decodeURIComponent(u[1])) : '';
        var e = CC.expInfo(exp), n = $('loginNew');
        if (n) { n.hidden = false; n.textContent = '✨ 로그인하면 ‘' + (state.newTitle || e.name) + '’ 새 수업 만들기 팝업이 열림.'; }
    })();
    function openPendingNew() {
        if (!state.newExp || !state.user || !state.user.google || makeSheet.isOpen()) return;
        if (location.hash) history.replaceState(null, '', location.pathname + location.search);
        state.sub = 'list'; state.watching = null; setView('main');
        makeSheet.open(state.newExp);
    }
    window.ctMake = { open: function (exp) { return makeSheet.open(exp || ''); }, close: function () { makeSheet.close(); } };
    function studentLink(c) {
        if (CC.isBlockExp && CC.isBlockExp(c.exp)) {
            var customUrl = blockUrlGet(c.space);
            if (customUrl && CC.customStudentUrl) {
                var u = CC.customStudentUrl(customUrl, c.classCode, c.space);
                if (u) return u;
            }
        }
        return CC.studentUrl(siteRoot(), c.exp, c.classCode, c.space);
    }
    // level 'H': 오류 정정 높게 (멀리서 확대해 찍는 오른쪽 위 QR)
    function qrSvg(text, level) {
        if (typeof window.qrcode !== 'function') return null;
        var qr = window.qrcode(0, level || 'M'); qr.addData(text); qr.make();
        return qr.createSvgTag({ cellSize: 8, margin: 4, scalable: true });
    }
    /* QR 그리기: QR 도구(qrcode-generator, defer)가 아직 안 불러졌으면 '⏳' 만 두고, 불러지면 다시 그림
       (예전에는 도구보다 화면이 먼저 그려지면 '불러오지 못했어요' 글이 남아 큰 QR 이 안 나왔음 — 4K 시험에서 가끔 실패) */
    var qrWait = { els: [], tries: 0, t: 0, failed: false };
    function paintQr(el, text, level, fail) {
        if (!el) return;
        var svg = qrSvg(text, level);
        qrWait.els = qrWait.els.filter(function (x) { return x.el !== el; });
        if (svg) { el.innerHTML = svg; return; }
        if (qrWait.failed) { el.innerHTML = fail || ''; return; }
        el.innerHTML = fail ? '<p class="note">⏳ QR 을 만드는 중…</p>' : '';
        qrWait.els.push({ el: el, text: text, level: level, fail: fail });
        if (!qrWait.t) qrWait.t = setTimeout(qrRetry, 150);
    }
    function qrRetry() {
        qrWait.t = 0;
        var ready = typeof window.qrcode === 'function';
        if (!ready && ++qrWait.tries < 80) { qrWait.t = setTimeout(qrRetry, 150); return; }   // 12초까지 기다림
        if (!ready) qrWait.failed = true;
        var list = qrWait.els; qrWait.els = [];
        list.forEach(function (x) { paintQr(x.el, x.text, x.level, x.fail); });
    }
    function expireNote(c) { var t = CC.expireText(c.expireAt); return t ? '🗓 이 수업의 학생 자료는 ' + t + '에 저절로 지워짐. 그 전에 ⚙ 설정 → 📥 자료 내려받기에서 받아 두기.' : ''; }
    function showClass(c) {
        var link = studentLink(c), e = CC.expInfo(c.exp);
        $('outTitle').textContent = c.ban + '반 · ' + (e ? e.name : c.exp) + ' · ' + (c.mode === 'team' ? '팀 이름으로 입장 (최대 ' + c.groups.length + '팀)' : c.nStudents + '명, ' + c.groups.length + '개 조 · AI 질문 조마다 ' + (c.aiLimit == null ? 20 : c.aiLimit) + '번' + (c.aiSeat > 0 ? '·학생 한 명 ' + c.aiSeat + '번' : '') + (CC.canFlow(c.exp) || c.flow === 'hd' ? ' · ' + CC.FLOW_NAMES[CC.flowOf(c.flow)] : ''));
        $('outCode').textContent = c.classCode;
        $('outLink').href = link; $('outLink').textContent = link;
        $('outExpire').textContent = expireNote(c);
        if ($('blockUrlBox')) {
            var isBlk = !!(CC.isBlockExp && CC.isBlockExp(c.exp));
            $('blockUrlBox').hidden = !isBlk;
            if (isBlk && $('inBlockUrl')) {
                $('inBlockUrl').value = blockUrlGet(c.space);
                if ($('blockUrlMsg')) $('blockUrlMsg').textContent = '';
            }
        }
        paintQr($('qr'), link, 'M', '<p class="note">QR 을 만드는 도구를 불러오지 못함(인터넷 확인). 학생은 메인 페이지 → 학생으로 시작에서 수업 코드를 넣어도 됨.</p>');
        paintQr($('cornerQrImg'), link, 'H');
        $('cornerCode').textContent = c.classCode;
        renderJoined(state.last && state.lastSpace === c.space ? state.last : null);   // 다른 수업 숫자가 남지 않게
        state.shown = c;
    }
    if ($('btnBlockUrlSave')) {
        $('btnBlockUrlSave').addEventListener('click', function () {
            var c = state.shown; if (!c) return;
            var raw = ($('inBlockUrl') && $('inBlockUrl').value || '').trim();
            if (!raw) { blockUrlSet(c.space, ''); showClass(c); if ($('blockUrlMsg')) $('blockUrlMsg').textContent = '기본 블록 실행 주소로 돌림.'; return; }
            var clean = CC.cleanCustomUrl ? CC.cleanCustomUrl(raw) : '';
            if (!clean) { if ($('blockUrlMsg')) $('blockUrlMsg').textContent = '⚠️ https:// 로 시작하는 올바른 주소를 넣기.'; return; }
            blockUrlSet(c.space, clean);
            showClass(c);
            if ($('blockUrlMsg')) $('blockUrlMsg').textContent = '✅ 이 주소로 QR 과 학생 링크를 바꿈.';
        });
    }
    if ($('btnBlockUrlClear')) {
        $('btnBlockUrlClear').addEventListener('click', function () {
            var c = state.shown; if (!c) return;
            blockUrlSet(c.space, '');
            showClass(c);
            if ($('blockUrlMsg')) $('blockUrlMsg').textContent = '기본 블록 실행 주소로 돌림.';
        });
    }
    $('btnCopy').addEventListener('click', async function () {
        try { await navigator.clipboard.writeText($('outLink').href); $('copyMsg').textContent = '복사함.'; }
        catch (e) { $('copyMsg').textContent = '복사하지 못함. 주소를 길게 눌러 복사하기.'; }
    });
    $('btnBig').addEventListener('click', function () {
        var c = state.shown; if (!c) return;
        paintQr($('bigQrImg'), studentLink(c), 'M');
        $('bigQrCode').textContent = '수업 코드 ' + c.classCode;
        $('bigQr').hidden = false; $('btnBigClose').focus();
    });
    $('btnBigClose').addEventListener('click', function () { $('bigQr').hidden = true; });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') $('bigQr').hidden = true; });

    // 내 수업 목록 (Firestore: 주인 = 이 계정)
    async function loadClasses() {
        if (isBoard()) { state.loaded = true; renderList(); route(); return; }   // 전자칠판: 연결된 수업 하나 (state.classes 는 연결할 때 채움)
        if (!state.user || !state.user.google) { renderList(); renderWatchSel(); return; }
        $('listMsg').className = 'note'; $('listMsg').textContent = '⏳ 내 수업을 불러오는 중…';
        var r = await CC.myClasses();
        if (!r.ok) { $('listMsg').className = 'note err'; $('listMsg').textContent = '⚠️ ' + r.error; return; }
        $('listMsg').textContent = '';
        state.classes = r.classes;
        state.loaded = true;
        renderList(); route(); openPendingNew();
    }
    function byId(space) { return state.classes.filter(function (c) { return c.space === space; })[0] || null; }
    function whenText(iso) {
        var d = new Date(iso); if (isNaN(d)) return '';
        return d.toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'short' }) + ' ' + d.toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' });
    }
    function classCard(c) {
        var e = CC.expInfo(c.exp), si = CC.stageInfo(c.exp, c.stage, c.flow), en = si ? CC.stepName(c.exp, si.cur, c.flow) : '';
        var who = c.mode === 'team' ? '최대 ' + c.groups.length + '팀' : c.nStudents + '명 · ' + c.groups.length + '개 조';
        var st = c.done ? '<b class="ok">✅ 마침</b>' + (c.doneAt ? '<br><span class="note">' + esc(whenText(c.doneAt)) + '</span>' : '') : '<b>⏳ 진행 중</b>' + (si ? '<br><span class="note">' + (si.all ? '모든 단계 열림' : '단계 ' + si.n + ' / ' + si.gate.length + (en ? ' · ' + esc(en) : '')) + '</span>' : '');
        return '<div class="ct-cls' + (c.done ? ' done' : '') + '"><button type="button" class="ct-cls-main" data-open="' + esc(c.space) + '">' +
            '<span class="ct-cls-ic" aria-hidden="true">' + esc(e ? e.icon : '🧪') + '</span>' +
            '<span class="ct-cls-body"><b>' + esc(e ? e.name : c.exp) + '</b><span class="note">' + esc(c.ban) + '반 · ' + esc(who) + ' · 코드 ' + esc(c.classCode) + (c.flow === 'hd' ? ' · 🔍 가설연역' : '') + '</span>' +
            '<span class="note">📅 ' + esc(whenText(c.created)) + ' 만듦</span></span>' +
            '<span class="ct-cls-st">' + st + '</span></button>' +
            '<span class="ct-cls-act"><button type="button" class="secondary" data-reopen="' + esc(c.space) + '" title="수업 코드로 찾기 다시 열기 (2일)">🔓 코드 다시 열기</button><button type="button" class="danger" data-del="' + esc(c.space) + '">🗑 지우기</button></span></div>';
    }
    function renderList() {
        window.dispatchEvent(new CustomEvent('lab-classes', { detail: state.user && state.user.google ? state.classes : [] }));   // ③ 보고서 AI (js/class-teacher-ai.js)
        var el = $('classList'), ok = signed();
        var sorted = state.classes.slice().sort(function (a, b) { return String(b.created).localeCompare(String(a.created)); });
        var live = sorted.filter(function (c) { return !c.done; }), done = sorted.filter(function (c) { return c.done; });
        $('noClass').hidden = !ok || !!state.classes.length || !state.loaded;
        el.innerHTML = !ok ? '' : live.length ? live.map(classCard).join('') : state.classes.length ? '<p class="note">진행 중인 수업이 없음. 아래 ‘마친 수업’을 열거나 새 수업을 만들기.</p>' : '';
        $('doneBox').hidden = !done.length;
        $('doneSum').textContent = '✅ 마친 수업 (' + done.length + ')';
        $('doneList').innerHTML = done.map(classCard).join('');
    }
    $('viewList').addEventListener('click', async function (e) {
        var b = e.target.closest('button[data-open], button[data-reopen], button[data-del]'); if (!b) return;
        var c = byId(b.dataset.open || b.dataset.del || b.dataset.reopen);
        if (!c) return;
        if (b.dataset.open) { go(c.space, 'qr'); return; }
        if (b.dataset.reopen) {
            $('listMsg').className = 'note'; $('listMsg').textContent = '⏳ 수업 코드를 다시 여는 중…';
            var ro = await CC.reopenCode(c.space);
            if (!ro.ok) { $('listMsg').className = 'note err'; $('listMsg').textContent = '⚠️ ' + ro.error; return; }
            $('listMsg').textContent = '🔓 수업 코드 ' + c.classCode + ' 로 ' + new Date(ro.joinUntil).toLocaleString('ko-KR') + ' 까지 찾을 수 있음.';
            return;
        }
        if (await sure('수업 ' + c.classCode + ' 과 학생들이 보낸 자료를 지금 모두 지울까?', '되돌릴 수 없음. 필요하면 먼저 ② 에서 내려받기.', '모두 지우기', true)) {
            $('listMsg').className = 'note'; $('listMsg').textContent = '⏳ 지우는 중…';
            var r = await CC.deleteClass(c.space);
            if (!r.ok) { $('listMsg').className = 'note err'; $('listMsg').textContent = '⚠️ ' + r.error; return; }
            $('listMsg').textContent = '🗑 수업 ' + c.classCode + ' 을 지움.';
            state.classes = state.classes.filter(function (x) { return x !== c; });
            if (state.shown === c) state.shown = null;
            if (state.watching === c.space) state.watching = null;
            renderList();
        }
    });

    // ---------- ② 진행 보기 ----------
    function renderWatchSel() {
        var c = watched();
        $('dlGroup').innerHTML = '<option value="">전체 조</option>' + (c ? c.groups.map(function (g) { return '<option value="' + esc(g.code) + '">' + g.jo + '조 (' + esc(g.code) + ')</option>'; }).join('') : '');
        $('watchExpire').textContent = c ? expireNote(c) : '';
        $('dlCard').hidden = !c;
        renderStage(); renderDlFor();
        var team = !!(c && c.mode === 'team');
        $('boardCard').hidden = !team;
        if (team && state.setupFor !== c.space) { state.setupFor = c.space; $('teamSetupEdit').innerHTML = teamSetupHtml('te-', c.setup); $('setupMsg').textContent = ''; }
    }
    // ----- 학생에게 여는 단계 (▶ 다음 단계 열기) -----
    function renderStage() {
        var c = watched(), si = c && CC.stageInfo(c.exp, c.stage, c.flow), e = c && CC.expInfo(c.exp);
        $('stageCard').hidden = !si;
        if (!si) return;
        var name = function (k) { return CC.stepName(c.exp, k, c.flow); };
        $('stageNow').innerHTML = si.all ? '✅ 모든 단계 열림' + (c.stage == null ? ' <span class="note">(예전 수업)</span>' : '') : '🔓 ' + esc(name(si.cur)) + ' <span class="note">까지 열림 (' + si.n + ' / ' + si.gate.length + ')</span>';
        $('stageSteps').innerHTML = si.gate.map(function (k, i) { return '<li class="' + (i < si.n ? 'open' : 'lock') + (i === si.n - 1 && !si.all ? ' cur' : '') + '">' + (i < si.n ? '' : '🔒 ') + esc(name(k)) + '</li>'; }).join('');
        $('btnStageNext').disabled = si.all || state.stageBusy;
        $('btnStageNext').textContent = si.all ? '▶ 다음 단계 열기' : '▶ 다음 단계 열기: ' + name(si.gate[si.n]);
        $('btnStagePrev').disabled = si.n <= 1 || state.stageBusy;
        $('btnStageAll').disabled = si.all || state.stageBusy;
        renderPresentBar();
        renderWait(state.last && state.last.mode === 'team' ? state.boardRows : null);
        renderPop();
    }
    async function setStage(to) {
        var c = watched(); if (!c) return;
        var si = CC.stageInfo(c.exp, c.stage, c.flow); if (!si) return;
        state.stageBusy = true; renderStage();
        $('stageMsg').className = 'note'; $('stageMsg').textContent = '⏳ 학생 화면에 알리는 중…';
        var r = await CC.classStage(c.space, to >= si.gate.length ? CC.STAGE_ALL : to);
        state.stageBusy = false;
        if (!r.ok) { $('stageMsg').className = 'note err'; $('stageMsg').textContent = '⚠️ ' + r.error; renderStage(); return false; }
        c.stage = r.stage;
        state.stageAt = Date.now(); state.stageAtSpace = c.space;   // 연 지 2분 안에는 '↩ 앞 단계' 를 세지 않음
        var n = CC.stageInfo(c.exp, c.stage, c.flow);
        $('stageMsg').textContent = '✅ ' + (n.all ? '모든 단계를 엶' : '‘' + CC.stepName(c.exp, n.cur, c.flow) + '’ 까지 엶') + '. 학생 화면이 저절로 바뀜.';
        renderStage();
        return true;
    }
    /* 단계를 열면 설명부터 (2026-11-23 선생님 '열면 설명부터'): 진행 화면에서 '▶ 다음 단계 열기' 로 열었고 그 단계 설명 장이 있으면
       🎬 발표 보기로 넘어가 그 단계 첫 장 (발표 보기를 열면 가장 뒤에 연 단계 설명부터 — lessonLoad). '◀ 하나 되돌리기'·'모두 열기' 는 진행 화면 그대로 */
    function hasSlides(c, gate) {
        if (!LSx || /:/.test(c.exp)) return Promise.resolve(false);
        return LSx.load(c.exp).then(function (def) { return !!(def && LSx.slidesFor(def, gate, c.flow).length); }).catch(function () { return false; });
    }
    $('btnStageNext').addEventListener('click', function () {
        var c = watched(), si = c && CC.stageInfo(c.exp, c.stage, c.flow); if (!si || si.all) return;
        var nx = si.gate[si.n], from = state.sub;
        setStage(si.n + 1).then(function (ok) {
            // 📋 진행 상황 팝업(발표 보기 위)에서 열었으면: 발표 화면도 그 단계 설명 첫 장부터 (띠의 ▶ 다음 단계와 같게)
            if (ok && from === 'present' && state.sub === 'present' && watched() === c && pres.space) {
                if (pres.undo && pres.undo.space === c.space) presentToast('✅ ‘' + CC.stepName(c.exp, nx, c.flow) + '’ 단계를 엶 · 학생 화면도 넘어감', presentUndo);
                // 띠의 ▶·Enter(openNext)로 열었으면 그 단계 첫 장이 이미 떠 있다 → 저장이 끝난 뒤 다시 첫 장을 띄우지 않고 지금 장을 그대로 맞춤
                //  (2026-12-10: 저장이 끝나기 전에 연 풀이가 닫히고 넘긴 장이 첫 장으로 되돌아가던 문제, tests/present-open-next-ui.test.cjs)
                if (lesson.on && lesson.gate === nx) lessonRender(); else lessonStart(nx, 0);
                return;
            }
            if (!ok || from !== 'run' || state.sub !== 'run' || watched() !== c) return;
            hasSlides(c, nx).then(function (yes) { if (yes && state.sub === 'run' && watched() === c) go(c.space, 'present'); });
        });
    });
    var prevAsking = false;
    $('btnStagePrev').addEventListener('click', async function () {
        var c = watched(), si = c && CC.stageInfo(c.exp, c.stage, c.flow); if (!si || si.n <= 1 || prevAsking) return;
        prevAsking = true;
        var yes = await sure('‘' + stepNames(c)(si.gate[si.n - 1]) + '’ 단계를 다시 잠글까?', '그 단계에 있던 학생은 앞 단계로 돌아감. 쓴 것은 그대로임.', '다시 잠그기');
        prevAsking = false;
        var now = watched(), ni = now === c && CC.stageInfo(c.exp, c.stage, c.flow);
        if (!yes || !ni || ni.n !== si.n) return;   // 묻는 사이에 단계나 수업이 바뀌었으면 하지 않음
        setStage(si.n - 1);
    });
    $('btnStageAll').addEventListener('click', function () { setStage(CC.STAGE_ALL); });
    $('btnSetupSave').addEventListener('click', async function () {
        var c = watched(); if (!c) return;
        var setup = readSetup($('teamSetupEdit'));
        $('setupMsg').className = 'note'; $('setupMsg').textContent = '⏳ 저장하는 중…';
        var r = await CC.classSetup(c.space, setup);
        if (!r.ok) { $('setupMsg').className = 'note err'; $('setupMsg').textContent = '⚠️ ' + r.error; return; }
        c.setup = r.setup; $('setupMsg').textContent = '✅ 저장함. 1차시 목표 ' + r.setup.targetTime + '초 · 2차시 ' + r.setup.targetPct + '%';
    });
    // ----- 팀 결과판 (가족 행사) -----
    // 행사(팀 수업): 팀 폰은 화면이 켜져 있는 동안 1분마다 신호(js/film-rocket.js beatEvery) → 2분 넘게 없으면 🔌 끊김(와이파이·화면 꺼짐)
    var OFF_MS = 2 * 60 * 1000;
    // 바꾼 조건의 값 가짓수: 요약 '값 가짓수' = '1차시·2차시' (예전 줄은 '1차시 값 가짓수'·'2차시 값 가짓수' 두 칸)
    function kindsOf(sm) {
        // 뒤 '*' = 두 값은 쟀지만 한 번만 잰 값이 있음 (6차 중 6, 같은 조건 반복 부족)
        var m = /^(\d+)(\*?)·(\d+)(\*?)$/.exec(String(sm['값 가짓수'] || ''));
        return m ? { t1: Number(m[1]), t2: Number(m[3]), rep: { t1: !!m[2], t2: !!m[4] } } : { t1: Number(sm['1차시 값 가짓수']) || 0, t2: Number(sm['2차시 값 가짓수']) || 0, rep: {} };
    }
    function boardRows(st) {
        var subs = {}; (st.submissions || []).forEach(function (x) { subs[x.jo] = x; });
        var prog = {}; (st.students || []).forEach(function (x) { prog[x.jo] = x; });
        return (st.teams || []).map(function (t) {
            var sub = subs[t.jo], sm = (sub && sub.summary) || {}, pg = prog[t.jo] || null;
            // 팀 폰은 앞 단계를 끝내고 잠김 화면에서 기다리면 '앞단계-done', 끝낸 단계에서 결과를 보거나 더 재면 '단계-more' (js/film-rocket.js stepNow)
            var done = pg && /^([a-z0-9_]+)-(done|more)$/.exec(String(pg.step || '')), ss = CC.studentState(pg, st.now);
            return { jo: t.jo, name: t.name, free: !!t.free, joinAt: t.at ? Date.parse(t.at) || 0 : 0, score: Number(sm['팀 점수']) || 0, quiz: sm['퀴즈 맞힘'], tDiff: sm['시간 도전 차이(초)'], tOk: sm['시간 도전 성공'] === 1,
                hDiff: sm['높이 도전 차이(%)'], media: String(sm['도전 장면'] || ''), hOk: sm['높이 도전 성공'] === 1, spark: sm['생각 바뀜 ✨'],
                ev: { t1: String(sm['1차시 증거'] || ''), t2: String(sm['2차시 증거'] || '') },
                kinds: kindsOf(sm), build: sm['만들기'] == null ? null : Number(sm['만들기']),
                // 💬 예측·정리 문장 (팀 폰 js/film-rocket.js 의 🔮 예측·✍️ 정리 문장)
                // 2026-11-21 비계 4: 무엇을 바꿨는지·우리 숫자(증거) → 예측(까닭) → 결과 · 왜냐하면
                talk: ['1차시', '2차시'].map(function (n) {
                    var e = sm[n + ' 증거'], g = sm[n + ' 예측'], r = sm[n + ' 결과'], w = sm[n + ' 까닭'];
                    return e || g || r || w ? n + ': ' + (e ? '🔧 ' + e + ' · ' : '') + (g ? '예측 ' + g : '') + (g && r ? ' → ' : '') + (r ? '결과 ' + r : '') + (w ? ' · 왜냐하면 ' + w : '') : '';
                }).filter(Boolean),
                step: !pg ? '–' : done ? CC.stepName(st.exp, done[1], st.flow) + (done[2] === 'more' ? (done[1] === 'end' ? ' ✓ 끝냄' : ' ✓ 끝냄 · 더 재는 중') : ' ✓ 기다림') : CC.stepName(st.exp, pg.step, st.flow),
                doneStage: done ? done[1] : '', at: done ? done[1] : pg ? String(pg.step || '') : '', joined: !!pg, points: pg && pg.points != null ? pg.points : null,
                off: !!(ss.joined && ss.ago != null && ss.ago > OFF_MS), state: ss };
        }).sort(function (a, b) { return b.score - a.score || a.jo - b.jo; });
    }
    // 열린 단계 카드·결과판 크게 보기: '⏳ 기다리는 팀 N / 들어온 팀 M' (기다림 = 지금 열린 마지막 단계를 끝내고 잠김 화면)
    function renderWait(rows) {
        var c = watched(), si = c && c.mode === 'team' && CC.stageInfo(c.exp, c.stage);
        var els = [$('stageWait'), $('boardBigWait')];
        if (!si || !rows) { els.forEach(function (e) { e.hidden = true; }); return; }
        // 앞 단계에 남은 팀: 지금 열린 마지막 단계보다 앞 단계에 있는 팀 (끝낸 앞 단계에서 더 하는 중이어도)
        var curI = si.gate.indexOf(si.cur);
        var fresh = stageFresh(c);
        // 단계를 연 지 2분 안에는, 앞 단계를 이미 끝내고 더 재던 팀('… ✓ 끝냄 · 더 재는 중')은 세지 않음 (6차 중 6: 열자마자 모든 팀이 '↩' 로 뜸)
        //  모든 단계를 연 수업은 '앞 단계' 가 없음 (모두 열기 뒤 전 팀이 '↩' 로 뜨던 것)
        rows.forEach(function (r) { var k = si.gate.indexOf(r.at); r.behind = !!(!si.all && r.joined && r.doneStage !== si.cur && (k < 0 || k < curI) && !(fresh && r.doneStage && r.doneStage === si.gate[curI - 1])); });
        var behind = rows.filter(function (r) { return r.behind; });
        var w = rows.filter(function (r) { return r.doneStage === si.cur; }).length, m = rows.length, off = rows.filter(function (r) { return r.off; }).length;
        if (si.all) {   // 모두 열림: 기다림은 없음 — 끊긴 팀만 알림
            els.forEach(function (e) { e.innerHTML = off ? '<span class="ct-off">🔌 연결 끊김 ' + off + '팀</span> · 결과판에서 마지막 신호를 보기' : ''; e.hidden = !off; e.classList.remove('all'); });
            return;
        }
        var all = m > 0 && w === m;
        var html = all ? '✅ <b>모든 팀이 기다림</b> (' + w + ' / ' + m + ') · 다음 단계를 열어도 됨'
            : '⏳ 기다리는 팀 <b>' + w + '</b> / 들어온 팀 <b>' + m + '</b>' + (m ? '' : ' · 아직 들어온 팀이 없음');
        if (off) html += ' <span class="ct-off">· 🔌 연결 끊김 ' + off + '팀</span>';
        if (behind.length) html += '<details class="ct-behind"><summary>↩ 앞 단계에 남은 팀 <b>' + behind.length + '</b></summary>' +
            behind.map(function (r) { return '<span class="ct-behind-team">' + esc(r.name) + ' · ' + esc(r.step) + '</span>'; }).join('') + '</details>';
        els.forEach(function (e) { e.innerHTML = html; e.hidden = false; e.classList.toggle('all', all); });
    }
    // 🎯 도전 장면 단추 (팀 폰이 얼굴을 캐릭터로 가려 보낸 사진·'펑' 앞뒤 움직이는 그림 GIF, 2026-12-11 전에는 앞뒤 3초 영상). 요약 '도전 장면' = 차시마다 g(사진+움직이는 그림)·v(사진+영상, 예전)·p(사진)·x(얼굴 가리기 못 함)·n(팀이 확인하고 안 보냄)·-(없음)
    function mediaBtns(r, part) {
        var k = (r.media || '').charAt(part === 't1' ? 0 : 1);
        if (k === 'x') return ' <span class="ct-media-no">📷 없음(얼굴 가리기 못 함)</span>';
        if (k === 'n') return ' <span class="ct-media-no">📷 안 보냄</span>';   // 팀이 확인 화면에서 '가려지지 않은 얼굴이 있어요'
        if (k !== 'v' && k !== 'g' && k !== 'p') return '';
        var b = function (kind, ic, label) { return '<button type="button" class="ct-media-btn" data-media="' + r.jo + '~' + part + '~' + kind + '" data-team="' + esc(r.name) + '" aria-label="' + esc(r.name) + ' ' + label + '">' + ic + '</button>'; };
        return ' <span class="ct-media">' + b('photo', '📷', '도전 사진') + (k === 'g' ? b('gif', '🎞', '도전 움직이는 그림') : k === 'v' ? b('video', '▶', '도전 영상') : '') + '</span>';
    }
    // 누를 때만 그 하나를 읽어 크게 (결과판 어디서나: 진행 화면·크게 보기·발표 화면 결과판)
    async function openMedia(btn) {
        var c = watched(), m = /^(\d{1,2})~(t[12])~(photo|video|gif)$/.exec(btn.dataset.media || ''); if (!c || !m) return;
        var box = document.getElementById('ctMedia');
        if (!box) {
            box = document.createElement('div'); box.id = 'ctMedia'; box.className = 'ct-media-modal'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
            box.innerHTML = '<div class="ct-media-in"><div class="ct-media-head"><b id="ctMediaTitle"></b><button type="button" class="secondary" id="ctMediaClose">✕ 닫기</button></div><div id="ctMediaBody" class="ct-media-body"></div>' +
                '<p class="note">얼굴은 팀 폰이 캐릭터로 가린 뒤 보냄 · 수업을 마치면 지워짐</p></div>';
            document.body.appendChild(box);
            var close = function () { box.hidden = true; document.getElementById('ctMediaBody').innerHTML = ''; };
            box.addEventListener('click', function (e) { if (e.target === box || e.target.id === 'ctMediaClose') close(); });
            // 크게 본 동안에는 발표 보기 넘기기 키(→·Space 등)가 장을 넘기지 않게
            // window 의 잡기 단계(가장 먼저)에서 받아 '📋 진행 상황' 팝업·발표 보기의 Esc·넘기기가 함께 움직이지 않게 (Esc 는 사진만 닫음)
            window.addEventListener('keydown', function (e) { if (box.hidden) return; if (e.key === 'Escape') { e.preventDefault(); close(); } if (e.key !== 'Tab') e.stopImmediatePropagation(); }, true);
        }
        var body = document.getElementById('ctMediaBody');
        document.getElementById('ctMediaTitle').textContent = (btn.dataset.team || '') + ' · ' + (m[2] === 't1' ? '⏱ 시간 도전' : '🎯 높이 도전') + ' ' + (m[3] === 'photo' ? '사진' : m[3] === 'gif' ? '움직이는 그림' : '영상');
        body.innerHTML = '<p class="note">⏳ 불러오는 중…</p>'; box.hidden = false;
        var r = await CC.mediaGet(c.space, { jo: Number(m[1]), part: m[2], kind: m[3] });
        if (box.hidden) return;
        var d = r && r.ok && r.media && String(r.media.data || '');
        if (!d || !/^data:(image\/(jpeg|webp|gif)|video\/(webm|mp4));base64,/.test(d)) { body.innerHTML = '<p class="note">' + esc(r && !r.ok ? '⚠️ ' + r.error : '아직 없음 (수업을 마쳐 지웠거나 보내는 중임)') + '</p>'; return; }
        var el = document.createElement(m[3] === 'video' ? 'video' : 'img');
        if (m[3] === 'video') { el.controls = true; el.autoplay = true; el.loop = true; el.muted = true; el.playsInline = true; el.setAttribute('playsinline', ''); }
        else el.alt = (btn.dataset.team || '') + (m[3] === 'gif' ? ' 도전 장면 (느리게 움직이는 그림)' : ' 도전 장면');
        el.src = d; body.innerHTML = ''; body.appendChild(el);
    }
    document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-media]'); if (b) { e.preventDefault(); openMedia(b); } });
    // big: true = 크게 보기(진행 화면의 🖥), 'present' = 🎬 발표 화면에 띄운 결과판 (2026-11-23 가상 수업 4차: 관리 표시 🔌·✓ 빼고, 값이 하나도 없는 ⏱·🎯 칸은 숨기고, 💬 생각을 크게)
    /* 🎬 발표 화면 🏆 결과판 (가상 수업 5차 상 2·중 6): 프로젝터에는 순위·점수·🔌 없이 팀마다 한 줄 — 바꾼 것 ① → ② · 우리 숫자 · 도전,
       같은 바꿀 것끼리 나란히 (진행 화면·크게 보기 결과판은 그대로) */
    function presentBoard(rows) {
        if (!rows.length) return '<p class="note">아직 들어온 팀이 없음.</p>';
        var varOf = function (e) { var m = /^([^0-9½¼¾①②]+?)\s*[0-9½¼¾]/.exec(e || ''); return m ? m[1].trim() : (e ? e : '~'); };
        var list = rows.slice().sort(function (a, b) {
            return varOf(a.ev.t1).localeCompare(varOf(b.ev.t1)) || varOf(a.ev.t2).localeCompare(varOf(b.ev.t2)) || a.jo - b.jo;
        });
        var n = function (v, unit) { return esc(Math.abs(Number(v))) + unit; };
        var cell = function (ev, diff, ok, unit, part, r) {
            var ch = diff == null ? '' : ' <span class="ct-pb-ch' + (ok ? ' ok' : ' no') + '">' + (part === 't1' ? '⏱ ' : '🎯 ') + (ok ? '🎉 ' : '❌ ') + n(diff, unit) + '</span>';
            return '<td>' + (ev ? esc(ev) : '<span class="note">–</span>') + ch + mediaBtns(r, part) + '</td>';
        };
        return '<div class="ct-board-wrap ct-board-present"><table class="ct-board ct-pboard"><thead><tr><th>팀</th><th>1차시 · 바꾼 것 → 우리 숫자</th><th>2차시 · 바꾼 것 → 우리 숫자</th></tr></thead><tbody>' +
            list.map(function (r) {
                return '<tr><th scope="row">' + esc(r.name) + '</th>' + cell(r.ev.t1, r.tDiff, r.tOk, '초 차이', 't1', r) + cell(r.ev.t2, r.hDiff, r.hOk, '% 차이', 't2', r) + '</tr>';
            }).join('') + '</tbody></table></div>';
    }
    function boardTable(rows, big) {
        if (big === 'present') return presentBoard(rows);
        if (!rows.length) return '<p class="note">아직 들어온 팀이 없음. 가족이 QR 로 들어와 팀 이름을 정하면 여기에 나옴.</p>';
        var n = function (v, unit) { return v == null || v === '' ? '–' : esc(Math.abs(Number(v))) + unit; };
        var pres = big === 'present', has = function (k) { return !pres || rows.some(function (r) { return r[k] != null && r[k] !== ''; }); };
        var cT = has('tDiff'), cHD = has('hDiff');   // 🚀 최고 높이 칸은 2026-11-23 뺌
        return '<div class="ct-board-wrap' + (pres ? ' ct-board-present' : '') + '"><table class="ct-board"><thead><tr><th>팀</th><th>⭐ 점수</th>' + (cT ? '<th>⏱ 시간 도전</th>' : '') + (cHD ? '<th>🎯 높이 도전</th>' : '') + '<th>💬 생각</th>' + (big ? '' : '<th>지금</th>') + '</tr></thead><tbody>' +
            rows.map(function (r, i) {
                return '<tr><td>' + (i < 3 && r.score ? ['🥇', '🥈', '🥉'][i] + ' ' : '') + '<b>' + esc(r.name) + '</b>' +
                    (r.off && !pres ? ' <span class="ct-off" title="마지막 신호 ' + esc(CC.agoText(r.state.ago)) + '">🔌 ' + esc(CC.agoText(r.state.ago)) + '</span>' : '') +
                    (big && !pres && r.doneStage ? ' <span class="ct-waitmark">✓ 기다림</span>' : '') + '</td><td><b>' + r.score + '</b></td>' +
                    (cT ? '<td class="' + (r.tOk ? 'ok' : '') + '">' + (r.tDiff == null ? '–' : (r.tOk ? '🎉 ' : '❌ ') + n(r.tDiff, '초 차이')) + mediaBtns(r, 't1') + '</td>' : '') +
                    (cHD ? '<td class="' + (r.hOk ? 'ok' : '') + '">' + (r.hDiff == null ? '–' : (r.hOk ? '🎉 ' : '❌ ') + n(r.hDiff, '% 차이')) + mediaBtns(r, 't2') + '</td>' : '') +
                    // 💬 은 크게 보기(프로젝터)에도 — 팀 이름은 지금처럼
                    '<td class="note ct-talk">' + (r.talk && r.talk.length ? r.talk.map(function (t) { return '<div>' + esc(t) + '</div>'; }).join('') : '–') + '</td>' +
                    (big ? '' : '<td class="note' + (r.doneStage ? ' ct-waitcell' : '') + (r.behind ? ' ct-behindcell' : '') + '">' + (r.behind ? '↩ ' : '') + esc(r.step) + (r.behind ? ' (앞 단계)' : '') + '</td>') + '</tr>';
            }).join('') + '</tbody></table></div>';
    }
    function renderBoard(st) {
        var rows = boardRows(st);
        $('watchSum').innerHTML = '<div>들어온 팀<b>' + rows.length + ' / ' + (st.groups || []).length + '</b></div>' +
            '<div>활동 중<b>' + rows.filter(function (r) { return r.state.joined && !r.state.idle; }).length + '</b></div>' +
            '<div>시간 도전 성공<b>' + rows.filter(function (r) { return r.tOk; }).length + '</b></div>' +
            '<div>높이 도전 성공<b>' + rows.filter(function (r) { return r.hOk; }).length + '</b></div>';
        state.boardRows = rows; renderWait(rows);
        $('board').innerHTML = boardTable(rows, false);
        $('boardBigBody').innerHTML = boardTable(rows, true);
        renderPresentBar();
        var c = watched(); $('boardBigTitle').textContent = '🏆 팀 결과판' + (c && c.setup ? ' · 목표 ' + c.setup.targetTime + '초 · 아이 키 ' + (c.setup.targetPct || 100) + '%' : '');
        $('groups').innerHTML = '';
    }
    $('btnBoardBig').addEventListener('click', function () {
        var c = watched(); $('boardBigQr').innerHTML = c ? (qrSvg(studentLink(c), 'H') || '') + '<b>' + esc(c.classCode) + '</b>' : '';
        $('boardBig').hidden = false; $('btnBoardClose').focus();
    });
    $('btnBoardClose').addEventListener('click', function () { $('boardBig').hidden = true; });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') $('boardBig').hidden = true; });
    $('btnRefresh').addEventListener('click', function () { refresh(); });
    function watched() { return byId(state.watching); }
    // 📝 보고서 최종 제출 수 (보고서 실험만 — 2026-12-09 가상 수업: '제출한 조'가 측정값만 세서 보고서를 내도 0)
    //   noData 실험(교사 연수)은 측정값이 없어 '📤 측정값 보낸 조'를 보이지 않음
    function hasReport(exp) { var e = CC.expInfo(exp); return !!(e && e.steps && e.steps.conclusion); }
    function hasData(exp) { var e = CC.expInfo(exp); return !(e && e.noData); }
    // 보고서 최종 제출한 학생 수: 학생 신호(progress rep: 1 쓰는 중 · 2 최종 제출)로 셈 — 보고서를 따로 읽지 않음(🔄 때만 읽기 원칙)
    function repCount(st) { var n = 0, any = false; (st.students || []).forEach(function (x) { if (x.rep) any = true; if (x.rep === 2) n++; }); return any ? n : null; }
    function startWatch() { stopWatch(); refresh(); }
    function stopWatch() { clearTimeout(state.timer); state.timer = null; }
    // 학생 신호가 오면 바로 다시 그림 (Firestore 실시간)
    function liveFor(c) {
        if (!c || state.liveSpace === c.space) return;
        if (state.liveOff) { try { state.liveOff(); } catch (e) { /* 무시 */ } state.liveOff = null; }
        state.liveSpace = c.space;
        LS.watchClass('lab:' + c.space, c.classCode, function () { if (state.view === 'main' && isLive() && !document.hidden) refresh(); })
            .then(function (off) { if (state.liveSpace === c.space) state.liveOff = off; else if (off) off(); });
    }
    async function refresh() {
        clearTimeout(state.timer);
        var c = watched(), msg = $('watchMsg');
        if (!signed()) { msg.textContent = '맨 위에서 구글 로그인을 하기.'; $('groups').innerHTML = ''; $('watchSum').innerHTML = ''; return; }
        if (!c) { msg.textContent = '① 수업 만들기에서 수업을 먼저 만들기.'; $('groups').innerHTML = ''; $('watchSum').innerHTML = ''; return; }
        if (document.hidden) { state.timer = setTimeout(refresh, POLL_MS); return; }
        if (state.refreshing) { state.again = true; return; }
        state.refreshing = true;
        var r = await CC.classStatus('lab:' + c.space, c.classCode);
        state.refreshing = false;
        if (c !== watched()) return;
        if (!r.ok) msg.innerHTML = '<span class="err">⚠️ ' + esc(r.error) + '</span>' + (state.last ? ' (마지막으로 받은 내용을 보여 줌)' : '');
        else {
            state.last = r; state.lastSpace = c.space;
            msg.textContent = '🟢 ' + new Date().toLocaleTimeString('ko-KR') + ' · 학생이 움직이면 바로 바뀜';
            render(r);
            liveFor(c);
            // 실험별 결과 부품(플랑크 js/class-teacher-planck.js, 🧩 모아 보기 js/class-teacher-gather.js 등)에 지금 보는 수업·받은 진행 자료를 알림
            try { window.dispatchEvent(new CustomEvent('ct-watch', { detail: { cls: c, status: r } })); } catch (e) { /* 무시 */ }
            presentLive();   // 발표 화면: 🏆·🧩 모아 보기·응답 장의 팀 답
        }
        if (state.again) { state.again = false; return refresh(); }
        if (state.view === 'main' && isLive()) state.timer = setTimeout(refresh, POLL_MS);
    }
    // ---------- 🎬 발표 보기 (2026-11-20 선생님 "수업 진행하기에서는 학생의 화면이 보이도록", "웹앱만으로 프레젠테이션을 대신") ----------
    // 그 수업의 실험 페이지를 발표용(?present=1)으로 iframe 에 띄움: 학생으로 참여하지 않고(자리·하트비트·조 공유 없음) 단계 잠금은 학생과 같게.
    // 선생님은 → · PageDown · Space 로 그 단계 안의 작은 탭을 넘기고(학생 폰은 그대로), 단계 끝에서 한 번 더 누르면 '다음 단계를 열까요?'
    var pres = { space: '', ask: null, layout: 'side', frameGate: '' };
    // ⇔ 나란히(설명 + 학생 화면) / ⬜ 설명만 — 이 브라우저에 기억 (기본 나란히)
    try { if (localStorage.getItem('ct-present-layout') === 'deck') pres.layout = 'deck'; } catch (e) { /* 무시 */ }
    function applyLayout() {
        $('presentPane').classList.toggle('lay-side', pres.layout === 'side');
        if (typeof lesson !== 'undefined' && lesson.on && LSx) LSx.fit($('pSlides'));
    }
    applyLayout();
    /* 학생 화면 칸 비율 (2026-11-23 선생님 "이부분 비율 조절해서 최적화해"): 칸 높이에 맞춘 실제 기기 비율, 남는 폭은 설명 장으로
       · 행사형(로켓) = 폰 9 : 19.5 (틀 테두리까지), 안쪽은 틀을 채우게 키움 (js/lab-ui.js presentFit, iframe data-fit="phone")
       · 7단계 = 칸 높이를 다 쓰는 세로 칸(폭의 26 %, 1600 폭 아래는 34 %)에 노트북 화면을 좁은 배치로 — 16 : 10 노트북 틀은 위아래가 비고 글자가 너무 작아 쓰지 않음 */
    var PHONE_AR = 9 / 19.5, STEP_W = 0.26, STEP_W_SMALL = 0.34;
    function sizeFrame() {
        var pane = $('presentPane'), box = pane.querySelector('.ct-pframe'), f = $('presentFrame');
        if (!box || pane.hidden) return;
        var r = box.getBoundingClientRect(); if (!r.height) return;
        var phone = pane.classList.contains('phone'), fw;
        if (phone) fw = Math.round(r.height * PHONE_AR);
        else fw = Math.round(r.width * (window.innerWidth < 1600 ? STEP_W_SMALL : STEP_W));   // 작은 노트북 화면은 학생 화면이 너무 좁지 않게 조금 더
        var v = fw + 'px';
        if (box.style.getPropertyValue('--fw') !== v) box.style.setProperty('--fw', v);
        var fit = phone ? 'phone' : '';
        if ((f.getAttribute('data-fit') || '') !== fit) {
            if (fit) f.setAttribute('data-fit', fit); else f.removeAttribute('data-fit');
            try { f.contentWindow.dispatchEvent(new Event('resize')); } catch (e) { /* 무시 */ }
        }
    }
    if (window.ResizeObserver) new ResizeObserver(sizeFrame).observe(document.querySelector('#presentPane .ct-pframe'));
    if (window.MutationObserver) new MutationObserver(sizeFrame).observe($('presentPane'), { attributes: true, attributeFilter: ['class', 'hidden'] });
    window.addEventListener('resize', sizeFrame);
    function frameDoc() { try { var f = $('presentFrame'); return f && f.contentDocument && f.contentDocument.body ? f.contentDocument : null; } catch (e) { return null; } }
    function shown(el) { return !!(el && el.getClientRects().length); }
    // 발표 틀 주소 바꾸기: src 를 바꾸면 브라우저 뒤로 가기 기록에 쌓여 '뒤로' 가 틀 안에서만 돎 → replace 로 (2026-11-23 발표 보기가 첫 화면)
    function setFrame(url) {
        var f = $('presentFrame');
        try { if (f.contentWindow) { f.contentWindow.location.replace(url); return; } } catch (e) { /* 아래로 */ }
        f.src = url;
    }
    function isPhoneFrame(c) { return c.mode === 'team' || c.exp === 'rocket'; }
    function openPresent(c) {
        $('presentPane').classList.toggle('phone', isPhoneFrame(c));
        if (pres.space !== c.space) {
            pres.space = c.space; closeAsk(); pres.open = Array.isArray(c.lessonOpen) ? c.lessonOpen.slice() : [];
            var u = new URL(studentLink(c));
            u.searchParams.set('present', '1');
            setFrame(u.href);
            lessonLoad(c);
        }
        sizeFrame();
        renderPresentBar();
    }
    function closePresent() {
        if (!pres.space) return;
        visitClose();
        lessonOff();   // 학생 화면의 👀 띠를 내림 (수업 문서 lesson.on = false)
        setPanel('');
        pres.space = ''; closeAsk(); setFrame('about:blank');
        lesson.def = null;
        if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () { /* 무시 */ });
    }
    function stepNames(c) { return function (k) { return CC.stepName(c.exp, k, c.flow); }; }
    function renderPresentBar() {
        var c = watched(); if (!c || !pres.space) return;
        var si = CC.stageInfo(c.exp, c.stage, c.flow), name = stepNames(c);
        // 띠는 얇게 (2026-11-23): 짧은 말, 뜻은 title 에
        // 단계 번호를 앞에 (2026-12-11 점검: 1920 화면에서 '(2 /…' 로 잘림)
        $('pStage').innerHTML = si ? (si.all ? '✅ 모두 열림' : '<b>' + si.n + '/' + si.gate.length + '</b> ' + esc(name(si.cur))) : '';
        $('pStage').title = si ? (si.all ? '학생 화면: 모든 단계 열림' : '학생 화면: ‘' + name(si.cur) + '’ 까지 열림') : '';
        var j = '';
        try { j = presentStatus(c, si); } catch (e) { j = ''; }
        if ($('pJoined').getAttribute('data-sig') !== j) { var wasOpen = !!$('pJoined').querySelector('details[open]'); $('pJoined').innerHTML = j; $('pJoined').setAttribute('data-sig', j); if (wasOpen && $('pJoined').querySelector('details')) $('pJoined').querySelector('details').open = true; }
        // 물어보는 사이에 다른 화면(선생님 폰·📋 진행 상황)에서 그 단계를 이미 열었으면 팝업을 닫음
        if (pres.ask && (!si || si.all || si.gate[si.n] !== pres.ask.gate)) closeAsk();
        paintNext(c, si);
        // 나란히 ↔ 설명만 (2026-11-23): 왼쪽(설명 장·🧩·🏆)이 떠 있으면 ⇔ 나란히 / ⬜ 설명만.
        // '📱 학생 크게'(설명을 닫고 학생 화면만)는 2026-11-23 선생님 "학생 화면만 크게 보이는 기능은 필요 없어"로 뺌 — 설명 장은 마지막 장 다음 → 로 학생 화면이 되고, 📖 설명 은 그때만 보임
        var left = lesson.on || !!pres.panel, pm = $('btnPMode'), pl = $('btnPLayout');
        pm.hidden = left || !lesson.def;
        pm.textContent = '📖 설명';
        pm.title = '이 단계 설명 장 보기 (학생 화면은 옆에)';
        pl.hidden = !left;
        pl.textContent = pres.layout === 'side' ? '⬜ 설명만' : '⇔ 나란히';
        pl.title = pres.layout === 'side' ? '학생 화면을 접고 ' + (pres.panel ? '이것만' : '설명만') + ' 크게' : '학생 화면을 옆에 함께';
        // 🔓 풀이: 지금 장에 풀이가 있고 아직 안 열었을 때 (→ 와 같음)
        var sl = lesson.on && lesson.list[lesson.i];
        $('btnPReveal').hidden = !(sl && sl.reveal && !pres.panel);
        $('btnPReveal').disabled = !!(sl && lesson.rev);
        $('btnPReveal').textContent = sl && lesson.rev ? '✅ 풀이 열림' : '🔓 풀이';
        $('btnPBack').disabled = !si || si.n <= 1 || state.stageBusy;
        // 🧩 모아 보기 · 🏆 결과판: 프로젝터에 띄울 것을 바꿈 (팀 수업 = 결과판·💬 팀 생각, 조 수업 = 🧩 모아 보기 카드)
        $('btnPBoard').hidden = c.mode !== 'team';
        $('btnPGather').hidden = !hasData(c.exp) || !(c.mode === 'team' || window.ClassTeacherGather);   // 측정값이 없는 수업(교사 연수)은 모을 것이 없어 빈 화면이 됨 → 단추를 감춤 (2026-12-22)
        $('btnPBoard').classList.toggle('on', pres.panel === 'board');
        $('btnPGather').classList.toggle('on', pres.panel === 'gather');
        $('btnPBoard').setAttribute('aria-pressed', pres.panel === 'board' ? 'true' : 'false');
        $('btnPGather').setAttribute('aria-pressed', pres.panel === 'gather' ? 'true' : 'false');
    }
    /* ---------- 프로젝터에 띄울 것 바꾸기 (2026-11-23 '프로젝터 = 정보의 중심'): '' = 설명 장·학생 화면, 'board' = 🏆 결과판, 'gather' = 🧩 모아 보기 ---------- */
    var gatherHome = null;
    function setPanel(v) {
        var was = pres.panel;
        pres.panel = v || '';
        $('presentPane').classList.toggle('pp-panel', !!pres.panel);
        $('pPanel').hidden = !pres.panel;
        // 조 수업의 🧩 모아 보기는 진행 화면의 카드를 그대로 옮겨 씀 (단추·그래프가 살아 있게), 닫으면 제자리로
        var card = $('gatherCard');
        if (pres.panel === 'gather' && watched() && watched().mode !== 'team') {
            if (!gatherHome) gatherHome = { parent: card.parentNode, next: card.nextSibling };
            $('pPanel').innerHTML = ''; $('pPanel').appendChild(card);
        } else if (gatherHome && card.parentNode === $('pPanel')) {
            gatherHome.parent.insertBefore(card, gatherHome.next); gatherHome = null;
        }
        if (was !== pres.panel) renderPanel();
        renderPresentBar();
    }
    function renderPanel() {
        var c = watched(), box = $('pPanel');
        if (!pres.panel || !c) { if (!box.querySelector('#gatherCard')) box.innerHTML = ''; return; }
        if (pres.panel === 'board') {
            box.innerHTML = '<h2 class="ct-ppanel-h">🏆 팀 결과판' + (c.setup ? ' <span class="note">목표 ' + esc(c.setup.targetTime) + '초 · 아이 키 ' + esc(c.setup.targetPct || 100) + '%</span>' : '') + '</h2>' + boardTable(state.boardRows || [], 'present');
        } else if (pres.panel === 'gather' && c.mode === 'team') {
            // 가족 행사: 팀마다 💬 예측 → 결과 → 우리 숫자 (결과판 💬 열과 같은 말)
            var rows = (state.boardRows || []).filter(function (r) { return r.talk && r.talk.length; });
            box.innerHTML = '<h2 class="ct-ppanel-h">🧩 팀 생각 모아 보기</h2>' + (rows.length ? '<div class="ct-ptalk">' + rows.map(function (r) {
                return '<div class="ct-ptalk-card"><b>' + esc(r.name) + '</b>' + r.talk.map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('') + '</div>';
            }).join('') + '</div>' : '<p class="note">아직 예측·정리 문장을 보낸 팀이 없음.</p>');
        }
    }
    $('btnPBoard').addEventListener('click', function () { setPanel(pres.panel === 'board' ? '' : 'board'); });
    $('btnPGather').addEventListener('click', function () {
        setPanel(pres.panel === 'gather' ? '' : 'gather');
        // 조 수업: 단추를 한 번 누르면 바로 큰 화면 (예전에는 거의 빈 카드가 먼저 나와 한 번 더 눌러야 했음)
        var b = $('btnGather'); if (pres.panel === 'gather' && watched() && watched().mode !== 'team' && b) b.click();
    });
    window.addEventListener('ct-gather-close', function () { if (pres.panel === 'gather') setPanel(''); });
    // 진행 자료가 새로 오면: 띄운 결과판·모아 보기·응답 장 다시 그리기
    function presentLive() {
        if (state.sub !== 'present' || !pres.space) return;
        if (pres.panel) renderPanel();
        if (answerSlide()) answersPaint();
    }
    /* 발표 화면 띠의 팀(조) 상태 — 설명 장을 보는 동안에도 (하트비트·제출 요약만, 규칙·색인 그대로)
       팀 수업: 들어온 팀 · ⏳ 기다리는 팀 · 하는 중(펼치면 이름) · 🔧 값을 한 번도 안 바꾼 팀(1·2차시)
       조 수업: 들어온 학생 · 보낸 조 · 아직 안 보낸 조(펼치면 조 번호) */
    // '🔧 값 안 바꿈' (5b 하 5): 한 가지 값만 잰 팀을, 측정 시간이 끝난 뒤(🎯 도전 장을 띄웠거나 그 단계를 끝내고 기다림)에만
    // — 단계를 열자마자·① 을 반복해 재는 동안에는 띄우지 않음
    function stillRows(c, joined, part, cur) {
        if (!part) return [];
        var L = c && c.lesson, past = !!(L && L.on && (L.key === 'ch-' + part || (part === 't1' && /^(build|action|mass|plan-t2|do-t2|ch-t2|end-|card)/.test(L.key || '')) || (part === 't2' && /^(end-|card)/.test(L.key || ''))));
        return joined.filter(function (r) { return (r.kinds && r.kinds[part] || 0) === 1 && (past || (cur && r.doneStage === cur)); });
    }
    function zeroRows(c, joined, part) {
        var L = c && c.lesson, k = L && L.on ? L.key || '' : '';
        // 2차시 도전 장(ch-t2)부터는 두 차시 모두 (예전: ch-t2 에서 1차시만 봐서 2차시를 하나도 안 잰 팀이 안 보임)
        var parts = /^(end-|card)/.test(k) || k === 'ch-t2' ? ['t1', 't2'] : /^(ch-t1|build|action|mass|plan-t2|do-t2)$/.test(k) ? ['t1'] : [];
        // 못 잰 차시 목록을 함께 (r.zeroParts) — 둘 다 못 쟀으면 '아직 하나도 안 잼'
        return joined.filter(function (r) {
            var miss = parts.filter(function (p) { return !(r.kinds && r.kinds[p]); });
            r.zeroParts = miss;
            return miss.length > 0;
        });
    }
    // 📏 두 값은 쟀지만 한 번만 잰 값이 있는 팀 (요약 '값 가짓수' 뒤 '*', 6차 중 6) — 측정 시간이 끝난 뒤에만
    function repRows(c, joined, part, cur) {
        if (!part) return [];
        var L = c && c.lesson, past = !!(L && L.on && (L.key === 'ch-' + part || (part === 't1' && /^(build|action|mass|plan-t2|do-t2|ch-t2|end-|card)/.test(L.key || '')) || (part === 't2' && /^(end-|card)/.test(L.key || ''))));
        return joined.filter(function (r) { return r.kinds && r.kinds.rep && r.kinds.rep[part] && (past || (cur && r.doneStage === cur)); });
    }
    // 🆕 수업 중에 새로 들어온 팀 (다른 팀보다 5분 넘게 늦게, 들어온 지 5분 안) — 앞 내용을 놓쳤을 수 있음
    function newRows(rows, now) {
        var first = rows.filter(function (r) { return r.joinAt; }).reduce(function (m, r) { return Math.min(m, r.joinAt); }, Infinity);
        return rows.filter(function (r) { return r.joined && r.joinAt && r.joinAt - first > 300000 && now - r.joinAt < 300000; });
    }
    // 단계를 연 지 2분 안에는 앞 단계 팀을 '↩ 앞 단계' 로 세지 않음 (하던 측정을 마치는 중, 6차 중 6)
    // 이 브라우저에서 자리를 넘긴 팀 (수업마다): 다시 잡히면 📋 팀 칸에 '🔁 새 폰으로 이어 함'
    function handedGet(space) { try { return JSON.parse(localStorage.getItem('ct-handed:' + space) || '{}') || {}; } catch (e) { return {}; } }
    function handedSet(space, jo) { var o = handedGet(space); o[jo] = 1; try { localStorage.setItem('ct-handed:' + space, JSON.stringify(o)); } catch (e) { /* 저장 못 함 */ } }
    function stageFresh(c) { return !!(c && state.stageAt && state.stageAtSpace === c.space && Date.now() - state.stageAt < 120000); }
    function presentStatus(c, si) {
        var st = state.last; if (!st) return '';
        var names = function (list) { return list.map(function (x) { return '<span class="ct-pname">' + esc(x) + '</span>'; }).join(''); };
        if (c.mode === 'team') {
            var rows = state.boardRows || boardRows(st), joined = rows.filter(function (r) { return r.joined; });
            var cur = si && !si.all ? si.cur : '', part = si && (si.cur === 't1' || si.cur === 't2') ? si.cur : '';
            var wait = cur ? joined.filter(function (r) { return r.doneStage === cur; }) : [];
            var doing = joined.filter(function (r) { return wait.indexOf(r) < 0; });
            var still = stillRows(c, joined, part, cur);
            // 띠에는 작은 숫자만, 팀 이름은 펼친 안에만 (2026-11-23)
            var offN = joined.filter(function (r) { return r.off; }).length;
            // '⏳ 0' 은 뜻을 알 수 없었음 (2026-12-11 처음 하는 선생님 점검) → '이 단계 다 함 N'
            var h = '<span title="들어온 팀 · 이 단계를 다 한 팀 · 🔌 연결 끊김">👨‍👩‍👧 <b>' + joined.length + '</b>팀' + (rows.length > joined.length ? '/' + rows.length : '') +
                (cur ? ' · ✅ 다 함 <b>' + wait.length + '</b>' : '') + (offN ? ' · 🔌 <b>' + offN + '</b>' : '') + '</span>';
            var more = (cur && doing.length ? '<p>▶ 하는 중 ' + doing.length + ': ' + names(doing.map(function (r) { return r.name + ' · ' + r.step; })) + '</p>' : '') +
                (still.length ? '<p>🔧 아직 한 가지 값으로만 잰 팀 ' + still.length + ': ' + names(still.map(function (r) { return r.name; })) + '</p>' : '') +
                (joined.filter(function (r) { return r.off; }).length ? '<p>🔌 연결 끊김: ' + names(joined.filter(function (r) { return r.off; }).map(function (r) { return r.name; })) + '</p>' : '');
            var sumTxt = [cur && doing.length ? '하는 중 ' + doing.length : '', still.length ? '🔧 값 안 바꾼 팀 ' + still.length : ''].filter(Boolean).join(' · ');
            return h + (more ? ' <details class="ct-pmore"><summary>' + (sumTxt || '자세히') + '</summary><div>' + more + '</div></details>' : '');
        }
        var s = CC.summarize(st), notSent = s.groups.filter(function (g) { return !(g.sub && g.sub.rows); });
        var joinedG = s.groups.filter(function (g) { return g.members.some(function (m) { return m.state && m.state.joined; }); });
        // 짧게 (띠가 두 줄이 되면 발표 화면이 작아짐): 보낸 조는 누르면 아직 안 보낸 조 번호
        return '<span title="들어온 학생">🧑‍🎓 ' + s.joined + ' / ' + s.total + '명</span>' +
            (joinedG.length && hasData(st.exp) ? ' <details class="ct-pmore"><summary>📤 ' + s.submittedGroups + '/' + s.groups.length + '조</summary><div><p>' + (notSent.length ? '아직 안 보낸 조: ' + names(notSent.map(function (g) { return g.jo + '조'; })) : '모든 조가 보냄') + '</p></div></details>' : '');
    }
    /* ▶ 하나로 넘기기 + 단계 열기 (2026-12-11 선생님 "수업 진행과 차시 열기가 이원화 되어서 불편해", "다음을 누르면 그냥 화면이 넘어가"):
       다음 단계가 잠긴 끝(설명 마지막 장 · 학생 화면 마지막 탭)에서 ▶(→ · Space · PageDown · Enter · 밀기)를 누르면 '다음 단계를 열까요?' 팝업,
       한 번 더 누르면 열고 그 단계 첫 장으로 넘어감 (학생 화면도 함께). ← · Esc · 바깥 누르기는 그만두기.
       띠의 ▶ 는 글·폭이 늘 그대로이고 끝에서 색만 초록 (2026-12-23 선생님 "열기는 팝업으로 띄워서 배치 일관성 유지" — 예전에는 단추가 '▶ ○○ 열기' 로 길어져 옆 단추가 밀림).
       팝업이 뜬 지 0.7초 안에 누른 것은 무시(빨리 두 번 눌러 잘못 열리거나 바로 닫히지 않게), 연 뒤 몇 초 동안 '↩ 되돌리기' 알림. 앞질러 열기는 📋 진행 상황 팝업 */
    var ARM_MS = 700;
    function edgeGate(c, si) {
        if (!c || !si || si.all || !pres.space || pres.panel || !lesson.on) return '';
        var k = si.gate.indexOf(lesson.gate), s = lesson.list[lesson.i];
        if (k < 0 || k !== si.n - 1 || !si.gate[si.n]) return '';
        if (lesson.i + 1 < lesson.list.length || (s && s.reveal && !lesson.rev)) return '';
        return si.gate[si.n];
    }
    function paintNext(c, si) {
        var nb = $('btnPNext'), g = edgeGate(c, si), t = g ? '다음 단계 열기: ' + stepNames(c)(g) : '다음';
        var vn = visitNow(); if (vn && !vn.step && visit.seen !== vn.id && !pres.panel) { g = ''; t = visitName(vn) + ' 교사 화면 열기'; } else vn = null;   // 단계가 적힌 장(보고서 쓰기 · AI 시험)은 ▶ 가 그대로 '다음'
        nb.classList.toggle('good', !!g || !!vn); nb.classList.toggle('secondary', !g && !vn);
        nb.title = t + ' (→)'; nb.setAttribute('aria-label', t);
        nb.disabled = !!g && !!state.stageBusy;
    }
    function closeAsk() { var a = pres.ask; pres.ask = null; if (a) a.box.close(null, true); }
    function askReady() { return !!pres.ask && Date.now() - pres.ask.at >= ARM_MS; }
    function askOpen() {
        var c = watched(), si = c && CC.stageInfo(c.exp, c.stage, c.flow);
        if (!si || si.all || state.stageBusy || pres.ask) return;
        var g = si.gate[si.n], b = document.createElement('div'), nm = document.createElement('b'), note = document.createElement('span');
        nm.className = 'ct-openname'; nm.textContent = stepNames(c)(g);
        note.className = 'note'; note.textContent = '학생 화면도 함께 넘어감.';
        b.append(nm, note);
        var ask = pres.ask = { gate: g, at: Date.now(), box: LabKit.confirm('다음 단계를 열까?', { body: b, ok: '▶ 열기' }) };
        ask.box.el.id = 'pOpenPop';
        ask.box.el.parentNode.addEventListener('click', function (e) { if (!askReady()) { e.preventDefault(); e.stopPropagation(); } }, true);
        ask.box.then(function (yes) { if (pres.ask !== ask) return; pres.ask = null; if (yes) openNext(); });
    }
    function openNext() {
        var c = watched(), si = c && CC.stageInfo(c.exp, c.stage, c.flow), nx = si && !si.all ? si.gate[si.n] : '';
        if (!nx || state.stageBusy) return;
        pres.undo = { space: c.space, n: si.n, gate: lesson.on ? lesson.gate : '' };
        closeAsk(); $('btnStageNext').click();
        // 새로 연 단계는 설명 화면부터 (2026-11-27). 그 단계에 설명 장이 없으면 하던 설명을 닫고 그 단계 학생 화면으로
        if (nx && !lessonStart(nx, 0) && lesson.on) { lessonOff(); setTimeout(function () { frameToGate(nx); }, 600); }
    }
    // ---------- 📖 수업 설명 화면 (2026-11-21 선생님 "교사가 프로젝트에 띄우게 될 화면에 내용이 있어야", 내용은 js/lesson-content/<exp>.js, 부품은 js/lesson-slides.js) ----------
    // 단계를 열면 그 단계 설명부터 → 한 장씩(물음 ❓ 다음 키에 풀이) → 마지막 장 다음은 다음 단계 첫 장 또는 '열까요?' 팝업 (학생 화면은 나란히 옆 칸, 2026-11-27)
    var LSx = window.LessonSlides;
    var lesson = { def: null, on: false, gate: '', list: [], i: 0, rev: false };
    function lessonLoad(c) {
        lesson.def = null; lessonOff();
        if (!LSx) return;
        var space = c.space;
        if (VISIT.step) return visitStep(c);
        // 지금 장·마침 여부는 수업 문서를 새로 읽어서 (예전에 받아 둔 목록의 lesson 은 오래됐을 수 있음, 5b 하 5·6)
        var fresh = function (def) {
            if (!def || !CC.classInfo) return def;
            return CC.classInfo('lab:' + space, c.classCode).then(function (r) {
                if (r && r.ok) { if (r.lesson !== undefined) c.lesson = r.lesson; c.done = !!r.done;
                    if (Array.isArray(r.lessonOpen)) { c.lessonOpen = r.lessonOpen; if (pres.space === space) pres.open = r.lessonOpen.slice(); } }
                return def;
            }, function () { return def; });
        };
        LSx.load(c.exp).then(fresh).then(function (def) {
            if (pres.space !== space || !def) return;
            lesson.def = def;
            // 새로고침·다른 창으로 열면 (2026-11-23 가상 수업 4차 버그): 수업 문서에 이미 있는 지금 장(lesson)에서 이어 보임 — 장을 넘기기 전에는 다시 쓰지 않음
            //  (예전에는 그 단계 첫 장으로 되돌아가 그것을 써서, 답하던 폰이 👀 로 바뀌었음)
            var L = c.lesson;
            if (L && L.on && L.stage) {
                var list = LSx.slidesFor(def, L.stage, c.flow), at = -1;
                if (L.key) list.forEach(function (sl, j) { if (at < 0 && sl.key === L.key) at = j; });
                if (at < 0 && L.i < list.length) at = L.i;
                if (at >= 0) { lsync.hold = true; if (lessonStart(L.stage, at, L.reveal)) { var vr = L.reveal && visitNow(); if (vr) visitOpen(vr); return; } lsync.hold = false; }
            }
            // 발표 보기를 닫았던 수업(마지막 단계·장이 남아 있음): 다시 열면 그 장에서 이어서 (5b 하 5, 정리 첫 장으로 되돌아가지 않게)
            //  (그 뒤 단계를 새로 열었으면 새 단계 설명부터)
            var si = CC.stageInfo(c.exp, c.stage, c.flow);
            if (L && !L.on && L.stage && si && L.stage === si.cur) {
                var list0 = LSx.slidesFor(def, L.stage, c.flow), at0 = -1;
                if (L.key) list0.forEach(function (sl, j) { if (at0 < 0 && sl.key === L.key) at0 = j; });
                if (at0 < 0 && L.i < list0.length) at0 = L.i;
                // 풀이를 이미 연 장이면 풀이가 열린 채로 (학생 답은 그때 잠겼으므로 — 닫힌 채 뜨면 답도 못 받고 ▶ 만 한 번 더 누름, 2026-12-28 연수 가상 수업)
                var s0 = list0[at0];
                if (at0 >= 0 && lessonStart(L.stage, at0, !!(s0.key && (c.lessonOpen || []).indexOf(s0.key) >= 0))) return;
            }
            // 처음 여는 수업: 가장 뒤에 연 단계의 설명부터 (설명이 끝나면 학생 화면도 그 단계로)
            if (!lessonStart(si ? si.cur : frameGate(c), 0)) renderPresentBar();
        });
    }
    // 발표 화면이 지금 보이는 단계 (iframe 의 단계 단추 키 = 교사가 여는 단계 키, 가설연역도 같음). 행사형은 가장 뒤 열린 단계
    function frameGate(c) {
        var d = frameDoc(), b = d && d.querySelector('nav.steps button[data-step][aria-selected="true"]');
        if (b) return b.dataset.step;
        var si = CC.stageInfo(c.exp, c.stage, c.flow);
        return si ? si.cur : '';
    }
    function lessonStart(gate, i, rev) {
        var c = watched();
        if (!lesson.def || !c || !LSx) return false;
        var list = LSx.slidesFor(lesson.def, gate, c.flow);
        if (!list.length) return false;
        lesson.on = true; lesson.gate = gate; lesson.list = list;
        lesson.i = Math.max(0, Math.min(list.length - 1, i < 0 ? list.length + i : i));
        lesson.rev = !!(rev && list[lesson.i].reveal);
        lessonRender();
        return true;
    }
    // 학생 화면에 알림(수업 문서 lesson·lessonOpen): 장을 넘길 때마다 한 번 (빠르게 여러 장을 넘기면 마지막 것만)
    var lsync = { t: 0, last: '' };
    function lessonSync(now) {
        var c = watched();
        if (pres.space && (!c || c.space !== pres.space)) c = byId(pres.space);   // 장 기록은 발표 보기를 띄운 그 수업에만 적음 (보는 수업이 그 사이 바뀌었어도)
        if (!c || !c.space) return;
        framePush();
        var s = lesson.on ? lesson.list[lesson.i] : null;
        // 'phone' 장은 풀이를 열기 전까지 학생 띠가 '✍️ 내 화면에서 해요' (풀이를 열면 '👀 앞 화면을 봐요')
        // 설명을 닫을 때도 마지막 단계·장 번호는 남김 → 발표 보기를 다시 열면 그 자리에서 (5b 하 5, 정리 첫 장으로 되돌아가지 않게)
        var last = lesson.list && lesson.list[lesson.i];
        var L = { on: !!lesson.on, stage: lesson.gate || '', i: lesson.i || 0, key: s && s.key ? s.key : (!lesson.on && last && last.key ? last.key : ''), reveal: !!(lesson.on && (lesson.rev || visit.box)),
            mode: s && s.mode === 'phone' && (s.stay || !(lesson.rev && s.reveal)) ? 'phone' : 'look' };
        // 📱 선생님이 만든 응답 물음 (③): 물음 글·고를 답을 함께 (정답은 빼고) → 학생 화면(js/class-share.js)이 답 칸을 띄움
        var q = LSx.respQ ? LSx.respQ(s) : null; if (q) L.q = q;
        var open = s && s.key && lesson.rev ? revealKeys(s) : [];
        var sig = JSON.stringify([c.space, L, open]);
        // 이어 보기로 연 장은 문서에 이미 있는 그대로 → 쓰지 않음 (다음에 장을 넘길 때부터 씀)
        if (lsync.hold) { lsync.hold = false; lsync.last = sig; c.lesson = L; return; }
        if (sig === lsync.last) return;
        c.lesson = L;   // 이 창이 쓴 지금 장 (진행 화면에 갔다 다시 열어도 이어서)
        // ✅ 마친 수업 (5b 하 6): 발표 보기를 다시 열어 넘겨 봐도 수업 문서는 쓰지 않음 → 팀 폰은 결과 카드 그대로
        if (c.done) { lsync.last = sig; return; }
        clearTimeout(lsync.t);
        var go = function () { lsync.last = sig; CC.classLesson(c.space, L, open).then(function (r) {
            if (!r || !r.ok) { lsync.last = ''; return; }
            if (Array.isArray(r.lessonOpen) && watched() === c) { pres.open = r.lessonOpen.slice(); framePush(); }
        }); };
        // 빨리 여러 장 넘길 때 쓰기를 한 번으로 모으는 짧은 기다림 (400 → 150ms, 2026-12-22 선생님 '교사 화면과 폰 화면이 동기화되는 데 시간이 걸려')
        if (now || open.length) go(); else lsync.t = setTimeout(go, 150);
    }
    /* 옆의 학생 화면이 지금 띄운 장을 따라가게 (2026-11-23 나란히 보기): 같은 사이트 iframe 에 바로 알림 (저장소를 거치지 않아 바로 바뀜)
       · js/class-share.js (발표용) 가 학생과 같게 '👀 앞 화면을 봐요' 띠·답 가리기, 행사형(로켓)은 폰이 보는 화면(대기·답 칸·측정)
       · 단계형은 그 단계 탭으로 (작은 탭은 첫 탭) */
    // 풀이를 열 때 함께 여는 key: 그 장 key + opens (두 장을 합친 장의 다른 퀴즈, 예: 계획 장 → 'control', 2026-11-27 분량 조절)
    function revealKeys(s) { return [s.key].concat(Array.isArray(s.opens) ? s.opens.filter(function (k) { return /^[a-z0-9][a-z0-9-]{0,39}$/.test(String(k)); }) : []); }
    function framePush() {
        if (!pres.space) return;
        var s = lesson.on ? lesson.list[lesson.i] : null;
        // 설명을 닫을 때도 마지막 단계·장 번호는 남김 → 발표 보기를 다시 열면 그 자리에서 (5b 하 5, 정리 첫 장으로 되돌아가지 않게)
        var last = lesson.list && lesson.list[lesson.i];
        var L = { on: !!lesson.on, stage: lesson.gate || '', i: lesson.i || 0, key: s && s.key ? s.key : (!lesson.on && last && last.key ? last.key : ''), reveal: !!(lesson.on && (lesson.rev || visit.box)),
            mode: s && s.mode === 'phone' && (s.stay || !(lesson.rev && s.reveal)) ? 'phone' : 'look' };
        // 📱 응답 물음도 함께 → 옆 학생 화면에 학생과 같은 답 칸 (2026-12-23 선생님 '여전히 안맞아')
        var q = LSx && LSx.respQ ? LSx.respQ(s) : null; if (q) L.q = q;
        var open = (pres.open || []).slice();
        if (s && s.key && lesson.rev) revealKeys(s).forEach(function (k) { if (open.indexOf(k) < 0) open.push(k); });
        try {
            var w = $('presentFrame').contentWindow;
            if (w && w.document && w.document.body) w.dispatchEvent(new w.CustomEvent('lab-present-lesson', { detail: JSON.parse(JSON.stringify({ lesson: L, lessonOpen: open })) }));
        } catch (e) { /* 다른 주소면 건너뜀 */ }
        if (lesson.on) frameToGate(lesson.gate);
    }
    // 단계형 학생 화면을 그 단계로 (같은 단계면 그대로 — 학생 화면에서 선생님이 넘긴 작은 탭을 지우지 않게)
    function frameToGate(gate) {
        var d = frameDoc(); if (!d || !gate) return;
        var bs = stepBtns(d), b = bs.filter(function (x) { return x.dataset.step === gate; })[0];
        if (!b || b.classList.contains('cs-locked') || b.getAttribute('aria-selected') === 'true') return;
        b.click();
        var sb = subBtns(d); if (sb.length) sb[0].click();
        try { d.defaultView.scrollTo(0, 0); } catch (e) { /* 무시 */ }
    }
    function lessonRender() {
        var c = watched(), box = $('pSlides');
        $('presentPane').classList.add('ls-on');
        box.innerHTML = LSx.render(lesson.list[lesson.i], lesson.rev, { i: lesson.i, n: lesson.list.length, stageName: c ? CC.stepName(c.exp, lesson.gate, c.flow) : '' });
        // 📱 응답 장(mode 'phone' + key): 팀 답이 실시간으로 모이는 칸 (정답 ✅ 는 풀이를 연 뒤)
        if (answerSlide()) {
            var tx = box.querySelector('.ls-text');
            if (tx) tx.insertAdjacentHTML('beforeend', '<div class="ls-answers" aria-live="polite">' + answersHtml() + '</div>');
            answersFetch();
        }
        if (respSlide()) respFetch();
        // (2026-12-11 선생님 '이 qr 빼기': 첫 장 오른쪽 위 QR 이 그림을 가려서 뺌 — 학생 연결은 아래 막대 '📱 QR' 단추로)
        // 🎬 함께 만든 수업의 교사 화면 열기 (▶ 와 같음)
        var vn = visitNow(), vx = box.querySelector('.ls-text');
        if (vn && vn.step && visit.opened !== vn.id) { visit.opened = vn.id; CC.classStage(vn.space, visitStage(vn)).catch(function () { visit.opened = ''; }); }
        if (!vn) visit.seen = '';
        else if (vx) {
            var vb = document.createElement('button'); vb.type = 'button'; vb.className = 'ct-visit-open' + (vn.step ? ' ct-visit-peek' : '');
            vb.textContent = vn.step ? '🔍 학생 화면 크게 보기 · ' + CC.stepName(vn.exp, vn.step) : '🎬 ' + visitName(vn).replace(/ \(.*$/, '') + ' 교사 화면 열기';
            vb.addEventListener('click', function () { visitOpen(vn); });
            vx.appendChild(vb);
        }
        // 이 장이 여는 수업이 이 수업에 없음(실험 등록이 바뀌기 전에 만든 수업 — 2026-12-24 전의 교사 연수에는 가족 필름통 로켓이 묶여 있음)
        //   → ▶ 가 아무 말 없이 다음 장으로 넘어가지 않게 그 자리에 알림
        var vmiss = !vn && vx ? visitMissing() : '';
        if (vmiss) vx.insertAdjacentHTML('beforeend', '<p class="ct-visit-miss" role="status">⚠ 이 수업을 만들 때는 ‘' + esc(vmiss) + '’ 수업이 함께 만들어지지 않음. <b>수업을 새로 만들면</b> 이 장에서 바로 열림.</p>');
        LSx.fit(box);
        renderPresentBar();
        lessonSync();
    }
    /* ---------- 🎬 함께 만든 수업의 교사 화면을 이 전자칠판 안에서 (2026-12-24 선생님 '교사용 전자칠판 화면은 안가져온거같아', 교사 연수) ----------
       설명 장 key 'tr-go-<실험>[-<단계>][-<숫자>]' (ClassCloud.visitKey — js/training.js 가 참가자 화면에 그 실험을 여는 것과 같은 key) → ▶ 한 번 더(또는 장의 단추)로
       그 수업(수업 문서 setup.visits)의 🎬 발표 보기를 화면 가득 띄움 → 참가자의 그 실험 화면이 여기서 넘기는 장을 따라옴. '✕ 연수 전자칠판'으로 돌아와 이어서.
       · 안쪽은 같은 교사 화면 페이지(?visit=<실험>). 단계가 적힌 장(보고서 AI 미션)은 설명 장을 띄우지 않고 그 단계의 학생 화면만 — 참가자 화면을 비우지 않게. 이때 그 수업의 단계는 장에 도착하면 모두 열어 줌(예전에는 강사가 따로 '모두 열기'를 눌러야 했음)
       · 단계가 적힌 장에서는 ▶ 가 바로 다음 장(2026-12-28 교사 연수 가상 수업: ▶ 가 학생 화면을 크게 열고 그 안의 ▶ 는 화면만 내려, 강사가 안내에 없는 '✕ → ▶' 를 찾아야 했음).
         참가자는 그 장에 도착할 때 이미 그 단계에 있으므로 크게 보기는 시범을 보일 때만 — 장의 '🔍 학생 화면 크게 보기' 단추로. 그동안 전자칠판에는 할 일을 적은 장이 그대로 남음
       · 닫을 때는 안쪽 발표 보기를 먼저 닫음 → 참가자 실험 화면의 '앞 화면을 봐요' 도 내려감 */
    var VISIT = (function () { var q = new URLSearchParams(location.search), ok = function (v) { return /^[a-z0-9]{1,20}$/.test(v || '') ? v : ''; }; return { exp: ok(q.get('visit')), step: ok(q.get('step')) }; })();
    var VISIT_BACK = '✕ 연수 전자칠판';   // 띄운 수업을 닫는 단추의 글 (안쪽 화면의 마지막 장 알림도 이 이름을 씀)
    var visit = { box: null, frame: null, seen: '', opened: '' };
    function visitNow() {
        var c = watched(), s = lesson.on && lesson.list[lesson.i], m = CC.visitKey(s && s.key);
        var v = m && c && c.setup && c.setup.visits && c.setup.visits[m.exp];
        return v && v.s && !VISIT.exp ? { exp: m.exp, step: m.step, space: String(v.s), id: s.key, title: String(s.title || '').replace(/<[^>]*>/g, '') } : null;
    }
    function visitName(v) { var e = CC.expInfo(v.exp); return e ? e.icon + ' ' + e.name : v.exp; }
    // 이 장(key 'tr-go-<실험>')이 여는 수업이 실험 등록(visits)에는 있는데 이 수업 문서에는 없으면 그 수업 이름, 아니면 ''
    function visitMissing() {
        var c = watched(), s = lesson.on && lesson.list[lesson.i], m = CC.visitKey(s && s.key);
        if (!m || !c || VISIT.exp || ((CC.EXPS[c.exp] || {}).visits || []).indexOf(m.exp) < 0) return '';
        if (c.setup && c.setup.visits && c.setup.visits[m.exp]) return '';
        return visitName({ exp: m.exp });
    }
    // 할 일 단계가 적힌 장에서 그 수업을 어디까지 열지: 그 단계 다음까지 — 결론까지 모두 열면 변인 카드의 '골라야 다음'이 풀림(js/report-ai.js '처음 쓰는 기기') → 결론을 쓰는 장에서만 모두
    function visitStage(v) { var g = CC.gateSteps(v.exp) || [], i = g.indexOf(v.step); return i < 0 || i + 2 >= g.length ? CC.STAGE_ALL : i + 2; }
    function visitOpen(v) {
        if (visit.box) return;
        visit.seen = v.id;
        var box = visit.box = document.createElement('div'), bar = document.createElement('div'), b = document.createElement('b'), x = document.createElement('button'), f = document.createElement('iframe');
        box.id = 'ctVisit'; box.className = 'ct-visit'; bar.className = 'ct-visit-bar';
        b.textContent = visitName(v) + ' · ' + v.title;
        x.type = 'button'; x.id = 'btnVisitClose'; x.className = 'secondary'; x.textContent = VISIT_BACK;
        x.addEventListener('click', visitClose);
        f.title = visitName(v) + (v.step ? ' 학생 화면' : ' 교사 화면'); f.allow = 'fullscreen';
        bar.append(b, x); box.append(bar, f); document.body.appendChild(box);
        document.documentElement.classList.add('ct-visiting');
        renderPresentBar();
        var u = new URL(location.href); u.search = ''; u.searchParams.set('visit', v.exp); if (v.step) u.searchParams.set('step', v.step);
        u.hash = 'class=' + v.space + '&view=present';
        visit.frame = f;
        f.addEventListener('load', visitFocus);
        f.src = u.href;
        lessonSync(true);   // 참가자 화면에도 알림(lesson.reveal) → 전자칠판과 같은 때에 그 수업이 열림 (js/training.js goSync)
    }
    function visitFocus() { try { visit.frame.contentWindow.focus(); } catch (e) { /* 닫힘 */ } }
    function visitClose() {
        var box = visit.box, f = visit.frame; if (!box) return;
        visit.box = visit.frame = null;
        box.hidden = true; box.id = '';
        document.documentElement.classList.remove('ct-visiting');
        try { var L = f.contentWindow.location; L.replace(L.href.split('#')[0] + '#');   // 주소를 통째로 (짧은 '#' 은 바깥 화면 주소로 풀림)
        } catch (e) { /* 아직 안 열림 */ }
        setTimeout(function () { box.remove(); }, 2000);   // 안쪽 발표 보기가 '설명 닫음'을 알린 뒤에 치움
        window.focus();
        renderPresentBar();
        if (lesson.on) lessonSync();   // 참가자 화면도 함께 연수 화면으로 (이어서 다음 장으로 가면 한 번에 묶어 보냄)
    }
    // (안쪽 화면) 단계가 적힌 장: 설명 장 없이 그 단계의 학생 화면만. 앞서 켜 둔 설명이 남아 있으면 끔
    function visitStep(c) {
        if (c.lesson && c.lesson.on) { c.lesson = Object.assign({}, c.lesson, { on: false }); CC.classLesson(c.space, c.lesson, []); }
        var t0 = Date.now(), t = setInterval(function () {
            frameToGate(VISIT.step);
            var b = stepBtns(frameDoc()).filter(function (x) { return x.dataset.step === VISIT.step; })[0];
            if (pres.space !== c.space || (b && b.getAttribute('aria-selected') === 'true') || Date.now() - t0 > 60000) clearInterval(t);
        }, 400);
    }
    function lessonOff() {
        var was = lesson.on;
        lesson.on = false;
        $('presentPane').classList.remove('ls-on');
        $('pSlides').innerHTML = '';
        renderPresentBar();
        if (was) lessonSync(true);
    }
    // ---------- 📱 응답 장의 팀 답 모으기 (js/class-teacher-answers.js, 읽기는 교사만 읽는 classExport — 응답 장을 띄운 동안만 몇 초마다) ----------
    var CTA = window.ClassTeacherAnswers;
    var ans = { space: '', data: {}, busy: false, t: 0, at: 0 };
    function answerSlide() {
        var c = watched(), sl = lesson.on && lesson.list[lesson.i];
        return c && sl && !sl.resp && sl.mode === 'phone' && sl.key && !/^(do|ch)-|^card$/.test(sl.key) && CTA && CTA.supports(c.exp) && state.sub === 'present' ? sl : null;   // 측정 장(do-t1·do-t2)·도전 장(ch-t1·ch-t2)은 모을 답이 없음
    }
    // ---------- 📱 선생님이 만든 응답 물음의 답 모으기 (③, 어느 실험이나): 그 장을 띄운 동안만 몇 초마다 answerList (Firestore 는 실시간 듣기라 바뀐 답만 읽음) ----------
    var resp = { key: '', list: null, t: 0, busy: false };
    function respSlide() {
        var c = watched(), sl = lesson.on && lesson.list[lesson.i];
        return c && sl && sl.resp && LSx.respQ && LSx.respQ(sl) && state.sub === 'present' ? sl : null;
    }
    function respPaint() {
        var sl = respSlide(), box = $('pSlides'), el = box.querySelector('.ls-resp'); if (!sl || !el) return;
        var h = LSx.respHtml(sl, resp.key === sl.key ? resp.list || [] : [], lesson.rev);
        if (el.outerHTML !== h) { var open = !!(el.querySelector('details.ls-who') || {}).open; el.outerHTML = h; var w = box.querySelector('details.ls-who'); if (w && open) w.open = true; LSx.fit(box); }
    }
    async function respFetch() {
        clearTimeout(resp.t);
        var c = watched(), sl = respSlide(); if (!sl) return;
        if (resp.key !== sl.key) { resp.key = sl.key; resp.list = null; }
        respPaint();
        if (resp.busy) return;
        resp.busy = true;
        var r = null; try { r = await CC.answerList(c.space, sl.key); } catch (e) { r = null; }
        resp.busy = false;
        if (r && r.ok && respSlide() === sl) { resp.list = r.answers; respPaint(); }
        if (respSlide()) resp.t = setTimeout(respFetch, 2500);
    }
    function answersHtml() {
        var c = watched(), sl = answerSlide(); if (!sl) return '';
        var teams = (state.last && state.last.teams) || [];
        return CTA.render(CTA.tally(c.exp, sl.key, teams, ans.space === c.space ? ans.data : {}, window.FilmRocketMath), lesson.rev);
    }
    function answersPaint() {
        var box = $('pSlides').querySelector('.ls-answers'); if (!box) return;
        var h = answersHtml();
        if (box.innerHTML !== h) { box.innerHTML = h; LSx.fit($('pSlides')); }
    }
    async function answersFetch() {
        clearTimeout(ans.t);
        var c = watched(); if (!answerSlide() || ans.busy) return;
        if (Date.now() - ans.at < 1500) { ans.t = setTimeout(answersFetch, 1500); return; }
        ans.busy = true; ans.at = Date.now();
        var r = null; try { r = await CC.classExport(c.space, null, true); } catch (e) { r = null; }
        ans.busy = false;
        if (r && r.ok && watched() === c) { ans.space = c.space; ans.data = CTA.payloads(r.items, c.groups); }
        answersPaint();
        if (answerSlide()) ans.t = setTimeout(answersFetch, 4000);
    }
    // 진행 화면 '🔧 선생님용': 설명 없이 진행할 때 학생 화면의 가린 답을 한꺼번에 열기
    $('btnLessonOpenAll').addEventListener('click', async function () {
        var c = watched(); if (!c || !LSx) return;
        var def = await LSx.load(c.exp), keys = [];
        if (def) Object.keys(def.stages).forEach(function (k) { def.stages[k].forEach(function (sl) { if (sl.key) revealKeys(sl).forEach(function (x) { if (keys.indexOf(x) < 0) keys.push(x); }); }); });
        var r = await CC.classLesson(c.space, { on: false }, keys);
        $('lessonMsg').textContent = r && r.ok ? '✅ 풀이 ' + keys.length + '개를 엶' : '⚠ ' + ((r && r.error) || '열지 못함');
    });
    // 한 장 넘기기: 처리했으면 true, 처음·끝을 넘어가면 false
    function lessonMove(dir) {
        var s = lesson.list[lesson.i];
        if (dir > 0) {
            if (s.reveal && !lesson.rev) { lesson.rev = true; lessonRender(); return true; }
            if (lesson.i + 1 < lesson.list.length) { lesson.i++; lesson.rev = false; lessonRender(); return true; }
            return false;
        }
        if (s.reveal && lesson.rev) { lesson.rev = false; lessonRender(); return true; }
        if (lesson.i > 0) { lesson.i--; lesson.rev = !!lesson.list[lesson.i].reveal; lessonRender(); return true; }
        return false;
    }
    function stepBtns(d) { return d ? Array.prototype.slice.call(d.querySelectorAll('nav.steps button[data-step]')) : []; }
    function subBtns(d) {
        var sub = d && Array.prototype.filter.call(d.querySelectorAll('nav.subtabs'), shown)[0];
        return sub ? Array.prototype.filter.call(sub.querySelectorAll('button[data-tab]'), shown) : [];
    }
    // 설명을 닫고 학생 화면으로: 앞으로 가면 그 단계 첫 작은 탭 맨 위, 뒤로 가면 앞 단계의 마지막 작은 탭
    function lessonToFrame(dir) {
        var gate = lesson.gate, d = frameDoc();
        lessonOff();
        var bs = stepBtns(d), k = bs.findIndex(function (b) { return b.dataset.step === gate; });
        if (k < 0) return;
        var b = dir < 0 ? bs[k - 1] : bs[k];
        if (!b || b.classList.contains('cs-locked')) return;
        if (b.getAttribute('aria-selected') !== 'true' || dir < 0) b.click();
        var sb = subBtns(d);
        if (sb.length) sb[dir < 0 ? sb.length - 1 : 0].click();
        try { d.defaultView.scrollTo(0, 0); } catch (e) { /* 무시 */ }
    }
    /* 설명 장의 처음·끝을 넘어갈 때 (2026-11-27 선생님 결정 "교사가 수업하는 화면에 학생의 화면이 단독으로 표시되는 기능은 필요 없어"):
       설명 장이 있는 실험은 학생 화면을 단독으로 띄우지 않음 — 학생 화면은 '⇔ 나란히' 옆 칸에만
       → 마지막 장 다음: 다음 단계가 열려 있으면 그 단계 첫 장 · 잠겨 있으면 '열까요?' · 마지막 단계면 머묾
         (다음 단계에 설명 장이 없으면 예전처럼 그 단계 학생 화면)
       ← 첫 장 앞: 앞 단계 설명의 마지막 장 (없으면 머묾) */
    var toastT = 0;
    // act 가 있으면 알림에 '↩ 되돌리기' 단추 (6초)
    function presentToast(msg, act) {
        var t = $('pToast'); if (!t) return;
        t.textContent = msg; t.hidden = false; t.classList.toggle('has-act', !!act);
        if (act) {
            var b = document.createElement('button'); b.type = 'button'; b.className = 'secondary'; b.id = 'btnPUndo'; b.textContent = '↩ 되돌리기';
            b.addEventListener('click', function () { t.hidden = true; act(); });
            t.appendChild(b);
        }
        clearTimeout(toastT); toastT = setTimeout(function () { t.hidden = true; }, act ? 6000 : 2500);
    }
    // 방금 연 단계 되돌리기: 다시 잠그고 하던 장(앞 단계 마지막 장)으로
    function presentUndo() {
        var u = pres.undo, c = watched(); pres.undo = null;
        if (!u || !c || c.space !== u.space) return;
        setStage(u.n).then(function (ok) {
            if (!ok) return;
            if (!(u.gate && lessonStart(u.gate, -1, true))) { lessonOff(); frameToGate(CC.stageInfo(c.exp, c.stage, c.flow).cur); }
            presentToast('↩ 되돌림 · 학생 폰도 앞 단계로');
        });
    }
    function lessonEdge(dir) {
        var c = watched(), si = c && CC.stageInfo(c.exp, c.stage, c.flow);
        var k = si ? si.gate.indexOf(lesson.gate) : -1;
        if (k < 0) { if (dir > 0) lessonToFrame(1); return; }   // 단계 열기가 없는 실험: 예전처럼
        if (dir < 0) {
            for (var j = k - 1; j >= 0; j--) if (lessonStart(si.gate[j], -1, true)) return;
            presentToast('첫 장임');
            return;
        }
        var nx = si.gate[k + 1];
        // 연수 전자칠판 안에 띄운 수업(VISIT)은 여기서 마치지 않음: 그 수업은 뒤 교시에 다시 열리므로 위의 '✕ 연수 전자칠판' 으로 돌아감 (2026-12-28 연수 예행연습: '수업 마치기' 안내가 헷갈림)
        if (!nx) { presentToast(VISIT.exp ? '이 수업의 마지막 장임 · 위의 ‘' + VISIT_BACK + '’ 으로 돌아가기' : '마지막 장임 · 수업을 마치려면 📋 진행 상황 → ✅ 수업 마치기'); return; }
        if (k + 1 < si.n) {   // 열려 있는 다음 단계
            if (lessonStart(nx, 0)) return;
            lessonOff(); frameToGate(nx);   // 설명 장이 없는 단계: 그 단계 학생 화면
            return;
        }
        askOpen();
    }
    window.addEventListener('resize', function () { if (lesson.on && LSx) LSx.fit($('pSlides')); });
    $('btnPMode').addEventListener('click', function () {
        var c = watched(); if (!c) return;
        if (pres.panel || lesson.on) return;   // 설명·🧩·🏆 가 떠 있을 때는 단추가 숨어 있음
        var g = frameGate(c);
        if (!lessonStart(g, g === lesson.gate ? lesson.i : 0)) presentToast('이 단계에는 설명 화면이 없음');
    });
    $('btnPLayout').addEventListener('click', function () {
        pres.layout = pres.layout === 'side' ? 'deck' : 'side';
        try { localStorage.setItem('ct-present-layout', pres.layout); } catch (e) { /* 무시 */ }
        applyLayout(); renderPresentBar();
    });
    $('btnPReveal').addEventListener('click', function () {
        var s = lesson.on && lesson.list[lesson.i];
        if (s && s.reveal && !lesson.rev) { lesson.rev = true; lessonRender(); }
    });
    // ↩ 단계 하나 되돌리기 (진행 화면의 '◀ 하나 되돌리기' 와 같음, 확인을 거침)
    $('btnPBack').addEventListener('click', function () { $('btnStagePrev').click(); });
    $('btnPQr').addEventListener('click', function () { $('btnBig').click(); });
    // 그 단계 안의 작은 탭 → 다음 단계(열려 있으면) → 잠겨 있으면 열기 확인
    function presentMove(dir) {
        // '다음 단계를 열까요?' 팝업이 떠 있으면: → 는 열기(뜬 지 0.7초 뒤부터), ← 는 그만두기
        if (pres.ask) { if (dir < 0) closeAsk(); else if (askReady()) openNext(); return; }
        if (visit.box) { visitClose(); if (dir < 0) return; }   // 안쪽 교사 화면이 떠 있는데 바깥에 온 ▶ : 닫고 연수 다음 장으로 (사람이 누른 키는 presentKey 가 안쪽으로 보냄)
        if (pres.panel) { setPanel(''); return; }   // 🏆·🧩 를 띄운 동안 → ← 는 하던 설명·학생 화면으로 돌아감
        // 설명 장: ← 는 앞 장(첫 장이면 앞 단계 마지막 장) · → 는 다음 장(마지막 장 다음은 다음 단계 첫 장·열기 확인, lessonEdge)
        var vn = dir > 0 ? visitNow() : null;
        if (vn && !vn.step && visit.seen !== vn.id) { visitOpen(vn); return; }
        if (lesson.on) { if (!lessonMove(dir)) lessonEdge(dir); return; }
        var d = frameDoc(), c = watched();
        if (!d || !c) return;
        // 글자를 크게 키우면 한 화면에 다 안 들어옴 → 먼저 남은 내용을 한 화면씩 내리고(←는 올리고), 끝에 닿은 뒤에 다음(이전) 탭
        var win = d.defaultView;
        if (win && !d.getElementById('ev-app')) {
            var before = win.scrollY;
            win.scrollTo({ top: before + dir * Math.round(win.innerHeight * 0.8), behavior: 'instant' });
            if (Math.abs(win.scrollY - before) > 2) return;
        }
        var sub = Array.prototype.filter.call(d.querySelectorAll('nav.subtabs'), shown)[0];
        if (sub) {
            var bs = Array.prototype.filter.call(sub.querySelectorAll('button[data-tab]'), shown);
            var i = bs.findIndex(function (b) { return b.getAttribute('aria-selected') === 'true'; });
            if (i >= 0 && bs[i + dir]) { bs[i + dir].click(); try { win.scrollTo({ top: 0, behavior: 'instant' }); } catch (e) { /* 무시 */ } return; }
        }
        var steps = Array.prototype.slice.call(d.querySelectorAll('nav.steps button[data-step], nav.tabs button[data-tab]'));
        var k = steps.findIndex(function (b) { return b.getAttribute('aria-selected') === 'true'; });
        var nb = k >= 0 ? steps[k + dir] : null;
        // 설명 화면: 다음 단계로 넘어가기 전에 그 단계 설명부터, 단계 첫 화면에서 ← 는 이 단계 설명의 마지막 장
        var curKey = k >= 0 ? steps[k].dataset.step : '';
        if (dir > 0 && nb && !nb.classList.contains('cs-locked') && nb.dataset.step && lessonStart(nb.dataset.step, 0)) return;
        if (dir < 0 && curKey && lessonStart(curKey, -1, true)) return;
        if (nb && !nb.classList.contains('cs-locked')) {
            nb.click();
            if (dir < 0) {   // 앞 단계로 가면 그 단계의 마지막 작은 탭부터
                var s2 = Array.prototype.filter.call(d.querySelectorAll('nav.subtabs'), shown)[0];
                var b2 = s2 ? Array.prototype.filter.call(s2.querySelectorAll('button[data-tab]'), shown) : [];
                if (b2.length) b2[b2.length - 1].click();
            }
            try { d.defaultView.scrollTo(0, 0); } catch (e) { /* 무시 */ }
            return;
        }
        // 행사형(로켓, 단계 단추 없음): 학생 화면에서 ← 는 지금 단계 설명의 마지막 장으로
        if (dir < 0 && !steps.length && lessonStart(frameGate(c), -1, true)) return;
        if (dir > 0 && (nb || !steps.length)) askOpen();   // 잠긴 다음 단계 (또는 단계 단추가 없는 행사형)
    }
    function presentKey(e) {
        if (state.sub !== 'present' || e.altKey || e.ctrlKey || e.metaKey) return;
        // 안쪽 교사 화면이 떠 있을 때 초점이 바깥에 남아 있으면 그 키를 안쪽으로
        if (visit.box && e.isTrusted) {
            if (/^(ArrowRight|ArrowLeft|PageDown|PageUp| )$/.test(e.key) && !(e.target && e.target.id === 'btnVisitClose')) {
                e.preventDefault(); visitFocus();
                try { var vw = visit.frame.contentWindow; vw.document.body.dispatchEvent(new vw.KeyboardEvent('keydown', { key: e.key, bubbles: true, cancelable: true })); } catch (x) { /* 여는 중 */ }
            }
            return;
        }
        if (!pres.ask && document.documentElement.classList.contains('kit-open')) return;   // 물음 팝업이 떠 있는 동안 키는 그 팝업의 것
        if (!$('runPop').hidden) { if (e.key === 'Escape') { e.preventDefault(); runPop(false); } return; }   // 팝업을 띄운 동안은 장을 넘기지 않음
        var t = e.target, tag = t && t.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
        var dir = { ArrowRight: 1, PageDown: 1, ' ': 1, ArrowLeft: -1, PageUp: -1 }[e.key];
        if (pres.ask) {   // 열기 팝업: 길게 누른 키는 무시(누르고 있다가 저절로 열리지 않게), '그만두기' 단추에 초점이 있으면 그 단추대로
            if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closeAsk(); return; }
            if (e.repeat && (dir || e.key === 'Enter')) { e.preventDefault(); e.stopImmediatePropagation(); return; }
            if (e.key === 'Enter' && !(tag === 'BUTTON' && !t.classList.contains('primary'))) { e.preventDefault(); e.stopImmediatePropagation(); openNext(); return; }
        } else if (e.key === 'Enter' && tag !== 'BUTTON' && edgeGate(watched(), watched() && CC.stageInfo(watched().exp, watched().stage, watched().flow))) { e.preventDefault(); askOpen(); return; }   // 발표용 리모컨·키보드
        if (!dir) return;
        if (tag === 'BUTTON' && e.key === ' ' && !(t.closest && t.closest('nav'))) return;   // 단추 누르기는 그대로
        e.preventDefault(); e.stopImmediatePropagation();
        presentMove(dir);
    }
    document.addEventListener('keydown', presentKey, true);
    // 옆 학생 화면(iframe) 안에 초점이 있어도 같은 키로 넘김. 같은 문서에 두 번 붙여도 한 번만 붙음
    function frameKeys() { var d = frameDoc(); if (d) d.addEventListener('keydown', presentKey, true); return d; }
    $('presentFrame').addEventListener('load', function () {
        if (!frameKeys()) return;
        setTimeout(framePush, 0);   // 새로 연 학생 화면도 지금 장에 맞춤
    });
    // 학생 화면은 다 열리기(load) 전에도 제목으로 초점을 가져감 → 그 순간에 키를 붙임
    //  (load 만 기다리면 느린 와이파이에서 그 사이에 누른 → 키가 사라져 장이 안 넘어갔음, 2026-12-16 PR 304 자동 시험에서 찾음)
    window.addEventListener('blur', function () { if (document.activeElement === $('presentFrame')) frameKeys(); });
    // 전자칠판 손가락 넘기기 (2026-12-08 선생님 '대부분 실험은 전자칠판으로 교사 설명'): 설명 장을 왼쪽으로 밀면 → , 오른쪽으로 밀면 ←
    //  (단추·선생님용 접기·답 모음 막대 위에서는 넘기지 않음, 마우스는 그대로 — 키·띠 단추로)
    (function () {
        var sw = null, deck = $('pSlides');
        deck.addEventListener('pointerdown', function (e) {
            if (e.pointerType === 'mouse' || (e.target.closest && e.target.closest('button, a, details, summary, input, textarea, select'))) { sw = null; return; }
            sw = { x: e.clientX, y: e.clientY, id: e.pointerId };
        });
        deck.addEventListener('pointerup', function (e) {
            var s = sw; sw = null;
            if (!s || s.id !== e.pointerId || state.sub !== 'present' || !$('runPop').hidden) return;
            var dx = e.clientX - s.x, dy = e.clientY - s.y;
            if (Math.abs(dx) < 80 || Math.abs(dy) > Math.abs(dx) / 2) return;
            presentMove(dx < 0 ? 1 : -1);
        });
        deck.addEventListener('pointercancel', function () { sw = null; });
        deck.style.touchAction = 'pan-y';
    })();
    $('btnPNext').addEventListener('click', function () { presentMove(1); });
    $('btnPPrev').addEventListener('click', function () { presentMove(-1); });
    $('btnPExit').addEventListener('click', function () { if (watched()) runPop(true); });
    $('btnRunPopClose').addEventListener('click', function () { runPop(false); });
    $('btnRunPopList').addEventListener('click', function () { runPop(false); $('doneMsg').textContent = ''; go('', 'list'); });
    $('btnRunPopDone').addEventListener('click', toggleDone);
    $('btnRunPopSet').addEventListener('click', function () { runPop(false); setView('settings'); });
    $('runPop').addEventListener('click', function (e) { if (e.target === this) runPop(false); });   // 바깥(어두운 곳)을 눌러도 닫힘
    $('btnPFull').addEventListener('click', function () {
        if (document.fullscreenElement) { if (document.exitFullscreen) document.exitFullscreen(); return; }
        var r = document.documentElement.requestFullscreen ? document.documentElement.requestFullscreen() : null;
        if (r && r.catch) r.catch(function () { $('pHint').textContent = '⚠️ 이 브라우저는 전체 화면을 막음. F11 키로도 됨.'; });
    });
    document.addEventListener('fullscreenchange', function () { $('btnPFull').textContent = document.fullscreenElement ? '⛶ 전체 화면 끄기 (Esc)' : '⛶ 전체 화면'; });

    // ---------- 📥 자료 내려받기 ----------
    function download(name, text, type) {
        var blob = new Blob([text], { type: type }), a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = name;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
    }
    async function exportRows() {
        var c = watched(), msg = $('dlMsg');
        if (!c) return null;
        msg.className = 'note'; msg.textContent = '⏳ 자료를 모으는 중…';
        var r = await CC.classExport(c.space);
        if (!r.ok) { msg.className = 'note err'; msg.textContent = '⚠️ ' + r.error; return null; }
        var g = $('dlGroup').value;
        r.items = r.items.filter(function (d) { return !g || d.group === g; });
        return { c: c, r: r, g: g };
    }
    function fileBase(x) {
        var e = CC.expInfo(x.c.exp), d = new Date(), pad = function (n) { return String(n).padStart(2, '0'); };
        return '수업' + x.c.classCode + '_' + (e ? e.name.replace(/[\\/:*?"<>|()·]/g, '').replace(/\s+/g, '') : x.c.exp.replace(/[^A-Za-z0-9_-]/g, '')) + (x.g ? '_' + x.g + '조' : '') + '_' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate());
    }
    $('btnCsv').addEventListener('click', async function () {
        var x = await exportRows(); if (!x) return;
        var names = {}; (x.r.teams || []).forEach(function (t) { names[t.jo] = t.name; });
        var out = LS.toCsv(x.c.exp, x.r.items, x.c.groups.map(function (g) { return names[g.jo] ? Object.assign({}, g, { team: names[g.jo] }) : g; }));
        download(fileBase(x) + '.csv', out.csv, 'text/csv;charset=utf-8');
        $('dlMsg').textContent = '✅ ' + out.rows + '줄을 내려받음' + (out.rows ? '.' : ' (아직 보낸 자료가 없음).');
    });
    $('btnJson').addEventListener('click', async function () {
        var x = await exportRows(); if (!x) return;
        var o = { classCode: x.c.classCode, exp: x.c.exp, ban: x.c.ban, groups: x.c.groups, teams: x.r.teams || undefined, setup: x.c.setup || undefined, exportedAt: new Date().toISOString(), items: x.r.items };
        download(fileBase(x) + '.json', JSON.stringify(o, null, 1), 'application/json');
        $('dlMsg').textContent = '✅ ' + x.r.items.length + '개 회차를 JSON 으로 내려받음 (자료 원본 포함).';
    });
    // 큰 QR 화면·QR 화면 가득에 '들어온 학생 N / 전체' (팀 수업은 '들어온 팀 N / 자리') — 받은 classStatus 를 그대로 씀(따로 읽지 않음)
    function renderJoined(st) {
        var h = '';
        if (st && st.mode === 'team') {
            // 팀 이름을 정해 자리를 차지한 팀 (선생님이 자리를 푼 팀은 빼고) / 최대 팀 수
            var n = (st.teams || []).filter(function (t) { return !t.free; }).length, max = (st.groups || []).length;
            h = '👨‍👩‍👧 들어온 팀 <b>' + n + '</b>' + (max ? '<span class="ct-joined-of"> / ' + max + '팀</span>' : '');
        } else if (st) {
            var s = CC.summarize(st);
            h = '🧑‍🎓 들어온 학생 <b>' + s.joined + '</b><span class="ct-joined-of"> / ' + s.total + '명</span>';
        }
        ['outJoined', 'bigQrJoined'].forEach(function (id) { var e = $(id); if (!e) return; e.innerHTML = h; e.hidden = !h; });
    }
    function render(st) {
        renderJoined(st);
        renderPresentBar();
        if (st.mode === 'team') { renderBoard(st); renderPop(); return; }
        var s = CC.summarize(st);
        $('watchSum').innerHTML =
            '<div>들어온 학생<b>' + s.joined + ' / ' + s.total + '</b></div>' +
            '<div>활동 중<b>' + s.active + '</b></div>' +
            '<div>쉬는 중 (5분+)<b>' + s.idle + '</b></div>' +
            (hasData(st.exp) ? '<div>측정값 보낸 조<b>' + s.submittedGroups + ' / ' + s.groups.length + '</b></div>' : '') +
            (hasReport(st.exp) && repCount(st) != null ? '<div>보고서 제출<b>' + repCount(st) + ' / ' + s.total + '</b></div>' : '');
        $('groups').innerHTML = s.groups.map(function (g) {
            var sub = g.sub, subTxt = sub && sub.rows ? '📤 ' + esc(CC.submissionText(st.exp, sub)) : hasData(st.exp) ? '아직 측정값 안 보냄' : '';
            return '<section class="ct-group"><h3><span>' + esc(g.jo) + '조</span><span class="note">' + esc(g.code) + '</span></h3>' +
                '<p class="ct-sub' + (sub && sub.rows ? ' done' : '') + '">' + subTxt + '</p>' +
                g.members.map(function (m) {
                    var x = m.st, stt = m.state;
                    // 그 자리의 📱 폰 측정 화면은 따로 보냄 → '5 데이터 · 📱 폰으로 측정 중' (js/lab-store.js mergeSeats)
                    var right = stt.joined ? esc(CC.stepName(st.exp, x.step, st.flow)) + (x.phone ? ' · ' + esc(CC.stepName(st.exp, x.phone.step, st.flow)) : '') + (hasData(st.exp) ? ' · 점 ' + (x.points == null ? '–' : x.points) : '') + (x.note ? ' · ' + esc(x.note) : '') + (x.submitted ? ' · ✅' : '') + '<br><span class="note">' + (stt.idle ? '💤 ' : '') + esc(CC.agoText(stt.ago)) + '</span>' : '아직 안 들어옴';
                    return '<button class="ct-mem ' + stt.cls + '" data-jo="' + esc(g.jo) + '" data-num="' + m.num + '"><b>' + m.num + '번</b><span class="ct-mem-r">' + right + '</span></button>';
                }).join('') + '</section>';
        }).join('');
        if (state.detail) showDetail(state.detail.jo, state.detail.num);
        renderPop();
    }
    function showDetail(jo, num) {
        var st = state.last; if (!st) return;
        state.detail = { jo: jo, num: num };
        var s = CC.summarize(st), g = s.groups.filter(function (x) { return Number(x.jo) === Number(jo); })[0];
        var m = g && g.members.filter(function (x) { return x.num === Number(num); })[0];
        if (!m) return;
        $('detail').hidden = false;
        $('detailTitle').textContent = jo + '조 ' + num + '번';
        var x = m.st;
        $('detailBody').innerHTML = !x ? '<p class="note">아직 이 자리로 들어온 학생이 없음. 학생이 QR 로 들어와 ' + esc(jo) + '조 ' + esc(num) + '번을 고르면 나타남.</p>' :
            '<table class="ct-detail-table"><tbody>' +
            '<tr><th>상태</th><td>' + (m.state.idle ? '💤 쉬는 중 (5분 넘게 신호 없음)' : '🟢 활동 중') + '</td></tr>' +
            '<tr><th>보고 있는 단계</th><td>' + esc(CC.stepName(st.exp, x.step, st.flow)) + '</td></tr>' +
            (x.phone ? '<tr><th>📱 이 자리의 폰</th><td>' + esc(CC.stepName(st.exp, x.phone.step, st.flow)) + ' · 점 ' + (x.phone.points == null ? '–' : esc(x.phone.points)) + (x.phone.submitted ? ' · ✅ 보냄' : '') +
                ' · ' + esc(new Date(x.phone.lastSeen).toLocaleTimeString('ko-KR')) + '</td></tr>' : '') +
            '<tr><th>마지막 활동</th><td>' + esc(new Date(x.lastSeen).toLocaleTimeString('ko-KR')) + ' (' + esc(CC.agoText(m.state.ago)) + ')</td></tr>' +
            '<tr><th>이 학생이 잰 점</th><td>' + (x.points == null ? '–' : esc(x.points) + '개') + '</td></tr>' +
            '<tr><th>선생님께 보냄</th><td>' + (x.submitted ? '✅ 보냄' : '아직') + '</td></tr>' +
            '<tr><th>조 전체 제출</th><td>' + (g.sub && g.sub.rows ? esc(CC.submissionText(st.exp, g.sub)) + ', 기기 ' + g.sub.devices + '대' + (g.sub.lastSent ? ', 마지막 ' + esc(new Date(g.sub.lastSent).toLocaleTimeString('ko-KR')) : '') : '아직') + '</td></tr>' +
            '</tbody></table>';
    }
    $('groups').addEventListener('click', function (e) {
        var b = e.target.closest('button.ct-mem'); if (!b) return;
        showDetail(+b.dataset.jo, +b.dataset.num);
        $('detail').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
    $('btnCloseDetail').addEventListener('click', function () { state.detail = null; $('detail').hidden = true; });
    document.addEventListener('visibilitychange', function () { if (!document.hidden && state.view === 'main' && isLive()) refresh(); });
    renderPreview(); renderList();
    // 🧪 개발자 모드 (?demo=1, js/lab-store.js): 예시 수업만, 이 탭 메모리에만 — 표시만 붙임
    if (LS.demo && LS.demo.on) {
        $('demoBadge').hidden = false; $('demoLink').hidden = true;
        document.documentElement.classList.add('ct-demo-on');
        document.title = '🧪 ' + document.title;
    }
    // 📺 전자칠판(js/class-board.js)이 쓰는 문: 연결됨 → 그 수업 하나로 발표 보기, 끊김 → 처음 화면. 선생님 폰은 지금 수업 목록을 빌려 줌
    window.ClassTeacherHost = {
        classes: function () { return state.user && state.user.google ? state.classes.slice() : []; },
        current: function () { return watched(); },
        signedIn: function () { return !!(state.user && state.user.google); },
        login: function () { $('btnLogin').click(); },
        boardOn: function (u, cls) {
            state.user = { uid: u.uid, board: true, until: u.until, google: false };
            state.classes = [cls]; state.loaded = true;
            renderLogin(); renderList();
            var h = parseHash();
            if (h.space === cls.space) route(); else go(cls.space, firstSub(cls));
        },
        noUser: function () { if (isBoard()) return; state.user = null; renderLogin(); loadClasses(); },
        boardOff: function () {
            if (!isBoard()) return;
            stopWatch(); closePresent();
            state.user = null; state.classes = []; state.watching = null; state.shown = null; state.sub = 'list'; state.loaded = false;
            if (location.hash) history.replaceState(null, '', location.pathname + location.search);
            renderLogin(); renderList();
        }
    };
    function userChanged(u) {
        if (u && !u.google && u.anonymous && window.ClassBoard && !(LS.demo && LS.demo.on)) { window.ClassBoard.resume(u); return; }   // 전자칠판으로 연결했던 화면이면 그대로 다시
        if (isBoard()) return;
        state.user = u && u.google ? u : null; renderLogin(); loadClasses();
    }
    // 2026-12-11 '전자칠판 새로고침 뒤 로그인 화면'의 까닭: 사용자 알림(setTimeout 0)이 아래 class-board.js 를 불러오기 전에 오면
    //   ClassBoard 가 아직 없어 익명 사용자를 '로그인 안 함'으로 처리했음 → 페이지 스크립트를 다 읽은 뒤에 처리
    LS.onUser(function (u) {
        if (u && !u.google && u.anonymous && !window.ClassBoard && document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', function () { userChanged(u); }, { once: true });
            return;
        }
        userChanged(u);
    });
})();
