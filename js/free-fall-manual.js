/* ========================================
   자유낙하 및 2차원 운동 분석
   - 보고서 순서 7단계 화면 (LabUI.initSteps), 1. 목적 맨 위에서 실험 종류(자유낙하 / 2차원 운동) 고르기
   - 📷 웹앱 안에서 바로 찍기(js/free-fall-camera.js): 프레임마다 실제 시각 → t, 영상 파일 올리기 없음
   - 모바일 터치 확대 선택
   - 픽셀-실제 길이 보정 (자 양 끝을 눌러 mm/px 재기)
   - 측정값 표, 2차 함수·직선 맞춤으로 g·수평 속도 계산
   - 👥 조 공유(js/class-share.js): 내 결과를 사이트 저장소·같은 조 노트북으로, 받은 결과는 6. 결과의 '조 결과 모아 보기'
   ======================================== */

const stepSlider = document.getElementById('step-slider');
const stepVal = document.getElementById('step-val');
const pixelToMmInput = document.getElementById('pixel-to-mm');

const btnManualTrack = document.getElementById('btn-manual-track');
const btnStrobo = document.getElementById('btn-strobo');
const btnCsv = document.getElementById('btn-csv');
const btnDownloadStrobo = document.getElementById('btn-download-strobo');
const btnPrevFrame = document.getElementById('btn-prev-frame');
const btnNextFrame = document.getElementById('btn-next-frame');
const btnUndoPoint = document.getElementById('btn-undo-point');
const btnClearPoints = document.getElementById('btn-clear-points');

const statusMsg = document.getElementById('status-msg');
const trackControls = document.getElementById('track-controls');
const frameNavControls = document.getElementById('frame-nav-controls');
const stroboContainer = document.getElementById('strobo-container');
const trackingInfo = document.getElementById('tracking-info');
const selectedCount = document.getElementById('selected-count');
const frameInput = document.getElementById('frame-input');
const frameTotal = document.getElementById('frame-total');

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d', { willReadFrequently: true });

const canvasStrobo = document.getElementById('canvas-strobo');
const ctxStrobo = canvasStrobo.getContext('2d', { willReadFrequently: true });
const chartWrapper = document.getElementById('chart-wrapper');

const zoomOverlay = document.getElementById('zoom-overlay');
const zoomCanvas = document.getElementById('zoom-canvas');
const zoomCtx = zoomCanvas.getContext('2d', { willReadFrequently: true });

let frames = [];
let dataPoints = [];
let chartInstance = null;
let fps = 30;            // 찍은 장면의 실제 fps (프레임 시각으로 잰 값)
let camInfo = null;      // 찍을 때 정보 { fps, n, locked, w, h, camFps, … } (js/free-fall-camera.js)
let currentFrameIndex = 0;
let isSelectingMode = false;
let currentAnalysisMode = 'free-fall';

const ZOOM_RADIUS = 110;
const ZOOM_SCALE = 3;

/* ========================================
   실험 종류 고르기 (1. 목적 맨 위의 .seg: 자유낙하 / 2차원 운동)
   - 고른 종류는 이 브라우저에 기억
   - data-mode="free-fall|projectile" 인 글은 고른 종류일 때만 보임
   ======================================== */
const MODE_KEY = 'free-fall:mode';
let analysisDone = false;   // '합성 실행'을 한 번 했는지 (종류를 바꾸면 그래프를 다시 그림)

function setAnalysisMode(mode, save) {
    if (mode !== 'free-fall' && mode !== 'projectile') mode = 'free-fall';
    currentAnalysisMode = mode;
    document.querySelectorAll('.tab-btn').forEach(b => {
        const on = b.dataset.tab === mode;
        b.classList.toggle('active', on);
        if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    document.querySelectorAll('[data-mode]').forEach(el => { el.hidden = el.dataset.mode !== mode; });

    const chartTitle = document.getElementById('chart-title');
    chartTitle.innerText = mode === 'free-fall' ? '자유낙하 t-y 그래프' : '2차원 운동 궤적 (X-Y 그래프)';
    document.getElementById('data-mode-label').innerText = mode === 'free-fall' ? '(자유낙하)' : '(2차원 운동)';
    document.getElementById('table-note').innerText = mode === 'free-fall'
        ? 't 는 첫 프레임부터 지난 시간, x·y 는 화면 왼쪽 위를 원점으로 한 위치(아래가 +)입니다.'
        : 't 는 첫 프레임부터 지난 시간, x·y 는 첫 점을 원점으로 한 위치(오른쪽·위쪽이 +)입니다.';

    if (save) {
        try { localStorage.setItem(MODE_KEY, mode); } catch (e) { /* 저장 불가: 이 화면에서만 적용 */ }
    }
    renderDataTable();
    if (typeof renderGroupResults === 'function') renderGroupResults();
    if (viewRun && viewRun.mode !== mode) setViewRun(null);   // 다른 종류로 바꾸면 보던 회차는 내려놓음
    if (((analysisDone && dataPoints.length > 0) || viewRun) && typeof Chart !== 'undefined') drawGraph();
}

document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        e.preventDefault();
        setAnalysisMode(btn.dataset.tab, true);
    });
});

/* ========================================
   측정값 계산 (표·CSV·그래프가 같은 값을 쓰도록)
   - 자유낙하: 화면 좌표 그대로(아래가 +)
   - 2차원 운동: 첫 점 기준, 오른쪽·위쪽이 +
   ======================================== */
function measuredRows() {
    if (dataPoints.length === 0 || frames.length === 0) return [];
    const startTime = frames[0].time;
    const pixelToMm = parseFloat(pixelToMmInput.value) || 1;
    const first = dataPoints[0];
    return dataPoints.map(dp => {
        const t = dp.time - startTime;
        if (currentAnalysisMode === 'free-fall') {
            return { t, x: dp.x * pixelToMm, y: dp.y * pixelToMm };
        }
        return { t, x: (dp.x - first.x) * pixelToMm, y: (first.y - dp.y) * pixelToMm };
    });
}

function renderDataTable() {
    const body = document.getElementById('data-table-body');
    // 📈 보기로 고른 회차(폰에서 온 회차 포함)가 있으면 그 점, 아니면 지금 찍은 점
    const v = typeof viewRun !== 'undefined' ? viewRun : null;
    const rows = (v ? v.rows : measuredRows()).slice().sort((a, b) => a.t - b.t);
    if (rows.length === 0) {
        body.innerHTML = '<tr><td colspan="4" style="text-align:center">' + (isLaptop() ? '아직 들어온 회차가 없습니다. 위 QR 로 폰에서 측정해 보내세요.' : '아직 찍은 점이 없습니다.') + '</td></tr>';
        return;
    }
    body.innerHTML = rows.map((r, i) =>
        `<tr><td>${i + 1}</td><td>${r.t.toFixed(4)}</td><td>${r.x.toFixed(2)}</td><td>${r.y.toFixed(2)}</td></tr>`
    ).join('');
}

/* 최소제곱법 다항식 맞춤 (degree 1: y = a + bt, degree 2: y = a + bt + ct²)
   돌려주는 값: { coef: [a, b, c], r2 } 또는 점이 모자라면 null */
