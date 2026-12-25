/* 🎬 발표 보기 설명 화면 — 열평형 실험 (큰 비커 · 작은 비커, 중3 기본 + [고2 심화] 선택 장, 7단계 · 가설연역)
   형식은 js/lesson-slides.js 맨 위. 개념 문장은 projects/thermal-equilibrium.html 2. 이론과 같은 말.
   분량 기준(2026-11-27): 한 장에 일 하나 · 전자칠판 글 80자 안('🔧 선생님용' 빼고) · 차시마다 8장 안팎 · 같은 것을 두 번 묻지 않기.
   (2026-12-09 16장 → 25장: 글이 길던 장을 나누고 note 로 옮김, 2·3·4 차시에 장을 채움, 장마다 분)

   차시 시간표 (1차시 ≈ 45분, 실험 3차시 + 보고서 1차시)
     1차시 — 1 목적 · 2 이론               (설명 7장 ≈ 27분 + '우리 생각' 쓰기)
     2차시 — 3 준비물 · 4 과정 · 첫 측정     (설명 7장 ≈ 17분 — 끝의 두 장은 5. 데이터의 첫 장 + 센서 연결·① 조건 측정 25분)
     3차시 — 5 데이터 · 6 결과              (설명 7장 ≈ 20분 + ② 조건·반복 측정 20분)
     4차시 — 7 결론 · 보고서 쓰기           (설명 4장 ≈ 11분 + 보고서 30분)
   [고2 심화] 장(th-adv · τ 비교)은 중3 반이면 넘기거나 수업 자료 편집에서 숨김.

   key 가 'my-th-…' 인 장 = 📱 학생이 답하는 물음(resp). 띄우면 학생 노트북·태블릿에 답 칸, 전자칠판에 수·막대(정답 ✅ 는 풀이 뒤).
   그 밖의 key = 학생 화면의 답(data-lesson-answer)과 짝 — 풀이를 열면 학생 화면에서도 열림(같은 단계에 둠). */
