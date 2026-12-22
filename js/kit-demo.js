// 부품 모아 보기 (projects/kit-demo.html, 리빌딩 1단계 ⑤) — 공통 부품(js/kit/)을 손으로 써 보는 곳. 여기서 한 일은 저장하지 않는다.
(function () {
    'use strict';
    var K = window.LabKit;
    function $(id) { return document.getElementById(id); }
    function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
    function say(text) { $('kdSay').textContent = text; }

    // ---------- 팝업 · 알림 ----------
    $('kdPick').addEventListener('click', function () {
        K.pick('물의 양', [{ label: '50 mL', value: 50 }, { label: '100 mL', value: 100, detail: '지난번에 고른 값' }, { label: '150 mL', value: 150 }], { value: 100, text: '이번 회차에 넣을 물의 양을 골라요.' })
            .then(function (v) { say(v == null ? '고르지 않고 닫았어요.' : '고른 값: ' + v + ' mL'); });
    });
    $('kdConfirm').addEventListener('click', function () {
        K.confirm('측정을 시작할까요?', { text: '센서를 책상 위에 가만히 올려 두세요.', ok: '시작하기' })
            .then(function (ok) { say(ok ? '시작하기를 눌렀어요.' : '그만두었어요.'); });
    });
    $('kdDanger').addEventListener('click', function () {
        K.confirm('이 수업을 지울까요?', { text: '학생들이 보낸 회차도 함께 지워지고 되돌릴 수 없어요.', ok: '지우기', danger: true })
            .then(function (ok) { say(ok ? '지우기를 눌렀어요. (연습이라 지워지는 것은 없어요)' : '그만두었어요.'); });
    });
    $('kdAsk').addEventListener('click', function () {
        K.ask('팀 이름', { placeholder: '예: 번개 로켓', maxLength: 12, required: true, check: function (t) { return t.length < 2 ? '두 글자 이상 써 주세요.' : ''; } })
            .then(function (t) { say(t == null ? '쓰지 않고 닫았어요.' : '쓴 이름: ' + t); });
    });
    $('kdInfo').addEventListener('click', function () {
        K.info('센서를 찾지 못했어요', { text: '센서 전원을 켜고 다시 눌러 주세요.' }).then(function () { say('알려 주기를 닫았어요.'); });
    });
    $('kdNote').addEventListener('click', function () { K.notice('선생님께 보냈어요'); });
    $('kdUndo').addEventListener('click', function () {
        K.notice('3회차를 지웠어요', { undo: function () { K.notice('3회차를 되살렸어요'); } });
    });
    $('kdWarn').addEventListener('click', function () { K.notice('인터넷이 끊겼어요. 다시 이어지면 보낼게요', { kind: 'warn' }); });

    // ---------- 끌어 놓기: 순서 바꾸기 ----------
    var list = $('kdList');
    ['준비물 확인하기', '가설 세우기', '측정하기', '그래프 그리기', '결론 쓰기'].forEach(function (name) {
        var li = el('li', 'kd-item'), grip = el('button', 'kit-grip');
        grip.type = 'button'; li.setAttribute('data-name', name);
        li.appendChild(grip); li.appendChild(el('b', '', name)); list.appendChild(li);
    });
    K.drag(list, {
        item: '.kd-item', handle: '.kit-grip',
        onDrop: function (e) { if (!e.undo) K.notice(e.item.getAttribute('data-name') + ': ' + (e.index + 1) + '번째로 옮겼어요', { undo: e.revert }); },
    });

    // ---------- 끌어 놓기: 칸으로 옮기기 ----------
    var board = $('kdBoard');
    [['tray', '변인 카드 모음', '', ['물의 온도', '물의 양', '발포 비타민 양', '통의 크기']],
     ['main', '바꿀 것', '(조작 변인) · 한 장만', []],
     ['ctl', '같게 둘 것', '(통제 변인)', []]].forEach(function (z) {
        var box = el('section', 'kd-zone' + (z[0] === 'tray' ? ' tray' : '')), h = el('h4', '', z[1] + ' '), chips = el('div', 'kd-chips');
        box.setAttribute('data-zone', z[0]); box.setAttribute('data-name', z[1]);
        if (z[2]) h.appendChild(el('small', '', z[2]));
        z[3].forEach(function (name) { var c = el('div', 'kd-chip', name); c.setAttribute('data-name', name); chips.appendChild(c); });
        box.appendChild(h); box.appendChild(chips); board.appendChild(box);
    });
    K.drag(board, {
        item: '.kd-chip', zone: '.kd-zone', list: '.kd-chips', sort: false,
        canDrop: function (chip, zone) { return zone.getAttribute('data-zone') !== 'main' || !zone.querySelector('.kd-chip') || "'바꿀 것' 칸에는 한 장만 놓을 수 있어요"; },
        onDrop: function (e) {
            if (!e.undo) K.notice("'" + e.item.getAttribute('data-name') + "' 카드를 '" + e.to.getAttribute('data-name') + "' 칸에 놓았어요", { undo: e.revert });
        },
    });

    // ---------- 회차 목록 ----------
    var runs = [[20, 31.2], [20, 29.8], [40, 17.9]].map(function (x) { return { temp: x[0], t: x[1] }; });
    var runList = K.runs($('kdRuns'), {
        empty: '아직 저장한 회차가 없어요. 위 단추로 연습 회차를 넣어 보세요.',
        card: function (r) { return { sub: r.temp + ' °C', value: r.t.toFixed(2), unit: 's' }; },
        detail: function (r) { return [['물의 온도 (조작 변인)', r.temp + ' °C'], ['발사까지 걸린 시간 (종속 변인)', r.t.toFixed(2) + ' s'], ['물의 양 (통제 변인)', '10 mL']]; },
        onDelete: function (r) { var before = runs; show(runs.filter(function (x) { return x !== r; })); return function () { show(before); }; },
        // 자세히 팝업에 더하는 단추: 그 회차 하나로 하는 일 (열평형 실험은 여기에 '⬇ CSV 저장')
        actions: [{ label: '같은 조건 하나 더', run: function (r) { show(runs.concat([practice(r.temp)])); K.notice(r.temp + ' °C 연습 회차를 하나 더 넣었어요'); } }],
        onClear: function () { var before = runs; show([]); return function () { show(before); }; },
        csv: {
            file: '부품 모아 보기 연습',
            columns: [{ label: 'no', get: function (r, i) { return i + 1; } }, { label: 'temp_C', key: 'temp' }, { label: 't_s', key: 't' }],
            onImport: function (table) {
                if (table.head.indexOf('temp_C') < 0 || table.head.indexOf('t_s') < 0) return '여기서 내려받은 CSV 파일만 불러올 수 있어요';
                var add = table.items.filter(function (x) { return x.t_s !== '' && isFinite(Number(x.t_s)) && isFinite(Number(x.temp_C)); })
                    .map(function (x) { return { temp: Number(x.temp_C), t: Number(x.t_s) }; });
                show(runs.concat(add));
                return add.length;
            },
        },
        items: runs,
    });
    function show(next) { runs = next; runList.set(runs); }
    function practice(temp) { return { temp: temp, t: Math.round((43 - temp * 0.62 + (Math.random() - 0.5) * 1.6) * 100) / 100 }; }
    $('kdAdd').addEventListener('click', function () { show(runs.concat([practice(runs.length % 2 ? 20 : 40)])); });
})();