function polyFit(xs, ys, degree) {
    const n = xs.length;
    const m = degree + 1;
    if (n < m + 1) return null;
    // 정규방정식 A·coef = B
    const A = Array.from({ length: m }, () => new Array(m).fill(0));
    const B = new Array(m).fill(0);
    for (let k = 0; k < n; k++) {
        const pw = [1];
        for (let j = 1; j < 2 * m; j++) pw.push(pw[j - 1] * xs[k]);
        for (let i = 0; i < m; i++) {
            B[i] += pw[i] * ys[k];
            for (let j = 0; j < m; j++) A[i][j] += pw[i + j];
        }
    }
    // 가우스 소거
    for (let i = 0; i < m; i++) {
        let p = i;
        for (let r = i + 1; r < m; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
        [A[i], A[p]] = [A[p], A[i]];
        [B[i], B[p]] = [B[p], B[i]];
        if (Math.abs(A[i][i]) < 1e-15) return null;
        for (let r = i + 1; r < m; r++) {
            const f = A[r][i] / A[i][i];
            for (let c = i; c < m; c++) A[r][c] -= f * A[i][c];
            B[r] -= f * B[i];
        }
    }
    const coef = new Array(m).fill(0);
    for (let i = m - 1; i >= 0; i--) {
        let s = B[i];
        for (let c = i + 1; c < m; c++) s -= A[i][c] * coef[c];
        coef[i] = s / A[i][i];
    }
    const f = x => coef.reduce((s, c, i) => s + c * Math.pow(x, i), 0);
    const mean = ys.reduce((s, v) => s + v, 0) / n;
    let ssRes = 0, ssTot = 0;
    for (let k = 0; k < n; k++) { ssRes += (ys[k] - f(xs[k])) ** 2; ssTot += (ys[k] - mean) ** 2; }
    while (coef.length < 3) coef.push(0);
    return { coef, r2: ssTot > 0 ? 1 - ssRes / ssTot : 1, f };
}

function fitCurve(fit, ts) {
    if (!fit || ts.length < 2) return [];
    const t0 = Math.min(...ts), t1 = Math.max(...ts);
    const pts = [];
    for (let i = 0; i <= 40; i++) {
        const t = t0 + (t1 - t0) * i / 40;
        pts.push({ x: t, y: fit.f(t) });
    }
    return pts;
}

// 결과 맨 위 경고: 기준 길이를 안 쟀거나 g 가 9.8 과 15 % 넘게 다를 때 까닭 후보 (2026-12-09 가상 수업 — 아래 작은 글만으로는 못 봄)
function showFitWarn(g, noCalib) {
    const w = document.getElementById('ff-warn');
    if (!w) return;
    const err = (typeof g === 'number' && isFinite(g)) ? Math.abs(g - 9.8) / 9.8 * 100 : null;
    let msg = '';
    if (noCalib) msg = '⚠ 기준 길이를 재지 않아 1 px = 1 mm 로 계산했어요. 5. 데이터에서 📏 기준 길이 재기(자 양 끝 누르기)를 하면 g 가 맞게 나와요.';
    else if (err !== null && err > 15) msg = `⚠ g 가 9.8 m/s² 와 ${err.toFixed(0)} % 달라요. 확인해요: 📏 자를 공이 지나는 면에 세웠나요? · 자 실제 길이(mm)를 맞게 넣었나요? · 빠뜨리거나 두 번 찍은 점은 없나요?`;
    w.textContent = msg;
    w.hidden = !msg;
}
function showFitResult(items, note) {
    const box = document.getElementById('fit-result');
    box.innerHTML = items.map(it => `<div><small>${it.label}</small><b>${it.value}</b></div>`).join('');
    box.hidden = items.length === 0;
    const noteEl = document.getElementById('fit-note');
    noteEl.innerText = note || '';
    noteEl.hidden = !note;
}

/* ========================================
   단계 1: 웹앱으로 찍기 (📷 js/free-fall-camera.js, 영상 파일 올리기 없음)
   ======================================== */

stepSlider.addEventListener('input', (e) => {
    stepVal.innerText = e.target.value;
});

/* 📷 웹앱 안에서 바로 찍기 (js/free-fall-camera.js): 녹화가 끝나면 프레임(줄인 그림 + 실제 시각)이 여기로 */
function loadFrames(list, info) {
    videoTag = Date.now().toString(36);   // 새로 찍은 장면 = 새 회차
    frames = list;
    dataPoints = [];
    currentFrameIndex = 0;
    camInfo = info || null;
    fps = (info && info.fps) || (frames.length > 1 ? (frames.length - 1) / (frames[frames.length - 1].time - frames[0].time) : 30);
    const w = frames[0].img.width, h = frames[0].img.height;
    canvas.width = w; canvas.height = h;
    canvasStrobo.width = w; canvasStrobo.height = h;
    selectedCount.innerText = '0';
    stroboContainer.style.display = 'none';
    renderDataTable();
    finishExtraction();
}
const camera = window.FreeFallCamera && document.getElementById('cam-box') ? FreeFallCamera.create({
    onFrames: loadFrames,
    onRetake: () => {
        // 다시 찍기: 점 찍던 화면을 접고 카메라로
        isSelectingMode = false;
        trackControls.style.display = 'none';
        frameNavControls.style.display = 'none';
        trackingInfo.style.display = 'none';
        statusMsg.innerText = "1단계: 🔒 노출 고정 → ● 녹화 → 공을 떨어뜨리고 ■ 멈춤.";
        statusMsg.classList.remove('ff-warn-line');
    }
}) : null;

function finishExtraction() {
    if (frames.length > 0) {
        currentFrameIndex = 0;
        displayFrame(currentFrameIndex);
        trackControls.style.display = 'flex';
        btnManualTrack.style.display = 'inline-block';
        const sel = document.getElementById('ff-val'); if (sel) delete sel.dataset.touched;
        if (typeof renderValPick === 'function') renderValPick(true);
        frameTotal.innerText = `/ ${frames.length}`;
        statusMsg.innerText = `2단계: 📏 기준 길이를 재고 '수동 선택 시작'을 누른 뒤 각 프레임에서 물체 중심을 누르세요. (실제 ${fps ? fps.toFixed(1) : '?'} fps, ${frames.length}장)`;
    } else {
        statusMsg.innerText = "찍힌 장면이 없어요. 🔁 다시 찍기를 눌러 주세요.";
    }
}

/* ========================================
   단계 2: 프레임 네비게이션
   ======================================== */

function displayFrame(index) {
    if (index < 0) index = 0;
    if (index >= frames.length) index = frames.length - 1;
    currentFrameIndex = index;
    frameInput.value = index + 1;

    ctx.putImageData(frames[index].img, 0, 0);
    drawSelectedPoint(index);
}

function drawSelectedPoint(frameIndex) {
    const dp = dataPoints.find(d => d.frameIndex === frameIndex);
    if (dp) {
        ctx.fillStyle = 'rgba(255, 0, 0, 0.7)';
        ctx.beginPath();
        ctx.arc(dp.x, dp.y, 8, 0, 2 * Math.PI);
        ctx.fill();

        ctx.strokeStyle = 'yellow';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(dp.x, dp.y, 8, 0, 2 * Math.PI);
        ctx.stroke();
    }
}

btnPrevFrame.addEventListener('click', () => {
    if (isSelectingMode) displayFrame(currentFrameIndex - 1);
});

btnNextFrame.addEventListener('click', () => {
    if (isSelectingMode) displayFrame(currentFrameIndex + 1);
});

frameInput.addEventListener('change', () => {
    let index = parseInt(frameInput.value) - 1;
    if (isNaN(index)) index = 0;
    displayFrame(index);
});

/* ========================================
   단계 3: 수동 선택 모드
   ======================================== */

btnManualTrack.addEventListener('click', () => {
    isSelectingMode = true;
    dataPoints = [];
    currentFrameIndex = 0;

    btnManualTrack.style.display = 'none';
    frameNavControls.style.display = 'flex';
    trackingInfo.style.display = 'block';
    btnStrobo.style.display = 'inline-block';

    displayFrame(0);
    statusMsg.innerText = "3단계: 캔버스 위의 물체 중심을 클릭하세요. 모바일에서는 길게 눌러 확대 선택이 가능합니다.";
    // 기준 길이를 안 재고 시작하면 알림 (막지 않음, 2026-12-09 자유낙하 가상 수업: 하 수준 조가 건너뛰어 g ≈ 1)
    const noCalib = Math.abs(parseFloat(pixelToMmInput.value) - 1) < 1e-9;
    statusMsg.classList.toggle('ff-warn-line', noCalib);
    if (noCalib) statusMsg.innerText = '📏 아직 기준 길이를 안 쟀어요 — 위 \'📏 기준 길이 재기\'를 누르고 자 양 끝을 눌러요. 안 재면 g 가 엉뚱하게 나와요. (그다음 공 중심을 누르면 돼요)';
});

/* ========================================
   터치 확대 선택 (모바일 정확도 향상)
   ======================================== */

let touchStartTime = 0;
let isLongPress = false;
let zoomX = 0;
let zoomY = 0;

canvas.addEventListener('touchstart', (event) => {
    if (calibrating) { event.preventDefault(); return; }
    if (!isSelectingMode) return;
    touchStartTime = Date.now();
    isLongPress = false;
    const { x, y } = getCanvasCoordinates(event);
    zoomX = x;
    zoomY = y;
}, false);

canvas.addEventListener('touchmove', (event) => {
    if (!isSelectingMode || Date.now() - touchStartTime < 500) return;
    if (!isLongPress) {
        isLongPress = true;
        showZoomOverlay(zoomX, zoomY);
    }
    const { x, y } = getCanvasCoordinates(event);
    updateZoomOverlay(x, y);
    event.preventDefault();
}, false);

canvas.addEventListener('touchend', (event) => {
    if (calibrating) {
        event.preventDefault();
        const { x, y } = getCanvasCoordinates(event.changedTouches[0]);
        addCalibrationPoint(x, y);
        return;
    }
    if (!isSelectingMode) return;
    // 손가락으로 누른 뒤 브라우저가 흉내 내는 마우스 누름(mousedown·mouseup)을 막는다 — 막지 않으면 같은 점이 두 번 들어가 다음 프레임을 건너뜀
    event.preventDefault();
    
    if (isLongPress) {
        const { x, y } = getCanvasCoordinates(event.changedTouches[0]);
        addDataPoint(x, y);
    } else {
        const touchEndX = event.changedTouches[0].clientX;
        const touchEndY = event.changedTouches[0].clientY;
        const deltaX = touchEndX - (event.touches[0]?.clientX || touchEndX);
        const deltaY = touchEndY - (event.touches[0]?.clientY || touchEndY);
        
        if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 30) {
            if (deltaX > 0) {
                displayFrame(currentFrameIndex + 1);
            } else {
                displayFrame(currentFrameIndex - 1);
            }
        } else if (Math.abs(deltaX) <= 10 && Math.abs(deltaY) <= 10) {
            addDataPoint(zoomX, zoomY);
        }
    }
    
    zoomOverlay.style.display = 'none';
    isLongPress = false;
}, false);

