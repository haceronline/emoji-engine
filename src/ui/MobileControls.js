// src/ui/MobileControls.js
// Fase 4 — World Depth: on-screen touch controls for phones/tablets.
//
// A left analog joystick drives movement (and drift throttle/steer), and a
// cluster of right-side action buttons map to the same physical keys the
// keyboard uses. Everything is driven through window.game.input
// (setVirtualMove / setVirtualKey), so no gameplay code needs to change.
//
// Shown automatically on touch devices or narrow screens. Camera look stays
// on canvas drag (p5 maps touch to mouse), so the joystick/buttons sit in the
// corners and leave the middle free.

class MobileControls {
    constructor() {
        this._mode = null;
        this._stick = { active: false, id: null, cx: 0, cy: 0, r: 56 };
        this._onMode = () => this._buildButtons();
        this._injectCSS();
        this._build();
        window.addEventListener('antigravity-game-change', this._onMode);
    }

    static shouldEnable() {
        if (typeof window !== 'undefined' && window.__forceMobile) return true;
        const touch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
        const small = window.innerWidth < 760;
        return touch || small;
    }

    _input() {
        return (window.game && window.game.input) ? window.game.input : null;
    }

    _injectCSS() {
        if (document.getElementById('mobile-controls-css')) return;
        const s = document.createElement('style');
        s.id = 'mobile-controls-css';
        s.textContent = `
            #mobile-controls { position: fixed; inset: 0; z-index: 1000; pointer-events: none; font-family: var(--ag-font, sans-serif); touch-action: none; }
            #mc-stick-base {
                position: absolute; bottom: 28px; left: 26px;
                width: 124px; height: 124px; border-radius: 50%;
                background: rgba(20,26,38,0.5); border: 1px solid rgba(120,150,190,0.35);
                pointer-events: auto; touch-action: none;
            }
            #mc-stick-thumb {
                position: absolute; width: 56px; height: 56px; border-radius: 50%;
                left: 34px; top: 34px;
                background: rgba(120,170,230,0.85); border: 1px solid #cfe0f5;
                box-shadow: 0 2px 10px rgba(0,0,0,.4);
                transition: transform .03s linear;
            }
            #mc-buttons { position: absolute; bottom: 30px; right: 24px; display: flex; flex-wrap: wrap-reverse; gap: 12px; width: 180px; justify-content: flex-end; pointer-events: none; }
            .mc-btn {
                pointer-events: auto; touch-action: none; user-select: none;
                width: 64px; height: 64px; border-radius: 50%;
                display: flex; flex-direction: column; align-items: center; justify-content: center;
                background: rgba(22,30,44,0.72); border: 1px solid rgba(120,150,190,0.4);
                color: #e7eef8; font-size: 11px; font-weight: 700; gap: 2px;
            }
            .mc-btn .mc-ico { font-size: 20px; line-height: 1; }
            .mc-btn.active { background: rgba(60,120,220,0.85); border-color: #cfe0f5; }
            .mc-btn.primary { width: 76px; height: 76px; }
        `;
        document.head.appendChild(s);
    }

    _build() {
        if (document.getElementById('mobile-controls')) { this.root = document.getElementById('mobile-controls'); return; }
        const root = document.createElement('div');
        root.id = 'mobile-controls';
        root.innerHTML = `
            <div id="mc-stick-base"><div id="mc-stick-thumb"></div></div>
            <div id="mc-buttons"></div>
        `;
        document.body.appendChild(root);
        this.root = root;
        this.base = root.querySelector('#mc-stick-base');
        this.thumb = root.querySelector('#mc-stick-thumb');
        this.btnHost = root.querySelector('#mc-buttons');

        this._bindStick();
        this._buildButtons();
    }

    // ── Joystick ────────────────────────────────────────────────────────────
    _bindStick() {
        const base = this.base;
        const start = (e) => {
            e.preventDefault();
            const rect = base.getBoundingClientRect();
            this._stick.cx = rect.left + rect.width / 2;
            this._stick.cy = rect.top + rect.height / 2;
            this._stick.active = true;
            this._moveStick(e);
        };
        const move = (e) => { if (this._stick.active) { e.preventDefault(); this._moveStick(e); } };
        const end = (e) => {
            if (!this._stick.active) return;
            this._stick.active = false;
            this.thumb.style.transform = 'translate(0px,0px)';
            const im = this._input();
            if (im && im.setVirtualMove) im.setVirtualMove(0, 0, false);
        };
        base.addEventListener('pointerdown', start);
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', end);
        window.addEventListener('pointercancel', end);
    }

