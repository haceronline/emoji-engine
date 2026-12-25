// src/core/MyMaps.js
// The maps someone made. Each one keeps its own drawing, so starting a new map
// or editing one of ours never replaces an earlier one.

const MyMaps = (() => {
    const KEY = 'my_maps';
    const read = () => { const v = typeof AGStorage !== 'undefined' && AGStorage.getLocal(KEY); return Array.isArray(v) ? v : []; };
    const write = (list) => { rules = {}; AGStorage.setLocal(KEY, list); };
    let rules = {};                          // what the game asks every frame, without reading the storage
    if (typeof window !== 'undefined') window.addEventListener('pageshow', (e) => { if (e.persisted) rules = {}; });

    const cellsOf = (grid) => {
        const seen = new Set(), cells = [];
        grid.forEach((row) => row.forEach((c) => { if (c && !seen.has(c.id)) { seen.add(c.id); cells.push(c); } }));
        return cells;
    };

    const api = {
        isMine: (id) => String(id || '').startsWith('my-'),
        get: (id) => read().find((m) => m.id === id) || null,

        /** Newest first; all of them, or those of one game. */
        list: (mode) => read().filter((m) => !mode || m.mode === mode).sort((a, b) => b.at - a.at),

        save(map) {
            const list = read(), id = map.id || `my-${Date.now().toString(36)}`, i = list.findIndex((m) => m.id === id);
            const next = { ...(list[i] || {}), ...map, id, at: Date.now() };
            if (i < 0) list.push(next); else list[i] = next;
            write(list);
            return id;
        },

        /** A copy of a map, of ours or theirs, to change. Returns its id, or null when there is no room to keep it. */
        fork(map) {
            const grid = Array.from({ length: 8 }, () => new Array(8).fill(null));
            MapPresets.toCells(map).forEach((c) => {
                if (c.x + c.w > 8 || c.y + c.h > 8) return;
                const cell = { ...c, id: `c_${c.x}_${c.y}`, collisionType: GridAuthoringCatalog.defaultCollisionType(c.type) };
                for (let y = c.y; y < c.y + c.h; y++) for (let x = c.x; x < c.x + c.w; x++) grid[y][x] = cell;
            });
            const id = api.save({ name: AGI18n.t(map.name), mode: map.mode, around: map.around, grid, from: map.id || null, mood: map.mood, quest: map.quest, foes: map.foes || null, live: map.live, hour: map.hour });
            return api.get(id) ? id : null;
        },

        /** Its light and what to do in it: { mood, quest, foes, hour }. */
        rules(id) {
            if (!rules[id]) { const m = api.get(id) || {}; rules[id] = { mood: m.mood, quest: m.quest, foes: m.foes, hour: m.hour }; }
            return rules[id];
        },
        /** Try a rule now; `save` keeps it. */
        tune(id, some) { Object.assign(api.rules(id), some); },

        remove(id) { write(read().filter((m) => m.id !== id)); },

        /** In the shape of a map of ours, ready to load. */
        asPreset: (m) => m && { id: m.id, name: m.name, mode: m.mode, emoji: '✏️', around: m.around, cells: cellsOf(m.grid), live: m.live, mood: m.mood, quest: m.quest, foes: m.foes, hour: m.hour },

        /** A map by id, ours or theirs. */
        find: (id) => (api.isMine(id) ? api.asPreset(api.get(id)) : MapPresets.getById(id)),

        /** The drawing of earlier versions, which kept only one. Returns its id, or null. */
        importOld() {
            if (typeof AGStorage === 'undefined') return null;
            const old = AGStorage.getLocal('antigravity_grid', ['antigravity_grid']);
            if (!old) return null;
            let grid = old;
            try { if (typeof grid === 'string') grid = JSON.parse(grid); } catch (e) { return null; }
            if (typeof GridMigration !== 'undefined') grid = GridMigration.normalize(grid, 8);
            if (!Array.isArray(grid) || grid.length !== 8 || !grid.every((r) => Array.isArray(r) && r.length === 8)) return null;
            const id = api.save({ name: AGI18n.t('My map'), mode: 'WALKER', grid });
            if (api.get(id)) AGStorage.removeLocal('antigravity_grid', { legacyKeys: ['antigravity_grid'] });       // safe in the list now
            return id;
        }
    };
    return api;
})();

if (typeof window !== 'undefined') window.MyMaps = MyMaps;
