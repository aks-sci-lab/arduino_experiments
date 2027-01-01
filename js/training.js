/* 교사 연수 참여 화면 (projects/training.html, 2026-12-09, 12-15 4교시로, 12-28 실험 70 % · 돌아보기 30 % 로 — 돌아보기는 4교시에 모음)
   - 2027-01-02 사용자 카드 '1교시 미리 보기 + 보내 보기': 학생 AI 칸은 3교시로, 부탁 글에 수업 조건 칸 · ✏️ 보내고 고치기 팝업
   - 단계 = 시작·1교시 로켓 실험·2교시 로켓 평가 · 플랑크 설계·3교시 플랑크 측정 · 평가·4교시 돌아보기·마무리 (전자칠판 설명 장은 js/lesson-content/training.js)
     1~3교시는 실험(고등 발포 비타민 로켓 · 플랑크 수업을 이 화면 위에 엶), 4교시는 돌아보기 칸을 한 화면에 모음. 예전 4교시 실습은 마무리의 '가져갈 자료' 탭(#tr-take)
   - 수업(?c=)이면 ClassShare: 강사가 연 단계만, 👀 전자칠판 띠·응답 물음 응답 칸·풀이 전 가리기([data-lesson-answer])
   - 활동(체크·부탁 글·규칙 카드)은 이 브라우저(localStorage)에만. 서버로 보내는 것은 진행 신호(단계·한 활동 수·✅ 활동 완료)뿐
   - 2026-12-22 사용자 '초등생 같은 말투는 수정 · 내용에 오류가 있거나 예시가 적절한지 확인': 참여자가 교사이므로 화면 글은 합니다체 · 개조식,
     숫자(예전 안내문 458줄 · 241KB, 진행 기록 195건)는 옛 파일에서 다시 세어 고침. 공통 안내 띠 글은 ClassShare words 로 바꿈
   - 끌어 놓기는 마우스·손가락 모두(pointer 이벤트). 누르고 → 칸을 눌러도 됨(키보드 Enter 도)
   - 2026-12-29 사용자 '내 수업 첫걸음으로 바꿈' · '일상생활에서 잘 쓰지 않는 말투가 많아': 🌱 부탁 글은 참여 교사 자신의 실험으로(할 일 첫 줄 = 직접 입력, 조각도 새 실험 화면에 맞는 것으로),
     확인 항목 · 안내 글은 평소 쓰는 말로(따옴표 안의 화면 이름은 그 화면 그대로) */
