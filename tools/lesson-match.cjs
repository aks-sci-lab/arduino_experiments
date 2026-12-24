#!/usr/bin/env node
// 화면 맞춤 점검 도구 (2026-12-23 선생님 '여전히 안맞아', '이런 문제가 발생하지 않게 원인을 찾고 검증 수단을 만들어')
//
// 설명 장이 있는 실험을 모두, 첫 장부터 끝 장까지 한 장씩 넘기며(▶ · 풀이 열기 · 다음 단계 열기)
//   📺 전자칠판 · 그 옆 학생 화면(발표 보기 ⇔ 나란히) · 💻 학생 노트북 · 📱 학생 폰에 '눈에 보이는 것'이 서로 맞는지 잰다.
// 재는 것은 사이트의 🔍 수업 흐름 점검(projects/lesson-flow.html, js/lesson-flow.js)이 한다 — 이 도구는 그 화면을 실험마다 끝까지 넘기고 결과를 모을 뿐이다
//   (점검 규칙이 한 곳에만 있게. 약속은 docs/ui-rules.md '화면 맞춤').
// 걸린 장은 tests/lesson-match.known.json(지금 걸리는 장 기록)과 견준다: 기록에 없는 장이 걸리거나, 기록에 있는데 이제 안 걸리면 PR 자동 시험이 실패한다
//   (tests/lesson-match-*-ui.test.cjs). 고쳐서 안 걸리게 됐으면 --write 로 기록에서 지운다. 새로 걸린 것을 기록에 넣으려면 까닭을 적어야 한다(--accept).
//
// 쓰는 법
//   node tools/lesson-match.cjs                          # 모든 실험을 재서 걸린 장을 보여 주고 기록과 견줌 (다르면 실패)
//   node tools/lesson-match.cjs --only 'training|planck' # 실험 이름(정규식)
//   node tools/lesson-match.cjs --shots <폴더>           # 걸음마다 화면 사진 + 한눈에 보는 index.html (걸린 걸음만: --flagged)
//   node tools/lesson-match.cjs --no-fresh               # '새로 들어온 화면' 점검을 건너뜀 (빨리 볼 때. 기록과 견줄 때 그 규칙은 빼고 견줌)
//       새로 들어온 화면 = 지금 새로 들어온(새로 고침한) 학생 화면이 계속 따라온 화면과 같은지 — 응답 장마다 · 단계마다 첫 👀 장 · 첫 ✍️ 장에서 봄
//   node tools/lesson-match.cjs --back                   # 끝까지 간 뒤 뒤로 넘기며 앞으로 갈 때와 같은 화면인지도 봄 (보여 주기만 — 학생 화면은 뒤로는 따라오지 않기로 되어 있음)
//   node tools/lesson-match.cjs --cap 5000               # 안 맞는 화면을 '걸림'으로 보기 전에 기다리는 시간(ms, 기본 3000)
//   node tools/lesson-match.cjs --verbose                # 걸음마다 한 줄 (어디서 오래 걸리는지 볼 때)
//   node tools/lesson-match.cjs --json <파일>            # 걸음마다 읽은 값 전체
//   node tools/lesson-match.cjs --write                  # 이제 안 걸리는 장을 기록에서 지움
//   node tools/lesson-match.cjs --write --accept '<까닭>'  # 새로 걸린 장도 기록에 넣음 (까닭이 기록에 남음 — 사용자가 그대로 두기로 한 것일 때만)
//                                 --accept 'side=<까닭>'  #   규칙마다 까닭을 달리 적을 때: '규칙,규칙=까닭' 을 여러 번
//   node tools/lesson-match.cjs --site https://aks-sci-lab.web.app   # 저장소 파일 대신 실제 사이트의 점검 화면으로 (배포 뒤 확인. 로그인 없이 예시 수업으로 돎)
// 저장소 파일만 읽는다(가짜 주소 https://lab.test). 모든 자료는 그 탭의 메모리(개발자 모드)에만 있고 진짜 저장소에는 가지 않는다.
'use strict';
const fs = require('node:fs'), path = require('node:path');
const REPO = path.join(__dirname, '..');
const CC = require(path.join(REPO, 'js/class-cloud.js'));
const ORIGIN = 'https://lab.test';
const KNOWN = path.join(REPO, 'tests/lesson-match.known.json');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.cjs': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };
// 규칙 이름 (js/lesson-flow.js judge 의 id). '참고'(폰 스크롤)는 걸림이 아니라 여기 없음
//  fresh 는 이 도구가 재는 것: 지금 새로 들어온(새로 고침한) 학생 화면이 계속 따라온 화면과 같은지
const RULES = { same: '같은 단계', lock: '잠긴 단계', resp: '응답 칸', over: '글 넘침', link: '앞 장과 이어짐', look: '앞을 볼 때', side: '옆 학생 화면', place: '말하는 자리', visit: '체험 수업', fresh: '새로 들어온 화면' };
const DEV = { laptop: '노트북', phone: '폰', side: '옆 학생 화면' };
const VIEW = { width: 1920, height: 1080 };

