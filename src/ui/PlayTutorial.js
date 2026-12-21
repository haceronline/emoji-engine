// src/ui/PlayTutorial.js
// Fase 2 — Game Loop: first-run onboarding overlay for the PLAY page.
//
// First visit: what this is, the keys, and two ways in (play, or create your
// character). Remembered in CONFIG.settings.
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
            #ag-tutorial { position: fixed; inset: 0; z-index: 1300; display: none; align-items: flex-end; justify-content: flex-start;
                background: linear-gradient(to right, #08090ce6 0%, #08090c99 45%, #08090c1a 100%); }
            #ag-tutorial.show { display: flex; }
            #ag-tutorial .tut-card { width: min(520px, 100%); box-sizing: border-box; padding: 0 24px 64px 64px; color: var(--c-text); }
            #ag-tutorial h2 { margin: 24px 0 12px; font-size: clamp(34px, 5vw, 52px); font-weight: 600; line-height: 1.05; letter-spacing: -.035em; }
            #ag-tutorial p { margin: 0 0 24px; max-width: 42ch; font-size: 16px; line-height: 1.55; color: #d5d8df; }
            #ag-tutorial .tut-keys { display: flex; flex-wrap: wrap; gap: 8px 18px; margin-bottom: 28px; font-size: 13px; color: #d5d8df; }
            #ag-tutorial kbd { padding: 2px 7px; margin-right: 6px; border-radius: 6px; background: #ffffff24; font: inherit; font-weight: 600; color: #fff; }
            #ag-tutorial .tut-go { display: flex; flex-wrap: wrap; gap: 10px; }
            #ag-tutorial .tut-go .std-btn { min-height: 48px; padding: 0 22px; font-size: 15px; display: inline-flex; align-items: center; text-decoration: none; }
            #ag-tutorial .touch { display: none; }
            @media (pointer: coarse) { #ag-tutorial .keys { display: none !important; } #ag-tutorial .touch { display: block; } }
            @media (max-width: 760px) { #ag-tutorial { background: linear-gradient(to top, #08090cf2 30%, #08090c33 100%); } #ag-tutorial .tut-card { padding: 0 24px 40px; } }
        `;
        document.head.appendChild(style);
    }

    _buildDOM() {
        if (document.getElementById('ag-tutorial')) { this.root = document.getElementById('ag-tutorial'); return; }
        const root = document.createElement('div');
        root.id = 'ag-tutorial';
        root.setAttribute('role', 'dialog');
        root.setAttribute('aria-modal', 'true');
        root.innerHTML = `
            <div class="tut-card">
                <div class="tut-lang"></div>
                <h2>Play it. Then build it.</h2>
                <p>Eight small 3D games, and the tools they are made with. All in your browser.</p>
                <div class="tut-keys keys">
                    <span><kbd>WASD</kbd><span>to move</span></span><span><kbd>Shift</kbd><span>to run</span></span>
                    <span><kbd>Space</kbd><span>to jump</span></span><span>Drag to look around</span>
                </div>
                <div class="tut-keys touch">On a phone, use the stick and buttons on screen.</div>
                <div class="tut-go">
                    <button class="tut-start std-btn std-btn-primary">Start playing</button>
                    <a class="tut-me std-btn" href="customization.html">Create my character</a>
                </div>
            </div>
        `;
        document.body.appendChild(root);
        this.root = root;
        if (typeof AGI18n !== 'undefined') root.querySelector('.tut-lang').appendChild(AGI18n.createSwitch());
        root.querySelector('.tut-start').onclick = () => this._dismiss();
        root.querySelector('.tut-me').onclick = () => this._markSeen();
        root.addEventListener('click', (e) => { if (e.target === root) this._dismiss(); });
    }

    show() { this.root.classList.add('show'); }

    _dismiss() {
        this._markSeen();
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
