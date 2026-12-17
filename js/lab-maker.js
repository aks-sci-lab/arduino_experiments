/* 블록 실험 제작기 화면 제어 (projects/lab-maker.html, 설계: docs/lab-maker-design.md Step 3)
   - 브라우저 기본 알림 창(alert·confirm·prompt) 대신 LabKit.popup · pick · confirm · notice 만 사용
   - 블록 순서 바꾸기는 LabKit.drag(.kit-grip) 사용
   - 각 교사 PC 저장(LabMakerStore) · AI 마감(LabMakerAI) · 원본 새 판 확인 및 블록 단위 AI 3방향 병합 */
(function () {
    'use strict';
    var M = window.LabBlocksMath, Shell = window.LabShell, Store = window.LabMakerStore, AI = window.LabMakerAI, RA = window.ReportAI, Kit = window.LabKit;
    var $ = function (id) { return document.getElementById(id); };
    var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var AIP = 'report-ai-teacher:';
    var ss = null, ls = null; try { ss = window.sessionStorage; } catch (e) { ss = null; } try { ls = window.localStorage; } catch (e) { ls = null; }
    function kget(s, k) { try { return s ? s.getItem(AIP + k) : null; } catch (e) { return null; } }
    function kput(s, k, v) { try { if (!s) return; if (v == null || v === '') s.removeItem(AIP + k); else s.setItem(AIP + k, v); } catch (e) { /* 무시 */ } }

    var st = {
        projects: [],
        officials: [],
        cur: null,
        menuKey: 'purpose',
        tab: 'home',
        dragCtl: null,
        prevCtl: null,
        bridgeCtl: null,
        mergeCtx: null // { nextSpec, plan, resolutions }
    };

    function notice(msg, o) { if (Kit && Kit.notice) Kit.notice(msg, o); }
    function downloadFile(name, text, type) {
        var url = URL.createObjectURL(new Blob([text], { type: type || 'text/plain;charset=utf-8' }));
        var a = document.createElement('a');
        a.href = url; a.setAttribute('download', name);
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    }

    // ---------- 탭 전환 ----------
    function showTab(name) {
        st.tab = name;
        Array.prototype.forEach.call(document.querySelectorAll('[data-mtab]'), function (b) {
            b.setAttribute('aria-selected', String(b.dataset.mtab === name));
        });
        Array.prototype.forEach.call(document.querySelectorAll('[data-mpane]'), function (p) {
            p.hidden = p.dataset.mpane !== name;
        });
        if (name === 'blocks') renderBlocksPane();
        if (name === 'ai') { renderSnaps(); }
        if (name === 'preview') renderPreviewPane();
    }
    Array.prototype.forEach.call(document.querySelectorAll('[data-mtab]'), function (b) {
        b.addEventListener('click', function () { showTab(b.dataset.mtab); });
    });

    function saveCur() {
        if (!st.cur) return Promise.resolve();
        $('lmCurName').textContent = (st.cur.spec.icon || '🧪') + ' ' + (st.cur.spec.title || '이름 없음') + ' (v' + (st.cur.spec.version || '1.0.0') + ')';
        return Store.save(st.cur).then(function () { return refreshMyList(); });
    }
    function selectProject(proj, openTab) {
        st.cur = proj;
        st.mergeCtx = null;
        $('lmApplyMerge').hidden = true;
        $('lmConflictList').innerHTML = '';
        $('lmMergeStatus').hidden = true;
        var first = (proj.spec.menus || []).filter(function (m) { return m.enabled !== false; })[0] || (proj.spec.menus || [])[0];
        st.menuKey = first ? first.key : 'purpose';
        $('lmCurName').textContent = (proj.spec.icon || '🧪') + ' ' + (proj.spec.title || '이름 없음') + ' (v' + (proj.spec.version || '1.0.0') + ')';
        renderMyList();
        renderBlocksPane();
        renderSnaps();
        if (openTab) showTab(openTab);
    }

    // ---------- ① 내 실험 / 공식 불러오기 ----------
    function refreshMyList() {
        return Store.list().then(function (arr) {
            st.projects = arr;
            renderMyList();
            return arr;
        });
    }
    function renderMyList() {
        var ul = $('lmMyList');
        if (!st.projects.length) {
            ul.innerHTML = '<li class="note">아직 이 컴퓨터에 저장된 실험이 없어요. 위 [➕ 빈 실험 새로 만들기]나 아래 공식 실험을 가져와 시작해 보세요.</li>';
            return;
        }
        ul.innerHTML = st.projects.map(function (p) {
            var active = st.cur && st.cur.id === p.id;
            var up = p.spec && p.spec.upstream ? ' · 원본 ' + esc(p.spec.upstream.expId) + ' v' + esc(p.spec.upstream.baseVersion || p.spec.version) : '';
            return '<li class="lm-item' + (active ? ' active' : '') + '" data-pid="' + esc(p.id) + '">' +
                '<div class="lm-item-main" data-open="' + esc(p.id) + '"><b>' + esc((p.spec.icon || '🧪') + ' ' + (p.spec.title || '새 실험')) + '</b>' +
                '<small>' + esc((p.updatedAt || '').slice(0, 16).replace('T', ' ')) + up + '</small></div>' +
                '<button type="button" class="lm-btn" data-open="' + esc(p.id) + '">열기</button>' +
                '<button type="button" class="lm-btn danger" data-del="' + esc(p.id) + '">지우기</button></li>';
        }).join('');
    }
    $('lmMyList').addEventListener('click', function (ev) {
        var op = ev.target.closest('[data-open]');
        if (op) {
            var p = st.projects.filter(function (x) { return x.id === op.dataset.open; })[0];
            if (p) selectProject(p, 'blocks');
            return;
        }
        var dl = ev.target.closest('[data-del]');
        if (dl) {
            var target = st.projects.filter(function (x) { return x.id === dl.dataset.del; })[0];
            if (!target) return;
            var removed = JSON.parse(JSON.stringify(target));
            Store.remove(target.id).then(function () {
                if (st.cur && st.cur.id === target.id) st.cur = null;
                return refreshMyList();
            }).then(function () {
                notice('실험을 지웠어요', { undo: function () { Store.save(removed).then(refreshMyList); } });
            });
        }
    });

    $('lmNew').addEventListener('click', function () {
        var spec = M.defaultSpec({ id: 'lab-' + Date.now().toString(36).slice(-4), title: '새 과학 실험' });
        spec.menus[0].blocks.push({ k: 'b-intro', type: 'intro', heading: '👀 먼저 보기', ask: '무엇이 달라질까요?' });
        spec.menus[4].blocks.push({ k: 'b-ti', type: 'tableInput', heading: '📝 측정값 기록' }, { k: 'b-runs', type: 'runs', heading: '🗂️ 저장한 회차' });
        spec.menus[5].blocks.push({ k: 'b-chart', type: 'chart', heading: '📈 실험 그래프', fit: 'linear' }, { k: 'b-stats', type: 'repeatStats', heading: '📊 반복 오차 판정' });
        spec.menus[6].blocks.push({ k: 'b-report', type: 'report' });
        var proj = Store.makeProject(spec);
        Store.save(proj).then(refreshMyList).then(function () {
            selectProject(proj, 'blocks');
            notice('새 실험을 만들었어요');
        });
    });

    $('lmImportBtn').addEventListener('click', function () { $('lmImportFile').click(); });
    $('lmImportFile').addEventListener('change', function () {
        var f = this.files && this.files[0];
        this.value = '';
        if (!f) return;
        f.text().then(function (txt) {
            var r = Store.parseBackup(txt);
            if (!r.ok) { notice(r.error, { kind: 'warn' }); return; }
            Store.save(r.project).then(refreshMyList).then(function () {
                selectProject(r.project, 'blocks');
                notice('백업 파일을 불러왔어요');
            });
        });
    });

    function loadManifest() {
        return fetch('../data/experiments-manifest.json', { cache: 'no-store' })
            .then(function (r) { if (!r.ok) throw new Error('manifest ' + r.status); return r.json(); })
            .then(function (m) {
                st.officials = Array.isArray(m.experiments) ? m.experiments : [];
                renderOfficials();
                return st.officials;
            })
            .catch(function () {
                $('lmOfficialList').innerHTML = '<li class="note">공식 실험 목록을 불러오지 못했어요.</li>';
                return [];
            });
    }
    function renderOfficials() {
        var ul = $('lmOfficialList');
        if (!st.officials.length) { ul.innerHTML = '<li class="note">등록된 공식 블록 실험이 아직 없어요.</li>'; return; }
        ul.innerHTML = st.officials.map(function (o) {
            return '<li class="lm-item"><div class="lm-item-main"><b>' + esc((o.icon || '🧪') + ' ' + o.title) + ' <span class="lm-badge">v' + esc(o.version) + '</span></b>' +
                '<small>' + esc(o.summary || o.notes || '') + '</small></div>' +
                '<button type="button" class="lm-btn primary" data-clone-official="' + esc(o.id) + '">📥 내 PC 로 가져오기</button></li>';
        }).join('');
    }
    $('lmOfficialList').addEventListener('click', function (ev) {
        var btn = ev.target.closest('[data-clone-official]');
        if (!btn) return;
        var entry = st.officials.filter(function (x) { return x.id === btn.dataset.cloneOfficial; })[0];
        if (!entry) return;
        btn.disabled = true;
        fetch('../' + entry.file, { cache: 'no-store' })
            .then(function (r) { if (!r.ok) throw new Error('설계도 ' + r.status); return r.json(); })
            .then(function (spec) {
                spec.upstream = { expId: entry.id, baseVersion: spec.version || entry.version, file: entry.file };
                var proj = Store.makeProject(spec, { fromOfficial: true });
                return Store.save(proj).then(refreshMyList).then(function () {
                    selectProject(proj, 'blocks');
                    notice('공식 실험을 내 PC 로 가져왔어요');
                });
            })
            .catch(function (e) { notice('가져오지 못했어요: ' + e.message, { kind: 'warn' }); })
            .then(function () { btn.disabled = false; });
    });

    // ---------- ② 메뉴 · 블록 조립 ----------
    function curMenu() {
        if (!st.cur) return null;
        return (st.cur.spec.menus || []).filter(function (m) { return m.key === st.menuKey; })[0] || (st.cur.spec.menus || [])[0] || null;
    }
    function renderBlocksPane() {
        if (!st.cur) {
            $('lmMenuList').innerHTML = '<li class="note">먼저 [📂 내 실험]에서 실험을 만들거나 열어 주세요.</li>';
            $('lmBlockList').innerHTML = '';
            return;
        }
        var spec = st.cur.spec;
        $('lmTitle').value = spec.title || '';
        $('lmLayout').value = spec.layout || 'steps';
        $('lmSummary').value = spec.summary || '';

        $('lmMenuList').innerHTML = (spec.menus || []).map(function (m, i) {
            var active = m.key === st.menuKey;
            var cnt = (m.blocks || []).length;
            return '<li class="lm-item' + (active ? ' active' : '') + '">' +
                '<input type="checkbox" style="width:20px;height:20px" data-menable="' + esc(m.key) + '"' + (m.enabled !== false ? ' checked' : '') + ' aria-label="' + esc(m.label) + ' 켜기">' +
                '<div class="lm-item-main" data-mpick="' + esc(m.key) + '"><b>' + esc((m.no || (i + 1)) + '. ' + m.label) + '</b><small>블록 ' + cnt + '개</small></div></li>';
        }).join('');

        var m = curMenu();
        $('lmBlocksTitle').textContent = m ? ((m.no || '') + '. ' + m.label + ' — 블록 목록') : '블록 목록';
        var bl = $('lmBlockList');
        if (!m || !(m.blocks || []).length) {
            bl.innerHTML = '<li class="note">이 메뉴에 블록이 없어요. 위 [➕ 블록 넣기]로 필요한 블록을 끼워 보세요.</li>';
            if (st.dragCtl) { st.dragCtl.destroy(); st.dragCtl = null; }
            return;
        }
        bl.innerHTML = m.blocks.map(function (b, idx) {
            var kind = M.BLOCK_KINDS[b.type] || { icon: '🧩', name: b.type };
            return '<li class="lm-item" data-bk="' + esc(b.k || idx) + '" data-name="' + esc(b.heading || kind.name) + '">' +
                '<button type="button" class="kit-grip" aria-label="순서 끌기"></button>' +
                '<div class="lm-item-main" data-bedit="' + idx + '"><b>' + esc(kind.icon + ' ' + (b.heading || kind.name)) + '</b><small>' + esc(kind.name) + ' · ' + esc(b.k || '') + '</small></div>' +
                '<button type="button" class="lm-btn" data-bedit="' + idx + '">고치기</button>' +
                '<button type="button" class="lm-btn danger" data-bdel="' + idx + '">빼기</button></li>';
        }).join('');

        if (st.dragCtl) st.dragCtl.destroy();
        if (Kit && Kit.drag) {
            st.dragCtl = Kit.drag(bl, {
                item: '.lm-item', handle: '.kit-grip',
                onDrop: function (e) {
                    var arr = m.blocks, moved = arr.splice(e.oldIndex, 1)[0];
                    arr.splice(e.index, 0, moved);
                    saveCur();
                    if (!e.undo) notice('블록 순서를 바꿨어요', { undo: e.revert });
                }
            });
        }
    }

    $('lmTitle').addEventListener('input', function () { if (!st.cur) return; st.cur.spec.title = this.value; saveCur(); });
    $('lmLayout').addEventListener('change', function () { if (!st.cur) return; st.cur.spec.layout = this.value; saveCur(); });
    $('lmSummary').addEventListener('input', function () { if (!st.cur) return; st.cur.spec.summary = this.value; saveCur(); });
    $('lmMenuList').addEventListener('click', function (ev) {
        var pk = ev.target.closest('[data-mpick]');
        if (pk) { st.menuKey = pk.dataset.mpick; renderBlocksPane(); return; }
        var en = ev.target.closest('[data-menable]');
        if (en && st.cur) {
            var m = st.cur.spec.menus.filter(function (x) { return x.key === en.dataset.menable; })[0];
            if (m) { m.enabled = en.checked; saveCur(); }
        }
    });

    function defaultBlock(type) {
        var k = type.slice(0, 4) + '-' + Math.random().toString(36).slice(2, 6);
        var kind = M.BLOCK_KINDS[type];
        var b = { k: k, type: type, heading: kind.icon + ' ' + kind.name };
        if (type === 'intro') { b.body = ''; b.ask = '무엇이 어떻게 변할까요?'; b.goals = []; }
        else if (type === 'theory') { b.cards = [{ tab: '핵심 개념', title: '이론 정리', body: '', formula: '' }]; }
        else if (type === 'list') { b.items = ['항목 1', '항목 2']; b.checkable = false; }
        else if (type === 'stopwatch') { b.startLabel = '측정 시작'; b.stages = [{ key: 't', label: '측정 끝', btn: '⏹ 멈춤 · 저장' }]; }
        else if (type === 'chart') { b.fit = 'linear'; }
        else if (type === 'custom') { b.html = '<p>AI 로 자유롭게 마감할 칸이에요.</p><button id="go">측정값 예시 저장</button>'; b.code = 'root.querySelector("#go").onclick=function(){app.classLab.saveRun({title:"자유 칸",values:{value:10}});};'; }
        return b;
    }

    $('lmAddBlock').addEventListener('click', function () {
        if (!st.cur || !Kit || !Kit.pick) return;
        var m = curMenu(); if (!m) return;
        var items = Object.keys(M.BLOCK_KINDS).map(function (k) {
            var info = M.BLOCK_KINDS[k];
            return { label: info.icon + ' ' + info.name + ' (' + info.group + ')', detail: info.desc, value: k };
        });
        Kit.pick('어떤 블록을 넣을까요?', items).then(function (type) {
            if (!type) return;
            m.blocks = m.blocks || [];
            m.blocks.push(defaultBlock(type));
            saveCur(); renderBlocksPane();
            notice(M.BLOCK_KINDS[type].name + ' 블록을 넣었어요');
        });
    });

    function openBlockEditor(m, idx) {
        var b = m.blocks[idx];
        if (!b || !Kit || !Kit.popup) return;
        var body = document.createElement('div');
        body.innerHTML = '<label class="lm-field">블록 제목 <input type="text" data-ef="heading" value="' + esc(b.heading || '') + '"></label>' +
            (b.type === 'intro' ? '<label class="lm-field">안내 글 <textarea rows="2" data-ef="body">' + esc(b.body || '') + '</textarea></label><label class="lm-field">생각 물음 <input type="text" data-ef="ask" value="' + esc(b.ask || '') + '"></label>' : '') +
            (b.type === 'list' ? '<label class="lm-field">항목 (한 줄에 하나) <textarea rows="4" data-ef="items">' + esc((b.items || []).join('\n')) + '</textarea></label><label><input type="checkbox" data-ef="checkable"' + (b.checkable ? ' checked' : '') + '> 체크리스트로 보기</label>' : '') +
            (b.type === 'custom' ? '<label class="lm-field">HTML <textarea rows="3" data-ef="html">' + esc(b.html || '') + '</textarea></label><label class="lm-field">자바스크립트 (root, app.classLab) <textarea rows="4" data-ef="code">' + esc(b.code || '') + '</textarea></label>' : '');
        Kit.popup({
            title: '블록 고치기 (' + (M.BLOCK_KINDS[b.type] ? M.BLOCK_KINDS[b.type].name : b.type) + ')',
            body: body,
            actions: [{ label: '닫기', value: 'cancel' }, { label: '저장', value: 'ok', kind: 'primary' }]
        }).then(function (ans) {
            if (ans !== 'ok') return;
            var h = body.querySelector('[data-ef="heading"]'); if (h) b.heading = h.value.trim();
            var bd = body.querySelector('[data-ef="body"]'); if (bd) b.body = bd.value.trim();
            var ak = body.querySelector('[data-ef="ask"]'); if (ak) b.ask = ak.value.trim();
            var it = body.querySelector('[data-ef="items"]'); if (it) b.items = it.value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
            var ck = body.querySelector('[data-ef="checkable"]'); if (ck) b.checkable = ck.checked;
            var ht = body.querySelector('[data-ef="html"]'); if (ht) b.html = ht.value;
            var cd = body.querySelector('[data-ef="code"]'); if (cd) b.code = cd.value;
            saveCur(); renderBlocksPane();
            notice('블록 내용을 저장했어요');
        });
    }

    $('lmBlockList').addEventListener('click', function (ev) {
        var m = curMenu(); if (!m) return;
        var ed = ev.target.closest('[data-bedit]');
        if (ed) { openBlockEditor(m, Number(ed.dataset.bedit)); return; }
        var dl = ev.target.closest('[data-bdel]');
        if (dl) {
            var idx = Number(dl.dataset.bdel);
            var removed = m.blocks.splice(idx, 1)[0];
            saveCur(); renderBlocksPane();
            notice('블록을 뺐어요', { undo: function () { m.blocks.splice(idx, 0, removed); saveCur(); renderBlocksPane(); } });
        }
    });

    // ---------- ③ AI 설정 · AI 마감 · AI 3방향 병합 ----------
    var provSel = $('lmAiProv');
    if (RA) {
        provSel.innerHTML = Object.keys(RA.PROVIDERS).map(function (k) { return '<option value="' + k + '">' + esc(RA.PROVIDERS[k].name) + '</option>'; }).join('');
        provSel.value = kget(ls, 'provider') || 'gemini';
    }
    function loadAiProv() {
        var p = provSel.value, info = RA.PROVIDERS[p] || RA.PROVIDERS.gemini, isBridge = !!info.bridge, isLocal = !!info.local;
        $('lmAiModel').value = kget(ls, 'model:' + p) || info.models[0];
        $('lmAiModelList').innerHTML = info.models.map(function (m) { return '<option value="' + esc(m) + '">'; }).join('');
        $('lmAiKey').value = kget(ss, 'key:' + p) || kget(ls, 'key:' + p) || (isLocal ? RA.cleanLocalUrl('') : '');
        $('lmAiKey').placeholder = info.keyHint;
        $('lmAiKeyWrap').hidden = isBridge || isLocal;
        $('lmAiBridgeBox').hidden = !(isBridge || isLocal);
        if (isBridge && window.AiBridgeUI) {
            if (st.bridgeCtl) st.bridgeCtl.destroy();
            st.bridgeCtl = window.AiBridgeUI.mount($('lmAiBridgeBox'), {
                getToken: function () { return $('lmAiKey').value.trim(); },
                setToken: function (tok) { $('lmAiKey').value = tok || ''; kput(ss, 'key:bridge', tok || ''); kput(ls, 'key:bridge', tok || ''); },
                getModel: function () { return $('lmAiModel').value.trim() || 'claude'; },
                setModel: function (m) { $('lmAiModel').value = m; kput(ls, 'model:bridge', m); }
            });
        } else if (isLocal && window.AiBridgeUI && window.AiBridgeUI.mountLocal) {
            if (st.bridgeCtl) st.bridgeCtl.destroy();
            st.bridgeCtl = window.AiBridgeUI.mountLocal($('lmAiBridgeBox'), {
                getUrl: function () { return $('lmAiKey').value.trim() || RA.cleanLocalUrl(''); },
                setUrl: function (u) { $('lmAiKey').value = u || ''; kput(ss, 'key:local', u || ''); kput(ls, 'key:local', u || ''); },
                getModel: function () { return $('lmAiModel').value.trim() || info.models[0]; },
                setModel: function (m) { $('lmAiModel').value = m; kput(ls, 'model:local', m); }
            });
        } else if (st.bridgeCtl) { st.bridgeCtl.destroy(); st.bridgeCtl = null; $('lmAiBridgeBox').innerHTML = ''; }
    }
    provSel.addEventListener('change', function () { kput(ls, 'provider', provSel.value); loadAiProv(); });
    $('lmAiModel').addEventListener('change', function () { kput(ls, 'model:' + provSel.value, $('lmAiModel').value.trim()); });
    $('lmAiKey').addEventListener('input', function () {
        var p = provSel.value, k = $('lmAiKey').value.trim();
        kput(ss, 'key:' + p, k); if (kget(ls, 'remember') === '1') kput(ls, 'key:' + p, k);
    });
    loadAiProv();

    function callTeacherAI(req) {
        return RA.callAI({
            provider: provSel.value, model: $('lmAiModel').value.trim(), key: $('lmAiKey').value.trim(),
            system: req.system, user: req.user, maxTokens: req.maxTokens || 3200
        });
    }

    $('lmAiRun').addEventListener('click', function () {
        if (!st.cur) { notice('먼저 실험을 열어 주세요', { kind: 'warn' }); return; }
        var reqTxt = $('lmAiPrompt').value.trim();
        if (!reqTxt) { notice('AI 에게 부탁할 내용을 써 주세요', { kind: 'warn' }); return; }
        var out = $('lmAiStatus'), btn = $('lmAiRun');
        btn.disabled = true; out.hidden = false; out.className = 'lm-status'; out.textContent = '⏳ AI 가 블록 설계도를 마감하고 5중 검사하는 중…';
        AI.finishWithAI({ spec: st.cur.spec, request: reqTxt, decisions: st.cur.decisions, callAI: callTeacherAI }).then(function (r) {
            btn.disabled = false;
            if (!r.ok) { out.className = 'lm-status err'; out.textContent = '⚠️ ' + r.error; return; }
            Store.addSnapshot(st.cur, 'AI 마감 전: ' + reqTxt.slice(0, 20));
            st.cur.spec = r.spec;
            st.cur.decisions = (st.cur.decisions || []).concat([reqTxt.slice(0, 120)]).slice(-40);
            saveCur(); renderBlocksPane(); renderSnaps();
            out.className = 'lm-status ok';
            out.textContent = '✅ 마감 완료: ' + r.summary + (r.check.warnings.length ? ' (확인 권고 ' + r.check.warnings.length + '건)' : '');
            $('lmAiPrompt').value = '';
        });
    });

    // ---------- 🆕 원본 업데이트 확인 · 블록 단위 AI 3방향 병합 ----------
    function renderConflicts() {
        var box = $('lmConflictList');
        if (!st.mergeCtx) { box.innerHTML = ''; return; }
        var conflicts = st.mergeCtx.plan.conflicts;
        if (!conflicts.length) {
            box.innerHTML = '<p class="note">겹치는 블록이 없어요! [✅ 병합 결과 적용하기]를 누르면 새 판이 바로 반영돼요.</p>';
            $('lmApplyMerge').hidden = false;
            return;
        }
        var res = st.mergeCtx.resolutions;
        box.innerHTML = conflicts.map(function (c) {
            var pick = res[c.k];
            var tag = pick === 'next' ? '<span class="lm-badge ok">새 원본 따르기 선택됨</span>'
                : pick === 'local' ? '<span class="lm-badge ok">내 커스텀 유지 선택됨</span>'
                : (pick && pick.block) ? '<span class="lm-badge ok">🤖 AI 병합 완료: ' + esc(pick.summary || '') + '</span>'
                : '<span class="lm-badge warn">결정 필요</span>';
            return '<div class="lm-conflict" data-ck="' + esc(c.k) + '">' +
                '<b>충돌 블록: ' + esc(c.k) + '</b> ' + tag +
                '<div class="lm-grid two"><div><small>내 커스텀</small><pre class="lm-pre">' + esc(JSON.stringify(c.local ? c.local.block : null, null, 2)) + '</pre></div>' +
                '<div><small>원본 새 판</small><pre class="lm-pre">' + esc(JSON.stringify(c.next ? c.next.block : null, null, 2)) + '</pre></div></div>' +
                '<div class="lm-row">' +
                '<button type="button" class="lm-btn primary" data-mact="ai" data-ck="' + esc(c.k) + '">🤖 내 AI 로 합치기</button>' +
                '<button type="button" class="lm-btn" data-mact="next" data-ck="' + esc(c.k) + '">새 원본 따르기</button>' +
                '<button type="button" class="lm-btn" data-mact="local" data-ck="' + esc(c.k) + '">내 커스텀 유지</button></div></div>';
        }).join('');
        var allDone = conflicts.every(function (c) { return !!res[c.k]; });
        $('lmApplyMerge').hidden = !allDone;
    }

    $('lmCheckUpdate').addEventListener('click', function () {
        if (!st.cur || !st.cur.spec.upstream || !st.cur.baseSpec) {
            $('lmMergeStatus').hidden = false; $('lmMergeStatus').className = 'lm-status';
            $('lmMergeStatus').textContent = '공식 실험에서 가져온 프로젝트에서만 업데이트 병합을 쓸 수 있어요.';
            return;
        }
        var up = st.cur.spec.upstream, msg = $('lmMergeStatus');
        msg.hidden = false; msg.className = 'lm-status'; msg.textContent = '⏳ 공식 실험 새 판을 확인하는 중…';
        loadManifest().then(function (list) {
            var entry = list.filter(function (x) { return x.id === up.expId; })[0];
            if (!entry) { msg.textContent = '공식 목록에서 이 실험을 찾지 못했어요.'; return; }
            if (entry.version === up.baseVersion) {
                msg.className = 'lm-status ok';
                msg.textContent = '✅ 이미 최신 판 (v' + entry.version + ') 이에요.';
                $('lmConflictList').innerHTML = ''; $('lmApplyMerge').hidden = true;
                return;
            }
            return fetch('../' + entry.file, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (nextSpec) {
                var plan = M.classifyMerge(st.cur.baseSpec, st.cur.spec, nextSpec);
                st.mergeCtx = { nextSpec: nextSpec, plan: plan, resolutions: {} };
                var s = plan.summary;
                msg.className = 'lm-status';
                msg.textContent = '🆕 새 판 v' + entry.version + ' 발견! (자동 반영 ' + (s.takeNext + s.addedNext + s.removedNext) + '개 · 내 커스텀 유지 ' + (s.keepLocal + s.addedLocal) + '개 · 충돌 ' + s.conflict + '개)';
                renderConflicts();
            });
        }).catch(function (e) { msg.className = 'lm-status err'; msg.textContent = '새 판 확인 실패: ' + e.message; });
    });

    $('lmConflictList').addEventListener('click', function (ev) {
        var btn = ev.target.closest('[data-mact]');
        if (!btn || !st.mergeCtx) return;
        var k = btn.dataset.ck, act = btn.dataset.mact;
        var conflict = st.mergeCtx.plan.conflicts.filter(function (c) { return c.k === k; })[0];
        if (!conflict) return;
        if (act === 'next' || act === 'local') {
            st.mergeCtx.resolutions[k] = act;
            renderConflicts();
            return;
        }
        if (act === 'ai') {
            btn.disabled = true; btn.textContent = '⏳ AI 병합 중…';
            AI.mergeConflictWithAI({ conflict: conflict, decisions: st.cur.decisions, callAI: callTeacherAI }).then(function (r) {
                if (!r.ok) { notice(r.error, { kind: 'warn' }); renderConflicts(); return; }
                st.mergeCtx.resolutions[k] = { menuKey: r.menuKey, block: r.block, summary: r.summary };
                renderConflicts();
            });
        }
    });

    $('lmApplyMerge').addEventListener('click', function () {
        if (!st.cur || !st.mergeCtx) return;
        var res = M.applyAutoMerge(st.cur.baseSpec, st.cur.spec, st.mergeCtx.nextSpec, st.mergeCtx.resolutions);
        if (res.unresolved.length) { notice('아직 결정하지 않은 충돌 블록이 있어요', { kind: 'warn' }); return; }
        var check = AI.checkSpec(res.spec);
        if (!check.ok) { $('lmMergeStatus').className = 'lm-status err'; $('lmMergeStatus').textContent = '검사 실패: ' + check.errors.join(' / '); return; }
        Store.addSnapshot(st.cur, 'v' + st.mergeCtx.nextSpec.version + ' 병합 전');
        st.cur.spec = res.spec;
        st.cur.baseSpec = JSON.parse(JSON.stringify(st.mergeCtx.nextSpec));
        st.mergeCtx = null;
        $('lmApplyMerge').hidden = true; $('lmConflictList').innerHTML = '';
        $('lmMergeStatus').className = 'lm-status ok';
        $('lmMergeStatus').textContent = '✅ 새 판 병합을 마쳤어요 (언제든 아래 스냅샷에서 되돌릴 수 있어요).';
        saveCur(); renderBlocksPane(); renderSnaps();
    });

    function renderSnaps() {
        var ul = $('lmSnapList');
        if (!st.cur || !(st.cur.snapshots || []).length) {
            ul.innerHTML = '<li class="note">AI 마감이나 병합을 하면 여기에 되돌리기 지점이 자동으로 쌓여요.</li>';
            return;
        }
        ul.innerHTML = st.cur.snapshots.map(function (sn, i) {
            return '<li class="lm-item"><div class="lm-item-main"><b>' + esc(sn.label) + '</b><small>' + esc((sn.at || '').slice(0, 19).replace('T', ' ')) + '</small></div>' +
                '<button type="button" class="lm-btn" data-snap="' + i + '">↩ 이 시점으로 되돌리기</button></li>';
        }).join('');
    }
    $('lmSnapList').addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-snap]');
        if (!b || !st.cur) return;
        if (Store.restoreSnapshot(st.cur, Number(b.dataset.snap))) {
            saveCur(); renderBlocksPane(); renderSnaps();
            notice('선택한 시점으로 되돌렸어요');
        }
    });

    // ---------- ④ 미리보기 · 5중 자동 점검 · 내보내기 ----------
    function blockExpKeyOf(id) {
        var clean = String(id || 'block').replace(/^custom:(?:blk_)?/, '').replace(/[^A-Za-z0-9_-]/g, '-').replace(/^-+|-+$/g, '').slice(0, 36);
        return 'custom:blk_' + (clean || 'block');
    }
    function cleanDeployUrl(u) {
        var s = String(u == null ? '' : u).trim().replace(/#.*$/, '');
        if (!s || s.length > 300 || /[\s"'<>]/.test(s)) return '';
        if (!/^https:\/\/[^\s/$.?#].[^\s]*$/i.test(s) && !/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/[^\s]*)?$/i.test(s)) return '';
        return s;
    }
    function renderPreviewPane() {
        if (!st.cur) { $('lmCheckOut').textContent = '먼저 실험을 열어 주세요.'; return; }
        var chk = AI.checkSpec(st.cur.spec);
        var out = $('lmCheckOut');
        out.className = 'lm-status ' + (chk.ok ? 'ok' : 'err');
        out.innerHTML = (chk.ok ? '✅ 5중 자동 점검 통과 (' + (chk.bytes / 1024).toFixed(1) + ' KB)' : '❌ 고쳐야 할 문제: ' + esc(chk.errors.join(' · '))) +
            (chk.warnings.length ? '<br>⚠️ 참고: ' + esc(chk.warnings.join(' · ')) : '');
        if ($('lmDeployUrl')) $('lmDeployUrl').value = st.cur.spec.deployUrl || '';
        if ($('lmClassNote')) $('lmClassNote').textContent = '';
        if (st.prevCtl) { st.prevCtl.destroy(); st.prevCtl = null; }
        st.prevCtl = Shell.mount($('lmPrevMount'), st.cur.spec, { preview: true });
    }
    Array.prototype.forEach.call(document.querySelectorAll('[data-pw]'), function (b) {
        b.addEventListener('click', function () {
            $('lmPrevShell').className = 'lm-prev-shell w-' + b.dataset.pw;
            window.dispatchEvent(new Event('resize'));
        });
    });
    $('lmPrevReload').addEventListener('click', renderPreviewPane);

    $('lmExportHtml').addEventListener('click', function () {
        if (!st.cur) return;
        var chk = AI.checkSpec(st.cur.spec);
        if (!chk.ok) { notice('점검 오류를 먼저 고쳐 주세요: ' + chk.errors[0], { kind: 'warn' }); return; }
        downloadFile((st.cur.spec.id || 'my-lab') + '.html', Shell.exportHtml(st.cur.spec), 'text/html;charset=utf-8');
        notice('단일 HTML 을 내려받았어요');
    });
    $('lmExportJson').addEventListener('click', function () {
        if (!st.cur) return;
        downloadFile((st.cur.spec.id || 'my-lab') + '-backup.json', Store.exportBackup(st.cur), 'application/json;charset=utf-8');
        notice('프로젝트 백업을 내려받았어요');
    });
    if ($('lmOpenFull')) {
        $('lmOpenFull').addEventListener('click', function () {
            if (!st.cur) return;
            saveCur().then(function () {
                window.open('block-lab.html?local=' + encodeURIComponent(st.cur.id), '_blank', 'noopener');
            });
        });
    }
    if ($('lmDeployUrl')) {
        $('lmDeployUrl').addEventListener('change', function () {
            if (!st.cur) return;
            st.cur.spec.deployUrl = String($('lmDeployUrl').value || '').trim();
            saveCur();
        });
    }
    if ($('lmStartClass')) {
        $('lmStartClass').addEventListener('click', function () {
            if (!st.cur) return;
            var chk = AI.checkSpec(st.cur.spec);
            if (!chk.ok) { notice('점검 오류를 먼저 고쳐 주세요: ' + chk.errors[0], { kind: 'warn' }); return; }
            var rawUrl = $('lmDeployUrl') ? String($('lmDeployUrl').value || '').trim() : '';
            var cleanUrl = rawUrl ? cleanDeployUrl(rawUrl) : '';
            if (rawUrl && !cleanUrl) {
                if ($('lmClassNote')) $('lmClassNote').textContent = '⚠️ https:// 로 시작하는 올바른 주소를 넣어 주세요 (공식 실험이면 비워 두세요).';
                return;
            }
            st.cur.spec.deployUrl = cleanUrl;
            var expKey = blockExpKeyOf(st.cur.spec.id);
            var target = 'class-teacher.html?new=' + encodeURIComponent(expKey) +
                '&t=' + encodeURIComponent(st.cur.spec.title || '블록 실험') +
                (cleanUrl ? '&u=' + encodeURIComponent(cleanUrl) : '');
            saveCur().then(function () { location.href = target; });
        });
    }

    // 시작
    refreshMyList();
    loadManifest();
})();
