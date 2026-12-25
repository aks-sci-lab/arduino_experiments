/* 🎬 발표 보기 설명 화면 — 스마트폰 진자로 중력가속도 g 구하기 (고등학교, 7단계 · 가설연역)
   형식은 js/lesson-slides.js 맨 위. 개념 문장은 projects/pendulum-report.html 2. 이론과 같은 말.
   분량 기준(2026-11-27): 한 장에 일 하나 · 프로젝터 글 80자 안('🔧 선생님용' 빼고) · 차시마다 8장 안팎 · 같은 것을 두 번 묻지 않기.
   교실(2026-12-09): 설명은 4K 전자칠판(손가락으로 밀어 넘김), 분석·응답·보고서는 조 노트북·태블릿, 폰은 진자 추(측정 화면).

   차시 시간표 (1차시 ≈ 45분, 실험 3차시 + 보고서 1차시)
     1차시 — 1 목적 · 2 이론            (설명 8장 ≈ 29분 + '우리 생각' 쓰기)
     2차시 — 3 준비물 · 4 과정 · 5 데이터 첫 장(이제 재요 — 5 데이터 탭이 열려야 잴 수 있음) (설명 8장 ≈ 21분 + 매달기·첫 길이 측정 20분)
     3차시 — 5 데이터 나머지 · 6 결과           (설명 6장 ≈ 18분 + 나머지 길이 측정 25분)
     4차시 — 7 결론 · 보고서 쓰기        (설명 4장 ≈ 14분 + 보고서 30분)

   key 가 'my-pd-…' 인 장 = 📱 학생이 답하는 물음(resp). 띄우면 학생 노트북·태블릿(폰도 됨)에 답 칸, 전자칠판에 수·막대(정답 ✅ 는 풀이 뒤).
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

    // 같은 길이 진자 두 개: 가벼운 추 · 무거운 추 (먼저 보기)
    var SVG_TWO = '<svg viewBox="0 0 300 170" role="img" aria-label="줄 길이가 같은 진자 두 개, 왼쪽은 작은 추, 오른쪽은 큰 추">' +
        '<path d="M20 14 H280" stroke="#37474f" stroke-width="6" stroke-linecap="round"/>' +
        '<g stroke="#607d8b" stroke-width="2.5"><line x1="90" y1="14" x2="70" y2="120"/><line x1="210" y1="14" x2="190" y2="120"/></g>' +
        '<g stroke="#90a4ae" stroke-width="1.5" stroke-dasharray="5 5"><line x1="90" y1="14" x2="90" y2="128"/><line x1="210" y1="14" x2="210" y2="128"/></g>' +
        '<circle cx="70" cy="126" r="10" fill="#4fc3f7" stroke="#37474f" stroke-width="2"/>' +
        '<circle cx="190" cy="130" r="20" fill="#5c6bc0" stroke="#37474f" stroke-width="2"/>' +
        '<g font-size="14" font-weight="700" fill="#37474f" text-anchor="middle"><text x="80" y="162">가벼운 추</text><text x="200" y="166">무거운 추</text></g></svg>';
    // 폰을 줄 두 개로 V자 매달기 + L 재는 곳
    var SVG_HANG = '<svg viewBox="0 0 260 190" role="img" aria-label="스탠드 막대에 줄 두 개를 V자로 묶어 폰을 매단 그림, 매단 곳부터 폰 윗끝까지가 L">' +
        '<path d="M20 16 H240" stroke="#37474f" stroke-width="7" stroke-linecap="round"/>' +
        '<g stroke="#607d8b" stroke-width="2.5"><line x1="80" y1="16" x2="122" y2="128"/><line x1="180" y1="16" x2="138" y2="128"/></g>' +
        '<rect x="112" y="126" width="36" height="56" rx="6" fill="#263238" stroke="#37474f" stroke-width="2"/><rect x="116" y="131" width="28" height="44" rx="2" fill="#4fc3f7"/>' +
        '<g stroke="#c62828" stroke-width="2.5"><line x1="40" y1="16" x2="40" y2="126"/><line x1="32" y1="16" x2="48" y2="16"/><line x1="32" y1="126" x2="112" y2="126" stroke-dasharray="4 4"/></g>' +
        '<text x="22" y="76" font-size="17" font-weight="700" fill="#c62828">L</text></svg>';
    // T²–L 그래프: 점들이 직선, 절편은 0 위 (d 때문에)
    var SVG_T2L = '<svg viewBox="0 0 320 190" role="img" aria-label="가로축 L, 세로축 T 제곱. 점 네 개가 오른쪽 위로 올라가는 직선 위에 있고 직선은 세로축의 0 보다 위에서 만난다">' +
        '<g stroke="#37474f" stroke-width="2" fill="none"><path d="M40 160 H300 M40 160 V12"/></g>' +
        '<path d="M40 136 L 290 30" stroke="#00897b" stroke-width="3"/>' +
        '<g fill="#1565c0"><circle cx="110" cy="107" r="6"/><circle cx="160" cy="85" r="6"/><circle cx="210" cy="64" r="6"/><circle cx="260" cy="43" r="6"/></g>' +
        '<g font-size="15" font-family="sans-serif" fill="#37474f"><text x="288" y="182">L</text><text x="10" y="22">T²</text>' +
        '<text x="232" y="98" fill="#00897b" font-weight="700">기울기 ?</text><text x="46" y="154" fill="#00897b">절편</text></g></svg>';

    var lesson = {
        title: '스마트폰 진자로 g 구하기',
        stages: {
            /* ===== 1차시: 1 목적 · 2 이론 ===== */
            purpose: [
                { kind: 'ask', min: 4, title: '👀 먼저 보기: 어느 쪽이 빨리 왕복할까?', key: 'my-pd-look', mode: 'phone',
                    body: '<p>줄 길이는 같고, <b>추 질량만</b> 다름. 같은 각도에서 놓기.</p>',
                    img: SVG_TWO,
                    ask: '한 번 왕복하는 시간(주기)이 더 짧은 쪽은?',
                    resp: { type: 'pick', choices: ['무거운 추', '가벼운 추', '거의 같다'], answer: 2 },
                    reveal: '<p><b>거의 같음.</b> 그럼 주기는 무엇이 정할까? 오늘 숫자로 재 보기.</p>',
                    note: '답을 모은 뒤 길이가 같은 진자 두 개(추 질량만 다름)를 나란히 놓아 보여 주기. 이어서 줄 길이만 다른 두 진자도 보여 주면 "길이가 주기를 정한다" 가 눈에 보임. 학생 노트북 1. 목적 \'우리 생각\'에 까닭을 적게 함.' },
                { kind: 'ask', min: 3, title: '🎯 오늘 알아낼 것', key: 'pd-purpose',
                    ask: '줄 길이와 주기만 재서, 지구의 무엇을 구할 수 있을까?',
                    reveal: '<p><b>중력가속도 g</b> — 길이를 바꿔 가며 <b>T²–L 그래프</b>의 기울기로 구하기.</p>',
                    note: '풀이를 열면 학생 노트북 1. 목적 글이 열림. 기준값 9.80 m/s² 는 아직 말하지 않아도 됨(3차시 결과에서).' },
                { kind: 'how', min: 2, title: '🗺 네 차시 순서',
                    body: '<ol><li>개념 — 주기 · T² 그래프 · 기울기</li><li>폰 매달기 · 측정 시작</li><li>여러 길이 측정 · 그래프</li><li>결론 · 보고서</li></ol>',
                    note: '3~4인 1조: 폰 1대(케이스 낀 것, 진자 추이자 측정기) + 노트북 또는 태블릿 1대(분석). 설명은 이 전자칠판, 응답·분석·보고서는 조 노트북·태블릿.' }
            ],
            theory: [
                { kind: 'concept', min: 4, title: '🕰 진자의 주기',
                    body: '<p class="formula">T = 2π√(ℓ / g)</p><p>💬 말로: 길이 ℓ 이 길수록 천천히, 질량과는 상관없음.</p>',
                    note: 'ℓ 은 매단 곳부터 무게중심까지. 진폭이 작을 때(10° 아래)만 맞는 근사식임. 유도는 교과서 단진동(복원력 −mg sinθ ≈ −mgθ) 범위.' },
                { kind: 'ask', min: 4, title: '📱 폰의 무게중심은 어디?', key: 'pd-d',
                    img: SVG_HANG,
                    ask: '우리가 잰 줄 길이 L 은 ℓ 과 같을까?',
                    reveal: '<p>아님. 모르는 길이 <b>d</b> 가 더 있음.</p><p class="formula">ℓ = L + d</p>',
                    note: 'L 은 매단 곳부터 폰 윗끝까지. 폰 무게중심(대개 가운데쯤)까지의 나머지가 d. "d 를 재지 않고도 g 를 구하는 방법"이 다음 두 장임.' },
                { kind: 'ask', min: 5, title: '📈 직선 그래프로 만들려면?', key: 'pd-sq',
                    body: '<p>T 와 L 을 그대로 그리면 <b>곡선</b>임.</p>',
                    ask: '식을 어떻게 바꾸면 L 에 대한 직선이 될까?',
                    reveal: '<p>양변을 <b>제곱</b>함.</p><p class="formula">T² = (4π²/g) · (L + d)</p><p>💬 말로: T² 와 L 은 직선!</p>',
                    note: '막히면 "√ 를 없애려면?" 하고 묻기. 직선이면 최소제곱으로 기울기를 믿고 구할 수 있다는 점까지 이음.' },
                { kind: 'ask', min: 5, title: '📐 기울기로 g 구하기', key: 'pd-slope',
                    img: SVG_T2L,
                    ask: '기울기 = 4π²/g 라면, g 는 어떻게 구할까?',
                    reveal: '<p class="formula">g = 4π² ÷ 기울기</p><p>💬 말로: d 는 몰라도 됨. d 는 <b>절편</b>에 숨기.</p>',
                    note: '절편 = (4π²/g)·d 이므로 d = 절편 ÷ 기울기. 4차시 결론에서 d 가 그럴듯한지 다시 물음(지금 계산하지 않음). 길이를 여러 번 바꿔 재야 하는 까닭이 여기서 나옴.' },
                { kind: 'ask', min: 3, title: '🤏 왜 작게 흔들까?', key: 'pd-amp',
                    ask: '진폭(처음 당기는 각도)을 10° 아래로 작게 하는 까닭은?',
                    reveal: '<p>T = 2π√(ℓ/g) 는 <b>진폭이 작을 때만</b> 맞는 식임. 안전에도 좋음.</p>',
                    note: '진폭 30° 이면 주기가 약 1.7 % 길어짐(g 로는 약 3 % 차이). 진폭을 바꿀 것으로 고른 조가 있으면 이 차이를 직접 재 볼 수 있음.' }
            ],

            /* ===== 2차시: 3 준비물 · 4 과정 · 측정 시작 ===== */
            materials: [
                { kind: 'safety', min: 3, title: '🦺 안전 약속',
                    body: '<ul><li>폰에 <b>케이스</b>를 씌우기</li><li>줄 <b>두 개를 V자</b>로 단단히</li><li><b>바닥 가까이</b> · 아래에 매트</li><li>흔드는 쪽에 사람 없이</li></ul>',
                    note: '매듭이 풀리면 폰이 떨어짐. 매달고 나서 아래로 살짝 당겨 매듭을 확인하게 하기. 폰은 조에서 한 대만(보통 측정 맡은 학생 것).' },
                { kind: 'ask', min: 3, title: '🔗 줄은 왜 두 개, V자로?', key: 'pd-vhang',
                    img: SVG_HANG,
                    ask: '줄 하나로 매달면 흔들 때 폰은 어떻게 될까?',
                    reveal: '<p>빙글빙글 <b>돎</b>. V자로 매달면 한 평면에서만 흔들려 센서가 주기를 바르게 셈.</p>',
                    note: '폰이 돌면 회전 속도 그래프가 섞여 0 통과가 흐트러짐. 두 줄 길이를 같게 맞추고, L 은 두 줄이 만나는 막대(매단 곳)부터 잼.' },
                { kind: 'how', min: 2, title: '🧰 조마다 준비물',
                    body: '<p>폰 1대(케이스) · 노트북 또는 태블릿 · 튼튼한 줄 2개 · 스탠드 · 줄자 · 매트</p>',
                    note: '스탠드가 낮으면 L 1.1 m 가 안 나옴. 책상 모서리·문틀에 막대를 걸쳐도 됨(L 0.5~1.1 m 를 쓸 수 있게).' }
            ],
            procedure: [
                { kind: 'vars', min: 4, title: '⚖️ 한 가지만 바꾸기', mode: 'phone', key: 'vars-card',
                    vars: {
                        change: '줄 길이 L',
                        keep: ['진폭 (10° 아래로 늘 비슷하게)', '같은 폰 · 같은 케이스', '매다는 법 · L 재는 곳'],
                        measure: '주기 T',
                        predict: 'L 을 늘리면 주기 T 는?'
                    },
                    note: '학생 노트북 4. 과정 맨 위 변인 카드에서 바꿀 것과 예상 방향을 고르게 함. 비워 두고 다음 단계로 가면 화면에 \'🔮 변인 카드 [지금 채우기]\' 알림이 뜸(막지는 않음). 진폭·질량을 바꿀 것으로 고른 조는 그 값만 바꾸고 L 은 고정 — 그 조는 g 대신 "주기가 바뀌는가"를 결론으로 씀.' },
                { kind: 'ask', min: 3, title: '📏 길이는 몇 가지로?', key: 'my-pd-lens', mode: 'phone',
                    ask: 'T²–L 직선을 믿고 g 를 구하려면, 서로 다른 길이를 몇 가지 재야 할까?',
                    resp: { type: 'pick', choices: ['1가지', '2가지', '4가지 이상 고르게'], answer: 2 },
                    reveal: '<p><b>4가지 이상</b> — 예 0.5 · 0.7 · 0.9 · 1.1 m. 점 두 개는 늘 직선이라 확인이 안 됨.</p>',
                    note: '길이 간격이 고르면 기울기의 오차가 줄어듦. 시간이 남으면 같은 길이를 한 번 더 재서 오차(표준편차)를 봄.' },
                { kind: 'how', min: 3, title: '📱 폰으로 재는 순서',
                    body: '<ol><li>노트북 QR → 폰 측정 화면</li><li>폰에 L 적기 → ▶ 시작</li><li>3초 가만히 → 살짝 놓기</li><li>■ 중지 → 💻 노트북으로 보내기</li></ol>',
                    note: 'QR 은 학생 노트북 5. 데이터의 \'📱 측정할 폰으로 QR 찍기\'(수업으로 들어오면 조 코드가 저절로). 폰 화면이 꺼지지 않게 측정 화면이 깨워 둠. 아이폰은 처음에 센서 허용을 눌러야 함.' },
                { kind: 'how', min: 2, title: '👥 역할 나누기',
                    body: '<ul><li><b>A</b> — 폰 누르기 · 놓기</li><li><b>B</b> — 줄자로 L 재기</li><li><b>C</b> — 노트북 표 · 안전 보기</li></ul><p>길이를 바꿀 때 역할도 바꾸기.</p>' }
            ],

            /* ===== 2차시 끝 → 3차시: 5 데이터 (첫 장 = 이제 재요, 다음 장부터 3차시) · 6 결과 ===== */
            data: [
                { kind: 'how', min: 2, title: '💻 이제 첫 길이를 재기', key: 'pd-first', mode: 'phone',
                    body: '<p>측정을 보내면 노트북 5. 데이터 표에 <b>저절로</b> 들어옴. 첫 길이부터!</p>',
                    note: '2차시 끝: 이 장에서 5. 데이터를 열고 측정 시간(약 20분) — 3차시는 다음 장부터. 3차시로 넘어가기 전에 진행 상황(📋)에서 조별 점 수를 확인하기. 인터넷이 안 되는 조는 폰 CSV 저장 → 노트북 CSV 불러오기.' },
                { kind: 'concept', min: 3, title: '🔁 폰이 주기를 세는 법',
                    body: '<p>진동 그래프가 <b>0 을 같은 방향으로 지나는</b> 사이 = 한 주기. 여러 주기를 <b>평균</b>내기.</p>',
                    note: '회전 속도는 한 주기에 한 번 같은 방향으로 0 을 지나고, 가속도는 두 번 지나서(통과 두 번 = 한 주기) 계산함. 폰 측정 화면 ③ 주기 탭의 주황 점이 0 통과 시점.' },
                { kind: 'ask', min: 4, title: '🤔 표준편차가 큰 줄은?', key: 'pd-std',
                    body: '<p>표에서 T 표준편차가 유난히 큰 줄이 있음 (예: 0.08 s).</p>',
                    ask: '그 줄을 그대로 쓸까?',
                    reveal: '<p><b>\'쓰기\' 체크를 끄고</b> 같은 길이로 다시 재기. 폰이 돌았거나 손이 닿았을 수 있음.</p>',
                    note: '보통 표준편차는 0.01 s 안팎. 뺀 줄도 지우지 말고 남겨 두면 보고서의 오차 근거가 됨.' },
                { kind: 'how', min: 2, title: '👥 같은 조끼리 모으기', key: 'pd-table', mode: 'phone',
                    body: '<p>측정은 같은 조 노트북·태블릿에 <b>저절로</b> 모임. 길이 4가지가 다 찼는지 보기.</p>',
                    note: '조별 결과는 진행 상황(📋)·🧩 모아 보기에서. 한 길이만 잰 조가 있으면 먼저 챙기기.' }
            ],
            result: [
                { kind: 'ask', min: 3, title: '📈 T²–L 그래프의 모양', key: 'my-pd-graph', mode: 'phone',
                    body: '<p>6. 결과의 그래프를 보기.</p>',
                    ask: '우리 조의 점들은 어떻게 놓였나?',
                    resp: { type: 'pick', choices: ['오른쪽 위로 올라가는 직선', '휘어진 곡선', '흩어져 모양이 없음'], answer: 0 },
                    reveal: '<p><b>오른쪽 위로 직선</b> — 길이가 길수록 T² 가 큼. 예상(변인 카드)과 같았나?</p>',
                    note: '"흩어짐" 조가 있으면 그 조 표에서 표준편차가 큰 줄이나 L 을 잘못 적은 줄을 함께 찾음. "곡선" 조는 T 를 그렸는지 T² 를 그렸는지 확인.' },
                { kind: 'concept', min: 3, title: '📐 최소제곱 직선',
                    body: '<p>모든 점에서 <b>세로 거리 제곱의 합이 가장 작은</b> 직선. g = 4π² ÷ <b>기울기</b>.</p>',
                    note: '계산 과정은 학생 화면 6. 결과 \'계산 과정 보기\'. 직선에서 가장 먼 점은 4차시 오차 원인의 실마리임.' },
                { kind: 'ask', min: 4, title: '🔢 조별 g 모으기', key: 'my-pd-g', mode: 'phone',
                    ask: '우리 조가 구한 g 는? (m/s², 예: 9.7)',
                    resp: { type: 'text' },
                    reveal: '<p>기준값 약 <b>9.80 m/s²</b>. 조마다 왜 다를까? 4차시에 까닭을 찾기.</p>',
                    note: '숫자가 모이면 가장 큰 값·작은 값 조에 "직선에서 벗어난 점이 있나?" 를 물어 보기. 답은 4차시 오차 원인으로 이어짐.' }
            ],

            /* ===== 4차시: 7 결론 · 보고서 ===== */
            conclusion: [
                { kind: 'ask', min: 4, title: '📱 d 는 그럴듯할까?', key: 'pd-dcheck',
                    ask: '절편 ÷ 기울기 = d. 우리 d 는 폰 크기와 견주면 그럴듯한가?',
                    reveal: '<p>폰 길이의 <b>절반쯤</b>(몇 cm)이면 그럴듯함. 크게 다르면 L 재는 곳이 매번 같았나?</p>',
                    note: 'd 가 음수이거나 수십 cm 면 L 을 잰 곳이 길이마다 달랐거나(매듭 위·아래), 한 점이 직선에서 크게 벗어난 경우가 많음. d 는 절편으로 구하므로 g 보다 오차가 훨씬 큼.' },
                { kind: 'ask', min: 4, title: '🔍 가장 큰 오차 원인은?', key: 'my-pd-cause', mode: 'phone',
                    ask: '우리 조 결과에 가장 크게 영향을 준 것은?',
                    resp: { type: 'pick', choices: ['L 재는 곳이 매번 달랐음', '진폭이 커졌음', '폰이 돌거나 비틀림', '공기 저항으로 점점 작아짐'], answer: -1 },
                    reveal: '<p>정답은 하나가 아님. <b>표와 그래프의 어느 값</b>이 그 까닭을 보여 주나?</p>',
                    note: '고른 까닭을 데이터로 뒷받침하게 하기: 예) 1.1 m 점만 직선 위로 벗어남 → 그 길이에서 L 을 다르게 잼. "공기 저항"은 진폭을 줄이지만 주기는 거의 바꾸지 않는다는 점도 짚어 줌.' },
                { kind: 'ask', min: 3, title: '⚖️ g 차이, 오차보다 클까?', key: 'pd-spread',
                    ask: '우리 g 와 9.80 의 차이는 T 표준편차로 설명되는 크기일까?',
                    reveal: '<p>T 의 오차가 1 % 면 g 의 오차는 약 <b>2 %</b>임(T² 이라서). 그보다 크면 다른 까닭이 있음.</p>',
                    note: 'g ∝ L/T² 이므로 T 의 오차율은 g 에 두 배로 들어감. 예) T 2.00 ± 0.01 s(0.5 %) → g ± 약 1 %.' },
                { kind: 'how', min: 3, title: '✍️ 보고서 쓰기', key: 'pd-report', mode: 'phone',
                    body: '<ul><li><b>주장</b> — g 값 · 단위 · 오차율</li><li><b>증거</b> — 측정값 표 · T²–L 그래프</li><li><b>추론</b> — 주기 식 · 기울기 · d</li></ul>',
                    note: '학생 노트북 7. 결론의 보고서 쓰기(🤖 AI 피드백은 교사 화면 ⚙ 설정 → 보고서 AI 를 켜 둔 동안). 남은 시간 약 30분.' }
            ]
        }
    };
    /* 화면 채움(docs/ui-rules.md): 글 · 그림을 넘치지 않는 데까지 이 배수 안에서 키움(js/lesson-slides.js fit). 선생님이 더한 새 장도 같은 값(lesson.grow) */
    var GROW = 1.8;
    lesson.grow = GROW;
    Object.keys(lesson.stages).forEach(function (k) { lesson.stages[k].forEach(function (s) { s.grow = GROW; }); });
    return { key: 'pendulum', lesson: lesson };
});
