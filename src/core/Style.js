// src/core/Style.js
// How every game feels, on top of the same classes:
//
//   body     jumps twice, with a flip; running into small things sends them flying
//   style    every trick fills a meter with five ranks, and a hit empties it
//   screen   slow motion for the great moments, speed lines, rings of light,
//            and one game melts into the next
//
// An edition changes the words and the sounds (`ranks`, `gold`, `on`), not the rules.

(function () {
    'use strict';

    const has = (get) => { try { return !!get(); } catch (e) { return false; } };
    const calm = () => CONFIG.settings.reduceMotion;
    /** Put something around a method of a class. fn(original, ...arguments), with `this`. */
    const wrap = (proto, name, fn) => { const was = proto[name]; proto[name] = function (...a) { return fn.call(this, (...b) => was.apply(this, b.length ? b : a), ...a); }; };
    const editing = () => !!(window.Live && window.Live.on);
    const playing = () => { const g = window.game; return !!g && !g.demo && g.started && !g.over && !editing() && !document.body.classList.contains('ag-feed'); };

    // ── The meter ───────────────────────────────────────────────────────────
    const AT = [3, 8, 16, 28, 44], LASTS = 4.5, plain = has(() => AGAudio) ? AGAudio.play.bind(AGAudio) : () => {};
    let points = 0, left = 0, rank = 0, slow = 0, speed = 0;
    const lines = document.createElement('div'), meter = document.createElement('div');
    lines.id = 'fx-lines'; lines.setAttribute('aria-hidden', 'true');
    meter.id = 'fx-hype'; meter.dataset.rank = 0; meter.setAttribute('aria-hidden', 'true'); meter.innerHTML = '<b></b><i></i>';
    /** These files load before the page has a body. */
    const place = (...els) => (document.body ? document.body.append(...els) : document.addEventListener('DOMContentLoaded', () => document.body.append(...els)));
    place(lines, meter);

    const S = window.AGStyle = {
        ranks: ['👍', '😎', '🤩', '🔥', '👑'], gold: '#ffd24a',
        /** What it sounds like: rank(n) going up, trick() in the air. */
        on: { rank: (n) => plain(n > 3 ? 'objective' : 'collect'), trick: () => {} },
        /** A sound of the games, as points. */
        trick: (name) => { if (TRICK[name]) hype(TRICK[name]); },
        wrap, place, playing, cool, slowMo, hype,
        get rank() { return rank; }
    };

    function slowMo(s) { if (!calm()) slow = Math.max(slow, s); }
    function hype(n) {
        if (!playing()) return;
        points += n; left = LASTS;
        const now = AT.filter((k) => points >= k).length;
        if (now <= rank) return;
        rank = now;
        const g = window.game, p = g.playerPosition || (g.character && g.character.position);
        meter.dataset.rank = rank;
        meter.querySelector('b').textContent = S.ranks[rank - 1];
        meter.classList.remove('hit'); void meter.offsetWidth; meter.classList.add('hit');
        if (rank > 2) slowMo(0.22);
        S.on.rank(rank);
        if (p && g.fx) { g.fx.burst(p.x, p.y - 70, p.z, S.gold, 12 + rank * 5, 420, 11); g.fx.wave(p.x, p.y, p.z, S.gold); }
    }
    function cool() { points = 0; left = 0; rank = 0; meter.dataset.rank = 0; }
    ['ag-round-ready', 'antigravity-game-change'].forEach((n) => window.addEventListener(n, cool));

    // What the games already say with a sound is worth something.
    const TRICK = { collect: 1, spring: 2, objective: 3, victory: 6 };
    if (has(() => AGAudio)) wrap(AGAudio, 'play', (play, name) => { play(); S.trick(name); });

    // ── Effects ─────────────────────────────────────────────────────────────
    const fx = GameFx.prototype;
    wrap(fx, 'hit', function (run, amount = 18, flash = 90) { if (flash > 40) cool(); else hype(1); slowMo(flash > 40 ? 0.2 : 0.07); run(); });
    /** A ring of light that opens on the ground. */
    fx.wave = function (x, y, z, color = S.gold) { (this.waves = this.waves || []).push({ x, y, z, color, age: 0 }); if (this.waves.length > 4) this.waves.shift(); };
    wrap(fx, 'update', function (run, dt) { run(); this.waves = (this.waves || []).filter((w) => (w.age += dt) < 0.45); });
    wrap(fx, 'clear', function (run) { run(); this.waves = []; });
    wrap(fx, 'draw', function (run) {
        (this.waves || []).forEach((w) => {
            const k = w.age / 0.45, r = 40 + 190 * Math.sqrt(k);
            push(); noStroke(); translate(w.x, w.y - 4, w.z); rotateX(HALF_PI); scale(r, r, 60 * (1 - k)); fill(w.color); emissiveMaterial(w.color); AGShapes.draw({ shape: 'torus', r: 1, t: 0.05, n: 36 }); pop();
        });
        run();
    });

    // ── The body: twice in the air, with a flip ─────────────────────────────
    const b = Body.prototype;
    wrap(b, 'update', function (run, dt, want, world, input = {}) {
        if (this.grounded) this._again = true;
        const g = window.game, again = input.jump && !this.grounded && this._again && this._sinceGround >= 0.11 && !this.heavy && !(g && g.demo && !AGEdition.on);
        if (again) {
            this._again = false; this.vy = -this.jumpSpeed * 0.92; this.launched = false; this._flip = 0.0001;
            input = { ...input, jump: false };
            hype(1);
        }
        run(dt, want, world, input);
        if (again) { this.jumped = true; S.on.trick(); }
        if (this._flip) { this._flip += dt / 0.5; if (this._flip >= 1 || this.grounded) this._flip = 0; }
        // On four legs you are longer than a person: in front of a wall it is drawn a
        // little further back, so the head never goes in.
        let back = 0;
        if (world.walls && CONFIG.meta.skin === 'quadruped') {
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

    // ── Every frame ─────────────────────────────────────────────────────────
    function frame(dt) {
        const g = window.game;
        if (!g) return;
        const live = playing(), body = g.body, race = !!g.vel;
        let fast = 0;
        if (live) {
            if (race) fast = Math.hypot(g.vel.x, g.vel.z) / 760;
            else if (g.id === 'RUNNER') fast = g.pace / 1050;
            else if (body && g.id !== 'PUZZLE') fast = body.pace / 760;
            // Red hot: the feet leave fire behind.
            const p = race ? g.character.position : body && body.pos;
            if (rank > 2 && p && g.fx && fast > 0.4 && g.fx.bits.length < 60) g.fx.bits.push({ x: p.x + (Math.random() - 0.5) * 34, y: p.y - 6, z: p.z + (Math.random() - 0.5) * 34, vx: 0, vy: -70, vz: 0, life: 0.45, age: 0, size: 20 + rank * 3, color: Math.random() < 0.5 ? S.gold : '#ff5a36', g: -120 });
        }
        speed += (fast - speed) * (1 - Math.exp(-6 * dt));
        lines.style.opacity = calm() || !live ? 0 : Math.max(0, Math.min(0.75, (speed - 0.5) * 1.7)).toFixed(2);
        if (left > 0 && live) { left -= dt; if (left <= 0) cool(); }
        meter.classList.toggle('on', live && rank > 0);
        meter.style.setProperty('--left', Math.max(0, left / LASTS).toFixed(3));
    }
    wrap(App.prototype, 'update', function (run, dt) { frame(dt); if (slow > 0) { slow -= dt; run(dt * 0.25); } else run(dt); });

    // ── From one game to the next ───────────────────────────────────────────
    // The last picture of one melts into the next, once that one has drawn.
    window.addEventListener('antigravity-game-change', () => {
        const from = document.querySelector('canvas.p5Canvas');
        if (!from || document.querySelector('.fd-still, .fx-melt')) return;
        const still = document.createElement('canvas');
        still.className = 'fx-melt'; still.width = Math.round(from.width / 2); still.height = Math.round(from.height / 2);
        try { still.getContext('2d').drawImage(from, 0, 0, still.width, still.height); } catch (e) { return; }
        document.body.append(still);
        const first = frameCount, began = performance.now();
        (function wait() {
            if (frameCount - first < 4 && performance.now() - began < 1500) { requestAnimationFrame(wait); return; }
            still.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: calm() ? 'none' : 'scale(1.06)' }], { duration: calm() ? 1 : 520, easing: 'ease-in-out', fill: 'forwards' });
            setTimeout(() => still.remove(), 560);
        })();
    });

    // ── Explorer: at full speed, what is small enough flies away ────────────
    // Not what holds a gem or a flag, and everything is back in the next round.
    const w = WalkerGame.prototype, D = DriftGame.prototype;
    w.rush = 480;                                 // from this speed on
    w._tidy = function () { if (this._flying) D._tidy.call(this); };
    w._trample = function (dt) {
        const p = this.playerPosition, body = this.body, env = this.environment;
        this._flying = this._flying || [];
        D._fly.call(this, dt);
        if (body.pace < this.rush || !body.grounded || p.y < -20 || this._interiorState.active) return;
        const keep = [...env.getCollectibles(), ...env.getObjectives()];
        for (let i = env._solids.length - 1; i >= 0; i--) {
            const o = env._solids[i], h = o.collision.aabb.halfExtents;
            if (Math.abs(o.pos.x - p.x) > h.x + body.radius + 32 || Math.abs(o.pos.z - p.z) > h.z + body.radius + 32) continue;
            if (Math.min(h.x, h.z) > 58 || Math.max(h.x, h.z) > 110 || String(o.assetId).startsWith('__') || /^(Tree|Pine|Birch|Palm|Tank|Fence)_/.test(o.assetId)) continue;
            if (keep.some((k) => Math.hypot(k.pos.x - o.pos.x, k.pos.z - o.pos.z) < 150)) continue;
            env._solids.splice(i, 1);
            this._flying.push({ o, home: { ...o.pos }, turn: { ...o.rot }, vx: body.vx * 1.6 + (Math.random() - 0.5) * 240, vy: -420, vz: body.vz * 1.6 + (Math.random() - 0.5) * 240, age: 0 });
            this.sound('hit'); this.fx.hit(7, 0); this.fx.burst(o.pos.x, -40, o.pos.z, S.gold, 8, 280, 7);
        }
    };
    wrap(w, 'restart', function (run) { this._tidy(); run(); });
    wrap(w, 'updateMapData', function (run) { this._tidy(); run(); });
    wrap(w, 'enterInterior', function (run) { this._tidy(); return run(); });
    wrap(w, 'update', function (run, dt) { run(dt); this._trample(dt); });
    wrap(D, '_scoreSlide', function (run) { const was = this.combo; run(); if (this.combo > was) { const p = this.character.position; hype(3); this.fx.wave(p.x, p.y, p.z, '#ff3d6e'); } });

    // ── Runner: twice in the air too ────────────────────────────────────────
    const r = RunnerGame.prototype;
    wrap(r, 'update', function (run, dt) {
        const i = this.input, press = i.taps.Space || i.taps.KeyW || i.taps.ArrowUp || this._swipe === 'up';
        if (this.y >= 0) this._again = true;
        else if (press && this._again && !(this.form && this.form.fly) && !(this.demo && !AGEdition.on)) { this._again = false; this.vy = -610; this.body._flip = 0.0001; S.on.trick(); hype(1); this.fx.wave(this.x, this.y, this.far); }
        if (this.body._flip) { this.body._flip += dt / 0.45; if (this.body._flip >= 1 || this.y >= 0) this.body._flip = 0; }
        run(dt);
    });
    wrap(r, '_meet', function (run) { const was = this.combo; run(); if (this.combo > was) hype(1); });
    wrap(r, '_become', function (run, id) { run(id); if (id) { hype(4); slowMo(0.2); } });
    wrap(GolfGame.prototype, '_shoot', function (run) { const p = this.power; run(); if (p > 0.7 && !this.demo) { hype(2); slowMo(0.12); } });

    if (!AGEdition.on) { const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'src/ui/feel.css'; document.head.append(css); }
})();
