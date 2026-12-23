// src/caballo/Caballo.js
// What CABALLO MODE changes in the games. It only loads in that edition and works
// on top of the same classes, so the plain games never know about it.
//
//   body     gallops faster, jumps twice, flips, knocks things and enemies away
//   games    you race as a horse against horses, kick the golf ball, borrow a unicorn
//   hype     every trick fills a meter: FRESH, DOPE, ILL, LEGEND, CABALLO
//   sound    a drum kit and hooves instead of the beeps (all synthesized)

(function () {
    'use strict';

    const E = AGEdition, GOLD = E.GOLD, calm = () => CONFIG.settings.reduceMotion;
    /** Is this class on this page? */
    const has = (get) => { try { return !!get(); } catch (e) { return false; } };
    /** Put something around a method of a class. fn(original, ...arguments), with `this`. */
    const wrap = (proto, name, fn) => { const was = proto[name]; proto[name] = function (...a) { return fn.call(this, (...b) => was.apply(this, b.length ? b : a), ...a); }; };
    const playing = () => { const g = window.game; return !!g && !g.demo && g.started && !g.over && !document.body.classList.contains('ag-feed'); };

    // ── Sound: kick, snare, hat, cowbell, scratch, horn and hooves ──────────
    const noise = (ctx) => { if (!noise.b) { noise.b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const n = ctx.createBufferSource(); n.buffer = noise.b; return n; };
    const env = (ctx, out, t, peak, dur) => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); g.connect(out); return g; };
    const tone = (c, o, t, type, f0, f1, dur, peak) => { const s = c.createOscillator(); s.type = type; s.frequency.setValueAtTime(f0, t); if (f1 !== f0) s.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.7); s.connect(env(c, o, t, peak, dur)); s.start(t); s.stop(t + dur + 0.02); };
    const hiss = (c, o, t, type, freq, dur, peak, to, q = 1) => { const s = noise(c), f = c.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur); s.connect(f); f.connect(env(c, o, t, peak, dur)); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02); };
    const KIT = {
        kick: (c, o, t, k = 1) => { tone(c, o, t, 'sine', 150, 42, 0.32, 0.75 * k); hiss(c, o, t, 'highpass', 2500, 0.02, 0.12 * k); },
        snare: (c, o, t, k = 1) => { tone(c, o, t, 'triangle', 220, 150, 0.12, 0.3 * k); hiss(c, o, t, 'highpass', 1400, 0.2, 0.34 * k); },
        hat: (c, o, t, k = 1) => hiss(c, o, t, 'highpass', 7500, 0.05, 0.16 * k),
        bell: (c, o, t, k = 1) => { tone(c, o, t, 'square', 562, 562, 0.16, 0.07 * k); tone(c, o, t, 'square', 845, 845, 0.16, 0.06 * k); },
        scratch: (c, o, t) => { [[0, 500, 2600], [0.09, 2600, 700], [0.18, 700, 3400]].forEach(([d, a, b]) => hiss(c, o, t + d, 'bandpass', a, 0.09, 0.5, b, 5)); },
        horn: (c, o, t) => [0, 0.17, 0.34].forEach((d, i) => [415, 523, 622].forEach((f) => tone(c, o, t + d, 'sawtooth', f, f * 0.985, i === 2 ? 0.6 : 0.13, 0.07))),
        hoof: (c, o, t, k = 1) => { tone(c, o, t, 'triangle', 330 + Math.random() * 60, 120, 0.05, 0.2 * k); hiss(c, o, t, 'bandpass', 900, 0.035, 0.16 * k, 0, 2); },
        neigh: (c, o, t) => { const s = c.createOscillator(), v = c.createOscillator(), d = c.createGain(), f = c.createBiquadFilter(); s.type = 'sawtooth'; s.frequency.setValueAtTime(620, t); s.frequency.linearRampToValueAtTime(1250, t + 0.14); s.frequency.exponentialRampToValueAtTime(330, t + 0.8); v.frequency.value = 17; d.gain.value = 95; v.connect(d); d.connect(s.frequency); f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 1.3; s.connect(f); f.connect(env(c, o, t, 0.26, 0.85)); s.start(t); v.start(t); s.stop(t + 0.9); v.stop(t + 0.9); }
    };
    const SOUNDS = {
        ui: ['hat'], tick: ['hat'], collect: ['bell', 'hat'], jump: ['kick', 'hat'], land: ['kick'], spring: ['snare', 'kick'], hit: ['kick', 'snare'],
        dash: ['hat'], push: ['kick'], swing: ['snare', 'hat'], objective: ['bell', 'scratch'], alert: ['bell'], victory: ['horn', 'neigh'], deny: ['scratch']
    };
    const drum = (name, k) => { if (!has(() => AGAudio)) return; const A = AGAudio; if (A.muted() || (!A._ready && !A.init())) return; A._resume(); KIT[name](A.ctx, A.master, A.ctx.currentTime, k); };
    const TRICK = { collect: 1, spring: 2, objective: 3, victory: 6 };
    if (has(() => AGAudio)) {
        wrap(AGAudio, 'play', (play, name) => { if (SOUNDS[name]) SOUNDS[name].forEach((d) => drum(d)); else play(); if (TRICK[name]) hype(TRICK[name]); });
        AGAudio.startEngine = AGAudio.setEngine = () => {};              // hooves, not an engine
    }
    /** Three beats and a breath for every stride. `far` = strides so far. */
    let hoofAt = 0;
    const hooves = (strides, fast) => { const n = Math.floor(strides * 4); if (n === hoofAt) return; const jump = Math.abs(n - hoofAt) > 3; hoofAt = n; if (!jump && (n % 4 !== 3 || !fast)) drum('hoof', n % 4 === 0 ? 0.9 : 0.55); };

    // ── Hype ────────────────────────────────────────────────────────────────
    const RANKS = [[3, 'FRESH'], [8, 'DOPE'], [16, 'ILL'], [28, 'LEGEND'], [44, 'CABALLO']];
    let points = 0, left = 0, rank = 0, slow = 0, meter = null, lines = null;
    const slowMo = (s) => { if (!calm()) slow = Math.max(slow, s); };

    function hype(n) {
        if (!playing()) return;
        points += n; left = 4.5;
        const now = RANKS.filter(([k]) => points >= k).length;
        if (now <= rank) return;
        rank = now;
        const g = window.game, p = g.playerPosition || (g.character && g.character.position);
        meter.dataset.rank = rank;
        meter.querySelector('b').textContent = RANKS[rank - 1][1];
        meter.classList.remove('hit'); void meter.offsetWidth; meter.classList.add('hit');
        if (rank > 2) { drum(rank > 3 ? 'horn' : 'scratch'); slowMo(0.22); }
        if (rank === RANKS.length) drum('neigh');
        if (p && g.fx) { g.fx.burst(p.x, p.y - 70, p.z, GOLD, 12 + rank * 5, 420, 11); g.fx.wave(p.x, p.y, p.z, GOLD); }
    }
    const cool = () => { points = 0; left = 0; rank = 0; if (meter) meter.dataset.rank = 0; };

    // ── Bigger effects ──────────────────────────────────────────────────────
    // The prize is a cup.
    if (has(() => Game)) Game.prototype.drawCrown = function (x, y, z, size = 1) {
        const t = millis() / 1000;
        push(); noStroke(); translate(x, y + Math.sin(t * 2) * 8, z); rotateY(t * 1.1); scale(size); fill(GOLD); ambientMaterial(GOLD); emissiveMaterial(110, 72, 6);
        push(); translate(0, -52, 0); AGShapes.draw({ shape: 'lathe', n: 28, smooth: true, p: [[0, 0], [34, 0], [34, 12], [12, 18], [8, 38], [22, 48], [40, 66], [46, 104], [40, 104], [32, 72], [0, 62]] }); pop();
        [-1, 1].forEach((k) => { push(); translate(k * 45, -84, 0); scale(0.8, 1, 1); AGShapes.draw({ shape: 'torus', r: 19, t: 5, n: 20 }); pop(); });
        pop();
    };

    if (has(() => GameFx)) {
        const fx = GameFx.prototype;
        wrap(fx, 'burst', (run, x, y, z, color, count = 12, speed = 260, size = 8) => run(x, y, z, color, Math.round(count * 1.7), speed * 1.35, size * 1.35));
        wrap(fx, 'dust', (run, x, y, z, count = 3, color, size = 9) => run(x, y, z, count + 2, color, size * 1.6));
        wrap(fx, 'hit', function (run, amount = 18, flash = 90, color) { if (flash > 40) cool(); else hype(1); slowMo(flash > 40 ? 0.2 : 0.07); run(amount * 1.6, flash, color); });
        /** A ring of gold that opens on the ground. */
        fx.wave = function (x, y, z, color = GOLD) { (this.waves = this.waves || []).push({ x, y, z, color, age: 0 }); if (this.waves.length > 4) this.waves.shift(); };
        wrap(fx, 'update', function (run, dt) { run(); this.waves = (this.waves || []).filter((w) => (w.age += dt) < 0.45); });
        wrap(fx, 'clear', function (run) { run(); this.waves = []; });
        wrap(fx, 'draw', function (run) {
            (this.waves || []).forEach((w) => {
                const k = w.age / 0.45;
                push(); noStroke(); translate(w.x, w.y - 4, w.z); rotateX(HALF_PI); scale(40 + 190 * Math.sqrt(k), 40 + 190 * Math.sqrt(k), 60 * (1 - k)); fill(w.color); emissiveMaterial(w.color); AGShapes.draw({ shape: 'torus', r: 1, t: 0.05, n: 36 }); pop();
            });
            run();
        });
    }

    // ── The body: twice in the air, with a flip ─────────────────────────────
    if (has(() => Body)) {
        const b = Body.prototype;
        wrap(b, 'update', function (run, dt, want, world, input = {}) {
            if (this.grounded) this._again = true;
            const again = input.jump && !this.grounded && this._again && this._sinceGround >= 0.11;
            if (again) {
                this._again = false; this.vy = -this.jumpSpeed * 0.92; this.launched = false; this._flip = 0.0001;
                input = { ...input, jump: false };
                hype(1);
            }
            run(dt, want, world, input);
            if (again) { this.jumped = true; drum('snare', 0.6); }
            if (this._flip) { this._flip += dt / 0.5; if (this._flip >= 1 || this.grounded) this._flip = 0; }
            // A horse is longer than a person: in front of a wall it is drawn a little
            // further back, so its head never goes in.
            let back = 0;
            if (world.walls) {
                const p = this.pos, sx = Math.sin(this.facing), sz = Math.cos(this.facing), far = 88 - this.radius;
                for (let d = 16; d <= far + 8; d += 12) { const x = p.x + sx * d, z = p.z + sz * d, f = world.walls(x, z, p.y); if ((f.x - x) * sx + (f.z - z) * sz < -0.5) { back = Math.min(52, far - d + 14); break; } }
            }
            this._back = (this._back || 0) + (back - (this._back || 0)) * (1 - Math.exp(-(back > (this._back || 0) ? 26 : 9) * dt));
        });
        wrap(b, 'draw', function (draw) {
            const s = this._back || 0, run = s < 1 ? draw : () => { push(); translate(-Math.sin(this.facing) * s, 0, -Math.cos(this.facing) * s); draw(); pop(); };
            if (!this._flip || calm()) { run(); return; }
            const p = this.pos, k = this._flip, turn = (k * k * (3 - 2 * k)) * TWO_PI, up = 62;
            push(); translate(p.x, p.y - up, p.z); rotateY(this.facing); rotateX(turn); rotateY(-this.facing); translate(-p.x, up - p.y, -p.z); run(); pop();
        });
    }

    // ── Every frame ─────────────────────────────────────────────────────────
    let speed = 0;
    function frame(dt) {
        const g = window.game;
        if (!g) return;
        const live = playing(), body = g.body, race = !!g.vel;
        let fast = 0;
        if (live) {
            if (race) { const v = Math.hypot(g.vel.x, g.vel.z); fast = v / 760; if (v > 40) hooves(g.character.stride(), true); }
            else if (g.id === 'RUNNER') { fast = g.pace / 1050; if (g.y >= 0 && (!g.form || g.form.kind)) hooves(g.far / 300, true); }
            else if (body) { const v = g.id === 'PUZZLE' ? 0 : body.pace; fast = v / 760; if (body.grounded) hooves(body.steps / (v > 200 ? 300 : 150), v > 200); }
            // Red hot: the hooves leave fire behind.
            const p = race ? g.character.position : body && body.pos;
            if (rank > 2 && p && g.fx && fast > 0.4 && g.fx.bits.length < 60) g.fx.bits.push({ x: p.x + (Math.random() - 0.5) * 34, y: p.y - 6, z: p.z + (Math.random() - 0.5) * 34, vx: 0, vy: -70, vz: 0, life: 0.45, age: 0, size: 20 + rank * 3, color: Math.random() < 0.5 ? GOLD : '#ff3d6e', g: -120 });
        }
        speed += (fast - speed) * (1 - Math.exp(-6 * dt));
        lines.style.opacity = calm() || !live ? 0 : Math.max(0, Math.min(0.75, (speed - 0.5) * 1.7)).toFixed(2);
        if (left > 0 && live) { left -= dt; if (left <= 0) cool(); }
        meter.classList.toggle('on', live && rank > 0);
        meter.style.setProperty('--left', Math.max(0, left / 4.5).toFixed(3));
    }
    if (has(() => App)) wrap(App.prototype, 'update', function (run, dt) { frame(dt); if (slow > 0) { slow -= dt; run(dt * 0.25); } else run(dt); });

    // ── From one game to the next ───────────────────────────────────────────
    // The last picture of one melts into the next, once that one has drawn.
    window.addEventListener('antigravity-game-change', () => {
        const from = document.querySelector('canvas.p5Canvas');
        if (!from || document.querySelector('.fd-still, .cb-melt')) return;
        const still = document.createElement('canvas');
        still.className = 'cb-melt'; still.width = Math.round(from.width / 2); still.height = Math.round(from.height / 2);
        try { still.getContext('2d').drawImage(from, 0, 0, still.width, still.height); } catch (e) { return; }
        document.body.append(still);
        const first = frameCount, began = performance.now();
        (function wait() {
            if (frameCount - first < 4 && performance.now() - began < 1500) { requestAnimationFrame(wait); return; }
            still.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: calm() ? 'none' : 'scale(1.06)' }], { duration: calm() ? 1 : 520, easing: 'ease-in-out', fill: 'forwards' });
            setTimeout(() => still.remove(), 560);
        })();
    });

    // ── The games, one by one ───────────────────────────────────────────────
    const tune = (id, change) => { if (!has(() => GameRegistry)) return; const def = GameRegistry.get(id), make = def && def.factory; if (make) GameRegistry.setFactory(id, () => { const g = make(); change(g); return g; }); };
    const says = (id, more) => { const def = has(() => GameRegistry) && GameRegistry.get(id); if (def) Object.assign(def, more); };

    if (has(() => WalkerGame)) {
        tune('WALKER', (g) => { g.body.speed = 360; g.body.sprint = 690; g.body.jumpSpeed = 700; g._flying = []; });
        const w = WalkerGame.prototype, D = DriftGame.prototype;
        // At full gallop, what is small enough flies away. Not what holds a gem or a flag.
        w._trample = function (dt) {
            const p = this.playerPosition, b = this.body, env = this.environment;
            D._fly.call(this, dt);
            if (b.pace < 480 || !b.grounded || p.y < -20 || this._interiorState.active) return;
            const keep = [...env.getCollectibles(), ...env.getObjectives()];
            for (let i = env._solids.length - 1; i >= 0; i--) {
                const o = env._solids[i], h = o.collision.aabb.halfExtents;
                if (Math.abs(o.pos.x - p.x) > h.x + 62 || Math.abs(o.pos.z - p.z) > h.z + 62) continue;
                if (Math.min(h.x, h.z) > 58 || Math.max(h.x, h.z) > 110 || String(o.assetId).startsWith('__') || /^(Tree|Pine|Birch|Palm|Tank|Fence)_/.test(o.assetId)) continue;
                if (keep.some((k) => Math.hypot(k.pos.x - o.pos.x, k.pos.z - o.pos.z) < 150)) continue;
                env._solids.splice(i, 1);
                this._flying.push({ o, home: { ...o.pos }, turn: { ...o.rot }, vx: b.vx * 1.6 + (Math.random() - 0.5) * 240, vy: -420, vz: b.vz * 1.6 + (Math.random() - 0.5) * 240, age: 0 });
                this.sound('hit'); this.fx.hit(7, 0); this.fx.burst(o.pos.x, -40, o.pos.z, GOLD, 8, 280, 7);
            }
        };
        const tidy = (g) => { if (g._flying) D._tidy.call(g); };
        wrap(w, 'restart', function (run) { tidy(this); run(); });
        wrap(w, 'enterInterior', function (run, id) { tidy(this); run(id); });
        wrap(w, 'update', function (run, dt) { run(dt); if (this._flying) this._trample(dt); });
        // An enemy in front of a horse at full gallop is not a problem.
        wrap(Foe.prototype, 'update', function (run, dt, player, falling, walls) {
            const what = run(dt, player, falling, walls), g = window.game;
            if (what !== 'hit' || !g || !g.body || g.body.pace < 520) { if (what === 'bonk') slowMo(0.12); return what; }
            this.out = 6; this.press = 1;
            g.fx.hit(9, 0); g.fx.wave(this.x, 0, this.z, '#ff3d6e');
            return 'bonk';
        });
    }

    if (has(() => Car)) {
        const c = Car.prototype;
        /** Strides so far: the race moves this many units of ground for each unit of speed. */
        c.stride = function () { return this.wheelRotation * 10 * 1.9 / 430; };
        c.display = function () {
            const me = Quadruped.mine(CONFIG), t = millis() / 1000, race = window.game && window.game.vel ? window.game : null, fast = Math.abs(this.speed);
            const stop = race && !race.demo && race.input && race.input.held('Space') && fast > 160;
            const act = this.state === 'JUMP' ? 'jump' : this.state === 'WAVE' ? 'cheer' : stop ? 'skid' : fast < 20 ? 'stand' : fast < 130 ? 'walk' : 'run';
            push();
            translate(this.position.x, this.position.y, this.position.z);
            rotateY(this.rotation);
            if (this.lean) rotateZ(this.lean * (race && race.sliding ? 0.34 : 0.16));
            scale(0.66);
            Quadruped.draw(me.kind, act, t, this.stride(), { coat: me.coat, face: CONFIG.face, hat: CONFIG.accessories, build: CONFIG.meta.build, chain: true, memo: this._memo || (this._memo = {}) });
            pop();
        };
    }
    if (has(() => DriftGame)) {
        tune('DRIFT', (g) => { g.maxSpeed = 490; g.boostSpeed = 800; });
        wrap(DriftGame.prototype, '_drawRace', function (run) {
            const prop = this.prop, rivals = this.rivals || [], t = millis() / 1000;
            this.prop = (id, x, y, z, ...more) => {
                const i = rivals.findIndex((r) => r.x === x && r.z === z);
                if (i < 0) { prop.call(this, id, x, y, z, ...more); return; }
                if (id !== 'Car') return;                                 // the horse has its own head
                const r = rivals[i];
                push(); translate(x, 0, z); rotateY(r.a); rotateZ(Math.max(-0.2, Math.min(0.2, (r.lean || 0) * 0.5))); scale(1.29);
                Quadruped.draw('horse', r.v > 20 ? 'run' : 'stand', t + i, r.s * 60 / 430, { ...E.horse(i + 1, CONFIG), memo: r.memo || (r.memo = {}) }); pop();
            };
            try { run(); } finally { delete this.prop; }
        });
        wrap(DriftGame.prototype, '_scoreSlide', function (run) { const was = this.combo; run(); if (this.combo > was) { hype(3); this.fx.wave(this.character.position.x, this.character.position.y, this.character.position.z, '#ff3d6e'); } });
    }

    if (has(() => PlatformGame)) tune('PLATFORM', (g) => { g.body.jumpSpeed = 680; });

    if (has(() => RunnerGame)) {
        // You already are a horse: what waits on the road is a unicorn. And speakers.
        RUNNER_BODIES.horse = { emoji: '🦄', kind: 'horse', size: 1.4, secs: 9, leap: 960, speed: 1.35, smash: true, coat: { head: '#ffffff', body: '#ffffff', limb: '#f1e4ff', shoes: GOLD, mane: '#ff4fa3' } };
        RUNNER_PLACES.forEach((p, i) => { p.near[i % 6] = 'Speaker'; p.near[(i + 3) % 6] = 'Boombox'; p.wall[0] = 'Speaker'; });
        const r = RunnerGame.prototype;
        wrap(r, 'update', function (run, dt) {
            const i = this.input, press = i.taps.Space || i.taps.KeyW || i.taps.ArrowUp || this._swipe === 'up';
            if (this.y >= 0) this._again = true;
            else if (press && this._again && !(this.form && this.form.fly)) { this._again = false; this.vy = -610; this.body._flip = 0.0001; drum('snare', 0.6); hype(1); this.fx.wave(this.x, this.y, this.far); }
            if (this.body._flip) { this.body._flip += dt / 0.45; if (this.body._flip >= 1 || this.y >= 0) this.body._flip = 0; }
            const far = this.far;
            run(dt);
            this.far += (this.far - far) * 0.12;                         // the same road, a little faster
        });
        wrap(r, '_meet', function (run) { const was = this.combo; run(); if (this.combo > was) hype(1); });
        wrap(r, '_become', function (run, id) { run(id); if (id) { hype(4); slowMo(0.2); } });
    }

    if (has(() => GolfGame)) {
        // Horses kick with the back legs: they stand with their tail to the ball.
        const g = GolfGame.prototype;
        g._stance = function () {
            const b = this.ball, a = this.aim + 0.75, far = 104, x = b.x - Math.sin(a) * far, z = b.z - Math.cos(a) * far;
            return { x, z, a: Math.atan2(x - b.x, z - b.z) };
        };
        wrap(g, '_shoot', function (run) { const p = this.power; run(); this._from = this.body.facing; this._swing = 0.42; if (p > 0.7 && !this.demo) { hype(2); slowMo(0.12); } });
        wrap(g, '_walk', function (run, dt) { run(dt); if (this._swing > 0) { this.character.act = 'kick'; if (this._from !== undefined) this.body.facing = this._from; } });
    }

    // ── Cinematic: everybody is a horse ─────────────────────────────────────
    if (has(() => SceneTemplates)) wrap(SceneTemplates, 'get', (run) => { const s = run(); s.people.forEach((p, i) => { if (p.who !== 'me') E.actor(p, i + 1); }); return s; });
    if (has(() => SceneStudio)) wrap(SceneStudio.prototype, 'addPerson', function (run, who) { run(who); const list = this.scene.people, p = list[list.length - 1]; if (who === 'mannequin') { E.actor(p, list.length); this._changed(); } });

    // ── ME: another horse from the stable ───────────────────────────────────
    if (has(() => CustomizationEditor)) wrap(CustomizationEditor.prototype, 'randomize', function (run) { run(); if (this.isAnimal) { CONFIG.meta.animal = 'horse'; CONFIG.meta.coat = E.coat(Math.floor(Math.random() * E.STABLE.length)); this.apply(); } });

    // ── Names, icons and what is on screen ──────────────────────────────────
    says('RUNNER', { label: 'Work out', emoji: '💪', icons: '🐎💨 → 🔥 100', goal: 'Run, jump and slide until you burn 100 kcal.' });
    says('WALKER', { label: 'The town', emoji: '🗺️', icons: '💪 🦏 💰 👹👹 → 🎧', goal: 'An open world: work out, make money, find the beborrones, beat the two bosses and bring your crew together.', keys: [['WASD', '🐎', 'Move'], ['Shift', '💨', 'Run'], ['Space', '⤴️', 'Jump'], ['E', '🚗', 'Take a car'], ['1-0', '🎛️', 'Botonazos']], touch: [['Space', '⤴', 'Jump'], ['ShiftLeft', '💨', 'Run'], ['KeyE', '🚗', 'Take a car']] });
    says('DRIFT', { label: 'Make money', emoji: '💰', icons: '🏇💨 → 💵 $1000', goal: 'Three laps against three horses. First place takes the purse.', keys: [['WASD', '🐎', 'Drive'], ['Space', '🌀', 'Handbrake'], ['Shift', '⚡', 'Boost']] });
    if (has(() => Feed)) wrap(Feed.prototype, '_build', function (run) {
        this.cards = [{ id: 'QUEST', icon: '🐴', title: 'Modo Caballo' }, ...['RUNNER', 'DRIFT', 'BEAT'].map((id, i) => ({ id, icon: E.stops[i + 1].icon, title: E.stops[i + 1].name }))];
        run();
    });
    if (has(() => Feed)) wrap(Feed.prototype, '_write', function (run) { run(); if (!this.at) this.text.querySelector('.fd-emoji').textContent = AGQuest.STOPS.map((x) => x.icon).join(' '); });

    // The first card opens the world itself.
    if (has(() => Feed)) wrap(Feed.prototype, 'play', function (run, back) {
        if (this.at || back) { run(back); return; }
        document.body.classList.remove('ag-feed'); CONFIG.gameMode = 'WALKER'; AGQuest.go(E.stops[0]);
    });

    lines = document.createElement('div'); lines.id = 'cb-lines'; lines.setAttribute('aria-hidden', 'true');
    meter = document.createElement('div'); meter.id = 'cb-hype'; meter.dataset.rank = 0; meter.setAttribute('aria-hidden', 'true'); meter.innerHTML = '<b></b><i></i>';
    document.body.append(lines, meter);
    ['ag-round-ready', 'antigravity-game-change'].forEach((n) => window.addEventListener(n, cool));
    const brand = document.createElement('span'); brand.id = 'cb-brand'; brand.textContent = 'MODO CABALLO';
    const logo = document.getElementById('nav-logo');
    if (logo) logo.append(brand);

    window.Caballo = { wrap, tune, says, slowMo, hype, cool, drum, kit: KIT, tone, hiss, get rank() { return rank; } };
})();
