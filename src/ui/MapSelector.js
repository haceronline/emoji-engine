// src/ui/MapSelector.js
// Fase 2 — Game Loop: prebuilt-map selector for the PLAY page.
//
// Lists MapPresets for the active mode in the PLAY left panel. Clicking a
// preset converts its grid cells into 3D prop instances (via the pure
// GridTilePropFactory — the same transform the MAP studio uses) and loads
// them into the live game, then resets objectives and the player to spawn.
//
// Completed maps (tracked by AGProgress) show a ✓. On first run for a mode
// with an empty map, the first preset is auto-applied so PLAY is never empty.
//
// Degrades gracefully: decorative assets that aren't in AssetRegistry (e.g.
// when MODEL hasn't been visited) are dropped, but the playable structure
// (walls, floor, spawn, objective) always loads.

class MapSelector {
    constructor() {
        this.host = null;
        this._onModeChange = () => { this._autoSeedIfEmpty(); this.render(); };
        // Make sure the full prefab catalog (incl. new models) exists so maps
        // that reference decorative props render them in PLAY.
        if (typeof AssetRegistry !== 'undefined' && AssetRegistry.ensureDefaults) {
            try { AssetRegistry.ensureDefaults(); } catch (e) { /* non-fatal */ }
        }
        this._injectCSS();
        this._mount();
        window.addEventListener('antigravity-game-change', this._onModeChange);
        // Auto-apply a starter map if the current mode is empty.
        this._autoSeedIfEmpty();
        this.render();
    }

    _mode() {
        if (typeof PlayPanels !== 'undefined') return PlayPanels.mode();
        return (typeof CONFIG !== 'undefined' && CONFIG.gameMode) ? CONFIG.gameMode : 'WALKER';
    }

    _injectCSS() {
        if (document.getElementById('map-selector-css')) return;
        const style = document.createElement('style');
        style.id = 'map-selector-css';
        style.textContent = `
            #play-drawer { display: none; grid-template-columns: repeat(4, 76px); gap: 6px; }
            body.play-panels-open #play-drawer { display: grid; }
            .ms-item { display: grid; justify-items: center; gap: 6px; padding: 12px 0 8px; border: 2px solid transparent; border-radius: 16px; background: var(--c-surface-2); cursor: pointer; }
            .ms-item:hover { background: var(--c-hover); }
            .ms-item.active { border-color: #fff; }
            .ms-emoji { font-size: 30px; line-height: 1.1; }
            .ms-stars { font-size: 13px; letter-spacing: 1px; color: #ffffff2e; }
            .ms-stars b { font-weight: 400; color: #ffd24a; }
            @media (max-width: 760px) { #play-drawer { grid-template-columns: repeat(auto-fill, minmax(62px, 1fr)); } }
        `;
        document.head.appendChild(style);
    }

    _mount() { this.host = document.getElementById('play-drawer'); }

    // ── Cell → prop conversion (mirrors GridEditor.syncToGame, no DOM) ───────
    _assetsMap() {
        const map = {};
        if (typeof AssetRegistry !== 'undefined' && AssetRegistry.getAll) {
            AssetRegistry.getAll().forEach((def) => {
                if (def && def.id && def.model) map[def.id] = def;
            });
        }
        return map;
    }

    _presetToProps(preset) {
        if (!preset || !Array.isArray(preset.cells)) return [];
        if (typeof GridTilePropFactory === 'undefined') return [];
        const assets = this._assetsMap();
        const cells = MapPresets.toCells(preset).map((c, i) => ({ ...c, id: `ms_${i}`, collisionType: GridAuthoringCatalog.defaultCollisionType(c.type) }));
        return GridTilePropFactory.dress(GridTilePropFactory.buildAll(cells, assets, { mode: preset.mode, around: preset.around }), preset.live, assets);
    }

    applyPreset(preset) {
        const g = window.game;
        if (!g || !preset) return;
        const props = this._presetToProps(preset);
        if (typeof g.updateMapData === 'function') g.updateMapData(props);
        else if (g.environment && g.environment.updateData) {
            g.environment.updateData(props);
            if (typeof g.resetFromMap === 'function') g.resetFromMap();
        }
        if (typeof MapService !== 'undefined' && MapService.setActiveMapId) {
            MapService.setActiveMapId(preset.mode, preset.id);
        }
        this.render();
        if (g.begin) g.begin();
    }

