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
    // 2026-12-11 선생님 '발로 차기·손으로 누르기는 행위가 달라 → 축구공 한 장면': 발이 닿는 순간 찌그러지며 앞으로
    // 2026-12-11 선생님 '실제 이미지처럼' — 그림자·질감을 넣은 그림
    var SVG_KICK = '<svg viewBox="0 0 240 170" role="img" aria-label="발이 축구공을 차는 순간 공이 찌그러지며 앞으로 나가는 그림">' +
        '<defs>' +
        '<linearGradient id="kGrass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc36b"/><stop offset="1" stop-color="#3f8f3a"/></linearGradient>' +
        '<linearGradient id="kSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e3f2fd"/><stop offset="1" stop-color="#ffffff"/></linearGradient>' +
        '<radialGradient id="kBall" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset=".7" stop-color="#eceff1"/><stop offset="1" stop-color="#b0bec5"/></radialGradient>' +
        '<linearGradient id="kSock" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1565c0"/><stop offset=".5" stop-color="#42a5f5"/><stop offset="1" stop-color="#0d47a1"/></linearGradient>' +
        '<linearGradient id="kShoe" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#546e7a"/><stop offset="1" stop-color="#1c262b"/></linearGradient>' +
        '<linearGradient id="kSkin" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d9976b"/><stop offset=".5" stop-color="#f3c39c"/><stop offset="1" stop-color="#c9855a"/></linearGradient>' +
        '<clipPath id="kClip"><path d="M100 76 Q103 110 100 144 Q124 150 146 142 Q160 110 146 78 Q124 70 100 76 Z"/></clipPath>' +
        '</defs>' +
        '<rect width="240" height="132" fill="url(#kSky)"/>' +
        '<rect y="128" width="240" height="42" fill="url(#kGrass)"/>' +
        '<g stroke="#2e7d32" stroke-width="1.4" stroke-linecap="round" opacity=".8"><path d="M14 136 l3 -7 M22 140 l-2 -8 M60 138 l2 -7 M170 137 l3 -8 M196 141 l-2 -7 M222 136 l2 -7"/></g>' +
        '<ellipse cx="124" cy="150" rx="26" ry="5" fill="#1b5e20" opacity=".35"/>' +
        '<path d="M8 0 L36 0 L52 40 L30 50 Z" fill="url(#kSkin)" stroke="#a8683f" stroke-width="1.2"/>' +
        '<path d="M30 48 L52 38 L88 96 L64 112 Z" fill="url(#kSock)" stroke="#0d3c7a" stroke-width="1.2"/>' +
        '<path d="M34 54 L54 44 M40 64 L60 54" stroke="#ffffff" stroke-width="3" opacity=".9"/>' +
        '<path d="M60 104 Q62 92 84 92 Q96 94 102 106 L104 120 Q104 130 92 130 L66 128 Q56 124 60 104 Z" fill="url(#kShoe)" stroke="#0f1418" stroke-width="1.5"/>' +
        '<path d="M70 104 l14 -6 M72 110 l14 -6 M76 116 l14 -6" stroke="#cfd8dc" stroke-width="1.4"/>' +
        '<g fill="#90a4ae"><rect x="66" y="128" width="4" height="4" rx="1"/><rect x="78" y="129" width="4" height="4" rx="1"/><rect x="90" y="129" width="4" height="4" rx="1"/></g>' +
        '<path d="M100 76 Q103 110 100 144 Q124 150 146 142 Q160 110 146 78 Q124 70 100 76 Z" fill="url(#kBall)" stroke="#37474f" stroke-width="2"/>' +
        '<g clip-path="url(#kClip)" fill="#263238">' +
        '<path d="M120 98 l9 -7 l10 6 l-3 11 h-12 z"/>' +
        '<path d="M106 122 l8 -5 l7 6 l-3 9 h-9 z"/>' +
        '<path d="M140 124 l8 -4 l6 7 l-4 8 h-8 z"/>' +
        '<path d="M100 84 l6 -2 l4 7 l-6 6 l-5 -2 z"/><path d="M140 74 l8 2 l2 8 l-8 2 l-4 -6 z"/>' +
        '</g>' +
        '<g stroke="#455a64" stroke-width="1" fill="none" clip-path="url(#kClip)"><path d="M129 91 l-2 -14 M139 97 l10 -8 M136 108 l6 12 M124 108 l-4 10 M117 98 l-10 -8"/></g>' +
        '<path d="M110 84 Q118 78 128 80" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8" fill="none"/>' +
        '<g stroke="#e53935" stroke-width="4" stroke-linecap="round" fill="none"><path d="M164 94 L196 94"/><path d="M168 110 L214 110 M204 100 L216 110 L204 120"/><path d="M164 126 L192 126"/></g>' +
        '<text x="124" y="166" text-anchor="middle" font-size="14" font-weight="700" fill="#ffffff">발이 닿는 순간</text></svg>';
    // 거품 = 새로 생긴 기체 (2026-12-11 선생님 '가속도 단계 → 거품이 발생하는 것을 기체가 발생하는 것으로')
    var SVG_FIZZ = '<svg viewBox="0 0 260 200" role="img" aria-label="물컵 바닥의 발포비타민에서 거품이 올라오는 그림과, 거품이 이는 탄산음료 병">' +
        '<path d="M33 70 L42 178 L118 178 L127 70 Z" fill="#bbdefb"/><path d="M28 36 L42 180 L118 180 L132 36" fill="none" stroke="#455a64" stroke-width="4"/>' +
        '<rect x="62" y="164" width="36" height="10" rx="4" fill="#ffcc80" stroke="#ef6c00" stroke-width="2"/>' +
        '<g fill="#fff" stroke="#1e88e5" stroke-width="2"><circle cx="72" cy="150" r="5"/><circle cx="88" cy="140" r="6"/><circle cx="76" cy="122" r="5"/><circle cx="92" cy="106" r="7"/><circle cx="70" cy="92" r="6"/><circle cx="86" cy="78" r="5"/></g>' +
        '<text x="80" y="198" text-anchor="middle" font-size="14" fill="#455a64">발포비타민</text>' +
        '<path d="M190 40 L210 40 L210 62 Q228 74 228 96 L228 178 L172 178 L172 96 Q172 74 190 62 Z" fill="#a1887f" stroke="#455a64" stroke-width="3"/><rect x="188" y="30" width="24" height="12" rx="3" fill="#e53935"/>' +
        '<g fill="#fff" opacity=".9"><circle cx="190" cy="150" r="4"/><circle cx="206" cy="132" r="4"/><circle cx="196" cy="112" r="3"/><circle cx="212" cy="96" r="3"/></g>' +
        '<text x="200" y="198" text-anchor="middle" font-size="14" fill="#455a64">탄산음료</text></svg>';
    // 풍선 (2026-12-11 선생님 '과자 봉지를 풍선으로' — 바늘·손바닥이 아니라 두 손으로 꾹 누르기) · 그림자·질감을 넣은 그림
    var BALLOON_DEFS = '<defs><radialGradient id="blnBody" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#ff8a80"/><stop offset=".55" stop-color="#e53935"/><stop offset="1" stop-color="#a31515"/></radialGradient>' +
        '<linearGradient id="blnHandL" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d28d61"/><stop offset=".6" stop-color="#f6cda6"/><stop offset="1" stop-color="#e9a97c"/></linearGradient>' +
        '<linearGradient id="blnHandR" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#d28d61"/><stop offset=".6" stop-color="#f6cda6"/><stop offset="1" stop-color="#e9a97c"/></linearGradient></defs>';
    var BALLOON = '<ellipse cx="120" cy="172" rx="60" ry="5" fill="#000" opacity=".1"/>' +
        '<path d="M120 30 C158 30 170 54 158 74 Q150 92 158 110 C170 134 152 150 120 150 C88 150 70 134 82 110 Q90 92 82 74 C70 54 82 30 120 30 Z" fill="url(#blnBody)" stroke="#8e1111" stroke-width="1.5"/>' +
        '<path d="M114 150 L126 150 L122 158 L118 158 Z" fill="#b71c1c"/><path d="M120 158 Q114 166 122 172" stroke="#757575" stroke-width="1.5" fill="none"/>' +
        '<ellipse cx="102" cy="64" rx="9" ry="16" fill="#fff" opacity=".45" transform="rotate(-18 102 64)"/>';
    function BHAND(side) {   // 손바닥이 풍선 옆을 누름 (L: 왼쪽 손, R: 오른쪽 손)
        var m = side === 'L' ? '' : ' transform="translate(240 0) scale(-1 1)"';
        return '<g' + m + '><path d="M6 70 L62 74 Q84 76 84 92 Q84 108 62 110 L6 114 Z" fill="url(#blnHand' + side + ')" stroke="#a8683f" stroke-width="1.5"/>' +
            '<g fill="none" stroke="#b8774b" stroke-width="1.1"><path d="M70 80 Q78 82 80 88"/><path d="M72 96 Q79 98 80 104"/></g>' +
            '<path d="M40 70 Q52 58 62 66 Q66 72 58 76" fill="url(#blnHand' + side + ')" stroke="#a8683f" stroke-width="1.4"/>' +
            '<rect x="0" y="66" width="10" height="52" rx="3" fill="#90caf9" stroke="#5c8fbf" stroke-width="1"/></g>';
    }
    var SQUEEZE = '<g stroke="#e53935" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M30 46 L62 46 M54 38 L62 46 L54 54"/><path d="M210 46 L178 46 M186 38 L178 46 L186 54"/></g>';
    var SVG_BAG = '<svg viewBox="0 0 240 180" role="img" aria-label="빵빵한 풍선을 두 손으로 꾹 누르는 그림">' + BALLOON_DEFS + BALLOON + BHAND('L') + BHAND('R') + SQUEEZE + '</svg>';
    var SVG_BAG_PUSH = '<svg viewBox="0 0 240 180" role="img" aria-label="풍선 안 기체 알갱이가 풍선 안쪽 모든 곳을 미는 그림">' + BALLOON_DEFS + BALLOON + BHAND('L') + BHAND('R') +
        '<g fill="#ffffff" opacity=".9"><circle cx="104" cy="88" r="5"/><circle cx="130" cy="74" r="5"/><circle cx="136" cy="110" r="5"/><circle cx="110" cy="124" r="5"/><circle cx="122" cy="98" r="5"/></g>' +
        '<g stroke="#fff59d" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M120 62 L120 44 M114 50 L120 44 L126 50"/><path d="M120 132 L120 146 M114 140 L120 146 L126 140"/><path d="M96 104 L86 104 M92 98 L86 104 L92 110"/><path d="M144 104 L154 104 M148 98 L154 104 L148 110"/></g>' +
        '<g stroke="#1565c0" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M62 46 L30 46 M38 38 L30 46 L38 54"/><path d="M178 46 L210 46 M202 38 L210 46 L202 54"/></g>' +
        '<text x="120" y="20" text-anchor="middle" font-size="14" font-weight="700" fill="#1565c0">손이 밀려나요</text></svg>';
    // 격파 (2026-12-11 선생님 '작용 반작용은 교육과정 밖 → 송판도 부러지지만 손도 아프다는 것을 먼저 예로')
    // 2026-12-11 선생님 '실제 이미지처럼' — 그림자·질감을 넣은 그림
    var SVG_BREAK = '<svg viewBox="0 0 240 180" role="img" aria-label="주먹으로 송판을 격파하면 송판이 부러지고 주먹도 위로 밀리는 그림">' +
        '<defs>' +
        '<linearGradient id="brkSkin" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e9a97c"/><stop offset=".45" stop-color="#f6cda6"/><stop offset="1" stop-color="#d28d61"/></linearGradient>' +
        '<linearGradient id="brkSleeve" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d9dde2"/><stop offset=".5" stop-color="#ffffff"/><stop offset="1" stop-color="#c9ced4"/></linearGradient>' +
        '<linearGradient id="brkWood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0cd94"/><stop offset=".55" stop-color="#d9a868"/><stop offset="1" stop-color="#a8733d"/></linearGradient>' +
        '<linearGradient id="brkBlock" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b0bac0"/><stop offset="1" stop-color="#78858c"/></linearGradient>' +
        '<radialGradient id="brkFlash"><stop offset="0" stop-color="#fff59d" stop-opacity=".95"/><stop offset="1" stop-color="#fff59d" stop-opacity="0"/></radialGradient>' +
        '</defs>' +
        '<ellipse cx="120" cy="172" rx="104" ry="6" fill="#000" opacity=".12"/>' +
        '<g><rect x="22" y="128" width="46" height="42" rx="3" fill="url(#brkBlock)" stroke="#5f6b71" stroke-width="1.5"/><rect x="30" y="138" width="12" height="22" rx="2" fill="#5f6b71" opacity=".45"/><rect x="48" y="138" width="12" height="22" rx="2" fill="#5f6b71" opacity=".45"/></g>' +
        '<g><rect x="172" y="128" width="46" height="42" rx="3" fill="url(#brkBlock)" stroke="#5f6b71" stroke-width="1.5"/><rect x="180" y="138" width="12" height="22" rx="2" fill="#5f6b71" opacity=".45"/><rect x="198" y="138" width="12" height="22" rx="2" fill="#5f6b71" opacity=".45"/></g>' +
        '<circle cx="120" cy="114" r="30" fill="url(#brkFlash)"/>' +
        '<g stroke="#ffb300" stroke-width="2.5" stroke-linecap="round"><path d="M92 104 l-10 -4 M90 118 l-12 2 M148 104 l10 -4 M150 118 l12 2"/></g>' +
        '<path d="M26 120 L112 128 L108 134 L113 139 L110 144 L26 134 Z" fill="url(#brkWood)" stroke="#7a4f27" stroke-width="1.6" stroke-linejoin="round"/>' +
        '<path d="M214 120 L128 128 L132 133 L127 138 L131 144 L214 134 Z" fill="url(#brkWood)" stroke="#7a4f27" stroke-width="1.6" stroke-linejoin="round"/>' +
        '<g fill="none" stroke="#a0682f" stroke-width=".9" opacity=".7"><path d="M30 124 Q60 125 90 129 T108 132"/><path d="M30 129 Q55 131 80 133 Q95 135 106 138"/><path d="M210 124 Q180 125 150 129 T132 132"/><path d="M210 129 Q185 131 160 133 Q145 135 134 138"/></g>' +
        '<g fill="#e8bd80" stroke="#7a4f27" stroke-width="1"><path d="M110 132 l6 -6 l-2 7 z"/><path d="M129 134 l-5 -7 l0 8 z"/><path d="M116 150 l4 -3 l1 5 z"/></g>' +
        '<path d="M96 0 L144 0 L140 46 Q120 52 100 46 Z" fill="url(#brkSleeve)" stroke="#9aa3ab" stroke-width="1.4"/>' +
        '<path d="M106 8 Q110 26 106 42 M132 10 Q128 28 133 42" stroke="#b7bec5" stroke-width="1.2" fill="none"/>' +
        '<path d="M103 44 Q120 50 137 44 L137 56 Q120 60 103 56 Z" fill="url(#brkSkin)" stroke="#a8683f" stroke-width="1.2"/>' +
        '<path d="M98 58 Q97 54 103 54 L137 54 Q143 54 142 60 L142 96 Q142 112 126 114 L114 114 Q98 112 98 96 Z" fill="url(#brkSkin)" stroke="#a8683f" stroke-width="1.5"/>' +
        '<g fill="none" stroke="#b8774b" stroke-width="1.3" stroke-linecap="round"><path d="M108 100 Q109 108 112 112"/><path d="M117 100 Q118 109 120 113"/><path d="M126 100 Q126 109 128 113"/><path d="M134 98 Q135 106 137 109"/></g>' +
        '<g fill="#f9d9b8" opacity=".8"><ellipse cx="110" cy="109" rx="3.2" ry="2"/><ellipse cx="119" cy="111" rx="3.2" ry="2"/><ellipse cx="127" cy="111" rx="3.2" ry="2"/><ellipse cx="135" cy="107" rx="2.8" ry="1.8"/></g>' +
        '<path d="M99 66 Q112 62 118 74 Q120 84 108 86 Q100 86 99 80 Z" fill="#f2bf95" stroke="#a8683f" stroke-width="1.3"/>' +
        '<path d="M104 78 q5 2 10 -2" stroke="#b8774b" stroke-width="1.1" fill="none"/>' +
        '<g stroke="#e53935" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M76 100 L76 58 M67 68 L76 58 L85 68"/></g>' +
        '<text x="6" y="48" font-size="14" font-weight="700" fill="#c62828">손도 밀려요</text>' +
        '<g stroke="#2e7d32" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M164 70 L164 110 M155 100 L164 110 L173 100"/></g>' +
        '<text x="152" y="62" font-size="14" font-weight="700" fill="#2e7d32">송판 ↓</text>' +
        '</svg>';
    var SVG_ACTION = '<svg viewBox="0 0 240 220" role="img" aria-label="통 안 기체가 컵 로켓을 위로 밀면(작용), 컵 로켓도 같은 때에 같은 크기로 기체를 아래로 미는(반작용) 그림">' +
        '<g transform="translate(20 0)">' +
        '<rect x="64" y="142" width="72" height="62" rx="6" fill="#eceff1" stroke="#455a64" stroke-width="3"/>' +
        '<rect x="68" y="176" width="64" height="24" fill="#90caf9"/>' +
        '<rect x="60" y="114" width="80" height="12" rx="3" fill="#ffb74d"/>' +
        '<path d="M62 108 L72 50 L128 50 L138 108 Z" fill="#fff3e0" stroke="#455a64" stroke-width="3"/>' +
        '<rect x="86" y="14" width="28" height="36" rx="4" fill="#f5f5f5" stroke="#455a64" stroke-width="3"/><rect x="89" y="32" width="22" height="16" fill="#42a5f5"/><rect x="83" y="8" width="34" height="8" rx="3" fill="#ffb74d"/>' +
        '<g fill="#42a5f5"><circle cx="88" cy="134" r="5"/><circle cx="102" cy="128" r="6"/><circle cx="114" cy="136" r="5"/></g></g>' +
        // 같은 길이 화살표 둘 = 같은 때 · 같은 크기 · 반대 방향
        '<path d="M206 124 L206 44 M194 58 L206 44 L218 58" stroke="#2e7d32" stroke-width="6" fill="none"/>' +
        '<text x="206" y="146" text-anchor="middle" font-size="12" fill="#2e7d32">기체가</text><text x="206" y="162" text-anchor="middle" font-size="12" fill="#2e7d32">컵을 ↑</text>' +
        '<path d="M34 44 L34 124 M22 110 L34 124 L46 110" stroke="#1565c0" stroke-width="6" fill="none"/>' +
        '<text x="34" y="146" text-anchor="middle" font-size="12" fill="#1565c0">컵이</text><text x="34" y="162" text-anchor="middle" font-size="12" fill="#1565c0">기체를 ↓</text>' +
        '<text x="34" y="180" text-anchor="middle" font-size="12" font-weight="700" fill="#1565c0">반작용</text></svg>';

    /* '이렇게 재요'·'이렇게 찍고 재요' (2026-11-27 선생님 '직관적이지 않음' → 초3 가족이 프로젝터로 한눈에: 글 목록 대신 큰 그림, 낱말 최소,
       녹화/초시계는 작은 보조 줄, 예측은 '우리 팀 실험 계획' 장에서 이미 물어서 뺌). 선생님이 고른 것: 1차시 = 그림 카드 3칸, 2차시 = 장면 그림 하나 */
    var CAN = function (x, lbl, fill) {   // 작은 필름통 (x: 왼쪽, lbl: ①/②)
        return '<g transform="translate(' + x + ' 0)"><rect x="0" y="28" width="34" height="52" rx="5" fill="#eceff1" stroke="#455a64" stroke-width="3"/>' +
            '<rect x="-3" y="20" width="40" height="10" rx="3" fill="#ffb74d"/><rect x="3" y="52" width="28" height="26" fill="' + fill + '"/>' +
            '</g>';
    };
    var SW = function (x, y) { return '<g transform="translate(' + x + ' ' + y + ')"><circle cx="0" cy="0" r="11" fill="#fff" stroke="#455a64" stroke-width="3"/><path d="M0 0 L0 -7 M0 0 L5 3" stroke="#e53935" stroke-width="2.5"/><rect x="-3" y="-17" width="6" height="5" fill="#455a64"/></g>'; };
    /* '이제 폰으로 재요' (2026-12-11 선생님 '직관적으로 너무 와닿지 않아'): ①·② 통이 물 색만 달라 무엇을 바꾸는지 안 보였음
       → 바꾸는 것(발포비타민 양)을 알약 그림으로, 재는 것(넣고 닫은 때부터 ‘펑’까지)을 ⏱ ?초로, 견주기는 두 초시계로. 결과 방향은 그리지 않음 */
    var TAB = function (cx, cy, half) {   // 옆에서 본 발포비타민 알약 (half: ½ 알)
        var w = half ? 18 : 36;
        return '<rect x="' + (cx - w / 2) + '" y="' + (cy - 6) + '" width="' + w + '" height="12" rx="5" fill="#ffcc80" stroke="#ef6c00" stroke-width="3"/>';
    };
    var SW2 = function (x, y, lbl, col) {   // 큰 초시계 + 아래 '?초'
        return '<g transform="translate(' + x + ' ' + y + ')"><circle r="20" fill="#fff" stroke="#455a64" stroke-width="3.5"/><rect x="-4" y="-29" width="8" height="7" fill="#455a64"/>' +
            '<path d="M0 0 L0 -12 M0 0 L8 5" stroke="#e53935" stroke-width="3"/></g>' +
            '<text x="' + x + '" y="' + (y + 44) + '" text-anchor="middle" font-size="17" font-weight="700" fill="' + (col || '#455a64') + '">' + lbl + '</text>';
    };
    var DROPCAN = function (half, tag, col) {
        return '<svg viewBox="0 0 160 116" role="img" aria-label="필름통에 발포비타민 ' + tag + '을 넣고 닫은 뒤 ‘펑’까지 시간을 재는 그림">' +
            TAB(40, 10, half) + '<text x="64" y="16" font-size="16" font-weight="700" fill="' + col + '">' + tag + '</text>' +
            '<path d="M40 19 L40 29 M35 24 L40 29 L45 24" stroke="#ef6c00" stroke-width="2.5" fill="none"/>' +
            '<rect x="20" y="40" width="40" height="58" rx="5" fill="#eceff1" stroke="#455a64" stroke-width="3"/><rect x="17" y="32" width="46" height="10" rx="3" fill="#ffb74d"/>' +
            '<rect x="23" y="70" width="34" height="26" fill="#90caf9"/>' + SW2(118, 56, '?초', col) + '</svg>';
    };
    var SVG_T1A = DROPCAN(true, '½ 알', '#1565c0');
    var SVG_T1B = DROPCAN(false, '1 알', '#c62828');
    var SVG_T1C = '<svg viewBox="0 0 160 116" role="img" aria-label="① 의 시간과 ② 의 시간을 견주는 두 초시계 그림">' +
        '<text x="40" y="18" text-anchor="middle" font-size="18" font-weight="700" fill="#1565c0">①</text><text x="120" y="18" text-anchor="middle" font-size="18" font-weight="700" fill="#c62828">②</text>' +
        SW2(40, 56, '?초', '#1565c0') + SW2(120, 56, '?초', '#c62828') + '<text x="80" y="63" text-anchor="middle" font-size="22" font-weight="700" fill="#455a64">↔</text></svg>';
    var SAFE = '<p class="ls-aside">🥽 폰에서 <b>안전 4가지</b>를 체크하고 시작해요 · 안 열리면 들여다보지 말고 선생님을 불러요</p>';
    var AVG = SAFE + '<p class="ls-aside">⏱ 초시계 또는 🎥 녹화 · ½ 알 → 1 알 은 예시예요, 우리 팀 계획대로 → 🎯 목표 시간 도전</p>';
    // 1차시: 그림 카드 3칸 흐름 (① 재기 → 발포비타민 양만 바꿔 ② 재기 → 견주기)
    var HOW_T1 = { flow: [{ n: '①', img: SVG_T1A, t: '넣고 닫자마자<br>⏱ ‘펑’까지 재요' }, { n: '②', img: SVG_T1B, t: '<b>발포비타민 양만</b><br>바꿔 다시 재요' }, { n: '📊', img: SVG_T1C, t: '어느 쪽이<br>먼저 ‘펑’?' }], body: AVG };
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
    var PCT = SAFE + '<p class="ls-aside">🚀 ① 로 한 발 → ② 로 한 발 → 어느 쪽이 더 높이? → 🎯 도전</p>' +
        '<p class="ls-aside">📏 자 대신 <b>발사대와 같은 거리에 선 아이 키</b>와 견줘요 · 녹화가 안 되면 눈으로 높다·비슷·낮다</p>' +
        '<p class="ls-easy">🧒 쉬운 말 · % = 아이 키를 100으로 놓고 견준 로켓 높이 · 정수리 = 머리 꼭대기</p>';
    // 2차시: 장면 그림 하나 (아이·로켓·찍는 부모님·2~3 m·세 점)
    var HOW_T2 = { flow: [{ img: SVG_SCENE2 }],
        body: '<p class="ls-bigq"><span class="ls-dot g">1</span> 발끝 <span class="ls-dot b">2</span> 정수리 <span class="ls-dot r">3</span> 로켓 꼭대기 → <b>아이 키의 ○%</b></p>' + PCT };

    // 🛠 로켓 만들기 (2026-12-11 선생님 '일회용 컵 위에 필름통을 한 개 더 놔두고 물의 양으로 무게 조절하게 바꿨어'):
    //   일회용 컵을 뒤집고 그 위에 필름통 하나를 붙임 → 위 필름통에 넣은 물로 로켓 질량 조절 → 뚜껑 위로 세운 발사용 필름통 위에 씌움
    var CUP = '<path d="M34 128 L42 62 L78 62 L86 128 Z" fill="#fff3e0" stroke="#455a64" stroke-width="3"/>';
    var TOPCAN = function (water) {   // 컵 위 필름통 (water: 0~1 물 높이)
        var h = Math.round(34 * water);
        return '<rect x="47" y="22" width="26" height="40" rx="4" fill="#f5f5f5" stroke="#455a64" stroke-width="3"/><rect x="44" y="16" width="32" height="8" rx="3" fill="#ffb74d"/>' +
            (h ? '<rect x="50" y="' + (59 - h) + '" width="20" height="' + h + '" fill="#42a5f5"/>' : '') +
            '<rect x="44" y="56" width="32" height="6" fill="#cfd8dc" opacity=".9"/>';
    };
    var BUILD_SVG = function (label, body) { return '<svg viewBox="0 0 120 140" role="img" aria-label="' + label + '"><rect x="0" y="132" width="120" height="4" fill="#90a4ae"/>' + body + '</svg>'; };
    var SVG_B1 = BUILD_SVG('일회용 컵을 뒤집어 놓은 그림', CUP + '<text x="60" y="44" text-anchor="middle" font-size="13" fill="#6d4c41">뒤집은 컵</text>');
    var SVG_B2 = BUILD_SVG('뒤집은 컵 위에 필름통 하나를 테이프로 붙인 그림', CUP + TOPCAN(0));
    var SVG_B3 = BUILD_SVG('위 필름통 뚜껑을 꼭 닫은 그림', CUP + TOPCAN(0) + '<path d="M84 22 l7 7 l14 -16" stroke="#2e7d32" stroke-width="4" fill="none" stroke-linecap="round"/>');
    // 3단계 = 뚜껑 닫기 (2026-12-12 점검: '물로 질량 맞추기'가 '처음엔 0 mL'와 어긋남 — 물은 쏘기 전에 계획대로)
    var BUILD = { flow: [{ n: '1', img: SVG_B1, t: '일회용 컵<br>뒤집기' }, { n: '2', img: SVG_B2, t: '위에<br>필름통 붙이기' }, { n: '3', img: SVG_B3, t: '위 통 뚜껑 닫기<br>💧 물은 쏘기 전에' }],
        body: '<p class="ls-aside">🧰 발사용 필름통(뚜껑 위로 · 쟁반 고정) · 일회용 컵 1개 · 위에 붙일 필름통 1개 · 마스킹테이프 · 스포이트 (위 통의 물은 쏘기 전에 계획대로 넣어요)</p><p>🎨 꾸미기는 집에 가서 해요 — 오늘은 날게 하는 것만!</p>' };

    // '펑' 장면 (2026-11-21 비계 4): 물음 그림은 기체가 조금 있는 닫힌 통만, 풀이 그림은 세 칸 (조금 → 많이 + 미는 화살표 → 펑)
    var SVG_POP_ASK = '<svg viewBox="0 0 200 200" role="img" aria-label="뚜껑이 닫힌 필름통 안에 기체 알갱이가 조금 있는 그림">' +
        '<rect x="55" y="50" width="90" height="120" rx="8" fill="#e3f2fd" stroke="#455a64" stroke-width="4"/>' +
        '<rect x="48" y="34" width="104" height="18" rx="4" fill="#ffb74d"/>' +
        '<rect x="59" y="128" width="82" height="38" rx="5" fill="#90caf9" opacity=".85"/><rect x="84" y="148" width="32" height="12" rx="6" fill="#ffcc80" stroke="#ef6c00" stroke-width="1.5"/>' +
        '<g fill="#fff" stroke="#64b5f6" stroke-width="1"><circle cx="94" cy="140" r="3"/><circle cx="106" cy="134" r="3.5"/></g>' +
        '<g fill="#1e88e5"><circle cx="80" cy="80" r="7"/><circle cx="118" cy="100" r="7"/><circle cx="96" cy="112" r="7"/></g>' +
        '<text x="100" y="192" text-anchor="middle" font-size="16" fill="#455a64">뚜껑은 꽉 끼워져 있어요</text></svg>';
    // 2026-12-11 선생님 '이상해': 화살표는 뚜껑·벽 모두(위로만 X), 물·발포비타민·거품으로 기체가 어디서 나오는지, 글은 기체가 주어
    function POPCAN(x, dots, arrows, lidOff) {
      var s = '<g>';
      s += '<rect x="' + x + '" y="62" width="76" height="108" rx="7" fill="#eef6fd" stroke="#455a64" stroke-width="3"/>';
      s += '<rect x="' + (x + 3) + '" y="132" width="70" height="35" rx="4" fill="#90caf9" opacity=".85"/>';   
      s += '<rect x="' + (x + 24) + '" y="152" width="28" height="11" rx="5.5" fill="#ffcc80" stroke="#ef6c00" stroke-width="1.5"/>';   
      s += '<g fill="#fff" stroke="#64b5f6" stroke-width="1"><circle cx="' + (x + 32) + '" cy="146" r="2.5"/><circle cx="' + (x + 44) + '" cy="140" r="3"/><circle cx="' + (x + 38) + '" cy="135" r="2"/></g>';   
      s += '<g fill="#1e88e5">' + dots.map(function (d) { return '<circle cx="' + (x + d[0]) + '" cy="' + d[1] + '" r="5"/>'; }).join('') + '</g>';
      if (arrows) {
        var w = arrows, c = '#e53935', y = 98;
        s += '<g stroke="' + c + '" stroke-width="' + w + '" fill="none" stroke-linecap="round" stroke-linejoin="round">' +

          '<path d="M' + (x + 22) + ' 80 L' + (x + 22) + ' 68 M' + (x + 17) + ' 73 L' + (x + 22) + ' 68 L' + (x + 27) + ' 73"/>' +
          '<path d="M' + (x + 54) + ' 80 L' + (x + 54) + ' 68 M' + (x + 49) + ' 73 L' + (x + 54) + ' 68 L' + (x + 59) + ' 73"/>' +

          '<path d="M' + (x + 16) + ' ' + y + ' L' + (x + 5) + ' ' + y + ' M' + (x + 10) + ' ' + (y - 5) + ' L' + (x + 5) + ' ' + y + ' L' + (x + 10) + ' ' + (y + 5) + '"/>' +
          '<path d="M' + (x + 60) + ' ' + y + ' L' + (x + 71) + ' ' + y + ' M' + (x + 66) + ' ' + (y - 5) + ' L' + (x + 71) + ' ' + y + ' L' + (x + 66) + ' ' + (y + 5) + '"/>' +
          '</g>';
      }
      if (lidOff) s += '<rect x="' + (x + 6) + '" y="10" width="82" height="14" rx="3" fill="#ffb74d" stroke="#e65100" stroke-width="1.5" transform="rotate(-18 ' + (x + 47) + ' 17)"/>' +
          '<g stroke="#ffb300" stroke-width="2.5" stroke-linecap="round"><path d="M' + (x + 2) + ' 50 l-8 -6 M' + (x + 74) + ' 50 l8 -6 M' + (x + 38) + ' 46 l0 -8"/></g>';
      else s += '<rect x="' + (x - 5) + '" y="50" width="86" height="14" rx="3" fill="#ffb74d" stroke="#e65100" stroke-width="1.5"/>';
      return s + '</g>';
    }
    var SVG_POP = '<svg viewBox="0 0 340 214" role="img" aria-label="기체가 조금일 때, 기체가 많아져 통 안쪽을 더 세게 밀 때, 뚜껑이 못 버텨 펑 열릴 때 세 장면">' +
          POPCAN(12, [[24, 92], [50, 112]], 2.5, false) +
          '<text x="50" y="190" text-anchor="middle" font-size="13" fill="#455a64">① 기체가 조금</text>' +
          '<text x="50" y="207" text-anchor="middle" font-size="11" fill="#455a64">안쪽을 살짝 밀어요</text>' +
          POPCAN(127, [[38, 76], [12, 86], [64, 84], [30, 98], [48, 96], [20, 114], [40, 112], [58, 116], [30, 126]], 4.5, false) +
          '<text x="165" y="190" text-anchor="middle" font-size="13" fill="#455a64">② 기체가 많아지면</text>' +
          '<text x="165" y="207" text-anchor="middle" font-size="11" fill="#455a64">안쪽을 더 세게 밀어요</text>' +
          POPCAN(250, [[26, 110], [52, 122]], 0, true) +
          '<g fill="#1e88e5"><circle cx="274" cy="40" r="5"/><circle cx="298" cy="30" r="5"/><circle cx="314" cy="46" r="5"/></g>' +
          '<text x="284" y="190" text-anchor="middle" font-size="11" fill="#c62828">③ 뚜껑이 못 버티면</text>' +   // 오른쪽 끝이 잘리지 않게 (2026-12-12 점검)
          '<text x="288" y="207" text-anchor="middle" font-size="13" font-weight="700" fill="#c62828">펑!</text></svg>';

    // 공통 부품(js/lesson-slides.js)보다 먼저 불려도 되게: 없으면 대기열에 넣어 두고 부품이 가져감
    var LC = (typeof window !== 'undefined' && window.LessonContent) || (typeof LessonContent !== 'undefined' ? LessonContent : null);
    if (!LC) LC = window.LessonContent = { _wait: {}, add: function (k, d) { this._wait[k] = d; return d; } };
    /* ⏱ 차시 시간표 (2026-12-06 선생님 '시간에 맞춰서 분량을 줄여 / 평균내는 과정은 생략하고 목표만 성취하도록', 고른 범위 '①→② 한 번씩 보고 도전')
       장마다 min = 계획 분. 측정·도전 분은 최종 가상 수업 시간 모형(docs/virtual-class/scenario/film-rocket-final.md 3장)의 가장 느린 팀(초3·폰 서툰 팀)에 맞춤:
         1차시 34분 = 들어가기 11 (입장 3 · 처음 생각 힘·기체 발생·압력 한 장씩 2·2·2 · 핵심 개념 2) + 펑 3 · 두 가지를 함께 바꾸면 2 · 계획 🔮 3 · 📱 재기 10 · 🎯 도전 5
         2차시 45분 = 🛠 만들기 10 · 솟는 까닭(격파) 2 · 위 통의 물(질량) 2 · 계획 🔮 3 · 📱 쏘기 10 · 🎯 도전 9 · 다시 풀기 힘·기체 발생·압력 1·1·2 · 정리 문장 1차시·2차시 1·2 · 결과 카드 2
         (2026-12-12 점검: 정리도 장 하나에 물음 하나 — 다시 풀기 세 장, 정리 문장 두 장)
         (2026-12-11 선생님 6가지: 가속도 장 → 기체 발생, 압력 = 풍선, 펑 오답 보기, 변인 통제 장을 계획 장 앞에 따로, 측정 그림, 한 장 한 물음으로 질량 장 따로)
         두 차시 합 79분 → 90분 수업에 여유 11분 (초3·폰 서툰 팀, 늦게 온 팀, 풀이 이야기)
       (2026-12-09 행사 뒤로 미룬 것: 처음 생각 세 장(힘·가속도·압력 각 3분)을 한 장 5분으로 → 1차시 4분 줄임,
        처음·지금 생각 3 → 4분 (최종 판정 1회 6-2 권장 '⑲ 4분, 오개념 확인 한 마디 포함' — 2차시 45분 안))
       같은 조건 반복·평균·오차 장('같은 조건인데 시간이 달라요!')은 뺌 — 시험 tests/film-rocket-short-ui.test.cjs 가 합을 확인 */
    LC.add('rocket', {
        title: '발포비타민 필름통 로켓',
        stages: {
            // 1 들어가기 (처음 생각 → 풀이 열기로 하나씩 수업 → 힘·기체 발생·압력 과학적 정의 한눈에 정리)
            think: [
                { kind: 'why', min: 3, title: '오늘은 필름통 로켓을 쏘아 올려요 🚀',
                  body: '<p><b>1차시</b> ⏱ 뚜껑이 열리는 <b>시간</b> 재기 · <b>2차시</b> 🚀 로켓이 올라가는 <b>높이</b> 재기</p><p>📱 팀 이름으로 들어와 <b>처음 생각</b>을 골라요</p>' +
                        '<p class="ls-easy">🧒 쉬운 말 · 1차시 = 첫 번째 시간</p>',
                  img: SVG_ROCKET,
                  note: '가족마다 폰 1대로 팀 이름을 정하고 들어오게 하세요(아래 띠의 📱 QR). 세 가지 말(힘·기체 발생·압력)의 처음 생각을 한 장에 하나씩 고르고 풀이로 과학적 정의를 배우고, 끝에 같은 문제를 다시 풀어 생각이 바뀐 것(✨)을 봐요.' },
                // 처음 생각: 장 하나에 물음 하나 (2026-12-11 선생님 "질문 하나에 답 하나로 진행해")
                //  2026-12-11 선생님 '학생 질문지는 어린 학생들이 가지는 오개념 위주로' → 보기 = 흔한 오개념 둘 + 맞는 것 하나 (js/film-rocket-math.js CONCEPTS)
                { kind: 'ask', min: 2, title: '⚽ 축구공을 차면?', key: 'force', mode: 'phone',
                  body: '<p>멈춰 있던 <b>축구공</b>을 발로 뻥! 차요.</p>',
                  img: SVG_KICK,
                  ask: '📱 힘에 대해 맞는 말은?',
                  reveal: '<p><b>힘</b> = 물체의 <b>모양</b>이나 <b>운동 상태</b>를 바꾸는 원인</p><p>공이 <b>찌그러지고</b>(모양) <b>날아가요</b>(운동 상태). 발이 떨어진 뒤에는 공을 미는 것이 없어요.</p><p class="ls-easy">🧒 쉬운 말 · 원인 = 어떤 일이 일어나게 한 까닭 · 운동 상태 = 움직이는 빠르기와 방향</p>',
                  note: '보기 두 개는 흔한 생각이에요: “힘은 사람·동물만 낸다”, “굴러가는 동안 무언가 계속 민다”. “발이 떨어진 뒤에도 공을 미는 것이 있나요?” 하고 물어 보세요. 사람이 아닌 것도 힘을 내는지는 1차시(기체가 뚜껑을 밈)와 2차시(기체가 로켓을 밈)에서 직접 봐요. 공이 찌그러지는 순간은 아주 짧아 눈으로는 안 보여요 — 그림으로 보여 주세요.' },
                // 기체 발생: 낱말 뜻(발포) → 성분(탄산수소나트륨) → 탄산음료 거품과 견주어 기체의 정체 짐작 (2026-12-11 선생님)
                { kind: 'ask', min: 2, title: '🫧 ‘발포’비타민의 거품 속에는?', key: 'bubble', mode: 'phone',
                  body: '<p><b>발포</b> = 거품을 일으킴 · 성분표에 <b>탄산수소나트륨</b></p><p>🥤 <b>탄산</b>음료의 거품 = <b>이산화 탄소</b></p>',
                  img: SVG_FIZZ,
                  ask: '📱 거품 속 기체는 무엇일까요?',
                  reveal: '<p><b>기체 발생</b> = 물질이 반응해 처음에 없던 <b>새로운 기체</b>가 생기는 것</p><p>물속에서 탄산수소나트륨이 반응해 <b>이산화 탄소</b>가 <b>새로</b> 생겨요.</p><p class="ls-aside">탄산음료 거품은 미리 녹여 둔 이산화 탄소가 나오는 거예요 · ⚠ ‘탄산가스’는 틀린 이름이에요 (탄산 = 이산화 탄소가 물에 녹아 생긴 물질)</p>',
                  note: '쉬운 말로 풀어 주세요: 기체 발생 = 물질이 바뀌면서 기체가 새로 생기는 것 · 탄산수소나트륨 = 베이킹 소다(빵을 부풀리는 가루) · 이산화 탄소 = 발포비타민에서 나오는 거품 속 기체. 발포비타민 포장의 성분표를 보여 주세요(제품마다 조금 달라요: 탄산수소나트륨·탄산나트륨 + 시트르산). ‘탄산’이라는 같은 말에서 기체를 짐작하게 하되, ‘탄산가스’는 바른 이름이 아니에요(탄산 = 이산화 탄소가 물에 녹아 생긴 물질, 기체는 이산화 탄소). 또 탄산음료는 미리 녹여 둔 이산화 탄소가 나오는 것이고 발포비타민은 물속에서 반응해 새로 생긴다는 점을 꼭 나눠 말해요. “알약 속 공기”를 고른 팀: 마른 알약만 두면 거품이 날까요? “수증기”를 고른 팀: 컵을 만져 보면 차가워요.' },
                { kind: 'ask', min: 2, title: '🎈 풍선을 꾹 누르면?', key: 'pressure', mode: 'phone',
                  body: '<p><b>빵빵한 풍선</b>을 두 손으로 꾹 누르면 손을 <b>밀어내요</b>.</p>',
                  img: SVG_BAG,
                  ask: '📱 풍선은 왜 손을 밀어낼까요?',
                  reveal: '<p><b>압력</b> = 일정한 <b>넓이</b>에 작용하는 힘</p><p>풍선 안 <b>기체</b>가 안쪽 <b>모든 곳</b>을 밀어요. 세게 누를수록 압력이 높아져 기체가 손을 더 세게 밀어요.</p><p class="ls-easy">🧒 쉬운 말 · 일정한 넓이 = 정해 둔 같은 넓이</p>',
                  revealImg: SVG_BAG_PUSH,   // 안쪽 모든 곳을 미는 화살표 = 답 → 풀이 뒤에
                  note: '보기 두 개는 흔한 생각이에요: “가만히 있는 것은 밀지 않고 막기만 한다(밀어내는 느낌은 착각)”, “누르면 고무가 더 질겨진다”. 마시멜로처럼 공기가 뭉쳐 딱딱해진다고 말하는 아이가 있으면, 공기는 모여도 멈추지 않고 계속 움직이며 안쪽을 민다고 짚어 주세요. 바람을 뺀 풍선은 누르면 납작해진다는 것과 견주면 기체가 민다는 것이 잘 보여요(바람 빠진 풍선을 하나 보여 주세요). 1차시 ‘펑’에서 기체가 뚜껑 안쪽을 미는 것과 이어져요.' },
                // 정리 표 (선생님이 '들어가기에서 수업'하기로 한 장 — 80자 기준에서 뺌)
                { kind: 'concept', min: 2, title: '📘 오늘의 핵심 개념: 힘 · 기체 발생 · 압력', mode: 'look', summary: true,
                  body: '<table class="ls-defs"><thead><tr><th>개념</th><th>과학적 정의</th><th>🧒 쉬운 말</th></tr></thead><tbody>' +
                        '<tr><th><b>힘</b></th><td>물체의 <b>모양</b>이나 <b>운동 상태</b>를 바꾸는 원인</td><td>원인 = 어떤 일이 일어나게 한 까닭<br>운동 상태 = 움직이는 빠르기와 방향</td></tr>' +
                        '<tr><th><b>기체 발생</b></th><td>물질이 반응해 처음에 없던 <b>새로운 기체</b>가 생기는 것</td><td>물질이 바뀌면서 기체가 새로 생기는 것</td></tr>' +
                        '<tr><th><b>압력</b></th><td>일정한 <b>넓이</b>에 작용하는 힘</td><td>일정한 넓이 = 정해 둔 같은 넓이</td></tr>' +
                        '</tbody></table>' +
                        '<p>1차시에서는 <b>기체 발생·압력</b>, 2차시에서는 <b>힘·반작용·질량</b>으로 로켓의 비밀을 밝혀 봐요!</p>',
                  note: '들어가기에서 세 가지 과학적 정의(쉬운 말 포함)를 한눈에 정리해 주세요. 다 정리한 뒤 ‘▶ 1차시 열기’로 넘어가면 돼요.' }
            ],
            // 2 1차시 열리는 시간 (23분, 5장 — 들어가기 11분과 합쳐 1차시 34분)
            t1: [
                { kind: 'ask', min: 3, title: '뚜껑은 왜 ‘펑’ 하고 열릴까요?', key: 'gas', mode: 'phone',
                  body: '<p>닫힌 필름통에 물 + 발포비타민 → 잠시 뒤 <b>‘펑!’</b></p>',
                  img: SVG_POP_ASK,
                  ask: '뚜껑이 ‘펑’ 열리는 까닭은?',
                  reveal: '<p>새로 생긴 <b>이산화 탄소</b>가 닫힌 통 안에 계속 쌓여요. 기체가 뚜껑 안쪽을 미는 <b>압력</b>이 커져, 뚜껑이 버티는 힘보다 세게 밀면 ‘펑!’</p><p class="ls-aside">물은 끓지 않아요 · 기체는 위쪽만이 아니라 통 안쪽 모든 곳을 밀어요</p>',
                  revealImg: SVG_POP,   // 미는 화살표·펑 = 답 → 풀이 뒤에
                  note: '폰은 ‘기체 발생과 압력’ 퀴즈(팀 점수)예요. 틀린 보기 둘은 흔한 생각이에요: “물이 끓어서”, “가벼운 기체가 떠올라 뚜껑을 들어서”. 들어가기의 거품(새 기체)과 풍선(기체가 안쪽을 민다)을 떠올리게 해 주세요.' },
                // 변인 통제 (2026-12-11 선생님 '계획 장 앞의 정의 퀴즈는 수업 흐름에 맞지 않아'): 정의를 묻지 않고, 두 가지를 함께 바꾼 이야기로 '왜 하나만?'을 먼저 → 다음 장에서 우리 계획
                { kind: 'ask', min: 2, title: '두 가지를 함께 바꾸면? 🤔', key: 'control', mode: 'phone',
                  body: '<p>어떤 팀이 <b>물의 양</b>과 <b>발포비타민 양</b>을 함께 바꿨더니 열리는 시간이 달라졌어요.</p>',
                  ask: '무엇 때문에 달라졌을까요?',
                  reveal: '<p><b>둘 다 바꿔서 알 수 없어요.</b> 까닭을 알려면 <b>한 가지만</b> 바꾸고 나머지는 같게 해요 = <b>변인 통제</b></p><p class="ls-easy">🧒 쉬운 말 · 변인 통제 = 한 가지만 바꾸고 나머지는 똑같이 하기</p>',
                  note: '폰은 ‘변인 통제’ 퀴즈(팀 점수)예요. “발포비타민 때문”을 고른 팀이 많으면 “물 때문이 아니라는 것은 어떻게 알죠?” 하고 되물어 주세요. 다음 장에서 우리 팀은 발포비타민 양 하나만 바꿔요.' },
                // 우리 팀 계획 + 🔮 예측 = 폰 응답 장 (물음 하나): 바꿀 것은 '발포비타민 양' 하나 (2026-12-11 선생님 '물의 양 대신 발포비타민의 양으로 하고 어느정도 오차를 허용')
                { kind: 'ask', min: 3, title: '우리 팀 실험 계획 🔮', key: 'plan-t1', mode: 'phone',
                  body: '<p>바꿀 것은 <b>발포비타민 양</b> 하나뿐이에요</p><p class="ls-aside">🔒 같게 둘 것: 💧 물의 양 · 🌡 물의 온도 · 뚜껑 닫는 법</p>',
                  ask: '발포비타민을 ½ 알에서 1 알로 늘리면 ‘펑’까지 걸리는 시간은 길어질까요, 짧아질까요? 왜?',
                  note: '모든 팀이 ‘발포비타민 양’(예: ½ 알 → 1 알)만 바꿔요. 알을 더 넣으면 통 안에서 기체가 모일 자리도 조금 달라져요. 똑같이 맞출 수 없어 생기는 차이는 <b>오차</b>로 받아들이고, 결론에서 ‘오차가 생긴 까닭’으로 말해 보게 해요. 필름통은 쟁반 위에 뚜껑이 위로 가게 두고, 물은 5~15 mL로, 매번 뚜껑 테두리 물기를 닦고 끝까지 닫아야 오차가 줄어요.<br>👥 팀 사이 물음: “같은 것을 바꾼 두 팀의 예측이 달라요. 누구 까닭이 더 그럴듯할까요?”' },
                // 📱 측정 장 (2026-11-23 '폰은 응답만'): 이 장을 띄운 동안 팀 폰이 측정 화면 — '이렇게 재요'를 그림 흐름으로 이 장 안에
                { kind: 'how', min: 10, title: '📱 이제 폰으로 재요', key: 'do-t1', mode: 'phone',
                  flow: HOW_T1.flow, body: HOW_T1.body,
                  note: '이 장을 띄워 둔 동안 팀 폰이 1차시 측정 화면이 돼요(안전 → 조건 → 재기 → 결과 비교). 다음 장으로 넘기면 측정 중이 아닌 팀은 👀 대기, 재는 중인 팀은 그 측정을 마친 뒤 바뀌어요. 손으로 누르는 초시계는 늦기 쉬워 녹화가 더 정확하다는 점도 견주어 볼 수 있어요.' },
                // 🎯 도전 장 (2026-11-23 가상 수업 4차): 이 장을 띄운 동안 팀 폰이 1차시 도전 화면
                { kind: 'how', min: 5, title: '🎯 도전: 목표 시간에 맞춰 열기', key: 'ch-t1', mode: 'phone',
                  body: '<p>우리 <b>결과 표</b>를 보고 목표 시간에 ‘펑!’</p><p>🔁 맞출 때까지 여러 번 해도 돼요</p>',
                  ask: '목표 시간에 맞추려면 발포비타민을 얼마나 넣을까요?',
                  note: '폰에서 발포비타민 양을 ¼ 알씩 + / − 로 정해요(계획한 두 값이 아니어도 돼요). 목표 시간·허용 오차는 팝업 ‘🔧 선생님용’의 예비 실험 값에서 정해요. 차이가 허용 범위 안이면 성공이에요. 까닭은 ‘기체가 쌓이는 빠르기·압력’으로 말하게 해 주세요.' }
            ],
            // 3 2차시 로켓 높이 (36분, 6장 — 정리 9분과 합쳐 2차시 45분)
            t2: [
                // 🛠 로켓 만들기 (뒤집은 일회용 컵 + 위에 붙인 필름통, 질량 = 위 필름통의 물)
                { kind: 'how', min: 10, title: '🛠 로켓을 만들어요', key: 'build', mode: 'phone',
                  flow: BUILD.flow, body: BUILD.body,
                  note: '폰에서 세 단계를 하나씩 체크하고 ‘✅ 다 만들었어요’를 눌러요. 프로젝터에 다 만든 팀 수가 모여요. 일회용 컵을 뒤집고 그 위 가운데에 필름통 하나를 마스킹테이프로 단단히 붙여요. 위 필름통에 넣는 물이 로켓의 질량이에요(첫 발사는 0 mL — 물은 쏘기 전에 넣고, 뚜껑을 꼭 닫아 물이 새지 않게). 발사용 필름통은 뚜껑이 위로 가게 쟁반 바닥에 고정해 두면 물이 거의 안 튀어요.' },
                // 솟아오르는 까닭(작용 반작용) — 2026-12-11 질량 물음은 다음 장으로 따로 (한 장 한 물음), '가속도' 말은 가족 로켓에서 뺌
                { kind: 'ask', min: 2, title: '로켓은 왜 솟아오를까요?', key: 'action', mode: 'phone',
                  body: '<p>🥋 <b>격파</b>하면 송판이 부러지고 <b>손도 아파요</b>. 손이 송판을 밀 때 송판도 손을 밀어요.</p><p class="ls-aside">필름통 위에 컵 로켓을 씌워요 → 뚜껑이 열리면 위로!</p>',
                  img: SVG_BREAK,
                  ask: '기체가 컵 로켓을 위로 밀 때, 컵 로켓도 기체를 밀까요?',
                  reveal: '<p>통 안 <b>기체</b>가 컵 로켓을 <b>위로 밀면</b>, 컵 로켓도 같은 때에 기체를 <b>아래로 밀어요</b> = <b>반작용</b></p><p class="ls-aside">손이 송판을 밀 때 송판도 손을 미는 것과 같아요</p><p class="ls-easy">🧒 쉬운 말 · 반작용 = 내가 밀면 나도 반대쪽으로 밀리는 것</p>',
                  revealImg: SVG_ACTION,   // 기체가 컵을 ↑ · 컵이 기체를 ↓ = 답 → 풀이 뒤에
                  note: '작용 반작용은 초·중 교육과정 밖이라 낱말보다 격파 장면(송판도 손을 밀어 손이 아파요)으로 먼저 느끼게 해 주세요. 손 ↔ 송판처럼 기체 ↔ 컵 로켓이 서로 밀어요(작용과 반작용은 서로 다른 물체에, 같은 때에). 폰은 ‘작용 반작용’ 퀴즈(팀 점수)예요. 틀린 보기 둘은 흔한 생각이에요: “밀려 가는 쪽은 밀지 않는다”, “반작용은 나중에 생긴다”. 손바닥 위에 필름통을 올리고 쏘아 보이면(선생님 시범) 로켓이 솟는 순간 통이 손을 아래로 누르는 것도 느낄 수 있어요.' },
                // 질량 (2026-12-11 사용자 점검 13: 재기 전에 '무거우면 덜 올라간다'를 정답으로 주지 않음 → 무엇이 바뀌는지만 묻고, 높이는 재어 보고)
                { kind: 'ask', min: 2, title: '위 필름통에 물을 넣으면? ⚖️', key: 'mass', mode: 'phone',
                  body: '<p>로켓 위 필름통에 <b>물</b>을 넣고 뚜껑을 닫아요 💧</p>',
                  ask: '로켓의 무엇이 달라질까요?',
                  reveal: '<p>위 통의 물도 로켓과 함께 날아가요 → 로켓의 <b>질량</b>이 커져요.</p><p class="ls-easy">🧒 쉬운 말 · 질량 = 물체를 이루는 물질의 양, 무거울수록 커요</p><p>질량이 달라지면 높이가 어떻게 될지는 <b>재어 보고</b> 알아봐요 🔮</p>',
                  note: '폰은 ‘질량’ 퀴즈(팀 점수)예요. 틀린 보기 둘은 흔한 생각이에요: “통 안에 든 물은 로켓이 아니다”, “물이 기체를 더 만든다(위 통 물은 발포비타민과 만나지 않아요)”. 높이가 어떻게 될지는 정답으로 말하지 말고 다음 장 예측으로 넘겨요.' },
                { kind: 'ask', min: 3, title: '우리 팀 실험 계획 🔮', key: 'plan-t2', mode: 'phone',
                  body: '<p>바꿀 것은 <b>위 통의 물</b>(몸체 질량) 하나예요</p><p class="ls-aside">🔒 같게 둘 것: 발사용 통의 물 · 발포비타민 양</p>',
                  ask: '위 필름통의 물을 0 → 10 mL로 늘리면 로켓은 더 높이 올라갈까요, 덜 올라갈까요? 왜?',
                  note: '모든 팀이 ‘위 통의 물’(몸체 질량, 예: 0 mL → 10 mL)만 바꿔요. 발사용 통의 물의 양과 발포비타민 양은 1차시 기본값 그대로 같게 둬요. 위 필름통 뚜껑을 꼭 닫아 물이 새지 않게 해 주세요.<br>👥 팀 사이 물음: “두 팀의 예측이 달라요. 누구 까닭이 더 그럴듯할까요? 재어 보고 확인해요.”' },
                // 📱 측정 장: 2차시 발사·촬영·세 곳 누르기 — '이렇게 찍고 재요'와 '%로 재는 까닭'을 그림 흐름으로 이 장 안에
                { kind: 'how', min: 10, title: '📱 이제 폰으로 쏘아요', key: 'do-t2', mode: 'phone',
                  flow: HOW_T2.flow, body: HOW_T2.body,
                  note: '이 장을 띄워 둔 동안 팀 폰이 2차시 측정 화면이 돼요. 자를 들고 하늘까지 잴 수 없으니, 같은 장면·같은 거리에 있는 아이 키를 기준으로 견줘요. 아이는 발사대에서 옆으로 살짝 떨어지되 카메라와의 거리는 발사대와 같게 서야 안전하고 % 오차도 줄어요. 컵 로켓은 필름통 한가운데에 수직으로 씌워야 똑바로 올라가요. 아이 키(cm)는 폰에만 남고 선생님께는 %만 와요.' },
                { kind: 'how', min: 9, title: '🎯 도전: 딱 아이 키만큼!', key: 'ch-t2', mode: 'phone',
                  body: '<p>우리 <b>결과 표</b>를 보고 <b>아이 키만큼</b> 쏘아 올려요.</p><p>🔁 맞출 때까지 여러 번 해도 돼요</p>',
                  ask: '아이 키만큼 올리려면 위 통에 물을 얼마나 넣을까요?',
                  note: '폰에서 위 통의 물을 5 mL씩 + / − 로 정해요(계획한 두 값이 아니어도 돼요). 목표 %·허용 오차는 팝업 ‘🔧 선생님용’의 예비 실험 값에서 정해요. 우리 결과 표의 숫자와 ‘기체가 로켓을 미는 것·로켓의 질량’으로 까닭을 말하게 해 주세요.' }
            ],
            // 4 정리 (2026-12-12 점검: 장 하나에 물음 하나 — 폰이 한 화면에서 세 문제·두 문장을 하던 것을 장마다 하나로)
            end: [
                // 다시 풀기 (팀 점수): 처음 생각과 같은 물음·그림 → 풀이를 열면 폰에 그 말의 처음 생각 → 지금 생각
                { kind: 'ask', min: 1, title: '⚽ 다시 풀기: 힘', key: 'end-force', mode: 'phone',
                  body: '<p>처음에 골랐던 <b>힘</b> 문제를 오늘 실험을 떠올리며 <b>다시</b> 풀어요.</p>',
                  img: SVG_KICK,
                  ask: '📱 지금은? 힘에 대해 맞는 말을 다시 골라요',
                  reveal: '<p><b>힘</b> = 물체의 <b>모양</b>이나 <b>운동 상태</b>를 바꾸는 원인</p><p>🚀 오늘 사람이 아닌 <b>기체</b>가 뚜껑과 로켓을 밀었어요.</p><p class="ls-aside">로켓은 통을 떠난 뒤 미는 것이 없어도 한동안 올라갔어요</p>',
                  note: '다시 풀기는 팀 점수예요. “힘은 사람·동물만 낸다”를 고른 팀이 있으면 “오늘 뚜껑을 민 것은 무엇이었나요?” 하고 물어 보세요. 풀이를 열면 가족 폰에 이 말의 처음 생각 → 지금 생각이 나와요(맞게 바뀌면 ✨). 프로젝터에 ‘🤔 아직 헷갈리는 말’ 팀 수가 나오면 한 번 더 짚어 주세요(어느 팀인지는 ‘🔧 선생님용’ 접기에만).' },
                { kind: 'ask', min: 1, title: '🫧 다시 풀기: 기체 발생', key: 'end-bubble', mode: 'phone',
                  body: '<p>처음에 골랐던 <b>거품 속 기체</b> 문제를 <b>다시</b> 풀어요.</p>',
                  img: SVG_FIZZ,
                  ask: '📱 지금은? 거품 속 기체를 다시 골라요',
                  reveal: '<p><b>기체 발생</b> = 물질이 반응해 처음에 없던 <b>새로운 기체</b>가 생기는 것</p><p>🚀 오늘 필름통 안에서 <b>이산화 탄소</b>가 새로 생겨 쌓였어요.</p>',
                  note: '다시 풀기는 팀 점수예요. “알약 속 공기”·“수증기”를 다시 고른 팀이 있으면 “마른 알약만 두면 거품이 날까요? 물이 끓었나요?” 하고 물어 보세요. 풀이를 열면 가족 폰에 이 말의 처음 생각 → 지금 생각이 나와요.' },
                { kind: 'ask', min: 2, title: '🎈 다시 풀기: 압력', key: 'end-pressure', mode: 'phone',
                  body: '<p>처음에 골랐던 <b>풍선</b> 문제를 <b>다시</b> 풀어요.</p>',
                  img: SVG_BAG,
                  ask: '📱 지금은? 풍선이 손을 밀어내는 까닭을 다시 골라요',
                  reveal: '<p><b>압력</b> = 일정한 <b>넓이</b>에 작용하는 힘</p><p>🚀 오늘 쌓인 기체가 통 안쪽 <b>모든 곳</b>을 밀어 뚜껑이 ‘펑!’ 열렸어요.</p><p>맞게 바뀐 생각에 ✨</p>',
                  note: '다시 풀기는 팀 점수예요. 풀이를 열면 가족 폰에 이 말의 처음 생각 → 지금 생각이 나와요. 세 장의 ‘🤔 아직 헷갈리는 말’을 모아 “아직 헷갈리는 것 하나 손?” 하고 그 말을 한 번 더 짚어 주세요. 가족 폰에는 또 틀린 말에 ‘🔁 한 번 더 봐요’가 붙어요.' },
                // 정리 문장: 차시마다 한 장 — 결과는 우리 팀 숫자로, 방향을 먼저 말하지 않음
                { kind: 'ask', min: 1, title: '✍️ 1차시 정리 문장', key: 'end-cause-t1', mode: 'phone',
                  body: '<p>우리 팀 <b>1차시 결과 표</b>를 다시 봐요.</p>',
                  ask: '“발포비타민 양을 바꿨더니 ‘펑’까지 걸린 시간이 ○○. 왜냐하면 ….”',
                  reveal: '<p>○○은 <b>우리 팀 숫자</b>로 · 바꾼 것 하나로 <b>원인</b>을 말해요.</p>',
                  note: '폰 ‘✍️ 우리 팀 정리 문장’에서 결과(짧아졌어요·길어졌어요·비슷했어요)와 까닭을 고르게 한 뒤 넘기세요. 팀마다 결과가 달라도 괜찮아요(오차). 원인(바꾼 것) → 결과(잰 것) → 까닭(개념) 순서로 한두 팀이 발표하게 해 주세요.' },
                { kind: 'ask', min: 2, title: '✍️ 2차시 정리 문장', key: 'end-cause-t2', mode: 'phone',
                  body: '<p>우리 팀 <b>2차시 결과 표</b>를 다시 봐요.</p>',
                  ask: '“위 통의 물을 늘렸더니 로켓이 ○○. 왜냐하면 ….”',
                  reveal: '<p>○○은 <b>우리 팀 숫자</b>로 · 바꾼 것 하나로 <b>원인</b>을 말해요.</p>',
                  note: '폰 ‘✍️ 우리 팀 정리 문장’에서 결과(더 높이·덜·비슷)와 까닭을 고르게 한 뒤 넘기세요. 교사 결과판 💬 생각 열에 팀마다 모여요. 두세 팀이 발표하고, 결과가 엇갈리면 “차이가 오차보다 컸을까요?” 하고 물어 보세요.' },
                // 폰 = 결과 카드 화면 (가상 수업 5차 상 4: look 이라 폰이 👀 만이었음)
                { kind: 'how', min: 2, title: '오늘의 결과 카드', key: 'card', mode: 'phone',
                  body: '<ol><li>폰에서 <b>결과 카드</b>를 만들어 저장해요 🖼</li><li>팀 점수 ⭐ 와 핵심 개념을 확인해요</li><li>필름통을 정리하고 바닥의 물을 닦아요</li></ol><p class="ls-aside">🏠 집에서 해 볼 것: 로켓 꾸미기 🎨</p>',
                  note: '결과 카드에는 팀 점수와 오늘 배운 세 개념(힘·기체 발생·압력)이 함께 나와요. 사용한 발포비타민은 모아 버려 주세요.' }
            ]
        }
    });
})();
