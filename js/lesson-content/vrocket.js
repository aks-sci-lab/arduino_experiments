/* 🎬 발표 보기 설명 화면 — 발포 비타민 로켓 (고등학교 · 가설 검증 · 변인 통제, 7단계 · 가설연역)
   형식은 js/lesson-slides.js 맨 위. 개념 문장은 projects/vitamin-rocket.html 2. 이론과 같은 말.
   분량 기준(2026-11-27): 한 장에 일 하나 · 전자칠판 글 80자 안('🔧 선생님용' 빼고) · 차시마다 8장 안팎 · 같은 것을 두 번 묻지 않기.

   차시 시간표 (1차시 ≈ 45분, 실험 3차시 + 보고서 1차시)
     1차시 — 1 목적 · 2 이론               (설명 8장 ≈ 32분 + '우리 생각'·가설 쓰기 10분)
     2차시 — 3 준비물 · 4 과정 · ① 측정     (설명 7장 ≈ 22분 + 변인 카드·① 조건 3번 20분)
     3차시 — 5 데이터 · 6 결과              (설명 6장 ≈ 18분 + ② 조건 3번 15분 + 판정 10분)
     4차시 — 7 결론 · 보고서 쓰기           (설명 4장 ≈ 11분 + 보고서 30분)
   평가 중점: 가설 검증 · 변인 통제 (기준은 js/vitamin-rocket-math.js RUBRIC, 학생 화면 7. 결론 📋)

   key 가 'my-vr-…' 인 장 = 📱 학생이 답하는 물음(resp). 띄우면 학생 태블릿·노트북에 답 칸, 전자칠판에 수·막대(정답 ✅ 는 풀이 뒤).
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

    var SVG_TWO = '<svg viewBox="0 0 260 180" role="img" aria-label="물이 적은 필름통과 물이 많은 필름통, 같은 발포 비타민">' +
        '<rect x="0" y="160" width="260" height="20" fill="#eceff1"/>' +
        '<g transform="translate(40 50)"><rect width="56" height="100" rx="8" fill="#fff" stroke="#455a64" stroke-width="3"/><rect x="3" y="74" width="50" height="23" rx="4" fill="#90caf9"/><rect x="-4" y="96" width="64" height="10" rx="3" fill="#78909c"/><text x="28" y="-10" text-anchor="middle" font-size="14" font-weight="700" fill="#1565c0">물 5 mL</text></g>' +
        '<g transform="translate(164 50)"><rect width="56" height="100" rx="8" fill="#fff" stroke="#455a64" stroke-width="3"/><rect x="3" y="38" width="50" height="59" rx="4" fill="#90caf9"/><rect x="-4" y="96" width="64" height="10" rx="3" fill="#78909c"/><text x="28" y="-10" text-anchor="middle" font-size="14" font-weight="700" fill="#1565c0">물 15 mL</text></g>' +
        '<text x="130" y="110" text-anchor="middle" font-size="26">❓</text></svg>';
    var SVG_FLIGHT = '<svg viewBox="0 0 260 180" role="img" aria-label="로켓이 올라갔다 내려오는 길. 올라간 시간과 내려온 시간이 같아 각각 t의 절반">' +
        '<line x1="20" y1="160" x2="240" y2="160" stroke="#455a64" stroke-width="3"/>' +
        '<path d="M90 158 L90 30" stroke="#1565c0" stroke-width="4" stroke-dasharray="7 5"/><path d="M80 44 L90 30 L100 44" stroke="#1565c0" stroke-width="4" fill="none"/>' +
        '<path d="M170 30 L170 158" stroke="#ef6c00" stroke-width="4" stroke-dasharray="7 5"/><path d="M160 144 L170 158 L180 144" stroke="#ef6c00" stroke-width="4" fill="none"/>' +
        '<text x="60" y="100" text-anchor="end" font-size="14" font-weight="700" fill="#1565c0">t/2</text><text x="200" y="100" font-size="14" font-weight="700" fill="#ef6c00">t/2</text>' +
        '<text x="130" y="24" text-anchor="middle" font-size="14" font-weight="700" fill="#455a64">h ?</text></svg>';

    var lesson = {
        title: '발포 비타민 로켓 (고등 · 가설 검증)',
        stages: {
            /* ---------- 1차시 · 1. 목적 ---------- */
            purpose: [
                { kind: 'ask', title: '👀 먼저 보기: 어느 쪽이 먼저 날까?', mode: 'phone', min: 5,
                    body: '<p>같은 비타민 ½ 알, 물만 달라요.</p>',
                    img: SVG_TWO,
                    ask: '어느 쪽이 먼저 펑 할까요? 왜 그렇게 생각해요?',
                    reveal: '<p>조 생각을 <b>우리 생각</b> 칸에 — "○○하면 …, 왜냐하면 …"</p>',
                    note: '시연 한 번(물 10 mL, ½ 알)을 보여 주고 시작해도 좋다. 정답을 말하지 말고 조마다 생각과 까닭을 두세 개 듣는다. 이 수업의 평가 중점은 가설 검증과 변인 통제 — 끝에 7. 결론의 📋 평가 기준을 보여 준다.' },
                { kind: 'ask', title: '🎯 오늘 알아낼 것', key: 'vr-purpose', min: 3,
                    ask: '우리 생각이 맞는지 확인하려면 무엇을 해야 할까요?',
                    reveal: '<p>가설 → <b>하나만 바꿔</b> 반복 측정 → 차이 vs 오차로 <b>판정</b></p>',
                    note: '풀이를 열면 학생 화면 1. 목적의 "🎯 실험 목적 보기"가 열린다. 가설연역 수업이면 ① 문제 인식 → ② 가설 설정 순서.' }
            ],

            /* ---------- 1차시 · 2. 이론: 한 장에 개념 하나 ---------- */
            theory: [
                { kind: 'ask', title: '🫧 물에 넣으면?', key: 'vr-gas', min: 4,
                    body: '<p>탄산수소 나트륨과 시트르산이 들어 있어요.</p>',
                    ask: '물에 닿으면 무엇이 생기고, 닫힌 통에서 무슨 일이?',
                    reveal: '<p class="formula">NaHCO₃ + 산 → CO₂↑ + 물 + 염</p><p>💬 말로: 이산화 탄소가 쌓여 통 속 압력이 커져요.</p>',
                    note: '전체 식: 3NaHCO₃ + C₆H₈O₇ → Na₃C₆H₅O₇ + 3H₂O + 3CO₂. 마른 상태에서는 반응하지 않는다(산·염기가 물에 녹아야 함).' },
                { kind: 'ask', title: '⚡ 더 빨리 생기게 하려면?', key: 'vr-rate', min: 4,
                    ask: '기체가 더 빨리 생기게 할 방법 두 가지는?',
                    reveal: '<ul><li><b>온도</b>를 높인다</li><li>잘게 나눠 <b>겉넓이</b>를 넓힌다</li><li>비타민 <b>양</b>을 늘린다</li></ul>',
                    note: '반응 빠르기 요인(화학Ⅰ·Ⅱ). 대략 10 °C 오를 때 2배 안팎. 이 셋이 곧 바꿀 수 있는 변인 후보 — 다음 장의 빈 공간(물의 양)과 점토(질량)까지 다섯.' },
                { kind: 'ask', title: '💥 언제 펑 할까?', key: 'vr-pressure', min: 4,
                    body: '<p>뚜껑은 <b>문턱 압력</b>까지 버텨요.</p>',
                    ask: '물을 더 넣으면 빈 공간과 압력은 어떻게 될까요?',
                    reveal: '<p class="formula">PV = nRT</p><p>💬 말로: 빈 공간 V 가 작으면 압력이 빨리 커져요.</p>',
                    note: '필름통 약 35 mL. 물이 늘면 빈 공간이 줄어 같은 기체로도 압력이 빨리 오른다. 다만 물에 녹는 CO₂, 비타민이 물에 퍼지는 빠르기 등 다른 효과도 있어 결과가 단순하지 않을 수 있다 — 그래서 실험으로 판정한다.' },
                { kind: 'ask', title: '📏 자 없이 높이 재기', key: 'vr-height', min: 4,
                    body: '<p>뜬 시간 t 만 재요.</p>',
                    img: SVG_FLIGHT,
                    ask: '올라간 시간과 내려온 시간은 어떤 관계일까요?',
                    reveal: '<p class="formula">h = g t² / 8</p><p>💬 말로: 내려온 시간 t/2 로 h = ½g(t/2)²</p>',
                    note: '공기 저항을 무시한 근사. t = 1.4 s 면 약 2.4 m. 손으로 누르는 반응 시간(0.1~0.2 s)이 t² 에 들어가 높이 오차가 크다 — 3차시 물음으로 이어진다.' },
                { kind: 'ask', title: '✍️ 검증할 수 있는 가설', key: 'my-vr-hyp', mode: 'phone', min: 4,
                    ask: '재서 확인할 수 있는 가설은 어느 것일까요?',
                    resp: { type: 'pick', choices: ['로켓은 재미있게 날 것이다', '물을 5→15 mL 로 늘리면 발사가 빨라질 것이다', '발포 비타민은 몸에 좋다'], answer: 1 },
                    reveal: '<p><b>바꿀 것 · 잴 것 · 방향</b>이 다 있어요. 까닭도 붙여요.</p>',
                    note: '좋은 가설: (조작 변인)을 ①→② 로 바꾸면 (종속 변인)이 ~할 것이다, 왜냐하면 (개념). 학생 화면의 ② 가설 설정 칸(가설연역) 또는 변인 카드에 쓴다.' },
                { kind: 'ask', title: '↕ 조금 다르면 맞은 걸까?', key: 'vr-spread', min: 4,
                    body: '<p>① 평균 15.2 s, ② 평균 14.8 s</p>',
                    ask: '이것만으로 가설이 맞았다고 할 수 있을까요?',
                    reveal: '<p><b>차이 &gt; 오차</b>일 때만. 아니면 <b>판단 보류</b>예요.</p>',
                    note: '오차 = 같은 조건 반복값의 범위(가장 큰 값 − 가장 작은 값). 0.4 s 차이는 반복 범위가 1 s 면 말할 수 없다. 이것이 가설 판정 평가의 핵심.' }
            ],

            /* ---------- 2차시 · 3. 준비물 ---------- */
            materials: [
                { kind: 'safety', title: '⚠️ 안전 먼저', min: 3,
                    body: '<ul><li><b>보안경</b>, 통을 얼굴로 향하지 않기</li><li>세우고 <b>1 m</b> 물러나기</li><li>안 날아도 30초 기다리기</li></ul>',
                    note: '물은 통의 ⅓ 이하, 따뜻한 물은 50 °C 이하. 끼우는 뚜껑(필름통)만, 돌려 잠그는 병 금지. 천장·조명 아래 금지.' },
                { kind: 'why', title: '🧰 준비물', min: 2,
                    body: '<ul><li>같은 필름통 3~4개 · 비타민 ¼·½ 알</li><li>주사기 · 온도계 · 점토</li><li>태블릿 ⏱ 초시계</li></ul>',
                    note: '비타민은 미리 칼로 ¼·½ 알로 나눠 지퍼백에. 같은 상표·같은 통을 쓴다(통 종류도 통제 변인). 쟁반·휴지.' }
            ],

            /* ---------- 2차시 · 4. 과정: 변인 통제 → 하는 방법 ---------- */
            procedure: [
                { kind: 'ask', title: '⚠ 두 가지가 함께 바뀌면?', min: 3,
                    body: '<p>②에서 물을 늘리며 <b>따뜻한 물</b>도 썼어요.</p>',
                    ask: '빨라졌다면 무엇 때문일까요?',
                    reveal: '<p><b>가릴 수 없어요.</b> 바꿀 것은 하나만 — 화면이 ⚠ 로 알려 줘요.</p>',
                    note: '학생 화면 5-1 은 처음 회차와 다른 조건이 있으면 ⚠(막지는 않음), 6-1 변인 통제 점검에서 그 회차를 견주기에서 뺀다. 물 온도는 ±3 °C 안이면 같은 조건으로 본다.' },
                { kind: 'ask', title: '🔒 같게 둘 것은?', key: 'my-vr-keep', mode: 'phone', min: 4,
                    body: '<p>물의 양을 바꾸는 조예요.</p>',
                    ask: '같게 둘 것(통제 변인)을 세 가지 써요.',
                    resp: { type: 'text' },
                    reveal: '<p>비타민 양 · 조각 · 물 온도 · 통 · 점토 — 화면 🔒 칸</p>',
                    note: '전자칠판 답 모음에서 "누르는 사람", "통 헹구기"처럼 화면에 없는 통제 변인을 쓴 답을 칭찬한다(방법의 통제).' },
                { kind: 'vars', title: '⚖️ 우리 조 변인 통제 (① → ②)', mode: 'phone', min: 4,
                    vars: {
                        change: '변인 카드에서 하나만',
                        keep: ['나머지 🔒'],
                        measure: 't_발사 · 뜬 시간 → h',
                        predict: '① → ② 로 바꾸면?'
                    },
                    note: '바꿀 것 후보: 물의 양 · 비타민 양 · 물 온도 · 조각 크기 · 점토(질량, 높이를 볼 때). 변인 카드에서 바꿀 것·①→② 값·예상을 정해야 5. 데이터로 넘어간다. 예상이 곧 무엇을 잴지(t_발사 또는 h)를 정한다.' },
                { kind: 'how', title: '⏱ 재는 법', min: 3,
                    body: '<ol><li>뚜껑 닫고 세우며 <b>▶</b></li><li>펑 → <b>💥</b></li><li>바닥에 닿으면 <b>⬇</b> → 💾</li></ol>',
                    note: '스페이스바도 된다. 한 사람이 계속 누르게 한다(누르는 사람도 통제 변인). 느린 영상으로 쟀다면 ✏️ 직접 넣기. 수업이면 저장할 때 선생님께 저절로 간다.' },
                { kind: 'ask', title: '🔁 몇 번 재야 할까?', key: 'my-vr-rep', mode: 'phone', min: 3,
                    ask: '한 조건을 몇 번 재야 오차를 알 수 있을까요?',
                    resp: { type: 'pick', choices: ['1번', '2번', '3번 넘게'], answer: 2 },
                    reveal: '<p><b>3번 넘게</b> — 평균과 ↕ 범위를 함께 봐요.</p>',
                    note: '2차시 남은 시간에 ① 조건 3번. 비타민 한 알을 ¼로 나누면 조마다 8~12회 분량.' }
            ],

            /* ---------- 3차시 · 5. 데이터 ---------- */
            data: [
                { kind: 'how', title: '📱 이제 ② 조건을 재요', mode: 'phone', min: 2,
                    body: '<ul><li>① 3번 → ② 3번</li><li>매번 통을 헹구고 닦기</li></ul>',
                    note: '① 을 다 못 잰 조는 먼저 마저. 화면 5-1 위 줄이 "지금 조건은 ② … 몇 번 쟀어요"를 보여 준다.' },
                { kind: 'ask', title: '⏱ 손으로 재면 오차는?', key: 'my-vr-react', mode: 'phone', min: 3,
                    ask: '누르는 손의 반응 시간은 얼마쯤일까요?',
                    resp: { type: 'pick', choices: ['0.01 s', '0.1~0.2 s', '1 s'], answer: 1 },
                    reveal: '<p>약 <b>0.1~0.2 s</b> — 뜬 시간(약 1.4 s)의 높이에 더 크게 남아요.</p>',
                    note: 't_발사(10~20 s)에서는 1 % 안팎이지만 h = g t²/8 에서는 t 오차의 두 배 비율이 된다. 한계·개선(느린 영상, 같은 사람이 누르기)으로 이어진다.' },
                { kind: 'how', title: '✅ 재는 동안 점검', key: 'vr-runs', mode: 'phone', min: 2,
                    body: '<ul><li>⚠ 가 떴나?</li><li>같은 사람이 누르나?</li><li>💾 → ✅ 보냄</li></ul>',
                    note: '📋 진행 상황에서 "⚠ 두 가지가 함께 바뀐 회차", "↕ 반복 3번 안 됨" 조를 찾아 먼저 간다.' }
            ],

            /* ---------- 3차시 · 6. 결과 ---------- */
            result: [
                { kind: 'ask', title: '📊 차이 vs 오차', key: 'vr-diff', mode: 'phone', min: 4,
                    body: '<p>6-2 표: ①·② 평균과 ↕ 범위</p>',
                    ask: '①·② 차이가 오차보다 큰가요?',
                    reveal: '<p>크면 <b>바꾼 것 때문</b>이라 말할 수 있어요. 아니면 더 재요.</p>',
                    note: '조마다 두 숫자(차이, 오차)를 소리 내어 말하게 한 뒤 풀이. 6-3 그래프의 주황 막대가 ↕ 범위.' },
                { kind: 'ask', title: '⚖️ 우리 조 판정', key: 'my-vr-verdict', mode: 'phone', min: 4,
                    ask: '자료로 본 우리 조 가설은 어떻게 되었나요?',
                    resp: { type: 'pick', choices: ['지지', '기각', '판단 보류'] },
                    reveal: '<p>판정마다 <b>두 숫자</b>(차이 · 오차)로 까닭을 말해요.</p>',
                    note: '정답 없는 물음. 전자칠판 막대를 보고 "판단 보류" 조에 무엇을 더 재면 되는지 묻는다. 학생 화면 6-3 판정 도우미와 다르게 고른 조는 다시 확인.' },
                { kind: 'ask', title: '🔄 가설과 반대라면?', min: 3,
                    body: '<p>"빨라질 것"이라 했는데 ②가 더 느렸어요.</p>',
                    ask: '자료를 버릴까요, 가설을 고칠까요?',
                    reveal: '<p>자료는 그대로 — 가설을 <b>기각</b>하고 까닭을 찾아요.</p>',
                    note: '기각도 좋은 결과다. 물이 많으면 비타민이 더 천천히 퍼지거나 CO₂ 가 더 많이 녹는 등 새 가설로 이어진다.' }
            ],

            /* ---------- 4차시 · 7. 결론 ---------- */
            conclusion: [
                { kind: 'how', title: '✍️ 주장 · 증거 · 추론', key: 'vr-report', mode: 'phone', min: 3,
                    body: '<ul><li><b>주장</b> — 지지? 기각? 보류?</li><li><b>증거</b> — 차이 · 오차 숫자</li><li><b>추론</b> — 기체 · 압력 · 반응 빠르기</li></ul>' },
                { kind: 'ask', title: '🛠 오차를 줄이려면?', key: 'my-vr-fix', mode: 'phone', min: 3,
                    ask: '우리 조 측정에서 오차를 줄일 방법 하나를 써요.',
                    resp: { type: 'text' },
                    reveal: '<p>느린 영상 · 같은 사람 · 더 여러 번 … <b>무엇이 줄지</b>도 써요.</p>' },
                { kind: 'how', title: '📋 평가 기준', min: 3,
                    body: '<ul><li>가설 · 변인 통제 · 반복</li><li><b>가설 판정</b> · 한계</li><li>7. 결론의 🤖 점검 보기</li></ul>',
                    note: '기준: 가설 설정 20 · 변인 통제 25 · 반복 측정 20 · 가설 검증 25 · 한계와 개선 10 (%). 🤖 는 자료로 미리 매긴 참고 수준이고 최종은 선생님이 보고서 글로 매긴다.' },
                { kind: 'how', title: '📝 내는 곳은 하나', key: 'vr-submit', mode: 'phone', min: 2,
                    body: '<ul><li>측정값 — 저장하면 저절로 ✅</li><li>글 — 📝 <b>보고서</b> → <b>📤 최종 제출</b></li></ul>' }
            ]
        }
    };

    return { key: 'vrocket', lesson: lesson };
});
