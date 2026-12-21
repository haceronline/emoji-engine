// src/ui/PlayHUD.js
// In-game heads-up display for the PLAY page (Phase 1).
// Owns four pieces of live feedback, all reading state each frame:
//   1.1 Control hints   — context-aware key legend (Walker vs Drift)
//   1.2 Objective tracker — live checklist from window.game.objectiveStatus
//   1.5 FPS counter      — reads window.__agPerfMonitor.summary()
//   1.4 Save indicator   — toast on 'antigravity-config-saved'
//
// Self-contained: injects its own CSS, mounts its own DOM, runs one rAF loop.
// Reacts to 'antigravity-settings-change' and 'antigravity-game-change'.

class PlayHUD {
    constructor() {
        this._raf = null;
        this._objSig = '';
        this._fpsAccum = 0;
        this._saveTimer = null;
        this._lastMode = null;

        this._loop = this._loop.bind(this);
        this._onConfigSaved = this._onConfigSaved.bind(this);
        this._onSettingsChange = this._applySettings.bind(this);
        this._onModeChange = () => this._renderControls(true);

        this._injectCSS();
        this._buildDOM();
        this._bindEvents();
        this._applySettings();
        this._renderControls(true);
        // Colapsado por defecto — el usuario lo expande si lo necesita
        this._collapseControls();

        // Signal WalkerGame to suppress its in-canvas objective text.
        window.__agDomHud = true;

        this._raf = requestAnimationFrame(this._loop);
    }

    _settings() {
        return (typeof CONFIG !== 'undefined' && CONFIG.settings)
            ? CONFIG.settings
            : { showFps: false, showHints: true, reduceMotion: false };
    }

    _injectCSS() {
        if (document.getElementById('play-hud-css')) return;
        const style = document.createElement('style');
        style.id = 'play-hud-css';
        style.textContent = `
            #play-hud {
                position: absolute; inset: 0;
                pointer-events: none; z-index: 850;
                font-family: var(--ag-font, sans-serif);
            }
            #play-hud .hud-card {
                position: absolute;
                background: rgba(14, 15, 17, 0.88);
                border: 1px solid var(--c-border, #252830);
                border-radius: var(--radius, 6px);
                color: var(--c-text, #e2e4ed);
                backdrop-filter: blur(10px);
                box-shadow: 0 4px 20px rgba(0,0,0,0.4);
            }

            /* Objectives (top center) */
            #play-hud-objectives {
                top: 58px; left: 50%; transform: translateX(-50%);
                min-width: 200px; max-width: 300px; padding: var(--s-1, 8px) 12px;
            }
            #play-hud-objectives .hud-title {
                font-family: var(--ag-font-display, monospace);
                font-size: 9px; letter-spacing: .1em; font-weight: 700; text-transform: uppercase;
                color: var(--c-text-dim, #5a5f7a);
                display: flex; justify-content: space-between; align-items: center;
                margin-bottom: var(--s-1, 8px);
            }
            #play-hud-objectives .hud-count {
                font-size: 10px; color: var(--c-text-dim, #5a5f7a);
                background: var(--c-surface-2, #1c1e27); border: 1px solid var(--c-border, #252830);
                padding: 1px 7px; border-radius: 10px;
            }
            #play-hud .obj-row {
                display: flex; align-items: center; gap: 8px;
                font-size: 12px; padding: 3px 0; color: var(--c-text, #e2e4ed);
            }
            #play-hud .obj-row .tick {
                width: 14px; height: 14px; border-radius: 50%;
                border: 1.5px solid var(--c-border, #252830); flex: 0 0 auto;
                display: flex; align-items: center; justify-content: center;
                font-size: 10px; line-height: 1; color: transparent;
            }
            #play-hud .obj-row.done .tick { border-color: #46c97f; background: rgba(70,201,127,.15); color: #6dffa6; }
            #play-hud .obj-row.done { color: var(--c-text-dim, #5a5f7a); text-decoration: line-through; }
            #play-hud-objectives .hud-alldone {
                margin-top: var(--s-1, 8px); font-size: 11px; font-weight: 600;
                color: #6dffa6; text-align: center; display: none;
            }
            #play-hud-objectives.complete .hud-alldone { display: block; }

            /* Gems (top, fuera del panel izquierdo) */
            #play-hud-gems {
                top: 58px; left: 300px;
                padding: 5px 10px; display: none;
                align-items: center; gap: 6px;
                font-size: 12px; font-weight: 700; color: #ffe08a;
            }
            @media (max-width: 900px) { #play-hud-gems { left: 220px; } }
            @media (max-width: 760px) { #play-hud-gems { left: 10px; top: 100px; } #play-hud-controls { display: none; } /* touch buttons replace the key list */ }
            #play-hud-gems .gem-ico { font-size: 13px; }
            #play-hud-gems.flash { animation: gem-flash .35s ease; }
            @keyframes gem-flash { 0%,100% { transform: scale(1); } 45% { transform: scale(1.15); } }

            /* FPS */
            #play-hud-fps {
                top: 58px; right: 300px; padding: 5px 10px;
                font-size: 11px; font-variant-numeric: tabular-nums;
                color: #6dffa6; display: none;
            }
            #play-hud-fps.warn { color: #ffd479; }
            #play-hud-fps.bad  { color: #e05555; }

            /* Controls (bottom center) — colapsado por defecto */
            #play-hud-controls {
                bottom: var(--s-2, 16px); left: 50%; transform: translateX(-50%);
                padding: var(--s-1, 8px) 12px; pointer-events: auto; max-width: 90vw;
            }
            #play-hud-controls .ctrl-head {
                display: flex; align-items: center; gap: 8px;
                font-family: var(--ag-font-display, monospace);
                font-size: 9px; letter-spacing: .1em; font-weight: 700; text-transform: uppercase;
                color: var(--c-text-dim, #5a5f7a); cursor: pointer; user-select: none;
            }
            #play-hud-controls .ctrl-toggle { color: var(--c-text-dim, #5a5f7a); font-size: 10px; }
            #play-hud-controls .ctrl-body { display: flex; flex-wrap: wrap; gap: 5px 12px; margin-top: var(--s-1, 8px); }
            #play-hud-controls.collapsed .ctrl-body { display: none; }
            #play-hud .ctrl-item { display: flex; align-items: center; gap: 5px; font-size: 11px; color: var(--c-text-dim, #5a5f7a); }
            #play-hud .kbd {
                background: var(--c-surface-2, #1c1e27); border: 1px solid var(--c-border, #252830); border-bottom-width: 2px;
                border-radius: 4px; padding: 1px 5px; font-size: 10px;
                color: var(--c-text, #e2e4ed); font-family: var(--ag-font, monospace); white-space: nowrap;
            }

            /* Save toast */
            #play-hud-save {
                bottom: var(--s-2, 16px); right: 300px;
                padding: 5px 10px; font-size: 11px; font-weight: 600;
                color: #6dffa6; opacity: 0; transform: translateY(4px);
                transition: opacity .2s, transform .2s;
            }
            #play-hud-save.show { opacity: 1; transform: translateY(0); }
            @media (max-width: 760px) { #play-hud-fps, #play-hud-save { right: 12px; } }
        `;
        document.head.appendChild(style);
    }