function showZoomOverlay(x, y) {
    zoomOverlay.style.display = 'block';
    updateZoomOverlay(x, y);
}

function updateZoomOverlay(x, y) {
    zoomX = x;
    zoomY = y;
    
    const left = Math.min(x / canvas.width * 100, 85);
    zoomOverlay.style.left = left + '%';
    
    const sourceCanvas = canvas;
    const sourceX = Math.max(0, Math.min(x - ZOOM_RADIUS / ZOOM_SCALE, sourceCanvas.width - ZOOM_RADIUS / ZOOM_SCALE * 2));
    const sourceY = Math.max(0, Math.min(y - ZOOM_RADIUS / ZOOM_SCALE, sourceCanvas.height - ZOOM_RADIUS / ZOOM_SCALE * 2));
    
    zoomCtx.clearRect(0, 0, zoomCanvas.width, zoomCanvas.height);
    zoomCtx.drawImage(
        sourceCanvas,
        sourceX, sourceY, ZOOM_RADIUS / ZOOM_SCALE * 2, ZOOM_RADIUS / ZOOM_SCALE * 2,
        0, 0, zoomCanvas.width, zoomCanvas.height
    );
    
    zoomCtx.strokeStyle = '#f00';
    zoomCtx.lineWidth = 2;
    zoomCtx.beginPath();
    zoomCtx.arc(ZOOM_RADIUS, ZOOM_RADIUS, 6, 0, 2 * Math.PI);
    zoomCtx.stroke();
}

/* ========================================
   마우스 및 클릭
   ======================================== */

let mouseDownX = 0;
let mouseDownY = 0;
let isMouseDown = false;

canvas.addEventListener('mousedown', (event) => {
    if (!isSelectingMode && !calibrating) return;
    isMouseDown = true;
    mouseDownX = event.clientX;
    mouseDownY = event.clientY;
});

canvas.addEventListener('mousemove', (event) => {
    if (isMouseDown) {
        event.preventDefault();
    }
});

canvas.addEventListener('mouseup', (event) => {
    if (calibrating && isMouseDown) {
        isMouseDown = false;
        const { x, y } = getCanvasCoordinates(event);
        addCalibrationPoint(x, y);
        return;
    }
    if (!isSelectingMode || !isMouseDown) return;
    isMouseDown = false;
    
    const mouseUpX = event.clientX;
    const mouseUpY = event.clientY;
    const deltaX = mouseUpX - mouseDownX;
    const deltaY = mouseUpY - mouseDownY;
    
    if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 40) {
        if (deltaX > 0) {
            displayFrame(currentFrameIndex + 1);
        } else {
            displayFrame(currentFrameIndex - 1);
        }
    } else if (Math.abs(deltaX) <= 10 && Math.abs(deltaY) <= 10) {
        const { x, y } = getCanvasCoordinates(event);
        addDataPoint(x, y);
    }
});

function getCanvasCoordinates(event) {
    const rect = canvas.getBoundingClientRect();
    const canvasDisplayWidth = rect.width;
    const canvasDisplayHeight = rect.height;
    const canvasActualWidth = canvas.width;
    const canvasActualHeight = canvas.height;
    
    let clientX, clientY;
    if (event.touches) {
        clientX = event.touches[0].clientX;
        clientY = event.touches[0].clientY;
    } else {
        clientX = event.clientX;
        clientY = event.clientY;
    }
    
    const scaleX = canvasActualWidth / canvasDisplayWidth;
    const scaleY = canvasActualHeight / canvasDisplayHeight;
    
    const x = (clientX - rect.left) * scaleX;
    const y = (clientY - rect.top) * scaleY;
    
    return { x, y };
}

/* ========================================
   기준 길이 재기: 화면에서 자의 양 끝을 차례로 누르면 mm/px 계산
   ======================================== */
const btnCalibrate = document.getElementById('btn-calibrate');
const refLengthInput = document.getElementById('ref-length-mm');
const calibInfo = document.getElementById('calib-info');
let calibrating = false;
let calibPoints = [];

function setCalibrating(on) {
    calibrating = on;
    calibPoints = [];
    btnCalibrate.classList.toggle('on', on);
    btnCalibrate.innerText = on ? '✖ 재기 취소' : '📏 기준 길이 재기';
    if (on) {
        calibInfo.innerText = '화면에서 자의 0 눈금(한쪽 끝)을 누르세요.';
    }
    if (frames.length > 0) displayFrame(currentFrameIndex);
}

btnCalibrate.addEventListener('click', () => {
    if (frames.length === 0) { alert('먼저 영상을 불러오세요.'); return; }
    setCalibrating(!calibrating);
});

function addCalibrationPoint(x, y) {
    calibPoints.push({ x, y });
    ctx.fillStyle = 'rgba(0, 120, 255, 0.9)';
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, 2 * Math.PI);
    ctx.fill();
    if (calibPoints.length < 2) {
        calibInfo.innerText = '이제 자의 다른 쪽 끝(30 cm 자면 30 cm 눈금)을 누르세요. 자가 공과 같은 거리에 있어야 맞아요.';
        return;
    }
    const [a, b] = calibPoints;
    ctx.strokeStyle = 'rgba(0, 120, 255, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    const px = Math.hypot(b.x - a.x, b.y - a.y);
    const mm = parseFloat(refLengthInput.value);
    calibrating = false;
    btnCalibrate.classList.remove('on');
    btnCalibrate.innerText = '📏 기준 길이 재기';
    if (!(px > 2) || !(mm > 0)) {
        calibInfo.innerText = '두 점이 너무 가깝거나 자 길이가 비어 있습니다. 다시 재세요.';
        return;
    }
    const ratio = mm / px;
    pixelToMmInput.value = ratio.toFixed(4);
    calibInfo.innerText = `자 ${mm} mm = ${px.toFixed(1)} px → ${ratio.toFixed(4)} mm/px`;
    renderDataTable();
    setTimeout(() => { if (frames.length > 0 && !calibrating) displayFrame(currentFrameIndex); }, 1200);
}