(function (root, factory) {
    var data = factory();
    if (typeof module === 'object' && module.exports) module.exports = data;
    if (root) {
        var LC = root.LessonContent || (root.LessonContent = { _wait: {}, add: function (k, v) { this._wait[k] = v; } });
        LC.add(data.key, data.lesson);
    }
})(typeof self !== 'undefined' ? self : typeof globalThis !== 'undefined' ? globalThis : null, function () {
    'use strict';

    var SVG_BEAKER = '<svg viewBox="0 0 260 190" role="img" aria-label="찬물이 든 큰 비커 안에 뜨거운 물이 든 작은 비커와 두 무선 온도 센서가 들어 있는 그림">' +
        '<rect x="35" y="45" width="190" height="120" rx="10" fill="#e3f2fd" stroke="#1565c0" stroke-width="4"/>' +
        '<rect x="39" y="88" width="182" height="73" rx="6" fill="#bbdefb"/>' +
        '<rect x="85" y="64" width="90" height="92" rx="8" fill="#ffebee" stroke="#c62828" stroke-width="3.5"/>' +
        '<rect x="89" y="96" width="82" height="56" rx="5" fill="#ffcdd2"/>' +
        '<path d="M85 124 L56 124 M64 117 L56 124 L64 131" stroke="#ef6c00" stroke-width="4" fill="none"/>' +
        '<path d="M175 124 L204 124 M196 117 L204 124 L196 131" stroke="#ef6c00" stroke-width="4" fill="none"/>' +
        '<line x1="125" y1="22" x2="125" y2="112" stroke="#c62828" stroke-width="4"/>' +
        '<rect x="100" y="6" width="50" height="20" rx="5" fill="#c62828"/><text x="125" y="20" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">센서 A</text>' +
        '<line x1="205" y1="22" x2="205" y2="112" stroke="#1565c0" stroke-width="4"/>' +
        '<rect x="180" y="6" width="50" height="20" rx="5" fill="#1565c0"/><text x="205" y="20" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">센서 B</text>' +
        '<text x="130" y="182" text-anchor="middle" font-size="13" fill="#455a64">큰 비커(T₂) 안의 작은 비커(T₁)</text></svg>';

    var SVG_CURVE = '<svg viewBox="0 0 260 180" role="img" aria-label="뜨거운 물 온도는 내려오고 찬물 온도는 올라가 한 온도에서 만나는 열평형 곡선">' +
        '<line x1="34" y1="150" x2="246" y2="150" stroke="#455a64" stroke-width="2.5"/>' +
        '<line x1="34" y1="20" x2="34" y2="150" stroke="#455a64" stroke-width="2.5"/>' +
        '<line x1="34" y1="86" x2="242" y2="86" stroke="#2e7d32" stroke-width="2" stroke-dasharray="6 4"/>' +
        '<path d="M36 32 Q95 78 240 85" fill="none" stroke="#c62828" stroke-width="4"/>' +
        '<path d="M36 138 Q95 94 240 87" fill="none" stroke="#1565c0" stroke-width="4"/>' +
        '<text x="58" y="34" font-size="12" font-weight="700" fill="#c62828">뜨거운 물 T₁</text>' +
        '<text x="58" y="142" font-size="12" font-weight="700" fill="#1565c0">찬물 T₂</text>' +
        '<text x="168" y="62" font-size="12" font-weight="700" fill="#2e7d32">열평형 온도</text>' +
        '<text x="234" y="168" text-anchor="end" font-size="12" fill="#455a64">시간 (s)</text></svg>';

    var lesson = {
        title: '열평형 실험 (큰 비커 · 작은 비커)',
        stages: {
            /* ---------- 1차시 · 1. 목적 ---------- */
            purpose: [
                { kind: 'ask', title: '👀 먼저 보기: 두 물이 만나면?', mode: 'phone', stay: true, min: 5,
                    body: '<p>찬물 든 <b>큰 비커</b> 안에 뜨거운 물 든 <b>작은 비커</b>를 넣기.</p>',
                    img: SVG_BEAKER,
                    ask: '두 물의 온도는 어떻게 변할까? 어디서 만날까?',
                    reveal: '<p>조 생각을 <b>우리 생각</b> 칸에 한 줄로 — 딱 중간? 한쪽에 치우칠까?</p>',
                    note: '정답을 먼저 말하지 말고 학생 노트북의 "우리 생각" 칸에 적게 한 뒤 두세 조 생각을 들어 보기. 오늘 순서: 개념·가설 → 센서 2대로 측정 → ①·② 비교 → 결론.' },
                { kind: 'ask', title: '🎯 오늘 알아낼 것', key: 'th-purpose', min: 3,
                    ask: '우리 생각을 확인하려면 무엇을 재고, 무엇과 견줘야 할까?',
                    reveal: '<p>두 물의 <b>온도</b>를 함께 재서 <b>열평형 온도</b>를 찾고, <b>이론값</b>과 견주기.</p>',
                    note: '풀이를 열면 학생 노트북 1. 목적의 "🎯 실험 목적 보기"가 열림. [중3] 열 이동 방향·열평형, 질량비·온도 차를 바꾸며 측정값과 이론(잃은 열량 = 얻은 열량) 비교, 열손실 설명. [고2] 비커 열용량 보정·열전달 속도·시상수 τ.' }
            ],

            /* ---------- 1차시 · 2. 이론: 한 장에 개념 하나 ---------- */
            theory: [
                { kind: 'ask', title: '🔥 열은 어느 쪽으로?', key: 'th-eq', min: 4,
                    body: '<p>뜨거울수록 입자 운동이 <b>활발</b>함.</p>',
                    img: SVG_BEAKER,
                    ask: '두 물이 만나면 에너지는 어느 쪽으로 가고, 언제 멈출까?',
                    reveal: '<p><b>높은 → 낮은</b> 온도로. 온도가 같아져 멈춘 상태가 <b>열평형</b>임.</p>',
                    note: '중3 핵심 개념. "차가운 기운이 뜨거운 쪽으로 간다"는 오개념을 짚기. 그때 온도 = 열평형 온도.' },
                { kind: 'concept', title: '📘 열량 Q = c m ΔT', min: 3,
                    body: '<p class="formula">Q = c · m · ΔT</p><p>💬 말로: 질량이 클수록, 온도가 많이 변할수록 오가는 열이 많음.</p>',
                    note: '물의 비열 약 4.2 J/(g·°C)(정확히 4.186), 식용유 약 2.0. c 는 물질마다 다른 수.' },
                { kind: 'ask', title: '⚖️ 이론 열평형 온도', key: 'th-q', min: 5,
                    body: '<p>뜨거운 물 50 g (60 °C) + 찬물 150 g (20 °C)</p>',
                    ask: '만나는 온도는 40 °C 보다 높을까, 낮을까?',
                    reveal: '<p class="formula">T = (m₁T₁ + m₂T₂) / (m₁ + m₂)</p><p>💬 말로: 30 °C — 많은 쪽에 가까움.</p>',
                    note: '손가락으로 "40 °C 보다 높다/같다/낮다"를 먼저 표시하게 한 뒤 풀이를 열기. 잃은 열량 = 얻은 열량(열손실 없을 때), 같은 물이면 c 가 약분됨. (50×60 + 150×20) ÷ 200 = 30.' },
                { kind: 'ask', title: '🌡️ 측정값이 이론보다 낮다면?', key: 'th-loss', min: 4,
                    body: '<p>잰 열평형 온도가 이론값보다 <b>낮게</b> 나옴.</p>',
                    ask: '잃은 열이 얻은 열보다 많다면, 남은 열은 어디로?',
                    reveal: '<ul><li><b>주변 공기</b>로 빠져나감</li><li><b>비커</b>를 데움</li><li>수면에서 <b>증발</b></li></ul>',
                    note: '결론 단계에서 "측정 실수"라고 쓰지 않고 열손실률(%) 숫자와 연결해 설명하도록 안내하기. 바깥쪽 큰 비커가 뜨거울 때 공기로 빠지는 열이 커짐.' },
                { kind: 'ask', title: '🔬 [고2] 처음은 빠르고 나중은 느린 까닭', key: 'th-adv', min: 4,
                    body: '<p>열이 옮겨 가는 빠르기는 <b>온도 차</b>에 비례함.</p>',
                    ask: '온도 차는 시간에 따라 어떻게 줄어들까?',
                    reveal: '<p class="formula">ΔT(t) ≈ ΔT₀ · e<sup>−t/τ</sup></p><p>💬 말로: 처음엔 빨리, 차가 줄수록 천천히 줄어듦.</p>',
                    note: '중3 반은 넘기거나 수업 자료 편집에서 숨김. 시상수 τ 가 작을수록 빨리 열평형(금속 비커·작은 열용량). 반감기 t½ = τ ln 2. 비커 열용량 보정: T<sub>보정</sub> = (C₁T₁ + C₂T₂ + C<sub>비커</sub>T<sub>실온</sub>) / (C₁ + C₂ + C<sub>비커</sub>).' }
            ],

            /* ---------- 2차시 · 3. 준비물 ---------- */
            materials: [
                { kind: 'safety', title: '⚠️ 안전 먼저', min: 2,
                    body: '<ul><li>뜨거운 물은 <b>60~75 °C</b> (끓는 물 금지)</li><li>뜨거운 비커는 <b>집게·장갑</b>으로</li><li>센서 <b>본체는 물에 넣지 않기</b></li></ul>',
                    note: '탐침(프로브) 끝만 담금. 심화 액체(식용유·에탄올)는 화기 엄금, 엎지르면 바로 닦기.' },
                { kind: 'how', title: '🧰 조마다 준비물', min: 2,
                    body: '<ul><li><b>큰 비커</b> 400~500 mL · <b>작은 비커</b> 100~200 mL</li><li>무선 온도 센서 <b>A</b>(작은 비커) · <b>B</b>(큰 비커)</li><li>저울 · 노트북</li></ul>',
                    note: '센서 이름을 미리 A·B 스티커로 붙여 두면 노트북에서 헷갈리지 않음. 센서 목록에는 해석 도구에서 등록한 무선 센서와 Pico 환경 센서가 보임. 눈금실린더, 크롬·엣지.' },
                { kind: 'ask', title: '📍 탐침이 바닥에 닿으면?', key: 'my-th-probe', mode: 'phone', min: 3,
                    body: '<p>센서 탐침이 비커 <b>바닥이나 벽</b>에 닿음.</p>',
                    ask: '센서는 무엇의 온도를 재게 될까?',
                    resp: { type: 'pick', choices: ['물의 온도', '유리(비커)의 온도', '공기의 온도'], answer: 1 },
                    reveal: '<p><b>유리 온도</b>가 섞임. 탐침은 물 <b>가운데</b>, 두 센서 모두 같은 깊이로.</p>' }
            ],

            /* ---------- 2차시 · 4. 과정: 변인 통제 → 하는 방법 ---------- */
            procedure: [
                { kind: 'ask', title: '⚠ 두 가지가 함께 바뀌면?', min: 3,
                    body: '<p>한 조가 ②에서 찬물 양을 늘리면서 <b>뜨거운 물 온도도</b> 올림.</p>',
                    ask: '열평형 온도가 바뀌었다면 무엇 때문일까?',
                    reveal: '<p><b>가릴 수 없음.</b> 바꿀 것은 <b>하나만</b>, 나머지는 같게 — 다음 장에서 정하기.</p>',
                    note: '화면이 ⚠ 두 조건 함께 바뀜으로 알려 줌(막지는 않음). 처음 온도는 ±3 °C 안이면 같은 조건으로 봄.' },
                { kind: 'vars', title: '⚖️ 우리 조 변인 통제 (① → ②)', mode: 'phone', key: 'vars-card', min: 4,
                    vars: {
                        change: '노트북 변인 카드에서 하나만',
                        keep: ['나머지 조건', '탐침 깊이'],
                        measure: 'T₁ · T₂ → 열평형 온도 · 도달 시간',
                        predict: '① → ② 로 바꾸면 열평형 온도·도달 시간은?'
                    },
                    note: '바꿀 것 후보: 물의 질량비 · 처음 온도 차 · 뜨거운 물 위치(안/밖) · [심화] 비커 재질·단열 · 액체 종류. 같게 둘 것: 고르지 않은 조건, 탐침 깊이(바닥·벽에 닿지 않게), 기록 간격. 노트북 4. 과정의 변인 카드에서 바꿀 것 하나와 ①→② 값, 예상을 고르게 함. 비워 두고 다음 단계로 가면 화면에 \'🔮 변인 카드 [지금 채우기]\' 알림이 뜸(막지는 않음).' }
            ],

            /* ---------- 5. 데이터 (앞의 두 장은 2차시 첫 측정: 5. 데이터 화면을 써야 하므로 이 단계에 둠, 3차시는 그다음 장부터) ---------- */
            data: [
                { kind: 'how', title: '🔌 조건 넣고 센서 연결', key: 'th-cond', mode: 'phone', min: 2,
                    body: '<ol><li><b>5-1</b> 액체·질량(g) 넣기</li><li><b>5-2</b> 🔴 A = 작은 비커 · 🔵 B = 큰 비커 연결</li></ol>',
                    note: '질량은 저울로 잰 값. 두 센서 처음 온도가 안정된 뒤 다음으로.' },
                { kind: 'how', title: '💾 재고 저장하기', key: 'th-live', mode: 'phone', min: 3,
                    body: '<ol><li>작은 비커를 넣고 탐침 담그기</li><li><b>▶ 측정 시작</b> → ⚖️ 열평형 도달</li><li><b>💾 저장</b></li><li>① · ② 조건 모두 <b>같은 조건으로 두 번씩</b></li></ol>',
                    note: '수업(?c=)이면 저장할 때 선생님께 저절로 보내짐(회차 목록 ✅ 선생님께 보냄). 같은 조건을 두 번씩(모두 네 번) 재야 6. 결과에서 오차가 나오고 ①·② 차이를 판정할 수 있음.' },
                { kind: 'ask', title: '📈 언제 가장 빨리 변할까?', key: 'my-th-fast', mode: 'phone', min: 3,
                    body: '<p>빨강 T₁ 은 내려오고 파랑 T₂ 는 올라감.</p>',
                    img: SVG_CURVE,
                    ask: '온도가 가장 빨리 변하는 때는 언제일까?',
                    resp: { type: 'pick', choices: ['처음', '중간', '끝 무렵', '늘 같다'], answer: 0 },
                    reveal: '<p><b>처음.</b> 온도 차가 클 때 열이 빨리 옮겨 가고, 차가 줄면 느려짐.</p>',
                    note: '초록 점선은 이론 열평형 온도. 센서 두 대의 처음 온도가 안정된 직후 ▶ 측정 시작.' },
                { kind: 'ask', title: '⏱ "열평형 도달"은 언제?', min: 3,
                    body: '<p>두 곡선이 거의 만나도 <b>0.1 °C</b> 쯤은 계속 오르내림.</p>',
                    ask: '언제를 열평형에 도달한 때로 볼까?',
                    reveal: '<p>두 온도 차가 <b>정한 기준 안</b>에 머물 때 — 조끼리 <b>같은 기준</b>으로.</p>',
                    note: '화면의 ⚖️ 열평형 도달 표시 기준을 함께 보여 주고, 기준을 바꾸면 도달 시간이 달라진다는 점을 짚음.' },
                { kind: 'how', title: '✅ 재는 동안 점검', key: 'th-check', mode: 'phone', min: 2,
                    body: '<ul><li>탐침이 바닥·벽에 닿지 않았나?</li><li>A·B 가 바뀌지 않았나?</li><li>저장 → ✅ 보냄 확인</li></ul>',
                    note: '센서 연결이 끊기면 🔄 다시 연결. 끊긴 동안 값은 비어 있음.' }
            ],

            /* ---------- 3차시 · 6. 결과 ---------- */
            result: [
                { kind: 'ask', title: '📊 측정 vs 이론', key: 'th-table', mode: 'phone', stay: true, min: 3,
                    body: '<p>6-1 표: ①·② 의 <b>측정값</b> 열평형 온도와 <b>이론값</b></p>',
                    ask: '두 값의 차이와 열손실률(%)은 얼마인가?',
                    reveal: '<p>차이를 <b>열손실률(%)</b> 숫자로 읽기. 6-2 그래프에서 두 회차 모양도 견주기.</p>' },
                { kind: 'ask', title: '↕ 차이가 오차보다 큰가?', key: 'th-spread', min: 4,
                    body: '<p>같은 조건으로 두 번 재도 값이 조금씩 다름.</p>',
                    ask: '①·② 차이가 오차보다 작으면, 조건 때문이라 할 수 있을까?',
                    reveal: '<p><b>아직 말할 수 없음.</b> 차이가 오차 범위보다 커야 함. 한 번만 잰 조건은 다시 측정.</p>',
                    note: '조마다 "차이"와 "오차" 두 숫자를 먼저 말하게 한 뒤 풀이를 열기. 특히 뚜껑·재질처럼 차이가 작은 조건을 고른 조.' },
                { kind: 'ask', title: '🔬 [고2] 시상수 τ 견주기', key: 'th-tau', mode: 'phone', min: 3,
                    body: '<p>6-3 심화: τ · 반감기 · R² 가 저절로 나옴.</p>',
                    ask: '유리 비커와 금속 컵, 어느 쪽 τ 가 더 작을까?',
                    reveal: '<p><b>금속 컵</b> — 열이 잘 통해 더 빨리 열평형에 감. 숫자로 확인!</p>',
                    note: '중3 반은 넘김. 열림 vs 뚜껑 조건도 같은 방법으로 견줌. τ 차이도 ↕ 오차와 견줌.' }
            ],

            /* ---------- 4차시 · 7. 결론 ---------- */
            conclusion: [
                { kind: 'how', title: '✍️ 주장 · 증거 · 추론', key: 'th-report', mode: 'phone', min: 3,
                    body: '<ul><li><b>주장</b> — 가설 지지? 기각? 판단 보류?</li><li><b>증거</b> — 열평형 온도·열손실률 <b>숫자</b></li><li><b>추론</b> — 열 이동·열손실로 설명</li></ul>',
                    note: '고2 심화는 τ·dT/dt 도 증거로.' },
                { kind: 'ask', title: '🔄 ①·② 차이가 거의 없다면?', min: 3,
                    body: '<p>"많은 쪽에 가깝다"고 했는데 ①·② 차이가 <b>0.2 °C</b></p>',
                    ask: '주장을 어떻게 써야 할까?',
                    reveal: '<p>오차보다 작으면 <b>"달라졌다고 말할 수 없다"</b>. 주장은 <b>증거</b>에 맞추기.</p>',
                    note: '숫자는 예시. 학생 조의 실제 값으로 다시 말하게 하고, 보기 숫자를 보고서에 베끼지 않게 함. 예상과 다른 것은 좋은 단서.' },
                { kind: 'ask', title: '🛠 열손실을 줄이려면?', key: 'my-th-fix', mode: 'phone', min: 3,
                    ask: '우리 조 실험에서 열손실을 줄일 방법 하나를 쓰기.',
                    resp: { type: 'text' },
                    reveal: '<p>뚜껑 · 단열 컵 · 빨리 넣기 … <b>무엇이 줄어들지</b>까지 함께 쓰기.</p>',
                    note: '전자칠판에 모인 답을 보며 "그 방법이 공기·비커·증발 중 무엇을 줄이나?"를 물음.' },
                { kind: 'how', title: '📝 낼 것 두 가지', key: 'th-submit', mode: 'phone', min: 2,
                    body: '<ul><li>측정값 — 저장하면 저절로 ✅</li><li>글 — 노트북 📝 <b>보고서</b> → <b>📤 최종 제출</b></li></ul>',
                    note: '조에 노트북 1대면 한 명은 쓰고 나머지는 표·그래프에서 근거 숫자를 찾아 불러 줌. AI 피드백은 내가 먼저 쓰고 묻고 싶은 것을 적어야 켜짐.' }
            ]
        }
    };

    /* 화면 채움(docs/ui-rules.md): 글 · 그림을 넘치지 않는 데까지 이 배수 안에서 키움(js/lesson-slides.js fit). 선생님이 더한 새 장도 같은 값(lesson.grow) */
    var GROW = 1.8;
    lesson.grow = GROW;
    Object.keys(lesson.stages).forEach(function (k) { lesson.stages[k].forEach(function (s) { s.grow = GROW; }); });
    return { key: 'thermal', lesson: lesson };
});
