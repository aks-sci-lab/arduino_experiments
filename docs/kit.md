# 공통 부품 쓰는 법 (`js/kit/`, `css/kit.css`)

리빌딩 1단계(2026-12-11~)에서 만드는, 모든 화면이 함께 쓰는 부품이다. 지금은 **팝업 · 알림 · 끌어 놓기 · 회차 목록(CSV) · 실험 틀(블록) · 기본 블록**이 있다. 그래프는 공통 그래프 `js/lab-chart.js`(`LabChart.draw`)를 쓴다.
새 화면과 새 코드는 브라우저 기본 알림 창(`alert`·`confirm`·`prompt`) 대신 이 부품을 쓴다. 예전 화면은 실험 틀로 옮길 때 바꾼다.
부품을 손으로 써 보는 곳은 **부품 모아 보기** `projects/kit-demo.html` 이다(아래 '부품 모아 보기').

## 붙이는 법

```html
<link rel="stylesheet" href="../css/lab-base.css">
<script src="../js/lab-ui.js"></script>
<link rel="stylesheet" href="../css/kit.css">
<script src="../js/kit/popup.js"></script>
<script src="../js/kit/drag.js"></script>   <!-- 끌어 놓기를 쓰는 화면만 -->
<script src="../js/kit/runs.js"></script>   <!-- 회차 목록 · CSV 를 쓰는 화면만 (popup.js 다음에) -->
<script src="../js/kit/frame.js"></script>  <!-- 실험 틀을 쓰는 보고서 실험만 (lab-ui.js · popup.js 다음에) -->
```

## 팝업 — 고르기 · 확인 · 입력

폰 · 태블릿에서는 아래에서 올라오는 창, 넓은 화면에서는 화면 가운데에 뜨는 창이다. 바깥을 누르거나 Esc, 뒤로 가기, (아래에서 올라오는 창은) 손잡이를 아래로 끌어 내리면 닫힌다. 모두 `Promise` 를 돌려준다.

| 하려는 일 | 쓰는 것 | 돌려받는 것 |
|---|---|---|
| 예·아니오를 물음 | `LabKit.confirm('3회차를 지울까요?', { text, ok: '지우기', cancel, danger: true })` | `true` / `false` (닫아도 `false`) |
| 여럿 가운데 고르기 | `LabKit.pick('물의 양', [{ label, detail, value, danger, disabled }], { value: 지금 값, text })` | 고른 `value`, 닫으면 `null` |
| 글 한 줄 받기 | `LabKit.ask('팀 이름', { value, placeholder, maxLength, required, check: 글 => '고칠 점' 또는 '' })` | 쓴 글, 닫으면 `null` |
| 꼭 읽어야 하는 것 알리기 | `LabKit.info('센서를 찾지 못함', { text })` | 닫으면 끝 |
| 그 밖 (요소를 넣기) | `LabKit.popup({ title, text, body: 요소, items, actions: [{ label, value, kind }], dismiss })` | 고른 `value`, 닫으면 `null` |
| 화면을 다 써야 하는 일 (카메라로 찍기 · 점 찍기) | `LabKit.popup({ title, body: 요소, full: true, head: 단추 요소 })` | 닫으면 `null`, 코드에서 닫으면 `close(값)` 의 값 |

- 글은 글 그대로 보인다(HTML 로 읽지 않음). 꾸민 내용이 필요하면 `popup` 의 `body` 에 요소를 만들어 넣는다.
- 되돌릴 수 없는 일은 `danger: true` — 단추가 빨갛고 처음 초점이 '그만두기'에 간다.
- 꼭 골라야 닫히게 하려면 `dismiss: false`.
- **화면 가득 팝업** (`full: true`, 2026-12-23): 기기와 상관없이 화면을 다 덮는다. 손잡이 대신 제목 줄 오른쪽에 '✕ 닫기'가 있고(Esc · 뒤로 가기로도 닫힘, `dismiss: false` 면 단추 없음), `body` 에 넣은 요소가 남는 높이를 다 쓴다(안에서 `flex` 로 나누면 됨). 카메라 화면처럼 클수록 좋은 것에만 쓴다 — 고르기 · 확인 · 입력은 보통 팝업으로. 페이지에 있던 요소를 옮겨 넣었으면 닫힐 때(`then`) 제자리로 돌려놓는다. `head: 요소` 를 주면 그 단추가 제목 줄에서 '✕ 닫기' 바로 앞에 놓인다(⚙️ 설정처럼 그 화면에서 늘 손이 닿아야 하는 단추 하나만, 모양은 '✕ 닫기'와 같음 · 44px). 쓰는 곳: 자유낙하 📷 찍기(`js/free-fall-camera.js`) · ✏️ 점 찍기(`js/free-fall-manual.js`, `head` 로 ⚙️ 설정).
- 돌려받은 `Promise` 에 `close(값)` 이 붙어 있다. 단계가 바뀌는 등 화면이 넘어갈 때는 `LabKit.closeAll()`.
- **넓은 화면에서는 가운데**: 마우스를 쓰는 폭 1000px 이상(노트북 · 모니터)과 폭 1600px 이상(전자칠판)에서는 화면 가운데에 뜨고 손잡이가 없다. 맨 아래에 뜨면 누른 단추에서 멀고, 칠판에서는 손이 닿기 어려운 가장자리라서다. 손가락으로 쓰는 태블릿은 아래에서 올라오는 창 그대로.
- **뒤로 가기는 팝업만 닫는다**: 팝업이 떠 있을 때 뒤로 가기(안드로이드 뒤로 단추 · 옆으로 쓸기)를 하면 페이지를 떠나지 않고 맨 위 팝업만 닫힌다(닫힌 값은 `null`). 방문 기록에 같은 주소로 한 칸을 더해 두었다가, 단추로 닫으면 그 칸을 되물린다. `dismiss: false` 팝업은 닫히지 않는다. 팝업이 떠 있는 동안 주소(`#…`)를 바꾸는 화면은 먼저 `LabKit.closeAll()` 을 부르고, `popstate` 를 듣는 화면에서 이 동작이 걸리면 `LabKit.backCloses = false` 로 끈다.

## 알림 — 결과를 잠깐 보여 줌

```js
LabKit.notice('보냄');                                            // 3초 보이고 사라짐
LabKit.notice('3회차를 지움', { undo: () => 되살리기() });          // '↶ 되돌리기' 단추, 6초
LabKit.notice('인터넷이 끊김', { kind: 'warn', ms: 0 }).close();   // ms: 0 = 닫을 때까지
```

