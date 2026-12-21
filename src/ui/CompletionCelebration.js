// src/ui/CompletionCelebration.js
// Fase 2 — Game Loop: "Level Complete" celebration for the PLAY page.
//
// Listens for the 'antigravity-level-complete' event emitted by the active
// game when every objective on the map is captured. Shows a confetti burst,
// a stats card, and two actions: Replay (reset objectives) or Edit Map
// (jump to MAPS). It also records the completed map in persistent progress
// so the map selector can show a ✓.
//
// Self-contained: injects CSS, mounts DOM lazily, runs a short confetti rAF.
// Honors CONFIG.settings.reduceMotion (skips confetti animation).

class CompletionCelebration {
    constructor() {
        this._onLevelComplete = this._onLevelComplete.bind(this);
        this._confettiRaf = null;
        this._confetti = [];
        this._injectCSS();
        this._buildDOM();
        window.addEventListener('antigravity-level-complete', this._onLevelComplete);
    }

    _reduceMotion() {
        return !!(typeof CONFIG !== 'undefined' && CONFIG.settings && CONFIG.settings.reduceMotion);
    }

    _injectCSS() {
        if (document.getElementById('completion-celebration-css')) return;
        const style = document.createElement('style');
        style.id = 'completion-celebration-css';
        style.textContent = `
            #ag-celebrate {
                position: fixed; inset: 0; z-index: 1200;
                display: none; align-items: center; justify-content: center;
                font-family: var(--ag-font, sans-serif);
                background: rgba(8, 10, 14, 0.6); backdrop-filter: blur(5px);
            }
            #ag-celebrate.show { display: flex; }
            #ag-celebrate-confetti { position: absolute; inset: 0; pointer-events: none; }
            #ag-celebrate .cc-card {
                position: relative; width: min(400px, 88vw);
                background: var(--c-surface, #161820);
                border: 1px solid var(--c-border, #252830);
                border-radius: var(--radius, 6px);
                box-shadow: 0 32px 80px rgba(0,0,0,0.6);
                padding: var(--s-4, 32px) var(--s-3, 24px) var(--s-3, 24px);
                text-align: center; color: var(--c-text, #e2e4ed);
                animation: cc-in .3s cubic-bezier(.2,.9,.3,1.1);
            }
            @keyframes cc-in { from { transform: translateY(12px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
            #ag-celebrate .cc-emoji { font-size: 44px; line-height: 1; }
            #ag-celebrate .cc-title {
                font-family: var(--ag-font-display, monospace);
                font-size: 13px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase;
                margin: var(--s-2, 16px) 0 var(--s-1, 8px);
                color: var(--c-text, #e2e4ed);
            }
            #ag-celebrate .cc-sub { font-size: 12px; color: var(--c-text-dim, #5a5f7a); margin-bottom: var(--s-2, 16px); }
            #ag-celebrate .cc-stats {
                display: flex; justify-content: center; gap: var(--s-4, 32px);
                padding: var(--s-2, 16px) 0; margin-bottom: var(--s-2, 16px);
                border-top: 1px solid var(--c-border, #252830);
                border-bottom: 1px solid var(--c-border, #252830);
            }
            #ag-celebrate .cc-stat { display: flex; flex-direction: column; gap: 4px; }
            #ag-celebrate .cc-stat b { font-size: 24px; font-weight: 700; color: var(--c-text, #e2e4ed); font-variant-numeric: tabular-nums; }
            #ag-celebrate .cc-stat span {
                font-family: var(--ag-font-display, monospace);
                font-size: 9px; letter-spacing: .1em; color: var(--c-text-dim, #5a5f7a); text-transform: uppercase;
            }
            #ag-celebrate .cc-actions { display: flex; gap: var(--s-1, 8px); }
            #ag-celebrate .cc-btn {
                flex: 1; padding: 10px 12px; border-radius: var(--radius, 6px); cursor: pointer;
                font-size: 12px; font-weight: 600; font-family: var(--ag-font, sans-serif);
                border: 1px solid var(--c-border, #252830);
                background: var(--c-surface-2, #1c1e27); color: var(--c-text, #e2e4ed);
                transition: background .15s, transform .05s;
            }
            #ag-celebrate .cc-btn:hover { background: var(--c-border, #252830); }
            #ag-celebrate .cc-btn:active { transform: translateY(1px); }
            #ag-celebrate .cc-btn.primary {
                background: var(--c-accent, #5b7cfa); border-color: var(--c-accent, #5b7cfa); color: #fff;
            }
            #ag-celebrate .cc-btn.primary:hover { filter: brightness(1.1); }
            #ag-celebrate .cc-close {
                position: absolute; top: var(--s-1, 8px); right: var(--s-1, 8px); cursor: pointer;
                color: var(--c-text-dim, #5a5f7a); font-size: 16px; line-height: 1;
                border: none; background: none; width: 28px; height: 28px;
                border-radius: var(--radius, 6px); display: flex; align-items: center; justify-content: center;
                transition: background .1s, color .1s;
            }
            #ag-celebrate .cc-close:hover { background: var(--c-surface-2, #1c1e27); color: var(--c-text, #e2e4ed); }
        `;
        document.head.appendChild(style);
    }

