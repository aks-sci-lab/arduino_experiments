# 공통 부품 쓰는 법 (`js/kit/`, `css/kit.css`)

리빌딩 1단계(2026-12-11~)에서 만드는, 모든 화면이 함께 쓰는 부품이다. 지금은 **팝업 · 알림 · 끌어 놓기 · 회차 목록(CSV)**이 있다. 그래프는 공통 그래프 `js/lab-chart.js`(`LabChart.draw`)를 쓴다.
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
```

## 팝업 — 고르기 · 확인 · 입력

폰 · 태블릿에서는 아래에서 올라오는 창, 넓은 화면에서는 화면 가운데에 뜨는 창이다. 바깥을 누르거나 Esc, 뒤로 가기, (아래에서 올라오는 창은) 손잡이를 아래로 끌어 내리면 닫힌다. 모두 `Promise` 를 돌려준다.

| 하려는 일 | 쓰는 것 | 돌려받는 것 |
|---|---|---|
| 예·아니오를 물음 | `LabKit.confirm('3회차를 지울까요?', { text, ok: '지우기', cancel, danger: true })` | `true` / `false` (닫아도 `false`) |
| 여럿 가운데 고르기 | `LabKit.pick('물의 양', [{ label, detail, value, danger, disabled }], { value: 지금 값, text })` | 고른 `value`, 닫으면 `null` |
| 글 한 줄 받기 | `LabKit.ask('팀 이름', { value, placeholder, maxLength, required, check: 글 => '고칠 점' 또는 '' })` | 쓴 글, 닫으면 `null` |
| 꼭 읽어야 하는 것 알리기 | `LabKit.info('센서를 찾지 못했어요', { text })` | 닫으면 끝 |
| 그 밖 (요소를 넣기) | `LabKit.popup({ title, text, body: 요소, items, actions: [{ label, value, kind }], dismiss })` | 고른 `value`, 닫으면 `null` |

- 글은 글 그대로 보인다(HTML 로 읽지 않음). 꾸민 내용이 필요하면 `popup` 의 `body` 에 요소를 만들어 넣는다.
- 되돌릴 수 없는 일은 `danger: true` — 단추가 빨갛고 처음 초점이 '그만두기'에 간다.
- 꼭 골라야 닫히게 하려면 `dismiss: false`.
- 돌려받은 `Promise` 에 `close(값)` 이 붙어 있다. 단계가 바뀌는 등 화면이 넘어갈 때는 `LabKit.closeAll()`.
- **넓은 화면에서는 가운데**: 마우스를 쓰는 폭 1000px 이상(노트북 · 모니터)과 폭 1600px 이상(전자칠판)에서는 화면 가운데에 뜨고 손잡이가 없다. 맨 아래에 뜨면 누른 단추에서 멀고, 칠판에서는 손이 닿기 어려운 가장자리라서다. 손가락으로 쓰는 태블릿은 아래에서 올라오는 창 그대로.
- **뒤로 가기는 팝업만 닫는다**: 팝업이 떠 있을 때 뒤로 가기(안드로이드 뒤로 단추 · 옆으로 쓸기)를 하면 페이지를 떠나지 않고 맨 위 팝업만 닫힌다(닫힌 값은 `null`). 방문 기록에 같은 주소로 한 칸을 더해 두었다가, 단추로 닫으면 그 칸을 되물린다. `dismiss: false` 팝업은 닫히지 않는다. 팝업이 떠 있는 동안 주소(`#…`)를 바꾸는 화면은 먼저 `LabKit.closeAll()` 을 부르고, `popstate` 를 듣는 화면에서 이 동작이 걸리면 `LabKit.backCloses = false` 로 끈다.

## 알림 — 결과를 잠깐 보여 줌