- **지우기는 묻지 말고 지운 뒤 '↶ 되돌리기'**: 되살릴 수 있는 것은 확인 팝업 대신 `notice(…, { undo })`. 되살릴 수 없는 것(수업 지우기, 최종 제출)만 `confirm(…, { danger: true })`.
- 한 번에 셋까지 보이고, 넷째가 오면 가장 오래된 것이 닫힌다.
- **되돌리기가 있는 알림은 하나만**: 새 되돌리기 알림이 뜨면 앞의 되돌리기 알림은 닫힌다. 옛 되돌리기를 남겨 두면 그 뒤에 한 일을 무시하고 옛 모습으로 돌아가 버린다.
- 알림(단추 밖)을 누르면 바로 닫힌다 — 알림이 떠 있는 동안 그 밑의 단추는 눌리지 않으므로, 기다리지 않고 치울 수 있게.
- 팝업이 떠 있는 동안에는 알림이 화면 위쪽에 보인다(아래에 두면 팝업의 줄 · 단추를 가림). 팝업이 닫히면 다시 아래로.
- 팝업에서 고른 바로 뒤에 주소(`#…`)를 바꾸거나 다른 페이지로 옮길 때는 먼저 `await LabKit.settled()` — 뒤로 가기용으로 더해 둔 방문 기록 칸이 되물린 뒤에 바꿔야 주소가 남는다(수업 자료 편집 · 평가 계획서의 '버리고 나가기').
- 화면 아래에 붙어 있는 줄이 있는 페이지는 `:root { --kit-notice-bottom: 84px; }` 처럼 띄울 높이를 준다.

## 끌어 놓기 — 순서 바꾸기 · 다른 칸으로 옮기기

손가락 · 마우스로 잡고 끌어 옮긴다. 끄는 동안 카드는 손끝을 따라오고, 놓일 자리에는 점선 **빈자리 표시**가, 놓일 칸에는 파란 테두리가 보인다.
같은 일을 **세 가지 방법**으로 할 수 있다 — 끌기, 눌러서 팝업에서 고르기, 키보드. (작은 폰 · 떨리는 손 · 화면 읽어 주기에서도 되게)

```js
// ① 목록 순서 바꾸기 — 손잡이를 잡고 끈다 (목록이 길어 손가락으로 화면을 밀어야 하는 곳)
//    <li class="row"><button type="button" class="kit-grip"></button> 1번 장 </li>
LabKit.drag(목록, { item: '.row', handle: '.kit-grip', onDrop: e => 저장(e.oldIndex, e.index) });

// ② 카드를 다른 칸으로 — 카드를 통째로 잡고 끈다 (손가락은 0.3초 길게 누른 뒤. 그 전에 밀면 화면이 움직임)
LabKit.drag(판, {
    item: '.chip', zone: '.slot', list: '.cards', sort: false,
    canDrop: (카드, 칸) => 칸.dataset.kind !== 'main' || 칸.querySelectorAll('.chip').length === 0,
    onDrop: e => {
        저장(e.item, e.to);
        if (!e.undo) LabKit.notice(이름 + ' 카드를 ' + 칸이름 + ' 칸에 놓음', { undo: e.revert });
    },
});
```

| 옵션 | 뜻 (기본값) |
|---|---|
| `item` | 끌 수 있는 것 (꼭). 칸(또는 `list`) 바로 아래 자식 |
| `handle` | 손잡이. 주면 손잡이만 잡고 끈다 — 줄의 다른 곳을 밀면 화면이 움직임. 모양은 `.kit-grip`(점 여섯 개, 44px) |
| `zone` · `list` | 놓을 수 있는 칸, 칸 안에서 카드가 놓이는 곳. `zone` 을 안 주면 목록 하나에서 순서만 바꿈 |
| `sort` | 칸 안에서 순서도 바꿈(`true`). `false` 면 칸만 옮기고 맨 뒤에 놓임 |
| `tap` | 누르면 '어디로 옮길까요?' 팝업(`true`, `popup.js` 가 있을 때). 손잡이가 있으면 손잡이를 누를 때 |
| `hold` | 손잡이 없이 손가락으로 끌 때 길게 누르는 시간(300ms). `0` 이면 바로 끌리지만 그 카드 위에서는 화면을 밀 수 없음 |
| `name` · `zoneName` | 팝업 제목 · 읽어 주기에 쓸 이름. 안 주면 `data-name` → `aria-label` → 글 |
| `canDrop(카드, 칸)` | `false` 나 글(까닭)을 돌려주면 그 칸에 놓을 수 없음 — 끌고 가면 빨간 점선, 그 위에서 손을 떼면 제자리로 돌아가고 까닭을 경고 알림으로 알림(글을 안 주면 "'칸 이름' 칸에는 놓을 수 없어요"), 팝업에서는 꺼진 줄에 까닭 |
| `onDrop(e)` | 옮긴 뒤 한 번. `e = { item, from, to, oldIndex, index, undo, revert() }`. `false` 를 돌려주면 제자리로 |

- 돌려받는 것: `{ move(카드, 칸, 몇 번째), refresh(), destroy() }`. 목록을 다시 그려도 그대로 끌린다(표시는 스스로 다시 붙음).
- **저장은 `onDrop` 에서.** 부품은 화면의 순서만 바꾼다. `e.revert()` 는 제자리로 되돌리고 `onDrop` 을 한 번 더 부른다(`e.undo === true`) — 그래서 저장 코드는 한 곳이면 된다.
- **옮긴 뒤에는 알림 + '↶ 되돌리기'**: 잘못 놓아도 바로 되돌릴 수 있게 `LabKit.notice(…, { undo: e.revert })`.
- 받지 않는 칸 위에서 놓으면 제자리로 돌아간다. 칸 밖에서 놓으면 빈자리 표시가 있던 곳에 놓인다(보이는 대로 놓임).
- 끌어서 화면 가장자리에 가면 화면(또는 `overflow: auto` 인 목록 상자)이 따라 밀린다. 끄는 중 Esc 는 그만두기.
- 키보드: 손잡이(없으면 카드)에서 ↑ ↓ ← → 로 한 칸씩, Home · End 로 맨 앞 · 맨 뒤, Enter 로 팝업.
- 카드 안의 단추 · 입력칸은 그대로 눌린다(거기서는 끌기를 시작하지 않음). 카드를 눌렀을 때 다른 일을 해야 하면 `tap: false`.
- **칸의 높이는 정해 둔다**(`min-height`). 카드가 빠져나가며 칸이 줄어들면 끄는 동안 화면이 출렁인다.
- 손잡이에 글이 없으면 '○○ 옮기기' 라는 읽어 줄 이름을 붙여 준다. 줄의 이름은 `data-name` 으로 주는 것이 좋다.
- 크게 보기(Alt+B)와 '움직임 줄이기'를 켠 기기에서도 된다.

