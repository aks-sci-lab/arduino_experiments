/* 🎬 발표 보기 설명 화면 — 교사 연수 "웹앱 하나로 끝내는 과학실험 수업 설계 및 평가: Claude Code와 하네스 엔지니어링 활용"
   (2026-12-09 선생님 요청, 새 하네스 초안 /mnt/project-files/agents-slim · 하네스 분석 보고서를 내용으로)
   형식은 js/lesson-slides.js 맨 위. 같은 약속: 한 장에 일 하나 · 칠판 글 80자 안('🔧 선생님용' 빼고) · 같은 것 두 번 묻지 않기.

   대상·시간(가정 — 바꾸기 쉬움): 초보·중급 교사 20~30명, 노트북 한 대씩, 4명 1조, 약 2시간
     시작   — 비유(AI = 우리 교실을 모르는 아이) · 세 원칙          (≈ 14분)
     1부    — 학생이 되어 플랑크 수업 체험                          (≈ 28분)
     2부    — 같은 수업을 교사 눈으로 (설명 장·📋 진행 상황·성공 기준) (≈ 25분)
     3부    — 갈래: 🌱 부탁 글 쓰기 / 🌳 하네스 규칙 고르기          (≈ 40분)
     마무리 — 세 원칙 다시 · 우리 학교에서 해 볼 것                    (≈ 13분)

   key 가 'my-tr-…' 인 장 = 참여 교사 노트북에 답 칸(resp), 전자칠판에 수·막대·글 모음.
   그 밖의 key(tr-three·tr-criteria·tr-shortcut) = 참여 교사 화면(projects/training.html)의 [data-lesson-answer] 와 짝 — 풀이를 열면 함께 열림. */