pixelToMmInput.addEventListener('input', () => {
    renderDataTable();
});

function addDataPoint(x, y) {
    const existingIndex = dataPoints.findIndex(d => d.frameIndex === currentFrameIndex);
    if (existingIndex >= 0) {
        dataPoints.splice(existingIndex, 1);
    }

    dataPoints.push({
        time: frames[currentFrameIndex].time,
        x: x,
        y: y,
        frameIndex: currentFrameIndex,
        realX: x * parseFloat(pixelToMmInput.value),
        realY: y * parseFloat(pixelToMmInput.value)
    });

    selectedCount.innerText = dataPoints.length;
    renderDataTable();
    displayFrame(currentFrameIndex);

    if (currentFrameIndex < frames.length - 1) {
        setTimeout(() => displayFrame(currentFrameIndex + 1), 300);
    }
}

btnUndoPoint.addEventListener('click', () => {
    if (dataPoints.length > 0) {
        dataPoints.pop();
        selectedCount.innerText = dataPoints.length;
        renderDataTable();
        displayFrame(currentFrameIndex);
    }
});

btnClearPoints.addEventListener('click', () => {
    if (confirm('선택된 모든 점을 초기화하시겠습니까?')) {
        dataPoints = [];
        selectedCount.innerText = '0';
        renderDataTable();
        displayFrame(currentFrameIndex);
    }
});

/* ========================================
   단계 4: 다중섬광사진 합성
   ======================================== */

btnStrobo.addEventListener('click', () => {
    if (dataPoints.length === 0) {
        alert('선택된 점이 없습니다. 먼저 물체 중심을 선택해주세요.');
        return;
    }

    const step = parseInt(stepSlider.value);
    stroboContainer.style.display = 'block';

    const offCanvas = document.createElement('canvas');
    offCanvas.width = canvas.width;
    offCanvas.height = canvas.height;
    const offCtx = offCanvas.getContext('2d');

    ctxStrobo.putImageData(frames[0].img, 0, 0);
    ctxStrobo.globalCompositeOperation = 'darken';

    for (let i = step; i < frames.length; i += step) {
        offCtx.putImageData(frames[i].img, 0, 0);
        ctxStrobo.drawImage(offCanvas, 0, 0);
    }

    ctxStrobo.globalCompositeOperation = 'source-over';

    if (dataPoints.length > 0) {
        const startTime = frames[0].time;
        let prevPoint = null;

        for (let i = 0; i < dataPoints.length; i++) {
            const dp = dataPoints[i];

            ctxStrobo.fillStyle = 'red';
            ctxStrobo.beginPath();
            ctxStrobo.arc(dp.x, dp.y, 5, 0, 2 * Math.PI);
            ctxStrobo.fill();

            ctxStrobo.strokeStyle = 'yellow';
            ctxStrobo.lineWidth = 2;
            ctxStrobo.beginPath();
            ctxStrobo.arc(dp.x, dp.y, 5, 0, 2 * Math.PI);
            ctxStrobo.stroke();

            const timeText = (dp.time - startTime).toFixed(3) + 's';
            ctxStrobo.font = "bold 14px 'Segoe UI', Arial, sans-serif";
            ctxStrobo.fillStyle = "yellow";
            ctxStrobo.shadowColor = "black";
            ctxStrobo.shadowBlur = 4;
            ctxStrobo.shadowOffsetX = 1;
            ctxStrobo.shadowOffsetY = 1;

            ctxStrobo.fillText(timeText, dp.x + 12, dp.y + 6);

            ctxStrobo.shadowColor = "transparent";
            ctxStrobo.shadowBlur = 0;
            ctxStrobo.shadowOffsetX = 0;
            ctxStrobo.shadowOffsetY = 0;

            if (prevPoint) {
                ctxStrobo.strokeStyle = 'rgba(255, 0, 0, 0.5)';
                ctxStrobo.lineWidth = 2;
                ctxStrobo.beginPath();
                ctxStrobo.moveTo(prevPoint.x, prevPoint.y);
                ctxStrobo.lineTo(dp.x, dp.y);
                ctxStrobo.stroke();
            }
            prevPoint = dp;
        }
    }

    isSelectingMode = false;
    frameNavControls.style.display = 'none';
    trackingInfo.style.display = 'none';
    statusMsg.innerText = "분석 완료! 합성된 사진은 아래에, 그래프와 맞춤 결과는 6. 결과에서 확인하세요.";
    analysisDone = true;
    document.getElementById('result-empty').hidden = true;
    renderDataTable();
    drawGraph(true);
    btnCsv.style.display = 'inline-block';
    stroboContainer.scrollIntoView({ behavior: 'smooth' });
});

/* ========================================
   그래프 및 데이터 내보내기
   ======================================== */

