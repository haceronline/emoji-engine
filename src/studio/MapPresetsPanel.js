// src/studio/MapPresetsPanel.js
// Self-contained preset-map chooser widget for the MAPS studio.
// Listens for context changes and rebuilds automatically.

class MapPresetsPanel {
    /**
     * @param {MapEditor} mapEditor  — parent editor (access to gridEditor, game, refresh hooks)
     * @param {HTMLElement} container — DOM node to append the panel into
     */
    constructor(mapEditor, container) {
        this.mapEditor  = mapEditor;
        this.container  = container;
        this.el         = null;
        this._ctxListener = null;

        this._build();

        this._ctxListener = () => this.rebuild();
        window.addEventListener('antigravity-game-change', this._ctxListener);
    }

    // ── Internal ──────────────────────────────────────────────────────────────

    _gameContext() {
        return (this.mapEditor.game && this.mapEditor.game.activeContext) || 'WALKER';
    }

    _build() {
        if (typeof MapPresets === 'undefined') return;

        const select = document.createElement('select'), grid = () => this.mapEditor.gridEditor;
        select.className = 'ag-select';
        select.setAttribute('aria-label', 'Open a map…');
        const option = (value, label, host = select) => {
            const o = document.createElement('option');
            o.value = value;
            o.innerText = label;
            host.appendChild(o);
        };
        const group = (label, maps) => {
            if (!maps.length) return;
            const g = document.createElement('optgroup');
            g.label = AGI18n.t(label);
            maps.forEach((p) => option(p.id, `${p.emoji} ${AGI18n.t(p.name)}`, g));
            select.appendChild(g);
        };
        option('', 'Open a map…');
        option('#new', '✨ New map');
        option('#city', '🏙️ Random city');
        if (typeof EmojiMapSpec !== 'undefined') option('#paste', '📋 Paste a map…');
        const open = grid() && grid().map;
        if (open && MyMaps.isMine(open.id)) option('#delete', '🗑️ Delete this map');
        group('My maps', MyMaps.list().map(MyMaps.asPreset));
        group('Explorer', MapPresets.getByMode('WALKER'));
        group('Drift', MapPresets.getByMode('DRIFT'));
        select.onchange = () => {
            const value = select.value, g = grid();
            select.value = '';
            if (value === '#paste') this._openSpecModal();
            else if (value === '#city') { g.generateCity(); this.rebuild(); }
            else if (value === '#new') this._blank();
            else if (value === '#delete') {
                if (!confirm(AGI18n.t('Delete this map? It cannot be undone.'))) return;
                MyMaps.remove(g.map.id);
                MapService.setActiveMapId(g.map.mode, null);
                this.applyPreset(MapPresets.getByMode(g.map.mode)[0]);
            } else { const map = MyMaps.find(value); if (map) this.applyPreset(map); }
        };
        this.el = select;
        this.container.appendChild(select);
    }

    // Green all over with a start and a goal: ready to draw on.
    _blank() {
        const cells = [];
        for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) cells.push({ type: 'grass', x, y });
        cells[59].sub = [{ type: 'spawn', x: 3, y: 4 }];
        cells[4].sub = [{ type: 'objective', x: 3, y: 4 }];
        this.applyPreset({ name: AGI18n.t('My map'), mode: this._gameContext(), cells });
    }

    // Minimal paste-modal: textarea + compile. prompt() strips newlines, so a
    // real multiline input is required for emoji grids.
    _openSpecModal() {
        if (document.getElementById('spec-modal')) return;
        const overlay = document.createElement('div');
        overlay.id = 'spec-modal';
        overlay.style.cssText = `position:fixed;inset:0;z-index:1500;display:flex;align-items:center;
            justify-content:center;background:rgba(5,8,12,.72);backdrop-filter:blur(4px);`;
        overlay.innerHTML = `
            <div style="width:min(520px,92vw);background:var(--c-solid);border:1px solid var(--c-border);border-radius:16px;padding:24px;">
                <div style="font-size:18px;font-weight:600;margin-bottom:6px;">Map as emojis</div>
                <div class="ag-panel-note" style="margin-bottom:12px;">Paste a grid of emojis, up to 8 × 8. A title line is optional.</div>
                <textarea id="spec-input" spellcheck="false" style="width:100%;box-sizing:border-box;height:220px;
                    background:var(--c-surface-2);border:1px solid transparent;border-radius:10px;color:var(--c-text);
                    font:14px/1.5 monospace;padding:8px;resize:vertical;"
                    placeholder="name: My map&#10;map:&#10;🧱🧱🧱🧱🧱🧱🧱🧱&#10;🧱🚩⬜⬜💎⬜🌀🧱&#10;🧱🧱🧱🧱🧱🧱🧱🧱"></textarea>
                <div id="spec-report" style="font-size:12px;margin:8px 0;min-height:14px;white-space:pre-wrap;"></div>
                <div style="display:flex;gap:8px;justify-content:flex-end;">
                    <button id="spec-cancel" class="std-btn std-btn-quiet">Cancel</button>
                    <button id="spec-apply" class="std-btn std-btn-primary">Build map</button>
                </div>
            </div>`;
        document.body.appendChild(overlay);

        const close = () => overlay.remove();
        overlay.querySelector('#spec-cancel').onclick = close;
        overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
        overlay.querySelector('#spec-apply').onclick = () => {
            const text = overlay.querySelector('#spec-input').value;
            const spec = EmojiMapSpec.parse(text);
            const { preset, errors, warnings } = EmojiMapSpec.compile(spec);
            const report = overlay.querySelector('#spec-report');
            if (errors.length) {
                report.style.color = '#ff7d7d';
                report.textContent = errors.join('\n');
                return;
            }
            this.applyPreset(preset);
            if (warnings.length) console.warn('[GameSpec]', warnings);
            close();
        };
        overlay.querySelector('#spec-input').focus();
    }

    // ── Public API ─────────────────────────────────────────────────────────────

    /** Refresh preset list in-place (e.g. after a mode switch). */
    rebuild() {
        if (!this.el) return;
        const old = this.el;
        this._build();
        old.replaceWith(this.el);
    }

    /**
     * Apply a preset to the grid.
     * Clears the current grid, places all preset cells, then syncs to 3D.
     */
    applyPreset(preset) {
        const ge = this.mapEditor.gridEditor;
        if (!preset || !ge) return;

        // Explorer and Drift maps share the board
        if (preset.mode && preset.mode !== this._gameContext()) {
            ge.map = { mode: preset.mode };
            CONFIG.gameMode = preset.mode;
            window.dispatchEvent(new CustomEvent('antigravity-game-change', { detail: { mode: preset.mode } }));
        }
        ge.applyPreset(preset);
        this.rebuild();

        if (typeof this.mapEditor.refreshPlaytestState === 'function') this.mapEditor.refreshPlaytestState();
        if (typeof this.mapEditor.refreshObjectList    === 'function') this.mapEditor.refreshObjectList();

        if (typeof this.mapEditor._showToast === 'function') {
            this.mapEditor._showToast(AGI18n.t(preset.name));
        }
    }

    dispose() {
        if (this._ctxListener) {
            window.removeEventListener('antigravity-game-change', this._ctxListener);
            this._ctxListener = null;
        }
        if (this.el) {
            this.el.remove();
            this.el = null;
        }
    }
}

if (typeof window !== 'undefined') window.MapPresetsPanel = MapPresetsPanel;
