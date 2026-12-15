// 공통 부품: 끌어 놓기 (리빌딩 1단계 ②, 2026-12-15) — 모양은 css/kit.css, 쓰는 법은 docs/kit.md
//
// 손가락·마우스로 잡아 끌어 순서를 바꾸거나 다른 칸으로 옮긴다. 끌기 어려울 때는 눌러서 팝업에서 옮길 곳을 고른다
// (같은 일을 두 가지 방법으로 — 작은 폰·키보드·화면 읽어 주기에서도 됨).
//   var d = LabKit.drag(root, {
//       item: '.card',              // 끌 수 있는 것 (꼭). 칸(또는 list) 바로 아래 자식이어야 함
//       handle: '.kit-grip',        // 손잡이. 주면 손잡이만 잡고 끈다 — 목록이 길어 손가락으로 화면을 밀어야 하는 곳
//       zone: '.slot',              // 놓을 수 있는 칸. 안 주면 root 가 칸 하나 (순서 바꾸기만)
//       list: '.cards',             // 칸 안에서 카드가 놓이는 곳. 안 주면 칸 자체
//       sort: true,                 // 칸 안에서 순서도 바꿈. false 면 칸만 옮기고 맨 뒤에 놓임
//       tap: true,                  // 누르면 '어디로 옮길까요?' 팝업 (js/kit/popup.js 가 있을 때). 손잡이가 있으면 손잡이를 누를 때
//       hold: 300,                  // 손잡이 없이 손가락으로 끌 때 길게 누르는 시간(ms). 그 전에 밀면 화면이 움직임. 0 이면 바로 끌림
//       name: 요소 => '물의 양',     // 팝업 제목·읽어 주기에 쓸 이름 (안 주면 data-name → aria-label → 글)
//       zoneName: 칸 => '바꿀 것',
//       canDrop: (요소, 칸) => true, // false 면 그 칸에는 놓을 수 없음. 글을 돌려주면 놓을 수 없고, 그 글(까닭)을 알림 · 팝업에 보여 줌
//       onDrop: e => { ... }        // 옮긴 뒤. e = { item, from, to, oldIndex, index, undo, revert() }. false 를 돌려주면 제자리로
//   });
//   d.move(요소, 칸, 몇 번째)   d.refresh()   d.destroy()
// e.revert() 는 제자리로 되돌리고 onDrop 을 한 번 더 부른다(e.undo === true) → LabKit.notice('옮겼어요', { undo: e.revert })
// 키보드: 손잡이(없으면 카드)에서 ↑ ↓ ← → 로 한 칸씩, Home · End 로 맨 앞 · 맨 뒤, Enter 로 팝업. 끄는 중 Esc 는 그만두기.
// 놓이는 곳은 늘 점선 빈자리 표시가 있는 곳: 받지 않는 칸 위에서는 표시가 제자리로 돌아가고, 칸 밖에서는 마지막 자리에 남는다.
// 받지 않는 칸 위에서 손을 떼면 카드는 제자리로 돌아가고 까닭을 경고 알림으로 알려 준다 (js/kit/popup.js 가 있을 때).
(function (root, factory) {
    var kit = factory(root);
    if (typeof module === 'object' && module.exports) module.exports = kit;
    if (root) root.LabKit = Object.assign(root.LabKit || {}, kit);
})(typeof window !== 'undefined' ? window : null, function (win) {
    'use strict';
    var doc = win ? win.document : null;
    var START_PX = 6, HOLD_MS = 300, HOLD_SLOP = 10, LOCK_MS = 140, SETTLE_MS = 150, EDGE = 56, EDGE_MAX = 16;
    var TOUCH = { passive: false };
    var liveBox = null;

    // ---- 계산만 하는 것 (브라우저 없이도 시험) ----
    // 놓인 모양: 위아래로 쌓였으면 'y', 옆으로 나란하면(줄 바꿈 포함) 'x'. rects = 차례대로 { left, top, right, bottom }
    function axisOf(rects) {
        for (var i = 1; i < (rects || []).length; i++) {
            var a = rects[i - 1], b = rects[i];
            if (b.left >= a.right - 1 && b.top < a.bottom - 1 && b.bottom > a.top + 1) return 'x';
        }
        return 'y';
    }
    // 손가락 자리 (x, y) 가 몇 번째 앞인지 (0 ~ rects.length). 'y' 는 가운데 높이로, 'x' 는 읽는 차례(윗줄 먼저, 같은 줄은 왼쪽 먼저)로 셈
    function insertAt(rects, x, y, axis) {
        var n = 0;
        (rects || []).forEach(function (r) {
            if (axis === 'x') {
                if (r.bottom <= y || (r.top <= y && (r.left + r.right) / 2 < x)) n++;
            } else if ((r.top + r.bottom) / 2 < y) n++;
        });
        return n;
    }
    // 가장자리 가까이 끌고 가면 화면을 밀어 줄 빠르기(px/그림 한 장). lo ~ hi 가 보이는 범위, band 안에 들면 깊이 들어갈수록 빠름
    function edgeSpeed(pos, lo, hi, band, max) {
        band = band || EDGE; max = max || EDGE_MAX;
        if (!(hi - lo > band * 2)) return 0;
        if (pos < lo + band) return -Math.max(1, Math.round(max * Math.min(1, (lo + band - pos) / band)));
        if (pos > hi - band) return Math.max(1, Math.round(max * Math.min(1, (pos - (hi - band)) / band)));
        return 0;
    }
    // 누른 뒤 끌기를 언제 시작할지: 0 = 6px 움직이면 바로, 그 밖 = 그만큼(ms) 길게 누른 뒤
    // 손가락으로 카드를 통째로 끌 때만 길게 누르기 (그 전에 밀면 화면이 움직여야 하므로). 손잡이·마우스·펜은 바로
    function holdFor(pointerType, hasHandle, hold) {
        if (pointerType !== 'touch' || hasHandle) return 0;
        if (typeof hold === 'number' && isFinite(hold) && hold >= 0) return hold;
        return HOLD_MS;
    }
    function clampIndex(i, n) { i = Math.round(Number(i)); if (!isFinite(i) || i > n) return n; return i < 0 ? 0 : i; }

    // ---- 화면 ----
    function reduced() { try { return win.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
    function arr(list) { return Array.prototype.slice.call(list || []); }
    function remove(node) { if (node && node.parentNode) node.parentNode.removeChild(node); }
    function rectOf(e) { return e.getBoundingClientRect(); }
    function say(text) {
        if (!liveBox || !liveBox.parentNode) {
            liveBox = doc.createElement('div'); liveBox.className = 'kit-live';
            liveBox.setAttribute('role', 'status'); liveBox.setAttribute('aria-live', 'polite');
            doc.body.appendChild(liveBox);
        }
        liveBox.textContent = ''; win.setTimeout(function () { if (liveBox) liveBox.textContent = text; }, 30);
    }
    // 자리가 바뀌는 것들을 부드럽게 (바뀌기 전 자리에서 새 자리로 미끄러짐)
    function flip(nodes, change) {
        if (reduced() || !nodes.length || typeof nodes[0].animate !== 'function') { change(); return; }
        var was = nodes.map(rectOf);
        change();
        nodes.forEach(function (n, i) {
            if (!n.isConnected) return;
            var now = rectOf(n), dx = was[i].left - now.left, dy = was[i].top - now.top;
            if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
            var k = n.offsetWidth ? now.width / n.offsetWidth : 1;
            n.animate([{ transform: 'translate(' + dx / (k || 1) + 'px,' + dy / (k || 1) + 'px)' }, { transform: 'none' }], { duration: LOCK_MS, easing: 'ease' });
        });
    }
    function scrollBox(node) {
        for (var p = node && node.parentElement; p && p !== doc.body && p !== doc.documentElement; p = p.parentElement) {
            var oy = win.getComputedStyle(p).overflowY;
            if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight + 1) return p;
        }
        return null;
    }

    function drag(root, o) {
        if (!doc || !doc.body) throw new Error('LabKit: 화면이 준비된 뒤에 불러 주세요');
        o = o || {};
        if (!root || !o.item) throw new Error('LabKit.drag: 끌 곳(root)과 끌 수 있는 것(item)을 주세요');
        var alive = true, press = null, cur = null, clickLock = 0, watch = null, tidy = 0;
        var api = { move: move, refresh: refresh, destroy: destroy };

        function zones() { return o.zone ? arr(root.querySelectorAll(o.zone)) : [root]; }
        function zoneOf(node) {
            if (!node || !root.contains(node)) return null;
            if (!o.zone) return root;
            var z = node.closest ? node.closest(o.zone) : null;
            return z && root.contains(z) ? z : null;
        }
        function listOf(zone) { return (o.list && zone.querySelector(o.list)) || zone; }
        function isItem(e) { return !!(e && e.nodeType === 1 && e.matches(o.item) && !e.classList.contains('kit-drag-space')); }
        function itemsIn(zone, except) { return arr(listOf(zone).children).filter(function (e) { return e !== except && isItem(e); }); }
        function itemOf(node) {
            for (var e = node; e && e !== root.parentNode; e = e.parentNode) {
                if (isItem(e)) { var z = zoneOf(e); return z && e.parentNode === listOf(z) ? e : null; }
            }
            return null;
        }
        function indexIn(item) { var z = zoneOf(item); return z ? itemsIn(z).indexOf(item) : -1; }
        function label(e, fn) {
            var t = typeof fn === 'function' ? fn(e) : '';
            return String(t || e.getAttribute('data-name') || e.getAttribute('aria-label') || '').trim();
        }
        function nameOf(item) { return label(item, o.name) || String(item.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30); }
        function zoneNameOf(zone) { return label(zone, o.zoneName); }
        // 놓을 수 없는 까닭: 놓을 수 있으면 '', 없으면 글 (canDrop 이 준 글, 없으면 칸 이름으로 만든 글)
        // here: 칸 이름 바로 아래에 보일 때(팝업의 줄) — 칸 이름을 되풀이하지 않음
        function whyNot(item, zone, here) {
            if (zone === zoneOf(item) || typeof o.canDrop !== 'function') return '';
            var r = o.canDrop(item, zone);
            if (typeof r === 'string' && r.trim()) return r.trim();
            if (r !== false) return '';
            var zn = here ? '' : zoneNameOf(zone);
            return zn ? "'" + zn + "' 칸에는 놓을 수 없어요" : '여기에는 놓을 수 없어요';
        }
        function allowed(item, zone) { return !whyNot(item, zone); }
        // 카드 안의 단추·입력칸은 끌기·팝업을 시작하지 않고 그대로 쓰게 둠
        function busyPart(t, item) {
            var c = t && t.closest ? t.closest('button, a[href], input, select, textarea, label, summary, [contenteditable=""], [contenteditable="true"]') : null;
            return !!(c && c !== item && item.contains(c));
        }
        // 다른 것들 가운데 index 번째 자리에 넣음 (others = 그 칸의 다른 카드들)
        function put(list, node, others, index) {
            if (others[index]) list.insertBefore(node, others[index]);
            else if (others.length) list.insertBefore(node, others[others.length - 1].nextSibling);
            else list.appendChild(node);
        }

        // 카드에 표시: 글 고르기 막기, 손잡이가 없으면 키보드로 갈 수 있게
        function refresh() {
            if (!alive) return;
            arr(root.querySelectorAll(o.item)).forEach(function (e) {
                if (!itemOf(e)) return;
                e.classList.add('kit-drag-item');
                if (o.handle) {
                    e.classList.add('kit-has-grip');
                    var g = e.querySelector(o.handle);   // 글 없는 손잡이에 읽어 줄 이름
                    if (g && !g.hasAttribute('aria-label') && !String(g.textContent || '').trim()) g.setAttribute('aria-label', nameOf(e) + ' 옮기기');
                } else {
                    if (o.hold === 0) e.classList.add('kit-drag-now');
                    if (!e.hasAttribute('tabindex') && !/^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(e.tagName)) e.setAttribute('tabindex', '0');
                }
            });
        }

        // ---------- 누르기 → 끌기 ----------
        function onDown(ev) {
            if (!alive || press || cur || ev.button > 0 || ev.isPrimary === false) return;
            var t = ev.target, grip = o.handle && t.closest ? t.closest(o.handle) : null;
            if (o.handle && !grip) return;
            var item = itemOf(grip || t);
            if (!item || (!o.handle && busyPart(t, item))) return;
            press = { item: item, id: ev.pointerId, type: ev.pointerType, x0: ev.clientX, y0: ev.clientY, x: ev.clientX, y: ev.clientY, timer: 0,
                      hold: holdFor(ev.pointerType, !!o.handle, o.hold) };
            item.classList.add('kit-drag-item');
            listen(true);
            if (press.hold) press.timer = win.setTimeout(function () { if (press && !cur) lift(); }, press.hold);
        }
        function onMove(ev) {
            if (!press || ev.pointerId !== press.id) return;
            press.x = ev.clientX; press.y = ev.clientY;
            if (cur) return;
            var d = Math.sqrt(Math.pow(press.x - press.x0, 2) + Math.pow(press.y - press.y0, 2));
            if (press.hold) { if (d > HOLD_SLOP) endPress(); return; }   // 길게 누르기 전에 움직이면 화면 밀기로 봄
            if (d >= START_PX) lift();
        }
        function onUp(ev) {
            if (!press || ev.pointerId !== press.id) return;
            if (!cur) { endPress(); return; }           // 끌지 않고 뗌 → 누르기(click)가 이어짐
            press.x = ev.clientX; press.y = ev.clientY;
            clickLock = Date.now() + 400;               // 끌기 뒤 따라오는 누르기 한 번은 무시
            drop();
        }
        function onCancel(ev) { if (press && (!ev || ev.pointerId === press.id)) { if (cur) cancel(); else endPress(); } }
        function onKeyWhile(ev) {
            if (!cur || ev.key !== 'Escape') return;
            ev.preventDefault(); ev.stopPropagation(); cancel();
            // 그만둔 뒤 손을 뗄 때 따라오는 누르기도 한 번 무시 (팝업이 뜨지 않게)
            var once = function () { doc.removeEventListener('pointerup', once, true); clickLock = Date.now() + 400; };
            doc.addEventListener('pointerup', once, true);
        }
        // 끄는 동안 화면이 밀리지 않게. 처음부터 root 에 달아 둠 — 누른 뒤에 달면 브라우저가 이미 '화면 밀기'로 정해 버릴 수 있음
        function onTouchMove(ev) { if (cur && ev.cancelable) ev.preventDefault(); }
        function stopIt(ev) { if (press || cur) ev.preventDefault(); }
        function listen(on) {
            var f = on ? 'addEventListener' : 'removeEventListener';
            doc[f]('pointermove', onMove, true); doc[f]('pointerup', onUp, true); doc[f]('pointercancel', onCancel, true);
            doc[f]('keydown', onKeyWhile, true);
            doc[f]('contextmenu', stopIt, true); doc[f]('selectstart', stopIt, true); win[f]('blur', onCancel);
        }
        function endPress() { if (press) win.clearTimeout(press.timer); press = null; listen(false); }

        // 들어 올림: 카드는 화면에 띄우고(조상의 overflow 에 잘리지 않게 fixed), 원래 자리에는 빈자리 표시를 둠
        function lift() {
            var item = press.item, list = item.parentNode, zone = zoneOf(item);
            if (!zone || !item.isConnected) { endPress(); return; }
            win.clearTimeout(press.timer);
            var r = rectOf(item), cs = win.getComputedStyle(item), w = item.offsetWidth, h = item.offsetHeight;
            var k = w ? r.width / w : 1; if (!(k > 0) || Math.abs(k - 1) < 0.02) k = 1;   // 크게 보기(zoom) 배율
            var space = doc.createElement(/^(UL|OL)$/.test(list.tagName) ? 'li' : 'div');
            space.className = 'kit-drag-space'; space.setAttribute('aria-hidden', 'true');
            space.style.height = h + 'px';
            var ls = win.getComputedStyle(list), inner = list.clientWidth - parseFloat(ls.paddingLeft || 0) - parseFloat(ls.paddingRight || 0);
            var full = Math.abs(w + parseFloat(cs.marginLeft || 0) + parseFloat(cs.marginRight || 0) - inner) < 3;
            if (!full) space.style.width = w + 'px';   // 줄을 가득 채우던 카드면 빈자리도 가득 (다른 폭의 칸으로 가도 맞게)
            ['marginTop', 'marginRight', 'marginBottom', 'marginLeft'].forEach(function (m) { space.style[m] = cs[m]; });
            if (/^inline/.test(cs.display)) space.style.display = 'inline-block';
            cur = { item: item, space: space, k: k, zone0: zone, index0: indexIn(item), zone: zone, style: item.getAttribute('style'),
                    gx: press.x0 - r.left, gy: press.y0 - r.top, ox: 0, oy: 0, lock: 0, over: null, no: null, raf: 0 };
            list.insertBefore(space, item);
            item.classList.add('kit-dragging');
            item.style.width = w + 'px'; item.style.height = h + 'px'; item.style.left = '0px'; item.style.top = '0px'; item.style.transform = 'none';
            var r0 = rectOf(item); cur.ox = r0.left; cur.oy = r0.top;   // fixed 의 기준점 (조상에 transform 이 있거나 zoom 이면 0 이 아님)
            doc.documentElement.classList.add('kit-drag-on');
            if (press.type !== 'touch') { try { root.setPointerCapture(press.id); } catch (e) { /* 없음 */ } }   // 창 밖에서 떼어도 알 수 있게
            try { win.getSelection().removeAllRanges(); } catch (e) { /* 없음 */ }
            if (press.hold && win.navigator && typeof win.navigator.vibrate === 'function') { try { win.navigator.vibrate(8); } catch (e) { /* 없음 */ } }
            place(); frame();
        }
        function place() {
            var c = cur;
            c.item.style.transform = 'translate3d(' + (press.x - c.gx - c.ox) / c.k + 'px,' + (press.y - c.gy - c.oy) / c.k + 'px,0)';
        }
        function frame() {
            if (!cur || cur.done) return;
            place(); autoScroll(); hit();
            cur.raf = win.requestAnimationFrame(frame);
        }
        function autoScroll() {
            var v = edgeSpeed(press.y, 0, win.innerHeight);
            if (v) win.scrollBy(0, v);
            var box = scrollBox(cur.space);
            if (box) { var r = rectOf(box), u = edgeSpeed(press.y, r.top, r.bottom, 40, 12); if (u) box.scrollTop += u; }
        }
        // 칸 표시: 놓일 칸(빈자리 표시가 있는 칸)은 파랗게, 손가락 아래 칸이 받지 않으면 빨간 점선. paint(null, null) 은 모두 지움
        function paint(over, no) {
            var c = cur;
            if (!o.zone) return;
            if (c.over !== over) { if (c.over) c.over.classList.remove('kit-zone-over'); c.over = over; if (over) over.classList.add('kit-zone-over'); }
            if (c.no !== no) { if (c.no) c.no.classList.remove('kit-zone-no'); c.no = no; if (no) no.classList.add('kit-zone-no'); }
        }
        // 손가락 아래 칸과 자리를 찾아 빈자리 표시를 옮김
        function hit() {
            var c = cur, x = press.x, y = press.y, zone = null;
            var els = typeof doc.elementsFromPoint === 'function' ? doc.elementsFromPoint(x, y) : [doc.elementFromPoint(x, y)];
            for (var i = 0; i < els.length && !zone; i++) zone = zoneOf(els[i]);
            if (!zone && !o.zone) zone = root;   // 칸이 하나뿐인 목록은 목록 밖으로 벗어나도 가까운 자리로 (맨 아래보다 더 내려가면 맨 끝)
            var ok = !!zone && allowed(c.item, zone), to = null, at = 0, others;
            if (ok) {
                to = zone; others = itemsIn(to, c.item);
                if (o.sort === false) at = to === c.zone0 ? c.index0 : others.length;
                else { var rects = others.map(rectOf); at = insertAt(rects, x, y, axisOf(rects)); }
            } else if (zone) { to = c.zone0; others = itemsIn(to, c.item); at = c.index0; }   // 받지 않는 칸 위: 빈자리 표시는 제자리로 (놓으면 그대로)
            // 칸 밖(칸과 칸 사이 등)에서는 빈자리 표시를 그대로 둠 → 놓으면 표시가 있는 곳에 놓임
            if (to && Date.now() >= c.lock) {
                var list = listOf(to);
                var here = c.space.parentNode === list ? others.filter(function (e) { return !!(e.compareDocumentPosition(c.space) & 4); }).length : -1;
                if (here !== at) {
                    var movers = others.concat(c.zone !== to ? itemsIn(c.zone, c.item) : []);
                    flip(movers, function () { put(list, c.space, others, at); });
                    c.zone = to; c.lock = Date.now() + LOCK_MS;
                }
            }
            paint(c.zone, zone && !ok ? zone : null);   // 놓일 칸(빈자리 표시가 있는 칸)을 계속 표시
        }
        // 띄운 카드를 빈자리로 미끄러뜨린 뒤 마무리
        function settle(then) {
            var c = cur; c.done = true; win.cancelAnimationFrame(c.raf); paint(null, null);
            var to = rectOf(c.space), finish = function () { if (finish.ran) return; finish.ran = true; then(c); };
            if (reduced()) { finish(); return; }
            c.item.classList.add('kit-settling');
            c.item.style.transform = 'translate3d(' + (to.left - c.ox) / c.k + 'px,' + (to.top - c.oy) / c.k + 'px,0)';
            win.setTimeout(finish, SETTLE_MS + 30);
        }
        function clean(c) {
            c.item.classList.remove('kit-dragging', 'kit-settling');
            // style 을 끌기 전 그대로. 먼저 한 번 읽어 둠 — 크롬은 읽지 않고 지우면 빈 style="" 이 남음
            c.item.getAttribute('style');
            if (c.style == null) c.item.removeAttribute('style'); else c.item.setAttribute('style', c.style);
            remove(c.space);
            doc.documentElement.classList.remove('kit-drag-on');
            cur = null; endPress();
        }
        function drop() {
            if (!cur || cur.done) return;
            place(); cur.lock = 0; hit();
            var no = cur.no, why = no ? whyNot(cur.item, no) : '';   // 받지 않는 칸 위에서 뗌 → 제자리로 돌아간 뒤 까닭을 알림
            settle(function (c) {
                var list = c.space.parentNode;
                if (list) list.insertBefore(c.item, c.space);
                clean(c);
                if (why) refuse(why);
                var zone = zoneOf(c.item), index = indexIn(c.item);
                if (zone && (zone !== c.zone0 || index !== c.index0)) commit(c.item, c.zone0, c.index0, zone, index, false);
            });
        }
        function cancel() {
            if (!cur || cur.done) return;
            var c = cur, movers = itemsIn(c.zone, c.item).concat(c.zone !== c.zone0 ? itemsIn(c.zone0, c.item) : []);
            flip(movers, function () { c.item.parentNode.insertBefore(c.space, c.item); });
            settle(clean);
        }

        // ---------- 옮긴 뒤: 알리고, 되돌릴 길을 줌 ----------
        function refuse(why) {
            say(why);
            var K = win.LabKit;
            if (K && typeof K.notice === 'function') K.notice(why, { kind: 'warn' });
        }
        function relocate(item, zone, index) {
            var from = zoneOf(item), others = itemsIn(zone, item);
            flip(others.concat(from && from !== zone ? itemsIn(from, item) : [], [item]), function () { put(listOf(zone), item, others, clampIndex(index, others.length)); });
        }
        function commit(item, from, oldIndex, to, index, undo) {
            var e = { item: item, from: from, to: to, oldIndex: oldIndex, index: index, undo: !!undo, revert: function () {
                if (e.reverted || !item.isConnected || !from.isConnected) return false;
                e.reverted = true;
                relocate(item, from, oldIndex);
                return commit(item, to, index, from, indexIn(item), true);
            } };
            if (typeof o.onDrop === 'function' && o.onDrop(e) === false) {
                if (item.isConnected && from.isConnected) relocate(item, from, oldIndex);   // 받지 않음 → 조용히 제자리로
                return false;
            }
            var zn = o.zone ? zoneNameOf(to) : '';
            say(nameOf(item) + ': ' + (zn ? zn + ' ' : '') + (index + 1) + '번째로 옮겼어요');
            return true;
        }
        // 코드 · 팝업 · 키보드로 옮기기. zone 을 안 주면 지금 칸, index 를 안 주면 맨 뒤
        function move(item, zone, index) {
            if (!alive || cur || !itemOf(item)) return false;
            var from = zoneOf(item), oldIndex = indexIn(item);
            zone = zone || from;
            if (zoneOf(zone) !== zone || !allowed(item, zone)) return false;
            var n = itemsIn(zone, item).length, at = index == null ? n : clampIndex(index, n);
            if (zone === from && at === oldIndex) return false;
            relocate(item, zone, at);
            return commit(item, from, oldIndex, zone, indexIn(item), false);
        }

        // ---------- 눌러서 옮기기 (팝업) · 키보드 ----------
        function menu(item, back) {
            var K = win.LabKit;
            if (!K || typeof K.pick !== 'function') return;
            var zone = zoneOf(item), zs = zones(), list = [], mine = itemsIn(zone), i = mine.indexOf(item), n = mine.length;
            if (zs.length > 1) zs.forEach(function (z, zi) {
                var why = whyNot(item, z, true);
                list.push({ label: zoneNameOf(z) || (zi + 1) + '번째 칸', value: 'z' + zi, disabled: !!why, detail: z === zone ? '지금 여기' : why });
            });
            if (o.sort !== false && n > 1) {
                var y = axisOf(mine.map(rectOf)) === 'y';
                list.push({ label: y ? '위로 한 칸' : '앞으로 한 칸', value: 'up', disabled: i <= 0 }, { label: y ? '아래로 한 칸' : '뒤로 한 칸', value: 'down', disabled: i >= n - 1 });
                // 칸이 여럿이면 목록이 길어지므로 '맨 위 · 맨 아래'는 뺌 (키보드 Home · End 로는 됨)
                if (zs.length <= 1) list.push({ label: y ? '맨 위로' : '맨 앞으로', value: 'top', disabled: i <= 0 }, { label: y ? '맨 아래로' : '맨 뒤로', value: 'bottom', disabled: i >= n - 1 });
            }
            if (!list.length) return;
            K.pick(nameOf(item) || '옮기기', list, { text: '어디로 옮길까요?', value: zs.length > 1 ? 'z' + zs.indexOf(zone) : undefined }).then(function (v) {
                if (v == null || !item.isConnected) return;
                if (v === 'up') move(item, zone, i - 1); else if (v === 'down') move(item, zone, i + 1);
                else if (v === 'top') move(item, zone, 0); else if (v === 'bottom') move(item, zone, n - 1);
                else move(item, zs[Number(String(v).slice(1))]);
                if (back && back.isConnected && typeof back.focus === 'function') back.focus();
            });
        }
        function onClick(ev) {
            if (Date.now() < clickLock) { clickLock = 0; ev.preventDefault(); ev.stopPropagation(); return; }
            if (!alive || o.tap === false) return;
            var t = ev.target, grip = o.handle && t.closest ? t.closest(o.handle) : null;
            if (o.handle && !grip) return;
            var item = itemOf(grip || t);
            if (!item || (!o.handle && busyPart(t, item))) return;
            ev.preventDefault();
            menu(item, grip || item);
        }
        function onKey(ev) {
            if (!alive || cur || ev.altKey || ev.ctrlKey || ev.metaKey) return;
            var t = ev.target, grip = o.handle && t.closest ? t.closest(o.handle) : null;
            var item = o.handle ? (grip ? itemOf(grip) : null) : (isItem(t) ? itemOf(t) : null);
            if (!item) return;
            var zone = zoneOf(item), i = indexIn(item), n = itemsIn(zone).length, k = ev.key, to = null;
            if (o.sort !== false) {
                if (k === 'ArrowUp' || k === 'ArrowLeft') to = i - 1; else if (k === 'ArrowDown' || k === 'ArrowRight') to = i + 1;
                else if (k === 'Home') to = 0; else if (k === 'End') to = n - 1;
            }
            if (to != null) {
                ev.preventDefault();
                if (to >= 0 && to < n && to !== i) { move(item, zone, to); (grip || item).focus(); }
            } else if (!o.handle && o.tap !== false && (k === 'Enter' || k === ' ')) { ev.preventDefault(); menu(item, item); }
        }
        function noNativeDrag(ev) { if (itemOf(ev.target)) ev.preventDefault(); }   // 그림·링크를 브라우저가 따로 끌지 않게

        function destroy() {
            if (!alive) return;
            if (cur) { var c = cur; win.cancelAnimationFrame(c.raf); paint(null, null); clean(c); } else endPress();
            alive = false; win.cancelAnimationFrame(tidy);
            if (watch) watch.disconnect();
            root.removeEventListener('pointerdown', onDown); root.removeEventListener('click', onClick, true);
            root.removeEventListener('keydown', onKey); root.removeEventListener('dragstart', noNativeDrag);
            root.removeEventListener('touchmove', onTouchMove, TOUCH);
        }

        root.addEventListener('pointerdown', onDown); root.addEventListener('click', onClick, true);
        root.addEventListener('keydown', onKey); root.addEventListener('dragstart', noNativeDrag);
        root.addEventListener('touchmove', onTouchMove, TOUCH);
        refresh();
        // 목록을 다시 그려도 표시가 붙게 (끄는 중에는 건드리지 않음)
        if (typeof win.MutationObserver === 'function') {
            watch = new win.MutationObserver(function () {
                if (cur || tidy) return;
                tidy = win.requestAnimationFrame(function () { tidy = 0; if (!cur) refresh(); });
            });
            watch.observe(root, { childList: true, subtree: true });
        }
        return api;
    }

    return { drag: drag, _dragCalc: { axisOf: axisOf, insertAt: insertAt, edgeSpeed: edgeSpeed, holdFor: holdFor, clampIndex: clampIndex } };
});