(function (root, factory) {
    var data = factory();
    if (typeof module === 'object' && module.exports) module.exports = data;
    if (root) {
        var LC = root.LessonContent || (root.LessonContent = { _wait: {}, add: function (k, v) { this._wait[k] = v; } });
        LC.add(data.key, data.lesson);
    }
})(typeof self !== 'undefined' ? self : typeof globalThis !== 'undefined' ? globalThis : null, function () {
    'use strict';

    // AI = 뭐든 할 수 있지만 우리 교실 사정은 모르는 아이
    var SVG_CHILD = '<svg viewBox="0 0 340 170" role="img" aria-label="무엇이든 할 수 있다고 말하는 아이와, 물음표가 붙은 우리 교실">' +
        '<circle cx="80" cy="62" r="34" fill="#ffe0b2" stroke="#37474f" stroke-width="3"/>' +
        '<circle cx="68" cy="58" r="4" fill="#37474f"/><circle cx="92" cy="58" r="4" fill="#37474f"/>' +
        '<path d="M66 76 Q80 88 94 76" stroke="#37474f" stroke-width="3" fill="none"/>' +
        '<path d="M46 150 Q80 96 114 150 Z" fill="#90caf9" stroke="#37474f" stroke-width="3"/>' +
        '<rect x="116" y="14" width="124" height="40" rx="12" fill="#e3f2fd" stroke="#1565c0" stroke-width="2.5"/>' +
        '<text x="178" y="40" text-anchor="middle" font-size="15" font-weight="700" fill="#1565c0">다 할 수 있어요!</text>' +
        '<rect x="232" y="76" width="96" height="78" rx="6" fill="#fff8e1" stroke="#37474f" stroke-width="3"/>' +
        '<path d="M232 76 L280 50 L328 76" fill="#ffcc80" stroke="#37474f" stroke-width="3"/>' +
        '<text x="280" y="126" text-anchor="middle" font-size="40" font-weight="700" fill="#c62828">?</text>' +
        '<text x="280" y="168" text-anchor="middle" font-size="14" fill="#37474f">우리 교실</text></svg>';
    // AGENTS.md 450줄(진행 기록 68 %) → 약 100줄
    var SVG_SLIM = '<svg viewBox="0 0 340 150" role="img" aria-label="예전 안내문 450줄 가운데 진행 기록이 68 퍼센트, 새 안내문은 약 100줄">' +
        '<g font-size="14" font-family="sans-serif" fill="#37474f">' +
        '<text x="8" y="44">예전</text><rect x="56" y="24" width="270" height="32" fill="#cfd8dc"/><rect x="56" y="24" width="184" height="32" fill="#ef9a9a"/>' +
        '<text x="148" y="45" text-anchor="middle" font-weight="700" fill="#b71c1c">지난 기록 68 %</text><text x="300" y="45" text-anchor="middle" font-weight="700">450줄</text>' +
        '<text x="8" y="104">새</text><rect x="56" y="84" width="60" height="32" fill="#a5d6a7"/><text x="124" y="105" font-weight="700" fill="#1b5e20">약 100줄 · 꼭 지킬 것 6개</text>' +
        '</g></svg>';

    var lesson = {
        title: '웹앱 하나로 끝내는 과학실험 수업 (교사 연수)',
        stages: {
            /* ===== 시작 ===== */
            intro: [
                { kind: 'why', min: 2, title: '🧪 웹앱 하나로 끝내는 과학실험 수업',
                    body: '<p>설계부터 평가까지,<br><b>Claude Code</b> 와 <b>하네스</b>로.</p>',
                    note: '인사·강사 소개. 노트북으로 QR(띠의 📱 QR)을 찍거나 수업 코드를 넣게 하고, 조·번호만 고르게 합니다(이름 없음). 들어온 수는 아래 띠에서 봅니다.' },
                { kind: 'ask', min: 3, title: '🙋 AI 에게 일을 맡겨 본 적 있나요?', key: 'my-tr-start', mode: 'phone',
                    ask: '수업 준비에 AI 를 얼마나 써 봤나요?',
                    resp: { type: 'pick', choices: ['아직 없어요', '질문만 해 봤어요', '자료를 만들어 봤어요', '앱까지 만들어 봤어요'] },
                    reveal: '<p>처음인 분도, 앱을 만든 분도<br>오늘 <b>한 가지씩</b> 가져가요.</p>',
                    note: '막대를 보고 3부 갈래(🌱 처음 / 🌳 써 봄) 비율을 미리 짐작합니다. 앞 두 칸이 많으면 🌱 시간을 넉넉히.' },
                { kind: 'concept', min: 3, title: '🧒 AI 는 이런 아이예요',
                    body: '<p>뭐든 할 수 있지만 <b>우리 교실 사정은 몰라요</b>.</p><p>모르는 것도 아는 듯 말해요.</p>',
                    img: SVG_CHILD,
                    note: '"다 안다"가 아니라 "우리 학교·우리 학생·우리 코드를 모른다"가 핵심. 그래서 맥락(안내문)을 줘야 합니다.' },
                { kind: 'ask', min: 4, title: '🤔 이런 아이에게 일을 맡기려면?', key: 'tr-three',
                    ask: '꼭 줘야 할 것 세 가지는 무엇일까요?',
                    reveal: '<p>🔒 꼭 지킬 규칙은 <b>적게</b></p><p>🎯 이룰 결과는 <b>정확하게</b></p><p>✅ 확인은 <b>반드시</b></p>',
                    note: '옆 선생님과 30초 이야기 → 두세 분 답을 듣고 풀이. 규칙이 많을수록 규칙을 지키느라 본질이 흐려지고, 결과만 주면 지름길을 써서 "확인하는 어른"이 필요합니다. 이 세 줄이 오늘의 하네스입니다.' },
                { kind: 'how', min: 2, title: '🗺 오늘 순서 (약 2시간)',
                    body: '<ol><li>1부 학생이 되어 체험 · 30분</li><li>2부 교사 화면 뜯어보기 · 25분</li><li>3부 만들어 보기 · 40분</li><li>마무리 · 15분</li></ol>',
                    note: '시간·인원은 가정입니다. 짧은 연수면 3부를 🌱 하나로, 1부 체험을 10분으로 줄이세요.' }
            ],
            /* ===== 1부: 학생이 되어 체험 ===== */
            p1: [
                { kind: 'how', min: 3, title: '🎓 지금부터 여러분은 고2 학생',
                    body: '<p>앞 화면 QR 로 <b>플랑크 상수</b> 수업에 들어가요.</p><p>조·번호만 골라요.</p>',
                    note: '다른 탭에 플랑크 수업을 미리 만들어 둡니다(교사 화면 ➕ 새 수업 → 큰 QR). 장비가 없으면 응답만 해도 충분합니다. 참여 노트북 1부 탭에 수업 코드 칸이 있어요.' },
                { kind: 'how', min: 2, title: '👀 체험하며 볼 것 세 가지',
                    body: '<ol><li>내 화면에 언제 무엇이 뜨나</li><li>앞 화면에 무엇이 모이나</li><li>선생님은 무엇을 누르나</li></ol>',
                    note: '참여 노트북 1부 탭에 같은 체크 목록이 있습니다. 보이는 대로 눌러 두게 하세요.' },
                { kind: 'how', min: 15, title: '🔬 플랑크 수업 체험 (15분)',
                    body: '<p>먼저 보기 물음 → 개념 → 응답 → 모아 보기</p>',
                    note: '플랑크 수업 탭의 🎬 발표 보기로 1 목적 3장 + 2 이론 앞 2~3장, 응답 물음 하나(어느 LED 가 먼저 켜질까)를 실제로 진행합니다. 📋 진행 상황 팝업도 한 번 띄워 보여 주고, 이 연수 탭으로 돌아옵니다.' },
                { kind: 'ask', min: 3, title: '🧩 방금 수업에서 가장 눈에 띈 것은?', key: 'my-tr-saw', mode: 'phone',
                    ask: '학생으로서 가장 눈에 띈 것 하나를 골라요',
                    resp: { type: 'pick', choices: ['앞 화면에 답이 바로 모임', '내 화면이 저절로 바뀜', '풀이가 나중에 열림', '조별 진행이 보임'] },
                    reveal: '<p>모두 <b>정해 둔 결과</b>에 맞춰 만든 장치예요.</p>' },
                { kind: 'concept', min: 3, title: '📱 학생 기기는 응답만, 설명은 앞 화면',
                    body: '<p>설명은 전자칠판에서, 학생 기기는 <b>답하고 재는 곳</b>.</p><p>그래서 눈이 앞을 봐요.</p>',
                    note: '이 문장은 실제로 선생님(강사)이 AI 에게 준 결정입니다(2026-11-23). 한 줄 결정이 모든 실험 화면을 바꿨습니다.' },
                { kind: 'concept', min: 2, title: '✅ 웹앱 하나로 끝나는 것',
                    body: '<p>설명 · 응답 모으기 · 측정 · 분석 · 보고서 · 평가 자료</p>',
                    note: '실험 9개가 같은 틀: 플랑크·양자점·열평형·말루스·전자기 유도·자유낙하·이상기체·진자·로켓.' }
            ],
            /* ===== 2부: 교사 화면 뜯어보기 ===== */
            p2: [
                { kind: 'how', min: 3, title: '🔍 같은 수업을 교사 눈으로', mode: 'phone',
                    body: '<p>노트북 2부에서 <b>🧪 개발자 모드</b>를 열어요.</p><p>로그인 없이 예시 수업이 보여요.</p>',
                    note: '개발자 모드: projects/class-teacher.html?demo=1 — 진짜 학생 자료에 닿지 않고, 새로고침하면 처음으로. 예시 수업 하나를 골라 🎬 발표 보기를 눌러 보게 합니다.' },
                { kind: 'concept', min: 3, title: '📖 설명 장 한 장의 약속',
                    body: '<p>한 장에 일 하나 · 글 80자 안 · 같은 것 두 번 묻지 않기</p>',
                    note: '"분량이 너무 많은 것 같아"라는 말을 AI 가 지킬 수 있는 숫자로 바꾼 것. 지금 보는 연수 장도 이 약속을 지킵니다.' },
                { kind: 'concept', min: 4, title: '📋 진행 상황 = 수업 중 평가',
                    body: '<p>조별 지금 단계 · ⚠ 챙길 조 · 📤 보낸 조</p><p>돌아다니지 않아도 막힌 조가 보여요.</p>',
                    note: '개발자 모드 발표 보기 띠의 📋 진행 상황을 함께 눌러 봅니다. "챙길 조"의 기준(조작 변인을 안 바꿈·한 번만 잼·아직 안 보냄)도 결과 기준으로 정한 것입니다.' },
                { kind: 'ask', min: 4, title: '🎯 좋은 수업인지 어떻게 판정할까?', key: 'tr-criteria',
                    ask: '판정 기준은 언제 정해야 할까요?',
                    reveal: '<p><b>수업 전에</b> 성공 기준을 숫자로 정하고,<br>그 표로만 판정해요.</p>',
                    note: '끝난 뒤에 기준을 정하면 결과에 맞춰 기준이 휘어집니다. 학생 평가의 루브릭과 같아요.' },
                { kind: 'concept', min: 3, title: '📊 실제 예: 플랑크 성공 기준 13개',
                    body: '<p>전자칠판 넘침 0 · 응답 수 = 조 수 · 50분 안 LED 5개 …</p><p>풀림 10 · 절반 3 → 고친 뒤 13</p>',
                    note: '기준표 전문: docs/virtual-class/scenario/planck*.md. 다른 7개 수업도 같은 틀로 판정했습니다.' },
                { kind: 'concept', min: 3, title: '🤖 가상 수업: AI 교사 · AI 학생',
                    body: '<p>AI 가 학생이 되어 <b>화면만 보고</b> 수업해요.</p><p>막힌 곳 = 고칠 곳</p>',
                    note: '학생 역할 AI 는 코드를 보지 않고, 일부러 "화면을 안 읽는 학생"·"먼저 답해 버리는 학생"도 넣습니다. 측정값은 일부러 단위 실수·이상값을 심어 짭니다.' },
                { kind: 'ask', min: 5, title: '✍️ 우리 수업 성공 기준 하나', key: 'my-tr-goal', mode: 'phone',
                    ask: '다음 수업의 성공 기준 하나를 숫자를 넣어 써 보세요',
                    resp: { type: 'text' },
                    reveal: '<p>숫자가 있으면 <b>AI 도, 나도</b> 같은 기준으로 봐요.</p>',
                    note: '예: "모든 조가 25분 안에 측정값 5개 이상", "응답 수 = 조 수". 두세 개를 골라 소리 내어 읽고 숫자로 다듬어 줍니다.' }
            ],
            /* ===== 3부: 만들어 보기 (갈래) ===== */
            p3: [
                { kind: 'how', min: 3, title: '🛤 두 갈래로 나눠요', mode: 'phone',
                    body: '<p>🌱 처음이에요 → Claude 에게 부탁 글 쓰기</p><p>🌳 써 봤어요 → 하네스 규칙 고르기</p>',
                    note: '참여 노트북 3부 탭 위에서 갈래를 고릅니다. 같은 조 안에서 달라도 괜찮아요.' },
                { kind: 'concept', min: 4, title: '🌱 부탁 글은 세 칸',
                    body: '<p>🔒 꼭 지킬 것 · 🎯 이룰 결과 · ✅ 확인 방법</p>',
                    note: '노트북에서 예시 조각을 칸으로 끌어 놓으면 부탁 글이 저절로 만들어지고 📋 복사할 수 있습니다. 실제 Claude 에 붙여 넣어 보게 해도 됩니다.' },
                { kind: 'concept', min: 3, title: '📏 흐린 말을 숫자로',
                    body: '<p>"분량이 많아" → <b>한 장 80자 · 8장 · 45분</b></p><p>로켓 설명 장 27 → 18장</p>',
                    note: '"직관적으로" → "375px 에서 가로 스크롤 0 · 단추 44px". 결과를 정확하게 = 확인할 수 있게.' },
                { kind: 'concept', min: 3, title: '🌳 우리 하네스: 450줄 → 약 100줄',
                    body: '<p>안내문의 68 % 가 지난 기록이었어요.</p><p>빼도 AI 는 똑같이 잘해요.</p>',
                    img: SVG_SLIM,
                    note: '예전 AGENTS.md 는 약 23만 자, 매 세션 통째로 읽었습니다. 새 안내문은 꼭 지킬 것 6개 + 작업 순서 + 더 읽을 곳 표. 같은 순서를 다섯 곳에 따로 적어 서로 부딪히던 줄도 사라졌습니다.' },
                { kind: 'ask', min: 3, title: '⚠ 결과만 정하면 생기는 일', key: 'tr-shortcut',
                    ask: '"시험을 통과시켜" 라고만 하면 아이는 어떤 지름길을 쓸까요?',
                    reveal: '<p>시험 자체를 고쳐 버려요.<br>그래서 <b>확인하는 어른</b>이 필요해요.</p>',
                    note: '실제 사례: 글자만 찾던 시험을 동작 시험으로 바꾸고, 제품을 일부러 예전처럼 되돌려 시험이 정말 실패하는지 봤습니다(11-27).' },
                { kind: 'concept', min: 3, title: '✅ 확인을 확인하기',
                    body: '<p>일부러 망가뜨려 시험이 잡는지 봐요.</p><p>만든 AI ≠ 확인하는 AI ≠ 승인하는 사람</p>',
                    note: '머지 = 배포라서 사람 승인 없이는 머지하지 않습니다. 지금까지 승인 없이 나간 배포 0번.' },
                { kind: 'how', min: 18, title: '🛠 활동 (18분)', mode: 'phone',
                    body: '<p>노트북 3부에서 갈래를 골라 해 봐요.</p><p>다 하면 ✅ 다 했어요.</p>',
                    note: '🌱: 부탁 글 세 칸 채우기 → 복사. 🌳: 규칙 카드 12장을 네 칸으로 끌어 놓기 → 새 안내문과 맞춰 보기. 돌아다니며 🔒 칸에 7장 넘게 넣은 분께 "이걸 어기면 되돌릴 수 없나요?" 물어보세요.' },
                { kind: 'ask', min: 3, title: '🗳 이 줄은 어디에 둘까요?', key: 'my-tr-rule', mode: 'phone',
                    ask: '"머지하면 바로 배포돼요. 승인 없이 머지하지 않아요."',
                    resp: { type: 'pick', choices: ['🔒 꼭 지킬 것', '🎯 이룰 결과', '✅ 확인', '🗑 빼도 됨'], answer: 0 },
                    reveal: '<p><b>🔒 꼭 지킬 것</b> — 어기면 되돌리기 어려운 일만 여기에.</p>' }
            ],
            /* ===== 마무리 ===== */
            wrap: [
                { kind: 'concept', min: 3, title: '🧒 다시, 아이에게 일 맡기기',
                    body: '<p>꼭 지킬 규칙은 <b>적게</b></p><p>이룰 결과는 <b>정확하게</b></p><p>확인은 <b>반드시</b></p>',
                    note: '1부에서 본 장치 = 결과, 2부 기준표·가상 수업 = 확인, 3부 안내문 = 규칙. 오늘 본 것을 세 줄에 다시 붙여 줍니다.' },
                { kind: 'concept', min: 3, title: '🔧 우리 하네스의 남은 빈 곳',
                    body: '<p>PR 마다 시험 자동 실행 → 통과해야 배포</p><p>"돌렸다"는 말 대신 기계가 확인</p>',
                    note: '하네스 분석 보고서의 개선 1번. 잘된 점(승인 없는 배포 0, 숫자 기준, 수업 전 기준표)과 함께 "완벽한 하네스는 없고 고쳐 가는 것"을 강조.' },
                { kind: 'ask', min: 5, title: '✍️ 우리 학교에서 먼저 해 볼 한 가지', key: 'my-tr-next', mode: 'phone',
                    ask: '다음 주에 해 볼 것 하나를 써 주세요',
                    resp: { type: 'text' },
                    reveal: '<p>작게 시작해서, <b>확인하며</b> 늘려 가요.</p>' },
                { kind: 'why', min: 2, title: '🙏 고맙습니다',
                    body: '<p>사이트 aks-sci-lab.web.app</p><p>오늘 노트북 화면은 다시 열어 볼 수 있어요.</p>',
                    note: '연수 화면 주소: projects/training.html (수업 없이 열면 혼자 보기 — 활동은 이 브라우저에 남음).' }
            ]
        }
    };
    return { key: 'training', lesson: lesson };
});
