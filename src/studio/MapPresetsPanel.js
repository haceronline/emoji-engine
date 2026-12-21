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

        const wrap = document.createElement('div');
        Object.assign(wrap.style, {
            marginBottom: '10px', padding: '8px',
            border: '1px solid #2a3f56', background: '#0e1820',
            borderRadius: '4px'
        });
        this._populateWrap(wrap);

        this.el = wrap;
        this.container.appendChild(wrap);
    }

    _populateWrap(wrap) {
        wrap.innerHTML = '';

        const head = document.createElement('div');
        head.innerHTML = '📋 <strong>Preset Maps</strong>';
        Object.assign(head.style, {
            fontSize: '11px', color: '#9fc1e9', marginBottom: '6px', letterSpacing: '.3px'
        });
        wrap.appendChild(head);

        const activeContext = this._gameContext();
        const presets       = MapPresets.getByMode(activeContext);

        if (presets.length === 0) {
            const empty = document.createElement('div');
            empty.innerText = `No presets for ${activeContext}.`;
            empty.style.cssText = 'font-size:10px;color:#667;font-style:italic;';
            wrap.appendChild(empty);
            return;
        }

        presets.forEach(preset => {
            const btn = document.createElement('button');
            btn.className = 'std-btn';
            btn.innerHTML = `${preset.emoji} <strong>${preset.name}</strong>`;
            btn.title     = preset.description || '';
            Object.assign(btn.style, {
                width: '100%', padding: '7px 10px', marginBottom: '4px',
                textAlign: 'left', fontSize: '12px',
                background: '#1a2a3a', border: '1px solid #2f4a6a', cursor: 'pointer'
            });
            btn.onmouseover = () => { btn.style.background = '#22354a'; };
            btn.onmouseout  = () => { btn.style.background = '#1a2a3a'; };
            btn.onclick = () => {
                if (confirm(`Load "${preset.name}"?\n\nThis will replace the current map.`)) {
                    this.applyPreset(preset);
                }
            };
            wrap.appendChild(btn);
        });

        const note = document.createElement('div');
        note.innerHTML = '💡 Edit freely after loading.';
        note.style.cssText = 'font-size:10px;color:#667;margin-top:4px;';
        wrap.appendChild(note);

        // GameSpec: paste an emoji-grid spec (authored by a human or an LLM)
        // and compile it straight onto the editable grid.
        if (typeof EmojiMapSpec !== 'undefined') {
            const specBtn = document.createElement('button');
            specBtn.className = 'std-btn';
            specBtn.innerHTML = '📋 Pegar GameSpec…';
            specBtn.title = 'Compila un mapa escrito como grid de emojis (ver docs/GAME_SPEC.md)';
            Object.assign(specBtn.style, {
                width: '100%', padding: '7px 10px', marginTop: '6px',
                fontSize: '12px', background: '#12281c', border: '1px solid #2f6a4a', cursor: 'pointer'
            });
            specBtn.onclick = () => this._openSpecModal();
            wrap.appendChild(specBtn);
        }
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
            <div style="width:min(520px,92vw);background:#10141c;border:1px solid #2f4a6a;border-radius:8px;
                padding:16px;font-family:var(--ag-font,sans-serif);color:#dbe2f0;">
                <div style="font-size:13px;font-weight:700;margin-bottom:6px;">📋 GameSpec — mapa en emojis</div>
                <div style="font-size:10px;color:#8090a8;margin-bottom:8px;">
                    Pega un spec (headers opcionales + grid ${EmojiMapSpec.GRID_LIMIT}×${EmojiMapSpec.GRID_LIMIT} de emojis).
                    Formato en <code>docs/GAME_SPEC.md</code>.
                </div>
                <textarea id="spec-input" spellcheck="false" style="width:100%;box-sizing:border-box;height:220px;
                    background:#0a0e14;border:1px solid #253248;border-radius:6px;color:#e8ecf5;
                    font:14px/1.5 monospace;padding:8px;resize:vertical;"
                    placeholder="name: Mi Mapa&#10;map:&#10;🧱🧱🧱🧱🧱🧱🧱🧱&#10;🧱🚩⬜⬜💎⬜🌀🧱&#10;🧱🧱🧱🧱🧱🧱🧱🧱"></textarea>
                <div id="spec-report" style="font-size:10px;color:#c9a84c;margin:6px 0;min-height:14px;white-space:pre-wrap;"></div>
                <div style="display:flex;gap:8px;justify-content:flex-end;">
                    <button id="spec-cancel" class="std-btn" style="padding:6px 14px;">Cancelar</button>
                    <button id="spec-apply" class="std-btn" style="padding:6px 14px;background:#2f6a4a;border-color:#3f8a5f;color:#fff;">⚙ Compilar y cargar</button>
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
        this._populateWrap(this.el); // Refill existing container — keeps DOM position stable
    }

    /**
     * Apply a preset to the grid.
     * Clears the current grid, places all preset cells, then syncs to 3D.
     */
    applyPreset(preset) {
        const ge = this.mapEditor.gridEditor;
        if (!preset || !ge) return;

        // 1. Clear current grid without sync (we'll sync once at the end)
        ge.grid = ge._createEmptyGrid();

        // 2. Sort: base-layer tiles first so functional tiles can override
        const baseLayer = new Set(['floor', 'wall']);
        const ordered   = [...preset.cells].sort((a, b) => {
            return (baseLayer.has(a.type) ? 0 : 1) - (baseLayer.has(b.type) ? 0 : 1);
        });

        // 3. Place each cell
        let placed = 0, skipped = 0;
        ordered.forEach(cell => {
            const w   = cell.w   || 1;
            const h   = cell.h   || 1;
            const rot = cell.rot || 0;
            const isBase = baseLayer.has(cell.type);

            if (cell.x + w > ge.gridSize || cell.y + h > ge.gridSize) { skipped++; return; }

            if (!isBase) {
                // Non-base tile: clear underlying cells so collision check passes
                for (let iy = cell.y; iy < cell.y + h; iy++) {
                    for (let ix = cell.x; ix < cell.x + w; ix++) ge.grid[iy][ix] = null;
                }
            } else {
                if (ge.isColliding(cell.x, cell.y, w, h)) { skipped++; return; }
            }

            ge.placeObject(cell.x, cell.y, cell.type, w, h, rot, /*sync*/ false);
            placed++;
        });

        // 4. Render + sync + push history in one shot
        ge.renderGrid();
        ge.syncToGame();
        ge._pushHistory();

        // 5. Refresh parent UI
        if (typeof this.mapEditor.refreshPlaytestState === 'function') this.mapEditor.refreshPlaytestState();
        if (typeof this.mapEditor.refreshObjectList    === 'function') this.mapEditor.refreshObjectList();

        console.log(`[MapPresetsPanel] Loaded "${preset.name}" — placed ${placed} cells (${skipped} skipped).`);
        if (typeof this.mapEditor._showToast === 'function') {
            this.mapEditor._showToast(`✅ ${preset.emoji} ${preset.name} loaded (${placed} tiles)`);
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