(function () {
    'use strict';
    var KEY = 'training-v2';   // v2 (2026-12-28): 체크 목록이 새 시간표로 바뀜 → 예전 체크가 다른 항목에 붙지 않게 새 이름
    var $ = function (id) { return document.getElementById(id); };
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

    // ---------- 내용 ----------
    // 확인 항목: 따옴표 안의 글 · 단추 이름은 실제 화면에 보이는 그대로 (로켓 · 플랑크 수업 화면의 띠 · 단추는 학생용 말투 그대로)
    var CHECKS = {
        // 1교시 로켓 실험 ① 설계 · 측정 · 가설 검증 (1 목적 ~ 6 결과)
        rocket: ['전자칠판을 볼 차례에는 내 화면에 \'👀 앞 화면 보기\' 가 표시됨', '응답 질문이 내 화면에 열리고, 내 응답이 전자칠판의 막대에 반영됨', '변인 카드: 바꿀 것 하나를 선택하면 나머지는 🔒 통제 변인으로 잠김', '5. 데이터: \'💾 이 회차 저장\' 을 누른 회차가 같은 조의 다른 화면에도 표시됨', '발사하지 못한 조건은 \'🧪 연습용 값 만들기\' 로 채움', '6. 결과: ⚖️ 가설 판정 도우미가 우리 조 측정값으로 채워짐 (🧪 연습용 값은 따로 표시됨)'],
        // 2교시 ① 로켓 평가 (7 결론 · 보고서 AI · 교사 역할) — 2026-12-29 학생 AI 규칙: "대신 써 줘" 는 화면이 보내지 않음 · 내 생각 먼저 · 힌트만 (js/report-ai.js quickReject · GATE_RULES)
        rocketEval: ['7. 결론: \'📌 보고서 쓰기 약속\' 과 \'📋 평가 기준 · 우리 조 점검\' 을 확인함', '\'결론 및 검토\' 탭의 🤖 AI에게 묻기 "결론을 대신 써 줘": 화면이 보내지 않고 남은 질문 횟수가 그대로임', '과정을 묻는 질문: 내 생각을 먼저 쓰고 질문하면 AI 가 답 대신 힌트를 줌', '붙여넣기: 차단되고 횟수가 기록됨', '제출·인쇄 탭의 📤 최종 제출을 누름', '교사 역할: 개발자 모드의 📋 진행 상황에서 조별 단계와 챙길 조 줄을 확인함'],
        // 2교시 ② 플랑크 실험 ① 예상과 설계 (1 목적 ~ 5 데이터 첫 장) — 수업에서는 변인 카드를 고르지 않아도 다음 단계가 열리므로(js/report-ai.js classLed) '잠김'이라고 쓰지 않음
        planck: ['전자칠판에서 답이 공개된 뒤에만 내 화면에서도 답을 볼 수 있음', '변인 카드: 바꿀 것 \'빛의 진동수 (LED 색)\' 를 선택하고 문턱 전압의 변화를 예상함', '4. 실험 과정: \'③ 회로 꾸미기\' 그림으로 회로를 확인함'],
        // 3교시 ① 플랑크 실험 ② 측정과 h 구하기 (5 데이터 · 6 결과)
        planckData: ['5. 데이터: ① V_LED · ② V_R 를 입력하고 ✅ 기록을 누름', '기록한 값이 표와 I–V 그래프에 바로 표시됨', '기록한 값이 자동으로 선생님께 전송되고(✅ 선생님께 보냄) 같은 조의 다른 화면에도 표시됨', '6. 결과: \'🏫 반 전체 값 모으기\' 로 다른 조가 잰 색을 가져오고, 그래도 빈 LED 는 \'🧪 재지 않은 LED 에 연습용 값 넣기\' 로 채움', '6. 결과: 그래프의 기울기에서 플랑크 상수 h 가 계산됨'],
        // 3교시 ② 플랑크 평가 (7 결론 · 보고서 AI: 계산 요청 → 다시 묻기 → 검증 메모 · 🎓 AI 디펜스)
        planckEval: ['\'데이터 분석\' 탭의 🤖 AI에게 묻기 "h 를 계산해 줘": AI 가 계산해 주지 않고 질문을 고칠 방향을 알려 줌 (횟수 그대로)', '다시 묻기: \'내 초안 (위 글)\' · \'코드로 계산한 결과\' 를 함께 보내면서 질문을 수정하면 힌트를 받음', '받은 답 아래 \'✍️ 검증·수정 메모\' 에 한 줄을 작성함', '제출·인쇄 탭의 📤 최종 제출을 누름', '🎓 디펜스 시작: 질문에 말(🎤)이나 글로 답하고 📤 답 보내기를 누름'],
        // 가져갈 자료 A: 연수 뒤에 내 수업을 고쳐 보는 활동 (예전 4교시 실습 A, 2026-12-28 평가 계획서를 더함)
        take: ['교사 화면에 구글 로그인하기', '✨ 내 수업 하나 만들기', '✏️ 실험 페이지의 글 하나 수정하기', '💬 AI 채팅으로 글 하나 수정하기 (AI 키가 있을 때)', '📖 설명 화면이나 응답 질문 하나 수정하기', '📝 평가 계획서: 채점 기준표의 평가 요소 하나 수정하기']
    };
    // 🌱 부탁 글 조각: z = 잘 맞는 칸 (점검 때 살짝 알려 줌, 막지는 않음)
    //   c1: 이 사이트는 학생 이름은 받되(그 수업 주인 교사만 읽음) 학번 · 성별은 받지 않음 — 예전 조각 '이름·학번은 받지 않아요'는 사이트 규칙과 달랐음
    //   2026-12-29 '내 수업 첫걸음': 이 사이트를 고치는 조각(다른 실험 화면은 수정하지 않음 · 전자칠판 한 장 80자)을 내 실험 화면을 새로 부탁할 때 쓰는 조각으로 바꿈
    //   (projects/claude-code-start.html '③ 첫 부탁 글' 예시와 같은 모양). id · 칸은 그대로라 저장해 둔 자리는 그대로 맞음
    var CHIPS = [
        { id: 'c1', t: '학생의 학번 · 성별은 수집하지 않음', z: 'rule' },
        { id: 'c2', t: '설치 없이 웹 페이지 하나로 만들기', z: 'rule' },
        { id: 'c3', t: '제가 확인하기 전에는 공개하지 않음', z: 'rule' },
        { id: 'c4', t: '측정값 10줄을 입력하면 그래프가 그려짐', z: 'goal' },
        { id: 'c5', t: '학생 폰에서 가로 스크롤 없이 보임', z: 'goal' },   // 2026-12-29: '폭 375px' 는 교사에게 낯선 말이라 뺌(가상 수업의 두 참여 교사 모두 뜻을 모름)
        { id: 'c6', t: '3번 측정한 값의 평균이 계산됨', z: 'goal' },
        { id: 'c7', t: '한 차시(45~50분) 안에 끝나는 분량', z: 'goal' },
        { id: 'c8', t: '완성된 화면 사진 보여 주기', z: 'check' },
        { id: 'c9', t: '예시 값으로 계산 결과 보여 주기', z: 'check' },
        { id: 'c10', t: '학생 역할로 해 보고 어려운 부분 알려 주기', z: 'check' },
        { id: 'c11', t: '보기 좋게 잘 만들기', z: 'vague' },
        { id: 'c12', t: '알아서 다 하기', z: 'vague' }
    ];
    // 🌳 예전 AGENTS.md(2026-12-09 나누기 직전: 458줄 · 241KB, 진행 기록 195건)에서 고른 문장 → 새 안내문(약 120줄)에서의 자리
    //   괄호 안 숫자는 옛 파일에서 센 값: 저장소 이름 바꾸기 구역 12줄(2026-11-03), 교사 업무 데스크 구역 5줄(2026-10-27)
    var CARDS = [
        { id: 'r1', t: '머지 = 배포. 사용자가 "머지해" 라고 하기 전에는 머지하지 않는다', a: 'rule', why: '되돌리기 어려운 일임(학생이 쓰는 사이트가 바로 바뀜). 새 안내문의 꼭 지킬 것 1번임.' },
        { id: 'r2', t: '비밀값(API 키)은 커밋하지 않는다 · 학번 · 성별은 받지 않는다', a: 'rule', why: '한 번 공개되면 되돌릴 수 없음. 꼭 지킬 것 3번임.' },
        { id: 'r3', t: 'main 에 직접 커밋하지 않는다', a: 'rule', why: '확인 없이 배포로 이어지는 길을 막음. 꼭 지킬 것 2번임.' },
        { id: 'r4', t: '2026-10-28: 플랑크 실험의 건전지 전압을 1~24 V 안에서 입력하도록 바꿈 (진행 기록 약 200건 가운데 하나)', a: 'drop', why: '지난 일의 기록임. 진행 기록 파일로 옮기면 되고, 매번 읽을 필요가 없음.' },
        { id: 'r5', t: '설명 장은 한 장에 일 하나 · 글 80자 안', a: 'goal', why: '모호한 표현("분량이 많다")을 숫자로 바꾼 결과 기준임.' },
        { id: 'r6', t: '375px 에서 가로 스크롤 없음 · 버튼 44px 이상', a: 'goal', why: '"직관적으로"를 확인할 수 있는 숫자로 바꾼 것임.' },
        { id: 'r7', t: 'PR 전에 node --test tests/*.test.cjs 를 모두 돌린다', a: 'check', why: '확인에 해당함(새 안내문의 \'시험\' 항목). 지금은 PR 마다 GitHub 이 자동으로 실행함.' },
        { id: 'r8', t: '새 수업은 머지 전에 가상 수업으로 성공 기준표를 판정한다', a: 'check', why: '확인에 해당함. 기준은 수업 전에 정하고, 그 기준으로만 확인함.' },
        { id: 'r9', t: '교사 업무 데스크가 다른 저장소로 독립한 경위 (2026-10-27, 5줄)', a: 'drop', why: '끝난 일임. "한 대화는 한 저장소만 다룬다" 한 줄이면 충분함.' },
        { id: 'r10', t: '저장소 이름을 바꾸는 절차 (2026-11-03, 12줄)', a: 'drop', why: '이미 끝난 일임. 남아 있으면 AI 가 다시 실행하려 할 수 있음.' },
        { id: 'r11', t: 'PR 설명을 믿지 말고 최신 main 과 합쳐 직접 확인한다', a: 'check', why: '만드는 AI 와 확인하는 AI 를 분리함. 지름길을 막는 장치임.' },
        { id: 'r12', t: '폰 센서 실험은 노트북에서 측정하지 않고 QR 로 폰에 넘긴다', a: 'goal', why: '화면 방식(결과)에 관한 약속임. 자세한 내용은 docs/ui-rules.md 에 있음.' }
    ];
    var ZONE_NAME = { rule: '🔒 꼭 지킬 것', goal: '🎯 결과 기준', check: '✅ 확인', drop: '🗑 빼도 됨' };
    var SLIM = '<ol class="tr-slim">' +
        '<li><b>머지 = 배포.</b> "머지해" 전에는 머지하지 않는다.</li>' +
        '<li><code>main</code> 에 직접 커밋하지 않는다. PC 에서 배포하지 않는다.</li>' +
        '<li>비밀값은 커밋하지 않는다. 학생 이름은 그 수업 주인 교사만 읽게, 학번·성별은 받지 않는다.</li>' +
        '<li>한 대화는 한 저장소만.</li>' +
        '<li>정할 것은 고를 수 있는 목록으로 묻는다.</li>' +
        '<li>여러 세션이 함께 고치는 파일은 바꾸기 전에 알린다.</li></ol>' +
        '<p class="note">그 아래: 작업 순서 7줄 · 시험 명령 · 코드 규칙 · 화면 방식 · <b>더 읽을 곳</b> 표(진행 기록 · UI 규칙 전문은 필요할 때만 읽음). 모두 약 120줄임. 예전 안내문은 458줄 · 241KB(약 13만 자)였고, 글자 수 기준으로 68 % 가 지난 진행 기록이었음.</p>';

    // ---------- 저장 ----------
    var st = { checks: {}, seed: { task: 0, own: '', place: {}, extra: [] }, tree: { place: {} }, sheet: {}, done: false, made: false, compared: null };
    try { var o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && typeof o === 'object') st = Object.assign(st, o); } catch (e) { /* 새로 시작 */ }
    function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* 저장 못 해도 화면은 그대로 */ } }

    // ---------- 체크 목록 ----------
    function drawChecks() {
        document.querySelectorAll('.tr-checks').forEach(function (box) {
            var k = box.getAttribute('data-list');
            box.innerHTML = CHECKS[k].map(function (t, i) {
                var on = !!st.checks[k + i];
                return '<button type="button" class="tr-check" data-c="' + k + i + '" aria-pressed="' + on + '">' + (on ? '✅' : '⬜') + ' ' + esc(t) + '</button>';
            }).join('');
        });
    }
    document.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('.tr-check');
        if (!b) return;
        var k = b.getAttribute('data-c');
        st.checks[k] = !st.checks[k]; save(); drawChecks(); progress();
    });

    // ---------- 교시마다: 연수 코드 하나로 로켓(고등 발포 비타민 로켓) · 플랑크 수업까지 (2026-12-24 사용자 '그냥 하나로 하는게 좋지 않을까') ----------
    // 연수 수업을 만들 때 두 수업도 함께 만들어지고(js/lab-store.js createClass) 그 코드가 수업 문서 setup.visits 에 있음.
    // 체험 장(key 'tr-go-<실험>'): 강사가 ▶ 를 한 번 더 눌러 전자칠판에 그 수업의 교사 화면을 열면(lesson.reveal) 이 화면에도 함께 열리고, 강사가 닫으면 함께 접힘
    //  (2026-12-24 선생님 '계속 화면이 안맞는 오류가 발생해' — 예전에는 장에 도착하자마자 이 화면만 먼저 열렸음).
    // 활동 장(key 'tr-go-<실험>-<단계>'): 전자칠판에는 할 일이 남아 있고 이 화면(전자칠판 옆 학생 화면도)은 그 단계로 바로 열림. 다음 장으로 가면 접힘.
    // key 끝의 '-<숫자>' 는 같은 수업 · 같은 단계를 여는 또 다른 장(3교시에 플랑크 수업을 이어서 엶 · 7. 결론을 여는 두 장, 2026-12-28) — key 가 달라지므로 접혔다가 다시 열림.
    // 측정값 · 응답은 그 수업에 따로 모임. 새 탭이 아니라 화면 안 틀이라 팝업 막힘이 없고 연수 자리도 그대로.
    var go = { visits: null, me: null, seat: '', key: '', on: '', seen: false, rev: false, last: null, timer: 0, frames: {} }, goBox = $('tr-go'), PRESENT = /[?&]present=1(?:&|$)/.test(location.search);
    function goExp(key) { return window.ClassCloud.visitKey(key); }   // 'tr-go-<실험>[-<단계>][-<숫자>]' → { exp, step } (전자칠판과 같은 풀이, js/class-cloud.js)
    // 자리를 고르지 않았으면 저절로 열지 않음. 팀 이름으로 들어가는 수업(가족 필름통 로켓처럼 조마다 폰 한 대)은 폰에서만 저절로 — 단추로는 열 수 있음
    //  (지금 연수의 두 수업 — 고등 발포 비타민 로켓 · 플랑크 — 은 조 · 번호 수업이라 노트북 · 폰 모두 저절로 열림)
    function goAuto(exp) { return (!!go.me || PRESENT) && (!window.ClassCloud.EXPS[exp].team || (window.LabUI && LabUI.device().kind === 'phone')); }
    function goOpen(exp, step) {
        goMe();
        var v = go.visits && go.visits[exp], e = v && window.ClassCloud.expInfo(exp); if (!e || (!go.me && !PRESENT)) return;
        var f = go.frames[exp];
        if (!f) {
            // 조 · 번호는 연수에서 고른 그대로 (다시 묻지 않음)
            if (!e.team && !PRESENT) try { localStorage.setItem('class-share:me:' + v.c, JSON.stringify({ c: v.c, jo: go.me.jo, num: go.me.num })); } catch (x) { /* 저장 못 하면 그 화면에서 고름 */ }
            f = go.frames[exp] = document.createElement('iframe');
            f.title = e.name; f.allow = 'camera; microphone; accelerometer; gyroscope; magnetometer; bluetooth; serial; fullscreen; screen-wake-lock';
            f.addEventListener('load', function () {
                // 그 화면의 '← 메인 페이지' 는 연수 화면으로 돌아오기
                try { f.contentWindow.addEventListener('click', function (ev) {
                    var a = ev.target && ev.target.closest && ev.target.closest('a[href]'); if (!a || a.target === '_blank') return;
                    if (/\/(index\.html)?$/.test(new URL(a.href, f.contentWindow.location.href).pathname)) { ev.preventDefault(); ev.stopPropagation(); goClose(); }
                }, true); } catch (x) { /* 무시 */ }
            });
            var dev = new URLSearchParams(location.search).get('device');
            f.src = '../' + e.page + '?c=' + encodeURIComponent(v.c) + '&s=' + encodeURIComponent(v.s) + (e.team ? '&team=' + encodeURIComponent(go.me.jo + '조') : '') + (dev ? '&device=' + encodeURIComponent(dev) : '') + (PRESENT ? '&present=1' : '');
            goBox.appendChild(f);
        }
        Object.keys(go.frames).forEach(function (k) { go.frames[k].hidden = k !== exp; });
        $('tr-go-name').textContent = e.icon + ' ' + e.name;
        go.on = exp; goBox.hidden = false; document.documentElement.classList.add('tr-go-on');
        goHold(f, step);
        if (step) goStep(f, step);
    }
    // '변인을 정해야' 장(4. 과정으로 바로 여는 장)에서만 변인 카드를 골라야 다음 단계로 (js/report-ai.js holdVars).
    // 카드 뒤 단계로 바로 여는 장(7. 결론)은 강사가 그 단계로 이끈 것 → 카드를 안 채운 화면도 막지 않음 (js/report-ai.js passVars, 2026-12-28)
    function goHold(f, step) { try { var h = f.contentDocument.documentElement; h.classList.toggle('rai-hold-vars', step === 'procedure'); h.classList.toggle('rai-pass-vars', !!step && step !== 'procedure'); h.classList.toggle('rai-no-toast', step !== 'procedure'); } catch (e) { /* 여는 중 */ } }
    // 그 수업의 단계로 옮김 (강사가 아직 열지 않은 단계면 열릴 때까지 1분 기다림).
    //  바로 한 번 보고 0.15초마다 다시 봄 (예전에는 0.4초 뒤에 처음 봐서, 단계가 그 직후에 열리면 0.8초 넘게 앞 단계에 머물렀음 — 2교시 첫 장처럼 연수 단계와 그 수업의 단계가 함께 열리는 장, 2026-12-28)
    function goStep(f, step) {
        var t0 = Date.now();
        clearInterval(go.timer);
        var tick = function () {
            var b = null; try { b = f.contentDocument.querySelector('nav.steps button[data-step="' + step + '"]'); } catch (e) { /* 여는 중 */ }
            if (b) goHold(f, step);
            if (b && b.getAttribute('aria-selected') !== 'true' && !b.classList.contains('cs-locked')) b.click();
            var on = b && b.getAttribute('aria-selected') === 'true';
            if (on) goScroll(f, step);
            if (on || Date.now() - t0 > 60000) clearInterval(go.timer);
        };
        go.timer = setInterval(tick, 150);
        tick();
    }
    // 할 일이 첫 화면에 보이게: 과정 = 변인 카드, 결론 = 보고서 AI (긴 단계의 아래쪽에 있음)
    function goScroll(f, step) {
        try {
            var w = f.contentWindow, p = w.document.querySelector('.step-panel[data-step="' + step + '"]');
            var el = p && p.querySelector(step === 'conclusion' ? '#rai-tabs' : '[data-rai-slot="design"]'); if (!el) return;
            var nav = w.document.querySelector('nav.steps'), top = nav && w.getComputedStyle(nav).position === 'sticky' ? nav.offsetHeight : 0;
            w.scrollTo(0, Math.max(0, el.getBoundingClientRect().top + w.scrollY - top - 12));
        } catch (e) { /* 무시 */ }
    }
    // 지금 내 자리. 조 · 번호를 바꿨으면 옛 자리로 연 화면은 버리고 다음에 새로 엶
    function goMe() {
        var me = share ? share.me() : go.me, seat = me ? me.jo + '-' + me.num : '';
        if (seat && go.seat && seat !== go.seat) { goClose(); Object.keys(go.frames).forEach(function (k) { go.frames[k].remove(); }); go.frames = {}; }
        if (seat) go.seat = seat;
        go.me = me || null;
    }
    function goClose() { clearInterval(go.timer); go.on = ''; goBox.hidden = true; document.documentElement.classList.remove('tr-go-on'); }
    // 수업 정보(두 수업의 코드 · 내 자리)나 강사의 장이 바뀔 때
    function goSync(lesson) {
        goMe();
        document.querySelectorAll('form.tr-join').forEach(function (f) { f.hidden = !!(go.visits && go.visits[f.dataset.exp]); });
        // 강사가 설명 장을 닫은 동안(로켓 · 플랑크 수업의 발표 보기로 간 때)은 그대로 둠
        if (lesson && lesson.on) {
            var was = go.key, rev = go.rev; go.key = lesson.key || ''; go.rev = !!lesson.reveal;
            if (was !== go.key) { go.seen = false; if (go.on) goClose(); }
            else if (rev !== go.rev && goExp(go.key) && !goExp(go.key).step) { go.seen = false; if (rev && go.on) goClose(); }   // 강사가 교사 화면을 열거나 닫음
        }
        var g = goExp(go.key);
        // 활동 장(그 실험의 단계를 연 장) 바로 뒤의 응답 · 교사 역할 장에서도 다시 여는 버튼을 남김: 보고서를 덜 낸 사람이 돌아갈 길이 없어 강사가 앞 장으로 되돌아가야 했음 (2026-12-30 연수 가상 검증).
        //  다음 실험 장이 나오거나 교시가 바뀌면 사라짐. 저절로 열리지는 않음(응답 칸을 가리지 않게)
        if (lesson && lesson.on) {
            if (g) go.last = g.step ? { exp: g.exp, step: g.step, stage: lesson.stage } : null;
            else if (go.last && go.last.stage !== lesson.stage) go.last = null;
        }
        var again = g ? ((g.step || go.rev) ? g : null) : go.last;
        // 여는 단추는 강사가 그 실험을 열어 둔 동안에만 (저절로 열리므로 참여 교사가 먼저 누를 일이 없음 — 실수로 닫았을 때 다시 여는 길. 2026-12-29 사용자 '참여교사한테 이게 필요할까')
        document.querySelectorAll('.tr-enter').forEach(function (b) { b.hidden = !(again && again.exp === b.dataset.exp && go.visits && go.visits[again.exp]); b.disabled = !go.me; });
        if (g && (g.step || go.rev) && !go.seen && go.visits && go.visits[g.exp] && goAuto(g.exp)) { go.seen = true; goOpen(g.exp, g.step); }
    }
    document.querySelectorAll('.tr-enter').forEach(function (b) { b.addEventListener('click', function () { goOpen(b.dataset.exp); }); });
    $('tr-go-close').addEventListener('click', goClose);

    // ---------- 1 · 2교시: 수업 코드로 학생 화면 열기 (두 수업이 함께 만들어지지 않은 예전 연수 수업 · 수업 없이 연 화면. index.html 과 같은 길) ----------
    document.querySelectorAll('form.tr-join').forEach(function (f) { f.addEventListener('submit', function (e) {
        e.preventDefault();
        var CC = window.ClassCloud, code = CC.normalizeClass(f.querySelector('.tr-code').value);
        if (!CC.isClassCode(code)) { popup('수업 코드', '<p>수업 코드는 "반-숫자 4개" 형식임(예: 2-4821). 전자칠판의 QR 을 찍어도 됨.</p>'); return; }
        var w = window.open('', '_blank');   // 팝업 막힘을 피하려고 먼저 엶
        CC.joinInfo('lab:', code).then(function (r) {
            var exp = r.ok && CC.expInfo(r.exp);
            if (!exp) { if (w) w.close(); popup('수업을 찾지 못함', '<p>' + esc(r.ok ? '이 화면에서 열 수 없는 수업임.' : r.error) + '</p><p>전자칠판의 QR 을 찍어 입장하기.</p>'); return; }
            var url = '../' + exp.page + (exp.page.indexOf('?') >= 0 ? '&' : '?') + 'c=' + encodeURIComponent(code) + (r.space ? '&s=' + encodeURIComponent(r.space) : '');
            if (w) w.location = url; else location.href = url;
        });
    }); });

    // ---------- 끌어 놓기 (마우스·손가락 공용) ----------
    // board: { tray, zones(root), items(id→글), place(id→zone|''), onChange }
    function makeBoard(b) {
        var picked = null;
        function chipHtml(id) {
            var it = b.items[id];
            return '<button type="button" class="tr-chip' + (picked === id ? ' picked' : '') + (it.cls ? ' ' + it.cls : '') + '" data-id="' + esc(id) + '"' + (it.own ? ' data-own="1"' : '') + '>' + esc(it.t) + (it.mark || '') + '</button>';
        }
        function draw() {
            var ids = Object.keys(b.items);
            b.tray.innerHTML = ids.filter(function (id) { return !b.place[id]; }).map(chipHtml).join('') || '<p class="note tr-empty">모두 놓음.</p>';
            b.zones.querySelectorAll('.tr-zone').forEach(function (z) {
                // 칸 안의 순서 = 놓은 순서 (2026-12-29: 부탁 글에 나오는 순서와 같게 — 가상 수업에서 칸과 글의 순서가 달랐음)
                var k = z.getAttribute('data-zone'), here = Object.keys(b.place).filter(function (id) { return b.place[id] === k && b.items[id]; });
                z.querySelector('.tr-drop').innerHTML = here.map(chipHtml).join('') || '<span class="tr-hint">여기에 놓기</span>';
                z.classList.toggle('ready', !!picked);
            });
            b.tray.classList.toggle('ready', !!picked);
            if (b.onDraw) b.onDraw();
        }
        function put(id, zone) {
            if (!b.items[id]) return;
            delete b.place[id];   // 지웠다 다시 넣어야 맨 뒤(방금 놓은 자리)에 놓임
            if (zone) b.place[id] = zone;
            picked = null; b.onChange(); draw();
        }
        // 폰(폭 700px 미만): 조각 상자와 칸이 위아래로 멀리 떨어져 있어서, 조각을 누르면 팝업에서 칸을 선택함
        //   (2026-12-29 '내 수업 첫걸음': 부탁 글을 연수 시간에 직접 쓰게 되어, 폰에서도 화면을 오르내리지 않게. 끌어 놓기는 그대로 됨)
        // 칸 이름: 제목에서 작은 글(적게 · 3개까지 …)을 뺀 것
        function zoneName(z) { var h = z.querySelector('h3').cloneNode(true), sm = h.querySelector('small'); if (sm) sm.remove(); return h.textContent.trim(); }
        function narrow() { return !!(window.matchMedia && window.matchMedia('(max-width: 699px)').matches && window.LabKit && window.LabKit.pick); }
        function askZone(id) {
            var items = [], now = b.place[id] || '';
            b.zones.querySelectorAll('.tr-zone').forEach(function (z) { items.push({ label: zoneName(z), value: z.getAttribute('data-zone') }); });
            if (now) items.push({ label: '↩ 조각 상자로 되돌리기', value: '' });
            asking = window.LabKit.pick('어느 칸에 놓을까?', items, { text: b.items[id].t, value: now || undefined });
            asking.then(function (v) { asking = null; if (v != null && v !== now) put(id, v); });
        }
        var asking = null;   // 열려 있는 칸 선택 창(강사가 장을 넘기면 닫음 — 아래 closePick)
        // 누르고 → 칸 누르기
        function onClick(e) {
            var chip = e.target.closest('.tr-chip');
            if (drag.moved) { drag.moved = false; return; }
            if (chip) {
                var id = chip.getAttribute('data-id');
                if (narrow()) { askZone(id); return; }
                // 조각을 고른 채 칸 안의 다른 조각을 누르면 그 칸에 놓음 (2026-12-29 가상 수업: 칸이 조각으로 차 있으면 빈 곳을 누르기 어려워, 놓으려던 조각 대신 칸 안의 조각이 선택되었음)
                var inZ = chip.closest('.tr-zone');
                if (picked && picked !== id && inZ) { put(picked, inZ.getAttribute('data-zone')); return; }
                // 칸 안의 조각을 다시 누르면 고른 상태 → 다른 칸·조각 상자를 눌러 옮김
                picked = picked === id ? null : id; draw();
                if (picked) { var c = b.root.querySelector('.tr-chip[data-id="' + CSS.escape(id) + '"]'); if (c) c.focus(); }
                return;
            }
            if (!picked) return;
            var z = e.target.closest('.tr-zone');
            if (z) put(picked, z.getAttribute('data-zone'));
            else if (e.target.closest('.tr-tray')) put(picked, '');
        }
        b.root.addEventListener('click', onClick);
        // 끌기
        var drag = { id: null, ghost: null, sx: 0, sy: 0, moved: false };
        b.root.addEventListener('pointerdown', function (e) {
            var chip = e.target.closest('.tr-chip');
            if (!chip || e.button > 0) return;
            drag.id = chip.getAttribute('data-id'); drag.sx = e.clientX; drag.sy = e.clientY; drag.moved = false; drag.src = chip;
        });
        window.addEventListener('pointermove', function (e) {
            if (!drag.id) return;
            if (!drag.ghost) {
                if (Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) < 8) return;
                drag.ghost = drag.src.cloneNode(true); drag.ghost.classList.add('tr-ghost');
                drag.ghost.style.width = drag.src.offsetWidth + 'px';
                document.body.appendChild(drag.ghost); drag.src.classList.add('dragging'); drag.moved = true;
                document.documentElement.classList.add('tr-dragging');
            }
            e.preventDefault();
            drag.x = e.clientX; drag.y = e.clientY; autoScroll();
            drag.ghost.style.left = (e.clientX - drag.ghost.offsetWidth / 2) + 'px';
            drag.ghost.style.top = (e.clientY - 22) + 'px';
            var over = document.elementFromPoint(e.clientX, e.clientY);
            b.root.querySelectorAll('.tr-zone, .tr-tray').forEach(function (z) { z.classList.toggle('over', !!over && z.contains(over)); });
        }, { passive: false });
        // 화면 위·아래 끝으로 끌면 페이지가 따라 움직임 (2026-12-21 4교시 연수 가상 수업: 1366×768 에서 🌳 아래 카드를 위 칸으로 못 끌었음)
        function autoScroll() {
            if (drag.timer) return;
            drag.timer = setInterval(function () {
                if (!drag.ghost) { clearInterval(drag.timer); drag.timer = null; return; }
                var bar = document.querySelector('nav.steps'), top = bar && getComputedStyle(bar).position === 'sticky' ? bar.getBoundingClientRect().bottom : 0;
                var dy = drag.y < top + 60 ? -14 : drag.y > window.innerHeight - 60 ? 14 : 0;
                if (!dy) return;
                window.scrollBy(0, dy);
                var over = document.elementFromPoint(drag.x, drag.y);
                b.root.querySelectorAll('.tr-zone, .tr-tray').forEach(function (z) { z.classList.toggle('over', !!over && z.contains(over)); });
            }, 30);
        }
        function end(e) {
            if (!drag.id) return;
            if (drag.timer) { clearInterval(drag.timer); drag.timer = null; }
            var id = drag.id; drag.id = null;
            if (!drag.ghost) return;
            drag.ghost.remove(); drag.ghost = null;
            document.documentElement.classList.remove('tr-dragging');
            b.root.querySelectorAll('.over').forEach(function (z) { z.classList.remove('over'); });
            var over = e && document.elementFromPoint(e.clientX, e.clientY), z = over && over.closest('.tr-zone'), tray = over && over.closest('.tr-tray');
            if (z && b.root.contains(z)) put(id, z.getAttribute('data-zone'));
            else if (tray && b.root.contains(tray)) put(id, '');
            else draw();
            setTimeout(function () { drag.moved = false; }, 0);
        }
        window.addEventListener('pointerup', end);
        window.addEventListener('pointercancel', function () { end(null); });
        // 키보드: 조각에서 Enter → 고름, 칸(.tr-zone)은 tabindex 로 Enter
        b.zones.querySelectorAll('.tr-zone').forEach(function (z) {
            z.tabIndex = 0; z.setAttribute('role', 'button'); z.setAttribute('aria-label', zoneName(z) + ' 칸에 놓기');
            z.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && picked && e.target === z) { e.preventDefault(); put(picked, z.getAttribute('data-zone')); } });
        });
        return { draw: draw, closePick: function () { if (asking && asking.close) asking.close(null); asking = null; } };
    }

    // ---------- 🌱 부탁 글 ----------
    var seedRoot = document.querySelector('.tab-panel[data-tab="seed"]');
    function seedItems() {
        var m = {};
        CHIPS.forEach(function (c) { m[c.id] = { t: c.t, z: c.z }; });
        (st.seed.extra || []).forEach(function (c) { m[c.id] = { t: c.t, own: true }; });
        return m;
    }
    var seed = { root: seedRoot, tray: $('tr-tray'), zones: $('tr-zones'), items: seedItems(), place: st.seed.place, onChange: function () { st.seed.place = seed.place; save(); seedTips(); progress(); } };
    var seedBoard = makeBoard(seed);
    // 글자 수: 많이 쓰면 '몇 / 최대' 를 보이고, 꽉 차면 더 들어가지 않는다고 알림 (2026-12-30 가상 검증: 60 · 120자에서 말없이 잘려 문장 뒤가 사라졌음)
    function countLen(o) {
        var el = $(o.id + '-n'), n = o.value.length, max = o.maxLength, full = n >= max;
        el.hidden = o.hidden || n < max * 0.6; el.classList.toggle('full', full);
        el.textContent = n + ' / ' + max + '자' + (full ? ' — 더 입력되지 않음. 짧게 줄이기' : '');
    }
    var taskSel = $('tr-task');
    taskSel.selectedIndex = Math.min(st.seed.task || 0, taskSel.options.length - 1);
    $('tr-task-own').value = st.seed.own || '';
    function taskText() { return taskSel.value ? taskSel.value : $('tr-task-own').value.trim(); }
    // 직접 입력 칸: 글이 길어지면 아래로 늘어나서 쓴 문장이 모두 표시됨(한 줄일 때는 예전 높이 그대로 — 1366×768 첫 화면이 길어지지 않음)
    function growOwn() { [$('tr-task-own'), $('tr-cond')].forEach(function (o) { if (o.hidden) return; o.style.height = 'auto'; o.style.height = Math.max(o.scrollHeight + 2, 44) + 'px'; }); }
    // 수업 조건(학생 · 기자재 · 안전): 비워도 됨. 쓰면 부탁 글의 둘째 묶음으로 들어감
    $('tr-cond').value = st.seed.cond || '';
    $('tr-cond').addEventListener('input', function () { st.seed.cond = this.value; save(); seedTips(); growOwn(); countLen(this); });
    $('tr-cond').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); this.blur(); } });
    function syncTask() { $('tr-task-own').hidden = !!taskSel.value; growOwn(); countLen($('tr-task-own')); }
    taskSel.addEventListener('change', function () { st.seed.task = taskSel.selectedIndex; save(); syncTask(); seedTips(); if (!taskSel.value) $('tr-task-own').focus(); });
    $('tr-task-own').addEventListener('input', function () { st.seed.own = this.value; save(); seedTips(); growOwn(); countLen(this); });
    $('tr-own-chip').addEventListener('input', function () { countLen(this); });
    // 줄을 바꾸는 글이 아니므로 Enter 는 입력을 마침(줄바꿈을 넣지 않음)
    $('tr-task-own').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); this.blur(); } });
    // 탭이 열리거나 화면 폭이 바뀌어 칸의 폭이 달라지면 높이를 다시 맞춤(숨은 탭 안에서는 높이를 잴 수 없음)
    if (window.ResizeObserver) { var ownW = -1; new ResizeObserver(function () { var w = $('tr-task-own').clientWidth; if (w !== ownW) { ownW = w; growOwn(); } }).observe($('tr-task-own')); }
    else window.addEventListener('resize', growOwn);
    syncTask();
    $('tr-add-chip').addEventListener('click', function () {
        var t = $('tr-own-chip').value.trim();
        if (!t) { $('tr-own-chip').focus(); return; }
        var id = 'u' + Date.now().toString(36);
        st.seed.extra = (st.seed.extra || []).concat([{ id: id, t: t }]);
        seed.items[id] = { t: t, own: true };
        $('tr-own-chip').value = ''; countLen($('tr-own-chip')); save(); seedBoard.draw();
    });
    $('tr-own-chip').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); $('tr-add-chip').click(); } });
    function inZone(z) { return Object.keys(seed.place).filter(function (id) { return seed.place[id] === z && seed.items[id]; }).map(function (id) { return seed.items[id]; }); }
    // 점검: 세 원칙에 맞춰 한 줄씩 (막지 않음)
    function seedCheck() {
        var tips = [], r = inZone('rule'), g = inZone('goal'), c = inZone('check');
        // 2026-12-29: 할 일의 첫 줄이 '직접 입력'이라 비워 둔 채 조각만 놓을 수 있음 → 내 실험을 한 줄로 쓰게 알림
        if (!taskText()) tips.push(['warn', '✏️ 할 일이 비어 있음. 내 실험 수업을 한 줄로 입력하기.']);
        if (!r.length) tips.push(['warn', '🔒 꼭 지킬 것이 비어 있음. 개인정보처럼 되돌릴 수 없는 것 하나는 추가하기.']);
        else if (r.length > 3) tips.push(['warn', '🔒 칸에 ' + r.length + '개가 있음. 규칙이 많으면 핵심을 놓치기 쉬움. 어기면 되돌릴 수 없는 것만 남기기.']);
        if (!g.length) tips.push(['warn', '🎯 이룰 결과가 비어 있음. 무엇이 되면 완성인지 조각으로 정하기.']);
        else if (!g.some(function (x) { return /\d/.test(x.t); })) tips.push(['warn', '🎯 칸에 숫자가 없음. "10줄", "45분"처럼 숫자가 있으면 완성되었는지 확인하기 쉬움.']);
        if (!c.length) tips.push(['warn', '✅ 확인 방법이 비어 있음. 확인 방법이 없으면 AI 가 덜 만들고도 완성했다고 답할 수 있음.']);
        var vague = r.concat(g, c).filter(function (x) { return x.z === 'vague'; });
        if (vague.length) tips.push(['warn', '"' + vague[0].t + '" 은(는) 모호한 표현임. 무엇을 보면 잘된 것인지 숫자로 바꾸어 보기.']);
        if (!$('tr-cond').value.trim()) tips.push(['note', '🧪 수업 조건이 비어 있음. 학생 수준 · 기자재 · 안전을 적으면 우리 과학실에 맞는 화면이 나옴.']);
        if (!tips.some(function (t) { return t[0] === 'warn'; })) tips.push(['ok', '할 일과 세 칸이 모두 채워짐. 📝 부탁 글 보기\u00a0→ 📋\u00a0복사 후 Claude 에 붙여넣기.']);
        return tips;
    }
    function seedTips() {
        var n = Object.keys(seed.place).length;   // 조각을 하나도 놓지 않았으면 안내를 띄우지 않음(처음 연 화면이 경고로 시작하지 않게)
        $('tr-seed-tips').innerHTML = n ? seedCheck().map(function (t) { return '<p class="tr-tip ' + t[0] + '">' + esc(t[1]) + '</p>'; }).join('') : '';
    }
    function seedText() {
        var list = function (z) { var a = inZone(z); return a.length ? a.map(function (x) { return '- ' + x.t; }).join('\n') : '- (비어 있음)'; };
        return '[할 일]\n' + (taskText() || '(할 일을 입력하기)') + ($('tr-cond').value.trim() ? '\n\n[수업 조건]\n' + $('tr-cond').value.trim() : '') + '\n\n[꼭 지킬 것]\n' + list('rule') + '\n\n[이룰 결과: 이것이 되면 끝]\n' + list('goal') +
            '\n\n[확인 방법]\n' + list('check') + '\n\n모르는 것은 지어내지 말고 먼저 질문하기.';
    }
    $('tr-make').addEventListener('click', function () {
        st.made = true; save(); progress();
        popup('📝 Claude 에게 보낼 내 실험 수업 부탁 글', '<pre class="tr-pre">' + esc(seedText()) + '</pre>' + seedCheck().filter(function (t) { return t[0] === 'warn'; }).map(function (t) { return '<p class="tr-tip warn">' + esc(t[1]) + '</p>'; }).join(''), seedText());
    });
    // ✏️ 보내고 고치기 (2027-01-02 사용자 카드 '1교시 미리 보기 + 보내 보기'): 부탁 글을 Claude 에 보낸 뒤 확인 → 고칠 점 하나를 다시 보냄. 문장을 누르면 복사됨
    var FIXES = ['한 칸에 ___ 를 잘못 넣었더니 알림 없이 ___ 가 나옴. 그 칸 옆에 알려 주고, 값을 저절로 빼지는 않기. 나머지는 그대로 두기.', '예시 값을 넣은 결과와 계산 과정을 보여 주기. 내가 손으로 계산한 값은 ___ 임.', '학생이 헷갈릴 만한 곳 세 가지를 찾아 고치기. 고친 것을 한 줄씩 알려 주기.', '폰에서 ___ 버튼이 작아 누르기 어려움. 그 부분만 고치고 나머지는 그대로 두기.'];
    $('tr-fix').addEventListener('click', function () {
        popup('✏️ Claude 에 보내고 한 번 고치기', '<ol class="tr-send"><li><b>보내기</b>: 📝 부탁 글을 복사해 <a href="https://claude.ai/new" target="_blank" rel="noopener">Claude 열기 (새 탭)</a> → 붙여넣기. 학생 이름 · 점수는 넣지 않기</li>' +
            '<li><b>확인</b>: ① 답을 아는 값을 넣어 손 계산과 비교 ② 학생이 할 실수를 <b>한 칸만</b> 넣어 보기(소수점 · 단위 · 빈칸)</li><li><b>고치기</b>: 고칠 점 <b>하나</b>만 골라 다시 보내기. Claude 가 되물은 것의 답도 짧게 함께. 아래 문장을 누르면 복사됨</li><li><b>전후 비교</b>: 같은 값을 다시 넣어 고친 것만 바뀌었는지 보기</li></ol>' +
            FIXES.map(function (t, i) { return '<button type="button" class="tr-fixline" data-fix="' + i + '">📋 ' + esc(t) + '</button>'; }).join('') + '<p class="note" id="tr-fix-msg" role="status"></p>' +
            '<p class="note">학생에게 나눠 주기: <a href="claude-code-start.html#cc-give" target="_blank" rel="noopener">시작 안내 ⑤</a>. 로그인한 Claude 가 없으면 옆 사람과 함께 하거나 <a href="prompt-example.html" target="_blank" rel="noopener">🌱 예시 화면</a>에서 고칠 점을 찾기.</p>');
    });
    document.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('.tr-fixline'); if (!b) return;
        var t = FIXES[+b.dataset.fix], msg = $('tr-fix-msg'), no = function () { msg.textContent = '복사하지 못함. 문장을 보고 직접 입력하기.'; };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { msg.textContent = '✅ 복사함. ___ 를 내 내용으로 바꿔 보내기.'; }, no); else no();
    });
    $('tr-seed-reset').addEventListener('click', function () { Object.keys(seed.place).forEach(function (k) { delete seed.place[k]; }); seed.onChange(); seedBoard.draw(); });

    // ---------- 🌳 규칙 카드 ----------
    var treeRoot = document.querySelector('.tab-panel[data-tab="tree"]');
    var tree = { root: treeRoot, tray: $('tr-cards'), zones: $('tr-bins'), items: {}, place: st.tree.place,
        onChange: function () { st.tree.place = tree.place; st.compared = null; save(); treeMarks(); progress(); },
        onDraw: function () {
            var n = Object.keys(tree.place).filter(function (id) { return tree.place[id] === 'rule'; }).length, el = $('tr-rule-n');
            el.textContent = n + '장 / 최대 7장'; el.classList.toggle('over', n > 7);
        } };
    CARDS.forEach(function (c) { tree.items[c.id] = { t: c.t }; });
    var treeBoard = makeBoard(tree);
    function treeMarks(show) {
        CARDS.forEach(function (c) {
            var p = tree.place[c.id], it = tree.items[c.id];
            if (show && p) { it.cls = p === c.a ? 'right' : 'other'; it.mark = p === c.a ? ' ✓' : ' ↪'; }
            else { it.cls = ''; it.mark = ''; }
        });
        if (!show) $('tr-tree-msg').innerHTML = '';
    }
    function compare() {
        var placed = CARDS.filter(function (c) { return tree.place[c.id]; });
        if (placed.length < CARDS.length) { $('tr-tree-msg').innerHTML = '<p class="tr-tip warn">카드 ' + (CARDS.length - placed.length) + '장이 남음. 모두 놓은 뒤 비교하기.</p>'; return; }
        var same = placed.filter(function (c) { return tree.place[c.id] === c.a; }).length;
        st.compared = same; save(); progress();
        treeMarks(true); treeBoard.draw();
        var nRule = placed.filter(function (c) { return tree.place[c.id] === 'rule'; }).length;
        $('tr-tree-msg').innerHTML = '<p class="tr-tip ok">새 안내문과 같은 자리 <b>' + same + ' / ' + CARDS.length + '</b> · 카드를 누르면 이유가 표시됨.</p>' +
            (nRule > 3 ? '<p class="tr-tip warn">🔒 칸에 ' + nRule + '장: 새 안내문에서는 이 가운데 3장만 꼭 지킬 것임. 어기면 되돌릴 수 없는 일인지 다시 확인하기.</p>' : '');
    }
    $('tr-compare').addEventListener('click', compare);
    // 비교한 뒤 카드를 누르면 이유 팝업
    treeRoot.addEventListener('click', function (e) {
        if (st.compared == null) return;
        var chip = e.target.closest('.tr-chip'), c = chip && CARDS.filter(function (x) { return x.id === chip.getAttribute('data-id'); })[0];
        if (!c || !tree.place[c.id]) return;
        popup(tree.place[c.id] === c.a ? '✓ 같은 자리' : '↪ 새 안내문에서는 ' + ZONE_NAME[c.a], '<p class="tr-quote">' + esc(c.t) + '</p><p>' + esc(c.why) + '</p>');
        // 폰에서는 카드를 누르면 '어느 칸에 놓을까?' 창이 열리므로(makeBoard narrow), 이유 창과 함께 두 창이 겹치지 않게 여기서 멈춤 (비교한 뒤에 옮기려면 끌어서 놓거나 ↺ 처음으로)
        if (window.matchMedia && window.matchMedia('(max-width: 699px)').matches) e.stopPropagation();
    }, true);
    $('tr-slim').addEventListener('click', function () { popup('📄 새 안내문 — 꼭 지킬 것 6개', SLIM); });
    $('tr-tree-reset').addEventListener('click', function () { Object.keys(tree.place).forEach(function (k) { delete tree.place[k]; }); tree.onChange(); treeBoard.draw(); });

    // ---------- 팝업 ----------
    var pop = $('tr-pop'), popCopy = '';
    function popup(h, body, copy) {
        $('tr-pop-h').textContent = h; $('tr-pop-body').innerHTML = body;
        popCopy = copy || ''; $('tr-pop-copy').hidden = !copy; $('tr-pop-copy').textContent = '📋 복사';
        if (pop.showModal) { if (!pop.open) pop.showModal(); } else pop.setAttribute('open', '');
    }
    $('tr-pop-close').addEventListener('click', function () { pop.close ? pop.close() : pop.removeAttribute('open'); });
    pop.addEventListener('click', function (e) { if (e.target === pop) pop.close(); });   // 바깥 누르면 닫힘
    $('tr-pop-copy').addEventListener('click', function () {
        var b = this;
        // 클립보드를 쓰지 못하면(권한 없음 · 예전 브라우저): 글을 선택해서 예전 방식으로 한 번 더 복사함. 그것도 안 되면 선택만 해 두고 직접 복사하게 알림
        //   2026-12-29 가상 수업: 폰에서도 'Ctrl+C 로 복사' 라고 나와 따라 할 수 없었음 → 손가락으로 쓰는 기기에는 '길게 눌러 복사'
        function fallback() {
            var pre = pop.querySelector('pre'), ok = false;
            if (pre) { var r = document.createRange(); r.selectNodeContents(pre); getSelection().removeAllRanges(); getSelection().addRange(r); }
            try { ok = !!pre && document.execCommand('copy'); } catch (e) { ok = false; }
            if (ok) { getSelection().removeAllRanges(); b.textContent = '✅ 복사함'; return; }
            var touch = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
            b.textContent = touch ? '전체 선택됨. 길게 눌러 복사하기' : '전체 선택됨. Ctrl+C 로 복사하기';
        }
        if (!navigator.clipboard || !navigator.clipboard.writeText) { fallback(); return; }
        navigator.clipboard.writeText(popCopy).then(function () { b.textContent = '✅ 복사함'; }, fallback);
    });

    // ---------- 📄 실험 하네스 설계서 (다섯 칸, 이 브라우저에만) ----------
    var SHEET = [['q', '실험 주제 · 핵심 탐구 질문'], ['mis', '학생이 자주 보이는 오개념 · 실수'], ['lock', '🔒 단계 잠금 · 변인 통제를 강제할 곳'], ['ai', '🤖 학생 AI 에게 금지할 것 · 꼭 되묻게 할 것'], ['rec', '📥 평가(세특) 근거로 남길 학생 기록']];
    var sheetBoxes = document.querySelectorAll('.tr-sheet');
    function sheetFilled() { return SHEET.filter(function (r) { return String(st.sheet[r[0]] || '').trim(); }).length; }
    function sheetText() {
        return '[실험 하네스 설계서]\n' + SHEET.map(function (r) { return '■ ' + r[1] + '\n' + (String(st.sheet[r[0]] || '').trim() || '(비어 있음)'); }).join('\n\n');
    }
    function sheetMsg() {
        var n = sheetFilled();
        $('tr-sheet-msg').innerHTML = '<p class="tr-tip ' + (n === SHEET.length ? 'ok">✓ 다섯 칸이 모두 채워짐. 📋 로 복사해 부탁 글과 함께 Claude 에게 줄 수 있음.' : 'warn">' + n + ' / ' + SHEET.length + ' 칸을 채움.') + '</p>';
    }
    sheetBoxes.forEach(function (el) {
        el.value = st.sheet[el.getAttribute('data-k')] || '';
        el.addEventListener('input', function () { st.sheet[el.getAttribute('data-k')] = el.value; save(); sheetMsg(); drawMine(); });
    });
    $('tr-sheet-show').addEventListener('click', function () {
        if (!sheetFilled()) { sheetMsg(); return; }
        popup('📄 실험 하네스 설계서', '<pre class="tr-pre">' + esc(sheetText()) + '</pre>', sheetText());
    });
    $('tr-sheet-reset').addEventListener('click', function () {
        st.sheet = {}; save(); sheetBoxes.forEach(function (el) { el.value = ''; }); sheetMsg(); progress();
    });

    // ---------- 활동 완료 · 마무리 · 진행 신호 ----------
    function points() {
        return Object.keys(st.checks).filter(function (k) { return st.checks[k]; }).length + (st.made ? 1 : 0) + (st.compared != null ? 1 : 0) + (sheetFilled() ? 1 : 0);
    }
    document.querySelectorAll('.tr-done').forEach(function (b) {
        b.addEventListener('click', function () {
            st.done = true; save(); progress();
            var t = share && share.classCode() ? '강사 화면에 표시됨.' : '완료로 표시함.';
            document.querySelectorAll('.tr-done-msg').forEach(function (m) { m.textContent = t; });
        });
    });
    // 마무리 '정리' 탭의 '오늘 내가 한 것': 교시마다 확인한 항목 수 + 가져갈 자료 네 가지
    function checked(k) { return CHECKS[k].filter(function (t, i) { return st.checks[k + i]; }).length; }
    var PERIODS = [['rocket'], ['rocketEval', 'planck'], ['planckData', 'planckEval']];   // 1 · 2 · 3교시에 보이는 확인 목록 (4교시는 돌아보기라 목록이 없음)
    function drawMine() {
        var r = inZone('rule').length + inZone('goal').length + inZone('check').length;
        $('tr-mine').innerHTML = '<ul class="tr-mine">' +
            // '실험에서 확인한 항목 0 / 6' 은 두 실험을 다 하고도 안 한 것처럼 읽힘(2026-12-28 가상 수업) → 목록에 스스로 표시한 수임을 밝히고, 하나도 안 눌렀으면 어디서 누르는지 알림
            '<li>‘확인할 것’ 에 표시한 항목: ' + PERIODS.map(function (ks, i) {
                var on = ks.reduce(function (a, k) { return a + checked(k); }, 0), all = ks.reduce(function (a, k) { return a + CHECKS[k].length; }, 0);
                return (i + 1) + '교시 <b>' + on + ' / ' + all + '</b>';
            }).join(' · ') + (PERIODS.some(function (ks) { return ks.some(function (k) { return checked(k) > 0; }); }) ? '' : ' <small class="note">1~3교시 탭의 ‘확인할 것’ 에서 해 본 항목을 누르면 세어짐</small>') + '</li>' +
            '<li>✏️ 내 수업에서 해 본 것 <b>' + checked('take') + ' / ' + CHECKS.take.length + '</b></li>' +
            '<li>🌱 부탁 글 조각 <b>' + r + '</b>개' + (st.made ? ' · 부탁 글 만듦 <button type="button" class="tr-link" id="tr-show-seed">다시 보기</button>' : '') + '</li>' +
            '<li>🌳 규칙 카드 ' + (st.compared != null ? '새 안내문과 같은 자리 <b>' + st.compared + ' / ' + CARDS.length + '</b>' : '아직 비교하지 않음') + '</li>' +
            '<li>📄 하네스 설계서 <b>' + sheetFilled() + ' / ' + SHEET.length + '</b>칸' + (sheetFilled() ? ' <button type="button" class="tr-link" id="tr-show-sheet">다시 보기</button>' : '') + '</li></ul>';
        var b = $('tr-show-seed'); if (b) b.onclick = function () { $('tr-make').click(); };
        var c = $('tr-show-sheet'); if (c) c.onclick = function () { $('tr-sheet-show').click(); };
    }
    function progress() { drawMine(); document.querySelectorAll('.tr-done').forEach(function (b) { b.textContent = st.done ? '✅ 활동 완료 (표시됨)' : '✅ 활동 완료'; }); if (share) share.stepChanged(); }

    // ---------- 단계 · 작은 탭 · 수업 ----------
    var steps = window.LabUI && LabUI.initSteps({ key: 'training', onShow: function () { if (share) share.stepChanged(); drawMine(); } });
    var take = window.LabUI ? LabUI.initTabs('#tr-take', { key: 'training-take' }) : null;
    // 전자칠판 장을 따라 마무리의 작은 탭도 바뀜 (2026-12-21 4교시 연수 가상 수업: 전자칠판은 다음 활동인데 노트북은 앞 탭에 머묾).
    //   js/lesson-content/training.js 의 key 'tr-tab-<탭>' 장 (지금은 '가져갈 자료' 장 = tr-tab-mine)
    function followTab(key) {
        var m = /^tr-tab-([a-z]+)(?:-\d+)?$/.exec(key || ''); if (!m || !take) return;
        if (m[1] !== take.current()) take.show(m[1], true);
    }
    // 수업 단추(🏫 1반 · 1조 1번 ▾)를 제목 줄로 옮김 (2026-12-29): 공통 코드는 단추를 띠가 있던 자리에 한 줄로 두는데, 연수 화면은
    //   머리가 길어(제목 · 단추 · 단계 탭 · 작은 탭) 활동이 한 화면에 안 들어감 → 제목 줄(.lab-head) 안으로(넓은 화면은 오른쪽 끝, 폰은 '← 메인 페이지' 줄. css/training.css)
    (function () {
        var mount = document.getElementById('class-bar-mount');
        if (!mount || !window.MutationObserver) return;
        var move = function () {
            var chip = mount.querySelector(':scope > button.cs-chip'), head = document.querySelector('.wrap > .lab-head');
            if (chip && head) head.appendChild(chip);
        };
        new MutationObserver(move).observe(mount, { childList: true });
        move();
    })();
    // 강사가 다른 장으로 넘기면 내 화면에 떠 있던 창(부탁 글 · 설계서 · 칸 선택)을 닫음
    //   2026-12-29 실제 화면 확인: 부탁 글 창을 띄워 둔 폰에서 다음 장의 응답 질문이 창 뒤에 가려져 있었음. 쓴 내용은 저장되어 있어 '부탁 글 보기'로 다시 열 수 있음
    var lessonAt = null;
    function closeMine(l) {
        var at = l && l.on ? [l.stage, l.key, l.mode].join('|') : '';   // 공통 부품이 알려 주는 것은 단계 · 장 이름(key) · 보는 방식 (같은 장에서 답만 공개될 때는 닫지 않음)
        if (lessonAt !== null && at !== lessonAt) {
            if (pop.open) { if (pop.close) pop.close(); else pop.removeAttribute('open'); }
            seedBoard.closePick(); treeBoard.closePick();
        }
        lessonAt = at;
    }
    var share = null;
    if (window.ClassShare) {
        share = ClassShare.init({
            exp: 'training',
            barMount: '#class-bar-mount',
            getStep: function () { return steps && steps.current ? steps.current() : ''; },
            getPoints: points,
            getSubmitted: function () { return !!st.done; },
            respOnly: true,   // 응답 물음이 뜬 동안은 답 칸만 (css/training.css html.cs-resp-only) — 전자칠판과 다른 본문이 함께 보이지 않게
            onLesson: function (l) { closeMine(l); if (l && l.on) followTab(l.key); goSync(l); },
            onClass: function (info, me) { go.visits = (info && info.setup && info.setup.visits) || null; go.me = me || null; goSync(); },
            onGroup: function () { goSync(); },   // 조 · 번호를 고른 바로 뒤
            // 참여자가 교사 → 공통 안내 띠 · 응답 칸 글을 연수 말투로 (기본 글은 학생용). '강사' = 연수를 진행하는 사람, 앞 화면 = 전자칠판
            words: {
                barNote: '· 응답과 진행 상황만 강사 화면으로 전달됨',
                done: '🏁 <b>연수가 끝남</b> — 작성한 내용은 이 브라우저에 남아 있음.',
                lockTitle: '🔒 강사가 열면 넘어감', opened: '▶ 강사가 다음 단계를 열었음', locked: '🔒 아직 잠겨 있음 — 강사가 열면 자동으로 넘어감',
                ansHide: '🔒 강사의 설명 뒤에 열림',
                bandPhone: '✍️ <b>이 화면에서 활동하기</b> — 마치면 앞 화면 보기', bandLook: '👀 <b>앞 화면 보기</b> — 강사가 설명하고 있음', bandBlank: '👀 <b>앞 화면 보기</b>',
                respLabel: '내 응답 (100자까지)', respLock: '🔒 결과가 공개되어 응답을 더 바꿀 수 없음', respSent: '✅ 전송함 — 응답은 다시 바꿀 수 있음', respHint: '응답은 바로 강사 화면에 집계됨(이름은 표시되지 않음).', respHintText: '보내면 바로 강사 화면에 집계됨(이름은 표시되지 않음).',
                respEmpty: '응답을 입력하기', respFail: '전송하지 못함. 다시 누르기'
            },
            // 📋 진행 상황에 가져갈 자료 활동 결과 한 줄 (2026-12-09 가상 수업: 만들어 보기 활동 결과가 교사 화면에 안 보임)
            getNote: function () {
                var w = st.made ? seedCheck().filter(function (t) { return t[0] === 'warn'; }).length : 0;
                return (st.made ? '🌱 부탁 글' + (w ? ' ⚠' + w : ' ✓') : '🌱 –') + ' · 🌳 ' + (st.compared != null ? st.compared + '/' + CARDS.length : '–') + ' · 📄 ' + sheetFilled() + '/' + SHEET.length;
            }
        });
    }
    drawChecks(); seedBoard.draw(); seedTips(); sheetMsg();
    if (st.compared != null) { treeMarks(true); }
    treeBoard.draw(); progress();
})();