// record: '✓ 합성 실행'으로 부를 때만 true → 그 결과를 👥 조 공유로 보낼 '내 결과'로 정한다 (종류만 바꿔 다시 그릴 때는 그대로)
function drawGraph(record) {
    chartWrapper.style.display = 'block';
    const ctxChart = document.getElementById('chart').getContext('2d');

    // 그릴 점: 📈 보기로 고른 회차(내 회차·📥 받은 회차)가 있으면 그것, 아니면 지금 찍은 점
    if (record) setViewRun(null);
    const rows = (viewRun ? viewRun.rows : measuredRows()).slice().sort((a, b) => a.t - b.t);
    if (rows.length === 0) return;
    const pixelToMm = viewRun ? (Number(viewRun.mmPerPx) || 1) : parseFloat(pixelToMmInput.value);
    const ts = rows.map(r => r.t);
    const calibNote = Math.abs(pixelToMm - 1) < 1e-9
        ? '기준 길이를 재지 않아 1 px = 1 mm 로 계산했습니다. 5. 데이터에서 기준 길이를 재면 g 값이 맞게 나옵니다.'
        : '';
    const fmt = (v, d) => (v === null || !isFinite(v)) ? '-' : v.toFixed(d);

    if (currentAnalysisMode === 'free-fall') {
        // 자유낙하: 시간 vs Y 좌표 (아래가 +), 2차 함수 맞춤 y = a + bt + ct² → g = 2c
        document.getElementById('projectile-charts').style.display = 'none';
        const fit = polyFit(ts, rows.map(r => r.y), 2);
        const g = fit ? 2 * fit.coef[2] / 1000 : null;   // mm/s² → m/s²
        showFitResult(fit ? [
            { label: '맞춤식 (y: mm, t: s)', value: `y = ${fit.coef[0].toFixed(1)} + ${fit.coef[1].toFixed(1)}t + ${fit.coef[2].toFixed(1)}t²` },
            { label: '중력가속도 g = 2c', value: `${fmt(g, 2)} m/s²` },
            { label: '9.8 m/s² 와의 상대 오차', value: `${fmt(Math.abs(g - 9.8) / 9.8 * 100, 1)} %` },
            { label: '처음 속도 b', value: `${fmt(fit.coef[1] / 1000, 3)} m/s` },
            { label: '결정계수 R²', value: fmt(fit.r2, 4) }
        ] : [], (fit ? '' : '맞춤에는 점이 4개 이상 필요합니다. ') + calibNote);
        showFitWarn(g, Math.abs(pixelToMm - 1) < 1e-9);
        if (record) setRun('free-fall', rows, pixelToMm, { g, r2: fit ? fit.r2 : null, errPct: g === null ? null : Math.abs(g - 9.8) / 9.8 * 100 });
        const scatterData = rows.map(r => ({ x: +r.t.toFixed(4), y: +r.y.toFixed(2) }));

        if (chartInstance) chartInstance.destroy();
        chartInstance = new Chart(ctxChart, {
            type: 'scatter',
            data: {
                datasets: [{
                    label: '낙하 거리 (mm)',
                    data: scatterData,
                    backgroundColor: 'red',
                    borderColor: 'red',
                    showLine: true,
                    fill: false,
                    tension: 0.3,
                    pointRadius: 6
                }, {
                    label: '2차 함수 맞춤',
                    data: fitCurve(fit, ts),
                    borderColor: 'rgba(21, 101, 192, 0.8)',
                    backgroundColor: 'rgba(21, 101, 192, 0.8)',
                    showLine: true,
                    borderDash: [6, 4],
                    pointRadius: 0
                }].concat(incomingDatasets('free-fall', rows, r => ({ x: r.t, y: r.y })))
            },
            options: {
                responsive: true,
                scales: {
                    x: {
                        type: 'linear',
                        position: 'bottom',
                        title: {
                            display: true,
                            text: '경과 시간 (초)',
                            font: { size: 14 }
                        }
                    },
                    y: {
                        reverse: true,
                        title: {
                            display: true,
                            text: '낙하 거리 (mm)',
                            font: { size: 14 }
                        }
                    }
                }
            }
        });
    } else {
        // 2차원 운동: 3개 그래프 표시 (X-t, Y-t, Y-X)
        document.getElementById('projectile-charts').style.display = 'block';
        chartWrapper.style.display = 'none';
        
        // 맞춤: x–t 는 직선(수평 속도), y–t 는 2차 함수(위쪽 + 이므로 g = −2c)
        const fitX = polyFit(ts, rows.map(r => r.x), 1);
        const fitY = polyFit(ts, rows.map(r => r.y), 2);
        const gY = fitY ? -2 * fitY.coef[2] / 1000 : null;
        const items = [];
        if (fitX) {
            items.push({ label: 'x–t 직선 맞춤 기울기 (수평 속도 vₓ)', value: `${fmt(fitX.coef[1] / 1000, 3)} m/s` });
            items.push({ label: 'x–t 결정계수 R²', value: fmt(fitX.r2, 4) });
        }
        if (fitY) {
            items.push({ label: 'y–t 2차 맞춤으로 구한 g = −2c', value: `${fmt(gY, 2)} m/s²` });
            items.push({ label: '9.8 m/s² 와의 상대 오차', value: `${fmt(Math.abs(gY - 9.8) / 9.8 * 100, 1)} %` });
            items.push({ label: 'y–t 결정계수 R²', value: fmt(fitY.r2, 4) });
        }
        showFitResult(items, (fitY ? '' : '맞춤에는 점이 4개 이상 필요합니다. ') + calibNote);
        showFitWarn(gY, Math.abs(pixelToMm - 1) < 1e-9);
        if (record) setRun('projectile', rows, pixelToMm, { g: gY, r2: fitY ? fitY.r2 : null, errPct: gY === null ? null : Math.abs(gY - 9.8) / 9.8 * 100, vx: fitX ? fitX.coef[1] / 1000 : null });

        // 상대 좌표 계산 (첫 점을 원점으로, 화면 좌표계 반대)
        // rows 는 이미 첫 점이 원점, 오른쪽·위쪽이 + (measuredRows)
        const scatterDataXT = rows.map(r => ({ x: +r.t.toFixed(4), y: +r.x.toFixed(2) }));
        const scatterDataYT = rows.map(r => ({ x: +r.t.toFixed(4), y: +r.y.toFixed(2) }));
        const scatterDataYX = rows.map(r => ({ x: +r.x.toFixed(2), y: +r.y.toFixed(2) }));
        
        // 기존 차트 인스턴스 정리
        if (window.chartXT) window.chartXT.destroy();
        if (window.chartYT) window.chartYT.destroy();
        if (window.chartYX) window.chartYX.destroy();
        
        // X-T 그래프
        const ctxXT = document.getElementById('chart-x-t').getContext('2d');
        window.chartXT = new Chart(ctxXT, {
            type: 'scatter',
            data: {
                datasets: [{
                    label: 'X 위치 (mm)',
                    data: scatterDataXT,
                    backgroundColor: 'blue',
                    borderColor: 'blue',
                    showLine: true,
                    fill: false,
                    tension: 0.3,
                    pointRadius: 5
                }, {
                    label: '직선 맞춤',
                    data: fitCurve(fitX, ts),
                    borderColor: 'rgba(95, 107, 122, 0.9)',
                    backgroundColor: 'rgba(95, 107, 122, 0.9)',
                    showLine: true,
                    borderDash: [6, 4],
                    pointRadius: 0
                }].concat(incomingDatasets('projectile', rows, r => ({ x: r.t, y: r.x })))
            },
            options: {
                responsive: true,
                scales: {
                    x: {
                        type: 'linear',
                        title: { display: true, text: '시간 (초)', font: { size: 12 } }
                    },
                    y: {
                        title: { display: true, text: 'X (mm)', font: { size: 12 } }
                    }
                }
            }
        });
        
        // Y-T 그래프
        const ctxYT = document.getElementById('chart-y-t').getContext('2d');
        window.chartYT = new Chart(ctxYT, {
            type: 'scatter',
            data: {
                datasets: [{
                    label: 'Y 위치 (mm)',
                    data: scatterDataYT,
                    backgroundColor: 'green',
                    borderColor: 'green',
                    showLine: true,
                    fill: false,
                    tension: 0.3,
                    pointRadius: 5
                }, {
                    label: '2차 함수 맞춤',
                    data: fitCurve(fitY, ts),
                    borderColor: 'rgba(95, 107, 122, 0.9)',
                    backgroundColor: 'rgba(95, 107, 122, 0.9)',
                    showLine: true,
                    borderDash: [6, 4],
                    pointRadius: 0
                }].concat(incomingDatasets('projectile', rows, r => ({ x: r.t, y: r.y })))
            },
            options: {
                responsive: true,
                scales: {
                    x: {
                        type: 'linear',
                        title: { display: true, text: '시간 (초)', font: { size: 12 } }
                    },
                    y: {
                        title: { display: true, text: 'Y (mm)', font: { size: 12 } }
                    }
                }
            }
        });
        
        // Y-X 궤적 그래프
        const ctxYX = document.getElementById('chart-y-x').getContext('2d');
        window.chartYX = new Chart(ctxYX, {
            type: 'scatter',
            data: {
                datasets: [{
                    label: '궤적',
                    data: scatterDataYX,
                    backgroundColor: 'red',
                    borderColor: 'red',
                    showLine: true,
                    fill: false,
                    tension: 0.3,
                    pointRadius: 5
                }]
            },
            options: {
                responsive: true,
                scales: {
                    x: {
                        type: 'linear',
                        title: { display: true, text: 'X (mm)', font: { size: 12 } }
                    },
                    y: {
                        title: { display: true, text: 'Y (mm)', font: { size: 12 } }
                    }
                },
                aspectRatio: 1.2
            }
        });
    }
}

/* ========================================
   👥 조 공유 (js/class-share.js, docs/class-share.md) — 구글 로그인 없이 조 코드로
   - 보낼 것: '✓ 합성 실행'으로 정한 내 결과 (자유낙하·2차원 운동 각각 한 줄, 이 브라우저에 남아 새로고침해도 다시 보낼 수 있음)
   - 받은 것: 같은 조 다른 노트북의 결과 → 6. 결과의 '조 결과 모아 보기' 표 + 그래프에 점선
   ======================================== */
const RUNS_KEY = 'free-fall:runs', IN_KEY = 'free-fall:incoming';
const readJson = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') || d; } catch (e) { return d; } };
const writeJson = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 저장 불가 */ } };
/* 회차: 영상 하나 × 실험 종류 하나 = 회차 하나 ('✓ 합성 실행'을 다시 누르면 그 회차를 고침, 새 영상을 열면 새 회차)
   [{ id, num, title, at, mode, rows: [{t,x,y}], mmPerPx, fps, fit }] — 영상은 시트로 보낼 수 없어(셀 한도) 찍은 점·기준 길이·fps 만 */
