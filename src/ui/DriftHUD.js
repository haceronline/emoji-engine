// src/ui/DriftHUD.js
// Fase 4 — World Depth: drift-specific HUD (speedometer + drift score).
//
// Only visible in DRIFT mode. Reads the live DriftGame each frame:
//   • speed       → window.game.speed
//   • steer       → window.game.input.getAxisInput().x
//   • boost       → window.game.input.getRun()
// Awards a drift score while steering hard at speed, tracks a combo, and
// persists the best score in localStorage. No gameplay coupling — purely a
// reader, so it never affects physics.

class DriftHUD {
    constructor() {
        this._raf = null;
        this._loop = this._loop.bind(this);
        this._onMode = () => this._applyMode();
        this._score = 0;
        this._combo = 0;
        this._driftT = 0;
        this._last = performance.now();
        this._best = this._loadBest();

        this._injectCSS();
        this._buildDOM();
        window.addEventListener('antigravity-game-change', this._onMode);
        this._applyMode();
        this._raf = requestAnimationFrame(this._loop);
    }

    _loadBest() {
        try { return parseInt(localStorage.getItem('ag_drift_best') || '0', 10) || 0; }
        catch (e) { return 0; }
    }
    _saveBest() {
        try { localStorage.setItem('ag_drift_best', String(Math.floor(this._best))); } catch (e) {}
    }

    _isDrift() {
        return (typeof CONFIG !== 'undefined' && CONFIG.gameMode === 'DRIFT');
    }

    _injectCSS() {
        if (document.getElementById('drift-hud-css')) return;
        const s = document.createElement('style');
        s.id = 'drift-hud-css';
        s.textContent = `
            #drift-hud { position: absolute; inset: 0; pointer-events: none; z-index: 860; font-family: var(--ag-font, sans-serif); display: none; }
            #drift-hud.on { display: block; }
            #drift-hud .dh-card {
                position: absolute;
                background: rgba(14, 15, 17, 0.9);
                border: 1px solid var(--c-border, #252830);
                border-radius: var(--radius, 6px);
                backdrop-filter: blur(10px); color: var(--c-text, #e2e4ed);
            }
            /* Velocímetro — bottom center */
            #drift-speed {
                bottom: 72px; left: 50%; transform: translateX(-50%);
                width: 220px; padding: var(--s-1, 8px) var(--s-2, 16px); text-align: center;
            }
            #drift-speed .dh-num {
                font-family: var(--ag-font-display, monospace);
                font-size: 32px; font-weight: 700; line-height: 1;
                color: var(--c-text, #e2e4ed); font-variant-numeric: tabular-nums;
            }
            #drift-speed .dh-unit {
                font-family: var(--ag-font-display, monospace);
                font-size: 12px;
                color: var(--c-text-dim, #5a5f7a); margin-top: 2px;
            }
            #drift-speed .dh-bar {
                height: 3px; margin-top: var(--s-1, 8px);
                border-radius: 2px; background: var(--c-border, #252830); overflow: hidden;
            }
            #drift-speed .dh-fill {
                height: 100%; width: 0%; border-radius: 2px;
                background: var(--c-accent, #5b7cfa); transition: width .08s linear;
            }
            #drift-speed .dh-boost {
                margin-top: 6px; font-family: var(--ag-font-display, monospace);
                font-size: 12px;
                color: #ffd479; opacity: 0; transition: opacity .12s;
            }
            #drift-speed .dh-boost.on { opacity: 1; }
            /* Score — top center */
            #drift-score {
                top: calc(var(--ag-side-top) + 46px); right: 16px;   /* clear of the objectives, top centre */
                padding: var(--s-1, 8px) var(--s-2, 16px); text-align: center; min-width: 140px;
            }
            #drift-score .ds-label {
                font-family: var(--ag-font-display, monospace);
                font-size: 12px;
                color: var(--c-text-dim, #5a5f7a);
            }
            #drift-score .ds-val { font-size: 22px; font-weight: 700; color: var(--c-text, #e2e4ed); font-variant-numeric: tabular-nums; }
            #drift-score .ds-best { font-size: 12px; color: var(--c-text-dim, #5a5f7a); margin-top: 1px; }
            #drift-score .ds-combo {
                display: inline-block; margin-top: 4px; padding: 1px 10px; border-radius: 10px;
                font-family: var(--ag-font-display, monospace); font-size: 12px; font-weight: 700;
                color: var(--c-bg, #0e0f11); background: #ffd479;
                opacity: 0; transform: scale(.85); transition: opacity .12s, transform .12s;
            }
            #drift-score.drifting .ds-combo { opacity: 1; transform: scale(1); }
            @media (max-width: 760px) {
                #drift-score { top: var(--ag-side-top); right: 12px; padding: 4px 12px; min-width: 0; display: flex; align-items: center; gap: 8px; min-height: 36px; }
                #drift-score .ds-label, #drift-score .ds-best { display: none; }
                #drift-score .ds-combo { margin-top: 0; }
                #drift-speed { bottom: 190px; }
            }
            #drift-score.drifting { box-shadow: 0 0 0 1px rgba(255,212,121,.3), 0 0 20px rgba(255,212,121,.12); }
        `;
        document.head.appendChild(s);
    }

