// src/core/Powers.js
// A row of powers, on the keys 1 to 5 or a tap. Each game says which ones it has with
// `powers()`: a list of [id, seconds to wait]. What a power does is in the game, `use(id)`,
// and how long it lasts is counted here: `lasts(id)` is what is left of it.
//
// In Explorer they are a rule of the map ({ powers: ['turbo', 'ice'…] }), so a map
// can have its own or none.

(function () {
    'use strict';
    if (AGEdition.on) return;                                   // CABALLO MODE has its sampler
    const { wrap, hype, playing } = AGStyle, { sin, cos, hypot } = Math;

    const KINDS = window.AGPowers = {
        turbo: { icon: '⚡', name: 'Turbo', wait: 11 }, shield: { icon: '🛡️', name: 'Shield', wait: 15 }, ice: { icon: '🧊', name: 'Freeze everyone', wait: 16 },
        push: { icon: '💨', name: 'Push everything away', wait: 7 }, magnet: { icon: '🧲', name: 'Magnet', wait: 14 }, float: { icon: '🪂', name: 'Float', wait: 9 }
    };

    // ── The row ─────────────────────────────────────────────────────────────
    const box = document.createElement('div');
    box.id = 'fx-pads'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Powers');
    AGStyle.place(box);
    let of = null, list = [];
    function deal(g) {
        of = g; box.innerHTML = '';
        list = ((g.powers && g.powers()) || []).map(([id, wait], i) => {
            const k = KINDS[id], b = document.createElement('button');
            b.type = 'button'; b.dataset.id = id; b.title = k.name; b.setAttribute('aria-label', k.name); b.innerHTML = `<i>${k.icon}</i><kbd>${i + 1}</kbd>`;
            b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); hit(i); });
            b.addEventListener('click', (e) => { if (!e.detail) hit(i); });            // from the keyboard
            box.append(b);
            return { id, wait: wait || k.wait, left: 0, b };
        });
        g._power = {};
        if (window.AGI18n && AGI18n.apply) AGI18n.apply(box);
    }
    window.addEventListener('ag-round-ready', () => { if (window.game) deal(window.game); });
    const paused = () => typeof AGShell !== 'undefined' && AGShell.paused();
    function hit(i) {
        const p = list[i], g = window.game;
        if (!p || g !== of || g.demo || g.over || p.left > 0 || paused() || document.body.classList.contains('ag-feed') || (window.Live && window.Live.on)) return false;
        if (!g.started) { g.started = true; g._emit('ag-round-start'); }
        if (g.use(p.id) === false) { g.sound('deny'); return false; }
        p.left = p.wait; p.b.classList.remove('hit'); void p.b.offsetWidth; p.b.classList.add('hit');
        hype(3);
        return true;
    }
    KINDS.hit = (id) => hit(list.findIndex((p) => p.id === id));
    window.addEventListener('keydown', (e) => {
        if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '')) return;
        const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
        if (n) hit(Number(n[1]) - 1);
    });
    wrap(App.prototype, 'update', (run, dt) => {
        run(dt);
        const g = window.game;
        if (!g) return;
        if (g !== of) deal(g);
        document.body.classList.toggle('fx-pads', !!list.length && !g.demo && !g.over && !document.body.classList.contains('ag-feed'));
        if (!playing() || paused()) return;
        Object.keys(g._power).forEach((k) => { g._power[k] -= dt; });
        list.forEach((p) => { p.left = Math.max(0, p.left - dt); p.b.style.setProperty('--left', (p.left / p.wait).toFixed(3)); });
        list.forEach((p) => p.b.classList.toggle('ready', !(p.left > 0)));
    });
    Game.prototype.lasts = function (id) { return Math.max(0, (this._power && this._power[id]) || 0); };
    const last = (g, id, secs) => { (g._power = g._power || {})[id] = secs; };
    /** Where the player is, in any game. */
    const me = (g) => (g.id === 'RUNNER' ? { x: g.x, y: g.y, z: g.far } : g.id === 'GOLF' ? { x: g.ball.x, y: 0, z: g.ball.z } : g.playerPosition || g.character.position);
    const COLOR = { turbo: '#ff7a2e', shield: '#5bf0ff', ice: '#8fe9ff', push: '#ffffff', magnet: '#ff5c7a', float: '#c9a6ff' };
    function show(g, id) { const p = me(g); g.sound(id === 'ice' ? 'objective' : id === 'push' ? 'hit' : 'spring'); g.fx.wave(p.x, p.y, p.z, COLOR[id]); g.fx.burst(p.x, p.y - 80, p.z, COLOR[id], 14, 380, 10); }
    const drawShield = (p, r = 112) => { const t = millis() / 1000; push(); translate(p.x, p.y - 70, p.z); noStroke(); for (let i = 0; i < 3; i++) { push(); rotateY(t * 2 + i * 1.05); rotateX(i * 1.05); scale(r); fill('#5bf0ff'); emissiveMaterial('#5bf0ff'); AGShapes.draw({ shape: 'torus', r: 1, t: 0.03, n: 32 }); pop(); } pop(); emissiveMaterial(0, 0, 0); };
    KINDS.shieldAt = drawShield;
    KINDS.frost = (x, z, w, h) => { push(); translate(x, -h / 2, z); noFill(); stroke('#8fe9ff'); strokeWeight(4); box3(w, h); noStroke(); pop(); };
    const box3 = (w, h) => window.box(w, h, w);

    // ── Explorer (what they do to bosses and police is in Action.js) ────────
    const w = WalkerGame.prototype;
    w.powers = () => (MapPresets.now('WALKER').powers || []).filter((id) => KINDS[id]).map((id) => [id]);
    w.use = function (id) {
        show(this, id); if (id === 'push' && window.Net) window.Net.did('push');
        if (id !== 'push') last(this, id, { turbo: 5, shield: 6, ice: 4.2, magnet: 6 }[id]);
        else {
            this.fx.hit(14, 0); const p = this.playerPosition; [0, 1].forEach(() => this.fx.wave(p.x, p.y, p.z, '#ffffff'));
            (this.foes || []).forEach((f) => { if (f.out <= 0 && hypot(f.x - p.x, f.z - p.z) < 620) { f.out = 6; f.press = 1; this.fx.burst(f.x, -60, f.z, '#ffffff', 10, 280); this.fx.pop('💫', f.x, -150, f.z); } });
            if (this.action) this.action.blast(p, 620, 1);
        }
        return true;
    };
    wrap(w, 'update', function (run, dt) {
        const fast = this.lasts('turbo') > 0 ? 1.5 : 1, b = this.body, p = this.playerPosition;
        if (!this._pace) this._pace = [b.speed, b.sprint];
        const on = this.action && this.action.car ? [600, 930] : this._pace;
        b.speed = on[0] * fast; b.sprint = on[1] * fast;
        this.reach = this.lasts('magnet') > 0 ? 420 : 66;
        if (fast > 1 && Math.random() < 0.6) this.fx.dust(p.x, p.y, p.z, 1, '#ffb02e', 14);
        run(dt);
    });
    wrap(Foe.prototype, 'update', function (run, dt, player, falling, walls) {
        const g = window.game;
        if (!g || g.id !== 'WALKER' || !g.lasts) return run();
        if (g.lasts('ice') > 0) return null;
        const what = run(dt, player, falling, walls), car = g.action && g.action.car;
        if (what !== 'hit') return what;
        if ((car || g.lasts('turbo') > 0) && g.body.pace > 420) { this.out = 6; this.press = 1; g.fx.hit(9, 0); g.fx.burst(this.x, -60, this.z, '#ffffff', 12, 300); g.fx.pop('💫', this.x, -150, this.z); return null; }
        return g.lasts('shield') > 0 ? null : what;
    });
    wrap(w, '_drawQuest', function (run) {
        run();
        if (this.lasts('shield') > 0) drawShield(this.playerPosition, this.action && this.action.car ? 190 : 112);
        if (this.lasts('ice') > 0) (this.foes || []).forEach((f) => { if (f.out <= 0) KINDS.frost(f.x, f.z, 120, 150); });
    });

    // ── Platform: a parachute, a magnet, and everybody still ────────────────
    const l = PlatformGame.prototype;
    l.powers = () => [['float'], ['magnet'], ['ice']];
    l.use = function (id) { if (id === 'float' && this.body.grounded) { this.body.vy = -this.body.jumpSpeed; this.body.grounded = false; this.body.launched = true; } last(this, id, { float: 2.6, magnet: 6, ice: 5 }[id]); show(this, id); return true; };
    wrap(l, 'update', function (run, dt) {
        const b = this.body, heavy = b.gravity, was = b.airControl;
        this.reach = this.lasts('magnet') > 0 ? 380 : 62;
        if (this.lasts('float') > 0) { b.gravity = heavy * 0.42; b.airControl = 1; if (b.vy > 170) b.vy = 170; }
        run(dt);
        b.gravity = heavy; b.airControl = was;
    });
    wrap(l, '_danger', function (run, dt) { return this.lasts('ice') > 0 ? false : run(dt); });
    wrap(l, 'draw', function (run) {
        run();
        const p = this.body.pos, t = millis() / 1000;
        if (this.lasts('float') > 0) { push(); translate(p.x, p.y - 236, p.z); rotateZ(sin(t * 4) * 0.08); noStroke(); emissiveMaterial(40, 20, 60); for (let i = 0; i < 6; i++) { push(); rotateY(i * PI / 3); fill(i % 2 ? '#ffffff' : '#c084fc'); translate(34, 0, 0); scale(46, 26, 34); sphere(1, 12, 8); pop(); } emissiveMaterial(0, 0, 0); pop(); }
        if (this.lasts('ice') > 0) this.foes.forEach((f) => { if (f.out <= 0) { push(); translate(f.x, f.y, f.z); KINDS.frost(0, 0, 96, 116); pop(); } });
    });

    // ── Runner ──────────────────────────────────────────────────────────────
    const r = RunnerGame.prototype;
    r.powers = () => [['magnet'], ['shield'], ['push']];
    r.use = function (id) {
        show(this, id);
        if (id === 'push') { this.fx.hit(12, 0); this.rows.forEach((q) => { const d = q.z - this.far; if (d > -40 && d < 1500 && !q.done) { q.done = q.gone = true; this.fx.burst(this.x, -60, q.z, '#ffffff', 9, 420, 11); } }); if (this.fix && this.fix.row.gone) this.fix = null; }
        else { last(this, id, { magnet: 7, shield: 5 }[id]); if (id === 'shield') this.safe = Math.max(this.safe, 5); }
        return true;
    };

    // ── Drift: the rivals feel them ─────────────────────────────────────────
    const d = DriftGame.prototype;
    d.powers = () => [['turbo', 14], ['push', 9], ['ice', 20]];
    d.use = function (id) {
        const p = this.character.position; show(this, id);
        if (id === 'turbo') { const a = this.character.rotation, v = Math.max(this.boostSpeed, hypot(this.vel.x, this.vel.z)); this.boost = 1; this.vel.x = sin(a) * v; this.vel.z = cos(a) * v; this.fx.shake = 8; }
        else if (id === 'ice') last(this, 'ice', 2.6);
        else { this.fx.hit(12, 0); (this.rivals || []).forEach((q) => { if (hypot(q.x - p.x, q.z - p.z) < 700) { q.v *= 0.2; q.push += (q.side > 0 ? 1 : -1) * 170; this.fx.burst(q.x, -60, q.z, '#ffffff', 10, 320); } }); }
        return true;
    };
    wrap(d, '_drive', function (run, q, dt) { if (dt && this.lasts && this.lasts('ice') > 0) { q.v = 0; return; } run(q, dt); });
    wrap(d, '_drawRace', function (run) { run(); if (this.lasts('ice') > 0) (this.rivals || []).forEach((q) => KINDS.frost(q.x, q.z, 170, 170)); });

    // ── Golf: the hole pulls, once in each hole ─────────────────────────────
    const o = GolfGame.prototype;
    o.powers = () => [['magnet', 9999]];
    o.use = function (id) { if (!this.rolling) return false; last(this, id, 2.5); show(this, id); return true; };
    wrap(o, '_roll', function (run, dt) {
        const b = this.ball, dx = this.hole.x - b.x, dz = this.hole.z - b.z, far = hypot(dx, dz) || 1;
        if (this.lasts('magnet') > 0 && far < 420) { b.vx += (dx / far * 260 - b.vx) * Math.min(1, 3.2 * dt); b.vz += (dz / far * 260 - b.vz) * Math.min(1, 3.2 * dt); }
        run(dt);
    });

    // The keys of each game, for its first screen.
    ['PLATFORM', 'RUNNER', 'DRIFT', 'GOLF', 'WALKER'].forEach((id) => { const def = GameRegistry.get(id); if (def) def.keys = [...def.keys, [id === 'GOLF' ? '1' : id === 'WALKER' ? '1–5' : '1–3', '⚡', 'Powers'], ...(/WALKER|DRIFT/.test(id) ? [['M', '🗺️', 'Map']] : [])]; });
})();