let ffRuns = readJson(RUNS_KEY, null);
if (!Array.isArray(ffRuns)) {
    // 예전 판: 종류마다 결과 하나(free-fall:mine) → 회차로 (조 공유 id 'ff'·'pj' 그대로라 예전에 보낸 줄을 고쳐 씀)
    const old = readJson('free-fall:mine', {});
    ffRuns = ['free-fall', 'projectile'].filter(m => old[m] && Array.isArray(old[m].rows) && old[m].rows.length)
        .map((m, i) => ({ id: m === 'projectile' ? 'pj' : 'ff', num: i + 1, title: (i + 1) + '회 ' + AccelShare.FF_MODES[m], at: new Date().toISOString(), mode: m, rows: old[m].rows, mmPerPx: old[m].mmPerPx, fit: old[m].fit }));
    writeJson(RUNS_KEY, ffRuns);
}
ffRuns = ffRuns.filter(r => r && typeof r.id === 'string' && AccelShare.FF_MODES[r.mode] && Array.isArray(r.rows) && r.rows.length);
let incomingFF = readJson(IN_KEY, {});      // { '노트북:id': { from, title, n, summary, mode, rows } }
let share = null, currentStep = 'purpose', steps = null, role = 'laptop';
let videoTag = Date.now().toString(36);     // 지금 연 영상 (새 영상을 추출할 때 바뀜)
let viewRun = null;                         // 📈 보기로 띄운 회차 { key, who, title, mode, rows, mmPerPx }

/* 바꾼 것 ① / ② (2026-12-09 자유낙하 가상 수업: 결과 표에서 어느 회차가 ①·② 인지 몰라 견주지 못함, 평균은 둘을 섞음)
   - 5. 데이터 '이 회차는' 고르기 → 회차에 val(1·2) · 조 공유 요약 '조건'
   - 6. 결과: 값마다 평균 · ↕ 범위 · 회차 수, 두 값 모두 2번 이상이면 '차이 ↔ 오차' */
