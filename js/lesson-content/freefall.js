/* 🎬 발표 보기 설명 화면 — 자유낙하로 중력가속도 g 구하기 (고1~고2 물리, 7단계 · 가설연역)
   형식은 js/lesson-slides.js 맨 위. 개념 문장은 projects/free-fall.html 2. 이론과 같은 말.
   분량 기준(2026-11-27): 한 장에 일 하나 · 프로젝터 글 80자 안('🔧 선생님용' 빼고) · 차시마다 8장 안팎 · 같은 것을 두 번 묻지 않기.

   차시 시간표 (1차시 ≈ 45분, 실험 3차시 + 보고서 1차시)
     1차시 — 1 목적 · 2 이론            (설명 7장 ≈ 26분 + '우리 생각' 쓰기)
     2차시 — 3 준비물 · 4 과정 · 5 데이터 첫 장(이제 재요 — 5 데이터 탭이 열려야 잴 수 있음) (설명 8장 ≈ 23분 + 첫 촬영·기준 길이 20분)
     3차시 — 5 데이터 나머지 · 6 결과           (설명 6장 ≈ 17분 + 점 찍기·다시 찍기 25분)
     4차시 — 7 결론 · 보고서 쓰기        (설명 4장 ≈ 15분 + 보고서 30분)

   교실: 선생님은 4K 전자칠판(손가락으로 밀어 넘김), 학생은 조마다 태블릿(찍기 + 분석) 또는 노트북(분석, 폰 QR 로 찍기).
   key 가 'my-ff-…' 인 장 = 📱 학생이 답하는 물음(resp). 띄우면 학생 태블릿·노트북에 답 칸, 전자칠판에 수·막대(정답 ✅ 는 풀이 뒤).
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

    // 손에서 막 놓은 공 (먼저 보기 물음 — 간격은 그리지 않음: 답이 먼저 보이지 않게)
    var SVG_DROP = '<svg viewBox="0 0 300 200" role="img" aria-label="손에서 막 놓은 공과 바닥">' +
        '<path d="M88 30 q20 -14 44 -4 l10 16 q-8 8 -22 6 l-30 -4 z" fill="#ffcc80" stroke="#8d6e63" stroke-width="2.5"/>' +
        '<circle cx="120" cy="64" r="13" fill="#37474f"/>' +
        '<path d="M120 86 V150" stroke="#90a4ae" stroke-width="3" stroke-dasharray="6 6"/><path d="M112 142 L120 154 L128 142" fill="none" stroke="#90a4ae" stroke-width="3"/>' +
        '<rect x="30" y="178" width="240" height="8" fill="#8d6e63"/>' +
        '<g font-size="15" font-family="sans-serif" fill="#37474f"><text x="160" y="70">0.1초마다</text><text x="160" y="92">위치를 찍으면?</text></g></svg>';
    // 다중섬광사진: 같은 시간 간격, 거리는 1 : 3 : 5 : 7 … 로 늘어남 (풀이를 연 뒤에만)
    var SVG_STROBE = (function () {
        var s = '<svg viewBox="0 0 300 270" role="img" aria-label="같은 시간 간격으로 찍은 떨어지는 공. 아래로 갈수록 공 사이 거리가 길어진다">';
        var ys = [0, 1, 4, 9, 16].map(function (k) { return 22 + k * 14.5; });
        ys.forEach(function (y, i) {
            s += '<circle cx="110" cy="' + y.toFixed(1) + '" r="8" fill="#37474f" opacity="' + (0.45 + i * 0.13).toFixed(2) + '"/>';
            s += '<text x="128" y="' + (y + 5).toFixed(1) + '" font-size="13" font-family="sans-serif" fill="#1565c0">' + (i * 0.1).toFixed(1) + '초</text>';
            if (i) {
                var m = (ys[i - 1] + y) / 2;
                s += '<path d="M78 ' + (ys[i - 1] + 3).toFixed(1) + ' V' + (y - 3).toFixed(1) + '" stroke="#c62828" stroke-width="3"/>';
                s += '<text x="70" y="' + (m + 5).toFixed(1) + '" text-anchor="end" font-size="14" font-weight="700" font-family="sans-serif" fill="#c62828">' + (2 * i - 1) + '</text>';
            }
        });
        return s + '<text x="180" y="150" font-size="15" font-family="sans-serif" fill="#37474f">점점 길어짐</text></svg>';
    })();
    // 찍는 자리: 삼각대 위 태블릿 · 흰 벽 · 공이 지나는 면에 세운 자
    var SVG_SETUP = '<svg viewBox="0 0 340 190" role="img" aria-label="흰 벽 앞에 자를 세우고, 그 옆으로 공을 떨어뜨리고, 정면의 삼각대 위 태블릿으로 찍는다">' +
        '<rect x="150" y="10" width="180" height="170" fill="#fafafa" stroke="#b0bec5" stroke-width="2"/><text x="300" y="28" text-anchor="end" font-size="13" fill="#78909c">흰 벽</text>' +
        '<rect x="196" y="22" width="12" height="150" fill="#ffe082" stroke="#8d6e63" stroke-width="2"/>' +
        '<g stroke="#8d6e63" stroke-width="1.5">' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (k) { return '<line x1="196" x2="' + (k % 5 ? 202 : 206) + '" y1="' + (24 + k * 14.6).toFixed(1) + '" y2="' + (24 + k * 14.6).toFixed(1) + '"/>'; }).join('') + '</g>' +
        '<text x="202" y="186" text-anchor="middle" font-size="13" font-weight="700" fill="#8d6e63">30 cm 자</text>' +
        '<circle cx="246" cy="40" r="9" fill="#37474f"/><circle cx="246" cy="64" r="9" fill="#37474f" opacity=".7"/><circle cx="246" cy="110" r="9" fill="#37474f" opacity=".5"/>' +
        '<path d="M262 40 V120" stroke="#c62828" stroke-width="2.5" stroke-dasharray="5 4"/>' +
        '<g stroke="#37474f" stroke-width="3"><line x1="50" y1="110" x2="30" y2="180"/><line x1="50" y1="110" x2="70" y2="180"/><line x1="50" y1="110" x2="50" y2="180"/></g>' +
        '<rect x="30" y="66" width="40" height="46" rx="5" fill="#1565c0"/><circle cx="62" cy="89" r="5" fill="#e3f2fd"/>' +
        '<path d="M72 89 L150 60 M72 89 L150 130" stroke="#1565c0" stroke-width="1.5" stroke-dasharray="4 4"/>' +
        '<text x="50" y="58" text-anchor="middle" font-size="13" font-weight="700" fill="#1565c0">태블릿</text></svg>';
    // 자의 위치(위에서 내려다봄): 공이 지나는 면 · 카메라 쪽으로 가까이 세운 자
    var SVG_RULER = '<svg viewBox="0 0 320 170" role="img" aria-label="위에서 본 그림. 카메라와 공이 지나는 면 사이, 카메라에 더 가까운 곳에 자를 세웠다">' +
        '<rect x="20" y="70" width="34" height="30" rx="4" fill="#1565c0"/><text x="37" y="122" text-anchor="middle" font-size="13" font-weight="700" fill="#1565c0">카메라</text>' +
        '<path d="M54 85 L300 20 M54 85 L300 150" stroke="#90a4ae" stroke-width="1.5" stroke-dasharray="4 4"/>' +
        '<line x1="250" y1="30" x2="250" y2="140" stroke="#37474f" stroke-width="3"/><circle cx="250" cy="85" r="9" fill="#37474f"/>' +
        '<text x="250" y="160" text-anchor="middle" font-size="13" fill="#37474f">공이 지나는 면</text>' +
        '<line x1="150" y1="60" x2="150" y2="110" stroke="#f9a825" stroke-width="7"/><text x="150" y="132" text-anchor="middle" font-size="13" font-weight="700" fill="#8d6e63">자 ?</text></svg>';

    var lesson = {
        title: '자유낙하로 중력가속도 g 구하기',
        stages: {
            /* ===== 1차시: 1 목적 · 2 이론 ===== */
            purpose: [
                { kind: 'ask', min: 4, title: '👀 먼저 보기: 떨어지는 공', key: 'my-ff-look', mode: 'phone',
                    img: SVG_DROP,
                    ask: '공을 가만히 놓음. 0.1초마다 떨어진 거리는 어떻게 될까?',
                    resp: { type: 'pick', choices: ['늘 똑같다', '점점 길어진다', '점점 짧아진다'], answer: 1 },
                    reveal: '<p><b>점점 길어짐</b> — 공이 점점 빨라지기 때문. 얼마나 빨라질까?</p>',
                    revealImg: SVG_STROBE,
                    note: '답을 모은 뒤 실제로 공을 한 번 떨어뜨려 보여 주기. "왜 그렇게 생각했어?" 를 두세 조에 묻고, 학생 화면 1. 목적 \'우리 생각\'에 적게 함. 그림의 1 : 3 : 5 : 7 은 3차시 다중섬광사진에서 직접 확인함.' },
                { kind: 'ask', min: 3, title: '🎯 오늘 알아낼 것', key: 'ff-purpose',
                    ask: '빨라지는 정도를 숫자로 알려면 무엇을 재야 할까?',
                    reveal: '<p>같은 시간마다 <b>공의 위치</b> → 위치–시간 그래프 → <b>중력가속도 g</b></p>',
                    note: '풀이를 열면 학생 화면 1. 목적의 실험 설명이 열림. "가속도 = 1초마다 속력이 얼마나 느는가" 를 학생 말로 다시 말하게 하기.' },
                { kind: 'how', min: 2, title: '🗺 네 차시 순서',
                    body: '<ol><li>개념 — 자유낙하 · 다중섬광사진</li><li>준비 · 첫 촬영</li><li>점 찍기 · 그래프</li><li>결론 · 보고서</li></ol>',
                    note: '3~4명 1조, 태블릿(찍기 + 분석) 1대. 노트북만 있는 조는 5. 데이터의 📱 QR 로 폰을 짝지어 폰으로 찍음. 설명은 이 전자칠판(손가락으로 밀어 넘겨도 됨), 실험·응답·보고서는 조 태블릿·노트북.' }
            ],
            theory: [
                { kind: 'concept', min: 4, title: '🍎 자유낙하',
                    body: '<p>공기 저항을 무시하면, 떨어지는 물체는 <b>중력만</b> 받음.</p><p>💬 말로: 1초마다 속력이 <b>g</b> 만큼씩 늘어남.</p>',
                    note: 'g 는 중력가속도(단위 m/s²). 여기서 "모든 물체가 같은 g" 라고 말하지 않음 — 2차시 변인 카드에서 공의 질량을 바꿀 때 학생이 예측하고 확인함.' },
                { kind: 'ask', min: 5, title: '📐 거리와 시간', key: 'ff-quad',
                    body: '<p>가만히 놓은 공(처음 속도 0)이 떨어진 거리 y.</p>',
                    ask: '놓은 뒤 시간이 2배가 되면, 떨어진 거리는 몇 배일까?',
                    reveal: '<p class="formula">y = ½ g t²</p><p>💬 말로: <b>4배</b> — 거리는 시간의 <b>제곱</b>에 비례함.</p>',
                    note: '막히면 "속력이 계속 커지는데 2배만 갈까?" 로. 풀이를 열면 학생 화면 2. 이론의 식이 열림.' },
                { kind: 'concept', min: 4, title: '📸 다중섬광사진',
                    body: '<p>같은 시간 간격으로 여러 번 찍어 <b>한 장에 겹친</b> 사진임.</p><p>웹앱은 프레임마다 <b>실제 시각</b>을 적음.</p>',
                    note: '60 fps 이면 프레임 사이 약 0.017초. 프레임 사이가 조금씩 달라도 웹앱이 찍은 시각을 t 로 씀. 합성은 각 자리에서 더 어두운 색을 남겨 밝은 배경 앞 어두운 공이 잘 보임.' },
                { kind: 'ask', min: 4, title: '📈 그래프로 g 구하기', key: 'ff-fit',
                    body: '<p>찍은 점을 2차 함수로 맞추기.</p><p class="formula">y = a + bt + ct²</p>',
                    ask: 'y = ½ g t² 와 견주면, c 와 g 는 어떤 관계일까?',
                    reveal: '<p class="formula">g = 2c</p><p>💬 말로: t² 앞의 수가 ½g 이기 때문.</p>',
                    note: 'a(처음 위치)·b(처음 속도)는 녹화를 언제 시작했는지에 따라 달라짐. b 가 0 이 아닌 까닭은 4차시 결론에서 물음(여기서 답하지 않음).' }
            ],

            /* ===== 2차시: 3 준비물 · 4 과정 · 촬영 시작 ===== */
            materials: [
                { kind: 'safety', min: 3, title: '🦺 안전 약속',
                    body: '<ul><li>공은 <b>사람 없는 쪽</b>으로만 떨어뜨리기</li><li>의자·책상 위에 <b>올라서지 않기</b></li><li>삼각대·태블릿이 넘어지지 않게</li><li>굴러간 공은 <b>걸어서</b> 줍기</li></ul>',
                    note: '높은 곳에서 놓아야 하면 선생님이 놓거나, 팔을 뻗은 높이까지만. 바닥에 가방·전선이 없게 정리하기.' },
                { kind: 'how', min: 2, title: '🧰 조마다 준비물',
                    body: '<p>태블릿(또는 폰) · 거치대 · <b>어두운 색 작은 공</b> · <b>30 cm 자</b> · 흰 벽(또는 흰 전지)</p>',
                    note: '탁구공은 가벼워 공기 저항이 커짐. 고무공·골프공처럼 작고 무거운 공을 권함. 변인 카드에서 공의 질량을 고른 조는 크기가 비슷하고 질량이 다른 공 두 개.' },
                { kind: 'ask', min: 4, title: '📏 자는 어디에 세울까?', key: 'my-ff-ruler', mode: 'phone',
                    img: SVG_RULER,
                    ask: '자를 공보다 카메라에 더 가까이 세우면, 구한 g 는?',
                    resp: { type: 'pick', choices: ['더 크게 나온다', '더 작게 나온다', '그대로다'], answer: 1 },
                    reveal: '<p><b>더 작게</b> — 가까운 자는 크게 찍혀 1 px 가 짧은 길이가 됨. 자는 <b>공이 지나는 면</b>에!</p>',
                    note: '화면 속 길이를 실제 길이로 바꾸는 값이 mm/px 임. 원근 때문에 가까운 물체는 같은 길이도 더 많은 픽셀을 차지함.' }
            ],
            procedure: [
                { kind: 'vars', min: 4, title: '⚖️ 한 가지만 바꾸기', mode: 'phone', key: 'vars-card',
                    vars: {
                        change: '공의 질량 또는 떨어뜨리는 높이 (조마다 하나)',
                        keep: ['카메라 거리 · 각도', '자 위치 (공이 지나는 면)', '공을 놓는 방법 (가만히)'],
                        measure: '그래프에서 구한 중력가속도 g',
                        predict: '바꾼 것을 늘리면 g 는?'
                    },
                    note: '학생 화면 4. 과정 맨 위 변인 카드에서 바꿀 것·처음 값 → 바꿀 값·예상 방향을 고르게 함. 비워 두고 다음 단계로 가면 화면에 \'🔮 변인 카드 [지금 채우기]\' 알림이 뜸(막지는 않음). 결과는 6·7 단계 \'내 예상 ↔ 결과\'에서 견줌.' },
                { kind: 'how', min: 3, title: '📷 이렇게 찍기',
                    img: SVG_SETUP,
                    body: '<p>📷 카메라 켜기 → 🔒 노출 고정 → ● 녹화 → 공 놓기 → ■ 멈춤 (5초 안)</p>',
                    note: '태블릿은 운동 면을 정면으로, 공의 길 전체와 자가 화면에 들어오게. 밝을수록 fps 가 높고 공이 덜 번짐. 찍은 장면은 기기에만 있고 보내지 않음.' },
                { kind: 'how', min: 2, title: '👥 역할 나누기',
                    body: '<ul><li><b>A</b> — 공 놓기</li><li><b>B</b> — 녹화 · 멈춤 누르기</li><li><b>C</b> — 화면에 자 · 공의 길 확인</li></ul><p>회차마다 역할을 바꾸기.</p>' },
                { kind: 'ask', min: 3, title: '🖐 공이 번져 찍혔다면?', key: 'ff-dot',
                    ask: '빨라진 공이 길쭉하게 번져 찍힘. 어디를 눌러야 할까?',
                    reveal: '<p>번진 모양의 <b>한가운데</b>. 길게 눌러 확대 화면을 보며 손을 떼기.</p>',
                    note: '번진 길이 = 노출 시간 동안 움직인 거리. 🔒 노출 고정을 누르면 짧은 노출로 맞춰 덜 번짐.' }
            ],

            /* ===== 2차시 끝 → 3차시: 5 데이터 (첫 장 = 이제 재요, 다음 장부터 3차시) · 6 결과 ===== */
            data: [
                { kind: 'how', min: 2, title: '💻 이제 태블릿으로 찍기', mode: 'phone',
                    body: '<p>5. 데이터 → 📷 찍기 → 📏 기준 길이 재기 → 수동 선택 → ✓ 합성 실행</p>',
                    note: '2차시 끝: 이 장에서 5. 데이터를 열고 촬영 시간(약 20분) — 3차시는 다음 장부터. 노트북 조는 5. 데이터 맨 위 📱 QR 로 폰을 짝지음. 3차시로 넘어가기 전에 진행 상황(📋)에서 조별 점 수를 확인하기.' },
                { kind: 'how', min: 2, title: '🔁 다시 찍어도 됨', mode: 'phone',
                    body: '<p>공이 화면 밖으로 나갔거나 흔들렸으면 <b>🔁 다시 찍기</b>. ✓ 합성 실행마다 회차가 하나씩 생김.</p>',
                    note: '바꿀 것의 처음 값 · 바꿀 값을 각각 두 번 이상 찍게 하기. 같은 조건끼리 g 의 오차가 얼마인지 보아야 차이를 말할 수 있음.' },
                { kind: 'ask', min: 3, title: '📏 기준 길이를 안 재면?', key: 'ff-scale',
                    ask: '📏 기준 길이를 재지 않고 점만 찍으면, g 는 어떻게 나올까?',
                    reveal: '<p><b>엉뚱한 값</b> — 1 px 를 1 mm 로 계산하기. 자 양 끝을 꼭 누르기.</p>',
                    note: '학생 화면 5. 데이터의 \'기준 길이를 재지 않으면 1 px = 1 mm\' 안내. 자 실제 길이(mm)도 맞게 넣었는지 확인하기.' },
                { kind: 'how', min: 2, title: '👥 보내고 모으기', key: 'ff-send', mode: 'phone',
                    body: '<p>노트북은 <b>저절로 선생님께 보냄</b>. 폰은 회차를 골라 📤 누르기. 같은 조 결과를 다음 단계에서 견줌.</p>',
                    note: '수업 QR 로 들어온 기기만 보낼 수 있음. 폰으로 찍은 회차는 짝지은 노트북에 들어옴. 조별 결과는 진행 상황(📋)·🧩 모아 보기에서.' }
            ],
            result: [
                { kind: 'ask', min: 3, title: '📈 t–y 그래프의 모양', key: 'my-ff-graph', mode: 'phone',
                    body: '<p>6. 결과의 그래프를 보기.</p>',
                    ask: '우리 조의 점들은 어떻게 놓였나?',
                    resp: { type: 'pick', choices: ['곧은 직선', '휘어진 곡선', '흩어져 모양이 없음'], answer: 1 },
                    reveal: '<p><b>곡선(포물선)</b> — 같은 시간에 가는 거리가 늘어남. 속력이 일정하지 않다는 뜻!</p>',
                    note: '받은 회차는 6. 결과 \'조 결과 모아 보기\'에서 📈 로 견줌. "흩어짐" 조는 기준 길이·점 빠뜨림·같은 프레임 두 번 찍기를 함께 확인하기. 다중섬광사진에서 간격이 1 : 3 : 5 … 로 느는지(1차시 그림)도 짚기.' },
                { kind: 'concept', min: 3, title: '📐 2차 함수 맞춤',
                    body: '<p>모든 점에 <b>가장 가까운</b> 포물선을 찾기. R² 가 1 에 가까울수록 잘 맞음.</p>',
                    note: '맞춤식 y = a + bt + ct² 의 c 로 g = 2c. 학생 화면 6. 결과에 맞춤식·g·오차·R² 가 나옴.' },
                { kind: 'ask', min: 4, title: '🔢 조별 g 모으기', key: 'my-ff-g', mode: 'phone',
                    ask: '우리 조가 구한 g 는? (m/s², 예: 9.6)',
                    resp: { type: 'text' },
                    reveal: '<p>알려진 값 약 <b>9.8 m/s²</b>. 조마다 왜 다를까? 4차시에 까닭을 찾기.</p>',
                    note: '가장 큰 값·작은 값 조에 "자를 어디 세웠나? 실제 fps 는?" 을 물어 보기. 답은 4차시 오차 원인으로 이어짐. 질량·높이를 바꾼 조의 g 차이가 같은 조건끼리의 오차보다 큰지도.' }
            ],

            /* ===== 4차시: 7 결론 · 보고서 ===== */
            conclusion: [
                { kind: 'ask', min: 4, title: '🧭 b 가 0 이 아니라면?', key: 'ff-b',
                    ask: '맞춤식 y = a + bt + ct² 의 b(처음 속도)가 0 이 아님. 왜일까?',
                    reveal: '<p>공을 놓은 <b>뒤의 점부터</b> 찍었기 때문. g 는 c 로 구해 영향이 적음.</p>',
                    note: '첫 점이 놓는 순간이 아니면 그때 이미 속력이 있음. 학생 화면 7. 결론 분석 질문 4번과 같은 물음임.' },
                { kind: 'ask', min: 4, title: '🔍 가장 큰 오차 원인은?', key: 'my-ff-cause', mode: 'phone',
                    ask: '우리 조 결과에 가장 크게 영향을 준 것은?',
                    resp: { type: 'pick', choices: ['자 위치 (원근)', '번진 공의 중심 찍기', '낮은 fps · 카메라 떨림', '공기 저항'], answer: -1 },
                    reveal: '<p>정답은 하나가 아님. <b>우리 데이터의 어느 점</b>이 그 까닭을 보여 주나?</p>',
                    note: '고른 까닭을 데이터로 뒷받침하게 하기: 예) 마지막 점들만 곡선에서 벗어남 → 빨라져 번진 공. 학생 화면 7. 결론 \'오차 원인 점검\' 목록.' },
                { kind: 'ask', min: 4, title: '↗️ 수평으로 던지면?', key: 'ff-2d',
                    ask: '같은 높이에서 떨어뜨린 공과 수평으로 던진 공, 먼저 닿는 것은?',
                    reveal: '<p><b>동시에</b> — 수직 방향은 둘 다 자유낙하임. 1. 목적의 \'2차원 운동\'으로 확인!</p>',
                    note: '시간이 남는 조는 학생 화면 1. 목적에서 \'2차원 운동\'을 골라 x–t(직선)·y–t(포물선)를 확인함.' },
                { kind: 'how', min: 3, title: '✍️ 보고서 쓰기', key: 'ff-report', mode: 'phone',
                    body: '<ul><li><b>주장</b> — g 값 · 단위 · 오차율</li><li><b>증거</b> — t–y 그래프 · 맞춤식</li><li><b>추론</b> — y = ½ g t²</li></ul>',
                    note: '학생 화면 7. 결론의 보고서 쓰기(🤖 AI 피드백은 교사 화면 ⚙ 설정 → 보고서 AI 를 켜 둔 동안). 변인 카드 예상과 결과가 같았는지도 결론에. 남은 시간 약 30분.' }
            ]
        }
    };
    /* 화면 채움(docs/ui-rules.md): 글 · 그림을 넘치지 않는 데까지 이 배수 안에서 키움(js/lesson-slides.js fit). 선생님이 더한 새 장도 같은 값(lesson.grow) */
    var GROW = 2;
    lesson.grow = GROW;
    Object.keys(lesson.stages).forEach(function (k) { lesson.stages[k].forEach(function (s) { s.grow = GROW; }); });
    return { key: 'freefall', lesson: lesson };
});
