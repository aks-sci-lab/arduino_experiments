/* 🎬 발표 보기 설명 화면 — 이상기체 상태 방정식 검증 (감압 용기, 고등학교, 7단계 · 가설연역)
   형식은 js/lesson-slides.js 맨 위. 개념 문장은 projects/ideal-gas.html 2. 이론과 같은 말.
   분량 기준(2026-11-27): 한 장에 일 하나 · 프로젝터 글 80자 안('🔧 선생님용' 빼고) · 차시마다 8장 안팎 · 같은 것을 두 번 묻지 않기.

   차시 시간표 (1차시 ≈ 45분, 실험 3차시 + 보고서 1차시)
     1차시 — 1 목표 · 2 이론                (설명 8장 ≈ 28분 + 가설 쓰기)
     2차시 — 3 준비물 · 4 과정 · 5 데이터 첫 장 (설명 8장 ≈ 22분 + 장치 꾸미기·실험 1 측정 20분)
             └ 실험 1 을 재려면 5. 데이터 탭이 열려야 하므로, 5 데이터 첫 장이 '이제 재요'(그 장을 띄운 채 측정)
     3차시 — 5 데이터 나머지(실험 2) · 6 결과 (설명 6장 ≈ 19분 + 실험 2 데우고 식히기 25분)
     4차시 — 7 결론 · 보고서 쓰기            (설명 4장 ≈ 15분 + 보고서 30분)

   key 가 'my-ig-…' 인 장 = 📱 학생이 답하는 물음(resp). 띄우면 학생 노트북·태블릿에 답 칸, 전자칠판에 수·막대(정답 ✅ 는 풀이 뒤).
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

    // 감압 용기 속 끝을 막은 주사기 (공기를 빼기 전 — 피스톤이 어떻게 될지는 그리지 않음)
    var SVG_JAR = '<svg viewBox="0 0 320 210" role="img" aria-label="뚜껑에 손 펌프가 달린 감압 용기 안에 끝을 마개로 막은 주사기가 누워 있다">' +
        '<rect x="146" y="10" width="28" height="34" rx="3" fill="#dee2e6" stroke="#455a64" stroke-width="2"/><path d="M160 10 V2 M146 2 H174" stroke="#455a64" stroke-width="3"/>' +
        '<text x="182" y="30" font-size="14" fill="#37474f">손 펌프</text>' +
        '<rect x="40" y="44" width="240" height="14" rx="4" fill="#b0bec5" stroke="#455a64" stroke-width="2"/>' +
        '<path d="M46 58 V188 Q46 200 58 200 H262 Q274 200 274 188 V58" fill="#e7f5ff" stroke="#5c8ebf" stroke-width="3"/>' +
        '<rect x="96" y="112" width="70" height="26" fill="#cfe8ff"/><rect x="95" y="110" width="120" height="30" fill="none" stroke="#37474f" stroke-width="2.5"/>' +
        '<rect x="166" y="111" width="6" height="28" fill="#455a64"/><rect x="172" y="120" width="60" height="10" fill="#90a4ae"/><rect x="232" y="108" width="6" height="34" fill="#455a64"/>' +
        '<rect x="80" y="116" width="15" height="18" rx="3" fill="#e53935"/>' +
        '<g font-size="14" fill="#37474f"><text x="100" y="102">주사기 (끝을 막음)</text><text x="112" y="130" fill="#1e3a5f">공기</text><text x="60" y="80" fill="#1e3a5f">감압 용기</text>' +
        '<text x="64" y="176">센서</text></g><rect x="56" y="180" width="50" height="14" rx="3" fill="#2e7d32"/></svg>';
    // 압력–섭씨온도 직선을 압력 0 까지 연장 (값은 그리지 않음 — 학생이 추정)
    var SVG_PT = '<svg viewBox="0 0 330 180" role="img" aria-label="압력-섭씨온도 그래프: 측정한 점들의 직선을 압력 0 까지 왼쪽으로 연장하면 어느 온도에서 만난다">' +
        '<g stroke="#37474f" stroke-width="2" fill="none"><path d="M20 150 H320 M250 150 V12"/>' +
        '<path d="M58 150 L 250 62" stroke="#c62828" stroke-width="2.5" stroke-dasharray="7 5"/><path d="M250 62 L 310 34" stroke="#1565c0" stroke-width="4"/></g>' +
        '<g fill="#1565c0"><circle cx="258" cy="58" r="5"/><circle cx="276" cy="50" r="5"/><circle cx="292" cy="43" r="5"/><circle cx="306" cy="36" r="5"/></g>' +
        '<circle cx="58" cy="150" r="7" fill="#c62828"/>' +
        '<g font-size="15" fill="#37474f"><text x="312" y="170">t</text><text x="256" y="22">P</text><text x="238" y="170">0 °C</text>' +
        '<text x="46" y="174" fill="#c62828" font-weight="700">? °C</text><text x="110" y="100" fill="#c62828">연장</text></g></svg>';
    // V–P 곡선 → 가로축을 바꾼 직선 (세로축은 둘 다 V, 가로축 이름은 물음이라 '?')
    var SVG_VINV = '<svg viewBox="0 0 330 160" role="img" aria-label="왼쪽은 가로축 P 세로축 V 의 곡선, 오른쪽은 세로축 V 는 그대로 두고 가로축을 바꿔 원점을 지나는 직선이 된 그래프. 바꾼 가로축은 물음표">' +
        '<g stroke="#37474f" stroke-width="2" fill="none"><path d="M20 140 H150 M20 140 V12"/><path d="M30 18 Q 42 110 145 124" stroke="#1565c0" stroke-width="3.5"/>' +
        '<path d="M180 140 H320 M180 140 V12"/><path d="M180 140 L 310 30" stroke="#1565c0" stroke-width="3.5"/></g>' +
        '<g font-size="15" fill="#37474f"><text x="140" y="158">P</text><text x="4" y="20">V</text><text x="306" y="158" fill="#c62828" font-weight="700">?</text><text x="164" y="20">V</text>' +
        '<text x="154" y="80" font-size="22">➜</text></g></svg>';

    var lesson = {
        title: '이상기체 상태 방정식 검증',
        stages: {
            /* ===== 1차시: 1 목표 · 2 이론 ===== */
            purpose: [
                { kind: 'ask', min: 4, title: '👀 먼저 보기: 주사기 피스톤은?', key: 'my-ig-look', mode: 'phone',
                    body: '<p>끝을 막은 주사기를 감압 용기에 넣고 <b>공기를 빼기</b>.</p>',
                    img: SVG_JAR,
                    ask: '주사기 피스톤은 어떻게 될까?',
                    resp: { type: 'pick', choices: ['밀려 나온다 (부피 커짐)', '안으로 들어간다 (부피 작아짐)', '그대로 있다'], answer: 0 },
                    reveal: '<p>피스톤이 <b>밀려 나옴</b>. 바깥 압력이 줄면 안쪽 공기의 <b>부피</b>가 커짐. 얼마나 커질까?</p>',
                    note: '답을 모은 뒤 선생님 용기로 직접 펌프질해 보여 주기(마시멜로를 함께 넣으면 더 잘 보임). 풀이 전에 "왜?" 두세 조 생각을 듣고 1. 목표 \'가설\' 칸에 쓰게 함.' },
                { kind: 'ask', min: 3, title: '🎯 오늘 알아낼 것', key: 'ig-goal',
                    ask: '압력 P · 부피 V · 온도 T — 셋의 관계를 알려면 어떻게 재야 할까?',
                    reveal: '<p><b>하나는 바꾸고, 하나는 재고, 나머지 하나는 같게</b> 두기</p><ul><li>실험 1: P 바꿈 → V 측정 (T 같게)</li><li>실험 2: T 바꿈 → P 측정 (V 같게)</li></ul>',
                    note: '풀이를 열면 학생 화면 1. 목적의 목적 목록이 열림. 나머지 하나를 "같게 두는 것"이 변인 통제라는 말을 학생 입으로 끌어내기. 두 실험 결과를 묶은 식이 PV = nRT.' },
                { kind: 'how', min: 2, title: '🗺 네 차시 순서',
                    body: '<ol><li>개념 — 압력 · 보일 · 게이뤼삭</li><li>장치 꾸미기 · 실험 1</li><li>실험 2 · 그래프</li><li>결론 · 보고서</li></ol>',
                    note: '2인 1조, 감압 용기 1 · 피코 환경 센서 1 · 노트북 또는 안드로이드 태블릿 1(아이패드는 블루투스 안 됨). 설명은 이 전자칠판(손가락으로 밀어 넘겨도 됨), 측정·응답·보고서는 조 노트북·태블릿.' }
            ],
            theory: [
                { kind: 'ask', min: 4, title: '💨 압력은 왜 생길까?', key: 'ig-press',
                    body: '<p>기체 분자는 쉬지 않고 움직이며 <b>벽에 부딪힘</b>. 벽을 미는 힘을 <b>넓이로 나눈 것</b>이 압력임.</p>',
                    ask: '용기 속 분자 수가 줄면 압력은 어떻게 될까?',
                    reveal: '<p>부딪히는 횟수가 줄어 <b>압력이 작아짐</b>. 펌프질이 하는 일이 바로 이것!</p>',
                    note: '1 kPa = 1000 N/m², 대기압 ≈ 101 kPa. 학생 화면 2. 이론 ① 뒷문장이 풀이 뒤에 열림.' },
                { kind: 'ask', min: 4, title: '🔁 보일 법칙', key: 'ig-boyle',
                    body: '<p>온도와 공기의 양은 <b>그대로</b> 두기.</p>',
                    ask: '부피가 2배가 되면 압력은 몇 배가 될까?',
                    reveal: '<p><b>½ 배</b> — 반비례함.</p><p class="formula">PV = 일정</p>',
                    note: '먼저 보기의 피스톤과 잇기: 압력이 절반(약 50 kPa)이면 부피는 약 2배. 그래서 실험 1 은 45 kPa 쯤에서 멈춤.' },
                { kind: 'ask', min: 4, title: '🔥 데우면 압력은?', key: 'ig-gay',
                    body: '<p>이번엔 <b>부피를 그대로</b> 두고 (뚜껑 닫은 용기) 데우기.</p>',
                    ask: '압력은 커질까, 작아질까? 무엇에 비례할까?',
                    reveal: '<p>분자가 빨라져 <b>커짐</b>. <b>절대 온도 T</b> 에 비례함.</p><p class="formula">P / T = 일정</p>',
                    note: 'T(K) = t(°C) + 273.15. 섭씨온도에 비례하는 것이 아님을 짚기: 0 °C 에서도 압력은 0 이 아님(다음 장).' },
                { kind: 'ask', min: 4, title: '❄️ 압력이 0 이 되는 온도', key: 'ig-zero',
                    img: SVG_PT,
                    ask: 'P–t 직선을 압력 0 까지 연장하면, 몇 °C 쯤에서 만날까?',
                    reveal: '<p><b>약 −273 °C</b> — 이 온도가 <b>절대 영도(0 K)</b>임. 실험 2 에서 직접 구하기.</p>',
                    note: '예상 숫자를 몇 조에게 들어 보기(−100, −1000 …). 이 값은 3차시 응답 물음(조별 t₀)으로 다시 모음.' },
                { kind: 'concept', min: 3, title: '🧩 셋을 하나로: PV = nRT',
                    body: '<p class="formula">PV = nRT</p><p>💬 말로: 공기의 양 n 이 그대로면 <b>PV / T 가 일정</b>함.</p>',
                    note: 'R = 8.314 J/(mol·K), kPa × mL = 10⁻³ J. 이상기체 = 분자 크기와 분자 사이 힘을 무시한 기체. 실제 공기를 그렇게 봐도 되는지는 4차시 물음으로 남김.' }
            ],

            /* ===== 2차시: 3 준비물 · 4 과정 · 실험 1 ===== */
            materials: [
                { kind: 'safety', min: 3, title: '🦺 안전 약속',
                    body: '<ul><li>금 간 용기는 쓰지 않기</li><li>뚜껑은 <b>밸브를 열고</b> 열기</li><li>물은 <b>50 °C 이하</b></li><li>부푼 보조배터리 쓰지 않기</li></ul>',
                    note: '감압한 채로 뚜껑을 억지로 열면 다칠 수 있음. 센서는 30 kPa 아래에서 멈추니 펌프질은 45 kPa 까지만.' },
                { kind: 'how', min: 2, title: '🧰 조마다 준비물',
                    img: SVG_JAR,
                    body: '<p>감압 용기 · 피코 환경 센서 · 보조배터리 · 주사기 50 mL + 마개 · 따뜻한 물 대야</p>',
                    note: '금속 용기는 블루투스를 막음. 3. 준비물의 \'주사기 처음 부피\'(예 20 mL)를 먼저 정해 넣게 하기.' }
            ],
            procedure: [
                { kind: 'vars', min: 3, title: '⚖️ 실험 1: 한 가지만 바꾸기', mode: 'phone', key: 'vars-card',
                    vars: {
                        change: '용기 압력 P (펌프질)',
                        keep: ['온도 (펌프질 뒤 기다리기)', '공기의 양 (마개로 막음)'],
                        measure: '주사기 부피 V',
                        predict: '압력을 낮추면 부피는?'
                    },
                    note: '학생 화면 4. 과정 맨 위 변인 카드에서 바꿀 것과 예상 방향을 고르게 함. 비워 두고 다음 단계로 가면 화면에 \'🔮 변인 카드 [지금 채우기]\' 알림이 뜸(막지는 않음). 실험 2 는 3차시에 온도를 바꿈.' },
                { kind: 'ask', min: 3, title: '🔍 주사기 속 압력은 어떻게 알까?', key: 'ig-syringe',
                    ask: '센서는 용기 속에 있음. 주사기 속 공기 압력은 무엇으로 볼 수 있을까?',
                    reveal: '<p>피스톤이 멈추면 안팎 압력이 같음 → <b>센서 값 = 주사기 속 압력</b>.</p>',
                    note: '피스톤 마찰이 있으면 안팎이 조금 달라도 멈춤 — 4차시 오차 원인(감압·복귀 차이)으로 이어짐.' },
                { kind: 'ask', min: 4, title: '⏱ 펌프질하고 언제 기록할까?', key: 'my-ig-wait', mode: 'phone',
                    body: '<p>공기가 갑자기 팽창하면 <b>잠깐 식음</b>.</p>',
                    ask: '부피 V 는 언제 읽어 기록해야 할까?',
                    resp: { type: 'pick', choices: ['펌프질하자마자', '20~30초 기다려 \'안정\'이 뜨면', '펌프질을 여러 번 한 뒤 한꺼번에'], answer: 1 },
                    reveal: '<p><b>기다렸다가</b> — 보일 법칙은 온도가 같을 때임. 온도가 돌아오면 기록!</p>',
                    note: '학생 화면 5. 데이터에 \'안정\' 표시가 뜸. 서두르는 조는 PV 가 점점 작아지는 모양이 나옴.' },
                { kind: 'how', min: 3, title: '🧪 실험 1 하는 법',
                    body: '<ol><li>펌프질 0회 — V 기록</li><li>1~2회 펌프 → 안정 → 기록</li><li>45 kPa 까지 6~8점</li></ol>',
                    note: '자세한 순서는 학생 화면 4. 과정 ③. (선택) 끝나면 \'복귀\'로 바꾸고 밸브를 조금씩 열며 다시 기록 — 피스톤 마찰을 봄.' },
                { kind: 'how', min: 2, title: '👥 두 사람 역할',
                    body: '<ul><li><b>A</b> — 펌프 · 밸브 · 눈금 읽어 주기</li><li><b>B</b> — 센서 연결 · 값 넣고 기록</li></ul><p>실험 2 에서 역할을 바꾸기.</p>' }
            ],

            /* ===== 2차시 끝 → 3차시: 5 데이터 (첫 장 = 실험 1 측정, 다음 장부터 3차시 실험 2) · 6 결과 ===== */
            data: [
                { kind: 'how', min: 2, title: '💻 이제 노트북·태블릿으로 재기', key: 'ig-run1', mode: 'phone',
                    body: '<p>5. 데이터 → 🔵 센서 연결 → 🧪 실험 1 → 눈금 V 넣고 ✅ 기록.</p>',
                    note: '2차시 끝: 이 장에서 5. 데이터를 열고 측정 시간(약 20분) — 3차시는 다음 장부터. 연결이 안 되는 조는 센서 값을 보고 직접 입력해도 됨. 📋 진행 상황에서 조별 점 수를 확인하기.' },
                { kind: 'ask', min: 3, title: '🫙 실험 2 전에: 왜 70 kPa 로?', key: 'ig-leak',
                    ask: '데우기 전에 용기 압력을 70 kPa 쯤으로 낮추는 까닭은?',
                    reveal: '<p>데우면 압력이 커짐. 대기압보다 커지면 <b>뚜껑이 들려 공기가 샘</b>.</p>',
                    note: '공기가 새면 n 이 바뀌어 P/T 가 일정하지 않음. 자동 기록 전 1~2분 동안 압력이 그대로인지(새지 않는지) 확인하게 하기.' },
                { kind: 'how', min: 3, title: '🔥 실험 2 하는 법', key: 'ig-run2', mode: 'phone',
                    body: '<ol><li>70 kPa · 새지 않는지 확인</li><li>▶ 자동 기록</li><li>따뜻한 물에 (용기 절반 이하) → 꺼내 식히기</li><li>온도 범위 15 °C 넘으면 ⏹</li></ol>',
                    note: '뚜껑 이음새에 물이 닿지 않게. 얼음물에 잠깐 담그면 온도 범위가 넓어짐(t₀ 오차가 줄어듦 — 4차시 물음).' },
                { kind: 'how', min: 2, title: '👥 같은 조끼리 모으기', key: 'ig-group', mode: 'phone',
                    body: '<p>기록은 <b>저절로 선생님께 보냄</b> — 같은 조 다른 기기에서 📥 불러와 합칠 수 있음.</p>',
                    note: '수업 QR 로 들어온 기기만 보낼 수 있음. 못 보냈다는 ⚠ 가 보이는 조만 📤 를 누르기. 조별 결과는 📋 진행 상황·🧩 모아 보기에서.' }
            ],
            result: [
                { kind: 'ask', min: 4, title: '📐 곡선을 직선으로', key: 'ig-vinv',
                    img: SVG_VINV,
                    ask: 'V–P 그래프는 곡선. 세로축 V 는 그대로 두고 직선으로 만들려면 가로축은?',
                    reveal: '<p><b>1/P</b> — V = k · (1/P), 기울기 k 가 <b>PV 값</b>임.</p>',
                    note: '학생 화면 6. 결과 그래프 2. 최소제곱 계산 과정은 \'🧮 최소제곱법 계산 과정\' 접기.' },
                { kind: 'ask', min: 4, title: '📉 V–1/P 직선의 절편', key: 'my-ig-icpt', mode: 'phone',
                    body: '<p>6. 결과 그래프 2 의 직선이 세로축과 만나는 곳을 보기.</p>',
                    ask: '우리 조 V–1/P 직선(그래프 2)의 절편은?',
                    resp: { type: 'pick', choices: ['거의 0', '음수 (0 보다 아래)', '양수 (0 보다 위)'], answer: -1 },
                    reveal: '<p>이론은 <b>0</b>. 음수라면 눈금에 안 보이는 공기(<b>주사기 끝 부분</b>)가 있다는 뜻임.</p>',
                    note: '음수 절편이 많으면 3. 준비물 \'주사기 끝 숨은 부피\'에 그 크기(−절편)를 넣고 다시 보게 하기.' },
                { kind: 'ask', min: 3, title: '🔢 조별 절대 영도 모으기', key: 'my-ig-t0', mode: 'phone',
                    ask: '우리 조가 구한 t₀ 는? (°C, 예: −260)',
                    resp: { type: 'text' },
                    reveal: '<p>기준값 <b>−273.15 °C</b>. 조마다 왜 다를까? 4차시에 까닭을 찾기.</p>',
                    note: '가장 먼 값과 가까운 값 조에 "온도 범위가 몇 °C 였나?" 를 물어 보기. 4차시 첫 물음으로 이어짐.' }
            ],

            /* ===== 4차시: 7 결론 · 보고서 ===== */
            conclusion: [
                { kind: 'ask', min: 4, title: '📏 온도 범위가 좁으면?', key: 'ig-range',
                    img: SVG_PT,
                    ask: '잰 온도 범위가 좁을수록 t₀ 가 크게 틀리는 까닭은?',
                    reveal: '<p>아주 멀리 연장하니까 — <b>기울기가 조금만 달라도</b> 끝에서 크게 벌어짐.</p>',
                    note: '20~40 °C 를 재서 −273 °C 까지 연장하면 범위의 10배 넘게 늘이는 셈. 얼음물로 범위를 넓힌 조와 견주어 보기.' },
                { kind: 'ask', min: 4, title: '🫧 공기를 이상기체로 봐도 될까?', key: 'ig-real',
                    ask: '실제 공기를 이상기체로 봐도 되는 까닭을 분자로 말해 볼까?',
                    reveal: '<p>분자 사이가 <b>분자 크기보다 훨씬 멀고</b>, 대기압 이하라 서로 당기는 힘이 아주 약함.</p>',
                    note: '높은 압력·낮은 온도에서는 이 가정이 깨짐(액화). 학생 화면 7. 결론 검토 3번과 같은 물음임.' },
                { kind: 'ask', min: 4, title: '🔍 가장 큰 오차 원인은?', key: 'my-ig-cause', mode: 'phone',
                    ask: '우리 조 결과에 가장 크게 영향을 준 것은?',
                    resp: { type: 'pick', choices: ['피스톤 마찰', '주사기 끝 숨은 공기', '펌프질 직후 식은 채 기록', '센서 온도 ≠ 공기 전체 온도', '공기가 샘 · 눈금 읽기'], answer: -1 },
                    reveal: '<p>정답은 하나가 아님. <b>우리 데이터의 어느 값</b>이 그 까닭을 보여 주나?</p>',
                    note: '근거와 짝지어 보게 하기: 마찰 → 감압·복귀 PV 차이, 숨은 공기 → 그래프 2 음수 절편, 식은 채 기록 → PV 가 점점 작아짐.' },
                { kind: 'how', min: 3, title: '✍️ 보고서 쓰기', key: 'ig-report', mode: 'phone',
                    body: '<ul><li><b>주장</b> — PV 변동 % · t₀ 와 오차율</li><li><b>증거</b> — 그래프 2 · 그래프 3</li><li><b>추론</b> — 분자 운동</li></ul>',
                    note: '학생 화면 7. 결론의 보고서 쓰기(🤖 AI 피드백은 교사 화면 ⚙ 설정 → 보고서 AI 를 켜 둔 동안). 남은 시간 약 30분.' }
            ]
        }
    };
    /* 화면 채움(docs/ui-rules.md): 글 · 그림을 넘치지 않는 데까지 이 배수 안에서 키움(js/lesson-slides.js fit). 선생님이 더한 새 장도 같은 값(lesson.grow) */
    var GROW = 2;
    lesson.grow = GROW;
    Object.keys(lesson.stages).forEach(function (k) { lesson.stages[k].forEach(function (s) { s.grow = GROW; }); });
    return { key: 'idealgas', lesson: lesson };
});
