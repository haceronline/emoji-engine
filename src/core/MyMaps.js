// src/core/MyMaps.js
// The maps someone made. Each one keeps its own drawing, so starting a new map
// or editing one of ours never replaces an earlier one.

const MyMaps = (() => {
    const KEY = 'my_maps';
    const read = () => { const v = typeof AGStorage !== 'undefined' && AGStorage.getLocal(KEY); return Array.isArray(v) ? v : []; };
    const write = (list) => AGStorage.setLocal(KEY, list);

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

        remove(id) { write(read().filter((m) => m.id !== id)); },

        /** In the shape of a map of ours, ready to load. */
        asPreset: (m) => m && { id: m.id, name: m.name, mode: m.mode, emoji: '✏️', around: m.around, cells: cellsOf(m.grid) },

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