// 설명 장이 있는 실험: js/lesson-content/<실험>.js — 새 수업 자료를 만들면 저절로 점검 대상이 됨
function lessons() {
    return fs.readdirSync(path.join(REPO, 'js/lesson-content')).filter(f => /^[a-z0-9]+\.js$/.test(f)).map(f => f.replace(/\.js$/, '')).filter(e => CC.EXPS[e]).sort();
}
// 시험 파일 여럿이 나눠 맡는 묶음 (i = 0 … n-1): 묶음마다 걸리는 시간이 비슷하게 — 장이 많은 실험부터 가장 가벼운 묶음에 넣음
function part(i, n) {
    const size = e => (fs.readFileSync(path.join(REPO, 'js/lesson-content', e + '.js'), 'utf8').match(/\bkind:/g) || []).length;   // 장 수 어림
    const bins = Array.from({ length: n }, () => ({ w: 0, list: [] }));
    lessons().map(e => ({ e, w: size(e) })).sort((a, b) => b.w - a.w || (a.e < b.e ? -1 : 1)).forEach(x => { const b = bins.slice().sort((p, q) => p.w - q.w || bins.indexOf(p) - bins.indexOf(q))[0]; b.w += x.w; b.list.push(x.e); });
    return bins[i].list.sort();
}

