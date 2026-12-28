/* 🎬 발표 보기 설명 화면 — LED 로 플랑크 상수 측정 (고2, 7단계 · 가설연역)
   형식은 js/lesson-slides.js 맨 위. 개념 문장은 projects/planck-led.html 2. 이론과 같은 말.
   분량 기준(2026-11-27): 한 장에 일 하나 · 프로젝터 글 80자 안('🔧 선생님용' 빼고) · 차시마다 8장 안팎 · 같은 것을 두 번 묻지 않기.

   차시 시간표 (1차시 ≈ 45분, 실험 3차시 + 보고서 1차시)
     1차시 — 1 목적 · 2 이론            (설명 9장 ≈ 32분 + '우리 생각' 쓰기)
     2차시 — 3 준비물 · 4 과정 · 5 데이터 첫 장(이제 재요 — 5 데이터 탭이 열려야 잴 수 있음) (설명 8장 ≈ 22분 + 회로 꾸미기·첫 LED 20분)
     3차시 — 5 데이터 나머지 · 6 결과           (설명 7장 ≈ 20분 + 나머지 LED 측정 25분)
     4차시 — 7 결론 · 보고서 쓰기        (설명 4장 ≈ 14분 + 보고서 30분)

   성취기준과 잇는 장(2026-12-28 교사 연수 주제 맞춤 검토): '🌈 원자의 전자는 아무 에너지나 가질까?' = 물리학 [12물리03-04](에너지 준위 · 스펙트럼 증거),
     '🪜 LED 속 전자의 두 층' = [12물리03-05](에너지띠 · 도체와 부도체 · 반도체 소자), '📜 과학사 속의 h' = 과학탐구실험1 [10과탐1-01-01]·[10과탐1-01-02](과학사).
     과학사 장은 1 목적이 아니라 h 를 구한 직후(6 결과 끝)에 둠 — 1차시는 분량 기준(9장 · 설명 32분, tests/planck-lesson-ui.test.cjs)이 이미 참.

   key 가 'my-pk-…' 인 장 = 📱 학생이 답하는 물음(resp). 띄우면 학생 노트북·태블릿(폰도 됨)에 답 칸, 전자칠판에 수·막대(정답 ✅ 는 풀이 뒤).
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

    // 색 LED 다섯 개 (빨강 → 파랑, 파장이 짧아질수록 켜지는 전압이 높아짐을 그림으로만 — 숫자는 학생이 잼)
    var LED = function (x, c, lbl) {
        return '<g transform="translate(' + x + ' 0)"><path d="M0 70 V40 a16 16 0 0 1 32 0 V70 Z" fill="' + c + '" stroke="#37474f" stroke-width="2.5"/>' +
            '<rect x="-3" y="70" width="38" height="7" rx="2" fill="#90a4ae"/><line x1="9" y1="77" x2="9" y2="110" stroke="#607d8b" stroke-width="3"/>' +
            '<line x1="23" y1="77" x2="23" y2="100" stroke="#607d8b" stroke-width="3"/><text x="16" y="128" text-anchor="middle" font-size="14" font-weight="700" fill="#37474f">' + lbl + '</text></g>';
    };
    var SVG_LEDS = '<svg viewBox="0 0 300 140" role="img" aria-label="빨강·주황·노랑·초록·파랑 LED 다섯 개">' +
        LED(14, '#e53935', '빨강') + LED(72, '#fb8c00', '주황') + LED(130, '#fdd835', '노랑') + LED(188, '#43a047', '초록') + LED(246, '#1e88e5', '파랑') + '</svg>';
    // LED 의 전류–전압 곡선과 직선 연장 (2. 이론 ④ 그림과 같은 모양)
    var SVG_IV = '<svg viewBox="0 0 320 190" role="img" aria-label="LED 전류-전압 곡선의 직선 부분을 전류 0 까지 연장한 전압이 문턱 전압">' +
        '<g stroke="#37474f" stroke-width="2" fill="none"><path d="M40 160 H300 M40 160 V15"/>' +
        '<path d="M40 159 C 140 158, 165 155, 185 140 L 250 25" stroke="#1565c0" stroke-width="4"/>' +
        '<path d="M250 25 L 167 172" stroke="#c62828" stroke-width="2.5" stroke-dasharray="7 5"/></g>' +
        '<circle cx="174" cy="160" r="6" fill="#c62828"/>' +
        '<g font-size="15" font-family="sans-serif" fill="#37474f"><text x="290" y="182">V</text><text x="20" y="24">I</text>' +
        '<text x="182" y="184" fill="#c62828" font-weight="700">V₀ ?</text><text x="198" y="108" text-anchor="end" fill="#c62828">직선을 0 까지</text></g></svg>';
    // 회로 (학생 화면 4. 과정 회로도와 같은 연결): 건전지 양 끝에 가변저항의 바깥 다리 둘, 가운데 다리 → 고정 저항 → LED → 건전지 −.
    //  멀티미터 ① 은 LED 에, ② 는 고정 저항에 나란히(병렬) — 한 줄로 이으면 전류가 거의 흐르지 않음 (2026-12-24 전수 조사 1)
    var SVG_CIRCUIT = '<svg viewBox="0 0 400 250" role="img" aria-label="건전지 양 끝에 가변저항의 바깥 다리 둘을 잇고, 가운데 다리에서 고정 저항과 LED 를 직렬로 이은 회로. 멀티미터 1은 LED 에, 2는 고정 저항에 나란히 이어 전압을 잰다">' +
        '<g stroke="#37474f" stroke-width="3" fill="none"><path d="M40 92 V56 H112 V84 M40 138 V214 H350 V166 M112 164 V214"/><path d="M128 124 H176 V56 H196 M258 56 H350 V118"/></g>' +
        '<rect x="20" y="92" width="40" height="46" rx="4" fill="#ffb74d" stroke="#37474f" stroke-width="2.5"/><text x="40" y="120" text-anchor="middle" font-size="13" font-weight="700">4.5V</text>' +
        '<text x="66" y="104" font-size="15" font-weight="700" fill="#c62828">+</text><text x="66" y="138" font-size="15" font-weight="700" fill="#1565c0">−</text>' +
        '<rect x="101" y="84" width="22" height="80" rx="3" fill="#fff" stroke="#37474f" stroke-width="2.5"/><path d="M142 118 L126 124 L142 130 Z" fill="#6a1b9a"/>' +
        '<text x="112" y="236" text-anchor="middle" font-size="13" fill="#6a1b9a">가변저항</text>' +
        '<rect x="196" y="45" width="62" height="22" rx="3" fill="#fff" stroke="#37474f" stroke-width="2.5"/><text x="227" y="86" text-anchor="middle" font-size="13">고정 저항</text>' +
        '<path d="M334 122 H366 L350 148 Z" fill="#e53935" stroke="#37474f" stroke-width="2"/><path d="M334 150 H366 M350 118 V122 M350 148 V166" stroke="#37474f" stroke-width="3"/><text x="372" y="142" font-size="13">LED</text>' +
        '<g stroke-width="2.5" fill="none"><path d="M184 56 V18 H200 M254 18 H270 V56" stroke="#ef6c00"/><path d="M350 108 H276 V122 M276 158 V174 H350" stroke="#1565c0"/></g>' +
        '<g fill="#37474f"><circle cx="184" cy="56" r="4"/><circle cx="270" cy="56" r="4"/><circle cx="350" cy="108" r="4"/><circle cx="350" cy="174" r="4"/><circle cx="112" cy="214" r="4"/></g>' +
        '<g font-size="13" font-weight="700"><rect x="200" y="3" width="54" height="30" rx="6" fill="#fff3e0" stroke="#ef6c00" stroke-width="2.5"/><text x="227" y="22" text-anchor="middle" fill="#ef6c00">② V<tspan dy="4" font-size="10">R</tspan></text>' +
        '<rect x="240" y="122" width="72" height="36" rx="6" fill="#e3f2fd" stroke="#1565c0" stroke-width="2.5"/><text x="276" y="144" text-anchor="middle" fill="#1565c0">① V<tspan dy="4" font-size="10">LED</tspan></text></g></svg>';

    // 📜 과학사 카드 셋 (1900 플랑크 · 1905 아인슈타인 · 1916 밀리컨): 글자는 카드 아래 한 줄에, 그림에는 기호만
    var CARD = function (label, inner) { return '<svg viewBox="0 0 160 120" role="img" aria-label="' + label + '">' + inner + '</svg>'; };
    var SVG_HOT = CARD('달아오른 물체가 빛을 내고, 그 에너지는 hf 씩 계단처럼 늘어남',
        '<path d="M82 60 H98 M77 42 L90 32 M77 78 L90 88 M52 28 V15 M52 92 V105 M27 42 L14 32 M27 78 L14 88 M22 60 H7" stroke="#fb8c00" stroke-width="4" stroke-linecap="round" fill="none"/>' +
        '<circle cx="52" cy="60" r="24" fill="#ff7043" stroke="#bf360c" stroke-width="3"/><circle cx="52" cy="60" r="12" fill="#ffcc80"/>' +
        '<path d="M100 104 h16 v-18 h16 v-18 h16 v-18" fill="none" stroke="#37474f" stroke-width="4" stroke-linejoin="round"/>' +
        '<text x="106" y="76" font-size="17" font-weight="700" fill="#c62828">hf</text>');
    var SVG_PHOTO = CARD('금속판에 빛을 비추면 전자가 튀어나옴',
        '<rect x="14" y="86" width="132" height="20" rx="4" fill="#b0bec5" stroke="#37474f" stroke-width="3"/>' +
        '<path d="M20 14 q11 -3 9 9 t9 9 t9 9 t9 9 t9 9 t9 9" fill="none" stroke="#1565c0" stroke-width="4" stroke-linecap="round"/><path d="M78 84 L64 78 L74 68 Z" fill="#1565c0"/>' +
        '<path d="M90 82 L112 52" stroke="#c62828" stroke-width="3.5" stroke-dasharray="6 5"/><path d="M122 38 L118 54 L106 46 Z" fill="#c62828"/>' +
        '<circle cx="128" cy="26" r="13" fill="#fff" stroke="#c62828" stroke-width="3.5"/><path d="M121 26 H135" stroke="#c62828" stroke-width="4"/>');
    var SVG_SLOPE = CARD('진동수와 전압의 그래프에 점이 한 직선으로 놓이고, 그 기울기가 h / e',
        '<path d="M26 102 H150 M26 102 V12" stroke="#37474f" stroke-width="3.5" fill="none" stroke-linecap="round"/>' +
        '<path d="M40 92 L140 22" stroke="#c62828" stroke-width="3.5"/>' +
        '<g fill="#1565c0"><circle cx="54" cy="82" r="6"/><circle cx="76" cy="67" r="6"/><circle cx="98" cy="51" r="6"/><circle cx="120" cy="36" r="6"/></g>' +
        '<text x="92" y="92" font-size="18" font-weight="700" fill="#c62828">h / e</text>');
    // 🌈 수소 기체가 내는 빛을 프리즘으로 나눔(물음) → 풀이: 에너지 준위 사다리와 선 스펙트럼 (빨강 656 · 청록 486 · 파랑 434 · 보라 410 nm = 3 · 4 · 5 · 6번째 준위 → 2번째 준위)
    var SPEC = [['#e53935', 656, 96, 104], ['#00acc1', 486, 146, 76], ['#3f51b5', 434, 196, 60], ['#8e24aa', 410, 246, 50]];   // 색 · 파장 · 화살표 x · 출발 준위 y
    var SVG_PRISM = '<svg viewBox="0 0 320 240" role="img" aria-label="수소 기체가 내는 빛이 프리즘을 지나 스크린으로 감. 스크린에 무엇이 보일지는 물음표">' +
        '<rect x="14" y="62" width="34" height="112" rx="17" fill="#f8bbd0" stroke="#37474f" stroke-width="3.5"/><path d="M31 62 V42 M31 174 V194" stroke="#37474f" stroke-width="3.5"/>' +
        '<text x="31" y="222" text-anchor="middle" font-size="20" font-weight="700" fill="#37474f">수소</text>' +
        '<path d="M50 118 H132" stroke="#f06292" stroke-width="7"/>' +
        '<path d="M96 168 L146 58 L196 168 Z" fill="#e3f2fd" stroke="#37474f" stroke-width="3.5" stroke-linejoin="round"/><text x="146" y="198" text-anchor="middle" font-size="20" font-weight="700" fill="#37474f">프리즘</text>' +
        '<path d="M172 120 L250 70 M172 120 L250 176" stroke="#90a4ae" stroke-width="3.5" stroke-dasharray="8 7"/>' +
        '<rect x="250" y="34" width="54" height="170" rx="5" fill="#263238" stroke="#37474f" stroke-width="3.5"/><text x="277" y="140" text-anchor="middle" font-size="56" font-weight="700" fill="#fff">?</text>' +
        '<text x="277" y="230" text-anchor="middle" font-size="20" font-weight="700" fill="#37474f">스크린</text></svg>';
    var SVG_LEVELS = '<svg viewBox="0 0 320 300" role="img" aria-label="수소 원자의 에너지 준위 사다리. 전자가 3 · 4 · 5 · 6번째 준위에서 2번째 준위로 내려오며 빨강 · 청록 · 파랑 · 보라 빛을 내고, 아래 스크린에는 그 네 가닥의 선만 보임(선 스펙트럼)">' +
        '<text x="20" y="26" font-size="20" font-weight="700" fill="#37474f">에너지 준위</text>' +
        '<g stroke="#37474f" stroke-width="3.5" stroke-linecap="round"><path d="M60 50 H282 M60 60 H282 M60 76 H282 M60 104 H282 M60 178 H282"/></g>' +
        '<g font-size="17" font-weight="700" fill="#37474f" text-anchor="end"><text x="50" y="184">2</text><text x="50" y="110">3</text><text x="50" y="82">4</text></g>' +
        SPEC.map(function (l) { return '<path d="M' + l[2] + ' ' + l[3] + ' V164" stroke="' + l[0] + '" stroke-width="5"/><path d="M' + l[2] + ' 178 L' + (l[2] - 9) + ' 162 H' + (l[2] + 9) + ' Z" fill="' + l[0] + '"/>'; }).join('') +
        '<rect x="20" y="212" width="280" height="50" rx="5" fill="#263238" stroke="#37474f" stroke-width="3"/>' +
        SPEC.map(function (l) { var x = Math.round(34 + (l[1] - 380) / 320 * 252); return '<path d="M' + x + ' 218 V256" stroke="' + l[0] + '" stroke-width="6"/>'; }).join('') +
        '<text x="160" y="290" text-anchor="middle" font-size="20" font-weight="700" fill="#37474f">선 스펙트럼</text></svg>';
    // 🪜 고체의 에너지띠 셋 견주기: 도체(간격 없음) · 반도체(간격 작음 — 전자가 내려오며 빛) · 부도체(간격 큼). 위 띠 = 전도띠, 아래 띠 = 원자가띠
    var SVG_BANDS = (function () {
        var col = function (x, name, gapTxt, top, h1, bot, h2, extra) {
            return '<rect x="' + x + '" y="' + top + '" width="88" height="' + h1 + '" rx="6" fill="#bbdefb" stroke="#1565c0" stroke-width="3.5"/>' +
                '<rect x="' + x + '" y="' + bot + '" width="88" height="' + h2 + '" rx="6" fill="#ffe0b2" stroke="#ef6c00" stroke-width="3.5"/>' + (extra || '') +
                '<text x="' + (x + 44) + '" y="236" text-anchor="middle" font-size="22" font-weight="700" fill="#37474f">' + name + '</text>' +
                '<text x="' + (x + 44) + '" y="262" text-anchor="middle" font-size="17" fill="#37474f">' + gapTxt + '</text>';
        };
        return '<svg viewBox="0 0 330 272" role="img" aria-label="고체의 에너지띠 세 가지. 도체는 전도띠와 원자가띠 사이에 간격이 없고, 반도체는 띠 간격이 작아 전자가 전도띠에서 원자가띠로 내려오며 빛을 내고, 부도체는 띠 간격이 큼">' +
            '<path d="M16 206 V34" stroke="#37474f" stroke-width="3.5" fill="none"/><path d="M16 22 L8 38 H24 Z" fill="#37474f"/>' +
            col(36, '도체', '간격 없음', 76, 60, 136, 70,
                '<text x="80" y="112" text-anchor="middle" font-size="17" font-weight="700" fill="#1565c0">전도띠</text><text x="80" y="177" text-anchor="middle" font-size="17" font-weight="700" fill="#ef6c00">원자가띠</text>') +
            col(134, '반도체', '간격 작음', 44, 46, 150, 56,
                '<circle cx="156" cy="68" r="9" fill="#1565c0"/><path d="M156 80 V134" stroke="#c62828" stroke-width="5"/><path d="M156 148 L147 132 H165 Z" fill="#c62828"/>' +
                '<circle cx="156" cy="168" r="9" fill="#fff" stroke="#ef6c00" stroke-width="3.5"/>' +
                '<path d="M170 124 q6 -10 12 0 t12 0 t12 0" fill="none" stroke="#c62828" stroke-width="4.5" stroke-linecap="round"/><text x="190" y="110" text-anchor="middle" font-size="18" font-weight="700" fill="#c62828">빛</text>') +
            col(232, '부도체', '간격 큼', 26, 34, 172, 34, '') +
            '</svg>';
    })();

    var lesson = {
        title: 'LED 로 플랑크 상수 측정',
        stages: {
            /* ===== 1차시: 1 목적 · 2 이론 ===== */
            purpose: [
                { kind: 'ask', min: 4, title: '👀 먼저 보기: 어느 LED 가 먼저 켜질까?', key: 'my-pk-look', mode: 'phone',
                    body: '<p>다섯 색 LED 에 거는 전압을 <b>0 V 부터 똑같이</b> 천천히 올리기.</p>',
                    img: SVG_LEDS,
                    ask: '가장 낮은 전압에서 먼저 켜지는 LED 는?',
                    resp: { type: 'pick', choices: ['빨강', '초록', '파랑', '다섯 개가 함께'], answer: 0 },
                    reveal: '<p><b>빨강</b>이 먼저, <b>파랑</b>이 가장 늦게 켜짐. 왜일까? 오늘 숫자로 재 보기.</p>',
                    note: '답을 모은 뒤 선생님 회로로 직접 돌려 보여 주기(교실을 조금 어둡게). 풀이 전에 "왜 그럴까?" 두세 조 생각을 듣고, 학생 노트북 1. 목적 \'우리 생각\'에 적게 함.' },
                { kind: 'ask', min: 3, title: '🎯 오늘 알아낼 것', key: 'pk-purpose',
                    ask: '색마다 켜지는 전압이 다르다면, 무엇과 무엇의 관계를 재야 할까?',
                    reveal: '<p><b>빛의 진동수 f</b> ↔ <b>문턱 전압 V₀</b> — 그 그래프의 기울기로 <b>플랑크 상수 h</b> 를 구하기.</p>',
                    note: '풀이를 열면 학생 노트북 1. 목적의 실험 목적 목록이 열림. "색 = 파장 = 진동수" 를 학생 말로 잇게 하기.' },
                { kind: 'how', min: 2, title: '🗺 네 차시 순서',
                    body: '<ol><li>개념 — 광자 · 띠 간격 · 문턱 전압</li><li>회로 꾸미기 · 측정 시작</li><li>다섯 색 측정 · 그래프</li><li>결론 · 보고서</li></ol>',
                    note: '2인 1조, 노트북(또는 태블릿) 1대 + 멀티미터 2대. 설명은 이 전자칠판(손가락으로 밀어 넘겨도 됨), 실험·응답·보고서는 조 노트북·태블릿.' }
            ],
            theory: [
                { kind: 'ask', min: 4, title: '💡 빛도 알갱이일까?', key: 'pk-photon',
                    body: '<p>빛은 <b>광자</b>라는 에너지 알갱이임.</p><p class="formula">E = hf = hc / λ</p><p>💬 말로: 진동수가 크면 에너지도 큼.</p>',
                    ask: '빨강 광자와 파랑 광자, 에너지가 큰 쪽은?',
                    reveal: '<p><b>파랑</b> — 파장이 짧을수록 진동수 f 가 커서 에너지가 큼.</p>',
                    note: 'h = 6.626 × 10⁻³⁴ J·s, c = 3.00 × 10⁸ m/s. 예) 빨강 625 nm ≈ 1.98 eV. 막히면 "λ 가 줄면 f = c/λ 는?"' },
                { kind: 'ask', min: 2, title: '🌈 원자의 전자는 아무 에너지나 가질까?', key: 'pk-level',
                    body: '<p>수소 기체가 내는 빛을 <b>프리즘</b>으로 나누어 봄.</p>',
                    img: SVG_PRISM, revealImg: SVG_LEVELS,
                    ask: '스크린에 보이는 것은 이어진 무지개 띠일까, 몇 가닥의 선일까?',
                    reveal: '<p><b>몇 가닥의 선</b>(선 스펙트럼) — 전자가 띄엄띄엄한 <b>에너지 준위</b>만 가진다는 증거임. 고체에서는 준위가 모여 <b>띠</b>가 됨.</p>',
                    note: '물리학 [12물리03-04](에너지 준위 · 스펙트럼 증거)에서 [12물리03-05](에너지띠)로 넘어가는 장. 풀이를 열면 학생 화면 2. 이론 ② 의 에너지 준위 문단이 열림. 수소의 눈에 보이는 선은 656 nm(빨강) · 486 nm(청록) · 434 nm(파랑) · 410 nm(보라)로, 전자가 3 · 4 · 5 · 6번째 준위에서 2번째 준위로 내려올 때 그 차이만큼의 광자 hf 를 냄 — 다음 장의 LED 도 같은 원리(준위 대신 띠). 분광기와 방전관이 있으면 직접 보여 줌.' },
                { kind: 'concept', min: 4, title: '🪜 LED 속 전자의 두 층',
                    body: '<p>전자가 위층(<b>전도띠</b>)에서 아래층(<b>원자가띠</b>)으로 떨어지며 광자 하나를 냄.</p><p class="formula">hf ≈ E<sub>g</sub></p><p>💬 말로: 두 층 사이(띠 간격)가 빛의 색을 정함.</p>',
                    img: SVG_BANDS,
                    note: '물리학 [12물리03-05]: 띠 간격이 없으면 도체, 작으면 반도체(규소 약 1.1 eV), 아주 크면 부도체(다이아몬드 약 5.5 eV). LED 는 p형·n형 반도체를 붙인 p–n 접합. 순방향 전압을 걸면 전자와 양공이 만나 빛을 냄. 색마다 반도체 재료가 달라 띠 간격이 다름(광자 에너지: 빨강 약 2.0 eV, 파랑 약 2.6 eV).' },
                { kind: 'ask', min: 5, title: '⚡ 전자를 위층에 올리려면?', key: 'pk-v0',
                    body: '<p>전자가 전압 V 를 지나면 에너지 <b>eV</b> 를 얻음.</p>',
                    ask: '빛이 나려면 LED 에 거는 전압은 적어도 얼마여야 할까?',
                    reveal: '<p class="formula">eV₀ ≈ hf</p><p>💬 말로: 진동수가 큰 빛일수록 <b>문턱 전압 V₀</b> 가 큼.</p>',
                    note: 'e = 1.602 × 10⁻¹⁹ C. 처음 "먼저 보기" 결과(빨강이 먼저)와 잇기.' },
                { kind: 'concept', min: 4, title: '📈 그래프 기울기 = h / e',
                    body: '<p class="formula">V₀ = (h / e) · f</p><p>💬 말로: 여러 색의 (f, V₀) 를 찍으면 직선, <b>기울기 × e = h</b>.</p>',
                    note: '이론대로라면 절편은 0. 실제 절편은 4차시 결론에서 다시 물음(여기서 답하지 않음).' },
                { kind: 'ask', min: 4, title: '📏 V₀ 는 어떻게 정할까?', key: 'pk-rule',
                    img: SVG_IV,
                    ask: '"켜졌다"를 눈으로 보기와 멀티미터 숫자로 정하기, 사람마다 덜 다른 쪽은?',
                    reveal: '<p><b>숫자(전류 기준)</b> — 전류가 직선으로 느는 부분을 0 까지 연장. 눈(빛 기준)은 비교 실험.</p>',
                    note: '사람 눈은 초록에 민감하고 빨강·파랑에 둔함. 이 내용은 4차시 두 기준 비교 물음의 실마리라 지금은 말하지 않아도 됨.' }
            ],

            /* ===== 2차시: 3 준비물 · 4 과정 · 측정 시작 ===== */
            materials: [
                { kind: 'safety', min: 3, title: '🦺 안전 약속',
                    body: '<ul><li>LED 긴 다리가 <b>+</b></li><li>멀티미터는 <b>V · Ω</b> 만</li><li>LED 를 오래 켜 두지 않기</li><li>끝나면 <b>건전지 먼저</b> 빼기</li></ul>',
                    note: '다이얼을 A·mA 에 둔 채 탐침을 대면 퓨즈가 끊어짐. LED 가 뜨거워지면 문턱 전압이 바뀜.' },
                { kind: 'ask', min: 3, title: '🧱 고정 저항은 왜 넣을까?', key: 'pk-res',
                    ask: '고정 저항 없이 손잡이를 끝까지 돌리면 LED 는 어떻게 될까?',
                    reveal: '<p>전류가 너무 커져 <b>망가질 수 있음</b>. 고정 저항이 막고, I = V<sub>R</sub> ÷ R 로 전류도 구하기.</p>',
                    note: '330 Ω 이면 4.5 V 에서 끝까지 돌려도 약 10 mA 아래. 고정 저항의 실제 값(예 327 Ω)을 먼저 재서 5. 데이터에 넣게 하기.' },
                { kind: 'how', min: 2, title: '🧰 조마다 준비물',
                    img: SVG_LEDS,
                    body: '<p>LED 다섯 색 · 가변저항 10 kΩ · 고정 저항 330 Ω · 건전지 4.5 V · 멀티미터 2대 · 브레드보드</p>',
                    note: '초록 LED 는 종류에 따라 파장이 다름(밝은 초록 520~530 nm, 연두 565~570 nm). 데이터시트 값이 있으면 3. 준비물 표의 파장을 고치게 하기.' }
            ],
            procedure: [
                { kind: 'vars', min: 4, title: '⚖️ 한 가지만 바꾸기', mode: 'phone', key: 'vars-card',
                    vars: {
                        change: 'LED 색 (빛의 진동수 f)',
                        keep: ['건전지 · 가변저항 · 고정 저항', 'V₀ 정하는 방법 (전류 기준)', 'LED 를 켜 둔 시간 (온도)'],
                        measure: '문턱 전압 V₀',
                        predict: '진동수가 큰 LED 일수록 V₀ 는?'
                    },
                    note: '학생 노트북 4. 과정 맨 위 변인 카드에서 바꿀 것과 예상 방향을 고르게 함. 비워 두고 다음 단계로 가면 화면에 \'🔮 변인 카드 [지금 채우기]\' 알림이 뜸(막지는 않음).' },
                { kind: 'how', min: 3, title: '🔌 회로 꾸미기', key: 'pk-circuit', mode: 'phone',
                    img: SVG_CIRCUIT,
                    body: '<p>가변저항으로 <b>0 V 부터</b> 올리기. 멀티미터 ① LED 전압, ② 저항 전압.</p>',
                    note: '자세한 줄 번호는 학생 화면 4. 과정 ③ 회로 그림. 탐침은 점퍼선을 세운 \'측정용 기둥\'에 댐. 블루투스 전류 센서(INA219·INA226)가 있으면 멀티미터 대신.' },
                { kind: 'how', min: 2, title: '👥 두 사람 역할',
                    body: '<ul><li><b>A</b> — 손잡이 돌리기 · 노트북에 값 넣기</li><li><b>B</b> — 탐침 대고 값 읽어 주기</li></ul><p>LED 를 바꿀 때 역할도 바꾸기.</p>' },
                { kind: 'ask', min: 3, title: '🔍 어디를 촘촘히 잴까?', key: 'my-pk-dense', mode: 'phone',
                    body: '<p>V<sub>LED</sub> 가 0.1 V 오를 때마다 기록하기.</p>',
                    ask: '② 저항 전압이 0 에서 커지기 시작하면?',
                    resp: { type: 'pick', choices: ['0.1 V 간격 그대로', '0.02~0.05 V 로 촘촘히', '바로 멈춘다'], answer: 1 },
                    reveal: '<p><b>촘촘히</b> — 직선을 잘 그으려면 1 mA 넘는 점이 <b>4개 이상</b> 필요함.</p>',
                    note: '전류가 약 8 mA 가 되거나 손잡이 끝에 닿으면 멈춤. 남은 시간에 첫 LED(빨강)를 재게 하기.' }
            ],

            /* ===== 2차시 끝 → 3차시: 5 데이터 (첫 장 = 이제 재요, 다음 장부터 3차시) · 6 결과 ===== */
            data: [
                { kind: 'how', min: 2, title: '💻 이제 노트북·태블릿으로 재기', mode: 'phone',
                    body: '<p>5. 데이터 → ⚡ 전류 기준 → LED 고르기 → 값 넣기. 그래프는 저절로 그려짐.</p>',
                    note: '2차시 끝: 이 장에서 5. 데이터를 열고 측정 시간(약 20분) — 3차시는 다음 장부터. 3차시로 넘어가기 전에 진행 상황(📋)에서 조별 점 수를 확인하기.' },
                { kind: 'how', min: 2, title: '🔁 LED 바꾸기', mode: 'phone',
                    body: '<p>손잡이를 <b>0 V 로</b> 되돌리고 → 바꿔 꽂고(긴 다리 +) → 다섯 색 모두 같은 방법으로.</p>',
                    note: '빛 기준 비교 실험(선택)은 다섯 색이 끝난 조만: 검은 종이 통을 씌우고 처음 희미한 빛이 보일 때의 LED 전압, 3번 이상.' },
                { kind: 'ask', min: 4, title: '📉 I–V 그래프 읽기', key: 'pk-line',
                    img: SVG_IV,
                    ask: '직선 부분을 전류 0 까지 연장하면, 그 전압은 무엇일까?',
                    reveal: '<p>그 전압이 그 색의 <b>문턱 전압 V₀</b>. 연장은 페이지가 계산해 줌.</p>',
                    note: '계산한 V₀ 는 다음 단계 6. 결과의 표 1 에 저절로 들어감. 점이 적거나 직선 부분이 짧으면 V₀ 의 오차가 커짐. 그런 조는 문턱 근처를 더 재게 하기.' },
                { kind: 'how', min: 2, title: '👥 같은 조끼리 모으기', key: 'pk-group', mode: 'phone',
                    body: '<p>잰 값은 저절로 선생님께 가고, 같은 조의 다른 화면에도 합쳐짐. 값이 모였는지 확인하기.</p>',
                    note: '수업 QR 로 들어와 조·번호를 고른 화면에서 ✅ 기록하면 3초쯤 뒤 저절로 보냄(5. 데이터 위쪽에 ‘✅ 선생님께 보냄’). ‘⚠ 아직 선생님께 못 보냄’ 이 보이면 그 옆의 📤 보내기를 누르게 함. 조별 결과는 진행 상황(📋)·🧩 모아 보기에서.' }
            ],
            result: [
                { kind: 'ask', min: 3, title: '📈 V₀–f 그래프의 모양', key: 'my-pk-graph', mode: 'phone',
                    body: '<p>6. 결과의 그래프 1 을 보기.</p>',
                    ask: '우리 조의 점들은 어떻게 놓였나?',
                    resp: { type: 'pick', choices: ['오른쪽 위로 올라가는 직선', '오른쪽 아래로 내려감', '흩어져 모양이 없음'], answer: 0 },
                    reveal: '<p><b>오른쪽 위로 직선</b> — 진동수가 클수록 V₀ 가 큼. 예상(변인 카드)과 같았나?</p>',
                    note: '"흩어짐" 조가 있으면 그 조의 I–V 그래프를 함께 보며 어느 색이 벗어났는지 찾음(초록 LED 파장 값이 흔한 원인).' },
                { kind: 'concept', min: 3, title: '📐 최소제곱 직선',
                    body: '<p>모든 점에서 <b>세로 거리 제곱의 합이 가장 작은</b> 직선. 기울기 a × e = <b>h</b>.</p>',
                    note: '계산 과정은 학생 화면 6. 결과 \'🧮 최소제곱법 계산 과정\'. 2. 이론 ⑥ 의 식과 같음.' },
                { kind: 'ask', min: 4, title: '🔢 조별 h 모으기', key: 'my-pk-h', mode: 'phone',
                    ask: '우리 조가 구한 h 는? (× 10⁻³⁴ J·s, 예: 5.9)',
                    resp: { type: 'text' },
                    reveal: '<p>기준값 <b>6.626 × 10⁻³⁴ J·s</b>. 조마다 왜 다를까? 4차시에 까닭을 찾기.</p>',
                    note: '숫자가 모이면 가장 큰 값·작은 값 조에 "어느 색이 직선에서 벗어났나?" 를 물어 보기. 답은 4차시 오차 원인으로 이어짐.' },
                { kind: 'ask', min: 2, title: '📜 과학사 속의 h',
                    flow: [{ n: '1900', img: SVG_HOT, t: '플랑크<br>에너지는 hf 씩' }, { n: '1905', img: SVG_PHOTO, t: '아인슈타인<br>빛은 알갱이' }, { n: '1916', img: SVG_SLOPE, t: '밀리컨<br>기울기로 h 측정' }],
                    ask: '밀리컨은 아인슈타인의 식이 틀렸다고 보고 약 10년 동안 쟀음. 결과는?',
                    reveal: '<p>식과 <b>정확히 맞았음</b>. 그가 구한 h 의 오차율은 약 1 % — 우리 조의 오차율과 견주기.</p>',
                    note: '과학탐구실험1 [10과탐1-01-01] · [10과탐1-01-02](과학사의 결정적 실험 · 과학의 본성)와 잇는 장. 1900 플랑크: 달아오른 물체가 내는 빛을 설명하려고 에너지가 hf 씩만 오간다고 가정함. 1905 아인슈타인: 빛 자체가 에너지 hf 인 알갱이(광자)라고 보고 광전 효과를 설명함. 1916 밀리컨: 광전 효과에서 정지 전압–진동수 그래프의 기울기(h / e)로 h = 6.57 × 10⁻³⁴ J·s 를 구함(기준값 6.626 보다 약 1 % 작음) — 스스로의 예상과 달리 식이 맞았음. 오늘 실험은 같은 식을 거꾸로(전자 → 빛) 써서 같은 직선을 그린 것임. 시간이 모자라면 넘어가도 됨.' }
            ],

            /* ===== 4차시: 7 결론 · 보고서 ===== */
            conclusion: [
                { kind: 'ask', min: 4, title: '🧭 절편은 0 이어야 할까?', key: 'pk-intercept',
                    ask: '이론(eV₀ = hf)대로라면 V₀–f 직선의 절편은 얼마여야 할까?',
                    reveal: '<p><b>0</b> — 원점을 지나야 함. 우리 절편이 0 이 아니라면 그 까닭은?</p>',
                    note: '학생 화면 7. 결론 요약에 원점을 지나는 직선으로 구한 h 도 있음. 두 값 중 어느 쪽이 기준값에 가까운지 견주게 하기.' },
                { kind: 'ask', min: 4, title: '🔍 가장 큰 오차 원인은?', key: 'my-pk-cause', mode: 'phone',
                    ask: '우리 조 결과에 가장 크게 영향을 준 것은?',
                    resp: { type: 'pick', choices: ['LED 빛의 파장이 퍼져 있음', '색마다 반도체 재료가 다름', '멀티미터 자릿수·작은 전압 읽기', '두 값을 같은 순간에 못 읽음'], answer: -1 },
                    reveal: '<p>정답은 하나가 아님. <b>우리 데이터의 어느 점</b>이 그 까닭을 보여 주나?</p>',
                    note: '고른 까닭을 데이터로 뒷받침하게 하기: 예) 초록·파랑 점만 직선에서 벗어남 → 반도체 재료 차이.' },
                { kind: 'ask', min: 3, title: '👁 두 기준 견주기', key: 'pk-compare',
                    ask: '전류 기준과 빛 기준, 어느 쪽 h 가 기준값에 더 가까울까? 왜?',
                    reveal: '<p>보통 <b>전류 기준</b>. 눈은 초록에 민감하고 빨강·파랑에 둔해 사람마다 다름.</p>',
                    note: '빛 기준을 잰 조가 없으면 이 장은 넘어가도 됨.' },
                { kind: 'how', min: 3, title: '✍️ 보고서 쓰기', key: 'pk-report', mode: 'phone',
                    body: '<ul><li><b>주장</b> — h 값 · 단위 · 오차율</li><li><b>증거</b> — 표 1 · 그래프 1</li><li><b>추론</b> — 광자 · 띠 간격</li></ul>',
                    note: '학생 노트북 7. 결론의 보고서 쓰기(🤖 AI 피드백은 교사 화면 ⚙ 설정 → 보고서 AI 를 켜 둔 동안). 남은 시간 약 30분.' }
            ]
        }
    };
    /* 화면 채움(docs/ui-rules.md): 글 · 그림을 넘치지 않는 데까지 이 배수 안에서 키움(js/lesson-slides.js fit). 선생님이 더한 새 장도 같은 값(lesson.grow) */
    var GROW = 2;
    lesson.grow = GROW;
    Object.keys(lesson.stages).forEach(function (k) { lesson.stages[k].forEach(function (s) { s.grow = GROW; }); });
    return { key: 'planck', lesson: lesson };
});