const IN_CLASS = !!new URLSearchParams(location.search).get('c');
const PHONE_LINK = new URLSearchParams(location.search).get('role') === 'phone';
function varPlan() {
    const v = window.ReportAI && ReportAI.current && ReportAI.current.vars ? ReportAI.current.vars() : null;
    return v && v.val1 && v.val2 ? { name: v.changeName || '', v1: v.val1, v2: v.val2 } : null;
}
function valLabel(val, fallback) {
    if (val !== 1 && val !== 2) return '';
    const p = varPlan(), nm = p ? (val === 1 ? p.v1 : p.v2) : (fallback || '');
    return (val === 1 ? '①' : '②') + (nm ? ' ' + nm : '');
}
function valOf(text) { const m = /^\s*([①②])/.exec(String(text || '')); return m ? (m[1] === '①' ? 1 : 2) : 0; }
function renderValPick(force) {
    const sel = document.getElementById('ff-val');
    if (!sel) return;
    const p = varPlan(), cur = sel.value;
    const n = v => ffRuns.filter(r => r.mode === currentAnalysisMode && r.val === v).length;
    sel.innerHTML = '<option value="1">① ' + (p ? escTxt(p.v1) : '처음 값') + ' (' + n(1) + '번 잼)</option>' +
        '<option value="2">② ' + (p ? escTxt(p.v2) : '바꿀 값') + ' (' + n(2) + '번 잼)</option><option value="0">– 고르지 않음</option>';
    // 기본 = 덜 잰 쪽 (같으면 ①). 사람이 고른 값은 그대로
    sel.value = (!force && cur && sel.dataset.touched) ? cur : String(n(2) < n(1) ? 2 : 1);
    const lab = document.getElementById('ff-val-name');
    if (lab) lab.textContent = p && p.name ? '(' + p.name + ')' : '';
}
function escTxt(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
// 값마다 평균·범위 → 판정 (순수 함수, 시험 tests/freefall-pair-ui.test.cjs)
function pairStats(gs1, gs2) {
    const st = a => a.length ? { n: a.length, mean: a.reduce((x, y) => x + y, 0) / a.length, range: Math.max(...a) - Math.min(...a) } : { n: 0 };
    const a = st(gs1), b = st(gs2);
    let verdict = '';
    if (a.n >= 2 && b.n >= 2) verdict = Math.abs(a.mean - b.mean) > Math.max(a.range, b.range) ? 'big' : 'small';
    else if (a.n && b.n) verdict = 'more';
    return { a, b, verdict };
}
window.FreeFallPair = { pairStats };

// 기기 종류 (js/lab-ui.js 의 LabUI.device): 노트북·PC 는 분석만, 폰은 측정, 태블릿은 둘 다
function isLaptop() {
    return document.documentElement.classList.contains('device-laptop');
}
// 폰이 찍어 보낸 회차를 받는 큰 화면 = 노트북 + 태블릿 (2026-12-09 선생님 '자유낙하 촬영은 폰으로, 폰 촬영한 것과 연동')
function isBigScreen() {
    return role !== 'phone' && !PHONE_LINK && !document.documentElement.classList.contains('device-phone');
}
// 노트북의 QR 로 연 화면(?role=phone)은 터치가 없는 브라우저여도 폰 화면으로 (이 페이지에서만, 기억하지 않음)
function forcePhoneView() {
    const html = document.documentElement;
    if (!html.classList.contains('device-laptop')) return;
    html.classList.remove('device-laptop'); html.classList.add('device-phone'); html.setAttribute('data-device', 'phone');
}

function setRun(mode, rows, mmPerPx, fit) {
    if (!rows.length) return;
    const id = 'v' + videoTag + (mode === 'projectile' ? 'p' : 'f');
    let r = ffRuns.find(x => x.id === id);
    if (!r) {
        const num = ffRuns.reduce((m, x) => Math.max(m, x.num || 0), 0) + 1;
        r = { id, num, title: num + '회 ' + AccelShare.FF_MODES[mode], at: new Date().toISOString(), mode };
        ffRuns.push(r);
    }
    const sel = document.getElementById('ff-val');
    if (sel) { const v = Number(sel.value) || 0; r.val = v || undefined; const p = varPlan(); r.valName = v && p ? (v === 1 ? p.v1 : p.v2) : undefined; }
    Object.assign(r, { rows: rows.slice().sort((a, b) => a.t - b.t).map(p => ({ t: p.t, x: p.x, y: p.y })), mmPerPx, fps, fit,
        cam: camInfo ? { fps: camInfo.fps, n: camInfo.n, locked: !!camInfo.locked, clock: camInfo.clock, camFps: camInfo.camFps } : undefined,
        ft: frames.length ? frames.map(f => Math.round((f.time - frames[0].time) * 1e4) / 1e4) : undefined });
    writeJson(RUNS_KEY, ffRuns);
    renderGroupResults();
    renderValPick(true);
    if (share) { sendToTeacher(); share.render(); share.stepChanged(); }   // 폰: 회차 목록에 쌓임 · 수업 노트북·태블릿: 저절로 선생님께
}
// 수업(?c=)으로 연 노트북·태블릿은 ✓ 합성 실행·🗑 지우기 때마다 저절로 선생님께 (태블릿은 조 공유 칸이 접혀 📤 단추를 못 찾음, 2026-12-09 가상 수업)
const sendState = { busy: false, err: '', at: '', sig: '' };
const runsSig = () => ffRuns.map(r => r.id + ':' + r.rows.length + ':' + (r.val || 0)).join(',');
function sendToTeacher(again) {
    if (!share) return Promise.resolve(null);
    if (!IN_CLASS || PHONE_LINK || role === 'phone') return share.saved();
    sendState.busy = true; sendState.err = ''; renderSent();
    return (again ? share.sendPicked() : share.saved()).then(r => {
        sendState.busy = false;
        if (r && r.busy) { sendState.busy = true; setTimeout(() => sendToTeacher(true), 1500); return r; }
        if (r && r.ok && !r.skipped) { sendState.at = new Date().toISOString(); sendState.sig = runsSig(); }
        else if (r && !r.ok) sendState.err = r.error ? String(r.error) : '수업 참여(조·번호)를 먼저 고르세요.';
        renderSent();
        return r;
    }, () => { sendState.busy = false; sendState.err = '인터넷 연결을 확인하세요.'; renderSent(); });
}
function renderSent() {
    const el = document.getElementById('ff-sent');
    if (!el) return;
    if (!IN_CLASS || PHONE_LINK || role === 'phone' || !ffRuns.length) { el.hidden = true; return; }
    el.hidden = false;
    if (sendState.busy) { el.className = 'ff-sent'; el.innerHTML = '📤 선생님께 보내는 중…'; return; }
    if (sendState.at && sendState.sig === runsSig()) {
        const d = new Date(sendState.at);
        el.className = 'ff-sent ok'; el.innerHTML = '✅ 선생님께 보냄 (' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ') · 내 회차 ' + ffRuns.length + '개';
        return;
    }
    el.className = 'ff-sent err';
    el.innerHTML = '⚠ 아직 선생님께 못 보냈어요' + (sendState.err ? ' — ' + escTxt(sendState.err) : '') + ' <button type="button" id="ff-resend">📤 선생님께 다시 보내기</button>';
}
document.addEventListener('click', e => { if (e.target && e.target.id === 'ff-resend') sendToTeacher(true); });
function deleteRun(id) {
    ffRuns = ffRuns.filter(r => r.id !== id);
    writeJson(RUNS_KEY, ffRuns);
    if (viewRun && viewRun.key === 'me:' + id) setViewRun(null);
    renderGroupResults();
    renderValPick(true);
    if (share) { share.render(); if (IN_CLASS && role !== 'phone' && !PHONE_LINK) sendToTeacher(); }
}
function shareItems() {
    return ffRuns.map(r => {
        const it = Object.assign(AccelShare.freeFallItem(r), { id: r.id, title: r.title, at: r.at });
        if (r.val) { const lab = valLabel(r.val, r.valName); it.summary['조건'] = lab; it.data.val = r.val; it.title = r.title + ' · ' + lab; }
        return it;
    });
}
// 📈 보기: 고른 회차로 6. 결과의 그래프·맞춤을 다시 그림 (null 이면 지금 찍은 점으로)
function setViewRun(v) {
    viewRun = v;
    renderDataTable();
    const bar = document.getElementById('view-bar');
    if (bar) {
        bar.hidden = !v;
        document.getElementById('view-who').textContent = v ? v.who + ' · ' + v.title : '';
    }
}
function showRun(v) {
    setViewRun(v);
    if (v.mode !== currentAnalysisMode) setAnalysisMode(v.mode, false);   // 종류를 바꾸며 다시 그림
    document.getElementById('result-empty').hidden = true;
    if (typeof Chart !== 'undefined') drawGraph();
    renderGroupResults();
    if (steps) steps.show('result');
}
// 받은 결과를 그래프에 겹칠 점선 (첫 점을 지금 그래프의 첫 점에 맞춤, 보고 있는 회차는 빼고)
function incomingDatasets(mode, myRows, pick) {
    const colors = ['#8e44ad', '#d35400', '#16a085', '#c0392b', '#2c3e50'];
    const sorted = myRows.slice().sort((a, b) => a.t - b.t);
    const base = sorted.length ? pick(sorted[0]) : { x: 0, y: 0 };
    return Object.keys(incomingFF).filter(k => incomingFF[k].mode === mode && incomingFF[k].rows.length && !(viewRun && viewRun.key === 'in:' + k)).map((k, i) => {
        const it = incomingFF[k];
        const p0 = pick(it.rows[0]);
        const c = colors[i % colors.length];
        return { label: '📥 ' + it.from + ' ' + it.title, data: it.rows.map(r => { const p = pick(r); return { x: p.x - p0.x + base.x, y: p.y - p0.y + base.y }; }),
            borderColor: c, backgroundColor: c, showLine: true, borderDash: [4, 4], pointRadius: 3, fill: false };
    });
}
function renderGroupResults() {
    const box = document.getElementById('group-results');
    if (!box) return;
    const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const num = (v, d) => (typeof v === 'number' && isFinite(v)) ? v.toFixed(d) : '-';
    const list = [];
    ffRuns.forEach(r => list.push({ key: 'me:' + r.id, who: '나', title: r.title, mode: r.mode, rows: r.rows, mmPerPx: r.mmPerPx, n: r.rows.length, s: AccelShare.freeFallSummary(r.mode, r.rows.length, r.fit), mine: r.id, val: r.val || 0, valName: r.valName }));
    Object.keys(incomingFF).forEach(k => { const it = incomingFF[k], sm = it.summary || {}; list.push({ key: 'in:' + k, who: '📥 ' + it.from, title: String(it.title || '').replace(/ · [①②].*$/, ''), mode: it.mode, rows: it.rows, mmPerPx: it.mmPerPx, n: it.rows.length, s: sm, val: valOf(sm['조건']), valName: String(sm['조건'] || '').replace(/^\s*[①②]\s*/, '') }); });
    box.hidden = !list.length;
    box._list = list;
    document.getElementById('group-table-body').innerHTML = list.map((r, i) =>
        `<tr class="${r.mode === currentAnalysisMode ? '' : 'muted'}${viewRun && viewRun.key === r.key ? ' on' : ''}"><td>${esc(r.who)}<br><small>${esc(r.title)}</small>${r.val ? `<br><b class="ff-val-tag v${r.val}">${esc(valLabel(r.val, r.valName))}</b>` : ''}</td><td>${esc(AccelShare.FF_MODES[r.mode] || r.mode)}</td><td>${r.n}</td>` +
        `<td>${num(r.s.g, 2)}</td><td>${num(r.s['오차(퍼센트)'], 1)}</td><td>${num(r.s.R2, 4)}</td><td>${num(r.s.vx, 3)}</td>` +
        `<td class="acts"><button type="button" data-view="${i}">📈 보기</button>${r.mine && role !== 'phone' ? `<button type="button" class="del" data-del="${i}" aria-label="${esc(r.title)} 지우기">🗑</button>` : ''}</td></tr>`).join('');
    const ok = r => r.mode === currentAnalysisMode && typeof r.s.g === 'number' && isFinite(r.s.g);
    const gs = list.filter(ok).map(r => r.s.g);
    const ps = pairStats(list.filter(r => ok(r) && r.val === 1).map(r => r.s.g), list.filter(r => ok(r) && r.val === 2).map(r => r.s.g));
    const pairEl = document.getElementById('group-pair');
    if (ps.a.n || ps.b.n) {
        // ① · ② 를 섞어 평균 내지 않음 — 값마다 평균 · ↕ 범위
        const pl = varPlan(), cell = (v, x) => x.n ? `<b>${esc(valLabel(v, ''))}</b> g 평균 <b>${x.mean.toFixed(2)}</b> m/s² · ↕ 범위 ${x.range.toFixed(2)} · ${x.n}번` : `<b>${esc(valLabel(v, ''))}</b> 아직 안 잼`;
        const V = { big: '✅ ①·② 의 차이가 같은 조건 반복의 오차 범위(↕)보다 커요 — 달라졌다고 말할 수 있어요.', small: '🤏 ①·② 의 차이가 오차 범위(↕) 안이에요 — 거의 같다고 볼 수 있어요.', more: '🔁 같은 조건으로 한 번 더 찍으면, 차이가 오차보다 큰지 견줄 수 있어요 (값마다 2번 이상).' };
        pairEl.innerHTML = (pl && pl.name ? `<small>바꾼 것: ${esc(pl.name)}</small><br>` : '') + cell(1, ps.a) + '<br>' + cell(2, ps.b) + (ps.verdict ? `<br><span class="ff-verdict ${ps.verdict}">${V[ps.verdict]}</span>` : '');
        pairEl.hidden = false;
        document.getElementById('group-mean').textContent = '';
    } else {
        if (pairEl) pairEl.hidden = true;
        document.getElementById('group-mean').textContent = gs.length > 1
            ? `${AccelShare.FF_MODES[currentAnalysisMode]} g 의 평균: ${(gs.reduce((a, b) => a + b, 0) / gs.length).toFixed(2)} m/s² (${gs.length}개 결과)` : '';
    }
    renderSent();
}
document.getElementById('group-table-body').addEventListener('click', e => {
    const list = document.getElementById('group-results')._list || [];
    const v = e.target.closest('[data-view]'), d = e.target.closest('[data-del]');
    if (v) { const r = list[Number(v.dataset.view)]; if (r) showRun({ key: r.key, who: r.who, title: r.title, mode: r.mode, rows: r.rows, mmPerPx: r.mmPerPx }); }
    if (d) { const r = list[Number(d.dataset.del)]; if (r && r.mine && confirm(`'${r.title}' 회차를 지울까요? (보낸 회차면 다시 📤 보낼 때 사이트 저장소에서도 빠집니다)`)) deleteRun(r.mine); }
});
document.getElementById('btn-view-mine').addEventListener('click', () => {
    setViewRun(null);
    renderGroupResults();
    if (analysisDone && dataPoints.length > 0 && typeof Chart !== 'undefined') drawGraph();
    else document.getElementById('result-empty').hidden = false;
});
function initShare() {
    if (!window.ClassShare || !window.AccelShare) return null;
    try {
        return ClassShare.init({
            exp: 'freefall',
            barMount: '#class-bar-mount', shareMount: '#share-mount',
            csvHint: '5. 데이터 → 📊 CSV 다운로드',
            phone: true,        // 노트북 '📱 폰으로 측정하기' → 폰에서 영상 찍기·점 찍기 → 고른 회차를 노트북으로
            onRole: r => {
                role = r;
                document.body.classList.toggle('is-phone', r === 'phone');
                if (r === 'phone') forcePhoneView();
                if (steps && r === 'phone') steps.show('data');
            },
            deleteItem: id => deleteRun(id),
            onPhoneData: () => { if (steps && currentStep !== 'result') steps.show('result'); },
            getItems: shareItems,
            autoSendOnSave: IN_CLASS && !PHONE_LINK,   // 수업 노트북·태블릿: ✓ 합성 실행마다 저절로 선생님께
            onIncoming: items => {
                const r = AccelShare.replaceIncoming(incomingFF, items, it => {
                    const v = AccelShare.freeFallFromData(it.data);
                    return v ? Object.assign(v, { mmPerPx: it.data && it.data.mmPerPx }) : null;
                });
                if (!r.changed) return false;
                const old = incomingFF;
                incomingFF = r.store;
                writeJson(IN_KEY, incomingFF);
                if (viewRun && viewRun.key.startsWith('in:') && !incomingFF[viewRun.key.slice(3)]) setViewRun(null);
                renderGroupResults();
                // 💻 노트북: 폰에서 새로 온 회차를 바로 표·그래프·결과로 (내 점을 찍고 있지 않을 때)
                const fresh = Object.keys(r.store).filter(k => /^p/.test(String(r.store[k].device || '')) && (!old[k] || String(old[k].sentAt) !== String(r.store[k].sentAt)));
                // 태블릿: 내가 점을 찍고 있지 않을 때만 (찍는 중이면 표·알림만)
                const busy = !isLaptop() && dataPoints.length > 0 && !analysisDone;
                if (isBigScreen() && fresh.length && !busy && (!viewRun || viewRun.key.startsWith('in:'))) {
                    const k = fresh[fresh.length - 1], it = incomingFF[k];
                    showRun({ key: 'in:' + k, who: '📥 ' + it.from, title: it.title, mode: it.mode, rows: it.rows, mmPerPx: it.mmPerPx });
                    return true;
                }
                if (((analysisDone && dataPoints.length > 0) || viewRun) && typeof Chart !== 'undefined') drawGraph();
                return true;
            },
            incomingCount: () => Object.keys(incomingFF).length,
            clearIncoming: () => {
                incomingFF = {}; writeJson(IN_KEY, incomingFF);
                if (viewRun && viewRun.key.startsWith('in:')) setViewRun(null);
                renderGroupResults();
                if (((analysisDone && dataPoints.length > 0) || viewRun) && typeof Chart !== 'undefined') drawGraph();
            },
            getStep: () => currentStep,
            getPoints: () => dataPoints.length || ffRuns.reduce((n, r) => n + r.rows.length, 0),
            pollWhen: () => ['data', 'result', 'conclusion'].includes(currentStep)
        });
    } catch (e) { console.error('조 공유 준비 실패', e); return null; }
}

btnDownloadStrobo.addEventListener('click', () => {
    const link = document.createElement('a');
    link.download = 'stroboscopic_image.png';
    link.href = canvasStrobo.toDataURL('image/png');
    link.click();
});

btnCsv.addEventListener('click', () => {
    if (dataPoints.length === 0) return;
    const startTime = frames[0].time;
    const pixelToMm = parseFloat(pixelToMmInput.value);
    
    if (currentAnalysisMode === 'free-fall') {
        let csvContent = "data:text/csv;charset=utf-8,Time (s),X Position (mm),Y Position (mm)\n";
        dataPoints.forEach(row => {
            csvContent += `${(row.time - startTime).toFixed(4)},${(row.x * pixelToMm).toFixed(2)},${(row.y * pixelToMm).toFixed(2)}\n`;
        });
        const link = document.createElement("a");
        link.setAttribute("href", encodeURI(csvContent));
        link.setAttribute("download", "free_fall_analysis.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    } else {
        // 2차원 운동: 첫 점 기준 상대 좌표
        const firstPoint = dataPoints[0];
        const baseX = firstPoint.x;
        const baseY = firstPoint.y;
        
        let csvContent = "data:text/csv;charset=utf-8,Time (s),X Position (mm),Y Position (mm)\n";
        dataPoints.forEach(row => {
            const relX = ((row.x - baseX) * pixelToMm).toFixed(2);
            const relY = ((baseY - row.y) * pixelToMm).toFixed(2);  // 위쪽이 +
            csvContent += `${(row.time - startTime).toFixed(4)},${relX},${relY}\n`;
        });
        const link = document.createElement("a");
        link.setAttribute("href", encodeURI(csvContent));
        link.setAttribute("download", "projectile_motion_analysis.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
});


/* ========================================
   7단계 화면 (js/lab-ui.js 의 LabUI.initSteps)
   - 결과 단계가 보일 때 숨어 있던 그래프 크기를 다시 잡는다
   ======================================== */
(function initPage() {
    let savedMode = 'free-fall';
    try { savedMode = localStorage.getItem(MODE_KEY) || 'free-fall'; } catch (e) { /* 저장 불가 */ }
    setAnalysisMode(savedMode, false);

    share = initShare();
    renderGroupResults();
    // 💻 노트북·PC 는 측정 없이 분석만: 5. 데이터 맨 위에 '📱 폰으로 측정해 보내기' QR 카드 (폰·태블릿에서는 숨김이라 만들지 않음 — 조 코드를 저절로 만들기 때문)
    let cardOn = false;
    const syncDevice = () => {
        if (share && isBigScreen() && !cardOn) {
            cardOn = true; share.phoneCard('#phone-card');
            const sh = document.getElementById('cs-share'); if (sh) sh.open = false;   // 조 공유 칸은 접어 QR 카드가 먼저 보이게
        }
        renderDataTable();
    };
    if (window.LabUI && LabUI.deviceSwitch) LabUI.deviceSwitch('#device-switch');
    window.addEventListener('lab-device', syncDevice);
    syncDevice();
    if (window.LabUI && LabUI.initSteps) {
        steps = LabUI.initSteps({ flows: true,
            key: 'free-fall',
            onShow: step => {
                currentStep = step;
                if (share) share.stepChanged();
                if (step === 'data') renderValPick();
                if (step === 'result') renderGroupResults();
                if (step === 'result') {
                    [chartInstance, window.chartXT, window.chartYT, window.chartYX].forEach(c => {
                        if (c) c.resize();
                    });
                }
            }
        });
        if (steps && role === 'phone') steps.show('data');   // 폰으로 연 화면은 바로 5. 데이터(영상 찍기·점 찍기)
    }
})();