    _buildDOM() {
        if (document.getElementById('drift-hud')) { this.root = document.getElementById('drift-hud'); return; }
        const root = document.createElement('div');
        root.id = 'drift-hud';
        root.innerHTML = `
            <div id="drift-score" class="dh-card">
                <div class="ds-label">Drift Score</div>
                <div class="ds-val">0</div>
                <div class="ds-best">Best: 0</div>
                <div class="ds-combo">x1</div>
            </div>
            <div id="drift-speed" class="dh-card">
                <div class="dh-num">0</div>
                <div class="dh-unit">KM / H</div>
                <div class="dh-bar"><div class="dh-fill"></div></div>
                <div class="dh-boost">⚡ BOOST</div>
            </div>
        `;
        document.body.appendChild(root);
        this.root = root;
        this.scoreCard = root.querySelector('#drift-score');
        this.scoreVal = root.querySelector('.ds-val');
        this.bestVal = root.querySelector('.ds-best');
        this.numEl = root.querySelector('.dh-num');
        this.fillEl = root.querySelector('.dh-fill');
        this.boostEl = root.querySelector('.dh-boost');
        this.bestVal.textContent = `Best: ${this._best}`;
    }

    _applyMode() {
        const on = this._isDrift();
        this.root.classList.toggle('on', on);
        if (!on) {
            // Bank the run's best when leaving drift.
            if (this._score > this._best) { this._best = this._score; this._saveBest(); }
            this._score = 0; this._combo = 0;
            this.bestVal.textContent = `Best: ${Math.floor(this._best)}`;
        }
    }

    _loop() {
        const now = performance.now();
        let dt = (now - this._last) / 1000;
        this._last = now;
        if (dt > 0.1) dt = 0.1;

        if (this._isDrift()) this._tick(dt);

        this._raf = requestAnimationFrame(this._loop);
    }

    _tick(dt) {
        const g = window.game;
        if (!g || g.constructor.name !== 'DriftGame') return;
        const speed = Math.abs(g.speed || 0);
        const maxS = (g.maxForwardSpeed || 420) * 1.3;
        const steer = (g.input && g.input.getAxisInput) ? Math.abs(g.input.getAxisInput().x) : 0;
        const boost = !!(g.input && g.input.getRun && g.input.getRun());

        // Speedometer (scale raw units to a punchier "km/h" readout).
        this.numEl.textContent = Math.round(speed * 0.5);
        this.fillEl.style.width = `${Math.min(100, (speed / maxS) * 100)}%`;
        this.boostEl.classList.toggle('on', boost && speed > 5);

        // Drift detection: fast + turning hard.
        const drifting = speed > 120 && steer > 0.35;
        if (drifting) {
            this._driftT += dt;
            this._combo = 1 + Math.floor(this._driftT / 1.2);
            this._score += speed * steer * dt * 0.6 * this._combo;
        } else {
            this._driftT = 0;
            this._combo = 0;
        }
        this.scoreCard.classList.toggle('drifting', drifting);
        this.scoreVal.textContent = Math.floor(this._score);
        if (this._combo > 1) this.scoreCard.querySelector('.ds-combo').textContent = `x${this._combo}`;
        if (this._score > this._best) {
            this._best = this._score;
            this.bestVal.textContent = `Best: ${Math.floor(this._best)}`;
        }
    }

    dispose() {
        if (this._raf) cancelAnimationFrame(this._raf);
        window.removeEventListener('antigravity-game-change', this._onMode);
        if (this._score > this._best) { this._best = this._score; this._saveBest(); }
        if (this.root && this.root.parentNode) this.root.parentNode.removeChild(this.root);
    }
}

if (typeof window !== 'undefined') {
    window.DriftHUD = DriftHUD;
    window.addEventListener('load', () => {
        const p = window.location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/index';
        if (p.endsWith('/index') || p === '') {
            if (!window.__driftHUD) window.__driftHUD = new DriftHUD();
        }
    });
}
