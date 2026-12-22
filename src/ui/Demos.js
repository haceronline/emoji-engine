// src/ui/Demos.js
// What the front page shows: every game playing by itself, and a small show for
// each tool. A demo is { step(game, dt), draw(game), sees(game, dt) }.

const AGDemos = (function () {
    'use strict';

    const go = (g, x, z, run) => { g.steerTo(x, z); if (run !== undefined) g.input.keys.ShiftLeft = run; };
    const press = (g, c) => { g.input.taps[c] = true; g.input.keys[c] = true; };
    const stop = (g) => { g.input.virtualMove = { x: 0, y: 0, active: false }; };

    // ── The games: who holds the controls ───────────────────────────────────
    const PLAYERS = {
        WALKER: (g, s, dt) => g.autopilot(dt),
        DRIFT: (g, s, dt) => g.autopilot(dt),
        PLATFORM(g, s) {
            const b = g.body, p = b.pos, at = g._reach || 0, n = g.blocks[Math.min(g.blocks.length - 1, at + 1)], here = g.blocks[at], dx = n.x - p.x, dz = n.z - p.z, L = Math.hypot(dx, dz) || 1;
            if (!b.grounded && s.hop) { const X = here.x + dx / L * (here.w / 2 - 40) - p.x, Z = here.z + dz / L * (here.d / 2 - 40) - p.z; if (Math.hypot(X, Z) > 30) go(g, X, Z); else stop(g); g.input.keys.Space = true; return; }
            s.hop = false;
            if (!b.grounded) { if (L > 24) go(g, dx, dz, L > 70); else stop(g); g.input.keys.Space = true; return; }
            const gap = Math.hypot(Math.max(Math.abs(dx) - n.w / 2, 0), Math.max(Math.abs(dz) - n.d / 2, 0)), ux = dx / L, uz = dz / L;
            const edge = Math.min(ux ? (here.w / 2 - Math.sign(ux) * (p.x - here.x)) / Math.abs(ux) : 1e9, uz ? (here.d / 2 - Math.sign(uz) * (p.z - here.z)) / Math.abs(uz) : 1e9);
            const moon = g.world.moon, foe = g.foes.find((f) => f.on === here && f.out <= 0 && Math.hypot(f.x - p.x, f.z - p.z) < 190 && (f.x - p.x) * ux + (f.z - p.z) * uz > 0);
            const bar = here.spin && Math.abs(Math.sin(g.time / here.spin * TWO_PI - Math.atan2(p.x - here.x, p.z - here.z))) < 0.55 && Math.hypot(p.x - here.x, p.z - here.z) < here.w / 2;
            const ok = gap < (moon ? 470 : 275) && p.y - n.y < (moon ? 215 : 108) && !n.gone && (!n.move || !moon || gap < 420);
            if (foe && Math.hypot(foe.x - p.x, foe.z - p.z) < 170 || bar) { go(g, dx, dz, true); press(g, 'Space'); s.hop = true; return; }
            if (n.gone || (!ok && edge < 40)) stop(g); else go(g, dx, dz, true);
            if (ok && ((edge < 34 && b.pace > 250) || edge < 16)) press(g, 'Space');
        },
        RUNNER(g) {
            stop(g);
            const r = g.rows.find((row) => !row.done);
            if (!r) return;
            const T = (r.z - g.far) / g.pace, open = [1, 0, 2].sort((a, b) => Math.abs(a - g.lane) - Math.abs(b - g.lane));
            let w = open.find((i) => r.lanes[i] === '.');
            if (w === undefined) w = open.find((i) => r.lanes[i] !== 'X');
            if (T < 0.75 && g.lane !== w) press(g, w > g.lane ? 'KeyD' : 'KeyA');
            else if (g.lane === w) { if (r.lanes[w] === 'n' && T < 0.28 && g.y >= 0) press(g, 'Space'); if (r.lanes[w] === 'u' && T < 0.22 && g.slide <= 0) press(g, 'KeyS'); }
        },
        GOLF(g, s) {                                                 // tries a few shots in its head and takes the best
            if (g.rolling || g.over) { s.wait = 0; return; }
            if ((s.wait = (s.wait || 0) + 1) < 45) return;
            const own = ['sound', 'fx', 'finish'].map((k) => [k, Object.prototype.hasOwnProperty.call(g, k), g[k]]), ball = { ...g.ball }, mills = g.mills.map((m) => m.a), strokes = g.strokes, clock = g.clock;
            let best = null, sunk = false;
            g.sound = () => {}; g.fx = { dust() {}, burst() {}, pop() {}, hit() {} }; g.finish = () => { sunk = true; };
            const reset = () => { Object.assign(g.ball, ball); g.mills.forEach((m, k) => { m.a = mills[k]; }); g.strokes = strokes; g.clock = clock; g._door = null; };
            for (let i = 0; i < 28; i++) for (const pw of [0.3, 0.45, 0.62, 0.85]) {
                reset(); sunk = false; g.aim = g._towardsHole() + i / 28 * TWO_PI; g.power = pw; const a = g.aim; g._shoot();
                for (let n = 0; g.rolling && n < 260; n++) { g._scene(1 / 60); g._roll(1 / 60); }
                const d = sunk ? -100 : g.stepsLeft() * 120 + Math.hypot(g.ball.x - g.hole.x, g.ball.z - g.hole.z) * 0.2 + (g.strokes > strokes + 1 ? 900 : 0) + Math.random() * 20;
                if (!best || d < best.d) best = { d, a, pw };
            }
            own.forEach(([k, mine, v]) => { if (mine) g[k] = v; else delete g[k]; });
            reset(); g.sunk = 0; g.over = false; g.rolling = false; g.aim = best.a; g.power = best.pw; g._shoot();
        },
        PUZZLE(g, s, dt) {
            s.t = (s.t || 0) + dt;
            if (s.t < 0.42) return;
            s.t = 0;
            const way = g.levels()[g.level].way[g.moves];               // one of the shortest solutions, step by step
            press(g, { U: 'KeyW', D: 'KeyS', L: 'KeyA', R: 'KeyD' }[way]);
        }
    };

    const player = (mode) => {
        const state = {};
        return {
            step(g, dt) {
                g.sound = () => {};
                const run = g.input.keys.ShiftLeft;
                g.input.keys = { ShiftLeft: run };
                g.input.taps = {};
                if (g.over) { state.end = (state.end || 0) + dt; stop(g); if (state.end > 1.6) { state.end = 0; g.begin(); } else g.idle(dt); return; }
                PLAYERS[mode](g, state, dt);
                g.input.updateMoveInput();
                g.started = true;
                g.time += dt;
                g.update(dt);
            }
        };
    };

    // ── The tools: a little show in the streets of the Explorer map ──────────
    const PAINT = ['#f07a2b', '#5b7cfa', '#e0529c', '#ffd24a', '#6ee7a8', '#8b5cf6'];
    const look = (i) => ({ skin: ['#f1c7a3', '#8d5a3b', '#c98d63', '#5b3a29'][i % 4], shirt: PAINT[i % 6], pants: '#2f3542', shoes: '#f4f1ea', hair: PAINT[(i + 3) % 6] });
    const stage = (g) => { const p = g.playerPosition; return { x: p.x, z: p.z, f: g.body.facing }; };
    const clearing = (g, r) => { const s = stage(g); g.environment.skip = (o) => Math.hypot(o.pos.x - s.x, o.pos.z - s.z) < r + (o._reach > 500 ? 250 : 0); };
    const figure = (g, x, z, turn, move, t, i, step = 0) => {
        const s = stage(g);
        push(); translate(s.x, 0, s.z); rotateY(s.f); translate(x, 0, z); rotateY(turn);
        if (AGEdition.on) Quadruped.draw('horse', move, t, step, AGEdition.horse(i + 1, CONFIG));
        else Mannequin.draw(Mannequin.pose(move, t, step), g._cast[i % g._cast.length]);
        pop();
    };
    const show = ({ clear = 300, camera, draw, grow }) => {
        let t = 0, ready = false;
        return {
            replaces: true,
            step(g, dt) {
                t += dt;
                if (!ready) {
                    ready = true;
                    g._npcs = [];
                    g._cast = [0, 1, 2, 3, 4, 5].map((i) => new NPC({ id: `cast${i * 7}`, x: 0, z: 0, color: PAINT[i] }).look);
                    if (clear) clearing(g, clear);
                    if (g.street) g.street.cars = g.street.cars.filter((c) => Math.abs(c.line - (c.up ? g.playerPosition.x : g.playerPosition.z)) > 300);
                }
                if (grow) g.environment.grow = (o) => grow(o, t);
                g.character.update(dt, createVector(0, 0, 0), 0, 0);
                if (g.street) g.street.update(dt, null, (x, z, r) => g.environment.resolveCircleBlocksXZ(x, z, r), () => 0);
                const s = stage(g), v = camera(t, s), cam = g.camera;
                cam.theta = v.theta + (v.free ? 0 : s.f); cam.phi = v.phi; cam.radius = v.radius;
                if (v.cut) cam._cut = true;
                cam.update(createVector(v.x !== undefined ? v.x : s.x, v.y || 0, v.z !== undefined ? v.z : s.z), createVector(0, 0));
            },
            draw(g) { if (draw) draw(g, t); }
        };
    };

    const PARADE = ['Car_1', 'Palm_1', 'Arcade_1', 'House_1', 'Fountain_1', 'Balloon_1', 'Temple_1', 'Cactus_1', 'Kiosk_1', 'Bike_1', 'Crystal_1', 'Tent_1'];
    const STEPS = ['dance', 'jump', 'wave', 'cheer', 'point', 'sneak', 'phone'];
    const CUTS = [[0.55, 1.75, 420], [-0.7, 1.68, 250], [2.3, 1.8, 520], [0, 1.62, 200]];
    const bounce = (k) => (k >= 1 ? 1 : k <= 0 ? 0 : 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2);

    const SHOWS = {
        QUEST: () => show({
            camera: (t) => ({ theta: Math.sin(t * 0.3) * 0.6, phi: 1.78, radius: 560, y: -40 }),
            draw(g, t) {
                const s = stage(g);
                push(); translate(s.x, 0, s.z); rotateY(s.f); g.character.display(); pop();
                g.drawCrown(s.x, -190, s.z, 1.15);
                [[-120, -60], [120, -60], [-230, -140], [230, -140], [-70, -190], [70, -190]].forEach(([x, z], i) => figure(g, x, z, 0, i % 3 ? 'cheer' : 'dance', t + i * 0.7, i % 6));
            }
        }),
        ME: () => show({
            camera: (t) => ({ theta: Math.sin(t * 0.35) * 0.7, phi: 1.72, radius: 430 }),
            draw(g, t) {
                const s = stage(g);
                if (g.character.state !== 'DANCE' && g.character.setState) g.character.setState('DANCE');
                push(); translate(s.x, 0, s.z); rotateY(s.f); g.character.display(); pop();
                [[-130, -70], [130, -70], [-250, -160], [250, -160], [0, -190]].forEach(([x, z], i) => figure(g, x, z, 0, i % 2 ? 'dance' : 'cheer', t + i * 0.7, i));
            }
        }),
        MOVE: () => show({
            camera: (t) => ({ theta: t * 0.45, phi: 1.72, radius: 380 }),
            draw(g, t) { const i = Math.floor(t / 1.7); figure(g, 0, 0, 0, STEPS[i % STEPS.length], t, 1, t * 0.8); }
        }),
        SCENES: () => { let shot = -1; return show({
            camera(t) { const i = Math.floor(t / 2.4), c = CUTS[i % CUTS.length], cut = i !== shot; shot = i; return { theta: c[0] + (t % 2.4) * 0.05, phi: c[1], radius: c[2] - (t % 2.4) * 14, cut }; },
            draw(g, t) { figure(g, -62, 0, Math.PI / 2, Math.floor(t / 2.4) % 2 ? 'listen' : 'talk', t, 0); figure(g, 62, 0, -Math.PI / 2, Math.floor(t / 2.4) % 2 ? 'talk' : 'wave', t + 1, 2); }
        }); },
        MODEL: () => show({
            camera: (t) => ({ theta: t * 0.3, phi: 1.88, radius: 560 }),
            draw(g, t) {
                const s = stage(g), i = Math.floor(t / 1.8), id = PARADE[i % PARADE.length], def = AGBake.definition(id);
                if (!def) return;
                const size = AGShapes.size(def.model), k = 210 / Math.max(size.h, size.w * 0.8, size.d * 0.8) * bounce((t % 1.8) / 0.45);
                push(); noStroke(); fill(255); translate(s.x, 0, s.z); rotateY(t * 0.9); scale(k); model(AGBake.asset(id, i % 4)); pop();
            }
        }),
        MAP: () => show({
            clear: 0,
            camera: (t) => ({ theta: 0.5 + t * 0.12, phi: 2.2, radius: 3300, x: 0, z: 0, free: true }),
            grow: (o, t) => bounce(((t % 11) - 0.3 - Math.hypot(o.pos.x, o.pos.z) / 1300) * 1.8)
        })
    };

    return { of: (id) => (SHOWS[id] ? SHOWS[id]() : player(id)), modeOf: (id) => (SHOWS[id] ? 'WALKER' : id) };
})();

if (typeof window !== 'undefined') window.AGDemos = AGDemos;