async function open(browser, exp, opts) {
    opts = opts || {};
    const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: opts.scale || 1, locale: 'ko-KR' });
    const site = opts.site ? String(opts.site).replace(/\/+$/, '') : '';
    if (site) {
        // 실제 사이트: 사이트 파일과 글꼴 · 공용 라이브러리만 받고, 로그인 · 저장소 쪽은 막음 (점검 화면은 개발자 모드라 원래 부르지 않음)
        await ctx.route(/googleapis\.com|accounts\.google\.com|firebaseio\.com|firebaseapp\.com|google-analytics\.com/, r => r.abort());
    } else {
        await ctx.route('**/*', route => {
            const u = new URL(route.request().url());
            if (u.origin !== ORIGIN) return route.fulfill({ contentType: 'application/javascript', body: '' });
            const file = path.join(REPO, decodeURIComponent(u.pathname));
            if (!file.startsWith(REPO) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: '' });
            return route.fulfill({ contentType: TYPES[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
        });
    }
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', e => errors.push(String(e && e.message || e).slice(0, 300)));
    page.on('dialog', d => d.dismiss().catch(() => {}));
    await page.goto((site || ORIGIN) + '/projects/lesson-flow.html#exp=' + exp);
    // 세 화면이 열리고 첫 장을 읽을 때까지. 점검 화면이 못 여는 실험(예시 수업 없음 등)은 그 까닭을 그대로 알림
    try {
        await page.waitForFunction(() => window.LessonFlow && LessonFlow.state && LessonFlow.state.ready && LessonFlow.state.cur >= 0, null, { timeout: opts.timeout || 60000 });
    } catch (e) {
        const why = await page.evaluate(() => (document.getElementById('lfCount') || {}).textContent || '').catch(() => '');
        await ctx.close();
        throw new Error(exp + ': 점검 화면을 열지 못했어요 — ' + (why || e.message));
    }
    // 화면 맞춤 점검이 들어가기 전의 사이트(예전 수업 흐름 점검)는 걸음마다 읽은 값을 남기지 않아 이 도구로 잴 수 없음
    if (!await page.evaluate(() => !!(LessonFlow.state.log && LessonFlow.fresh && LessonFlow.checkNow))) {
        await ctx.close();
        throw new Error(exp + ': 이 사이트의 수업 흐름 점검은 예전 판이라 잴 수 없어요 — 화면 맞춤 점검(js/lesson-flow.js)이 배포된 뒤에 쓰세요' + (site ? ' (' + site + ')' : ''));
    }
    // 이미 기록해 둔 걸림(opts.known = 기록의 그 실험 줄들)은 기다리지 않고 바로 읽게 알려 줌 — 기록에 없는 걸림은 끝까지(cap) 기다려도 안 맞을 때만 걸림
    await page.evaluate(o => {
        const st = LessonFlow.state, m = {};
        st.slides.forEach((x, k) => (o.rows || []).forEach(r => { if (r.gate === x.gate && r.title === LessonFlow.plain(x.slide.title)) { m[k] = m[k] || {}; m[k][r.rule] = true; } }));
        st.known = m; st.capMs = o.cap || 0;
    }, { rows: opts.known || [], cap: opts.cap || 0 });
    return { ctx, page, errors };
}

const busyDone = page => page.waitForFunction(() => !LessonFlow.state.busy, null, { timeout: 30000 });
// 학생 화면 하나를 견줄 때 보는 값 (눈에 보이는 상태)
const sigOf = s => s && ({ ready: !!s.ready, step: s.step || '', band: s.band || '', quiet: !!s.quiet, card: !!(s.resp && s.resp.shown), q: s.resp && s.resp.q || '', tabs: (s.tabs || []).join('|'), hid: (s.hid || []).slice().sort().join('|'), screen: s.screen || '' });
const WORD = { ready: '수업에 들어옴', step: '단계', band: '맨 위 안내', quiet: '비었는지', card: '답 칸', q: '답 칸 물음', tabs: '작은 탭', hid: '가려진 답', screen: '화면' };
function sigDiff(a, b) {
    if (!a || !b) return a || b ? ['화면 없음'] : [];
    return Object.keys(a).filter(k => a[k] !== b[k]).map(k => WORD[k] + ' ' + JSON.stringify(a[k]) + ' → ' + JSON.stringify(b[k]));
}
const raw = (page, maxMs) => page.evaluate(ms => LessonFlow.snapshot(ms).then(sn => sn && { k: sn.idx, reveal: !!sn.L.reveal, students: sn.S, side: sn.side || null }), maxMs || 0);

// 지금 새로 들어온(새로 고침한) 학생 화면이, 계속 따라온 화면과 같은 화면이 되는지 (폰이 잠겼다 켜지거나 늦게 들어온 학생이 다른 화면을 보면 안 됨)
//  점검 화면이 같은 주소를 화면 밖 틀에 새로 열어 읽는다(LessonFlow.fresh) — 점검 중인 학생 화면은 건드리지 않음
//  quick: 이미 기록해 둔 걸림을 다시 볼 때만 — 수업에 들어온 뒤 그 시간 동안 다른 채 그대로면 더 기다리지 않음 (기록에 없는 장은 끝까지 기다려도 다를 때만 걸림)
async function freshCheck(page, cap, quick) {
    const r = await page.evaluate(o => LessonFlow.fresh(o.cap, o.quick), { cap: cap || 0, quick: quick || 0 });
    const out = [];
    (r.live || []).forEach((s, i) => { const d = sigDiff(sigOf(s), sigOf((r.fresh || [])[i])); if (d.length) out.push({ dev: s.dev, diff: d }); });
    return out;
}

// 한 실험을 처음부터 끝까지
async function runExp(browser, exp, opts) {
    opts = opts || {};
    const t0 = Date.now(), { ctx, page, errors } = await open(browser, exp, opts);
    const shots = [], freshDiffs = [], backs = [], seenKind = {};
    let freshN = 0;
    const dir = opts.shots ? path.join(opts.shots, exp) : '';
    if (dir) fs.mkdirSync(dir, { recursive: true });
    const knownFresh = await page.evaluate(() => { const k = LessonFlow.state.known || {}, o = {}; Object.keys(k).forEach(i => { if (k[i].fresh) o[i] = true; }); return o; });
    const meta = () => page.evaluate(() => { const s = LessonFlow.state, l = s.log[s.log.length - 1]; return { n: s.log.length, sum: !!s.sum, k: l ? l.k : -1, reveal: !!(l && l.reveal), mode: l ? l.mode : '', resp: !!(l && l.resp), bad: l ? l.bad.length : 0 }; });
    const shot = async m => {
        if (!dir || (opts.flagged && !m.bad)) return;
        const f = String(m.n).padStart(2, '0') + '-' + (m.k + 1) + '장' + (m.reveal ? '-풀이' : '') + '.jpg';
        await page.screenshot({ path: path.join(dir, f), type: 'jpeg', quality: 62 });
        shots.push({ step: m.n, file: exp + '/' + f });
    };
    try {
        let m = await meta();
        await shot(m);
        for (let guard = 0; guard < 400; guard++) {
            // 새로 들어온 화면 점검: 응답 장에 도착할 때마다 · 응답 장 풀이를 연 뒤(실험마다 처음 한 번) · 단계마다 처음 만나는 👀 장과 ✍️ 장
            if (opts.fresh !== false) {
                const gate = await page.evaluate(k => (LessonFlow.state.slides[k] || {}).gate, m.k);
                const kind = m.resp ? (m.reveal ? 'resp-reveal' : 'resp#' + m.k) : gate + '|' + m.mode, first = !seenKind[kind];
                seenKind[kind] = true;
                if (first && !(m.reveal && !m.resp)) {
                    freshN++;
                    const d = await freshCheck(page, (opts.cap || 0) * 2, knownFresh[m.k] ? 1500 : 0);
                    if (d.length) freshDiffs.push({ k: m.k, reveal: m.reveal, diff: d });
                    if (opts.verbose) console.log('    새로 연 화면' + (d.length ? ' → 달라짐: ' + d.map(x => (DEV[x.dev] || x.dev) + ': ' + x.diff.join(', ')).join(' / ') : ' → 같음') + ' · ' + ((Date.now() - t0) / 1000).toFixed(1) + '초');
                }
            }
            await page.evaluate(() => LessonFlow.stepOne(1));
            await busyDone(page);
            const now = await meta();
            if (now.sum || now.n === m.n) break;
            m = now;
            if (opts.verbose) console.log('  ' + exp + ' ' + (m.k + 1) + '장' + (m.reveal ? ' 풀이' : '') + ' · ' + (m.resp ? '응답 장' : m.mode === 'phone' ? '내 화면' : '앞 화면') + ' · 걸림 ' + m.bad + ' · ' + ((Date.now() - t0) / 1000).toFixed(1) + '초');
            await shot(m);
        }
        const out = await page.evaluate(() => {
            const s = LessonFlow.state;
            return {
                name: (document.getElementById('lfExp') || {}).textContent || '',
                slides: s.slides.map((x, k) => ({ n: k + 1, gate: x.gate, i: x.i, title: LessonFlow.plain(x.slide.title), mode: x.slide.mode === 'phone' ? 'phone' : 'look', resp: !!x.slide.resp, key: x.slide.key || '' })),
                steps: s.log,
                res: s.res.map(r => r ? r.filter(c => !c.ok).map(c => ({ id: c.id, text: c.text })) : null)
            };
        });
        // 뒤로 넘기기: 끝에서 첫 장까지 — 같은 장(같은 풀이 상태)을 앞으로 갈 때 본 화면과 견줌
        if (opts.back) {
            const fwd = {}; out.steps.forEach(l => { fwd[l.k + '|' + l.reveal] = l; });
            let at = '';
            for (let guard = 0; guard < 400; guard++) {
                // 학생 화면은 뒤로는 따라오지 않을 수 있음 → 오래 기다리지 않고(0.9초) 그때 보이는 대로 읽음
                await page.evaluate(() => LessonFlow.step(-1));
                const r = await raw(page, 900), f = r && fwd[r.k + '|' + r.reveal];
                if (!r || r.k + '|' + r.reveal === at) break;   // 더 뒤로 가지 않음 (첫 장)
                at = r.k + '|' + r.reveal;
                if (!f) continue;
                const d = [];
                (f.students || []).forEach((s, i) => { const x = sigDiff(sigOf(s), sigOf((r.students || [])[i])); if (x.length) d.push({ dev: s.dev, diff: x }); });
                const sd = sigDiff(sigOf(f.side), sigOf(r.side)); if (sd.length) d.push({ dev: 'side', diff: sd });
                if (d.length) backs.push({ k: r.k, reveal: r.reveal, diff: d });
            }
        }
        const flags = [];
        out.res.forEach((r, k) => (r || []).forEach(c => { if (RULES[c.id]) flags.push({ exp, n: k + 1, gate: out.slides[k].gate, title: out.slides[k].title, rule: c.id, text: c.text }); }));
        // 새로 연 화면이 달랐던 장 → 걸림 'fresh' (장마다 하나)
        freshDiffs.forEach(x => { if (!flags.some(f => f.n === x.k + 1 && f.rule === 'fresh')) flags.push({ exp, n: x.k + 1, gate: out.slides[x.k].gate, title: out.slides[x.k].title, rule: 'fresh', text: '지금 새로 들어온(새로 고침한) 학생 화면이 계속 따라온 화면과 달라요: ' + x.diff.map(d => DEV[d.dev] + ' ' + d.diff.join(', ')).join(' · ') + '.' }); });
        flags.sort((a, b) => a.n - b.n);
        const ms = out.steps.map(l => l.ms).filter(v => v != null).sort((a, b) => a - b);
        // 응답 장에서 답 칸 말고 다른 글도 함께 보이는 걸음 (약속은 아님 — 보여 주기만)
        const respBusy = out.steps.filter(l => l.resp && l.mode === 'phone' && (l.students || []).some(s => s.ready && !s.own && s.quiet === false)).map(l => l.k + 1);
        // 앞을 볼 때 학생 화면을 비우는 사이트인지 (화면을 스스로 그리는 행사형만 있는 실험은 알 수 없음 = null)
        const plainPage = out.steps.some(l => (l.students || []).some(s => s.ready && !s.own));
        return {
            exp, name: out.name.trim(), slides: out.slides, steps: out.steps, flags, errors, shots,
            lookBlank: plainPage ? out.steps.some(l => l.lookBlank) : null,
            unseen: out.res.map((r, k) => r ? 0 : k + 1).filter(Boolean),
            ms: ms.length ? { median: ms[Math.floor(ms.length / 2)], max: ms[ms.length - 1] } : null,
            respBusy: [...new Set(respBusy)], freshDiffs, freshN, backs, sec: Math.round((Date.now() - t0) / 1000)
        };
    } finally { await ctx.close(); }
}

async function runAll(opts) {
    opts = opts || {};
    const { chromium } = require('playwright');
    const list = (opts.exps || lessons()).filter(e => !opts.only || new RegExp(opts.only).test(e));
    const browser = opts.browser || await chromium.launch();
    const out = [];
    try {
        // 기록과 견주며 잴 때(opts.ledger): 기록해 둔 걸림은 기다리지 않고 읽어 빠르게 돎.
        //  '기록에는 있는데 이제 안 걸림'이 나오면 그 실험만 기록 없이(모두 끝까지 기다리며) 한 번 더 재서 그 결과를 씀 — 잠깐 맞아 보인 것을 '고쳐졌다'로 잘못 보지 않게
        for (const exp of list) {
            const rows = opts.ledger ? ((opts.ledger.exps || {})[exp] || []) : null;
            let r = await runExp(browser, exp, Object.assign({}, opts, { known: rows }));
            if (rows && rows.length && diffKnown([r], opts.ledger, opts.fresh === false ? ['fresh'] : []).gone.length) { r = await runExp(browser, exp, Object.assign({}, opts, { known: null })); r.again = true; }
            out.push(r);
            if (opts.log) opts.log(line(r));
        }
    } finally { if (!opts.browser) await browser.close(); }
    return out;
}
function line(r) {
    const by = {}; r.flags.forEach(f => { (by[f.n] = by[f.n] || []).push(RULES[f.rule]); });
    return r.exp.padEnd(12) + String(r.slides.length).padStart(3) + '장 ' + String(r.steps.length).padStart(3) + '걸음 ' + String(r.sec).padStart(3) + '초' +
        (r.ms ? ' · 한 걸음 ' + (r.ms.median / 1000).toFixed(2) + '초(가장 느림 ' + (r.ms.max / 1000).toFixed(2) + ')' : '') +
        ' · 걸린 장 ' + Object.keys(by).length + (Object.keys(by).length ? ' (' + Object.keys(by).map(n => n + '장 ' + by[n].join('+')).join(', ') + ')' : '') +
        (r.freshN ? ' · 새로 연 화면 ' + r.freshN + '번' : '') +
        (r.errors.length ? ' · 페이지 오류 ' + r.errors.length : '') + (r.unseen.length ? ' · 못 본 장 ' + r.unseen.join(',') : '') + (r.again ? ' · 다시 잼' : '');
}

// ---- 지금 걸리는 장 기록 (tests/lesson-match.known.json) ----
// { site: { lookBlank }, exps: { <실험>: [ { n(장 번호 — 참고), gate(단계), title(장 제목), rule(규칙 id), why(왜 아직 걸리는지) } ] } }
// 장을 가리키는 이름: 단계 + 제목 (앞에 장을 끼워 넣어도 그대로)
const refOf = f => f.gate + '|' + f.title;
function readKnown() { try { return JSON.parse(fs.readFileSync(KNOWN, 'utf8')); } catch (e) { return { site: {}, exps: {} }; } }
function knownSet(known, exps) {
    const set = new Map();
    Object.keys((known && known.exps) || {}).forEach(exp => { if (!exps || exps.indexOf(exp) >= 0) (known.exps[exp] || []).forEach(x => set.set(exp + '|' + x.gate + '|' + x.title + '|' + x.rule, Object.assign({ exp }, x))); });
    return set;
}
// 사이트가 앞을 볼 때 학생 화면을 비우는지: 잰 실험들의 답 (모두 같아야 함 — 다르면 'mixed')
function siteNow(results) {
    const v = [...new Set(results.map(r => r.lookBlank).filter(x => x != null))];
    return { lookBlank: v.length === 1 ? v[0] : v.length ? 'mixed' : null };
}
// 잰 결과와 기록 견주기 → added(기록에 없는데 걸림) · gone(기록에 있는데 이제 안 걸림) · site(사이트 성질이 기록과 달라짐: [{ key, was, now }])
function diffKnown(results, known, skip) {
    const exps = results.map(r => r.exp), old = knownSet(known, exps), now = new Map();
    (skip || []).forEach(rule => [...old.keys()].forEach(k => { if (old.get(k).rule === rule) old.delete(k); }));   // 재지 않은 규칙은 견주지 않음
    results.forEach(r => r.flags.forEach(f => now.set(r.exp + '|' + refOf(f) + '|' + f.rule, f)));
    const added = [...now.keys()].filter(k => !old.has(k)).map(k => now.get(k));
    const gone = [...old.keys()].filter(k => !now.has(k)).map(k => old.get(k));
    const sn = siteNow(results), was = !!((known && known.site) || {}).lookBlank, site = [];
    if (sn.lookBlank != null && sn.lookBlank !== was) site.push({ key: 'lookBlank', was, now: sn.lookBlank });
    return { added, gone, site };
}
const SITE_WORD = { lookBlank: '👀 앞 화면을 보는 장에서 학생 화면 비우기' };
const siteLine = x => SITE_WORD[x.key] + ': 기록은 ‘' + (x.was ? '비움' : '비우지 않음') + '’ 인데 지금은 ‘' + (x.now === 'mixed' ? '실험마다 다름' : x.now ? '비움' : '비우지 않음') + '’';
const flagLine = f => f.exp + ' ' + (f.n ? f.n + '장 ' : '') + '‘' + f.title + '’ · ' + (RULES[f.rule] || f.rule) + (f.text ? ': ' + f.text : '');
// 기록 다시 쓰기: 잰 실험의 것만 바꿈. 새로 걸린 것은 까닭(accept)이 있을 때만 넣음
//  accept = [{ rules: null(모든 규칙) | ['side', …], why }] — 앞에서부터 맞는 것
function writeKnown(results, known, accept) {
    const old = knownSet(known), exps = Object.assign({}, (known && known.exps) || {}), refused = [];
    const whyOf = f => { const a = (accept || []).filter(x => !x.rules || x.rules.indexOf(f.rule) >= 0)[0]; return a ? a.why : ''; };
    results.forEach(r => {
        const rows = [];
        r.flags.forEach(f => {
            const was = old.get(r.exp + '|' + refOf(f) + '|' + f.rule), why = (was && was.why) || whyOf(f);
            if (!was && !why) { refused.push(f); return; }
            rows.push({ n: f.n, gate: f.gate, title: f.title, rule: f.rule, why });
        });
        if (rows.length) exps[r.exp] = rows; else delete exps[r.exp];
    });
    const sorted = {}; Object.keys(exps).sort().forEach(k => { sorted[k] = exps[k]; });
    // 사이트 성질: 잰 값이 뚜렷할 때만 고쳐 씀 (실험마다 다르면 그대로 두고 실패로 알림)
    const sn = siteNow(results);
    const site = Object.assign({ lookBlank: false }, (known && known.site) || {}, typeof sn.lookBlank === 'boolean' ? { lookBlank: sn.lookBlank } : {});
    const 설명 = '화면 맞춤 점검(node tools/lesson-match.cjs)에서 지금 걸리는 장. 여기 없는 장이 걸리거나 여기 있는 장이 이제 안 걸리면 PR 자동 시험이 실패해요. ' +
        '고쳐서 안 걸리면 --write 로 지우고, 새로 걸린 것을 넣으려면 --write --accept \'까닭\' (사용자가 그대로 두기로 한 것일 때만). site 는 사이트 성질(앞을 볼 때 학생 화면을 비우는지)이에요.';
    // 한 줄에 걸림 하나 (PR 에서 바뀐 줄이 바로 보이게)
    let text = '{\n  "설명": ' + JSON.stringify(설명) + ',\n  "site": ' + JSON.stringify(site) + ',\n  "exps": {';
    text += Object.keys(sorted).map(k => '\n    ' + JSON.stringify(k) + ': [\n' + sorted[k].map(x => '      ' + JSON.stringify(x)).join(',\n') + '\n    ]').join(',');
    text += (Object.keys(sorted).length ? '\n  ' : '') + '}\n}\n';
    return { text, refused, mixed: sn.lookBlank === 'mixed' };
}

// ---- 화면 사진 한눈에 ----
function shotsIndex(results, dir) {
    const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    let h = '<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>화면 맞춤 점검 — 화면 사진</title>' +
        '<style>body{font-family:system-ui,sans-serif;margin:16px;background:#f4f6f8;color:#1c2733}h1{font-size:1.3rem}h2{font-size:1.1rem;margin:28px 0 8px}' +
        '.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(420px,1fr));gap:12px}figure{margin:0;background:#fff;border-radius:8px;padding:8px;border:2px solid transparent}' +
        'figure.bad{border-color:#c62828}img{width:100%;display:block;border-radius:4px}figcaption{font-size:.85rem;margin-top:6px;line-height:1.4}.w{color:#c62828;font-weight:700}small{color:#5b6b7a}</style></head><body>' +
        '<h1>화면 맞춤 점검 — 걸음마다 화면 사진</h1><p><small>사진 한 장 = 한 걸음. 왼쪽부터 📺 전자칠판(오른쪽 좁은 칸이 옆 학생 화면) · 💻 학생 노트북 · 📱 학생 폰, 맨 아래가 규칙 결과. 빨간 테두리는 걸린 걸음.</small></p>';
    results.forEach(r => {
        if (!r.shots.length) return;
        h += '<h2>' + esc(r.name || r.exp) + ' <small>' + r.slides.length + '장 · ' + r.steps.length + '걸음 · 걸린 장 ' + new Set(r.flags.map(f => f.n)).size + '</small></h2><div class="g">';
        r.shots.forEach(s => {
            const l = r.steps[s.step - 1], sl = l && r.slides[l.k];
            h += '<figure' + (l && l.bad.length ? ' class="bad"' : '') + '><a href="' + esc(s.file) + '"><img loading="lazy" src="' + esc(s.file) + '" alt=""></a><figcaption><b>' + (sl ? sl.n + '장' : '') + (l && l.reveal ? ' · 풀이' : '') + '</b> ' + esc(sl ? sl.title : '') +
                ' <small>' + (l ? (l.resp ? '응답 장' : l.mode === 'phone' ? '내 화면에서 하는 장' : '앞 화면을 보는 장') : '') + '</small>' +
                (l ? l.bad.map(b => '<br><span class="w">⚠ ' + esc(RULES[b.id] || b.id) + '</span> ' + esc(b.text)).join('') : '') + '</figcaption></figure>';
        });
        h += '</div>';
    });
    fs.writeFileSync(path.join(dir, 'index.html'), h + '</body></html>');
}

function parseArgs(argv) {
    const o = { only: '', shots: '', flagged: false, fresh: true, back: false, json: '', write: false, accept: [], site: '', scale: 1, cap: 0, verbose: false };
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a === '--only') o.only = argv[++i];
        else if (a === '--shots') o.shots = argv[++i];
        else if (a === '--flagged') o.flagged = true;
        else if (a === '--no-fresh') o.fresh = false;
        else if (a === '--back') o.back = true;
        else if (a === '--json') o.json = argv[++i];
        else if (a === '--write') o.write = true;
        else if (a === '--accept') {   // '까닭' 또는 '규칙,규칙=까닭' (여러 번 쓸 수 있음)
            const v = String(argv[++i] || ''), m = /^([a-z]+(?:,[a-z]+)*)=(.+)$/.exec(v);
            if (m && m[1].split(',').every(r => RULES[r])) o.accept.push({ rules: m[1].split(','), why: m[2].trim() }); else if (v.trim()) o.accept.push({ rules: null, why: v.trim() });
        }
        else if (a === '--site') o.site = argv[++i];
        else if (a === '--scale') o.scale = Number(argv[++i]) || 1;
        else if (a === '--cap') o.cap = Number(argv[++i]) || 0;
        else if (a === '--verbose') o.verbose = true;
        else throw new Error('모르는 옵션: ' + a);
    }
    return o;
}

