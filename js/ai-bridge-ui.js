/* 💻 내 컴퓨터 구독 AI 연결 안내 부품 (2026-12-17, 웹앱제작기 AI 연결 다리 판 2 재사용)
   - 교사 PC 에서 켠 "AI 연결" 프로그램(127.0.0.1:47815, WebappIDE-ai-connect.exe)과 허락 창(/pair)으로 짝을 맺고
     Claude Code · Codex(ChatGPT) · Gemini CLI 중 쓸 AI 를 고른다.
   - 쓰는 곳: projects/class-teacher.html(③ 🤖 보고서 AI · 채점 · AI 디펜스), projects/lesson-editor.html, js/edit-chat.js
   - 사용법:
       var ctl = AiBridgeUI.mount(el, {
           getToken: () => '...', setToken: (t) => ...,
           getModel: () => 'claude', setModel: (m) => ...,
           onChange: () => ...
       });
       ctl.refresh(); ctl.destroy(); */
(function (root) {
    'use strict';
    if (root.AiBridgeUI) return;

    var PAIR_MSG = 'webapp-ide-bridge-pair';
    var LABELS = { claude: 'Claude Code', codex: 'Codex (ChatGPT)', gemini: 'Gemini CLI' };
    var COMPANY = { claude: 'Anthropic · Claude 구독', codex: 'OpenAI · ChatGPT 구독', gemini: 'Google 계정' };
    var ON_PHONE = typeof navigator !== 'undefined' && (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }
    function randomState() {
        var a = new Uint8Array(18);
        if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(a);
        else for (var i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256);
        var bin = '';
        for (var j = 0; j < a.length; j++) bin += String.fromCharCode(a[j]);
        return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }

    function ensureCss() {
        if (typeof document === 'undefined' || document.getElementById('ai-bridge-ui-css')) return;
        var st = document.createElement('style');
        st.id = 'ai-bridge-ui-css';
        st.textContent =
            '.ab-box{border:1px solid var(--c-line,#d8e0ea);border-radius:12px;padding:12px;background:var(--c-card,#fff);margin:8px 0;max-width:100%;box-sizing:border-box}' +
            '.ab-step{display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-bottom:1px solid var(--c-line,#e6ecf3)}' +
            '.ab-step:last-of-type{border-bottom:0;padding-bottom:2px}' +
            '.ab-num{flex:0 0 26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:.85rem;font-weight:700;background:var(--c-line,#e3e8ef);color:var(--c-text,#1f2933)}' +
            '.ab-step.done .ab-num{background:var(--c-good,#2e7d32);color:#fff}' +
            '.ab-step.now .ab-num{background:var(--c-primary,#1565c0);color:#fff}' +
            '.ab-step.wait{opacity:.65}' +
            '.ab-body{flex:1;min-width:0}' +
            '.ab-body>b{display:block;font-size:.95rem;margin-bottom:4px}' +
            '.ab-note{margin:4px 0;font-size:.85rem;color:var(--c-muted,#52606d);line-height:1.45;word-break:keep-all}' +
            '.ab-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:8px}' +
            '.ab-btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 14px;border-radius:8px;border:1px solid var(--c-line,#cbd2d9);background:var(--c-card,#fff);color:var(--c-text,#1f2933);font:inherit;font-size:.9rem;font-weight:600;text-decoration:none;cursor:pointer}' +
            '.ab-btn.primary{background:var(--c-primary,#1565c0);border-color:var(--c-primary,#1565c0);color:#fff}' +
            '.ab-btn.good{background:var(--c-good,#2e7d32);border-color:var(--c-good,#2e7d32);color:#fff}' +
            '.ab-btn:disabled{opacity:.55;cursor:wait}' +
            '.ab-link{background:none;border:0;min-height:44px;padding:0 6px;display:inline-flex;align-items:center;color:var(--c-primary,#1565c0);text-decoration:underline;font:inherit;font-size:.85rem;cursor:pointer}' +
            '.ab-clis{display:flex;flex-direction:column;gap:8px;margin-top:8px}' +
            '.ab-cli{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:8px 10px;border:1px solid var(--c-line,#d8e0ea);border-radius:10px;cursor:pointer;background:var(--c-bg,#f8fafc)}' +
            '.ab-cli.picked{border-color:var(--c-primary,#1565c0);box-shadow:0 0 0 2px rgba(21,101,192,.14);background:var(--c-card,#fff)}' +
            '.ab-cli.off{opacity:.72}' +
            '.ab-dot{width:14px;height:14px;border-radius:50%;border:2px solid var(--c-muted,#7b8794);flex:0 0 14px;box-sizing:border-box}' +
            '.ab-cli.picked .ab-dot{border-color:var(--c-primary,#1565c0);background:var(--c-primary,#1565c0);box-shadow:inset 0 0 0 2px #fff}' +
            '.ab-cli-name{flex:1;min-width:140px;font-size:.9rem}' +
            '.ab-cli-name small{display:block;color:var(--c-muted,#52606d);font-weight:400}' +
            '.ab-msg{margin:8px 0 0;padding:8px 10px;border-radius:8px;font-size:.86rem;background:var(--c-bg,#f4f6f8);color:var(--c-text,#1f2933);word-break:keep-all}' +
            '.ab-msg.ok{background:#e8f5e9;color:#1b5e20}' +
            '.ab-msg.err{background:#ffebee;color:#b71c1c}' +
            '.ab-cli-msg{flex:1 0 100%;font-size:.82rem;margin-top:2px}' +
            '.ab-cli-msg.ok{color:#1b5e20}.ab-cli-msg.err{color:#b71c1c}' +
            '.ab-more{margin-top:6px;font-size:.84rem;color:var(--c-muted,#52606d)}' +
            '.ab-more summary{cursor:pointer;padding:4px 0}' +
            '.ab-mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.82rem;background:var(--c-bg,#eef2f6);padding:1px 5px;border-radius:4px;word-break:break-all}';
        document.head.appendChild(st);
    }

    function mount(box, opts) {
        if (!box || !root.ReportAI) return { refresh: function () {}, destroy: function () {} };
        ensureCss();
        var RA = root.ReportAI;
        opts = opts || {};
        var getToken = opts.getToken || function () { return ''; };
        var setToken = opts.setToken || function () {};
        var getModel = opts.getModel || function () { return 'claude'; };
        var setModel = opts.setModel || function () {};
        var onChange = opts.onChange || function () {};
        var bridgeUrl = opts.bridgeUrl;

        var phoneHold = ON_PHONE;
        var st = null;
        var busy = '';
        var pairing = null;
        var note = null;
        var tests = {};
        var poll = null;
        var pollUntil = 0;
        var alive = true;

        function curCli() { return RA.parseBridgeModel(getModel()).cli; }
        function pickBest() {
            if (!st || !st.clis || !st.clis.length) return;
            var cur = curCli();
            var ready = st.clis.filter(function (c) { return c.installed && c.loggedIn !== false; });
            if (ready.some(function (c) { return c.id === cur; })) return;
            var best = ready[0] || st.clis.filter(function (c) { return c.installed; })[0];
            if (best) { setModel(best.id); onChange(); }
        }

        function stepHtml(n, title, body, cls) {
            return '<div class="ab-step ' + (cls || '') + '"><div class="ab-num">' + (cls === 'done' ? '✓' : n) + '</div><div class="ab-body"><b>' + title + '</b>' + body + '</div></div>';
        }
        function msgHtml(m) {
            return m ? '<p class="ab-msg ' + (m.err ? 'err' : m.ok ? 'ok' : '') + '">' + esc(m.t) + '</p>' : '';
        }

        function draw() {
            if (!alive || !box.isConnected) { destroy(); return; }
            if (phoneHold) {
                box.innerHTML = '<div class="ab-box"><p class="ab-note">📱 <b>💻 내 컴퓨터 구독 AI</b>는 교사 컴퓨터(윈도우·맥)에서 쓰는 기능이에요. 휴대폰·태블릿에서는 위 <b>AI 회사</b>에서 Gemini·Claude·GPT 를 고르고 API 키를 넣어 주세요.</p>' +
                    '<div class="ab-row"><button type="button" class="ab-btn" data-ab="phone-anyway">그래도 이 기기에서 찾기</button></div></div>';
                return;
            }
            if (!st) {
                box.innerHTML = '<div class="ab-box"><p class="ab-note">⏳ 이 컴퓨터의 AI 연결을 찾는 중…</p></div>';
                return;
            }
            var on = !!(st.running && st.versionOk);
            var paired = !!(on && st.paired);
            var saved = RA.validBridgeToken(getToken());
            var pageUrl = st.url + '/';
            var one, two, three;

            if (on) {
                one = stepHtml(1, 'AI 연결이 켜져 있어요', '', 'done');
            } else {
                var old = !!(st.running && !st.versionOk);
                one = stepHtml(1, old ? 'AI 연결을 새 판으로 바꿔 주세요' : saved ? 'AI 연결이 꺼져 있어요' : '이 컴퓨터에서 AI 연결을 켜 주세요',
                    '<p class="ab-note">' + (old
                        ? '컴퓨터에 깔린 AI 연결이 예전 판이라 연결할 수 없어요. 새로 받아 설치해 주세요.'
                        : saved
                            ? '바탕화면이나 시작 메뉴의 <b>AI 연결 켜기</b>를 누른 뒤 [다시 찾기]를 눌러 주세요. 연결해 둔 열쇠는 기억하고 있어요.'
                            : '<b>AI 연결</b>은 이 컴퓨터에 로그인된 구독 AI(Claude · ChatGPT · Gemini)를 API 키 없이 이어 주는 작은 프로그램이에요. 웹앱제작기와 같은 프로그램을 그대로 씁니다 (관리자 권한 필요 없음).') + '</p>' +
                    '<div class="ab-row">' +
                    (saved && !old ? '' : '<a class="ab-btn primary" href="' + esc(RA.BRIDGE_DOWNLOAD) + '" target="_blank" rel="noopener" data-ab="download">⬇ 윈도우용 받기</a>') +
                    '<button type="button" class="ab-btn ' + (saved && !old ? 'primary' : '') + '" data-ab="find"' + (busy ? ' disabled' : '') + '>' + (busy === 'find' ? '찾는 중…' : '↻ 켰어요, 다시 찾기') + '</button></div>' +
                    '<details class="ab-more"><summary>맥 · 리눅스 (Node 18 이상)</summary><p class="ab-note">웹앱제작기 웹판에서 내려받은 <span class="ab-mono">webapp-ide-ai-connect.mjs</span> 를 <span class="ab-mono">node webapp-ide-ai-connect.mjs --open</span> 으로 켜세요.</p></details>' +
                    '<p class="ab-note">크롬·엣지가 "이 기기의 다른 앱·서비스에 접근"을 물으면 <b>[허용]</b>을 눌러 주세요.</p>', 'now');
            }

            if (paired) {
                two = stepHtml(2, '이 사이트와 연결했어요', '<p class="ab-note">연결 열쇠가 이 브라우저에 저장됐어요. <button type="button" class="ab-link" data-ab="unpair"' + (busy ? ' disabled' : '') + '>연결 끊기</button></p>', 'done');
            } else if (!on) {
                two = stepHtml(2, '이 사이트와 연결하기', '<p class="ab-note">AI 연결을 켜면 [🔗 연결하기]가 나와요.</p>', 'wait');
            } else {
                two = stepHtml(2, '이 사이트와 연결하기',
                    '<p class="ab-note">[🔗 연결하기]를 누르면 AI 연결의 <b>허락 창</b>이 떠요. 창에 보이는 주소가 <span class="ab-mono">' + esc(location.origin) + '</span> 인지 보고 <b>[허락]</b>을 눌러 주세요.</p>' +
                    '<div class="ab-row"><button type="button" class="ab-btn primary" data-ab="pair"' + (busy ? ' disabled' : '') + '>' + (pairing ? '🔗 허락 창 다시 열기' : '🔗 연결하기') + '</button>' +
                    (pairing ? '<span class="ab-note">⏳ 허락 창에서 [허락]을 기다리는 중…</span>' : '') + '</div>', 'now');
            }

            if (!paired) {
                three = stepHtml(3, '쓸 AI 고르기', '<p class="ab-note">연결하면 이 컴퓨터에 있는 구독 AI 가 여기에 보여요.</p>', 'wait');
            } else {
                var pick = curCli();
                var list = st.clis || [];
                var rows = list.map(function (c) {
                    var ready = !!(c.installed && c.loggedIn !== false);
                    var stateTxt = !c.installed ? '설치 전' : c.loggedIn === false ? '로그인 전' : c.loggedIn ? '로그인 ✓' : '설치 ✓';
                    var t = tests[c.id];
                    return '<div class="ab-cli' + (pick === c.id ? ' picked' : '') + (ready ? '' : ' off') + '" data-ab-pick="' + esc(c.id) + '" role="radio" aria-checked="' + (pick === c.id) + '" tabindex="0">' +
                        '<span class="ab-dot" aria-hidden="true"></span>' +
                        '<span class="ab-cli-name"><b>' + esc(LABELS[c.id] || c.label) + '</b><small>' + esc(COMPANY[c.id] || c.company || '') + ' · ' + stateTxt + '</small></span>' +
                        (ready ? '<button type="button" class="ab-btn" data-ab="test" data-cli="' + esc(c.id) + '"' + (busy ? ' disabled' : '') + '>' + (busy === 'test:' + c.id ? '시험 중…' : '시험') + '</button>'
                            : '<a class="ab-btn" href="' + esc(pageUrl) + '" target="_blank" rel="noopener">설치·로그인</a>') +
                        (t ? '<span class="ab-cli-msg ' + (t.err ? 'err' : t.ok ? 'ok' : '') + '">' + esc(t.t) + '</span>' : '') + '</div>';
                }).join('');
                var none = !list.some(function (c) { return c.installed && c.loggedIn !== false; });
                three = stepHtml(3, '쓸 AI 고르기',
                    (none ? '<p class="ab-note">아직 쓸 수 있는 AI 가 없어요. <a href="' + esc(pageUrl) + '" target="_blank" rel="noopener">AI 연결 창</a>에서 설치·로그인한 뒤 [↻ 다시 확인]을 눌러 주세요.</p>'
                        : '<p class="ab-note">쓸 AI 를 고르고 [시험]으로 확인해 보세요.</p>') +
                    '<div class="ab-clis" role="radiogroup" aria-label="쓸 AI">' + rows + '</div>' +
                    '<div class="ab-row"><button type="button" class="ab-btn" data-ab="find"' + (busy ? ' disabled' : '') + '>↻ 다시 확인</button>' +
                    '<a class="ab-link" href="' + esc(pageUrl) + '" target="_blank" rel="noopener">AI 연결 창 열기 ↗</a></div>', 'now');
            }
            box.innerHTML = '<div class="ab-box">' + one + two + three + msgHtml(note) + '</div>';
        }

        function load(o) {
            o = o || {};
            return RA.bridgeStatus({ bridgeUrl: bridgeUrl, token: getToken(), withLogin: !!o.login }).then(function (r) {
                st = r;
                if (st.paired) pickBest();
                if (!o.quiet) note = null;
                draw();
                onChange();
                return st;
            });
        }

        function startPoll() {
            pollUntil = Date.now() + 180000;
            clearTimeout(poll);
            function tick() {
                if (!alive || !box.isConnected) { destroy(); return; }
                load({ login: false, quiet: true }).then(function () {
                    if (st && st.running && st.versionOk) {
                        if (st.paired) load({ login: true, quiet: true });
                        return;
                    }
                    if (Date.now() < pollUntil) poll = setTimeout(tick, 4000);
                });
            }
            poll = setTimeout(tick, 4000);
        }

        function openPair() {
            var state = randomState();
            var url = RA.bridgePairUrl(location.origin, state, st && st.url || bridgeUrl);
            var win = window.open(url, 'webapp-ide-ai-pair', 'popup,width=540,height=780');
            var origin = '';
            try { origin = new URL(url).origin; } catch (e) { origin = ''; }
            pairing = { state: state, win: win, origin: origin, url: url };
            if (!win) note = { t: '팝업이 막혔어요. 주소창 오른쪽의 팝업 막힘을 풀거나 아래 [허락 창 열기]를 눌러 주세요.', err: true };
            draw();
            if (!win) {
                var row = box.querySelector('.ab-box');
                if (row) {
                    var a = document.createElement('a');
                    a.href = url; a.target = 'webapp-ide-ai-pair'; a.rel = 'opener'; a.className = 'ab-btn'; a.style.marginTop = '8px'; a.textContent = '허락 창 열기';
                    row.appendChild(a);
                }
            }
        }

        function onMessage(e) {
            var d = e && e.data;
            if (!pairing || !d || d.type !== PAIR_MSG || e.origin !== pairing.origin || d.state !== pairing.state) return;
            pairing = null;
            if (d.denied || !d.token || !RA.validBridgeToken(d.token)) {
                note = { t: '허락 창에서 연결을 취소했어요. 다시 하려면 [🔗 연결하기]를 눌러 주세요.' };
                draw();
                return;
            }
            busy = 'pair';
            draw();
            var tok = String(d.token).trim();
            RA.bridgeStatus({ bridgeUrl: st && st.url || bridgeUrl, token: tok, withLogin: true }).then(function (r) {
                st = r;
                if (r.paired) {
                    setToken(tok);
                    pickBest();
                    note = { t: '✓ 내 컴퓨터 AI 와 연결했어요. 아래에서 쓸 AI 를 고르고 [시험]해 보세요.', ok: true };
                } else {
                    note = { t: r.error || '연결 확인에 실패했어요. 다시 해 주세요.', err: true };
                }
                busy = '';
                draw();
                onChange();
            });
        }
        window.addEventListener('message', onMessage);

        function onClick(ev) {
            var b = ev.target && ev.target.closest ? ev.target.closest('[data-ab]') : null;
            if (b) {
                var what = b.dataset.ab;
                if (what === 'phone-anyway') { phoneHold = false; draw(); load({ login: true }); return; }
                if (what === 'download') {
                    note = { t: '받은 파일을 열어 설치하고, 바탕화면의 "AI 연결 켜기"를 누르면 여기가 저절로 바뀌어요.' };
                    startPoll();
                    setTimeout(draw, 0);
                    return;
                }
                if (what === 'find') {
                    busy = 'find'; draw();
                    load({ login: true }).then(function () { busy = ''; draw(); if (st && !st.running) startPoll(); });
                    return;
                }
                if (what === 'pair') { openPair(); return; }
                if (what === 'unpair') {
                    busy = 'unpair'; draw();
                    RA.bridgeUnpair({ bridgeUrl: st && st.url || bridgeUrl, token: getToken() }).then(function () {
                        setToken('');
                        return load({ login: false, quiet: true });
                    }).then(function () {
                        note = { t: '연결을 끊었어요. 다시 쓰려면 [🔗 연결하기]를 눌러 주세요.' };
                        busy = ''; draw(); onChange();
                    });
                    return;
                }
                if (what === 'test') {
                    var id = b.dataset.cli;
                    setModel(id); onChange();
                    busy = 'test:' + id;
                    tests[id] = { t: '물어보는 중… (10~60초)' };
                    draw();
                    var t0 = Date.now();
                    RA.callAI({ provider: 'bridge', model: id, key: getToken(), bridgeUrl: st && st.url || bridgeUrl,
                        system: '한 단어로만 답한다.', user: '준비됐으면 "준비"라고만 답해.', timeoutMs: 60000 }).then(function (c) {
                        var sec = ((Date.now() - t0) / 1000).toFixed(1);
                        tests[id] = c.ok ? { t: '✓ 답했어요 (' + sec + '초): ' + c.text.slice(0, 30), ok: true } : { t: c.error, err: true };
                        busy = '';
                        if (!c.ok && (c.code === 'bridge-off' || c.code === 'unpaired' || c.code === 'bridge-old')) {
                            load({ quiet: true });
                        } else draw();
                    });
                    return;
                }
            }
            var row = ev.target && ev.target.closest ? ev.target.closest('[data-ab-pick]') : null;
            if (row && !(ev.target && ev.target.closest && ev.target.closest('a,button'))) {
                setModel(row.dataset.abPick);
                onChange();
                draw();
            }
        }
        function onKey(ev) {
            var row = ev.target && ev.target.closest ? ev.target.closest('[data-ab-pick]') : null;
            if (row && (ev.key === 'Enter' || ev.key === ' ')) {
                ev.preventDefault();
                setModel(row.dataset.abPick);
                onChange();
                draw();
            }
        }
        box.addEventListener('click', onClick);
        box.addEventListener('keydown', onKey);

        function destroy() {
            if (!alive) return;
            alive = false;
            clearTimeout(poll);
            window.removeEventListener('message', onMessage);
            box.removeEventListener('click', onClick);
            box.removeEventListener('keydown', onKey);
        }

        draw();
        if (!phoneHold) load({ login: true }).then(function () { if (st && !st.running) startPoll(); });
        return { refresh: function () { return load({ login: true }); }, destroy: destroy };
    }

    root.AiBridgeUI = { mount: mount };
})(typeof self !== 'undefined' ? self : this);
