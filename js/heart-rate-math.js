// 스마트폰 카메라 심박수: 계산 (브라우저·Node 공용, 화면 없음). 시험 tests/heart-rate-math.test.cjs
//  손가락으로 덮은 카메라의 밝기(빨강 R·초록 G·밝기 Y)가 심장이 뛸 때마다 조금 어두워졌다 밝아지는 것(광용적맥파, PPG)으로 심박수를 구한다.
//  1) 고르지 않은 시각 → 고른 간격(30 Hz)으로 보간  2) 느린 흐름 빼기(2초 이동평균)  3) 0.6~3.5 Hz(분당 36~210회)만 남기기(FFT)
//  4) 세 가지로 주기 찾기: 주파수 분석(FFT) 최대 · 자기상관 · 봉우리 간격(최소 간격 = 0.6 × 주기, 중복맥파 작은 봉우리 중복 세기 막기)
//  5) 셋이 맞으면 신뢰도 높음. 노출 값(exposureTime·ISO)이 심박 범위에서 출렁이면 경고 (자동 노출이 만든 가짜 맥박일 수 있음)
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.HeartRateMath = factory();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const BAND = [0.6, 3.5];          // Hz (분당 36~210회). 0.7 Hz 로 자르면 분당 40회가 잘린다
    const FS = 30;                    // 보간 간격 (Hz)

    const mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN;
    const median = a => { if (!a.length) return NaN; const b = a.slice().sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
    const std = a => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) * (x - m)))); };
    const round = (x, d) => Number.isFinite(x) ? +x.toFixed(d) : null;

    // ---------- 1) 고른 간격으로 보간 ----------
    // t: 초 (오름차순이 아니어도 정렬), y: 값 → { t0, fs, y: [] }
    function resample(t, y, fs) {
        fs = fs || FS;
        const idx = t.map((_, i) => i).filter(i => Number.isFinite(t[i]) && Number.isFinite(y[i])).sort((a, b) => t[a] - t[b]);
        const tt = [], yy = [];
        idx.forEach(i => { if (!tt.length || t[i] > tt[tt.length - 1]) { tt.push(t[i]); yy.push(y[i]); } });
        if (tt.length < 2) return { t0: tt[0] || 0, fs, y: yy.slice() };
        const n = Math.floor((tt[tt.length - 1] - tt[0]) * fs) + 1, out = new Array(n);
        let j = 0;
        for (let k = 0; k < n; k++) {
            const tk = tt[0] + k / fs;
            while (j < tt.length - 2 && tt[j + 1] < tk) j++;
            const a = tt[j], b = tt[j + 1], f = b > a ? (tk - a) / (b - a) : 0;
            out[k] = yy[j] + (yy[j + 1] - yy[j]) * Math.min(1, Math.max(0, f));
        }
        return { t0: tt[0], fs, y: out };
    }

    // ---------- 2) 느린 흐름 빼기 (이동평균) ----------
    function detrend(y, win) {
        const n = y.length, h = Math.max(1, Math.round(win / 2)), out = new Array(n), cs = [0];
        for (let i = 0; i < n; i++) cs.push(cs[i] + y[i]);
        for (let i = 0; i < n; i++) {
            const a = Math.max(0, i - h), b = Math.min(n, i + h + 1);
            out[i] = y[i] - (cs[b] - cs[a]) / (b - a);
        }
        return out;
    }

    // ---------- FFT (2의 거듭제곱 길이, 제자리) ----------
    function fft(re, im, inverse) {
        const n = re.length;
        for (let i = 1, j = 0; i < n; i++) {
            let bit = n >> 1;
            for (; j & bit; bit >>= 1) j ^= bit;
            j ^= bit;
            if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
        }
        for (let len = 2; len <= n; len <<= 1) {
            const ang = (inverse ? 2 : -2) * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
            for (let i = 0; i < n; i += len) {
                let cr = 1, ci = 0;
                for (let k = 0; k < len / 2; k++) {
                    const a = i + k, b = a + len / 2;
                    const tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
                    re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
                    const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
                }
            }
        }
        if (inverse) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
    }
    const pow2 = n => { let p = 1; while (p < n) p <<= 1; return p; };

    // ---------- 3) 대역 거르기: band 안은 그대로, 바깥 0.1 Hz 는 부드럽게 줄임 (안쪽은 깎지 않음) ----------
    function bandpass(y, fs, band) {
        band = band || BAND;
        const n = y.length, N = pow2(n * 2), m = mean(y);
        const re = new Array(N).fill(0), im = new Array(N).fill(0);
        // 앞뒤를 거울처럼 이어 붙여 끝에서 튀는 것을 줄임
        for (let i = 0; i < N; i++) {
            const k = i % (2 * n), v = k < n ? y[k] : y[2 * n - 1 - k];
            re[i] = (v === undefined ? m : v) - m;
        }
        fft(re, im, false);
        const edge = 0.1;
        for (let k = 0; k < N; k++) {
            const f = Math.min(k, N - k) * fs / N;
            let g = 1;
            if (f < band[0]) g = f < band[0] - edge ? 0 : 0.5 - 0.5 * Math.cos(Math.PI * (f - band[0] + edge) / edge);
            else if (f > band[1]) g = f > band[1] + edge ? 0 : 0.5 + 0.5 * Math.cos(Math.PI * (f - band[1]) / edge);
            re[k] *= g; im[k] *= g;
        }
        fft(re, im, true);
        return re.slice(0, n);
    }

    // ---------- 주파수 분석: band 안 최대 (포물선 보간) ----------
    function spectrum(y, fs, band) {
        band = band || BAND;
        const n = y.length, N = pow2(Math.max(n * 8, 1024)), re = new Array(N).fill(0), im = new Array(N).fill(0), m = mean(y);
        for (let i = 0; i < n; i++) re[i] = (y[i] - m) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / Math.max(1, n - 1)));
        fft(re, im, false);
        const f = [], p = [];
        for (let k = 1; k < N / 2; k++) { const fk = k * fs / N; if (fk > 5) break; f.push(fk); p.push(re[k] * re[k] + im[k] * im[k]); }
        let best = -1;
        for (let i = 1; i < f.length - 1; i++) if (f[i] >= band[0] && f[i] <= band[1] && p[i] >= p[i - 1] && p[i] >= p[i + 1] && (best < 0 || p[i] > p[best])) best = i;
        if (best < 0) return { f, p, peak: NaN, ratio: 0 };
        const a = p[best - 1], b = p[best], c = p[best + 1], d = (a - 2 * b + c) ? 0.5 * (a - c) / (a - 2 * b + c) : 0;
        const peak = f[best] + d * (f[1] - f[0]);
        // 최대 둘레 ±0.12 Hz 의 몫 (뚜렷할수록 1 에 가까움)
        let inPk = 0, tot = 0;
        for (let i = 0; i < f.length; i++) if (f[i] >= band[0] && f[i] <= band[1]) { tot += p[i]; if (Math.abs(f[i] - peak) <= 0.12) inPk += p[i]; }
        return { f, p, peak, ratio: tot ? inPk / tot : 0 };
    }

    // ---------- 자기상관: 36~210 회/분 범위의 주기 ----------
    function autocorr(y, fs, band) {
        band = band || BAND;
        const n = y.length, m = mean(y), z = y.map(v => v - m), e0 = z.reduce((s, v) => s + v * v, 0);
        const lo = Math.max(1, Math.floor(fs / band[1])), hi = Math.min(n - 2, Math.ceil(fs / band[0]));
        if (!e0 || hi <= lo + 1) return { period: NaN, value: 0 };
        const r = [];
        for (let L = 0; L <= hi + 1; L++) { let s = 0; for (let i = 0; i + L < n; i++) s += z[i] * z[i + L]; r.push(s / e0 * n / (n - L)); }
        let best = -1;
        for (let L = lo; L <= hi; L++) if (r[L] >= r[L - 1] && r[L] >= r[L + 1] && (best < 0 || r[L] > r[best])) best = L;
        if (best < 0) return { period: NaN, value: 0 };
        // 더 짧은 주기에 거의 같은 높이(0.85 배 이상)의 봉우리가 있으면 그쪽 (두 박동 = 한 주기로 잘못 보지 않게)
        // 잡음 때문에 2·3 주기 쪽이 조금 더 높게 나올 때가 있어, 주기의 1/2·1/3 근처(±12%)는 0.6 배 이상이면 짧은 쪽으로 본다
        // (중복맥파가 있는 진짜 주기에서는 반 주기의 자기상관이 0 보다 작아 여기에 걸리지 않음)
        const near = L => [2, 3].some(k => Math.abs(L - best / k) <= 0.12 * best / k);
        for (let L = lo; L < best; L++) if (r[L] >= r[L - 1] && r[L] >= r[L + 1] && r[L] > 0 && (r[L] >= 0.85 * r[best] || (near(L) && r[L] >= 0.6 * r[best]))) { best = L; break; }
        const a = r[best - 1], b = r[best], c = r[best + 1], d = (a - 2 * b + c) ? 0.5 * (a - c) / (a - 2 * b + c) : 0;
        return { period: (best + d) / fs, value: Math.max(0, Math.min(1, b)) };
    }

    // 한 지연(L 표본)에서의 자기상관 (−1~1)
    function acAt(y, L) {
        const n = y.length, m = mean(y);
        let s = 0, e = 0;
        for (let i = 0; i < n; i++) { e += (y[i] - m) ** 2; if (i + L < n) s += (y[i] - m) * (y[i + L] - m); }
        return e && L < n ? s / e * n / (n - L) : 0;
    }

    // 스펙트럼에서 주파수 f 둘레(±0.05 Hz) 가장 큰 값
    function powAt(sp, f) {
        let m = 0;
        for (let i = 0; i < sp.f.length; i++) if (Math.abs(sp.f[i] - f) <= 0.05 && sp.p[i] > m) m = sp.p[i];
        return m;
    }

    // ---------- 밝기(어두움) 판정 ----------
    // 어두우면 맥파가 잡음에 묻혀 심박이 절반으로 잡히는 등 틀리기 쉽다 (선생님 실측: 갤럭시 Z 플립6 어두운 곳에서 절반)
    //  - 손가락 댄 뒤 빨강 평균(R, 0~255): 40 아래 아주 어두움, 80 아래 어두움
    //  - 맥파 크기 AC/DC(심박 빠르기 둘레만 남긴 맥파의 표준편차, -ln 단위라 밝기에 대한 비율): 0.06% 아래 아주 약함, 0.12% 아래 약함
    //    (시뮬레이션: 보통 맥파 0.15~0.31%, 약한 맥파 0.09~0.13%)
    //  - 노출: exposureTime ≥ 330(=33 ms, 100 µs 단위) 이면서 ISO ≥ 1600 이면 카메라가 '어둡다'고 본 것
    //  - scene: 손가락 대기 전 장면 { y(밝기 0~255), exposureTime, iso } — 방 자체가 어두운지
    // 값의 기준은 시뮬레이션·선생님 설명으로 정한 첫 값이라, 모은 CSV 로 고쳐 나갈 것
    function lightCheck(frames, acdc, scene) {
        const R = mean(frames.map(f => Number(f.r)).filter(Number.isFinite));
        const ets = frames.map(f => Number(f.exposureTime)).filter(v => Number.isFinite(v) && v > 0);
        const isos = frames.map(f => Number(f.iso)).filter(v => Number.isFinite(v) && v > 0);
        const et = ets.length ? median(ets) : null, iso = isos.length ? median(isos) : null;
        const longExp = et != null && et >= 330 && (iso == null || iso >= 1600);
        const sc = scene && Number.isFinite(Number(scene.y)) ? scene : null;
        const roomDark = !!sc && (Number(sc.y) < 40 || (Number(sc.exposureTime) >= 330 && Number(sc.iso) >= 1600));
        const why = [];
        let level = 'ok';
        if (R < 40) { level = 'dark'; why.push(`손가락 밝기가 낮아요 (빨강 ${round(R, 0)})`); }
        else if (R < 80) { level = 'dim'; why.push(`손가락 밝기가 조금 낮아요 (빨강 ${round(R, 0)})`); }
        if (Number.isFinite(acdc)) {
            if (acdc < 0.0006) { level = longExp || level !== 'ok' ? 'dark' : 'dim'; why.push(`맥파가 아주 약해요 (AC/DC ${round(acdc * 100, 2)}%)`); }
            else if (acdc < 0.0012) { if (level === 'ok') level = 'dim'; why.push(`맥파가 약해요 (AC/DC ${round(acdc * 100, 2)}%)`); }
        }
        if (longExp) { if (level === 'ok') level = 'dim'; why.push(`카메라가 노출을 길게 잡음 (${round(et / 10, 1)} ms · ISO ${iso == null ? '?' : round(iso, 0)})`); }
        if (roomDark) { if (level === 'ok') level = 'dim'; why.push('손가락을 대기 전 방이 어두웠어요'); }
        return {
            level, R: round(R, 1), acdc: round(acdc, 5), exposureTime: et, iso, scene: sc, why,
            text: level === 'ok' ? '밝기 좋아요' : (level === 'dark' ? '🌙 아주 어두워요' : '🌙 어두워요') + ' — 더 밝은 곳(창가)에서 하거나 플래시를 켜세요. ' + why.join(' · ')
        };
    }

    // ---------- 두 배 후보 검사 ----------
    // 지금 찾은 빠르기 f1(Hz) 의 두 배 f2 가 (1) 따로 뚜렷한 주파수 봉우리이고 (2) 그 간격으로 박동이 고르게 찾아지고
    // (3) f1 과 박자가 묶여 있지 않으면(배음이 아니면) 두 배로 본다.
    //  - 중복맥파가 있는 진짜 f1 박동은 2f1 성분이 f1 과 늘 같은 박자(위상 고정)라 (3) 에서 걸러짐
    //  - 어두울 때처럼 맥파가 약하고 그 절반 빠르기 흔들림(숨·누르는 힘 등)이 더 세면, 두 성분이 서로 따로 놀아 (3) 을 통과
    //  - f1 쪽이 배음 없는 사인파(2f1 세기가 f1 의 5% 아래)면 맥박 모양이 아니므로 (3) 없이도 두 배로 봄
    function doubleCheck(y, fs, f1, sp) {
        const out = { switch: false, from: f1 * 60 };
        if (!(2 * f1 <= BAND[1]) || y.length < 6 * fs) return out;
        // (1) 2f1 ±8% 안의 가장 센 봉우리
        let f2 = NaN, p2 = 0;
        for (let i = 1; i < sp.f.length - 1; i++) {
            if (Math.abs(sp.f[i] - 2 * f1) / (2 * f1) > 0.08) continue;
            if (sp.p[i] >= sp.p[i - 1] && sp.p[i] >= sp.p[i + 1] && sp.p[i] > p2) { p2 = sp.p[i]; f2 = sp.f[i]; }
        }
        const p1 = powAt(sp, f1);
        const band = sp.p.filter((_, i) => sp.f[i] >= BAND[0] && sp.f[i] <= BAND[1]);
        const floor = median(band);
        out.f2 = f2; out.ratio = p1 ? round(p2 / p1, 3) : null; out.snr = floor ? round(p2 / floor, 1) : null;
        // 두 배 쪽 세기는 절반 쪽보다 훨씬 약할 수 있음(절반 흔들림이 셀 때) → 세기 비율은 보지 않고, 바닥 잡음보다 뚜렷한지만
        if (!Number.isFinite(f2) || p2 < 8 * floor) return out;
        // (2') 넓은 대역(0.6~3.5 Hz) 그대로에서 2f1 간격(최소 0.6/f2)으로 봉우리를 찾아, 간격이 고르고 높이가 번갈아 크게 다르지 않으면
        //  → 눈으로 보이는 맥파 봉우리가 2f1 로 뛴다는 뜻이라 바로 두 배 (선생님 실측: 그래프 봉우리 0.75 초 간격인데 결과 39회)
        //  중복맥파(진짜 f1)는 봉우리 간격이 0.35·0.65 주기로 번갈아 고르지 않아 여기서 걸리지 않음 — 60회/분 아래에서만 그렇다.
        //  72회/분부터는 3배음(3f1)이 대역(3.5 Hz) 밖이라 f1 + 2f1 만 남아, 봉우리가 0.45·0.55 주기로 '짧게 · 길게' 번갈아 나온다.
        //  그러면 간격 고르기(cv)가 0.10~0.11 로 문턱 0.12 아래이고 높이 비도 0.6 을 넘어, 작은 봉우리가 몇 개 더 잡히느냐(70%)에 따라
        //  72~80회가 144~160회로 바뀌었다 (2026-12-15: 화면 시험의 어두운 곳 장면 72 → 142·145 로 GitHub 에서 30번에 2번, 시뮬레이션 75~80회 · 중복맥파 0.5 는 40번에 11~20번).
        //  → 이웃한 두 간격의 차이를 봐서 '짧게 · 길게' 번갈아 나오면 넓은 대역 검사로는 두 배로 보지 않고 아래 (2)·(3)(박자 묶임)에 맡긴다.
        //    zig = 이웃 간격 차이의 평균 ÷ 간격의 표준편차: 번갈아 나오면 2 에 가깝고(시험 장면 1.8~2.0), 고른 박동이 제멋대로 조금씩 어긋나면 1.2~1.6
        //    zigAmp = 그 차이 ÷ 2f1 주기: 번갈아 나오는 폭(시험 장면 0.19~0.23, 고른 박동은 cv 0.11 이어도 0.15 쯤)
        {
            const pb = findPeaks(y, fs, 1 / f2), ibb = [];
            for (let i = 1; i < pb.length; i++) ibb.push(pb[i] - pb[i - 1]);
            const inb = x => x > 0.6 / f2 && x < 1.6 / f2;
            const okb = ibb.filter(inb);
            const hs = pb.map(t => y[Math.min(y.length - 1, Math.round(t * fs))]);
            const odd = mean(hs.filter((_, i) => i % 2)), even = mean(hs.filter((_, i) => !(i % 2)));
            const alt = Math.min(odd, even) / Math.max(odd, even);
            const zz = [];
            for (let i = 0; i + 1 < ibb.length; i++) if (inb(ibb[i]) && inb(ibb[i + 1])) zz.push(Math.abs(ibb[i + 1] - ibb[i]));
            const sdb = okb.length >= 3 ? std(okb) : NaN;
            const zig = zz.length >= 3 && sdb > 0 ? mean(zz) / sdb : NaN, zigAmp = zz.length >= 3 ? mean(zz) * f2 : NaN;
            out.cvBroad = okb.length >= 3 ? round(std(okb) / mean(okb), 3) : null;
            out.altHeight = Number.isFinite(alt) ? round(alt, 2) : null;
            out.zig = Number.isFinite(zig) ? round(zig, 2) : null;
            out.zigAmp = Number.isFinite(zigAmp) ? round(zigAmp, 3) : null;
            out.zigzag = zig >= 1.6 && zigAmp >= 0.15;
            if (!out.zigzag && okb.length >= Math.max(4, 0.7 * (y.length / fs) * f2) && std(okb) / mean(okb) < 0.12 && alt > 0.6) { out.switch = true; out.why = 'broad'; return out; }
        }
        // (2) 2f1 둘레만 남겨 봉우리 간격이 고른지
        const y2 = bandpass(y, fs, [Math.max(BAND[0], 0.7 * f2), Math.min(BAND[1], 1.3 * f2)]);
        const pk = findPeaks(y2, fs, 1 / f2), ib = [];
        for (let i = 1; i < pk.length; i++) ib.push(pk[i] - pk[i - 1]);
        const ok = ib.filter(x => x > 0.6 / f2 && x < 1.6 / f2);
        out.cv2 = ok.length >= 3 ? round(std(ok) / mean(ok), 3) : null;
        // f1 쪽 파형이 배음 없는 사인파에 가까우면(2f1 세기가 f1 의 5% 아래) 맥박이 아닌 흔들림일 가능성이 커 조금 덜 고른 간격도 받아 줌
        //  진짜 맥파는 모양이 뾰족해 배음이 늘 있음(시험: 중복맥파 60회 비율 ≈ 1, 40회 ≈ 0.4)
        const sine = p1 > 0 && p2 / p1 < 0.05;
        out.sineLike = sine;
        if (!(ok.length >= 3 && std(ok) / mean(ok) < (sine ? 0.25 : 0.12))) return out;
        // (3) 4초 창마다 f1·2f1 의 위상을 재어, 2f1 위상 − 2 × f1 위상이 일정한지(묶임) — 묶임 정도 0~1
        const W = Math.round(4 * fs), S = Math.round(1 * fs), z = [];
        for (let a = 0; a + W <= y.length; a += S) {
            let c1 = 0, s1 = 0, c2 = 0, s2 = 0;
            for (let i = 0; i < W; i++) {
                const t = (a + i) / fs, v = y[a + i];
                c1 += v * Math.cos(2 * Math.PI * f1 * t); s1 += v * Math.sin(2 * Math.PI * f1 * t);
                c2 += v * Math.cos(2 * Math.PI * 2 * f1 * t); s2 += v * Math.sin(2 * Math.PI * 2 * f1 * t);
            }
            const d = Math.atan2(s2, c2) - 2 * Math.atan2(s1, c1);
            z.push([Math.cos(d), Math.sin(d)]);
        }
        const lock = z.length ? Math.hypot(mean(z.map(q => q[0])), mean(z.map(q => q[1]))) : 1;
        out.lock = round(lock, 2);
        // 박자가 묶여 있으면 보통 배음(진짜 f1 박동). 단, f1 쪽이 사인파처럼 매끈하면(배음 거의 없음) 묶여 있어도
        //  '한 박동 걸러 세기가 다른 맥파'일 수 있어 2f1 로 봄 — 진짜 맥파는 모양이 뾰족해 배음이 크므로 여기에 걸리지 않음
        if (lock >= 0.5 && !sine) return out;
        out.switch = true; out.why = sine ? 'sine' : 'unlocked';
        return out;
    }

    // ---------- 봉우리: 최소 간격 = 0.6 × 주기, 높은 것부터 고름 ----------
    function findPeaks(y, fs, period) {
        const n = y.length, minGap = Math.max(1, 0.6 * period * fs), sd = std(y), cand = [];
        for (let i = 1; i < n - 1; i++) if (y[i] > y[i - 1] && y[i] >= y[i + 1] && y[i] > 0.15 * sd) cand.push(i);
        cand.sort((a, b) => y[b] - y[a]);
        const kept = [];
        cand.forEach(i => { if (kept.every(k => Math.abs(k - i) >= minGap)) kept.push(i); });
        kept.sort((a, b) => a - b);
        return kept.map(i => {
            const a = y[i - 1], b = y[i], c = y[i + 1], d = (a - 2 * b + c) ? 0.5 * (a - c) / (a - 2 * b + c) : 0;
            return (i + d) / fs;
        });
    }

    // ---------- 신호 품질 (손가락 덮임·포화·움직임) ----------
    // frames: [{ r, g, b?, y, s? }] (s: 빨강이 꽉 찬(255) 화소의 몫 0~1)
    function quality(frames) {
        if (!frames || frames.length < 5) return { level: 'bad', text: '신호를 기다리는 중', covered: false };
        const R = mean(frames.map(f => f.r)), G = mean(frames.map(f => f.g)), Y = frames.map(f => f.y);
        const S = mean(frames.map(f => Number(f.s) || 0));
        const jumps = [];
        for (let i = 1; i < Y.length; i++) jumps.push(Math.abs(Y[i] - Y[i - 1]) / Math.max(1, Y[i - 1]));
        const jump = jumps.length ? Math.max(...jumps) : 0;
        // 덮임: 손가락을 지나온 빛은 빨강이 가장 셈. 예전 기준(빨강 > 25, 빨강 > 1.6 × 초록)은 갤럭시 Z 플립6 실내에서
        //  그래프가 깨끗한데도 '덮어 주세요'(🔴)가 나와(선생님 실측) 낮춤: 빨강 > 1 이고 빨강 ≥ 1.25 × 초록 이면 덮임,
        //  1.1~1.25 배는 '덮였는지 확인'(🟡). 판정 근거 숫자(R·G·B·rg)를 함께 돌려줌(회차·CSV 에 남김)
        const B = mean(frames.map(f => Number(f.b)).filter(Number.isFinite));
        // 아주 어두운 폰(빨강 2~10, 초록 0.1~0.5)도 판정되게: 비율은 초록을 0.05 아래로 내리지 않고 셈, 빨강은 1 보다 크면 됨
        const rg = R / Math.max(G, 0.05);
        const covered = R > 1 && rg >= 1.25 && !(Number.isFinite(B) && B > 0.5 && R < 1.1 * B);
        const maybe = !covered && R > 1 && rg >= 1.1;
        const nums = { covered, R: round(R, 1), G: round(G, 1), B: Number.isFinite(B) ? round(B, 1) : null, rg: round(rg, 2), S: round(S, 3), jump: round(jump, 3) };
        if (R < 8) return Object.assign({ level: covered ? 'fair' : 'bad', text: '너무 어두워요 — 밝은 곳에서 하거나 플래시를 켜세요' }, nums);
        if (maybe) return Object.assign({ level: 'fair', text: `손가락이 카메라를 다 덮었는지 확인하세요 (빨강/초록 ${round(rg, 2)})` }, nums);
        if (!covered) return Object.assign({ level: 'bad', text: `손가락으로 카메라를 완전히 덮어 주세요 (빨강/초록 ${round(rg, 2)})` }, nums);
        if (S > 0.6) return Object.assign({ level: 'fair', text: '너무 밝아 빨강이 꽉 찼어요 — 손가락을 조금 더 세게 누르거나 플래시를 끄세요' }, nums);
        if (jump > 0.12) return Object.assign({ level: 'fair', text: '움직임이 커요 — 폰과 손가락을 가만히' }, nums);
        return Object.assign({ level: 'good', text: '좋아요 — 그대로 가만히' }, nums);
    }

    // ---------- 손가락이 떨어진 곳 찾기 ----------
    // 처음 3초의 밝기(중앙값)를 기준으로, 0.5초 동안의 중앙값이 2배 넘게 밝아지거나 절반 아래로 어두워져 1초 넘게 그대로면 그 시각
    //  남는 앞부분이 6초보다 짧으면 자르지 않음(그때는 품질 판정이 알려 줌)
    function liftCut(fr) {
        if (fr.length < 30) return null;
        const t0 = fr[0].t, base = median(fr.filter(f => f.t - t0 < 3).map(f => Number(f.y)).filter(Number.isFinite));
        if (!(base > 0)) return null;
        const med = i => { const a = fr.filter(f => f.t >= fr[i].t && f.t < fr[i].t + 0.5).map(f => Number(f.y)); return median(a); };
        for (let i = 0; i < fr.length; i++) {
            if (fr[i].t - t0 < 3) continue;
            const m = med(i);
            if (!(m > 2 * base || m < 0.5 * base)) continue;
            // 1초 뒤에도 그대로인지
            const j = fr.findIndex(f => f.t >= fr[i].t + 1);
            if (j < 0) break;
            const m2 = med(j);
            if (!(m2 > 2 * base || m2 < 0.5 * base)) continue;
            const at = fr[i].t - 0.2;
            return at - t0 >= 6 ? { at, base: round(base, 2), after: round(m, 2) } : null;
        }
        return null;
    }

    // ---------- 노출 출렁임 점검 ----------
    // e: 프레임별 노출(exposureTime × iso 등, 없으면 null). fHR: 찾은 심박 주파수(Hz), sig: 거른 맥파(같은 고른 간격)
    function exposureCheck(t, e, fHR, sig, fs) {
        const ok = e.map((v, i) => Number.isFinite(v) && v > 0 ? i : -1).filter(i => i >= 0);
        if (ok.length < Math.max(10, 0.5 * e.length)) return { available: false, warn: false, text: '노출 값을 읽을 수 없어요 (이 폰·브라우저가 알려 주지 않음)' };
        const tt = ok.map(i => t[i]), ee = ok.map(i => Math.log(e[i]));
        const rs = resample(tt, ee, fs);
        const ev = ok.map(i => e[i]), m = mean(ev), varPct = (Math.max(...ev) - Math.min(...ev)) / m * 100;
        if (varPct < 1) return { available: true, warn: false, varPct: round(varPct, 2), text: '노출이 바뀌지 않았어요 (좋음)' };
        const filt = bandpass(detrend(rs.y, 2 * fs), fs);
        const sp = spectrum(filt, fs);
        let corr = NaN;
        if (sig && sig.length) {
            const n = Math.min(sig.length, filt.length), a = sig.slice(0, n), b = filt.slice(0, n), ma = mean(a), mb = mean(b);
            let sab = 0, saa = 0, sbb = 0;
            for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2; }
            corr = saa && sbb ? sab / Math.sqrt(saa * sbb) : NaN;
        }
        const fE = sp.peak, same = Number.isFinite(fE) && Number.isFinite(fHR) && Math.abs(fE - fHR) < 0.08;
        const strong = sp.ratio > 0.25;
        const warn = (same && strong) || Math.abs(corr) > 0.3;
        const bpmE = Number.isFinite(fE) ? Math.round(fE * 60) : null;
        return {
            available: true, warn, varPct: round(varPct, 1), bpm: bpmE, corr: round(corr, 2), same,
            text: warn ? `⚠ 노출이 분당 약 ${bpmE}회로 출렁였어요 (변화 ${round(varPct, 0)}%${Number.isFinite(corr) ? ', 맥파와 상관 ' + round(corr, 2) : ''}). 찾은 심박수가 자동 노출이 만든 가짜일 수 있어요.`
                : `노출이 ${round(varPct, 0)}% 바뀌었지만 심박과 같은 빠르기로 출렁이지는 않았어요`
        };
    }

    // ---------- 채널 신호: 밝기 I → -ln(I) (피가 많을수록 어두워지므로 뒤집어 봉우리 = 수축기) ----------
    function channelSeries(frames, ch) {
        // 아주 어두운 폰(선생님 Z 플립6: 빨강 평균 2~10, 선형으로 바꾸면 0.1 근처)도 잘리지 않게 바닥을 아주 낮게 (예전 0.5 는 보정 신호를 통째로 평평하게 만들었음)
        return frames.map(f => -Math.log(Math.max(1e-3, Number(f[ch]))));
    }

    // ---------- 노출 보정 (노출을 고정하지 못했을 때) ----------
    // 화면 밝기(0~255)는 감마가 걸린 값(sRGB)이라 먼저 빛의 세기에 비례하는 값(선형)으로 바꾼 뒤 노출(exposureTime × iso)로 나눈다.
    //  보정 밝기 = 선형 밝기 × (기준 노출 ÷ 이 프레임 노출)^β × 255   (기준 = 노출 값의 중앙값, β 는 보통 1 — 자료에서 맞춤)
    //  phyphox 의 Luminance(노출 보정 밝기)와 같은 생각
    const toLinear = v => { const c = Math.min(1, Math.max(0, v / 255)); return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    const toSrgb = l => { const c = Math.min(1, Math.max(0, l)); return 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055); };
    function exposureShare(frames) {
        const fr = frames || [];
        return fr.length ? fr.filter(f => Number.isFinite(Number(f.e)) && Number(f.e) > 0).length / fr.length : 0;
    }
    // 노출 값은 사진보다 조금 늦거나 이르게 읽힐 수 있다(폰이 알려 주는 설정 값 ↔ 실제 그 사진을 찍은 노출).
    //  그래서 노출 값을 −0.5~+0.5 초 밀어 보며, 보정한 밝기(로그)의 느리지 않은 흔들림이 가장 작아지는 밀기(lag)를 고른다.
    //  돌려주는 배열에 .lag(초) 를 붙임 (+ 면 노출 값이 사진보다 늦게 기록됨)
    function correctExposure(frames, opts) {
        opts = opts || {};
        const ok = frames.map((f, i) => (Number.isFinite(Number(f.e)) && Number(f.e) > 0 ? i : -1)).filter(i => i >= 0);
        if (!ok.length) return null;
        const ref = median(ok.map(i => Number(frames[i].e)));
        const te = ok.map(i => frames[i].t), le = ok.map(i => Math.log(Number(frames[i].e)));
        // 시각 t 의 노출(로그): 선형 보간, 범위 밖은 끝 값
        const eAt = t => {
            if (t <= te[0]) return le[0];
            if (t >= te[te.length - 1]) return le[le.length - 1];
            let lo = 0, hi = te.length - 1;
            while (hi - lo > 1) { const m = (lo + hi) >> 1; if (te[m] <= t) lo = m; else hi = m; }
            const f = (t - te[lo]) / Math.max(1e-9, te[hi] - te[lo]);
            return le[lo] + (le[hi] - le[lo]) * f;
        };
        const ly = frames.map(f => Math.log(Math.max(1e-6, toLinear(f.y))));
        let lag = Number.isFinite(opts.lag) ? opts.lag : 0, beta = Number.isFinite(opts.beta) ? opts.beta : 1;
        if (!Number.isFinite(opts.lag) && frames.length > 60 && (Math.max(...le) - Math.min(...le)) > 0.01) {
            // 어긋남 d 마다: 보정 밝기 = 로그 선형 밝기 − β × 로그 노출(t + d), β 는 최소제곱으로 (폰의 밝기 곡선이 sRGB 와 조금 달라도 맞게)
            //  1/60초 간격으로 찾은 뒤 그 둘레를 2 ms 간격으로 다시 (몇 ms 만 어긋나도 30% 출렁임이면 맥파만큼 남음)
            const t = frames.map(f => f.t), Y = detrend(resample(t, ly, FS).y, 2 * FS);
            const tryLag = d => {
                const E = detrend(resample(t, t.map(x => eAt(x + d)), FS).y, 2 * FS);
                let sxy = 0, sxx = 0;
                for (let i = 0; i < Y.length; i++) { sxy += Y[i] * E[i]; sxx += E[i] * E[i]; }
                const b = sxx > 0 ? Math.min(1.5, Math.max(0.3, sxy / sxx)) : 1;
                let v = 0; for (let i = 0; i < Y.length; i++) v += (Y[i] - b * E[i]) ** 2;
                return { v, b };
            };
            let best = { v: Infinity };
            for (let d = -0.5; d <= 0.5001; d += 1 / 60) { const r = tryLag(d); if (r.v < best.v) best = Object.assign(r, { d }); }
            const c0 = best.d;
            for (let d = c0 - 1 / 60; d <= c0 + 1 / 60 + 1e-9; d += 0.002) { const r = tryLag(d); if (r.v < best.v) best = Object.assign(r, { d }); }
            lag = best.d; beta = Number.isFinite(opts.beta) ? opts.beta : best.b;
        }
        const lref = Math.log(ref);
        const out = frames.map(f => {
            const k = Math.exp(beta * (lref - eAt(f.t + lag)));
            return Object.assign({}, f, { r: 255 * toLinear(f.r) * k, g: 255 * toLinear(f.g) * k, y: 255 * toLinear(f.y) * k });
        });
        out.lag = round(lag, 3) || 0;
        out.beta = round(beta, 3);
        return out;
    }
    // 노출 값이 측정 동안 바뀌었는지 (최대−최소)/평균 %
    function exposureVariation(frames) {
        const es = (frames || []).map(f => Number(f.e)).filter(e => Number.isFinite(e) && e > 0);
        return es.length ? (Math.max(...es) - Math.min(...es)) / mean(es) * 100 : null;
    }
    // 어떻게 계산할지: lock 'locked'(잠금 확인됨) 이면서 실제로 노출이 1% 넘게 바뀌지 않았으면 그대로,
    //  아니면 노출 값을 프레임마다 읽었을 때(절반 이상) 노출 보정, 못 읽었으면 보정 불가(원래 밝기 + 경고)
    function exposureMode(lock, frames) {
        const share = exposureShare(frames), v = exposureVariation(frames);
        if (lock === 'locked' && !(v > 1)) return { mode: 'locked', correct: false, text: '🔒 노출 고정됨' };
        // 잠금 확인은 못 했어도 노출 값이 측정 동안 1% 넘게 안 바뀌었으면 보정할 것이 없음 (선생님 자료: 셔터·ISO 가 회차 내내 그대로인데 '고정 안 됨 → 보정')
        if (v != null && v <= 1 && share >= 0.5) return { mode: 'steady', correct: false, text: '노출 값이 측정 동안 바뀌지 않음 → 보정 없이 그대로 계산' };
        if (share >= 0.5) return { mode: 'corrected', correct: true, text: lock === 'locked' ? '⚠ 잠갔지만 노출이 바뀜 → 노출 보정으로 계산' : '⚠ 고정 안 됨 → 노출 보정으로 계산' };
        return { mode: 'nocorrect', correct: false, text: '⚠ 고정 안 됨 · 노출 값을 읽을 수 없어 보정 못 함 (노출 출렁임 가능성)' };
    }

    // ---------- 한 번에 분석 ----------
    // frames: [{ t(초), r, g, y, e?(노출: exposureTime×iso), s? }], opts: { channel: 'auto'|'r'|'g'|'y', fs }
    function analyze(frames, opts) {
        opts = opts || {};
        const fs = opts.fs || FS;
        let fr = (frames || []).filter(f => f && Number.isFinite(f.t));
        const out = { ok: false, n: fr.length, bpm: null, level: 'bad', reasons: [] };
        // 도중에 손가락이 떨어지면(밝기가 갑자기 2배 넘게 뛰거나 절반 아래로) 그 뒤를 잘라 앞부분으로 계산 (선생님 자료 r5: 16초 뒤)
        const cut = liftCut(fr);
        if (cut) { fr = fr.filter(f => f.t < cut.at); out.cutAt = round(cut.at - (frames[0] ? frames[0].t : 0), 1); out.reasons.push(`${out.cutAt}초쯤 손가락이 떨어진 것 같아 그 뒤는 빼고 계산했어요`); }
        if (fr.length < 20) { out.reasons.push('자료가 너무 적어요'); return out; }
        const t = fr.map(f => f.t), dur = t[t.length - 1] - t[0];
        out.dur = round(dur, 2);
        out.fpsMean = round((fr.length - 1) / Math.max(1e-6, dur), 1);
        const gaps = []; for (let i = 1; i < t.length; i++) gaps.push(t[i] - t[i - 1]);
        out.gapMax = round(Math.max(...gaps), 3);
        if (dur < 5) { out.reasons.push('5초보다 짧아요'); return out; }
        // 채널 고르기: 셋 다 계산해 주파수 최대가 가장 뚜렷한 것 (포화된 채널은 뺌)
        // opts.correct: 노출 보정한 밝기로 계산 (포화·품질은 원래 밝기로 판단)
        const cor = opts.correct ? correctExposure(fr) : null;
        out.corrected = !!cor;
        if (cor) { out.expLag = cor.lag; out.expBeta = cor.beta; }
        const chans = opts.channel && opts.channel !== 'auto' ? [opts.channel] : ['r', 'g', 'y'];
        let best = null;
        // strict: 어둡거나 평평한 채널을 뺌. 모두 빠지면 빼지 않고 한 번 더 (그래도 계산은 하되 결과는 어두움 경고로)
        // 채널별 평균 밝기 (어두운 채널을 '가장 밝은 채널에 견줘' 판단)
        const chMean = {};
        chans.forEach(ch => { const v = fr.map(f => Number(f[ch])).filter(Number.isFinite); chMean[ch] = v.length ? mean(v) : 0; });
        const maxMean = Math.max(...chans.map(ch => chMean[ch]));
        const pick = strict => chans.forEach(ch => {
            const vals = fr.map(f => Number(f[ch]));
            if (!vals.every(Number.isFinite)) return;
            const satFrac = vals.filter(v => v >= 250).length / vals.length;
            if (chans.length > 1 && satFrac > 0.5) return;
            // 어두운 채널 빼기: 가장 밝은 채널의 0.2 배보다 어둡거나, 0.01 단위로 밝기 단계가 4가지도 안 되면 맥파 대신 계단·계산 잡음만 남아
            //  주파수 분석이 엉뚱한 봉우리를 뾰족하게 잡을 수 있다 (가짜 카메라 시험: 초록이 늘 7 → 37회, 선생님 자료 r5: 초록 0.5·빨강 2.4 → 초록을 골라 36회)
            //  절대 문턱(예: 12)은 쓰지 않음 — 선생님 폰은 빨강도 평균 2~10 이라 빨강까지 빠졌음
            const levels = new Set(vals.map(v => Math.round(v * 100))).size;
            if (strict && chans.length > 1 && (chMean[ch] < 0.2 * maxMean || levels < 4)) return;
            const rs = resample(t, channelSeries(cor || fr, ch), fs);
            const filt = bandpass(detrend(rs.y, 2 * fs), fs);
            if (chans.length > 1 && !(std(filt) > 1e-6)) return;   // 거의 평평함 (맥파 없음) — 다시 할 때도 뺌
            const sp = spectrum(filt, fs);
            const score = sp.ratio * (1 - satFrac);
            if (!best || score > best.score) best = { ch, rs, filt, sp, score };
        });
        pick(true);
        if (!best) pick(false);
        if (!best) { out.reasons.push('쓸 수 있는 색 채널이 없어요 (모두 꽉 참)'); return out; }
        const { filt, sp } = best;
        const ac = autocorr(filt, fs);
        const bpmFFT = sp.peak * 60, bpmAC = ac.period > 0 ? 60 / ac.period : NaN;
        // 기본 주파수 f0 정하기: FFT 와 자기상관이 맞으면 그대로.
        //  FFT 가 자기상관의 2·3 배면 둘 중 하나가 틀림 → FFT 주기에서의 자기상관이 0.3 보다 크면 자기상관이 두세 박동을 한 주기로 본 것(잡음),
        //  아니면 FFT 가 중복맥파 때문에 배음을 잡은 것
        let f0 = NaN;
        const fA = 1 / ac.period, fF = sp.peak;
        if (Number.isFinite(fA) && Number.isFinite(fF)) {
            const k = Math.round(fF / fA);
            if (Math.abs(fF - fA) / fA < 0.08) f0 = fA;
            else if ((k === 2 || k === 3) && Math.abs(fF / k - fA) / fA < 0.1) f0 = acAt(filt, Math.round(fs / fF)) > 0.3 || powAt(sp, fA) < 0.25 * powAt(sp, fF) ? fF : fA;
            else f0 = ac.value >= 0.5 ? fA : fF;
        } else f0 = Number.isFinite(fA) ? fA : fF;
        const P = 1 / f0;
        // 봉우리: 기본 주파수의 2.2 배 위를 한 번 더 걸러 잡음 봉우리를 줄이고, 최소 간격 0.6 × 주기
        let smooth = Number.isFinite(P) ? bandpass(filt, fs, [BAND[0], Math.min(BAND[1], Math.max(1.2, 2.2 * f0))]) : filt;
        let peaks = Number.isFinite(P) ? findPeaks(smooth, fs, P) : [];
        const ibi = []; for (let i = 1; i < peaks.length; i++) ibi.push(peaks[i] - peaks[i - 1]);
        let ibiOk = ibi.filter(x => x > 0.6 * P && x < 1.6 * P);
        let bpmPeaks = ibiOk.length >= 2 ? 60 / mean(ibiOk) : NaN;   // 평균 간격 (중앙값은 30 Hz 칸에 걸려 치우침)
        let cv = ibiOk.length >= 2 ? std(ibiOk) / mean(ibiOk) : NaN;
        // 최종: 봉우리 평균 간격이 기준(fRef)과 3% 안에서 맞으면 봉우리(박동 하나하나), 아니면 기준(주파수 분석 또는 자기상관)
        const cands = [bpmPeaks, bpmAC, bpmFFT].filter(Number.isFinite);
        let bpm = NaN, method = '';
        //  기준 fRef: FFT 가 f0 와 8% 안에서 맞으면 FFT(창 전체의 평균 빠르기, 자기상관보다 덜 흔들림), 아니면 f0
        const fRef = Number.isFinite(fF) && Math.abs(fF - f0) / f0 < 0.08 ? fF : f0;
        if (Number.isFinite(bpmPeaks) && Number.isFinite(fRef) && Math.abs(bpmPeaks - fRef * 60) / (fRef * 60) < 0.03) { bpm = bpmPeaks; method = '봉우리 간격'; }
        else if (Number.isFinite(fRef)) { bpm = fRef * 60; method = fRef === fF ? '주파수 분석' : '자기상관'; }
        if (!Number.isFinite(bpm)) { out.reasons.push('주기를 찾지 못했어요'); return out; }
        // 두 배 후보 검사: 맥파가 약하면(어두울 때) 심박의 절반 빠르기 흔들림이 더 세게 잡혀 X/2 로 나올 수 있다 → 2X 가 그럴듯하면 2X
        //  단, 노출이 바로 그 빠르기로 출렁이면(보정 안 한 계산) 그 값은 카메라가 만든 것이라 두 배로 바꾸지 않고 노출 경고로 둔다
        const expPre = cor ? null : exposureCheck(t, fr.map(f => (f.e == null ? NaN : Number(f.e))), bpm / 60, filt, fs);
        const dbl = expPre && expPre.warn && expPre.same ? { switch: false, from: bpm, skipped: '노출 출렁임과 같은 빠르기' } : doubleCheck(filt, fs, bpm / 60, sp);
        out.doubleCheck = dbl;
        if (dbl.switch) {
            const P2 = 30 / bpm;
            smooth = bandpass(filt, fs, [BAND[0], Math.min(BAND[1], 2.2 * 2 * bpm / 60)]);
            peaks = findPeaks(smooth, fs, P2);
            const ib = []; for (let i = 1; i < peaks.length; i++) ib.push(peaks[i] - peaks[i - 1]);
            ibiOk = ib.filter(x => x > 0.6 * P2 && x < 1.6 * P2);
            bpmPeaks = ibiOk.length >= 2 ? 60 / mean(ibiOk) : NaN;
            cv = ibiOk.length >= 2 ? std(ibiOk) / mean(ibiOk) : NaN;
            const b2 = dbl.f2 * 60;
            bpm = Number.isFinite(bpmPeaks) && Math.abs(bpmPeaks - b2) / b2 < 0.03 ? bpmPeaks : b2;
            method += ' → 두 배 후보 검사로 바꿈';
            out.doubled = true;
            out.reasons.push(`처음 찾은 ${round(dbl.from, 0)}회/분보다 두 배인 ${round(bpm, 0)}회/분이 더 그럴듯해 바꿨어요`);
        }
        // FFT 가 심박의 2배(중복맥파 때문에 두 번째 배음)를 잡았으면 맞는 것으로 봄
        const fftAgree = Number.isFinite(bpmFFT) && [1, 2, 3].some(k => Math.abs(bpmFFT / k - bpm) / bpm < 0.08);
        const spread = cands.length > 1 ? (Math.max(...cands) - Math.min(...cands)) / bpm : 0;
        // 신뢰도 0~1: 자기상관 높이 · 주파수 최대 뚜렷함 · 세 방법이 맞는 정도 · 박동 간격 고름
        let conf = 0.35 * ac.value + 0.25 * Math.min(1, sp.ratio * 1.5) + 0.25 * (fftAgree && spread < 0.08 ? 1 : fftAgree ? 0.6 : 0.2) +
            0.15 * (Number.isFinite(cv) ? Math.max(0, 1 - cv / 0.25) : 0);
        conf = Math.max(0, Math.min(1, conf));
        // 품질 (전체를 2초 조각으로)
        const qs = [];
        for (let a = t[0]; a + 2 <= t[t.length - 1] + 1e-9; a += 2) qs.push(quality(fr.filter(f => f.t >= a && f.t < a + 2)).level);
        const badShare = qs.length ? qs.filter(q => q === 'bad').length / qs.length : 1;
        const q = quality(fr);
        const exp = exposureCheck(t, fr.map(f => (f.e == null ? NaN : Number(f.e))), bpm / 60, filt, fs);
        let level = conf >= 0.65 ? 'good' : conf >= 0.45 ? 'fair' : 'bad';
        // 덮임 판정이 틀릴 수 있어(기종·밝기), 맥파가 뚜렷하면(신뢰도 0.6 이상) 🔴 대신 🟡 로
        if (badShare > 0.3 && conf < 0.6) level = 'bad';
        else if (!q.covered && !(conf >= 0.6)) level = 'bad';
        else if ((badShare > 0.3 || !q.covered) && level === 'good') level = 'fair';
        else if (badShare > 0.1 && level === 'good') level = 'fair';
        // 보정해서 계산했으면 출렁임은 알려 주되 경고로 치지 않음
        exp.wobble = exp.warn;
        if (cor && exp.available && exp.varPct >= 1) {
            exp.warn = false;
            exp.text = `노출이 ${round(exp.varPct, 0)}% 바뀌었어요` + (exp.bpm ? ` (분당 약 ${exp.bpm}회로 출렁임)` : '') + ` → 노출 보정으로 계산했어요 (노출 값 어긋남 ${cor.lag} 초)`;
        }
        if (exp.warn && level === 'good') level = 'fair';
        // AC/DC: 찾은 심박 빠르기 둘레(0.7~1.3 배)만 남긴 맥파의 크기 (다른 흔들림은 빼고)
        const fHR = bpm / 60, acdc = std(bandpass(filt, fs, [Math.max(0.3, 0.7 * fHR), Math.min(4.5, 1.3 * fHR)]));
        out.acdc = round(acdc, 5);
        const light = lightCheck(fr, acdc, opts.scene);
        // 아주 어두워도 맥파가 뚜렷하면(신뢰도 0.7 이상, 선생님 자료 r3·r6·r7) 🔴 대신 🟡
        if (light.level === 'dark') level = conf >= 0.7 ? (level === 'bad' ? 'bad' : 'fair') : 'bad';
        else if (light.level === 'dim' && level === 'good') level = 'fair';
        if (light.level !== 'ok') out.reasons.push(light.level === 'dark' ? '아주 어두워서 신뢰도 낮음' : '어두워서 신뢰도 낮음');
        if (!q.covered) out.reasons.push('손가락이 카메라를 덮지 않은 것 같아요');
        if (badShare > 0.1) out.reasons.push(`품질 나쁜 구간 ${Math.round(badShare * 100)}%`);
        if (exp.warn) out.reasons.push('노출이 심박 빠르기로 출렁임');
        if (!fftAgree) out.reasons.push('주파수 분석과 다른 값');
        Object.assign(out, {
            ok: true, bpm: round(bpm, 1), method, channel: best.ch, bpmFFT: round(bpmFFT, 1), bpmAC: round(bpmAC, 1), bpmPeaks: round(bpmPeaks, 1),
            acValue: round(ac.value, 3), peakRatio: round(sp.ratio, 3), conf: round(conf, 2), level, cv: round(cv, 3),
            ibi: ibiOk.map(x => Math.round(x * 1000)), peaks: peaks.map(x => round(x, 3)),
            fs, t0: best.rs.t0, wave: smooth, spec: { f: sp.f, p: sp.p }, quality: q, exposure: exp, light, badShare: round(badShare, 2)
        });
        return out;
    }

    // ---------- 회차 하나 계산: 노출 처리 방식을 정하고, 보정할 때는 보정 전·후를 둘 다 계산해 믿을 만한 쪽 ----------
    // 선생님 실측(갤럭시 Z 플립6): 실시간 그래프(보정 전 밝기)는 80회로 깨끗한데 '노출 보정으로 계산' 결과가 39회 🔴 →
    //  폰이 알려 주는 노출 값이 실제와 달라(자동 노출 중 옛 값 등) 보정이 오히려 신호를 망가뜨릴 수 있음.
    //  보정 쪽을 기본으로 하되, 보정 전 쪽이 신뢰도가 0.1 넘게 높고 노출이 그 빠르기로 출렁이지 않으면 보정 전을 씀
    // lock: 'locked' | 'unlocked' | 'csv-locked' …, opts: { scene }
    // ---------- 처음 정착 구간 (손가락을 누르고 노출이 자리 잡는 동안) ----------
    // 선생님 실측 r27: 빨강이 처음 0.2초 117 → 1초 안에 81 로 내려와 자리 잡음 → 그 구간이 FFT·자기상관을 흐려 신뢰도 0.5 (빼면 0.8)
    //  빨강(없으면 밝기)의 0.3초 이동평균이 '2초 뒤 중앙값'에서 10% 넘게 벗어난 마지막 때(처음 3초 안) 까지를 뺀다. 측정이 8초보다 짧으면 안 뺌
    function settleCut(frames) {
        const fr = (frames || []).filter(f => f && Number.isFinite(f.t));
        if (fr.length < 30) return 0;
        const t0 = fr[0].t, dur = fr[fr.length - 1].t - t0;
        if (dur < 8) return 0;
        const val = f => (Number.isFinite(f.r) ? f.r : f.y);
        const rest = fr.filter(f => f.t - t0 >= 2).map(val).filter(Number.isFinite);
        if (rest.length < 10) return 0;
        const base = median(rest);
        if (!(base > 0)) return 0;
        let cut = 0;
        for (let i = 0; i < fr.length && fr[i].t - t0 <= 3; i++) {
            const w = fr.filter(f => Math.abs(f.t - fr[i].t) <= 0.15).map(val).filter(Number.isFinite);
            if (w.length && Math.abs(mean(w) - base) > 0.1 * base) cut = fr[i].t - t0 + 0.1;
        }
        return cut > 0.2 ? round(Math.min(cut, 3), 2) : 0;
    }
    function analyzeRun(lock, frames, opts) {
        opts = opts || {};
        const sc = opts.keepStart ? 0 : settleCut(frames);
        if (sc > 0) { const t0 = frames[0].t; frames = frames.filter(f => f.t - t0 >= sc); }
        const a = analyzeRun0(lock, frames, opts);
        if (sc > 0) { a.settleCut = sc; a.reasons.push(`처음 ${sc}초(손가락·노출이 자리 잡는 동안)는 빼고 계산`); }
        return a;
    }
    function analyzeRun0(lock, frames, opts) {
        opts = opts || {};
        const mode = exposureMode(lock === 'locked' || lock === 'csv-locked' ? 'locked' : 'unlocked', frames);
        const a1 = analyze(frames, { correct: mode.correct, scene: opts.scene });
        let a = a1;
        if (mode.correct) {
            const a0 = analyze(frames, { correct: false, scene: opts.scene });
            const pick0 = a0.ok && (!a1.ok || (a0.conf >= a1.conf + 0.1 && !(a0.exposure && a0.exposure.warn && a0.exposure.same)));
            a = pick0 ? a0 : a1;
            const brief = x => ({ bpm: x.bpm, conf: x.conf, level: x.level, method: x.method, channel: x.channel, bpmFFT: x.bpmFFT, bpmAC: x.bpmAC, bpmPeaks: x.bpmPeaks,
                doubled: !!x.doubled, expBpm: x.exposure ? x.exposure.bpm : null, expWarn: !!(x.exposure && x.exposure.wobble) });
            a.alt = { raw: brief(a0), corrected: brief(a1), chosen: pick0 ? 'raw' : 'corrected' };
            if (pick0) a.reasons.push(`노출 보정 결과(${a1.bpm == null ? '-' : round(a1.bpm, 0)}회/분, 신뢰도 ${Math.round((a1.conf || 0) * 100)}%)보다 보정 전 결과가 더 믿을 만해 보정 전을 씀`);
        }
        a.mode = mode.correct && a.alt && a.alt.chosen === 'raw' ? { mode: 'raw', correct: false, text: '⚠ 고정 안 됨 → 노출 보정이 신호를 흐려 보정 전 밝기로 계산' } : mode;
        if (mode.mode === 'nocorrect') a.reasons.push('노출 값이 없어 보정 못 함 — 노출 출렁임이 섞였을 수 있음');
        return a;
    }

    // ---------- 손목 맥박 ----------
    const palpBpm = count15 => Number.isFinite(Number(count15)) && Number(count15) > 0 ? Number(count15) * 4 : null;
    const errorPct = (cam, ref) => Number.isFinite(cam) && Number.isFinite(ref) && ref > 0 ? round((cam - ref) / ref * 100, 1) : null;

    // ---------- 시뮬레이션: 가짜 맥파 + (선택) 가짜 노출 출렁임 ----------
    function rng(seed) { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
    // opts: { bpm, dur(초), fps, jitter(0~1: 간격이 1/fps 의 몇 배까지 흔들림), noise(밝기 비율), amp(맥파 크기 비율), dicrotic(0~1),
    //         expBpm(노출 출렁임 회/분, 0 이면 없음), expAmp(노출 변화 비율), expFollow(노출이 밝기에 남기는 몫), seed, hrv(박동 간격 흔들림 비율),
    //         physical(true: 선형 빛 × 노출 → 감마, 노출 보정 시험용), expLag(노출 값이 늦게 기록되는 시간, 초), lfNoise(느린 흔들림 크기, 비율), subharm(심박의 절반 빠르기 흔들림 크기 — 반 배수로 잘못 잡는 시험용) }
    function simulate(opts) {
        const o = Object.assign({ bpm: 72, dur: 30, fps: 30, jitter: 0.3, noise: 0.002, amp: 0.02, dicrotic: 0.35, expBpm: 0, expAmp: 0.3, expFollow: 0.15, seed: 1, hrv: 0.03, drift: 0.03 }, opts || {});
        const rand = rng(o.seed), frames = [];
        // lfNoise: 느린 흔들림(0.3~0.9 Hz, 숨쉬기·누르는 힘) — 어두울 때 약한 맥파가 이것에 묻힘
        const rand2 = rng((o.seed >>> 0) + 7919);   // 따로 뽑아 기존 시험의 가짜 신호가 바뀌지 않게
        const lf = Array.from({ length: 8 }, () => ({ f: 0.3 + 0.6 * rand2(), ph: 2 * Math.PI * rand2(), a: 0.5 + rand2() }));
        const lfAt = t => o.lfNoise ? o.lfNoise * lf.reduce((s, c) => s + c.a * Math.sin(2 * Math.PI * c.f * t + c.ph), 0) / 4 : 0;
        // 박동 시각 (간격이 조금씩 흔들림)
        const beats = [];
        let tb = -rand() * 60 / o.bpm;
        while (tb < o.dur + 2) { beats.push(tb); tb += 60 / o.bpm * (1 + o.hrv * (rand() * 2 - 1)); }
        const pulse = t => {
            let s = 0;
            for (let k = 0; k < beats.length; k++) {
                const T = (beats[k + 1] || beats[k] + 60 / o.bpm) - beats[k], ph = (t - beats[k]) / T;
                if (ph < -0.5 || ph > 1.5) continue;
                s += Math.exp(-(((ph - 0.15) / 0.09) ** 2)) + o.dicrotic * Math.exp(-(((ph - 0.5) / 0.08) ** 2));
            }
            return s;
        };
        let t = 0;
        const dt = 1 / o.fps;
        while (t <= o.dur) {
            const p = pulse(t);
            const expo = o.expBpm ? 1 + o.expAmp * Math.sin(2 * Math.PI * o.expBpm / 60 * t) : 1;
            const light = (1 + o.drift * Math.sin(2 * Math.PI * t / 23)) * (1 + lfAt(t) + (o.subharm || 0) * Math.sin(Math.PI * o.bpm / 60 * t + 1)) * (1 - o.amp * p) * (1 + o.expFollow * (expo - 1)) * (1 + o.noise * (rand() * 2 - 1));
            let r, g, b;
            if (o.physical) {
                // 실제 카메라처럼: 센서에 닿는 빛(선형) × 노출 → 감마(sRGB) 를 걸어 0~255. 자동 노출이 출렁이면 밝기도 그만큼 바뀜
                const L = light / (1 + o.expFollow * (expo - 1)) * expo;
                r = toSrgb(0.45 * L); g = toSrgb(0.012 * L); b = toSrgb(0.006 * L);
            } else { r = Math.min(255, 180 * light); g = Math.min(255, 30 * light); b = 20 * light; }
            // expLag: 폰이 알려 주는 노출 값이 사진보다 늦음(초) — 실제 폰·브라우저에서 생길 수 있는 어긋남
            const expoR = o.expBpm && o.expLag ? 1 + o.expAmp * Math.sin(2 * Math.PI * o.expBpm / 60 * (t - o.expLag)) : expo;
            const exposureTime = 333 * expoR, iso = 800;
            frames.push({ t: round(t, 4), r: round(r, 3), g: round(g, 3), b: round(b, 3), y: round(0.299 * r + 0.587 * g + 0.114 * b, 3), exposureTime: round(exposureTime, 2), iso, e: round(exposureTime * iso, 1), s: r >= 250 ? 1 : 0 });
            t += dt * (1 + o.jitter * (rand() * 2 - 1));
        }
        return frames;
    }

    // ---------- CSV (원본: t, R, G, Y, Y_corr, exposureTime, iso, locked, light) ----------
    function toCsv(frames, meta) {
        const lines = [];
        Object.keys(meta || {}).forEach(k => { if (meta[k] != null && meta[k] !== '') lines.push('# ' + k + ': ' + String(meta[k]).replace(/[\r\n]/g, ' ')); });
        // Y_corr: 노출 보정 밝기 (선형 밝기 × 기준 노출 ÷ 노출), 노출 값이 없으면 빈칸. locked: 노출 고정 여부(1/0)
        const cor = correctExposure(frames || []) || [];
        const locked = meta && meta.locked != null ? (meta.locked ? 1 : 0) : '';
        // light: 밝기 판정(ok/dim/dark, meta.light 로 받음 — 회차 전체에 하나라 모든 줄에 같은 값)
        const light = meta && meta.light ? String(meta.light) : '';
        lines.push('t_s,R,G,Y,Y_corr,exposureTime,iso,locked,light');
        (frames || []).forEach((f, i) => lines.push([round(f.t, 4), round(f.r, 3), round(f.g, 3), round(f.y, 3),
            cor[i] && Number(f.e) > 0 ? round(cor[i].y, 4) : '', f.exposureTime == null ? '' : f.exposureTime, f.iso == null ? '' : f.iso, locked, light].join(',')));
        return lines.join('\n') + '\n';
    }
    // 이 페이지의 CSV 와 phyphox 같은 다른 앱의 CSV(열 이름에 Time·Luma·Shutter·ISO)를 읽음 → { frames, meta, from }
    function parseCsv(text) {
        const raw = String(text || '').replace(/^﻿/, '').split(/\r?\n/), meta = {};
        const rows = [];
        raw.forEach(l => {
            const m = /^#\s*([^:]+):\s*(.*)$/.exec(l);
            if (m) { meta[m[1].trim()] = m[2].trim(); return; }
            if (l.trim()) rows.push(l);
        });
        if (!rows.length) return { frames: [], meta, error: '빈 파일' };
        const sep = rows[0].includes('\t') ? '\t' : (rows[0].split(';').length > rows[0].split(',').length ? ';' : ',');
        const cells = l => l.split(sep).map(s => s.trim().replace(/^"|"$/g, ''));
        const head = cells(rows[0]).map(h => h.toLowerCase());
        const find = (...re) => head.findIndex(h => re.some(r => r.test(h)));
        const iT = find(/^t(_s)?$/, /time/, /시간/), iR = find(/^r$/, /^red/), iG = find(/^g$/, /^green/), iY = find(/^y$/, /^luma/, /luminance/, /밝기/);
        const iE = find(/exposuretime/, /shutter/, /exposure/), iI = find(/^iso/);
        if (iT < 0 || (iY < 0 && iR < 0)) return { frames: [], meta, error: '시각(t)과 밝기(Y 또는 Luma, R) 열을 찾지 못했어요' };
        const num = s => { const x = Number(String(s == null ? '' : s).replace(',', '.')); return Number.isFinite(x) ? x : null; };
        const phyphox = head.some(h => /luma/.test(h)) && iR < 0;
        const frames = [];
        rows.slice(1).forEach(l => {
            const c = cells(l), t = num(c[iT]);
            if (t == null) return;
            let y = iY >= 0 ? num(c[iY]) : null, r = iR >= 0 ? num(c[iR]) : null, g = iG >= 0 ? num(c[iG]) : null;
            // phyphox 의 Luma 는 0~1 이면 0~255 로
            if (y != null && phyphox && y <= 1.5) y *= 255;
            if (y == null && r != null) y = r;
            if (r == null) r = y;
            if (g == null) g = phyphox ? null : y;
            const et = iE >= 0 ? num(c[iE]) : null, iso = iI >= 0 ? num(c[iI]) : null;
            const f = { t, r, g, y, exposureTime: et, iso, e: et != null ? et * (iso || 1) : null };
            frames.push(f);
        });
        return { frames, meta, from: phyphox ? 'phyphox' : 'heart-rate' };
    }

    // 저장 모양 프레임 [t(ms), R, G, Y, exposureTime, iso, s] ↔ 계산 모양 { t(초), r, g, y, exposureTime, iso, e, s }
    function unpack(raw) {
        return (Array.isArray(raw) ? raw : []).filter(a => Array.isArray(a) && Number.isFinite(Number(a[0]))).map(a => {
            const et = a[4] == null || a[4] === '' ? null : Number(a[4]), iso = a[5] == null || a[5] === '' ? null : Number(a[5]);
            return { t: Number(a[0]) / 1000, r: Number(a[1]), g: Number(a[2]), y: Number(a[3]), exposureTime: et, iso,
                e: Number.isFinite(et) && et > 0 ? et * (Number.isFinite(iso) && iso > 0 ? iso : 1) : null, s: Number(a[6]) || 0 };
        });
    }
    function pack(frames) {
        const t0 = frames.length ? frames[0].t : 0;
        return frames.map(f => [Math.round((f.t - t0) * 1000), round(f.r, 2), round(f.g, 2), round(f.y, 2),
            f.exposureTime == null ? null : round(f.exposureTime, 3), f.iso == null ? null : round(f.iso, 0), round(f.s, 2) || 0]);
    }

    return { liftCut, settleCut, analyzeRun, lightCheck, doubleCheck, toLinear, toSrgb, correctExposure, exposureVariation, exposureShare, exposureMode, pack, unpack, BAND, FS, resample, detrend, bandpass, spectrum, autocorr, findPeaks, quality, exposureCheck, analyze, palpBpm, errorPct, simulate, toCsv, parseCsv, fft, mean, median, std, round };
});
