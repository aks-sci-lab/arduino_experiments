/* 💬 수업 흐름 점검 코멘트 (2026-12-24 선생님 '학생 화면 노트북 화면도 모두 코멘트 달아서 수정할 거야', '이 기능을 점검기능에 통합', 'cli로 연동')
   - '💬 코멘트 달기'를 켜고 세 화면(전자칠판 · 학생 노트북 · 학생 폰)의 한 곳을 누르면 그 자리 옆에 팝업 → 저장. 전자칠판은 켜지 않아도 눌러서 달 수 있음
   - 저장은 선생님 구글 계정에(js/lab-store.js flowNote…). 이 화면은 늘 개발자 모드라 직접 저장하지 못함 → 부모(편집 화면)의 LessonFlowHost.notes 가 대신 부름.
     부모 없이 연 점검 화면(자동 시험 · 도구)에는 단추를 보이지 않음
   - 고치는 것은 PC 의 Claude Code: tools/flow-notes.cjs 가 읽고 고친 뒤 '고침' 표시 → 여기서 초록 ✓ 와 한 줄 답으로 보임
   - 자리는 화면 크기의 1/1000 로, 그 자리의 글 · 요소도 함께 적음 → 장 순서가 바뀌어도 key(없으면 단계 + 제목)로 그 장을 찾음 */