    _autoSeedIfEmpty() {
        const g = window.game;
        if (!g || !g.environment) return;
        if (g.levels && g.levels()) return;
        // Maps saved before the world had real sizes are built again from their drawing.
        const props = g.environment.obstacles || [], ready = props.some((o) => o.assetId === '__ground__') || (props.length > 0 && window.__agPlaytestSnapshotActive);
        if (typeof MapPresets === 'undefined') return;
        // The same browser keeps one map for both editions, and the town is longer here.
        const kept = props.find((o) => o.assetId === '__ground__'), town = MapPresets.getById(MapService.activeMapId(this._mode())), size = kept && (kept.plots || [])[0];
        if (town && size && town.rows[0].length !== size.length) { this.applyPreset(town); return; }
        if (ready) return;
        const mode = this._mode(), old = props.length && mode === 'WALKER' && !MapService.activeMapId(mode) ? MyMaps.importOld() : null;
        const map = MyMaps.find(old || MapService.activeMapId(mode)) || MapPresets.getByMode(mode)[0];
        if (map) this.applyPreset(map);
    }

    render() {
        if (!this.host) { this._mount(); if (!this.host) return; }
        const mode = this._mode();
        const presets = (typeof MapPresets !== 'undefined') ? MapPresets.getByMode(mode) : [];
        const activeId = (typeof MapService !== 'undefined' && MapService.activeMapId) ? MapService.activeMapId(mode) : null;

        this.host.innerHTML = '';
        const g = window.game, levels = g && g.levels && g.levels();
        if (levels) {
            levels.forEach((level, i) => this._row({
                emoji: level.emoji || i + 1, name: level.name || `Level ${i + 1}`, active: i === g.level, locked: level.final && !AGQuest.open(), record: `${g.id}/${i}`, stars: g.id !== 'SCENES'
            }, () => g.loadLevel(i)));
            return;
        }
        presets.concat(MyMaps.list(mode).map(MyMaps.asPreset)).forEach((preset) => this._row({
            emoji: preset.emoji || '🗺️', name: preset.name,
            active: preset.id === activeId, record: `${mode}/${preset.id}`, stars: true
        }, () => this.applyPreset(preset)));
    }

    _row({ emoji, name, active, record, stars, locked }, onclick) {
        const { stars: got } = AGProgress.record(record), row = document.createElement('button');
        row.className = 'ms-item' + (active ? ' active' : '');
        row.title = name;
        row.setAttribute('aria-label', name);
        row.innerHTML = `<span class="ms-emoji">${emoji}</span>${stars ? `<span class="ms-stars" aria-hidden="true">${[0, 1, 2].map((i) => (got >> i & 1 ? '<b>★</b>' : '★')).join('')}</span>` : ''}`;
        if (locked) { row.style.opacity = 0.45; row.querySelector('.ms-emoji').textContent = '🔒'; }
        row.onclick = locked ? () => AGRoad.show() : onclick;
        this.host.appendChild(row);
    }

    _toast(msg) {
        let t = document.getElementById('ag-toast');
        if (!t) {
            t = document.createElement('div');
            t.id = 'ag-toast';
            t.className = 'ag-toast';
            t.setAttribute('role', 'status');
            document.body.appendChild(t);
        }
        t.textContent = msg;
        t.classList.add('show');
        clearTimeout(this._toastTimer);
        this._toastTimer = setTimeout(() => t.classList.remove('show'), 1500);
    }

    dispose() {
        window.removeEventListener('antigravity-game-change', this._onModeChange);
    }
}

if (typeof window !== 'undefined') {
    window.MapSelector = MapSelector;

    window.addEventListener('load', () => {
        if (/^(play|cinematic)$/.test(document.documentElement.dataset.page)) {
            // Defer slightly so App (window.game) and PlayPanels (#play-drawer) exist.
            const tryInit = (tries) => {
                if (window.game && document.getElementById('play-drawer')) {
                    if (!window.__mapSelector) window.__mapSelector = new MapSelector();
                } else if (tries > 0) {
                    setTimeout(() => tryInit(tries - 1), 120);
                }
            };
            tryInit(20);
        }
    });
}
