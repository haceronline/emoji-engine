// src/caballo/Mundo.js
// MUNDO CABALLO: the open world, and the game to win. It plays on any map of the
// Explorer; its own is 'walker-ciudad-constitucion'.
//
//   💪 gallop through the hoops      🦏 find beborrones, each one brings a botonazo
//   👹 CABEZA DE DOMPE               💰 $3000
//   👹 EL CARA DE L.                 🎧 the four horses that play something
//   🐸 the twelve dimensions, and 👁️ the satellite that watches: both in Lore.js
//
// With the crew together you go and make the beat (Beat.js), and that is the game to win.
// Fences are rails: jump on one and slide.
//
// Around that: cars to take (E), chirimikis, police with its stars, hot dogs that
// heal. Nobody loses for good: without hearts you wake up on the plaza, poorer.
// Everything of a round lives in game.mundo.

(function () {
    'use strict';
    if (typeof WalkerGame === 'undefined') return;
    const { wrap, drum, hype, slowMo } = window.Caballo, B = window.Botonazos, F = window.Fauna, L = window.Lore, GOLD = AGEdition.GOLD;
    const { sin, cos, max, min, abs, hypot, floor, random, atan2 } = Math, PLOT = 640;
    const HEARTS = 5, RICH = 3000, FAUNA = 7, DIZZY = 3;
    // Plots [x, y] of the map, 0 to 7
    const PLACE = {
        hoops: [[5, 5], [5, 3], [5, 2], [3, 2], [2, 2], [2, 4], [2, 6], [5, 6]],
        cepas: { rino: [4, 5], rombo: [2, 3], eje: [3, 1], axis: [10, 0], rongo: [13, 0], tlacuache: [12, 6], ecus: [1, 5], caricatura: [4, 7], gato: [9, 6] },
        food: [[4, 3], [5, 0], [1, 2], [6, 5], [2, 7], [10, 4], [13, 3], [10, 2]], fans: [[4, 4], [3, 2], [5, 4], [2, 5], [4, 2], [6, 5], [2, 1], [5, 6], [9, 4], [10, 5], [12, 2], [14, 4], [11, 6], [8, 1]],
        dompe: [1, 0.6], cara: [6.5, 6.5], ojo: [6.5, 6.5], cup: [4, 3]
    };
    const STEPS = [
        { id: 'hoops', icon: '💪', name: 'Work out' }, { id: 'fauna', icon: '🦏', name: 'Find the beborrones' }, { id: 'dompe', icon: '👹', name: 'CABEZA DE DOMPE' },
        { id: 'zeta', icon: '🐸', name: 'Twelve dimensions' }, { id: 'cash', icon: '💰', name: 'Make money' }, { id: 'cara', icon: '👺', name: 'EL CARA DE L.' }, { id: 'ojo', icon: '👁️', name: 'EL CABALLERO NEGRO' }, { id: 'crew', icon: '🎧', name: 'Your crew' }
    ];
    const far = (a, b) => hypot(a.x - b.x, a.z - b.z);
    const toward = (now, to, k) => { let d = (to - now) % TWO_PI; if (d > PI) d -= TWO_PI; if (d < -PI) d += TWO_PI; return now + d * k; };

    // The arch over the road at the way into town.
    let board = null;
    function welcome() {
        if (!board) {
            board = createGraphics(1024, 208); board.pixelDensity(1);
            const c = board.drawingContext, tube = (color, core, draw) => { [[34, 0.8], [14, 1]].forEach(([blur, a]) => { c.shadowColor = color; c.shadowBlur = blur; c.globalAlpha = a; c.strokeStyle = c.fillStyle = color; draw(); }); c.shadowBlur = 0; c.globalAlpha = core; c.strokeStyle = c.fillStyle = '#fff'; draw(); c.globalAlpha = 1; };
            c.fillStyle = '#120d1c'; c.fillRect(0, 0, 1024, 208); c.textAlign = 'center';
            c.lineWidth = 7; tube(Neon.TEAL, 0.35, () => { c.beginPath(); c.roundRect(20, 20, 984, 168, 26); c.stroke(); });
            c.font = '700 38px system-ui, sans-serif'; tube(Neon.CREAM, 0.6, () => c.fillText('BIENVENIDOS A', 512, 72));
            c.font = 'italic 900 88px "Arial Black", Impact, sans-serif'; tube(Neon.RED, 0.62, () => c.fillText('CD. CONSTITUCIÓN', 512, 158, 920));
        }
        noStroke(); emissiveMaterial(0, 0, 0); fill('#2b2830');
        [-1, 1].forEach((k) => { push(); translate(k * 285, -160, 0); cylinder(13, 320, 12, 1); pop(); });
        push(); translate(0, -295, 0); fill('#17151c'); box(620, 130, 22);
        [0, PI].forEach((r) => { push(); rotateY(r); translate(0, 0, 12.5); noLights(); texture(board); plane(616, 126); pop(); });
        pop(); fill(255);
    }

    // The horses of the town are regulars of the chat of BBOLIVE: the nicknames they sign with, never a full name.
    // Every visit you meet others. To add or take one out, this is the only place.
    const BEBORRONES = ['Rombo Junior', 'Jalil', 'John Bastard', 'Midas', 'Nico Woody', 'DJ Bars', 'Romars', 'Chechone', 'Red Hood', 'Nani DMX', 'Pez Fugo', 'Lisario', 'Vegard', 'Sweet Anger', 'Jaliloco', 'Historia y Juegos'];
    const NAMED = 9, tags = {}, turn = floor(Math.random() * BEBORRONES.length);
    function baptize(g) {
        const all = [...g._npcs, ...(g.street ? g.street.people.filter((n) => /^walk_/.test(n.id)) : [])];
        let horses = all.filter((n) => n.animal === 'horse');
        all.filter((n) => /^walk_/.test(n.id) && n.animal !== 'horse').slice(0, max(0, NAMED - horses.length)).forEach((n) => { n.animal = 'horse'; });
        horses = all.filter((n) => n.animal === 'horse').slice(0, BEBORRONES.length);
        horses.forEach((n, i) => { n.nick = BEBORRONES[(turn + i) % BEBORRONES.length]; n.dress = AGEdition.horse((turn + i) % 6, CONFIG); });
        return horses;
    }
    /** The name over the head, always facing you. */
    function tag(name) {
        let q = tags[name];
        if (!q) {
            q = tags[name] = createGraphics(512, 96); q.pixelDensity(1);
            const c = q.drawingContext, font = 'italic 900 50px "Arial Black", Impact, sans-serif'; c.font = font; q.wide = min(512, c.measureText(name).width + 56); c.fillStyle = '#120d1c'; c.fillRect(0, 0, 512, 96); c.fillStyle = GOLD; c.fillRect(0, 88, 512, 8);
            c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = font; c.fillStyle = '#ffffff'; c.save(); c.scale(512 / q.wide, 1); c.fillText(name, q.wide / 2, 46, q.wide - 40); c.restore();
        }
        push(); noStroke(); noLights(); texture(q); plane(q.wide * 0.3, 28.8); pop(); fill(255);
    }

    class Mundo {
        constructor(g) {
            this.g = g; this.t = 0; this.points = 0; this.fallen = 0; this.hoop = 0; this.heat = 0; this.calm = 0;
            this.shield = this.turbo = this.ice = this.pound = 0;
            this.beat = {}; this.car = null; this.parked = []; this.cops = []; this.shots = []; this.waves = []; this.pals = [];
            this._flood();
            this.wide = sizeOf(g.environment._ground)[0];
            const taken = [], free = (q, r) => { const s = this.spot(q, r, taken); taken.push(s); return s; };
            this.bosses = {
                dompe: this.boss('dompe', 'CABEZA DE DOMPE', this.spot(PLACE.dompe, 190), 8),
                cara: this.boss('cara', 'EL CARA DE L.', this.spot(PLACE.cara, 190), 12),
                ojo: this.boss('ojo', 'EL CABALLERO NEGRO', this.spot(PLACE.ojo, 190), 3)
            };
            this.hoops = PLACE.hoops.map((q) => this.spot(q, 90));
            this.cup = this.spot(PLACE.cup, 80); taken.push(this.cup);
            this.parked.push({ x: -1900, z: 1400, up: false, facing: PI / 2, shade: 3, pickup: true });          // the black one, yours to take; away from coins and streets
            if (this.wide > 8) this.parked.push({ ...this.spot([15, 7], 130), up: false, facing: PI / 2, shade: 1, low: true });
            this.cepas = Object.entries(PLACE.cepas).map(([id, q], n) => ({ id, n, ...free(q, 80), found: false, facing: 0, run: 0, memo: {} }));
            this.crew = Crew.ALL.map((c) => { const at = free(c.plot, 90); return { ...c, ...at, home: at, facing: 0, steps: 0, tired: 0, told: 0 }; });
            this.food = PLACE.food.map((q) => ({ ...free(q, 60), wait: 0 }));
            this.fans = PLACE.fans.map((q, n) => this.fan(free(q, 50), n));
            L.start(this, free);
        }

        boss(id, name, home, hp) { return { id, name, x: home.x, z: home.z, home, hp, of: hp, state: 'sleep', at: 0, inv: 0, facing: 0, phase: 1, turn: 0, head: 0, memo: {} }; }
        fan(at, n, guard = false) { return { n, guard, x: at.x, z: at.z, home: { ...at }, facing: n, pace: 0, steps: 0, t: 0, fly: 0, gone: 0, shot: 2 + n % 3 }; }

        /** Every tile you can get to from where you start. */
        _flood() {
            const env = this.g.environment, o = env._ground ? env._ground.pos : { x: -2560, z: -2560 }, p = this.g.playerPosition, [NX, NZ] = env._ground ? AGTerrain.plotsOf(env._ground).map((n) => n * 8) : [64, 64], cell = (v, n) => max(0, min(n - 1, floor(v / 80)));
            const first = cell(p.z - o.z, NZ) * NX + cell(p.x - o.x, NX), list = [first], seen = new Set(list);
            for (let i = 0; i < list.length; i++) {
                const x = list[i] % NX, z = floor(list[i] / NX);
                [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => {
                    const X = x + a, Z = z + b, k = Z * NX + X;
                    if (X < 0 || Z < 0 || X >= NX || Z >= NZ || seen.has(k)) return;
                    const wx = o.x + X * 80 + 40, wz = o.z + Z * 80 + 40, f = env.resolveCircleBlocksXZ(wx, wz, 42);
                    if (hypot(f.x - wx, f.z - wz) < 1) { seen.add(k); list.push(k); }
                });
            }
            this.reach = (x, z) => seen.has(cell(z - o.z, NZ) * NX + cell(x - o.x, NX));
        }

        /** A place to stand in a plot, with r around it, away from the ones taken. */
        spot([px, py], r = 70, taken = []) {
            const env = this.g.environment, o = env._ground ? env._ground.pos : { x: -2560, z: -2560 }, cx = o.x + (px + 0.5) * PLOT, cz = o.z + (py + 0.5) * PLOT;
            for (let size = r; size > 30; size *= 0.75) for (let d = 0; d < 900; d += 70) for (let i = 0; i < (d ? 12 : 1); i++) {
                const x = cx + sin(i * 0.5236) * d, z = cz + cos(i * 0.5236) * d, f = env.resolveCircleBlocksXZ(x, z, size);
                if (hypot(f.x - x, f.z - z) < 1 && this.reach(x, z) && !taken.some((t) => hypot(t.x - x, t.z - z) < 170)) return { x, z };
            }
            return { x: cx, z: cz };
        }

        // ── Where the game is ───────────────────────────────────────────────
        get found() { return 1 + this.cepas.filter((c) => c.found).length; }           // the first one is you
        done(id) { return id === 'hoops' ? this.hoop >= this.hoops.length : id === 'fauna' ? this.found >= FAUNA : id === 'cash' ? !!this.rich : id === 'zeta' ? L.open(this) >= L.ALL : !!this.beat[id]; }
        get step() { const i = STEPS.findIndex((s) => !this.done(s.id)); return i < 0 ? STEPS.length : i; }
        get now() { return STEPS[this.step] || null; }
        get fight() { return Object.values(this.bosses).find((b) => b.state !== 'sleep' && b.state !== 'gone') || null; }

        /** What the arrow on the floor points at. */
        target() {
            const p = this.g.playerPosition, near = (list) => list.reduce((a, b) => (!a || far(b, p) < far(a, p) ? b : a), null), s = this.now;
            if (this.fight) return this.fight.id === 'ojo' ? L.target(this, 'ojo', near) : this.fight;
            if (!s) return null;
            if (this.trip > 0) return L.target(this, 'zeta', near);
            if (s.id === 'zeta' || s.id === 'ojo') return L.target(this, s.id, near);
            if (s.id === 'hoops') return this.hoops[this.hoop];
            if (s.id === 'crew') return near(this.crew.filter((c) => !Crew.has(c.id)));
            if (s.id === 'fauna') return near(this.cepas.filter((c) => !c.found));
            if (s.id === 'cash') { const c = near(this.g.environment.getCollectibles().filter((o) => !o.metadata.collected && this.reach(o.pos.x, o.pos.z)).map((o) => o.pos)); return c || near(this.fans); }
            return this.bosses[s.id];
        }

        check() {
            const s = this.step;
            if (this._step === undefined) this._step = s;
            if (s === this._step) return;
            this._step = s;
            const p = this.g.playerPosition, next = this.now;
            this.score(100); this.g.sound('objective'); this.g.fx.wave(p.x, 0, p.z, GOLD); slowMo(0.25);
            if (next) this.g.fx.pop(`✅ › ${next.icon}`, p.x, p.y - 210, p.z, true);
        }

        score(n) { if (!this.g.demo) this.points += n; }

        // ── Trouble ─────────────────────────────────────────────────────────
        get stars() { return min(3, floor(this.heat)); }
        crime(n) { if (this.g.demo || this.done('crew')) return; const was = this.stars; this.heat = min(3.99, this.heat + n); this.calm = 0; if (this.stars > was) { this.g.sound('alert'); const p = this.g.playerPosition; this.g.fx.pop('🚨' + '⭐'.repeat(this.stars), p.x, p.y - 200, p.z, true); } }

        hurt(from, push = 700) {
            const g = this.g, p = g.playerPosition, b = g.body;
            if (g.safe > 0 || g.over || g.demo) return false;
            const d = far(p, from) || 1;
            if (this.shield > 0) { g.safe = 0.5; g.fx.pop('🛡️', p.x, p.y - 190, p.z); drum('bell'); return false; }
            g.safe = 1.7; g.lives[0] -= 1;
            b.vx = (p.x - from.x) / d * push; b.vz = (p.z - from.z) / d * push; b.vy = -300; b.grounded = false;
            g.sound('hit'); g.fx.hit(20, 110); g.fx.pop('💔', p.x, p.y - 190, p.z, true);
            if (g.lives[0] <= 0) this.fall();
            return true;
        }

        /** No hearts: up again on the plaza, with less money. */
        fall() {
            const g = this.g, at = this.spot([4, 3], 90, [this.cup]);
            this.fallen += 1; this.heat = 0; this.cops = []; this.shots = []; this.waves = []; this.car = null;
            g.cash = floor(g.cash * 0.8);
            Object.values(this.bosses).forEach((b) => { if (b.state !== 'gone' && b.state !== 'sleep') { b.state = 'sleep'; b.x = b.home.x; b.z = b.home.z; b.hp = min(b.of, b.hp + 1); } });
            this.fans = this.fans.filter((c) => !c.guard);
            g.lives[0] = g.lives[1]; g.safe = 2.5;
            g.body.place(at.x, g.getFloorHeightAt(at.x, at.z), at.z, 0); g.camera._cut = true;
            B.shout('Me está llevando la…'); B.play('llevando');
        }

        // ── Hits given ──────────────────────────────────────────────────────
        knock(e, from, power = 760) {
            const d = far(e, from) || 1;
            e.fly = 1.3; e.gone = 11; e.vx = (e.x - from.x) / d * power; e.vz = (e.z - from.z) / d * power; e.y = -10; e.vy = -480;
            this.g.fx.burst(e.x, -70, e.z, '#ffffff', 10, 260); drum('snare');
        }
        /** Everyone around a point: chirimikis and police fly, a boss loses `dmg`. */
        blast(at, r, dmg = 1) {
            this.cops.forEach((c) => { if (!(c.fly > 0) && far(c, at) < r) { this.knock(c, at, 900); this.g.earn(50, c.x, -170, c.z); } });
            this.fans.forEach((c) => { if (!(c.fly > 0) && !c.gone && far(c, at) < r) { this.knock(c, at, 900); this.g.earn(10, c.x, -150, c.z); } });
            const b = this.fight;
            if (b && far(b, at) < r + 90) this.wound(b, dmg);
        }
        wound(b, n) {
            if (b.inv > 0 || b.state === 'intro' || b.state === 'gone' || (b.id === 'ojo' && b.state !== 'dizzy')) return false;
            const g = this.g;
            b.hp -= n; b.inv = 1.1;
            g.sound('hit'); g.fx.hit(16, 0); slowMo(0.16); hype(4); this.score(25 * n);
            g.fx.burst(b.x, -200, b.z, b.id === 'dompe' ? '#2f8f4e' : GOLD, 20, 460, 12); g.fx.pop(`💥 ${n > 1 ? `×${n}` : ''}`, b.x, -330, b.z, true);
            if (b.hp <= 0) this.beaten(b);
            else if (b.id === 'dompe' && L.headOf(b.hp) !== b.head) {                   // the head it had comes off, and there is another one under it
                b.head = L.headOf(b.hp); b.state = 'intro'; b.at = 1.5; this.shots = []; this.waves = [];
                B.shout(L.HEADS[b.head], true); drum('horn'); g.fx.burst(b.x, -280, b.z, '#4a4f5c', 26, 620, 15); g.fx.wave(b.x, 0, b.z, '#ff2e3d');
            }
            else if (b.id === 'cara' && b.phase === 1 && b.hp <= 6) {                  // the wig flies away
                b.phase = 2; b.state = 'intro'; b.at = 1.7; b.wig = { y: -330, vy: -760, a: 0 };
                B.shout('CARA DE PERRO', true); drum('neigh'); this.guards(b, 2);
            }
            return true;
        }
        beaten(b) {
            const g = this.g;
            b.state = 'gone'; this.beat[b.id] = true; this.shots = []; this.waves = [];
            this.fans.forEach((c) => { if (c.guard) this.knock(c, b); });
            g.sound('victory'); slowMo(0.8); hype(20); this.score(500);
            for (let i = 0; i < 4; i++) g.fx.burst(b.x, -80 - i * 70, b.z, [GOLD, '#ff2e63', '#ffffff', '#3ddc84'][i], 16, 620, 16);
            g.fx.wave(b.x, 0, b.z, GOLD); g.earn(500, b.x, -300, b.z);
            g.lives[0] = g.lives[1];
            B.shout('¡A huevo!'); B.play('huevo');
        }
        guards(b, n) { for (let i = 0; i < n; i++) { const a = i / n * TWO_PI + 0.6, c = this.fan({ x: b.x + sin(a) * 230, z: b.z + cos(a) * 230 }, i + 20, true); this.fans.push(c); } }

        // ── Frame ───────────────────────────────────────────────────────────
        update(dt) {
            const g = this.g, p = g.playerPosition, b = g.body;
            this.t += dt;
            if (g.started && !this.hello && !g.demo) { this.hello = true; B.shout('Ciudad Constitución', true); B.play('ciudad'); }
            ['shield', 'turbo', 'ice'].forEach((k) => { this[k] = max(0, this[k] - dt); });
            B.tick(dt);
            const fast = this.turbo > 0 ? 1.45 : 1, car = this.car;
            b.speed = (car ? 600 : 360) * fast; b.sprint = (car ? 930 : 690) * fast; b.jumpSpeed = car ? 420 : 700; b.radius = car ? 58 : 30;
            if (this.turbo > 0 && random() < 0.6) g.fx.dust(p.x, p.y, p.z, 1, '#ffb02e', 14);
            if (this.pound > 0) { this.pound -= dt; this._beat = (this._beat || 0) - dt; if (this._beat <= 0) { this._beat = 0.36; drum('kick'); g.fx.hit(12, 0); g.fx.wave(p.x, p.y, p.z, '#ff2e63'); this.blast(p, 330, 1); } }
            this._places(p); this._crew(dt, p); this._people(dt, p, b); this._police(dt, p, b);
            Object.values(this.bosses).forEach((x) => this._boss(x, dt, p, b));
            this._flying(dt, p, b); this._pals(dt); L.update(this, dt, p, b);
            // A bigger fight, a wider picture
            const wide = this.fight ? (this.fight.id === 'ojo' ? 190 : 260) : car ? 170 : 0, w = this._wide || 0, n = w + (wide - w) * (1 - Math.exp(-2.5 * dt));
            g.camera.radius += n - w; this._wide = n;
            if (this.fight && !this.car) g.turnCameraTo(atan2(p.x - this.fight.x, p.z - this.fight.z), dt, 1.5);
            this.check();
        }

        _places(p) {
            const g = this.g, h = this.hoops[this.hoop];
            if (h && far(h, p) < 150) { this.hoop += 1; g.sound('collect'); hype(2); this.score(10); g.fx.burst(h.x, -120, h.z, GOLD, 16, 420, 10); g.fx.pop(`💪 ${this.hoop}/${this.hoops.length}`, h.x, -260, h.z, true); }
            this.cepas.forEach((c) => {
                if (c.found || far(c, p) > 135) return;
                c.found = true;
                const k = F.CEPAS[c.id], pad = B.add(c.id);
                g.sound('objective'); hype(4); this.score(50); slowMo(0.3);
                g.fx.burst(c.x, -90, c.z, k.color, 26, 460, 12); g.fx.wave(c.x, 0, c.z, k.color);
                g.fx.pop(`${k.icon} ${this.found}/10`, c.x, -220, c.z, true);
                if (!g.demo) { B.shout(k.name); if (pad) setTimeout(() => g.mundo === this && !g.over && g.fx.pop(`🎛️ + ${pad.icon}`, p.x, p.y - 200, p.z, true), 900); }
            });
            this.food.forEach((f) => { f.wait -= 1 / 60; if (f.wait > 0 || far(f, p) > 100) return; f.wait = 25; const hurt = g.lives[0] < g.lives[1]; if (hurt) g.lives[0] += 1; else this.turbo = max(this.turbo, 2.5); g.sound('collect'); if (!g.demo) B.say('comer', 1); g.fx.pop(hurt ? '🌭 ❤️' : '🌭 💨', p.x, p.y - 190, p.z, true); });
            if (this.now && this.now.id === 'crew' && Crew.size === Crew.ALL.length) this.win();
        }

        /** Four horses with talent. Each one wants something before joining. */
        _crew(dt, p) {
            const g = this.g;
            if (g.demo) return;
            this.crew.forEach((c) => {
                if (Crew.has(c.id)) return;
                const d = far(c, p);
                if (d < 560 && this.t > c.told) { c.told = this.t + 2.6; g.fx.pop(`${c.icon} ${c.ask}`, c.x, -230, c.z, true); }
                if (d > 1600) { c.x = c.home.x; c.z = c.home.z; c.tired = 0; c.act = null; }
                let yes = false;
                if (c.id === 'grave') yes = d < 1300 && (g._rail || 0) > 0.7;                                   // slide on the fence of the corral
                else if (c.id === 'teclas') { if (d < 150) { if (g.cash >= 300) { g.cash -= 300; yes = true; } else if (this.t > (c.no || 0)) { c.no = this.t + 1.5; drum('scratch'); g.fx.pop(`💵 ${g.cash}/300`, p.x, p.y - 200, p.z); } } }
                else if (c.id === 'micro') yes = d < 420 && this.t - (this.pressed === undefined ? -9 : this.pressed) < 0.6;      // answer with a botonazo
                else if (d < 112 && c.tired > 2) yes = true;                                                    // catch it
                else if (d < 620) {
                    c.tired += dt; c.act = 'run';
                    const a = atan2(c.x - p.x, c.z - p.z) + (c.bend || 0), v = c.tired > 7 ? 250 : 560;
                    this._walk(c, { x: c.x + sin(a) * 400, z: c.z + cos(a) * 400 }, v, dt, 40);
                    if (c.pace < v * 0.5) c.bend = (c.bend || 0) + 2.6 * dt; else c.bend = (c.bend || 0) * (1 - dt);
                } else c.act = null;
                if (yes) this.join(c);
            });
        }
        join(c) {
            const g = this.g, p = g.playerPosition;
            Crew.add(c.id); c.act = null; c.facing = atan2(p.x - c.x, p.z - c.z);
            g.sound('objective'); g.sound('victory'); hype(8); this.score(150); slowMo(0.35);
            g.fx.burst(c.x, -110, c.z, c.color, 28, 520, 13); g.fx.wave(c.x, 0, c.z, c.color); g.fx.wave(p.x, p.y, p.z, GOLD);
            g.fx.pop(`🎧 ${Crew.size}/${Crew.ALL.length} ${c.icon}`, c.x, -240, c.z, true); B.shout(c.name);
        }

        win() {
            const g = this.g;
            if (g.over || g.demo) return;
            const at = g.playerPosition; this.beat.crew = true; this.heat = 0; this.cops = [];
            this.score(1000 + max(0, 900 - floor(g.time)));
            g.sound('victory'); hype(30);
            for (let i = 0; i < 4; i++) g.fx.burst(at.x, -120 - i * 50, at.z, [GOLD, '#ff2e63', '#ffffff', '#5bd0ff'][i], 16, 640, 16);
            B.shout('¡A producir!', true); B.play('orale');
            g.finish({ win: true, emoji: '🎧', goals: [['Your crew', true], ['Twelve dimensions', true], ['Find everyone', this.found === 10], ['Never fall', !this.fallen]], score: { label: 'BIEN MACIZO', value: this.points, best: 'high' }, stats: [['⏱️', AGShell.clock(g.time)], ['🦏', `${this.found}/10`], ['💵', `$${g.cash}`]] });
        }

        // Things in the air come down the same way for everybody.
        _air(e, dt) { e.fly -= dt; e.t += dt; e.vy += 1500 * dt; e.y = min(0, e.y + e.vy * dt); const f = this.g.environment.resolveCircleBlocksXZ(e.x + e.vx * dt, e.z + e.vz * dt, 30); e.x = f.x; e.z = f.z; }
        _walk(e, to, v, dt, r = 28) {
            const dx = to.x - e.x, dz = to.z - e.z, d = hypot(dx, dz) || 1, s = min(d, v * dt), x0 = e.x, z0 = e.z, f = this.g.environment.resolveCircleBlocksXZ(e.x + dx / d * s, e.z + dz / d * s, r);
            e.x = f.x; e.z = f.z; e.pace = hypot(e.x - x0, e.z - z0) / max(dt, 0.001); e.steps = (e.steps || 0) + e.pace * dt; e.facing = toward(e.facing, atan2(dx, dz), 1 - Math.exp(-9 * dt));
        }

        _people(dt, p, b) {
            const g = this.g;
            for (let i = this.fans.length - 1; i >= 0; i--) {
                const c = this.fans[i];
                if (c.fly > 0) { this._air(c, dt); if (c.fly <= 0 && c.guard) this.fans.splice(i, 1); continue; }
                if (c.gone > 0) { c.gone -= dt; if (c.gone <= 0) { c.x = c.home.x; c.z = c.home.z; c.y = 0; c.gone = 0; } continue; }
                if (this.ice > 0) { c.pace = 0; continue; }
                const d = far(c, p);
                if (d < 78 && p.y > -120 && (b.pace > 430 || b.vy > 60)) { this.knock(c, p, max(700, b.pace * 1.3)); if (!c.guard) this.crime(0.4); g.earn(c.guard ? 25 : 10, c.x, -150, c.z); hype(1); continue; }
                if (d < (c.guard ? 1400 : 620) && !(c.bored > 0)) {
                    if (d > (c.guard ? 60 : 190)) this._walk(c, p, c.guard ? 300 : 250, dt); else { c.pace = 0; c.facing = toward(c.facing, atan2(p.x - c.x, p.z - c.z), 0.2); }
                    if (c.guard) { if (d < 66 && p.y > -90 && this.hurt(c, 520)) this.knock(c, p, 300); continue; }
                    // 📸 They cannot believe it. After three pictures they look for somebody else.
                    if (d < 260 && (c.shot -= dt) <= 0) { c.shot = 2.6; c.count = (c.count || 0) + 1; this.score(2); g.fx.pop(['📸', '😍', '🤳', 'WOW'][floor(random() * 4)], c.x, -150, c.z); g.fx.burst(c.x, -90, c.z, '#ffffff', 2, 80, 6); if (c.count % 3 === 0) c.bored = 9; }
                } else { c.bored = (c.bored || 0) - dt; const a = this.t * 0.25 + c.n * 2; this._walk(c, { x: c.home.x + sin(a) * 150, z: c.home.z + cos(a) * 150 }, 80, dt); }
            }
        }

        _police(dt, p, b) {
            const g = this.g, n = this.stars;
            this.calm += dt;
            if (this.calm > 5 && this.heat > 0) this.heat = max(0, this.heat - dt * 0.16);
            const want = n && !this.fight ? n + 1 : 0;
            if (this.cops.length < want && (this._call = (this._call || 0) - dt) <= 0) {
                this._call = 1.4;
                const a = g.camera.theta + (random() - 0.5) * 2, f = g.environment.resolveCircleBlocksXZ(p.x + sin(a) * 900, p.z + cos(a) * 900, 60);
                this.cops.push({ x: f.x, z: f.z, y: 0, facing: 0, t: random() * 9, fly: 0 });
            }
            for (let i = this.cops.length - 1; i >= 0; i--) {
                const c = this.cops[i], d = far(c, p);
                c.t += dt;
                if (c.fly > 0) { this._air(c, dt); if (c.fly <= 0) this.cops.splice(i, 1); continue; }
                if (!want || d > 2600) { this.cops.splice(i, 1); g.fx.dust(c.x, 0, c.z, 5); continue; }
                if (this.ice > 0) continue;
                this._walk(c, p, 320 + n * 45, dt, 34);
                if (d > 82) continue;
                if (b.pace > 500 || (b.vy > 60 && p.y < -40)) { this.knock(c, p, 900); g.earn(50, c.x, -170, c.z); this.crime(0.2); if (b.vy > 60) { b.vy = -520; b.launched = true; } } else if (p.y > -90) this.hurt(c);
            }
        }

        // ── Bosses: they throw, they charge, they get dizzy ─────────────────
        _boss(b, dt, p, body) {
            const g = this.g, d = far(b, p);
            b.inv = max(0, b.inv - dt);
            if (b.wig) { b.wig.vy += 900 * dt; b.wig.y += b.wig.vy * dt; b.wig.a += dt * 7; if (b.wig.y > 0) b.wig = null; }
            if (b.state === 'gone') return;
            if (b.state === 'sleep') {
                if (d > 640) return;
                if (g.demo) return;
                if (!this.now || this.now.id !== b.id) { if ((b.hint = (b.hint || 0) - dt) <= 0 && this.now) { b.hint = 4; g.fx.pop(`🔒 ${this.now.icon}`, b.x, -400, b.z, true); } return; }
                b.state = 'intro'; b.at = b.id === 'ojo' ? 2.4 : 1.7; B.shout(b.name, true); if (b.id === 'ojo') B.play('grabando'); drum('horn'); drum('kick'); g.fx.hit(16, 0); this.heat = 0;
                if (b.id === 'cara') this.guards(b, 3);
                return;
            }
            if (b.id === 'ojo') { L.ojo(this, b, dt, p, body); return; }
            const look = (k = 6) => { b.facing = toward(b.facing, atan2(p.x - b.x, p.z - b.z), 1 - Math.exp(-k * dt)); };
            if (this.ice > 0 && b.state !== 'intro' && b.state !== 'dizzy') this._go(b, 'dizzy', DIZZY);
            b.at -= dt;
            if (b.state === 'intro') { look(); if (b.at <= 0) this._go(b, 'aim', 0.7); }
            else if (b.state === 'aim') { look(); const lost = far(b, b.home) > 620; if (lost || d > 420) this._walk(b, lost ? b.home : p, lost ? 420 : 190, dt, 120); if (b.at <= 0) { const how = b.id === 'dompe' ? L.TURN[b.head] : 'fire'; this._go(b, how, how === 'warn' ? 0.55 : how === 'throw' ? 1.7 : b.phase > 1 || b.head === 1 ? 2.4 : 1.8); b.shot = 0; } }
            else if (b.state === 'throw') { look(3); if ((b.shot -= dt) <= 0) { b.shot = b.hp <= 4 ? 0.26 : 0.4; const k = 0.5 + random() * 0.4; this.shots.push({ kind: 'bag', t: 0, of: 1.15, x0: b.x, z0: b.z, x1: p.x + body.vx * k + (random() - 0.5) * 220, z1: p.z + body.vz * k + (random() - 0.5) * 220 }); drum('hat'); } if (b.at <= 0) this._go(b, 'warn', 0.75); }
            else if (b.state === 'fire') {
                look(3);
                if ((b.shot -= dt) <= 0) {
                    if (b.phase > 1 || b.head === 1) { b.shot = b.head ? 0.7 : 0.8; this.waves.push({ x: b.x, z: b.z, r: 90, hit: false }); drum('snare'); g.fx.hit(6, 0); g.fx.pop(b.head ? '🌾' : '¡GUAU!', b.x, -360, b.z, true); }
                    else { b.shot = 0.6; for (let i = -1; i <= 1; i++) { const a = atan2(p.x - b.x, p.z - b.z) + i * 0.24; this.shots.push({ kind: b.head ? 'bubble' : 'coin', x: b.x + sin(a) * 130, z: b.z + cos(a) * 130, vx: sin(a) * 640, vz: cos(a) * 640, t: 0 }); } drum('bell'); }
                }
                if (b.at <= 0) this._go(b, 'warn', 0.7);
            } else if (b.state === 'warn') { look(9); if (b.at <= 0) { b.dir = atan2(p.x - b.x, p.z - b.z); b.facing = b.dir; this._go(b, 'dash', 1.05); drum('scratch'); } }
            else if (b.state === 'dash') {
                const v = b.head === 2 ? 1250 : b.phase > 1 ? 1050 : 900, x = b.x + sin(b.dir) * v * dt, z = b.z + cos(b.dir) * v * dt, f = g.environment.resolveCircleBlocksXZ(x, z, 120);
                const wall = hypot(f.x - x, f.z - z) > 4, out = far(f, b.home) > 720 && far(f, b.home) > far(b, b.home); b.x = f.x; b.z = f.z;          // it fights on its own ground, in the open
                g.fx.dust(b.x, 0, b.z, 2, undefined, 16);
                if (wall) { g.fx.hit(18, 0); drum('kick'); }
                if (wall || b.at <= 0 || out) this._go(b, 'dizzy', DIZZY);
            } else if (b.state === 'dizzy' && b.at <= 0) { b.turn += 1; this._go(b, 'aim', 0.6); if (b.turn % 2 === 0) this.guards(b, 2); }
            // Touching it: when it is dizzy it is you who hits
            const close = far(b, p) < (this.car ? 200 : 165);
            if (!close || b.state === 'intro') return;
            if (b.state === 'dizzy') {
                if ((body.pace > 330 || body.vy > 60) && this.wound(b, this.car ? 2 : 1)) { const k = far(b, p) || 1; body.vx = (p.x - b.x) / k * 620; body.vz = (p.z - b.z) / k * 620; body.vy = -520; body.launched = true; body.grounded = false; g.safe = max(g.safe, 0.7); }
            } else if (p.y > -260) this.hurt(b, 900);
            if (far(b, p) < 125) { const k = far(b, p) || 1; p.x = b.x + (p.x - b.x) / k * 128; p.z = b.z + (p.z - b.z) / k * 128; const f = g.environment.resolveCircleBlocksXZ(p.x, p.z, body.radius); p.x = f.x; p.z = f.z; }
        }
        _go(b, state, secs) { b.state = state; b.at = secs; }

        _flying(dt, p, b) {
            const g = this.g;
            this.shots = this.shots.filter((s) => {
                s.t += dt;
                if (s.kind === 'bag') {
                    if (s.t < s.of) return true;
                    g.fx.burst(s.x1, -20, s.z1, '#4a4f5c', 9, 300, 11); drum('kick', 0.7);
                    if (hypot(p.x - s.x1, p.z - s.z1) < 115 && p.y > -90) this.hurt({ x: s.x1, z: s.z1 }, 420);
                    return false;
                }
                s.x += s.vx * dt; s.z += s.vz * dt;
                if (hypot(p.x - s.x, p.z - s.z) < 58 && p.y > -62) { this.hurt(s, 420); return false; }
                return s.t < 2.2 && !g.environment.resolveCircleBlocksXZ(s.x, s.z, 12).collided;
            });
            this.waves = this.waves.filter((w) => {
                w.r += 620 * dt;
                if (!w.hit && abs(far(w, p) - w.r) < 36 && p.y > -26) { w.hit = true; this.hurt(w, 460); }
                return w.r < 1100;
            });
        }

        // Friends that answer a botonazo: they run, they hit, they go.
        _pals(dt) {
            this.pals = this.pals.filter((c) => {
                c.t += dt;
                if (c.t < 0) return true;
                const to = c.to && c.to.state !== 'gone' ? c.to : { x: c.x + sin(c.facing) * 500, z: c.z + cos(c.facing) * 500 };
                if (c.hit) { c.x += sin(c.facing) * 800 * dt; c.z += cos(c.facing) * 800 * dt; } else { c.facing = toward(c.facing, atan2(to.x - c.x, to.z - c.z), 1 - Math.exp(-12 * dt)); c.x += sin(c.facing) * 1000 * dt; c.z += cos(c.facing) * 1000 * dt; }
                c.run += dt * 3.2;
                if (!c.hit && far(c, to) < 150) { c.hit = true; this.blast(to, 260, c.dmg); this.g.fx.wave(to.x, 0, to.z, F.CEPAS[c.id].color); }
                return c.t < 2.4;
            });
        }
        /** Who a power goes for: the boss, the police, a chirimiki, or straight ahead. */
        enemy() { const p = this.g.playerPosition, near = (l) => l.filter((c) => !(c.fly > 0) && !c.gone && far(c, p) < 1500).sort((a, b) => far(a, p) - far(b, p))[0]; return this.fight || near(this.cops) || near(this.fans) || null; }
        call(id, side, late, dmg) { const p = this.g.playerPosition, a = this.g.body.facing; this.pals.push({ id, t: -late, run: 0, dmg, to: this.enemy(), facing: a, x: p.x - sin(a) * 260 + cos(a) * side, z: p.z - cos(a) * 260 - sin(a) * side, memo: {} }); }

        // ── Cars ────────────────────────────────────────────────────────────
        nearCar() { const p = this.g.playerPosition, all = [...(this.g.street ? this.g.street.cars : []), ...this.parked]; return all.filter((c) => far(c, p) < 290).sort((a, b) => far(a, p) - far(b, p))[0] || null; }
        drive() {
            const g = this.g, p = g.playerPosition, b = g.body;
            if (this.car) {
                const c = this.car, f = b.facing;
                this.parked.push({ x: p.x, z: p.z, up: abs(cos(f)) > 0.7, facing: f, shade: c.shade, pickup: c.pickup, low: c.low }); if (this.parked.length > 5) this.parked.shift();
                this.car = null; b.radius = 30;
                const s = g._world.walls(p.x + cos(f) * 130, p.z - sin(f) * 130, p.y); p.x = s.x; p.z = s.z; b.vx = b.vz = 0; b.vy = -380; b.grounded = false; drum('hat');
                return true;
            }
            const c = this.nearCar();
            if (!c) return false;
            const own = this.parked.indexOf(c);
            if (own >= 0) this.parked.splice(own, 1); else { g.street.cars.splice(g.street.cars.indexOf(c), 1); this.crime(1); }
            this.car = { shade: c.shade, pickup: c.pickup, low: c.low }; b.radius = 58;
            const s = g.environment.resolveCircleBlocksXZ(c.x, c.z, 58); p.x = s.x; p.z = s.z; b.facing = c.facing; b.vx = b.vz = 0;
            drum('horn'); B.say('subir', 6); g.fx.dust(p.x, 0, p.z, 8); g.fx.pop('🚗💨', p.x, -230, p.z, true); this.score(20); if (window.CaballoSong) window.CaballoSong.sign();
            return true;
        }

        // ── Drawing ─────────────────────────────────────────────────────────
        draw() {
            const g = this.g, t = millis() / 1000, eye = _renderer._curCamera, see = (o, d = 3000) => hypot(o.x - eye.eyeX, o.z - eye.eyeZ) < d, p = g.playerPosition;
            const at = (o, y, turn, f) => { push(); translate(o.x, y, o.z); if (turn) rotateY(turn); f(); pop(); };
            g.environment.getCollectibles().forEach((c) => {
                const { x, y, z } = c.pos;
                if (c.metadata.collected || !see(c.pos, 4600)) return;
                push(); translate(x, y - 68 - sin(t * 3 + x) * 9, z); rotateY(t * 2.6 + x); rotateX(HALF_PI); noStroke();
                fill(GOLD); emissiveMaterial(110, 72, 0); cylinder(40, 11, 28, 1); fill('#fff0b8'); emissiveMaterial(130, 100, 30); cylinder(27, 14, 24, 1); pop();
                g.ring(x, y, z, 58, GOLD, 5);
            });
            if (!g.started || !this.gate) { const a = Math.round(g.body.facing / HALF_PI) * HALF_PI; this.gate = { x: p.x + sin(a) * 1150, z: p.z + cos(a) * 1150, a }; }
            if (MapService.activeMapId('WALKER') === 'walker-ciudad-constitucion' && see(this.gate, 5200)) at(this.gate, 0, this.gate.a + PI, welcome);
            const s = this.now;
            if (s && s.id === 'hoops') [0, 1].forEach((k) => {                          // the hoop to jump through, and the one after
                const h = this.hoops[this.hoop + k], n = this.hoops[this.hoop + k + 1] || this.hoops[this.hoop + k - 1];
                if (!h) return;
                at(h, -128, atan2(n.x - h.x, n.z - h.z), () => { noStroke(); fill(k ? '#ffffff' : GOLD); emissiveMaterial(k ? '#8a8a8a' : GOLD); scale(118 + (k ? 0 : sin(t * 5) * 7)); AGShapes.draw({ shape: 'torus', r: 1, t: k ? 0.05 : 0.11, n: 40 }); });
            });
            this.cepas.forEach((c) => {
                if (c.found || !see(c)) return;
                at(c, 0, atan2(p.x - c.x, p.z - c.z), () => F.draw(c.id, t + c.n, { memo: c.memo }));
                g.ring(c.x, 0, c.z, 88 + sin(t * 4) * 6, F.CEPAS[c.id].color, 7);
            });
            this.food.forEach((f) => { if (f.wait > 0 || !see(f, 2400)) return; at(f, -52 - sin(t * 2.6) * 8, t * 1.4, () => { noStroke(); F.hotdog(); }); g.ring(f.x, 0, f.z, 48, '#ff5d73', 4); });
            this.fans.forEach((c) => {
                if ((c.gone > 0 && !(c.fly > 0)) || !see(c, 2600)) return;
                at(c, c.fly > 0 ? c.y : 0, c.facing, () => F.chirimiki(c, t));
                if (!(c.fly > 0)) g.blob(c.x, 0, c.z, 26, 70);
                if (this.ice > 0 && !(c.fly > 0)) this._cube(c, 110, 130);
            });
            this.cops.forEach((c) => {
                if (!see(c)) return;
                const up = c.fly > 0;
                g.prop('Robot', c.x, up ? c.y : -abs(sin(c.t * 9)) * 18, c.z, 128, up ? c.t * 9 : c.facing, 0, up ? c.t * 7 : 0);
                push(); translate(c.x, (up ? c.y : 0) - 150, c.z); noStroke(); [-1, 1].forEach((k) => { const on = floor(t * 7) % 2 === (k > 0 ? 1 : 0); fill(k > 0 ? '#2f6bff' : '#ff2e3d'); emissiveMaterial(on ? (k > 0 ? '#2f6bff' : '#ff2e3d') : '#111114'); push(); translate(k * 13, 0, 0); sphere(11, 10, 8); pop(); }); pop();
                if (this.ice > 0 && !up) this._cube(c, 120, 150);
            });
            L.draw(this, t, see, at);
            if (this._street !== g.street) { this._street = g.street; this.named = baptize(g); }
            if (!g.demo) (this.named || []).forEach((n) => {
                const d = far(n.pos, p); if (d > 1300) return;
                const e = g.camera.position; push(); translate(n.pos.x, n.pos.y - (n.state === 'REACT' ? 206 : 192), n.pos.z); rotateY(atan2(e.x - n.pos.x, e.z - n.pos.z)); scale(1 + max(0, d - 300) / 1300); tag(n.nick); pop();
            });
            Object.values(this.bosses).forEach((b) => {
                if (b.id === 'ojo' || b.state === 'gone' || !see(b, 4200)) return;
                at(b, 0, b.facing, () => { noStroke(); (b.id === 'dompe' ? F.dompe : F.cara)(b, t); emissiveMaterial(0, 0, 0); });
                g.blob(b.x, 0, b.z, 110, 90);
                if (b.state === 'dizzy') g.ring(b.x, 0, b.z, 175 + sin(t * 9) * 12, '#3ddc84', 10); else if (b.state === 'warn') g.ring(b.x, 0, b.z, 190, '#ff2e3d', 12);
                if (this.ice > 0) this._cube(b, 290, 380);
                if (b.wig) { push(); translate(b.x + 60, b.wig.y, b.z); rotateZ(b.wig.a); noStroke(); fill('#1b1418'); emissiveMaterial(0, 0, 0); scale(98, 58, 92); sphere(1, 14, 10); pop(); }
            });
            this.shots.forEach((s2) => {
                if (s2.kind === 'bubble') { push(); translate(s2.x, -50 - sin(t * 9 + s2.x) * 8, s2.z); noStroke(); fill('#9fe8ff'); emissiveMaterial('#3aa7d8'); sphere(27, 14, 10); translate(-9, -10, 10); fill('#ffffff'); emissiveMaterial('#ffffff'); sphere(6, 8, 6); pop(); return; }
                if (s2.kind === 'coin') { push(); translate(s2.x, -46, s2.z); rotateY(t * 12); noStroke(); F.coin(); pop(); return; }
                const k = s2.t / s2.of, x = s2.x0 + (s2.x1 - s2.x0) * k, z = s2.z0 + (s2.z1 - s2.z0) * k;
                push(); translate(x, -300 * (1 - k) - sin(k * PI) * 380, z); rotateX(t * 8); noStroke(); F.bag(); pop();
                g.ring(s2.x1, 0, s2.z1, 115 * (0.4 + k * 0.6), '#ff2e3d', 8);
            });
            this.waves.forEach((w) => { g.ring(w.x, 0, w.z, w.r, '#ff7a2e', 14); g.ring(w.x, -22, w.z, w.r, GOLD, 8); });
            this.pals.forEach((c) => { if (c.t >= 0) at(c, -abs(sin(c.run * 6)) * 12, c.facing, () => F.draw(c.id, t, { run: c.run, move: 'run', memo: c.memo })); });
            this.crew.forEach((c) => {
                if (!see(c, 3200)) return;
                const mine = Crew.has(c.id);
                at(c, 0, c.act ? c.facing : atan2(p.x - c.x, p.z - c.z), () => Crew.draw(c, t, { on: true, act: c.act, run: (c.steps || 0) / 300 }));
                g.ring(c.x, 0, c.z, 104 + sin(t * 4) * 7, c.color, mine ? 4 : 9);
                if (!mine) { push(); translate(c.x, -700, c.z); noStroke(); fill(c.color); emissiveMaterial(c.color); cylinder(5, 900, 8, 1); pop(); emissiveMaterial(0, 0, 0); }
            });
            this.parked.forEach((c) => { if (see(c, 4000)) this._car(c.x, 0, c.z, c.facing, c); });
            if (this.shield > 0) { push(); translate(p.x, p.y - 70, p.z); noStroke(); for (let i = 0; i < 3; i++) { push(); rotateY(t * 2 + i * 1.05); rotateX(i * 1.05); scale(118); fill('#5bf0ff'); emissiveMaterial('#5bf0ff'); AGShapes.draw({ shape: 'torus', r: 1, t: 0.03, n: 32 }); pop(); } pop(); }
            emissiveMaterial(0, 0, 0);
            this._beam();
        }
        _cube(o, w, h) { push(); translate(o.x, -h / 2, o.z); noFill(); stroke('#8fe9ff'); strokeWeight(4); box(w, h, w); noStroke(); pop(); }
        _car(x, y, z, turn, car) { if (!AGBake.definition('Car_1')) return; push(); translate(x, y, z); rotateY(turn); if (Neon.dusk()) Neon.underglow([Neon.RED, Neon.TEAL, Neon.PINK, Neon.AMBER][car.shade & 3]); scale(MapZones.sizeOf('Car_1')); noStroke(); fill(255); ambientMaterial(255); model(AGBake.asset(StreetLife.kind(car), car.shade)); pop(); }
        /** A light over what comes next, to see it from far away. */
        _beam() {
            const o = this.target(), p = this.g.playerPosition;
            if (!o || this.fight || far(o, p) < 420) return;
            push(); translate(o.x, -900, o.z); noStroke(); fill(GOLD); emissiveMaterial(GOLD); cylinder(9, 1500, 8, 1); pop(); emissiveMaterial(0, 0, 0);
        }

        // ── Leaving for ME or MAP and coming back ───────────────────────────
        save() { return { zetas: this.zetas.filter((z) => z.got).map((z) => z.n), cash: this.g.cash, points: this.points, fallen: this.fallen, hoop: this.hoop, rich: this.rich, beat: this.beat, found: this.cepas.filter((c) => c.found).map((c) => c.id) }; }
        load(s) {
            Object.assign(this, { points: s.points, fallen: s.fallen, hoop: s.hoop, rich: s.rich, beat: s.beat });
            this.g.cash = s.cash; (s.zetas || []).forEach((n) => { this.zetas[n].got = true; });
            this.cepas.forEach((c) => { c.found = s.found.includes(c.id); });
            Object.values(this.bosses).forEach((b) => { if (s.beat[b.id]) b.state = 'gone'; });
            B.reset(['caballo', ...s.found]); this._step = this.step;
        }
    }

    // ── What each botonazo does ─────────────────────────────────────────────
    const powers = (id, run) => { B.POWERS[id] = (g) => { const p = g.playerPosition; run(g.mundo, g, p); }; };
    powers('atras', (m, g, p) => { g.fx.hit(16, 0); [0, 1, 2].forEach(() => g.fx.wave(p.x, p.y, p.z, '#ffffff')); m.blast(p, 620, 1); const b = m.fight; if (b && far(b, p) < 700) { const d = far(b, p) || 1, f = g.environment.resolveCircleBlocksXZ(b.x + (b.x - p.x) / d * 260, b.z + (b.z - p.z) / d * 260, 120); b.x = f.x; b.z = f.z; } m.shots = []; });
    powers('dando', (m) => { m.pound = 1.75; m._beat = 0; });
    powers('cuadre', (m, g, p) => { m.ice = 4.2; m.shots = []; m.waves = []; g.fx.burst(p.x, -90, p.z, '#8fe9ff', 26, 520, 14); });
    powers('veloz', (m, g, p) => { m.turbo = 5; g.fx.wave(p.x, p.y, p.z, '#ff7a2e'); });
    powers('nada', (m) => { m.shield = 6; });
    powers('salgan', (m) => { const who = ['rino', ...m.cepas.filter((c) => c.found && c.id !== 'rino' && c.id !== 'gato').map((c) => c.id)].slice(0, 6); who.forEach((id, i) => m.call(id, (i - (who.length - 1) / 2) * 130, i * 0.14, i ? 1 : 2)); });
    powers('comida', (m, g, p) => { g.lives[0] = min(g.lives[1], g.lives[0] + 2); m.food.forEach((f) => { f.wait = 0; }); g.fx.burst(p.x, -200, p.z, '#e8a552', 22, 420, 14); g.fx.pop('🌭 ❤️❤️', p.x, p.y - 200, p.z, true); });
    powers('dame', (m, g, p) => { let n = 0; g.environment.getCollectibles().forEach((c) => { if (!c.metadata.collected && far(c.pos, p) < 1700) { c.metadata.collected = true; c.metadata.at = g.time; n += 100; } }); m.fans.forEach((c) => { if (!c.guard && !c.gone && far(c, p) < 1200) n += 25; }); g.fx.burst(p.x, -260, p.z, GOLD, 34, 420, 13); g.earn(max(50, n), p.x, p.y - 200, p.z); });
    powers('policia', (m, g, p) => { m.heat = 0; m.cops.forEach((c) => g.fx.burst(c.x, -80, c.z, '#2f6bff', 8, 260)); m.cops = []; const b = m.fight; if (b && b.state !== 'dizzy' && b.state !== 'intro') m._go(b, 'dizzy', 2.4); g.fx.pop('⭐ 0', p.x, p.y - 200, p.z, true); });
    powers('gato', (m) => { m.call('gato', 0, 0, 2); });

    // ── In the game ─────────────────────────────────────────────────────────
    const w = WalkerGame.prototype;
    /** Money in, with its number floating up. */
    w.earn = function (n, x, y, z) {
        if (this.demo || !this.mundo) return;
        this.cash += n; this.mundo.score(floor(n / 10));
        this.fx.pop(`+$${n}`, x, y, z, n >= 100);
        if (this.cash >= RICH) this.mundo.rich = true;
    };
    wrap(w, 'restart', function (run) {
        this.cash = 0; this.smashed = 0; this.mundo = null;
        if (this._wide0 !== undefined) this.camera.radius = this._wide0;
        run();
        this._wide0 = this.camera.radius;
        this.icons = this.goal = null; this.quest = 'gems'; this.foes = []; this._people = []; this.lives = [HEARTS, HEARTS];
        this.environment.hideGems = this.environment.hideFlags = true;
        this.mundo = new Mundo(this); B.reset(['caballo']);
        const h = this.mundo.hoops[0], p = this.playerPosition; this.body.facing = atan2(h.x - p.x, h.z - p.z); this.camera.theta = this.body.facing + PI;
    });
    wrap(w, '_syncNPCs', function (run) {
        run();
        const s = this.street, game = this;
        if (s) s.push = (x, z, r) => StreetLife.prototype.push.call({ cars: [...s.cars, ...(game.mundo ? game.mundo.parked : [])] }, x, z, r);     // yours are solid too
    });
    w._pickUp = function () {
        const p = this.playerPosition;
        if (this._interiorState.active) return;
        this.environment.getCollectibles().forEach((c) => {
            const m = c.metadata;
            if (m.collected) { if (this.time - m.at > 16) m.collected = false; return; }                // coins come back
            if (hypot(p.x - c.pos.x, p.z - c.pos.z) > 86) return;
            m.collected = true; m.at = this.time;
            this.sound('collect'); if (!this.demo) B.say('dame', 9); this.fx.burst(c.pos.x, c.pos.y - 60, c.pos.z, GOLD, 12, 260);
            this.earn(100, c.pos.x, c.pos.y - 110, c.pos.z);
        });
    };
    const point = {};
    w._nextStop = function () { const o = this.mundo && this.mundo.target(); if (!o) return null; if (point.o !== o) Object.assign(point, { o, pos: { x: o.x, z: o.z }, metadata: {} }); point.pos.x = o.x; point.pos.z = o.z; return point; };
    w._par = () => 0;
    // ── Fences are rails ────────────────────────────────────────────────────
    // You can stand on them, and once up there you slide: sparks, money and speed.
    wrap(Environment.prototype, 'topOf', function (run, o) { return /^Fence/.test(o.assetId || '') ? o.collision.aabb.halfExtents.y : run(o); });
    function rail(g, dt) {
        const b = g.body, p = b.pos, was = g._rail || 0;
        if ((g._hop = max(0, (g._hop || 0) - dt)) > 0) { g._rail = 0; g._on = null; return; }
        let o = b.grounded && p.y < -30 && !g.mundo.car && g.environment._solids.find((s) => { if (!/^Fence/.test(s.assetId || '')) return false; const h = s.collision.aabb.halfExtents; return abs(p.x - s.pos.x) < h.x + 16 && abs(p.z - s.pos.z) < h.z + 16 && abs(h.y + p.y) < 14; });
        // Coming down close to one, the hooves find it.
        if (!o && !was && !b.grounded && b.vy > 0 && !g.mundo.car) {
            o = g.environment._solids.find((s) => { if (!/^Fence/.test(s.assetId || '')) return false; const h = s.collision.aabb.halfExtents, along = h.x > h.z; return abs(p.x - s.pos.x) < h.x + (along ? 6 : 74) && abs(p.z - s.pos.z) < h.z + (along ? 74 : 6) && -p.y > h.y - 34 && -p.y < h.y + 26; });
            if (o) { p.y = -o.collision.aabb.halfExtents.y; b.vy = 0; b.grounded = true; b.landed = true; }
        }
        // Round the corner, onto the next one: a corral is a whole lap.
        if (!o && was && b.vy >= 0 && !g.mundo.car && g._on) {
            const from = g._on, wide = (s) => s.collision.aabb.halfExtents.x > s.collision.aabb.halfExtents.z, y = -from.collision.aabb.halfExtents.y;
            const reach = (s) => { const h = s.collision.aabb.halfExtents; return hypot(max(0, abs(p.x - s.pos.x) - h.x), max(0, abs(p.z - s.pos.z) - h.z)); };
            o = g.environment._solids.filter((s) => /^Fence/.test(s.assetId || '') && s !== from && wide(s) !== wide(from) && reach(s) < 105).sort((s, q) => reach(s) - reach(q))[0];
            if (o) { const h = o.collision.aabb.halfExtents, k = wide(o) ? 'x' : 'z', e = h[k] - 14; g._way = p[k] < o.pos[k] ? 1 : -1; p.x = max(o.pos.x - h.x, min(o.pos.x + h.x, p.x)); p.z = max(o.pos.z - h.z, min(o.pos.z + h.z, p.z)); p[k] = max(o.pos[k] - e, min(o.pos[k] + e, p[k])); p.y = y; b.vy = 0; b.vx = b.vz = 0; b.grounded = true; g.fx.burst(p.x, p.y, p.z, GOLD, 8, 300, 8); }
        }
        g._on = o || null;
        if (!o) { if (was && !b.grounded && b.vy < 0) b.vy *= 1.08; if (was > 0.5) hype(2); g._rail = 0; return; }
        const h = o.collision.aabb.halfExtents, long = h.x > h.z ? 'x' : 'z', thin = long === 'x' ? 'z' : 'x', v = `v${long}`, want = g.heading();
        if (want.amount > 0.5 && abs(want[thin]) > 0.86) { g._rail = 0; return; }                         // you want to get down
        if (!was) { const f = long === 'x' ? sin(b.facing) : cos(b.facing); g._way = Math.sign(abs(b[v]) > 60 ? b[v] : f) || 1; drum('scratch'); g.fx.pop('🛹', p.x, p.y - 190, p.z, true); hype(3); }
        if (want.amount > 0.5 && abs(want[long]) > 0.8) g._way = Math.sign(want[long]);
        // A wall against the fence: jump off to the side with room, never push for ever.
        g._halt = was && g._at && abs(p[long] - g._at[long]) < 120 * dt ? (g._halt || 0) + dt : 0;
        g._at = { x: p.x, z: p.z };
        if (g._halt > 0.12) {
            const room = (d) => !g.environment.resolveCircleBlocksXZ(p.x + (thin === 'x' ? d : 0), p.z + (thin === 'z' ? d : 0), 40).collided;
            const side = room(130) ? 1 : room(-130) ? -1 : 0;
            b.vy = -900; b.grounded = false; b[`v${thin}`] = side * 420; b[v] = side ? 0 : -g._way * 520;
            g._rail = g._halt = 0; g._on = null; g._hop = 0.7; g.fx.burst(p.x, p.y, p.z, GOLD, 8, 300, 8); hype(2);
            return;
        }
        p[thin] += (o.pos[thin] - p[thin]) * (1 - Math.exp(-16 * dt));
        b[`v${thin}`] = 0; b[v] = g._way * max(620, abs(b[v]));
        b.facing = toward(b.facing, long === 'x' ? g._way * HALF_PI : g._way > 0 ? 0 : PI, 1 - Math.exp(-14 * dt));
        g._rail = was + dt;
        g.fx.burst(p.x - (long === 'x' ? g._way * 30 : 0), p.y - 4, p.z - (long === 'z' ? g._way * 30 : 0), random() < 0.5 ? GOLD : '#ff3d8b', 1, 260, 6);
        if (g._rail < 6 && floor(g._rail / 0.3) > floor(was / 0.3)) { g.earn(20, p.x, p.y - 150, p.z); drum('hat', 1.4); hype(1); }
    }

    wrap(w, '_trample', function (run, dt) {
        const n = this._flying.length;
        run(dt);
        this._flying.slice(n).forEach((f) => { this.smashed += 1; this.earn(25, f.home.x, -110, f.home.z); if (this.mundo) this.mundo.crime(0.22); });
    });
    wrap(w, 'update', function (run, dt) {
        const m = this.mundo;
        if (m && !this._interiorState.active && this.input.tap('KeyE') && m.drive()) this.input.taps.KeyE = false;
        if (m && m.car) this.input.taps.KeyQ = this.input.keys.KeyF = false;
        run(dt);
        if (this.mundo && !this._interiorState.active) { rail(this, dt); this.mundo.update(dt); }
    });
    wrap(w, '_drawQuest', function (run) { run(); if (this.mundo) this.mundo.draw(); });
    w.hud = function () {
        const m = this.mundo, s = m && m.now, b = m && m.fight;
        if (!m) return {};
        const part = { hoops: m.hoop / m.hoops.length, fauna: m.found / FAUNA, zeta: (L.open(m) - 3) / 9, cash: this.cash / RICH, crew: Crew.size / Crew.ALL.length }[s ? s.id : ''];
        const note = m.trip > 0 ? `${L.REALMS[m.realm].icon} ${Math.ceil(m.trip)}` : this._interiorState.active ? 'E: go out' : b && b.state === 'dizzy' ? '💫 → 🐴💥' : m.car ? '🚗 E' : this._nearInteriorDoorId ? 'E: go in' : m.nearCar() ? '🚗 E' : m.stars ? `🚨 ${'⭐'.repeat(m.stars)}` : '';
        return { stats: [['💵', `$${this.cash}`], m.step === 3 || m.trip > 0 ? ['Z', `${L.open(m)}/${L.ALL}`] : m.step < 3 ? ['🦏', `${m.found}/10`] : ['🎧', `${Crew.size}/${Crew.ALL.length}`]], hearts: this.lives, note, meter: b ? { label: b.id === 'ojo' ? '👁️' : b.id === 'dompe' ? ['👹', '🚜', '🚤', '🐟'][b.head] : b.phase > 1 ? '🐶' : '👺', value: b.hp / b.of, color: '#ff2e3d' } : part === undefined ? null : { label: s.icon, value: min(1, part), color: GOLD } };
    };
    wrap(w, 'keep', function (run) { const k = run(); if (k && k.round && this.mundo) k.round.mundo = this.mundo.save(); return k; });
    wrap(w, 'comeBack', function (run, k) { const ok = run(k); if (ok && k.round.mundo && this.mundo) this.mundo.load(k.round.mundo); return ok; });
    const mood = w.autopilot;
    w.autopilot = function (dt) { const m = this.mundo; if (m && this.demo && m.cepas.every((c) => c.found)) this.begin(); return mood.call(this, dt); };

    // On a car you ride on the roof.
    let roof = 0;
    wrap(Body.prototype, 'draw', function (run) {
        const g = window.game, m = g && g.body === this && g.mundo;
        if (!m || !m.car) { run(); return; }
        const p = this.pos, me = Quadruped.mine(CONFIG), t = millis() / 1000;
        roof = roof || AGShapes.size(AGBake.definition('Car_1').model).h * MapZones.sizeOf('Car_1');
        m._car(p.x, p.y, p.z, this.facing, m.car);
        push(); translate(p.x, p.y - roof + 6, p.z); rotateY(this.facing);
        if (CONFIG.meta.skin === 'quadruped') Quadruped.draw(me.kind, this.pace > 60 ? 'cheer' : 'sit', t, 0, { coat: me.coat, face: CONFIG.face, hat: CONFIG.accessories, build: CONFIG.meta.build, chain: true, memo: m.memo || (m.memo = {}) }); else this.character.display();
        pop();
    });

    // ── The road and the little map ─────────────────────────────────────────
    const road = document.createElement('div'), map = document.createElement('div');
    road.id = 'cb-road'; road.setAttribute('role', 'img'); road.innerHTML = STEPS.map((s) => `<i title="${s.name}">${s.icon}</i>`).join('');
    map.id = 'cb-map'; map.setAttribute('role', 'button'); map.tabIndex = 0; map.title = 'Open the map'; map.setAttribute('aria-label', 'Open the map'); map.innerHTML = '<canvas width="264" height="264"></canvas><b></b>';
    // Touch it and it fills the screen. A dialog, so the game waits and Escape closes it.
    const big = document.createElement('dialog');
    big.id = 'cb-big'; big.setAttribute('aria-label', 'Map'); big.innerHTML = '<canvas></canvas><b></b><button class="std-btn" aria-label="Close">✕</button>';
    document.body.append(road, map, big);
    const look = (open) => { if (open && !big.open && document.body.classList.contains('cb-mundo')) { big.showModal(); if (window.game) paintBig(window.game); } else if (!open && big.open) big.close(); };
    map.onclick = () => look(true);
    map.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); look(true); } };
    big.onclick = () => look(false);
    window.addEventListener('keydown', (e) => { if (e.code === 'KeyM' && !e.repeat && !e.metaKey && !e.ctrlKey && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) look(!big.open); });
    const pen = map.firstChild.getContext('2d'), INK = { r: '#4a4f5e', T: '#7b86a8', H: '#c08a5b', s: '#d1698a', m: '#e0a04a', F: '#d9d3c4', p: '#4f9d5a', f: '#357a45', ',': '#5fae5c', '.': '#a9b0bd', b: '#ecd59a', d: '#dfb873', y: '#7d7468', k: '#5c6170', g: '#8d6f9c', l: '#4aa3e0', R: '#9c927f', c: '#4f9d5a', '~': '#4aa3e0' };
    const sizeOf = (ground) => (ground ? AGTerrain.plotsOf(ground) : [8, 8]);
    const tiles = (c, ground, S) => { const [W, H] = sizeOf(ground); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { c.fillStyle = INK[((ground && ground.plots[y]) || '')[x]] || '#6b7180'; c.fillRect(x * S, y * S, S + 1, S + 1); } };
    let base = null, baseOf = null, plan = null, planOf = null;
    /** The town from above, with its houses, fences and trees: only for the big one. */
    function draft(g, S) {
        const ground = g.environment._ground, o = ground ? ground.pos : { x: -2560, z: -2560 }, k = S / PLOT, key = `${S}:${g.environment.obstacles.length}`;
        if (planOf === key && plan) return plan;
        planOf = key; plan = document.createElement('canvas'); [plan.width, plan.height] = sizeOf(ground).map((n) => n * S);
        const c = plan.getContext('2d');
        tiles(c, ground, S); c.fillStyle = '#160b3a3d'; c.fillRect(0, 0, plan.width, plan.height);
        g.environment._solids.filter((q) => q.collision && q.collision.aabb).forEach((q) => {
            const h = q.collision.aabb.halfExtents, w = Math.max(3, h.x * 2 * k), d = Math.max(3, h.z * 2 * k), x = (q.pos.x - o.x) * k, y = (q.pos.z - o.z) * k, id = q.assetId || '';
            if (/Tree|Palm|Cact|Bush|Agave|Plant/i.test(id)) { c.fillStyle = '#1d6b4a'; c.beginPath(); c.arc(x, y, Math.max(w, d, S / 14) * .7, 0, 7); c.fill(); return; }
            const wall = h.y > 90 && Math.min(w, d) > S / 9;
            c.fillStyle = '#0c081866'; c.fillRect(x - w / 2 + 3, y - d / 2 + 4, w, d);
            c.fillStyle = /Fence/.test(id) ? '#8a5a4a' : wall ? '#f3dcc4' : '#a392c4'; c.fillRect(x - w / 2, y - d / 2, w, d);
            if (wall) { c.strokeStyle = '#ff3d8b'; c.lineWidth = 2; c.strokeRect(x - w / 2, y - d / 2, w, d); }
        });
        return plan;
    }
    const small = pen;
    function paintBig(g) {
        const c = big.firstChild, [W, H] = sizeOf(g.environment._ground), S = Math.round(c.clientWidth * Math.min(2, devicePixelRatio || 1) / W);
        c.style.setProperty('--wide', W / H);
        if (!S) return;
        if (c.width !== S * W || c.height !== S * H) { c.width = S * W; c.height = S * H; }
        paint(g, c.getContext('2d'), S);
        big.children[1].textContent = `${g.mundo.now ? g.mundo.now.icon : '🏆'}  ${map.lastChild.textContent}`;
    }
    function paint(g, pen = small, S = 33) {
        const k = pen === small ? 1 : S / 33 * .62, m = g.mundo, ground = g.environment._ground, o = ground ? ground.pos : { x: -2560, z: -2560 }, [W, H] = sizeOf(ground), me = g.playerPosition;
        // The little one shows eight plots around you; what you look for waits at its edge.
        const near = pen === small, L = near ? max(0, min(W - 8, (me.x - o.x) / PLOT - 4)) : 0, T = near ? max(0, min(H - 8, (me.z - o.z) / PLOT - 4)) : 0, hold = (v) => (near ? max(9, min(8 * S - 9, v)) : v);
        const at = (q) => [((q.x - o.x) / PLOT - L) * S, ((q.z - o.z) / PLOT - T) * S];
        if (pen !== small) pen.drawImage(draft(g, S), 0, 0);
        else if (baseOf !== ground) {
            baseOf = ground; base = document.createElement('canvas'); base.width = W * S; base.height = H * S;
            tiles(base.getContext('2d'), ground, S);
        }
        if (pen === small) pen.drawImage(base, -L * S, -T * S);
        const dot = (q, color, r) => { r *= k; const [x, y] = at(q); pen.fillStyle = '#111114'; pen.beginPath(); pen.arc(x, y, r + 3, 0, 7); pen.fill(); pen.fillStyle = color; pen.beginPath(); pen.arc(x, y, r, 0, 7); pen.fill(); };
        g.environment.getCollectibles().forEach((c) => { if (!c.metadata.collected) dot(c.pos, GOLD, 3); });
        m.cepas.forEach((c) => { if (!c.found) dot(c, F.CEPAS[c.id].color, 6); });
        pen.font = `${26 * k}px sans-serif`; pen.textAlign = 'center'; pen.textBaseline = 'middle';
        m.crew.forEach((c) => { if (!Crew.has(c.id)) pen.fillText(c.icon, ...at(c)); });
        m.cops.forEach((c) => dot(c, floor(millis() / 150) % 2 ? '#ff2e3d' : '#2f6bff', 5));
        pen.font = `${24 * k}px sans-serif`; pen.textAlign = 'center'; pen.textBaseline = 'middle';
        Object.values(m.bosses).forEach((b) => { if (b.state !== 'gone') (b.id !== 'ojo' || m.bosses.cara.state === 'gone') && pen.fillText({ dompe: '👹', cara: '👺', ojo: '👁️' }[b.id], ...at(b)); });
        if (m.trip > 0) m.zetas.forEach((z) => { if (!z.got && z.realm === m.realm) dot(z, '#ffffff', 7); }); else if (m.step === 3) m.frogs.forEach((f) => m.zetas.some((z) => z.realm === f.n && !z.got) && pen.fillText('🐸', ...at(f)));
        const to = m.target();
        if (to) { const [x, y] = at(to).map(hold); pen.strokeStyle = '#ffffff'; pen.lineWidth = 5 * k; pen.beginPath(); pen.arc(x, y, (13 + sin(performance.now() / 160) * 4) * k, 0, 7); pen.stroke(); }
        const [x, y] = at(g.playerPosition);
        pen.save(); pen.translate(x, y); pen.rotate(PI - g.body.facing); pen.scale(k, k); pen.fillStyle = '#ffffff'; pen.strokeStyle = '#111114'; pen.lineWidth = 4; pen.beginPath(); pen.moveTo(0, -14); pen.lineTo(10, 10); pen.lineTo(0, 5); pen.lineTo(-10, 10); pen.closePath(); pen.stroke(); pen.fill(); pen.restore();
        map.lastChild.textContent = `🛰️ ${new Date().toLocaleTimeString('es-MX', { hour12: false })}`;                    // the atomic clock
    }
    let tick = 0;
    (function screen() {
        requestAnimationFrame(screen);
        const g = window.game, on = !!(g && g.mundo && !g.demo && g.id === 'WALKER' && !g._interiorState.active && document.body.classList.contains('ag-feed') === false);
        document.body.classList.toggle('cb-mundo', on);
        if (!on) { look(false); return; }
        if (tick++ % 5) return;
        const n = g.mundo.step;
        if (road.dataset.at !== String(n)) { road.dataset.at = n; [...road.children].forEach((e, i) => { e.className = i < n ? 'done' : i === n ? 'now' : ''; }); road.setAttribute('aria-label', g.mundo.now ? g.mundo.now.name : 'WIN THE GAME'); }
        paint(g);
        if (big.open) paintBig(g);
    })();

    // The front page: everybody behind you, and the two of them behind everybody.
    const demo = typeof AGDemos !== 'undefined' && AGDemos.of;                    // only PLAY has one
    if (demo) AGDemos.of = (id) => {
        const s = demo(id);
        if (id !== 'QUEST') return s;
        const draw = s.draw, fake = { inv: 0, phase: 1, state: 'aim' };
        s.draw = (g) => {
            draw(g);
            const p = g.playerPosition, t = millis() / 1000, put = (x, z, f) => { push(); translate(p.x, 0, p.z); rotateY(g.body.facing); translate(x, 0, z); f(); pop(); };
            [['rino', -330, -30], ['rombo', 330, -30], ['rongo', -200, 60], ['axis', 215, 70]].forEach(([k, x, z]) => put(x, z, () => F.draw(k, t)));
            put(-300, -420, () => { noStroke(); F.dompe(fake, t); }); put(300, -420, () => { noStroke(); F.cara({ ...fake, state: 'fire' }, t); });
            emissiveMaterial(0, 0, 0);
        };
        return s;
    };
    window.Mundo = Mundo;
})();