    _buildDOM() {
        if (document.getElementById('play-hud')) {
            this.root = document.getElementById('play-hud');
            return;
        }
        const root = document.createElement('div');
        root.id = 'play-hud';
        root.innerHTML = `
            <div id="play-hud-objectives" class="hud-card" style="display:none">
                <div class="hud-title"><span>Objectives</span><span class="hud-count">0/0</span></div>
                <div class="obj-list"></div>
                <div class="hud-alldone">All objectives complete!</div>
            </div>
            <div id="play-hud-gems" class="hud-card"><span class="gem-ico">💎</span><span class="gem-count">0 / 0</span></div>
            <div id="play-hud-fps" class="hud-card">60 FPS</div>
            <div id="play-hud-controls" class="hud-card">
                <div class="ctrl-head"><span>Controls</span><span class="ctrl-toggle">[ hide ]</span></div>
                <div class="ctrl-body"></div>
            </div>
            <div id="play-hud-save" class="hud-card">Progress saved ✓</div>
        `;
        document.body.appendChild(root);
        this.root = root;
        this.objCard = root.querySelector('#play-hud-objectives');
        this.objList = root.querySelector('.obj-list');
        this.objCount = root.querySelector('.hud-count');
        this.gemsEl = root.querySelector('#play-hud-gems');
        this.gemsCount = root.querySelector('#play-hud-gems .gem-count');
        this.fpsEl = root.querySelector('#play-hud-fps');
        this.controlsEl = root.querySelector('#play-hud-controls');
        this.controlsBody = this.controlsEl.querySelector('.ctrl-body');
        this.controlsHead = this.controlsEl.querySelector('.ctrl-head');
        this.controlsToggle = this.controlsEl.querySelector('.ctrl-toggle');
        this.saveEl = root.querySelector('#play-hud-save');
    }

    _bindEvents() {
        window.addEventListener('antigravity-config-saved', this._onConfigSaved);
        window.addEventListener('antigravity-settings-change', this._onSettingsChange);
        window.addEventListener('antigravity-game-change', this._onModeChange);
        this.controlsHead.addEventListener('click', () => this._toggleControls());
    }

    _toggleControls() {
        const collapsed = this.controlsEl.classList.toggle('collapsed');
        this.controlsToggle.textContent = collapsed ? '[ show ]' : '[ hide ]';
    }

    _collapseControls() {
        if (!this.controlsEl) return;
        this.controlsEl.classList.add('collapsed');
        if (this.controlsToggle) this.controlsToggle.textContent = '[ show ]';
    }

    _applySettings() {
        const s = this._settings();
        this.fpsEl.style.display = s.showFps ? 'block' : 'none';
        this.controlsEl.style.display = s.showHints ? 'flex' : 'none';
        this.controlsEl.style.flexDirection = 'column';
    }

    _onConfigSaved() {
        this.saveEl.classList.add('show');
        if (this._saveTimer) clearTimeout(this._saveTimer);
        this._saveTimer = setTimeout(() => this.saveEl.classList.remove('show'), 1200);
    }