    _buildDOM() {
        if (document.getElementById('ag-celebrate')) {
            this.root = document.getElementById('ag-celebrate');
            return;
        }
        const root = document.createElement('div');
        root.id = 'ag-celebrate';
        root.innerHTML = `
            <canvas id="ag-celebrate-confetti"></canvas>
            <div class="cc-card">
                <button class="cc-close" title="Close">✕</button>
                <div class="cc-emoji">🏆</div>
                <div class="cc-title">Level Complete!</div>
                <div class="cc-sub"></div>
                <div class="cc-stats">
                    <div class="cc-stat cc-stat-objectives"><b class="cc-objectives">0</b><span class="cc-objectives-label">Objectives</span></div>
                    <div class="cc-stat cc-stat-gems" style="display:none"><b class="cc-gems">0</b><span>Gems</span></div>
                    <div class="cc-stat cc-stat-best" style="display:none"><b class="cc-best">0</b><span>Best</span></div>
                    <div class="cc-stat"><b class="cc-time">0:00</b><span>Time</span></div>
                </div>
                <div class="cc-actions">
                    <button class="cc-btn cc-replay">↺ Replay</button>
                    <button class="cc-btn primary cc-edit">✎ Edit Map</button>
                </div>
            </div>
        `;
        document.body.appendChild(root);
        this.root = root;
        this.canvas = root.querySelector('#ag-celebrate-confetti');
        this.subEl = root.querySelector('.cc-sub');
        this.objEl = root.querySelector('.cc-objectives');
        this.objLabelEl = root.querySelector('.cc-objectives-label');
        this.objStatEl = root.querySelector('.cc-stat-objectives');
        this.gemsStatEl = root.querySelector('.cc-stat-gems');
        this.gemsEl = root.querySelector('.cc-gems');
        this.bestStatEl = root.querySelector('.cc-stat-best');
        this.bestEl = root.querySelector('.cc-best');
        this.timeEl = root.querySelector('.cc-time');

        root.querySelector('.cc-close').onclick = () => this.hide();
        root.querySelector('.cc-replay').onclick = () => this._replay();
        root.querySelector('.cc-edit').onclick = () => this._editMap();

        // Click backdrop (but not card) to dismiss.
        root.addEventListener('click', (e) => { if (e.target === root) this.hide(); });
    }

    _onLevelComplete(e) {
        const detail = (e && e.detail) ? e.detail : {};
        const g = window.game;
        const total = detail.total || (g && g.objectiveStatus ? g.objectiveStatus.total : 0);

        // Record progress for the map selector (✓ marker).
        try {
            if (detail.mapId) AGProgress.markComplete(detail.mode || 'WALKER', detail.mapId);
        } catch (err) { /* AGProgress optional */ }

        this.subEl.textContent = (detail.mode === 'DRIFT')
            ? 'You cleared the circuit objectives.'
            : 'You reached every objective on the map.';

        // GOLF's meaningful stat is strokes (par), not a 1/1 objective count —
        // swap the primary stat for it when the event carries that data.
        const isGolf = (detail.mode === 'GOLF' && typeof detail.strokes === 'number');
        if (isGolf) {
            this.objLabelEl.textContent = 'Strokes';
            this.objEl.textContent = String(detail.strokes);
            if (typeof detail.best === 'number' && detail.best < 99) {
                this.bestEl.textContent = String(detail.best);
                this.bestStatEl.style.display = '';
            } else {
                this.bestStatEl.style.display = 'none';
            }
        } else {
            this.objLabelEl.textContent = 'Objectives';
            this.objEl.textContent = `${total}/${total}`;
            this.bestStatEl.style.display = 'none';
        }

        // Surface collectibles gathered along the way (WALKER/PLATFORM/STEALTH
        // all track these) — previously tracked live in the HUD but silently
        // dropped from the completion summary.
        const gems = (g && g.collectibleStatus) ? g.collectibleStatus : null;
        if (gems && gems.total > 0) {
            this.gemsEl.textContent = `${gems.collected}/${gems.total}`;
            this.gemsStatEl.style.display = '';
        } else {
            this.gemsStatEl.style.display = 'none';
        }

        this.timeEl.textContent = this._sessionTime();

        this.show();
    }

