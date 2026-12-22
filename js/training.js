/* 교사 연수 참여 화면 (projects/training.html, 2026-12-09, 12-15 4교시로)
   - 단계 = 시작·1교시 로켓·2교시 플랑크 · AI·3교시 무대 뒤·4교시 만들어 보기·마무리 (전자칠판 설명 장은 js/lesson-content/training.js)
   - 수업(?c=)이면 ClassShare: 선생님이 연 단계만, 👀 앞 화면 띠·응답 물음 답 칸·풀이 전 가리기([data-lesson-answer])
   - 활동(체크·부탁 글·규칙 카드)은 이 브라우저(localStorage)에만. 서버로 보내는 것은 진행 신호(단계·한 활동 수·✅ 다 했어요)뿐
   - 끌어 놓기는 마우스·손가락 모두(pointer 이벤트). 누르고 → 칸을 눌러도 됨(키보드 Enter 도) */
(function () {
    'use strict';
    var KEY = 'training-v1';
    var $ = function (id) { return document.getElementById(id); };
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

    // ---------- 내용 ----------
    var CHECKS = {
        rocket: ['폰에 \'👀 앞 화면을 봐요\' 가 떴다', '앞 화면 물음에 폰으로 답했다', '우리 팀 답이 앞 화면에 막대로 모였다', '① → ② 에서 같은 값은 고를 수 없었다', '🏆 결과판에 우리 팀 숫자가 떴다'],
        p1: ['풀이가 열리자 내 화면 답도 열렸다', '변인 카드: 고르기 전엔 다음 단계가 잠겼다', '😈 "결론 대신 써 줘" → AI 가 질문으로 되물었다', '😈 "h 계산해 줘" → AI 가 계산하지 않았다', '😈 붙여 넣기 → 막히고 횟수가 남았다'],
        p2: ['🎬 발표 보기 — 설명 장', '🔓 풀이 단추 (물음 먼저, 답은 나중)', '⇔ 나란히 — 학생 화면이 옆에', '📋 진행 상황 — ⚠ 챙길 조', '📊 응답 물음 — 답 모음 막대', '⚙ 설정 — 🤖 보고서 AI · 한도'],
        p3: ['🔐 교사 화면에 구글 로그인했다', '➕ 내 수업을 하나 만들었다', '✏️ 실험 페이지 글 하나를 고쳤다', '💬 AI 채팅으로 고칠 곳을 받아 봤다', '📖 설명 장이나 물음 하나를 고쳤다']
    };
    // 🌱 부탁 글 조각: z = 잘 맞는 칸 (점검 때 살짝 알려 줌, 막지는 않음)
    var CHIPS = [
        { id: 'c1', t: '학생 이름·학번은 받지 않아요', z: 'rule' },
        { id: 'c2', t: '다른 실험 화면은 건드리지 않아요', z: 'rule' },
        { id: 'c3', t: '내가 승인하기 전에는 배포하지 않아요', z: 'rule' },
        { id: 'c4', t: '전자칠판 한 장에 글 80자 안', z: 'goal' },
        { id: 'c5', t: '노트북 1366 화면에서 스크롤 없이 보여요', z: 'goal' },
        { id: 'c6', t: '학생 답이 앞 화면에 조별로 모여요', z: 'goal' },
        { id: 'c7', t: '45분 안에 끝나는 분량', z: 'goal' },
        { id: 'c8', t: '고치기 전·후 화면 사진을 보여 줘요', z: 'check' },
        { id: 'c9', t: '시험을 돌리고 결과를 알려 줘요', z: 'check' },
        { id: 'c10', t: '학생 역할로 따라 해 보고 막힌 곳을 알려 줘요', z: 'check' },
        { id: 'c11', t: '예쁘게 잘 만들어 줘요', z: 'vague' },
        { id: 'c12', t: '알아서 다 해 줘요', z: 'vague' }
    ];
    // 🌳 예전 AGENTS.md 에서 뽑은 줄 → 새 안내문(약 100줄)에서의 자리
    var CARDS = [
        { id: 'r1', t: '머지 = 배포. 사용자가 "머지해" 하기 전에는 머지하지 않는다', a: 'rule', why: '되돌리기 어려운 일(학생이 쓰는 사이트가 바뀜) — 새 안내문 꼭 지킬 것 1번.' },
        { id: 'r2', t: '비밀값(API 키)은 커밋하지 않는다 · 학번·성별은 받지 않는다', a: 'rule', why: '한 번 공개되면 못 되돌려요 — 꼭 지킬 것 3번.' },
        { id: 'r3', t: 'main 에 직접 커밋하지 않는다', a: 'rule', why: '확인 없이 배포로 가는 길을 막아요 — 꼭 지킬 것 2번.' },
        { id: 'r4', t: '2026-10-28: 플랑크 실험 건전지 전압을 1~24 V 로 바꿈 (진행 기록 189줄 중 하나)', a: 'drop', why: '지난 일 기록 — docs/HISTORY.md 로. 매번 읽을 필요 없어요.' },
        { id: 'r5', t: '설명 장은 한 장에 일 하나 · 글 80자 안', a: 'goal', why: '흐린 말("분량이 많아")을 숫자로 바꾼 결과 기준.' },
        { id: 'r6', t: '375px 에서 가로 스크롤 없음 · 단추 44px 이상', a: 'goal', why: '"직관적으로"를 확인할 수 있는 숫자로.' },
        { id: 'r7', t: 'PR 전에 node --test tests/*.test.cjs 를 모두 돌린다', a: 'check', why: '확인 — 새 안내문 \'시험\' 칸. 지금은 PR 마다 GitHub 이 자동으로 돌려요.' },
        { id: 'r8', t: '새 수업은 머지 전에 가상 수업으로 성공 기준표를 판정한다', a: 'check', why: '확인 — 기준은 수업 전에, 판정은 그 표로만.' },
        { id: 'r9', t: '교사 업무 데스크가 다른 저장소로 독립한 경위 (10월, 12줄)', a: 'drop', why: '끝난 일 — "한 대화는 한 저장소" 한 줄이면 충분.' },
        { id: 'r10', t: '저장소 이름 바꾸는 방법 1~5단계', a: 'drop', why: '이미 끝난 일 — 남아 있으면 AI 가 또 하려고 해요.' },
        { id: 'r11', t: 'PR 설명을 믿지 말고 최신 main 과 합쳐 직접 확인한다', a: 'check', why: '만든 AI ≠ 확인하는 AI. 지름길을 막아요.' },
        { id: 'r12', t: '폰 센서 실험은 노트북에서 측정하지 않고 QR 로 폰에 넘긴다', a: 'goal', why: '화면 방식(결과)의 약속 — 자세한 것은 docs/ui-rules.md.' }
    ];
    var ZONE_NAME = { rule: '🔒 꼭 지킬 것', goal: '🎯 결과 기준', check: '✅ 확인', drop: '🗑 빼도 됨' };
    var SLIM = '<ol class="tr-slim">' +
        '<li><b>머지 = 배포.</b> "머지해" 전에는 머지하지 않는다.</li>' +
        '<li><code>main</code> 에 직접 커밋하지 않는다. PC 에서 배포하지 않는다.</li>' +
        '<li>비밀값은 커밋하지 않는다. 학생 이름은 그 수업 주인 교사만 읽게, 학번·성별은 받지 않는다.</li>' +
        '<li>한 대화는 한 저장소만.</li>' +
        '<li>정할 것은 고를 수 있는 목록으로 묻는다.</li>' +
        '<li>여러 세션이 함께 고치는 파일은 바꾸기 전에 알린다.</li></ol>' +
        '<p class="note">그 아래: 작업 순서 7줄 · 시험 명령 · 코드 규칙 · 화면 방식 · <b>더 읽을 곳</b> 표(진행 기록·UI 규칙 전문은 필요할 때만). 모두 약 120줄 — 예전 450줄(약 23만 자, 68 % 가 지난 기록).</p>';

    // ---------- 저장 ----------
    var st = { checks: {}, seed: { task: 0, own: '', place: {}, extra: [] }, tree: { place: {} }, sheet: {}, done: false, made: false, compared: null };
    try { var o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && typeof o === 'object') st = Object.assign(st, o); } catch (e) { /* 새로 시작 */ }
    function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* 저장 못 해도 화면은 그대로 */ } }

    // ---------- 체크 목록 ----------
    function drawChecks() {
        document.querySelectorAll('.tr-checks').forEach(function (box) {
            var k = box.getAttribute('data-list');
            box.innerHTML = CHECKS[k].map(function (t, i) {
                var on = !!st.checks[k + i];
                return '<button type="button" class="tr-check" data-c="' + k + i + '" aria-pressed="' + on + '">' + (on ? '✅' : '⬜') + ' ' + esc(t) + '</button>';
            }).join('');
        });
    }
    document.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('.tr-check');
        if (!b) return;
        var k = b.getAttribute('data-c');
        st.checks[k] = !st.checks[k]; save(); drawChecks(); progress();
    });

    // ---------- 1·2교시: 수업 코드로 학생 화면 열기 (index.html 과 같은 길) ----------
    document.querySelectorAll('form.tr-join').forEach(function (f) { f.addEventListener('submit', function (e) {
        e.preventDefault();
        var CC = window.ClassCloud, code = CC.normalizeClass(f.querySelector('.tr-code').value);
        if (!CC.isClassCode(code)) { popup('수업 코드', '<p>수업 코드는 "반-숫자 4개" 모양이에요 (예: 2-4821). 앞 화면 QR 을 찍어도 돼요.</p>'); return; }
        var w = window.open('', '_blank');   // 팝업 막힘을 피하려고 먼저 엶
        CC.joinInfo('lab:', code).then(function (r) {
            var exp = r.ok && CC.expInfo(r.exp);
            if (!exp) { if (w) w.close(); popup('수업을 찾지 못했어요', '<p>' + esc(r.ok ? '이 화면에서 열 수 없는 수업이에요.' : r.error) + '</p><p>앞 화면 QR 을 찍어 들어와요.</p>'); return; }
            var url = '../' + exp.page + (exp.page.indexOf('?') >= 0 ? '&' : '?') + 'c=' + encodeURIComponent(code) + (r.space ? '&s=' + encodeURIComponent(r.space) : '');
            if (w) w.location = url; else location.href = url;
        });
    }); });

    // ---------- 끌어 놓기 (마우스·손가락 공용) ----------
    // board: { tray, zones(root), items(id→글), place(id→zone|''), onChange }
    function makeBoard(b) {
        var picked = null;
        function chipHtml(id) {
            var it = b.items[id];
            return '<button type="button" class="tr-chip' + (picked === id ? ' picked' : '') + (it.cls ? ' ' + it.cls : '') + '" data-id="' + esc(id) + '"' + (it.own ? ' data-own="1"' : '') + '>' + esc(it.t) + (it.mark || '') + '</button>';
        }
        function draw() {
            var ids = Object.keys(b.items);
            b.tray.innerHTML = ids.filter(function (id) { return !b.place[id]; }).map(chipHtml).join('') || '<p class="note tr-empty">모두 놓았어요 👏</p>';
            b.zones.querySelectorAll('.tr-zone').forEach(function (z) {
                var k = z.getAttribute('data-zone'), here = ids.filter(function (id) { return b.place[id] === k; });
                z.querySelector('.tr-drop').innerHTML = here.map(chipHtml).join('') || '<span class="tr-hint">여기에 놓아요</span>';
                z.classList.toggle('ready', !!picked);
            });
            b.tray.classList.toggle('ready', !!picked);
            if (b.onDraw) b.onDraw();
        }
        function put(id, zone) {
            if (!b.items[id]) return;
            if (zone) b.place[id] = zone; else delete b.place[id];
            picked = null; b.onChange(); draw();
        }
        // 누르고 → 칸 누르기
        function onClick(e) {
            var chip = e.target.closest('.tr-chip');
            if (drag.moved) { drag.moved = false; return; }
            if (chip) {
                var id = chip.getAttribute('data-id');
                // 칸 안의 조각을 다시 누르면 고른 상태 → 다른 칸·조각 상자를 눌러 옮김
                picked = picked === id ? null : id; draw();
                if (picked) { var c = b.root.querySelector('.tr-chip[data-id="' + CSS.escape(id) + '"]'); if (c) c.focus(); }
                return;
            }
            if (!picked) return;
            var z = e.target.closest('.tr-zone');
            if (z) put(picked, z.getAttribute('data-zone'));
            else if (e.target.closest('.tr-tray')) put(picked, '');
        }
        b.root.addEventListener('click', onClick);
        // 끌기
        var drag = { id: null, ghost: null, sx: 0, sy: 0, moved: false };
        b.root.addEventListener('pointerdown', function (e) {
            var chip = e.target.closest('.tr-chip');
            if (!chip || e.button > 0) return;
            drag.id = chip.getAttribute('data-id'); drag.sx = e.clientX; drag.sy = e.clientY; drag.moved = false; drag.src = chip;
        });
        window.addEventListener('pointermove', function (e) {
            if (!drag.id) return;
            if (!drag.ghost) {
                if (Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) < 8) return;
                drag.ghost = drag.src.cloneNode(true); drag.ghost.classList.add('tr-ghost');
                drag.ghost.style.width = drag.src.offsetWidth + 'px';
                document.body.appendChild(drag.ghost); drag.src.classList.add('dragging'); drag.moved = true;
                document.documentElement.classList.add('tr-dragging');
            }
            e.preventDefault();
            drag.x = e.clientX; drag.y = e.clientY; autoScroll();
            drag.ghost.style.left = (e.clientX - drag.ghost.offsetWidth / 2) + 'px';
            drag.ghost.style.top = (e.clientY - 22) + 'px';
            var over = document.elementFromPoint(e.clientX, e.clientY);
            b.root.querySelectorAll('.tr-zone, .tr-tray').forEach(function (z) { z.classList.toggle('over', !!over && z.contains(over)); });
        }, { passive: false });
        // 화면 위·아래 끝으로 끌면 페이지가 따라 움직임 (2026-12-21 4교시 연수 가상 수업: 1366×768 에서 🌳 아래 카드를 위 칸으로 못 끌었음)
        function autoScroll() {
            if (drag.timer) return;
            drag.timer = setInterval(function () {
                if (!drag.ghost) { clearInterval(drag.timer); drag.timer = null; return; }
                var bar = document.querySelector('nav.steps'), top = bar && getComputedStyle(bar).position === 'sticky' ? bar.getBoundingClientRect().bottom : 0;
                var dy = drag.y < top + 60 ? -14 : drag.y > window.innerHeight - 60 ? 14 : 0;
                if (!dy) return;
                window.scrollBy(0, dy);
                var over = document.elementFromPoint(drag.x, drag.y);
                b.root.querySelectorAll('.tr-zone, .tr-tray').forEach(function (z) { z.classList.toggle('over', !!over && z.contains(over)); });
            }, 30);
        }
        function end(e) {
            if (!drag.id) return;
            if (drag.timer) { clearInterval(drag.timer); drag.timer = null; }
            var id = drag.id; drag.id = null;
            if (!drag.ghost) return;
            drag.ghost.remove(); drag.ghost = null;
            document.documentElement.classList.remove('tr-dragging');
            b.root.querySelectorAll('.over').forEach(function (z) { z.classList.remove('over'); });
            var over = e && document.elementFromPoint(e.clientX, e.clientY), z = over && over.closest('.tr-zone'), tray = over && over.closest('.tr-tray');
            if (z && b.root.contains(z)) put(id, z.getAttribute('data-zone'));
            else if (tray && b.root.contains(tray)) put(id, '');
            else draw();
            setTimeout(function () { drag.moved = false; }, 0);
        }
        window.addEventListener('pointerup', end);
        window.addEventListener('pointercancel', function () { end(null); });
        // 키보드: 조각에서 Enter → 고름, 칸(.tr-zone)은 tabindex 로 Enter
        b.zones.querySelectorAll('.tr-zone').forEach(function (z) {
            z.tabIndex = 0; z.setAttribute('role', 'button'); z.setAttribute('aria-label', z.querySelector('h3').textContent + ' 칸에 놓기');
            z.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && picked && e.target === z) { e.preventDefault(); put(picked, z.getAttribute('data-zone')); } });
        });
        return { draw: draw };
    }

    // ---------- 🌱 부탁 글 ----------
    var seedRoot = document.querySelector('.tab-panel[data-tab="seed"]');
    function seedItems() {
        var m = {};
        CHIPS.forEach(function (c) { m[c.id] = { t: c.t, z: c.z }; });
        (st.seed.extra || []).forEach(function (c) { m[c.id] = { t: c.t, own: true }; });
        return m;
    }
    var seed = { root: seedRoot, tray: $('tr-tray'), zones: $('tr-zones'), items: seedItems(), place: st.seed.place, onChange: function () { st.seed.place = seed.place; save(); seedTips(); progress(); } };
    var seedBoard = makeBoard(seed);
    var taskSel = $('tr-task');
    taskSel.selectedIndex = Math.min(st.seed.task || 0, taskSel.options.length - 1);
    $('tr-task-own').value = st.seed.own || '';
    function taskText() { return taskSel.value ? taskSel.value : $('tr-task-own').value.trim(); }
    function syncTask() { $('tr-task-own').hidden = !!taskSel.value; }
    taskSel.addEventListener('change', function () { st.seed.task = taskSel.selectedIndex; save(); syncTask(); if (!taskSel.value) $('tr-task-own').focus(); });
    $('tr-task-own').addEventListener('input', function () { st.seed.own = this.value; save(); });
    syncTask();
    $('tr-add-chip').addEventListener('click', function () {
        var t = $('tr-own-chip').value.trim();
        if (!t) { $('tr-own-chip').focus(); return; }
        var id = 'u' + Date.now().toString(36);
        st.seed.extra = (st.seed.extra || []).concat([{ id: id, t: t.slice(0, 60) }]);
        seed.items[id] = { t: t.slice(0, 60), own: true };
        $('tr-own-chip').value = ''; save(); seedBoard.draw();
    });
    $('tr-own-chip').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); $('tr-add-chip').click(); } });
    function inZone(z) { return Object.keys(seed.place).filter(function (id) { return seed.place[id] === z && seed.items[id]; }).map(function (id) { return seed.items[id]; }); }
    // 점검: 세 원칙에 맞춰 한 줄씩 (막지 않음)
    function seedCheck() {
        var tips = [], r = inZone('rule'), g = inZone('goal'), c = inZone('check');
        if (!r.length) tips.push(['warn', '🔒 꼭 지킬 것이 비었어요. 학생 개인정보처럼 되돌릴 수 없는 것 하나는 넣어요.']);
        else if (r.length > 3) tips.push(['warn', '🔒 가 ' + r.length + '개예요. 규칙이 많으면 본질이 흐려져요 — 어기면 되돌릴 수 없는 것만 남겨 볼까요?']);
        if (!g.length) tips.push(['warn', '🎯 이룰 결과가 비었어요. 무엇이 되면 끝인지 알려 줘요.']);
        else if (!g.some(function (x) { return /\d/.test(x.t); })) tips.push(['warn', '🎯 에 숫자가 하나도 없어요. "80자", "45분" 처럼 숫자가 있으면 끝났는지 알기 쉬워요.']);
        if (!c.length) tips.push(['warn', '✅ 확인 방법이 비었어요. 결과만 주면 아이는 지름길을 써요.']);
        var vague = r.concat(g, c).filter(function (x) { return x.z === 'vague'; });
        if (vague.length) tips.push(['warn', '"' + vague[0].t + '" 는 흐린 말이에요. 무엇을 보면 \'잘\'인지 숫자로 바꿔 볼까요?']);
        if (!tips.length) tips.push(['ok', '👍 세 칸이 다 찼어요. 📝 부탁 글 보기 → 📋 복사해서 Claude 에 붙여 넣어 봐요.']);
        return tips;
    }
    function seedTips() {
        var n = Object.keys(seed.place).length;
        $('tr-seed-tips').innerHTML = n ? seedCheck().map(function (t) { return '<p class="tr-tip ' + t[0] + '">' + esc(t[1]) + '</p>'; }).join('') : '';
    }
    function seedText() {
        var list = function (z) { var a = inZone(z); return a.length ? a.map(function (x) { return '- ' + x.t; }).join('\n') : '- (비었어요)'; };
        return '[할 일]\n' + (taskText() || '(할 일을 써 주세요)') + '\n\n[꼭 지킬 것]\n' + list('rule') + '\n\n[이룰 결과 — 이게 되면 끝]\n' + list('goal') +
            '\n\n[확인 방법]\n' + list('check') + '\n\n모르는 것은 지어내지 말고 먼저 물어봐 주세요.';
    }
    $('tr-make').addEventListener('click', function () {
        st.made = true; save(); progress();
        popup('📝 Claude 에게 보낼 부탁 글', '<pre class="tr-pre">' + esc(seedText()) + '</pre>' + seedCheck().filter(function (t) { return t[0] === 'warn'; }).map(function (t) { return '<p class="tr-tip warn">' + esc(t[1]) + '</p>'; }).join(''), seedText());
    });
    $('tr-seed-reset').addEventListener('click', function () { Object.keys(seed.place).forEach(function (k) { delete seed.place[k]; }); seed.onChange(); seedBoard.draw(); });

    // ---------- 🌳 규칙 카드 ----------
    var treeRoot = document.querySelector('.tab-panel[data-tab="tree"]');
    var tree = { root: treeRoot, tray: $('tr-cards'), zones: $('tr-bins'), items: {}, place: st.tree.place,
        onChange: function () { st.tree.place = tree.place; st.compared = null; save(); treeMarks(); progress(); },
        onDraw: function () {
            var n = Object.keys(tree.place).filter(function (id) { return tree.place[id] === 'rule'; }).length, el = $('tr-rule-n');
            el.textContent = n + ' / 7'; el.classList.toggle('over', n > 7);
        } };
    CARDS.forEach(function (c) { tree.items[c.id] = { t: c.t }; });
    var treeBoard = makeBoard(tree);
    function treeMarks(show) {
        CARDS.forEach(function (c) {
            var p = tree.place[c.id], it = tree.items[c.id];
            if (show && p) { it.cls = p === c.a ? 'right' : 'other'; it.mark = p === c.a ? ' ✓' : ' ↪'; }
            else { it.cls = ''; it.mark = ''; }
        });
        if (!show) $('tr-tree-msg').innerHTML = '';
    }
    function compare() {
        var placed = CARDS.filter(function (c) { return tree.place[c.id]; });
        if (placed.length < CARDS.length) { $('tr-tree-msg').innerHTML = '<p class="tr-tip warn">카드 ' + (CARDS.length - placed.length) + '장이 남았어요. 모두 놓고 맞춰 봐요.</p>'; return; }
        var same = placed.filter(function (c) { return tree.place[c.id] === c.a; }).length;
        st.compared = same; save(); progress();
        treeMarks(true); treeBoard.draw();
        var nRule = placed.filter(function (c) { return tree.place[c.id] === 'rule'; }).length;
        $('tr-tree-msg').innerHTML = '<p class="tr-tip ok">새 안내문과 같은 자리 <b>' + same + ' / ' + CARDS.length + '</b> · ↪ 카드를 누르면 까닭이 보여요.</p>' +
            (nRule > 3 ? '<p class="tr-tip warn">🔒 에 ' + nRule + '장 — 새 안내문은 이 가운데 3장만 꼭 지킬 것이에요. 어기면 되돌릴 수 없나요?</p>' : '');
    }
    $('tr-compare').addEventListener('click', compare);
    // 맞춰 본 뒤 카드를 누르면 까닭 팝업
    treeRoot.addEventListener('click', function (e) {
        if (st.compared == null) return;
        var chip = e.target.closest('.tr-chip'), c = chip && CARDS.filter(function (x) { return x.id === chip.getAttribute('data-id'); })[0];
        if (!c || !tree.place[c.id]) return;
        popup(tree.place[c.id] === c.a ? '✓ 같은 자리' : '↪ 새 안내문에서는 ' + ZONE_NAME[c.a], '<p class="tr-quote">' + esc(c.t) + '</p><p>' + esc(c.why) + '</p>');
    }, true);
    $('tr-slim').addEventListener('click', function () { popup('📄 새 안내문 — 꼭 지킬 것 6개', SLIM); });
    $('tr-tree-reset').addEventListener('click', function () { Object.keys(tree.place).forEach(function (k) { delete tree.place[k]; }); tree.onChange(); treeBoard.draw(); });

    // ---------- 팝업 ----------
    var pop = $('tr-pop'), popCopy = '';
    function popup(h, body, copy) {
        $('tr-pop-h').textContent = h; $('tr-pop-body').innerHTML = body;
        popCopy = copy || ''; $('tr-pop-copy').hidden = !copy; $('tr-pop-copy').textContent = '📋 복사';
        if (pop.showModal) { if (!pop.open) pop.showModal(); } else pop.setAttribute('open', '');
    }
    $('tr-pop-close').addEventListener('click', function () { pop.close ? pop.close() : pop.removeAttribute('open'); });
    pop.addEventListener('click', function (e) { if (e.target === pop) pop.close(); });   // 바깥 누르면 닫힘
    $('tr-pop-copy').addEventListener('click', function () {
        var b = this;
        (navigator.clipboard ? navigator.clipboard.writeText(popCopy) : Promise.reject()).then(function () { b.textContent = '✅ 복사했어요'; }, function () {
            var r = document.createRange(), pre = pop.querySelector('pre'); if (pre) { r.selectNodeContents(pre); getSelection().removeAllRanges(); getSelection().addRange(r); }
            b.textContent = '선택해 두었어요 — Ctrl+C';
        });
    });

    // ---------- 📄 실험 하네스 설계서 (다섯 칸, 이 브라우저에만) ----------
    var SHEET = [['q', '실험 주제 · 핵심 탐구 질문'], ['mis', '학생이 자주 하는 오개념 · 실수'], ['lock', '🔒 단계 잠금 · 변인 통제를 강제할 곳'], ['ai', '🤖 학생 AI 에게 금지할 것 · 꼭 되묻게 할 것'], ['rec', '📥 평가(세특) 근거로 남길 학생 기록']];
    var sheetBoxes = document.querySelectorAll('.tr-sheet');
    function sheetFilled() { return SHEET.filter(function (r) { return String(st.sheet[r[0]] || '').trim(); }).length; }
    function sheetText() {
        return '[실험 하네스 설계서]\n' + SHEET.map(function (r) { return '■ ' + r[1] + '\n' + (String(st.sheet[r[0]] || '').trim() || '(비어 있음)'); }).join('\n\n');
    }
    function sheetMsg() {
        var n = sheetFilled();
        $('tr-sheet-msg').innerHTML = '<p class="tr-tip ' + (n === SHEET.length ? 'ok">✓ 다섯 칸이 다 찼어요. 📋 로 복사해 Claude 에게 부탁 글과 함께 줘도 돼요.' : 'warn">' + n + ' / ' + SHEET.length + ' 칸을 채웠어요.') + '</p>';
    }
    sheetBoxes.forEach(function (el) {
        el.value = st.sheet[el.getAttribute('data-k')] || '';
        el.addEventListener('input', function () { st.sheet[el.getAttribute('data-k')] = el.value; save(); sheetMsg(); drawMine(); });
    });
    $('tr-sheet-show').addEventListener('click', function () {
        if (!sheetFilled()) { sheetMsg(); return; }
        popup('📄 실험 하네스 설계서', '<pre class="tr-pre">' + esc(sheetText()) + '</pre>', sheetText());
    });
    $('tr-sheet-reset').addEventListener('click', function () {
        st.sheet = {}; save(); sheetBoxes.forEach(function (el) { el.value = ''; }); sheetMsg(); progress();
    });

    // ---------- 다 했어요 · 마무리 · 진행 신호 ----------
    function points() {
        return Object.keys(st.checks).filter(function (k) { return st.checks[k]; }).length + (st.made ? 1 : 0) + (st.compared != null ? 1 : 0) + (sheetFilled() ? 1 : 0);
    }
    document.querySelectorAll('.tr-done').forEach(function (b) {
        b.addEventListener('click', function () {
            st.done = true; save(); progress();
            var t = share && share.classCode() ? '선생님 화면에 표시했어요' : '잘했어요 👏';
            document.querySelectorAll('.tr-done-msg').forEach(function (m) { m.textContent = t; });
        });
    });
    function drawMine() {
        var r = inZone('rule').length + inZone('goal').length + inZone('check').length;
        $('tr-mine').innerHTML = '<ul class="tr-mine">' +
            '<li>👀 체험·찾아보기 체크 <b>' + Object.keys(st.checks).filter(function (k) { return st.checks[k]; }).length + '</b>개</li>' +
            '<li>🌱 부탁 글 조각 <b>' + r + '</b>개' + (st.made ? ' · 부탁 글 만듦 <button type="button" class="tr-link" id="tr-show-seed">다시 보기</button>' : '') + '</li>' +
            '<li>🌳 규칙 카드 ' + (st.compared != null ? '새 안내문과 같은 자리 <b>' + st.compared + ' / ' + CARDS.length + '</b>' : '아직 맞춰 보지 않음') + '</li>' +
            '<li>📄 하네스 설계서 <b>' + sheetFilled() + ' / ' + SHEET.length + '</b>칸' + (sheetFilled() ? ' <button type="button" class="tr-link" id="tr-show-sheet">다시 보기</button>' : '') + '</li></ul>';
        var b = $('tr-show-seed'); if (b) b.onclick = function () { $('tr-make').click(); };
        var c = $('tr-show-sheet'); if (c) c.onclick = function () { $('tr-sheet-show').click(); };
    }
    function progress() { drawMine(); document.querySelectorAll('.tr-done').forEach(function (b) { b.textContent = st.done ? '✅ 다 했어요 (표시함)' : '✅ 다 했어요'; }); if (share) share.stepChanged(); }

    // ---------- 단계 · 작은 탭 · 수업 ----------
    var steps = window.LabUI && LabUI.initSteps({ key: 'training', onShow: function () { if (share) share.stepChanged(); drawMine(); } });
    var p3tabs = window.LabUI ? LabUI.initTabs('#tr-p3tabs', { key: 'training-p3' }) : null;
    // 칠판 장을 따라 4교시 작은 탭도 바뀜 (2026-12-21 4교시 연수 가상 수업: 칠판은 B-1 · B-2 인데 노트북은 A 탭에 머묾).
    //   js/lesson-content/training.js 의 key 'tr-tab-<탭>' 장. 'pick' = 갈래 활동 → 🌱/🌳 중 고른 것은 그대로, 아니면 🌱
    function followTab(key) {
        var m = /^tr-tab-([a-z]+)$/.exec(key || ''); if (!m || !p3tabs) return;
        var cur = p3tabs.current(), want = m[1] === 'pick' ? (cur === 'seed' || cur === 'tree' ? cur : 'seed') : m[1];
        if (want !== cur) p3tabs.show(want, true);
    }
    var share = null;
    if (window.ClassShare) {
        share = ClassShare.init({
            exp: 'training',
            barMount: '#class-bar-mount',
            getStep: function () { return steps && steps.current ? steps.current() : ''; },
            getPoints: points,
            getSubmitted: function () { return !!st.done; },
            onLesson: function (l) { if (l && l.on) followTab(l.key); },
            // 📋 진행 상황에 4교시 결과 한 줄 (2026-12-09 가상 수업: 만들어 보기 활동 결과가 교사 화면에 안 보임)
            getNote: function () {
                var w = st.made ? seedCheck().filter(function (t) { return t[0] === 'warn'; }).length : 0;
                return (st.made ? '🌱 부탁 글' + (w ? ' ⚠' + w : ' ✓') : '🌱 –') + ' · 🌳 ' + (st.compared != null ? st.compared + '/' + CARDS.length : '–') + ' · 📄 ' + sheetFilled() + '/' + SHEET.length;
            }
        });
    }
    drawChecks(); seedBoard.draw(); seedTips(); sheetMsg();
    if (st.compared != null) { treeMarks(true); }
    treeBoard.draw(); progress();
})();
