/* 🎬 발표 보기 설명 화면 — 전자기 유도 전압·전류 측정 (고2 물리학, 7단계 · 가설연역)
   형식은 js/lesson-slides.js 맨 위. 개념 문장은 projects/em-induction.html 2. 이론과 같은 말.
   분량 기준(2026-11-27): 한 장에 일 하나 · 프로젝터 글 80자 안('🔧 선생님용' 빼고) · 차시마다 8장 안팎 · 같은 것을 두 번 묻지 않기.

   차시 시간표 (1차시 ≈ 45분, 실험 3차시 + 보고서 1차시)
     1차시 — 1 목적 · 2 이론            (설명 7장 ≈ 28분 + '우리 생각' 쓰기)
     2차시 — 3 준비물 · 4 과정 · 5 데이터 첫 장(이제 재요 — 5 데이터 탭이 열려야 잴 수 있음) (설명 8장 ≈ 22분 + 회로 꾸미기·영점·첫 측정 20분)
     3차시 — 5 데이터 나머지 · 6 결과           (설명 6장 ≈ 17분 + 높이 바꿔 반복 측정 25분)
     4차시 — 7 결론 · 보고서 쓰기        (설명 4장 ≈ 14분 + 보고서 30분)

   측정 기기: 아두이노 + ADS1115 는 PC(노트북) 크롬·엣지의 웹 시리얼로만 연결됨 → 조마다 노트북 1대가 센서,
   태블릿은 같은 조 노트북 측정을 📥 불러와 보거나 🧪 시뮬레이션.

   key 가 'my-em-…' 인 장 = 📱 학생이 답하는 물음(resp). 띄우면 학생 노트북·태블릿(폰도 됨)에 답 칸, 전자칠판에 수·막대(정답 ✅ 는 풀이 뒤).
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

    // 검류계에 이은 코일과 막대자석 (건전지 없음)
    var SVG_LOOK = '<svg viewBox="0 0 320 150" role="img" aria-label="건전지 없이 검류계에만 이은 코일, 그 위에서 막대자석을 코일 속으로 넣는 모습">' +
        '<g stroke="#37474f" stroke-width="2.5" fill="none">' +
        '<path d="M70 70 h90 M70 80 h90 M70 90 h90 M70 100 h90 M70 110 h90" stroke="#b87333" stroke-width="5"/>' +
        '<rect x="66" y="64" width="98" height="52" rx="6"/>' +
        '<path d="M70 116 V135 H250 V120 M160 116 V128 H236 V120"/></g>' +
        '<circle cx="243" cy="100" r="26" fill="#fff" stroke="#37474f" stroke-width="2.5"/><path d="M243 104 L232 84" stroke="#c62828" stroke-width="3"/>' +
        '<text x="243" y="117" text-anchor="middle" font-size="12" fill="#37474f">G</text>' +
        '<rect x="98" y="6" width="34" height="22" fill="#c62828"/><rect x="98" y="28" width="34" height="22" fill="#1565c0"/>' +
        '<text x="115" y="22" text-anchor="middle" font-size="14" font-weight="700" fill="#fff">N</text><text x="115" y="44" text-anchor="middle" font-size="14" font-weight="700" fill="#fff">S</text>' +
        '<path d="M150 18 V54 M143 46 L150 56 L157 46" stroke="#6a1b9a" stroke-width="3" fill="none"/>' +
        '<text x="280" y="70" text-anchor="middle" font-size="13" fill="#37474f">검류계</text></svg>';
    // 떨어뜨린 자석의 코일 전압: 들어갈 때 + 봉우리, 나올 때 더 크고 좁은 − 봉우리, 넓이 칠함
    var SVG_PEAKS = '<svg viewBox="0 0 320 180" role="img" aria-label="코일 전압-시간 그래프: 들어갈 때 위로 볼록한 봉우리, 나올 때 아래로 더 크고 좁은 봉우리, 두 봉우리의 넓이를 칠함">' +
        '<g stroke="#37474f" stroke-width="2" fill="none"><path d="M30 90 H305 M30 165 V12"/></g>' +
        '<path d="M60 90 C 90 90, 100 40, 120 40 C 140 40, 150 90, 170 90 Z" fill="#f8bbd0"/>' +
        '<path d="M170 90 C 185 90, 195 160, 205 160 C 215 160, 222 90, 236 90 Z" fill="#bbdefb"/>' +
        '<path d="M30 90 H60 C 90 90, 100 40, 120 40 C 140 40, 150 90, 170 90 C 185 90, 195 160, 205 160 C 215 160, 222 90, 236 90 H305" stroke="#d63384" stroke-width="3.5" fill="none"/>' +
        '<g font-size="14" font-family="sans-serif" fill="#37474f"><text x="296" y="110">t</text><text x="8" y="22">V</text>' +
        '<text x="120" y="32" text-anchor="middle" font-weight="700" fill="#ad1457">들어갈 때</text><text x="245" y="150" font-weight="700" fill="#1565c0">나올 때</text></g></svg>';
    // 회로: 코일 → 10 Ω 션트 → 다시 코일. ADS1115 A0·A1 = 코일, A2·A3 = 션트
    var SVG_CIRCUIT = '<svg viewBox="0 0 340 170" role="img" aria-label="코일과 10 옴 저항을 이어 닫힌 회로. ADS1115 의 A0·A1 은 코일 양 끝, A2·A3 은 저항 양 끝 전압을 잰다">' +
        '<g stroke="#37474f" stroke-width="3" fill="none"><path d="M60 40 H280 V130 H60 Z"/></g>' +
        '<g stroke="#b87333" stroke-width="5" fill="none"><path d="M40 62 q20 -10 40 0 M40 76 q20 -10 40 0 M40 90 q20 -10 40 0 M40 104 q20 -10 40 0"/></g>' +
        '<rect x="34" y="52" width="52" height="64" rx="6" fill="none" stroke="#37474f" stroke-width="2"/><text x="60" y="152" text-anchor="middle" font-size="13" font-weight="700">코일</text>' +
        '<rect x="196" y="30" width="56" height="20" rx="3" fill="#fff" stroke="#37474f" stroke-width="2.5"/><text x="224" y="72" text-anchor="middle" font-size="13">10 Ω</text>' +
        '<g font-size="13" font-weight="700"><rect x="100" y="88" width="80" height="36" rx="6" fill="#fce4ec" stroke="#d63384" stroke-width="2.5"/><text x="140" y="111" text-anchor="middle" fill="#ad1457">A0·A1 코일</text>' +
        '<rect x="196" y="88" width="80" height="36" rx="6" fill="#e3f2fd" stroke="#1565c0" stroke-width="2.5"/><text x="236" y="111" text-anchor="middle" fill="#1565c0">A2·A3 저항</text></g></svg>';

    var lesson = {
        title: '전자기 유도 전압·전류 측정',
        stages: {
            /* ===== 1차시: 1 목적 · 2 이론 ===== */
            purpose: [
                { kind: 'ask', min: 4, title: '👀 먼저 보기: 건전지 없이 전류가?', key: 'my-em-look', mode: 'phone',
                    body: '<p>코일에 <b>검류계만</b> 연결함. 건전지는 없음.</p>',
                    img: SVG_LOOK,
                    ask: '자석을 코일 속에 넣고 가만히 두면 바늘은?',
                    resp: { type: 'pick', choices: ['움직이지 않는다', '움직였다가 0 으로', '계속 한쪽에 머문다'], answer: 1 },
                    reveal: '<p>넣는 <b>동안만</b> 움직이고, 멈추면 0. 무엇이 <b>변할 때</b> 전류가 생길까?</p>',
                    note: '답을 모은 뒤 검류계와 코일로 직접 보여 주기(넣기 → 멈춤 → 빼기). 풀이 전에 "왜 그럴까?" 두세 조 생각을 듣고, 학생 노트북 1. 목적 \'우리 생각\'에 적게 함.' },
                { kind: 'ask', min: 3, title: '🎯 오늘 알아낼 것', key: 'em-purpose',
                    ask: '자석이 지나갈 때 생기는 전압은 무엇에 따라 커질까?',
                    reveal: '<p><b>자석의 빠르기 · 코일 감은 수</b> ↔ <b>전압 봉우리</b>. 그래프 넓이로 <b>선속 변화</b>도 구하기.</p>',
                    note: '풀이를 열면 학생 노트북 1. 목적의 실험 목적 목록이 열림(렌츠·넓이 줄은 그 이론 장 풀이 뒤에).' },
                { kind: 'how', min: 2, title: '🗺 네 차시 순서',
                    body: '<ol><li>개념 — 선속 · 패러데이 · 렌츠</li><li>회로 꾸미기 · 첫 측정</li><li>높이 바꿔 반복 · 그래프</li><li>결론 · 보고서</li></ol>',
                    note: '조마다 노트북 1대(크롬·엣지)가 아두이노 센서와 USB 로 연결됨. 태블릿은 같은 조 노트북 측정을 📥 불러와 보거나 🧪 시뮬레이션. 설명은 이 전자칠판(손가락으로 밀어 넘겨도 됨).' }
            ],
            theory: [
                { kind: 'concept', min: 4, title: '🧲 자기 선속 Φ',
                    body: '<p>면을 뚫고 지나가는 <b>자기장의 양</b>임.</p><p class="formula">Φ = B · A</p><p>💬 말로: 자석이 코일에 가까울수록 Φ 가 큼.</p>',
                    note: '단위 Wb(웨버) = T·m². 자기력선 그림으로 "코일을 지나는 선의 수" 로 보여 주면 쉬움.' },
                { kind: 'ask', min: 5, title: '⚡ 패러데이 법칙', key: 'em-faraday',
                    body: '<p class="formula">ε = −N · dΦ/dt</p><p>💬 말로: 선속이 <b>변하는 빠르기</b>가 전압을 만듦.</p>',
                    ask: '자석이 코일 속에 멈춰 있으면 ε 는?',
                    reveal: '<p><b>0</b> — Φ 가 변하지 않기 때문. 빨리 변할수록 ε 가 큼.</p>',
                    note: '"먼저 보기" 결과(멈추면 0)와 잇기. 자석 빠르기를 늘리면 봉우리가 어떻게 될지는 2차시 변인 카드에서 학생이 예상함(여기서 묻지 않음).' },
                { kind: 'ask', min: 5, title: '🔄 들어갈 때 · 나올 때', key: 'em-lenz',
                    img: SVG_PEAKS,
                    ask: '들어갈 때 전압이 + 라면, 나올 때는 왜 − 일까?',
                    reveal: '<p>유도 전류는 <b>선속 변화를 방해</b>하는 방향 — <b>렌츠 법칙</b>. 증가 ↔ 감소라 부호가 반대.</p>',
                    note: 'S극부터 떨어뜨리면(그림): 들어갈 때 코일 위쪽이 S극이 되어 자석을 밀어내고, 나올 때는 코일 아래쪽이 S극이 되어 자석의 N극을 잡아당김. 에너지 보존과 잇기.' },
                { kind: 'ask', min: 5, title: '📐 그래프 넓이 = 선속 변화', key: 'em-area',
                    body: '<p class="formula">∫ε dt = −N · ΔΦ</p>',
                    ask: '자석을 두 배 빠르게 지나가게 하면 그래프 넓이는?',
                    reveal: '<p><b>거의 같음</b> — 봉우리는 높아도 폭이 좁아짐. 넓이는 ΔΦ 만 정함.</p>',
                    note: '화면의 ΔΦ = −∫ε dt ÷ N. 들어갈 때(+)·나올 때(−) 반파 넓이를 따로 봄. 3차시 응답 물음에서 조별 |ΔΦ| 를 모아 확인함.' }
            ],

            /* ===== 2차시: 3 준비물 · 4 과정 · 측정 시작 ===== */
            materials: [
                { kind: 'safety', min: 3, title: '🦺 안전 약속',
                    body: '<ul><li>네오디뮴 자석 사이에 <b>손가락 끼지 않기</b></li><li>폰·카드는 자석에서 멀리</li><li>떨어지는 곳에 <b>받침</b> 두기</li><li>센서 입력은 5 V 넘지 않기</li></ul>',
                    note: '네오디뮴 자석 두 개가 붙으면 깨지거나 피부가 끼일 수 있음. 투명 관(종이관)으로 자석이 코일 가운데를 지나게 하고 아래에 스펀지를 둠.' },
                { kind: 'how', min: 2, title: '🧰 조마다 준비물',
                    body: '<p>노트북(크롬·엣지) · 아두이노 + ADS1115 · 코일 200회 · 10 Ω 저항 · 네오디뮴 자석 · 투명 관</p>',
                    note: '웹 시리얼은 PC 크롬·엣지만 됨(태블릿·폰은 시뮬레이션만). 코일 감은 수가 다르면 5. 데이터의 N 을 실제 값으로 넣게 하기.' },
                { kind: 'ask', min: 3, title: '🧱 10 Ω 저항은 왜 넣을까?', key: 'em-shunt',
                    ask: '센서는 전압만 잼. 코일에 흐르는 전류는 어떻게 알까?',
                    reveal: '<p>저항 양 끝 전압 ÷ R = <b>전류</b> (옴의 법칙). 그래서 회로가 <b>닫혀야</b> 함.</p>',
                    note: '풀이를 열면 학생 노트북 4. 과정 ① 회로의 \'전류 센서\' 줄이 열림. 전류가 너무 작게 보이면 1 Ω 으로 바꾸고 R 값도 같이 바꿈.' }
            ],
            procedure: [
                { kind: 'vars', min: 4, title: '⚖️ 한 가지만 바꾸기', mode: 'phone', key: 'vars-card',
                    vars: {
                        change: '자석이 지나가는 빠르기 (떨어뜨리는 높이)',
                        keep: ['같은 자석 · 같은 극이 아래', '코일 감은 수 N', '자석이 지나는 길 (코일 가운데)'],
                        measure: '코일 전압 봉우리 · 그래프 넓이',
                        predict: '자석이 빠를수록 봉우리는?'
                    },
                    note: '학생 노트북 4. 과정 맨 위 변인 카드에서 바꿀 것과 예상 방향을 고르게 함. 비워 두고 다음 단계로 가면 화면에 \'🔮 변인 카드 [지금 채우기]\' 알림이 뜸(막지는 않음). 감은 수는 코일이 두 개(감은 수가 다른 것) 있는 조만 고름 — 이때 빠르기는 같게. 코일이 하나면 빠르기(높이)를 바꿈.' },
                { kind: 'how', min: 3, title: '🔌 회로 꾸미기', key: 'em-circuit', mode: 'phone',
                    img: SVG_CIRCUIT,
                    body: '<p>코일 → 10 Ω → 다시 코일. <b>A0·A1</b> 코일, <b>A2·A3</b> 저항.</p>',
                    note: '자세한 핀 표는 학생 화면 4. 과정 ① 회로. ADS1115 VDD→5V, GND→GND, SDA→A4, SCL→A5. 아두이노 스케치는 미리 올려 두면 시간이 줄어듦.' },
                { kind: 'ask', min: 3, title: '🎚 빠르기를 어떻게 바꿀까?', key: 'my-em-speed', mode: 'phone',
                    ask: '같은 빠르기를 여러 번 되풀이하기 좋은 방법은?',
                    resp: { type: 'pick', choices: ['손으로 빠르게·느리게 밀기', '떨어뜨리는 높이 바꾸기', '둘 다 똑같다'], answer: 1 },
                    reveal: '<p><b>높이</b> — 같은 높이면 매번 같은 빠르기라 <b>반복 측정</b>을 견줄 수 있음.</p>',
                    note: '예) 5 cm · 15 cm · 30 cm, 높이마다 3번. 관 위 끝에 자를 대고 자석 아래 끝을 맞춰 놓게 하기.' },
                { kind: 'ask', min: 3, title: '⚖ 영점은 언제 맞출까?', key: 'em-zero',
                    ask: '영점 보정 단추는 자석이 어디 있을 때 누를까?',
                    reveal: '<p>코일에서 <b>멀리, 가만히</b>. 남은 어긋남은 넓이 계산에 <b>계속 쌓임</b>.</p>',
                    note: '작은 오프셋도 5초 동안 적분하면 넓이에 크게 남음. 측정마다 다시 눌러도 됨.' }
            ],

            /* ===== 2차시 끝 → 3차시: 5 데이터 (첫 장 = 이제 재요, 다음 장부터 3차시) · 6 결과 ===== */
            data: [
                { kind: 'how', min: 2, title: '💻 이제 노트북으로 재기', mode: 'phone',
                    body: '<p>5. 데이터 → 🔌 아두이노 연결 → ⚖ 영점 → ● 측정 시작 → 자석 떨어뜨리기 → 💾 저장</p>',
                    note: '태블릿 조는 USB 연결이 안 돼 🧪 시뮬레이션에서 높이를 골라 재거나 같은 조 노트북 측정을 📥 불러옴. 2차시 끝: 이 장에서 5. 데이터를 열고 측정 시간(약 20분) — 3차시는 다음 장부터. 저장 이름에 높이와 횟수(예: 15cm-1)를 넣게 하기. 3차시로 넘어가기 전에 진행 상황(📋)에서 조별 측정 수를 확인하기.' },
                { kind: 'how', min: 2, title: '🔁 높이 바꿔 반복', mode: 'phone',
                    body: '<p>높이 <b>3가지 × 3번</b>. 저장할 때 이름에 높이·횟수(예: <b>15cm-1</b>)를 적기.</p>',
                    note: '자석이 관 벽에 부딪히거나 두 번 지나가면 그 측정은 빼고 다시 잼.' },
                { kind: 'ask', min: 3, title: '✂ 봉우리가 잘렸다면?', key: 'em-clip',
                    ask: '봉우리 끝이 평평하게 잘림. 무엇을 바꿀까?',
                    reveal: '<p><b>재는 범위</b>를 넓히기. 예) ±256 mV → ±512 mV.</p>',
                    note: '높이를 30 cm 이상으로 하면 ±256 mV 를 넘는 일이 많음. 재는 범위를 넓히면 증폭 비율(이득, PGA)은 작아짐. 잘린 측정은 넓이가 작게 나와 지우고 다시 잼.' }
            ],
            result: [
                { kind: 'how', min: 2, title: '👥 같은 조끼리 모으기', key: 'em-group', mode: 'phone',
                    body: '<p>저장한 측정은 <b>저절로 선생님께 보냄</b> — 같은 조 태블릿에서 📥 불러와 볼 수 있음.</p>',
                    note: '수업 QR 로 들어온 기기만 보낼 수 있음. 화면에 못 보냈다는 ⚠ 가 보이는 조만 6. 결과의 📤 를 누르기. 조별 결과는 진행 상황(📋)·🧩 모아 보기에서.' },
                { kind: 'ask', min: 3, title: '📈 두 봉우리 견주기', key: 'my-em-peak2', mode: 'phone',
                    body: '<p>6. 결과의 그래프를 보기.</p>',
                    ask: '나올 때 봉우리는 들어갈 때 봉우리보다?',
                    resp: { type: 'pick', choices: ['더 크고 좁다', '더 작고 넓다', '크기·폭이 같다'], answer: 0 },
                    reveal: '<p><b>더 크고 좁음</b> — 떨어지며 빨라져 선속이 더 빨리 변함.</p>',
                    note: '"같다" 조가 있으면 손으로 밀었는지, 측정 시간 안에 자석이 다 지나갔는지 함께 봄.' },
                { kind: 'concept', min: 3, title: '📋 결과 표 읽기', key: 'em-table', mode: 'phone',
                    body: '<ul><li>최대 +V · 최대 −V → <b>봉우리</b></li><li>들어갈 때 · 나올 때 <b>|ΔΦ|</b> = 반파 넓이 ÷ N</li><li>순 ∫V dt → 0 에 가까움</li></ul>',
                    note: '학생 화면 6. 결과 \'저장한 측정 비교\' 표. 📈 를 누르면 그 측정의 그래프와 반파 넓이(들어갈 때·나올 때)를 봄.' },
                { kind: 'ask', min: 4, title: '🔢 조별 |ΔΦ| 모으기', key: 'my-em-flux', mode: 'phone',
                    ask: '결과 표의 들어갈 때 |ΔΦ₊| 를 높이마다 적기 (µWb, 예: 5 cm 24 · 30 cm 25)',
                    resp: { type: 'text' },
                    reveal: '<p>빠르기와 상관없이 <b>거의 같아야</b> 함. 같은 자석 · 같은 코일이니까.</p>',
                    note: '결과 표의 \'들어갈 때 |ΔΦ₊|\' 칸. 순 ∫V dt 는 0 에 가까워 여기에 쓰지 않음. 많이 다른 조는 영점·잘린 봉우리(⚠ 안내)·측정 시간을 점검함.' }
            ],

            /* ===== 4차시: 7 결론 · 보고서 ===== */
            conclusion: [
                { kind: 'ask', min: 4, title: '🧭 전체 넓이는 왜 0 에 가까울까?', key: 'em-net',
                    ask: '들어갈 때(+) 넓이와 나올 때(−) 넓이를 더하면 왜 0 에 가까울까?',
                    reveal: '<p>자석이 다 지나가면 선속이 <b>처음과 같음</b>. 늘어난 만큼 줄어서 ΔΦ 합 = 0.</p>',
                    note: '0 에서 크게 벗어나면 영점 어긋남이 쌓였거나 측정 시간 안에 자석이 다 지나가지 못한 것임.' },
                { kind: 'ask', min: 3, title: '✖2 감은 수를 두 배로', key: 'em-turns',
                    ask: 'N 을 두 배로 하면 봉우리 전압과 ΔΦ 중 두 배가 되는 것은?',
                    reveal: '<p><b>봉우리 전압</b> (ε ∝ N). ΔΦ 는 자석·코일 크기가 같으면 그대로.</p>',
                    note: '감은 수를 바꾼 조가 있으면 그 조 결과로 확인함. 단자 전압·코일 저항 물음(7. 결론 분석 질문 6·7)은 심화로.' },
                { kind: 'ask', min: 4, title: '🔍 가장 큰 오차 원인은?', key: 'my-em-cause', mode: 'phone',
                    ask: '우리 조 결과에 가장 크게 영향을 준 것은?',
                    resp: { type: 'pick', choices: ['영점 어긋남이 넓이에 쌓임', '자석이 가운데로 안 지나감', '빨라서 봉우리 꼭대기를 놓침', '코일 저항으로 전압이 작게 재어짐'], answer: -1 },
                    reveal: '<p>정답은 하나가 아님. <b>우리 데이터의 어느 측정</b>이 그 까닭을 보여 주나?</p>',
                    note: '고른 까닭을 데이터로 뒷받침하게 하기: 예) 30 cm 측정만 |ΔΦ| 가 작음 → 봉우리가 잘림(재는 범위가 좁음).' },
                { kind: 'how', min: 3, title: '✍️ 보고서 쓰기', key: 'em-report', mode: 'phone',
                    body: '<ul><li><b>주장</b> — 빠르기와 봉우리의 관계 (우리 자료로)</li><li><b>증거</b> — 결과 표 · 그래프</li><li><b>추론</b> — 패러데이 · 렌츠</li></ul>',
                    note: '학생 노트북 7. 결론의 보고서 쓰기(🤖 AI 피드백은 교사 화면 ⚙ 설정 → 보고서 AI 를 켜 둔 동안). 남은 시간 약 30분.' }
            ]
        }
    };
    /* 화면 채움(docs/ui-rules.md): 글 · 그림을 넘치지 않는 데까지 이 배수 안에서 키움(js/lesson-slides.js fit). 선생님이 더한 새 장도 같은 값(lesson.grow) */
    var GROW = 2;
    lesson.grow = GROW;
    Object.keys(lesson.stages).forEach(function (k) { lesson.stages[k].forEach(function (s) { s.grow = GROW; }); });
    return { key: 'eminduction', lesson: lesson };
});