```js
LabKit.notice('보냈어요');                                            // 3초 보이고 사라짐
LabKit.notice('3회차를 지웠어요', { undo: () => 되살리기() });          // '↶ 되돌리기' 단추, 6초
LabKit.notice('인터넷이 끊겼어요', { kind: 'warn', ms: 0 }).close();   // ms: 0 = 닫을 때까지
```

- **지우기는 묻지 말고 지운 뒤 '↶ 되돌리기'**: 되살릴 수 있는 것은 확인 팝업 대신 `notice(…, { undo })`. 되살릴 수 없는 것(수업 지우기, 최종 제출)만 `confirm(…, { danger: true })`.
- 한 번에 셋까지 보이고, 넷째가 오면 가장 오래된 것이 닫힌다.
- **되돌리기가 있는 알림은 하나만**: 새 되돌리기 알림이 뜨면 앞의 되돌리기 알림은 닫힌다. 옛 되돌리기를 남겨 두면 그 뒤에 한 일을 무시하고 옛 모습으로 돌아가 버린다.
- 알림(단추 밖)을 누르면 바로 닫힌다 — 알림이 떠 있는 동안 그 밑의 단추는 눌리지 않으므로, 기다리지 않고 치울 수 있게.
- 팝업이 떠 있는 동안에는 알림이 화면 위쪽에 보인다(아래에 두면 팝업의 줄 · 단추를 가림). 팝업이 닫히면 다시 아래로.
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
        if (!e.undo) LabKit.notice(이름 + ' 카드를 ' + 칸이름 + ' 칸에 놓았어요', { undo: e.revert });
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
    empty: '아직 저장한 회차가 없어요. 위에서 시간을 재면 여기에 쌓여요.',
    name: (r, i) => (i + 1) + '회차',
    card: r => ({ sub: r.temp + ' °C', value: r.t.toFixed(2), unit: 's', flag: r.mixed ? '⚠ 함께 바뀜' : '' }),
    detail: r => [['물의 온도 (조작 변인)', r.temp + ' °C'], ['발사까지 걸린 시간 (종속 변인)', r.t.toFixed(2) + ' s']],
    canDelete: r => r.mine,                        // 같은 조 다른 기기 것은 지울 수 없음
    onDelete: r => { const 전 = runs; runs = runs.filter(x => x !== r); 저장(); list.set(runs); return () => { runs = 전; 저장(); list.set(runs); }; },
    onClear: () => { const 전 = runs; runs = []; 저장(); list.set(runs); return () => { runs = 전; 저장(); list.set(runs); }; },
    more: [{ label: '연습 회차 하나 넣기', run: 연습 }],
    csv: { file: '발포 비타민 로켓', columns: [{ label: 'temp_C', key: 'temp' }, { label: 't_s', get: r => r.t }], onImport: 표 => 넣기(표.items) },
});
list.set(runs);   // 회차가 바뀔 때마다
```

- **부품은 보여 주기만 한다.** 회차를 간직하고 저장하고 보내는 것은 화면의 일. 바뀔 때마다 `list.set(회차들)`.
- **회차 하나 지우기는 묻지 않는다.** `onDelete` · `onClear` 가 지운 뒤 '되살리는 함수'를 돌려주면 알림에 '↶ 되돌리기'가 붙는다(`false` 를 돌려주면 지우지 않은 것으로 봄).
- **'회차 모두 지우기'만 한 번 묻는다**(빨간 확인 '회차 N개를 모두 지울까요?', N 은 지울 수 있는 회차 수). 잘못 누르면 잃는 것이 많고 되돌리기 알림은 6초 뒤 사라지기 때문이다. '모두 지우기'를 누른 뒤에야 `onClear` 를 부른다.
- 새 회차가 늘면 그 카드를 잠깐 물들이고 끝으로 밀어 보여 준다. 처음 채울 때(만들 때 `items` 로 주거나 첫 `set`)는 조용히.
- `card` 는 `{ sub, value, unit, flag }` — 윗줄은 '이름 · sub', 큰 글씨는 값. `detail` 은 `[이름, 값]` 줄들.
- 더 보기에는 준 것만 나온다: `more` 의 줄, `csv.onImport` 가 있으면 'CSV 파일 불러오기', `csv.columns` 가 있으면 'CSV 파일로 내려받기', `onClear` 가 있으면 '회차 모두 지우기'.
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
| 보고서 실험 아홉 곳의 회차 표 (`js/vitamin-rocket.js` `renderRuns` 등) | 실험마다 따로 그린 표 + 줄마다 🗑 | `LabKit.runs` (실험 틀로 옮길 때) |
| CSV 만들기 · 읽기 (`csvCell` · `toCsv` · `parseCsv` 가 파일 스무 개 남짓에 따로) | 실험마다 따로, 수식 막기가 있는 곳과 없는 곳이 섞임 | `LabKit.csv` |

## 부품 모아 보기 — 손으로 써 보는 곳 (`projects/kit-demo.html`)

부품 세 가지를 폰 · 태블릿 · 전자칠판에서 직접 눌러 보고 끌어 보는 페이지다. 주소: `https://aks-sci-lab.web.app/projects/kit-demo.html`.

