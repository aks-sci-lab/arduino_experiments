/* 블록 실험 제작기 — 각 교사 PC 저장 공간 (IndexedDB + localStorage 폴백 + 스냅샷 + JSON 백업)
   전역 이름: LabMakerStore (설계: docs/lab-maker-design.md Step 3)
   - 커스텀 실험과 원본 기준 판(baseSpec)·변경 메모(decisions)·되돌리기 지점(snapshots)을 서버가 아닌 각 교사 PC 브라우저에 저장한다. */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.LabMakerStore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    var DB_NAME = 'sensor-lab-maker-v1';
    var STORE = 'projects';
    var LS_KEY = 'sensor-lab-maker-projects-v1';
    var MAX_SNAPS = 15;

    function clone(o) { return JSON.parse(JSON.stringify(o)); }
    function newId() { return 'p-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6); }

    function makeProject(spec, opts) {
        opts = opts || {};
        var now = new Date().toISOString();
        var s = clone(spec);
        return {
            id: opts.id || newId(),
            spec: s,
            baseSpec: opts.baseSpec ? clone(opts.baseSpec) : (opts.fromOfficial ? clone(s) : null),
            decisions: Array.isArray(opts.decisions) ? opts.decisions.slice(-40) : [],
            snapshots: Array.isArray(opts.snapshots) ? opts.snapshots.slice(-MAX_SNAPS) : [],
            updatedAt: now
        };
    }

    function addSnapshot(proj, label) {
        if (!proj || !proj.spec) return proj;
        proj.snapshots = Array.isArray(proj.snapshots) ? proj.snapshots : [];
        proj.snapshots.unshift({
            at: new Date().toISOString(),
            label: String(label || '자동 저장').slice(0, 60),
            spec: clone(proj.spec),
            // 새 판 병합의 기준(원본)도 함께 — 되돌린 뒤 '새 판 확인'이 바뀐 곳을 다시 찾도록
            baseSpec: proj.baseSpec ? clone(proj.baseSpec) : null
        });
        if (proj.snapshots.length > MAX_SNAPS) proj.snapshots.length = MAX_SNAPS;
        return proj;
    }

    function restoreSnapshot(proj, idx) {
        if (!proj || !Array.isArray(proj.snapshots) || !proj.snapshots[idx]) return false;
        var target = clone(proj.snapshots[idx].spec);
        var targetBase = proj.snapshots[idx].baseSpec ? clone(proj.snapshots[idx].baseSpec) : null;
        addSnapshot(proj, '되돌리기 직전');
        proj.spec = target;
        if (targetBase) proj.baseSpec = targetBase;
        proj.updatedAt = new Date().toISOString();
        return true;
    }

    function exportBackup(proj) {
        return JSON.stringify({
            kind: 'sensor-lab-maker-backup',
            schemaVersion: 1,
            exportedAt: new Date().toISOString(),
            project: proj
        }, null, 2);
    }

    function parseBackup(text) {
        var j;
        try { j = JSON.parse(String(text || '')); } catch (e) { return { ok: false, error: '올바른 JSON 파일이 아니에요.' }; }
        var p = j && j.kind === 'sensor-lab-maker-backup' && j.project ? j.project : (j && j.spec ? j : (j && j.menus ? makeProject(j) : null));
        if (!p || !p.spec || !Array.isArray(p.spec.menus)) return { ok: false, error: '실험 설계도 형식이 아니에요.' };
        p.id = newId(); // 덮어쓰기 방지: 새 번호로 불러옴
        p.updatedAt = new Date().toISOString();
        return { ok: true, project: p };
    }

    // ---------- IndexedDB (못 쓰면 localStorage 폴백) ----------
    function lsReadAll() {
        try {
            var arr = JSON.parse(localStorage.getItem(LS_KEY) || '[]');
            return Array.isArray(arr) ? arr : [];
        } catch (e) { return []; }
    }
    function lsWriteAll(arr) {
        try { localStorage.setItem(LS_KEY, JSON.stringify(arr)); } catch (e) { /* 저장 불가 */ }
    }

    var dbPromise = null;
    function openDb() {
        if (typeof indexedDB === 'undefined') return Promise.resolve(null);
        if (dbPromise) return dbPromise;
        dbPromise = new Promise(function (resolve) {
            try {
                var req = indexedDB.open(DB_NAME, 1);
                req.onupgradeneeded = function () {
                    var db = req.result;
                    if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
                };
                req.onsuccess = function () { resolve(req.result); };
                req.onerror = function () { resolve(null); };
            } catch (e) { resolve(null); }
        });
        return dbPromise;
    }

    function list() {
        return openDb().then(function (db) {
            if (!db) return lsReadAll().sort(function (a, b) { return String(b.updatedAt).localeCompare(String(a.updatedAt)); });
            return new Promise(function (resolve) {
                try {
                    var tx = db.transaction(STORE, 'readonly');
                    var req = tx.objectStore(STORE).getAll();
                    req.onsuccess = function () {
                        var arr = (req.result || []).sort(function (a, b) { return String(b.updatedAt).localeCompare(String(a.updatedAt)); });
                        resolve(arr);
                    };
                    req.onerror = function () { resolve(lsReadAll()); };
                } catch (e) { resolve(lsReadAll()); }
            });
        });
    }

    function save(proj) {
        proj.updatedAt = new Date().toISOString();
        return openDb().then(function (db) {
            if (!db) {
                var all = lsReadAll().filter(function (x) { return x.id !== proj.id; });
                all.unshift(clone(proj));
                lsWriteAll(all);
                return proj;
            }
            return new Promise(function (resolve) {
                try {
                    var tx = db.transaction(STORE, 'readwrite');
                    tx.objectStore(STORE).put(clone(proj));
                    tx.oncomplete = function () { resolve(proj); };
                    tx.onerror = function () { resolve(proj); };
                } catch (e) { resolve(proj); }
            });
        });
    }

    function remove(id) {
        return openDb().then(function (db) {
            if (!db) {
                lsWriteAll(lsReadAll().filter(function (x) { return x.id !== id; }));
                return true;
            }
            return new Promise(function (resolve) {
                try {
                    var tx = db.transaction(STORE, 'readwrite');
                    tx.objectStore(STORE).delete(id);
                    tx.oncomplete = function () { resolve(true); };
                    tx.onerror = function () { resolve(false); };
                } catch (e) { resolve(false); }
            });
        });
    }

    return {
        makeProject: makeProject, addSnapshot: addSnapshot, restoreSnapshot: restoreSnapshot,
        exportBackup: exportBackup, parseBackup: parseBackup,
        list: list, save: save, remove: remove
    };
});
