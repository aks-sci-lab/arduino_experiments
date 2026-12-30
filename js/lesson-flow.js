/* 🔍 수업 흐름 점검 (projects/lesson-flow.html, 2026-12-21 선생님 "웹페이지에 봇을 만들어서 확인하는 건 어때",
   "수업을 구성하면서 내가 예상하지 못한 진행상 오류(교사와 학생의 화면이 다르거나 학생이 보는 화면의 진행 순서가 매끄럽지 않거나)")
   - 📺 전자칠판(개발자 모드 발표 보기)에서 ▶ 를 하나씩 누르고, 누를 때마다 💻 학생 노트북 · 📱 학생 폰(진짜 학생 페이지)을 함께 읽어 규칙으로 점검
   - 규칙 (AI 아님 · 돈 들지 않음): 같은 단계 · 잠긴 단계 · 응답 칸 · 글 넘침 · 앞 장과 이어짐 · 폰 스크롤 · 앞을 볼 때 · 옆 학생 화면 · 체험 수업 — 아래 judge()
   - 화면 맞춤 (2026-12-23 선생님 '여전히 안맞아', '이런 문제가 발생하지 않게 원인을 찾고 검증 수단을 만들어'): 단계 이름이나 칸이 '있는지'가 아니라
     학생 화면에 '눈에 보이는 것'(facts)을 읽어 전자칠판 장과 견줌. 전자칠판 옆 학생 화면(발표 보기 ⇔ 나란히)도 진짜 학생 화면과 같은지 봄.
     모든 실험 · 모든 장을 PR 자동 시험이 같은 규칙으로 돌림 (tools/lesson-match.cjs, tests/lesson-match-*-ui.test.cjs, 약속은 docs/ui-rules.md '화면 맞춤')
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
    // 단계를 보여 줄 이름: '4 과정'. 이름에 제 숫자가 있는 수업은 그 이름 그대로('1교시 로켓 체험')
    // 받침에 맞는 조사 '을' · '를' (끝의 따옴표 · 기호는 빼고 봄). 한글이 아니면 '을(를)'
    function eul(w) { var t = String(w).replace(/[^가-힣A-Za-z0-9]+$/, ''), c = t.charCodeAt(t.length - 1) - 0xAC00; return c >= 0 && c < 11172 ? (c % 28 ? '을' : '를') : '을(를)'; }
    var OWN_NO_RE = /^\d+[^\s\d.·)]/;   // 숫자 바로 뒤에 글자('1교시' · '1차시'). '5 데이터' · '5. 데이터' 는 아님
    function stepLabel(s) { return s ? (s.label || (s.n + ' ' + s.name)) : ''; }
    /* 장 글이 말하는 학생 화면 단계: '5. 데이터', '5 데이터', '‘데이터’ 단계' 같은 말 → [{ key, n, name }]
       steps = [{ key, n(1부터), name }] (그 실험 단계 이름). 🔧 선생님용(note)은 보지 않음 — 학생 화면에 안 보이고 선생님이 앞일을 적어 두는 곳 */
    function stepMentions(text, steps) {
        var t = plain(text), out = [];
        (steps || []).forEach(function (s) {
            if (!s || !s.name) return;
            var nm = String(s.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            var re = new RegExp('(^|[^0-9])' + s.n + '\\s*[.)]?\\s*' + nm + '|[‘\'"“]' + nm + '[’\'"”]\\s*단계');
            // '5-1' 처럼 그 단계 안의 칸 번호로 말해도 그 단계 (2026-12-24 열평형 '5-1 액체·질량 넣기' 장이 4. 과정에 있었음)
            if (re.test(t) || new RegExp('(^|[^0-9-])' + s.n + '-[1-9](?![0-9-])').test(t)) out.push(s);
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
    function devName(d) { return d === 'phone' ? '폰' : d === 'laptop' ? '노트북' : d === 'side' ? '옆 학생 화면' : '전자칠판'; }
    // 두 글이 같은 글인지 (띄어쓰기 · 문장 부호는 보지 않음)
    function sameText(a, b) { return norm(a) === norm(b); }
    function sameList(a, b) { a = a || []; b = b || []; return a.length === b.length && a.every(function (x, i) { return sameText(x, b[i]); }); }
    function bandName(b) { return b === 'phone' ? '✍️ 내 화면' : b === 'look' ? '👀 앞 화면' : '없음'; }
    function cardOn(x) { return !!(x && x.resp && x.resp.shown); }
    /* 전자칠판 옆 학생 화면(side)과 진짜 학생 화면(ref)이 같은 상태인지 → 다른 점을 글로 (없으면 [])
       견주는 것: 비었는지 · 안내 띠 · 답 칸(있는지 · 물음) · 단계 · 작은 탭 · 가려진 답. 두 화면은 폭이 달라서 글 줄 수 · 자리는 견주지 않음.
       행사형(필름통 로켓처럼 화면을 스스로 그리는 페이지, own)은 화면 이름 — 측정 차시 화면(t1-… · t2-…)은 팀이 하던 곳에 따라 다르므로 같은 차시면 같다고 봄.
       acted: 풀이를 연 뒤처럼 학생이 이미 답을 낸 걸음 */
    function sideDiff(side, ref, acted) {
        var out = [];
        if (!side || !ref) return out;
        var who = devName(ref.dev);
        if (side.own || ref.own) {
            // 풀이를 연 뒤(acted)에는 답을 낸 팀의 화면이 저마다 달라짐(낸 답 · 처음 생각과 견주기) → 장에 도착했을 때만 견줌
            if (acted) return out;
            var a = side.screen || '', b = ref.screen || '', part = function (x) { var m = /^(t\d+)-/.exec(x); return m ? m[1] : x; };
            // 답을 이미 낸 팀은 '✅ 보냈어요'(sent) — 옆 학생 화면은 팀이 아니라 늘 답하기 전 화면이라 견주지 않음
            if (a && b && a !== b && b !== 'sent' && part(a) !== part(b)) out.push('옆 학생 화면과 학생 ' + who + '이 서로 다른 화면임 (' + a + ' · ' + b + ')');
            return out;
        }
        if (side.quiet != null && ref.quiet != null && side.quiet !== ref.quiet) out.push(side.quiet ? '옆 학생 화면은 비어 있는데 학생 ' + who + '에는 글이 보임' : '학생 ' + who + '은 비어 있는데 옆 학생 화면에는 글이 보임');
        if (side.band != null && ref.band != null && side.band !== ref.band) out.push('맨 위 안내가 다름 (옆 학생 화면 ' + bandName(side.band) + ' · ' + who + ' ' + bandName(ref.band) + ')');
        if (cardOn(side) !== cardOn(ref)) out.push(cardOn(ref) ? '학생 ' + who + '에는 답 칸이 있는데 옆 학생 화면에는 없음' : '옆 학생 화면에는 답 칸이 있는데 학생 ' + who + '에는 없음');
        else if (cardOn(side) && side.resp.q != null && ref.resp.q != null && !sameText(side.resp.q, ref.resp.q)) out.push('답 칸의 물음이 서로 다름');
        if (side.step && ref.step && !onStep(ref, side.step) && !onStep(side, ref.step)) out.push('단계가 다름');
        if (side.tabs && ref.tabs && side.tabs.join('|') !== ref.tabs.join('|')) out.push('고른 작은 탭이 다름 (옆 학생 화면 ' + (side.tabs.join(' · ') || '없음') + ' · ' + who + ' ' + (ref.tabs.join(' · ') || '없음') + ')');
        if (side.qr != null && ref.qr != null && side.qr !== ref.qr) out.push(ref.qr ? '학생 ' + who + '에는 QR 이 있는데 옆 학생 화면에는 없음' : '옆 학생 화면에는 QR 이 있는데 학생 ' + who + '에는 없음');
        if (side.hid && ref.hid && side.hid.slice().sort().join('|') !== ref.hid.slice().sort().join('|')) out.push('가려진 답이 다름');
        return out;
    }

    /* 한 번 누른 뒤의 화면들 → 규칙. 돌려줌: [{ id, name, ok, text, fix }]
       st = { slide, stage, stageName, open:[단계 키], steps:[{key,n,name}], resp(응답 장인지), reveal, openKeys:[풀이 연 key],
              on(설명 장을 띄웠는지) · mode('look' 👀 앞 화면을 보는 장 · 'phone' ✍️ 내 화면에서 하는 장) · q(응답 물음 { text, type, choices }) · lookBlank(앞을 볼 때 학생 화면을 비우는 사이트인지),
              board: { scale, title(전자칠판에 지금 보이는 장 제목) }, dup: 같은 물음 장 번호(0부터) 또는 -1, dupTitle,
              students: [{ dev, ready, step, steps:[함께 보이는 단계 — 이웃 단계 합치기면 둘], stepName, hscroll, pages(위아래 몇 화면 길이),
                           resp: null | { shown(눈에 보임), inView, q(보이는 물음), choices }, answerHidden:[key], hasKey,
                           band('look'·'phone'·''), quiet(안내 · 답 칸 말고는 첫 화면에 글이 없음), seen:[첫 화면 글 몇 줄], tabs, hid, own(화면을 스스로 그리는 행사형), screen }],
              side: 전자칠판 옆 학생 화면(발표 보기 ⇔ 나란히)을 같은 모양으로 읽은 것 (없으면 null) }
       새 칸(on · mode · q · board.title · side · 학생의 band · quiet …)이 없으면 그 규칙은 건너뜀 (예전 모양 그대로도 됨) */
    // 학생 화면이 그 단계를 보여 주는지: 넓은 가로 화면에서 이웃 단계를 합치면(docs/kit.md '이웃 단계 합치기') 탭 두 개가 함께 켜진다
    function onStep(s, k) { return s.step === k || !!(s.steps && s.steps.indexOf(k) >= 0); }
    function judge(st) {
        var out = [], S = st.students || [], name = function (k) { if (k === 'locked') return '🔒 기다리는 화면'; var f = (st.steps || []).filter(function (x) { return x.key === k; })[0]; return f ? stepLabel(f) : (k || '?'); };
        // ① 같은 단계: 전자칠판이 설명하는 단계 = 학생 화면 단계. 전자칠판에 보이는 장도 학생에게 알린 장(수업 문서)과 같아야 함
        var off = S.filter(function (s) { return s.ready && !onStep(s, st.stage); });
        var notJoined = S.filter(function (s) { return !s.ready; });
        var seenTitle = st.board && st.board.title, otherSlide = !!seenTitle && !!(st.slide && st.slide.title) && !sameText(seenTitle, st.slide.title);
        out.push(off.length || notJoined.length || otherSlide ? {
            id: 'same', name: '같은 단계', ok: false,
            text: notJoined.length ? notJoined.map(function (s) { return devName(s.dev); }).join('·') + ' 화면이 수업에 들어오지 못함.'
                : otherSlide ? '전자칠판에는 ‘' + plain(seenTitle) + '’ 장이 보이는데 학생 화면에는 ‘' + plain(st.slide.title) + '’ 장으로 알림.'
                : '전자칠판은 ‘' + name(st.stage) + '’ 인데 ' + off.map(function (s) { return devName(s.dev) + '은 ‘' + name(s.step) + '’'; }).join(', ') + ' 에 있음.',
            fix: notJoined.length || !otherSlide ? (st.open.indexOf(st.stage) < 0 ? '이 단계가 아직 학생에게 열리지 않음. 이 장 앞에 단계를 여는 장(그 단계 첫 장)이 있는지 보기.' : '학생 화면이 이 단계로 넘어가지 않음. 학생 페이지의 단계 단추를 확인하기.') : SITE_FIX
        } : { id: 'same', name: '같은 단계', ok: true, text: '전자칠판 ' + name(st.stage) + ' · ' + S.map(function (s) { return devName(s.dev) + ' ' + name(s.step); }).join(' · ') });
        // ② 잠긴 단계: 이 장 글이 시키는 단계가 학생 화면에서 잠겨 있음
        var s = st.slide || {}, said = [s.title, s.body, s.ask, st.reveal ? s.reveal : ''].join(' ');
        var locked = stepMentions(said, st.steps).filter(function (m) { return st.open.indexOf(m.key) < 0; });
        out.push(locked.length ? {
            id: 'lock', name: '잠긴 단계', ok: false,
            text: '이 장은 ‘' + locked.map(function (m) { return m.label || (m.n + '. ' + m.name); }).join('’·‘') + '’' + eul(locked[locked.length - 1].label || locked[locked.length - 1].name) + ' 말하는데 학생 화면에서는 아직 🔒 잠겨 있음.',
            fix: '이 장을 ‘' + stepLabel(locked[0]) + '’ 단계 첫 장으로 옮기면, 장을 넘길 때 그 단계가 함께 열림.'
        } : { id: 'lock', name: '잠김 없음', ok: true, text: '이 장이 말하는 단계가 학생 화면에 열려 있음' });
        // ③ 응답 칸: 📱 응답 장이면 학생 화면에 답 칸이 눈에 보여야 하고(내려야 보이면 ⚠), 그 물음 · 고를 답이 전자칠판과 같아야 함.
        //    풀이를 열어 '👀 앞 화면을 봐요'로 바뀐 뒤에는 답 칸을 찾지 않음(⑦ 앞을 볼 때가 봄). 응답 장이 아닌데 답 칸이 남아 있어도 ⚠
        var devs = function (a) { return a.map(function (x) { return devName(x.dev); }).join('·'); };
        if (st.resp && st.mode !== 'look') {
            var miss = S.filter(function (x) { return x.ready && !x.respNA && !(x.resp && x.resp.shown); }), below = S.filter(function (x) { return x.ready && x.resp && x.resp.shown && !x.resp.inView; });
            var wrongQ = st.q ? S.filter(function (x) { return x.ready && cardOn(x) && x.resp.q != null && !sameText(x.resp.q, st.q.text); }) : [];
            var wrongC = st.q && st.q.type === 'pick' ? S.filter(function (x) { return x.ready && cardOn(x) && x.resp.choices && !sameList(x.resp.choices, st.q.choices); }) : [];
            out.push(miss.length || below.length || wrongQ.length || wrongC.length ? {
                id: 'resp', name: '응답 칸', ok: false,
                text: miss.length ? devs(miss) + ' 화면에 답 칸이 안 보임.'
                    : wrongQ.length ? devs(wrongQ) + ' 답 칸의 물음(‘' + plain(wrongQ[0].resp.q) + '’)이 전자칠판 물음과 다름.'
                    : wrongC.length ? devs(wrongC) + ' 답 칸의 고를 답이 전자칠판과 다름.'
                    : devs(below) + ' 화면에서 답 칸이 화면 밖에 있어 내려야 보임.',
                fix: miss.length ? '응답 장의 물음과 고를 답이 비어 있지 않은지 보기.' : wrongQ.length || wrongC.length ? SITE_FIX : '학생 페이지의 이 단계 글을 줄이거나(✏ 학생 화면 고치기) 물음을 짧게 하기.'
            } : { id: 'resp', name: '응답 칸', ok: true, text: st.q ? '노트북 · 폰 모두 전자칠판과 같은 물음의 답 칸이 보임' : '노트북 · 폰 모두 답 칸이 보임' });
        } else {
            var stale = st.resp ? [] : S.filter(function (x) { return x.ready && cardOn(x); });
            out.push(stale.length ? { id: 'resp', name: '응답 칸', ok: false, text: '응답 장이 아닌데 ' + devs(stale) + ' 화면에 앞 물음의 답 칸이 남아 있음.', fix: SITE_FIX }
                : { id: 'resp', name: '응답 칸', ok: true, text: st.resp ? '풀이를 연 뒤 — 앞 화면 보기' : '응답 장 아님' });
        }
        // ④ 글 넘침: 전자칠판 글자를 많이 줄여야 들어감 · 프로젝터 글 80자 넘음 · 학생 화면 가로 스크롤
        var n = textLen(s), sc = st.board && st.board.scale, wide = S.filter(function (x) { return x.ready && x.hscroll > 1; }), why = [];
        if (sc && sc < MIN_SCALE) why.push('전자칠판 글자를 ' + Math.round(sc * 100) + '% 까지 줄여야 한 화면에 들어가기');
        if (n > MAX_TEXT) why.push('프로젝터 글이 ' + n + '자임 (기준 ' + MAX_TEXT + '자)');
        wide.forEach(function (x) { why.push(devName(x.dev) + ' 화면이 옆으로 ' + Math.round(x.hscroll) + 'px 넘침'); });
        out.push(why.length ? { id: 'over', name: '글 넘침', ok: false, text: why.join(' · ') + '.', fix: wide.length && !(n > MAX_TEXT) ? '학생 페이지의 넓은 표·그림을 확인하기.' : '긴 설명은 🔧 선생님용으로 옮기거나 장을 둘로 나누기.' }
            : { id: 'over', name: '글 넘침 없음', ok: true, text: '전자칠판 ' + (sc ? Math.round(sc * 100) + '%' : '답이 모인 뒤') + ' · ' + n + '자 · 가로 스크롤 없음' });
        // ⑤ 앞 장과 이어짐: 풀이를 열면 학생 화면의 짝 답도 열림 · 짝 답이 학생 화면에 있음 · 같은 물음을 두 번 묻지 않음
        var link = [], soft = '';
        // 짝 답이 없는 것은 흐름이 막히지는 않음 → '참고'(soft): 칩은 ✓, 목록에만
        if (s.key && !/^my-/.test(s.key) && s.ask && S.some(function (x) { return x.ready && x.hasKey === false; }) && !S.some(function (x) { return x.hasKey; }))
            soft = '참고: 이 장과 짝인 답(‘' + s.key + '’)이 학생 화면에 없음 — 풀이를 열어도 학생 화면에는 새로 열리는 것이 없음.';
        S.forEach(function (x) { if (x.ready && x.answerHidden && x.answerHidden.length) link.push('풀이를 열었는데 ' + devName(x.dev) + ' 화면에서는 ‘' + x.answerHidden.join('’·‘') + '’ 답이 아직 가려져 있음'); });
        if (st.dup >= 0) link.push((st.dup + 1) + '장 ‘' + plain(st.dupTitle) + '’ 과 같은 물음임 — 같은 것을 두 번 묻지 않음');
        out.push(link.length ? { id: 'link', name: '앞 장과 이어짐', ok: false, text: link.join(' · ') + '.', fix: st.dup >= 0 && link.length === 1 ? '두 장 가운데 하나의 물음을 바꾸거나 숨기기.' : '이 장의 물음 · 풀이를 학생 화면 답과 맞추기.' }
            : soft ? { id: 'link', name: '앞 장과 이어짐', ok: true, soft: true, text: soft }
            : { id: 'link', name: '앞 장과 이어짐', ok: true, text: st.openKeys && st.openKeys.length ? '연 풀이가 학생 화면에도 열림' : '앞뒤 장 연결에 걸린 것 없음' });
        // ⑥ 폰 스크롤 (2026-12-22 선생님 '스크롤을 최소화하는 방향으로'): 폰 화면이 위아래로 몇 화면 길이인지 — 길면 '참고'(흐름이 막히지는 않음)
        var ph = S.filter(function (x) { return x.ready && x.dev === 'phone' && x.pages > 0; })[0];
        out.push(!ph ? { id: 'scroll', name: '폰 스크롤', ok: true, text: '폰 화면 없음' }
            : ph.pages > LONG_PAGES ? { id: 'scroll', name: '폰 스크롤', ok: true, soft: true, text: '참고: 폰 화면이 위아래로 ' + ph.pages.toFixed(1) + '화면 길이임 — 이 장에 필요한 것만 첫 화면에 두면 학생이 스크롤하지 않음.' }
            : { id: 'scroll', name: '폰 스크롤', ok: true, text: '폰 ' + ph.pages.toFixed(1) + '화면 길이' });
        // ⑦ 앞을 볼 때 (2026-12-23 선생님 '앞을 보라고 할때는 화면에 아무것도 표시 안되게'): 👀 앞 화면을 보는 장이면 학생 화면(옆 학생 화면도)에는 안내 한마디만.
        //    화면을 스스로 그리는 행사형(own)은 보지 않음. 학생이 자기 화면을 써야 하는 장인데 👀 장으로 적으면 활동 중에 화면이 빔 → 그런 장은 ✍️ 장으로
        var all = S.concat(st.side ? [st.side] : []).filter(function (x) { return x && x.ready && !x.own; });
        if (st.on && st.mode === 'look' && st.lookBlank !== false) {
            var busy = all.filter(function (x) { return x.quiet === false; });
            out.push(busy.length ? {
                id: 'look', name: '앞을 볼 때', ok: false,
                text: '전자칠판을 보는 장인데 ' + busy.map(function (x) { return x.dev === 'side' ? '옆 학생 화면' : devName(x.dev) + ' 화면'; }).join(' · ') + '에 다른 글이 보임' + (busy[0].seen && busy[0].seen.length ? ' (‘' + String(busy[0].seen[0]).slice(0, 24) + '’ …)' : '') + '.',
                fix: SITE_FIX
            } : { id: 'look', name: '앞을 볼 때', ok: true, text: '전자칠판을 보는 장 — 학생 화면에는 안내만 보임' });
        } else out.push({ id: 'look', name: '앞을 볼 때', ok: true, text: st.on === false ? '설명 장을 띄우지 않음' : st.mode === 'look' ? '전자칠판을 보는 장 (화면을 비우지 않는 사이트)' : '학생이 자기 화면에서 하는 장' });
        // ⑧ 옆 학생 화면 (2026-12-23 선생님 '여전히 안맞아' — 전자칠판은 응답 물음인데 옆 학생 화면에는 답 칸 없이 다른 글이 보였음):
        //    발표 보기의 옆 학생 화면은 진짜 학생 화면과 같은 상태여야 함 (노트북과 견줌, 팀으로 들어가는 수업은 폰)
        var ref = S.filter(function (x) { return x.ready && x.dev === 'laptop'; })[0] || S.filter(function (x) { return x.ready; })[0];
        var sd = st.side && st.side.ready && ref ? sideDiff(st.side, ref, !!st.reveal) : [];
        out.push(sd.length ? { id: 'side', name: '옆 학생 화면', ok: false, text: '전자칠판 옆 학생 화면이 진짜 학생 화면과 다름: ' + sd.join(' · ') + '.', fix: SITE_FIX }
            : { id: 'side', name: '옆 학생 화면', ok: true, text: st.side && st.side.ready && ref ? '옆 학생 화면 = 학생 ' + devName(ref.dev) + ' (안내 · 답 칸 · 단계)' : '옆 학생 화면을 띄우지 않음' });
        // ⑨ 말하는 자리 (2026-12-24 실제 화면 점검: 작은 탭이 다르거나, 말하는 그래프가 화면 아래에 있거나, 잠긴 단계의 일을 시켰음):
        //    장의 key 와 짝인 자리([data-lesson-at])가 노트북 · 옆 학생 화면의 첫 화면에 보여야 함. 폰은 답만 하므로 보지 않음
        var pl = S.filter(function (x) { return x.dev === 'laptop'; }).concat(st.side ? [st.side] : []).filter(function (x) { return x && x.ready && x.at; });
        var lost = st.on && st.mode === 'phone' ? pl.filter(function (x) { return !x.at.inView; }) : [];
        out.push(lost.length ? { id: 'place', name: '말하는 자리', ok: false, text: '이 장이 말하는 자리가 ' + devs(lost) + '에서 ' + (lost[0].at.shown ? '화면 아래에 있어 내려야 보임.' : '안 보임 (잠긴 단계이거나 다른 작은 탭).'),
            fix: '이 장을 그 자리가 있는 단계로 옮기기. 단계가 맞다면 학생 페이지의 자리 표시(data-lesson-at)를 확인하기.' }
            : { id: 'place', name: '말하는 자리', ok: true, text: pl.length && st.mode === 'phone' ? '이 장이 말하는 자리가 학생 노트북 첫 화면에 보임' : '자리를 정해 둔 장이 아님' });
        // ⑩ 체험 수업 (2026-12-24 선생님 '교사용 전자칠판 화면은 안가져온거같아' · '계속 화면이 안맞는 오류가 발생해'):
        //    함께 만든 다른 수업(교사 연수의 로켓 · 플랑크)을 체험하는 장이면 전자칠판 · 학생 화면에 '눈에 보이는 수업'이 같아야 함. 그 수업이 없는 실험은 이 규칙이 없음
        if (st.visits) out.push(judgeVisit(st, S));
        return out;
    }
    /* key 'tr-go-<실험>' = ▶ 를 한 번 더 누르면 전자칠판(교사 화면)과 학생 화면에 함께 열림, 'tr-go-<실험>-<단계>' = 학생 화면만 그 단계로 바로 열리고 전자칠판에는 할 일이 남음(▶ 로 크게 볼 수 있음).
       st.visits = { 실험: { name, team(팀으로 들어가는 수업 = 폰만 열림) } }, board.visit = 전자칠판에 열린 수업 { exp } 또는 null, board.visitBtn = 여는 단추가 있는지,
       학생 · 옆 학생 화면의 visit = 위에 열린 수업 { exp, step, blank } 또는 null */
    // 풀이는 실험 등록(js/class-cloud.js visitKey) 한 곳 — 전자칠판 · 참가자 화면과 같은 규칙으로 (끝의 '-2' 같은 숫자는 같은 수업을 여는 또 다른 장)
    var CCK = (root && root.ClassCloud) || (typeof require === 'function' ? require('./class-cloud.js') : null);
    function visitKey(key) { return CCK.visitKey(key); }
    function judgeVisit(st, S) {
        var want = visitKey((st.slide || {}).key), b = st.board || {}, bv = b.visit || null, bad = [];
        var nm = function (e) { return e ? '‘' + ((st.visits[e] || {}).name || e) + '’ 수업' : '원래 수업 화면'; };
        if (want && !st.visits[want.exp]) bad.push('이 장이 여는 수업(' + want.exp + ')이 함께 만들어지지 않음');
        if (want && !bv && !b.visitBtn) bad.push('전자칠판에 ' + nm(want.exp) + '의 교사 화면을 여는 단추가 없음');
        if (bv && (!want || bv.exp !== want.exp)) bad.push('전자칠판에는 ' + nm(bv.exp) + '의 교사 화면이 떠 있음');
        var open = want && (want.step || bv) ? want.exp : '';
        S.concat(st.side && !bv ? [st.side] : []).forEach(function (s) {   // 교사 화면이 떠 있으면 옆 학생 화면은 그 뒤에 가려져 안 보임
            if (!s || !s.ready) return;
            var should = open && !((st.visits[open] || {}).team && s.dev !== 'phone') ? open : '', got = s.visit ? s.visit.exp : '';
            if (got !== should) bad.push(devName(s.dev) + '에는 ' + nm(got) + '이 보임 (전자칠판과 맞는 것은 ' + nm(should) + ')');
            else if (should && want.step && s.visit.step !== want.step) bad.push(devName(s.dev) + '이 ' + nm(got) + '의 할 일 단계(' + want.step + ')에 있지 않음');
            else if (should && want.step && s.visit.blank) bad.push(devName(s.dev) + '에서 할 일이 있는 장인데 ' + nm(got) + '이 비어 있음');
        });
        return bad.length ? { id: 'visit', name: '체험 수업', ok: false, text: bad.join(' · ') + '.', fix: SITE_FIX }
            : { id: 'visit', name: '체험 수업', ok: true, text: want ? (bv ? '전자칠판과 학생 화면에 ' + nm(want.exp) + '이 함께 열려 있음' : want.step ? '학생 화면이 ' + nm(want.exp) + '의 할 일 단계임' : '▶ 를 한 번 더 누르면 ' + nm(want.exp) + '이 함께 열림') : '체험 장 아님' };
    }
    // 같은 장을 여러 번 본 결과(물음 → 풀이)를 하나로: 같은 id 가 한 번이라도 걸리면 걸림
    function merge(a, b) {
        if (!a) return b; if (!b) return a;
        return a.map(function (x) { var y = b.filter(function (z) { return z.id === x.id; })[0]; return y && ((!y.ok && x.ok) || (y.soft && x.ok && !x.soft) || (y.id === 'visit' && y.ok && x.ok)) ? y : x; });   // 체험 수업은 지금 걸음의 설명으로 (열기 전 → 함께 열림)
    }

    var LONG_PAGES = 1.5;   // 폰 화면 길이가 이 배수를 넘으면 '참고'
    // 수업 자료(장)를 고쳐서는 풀리지 않는 걸림 — 사이트 코드가 화면을 맞추지 못한 것
    var SITE_FIX = '수업 자료를 고쳐서 풀리는 문제가 아님. 사이트가 화면을 맞추지 못한 것이니 이 화면을 찍어 알리기.';
    var api = { judge: judge, visitKey: visitKey, onStep: onStep, merge: merge, stepMentions: stepMentions, dupAsks: dupAsks, textLen: textLen, plain: plain, sameText: sameText, sideDiff: sideDiff, MAX_TEXT: MAX_TEXT, MIN_SCALE: MIN_SCALE };
    if (!root || !root.document || !root.document.getElementById('lfApp')) return api;

    // ================= 화면 (projects/lesson-flow.html) =================
    var doc = root.document, $ = function (id) { return doc.getElementById(id); };
    var CC = root.ClassCloud, LS = root.LessonSlides, Store = root.LabStore, P = root.parent && root.parent !== root ? root.parent : null;
    var host = (function () { try { return P && P.LessonFlowHost ? P.LessonFlowHost : null; } catch (e) { return null; } })();
    var exp = (/[#&?]exp=([a-z0-9]+)/.exec(location.hash + location.search) || [])[1] || '';
    var st = { exp: exp, ready: false, far: -1, pages: {}, flow: '', def: null, slides: [], gates: [], steps: [], res: [], log: [], cur: -1, running: false, busy: false, sum: false, view: -1, space: '', code: '', seatKey: '', seatOld: null, layOld: null, team: false, known: null, capMs: 0, visitSeats: [] };
    var notes = null;   // 💬 코멘트 부품 (없으면 null)
    var LAY_KEY = 'ct-present-layout';   // js/class-teacher.js 가 기억하는 발표 보기 배치 ('deck' = ⬜ 설명만)
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function frame(id) { try { var f = $(id), w = f.contentWindow, d = w && w.document; return d && d.body ? { w: w, d: d } : null; } catch (e) { return null; } }
    function count(t) { $('lfCount').innerHTML = t; }
    /* 학생 화면 하나(창 w)에서 '눈에 보이는 것'을 읽음 (2026-12-23). 예전 점검은 칸이 문서에 '있는지'만 봐서, 가려져 안 보이는 답 칸도 보인다고 했고
       답 칸 아래에 다른 글이 함께 보여도 몰랐음 → 눈에 보이는지(display · visibility · 투명 · 다른 것에 덮임)를 따짐.
       band: 맨 위 안내('look' 👀 · 'phone' ✍️ · '' 없음) · card: 보이는 답 칸 · quiet: 안내와 답 칸 말고는 첫 화면에 보이는 글이 없음 · seen: 그 글 몇 줄
       tabs: 고른 작은 탭 · hid: 가려 둔 답 key · own/screen: 화면을 스스로 그리는 행사형(필름통 로켓)과 그 화면 이름 */
    /* 앞을 볼 때 학생 화면을 비우는 사이트인지 (2026-12-23 '앞을 보라고 할때는 화면에 아무것도 표시 안되게' — css/class-share.css 의 html.cs-blank 규칙, js/class-share.js bandDraw).
       그 규칙이 학생 페이지 스타일에 있으면 ⑦ 앞을 볼 때를 지켜야 함. 없는 사이트(비우기를 넣기 전 · 뺀 뒤)에서는 ⑦ 을 보지 않음 —
       켜졌는지는 tests/lesson-match.known.json 의 site.lookBlank 에 적어 두어, 모르는 새 꺼지면 PR 자동 시험이 알림 */
    function blankSite(w) {
        if (w.__lfBlank != null) return w.__lfBlank;
        var on = false;
        try {
            Array.prototype.forEach.call(w.document.styleSheets, function (sh) {
                var rs; try { rs = sh.cssRules; } catch (e) { return; }
                Array.prototype.forEach.call(rs || [], function (r) { if (!on && r.selectorText && r.selectorText.indexOf('cs-blank') >= 0) on = true; });
            });
        } catch (e) { /* 무시 */ }
        if (w.document.readyState === 'complete') w.__lfBlank = on;   // 스타일을 다 받은 뒤의 답만 기억
        return on;
    }
    function facts(w) {
        var d = w.document, H = w.innerHeight, W = w.innerWidth;
        var vis = function (el) { return !!(el && el.getClientRects().length) && (!el.checkVisibility || el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })); };
        var txt = function (el) { return plain(el ? el.textContent : ''); };
        var band = d.querySelector('.cs-look-band'), bandOn = !!band && !band.hidden && vis(band);
        var card = d.querySelector('.cs-resp'), cardOn = !!card && !card.hidden && vis(card), cr = cardOn ? card.getBoundingClientRect() : null;
        var app = d.getElementById('ev-app');
        var tabs = Array.prototype.filter.call(d.querySelectorAll('.subtabs [aria-selected="true"]'), vis).map(function (b) { return b.getAttribute('data-subtab') || b.getAttribute('data-tab') || txt(b).slice(0, 12); });
        var hid = Array.prototype.map.call(d.querySelectorAll('[data-lesson-answer].cs-ans-hide'), function (e) { return e.getAttribute('data-lesson-answer'); });
        // 첫 화면에 보이는 글 (안내 띠 · 답 칸은 빼고): 글 조각마다 화면 안에 있고, 그 자리 맨 위에 있는 것이 그 글인지
        var seen = [], tw = d.createTreeWalker(d.body, 4, null), n, last = null;
        while ((n = tw.nextNode())) {
            var t = n.nodeValue.replace(/\s+/g, ' ').trim(); if (!t) continue;
            var el = n.parentElement; if (!el || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|OPTION)$/.test(el.tagName)) continue;
            if ((band && band.contains(el)) || (card && card.contains(el)) || !vis(el)) continue;
            var rg = d.createRange(); rg.selectNodeContents(n);
            var rs = rg.getClientRects(), hit = false;
            for (var i = 0; i < rs.length && !hit; i++) {
                var r = rs[i]; if (r.width < 1 || r.height < 1 || r.bottom <= 0 || r.top >= H || r.right <= 0 || r.left >= W) continue;
                var top = d.elementFromPoint(Math.min(W - 1, Math.max(0, (r.left + r.right) / 2)), Math.min(H - 1, Math.max(0, (Math.max(r.top, 0) + Math.min(r.bottom, H)) / 2)));
                hit = !!top && (top === el || el.contains(top) || top.contains(el));
            }
            if (!hit) continue;
            var blk = el.closest('h1,h2,h3,h4,p,li,td,th,label,button,summary,figcaption,a,div,section') || el;
            if (blk === last && seen.length) seen[seen.length - 1] += ' ' + t; else if (seen.length < 60) seen.push(t);
            last = blk;
        }
        return {
            band: bandOn ? (band.classList.contains('phone') ? 'phone' : 'look') : '', bandText: bandOn ? txt(band) : '',
            card: cardOn ? { q: txt(card.querySelector('.cs-resp-q')).replace(/^📱\s*/, ''), choices: Array.prototype.map.call(card.querySelectorAll('.cs-resp-choices button'), function (b) { return txt(b).replace(/^[A-F]\s+/, '').replace(/\s*✔$/, ''); }), inView: cr.top < H - 20 && cr.bottom > 0 } : null,
            qr: Array.prototype.some.call(d.querySelectorAll('.cs-phonecard .cs-qr, .pd-qr'), vis), quiet: !seen.length, seen: seen.slice(0, 8).map(function (x) { return x.slice(0, 60); }), tabs: tabs, hid: hid,
            own: !!app, screen: app ? app.getAttribute('data-screen') || '' : '', blanks: blankSite(w)
        };
    }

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
    /* 편집 화면을 연 뒤에 사이트의 수업 자료가 바뀌었으면(배포) 편집 화면은 예전 자료를 들고 있어 점검에도 예전 장이 보임 (2026-12-24 선생님 '변경내용이 반영 안되어있어')
       → 방금 새로 불러온 기본 자료와 편집 화면의 기본 자료를 견줘, 다르면 새로 고침을 알림 */
    function staleCheck() {
        var S = null; try { S = P && P.LessonSlides; } catch (e) { return; }
        if (!S || !S.loadBase) return;
        Promise.all([LS.loadBase(exp), S.loadBase(exp)]).then(function (r) {
            if (!r[0] || !r[1] || JSON.stringify(r[0]) === JSON.stringify(r[1])) return;
            var n = doc.createElement('div'), t = doc.createElement('span'), b = doc.createElement('button');
            n.className = 'lf-stale'; n.id = 'lfStale'; n.setAttribute('role', 'alert');
            t.textContent = '⚠ 이 편집 화면을 연 뒤에 사이트의 수업 자료가 바뀜. 지금 보이는 것은 예전 장임.';
            b.type = 'button'; b.className = 'kit-btn primary'; b.textContent = '새로 고침';
            b.addEventListener('click', function () { P.location.reload(); });
            n.append(t, b); $('lfStrip').parentNode.insertBefore(n, $('lfStrip')); layout();
        }, function () { /* 못 견주면 그대로 */ });
    }
    function start() {
        if (!exp || !CC || !CC.EXPS[exp] || !CC.gateSteps(exp, '')) { count('⚠ 단계를 여는 실험이 아님'); return; }
        if (!(Store && Store.demo && Store.demo.on)) { count('⚠ 개발자 모드가 아님'); return; }
        var E = CC.EXPS[exp];
        $('lfExp').textContent = (E.icon || '') + ' ' + E.name;
        st.team = !!E.team;
        st.gates = CC.gateSteps(exp, '').slice();
        // 단계 이름에 제 숫자가 있는 수업('1교시 로켓 체험' · '1차시 · 뚜껑 열리는 시간')은 보여 줄 때 그 이름 그대로(label) —
        //   순번을 앞에 붙이면 1교시가 '2 교시 로켓 체험'으로 보였음(2026-12-24). 장이 말하는 단계 찾기(stepMentions)는 예전처럼 n · name 으로
        var rawName = function (k) { return String(CC.stepName(exp, k, '') || k); }, ownNo = st.gates.some(function (k) { return OWN_NO_RE.test(rawName(k)); });
        st.steps = st.gates.map(function (k, i) { var o = { key: k, n: i + 1, name: rawName(k).replace(/^\d+\s*[.·]?\s*/, '') }; if (ownNo) o.label = rawName(k); return o; });
        var own = flowDef();
        // 부모(편집 화면)가 준 자료를 내 창에도 둠 → 전자칠판 틀(발표 보기)의 LessonSlides.load 가 이것을 씀
        if (own) { root.LAB_FLOW_DEF = { exp: exp, def: own }; staleCheck(); }
        (own ? Promise.resolve(own) : LS.loadBase(exp)).then(function (def) {
            if (!def) { count('⚠ 이 실험에는 설명 장이 없음'); return; }
            st.def = def; st.slides = buildSlides();
            st.res = st.slides.map(function () { return null; });
            var d = (Store.demo.classes(CC) || []).filter(function (x) { return x.exp === exp; })[0];
            if (!d) { count('⚠ 예시 수업이 없음'); return; }
            st.code = d.code; st.teamName = '번개'; st.space = ('cdemo' + exp + '000000000000000000000000').slice(0, 24);
            drawStrip(); drawBottom();
            openVisits().then(openFrames);
        });
    }
    /* 함께 만든 다른 수업(실험 등록의 visits — 교사 연수의 로켓 · 플랑크): 학생 화면이 체험 장에서 그 수업을 스스로 엶(js/training.js).
       점검에서 그 화면에 멈춰 있지 않게 교사가 할 일을 미리 해 둠 — 보고서 실험은 단계를 모두 열고, 팀 이름 수업은 1팀 자리를 풂.
       (2026-12-24 선생님 '처음에 입장을 안하면 계속 제자리에 있네, 검증단계에서는 그냥 넘어가도록') */
    function openVisits() {
        return Promise.all((Store.demo.classes(CC) || []).filter(function (d) { return (CC.EXPS[exp].visits || []).indexOf(d.exp) >= 0; }).map(function (d) {
            var key = 'class-share:me:' + d.code, space = ('cdemo' + d.exp + '000000000000000000000000').slice(0, 24);
            try { st.visitSeats.push([key, localStorage.getItem(key)]); localStorage.removeItem(key); } catch (e) { /* 무시 */ }
            return CC.EXPS[d.exp].team ? CC.teamRelease(space, 1) : null;   // 단계는 전자칠판이 염 (js/class-teacher.js)
        })).then(null, function () { /* 못 열어도 점검은 그대로 */ });
    }
    // 학생 화면 위에 열린 다른 수업의 틀 (없으면 null)
    function visitFrame(id) {
        var F = frame(id), f = F && F.d.querySelector('#tr-go:not([hidden]) iframe:not([hidden])');
        try { return f && f.contentDocument && f.contentDocument.body && f.contentDocument.readyState === 'complete' ? { w: f.contentWindow, d: f.contentDocument } : null; } catch (e) { return null; }
    }
    // 그 틀에서도 → ← 키가 먹게 하고, 팀 이름을 물으면 점검 학생이 대신 들어감
    setInterval(function () {
        ['lfLaptop', 'lfPhone'].forEach(function (id) {
            var V = visitFrame(id); if (!V) return;
            if (!V.w.__lfKeys) { V.w.__lfKeys = true; V.w.addEventListener('keydown', onKey, true); }
            if (!V.w.__lfTeam && enterTeam(V, '번개')) V.w.__lfTeam = true;
        });
    }, 300);
    // 팀 이름 칸이 있으면 이름을 넣고 시작을 누름 → 눌렀으면 true
    function enterTeam(F, name) {
        var nm = F && F.d.getElementById('ev-name'), go = nm && F.d.getElementById('ev-start');
        if (!go) return false;
        nm.value = name; nm.dispatchEvent(new F.w.Event('input', { bubbles: true })); go.click();
        return true;
    }
    function openFrames() {
        // 학생 자리(1조 1번)는 이 브라우저 저장소에 — 같은 반 코드로 참여했던 진짜 자리는 닫을 때 되돌림
        st.seatKey = 'class-share:me:' + st.code;
        try { st.seatOld = localStorage.getItem(st.seatKey); localStorage.setItem(st.seatKey, JSON.stringify({ c: st.code, jo: 1, num: 1 })); } catch (e) { /* 무시 */ }
        // 전자칠판은 '⇔ 나란히'로 열어 옆 학생 화면도 함께 점검 — 선생님이 '⬜ 설명만'으로 써 왔으면 닫을 때 되돌림
        try { st.layOld = localStorage.getItem(LAY_KEY); localStorage.removeItem(LAY_KEY); } catch (e) { /* 무시 */ }
        var url = CC.studentUrl(location.origin + location.pathname.replace(/\/projects\/[^/]*$/, ''), exp, st.code, '');
        $('lfBoard').src = 'class-teacher.html?demo=1#class=' + st.space + '&view=present';
        if (!st.team) $('lfLaptop').src = url + '&device=laptop';   // 틀 안 ?device= 는 그 틀에서만 (js/lab-ui.js)
        var ph = function () { $('lfPhone').src = url + '&device=phone'; };
        // 예시 수업의 팀 자리는 다 차 있음 → 1팀 자리를 풀고 그 이름으로 들어감 (선생님 '🔁 팀 자리 넘기기'와 같음)
        if (st.team) CC.teamRelease(st.space, 1).then(ph, ph); else ph();
        layout();
        count('⏳ 세 화면을 여는 중…');
        ready().then(function (ok) {
            if (!ok) { count('⚠ 화면을 열지 못함 — ↻ 다시 열기'); return; }
            st.ready = true; drawRunBtn();
            count(st.slides.length + '장 · → 키나 ‘다음 장 ▶’ 로 한 장씩 넘기며 점검하기');
            // 학생 페이지가 편집 단추(✏️)를 띄우면 숨김 — 학생은 보지 않는 단추
            ['lfLaptop', 'lfPhone'].forEach(function (id) { hideTeacherBits(id); $(id).addEventListener('load', function () { hideTeacherBits(id); }); });
            boardKeys(); $('lfBoard').addEventListener('load', boardKeys);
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
                count('🔒 점검 중에는 학생 화면에서 다른 페이지로 가지 않음');
            }, true);
        }
        if (!F.d.getElementById('lf-hide')) { var s = F.d.createElement('style'); s.id = 'lf-hide'; s.textContent = '.lab-edit-fab{display:none!important}'; F.d.head.appendChild(s); }
    }
    // 전자칠판 발표 보기 설명 장이 뜨고, 학생 화면이 수업에 들어올 때까지
    function ready() {
        var t0 = Date.now(), typed = false;
        return (function loop() {
            if (st.team && !typed) typed = enterTeam(frame('lfPhone'), st.teamName);   // 1팀 자리를 풀어 둔 것을 같은 이름으로 이어 받음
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
        var F = dev === 'side' ? sideFrame() : frame(id);
        if (!F) return { dev: dev, ready: false };
        var d = F.d, w = F.w, L0 = cdoc && cdoc.lesson, app = d.getElementById('ev-app'), f = facts(w);
        var more = function (o) { o.band = f.band; o.quiet = f.quiet; o.seen = f.seen; o.tabs = f.tabs; o.hid = f.hid; o.own = f.own; o.screen = f.screen; o.blanks = f.blanks; o.visit = visitIn(d, cdoc); o.qr = f.own || d.documentElement.classList.contains('cs-blank') ? null : f.qr; return o; };
        if (app) {   // 행사형(필름통 로켓): 단계 단추 대신 한 화면씩 — 🔒 기다리는 화면이면 이 단계가 아님
            var scr = app.getAttribute('data-screen') || '';
            return more({ dev: dev, ready: !!scr && scr !== 'enter', step: scr === 'locked' ? 'locked' : (L0 && L0.stage) || '', hscroll: Math.max(0, d.documentElement.scrollWidth - w.innerWidth), resp: null, respNA: true, answerHidden: [], hasKey: null });
        }
        var btns = Array.prototype.slice.call(d.querySelectorAll('nav.steps button[data-step], nav.tabs button[data-tab]'));
        // 넓은 가로 화면에서 이웃 단계를 합치면(js/kit/frame.js data-join) 고른 탭 옆 탭에 .kit-also 가 켜지고, 수업에는 뒤 단계로 알린다
        // → steps 는 함께 보이는 단계 모두(탭 순서), step 은 고른 탭
        var on = function (b) { return b.getAttribute('aria-selected') === 'true' || b.classList.contains('kit-also'); };
        var pick = btns.filter(function (b) { return b.getAttribute('aria-selected') === 'true'; })[0];
        var keys = btns.filter(on).map(function (b) { return LS.gateOf(b.getAttribute('data-step') || b.getAttribute('data-tab'), st.flow); });
        var key = pick ? LS.gateOf(pick.getAttribute('data-step') || pick.getAttribute('data-tab'), st.flow) : '';
        // 발표용(전자칠판 옆 학생 화면)은 자리 없이 열리므로 단계 탭만 있으면 됨
        var joined = dev === 'side' || !!(d.querySelector('#cs-cjoined') && !d.querySelector('#cs-cjoined').hidden) || d.documentElement.classList.contains('cs-look') || !!d.querySelector('.cs-locked');
        var r = d.querySelector('.cs-resp');
        var L = cdoc && cdoc.lesson, open = (cdoc && cdoc.lessonOpen) || [], hidden = [];
        open.forEach(function (k) { var el = d.querySelector('[data-lesson-answer="' + k + '"]'); if (el && el.classList.contains('cs-ans-hide')) hidden.push(k); });
        var sk = L && L.key ? L.key : '';
        // 이 장이 말하는 자리: 보이는지(shown) · 띠와 단계 탭 아래 첫 화면 안인지(inView). 조 공유 칸은 옆 학생 화면에 없는 것이 정상이라 거기서는 안 봄
        var at = null, ats = sk && L.on ? Array.prototype.slice.call(d.querySelectorAll('[data-lesson-at~="' + sk + '"]')) : [];
        if (dev === 'side') ats = ats.filter(function (el) { return !el.closest('#share-mount, .cs-share'); });
        if (ats.length) {
            var on2 = ats.filter(function (el) { return el.getClientRects().length; }).pop(), ar = on2 && on2.getBoundingClientRect(), cover = 0;
            Array.prototype.forEach.call(d.querySelectorAll('.cs-look-band, .cs-resp, nav.steps'), function (el) { if (el.getClientRects().length) cover = Math.max(cover, el.getBoundingClientRect().bottom); });
            // 단계 탭이 아직 제자리(위에 안 붙음)여도 자리는 그 아래에 있음. 24px = 제목 한 줄은 보여야 함
            at = { shown: !!on2, inView: !!on2 && ar.bottom > cover + 8 && ar.top < w.innerHeight - 24 };
        }
        return more({
            at: at, dev: dev, ready: joined && !!key, step: key, steps: keys, hscroll: Math.max(0, d.documentElement.scrollWidth - w.innerWidth), pages: d.documentElement.classList.contains('cs-blank') ? 1 : Math.round(d.documentElement.scrollHeight / w.innerHeight * 10) / 10,   // 앞을 보는 장은 화면을 비움 = 스크롤 없음
            // 답 칸: 눈에 보일 때만 shown (visibility 로 가린 것은 문서에 자리가 있어도 안 보임)
            resp: r ? { shown: !!f.card, inView: !!f.card && f.card.inView, q: f.card ? f.card.q : null, choices: f.card ? f.card.choices : null } : null,
            answerHidden: hidden, hasKey: sk ? !!d.querySelector('[data-lesson-answer="' + sk + '"]') : null
        });
    }
    // 학생 화면 위에 열려 '눈에 보이는' 다른 수업 (js/training.js goOpen) → { exp, step, blank } 또는 null
    function visitIn(d, cdoc) {
        var f = d.querySelector('#tr-go:not([hidden]) iframe:not([hidden])'), vs = (cdoc && cdoc.setup && cdoc.setup.visits) || {}; if (!f) return null;
        var c = ''; try { c = new URL(f.src).searchParams.get('c') || ''; } catch (e) { /* 무시 */ }
        var o = { exp: Object.keys(vs).filter(function (k) { return String(vs[k].c) === c; })[0] || '?', step: '', blank: false };
        try { var x = f.contentDocument, b = x.querySelector('nav.steps button[data-step][aria-selected="true"]'); o.step = b ? b.getAttribute('data-step') : ''; o.blank = x.documentElement.classList.contains('cs-blank'); } catch (e) { /* 여는 중 */ }
        return o;
    }
    // 이 수업이 함께 만든 수업들 (없으면 null → 규칙 ⑩ 를 보지 않음)
    function visitList() {
        var l = CC.EXPS[exp].visits; if (!l) return null;
        var o = {}; l.forEach(function (k) { var e = CC.expInfo(k); o[k] = { name: e ? e.name : k, team: !!CC.EXPS[k].team }; }); return o;
    }
    // 전자칠판 옆 학생 화면: 발표 보기(⇔ 나란히) 안의 틀 — 설명만(⬜) 보기면 없음
    function sideFrame() {
        var B = frame('lfBoard'); if (!B) return null;
        try { var f = B.d.getElementById('presentFrame'), w = f && f.getClientRects().length ? f.contentWindow : null, d = w && w.document; return d && d.body && /present=1/.test(w.location.search) ? { w: w, d: d } : null; } catch (e) { return null; }
    }
    function sideState(cdoc) { return sideFrame() ? student('side', 'side', cdoc) : null; }
    function boardVisit(B) {
        var f = B.d.querySelector('#ctVisit:not([hidden]) iframe'); if (!f) return null;
        try { return { exp: new URL(f.src).searchParams.get('visit') || '?' }; } catch (e) { return { exp: '?' }; }
    }
    function boardState() {
        var B = frame('lfBoard'); if (!B) return {};
        var box = B.d.getElementById('pSlides'), v = box ? parseFloat(B.w.getComputedStyle(box).getPropertyValue('--ls-scale')) : NaN;
        var t = box && box.getClientRects().length ? box.querySelector('.ls-slide .ls-title') : null;
        // 응답 장에 모인 답 수: 답이 모이면 전자칠판이 그 목록까지 넣느라 글자를 더 줄임 — 그것은 장에 쓴 글의 길이가 아님
        var nb = box ? box.querySelector('.ls-resp .ls-rnote b') : null, got = nb ? parseInt(nb.textContent, 10) || 0 : 0;
        return { scale: isFinite(v) ? v : 1, title: t ? plain(t.innerHTML) : '', answers: got, visit: boardVisit(B), visitBtn: !!B.d.querySelector('#pSlides .ct-visit-open') };
    }
    // 학생 화면 하나의 눈에 보이는 상태를 한 줄로 (수업에 들어왔는지 · 단계 · 맨 위 안내 · 비었는지 · 답 칸과 물음 · 작은 탭 · 가려진 답 · 행사형 화면 이름)
    //  '없음'은 모두 같은 값으로 적음: 답 칸을 한 번 띄웠던 화면(칸이 문서에 남아 있음)과 새로 연 화면(칸이 아예 없음)은 눈에는 같은 화면
    function sigKey(s) {
        var card = !!(s.resp && s.resp.shown);
        return JSON.stringify([!!s.ready, s.step || '', s.band || '', !!s.quiet, card, (card && s.resp.q) || '', (s.tabs || []).join('|'), (s.hid || []).slice().sort().join('|'), s.screen || '', s.visit ? s.visit.exp + '-' + s.visit.step + (s.visit.blank ? '-blank' : '') : '']);
    }
    /* 지금 새로 들어온(또는 새로 고침한) 학생 화면이, 계속 따라온 학생 화면과 같은 화면이 되는지 — 같은 주소를 화면 밖 틀에 새로 열어 읽음.
       점검 중인 학생 화면은 건드리지 않음 (그 화면을 새로 고쳐서 달라지면 그 뒤 장들이 줄줄이 걸려 보이기 때문).
       같아질 때까지 기다리고(많아야 maxMs), 돌려줌: { fresh: 새로 연 화면들, live: 계속 따라온 화면들 } (student 와 같은 모양).
       quickMs: 이미 기록해 둔 걸림(새로 열면 다른 화면이 되는 장)을 다시 볼 때 — 수업에 들어온 뒤 그 시간 동안 다른 채 그대로면 더 기다리지 않음 */
    function fresh(maxMs, quickMs) {
        var cap = maxMs > 0 ? maxMs : 6000, quick = quickMs > 0 ? quickMs : 0;
        var ids = st.team ? [['lfPhone', 'phone']] : [['lfLaptop', 'laptop'], ['lfPhone', 'phone']];
        return classDoc().then(function (c) {
            var made = ids.map(function (x) {
                var f = doc.createElement('iframe'), wh = SIZES[x[0]];
                f.id = x[0] + 'Fresh'; f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1; f.title = '새로 연 학생 화면';
                f.style.cssText = 'position:fixed;left:-9000px;top:0;border:0;width:' + wh[0] + 'px;height:' + wh[1] + 'px';
                f.src = $(x[0]).getAttribute('src');
                doc.body.appendChild(f);
                return { id: f.id, dev: x[1], live: x[0], el: f };
            });
            var t0 = Date.now(), was = '', since = 0;
            return (function loop() {
                var out = made.map(function (m) { return student(m.id, m.dev, c); }), live = made.map(function (m) { return student(m.live, m.dev, c); });
                var now = out.map(sigKey).join('\n'), t = Date.now();
                if (now !== was) { was = now; since = t; }
                var same = now === live.map(sigKey).join('\n'), still = t - since, in_ = out.every(function (x) { return x.ready; });
                if ((same && still >= 150) || (quick && in_ && still >= quick) || t - t0 > cap) { made.forEach(function (m) { m.el.remove(); }); return { fresh: out, live: live }; }
                return wait(150).then(loop);
            })();
        });
    }
    /* 학생 화면이 전자칠판을 따라올 때까지 기다렸다가 읽음.
       화면이 따라오는 데는 시간이 조금 걸림 → 때를 타는 규칙(SYNC)에 걸려 있으면 풀릴 때까지 다시 읽고, 끝까지(많아야 3초 · st.capMs) 걸려 있을 때만 걸림으로 봄.
       그래야 느린 기기 · 자동 시험에서 '아직 덜 따라온 화면'을 어긋남으로 잘못 잡지 않고, 걸림은 늘 '기다려도 안 맞는 화면'을 뜻함.
       st.known = { 장 번호(0부터): { 규칙 id: true } } (자동 시험이 넣어 줌 — 이미 기록해 둔 걸림)은 기다리지 않고 바로 읽음 */
    var SYNC = { same: 1, resp: 1, link: 1, look: 1, side: 1, place: 1, visit: 1 };
    function snapshot(maxMs) {
        var cap = maxMs > 0 ? maxMs : (st.capMs > 0 ? st.capMs : 3000);
        return classDoc().then(function (c) {
            if (!c) return null;
            var L = c.lesson || {}, idx = slideIndex(L), t0 = Date.now();
            var si = CC.stageInfo(exp, c.stage, st.flow), open = si ? (si.all ? st.gates.slice() : si.keys) : [];
            var ids = st.team ? [['lfPhone', 'phone']] : [['lfLaptop', 'laptop'], ['lfPhone', 'phone']];
            var known = (st.known && st.known[idx]) || {}, judged = idx >= 0 && idx >= st.far;   // 되돌아온 장은 판정하지 않음 → 기다리지도 않음
            /* 전자칠판은 장에 도착했을 때 한 번만 읽음: 개발자 모드에서는 응답 장을 띄우면 예시 학생 답이 조금씩(무작위로) 들어와
               전자칠판이 그 목록을 넣느라 글자를 더 줄임 → 늦게 읽을수록 값이 달라져 잴 때마다 결과가 달랐음. 답이 이미 들어온 뒤면 글자 크기는 재지 않음(scale null) */
            var board = boardState();
            if (L.q && board.answers > 0) board.scale = null;
            var was = '';
            return (function loop() {
                var S = ids.map(function (x) { return student(x[0], x[1], c); }), side = sideState(c), el = Date.now() - t0;
                var sn = { idx: idx, L: L, c: c, open: open, S: S, side: side, board: board };
                // 두 번 이어 읽어도 같을 때(화면이 바뀌는 중이 아님)
                var now = S.concat(side ? [side] : []).map(sigKey).join('\n');
                var calm = now === was; was = now;
                var clean = S.every(function (s) { return s.ready; }) && (!judged || judgeSnap(sn).every(function (r) { return r.ok || !SYNC[r.id] || known[r.id]; }));
                if ((calm && clean) || el > cap) return sn;
                return wait(clean ? 120 : 200).then(loop);
            })();
        });
    }
    function record(sn) {
        if (!sn || sn.idx < 0) return;
        var x = st.slides[sn.idx];
        st.reveal = !!(sn.L && sn.L.reveal);   // 물음 장에서 ▶ 한 번 더 = 풀이 열기 (같은 장)
        // 앞 장으로 되돌아온 장은 판정하지 않음 (학생 화면은 수업에서도 뒤 단계에 남을 수 있음) — 앞으로 넘길 때 본 결과가 그 장의 결과
        if (sn.idx < st.far) return;
        // 체험 장을 떠났는데 그동안 전자칠판에 교사 화면이 한 번도 안 열렸으면 그 장의 걸림 (▶ 를 눌러도 안 열린 것)
        //   단계가 적힌 장(보고서 쓰기 · AI 시험)은 ▶ 가 바로 다음 장 — 학생 화면이 그 단계에 있는지만 봄(judgeVisit), 크게 보기는 장의 단추로만
        var pv = sn.idx > st.far && st.slides[st.far] && visitKey(st.slides[st.far].slide.key);
        if (pv && !pv.step && st.res[st.far] && !st.log.some(function (g) { return g.k === st.far && g.visit; })) {
            var miss = { id: 'visit', name: '체험 수업', ok: false, text: '▶ 를 눌러 넘기는 동안 전자칠판에 교사 화면이 열리지 않음.', fix: SITE_FIX };
            st.res[st.far] = merge(st.res[st.far], [miss]);
        }
        st.far = sn.idx;
        var ph = (sn.S || []).filter(function (x) { return x.dev === 'phone' && x.ready && x.pages > 0; })[0];
        if (ph) st.pages[sn.idx] = Math.max(st.pages[sn.idx] || 0, ph.pages);
        var r = judgeSnap(sn);
        st.res[sn.idx] = merge(st.res[sn.idx], r);
        // 걸음마다 읽은 것 (시험 · 도구 tools/lesson-match.cjs 가 봄): 장 · 풀이 · 전자칠판 종류 · 화면들 · 이 걸음에서 걸린 규칙 · 누른 뒤 화면이 맞춰지기까지 걸린 시간
        st.log.push({ k: sn.idx, visit: (sn.board && sn.board.visit) || null, reveal: !!sn.L.reveal, mode: sn.L.mode === 'phone' ? 'phone' : 'look', resp: !!sn.L.q, lookBlank: lookBlank(sn), ms: st.pressAt ? Date.now() - st.pressAt : null, side: sn.side || null, students: sn.S, bad: r.filter(function (c) { return !c.ok; }).map(function (c) { return { id: c.id, text: c.text }; }) });
        st.pressAt = 0;
    }
    // 앞을 볼 때 화면을 비우는 사이트인지 (학생 화면 · 옆 학생 화면 가운데 하나라도 그 스타일을 가졌으면)
    function lookBlank(sn) { return (sn.S || []).concat(sn.side ? [sn.side] : []).some(function (x) { return x && x.blanks; }); }
    // 읽은 화면들(snapshot)을 규칙에 넣음
    function judgeSnap(sn) {
        var x = st.slides[sn.idx];
        return judge({
            slide: x.slide, stage: x.gate, open: sn.open, steps: st.steps, resp: !!sn.L.q, reveal: !!sn.L.reveal, openKeys: sn.c.lessonOpen || [],
            visits: visitList(), on: !!sn.L.on, mode: sn.L.mode === 'phone' ? 'phone' : 'look', q: sn.L.q || null, lookBlank: lookBlank(sn),
            board: sn.board || boardState(), dup: x.dup, dupTitle: x.dup >= 0 ? st.slides[x.dup].slide.title : '', students: sn.S, side: sn.side || null
        });
    }

    /* 전자칠판 틀은 보기만 하는 화면: 마우스로는 못 누르지만(css pointer-events: none) 틀 안으로 초점이 들어갈 수는 있다
       (다음 단계 '열까요?' 팝업이 자기 단추에 초점을 줌, 2026-12-23). 그대로 두면 선생님이 누른 → 가 전자칠판에 바로 가서
       전자칠판만 넘어가고 점검은 그 장을 못 본 채 지나간다(26장 가운데 22장만 봄). 그래서
       ① 틀 안에서 사람이 누른 키는 전자칠판이 받지 않음: → ← (PageDown · PageUp)는 점검이 받아 한 장 넘기고, 나머지는 버림 — 점검이 스스로 누르는 키(press)만 전자칠판으로
       ② 한 걸음이 끝날 때마다 초점을 점검 화면으로 되찾음 */
    function boardKeys() {
        var B = frame('lfBoard'); if (!B) return;
        trapKeys(B.w);
        // 전자칠판 안의 틀(함께 만든 수업의 교사 화면 · 옆 학생 화면)도: 교사 화면이 열리면 스스로 초점을 가져가서, 그대로 두면 → 가 그 안의 장만 넘기고 점검은 멈춰 있었음 (2026-12-24)
        (function inner(d, depth) {
            Array.prototype.forEach.call(d.querySelectorAll('iframe'), function (f) {
                try { if (!f.contentDocument || f.contentDocument.readyState !== 'complete' || f.contentWindow.location.href === 'about:blank') return; trapKeys(f.contentWindow); if (depth < 3) inner(f.contentDocument, depth + 1); } catch (e) { /* 다른 사이트 틀 · 여는 중 */ }
            });
        })(B.d, 1);
    }
    setInterval(boardKeys, 300);
    function trapKeys(w) {
        if (w.__lfKeys) return;
        w.__lfKeys = true;
        ['keydown', 'keyup', 'keypress'].forEach(function (type) {
            w.addEventListener(type, function (e) {
                if (!e.isTrusted || e.key === 'Tab') return;
                var k = e.key, dir = k === 'ArrowRight' || k === 'PageDown' ? 1 : k === 'ArrowLeft' || k === 'PageUp' ? -1 : 0;
                e.preventDefault(); e.stopPropagation();
                if (type === 'keydown' && dir && !e.repeat && !e.altKey && !e.ctrlKey && !e.metaKey) stepOne(dir);
            }, true);
        });
    }
    function unfocusBoard() { try { if (doc.activeElement === $('lfBoard')) { $('lfBoard').blur(); root.focus(); } } catch (e) { /* 무시 */ } }

    // ---- 넘기기: 전자칠판에 ▶ (→ 키) — 다음 단계 열기 확인이 뜨면 0.7초 뒤 한 번 더 ----
    function press(dir) {
        var B = frame('lfBoard'); if (!B) return;
        var ev = new B.w.KeyboardEvent('keydown', { key: dir < 0 ? 'ArrowLeft' : 'ArrowRight', bubbles: true, cancelable: true });
        B.d.body.dispatchEvent(ev);
    }
    function sig(c) { var L = (c && c.lesson) || {}; return [c && c.stage, L.on, L.stage, L.i, L.reveal].join('|'); }
    /* 점검 학생은 일부러 아무것도 대신 하지 않음 (2026-12-24): 예전에는 변인 카드를 채우고 로켓 퀴즈에 답해서, 안 한 조의 화면만 앞 장에 멈추는 것을 못 봤음.
       안 채우거나 답하지 않아도 전자칠판을 따라가야 함(js/report-ai.js classLed · js/film-rocket.js followTarget) → 멈추면 '같은 단계'에 걸림 */
    // 전자칠판에 지금 보이는 것(설명 장인지 · 장 · 풀이를 열었는지) — 누른 것이 먹었는지를 수업 문서보다 먼저 알 수 있음
    function boardSig() {
        var B = frame('lfBoard'); if (!B) return '';
        var pane = B.d.getElementById('presentPane'), sl = B.d.querySelector('#pSlides .ls-slide');
        var t = function (q) { var e = sl && sl.querySelector(q); return e ? plain(e.textContent) : ''; };
        return [visitOn() ? 'v' : '', pane && pane.classList.contains('ls-on') ? 1 : 0, t('.ls-kicker'), t('.ls-title'), sl && sl.querySelector('.ls-reveal') ? 'r' : ''].join('|');
    }
    // 전자칠판 안에 함께 만든 수업의 교사 화면이 떠 있는지 (js/class-teacher.js visitOpen — 교사 연수의 로켓 · 플랑크)
    function visitOn() { var B = frame('lfBoard'); return !!(B && B.d.querySelector('#ctVisit:not([hidden])')); }
    // 그 화면이 다 열릴 때까지 (많아야 8초)
    function visitReady() {
        var t0 = Date.now();
        return (function poll() {
            var ok = false; try { var d = frame('lfBoard').d.querySelector('#ctVisit iframe').contentDocument; ok = !!d.querySelector('#presentPane:not([hidden])') && (!!d.querySelector('#pSlides .ls-slide') || !!d.querySelector('#presentFrame').contentDocument.querySelector('nav.steps')); } catch (e) { /* 여는 중 */ }
            return ok || Date.now() - t0 > 8000 ? wait(300) : wait(100).then(poll);
        })();
    }
    // 다음 단계 열기 확인: '열까요?' 팝업(#pOpenPop)이 떴거나 ▶ 가 초록 '열기'로 바뀜 — 뜬 지 0.7초가 지나야 눌림 (js/class-teacher.js ARM_MS)
    function askPop() { var B = frame('lfBoard'), p = B && B.d.getElementById('pOpenPop'); return !!(p && p.getClientRects().length); }
    function askArmed() { var B = frame('lfBoard'), nb = B && B.d.getElementById('btnPNext'); return askPop() || !!(nb && nb.classList.contains('ct-pnext-open')); }
    var ARM_WAIT = 750;
    /* 전자칠판에 ▶(또는 ◀)를 한 번 누르고, 수업 문서가 바뀔 때까지 기다림 → 넘어갔으면 true.
       예전에는 '수업 문서가 0.3초 안에 안 바뀌면 0.8초 뒤 다시 누르기'여서, 느린 기기에서는 이미 넘어간 전자칠판을 한 번 더 눌러 장을 건너뛰었음(2026-12-23).
       지금은 전자칠판에 보이는 장이 바뀌었으면 다시 누르지 않고 수업 문서를 기다리고, 다시 누르는 것은 ① '열까요?' 확인이 떴을 때 ② 아무것도 안 바뀌었을 때뿐 */
    function step(dir) { return stepRaw(dir).then(function (moved) { unfocusBoard(); return moved; }); }
    function stepRaw(dir) {
        return classDoc().then(function (c0) {
            var s0 = sig(c0), b0 = boardSig(), tries = 0, pops = 0;
            // 수업 문서가 바뀔 때까지 (전자칠판은 0.15초 묶어서 보냄) → 바뀌면 학생 화면이 그 소식을 받을 때까지(개발자 모드 0.1초마다 확인) 조금 더
            var docMoved = function (ms) {
                var t0 = Date.now();
                return (function poll() { return wait(60).then(classDoc).then(function (c) { return sig(c) !== s0 ? wait(180).then(function () { return true; }) : Date.now() - t0 < ms ? poll() : false; }); })();
            };
            return (function again() {
                return wait(dir > 0 && askArmed() ? ARM_WAIT : 0).then(function () {
                    var pop0 = askPop(), t0 = Date.now();
                    press(dir); tries++; st.pressAt = t0;
                    return (function poll() {
                        return wait(60).then(classDoc).then(function (c) {
                            if (visitOn() && b0.charAt(0) !== 'v') return visitReady().then(function () { return true; });   // 함께 만든 수업의 교사 화면이 열림 → 다 열릴 때까지
                            if (sig(c) !== s0) return wait(180).then(function () { return true; });
                            // 전자칠판은 넘어감 → 수업 문서가 따라올 때까지 (끝내 안 오면 그대로 읽음 — ① 같은 단계가 '전자칠판에 보이는 장이 다름'으로 잡음)
                            if (boardSig() !== b0) return docMoved(3000).then(function () { return true; });
                            // 방금 누른 것이 '열까요?' 팝업을 띄움 → 0.7초 뒤 한 번 더 (누른 횟수로 치지 않음)
                            if (dir > 0 && !pop0 && askPop() && pops < 2) { pops++; tries--; return again(); }
                            if (Date.now() - t0 < 1500) return poll();
                            if (tries >= 3) return false;
                            return wait(300).then(again);
                        });
                    })();
                });
            })();
        });
    }
    // 한 장씩 (다음 장 ▶ · ◀ · → ← 키): 넘기고 그 장을 점검. 마지막 장에서 ▶ 면 걸린 장 목록
    function stepOne(dir) {
        if (!st.ready || st.busy) return;
        if (st.running) { st.running = false; drawRunBtn(); return; }
        if (notes) { if (notes.hold()) return; notes.leave(); }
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
        }).catch(function () { st.busy = false; drawRunBtn(); count('⚠ 넘기다 멈춤 — 다시 누르기'); });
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
        if (notes) { if (notes.hold()) return; notes.leave(); }
        st.running = true; st.busy = true; st.sum = false; drawRunBtn(); showSum(false);
        (function loop() {
            if (!st.running) { st.busy = false; drawRunBtn(); return; }
            step(1).then(function (moved) {
                if (!moved) { finish(); return; }
                return snapshot().then(function (sn) {
                    if (sn) { st.cur = sn.idx; record(sn); st.view = -1; }
                    drawStrip(); drawBottom(); loop();
                });
            }).catch(function () { st.running = false; st.busy = false; drawRunBtn(); count('⚠ 넘기다 멈춤 — ▶ 이어서 점검'); });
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
        if (notes) { if (notes.hold()) return; notes.leave(); }
        st.busy = true; showSum(false); drawRunBtn();
        var n = 0;
        (function loop() {
            if (st.cur === k || n++ > st.slides.length * 3) { st.busy = false; st.view = k; drawRunBtn(); drawStrip(); drawBottom(); if (notes) notes.arrived(st.cur); return; }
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
                chips += '<button type="button" class="lf-chip ' + c + (k === st.cur ? ' cur' : '') + (notes && notes.has(k) ? ' noted' : '') + '" data-k="' + k + '" title="' + (k + 1) + '장 · ' + esc(plain(x.slide.title)) + '" aria-label="' + (k + 1) + '장 ' + (c === 'warn' ? '걸림' : c === 'ok' ? '통과' : '아직') + (notes && notes.has(k) ? ' · 코멘트 있음' : '') + '">' + (c === 'warn' ? '⚠' : c === 'ok' ? '✓' : (k + 1)) + '</button>';
            });
            return chips ? '<div class="lf-grp"><span>' + esc(stepLabel(st.steps[gi])) + '</span><div>' + chips + '</div></div>' : '';
        }).join('');
        var w = warnCount(), seen = st.res.filter(Boolean).length;
        if (st.slides.length) count((st.running ? '⏳ ' : '') + (st.cur >= 0 ? (st.cur + 1) + ' / ' : '') + st.slides.length + '장' + (seen ? ' · 본 장 ' + seen : '') + (w ? ' · <b class="w">⚠ ' + w + '장</b>' : ''));
        $('lfSum').hidden = !seen;
        $('lfBoardCap').textContent = st.cur >= 0 ? stepLabel(st.steps[st.gates.indexOf(st.slides[st.cur].gate)]) + ' · ' + (st.cur + 1) + '장' + (st.reveal ? ' · 풀이 열림' : '') : '';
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
        if (!r) { box.innerHTML = '<p class="lf-hint">→ 키나 ‘다음 장 ▶’ 를 누를 때마다 전자칠판이 한 장 넘어가고, 전자칠판 옆 학생 화면 · ' + (st.team ? '학생 폰' : '학생 노트북 · 폰') + '에 보이는 것이 그 장과 맞는지 함께 점검하기. 학생 화면은 눌러서 스크롤해 볼 수 있음. AI 를 쓰지 않는 규칙 점검이라 돈이 들지 않음. 점검 학생은 변인 카드를 안 채운 채로 따라감 — 안 채운 조의 화면도 멈추지 않는지 보려는 것임.</p>'; return; }
        var bad = r.filter(function (c) { return !c.ok; });
        box.innerHTML = '<ul class="lf-checks">' + r.map(function (c) {
            return '<li class="' + (c.ok ? (c.soft ? 'ok soft' : 'ok') : 'warn') + '"><b>' + (c.ok ? (c.soft ? 'ℹ ' : '✓ ') : '⚠ ') + esc(c.name) + '</b>' + (c.ok ? '<small>' + esc(c.text) + '</small>' : '<span>' + esc(c.text) + '</span>') + '</li>';
        }).join('') + '</ul>' + (bad.length ? '<div class="lf-fix"><p>💡 ' + esc(bad[0].fix) + '</p><div class="lf-acts">' + actBtns(k, bad) + '</div></div>' : '');
    }
    function actBtns(k, bad) {
        var site = function (c) { return c.fix === SITE_FIX; };   // 수업 자료로는 못 고치는 걸림 — 고치기 단추를 내지 않음
        var stu = bad.some(function (c) { return !site(c) && (c.id === 'resp' || (c.id === 'over' && /화면이 옆으로/.test(c.text))); });
        return (bad.every(site) ? '' : '<button type="button" class="kit-btn primary" data-edit="' + k + '">✏ 이 장 고치기</button>') +
            (stu ? '<button type="button" class="kit-btn" data-page="1">✏ 학생 화면 고치기</button>' : '') +
            (st.running ? '' : '<button type="button" class="kit-btn" data-next="1">다음 걸린 장 →</button>');
    }
    // 끝 화면 참고 줄: 폰 스크롤(실험 하나에 한 줄)
    function sumNotes() {
        var long = Object.keys(st.pages).map(Number).filter(function (k) { return st.pages[k] > LONG_PAGES; }).sort(function (a, b) { return a - b; });
        var most = long.slice().sort(function (a, b) { return st.pages[b] - st.pages[a]; })[0];
        return (long.length ? '<p class="lf-soft">ℹ 폰 스크롤: ' + long.length + '장에서 폰 화면이 ' + LONG_PAGES + '화면보다 긺 (가장 긴 곳 ' + (most + 1) + '장 ' + st.pages[most].toFixed(1) + '화면) — 지금 할 일 · 답 칸은 첫 화면 안에 두면 학생이 스크롤하지 않음.</p>' : '');
    }
    function showSum(on) {
        if (on && notes) { if (notes.hold()) return; notes.leave(); }
        st.sum = on;
        $('lfSumBox').hidden = !on;
        Array.prototype.forEach.call(doc.querySelectorAll('.lf-scr'), function (f) { f.classList.toggle('lf-dim', on); });
        $('lfBottom').hidden = on;
        if (!on) return;
        var rows = [];
        st.res.forEach(function (r, k) { if (r && r.some(function (c) { return !c.ok; })) rows.push(k); });
        var seen = st.res.filter(Boolean).length, all = seen === st.slides.length;
        $('lfSumBox').innerHTML = '<h2' + (rows.length ? '' : ' class="ok"') + '>' + (rows.length ? '⚠ 걸린 장 ' + rows.length + '개 — 누르면 그 장으로 감' : '✓ 걸린 장이 없음') + '</h2>' +
            (rows.length ? '<ol class="lf-rows">' + rows.map(function (k) {
                var x = st.slides[k], bad = st.res[k].filter(function (c) { return !c.ok; });
                return '<li class="lf-row"><span class="lf-n">' + (k + 1) + '장</span><span class="lf-rt"><b>' + esc(plain(x.slide.title)) + '</b><small>' + esc(stepLabel(st.steps[st.gates.indexOf(x.gate)])) + '</small>' +
                    bad.map(function (c) { return '<span>⚠ ' + esc(c.name) + ': ' + esc(c.text) + '</span>'; }).join('') + '</span>' +
                    '<button type="button" class="kit-btn" data-go="' + k + '">👀 그 장 보기</button>' + actBtns(k, bad).replace(/<button[^>]*data-next[^>]*>[^<]*<\/button>/, '') + '</li>';
            }).join('') + '</ol>' : '') +
            '<p class="lf-okline">' + (all ? '✓ ' + (rows.length ? '나머지 ' + (seen - rows.length) + '장은 ' : seen + '장 모두 ') + '전자칠판 · 옆 학생 화면 · ' + (st.team ? '' : '노트북 · ') + '폰이 서로 맞았고, 잠긴 단계 · 넘치는 글 · 안 보이는 답 칸이 없었음.' : '아직 ' + (st.slides.length - seen) + '장을 보지 않음 — 다음 장 ▶ 으로 이어서') + '</p>' +
            sumNotes() +
            '<p class="lf-note">AI 를 쓰지 않는 규칙 점검이라 돈이 들지 않음. 결과는 이 화면에만 있고, 닫으면 사라짐.</p>';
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
        if (notes && notes.hold()) return;
        var at = x.slide.flowAt;
        if (host && host.edit) { cleanup(); host.edit({ stage: at ? at[0] : x.gate, index: at ? at[1] : x.i, title: plain(x.slide.title) }); }
        else root.open('lesson-editor.html#exp=' + exp, '_blank', 'noopener');
    });
    $('lfClose').addEventListener('click', function () { if (notes && notes.hold()) return; cleanup(); if (host && host.close) host.close(); else history.back(); });
    function restart() { cleanup(); location.reload(); }
    function cleanup() {
        st.running = false;
        try { if (st.seatKey) { if (st.seatOld == null) localStorage.removeItem(st.seatKey); else localStorage.setItem(st.seatKey, st.seatOld); } } catch (e) { /* 무시 */ }
        st.visitSeats.forEach(function (x) { try { if (x[1] == null) localStorage.removeItem(x[0]); else localStorage.setItem(x[0], x[1]); } catch (e) { /* 무시 */ } });
        try { if (st.layOld != null) { localStorage.setItem(LAY_KEY, st.layOld); st.layOld = null; } } catch (e) { /* 무시 */ }
    }
    root.addEventListener('pagehide', cleanup);
    // 💬 코멘트 (js/lesson-flow-notes.js): 편집 화면 팝업 안에서만 — 저장은 부모가 함
    if (root.LessonFlowNotes) notes = root.LessonFlowNotes.init({ st: st, frame: frame, sizes: SIZES, plain: plain, esc: esc, goTo: goTo, host: host, count: count, redraw: function () { if (st.slides.length) drawStrip(); } });
    start();
    api.notes = notes; api.state = st; api.run = run; api.goTo = goTo; api.stepOne = stepOne; api.facts = facts; api.snapshot = snapshot; api.step = step; api.fresh = fresh;   // 시험 · 도구에서 봄
    // 지금 화면을 그대로 다시 읽어 규칙에 넣음 (기록은 하지 않음) — 시험이 화면을 일부러 어긋나게 한 뒤 점검이 잡아내는지 볼 때
    api.checkNow = function () { return snapshot().then(function (sn) { return sn && sn.idx >= 0 ? judgeSnap(sn) : null; }); };
    return api;
});
