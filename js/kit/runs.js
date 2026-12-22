// 공통 부품: 회차 목록 · CSV (리빌딩 1단계 ③, 2026-12-15) — 모양은 css/kit.css, 쓰는 법은 docs/kit.md
//
// 저장한 회차를 옆으로 넘기는 카드 줄로 보여 준다. 카드를 누르면 자세히(팝업), ⋯ 더 보기에서 CSV · 모두 지우기.
// 회차 하나 지우기는 묻지 않고 바로 지운 뒤 알림의 '↶ 되돌리기'. 모두 지우기만 한 번 묻는다(빨간 확인). js/kit/popup.js 다음에 불러온다.
//   var list = LabKit.runs(root, {
//       title: '저장한 회차',
//       empty: '아직 저장한 회차가 없어요. 위에서 재면 여기에 쌓여요.',
//       name: (회차, i) => (i + 1) + '회차',                                    // 카드 윗줄 · 팝업 제목 · 알림에 쓸 이름
//       card: (회차, i) => ({ sub: '40 °C', value: '17.90', unit: 's', flag: '⚠ 함께 바뀜' }),    // dot: 'rgb(…)' 를 더하면 값 앞에 색 점 (잰 빛의 색 등)
//       detail: (회차, i) => [['물의 온도 (조작 변인)', '40 °C'], ['발사까지 걸린 시간 (종속 변인)', '17.90 s']],
//       canDelete: 회차 => true,                                                // false 면 그 회차는 지울 수 없음 (같은 조 다른 기기 것 등)
//       onDelete: (회차, i) => 되살리는 함수,                                    // 화면이 지우고 list.set() — 되살리는 함수를 돌려주면 '↶ 되돌리기'
//       onClear: () => 되살리는 함수,
//       actions: [{ label: '⬇ CSV 저장', run: (회차, i) => { } }],              // 자세히 팝업에 더할 단추 (그 회차 하나로 하는 일 — 시간 기록 내려받기 등)
//       more: [{ label: '연습 회차 하나 넣기', run: () => { } }],                 // 더 보기에 더할 줄
//       csv: { file: 'vitamin-rocket', columns: [{ label: 'temp_C', get: 회차 => 회차.temp }], onImport: 표 => 넣은 개수 | '안 되는 까닭',
//              items: () => 내려받을 회차들 },                                    // 안 주면 목록 그대로
//       noun: '시료',                                                            // 한 줄을 부르는 말 (안 주면 '회차') — 단추 · 알림의 '이 시료 지우기', '시료 3개를 모두 지울까요?'
//   });
//   list.set(회차들)   list.open(i)   list.more()   list.destroy()
// 부품은 보여 주기만 한다 — 회차를 간직하고 저장하는 것은 화면의 일. 바뀔 때마다 list.set(회차들) 을 부른다.
// CSV 만 쓸 때: LabKit.csv.table(columns, 회차들) · make(줄들) · parse(글) → { head, rows, items } · save(파일 이름, 글) · pickFile()
(function (root, factory) {
    var kit = factory(root);
    if (typeof module === 'object' && module.exports) module.exports = kit;
    if (root) root.LabKit = Object.assign(root.LabKit || {}, kit);
})(typeof window !== 'undefined' ? window : null, function (win) {
    'use strict';
    var doc = win ? win.document : null;

    // ---- 계산만 하는 것 (브라우저 없이도 시험) ----
    // CSV 한 칸. 쉼표 · 따옴표 · 줄바꿈이 있으면 따옴표로 감싸고, = + - @ 로 시작하는 글은 표 프로그램이 수식으로 읽지 않게 ' 를 붙임(숫자는 그대로)
    function cell(v) {
        if (v == null || (typeof v === 'number' && !isFinite(v))) return '';
        var s = String(v);
        if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s) && !/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(s)) s = "'" + s;
        return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }
    // 줄들([[칸, 칸], …]) → CSV 글. 줄 끝은 \r\n (엑셀 · 한셀이 그대로 엶)
    function make(rows) {
        return (rows || []).map(function (r) { return (r || []).map(cell).join(','); }).join('\r\n') + '\r\n';
    }
    // 회차들 → CSV 글. columns = [{ label: '첫 줄 이름', get: (회차, i) => 값 } 또는 { label, key }]
    function table(columns, items) {
        var cols = columns || [];
        var rows = [cols.map(function (c) { return c.label; })];
        (items || []).forEach(function (r, i) {
            rows.push(cols.map(function (c) { return typeof c.get === 'function' ? c.get(r, i) : r == null ? '' : r[c.key == null ? c.label : c.key]; }));
        });
        return make(rows);
    }
    // CSV 글 → { head: 첫 줄, rows: 나머지 줄들, items: 첫 줄 이름으로 묶은 것 }. 빈 줄은 건너뜀. 값은 모두 글 — 숫자로 바꾸는 것은 화면의 일
    function parse(text) {
        var s = String(text == null ? '' : text).replace(/^﻿/, ''), all = [], row = [], cur = '', q = false, had = false, i, ch;
        function endCell() {
            row.push(/^'[=+\-@]/.test(cur) ? cur.slice(1) : cur);   // 내려받을 때 붙인 ' 를 뗌
            cur = ''; had = false;
        }
        function endRow() {
            endCell();
            if (row.length > 1 || row[0].trim() !== '') all.push(row);
            row = [];
        }
        for (i = 0; i < s.length; i++) {
            ch = s[i];
            if (q) {
                if (ch === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else q = false; }
                else cur += ch;
            } else if (ch === '"' && cur === '') { q = true; had = true; }
            else if (ch === ',') endCell();
            else if (ch === '\n') endRow();
            else if (ch === '\r') { if (s[i + 1] === '\n') i++; endRow(); }
            else cur += ch;
        }
        if (cur !== '' || row.length || had) endRow();
        var head = (all.shift() || []).map(function (h) { return h.trim(); });
        return {
            head: head, rows: all,
            items: all.map(function (r) { var o = {}; head.forEach(function (h, k) { if (h !== '') o[h] = r[k] == null ? '' : r[k]; }); return o; }),
        };
    }
    // 파일 이름에 쓸 수 없는 글자를 빼고 .csv 를 붙임
    function fileName(base) {
        var s = String(base == null ? '' : base).replace(/\.csv$/i, '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim();
        return (s || 'data').slice(0, 80) + '.csv';
    }
    // 조사 고르기: 받침이 있으면 a('을'), 없으면 b('를'). 숫자는 읽는 소리로, 알 수 없는 글자는 'a(b)'
    function josa(word, a, b) {
        var s = String(word == null ? '' : word).trim(), ch = s.charAt(s.length - 1), code = ch.charCodeAt(0);
        if (code >= 0xAC00 && code <= 0xD7A3) return (code - 0xAC00) % 28 ? a : b;
        if (/[0-9]/.test(ch)) return '013678'.indexOf(ch) >= 0 ? a : b;   // 영 일 삼 육 칠 팔 = 받침 있음
        return a + '(' + b + ')';
    }
    // 카드에 보일 것: 글 · 숫자만 줘도, { sub, value, unit, flag, dot } 로 줘도 같은 모양으로 (dot = 값 앞에 찍을 점의 색)
    function cardOf(c) {
        if (c == null) c = '';
        if (typeof c !== 'object') return { sub: '', value: String(c), unit: '', flag: '', dot: '' };
        var t = function (v) { return v == null ? '' : String(v); };
        return { sub: t(c.sub), value: t(c.value), unit: t(c.unit), flag: t(c.flag), dot: t(c.dot) };
    }
    // 자세히 줄: [이름, 값] 으로 줘도, { label, value } 로 줘도
    function factsOf(list) {
        return (list || []).filter(function (x) { return x != null; }).map(function (x) {
            var l = Array.isArray(x) ? x[0] : x.label, v = Array.isArray(x) ? x[1] : x.value;
            return { label: l == null ? '' : String(l), value: v == null ? '' : String(v) };
        }).filter(function (x) { return x.label !== '' || x.value !== ''; });
    }

    // ---- 화면: 파일 ----
    function needDoc() { if (!doc || !doc.body) throw new Error('LabKit: 화면이 준비된 뒤에 불러 주세요'); }
    // 글을 파일로 내려받음 (엑셀이 한글을 바로 읽게 맨 앞에 BOM)
    function save(name, text) {
        needDoc();
        var a = doc.createElement('a'), url = win.URL.createObjectURL(new win.Blob(['﻿' + String(text == null ? '' : text).replace(/^﻿/, '')], { type: 'text/csv;charset=utf-8' }));
        a.href = url; a.download = fileName(name); a.style.display = 'none';
        doc.body.appendChild(a); a.click(); a.parentNode.removeChild(a);
        win.setTimeout(function () { win.URL.revokeObjectURL(url); }, 4000);
        return a.download;
    }
    // 파일 고르기 창을 열어 글을 읽음 → Promise<{ name, text } | null> (고르지 않고 닫으면 null)
    function pickFile(accept) {
        needDoc();
        return new Promise(function (done) {
            var input = doc.createElement('input'), ended = false;
            function end(v) { if (ended) return; ended = true; if (input.parentNode) input.parentNode.removeChild(input); done(v); }
            input.type = 'file'; input.accept = accept || '.csv,text/csv'; input.className = 'kit-file'; input.setAttribute('aria-hidden', 'true'); input.tabIndex = -1;
            input.addEventListener('change', function () {
                var f = input.files && input.files[0];
                if (!f) { end(null); return; }
                var fr = new win.FileReader();
                fr.onload = function () { end({ name: f.name, text: String(fr.result || '') }); };
                fr.onerror = function () { end(null); };
                fr.readAsText(f);
            });
            input.addEventListener('cancel', function () { end(null); });
            doc.body.appendChild(input);   // 아이폰은 화면에 붙어 있어야 창이 열림
            input.click();
        });
    }

    // ---- 화면: 회차 목록 ----
    function el(tag, cls, text) { var e = doc.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
    function reduced() { try { return win.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }

    function runs(root, o) {
        needDoc();
        o = o || {};
        if (!root) throw new Error('LabKit.runs: 목록을 넣을 곳(root)을 주세요');
        var K = win.LabKit || {};
        if (typeof K.popup !== 'function' || typeof K.notice !== 'function') throw new Error('LabKit.runs: js/kit/popup.js 를 먼저 불러 주세요');
        var noun = String(o.noun || '회차');   // 한 줄을 부르는 말: 회차(기본) · 시료 …
        var title = o.title || '저장한 ' + noun, items = [], alive = true, filled = false;
        var api = { set: set, open: open, more: more, destroy: destroy, items: function () { return items.slice(); } };

        var head = el('div', 'kit-runs-head'), h = el('div', 'kit-runs-title'), count = el('span', 'kit-runs-count');
        var moreBtn = el('button', 'kit-runs-more'), strip = el('ul', 'kit-runs-strip'), empty = el('p', 'kit-runs-empty', o.empty || '아직 저장한 ' + noun + josa(noun, '이', '가') + ' 없어요.');
        h.setAttribute('role', 'heading'); h.setAttribute('aria-level', String(o.level || 3));
        h.appendChild(doc.createTextNode(title)); h.appendChild(count);
        moreBtn.type = 'button'; moreBtn.setAttribute('aria-label', title + ' 더 보기'); moreBtn.setAttribute('aria-haspopup', 'dialog');
        strip.setAttribute('aria-label', title);
        head.appendChild(h); head.appendChild(moreBtn);
        root.classList.add('kit-runs');
        root.appendChild(head); root.appendChild(strip); root.appendChild(empty);

        function nameOf(r, i) { var n = typeof o.name === 'function' ? o.name(r, i) : ''; return String(n || (o.noun ? noun + ' ' + (i + 1) : (i + 1) + '회차')); }
        function canDelete(r) { return typeof o.onDelete === 'function' && (typeof o.canDelete !== 'function' || o.canDelete(r) !== false); }
        // CSV 에 담을 회차: 보통은 목록 그대로. csv.items 를 주면 그것만 (같은 조 다른 기기에서 받은 회차는 빼는 등)
        function csvItems() { var c = o.csv || {}, l = typeof c.items === 'function' ? c.items() : items; return Array.isArray(l) ? l : []; }
        function menuItems() {
            var list = (o.more || []).map(function (m, k) { return { label: m.label, detail: m.detail, value: 'x' + k, disabled: !!m.disabled }; });
            var c = o.csv || {};
            if (typeof c.onImport === 'function') list.push({ label: 'CSV 파일 불러오기', value: 'in' });
            if (c.columns) list.push({ label: 'CSV 파일로 내려받기', value: 'out', disabled: !csvItems().length });
            if (typeof o.onClear === 'function') list.push({ label: noun + ' 모두 지우기', value: 'clear', danger: true, disabled: !items.some(canDelete) });
            return list;
        }

        function draw(grew) {
            var keep = strip.scrollLeft, was = strip.children.length;
            while (strip.firstChild) strip.removeChild(strip.firstChild);
            items.forEach(function (r, i) {
                var c = cardOf(typeof o.card === 'function' ? o.card(r, i) : ''), name = nameOf(r, i);
                var li = el('li'), b = el('button', 'kit-run'), val = el('span', 'kit-run-val', c.value);
                b.type = 'button'; b.setAttribute('data-i', String(i)); b.setAttribute('aria-haspopup', 'dialog');
                b.appendChild(el('span', 'kit-run-top', name + (c.sub ? ' · ' + c.sub : '')));
                if (c.dot) { var dot = el('span', 'kit-run-dot'); dot.style.background = c.dot; dot.setAttribute('aria-hidden', 'true'); val.insertBefore(dot, val.firstChild); }
                if (c.unit) { val.appendChild(doc.createTextNode(' ')); val.appendChild(el('small', '', c.unit)); }
                b.appendChild(val);
                if (c.flag) b.appendChild(el('span', 'kit-run-flag', c.flag));
                if (grew && i >= was) b.classList.add('is-new');
                li.appendChild(b); strip.appendChild(li);
            });
            count.textContent = items.length ? items.length + '개 · 누르면 자세히' : '';
            strip.hidden = !items.length; empty.hidden = !!items.length;
            moreBtn.hidden = !menuItems().length;
            if (grew) {   // 새 회차가 보이게 끝으로
                if (typeof strip.scrollTo === 'function' && !reduced()) strip.scrollTo({ left: strip.scrollWidth, behavior: 'smooth' });
                else strip.scrollLeft = strip.scrollWidth;
            } else strip.scrollLeft = keep;
        }
        // 회차들을 다시 그림. 전보다 늘었으면 새 카드를 잠깐 물들이고 끝으로 밀어 보여 줌 (처음 채울 때는 조용히)
        function set(list) {
            if (!alive) return api;
            var n = items.length;
            items = (list || []).slice();
            draw(filled && items.length > n);
            filled = true;
            return api;
        }

        // 회차 하나 자세히: 값 표 + 이 회차 지우기
        function open(i) {
            var r = items[i];
            if (!alive || r == null) return null;
            var name = nameOf(r, i), facts = factsOf(typeof o.detail === 'function' ? o.detail(r, i) : []), body = null;
            if (facts.length) {
                body = el('dl', 'kit-facts');
                facts.forEach(function (f) { body.appendChild(el('dt', '', f.label)); body.appendChild(el('dd', '', f.value)); });
            }
            // 단추 줄: (이 회차 지우기) · 화면이 더한 단추(o.actions) · 닫기 ('회차'는 o.noun 으로 바뀜)
            var extra = (o.actions || []).filter(function (a) { return a && a.label && typeof a.run === 'function'; });
            var actions = extra.map(function (a, k) { return { label: String(a.label), value: 'x' + k }; });
            if (canDelete(r)) actions.unshift({ label: '이 ' + noun + ' 지우기', value: 'del' });
            actions.push({ label: '닫기', value: null, kind: 'primary' });
            var p = K.popup({ title: name, body: body, actions: actions });
            p.then(function (v) {
                if (v == null || !alive) return;
                var at = items.indexOf(r);
                if (at < 0) return;
                if (v !== 'del') { var x = extra[Number(String(v).slice(1))]; if (x) x.run(r, at); return; }
                var undo = o.onDelete(r, at);
                if (undo === false) return;
                K.notice(name + josa(name, '을', '를') + ' 지웠어요', typeof undo === 'function' ? { undo: undo } : {});
                // 누른 카드가 사라졌으니 초점은 그 자리의 카드(없으면 더 보기)로
                var next = strip.querySelectorAll('.kit-run')[Math.min(at, items.length - 1)] || (moreBtn.hidden ? null : moreBtn);
                if (next) { try { next.focus({ preventScroll: true }); } catch (e) { /* 없음 */ } }
            });
            return p;
        }
        function importCsv() {
            return pickFile().then(function (f) {
                if (!f || !alive) return;
                var res = o.csv.onImport(parse(f.text), f.name), undo = null;
                if (res && typeof res === 'object') { undo = res.undo; res = res.count; }
                if (typeof res === 'string' && res) K.notice(res, { kind: 'warn' });
                else if (res > 0) K.notice('CSV 파일에서 ' + noun + ' ' + res + '개를 넣었어요', typeof undo === 'function' ? { undo: undo } : {});
                else K.notice('넣을 ' + noun + josa(noun, '이', '가') + ' 없어요. 이 실험에서 내려받은 CSV 파일인지 봐 주세요', { kind: 'warn' });
            });
        }
        // ⋯ 더 보기: 화면이 더한 줄 · CSV · 모두 지우기
        function more() {
            if (!alive) return null;
            var list = menuItems();
            if (!list.length) return null;
            var p = K.pick(title + ' 더 보기', list);
            p.then(function (v) {
                if (v == null || !alive) return;
                if (v === 'in') importCsv();
                else if (v === 'out') { save(o.csv.file || title, table(o.csv.columns, csvItems())); K.notice('CSV 파일로 내려받았어요'); }
                else if (v === 'clear') {
                    // 모두 지우기는 한 번 묻는다 — 하나 지우기와 달리 잘못 누르면 잃는 것이 많고, 되돌리기 알림은 몇 초 뒤 사라짐
                    var can = items.filter(canDelete).length;
                    K.confirm(noun + ' ' + can + '개를 모두 지울까요?', { text: '지운 뒤에는 되돌리기 단추가 잠깐만 보여요.', ok: '모두 지우기', danger: true }).then(function (yes) {
                        if (!yes || !alive) return;
                        var n = items.length, undo = o.onClear();
                        if (undo === false) return;
                        K.notice(noun + ' ' + (n - items.length || n) + '개를 모두 지웠어요', typeof undo === 'function' ? { undo: undo } : {});
                    });
                } else { var m = (o.more || [])[Number(String(v).slice(1))]; if (m && typeof m.run === 'function') m.run(); }
            });
            return p;
        }

        function onClick(ev) {
            var b = ev.target.closest ? ev.target.closest('.kit-run') : null;
            if (b && strip.contains(b)) open(Number(b.getAttribute('data-i')));
        }
        function destroy() {
            if (!alive) return;
            alive = false;
            strip.removeEventListener('click', onClick); moreBtn.removeEventListener('click', more);
            [head, strip, empty].forEach(function (n) { if (n.parentNode === root) root.removeChild(n); });
            root.classList.remove('kit-runs');
        }

        strip.addEventListener('click', onClick);
        moreBtn.addEventListener('click', more);
        if (o.items) set(o.items); else draw(false);
        return api;
    }

    return {
        runs: runs,
        csv: { cell: cell, make: make, table: table, parse: parse, fileName: fileName, save: save, pickFile: pickFile },
        _runsCalc: { josa: josa, cardOf: cardOf, factsOf: factsOf },
    };
});