- 메인 페이지에 걸지 않고 검색에도 걸리지 않게 했다(`noindex`). 로그인 · 저장소 · 인터넷을 쓰지 않고, 여기서 한 일은 저장하지 않는다(다시 열면 처음 모습).
- 작은 탭 셋: **팝업 · 알림**(고르기 · 확인 · 되돌릴 수 없는 일 확인 · 입력 · 알려 주기, 알림 세 가지) / **끌어 놓기**(손잡이로 순서 바꾸기, 변인 카드를 칸으로 옮기기 — '바꿀 것' 칸은 한 장만) / **회차 목록**(연습 회차 넣기, 자세히, CSV).
- 부품의 모양 · 움직임을 고칠 때는 여기서 먼저 본다. 새 부품이나 새 옵션이 생기면 여기에 써 볼 곳을 하나 더한다(`js/kit-demo.js`, 틀 모양은 `css/kit-demo.css`).
- 부품을 쓰는 코드의 보기로도 읽는다 — `js/kit-demo.js` 는 부품 세 가지를 붙이는 가장 짧은 코드다.

## 시험

- 계산: `tests/kit-popup.test.cjs` · `tests/kit-drag.test.cjs` · `tests/kit-runs.test.cjs`, 화면(기기 네 종류): `tests/kit-popup-ui.test.cjs` · `tests/kit-drag-ui.test.cjs` · `tests/kit-runs-ui.test.cjs`. 화면 사진은 `KIT_SHOTS=<폴더> node --test tests/kit-drag-ui.test.cjs`.
- 부품 모아 보기: `tests/kit-demo.test.cjs`(페이지 규칙 — 불러오는 순서 · 걸지 않음 · 저장하지 않음) · `tests/kit-demo-ui.test.cjs`(기기 네 종류에서 진짜 페이지를 열어 세 탭을 한 번씩 써 봄). 진짜 페이지를 여는 법: `K.openKit(browser, 기기, { path: 'projects/kit-demo.html' })`.
- 알림이 떠 있는 채로 다음 것을 누르는 시험은 알림을 글로 찾는다(`page.locator('.kit-notice', { hasText })`) — 앞 장면의 알림이 6초까지 남아 있다.
- 끌어 놓기를 쓰는 화면 시험: `tests/kit-page.cjs` 의 `hand`(폰 · 태블릿은 진짜 터치 입력, 노트북 · 전자칠판은 마우스) · `glide`(누른 채 여러 걸음으로 움직임). 손끝이 화면 밖이거나 가장자리(56px)면 화면이 밀리니, 끌 곳을 화면 가운데에 두고 시험한다.
- 부품을 쓰는 화면 시험에서는 팝업이 올라오는 움직임이 끝난 뒤에 누르거나 잰다(`tests/kit-page.cjs` 의 `shown`).