async function main() {
    const o = parseArgs(process.argv.slice(2));
    const known = readKnown();
    // 기록을 다시 쓸 때는 기록 없이(모든 걸림을 끝까지 기다려 확인하며) 잼
    const res = await runAll(Object.assign({}, o, { ledger: o.write ? null : known, log: s => console.log(s) }));
    if (o.json) fs.writeFileSync(o.json, JSON.stringify(res, null, 1));
    if (o.shots) { shotsIndex(res, o.shots); console.log('\n화면 사진: ' + path.join(o.shots, 'index.html')); }
    const steps = res.reduce((a, r) => a + r.steps.length, 0), slides = res.reduce((a, r) => a + r.slides.length, 0);
    console.log('\n실험 ' + res.length + '개 · ' + slides + '장 · ' + steps + '걸음');
    const rb = res.filter(r => r.respBusy.length);
    if (rb.length) console.log('참고: 응답 장에서 답 칸 말고 그 단계의 다른 글도 함께 보이는 장 — ' + rb.map(r => r.exp + ' ' + r.respBusy.length + '장').join(', '));
    if (o.fresh !== false) console.log('새로 연 학생 화면을 견준 곳: ' + res.reduce((a, r) => a + (r.freshN || 0), 0) + '번');
    if (o.back) { const n = res.reduce((a, r) => a + r.backs.length, 0); console.log('\n뒤로 넘길 때 앞으로 갈 때와 달라진 걸음: ' + n); res.forEach(r => r.backs.forEach(x => console.log('  ' + r.exp + ' ' + (x.k + 1) + '장' + (x.reveal ? ' 풀이' : '') + ' · ' + x.diff.map(d => (DEV[d.dev] || d.dev) + ': ' + d.diff.join(', ')).join(' / ')))); }
    const bad = res.filter(r => r.errors.length || r.unseen.length);
    bad.forEach(r => console.log('✖ ' + r.exp + (r.errors.length ? ' 페이지 오류: ' + r.errors.join(' | ') : '') + (r.unseen.length ? ' 못 본 장: ' + r.unseen.join(',') : '')));
    const d = diffKnown(res, known, o.fresh === false ? ['fresh'] : []);
    if (o.write) {
        if (o.fresh === false) { console.log('✖ --write 는 --no-fresh 와 함께 쓸 수 없어요 (새로 들어온 화면 기록이 지워짐)'); process.exitCode = 1; return; }
        const w = writeKnown(res, known, o.accept);
        fs.writeFileSync(KNOWN, w.text);
        console.log('\n기록을 다시 썼어요: ' + path.relative(REPO, KNOWN) + ' (지운 것 ' + d.gone.length + ', 새로 넣은 것 ' + (d.added.length - w.refused.length) + ')');
        if (w.refused.length) { console.log('✖ 새로 걸린 장은 기록에 넣지 않았어요 — 고치거나, 사용자가 정한 것이면 --accept \'까닭\' 을 붙이세요:'); w.refused.forEach(f => console.log('  ' + flagLine(f))); }
        if (w.mixed) console.log('✖ ' + SITE_WORD.lookBlank + '가 실험마다 달라요 — 기록은 그대로 뒀어요.');
        process.exitCode = w.refused.length || bad.length || w.mixed ? 1 : 0;
        return;
    }
    if (d.added.length) { console.log('\n✖ 새로 걸린 장 ' + d.added.length + '개 (기록에 없음) — 고쳐야 해요:'); d.added.forEach(f => console.log('  ' + flagLine(f))); }
    if (d.gone.length) { console.log('\n✖ 기록에는 있는데 이제 안 걸리는 장 ' + d.gone.length + '개 — node tools/lesson-match.cjs --write 로 기록에서 지우세요:'); d.gone.forEach(f => console.log('  ' + flagLine(f))); }
    if (d.site.length) { console.log('\n✖ 사이트가 기록과 달라졌어요 — 일부러 바꾼 것이면 node tools/lesson-match.cjs --write 로 기록을 고치세요:'); d.site.forEach(x => console.log('  ' + siteLine(x))); }
    const kept = res.reduce((a, r) => a + r.flags.length, 0) - d.added.length;
    if (!d.added.length && !d.gone.length && !d.site.length) console.log('✔ 기록과 같아요' + (kept ? ' (알고 있는 걸림 ' + kept + '개: ' + path.relative(REPO, KNOWN) + ')' : ' — 걸린 장 없음'));
    process.exitCode = d.added.length || d.gone.length || d.site.length || bad.length ? 1 : 0;
}

module.exports = { RULES, KNOWN, lessons, part, open, runExp, runAll, line, readKnown, diffKnown, writeKnown, flagLine, siteLine, siteNow, shotsIndex, sigOf, sigDiff, parseArgs };
if (require.main === module) main().catch(e => { console.error(e && e.stack || e); process.exit(1); });
