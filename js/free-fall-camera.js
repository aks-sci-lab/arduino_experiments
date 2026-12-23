/* ========================================
   자유낙하 · 2차원 운동: 웹앱 안에서 바로 찍기 (2026-12-01 선생님 결정
   "동영상을 업로드 하지 말고 웹앱에서 바로 찍고 사용하도록")
   - 뒤 카메라 미리보기 → 🔒 노출 고정(말루스 방식: 노출·화이트밸런스·초점 따로, 기기 범위에 맞춤,
     움직임 번짐을 줄이려고 되면 짧은 노출 시간 + ISO 올림) → ● 녹화(최대 5초) → ■ 멈춤
   - 녹화하는 동안 프레임마다 줄인 그림(ImageData)과 그 프레임의 실제 시각을 모음 (영상 파일을 만들지 않고 seek 도 없음)
     시각: requestVideoFrameCallback 의 captureTime → mediaTime → expectedDisplayTime, 없으면 requestAnimationFrame + performance.now
   - 메모리: 기기 메모리에 맞춘 장 수만 남김(넘치면 앞에서부터 지움 = 마지막 몇 초가 남음)
   - 영상·사진은 폰 메모리에만, 서버로 보내지 않음. 페이지를 떠나면 사라짐
   - 카메라는 화면 가득 팝업 안에서 (2026-12-23 선생님 '자유낙하에서는 카메라 팝업 띄워서 하는걸로'):
     📷 카메라 켜기 → 팝업(안내 한 줄 · 카메라 화면 · 🔒 노출 고정 · ● 녹화) → ■ 멈추면 팝업이 닫히고 점 찍기로.
     ✕ 닫기 · 뒤로 가기로 닫으면 카메라를 끄고 처음으로. 수업 띠 · 단계 탭에 밀리지 않고 화면을 다 씀
   계산 도우미(pickClock·frameBudget·shortExposure·errorText·measuredFps)는 Node 시험에서도 씀
   ======================================== */
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.FreeFallCamera = api;
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const MAX_SECONDS = 5;          // 녹화 최대 길이 (초)
    const WANT_FPS = 120;           // 기기가 되는 만큼 높게 요청

    // 프레임 시각을 어느 시계로 잴지 첫 프레임에서 정함 (한 녹화 안에서는 같은 시계)
    function pickClock(meta) {
        if (meta && Number.isFinite(meta.captureTime) && meta.captureTime > 0) return 'captureTime';
        if (meta && Number.isFinite(meta.mediaTime) && meta.mediaTime > 0) return 'mediaTime';
        if (meta && Number.isFinite(meta.expectedDisplayTime) && meta.expectedDisplayTime > 0) return 'expectedDisplayTime';
        return 'now';
    }
    // 고른 시계로 이 프레임의 시각 (ms)
    function frameMs(clock, meta, now) {
        if (clock === 'mediaTime') return meta.mediaTime * 1000;
        if (clock === 'now' || !meta || !Number.isFinite(meta[clock])) return now;
        return meta[clock];
    }
    // 프레임 시각(초)들 → 실제 fps
    function measuredFps(times) {
        if (!times || times.length < 2) return null;
        const span = times[times.length - 1] - times[0];
        return span > 0 ? (times.length - 1) / span : null;
    }
    // 줄인 그림 크기 (긴 변 maxSide 이하, 짝수)
    function scaledSize(vw, vh, maxSide) {
        if (!(vw > 0 && vh > 0)) return { w: 0, h: 0 };
        const k = Math.min(1, maxSide / Math.max(vw, vh));
        return { w: Math.max(2, Math.round(vw * k / 2) * 2), h: Math.max(2, Math.round(vh * k / 2) * 2) };
    }
    // 기기 메모리(GB, 모르면 null)에 맞춰 남길 수 있는 장 수와 그림 긴 변
    function frameBudget(deviceMemory) {
        const mem = Number(deviceMemory) || 0;
        const mb = mem >= 8 ? 220 : mem >= 4 ? 160 : mem > 0 ? 90 : 120;   // 모르면(아이폰 사파리 등) 중간
        const side = mem > 0 && mem <= 2 ? 480 : 640;
        return { mb, side };
    }
    function maxFrames(w, h, mb) {
        const per = w * h * 4;
        if (!(per > 0)) return 0;
        return Math.max(60, Math.min(MAX_SECONDS * WANT_FPS, Math.floor(mb * 1e6 / per)));
    }
    // 기기 범위·단계에 맞춤 (말루스 fitCap 과 같음)
    function fitCap(v, cap) {
        if (v == null || !Number.isFinite(Number(v))) return undefined;
        v = Number(v);
        if (cap && typeof cap === 'object' && Number.isFinite(cap.min) && Number.isFinite(cap.max)) {
            if (cap.max < cap.min) return undefined;
            v = Math.min(cap.max, Math.max(cap.min, v));
            if (cap.step > 0) v = Math.min(cap.max, cap.min + Math.round((v - cap.min) / cap.step) * cap.step);
        }
        return v;
    }
    /* 움직임 번짐을 줄이는 노출: 지금 노출 시간이 목표(약 1/250초)보다 길면 줄이고, 그만큼 ISO 를 올려 밝기를 맞춤.
       exposureTime 단위는 브라우저 기준 100 µs (40 = 4 ms ≈ 1/250 초). 범위 밖이면 기기 범위에 맞춤.
       돌려주는 값: { exposureTime, iso } (못 정한 것은 빠짐) */
    function shortExposure(settings, caps) {
        const s = settings || {}, c = caps || {}, out = {};
        const et0 = Number(s.exposureTime), iso0 = Number(s.iso);
        if (!c.exposureTime) return out;
        let et = Number.isFinite(et0) && et0 > 0 ? Math.min(et0, 40) : 40;
        et = fitCap(et, c.exposureTime);
        if (et === undefined) return out;
        out.exposureTime = et;
        if (c.iso && Number.isFinite(et0) && et0 > 0 && Number.isFinite(iso0) && iso0 > 0) {
            const iso = fitCap(iso0 * et0 / et, c.iso);
            if (iso !== undefined) out.iso = iso;
        } else if (c.iso && Number.isFinite(iso0) && iso0 > 0) {
            out.iso = fitCap(iso0, c.iso);
        }
        return out;
    }
    // 카메라를 못 켤 때 쉬운 말
    function errorText(err, ctx) {
        ctx = ctx || {};
        if (ctx.insecure) return '🔒 카메라는 https 주소에서만 켜져요. 주소가 https:// 로 시작하는지 확인하세요 (수업 QR·aks-sci-lab.web.app).';
        if (ctx.noApi) return '이 브라우저에서는 카메라를 쓸 수 없어요. 크롬(안드로이드)·사파리(아이폰) 최신판으로 열어 주세요.';
        const n = err && err.name;
        if (n === 'NotAllowedError' || n === 'SecurityError' || n === 'PermissionDeniedError') return '카메라 사용을 막아 두었어요. 주소창 옆 🔒(또는 aA) → 카메라 → 허용으로 바꾼 뒤 다시 눌러 주세요.';
        if (n === 'NotFoundError' || n === 'DevicesNotFoundError' || n === 'OverconstrainedError') return '이 기기에서 카메라를 찾지 못했어요. 카메라가 있는 폰·태블릿으로 열어 주세요.';
        if (n === 'NotReadableError' || n === 'TrackStartError' || n === 'AbortError') return '다른 앱이 카메라를 쓰고 있어요. 카메라 앱·영상 통화를 닫고 다시 눌러 주세요.';
        return '카메라를 켜지 못했어요' + (err && err.message ? ' (' + err.message + ')' : '') + '. 페이지를 새로 고친 뒤 다시 해 보세요.';
    }

    /* 화면 부품. opts:
       { box, onFrames(frames, info), onRetake(), onStatus(text) }
       box 안의 요소: #cam-video #cam-on #cam-lock #cam-rec #cam-retake #cam-msg #cam-info #cam-left #cam-live #cam-start
       카메라를 켠 동안에는 #cam-msg · #cam-live · #cam-info 가 화면 가득 팝업(LabKit.popup full) 안으로 옮겨졌다가, 닫히면 제자리로 돌아옴 */
    function create(opts) {
        const doc = document;
        const found = {};   // 한 번 찾은 요소는 기억: 팝업이 닫히며 잠깐 문서 밖에 있어도 찾을 수 있게
        const $ = id => found[id] || (found[id] = doc.getElementById(id));
        const video = $('cam-video');
        const st = { stream: null, track: null, caps: {}, locked: false, lockNote: '', recording: false, frames: [], clock: null,
            t0: 0, timer: null, stopAt: 0, rvfc: false, handle: null, work: null, wctx: null, limit: 0, dropped: 0 };

        const msg = (t, ok) => { const m = $('cam-msg'); if (m) { m.textContent = t || ''; m.className = 'cam-msg' + (ok ? ' ok' : ''); } };
        // 화면 가득 팝업: 카메라를 켠 동안만. 안내 · 카메라 화면 · 단추를 팝업으로 옮겼다가 닫을 때 카드로 돌려놓음
        const home = $('cam-live').parentNode;
        let pop = null;
        function putBack() {
            home.insertBefore($('cam-live'), $('cam-retake'));
            home.appendChild($('cam-msg')); home.appendChild($('cam-info'));
        }
        function openPop() {
            const kit = typeof window !== 'undefined' ? window.LabKit : null;
            if (pop || !kit || typeof kit.popup !== 'function') return;   // 팝업 부품이 없으면 카드 안에서 그대로
            const body = doc.createElement('div');
            body.className = 'cam-pop';
            body.appendChild($('cam-msg')); body.appendChild($('cam-live')); body.appendChild($('cam-info'));
            const p = pop = kit.popup({ title: '📷 찍기', body, full: true });
            p.then(() => {
                if (pop !== p) return;          // 코드에서 닫음(찍기 끝 · 다시 켜기)
                pop = null; putBack();          // ✕ 닫기 · Esc · 뒤로 가기: 카메라를 끄고 처음으로
                stop(); show('start'); msg('');
            });
        }
        function closePop() {
            if (!pop) return;
            const p = pop; pop = null;
            putBack();
            p.close('done', true);
        }
        function show(mode) {   // 'start' | 'live' | 'done'
            $('cam-start').hidden = mode !== 'start';
            $('cam-live').hidden = mode !== 'live';
            $('cam-retake').hidden = mode !== 'done';
            if (mode === 'live') openPop(); else closePop();
        }
        function info() {
            const s = st.track && st.track.getSettings ? st.track.getSettings() : {};
            const bits = [];
            if (s.width && s.height) bits.push(s.width + '×' + s.height);
            if (s.frameRate) bits.push('요청 ' + WANT_FPS + ' fps → 카메라 ' + Math.round(s.frameRate) + ' fps');
            if (st.lockNote) bits.push(st.lockNote);
            $('cam-info').textContent = bits.join(' · ');
        }

        async function start() {
            if (typeof window !== 'undefined' && window.isSecureContext === false) { msg(errorText(null, { insecure: true })); return false; }
            if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { msg(errorText(null, { noApi: true })); return false; }
            stop();
            msg('카메라를 켜는 중…');
            try {
                st.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: {
                    facingMode: { ideal: 'environment' }, frameRate: { ideal: WANT_FPS }, width: { ideal: 1280 }, height: { ideal: 720 } } });
            } catch (e) {
                // 높은 fps·크기를 못 맞추는 기기: 뒤 카메라만 요청해 한 번 더
                try { st.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' } } }); }
                catch (e2) { msg(errorText(e2)); return false; }
            }
            st.track = st.stream.getVideoTracks()[0];
            st.caps = st.track && st.track.getCapabilities ? st.track.getCapabilities() : {};
            st.locked = false; st.lockNote = '';
            show('live');                     // 팝업을 먼저 띄우고(영상 요소를 옮긴 뒤) 영상을 붙임 — 재생 중에 옮기면 멈추는 브라우저가 있음
            video.srcObject = st.stream;
            video.muted = true; video.setAttribute('playsinline', '');
            try { await video.play(); } catch (e) { /* 자동 재생 막힘: 녹화 단추를 누르면 다시 */ }
            $('cam-rec').disabled = false;
            $('cam-lock').disabled = false;
            $('cam-lock').textContent = '🔒 노출 고정';
            msg('🔒 노출 고정 → ● 녹화를 누르세요.');   // 맞출 것(폰 고정 · 자 · 길 전체 · 밝은 곳)은 카메라 화면 위 안내 띠에
            info();
            return true;
        }
        function stop() {
            if (st.recording) finishRec(true);
            if (st.stream) st.stream.getTracks().forEach(t => { try { t.stop(); } catch (e) { /* 이미 멈춤 */ } });
            st.stream = null; st.track = null;
            if (video) video.srcObject = null;
        }

        async function tryLock(withValue, modeOnly) {
            const tries = withValue ? [withValue, modeOnly] : [modeOnly];
            let err = null;
            for (const c of tries) {
                if (!c || !Object.keys(c).length) continue;
                try { await st.track.applyConstraints({ advanced: [c] }); return { ok: true }; } catch (e) { err = e; }
            }
            return { ok: false, err };
        }
        async function lock() {
            if (!st.track) return;
            const c = st.caps || {}, s = st.track.getSettings ? st.track.getSettings() : {};
            const has = (k, v) => Array.isArray(c[k]) && c[k].includes(v);
            const parts = [];
            if (has('exposureMode', 'manual') || c.exposureTime || c.iso) {
                const full = {}, mode = {};
                if (has('exposureMode', 'manual')) { full.exposureMode = 'manual'; mode.exposureMode = 'manual'; }
                Object.assign(full, shortExposure(s, c));
                parts.push({ name: '노출', full, mode });
            }
            if (has('whiteBalanceMode', 'manual')) {
                const full = { whiteBalanceMode: 'manual' }, ct = fitCap(s.colorTemperature, c.colorTemperature);
                if (c.colorTemperature && ct !== undefined) full.colorTemperature = ct;
                parts.push({ name: '화이트밸런스', full, mode: { whiteBalanceMode: 'manual' } });
            }
            if (has('focusMode', 'manual')) {
                const full = { focusMode: 'manual' }, fd = fitCap(s.focusDistance, c.focusDistance);
                if (c.focusDistance && fd !== undefined) full.focusDistance = fd;
                parts.push({ name: '초점', full, mode: { focusMode: 'manual' } });
            }
            if (!parts.length) {
                st.lockNote = '노출 고정 안 됨(기기 지원 없음)';
                msg('이 폰·브라우저는 웹에서 노출 고정을 못 해요. 밝은 곳이면 그대로 찍어도 돼요 → ● 녹화', true);
                info(); return;
            }
            const done = [], failed = [];
            for (const p of parts) { const r = await tryLock(p.full, p.mode); (r.ok ? done : failed).push(p.name); }
            const n = st.track.getSettings ? st.track.getSettings() : {};
            st.locked = done.includes('노출');
            st.lockNote = st.locked ? '🔒 노출 고정' + (n.exposureTime ? ' ' + (n.exposureTime / 10).toFixed(1) + ' ms' : '') + (n.iso ? ' · ISO ' + Math.round(n.iso) : '') : '노출 고정 안 됨';
            $('cam-lock').textContent = st.locked ? '🔒 고정됨' : '🔒 노출 고정';
            if (st.locked) msg('노출을 고정했어요' + (failed.length ? ' (안 된 것: ' + failed.join(', ') + ')' : '') + '. 이제 ● 녹화를 누르고 공을 떨어뜨리세요.', true);
            else msg('노출 고정이 안 됐어요 (' + failed.join(', ') + '). 밝은 곳이면 그대로 찍어도 돼요 → ● 녹화');
            info();
        }

        function grab(meta) {
            if (!st.recording) return;
            const now = performance.now();
            if (!st.clock) st.clock = pickClock(meta);
            const ms = frameMs(st.clock, meta, now);
            const last = st.frames[st.frames.length - 1];
            if (last && !(ms > last.ms)) { next(); return; }   // 같은 프레임 두 번(rAF) 은 건너뜀
            st.wctx.drawImage(video, 0, 0, st.work.width, st.work.height);
            st.frames.push({ img: st.wctx.getImageData(0, 0, st.work.width, st.work.height), ms });
            if (st.frames.length > st.limit) { st.frames.shift(); st.dropped++; }
            const left = Math.max(0, (st.stopAt - now) / 1000);
            $('cam-left').textContent = '● 녹화 중 · 남은 ' + left.toFixed(1) + '초 · ' + st.frames.length + '장';
            if (now >= st.stopAt) { finishRec(); return; }
            next();
        }
        function next() {
            if (!st.recording) return;
            if (st.rvfc) st.handle = video.requestVideoFrameCallback((now, meta) => grab(meta));
            else st.handle = requestAnimationFrame(() => grab(null));
        }
        async function rec() {
            if (st.recording) { finishRec(); return; }
            if (!st.track || !video.videoWidth) { msg('카메라 화면이 아직 준비되지 않았어요. 잠깐 뒤 다시 눌러 주세요.'); try { await video.play(); } catch (e) { /* 무시 */ } return; }
            const b = frameBudget(navigator.deviceMemory);
            const sz = scaledSize(video.videoWidth, video.videoHeight, b.side);
            st.work = st.work || doc.createElement('canvas');
            st.work.width = sz.w; st.work.height = sz.h;
            st.wctx = st.work.getContext('2d', { willReadFrequently: true });
            st.limit = maxFrames(sz.w, sz.h, b.mb);
            st.frames = []; st.clock = null; st.dropped = 0;
            st.rvfc = typeof video.requestVideoFrameCallback === 'function';
            st.recording = true;
            st.stopAt = performance.now() + MAX_SECONDS * 1000;
            $('cam-rec').textContent = '■ 멈춤';
            $('cam-rec').classList.add('on');
            $('cam-lock').disabled = true;
            doc.documentElement.classList.add('ff-recording');
            msg('공을 놓으세요! 공이 바닥에 닿으면 바로 ■ 멈춤 (최대 ' + MAX_SECONDS + '초).', true);
            next();
        }
        function finishRec(silent) {
            if (!st.recording) return;
            st.recording = false;
            if (st.handle != null) {
                try { if (st.rvfc && video.cancelVideoFrameCallback) video.cancelVideoFrameCallback(st.handle); else cancelAnimationFrame(st.handle); } catch (e) { /* 무시 */ }
            }
            st.handle = null;
            $('cam-rec').textContent = '● 녹화';
            $('cam-rec').classList.remove('on');
            $('cam-left').textContent = '';
            doc.documentElement.classList.remove('ff-recording');
            if (silent) return;
            const fr = st.frames; st.frames = [];
            if (fr.length < 3) { msg('찍힌 장면이 너무 적어요. ● 녹화를 다시 눌러 주세요.'); $('cam-lock').disabled = false; return; }
            const ms0 = fr[0].ms;
            const frames = fr.map(f => ({ img: f.img, time: (f.ms - ms0) / 1000 }));
            const times = frames.map(f => f.time);
            const fps = measuredFps(times);
            const s = st.track && st.track.getSettings ? st.track.getSettings() : {};
            const out = { fps, clock: st.clock, n: frames.length, dropped: st.dropped, locked: st.locked,
                w: st.work.width, h: st.work.height, camFps: s.frameRate || null, exposureTime: s.exposureTime || null, iso: s.iso || null };
            stop();          // 카메라를 꺼 배터리·메모리를 아낌 (🔁 다시 찍기로 다시 켬)
            show('done');
            msg('찍었어요: ' + frames.length + '장, 실제 ' + (fps ? fps.toFixed(1) : '?') + ' fps' + (st.dropped ? ' (앞부분 ' + st.dropped + '장은 메모리 때문에 지움)' : '') + '. 이제 ② 점 찍기에서 기준 길이를 재고 점을 찍으세요.', true);
            if (opts.onFrames) opts.onFrames(frames, out);
        }

        $('cam-on').addEventListener('click', start);
        $('cam-lock').addEventListener('click', lock);
        $('cam-rec').addEventListener('click', rec);
        $('cam-retake').addEventListener('click', () => { if (opts.onRetake) opts.onRetake(); start(); });
        if (typeof window !== 'undefined') window.addEventListener('pagehide', stop);
        show('start');
        return { start, stop, lock, rec, state: st };
    }

    return { MAX_SECONDS, WANT_FPS, pickClock, frameMs, measuredFps, scaledSize, frameBudget, maxFrames, fitCap, shortExposure, errorText, create };
});