## 회차 목록 — 저장한 회차를 카드 줄로

저장한 회차를 **옆으로 넘기는 카드 한 줄**로 보여 준다(회차가 늘어도 화면이 아래로 길어지지 않음). 카드를 누르면 자세히(팝업), ⋯ 더 보기에서 CSV · 모두 지우기.

```js
var list = LabKit.runs(document.getElementById('runs'), {
    title: '저장한 회차',
    noun: '회차',                                  // 한 줄을 부르는 말 (안 주면 '회차'). '시료' 로 주면 단추 · 알림이 '이 시료 지우기', '시료 3개를 모두 지울까요?'
    empty: '아직 저장한 회차가 없음. 위에서 시간을 재면 여기에 쌓임.',
    name: (r, i) => (i + 1) + '회차',
    card: r => ({ sub: r.temp + ' °C', value: r.t.toFixed(2), unit: 's', flag: r.mixed ? '⚠ 함께 바뀜' : '' }),
    detail: r => [['물의 온도 (조작 변인)', r.temp + ' °C'], ['발사까지 걸린 시간 (종속 변인)', r.t.toFixed(2) + ' s']],
    canDelete: r => r.mine,                        // 같은 조 다른 기기 것은 지울 수 없음
    onDelete: r => { const 전 = runs; runs = runs.filter(x => x !== r); 저장(); list.set(runs); return () => { runs = 전; 저장(); list.set(runs); }; },
    onClear: () => { const 전 = runs; runs = []; 저장(); list.set(runs); return () => { runs = 전; 저장(); list.set(runs); }; },
    actions: [{ label: '⬇ CSV 저장', run: (r, i) => 내려받기(r) }],   // 자세히 팝업에 더할 단추 (그 회차 하나로 하는 일)
    more: [{ label: '연습 회차 하나 넣기', run: 연습 }],
    csv: { file: '발포 비타민 로켓', columns: [{ label: 'temp_C', key: 'temp' }, { label: 't_s', get: r => r.t }], onImport: 표 => 넣기(표.items) },
});
list.set(runs);   // 회차가 바뀔 때마다
```

- **부품은 보여 주기만 한다.** 회차를 간직하고 저장하고 보내는 것은 화면의 일. 바뀔 때마다 `list.set(회차들)`.
- **회차 하나 지우기는 묻지 않는다.** `onDelete` · `onClear` 가 지운 뒤 '되살리는 함수'를 돌려주면 알림에 '↶ 되돌리기'가 붙는다(`false` 를 돌려주면 지우지 않은 것으로 봄).
- **'회차 모두 지우기'만 한 번 묻는다**(빨간 확인 '회차 N개를 모두 지울까요?', N 은 지울 수 있는 회차 수). 잘못 누르면 잃는 것이 많고 되돌리기 알림은 6초 뒤 사라지기 때문이다. '모두 지우기'를 누른 뒤에야 `onClear` 를 부른다.
- 새 회차가 늘면 그 카드를 잠깐 물들이고 끝으로 밀어 보여 준다. 처음 채울 때(만들 때 `items` 로 주거나 첫 `set`)는 조용히.
- `card` 는 `{ sub, value, unit, flag, dot }` — 윗줄은 '이름 · sub', 큰 글씨는 값. `dot` 에 색(`'rgb(80,200,255)'`)을 주면 값 앞에 그 색의 점을 찍는다(양자점 실험: 그 시료의 형광 색. 색은 꾸밈이라 화면 읽기 프로그램은 읽지 않음 — 뜻은 값과 `flag` 에 글로). `detail` 은 `[이름, 값]` 줄들.
- **한 줄을 부르는 말**(`noun`): 회차가 아닌 것을 쌓는 실험은 `noun: '시료'` 처럼 준다. 기본 제목('저장한 시료') · 기본 이름('시료 1') · 빈 목록 글 · '이 시료 지우기' · '시료 모두 지우기' · 알림 글이 모두 그 말로 바뀐다(조사 을/를 · 이/가 는 부품이 맞춤).
- 자세히 팝업의 단추는 '이 회차 지우기'(지울 수 있을 때) · `actions` 로 더한 단추 · '닫기' 순서다. `actions` 는 그 회차 하나로 하는 일에만 쓴다(열평형 실험의 '⬇ CSV 저장' — 회차마다 시간 기록이 따로 있음). 누르면 팝업을 닫고 `run(회차, 자리)` 를 부른다. 단추가 셋이 되면 폰에서는 '닫기' 가 아래 줄로 내려간다(글이 두 줄로 꺾이지 않게).
- 더 보기에는 준 것만 나온다: `more` 의 줄, `csv.onImport` 가 있으면 'CSV 파일 불러오기', `csv.columns` 가 있으면 'CSV 파일로 내려받기', `onClear` 가 있으면 '회차 모두 지우기'.
- CSV 에는 목록의 회차가 모두 담긴다. 일부만 담으려면 `csv.items: () => 내려받을 회차들` (같은 조 다른 기기에서 받은 회차는 빼는 등 — 다시 불러올 때 내 회차로 겹쳐 들어가지 않게).
- 돌려받는 것: `{ set(회차들), open(i), more(), items(), destroy() }`.
- 마우스로는 카드 줄 아래 막대 · Shift+바퀴 · Tab 으로 넘긴다(바퀴를 가로채지 않음 — 화면을 내리다 걸리지 않게).

### CSV 만 쓸 때

| 하려는 일 | 쓰는 것 |
|---|---|
| 회차들 → CSV 글 | `LabKit.csv.table(columns, 회차들)` — `columns = [{ label: '첫 줄 이름', key 또는 get: (r, i) => 값 }]` |
| 줄들 → CSV 글 | `LabKit.csv.make([['a', 'b'], [1, 2]])` |
| CSV 글 → 값 | `LabKit.csv.parse(글)` → `{ head, rows, items }` (값은 모두 글, 숫자로 바꾸는 것은 화면이) |
| 파일로 내려받기 | `LabKit.csv.save('파일 이름', 글)` — 맨 앞에 BOM 을 붙여 엑셀 · 한셀이 한글을 바로 읽음 |
| 파일 고르기 | `LabKit.csv.pickFile()` → `Promise<{ name, text } | null>` |

