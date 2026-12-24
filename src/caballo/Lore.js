// src/caballo/Lore.js
// The lore of the show, made into game. Mundo.js calls it; Beat.js draws its machine.
//
//   🐸 TWELVE DIMENSIONS   three are unrolled, nine are curled up on themselves. A frog
//                          opens one of three realities for a while; in there you can
//                          see the Zs, three in each. Out of time, out of there.
//   👹 ONE HEAD AFTER ANOTHER   container, harvester, engine, catfish (HEADS)
//   👁️ EL CABALLERO NEGRO   the satellite of the new order. Its light follows you. Knock
//                          down the three aerials and it falls; then you hit it.
//                          A hat of foil, and it cannot see you.
//   🎛️ THE 404             the sampler the last game is played on
//
// All of it is cartoon: nobody real, no real group of people behind the eye.

(function () {
    'use strict';
    if (typeof WalkerGame === 'undefined' || !window.Fauna) return;
    const { drum, hype, slowMo } = window.Caballo, B = window.Botonazos, F = window.Fauna, GOLD = AGEdition.GOLD;
    const { sin, cos, max, min, abs, hypot, floor, random, atan2 } = Math, far = (a, b) => hypot(a.x - b.x, a.z - b.z);
    const _rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
    const ink = (c, glow) => { fill(c); ambientMaterial(c); if (glow) emissiveMaterial(c); else emissiveMaterial(0, 0, 0); };
    const slab = (x, y, z, w, h, d, r = 6) => { push(); translate(x, y, z); AGShapes.draw({ shape: 'round', w, h, d, r }); pop(); };
    const egg = (x, y, z, rx, ry = rx, rz = rx) => { push(); translate(x, y, z); scale(rx, ry, rz); sphere(1, 16, 12); pop(); };

    // ── The Z of DRZUPREEME ─────────────────────────────────────────────────
    // The whole logo: two bars that end in a spike, the stroke between them, and a point above and below. 2 high.
    const Q = (l) => l.map(([x, y]) => [(x - 564) / 402, (538 - y) / 402]);
    const PARTS = [[[567, 136], [514, 289], [621, 289]], [[415, 289], [466, 531], [495, 387], [495, 289]], [[495, 289], [495, 387], [668, 387], [719, 289]], [[616, 387], [424, 699], [504, 699], [668, 387]],
        [[424, 699], [379, 772], [645, 772], [645, 699]], [[645, 699], [645, 772], [744, 772], [682, 518]], [[511, 772], [567, 940], [634, 772]]]
        .map(Q).map((p) => { const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), mid = (l) => (Math.min(...l) + Math.max(...l)) / 2; return { x: mid(xs), y: mid(ys), shape: { shape: 'prism', p, d: 0.26 } }; });
    /** Upright, its middle at the origin, `h` high. */
    function zeta(h, color = '#dfe6f5', glow = 0.35) {
        const k = _rgb(color);
        push(); scale(h / 2); noStroke(); fill(color); ambientMaterial(color); emissiveMaterial(k[0] * glow, k[1] * glow, k[2] * glow);
        PARTS.forEach((q) => { push(); translate(q.x, -q.y, 0); AGShapes.draw(q.shape); pop(); });
        pop(); emissiveMaterial(0, 0, 0);
    }

    // ── Twelve dimensions ───────────────────────────────────────────────────
    const REALMS = [
        { icon: '🌙', name: 'GRAVEDAD CERO', plot: [5, 4], color: '#7df9ff', high: 330 },
        { icon: '🔢', name: 'MATEMÁTICA PURA', plot: [2, 2], color: '#4dff88', high: 110 },
        { icon: '🪞', name: 'EL ESPEJO', plot: [14, 5], color: '#ff5df0', high: 130 }
    ], TRIP = 26, ALL = 12;
    const open = (m) => 3 + m.zetas.filter((z) => z.got).length;

    function start(m, free) {
        const ground = m.g.environment._ground, edge = (ground ? AGTerrain.plotsOf(ground) : [8, 8]).map((n) => n - 1.3);
        m.trip = 0; m.realm = -1; m.foil = 0; m.zetas = [];
        m.frogs = REALMS.map((r, n) => {
            const at = free(r.plot, 80);
            for (let i = 0; i < 3; i++) {
                const a = i * 2.09 + n, q = [r.plot[0] + sin(a) * 1.05, r.plot[1] + cos(a) * 1.05];
                m.zetas.push({ ...free(q.map((v, i) => max(0.3, min(edge[i], v))), 60), n: n * 3 + i, realm: n, y: -(r.high * (0.65 + i * 0.175)), got: false });
            }
            return { ...at, n, wait: 0 };
        });
        const o = m.bosses.ojo;
        o.lamp = { x: o.x, z: o.z }; o.seen = 0; o.up = 0;
        m.masts = [0, 1, 2].map((i) => ({ ...near(m, o.home, i * 2.09 + 0.5, 430), down: false }));
        m.hat = { ...near(m, o.home, 3.6, 300), wait: 0 };
    }
    const near = (m, o, a, d) => { const f = m.g.environment.resolveCircleBlocksXZ(o.x + sin(a) * d, o.z + cos(a) * d, 60); return { x: f.x, z: f.z }; };

    /** The picture of the world you are in; the page wears it, the interface does not. */
    function wear(m) { const n = m && m.trip > 0 && !m.g.demo ? String(m.realm) : ''; if ((document.body.dataset.realm || '') !== n) { if (n) document.body.dataset.realm = n; else delete document.body.dataset.realm; } }

    function enter(m, f) {
        const g = m.g, r = REALMS[f.n], p = g.playerPosition;
        m.trip = TRIP; m.realm = f.n; m.car = null; f.wait = 3; m.cops = []; m.heat = 0;
        drum('horn'); g.sound('objective'); slowMo(0.5); hype(6); g.fx.hit(10, 0);
        for (let i = 0; i < 4; i++) g.fx.wave(p.x, p.y - i * 40, p.z, [r.color, '#ffffff'][i % 2]);
        g.body.vy = -760; g.body.grounded = false; g.body.launched = true;
        B.shout(`${r.icon} ${r.name}`, true); B.say('marihuanos', 20);
    }
    function leave(m, done) {
        const g = m.g, p = g.playerPosition;
        m.trip = 0; m.realm = -1; g.safe = max(g.safe, 1.5); g.body.gravity = 1650;
        g.fx.hit(14, 0); g.fx.wave(p.x, p.y, p.z, '#ffffff'); drum('scratch');
        if (done) return;
        B.shout('¡Para atrás!', true); B.play('reversa'); g.fx.pop('🚫🚪', p.x, p.y - 200, p.z, true);
    }

    function update(m, dt, p, b) {
        const g = m.g;
        wear(m);
        if (g.demo) return;
        m.foil = max(0, m.foil - dt);
        m.frogs.forEach((f) => {
            f.wait = max(0, f.wait - dt);
            if (m.trip > 0 || f.wait > 0 || far(f, p) > 105 || p.y < -140) return;
            if (m.step < 3) { f.wait = 3; g.fx.pop(`🔒 ${m.now.icon}`, f.x, -190, f.z, true); return; }              // first the one who took them
            if (m.zetas.some((z) => z.realm === f.n && !z.got)) enter(m, f); else { f.wait = 6; g.fx.pop('🐸 👌', f.x, -190, f.z); }
        });
        const zero = m.trip > 0 && m.realm === 0;
        b.gravity = zero ? 560 : 1650;
        if (m.trip > 0) {
            m.trip -= dt; const r = REALMS[m.realm];
            if (m.realm === 1) { m.ice = max(m.ice, 0.2); if (random() < dt * 9) g.fx.pop(['0', '1', 'π', '∞', '404', '12', '√'][floor(random() * 7)], p.x + (random() - 0.5) * 900, p.y - random() * 420, p.z + (random() - 0.5) * 900); }
            if (m.realm === 2) { b.speed *= 1.45; b.sprint *= 1.45; }
            if (random() < 0.3) g.fx.burst(p.x + (random() - 0.5) * 300, p.y - 60, p.z + (random() - 0.5) * 300, r.color, 1, 120, 7);
            const left = m.zetas.filter((z) => z.realm === m.realm && !z.got);
            left.forEach((z) => {
                if (far(z, p) > 125 || abs(p.y - 60 - z.y) > 150) return;
                z.got = true; const n = open(m);
                g.sound('objective'); drum('bell'); hype(6); m.score(80); slowMo(0.25);
                g.fx.burst(z.x, z.y, z.z, '#ffffff', 24, 480, 11); g.fx.wave(p.x, p.y, p.z, r.color); g.fx.pop(`Z ${n}/${ALL}`, z.x, z.y - 120, z.z, true);
                if (n === ALL) { g.sound('victory'); hype(20); B.shout('12 dimensiones', true); B.say('orale'); g.earn(500, p.x, p.y - 260, p.z); }
            });
            if (left.every((z) => z.got)) leave(m, true); else if (m.trip <= 0) leave(m);
        }
        const o = m.bosses.ojo, h = m.hat;
        h.wait = max(0, h.wait - dt);
        if (o.state !== 'sleep' && o.state !== 'gone' && !h.wait && far(h, p) < 95) { h.wait = 15; m.foil = 7; g.sound('collect'); drum('bell'); B.shout('Cabeza de aluminio'); g.fx.burst(p.x, p.y - 150, p.z, '#eef4ff', 18, 360, 9); }
    }

    /** Where the arrow points for these two steps. */
    function target(m, id, near) {
        if (id === 'zeta') return m.trip > 0 ? near(m.zetas.filter((z) => z.realm === m.realm && !z.got)) : near(m.frogs.filter((f) => m.zetas.some((z) => z.realm === f.n && !z.got)));
        const o = m.bosses.ojo;
        return o.state === 'sleep' || o.state === 'dizzy' ? o : near(m.masts.filter((q) => !q.down)) || o;
    }

    // ── The satellite ───────────────────────────────────────────────────────
    function ojo(m, b, dt, p, body) {
        const g = m.g, rest = m.ice > 0, L = b.lamp;
        b.up += ((b.state === 'dizzy' ? 0 : 250) - b.up) * (1 - Math.exp(-(b.state === 'dizzy' ? 7 : 2.4) * dt));
        b.facing = atan2(p.x - b.x, p.z - b.z); b.at -= dt;
        if (b.state === 'intro') { L.x = b.x; L.z = b.z; if (b.at <= 0) { m._go(b, 'aim', 999); b.pulse = 2.5; } return; }
        if (b.state === 'dizzy') {
            const d = far(b, p) || 1;
            if (d < 190 && b.up < 160 && (body.pace > 330 || body.vy > 60) && m.wound(b, 1)) { body.vx = (p.x - b.x) / d * 640; body.vz = (p.z - b.z) / d * 640; body.vy = -540; body.launched = true; body.grounded = false; g.safe = max(g.safe, 1); if (b.state !== 'gone') b.at = min(b.at, 0.5); }
            if (b.state === 'dizzy' && b.at <= 0) { m.masts.forEach((q) => { q.down = false; }); b.seen = 0; b.pulse = 2; m._go(b, 'aim', 999); L.x = b.x; L.z = b.z; drum('horn'); }
            return;
        }
        // Up there: it looks for you, and every so often it beats
        b.x += (b.home.x + sin(m.t * 0.5) * 200 - b.x) * min(1, dt); b.z += (b.home.z + cos(m.t * 0.5) * 200 - b.z) * min(1, dt);
        const lost = m.foil > 0, to = lost ? { x: b.home.x + sin(m.t * 2) * 420, z: b.home.z + cos(m.t * 1.3) * 420 } : p, d = far(L, to) || 1, v = rest ? 0 : (250 + (b.of - b.hp) * 45) * dt;
        L.x += (to.x - L.x) / d * min(d, v); L.z += (to.z - L.z) / d * min(d, v);
        if (far(L, p) < 135 && !lost && !rest) { b.seen += dt; if (b.seen > 0.75) { b.seen = 0; if (m.hurt(L, 760)) { drum('kick'); g.fx.burst(p.x, p.y - 60, p.z, '#ff2e3d', 14, 420, 10); } } } else b.seen = max(0, b.seen - dt * 2);
        if (!rest && (b.pulse -= dt) <= 0) { b.pulse = 3.6 - (b.of - b.hp) * 0.5; m.waves.push({ x: b.x, z: b.z, r: 60, hit: false }); drum('kick'); g.fx.hit(5, 0); }
        m.masts.forEach((q) => {
            if (q.down || far(q, p) > 105 || p.y < -230) return;
            q.down = true; g.sound('hit'); drum('snare'); hype(3); m.score(30); g.fx.hit(10, 0); g.fx.burst(q.x, -160, q.z, '#ff2e3d', 18, 460, 11);
            const n = m.masts.filter((k) => k.down).length; g.fx.pop(`📡 ${n}/3`, q.x, -300, q.z, true);
            if (n === 3) { m._go(b, 'dizzy', 6.5); m.waves = []; slowMo(0.4); drum('horn'); g.fx.pop('💫 → 🐴💥', b.x, -330, b.z, true); }
        });
        if (far(b, b.home) > 9 && far(p, b.home) > 2300) { b.state = 'sleep'; b.up = 0; }                         // you left
    }

    // ── Drawing ─────────────────────────────────────────────────────────────
    function frog(t, color) {
        const puff = 1 + max(0, sin(t * 3)) * 0.25;
        ink('#57c84d'); egg(0, -34, 0, 46, 34, 42); [-1, 1].forEach((s) => { egg(s * 42, -16, 6, 20, 15, 28); egg(s * 26, -66, 14, 17); });
        ink('#d8f5a8'); egg(0, -26, 18, 34 * puff, 23 * puff, 30); ink('#ffffff'); [-1, 1].forEach((s) => egg(s * 27, -68, 23, 12)); ink('#111114'); [-1, 1].forEach((s) => egg(s * 27, -68, 33, 6, 8, 4));
        ink(color, true); [[-20, -58, -18], [16, -60, -20], [0, -66, -6], [30, -44, -22], [-34, -42, -14]].forEach(([x, y, z], i) => egg(x, y, z, 6 + i % 2 * 2));
        ink('#1f5a22'); slab(0, -44, 41, 44, 4, 5, 2);
    }
    /** A pyramid with an eye, wings of sun and the ears of a horse. */
    function knight(t, o = {}) {
        const hot = o.hurt ? '#ffffff' : '#ff2e3d', dark = o.hurt ? '#ffffff' : '#15131d';
        push(); noStroke(); if (o.down) { rotateZ(0.32 + sin(t * 5) * 0.07); }
        ink(dark); push(); rotateX(PI); rotateY(PI / 4); cone(150, 210, 4, 1); pop();
        ink('#2b2740'); slab(0, 112, 0, 250, 20, 200, 6); ink(hot, true); slab(0, 126, 0, 210, 6, 164, 3);
        ink(dark); [-1, 1].forEach((s) => { push(); translate(s * 34, -112, 0); rotateZ(s * 0.22); rotateX(PI); cone(17, 62, 10, 1); pop(); slab(s * 150, 40, 0, 90, 12, 14, 4); });
        [-1, 1].forEach((s) => { push(); translate(s * 285, 40, 0); rotateX(0.35 + sin(t * 0.8) * 0.12); ink('#1d3d8f'); slab(0, 0, 0, 190, 128, 9, 4); ink('#5b8cff', true); [-62, 0, 62].forEach((x) => slab(x, 0, 5, 3, 122, 3, 1)); [-30, 30].forEach((y) => slab(0, y, 5, 184, 3, 3, 1)); pop(); });
        push(); translate(0, 34, 62); ink('#f5f1e6'); egg(0, 0, 0, 62, 34, 28); ink(o.down ? '#3ddc84' : hot, true); egg(sin(t * 1.4) * 14, 0, 18, 23, 25, 16); ink('#0a0910'); egg(sin(t * 1.4) * 16, 0, 31, 10, 19, 7); pop();
        pop(); emissiveMaterial(0, 0, 0);
    }
    function mast(q, t) {
        ink('#3a3654'); push(); translate(0, -8, 0); cylinder(44, 16, 14, 1); pop();
        push(); if (q.down) { translate(0, -20, 0); rotateZ(1.25); translate(0, 20, 0); }
        ink('#8a86a8'); push(); translate(0, -120, 0); cylinder(8, 230, 8, 1); pop(); ink('#d9d5ee'); push(); translate(0, -238, 0); rotateX(-0.9 + sin(t) * 0.2); cone(58, 34, 18, 1); pop();
        ink(q.down ? '#3a3654' : '#ff2e3d', !q.down && floor(t * 4) % 2 === 0); egg(0, -270, 0, 13); pop(); emissiveMaterial(0, 0, 0);
    }
    const foil = (h) => { ink('#dfe8f7'); emissiveMaterial(70, 80, 100); push(); rotateX(PI); cone(h * 0.55, h, 7, 1); pop(); emissiveMaterial(0, 0, 0); };

    function draw(m, t, see, at) {
        const g = m.g, p = g.playerPosition, s = m.step;
        if (g.demo) return;
        m.frogs.forEach((f) => {
            if (!see(f)) return;
            const live = s >= 3 && m.zetas.some((z) => z.realm === f.n && !z.got), c = REALMS[f.n].color;
            at(f, live ? -abs(sin(t * 3 + f.n)) * 14 : 0, atan2(p.x - f.x, p.z - f.z), () => { noStroke(); frog(t + f.n, c); });
            g.ring(f.x, 0, f.z, 82 + sin(t * 4) * 8, live ? c : '#5b5674', live ? 9 : 4);
        });
        if (m.trip > 0) m.zetas.forEach((z) => {
            if (z.got || z.realm !== m.realm) return;
            const c = REALMS[z.realm].color;
            at(z, z.y + sin(t * 2.4 + z.n) * 14, atan2(_renderer._curCamera.eyeX - z.x, _renderer._curCamera.eyeZ - z.z) + sin(t * 1.6 + z.n) * 0.6, () => zeta(190, '#f4f7ff', 0.75));
            g.ring(z.x, 0, z.z, 96, c, 8); push(); translate(z.x, -760, z.z); noStroke(); ink(c, true); cylinder(6, 1500, 8, 1); pop(); emissiveMaterial(0, 0, 0);
        });
        const o = m.bosses.ojo;
        if (o.state === 'gone') return;
        if (o.state === 'sleep') { if (s >= 3) { const a = t * 0.05; push(); translate(p.x + sin(a) * 1500, -1250, p.z + cos(a) * 1500); rotateY(a + PI); scale(0.8); knight(t); pop(); } return; }       // it has been up there all along
        const L = o.lamp, down = o.state === 'dizzy', hurt = o.inv > 0 && floor(t * 18) % 2;
        push(); translate(o.x, -150 - o.up, o.z); rotateY(o.facing); if (!down) rotateX(0.35); knight(t, { down, hurt }); pop();
        g.blob(o.x, 0, o.z, 130, 90);
        if (down) g.ring(o.x, 0, o.z, 195 + sin(t * 9) * 12, '#3ddc84', 10);
        else {
            const c = o.seen > 0 ? '#ff2e3d' : m.foil > 0 ? '#8a86a8' : '#ffd24a';
            for (let i = 1; i <= 7; i++) { const k = i / 7; g.ring(o.x + (L.x - o.x) * k, (-60 - o.up) * (1 - k), o.z + (L.z - o.z) * k, 14 + 121 * k, c, i === 7 ? 14 : 4); }
            g.ring(L.x, 0, L.z, 135 * min(1, o.seen / 0.75), '#ff2e3d', 9);
        }
        m.masts.forEach((q) => { at(q, 0, q.x, () => { noStroke(); mast(q, t); }); if (!q.down && !down) g.ring(q.x, 0, q.z, 88 + sin(t * 5) * 8, '#ff2e3d', 7); });
        if (!m.hat.wait) { at(m.hat, -70 - sin(t * 3) * 9, t * 1.5, () => { noStroke(); foil(74); }); g.ring(m.hat.x, 0, m.hat.z, 62, '#dfe8f7', 6); }
        if (m.foil > 0 && (m.foil > 1.5 || floor(t * 8) % 2)) { push(); translate(p.x, p.y - 218, p.z); rotateY(t); noStroke(); foil(58); pop(); }
    }

    // ── One head after another ──────────────────────────────────────────────
    const HEADS = ['CABEZA DE DOMPE', 'CABEZA DE TRILLADORA', 'CABEZA DE MOTOR', 'HOCICO DE BAGRE'], TURN = ['throw', 'fire', 'warn', 'fire'];
    const headOf = (hp) => (hp > 6 ? 0 : hp > 4 ? 1 : hp > 2 ? 2 : 3);
    const eyes = (b, t, x, y, z, k = 1) => [-1, 1].forEach((s) => { ink('#ffffff'); egg(s * x, y, z, 28 * k, 30 * k, 14); ink('#111114'); if (b.state === 'dizzy') { push(); translate(s * x, y, z + 14); rotateZ(t * 6); box(34 * k, 6, 4); box(6, 34 * k, 4); pop(); } else egg(s * (x - 5), y + 6, z + 11, 11 * k, 13 * k, 6); push(); translate(s * x, y - 31 * k, z + 6); rotateZ(s * 0.35); box(62 * k, 12, 12); pop(); });
    const heads = [null,
        (b, t, c) => {                                                                                        // the harvester: a reel of blades for a mouth
            ink(c('#d9422b')); slab(0, -240, -10, 224, 130, 170, 14); ink(c('#f2c14e')); slab(0, -318, -30, 150, 60, 110, 10); ink('#8fd3ff'); slab(0, -322, 28, 128, 40, 8, 4); eyes(b, t, 46, -262, 80);
            push(); translate(0, -190, 118); rotateX(t * (b.state === 'dizzy' ? 1 : b.state === 'fire' ? 13 : 6)); ink('#4a4f5c'); push(); rotateZ(HALF_PI); cylinder(16, 270, 12, 1); pop(); for (let i = 0; i < 6; i++) { push(); rotateX(i * PI / 3); ink(i % 2 ? '#e8ebf0' : '#ffd24a'); slab(0, -44, 0, 262, 10, 20, 3); pop(); } pop();
            ink('#4a4f5c'); push(); translate(86, -372, -50); cylinder(9, 90, 10, 1); pop();
        },
        (b, t, c) => {                                                                                        // the outboard engine
            const r = b.state === 'dash' || b.state === 'warn' ? 34 : 9; ink(c('#1f2430')); slab(0, -262, 0, 190, 150, 170, 34); ink(c('#c8ccd6')); slab(0, -190, 0, 150, 26, 140, 8); ink('#ff2e3d', true); slab(0, -322, 60, 150, 10, 54, 4); eyes(b, t, 44, -268, 84); ink('#ffffff'); slab(0, -222, 86, 96, 14, 6, 3);
            push(); translate(0, -268, -110); rotateZ(t * r); ink('#e8b04a'); for (let i = 0; i < 3; i++) { push(); rotateZ(i * 2.094); translate(0, -52, 0); rotateY(0.5); egg(0, 0, 0, 24, 48, 6); pop(); } egg(0, 0, -6, 18); pop();
            [-1, 1].forEach((s) => { ink('#8a8fa0'); push(); translate(s * 100, -300, -30); rotateZ(s * 0.6); cylinder(11, 70, 10, 1); pop(); });
        },
        (b, t, c) => {                                                                                        // the catfish: all mouth and whiskers
            const mouth = b.state === 'fire' ? 0.5 + abs(sin(t * 12)) * 0.6 : 0.25 + abs(sin(t * 2)) * 0.2; ink(c('#5d6b74')); egg(0, -252, -10, 138, 84, 108); ink(c('#c9d3c4')); egg(0, -214, 8, 124, 52, 104); ink('#5c1526'); egg(0, -222, 88, 96, 14 + mouth * 34, 32); ink(c('#7b8a92')); [-1, 1].forEach((s) => { push(); translate(0, -222 + s * (14 + mouth * 30), 92); egg(0, 0, 0, 104, 13, 30); pop(); });
            eyes(b, t, 86, -300, 46, 0.8); ink('#39444b'); [-1, 1].forEach((s) => [0, 1].forEach((i) => AGShapes.draw({ shape: 'tube', p: [[s * 88, -222 + i * 22, 84], [s * 140, -206 + i * 34, 108], [s * 186, -236 + i * 60, 96], [s * 222, -196 + i * 50, 70]], t: 5 })));
            push(); translate(0, -330, -40); rotateX(-0.4); ink(c('#46535b')); egg(0, 0, 0, 9, 50, 40); pop();
        }];

    // ── The machine of the last game ────────────────────────────────────────
    const TEAL = '#0f4a55', CREAM = '#ffe3b0';
    /** Lying on the floor, its buttons up, w wide and d deep; `hit` 0..1 lights the pads. */
    function sampler(t, w, d, hit = 0, beat = 0) {
        const k = w / 640, glow = (c, e) => { const v = _rgb(c); fill(c); ambientMaterial(c); emissiveMaterial(v[0] * e, v[1] * e, v[2] * e); };
        noStroke(); glow(TEAL, 0.25); slab(0, 0, 0, w, 40 * k, d, 14); glow('#0b343c', 0.3); slab(0, -20 * k, 0, w * 0.94, 6 * k, d * 0.94, 8);
        const top = -26 * k, line = d * 0.5;
        glow('#17717d', 0.4); slab(0, top, line * 0.8, w * 0.86, 8 * k, d * 0.13, 6); [-0.32, -0.11, 0.11, 0.32].forEach((x, i) => { push(); translate(x * w, top - 14 * k, line * 0.8); glow(CREAM, 0.35); cylinder(24 * k, 26 * k, 18, 1); rotateY(sin(t * 0.7 + i) * 1.4); glow('#ff2e3d', 0.8); translate(0, -14 * k, 12 * k); box(5 * k, 3 * k, 20 * k); pop(); });
        push(); translate(0, top, line * 0.36); glow(CREAM, 0.4); cylinder(74 * k, 9 * k, 30, 1); translate(0, -7 * k, 0); glow('#0f4a55', 0.4); cylinder(60 * k, 8 * k, 30, 1); rotateY(sin(t * 0.8) * 0.4); translate(0, -9 * k, 0); rotateX(HALF_PI); zeta(104 * k * (1 + beat * 0.12), '#ffffff', 0.7); pop();
        for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const n = r * 4 + c, lit = n === floor(t * 6) % 16 ? 0.9 : 0.3 + hit * 0.3; glow(n === 15 ? '#ffb02e' : CREAM, lit); slab((c - 1.5) * w * 0.205, top - 3 * k, line * -0.03 - r * d * 0.125, w * 0.165, 14 * k, d * 0.1, 7); }
        emissiveMaterial(0, 0, 0);
    }

    window.Lore = { ALL, REALMS, HEADS, TURN, headOf, heads, open, start, update, target, ojo, draw, zeta, sampler, knight, frog, wear };
})();
