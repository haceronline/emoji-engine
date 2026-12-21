// src/ui/PlayTutorial.js
// Fase 2 — Game Loop: first-run onboarding overlay for the PLAY page.
//
// Shows a short, friendly explainer the first time a player opens PLAY:
// the goal (reach the glowing objectives), the controls, and the fact that
// every map/model/animation is editable in the studios. A "Don't show again"
// toggle persists the dismissal in CONFIG.settings (falls back to localStorage).
//
// Re-openable any time via window.__playTutorial.show() (wired to a small
// "?" affordance by the HUD/NavBar if desired).

class PlayTutorial {
    constructor() {
        this._injectCSS();
        this._buildDOM();
        if (!this._seen()) this.show();
    }

    _seenFlag() {
        if (typeof CONFIG !== 'undefined' && CONFIG.settings) {
            return CONFIG.settings.tutorialSeen;
        }
        return null;
    }

    _seen() {
        const flag = this._seenFlag();
        if (flag !== null && flag !== undefined) return !!flag;
        // Fallback to localStorage if settings doesn't carry the flag.
        try { return localStorage.getItem('ag_tutorial_seen') === '1'; } catch (e) { return false; }
    }

    _markSeen() {
        try {
            if (typeof CONFIG !== 'undefined' && CONFIG.settings) {
                CONFIG.settings.tutorialSeen = true;
                if (typeof CONFIG.save === 'function') CONFIG.save();
            }
            localStorage.setItem('ag_tutorial_seen', '1');
        } catch (e) { /* storage unavailable */ }
    }

    _injectCSS() {
        if (document.getElementById('play-tutorial-css')) return;
        const style = document.createElement('style');
        style.id = 'play-tutorial-css';
        style.textContent = `
            #ag-tutorial {
                position: fixed; inset: 0; z-index: 1300;
                display: none; align-items: center; justify-content: center;
                background: rgba(8, 10, 14, 0.65); backdrop-filter: blur(5px);
                font-family: var(--ag-font, sans-serif);
            }
            #ag-tutorial.show { display: flex; }
            #ag-tutorial .tut-card {
                width: min(460px, 90vw);
                background: var(--c-surface, #161820);
                border: 1px solid var(--c-border, #252830);
                border-radius: var(--radius, 6px);
                box-shadow: 0 32px 80px rgba(0,0,0,0.6);
                padding: var(--s-3, 24px) var(--s-3, 24px) var(--s-2, 16px);
                color: var(--c-text, #e2e4ed);
                animation: tut-in .25s cubic-bezier(.2,.9,.3,1.1);
            }
            @keyframes tut-in { from { transform: translateY(8px); opacity:0; } to { transform: translateY(0); opacity:1; } }
            #ag-tutorial .tut-kicker {
                font-family: var(--ag-font-display, monospace);
                font-size: 9px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase;
                color: var(--c-accent, #5b7cfa);
            }
            #ag-tutorial h2 {
                margin: var(--s-1, 8px) 0 var(--s-2, 16px);
                font-size: 20px; font-weight: 700; color: var(--c-text, #e2e4ed);
            }
            #ag-tutorial .tut-steps { display: flex; flex-direction: column; gap: 10px; margin-bottom: var(--s-2, 16px); }
            #ag-tutorial .tut-step { display: flex; gap: 12px; align-items: flex-start; }
            #ag-tutorial .tut-ico {
                flex: 0 0 auto; width: 32px; height: 32px; border-radius: var(--radius, 6px);
                display: flex; align-items: center; justify-content: center; font-size: 16px;
                background: var(--c-surface-2, #1c1e27); border: 1px solid var(--c-border, #252830);
            }
            #ag-tutorial .tut-step > div > b { display: block; font-size: 13px; font-weight: 600; color: var(--c-text, #e2e4ed); margin-bottom: 2px; }
            #ag-tutorial .tut-step span { font-size: 12px; color: var(--c-text-dim, #5a5f7a); line-height: 1.5; }
            #ag-tutorial .tut-step span b { display: inline; color: var(--c-text, #e2e4ed); font-weight: 600; }
            #ag-tutorial .tut-foot {
                display: flex; align-items: center; justify-content: space-between; gap: 12px;
                padding-top: var(--s-2, 16px); border-top: 1px solid var(--c-border, #252830);
                margin-top: var(--s-1, 8px);
            }
            #ag-tutorial .tut-dont { display: flex; align-items: center; gap: 7px; font-size: 11px; color: var(--c-text-dim, #5a5f7a); cursor: pointer; user-select: none; }
            #ag-tutorial .tut-dont input { accent-color: var(--c-accent, #5b7cfa); width: 14px; height: 14px; }
            #ag-tutorial .tut-start {
                padding: 10px var(--s-3, 24px);
                border-radius: var(--radius, 6px); border: none; cursor: pointer;
                background: var(--c-accent, #5b7cfa); color: #fff;
                font-size: 12px; font-weight: 700; font-family: var(--ag-font, sans-serif);
                transition: filter .15s, transform .05s;
            }
            #ag-tutorial .tut-start:hover { filter: brightness(1.12); }
            #ag-tutorial .tut-start:active { transform: translateY(1px); }
        `;
        document.head.appendChild(style);
    }

