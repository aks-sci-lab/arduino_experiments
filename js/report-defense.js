/* 🎓 AI 디펜스 — 학생 화면 (2026-12-14 평가 PR 4, 선생님 '학생 한 명씩')
   js/report-ai.js 가 수업에서 보고서를 최종 제출한 뒤에만 불러 붙임(제출·인쇄 탭 아래 카드 + 팝업).
   - 선생님 화면(③ 🤖 보고서 AI)이 '🎓 AI 디펜스 받기'를 켜 둔 동안 시작할 수 있음
   - 팝업 한 장: 지금 질문(크게) → 🎤 말로 답하기(음성 → 글, 지원하는 브라우저만) 또는 직접 쓰기 → 📤 답 보내기 → 다음 질문 … 5개
   - 붙여넣기·끌어 놓기는 막고 셈, 한꺼번에 30자 넘게 들어온 입력도 셈(음성으로 넣은 글은 빼고) → 선생님 채점에 보임
   - 점수·평가는 학생에게 보이지 않음 (선생님이 📝 채점에서 확정) */
(function (root) {
    'use strict';
    var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var QN = 5, A_MAX = 1500, BIG = 30, OPEN_POLL_MS = 2500;
    var PASTE_TYPES = /^insertFrom(Paste|PasteAsQuotation|Drop)$/;

    function attach(o) {
        var el = o.el, run = { d: null, desk: null, open: false, timer: 0, sending: false, starting: false, said: false, listening: false, rec: null, prev: 0, lastQ: -1 };
        var store = null; try { store = window.localStorage; } catch (e) { store = null; }
        function pkey() { var c = o.ctx(); return 'report-defense:paste:' + (c.classCode || '') + ':' + (c.group || ''); }
        function pasteN() { try { return Number(store && store.getItem(pkey())) || 0; } catch (e) { return 0; } }
        function pasteAdd() { var n = pasteN() + 1; try { if (store) store.setItem(pkey(), String(n)); } catch (e) { /* 저장 불가 */ } return n; }

        // ---------- 카드 (제출·인쇄 탭) ----------
        function deskOn() { return !!(run.desk && run.desk.fresh && run.desk.defense); }
        function cardHtml() {
            var d = run.d;
            if (!d) {
                // 닫혀 있을 때도 한 줄로 알림: 아무 표시가 없으면 고장인지 아직 안 연 것인지 알 수 없었음 (2026-12-30 연수 가상 검증)
                if (!deskOn()) return run.checked ? '<h3>🎓 AI 디펜스</h3><p class="rai-note" data-def-closed>🔒 지금은 열려 있지 않음. 선생님이 열면 이 자리에 시작 버튼이 생김.</p>' : '';
                return '<h3>🎓 AI 디펜스</h3><p class="rai-note">AI 가 <b>내 보고서</b>를 읽고 질문 ' + QN + '개를 하기(앞 답을 듣고 더 묻기도 함). <b>한 사람씩</b> 내 말로 답하기 — 말하거나 써서. ' +
                    '정답·힌트는 주지 않음. 붙여넣기는 막혀 있고 기록됨.</p><div class="rai-row"><button type="button" class="rai-btn good" data-def="start">🎓 디펜스 시작</button></div>';
            }
            var n = AD().answered(d);
            var st = d.status === 'done' ? '✅ 디펜스를 마침 (답 ' + n + '개)' : d.status === 'error' ? '⚠️ ' + esc(d.error || '문제가 생김.') : '진행 중 — 답 ' + n + ' / ' + QN;
            return '<h3>🎓 AI 디펜스</h3><p class="rai-note">' + st + '</p><div class="rai-row"><button type="button" class="rai-btn' + (d.status === 'done' ? ' secondary' : '') + '" data-def="open">' +
                (d.status === 'done' ? '📄 내 답 다시 보기' : '🎓 디펜스 이어서 하기') + '</button></div>';
        }
        function renderCard() { var h = cardHtml(); el.hidden = !h; el.innerHTML = h; }
        el.addEventListener('click', function (e) {
            var b = e.target.closest('[data-def]'); if (!b) return;
            if (b.dataset.def === 'start') start(); else openDlg();
        });

        // ---------- 팝업 ----------
        var dlg = document.createElement('dialog');
        dlg.className = 'rai-def-dlg'; dlg.setAttribute('aria-labelledby', 'raiDefTitle');
        dlg.innerHTML = '<div class="rai-def-head"><h2 id="raiDefTitle">🎓 AI 디펜스</h2><span class="rai-def-dots" id="raiDefDots"></span>' +
            '<button type="button" class="rai-def-x" data-def="close" aria-label="닫기">✕</button></div>' +
            '<p class="rai-def-rule">🙋 내 보고서를 <b>내 말로</b> 설명하기. AI 는 묻기만 하고 정답·점수를 말하지 않음. 📋 붙여넣기는 막혀 있고 기록됨.</p>' +
            '<div class="rai-def-q" id="raiDefQ" aria-live="polite"></div>' +
            '<div class="rai-def-ans" id="raiDefAns">' +
            '<label class="rai-label" for="raiDefText">✍️ 내 답 <span class="rai-note" id="raiDefCount"></span></label>' +
            '<textarea id="raiDefText" class="rai-def-text" rows="5" maxlength="' + A_MAX + '" placeholder="말하거나(🎤) 써서 답하기"></textarea>' +
            '<div class="rai-def-btns"><button type="button" class="rai-btn secondary" data-def="mic" id="raiDefMic">🎤 말로 답하기</button>' +
            '<button type="button" class="rai-btn good" data-def="send" id="raiDefSend">📤 답 보내기</button></div></div>' +
            '<p class="rai-def-msg" id="raiDefMsg" role="status" aria-live="polite"></p>' +
            '<details class="rai-def-past" id="raiDefPast" hidden><summary>앞에서 한 질문과 내 답</summary><ol id="raiDefPastList"></ol></details>';
        document.body.appendChild(dlg);
        var $d = function (id) { return dlg.querySelector('#' + id); };
        var ta = $d('raiDefText');
        dlg.addEventListener('click', function (e) {
            var b = e.target.closest('[data-def]'); if (!b) return;
            if (b.dataset.def === 'close') closeDlg(); else if (b.dataset.def === 'send') send(); else if (b.dataset.def === 'mic') mic();
        });
        dlg.addEventListener('cancel', function () { stopMic(); run.open = false; clearTimeout(run.timer); });
        function openDlg() {
            run.open = true; render();
            if (typeof dlg.showModal === 'function') { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute('open', '');
            pollOpen();
        }
        function closeDlg() { stopMic(); run.open = false; clearTimeout(run.timer); if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); renderCard(); }
        function msg(t, err) { var m = $d('raiDefMsg'); m.className = 'rai-def-msg' + (err ? ' rai-err' : ''); m.innerHTML = t || ''; }
        function render() {
            var d = run.d; renderCard(); if (!d) return;
            var t = AD().turns(d), n = t.length, ans = AD().answered(d);
            $d('raiDefDots').innerHTML = Array.apply(null, Array(QN)).map(function (_, i) { return '<i class="' + (i < ans ? 'on' : i === ans && d.status !== 'done' ? 'now' : '') + '"></i>'; }).join('') +
                ' <span class="rai-note">' + Math.min(ans + (d.status === 'done' ? 0 : 1), QN) + ' / ' + QN + '</span>';
            var asking = d.status === 'ask' && n > 0;
            $d('raiDefAns').hidden = !asking;
            if (d.status === 'done') { $d('raiDefQ').innerHTML = '<p class="rai-def-end">🎉 ' + esc(d.end || AD().END_TEXT) + '</p>'; msg(''); }
            else if (d.status === 'error') { $d('raiDefQ').innerHTML = ''; msg('⚠️ ' + esc(d.error || '문제가 생김.') + ' 선생님께 말하기.', true); }
            else if (asking) {
                $d('raiDefQ').innerHTML = '<p class="rai-def-n">🤖 질문 ' + n + '</p><p class="rai-def-qt">' + esc(t[n - 1].q) + '</p>';
                if (run.lastQ !== n) { run.lastQ = n; ta.value = ''; run.said = false; run.prev = 0; msg(''); setTimeout(function () { try { ta.focus(); } catch (e) { /* 무시 */ } }, 50); }
            } else {
                $d('raiDefQ').innerHTML = '<p class="rai-def-wait">🤖 ' + (n ? '답을 읽고 다음 질문을 생각하는 중…' : '내 보고서를 읽고 첫 질문을 만드는 중…') + '</p>';
                msg(deskOn() ? '' : '⏸ 선생님 화면이 꺼져 있는 것 같음 — 켜지면 저절로 질문이 옴.');
            }
            var past = t.filter(function (x) { return x.a; });
            $d('raiDefPast').hidden = !past.length;
            $d('raiDefPastList').innerHTML = past.map(function (x) { return '<li><b>' + esc(x.q) + '</b><br>' + (x.how === 'say' ? '🎤 ' : '✍️ ') + esc(x.a) + '</li>'; }).join('');
            if (d.status === 'done') $d('raiDefPast').open = true;
            count();
            $d('raiDefMic').hidden = !SR();
        }
        function count() { $d('raiDefCount').textContent = '(' + ta.value.length + ' / ' + A_MAX + '자)'; $d('raiDefSend').disabled = !ta.value.trim() || run.sending; }

        // ---------- 붙여넣기 막기 ----------
        function blockPaste(e) {
            if (e.type === 'beforeinput' && !PASTE_TYPES.test(e.inputType || '')) return;
            e.preventDefault();
            var n = pasteAdd();
            msg('📋 붙여넣기는 막혀 있음. 직접 말하거나 쓰기. (기록됨 ' + n + '번)', true);
        }
        ['paste', 'drop', 'beforeinput'].forEach(function (ev) { ta.addEventListener(ev, blockPaste); });
        ta.addEventListener('focus', function () { run.prev = ta.value.length; });
        ta.addEventListener('compositionend', function () { run.prev = ta.value.length; });
        ta.addEventListener('input', function (e) {
            var type = e.inputType || '', d = ta.value.length - run.prev;
            if (!e.isComposing && type.indexOf('insertComposition') !== 0 && !/^insert(ReplacementText|FromDictation)$/.test(type) && !PASTE_TYPES.test(type) && d > BIG) {
                var n = pasteAdd(); msg('📋 한꺼번에 많은 글이 들어옴. 직접 쓴 답이 아니면 감점될 수 있음. (기록됨 ' + n + '번)', true);
            }
            run.prev = ta.value.length; count();
        });

        // ---------- 🎤 말로 답하기 (Web Speech API, 한국어) ----------
        function SR() { return window.SpeechRecognition || window.webkitSpeechRecognition || null; }
        function stopMic() { if (run.rec) { try { run.rec.stop(); } catch (e) { /* 무시 */ } } run.listening = false; micBtn(); }
        function micBtn() { var b = $d('raiDefMic'); b.textContent = run.listening ? '⏹ 그만 듣기' : '🎤 말로 답하기'; b.classList.toggle('on', run.listening); }
        function mic() {
            var R = SR(); if (!R) { msg('이 브라우저는 말로 답하기를 못 함. 써서 답하기.', true); return; }
            if (run.listening) { stopMic(); return; }
            var rec = new R(), base = ta.value ? ta.value.replace(/\s*$/, ' ') : '';
            rec.lang = 'ko-KR'; rec.continuous = true; rec.interimResults = true;
            rec.onresult = function (ev) {
                var fin = '', tmp = '';
                for (var i = 0; i < ev.results.length; i++) { var r = ev.results[i]; if (r.isFinal) fin += r[0].transcript; else tmp += r[0].transcript; }
                ta.value = (base + fin + tmp).slice(0, A_MAX); run.prev = ta.value.length;   // 음성으로 넣은 글은 '한꺼번에 입력'으로 세지 않음
                if (fin.trim()) run.said = true;
                count();
            };
            rec.onerror = function (ev) { msg(ev && ev.error === 'not-allowed' ? '🎤 마이크를 쓸 수 없음. 주소창의 마이크 허용을 누르거나 써서 답하기.' : '🎤 잘 듣지 못함. 다시 누르거나 써서 답하기.', true); };
            rec.onend = function () { run.listening = false; run.rec = null; micBtn(); };
            try { rec.start(); run.rec = rec; run.listening = true; msg('🎤 듣고 있음 — 다 말하면 ⏹ 그만 듣기를 누르기. 글을 고쳐도 됨.'); }
            catch (e) { msg('🎤 듣기를 시작하지 못함. 써서 답하기.', true); }
            micBtn();
        }

        // ---------- 요청 ----------
        function AD() { return root.AssessDefense; }
        async function start() {
            var c = o.ctx(); if (c.why || run.starting) return;
            var kit = root.LabKit && root.LabKit.confirm ? root.LabKit : null, note = '한 사람씩, 내 말로 답하기. 시작하면 처음부터 다시 할 수 없음.';
            if (!(kit ? await kit.confirm('지금 AI 디펜스를 시작할까?', { text: note, ok: '시작' }) : confirm('지금 AI 디펜스를 시작할까?\n' + note)) || run.starting) return;
            run.starting = true;
            var r = await o.call(c, { action: 'defenseStart', group: c.group });
            run.starting = false;
            if (!r.ok) { if (kit) kit.info('디펜스를 시작하지 못함', { text: r.error }); else alert(r.error); return; }
            run.d = r.defense; openDlg();
        }
        async function send() {
            var c = o.ctx(), a = ta.value.trim(); if (c.why || !a || run.sending) return;
            stopMic(); run.sending = true; count(); msg('📤 보내는 중…');
            var r = await o.call(c, { action: 'defenseAnswer', group: c.group, answer: a, how: run.said ? 's' : 't', paste: pasteN() });
            run.sending = false;
            if (!r.ok) { msg('⚠️ ' + esc(r.error), true); count(); return; }
            ta.value = ''; await refresh();
        }
        async function refresh(desk) {
            var c = o.ctx(); if (c.why) { el.hidden = true; return; }
            if (desk) run.desk = desk;
            // 선생님이 디펜스를 안 켰고 시작한 적도 없으면 더 묻지 않음 (처음 한 번만 확인)
            if (desk && !desk.defense && run.checked && !run.d && !run.open) { renderCard(); return; }
            var r = await o.call(c, { action: 'defenseMine', group: c.group });
            if (r.ok) { run.d = r.defense; run.desk = r.desk; run.checked = true; }
            if (run.open) render(); else renderCard();
        }
        function pollOpen() {
            clearTimeout(run.timer);
            if (!run.open) return;
            run.timer = setTimeout(async function () { if (!document.hidden && !run.sending) await refresh(); pollOpen(); }, OPEN_POLL_MS);
        }
        return { refresh: refresh, state: run, open: openDlg };
    }
    root.ReportDefense = { attach: attach };
})(typeof self !== 'undefined' ? self : this);