- `=` `+` `-` `@` 로 시작하는 글은 표 프로그램이 수식으로 읽지 않게 앞에 `'` 를 붙여 내보내고, 읽을 때 뗀다(숫자는 그대로).
- `csv.onImport(표, 파일 이름)` 은 넣은 개수를 돌려준다. 이 실험의 파일이 아니면 까닭을 글로 돌려주면 경고 알림으로 보인다. 첫 줄 이름(`label`)은 예전에 내려받은 파일과 같게 둔다(예전 파일도 읽히게).

## 실험 틀 · 블록 — 보고서 실험의 뼈대 (`js/kit/frame.js`)

보고서 실험 페이지의 뼈대를 틀이 그린다: **머리 한 줄**(← 메인 · 제목 · 보내기 상태 · 내 자리 · 진행 방법) → **단계 탭**(한 줄, 길면 탭 줄만 옆으로 넘김) → 단계 내용 → **이전 · 다음 단추 줄**(내용이 짧아도 길어도 화면 아래 같은 자리, 다음 단추는 오른쪽). 페이지에는 그 실험만의 내용을 일곱 단계 안에 **블록**으로 적는다.

```html
<main data-lab="vrocket">
    <h1>🚀 발포 비타민 로켓</h1>                      <!-- 없으면 실험 목록의 그림 글자 + 이름 -->
    <section data-step="purpose">
        <div class="card" data-block="text" data-key="look">…</div>
        <div class="card" data-block="text" data-key="ask">…</div>
    </section>
    … theory · materials · procedure · data · result · conclusion (일곱 단계 모두, 이 순서로)
</main>
<script>
var lab = LabKit.frame({
    exp: 'vrocket',                                          // 없으면 data-lab 값
    steps: { flows: true, defaultFlow: 'hd', onShow: s => { } },   // LabUI.initSteps 에 그대로 (key 는 실험 이름)
    share: { getItems, onIncoming, … },                      // 있으면 ClassShare.init 에 (exp · 띠 자리 · getStep 은 틀이 채움)
    report: { sections, hdSections, … },                     // 있으면 ReportAI.init 에 (mount 는 보고서 블록)
    blocks: { runs: { title: '저장한 회차', … } },             // 블록 하나하나에 줄 설정 (이름표 → 그 블록의 render 가 받음)
    layout: { order: { data: ['runs', 'timer'] }, hide: ['look'] },   // 단계 안에서 순서 바꾸기 · 숨기기
});
</script>
```

- **블록 약속**: 단계(`section[data-step]`) 바로 아래에는 블록만 둔다. 블록에는 종류 `data-block` 과 **이름표** `data-key`(영문 소문자 · 숫자 · 붙임표, 페이지 안에서 하나뿐)를 붙인다. 이름표는 바꾸지 않는다 — 순서를 바꾸거나 숨겨도 자료는 이 이름으로 이어진다.
- **단계를 설계도에서 읽는 곳**(블록 실험 엔진 `js/lab-shell.js`)은 `steps: { list: [{ key, no, name }, …] }` 로 단계 목록을 넘긴다. 없으면 일곱 단계. 단계가 하나면 단계 탭 · 이전/다음 단추 없이 그 한 화면만 그린다. 진행 방법 고르기(`flows`)는 일곱 단계일 때만 나온다.
- **다른 화면 안에 넣을 때**(블록 실험 제작기의 미리보기): `embed: true` — 화면 높이를 채우지 않고 단추 줄도 제자리, 넣은 칸이 1000px 보다 좁으면 두 칸을 한 칸으로. `home: false` 면 ← 메인을 그리지 않는다. 같은 자리에 다시 그리기 전에는 `lab.destroy()`.
- **블록 종류**는 `LabKit.block('이름', { kind, side, label, render(el, ctx) })` 로 더한다. 틀에는 `text`(글 · 그림 칸, 숨길 수 있음)와 `tool`(측정 도구, 꼭 있음) 둘만 있고, 여러 실험이 똑같이 쓰는 것은 기본 블록(`js/kit/blocks.js`, 아래)이 더한다.
  - `kind`: `must` 꼭 있는 블록(옮길 수는 있어도 숨길 수 없음) · `optional` 숨길 수 있는 블록 · `extra` 골라 넣는 블록. 숨길 수 있는 종류라도 그 블록에 `data-must` 를 붙이면 숨길 수 없다(안전 수칙 등).
  - `side`: 넓은 가로 화면의 두 칸에서 설 자리. `main` 왼쪽 · `side` 오른쪽 · `wide` 두 칸 위나 아래에 길게. 블록 하나만 `data-side` 로 바꿀 수 있다. 오른쪽 칸 블록이 하나도 없는 단계는 한 줄로 놓인다.
  - `render(el, ctx)`: 틀이 블록을 놓은 뒤 한 번 부른다. `ctx = { exp, key, step, hidden, lab, options }` (`options` 는 `LabKit.frame({ blocks: { 이름표: { … } } })` 에 적은 것). 돌려준 것은 `lab.block('이름표').part` 로 꺼내 쓴다. 블록 하나가 오류를 내도 나머지 화면은 그대로 그린다. 숨긴 블록은 그리지 않는다 — 종류에 `always: true` 를 주면 숨겨도 그린다(자리만 잡아 두는 블록).