    _sessionTime() {
        // Lightweight: seconds since the page (level) loaded.
        const secs = Math.max(0, Math.floor((typeof millis === 'function' ? millis() : performance.now()) / 1000));
        const m = Math.floor(secs / 60);
        const s = secs % 60;
        return `${m}:${String(s).padStart(2, '0')}`;
    }

    show() {
        this.root.classList.add('show');
        if (!this._reduceMotion()) this._startConfetti();
    }

    hide() {
        this.root.classList.remove('show');
        this._stopConfetti();
    }

    _replay() {
        const g = window.game;
        if (g && g.environment && g.environment._objectives) {
            g.environment._objectives.forEach(o => { if (o.metadata) o.metadata.completed = false; });
            if (g.objectiveStatus) { g.objectiveStatus.completed = 0; g.objectiveStatus.done = false; }
            g.environment.saveMap();
            if (typeof g.resetFromMap === 'function') g.resetFromMap();
        }
        this.hide();
    }

    _editMap() {
        window.location.href = 'map_studio.html';
    }

    // ── Confetti ────────────────────────────────────────────────────────────
    _startConfetti() {
        const cvs = this.canvas;
        const resize = () => { cvs.width = window.innerWidth; cvs.height = window.innerHeight; };
        resize();
        this._confettiResize = resize;
        window.addEventListener('resize', resize);

        const colors = ['#7dffb0', '#4af', '#ffd479', '#ff7d9a', '#9b8bff', '#6dffa6'];
        this._confetti = [];
        const N = 140;
        for (let i = 0; i < N; i++) {
            this._confetti.push({
                x: Math.random() * cvs.width,
                y: -20 - Math.random() * cvs.height * 0.5,
                vx: (Math.random() - 0.5) * 2.2,
                vy: 2 + Math.random() * 3.5,
                size: 5 + Math.random() * 7,
                rot: Math.random() * Math.PI,
                vr: (Math.random() - 0.5) * 0.3,
                color: colors[Math.floor(Math.random() * colors.length)]
            });
        }
        this._confettiStart = performance.now();

        const ctx = cvs.getContext('2d');
        const tick = () => {
            const elapsed = performance.now() - this._confettiStart;
            ctx.clearRect(0, 0, cvs.width, cvs.height);
            this._confetti.forEach(p => {
                p.x += p.vx; p.y += p.vy; p.rot += p.vr;
                p.vy += 0.03; // gravity
                ctx.save();
                ctx.translate(p.x, p.y);
                ctx.rotate(p.rot);
                ctx.fillStyle = p.color;
                ctx.globalAlpha = elapsed > 2600 ? Math.max(0, 1 - (elapsed - 2600) / 900) : 1;
                ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.5);
                ctx.restore();
            });
            if (elapsed < 3600 && this.root.classList.contains('show')) {
                this._confettiRaf = requestAnimationFrame(tick);
            } else {
                ctx.clearRect(0, 0, cvs.width, cvs.height);
            }
        };
        this._confettiRaf = requestAnimationFrame(tick);
    }

    _stopConfetti() {
        if (this._confettiRaf) cancelAnimationFrame(this._confettiRaf);
        this._confettiRaf = null;
        if (this._confettiResize) {
            window.removeEventListener('resize', this._confettiResize);
            this._confettiResize = null;
        }
        if (this.canvas) {
            const ctx = this.canvas.getContext('2d');
            ctx && ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        }
    }

    dispose() {
        window.removeEventListener('antigravity-level-complete', this._onLevelComplete);
        this._stopConfetti();
        if (this.root && this.root.parentNode) this.root.parentNode.removeChild(this.root);
    }
}

if (typeof window !== 'undefined') {
    window.CompletionCelebration = CompletionCelebration;

    // Auto-init on the PLAY page only.
    window.addEventListener('load', () => {
        const p = window.location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/index';
        if (p.endsWith('/index') || p === '') {
            if (!window.__celebration) window.__celebration = new CompletionCelebration();
        }
    });
}
