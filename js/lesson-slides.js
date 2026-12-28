/* 🎬 발표 보기의 '수업 설명 화면' 공통 부품 (2026-11-21 선생님 "교사가 프로젝트에 띄우게 될 화면에 내용이 있어야 수업할 때 설명하면서 할 수 있을거 같아")
   - 실험별 내용 파일 js/lesson-content/<exp>.js 가 LessonContent.add(exp, { title, stages: { 단계 키: [장, …] } }) 로 넣는다
   - 장 = { kind: 'why'|'concept'|'vars'|'how'|'ask'|'safety', title, body(HTML, 저장소 글만), ask, reveal, img, note, vars }
     · ask(물음)를 먼저 보이고, 다음 키를 눌러야 reveal(풀이)이 열림 (답이 먼저 보이지 않게)
     · note(선생님 말할 거리)는 '🔧 선생님용' 접기
     · kind 'vars' 는 vars: { change, keep: [], measure, predict } 를 표로
     · stay: true(선택): 풀이를 연 뒤에도 학생 화면을 켜 둠 — 풀이가 '학생 화면의 칸에 쓰기 · 표 보기'로 이어지는 ✍️ 장에만 (없으면 풀이를 여는 순간 학생 화면은 '👀 앞을 봐요')
     · words(선택): 그 장의 머리말 · 안내 글을 바꿈 { kind: 머리말, wait: 풀이 전 안내, resp: 응답 안내, note: '🔧 선생님용' 자리 } — 교사 연수처럼 듣는 사람이 학생이 아닐 때. 없으면 아래 기본 글
     · flowArrow: false(선택): flow 칸 사이에 ➜ 를 넣지 않음 (순서가 아니라 나란한 묶음일 때)
     · grow(선택, 1 보다 크고 2 까지인 수): 글 · 그림이 화면보다 작으면 넘치지 않는 데까지 이 배수 안에서 키워 화면을 채움 (fit).
       없으면 예전처럼 넘칠 때 줄이기만 함. 수업 전체의 grow 는 선생님이 편집 화면에서 더한 새 장에도 같은 값을 줌 (2026-12-24 사용자 '화면에 정보가 최소 70퍼센트 있도록')
   - 수업 전체의 words(선택): { kinds: { why · concept · how · ask …: 머리말 }, kindResp: 응답 물음 장의 머리말, wait, resp, note } — 선생님이 편집 화면에서 더한 새 장도 같은 글을 쓰게(applyEdit). 기본 장은 내용 파일이 장마다 words 를 넣음
   - 화면에 붙이는 곳은 js/class-teacher.js 의 발표 보기. 학생 폰·노트북 화면에는 쓰지 않는다.
   - 브라우저·Node 공용 (Node 시험은 LessonSlides.check 로 내용 파일 모양을 검사) */