- **두 칸 모양**(`data-split`, 단계 `section` 에 적음): `main-wide` 왼쪽을 더 넓게 · `side-left` 오른쪽 칸을 왼쪽에(먼저 할 일이 그 칸일 때) · `even` 같은 폭(`css/lab-base.css` 의 `.lab-split` 규칙 그대로) · `side-first` 좁은 화면(한 칸)에서 오른쪽 칸 블록이 먼저 — 오른쪽이 '먼저 할 일'(QR · 안내)일 때. 예: `<section data-step="data" data-split="main-wide side-first">`. 적지 않으면 왼쪽 먼저 · 기본 폭.
  - **오른쪽 칸에 물음 칸 하나만 두면** 그 칸이 지금 진행 방법에 없을 때 오른쪽 칸이 통째로 접히고 왼쪽이 온 폭을 쓴다(`css/kit.css`). 양자점 2 이론: 가설연역에서는 이론 왼쪽 · 가설 쓰기 칸 오른쪽, 7단계에서는 이론만.
  - **작은 탭(`data-subtabs`)을 두 칸 안에서 쓰려면** 탭으로 나눌 카드들을 블록 하나로 감싸고 그 블록에 `data-subtabs` 를 적는다(`<div data-block="text" data-key="order" data-side="side" data-subtabs="과정 나눠 보기"><div class="card" data-subtab="①">…`). 작은 탭은 카드를 바로 품은 곳에 적혀 있어야 하는데(`js/lab-ui.js` `autoSubtabs`), 두 칸으로 놓으면 블록이 칸 안으로 옮겨지기 때문이다. 단계 전체가 작은 탭이고 두 칸이 아니면 예전처럼 `section` 에 적는다 — 이때 가설 쓰기 칸 같은 물음 칸은 블록(`data-block="ask"`)으로 자리를 적어 둔다(적지 않으면 마지막 탭 안으로 들어가 다른 탭에서는 보이지 않음).
  - **단계가 한 화면보다 훨씬 길면 블록 하나를 작은 탭으로 나누고, 탭 안에서 다시 두세 칸으로** 놓는다(이상기체 6 결과: 탭 '실험 1 · 실험 2 · 종합 · 저장', 탭 안은 표 옆에 그래프 — 칸 나누기는 그 실험의 CSS 에, 넓은 가로 화면에서만). 숨어 있던 탭의 그래프는 크기를 몰라 비어 있으므로 탭을 옮길 때 다시 그린다(작은 탭은 옮길 때 `resize` 를 알리지만 0.15초쯤 늦으니, 그 탭 단추를 누를 때 바로 그리는 것이 좋다 — `js/ideal-gas.js`). 제목(`h3`)으로 나뉜 카드 하나는 카드에 `data-subtabs`, 제목에 `data-subtab` 을 적으면 된다(카드가 곧 블록).
  - 오른쪽 칸은 화면에 붙어 따라오는데(`css/lab-base.css` `.lab-side`), 틀에서는 아래 단추 줄이 늘 화면에 붙어 있으므로 그만큼 낮게 잡는다(`css/kit.css`, `even` 은 붙지 않으므로 빼고) — 칸의 아래쪽이 단추 줄에 가리지 않게. 오른쪽 칸에 놓인 예상 ↔ 결과 블록(`compare`)은 두 상자를 위아래로 쌓는다(좁은 칸에서 글이 잘게 꺾이지 않게).
- **이웃 단계 합치기**(`data-join`, 단계 `section` 에 적음. 2026-12-22 선생님 '탭으로 나누는 건 공간이 부족할 때만'): 짧은 단계에 `data-join` 을 적으면 **넓은 가로 화면**(폭 1000px 이상 + 가로 ≥ 세로, 두 칸 배치와 같은 조건)에서 바로 앞 단계와 한 화면에 나란히 놓인다 — 앞 단계 블록은 왼쪽 칸, 뒤 단계 블록은 오른쪽 칸. 예: `<section data-step="theory" data-join>`(1 목적 + 2 이론). 좁은 · 세로 화면은 그대로 한 단계씩.
  - 블록 하나를 반대쪽 칸으로 보내려면 `data-join-side="left|right"`(진자: 4 과정의 순서 글을 왼쪽 준비물 아래로, 변인 카드가 오른쪽 칸을 혼자 씀). 칸 폭은 `data-join="right-wide"`(2:3) · `"left-wide"`(3:2), 적지 않으면 같은 폭.
  - 단계 이름 · 번호 일곱 개와 단계 탭은 그대로 남고, 함께 보이는 두 탭이 같이 켜진다. 단추 줄은 하나(뒤 단계의 것): '이전'은 앞 단계의 앞으로, '다음'은 뒤 단계의 다음으로. 어느 탭을 눌러도 같은 화면이 열린다.
  - **수업에서 선생님이 뒤 단계를 아직 열지 않았으면** 그 칸에 '🔒 다음 단계(2. 이론)는 선생님이 열면 여기에 보임' 한 줄만 보이고, 열면 그 자리에 바로 나타난다(단계 열기 규칙은 `js/class-share.js` 그대로). 수업 주소(`?c=`)로 연 화면은 수업 정보가 오기 전에는 합치지 않는다 — 잠긴 단계가 잠깐 보였다 사라지지 않게. 변인 카드를 정하기 전 '다음' 잠금(`js/report-ai.js`)도 그대로 — 안내 글은 왼쪽 칸 아래 빈 자리에.
  - 짝은 실험마다 페이지에 미리 적은 것만(화면에서 재서 정하지 않음 — 긴 답을 쓰는 동안 화면이 갑자기 갈라지지 않게). 앞 단계가 이미 다른 단계와 짝이면, 첫 단계이면, 두 단계 가운데 하나가 두 칸 배치(`data-side`)를 쓰면 `lab.problems` 에 쌓이고 합치지 않는다. 가설연역도 같은 짝을 쓴다(① 문제 인식 + ② 가설 설정이 한 화면, ③ 탐구 설계는 준비물과 과정이 나란히). 다른 화면 안(`embed`) · 발표 보기에서는 합치지 않는다.
  - 고를 때의 기준: 두 단계가 노트북(1366×768)에서 합쳐도 스크롤 없이 들어오는가. 진자는 1 + 2, 3 + 4. 5 데이터 · 6 결과 · 7 결론은 이미 화면을 다 써서 합치지 않는다.