    _renderControls(force) {
        const mode = (typeof CONFIG !== 'undefined' && CONFIG.gameMode) ? CONFIG.gameMode : 'WALKER';
        if (!force && mode === this._lastMode) return;
        this._lastMode = mode;

        const driving = (mode === 'DRIFT');
        const items = driving
            ? [
                { keys: ['W', '↑'], label: 'Accelerate' },
                { keys: ['S', '↓'], label: 'Brake / Reverse' },
                { keys: ['A', 'D'], label: 'Steer' },
                { keys: ['Drag'], label: 'Look around' }
            ]
            : [
                { keys: ['W', 'A', 'S', 'D'], label: 'Move' },
                { keys: ['Shift'], label: 'Run' },
                { keys: ['Space'], label: 'Jump' },
                { keys: ['E'], label: 'Interact' },
                { keys: ['Q'], label: 'Wave' },
                { keys: ['Drag'], label: 'Look around' }
            ];

        this.controlsBody.innerHTML = items.map(it => {
            const keys = it.keys.map(k => `<span class="kbd">${k}</span>`).join(' ');
            return `<span class="ctrl-item">${keys} ${it.label}</span>`;
        }).join('');
    }

    _renderObjectives() {
        const g = window.game;
        const status = g && g.objectiveStatus ? g.objectiveStatus : null;
        const total = status ? (status.total || 0) : 0;

        if (!status || total <= 0) {
            if (this.objCard.style.display !== 'none') this.objCard.style.display = 'none';
            this._objSig = '';
            return;
        }

        let objectives = [];
        try {
            if (g.environment && typeof g.environment.getObjectives === 'function') {
                objectives = g.environment.getObjectives() || [];
            }
        } catch (e) { /* environment swapping mid-frame — skip */ }

        const flags = objectives.map(o => (o.metadata && o.metadata.completed) ? 1 : 0).join('');
        const sig = `${status.completed}|${total}|${flags}`;
        if (sig === this._objSig) return;
        this._objSig = sig;

        this.objCard.style.display = '';
        this.objCount.textContent = `${status.completed}/${total}`;
        this.objCard.classList.toggle('complete', !!status.done);

        const rows = objectives.map((o, i) => {
            const done = !!(o.metadata && o.metadata.completed);
            const label = (o.metadata && o.metadata.label) ? o.metadata.label : `Objective ${i + 1}`;
            return `<div class="obj-row ${done ? 'done' : ''}"><span class="tick">✓</span><span>${label}</span></div>`;
        }).join('');
        this.objList.innerHTML = rows;
    }

    _renderGems() {
        const g = window.game;
        const st = g && g.collectibleStatus ? g.collectibleStatus : null;
        const total = st ? (st.total || 0) : 0;
        if (!st || total <= 0) {
            if (this.gemsEl.style.display !== 'none') this.gemsEl.style.display = 'none';
            this._gemSig = '';
            return;
        }
        const sig = `${st.collected}/${total}`;
        if (sig === this._gemSig) return;
        const prev = this._gemSig;
        this._gemSig = sig;
        this.gemsEl.style.display = 'flex';
        this.gemsCount.textContent = `${st.collected} / ${total}`;
        // Flash on increment.
        if (prev && prev !== '') {
            this.gemsEl.classList.remove('flash');
            void this.gemsEl.offsetWidth; // reflow to restart animation
            this.gemsEl.classList.add('flash');
        }
    }

    _updateFps() {
        const s = this._settings();
        if (!s.showFps) return;
        const mon = window.__agPerfMonitor;
        if (!mon || typeof mon.summary !== 'function') return;
        const fps = Math.round(mon.summary().fpsAvg || 0);
        this.fpsEl.textContent = `${fps} FPS`;
        this.fpsEl.classList.toggle('warn', fps < 45 && fps >= 25);
        this.fpsEl.classList.toggle('bad', fps < 25);
    }

    _loop() {
        this._renderObjectives();
        this._renderGems();

        // Throttle FPS text to ~3 Hz so the number is readable.
        this._fpsAccum += 1;
        if (this._fpsAccum >= 20) {
            this._fpsAccum = 0;
            this._updateFps();
        }

        this._raf = requestAnimationFrame(this._loop);
    }

    dispose() {
        if (this._raf) cancelAnimationFrame(this._raf);
        window.removeEventListener('antigravity-config-saved', this._onConfigSaved);
        window.removeEventListener('antigravity-settings-change', this._onSettingsChange);
        window.removeEventListener('antigravity-game-change', this._onModeChange);
        if (this.root && this.root.parentNode) this.root.parentNode.removeChild(this.root);
        window.__agDomHud = false;
    }
}

if (typeof window !== 'undefined') {
    window.PlayHUD = PlayHUD;

    // Auto-init on the PLAY page only.
    window.addEventListener('load', () => {
        const p = window.location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/index';
        if (p.endsWith('/index') || p === '') {
            if (!window.__playHUD) window.__playHUD = new PlayHUD();
        }
    });
}
