// src/ui/MapSelector.js
// Fase 2 — Game Loop: prebuilt-map selector for the PLAY page.
//
// Lists MapPresets for the active mode in the PLAY left panel. Clicking a
// preset converts its grid cells into 3D prop instances (via the pure
// GridTilePropFactory — the same transform the MAPS studio uses) and loads
// them into the live game, then resets objectives and the player to spawn.
//
// Completed maps (tracked by AGProgress) show a ✓. On first run for a mode
// with an empty map, the first preset is auto-applied so PLAY is never empty.
//
// Degrades gracefully: decorative assets that aren't in AssetRegistry (e.g.
// when MODELS hasn't been visited) are dropped, but the playable structure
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

    // Real active mode — NOT a WALKER/DRIFT binary. Modes without prebuilt
    // presets (PLATFORM/STEALTH/RUNNER/GOLF/PUZZLE/ARENA) correctly fall
    // through to the "No prebuilt maps" empty state below instead of showing
    // WALKER's maps, which — if clicked — would inject WALKER geometry into
    // that game's environment (wrong spawn, wrong bounds, reset state).
    _mode() {
        if (typeof PlayPanels !== 'undefined') return PlayPanels.mode();
        return (typeof CONFIG !== 'undefined' && CONFIG.gameMode) ? CONFIG.gameMode : 'WALKER';
    }

    _injectCSS() {
        if (document.getElementById('map-selector-css')) return;
        const style = document.createElement('style');
        style.id = 'map-selector-css';
        style.textContent = `
            #ag-map-selector .ms-item { display: flex; align-items: center; gap: 12px; padding: 8px 10px; margin: 0 -4px 2px; border-radius: 10px; cursor: pointer; }
            #ag-map-selector .ms-item:hover { background: var(--c-surface-2); }
            #ag-map-selector .ms-item.active { background: #ffffff1f; }
            #ag-map-selector .ms-emoji { font-size: 20px; }
            #ag-map-selector .ms-body { flex: 1; min-width: 0; }
            #ag-map-selector .ms-name { font-size: 13px; font-weight: 500; }
            #ag-map-selector .ms-desc { margin-top: 1px; font-size: 12px; line-height: 1.4; color: var(--c-text-dim); }
            #ag-map-selector .ms-stars { flex: none; font-size: 13px; letter-spacing: 1px; color: #ffffff2e; }
            #ag-map-selector .ms-stars b { font-weight: 400; color: #ffd24a; }
            #ag-map-selector .ms-num { width: 24px; text-align: center; font-weight: 600; color: var(--c-text-dim); }
            #ag-map-selector .ms-empty { font-size: 13px; color: var(--c-text-dim); }
        `;
        document.head.appendChild(style);
    }

    _mount() {
        const left = document.getElementById('play-left-panel');
        if (!left) return; // PlayPanels not ready yet — retry shortly
        if (document.getElementById('ag-map-selector')) {
            this.host = document.getElementById('ag-map-selector');
            return;
        }
        const host = document.createElement('div');
        host.id = 'ag-map-selector';
        left.appendChild(host);
        this.host = host;
    }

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
        return GridTilePropFactory.buildAll(cells, assets, { mode: preset.mode, around: preset.around });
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
        const props = g.environment.obstacles || [], ready = props.length > 0 && (props.some((o) => o.assetId === '__ground__') || !props.some((o) => o.assetId === '__floor__'));
        if (ready || typeof MapPresets === 'undefined') return;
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
                icon: level.emoji ? `<span class="ms-emoji">${level.emoji}</span>` : `<span class="ms-num">${i + 1}</span>`,
                name: level.name || `Level ${i + 1}`, note: level.note, active: i === g.level, record: `${g.id}/${i}`, stars: g.id !== 'SCENES'
            }, () => g.loadLevel(i)));
            return;
        }
        presets.concat(MyMaps.list(mode).map(MyMaps.asPreset)).forEach((preset) => this._row({
            icon: `<span class="ms-emoji">${preset.emoji || '🗺️'}</span>`, name: preset.name, note: preset.description,
            active: preset.id === activeId, record: `${mode}/${preset.id}`, stars: true
        }, () => this.applyPreset(preset)));
    }

    _row({ icon, name, note, active, record, stars }, onclick) {
        const { stars: got, best } = AGProgress.record(record);
        const row = document.createElement('div');
        row.className = 'ms-item' + (active ? ' active' : '');
        row.innerHTML = `${icon}<div class="ms-body"><div class="ms-name">${name}</div>${note ? `<div class="ms-desc">${note}</div>` : ''}</div>
            ${stars ? `<span class="ms-stars">${[0, 1, 2].map((i) => (got >> i & 1 ? '<b>★</b>' : '★')).join('')}</span>` : ''}`;
        row.onclick = onclick;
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
        if (this.host && this.host.parentNode) this.host.parentNode.removeChild(this.host);
    }
}

if (typeof window !== 'undefined') {
    window.MapSelector = MapSelector;

    window.addEventListener('load', () => {
        const p = window.location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/index';
        if (p.endsWith('/index') || p === '' || p.endsWith('/scene_studio')) {
            // Defer slightly so App (window.game) and PlayPanels (#play-left-panel) exist.
            const tryInit = (tries) => {
                if (window.game && document.getElementById('play-left-panel')) {
                    if (!window.__mapSelector) window.__mapSelector = new MapSelector();
                } else if (tries > 0) {
                    setTimeout(() => tryInit(tries - 1), 120);
                }
            };
            tryInit(20);
        }
    });
}
