/* 🎬 발표 보기 설명 화면 — 발포비타민 필름통 로켓 (가족 행사, 초3~중2 + 부모님)
   형식은 js/lesson-slides.js 맨 위. 개념 문장은 js/film-rocket-math.js 의 DEF·CONCEPTS·QUIZ 와 같은 말.
   폰에서 먼저 고르는 문제(처음 생각·퀴즈)의 답은 ask → 다음 키에 reveal 로만 보인다.
   key = 폰 화면의 답(📘 정의, js/film-rocket.js 의 data-lesson-answer)과 짝 — 풀이를 열면 폰에서도 보임.
   🧒 쉬운 말은 js/film-rocket-math.js 의 EASY 와 같은 말 (tests/lesson-content.test.cjs 가 확인) */
(function () {
    'use strict';
    var SVG_ROCKET = '<svg viewBox="0 0 200 200" role="img" aria-label="필름통에 물과 발포비타민을 넣고 뚜껑을 닫는 그림">' +
        '<rect x="70" y="40" width="60" height="110" rx="8" fill="#eceff1" stroke="#455a64" stroke-width="4"/>' +
        '<rect x="64" y="146" width="72" height="16" rx="4" fill="#607d8b"/>' +
        '<rect x="74" y="100" width="52" height="46" fill="#90caf9"/>' +
        '<circle cx="90" cy="118" r="5" fill="#fff"/><circle cx="106" cy="108" r="4" fill="#fff"/><circle cx="112" cy="126" r="6" fill="#fff"/><circle cx="96" cy="88" r="5" fill="#fff" opacity=".8"/><circle cx="108" cy="70" r="6" fill="#fff" opacity=".7"/>' +
        '<rect x="88" y="128" width="24" height="12" rx="3" fill="#ffb74d"/>' +
        '<text x="100" y="190" text-anchor="middle" font-size="16" fill="#455a64">뚜껑 · 물 · 발포비타민</text>' +
        '<path d="M100 32 L100 6 M88 18 L100 6 L112 18" stroke="#e53935" stroke-width="5" fill="none"/></svg>';
    var SVG_PRESSURE = '<svg viewBox="0 0 200 200" role="img" aria-label="통 안의 기체 알갱이가 뚜껑을 미는 그림">' +
        '<rect x="50" y="50" width="100" height="120" rx="8" fill="#e3f2fd" stroke="#455a64" stroke-width="4"/>' +
        '<rect x="44" y="34" width="112" height="18" rx="4" fill="#ffb74d"/>' +
        '<g fill="#1e88e5"><circle cx="75" cy="80" r="7"/><circle cx="110" cy="70" r="7"/><circle cx="130" cy="100" r="7"/><circle cx="90" cy="110" r="7"/><circle cx="70" cy="140" r="7"/><circle cx="120" cy="140" r="7"/><circle cx="100" cy="90" r="7"/></g>' +
        '<g stroke="#e53935" stroke-width="4"><path d="M75 70 L75 56 M69 62 L75 56 L81 62"/><path d="M110 60 L110 56"/><path d="M125 64 L125 56 M119 62 L125 56 L131 62"/></g></svg>';
    var SVG_ACTION = '<svg viewBox="0 0 200 220" role="img" aria-label="기체가 뚜껑과 소주컵을 위로 밀면(작용), 필름통은 같은 크기의 힘으로 바닥 쪽으로 밀리는(반작용) 그림">' +
        '<rect x="64" y="142" width="72" height="62" rx="6" fill="#eceff1" stroke="#455a64" stroke-width="3"/>' +
        '<rect x="68" y="176" width="64" height="24" fill="#90caf9"/>' +
        '<rect x="60" y="114" width="80" height="12" rx="3" fill="#ffb74d"/>' +
        '<path d="M68 106 L74 44 L126 44 L132 106 Z" fill="#ef6c00" stroke="#455a64" stroke-width="3"/>' +
        '<path d="M74 44 L100 10 L126 44 Z" fill="#c62828"/>' +
        '<g fill="#42a5f5"><circle cx="88" cy="134" r="5"/><circle cx="102" cy="128" r="6"/><circle cx="114" cy="136" r="5"/></g>' +
        '<path d="M164 110 L164 34 M152 48 L164 34 L176 48" stroke="#2e7d32" stroke-width="6" fill="none"/><text x="164" y="130" text-anchor="middle" font-size="13" fill="#2e7d32">컵 ↑ (힘)</text>' +
        '<path d="M36 146 L36 202 M24 188 L36 202 L48 188" stroke="#1565c0" stroke-width="6" fill="none"/><text x="36" y="136" text-anchor="middle" font-size="13" fill="#1565c0">통 ↓ (반작용)</text></svg>';

    /* '이렇게 재요'·'이렇게 찍고 재요' (2026-11-27 선생님 '직관적이지 않음' → 초3 가족이 프로젝터로 한눈에: 글 목록 대신 큰 그림, 낱말 최소,
       녹화/초시계는 작은 보조 줄, 예측은 '우리 팀 실험 계획' 장에서 이미 물어서 뺌). 선생님이 고른 것: 1차시 = 그림 카드 3칸, 2차시 = 장면 그림 하나 */
    var CAN = function (x, lbl, fill) {   // 작은 필름통 (x: 왼쪽, lbl: ①/②)
        return '<g transform="translate(' + x + ' 0)"><rect x="0" y="28" width="34" height="52" rx="5" fill="#eceff1" stroke="#455a64" stroke-width="3"/>' +
            '<rect x="-3" y="20" width="40" height="10" rx="3" fill="#ffb74d"/><rect x="3" y="52" width="28" height="26" fill="' + fill + '"/>' +
            '</g>';
    };
    var SW = function (x, y) { return '<g transform="translate(' + x + ' ' + y + ')"><circle cx="0" cy="0" r="11" fill="#fff" stroke="#455a64" stroke-width="3"/><path d="M0 0 L0 -7 M0 0 L5 3" stroke="#e53935" stroke-width="2.5"/><rect x="-3" y="-17" width="6" height="5" fill="#455a64"/></g>'; };
    // ① 한 번 · ② 한 번 (2026-12-06 선생님 '평균내는 과정은 생략하고 목표만 성취하도록')
    var SVG_SAME3 = '<svg viewBox="0 10 150 85" role="img" aria-label="① 필름통을 한 번 재는 그림">' + CAN(10, '①', '#90caf9') + SW(100, 46) +
        '<text x="100" y="82" text-anchor="middle" font-size="14" font-weight="700" fill="#1565c0">한 번</text></svg>';
    var SVG_CHG3 = '<svg viewBox="0 10 150 85" role="img" aria-label="하나만 바꾼 ② 필름통을 한 번 재는 그림">' + CAN(10, '②', '#ef9a9a') + SW(100, 46) +
        '<text x="100" y="82" text-anchor="middle" font-size="14" font-weight="700" fill="#c62828">한 번</text></svg>';
    var SVG_BARS = '<svg viewBox="0 0 150 110" role="img" aria-label="① 결과와 ② 결과를 견주는 막대 그림"><rect x="10" y="100" width="130" height="3" fill="#90a4ae"/>' +
        '<rect x="30" y="40" width="34" height="60" rx="3" fill="#90caf9"/><rect x="86" y="60" width="34" height="40" rx="3" fill="#ef9a9a"/>' +
        '<text x="47" y="32" text-anchor="middle" font-size="15" font-weight="700" fill="#1565c0">①</text><text x="103" y="52" text-anchor="middle" font-size="15" font-weight="700" fill="#c62828">②</text>' +
        '<text x="75" y="20" text-anchor="middle" font-size="18" font-weight="700" fill="#455a64">↔</text></svg>';
    var AVG = '<p class="ls-aside">⏱ 초시계 또는 🎥 녹화(‘펑’ 장면 고르기) · 어느 쪽이 더 빨리 열렸나요? → 🎯 목표 시간 도전</p>';
    // 1차시: 그림 카드 3칸 흐름 (① 한 번 → ② 하나만 바꿔 한 번 → 견주기)
    var HOW_T1 = { flow: [{ n: '①', img: SVG_SAME3, t: '<b>①</b> 로<br>한 번 재요' }, { n: '②', img: SVG_CHG3, t: '하나만 바꿔 <b>②</b> 로<br>한 번 재요' }, { n: '📊', img: SVG_BARS, t: '<b>① ↔ ②</b><br>견줘요' }], body: AVG };
    var KID = function (x, h) {   // 아이 (발끝 y=150, 키 h)
        var top = 150 - h;
        return '<circle cx="' + x + '" cy="' + (top + 10) + '" r="10" fill="#ffcc80"/><rect x="' + (x - 9) + '" y="' + (top + 20) + '" width="18" height="' + (h * 0.42) + '" rx="6" fill="#42a5f5"/>' +
            '<rect x="' + (x - 7) + '" y="' + (top + 20 + h * 0.42) + '" width="6" height="' + (h - 20 - h * 0.42) + '" fill="#1e88e5"/><rect x="' + (x + 1) + '" y="' + (top + 20 + h * 0.42) + '" width="6" height="' + (h - 20 - h * 0.42) + '" fill="#1e88e5"/>';
    };
    var SVG_SCENE2 = '<svg viewBox="0 0 420 222" role="img" aria-label="아이가 발사대 옆에 서고, 부모님이 2~3 m 떨어져 세로로 찍고, 가장 높은 장면에서 발끝·정수리·로켓 꼭대기를 누르는 그림">' +
        '<rect x="0" y="180" width="420" height="5" fill="#90a4ae"/>' +
        '<rect x="70" y="168" width="26" height="12" fill="#607d8b"/><path d="M83 165 Q90 100 96 50" stroke="#ffb74d" stroke-width="3" stroke-dasharray="6 5" fill="none"/>' +
        '<rect x="90" y="30" width="12" height="40" rx="3" fill="#ef6c00"/><path d="M90 30 L96 16 L102 30 Z" fill="#c62828"/>' +
        '<g transform="translate(60 30)">' + KID(78, 80) + '</g>' +
        '<g font-size="15" font-weight="700"><circle cx="138" cy="180" r="11" fill="#43a047"/><text x="138" y="185" text-anchor="middle" fill="#fff">1</text>' +
        '<circle cx="138" cy="100" r="11" fill="#1e88e5"/><text x="138" y="105" text-anchor="middle" fill="#fff">2</text>' +
        '<circle cx="96" cy="16" r="11" fill="#e53935"/><text x="96" y="21" text-anchor="middle" fill="#fff">3</text></g>' +
        '<circle cx="348" cy="88" r="13" fill="#ffcc80"/><rect x="336" y="101" width="24" height="54" rx="7" fill="#7e57c2"/><rect x="338" y="155" width="8" height="25" fill="#5e35b1"/><rect x="350" y="155" width="8" height="25" fill="#5e35b1"/>' +
        '<rect x="312" y="90" width="16" height="28" rx="3" fill="#263238"/><rect x="314" y="93" width="12" height="20" fill="#80deea"/>' +
        '<path d="M312 104 L150 40 M312 104 L150 182" stroke="#b0bec5" stroke-width="2" stroke-dasharray="4 4"/>' +
        '<path d="M150 214 L330 214" stroke="#455a64" stroke-width="2.5"/><path d="M150 208 L150 220 M330 208 L330 220" stroke="#455a64" stroke-width="2.5"/>' +
        '<text x="240" y="205" text-anchor="middle" font-size="16" font-weight="700" fill="#455a64">2~3 m · 폰은 세로로</text></svg>';
    var PCT = '<p class="ls-aside">🚀 ① 로 한 발 → ② 로 한 발 → 어느 쪽이 더 높이? → 🎯 도전</p>' +
        '<p class="ls-aside">📏 자 대신 <b>발사대와 같은 거리에 선 아이 키</b>와 견줘요 · 녹화가 안 되면 눈으로 높다·비슷·낮다</p>' +
        '<p class="ls-easy">🧒 쉬운 말 · % = 아이 키를 100 으로 볼 때 얼마만큼인지 · 정수리 = 머리 꼭대기</p>';
    // 2차시: 장면 그림 하나 (아이·로켓·찍는 부모님·2~3 m·세 점)
    var HOW_T2 = { flow: [{ img: SVG_SCENE2 }],
        body: '<p class="ls-bigq"><span class="ls-dot g">1</span> 발끝 <span class="ls-dot b">2</span> 정수리 <span class="ls-dot r">3</span> 로켓 꼭대기 → <b>아이 키의 ○%</b></p>' + PCT };

    // 🛠 로켓 만들기 (일회용 소주컵 2겹 + 사이에 완두콩 크기 점토 + 날개·앞코 → 뚜껑 위로 세운 필름통 위에 씌움)
    var BODY = function (extra) {   // 뒤집은 소주컵 2겹 로켓 몸체
        return '<svg viewBox="0 0 120 140" role="img" aria-label="' + extra.label + '"><rect x="0" y="132" width="120" height="4" fill="#90a4ae"/>' +
            '<path d="M36 126 L44 50 L76 50 L84 126 Z" fill="' + extra.fill + '" stroke="#455a64" stroke-width="3"/>' +
            '<path d="M42 126 L48 64 L72 64 L78 126 Z" fill="#eceff1" stroke="#78909c" stroke-width="2" stroke-dasharray="4 3"/>' +
            (extra.more || '') + '</svg>';
    };
    var FINS = '<path d="M40 94 L20 126 L38 122 Z" fill="#43a047"/><path d="M80 94 L100 126 L82 122 Z" fill="#43a047"/><path d="M58 100 L60 126 L62 100 Z" fill="#2e7d32"/>';
    var NOSE = '<path d="M44 50 L60 16 L76 50 Z" fill="#e53935"/>';
    var CLAY = '<ellipse cx="60" cy="57" rx="10" ry="5" fill="#8d6e63"/><text x="96" y="60" font-size="13" fill="#5d4037">+?</text>';
    var SVG_B1 = BODY({ label: '일회용 소주컵 두 개를 겹쳐 로켓 몸체를 만든 그림', fill: '#fff3e0', more: '<text x="60" y="98" text-anchor="middle" font-size="12" fill="#6d4c41">컵 2겹</text>' });
    var SVG_B2 = BODY({ label: '바깥 소주컵 아래에 날개 세 장을 붙인 그림', fill: '#fff3e0', more: FINS });
    var SVG_B3 = BODY({ label: '바깥 소주컵 위에 원뿔 앞코를 씌운 그림', fill: '#fff3e0', more: FINS + NOSE });
    var SVG_B4 = BODY({ label: '두 컵 사이 정중앙에 완두콩 크기 점토를 넣어 질량을 맞추는 그림', fill: '#fff3e0', more: FINS + NOSE + CLAY });
    var BUILD = { flow: [{ n: '1', img: SVG_B1, t: '소주컵<br>2겹' }, { n: '2', img: SVG_B2, t: '날개<br>3장' }, { n: '3', img: SVG_B3, t: '뾰족한<br>앞코' }, { n: '4', img: SVG_B4, t: '사이에<br>점토' }],
        body: '<p class="ls-aside">🧰 필름통(뚜껑 위로 · 쟁반 고정) · 소주컵 2개 · 색지 · 가위 · 마스킹테이프 · 점토 (처음엔 0개)</p><p>🎨 꾸미기는 집에 가서 해요 — 오늘은 날게 하는 것만!</p>' };

    // '펑' 장면 (2026-11-21 비계 4): 물음 그림은 기체가 조금 있는 닫힌 통만, 풀이 그림은 세 칸 (조금 → 많이 + 미는 화살표 → 펑)
    var SVG_POP_ASK = '<svg viewBox="0 0 200 200" role="img" aria-label="뚜껑이 닫힌 필름통 안에 기체 알갱이가 조금 있는 그림">' +
        '<rect x="55" y="50" width="90" height="120" rx="8" fill="#e3f2fd" stroke="#455a64" stroke-width="4"/>' +
        '<rect x="48" y="34" width="104" height="18" rx="4" fill="#ffb74d"/>' +
        '<g fill="#1e88e5"><circle cx="80" cy="120" r="7"/><circle cx="115" cy="135" r="7"/><circle cx="100" cy="95" r="7"/></g>' +
        '<text x="100" y="192" text-anchor="middle" font-size="16" fill="#455a64">뚜껑은 꽉 끼워져 있어요</text></svg>';
    var SVG_POP = '<svg viewBox="0 0 300 200" role="img" aria-label="기체가 조금 있을 때, 많이 쌓여 뚜껑을 세게 밀 때, 뚜껑이 펑 열릴 때 세 장면">' +
        '<g><rect x="10" y="70" width="70" height="100" rx="6" fill="#e3f2fd" stroke="#455a64" stroke-width="3"/><rect x="5" y="58" width="80" height="14" rx="3" fill="#ffb74d"/>' +
        '<g fill="#1e88e5"><circle cx="30" cy="140" r="6"/><circle cx="60" cy="150" r="6"/><circle cx="45" cy="115" r="6"/></g>' +
        '<g stroke="#e53935" stroke-width="3"><path d="M45 104 L45 80"/></g><text x="45" y="192" text-anchor="middle" font-size="14" fill="#455a64">① 조금</text></g>' +
        '<g><rect x="115" y="70" width="70" height="100" rx="6" fill="#e3f2fd" stroke="#455a64" stroke-width="3"/><rect x="110" y="58" width="80" height="14" rx="3" fill="#ffb74d"/>' +
        '<g fill="#1e88e5"><circle cx="130" cy="90" r="6"/><circle cx="150" cy="85" r="6"/><circle cx="170" cy="92" r="6"/><circle cx="135" cy="115" r="6"/><circle cx="160" cy="112" r="6"/><circle cx="140" cy="140" r="6"/><circle cx="168" cy="138" r="6"/><circle cx="150" cy="160" r="6"/></g>' +
        '<g stroke="#e53935" stroke-width="4"><path d="M128 78 L128 62 M122 68 L128 62 L134 68"/><path d="M150 76 L150 60 M144 66 L150 60 L156 66"/><path d="M172 78 L172 62 M166 68 L172 62 L178 68"/></g>' +
        '<text x="150" y="192" text-anchor="middle" font-size="14" fill="#455a64">② 많이 → 세게 밀어요</text></g>' +
        '<g><rect x="220" y="70" width="70" height="100" rx="6" fill="#e3f2fd" stroke="#455a64" stroke-width="3"/><rect x="222" y="12" width="80" height="14" rx="3" fill="#ffb74d" transform="rotate(-18 262 19)"/>' +
        '<g fill="#1e88e5"><circle cx="240" cy="55" r="6"/><circle cx="262" cy="40" r="6"/><circle cx="280" cy="58" r="6"/><circle cx="250" cy="120" r="6"/><circle cx="272" cy="140" r="6"/></g>' +
        '<text x="255" y="192" text-anchor="middle" font-size="14" fill="#c62828">③ 펑!</text></g></svg>';

    // 공통 부품(js/lesson-slides.js)보다 먼저 불려도 되게: 없으면 대기열에 넣어 두고 부품이 가져감
    var LC = (typeof window !== 'undefined' && window.LessonContent) || (typeof LessonContent !== 'undefined' ? LessonContent : null);
    if (!LC) LC = window.LessonContent = { _wait: {}, add: function (k, d) { this._wait[k] = d; return d; } };
    /* ⏱ 차시 시간표 (2026-12-06 선생님 '시간에 맞춰서 분량을 줄여 / 평균내는 과정은 생략하고 목표만 성취하도록', 고른 범위 '①→② 한 번씩 보고 도전')
       장마다 min = 계획 분. 측정·도전 분은 최종 가상 수업 시간 모형(docs/virtual-class/scenario/film-rocket-final.md 3장)의 가장 느린 팀(초3·폰 서툰 팀)에 맞춤:
         1차시 33분 = 들어가기 11 (입장 3 · 처음 생각 힘·가속도·압력 한 장씩 2·2·2 · 핵심 개념 2) + 펑 3 · 안전 1 · 계획 🔮 4 · 📱 재기 9 (안전 + ① 한 번 + ② 한 번 ≈ 6~9분) · 🎯 도전 5
         2차시 45분 = 🛠 만들기 10 (날게 하는 것만 — 몸통·날개·앞코·점토, 🎨 꾸미기는 집에서 하는 나중 과제) · 날개·앞코 2 · 솟고·질량 3 · 안전 1 · 계획 🔮 4 · 📱 쏘기 9 (① 한 발 + ② 한 발 ≈ 6~8분) · 🎯 도전 7 (맞출 때까지, 한 발 3~4분 → 두 번) · 처음·지금 생각 4 · 정리 문장 3 · 결과 카드 2
         (2026-12-06 최종 2회 판정 film-rocket-final2-verdict.md: 2회 실제 2차시 49분 = 만들기 14.8·도전 2 4.8(실패 팀 다시 못 함) → 꾸미기를 빼 만들기 10, 도전 2 7분. 만들기를 1차시로 옮기지는 않음 — 선생님 결정)
         두 차시 합 78분 → 90분 수업에 여유 12분 (초3·폰 서툰 팀, 늦게 온 팀, 풀이 이야기)
       (2026-12-09 행사 뒤로 미룬 것: 처음 생각 세 장(힘·가속도·압력 각 3분)을 한 장 5분으로 → 1차시 4분 줄임,
        처음·지금 생각 3 → 4분 (최종 판정 1회 6-2 권장 '⑲ 4분, 오개념 확인 한 마디 포함' — 2차시 45분 안))
       같은 조건 반복·평균·흔들림 장('같은 조건인데 시간이 달라요!')은 뺌 — 시험 tests/film-rocket-short-ui.test.cjs 가 합을 확인 */
    LC.add('rocket', {
        title: '발포비타민 필름통 로켓',
        stages: {
            // 1 들어가기 (처음 생각 → 풀이 열기로 하나씩 수업 → 힘·가속도·압력 과학적 정의 한눈에 정리)
            think: [
                { kind: 'why', min: 3, title: '오늘은 필름통 로켓을 쏘아 올려요 🚀',
                  body: '<p><b>1차시</b> ⏱ 뚜껑이 열리는 <b>시간</b> · <b>2차시</b> 🚀 로켓 만들고 <b>높이</b></p><p>📱 팀 이름으로 들어와 <b>처음 생각</b>을 골라요 (점수 없어요)</p>' +
                        '<p class="ls-easy">🧒 쉬운 말 · 1차시 = 첫 번째 시간</p>',
                  img: SVG_ROCKET,
                  note: '가족마다 폰 1대로 팀 이름을 정하고 들어오게 하세요(아래 띠의 📱 QR). 세 가지 말(힘·가속도·압력)의 처음 생각을 한 장에 하나씩 고르고 풀이로 과학적 정의를 배우고, 끝에 같은 문제를 다시 풀어 생각이 바뀐 것(✨)을 봐요.' },
                // 처음 생각: 장 하나에 물음 하나 (2026-12-11 선생님 "질문 하나에 답 하나로 진행해" — 2026-12-09 에 한 장으로 합쳤던 것을 되돌림)
                //  장마다 폰도 그 물음 하나만, 막대도 그 물음만 (js/film-rocket.js followTarget0 · js/class-teacher-answers.js)
                { kind: 'ask', min: 2, title: '‘힘’은 무엇일까요?', key: 'force', mode: 'phone',
                  body: '<p>멈춰 있던 공을 <b>발로 차면</b> 어떻게 되나요? 찰흙을 <b>손으로 누르면</b>?</p>',
                  ask: '📱 내 생각은? (점수 없음)',
                  reveal: '<p><b>힘</b> = 물체의 <b>모양</b>이나 <b>운동 상태</b>를 바꾸는 원인</p><p>공은 움직이기 시작했고(운동 상태), 찰흙은 모양이 바뀌었어요.</p><p class="ls-easy">🧒 쉬운 말 · 원인 = 왜 그렇게 됐는지의 까닭 · 운동 상태 = 움직이는 빠르기와 방향</p>',
                  note: '폰에서 ‘처음 생각’을 먼저 고르게 한 뒤(점수 없음) 넘겨서 풀이를 보여 주세요. “힘이 세다·빠졌다”처럼 물체가 가진 것으로 생각하는 아이가 많아요.' },
                { kind: 'ask', min: 2, title: '‘가속도’는 무엇일까요?', key: 'accel', mode: 'phone',
                  body: '<p>자동차가 <b>시속 100 km 로 곧장 똑같이</b> 달리고 있어요.</p><p class="ls-easy">🧒 쉬운 말 · 시속 = 한 시간 동안 가는 거리</p>',
                  ask: '📱 내 생각은? (점수 없음)',
                  reveal: '<p><b>가속도</b> = 속도가 <b>변하는</b> 정도</p><p>곧장 같은 빠르기로 달리면 가속도는 0. <b>빠르기가 바뀔 때</b> 가속도가 있어요.</p><p class="ls-easy">🧒 쉬운 말 · 가속도 = 빨라지거나 느려지는 정도</p>',
                  note: '“빠를수록 가속도가 크다”는 생각을 바로잡는 장면이에요. 빠르기와 빠르기의 ‘변화’를 나눠 말해 주세요.' },
                { kind: 'ask', min: 2, title: '‘압력’은 무엇일까요?', key: 'pressure', mode: 'phone',
                  body: '<p>같은 힘으로 <b>바늘 끝</b>과 <b>손바닥</b>을 풍선에 눌러요.</p>',
                  ask: '📱 내 생각은? (점수 없음)',
                  reveal: '<p><b>압력</b> = 일정한 <b>넓이</b>에 작용하는 힘</p><p>같은 힘이라도 넓이가 좁은 바늘 끝은 압력이 커서 더 잘 들어가요.</p><p class="ls-easy">🧒 쉬운 말 · 일정한 넓이 = 똑같은 크기의 넓이</p>',
                  note: '“누르는 힘의 크기”와 압력을 헷갈리기 쉬워요. ‘넓이’라는 말을 꼭 짚어 주세요.' },
                // 정리 표 (선생님이 '들어가기에서 수업'하기로 한 장 — 80자 기준에서 뺌)
                { kind: 'concept', min: 2, title: '📘 오늘의 핵심 개념: 힘 · 가속도 · 압력', mode: 'look', summary: true,
                  body: '<table class="ls-defs"><thead><tr><th>개념</th><th>과학적 정의</th><th>🧒 쉬운 말</th></tr></thead><tbody>' +
                        '<tr><th><b>힘</b></th><td>물체의 <b>모양</b>이나 <b>운동 상태</b>를 바꾸는 원인</td><td>원인 = 왜 그렇게 됐는지의 까닭<br>운동 상태 = 움직이는 빠르기와 방향</td></tr>' +
                        '<tr><th><b>가속도</b></th><td>속도가 <b>변하는</b> 정도</td><td>빨라지거나 느려지는 정도</td></tr>' +
                        '<tr><th><b>압력</b></th><td>일정한 <b>넓이</b>에 작용하는 힘</td><td>일정한 넓이 = 똑같은 크기의 넓이</td></tr>' +
                        '</tbody></table>' +
                        '<p>1차시에서는 <b>압력</b>, 2차시에서는 <b>힘과 가속도</b>로 로켓의 비밀을 밝혀 봐요!</p>',
                  note: '들어가기에서 세 가지 과학적 정의(쉬운 말 포함)를 한눈에 정리해 주세요. 다 정리한 뒤 ‘▶ 1차시 열기’로 넘어가면 돼요.' }
            ],
            // 2 1차시 열리는 시간 (22분, 5장 — 들어가기 11분과 합쳐 1차시 33분)
            t1: [
                // '펑' 물음 두 장(기체 발생 + 그 순간)을 하나로 (2026-11-27 분량 조절)
                { kind: 'why', min: 3, title: '뚜껑은 왜 ‘펑’ 하고 열릴까요?', key: 'gas', mode: 'phone',
                  body: '<p>닫힌 필름통에 물 + 발포비타민 → 잠시 뒤 <b>‘펑!’</b></p>',
                  img: SVG_POP_ASK,
                  ask: '통 안에 무엇이 쌓여 뚜껑을 밀까요? 언제 열릴까요?',
                  reveal: '<p><b>이산화 탄소</b>(기체)가 쌓여 <b>압력</b>이 커져요. 미는 힘이 <b>붙잡는 힘보다 커지면</b> ‘펑!’</p><p class="ls-easy">🧒 쉬운 말 · 이산화 탄소 = 발포비타민에서 나오는 거품 속 기체</p>',
                  revealImg: SVG_POP,   // 미는 화살표·펑 = 답 → 풀이 뒤에
                  note: '폰은 ‘기체 발생과 압력’ 퀴즈(팀 점수)예요. 다 푼 것을 띠(⏳)로 확인한 뒤 넘겨 풀이를 보여 주세요. 들어가기의 ‘압력 = 일정한 넓이에 작용하는 힘’을 떠올려 “같은 넓이를 더 세게 민다”와 “붙잡는 힘보다 커지면 열린다”를 이어 말하게 해 보세요.' },
                { kind: 'safety', min: 1, title: '시작하기 전에 꼭 지켜요',
                  body: '<ul><li>🥽 <b>보안경</b>을 써요</li><li>🙅 필름통에서 <b>얼굴을 멀리</b></li><li>🏃 닫고 <b>바로 물러나요</b></li><li>✋ 안 열리면 <b>선생님</b>을 불러요</li></ul>',
                  note: '폰에서도 네 가지를 체크해야 다음으로 넘어가요. 보안경을 쓴 것을 눈으로 확인해 주세요. 안 열린 통은 들여다보거나 흔들지 않게 해 주세요.' },
                // 우리 팀 계획 + 🔮 예측 = 폰 응답 장: 시간 제어를 위해 전원 먼저 '발포비타민 양', 시간 남은 조는 '물의 양' 심화
                { kind: 'ask', min: 4, title: '우리 팀 실험 계획 🔮', key: 'plan-t1', mode: 'phone', opens: ['control'],
                  body: '<p>바꿀 것 <b>하나</b>만 고르고 나머지는 똑같이 🔒</p><p>📱 ① 퀴즈 → ② 우리 계획·예측</p><p class="ls-aside">먼저 <b>발포비타민 양</b> · 시간 남으면 <b>물의 양</b> · 🌡 물 온도는 늘 같게</p>',
                  ask: '① → ② 로 바꾸면 시간이 길어질까요, 짧아질까요? 왜?',
                  reveal: '<p><b>변인 통제</b>: 하나만 바꿔야 결과가 달라진 <b>원인</b>을 알 수 있어요</p><p class="ls-easy">🧒 쉬운 말 · 변인 통제 = 한 가지만 바꾸고 나머지는 똑같이 하기</p>',
                  note: '시간 제어를 위해 먼저 모든 팀이 ‘발포비타민 양’(예: ½ 알 → 1 알)을 바꾸게 하고, 빨리 끝난 팀만 ‘물의 양’을 추가로 바꿔 보게 해 주세요. 필름통은 쟁반 위에 뚜껑이 위로 가게 두고, 물은 5~15 mL로, 매번 뚜껑 테두리 물기를 닦고 끝까지 닫아야 오차가 줄어요.<br>👥 팀 사이 물음: “같은 것을 바꾼 두 팀의 예측이 달라요. 누구 까닭이 더 그럴듯할까요?”' },
                // 📱 측정 장 (2026-11-23 '폰은 응답만'): 이 장을 띄운 동안 팀 폰이 측정 화면 — '이렇게 재요'를 그림 흐름으로 이 장 안에 (2026-11-27)
                { kind: 'how', min: 9, title: '📱 이제 폰으로 재요', key: 'do-t1', mode: 'phone',
                  flow: HOW_T1.flow, body: HOW_T1.body,
                  note: '이 장을 띄워 둔 동안 팀 폰이 1차시 측정 화면이 돼요(안전 → 조건 → 재기 → 결과 비교). 다음 장으로 넘기면 측정 중이 아닌 팀은 👀 대기, 재는 중인 팀은 그 측정을 마친 뒤 바뀌어요. 손으로 누르는 초시계는 늦기 쉬워 녹화가 더 정확하다는 점도 견주어 볼 수 있어요.' },
                // 🎯 도전 장 (2026-11-23 가상 수업 4차): 이 장을 띄운 동안 팀 폰이 1차시 도전 화면
                { kind: 'how', min: 5, title: '🎯 도전: 목표 시간에 맞춰 열기', key: 'ch-t1', mode: 'phone',
                  body: '<p>우리 <b>결과 표</b>를 보고 조건을 골라 목표 시간에 ‘펑!’</p><p>🔁 맞출 때까지 여러 번 해도 돼요</p>',
                  ask: '목표에 가까운 조건은? 압력으로 까닭을 말해요.',
                  note: '목표 시간·허용 오차는 팝업 ‘🔧 선생님용’의 예비 실험 값에서 정해요. 차이가 허용 범위 안이면 성공이에요.' }
            ],
            // 3 2차시 로켓 높이 (36분, 7장 — 정리 9분과 합쳐 2차시 45분)
            t2: [
                // 🛠 로켓 만들기 (일회용 소주컵 2겹 + 사이 정중앙에 완두콩 크기 점토 + 날개·앞코)
                { kind: 'how', min: 10, title: '🛠 로켓을 만들어요', key: 'build', mode: 'phone',
                  flow: BUILD.flow, body: BUILD.body,
                  note: '폰에서 네 단계를 하나씩 체크하고 ‘✅ 다 만들었어요’를 눌러요. 프로젝터에 다 만든 팀 수가 모여요. 일회용 소주컵 2개를 겹치고 바깥 컵에 날개·앞코를 붙여요. 점토는 완두콩 크기(1~2 g)로 작게 뭉쳐 두 컵 사이 정중앙에 넣고 마스킹테이프 2조각으로 벌어지지 않게 고정하면 좌우로 안 쏠려요. 필름통은 뚜껑이 위로 가게 쟁반 바닥에 고정해 두면 물이 거의 안 튑니다. 색지·날개는 미리 잘라 두면 더 빨라요.' },
                { kind: 'ask', min: 2, title: '날개와 앞코는 왜 달까요?', mode: 'look',
                  body: '<p>날아갈 때 <b>공기</b>가 앞을 막아요(<b>공기 저항</b>).</p>',
                  ask: '뾰족한 앞코와 꼬리 날개는 어떤 일을 할까요?',
                  reveal: '<p><b>앞코</b> — 공기를 갈라 <b>공기 저항</b>을 줄여요 · <b>꼬리 날개</b> — <b>똑바로</b> 날게 해요</p><p class="ls-easy">🧒 쉬운 말 · 공기 저항 = 공기가 움직임을 막는 힘</p>',
                  note: '가벼운 소주컵 로켓에서는 날개·앞코가 무거우면 오히려 덜 올라갈 수 있어요. 오늘은 날개·앞코를 똑같이 두고 질량(점토)이나 물의 양으로 높이를 조절해요.' },
                // 쏘는 힘(작용 반작용) + 질량 물음을 하나로: 뚜껑 위 필름통 + 뒤집은 소주컵 로켓
                { kind: 'why', min: 3, title: '로켓은 왜 솟고, 무거우면 어떻게 될까요?', key: 'action', mode: 'phone', opens: ['mass'],
                  body: '<p>필름통 위에 <b>소주컵 로켓</b>을 씌워요 → 뚜껑이 열리면 <b>위로!</b></p>',
                  ask: '기체가 컵을 위로 밀 때, 필름통은 어떻게 될까요? 무거우면?',
                  reveal: '<p>기체가 컵을 <b>위로 밀어</b>(힘→가속도) 솟고, 필름통은 <b>아래로 밀려요</b>(<b>반작용</b>). <b>질량</b>이 크면 <b>가속도가 작아져</b> 덜 올라요.</p><p class="ls-easy">🧒 쉬운 말 · 반작용 = 내가 밀면 나도 반대쪽으로 밀리는 것 · 질량 = 물체에 든 양, 무거울수록 커요</p>',
                  revealImg: SVG_ACTION,   // 컵 ↑ (힘) · 통 ↓ (반작용) = 답 → 풀이 뒤에
                  note: '폰은 ‘작용 반작용’ → ‘질량과 가속도’ 퀴즈(팀 점수)를 차례로 풀어요. 소주컵이 솟는 까닭은 기체가 위로 미는 힘(→ 가속도)이고, 작용 반작용은 짝 힘(컵 ↑ · 필름통 ↓)으로 짚어 주세요. 필름통을 똑바로 세우므로 물이 사방으로 덜 튀고 안전해요.' },
                { kind: 'safety', min: 1, title: '발사 전에 꼭 지켜요',
                  body: '<ul><li>🥽 <b>보안경</b>을 써요</li><li>🙅 로켓 <b>위로 얼굴</b>을 대지 않아요</li><li>🏃 컵을 씌우고 <b>바로 물러나요</b></li><li>✋ 안 날면 <b>선생님</b>을 불러요</li></ul>',
                  note: '안 날아간 로켓에는 다가가지 않게 해 주세요.' },
                { kind: 'ask', min: 4, title: '우리 팀 실험 계획 🔮', key: 'plan-t2', mode: 'phone',
                  body: '<p>바꿀 것 <b>하나</b>만 고르고 나머지는 똑같이 🔒</p><p class="ls-aside">먼저 <b>몸체 질량</b> · 시간 남으면 <b>물의 양</b></p>',
                  ask: '① → ② 로 바꾸면 로켓이 높아질까요, 낮아질까요? 왜?',
                  note: '먼저 모든 팀이 ‘몸체 질량’(두 컵 사이 완두콩 크기 점토 0개 → 2개)를 바꾸고, 시간이 남은 팀만 ‘물의 양’을 추가로 해 보게 하세요. 물이 너무 많으면 통 안 기체 빈 공간이 좁아져 덜 올라가고, 너무 적으면 반응을 다 못해 기체가 부족해 덜 올라가요.<br>👥 팀 사이 물음: “1차시에 물의 양을 바꾼 팀 결과를 보면, 2차시 높이에서는 어떻게 될까요?”' },
                // 📱 측정 장: 2차시 발사·촬영·세 곳 누르기 — '이렇게 찍고 재요'와 '%로 재는 까닭'을 그림 흐름으로 이 장 안에
                { kind: 'how', min: 9, title: '📱 이제 폰으로 쏘아요', key: 'do-t2', mode: 'phone',
                  flow: HOW_T2.flow, body: HOW_T2.body,
                  note: '이 장을 띄워 둔 동안 팀 폰이 2차시 측정 화면이 돼요. 자를 들고 하늘까지 잴 수 없으니, 같은 장면·같은 거리에 있는 아이 키를 기준으로 견줘요. 아이는 발사대에서 옆으로 살짝 떨어지되 카메라와의 거리는 발사대와 같게 서야 안전하고 % 오차도 줄어요. 소주컵은 필름통 한가운데에 수직으로 씌워야 똑바로 올라가요. 아이 키(cm)는 폰에만 남고 선생님께는 %만 와요.' },
                { kind: 'how', min: 7, title: '🎯 도전: 딱 아이 키만큼!', key: 'ch-t2', mode: 'phone',
                  body: '<p>우리 <b>결과 표</b>를 보고 조건을 골라 <b>아이 키만큼</b> 쏘아 올려요.</p><p>🔁 맞출 때까지 여러 번 해도 돼요</p>',
                  ask: '목표보다 높았다면 다음엔 무엇을 바꿀까요?',
                  note: '목표 %·허용 오차는 팝업 ‘🔧 선생님용’의 예비 실험 값에서 정해요. 힘·가속도 개념으로 까닭을 말하게 해 주세요.' }
            ],
            // 4 정리
            end: [
                { kind: 'ask', min: 4, title: '처음 생각, 지금 생각', key: 'end-think', mode: 'phone',
                  body: '<p>폰에서 처음에 골랐던 세 문제(힘·가속도·압력)를 <b>다시 풀어</b> 봐요.</p>',
                  ask: '오늘 실험을 하고 나서 생각이 바뀐 말이 있나요? 무엇 때문에 바뀌었나요?',
                  reveal: '<ul><li><b>힘</b> = 모양·운동 상태를 바꾸는 원인</li><li><b>가속도</b> = 속도가 변하는 정도</li><li><b>압력</b> = 일정한 넓이에 작용하는 힘</li></ul><p>바뀌어 맞게 된 생각에 ✨</p>',
                  note: '폰에서 다시 풀기를 마친 뒤 풀이를 보여 주세요(다시 풀기는 팀 점수). 풀이를 열면 가족 폰에도 처음 생각 → 지금 생각 비교와 세 개념 정의가 나와요. 풀이 뒤 프로젝터에 ‘🤔 아직 헷갈리는 말’(다시 풀기에서 또 틀린 팀 수)이 나오면 “아직 헷갈리는 것 하나 손?” 하고 그 말을 한 번 더 짚어 주세요(어느 팀인지는 아래 ‘🔧 선생님용’ 접기에만). 가족 폰에는 또 틀린 말에 ‘🔁 한 번 더 봐요’가 붙어요.' },
                { kind: 'ask', min: 3, title: '무엇이 결과를 바꿨나요?', key: 'end-cause', mode: 'phone',
                  body: '<p>우리 팀 <b>결과 비교 표</b>를 다시 봐요.</p>',
                  ask: '“○○를 바꿨더니 □□가 달라졌다. 왜냐하면 ….” 문장으로 말해 볼까요?',
                  reveal: '<p>예) “발포비타민을 <b>더 넣었더니</b> <b>더 빨리</b> 열렸다. 왜냐하면 기체가 빨리 쌓였기 때문이다.”</p><p>하나만 바꿔서 <b>원인</b>을 말해요.</p>',
                  note: '폰 ‘✍️ 우리 팀 정리 문장’ 화면에서 결과(짧아졌어요·길어졌어요…)와 까닭을 고르게 한 뒤 넘기세요. 교사 결과판 💬 생각 열에 팀마다 모여요. 원인(바꾼 것) → 결과(잰 것) → 까닭(개념) 순서로 두세 팀 발표.' },
                // 폰 = 결과 카드 화면 (가상 수업 5차 상 4: look 이라 폰이 👀 만이었음)
                { kind: 'how', min: 2, title: '오늘의 결과 카드', key: 'card', mode: 'phone',
                  body: '<ol><li>폰에서 <b>결과 카드</b>를 만들어 저장해요 🖼</li><li>팀 점수 ⭐ 와 핵심 개념을 확인해요</li><li>필름통을 정리하고 바닥의 물을 닦아요</li></ol><p class="ls-aside">🏠 집에서 해 볼 것: 로켓 꾸미기 🎨</p>',
                  note: '결과 카드에는 팀 점수와 오늘 배운 세 개념(힘·가속도·압력)이 함께 나와요. 사용한 발포비타민은 모아 버려 주세요.' }
            ]
        }
    });
})();
