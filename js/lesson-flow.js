/* 🔍 수업 흐름 점검 (projects/lesson-flow.html, 2026-12-21 선생님 "웹페이지에 봇을 만들어서 확인하는 건 어때",
   "수업을 구성하면서 내가 예상하지 못한 진행상 오류(교사와 학생의 화면이 다르거나 학생이 보는 화면의 진행 순서가 매끄럽지 않거나)")
   - 📺 전자칠판(개발자 모드 발표 보기)에서 ▶ 를 하나씩 누르고, 누를 때마다 💻 학생 노트북 · 📱 학생 폰(진짜 학생 페이지)을 함께 읽어 규칙으로 점검
   - 규칙 다섯 가지 (AI 아님 · 돈 들지 않음): 같은 단계 · 잠긴 단계 · 응답 칸 · 글 넘침 · 앞 장과 이어짐 — 아래 judge()
   - 걸린 장은 ⚠, 누르면 그 장으로 가고 '✏ 이 장 고치기' 로 편집 화면(부모 창 LessonFlowHost)의 그 장을 엶
   - 모든 자료는 이 화면의 메모리(개발자 모드)에만. 브라우저·Node 공용: Node 시험은 규칙 함수만 씀 (tests/lesson-flow.test.cjs) */
(function (root, factory) {
    var o = factory(root);
    if (typeof module === 'object' && module.exports) module.exports = o;
    else root.LessonFlow = o;
})(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';
    var MAX_TEXT = 80, MIN_SCALE = 0.8;

    function plain(s) { return String(s == null ? '' : s).replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&[a-z#0-9]+;/gi, 'x').replace(/\s+/g, ' ').trim(); }
    function len(s) { return plain(s).replace(/\s/g, '').length; }
    function norm(s) { return plain(s).replace(/[\s.,!?·~…"'()\[\]]/g, '').toLowerCase(); }
    // 프로젝터 글 길이 = 본문 + 물음 + 변인 표 (js/lesson-ai.js 의 80자 규칙과 같은 셈, 🔧 선생님용 · 제목 · 풀이는 따로)
    function textLen(slide) {
        if (!slide) return 0;
        var v = slide.kind === 'vars' && slide.vars ? [slide.vars.change, (slide.vars.keep || []).join(' '), slide.vars.measure, slide.vars.predict].join(' ') : '';
        return len(slide.body) + len(slide.ask) + len(v);
    }
    /* 장 글이 말하는 학생 화면 단계: '5. 데이터', '5 데이터', '‘데이터’ 단계' 같은 말 → [{ key, n, name }]
       steps = [{ key, n(1부터), name }] (그 실험 단계 이름). 🔧 선생님용(note)은 보지 않음 — 학생 화면에 안 보이고 선생님이 앞일을 적어 두는 곳 */
    function stepMentions(text, steps) {
        var t = plain(text), out = [];
        (steps || []).forEach(function (s) {
            if (!s || !s.name) return;
            var nm = String(s.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            var re = new RegExp('(^|[^0-9])' + s.n + '\\s*[.)]?\\s*' + nm + '|[‘\'"“]' + nm + '[’\'"”]\\s*단계');
            if (re.test(t)) out.push(s);
        });
        return out;
    }
    // 같은 물음을 두 번 묻는 장: 앞에서 처음 나온 장 번호 (없으면 -1) — 6자 안의 짧은 물음은 보지 않음
    function dupAsks(slides) {
        var seen = {};
        return (slides || []).map(function (s, i) {
            var k = norm(s && s.ask);
            if (k.length < 6) return -1;
            if (seen[k] != null) return seen[k];
            seen[k] = i; return -1;
        });
    }
    function devName(d) { return d === 'phone' ? '폰' : d === 'laptop' ? '노트북' : '전자칠판'; }

    /* 한 번 누른 뒤의 세 화면 → 규칙 다섯 가지. 돌려줌: [{ id, name, ok, text, fix }]
       st = { slide, stage, stageName, open:[단계 키], steps:[{key,n,name}], resp(응답 장인지), reveal, openKeys:[풀이 연 key],
              board: { scale }, dup: 같은 물음 장 번호(0부터) 또는 -1, dupTitle,
              students: [{ dev, ready, step, steps:[함께 보이는 단계 — 이웃 단계 합치기면 둘], stepName, hscroll, pages(위아래 몇 화면 길이), resp: null | { shown, inView }, answerHidden:[key], hasKey }] } */
    // 학생 화면이 그 단계를 보여 주는지: 넓은 가로 화면에서 이웃 단계를 합치면(docs/kit.md '이웃 단계 합치기') 탭 두 개가 함께 켜진다
    function onStep(s, k) { return s.step === k || !!(s.steps && s.steps.indexOf(k) >= 0); }
    function judge(st) {
        var out = [], S = st.students || [], name = function (k) { if (k === 'locked') return '🔒 기다리는 화면'; var f = (st.steps || []).filter(function (x) { return x.key === k; })[0]; return f ? f.n + ' ' + f.name : (k || '?'); };
        // ① 같은 단계: 전자칠판이 설명하는 단계 = 학생 화면 단계
        var off = S.filter(function (s) { return s.ready && !onStep(s, st.stage); });
        var notJoined = S.filter(function (s) { return !s.ready; });
        out.push(off.length || notJoined.length ? {
            id: 'same', name: '같은 단계', ok: false,
            text: notJoined.length ? notJoined.map(function (s) { return devName(s.dev); }).join('·') + ' 화면이 수업에 들어오지 못했어요.'
                : '전자칠판은 ‘' + name(st.stage) + '’ 인데 ' + off.map(function (s) { return devName(s.dev) + '은 ‘' + name(s.step) + '’'; }).join(', ') + ' 에 있어요.',
            fix: st.open.indexOf(st.stage) < 0 ? '이 단계가 아직 학생에게 열리지 않았어요. 이 장 앞에 단계를 여는 장(그 단계 첫 장)이 있는지 보세요.' : '학생 화면이 이 단계로 넘어가지 않았어요. 학생 페이지의 단계 단추를 확인하세요.'
        } : { id: 'same', name: '같은 단계', ok: true, text: '전자칠판 ' + name(st.stage) + ' · ' + S.map(function (s) { return devName(s.dev) + ' ' + name(s.step); }).join(' · ') });
        // ② 잠긴 단계: 이 장 글이 시키는 단계가 학생 화면에서 잠겨 있음
        var s = st.slide || {}, said = [s.title, s.body, s.ask, st.reveal ? s.reveal : ''].join(' ');
        var locked = stepMentions(said, st.steps).filter(function (m) { return st.open.indexOf(m.key) < 0; });
        out.push(locked.length ? {
            id: 'lock', name: '잠긴 단계', ok: false,
            text: '이 장은 ‘' + locked.map(function (m) { return m.n + '. ' + m.name; }).join('’·‘') + '’ 을(를) 말하는데 학생 화면에서는 아직 🔒 잠겨 있어요.',
            fix: '이 장을 ‘' + locked[0].n + ' ' + locked[0].name + '’ 단계 첫 장으로 옮기면, 장을 넘길 때 그 단계가 함께 열려요.'
        } : { id: 'lock', name: '잠김 없음', ok: true, text: '이 장이 말하는 단계가 학생 화면에 열려 있어요' });
        // ③ 응답 칸: 📱 응답 장이면 학생 화면에 답 칸이 보여야 함 (내려야 보이면 ⚠)
        if (st.resp) {
            var miss = S.filter(function (x) { return x.ready && !x.respNA && !(x.resp && x.resp.shown); }), below = S.filter(function (x) { return x.ready && x.resp && x.resp.shown && !x.resp.inView; });
            out.push(miss.length || below.length ? {
                id: 'resp', name: '응답 칸', ok: false,
                text: miss.length ? miss.map(function (x) { return devName(x.dev); }).join('·') + ' 화면에 답 칸이 안 보여요.' : below.map(function (x) { return devName(x.dev); }).join('·') + ' 화면에서 답 칸이 화면 밖에 있어 내려야 보여요.',
                fix: miss.length ? '응답 장의 물음과 고를 답이 비어 있지 않은지 보세요.' : '학생 페이지의 이 단계 글을 줄이거나(✏ 학생 화면 고치기) 물음을 짧게 하세요.'
            } : { id: 'resp', name: '응답 칸', ok: true, text: '노트북 · 폰 모두 답 칸이 보여요' });
        } else out.push({ id: 'resp', name: '응답 칸', ok: true, text: '응답 장 아님' });
        // ④ 글 넘침: 전자칠판 글자를 많이 줄여야 들어감 · 프로젝터 글 80자 넘음 · 학생 화면 가로 스크롤
        var n = textLen(s), sc = st.board && st.board.scale, wide = S.filter(function (x) { return x.ready && x.hscroll > 1; }), why = [];
        if (sc && sc < MIN_SCALE) why.push('전자칠판 글자를 ' + Math.round(sc * 100) + '% 까지 줄여야 한 화면에 들어가요');
        if (n > MAX_TEXT) why.push('프로젝터 글이 ' + n + '자예요 (기준 ' + MAX_TEXT + '자)');
        wide.forEach(function (x) { why.push(devName(x.dev) + ' 화면이 옆으로 ' + Math.round(x.hscroll) + 'px 넘쳐요'); });
        out.push(why.length ? { id: 'over', name: '글 넘침', ok: false, text: why.join(' · ') + '.', fix: wide.length && !(n > MAX_TEXT) ? '학생 페이지의 넓은 표·그림을 확인하세요.' : '긴 설명은 🔧 선생님용으로 옮기거나 장을 둘로 나누세요.' }
            : { id: 'over', name: '글 넘침 없음', ok: true, text: '전자칠판 ' + (sc ? Math.round(sc * 100) + '%' : '-') + ' · ' + n + '자 · 가로 스크롤 없음' });
        // ⑤ 앞 장과 이어짐: 풀이를 열면 학생 화면의 짝 답도 열림 · 짝 답이 학생 화면에 있음 · 같은 물음을 두 번 묻지 않음
        var link = [], soft = '';
        // 짝 답이 없는 것은 흐름이 막히지는 않음 → '참고'(soft): 칩은 ✓, 목록에만
        if (s.key && !/^my-/.test(s.key) && s.ask && S.some(function (x) { return x.ready && x.hasKey === false; }) && !S.some(function (x) { return x.hasKey; }))
            soft = '참고: 이 장과 짝인 답(‘' + s.key + '’)이 학생 화면에 없어요 — 풀이를 열어도 학생 화면에는 새로 열리는 것이 없어요.';
        S.forEach(function (x) { if (x.ready && x.answerHidden && x.answerHidden.length) link.push('풀이를 열었는데 ' + devName(x.dev) + ' 화면에서는 ‘' + x.answerHidden.join('’·‘') + '’ 답이 아직 가려져 있어요'); });
        if (st.dup >= 0) link.push((st.dup + 1) + '장 ‘' + plain(st.dupTitle) + '’ 과 같은 물음이에요 — 같은 것을 두 번 묻지 않아요');
        out.push(link.length ? { id: 'link', name: '앞 장과 이어짐', ok: false, text: link.join(' · ') + '.', fix: st.dup >= 0 && link.length === 1 ? '두 장 가운데 하나의 물음을 바꾸거나 숨기세요.' : '이 장의 물음 · 풀이를 학생 화면 답과 맞추세요.' }
            : soft ? { id: 'link', name: '앞 장과 이어짐', ok: true, soft: true, text: soft }
            : { id: 'link', name: '앞 장과 이어짐', ok: true, text: st.openKeys && st.openKeys.length ? '연 풀이가 학생 화면에도 열려요' : '앞뒤 장 연결에 걸린 것 없음' });
        // ⑥ 폰 스크롤 (2026-12-22 선생님 '스크롤을 최소화하는 방향으로'): 폰 화면이 위아래로 몇 화면 길이인지 — 길면 '참고'(흐름이 막히지는 않음)
        var ph = S.filter(function (x) { return x.ready && x.dev === 'phone' && x.pages > 0; })[0];
        out.push(!ph ? { id: 'scroll', name: '폰 스크롤', ok: true, text: '폰 화면 없음' }
            : ph.pages > LONG_PAGES ? { id: 'scroll', name: '폰 스크롤', ok: true, soft: true, text: '참고: 폰 화면이 위아래로 ' + ph.pages.toFixed(1) + '화면 길이예요 — 이 장에 필요한 것만 첫 화면에 두면 학생이 스크롤하지 않아요.' }
            : { id: 'scroll', name: '폰 스크롤', ok: true, text: '폰 ' + ph.pages.toFixed(1) + '화면 길이' });
        return out;
    }
    // 같은 장을 여러 번 본 결과(물음 → 풀이)를 하나로: 같은 id 가 한 번이라도 걸리면 걸림
    function merge(a, b) {
        if (!a) return b; if (!b) return a;
        return a.map(function (x) { var y = b.filter(function (z) { return z.id === x.id; })[0]; return y && ((!y.ok && x.ok) || (y.soft && x.ok && !x.soft)) ? y : x; });
    }

    var LONG_PAGES = 1.5;   // 폰 화면 길이가 이 배수를 넘으면 '참고'
    var api = { judge: judge, onStep: onStep, merge: merge, stepMentions: stepMentions, dupAsks: dupAsks, textLen: textLen, plain: plain, MAX_TEXT: MAX_TEXT, MIN_SCALE: MIN_SCALE };
    if (!root || !root.document || !root.document.getElementById('lfApp')) return api;

    // ================= 화면 (projects/lesson-flow.html) =================
    var doc = root.document, $ = function (id) { return doc.getElementById(id); };
    var CC = root.ClassCloud, LS = root.LessonSlides, Store = root.LabStore, P = root.parent && root.parent !== root ? root.parent : null;
    var host = (function () { try { return P && P.LessonFlowHost ? P.LessonFlowHost : null; } catch (e) { return null; } })();
    var exp = (/[#&?]exp=([a-z0-9]+)/.exec(location.hash + location.search) || [])[1] || '';
    var st = { exp: exp, ready: false, far: -1, filled: {}, pages: {}, flow: '', def: null, slides: [], gates: [], steps: [], res: [], cur: -1, running: false, busy: false, sum: false, view: -1, space: '', code: '', seatKey: '', seatOld: null, team: false };
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function frame(id) { try { var f = $(id), w = f.contentWindow, d = w && w.document; return d && d.body ? { w: w, d: d } : null; } catch (e) { return null; } }
    function count(t) { $('lfCount').innerHTML = t; }

    // ---- 화면 크기: 세 화면을 진짜 크기로 그리고 줄여 보임 ----
    var SIZES = { lfBoard: [1920, 1080], lfLaptop: [1366, 768], lfPhone: [390, 844] };
    function layout() {
        var row = $('lfScreens'), H = row.clientHeight - 30, W = row.clientWidth - 28;
        if (H < 50 || W < 100) return;
        var phW = Math.round(H * 390 / 844), rest = W - phW, bw = Math.min(rest / 2, H * 16 / 9);
        if (st.team) bw = Math.min(rest, H * 16 / 9);
        [['lfBoard', bw], ['lfLaptop', st.team ? 0 : bw], ['lfPhone', phW]].forEach(function (x) {
            var f = $(x[0]), box = f.parentNode, fig = box.parentNode, wh = SIZES[x[0]], sc = x[1] / wh[0];
            fig.hidden = !x[1];
            fig.style.flex = '0 0 ' + Math.round(x[1]) + 'px';
            box.style.width = Math.round(x[1]) + 'px'; box.style.height = Math.round(wh[1] * sc) + 'px';
            f.style.width = wh[0] + 'px'; f.style.height = wh[1] + 'px'; f.style.transform = 'scale(' + sc + ')';
        });
    }
    root.addEventListener('resize', layout);
    if (root.ResizeObserver) new root.ResizeObserver(function () { layout(); }).observe($('lfScreens'));

    // ---- 준비: 자료 · 예시 수업 · 세 화면 ----
    function flowDef() { try { var F = root.LAB_FLOW_DEF || (P && P.LAB_FLOW_DEF); return F && F.exp === exp ? F.def : null; } catch (e) { return null; } }
    function buildSlides() {
        var out = [];
        st.gates.forEach(function (g) {
            (LS.slidesFor(st.def, g, st.flow) || []).forEach(function (s, i) { out.push({ gate: g, i: i, slide: s }); });
        });
        var dups = dupAsks(out.map(function (x) { return x.slide; }));
        out.forEach(function (x, k) { x.dup = dups[k]; });
        return out;
    }
    function start() {
        if (!exp || !CC || !CC.EXPS[exp] || !CC.gateSteps(exp, '')) { count('⚠ 단계를 여는 실험이 아니에요'); return; }
        if (!(Store && Store.demo && Store.demo.on)) { count('⚠ 개발자 모드가 아니에요'); return; }
        var E = CC.EXPS[exp];
        $('lfExp').textContent = (E.icon || '') + ' ' + E.name;
        st.team = !!E.team;
        st.gates = CC.gateSteps(exp, '').slice();
        st.steps = st.gates.map(function (k, i) { return { key: k, n: i + 1, name: String(CC.stepName(exp, k, '') || k).replace(/^\d+\s*[.·]?\s*/, '') }; });
        var own = flowDef();
        // 부모(편집 화면)가 준 자료를 내 창에도 둠 → 전자칠판 틀(발표 보기)의 LessonSlides.load 가 이것을 씀
        if (own) root.LAB_FLOW_DEF = { exp: exp, def: own };
        (own ? Promise.resolve(own) : LS.loadBase(exp)).then(function (def) {
            if (!def) { count('⚠ 이 실험에는 설명 장이 없어요'); return; }
            st.def = def; st.slides = buildSlides();
            st.res = st.slides.map(function () { return null; });
            var d = (Store.demo.classes(CC) || []).filter(function (x) { return x.exp === exp; })[0];
            if (!d) { count('⚠ 예시 수업이 없어요'); return; }
            st.code = d.code; st.teamName = '번개'; st.space = ('cdemo' + exp + '000000000000000000000000').slice(0, 24);
            drawStrip(); drawBottom();
            openFrames();
        });
    }
    function openFrames() {
        // 학생 자리(1조 1번)는 이 브라우저 저장소에 — 같은 반 코드로 참여했던 진짜 자리는 닫을 때 되돌림
        st.seatKey = 'class-share:me:' + st.code;
        try { st.seatOld = localStorage.getItem(st.seatKey); localStorage.setItem(st.seatKey, JSON.stringify({ c: st.code, jo: 1, num: 1 })); } catch (e) { /* 무시 */ }
        var url = CC.studentUrl(location.origin + location.pathname.replace(/\/projects\/[^/]*$/, ''), exp, st.code, '');
        $('lfBoard').src = 'class-teacher.html?demo=1#class=' + st.space + '&view=present';
        if (!st.team) $('lfLaptop').src = url + '&device=laptop';   // 틀 안 ?device= 는 그 틀에서만 (js/lab-ui.js)
        var ph = function () { $('lfPhone').src = url + '&device=phone'; };
        // 예시 수업의 팀 자리는 다 차 있음 → 1팀 자리를 풀고 그 이름으로 들어감 (선생님 '🔁 팀 자리 넘기기'와 같음)
        if (st.team) CC.teamRelease(st.space, 1).then(ph, ph); else ph();
        layout();
        count('⏳ 세 화면을 여는 중…');
        ready().then(function (ok) {
            if (!ok) { count('⚠ 화면을 열지 못했어요 — ↻ 다시 열어 주세요'); return; }
            st.ready = true; drawRunBtn();
            count(st.slides.length + '장 · → 키나 ‘다음 장 ▶’ 로 한 장씩 넘기며 점검해요');
            // 학생 페이지가 편집 단추(✏️)를 띄우면 숨김 — 학생은 보지 않는 단추
            ['lfLaptop', 'lfPhone'].forEach(function (id) { hideTeacherBits(id); $(id).addEventListener('load', function () { hideTeacherBits(id); }); });
            snapshot().then(function (sn) { if (sn) { st.cur = sn.idx; record(sn); drawStrip(); drawBottom(); } });
        });
    }
    function hideTeacherBits(id) {
        var F = frame(id); if (!F) return;
        // 학생 화면을 눌러 스크롤하다가도 → ← 키로 넘길 수 있게 (글 칸에 쓰는 중이면 그대로). 창에 붙여 페이지 키 처리보다 먼저
        if (!F.w.__lfKeys) {
            F.w.__lfKeys = true; F.w.addEventListener('keydown', onKey, true);
            // 학생 화면 안의 '← 메인 페이지' 같은 다른 페이지 링크는 막음 — 누르면 수업에서 나가 점검이 끊김
            F.w.addEventListener('click', function (e) {
                var a = e.target && e.target.closest && e.target.closest('a[href]'); if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
                var u; try { u = new F.w.URL(a.href, F.w.location.href); } catch (er) { return; }
                if (u.pathname === F.w.location.pathname && u.search === F.w.location.search) return;   // 같은 페이지 안(#…)은 그대로
                e.preventDefault(); e.stopPropagation();
                count('🔒 점검 중에는 학생 화면에서 다른 페이지로 가지 않아요');
            }, true);
        }
        if (!F.d.getElementById('lf-hide')) { var s = F.d.createElement('style'); s.id = 'lf-hide'; s.textContent = '.lab-edit-fab{display:none!important}'; F.d.head.appendChild(s); }
    }
    // 전자칠판 발표 보기 설명 장이 뜨고, 학생 화면이 수업에 들어올 때까지
    function ready() {
        var t0 = Date.now(), typed = false;
        return (function loop() {
            var Ph = st.team && frame('lfPhone'), nm = Ph && Ph.d.getElementById('ev-name');
            if (nm && !typed && Ph.d.getElementById('ev-start')) {   // 팀 이름으로 입장: 1팀 자리를 풀어 둔 것을 같은 이름으로 이어 받음
                typed = true; nm.value = st.teamName; nm.dispatchEvent(new Ph.w.Event('input', { bubbles: true })); Ph.d.getElementById('ev-start').click();
            }
            var B = frame('lfBoard'), ok = B && B.d.querySelector('#pSlides .ls-slide');
            var studs = (st.team ? ['lfPhone'] : ['lfLaptop', 'lfPhone']).every(function (id) { var F = frame(id), a = F && F.d.getElementById('ev-app'); return F && F.d.readyState === 'complete' && (!st.team || (a && a.getAttribute('data-screen') !== 'enter')); });
            if (ok && studs) return wait(400).then(function () { return true; });
            if (Date.now() - t0 > 25000) return false;
            return wait(250).then(loop);
        })();
    }

    // ---- 읽기: 수업 문서(전자칠판이 띄운 장) + 세 화면 ----
    function classDoc() { return CC.classInfo('lab:' + st.space, st.code).then(function (r) { return r && r.ok ? r : null; }, function () { return null; }); }
    function slideIndex(L) {
        if (!L || !L.on) return -1;
        for (var k = 0; k < st.slides.length; k++) { var x = st.slides[k]; if (x.gate === L.stage && (L.key ? x.slide.key === L.key : x.i === L.i)) return k; }
        for (k = 0; k < st.slides.length; k++) if (st.slides[k].gate === L.stage && st.slides[k].i === L.i) return k;
        return -1;
    }
    function student(id, dev, cdoc) {
        var F = frame(id);
        if (!F) return { dev: dev, ready: false };
        var d = F.d, w = F.w, L0 = cdoc && cdoc.lesson, app = d.getElementById('ev-app');
        if (app) {   // 행사형(필름통 로켓): 단계 단추 대신 한 화면씩 — 🔒 기다리는 화면이면 이 단계가 아님
            var scr = app.getAttribute('data-screen') || '';
            return { dev: dev, ready: !!scr && scr !== 'enter', step: scr === 'locked' ? 'locked' : (L0 && L0.stage) || '', hscroll: Math.max(0, d.documentElement.scrollWidth - w.innerWidth), resp: null, respNA: true, answerHidden: [], hasKey: null };
        }
        var btns = Array.prototype.slice.call(d.querySelectorAll('nav.steps button[data-step], nav.tabs button[data-tab]'));
        // 넓은 가로 화면에서 이웃 단계를 합치면(js/kit/frame.js data-join) 고른 탭 옆 탭에 .kit-also 가 켜지고, 수업에는 뒤 단계로 알린다
        // → steps 는 함께 보이는 단계 모두(탭 순서), step 은 고른 탭
        var on = function (b) { return b.getAttribute('aria-selected') === 'true' || b.classList.contains('kit-also'); };
        var pick = btns.filter(function (b) { return b.getAttribute('aria-selected') === 'true'; })[0];
        var keys = btns.filter(on).map(function (b) { return LS.gateOf(b.getAttribute('data-step') || b.getAttribute('data-tab'), st.flow); });
        var key = pick ? LS.gateOf(pick.getAttribute('data-step') || pick.getAttribute('data-tab'), st.flow) : '';
        var joined = !!(d.querySelector('#cs-cjoined') && !d.querySelector('#cs-cjoined').hidden) || d.documentElement.classList.contains('cs-look') || !!d.querySelector('.cs-locked');
        var r = d.querySelector('.cs-resp'), rr = r && !r.hidden && r.getClientRects().length ? r.getBoundingClientRect() : null;
        var L = cdoc && cdoc.lesson, open = (cdoc && cdoc.lessonOpen) || [], hidden = [];
        open.forEach(function (k) { var el = d.querySelector('[data-lesson-answer="' + k + '"]'); if (el && el.classList.contains('cs-ans-hide')) hidden.push(k); });
        var sk = L && L.key ? L.key : '';
        return {
            dev: dev, ready: joined && !!key, step: key, steps: keys, hscroll: Math.max(0, d.documentElement.scrollWidth - w.innerWidth), pages: d.documentElement.classList.contains('cs-blank') ? 1 : Math.round(d.documentElement.scrollHeight / w.innerHeight * 10) / 10,   // 앞을 보는 장은 화면을 비움 = 스크롤 없음
            resp: r ? { shown: !!rr, inView: !!rr && rr.top < w.innerHeight - 20 && rr.bottom > 0 } : null,
            answerHidden: hidden, hasKey: sk ? !!d.querySelector('[data-lesson-answer="' + sk + '"]') : null
        };
    }
    function boardState() {
        var B = frame('lfBoard'); if (!B) return {};
        var box = B.d.getElementById('pSlides'), v = box ? parseFloat(B.w.getComputedStyle(box).getPropertyValue('--ls-scale')) : NaN;
        return { scale: isFinite(v) ? v : 1 };
    }
    // 학생 화면이 전자칠판을 따라올 때까지 조금 기다렸다가(많아야 3초) 읽음
    function snapshot() {
        return classDoc().then(function (c) {
            if (!c) return null;
            var L = c.lesson || {}, idx = slideIndex(L), t0 = Date.now();
            var si = CC.stageInfo(exp, c.stage, st.flow), open = si ? (si.all ? st.gates.slice() : si.keys) : [];
            var ids = st.team ? [['lfPhone', 'phone']] : [['lfLaptop', 'laptop'], ['lfPhone', 'phone']];
            return (function loop() {
                var S = ids.map(function (x) { return student(x[0], x[1], c); });
                var settled = S.every(function (s) { return s.ready && onStep(s, L.stage) && (!L.q || s.respNA || (s.resp && s.resp.shown)) && !(s.answerHidden && s.answerHidden.length); });
                if (settled || Date.now() - t0 > 3000) return { idx: idx, L: L, c: c, open: open, S: S };
                return wait(200).then(loop);
            })();
        });
    }
    function record(sn) {
        if (!sn || sn.idx < 0) return;
        var x = st.slides[sn.idx];
        st.reveal = !!(sn.L && sn.L.reveal);   // 물음 장에서 ▶ 한 번 더 = 풀이 열기 (같은 장)
        // 앞 장으로 되돌아온 장은 판정하지 않음 (학생 화면은 수업에서도 뒤 단계에 남을 수 있음) — 앞으로 넘길 때 본 결과가 그 장의 결과
        if (sn.idx < st.far) return;
        st.far = sn.idx;
        var ph = (sn.S || []).filter(function (x) { return x.dev === 'phone' && x.ready && x.pages > 0; })[0];
        if (ph) st.pages[sn.idx] = Math.max(st.pages[sn.idx] || 0, ph.pages);
        var r = judge({
            slide: x.slide, stage: x.gate, open: sn.open, steps: st.steps, resp: !!sn.L.q, reveal: !!sn.L.reveal, openKeys: sn.c.lessonOpen || [],
            board: boardState(), dup: x.dup, dupTitle: x.dup >= 0 ? st.slides[x.dup].slide.title : '', students: sn.S
        });
        st.res[sn.idx] = merge(st.res[sn.idx], r);
    }

    // ---- 넘기기: 전자칠판에 ▶ (→ 키) — 다음 단계 열기 확인이 뜨면 0.8초 뒤 한 번 더 ----
    function press(dir) {
        var B = frame('lfBoard'); if (!B) return;
        var ev = new B.w.KeyboardEvent('keydown', { key: dir < 0 ? 'ArrowLeft' : 'ArrowRight', bubbles: true, cancelable: true });
        B.d.body.dispatchEvent(ev);
    }
    function sig(c) { var L = (c && c.lesson) || {}; return [c && c.stage, L.on, L.stage, L.i, L.reveal].join('|'); }
    /* 학생처럼 하기: 꼭 해야 넘어가는 것을 채움 — 변인 카드(js/report-ai.js '골라야 다음': 바꿀 것 · 값 ①② · 예상 방향).
       점검 학생이 안 채우면 늘 그 단계에 머물러 다음 장들이 모두 걸려 보이기 때문 */
    function studentWork() {
        var did = false;
        ['lfLaptop', 'lfPhone'].forEach(function (id) {
            var F = frame(id); if (!F) return;
            Array.prototype.forEach.call(F.d.querySelectorAll('.step-panel:not([hidden])'), function (panel) {
                var c = panel.querySelector('input[data-vc="change"]'); if (!c || !c.getClientRects().length) return;
                var set = function (sel, v) { var el = panel.querySelector(sel); if (el && !el.value) { el.value = v; el.dispatchEvent(new F.w.Event('input', { bubbles: true })); el.dispatchEvent(new F.w.Event('change', { bubbles: true })); } };
                if (!panel.querySelector('input[data-vc="change"]:checked')) { c.click(); did = true; }
                set('input[data-vc="val1"]', '1'); set('input[data-vc="val2"]', '2');
                var p = panel.querySelector('input[data-vc="predict"]'); if (p && !panel.querySelector('input[data-vc="predict"]:checked')) { p.click(); did = true; }
            });
        });
        // 이 장에서 점검 학생이 대신 채운 것 → 화면에 알림 (진짜 학생은 스스로 골라야 넘어감)
        if (did && st.cur >= 0) st.filled[st.cur] = true;
    }
    function step(dir) {
        if (dir > 0) studentWork();
        return classDoc().then(function (c0) {
            var s0 = sig(c0), tries = 0;
            return (function again() {
                press(dir); tries++;
                return wait(300).then(classDoc).then(function (c) {
                    if (sig(c) !== s0) return wait(250).then(function () { return true; });
                    if (tries >= 3) return false;
                    return wait(800).then(again);   // 다음 단계 열기 확인(▶ 가 초록) → 0.7초 지나야 열림
                });
            })();
        });
    }
    // 한 장씩 (다음 장 ▶ · ◀ · → ← 키): 넘기고 그 장을 점검. 마지막 장에서 ▶ 면 걸린 장 목록
    function stepOne(dir) {
        if (!st.ready || st.busy) return;
        if (st.running) { st.running = false; drawRunBtn(); return; }
        if (st.sum) showSum(false);
        // 마지막 장: 풀이가 있는 물음이면 한 번 더 눌러 풀이를 연 뒤에 목록
        var last = st.slides[st.cur];
        if (dir > 0 && st.cur === st.slides.length - 1 && (st.reveal || !(last && last.slide.reveal))) { showSum(true); return; }
        if (dir < 0 && st.cur <= 0) return;
        st.busy = true; drawRunBtn();
        step(dir).then(function (moved) {
            return snapshot().then(function (sn) {
                if (sn) { st.cur = sn.idx; record(sn); st.view = -1; }
                st.busy = false; drawRunBtn(); drawStrip(); drawBottom();
                if (!moved && dir > 0) showSum(true);
            });
        }).catch(function () { st.busy = false; drawRunBtn(); count('⚠ 넘기다 멈췄어요 — 다시 눌러 주세요'); });
    }
    function typing(e) { var t = e.target, n = t && t.tagName; return n === 'INPUT' || n === 'TEXTAREA' || n === 'SELECT' || (t && t.isContentEditable); }
    function onKey(e) {
        if (e.altKey || e.ctrlKey || e.metaKey || typing(e)) return;
        var k = e.key, dir = k === 'ArrowRight' || k === 'PageDown' ? 1 : k === 'ArrowLeft' || k === 'PageUp' ? -1 : 0;   // 스페이스는 단추 누르기로 남김
        if (!dir) return;
        e.preventDefault(); e.stopPropagation();
        stepOne(dir);
    }
    function run() {
        if (st.busy) return;
        st.running = true; st.busy = true; st.sum = false; drawRunBtn(); showSum(false);
        (function loop() {
            if (!st.running) { st.busy = false; drawRunBtn(); return; }
            step(1).then(function (moved) {
                if (!moved) { finish(); return; }
                return snapshot().then(function (sn) {
                    if (sn) { st.cur = sn.idx; record(sn); st.view = -1; }
                    drawStrip(); drawBottom(); loop();
                });
            }).catch(function () { st.running = false; st.busy = false; drawRunBtn(); count('⚠ 넘기다 멈췄어요 — ▶ 이어서 점검'); });
        })();
    }
    function finish() {
        st.running = false; st.busy = false; drawRunBtn(); drawStrip();
        showSum(true);
    }
    // 장 칩을 누르면 그 장까지 앞뒤로 넘김 (점검은 멈춤)
    function goTo(k) {
        st.running = false;
        if (st.busy) { setTimeout(function () { goTo(k); }, 300); return; }
        st.busy = true; showSum(false); drawRunBtn();
        var n = 0;
        (function loop() {
            if (st.cur === k || n++ > st.slides.length * 3) { st.busy = false; st.view = k; drawRunBtn(); drawStrip(); drawBottom(); return; }
            step(st.cur < 0 || st.cur < k ? 1 : -1).then(function (moved) {
                return snapshot().then(function (sn) { if (sn) { st.cur = sn.idx; record(sn); } drawStrip(); if (!moved) n = 1e9; loop(); });
            });
        })();
    }

    // ---- 그리기 ----
    function warnCount() { return st.res.filter(function (r) { return r && r.some(function (c) { return !c.ok; }); }).length; }
    function chipState(k) { var r = st.res[k]; return !r ? 'todo' : r.some(function (c) { return !c.ok; }) ? 'warn' : 'ok'; }
    function drawStrip() {
        $('lfStrip').innerHTML = st.gates.map(function (g, gi) {
            var chips = '';
            st.slides.forEach(function (x, k) {
                if (x.gate !== g) return;
                var c = chipState(k);
                chips += '<button type="button" class="lf-chip ' + c + (k === st.cur ? ' cur' : '') + '" data-k="' + k + '" title="' + (k + 1) + '장 · ' + esc(plain(x.slide.title)) + '" aria-label="' + (k + 1) + '장 ' + (c === 'warn' ? '걸림' : c === 'ok' ? '통과' : '아직') + '">' + (c === 'warn' ? '⚠' : c === 'ok' ? '✓' : (k + 1)) + '</button>';
            });
            return chips ? '<div class="lf-grp"><span>' + esc(st.steps[gi].n + ' ' + st.steps[gi].name) + '</span><div>' + chips + '</div></div>' : '';
        }).join('');
        var w = warnCount(), seen = st.res.filter(Boolean).length;
        if (st.slides.length) count((st.running ? '⏳ ' : '') + (st.cur >= 0 ? (st.cur + 1) + ' / ' : '') + st.slides.length + '장' + (seen ? ' · 본 장 ' + seen : '') + (w ? ' · <b class="w">⚠ ' + w + '장</b>' : ''));
        $('lfSum').hidden = !seen;
        $('lfBoardCap').textContent = st.cur >= 0 ? st.steps[st.gates.indexOf(st.slides[st.cur].gate)].n + ' ' + st.steps[st.gates.indexOf(st.slides[st.cur].gate)].name + ' · ' + (st.cur + 1) + '장' + (st.reveal ? ' · 풀이 열림' : '') : '';
    }
    function drawRunBtn() {
        var b = $('lfRun'), end = st.cur >= 0 && st.cur === st.slides.length - 1 && !st.running;
        b.textContent = st.running ? '⏸ 멈추기' : end ? '↻ 처음부터 다시' : '⏩ 끝까지 자동';
        b.disabled = !st.ready || (st.busy && !st.running);
        $('lfNext').disabled = !st.ready || st.busy || st.running;
        $('lfNext').textContent = end ? '📋 걸린 장 ▶' : '다음 장 ▶';
        $('lfPrev').disabled = !st.ready || st.busy || st.running || st.cur <= 0;
    }
    function drawBottom() {
        var k = st.cur, r = k >= 0 ? st.res[k] : null, box = $('lfBottom');
        if (!r) { box.innerHTML = '<p class="lf-hint">→ 키나 ‘다음 장 ▶’ 를 누를 때마다 전자칠판이 한 장 넘어가고, 학생 노트북 · 폰을 함께 점검해요. 학생 화면은 눌러서 스크롤해 볼 수 있어요. AI 를 쓰지 않는 규칙 점검이라 돈이 들지 않아요. 점검 학생은 변인 카드처럼 꼭 해야 넘어가는 것만 채워요.</p>'; return; }
        var bad = r.filter(function (c) { return !c.ok; });
        box.innerHTML = '<ul class="lf-checks">' + r.map(function (c) {
            return '<li class="' + (c.ok ? (c.soft ? 'ok soft' : 'ok') : 'warn') + '"><b>' + (c.ok ? (c.soft ? 'ℹ ' : '✓ ') : '⚠ ') + esc(c.name) + '</b>' + (c.ok ? '<small>' + esc(c.text) + '</small>' : '<span>' + esc(c.text) + '</span>') + '</li>';
        }).join('') + '</ul>' + (st.filled[k] ? '<p class="lf-soft">🖊 점검 학생이 여기서 변인 카드(바꿀 것 · 값 ①② · 예상)를 대신 골랐어요 — 진짜 학생은 스스로 골라야 다음 단계로 넘어가요.</p>' : '') + (bad.length ? '<div class="lf-fix"><p>💡 ' + esc(bad[0].fix) + '</p><div class="lf-acts">' + actBtns(k, bad) + '</div></div>' : '');
    }
    function actBtns(k, bad) {
        var stu = bad.some(function (c) { return c.id === 'resp' || (c.id === 'over' && /화면이 옆으로/.test(c.text)); });
        return '<button type="button" class="kit-btn primary" data-edit="' + k + '">✏ 이 장 고치기</button>' +
            (stu ? '<button type="button" class="kit-btn" data-page="1">✏ 학생 화면 고치기</button>' : '') +
            (st.running ? '' : '<button type="button" class="kit-btn" data-next="1">다음 걸린 장 →</button>');
    }
    // 끝 화면 참고 줄: 폰 스크롤(실험 하나에 한 줄) · 점검 학생이 대신 채운 곳
    function sumNotes() {
        var long = Object.keys(st.pages).map(Number).filter(function (k) { return st.pages[k] > LONG_PAGES; }).sort(function (a, b) { return a - b; });
        var most = long.slice().sort(function (a, b) { return st.pages[b] - st.pages[a]; })[0];
        var fill = Object.keys(st.filled).map(function (k) { return (Number(k) + 1) + '장'; });
        return (long.length ? '<p class="lf-soft">ℹ 폰 스크롤: ' + long.length + '장에서 폰 화면이 ' + LONG_PAGES + '화면보다 길어요 (가장 긴 곳 ' + (most + 1) + '장 ' + st.pages[most].toFixed(1) + '화면) — 지금 할 일 · 답 칸은 첫 화면 안에 두면 학생이 스크롤하지 않아요.</p>' : '') +
            (fill.length ? '<p class="lf-soft">🖊 점검 학생이 변인 카드를 대신 고른 곳: ' + fill.join(', ') + ' — 진짜 학생은 스스로 골라야 넘어가요.</p>' : '');
    }
    function showSum(on) {
        st.sum = on;
        $('lfSumBox').hidden = !on;
        Array.prototype.forEach.call(doc.querySelectorAll('.lf-scr'), function (f) { f.classList.toggle('lf-dim', on); });
        $('lfBottom').hidden = on;
        if (!on) return;
        var rows = [];
        st.res.forEach(function (r, k) { if (r && r.some(function (c) { return !c.ok; })) rows.push(k); });
        var seen = st.res.filter(Boolean).length, all = seen === st.slides.length;
        $('lfSumBox').innerHTML = '<h2>' + (rows.length ? '⚠ 걸린 장 ' + rows.length + '개 — 누르면 그 장으로 가요' : '✓ 걸린 장이 없어요') + '</h2>' +
            (rows.length ? '<ol class="lf-rows">' + rows.map(function (k) {
                var x = st.slides[k], bad = st.res[k].filter(function (c) { return !c.ok; });
                return '<li class="lf-row"><span class="lf-n">' + (k + 1) + '장</span><span class="lf-rt"><b>' + esc(plain(x.slide.title)) + '</b><small>' + esc(st.steps[st.gates.indexOf(x.gate)].n + ' ' + st.steps[st.gates.indexOf(x.gate)].name) + '</small>' +
                    bad.map(function (c) { return '<span>⚠ ' + esc(c.name) + ': ' + esc(c.text) + '</span>'; }).join('') + '</span>' +
                    '<button type="button" class="kit-btn" data-go="' + k + '">👀 그 장 보기</button>' + actBtns(k, bad).replace(/<button[^>]*data-next[^>]*>[^<]*<\/button>/, '') + '</li>';
            }).join('') + '</ol>' : '') +
            '<p class="lf-okline">' + (all ? '✓ 나머지 ' + (seen - rows.length) + '장은 전자칠판 · 노트북 · 폰이 같은 단계였고, 잠긴 단계 · 넘치는 글 · 안 보이는 답 칸이 없었어요.' : '아직 ' + (st.slides.length - seen) + '장을 보지 않았어요 — 다음 장 ▶ 으로 이어서') + '</p>' +
            sumNotes() +
            '<p class="lf-note">AI 를 쓰지 않는 규칙 점검이라 돈이 들지 않아요. 결과는 이 화면에만 있고, 닫으면 사라져요.</p>';
    }

    // ---- 누르기 ----
    $('lfRun').addEventListener('click', function () {
        if (st.running) { st.running = false; drawRunBtn(); return; }
        if (st.cur >= 0 && st.cur === st.slides.length - 1) { restart(); return; }
        run();
    });
    $('lfNext').addEventListener('click', function () { stepOne(1); });
    $('lfPrev').addEventListener('click', function () { stepOne(-1); });
    doc.addEventListener('keydown', onKey, true);
    // 편집 화면 팝업 안: 팝업 바깥(편집 화면)에 초점이 있어도 → ← 가 오게
    try { if (host && P && P.document) { P.document.addEventListener('keydown', onKey, true); root.addEventListener('pagehide', function () { P.document.removeEventListener('keydown', onKey, true); }); } } catch (e) { /* 무시 */ }
    $('lfSum').addEventListener('click', function () { showSum(!st.sum); });
    $('lfStrip').addEventListener('click', function (e) { var b = e.target.closest('[data-k]'); if (b) goTo(Number(b.dataset.k)); });
    doc.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('[data-edit], [data-page], [data-next], [data-go]');
        if (!b) return;
        if (b.dataset.go != null) { goTo(Number(b.dataset.go)); return; }
        if (b.dataset.next != null) {
            for (var k = st.cur + 1; k < st.slides.length; k++) if (chipState(k) === 'warn') { goTo(k); return; }
            for (k = 0; k < st.cur; k++) if (chipState(k) === 'warn') { goTo(k); return; }
            return;
        }
        if (b.dataset.page != null) { root.open('../' + CC.EXPS[exp].page + '?pedit=1', '_blank', 'noopener'); return; }
        var x = st.slides[Number(b.dataset.edit)]; if (!x) return;
        var at = x.slide.flowAt;
        if (host && host.edit) { cleanup(); host.edit({ stage: at ? at[0] : x.gate, index: at ? at[1] : x.i, title: plain(x.slide.title) }); }
        else root.open('lesson-editor.html#exp=' + exp, '_blank', 'noopener');
    });
    $('lfClose').addEventListener('click', function () { cleanup(); if (host && host.close) host.close(); else history.back(); });
    function restart() { cleanup(); location.reload(); }
    function cleanup() {
        st.running = false;
        try { if (st.seatKey) { if (st.seatOld == null) localStorage.removeItem(st.seatKey); else localStorage.setItem(st.seatKey, st.seatOld); } } catch (e) { /* 무시 */ }
    }
    root.addEventListener('pagehide', cleanup);
    start();
    api.state = st; api.run = run; api.goTo = goTo; api.stepOne = stepOne;   // 시험에서 봄
    return api;
});
