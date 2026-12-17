/* 메뉴·블록 조립형 새 실험 틀 — 계산 · 검증 · 안전 수식 · 3방향 병합 (브라우저·Node 공용)
   전역 이름: LabBlocksMath (설계: docs/lab-maker-design.md Step 2)
   - evalFormula(expr, vars): eval 없이 안전한 수학 계산기 (+ - * / ^, 괄호, 상수 pi·g, 함수 sin·cos·tan·abs·sqrt·log·ln·exp·min·max·round·pow)
   - BLOCK_KINDS / LAYOUTS / defaultSpec / validateSpec: 블록 실험 설계도(JSON) 모양과 검사
   - normalizeRun / calcDerived / repeatGroups: 모든 측정 블록이 함께 쓰는 표준 회차(runs) 계산과 같은 조건 반복 오차 판정
   - classifyMerge / applyAutoMerge: 원본 구버전(base) · 내 커스텀(local) · 원본 신버전(next)의 블록 단위 3방향 병합 분류 및 자동 반영 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.LabBlocksMath = factory();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    var SCHEMA_VERSION = 1;
    var LAYOUTS = {
        steps: { label: '7단계 (보고서 순서)', flows: true },
        hd: { label: '가설연역 (6단계)', flows: true },
        dash: { label: '한 화면 측정형', flows: false },
        event: { label: '행사형 (가족 체험)', flows: false }
    };
    var DEFAULT_MENUS = [
        { key: 'purpose', no: '1', label: '목적', devices: ['tablet', 'laptop'] },
        { key: 'theory', no: '2', label: '이론', devices: ['tablet', 'laptop', 'board'] },
        { key: 'materials', no: '3', label: '준비물', devices: ['tablet', 'laptop'] },
        { key: 'procedure', no: '4', label: '과정', devices: ['tablet', 'laptop'] },
        { key: 'data', no: '5', label: '데이터', devices: ['phone', 'tablet', 'laptop'] },
        { key: 'result', no: '6', label: '결과', devices: ['tablet', 'laptop'] },
        { key: 'conclusion', no: '7', label: '결론', devices: ['tablet', 'laptop'] }
    ];
    var BLOCK_KINDS = {
        intro: { name: '현상 안내 · 우리 생각', group: '도입', icon: '👀', desc: '처음 현상 그림·물음, 우리 생각 칸, 접히는 실험 목적', props: ['heading', 'body', 'ask', 'hint', 'goals[]'] },
        theory: { name: '이론 카드 (작은 탭)', group: '도입', icon: '📘', desc: '개념 카드·공식·발표용 풀이 가림', props: ['cards[{tab,title,body,ask,answerKey,formula,answer,bullets[]}]'] },
        list: { name: '목록 · 안전 체크', group: '도입', icon: '🧰', desc: '준비물·안전 확인·실험 순서 목록', props: ['heading', 'items[]', 'checkable', 'ordered'] },
        vars: { name: '변인 카드 · 예상', group: '설계', icon: '🔬', desc: '조작·종속·통제 변인과 예상 방향(골라야 다음)', props: ['heading'] },
        stopwatch: { name: '다단 초시계 측정', group: '측정', icon: '⏱️', desc: '시작·발사·착지 등 단계 누르기 초시계 + 조건 선택', props: ['heading', 'startLabel', 'hint', 'stages[{key,label,btn}]'] },
        tableInput: { name: '직접 표 입력', group: '측정', icon: '📝', desc: '조건과 측정값을 직접 적어 회차 저장 + 수식 자동 계산', props: ['heading'] },
        sensor: { name: '무선 센서 측정', group: '측정', icon: '📡', desc: 'Pico 2 W · 버니어 Go Direct · 사이언스큐브 무선 센서', props: ['heading', 'driver(pico|godirect|sciencecube)', 'mode', 'field', 'valueKey', 'unit', 'simBase', 'hint'] },
        phoneSensor: { name: '휴대폰 센서 측정', group: '측정', icon: '📱', desc: '움직임(가속도) · 기울기 · 마이크 소리 (+ 연습용 값)', props: ['heading', 'mode(motion|tilt|mic)', 'valueKey', 'unit', 'simBase', 'hint'] },
        runs: { name: '저장한 회차 · CSV', group: '분석', icon: '🗂️', desc: '옆으로 넘기는 회차 카드 줄(LabKit.runs)과 CSV 저장·불러오기', props: ['heading', 'valueKey', 'empty'] },
        chart: { name: '공통 그래프 · 추세선', group: '분석', icon: '📈', desc: 'LabChart 산점도·오차 막대·직선 맞춤·R²·펼치기', props: ['heading', 'xKey', 'yKey', 'fit(none|linear)', 'zero'] },
        repeatStats: { name: '반복 오차 · 예상 비교', group: '분석', icon: '📊', desc: '같은 조건 반복 범위·오차 판정 + 내 예상 ↔ 결과', props: ['heading', 'condKey', 'valueKey', 'compareSlot'] },
        report: { name: '보고서 쓰기 · AI 피드백', group: '정리', icon: '✍️', desc: 'ReportAI 항목별 작성·피드백·최종 제출·AI 디펜스', props: [] },
        custom: { name: 'AI 자유 칸', group: '자유', icon: '✨', desc: '블록에 없는 특수 화면·시뮬레이션·계산을 AI 로 마감', props: ['heading', 'html', 'css', 'code'] }
    };

    // ---------- 1. 안전한 수학 수식 계산기 (eval 사용 안 함) ----------
    var FUNCS = {
        sin: Math.sin, cos: Math.cos, tan: Math.tan, abs: Math.abs, sqrt: Math.sqrt,
        log: function (x) { return Math.log10 ? Math.log10(x) : Math.log(x) / Math.LN10; },
        ln: Math.log, exp: Math.exp, round: Math.round,
        min: Math.min, max: Math.max, pow: Math.pow
    };
    var CONSTS = { pi: Math.PI, PI: Math.PI, g: 9.8, e: Math.E };

    function tokenize(expr) {
        var s = String(expr || '').trim(), out = [], i = 0;
        if (!s || s.length > 200) return null;
        while (i < s.length) {
            var ch = s[i];
            if (/\s/.test(ch)) { i++; continue; }
            if (/[0-9.]/.test(ch)) {
                var m = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(s.slice(i));
                if (!m) return null;
                out.push({ t: 'num', v: Number(m[0]) });
                i += m[0].length;
                continue;
            }
            if (/[A-Za-z_]/.test(ch)) {
                var id = /^[A-Za-z_][A-Za-z0-9_]*/.exec(s.slice(i))[0];
                out.push({ t: 'id', v: id });
                i += id.length;
                continue;
            }
            if ('+-*/^(),'.indexOf(ch) >= 0) {
                out.push({ t: 'op', v: ch });
                i++;
                continue;
            }
            return null; // 허용하지 않는 글자(따옴표·세미콜론·대괄호 등) 즉시 거절
        }
        return out;
    }

    function evalFormula(expr, vars) {
        var toks = tokenize(expr);
        if (!toks || !toks.length) return NaN;
        vars = vars || {};
        var pos = 0, depth = 0;
        function peek() { return toks[pos] || null; }
        function eat(v) { var t = peek(); if (t && t.t === 'op' && t.v === v) { pos++; return true; } return false; }

        function parseExpr() {
            var left = parseTerm();
            while (peek() && peek().t === 'op' && (peek().v === '+' || peek().v === '-')) {
                var op = toks[pos++].v;
                var right = parseTerm();
                left = op === '+' ? left + right : left - right;
            }
            return left;
        }
        function parseTerm() {
            var left = parsePower();
            while (peek() && peek().t === 'op' && (peek().v === '*' || peek().v === '/')) {
                var op = toks[pos++].v;
                var right = parsePower();
                left = op === '*' ? left * right : (right === 0 ? NaN : left / right);
            }
            return left;
        }
        function parsePower() {
            var base = parseUnary();
            if (eat('^')) return Math.pow(base, parsePower());
            return base;
        }
        function parseUnary() {
            if (eat('+')) return parseUnary();
            if (eat('-')) return -parseUnary();
            return parsePrimary();
        }
        function parsePrimary() {
            if (++depth > 64) return NaN;
            var t = peek();
            if (!t) return NaN;
            if (t.t === 'num') { pos++; return t.v; }
            if (eat('(')) {
                var v = parseExpr();
                if (!eat(')')) return NaN;
                return v;
            }
            if (t.t === 'id') {
                pos++;
                var name = t.v;
                if (eat('(')) {
                    var fn = Object.prototype.hasOwnProperty.call(FUNCS, name) ? FUNCS[name] : null;
                    if (!fn) return NaN;
                    var args = [];
                    if (!eat(')')) {
                        do { args.push(parseExpr()); } while (eat(','));
                        if (!eat(')')) return NaN;
                    }
                    return args.length ? fn.apply(null, args) : NaN;
                }
                if (Object.prototype.hasOwnProperty.call(vars, name)) {
                    var vv = Number(vars[name]);
                    return isFinite(vv) ? vv : NaN;
                }
                if (Object.prototype.hasOwnProperty.call(CONSTS, name)) return CONSTS[name];
                return NaN;
            }
            return NaN;
        }
        var res = parseExpr();
        if (pos !== toks.length || !isFinite(res)) return NaN;
        return res;
    }

    // ---------- 2. 표준 회차(runs) 정규화 · 수식 계산 · 반복 오차 판정 ----------
    function num(v) {
        if (v === '' || v == null) return NaN;
        var n = typeof v === 'number' ? v : Number(String(v).replace(/,/g, '').trim());
        return isFinite(n) ? n : NaN;
    }
    function normalizeRun(raw, fallbackId) {
        raw = raw || {};
        var id = String(raw.id || fallbackId || ('r-' + Date.now() + '-' + Math.floor(Math.random() * 1000))).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32);
        var conds = {};
        if (raw.conditions && typeof raw.conditions === 'object') {
            Object.keys(raw.conditions).forEach(function (k) {
                var v = raw.conditions[k];
                if (v !== '' && v != null) conds[k] = typeof v === 'number' ? v : (isFinite(Number(v)) && String(v).trim() !== '' ? Number(v) : String(v).slice(0, 60));
            });
        }
        var vals = {};
        if (raw.values && typeof raw.values === 'object') {
            Object.keys(raw.values).forEach(function (k) {
                var n = num(raw.values[k]);
                if (isFinite(n)) vals[k] = n;
            });
        }
        var series = null;
        if (raw.series && Array.isArray(raw.series.t) && raw.series.v && typeof raw.series.v === 'object') {
            series = { t: raw.series.t.slice(0, 1500), v: {} };
            Object.keys(raw.series.v).forEach(function (k) {
                if (Array.isArray(raw.series.v[k])) series.v[k] = raw.series.v[k].slice(0, 1500);
            });
        }
        return {
            id: id || 'r-item',
            title: String(raw.title || '측정').slice(0, 60),
            conditions: conds,
            values: vals,
            series: series,
            note: String(raw.note || '').slice(0, 120),
            at: Number(raw.at) || Date.now(),
            mine: raw.mine !== false
        };
    }

    function calcDerived(run, formulas) {
        var out = Object.assign({}, run.values || {});
        var env = Object.assign({}, run.conditions || {}, out);
        (formulas || []).forEach(function (f) {
            if (!f || !f.key || !f.expr) return;
            var v = evalFormula(f.expr, env);
            if (isFinite(v)) {
                var d = typeof f.digits === 'number' ? f.digits : 3;
                var rounded = Number(v.toFixed(d));
                out[f.key] = rounded;
                env[f.key] = rounded;
            }
        });
        return out;
    }

    // 같은 조건 반복 묶기 + 이웃 조건과 차이 vs 오차 범위 판정
    function repeatGroups(runs, condKeys, valKey) {
        var keys = Array.isArray(condKeys) ? condKeys : (condKeys ? [condKeys] : []);
        var map = {}, order = [];
        (runs || []).forEach(function (r) {
            var y = num(r && r.values && r.values[valKey]);
            if (!isFinite(y)) return;
            var parts = keys.map(function (k) { return k + '=' + (r.conditions && r.conditions[k] != null ? r.conditions[k] : '?'); });
            var gk = parts.join(' | ') || '전체';
            if (!map[gk]) {
                map[gk] = { key: gk, conds: {}, ys: [] };
                keys.forEach(function (k) { map[gk].conds[k] = r.conditions ? r.conditions[k] : ''; });
                order.push(gk);
            }
            map[gk].ys.push(y);
        });
        var groups = order.map(function (gk) {
            var g = map[gk], ys = g.ys, n = ys.length;
            var sum = ys.reduce(function (a, b) { return a + b; }, 0);
            var mean = sum / n;
            var min = Math.min.apply(null, ys), max = Math.max.apply(null, ys);
            var sd = n > 1 ? Math.sqrt(ys.reduce(function (a, b) { return a + (b - mean) * (b - mean); }, 0) / (n - 1)) : 0;
            return { key: gk, conds: g.conds, n: n, ys: ys, mean: mean, min: min, max: max, spread: max - min, halfRange: (max - min) / 2, sd: sd };
        });
        if (keys.length === 1) {
            groups.sort(function (a, b) {
                var av = num(a.conds[keys[0]]), bv = num(b.conds[keys[0]]);
                return isFinite(av) && isFinite(bv) ? av - bv : String(a.key).localeCompare(String(b.key));
            });
        }
        // 전체 판정: 2개 이상 조건이 있고 각 조건 2회 이상일 때, 최대·최소 평균 차이가 두 조건 오차 범위 합보다 큰지
        var verdict = { status: 'need-more', text: '같은 조건을 2번 이상 반복하고, 조건을 바꿔 한 번 더 재 보세요.' };
        if (groups.length >= 2) {
            var repAll = groups.every(function (g) { return g.n >= 2; });
            var sortedByMean = groups.slice().sort(function (a, b) { return a.mean - b.mean; });
            var lo = sortedByMean[0], hi = sortedByMean[sortedByMean.length - 1];
            var diff = hi.mean - lo.mean;
            var errSum = lo.halfRange + hi.halfRange;
            if (!repAll) {
                verdict = { status: 'need-repeat', diff: diff, errSum: errSum, text: '조건마다 2번 이상 반복해야 오차 범위와 견줄 수 있어요.' };
            } else if (diff > errSum && diff > 1e-9) {
                verdict = { status: 'clear', diff: diff, errSum: errSum, text: '조건 사이 차이가 반복 오차 범위보다 커요 (뚜렷한 차이).' };
            } else {
                verdict = { status: 'overlap', diff: diff, errSum: errSum, text: '조건 사이 차이가 반복 오차 범위와 겹쳐 판단하기 어려워요.' };
            }
        }
        return { groups: groups, verdict: verdict };
    }

    // ---------- 3. 블록 실험 설계도(Spec) 정규화 · 검사 ----------
    function clone(o) { return JSON.parse(JSON.stringify(o)); }

    function defaultSpec(opts) {
        opts = opts || {};
        var layout = LAYOUTS[opts.layout] ? opts.layout : 'steps';
        return {
            schemaVersion: SCHEMA_VERSION,
            id: String(opts.id || 'my-exp').replace(/[^a-z0-9-]/g, '-').slice(0, 36) || 'my-exp',
            version: String(opts.version || '1.0.0'),
            title: String(opts.title || '새 과학 실험'),
            icon: String(opts.icon || '🧪'),
            subtitle: String(opts.subtitle || ''),
            summary: String(opts.summary || ''),
            layout: layout,
            defaultFlow: opts.defaultFlow === 'hd' ? 'hd' : 'report',
            conditions: [],
            fields: [],
            formulas: [],
            menus: DEFAULT_MENUS.map(function (m) {
                return { key: m.key, no: m.no, label: m.label, enabled: true, devices: m.devices.slice(), blocks: [] };
            }),
            report: { sections: ['theory', 'method', 'analysis', 'conclusion'], vars: null },
            upstream: opts.upstream || null
        };
    }

    function validateSpec(spec) {
        var errors = [], warnings = [];
        if (!spec || typeof spec !== 'object') return { ok: false, errors: ['설계도가 비어 있어요.'], warnings: [] };
        if (!spec.title || !String(spec.title).trim()) errors.push('실험 제목이 필요해요.');
        if (!LAYOUTS[spec.layout || 'steps']) errors.push('알 수 없는 수업 틀이에요: ' + spec.layout);
        if (!Array.isArray(spec.menus) || !spec.menus.length) errors.push('메뉴(단계)가 하나 이상 있어야 해요.');
        var enabledMenus = (spec.menus || []).filter(function (m) { return m && m.enabled !== false; });
        if (!enabledMenus.length) errors.push('켜 둔 메뉴(단계)가 하나도 없어요.');
        var seenKeys = {}, seenBlocks = {};
        (spec.menus || []).forEach(function (m, mi) {
            if (!m || !m.key) { errors.push((mi + 1) + '번째 메뉴에 키가 없어요.'); return; }
            if (seenKeys[m.key]) errors.push('같은 메뉴 키가 두 번 있어요: ' + m.key);
            seenKeys[m.key] = true;
            (m.blocks || []).forEach(function (b, bi) {
                if (!b || !BLOCK_KINDS[b.type]) { errors.push(m.key + ' 메뉴의 ' + (bi + 1) + '번째 블록 종류를 알 수 없어요.'); return; }
                var bk = b.k || (m.key + '-' + bi);
                if (seenBlocks[bk]) warnings.push('블록 번호가 겹쳐요: ' + bk);
                seenBlocks[bk] = true;
                if (b.type === 'custom' && b.code && /(?:localStorage|sessionStorage|document\.cookie|firebase|eval\s*\(|new\s+Function)/i.test(String(b.code))) {
                    errors.push('자유 칸(' + bk + ') 코드에 허용되지 않는 저장소·인증·eval 접근이 있어요.');
                }
            });
        });
        (spec.formulas || []).forEach(function (f) {
            if (!f || !f.key || !f.expr) { errors.push('수식 칸에 이름 또는 식이 비어 있어요.'); return; }
            if (!tokenize(f.expr)) errors.push('수식 "' + f.expr + '" 에 허용되지 않는 기호가 있어요.');
        });
        return { ok: errors.length === 0, errors: errors, warnings: warnings };
    }

    // ---------- 4. 블록 단위 3방향 병합 (원본 구버전 base · 내 커스텀 local · 원본 신버전 next) ----------
    function stableJson(v) {
        if (v === null || typeof v !== 'object') return JSON.stringify(v);
        if (Array.isArray(v)) return '[' + v.map(stableJson).join(',') + ']';
        return '{' + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ':' + stableJson(v[k]); }).join(',') + '}';
    }
    function blockMap(spec) {
        var map = {};
        ((spec && spec.menus) || []).forEach(function (m) {
            ((m && m.blocks) || []).forEach(function (b) {
                if (!b || !b.k) return;
                map[b.k] = { menuKey: m.key, block: b };
            });
        });
        return map;
    }

    // 각 블록 ID(k)마다 base · local · next 를 비교해 자동 반영 / 커스텀 유지 / 충돌(AI 병합 대상)로 분류한다
    function classifyMerge(baseSpec, localSpec, nextSpec) {
        var bm = blockMap(baseSpec), lm = blockMap(localSpec), nm = blockMap(nextSpec);
        var allIds = [];
        [bm, lm, nm].forEach(function (m) { Object.keys(m).forEach(function (k) { if (allIds.indexOf(k) < 0) allIds.push(k); }); });
        var items = [];
        allIds.forEach(function (k) {
            var b = bm[k] || null, l = lm[k] || null, n = nm[k] || null;
            var bj = b ? stableJson(b) : '', lj = l ? stableJson(l) : '', nj = n ? stableJson(n) : '';
            var status;
            if (lj === nj) status = 'same';
            else if (b && !l && !n) status = 'same';
            else if (!b && l && !n) status = 'addedLocal';
            else if (!b && !l && n) status = 'addedNext';
            else if (b && l && !n) status = bj === lj ? 'removedNext' : 'conflict';
            else if (b && !l && n) status = bj === nj ? 'removedLocal' : 'conflict';
            else if (bj === lj && bj !== nj) status = 'takeNext';
            else if (bj === nj && bj !== lj) status = 'keepLocal';
            else status = 'conflict';
            items.push({ k: k, status: status, base: b, local: l, next: n });
        });
        var summary = { same: 0, takeNext: 0, keepLocal: 0, addedLocal: 0, addedNext: 0, removedLocal: 0, removedNext: 0, conflict: 0 };
        items.forEach(function (it) { summary[it.status] = (summary[it.status] || 0) + 1; });
        return { items: items, conflicts: items.filter(function (it) { return it.status === 'conflict'; }), summary: summary };
    }

    // resolutions: { [blockKey]: 'next' | 'local' | { menuKey?, block } (AI 가 합친 블록) }
    function applyAutoMerge(baseSpec, localSpec, nextSpec, resolutions) {
        resolutions = resolutions || {};
        var plan = classifyMerge(baseSpec, localSpec, nextSpec);
        var merged = clone(localSpec);
        merged.version = (nextSpec && nextSpec.version) || merged.version;
        merged.upstream = Object.assign({}, merged.upstream || {}, {
            expId: (nextSpec && nextSpec.id) || (merged.upstream && merged.upstream.expId) || merged.id,
            baseVersion: (nextSpec && nextSpec.version) || merged.version
        });

        // 원본 신버전에 새로 생긴 메뉴가 있으면 추가
        var menuByKey = {};
        (merged.menus || []).forEach(function (m) { menuByKey[m.key] = m; });
        ((nextSpec && nextSpec.menus) || []).forEach(function (nm) {
            if (!menuByKey[nm.key]) {
                var copy = clone(nm); copy.blocks = [];
                merged.menus.push(copy);
                menuByKey[nm.key] = copy;
            }
        });

        function removeBlock(k) {
            merged.menus.forEach(function (m) {
                m.blocks = (m.blocks || []).filter(function (b) { return b.k !== k; });
            });
        }
        function putBlock(menuKey, block) {
            var target = menuByKey[menuKey] || merged.menus[0];
            if (!target) return;
            target.blocks = target.blocks || [];
            var idx = target.blocks.findIndex(function (b) { return b.k === block.k; });
            if (idx >= 0) target.blocks[idx] = clone(block);
            else { removeBlock(block.k); target.blocks.push(clone(block)); }
        }

        var unresolved = [];
        plan.items.forEach(function (it) {
            if (it.status === 'takeNext' || it.status === 'addedNext') {
                if (it.next) putBlock(it.next.menuKey, it.next.block);
            } else if (it.status === 'removedNext') {
                removeBlock(it.k);
            } else if (it.status === 'conflict') {
                var r = resolutions[it.k];
                if (r === 'next') {
                    if (it.next) putBlock(it.next.menuKey, it.next.block); else removeBlock(it.k);
                } else if (r === 'local') {
                    // 그대로 유지
                } else if (r && typeof r === 'object' && r.block) {
                    putBlock(r.menuKey || (it.local && it.local.menuKey) || (it.next && it.next.menuKey), r.block);
                } else {
                    unresolved.push(it.k);
                }
            }
        });
        return { spec: merged, unresolved: unresolved, summary: plan.summary };
    }

    // ---------- 5. 블록 스키마 기반 AI 안내 자동 생성 & 증분 패치 적용 (OpenUI 패턴 차용) ----------
    function blocksPromptGuide() {
        return Object.keys(BLOCK_KINDS).map(function (k) {
            var b = BLOCK_KINDS[k];
            var ps = (b.props || []).length ? ' | 칸: ' + b.props.join(', ') : '';
            return '- ' + k + ' (' + b.name + '): ' + b.desc + ps;
        }).join('\n');
    }

    function applyPatchOps(spec, ops) {
        if (!spec || typeof spec !== 'object') return { ok: false, spec: null, applied: [], errors: ['현재 설계도가 비어 있어요.'] };
        if (!Array.isArray(ops) || !ops.length) return { ok: false, spec: null, applied: [], errors: ['적용할 패치(ops) 목록이 비어 있어요.'] };
        var next = clone(spec);
        next.menus = Array.isArray(next.menus) ? next.menus : [];
        next.conditions = Array.isArray(next.conditions) ? next.conditions : [];
        next.formulas = Array.isArray(next.formulas) ? next.formulas : [];
        var applied = [], errors = [];

        function findBlock(k) {
            for (var i = 0; i < next.menus.length; i++) {
                var arr = next.menus[i].blocks || [];
                for (var j = 0; j < arr.length; j++) if (arr[j] && arr[j].k === k) return { menu: next.menus[i], idx: j, block: arr[j] };
            }
            return null;
        }
        function findMenu(mk) {
            for (var i = 0; i < next.menus.length; i++) if (next.menus[i].key === mk) return next.menus[i];
            return null;
        }

        ops.forEach(function (it, idx) {
            if (!it || typeof it !== 'object' || !it.op) { errors.push('ops[' + idx + ']: op 이름이 없어요.'); return; }
            var op = String(it.op);
            if (op === 'setMeta') {
                ['title', 'subtitle', 'summary', 'icon', 'layout', 'defaultFlow'].forEach(function (f) {
                    if (it[f] != null) next[f] = String(it[f]);
                });
                applied.push({ op: op, label: '📝 기본 정보 수정' });
                return;
            }
            if (op === 'toggleMenu') {
                var tm = findMenu(it.menuKey);
                if (!tm) { errors.push('ops[' + idx + ']: 메뉴(' + it.menuKey + ')를 찾지 못했어요.'); return; }
                if (typeof it.enabled === 'boolean') tm.enabled = it.enabled;
                if (it.label) tm.label = String(it.label);
                applied.push({ op: op, label: '🗂 메뉴 조정 (' + tm.label + ')' });
                return;
            }
            if (op === 'updateBlock') {
                var hit = findBlock(it.k);
                if (!hit) { errors.push('ops[' + idx + ']: 블록(' + it.k + ')을 찾지 못했어요.'); return; }
                if (!it.patch || typeof it.patch !== 'object') { errors.push('ops[' + idx + ']: patch 객체가 없어요.'); return; }
                var keepK = hit.block.k, keepType = hit.block.type;
                Object.keys(it.patch).forEach(function (pk) {
                    if (pk === 'k' || pk === 'type') return;
                    hit.block[pk] = clone(it.patch[pk]);
                });
                hit.block.k = keepK; hit.block.type = keepType;
                applied.push({ op: op, label: '✏️ 블록 수정 (' + keepK + ')' });
                return;
            }
            if (op === 'addBlock') {
                var am = findMenu(it.menuKey);
                if (!am) { errors.push('ops[' + idx + ']: 메뉴(' + it.menuKey + ')를 찾지 못했어요.'); return; }
                var nb = it.block && typeof it.block === 'object' ? clone(it.block) : null;
                if (!nb || !BLOCK_KINDS[nb.type]) { errors.push('ops[' + idx + ']: 알 수 없는 블록 종류예요.'); return; }
                if (!nb.k) nb.k = 'b-' + nb.type + '-' + (idx + 1);
                am.blocks = am.blocks || [];
                var pos = it.index != null && isFinite(Number(it.index)) ? Math.max(0, Math.min(am.blocks.length, Math.round(Number(it.index)))) : am.blocks.length;
                am.blocks.splice(pos, 0, nb);
                applied.push({ op: op, label: '➕ 블록 추가 (' + nb.k + ')' });
                return;
            }
            if (op === 'removeBlock') {
                var rh = findBlock(it.k);
                if (!rh) { errors.push('ops[' + idx + ']: 지울 블록(' + it.k + ')을 찾지 못했어요.'); return; }
                rh.menu.blocks.splice(rh.idx, 1);
                applied.push({ op: op, label: '🗑 블록 제거 (' + it.k + ')' });
                return;
            }
            if (op === 'moveBlock') {
                var mh = findBlock(it.k), dm = findMenu(it.menuKey);
                if (!mh || !dm) { errors.push('ops[' + idx + ']: 옮길 블록이나 메뉴를 찾지 못했어요.'); return; }
                var moved = mh.menu.blocks.splice(mh.idx, 1)[0];
                dm.blocks = dm.blocks || [];
                var mpos = it.index != null && isFinite(Number(it.index)) ? Math.max(0, Math.min(dm.blocks.length, Math.round(Number(it.index)))) : dm.blocks.length;
                dm.blocks.splice(mpos, 0, moved);
                applied.push({ op: op, label: '↕ 블록 이동 (' + it.k + ' → ' + dm.label + ')' });
                return;
            }
            if (op === 'setCondition') {
                var c = it.condition;
                if (!c || !c.key || !c.label) { errors.push('ops[' + idx + ']: 조건에 key 와 label 이 필요해요.'); return; }
                var ci = next.conditions.findIndex(function (x) { return x.key === c.key; });
                if (ci >= 0) next.conditions[ci] = clone(c);
                else next.conditions.push(clone(c));
                applied.push({ op: op, label: '🎛 조건 설정 (' + c.label + ')' });
                return;
            }
            if (op === 'setFormula') {
                var f = it.formula;
                if (!f || !f.key || !f.expr) { errors.push('ops[' + idx + ']: 수식에 key 와 expr 이 필요해요.'); return; }
                if (!tokenize(f.expr)) { errors.push('ops[' + idx + ']: 허용하지 않는 수식(' + f.expr + ')이에요.'); return; }
                var fi = next.formulas.findIndex(function (x) { return x.key === f.key; });
                if (fi >= 0) next.formulas[fi] = clone(f);
                else next.formulas.push(clone(f));
                applied.push({ op: op, label: '🧮 수식 설정 (' + f.key + ')' });
                return;
            }
            errors.push('ops[' + idx + ']: 지원하지 않는 op(' + op + ')예요.');
        });
        return { ok: errors.length === 0, spec: next, applied: applied, errors: errors };
    }

    return {
        SCHEMA_VERSION: SCHEMA_VERSION, LAYOUTS: LAYOUTS, DEFAULT_MENUS: DEFAULT_MENUS, BLOCK_KINDS: BLOCK_KINDS,
        evalFormula: evalFormula, normalizeRun: normalizeRun, calcDerived: calcDerived, repeatGroups: repeatGroups,
        defaultSpec: defaultSpec, validateSpec: validateSpec, classifyMerge: classifyMerge, applyAutoMerge: applyAutoMerge,
        blocksPromptGuide: blocksPromptGuide, applyPatchOps: applyPatchOps
    };
});
