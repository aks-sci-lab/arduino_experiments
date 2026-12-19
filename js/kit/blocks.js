// 공통 부품: 기본 블록 (리빌딩 2단계 ⑤, 2026-12-16) — 모양은 css/kit.css, 쓰는 법은 docs/kit.md
//
// 실험 틀(js/kit/frame.js) 안에 놓는 블록 가운데 여러 실험이 똑같이 쓰는 것 아홉 가지. js/kit/frame.js 다음에 불러온다.
//   data-block   이름               종류          설 자리   하는 일
//   look         먼저 보기 그림      뺄 수 있는     왼쪽     페이지에 적은 그림 · 글 그대로
//   ask          물음 칸            더할 수 있는   왼쪽     보고서 항목 한 칸을 그 자리에서 씀 (data-sec = 보고서 항목, 없으면 이름표)
//   vars         변인 카드          꼭 있는        왼쪽     바꿀 것 · 같게 둘 것 · 예상 (data-sec, 없으면 design)
//   compare      예상과 결과 견주기  뺄 수 있는     길게     변인 카드의 예상과 결과를 나란히 (data-sec, 없으면 design)
//   report       보고서 항목        꼭 있는        길게     보고서 쓰기 · AI 피드백 (7. 결론에 하나)
//   runs         회차 목록          꼭 있는        길게     저장한 회차 카드 줄 (LabKit.runs)
//   graph        그래프 칸          더할 수 있는   오른쪽    공통 그래프 (LabChart)
//   table        측정 표            꼭 있는        길게     조건별 평균처럼 줄과 칸이 있는 표
//   check        우리 조 점검        뺄 수 있는     왼쪽     ✅ ⚠ 로 짚어 주는 목록
// 글을 쓰는 블록 넷(ask · vars · compare · report)은 자리만 잡는다 — 안은 보고서 부품(js/report-ai.js)이 채운다.
// 값이 바뀌는 블록 넷은 틀이 돌려준 것에서 꺼내 쓴다:
//   var lab = LabKit.frame({ exp: 'vrocket', blocks: { runs: { title: '저장한 회차', card: 회차 => ({ … }) } }, … });
//   lab.block('runs').part.set(회차들);                                    // LabKit.runs 가 돌려주는 것 그대로
//   lab.block('graph').part.draw({ x: { label: '…' }, y: { label: '…' }, series: [ … ] });   // LabChart.draw 의 spec 그대로
//   lab.block('means').part.set({ columns: [{ label: '조건', key: 'label', head: true }, { label: '평균 (s)', get: 줄 => 줄.mean, num: true }],
//                                 rows: 줄들, empty: '회차를 저장하면 같은 조건끼리 묶여요.', flag: 줄 => 줄.mixed ? 'warn' : '' });
//   lab.block('control').part.set([{ state: 'ok', text: LabKit.rich('바꿀 것(조작 변인): **물의 온도**') }, { state: 'warn', text: '조건 하나만 쟀어요' }]);
// 칸 · 줄에 넣는 글은 글자 그대로 들어간다(HTML 로 읽지 않음). 굵게 할 곳은 LabKit.rich('보통 **굵게** 보통').
(function (root, factory) {
    var kit = factory(root);
    if (typeof module === 'object' && module.exports) module.exports = kit;
    if (root) root.LabKit = Object.assign(root.LabKit || {}, kit);
})(typeof window !== 'undefined' ? window : null, function (win) {
    'use strict';
    var doc = win ? win.document : null;
    var Frame = win && win.LabKit && win.LabKit.block ? win.LabKit : (typeof require === 'function' && typeof module === 'object' ? require('./frame.js') : null);

    // ---- 계산만 하는 것 (브라우저 없이도 시험) ----
    var STATES = ['ok', 'warn', 'bad', 'info'];
    // '보통 **굵게** 보통' → [{ text: '보통 ' }, { text: '굵게', bold: true }, { text: ' 보통' }]. 짝이 안 맞는 ** 는 글자 그대로
    function richParts(text) {
        var s = String(text == null ? '' : text), out = [], re = /\*\*([^*]+)\*\*/g, at = 0, m;
        while ((m = re.exec(s))) {
            if (m.index > at) out.push({ text: s.slice(at, m.index) });
            out.push({ text: m[1], bold: true });
            at = m.index + m[0].length;
        }
        if (at < s.length) out.push({ text: s.slice(at) });
        return out;
    }
    // 표 설정 → 그릴 것. 칸 값은 get(줄, i) 또는 줄[key]. 값이 없으면(null · NaN) '–'
    function tableModel(m) {
        m = m || {};
        var cols = (m.columns || []).filter(Boolean).map(function (c) {
            return { label: String(c.label == null ? '' : c.label), get: typeof c.get === 'function' ? c.get : null, key: c.key == null ? null : c.key, num: !!c.num, head: !!c.head };
        });
        var rows = (m.rows || []).map(function (r, i) {
            var flag = '';
            try { flag = typeof m.flag === 'function' ? String(m.flag(r, i) || '') : ''; } catch (e) { flag = ''; }
            return {
                flag: STATES.indexOf(flag) >= 0 ? flag : '',
                cells: cols.map(function (c) {
                    var v;
                    try { v = c.get ? c.get(r, i) : r == null || c.key == null ? null : r[c.key]; } catch (e) { v = null; }
                    return v == null || (typeof v === 'number' && !isFinite(v)) ? '–' : v;
                })
            };
        });
        return { head: cols.map(function (c) { return c.label; }), cols: cols, rows: rows, empty: String(m.empty == null ? '아직 값이 없어요.' : m.empty), label: String(m.label || '') };
    }
    // 점검 목록 → [{ state, text, note }]. ['ok', '글'] 처럼 두 칸 배열도 받음
    function checkItems(items) {
        return (items || []).filter(function (x) { return x != null; }).map(function (x) {
            var o = Array.isArray(x) ? { state: x[0], text: x[1], note: x[2] } : typeof x === 'object' && !(x.nodeType) ? x : { text: x };
            return { state: STATES.indexOf(o.state) >= 0 ? o.state : 'info', text: o.text == null ? '' : o.text, note: o.note == null ? '' : o.note };
        });
    }
    // 보고서 부품이 채울 자리 이름: data-sec → 없으면 기본값
    function secOf(given, fallback) { var s = String(given || '').trim(); return /^[a-z][a-z0-9-]{0,39}$/.test(s) ? s : fallback; }

    // ---- 화면 ----
    function make(tag, cls, text) {
        var e = doc.createElement(tag);
        if (cls) e.className = cls;
        if (text != null) e.textContent = text;
        return e;
    }
    // 값(글 · 숫자 · 요소 · 그 묶음)을 el 안에 — 글은 글자 그대로
    function fill(el, v) {
        if (v == null) return el;
        if (Array.isArray(v)) { v.forEach(function (x) { fill(el, x); }); return el; }
        if (v.nodeType) { el.appendChild(v); return el; }
        el.appendChild(doc.createTextNode(String(v)));
        return el;
    }
    function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); }
    function rich(text) {
        var f = doc.createDocumentFragment();
        richParts(text).forEach(function (p) { f.appendChild(p.bold ? make('b', '', p.text) : doc.createTextNode(p.text)); });
        return f;
    }

    // 측정 표
    function tablePart(el, options) {
        var wrap = make('div', 'kit-table-wrap'), table = make('table', 'kit-table'), thead = make('thead'), tbody = make('tbody');
        table.appendChild(thead); table.appendChild(tbody); wrap.appendChild(table); el.appendChild(wrap);
        wrap.setAttribute('role', 'region'); wrap.tabIndex = 0;   // 좁은 화면에서 표만 옆으로 넘김 (키보드로도)
        var last = null;
        function set(model) {
            var m = tableModel(model); last = model;
            wrap.setAttribute('aria-label', m.label || '표');
            clear(thead); clear(tbody);
            var hr = make('tr');
            m.cols.forEach(function (c) { var th = make('th', c.num ? 'kit-num' : '', c.label); th.scope = 'col'; hr.appendChild(th); });
            thead.appendChild(hr);
            if (!m.rows.length) {
                var er = make('tr'), ec = make('td', 'kit-table-empty', m.empty);
                ec.colSpan = Math.max(1, m.cols.length); er.appendChild(ec); tbody.appendChild(er);
                return api;
            }
            m.rows.forEach(function (r) {
                var tr = make('tr');
                if (r.flag) tr.setAttribute('data-state', r.flag);
                r.cells.forEach(function (v, i) {
                    var c = m.cols[i], td = make(c.head ? 'th' : 'td', c.num ? 'kit-num' : '');
                    if (c.head) td.scope = 'row';
                    fill(td, v); tr.appendChild(td);
                });
                tbody.appendChild(tr);
            });
            return api;
        }
        var api = { el: wrap, table: table, set: set, model: function () { return last; } };
        set(options && (options.columns || options.rows) ? options : { columns: [], rows: [], empty: options && options.empty });
        return api;
    }

    // 우리 조 점검
    function checkPart(el, options) {
        var ul = make('ul', 'kit-check');
        el.appendChild(ul);
        function set(items) {
            clear(ul);
            checkItems(items).forEach(function (it) {
                var li = make('li'); li.setAttribute('data-state', it.state);
                fill(li, it.text);
                if (it.note !== '') li.appendChild(fill(make('small', 'kit-check-note'), it.note));
                ul.appendChild(li);
            });
            ul.hidden = !ul.firstChild;
            return api;
        }
        var api = { el: ul, set: set };
        set(options && options.items);
        return api;
    }

    // 그래프 칸 — 그리기는 공통 그래프(LabChart)가 함. 폭이 바뀌면 LabChart 가 스스로 다시 그림
    function graphPart(el, options) {
        if (!win.LabChart || !win.LabChart.draw) throw new Error('공통 그래프(js/lab-chart.js)를 불러오지 않았어요');
        // 그래프 위아래에 글 · 고르기 칸을 둔 카드는 그래프가 들어갈 자리를 <div data-graph-spot></div> 로 짚어 둠. 없으면 카드 맨 아래
        var box = make('div', 'kit-graph'), cv = make('canvas'), spot = el.querySelector('[data-graph-spot]');
        box.appendChild(cv); (spot || el).appendChild(box);
        var last = null;
        var api = {
            el: box, canvas: cv,
            draw: function (spec) { last = spec; return win.LabChart.draw(cv, spec); },
            spec: function () { return last; }
        };
        if (options && options.spec) api.draw(options.spec);
        return api;
    }

    function register(K) {
        K.block('look', { kind: 'optional', side: 'main', label: '먼저 보기 그림' });
        // 보고서 부품이 채울 자리 — 숨긴 블록도 자리는 잡아 둠(안 그러면 보고서 부품이 그 단계 맨 아래에 칸을 만듦)
        K.block('ask', { kind: 'extra', side: 'main', label: '물음 칸', always: true, render: function (el, ctx) { el.setAttribute('data-rai-slot', secOf(el.getAttribute('data-sec'), ctx.key)); } });
        K.block('vars', { kind: 'must', side: 'main', label: '변인 카드', always: true, render: function (el) { el.setAttribute('data-rai-slot', secOf(el.getAttribute('data-sec'), 'design')); } });
        K.block('compare', { kind: 'optional', side: 'wide', label: '예상과 결과 견주기', render: function (el) { el.setAttribute('data-rai-compare', secOf(el.getAttribute('data-sec'), 'design')); } });
        K.block('report', { kind: 'must', side: 'wide', label: '보고서 항목' });
        K.block('runs', { kind: 'must', side: 'wide', label: '회차 목록', render: function (el, ctx) {
            if (!win.LabKit || !win.LabKit.runs) throw new Error('회차 목록(js/kit/runs.js)을 불러오지 않았어요');
            return win.LabKit.runs(el, ctx.options);
        } });
        K.block('graph', { kind: 'extra', side: 'side', label: '그래프 칸', render: function (el, ctx) { return graphPart(el, ctx.options); } });
        K.block('table', { kind: 'must', side: 'wide', label: '측정 표', render: function (el, ctx) { return tablePart(el, ctx.options); } });
        K.block('check', { kind: 'optional', side: 'main', label: '우리 조 점검', render: function (el, ctx) { return checkPart(el, ctx.options); } });
    }
    if (Frame && Frame.block) register(Frame);

    return { rich: rich, _blocksCalc: { STATES: STATES, richParts: richParts, tableModel: tableModel, checkItems: checkItems, secOf: secOf } };
});
