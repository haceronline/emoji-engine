// src/graphics/NightLights.js
// A town when the sun goes down: neon on the shops, bulbs between the palms, a sign
// with a bad contact. It reads the models of the map and dresses each one, so a map you
// make at dusk gets its lights too. Everything that glows is baked in a few meshes, one
// per way of blinking, and the nearest lights really paint the street (AGWorld.lamps).
//
// Nothing blinks more than twice a second, and with "reduce motion" nothing blinks.

(function () {
    'use strict';

    const RED = '#ff2b24', TEAL = '#19d3c5', AMBER = '#ffb02e', PINK = '#ff3d8b', CREAM = '#ffe2a8', GREEN = '#3dff8e', BLUE = '#4a7dff';
    const STEADY = 0, ONE = 1, TWO = 2, LOOSE = 3;       // always on · in turns · in turns · bad contact
    const HORSE = AGEdition.on;
    const SIGNS = HORSE ? [['CERVEZA', RED, TEAL], ['DISCOS', TEAL, PINK], ['TACOS', AMBER, RED], ['BEATS 404', PINK, TEAL]] : [['PIZZA', RED, TEAL], ['ARCADE', TEAL, PINK], ['TACOS', AMBER, RED], ['MUSIC', PINK, TEAL]];
    const POSTERS = HORSE ? [['MODO CABALLO', PINK, TEAL], ['BBOLIVE', AMBER, RED]] : [['EMOJI ENGINE', PINK, TEAL], ['PLAY', AMBER, RED]];
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    const rgb = (c) => AGBake.colorOf(c), hot = (c) => rgb(c).map((v) => v + (255 - v) * 0.16);
    const apply = (m, [x, y, z]) => ({ x: m[0] * x - m[1] * y + m[2] * z + m[3], y: m[4] * x - m[5] * y + m[6] * z + m[7], z: m[8] * x - m[9] * y + m[10] * z + m[11] });      // y is up here, as in the models
    const lit = (way, t, seed = 0) => {
        if (calm.matches || way === STEADY) return true;
        if (way === LOOSE) { const k = (t + seed * 1.7) % 6.5; return !(k < 0.12 || k > 0.62 && k < 0.95); }
        return (Math.floor(t * 1.1) % 2 === 0) === (way === ONE);
    };

    /** Everything that glows in a map: { tubes, halos, signs, lamps }. */
    function dress(models) {
        const tubes = [0, 1, 2, 3].map(() => AGBake.mesh()), halos = [0, 1, 2, 3].map(() => AGBake.mesh()), used = [0, 0, 0, 0], glows = [0, 0, 0, 0], signs = [], lamps = [];
        const line = (m, way, color, p, t = 2) => { tubes[way].part({ shape: 'tube', p: p.map(([x, y, z]) => [x, -y, z]), t }, m, hot(color)); used[way]++; };
        // A soft spot of light: it fades to black, and black adds nothing.
        const fan = (way, color, k, spot) => {
            const g = halos[way], c = rgb(color), v = (a, r, s) => { const p = spot(Math.cos(a) * r, Math.sin(a) * r); return g.vertex(p.x, p.y, p.z, 0, -1, 0, c, s); };
            const mid = v(0, 0, k), N = 18, rings = [[0.3, 0.52], [0.62, 0.17], [1, 0]].map(([r, s]) => Array.from({ length: N }, (_, i) => v(i / N * Math.PI * 2, r, k * s)));
            for (let i = 0; i < N; i++) {
                const j = (i + 1) % N;
                g.f.push([mid, rings[0][i], rings[0][j]]);
                [0, 1].forEach((q) => g.f.push([rings[q][i], rings[q + 1][i], rings[q + 1][j]], [rings[q][i], rings[q + 1][j], rings[q][j]]));
            }
            glows[way]++;
        };
        const pool = (way, color, at, r, k = 0.42) => fan(way, color, k * 0.62, (x, z) => ({ x: at.x + x * r, y: -4, z: at.z + z * r }));
        const halo = (m, way, color, [x, y, z], rx, ry, k = 0.4) => fan(way, color, k, (a, b) => apply(m, [x + a * rx, y + b * ry, z]));
        const lamp = (m, color, at, power = 1, reach = 330, way = STEADY) => { const p = apply(m, at); lamps.push({ ...p, c: rgb(color).map((v) => v / 255 * power), reach, way, seed: lamps.length }); return p; };
        const bulb = (at, way, color, r) => { tubes[way].part({ shape: 'round', w: r * 2, h: r * 2, d: r * 2, r: r * 0.9 }, AGBake.place(at), hot(color)); used[way]++; };
        let shops = 0;

        const DRESS = {
            Shop(m) {
                const n = shops++, [text, a, b] = SIGNS[n % SIGNS.length], way = n % 4 === 1 ? LOOSE : STEADY;
                signs.push({ m, at: [0, 189, 59], w: 156, h: 40, text, a, b, way, seed: n });
                [-1, 1].forEach((k) => line(m, STEADY, b, [[k * 82, 190, 57], [k * 107, 190, 57], [k * 107, 10, 62]], 1.8));
                halo(m, way, a, [0, 188, 62], 170, 92, 0.36);
                pool(way, a, apply(m, [0, 0, 130]), 330);
                lamp(m, a, [0, 150, 120], 1.5, 330, way);
            },
            HotDogs(m) {
                signs.push({ m, at: [0, 166, 51], w: 124, h: 25, text: 'JOTDOGS', a: AMBER, b: RED, way: STEADY, seed: 9 });
                for (let i = 0; i < 9; i++) bulb(apply(m, [-64 + i * 16, 186, 50]), i % 2 ? ONE : TWO, i % 2 ? CREAM : RED, 5);
                pool(STEADY, AMBER, apply(m, [0, 0, 60]), 300, 0.5); lamp(m, AMBER, [0, 130, 70], 1.7, 280);
            },
            Church(m) {
                line(m, STEADY, TEAL, [[-94, 30, 98], [0, 181, 98], [94, 30, 98]], 2.4);
                halo(m, STEADY, TEAL, [0, 105, 100], 150, 130, 0.22); pool(STEADY, TEAL, apply(m, [0, 0, 150]), 340); lamp(m, TEAL, [0, 110, 150], 1.2);
            },
            CityHall(m) {
                [[-146, -50, GREEN], [-48, 48, CREAM], [50, 146, RED]].forEach(([a, b, c]) => { line(m, STEADY, c, [[a, 133, 52], [b, 133, 52]], 2.6); halo(m, STEADY, c, [(a + b) / 2, 128, 54], 74, 44, 0.3); pool(STEADY, c, apply(m, [(a + b) / 2, 0, 110]), 230, 0.3); });
                lamp(m, GREEN, [-100, 90, 110], 0.8, 240); lamp(m, RED, [100, 90, 110], 0.9, 240);
            },
            Silo(m) {
                line(m, STEADY, GREEN, [[-24, 246, 6], [-24, 20, 6]], 2.2); line(m, STEADY, GREEN, [[32, 246, 6], [32, 20, 6]], 2.2);
                bulb(apply(m, [4, 266, -22]), ONE, RED, 9); halo(m, ONE, RED, [4, 266, -20], 70, 70, 0.7); lamp(m, GREEN, [4, 120, 90], 1.1);
                pool(STEADY, GREEN, apply(m, [4, 0, 80]), 330, 0.3);
            },
            CitySign(m) { pool(STEADY, PINK, apply(m, [0, 0, 40]), 420, 0.42); pool(STEADY, TEAL, apply(m, [90, 0, 30]), 300, 0.3); lamp(m, PINK, [-70, 45, 75], 1.4, 260); lamp(m, TEAL, [80, 45, 75], 1.3, 260); },
            Casita(m, o) {
                for (let i = 0; i < 6; i++) bulb(apply(m, [-76 + i * 13, 99 - Math.sin(i / 5 * Math.PI) * 6, 107]), i % 2 ? ONE : TWO, [RED, AMBER, TEAL, PINK][(i + (o.shade || 0)) % 4], 4.4);
                pool(STEADY, AMBER, apply(m, [-20, 0, 120]), 240, 0.34); lamp(m, AMBER, [-44, 80, 112], 0.9, 230);
            },
            House(m, o, i) { pool(STEADY, i % 3 ? AMBER : CREAM, apply(m, [0, 0, 130]), 260, 0.34); lamp(m, AMBER, [0, 80, 130], 1, 260); for (let k = 0; k < 9; k++) if (i % 2) bulb(apply(m, [-96 + k * 24, 112 - Math.sin(k / 8 * Math.PI) * 7, 96]), k % 2 ? ONE : TWO, [RED, AMBER, TEAL, PINK][k % 4], 4.2); },
            TrafficLight(m) { [[210, RED], [186, AMBER], [162, GREEN]].forEach(([y, c], k) => { if (k !== 1) halo(m, k ? ONE : TWO, c, [0, y, 26], 30, 30, 0.6); }); },
            Tent(m, o, i) { const c = [AMBER, TEAL, PINK][i % 3]; pool(STEADY, c, o.pos, 260, 0.44); lamp(m, c, [0, 50, 90], 1.1, 260); },
            Fountain(m) { halo(m, STEADY, TEAL, [0, 60, 0], 110, 80, 0.3); pool(STEADY, TEAL, apply(m, [0, 0, 0]), 280, 0.42); lamp(m, TEAL, [0, 90, 0], 1.3, 300); },
            Container(m, o, i) { const c = i % 2 ? AMBER : BLUE; pool(STEADY, c, apply(m, [0, 0, 190]), 260, 0.3); lamp(m, c, [0, 120, 180], 0.9, 280); },
            Fence(m, o, i) {
                if (!HORSE) return; const c = i % 2 ? TEAL : PINK; line(m, STEADY, c, [[-80, 88, 0], [80, 88, 0]], 2.2); pool(STEADY, c, o.pos, 130, 0.2); },
            HayBale(m, o) { if (HORSE) pool(STEADY, GREEN, o.pos, 120, 0.3); },
            Bldg(m, o, i) { const c = [PINK, TEAL, BLUE, RED][i % 4]; pool(STEADY, c, o.pos, 420, 0.3); lamp(m, c, [0, 60, 90], 1.1, 330); },
            StreetLamp(m) { halo(m, STEADY, CREAM, [46, 207, 0], 34, 34, 0.7); const p = apply(m, [46, 200, 0]); pool(STEADY, AMBER, p, 300, 0.36); lamp(m, AMBER, [46, 190, 0], 1.3, 330); },
            FanPalm(m, o, i) {
                const c = i % 2 ? TEAL : PINK;
                for (let k = 0; k < 6; k++) line(m, k % 2 ? ONE : TWO, c, Array.from({ length: 17 }, (_, q) => [Math.cos(q * 0.3927) * (13 - k * 0.5), 34 + k * 26, Math.sin(q * 0.3927) * (13 - k * 0.5)]), 1.7);
                pool(STEADY, c, o.pos, 210, 0.26); lamp(m, c, [30, 100, 30], 0.8, 230);
            },
            Taller(m) {
                signs.push({ m, at: [0, 177, 53], w: 156, h: 32, text: 'TALLER', a: TEAL, b: AMBER, way: LOOSE, seed: 3 });
                line(m, STEADY, TEAL, [[-116, 150, 58], [116, 150, 58]], 2); halo(m, LOOSE, TEAL, [0, 178, 56], 150, 70, 0.3); pool(STEADY, AMBER, apply(m, [0, 0, 100]), 360, 0.42); lamp(m, AMBER, [-50, 90, 80], 1.5, 320);
            },
            Taqueria(m) {
                signs.push({ m, at: [0, 173, 76], w: 146, h: 29, text: 'TACOS AL PASTOR', a: AMBER, b: GREEN, way: STEADY, seed: 5 });
                for (let i = 0; i < 11; i++) bulb(apply(m, [-90 + i * 18, 133 - Math.sin(i / 10 * Math.PI) * 9, 80]), i % 2 ? ONE : TWO, [AMBER, GREEN, RED][i % 3], 4.6);
                halo(m, STEADY, AMBER, [0, 172, 78], 150, 70, 0.34); pool(STEADY, AMBER, apply(m, [0, 0, 70]), 340, 0.5); lamp(m, AMBER, [-20, 120, 60], 1.7, 320);
            },
            Stage(m) {
                signs.push({ m, at: [0, 140, -43], w: 188, h: 94, text: HORSE ? 'BBOLIVE' : 'LIVE', a: PINK, b: TEAL, way: STEADY, seed: 6 });
                [[-1, PINK], [1, TEAL]].forEach(([k, c]) => { line(m, STEADY, c, [[k * 146, 34, 62], [k * 146, 226, 53], [0, 232, 53]], 2.6); pool(STEADY, c, apply(m, [k * 90, 0, 130]), 420, 0.5); lamp(m, c, [k * 90, 150, 110], 2, 430); });
                for (let i = 0; i < 5; i++) halo(m, i % 2 ? ONE : TWO, [PINK, AMBER, TEAL][i % 3], [-96 + i * 48, 203, 58], 34, 34, 0.7);
                halo(m, STEADY, PINK, [0, 140, -40], 190, 100, 0.34); line(m, STEADY, CREAM, [[-152, 31, 66], [152, 31, 66]], 1.8);
            },
            WaterTower(m) { line(m, STEADY, TEAL, Array.from({ length: 25 }, (_, i) => [Math.cos(i * 0.2618) * 63, 258, Math.sin(i * 0.2618) * 63]), 2.4); bulb(apply(m, [0, 340, 0]), ONE, RED, 10); halo(m, ONE, RED, [0, 338, 4], 60, 60, 0.7); pool(STEADY, TEAL, apply(m, [0, 0, 0]), 340, 0.34); lamp(m, TEAL, [0, 90, 70], 1.1); },
            Greenhouse(m) { pool(STEADY, GREEN, apply(m, [0, 0, 90]), 420, 0.36); lamp(m, GREEN, [0, 70, 150], 1.4, 340); halo(m, STEADY, GREEN, [0, 50, 124], 150, 90, 0.25); },
            Billboard(m, o, i) { const [text, a, b] = POSTERS[i % 2]; signs.push({ m, at: [0, 176, 9], w: 246, h: 62, text, a, b, way: i % 3 ? STEADY : LOOSE, seed: i }); halo(m, STEADY, a, [0, 176, 12], 210, 100, 0.34); pool(STEADY, a, apply(m, [0, 0, 80]), 340, 0.36); lamp(m, a, [0, 120, 80], 1.4, 340); },
            FloodLight(m) { for (let k = 0; k < 6; k++) halo(m, STEADY, CREAM, [-32 + (k % 3) * 32, k < 3 ? 262 : 286, 18], 30, 30, 0.7); const p = apply(m, [0, 0, 150]); pool(STEADY, CREAM, p, 420, 0.3); lamp(m, CREAM, [0, 90, 150], 1.3, 430); },
            Lowrider(m, o) { pool(STEADY, [PINK, TEAL, GREEN, AMBER][(o.shade || 0) & 3], o.pos, 250, 0.7); lamp(m, PINK, [0, 20, 0], 0.8, 220); },
            Cuatro(m) {
                signs.push({ m, at: [22, 116, 9], w: 108, h: 54, text: '4:20', a: GREEN, b: GREEN, way: STEADY, seed: 8 });
                [-72, -46, -22, 0, 22, 46, 72].forEach((d) => { const a = d * Math.PI / 180, l = 30 - Math.abs(d) * 0.17, u = [Math.sin(a), Math.cos(a)], w = 4.6, q = (k, s) => [-52 + u[0] * l * k - u[1] * w * s, 98 + u[1] * l * k + u[0] * w * s, 10]; line(m, STEADY, GREEN, [q(0, 0), q(0.5, 1), q(1, 0), q(0.5, -1), q(0, 0)], 1.1); });
                line(m, STEADY, GREEN, [[-52, 98, 10], [-52, 86, 10]], 1.3); halo(m, STEADY, GREEN, [0, 116, 12], 150, 90, 0.36); pool(STEADY, GREEN, apply(m, [0, 0, 70]), 380, 0.5); lamp(m, GREEN, [0, 90, 80], 1.7, 380);
            },
            Speaker(m, o, i) { const c = i % 2 ? PINK : TEAL; pool(STEADY, c, o.pos, 190, 0.4); },
            Statue(m) { pool(STEADY, RED, apply(m, [0, 0, 0]), 330, 0.4); lamp(m, RED, [0, 70, 90], 1.5, 260); }
        };
        const palms = [];
        models.forEach((o, i) => {
            const type = String(o.assetId).split('_')[0], f = DRESS[type];
            if (!f) return;
            f(AGBake.place(o.pos, o.rot, o.scale), o, i);
            if (type === 'FanPalm') palms.push(o);
        });
        // Bulbs from palm to palm along the boulevard.
        palms.forEach((a) => {
            const b = palms.filter((q) => q !== a && Math.abs(q.pos.z - a.pos.z) < 20 && q.pos.x > a.pos.x && q.pos.x - a.pos.x < 480).sort((p, q) => p.pos.x - q.pos.x)[0] || palms.filter((q) => q !== a && Math.abs(q.pos.x - a.pos.x) < 20 && q.pos.z > a.pos.z && q.pos.z - a.pos.z < 480).sort((p, q) => p.pos.z - q.pos.z)[0];
            if (!b) return;
            const h = -196 * Math.min(a.scale.y, b.scale.y), N = 9, at = (k) => [a.pos.x + (b.pos.x - a.pos.x) * k, h + Math.sin(k * Math.PI) * 62, a.pos.z + (b.pos.z - a.pos.z) * k];
            tubes[0].part({ shape: 'tube', p: Array.from({ length: 9 }, (_, i) => at(i / 8)), t: 1.1 }, null, '#2a2036'); used[0]++;
            for (let i = 1; i < N; i++) { const [x, y, z] = at(i / N); bulb({ x, y: y + 9, z }, i % 2 ? ONE : TWO, [CREAM, RED, CREAM, TEAL][i % 4], 7.5); }
        });
        const id = `neon${++made}`;
        return { tubes: tubes.map((g, i) => (used[i] ? g.done(`${id}t${i}`) : null)), halos: halos.map((g, i) => (glows[i] ? g.done(`${id}h${i}`) : null)), signs, lamps };
    }
    let made = 0;

    /** A neon sign painted once: glass tubes on a dark board. */
    const boards = new Map();
    function board(text, a, b, w = 512, h = 128) {
        const key = [text, a, b, w].join('|');
        if (!boards.has(key)) {
            const g = createGraphics(w, h), c = g.drawingContext; g.pixelDensity(1);
            c.fillStyle = '#120d1c'; c.fillRect(0, 0, w, h);
            const glow = (color, draw) => { c.lineJoin = c.lineCap = 'round'; [[h * 0.26, 0.9], [h * 0.12, 1]].forEach(([blur, alpha]) => { c.shadowColor = color; c.shadowBlur = blur; c.globalAlpha = alpha; c.strokeStyle = c.fillStyle = color; draw(false); }); c.shadowBlur = 0; c.globalAlpha = 1; c.strokeStyle = c.fillStyle = '#fff4ea'; draw(true); };
            glow(b, (core) => { c.lineWidth = core ? h * 0.018 : h * 0.05; c.beginPath(); c.roundRect(h * 0.1, h * 0.1, w - h * 0.2, h * 0.8, h * 0.16); c.stroke(); });
            c.textAlign = 'center'; c.textBaseline = 'middle';
            const size = Math.min(h * 0.6, (w - h * 0.6) / Math.max(1, text.length) * 1.5);
            c.font = `italic 900 ${size}px "Arial Black", Impact, sans-serif`;
            glow(a, (core) => { if (core) { c.fillStyle = '#fff'; c.globalAlpha = 0.72; } c.fillText(text, w / 2, h * 0.54, w - h * 0.5); c.globalAlpha = 1; });
            boards.set(key, g);
        }
        return boards.get(key);
    }

    let of = null, set = null;
    /** What the light shaders have to know about the time of day. */
    const mood = () => MapPresets.now(window.game && window.game.id === 'DRIFT' ? 'DRIFT' : 'WALKER').mood;
    const hour = () => { const m = mood(); AGWorld.hour(m && m.neon ? 1 : 0, (m && m.day) || 0); };
    const dusk = () => { const m = mood(); return !!(m && m.neon); };
    /** The nearest lamps light the street; the last ones come in little by little. */
    function shine(eye, t) {
        const near = set.lamps.map((l) => ({ l, d: Math.hypot(l.x - eye.x, l.z - eye.z) })).filter((q) => q.d < 1700).sort((a, b) => a.d - b.d), first = near[AGWorld.lampsMax], end = first ? first.d : 1700;
        AGWorld.lamps(near.slice(0, AGWorld.lampsMax).map(({ l, d }) => { const k = Math.min(1, (end - d) / 160) * (lit(l.way, t, l.seed) ? 1 : 0.12); return { x: l.x, y: l.y, z: l.z, reach: l.reach, c: l.c.map((v) => v * k) }; }));
    }

    const scenery = Environment.prototype.drawScenery;
    Environment.prototype.drawScenery = function () {
        if (AGWorld.ready) hour();
        if (!dusk() || !AGWorld.ready) { scenery.call(this); return; }
        if (this._stale) this._bake();
        const t = millis() / 1000;
        if (of !== this._models) { if (set) [...set.tubes, ...set.halos].forEach((g) => g && AGBake.drop(g)); of = this._models; set = dress(this._models || []); }
        const g = window.game, whole = !this.shrink || this.shrink === 1;
        if (whole && AGWorld.lit) shine((g && (g.playerPosition || g.character && g.character.position)) || { x: 0, z: 0 }, t);
        scenery.call(this);
        push(); noLights(); noStroke(); fill(255);
        set.tubes.forEach((m, way) => { if (m && lit(way, t)) model(m); });
        set.signs.forEach((s) => {
            push(); applyMatrix(s.m[0], s.m[4], s.m[8], 0, s.m[1], s.m[5], s.m[9], 0, s.m[2], s.m[6], s.m[10], 0, s.m[3], s.m[7], s.m[11], 1);
            translate(s.at[0], -s.at[1], s.at[2]); tint(lit(s.way, t, s.seed) ? 255 : 70); texture(board(s.text, s.a, s.b)); plane(s.w, s.h); translate(0, 0, -1); rotateY(PI); plane(s.w, s.h); noTint(); pop();
        });
        const gl = drawingContext;
        AGWorld.flush();
        blendMode(ADD); gl.depthMask(false); fill(255);
        set.halos.forEach((m, way) => { if (m && lit(way, t)) model(m); });
        gl.depthMask(true); blendMode(BLEND);
        pop();
    };

    // CABALLO MODE: pink on one side of you and cyan on the other, in every game.
    if (HORSE) {
    const sky = Game.prototype._drawBackdropGradient;
    Game.prototype._drawBackdropGradient = function (top, low) {
        sky.call(this, top, low);
        if (this.id === 'DRIFT' || !AGWorld.ready || !AGWorld.lit) return;                    // the race has its own
        const p = this.id === 'RUNNER' ? { x: this.x || 0, z: (this.far || 0) + 160 } : this.playerPosition || { x: 0, z: 0 };
        pointLight(235, 50, 165, p.x - 330, -300, p.z); pointLight(40, 190, 245, p.x + 330, -300, p.z);
    };

    }

    // The road of WORK OUT: the same five places, all of them at night.
    if (HORSE && typeof RUNNER_PLACES !== 'undefined') {
        const NIGHT = [['#2e3150', '#3f3f6b'], ['#5a3a62', '#7a4f86'], ['#33304f', '#2c5a58'], ['#4a2f55', '#7c4a74'], ['#2a2348', '#43336f']], EDGE = [PINK, TEAL, GREEN, AMBER, PINK];
        RUNNER_PLACES.forEach((p, i) => Object.assign(p, { night: true, sky: [[[7, 4, 34], [176, 28, 138]], [[6, 10, 44], [40, 92, 168]], [[5, 14, 36], [30, 120, 122]], [[16, 4, 40], [214, 54, 88]], [[10, 4, 44], [146, 40, 190]]][i], road: NIGHT[i][0], side: NIGHT[i][1], edge: EDGE[i] }));
    }

    /** Light under a car, as in the parking lot on a Saturday. */
    let under = null;
    function underglow(color) {
        if (!under) under = {};
        if (!under[color]) {
            const g = AGBake.mesh(), c = rgb(color), N = 24, ring = (r, s) => Array.from({ length: N }, (_, i) => g.vertex(Math.cos(i / N * Math.PI * 2) * r, 0, Math.sin(i / N * Math.PI * 2) * r * 1.45, 0, -1, 0, c, s));
            const a = ring(70, 0.95), b = ring(125, 0.4), d = ring(210, 0);
            for (let i = 0; i < N; i++) { const j = (i + 1) % N; [[a, b], [b, d]].forEach(([p, q]) => g.f.push([p[i], q[i], q[j]], [p[i], q[j], p[j]])); }
            under[color] = g.done(`under${color}`);
        }
        push(); noLights(); noStroke(); fill(255); translate(0, -5, 0); AGWorld.flush(); blendMode(ADD); drawingContext.depthMask(false); model(under[color]); drawingContext.depthMask(true); blendMode(BLEND); pop();
    }

    window.Neon = { board, underglow, dusk, RED, TEAL, AMBER, PINK, CREAM };
})();
