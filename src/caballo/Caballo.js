// src/caballo/Caballo.js
// What CABALLO MODE changes in the games. It only loads in that edition and works
// on top of the same classes, so the plain games never know about it.
//
//   body     gallops faster, knocks enemies away
//   games    you race as a horse against horses, kick the golf ball, borrow a unicorn
//   hype     the ranks of the meter: FRESH, DOPE, ILL, LEGEND, CABALLO (Style.js)
//   sound    a drum kit and hooves instead of the beeps (all synthesized)

(function () {
    'use strict';

    const E = AGEdition, GOLD = E.GOLD, calm = () => CONFIG.settings.reduceMotion;
    /** Is this class on this page? */
    const has = (get) => { try { return !!get(); } catch (e) { return false; } };
    // The feel of the games is the engine's (Style.js); in ME there are no games.
    const S = window.AGStyle || { hype() {}, cool() {}, slowMo() {}, on: {} }, { hype, cool, slowMo } = S;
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
    if (has(() => AGAudio)) {
        wrap(AGAudio, 'play', (play, name) => { if (!SOUNDS[name]) { play(); return; } SOUNDS[name].forEach((d) => drum(d)); if (S.trick) S.trick(name); });
        AGAudio.startEngine = AGAudio.setEngine = () => {};              // hooves, not an engine
    }
    /** Three beats and a breath for every stride. `far` = strides so far. */
    let hoofAt = 0;
    const hooves = (strides, fast) => { const n = Math.floor(strides * 4); if (n === hoofAt) return; const jump = Math.abs(n - hoofAt) > 3; hoofAt = n; if (!jump && (n % 4 !== 3 || !fast)) drum('hoof', n % 4 === 0 ? 0.9 : 0.55); };

    // ── The words of the meter, and how it sounds ───────────────────────────
    Object.assign(S, { ranks: ['FRESH', 'DOPE', 'ILL', 'LEGEND', 'CABALLO'], gold: GOLD });
    Object.assign(S.on, { rank: (n) => { if (n > 2) drum(n > 3 ? 'horn' : 'scratch'); if (n === 5) drum('neigh'); }, trick: () => drum('snare', 0.6) });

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
        wrap(fx, 'hit', (run, amount = 18, flash = 90, color) => run(amount * 1.6, flash, color));
    }

    // ── Every frame ─────────────────────────────────────────────────────────
    function frame() {
        const g = window.game;
        if (!g || !playing()) return;
        const body = g.body;
        if (g.vel) { if (Math.hypot(g.vel.x, g.vel.z) > 40) hooves(g.character.stride(), true); }
        else if (g.id === 'RUNNER') { if (g.y >= 0 && (!g.form || g.form.kind)) hooves(g.far / 300, true); }
        else if (body) { const v = g.id === 'PUZZLE' ? 0 : body.pace; if (body.grounded) hooves(body.steps / (v > 200 ? 300 : 150), v > 200); }
    }
    if (has(() => App)) wrap(App.prototype, 'update', (run, dt) => { frame(); run(dt); });

    // ── The games, one by one ───────────────────────────────────────────────
    const tune = (id, change) => { if (!has(() => GameRegistry)) return; const def = GameRegistry.get(id), make = def && def.factory; if (make) GameRegistry.setFactory(id, () => { const g = make(); change(g); return g; }); };
    const says = (id, more) => { const def = has(() => GameRegistry) && GameRegistry.get(id); if (def) Object.assign(def, more); };

    if (has(() => WalkerGame)) {
        tune('WALKER', (g) => { g.body.speed = 360; g.body.sprint = 690; g.body.jumpSpeed = 700; });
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
    }

    if (has(() => PlatformGame)) tune('PLATFORM', (g) => { g.body.jumpSpeed = 680; });

    if (has(() => RunnerGame)) {
        // You already are a horse: what waits on the road is a unicorn. And speakers.
        RUNNER_BODIES.horse = { emoji: '🦄', kind: 'horse', size: 1.4, secs: 9, leap: 960, speed: 1.35, smash: true, coat: { head: '#ffffff', body: '#ffffff', limb: '#f1e4ff', shoes: GOLD, mane: '#ff4fa3' } };
        RUNNER_PLACES.forEach((p, i) => { p.near[i % 6] = 'Speaker'; p.near[(i + 3) % 6] = 'Boombox'; p.wall[0] = 'Speaker'; });
        const r = RunnerGame.prototype;
        wrap(r, 'update', function (run, dt) {
            const far = this.far;
            run(dt);
            this.far += (this.far - far) * 0.12;                         // the same road, a little faster
        });
    }

    if (has(() => GolfGame)) {
        // Horses kick with the back legs: they stand with their tail to the ball.
        const g = GolfGame.prototype;
        g._stance = function () {
            const b = this.ball, a = this.aim + 0.75, far = 104, x = b.x - Math.sin(a) * far, z = b.z - Math.cos(a) * far;
            return { x, z, a: Math.atan2(x - b.x, z - b.z) };
        };
        wrap(g, '_shoot', function (run) { run(); this._from = this.body.facing; this._swing = 0.42; });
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

    const brand = document.createElement('span'); brand.id = 'cb-brand'; brand.textContent = 'MODO CABALLO';
    const logo = document.getElementById('nav-logo');
    if (logo) logo.append(brand);

    window.Caballo = { wrap, tune, says, slowMo, hype, cool, drum, kit: KIT, tone, hiss, get rank() { return S.rank || 0; } };
})();
