/* 📺 전자칠판 연결 — projects/class-teacher.html (2026-12-11 선생님 "교사용 입장시 로그인 안하고도 인증번호로 입장할 수 있게 해줘",
   "전자칠판에서 로그인하기 번거로워", 고른 방식 '전자칠판에 번호·QR, 폰으로 승인')
   ① 전자칠판(로그인 없음): '📺 전자칠판 — 로그인 없이 열기' → 6자리 연결 번호와 QR (10분, 지나면 새 번호)
   ② 선생님 폰(구글 로그인): QR 을 찍거나(class-teacher.html#board=번호) 수업 화면의 '📺 전자칠판 연결'에서 번호를 넣고 수업을 누름
   ③ 전자칠판: 몇 초 안에 그 수업의 발표 보기로. 8시간 뒤 또는 폰·전자칠판에서 '끊기'를 누르면 처음 화면으로
   전자칠판은 발표 보기·진행 상황·단계 열기·수업 마치기만 (만들기·지우기·내려받기·보고서·AI 는 없음, firestore.rules 도 같게).
   저장소 요청: js/class-cloud.js boardStart·boardMine·boardLink·boardList·boardEnd → js/lab-store.js */
(function () {
    'use strict';
    var CC = window.ClassCloud;
    var $ = function (id) { return document.getElementById(id); };
    var POLL_MS = 2500, WATCH_MS = 60000, PEND_KEY = 'class-board:pending';
    // 연수 전자칠판 안에 띄운 '함께 만든 수업'의 교사 화면(?visit=<실험>, js/class-teacher.js visitOpen)이면 연결된 수업 대신 그 수업
    var VISIT = (/[?&]visit=([a-z0-9]{1,20})(?:&|$)/.exec(location.search) || [])[1] || '';
    var host = function () { return window.ClassTeacherHost || null; };
    var st = { code: '', until: 0, poll: 0, tick: 0, watch: 0, user: null, sheet: null };

    function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
    function timeText(iso) { var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' }); }
    function expName(c) { var e = CC.expInfo(c.exp); return (e ? e.icon + ' ' + e.name : c.exp); }
    function pairUrl(code) { return new URL('class-teacher.html#board=' + code, location.href).href; }
    function qrInto(box, text) {
        box.textContent = '';
        if (typeof window.qrcode !== 'function') { setTimeout(function () { if (st.code && box.isConnected) qrInto(box, text); }, 300); box.appendChild(el('p', 'note', '⏳ QR 을 만드는 중…')); return; }
        var qr = window.qrcode(0, 'M'); qr.addData(text); qr.make();
        box.innerHTML = qr.createSvgTag({ cellSize: 8, margin: 4, scalable: true });   // 도구가 만든 SVG (글자 넣지 않음)
    }

    // ================= ① 전자칠판: 연결 번호 =================
    function showPair(on) {
        $('boardPair').hidden = !on;
        $('loginCard').hidden = !!on;
        if (!on) { stopPair(); if (host() && !(host().signedIn())) $('loginCard').hidden = false; }
    }
    function stopPair() { clearTimeout(st.poll); clearInterval(st.tick); st.poll = 0; st.tick = 0; }
    async function startPair() {
        stopPair();
        showPair(true);
        $('bpCode').textContent = '······'; $('bpMsg').className = 'note'; $('bpMsg').textContent = '⏳ 연결 번호를 받는 중…'; $('bpLeft').textContent = '';
        $('bpQr').textContent = '';
        var r = await CC.boardStart();
        if (!r || !r.ok) { $('bpMsg').className = 'note err'; $('bpMsg').textContent = '⚠️ ' + ((r && r.error) || '연결 번호를 받지 못했어요.') + ' 아래 ‘새 번호’를 눌러 주세요.'; return; }
        st.code = r.code; st.until = new Date(r.until).getTime();
        $('bpCode').textContent = r.code.slice(0, 3) + ' ' + r.code.slice(3);
        $('bpCode').setAttribute('aria-label', '연결 번호 ' + r.code.split('').join(' '));
        qrInto($('bpQr'), pairUrl(r.code));
        $('bpMsg').textContent = '';
        st.tick = setInterval(tick, 1000); tick();
        st.poll = setTimeout(poll, POLL_MS);
    }
    function tick() {
        var left = Math.max(0, Math.round((st.until - Date.now()) / 1000));
        $('bpLeft').textContent = '⏱ ' + Math.floor(left / 60) + '분 ' + ('0' + left % 60).slice(-2) + '초 동안 쓸 수 있어요';
        if (!left) startPair();   // 10분이 지나면 새 번호
    }
    async function poll() {
        st.poll = 0;
        if ($('boardPair').hidden) return;
        var r = null; try { r = await CC.boardMine(st.code); } catch (e) { r = null; }
        if (r && r.ok && r.board) { stopPair(); st.code = ''; return open(r); }
        if (!$('boardPair').hidden) st.poll = setTimeout(poll, document.hidden ? POLL_MS * 4 : POLL_MS);
    }
    // 연결됨 → 그 수업 하나로 (교사 화면 js/class-teacher.js)
    async function open(r) {
        var u = await window.LabStore.currentUser();
        st.user = { uid: u ? u.uid : '', until: r.board.until };
        window.LAB_BOARD_ON = true;   // js/lesson-slides.js: 연결한 선생님이 고친 설명 자료를 씀
        $('boardPair').hidden = true; $('loginCard').hidden = true;
        host().boardOn(st.user, r);
        clearInterval(st.watch); st.watch = setInterval(check, WATCH_MS);
    }
    // 연결이 끝났는지 (폰에서 끊음·8시간 지남) 1분마다
    async function check() {
        var r = null; try { r = await CC.boardMine('', null, VISIT); } catch (e) { return; }
        if (!r || !r.ok || r.network) return;
        if (!r.board) return off('🔌 전자칠판 연결이 끝났어요. 다시 열려면 ‘📺 전자칠판 — 로그인 없이 열기’를 누르세요.');
        if (r.space !== (host().current() || {}).space) { host().boardOff(); open(r); }   // 폰에서 다른 수업으로 바꿈
    }
    function off(msg) {
        clearInterval(st.watch); st.watch = 0; st.user = null; window.LAB_BOARD_ON = false;
        host().boardOff();
        $('loginMsg').className = 'note'; $('loginMsg').textContent = msg || '';
        $('loginCard').hidden = false;
    }
    async function endHere() {
        var ok = await sheetConfirm('🔌 이 전자칠판 연결을 끊을까요?', '끊으면 처음 화면으로 돌아가요. 수업과 학생 자료는 그대로예요.', '🔌 끊기');
        if (!ok) return;
        var r = await CC.boardEnd({});
        if (r && r.ok === false && !r.network) { toast('⚠️ ' + r.error); return; }
        off('🔌 연결을 끊었어요.');
    }
    // 페이지를 다시 열었을 때: 익명 로그인이 남아 있으면 연결된 수업이 있는지 봄
    async function resume(u) {
        // 저장소가 잠깐 답하지 못해도(느린 인터넷) 바로 로그인 화면으로 떨어지지 않게 세 번까지
        var seen = [];
        for (var t = 0; t < 3; t++) {
            var r = null; try { r = await CC.boardMine('', null, VISIT); } catch (e) { r = { ok: false, error: String(e && e.message || e) }; }
            seen.push(!r ? 'null' : r.ok ? (r.board ? 'board' : 'no-board') : (r.network ? 'network' : 'error:' + (r.error || '')));
            if (r && r.ok) { if (r.board) return open(r); break; }
            await new Promise(function (res) { setTimeout(res, 1500); });
        }
        // 연결을 되찾지 못한 까닭을 남김(시험 tests/class-board-ui.test.cjs 가 'BOARD-' 줄을 모아 실패 안내에 붙임)
        try { console.warn('BOARD-resume ' + u.uid + ' ' + seen.join(',')); } catch (e) { /* 무시 */ }
        host().noUser();
    }

    // ================= 머리·발표 띠의 '📺 전자칠판 연결 · ~까지 · 끊기' =================
    function renderBadge(u) {
        var b = $('boardBadge'), p = $('btnPBoardEnd');
        b.hidden = !u; p.hidden = !u || !!VISIT;
        if (u) $('boardBadgeText').textContent = '📺 전자칠판 연결 · ' + timeText(u.until) + '까지';
        $('btnBoardLink').hidden = !!u;
    }

    // ================= 아래에서 올라오는 창 (폰처럼) =================
    function closeSheet(v) {
        var s = st.sheet; if (!s) return;
        st.sheet = null;
        s.wrap.remove();
        document.removeEventListener('keydown', s.key);
        if (s.done) s.done(v);
        if (s.back && s.back.focus) try { s.back.focus(); } catch (e) { /* 무시 */ }
    }
    function sheet(title, build, done) {
        closeSheet();
        var wrap = el('div', 'cb-scrim'), box = el('div', 'cb-sheet');
        box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', title);
        var handle = el('div', 'cb-handle'); handle.setAttribute('aria-hidden', 'true');
        var head = el('div', 'cb-head'), h = el('h2', '', title), x = el('button', 'cb-x secondary', '✕');
        x.type = 'button'; x.setAttribute('aria-label', '닫기'); x.addEventListener('click', function () { closeSheet(null); });
        head.appendChild(h); head.appendChild(x);
        var body = el('div', 'cb-body');
        box.appendChild(handle); box.appendChild(head); box.appendChild(body); wrap.appendChild(box);
        wrap.addEventListener('click', function (e) { if (e.target === wrap) closeSheet(null); });
        // 손잡이를 아래로 끌면 닫힘
        var y0 = null;
        handle.addEventListener('pointerdown', function (e) { y0 = e.clientY; handle.setPointerCapture(e.pointerId); });
        handle.addEventListener('pointermove', function (e) { if (y0 != null) box.style.transform = 'translateY(' + Math.max(0, e.clientY - y0) + 'px)'; });
        handle.addEventListener('pointerup', function (e) { var dy = y0 == null ? 0 : e.clientY - y0; y0 = null; box.style.transform = ''; if (dy > Math.min(120, box.offsetHeight * 0.35)) closeSheet(null); });
        var key = function (e) { if (e.key === 'Escape') { e.stopPropagation(); closeSheet(null); } };
        document.addEventListener('keydown', key);
        st.sheet = { wrap: wrap, key: key, done: done, back: document.activeElement };
        build(body);
        $('ctWrapEnd').appendChild(wrap);
        var f = body.querySelector('[data-focus]') || x; try { f.focus(); } catch (e) { /* 무시 */ }
        return body;
    }
    function sheetConfirm(title, text, okText) {
        return new Promise(function (res) {
            sheet(title, function (body) {
                body.appendChild(el('p', '', text));
                var row = el('div', 'cb-actions'), no = el('button', 'secondary', '그만두기'), ok = el('button', 'danger', okText);
                no.type = ok.type = 'button'; no.setAttribute('data-focus', '');
                no.addEventListener('click', function () { closeSheet(false); }); ok.addEventListener('click', function () { closeSheet(true); });
                row.appendChild(no); row.appendChild(ok); body.appendChild(row);
            }, function (v) { res(v === true); });
        });
    }
    function toast(text) {
        var t = $('boardToast'); t.textContent = text; t.hidden = false;
        clearTimeout(toast.t); toast.t = setTimeout(function () { t.hidden = true; }, 4000);
    }

    // ================= ② 선생님 폰: 번호 넣고 수업 누르기 =================
    function liveClasses() {
        var H = host(), cur = H.current(), list = H.classes().filter(function (c) { return !c.done; });
        if (cur) list = [cur].concat(list.filter(function (c) { return c.space !== cur.space; }));
        return list;
    }
    function openLink(code) {
        var H = host();
        if (!H) return;
        sheet('📺 전자칠판에 수업 열기', function (body) {
            if (!H.signedIn()) {
                body.appendChild(el('p', '', '전자칠판 연결 번호 ' + (code || '') + ' 을(를) 받았어요. 먼저 이 폰에서 구글 로그인하면 수업을 골라 전자칠판에 열 수 있어요.'));
                var lg = el('button', 'good cb-wide', '🔐 구글 계정으로 로그인'); lg.type = 'button'; lg.setAttribute('data-focus', '');
                lg.addEventListener('click', function () { closeSheet(null); H.login(); });
                body.appendChild(lg);
                return;
            }
            var lab = el('label', 'cb-codelbl', '① 전자칠판에 보이는 연결 번호');
            var inp = el('input', 'cb-code'); inp.id = 'cbCode'; inp.inputMode = 'numeric'; inp.autocomplete = 'off'; inp.maxLength = 7; inp.placeholder = '000 000';
            inp.setAttribute('aria-label', '연결 번호 6자리'); inp.value = code ? code.slice(0, 3) + ' ' + code.slice(3) : '';
            if (!code) inp.setAttribute('data-focus', '');
            lab.appendChild(inp); body.appendChild(lab);
            body.appendChild(el('p', 'cb-step', '② 전자칠판에 열 수업을 누르세요'));
            var list = el('div', 'cb-list'), msg = el('p', 'note'); msg.setAttribute('role', 'status'); msg.setAttribute('aria-live', 'polite');
            var classes = liveClasses();
            if (!classes.length) list.appendChild(el('p', 'note', '진행 중인 수업이 없어요. 먼저 수업을 만들어 주세요.'));
            classes.forEach(function (c, i) {
                var b = el('button', 'cb-cls'); b.type = 'button'; b.dataset.space = c.space;
                b.appendChild(el('b', '', expName(c)));
                b.appendChild(el('span', 'note', c.ban + '반 · 수업 코드 ' + c.classCode + (i === 0 && host().current() ? ' · 지금 연 수업' : '')));
                if (code && i === 0) b.setAttribute('data-focus', '');
                b.addEventListener('click', async function () {
                    var n = inp.value.replace(/\D/g, '');
                    if (n.length !== 6) { msg.className = 'note err'; msg.textContent = '⚠️ 전자칠판에 보이는 6자리 번호를 넣어 주세요.'; inp.focus(); return; }
                    list.querySelectorAll('button').forEach(function (x) { x.disabled = true; });
                    msg.className = 'note'; msg.textContent = '⏳ 전자칠판에 여는 중…';
                    var r = await CC.boardLink(c.space, { code: n });
                    list.querySelectorAll('button').forEach(function (x) { x.disabled = false; });
                    if (!r || !r.ok) { msg.className = 'note err'; msg.textContent = '⚠️ ' + ((r && r.error) || '연결하지 못했어요.'); return; }
                    closeSheet(true);
                    toast('✅ 전자칠판에 ' + c.ban + '반 수업을 열었어요. 몇 초 안에 전자칠판 화면이 바뀌어요 (' + timeText(r.until) + '까지).');
                });
                list.appendChild(b);
            });
            body.appendChild(list); body.appendChild(msg);
            inp.addEventListener('input', function () { var n = inp.value.replace(/\D/g, '').slice(0, 6); inp.value = n.length > 3 ? n.slice(0, 3) + ' ' + n.slice(3) : n; msg.textContent = ''; });
            // 이미 연결한 전자칠판 (끊기 · 지금 수업으로 바꾸기)
            var mine = el('div', 'cb-mine'); body.appendChild(mine);
            CC.boardList().then(function (r) {
                if (!r || !r.ok || !r.boards.length || !mine.isConnected) return;
                mine.appendChild(el('h3', '', '🔌 연결된 전자칠판'));
                r.boards.forEach(function (bd, k) {
                    var c = H.classes().filter(function (x) { return x.space === bd.space; })[0], cur = H.current();
                    var row = el('div', 'cb-board');
                    row.appendChild(el('span', '', '📺 ' + (k + 1) + ' · ' + (c ? c.ban + '반 ' + expName(c) : '지운 수업') + ' · ' + timeText(bd.until) + '까지'));
                    var acts = el('span', 'cb-board-act');
                    if (cur && cur.space !== bd.space) {
                        var mv = el('button', 'secondary', '↪ 지금 수업으로'); mv.type = 'button';
                        mv.addEventListener('click', async function () { var x = await CC.boardLink(cur.space, { board: bd.board }); if (x && x.ok) { closeSheet(true); toast('✅ 그 전자칠판을 지금 수업으로 바꿨어요. 1분 안에 바뀌어요.'); } else { msg.className = 'note err'; msg.textContent = '⚠️ ' + ((x && x.error) || '바꾸지 못했어요.'); } });
                        acts.appendChild(mv);
                    }
                    var end = el('button', 'danger', '🔌 끊기'); end.type = 'button';
                    end.addEventListener('click', async function () { var x = await CC.boardEnd({ board: bd.board }); if (x && x.ok) { row.remove(); toast('🔌 전자칠판 연결을 끊었어요. 1분 안에 전자칠판이 처음 화면으로 돌아가요.'); } else { msg.className = 'note err'; msg.textContent = '⚠️ ' + ((x && x.error) || '끊지 못했어요.'); } });
                    acts.appendChild(end); row.appendChild(acts); mine.appendChild(row);
                });
            });
        }, function () { try { sessionStorage.removeItem(PEND_KEY); } catch (e) { /* 무시 */ } });
    }
    // QR 로 연 주소 (#board=번호): 번호를 잠시 기억했다가 내 수업을 받은 뒤(로그인 뒤) 창을 띄움
    function takeHash() {
        var m = /board=([0-9]{6})/.exec(location.hash || '');
        if (!m) return;
        try { sessionStorage.setItem(PEND_KEY, m[1]); } catch (e) { /* 무시 */ }
        history.replaceState(null, '', location.pathname + location.search);
    }
    function pending() { try { return sessionStorage.getItem(PEND_KEY) || ''; } catch (e) { return ''; } }
    window.addEventListener('lab-classes', function () {
        var code = pending(); if (!code || st.sheet || !host()) return;
        if (host().signedIn()) openLink(code);
    });
    window.addEventListener('hashchange', function () { if (/board=/.test(location.hash)) { takeHash(); if (pending() && host()) openLink(pending()); } });

    // ================= 단추 =================
    $('btnBoardStart').addEventListener('click', startPair);
    $('btnBoardAgain').addEventListener('click', startPair);
    $('btnBoardBack').addEventListener('click', function () { showPair(false); });
    $('btnBoardEnd').addEventListener('click', endHere);
    $('btnPBoardEnd').addEventListener('click', endHere);
    $('btnBoardLink').addEventListener('click', function () { openLink(''); });
    takeHash();
    // 로그인 안 한 화면에 QR 로 들어왔으면 바로 로그인 안내 (로그인 상태는 js/class-teacher.js 가 알려 줌)
    setTimeout(function () { var code = pending(); if (code && host() && !host().signedIn() && !st.sheet && !st.user) openLink(code); }, 1500);

    window.ClassBoard = { resume: resume, renderBadge: renderBadge, openLink: openLink, startPair: startPair, isOn: function () { return !!st.user; } };
})();