- **머리 · 띠 자리**(`data-slot`): 단계 밖(`main` 바로 아래)에 `data-slot="status"`(머리 한 줄 안) · `"seat"` · `"bar"`(머리 아래 띠, 수업 띠가 그 뒤에 붙음)로 적어 둔 것은 틀이 그 자리로 옮긴다 — 기기 고르기(`<span id="…" data-slot="status">` + `LabUI.deviceSwitch`), '이 화면은 노트북용임' 안내 등. 머리에 둔 기기 고르기는 넓은 가로 화면(두 칸)이 아니면 그림 글자 하나(📱 · 📟 · 💻)만 보이는 작은 고르기로 줄어 제목 자리를 남긴다. 모르는 자리 이름은 `lab.problems` 에 쌓인다.
- **순서 바꾸기 · 숨기기**(`layout`): 단계 안에서만 옮긴다(다른 단계로는 옮기지 않음). 목록에 적힌 것이 먼저, 안 적힌 것은 페이지에 적힌 순서로 뒤에 놓인다. 숨긴 블록은 화면에서 빠지지만 문서에는 남는다(`.kit-off`). 지금은 코드의 목록만 읽는다 — 선생님이 화면에서 바꾸는 편집은 5단계에서 붙인다.
- **약속을 어긴 곳**은 `lab.problems` 에 글로 쌓이고 콘솔에 한 번 찍힌다(화면은 되는 데까지 그림): 단계가 일곱 개가 아님, 이름표가 없거나 겹침, 모르는 블록 종류, 단계 밖에 놓인 것, 꼭 있는 블록을 숨기려 함, 다른 단계의 블록을 옮기려 함. 틀로 옮긴 페이지의 시험은 `lab.problems` 가 비어 있는지 본다.
- **좁은 화면(640px 보다 좁음)에서도 머리는 한 줄**: 진행 방법(7단계 · 가설연역) 고르기는 지금 고른 것 하나만 알약으로 보이고, 누르면 팝업에서 고른다(`js/kit/popup.js` 를 불러온 페이지). 보내기 상태는 자리가 모자라면 줄인다(…). 넓은 화면에서는 고르기가 머리 오른쪽에 그대로 나란히.
- 틀이 만드는 것은 예전 페이지가 손으로 적던 것과 같은 모양이다(`nav.steps` · `section.step-panel` · `.step-next` · `.lab-split`). 그래서 단계 열기(수업) · 진행 방법(가설연역) · 작은 탭(`data-subtab`) · 설명 장 답 가리기(`data-lesson-answer`) · 발표 보기 · 크게 보기가 그대로 움직인다.
- 돌려받는 것: `lab.problems` · `lab.blocks('data')` · `lab.block('timer')` → `{ key, type, step, kind, side, hidden, el, part }` · `lab.slot('status' | 'seat' | 'bar')`(머리의 보내기 상태 · 내 자리 · 수업 띠 자리) · `lab.layout()` · `lab.show('data')` · `lab.current()` · `lab.joined()`(지금 한 화면에 함께 보이는 두 단계 `['materials', 'procedure']`, 아니면 `null`) · `lab.share` · `lab.report` · `lab.stepper`.
- 틀 페이지 안의 단추 · 카드(`.card`) · 소제목(`h2`) 기본 모양도 `css/kit.css` 가 정한다(실험마다 따로 그리지 않게). 종류가 정해진 단추(탭 · 고르기 · 부품)는 자기 규칙이 이긴다.
- 틀을 쓰는 실험 페이지: **발포 비타민 로켓(고등)** `projects/vitamin-rocket.html` (시범 실험, 2026-12-21 — 새 실험을 옮길 때 이 페이지와 `js/vitamin-rocket.js` 맨 아래 '시작'을 본보기로), **스마트폰 진자 분석 화면** `projects/pendulum-report.html` (2026-12-21 — 폰 측정 · 노트북 분석으로 나뉜 실험의 본보기: 기기 고르기 · 폰 안내를 `data-slot` 으로, QR 카드를 오른쪽 칸에), **열평형 실험** `projects/thermal-equilibrium.html` (2026-12-22 — 센서로 재는 실험의 본보기: 실시간 그래프를 그래프 블록에 두고 `lab.block('live').part.draw(…)` 로 그림, 저장한 회차는 회차 목록 블록 + 자세히 팝업의 `actions` 로 회차마다 CSV, 긴 단계는 합치지 않고 단계 안에서 두 칸), **탄소 양자점 형광 실험** `projects/quantum-dot.html` (2026-12-22 — 폰 · 태블릿 카메라로 재는 실험의 본보기: 카메라 왼쪽 · 기록 칸 오른쪽을 측정 도구 블록 하나 안에, 잰 시료는 회차 목록 부품에 `noun: '시료'` · 색 점 `dot`, 그래프 둘은 그래프 블록 둘을 나란히), **이상기체 상태 방정식 검증** `projects/ideal-gas.html` (2026-12-22 — 카드 하나에 길게 적혀 있던 옛 페이지를 옮기는 본보기: 단계마다 카드를 블록으로 나눠 두 칸에, 표 · 그래프가 많은 6 결과와 글 쓰는 칸이 많은 7 결론은 작은 탭, 지우기 물음은 공통 팝업 + 되돌리기 알림. 그래프는 이미 공통 그래프라 캔버스를 그대로 둠 — 인쇄용 보고서 보기도 같은 그리기 함수를 씀), **말루스 법칙 실험** `projects/malus-law.html` (2026-12-22 — 폰 · 태블릿 카메라로 재고 그래프가 다섯인 실험: 6 결과는 작은 탭 셋(점검 · 모델 비교 · 정규화)이고 탭 안에서 표 옆에 그래프 둘 · 그래프 셋을 옆으로, 그래프 높이는 화면 높이에 맞춤(`clamp(… 100vh …)`). 5 데이터의 카메라 카드 · 측정 카드는 틀의 두 칸에 하나씩 두고, 측정하는 동안 볼 것(지금 값 · 기록 단추)을 카드 위쪽으로 올려 태블릿 한 화면에. 결측 사유는 `LabKit.ask` 의 `check` 로 빈칸을 막음)., **전자기 유도 실험** `projects/em-induction.html` (2026-12-22 — 스크립트가 페이지 안에 있는 실험: 시작 부분만 `LabKit.frame` 으로 바꿈. 짧은 글 묶음 다섯인 2 이론은 탭 대신 두 단(`column-count`), 5 데이터는 연결 · 설정 · 지금 값을 한 카드에 모아 측정 그래프 옆에, 6 결과는 작은 탭 둘(그래프 옆에 분석 값 / 비교 표)이고 표의 📈 는 그래프 탭을 엶. 수업 띠가 있을 때 그래프를 낮추는 것은 `.kit-lab > .kit-bar:not(:empty) ~ .step-panel …` 로), **자유낙하 · 2차원 운동 분석** `projects/free-fall.html` (2026-12-23 — 찍기 → 점 찍기 → 합성처럼 차례가 있는 측정의 본보기: 측정 도구 블록 하나 안에 작은 탭 ① 찍기 · ② 점 찍기 · ③ 표 · 사진을 두고 스크립트가 탭 단추를 눌러 저절로 넘김, 노트북(분석만)은 스타일로 탭 줄을 숨기고 QR 카드 | 표만. 카메라 카드 · 장면 그림은 남는 화면 높이(`100dvh` − 머리 · 탭 · 단추 줄)에 맞춰 한 화면에. 노트북의 QR 로 연 폰에서는 `ClassShare` 가 만든 '고른 회차 보내기' 띠를 ③ 안으로 옮겨 카메라가 첫 화면에 옴). 나머지 실험은 하나씩 옮긴다(2026-12-21 선생님 '하나씩 바로 옮기기'). '내 자리'를 머리의 단추와 팝업으로 바꾸는 일은 아직(수업 띠가 머리 아래 `lab.slot('bar')` 에 예전 모양으로 들어감).

