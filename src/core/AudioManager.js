// src/core/AudioManager.js
// Fase 4 — World Depth: lightweight procedural audio.
//
// Zero assets: every sound is synthesized with the Web Audio API (oscillators
// + gain envelopes), so there are no files to ship and no build step. The
// AudioContext is created lazily on the first user gesture (browsers block
// audio until then) and the whole thing no-ops gracefully if Web Audio is
// unavailable or the player muted it (CONFIG.settings.muted).
//
// Usage:
//   AGAudio.play('collect');        // one-shot SFX by name
//   AGAudio.startEngine() / .stopEngine() / .setEngine(0..1)  // drift loop
//
// It also auto-wires to gameplay events: objective-complete and
// level-complete fire their SFX without any call site needing to know.

(function () {
    'use strict';

    const SFX = {
        // name: (ctx, t, master) => schedule nodes
        ui:        { notes: [[660, 0, 0.05]], type: 'triangle', gain: 0.18 },
        collect:   { notes: [[740, 0, 0.06], [988, 0.06, 0.10]], type: 'triangle', gain: 0.22 },
        objective: { notes: [[659, 0, 0.08], [988, 0.08, 0.14]], type: 'sine', gain: 0.25 },
        jump:      { notes: [[330, 0, 0.05], [560, 0.05, 0.08]], type: 'square', gain: 0.12 },
        land:      { notes: [[180, 0, 0.07]], type: 'sine', gain: 0.16 },
        hit:       { notes: [[150, 0, 0.08], [90, 0.05, 0.14]], type: 'sawtooth', gain: 0.18 },
        dash:      { notes: [[260, 0, 0.04], [520, 0.03, 0.05], [390, 0.07, 0.06]], type: 'triangle', gain: 0.16 },
        spring:    { notes: [[260, 0, 0.05], [520, 0.05, 0.06], [780, 0.10, 0.12]], type: 'triangle', gain: 0.18 },
        push:      { notes: [[120, 0, 0.09]], type: 'triangle', gain: 0.22 },
        step:      { notes: [[200, 0, 0.03]], type: 'sine', gain: 0.07 },
        swing:     { notes: [[420, 0, 0.03], [880, 0.02, 0.04]], type: 'square', gain: 0.10 },
        splash:    { notes: [[300, 0, 0.06], [220, 0.05, 0.08], [160, 0.12, 0.14]], type: 'sine', gain: 0.22 },
        alert:     { notes: [[880, 0, 0.07], [880, 0.12, 0.07]], type: 'square', gain: 0.10 },
        tick:      { notes: [[1200, 0, 0.03]], type: 'sine', gain: 0.10 },
        // Ascending victory arpeggio.
        victory:   { notes: [[523, 0, 0.12], [659, 0.12, 0.12], [784, 0.24, 0.12], [1047, 0.36, 0.30]], type: 'triangle', gain: 0.28 },
        deny:      { notes: [[220, 0, 0.10], [180, 0.10, 0.14]], type: 'sawtooth', gain: 0.16 }
    };

    const AGAudio = {
        ctx: null,
        master: null,
        _engine: null,
        _ready: false,

        muted() {
            return !!(typeof CONFIG !== 'undefined' && CONFIG.settings && CONFIG.settings.muted);
        },

        setMuted(m) {
            if (typeof CONFIG !== 'undefined' && CONFIG.settings) {
                CONFIG.settings.muted = !!m;
                if (typeof CONFIG.save === 'function') CONFIG.save();
            }
            if (this.master && this.ctx) {
                this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.02);
            }
            if (m) this.stopEngine();
        },

        // Lazy init — must be triggered by a user gesture.
        init() {
            if (this._ready) return true;
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return false;
            try {
                this.ctx = new AC();
                this.master = this.ctx.createGain();
                this.master.gain.value = this.muted() ? 0 : 0.9;
                this.master.connect(this.ctx.destination);
                this._ready = true;
            } catch (e) {
                return false;
            }
            return true;
        },

        _resume() {
            if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
        },

        play(name) {
            if (this.muted()) return;
            if (!this._ready && !this.init()) return;
            this._resume();
            const def = SFX[name];
            if (!def) return;
            const t0 = this.ctx.currentTime;
            def.notes.forEach(([freq, start, dur]) => {
                const osc = this.ctx.createOscillator();
                const g = this.ctx.createGain();
                osc.type = def.type || 'sine';
                osc.frequency.value = freq;
                const peak = def.gain || 0.2;
                // Quick attack, exponential-ish decay via linear ramps.
                g.gain.setValueAtTime(0.0001, t0 + start);
                g.gain.linearRampToValueAtTime(peak, t0 + start + 0.008);
                g.gain.linearRampToValueAtTime(0.0001, t0 + start + dur);
                osc.connect(g);
                g.connect(this.master);
                osc.start(t0 + start);
                osc.stop(t0 + start + dur + 0.02);
            });
        },

        // ── Drift engine loop ───────────────────────────────────────────────
        startEngine() {
            if (this.muted()) return;
            if (!this._ready && !this.init()) return;
            this._resume();
            if (this._engine) return;
            const osc = this.ctx.createOscillator();
            const sub = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            osc.type = 'sawtooth'; sub.type = 'square';
            osc.frequency.value = 70; sub.frequency.value = 35;
            g.gain.value = 0.0;
            osc.connect(g); sub.connect(g); g.connect(this.master);
            osc.start(); sub.start();
            this._engine = { osc, sub, g };
        },

        setEngine(throttle01) {
            if (!this._engine || !this.ctx) return;
            const t = Math.max(0, Math.min(1, throttle01 || 0));
            const base = 70 + t * 180;
            const now = this.ctx.currentTime;
            this._engine.osc.frequency.setTargetAtTime(base, now, 0.08);
            this._engine.sub.frequency.setTargetAtTime(base * 0.5, now, 0.08);
            this._engine.g.gain.setTargetAtTime(0.04 + t * 0.10, now, 0.08);
        },

        stopEngine() {
            if (!this._engine) return;
            try {
                this._engine.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
                const e = this._engine;
                setTimeout(() => { try { e.osc.stop(); e.sub.stop(); } catch (x) {} }, 200);
            } catch (x) {}
            this._engine = null;
        },

        // ── Auto-wiring ─────────────────────────────────────────────────────
        _wire() {
            // Unlock on first gesture.
            const unlock = () => { this.init(); this._resume(); };
            ['pointerdown', 'keydown', 'touchstart'].forEach(ev =>
                window.addEventListener(ev, unlock, { once: false, passive: true }));

            window.addEventListener('antigravity-objective-complete', () => this.play('objective'));
            window.addEventListener('antigravity-level-complete', () => this.play('victory'));

            // React to the Settings mute toggle (CONFIG already saved by the panel).
            window.addEventListener('antigravity-settings-change', (e) => {
                if (e && e.detail && e.detail.key === 'muted') {
                    const m = !!e.detail.value;
                    if (this.master && this.ctx) {
                        this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.02);
                    }
                    if (m) this.stopEngine();
                }
            });
        }
    };

    if (typeof window !== 'undefined') {
        window.AGAudio = AGAudio;
        AGAudio._wire();
    }
})();
