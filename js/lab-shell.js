/* 메뉴·블록 조립형 새 실험 틀 실행 엔진 (설계: docs/lab-maker-design.md Step 2)
   전역 이름: LabShell
   - LabShell.mount(root, spec, opts) → { spec, classLab, steps, destroy }
   - LabShell.exportHtml(spec, opts)  → 단일 HTML (공통 부품은 본체 주소 참조로 10~40KB 경량)
   - 고정 연결선 app.classLab (6개 명령):
       saveRun(run) · getRuns() · onRunsChange(fn) · getStage() · setSummary(obj) · setReportContext(fn)
   - 자유 칸(custom 블록)은 sandbox="allow-scripts" 틀 안에서만 돌고, postMessage 로 위 6개 명령만 호출 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory(require('./lab-blocks-math.js'));
    else root.LabShell = factory(root.LabBlocksMath);
})(typeof self !== 'undefined' ? self : this, function (M) {
    'use strict';

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    // ---------- 단일 HTML 내보내기 (각 교사 무료 https 주소 · 주인 공식 배포용) ----------
    function exportHtml(spec, opts) {
        opts = opts || {};
        var base = String(opts.assetBase || 'https://aks-sci-lab.web.app/').replace(/\/+$/, '') + '/';
        var safeJson = JSON.stringify(spec || {}).replace(/<\/script/gi, '<\\/script');
        var title = esc((spec && spec.title) || '과학 실험');
        return '<!DOCTYPE html>\n<html lang="ko">\n<head>\n<meta charset="UTF-8">\n' +
            '<meta name="viewport" content="width=device-width, initial-scale=1.0">\n' +
            '<link rel="stylesheet" href="' + esc(base + 'css/lab-base.css') + '">\n' +
            '<script src="' + esc(base + 'js/lab-ui.js') + '"></script>\n' +
            '<script src="' + esc(base + 'js/lab-chart.js') + '"></script>\n' +
            '<link rel="stylesheet" href="' + esc(base + 'css/kit.css') + '">\n' +
            '<link rel="stylesheet" href="' + esc(base + 'css/class-share.css') + '">\n' +
            '<link rel="stylesheet" href="' + esc(base + 'css/report-ai.css') + '">\n' +
            '<link rel="stylesheet" href="' + esc(base + 'css/lab-shell.css') + '">\n' +
            '<title>' + title + '</title>\n</head>\n<body>\n' +
            '<div class="wrap" id="lab-shell-root"></div>\n' +
            '<script src="' + esc(base + 'js/kit/popup.js') + '"></script>\n' +
            '<script src="' + esc(base + 'js/kit/runs.js') + '"></script>\n' +
            '<script src="' + esc(base + 'js/pendulum-config.js') + '"></script>\n' +
            '<script src="' + esc(base + 'js/pendulum-cloud.js') + '"></script>\n' +
            '<script src="' + esc(base + 'js/lab-store.js') + '"></script>\n' +
            '<script src="' + esc(base + 'js/class-cloud.js') + '"></script>\n' +
            '<script src="' + esc(base + 'js/class-share.js') + '"></script>\n' +
            '<script src="' + esc(base + 'js/report-ai.js') + '"></script>\n' +
            '<script src="' + esc(base + 'js/pico-ble.js') + '"></script>\n' +
            '<script src="' + esc(base + 'js/environment-protocol.js') + '"></script>\n' +
            '<script src="' + esc(base + 'js/sensor-definitions.js') + '"></script>\n' +
            '<script src="' + esc(base + 'js/accelerometer-protocol.js') + '"></script>\n' +
            '<script src="' + esc(base + 'js/custom-lab-math.js') + '"></script>\n' +
            '<script src="' + esc(base + 'js/custom-lab-sensor.js') + '"></script>\n' +
            '<script src="' + esc(base + 'js/vernier-godirect.js') + '"></script>\n' +
            '<script src="' + esc(base + 'js/sciencecube.js') + '"></script>\n' +
            '<script src="' + esc(base + 'js/lab-blocks-math.js') + '"></script>\n' +
            '<script src="' + esc(base + 'js/lab-shell.js') + '"></script>\n' +
            '<script id="lab-spec" type="application/json">' + safeJson + '</script>\n' +
            '<script>(function(){var s=JSON.parse(document.getElementById("lab-spec").textContent);LabShell.mount(document.getElementById("lab-shell-root"),s);})();</script>\n' +
            '</body>\n</html>\n';
    }

    // ---------- 자유 칸(sandbox iframe)용 srcdoc ----------
    function customFrameDoc(block) {
        var id = String(block.k || 'custom');
        var css = String(block.css || '');
        var html = String(block.html || '');
        var js = String(block.code || '').replace(/<\/script/gi, '<\\/script');
        return '<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
            '<style>body{margin:0;padding:10px;font-family:system-ui,-apple-system,"Noto Sans KR",sans-serif;color:#1f2933;line-height:1.5}button{min-height:44px;padding:6px 12px;border-radius:8px;border:1px solid #cbd2d9;background:#fff;cursor:pointer;font:inherit}' + css + '</style></head><body>' +
            '<div id="custom-root">' + html + '</div><script>' +
            '(function(){var ID=' + JSON.stringify(id) + ',runs=[],stage="",subs=[];' +
            'function post(t,p){try{parent.postMessage({__labCustom:true,id:ID,type:t,payload:p},"*");}catch(e){}}' +
            'function fit(){post("resize",Math.max(120,document.documentElement.scrollHeight));}' +
            'window.addEventListener("message",function(ev){var d=ev.data;if(!d||!d.__labHost||d.id!==ID)return;' +
            'if(d.type==="sync"){runs=d.runs||[];stage=d.stage||"";subs.forEach(function(fn){try{fn(runs.slice());}catch(e){}});fit();}});' +
            'var classLab={saveRun:function(r){post("saveRun",r);},getRuns:function(){return runs.slice();},' +
            'onRunsChange:function(fn){if(typeof fn==="function"){subs.push(fn);fn(runs.slice());}},' +
            'getStage:function(){return stage;},setSummary:function(o){post("setSummary",o);},' +
            'setReportContext:function(fn){var txt=typeof fn==="function"?String(fn()||""):String(fn||"");post("setReportContext",txt);}};' +
            'window.app={classLab:classLab};' +
            'try{(function(root,app){' + js + '})(document.getElementById("custom-root"),window.app);}catch(e){var p=document.createElement("p");p.style.color="#b71c1c";p.textContent="자유 칸 오류: "+e.message;document.body.appendChild(p);}' +
            'post("ready",{});setTimeout(fit,50);})();' +
            '</script></body></html>';
    }

    // ---------- 실행 엔진 본체 ----------
    function mount(rootEl, rawSpec, opts) {
        if (!rootEl || typeof document === 'undefined') return null;
        opts = opts || {};
        var spec = JSON.parse(JSON.stringify(rawSpec || M.defaultSpec()));
        var menus = (spec.menus || []).filter(function (m) { return m && m.enabled !== false; });
        if (!menus.length) menus = M.defaultSpec().menus;
        var preview = !!opts.preview;
        var storageKey = 'lab-shell-runs:' + (spec.id || 'exp');

        var runs = [];
        if (!preview) {
            try {
                var saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
                if (Array.isArray(saved)) runs = saved.map(function (r, i) { return M.normalizeRun(r, 'r-' + i); });
            } catch (e) { runs = []; }
        }
        var incomingRuns = [];
        var listeners = [];
        var summaryObj = {};
        var extraReportCtx = [];
        var cleanups = [];
        var share = null;
        var curStage = menus[0].key;
        var customFrames = [];

        function allRuns() { return runs.concat(incomingRuns); }
        function persistRuns() {
            if (preview) return;
            try { localStorage.setItem(storageKey, JSON.stringify(runs)); } catch (e) { /* 저장 불가 */ }
        }
        function notifyRuns() {
            var list = allRuns();
            listeners.forEach(function (fn) { try { fn(list); } catch (e) { /* 무시 */ } });
            customFrames.forEach(function (cf) {
                try { cf.frame.contentWindow.postMessage({ __labHost: true, id: cf.id, type: 'sync', runs: list, stage: curStage }, '*'); } catch (e) { /* 무시 */ }
            });
        }
        // 내 회차가 바뀜(저장·지우기·되돌리기): 기기에 저장 + 화면 갱신 + 수업이면 선생님·조원에게 저절로 보냄
        function ownRunsChanged() {
            persistRuns();
            notifyRuns();
            if (share && share.saved) share.saved();
        }
        function addRun(raw) {
            var r = M.normalizeRun(raw);
            r.values = M.calcDerived(r, spec.formulas);
            runs.push(r);
            ownRunsChanged();
            if (window.LabKit && window.LabKit.notice) window.LabKit.notice('회차를 저장했어요 (' + runs.length + '회차)');
            return r;
        }

        // 고정 연결선 app.classLab (6개 명령)
        var classLab = {
            saveRun: function (r) { return addRun(r); },
            getRuns: function () { return allRuns(); },
            onRunsChange: function (fn) {
                if (typeof fn !== 'function') return function () {};
                listeners.push(fn);
                fn(allRuns());
                return function () { listeners = listeners.filter(function (x) { return x !== fn; }); };
            },
            getStage: function () { return curStage; },
            setSummary: function (o) { if (o && typeof o === 'object') Object.assign(summaryObj, o); },
            setReportContext: function (fn) { extraReportCtx.push(typeof fn === 'function' ? fn : function () { return String(fn || ''); }); }
        };
        if (!preview) window.app = Object.assign(window.app || {}, { classLab: classLab });

        // 자유 칸 postMessage 수신
        function onFrameMsg(ev) {
            var d = ev && ev.data;
            if (!d || !d.__labCustom) return;
            var cf = customFrames.filter(function (x) { return x.id === d.id && x.frame.contentWindow === ev.source; })[0];
            if (!cf) return;
            if (d.type === 'ready') {
                cf.frame.contentWindow.postMessage({ __labHost: true, id: cf.id, type: 'sync', runs: allRuns(), stage: curStage }, '*');
            } else if (d.type === 'resize') {
                var h = Math.max(120, Math.min(900, Number(d.payload) || 220));
                cf.frame.style.height = h + 'px';
            } else if (d.type === 'saveRun' && d.payload) {
                classLab.saveRun(d.payload);
            } else if (d.type === 'setSummary' && d.payload) {
                classLab.setSummary(d.payload);
            } else if (d.type === 'setReportContext') {
                cf.reportText = String(d.payload || '').slice(0, 1500);
            }
        }
        window.addEventListener('message', onFrameMsg);
        cleanups.push(function () { window.removeEventListener('message', onFrameMsg); });

        // ---------- 기본 껍데기 조립 ----------
        var showBack = !preview && opts.backHref !== false;
        var navHtml = menus.length > 1 ? '<nav class="steps" role="tablist" aria-label="실험 단계">' +
            menus.map(function (m, i) {
                return '<button role="tab" data-step="' + esc(m.key) + '"><b>' + esc(m.no || (i + 1)) + '</b><span>' + esc(m.label) + '</span></button>';
            }).join('') + '</nav>' : '';
        rootEl.innerHTML =
            (showBack ? '<a class="back" href="' + esc(opts.backHref || '../index.html') + '">← 메인 페이지</a>' : '') +
            '<div class="ls-head"><h1>' + esc((spec.icon || '🧪') + ' ' + (spec.title || '과학 실험')) +
            (spec.subtitle ? ' <span class="ls-tag">' + esc(spec.subtitle) + '</span>' : '') + '</h1></div>' +
            '<div id="class-bar-mount"></div>' +
            (spec.summary ? '<p class="note">' + esc(spec.summary) + '</p>' : '') +
            navHtml +
            '<div class="ls-panels"></div>' +
            '<div id="share-mount"></div>';

        var panelsHost = rootEl.querySelector('.ls-panels');

        // ---------- 블록별 렌더러 ----------
        function condInputsHtml(conds, prefix) {
            if (!conds || !conds.length) return '';
            return '<div class="ls-conds">' + conds.map(function (c) {
                if (Array.isArray(c.options) && c.options.length) {
                    return '<label class="ls-field">' + esc(c.label + (c.unit ? ' (' + c.unit + ')' : '')) +
                        '<select data-cond="' + esc(c.key) + '">' +
                        c.options.map(function (o) {
                            var sel = String(o) === String(c.default) ? ' selected' : '';
                            return '<option value="' + esc(o) + '"' + sel + '>' + esc(o) + (c.unit ? ' ' + esc(c.unit) : '') + '</option>';
                        }).join('') + '</select></label>';
                }
                return '<label class="ls-field">' + esc(c.label + (c.unit ? ' (' + c.unit + ')' : '')) +
                    '<input type="number" step="any" data-cond="' + esc(c.key) + '" value="' + esc(c.default != null ? c.default : '') + '" placeholder="' + esc(c.placeholder || '') + '"></label>';
            }).join('') + '</div>';
        }
        function readConds(el, conds) {
            var out = {};
            (conds || []).forEach(function (c) {
                var inp = el.querySelector('[data-cond="' + c.key + '"]');
                if (!inp) return;
                var raw = inp.value;
                out[c.key] = isFinite(Number(raw)) && String(raw).trim() !== '' ? Number(raw) : String(raw).trim();
            });
            return out;
        }
        function condTitle(conds, values) {
            var parts = (conds || []).map(function (c) {
                var v = values[c.key];
                return v != null && v !== '' ? c.label + ' ' + v + (c.unit ? ' ' + c.unit : '') : '';
            }).filter(Boolean);
            return parts.join(' · ') || '측정';
        }

        function renderBlock(container, b, menu) {
            var wrap = document.createElement('div');
            wrap.className = 'ls-block';
            wrap.dataset.blockKey = b.k || '';
            wrap.dataset.blockType = b.type;
            container.appendChild(wrap);

            if (b.type === 'intro') {
                wrap.innerHTML = '<div class="card">' +
                    (b.heading ? '<h2>' + esc(b.heading) + '</h2>' : '') +
                    (b.body ? '<p>' + esc(b.body) + '</p>' : '') +
                    (b.ask ? '<p class="ls-ask">🤔 <b>' + esc(b.ask) + '</b>' + (b.hint ? '<br><span class="note">' + esc(b.hint) + '</span>' : '') + '</p>' : '') +
                    (b.thinkSlot !== false ? '<div data-rai-slot="problem"></div>' : '') +
                    '</div>' +
                    (Array.isArray(b.goals) && b.goals.length ? '<details class="card" style="margin-top:8px"><summary>🎯 실험 목적 보기</summary><ol class="text-list">' +
                        b.goals.map(function (g) { return '<li>' + esc(g) + '</li>'; }).join('') + '</ol></details>' : '');
                return;
            }
            if (b.type === 'theory') {
                var cards = Array.isArray(b.cards) && b.cards.length ? b.cards : [{ title: b.heading || '이론', body: b.body || '', formula: b.formula || '' }];
                wrap.innerHTML = cards.map(function (c) {
                    return '<div class="card"' + (c.tab ? ' data-subtab="' + esc(c.tab) + '"' : '') + '>' +
                        '<h2>' + esc(c.title || '이론') + '</h2>' +
                        (c.body ? '<p>' + esc(c.body) + '</p>' : '') +
                        (c.ask ? '<p class="ls-ask">🤔 <b>' + esc(c.ask) + '</b></p>' : '') +
                        '<div' + (c.answerKey ? ' data-lesson-answer="' + esc(c.answerKey) + '" data-lesson-stage="' + esc(menu.key) + '"' : '') + '>' +
                        (c.formula ? '<p class="ls-formula">' + esc(c.formula) + '</p>' : '') +
                        (c.answer ? '<p>' + esc(c.answer) + '</p>' : '') +
                        (Array.isArray(c.bullets) ? '<ul class="text-list">' + c.bullets.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') +
                        '</div></div>';
                }).join('');
                return;
            }
            if (b.type === 'list') {
                var items = Array.isArray(b.items) ? b.items : [];
                if (b.checkable) {
                    wrap.innerHTML = '<div class="card"><h2>' + esc(b.heading || '확인 사항') + '</h2><ul class="ls-checklist">' +
                        items.map(function (x) { return '<li><label><input type="checkbox"><span>' + esc(x) + '</span></label></li>'; }).join('') + '</ul></div>';
                } else {
                    var tag = b.ordered ? 'ol' : 'ul';
                    wrap.innerHTML = '<div class="card"><h2>' + esc(b.heading || '준비물') + '</h2><' + tag + ' class="text-list">' +
                        items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</' + tag + '></div>';
                }
                return;
            }
            if (b.type === 'vars') {
                wrap.innerHTML = '<div class="card">' + (b.heading ? '<h2>' + esc(b.heading) + '</h2>' : '') +
                    '<div data-rai-slot="design"></div></div>';
                return;
            }
            if (b.type === 'stopwatch') {
                var conds = spec.conditions || [];
                var stages = Array.isArray(b.stages) && b.stages.length ? b.stages : [
                    { key: 't', label: '측정 끝', btn: '⏹ 멈춤 · 저장' }
                ];
                var sw = { running: false, t0: 0, idx: 0, raf: 0, marks: {} };
                wrap.innerHTML = '<div class="card"><h2>' + esc(b.heading || '⏱️ 초시계 측정') + '</h2>' +
                    condInputsHtml(conds, b.k) +
                    '<div class="ls-sw-box"><div class="ls-sw-time" data-sw-time>0.00 s</div>' +
                    '<div class="ls-row" style="justify-content:center">' +
                    '<button type="button" class="ls-sw-btn" data-sw-go>▶ ' + esc(b.startLabel || '측정 시작') + '</button>' +
                    '<button type="button" class="ls-btn" data-sw-reset>↺ 초기화</button></div>' +
                    '<p class="note" data-sw-msg>' + esc(b.hint || '조건을 고른 뒤 시작을 누르세요.') + '</p></div></div>';
                var timeEl = wrap.querySelector('[data-sw-time]');
                var goBtn = wrap.querySelector('[data-sw-go]');
                var msgEl = wrap.querySelector('[data-sw-msg]');
                function tickSw() {
                    if (!sw.running) return;
                    var sec = (performance.now() - sw.t0) / 1000;
                    timeEl.textContent = sec.toFixed(2) + ' s';
                    sw.raf = requestAnimationFrame(tickSw);
                }
                function resetSw() {
                    sw.running = false; sw.idx = 0; sw.marks = {}; cancelAnimationFrame(sw.raf);
                    timeEl.textContent = '0.00 s';
                    goBtn.classList.remove('running');
                    goBtn.textContent = '▶ ' + (b.startLabel || '측정 시작');
                }
                goBtn.addEventListener('click', function () {
                    if (!sw.running) {
                        sw.running = true; sw.t0 = performance.now(); sw.idx = 0; sw.marks = {};
                        goBtn.classList.add('running');
                        goBtn.textContent = stages[0].btn || '⏹ 멈춤 · 저장';
                        msgEl.textContent = stages[0].label || '측정 중…';
                        tickSw();
                        return;
                    }
                    var elapsed = Number(((performance.now() - sw.t0) / 1000).toFixed(3));
                    var st = stages[sw.idx];
                    sw.marks[st.key] = sw.idx === 0 ? elapsed : Number((elapsed - (sw.lastElapsed || 0)).toFixed(3));
                    sw.lastElapsed = elapsed;
                    sw.idx++;
                    if (sw.idx < stages.length) {
                        goBtn.textContent = stages[sw.idx].btn || '다음 단계';
                        msgEl.textContent = st.label + ': ' + sw.marks[st.key].toFixed(2) + ' s — 다음: ' + stages[sw.idx].label;
                    } else {
                        var cv = readConds(wrap, conds);
                        var run = addRun({ title: condTitle(conds, cv), conditions: cv, values: Object.assign({}, sw.marks) });
                        var summaryTxt = Object.keys(run.values).map(function (k) { return k + '=' + run.values[k]; }).join(', ');
                        msgEl.textContent = '✅ 저장했어요 (' + summaryTxt + ')';
                        resetSw();
                    }
                });
                wrap.querySelector('[data-sw-reset]').addEventListener('click', resetSw);
                cleanups.push(function () { cancelAnimationFrame(sw.raf); });
                return;
            }
            if (b.type === 'tableInput') {
                var conds2 = spec.conditions || [];
                var fields = (spec.fields || []).filter(function (f) { return !f.derived; });
                if (!fields.length) fields = [{ key: 'value', label: '측정값', unit: '' }];
                wrap.innerHTML = '<div class="card"><h2>' + esc(b.heading || '📝 측정값 기록') + '</h2>' +
                    condInputsHtml(conds2, b.k) +
                    '<div class="ls-conds">' + fields.map(function (f) {
                        return '<label class="ls-field">' + esc(f.label + (f.unit ? ' (' + f.unit + ')' : '')) +
                            '<input type="number" step="any" data-val="' + esc(f.key) + '" placeholder="숫자 입력"></label>';
                    }).join('') + '</div>' +
                    '<div class="ls-row"><button type="button" class="ls-btn primary" data-ti-save>➕ 회차 저장</button></div>' +
                    '<p class="note" data-ti-msg></p></div>';
                wrap.querySelector('[data-ti-save]').addEventListener('click', function () {
                    var cv = readConds(wrap, conds2), vals = {}, ok = false;
                    fields.forEach(function (f) {
                        var inp = wrap.querySelector('[data-val="' + f.key + '"]');
                        var v = inp ? Number(inp.value) : NaN;
                        if (inp && inp.value !== '' && isFinite(v)) { vals[f.key] = v; ok = true; }
                    });
                    var mEl = wrap.querySelector('[data-ti-msg]');
                    if (!ok) { mEl.textContent = '측정값을 하나 이상 넣어 주세요.'; return; }
                    addRun({ title: condTitle(conds2, cv), conditions: cv, values: vals });
                    fields.forEach(function (f) { var inp = wrap.querySelector('[data-val="' + f.key + '"]'); if (inp) inp.value = ''; });
                    mEl.textContent = '✅ 회차를 저장했어요.';
                });
                return;
            }
            if (b.type === 'sensor' || b.type === 'phoneSensor') {
                var conds3 = spec.conditions || [];
                var valKey = b.valueKey || ((spec.fields && spec.fields[0] && spec.fields[0].key) || 'value');
                var unit = b.unit || ((spec.fields && spec.fields[0] && spec.fields[0].unit) || '');
                var lastVal = null, simTimer = null, bleCtl = null, realOff = null;
                var isBle = b.type === 'sensor';
                var defDriver = b.driver || 'pico';
                var driverSelHtml = isBle
                    ? '<div class="ls-conds"><label class="ls-field">무선 센서 종류<select data-s-driver>' +
                      '<option value="pico"' + (defDriver === 'pico' ? ' selected' : '') + '>📡 Pico 2 W 환경 센서</option>' +
                      '<option value="godirect"' + (defDriver === 'godirect' ? ' selected' : '') + '>🌡️ 버니어 Go Direct 무선 센서</option>' +
                      '<option value="sciencecube"' + (defDriver === 'sciencecube' ? ' selected' : '') + '>🔬 사이언스큐브(SC) 무선 센서</option>' +
                      '</select></label></div>'
                    : '';
                wrap.innerHTML = '<div class="card"><h2>' + esc(b.heading || (isBle ? '📡 무선 센서 측정' : '📱 휴대폰 센서 측정')) + '</h2>' +
                    driverSelHtml +
                    condInputsHtml(conds3, b.k) +
                    '<div class="ls-meter" data-s-val>— ' + esc(unit) + '</div>' +
                    '<div class="ls-row">' +
                    '<button type="button" class="ls-btn primary" data-s-real>' + (isBle ? '📡 블루투스 센서 연결' : '📱 실제 폰 센서 켜기') + '</button>' +
                    '<button type="button" class="ls-btn" data-s-sim>🧪 연습용 측정</button>' +
                    '<button type="button" class="ls-btn good" data-s-save disabled>💾 이 값 회차로 저장</button></div>' +
                    '<p class="note" data-s-msg>' + esc(b.hint || '센서를 연결하거나 연습용 측정으로 흐름을 시험해 보세요.') + '</p></div>';
                var vEl = wrap.querySelector('[data-s-val]'), saveBtn = wrap.querySelector('[data-s-save]'), sMsg = wrap.querySelector('[data-s-msg]');
                var realBtn = wrap.querySelector('[data-s-real]'), simBtn = wrap.querySelector('[data-s-sim]');
                var drvSel = wrap.querySelector('[data-s-driver]');
                function setLiveValue(num) {
                    if (num == null || !isFinite(Number(num))) return;
                    lastVal = Number(Number(num).toFixed(2));
                    vEl.textContent = lastVal + (unit ? ' ' + unit : '');
                    saveBtn.disabled = false;
                }
                function stopSim() { if (simTimer) { clearInterval(simTimer); simTimer = null; simBtn.textContent = '🧪 연습용 측정'; } }
                function stopReal() {
                    if (bleCtl) { try { bleCtl.disconnect(); } catch (e) { /* 무시 */ } bleCtl = null; }
                    if (realOff) { try { realOff(); } catch (e) { /* 무시 */ } realOff = null; }
                    realBtn.textContent = isBle ? '📡 블루투스 센서 연결' : '📱 실제 폰 센서 켜기';
                }
                realBtn.addEventListener('click', function () {
                    if (bleCtl || realOff) { stopReal(); sMsg.textContent = '센서 연결을 멈췄어요.'; return; }
                    stopSim();
                    if (isBle) {
                        var drv = drvSel ? drvSel.value : defDriver;
                        var onSampleCommon = function (sample) {
                            var vals = sample && sample.values || {};
                            var field = b.field || '';
                            var picked = field && vals[field] != null ? vals[field] : null;
                            if (picked == null) {
                                var ks = Object.keys(vals);
                                for (var i = 0; i < ks.length; i++) if (vals[ks[i]] != null) { picked = vals[ks[i]]; break; }
                            }
                            if (picked != null) setLiveValue(picked);
                        };
                        var onStateCommon = function (on) {
                            realBtn.textContent = on ? '🔌 센서 연결 끊기' : '📡 블루투스 센서 연결';
                            if (!on) bleCtl = null;
                        };
                        if (drv === 'godirect') {
                            if (!window.VernierSensor) {
                                sMsg.textContent = '⚠️ 버니어 Go Direct 연결 도구가 불러와지지 않았어요. 페이지를 새로고침해 주세요.';
                                return;
                            }
                            var vr = window.VernierSensor.unsupportedReason && window.VernierSensor.unsupportedReason();
                            if (vr) { sMsg.textContent = '⚠️ ' + vr; return; }
                            try {
                                bleCtl = window.VernierSensor.create({
                                    rate: 'auto', slots: ['ch1'],
                                    onStatus: function (txt) { sMsg.textContent = txt; },
                                    onState: onStateCommon, onSample: onSampleCommon
                                });
                                bleCtl.connect();
                            } catch (e) { bleCtl = null; sMsg.textContent = '⚠️ 버니어 센서를 연결하지 못했어요: ' + (e && e.message || e); }
                            return;
                        }
                        if (drv === 'sciencecube') {
                            if (!window.ScienceCubeSensor) {
                                sMsg.textContent = '⚠️ 사이언스큐브 연결 도구가 불러와지지 않았어요. 페이지를 새로고침해 주세요.';
                                return;
                            }
                            var sr = window.ScienceCubeSensor.unsupportedReason && window.ScienceCubeSensor.unsupportedReason();
                            if (sr) { sMsg.textContent = '⚠️ ' + sr; return; }
                            var scMode = /^sc-/.test(String(b.scMode || b.mode || '')) ? String(b.scMode || b.mode) : 'sc-temp';
                            try {
                                bleCtl = window.ScienceCubeSensor.create({
                                    mode: scMode, rate: '1000',
                                    onStatus: function (txt) { sMsg.textContent = txt; },
                                    onState: onStateCommon, onSample: onSampleCommon
                                });
                                bleCtl.connect();
                            } catch (e) { bleCtl = null; sMsg.textContent = '⚠️ 사이언스큐브 센서를 연결하지 못했어요: ' + (e && e.message || e); }
                            return;
                        }
                        if (!window.CustomLabSensor || !window.CustomLabMath) {
                            sMsg.textContent = '⚠️ 이 화면에 블루투스 센서 도구가 불러와지지 않았어요. 연습용 측정을 쓰거나 새로고침해 주세요.';
                            return;
                        }
                        var reason = window.CustomLabSensor.unsupportedReason && window.CustomLabSensor.unsupportedReason();
                        if (reason) { sMsg.textContent = '⚠️ ' + reason; return; }
                        var mode = b.mode || 'env';
                        try {
                            bleCtl = window.CustomLabSensor.create({
                                mode: mode,
                                onStatus: function (txt) { sMsg.textContent = txt; },
                                onState: onStateCommon, onSample: onSampleCommon
                            });
                            bleCtl.connect();
                        } catch (e) {
                            bleCtl = null;
                            sMsg.textContent = '⚠️ 센서를 연결하지 못했어요: ' + (e && e.message || e);
                        }
                        return;
                    }
                    // 휴대폰 센서: motion(가속도 크기 m/s²) · tilt(기울기 °) · mic(소리 dB)
                    var pMode = b.mode || 'motion';
                    if (pMode === 'mic') {
                        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                            sMsg.textContent = '⚠️ 이 브라우저는 마이크 측정을 지원하지 않아요.';
                            return;
                        }
                        sMsg.textContent = '🎤 마이크 권한을 허용해 주세요…';
                        navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
                            var AC = window.AudioContext || window.webkitAudioContext;
                            var ac = new AC(), src = ac.createMediaStreamSource(stream), an = ac.createAnalyser();
                            an.fftSize = 1024;
                            src.connect(an);
                            var buf = new Uint8Array(an.fftSize);
                            var tid = setInterval(function () {
                                an.getByteTimeDomainData(buf);
                                var sum = 0;
                                for (var i = 0; i < buf.length; i++) { var d = (buf[i] - 128) / 128; sum += d * d; }
                                var rms = Math.sqrt(sum / buf.length);
                                var db = Math.max(20, Math.min(110, 94 + 20 * Math.log10(Math.max(rms, 1e-4))));
                                setLiveValue(db);
                            }, 200);
                            realOff = function () {
                                clearInterval(tid);
                                stream.getTracks().forEach(function (t) { t.stop(); });
                                try { ac.close(); } catch (e) { /* 무시 */ }
                            };
                            realBtn.textContent = '⏹ 폰 센서 멈추기';
                            sMsg.textContent = '🎤 마이크 소리 세기를 실시간으로 재고 있어요.';
                        }, function () {
                            sMsg.textContent = '⚠️ 마이크 권한이 거부되었거나 사용할 수 없어요.';
                        });
                        return;
                    }
                    if (pMode === 'tilt') {
                        var startTilt = function () {
                            var onOri = function (ev) { if (ev && ev.beta != null) setLiveValue(ev.beta); };
                            window.addEventListener('deviceorientation', onOri);
                            realOff = function () { window.removeEventListener('deviceorientation', onOri); };
                            realBtn.textContent = '⏹ 폰 센서 멈추기';
                            sMsg.textContent = '📱 기울기 센서가 켜졌어요. 기기를 기울여 값을 확인하세요.';
                        };
                        if (window.DeviceOrientationEvent && typeof window.DeviceOrientationEvent.requestPermission === 'function') {
                            window.DeviceOrientationEvent.requestPermission().then(function (r) {
                                if (r === 'granted') startTilt();
                                else sMsg.textContent = '⚠️ 기울기 센서 권한이 거부되었어요.';
                            }, function () { sMsg.textContent = '⚠️ 기울기 센서 권한을 요청하지 못했어요.'; });
                        } else {
                            startTilt();
                        }
                        return;
                    }
                    // 기본: motion (가속도 크기 m/s²)
                    var startMotion = function () {
                        var onMot = function (ev) {
                            var a = (ev && (ev.accelerationIncludingGravity || ev.acceleration)) || null;
                            if (!a) return;
                            var ax = Number(a.x) || 0, ay = Number(a.y) || 0, az = Number(a.z) || 0;
                            setLiveValue(Math.sqrt(ax * ax + ay * ay + az * az));
                        };
                        window.addEventListener('devicemotion', onMot);
                        realOff = function () { window.removeEventListener('devicemotion', onMot); };
                        realBtn.textContent = '⏹ 폰 센서 멈추기';
                        sMsg.textContent = '📱 움직임 센서가 켜졌어요. 값이 들어오면 저장할 수 있어요.';
                    };
                    if (window.DeviceMotionEvent && typeof window.DeviceMotionEvent.requestPermission === 'function') {
                        window.DeviceMotionEvent.requestPermission().then(function (r) {
                            if (r === 'granted') startMotion();
                            else sMsg.textContent = '⚠️ 움직임 센서 권한이 거부되었어요.';
                        }, function () { sMsg.textContent = '⚠️ 움직임 센서 권한을 요청하지 못했어요.'; });
                    } else {
                        startMotion();
                    }
                });
                simBtn.addEventListener('click', function () {
                    if (simTimer) { stopSim(); sMsg.textContent = '연습용 측정을 멈췄어요.'; return; }
                    stopReal();
                    var base = Number(b.simBase != null ? b.simBase : 25);
                    var step = 0;
                    simBtn.textContent = '⏹ 연습 멈추기';
                    simTimer = setInterval(function () {
                        step++;
                        setLiveValue(base + Math.sin(step * 0.4) * 2.5 + (Math.random() - 0.5) * 0.6);
                    }, 350);
                    sMsg.textContent = '🧪 연습용 센서 값이 들어오고 있어요 (다시 누르면 멈춤).';
                });
                saveBtn.addEventListener('click', function () {
                    if (lastVal == null) return;
                    var cv = readConds(wrap, conds3), vals = {};
                    vals[valKey] = lastVal;
                    addRun({ title: condTitle(conds3, cv), conditions: cv, values: vals });
                });
                cleanups.push(function () { stopSim(); stopReal(); });
                return;
            }
            if (b.type === 'runs') {
                var host = document.createElement('div');
                wrap.appendChild(host);
                var valKeyR = b.valueKey || ((spec.fields && spec.fields[0] && spec.fields[0].key) || 'value');
                var valField = (spec.fields || []).filter(function (f) { return f.key === valKeyR; })[0] || { label: valKeyR, unit: '' };
                if (window.LabKit && window.LabKit.runs) {
                    var cols = (spec.conditions || []).map(function (c) { return { label: c.label, get: function (r) { return r.conditions[c.key] != null ? r.conditions[c.key] : ''; } }; })
                        .concat((spec.fields || []).map(function (f) { return { label: f.label, get: function (r) { return r.values[f.key] != null ? r.values[f.key] : ''; } }; }));
                    var listCtl = window.LabKit.runs(host, {
                        title: b.heading || '저장한 회차',
                        empty: b.empty || '아직 저장한 회차가 없어요. 위에서 측정하면 여기에 쌓여요.',
                        name: function (r, i) { return (i + 1) + '회차'; },
                        card: function (r) {
                            var v = r.values[valKeyR];
                            return { sub: r.title, value: v != null ? String(v) : '—', unit: valField.unit || '' };
                        },
                        detail: function (r) {
                            var rows = [];
                            (spec.conditions || []).forEach(function (c) { rows.push([c.label, String(r.conditions[c.key] != null ? r.conditions[c.key] : '—') + (c.unit ? ' ' + c.unit : '')]); });
                            (spec.fields || []).forEach(function (f) { rows.push([f.label, String(r.values[f.key] != null ? r.values[f.key] : '—') + (f.unit ? ' ' + f.unit : '')]); });
                            return rows;
                        },
                        canDelete: function (r) { return r.mine !== false; },
                        onDelete: function (r) {
                            var prev = runs.slice();
                            runs = runs.filter(function (x) { return x.id !== r.id; });
                            ownRunsChanged();
                            return function () { runs = prev; ownRunsChanged(); };
                        },
                        onClear: function () {
                            var prev = runs.slice();
                            runs = []; ownRunsChanged();
                            return function () { runs = prev; ownRunsChanged(); };
                        },
                        csv: cols.length ? { file: spec.id || 'lab-runs', columns: cols } : null
                    });
                    cleanups.push(classLab.onRunsChange(function (list) { listCtl.set(list); }));
                    cleanups.push(function () { listCtl.destroy(); });
                }
                return;
            }
            if (b.type === 'chart') {
                wrap.innerHTML = '<div class="card"><h2>' + esc(b.heading || '📈 실험 그래프') + '</h2><div class="ls-chart-wrap"><canvas></canvas></div><p class="note" data-ch-info></p></div>';
                var cv = wrap.querySelector('canvas'), infoEl = wrap.querySelector('[data-ch-info]');
                var xKey = b.xKey || ((spec.conditions && spec.conditions[0] && spec.conditions[0].key) || '');
                var yKey = b.yKey || ((spec.fields && spec.fields[0] && spec.fields[0].key) || '');
                var xMeta = (spec.conditions || []).concat(spec.fields || []).filter(function (f) { return f.key === xKey; })[0] || { label: xKey || '회차', unit: '' };
                var yMeta = (spec.fields || []).concat(spec.conditions || []).filter(function (f) { return f.key === yKey; })[0] || { label: yKey || '값', unit: '' };
                function drawChart(list) {
                    if (!window.LabChart) return;
                    var pts = [];
                    list.forEach(function (r, idx) {
                        var x = xKey ? (r.conditions[xKey] != null ? Number(r.conditions[xKey]) : Number(r.values[xKey])) : (idx + 1);
                        var y = r.values[yKey] != null ? Number(r.values[yKey]) : Number(r.conditions[yKey]);
                        if (isFinite(x) && isFinite(y)) pts.push({ x: x, y: y });
                    });
                    var series = [{ label: yMeta.label, pts: pts, line: false, dots: 5 }];
                    var fitText = '';
                    if (pts.length >= 2 && b.fit === 'linear' && window.LabChart.fit) {
                        var f = window.LabChart.fit.linear(pts);
                        if (f && isFinite(f.slope)) {
                            var xs = pts.map(function (p) { return p.x; });
                            series.push({ label: '직선 맞춤', pts: window.LabChart.curve(f.f, Math.min.apply(null, xs), Math.max.apply(null, xs), 40), dash: [6, 4] });
                            fitText = '직선 맞춤: 기울기 ' + f.slope.toFixed(3) + ' · 절편 ' + f.intercept.toFixed(3) + ' · R² = ' + f.r2.toFixed(3);
                        }
                    }
                    window.LabChart.draw(cv, {
                        x: { label: xMeta.label + (xMeta.unit ? ' (' + xMeta.unit + ')' : '') },
                        y: { label: yMeta.label + (yMeta.unit ? ' (' + yMeta.unit + ')' : ''), zero: b.zero !== false },
                        series: series, legend: true, empty: '측정 회차를 저장하면 그래프가 그려져요.',
                        title: b.heading || spec.title, file: spec.id || 'lab-chart'
                    });
                    infoEl.textContent = fitText;
                }
                cleanups.push(classLab.onRunsChange(drawChart));
                return;
            }
            if (b.type === 'repeatStats') {
                wrap.innerHTML = '<div class="card"><h2>' + esc(b.heading || '📊 같은 조건 반복 · 오차 판정') + '</h2>' +
                    '<div data-rs-body></div>' +
                    (b.compareSlot !== false ? '<div data-rai-compare="design"></div>' : '') + '</div>';
                var bodyEl = wrap.querySelector('[data-rs-body]');
                var condKey = b.condKey || ((spec.conditions && spec.conditions[0] && spec.conditions[0].key) || '');
                var valKeyS = b.valueKey || ((spec.fields && spec.fields[0] && spec.fields[0].key) || '');
                var valMeta = (spec.fields || []).filter(function (f) { return f.key === valKeyS; })[0] || { label: valKeyS, unit: '' };
                cleanups.push(classLab.onRunsChange(function (list) {
                    var res = M.repeatGroups(list, condKey ? [condKey] : [], valKeyS);
                    if (!res.groups.length) {
                        bodyEl.innerHTML = '<p class="note">저장한 회차가 쌓이면 조건별 평균과 반복 오차 범위를 계산해 보여 줘요.</p>';
                        return;
                    }
                    var cls = res.verdict.status === 'clear' ? 'clear' : (res.verdict.status === 'overlap' ? 'overlap' : '');
                    bodyEl.innerHTML = '<div class="ls-verdict ' + cls + '">' + esc(res.verdict.text) + '</div>' +
                        '<div class="ls-tbl-wrap"><table class="ls-tbl"><thead><tr><th>조건</th><th>반복 수</th><th>평균 (' + esc(valMeta.unit || '') + ')</th><th>오차 범위 (±)</th><th>표준편차</th></tr></thead><tbody>' +
                        res.groups.map(function (g) {
                            return '<tr><td>' + esc(g.key) + '</td><td>' + g.n + '회</td><td>' + g.mean.toFixed(3) + '</td><td>±' + g.halfRange.toFixed(3) + '</td><td>' + g.sd.toFixed(3) + '</td></tr>';
                        }).join('') + '</tbody></table></div>';
                    classLab.setSummary({ '조건 수': res.groups.length, '반복 판정': res.verdict.status });
                }));
                return;
            }
            if (b.type === 'report') {
                wrap.innerHTML = '<div id="report-ai"></div>';
                return;
            }
            if (b.type === 'custom') {
                var card = document.createElement('div');
                card.className = 'card';
                if (b.heading) { var h2 = document.createElement('h2'); h2.textContent = b.heading; card.appendChild(h2); }
                var fr = document.createElement('iframe');
                fr.className = 'ls-custom-frame';
                fr.setAttribute('sandbox', 'allow-scripts');
                fr.setAttribute('title', b.heading || 'AI 자유 칸');
                fr.srcdoc = customFrameDoc(b);
                card.appendChild(fr);
                wrap.appendChild(card);
                customFrames.push({ id: String(b.k || 'custom'), frame: fr, reportText: '' });
            }
        }

        menus.forEach(function (m, idx) {
            var sec = document.createElement('section');
            sec.className = 'step-panel';
            sec.dataset.step = m.key;
            if (idx > 0 && menus.length > 1) sec.hidden = true;
            if ((m.blocks || []).some(function (b) { return b.type === 'theory' && Array.isArray(b.cards) && b.cards.length > 1; })) {
                sec.setAttribute('data-subtabs', m.label + ' 나눠 보기');
            }
            panelsHost.appendChild(sec);
            (m.blocks || []).forEach(function (b) { renderBlock(sec, b, m); });
            if (idx < menus.length - 1 && menus.length > 1) {
                var nxt = menus[idx + 1];
                var nextDiv = document.createElement('div');
                nextDiv.className = 'step-next';
                nextDiv.innerHTML = '<button type="button" data-go="' + esc(nxt.key) + '">다음: ' + esc((nxt.no || (idx + 2)) + '. ' + nxt.label) + ' →</button>';
                sec.appendChild(nextDiv);
            }
        });

        // ---------- 공통 부품 연결 (LabUI · ClassShare · ReportAI) ----------
        var steps = null;
        if (window.LabUI && window.LabUI.initSteps && menus.length > 1) {
            var is7 = menus.map(function (m) { return m.key; }).join() === 'purpose,theory,materials,procedure,data,result,conclusion';
            steps = window.LabUI.initSteps({
                key: 'block-lab:' + (spec.id || 'exp'),
                flows: is7 && (spec.layout === 'steps' || spec.layout === 'hd'),
                defaultFlow: spec.defaultFlow || 'report',
                onShow: function (k) {
                    curStage = k;
                    if (share && share.stepChanged) share.stepChanged();
                    notifyRuns();
                }
            });
        }
        if (window.LabUI && window.LabUI.initSubtabs) window.LabUI.initSubtabs();

        var blockExpKey = 'custom:blk_' + (String(spec.id || 'block').replace(/^custom:(?:blk_)?/, '').replace(/[^A-Za-z0-9_-]/g, '-').replace(/^-+|-+$/g, '').slice(0, 36) || 'block');

        if (!preview && window.ClassShare && window.ClassShare.init) {
            var inClass = !!new URLSearchParams(location.search).get('c');
            share = window.ClassShare.init({
                exp: blockExpKey,
                barMount: '#class-bar-mount',
                shareMount: '#share-mount',   // 수업 없이 연 화면에서는 ClassShare 가 조 공유 칸을 숨김
                autoSendOnSave: inClass,      // 수업이면 회차를 저장·지울 때 저절로 선생님·조원에게 보냄
                incomingCount: function () { return incomingRuns.length; },
                clearIncoming: inClass ? function () { incomingRuns = []; notifyRuns(); } : null,
                getItems: function () {
                    return runs.map(function (r) {
                        return { id: r.id, title: r.title, n: 1, summary: Object.assign({}, summaryObj, r.values), data: r };
                    });
                },
                onIncoming: function (items) {
                    incomingRuns = (items || []).map(function (it) {
                        var r = M.normalizeRun(it.data || it, it.id);
                        r.mine = false;
                        return r;
                    });
                    notifyRuns();
                    return true;
                },
                getStep: function () { return curStage; },
                getPoints: function () { return runs.length; }
            });
        }

        if (!preview && window.ReportAI && window.ReportAI.init && rootEl.querySelector('#report-ai')) {
            var repCfg = spec.report || {};
            window.ReportAI.init({
                exp: blockExpKey,
                mount: '#report-ai',
                sections: repCfg.sections || window.ReportAI.DEFAULT_SECTIONS,
                vars: repCfg.vars || null,
                getContext: function () {
                    var lines = ['총 저장 회차: ' + allRuns().length + '회'];
                    allRuns().slice(0, 12).forEach(function (r, i) {
                        lines.push((i + 1) + '회차 (' + r.title + '): ' + JSON.stringify(r.values));
                    });
                    extraReportCtx.forEach(function (fn) { try { var t = fn(); if (t) lines.push(t); } catch (e) { /* 무시 */ } });
                    customFrames.forEach(function (cf) { if (cf.reportText) lines.push(cf.reportText); });
                    return lines.join('\n');
                }
            });
        }

        return {
            spec: spec, classLab: classLab, steps: steps,
            destroy: function () { cleanups.forEach(function (fn) { try { fn(); } catch (e) { /* 무시 */ } }); }
        };
    }

    return { mount: mount, exportHtml: exportHtml, customFrameDoc: customFrameDoc };
});