## 기본 블록 — 여러 실험이 똑같이 쓰는 아홉 가지 (`js/kit/blocks.js`)

`js/kit/frame.js` 다음에 불러온다(회차 목록을 쓰면 `js/kit/popup.js` · `js/kit/runs.js`, 그래프 칸을 쓰면 `js/lab-chart.js`, 글 쓰는 블록을 쓰면 `js/report-ai.js` 도). 실험만의 것(조건 고르기 · 초시계 같은 측정 도구)은 그 실험 페이지에 `tool` · `text` 블록으로 적는다.

| `data-block` | 이름 | 종류 | 설 자리 | 하는 일 |
|---|---|---|---|---|
| `look` | 먼저 보기 그림 | 뺄 수 있음 | 왼쪽 | 페이지에 적은 그림 · 글 그대로 |
| `ask` | 물음 칸 | 더할 수 있음 | 왼쪽 | 보고서 항목 한 칸을 그 자리에서 씀. `data-sec="보고서 항목"`(없으면 이름표) |
| `vars` | 변인 카드 | 꼭 있음 | 왼쪽 | 바꿀 것 · 같게 둘 것 · 예상. `data-sec`(없으면 `design`) |
| `compare` | 예상과 결과 견주기 | 뺄 수 있음 | 길게 | 변인 카드의 예상과 결과를 나란히. `data-sec`(없으면 `design`) |
| `report` | 보고서 항목 | 꼭 있음 | 길게 | 보고서 쓰기 · AI 피드백. 7. 결론에 하나 — 틀이 `ReportAI.init` 의 `mount` 로 넘김 |
| `runs` | 회차 목록 | 꼭 있음 | 길게 | 저장한 회차 카드 줄(`LabKit.runs`). 설정은 `blocks: { 이름표: { title, card, detail, onDelete, csv … } }` |
| `graph` | 그래프 칸 | 더할 수 있음 | 오른쪽 | 공통 그래프(`LabChart`). `part.draw(spec)`. 카드 안의 자리는 `<div data-graph-spot></div>`(없으면 맨 아래) |
| `table` | 측정 표 | 꼭 있음 | 길게 | 줄과 칸이 있는 표. `part.set({ columns, rows, empty, flag, label })` |
| `check` | 우리 조 점검 | 뺄 수 있음 | 왼쪽 | ✅ ⚠ 로 짚어 주는 목록. `part.set([{ state, text, note }])` |

```html
<section data-step="data">
    <div class="card" data-block="tool" data-key="timer">… 이 실험만의 측정 도구 …</div>
    <div class="card" data-block="graph" data-key="graph"><h2>질량 – 주기² 그래프</h2></div>
    <div class="card" data-block="runs" data-key="runs"></div>
</section>
<section data-step="result">
    <div class="card" data-block="check" data-key="control"><h2>🧪 변인 통제 점검</h2></div>
    <div class="card" data-block="table" data-key="means"><h2>조건별 평균</h2></div>
    <div data-block="compare" data-key="compare"></div>
</section>
<script>
var lab = LabKit.frame({ exp: 'vrocket', blocks: { runs: { title: '저장한 회차', card: 회차 => ({ sub: '40 °C', value: '17.90', unit: 's' }) } }, report: { sections: [ … ] } });
function 다시_그리기() {
    lab.block('runs').part.set(회차들);                                          // LabKit.runs 가 돌려주는 것 그대로 (set · open · more)
    lab.block('graph').part.draw({ x: { label: '질량 (g)' }, y: { label: '주기² (s²)' }, series: [ … ] });   // LabChart.draw 의 spec 그대로
    lab.block('means').part.set({
        columns: [{ label: '조건', key: 'label', head: true }, { label: '평균 (s)', get: 줄 => 줄.mean.toFixed(2), num: true }],
        rows: 줄들, empty: '회차를 저장하면 같은 조건끼리 묶임.', flag: 줄 => 줄.n < 3 ? 'warn' : '',
    });
    lab.block('control').part.set([
        { state: 'ok', text: LabKit.rich('바꿀 것(조작 변인): **물의 온도**') },
        { state: 'warn', text: '📏 조건 하나만 잼', note: '② 조건으로도 재기' },
    ]);
}
</script>
```

- **글 쓰는 블록 넷**(`ask` · `vars` · `compare` · `report`)은 자리만 잡는다. 안은 보고서 부품(`js/report-ai.js`)이 채우므로 글 · 저장 · AI 피드백 · 변인 카드를 다 고르기 전의 '다음' 잠금이 예전 그대로다. 블록에는 `class="card"` 를 붙이지 않는다(안에 들어오는 칸이 카드). 지금 진행 방법에 없는 물음 칸(7단계에서의 가설 등)은 자리도 차지하지 않는다. 물음 칸을 숨겨도(`layout.hide`) 그 항목은 7. 결론의 보고서에 남는다.
- **측정 표**: 칸은 `{ label, key 또는 get(줄, i), num(숫자 칸 — 오른쪽 맞춤), head(줄 제목 칸) }`. 값이 없으면(`null` · `NaN`) `–`. `flag(줄)` 이 `ok` · `warn` · `bad` 를 주면 그 줄에 바탕색. 표가 화면보다 넓으면 표만 옆으로 넘긴다.
- **우리 조 점검**: `state` 는 `ok` · `warn` · `bad` · `info`. `['warn', '글', '덧붙이는 글']` 처럼 배열로 줘도 된다. 상태는 색 띠로 보이니 글에도 ✅ ⚠ 를 함께 쓴다(색만으로 알리지 않게).
- **글은 글자 그대로** 들어간다(HTML 로 읽지 않음 — 학생이 쓴 글이 섞여도 안전). 굵게 할 곳만 `LabKit.rich('보통 **굵게** 보통')`. 요소(`Node`)나 `[글, 요소, 글]` 묶음을 줘도 된다.
- **그래프 칸**은 `LabChart.draw` 를 그대로 부른다(값 말풍선 · 범례 숨기기 · ⤢ 그래프 펼치기 포함). 폭이 바뀌면 공통 그래프가 스스로 다시 그리므로 숨은 단계에서 그려 두어도 된다. 높이는 화면 높이의 0.42배(240~460px). 그래프 위에 고르기 칸, 아래에 풀이 글을 한 카드에 두려면 그래프가 들어갈 자리에 `<div data-graph-spot></div>` 를 적는다(그래프와 그 풀이가 카드 둘로 갈라지지 않게).

