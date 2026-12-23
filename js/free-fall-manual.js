/* ========================================
   자유낙하 및 2차원 운동 분석
   - 보고서 순서 7단계 화면: 뼈대는 실험 틀(js/kit/frame.js, 맨 아래 '시작'), 1. 목적 맨 위에서 실험 종류(자유낙하 / 2차원 운동) 고르기
   - 5. 데이터는 작은 탭 ① 찍기 → ② 점 찍기 → ③ 표 · 사진 (찍으면 ②, 합성하면 ③ 으로 저절로 넘어감). 노트북은 분석만이라 탭 없이 QR | 표
   - ② 점 찍기는 화면 가득 팝업 안에서 (2026-12-23 선생님 '폰에서 점 찍기도 팝업으로 옮기기'): 찍으면 저절로 열리고, ✓ 합성 실행이면 닫힘 (아래 '점 찍기 팝업')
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
    document.body.dataset.ffMode = mode;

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
    if (((analysisDone && dataPoints.length > 0) || viewRun) && window.LabChart) drawGraph();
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
        body.innerHTML = '<tr><td colspan="4" style="text-align:center">' + (isLaptop() ? '아직 들어온 회차가 없습니다. QR 로 폰에서 측정해 보내세요.' : '아직 찍은 점이 없습니다.') + '</td></tr>';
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

/* ========================================
   점 찍기 팝업 (2026-12-23 선생님 '폰에서 점 찍기도 팝업으로 옮기기')
   - 점 찍는 화면(#pick-body: 안내 · 장면 · 프레임 줄 · 재기 · 합성 실행 · 설정)은 화면 가득 팝업 안에서만 씀.
     장면을 찍으면 저절로 열리고, ✓ 합성 실행을 누르면 닫히며 ③ 표 · 사진으로. '✕ 닫기' · 뒤로 가기로 닫아도 찍은 점은 그대로 남고,
     ② 점 찍기의 '✏️ 점 찍기 열기'로 다시 연다. 닫혀 있을 때 카드에는 안내 한 줄과 그 단추만 보임.
     합성한 뒤 다시 열면 점을 고칠 수 있음 (다시 합성하면 같은 회차가 고쳐짐)
   - 어디까지 했는지는 #pick-body 의 data-phase 에: none(장면 없음) → ready(기준 길이 재기 · 시작) → pick(점 찍는 중) → done(합성함). 배치는 CSS 가 이것을 봄
   - 장면 크기: 팝업에서 장면 칸(#video-container)이 남는 높이를 다 쓰고, 그 칸에 가로세로 비를 지켜 가장 크게 들어가도록 폭(--pick-w)을 적음
   ======================================== */
