// 고등학교 발포 비타민 로켓 화면 (projects/vitamin-rocket.html) — 가설 검증 · 변인 통제 (계산은 js/vitamin-rocket-math.js)
(function () {
    'use strict';
    const M = window.VRocketMath;
    const $ = id => document.getElementById(id);
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const fmt = (v, d) => M.fmt(v, d);
    const STORE_KEY = 'vrocket:v1';
    const IN_CLASS = !!new URLSearchParams(location.search).get('c');
    const STEPS = { water: [5, 20, 5], temp: [5, 50, 5], mass: [0, 20, 2] };   // [최소, 최대, 한 번에]

    const state = { cond: M.cleanCond({}), runs: [], ext: {}, share: null, sent: {}, nextNo: 1, metric: '' };
    function loadState() {
        try {
            const d = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
            if (!d) return;
            state.cond = M.cleanCond(d.cond);
            state.runs = Array.isArray(d.runs) ? d.runs.filter(r => r && r.cond) : [];
            state.ext = d.ext && typeof d.ext === 'object' ? d.ext : {};
            state.share = d.share || null;
            state.sent = d.sent && typeof d.sent === 'object' ? d.sent : {};
            state.metric = d.metric || '';
            state.nextNo = Math.max(Number(d.nextNo) || 1, ...state.runs.map(r => (r.no || 0) + 1), 1);
        } catch (e) { /* 처음 */ }
    }
    function saveState() {
        try { localStorage.setItem(STORE_KEY, JSON.stringify({ cond: state.cond, runs: state.runs, ext: state.ext, share: state.share, sent: state.sent, nextNo: state.nextNo, metric: state.metric })); } catch (e) { /* 사생활 보호 모드 */ }
    }
    // 내 회차 + 같은 조 다른 기기에서 받은 회차 (먼저 잰 순서)
    function allRuns() {
        const ext = Object.keys(state.ext || {}).map(k => Object.assign({ _ext: k }, state.ext[k]));
        return state.runs.concat(ext).sort((a, b) => (a.at || 0) - (b.at || 0));
    }
    function plan() {
        const api = window.ReportAI && ReportAI.current;
        const o = api && api.vars ? api.vars() : null;
        return o || {};
    }

    // ---------- 5-1 조건 ----------
    function renderCond() {
        const c = state.cond;
        $('outWater').textContent = M.valLabel('water', c.water);
        $('outTemp').textContent = M.valLabel('temp', c.temp);
        $('outMass').textContent = M.valLabel('mass', c.mass);
        document.querySelectorAll('.vr-cond[data-var="tablet"] [data-val]').forEach(b => b.setAttribute('aria-pressed', String(M.sameVal('tablet', b.dataset.val, c.tablet))));
        document.querySelectorAll('.vr-cond[data-var="piece"] [data-val]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.val === c.piece)));
        Object.keys(STEPS).forEach(k => {
            const box = document.querySelector('.vr-cond[data-var="' + k + '"]');
            box.querySelector('[data-dec]').disabled = c[k] <= STEPS[k][0];
            box.querySelector('[data-inc]').disabled = c[k] >= STEPS[k][1];
        });
        renderPlanLine();
    }
    // 변인 카드와 지금 조건 견주기 (막지 않음, 저장하면 견주기에서 빠진다고 알림)
    function renderPlanLine() {
        const p = plan(), ch = p.change, runs = allRuns();
        const V = M.VARS;
        document.querySelectorAll('.vr-cond').forEach(el => el.classList.toggle('is-change', el.dataset.var === ch));
        if (!ch) {
            $('planLine').innerHTML = '🔮 <b>4. 과정의 변인 카드</b>에서 바꿀 것 하나와 ① → ② 값을 먼저 정해요.';
        } else {
            const v1 = M.parsePlanVal(ch, p.val1), v2 = M.parsePlanVal(ch, p.val2), cur = state.cond[ch];
            const which = v1 != null && M.sameVal(ch, cur, v1) ? '①' : v2 != null && M.sameVal(ch, cur, v2) ? '②' : '';
            const ctl = M.control(runs, ch);
            const lv = ctl.levels.find(l => M.sameVal(ch, l.value, cur));
            $('planLine').innerHTML = '🔓 바꿀 것: <b>' + esc(V[ch].name) + '</b> ' + esc(p.val1 || '①') + ' → ' + esc(p.val2 || '②') +
                ' · 나머지는 🔒 같게<br>지금 조건은 ' + (which ? '<b>' + which + '</b> ' : '') + '<b>' + esc(M.valLabel(ch, cur)) + '</b> — 이 조건으로 ' + (lv ? lv.runs.length : 0) + '번 쟀어요' + ((lv ? lv.runs.length : 0) < 3 ? ' (3번 권장)' : ' ✅');
        }
        // ⚠ 바꿀 것 말고 달라진 것 (기준 = 처음 잰 회차)
        const w = $('condWarn');
        if (!runs.length) { w.hidden = true; return; }
        const ref = ch ? M.refCond(runs, ch) : M.cleanCond(runs[0].cond), d = M.condDiff(ref, state.cond).filter(k => k !== ch);
        const bad = ch ? d : (d.length >= 2 ? d : []);
        if (!bad.length) { w.hidden = true; return; }
        w.hidden = false;
        w.innerHTML = '⚠ <b>' + bad.map(k => esc(V[k].name)).join(' · ') + '</b>' + '이(가)' +
            ' 기준 조건(' + bad.map(k => esc(M.valLabel(k, ref[k]))).join(', ') + ')와 달라요. ' + (ch ? '바꿀 것은 ' + esc(V[ch].name) + ' 하나만 — 이대로 저장하면 견주기에서 빠져요.' : '두 가지가 함께 바뀌면 원인을 가릴 수 없어요.');
    }
    function bindCond() {
        document.querySelectorAll('.vr-cond').forEach(box => {
            const k = box.dataset.var;
            box.addEventListener('click', e => {
                const b = e.target.closest('button'); if (!b) return;
                if (b.hasAttribute('data-val')) state.cond[k] = k === 'piece' ? b.dataset.val : Number(b.dataset.val);
                else if (STEPS[k]) {
                    const [lo, hi, st] = STEPS[k];
                    state.cond[k] = Math.max(lo, Math.min(hi, state.cond[k] + (b.hasAttribute('data-inc') ? st : -st)));
                } else return;
                saveState(); renderCond();
            });
        });
    }

    // ---------- 5-2 ⏱ 초시계 ----------
    const tm = { phase: 'idle', t0: 0, tLaunch: 0, tLand: 0, raf: 0 };
    const now = () => performance.now() / 1000;
    const TAP_LABEL = { idle: '▶ 뚜껑 닫고 세웠어요 (시작)', wait: '💥 발사! (펑 하는 순간)', fly: '⬇ 착지 (바닥에 닿는 순간)', done: '✅ 다 쟀어요 — 💾 저장' };
    function tick() {
        const t = tm.phase === 'wait' || tm.phase === 'fly' ? now() - tm.t0 : tm.phase === 'done' ? (tm.tLand || tm.tLaunch) - tm.t0 : 0;
        $('clock').textContent = t.toFixed(2);
        if (tm.phase === 'wait' || tm.phase === 'fly') tm.raf = requestAnimationFrame(tick);
    }
    function renderTimer() {
        const tw = tm.tLaunch ? tm.tLaunch - tm.t0 : NaN, tf = tm.tLand ? tm.tLand - tm.tLaunch : NaN;
        $('tWaitOut').textContent = isFinite(tw) ? tw.toFixed(2) + ' s' : '–';
        $('tFlightOut').textContent = isFinite(tf) ? tf.toFixed(2) + ' s' : (tm.phase === 'fly' ? '재는 중' : '–');
        $('hOut').textContent = isFinite(tf) ? fmt(M.height(tf)) + ' m' : '–';
        const b = $('btnTap');
        b.textContent = TAP_LABEL[tm.phase];
        b.dataset.phase = tm.phase;
        b.disabled = tm.phase === 'done';
        $('btnSave').disabled = !(tm.phase === 'fly' || tm.phase === 'done');
    }
    function tap() {
        if (tm.phase === 'idle') { tm.t0 = now(); tm.tLaunch = tm.tLand = 0; tm.phase = 'wait'; tick(); }
        else if (tm.phase === 'wait') { tm.tLaunch = now(); tm.phase = 'fly'; }
        else if (tm.phase === 'fly') { tm.tLand = now(); tm.phase = 'done'; cancelAnimationFrame(tm.raf); tick(); }
        renderTimer();
    }
    function resetTimer() { cancelAnimationFrame(tm.raf); tm.phase = 'idle'; tm.t0 = tm.tLaunch = tm.tLand = 0; $('clock').textContent = '0.00'; renderTimer(); }
    function addRun(tWait, tFlight, how) {
        const r = { no: state.nextNo++, cond: Object.assign({}, state.cond), tWait: M.round(tWait, 2), tFlight: isFinite(tFlight) && tFlight > 0 ? M.round(tFlight, 2) : null, how, at: Date.now() };
        state.runs.push(r);
        saveState(); renderAll(); sendToTeacher();
        return r;
    }
    function saveTimer() {
        if (!(tm.phase === 'fly' || tm.phase === 'done')) return;
        cancelAnimationFrame(tm.raf);
        addRun(tm.tLaunch - tm.t0, tm.tLand ? tm.tLand - tm.tLaunch : NaN, 'timer');
        resetTimer();
    }

    // ---------- 수업이면 저장·지울 때 선생님께 저절로 ----------
    let share = null, curStep = '';
    const sendRun = { busy: false, err: '' };
    const runSig = r => [r.tWait, r.tFlight, JSON.stringify(r.cond)].join('|');
    function sendToTeacher(again) {
        if (!share) return Promise.resolve(null);
        if (!IN_CLASS) return share.saved();
        sendRun.busy = true; sendRun.err = ''; renderSent();
        return (again ? share.sendPicked() : share.saved()).then(r => {
            sendRun.busy = false;
            if (r && r.busy) { sendRun.busy = true; setTimeout(() => sendToTeacher(true), 1500); return r; }
            if (r && r.ok && !r.skipped) {
                const at = new Date().toISOString(), pre = String(share.device() || '') + '-';
                (r.ids || []).map(id => String(id).indexOf(pre) === 0 ? String(id).slice(pre.length) : String(id)).forEach(id => {
                    const run = state.runs.find(x => 'r' + x.no === id);
                    if (run) state.sent[id] = { at, sig: runSig(run) };
                });
                saveState();
            } else if (r && !r.ok) sendRun.err = r.error ? String(r.error) : '수업 참여(조·번호)를 먼저 고르세요.';
            renderSent(); renderRuns();
            return r;
        }, () => { sendRun.busy = false; sendRun.err = '인터넷 연결을 확인하세요.'; renderSent(); });
    }
    function isSent(r) { const s = state.sent['r' + r.no]; return !!(s && s.sig === runSig(r)); }
    function renderSent() {
        const el = $('sentLine'); if (!el) return;
        if (!IN_CLASS || !state.runs.length) { el.innerHTML = ''; return; }
        const unsent = state.runs.filter(r => !isSent(r)).length;
        if (sendRun.busy) el.innerHTML = '📤 선생님께 보내는 중…';
        else if (!unsent) el.innerHTML = '<span class="vr-ok" data-sent="ok">✅ 선생님께 보냄 · 내 회차 ' + state.runs.length + '개</span>';
        else el.innerHTML = '<span class="vr-err" data-sent="no">⚠ ' + unsent + '회차를 아직 못 보냈어요' + (sendRun.err ? ' — ' + esc(sendRun.err) : '') + '</span> <button type="button" id="btnResend">📤 다시 보내기</button>';
    }

    // ---------- 5-3 회차 표 ----------
    function renderRuns() {
        const runs = allRuns(), p = plan(), ctl = M.control(runs, p.change);
        const mixed = new Set(ctl.mixed.map(m => m.run));
        $('runsCnt').textContent = runs.length ? '(' + runs.length + '회차)' : '';
        $('runsBody').innerHTML = runs.length ? runs.map(r => {
            const mine = !r._ext;
            return '<tr' + (mixed.has(r) ? ' class="vr-mixed"' : '') + '><td>' + (mine ? r.no : '📥') + '</td><td class="vr-cl">' + esc(M.condLabel(M.cleanCond(r.cond))) +
                (mixed.has(r) ? '<br><small>⚠ ' + esc(ctl.mixed.find(m => m.run === r).names.join('·')) + '도 바뀜 — 견주기에서 뺌</small>' : '') + (mine ? '' : '<br><small>📥 ' + esc(r.from || '조원') + '</small>') + '</td>' +
                '<td>' + fmt(r.tWait) + '</td><td>' + (r.tFlight ? fmt(r.tFlight) : '–') + '</td><td>' + (r.tFlight ? fmt(M.height(r.tFlight)) : '–') + '</td>' +
                '<td>' + (mine ? '<button type="button" class="danger vr-del" data-del="' + r.no + '" aria-label="' + r.no + '회차 지우기">🗑</button>' : '') + '</td></tr>';
        }).join('') : '<tr><td colspan="6" class="note">아직 저장한 회차가 없어요. 오른쪽 ⏱ 으로 재고 💾 저장을 눌러요.</td></tr>';
        renderSent();
    }

    // ---------- 6. 결과 ----------
    let chart = null;
    function metricNow() {
        const p = plan(), pr = M.PREDICT[p.predict];
        return state.metric || (pr && pr.metric) || M.defaultMetric(p.change);
    }
    function renderResults() {
        const runs = allRuns(), p = plan(), V = M.VARS;
        const ctl = M.control(runs, p.change), gs = M.groups(runs), ns = ctl.levels.map(l => l.runs.length);
        const items = [];
        if (!p.change) items.push(['bad', '바꿀 것을 아직 정하지 않았어요 — 4. 과정의 변인 카드' + (ctl.guess ? ' (자료로는 ' + V[ctl.guess].name + '만 바뀌었어요)' : '')]);
        else {
            items.push(['ok', '바꿀 것(독립변인): <b>' + esc(V[p.change].name) + '</b> · 재는 것: <b>' + esc(M.METRICS[metricNow()].name) + '</b>']);
            items.push(['ok', '같게 둘 것(통제 변인): ' + M.KEYS.filter(k => k !== p.change).map(k => esc(V[k].name) + ' ' + esc(ctl.ref ? M.valLabel(k, ctl.ref[k]) : '')).join(' · ')]);
        }
        if (ctl.mixed.length) items.push(['bad', '⚠ 함께 바뀐 회차 ' + ctl.mixed.length + '개 (' + esc(ctl.others.join('·')) + ') — 견주기에서 뺐어요']);
        else if (runs.length) items.push(['ok', '✅ 바꿀 것 말고 달라진 조건이 없어요']);
        if (p.change) {
            if (ctl.levels.length < 2) items.push(['warn', '📏 조건 하나만 쟀어요 — ② 조건으로도 재요']);
            else items.push([Math.min(...ns) >= 3 ? 'ok' : 'warn', '↕ 조건마다 ' + ctl.levels.map(l => esc(l.label) + ' ' + l.runs.length + '번').join(', ') + (Math.min(...ns) >= 3 ? ' ✅' : ' — 3번씩 재면 흔들림을 알 수 있어요')]);
        }
        $('ctrlList').innerHTML = items.map(([k, t]) => '<li class="' + k + '">' + t + '</li>').join('');
        $('groupBody').innerHTML = gs.length ? gs.map(g => {
            const st = x => x ? fmt(x.mean) + ' (↕ ' + fmt(x.range) + ')' : '–';
            const mix = ctl.mixed.some(m => g.runs.includes(m.run));
            return '<tr' + (mix ? ' class="vr-mixed"' : '') + '><td class="vr-cl">' + esc(g.label) + (mix ? ' ⚠' : '') + '</td><td>' + g.runs.length + '</td><td>' + st(g.wait) + ' s</td><td>' + st(g.h) + (g.h ? ' m' : '') + '</td></tr>';
        }).join('') : '<tr><td colspan="4" class="note">회차를 저장하면 같은 조건끼리 묶여요.</td></tr>';
        // 판정
        $('selMetric').value = state.metric;
        const v = M.verdict(runs, p, metricNow());
        const badge = { support: ['ok', '✅ 자료는 가설을 지지해요'], reject: ['bad', '❌ 자료는 가설과 맞지 않아요 (기각)'], hold: ['warn', '🤔 아직 판정할 수 없어요'] }[v.verdict];
        const next = v.state === 'norep' ? '🔁 한 번만 잰 조건을 같은 조건으로 더 재요.' : v.state === 'unclear' && v.verdict === 'hold' ? '🔁 더 재거나 ①·② 값 차이를 크게 해 봐요.' : v.state === 'onelevel' ? '📏 ② 조건으로 재요.' : '';
        $('verdictBox').innerHTML = '<p class="vr-v ' + badge[0] + '" data-verdict="' + v.verdict + '">' + badge[1] + '</p><p>' + esc(M.verdictText(v)) + '</p>' + (next ? '<p class="note">' + next + '</p>' : '') +
            '<p class="note">보고서에는 이 판정을 그대로 옮기지 말고, <b>차이</b>와 <b>흔들림</b> 두 숫자를 들어 내 말로 써요.</p>';
        drawChart(ctl, metricNow());
        renderRubric();
        if (window.ReportAI && ReportAI.current && ReportAI.current.renderCompare) ReportAI.current.renderCompare();
    }
    function drawChart(ctl, metric) {
        if (!window.Chart) return;
        const lv = ctl.levels, pts = [], means = [];
        lv.forEach((l, i) => {
            l.runs.forEach((r, j) => { const y = M.metricOf(r, metric); if (isFinite(y)) pts.push({ x: i + (j - (l.runs.length - 1) / 2) * 0.06, y }); });
            const s = M.stat(l.runs.map(r => M.metricOf(r, metric)));
            if (s) means.push({ x: i, y: s.mean, min: s.min, max: s.max });
        });
        const data = {
            datasets: [
                { label: '회차', data: pts, backgroundColor: '#1565c0', pointRadius: 6 },
                { label: '평균', data: means, backgroundColor: '#ef6c00', pointStyle: 'rectRot', pointRadius: 10, showLine: true, borderColor: '#ef6c00' },
                { label: '↕ 범위', data: means.flatMap(m => [{ x: m.x, y: m.min }, { x: m.x, y: m.max }, { x: NaN, y: NaN }]), showLine: true, borderColor: 'rgba(239,108,0,.45)', borderWidth: 8, pointRadius: 0, spanGaps: false }
            ]
        };
        const labels = lv.map(l => l.label);
        const opts = {
            animation: false, maintainAspectRatio: false,
            scales: {
                x: { type: 'linear', min: -0.5, max: Math.max(1, lv.length) - 0.5, ticks: { stepSize: 1, callback: v => labels[v] || '' }, title: { display: true, text: ctl.change ? M.VARS[ctl.change].name : '바꿀 것' } },
                y: { title: { display: true, text: M.METRICS[metric].name + ' (' + M.METRICS[metric].unit + ')' } }
            },
            plugins: { legend: { position: 'bottom' } }
        };
        if (chart) { chart.data = data; chart.options = opts; chart.update(); }
        else chart = new Chart($('chart'), { type: 'scatter', data, options: opts });
    }

    // ---------- 7. 평가 기준 ----------
    function reportText() {
        const api = window.ReportAI && ReportAI.current, st = api && api.state ? api.state() : null, s = (st && st.sections) || {};
        return { verdict: s.verdict || '', conclusion: s.conclusion || '', analysis: s.analysis || '' };
    }
    function renderRubric() {
        const auto = M.autoCheck(allRuns(), plan(), reportText());
        $('rubricBody').innerHTML = M.RUBRIC.criteria.map(c => {
            const a = auto[c.key];
            return '<tr data-crit="' + c.key + '"><th>' + esc(c.name) + '<br><small>' + c.weight + '%</small></th>' +
                M.RUBRIC.levels.map(l => '<td' + (a && a.level === l ? ' class="vr-hit"' : '') + '>' + esc(c.desc[l]) + '</td>').join('') +
                '<td>' + (a ? '<b class="vr-lv lv-' + esc(a.level) + '">' + esc(a.level) + '</b><br><small>' + esc(a.why) + '</small>' : '<small>✍️ 보고서 글로 매겨요 (선생님)</small>') + '</td></tr>';
        }).join('');
    }

    function renderAll() { renderCond(); renderRuns(); renderResults(); }

    // ---------- CSV ----------
    const CSV_HEAD = 'no,water_mL,tablet,temp_C,piece,clay_g,t_wait_s,t_flight_s,h_m';
    function toCsv() {
        return '﻿' + CSV_HEAD + '\n' + state.runs.map(r => { const c = M.cleanCond(r.cond); return [r.no, c.water, c.tablet, c.temp, c.piece, c.mass, r.tWait, r.tFlight == null ? '' : r.tFlight, r.tFlight ? M.height(r.tFlight) : ''].join(','); }).join('\n') + '\n';
    }
    function fromCsv(text) {
        const lines = String(text || '').replace(/^﻿/, '').split(/\r?\n/).filter(Boolean);
        if (!lines.length || lines[0].indexOf('water_mL') < 0) return 0;
        let n = 0;
        lines.slice(1).forEach(l => {
            const f = l.split(',');
            if (f.length < 8 || !isFinite(Number(f[6]))) return;
            state.runs.push({ no: state.nextNo++, cond: M.cleanCond({ water: f[1], tablet: f[2], temp: f[3], piece: f[4], mass: f[5] }), tWait: Number(f[6]), tFlight: f[7] === '' ? null : Number(f[7]), how: 'csv', at: Date.now() + n });
            n++;
        });
        return n;
    }

    // ---------- 보고서 · 변인 카드 ----------
    const VARS = {
        vars: M.KEYS.map(k => ({ key: k, name: M.VARS[k].name })),
        choose: M.KEYS.slice(),
        measure: { '': '발사까지 걸린 시간 t_발사 (s) · 최고 높이 h (m)', mass: '최고 높이 h (m) — 뜬 시간으로', water: '발사까지 걸린 시간 t_발사 (s) · 최고 높이 h (m)', tablet: '발사까지 걸린 시간 t_발사 (s)', temp: '발사까지 걸린 시간 t_발사 (s)', piece: '발사까지 걸린 시간 t_발사 (s)' },
        predictQ: '{var}을(를) ①에서 ②로 바꾸면 발사 시간이나 높이는 어떻게 될까요?',
        predict: Object.keys(M.PREDICT).map(k => ({ key: k, label: M.PREDICT[k].label })),
        planHint: { water: ['예: 5 mL', '예: 15 mL'], tablet: ['예: ¼ 알', '예: ½ 알'], temp: ['예: 20 °C', '예: 40 °C'], piece: ['예: 통째로', '예: 4조각'], mass: ['예: 0 g', '예: 6 g'] },
        result: o => {
            const v = M.verdict(allRuns(), o, metricNow());
            // 차이가 흔들림 안이면 '예상과 달라요' 가 아니라 '아직 말할 수 없어요' (가상 수업 7조)
            const hold = v.state === 'unclear';
            return { dir: hold ? 'unknown' : M.resultDir(v), text: esc(M.verdictText(v)) + ' <b>→ ' + esc(M.VERDICT_NAMES[v.verdict]) + '</b>' +
                (hold ? '<br>🤔 차이가 흔들림 안이라 예상이 맞았는지 <b>아직 말할 수 없어요</b> — 반복을 늘리거나 ①·② 값 차이를 크게 해 봐요.' : '') };
        }
    };

    // ---------- 시작 ----------
    loadState();
    bindCond();
    $('btnTap').addEventListener('click', tap);
    $('btnSave').addEventListener('click', saveTimer);
    $('btnReset').addEventListener('click', resetTimer);
    document.addEventListener('keydown', e => {
        if (e.code !== 'Space' || e.repeat) return;
        const panel = document.querySelector('.step-panel[data-step="data"]');
        if (!panel || panel.hidden || /INPUT|TEXTAREA|SELECT|BUTTON/.test((document.activeElement || {}).tagName || '')) return;
        e.preventDefault(); tap();
    });
    $('btnManual').addEventListener('click', () => {
        const w = Number($('inWait').value), f = Number($('inFlight').value);
        if (!(w > 0)) { $('inWait').focus(); return; }
        addRun(w, f, 'video'); $('inWait').value = ''; $('inFlight').value = '';
    });
    $('btnSim').addEventListener('click', () => { const s = M.simulate(state.cond); addRun(s.tWait, s.tFlight, 'sim'); });
    $('runsBody').addEventListener('click', e => {
        const b = e.target.closest('[data-del]'); if (!b) return;
        const no = Number(b.dataset.del);
        state.runs = state.runs.filter(r => r.no !== no); delete state.sent['r' + no];
        saveState(); renderAll(); sendToTeacher();
    });
    document.addEventListener('click', e => { if (e.target && e.target.id === 'btnResend') sendToTeacher(true); });
    $('btnCsv').addEventListener('click', () => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([toCsv()], { type: 'text/csv' }));
        a.download = '발포비타민로켓.csv'; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
    $('btnImportCsv').addEventListener('click', () => $('inCsvFile').click());
    $('inCsvFile').addEventListener('change', e => {
        const f = e.target.files && e.target.files[0]; if (!f) return;
        const rd = new FileReader();
        rd.onload = () => { const n = fromCsv(rd.result); if (n) { saveState(); renderAll(); sendToTeacher(); } else alert('이 실험의 CSV 가 아니에요.'); };
        rd.readAsText(f); e.target.value = '';
    });
    $('selMetric').addEventListener('change', e => { state.metric = e.target.value; saveState(); renderResults(); });
    document.addEventListener('report-ai-vars', () => renderAll());
    document.addEventListener('input', e => { if (e.target && e.target.closest && e.target.closest('#report-ai, [data-rai-slot]')) { clearTimeout(renderRubric._t); renderRubric._t = setTimeout(renderRubric, 400); } });

    if (window.ClassShare) {
        share = ClassShare.init({
            exp: 'vrocket',
            barMount: '#class-bar-mount',
            shareMount: '#share-mount',
            csvHint: '5-3 저장한 회차 → ⬇ CSV',
            autoSendOnSave: IN_CLASS,
            store: { load: () => state.share, save: o => { state.share = o; saveState(); } },
            getItems: () => M.buildItems(state.runs, plan()),
            onIncoming: items => {
                const r = M.applyIncoming(state.ext, items);
                if (r.changed) { state.ext = r.ext; saveState(); renderAll(); }
                return r.changed;
            },
            getStep: () => curStep,
            getPoints: () => state.runs.length,
            pollWhen: () => true,
            incomingCount: () => Object.keys(state.ext || {}).length,
            clearIncoming: () => { state.ext = {}; saveState(); renderAll(); }
        });
    }
    if (window.LabUI) {
        LabUI.initSteps({ key: 'vrocket', flows: true, defaultFlow: 'hd', onShow: s => { curStep = s; if (s === 'result' || s === 'conclusion') renderResults(); if (s === 'data') renderCond(); } });
        if (LabUI.autoSubtabs) LabUI.autoSubtabs();
    }
    if (window.ReportAI) {
        ReportAI.init({
            exp: 'vrocket',
            mount: '#report-ai',
            contextFrom: '#ctrlList, #groupBody, #verdictBox',
            sections: [
                { key: 'problem', name: '우리 생각', step: 'purpose', inline: true, hint: '무엇을 바꾸면 발사 시간·높이가 어떻게 달라질까? "○○을 늘리면 …할 것이다, 왜냐하면 …" 으로 한두 줄.' },
                { key: 'theory', hint: '기체 발생(반응 빠르기)·압력과 빈 공간·작용 반작용, h = g t²/8 을 내 말로 정리해요.' },
                { key: 'design', name: '변인·예상', step: 'procedure', inline: true, vars: VARS, hint: '바꿀 것은 하나만, ① → ② 값과 예상을 먼저 정해요.' },
                { key: 'method', hint: '같게 둔 조건, 반복 횟수, 시간 재는 방법(누가 언제 누르는지)을 적어요.' },
                { key: 'analysis', asks: ['①·② 평균과 ↕ 흔들림(범위)은 각각 얼마인가요?', '차이가 흔들림보다 큰가요? 그래서 무엇을 말할 수 있나요?', '⚠ 함께 바뀐 회차가 있었다면 왜 뺐나요?'] },
                { key: 'conclusion', asks: ['가설은 지지·기각·판단 보류 중 무엇인가요? 숫자 근거는?', '그 결과를 기체·압력·반응 빠르기로 어떻게 설명하나요?', '시간 재기의 한계(반응 시간 등)와 개선 방법은?'] }
            ],
            hdSections: [
                { key: 'problem', hint: '관찰에서 실험으로 답할 수 있는 탐구 문제 한 줄 — 예: "물의 양은 발사 시간에 영향을 줄까?"' },
                { key: 'hypothesis', hint: '"(바꿀 것)을 ①→② 로 바꾸면 (잴 것)이 ~할 것이다. 왜냐하면 ~" — 재서 확인할 수 있게, 까닭은 기체·압력·반응 빠르기로.' },
                { key: 'design', vars: VARS, hint: '독립(바꿀 것 하나)·종속(잴 것)·통제(같게 둘 것) 변인, ① → ② 값, 반복 횟수, 예상을 정해요.' },
                { key: 'analysis', name: '자료 해석', hint: '①·② 평균, ↕ 흔들림, 차이를 숫자로. 차이가 흔들림보다 큰지 판단해요.', asks: ['①·② 평균과 ↕ 흔들림(범위)은 각각 얼마인가요?', '차이가 흔들림보다 큰가요?', '⚠ 함께 바뀐 회차를 어떻게 다뤘나요?'] },
                { key: 'verdict', asks: ['가설은 지지·기각·판단하기 어려움 중 무엇인가요? 차이와 흔들림 두 숫자로 근거를 대요.', '시간 재기의 한계(반응 시간·뚜껑 상태·물 온도 변화)와 줄이는 방법은?'] }
            ]
        });
    }
    renderTimer();
    renderAll();
    window.__vrocket = { state, allRuns, plan, renderAll, toCsv, fromCsv, tap, saveTimer, addRun };
})();