## 이 부품으로 옮길 곳 (아직 옮기지 않음)

같은 시안으로 페이지마다 따로 만든 팝업 · 알림이 있다. 모양(폭 560px · 둥근 모서리 22px · 줄 52px · 어두운 알림)은 이 부품과 같고 코드만 따로다. 그 화면을 고칠 때 이 부품으로 바꾼다.

| 화면 | 지금 | 바꿀 것 |
|---|---|---|
| 📖 수업 자료 편집 (`js/lesson-editor.js`) | ⋯ 작은 창 `.le-sheet`, 알림 `.le-toast` | `LabKit.pick` · `LabKit.notice` |
| 수업 만들기 팝업 (`js/class-teacher.js` `#makeSheet`) | `.ct-sheet-box` + 손잡이 끌기 | `LabKit.popup({ body })` |
| 📝 평가 계획서 (`projects/assess.html` `#itemDlg`) | `<dialog class="as-dlg">` | `LabKit.popup({ body })` |
| 그 밖 | 브라우저 기본 알림 창 130곳 남짓 (지금 수는 `node tools/screen-contract.cjs` 가 셈) | `LabKit.confirm` · `ask` · `info` · `notice` |
| 📖 수업 자료 편집의 장 순서 (`js/lesson-editor.js` `.le-grip`) | 그 화면만의 끌기 코드 (위아래만) | `LabKit.drag(목록, { handle })` |
| 📝 평가 계획서의 평가 요소 순서 (`js/assess.js` `draggable="true"`) | 브라우저 기본 끌기 — 손가락으로는 잘 안 됨 | `LabKit.drag(목록, { handle })` |
| 보고서 실험 일곱 곳의 회차 표 (발포 비타민 로켓(고등)은 2026-12-21, 열평형 · 양자점은 2026-12-22 에 옮김) | 실험마다 따로 그린 표 + 줄마다 🗑 | `LabKit.runs` (실험 틀로 옮길 때) |
| CSV 만들기 · 읽기 (`csvCell` · `toCsv` · `parseCsv` 가 파일 스무 개 남짓에 따로) | 실험마다 따로, 수식 막기가 있는 곳과 없는 곳이 섞임 | `LabKit.csv` |

## 부품 모아 보기 — 손으로 써 보는 곳 (`projects/kit-demo.html`)

부품 세 가지를 폰 · 태블릿 · 전자칠판에서 직접 눌러 보고 끌어 보는 페이지다. 주소: `https://aks-sci-lab.web.app/projects/kit-demo.html`.

- 메인 페이지에 걸지 않고 검색에도 걸리지 않게 했다(`noindex`). 로그인 · 저장소 · 인터넷을 쓰지 않고, 여기서 한 일은 저장하지 않는다(다시 열면 처음 모습).
- 작은 탭 셋: **팝업 · 알림**(고르기 · 확인 · 되돌릴 수 없는 일 확인 · 입력 · 알려 주기, 알림 세 가지) / **끌어 놓기**(손잡이로 순서 바꾸기, 변인 카드를 칸으로 옮기기 — '바꿀 것' 칸은 한 장만) / **회차 목록**(연습 회차 넣기, 자세히, CSV).
- 부품의 모양 · 움직임을 고칠 때는 여기서 먼저 본다. 새 부품이나 새 옵션이 생기면 여기에 써 볼 곳을 하나 더한다(`js/kit-demo.js`, 틀 모양은 `css/kit-demo.css`).
- 부품을 쓰는 코드의 보기로도 읽는다 — `js/kit-demo.js` 는 부품 세 가지를 붙이는 가장 짧은 코드다.

## 시험

- 계산: `tests/kit-popup.test.cjs` · `tests/kit-drag.test.cjs` · `tests/kit-runs.test.cjs` · `tests/kit-frame.test.cjs` · `tests/kit-blocks.test.cjs`, 화면(기기 네 종류): `tests/kit-popup-ui.test.cjs` · `tests/kit-drag-ui.test.cjs` · `tests/kit-runs-ui.test.cjs` · `tests/kit-frame-ui.test.cjs` · `tests/kit-blocks-ui.test.cjs`(시험용 페이지 `tests/fixtures/frame/sample.html` · `blocks.html` — 사이트에는 올라가지 않음). 화면 사진은 `KIT_SHOTS=<폴더> node --test tests/kit-drag-ui.test.cjs`.
- 부품 모아 보기: `tests/kit-demo.test.cjs`(페이지 규칙 — 불러오는 순서 · 걸지 않음 · 저장하지 않음) · `tests/kit-demo-ui.test.cjs`(기기 네 종류에서 진짜 페이지를 열어 세 탭을 한 번씩 써 봄). 진짜 페이지를 여는 법: `K.openKit(browser, 기기, { path: 'projects/kit-demo.html' })`.
- 알림이 떠 있는 채로 다음 것을 누르는 시험은 알림을 글로 찾는다(`page.locator('.kit-notice', { hasText })`) — 앞 장면의 알림이 6초까지 남아 있다.
- 끌어 놓기를 쓰는 화면 시험: `tests/kit-page.cjs` 의 `hand`(폰 · 태블릿은 진짜 터치 입력, 노트북 · 전자칠판은 마우스) · `glide`(누른 채 여러 걸음으로 움직임). 손끝이 화면 밖이거나 가장자리(56px)면 화면이 밀리니, 끌 곳을 화면 가운데에 두고 시험한다.
- 부품을 쓰는 화면 시험에서는 팝업이 올라오는 움직임이 끝난 뒤에 누르거나 잰다(`tests/kit-page.cjs` 의 `shown`).