    _buildDOM() {
        if (document.getElementById('ag-tutorial')) { this.root = document.getElementById('ag-tutorial'); return; }
        const root = document.createElement('div');
        root.id = 'ag-tutorial';
        root.innerHTML = `
            <div class="tut-card">
                <div class="tut-kicker">Welcome to ProceduralEngine</div>
                <h2>How to play 🎮</h2>
                <div class="tut-steps">
                    <div class="tut-step">
                        <div class="tut-ico">🎯</div>
                        <div><b>Reach the objectives</b><span>Walk into the glowing ⎈ markers. Clear them all to complete the level.</span></div>
                    </div>
                    <div class="tut-step">
                        <div class="tut-ico">⌨️</div>
                        <div><b>Move around</b><span><b>WASD</b> to move, <b>Shift</b> to run, <b>Space</b> to jump, drag to look. In Drift mode: <b>W/S</b> throttle, <b>A/D</b> steer.</span></div>
                    </div>
                    <div class="tut-step">
                        <div class="tut-ico">🛠️</div>
                        <div><b>Build everything</b><span>Edit maps, models, animations and characters in the <b>MAPS · MODELS · MOVES · CUSTOMS</b> studios, then come back here to play.</span></div>
                    </div>
                    <div class="tut-step">
                        <div class="tut-ico">🗺️</div>
                        <div><b>Pick a map</b><span>Use the <b>Maps</b> list on the left to load a prebuilt starter scene anytime.</span></div>
                    </div>
                </div>
                <div class="tut-foot">
                    <label class="tut-dont"><input type="checkbox" class="tut-dont-cb" checked> Don't show this again</label>
                    <button class="tut-start">Let's go →</button>
                </div>
            </div>
        `;
        document.body.appendChild(root);
        this.root = root;
        this.dontCb = root.querySelector('.tut-dont-cb');
        root.querySelector('.tut-start').onclick = () => this._dismiss();
        root.addEventListener('click', (e) => { if (e.target === root) this._dismiss(); });
    }

    show() { this.root.classList.add('show'); }

    _dismiss() {
        if (this.dontCb && this.dontCb.checked) this._markSeen();
        this.root.classList.remove('show');
    }

    dispose() {
        if (this.root && this.root.parentNode) this.root.parentNode.removeChild(this.root);
    }
}

if (typeof window !== 'undefined') {
    window.PlayTutorial = PlayTutorial;

    window.addEventListener('load', () => {
        const p = window.location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/index';
        if (p.endsWith('/index') || p === '') {
            if (!window.__playTutorial) window.__playTutorial = new PlayTutorial();
        }
    });
}
