/* 📖 수업 자료 편집 화면 (projects/lesson-editor.html, 2026-11-23 선생님 "수업 자료는 내가 편집할 수 있게 편집모드도 만들어줘")
   - 실험 고르기 → 단계(작은 탭) → 장 목록(↑↓·👁 숨기기·➕ 새 장) → 장 고치기(제목·본문·물음·풀이·선생님용) → 미리보기(1280×720·4K, 발표 보기와 같은 그리기·한 화면 맞춤)
   - 저장: 선생님 구글 계정 (js/lab-store.js lessonEditSave → Firestore lessonEdits/{uid}/exps/{exp}), ↩ 기본 자료로 되돌리기 = 지우기
   - 고친 자료 모양·덮어 그리기·허용 태그는 js/lesson-slides.js (resolveEdit·toEdit·applyEdit·sanitize). 기본 장 key 는 그대로, 새 장은 'my-…' */
(function () {
    'use strict';
    var $ = function (id) { return document.getElementById(id); };
    var LS = window.LessonSlides, CC = window.ClassCloud, Store = window.LabStore;
    var KINDS = LS.KINDS;
    var FIELDS = [
        { f: 'title', name: '제목', line: true },
        { f: 'body', name: '본문' },
        { f: 'ask', name: '❓ 물음 (먼저 보임)' },
        { f: 'reveal', name: '💡 풀이 (한 번 더 넘기면 보임)', needs: 'ask' },
        { f: 'note', name: '🔧 선생님용 (발표 화면에서 접혀 있음)' }
    ];
    var st = { user: null, exp: '', def: null, keys: [], stages: {}, stage: '', sel: 0, dirty: false, edits: {}, size: '1280', imgs: {} };
    // 🔍 메인 '수업 흐름 점검' 카드로 오면(#flow=1) 실험을 고르자마자 점검 팝업을 엶 (2026-12-22 선생님 '입장 과정이 너무 번거로워')
    st.flowNext = /[#&]flow=1/.test(location.hash);

    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function call(body) { return Store.call('lab:', body); }
    // 고칠 수 있는 실험: 단계를 여는 실험(7단계 보고서 실험·행사형)
    function expList() {
        return Object.keys(CC.EXPS).filter(function (k) { return /^[a-z0-9]+$/.test(k) && CC.gateSteps(k, ''); });
    }
    function stageName(k) { return CC.stepName(st.exp, k, '') || k; }

    // ---------- 로그인 ----------
    function showLogin(msg) {
        $('loginCard').hidden = false; $('viewPick').hidden = true; $('viewEdit').hidden = true;
        $('loginNow').textContent = msg || '선생님 구글 로그인이 필요함.';
        $('btnLogin').hidden = false;
    }
    $('btnLogin').addEventListener('click', function () {
        $('loginMsg').textContent = '⏳ 로그인 창을 여는 중…';
        Store.signInGoogle().then(function () { $('loginMsg').textContent = ''; }, function (e) { $('loginMsg').textContent = '⚠ 로그인하지 못함: ' + (e && e.message || e); });
    });
    function onUser(u) {
        if (st.user && u && u.google && st.user.uid === u.uid) return;   // 같은 선생님 알림이 두 번 오면 한 번만
        st.user = u;
        if (!u || !u.google) { showLogin(); return; }
        $('loginCard').hidden = true;
        var want = (/[#&]exp=([a-z0-9]+)/.exec(location.hash) || [])[1];
        if (want && expList().indexOf(want) >= 0) openExp(want); else showPick();
    }
    Store.onUser(onUser);

    // ---------- 1) 실험 고르기 ----------
    async function showPick() {
        if (st.dirty) {
            if (!await LabKit.confirm('저장하지 않은 고친 내용이 있음. 버리고 나갈까?', { ok: '버리고 나가기', danger: true })) return;
            await LabKit.settled();   // 바로 아래에서 주소를 바꿈
        }
        st.dirty = false; st.exp = '';
        if (location.hash) history.replaceState(null, '', location.pathname + location.search);
        $('viewEdit').hidden = true; $('viewPick').hidden = false;
        drawPick();
        $('pickTitle').textContent = st.flowNext ? '🔍 어느 실험의 수업 흐름을 점검할까?' : '어느 실험의 설명 장을 고칠까?';
        $('pickMsg').textContent = '⏳ 내가 고친 자료를 확인하는 중…';
        call({ action: 'lessonEditList' }).then(function (r) {
            st.edits = {};
            if (r && r.ok) { r.edits.forEach(function (e) { st.edits[e.exp] = e.updatedAt || true; }); $('pickMsg').textContent = ''; }
            else $('pickMsg').textContent = '⚠ ' + ((r && r.error) || '확인하지 못함');
            drawPick();
        });
    }
    function drawPick() {
        $('pickGrid').innerHTML = expList().map(function (k) {
            var e = CC.EXPS[k];
            return '<button type="button" class="pick-card le-pick" data-exp="' + k + '"><span class="ic">' + esc(e.icon || '🧪') + '</span><b>' + esc(e.name) + '</b>' +
                '<small>' + (st.edits[k] ? '✏️ 내가 고친 자료 있음' : '기본 자료') + '</small></button>';
        }).join('');
    }
    $('pickGrid').addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-exp]'); if (b) openExp(b.dataset.exp);
    });

    // ---------- 2) 고치기 ----------
    function openExp(exp, doneMsg) {
        $('viewPick').hidden = true; $('viewEdit').hidden = false;
        $('expTitle').textContent = (CC.EXPS[exp].icon || '') + ' ' + CC.EXPS[exp].name;
        $('saveMsg').textContent = '⏳ 불러오는 중…';
        st.exp = exp; st.dirty = false; setDirty(false);
        if (ai) { ai.undo = null; ai.plan = null; $('btnAIUndo').hidden = true; }   // 🤖 되돌리기는 실험마다
        history.replaceState(null, '', '#exp=' + exp);
        // ✏️ 실험 페이지 글 고치기 (js/page-edit.js): 그 실험 페이지를 편집 모드로 새 탭에
        $('btnPageEdit').href = '../' + CC.EXPS[exp].page + '?pedit=1';
        Promise.all([LS.loadBase(exp), call({ action: 'lessonEditGet', exp: exp })]).then(function (res) {
            if (st.exp !== exp) return;
            var def = res[0], r = res[1];
            if (!r || !r.ok) { $('saveMsg').textContent = '⚠ 내가 고친 자료를 읽지 못함: ' + ((r && r.error) || '') + ' (기본 자료로 보임. 저장하면 덮어쓰기)'; }
            else $('saveMsg').textContent = r.edit ? '✏️ 내가 고친 자료를 불러옴' + (r.edit.updatedAt ? ' (' + new Date(r.edit.updatedAt).toLocaleString('ko-KR') + ')' : '') : '기본 자료임. 고친 뒤 💾 저장하면 내 계정에 남음.';
            if (doneMsg) $('saveMsg').textContent = doneMsg;
            st.def = def;
            var R = LS.resolveEdit(def, r && r.ok ? r.edit : null);
            // 단계: 그 실험이 여는 단계 순서대로 (설명 장이 없는 단계도 장을 더할 수 있게) + 고친 자료에만 있는 단계
            var keys = CC.gateSteps(exp, '').slice();
            R.stageKeys.forEach(function (k) { if (keys.indexOf(k) < 0 && k !== '_hidden') keys.push(k); });
            st.keys = keys; st.stages = {};
            keys.forEach(function (k) { st.stages[k] = R.stages[k] || []; });
            var first = keys.filter(function (k) { return st.stages[k].length; })[0] || keys[0];
            drawStages(); pickStage(first, 0);
            // 내가 바꾼 그림 불러오기 (미리보기·고치기 칸 작은 그림)
            st.imgs = {};
            var ids = [];
            keys.forEach(function (k) { st.stages[k].forEach(function (e) { ['img', 'revealImg'].forEach(function (f) { var v = String(val(e, f) || ''); if (LS.IMG_REF_RE.test(v) && ids.indexOf(v.slice(7)) < 0) ids.push(v.slice(7)); }); }); });
            Promise.all(ids.map(function (id) {
                return call({ action: 'lessonImgGet', id: id }).then(function (x) { if (x && x.ok && st.exp === exp) { st.imgs[id] = x.data; drawForm(); preview(); } });
            })).then(function () {
                if (!st.flowNext || st.exp !== exp) return;
                st.flowNext = false;
                if (flowWide()) $('btnFlow').click();
            });
        });
    }
    $('btnBack').addEventListener('click', showPick);
    function setDirty(on) {
        st.dirty = on;
        $('dirtyMsg').textContent = on ? '● 저장하지 않은 고친 내용이 있음' : '';
    }
    window.addEventListener('beforeunload', function (e) { if (st.dirty) { e.preventDefault(); e.returnValue = ''; } });

    function drawStages() {
        $('stageTabs').innerHTML = st.keys.map(function (k) {
            var n = st.stages[k].filter(function (e) { return !e.hide; }).length;
            return '<button type="button" data-stage="' + esc(k) + '" aria-selected="' + (k === st.stage) + '">' + esc(stageName(k)) + ' <small>' + n + '장</small></button>';
        }).join('');
    }
    $('stageTabs').addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-stage]'); if (b) pickStage(b.dataset.stage, 0);
    });
    function pickStage(k, i) {
        st.stage = k; st.sel = Math.max(0, Math.min(i, st.stages[k].length - 1));
        drawStages(); drawList(); drawForm(); preview();
    }
    function cur() { return st.stages[st.stage][st.sel] || null; }
    function val(e, f) {
        if (!e.base) return e[f] == null ? '' : e[f];
        return typeof e.set[f] === 'string' ? e.set[f] : (e.base[f] || '');
    }
    function isEdited(e) {
        if (!e.base) return false;
        return Object.keys(e.set).some(function (f) {
            if (f === 'vars') return JSON.stringify(e.set.vars) !== JSON.stringify(e.base.vars);
            if (f === 'img' || f === 'revealImg') return e.set[f] !== (e.base[f] || '');
            return LS.sanitize(e.set[f]) !== LS.sanitize(e.base[f] || '');
        });
    }
    function kindOf(e) { return e.base ? e.base.kind : e.kind; }
    function drawList() {
        var list = st.stages[st.stage];
        if (!list.length) { $('slideList').innerHTML = '<li class="le-empty">이 단계에는 설명 장이 없음. <b>➕ 새 장 더하기</b>로 만들어 보기.</li>'; return; }
        $('slideList').innerHTML = list.map(function (e, i) {
            var tags = (e.base ? '' : '<span class="le-tag new">➕ 새 장</span>') + (isEdited(e) ? '<span class="le-tag ed">✏️ 고침</span>' : '') + (e.hide ? '<span class="le-tag hid">숨김</span>' : '') +
                (e.base && e.base.key ? '<span class="le-tag key" title="학생 화면 답과 묶인 장">🔗</span>' : '') + (!e.base && e.resp ? '<span class="le-tag new">📱 응답</span>' : '');
            return '<li class="le-item' + (i === st.sel ? ' on' : '') + (e.hide ? ' hid' : '') + '" data-li="' + i + '">' +
                '<button type="button" class="le-grip" data-grip="' + i + '" aria-label="' + (i + 1) + '번 장 옮기기 (끌어 놓거나 ↑ ↓ 키)" title="끌어서 순서 바꾸기">⠿</button>' +
                '<button type="button" class="le-pickslide" data-i="' + i + '" aria-current="' + (i === st.sel) + '"><span class="le-no">' + (i + 1) + '</span> <span class="le-kind">' + esc((KINDS[kindOf(e)] || '').split(' ')[0]) + '</span> <span class="le-ttl">' + esc(LS.plain(val(e, 'title')) || '(제목 없음)') + '</span> ' + tags + '</button>' +
                '<span class="le-ops"><button type="button" data-op="hide" data-i="' + i + '" aria-label="' + (i + 1) + '번 장 ' + (e.hide ? '보이기' : '숨기기') + '" aria-pressed="' + !!e.hide + '">' + (e.hide ? '🙈' : '👁') + '</button>' +
                '<button type="button" data-op="more" data-i="' + i + '" aria-label="' + (i + 1) + '번 장 더 하기 (복제·옮기기·지우기)" aria-haspopup="dialog">⋯</button></span></li>';
        }).join('');
    }
    // 장 하나에 하는 일 (⋯ 팝업·끌어 놓기·키에서 함께 씀). 지우기는 곧바로 하고 알림의 ↶ 되돌리기로 살림 (docs/ui-rules.md)
    function after(focusSel) {
        setDirty(true); drawStages(); drawList(); drawForm(); preview();
        var again = focusSel && $('slideList').querySelector(focusSel);
        if (again && !again.disabled) again.focus();
    }
    function move(from, to) {
        var list = st.stages[st.stage];
        to = Math.max(0, Math.min(list.length - 1, to));
        if (from === to) return false;
        list.splice(to, 0, list.splice(from, 1)[0]); st.sel = to; return true;
    }
    function dupOf(e) {
        var n = { add: 'my-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), kind: kindOf(e) };
        ['title', 'body', 'ask', 'reveal', 'note', 'img', 'revealImg'].forEach(function (f) { var v = val(e, f); if (v) n[f] = v; });
        if (n.title) n.title = LS.plain(n.title) + ' (복제)';
        var vv = e.base ? (e.set.vars || e.base.vars) : e.vars; if (vv) n.vars = JSON.parse(JSON.stringify(vv));
        if (!e.base && e.resp) n.resp = JSON.parse(JSON.stringify(e.resp));   // 기본 장의 🔗 학생 답 묶음은 복제하지 않음 (답이 두 곳에 섞이지 않게)
        return n;
    }
    function doOp(op, i) {
        var list = st.stages[st.stage], e = list[i]; if (!e) return;
        if (op === 'up' || op === 'down') { if (move(i, i + (op === 'up' ? -1 : 1))) after('[data-grip="' + st.sel + '"]'); return; }
        if (op === 'top' || op === 'bottom') { if (move(i, op === 'top' ? 0 : list.length - 1)) after('[data-grip="' + st.sel + '"]'); return; }
        if (op === 'hide') { e.hide = !e.hide; st.sel = i; after('button[data-op="hide"][data-i="' + i + '"]'); notice(e.hide ? '🙈 숨김 — 발표 보기에 안 나옴' : '👁 다시 보임'); return; }
        if (op === 'dup') { list.splice(i + 1, 0, dupOf(e)); st.sel = i + 1; after('.le-pickslide[data-i="' + st.sel + '"]'); notice('⧉ 바로 아래에 복제함'); return; }
        if (op === 'del') {
            if (e.base) { doOp('hide', i); return; }   // 기본 장은 지우지 않고 숨김 (기본 자료로 되돌리면 다시 나옴)
            var stage = st.stage, gone = list.splice(i, 1)[0];
            st.sel = Math.max(0, Math.min(i, list.length - 1)); after('.le-pickslide[data-i="' + st.sel + '"]');
            notice('🗑 ‘' + (LS.plain(gone.title) || '새 장') + '’ 장을 지움', function () {
                st.stages[stage].splice(Math.min(i, st.stages[stage].length), 0, gone);
                if (st.stage === stage) st.sel = i; after('.le-pickslide[data-i="' + i + '"]');
            });
        }
    }
    $('slideList').addEventListener('click', function (ev) {
        if (drag.moved) { drag.moved = false; return; }
        var b = ev.target.closest('button[data-i],button[data-grip]'); if (!b) return;
        if (b.dataset.grip != null) { st.sel = Number(b.dataset.grip); drawList(); drawForm(); preview(); var g = $('slideList').querySelector('[data-grip="' + st.sel + '"]'); if (g) g.focus(); return; }
        var i = Number(b.dataset.i), op = b.dataset.op;
        if (!op) { st.sel = i; drawList(); drawForm(); preview(); return; }
        if (op === 'more') { openMenu(i, b); return; }
        doOp(op, i);
    });
    // 키보드: 손잡이(⠿)에서 ↑ ↓ 로 옮기기, Home·End 로 맨 위·맨 아래
    $('slideList').addEventListener('keydown', function (ev) {
        var g = ev.target.closest && ev.target.closest('[data-grip]'); if (!g) return;
        var map = { ArrowUp: 'up', ArrowDown: 'down', Home: 'top', End: 'bottom' }, op = map[ev.key];
        if (!op) return; ev.preventDefault(); doOp(op, Number(g.dataset.grip));
    });

    // ---------- 끌어 놓기 (손가락·마우스 모두, 손잡이 ⠿ 를 잡고 위아래로) ----------
    var drag = { on: false, moved: false };
    $('slideList').addEventListener('pointerdown', function (ev) {
        var g = ev.target.closest('[data-grip]'); if (!g || ev.button > 0) return;
        var li = g.closest('.le-item'), items = Array.prototype.slice.call($('slideList').children);
        ev.preventDefault();
        drag = { on: true, moved: false, from: Number(g.dataset.grip), to: Number(g.dataset.grip), li: li, items: items, y0: ev.clientY, id: ev.pointerId,
                 h: li.getBoundingClientRect().height + 4, mids: items.map(function (x) { var r = x.getBoundingClientRect(); return r.top + r.height / 2; }) };
        try { g.setPointerCapture(ev.pointerId); } catch (e) { /* 없음 */ }
    });
    $('slideList').addEventListener('pointermove', function (ev) {
        if (!drag.on || ev.pointerId !== drag.id) return;
        var dy = ev.clientY - drag.y0;
        if (!drag.moved && Math.abs(dy) < 6) return;
        if (!drag.moved) { drag.moved = true; drag.li.classList.add('le-dragging'); $('slideList').classList.add('le-sorting'); }
        drag.li.style.transform = 'translateY(' + dy + 'px)';
        var y = drag.mids[drag.from] + dy, to = 0;
        drag.mids.forEach(function (m, k) { if (k !== drag.from && y > m) to++; });   // 내 위에 남는 장 수 = 새 자리
        // 사이 장들을 비켜 줌
        drag.to = to;
        drag.items.forEach(function (x, k) {
            if (k === drag.from) return;
            var s = (drag.from < to && k > drag.from && k <= to) ? -drag.h : (to < drag.from && k >= to && k < drag.from) ? drag.h : 0;
            x.style.transform = s ? 'translateY(' + s + 'px)' : '';
        });
    });
    function dragEnd(ev) {
        if (!drag.on || (ev && ev.pointerId !== drag.id)) return;
        drag.on = false;
        drag.items.forEach(function (x) { x.style.transform = ''; x.classList.remove('le-dragging'); });
        $('slideList').classList.remove('le-sorting');
        if (drag.moved && move(drag.from, drag.to)) { after('[data-grip="' + st.sel + '"]'); notice('↕ ' + (drag.from + 1) + '번 장을 ' + (drag.to + 1) + '번 자리로 옮김'); }
        if (drag.moved) setTimeout(function () { drag.moved = false; }, 0);   // 끌기 뒤 따라오는 누르기 한 번은 무시
    }
    $('slideList').addEventListener('pointerup', dragEnd);
    $('slideList').addEventListener('pointercancel', dragEnd);

    // ---------- ⋯ 팝업 (아래에서 올라오는 작은 창) ----------
    var menu = $('slideMenu'), menuI = -1;
    function openMenu(i, from) {
        var list = st.stages[st.stage], e = list[i]; if (!e) return;
        menuI = i; st.sel = i; drawList(); drawForm(); preview();
        $('slideMenuTitle').textContent = (i + 1) + '번 장 · ' + (LS.plain(val(e, 'title')) || '(제목 없음)');
        menu.querySelector('[data-mop="up"]').disabled = i === 0;
        menu.querySelector('[data-mop="top"]').disabled = i === 0;
        menu.querySelector('[data-mop="down"]').disabled = i === list.length - 1;
        menu.querySelector('[data-mop="bottom"]').disabled = i === list.length - 1;
        menu.querySelector('[data-mop="hide"]').textContent = e.hide ? '👁 다시 보이기' : '🙈 숨기기 (발표 보기에 안 나옴)';
        var del = menu.querySelector('[data-mop="del"]');
        del.hidden = !!e.base;
        $('slideMenuNote').textContent = e.base ? '기본 장은 지우지 않고 숨김. ↩ 기본 자료로 되돌리기를 하면 다시 나옴.' : '지운 장은 아래 알림의 ↶ 되돌리기로 살릴 수 있음.';
        if (typeof menu.showModal === 'function') menu.showModal(); else menu.setAttribute('open', '');
        var first = menu.querySelector('[data-mop="dup"]'); if (first) first.focus();
    }
    function closeMenu() { if (menu.open && menu.close) menu.close(); else menu.removeAttribute('open'); }
    menu.addEventListener('click', function (ev) {
        if (ev.target === menu) { closeMenu(); return; }   // 어두운 바깥 누르면 닫힘
        var b = ev.target.closest('[data-mop]'); if (!b || b.disabled) return;
        var op = b.dataset.mop, i = menuI; closeMenu();
        if (op !== 'close') doOp(op, i);
    });

    // ---------- 아래 알림 (3초, 되돌리기가 있으면 6초) ----------
    function notice(text, undo) {
        var box = $('leNotice'), n = document.createElement('div');
        n.className = 'le-toast'; n.setAttribute('role', 'status');
        var t = document.createElement('span'); t.textContent = text; n.appendChild(t);
        var timer = 0, close = function () { clearTimeout(timer); if (n.parentNode) n.parentNode.removeChild(n); };
        if (undo) {
            var u = document.createElement('button'); u.type = 'button'; u.textContent = '↶ 되돌리기';
            u.addEventListener('click', function () { close(); undo(); });
            n.appendChild(u);
        }
        box.appendChild(n);
        while (box.children.length > 3) box.removeChild(box.firstChild);
        timer = setTimeout(close, undo ? 6000 : 3000);
        return { close: close };
    }
    $('btnAdd').addEventListener('click', function () {
        var list = st.stages[st.stage], at = list.length ? st.sel + 1 : 0;
        list.splice(at, 0, { add: 'my-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), kind: 'concept', title: '새 장', body: '' });
        st.sel = at; setDirty(true); drawStages(); drawList(); drawForm(); preview();
        var t = $('slideForm').querySelector('[data-f="title"]'); if (t) { t.focus(); t.select && t.select(); }
    });

    // ---------- 장 고치기 칸 ----------
    function drawForm() {
        var e = cur(), box = $('slideForm');
        if (!e) { box.innerHTML = '<p class="note">고칠 장을 왼쪽 목록에서 고르기.</p>'; return; }
        var k = kindOf(e), h = '';
        if (e.base) h += '<p class="note">종류: <b>' + esc(KINDS[k]) + '</b>' + (e.base.key ? ' · 🔗 학생 화면의 답과 묶인 장임 (풀이를 열면 학생 화면에도 열림)' : '') + '</p>';
        else h += '<label class="le-field">종류 <select data-f="kind">' + Object.keys(KINDS).map(function (x) { return '<option value="' + x + '"' + (x === k ? ' selected' : '') + '>' + esc(KINDS[x]) + '</option>'; }).join('') + '</select></label>';
        FIELDS.forEach(function (F) {
            var v = val(e, F.f);
            if (F.line) h += '<label class="le-field">' + F.name + ' <input type="text" data-f="title" maxlength="120" value="' + esc(LS.plain(v)) + '"></label>';
            else h += '<div class="le-field"><span class="le-fname" id="lbl-' + F.f + '">' + F.name + '</span>' +
                '<span class="le-tools" role="toolbar" aria-label="' + F.name + ' 꾸미기"><button type="button" data-cmd="bold" data-for="' + F.f + '" aria-label="굵게"><b>굵게</b></button><button type="button" data-cmd="insertUnorderedList" data-for="' + F.f + '" aria-label="점 목록">• 목록</button><button type="button" data-cmd="insertOrderedList" data-for="' + F.f + '" aria-label="번호 목록">1. 목록</button></span>' +
                '<div class="le-rich" contenteditable="true" role="textbox" aria-multiline="true" aria-labelledby="lbl-' + F.f + '" data-f="' + F.f + '"' + (F.needs && !LS.plain(val(e, F.needs)) ? ' data-off="1"' : '') + '>' + LS.sanitize(v) + '</div>' +
                (F.needs ? '<small class="note">물음이 있어야 풀이가 나옴.</small>' : '') + '</div>';
        });
        if (!e.base) h += respField(e);
        h += imgField(e, 'img', '🖼 그림');
        if (LS.plain(val(e, 'ask'))) h += imgField(e, 'revealImg', '🖼 풀이를 연 뒤 그림 (없으면 위 그림)');
        if (k === 'vars') {
            var vv = (e.base ? (e.set.vars || e.base.vars) : e.vars) || { change: '', keep: [], measure: '', predict: '' };
            h += '<fieldset class="le-vars"><legend>⚖️ 변인 표</legend>' +
                '<label class="le-field">🔧 바꿀 것 <input type="text" data-v="change" value="' + esc(LS.plain(vv.change)) + '"></label>' +
                '<label class="le-field">🔒 같게 둘 것 <small>(한 줄에 하나)</small><textarea data-v="keep" rows="3">' + esc((vv.keep || []).map(LS.plain).join('\n')) + '</textarea></label>' +
                '<label class="le-field">📏 잴 것 <input type="text" data-v="measure" value="' + esc(LS.plain(vv.measure)) + '"></label>' +
                '<label class="le-field">🔮 예상 물음 <input type="text" data-v="predict" value="' + esc(LS.plain(vv.predict)) + '"></label></fieldset>';
        }
        h += '<div class="le-row">' + (e.base ? '<button type="button" class="le-btn secondary" id="btnUndoSlide"' + (isEdited(e) ? '' : ' disabled') + '>↩ 이 장 원래대로</button>' : '<button type="button" class="le-btn danger" id="btnDelSlide">🗑 이 장 지우기</button>') + '</div>';
        box.innerHTML = h;
    }
    // ---------- 📱 응답 물음 만들기 (③, 새 장만): 띄우면 학생 폰·노트북에 답 칸, 프로젝터에 답이 모임 ----------
    function respField(e) {
        var r = e.resp || null, type = r ? r.type : '';
        var h = '<fieldset class="le-vars le-resp"><legend>📱 학생이 답하는 물음</legend>' +
            '<label class="le-field">답하는 방법 <select data-r="type"><option value=""' + (type ? '' : ' selected') + '>없음 (설명만)</option><option value="pick"' + (type === 'pick' ? ' selected' : '') + '>고르기 (2~6개)</option><option value="text"' + (type === 'text' ? ' selected' : '') + '>짧은 글 (100자)</option></select></label>';
        if (type === 'pick') {
            var ch = r.choices || [];
            h += '<label class="le-field">고를 답 <small>(한 줄에 하나, 2~6개)</small><textarea data-r="choices" rows="4">' + esc(ch.join('\n')) + '</textarea></label>' +
                '<label class="le-field">정답 <small>(풀이를 연 뒤에만 프로젝터에 ✅)</small><select data-r="answer"><option value="-1">정답 없음 (생각 묻기)</option>' +
                ch.map(function (c, i) { return '<option value="' + i + '"' + (r.answer === i ? ' selected' : '') + '>' + 'ABCDEF'[i] + '. ' + esc(c) + '</option>'; }).join('') + '</select></label>';
        }
        if (type) h += '<p class="note">학생에게는 위 <b>❓ 물음</b> 글(없으면 제목)과 고를 답만 감. 정답은 가지 않음. 수업 설명 화면에서 이 장을 띄우는 동안만 답할 수 있음.</p>';
        return h + '</fieldset>';
    }
    function onResp(el) {
        var e = cur(); if (!e || e.base) return;
        var k = el.dataset.r;
        if (k === 'type') {
            if (!el.value) delete e.resp;
            else e.resp = el.value === 'pick' ? { type: 'pick', choices: (e.resp && e.resp.choices) || ['', ''], answer: -1 } : { type: 'text' };
            if (e.resp && e.kind !== 'ask') e.kind = 'ask';
            setDirty(true); drawForm(); preview();
            return;
        }
        if (!e.resp) return;
        if (k === 'choices') {
            e.resp.choices = el.value.split('\n').map(function (x) { return x.trim().slice(0, 60); }).slice(0, 6);
            if (e.resp.answer >= e.resp.choices.length) e.resp.answer = -1;
            var sel = $('slideForm').querySelector('select[data-r="answer"]');
            if (sel) sel.innerHTML = '<option value="-1">정답 없음 (생각 묻기)</option>' + e.resp.choices.map(function (c, i) { return c ? '<option value="' + i + '"' + (e.resp.answer === i ? ' selected' : '') + '>' + 'ABCDEF'[i] + '. ' + esc(c) + '</option>' : ''; }).join('');
        }
        if (k === 'answer') e.resp.answer = Number(el.value);
        setDirty(true); preview();
    }
    $('slideForm').addEventListener('input', function (ev) { if (ev.target.dataset && ev.target.dataset.r === 'choices') onResp(ev.target); });
    $('slideForm').addEventListener('change', function (ev) { if (ev.target.dataset && ev.target.dataset.r && ev.target.dataset.r !== 'choices') onResp(ev.target); });
    // ---------- 그림 바꾸기 (② 선생님 기기에서 긴 변 1280px·WebP(안 되면 JPEG)·300KB 아래로 줄여 내 계정에) ----------
    function imgSrc(v) {
        v = String(v || '');
        if (LS.IMG_REF_RE.test(v)) return st.imgs[v.slice(7)] || '';
        return v;
    }
    function thumb(v) {
        var s = imgSrc(v);
        if (!s) return String(v || '') && LS.IMG_REF_RE.test(v) ? '<span class="note">⏳ 그림을 불러오는 중…</span>' : '<span class="note">그림 없음</span>';
        if (/^<svg[\s>]/i.test(s)) return '<span class="le-thumb">' + s + '</span>';   // 기본 내용 파일의 그림 (저장소 글)
        return '<span class="le-thumb"><img src="' + esc(s) + '" alt=""></span>';
    }
    function imgField(e, f, name) {
        var v = val(e, f), changed = e.base ? typeof e.set[f] === 'string' : !!e[f];
        return '<div class="le-field le-imgfield"><span class="le-fname">' + name + '</span>' + thumb(v) +
            '<span class="le-row"><label class="le-btn secondary le-file">📷 그림 바꾸기<input type="file" accept="image/png,image/jpeg,image/webp" data-img="' + f + '"></label>' +
            (v ? '<button type="button" class="le-btn secondary" data-imgop="none" data-for="' + f + '">그림 빼기</button>' : '') +
            (e.base && changed ? '<button type="button" class="le-btn secondary" data-imgop="undo" data-for="' + f + '">↩ 원래 그림</button>' : '') + '</span>' +
            '<small class="note" data-imgmsg="' + f + '" role="status"></small></div>';
    }
    // 그림 줄이기: 캔버스로 다시 그려(SVG·글자 속 스크립트가 따라오지 않게) 긴 변 1280px, WebP → JPEG, 품질을 낮추며 300KB 아래로
    var IMG_MAX_CHARS = 400000;
    function shrink(file) {
        return new Promise(function (res, rej) {
            if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { rej(new Error('사진·PNG·JPEG·WebP 그림만 올릴 수 있음.')); return; }
            var url = URL.createObjectURL(file), im = new Image();
            im.onload = function () {
                URL.revokeObjectURL(url);
                var side = 1280, out = null;
                for (var round = 0; round < 4 && !out; round++, side = Math.round(side * 0.75)) {
                    var sc = Math.min(1, side / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.max(1, Math.round(im.naturalWidth * sc)), h = Math.max(1, Math.round(im.naturalHeight * sc));
                    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
                    var g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h);
                    var types = ['image/webp', 'image/jpeg'];
                    for (var t = 0; t < types.length && !out; t++) for (var q = 0.85; q >= 0.4 && !out; q -= 0.15) {
                        var d = cv.toDataURL(types[t], q);
                        if (d.indexOf('data:' + types[t]) === 0 && d.length <= IMG_MAX_CHARS) out = { data: d, w: w, h: h };
                    }
                }
                if (out) res(out); else rej(new Error('그림을 300KB 아래로 줄이지 못함.'));
            };
            im.onerror = function () { URL.revokeObjectURL(url); rej(new Error('그림을 읽지 못함.')); };
            im.src = url;
        });
    }
    function setImg(e, f, v) { if (e.base) e.set[f] = v; else if (v) e[f] = v; else delete e[f]; }
    $('slideForm').addEventListener('change', function (ev) {
        var inp = ev.target.closest('input[data-img]'); if (!inp || !inp.files || !inp.files[0]) return;
        var e = cur(), f = inp.dataset.img, msg = $('slideForm').querySelector('[data-imgmsg="' + f + '"]'), exp = st.exp;
        msg.textContent = '⏳ 그림을 줄여 올리는 중…';
        shrink(inp.files[0]).then(function (o) {
            return call({ action: 'lessonImgSave', exp: exp, data: o.data, w: o.w, h: o.h }).then(function (r) {
                if (!r || !r.ok) throw new Error((r && r.error) || '올리지 못함');
                st.imgs[r.id] = o.data;
                if (cur() === e) { setImg(e, f, r.ref); setDirty(true); drawForm(); preview(); var m2 = $('slideForm').querySelector('[data-imgmsg="' + f + '"]'); if (m2) m2.textContent = '✅ 그림을 바꿈 (' + o.w + '×' + o.h + ', ' + Math.round(o.data.length * 0.75 / 1024) + 'KB) — 💾 저장해야 남음'; }
            });
        }).catch(function (err) { if (msg.isConnected) msg.textContent = '⚠ ' + (err && err.message || err); });
    });
    function textOf(el) { return el.tagName === 'DIV' ? el.innerHTML : el.value; }
    function onField(el) {
        var e = cur(); if (!e) return;
        var f = el.dataset.f, v = el.dataset.v;
        if (f === 'kind') { e.kind = el.value; if (e.kind === 'vars' && !e.vars) e.vars = { change: '', keep: [], measure: '', predict: '' }; drawForm(); }
        else if (f) {
            var t = f === 'title' ? esc(el.value) : textOf(el);
            if (e.base) e.set[f] = t; else e[f] = t;
            if (f === 'ask') { var rv = $('slideForm').querySelector('[data-f="reveal"]'); if (rv) rv.toggleAttribute('data-off', !LS.plain(t)); }
        } else if (v) {
            var target = e.base ? (e.set.vars = e.set.vars || JSON.parse(JSON.stringify(e.base.vars || {}))) : (e.vars = e.vars || {});
            target[v] = v === 'keep' ? el.value.split('\n').map(function (x) { return esc(x.trim()); }).filter(Boolean) : esc(el.value);
        } else return;
        setDirty(true);
        var undo = $('btnUndoSlide'); if (undo) undo.disabled = !isEdited(e);
        if (f === 'title') drawList();
        drawStagesSoon(); preview();
    }
    var stT = 0;
    function drawStagesSoon() { clearTimeout(stT); stT = setTimeout(drawStages, 300); }
    $('slideForm').addEventListener('input', function (ev) { onField(ev.target.closest('[data-f],[data-v]') || ev.target); });
    $('slideForm').addEventListener('change', function (ev) { if (ev.target.dataset.f === 'kind') onField(ev.target); });
    // 붙여 넣기는 글자만 (다른 곳의 글꼴·색·그림이 따라오지 않게)
    $('slideForm').addEventListener('paste', function (ev) {
        if (!ev.target.closest('.le-rich')) return;
        ev.preventDefault();
        var t = (ev.clipboardData || window.clipboardData).getData('text/plain');
        document.execCommand('insertText', false, t);
    });
    // 끌어다 놓기도 글자만 (다른 페이지의 그림·태그가 들어오지 않게)
    $('slideForm').addEventListener('drop', function (ev) {
        if (!ev.target.closest('.le-rich')) return;
        ev.preventDefault();
        var t = ev.dataTransfer && ev.dataTransfer.getData('text/plain');
        if (t) document.execCommand('insertText', false, t);
    });
    $('slideForm').addEventListener('click', function (ev) {
        var b = ev.target.closest('button'); if (!b) return;
        if (b.dataset.cmd) {
            var ed = $('slideForm').querySelector('.le-rich[data-f="' + b.dataset.for + '"]');
            if (ed) { ed.focus(); document.execCommand(b.dataset.cmd, false, null); onField(ed); }
            return;
        }
        if (b.dataset.imgop) {
            var ei = cur(), fi = b.dataset.for;
            if (b.dataset.imgop === 'none') setImg(ei, fi, '');
            else delete ei.set[fi];
            setDirty(true); drawList(); drawForm(); preview();
            return;
        }
        if (b.id === 'btnUndoSlide') { var e = cur(); e.set = {}; setDirty(true); drawList(); drawForm(); preview(); }
        if (b.id === 'btnDelSlide') doOp('del', st.sel);   // 곧바로 지우고 알림에서 ↶ 되돌리기
    });

    // ---------- 미리보기 (발표 보기와 같은 그리기: iframe 을 1280×720 또는 3840×2160 으로 두고 줄여 보임) ----------
    var SIZES = { '1280': [1280, 720], '4k': [3840, 2160] };
    var frameReady = null;
    function frameDoc() {
        var fr = $('prevFrame');
        if (!frameReady) frameReady = new Promise(function (res) {
            fr.addEventListener('load', function () { res(fr.contentDocument); }, { once: true });
            fr.srcdoc = '<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"><link rel="stylesheet" href="../css/lab-base.css"><link rel="stylesheet" href="../css/lesson-slides.css">' +
                '<style>html,body{margin:0;height:100%;background:var(--c-bg)}body{padding:2vh;box-sizing:border-box}#deck{height:100%}</style></head><body><div id="deck" class="ls-deck"></div></body></html>';
        });
        return frameReady;
    }
    function sizeFrame() {
        var wh = SIZES[st.size], box = $('prevBox'), fr = $('prevFrame');
        var w = box.clientWidth || 600, sc = w / wh[0];
        fr.style.width = wh[0] + 'px'; fr.style.height = wh[1] + 'px'; fr.style.transform = 'scale(' + sc + ')';
        box.style.height = Math.round(wh[1] * sc) + 'px';
    }
    var pvT = 0;
    function preview() { clearTimeout(pvT); pvT = setTimeout(previewNow, 120); }
    function previewNow() {
        sizeFrame();
        var e = cur();
        frameDoc().then(function (d) {
            var deck = d.getElementById('deck');
            if (!e) { deck.innerHTML = ''; return; }
            var visible = st.stages[st.stage].filter(function (x) { return !x.hide; });
            var slide = LS.entrySlide(e.hide ? Object.assign({}, e, { hide: false }) : e);
            if (!slide) { deck.innerHTML = ''; return; }
            slide = LS.imgSlide(slide, st.imgs);
            var rev = $('prevReveal').checked && !!slide.reveal;
            deck.innerHTML = LS.render(slide, rev, { i: Math.max(0, visible.indexOf(e)), n: visible.length || 1, stageName: stageName(st.stage) });
            if (e.hide) deck.firstChild.insertAdjacentHTML('afterbegin', '<p class="ls-wait">🙈 숨긴 장 — 발표 보기에는 나오지 않음</p>');
            // 설명 장 그림 주소(../img/…)는 이 페이지와 같은 폴더 기준이라 그대로 보임
            LS.fit(deck);
        });
    }
    $('prevReveal').addEventListener('change', preview);
    document.querySelector('.le-seg').addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-size]'); if (!b) return;
        st.size = b.dataset.size;
        Array.prototype.forEach.call(this.querySelectorAll('[data-size]'), function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        preview();
    });
    window.addEventListener('resize', preview);


    // ---------- 🤖 AI 에게 부탁하기 (2026-12-09): 부탁 → 고친 안 → 바뀐 곳·규칙 점검 → ✅ 적용 → ↶ 되돌리기 ----------
    // 키는 수업 진행 화면 🤖 보고서 AI 와 같은 자리(report-ai-teacher:…)에 이 브라우저에만. AI 답은 허용 태그만 남겨 받음(LessonSlides.sanitize)
    var RA = window.ReportAI, LA = window.LessonAI;
    var AIP = 'report-ai-teacher:';
    var ss = null, lsx = null; try { ss = window.sessionStorage; } catch (e) { ss = null; } try { lsx = window.localStorage; } catch (e) { lsx = null; }
    function kget(s, k) { try { return s ? s.getItem(AIP + k) : null; } catch (e) { return null; } }
    function kput(s, k, v) { try { if (!s) return; if (v == null || v === '') s.removeItem(AIP + k); else s.setItem(AIP + k, v); } catch (e) { /* 저장 불가 */ } }
    var ai = { scope: 'one', plan: null, undo: null, busy: false, pick: 0 };
    var dlg = $('aiDlg');
    $('aiChips').innerHTML = LA.CHIPS.map(function (c, i) { return '<button type="button" data-chip="' + i + '">' + esc(c.t) + '</button>'; }).join('');
    $('aiProvider').innerHTML = Object.keys(RA.PROVIDERS).map(function (k) { return '<option value="' + k + '">' + esc(RA.PROVIDERS[k].name) + '</option>'; }).join('');
    $('aiProvider').value = kget(lsx, 'provider') || 'gemini';
    $('aiRemember').checked = kget(lsx, 'remember') === '1';
    function aiProv() { return $('aiProvider').value; }
    function aiKey() { return $('aiKey').value.trim(); }
    var aiBridgeCtl = null;
    function aiLoadProv() {
        var p = aiProv(), info = RA.PROVIDERS[p] || RA.PROVIDERS.gemini, isBridge = !!info.bridge;
        $('aiModel').value = kget(lsx, 'model:' + p) || info.models[0];
        $('aiModelList').innerHTML = info.models.map(function (m) { return '<option value="' + esc(m) + '">'; }).join('');
        $('aiKey').value = kget(ss, 'key:' + p) || kget(lsx, 'key:' + p) || '';
        $('aiKey').placeholder = info.keyHint;
        $('aiKeyLink').href = info.keyUrl; $('aiKeyLink').textContent = info.keySite + '에서 키 만들기 ↗';
        if ($('aiKeyWrap')) $('aiKeyWrap').hidden = isBridge;
        var bbox = $('aiBridgeBox');
        if (bbox) {
            bbox.hidden = !isBridge;
            if (isBridge && window.AiBridgeUI) {
                if (aiBridgeCtl) aiBridgeCtl.destroy();
                aiBridgeCtl = window.AiBridgeUI.mount(bbox, {
                    getToken: function () { return aiKey(); },
                    setToken: function (tok) { $('aiKey').value = tok || ''; kput(ss, 'key:bridge', tok || ''); kput(lsx, 'key:bridge', tok || ''); },
                    getModel: function () { return $('aiModel').value.trim() || 'claude'; },
                    setModel: function (m) { $('aiModel').value = m; kput(lsx, 'model:bridge', m); },
                    onChange: function () { aiSetSum(); }
                });
            } else if (aiBridgeCtl) { aiBridgeCtl.destroy(); aiBridgeCtl = null; bbox.innerHTML = ''; }
        }
        aiSetSum();
    }
    function aiSetSum() {
        var p = aiProv(), ok = !!aiKey();
        $('aiSetSum').textContent = '🔑 AI 설정 — ' + (ok ? '✅ ' + RA.PROVIDERS[p].name + ' · ' + $('aiModel').value.trim() : (p === 'bridge' ? '내 컴퓨터 AI 를 연결하기' : '키를 넣기'));
        if (!ok) $('aiSet').open = true;
    }
    function aiSaveKey() {
        var p = aiProv(), k = aiKey(), rem = $('aiRemember').checked;
        kput(lsx, 'remember', rem ? '1' : ''); kput(ss, 'key:' + p, k); kput(lsx, 'key:' + p, rem ? k : '');
        if (k && /API 키/.test($('aiMsg').textContent)) $('aiMsg').textContent = '';
        aiSetSum();
    }
    $('aiProvider').addEventListener('change', function () { kput(lsx, 'provider', aiProv()); aiLoadProv(); });
    $('aiModel').addEventListener('change', function () { kput(lsx, 'model:' + aiProv(), $('aiModel').value.trim()); aiSetSum(); });
    $('aiKey').addEventListener('input', aiSaveKey);
    $('aiRemember').addEventListener('change', async function () {
        if ($('aiRemember').checked && !await LabKit.confirm('이 브라우저에 키를 기억할까?', { text: '이 컴퓨터를 다른 사람도 쓰면 키를 볼 수 있음.', ok: '기억하기' })) { $('aiRemember').checked = false; return; }
        aiSaveKey();
    });

    function aiSetScope(sc) {
        ai.scope = sc;
        var list = st.stages[st.stage] || [], vis = list.filter(function (e) { return !e.hide; }).length, e = cur();
        Array.prototype.forEach.call($('aiScope').querySelectorAll('[data-scope]'), function (b) {
            b.setAttribute('aria-pressed', String(b.dataset.scope === sc));
            if (b.dataset.scope === 'one') { b.disabled = !e || !!e.hide; b.textContent = '이 장만' + (e && !e.hide ? ' (' + (visIndex(e) + 1) + '번 · ' + LS.plain(val(e, 'title')).slice(0, 14) + ')' : ''); }
            else b.textContent = '이 단계 전체 (' + vis + '장)';
        });
    }
    function visIndex(e) { return st.stages[st.stage].filter(function (x) { return !x.hide; }).indexOf(e); }
    $('aiScope').addEventListener('click', function (ev) { var b = ev.target.closest('[data-scope]'); if (b && !b.disabled) aiSetScope(b.dataset.scope); });
    $('aiChips').addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-chip]'); if (!b) return;
        var q = LA.CHIPS[Number(b.dataset.chip)].q, t = $('aiReq');
        t.value = t.value.trim() ? t.value.trim() + '\n' + q : q; t.focus();
    });
    function aiShow(pane) { $('aiAskPane').hidden = pane !== 'ask'; $('aiResPane').hidden = pane !== 'res'; }
    $('btnAI').addEventListener('click', function () {
        if (!st.exp) return;
        var e = cur();
        aiLoadProv(); aiSetScope(e && !e.hide ? 'one' : 'stage'); aiShow('ask');
        $('aiMsg').textContent = '';
        if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
        (aiKey() ? $('aiReq') : $('aiKey')).focus();
    });
    function aiClose() { if (ai.busy) return; if (dlg.open && dlg.close) dlg.close(); else dlg.removeAttribute('open'); }
    $('aiClose').addEventListener('click', aiClose);
    dlg.addEventListener('cancel', function (ev) { if (ai.busy) ev.preventDefault(); });
    dlg.addEventListener('click', function (ev) { if (ev.target === dlg) aiClose(); });   // 바깥(어두운 곳) 누르면 닫힘
    $('aiBackAsk').addEventListener('click', function () { aiShow('ask'); $('aiReq').focus(); });

    // 범위: 이 장만 = [고른 장], 이 단계 전체 = 단계 목록 전부(숨긴 장은 AI 에게 안 보내고 그대로)
    function aiWindow() {
        var list = st.stages[st.stage];
        if (ai.scope === 'stage') return { from: 0, to: list.length };
        return { from: st.sel, to: st.sel + 1 };
    }
    function otherAsks(skip) {   // 다른 장의 물음 (같은 것을 두 번 묻지 않게)
        var out = [];
        st.keys.forEach(function (k) {
            var vi = 0;
            st.stages[k].forEach(function (e) {
                if (e.hide) return; vi++;
                if (skip && skip.indexOf(e) >= 0) return;
                var q = val(e, 'ask'); if (LS.plain(q)) out.push({ where: stageName(k) + ' ' + vi + '번 장', ask: q, e: e });
            });
        });
        return out;
    }
    function aiAsk(request) {
        var req = String(request || $('aiReq').value).trim();
        if (!req) { $('aiMsg').textContent = '✏️ 무엇을 고칠지 쓰기 (아래 단추를 눌러도 됨).'; $('aiReq').focus(); return; }
        if (!aiKey()) { $('aiMsg').textContent = '🔑 API 키를 넣기.'; $('aiSet').open = true; $('aiKey').focus(); return; }
        var w = aiWindow(), list = st.stages[st.stage], win = list.slice(w.from, w.to), vis = win.filter(function (e) { return !e.hide; });
        if (!vis.length && ai.scope === 'one') { $('aiMsg').textContent = '숨긴 장은 고칠 수 없음. 👁 로 보이게 한 뒤 고치기.'; return; }
        var pr = LA.buildPrompt({ expName: CC.EXPS[st.exp].name, stageName: stageName(st.stage), scope: ai.scope, request: req, slides: vis, others: otherAsks(win) });
        ai.busy = true; $('aiGo').disabled = true; $('aiFix').disabled = true; $('aiApply').disabled = true;
        aiShow('ask'); $('aiMsg').textContent = '⏳ AI 가 고친 안을 쓰는 중… (10~60초)';
        var exp = st.exp, stage = st.stage, sel = st.sel, scope = ai.scope;
        var imgs = (ai.imgs || []).map(function (im) { return { mime: im.mime, data: im.data }; });
        var user = imgs.length ? pr.user + '\n\n(선생님이 화면 사진 ' + imgs.length + '장을 함께 보냄. 사진에 동그라미·화살표 같은 표시가 있으면 그곳이 고칠 곳임. 사진 속 글을 장 목록에서 찾아 고치기.)' : pr.user;
        return RA.callAI({ provider: aiProv(), model: $('aiModel').value.trim(), key: aiKey(), system: pr.system, user: user, images: imgs, maxTokens: pr.maxTokens, timeoutMs: 150000 }).then(function (r) {
            ai.busy = false; $('aiGo').disabled = false; $('aiFix').disabled = false; $('aiApply').disabled = false;
            if (st.exp !== exp || st.stage !== stage) { $('aiMsg').textContent = '실험·단계를 바꿔서 이 답은 버림.'; return; }
            if (!r.ok) { $('aiMsg').textContent = '⚠ ' + r.error; return; }
            var p = LA.parseReply(r.text);
            if (!p.ok) { $('aiMsg').textContent = '⚠ ' + p.error; return; }
            var res = LA.applyPlan(win, p.slides);
            var after = list.slice(0, w.from).concat(res.list, list.slice(w.to));
            var offset = list.slice(0, w.from).filter(function (e) { return !e.hide; }).length;
            ai.plan = { exp: exp, stage: stage, sel: sel, scope: scope, req: req, w: w, list: after, rows: res.rows, notes: res.notes, summary: p.summary, offset: offset,
                problems: LA.check(after, otherAsks(list), res.touched) };
            ai.pick = 0; $('aiMsg').textContent = '';
            aiDrawResult();
        });
    }
    $('aiGo').addEventListener('click', function () { aiAsk(); });

    // ---------- 📷 화면 사진 (2026-12-16 선생님 "편집기 ai 프롬프트에 사진 캡쳐해서 붙여넣을 수 있어?") ----------
    // 💬 AI 채팅(js/edit-chat.js)과 같게: Ctrl+V 붙여넣기 · 파일 고르기, 4장까지, 긴 변 1280px JPEG 로 줄여 AI 에게만 (저장하지 않음)
    ai.imgs = [];
    function aiThumbs() {
        var box = $('aiThumbs'); box.textContent = '';
        ai.imgs.forEach(function (im, i) {
            // 사진 전체가 단추(64px): 누르면 뺌 — 작은 ✕ 단추 대신 (단추 44px 규칙)
            var b = document.createElement('button'), img = document.createElement('img'), x = document.createElement('span');
            b.type = 'button'; b.className = 'le-thumb'; b.dataset.rm = String(i); b.title = '누르면 이 사진을 뺌'; b.setAttribute('aria-label', '붙인 사진 ' + (i + 1) + ' 빼기');
            img.src = im.url; img.alt = ''; x.textContent = '✕'; x.setAttribute('aria-hidden', 'true');
            b.appendChild(img); b.appendChild(x); box.appendChild(b);
        });
    }
    function aiShrink(file) {
        return new Promise(function (res, rej) {
            var url = URL.createObjectURL(file), img = new Image();
            img.onload = function () {
                var k = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
                c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
                c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
                var du = c.toDataURL('image/jpeg', 0.85);
                res({ mime: 'image/jpeg', data: du.slice(du.indexOf(',') + 1), url: du });
            };
            img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('img')); };
            img.src = url;
        });
    }
    function aiAddFiles(files) {
        var list = Array.prototype.slice.call(files || []);
        if (list.length && ai.imgs.length >= 4) { $('aiMsg').textContent = '사진은 4장까지임.'; return; }
        list.slice(0, 4 - ai.imgs.length).forEach(function (f) {
            if (!/^image\/(png|jpeg|webp)$/.test(f.type) || f.size > 15e6) { $('aiMsg').textContent = '⚠ PNG·JPEG·WebP 사진만 붙일 수 있음.'; return; }
            aiShrink(f).then(function (im) { if (ai.imgs.length < 4) { ai.imgs.push(im); aiThumbs(); } }, function () { $('aiMsg').textContent = '⚠ 사진을 읽지 못함.'; });
        });
    }
    $('aiPhoto').addEventListener('click', function () { $('aiPhotoIn').click(); });
    $('aiPhotoIn').addEventListener('change', function () { aiAddFiles($('aiPhotoIn').files); $('aiPhotoIn').value = ''; });
    $('aiReq').addEventListener('paste', function (e) {
        var fs = Array.prototype.filter.call((e.clipboardData && e.clipboardData.files) || [], function (f) { return /^image\//.test(f.type); });
        if (fs.length) { e.preventDefault(); aiAddFiles(fs); }
    });
    $('aiThumbs').addEventListener('click', function (e) { var b = e.target.closest('[data-rm]'); if (b) { ai.imgs.splice(Number(b.dataset.rm), 1); aiThumbs(); } });
    $('aiFix').addEventListener('click', function () { if (ai.plan) { $('aiReq').value = LA.fixRequest(ai.plan.req, ai.plan.problems); aiAsk(); } });

    var TYPE = { edit: '✏️ 고침', same: '그대로', 'new': '➕ 새 장', hide: '🙈 숨김', remove: '🗑 지움' };
    function fieldShow(f, v) {
        if (v == null || v === '') return '<span class="note">(없음)</span>';
        if (f === 'vars') return esc('바꿀 것: ' + v.change + ' / 같게: ' + (v.keep || []).join(', ') + ' / 잴 것: ' + v.measure);
        if (f === 'resp') return esc(v.type === 'pick' ? '고르기: ' + (v.choices || []).map(function (c, i) { return (i === v.answer ? '✅' : '') + c; }).join(' · ') : '짧은 글');
        if (f === 'title' || f === 'kind') return esc(f === 'kind' ? (LS.KINDS[v] || v) : v);
        return LS.sanitize(v);
    }
    function aiDrawResult() {
        var P = ai.plan;
        aiShow('res');
        $('aiSummary').textContent = '🤖 ' + (P.summary || '고친 안임.');
        var bad = P.problems, notes = P.notes;
        $('aiChecks').innerHTML = (bad.length ? '<p class="le-bad">⚠ 규칙 점검: ' + bad.length + '곳이 걸림 (적용은 할 수 있음)</p><ul>' + bad.map(function (p) { return '<li>' + esc(stageName(P.stage)) + ' ' + p.at + '번 장 — ' + esc(p.msg) + '</li>'; }).join('') + '</ul>'
            : '<p class="le-good">✅ 규칙 점검 통과 — 한 장 80자 안 · 풀이 80자 안 · 같은 물음 없음</p>') +
            (notes.length ? '<ul class="note">' + notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul>' : '');
        $('aiFix').hidden = !bad.length;
        var changed = P.rows.filter(function (r) { return r.type !== 'same'; }).length;
        $('aiDiff').innerHTML = P.rows.map(function (r, i) {
            var no = r.after ? (P.offset + r.at) + '번' : '(원래 ' + (P.offset + r.n) + '번)';
            var h = '<li class="le-dcard t-' + r.type + (i === ai.pick ? ' on' : '') + '"><button type="button" class="le-dhead" data-row="' + i + '" aria-pressed="' + (i === ai.pick) + '">' +
                '<span class="le-tag">' + TYPE[r.type] + '</span> <b>' + no + '</b> ' + esc((r.after || r.before).title) + (r.moved ? ' <small class="note">↕ 자리 옮김</small>' : '') + '</button>';
            if (r.type === 'edit') h += r.fields.map(function (f) { return '<div class="le-dfield"><small>' + esc(LA.NAMES[f] || f) + '</small><div class="le-del">' + fieldShow(f, r.before[f]) + '</div><div class="le-ins">' + fieldShow(f, r.after[f]) + '</div></div>'; }).join('');
            if (r.type === 'new') h += ['body', 'ask', 'reveal', 'note', 'resp'].filter(function (f) { return r.after[f]; }).map(function (f) { return '<div class="le-dfield"><small>' + esc(LA.NAMES[f]) + '</small><div class="le-ins">' + fieldShow(f, r.after[f]) + '</div></div>'; }).join('');
            if (r.type === 'hide') h += '<p class="note">기본 장이라 지우지 않고 숨기기 (👁 로 다시 보이게 할 수 있음).</p>';
            return h + '</li>';
        }).join('') + (changed ? '' : '<li class="note">바뀐 곳이 없음. 부탁을 고쳐 다시 해 보기.</li>');
        $('aiApply').disabled = !changed;
        aiPreview();
        $('aiApply').focus();
    }
    $('aiDiff').addEventListener('click', function (ev) { var b = ev.target.closest('[data-row]'); if (!b) return; ai.pick = Number(b.dataset.row); aiDrawResult(); });
    var aiFrame = null;
    function aiPreview() {
        var P = ai.plan, r = P.rows[ai.pick], box = $('aiPrevBox'), fr = $('aiPrevFrame');
        var w = box.clientWidth || 480, sc = w / 1280;
        fr.style.width = '1280px'; fr.style.height = '720px'; fr.style.transform = 'scale(' + sc + ')'; box.style.height = Math.round(720 * sc) + 'px';
        if (!aiFrame) aiFrame = new Promise(function (res) {
            fr.addEventListener('load', function () { res(fr.contentDocument); }, { once: true });
            fr.srcdoc = '<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"><link rel="stylesheet" href="../css/lab-base.css"><link rel="stylesheet" href="../css/lesson-slides.css">' +
                '<style>html,body{margin:0;height:100%;background:var(--c-bg)}body{padding:2vh;box-sizing:border-box}#deck{height:100%}</style></head><body><div id="deck" class="ls-deck"></div></body></html>';
        });
        aiFrame.then(function (d) {
            var deck = d.getElementById('deck'), visible = P.list.filter(function (x) { return !x.hide; });
            var e = r && r.after ? visible[P.offset + r.at - 1] : null;
            $('aiPrevNo').textContent = e ? (P.offset + r.at) + '번 장' + (LS.plain(val(e, 'reveal')) ? ' · 풀이까지' : '') : '숨기거나 지운 장';
            if (!e) { deck.innerHTML = '<p class="ls-wait">🙈 발표 보기에 나오지 않음</p>'; return; }
            var slide = LS.imgSlide(LS.entrySlide(e), st.imgs);
            deck.innerHTML = LS.render(slide, !!slide.reveal, { i: visible.indexOf(e), n: visible.length, stageName: stageName(P.stage) });
            LS.fit(deck);
        });
    }
    $('aiApply').addEventListener('click', function () {
        var P = ai.plan; if (!P || st.exp !== P.exp) return;
        ai.undo = { exp: P.exp, stage: P.stage, sel: P.sel, list: LA.cloneList(st.stages[P.stage]) };
        st.stages[P.stage] = P.list;
        if (st.stage !== P.stage) st.stage = P.stage;
        var first = P.rows.filter(function (r) { return r.type !== 'same' && r.after; })[0];
        st.sel = first ? P.list.indexOf(P.list.filter(function (x) { return !x.hide; })[P.offset + first.at - 1]) : Math.min(P.sel, P.list.length - 1);
        if (st.sel < 0) st.sel = 0;
        ai.plan = null;
        setDirty(true); drawStages(); drawList(); drawForm(); preview();
        $('btnAIUndo').hidden = false;
        $('saveMsg').textContent = '🤖 AI 가 고친 안을 넣음. 미리보기로 확인하고 💾 저장해야 남음.';
        aiClose();
    });
    $('btnAIUndo').addEventListener('click', function () {
        var U = ai.undo; if (!U || U.exp !== st.exp) { $('btnAIUndo').hidden = true; return; }
        st.stages[U.stage] = U.list; st.stage = U.stage; st.sel = Math.min(U.sel, U.list.length - 1);
        ai.undo = null; $('btnAIUndo').hidden = true;
        setDirty(true); drawStages(); drawList(); drawForm(); preview();
        $('saveMsg').textContent = '↶ AI 가 고치기 전으로 되돌림.';
    });

    // ---------- 저장·되돌리기 ----------
    $('btnSave').addEventListener('click', function () {
        if (!st.exp) return;
        var edit = LS.toEdit(st.exp, st.stages);
        $('saveMsg').textContent = '⏳ 저장하는 중…';
        $('btnSave').disabled = true;
        call({ action: 'lessonEditSave', exp: st.exp, edit: edit }).then(function (r) {
            $('btnSave').disabled = false;
            if (r && r.ok) { setDirty(false); st.edits[st.exp] = true; $('saveMsg').textContent = '✅ 내 계정에 저장함. 이 실험으로 만든 내 수업의 🎬 발표 보기에 바로 쓰임 (열려 있으면 발표 보기를 다시 열기).'; }
            else $('saveMsg').textContent = '⚠ 저장하지 못함: ' + ((r && r.error) || '');
        });
    });
    $('btnReset').addEventListener('click', async function () {
        if (!st.exp || !await LabKit.confirm('이 실험의 고친 자료를 모두 지우고 기본 자료로 되돌릴까?', { text: '되돌린 뒤에는 다시 살릴 수 없음.', ok: '기본 자료로 되돌리기', danger: true })) return;
        $('saveMsg').textContent = '⏳ 되돌리는 중…';
        call({ action: 'lessonEditReset', exp: st.exp }).then(function (r) {
            if (r && r.ok) { delete st.edits[st.exp]; st.dirty = false; openExp(st.exp, '↩ 기본 자료로 되돌림.'); }
            else $('saveMsg').textContent = '⚠ 되돌리지 못함: ' + ((r && r.error) || '');
        });
    });
    // ---------- 🔍 수업 흐름 점검 (2026-12-21 선생님 "웹페이지에 봇을 만들어서 확인") ----------
    // 팝업 안에 projects/lesson-flow.html: 지금 고치고 있는 자료(저장 전 포함)로 개발자 모드 전자칠판 + 진짜 학생 노트북 · 폰을 나란히 넘기며 규칙 점검.
    // 편집은 노트북 · 24인치 모니터에서만 (2026-12-15 사용자) → 폭 1000px 아래 · 폰에서는 단추를 숨김
    function flowWide() { return window.innerWidth >= 1000 && !(window.LabUI && LabUI.device && LabUI.device() === 'phone'); }
    function flowBtn() { $('btnFlow').hidden = !flowWide(); }
    window.addEventListener('resize', flowBtn); flowBtn();
    // 지금 편집 중인 장들 → 발표 보기가 그릴 자료 (숨긴 장 빼고, 내가 바꾼 그림은 data URL 로). flowAt = 이 화면의 [단계, 목록 자리] — '✏ 이 장 고치기' 가 돌아올 곳
    function flowDef() {
        var out = { title: (st.def && st.def.title) || '', stages: {}, edited: true };
        st.keys.forEach(function (k) {
            var list = [];
            st.stages[k].forEach(function (e, i) {
                var sl = LS.entrySlide(e); if (!sl) return;
                sl = LS.imgSlide(sl, st.imgs);
                var c = {}; Object.keys(sl).forEach(function (f) { c[f] = sl[f]; }); c.flowAt = [k, i];
                list.push(c);
            });
            if (list.length) out.stages[k] = list;
        });
        return out;
    }
    var flowPop = null;
    $('btnFlow').addEventListener('click', function () {
        if (!st.exp || !window.LabKit) return;
        window.LAB_FLOW_DEF = { exp: st.exp, def: flowDef() };
        var fr = document.createElement('iframe');
        fr.className = 'le-flowframe'; fr.title = '수업 흐름 점검';
        fr.src = 'lesson-flow.html#exp=' + st.exp;
        flowPop = LabKit.popup({ label: '수업 흐름 점검', body: fr });
        if (flowPop.el) flowPop.el.classList.add('le-flowpop');
        flowPop.then(function () { flowPop = null; fr.src = 'about:blank'; });
    });
    window.LessonFlowHost = {
        close: function () { if (flowPop) flowPop.close(null); },
        // 💬 코멘트 저장 · 읽기 · PC 연결: 점검 화면은 개발자 모드라 이 화면(로그인한 선생님)이 대신 부름 (js/lesson-flow-notes.js)
        notes: function (b) { return /^flow(Note|Pc)[A-Z][a-z]+$/.test(String(b && b.action)) ? call(b) : Promise.resolve({ ok: false, error: '알 수 없는 요청임' }); },
        // 이 실험을 선생님이 따로 고쳐 쓰는지 (저장소의 설명 장을 고쳐도 선생님 수업에는 안 보일 수 있음)
        own: function () { return !!(st.edits && st.edits[st.exp]) || !!st.dirty; },
        // 걸린 장 → 그 단계 탭의 그 장을 고르고 팝업을 닫음
        edit: function (o) {
            if (flowPop) flowPop.close(null);
            if (!o || !st.stages[o.stage]) return;
            var i = Number(o.index);
            if (!(st.stages[o.stage][i])) i = 0;
            pickStage(o.stage, i);
            notice('✏ ' + stageName(o.stage) + ' ' + (st.stages[o.stage].slice(0, i + 1).filter(function (e) { return !e.hide; }).length) + '번 장을 고름');
        }
    };
})();