const pickBody = document.getElementById('pick-body');
const pickHome = pickBody.parentNode;
const btnPickOpen = document.getElementById('btn-pick-open');
const stageBox = document.getElementById('video-container');
let pickPop = null, btnPickSet = null;
const PICK_OPEN = { ready: '✏️ 점 찍기 열기', pick: '✏️ 점 찍기 이어 하기', done: '✏️ 점 찍기 다시 열기' };
function setPhase(p) { pickBody.dataset.phase = p; btnPickOpen.textContent = PICK_OPEN[p] || PICK_OPEN.ready; }
function fitStage() {
    if (!pickPop || !(canvas.width > 0 && canvas.height > 0)) return;
    const w = stageBox.clientWidth, h = stageBox.clientHeight;
    if (w > 0 && h > 0) stageBox.style.setProperty('--pick-w', Math.max(80, Math.floor(Math.min(w, h * canvas.width / canvas.height))) + 'px');
}
if (window.ResizeObserver) new ResizeObserver(fitStage).observe(stageBox);
// ⚙️ 설정(자 길이 · mm/px · 다중섬광 간격) 펼치기 · 접기 — 좁은 화면에서만 (넓은 화면은 늘 보임)
function showPickSet(on) {
    pickBody.classList.toggle('set-open', !!on);
    if (btnPickSet) btnPickSet.setAttribute('aria-expanded', on ? 'true' : 'false');
}
function pickBack() {
    showPickSet(false);
    pickBody.classList.remove('pick-pop');
    pickHome.insertBefore(pickBody, btnPickOpen);
    zoomOverlay.style.display = 'none';
    btnPickSet = null;
}
function openPick() {
    if (pickPop || !frames.length || !window.LabKit || typeof LabKit.popup !== 'function') return;
    btnPickSet = document.createElement('button');
    btnPickSet.type = 'button'; btnPickSet.id = 'btn-pick-set'; btnPickSet.textContent = '⚙️ 설정';
    btnPickSet.setAttribute('aria-controls', 'track-controls'); btnPickSet.setAttribute('aria-expanded', 'false');
    btnPickSet.addEventListener('click', () => showPickSet(!pickBody.classList.contains('set-open')));
    pickBody.classList.add('pick-pop');
    const p = pickPop = LabKit.popup({ title: '✏️ 점 찍기', body: pickBody, head: btnPickSet, full: true });
    if (pickBody.dataset.phase === 'done') resumePick();
    fitStage();
    p.then(() => { if (pickPop === p) { pickPop = null; pickBack(); } });   // ✕ 닫기 · Esc · 뒤로 가기: 찍은 점은 그대로 두고 카드로
}
// 합성한 뒤 다시 열면 점을 고칠 수 있게 점 찍는 상태로 되돌림 (같은 장면 = 같은 회차라, 다시 합성하면 그 회차가 고쳐짐)
function resumePick() {
    isSelectingMode = true;
    frameNavControls.hidden = false;
    trackingInfo.style.display = 'block';
    setPhase('pick');
    displayFrame(currentFrameIndex);
    statusMsg.classList.remove('ff-warn-line');
    statusMsg.innerText = '점을 고칠 수 있어요. ↩️ 취소로 지우거나 이어서 누른 뒤 ✓ 합성 실행.';
}
function closePick() {
    if (!pickPop) return;
    const p = pickPop; pickPop = null;
    pickBack();
    p.close('done', true);
}
btnPickOpen.addEventListener('click', openPick);

// 장면이 있을 때만 보이는 것들(재기 · 시작 단추, 이 회차는 · 합성 실행, 기준 길이 · 간격 설정)
function showTools(on) {
    document.querySelectorAll('.ff-tools').forEach(el => { el.hidden = !on; });
}
// 5. 데이터의 작은 탭 열기: 1 = ① 찍기, 2 = ② 점 찍기, 3 = ③ 표 · 사진 (노트북은 탭이 없어 아무 일도 없음)
function openMeasureTab(n) {
    const b = document.querySelectorAll('.ff-measure > nav.subtabs button')[n - 1];
    if (b && b.getAttribute('aria-selected') !== 'true') b.click();
}
// 장면을 화면 높이 안에 다 보이게: 가로세로 비를 CSS 에 알려 줌 (폭 = 남는 높이 × 비)
function fitCanvas(c) {
    if (c.width > 0 && c.height > 0) c.style.setProperty('--ff-ar', (c.width / c.height).toFixed(4));
    if (c === canvas) pickBody.classList.toggle('tall', c.height > c.width);   // 세로로 긴 장면: 폰에서는 프레임 줄을 장면 옆에 세움
}
// 합성 사진이 있는지: ③ 표 · 사진을 두 칸(사진 | 표)으로 놓을지 정함
function showStrobo(on) {
    stroboContainer.style.display = on ? 'block' : 'none';
    const out = stroboContainer.closest('.ff-out');
    if (out) out.classList.toggle('has-strobo', on);
}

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
    showStrobo(false);
    renderDataTable();
    finishExtraction();
}
const camera = window.FreeFallCamera && document.getElementById('cam-box') ? FreeFallCamera.create({
    onFrames: loadFrames,
    onRetake: () => {
        // 다시 찍기: 점 찍던 화면을 접고 카메라로
        isSelectingMode = false;
        closePick();
        showTools(false);
        setPhase('none');
        frameNavControls.hidden = true;
        trackingInfo.style.display = 'none';
        statusMsg.innerText = "1단계: 🔒 노출 고정 → ● 녹화 → 공을 떨어뜨리고 ■ 멈춤.";
        statusMsg.classList.remove('ff-warn-line');
    }
}) : null;

