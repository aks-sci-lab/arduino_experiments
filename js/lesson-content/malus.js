/* 🎬 발표 보기 설명 화면 — 말루스 법칙 (고2·고3 물리, 7단계 · 가설연역)
   형식은 js/lesson-slides.js 맨 위. 개념 문장은 projects/malus-law.html 2. 이론과 같은 말.
   분량 기준(2026-11-27): 한 장에 일 하나 · 프로젝터 글 80자 안('🔧 선생님용' 빼고) · 차시마다 8장 안팎 · 같은 것을 두 번 묻지 않기.

   차시 시간표 (1차시 ≈ 45분, 실험 3차시 + 보고서 1차시)
     1차시 — 1 목적 · 2 이론                (설명 7장 ≈ 26분 + 선생님 시범 · 편광판 돌려 보기)
     2차시 — 3 준비물 · 4 과정 · 5 데이터 첫 장(이제 재요 — 5 데이터 탭이 열려야 잴 수 있음) (설명 8장 ≈ 25분 + 장치 놓기 · 첫 회차 20분)
     3차시 — 5 데이터 나머지 · 6 결과              (설명 6장 ≈ 22분 + 2회차 측정 · 모델 비교 20분)
     4차시 — 7 결론 · 보고서 쓰기           (설명 4장 ≈ 13분 + 보고서 30분)

   비계(인과관계): 1차시는 '편광 · 진폭 성분 E₀ cos θ' 까지만 → 2차시 처음에 학생이 4. 과정 ① 에서 밝기 모양을 예측
   → 3차시에 데이터로 모델(직선 · |cos| · cos²)을 가린 뒤에야 '세기 ∝ 진폭²' 과 말루스 법칙 식을 연다(ml-law).

   key 가 'my-ml-…' 인 장 = 📱 학생이 답하는 물음(resp). 띄우면 학생 태블릿·노트북(폰도 됨)에 답 칸, 전자칠판에 수·막대(정답 ✅ 는 풀이 뒤).
   그 밖의 key = 학생 화면의 답(data-lesson-answer)과 짝 — 풀이를 열면 학생 화면에서도 열림. */
