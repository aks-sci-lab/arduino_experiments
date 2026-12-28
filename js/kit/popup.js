// 공통 부품: 팝업 · 알림 (리빌딩 1단계, 2026-12-11) — 모양은 css/kit.css, 쓰는 법은 docs/kit.md
//
// 브라우저 기본 알림 창(alert·confirm·prompt) 대신 쓴다. 모두 글은 글 그대로 보인다(HTML 로 읽지 않음).
//   LabKit.confirm('3회차를 지울까요?', { ok: '지우기', danger: true })   → Promise<true | false>
//   LabKit.pick('무엇을 할까요?', [{ label, detail, value, danger, disabled }], { value: 지금 값 })   → Promise<value | null>
//   LabKit.ask('팀 이름', { value, placeholder, maxLength, check: 글 => '고칠 점' | '' })   → Promise<글 | null>
//   LabKit.info('센서를 찾지 못했어요', { text: '전원을 켜고 다시 눌러 주세요' })   → Promise (닫으면 끝)
//   LabKit.popup({ title, text, body: 요소, items, actions: [{ label, value, kind: 'primary' | 'danger' }], dismiss })   → Promise<value | null>
//     full: true 면 화면 가득(카메라처럼 화면을 다 써야 하는 일): 제목 줄 오른쪽의 '✕ 닫기' · Esc · 뒤로 가기로 닫힌다
//       head: 요소 를 주면 제목 줄에서 '✕ 닫기' 바로 앞에 놓인다 (⚙️ 설정 같은 단추 하나)
//   LabKit.notice('3회차를 지웠어요', { undo: 되살리는 함수 })   → { close() }   (아래에 잠깐 보이는 알림, 되돌리기 단추)
// 팝업은 바깥을 누르거나 Esc, 손잡이를 아래로 끌어 내리면 닫힌다(null). dismiss: false 면 단추로만 닫힌다.
// 팝업이 떠 있을 때 뒤로 가기(안드로이드 뒤로 단추 · 옆으로 쓸기)를 하면 페이지를 떠나지 않고 맨 위 팝업만 닫힌다 (끄려면 LabKit.backCloses = false).
// 알림은 누르면 바로 닫히고, 되돌리기가 있는 알림은 한 번에 하나만 보인다(새로 뜨면 앞의 것은 닫힘).
// 돌려받은 Promise 에는 close(값) 이 붙어 있어 코드에서 닫을 수 있다.
(function (root, factory) {
    var kit = factory(root);
    if (typeof module === 'object' && module.exports) module.exports = kit;
    if (root) root.LabKit = Object.assign(root.LabKit || {}, kit);
})(typeof window !== 'undefined' ? window : null, function (win) {
    'use strict';
    var doc = win ? win.document : null;
    var CLOSE_MS = 160, NOTICE_MAX = 3, NOTICE_MS = 3000, NOTICE_UNDO_MS = 6000;
    var stack = [], notices = [], noticeBox = null, seq = 0;
    var guard = { on: false, skip: 0, bound: false };   // 뒤로 가기 막이 (아래 '뒤로 가기')

    // ---- 계산만 하는 것 (브라우저 없이도 시험) ----
    // 고르기 항목: 글만 줘도 되고 { label, detail, value, danger, disabled } 로 줘도 됨. value 가 없으면 label
    function normItems(items) {
        return (items || []).filter(function (x) { return x != null && x !== ''; }).map(function (x) {
            if (typeof x !== 'object') return { label: String(x), detail: '', value: x, danger: false, disabled: false };
            return { label: String(x.label == null ? '' : x.label), detail: x.detail ? String(x.detail) : '', value: x.value === undefined ? x.label : x.value, danger: !!x.danger, disabled: !!x.disabled };
        });
    }
    // 알림이 보이는 시간(ms). 0 = 닫을 때까지. 되돌리기가 있으면 읽고 누를 틈을 더 줌
    function noticeMs(o) {
        o = o || {};
        if (typeof o.ms === 'number' && isFinite(o.ms) && o.ms >= 0) return o.ms;
        return typeof o.undo === 'function' ? NOTICE_UNDO_MS : NOTICE_MS;
    }
    // 끌어 내린 만큼(px)·걸린 시간(ms)·팝업 높이로 닫을지 정함: 높이의 35 %(많아도 120px) 넘게, 또는 빠르게 휙
    function dragCloses(dy, ms, height) {
        if (!(dy > 0)) return false;
        if (dy > Math.min(120, Math.max(40, height * 0.35))) return true;
        return dy > 24 && dy / Math.max(1, ms) > 0.6;
    }

    // ---- 화면 ----
    function reduced() { try { return win.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
    function el(tag, cls, text) { var e = doc.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = String(text); return e; }
    function button(cls, text) { var b = el('button', cls, text); b.type = 'button'; return b; }
    function focusables(box) {
        return Array.prototype.filter.call(box.querySelectorAll('button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])'),
            function (e) { return !e.disabled && e.getClientRects().length > 0; });
    }
    function remove(node) { if (node && node.parentNode) node.parentNode.removeChild(node); }

    // ---- 뒤로 가기: 팝업이 떠 있으면 페이지를 떠나지 않고 맨 위 팝업만 닫음 ----
    // 첫 팝업이 뜰 때 방문 기록에 같은 주소로 한 칸을 더해 두고(막이), 뒤로 가기(popstate)가 오면 팝업을 닫는다.
    // 단추 · Esc · 바깥 누르기로 모두 닫히면 더해 둔 칸을 history.back() 으로 되물린다(그때 오는 popstate 는 세어 두었다 넘김).
    // 팝업이 떠 있는 동안 페이지가 주소(#…)를 바꾸면 칸이 어긋나므로, 그런 화면은 먼저 LabKit.closeAll() 을 부른다. 닫은 바로 뒤에 바꿀 때는 await LabKit.settled().
    function backOn() {
        if (!win || !win.history || typeof win.history.pushState !== 'function') return false;
        return !(win.LabKit && win.LabKit.backCloses === false);
    }
    function arm() {
        if (guard.on || guard.skip || !backOn()) return;   // skip > 0: 되물리는 중 — 그 popstate 가 온 뒤에 다시 봄
        if (!guard.bound) { guard.bound = true; win.addEventListener('popstate', onPop); }
        try { win.history.pushState({ kitPopup: true }, ''); guard.on = true; } catch (e) { /* 막힌 곳(일부 미리보기 창)에서는 그냥 둠 */ }
    }
    function disarm() {
        if (!guard.on) return;
        guard.on = false; guard.skip++;
        try { win.history.back(); } catch (e) { guard.skip--; }
    }
    function onPop() {
        if (guard.skip > 0) { guard.skip--; if (stack.length) arm(); return; }   // 우리가 되물린 것
        if (!guard.on) return;                                                    // 팝업과 상관없는 이동
        guard.on = false;
        var top = stack[stack.length - 1];
        if (top && top.back() && stack.length) arm();   // 맨 위만 닫고, 아래에 팝업이 더 있으면 다시 막음. 단추로만 닫는 팝업은 그대로 둠(한 번 더 누르면 떠남)
    }
    // 새로 고친 뒤 막이 칸이 남아 있으면 되물림 (뒤로 가기를 두 번 눌러야 떠나는 일이 없게)
    function tidyBack() {
        try {
            if (!backOn() || !win.history.state || win.history.state.kitPopup !== true) return;
            if (!guard.bound) { guard.bound = true; win.addEventListener('popstate', onPop); }
            guard.skip++; win.history.back();
        } catch (e) { /* 무시 */ }
    }

    // 팝업을 닫은 뒤 더해 둔 방문 기록 칸이 다 되물렸을 때 끝나는 약속. 팝업에서 고른 뒤 주소(#…)를 바꾸거나 다른 페이지로 옮길 때 먼저 기다림
    // (안 기다리면 바꾼 주소가 되물리는 칸과 함께 사라짐)
    function settled() {
        return new Promise(function (resolve) {
            var t0 = Date.now();
            (function look() { if (!guard.skip || Date.now() - t0 > 500) resolve(); else setTimeout(look, 10); })();
        });
    }

    // 놓을 곳: 보통은 body. 브라우저의 <dialog> 를 showModal() 로 띄운 화면(보고서 채점)에서는 그 안 — body 에 두면 dialog 뒤에 가려 누를 수 없음
    function host() {
        var d = doc.querySelectorAll('dialog[open]'), last = d.length ? d[d.length - 1] : null;
        try { if (last && last.matches(':modal')) return last; } catch (e) { /* :modal 을 모르는 브라우저 */ }
        return doc.body;
    }

    // 팝업 하나를 띄움. build(api, box) 가 안을 채우고, 처음 초점을 줄 요소를 돌려줄 수 있음
    function open(o, build) {
        if (!doc || !doc.body) throw new Error('LabKit: 화면이 준비된 뒤에 부르기');
        o = o || {};
        var canDismiss = o.dismiss !== false, opener = doc.activeElement, done = false, resolve;
        var result = new Promise(function (r) { resolve = r; });
        var layer = el('div', 'kit-layer'), scrim = button('kit-scrim'), box = el('div', 'kit-popup'), handle = el('div', 'kit-handle');
        scrim.tabIndex = -1; scrim.setAttribute('aria-label', '팝업 닫기');
        box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.tabIndex = -1;
        handle.setAttribute('aria-hidden', 'true');
        box.appendChild(handle);
        var top = null;
        if (o.full) {   // 화면 가득: 카메라처럼 화면을 다 써야 하는 일. 바깥이 없어 제목 줄에 닫기 단추를 둠 (손잡이 없음)
            layer.classList.add('kit-full');
            top = el('div', 'kit-top'); box.appendChild(top);
        }
        if (o.title) { var h = el('h2', 'kit-title', o.title); h.id = 'kit-title-' + (++seq); (top || box).appendChild(h); box.setAttribute('aria-labelledby', h.id); }
        else box.setAttribute('aria-label', o.label || '팝업');
        var shut = null;
        if (top && o.head) top.appendChild(o.head);
        if (top && canDismiss) { shut = button('kit-x', '✕ 닫기'); top.appendChild(shut); }
        if (o.text) box.appendChild(el('p', 'kit-text', o.text));

        var api = { el: box, layer: layer, close: close, result: result,
            back: function () { if (!canDismiss || done) return false; close(null, false, true); return true; } };   // 뒤로 가기로 닫기
        function close(value, instant, byBack) {
            if (done) return;
            done = true;
            var i = stack.indexOf(api); if (i >= 0) stack.splice(i, 1);
            doc.removeEventListener('keydown', onKey, true);
            if (!stack.length) { doc.documentElement.classList.remove('kit-open'); if (!byBack) disarm(); }
            if (instant || reduced()) remove(layer);
            else { layer.classList.add('closing'); setTimeout(function () { remove(layer); }, CLOSE_MS); }
            try { if (opener && opener.focus && doc.contains(opener)) opener.focus(); } catch (e) { /* 무시 */ }
            resolve(value === undefined ? null : value);
        }
        function onKey(ev) {
            if (stack[stack.length - 1] !== api) return;   // 맨 위 팝업만 받음
            if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); if (canDismiss) close(null); return; }
            if (ev.key !== 'Tab') return;
            var f = focusables(box);                        // 초점이 팝업 밖으로 나가지 않게
            if (!f.length) { ev.preventDefault(); box.focus(); return; }
            var first = f[0], last = f[f.length - 1], cur = doc.activeElement;
            if (!box.contains(cur)) { ev.preventDefault(); first.focus(); }
            else if (ev.shiftKey && (cur === first || cur === box)) { ev.preventDefault(); last.focus(); }
            else if (!ev.shiftKey && cur === last) { ev.preventDefault(); first.focus(); }
        }
        scrim.addEventListener('click', function () { if (canDismiss) close(null); });
        if (shut) shut.addEventListener('click', function () { close(null); });
        if (canDismiss) {
            // 손잡이를 아래로 끌어 내리면 닫힘 (폰에서 창을 내리듯)
            var drag = null;
            handle.classList.add('can-drag');
            handle.addEventListener('pointerdown', function (ev) {
                if (ev.button) return;
                drag = { y: ev.clientY, t: Date.now(), dy: 0 };
                box.classList.remove('settling'); box.classList.add('dragging');
                try { handle.setPointerCapture(ev.pointerId); } catch (e) { /* 무시 */ }
            });
            handle.addEventListener('pointermove', function (ev) {
                if (!drag) return;
                drag.dy = Math.max(0, ev.clientY - drag.y);
                box.style.transform = 'translateY(' + drag.dy + 'px)';
            });
            var end = function () {
                if (!drag) return;
                var d = drag; drag = null;
                box.classList.remove('dragging');
                if (dragCloses(d.dy, Date.now() - d.t, box.offsetHeight)) close(null, true);
                else { box.classList.add('settling'); box.style.transform = ''; }
            };
            handle.addEventListener('pointerup', end);
            handle.addEventListener('pointercancel', end);
        }

        var first = build ? build(api, box) : null;
        layer.appendChild(scrim); layer.appendChild(box);
        host().appendChild(layer);
        doc.documentElement.classList.add('kit-open');
        stack.push(api);
        arm();
        doc.addEventListener('keydown', onKey, true);
        try { (first || box).focus({ preventScroll: true }); if (first && first.select && o.select !== false) first.select(); } catch (e) { box.focus(); }
        result.close = close; result.el = box;
        return result;
    }

    function list(items, current, api) {
        var ul = el('ul', 'kit-list'), on = null;
        normItems(items).forEach(function (it) {
            var li = el('li'), b = button('kit-item' + (it.danger ? ' danger' : ''));
            b.appendChild(el('span', '', it.label));
            if (it.detail) b.appendChild(el('small', '', it.detail));
            b.disabled = it.disabled;
            if (current !== undefined && it.value === current) { b.classList.add('is-on'); b.setAttribute('aria-current', 'true'); on = b; }
            b.addEventListener('click', function () { api.close(it.value); });
            li.appendChild(b); ul.appendChild(li);
        });
        return { el: ul, on: on };
    }
    function actions(acts, api) {
        var row = el('div', 'kit-actions' + (acts.length > 2 ? ' many' : '')), main = null;   // many: 단추가 셋 이상 — 폰에서는 마지막 단추를 아래 줄에 넓게(css/kit.css)
        acts.forEach(function (a) {
            var b = button('kit-btn' + (a.kind ? ' ' + a.kind : ''), a.label);
            b.addEventListener('click', function () { if (typeof a.run === 'function') a.run(api); else api.close(a.value); });
            if (a.focus || (!main && a.kind === 'primary')) main = b;
            row.appendChild(b);
        });
        return { el: row, main: main };
    }

    // 자유롭게 채우는 팝업: 글(text) · 요소(body) · 고르기(items) · 아래 단추(actions)
    function popup(o) {
        o = o || {};
        return open(o, function (api, box) {
            var first = null;
            if (o.body) { var b = el('div', 'kit-body'); b.appendChild(o.body); box.appendChild(b); }
            if (o.items && o.items.length) { var l = list(o.items, o.value, api); box.appendChild(l.el); first = l.on; }
            if (o.actions && o.actions.length) { var a = actions(o.actions, api); box.appendChild(a.el); first = first || a.main; }
            return first;
        });
    }
    function derive(p, map) { var q = p.then(map); q.close = p.close; q.el = p.el; return q; }

    // 확인: 예 = true, 아니오·닫기 = false. 지우기처럼 되돌릴 수 없는 일은 danger: true (처음 초점은 '그만두기')
    function confirmBox(title, o) {
        o = o || {};
        var acts = [{ label: o.cancel || '그만두기', value: false, focus: !!o.danger }, { label: o.ok || '확인', value: true, kind: o.danger ? 'danger' : 'primary' }];
        return derive(popup({ title: title, text: o.text, body: o.body, actions: acts, dismiss: o.dismiss }), function (v) { return v === true; });
    }
    // 알려 주기: 꼭 읽어야 하는 것만. 잠깐 보여도 되는 결과는 notice
    function infoBox(title, o) {
        o = o || {};
        return derive(popup({ title: title, text: o.text, body: o.body, actions: [{ label: o.ok || '알겠음', value: true, kind: 'primary' }], dismiss: o.dismiss }), function () { });
    }
    // 고르기: 고른 것의 value, 닫으면 null
    function pickBox(title, items, o) {
        o = o || {};
        return popup({ title: title, text: o.text, items: items, value: o.value, dismiss: o.dismiss });
    }
    // 입력: 쓴 글, 닫으면 null. check 가 글을 돌려주면 그 글을 빨갛게 보이고 닫지 않음
    function askBox(title, o) {
        o = o || {};
        return open({ title: title, text: o.text, dismiss: o.dismiss, select: o.select }, function (api, box) {
            var field = el('div', 'kit-field'), input = el('input', 'kit-input'), err = el('p', 'kit-error');
            input.type = o.type || 'text'; input.value = o.value == null ? '' : String(o.value);
            if (o.placeholder) input.placeholder = o.placeholder;
            if (o.maxLength) input.maxLength = o.maxLength;
            if (o.inputMode) input.inputMode = o.inputMode;
            input.autocomplete = 'off';
            if (box.getAttribute('aria-labelledby')) input.setAttribute('aria-labelledby', box.getAttribute('aria-labelledby'));
            else input.setAttribute('aria-label', o.label || '입력');
            err.id = 'kit-err-' + (++seq); err.setAttribute('role', 'alert'); input.setAttribute('aria-describedby', err.id);
            var submit = function () {
                var v = o.trim === false ? input.value : input.value.trim(), why = '';
                if (o.required && !v) why = '빈칸임. 쓰기';
                else if (typeof o.check === 'function') why = o.check(v) || '';
                if (why) { err.textContent = String(why); input.setAttribute('aria-invalid', 'true'); input.focus(); return; }
                api.close(v);
            };
            input.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && !ev.isComposing) { ev.preventDefault(); submit(); } });
            input.addEventListener('input', function () { if (err.textContent) { err.textContent = ''; input.removeAttribute('aria-invalid'); } });
            field.appendChild(input); field.appendChild(err); box.appendChild(field);
            box.appendChild(actions([{ label: o.cancel || '그만두기', value: null }, { label: o.ok || '확인', kind: 'primary', run: submit }], api).el);
            return input;
        });
    }

    // 알림: 아래에 잠깐 보이는 한 줄. undo 를 주면 '되돌리기' 단추가 붙음 (지우기는 묻지 말고 지운 뒤 되돌리기)
    function noticeBar(text, o) {
        if (!doc || !doc.body) throw new Error('LabKit: 화면이 준비된 뒤에 부르기');
        o = o || {};
        if (!noticeBox || !noticeBox.parentNode) {
            noticeBox = el('div', 'kit-notices'); noticeBox.setAttribute('role', 'status'); noticeBox.setAttribute('aria-live', 'polite');
            doc.body.appendChild(noticeBox);
        }
        var n = el('div', 'kit-notice' + (o.kind === 'warn' ? ' warn' : '')), timer = null, closed = false;
        var me = { el: n, close: close, undo: typeof o.undo === 'function' };
        function close() {
            if (closed) return;
            closed = true; clearTimeout(timer);
            var i = notices.indexOf(me); if (i >= 0) notices.splice(i, 1);
            if (reduced()) remove(n); else { n.classList.add('closing'); setTimeout(function () { remove(n); }, 150); }
        }
        n.appendChild(el('span', '', text));
        if (typeof o.undo === 'function') {
            var b = button('', o.undoLabel || '↶ 되돌리기');
            b.addEventListener('click', function () { if (closed) return; close(); o.undo(); });
            n.appendChild(b);
        }
        // 알림(단추 밖)을 누르면 바로 닫힘 — 밑에 가려진 단추를 누르려고 기다리지 않게
        n.addEventListener('click', function (ev) { if (!(ev.target.closest && ev.target.closest('button'))) close(); });
        // 되돌리기는 가장 새 것 하나만: 앞의 되돌리기를 남겨 두면 그 뒤에 한 일을 무시하고 옛 모습으로 돌아가 버림
        if (me.undo) notices.filter(function (x) { return x.undo; }).forEach(function (x) { x.close(); });
        while (notices.length >= NOTICE_MAX) notices[0].close();   // 한 번에 셋까지, 오래된 것부터 닫음
        notices.push(me); noticeBox.appendChild(n);
        var ms = noticeMs(o);
        if (ms > 0) timer = setTimeout(close, ms);
        return me;
    }

    // 떠 있는 팝업을 모두 닫음 (단계가 바뀌거나 수업이 끝났을 때)
    function closeAll() { stack.slice().reverse().forEach(function (a) { a.close(null, true); }); }

    if (win && doc) tidyBack();

    return { popup: popup, confirm: confirmBox, info: infoBox, pick: pickBox, ask: askBox, notice: noticeBar, closeAll: closeAll, settled: settled,
        isOpen: function () { return stack.length > 0; },
        _calc: { normItems: normItems, noticeMs: noticeMs, dragCloses: dragCloses } };
});