function finishExtraction() {
    if (frames.length > 0) {
        currentFrameIndex = 0;
        fitCanvas(canvas); fitCanvas(canvasStrobo);
        displayFrame(currentFrameIndex);
        showTools(true);
        setPhase('ready');
        openMeasureTab(2);   // 장면이 준비됐으면 바로 ② 점 찍기 …
        openPick();          // … 를 화면 가득 팝업으로
        frameNavControls.hidden = true;
        trackingInfo.style.display = 'none';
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

    frameNavControls.hidden = false;
    trackingInfo.style.display = 'block';
    setPhase('pick');
    showPickSet(false);   // 설정을 펼쳐 두었으면 접어 장면을 크게

    displayFrame(0);
    statusMsg.innerText = "3단계: 프레임마다 공 중심을 누르세요. 길게 누르면 확대해서 고를 수 있어요.";
    // 기준 길이를 안 재고 시작하면 알림 (막지 않음, 2026-12-09 자유낙하 가상 수업: 하 수준 조가 건너뛰어 g ≈ 1)
    const noCalib = Math.abs(parseFloat(pixelToMmInput.value) - 1) < 1e-9;
    statusMsg.classList.toggle('ff-warn-line', noCalib);
    if (noCalib) statusMsg.innerText = '📏 아직 기준 길이를 안 쟀어요 — \'📏 기준 길이 재기\'를 누르고 자 양 끝을 눌러요. 안 재면 g 가 엉뚱하게 나와요. (그다음 공 중심을 누르면 돼요)';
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
    
    // 확대 창은 손가락에 가리지 않게 장면의 반대쪽 구석에: 왼쪽 절반을 누르면 오른쪽에, 위쪽을 누르면 아래에.
    //  크기는 장면에 맞춰(높이의 45 % 안) — 장면이 작게 보여도(옆으로 눕힌 폰) 누른 자리를 덮지 않음
    const onLeft = x < canvas.width / 2, onTop = y < canvas.height * 0.45;
    const cr = canvas.getBoundingClientRect(), sr = stageBox.getBoundingClientRect(), px = v => Math.round(v + 8) + 'px';
    zoomOverlay.style.width = Math.round(Math.max(96, Math.min(220, cr.width * 0.6, cr.height * 0.45))) + 'px';
    zoomOverlay.style.left = onLeft ? 'auto' : px(cr.left - sr.left); zoomOverlay.style.right = onLeft ? px(sr.right - cr.right) : 'auto';
    zoomOverlay.style.top = onTop ? 'auto' : px(cr.top - sr.top); zoomOverlay.style.bottom = onTop ? px(sr.bottom - cr.bottom) : 'auto';
    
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

// 재기 단추 글: 그림과 글을 따로 둠 (좁은 화면에서는 그림 위 · 글 아래로 쌓임)
function calibLabel(on) {
    btnCalibrate.classList.toggle('on', on);
    btnCalibrate.firstElementChild.textContent = on ? '✖' : '📏';
    btnCalibrate.lastElementChild.textContent = on ? '재기 취소' : '기준 길이 재기';
}
function setCalibrating(on) {
    calibrating = on;
    calibPoints = [];
    calibLabel(on);
    if (on) showPickSet(false);   // 자 양 끝을 누를 수 있게 장면을 크게
    if (on) {
        calibInfo.innerText = '화면에서 자의 0 눈금(한쪽 끝)을 누르세요.';
    }
    if (frames.length > 0) displayFrame(currentFrameIndex);
}

btnCalibrate.addEventListener('click', () => {
    if (frames.length === 0) { window.LabKit.notice('먼저 ① 찍기에서 장면을 찍으세요.', { kind: 'warn' }); return; }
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
    calibLabel(false);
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
    if (!dataPoints.length) return;
    const keep = dataPoints, tag = videoTag;
    dataPoints = [];
    selectedCount.innerText = '0';
    renderDataTable();
    displayFrame(currentFrameIndex);
    // 묻지 않고 지운 뒤 되돌리기 (docs/kit.md). 그 사이 새 장면을 찍었거나 다시 점을 찍었으면 되돌리지 않음
    window.LabKit.notice('찍은 점 ' + keep.length + '개를 모두 지웠어요', { undo: () => {
        if (videoTag !== tag || dataPoints.length) return;
        dataPoints = keep;
        selectedCount.innerText = dataPoints.length;
        renderDataTable();
        displayFrame(currentFrameIndex);
    } });
});

/* ========================================
   단계 4: 다중섬광사진 합성
   ======================================== */

btnStrobo.addEventListener('click', () => {
    if (dataPoints.length === 0) {
        window.LabKit.notice('찍은 점이 없어요. 먼저 장면에서 물체 중심을 눌러 주세요.', { kind: 'warn' });
        return;
    }

    const step = parseInt(stepSlider.value);
    showStrobo(true);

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
    frameNavControls.hidden = true;
    trackingInfo.style.display = 'none';
    setPhase('done');
    closePick();   // 팝업을 닫고 ③ 표 · 사진으로 (다시 고치려면 ② 점 찍기의 ✏️ 점 찍기 열기)
    statusMsg.innerText = PHONE_LINK ? "분석 완료! ③ 사진 · 보내기에서 📤 고른 회차 보내기를 누르면 노트북 6. 결과에 들어가요."
        : "분석 완료! 합성된 사진은 ③ 표 · 사진에, 그래프와 맞춤 결과는 6. 결과에서 확인하세요.";
    analysisDone = true;
    document.getElementById('result-empty').hidden = true;
    renderDataTable();
    drawGraph(true);
    btnCsv.style.display = 'inline-block';
    openMeasureTab(3);   // 합성했으면 바로 ③ 표 · 사진 (QR 로 연 폰은 ③ 사진 · 보내기)
});

/* ========================================
   그래프 및 데이터 내보내기
   ======================================== */

// record: '✓ 합성 실행'으로 부를 때만 true → 그 결과를 👥 조 공유로 보낼 '내 결과'로 정한다 (종류만 바꿔 다시 그릴 때는 그대로)
function drawGraph(record) {
    chartWrapper.style.display = 'block';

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
            { label: '9.8 m/s² 와의 오차율', value: `${fmt(Math.abs(g - 9.8) / 9.8 * 100, 1)} %` },
            { label: '처음 속도 b', value: `${fmt(fit.coef[1] / 1000, 3)} m/s` },
            { label: '결정계수 R²', value: fmt(fit.r2, 4) }
        ] : [], (fit ? '' : '맞춤에는 점이 4개 이상 필요합니다. ') + calibNote);
        showFitWarn(g, Math.abs(pixelToMm - 1) < 1e-9);
        if (record) setRun('free-fall', rows, pixelToMm, { g, r2: fit ? fit.r2 : null, errPct: g === null ? null : Math.abs(g - 9.8) / 9.8 * 100 });
        const scatterData = rows.map(r => ({ x: +r.t.toFixed(4), y: +r.y.toFixed(2) }));

        // 공통 그래프(js/lab-chart.js). 세로축은 아래로 갈수록 + (낙하 거리). 높이는 페이지 CSS(#chart 등)가 화면 높이에 맞춰 정함
        LabChart.draw(document.getElementById('chart'), {
            x: { label: '경과 시간 (초)' }, y: { label: '낙하 거리 (mm)', reverse: true },
            series: [
                { label: '낙하 거리 (mm)', pts: scatterData, color: '#c62828', width: 1.5, dots: 6 },
                { label: '2차 함수 맞춤', pts: fitCurve(fit, ts), color: 'rgba(21, 101, 192, 0.8)', dash: [6, 4], tip: false }
            ].concat(incomingDatasets('free-fall', rows, r => ({ x: r.t, y: r.y }))),
            legend: true, title: '자유낙하 t-y 그래프', file: '자유낙하-t-y'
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
            items.push({ label: '9.8 m/s² 와의 오차율', value: `${fmt(Math.abs(gY - 9.8) / 9.8 * 100, 1)} %` });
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
        
        // 공통 그래프(js/lab-chart.js)
        LabChart.draw(document.getElementById('chart-x-t'), {
            x: { label: '시간 (초)' }, y: { label: 'X (mm)' },
            series: [
                { label: 'X 위치 (mm)', pts: scatterDataXT, color: '#1565c0', width: 1.5, dots: 5 },
                { label: '직선 맞춤', pts: fitCurve(fitX, ts), color: 'rgba(95, 107, 122, 0.9)', dash: [6, 4], tip: false }
            ].concat(incomingDatasets('projectile', rows, r => ({ x: r.t, y: r.x }))),
            legend: true, title: 'X-t 그래프', file: '2차원운동-x-t'
        });
        LabChart.draw(document.getElementById('chart-y-t'), {
            x: { label: '시간 (초)' }, y: { label: 'Y (mm)' },
            series: [
                { label: 'Y 위치 (mm)', pts: scatterDataYT, color: '#2f9e44', width: 1.5, dots: 5 },
                { label: '2차 함수 맞춤', pts: fitCurve(fitY, ts), color: 'rgba(95, 107, 122, 0.9)', dash: [6, 4], tip: false }
            ].concat(incomingDatasets('projectile', rows, r => ({ x: r.t, y: r.y }))),
            legend: true, title: 'Y-t 그래프', file: '2차원운동-y-t'
        });
        LabChart.draw(document.getElementById('chart-y-x'), {
            x: { label: 'X (mm)' }, y: { label: 'Y (mm)' },
            series: [{ label: '궤적', pts: scatterDataYX, color: '#c62828', width: 1.5, dots: 5 }],
            title: 'Y-X 궤적', file: '2차원운동-궤적'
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
let share = null, lab = null, currentStep = 'purpose', role = 'laptop';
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
function runsChanged() {
    writeJson(RUNS_KEY, ffRuns);
    renderGroupResults();
    renderValPick(true);
    if (share) { share.render(); if (IN_CLASS && role !== 'phone' && !PHONE_LINK) sendToTeacher(); }
}
function deleteRun(id) {
    ffRuns = ffRuns.filter(r => r.id !== id);
    if (viewRun && viewRun.key === 'me:' + id) setViewRun(null);
    runsChanged();
}
// 지운 회차를 제자리에 되돌림 (같은 id 가 그 사이 다시 생겼으면 그대로 둠)
function restoreRun(run, at) {
    if (!run || ffRuns.some(r => r.id === run.id)) return;
    ffRuns.splice(Math.min(at, ffRuns.length), 0, run);
    runsChanged();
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
    if (window.LabChart) drawGraph();
    renderGroupResults();
    if (lab) lab.show('result');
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
        return { label: '📥 ' + it.from + ' ' + it.title, pts: it.rows.map(r => { const p = pick(r); return { x: p.x - p0.x + base.x, y: p.y - p0.y + base.y }; }),
            color: c, dash: [4, 4], width: 1.5, dots: 3 };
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
    if (d) {
        // 묻지 않고 지운 뒤 되돌리기 (docs/kit.md). 보낸 회차면 다시 📤 보낼 때 사이트 저장소에서도 빠짐(수업에서는 저절로 다시 보냄)
        const r = list[Number(d.dataset.del)];
        if (!r || !r.mine) return;
        const at = ffRuns.findIndex(x => x.id === r.mine), gone = ffRuns[at];
        if (!gone) return;
        deleteRun(r.mine);
        window.LabKit.notice("'" + r.title + "' 회차를 지웠어요", { undo: () => restoreRun(gone, at) });
    }
});
document.getElementById('btn-view-mine').addEventListener('click', () => {
    setViewRun(null);
    renderGroupResults();
    if (analysisDone && dataPoints.length > 0 && window.LabChart) drawGraph();
    else document.getElementById('result-empty').hidden = false;
});
function shareOptions() {
    if (!window.ClassShare || !window.AccelShare) return null;
    return {
        shareMount: '#share-mount',
        csvHint: '5. 데이터 → ③ 표 · 사진 → 📊 CSV 다운로드',
        phone: true,        // 노트북 '📱 폰으로 측정하기' → 폰에서 영상 찍기·점 찍기 → 고른 회차를 노트북으로
        onRole: r => {
            role = r;
            document.body.classList.toggle('is-phone', r === 'phone');
            if (r === 'phone') forcePhoneView();
            if (lab && r === 'phone') lab.show('data');
        },
        deleteItem: id => deleteRun(id),
        onPhoneData: () => { if (lab && currentStep !== 'result') lab.show('result'); },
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
            if (((analysisDone && dataPoints.length > 0) || viewRun) && window.LabChart) drawGraph();
            return true;
        },
        incomingCount: () => Object.keys(incomingFF).length,
        clearIncoming: () => {
            incomingFF = {}; writeJson(IN_KEY, incomingFF);
            if (viewRun && viewRun.key.startsWith('in:')) setViewRun(null);
            renderGroupResults();
            if (((analysisDone && dataPoints.length > 0) || viewRun) && window.LabChart) drawGraph();
        },
        getStep: () => currentStep,
        getPoints: () => dataPoints.length || ffRuns.reduce((n, r) => n + r.rows.length, 0),
        pollWhen: () => ['data', 'result', 'conclusion'].includes(currentStep)
    };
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
   시작: 실험 틀(js/kit/frame.js)이 머리 한 줄 · 단계 탭 · 단추 줄 · 두 칸을 그리고, 조 공유(ClassShare) · 보고서(ReportAI)도 함께 붙인다
   ======================================== */
(function initPage() {
    let savedMode = 'free-fall';
    try { savedMode = localStorage.getItem(MODE_KEY) || 'free-fall'; } catch (e) { /* 저장 불가 */ }
    setAnalysisMode(savedMode, false);

    lab = window.LabKit.frame({
        exp: 'freefall',
        steps: {
            flows: true,
            key: 'free-fall',
            start: PHONE_LINK ? 'data' : undefined,   // 노트북의 QR 로 연 폰은 바로 5. 데이터(찍기 · 점 찍기)
            onShow: step => {
                currentStep = step;
                if (share) share.stepChanged();
                if (step === 'data') renderValPick();
                if (step === 'result') renderGroupResults();
            }
        },
        share: shareOptions(),
        // 📝 보고서 쓰기 · AI 피드백(7. 결론의 보고서 블록) + 변인 카드(4. 과정) · 예상 ↔ 결과(6 · 7)
        report: {
            vars: { vars: [{ key: 'ball', name: '공의 질량 (공 종류)' }, { key: 'height', name: '떨어뜨리는 높이' }, { key: 'cam', name: '카메라 거리·각도' }, { key: 'scale', name: '기준 길이 (자)' }],
                choose: ['ball', 'height'], measure: '그래프에서 구한 중력 가속도 g', predictQ: '— {var}을(를) 늘리면 구한 g 는?',
                predict: [{ key: 'up', label: '커진다' }, { key: 'down', label: '작아진다' }, { key: 'same', label: '거의 같다' }, { key: 'unknown', label: '잘 모르겠다' }] },
            contextFrom: '#fit-result, #group-results'
        }
    });
    share = lab.share || null;
    // 📱 노트북의 QR 로 연 폰: '고른 회차 보내기' 띠를 맨 위(수업 띠 자리) 대신 ③ 으로 옮김 — 찍기 → 점 찍기 → 보내기 차례가 되고, 카메라가 첫 화면에 옴
    if (PHONE_LINK) {
        const out = document.querySelector('.ff-out'), strip = document.querySelector('.kit-lab .cs-phone');
        if (out && strip) { out.dataset.subtab = '③ 사진 · 보내기'; out.insertBefore(strip, out.firstChild); }
    }
    renderGroupResults();
    // 💻 노트북·PC 는 측정 없이 분석만: 5. 데이터에 '📱 폰으로 측정해 보내기' QR 카드 (폰에서는 숨김이라 만들지 않음 — 조 코드를 저절로 만들기 때문)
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
    if (role === 'phone') lab.show('data');   // 폰으로 연 화면은 바로 5. 데이터(찍기 · 점 찍기)
})();