(function (root, factory) {
    var o = factory(root);
    if (typeof module === 'object' && module.exports) module.exports = o;
    else { root.LessonContent = o.LessonContent; root.LessonSlides = o.LessonSlides; }
})(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';
    var KINDS = {
        why: '🤔 왜 할까?',
        concept: '💡 개념 풀이',
        vars: '⚖️ 한 가지만 바꾸기 (변인 통제)',
        how: '🛠 이렇게 하기',
        ask: '❓ 생각해 보기',
        safety: '🦺 안전 약속'
    };
    var prev = root && root.LessonContent, DB = (prev && prev._db) || {};
    // 내용 파일이 이 부품보다 먼저 불렸으면 window.LessonContent = { _wait: {}, add } 대기열에 있음 → 가져옴
    if (prev && prev._wait) Object.keys(prev._wait).forEach(function (k) { DB[k] = prev._wait[k]; });
    var LessonContent = {
        _db: DB,
        add: function (exp, def) { DB[exp] = def; return def; },
        get: function (exp) { return DB[exp] || null; }
    };
    // 가설연역(flow 'hd') 단계 키 → 그 단계로 묶이는 7단계 패널 키 (js/class-cloud.js HD_OF 와 같음)
    var HD_OF = { purpose: 'problem', theory: 'hypothesis', materials: 'design', procedure: 'design', data: 'perform', result: 'interpret', conclusion: 'conclude' };
    var PANELS = ['purpose', 'theory', 'materials', 'procedure', 'data', 'result', 'conclusion'];
    /* 교사가 여는 단계(gate 키) 하나의 장 목록. 가설연역은 같은 패널 키 장을 단계 순서대로 이어 붙임 */
    function slidesFor(def, gateKey, flow) {
        if (!def || !def.stages || !gateKey) return [];
        var st = def.stages;
        if (st[gateKey] && !(flow === 'hd' && PANELS.indexOf(gateKey) >= 0)) return st[gateKey].slice();
        if (flow === 'hd') {
            var out = [];
            PANELS.forEach(function (p) { if (HD_OF[p] === gateKey && st[p]) out = out.concat(st[p]); });
            return out.map(hdSlide);
        }
        return [];
    }
    // 가설연역 수업에서 띄울 장: 글 속의 '5. 데이터' 같은 7단계 번호를 그 방법의 단계 이름으로 (js/lab-ui.js flowText). 저장된 장은 그대로 두고 베낀 것만 바꿈
    function hdSlide(s) {
        var F = root && root.LabUI && root.LabUI.flowText;
        if (!F || !s) return s;
        var o = {}; Object.keys(s).forEach(function (k) { o[k] = s[k]; });
        ['title', 'body', 'ask', 'reveal', 'note'].forEach(function (f) { if (typeof o[f] === 'string') o[f] = F(o[f]); });
        if (o.vars) { var v = {}; Object.keys(o.vars).forEach(function (k) { v[k] = Array.isArray(o.vars[k]) ? o.vars[k].map(F) : F(o.vars[k]); }); o.vars = v; }
        if (o.resp && Array.isArray(o.resp.choices)) { var r = {}; Object.keys(o.resp).forEach(function (k) { r[k] = o.resp[k]; }); r.choices = o.resp.choices.map(F); o.resp = r; }
        return o;
    }
    // 7단계 패널 키 → 교사가 여는 단계 키 (가설연역이면 묶인 단계)
    function gateOf(panel, flow) { return flow === 'hd' && HD_OF[panel] ? HD_OF[panel] : panel; }
    // 그 단계의 첫 패널 키 (발표 화면의 iframe 에서 누를 단계 단추)
    function firstPanel(gateKey, flow) {
        if (flow !== 'hd') return gateKey;
        for (var i = 0; i < PANELS.length; i++) if (HD_OF[PANELS[i]] === gateKey) return PANELS[i];
        return gateKey;
    }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function imgHtml(img) {
        if (!img) return '';
        var s = String(img).trim();
        if (/^<svg[\s>]/i.test(s)) return '<figure class="ls-fig">' + s + '</figure>';
        return '<figure class="ls-fig"><img src="' + esc(s) + '" alt=""></figure>';
    }
    /* 그림 흐름 (2026-11-27 로켓 분량 조절 '글 목록 대신 그림'): flow = [{ n: 번호, img: '<svg…>', t: 두세 낱말(<br> 가능) }]
       칸 사이에 ➜, 하나면 큰 그림 한 장. 내용 파일(저장소 글)만 — 고치기 화면에서는 글(body)만 고침 */
    function flowHtml(f, arrow) {
        if (!Array.isArray(f) || !f.length) return '';
        if (f.length === 1) return '<div class="ls-scene">' + String(f[0].img || '') + '</div>';
        // 카드가 다섯 장 이상이면 칸이 좁아 낱말이 가운데서 끊김(2026-12-28 교사 연수 '프롬프 / 트') → ls-flow-many: 글 · 화살표 · 사이를 줄임 (css/lesson-slides.css)
        return '<div class="ls-flow' + (arrow === false ? ' ls-flow-set' : '') + (f.length >= 5 ? ' ls-flow-many' : '') + '">' + f.map(function (x) {
            return '<div class="ls-step"><span class="ls-step-n">' + esc(x.n == null ? '' : x.n) + '</span><span class="ls-step-ic" aria-hidden="true">' + String(x.img || '') + '</span><b class="ls-step-t">' + String(x.t || '') + '</b></div>';
        }).join(arrow === false ? '' : '<span class="ls-arr" aria-hidden="true">➜</span>') + '</div>';
    }
    function varsHtml(v) {
        if (!v) return '';
        var row = function (ic, k, val) { return '<tr><th scope="row">' + ic + ' ' + k + '</th><td>' + val + '</td></tr>'; };
        return '<table class="ls-vars"><tbody>' +
            (v.change ? row('🔧', '바꿀 것 <small>(조작 변인 · 하나만)</small>', v.change) : '') +
            (v.keep && v.keep.length ? row('🔒', '같게 둘 것 <small>(통제 변인)</small>', v.keep.join(' · ')) : '') +
            (v.measure ? row('📏', '잴 것 <small>(종속 변인)</small>', v.measure) : '') +
            '</tbody></table>' +
            (v.predict ? '<p class="ls-ask">🔮 ' + v.predict + '</p>' : '');
    }
    /* 📱 응답 물음의 고를 답·모인 답 (③). answers: 교사 화면이 받은 답 목록 [{ jo, num, seat, choice, text }] 또는 null(아직)
       프로젝터에는 수·글만, 어느 조가 무엇을 골랐는지는 '🔧 선생님용' 접기. 정답 ✅ 는 풀이를 연 뒤에만. 받은 글은 모두 esc */
    var ABC = 'ABCDEF';
    // 그 장이 바꾼 글(slide.words) 또는 기본 글. 글만 받음(esc)
    function wordOf(slide, k, base) { var w = slide && slide.words; return w && typeof w[k] === 'string' && w[k] ? esc(w[k]) : base; }
    function wordOk(v) { return typeof v === 'string' && v.length <= 60 && !/[<>]/.test(v); }
    // 수업 전체의 words → 새 장(항목) 하나의 words. 저장된 자료에 words 가 들어 있어도 쓰지 않고 내용 파일 것으로 바꿈
    function lessonWords(def, e) {
        var w = def && def.words, o = {};
        if (e) delete e.words;
        if (!e || !w || typeof w !== 'object') return e;
        var k = e.resp && wordOk(w.kindResp) ? w.kindResp : (w.kinds && w.kinds[e.kind]);
        if (wordOk(k)) o.kind = k;
        ['wait', 'resp', 'note'].forEach(function (f) { if (wordOk(w[f])) o[f] = w[f]; });
        if (Object.keys(o).length) e.words = o;
        return e;
    }
    // 수업 전체의 grow → 새 장(항목) 하나의 grow. 저장된 자료의 값은 쓰지 않음
    function lessonGrow(def, e) { if (e) { delete e.grow; if (def && growOk(def.grow)) e.grow = def.grow; } return e; }
    function respHtml(slide, answers, revealed) {
        var r = slide && slide.resp; if (!r) return '';
        var list = Array.isArray(answers) ? answers : [], n = list.length, h = '<div class="ls-resp" data-type="' + r.type + '">';
        if (r.type === 'pick') {
            var cnt = r.choices.map(function () { return 0; });
            list.forEach(function (a) { if (a.choice >= 0 && a.choice < cnt.length) cnt[a.choice]++; });
            var max = Math.max.apply(null, cnt.concat([1]));
            h += '<ol class="ls-choices">' + r.choices.map(function (c, i) {
                var ok = revealed && r.answer === i;
                return '<li' + (ok ? ' class="ok"' : '') + '><span class="ls-abc">' + ABC[i] + '</span><span class="ls-ctext">' + esc(c) + (ok ? ' ✅' : '') + '</span>' +
                    (answers ? '<span class="ls-rbar" style="--w:' + Math.round(cnt[i] / max * 100) + '%"></span><b class="ls-cnt">' + cnt[i] + '</b>' : '') + '</li>';
            }).join('') + '</ol>';
        } else if (answers) {
            h += n ? '<ul class="ls-texts">' + list.slice(-30).map(function (a) { return '<li>' + esc(a.text) + '</li>'; }).join('') + '</ul>' : '';
        }
        h += '<p class="ls-rnote">' + wordOf(slide, 'resp', '📱 노트북·태블릿·폰에서 답하기') + (answers ? ' · 답한 기기 <b>' + n + '</b>' : '') + '</p>';
        if (answers && n) {
            h += '<details class="ct-teach ls-who"><summary>' + wordOf(slide, 'note', '🔧 선생님용') + ': 조별 답</summary><div>' + list.map(function (a) {
                return '<span>' + a.jo + '조 ' + a.num + '번' + (/-p$/.test(a.seat || '') ? '📱' : '') + ': ' + (r.type === 'pick' ? (ABC[a.choice] || '?') : esc(a.text)) + '</span>';
            }).join(' · ') + '</div></details>';
        }
        return h + '</div>';
    }
    /* 🔧 선생님용 말(note)을 카드에 넣을 때: 문장이 끝난 뒤에 오는 ① ~ ⑨ 는 줄을 바꿔 순서가 한눈에 보이게 함.
       '값을 ① · ② 로 맞춤' 처럼 문장 가운데의 ① 은 그대로 (2026-12-28 연수 가상 수업: 47분짜리 장의 말이 한 덩어리라 순서를 찾기 어려웠음) */
    function noteHtml(t) { return String(t).replace(/([.)”])\s+(?=[①②③④⑤⑥⑦⑧⑨]\s)/g, '$1<br>'); }
    /* 장 하나 그리기. revealed: 풀이까지 보임. pos: { i, n, stageName } */
    function render(slide, revealed, pos) {
        pos = pos || {};
        var k = KINDS[slide.kind] ? slide.kind : 'concept';
        var hasReveal = !!slide.reveal;
        var text = flowHtml(slide.flow, slide.flowArrow) + (slide.body ? '<div class="ls-body">' + slide.body + '</div>' : '') +
            (k === 'vars' ? varsHtml(slide.vars) : '') +
            (slide.ask ? '<p class="ls-ask">❓ ' + slide.ask + '</p>' : '') +
            (slide.resp ? respHtml(slide, pos.answers || null, revealed) : '') +
            // 풀이는 열기 전에는 화면(문서)에 넣지 않음 — 답이 먼저 보이지 않게
            (hasReveal ? (revealed ? '<div class="ls-reveal">' + slide.reveal + '</div>' : '<p class="ls-wait">' + wordOf(slide, 'wait', '→ 이야기를 나눈 뒤 넘기면 풀이가 나옴') + '</p>') : '');
        var dots = '';
        for (var i = 0; i < (pos.n || 0); i++) dots += '<i' + (i === pos.i ? ' class="on"' : '') + '></i>';
        return '<article class="ls-slide ls-k-' + k + (slide.img || (revealed && slide.revealImg) ? ' has-img' : '') + '" data-kind="' + k + '"' + (hasReveal ? ' data-revealed="' + (revealed ? '1' : '0') + '"' : '') + (growOk(slide.grow) ? ' data-grow="' + Number(slide.grow) + '"' : '') + '>' +
            '<p class="ls-kicker">' + wordOf(slide, 'kind', KINDS[k]) + (pos.stageName ? ' <span>· ' + esc(pos.stageName) + '</span>' : '') + '</p>' +
            '<h2 class="ls-title">' + (slide.title || '') + '</h2>' +
            // revealImg: 답을 보여 주는 그림은 풀이를 연 뒤에만 (없으면 img)
            '<div class="ls-main"><div class="ls-text">' + text + '</div>' + imgHtml(revealed && slide.revealImg ? slide.revealImg : slide.img) + '</div>' +
            '<footer class="ls-foot"><span class="ls-dots" aria-label="' + ((pos.i || 0) + 1) + ' / ' + (pos.n || 1) + '">' + dots + '</span>' +
            (slide.note ? '<details class="ct-teach ls-note"><summary>' + wordOf(slide, 'note', '🔧 선생님용') + '</summary><div><button type="button" class="ls-note-x" aria-label="닫기" title="닫기">✕</button>' + noteHtml(slide.note) + '</div></details>' : '') + '</footer>' +
            '</article>';
    }
    /* 넘치면 글자를 조금씩 줄여 한 화면에 (4K·작은 노트북 모두). box 의 --ls-scale 을 바꿈.
       장에 grow 가 있고 줄일 일이 없으면, 본문(글 · 그림)이 넘치지 않는 데까지 그 배수 안에서 키움 — 글 몇 줄만 있는 장이 전자칠판 한쪽에 몰려 있지 않게.
       키울 때 지키는 것: ① 본문 칸 · 가로로 넘치지 않음 ② 그림 카드의 글이 처음보다 여러 줄로 끊기지 않음('프롬프트' → '프롬 / 프트')
       ③ 제목도 처음 줄 수 그대로 — 제목이 먼저 차면 제목만 덜 키움(--ls-title-k, 처음 크기보다 작아지지는 않음)
       그림 카드가 여럿이라 칸이 좁으면 카드 글의 긴 낱말이 처음 크기에서도 가운데가 끊김('프롬프/트') → 그런 장에서만 카드 글을 낱말이 들어가는 데까지 줄임(--ls-card-k, 2026-12-28) */
    function growOk(v) { return typeof v === 'number' && v > 1 && v <= 2; }
    function lineCount(n) {
        var cs = (typeof getComputedStyle === 'function') ? getComputedStyle(n) : null;
        var lh = cs ? (parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2) : 0;
        return lh > 0 ? Math.round(n.offsetHeight / lh) : 0;
    }
    /* 그림 카드 글이 놓일 칸의 폭 ÷ 가장 긴 낱말의 폭 (카드 가운데 가장 작은 값). 1 보다 작으면 낱말 가운데가 끊김 */
    function cardRoom(cards) {
        var widths = function (css) { cards.forEach(function (n) { n.style.cssText = css; }); return cards.map(function (n) { return n.getBoundingClientRect().width; }); };
        var room = widths('width:100%'), word = widths('width:min-content;overflow-wrap:normal');
        cards.forEach(function (n) { n.style.cssText = ''; });
        return cards.reduce(function (r, n, i) { return room[i] > 0 && word[i] > 0 ? Math.min(r, room[i] / word[i]) : r; }, 1);
    }
    function fit(box) {
        if (!box || !box.style) return 1;
        var s = 1, k, el = box.querySelector('.ls-slide');
        var cards = el && el.querySelectorAll ? [].slice.call(el.querySelectorAll('.ls-step-t')) : [], narrow = false;
        var set = function (v) {
            box.style.setProperty('--ls-scale', String(v));
            if (!narrow) return;
            box.style.setProperty('--ls-card-k', '1');
            box.style.setProperty('--ls-card-k', String(Math.max(0.6, Math.floor(cardRoom(cards) * 990) / 1000)));   // 1 % 는 소수점 아래 폭의 여유
        };
        if (box.style.removeProperty) { box.style.removeProperty('--ls-title-k'); box.style.removeProperty('--ls-card-k'); }
        set(1);
        if (!el) return 1;
        if (cards.length && cardRoom(cards) < 1) { narrow = true; set(1); }
        if (el.classList) el.classList.remove('ls-tight');
        var cap = Number(el.getAttribute('data-grow')), grow = growOk(cap), main = el.querySelector('.ls-main');
        // 모든 장: 본문 칸(.ls-main)이 넘치는지 봄 — 장 전체로만 보면 풀이가 아래 줄(점 · 선생님용)에 겹쳐도 모름 (2026-12-25). 키우는 장은 가로까지
        var over = function () {
            return el.scrollHeight > el.clientHeight + 1 || (!!main && main.scrollHeight > main.clientHeight + 1) ||
                (grow && (el.scrollWidth > el.clientWidth + 1 || (!!main && main.scrollWidth > main.clientWidth + 1)));
        };
        if (over() && el.classList) el.classList.add('ls-tight');   // 넘치면 글자보다 먼저 줄 사이 · 여백을 줄임
        for (k = 0; k < 14 && over(); k++) { s = Math.round(s * 0.92 * 1000) / 1000; set(s); }
        if (grow && s === 1) {
            var title = el.querySelector('.ls-title'), titleLines = title ? lineCount(title) : 0;
            var labels = cards.map(function (n) { return [n, lineCount(n)]; });
            // 배수 v 로 그려 봄: 제목이 처음보다 여러 줄이 되면 제목만 처음 줄 수에 맞는 데까지 덜 키움
            var draw = function (v) {
                var a, b, m, i;
                set(v); box.style.setProperty('--ls-title-k', '1');
                if (!title || lineCount(title) <= titleLines) return;
                for (a = 1 / v, b = 1, i = 0; i < 6; i++) { m = (a + b) / 2; box.style.setProperty('--ls-title-k', String(m)); if (lineCount(title) > titleLines) b = m; else a = m; }
                box.style.setProperty('--ls-title-k', String(Math.floor(a * 1000) / 1000));
            };
            var bad = function () {
                return over() || (!!title && lineCount(title) > titleLines) || labels.some(function (p) { return lineCount(p[0]) > p[1]; }) ||
                    (!narrow && cards.length > 0 && cardRoom(cards) < 1);   // 줄 수는 같아도 낱말 가운데가 끊기면 덜 키움
            };
            var lo = 1, hi = cap, mid;
            draw(hi);
            if (!bad()) lo = hi;
            else for (k = 0; k < 7; k++) { mid = (lo + hi) / 2; draw(mid); if (bad()) hi = mid; else lo = mid; }
            s = Math.floor(lo * 100) / 100;
            draw(s);
            for (k = 0; k < 5 && s > 1 && bad(); k++) { s = Math.round((s - 0.01) * 100) / 100; draw(s); }   // 내림한 값은 아직 재 보지 않은 값
            if (s <= 1) { s = 1; set(1); box.style.removeProperty('--ls-title-k'); }
        }
        return s;
    }
    /* 내용 파일 검사 (시험용): 문제 목록을 돌려줌 */
    function check(exp, def) {
        var bad = [];
        if (!/^[a-z0-9]+$/.test(String(exp || ''))) bad.push(exp + ': 실험 키는 영어 소문자·숫자');
        if (!def || typeof def.title !== 'string' || !def.title) bad.push(exp + ': title 없음');
        if (!def || !def.stages || typeof def.stages !== 'object') { bad.push(exp + ': stages 없음'); return bad; }
        // 수업 전체의 words: { kinds: { 장 종류: 글 }, kindResp · wait · resp · note: 글 } (글만, 60자까지)
        if (def.words != null) {
            var W = def.words, okW = typeof W === 'object' && !Array.isArray(W) && Object.keys(W).every(function (k) {
                if (k === 'kinds') return W.kinds && typeof W.kinds === 'object' && Object.keys(W.kinds).every(function (kk) { return !!KINDS[kk] && wordOk(W.kinds[kk]); });
                return /^(kindResp|wait|resp|note)$/.test(k) && wordOk(W[k]);
            });
            if (!okW) bad.push(exp + ': words 는 { kinds: { 장 종류: 글 }, kindResp · wait · resp · note: 글(60자까지, 태그 없이) }');
        }
        if (def.grow != null && !growOk(def.grow)) bad.push(exp + ': grow 는 1 보다 크고 2 까지인 수');
        var seenKey = {};
        Object.keys(def.stages).forEach(function (sk) {
            var list = def.stages[sk];
            if (!Array.isArray(list) || !list.length) { bad.push(exp + '.' + sk + ': 장 목록이 비었음'); return; }
            list.forEach(function (s, i) {
                var at = exp + '.' + sk + '[' + i + ']';
                if (!s || !KINDS[s.kind]) bad.push(at + ': kind 는 ' + Object.keys(KINDS).join('·'));
                if (!s || typeof s.title !== 'string' || !s.title.trim()) bad.push(at + ': title 없음');
                if (s && s.flow != null && !(Array.isArray(s.flow) && s.flow.length && s.flow.length <= 6 && s.flow.every(function (x) { return x && /^<svg[\s>]/i.test(String(x.img || '')) && !/<script|\son\w+\s*=|javascript:/i.test(String(x.img) + String(x.t || '')); }))) bad.push(at + ': flow 는 [{ n, img(svg), t }] 1~6칸');
                if (s && !s.body && !s.ask && !s.vars && !s.flow) bad.push(at + ': body·ask·vars 중 하나는 있어야 함');
                if (s && s.reveal && !s.ask) bad.push(at + ': reveal 은 ask 와 함께');
                // key: (✍️ 장이면) 학생 화면에서 이 장이 말하는 자리([data-lesson-at~="key"], js/class-share.js placeGo)와도 짝.
                // key: 그 장의 풀이가 학생 화면 어느 답([data-lesson-answer])과 짝인지 (영어 소문자·숫자·-, 한 실험 안에서 하나씩)
                if (s && s.key != null) {
                    if (typeof s.key !== 'string' || !/^[a-z0-9][a-z0-9-]{0,39}$/.test(s.key)) bad.push(at + ': key 는 영어 소문자·숫자·- (40자까지)');
                    else if (seenKey[s.key]) bad.push(at + ': key ' + s.key + ' 가 ' + seenKey[s.key] + ' 와 겹침');
                    else seenKey[s.key] = at;
                }
                // opens: 풀이를 열 때 함께 여는 다른 key (두 장을 합친 장 — 폰의 그 퀴즈 ⭕·점수도 같이 열림)
                if (s && s.opens != null && !(Array.isArray(s.opens) && s.opens.every(function (k) { return typeof k === 'string' && /^[a-z0-9][a-z0-9-]{0,39}$/.test(k); }) && s.key)) bad.push(at + ': opens 는 key 목록 (그 장에 key 가 있어야 함)');
                if (s && s.opens && s.opens.indexOf && s.opens.forEach) s.opens.forEach(function (k) { if (seenKey[k]) bad.push(at + ': opens ' + k + ' 가 다른 장 key 와 겹침'); else seenKey[k] = at; });
                if (s && s.kind === 'vars' && !(s.vars && s.vars.change && s.vars.measure && Array.isArray(s.vars.keep) && s.vars.keep.length)) bad.push(at + ': vars 는 change·keep[]·measure');
                                if (s && s.revealImg && !s.reveal) bad.push(at + ': revealImg 는 reveal 과 함께');
                // mode: 이 장을 띄울 때 학생 화면 ('look' 👀 앞 화면을 봐요 — 화면을 비움 · 'phone' ✍️ 내 화면에서 해요 — 자기 화면을 써야 하는 장은 꼭 이것)
                if (s && s.mode != null && s.mode !== 'look' && s.mode !== 'phone') bad.push(at + ": mode 는 'look' 또는 'phone'");
                // stay: 풀이를 연 뒤에도 학생 화면을 비우지 않음 (풀이가 '학생 화면에 쓰기 · 보기'로 이어지는 ✍️ 장)
                if (s && s.stay != null && !(s.stay === true && s.mode === 'phone' && s.reveal)) bad.push(at + ": stay 는 true, mode 'phone' 이고 풀이가 있는 장에만");
                // words: 그 장만의 머리말 · 안내 글 (글만, 60자까지) · flowArrow: 참 · 거짓
                if (s && s.words != null && !(typeof s.words === 'object' && !Array.isArray(s.words) && Object.keys(s.words).every(function (k) { return /^(kind|wait|resp|note)$/.test(k) && wordOk(s.words[k]); }))) bad.push(at + ': words 는 { kind · wait · resp · note: 글(60자까지, 태그 없이) }');
                if (s && s.flowArrow != null && typeof s.flowArrow !== 'boolean') bad.push(at + ': flowArrow 는 true · false');
                if (s && s.grow != null && !growOk(s.grow)) bad.push(at + ': grow 는 1 보다 크고 2 까지인 수');
                ['title', 'body', 'ask', 'reveal', 'note', 'img', 'revealImg'].forEach(function (f) {
                    if (s && s[f] != null && typeof s[f] !== 'string') bad.push(at + ': ' + f + ' 는 글');
                    if (s && typeof s[f] === 'string' && /<script|\son\w+\s*=|javascript:/i.test(s[f])) bad.push(at + ': ' + f + ' 에 스크립트');
                });
            });
        });
        return bad;
    }
    /* ---------- 📖 선생님이 고친 수업 자료 (2026-11-23 선생님 "수업 자료는 내가 편집할 수 있게 편집모드도", 편집 화면 projects/lesson-editor.html) ----------
       교사 구글 계정에 실험마다 하나 (Firestore lessonEdits/{uid}/exps/{exp}, js/lab-store.js lessonEdit…). 모양:
         { v: 1, exp, stages: { 단계 키: [항목, …] } }
         항목 = 기본 장 { ref: 'k:<key>' | 's:<단계>:<순서>', of: 원래 제목(글만), hide: true(숨김), set: { title, body, ask, reveal, note, vars } }
              | 새 장   { add: 'my-…'(새 key), kind, title, body, ask, reveal, note, vars }
       · 기본 장의 key 는 그대로 (학생 화면 답 가리기·로켓 응답이 key 에 묶임), 새 장은 'my-' 로 시작하는 새 key
       · 고친 목록에 없는 기본 장(나중에 내용 파일에 더해진 장)은 그 단계 끝에 붙임 — 새 내용을 조용히 잃지 않게
       · 받은 글은 허용 태그만 남김(sanitize): 굵게·기울임·밑줄·목록·문단·줄바꿈·작은 글씨·첨자·표·class(영어 소문자·숫자·-)만, 나머지 태그·속성은 버림 */
    var EDIT_FIELDS = { title: 200, body: 6000, ask: 1500, reveal: 6000, note: 3000 };
    var VAR_MAX = 300, KEEP_MAX = 8;
    var ALLOW_TAGS = { p: 1, br: 1, b: 1, strong: 1, i: 1, em: 1, u: 1, ul: 1, ol: 1, li: 1, small: 1, sub: 1, sup: 1, span: 1, mark: 1, table: 1, thead: 1, tbody: 1, tr: 1, th: 1, td: 1 };
    var VOID_TAGS = { br: 1 };
    function sanitize(html, max) {
        var s = String(html == null ? '' : html);
        // 내용까지 버릴 것: 스크립트·스타일·주석 등
        s = s.replace(/<!--[\s\S]*?(-->|$)/g, '').replace(/<(script|style|iframe|object|embed|svg|math|template|textarea|select|noscript)\b[\s\S]*?(<\/\1\s*>|$)/gi, '');
        var out = '', re = /<\/?[a-zA-Z][^>]*>?/g, last = 0, m;
        function textPart(t) { return t.replace(/&(?!(#\d{1,7}|#x[0-9a-f]{1,6}|[a-z][a-z0-9]{1,30});)/gi, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
        while ((m = re.exec(s))) {
            out += textPart(s.slice(last, m.index));
            last = re.lastIndex;
            var t = /^<(\/?)([a-zA-Z][a-zA-Z0-9]*)([^>]*)>?$/.exec(m[0]);
            if (!t) continue;
            var close = t[1] === '/', name = t[2].toLowerCase();
            if (name === 'div') name = 'p';   // 글 고치기 칸(contenteditable)이 줄마다 div 를 만듦
            if (!ALLOW_TAGS[name]) continue;
            if (close) { if (!VOID_TAGS[name]) out += '</' + name + '>'; continue; }
            var cls = /\sclass\s*=\s*("([^"]*)"|'([^']*)')/i.exec(t[3]), cv = cls ? (cls[2] != null ? cls[2] : cls[3]) : '';
            out += '<' + name + (cv && /^[a-z0-9 _-]{1,60}$/.test(cv) ? ' class="' + cv + '"' : '') + '>';
        }
        out += textPart(s.slice(last));
        out = out.replace(/<p>\s*(<br>)?\s*<\/p>/g, '').trim();
        if (max && out.length > max) out = out.slice(0, max).replace(/<[^>]*$/, '');
        return out;
    }
    function plain(html) { return String(html == null ? '' : html).replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(); }
    function cleanResp(r) {
        if (!r || typeof r !== 'object' || (r.type !== 'pick' && r.type !== 'text')) return null;
        var o = { type: r.type };
        if (r.type === 'pick') {
            o.choices = (Array.isArray(r.choices) ? r.choices : []).map(function (c) { return plain(c).slice(0, 60); }).filter(Boolean).slice(0, 6);
            if (o.choices.length < 2) return null;
            var a = Math.round(Number(r.answer));
            o.answer = r.answer != null && r.answer !== '' && a >= 0 && a < o.choices.length ? a : -1;
        }
        return o;
    }
    // 띄울 때 학생에게 보내는 물음 (정답 빼고). 응답 장이 아니면 null
    function respQ(slide) {
        if (!slide || !slide.resp || !NEW_KEY_RE.test(String(slide.key || ''))) return null;
        var q = { type: slide.resp.type, text: (plain(slide.ask) || plain(slide.title)).slice(0, 300) };
        if (slide.resp.type === 'pick') q.choices = slide.resp.choices.slice();
        return q;
    }
    function cleanVars(v) {
        if (!v || typeof v !== 'object') return null;
        var keep = (Array.isArray(v.keep) ? v.keep : []).map(function (x) { return sanitize(x, VAR_MAX); }).filter(Boolean).slice(0, KEEP_MAX);
        return { change: sanitize(v.change, VAR_MAX), keep: keep, measure: sanitize(v.measure, VAR_MAX), predict: sanitize(v.predict, VAR_MAX) };
    }
    // 장 하나의 자리 이름 (key 가 있으면 key, 없으면 단계·순서)
    function refOf(stage, slide, i) { return slide && slide.key ? 'k:' + slide.key : 's:' + stage + ':' + i; }
    var NEW_KEY_RE = /^my-[a-z0-9-]{1,36}$/;
    /* 내가 바꾼 그림 (② 2026-11-23): 장에는 'my-img:<그림 id>' 만, 그림은 내 계정 문서 lessonEdits/{uid}/imgs/{id} 에 data URL 로
       (선생님 기기에서 긴 변 1280px·WebP/JPEG·300KB 아래로 줄여 캔버스로 다시 그린 것 — SVG·다른 주소는 받지 않음).
       그릴 때는 resolveImgs 가 data URL 로 바꿔 넣음 (못 읽은 그림은 뺌) */
    var IMG_REF_RE = /^my-img:i[a-z0-9]{15}$/, IMG_DATA_RE = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+\/=]+$/;
    function imgIds(def) {
        var out = [];
        if (def && def.stages) Object.keys(def.stages).forEach(function (k) { def.stages[k].forEach(function (s) {
            ['img', 'revealImg'].forEach(function (f) { if (IMG_REF_RE.test(String(s[f] || ''))) { var id = s[f].slice(7); if (out.indexOf(id) < 0) out.push(id); } });
        }); });
        return out;
    }
    // map: { 그림 id: data URL } → 장의 'my-img:' 를 data URL 로 (모양이 틀리거나 없는 그림은 뺌). 장 하나에도 씀
    function imgSlide(s, map) {
        var o = s;
        ['img', 'revealImg'].forEach(function (f) {
            if (!IMG_REF_RE.test(String(s[f] || ''))) return;
            if (o === s) { o = {}; Object.keys(s).forEach(function (k) { o[k] = s[k]; }); }
            var d = map && map[s[f].slice(7)];
            if (typeof d === 'string' && IMG_DATA_RE.test(d)) o[f] = d; else delete o[f];
        });
        return o;
    }
    function resolveImgs(def, map) {
        if (!def || !def.stages) return def;
        var out = {}; Object.keys(def).forEach(function (k) { out[k] = def[k]; });
        out.stages = {};
        Object.keys(def.stages).forEach(function (k) { out.stages[k] = def.stages[k].map(function (s) { return imgSlide(s, map); }); });
        return out;
    }
    function newSlide(e) {
        if (!e || !NEW_KEY_RE.test(String(e.add || '')) || !KINDS[e.kind]) return null;
        var s = { kind: e.kind, key: e.add, title: sanitize(e.title, EDIT_FIELDS.title) || '(제목 없음)', mine: true };
        ['body', 'ask', 'reveal', 'note'].forEach(function (f) { var v = sanitize(e[f], EDIT_FIELDS[f]); if (v) s[f] = v; });
        if (!s.ask) delete s.reveal;
        ['img', 'revealImg'].forEach(function (f) { if (IMG_REF_RE.test(String(e[f] || ''))) s[f] = e[f]; });
        if (!s.reveal) delete s.revealImg;
        // 📱 응답 물음 (③): 학생 폰·노트북이 답함 → mode 'phone' (띄우면 수업 문서 lesson.q 로 물음이 감, 정답은 교사 화면에만)
        var r = cleanResp(e.resp);
        if (r) { s.resp = r; s.mode = 'phone'; if (!s.ask) s.ask = s.title; }
        if (e.kind === 'vars') { s.vars = cleanVars(e.vars); if (!s.vars || !s.vars.change) { s.kind = 'concept'; delete s.vars; } }
        if (!s.body && !s.ask && !s.vars) s.body = '';
        // 수업 전체의 머리말 · 안내 글 (resolveEdit 가 내용 파일의 words 로 넣어 둠)
        if (growOk(e.grow)) s.grow = e.grow;
        if (e.words && typeof e.words === 'object') { var w = {}; ['kind', 'wait', 'resp', 'note'].forEach(function (f) { if (wordOk(e.words[f])) w[f] = e.words[f]; }); if (Object.keys(w).length) s.words = w; }
        return s;
    }
    function mergeSlide(base, set) {
        var s = {}; Object.keys(base).forEach(function (k) { s[k] = base[k]; });
        if (!set || typeof set !== 'object') return s;
        Object.keys(EDIT_FIELDS).forEach(function (f) {
            if (typeof set[f] !== 'string') return;
            var v = sanitize(set[f], EDIT_FIELDS[f]);
            if (v) s[f] = v; else if (f !== 'title') delete s[f];
        });
        // 그림: 'my-img:<id>' (내 계정 그림 문서) 또는 '' (그림 빼기). 다른 주소는 받지 않음
        ['img', 'revealImg'].forEach(function (f) {
            if (typeof set[f] !== 'string') return;
            if (set[f] === '') delete s[f]; else if (IMG_REF_RE.test(set[f])) s[f] = set[f];
        });
        if (!s.ask) { delete s.reveal; delete s.revealImg; }
        if (set.vars && base.kind === 'vars') { var cv = cleanVars(set.vars); if (cv && cv.change) s.vars = cv; }
        s.edited = true;
        return s;
    }
    /* 기본 내용 + 고친 자료 → 단계마다 항목 목록 (편집 화면이 그대로 씀)
       항목 = { ref, base(기본 장), hide, set } | { add, kind, title, … }(새 장). stageKeys: 기본 단계 다음에 고친 자료에만 있는 단계 */
    function noMin(t) { return String(t).replace(/\s*\(\d+분\)\s*$/, ''); }
    function resolveEdit(def, edit) {
        var st = (def && def.stages) || {}, es = edit && edit.stages && typeof edit.stages === 'object' ? edit.stages : {};
        var keys = Object.keys(st), out = {};
        Object.keys(es).forEach(function (k) { if (keys.indexOf(k) < 0 && /^[a-z0-9_-]{1,20}$/.test(k)) keys.push(k); });
        keys.forEach(function (sk) {
            var base = (st[sk] || []).map(function (s, i) { return { s: s, ref: refOf(sk, s, i), t: plain(s.title), used: false }; });
            var list = es[sk], res = [];
            if (Array.isArray(list)) list.forEach(function (e) {
                if (!e || typeof e !== 'object') return;
                if (e.add) { if (NEW_KEY_RE.test(String(e.add)) && KINDS[e.kind]) res.push(lessonGrow(def, lessonWords(def, copy(e)))); return; }
                var of = e.of == null ? null : plain(e.of), free = base.filter(function (b) { return !b.used; });
                // 같은 자리 + 같은 제목 → 같은 제목 → (key 자리면) 같은 key — 내용 파일이 나중에 바뀌어도 되도록
                var b = free.filter(function (x) { return x.ref === e.ref && (of == null || x.t === of); })[0] ||
                        (of ? free.filter(function (x) { return x.t === of; })[0] : null) ||
                        (of ? free.filter(function (x) { return noMin(x.t) === noMin(of); })[0] : null) ||   // 제목 끝의 시간만 바뀐 장 ('… (16분)' → '… (11분)')
                        (/^k:/.test(String(e.ref)) ? free.filter(function (x) { return x.ref === e.ref; })[0] : null);
                if (!b) return;
                b.used = true;
                res.push({ ref: b.ref, base: b.s, hide: e.hide === true, set: e.set && typeof e.set === 'object' ? copy(e.set) : {} });
            });
            // 고친 자료에 없는 기본 장(내용 파일에 나중에 더했거나 제목 · key 가 바뀐 장)은 기본 순서의 제자리에 끼움:
            //   기본 순서로 바로 앞 장의 뒤, 앞 장이 없으면 뒤에 오는 장의 바로 앞, 둘 다 없으면 맨 뒤.
            //   (2026-12-24: 예전에는 모두 맨 뒤에 붙여서, 저장해 둔 자료가 있는 선생님은 제목이 바뀐 '수업 체험' 장이 그 단계의 맨 끝으로 밀렸음)
            var posOf = function (b) { if (!b.used) return -1; for (var n = 0; n < res.length; n++) if (res[n].base === b.s) return n; return -1; };
            base.forEach(function (b, i) {
                if (b.used) return;
                var item = { ref: b.ref, base: b.s, hide: false, set: {} }, k = -1, j;
                for (j = i - 1; j >= 0 && k < 0; j--) k = posOf(base[j]);
                if (k >= 0) res.splice(k + 1, 0, item);
                else { for (j = i + 1; j < base.length && k < 0; j++) k = posOf(base[j]); if (k >= 0) res.splice(k, 0, item); else res.push(item); }
                b.used = true;
            });
            out[sk] = res;
        });
        return { stageKeys: keys, stages: out };
    }
    function copy(o) { return JSON.parse(JSON.stringify(o)); }
    // 항목 하나 → 그릴 장 (숨긴 장은 null)
    function entrySlide(e) { return e.hide ? null : e.base ? mergeSlide(e.base, e.set) : newSlide(e); }
    function applyEdit(def, edit) {
        if (!edit || !edit.stages || typeof edit.stages !== 'object') return def;
        var R = resolveEdit(def, edit), out = { title: (def && def.title) || '', stages: {}, edited: true };
        if (def && def.words) out.words = def.words;
        if (def && growOk(def.grow)) out.grow = def.grow;
        var hidden = [];
        R.stageKeys.forEach(function (sk) {
            var list = R.stages[sk].map(entrySlide).filter(Boolean);
            if (list.length) out.stages[sk] = list;
            R.stages[sk].forEach(function (e) { if (e.base && e.hide && e.base.key) hidden.push(e.base); });
        });
        // 숨긴 장 중 key 가 있는 장 (학생 화면 답과 묶임): 띄우지는 않지만 교사 화면 '🔓 모든 풀이 열기'가 그 key 도 열게 (단계 키 '_hidden' 은 어느 단계도 아님)
        if (hidden.length) out.stages._hidden = hidden;
        return out;
    }
    // 편집 화면의 항목 목록 → 저장할 고친 자료 (기본 장은 바꾼 칸만, 원래 제목을 함께 — 자리가 바뀌어도 찾게)
    function toEdit(exp, stages) {
        var out = { v: 1, exp: exp, stages: {} };
        Object.keys(stages).forEach(function (sk) {
            out.stages[sk] = stages[sk].map(function (e) {
                if (!e.base) {
                    var n = { add: e.add, kind: e.kind };
                    ['title', 'body', 'ask', 'reveal', 'note'].forEach(function (f) { var v = sanitize(e[f], EDIT_FIELDS[f]); if (v) n[f] = v; });
                    if (e.kind === 'vars' && e.vars) n.vars = cleanVars(e.vars);
                    ['img', 'revealImg'].forEach(function (f) { if (IMG_REF_RE.test(String(e[f] || ''))) n[f] = e[f]; });
                    var rp = cleanResp(e.resp); if (rp) n.resp = rp;
                    if (e.hide === true) n.hide = true;   // 새 장도 숨겨 둘 수 있음 (2026-12-11)
                    return n;
                }
                var o = { ref: e.ref, of: plain(e.base.title) };
                if (e.hide) o.hide = true;
                var set = {};
                Object.keys(EDIT_FIELDS).forEach(function (f) {
                    if (typeof e.set[f] !== 'string') return;
                    var v = sanitize(e.set[f], EDIT_FIELDS[f]);
                    if (v !== sanitize(e.base[f] || '', EDIT_FIELDS[f])) set[f] = v;
                });
                ['img', 'revealImg'].forEach(function (f) {
                    if (typeof e.set[f] === 'string' && (e.set[f] === '' || IMG_REF_RE.test(e.set[f])) && e.set[f] !== (e.base[f] || '')) set[f] = e.set[f];
                });
                if (e.set.vars && e.base.vars) { var cv = cleanVars(e.set.vars); if (JSON.stringify(cv) !== JSON.stringify(cleanVars(e.base.vars))) set.vars = cv; }
                if (Object.keys(set).length) o.set = set;
                return o;
            });
        });
        return out;
    }

    // 내용 파일 불러오기 (없으면 null, 아무것도 깨지지 않게)
    var loading = {};
    /* 발표 보기가 부르는 곳: 기본 내용 + (구글 로그인한 선생님이면) 내 고친 자료를 덮어 씀.
       LessonSlides.noEdits = true 면 기본만 (편집 화면이 기본을 따로 볼 때) */
    // 🔍 수업 흐름 점검(projects/lesson-flow.html, 2026-12-21): 점검 화면 안의 개발자 모드 발표 보기는 편집 화면이 지금 고치고 있는 자료(저장 전 포함)로 그림
    function flowDef(exp) {
        try {
            var P = root && root.parent && root.parent !== root ? root.parent : null, F = P && P.LAB_FLOW_DEF;
            return F && F.exp === exp && F.def && F.def.stages && P.LabStore && P.LabStore.demo && P.LabStore.demo.on ? copy(F.def) : null;
        } catch (e) { return null; }   // 다른 사이트 틀 안
    }
    function load(exp, base) {
        var fd = flowDef(exp);
        if (fd) return Promise.resolve(fd);
        return loadBase(exp, base).then(function (def) {
            var LS = root && root.LabStore;
            if (!LS || LessonSlides.noEdits || !/^[a-z0-9]+$/.test(String(exp || ''))) return def;
            return Promise.resolve(LS.currentUser()).then(function (u) {
                return u && (u.google || window.LAB_BOARD_ON) ? LS.call('lab:', { action: 'lessonEditGet', exp: exp }, 8000) : null;   // 📺 전자칠판: 연결한 선생님이 고친 자료 (js/class-board.js)
            }).then(function (r) {
                if (!(r && r.ok && r.edit)) return def;
                var m = applyEdit(def, r.edit), ids = imgIds(m);
                if (!ids.length) return m;
                // 내가 바꾼 그림: 그림마다 문서 하나 (발표 보기를 열 때 한 번씩)
                return Promise.all(ids.map(function (id) {
                    return LS.call('lab:', { action: 'lessonImgGet', id: id }, 15000).then(function (x) { return x && x.ok ? x.data : ''; }, function () { return ''; });
                })).then(function (datas) { var map = {}; ids.forEach(function (id, i) { map[id] = datas[i]; }); return resolveImgs(m, map); });
            }, function () { return def; });
        });
    }
    function loadBase(exp, base) {
        if (!/^[a-z0-9]+$/.test(String(exp || '')) || typeof document === 'undefined') return Promise.resolve(null);
        if (DB[exp]) return Promise.resolve(DB[exp]);
        if (loading[exp]) return loading[exp];
        loading[exp] = new Promise(function (res) {
            var sc = document.createElement('script');
            sc.src = (base || '../js/lesson-content/') + exp + '.js';
            sc.onload = function () { res(DB[exp] || null); };
            sc.onerror = function () { delete loading[exp]; res(null); };
            document.head.appendChild(sc);
        });
        return loading[exp];
    }
    var LessonSlides = { KINDS: KINDS, slidesFor: slidesFor, gateOf: gateOf, firstPanel: firstPanel, render: render, fit: fit, check: check, load: load, loadBase: loadBase,
        sanitize: sanitize, plain: plain, applyEdit: applyEdit, resolveEdit: resolveEdit, entrySlide: entrySlide, toEdit: toEdit, refOf: refOf, imgIds: imgIds, cleanResp: cleanResp, respQ: respQ, respHtml: respHtml, imgSlide: imgSlide, resolveImgs: resolveImgs, IMG_REF_RE: IMG_REF_RE, IMG_DATA_RE: IMG_DATA_RE, EDIT_FIELDS: EDIT_FIELDS, NEW_KEY_RE: NEW_KEY_RE };
    /* 🔧 선생님용 · 강사용 카드(css/lesson-slides.css '.ls-note[open] > div'): 펼 때 그 장에 남은 자리(장 위쪽 ~ 아래 줄)만큼만 높이를 주고,
       카드의 ✕ · 바깥을 누르거나 장을 넘기는 키를 누르면 접음 — 편 채로 실험 화면에 다녀와도 장을 가리고 남지 않게 (2026-12-28 연수 가상 수업).
       ✕ 는 카드가 장의 단추를 덮었을 때 손가락으로 바로 닫는 자리(고친 판 예행연습: 덮인 단추를 누르려다 한 번씩 헛누름) */
    if (typeof document !== 'undefined' && document.addEventListener && root && !root.__lsNoteHooks) {
        root.__lsNoteHooks = true;
        var noteBox = function (d) { for (var c = d.firstElementChild; c; c = c.nextElementSibling) if (c.tagName !== 'SUMMARY') return c; return null; };
        var sizeNote = function (d) {
            var box = noteBox(d), s = d.closest ? d.closest('.ls-slide') : null, f = d.closest ? d.closest('.ls-foot') : null;
            if (!box || !s || !f) return;
            box.style.maxHeight = Math.max(96, Math.floor(f.getBoundingClientRect().top - s.getBoundingClientRect().top - 12)) + 'px';
        };
        var closeNotes = function (keep) {
            var open = document.querySelectorAll('.ls-note[open]');
            for (var i = 0; i < open.length; i++) if (open[i] !== keep) open[i].open = false;
        };
        document.addEventListener('toggle', function (e) { var d = e.target; if (d && d.classList && d.classList.contains('ls-note') && d.open) sizeNote(d); }, true);
        document.addEventListener('click', function (e) {
            var t = e.target && e.target.closest ? e.target : null;
            closeNotes(t && !t.closest('.ls-note-x') ? t.closest('.ls-note') : null);
        }, true);
        document.addEventListener('keydown', function (e) {
            var inNote = e.target && e.target.closest && e.target.closest('.ls-note');
            if (/^(ArrowRight|ArrowLeft|PageDown|PageUp|Escape)$/.test(e.key) || (!inNote && (e.key === ' ' || e.key === 'Enter'))) closeNotes(null);
        }, true);
        if (root.addEventListener) root.addEventListener('resize', function () { var open = document.querySelectorAll('.ls-note[open]'); for (var i = 0; i < open.length; i++) sizeNote(open[i]); });
    }
    return { LessonContent: LessonContent, LessonSlides: LessonSlides };
});
