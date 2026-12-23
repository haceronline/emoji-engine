// src/caballo/Beat.js
// THE GAME TO WIN: make a hip hop beat, with your hooves, on a sampler as big as a street.
//
//   1  choose a pattern for the track    ‹ ›
//   2  record it: the notes come down four lanes, you step on the pad in time.
//      What you hit is what stays in the loop; what you miss is not there.
//   3  five tracks: 🥁 is yours, the other four are played by the horses you found in
//      the town (Crew.js). With the five, the whole crew plays, and you WIN THE GAME.
//
// The clock is the one of the sound card, so what you see and what you hear agree.
// Everything is made here, except the voices: those are the original botonazos.

(function () {
    'use strict';
    if (typeof GameRegistry === 'undefined' || typeof AGDemos === 'undefined' || !window.Crew) return;       // only PLAY has the games
    const { wrap, drum, hype, slowMo, kit, tone, hiss, says } = window.Caballo, B = window.Botonazos, GOLD = AGEdition.GOLD;
    const { sin, cos, max, min, abs, floor, round, random } = Math;

    const STEP = 60 / 90 / 4, LOOP = 32, TAKE = LOOP * 2, PASS = 0.6, REACH = 1.75, FAST = 760, EARLY = 0.135;      // 90 beats a minute, two bars
    const LANES = [165, 55, -55, -165], INK = ['#ff3d8b', '#19d3c5', '#ffc21a', '#8b5cff'], KEYS = [['KeyA', 'ArrowLeft'], ['KeyS', 'ArrowDown'], ['KeyD', 'ArrowUp'], ['KeyF', 'ArrowRight']];
    const SAVE = AGEdition.key('beat');

    // ── What each pad of each track sounds like: (ctx, out, when, lane) ─────
    const NOTE = (n) => 55 * Math.pow(2, n / 12);                                                            // n semitones over a low A
    const CHORDS = [[24, 27, 31, 34], [20, 24, 27, 31], [17, 24, 27, 32], [19, 23, 26, 29]];
    const voices = {}, VOICES = ['brom', 'orale', 'gallina', 'dame'];
    let mouth = null;
    const sample = (c, o, t, name) => {
        const b = voices[name];
        if (!b || !b.duration) { kit.horn(c, o, t); return; }
        if (mouth) try { mouth.stop(t); } catch (e) { /* it had ended */ }
        const s = mouth = c.createBufferSource(), g = c.createGain(), long = min(b.duration, 1.3);
        s.buffer = b; g.gain.setValueAtTime(0.95, t); g.gain.setValueAtTime(0.95, t + long - 0.08); g.gain.linearRampToValueAtTime(0, t + long); s.connect(g); g.connect(o); s.start(t, 0, long);
    };
    const listen = (c) => VOICES.forEach((n) => {
        if (voices[n]) return;
        voices[n] = {};
        fetch(`src/caballo/botonazos/${n}.mp3`).then((r) => r.arrayBuffer()).then((d) => c.decodeAudioData(d)).then((b) => {
            const d = b.getChannelData(0); let i = 0; while (i < d.length && abs(d[i]) < 0.03) i += 1;      // straight to the voice
            const cut = c.createBuffer(1, max(1, d.length - i), b.sampleRate); cut.copyToChannel(d.subarray(i), 0); voices[n] = cut;
        }).catch(() => { delete voices[n]; });
    });
    const PLAY = {
        drums: (c, o, t, l) => (l === 0 ? kit.kick(c, o, t, 1.15) : l === 1 ? kit.snare(c, o, t, 1.1) : l === 2 ? hiss(c, o, t, 'highpass', 6800, 0.16, 0.2) : kit.bell(c, o, t, 1.5)),
        bass: (c, o, t, l) => { const f = NOTE([0, 3, 5, 7][l]); tone(c, o, t, 'sine', f, f, 0.46, 0.62); tone(c, o, t, 'triangle', f * 2, f * 2, 0.26, 0.16); },
        keys: (c, o, t, l) => CHORDS[l].forEach((n, i) => { tone(c, o, t + i * 0.012, 'triangle', NOTE(n), NOTE(n), 0.75, 0.085); tone(c, o, t + i * 0.012, 'sine', NOTE(n + 12), NOTE(n + 12), 0.4, 0.05); }),
        scratch: (c, o, t, l) => [[[0, 600, 3000], [0.1, 3000, 800]], [[0, 2800, 600], [0.07, 600, 2600], [0.14, 2600, 600]], [[0, 900, 4200]], [[0, 3600, 500], [0.12, 500, 3600]]][l].forEach(([d, a, b]) => hiss(c, o, t + d, 'bandpass', a, 0.11, 0.55, b, 5)),
        voice: (c, o, t, l) => sample(c, o, t, VOICES[l])
    };

    // ── The tracks: three patterns each, two bars of sixteen, a digit per pad ─
    const TRACKS = [
        { id: 'drums', icon: '🥁', crew: null, plans: [['BOOM BAP', '0...1...0.0.1...0...1..0..0.1.2.'], ['GALOPE', '0.0.1...0.0.1.3.0.0.1...00..1.3.'], ['PESADO', '0..0..1...0...1.0..0..1...0.2.1.']] },
        { id: 'bass', icon: '🎸', crew: 'grave', plans: [['CALLE', '0.....0.1...0...2.....2.3...1...'], ['BRINCO', '0..0..1...0.....3..3..2...1.....'], ['HONDO', '0.......1.......2.......3...1...']] },
        { id: 'keys', icon: '🎹', crew: 'teclas', plans: [['NOCHE', '0.......1.......2.......3.......'], ['RHODES', '0..0....1..1....2..2....3...3...'], ['NEÓN', '..0...0...1...1...2...2...3...3.']] },
        { id: 'scratch', icon: '💿', crew: 'rasca', plans: [['RASPA', '......0.......1.......0...2.1...'], ['TIJERA', '0.......2...3...0.......2.3.2...'], ['VINIL', '....1.......1.......1...3...1.0.']] },
        { id: 'voice', icon: '🎤', crew: 'micro', plans: [['LA PLEBE', '0...........1...2...........1...'], ['CORO', '1.......1.......3...............'], ['DAME', '3...............0.......1.......']] }
    ];
    TRACKS.forEach((t) => { t.plans = t.plans.map(([name, s]) => ({ name, notes: [...s].map((c, i) => [i, Number(c)]).filter((n) => !Number.isNaN(n[1])) })); });
    const who = (t) => Crew.ALL.find((c) => c.id === t.crew) || null, open = (t) => !t.crew || Crew.has(t.crew);

    // ── The sign over the stage ─────────────────────────────────────────────
    let sign = null;
    function neon() {
        if (!sign) {
            sign = createGraphics(1024, 256); sign.pixelDensity(1);
            const c = sign.drawingContext, tube = (color, core, draw) => { [[40, 0.8], [14, 1]].forEach(([blur, a]) => { c.shadowColor = color; c.shadowBlur = blur; c.globalAlpha = a; c.strokeStyle = c.fillStyle = color; draw(); }); c.shadowBlur = 0; c.globalAlpha = core; c.strokeStyle = c.fillStyle = '#fff'; draw(); c.globalAlpha = 1; };
            c.fillStyle = '#100a20'; c.fillRect(0, 0, 1024, 256); c.textAlign = 'center';
            c.lineWidth = 8; tube('#19d3c5', 0.4, () => { c.beginPath(); c.roundRect(20, 20, 984, 216, 30); c.stroke(); });
            c.font = 'italic 900 150px "Arial Black", Impact, sans-serif'; tube('#ff3d8b', 0.65, () => c.fillText('MF HIP HOP', 512, 184, 920));
        }
        push(); fill('#17151c'); emissiveMaterial(0, 0, 0); box(860, 215, 26);
        push(); translate(0, 0, -14); rotateY(PI); noLights(); texture(sign); plane(850, 212); pop(); pop(); fill(255);
    }

    class BeatGame extends Game {
        constructor(options) {
            super(options);
            this.body = new Body(null);
            this.backdrop = { theme: 'desert', disc: MapPresets.now('WALKER').mood.disc };
            this.pos = 0;                                 // seconds of music since the round began
            this.crowd = Array.from({ length: 12 }, (_, i) => ({ n: i, x: (i % 2 ? 1 : -1) * (430 + (i * 67) % 190), z: 60 + floor(i / 2) * 120, facing: 0, pace: 0, steps: 0, t: i, fly: 0, gone: 0 }));
            this._tapped = (e) => { if (window.game !== this || !(e.target && e.target.classList && e.target.classList.contains('p5Canvas')) || AGShell.paused()) return; this._touch = min(3, floor(e.clientX / innerWidth * 4)); this._wake = true; };
            window.addEventListener('pointerdown', this._tapped);
        }
        dispose() { window.removeEventListener('pointerdown', this._tapped); this._quiet(); super.dispose(); }

        restart() {
            const again = this.pos > 3;
            this._quiet();
            this.pos = 0; this._next = 0; this._last = null; this.level = 0;
            this.fans = 0; this.combo = 0; this.best = 0; this.hits = 0; this.total = 0;
            this.loops = {}; this.notes = []; this.glow = [0, 0, 0, 0]; this.vu = 0; this.lane = 1; this.hop = 0; this.option = 0; this._touch = null;
            if (!again && !this.demo) this._load();
            this.track = null; this.mode = 'pick'; this._go();
            this.body.place(LANES[1], 0, -26, 0);
            this.camera.theta = PI; this.camera.phi = 1.88; this.camera.radius = this._far();
        }
        wantsStart() { const w = this._wake; this._wake = false; return !!w; }
        _far() { return width < height ? 610 * min(1.75, max(1, 0.78 * height / width)) : 610; }

        // ── The beat is kept, so you can go for who is missing and come back ──
        _save() { try { localStorage.setItem(SAVE, JSON.stringify({ loops: this.loops, fans: this.fans, hits: this.hits, total: this.total })); } catch (e) { /* it lives until you leave */ } }
        _load() {
            try {
                const s = JSON.parse(localStorage.getItem(SAVE));
                if (s && s.loops) { TRACKS.forEach((t) => { const l = s.loops[t.id]; if (Array.isArray(l) && l.every((n) => n.length === 2 && n[0] < LOOP && n[1] < 4)) this.loops[t.id] = l; }); this.fans = s.fans | 0; this.hits = s.hits | 0; this.total = s.total | 0; }
            } catch (e) { /* a new one */ }
        }

        get done() { return TRACKS.filter((t) => this.loops[t.id]).length; }
        /** What comes next: a track to record, someone to find, or the show. */
        _go() {
            const left = TRACKS.filter((t) => !this.loops[t.id]);
            this.notes = []; this.option = 0;
            this.track = left.find(open) || left[0] || null;
            this.mode = !this.track ? 'show' : open(this.track) ? 'pick' : 'locked';
            if (this.mode === 'show') { this.from = ceilTo(this.pos / STEP + 4); this.until = this.from + TAKE; }
        }

        hud() {
            const s = this.pos / STEP;
            return {
                stats: [['🎧', `${this.done}/${TRACKS.length}`], ['🙌', String(this.fans)]], note: this.combo > 3 ? `🔥 ${this.combo}` : '',
                meter: this.mode === 'rec' ? { label: '●', value: max(0, (s - this.from) / TAKE), color: '#ff2e3d' } : this.mode === 'show' ? { label: '🏆', value: max(0, (s - this.from) / TAKE), color: GOLD } : null
            };
        }

        // ── Sound ───────────────────────────────────────────────────────────
        _bus() {
            const A = window.AGAudio;
            if (this.demo || !A || A.muted() || (!A._ready && !A.init())) return null;
            A._resume();
            if (!this.out) { this.out = A.ctx.createGain(); this.out.gain.value = 0.9; this.out.connect(A.master); listen(A.ctx); }
            return A.ctx;
        }
        _quiet() { if (this.out) { const o = this.out, c = window.AGAudio.ctx; o.gain.setTargetAtTime(0, c.currentTime, 0.12); setTimeout(() => o.disconnect(), 900); this.out = null; } }
        /** The music goes on: how many seconds since the last frame. */
        _clock(dt) {
            const c = this._bus();
            if (!c || c.state !== 'running') { this._last = null; return dt; }
            const now = c.currentTime, was = this._last;
            this._last = now;
            return was === null || now - was > 0.25 || now < was ? dt : now - was;
        }
        /** Puts in the loop everything that sounds in the next tenth of a second. */
        _schedule() {
            const c = this._bus(), ahead = floor((this.pos + 0.12) / STEP);
            for (; this._next <= ahead; this._next += 1) {
                const n = this._next, at = n % LOOP, when = c ? max(c.currentTime, c.currentTime + n * STEP - this.pos + (n % 2 ? 0.018 : 0)) : 0;
                if (at % 4 === 0) this.vu = 1;
                if (!c) continue;
                if (at % 2 === 0) kit.hat(c, this.out, when, at % 8 === 4 ? 0.7 : 0.4);                       // it never is silent
                if (this.mode === 'rec' && n < this.from) { if (at % 4 === 0) kit.bell(c, this.out, when, 1.2); }        // four, three, two, one
                Object.entries(this.loops).forEach(([id, notes]) => notes.forEach(([s, l]) => { if (s === at) PLAY[id](c, this.out, when, l); }));
                if (this.mode === 'pick' && this.started) this.track.plans[this.option].notes.forEach(([s, l]) => { if (s === at) PLAY[this.track.id](c, this.out, when, l); });
            }
        }

        // ── Frame ───────────────────────────────────────────────────────────
        update(dt) {
            super.update(dt);
            this.pos += this._clock(dt);
            this._schedule();
            const i = this.input, step = this.pos / STEP, press = this._touch !== null ? this._touch : KEYS.findIndex((k) => i.tap(...k));
            this._touch = null;
            if (this.mode === 'pick') {
                if (i.tap('KeyA', 'ArrowLeft')) this.choose(-1); else if (i.tap('KeyD', 'ArrowRight')) this.choose(1);
                if (i.tap('Space', 'Enter')) this.record();
            } else if (this.mode === 'locked') { if (i.tap('Space', 'Enter')) this.search(); }
            else if (press >= 0) this._step(press);
            if (this.mode === 'rec') this._take(step); else if (this.mode === 'show') this._show(step);
            this._pose(dt);
        }
        idle(dt) { this.pos += dt; this._next = floor(this.pos / STEP) + 1; if (floor(this.pos / STEP / 4) !== floor((this.pos - dt) / STEP / 4)) this.vu = 1; this._pose(dt); }

        choose(d) { if (this.mode !== 'pick') return; const n = this.track.plans.length; this.option = (this.option + d + n) % n; drum('scratch'); }
        record() {
            if (this.mode !== 'pick') return;
            this.mode = 'rec'; this.from = ceilTo(this.pos / STEP + 7); this.got = {}; this.ok = 0; this.combo = 0;
            const plan = this.track.plans[this.option].notes;
            this.notes = [0, LOOP].flatMap((d) => plan.map(([s, l]) => ({ at: this.from + d + s, s, l, hit: 0 })));
        }
        search() { if (this.mode === 'locked') { this._save(); AGQuest.go(AGEdition.stops[0]); } }

        /** A hoof on a pad. */
        _step(l) {
            const c = this._bus(), id = this.mode === 'show' ? ['drums', 'bass', 'keys', 'voice'][l] : this.track.id;
            this.lane = l; this.hop = 1; this.glow[l] = 1;
            const now = this.pos, n = this.mode === 'rec' ? this.notes.filter((x) => !x.hit && x.l === l && abs(x.at * STEP - now) < EARLY).sort((a, b) => abs(a.at * STEP - now) - abs(b.at * STEP - now))[0] : null;
            if (c) PLAY[id](c, this.out, c.currentTime, this.mode === 'show' ? floor(random() * 4) : l);
            if (this.mode === 'show') { this._cheer(l, 25); return; }
            if (!n) { this.combo = 0; return; }
            n.hit = 1; this.ok += 1; this.got[n.s] = l;
            const sharp = abs(n.at * STEP - now) < 0.055;
            this.combo += 1; this.best = max(this.best, this.combo);
            this._cheer(l, (sharp ? 20 : 10) + min(20, this.combo));
            if (sharp && this.combo % 4 === 0) this.fx.pop('🔥', LANES[l], -190, 0, true);
        }
        _cheer(l, n) {
            this.fans += n; this.vu = 1.3; hype(1);
            this.fx.burst(LANES[l], -20, 10, INK[l], 9, 320, 9); if (this.combo % 8 === 0) this.fx.wave(LANES[l], -6, 10, INK[l]);
        }
        _take(step) {
            this.notes.forEach((n) => { if (!n.hit && step - n.at > EARLY / STEP) { n.hit = -1; this.combo = 0; } });
            if (step < this.from + TAKE + 0.8) return;
            const good = this.ok / this.notes.length, t = this.track;
            this.hits += this.ok; this.total += this.notes.length;
            if (good < PASS) { this.fx.pop(`🔁 ${round(good * 100)}%`, 0, -260, 60, true); drum('scratch'); this.mode = 'pick'; this.notes = []; return; }
            this.loops[t.id] = Object.entries(this.got).map(([s, l]) => [Number(s), l]);
            this.fans += 100; this._save();
            const c = who(t);
            this.fx.pop(`✅ ${t.icon} ${round(good * 100)}%`, 0, -280, 60, true); this.sound('objective'); slowMo(0.2);
            for (let i = 0; i < 4; i++) { this.fx.burst(LANES[i], -40, 20, INK[i], 14, 520, 13); this.glow[i] = 1; }
            if (c) B.shout(c.name);
            this._go();
        }
        /** Everybody plays. Step wherever you like. */
        _show(step) {
            if (step < this.from) return;
            if (!this._told) { this._told = true; B.shout('¡PURO HIP HOP!', true); }
            const beat = floor(step / 4);
            if (beat !== this._beat) { this._beat = beat; const l = beat % 4; this.fx.burst(LANES[l] * 2.6, -260, 420, INK[l], 14, 560, 14); if (beat % 4 === 0) this.fx.hit(6, 0); }
            if (step >= this.until && !this.demo) this.win();
            else if (step >= this.until) this.until += TAKE;
        }
        win() {
            if (this.over) return;
            const good = this.total ? this.hits / this.total : 1;
            this._quiet(); this.sound('victory'); hype(30);
            for (let i = 0; i < 6; i++) this.fx.burst((i - 2.5) * 150, -160 - i * 20, 120, [GOLD, ...INK][i % 5], 16, 680, 16);
            B.shout('Haz ejercicio, haz dinero, gana el juego'); B.play('bbotoniza');
            try { localStorage.removeItem(SAVE); } catch (e) { /* the next one starts on top */ }
            this.finish({ win: true, emoji: '🏆', goals: [['WIN THE GAME', true], ['Hit 80%', good >= 0.8], ['30 in a row', this.best >= 30]], score: { label: 'Fans', value: this.fans, best: 'high' }, stats: [['🎯', `${round(good * 100)}%`], ['🔥', this.best], ['🎧', `${this.done}/${TRACKS.length}`]] });
        }

        _pose(dt) {
            const b = this.body, c = this.character, to = LANES[this.lane], x = b.pos.x + (to - b.pos.x) * (1 - Math.exp(-22 * dt)), side = x - b.pos.x;
            this.hop = max(0, this.hop - dt * 4.6); this.vu = max(0, this.vu - dt * 3.4);
            this.glow = this.glow.map((g) => max(0, g - dt * 4));
            b.pos.set(x, -sin(this.hop * Math.PI) * 46 - abs(sin(this.pos / STEP / 4 * Math.PI)) * 5, -26); b.grounded = true;
            const show = this.mode === 'show' || this.over;
            if (c) {
                c.onFeet = true; c.act = show && !this.hop ? 'cheer' : null; c.setState(this.hop > 0.05 ? 'JUMP_IDLE' : 'IDLE');
                b.facing = max(-0.7, min(0.7, side * 0.05)) + (show ? Math.PI * min(1, max(0, (this.pos / STEP - (this.from || 0)) / 4)) : 0);
                c.update(dt, createVector(0, 0, 0), 0, b.facing);
            }
            const t = this.pos * 0.35, wide = show ? 1.12 : 1, cam = this.camera;
            cam.smooth = 5; cam.theta = PI + sin(t) * (show ? (width < height ? 0.16 : 0.42) : 0.035); cam.phi = (width < height ? 1.98 : 1.88) + (show ? 0.08 * sin(t * 0.7) : 0);
            cam.radius += (this._far() * wide - this.vu * 8 - cam.radius) * (1 - Math.exp(-5 * dt));
            cam.update(createVector(x * 0.2, width < height ? -150 : -10, 150), { x: 0, y: 0 });
        }

        // ── Drawing ─────────────────────────────────────────────────────────
        draw() {
            const mood = MapPresets.now('WALKER').mood, t = this.pos, up = this.vu, step = t / STEP, c = _renderer._curCamera;
            this.playerPosition = this.body.pos;
            background(...mood.low); this._drawBackdropGradient(mood.top, mood.low); this.applyShake();
            if (AGWorld.setFog) AGWorld.setFog(5200);
            ambientLight(...mood.shade); directionalLight(...mood.sun, -0.4, 0.8, 0.45);
            noStroke();
            const slab = (x, y, z, w, h, d, color, glow = 0) => { push(); translate(x, y + h / 2, z); fill(color); ambientMaterial(color); if (glow) { const k = _rgb(color); emissiveMaterial(k[0] * glow, k[1] * glow, k[2] * glow); } else emissiveMaterial(0, 0, 0); box(w, h, d); pop(); };
            slab(0, 26, 900, 9000, 6, 6000, '#2b1d48');                                                     // the street
            slab(0, 0, 620, 560, 26, 1560, '#120c20');                                                      // the stage: a road of four lanes
            [-282, 282].forEach((x, i) => slab(x, -8, 620, 9, 14, 1560, i ? INK[0] : INK[1], 0.75 + up * 0.35));
            [-110, 0, 110].forEach((x) => slab(x, -1.5, 660, 3, 2, 1460, '#4d3a78', 0.6));
            for (let k = 0; k < 8; k++) { const z = (k * 4 - (step % 4)) * STEP * FAST; if (z > 60 && z < 1390) slab(0, -1.2, z, 552, 1.6, 3, '#4d3a78', 0.7); }
            push(); translate(0, 30, -330); rotateX(0.12); Lore.sampler(t, 660, 470, max(...this.glow), up); pop();         // the 404 you stand on
            push(); translate(0, -560, 1470); rotateX(-HALF_PI + 0.18); Lore.sampler(t, 620, 640, max(...this.glow), up); pop();
            LANES.forEach((x, l) => {                                                                        // the pads
                const g = this.glow[l];
                slab(x, -10 + g * 6, 0, 100, 16, 100, '#0c0816');
                push(); translate(x, -13 + g * 7, 0); fill(INK[l]); const k = _rgb(INK[l]), e = 0.32 + g * 0.8; emissiveMaterial(min(255, k[0] * e), min(255, k[1] * e), min(255, k[2] * e)); AGShapes.draw({ shape: 'round', w: 86, h: 12, d: 86, r: 6 }); pop();
                if (g > 0.05) { push(); translate(x, -70 * g, 0); fill(INK[l]); emissiveMaterial(INK[l]); scale(1, g, 1); translate(0, 0, 44); box(84, 120, 1.5); pop(); }
            });
            this.notes.forEach((n) => {                                                                      // what comes
                const z = (n.at * STEP - t) * FAST;
                if (n.hit > 0 || z < -150 || z > REACH * FAST) return;
                const k = _rgb(INK[n.l]), e = n.hit < 0 ? 0.12 : 0.85;
                push(); translate(LANES[n.l], -16, z); fill(n.hit < 0 ? '#3a3350' : INK[n.l]); emissiveMaterial(k[0] * e, k[1] * e, k[2] * e); AGShapes.draw({ shape: 'round', w: 82, h: 22, d: 40, r: 9 }); translate(0, -13, 0); if (n.hit >= 0) { fill('#ffffff'); emissiveMaterial(230, 230, 230); } box(40, 3, 9); pop();
            });
            if (this.mode === 'pick' && this.started) this.track.plans[this.option].notes.forEach(([s, l]) => {           // how it goes, before recording
                const z = ((s - step % LOOP + LOOP) % LOOP) * STEP * FAST; if (z > REACH * FAST) return;
                if (z < 26) this.glow[l] = max(this.glow[l], 0.7);
                push(); translate(LANES[l], -8, z); fill(INK[l]); const k = _rgb(INK[l]); emissiveMaterial(k[0] * 0.4, k[1] * 0.4, k[2] * 0.4); AGShapes.draw({ shape: 'round', w: 60, h: 8, d: 24, r: 4 }); pop();
            });

            Crew.ALL.forEach((m, i) => {                                                                     // the crew, at both sides
                const track = TRACKS.find((q) => q.crew === m.id), here = this.demo || Crew.has(m.id), plays = !!this.loops[track.id] || this.demo, now = this.track === track && this.mode !== 'locked', x = (i % 2 ? -1 : 1) * 415, z = 330 + floor(i / 2) * 330;
                slab(x, -34, z, 200, 60, 200, '#1c1330'); slab(x, -37, z, 206, 5, 206, m.color, here ? (plays || now ? 0.8 + up * 0.3 : 0.35) : 0.08);
                if (!here) { push(); translate(x, -120, z); rotateY(t); fill('#4a3d6b'); emissiveMaterial(30, 22, 52); AGShapes.draw({ shape: 'round', w: 52, h: 44, d: 22, r: 8 }); translate(0, -30, 0); AGShapes.draw({ shape: 'torus', r: 17, t: 5, n: 20 }); pop(); return; }
                push(); translate(x, -36, z); rotateY(PI + (x > 0 ? 0.42 : -0.42)); Crew.draw(m, t, { on: plays || now }); pop();
            });
            [-1, 1].forEach((s) => [0, 1].forEach((k) => {                                                   // the speakers
                const z = 1180, x = s * (470 + k * 170), p = 1 + up * 0.035;
                push(); translate(x, 26, z); rotateY(-s * 0.3); scale(p); this.prop('Speaker', 0, 0, 0, 330, PI, k); this.prop('Speaker', 0, -330, 0, 220, PI, k + 1); pop();
            }));
            push(); translate(0, -330 - up * 5, 1420); neon(); pop();
            for (let i = 0; i < 17; i++) { const h = 26 + (this.over ? 0.3 : 1) * (90 + 80 * sin(i * 1.7 + t * 3)) * (0.35 + up * 0.75) * (0.4 + this.done * 0.12 + (this.demo ? 0.6 : 0)); slab((i - 8) * 48, 26 - h, 1390, 32, h, 24, INK[i % 4], 0.85); }
            [[-1080, 'Casita', 420, 900, 1], [1080, 'Shop', 460, 820, -1], [-1050, 'FanPalm', 640, 260, 0], [980, 'FanPalm', 700, 1080, 0], [-760, 'FanPalm', 600, 1350, 0], [900, 'Silo', 780, 1700, 0], [-1150, 'Church', 820, 1650, 1], [-700, 'Cardon', 260, 120, 0], [720, 'Agave', 90, 60, 0]].forEach(([x, id, h, z, turn], i) => this.prop(id, x, 26, z, h, turn * HALF_PI + (turn ? 0 : i), i % 4));
            const fans = this.demo || this.over || this.mode === 'show' ? 12 : 2 + this.done * 2;
            this.crowd.slice(0, fans).forEach((f, i) => { push(); translate(f.x * 1.45, 26 - abs(sin(t / STEP / 4 * Math.PI + i * 0.4)) * 26, f.z); Fauna.chirimiki({ ...f, facing: 0 }, t + i); pop(); });
            emissiveMaterial(0, 0, 0);
            this.blob(this.body.pos.x, -14, -26, 34, 80);
            this.body.draw(); emissiveMaterial(0, 0, 0);
            if (this.mode === 'show' || this.over) this.drawCrown(0, -300, 700, 2.4);
            this.fx.draw();
        }
    }
    const ceilTo = (s) => Math.ceil(s / LOOP) * LOOP;
    const rgbs = {}, _rgb = (h) => rgbs[h] || (rgbs[h] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));

    GameRegistry.register({
        id: 'BEAT', label: 'WIN THE GAME', emoji: '🏆', description: 'Make a hip hop beat with the crew you found.', character: 'biped',
        goal: 'Step on the pads in time. Five tracks and you win the game.', icons: '🥁 🎸 🎹 💿 🎤 → 🏆',
        keys: [['A S D F', '🐴', 'The four pads'], ['A D', '↔️', 'Choose'], ['Space', '●', 'Record']], touch: [], color: GOLD, factory: () => new BeatGame()
    });

    // On the front page it plays by itself, with everybody.
    wrap(AGDemos, 'of', (run, id) => (id !== 'BEAT' ? run(id) : {
        step(g, dt) {
            g.sound = () => {};
            if (!g._demo) { g._demo = true; TRACKS.forEach((t) => { g.loops[t.id] = t.plans[0].notes; }); g._go(); }
            g.pos += dt; g._schedule();
            const s = floor(g.pos / STEP); if (s !== g._was) { g._was = s; const n = TRACKS[0].plans[1].notes.find((q) => q[0] === s % LOOP); if (n) { g.lane = (n[1] + floor(s / 8)) % 4; g.hop = 1; g.glow[g.lane] = 1; g.fx.burst(LANES[g.lane], -20, 10, INK[g.lane], 6, 300, 9); } }
            g._show(g.pos / STEP); g._pose(dt);
        }
    }));

    // ── On screen: the five tracks, what you choose, and the buttons ────────
    const panel = document.createElement('div');
    panel.id = 'cb-beat';
    panel.innerHTML = '<ol></ol><div><button data-go="-1" aria-label="Previous">‹</button><p><i></i><b></b></p><button data-go="1" aria-label="Next">›</button><button data-rec></button></div>';
    document.body.append(panel);
    const list = panel.firstChild, row = panel.lastChild, rec = panel.querySelector('[data-rec]');
    list.innerHTML = TRACKS.map((t) => `<li>${t.icon}</li>`).join('');
    const mine = () => { const g = window.game; return g && g.id === 'BEAT' && !g.demo && !g.over && !document.body.classList.contains('ag-feed') ? g : null; };
    const act = (fn) => { const g = mine(); if (!g || AGShell.paused()) return; if (!g.started) { g.started = true; g._emit('ag-round-start'); } fn(g); };
    panel.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => { act((g) => g.choose(Number(b.dataset.go))); b.blur(); }; });
    rec.onclick = () => { act((g) => (g.mode === 'locked' ? g.search() : g.record())); rec.blur(); };
    let shown = '', low = false;
    (function screen() {
        requestAnimationFrame(screen);
        const g = mine(), on = !!g, R = window.CaballoSong;
        document.body.classList.toggle('cb-beating', on);
        const hush = on && g.started;                                                  // here the music is yours
        if (R && R.level && hush !== low) { low = hush; R.level(hush ? 0 : 1); }
        if (!on) { shown = ''; return; }
        const t = g.track, key = [g.mode, t && t.id, g.option, g.done].join();
        if (key === shown) return;
        shown = key;
        [...list.children].forEach((e, i) => { const q = TRACKS[i]; e.className = g.loops[q.id] ? 'done' : q === t && g.mode !== 'locked' ? 'now' : open(q) ? '' : 'shut'; });
        panel.dataset.mode = g.mode;
        if (g.mode === 'pick') { row.querySelector('i').textContent = t.icon; row.querySelector('b').textContent = t.plans[g.option].name; rec.textContent = '●'; rec.setAttribute('aria-label', 'Record'); }
        if (g.mode === 'locked') { row.querySelector('i').textContent = '🔒'; row.querySelector('b').textContent = `${t.icon} ${who(t).name}`; rec.textContent = '🗺️ ▶'; rec.setAttribute('aria-label', 'The town'); }
    })();
    window.addEventListener('pagehide', () => { const R = window.CaballoSong; if (low && R && R.level) R.level(1); });

    window.BeatGame = BeatGame;
})();