(function (root) {
    'use strict';
    var DEV = { board: '📺 전자칠판', laptop: '💻 학생 노트북', phone: '📱 학생 폰' }, FRAME = { board: 'lfBoard', laptop: 'lfLaptop', phone: 'lfPhone' }, MAX = 1000;

    // 코멘트가 달린 장이 지금 몇 번째인지 (없으면 -1): key → 단계 + 제목 → 단계 안 자리는 믿지 않음(장이 바뀌면 다른 장에 붙음)
    function slideOf(note, slides, plain) {
        var k, x, same = [];
        for (k = 0; k < slides.length; k++) if (note.key && slides[k].slide.key === note.key && slides[k].gate === note.gate) return k;
        for (k = 0; k < slides.length; k++) { x = slides[k]; if (x.gate === note.gate && plain(x.slide.title) === note.title) same.push(k); }
        return same.indexOf(note.k) >= 0 ? note.k : same.length ? same[0] : -1;
    }
    // 화면 안의 한 점 → 틀 속 틀까지 들어가 맨 안쪽 창과 그 자리 요소
    function deep(w, x, y) {
        var el = null;
        for (var n = 0; n < 5; n++) {
            el = w.document.elementFromPoint(x, y);
            if (!el || el.tagName !== 'IFRAME') break;
            var iw = null; try { iw = el.contentWindow && el.contentWindow.document && el.contentWindow.document.body ? el.contentWindow : null; } catch (e) { iw = null; }
            if (!iw) break;
            var r = el.getBoundingClientRect(), sx = r.width / (iw.innerWidth || r.width) || 1, sy = r.height / (iw.innerHeight || r.height) || 1;
            x = (x - r.left) / sx; y = (y - r.top) / sy; w = iw;
        }
        return { w: w, el: el };
    }
    // 요소를 찾을 수 있는 짧은 이름: 가까운 id 까지 거슬러 올라감
    function selector(el) {
        var out = [];
        for (var n = 0; el && el.nodeType === 1 && el.tagName !== 'HTML' && n < 5; n++, el = el.parentElement) {
            if (el.id) { out.unshift('#' + el.id); break; }
            var c = Array.prototype.slice.call(el.classList || [], 0, 2).join('.');
            out.unshift(el.tagName.toLowerCase() + (c ? '.' + c : ''));
        }
        return out.join(' > ').slice(0, 300);
    }

    /* o = { st, frame, sizes, plain, esc, goTo, host, count, redraw } — js/lesson-flow.js 가 넘김. host.notes(요청) 이 없으면 null */
    function init(o) {
        if (!o.host || !o.host.notes || !root.LabKit) return null;
        var doc = root.document, $ = function (id) { return doc.getElementById(id); }, st = o.st, esc = o.esc, Kit = root.LabKit;
        var S = { list: [], on: false, open: false, card: null, loaded: false }, layers = {};
        function call(b) { return o.host.notes(b).then(function (r) { if (!r || !r.ok) throw new Error((r && r.error) || '저장소에 닿지 못했어요'); return r; }); }
        function warn(t) { Kit.notice('⚠ ' + t, { kind: 'warn' }); }
        function openCount() { return S.list.filter(function (n) { return n.state !== 'fixed'; }).length; }
        function indexOf(n) { return slideOf(n.note, st.slides, o.plain); }
        function when(t) { var d = new Date(t); return isFinite(d) ? (d.getMonth() + 1) + '월 ' + d.getDate() + '일' : ''; }

        $('lfNote').hidden = $('lfNotes').hidden = false;
        Object.keys(FRAME).forEach(function (dev) {
            var box = $(FRAME[dev]).parentNode, L = doc.createElement('div');
            L.className = 'lf-pins'; L.setAttribute('data-dev', dev); box.appendChild(L); layers[dev] = L;
            L.addEventListener('click', function (e) {
                var p = e.target.closest('[data-note]');
                if (p) { edit(S.list.filter(function (n) { return n.id === p.getAttribute('data-note'); })[0]); return; }
                add(dev, e);
            });
            // 코멘트 달기를 켠 동안에도 학생 화면은 휠로 내려 볼 수 있게
            L.addEventListener('wheel', function (e) {
                if (dev === 'board') return;
                var F = o.frame(FRAME[dev]), q = F && at(dev, e); if (!q) return;
                e.preventDefault(); deep(F.w, q.x, q.y).w.scrollBy(0, e.deltaY); pins();
            }, { passive: false });
        });
        // 누른 자리 → 그 화면의 진짜 크기 좌표
        function at(dev, e) {
            var r = layers[dev].getBoundingClientRect(), wh = o.sizes[FRAME[dev]];
            if (!r.width) return null;
            return { x: Math.max(0, Math.min(wh[0] - 1, (e.clientX - r.left) / r.width * wh[0])), y: Math.max(0, Math.min(wh[1] - 1, (e.clientY - r.top) / r.height * wh[1])) };
        }

        // ---- 자리 표시 ----
        function pins() {
            Object.keys(layers).forEach(function (dev) {
                var F = o.frame(FRAME[dev]), wh = o.sizes[FRAME[dev]], html = '', L = layers[dev];
                if (F && st.cur >= 0 && !st.sum && !S.open) S.list.forEach(function (n, i) {
                    var a = n.note; if (a.dev !== dev || indexOf(n) !== st.cur) return;
                    var y = a.y / 1000 * wh[1], now = 0;
                    try { now = deep(F.w, a.x / 1000 * wh[0], Math.min(wh[1] - 1, y)).w.scrollY || 0; } catch (e) { now = 0; }
                    y = (y + (a.scroll || 0) - now) / wh[1] * 100;
                    if (y < 0 || y > 100) return;
                    html += '<button type="button" class="lf-pin' + (n.state === 'fixed' ? ' fixed' : '') + (S.card && S.card.n === n ? ' cur' : '') + '" data-note="' + esc(n.id) + '" style="left:' + a.x / 10 + '%;top:' + y.toFixed(2) + '%" title="' + esc(a.text) + '" aria-label="코멘트 ' + (i + 1) + (n.state === 'fixed' ? ' 고침' : '') + ': ' + esc(a.text) + '">' + (n.state === 'fixed' ? '✓' : i + 1) + '</button>';
                });
                if (S.card && !S.card.n && S.card.note.dev === dev) html += '<span class="lf-pin new" style="left:' + S.card.note.x / 10 + '%;top:' + S.card.note.y / 10 + '%">+</span>';
                if (L.__html !== html) { L.innerHTML = html; L.__html = html; }
            });
        }
        setInterval(pins, 300);   // 학생 화면을 내리거나 장이 바뀌면 표시도 따라 움직임
        function draw() {
            $('lfNote').setAttribute('aria-pressed', S.on ? 'true' : 'false');
            $('lfNote').textContent = S.on ? '💬 다는 중 — 끄기' : '💬 코멘트 달기';
            $('lfNotes').textContent = '📋 코멘트' + (S.list.length ? ' ' + openCount() : '');
            $('lfNotes').setAttribute('aria-expanded', S.open ? 'true' : 'false');
            $('lfScreens').classList.toggle('lf-noting', S.on);
            pins(); if (S.open) drawList();
            o.redraw();
        }

        // ---- 자리 옆 팝업 ----
        function dirty() { return !!S.card && S.card.ta.value.trim() !== (S.card.n ? S.card.n.note.text : ''); }
        // 장을 넘기거나 닫기 전에: 쓰던 코멘트가 있으면 막고 true, 아니면 팝업만 닫음
        function hold() {
            if (!S.card) return false;
            if (!dirty()) { shut(); return false; }
            S.card.ta.focus(); Kit.notice('쓰던 코멘트를 먼저 저장하거나 닫아 주세요', { kind: 'warn' });
            return true;
        }
        function shut() { if (!S.card) return; S.card.el.remove(); S.card = null; pins(); }
        // 닫기(✕ · Esc): 쓰던 글이 있으면 되돌릴 수 있게
        function dismiss() {
            var c = S.card, t = c && c.ta.value, was = dirty(); shut();
            if (was) Kit.notice('쓰던 코멘트를 닫았어요', { undo: function () { if (S.card) return; card(c.note, c.n, c.pos); S.card.ta.value = t; } });
        }
        function add(dev, e) {
            if (!st.ready || st.busy || st.cur < 0) { if (st.busy) o.count('⏳ 화면이 넘어간 뒤에 눌러 주세요'); return; }
            if (hold()) return;
            var F = o.frame(FRAME[dev]), q = F && at(dev, e); if (!q) return;
            var wh = o.sizes[FRAME[dev]], x = st.slides[st.cur], d = deep(F.w, q.x, q.y), step = st.steps[st.gates.indexOf(x.gate)];
            card({ k: st.cur, gate: x.gate, stage: step ? step.n + ' ' + step.name : '', i: x.i, key: x.slide.key || '', title: o.plain(x.slide.title), reveal: !!st.reveal, dev: dev,
                x: Math.round(q.x / wh[0] * 1000), y: Math.round(q.y / wh[1] * 1000), scroll: Math.round(d.w.scrollY || 0), page: d.w.location.pathname.split('/').pop(),
                sel: selector(d.el), at: d.el && !/^(BODY|HTML|MAIN)$/.test(d.el.tagName) ? o.plain(d.el.textContent).slice(0, 80) : '', own: !!(o.host.own && o.host.own()) }, null, { x: e.clientX, y: e.clientY });
        }
        function edit(n) {
            if (!n || (S.card && S.card.n === n) || hold()) return;
            var p = layers[n.note.dev].querySelector('[data-note="' + n.id + '"]'), r = p ? p.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 3, width: 0, height: 0 };
            card(n.note, n, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
        }
        function card(note, n, pos) {
            var c = doc.createElement('form'), fixed = n && n.state === 'fixed';
            c.className = 'lf-note'; c.setAttribute('role', 'dialog'); c.setAttribute('aria-label', '코멘트');
            c.innerHTML = '<header><b>' + DEV[note.dev] + '</b><small>' + (note.k + 1) + '장</small><button type="button" class="lf-nx" data-do="shut" aria-label="닫기">✕</button></header>' +
                (note.at ? '<p class="lf-nat">“' + esc(note.at.length > 46 ? note.at.slice(0, 46) + '…' : note.at) + '”</p>' : '') +
                (fixed ? '<p class="lf-nfix">✓ 고침 · ' + esc(n.reply || when(n.updatedAt)) + '</p>' : '') +
                '<textarea maxlength="' + MAX + '" rows="3" aria-label="코멘트 글" placeholder="' + (fixed ? '' : '이 자리를 어떻게 고칠까요?') + '"></textarea>' +
                '<div class="lf-nacts">' + (n ? '<button type="button" class="kit-btn" data-do="del">지우기</button>' : '') + '<button type="submit" class="kit-btn primary">' + (fixed ? '↻ 다시 고치기' : '저장') + '</button></div>';
            doc.body.appendChild(c);
            var ta = c.querySelector('textarea'); ta.value = n ? n.note.text : '';
            S.card = { el: c, ta: ta, note: note, n: n, pos: pos };
            // 누른 자리의 오른쪽 옆, 자리가 없으면 왼쪽. 화면 밖으로 나가지 않게
            var w = c.offsetWidth, h = c.offsetHeight, x = pos.x + 22;
            if (x + w > innerWidth - 8) x = pos.x - w - 22;
            c.style.left = Math.max(8, Math.min(innerWidth - w - 8, x)) + 'px';
            c.style.top = Math.max(8, Math.min(innerHeight - h - 8, pos.y - 40)) + 'px';
            c.addEventListener('submit', function (e) { e.preventDefault(); save(); });
            c.addEventListener('click', function (e) {
                var b = e.target.closest('[data-do]'); if (!b) return;
                if (b.dataset.do === 'shut') dismiss(); else { shut(); remove(n); }
            });
            c.addEventListener('keydown', function (e) {
                e.stopPropagation();
                if (e.key === 'Escape') { e.preventDefault(); dismiss(); }
                else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); save(); }
            });
            ta.focus(); pins();
        }
        function save() {
            var c = S.card, t = c.ta.value.trim(), b = c.el.querySelector('[type="submit"]');
            if (!t) { c.ta.focus(); return; }
            if (b.disabled) return;
            b.disabled = true;
            var note = Object.assign({}, c.note, { text: t });
            call({ action: 'flowNoteSave', exp: st.exp, id: c.n ? c.n.id : '', note: note }).then(function (r) {
                if (c.n) { c.n.note = note; c.n.state = 'open'; c.n.reply = ''; }
                else S.list.push({ id: r.id, exp: st.exp, note: note, state: 'open', reply: '', createdAt: new Date().toISOString() });
                if (S.card === c) shut();
                draw(); Kit.notice('💬 코멘트를 저장했어요');
            }, function (e) { b.disabled = false; warn(e.message); });
        }
        function remove(n) {
            call({ action: 'flowNoteDelete', id: n.id }).then(function () {
                S.list = S.list.filter(function (x) { return x !== n; }); draw();
                Kit.notice('코멘트를 지웠어요', { undo: function () {   // 새 코멘트로 다시 저장 (고침 표시는 되살리지 않음)
                    call({ action: 'flowNoteSave', exp: st.exp, note: n.note }).then(function (r) { S.list.push({ id: r.id, exp: st.exp, note: n.note, state: 'open', reply: '', createdAt: n.createdAt }); draw(); }, function (e) { warn(e.message); });
                } });
            }, function (e) { warn(e.message); });
        }

        // ---- 목록 · PC 연결 ----
        function drawList() {
            var box = $('lfNoteBox'), rows = S.list.slice().sort(function (a, b) { return (a.state === 'fixed') - (b.state === 'fixed') || a.note.k - b.note.k; }), fixed = S.list.length - openCount();
            var html = '<div class="lf-nhead"><h2>💬 코멘트 ' + S.list.length + '개' + (fixed ? ' · 고침 ' + fixed : '') + '</h2>' +
                (fixed ? '<button type="button" class="kit-btn" data-n="clear">고친 것 지우기</button>' : '') + '<button type="button" class="kit-btn" data-n="reload">↻ 새로 고침</button><button type="button" class="kit-btn primary" data-n="pc">💻 PC 연결</button></div>' +
                (S.loaded ? '' : '<p class="lf-hint">⏳ 코멘트를 읽는 중이에요</p>') +
                (rows.length ? '<ol class="lf-rows">' + rows.map(function (n) {
                    var k = indexOf(n), a = n.note;
                    return '<li class="lf-row lf-nrow' + (n.state === 'fixed' ? ' fixed' : '') + '"><span class="lf-n">' + (k >= 0 ? (k + 1) + '장' : '—') + '</span><span class="lf-rt"><b>' + esc(a.text) + '</b><small>' + DEV[a.dev] + ' · ' + esc(a.title) + (k < 0 ? ' · 이 장은 바뀌었거나 없어졌어요' : '') + '</small>' +
                        (n.state === 'fixed' ? '<span class="lf-nfix">✓ 고침 · ' + esc(n.reply || when(n.updatedAt)) + '</span>' : '') + '</span>' +
                        (k >= 0 ? '<button type="button" class="kit-btn" data-ngo="' + esc(n.id) + '">👀 그 자리 보기</button>' : '') + '<button type="button" class="kit-btn" data-ndel="' + esc(n.id) + '">지우기</button></li>';
                }).join('') + '</ol>' : S.loaded ? '<p class="lf-hint">아직 코멘트가 없어요. ‘💬 코멘트 달기’를 누르고 고치고 싶은 자리를 눌러 주세요.</p>' : '') +
                '<p class="lf-note-help">PC 의 Claude Code 에 <b>“코멘트 고쳐줘”</b>라고 하면 이 코멘트들을 읽고 고쳐요. 처음 한 번만 💻 PC 연결이 필요해요.</p>';
            if (box.__html !== html) { box.innerHTML = html; box.__html = html; }
        }
        function show(on) {
            if (on && hold()) return;
            S.open = on; $('lfNoteBox').hidden = !on;
            Array.prototype.forEach.call(doc.querySelectorAll('.lf-scr'), function (f) { f.classList.toggle('lf-dim', on || st.sum); });
            draw(); if (on) load();
        }
        function load() {
            return call({ action: 'flowNoteList', exp: st.exp }).then(function (r) { if (S.card) return; S.list = r.notes; S.loaded = true; draw(); }, function (e) { S.loaded = true; draw(); warn('코멘트를 읽지 못했어요: ' + e.message); });
        }
        function pc() {
            call({ action: 'flowPcList' }).then(function (r) {
                var items = r.pcs.map(function (p) { return { label: '연결 끊기 — ' + when(p.at) + '에 연결한 PC', detail: when(p.until) + '까지 쓸 수 있어요', value: p.pc, danger: true }; });
                if (!items.length) return ask();
                items.unshift({ label: '+ 새 PC 연결', detail: 'PC 에 보이는 6자리 번호를 넣어요', value: 'new' });
                return Kit.pick('💻 PC 연결', items).then(function (v) {
                    if (v === 'new') return ask();
                    if (v) return call({ action: 'flowPcEnd', pc: v }).then(function () { Kit.notice('그 PC 연결을 끊었어요'); });
                });
            }).catch(function (e) { warn(e.message); });
        }
        function ask() {
            return Kit.ask('PC 에 보이는 6자리 번호', { placeholder: '123456', maxLength: 7, required: true, check: function (t) { return /^\d{6}$/.test(t.replace(/\s/g, '')) ? '' : '숫자 6자리를 넣어 주세요'; } }).then(function (t) {
                if (!t) return;
                return call({ action: 'flowPcLink', code: t.replace(/\s/g, '') }).then(function () { Kit.notice('✅ PC 를 연결했어요. PC 의 Claude Code 에서 이어서 진행해 주세요'); });
            });
        }

        $('lfNote').addEventListener('click', function () { if (hold()) return; if (S.open) show(false); S.on = !S.on; draw(); if (S.on) Kit.notice('고치고 싶은 자리를 눌러 주세요'); });
        $('lfNotes').addEventListener('click', function () { show(!S.open); });
        $('lfNoteBox').addEventListener('click', function (e) {
            var b = e.target.closest('[data-n], [data-ngo], [data-ndel]'); if (!b) return;
            var id = b.dataset.ngo || b.dataset.ndel, n = id && S.list.filter(function (x) { return x.id === id; })[0];
            if (b.dataset.ndel) { if (n) remove(n); return; }
            if (b.dataset.ngo) { show(false); S.goal = n; o.goTo(indexOf(n)); return; }
            if (b.dataset.n === 'pc') pc(); else if (b.dataset.n === 'reload') load();
            else if (b.dataset.n === 'clear') Kit.confirm('고친 코멘트를 모두 지울까요?', { text: '지운 코멘트는 되살릴 수 없어요.', ok: '지우기', danger: true }).then(function (y) {
                if (!y) return;
                return Promise.all(S.list.filter(function (x) { return x.state === 'fixed'; }).map(function (x) { return call({ action: 'flowNoteDelete', id: x.id }); })).then(load);
            }).catch(function (er) { warn(er.message); load(); });
        });
        load(); draw();
        return {
            hold: hold, state: S, reload: load,
            leave: function () { if (S.open) show(false); },
            // 그 장으로 간 뒤: 목록에서 고른 코멘트면 학생 화면을 그 높이로 내리고 팝업을 엶
            arrived: function (k) {
                var n = S.goal; S.goal = null; if (!n || indexOf(n) !== k) return;
                var F = o.frame(FRAME[n.note.dev]), wh = o.sizes[FRAME[n.note.dev]];
                try { if (n.note.dev !== 'board') deep(F.w, n.note.x / 1000 * wh[0], n.note.y / 1000 * wh[1]).w.scrollTo(0, n.note.scroll || 0); } catch (e) { /* 무시 */ }
                pins(); edit(n);
            },
            // 장 칩에 붙일 표시: 고칠 코멘트가 있는 장
            has: function (k) { return S.list.some(function (n) { return n.state !== 'fixed' && indexOf(n) === k; }); }
        };
    }
    var api = { init: init, slideOf: slideOf };
    if (typeof module === 'object' && module.exports) module.exports = api; else root.LessonFlowNotes = api;
})(typeof self !== 'undefined' ? self : this);