(function (root, factory) {
    var data = factory();
    if (typeof module === 'object' && module.exports) module.exports = data;
    if (root) {
        var LC = root.LessonContent || (root.LessonContent = { _wait: {}, add: function (k, v) { this._wait[k] = v; } });
        LC.add(data.key, data.lesson);
    }
})(typeof self !== 'undefined' ? self : typeof globalThis !== 'undefined' ? globalThis : null, function () {
    'use strict';

    // 장치: 레이저 → 편광판(돌림) → 종이 스크린 → 카메라(태블릿·폰)
    var SVG_SETUP = '<svg viewBox="0 0 340 130" role="img" aria-label="레이저, 돌리는 편광판, 종이 스크린, 카메라를 한 줄로 놓은 장치">' +
        '<line x1="62" y1="60" x2="232" y2="60" stroke="#e53935" stroke-width="4"/>' +
        '<rect x="8" y="46" width="54" height="28" rx="5" fill="#455a64"/><text x="35" y="96" text-anchor="middle" font-size="13" fill="#37474f">레이저</text>' +
        '<circle cx="124" cy="60" r="30" fill="#e0f2f1" stroke="#00796b" stroke-width="3"/><line x1="124" y1="34" x2="124" y2="86" stroke="#00796b" stroke-width="3"/>' +
        '<path d="M152 34 a32 32 0 0 1 4 18" stroke="#6a1b9a" stroke-width="3" fill="none"/><path d="M150 46 L156 53 L160 44" stroke="#6a1b9a" stroke-width="3" fill="none"/>' +
        '<text x="124" y="114" text-anchor="middle" font-size="13" fill="#37474f">편광판 (돌림)</text>' +
        '<rect x="232" y="22" width="10" height="76" fill="#fff8e1" stroke="#8d6e63" stroke-width="2"/><circle cx="237" cy="60" r="9" fill="#ef9a9a" opacity=".8"/>' +
        '<text x="237" y="114" text-anchor="middle" font-size="13" fill="#37474f">종이</text>' +
        '<rect x="282" y="30" width="44" height="62" rx="7" fill="#263238"/><circle cx="296" cy="60" r="7" fill="#90caf9"/>' +
        '<text x="304" y="114" text-anchor="middle" font-size="13" fill="#37474f">카메라</text></svg>';
    // 편광 안 된 빛(여러 방향) → 편광판(투과축 세로) → ? (지난 빛의 방향은 물음 — 그림에 답을 그리지 않음)
    var ARW = function (a) { return '<line x1="60" y1="65" x2="' + (60 + 34 * Math.cos(a)).toFixed(1) + '" y2="' + (65 - 34 * Math.sin(a)).toFixed(1) + '" stroke="#1565c0" stroke-width="3"/>' +
        '<line x1="60" y1="65" x2="' + (60 - 34 * Math.cos(a)).toFixed(1) + '" y2="' + (65 + 34 * Math.sin(a)).toFixed(1) + '" stroke="#1565c0" stroke-width="3"/>'; };
    var SVG_POL = '<svg viewBox="0 0 320 140" role="img" aria-label="여러 방향으로 진동하는 빛이 세로 투과축 편광판을 지나면 어느 방향으로 진동할지 묻는 그림">' +
        ARW(0) + ARW(Math.PI / 4) + ARW(Math.PI / 2) + ARW(3 * Math.PI / 4) +
        '<text x="60" y="124" text-anchor="middle" font-size="13" fill="#37474f">여러 방향</text>' +
        '<path d="M104 65 H136" stroke="#37474f" stroke-width="2.5"/><path d="M130 59 L138 65 L130 71" stroke="#37474f" stroke-width="2.5" fill="none"/>' +
        '<rect x="146" y="18" width="40" height="94" rx="4" fill="#e0f2f1" stroke="#00796b" stroke-width="3"/>' +
        '<g stroke="#00796b" stroke-width="2"><line x1="156" y1="26" x2="156" y2="104"/><line x1="166" y1="26" x2="166" y2="104"/><line x1="176" y1="26" x2="176" y2="104"/></g>' +
        '<text x="166" y="130" text-anchor="middle" font-size="13" fill="#00796b">투과축 ↕</text>' +
        '<path d="M196 65 H228" stroke="#37474f" stroke-width="2.5"/><path d="M222 59 L230 65 L222 71" stroke="#37474f" stroke-width="2.5" fill="none"/>' +
        '<text x="270" y="78" text-anchor="middle" font-size="40" font-weight="700" fill="#c62828">?</text></svg>';
    // 투과축(세로)과 θ 만큼 기운 진동 E₀ — 투과축 방향 성분은 '?' (풀이에서 E₀ cos θ)
    var SVG_COMP = '<svg viewBox="0 0 300 170" role="img" aria-label="세로 투과축과 각 θ 를 이룬 진동 E₀, 투과축 방향 성분의 크기를 묻는 그림">' +
        '<line x1="120" y1="160" x2="120" y2="10" stroke="#00796b" stroke-width="3" stroke-dasharray="8 5"/><text x="128" y="20" font-size="13" fill="#00796b">투과축</text>' +
        '<line x1="120" y1="150" x2="196" y2="40" stroke="#1565c0" stroke-width="5"/><path d="M184 44 L197 38 L194 53" fill="#1565c0"/>' +
        '<text x="206" y="44" font-size="16" font-weight="700" fill="#1565c0">E₀</text>' +
        '<line x1="196" y1="40" x2="120" y2="40" stroke="#90a4ae" stroke-width="2" stroke-dasharray="4 4"/>' +
        '<line x1="120" y1="150" x2="120" y2="44" stroke="#c62828" stroke-width="6"/><text x="104" y="100" text-anchor="end" font-size="20" font-weight="700" fill="#c62828">?</text>' +
        '<path d="M120 112 A38 38 0 0 1 141 118" stroke="#6a1b9a" stroke-width="2.5" fill="none"/><text x="140" y="108" font-size="15" fill="#6a1b9a">θ</text></svg>';

    var lesson = {
        title: '말루스 법칙',
        stages: {
            /* ===== 1차시: 1 목적 · 2 이론 ===== */
            purpose: [
                { kind: 'ask', min: 5, title: '👀 먼저 보기: 편광판을 돌리면?', key: 'my-ml-look', mode: 'phone',
                    body: '<p>편광판을 <b>천천히 한 바퀴</b> 돌리기.</p>',
                    img: SVG_SETUP,
                    ask: '종이 스크린의 밝기는 어떻게 될까?',
                    resp: { type: 'pick', choices: ['변하지 않는다', '밝아졌다 어두워졌다 되풀이', '점점 어두워지기만 한다'], answer: 1 },
                    reveal: '<p>한 바퀴에 <b>두 번</b> 밝고 두 번 거의 깜깜 — 180° 마다 되풀이하기.</p>',
                    note: '답을 모은 뒤 선생님 장치로 직접 돌려 보여 주기(교실을 조금 어둡게, 레이저는 종이에만). "왜 90° 에서 어두워질까?" 를 두세 조에게 묻고 답은 열지 않음.' },
                { kind: 'ask', min: 3, title: '🎯 오늘 알아낼 것', key: 'ml-purpose',
                    ask: '밝기가 줄어드는 "모양"을 알려면 무엇을 재야 할까?',
                    reveal: '<p><b>편광판 각도 θ</b> 마다 <b>밝기 I</b> — 그 그래프가 어떤 식을 따르는지 데이터로 가리기.</p>',
                    note: '풀이를 열면 학생 화면 1. 목적의 실험 목적 목록이 열림. 이 차시에는 cos² 를 말하지 않음(2차시 예측 → 3차시 데이터로).' },
                { kind: 'how', min: 2, title: '🗺 네 차시 순서',
                    body: '<ol><li>개념 — 편광 · 투과축</li><li>예측 · 계획 · 측정 시작</li><li>측정 · 모델 비교</li><li>결론 · 보고서</li></ol>',
                    note: '2인 1조. 설명은 이 전자칠판(손가락으로 밀어 넘겨도 됨). 측정은 태블릿 카메라(노트북 조는 📱 QR 로 폰·태블릿 연결), 분석·보고서는 태블릿·노트북.' }
            ],
            theory: [
                { kind: 'ask', min: 4, title: '〰 빛은 옆으로 진동', key: 'ml-wave',
                    body: '<p>빛은 진행 방향에 <b>수직으로</b> 진동하는 파동(횡파)임.</p>',
                    img: SVG_POL,
                    ask: '편광판을 지난 빛은 어느 방향으로 진동할까?',
                    reveal: '<p><b>투과축</b> 한 방향만 — 이런 빛을 <b>선편광</b>이라고 함.</p>',
                    note: '햇빛·전구 빛은 여러 방향이 섞인 \'편광되지 않은 빛\' — 편광판 하나를 지나면 세기가 약 절반. 풀이를 열면 학생 화면 2-1 둘째 문단이 열림.' },
                { kind: 'ask', min: 4, title: '🔦 레이저 빛은 어떨까?', key: 'my-ml-laser', mode: 'phone',
                    body: '<p>방금 편광판 <b>하나</b>만 돌렸는데 밝기가 바뀜.</p>',
                    ask: '그렇다면 레이저 빛은?',
                    resp: { type: 'pick', choices: ['여러 방향이 섞인 빛', '이미 한 방향으로 편광된 빛', '편광과 상관없는 빛'], answer: 1 },
                    reveal: '<p>레이저 빛은 대부분 <b>이미 편광</b>. 그래서 편광판 <b>하나</b>만 돌려도 됨.</p>',
                    note: 'LED 손전등 앞에서 편광판 하나를 돌리면 거의 그대로임을 보여 주면 대비가 됨. 편광되지 않은 레이저면 앞에 편광판 하나를 고정하고 두 번째를 돌림. 모니터 빛도 이미 편광(4차시).' },
                { kind: 'ask', min: 5, title: '📐 비스듬히 만나면?', key: 'ml-amp',
                    img: SVG_COMP,
                    ask: '진동이 투과축과 θ 만큼 기울면, 통과하는 진폭은?',
                    reveal: '<p class="formula">E = E₀ cos θ</p><p>💬 말로: 투과축 방향 <b>성분</b>만 지나감.</p>',
                    note: '벡터 성분 분해(힘의 분해와 같음). θ = 0° → E₀, 90° → 0 을 함께 확인하기.' },
                { kind: 'ask', min: 3, title: '💡 밝기도 cos θ 배일까?', key: 'ml-bright',
                    body: '<p>스크린 밝기 = 빛의 <b>세기 I</b>.</p>',
                    ask: '진폭이 cos θ 배가 되면, 세기 I 도 cos θ 배일까?',
                    reveal: '<p>다음 시간에 <b>각자 생각을 적고</b>, 그다음 <b>데이터로</b> 가리기!</p>',
                    note: '여기서 답(세기 ∝ 진폭²)을 말하지 않음. 2차시 첫 활동이 학생 화면 4. 과정 ① 예측(직선 · cos · cos² 고르기 + 그래프 그리기)이고, 3차시 \'왜 cos² 일까?\' 장에서 엶.' }
            ],

            /* ===== 2차시: 3 준비물 · 4 과정 · 측정 시작 ===== */
            materials: [
                { kind: 'safety', min: 3, title: '🦺 레이저 안전 약속',
                    body: '<ul><li>레이저를 <b>눈에 비추지 않기</b></li><li>거울 · 유리 치우기</li><li>받침에 고정, 쓸 때만 켜기</li></ul>',
                    note: '레이저 포인터는 1 mW 안팎(Class 2)만. 빛이 책상 밖·사람 쪽으로 나가지 않게 종이 스크린 뒤를 벽이나 상자로 막기.' },
                { kind: 'how', min: 2, title: '🧰 조마다 준비물',
                    img: SVG_SETUP,
                    body: '<p>레이저 · 편광판(각도기) · 종이 스크린 · 태블릿 · 받침 · 테이프</p>',
                    note: '편광판은 회전 눈금판에 붙이면 각도 읽기가 쉬움. 레이저가 없으면 모니터 화면(이미 편광)을 광원으로.' }
            ],
            procedure: [
                { kind: 'how', min: 4, title: '✏️ 먼저 내 생각 적기', key: 'ml-guess', mode: 'phone',
                    body: '<p><b>4. 과정 ① </b>: 0°→180° 밝기 모양을 고르고, 그래프를 그리고, 까닭을 적기.</p>',
                    note: '1차시 마지막 물음(\'세기도 cos θ 배일까?\')의 답을 여기서 각자 고르게 함. 적은 예측은 6. 결과 정규화 그래프에 겹쳐 보여 3차시에 견줌. 조 안에서 서로 다른 예측이면 좋음.' },
                { kind: 'ask', min: 4, title: '🔍 어디를 촘촘히 잴까?', key: 'my-ml-dense', mode: 'phone',
                    body: '<p>0°~180° 를 15° 간격으로 재려 하기.</p>',
                    ask: '모양(직선 · cos · cos²)을 가장 잘 가를 곳은?',
                    resp: { type: 'pick', choices: ['0° 근처 (가장 밝은 곳)', '60°~75° 근처', '어디든 같다'], answer: 1 },
                    reveal: '<p><b>60°~75°</b> — 세 모델의 값이 모두 갈리는 곳. 그 근처를 촘촘히!</p>',
                    note: '60° 에서 직선 0.33 · cos 0.50 · cos² 0.25, 75° 에서 직선 0.17 · cos 0.26 · cos² 0.07. 45° 에서는 직선과 cos² 이 둘 다 0.50 이라 가를 수 없음. 90° 근처(가장 어두운 곳)도 V 자(직선·|cos|)와 둥근 바닥(cos²)이 갈림. 학생 화면 4. 과정 ② 계획의 \'각도 직접 적기\'에 반영하게 하기.' },
                { kind: 'how', min: 3, title: '🔧 장치 놓기',
                    img: SVG_SETUP,
                    body: '<p>레이저 → 편광판 → 종이 → 카메라. 태블릿과 종이는 <b>테이프로 고정</b>.</p>',
                    note: '카메라는 종이 뒤에서 빛 번짐을 찍음. 측정 영역(초록 사각형)에 번짐 전체가 들어가게 영역을 키우면 조금 흔들려도 값이 거의 안 바뀜.' },
                { kind: 'ask', min: 4, title: '📷 카메라가 스스로 밝게 찍으면?', key: 'ml-camera',
                    ask: '편광판을 돌려 어두워질 때 카메라가 저절로 밝게 찍으면?',
                    reveal: '<p>밝기를 견줄 수 없음 → <b>🔒 노출 고정</b>. 가장 밝을 때 <b>포화 0 %</b> 로.</p>',
                    note: '풀이를 열면 학생 화면 2-5 둘째 문단(포화·노출 고정)이 열림. 포화되면 cos² 꼭대기가 눌려 모델 판단이 틀어짐. 아이폰 등 노출 고정이 안 되면 사진 불러오기.' },
                { kind: 'how', min: 2, title: '👥 두 사람 역할',
                    body: '<ul><li><b>A</b> — 편광판 돌리고 각도 읽기</li><li><b>B</b> — ✅ 측정 기록 (누른 뒤 손 떼기)</li></ul><p>회차마다 역할을 바꾸기.</p>' }
            ],

            /* ===== 2차시 끝 → 3차시: 5 데이터 (첫 장 = 이제 재요, 다음 장부터 3차시) · 6 결과 ===== */
            data: [
                { kind: 'how', min: 3, title: '📱 이제 측정하기', mode: 'phone',
                    body: '<p>5. 데이터: 📷 카메라 → 영역 맞추기 → 🔒 노출 고정 → 각도마다 ✅ 기록</p>',
                    note: '2차시 끝: 이 장에서 5. 데이터를 열고 측정 시간(약 20분) — 3차시는 다음 장부터. 배경을 빼기로 한 조는 레이저를 끄고 🌑 배경 측정. 노트북 조는 5. 데이터 맨 위 QR 로 폰·태블릿을 연결해 재고, 회차를 골라 보내면 노트북 6. 결과에 들어옴.' },
                { kind: 'how', min: 2, title: '🔁 한 바퀴 = 한 회차', mode: 'phone',
                    body: '<p>계획한 각도를 다 재면 1회차. 카메라·종이를 다시 맞췄으면 <b>🆕 새 회차</b>.</p>',
                    note: '2회차 이상 재야 3차시 정규화 비교가 됨. 남은 측정은 이 차시 처음 15분 안에.' },
                { kind: 'ask', min: 3, title: '⚠ 이상해 보이는 값은?', key: 'ml-odd',
                    ask: '결과가 마음에 안 드는 값, 그냥 지워도 될까?',
                    reveal: '<p><b>미리 정한 기준</b>(4. 과정 ③)에 걸린 값만, <b>까닭을 적고</b> 결측 처리함.</p>',
                    note: '학생 화면 6. 결과 ① 데이터 점검 표에서 ⚠ 의심 표시를 보고 결정함. 결과를 본 뒤 기준을 바꾸면 공정하지 않다는 점을 강조하기.' }
            ],
            result: [
                { kind: 'ask', min: 5, title: '📈 어떤 모델이 맞을까?', key: 'my-ml-model', mode: 'phone',
                    body: '<p>6. 결과 ② 그래프 · R² · 잔차를 보기.</p>',
                    ask: '우리 데이터에 가장 잘 맞는 모델은?',
                    resp: { type: 'pick', choices: ['직선', '|cos θ|', 'cos²θ'], answer: -1 },
                    reveal: '<p><b>R² 가 1 에 가깝고 잔차가 0 주위에 고르게</b> 흩어진 모델이 가장 잘 맞는 모델. 내 예측과 같은가?</p>',
                    note: '포화 없이 0°~180° 를 고르게 잰 조는 대개 cos²θ 가 가장 잘 맞음. 다른 모델을 고른 조가 있으면 그 조의 그래프를 함께 보며 포화(꼭대기 눌림)·각도 범위(0~90° 만 잼)를 확인하기. R² 만으로 고르지 않고 잔차 모양을 근거로.' },
                { kind: 'ask', min: 5, title: '💡 왜 cos² 일까?', key: 'ml-law',
                    body: '<p>진폭은 E₀ cos θ 였음.</p>',
                    ask: '세기 I 는 진폭과 어떤 관계일까?',
                    reveal: '<p>세기 ∝ 진폭²</p><p class="formula">I = I₀ cos²θ</p><p>💬 말로: 이것이 <b>말루스 법칙</b>.</p>',
                    note: '풀이를 열면 학생 화면 2-2(말루스 법칙)·2-3(실제 측정 식)이 열림. 1차시 \'밝기도 cos θ 배일까?\' 와 잇기. |cos θ| 모양은 진폭을 잰 셈.' },
                { kind: 'concept', min: 3, title: '📏 실제 측정에 맞춘 식',
                    body: '<p class="formula">I = A · cos²(θ − θ₀) + B</p><p>💬 A 변하는 크기 · θ₀ 가장 밝은 눈금 · B 배경</p>',
                    note: '편광판 눈금 0° 가 가장 밝은 곳과 안 맞고(θ₀), 가장 어두워도 0 이 아니라서(B: 주변 빛·카메라 잡음·편광판이 못 막은 빛) 이 식으로 맞춤.' },
                { kind: 'ask', min: 4, title: '⚖️ 회차끼리 견주려면?', mode: 'phone', stay: true, key: 'ml-norm',
                    body: '<p>6. 결과 ③ \'생각해 보기\'에 먼저 적기.</p>',
                    ask: '회차마다 곡선 높이가 다름. 모양만 견주려면?',
                    reveal: '<p class="formula">(I − B) / A</p><p>💬 말로: 0(가장 어두움)~1(가장 밝음)로 맞추기 — <b>정규화</b>.</p>',
                    note: '풀이를 열면 학생 화면 2-4(정규화)가 열림. 학생은 6. 결과 ③ 생각 칸에 적어야 정규화 그래프가 열림(학습 모드). 정규화 후 내 예측 그래프를 겹쳐 견주게 하기.' }
            ],

            /* ===== 4차시: 7 결론 · 보고서 ===== */
            conclusion: [
                { kind: 'ask', min: 3, title: '〰 잔차에 물결이 남았다면?', key: 'ml-resid',
                    ask: '잔차가 규칙적인 물결 모양이면 무엇을 뜻할까?',
                    reveal: '<p>모델이 <b>빠뜨린 것</b>이 있다는 신호 — 포화 · 노출 · 배경을 의심하기.</p>',
                    note: '풀이를 열면 학생 화면 6. 결과 잔차 그래프 아래 설명이 열림. 잔차가 고르게 흩어진 조와 물결이 남은 조의 그래프를 나란히 보여 주기.' },
                { kind: 'ask', min: 3, title: '🔍 가장 큰 오차 원인은?', key: 'my-ml-cause', mode: 'phone',
                    ask: '우리 조 결과에 가장 크게 영향을 준 것은?',
                    resp: { type: 'pick', choices: ['포화 (꼭대기가 눌림)', '배경 빛', '편광판 각도 읽기', '카메라·종이가 움직임'], answer: -1 },
                    reveal: '<p>정답은 하나가 아님. <b>우리 데이터의 어느 점</b>이 그 까닭을 보여 주나?</p>',
                    note: '고른 까닭을 데이터로 뒷받침하게 하기: 예) 0°·180° 근처 점만 모델보다 낮음 → 포화, 90° 근처가 0 보다 큼 → 배경.' },
                { kind: 'ask', min: 3, title: '🕶 생활 속 편광', key: 'ml-life',
                    ask: '컴퓨터 모니터 앞에서 편광판을 돌리면 어떻게 될까?',
                    reveal: '<p>밝아졌다 어두워졌다 — <b>모니터 빛도 편광</b>! 편광 선글라스도 같은 원리.</p>',
                    note: '시간이 있으면 학생 태블릿 화면 앞에서 직접 돌려 보게 하기(LCD). 편광 선글라스는 물·도로에서 반사된(한 방향으로 편광된) 눈부신 빛을 막음.' },
                { kind: 'how', min: 4, title: '✍️ 보고서 쓰기', key: 'ml-report', mode: 'phone',
                    body: '<ul><li><b>주장</b> — 각도와 밝기의 관계</li><li><b>증거</b> — 그래프 · 잔차 · 정규화</li><li><b>추론</b> — 진폭² · 한계</li></ul>',
                    note: '학생 화면 7. 결론의 보고서 쓰기 한 곳(주장·증거·추론은 결론 칸 위 물음, 🤖 AI 피드백은 교사 화면 ⚙ 설정 → 보고서 AI 를 켜 둔 동안). 남은 시간 약 30분.' }
            ]
        }
    };
    /* 화면 채움(docs/ui-rules.md): 글 · 그림을 넘치지 않는 데까지 이 배수 안에서 키움(js/lesson-slides.js fit). 선생님이 더한 새 장도 같은 값(lesson.grow) */
    var GROW = 2;
    lesson.grow = GROW;
    Object.keys(lesson.stages).forEach(function (k) { lesson.stages[k].forEach(function (s) { s.grow = GROW; }); });
    return { key: 'malus', lesson: lesson };
});