    _moveStick(e) {
        const px = (e.clientX !== undefined) ? e.clientX : (e.touches && e.touches[0].clientX);
        const py = (e.clientY !== undefined) ? e.clientY : (e.touches && e.touches[0].clientY);
        let dx = px - this._stick.cx;
        let dy = py - this._stick.cy;
        const r = this._stick.r;
        const dist = Math.hypot(dx, dy);
        if (dist > r) { dx = dx / dist * r; dy = dy / dist * r; }
        this.thumb.style.transform = `translate(${dx}px,${dy}px)`;
        const im = this._input();
        if (im && im.setVirtualMove) im.setVirtualMove(dx / r, -dy / r, true); // up = forward
    }

    // ── Action buttons (mode-aware) ──────────────────────────────────────────
    // Each mode shows only the verbs that mode actually reads (mapped to the
    // same physical keys its game checks), so the cluster never advertises an
    // action the active game can't perform. Movement always lives on the stick.
    _actionDefs() {
        const mode = (typeof CONFIG !== 'undefined' && CONFIG.gameMode) ? CONFIG.gameMode : 'WALKER';
        const MAP = {
            WALKER: [
                { code: 'Space',     ico: '⤴',  label: 'Jump', primary: true },
                { code: 'KeyE',      ico: '✋',  label: 'Use' },
                { code: 'ShiftLeft', ico: '🏃', label: 'Run' },
                { code: 'KeyF',      ico: '🕺', label: 'Dance' }
            ],
            DRIFT: [
                { code: 'ShiftLeft', ico: '⚡', label: 'Boost', primary: true }
            ],
            PLATFORM: [
                { code: 'Space',     ico: '⤴',  label: 'Jump', primary: true },
                { code: 'ShiftLeft', ico: '🏃', label: 'Run' }
            ],
            STEALTH: [
                { code: 'KeyC',      ico: '🤫', label: 'Crouch', primary: true }
            ],
            RUNNER: [
                { code: 'Space',     ico: '⤴',  label: 'Jump', primary: true },
                { code: 'KeyC',      ico: '🛷', label: 'Slide' }
            ],
            GOLF: [
                { code: 'Space',     ico: '🏌️', label: 'Launch', primary: true },
                { code: 'ShiftLeft', ico: '💪', label: 'Power' },
                { code: 'KeyR',      ico: '↺',  label: 'Reset' }
            ],
            PUZZLE: [
                { code: 'KeyR',      ico: '↺',  label: 'Reset', primary: true }
            ],
            ARENA: []   // pure dodging — movement only
        };
        return MAP[mode] || MAP.WALKER;
    }

    _buildButtons() {
        if (!this.btnHost) return;
        const defs = this._actionDefs();
        this.btnHost.innerHTML = '';
        defs.forEach((d) => {
            const b = document.createElement('div');
            b.className = 'mc-btn' + (d.primary ? ' primary' : '');
            b.innerHTML = `<span class="mc-ico">${d.ico}</span><span>${d.label}</span>`;
            const press = (on) => {
                b.classList.toggle('active', on);
                const im = this._input();
                if (im && im.setVirtualKey) im.setVirtualKey(d.code, on);
            };
            b.addEventListener('pointerdown', (e) => { e.preventDefault(); press(true); });
            b.addEventListener('pointerup', (e) => { e.preventDefault(); press(false); });
            b.addEventListener('pointercancel', () => press(false));
            b.addEventListener('pointerleave', () => press(false));
            this.btnHost.appendChild(b);
        });
    }

    dispose() {
        window.removeEventListener('antigravity-game-change', this._onMode);
        if (this.root && this.root.parentNode) this.root.parentNode.removeChild(this.root);
    }
}

if (typeof window !== 'undefined') {
    window.MobileControls = MobileControls;
    window.addEventListener('load', () => {
        const p = window.location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/index';
        if ((p.endsWith('/index') || p === '') && MobileControls.shouldEnable()) {
            if (!window.__mobileControls) window.__mobileControls = new MobileControls();
        }
    });
}
