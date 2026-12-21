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
        this._onModeChange = () => this.render();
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
        return (typeof CONFIG !== 'undefined' && CONFIG.gameMode) ? CONFIG.gameMode : 'WALKER';
    }

    _injectCSS() {
        if (document.getElementById('map-selector-css')) return;
        const style = document.createElement('style');
        style.id = 'map-selector-css';
        style.textContent = `
            #ag-map-selector { margin-top: var(--s-1, 8px); }
            #ag-map-selector .ms-head {
                font-family: var(--ag-font-display, monospace);
                font-size: 9px; font-weight: 700; letter-spacing: .1em;
                color: var(--c-text-dim, #5a5f7a); margin: 0 0 var(--s-1, 8px) 0; text-transform: uppercase;
            }
            #ag-map-selector .ms-item {
                display: flex; align-items: center; gap: var(--s-1, 8px);
                padding: 8px; margin-bottom: 4px; cursor: pointer;
                background: var(--c-surface-2, #1c1e27);
                border: 1px solid var(--c-border, #252830);
                border-radius: var(--radius, 6px);
                color: var(--c-text, #e2e4ed); font-size: 12px;
                transition: border-color .12s, background .12s;
            }
            #ag-map-selector .ms-item:hover { border-color: var(--c-text-dim, #5a5f7a); }
            #ag-map-selector .ms-item.active {
                border-color: var(--c-accent, #5b7cfa);
                background: color-mix(in srgb, var(--c-accent, #5b7cfa) 8%, transparent);
            }
            #ag-map-selector .ms-emoji { font-size: 16px; flex: 0 0 auto; }
            #ag-map-selector .ms-body { flex: 1; min-width: 0; }
            #ag-map-selector .ms-name {
                font-size: 12px; font-weight: 600; color: var(--c-text, #e2e4ed);
                display: flex; align-items: center; gap: 6px;
            }
            #ag-map-selector .ms-desc {
                font-size: 10px; color: var(--c-text-dim, #5a5f7a); margin-top: 2px;
                overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
            }
            #ag-map-selector .ms-check { color: #6dffa6; font-size: 11px; }
            #ag-map-selector .ms-empty {
                font-size: 11px; color: var(--c-text-dim, #5a5f7a); font-style: italic;
            }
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
        const opts = { OFFSET_X: -1280, OFFSET_Z: -1280, CELL_SIZE: 160, mode: preset.mode };

        // Base-layer tiles (floor/wall) first so functional tiles override cleanly.
        const baseLayer = new Set(['floor', 'wall']);
        const ordered = [...preset.cells].sort((a, b) =>
            (baseLayer.has(a.type) ? 0 : 1) - (baseLayer.has(b.type) ? 0 : 1));

        const props = [];
        let i = 0;
        ordered.forEach((c) => {
            const cell = {
                id: `ms_${preset.id}_${i++}`,
                type: c.type,
                x: c.x, y: c.y,
                w: c.w || 1, h: c.h || 1, rot: c.rot || 0,
                collisionType: (typeof GridAuthoringCatalog !== 'undefined' && GridAuthoringCatalog.defaultCollisionType)
                    ? GridAuthoringCatalog.defaultCollisionType(c.type)
                    : undefined
            };
            const prop = GridTilePropFactory.build(cell, assets, opts);
            if (prop) props.push(prop); // null → asset missing, skipped gracefully
        });
        return props;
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
        this._toast(`${preset.emoji || '🗺️'} ${preset.name} loaded`);
    }

    _autoSeedIfEmpty() {
        const g = window.game;
        if (!g || !g.environment) return;
        const hasContent = (g.environment.obstacles && g.environment.obstacles.length > 0);
        if (hasContent) return;
        if (typeof MapPresets === 'undefined') return;
        const presets = MapPresets.getByMode(this._mode());
        if (presets.length > 0) this.applyPreset(presets[0]);
    }

    render() {
        if (!this.host) { this._mount(); if (!this.host) return; }
        const mode = this._mode();
        const presets = (typeof MapPresets !== 'undefined') ? MapPresets.getByMode(mode) : [];
        const activeId = (typeof MapService !== 'undefined' && MapService.activeMapId) ? MapService.activeMapId(mode) : null;

        this.host.innerHTML = '';
        if (!presets.length) {
            const e = document.createElement('div');
            e.className = 'ms-empty';
            e.innerText = `No prebuilt maps for ${mode}.`;
            this.host.appendChild(e);
            return;
        }

        presets.forEach((preset) => {
            const done = (typeof AGProgress !== 'undefined') ? AGProgress.isComplete(mode, preset.id) : false;
            const row = document.createElement('div');
            row.className = 'ms-item' + (preset.id === activeId ? ' active' : '');
            row.title = preset.description || '';
            row.innerHTML = `
                <span class="ms-emoji">${preset.emoji || '🗺️'}</span>
                <div class="ms-body">
                    <div class="ms-name">${preset.name} ${done ? '<span class="ms-check">✓</span>' : ''}</div>
                    <div class="ms-desc">${preset.description || ''}</div>
                </div>
            `;
            row.onclick = () => this.applyPreset(preset);
            this.host.appendChild(row);
        });
    }

    _toast(msg) {
        // Reuse the HUD save-toast styling for a quick confirmation.
        let t = document.getElementById('ag-map-toast');
        if (!t) {
            t = document.createElement('div');
            t.id = 'ag-map-toast';
            t.style.cssText = `position:fixed;left:50%;top:64px;transform:translateX(-50%);
                z-index:1100;background:var(--c-surface,#161820);border:1px solid var(--c-border,#252830);
                color:var(--c-text,#e2e4ed);padding:7px 16px;border-radius:var(--radius,6px);
                font-size:11px;font-weight:600;font-family:var(--ag-font,sans-serif);
                pointer-events:none;opacity:0;transition:opacity .2s;`;
            document.body.appendChild(t);
        }
        t.textContent = msg;
        t.style.opacity = '1';
        clearTimeout(this._toastTimer);
        this._toastTimer = setTimeout(() => { t.style.opacity = '0'; }, 1500);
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
        if (p.endsWith('/index') || p === '') {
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
