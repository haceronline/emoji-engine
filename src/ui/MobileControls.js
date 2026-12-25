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
        window.addEventListener('ag-round-ready', this._onMode);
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
            #mobile-controls { position: fixed; inset: 0; z-index: 930; pointer-events: none; font-family: var(--ag-font, sans-serif); touch-action: none; }
            body.has-pad canvas { touch-action: none; }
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
            .mc-btn .mc-ico { font-size: 28px; line-height: 1; }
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
        document.body.classList.add('has-pad');
        // For p5 any finger is the mouse button, and with the button down the camera waits.
        ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach((n) => root.addEventListener(n, (e) => e.stopPropagation(), { passive: true }));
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
            if (this._stick.active) return;
            const rect = base.getBoundingClientRect();
            this._stick.cx = rect.left + rect.width / 2;
            this._stick.cy = rect.top + rect.height / 2;
            this._stick.active = true;
            this._stick.id = e.pointerId;
            this._moveStick(e);
        };
        const move = (e) => { if (this._stick.active && e.pointerId === this._stick.id) { e.preventDefault(); this._moveStick(e); } };
        const end = (e) => {
            if (!this._stick.active || e.pointerId !== this._stick.id) return;      // another finger: you keep running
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
        const def = GameRegistry.get(window.game && window.game.id || CONFIG.gameMode);
        return ((def && def.touch) || []).map(([code, ico, label], i) => ({ code, ico, label, primary: i === 0 }));
    }

    _buildButtons() {
        if (!this.btnHost) return;
        const defs = this._actionDefs();
        this.btnHost.innerHTML = '';
        if (this._lift) this._lift();
        const pads = new Map();
        defs.forEach((d) => {
            const b = document.createElement('div');
            b.className = 'mc-btn' + (d.primary ? ' primary' : '');
            b.innerHTML = `<span class="mc-ico">${d.ico}</span>`;
            b.dataset.code = d.code;
            b.setAttribute('role', 'button');
            b.setAttribute('aria-label', d.label);
            const press = (on) => {
                b.classList.toggle('active', on);
                const im = this._input();
                if (im && im.setVirtualKey) im.setVirtualKey(d.code, on);
            };
            pads.set(b, press);
            this.btnHost.appendChild(b);
        });
        this._bindButtons(pads);
    }

    // One finger can hold several: it presses 💨, rolls over to ⤴ and both stay down until it lifts.
    _bindButtons(pads) {
        const fingers = new Map(), held = (b) => [...fingers.values()].some((s) => s.has(b));
        const over = (e) => { const el = document.elementFromPoint(e.clientX, e.clientY); return el && el.closest && el.closest('.mc-btn'); };
        const add = (set, b) => { if (!b || set.has(b) || !pads.has(b)) return; const was = held(b); set.add(b); if (!was) pads.get(b)(true); };
        const lift = (id) => { const s = fingers.get(id); if (!s) return; fingers.delete(id); s.forEach((b) => { if (!held(b)) pads.get(b)(false); }); };
        const down = (e) => { const b = e.target.closest('.mc-btn'); if (!b) return; e.preventDefault(); if (b.hasPointerCapture && b.hasPointerCapture(e.pointerId)) b.releasePointerCapture(e.pointerId); const s = new Set(); fingers.set(e.pointerId, s); add(s, b); };
        const move = (e) => { const s = fingers.get(e.pointerId); if (s) add(s, over(e)); };
        const up = (e) => lift(e.pointerId);
        this.btnHost.addEventListener('pointerdown', down);
        window.addEventListener('pointermove', move);
        ['pointerup', 'pointercancel'].forEach((n) => window.addEventListener(n, up));
        this._lift = () => {
            [...fingers.keys()].forEach(lift);
            this.btnHost.removeEventListener('pointerdown', down);
            window.removeEventListener('pointermove', move);
            ['pointerup', 'pointercancel'].forEach((n) => window.removeEventListener(n, up));
        };
    }

    dispose() {
        if (this._lift) this._lift();
        document.body.classList.remove('has-pad');
        window.removeEventListener('ag-round-ready', this._onMode);
        if (this.root && this.root.parentNode) this.root.parentNode.removeChild(this.root);
    }
}

if (typeof window !== 'undefined') {
    window.MobileControls = MobileControls;
    window.addEventListener('load', () => {
        if (/^(play|cinematic)$/.test(document.documentElement.dataset.page) && MobileControls.shouldEnable()) {
            if (!window.__mobileControls) window.__mobileControls = new MobileControls();
        }
    });
}
