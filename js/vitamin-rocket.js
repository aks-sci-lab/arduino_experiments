// 고등학교 발포 비타민 로켓 화면 (projects/vitamin-rocket.html) — 가설 검증 · 변인 통제 (계산은 js/vitamin-rocket-math.js)
// 화면 뼈대(머리 · 단계 탭 · 이전/다음 · 두 칸)는 실험 틀(js/kit/frame.js)이 그리고, 회차 목록 · 표 · 점검 · 그래프는 기본 블록(js/kit/blocks.js)을 씀 (리빌딩 3단계 시범 실험, 2026-12-21)
(function () {
    'use strict';
    const M = window.VRocketMath;
    const $ = id => document.getElementById(id);
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const fmt = (v, d) => M.fmt(v, d);
    const STORE_KEY = 'vrocket:v1';
    const IN_CLASS = !!new URLSearchParams(location.search).get('c');
    const STEPS = { water: [5, 20, 5], temp: [5, 50, 5], mass: [0, 20, 2] };   // [최소, 최대, 한 번에]

    const state = { cond: M.cleanCond({}), runs: [], ext: {}, share: null, sent: {}, nextNo: 1, metric: '', touched: false };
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
            state.touched = !!d.touched;
            state.nextNo = Math.max(Number(d.nextNo) || 1, ...state.runs.map(r => (r.no || 0) + 1), 1);
        } catch (e) { /* 처음 */ }
    }
    function saveState() {
        try { localStorage.setItem(STORE_KEY, JSON.stringify({ cond: state.cond, runs: state.runs, ext: state.ext, share: state.share, sent: state.sent, nextNo: state.nextNo, metric: state.metric, touched: state.touched })); } catch (e) { /* 사생활 보호 모드 */ }
    }
    // 내 회차 + 같은 조 다른 기기에서 받은 회차 (먼저 잰 순서)
    function allRuns() {
        const ext = Object.keys(state.ext || {}).map(k => Object.assign({ _ext: k }, state.ext[k]));
        return state.runs.concat(ext).sort((a, b) => (a.at || 0) - (b.at || 0));
    }
    // 실험 틀(맨 아래 '시작'에서 만듦)과 블록의 손잡이 — 틀이 만들어지기 전에는 null
    let lab = null;
    const part = key => { const b = lab && lab.block(key); return b ? b.part : null; };
    const rich = t => window.LabKit.rich(t);
    function plan() {
        const api = window.ReportAI && ReportAI.current;
        const o = api && api.vars ? api.vars() : null;
        if (!o) return {};
        // 가설연역에서는 ② 가설 글이 말하는 값(높이 · 발사 시간)도 함께 → 예상과 다르면 판정하지 않고 알림
        const st = api.state && api.state(), hyp = api.flow && api.flow() === 'hd' && st && st.sections ? st.sections.hypothesis : '';
        return Object.assign({}, o, { hypMetric: M.metricOfText(hyp) });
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
            $('planLine').innerHTML = '🔮 <b>4. 과정의 변인 카드</b>에서 바꿀 것 하나와 ① → ② 값을 먼저 정하기.';
        } else {
            const v1 = M.parsePlanVal(ch, p.val1), v2 = M.parsePlanVal(ch, p.val2), cur = state.cond[ch];
            const which = v1 != null && M.sameVal(ch, cur, v1) ? '①' : v2 != null && M.sameVal(ch, cur, v2) ? '②' : '';
            const ctl = M.control(M.measured(runs), ch);
            const lv = ctl.levels.find(l => M.sameVal(ch, l.value, cur));
            const off = v1 != null && v2 != null && !which;
            $('planLine').innerHTML = '🔓 바꿀 것: <b>' + esc(V[ch].name) + '</b> ' + esc(p.val1 || '①') + ' → ' + esc(p.val2 || '②') +
                ' · 나머지는 🔒 같게<br>지금 조건은 ' + (which ? '<b>' + which + '</b> ' : '') + '<b>' + esc(M.valLabel(ch, cur)) + '</b> — 이 조건으로 ' + (lv ? lv.runs.length : 0) + '번 잼' + ((lv ? lv.runs.length : 0) < 3 ? ' (3번 권장)' : ' ✅') +
                (off ? '<br><span class="vr-off">⚠ 변인 카드의 ① · ② 와 다른 값임 — ① ' + esc(M.valLabel(ch, v1)) + ' 또는 ② ' + esc(M.valLabel(ch, v2)) + ' 로 맞추기</span>' : '');
        }
        // ⚠ 바꿀 것 말고 달라진 것 (기준 = 처음 잰 회차)
        const w = $('condWarn');
        if (!runs.length) { w.hidden = true; return; }
        const ref = ch ? M.refCond(runs, ch) : M.cleanCond(runs[0].cond), d = M.condDiff(ref, state.cond).filter(k => k !== ch);
        const bad = ch ? d : (d.length >= 2 ? d : []);
        if (!bad.length) { w.hidden = true; return; }
        w.hidden = false;
        const badNames = bad.map(k => V[k].name).join(' · ');
        w.innerHTML = '⚠ <b>' + esc(badNames) + '</b>' + ReportAI.josa(badNames, '이', '가').slice(badNames.length) +
            ' 기준 조건(' + bad.map(k => esc(M.valLabel(k, ref[k]))).join(', ') + ')와 다름. ' + (ch ? '바꿀 것은 ' + esc(V[ch].name) + ' 하나만 — 이대로 저장하면 견주기에서 빠짐.' : '두 가지가 함께 바뀌면 원인을 가릴 수 없음.');
    }
    // 첫 회차를 재기 전이면 바꿀 것의 처음 값을 변인 카드의 ① 에 맞춤 (학생이 조건을 직접 만졌으면 그대로)
    function startFromPlan() {
        const p = plan(), v = p.change ? M.parsePlanVal(p.change, p.val1) : null;
        if (v == null || allRuns().length || state.touched) return;
        const lim = STEPS[p.change];
        if (lim ? v >= lim[0] && v <= lim[1] : p.change !== 'tablet' || [0.25, 0.5, 0.75, 1].includes(v)) state.cond = Object.assign(M.cleanCond({}), { [p.change]: v });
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
                state.touched = true;
                saveState(); renderCond();
            });
        });
    }

    // ---------- 5-2 ⏱ 초시계 ----------
    const tm = { phase: 'idle', t0: 0, tLaunch: 0, tLand: 0, raf: 0 };
    const now = () => performance.now() / 1000;
    const TAP_LABEL = { idle: '▶ 뚜껑 닫고 세움 (시작)', wait: '💥 발사! (날아오르는 순간)', fly: '⬇ 착지 (바닥에 닿는 순간)', done: '✅ 다 잼 — 💾 저장' };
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
            } else if (r && !r.ok) sendRun.err = r.error ? String(r.error) : '수업 참여(조·번호)를 먼저 고르기.';
            renderSent(); renderRuns();
            return r;
        }, () => { sendRun.busy = false; sendRun.err = '인터넷 연결을 확인하기.'; renderSent(); });
    }
    function isSent(r) { const s = state.sent['r' + r.no]; return !!(s && s.sig === runSig(r)); }
    function renderSent() {
        const el = $('sentLine'); if (!el) return;
        el.textContent = '';
        if (!IN_CLASS || !state.runs.length) return;
        const unsent = state.runs.filter(r => !isSent(r)).length;
        const say = (cls, sent, text) => { const sp = document.createElement('span'); if (cls) sp.className = cls; if (sent) sp.dataset.sent = sent; sp.textContent = text; el.appendChild(sp); };
        if (sendRun.busy) say('', '', '📤 보내는 중…');
        else if (!unsent) say('vr-ok', 'ok', '✅ 선생님께 보냄 · 내 회차 ' + state.runs.length + '개');
        else {
            say('vr-err', 'no', '⚠ 회차 ' + unsent + '개를 아직 못 보냄' + (sendRun.err ? ' — ' + sendRun.err : ''));
            const b = document.createElement('button'); b.type = 'button'; b.id = 'btnResend'; b.className = 'secondary'; b.textContent = '📤 다시 보내기'; el.appendChild(b);
        }
    }

    // ---------- 5-3 저장한 회차 (회차 목록 블록) ----------
    const mixedOf = () => { const ctl = M.control(allRuns(), plan().change); return { ctl, set: new Set(ctl.mixed.map(m => m.run)) }; };
    const runName = r => r._ext ? '📥 ' + (r.from || '조원') : r.no + '회차';
    function removeRuns(list) {
        const gone = list.filter(r => !r._ext), sent = {};
        gone.forEach(r => { if (state.sent['r' + r.no]) sent['r' + r.no] = state.sent['r' + r.no]; delete state.sent['r' + r.no]; });
        state.runs = state.runs.filter(r => gone.indexOf(r) < 0);
        saveState(); renderAll(); sendToTeacher();
        // ↶ 되돌리기: 지운 회차를 제자리(번호 순)에 되살리고 선생님께도 다시 보냄
        return () => {
            state.runs = state.runs.concat(gone).sort((a, b) => a.no - b.no);
            Object.assign(state.sent, sent);
            saveState(); renderAll(); sendToTeacher();
        };
    }
    const RUNS_BLOCK = {
        title: '5-3. 저장한 회차',
        empty: '아직 저장한 회차가 없음. ⏱ 으로 재고 💾 이 회차 저장을 누르기.',
        name: runName,
        card: r => {
            const ch = plan().change, c = M.cleanCond(r.cond), mixed = mixedOf();
            return { sub: ch ? M.valLabel(ch, c[ch]) : M.valLabel('water', c.water), value: fmt(r.tWait), unit: 's', flag: M.isSim(r) ? '🧪 연습용 값' : mixed.set.has(r) ? '⚠ 함께 바뀜' : '' };
        },
        detail: r => {
            const c = M.cleanCond(r.cond), ch = plan().change, mixed = mixedOf(), m = mixed.ctl.mixed.find(x => x.run === r);
            const rows = M.KEYS.map(k => [M.VARS[k].name + (k === ch ? ' (조작 변인)' : ''), M.valLabel(k, c[k])]);
            rows.push(['발사까지 걸린 시간', fmt(r.tWait) + ' s']);
            rows.push(['뜬 시간', r.tFlight ? fmt(r.tFlight) + ' s' : '–']);
            rows.push(['최고 높이 h', r.tFlight ? fmt(M.height(r.tFlight)) + ' m' : '–']);
            if (M.isSim(r)) rows.push(['🧪 연습용 값', '실제로 잰 값이 아님 — 판정 · 점검에서 뺌']);
            if (m) rows.push(['⚠ 함께 바뀜', m.names.join(' · ') + '도 바뀜 — 견주기에서 뺌']);
            if (r._ext) rows.push(['📥 받은 회차', r.from ? r.from + '에서 잼' : '조원 기기에서 잼']);
            return rows;
        },
        canDelete: r => !r._ext,
        onDelete: r => removeRuns([r]),
        onClear: () => removeRuns(state.runs.slice()),
        csv: {
            file: '발포비타민로켓',
            items: () => state.runs,
            columns: [
                { label: 'no', key: 'no' }, { label: 'water_mL', get: r => M.cleanCond(r.cond).water }, { label: 'tablet', get: r => M.cleanCond(r.cond).tablet },
                { label: 'temp_C', get: r => M.cleanCond(r.cond).temp }, { label: 'piece', get: r => M.cleanCond(r.cond).piece }, { label: 'clay_g', get: r => M.cleanCond(r.cond).mass },
                { label: 't_wait_s', key: 'tWait' }, { label: 't_flight_s', get: r => r.tFlight == null ? '' : r.tFlight }, { label: 'h_m', get: r => r.tFlight ? M.height(r.tFlight) : '' },
                { label: 'source', get: r => M.isSim(r) ? 'practice' : 'measured' }   // 연습용 값은 파일로 옮겨도 연습용으로 남게
            ],
            onImport: table => {
                const n = fromCsv(table);
                if (!n) return '이 실험의 CSV 가 아님.';
                saveState(); renderAll(); sendToTeacher();
                return n;
            }
        }
    };
    function renderRuns() {
        const list = part('runs');
        if (list) list.set(allRuns());
        renderSent();
    }

    // ---------- 6. 결과 ----------
    function metricNow() {
        const p = plan(), pr = M.PREDICT[p.predict];
        return state.metric || (pr && pr.metric) || M.defaultMetric(p.change);
    }
    // 조건 묶음을 바꿀 것의 작은 값부터 (같은 값끼리는 먼저 잰 순서)
    const ordered = (gs, change) => change ? gs.slice().sort((a, b) => M.levelRank(change, a.cond[change]) - M.levelRank(change, b.cond[change]) || a.no - b.no) : gs;
    function renderResults() {
        const all = allRuns(), runs = M.measured(all), nSim = all.length - runs.length, p = plan(), V = M.VARS;   // 연습용 값은 점검 · 판정에서 뺌
        const ctl = M.control(runs, p.change), gs = M.groups(all), ns = ctl.levels.map(l => l.runs.length);
        const items = [];
        if (!p.change) items.push({ state: 'bad', text: '바꿀 것을 아직 정하지 않음 — 4. 과정의 변인 카드' + (ctl.guess ? ' (자료로는 ' + V[ctl.guess].name + '만 바뀜)' : '') });
        else {
            items.push({ state: 'ok', text: rich('바꿀 것(조작 변인): **' + V[p.change].name + '** · 재는 것: **' + M.METRICS[metricNow()].name + '**') });
            items.push({ state: 'ok', text: '같게 둘 것(통제 변인): ' + M.KEYS.filter(k => k !== p.change).map(k => V[k].name + ' ' + (ctl.ref ? M.valLabel(k, ctl.ref[k]) : '')).join(' · ') });
        }
        if (ctl.mixed.length) items.push({ state: 'bad', text: '⚠ 함께 바뀐 회차 ' + ctl.mixed.length + '개 (' + ctl.others.join('·') + ') — 견주기에서 뺌' });
        else if (runs.length) items.push({ state: 'ok', text: '✅ 바꿀 것 말고 달라진 조건이 없음' });
        if (p.change) {
            if (!ctl.levels.length) items.push({ state: 'warn', text: '📏 아직 잰 조건이 없음 — ① 조건부터 재기' });
            else if (ctl.levels.length < 2) items.push({ state: 'warn', text: '📏 조건 하나만 잼 — ② 조건으로도 재기' });
            else items.push({ state: Math.min(...ns) >= 3 ? 'ok' : 'warn', text: '↕ 조건마다 ' + ctl.levels.map(l => l.label + ' ' + l.runs.length + '번').join(', ') + (Math.min(...ns) >= 3 ? ' ✅' : ' — 3번씩 재면 오차를 알 수 있음') });
        }
        if (nSim) items.push({ state: 'warn', text: '🧪 연습용 값 ' + nSim + '개는 점검 · 판정에서 뺌 (실제로 잰 값이 아님)' });
        if (part('control')) part('control').set(items);
        const st = (x, unit) => x ? fmt(x.mean) + unit + (x.n < 2 ? ' (한 번만 잼)' : ' (' + fmt(x.range) + unit + ')') : '–';
        const isMixed = g => ctl.mixed.some(m => g.runs.includes(m.run));
        if (part('means')) part('means').set({
            label: '조건별 평균과 오차', rows: ordered(gs, p.change), empty: '회차를 저장하면 같은 조건끼리 묶임.',
            columns: [
                { label: '조건', get: g => (g.sim ? '🧪 연습용 · ' : '') + g.label + (isMixed(g) ? ' ⚠' : ''), head: true },
                { label: '횟수', get: g => g.runs.length, num: true },
                { label: '발사까지 평균 (오차 범위)', get: g => st(g.wait, ' s'), num: true },
                { label: '높이 h 평균 (오차 범위)', get: g => st(g.h, ' m'), num: true }
            ],
            flag: g => isMixed(g) ? 'bad' : ''
        });
        // 판정
        $('selMetric').value = state.metric;
        const v = M.verdict(runs, p, metricNow());
        const badge = { support: ['ok', '✅ 자료는 가설을 지지함'], reject: ['bad', '❌ 자료는 가설과 맞지 않음 (기각)'], hold: ['warn', '🤔 아직 판정할 수 없음'] }[v.verdict];
        const next = v.lean ? '🔁 두 조건을 3번 이상씩 채워 재기.' : v.state === 'norep' ? '🔁 한 번만 잰 조건을 같은 조건으로 더 재기.' : v.state === 'unclear' && v.verdict === 'hold' ? '🔁 재는 방법을 점검하거나 ①·② 값 차이를 크게 해 보기.' : v.state === 'onelevel' ? '📏 ② 조건으로 재기.' : v.state === 'othermetric' ? '🔮 4. 과정의 변인 카드에서 예상을 다시 고르기.' : '';
        $('verdictBox').innerHTML = '<p class="vr-v ' + badge[0] + '" data-verdict="' + v.verdict + '">' + badge[1] + '</p><p>' + esc(M.verdictText(v)) + '</p>' + (next ? '<p class="note">' + next + '</p>' : '') +
            practiceLine(all, nSim, p) +
            '<p class="note">보고서에는 이 판정을 그대로 옮기지 말고, <b>차이</b>와 <b>오차</b> 두 숫자를 들어 내 말로 쓰기.</p>';
        drawChart(nSim ? M.control(all, p.change) : ctl, metricNow());
        renderRubric();
        if (window.ReportAI && ReportAI.current && ReportAI.current.renderCompare) ReportAI.current.renderCompare();
    }
    // 연습용 값까지 넣어 본 판정: 로켓 없이 화면을 익힐 때(교사 연수 등) 판정 도우미가 어떻게 말하는지 보는 줄. 위 판정 · 점검 · 선생님 화면에는 쓰지 않음
    function practiceLine(all, nSim, p) {
        if (!nSim) return '';
        const v = M.verdict(all, p, metricNow(), true);
        return '<div class="vr-prac" data-practice="' + v.verdict + '"><small>🧪 화면 연습용 (실제 자료 아님 — 보고서에 쓰지 않기): 연습용 값까지 넣어 보면 ' + esc(M.VERDICT_NAMES[v.verdict]) + '</small><br><small>' + esc(M.verdictText(v)) + '</small></div>';
    }
    function drawChart(ctl, metric) {
        const g = part('graph'); if (!g) return;
        const lv = ctl.levels, pts = [], sims = [], means = [], range = [];
        lv.forEach((l, i) => {
            l.runs.forEach((r, j) => { const y = M.metricOf(r, metric); if (isFinite(y)) (M.isSim(r) ? sims : pts).push({ x: i + (j - (l.runs.length - 1) / 2) * 0.06, y }); });
            const s = M.stat(M.measured(l.runs).map(r => M.metricOf(r, metric)));
            if (s) { means.push({ x: i, y: s.mean }); range.push({ x: i, y: s.min, gap: true }, { x: i, y: s.max }); }
        });
        const labels = lv.map(l => l.label), mt = M.METRICS[metric];
        g.draw({
            title: '조건별 ' + mt.name, file: '발포비타민로켓-그래프', empty: '회차를 저장하면 조건마다 점이 찍힘.',
            x: { label: ctl.change ? M.VARS[ctl.change].name : '바꿀 것', min: -0.5, max: Math.max(1, lv.length) - 0.5, ticks: lv.map((l, i) => i), fmt: v => labels[v] || '' },
            y: { label: mt.name + ' (' + mt.unit + ')' },
            series: [
                { label: '오차 범위', pts: range, color: 'rgba(239,108,0,.45)', width: 8, tip: false },
                { label: '회차', pts, line: false, dots: 5, color: '#1565c0' },
                { label: '평균', pts: means, dots: 7, color: '#ef6c00' }
            ].concat(sims.length ? [{ label: '🧪 연습용 값', pts: sims, line: false, dots: 4, color: '#9e9e9e' }] : []),
            legend: true
        });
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
            // 🤖 우리 조 칸은 기준 바로 옆 — 폰에서는 표가 화면보다 넓어 맨 끝 칸이 화면 밖에 있었음(2026-12-24)
            return '<tr data-crit="' + c.key + '"><th>' + esc(c.name) + '<br><small>' + c.weight + '%</small></th>' +
                '<td class="vr-auto">' + (a ? '<b class="vr-lv lv-' + esc(a.level) + '">' + esc(a.level) + '</b><br><small>' + esc(a.why) + '</small>' : '<small>✍️ 보고서 글로 매기기 (선생님)</small>') + '</td>' +
                M.RUBRIC.levels.map(l => '<td' + (a && a.level === l ? ' class="vr-hit"' : '') + '>' + esc(c.desc[l]) + '</td>').join('') + '</tr>';
        }).join('');
    }

    function renderAll() { renderCond(); renderRuns(); renderResults(); }

    // ---------- CSV ----------
    // CSV (회차 목록 블록의 ⋯ 더 보기) — 읽은 표를 회차로. 첫 줄 이름은 예전 파일과 같음
    function fromCsv(table) {
        if (!table || table.head.indexOf('water_mL') < 0) return 0;
        let n = 0;
        table.items.forEach(f => {
            if (f.t_wait_s === '' || f.t_wait_s == null || !isFinite(Number(f.t_wait_s))) return;
            state.runs.push({ no: state.nextNo++, cond: M.cleanCond({ water: f.water_mL, tablet: f.tablet, temp: f.temp_C, piece: f.piece, mass: f.clay_g }), tWait: Number(f.t_wait_s), tFlight: f.t_flight_s === '' || f.t_flight_s == null ? null : Number(f.t_flight_s), how: f.source === 'practice' ? 'sim' : 'csv', at: Date.now() + n });
            n++;
        });
        return n;
    }

    // ---------- 보고서 · 변인 카드 ----------
    const VARS = {
        vars: M.KEYS.map(k => ({ key: k, name: M.VARS[k].name })),
        choose: M.KEYS.slice(),
        measure: { '': '발사까지 걸린 시간 (s) · 최고 높이 h (m)', mass: '최고 높이 h (m) — 뜬 시간으로', water: '최고 높이 h (m) · 발사까지 걸린 시간 (s)', tablet: '발사까지 걸린 시간 (s)', temp: '발사까지 걸린 시간 (s)', piece: '발사까지 걸린 시간 (s)' },
        predictQ: '{var}을(를) ①에서 ②로 바꾸면 발사 시간이나 높이는 어떻게 될까?',
        predict: Object.keys(M.PREDICT).map(k => ({ key: k, label: M.PREDICT[k].label })),
        planHint: { water: ['예: 5 mL', '예: 15 mL'], tablet: ['예: ½ 알', '예: 1 알'], temp: ['예: 20 °C', '예: 40 °C'], piece: ['예: 통째로', '예: 4조각'], mass: ['예: 0 g', '예: 6 g'] },
        result: o => {
            const v = M.verdict(allRuns(), o, metricNow());
            // 차이가 오차 안이면 '예상과 달라요' 가 아니라 '아직 말할 수 없어요' (가상 수업 7조)
            const hold = v.state === 'unclear';
            return { dir: hold ? 'unknown' : M.resultDir(v), text: esc(M.verdictText(v)) + ' <b>→ ' + esc(M.VERDICT_NAMES[v.verdict]) + '</b>' +
                (hold ? '<br>🤔 차이가 오차 안이라 예상이 맞았는지 <b>아직 말할 수 없음</b> — 재는 방법을 점검하거나 ①·② 값 차이를 크게 해 보기.' : '') };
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
    document.addEventListener('click', e => { if (e.target && e.target.id === 'btnResend') sendToTeacher(true); });
    $('selMetric').addEventListener('change', e => { state.metric = e.target.value; saveState(); renderResults(); });
    document.addEventListener('report-ai-vars', () => { startFromPlan(); renderAll(); });
    document.addEventListener('input', e => { if (e.target && e.target.closest && e.target.closest('#report-ai, [data-rai-slot]')) { clearTimeout(renderRubric._t); renderRubric._t = setTimeout(renderResults, 400); } });

    // 틀이 수업 연결 → 단계 탭 → 보고서를 예전과 같은 순서로 붙임
    lab = LabKit.frame({
        exp: 'vrocket',
        steps: { flows: true, defaultFlow: 'hd', onShow: s => { curStep = s; if (share && share.stepChanged) share.stepChanged(); if (s === 'result' || s === 'conclusion') renderResults(); if (s === 'data') renderCond(); } },
        blocks: { runs: RUNS_BLOCK },
        share: {
            shareMount: '#share-mount',
            csvHint: '5-3 저장한 회차 → ⋯ 더 보기 → CSV',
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
        },
        report: {
            contextFrom: '[data-key="control"], [data-key="means"], #verdictBox',
            sections: [
                { key: 'problem', name: '나의 생각', step: 'purpose', inline: true, hint: '"물이 ○○ 쪽이 더 높이 올라갈 것이다, 왜냐하면 …"' },
                { key: 'theory', hint: '기체 발생(반응 속도)·압력과 빈 공간·작용 반작용, h = g t²/8 을 내 말로 정리하기.' },
                { key: 'design', name: '변인·예상', step: 'procedure', inline: true, vars: VARS, hint: '바꿀 것은 하나만, ① → ② 값과 예상을 먼저 정하기.' },
                { key: 'method', hint: '같게 둔 조건, 반복 횟수, 시간 재는 방법(누가 언제 누르는지)을 적기.' },
                { key: 'analysis', asks: ['①·② 평균과 오차 범위는 각각 얼마인가?', '차이가 오차보다 큰가? 그래서 무엇을 말할 수 있나?', '⚠ 함께 바뀐 회차가 있었다면 왜 뺐나?'] },
                { key: 'conclusion', asks: ['가설은 지지·기각·판단 보류 중 무엇인가? 숫자 근거는?', '그 결과를 기체·압력·반응 속도로 어떻게 설명하나?', '시간 재기의 한계(반응 시간 등)와 개선 방법은?'] }
            ],
            hdSections: [
                { key: 'problem', hint: '실험으로 답할 수 있게 한 줄로 — 예: "물의 양은 올라가는 높이에 영향을 줄까?"' },
                { key: 'hypothesis', hint: '"(바꿀 것)을 ①→② 로 바꾸면 (잴 것)이 ~할 것이다. 왜냐하면 ~" — 재서 확인할 수 있게, 까닭은 기체·압력·반응 속도로.' },
                { key: 'design', vars: VARS, hint: '조작(바꿀 것 하나)·종속(잴 것)·통제(같게 둘 것) 변인, ① → ② 값, 반복 횟수, 예상을 정하기.' },
                { key: 'analysis', name: '자료 해석', hint: '①·② 평균, 오차 범위, 차이를 숫자로. 차이가 오차보다 큰지 판단하기.', asks: ['①·② 평균과 오차 범위는 각각 얼마인가?', '차이가 오차보다 큰가?', '⚠ 함께 바뀐 회차를 어떻게 다뤘나?'] },
                { key: 'verdict', asks: ['가설은 지지·기각·판단 보류 중 무엇인가? 차이와 오차 두 숫자로 근거를 대기.', '시간 재기의 한계(반응 시간·뚜껑 상태·물 온도 변화)와 줄이는 방법은?'] }
            ]
        }
    });
    share = lab.share;
    // 보냄 표시는 머리 한 줄의 '보내기 상태' 자리에 (수업으로 들어온 화면에서만 글이 생김)
    { const sl = document.createElement('span'); sl.id = 'sentLine'; sl.setAttribute('role', 'status'); lab.slot('status').appendChild(sl); }
    renderTimer();
    startFromPlan();
    renderAll();
    window.__vrocket = { state, allRuns, plan, renderAll, fromCsv, tap, saveTimer, addRun, lab };
})();
