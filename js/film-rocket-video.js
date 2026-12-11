/* 필름통 로켓 — 큰 시계를 겹친 녹화와 장면 고르기 (브라우저 전용)
   카메라 영상과 큰 시계를 캔버스에 함께 그리고, 그 캔버스를 MediaRecorder 로 녹화한다 → 시계가 영상 안에 찍힌다.
   장면의 시각 = 영상 재생 위치 − (시계를 시작한 때 − 녹화를 시작한 때). 영상은 이 폰에만 있고 어디로도 보내지 않는다.
   녹화가 안 되는 폰(MediaRecorder·captureStream 없음, 카메라 거절)은 supported() 가 false → 화면이 초시계 단추로 바꾼다.

   const cam = FilmRocketVideo.camera(캔버스, { clock: true });   await cam.open();   cam.record();   cam.startClock();   const clip = await cam.stop();
   const pick = FilmRocketVideo.player(video 요소, clip);   pick.seek(초); pick.step(±1); pick.clockAt() → 그 장면의 시계 값(초)
   2026-12-11 선생님 '최대 프레임으로 찍도록': 카메라에 이 폰이 낼 수 있는 가장 빠른 장면 수(fps)를 청하고(브라우저는 보통 60 까지),
   카메라가 새 장면을 줄 때마다 캔버스에 그려 그대로 녹화 → clip.fps = 실제로 녹화된 장면 수. cam.fps() = 카메라가 준다는 값.
   FilmRocketVideo.gif(clip, at, { before, after }) → '펑' 앞뒤 장면을 느리게 도는 움직이는 그림(GIF, js/gif-encode.js) */
