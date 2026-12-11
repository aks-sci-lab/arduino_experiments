# 공통 부품 쓰는 법 (`js/kit/`, `css/kit.css`)

리빌딩 1단계(2026-12-11~)에서 만드는, 모든 화면이 함께 쓰는 부품이다. 지금은 **팝업 · 알림**이 있다(끌어 놓기 · 회차 목록은 다음 PR 들). 그래프는 공통 그래프 `js/lab-chart.js`(`LabChart.draw`)를 쓴다.
새 화면과 새 코드는 브라우저 기본 알림 창(`alert`·`confirm`·`prompt`) 대신 이 부품을 쓴다. 예전 화면은 실험 틀로 옮길 때 바꾼다.

## 붙이는 법

```html
<link rel="stylesheet" href="../css/lab-base.css">
<script src="../js/lab-ui.js"></script>
<link rel="stylesheet" href="../css/kit.css">
<script src="../js/kit/popup.js"></script>
```

## 팝업 — 고르기 · 확인 · 입력

아래에서 올라오는 창이다. 바깥을 누르거나 Esc, 손잡이를 아래로 끌어 내리면 닫힌다. 모두 `Promise` 를 돌려준다.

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

## 알림 — 결과를 잠깐 보여 줌

```js
LabKit.notice('보냈어요');                                            // 3초 보이고 사라짐
LabKit.notice('3회차를 지웠어요', { undo: () => 되살리기() });          // '↶ 되돌리기' 단추, 6초
LabKit.notice('인터넷이 끊겼어요', { kind: 'warn', ms: 0 }).close();   // ms: 0 = 닫을 때까지
```

- **지우기는 묻지 말고 지운 뒤 '↶ 되돌리기'**: 되살릴 수 있는 것은 확인 팝업 대신 `notice(…, { undo })`. 되살릴 수 없는 것(수업 지우기, 최종 제출)만 `confirm(…, { danger: true })`.
- 한 번에 셋까지 보이고, 넷째가 오면 가장 오래된 것이 닫힌다.
- 화면 아래에 붙어 있는 줄이 있는 페이지는 `:root { --kit-notice-bottom: 84px; }` 처럼 띄울 높이를 준다.

## 이 부품으로 옮길 곳 (아직 옮기지 않음)

같은 시안으로 페이지마다 따로 만든 팝업 · 알림이 있다. 모양(폭 560px · 둥근 모서리 22px · 줄 52px · 어두운 알림)은 이 부품과 같고 코드만 따로다. 그 화면을 고칠 때 이 부품으로 바꾼다.

| 화면 | 지금 | 바꿀 것 |
|---|---|---|
| 📖 수업 자료 편집 (`js/lesson-editor.js`) | ⋯ 작은 창 `.le-sheet`, 알림 `.le-toast` | `LabKit.pick` · `LabKit.notice` |
| 수업 만들기 팝업 (`js/class-teacher.js` `#makeSheet`) | `.ct-sheet-box` + 손잡이 끌기 | `LabKit.popup({ body })` |
| 📝 평가 계획서 (`projects/assess.html` `#itemDlg`) | `<dialog class="as-dlg">` | `LabKit.popup({ body })` |
| 그 밖 | 브라우저 기본 알림 창 130곳 남짓 (지금 수는 `node tools/screen-contract.cjs` 가 셈) | `LabKit.confirm` · `ask` · `info` · `notice` |

## 시험

- 계산: `tests/kit-popup.test.cjs`, 화면(기기 네 종류): `tests/kit-popup-ui.test.cjs`. 화면 사진은 `KIT_SHOTS=<폴더> node --test tests/kit-popup-ui.test.cjs`.
- 부품을 쓰는 화면 시험에서는 팝업이 올라오는 움직임이 끝난 뒤에 누르거나 잰다(`tests/kit-page.cjs` 의 `shown`).
