// 공통 부품: 실험 틀 · 블록 (리빌딩 2단계 ③ ④, 2026-12-16) — 모양은 css/kit.css, 쓰는 법은 docs/kit.md
//
// 보고서 실험 페이지의 뼈대(머리 한 줄 · 단계 탭 · 이전/다음 단추 · 두 칸 배치)를 틀이 그린다.
// 페이지에는 그 실험만의 내용을 일곱 단계 안에 '블록'으로 적는다. 블록마다 바뀌지 않는 이름표(data-key)를 붙인다.
//   <main data-lab="vrocket">
//       <h1>🚀 발포 비타민 로켓</h1>                                       (없으면 실험 목록의 그림 글자 + 이름)
//       <p data-slot="bar">…</p>                                          (머리 아래 띠 자리에 둘 안내. data-slot = status · seat · bar, 없어도 됨)
//       <section data-step="purpose">
//           <div class="card" data-block="text" data-key="look">…</div>
//           <div class="card" data-block="text" data-key="ask">…</div>
//       </section>
//       … purpose · theory · materials · procedure · data · result · conclusion 일곱 단계 모두
//   </main>
//   var lab = LabKit.frame({
//       exp: 'vrocket',                                   // 실험 이름 (js/class-cloud.js 의 EXPS). 없으면 data-lab 값
//       steps: { flows: true, defaultFlow: 'hd', onShow: 단계 => { } },   // LabUI.initSteps 에 그대로 넘김 (key 는 실험 이름)
//                                                         // steps.list: [{ key, no, name }] 단계를 설계도에서 읽는 곳(블록 실험 엔진)만. 없으면 일곱 단계
//       share: { getItems, onIncoming, … },               // 있으면 ClassShare.init 에 (exp · barMount · getStep 은 틀이 채움)
//       report: { sections, hdSections, … },              // 있으면 ReportAI.init 에 (exp 는 틀이, mount 는 보고서 블록으로 채움)
//       blocks: { runs: { title: '저장한 회차', … } },       // 블록 하나하나에 줄 설정 (이름표 → 그 블록 종류의 render 가 받음)
//       layout: { order: { data: ['timer', 'runs'] }, hide: ['look'] },   // 단계 안에서 블록 순서 바꾸기 · 숨기기
//       home: '../index.html',                            // ← 가 갈 곳. false 면 ← 를 그리지 않음
//       embed: true,                                      // 다른 화면 안에 넣는 틀(제작기 미리보기): 화면 높이를 채우지 않고 단추 줄도 제자리
//   });
//   lab.problems   약속을 어긴 곳(없어야 함)   lab.blocks('data')   lab.block('timer')   lab.slot('status')   lab.show('data')
//   lab.slot(이름)  머리의 자리: status 보내기 상태 · seat 내 자리 · bar 머리 아래 띠(수업 띠가 여기 붙음)
//   lab.block('runs').part   그 블록의 render 가 돌려준 것 (회차 목록이면 list.set 등)
//   lab.destroy()            같은 자리에 틀을 다시 그리기 전에 (틀이 건 듣개 · 표시를 걷음)
// 블록 종류 더하기: LabKit.block('이름', { kind: 'must' | 'optional' | 'extra', side: 'main' | 'side' | 'wide', render(el, ctx) → part })
//   - render 의 ctx = { exp, key, step, hidden, lab, options }. always: true 면 숨긴 블록도 그림(자리만 잡아 두는 블록)
//   - kind: must = 꼭 있는 블록(옮길 수는 있어도 숨길 수 없음) · optional = 숨길 수 있는 블록 · extra = 골라 넣는 블록
//   - side: 넓은 가로 화면의 두 칸 가운데 설 자리. main 왼쪽 · side 오른쪽 · wide 두 칸 위나 아래에 길게. 블록 하나만 data-side 로 바꿀 수 있음
//   - 숨길 수 있는 종류의 블록이라도 그 블록에 data-must 를 붙이면 숨길 수 없음 (안전 수칙 등)
//   - 단계(section)에 data-split="main-wide side-first": 두 칸에서 왼쪽을 더 넓게(main-wide) · 같은 폭(even) · 좁은 화면에서는 오른쪽 칸 블록이 먼저(side-first)
// 틀이 만드는 것은 예전 페이지가 손으로 적던 것과 같은 모양이다(nav.steps · section.step-panel · .step-next · .lab-split).
// 그래서 단계 열기(수업) · 설명 장 답 가리기 · 페이지 편집이 그대로 움직인다. js/lab-ui.js 다음에 불러온다.
(function (root, factory) {
    var kit = factory(root);
    if (typeof module === 'object' && module.exports) module.exports = kit;
    if (root) root.LabKit = Object.assign(root.LabKit || {}, kit);
})(typeof window !== 'undefined' ? window : null, function (win) {
    'use strict';
    var doc = win ? win.document : null;

    // ---- 계산만 하는 것 (브라우저 없이도 시험) ----
    // 일곱 단계와 그 순서는 고정 (설명 장 · 단계 열기 · 보고서 채점이 단계를 기준으로 움직임)
    var STEPS = [
        { key: 'purpose', no: 1, name: '목적' }, { key: 'theory', no: 2, name: '이론' }, { key: 'materials', no: 3, name: '준비물' },
        { key: 'procedure', no: 4, name: '과정' }, { key: 'data', no: 5, name: '데이터' }, { key: 'result', no: 6, name: '결과' },
        { key: 'conclusion', no: 7, name: '결론' }
    ];
    var STEP_KEYS = STEPS.map(function (s) { return s.key; });
    // 단계 목록 고르기: 보고서 실험은 위 일곱 단계. 단계를 설계도에서 읽는 곳(블록 실험 엔진 js/lab-shell.js)은 [{ key, no, name }] 을 넘김
    //  - 키가 약속과 다르거나 겹친 단계는 뺌. 하나도 안 남으면 일곱 단계
    function stepList(given) {
        if (!Array.isArray(given) || !given.length) return STEPS;
        var seen = {}, out = [];
        given.forEach(function (s, i) {
            var key = String(s && s.key || '');
            if (!KEY_RE.test(key) || seen[key]) return;
            seen[key] = true;
            out.push({ key: key, no: s.no == null || s.no === '' ? i + 1 : s.no, name: String(s.name == null || s.name === '' ? key : s.name) });
        });
        return out.length ? out : STEPS;
    }
    var KINDS = ['must', 'optional', 'extra'], SIDES = ['main', 'side', 'wide'];
    var SPLITS = ['main-wide', 'even'];   // 단계의 data-split 에 적을 수 있는 두 칸 모양 (+ side-first)
    var KEY_RE = /^[a-z][a-z0-9-]{0,39}$/;

    // 블록 종류 표. 여기에는 둘만: 글 · 그림 칸(text), 측정 도구(tool). 여러 실험이 함께 쓰는 기본 블록은 js/kit/blocks.js 가 더함
    var types = {};
    function block(name, spec) {
        if (spec === undefined) return types[name] || null;
        if (!KEY_RE.test(String(name))) throw new Error('블록 종류 이름은 영문 소문자 · 숫자 · 붙임표로: ' + name);
        spec = spec || {};
        types[name] = {
            name: name,
            kind: KINDS.indexOf(spec.kind) >= 0 ? spec.kind : 'optional',
            side: SIDES.indexOf(spec.side) >= 0 ? spec.side : 'main',
            label: spec.label ? String(spec.label) : name,
            always: !!spec.always,
            render: typeof spec.render === 'function' ? spec.render : null
        };
        return types[name];
    }
    block('text', { kind: 'optional', side: 'main', label: '글 · 그림 칸' });
    block('tool', { kind: 'must', side: 'main', label: '측정 도구' });

    // 이전 · 다음 단추에 쓸 글 (예전 페이지와 같은 말: '← 이전: 1. 목적', '다음: 3. 준비물 →')
    function nextLabels(i, steps) {
        var S = steps || STEPS, p = S[i - 1], n = S[i + 1];
        return {
            prev: p ? { go: p.key, label: '← 이전: ' + p.no + '. ' + p.name } : null,
            next: n ? { go: n.key, label: '다음: ' + n.no + '. ' + n.name + ' →' } : null
        };
    }

    // 페이지에서 읽은 것이 약속대로인지: found = { steps: [단계 키…], blocks: [{ key, type, step }], stray: [글…] }
    function check(found, typeTable, stepsWanted) {
        var T = typeTable || types, out = [], seen = {};
        var steps = (found && found.steps) || [], blocks = (found && found.blocks) || [];
        var want = stepsWanted ? stepsWanted.map(function (s) { return s.key; }) : STEP_KEYS;
        if (steps.join() !== want.join()) out.push('단계는 ' + want.join(' · ') + (stepsWanted ? ' ' + want.length + '개가' : ' 일곱 개가') + ' 이 순서로 있어야 해요 (지금: ' + (steps.join(' · ') || '없음') + ')');
        blocks.forEach(function (b) {
            if (!KEY_RE.test(String(b.key || ''))) out.push('[' + b.step + '] 블록 이름표(data-key)가 없거나 모양이 달라요: "' + (b.key || '') + '" (영문 소문자 · 숫자 · 붙임표)');
            else if (seen[b.key]) out.push('블록 이름표가 겹쳐요: "' + b.key + '" (' + seen[b.key] + ' · ' + b.step + ')');
            else seen[b.key] = b.step;
            if (!T[b.type]) out.push('[' + b.step + '] 모르는 블록 종류예요: "' + b.type + '" (이름표 ' + b.key + ')');
        });
        ((found && found.stray) || []).forEach(function (s) { out.push(s); });
        return out;
    }

    // 블록을 놓을 자리 정하기. blocks = 페이지에 적힌 순서의 [{ key, type, step, side, must }], layout = { order: { 단계: [이름표…] }, hide: [이름표…] }
    //  → { steps: { 단계: { split, top, main, side, bottom, off } }, order: { 단계: [이름표…] }, hide: [이름표…], problems: [글…] }
    //  - 순서: 목록에 적힌 것 먼저, 안 적힌 것은 페이지에 적힌 순서로 뒤에. 다른 단계의 블록 · 없는 블록은 넘어감(알림)
    //  - 숨기기: 꼭 있는 블록은 숨기지 않음(알림)
    //  - 두 칸: 오른쪽(side) 블록이 하나라도 보이면 두 칸. wide 블록은 첫 칸 블록보다 앞이면 위(top), 뒤면 아래(bottom)
    function arrange(blocks, layout, typeTable, stepsWanted) {
        var T = typeTable || types, L = layout || {}, problems = [], byKey = {}, steps = {}, order = {}, hidden = [];
        var stepKeys = stepsWanted ? stepsWanted.map(function (s) { return s.key; }) : STEP_KEYS;
        (blocks || []).forEach(function (b) { byKey[b.key] = b; });
        var hide = {};
        (Array.isArray(L.hide) ? L.hide : []).forEach(function (k) {
            var b = byKey[k];
            if (!b) { problems.push('숨길 블록이 없어요: "' + k + '"'); return; }
            if (kindOf(b, T) === 'must') { problems.push('꼭 있는 블록은 숨길 수 없어요: "' + k + '"'); return; }
            if (!hide[k]) { hide[k] = true; hidden.push(k); }
        });
        stepKeys.forEach(function (st) {
            var mine = (blocks || []).filter(function (b) { return b.step === st; });
            var want = L.order && Array.isArray(L.order[st]) ? L.order[st] : [], list = [], used = {};
            want.forEach(function (k) {
                var b = byKey[k];
                if (!b) { problems.push('[' + st + '] 순서에 적힌 블록이 없어요: "' + k + '"'); return; }
                if (b.step !== st) { problems.push('[' + st + '] 다른 단계(' + b.step + ')의 블록은 옮길 수 없어요: "' + k + '"'); return; }
                if (!used[k]) { used[k] = true; list.push(b); }
            });
            mine.forEach(function (b) { if (!used[b.key]) { used[b.key] = true; list.push(b); } });
            order[st] = list.map(function (b) { return b.key; });
            var r = { split: false, top: [], main: [], side: [], bottom: [], off: [] }, shown = [];
            list.forEach(function (b) { if (hide[b.key]) r.off.push(b.key); else shown.push(b); });
            r.split = shown.some(function (b) { return sideOf(b, T) === 'side'; });
            var inCols = false;
            shown.forEach(function (b) {
                var s = sideOf(b, T);
                if (!r.split) { r.top.push(b.key); return; }
                if (s === 'wide') { (inCols ? r.bottom : r.top).push(b.key); return; }
                inCols = true;
                (s === 'side' ? r.side : r.main).push(b.key);
            });
            steps[st] = r;
        });
        return { steps: steps, order: order, hide: hidden, problems: problems };
    }
    function kindOf(b, T) { var t = (T || types)[b.type]; return b.must ? 'must' : t ? t.kind : 'optional'; }
    function sideOf(b, T) { var t = (T || types)[b.type]; return SIDES.indexOf(b.side) >= 0 ? b.side : t ? t.side : 'main'; }

    // ---- 화면 ----
    function make(tag, cls, text) {
        var e = doc.createElement(tag);
        if (cls) e.className = cls;
        if (text != null) e.textContent = text;
        return e;
    }
    function kids(el) { return Array.prototype.slice.call(el.children); }
    function brief(el) { return '<' + el.tagName.toLowerCase() + (el.id ? ' id="' + el.id + '"' : '') + (el.className ? ' class="' + el.className + '"' : '') + '>'; }

    function frame(def) {
        if (!doc) throw new Error('LabKit.frame 은 브라우저에서만 써요');
        def = def || {};
        var root = typeof def.root === 'string' ? doc.querySelector(def.root) : def.root || doc.querySelector('[data-lab]');
        if (!root) throw new Error('LabKit.frame: 실험 틀을 놓을 곳(data-lab)을 찾지 못했어요');
        if (root._kitFrame) return root._kitFrame;
        var exp = String(def.exp || root.getAttribute('data-lab') || '');
        var problems = [], found = { steps: [], blocks: [], stray: [] }, sections = {}, list = [], byKey = {};
        var S = stepList(def.steps && def.steps.list), one = S.length === 1;   // 단계가 하나면 탭 · 이전/다음 단추 없이 그 한 화면만

        // 1. 페이지에 적힌 것 읽기
        var h1 = null, held = [];
        kids(root).forEach(function (c) {
            if (c.tagName === 'SECTION' && c.hasAttribute('data-step')) { found.steps.push(c.getAttribute('data-step')); sections[c.getAttribute('data-step')] = c; return; }
            if (c.tagName === 'H1' && !h1) { h1 = c; return; }
            if (c.tagName === 'SCRIPT' || c.tagName === 'TEMPLATE' || c.tagName === 'STYLE') return;
            if (c.hasAttribute('data-slot')) { held.push(c); return; }   // 머리 · 띠 자리에 둘 것 (아래 3 에서 옮김)
            found.stray.push('단계 밖에 있는 것은 틀이 놓을 자리를 몰라요: ' + brief(c));
        });
        Object.keys(sections).forEach(function (st) {
            var auto = 0;
            kids(sections[st]).forEach(function (c) {
                if (c.classList.contains('step-next')) { c.remove(); return; }   // 이전 · 다음 단추는 틀이 그림
                var b = { key: c.getAttribute('data-key') || '', type: c.getAttribute('data-block') || '', step: st, side: c.getAttribute('data-side') || '', must: c.hasAttribute('data-must'), el: c };
                if (!c.hasAttribute('data-block')) {
                    found.stray.push('[' + st + '] 블록 표시(data-block)가 없어요: ' + brief(c));
                    b.type = 'text'; b.key = b.key || st + '-x' + (++auto);
                }
                found.blocks.push(b);
            });
        });
        check(found, null, S === STEPS ? null : S).forEach(function (p) { problems.push(p); });
        found.blocks.forEach(function (b) {
            if (!types[b.type]) b.type = 'text';
            if (byKey[b.key]) return;   // 겹친 이름표는 처음 것만 블록으로 다룸 (알림은 check 가 함)
            byKey[b.key] = b; list.push(b);
        });

        // 2. 자리 정하기
        var plan = arrange(list, def.layout, null, S);
        plan.problems.forEach(function (p) { problems.push(p); });

        // 3. 머리 한 줄 · 수업 띠 자리 · 단계 탭
        var embed = !!def.embed;
        root.classList.add('kit-lab');
        root.classList.toggle('kit-embed', embed);
        if (!embed) try { doc.documentElement.classList.add('kit-framed'); } catch (e) { /* 무시 */ }
        var E = win.ClassCloud && win.ClassCloud.EXPS && win.ClassCloud.EXPS[exp] || null;
        var head = make('div', 'lab-head kit-head');
        var back = null;
        if (def.home !== false) {
            back = make('a', 'back kit-back');
            back.href = def.home || '../index.html';
            back.appendChild(make('span', 'kit-back-arrow', '←'));
            back.appendChild(make('span', 'kit-back-text', ' 메인 페이지'));
            back.setAttribute('aria-label', '메인 페이지로');
        }
        if (!h1) h1 = make('h1', '', def.title || (E ? (E.icon ? E.icon + ' ' : '') + (E.name || exp) : doc.title || exp));
        var slots = { status: make('div', 'kit-head-slot kit-head-status'), seat: make('div', 'kit-head-slot kit-head-seat'), bar: make('div', 'kit-bar') };
        if (back) head.appendChild(back);
        head.appendChild(h1); head.appendChild(slots.status); head.appendChild(slots.seat);
        // 페이지가 단계 밖에 data-slot 으로 적어 둔 것(기기 고르기 · '이 화면은 노트북용' 안내 등)을 그 자리로. 수업 띠는 그 뒤에 붙음
        held.forEach(function (c) {
            var name = c.getAttribute('data-slot');
            if (slots[name]) slots[name].appendChild(c);
            else problems.push('모르는 자리예요: data-slot="' + name + '" (status · seat · bar 가운데 하나) ' + brief(c));
        });
        var nav = null;
        if (!one) {
            nav = make('nav', 'steps kit-steps');
            nav.setAttribute('role', 'tablist'); nav.setAttribute('aria-label', '실험 단계');
            S.forEach(function (s) {
                var b = make('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('data-step', s.key);
                b.appendChild(make('b', '', String(s.no))); b.appendChild(make('span', '', s.name));
                nav.appendChild(b);
            });
        }
        var first = root.firstElementChild;
        root.insertBefore(head, first); root.insertBefore(slots.bar, first);
        if (nav) root.insertBefore(nav, first);

        // 4. 단계 안: 블록을 정한 자리에 놓고 이전 · 다음 단추를 붙임
        var off = make('div', 'kit-off'); off.hidden = true;
        S.forEach(function (s, i) {
            var sec = sections[s.key];
            if (!sec) return;
            var r = plan.steps[s.key];
            sec.classList.add('step-panel'); sec.hidden = !one;
            function put(parent, keys) { keys.forEach(function (k) { parent.appendChild(byKey[k].el); }); }
            put(sec, r.top);
            if (r.split) {
                var split = make('div', 'lab-split'), main = make('div', 'lab-main'), side = make('div', 'lab-side');
                // 단계에 적은 두 칸 모양(data-split): main-wide 왼쪽을 더 넓게 · even 같은 폭 (css/lab-base.css 의 .lab-split 규칙 그대로),
                //  side-first 좁은 화면(한 칸)에서 오른쪽 칸 블록이 먼저 — 오른쪽이 '먼저 할 일'(QR · 안내)일 때. 넓은 화면의 자리는 그대로
                var how = String(sec.getAttribute('data-split') || '').split(/\s+/);
                SPLITS.forEach(function (c) { if (how.indexOf(c) >= 0) split.classList.add(c); });
                put(main, r.main); put(side, r.side);
                if (how.indexOf('side-first') >= 0) { split.appendChild(side); split.appendChild(main); }
                else { split.appendChild(main); split.appendChild(side); }
                sec.appendChild(split);
            }
            put(sec, r.bottom);
            put(off, r.off);
            var lb = nextLabels(i, S), row = make('div', 'step-next');
            if (!lb.prev && !lb.next) return;
            if (lb.prev) { var p = make('button', 'secondary', lb.prev.label); p.type = 'button'; p.setAttribute('data-go', lb.prev.go); row.appendChild(p); }
            if (lb.next) { var n = make('button', '', lb.next.label); n.type = 'button'; n.setAttribute('data-go', lb.next.go); row.appendChild(n); }
            sec.appendChild(row);
        });
        if (off.firstChild) root.appendChild(off);
        list.forEach(function (b) {
            b.kind = kindOf(b); b.side = sideOf(b); b.hidden = plan.hide.indexOf(b.key) >= 0;
            b.el.classList.add('kit-block'); b.el.setAttribute('data-kind', b.kind);
        });

        // 5. 블록 그리기 (블록 하나가 실패해도 나머지 화면은 그대로)
        var api = {
            exp: exp, root: root, head: head, nav: nav, problems: problems, steps: S.slice(),
            blocks: function (step) { return list.filter(function (b) { return !step || b.step === step; }).map(pub); },
            block: function (key) { return byKey[key] ? pub(byKey[key]) : null; },
            slot: function (name) { return slots[name] || null; },
            layout: function () { return { order: plan.order, hide: plan.hide.slice() }; },
            show: function (step) { return api.stepper ? api.stepper.show(step, true) : undefined; },
            current: function () { return api.stepper ? api.stepper.current() : one ? S[0].key : ''; },
            share: null, report: null, stepper: null,
            destroy: function () {
                root.removeEventListener('click', onPick);
                if (!embed) try { doc.documentElement.classList.remove('kit-framed'); } catch (e) { /* 무시 */ }
                if (root._kitFrame === api) root._kitFrame = null;
            }
        };
        function pub(b) { return { key: b.key, type: b.type, step: b.step, kind: b.kind, side: b.side, hidden: b.hidden, el: b.el, part: b.part || null }; }
        list.forEach(function (b) {
            var t = types[b.type];
            if (!t || !t.render || (b.hidden && !t.always)) return;
            try { b.part = t.render(b.el, { exp: exp, key: b.key, step: b.step, hidden: b.hidden, lab: api, options: (def.blocks && def.blocks[b.key]) || {} }) || null; }
            catch (e) { problems.push('블록을 그리다 오류: "' + b.key + '" — ' + (e && e.message || e)); }
        });

        // 6. 수업 연결 → 단계 탭 → 보고서 (예전 페이지와 같은 순서)
        if (def.share) {
            if (win.ClassShare && win.ClassShare.init) {
                api.share = win.ClassShare.init(Object.assign({ exp: exp, barMount: slots.bar, getStep: function () { return api.current(); } }, def.share));
            } else problems.push('수업 연결(js/class-share.js)을 불러오지 않았어요');
        }
        var so = Object.assign({ key: exp }, def.steps || {}), userShow = so.onShow;
        delete so.list;
        so.onShow = function (panel, info) {
            tabIntoView();
            if (typeof userShow === 'function') userShow(panel, info);
        };
        if (!one) {   // 한 화면이면 단계 부품을 쓰지 않음
            if (win.LabUI && win.LabUI.initSteps) api.stepper = win.LabUI.initSteps(so);
            else problems.push('단계 부품(js/lab-ui.js)을 불러오지 않았어요');
        }
        if (win.LabUI && win.LabUI.autoSubtabs && doc.readyState !== 'loading') win.LabUI.autoSubtabs();
        if (def.report) {
            var ro = Object.assign({ exp: exp }, def.report);
            if (!ro.mount) { var rb = list.filter(function (b) { return b.type === 'report' && !b.hidden; })[0]; if (rb) ro.mount = rb.el; }
            if (!ro.mount) problems.push('보고서를 놓을 곳이 없어요 — 7. 결론에 data-block="report" 블록을 두거나 report.mount 를 줘요');
            else if (win.ReportAI && win.ReportAI.init) api.report = win.ReportAI.init(ro);
            else problems.push('보고서 부품(js/report-ai.js)을 불러오지 않았어요');
        }
        // 고른 단계 탭이 옆으로 넘기는 줄 밖에 있으면 보이는 곳으로
        function tabIntoView() {
            var on = nav && nav.querySelector('button[aria-selected="true"]');
            if (!on || nav.scrollWidth <= nav.clientWidth + 1) return;
            var left = on.offsetLeft - (nav.clientWidth - on.offsetWidth) / 2;
            nav.scrollLeft = Math.max(0, Math.min(left, nav.scrollWidth - nav.clientWidth));
        }
        tabIntoView();
        // 좁은 화면: 진행 방법은 지금 고른 것 하나만 머리에 보이고(css/kit.css), 누르면 팝업에서 고름 → 머리가 한 줄로
        var choosing = false;
        function onPick(e) {
            var b = !choosing && e.target.closest ? e.target.closest('.kit-head .flow-pick button[data-flow]') : null;
            if (!b || b.getAttribute('aria-pressed') !== 'true' || !win.LabKit || !win.LabKit.pick) return;
            if (!win.matchMedia || !win.matchMedia('(max-width: 639px)').matches) return;
            var all = kids(b.parentNode).filter(function (x) { return x.tagName === 'BUTTON' && x.hasAttribute('data-flow'); });
            win.LabKit.pick('진행 방법', all.map(function (x) { return { label: x.textContent.trim(), detail: x.title || '', value: x.getAttribute('data-flow') }; })).then(function (v) {
                var to = v == null ? null : all.filter(function (x) { return x.getAttribute('data-flow') === v; })[0];
                if (!to || to === b) return;
                choosing = true;   // 아래 누름이 이 듣개로 다시 올라와 팝업을 또 열지 않게
                try { to.click(); } finally { choosing = false; }   // 단계 부품(js/lab-ui.js)의 고르기를 그대로 누름
            });
        }
        root.addEventListener('click', onPick);
        if (problems.length && win.console && win.console.error) win.console.error('실험 틀 약속을 어긴 곳 ' + problems.length + '개:\n- ' + problems.join('\n- '));
        root._kitFrame = api;
        return api;
    }

    return { frame: frame, block: block, _frameCalc: { STEPS: STEPS, STEP_KEYS: STEP_KEYS, KEY_RE: KEY_RE, stepList: stepList, nextLabels: nextLabels, check: check, arrange: arrange, kindOf: kindOf, sideOf: sideOf } };
});