(function (root) {
    'use strict';
    var FPS = 30;          // 장면 수를 모를 때 쓰는 값
    var WANT_FPS = 240;    // 청하는 가장 큰 값 (카메라·브라우저가 낼 수 있는 만큼만 줌)
    function supported() {
        try {
            return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder &&
                typeof HTMLCanvasElement.prototype.captureStream === 'function');
        } catch (e) { return false; }
    }
    function pickMime() {
        var list = ['video/webm;codecs=vp8', 'video/webm', 'video/mp4;codecs=avc1', 'video/mp4'];
        for (var i = 0; i < list.length; i++) { try { if (MediaRecorder.isTypeSupported(list[i])) return list[i]; } catch (e) { /* 다음 */ } }
        return '';
    }
    function fmt(sec) { return (sec < 0 ? 0 : sec).toFixed(2); }

    function camera(canvas, opts) {
        opts = opts || {};
        var g = canvas.getContext('2d'), video = document.createElement('video');
        video.muted = true; video.playsInline = true; video.setAttribute('playsinline', ''); video.setAttribute('muted', '');
        var stream = null, raf = 0, vfc = 0, rec = null, chunks = [], recStart = 0, clockStart = 0, stopped = null, mime = '', drawn = 0, camFps = 0;
        var useVfc = typeof video.requestVideoFrameCallback === 'function';
        // 카메라가 새 장면을 줄 때마다 한 번 그림 (그리는 만큼 녹화됨). 못 쓰는 브라우저는 화면 새로 고침마다
        //  (문서에 붙이지 않은 영상은 장면 알림이 안 오는 브라우저도 있어, 0.25초 넘게 안 오면 화면 새로 고침마다 그림)
        var lastVfc = 0, alive = false;
        function onVfc() { if (!alive) return; lastVfc = performance.now(); draw(); vfc = video.requestVideoFrameCallback(onVfc); }
        function tick() { if (!alive) return; if (!useVfc || performance.now() - lastVfc > 250) draw(); raf = requestAnimationFrame(tick); }
        function loop() { alive = true; if (useVfc) vfc = video.requestVideoFrameCallback(onVfc); raf = requestAnimationFrame(tick); }
        function stopLoop() { alive = false; cancelAnimationFrame(raf); raf = 0; if (vfc && video.cancelVideoFrameCallback) video.cancelVideoFrameCallback(vfc); vfc = 0; }
        function draw() {
            var vw = video.videoWidth, vh = video.videoHeight;
            if (!vw || !vh) return;
            // 너무 큰 화면은 줄여 녹화 (폰 메모리·발열)
            var scale = Math.min(1, 720 / Math.max(vw, vh)), W = Math.round(vw * scale), H = Math.round(vh * scale);
            if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
            g.drawImage(video, 0, 0, W, H);
            // 얼굴 가리기 (수업 팀 폰, js/film-rocket-face.js): 찾은 얼굴 자리를 캐릭터로 덮은 뒤 녹화 → 영상에 처음부터 가린 그림만
            if (opts.mask) { opts.mask.frame(video, W, H); opts.mask.draw(g); }
            if (rec && rec.state === 'recording') drawn++;
            if (opts.clock === false) return;
            var now = performance.now(), t = clockStart ? (now - clockStart) / 1000 : 0;
            var fs = Math.round(H * 0.11), pad = Math.round(fs * 0.3), txt = (clockStart ? fmt(t) : '0.00') + '초';
            g.font = 'bold ' + fs + 'px system-ui, sans-serif';
            var tw = g.measureText(txt).width;
            g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(pad, pad, tw + pad * 2, fs + pad * 1.4);
            g.fillStyle = clockStart ? '#ffeb3b' : '#ffffff'; g.textBaseline = 'top';
            g.fillText(txt, pad * 2, pad * 1.6);
            if (rec && rec.state === 'recording') {
                g.fillStyle = '#e53935'; g.beginPath(); g.arc(W - pad * 2, pad * 2, pad * 0.9, 0, Math.PI * 2); g.fill();
            }
        }
        return {
            async open() {
                var want = { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: WANT_FPS } };
                stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: want });
                var track = stream.getVideoTracks()[0];
                // 카메라가 알려 주는 가장 큰 값이 지금보다 크면 한 번 더 청함 (안 되면 그대로)
                try {
                    var cap = track && track.getCapabilities ? track.getCapabilities() : null, max = cap && cap.frameRate && cap.frameRate.max;
                    var now = track.getSettings().frameRate || 0;
                    if (max && max > now + 1) await track.applyConstraints({ width: want.width, height: want.height, frameRate: { ideal: Math.min(max, WANT_FPS) } });
                } catch (e) { /* 그대로 */ }
                try { camFps = Math.round((track && track.getSettings().frameRate) || 0); } catch (e) { camFps = 0; }
                video.srcObject = stream;
                await video.play().catch(function () { /* 자동 재생이 막혀도 그리기는 시도 */ });
                stopLoop(); loop(); draw();
                return true;
            },
            record() {
                chunks = []; mime = pickMime();
                // 장면 수를 정하지 않음 = 캔버스에 새로 그릴 때마다 한 장면 (카메라 장면 수 그대로)
                var cs = canvas.captureStream();
                var bps = Math.round(2500000 * Math.max(1, (camFps || FPS) / FPS));
                rec = mime ? new MediaRecorder(cs, { mimeType: mime, videoBitsPerSecond: bps }) : new MediaRecorder(cs);
                rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
                stopped = new Promise(function (res) { rec.onstop = res; });
                rec.start(250);
                recStart = performance.now(); clockStart = 0; drawn = 0;
                if (opts.mask) opts.mask.reset();
            },
            // 시계 시작 (뚜껑을 닫는 순간 — 1차시). 녹화 중이 아니어도 된다
            startClock() { clockStart = performance.now(); return clockStart; },
            clockRunning() { return !!clockStart; },
            elapsed() { return clockStart ? (performance.now() - clockStart) / 1000 : 0; },
            recording() { return !!(rec && rec.state === 'recording'); },
            // 카메라가 준다는 장면 수 (모르면 0)
            fps() { return camFps; },
            async stop() {
                if (!rec) return null;
                var end = performance.now();
                if (rec.state !== 'inactive') rec.stop();
                await stopped;
                var blob = new Blob(chunks, { type: (rec.mimeType || mime || 'video/webm').split(';')[0] });
                var dur = (end - recStart) / 1000;
                var clip = { blob: blob, url: URL.createObjectURL(blob), duration: dur, clockOffset: clockStart ? (clockStart - recStart) / 1000 : null, type: blob.type,
                    // 실제로 녹화된 장면 수 (초당). ◀ ▶ 한 장면씩·GIF 장면 간격에 씀
                    fps: dur > 0.3 && drawn > 3 ? Math.min(Math.round(drawn / dur), camFps || 1e9) : (camFps || FPS), camFps: camFps,
                    // 녹화 내내 얼굴 찾기가 돌았는지 (false 면 이 영상은 선생님께 보내지 않음)
                    masked: !!(opts.mask && opts.mask.ok()) };
                rec = null;
                return clip;
            },
            close() {
                stopLoop();
                try { if (rec && rec.state !== 'inactive') rec.stop(); } catch (e) { /* 무시 */ }
                if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
                stream = null; video.srcObject = null;
            }
        };
    }

    /* 녹화한 영상 앞뒤로 넘기기. webm 은 길이(duration)가 비어 있는 경우가 있어 끝으로 한 번 보내 길이를 알아낸다 */
    function player(video, clip) {
        video.muted = true; video.playsInline = true; video.setAttribute('playsinline', '');
        video.src = clip.url;
        var dur = clip.duration;
        var ready = new Promise(function (res) {
            var done = false, finish = function () { if (!done) { done = true; res(); } };
            video.addEventListener('loadedmetadata', function () {
                if (isFinite(video.duration) && video.duration > 0) { dur = video.duration; finish(); return; }
                var fix = function () { if (isFinite(video.duration) && video.duration > 0) { dur = video.duration; video.removeEventListener('durationchange', fix); video.currentTime = 0; finish(); } };
                video.addEventListener('durationchange', fix);
                try { video.currentTime = 1e7; } catch (e) { finish(); }
                setTimeout(finish, 2500);
            }, { once: true });
            video.addEventListener('error', finish, { once: true });
            setTimeout(finish, 4000);
        });
        function clampT(t) { return Math.max(0, Math.min(Math.max(0, dur - 0.01), t)); }
        function seek(t) {
            t = clampT(t);
            return new Promise(function (res) {
                var done = false, ok = function () { if (!done) { done = true; res(video.currentTime); } };
                video.addEventListener('seeked', ok, { once: true });
                setTimeout(ok, 800);
                video.currentTime = t;
            });
        }
        return {
            ready: ready,
            duration: function () { return dur; },
            time: function () { return video.currentTime; },
            seek: seek,
            step: function (frames) { return seek(video.currentTime + frames / (clip.fps || FPS)); },
            fps: function () { return clip.fps || FPS; },
            // 이 장면의 시계 값 (초). 시계를 시작하지 않았으면 영상 처음부터의 시간
            clockAt: function () { return Math.max(0, video.currentTime - (clip.clockOffset || 0)); },
            // 지금 장면을 캔버스로 (세 점 누르기용)
            grab: function (canvas) {
                var w = video.videoWidth || 360, h = video.videoHeight || 640;
                canvas.width = w; canvas.height = h;
                canvas.getContext('2d').drawImage(video, 0, 0, w, h);
                return { w: w, h: h };
            }
        };
    }

    /* ---------- 도전 장면 보내기용 (얼굴을 가린 녹화에서만 만듦) ---------- */
    function blobToDataUrl(blob) {
        return new Promise(function (res, rej) { var fr = new FileReader(); fr.onload = function () { res(String(fr.result)); }; fr.onerror = function () { rej(fr.error); }; fr.readAsDataURL(blob); });
    }
    function hiddenVideo(clip) {
        var v = document.createElement('video');
        v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto';
        var url = URL.createObjectURL(clip.blob);
        // 화면 밖에 붙여 둠 (아이폰 사파리는 문서에 없는 영상을 재생하지 않기도 함)
        v.style.cssText = 'position:fixed;left:-10px;top:-10px;width:2px;height:2px;opacity:0;pointer-events:none';
        try { document.body.appendChild(v); } catch (e) { /* 무시 */ }
        v.src = url;
        return { v: v, pl: player(v, { url: url, duration: clip.duration, clockOffset: clip.clockOffset, fps: clip.fps }), done: function () { try { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); } catch (e) { /* 무시 */ } URL.revokeObjectURL(url); } };
    }
    function fit(w, h, side) { var k = Math.min(1, side / Math.max(w, h)); return { w: Math.max(2, Math.round(w * k / 2) * 2), h: Math.max(2, Math.round(h * k / 2) * 2) }; }
    // 사진 한 장: at 초의 장면 → 긴 변 side px JPEG (maxChars 넘으면 화질을 낮춤)
    async function photo(clip, at, o) {
        o = o || {}; var side = o.side || 640, max = o.maxChars || 200000;
        var hv = hiddenVideo(clip);
        try {
            await hv.pl.ready; await hv.pl.seek(at);
            var w = hv.v.videoWidth, h = hv.v.videoHeight;
            if (!w || !h) return null;
            var sz = fit(w, h, side), cv = document.createElement('canvas');
            cv.width = sz.w; cv.height = sz.h; cv.getContext('2d').drawImage(hv.v, 0, 0, sz.w, sz.h);
            for (var q = 0.8; q >= 0.3; q -= 0.1) {
                var url = cv.toDataURL('image/jpeg', q);
                if (/^data:image\/jpeg;base64,/.test(url) && url.length <= max) return { data: url, type: 'image/jpeg', w: sz.w, h: sz.h };
            }
            return null;
        } finally { hv.done(); }
    }
    // 짧은 영상: from~to 초를 작게(긴 변 side px) 다시 녹화. maxChars 넘으면 더 작게·낮은 화질로 한 번 더
    async function cut(clip, from, to, o) {
        o = o || {};
        if (!(window.MediaRecorder && typeof HTMLCanvasElement.prototype.captureStream === 'function')) return null;
        var tries = [{ side: o.side || 360, bps: 600000 }, { side: 240, bps: 300000 }], max = o.maxChars || 800000;
        for (var i = 0; i < tries.length; i++) {
            var r = await cutOnce(clip, from, to, tries[i]);
            if (r && r.data.length <= max) return r;
        }
        return null;
    }
    async function cutOnce(clip, from, to, t) {
        var hv = hiddenVideo(clip);
        try {
            await hv.pl.ready;
            var dur = hv.pl.duration(); from = Math.max(0, from); to = Math.min(dur, to);
            if (!(to - from > 0.3)) return null;
            await hv.pl.seek(from);
            var w = hv.v.videoWidth, h = hv.v.videoHeight;
            if (!w || !h) return null;
            var sz = fit(w, h, t.side), cv = document.createElement('canvas'), g = cv.getContext('2d');
            cv.width = sz.w; cv.height = sz.h; g.drawImage(hv.v, 0, 0, sz.w, sz.h);
            var mime = pickMime(), cs = cv.captureStream(FPS), chunks = [];
            var rec = mime ? new MediaRecorder(cs, { mimeType: mime, videoBitsPerSecond: t.bps }) : new MediaRecorder(cs, { videoBitsPerSecond: t.bps });
            rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
            var stopped = new Promise(function (res) { rec.onstop = res; });
            rec.start(250);
            await new Promise(function (res) {
                var raf = 0, end = function () { cancelAnimationFrame(raf); hv.v.pause(); res(); };
                var tick = function () {
                    g.drawImage(hv.v, 0, 0, sz.w, sz.h);
                    if (hv.v.currentTime >= to - 0.02 || hv.v.ended) { end(); return; }
                    raf = requestAnimationFrame(tick);
                };
                hv.v.addEventListener('ended', end, { once: true });
                setTimeout(end, (to - from) * 1000 + 4000);   // 재생이 멈춰도 끝냄
                hv.v.play().then(tick, end);
            });
            if (rec.state !== 'inactive') rec.stop();
            await stopped;
            var blob = new Blob(chunks, { type: (rec.mimeType || mime || 'video/webm').split(';')[0] });
            if (!blob.size) return null;
            var data = await blobToDataUrl(blob);
            var type = blob.type === 'video/mp4' ? 'video/mp4' : 'video/webm';
            data = data.replace(/^data:[^;,]*(;[^,]*)?;base64,/, 'data:' + type + ';base64,');
            return { data: data, type: type, w: sz.w, h: sz.h, dur: Math.round((to - from) * 10) / 10 };
        } finally { hv.done(); }
    }

    /* ---------- '펑' 순간 움직이는 그림 (GIF) ----------
       at 초 앞 before 초 ~ 뒤 after 초를 녹화된 장면 하나하나(clip.fps 간격)로 뽑아, 느리게(slow 배) 도는 GIF.
       GIF 는 0.02초보다 짧은 간격을 못 쓰므로 간격 = 1/fps × slow (0.02초 이상). maxChars 넘으면 더 작게·장면을 덜어 한 번 더.
       → { data, type: 'image/gif', w, h, frames, fps, slow, from, to } (못 만들면 null) */
    async function gif(clip, at, o) {
        o = o || {};
        var E = root.GifEncode; if (!E) return null;
        var fps = clip.fps || FPS, max = o.maxChars || 880000;
        var tries = o.tries || [{ side: o.side || 240, every: 1 }, { side: 180, every: 1 }, { side: 160, every: 2 }, { side: 120, every: 3 }];
        var hv = hiddenVideo(clip), got = null;
        try {
            await hv.pl.ready;
            var dur = hv.pl.duration();
            var from = Math.max(0, at - (o.before == null ? 0.3 : o.before)), to = Math.min(dur, at + (o.after == null ? 0.5 : o.after));
            if (!(to - from > 0.05)) return null;
            var w = 0, h = 0, raw = [], seen = 0;
            // 한 장면씩 찾아가 큰 캔버스에 그려 둠 (뒤에서 크기만 줄여 다시 씀)
            var big = Math.max.apply(null, tries.map(function (t) { return t.side; })), n = Math.min(240, Math.round((to - from) * fps) + 1);
            for (var i = 0; i < n; i++) {
                var t = from + i / fps;
                if (t > to + 1e-6) break;
                await hv.pl.seek(t);
                if (!w) { w = hv.v.videoWidth; h = hv.v.videoHeight; if (!w || !h) return null; }
                var sz = fit(w, h, big), cv = document.createElement('canvas');
                cv.width = sz.w; cv.height = sz.h; cv.getContext('2d').drawImage(hv.v, 0, 0, sz.w, sz.h);
                raw.push(cv); seen++;
                if (o.onProgress) o.onProgress(seen / n * 0.6);
            }
            if (raw.length < 2) return null;
            for (var k = 0; k < tries.length && !got; k++) {
                var tr = tries[k], every = tr.every || 1, s2 = fit(raw[0].width, raw[0].height, tr.side), frames = [];
                var slow = o.slow || 4, delay = Math.max(2, Math.round(100 * every / fps * slow));
                for (var j = 0; j < raw.length; j += every) {
                    var c2 = document.createElement('canvas'); c2.width = s2.w; c2.height = s2.h;
                    var g2 = c2.getContext('2d', { willReadFrequently: true }); g2.drawImage(raw[j], 0, 0, s2.w, s2.h);
                    frames.push({ rgba: g2.getImageData(0, 0, s2.w, s2.h).data, delay: delay });
                }
                frames[frames.length - 1].delay = Math.max(delay, 80);   // 끝 장면에서 잠깐 멈춤
                var bytes = E.encode(frames, s2.w, s2.h);
                var data = E.dataUrl(bytes);
                if (data.length <= max) got = { data: data, type: 'image/gif', w: s2.w, h: s2.h, frames: frames.length, fps: fps, slow: Math.round(delay * fps / every / 100 * 10) / 10, from: from, to: to };
                if (o.onProgress) o.onProgress(0.6 + 0.4 * (k + 1) / tries.length);
            }
            return got;
        } finally { hv.done(); }
    }

    root.FilmRocketVideo = { supported: supported, camera: camera, player: player, photo: photo, cut: cut, gif: gif, FPS: FPS };
})(typeof self !== 'undefined' ? self : this);
