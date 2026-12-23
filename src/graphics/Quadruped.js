// src/graphics/Quadruped.js
// Animals on four legs: a body of the player (ME), of the RUNNER, actors of
// CINEMATIC and pets on the street. One skeleton for all; a species is a line of
// measures. Every move is made by code, like the ones of the mannequin.
//
//   Quadruped.draw('dog', 'run', seconds, cycles, { coat, face, hat, build, memo })
//
// Moves made for people in MOVE play here too: fromJoints() turns arms into front
// legs, legs into back legs, and both arms up into a horse that rears.
//
// Space: as in Mannequin.js, y is up, the ground is 0 and they face +z.

const Quadruped = (function () {
    'use strict';

    const { sin, cos, PI, max, min, abs, asin } = Math;
    // leg, body (length, radius), neck [up, forward], head radius
    const KINDS = {
        dog: { icon: '🐶', name: 'Dog', leg: 34, len: 56, r: 17, neck: [16, 16], hr: 23, ear: 'flop', tail: 'up', coat: ['#e0a05c', '#e0a05c', '#cf8b47', '#fff4e2'], ink: '#8a5230' },
        cat: { icon: '🐱', name: 'Cat', leg: 31, len: 52, r: 15, neck: [14, 14], hr: 23, ear: 'point', tail: 'long', coat: ['#ffb347', '#ffb347', '#f59b2b', '#ffffff'], ink: '#e07f1c' },
        fox: { icon: '🦊', name: 'Fox', leg: 32, len: 56, r: 15, neck: [13, 16], hr: 22, ear: 'point', tail: 'bush', coat: ['#ff7f32', '#ff7f32', '#4a2f2a', '#33211f'], ink: '#fff3e6' },
        bunny: { icon: '🐰', name: 'Bunny', leg: 21, len: 38, r: 19, neck: [16, 9], hr: 23, ear: 'long', tail: 'puff', coat: ['#fdf4ee', '#fdf4ee', '#f3e2d8', '#ffffff'], ink: '#ffb3c7' },
        pig: { icon: '🐷', name: 'Pig', leg: 20, len: 54, r: 26, neck: [10, 16], hr: 25, ear: 'flap', tail: 'curl', snout: true, coat: ['#ffb0c4', '#ffa3ba', '#ff9bb3', '#c96a86'], ink: '#ff86a4' },
        cow: { icon: '🐮', name: 'Cow', leg: 42, len: 78, r: 27, neck: [16, 20], hr: 25, ear: 'flap', tail: 'tuft', horns: '#efe3c4', snout: true, spots: true, coat: ['#ffffff', '#ffffff', '#ffffff', '#3b3440'], ink: '#3b3440' },
        horse: { icon: '🐴', name: 'Horse', leg: 62, len: 84, r: 24, neck: [42, 26], hr: 23, ear: 'point', tail: 'hair', mane: 'crest', coat: ['#c9813f', '#c9813f', '#b56f32', '#3a2a22'], ink: '#5b3420' },
        lion: { icon: '🦁', name: 'Lion', leg: 40, len: 70, r: 21, neck: [15, 18], hr: 25, ear: 'round', tail: 'tuft', mane: 'ring', coat: ['#ffc94d', '#ffc94d', '#f0b43a', '#ffe3a0'], ink: '#b8602a' },
        panda: { icon: '🐼', name: 'Panda', leg: 25, len: 54, r: 26, neck: [13, 13], hr: 27, ear: 'round', tail: 'puff', coat: ['#ffffff', '#ffffff', '#2f2d36', '#2f2d36'], ink: '#2f2d36' },
        elephant: { icon: '🐘', name: 'Elephant', leg: 46, len: 86, r: 36, neck: [16, 26], hr: 30, ear: 'big', tail: 'tuft', trunk: true, thick: 1.7, coat: ['#9fb0c6', '#9fb0c6', '#8fa1b8', '#e8edf4'], ink: '#7d90a9' },
        rhino: { icon: '🦏', name: 'Rhino', leg: 38, len: 92, r: 36, neck: [4, 36], hr: 29, ear: 'point', tail: 'tuft', nose: '#f3ead6', thick: 1.9, coat: ['#8d93a1', '#8d93a1', '#7b8190', '#5b606d'], ink: '#6b7180' },
        possum: { icon: '🦝', name: 'Possum', leg: 24, len: 54, r: 19, neck: [12, 17], hr: 22, ear: 'round', tail: 'long', coat: ['#f6f1ea', '#8f8b95', '#55515c', '#ffb0c0'], ink: '#ff9db3' },
        giraffe: { icon: '🦒', name: 'Giraffe', leg: 72, len: 70, r: 22, neck: [96, 22], hr: 22, ear: 'flap', tail: 'tuft', horns: '#8a5a34', spots: true, coat: ['#ffd05c', '#ffd05c', '#ffd98a', '#8a5a34'], ink: '#c07a35' }
    };
    const MOVES = ['stand', 'walk', 'run', 'jump', 'sit', 'lie', 'wave', 'dance', 'cheer', 'look'];
    // Moves of people that animals do their own way
    const LIKE = { slide: 'lie', crouch: 'lie', sneak: 'walk', talk: 'look', listen: 'sit', phone: 'sit', point: 'wave' };

    // Legs: front left, front right, back left, back right; [forward, bend]
    const four = (f) => [0, 1, 2, 3].map(f);
    const REST = { legs: four(() => [0, 0]), pitch: 0, lift: 0, roll: 0, neck: 0, nod: 0, look: 0, wag: 0 };

    const AT = {
        stand: (t) => ({ wag: sin(t * 9) * 0.5, nod: sin(t * 1.9) * 0.04, look: sin(t * 0.6) * 0.18 }),
        walk: (t, s) => ({ legs: four((i) => { const a = (s + [0.25, 0.75, 0, 0.5][i]) * 2 * PI; return [sin(a) * 0.46, max(0, cos(a)) * 0.9]; }), nod: sin(s * 4 * PI) * 0.05, wag: sin(t * 7) * 0.35 }),
        run: (t, s) => { const g = s * 2 * PI; return { legs: four((i) => { const a = g + [0, 0.45, PI * 0.95, PI * 1.12][i]; return [sin(a) * 0.95, max(0, cos(a)) * 1.5]; }), pitch: sin(g + 0.6) * 0.13, lift: max(0, sin(g * 2)) * 9, neck: -0.18, nod: -sin(g + 0.6) * 0.1, wag: 0.1 * sin(g) }; },
        jump: () => ({ legs: [[1.05, 0.5], [0.85, 0.7], [-0.95, 0.2], [-0.8, 0.3]], pitch: 0.24, nod: -0.15 }),
        fall: (t) => ({ legs: [[0.6, 0.2], [0.45, 0.3], [-0.2, 0.5], [-0.35, 0.6]], pitch: -0.14, nod: 0.15, wag: sin(t * 16) * 0.4 }),
        sit: (t, s, K) => ({ legs: [[0.05, 0], [0.05, 0], [1.5, 2.6], [1.5, 2.6]], pitch: asin(min(0.85, K.leg * 0.74 / (K.len * 0.8))), nod: -0.05, wag: sin(t * 9) * 0.7, look: sin(t * 0.8) * 0.3 }),
        wave: (t, s, K) => ({ ...AT.sit(t, s, K), legs: [[0.05, 0], [1.75 + sin(t * 9) * 0.3, 0.5], [1.5, 2.6], [1.5, 2.6]], look: -0.15 }),
        lie: (t) => ({ legs: [[1.5, 0.05], [1.5, 0.05], [1.45, 2.8], [1.45, 2.8]], nod: 0.05 + sin(t * 1.6) * 0.04, wag: sin(t * 3) * 0.3 }),
        look: (t) => ({ look: 0.8 * sin(t * 1.4), nod: 0.12 * sin(t * 2.3), wag: sin(t * 8) * 0.4 }),
        push: (t, s) => ({ ...AT.walk(t, s), neck: 0.3, nod: 0.45 }),
        dance: (t) => { const a = sin(t * 5.2); return { legs: four((i) => { const up = max(0, a * (i % 3 ? 1 : -1)); return [up * 0.7, up * 1.3]; }), roll: a * 0.13, lift: abs(sin(t * 10.4)) * 7, look: a * 0.35, nod: 0.1 * sin(t * 10.4), wag: sin(t * 16) }; },
        cheer: (t) => ({ legs: [[1.2 + 0.4 * sin(t * 9), 1.1], [1.2 - 0.4 * sin(t * 9), 1.1], [0.05, 0.1], [0.05, 0.1]], pitch: 0.85, lift: abs(sin(t * 5)) * 12, nod: 0.45, wag: sin(t * 14) }),
        crash: (t) => ({ legs: [[1.15, 0.5], [0.9, 0.8], [0.7, 1.2], [0.5, 1.1]], pitch: 0.5, neck: -0.3, nod: 0.4, lift: 8, look: sin(t * 26) * 0.35, wag: sin(t * 30) }),
        // Both back legs at once, and the brakes: front legs dug in, sitting on the tail
        kick: () => ({ legs: [[-0.12, 0.1], [0.12, 0.1], [-1.75, 0.1], [-1.55, 0.25]], pitch: -0.42, nod: -0.25, wag: 0.8 }),
        skid: (t) => ({ legs: [[0.85, 0.05], [0.7, 0.05], [0.9, 1.7], [0.75, 1.6]], pitch: 0.2, neck: -0.25, nod: 0.2, wag: sin(t * 20) * 0.5 })
    };

    const num = (a, b, k) => a + (b - a) * k;
    const mix = (a, b, k) => { const o = {}; Object.keys(REST).forEach((n) => { o[n] = n === 'legs' ? a.legs.map((l, i) => [num(l[0], b.legs[i][0], k), num(l[1], b.legs[i][1], k)]) : num(a[n], b[n], k); }); return o; };

    // Measures and angles → points, with the lowest foot on the ground.
    function solve(K, q) {
        const c = cos(q.pitch), s = sin(q.pitch), body = (x, y, z) => [x, y * c + z * s, z * c - y * s], L = K.leg / 2, foot = K.leg > 55 ? 6 : 5;
        const legs = q.legs.map(([a, b], i) => {
            const hip = body((i % 2 ? -1 : 1) * K.r * 0.58, -K.r * 0.35, (i < 2 ? 1 : -1) * K.len * 0.4);
            const knee = [hip[0], hip[1] - cos(a) * L, hip[2] + sin(a) * L];
            return [hip, knee, [knee[0], knee[1] - cos(a - b) * L, knee[2] + sin(a - b) * L]];
        });
        const up = max(foot - min(...legs.map((l) => l[2][1])), K.r * 0.95) + q.lift, at = (p) => [p[0], p[1] + up, p[2]];
        const chest = body(0, K.r * 0.35, K.len * 0.42), n = [K.neck[0] * cos(q.neck) - K.neck[1] * sin(q.neck), K.neck[1] * cos(q.neck) + K.neck[0] * sin(q.neck)], tilt = q.pitch * 0.35;
        const head = [0, chest[1] + n[0] * cos(tilt) + n[1] * sin(tilt), chest[2] + n[1] * cos(tilt) - n[0] * sin(tilt)];
        return { legs: legs.map((l) => l.map(at)), chest: at(chest), head: at(head), mid: at([0, 0, 0]), rump: at(body(0, 0, -K.len * 0.42)), tail: at(body(0, K.r * 0.45, -K.len * 0.5 - K.r * 0.42)), body, at };
    }

    // The trunk in one piece: a long bean, thicker at both ends, 2 long and 1 of radius
    const TRUNK = { shape: 'lathe', p: [[0, 0], [0.42, 0.05], [0.72, 0.18], [0.92, 0.38], [1, 0.62], [0.97, 0.86], [0.94, 1], [0.96, 1.14], [1, 1.38], [0.92, 1.62], [0.72, 1.82], [0.42, 1.95], [0, 2]], n: 24, smooth: true };

    const ink = (c) => { fill(c); ambientMaterial(c); };
    // An ellipsoid in p5 space (y down)
    const egg = (x, y, z, rx, ry = rx, rz = rx, turn = null) => { push(); translate(x, y, z); if (turn) { if (turn[2]) rotateZ(turn[2]); if (turn[0]) rotateX(turn[0]); } scale(rx, ry, rz); sphere(1, 16, 12); pop(); };

    function drawTail(K, p, q, coat) {
        const [x, y, z] = p.tail, w = q.wag;
        push(); translate(x, -y, z); rotateY(w * 0.6);
        ink(coat.body);
        const bit = (list) => list.forEach(([a, b, r]) => egg(0, -a, -b, r));
        if (K.tail === 'up') bit([[2, 2, 5], [8, 5, 4.6], [14, 6, 4.2], [20, 6, 3.8], [25, 4, 3.4]]);
        else if (K.tail === 'long') bit([[0, 3, 3.6], [3, 10, 3.5], [9, 16, 3.4], [16, 19, 3.3], [23, 19, 3.2], [29, 16, 3.1], [34, 12, 3]]);
        else if (K.tail === 'bush') { egg(0, -4, -8, 6, 6, 10, [0.4]); egg(0, -10, -22, 9.5, 9.5, 15, [0.5]); ink(K.ink); egg(0, -16, -34, 7, 7, 9, [0.5]); }
        else if (K.tail === 'puff') { ink('#ffffff'); if (K.name === 'Panda') ink(coat.body); egg(0, 2, -2, 8); }
        else if (K.tail === 'curl') bit([[0, 2, 3], [4, 5, 2.8], [8, 3, 2.7], [8, -1, 2.6], [4, 1, 2.4]]);
        else if (K.tail === 'hair') { ink(coat.mane || K.ink); egg(0, 2, -6, 7, 9, 8); egg(0, 16, -12, 7, 18, 7, [-0.25]); egg(0, 34, -13, 5, 14, 5); }
        else { for (let i = 0; i < 6; i++) egg(0, i * 6, -2 - i * 1.6, 2.6, 4, 2.6); ink(K.ink); egg(0, 38, -12, 5.5, 8, 5.5); }
        pop();
    }

    function drawEars(K, r, coat) {
        const type = K.ear;
        [-1, 1].forEach((s) => {
            ink(type === 'round' && K.name === 'Panda' ? K.ink : type === 'flop' ? K.ink : coat.head);
            if (type === 'flop') egg(s * r * 0.95, -r * 0.18, 0, r * 0.24, r * 0.62, r * 0.42, [0, 0, -s * 0.22]);
            else if (type === 'long') { egg(s * r * 0.38, -r * 1.55, -2, r * 0.23, r * 0.82, r * 0.16, [0, 0, s * 0.14]); ink(K.ink); egg(s * r * 0.38, -r * 1.55, 1.4, r * 0.13, r * 0.62, r * 0.12, [0, 0, s * 0.14]); }
            else if (type === 'round') egg(s * r * 0.72, -r * 0.78, -1, r * 0.34, r * 0.34, r * 0.2);
            else if (type === 'big') { egg(s * r * 1.45, -r * 0.1, -4, r * 0.78, r * 0.92, r * 0.13); ink('#f3b6c6'); egg(s * r * 1.45, -r * 0.08, -1.4, r * 0.55, r * 0.68, r * 0.1); }
            else if (type === 'flap') egg(s * r * 1.02, -r * 0.42, 0, r * 0.42, r * 0.2, r * 0.26, [0, 0, s * -0.25]);
            else { push(); translate(s * r * 0.58, -r * 0.98, 0); rotateZ(s * 0.32); rotateX(PI); cone(r * 0.33, r * 0.75, 12, 1); pop(); }
        });
        if (K.horns) [-1, 1].forEach((s) => { ink(K.horns); push(); translate(s * r * 0.42, -r * 1.08, 0); rotateZ(s * 0.3); rotateX(PI); cone(r * 0.13, r * 0.5, 10, 1); pop(); if (K.neck[0] > 60) egg(s * r * 0.5, -r * 1.3, 0, r * 0.15); });
    }

    function drawHead(K, p, q, o, coat) {
        const r = K.hr;
        push();
        translate(p.head[0], -p.head[1], p.head[2]);
        rotateY(q.look); rotateX(q.nod);
        if (K.mane === 'ring') { ink(K.ink); for (let i = 0; i < 11; i++) { const a = i / 11 * 2 * PI; egg(sin(a) * r * 0.98, -cos(a) * r * 0.98, -r * 0.28, r * 0.4); } egg(0, 0, -r * 0.45, r * 1.15, r * 1.15, r * 0.7); }
        ink(coat.head);
        egg(0, 0, 0, r);
        drawEars(K, r, coat);
        if (K.mane === 'crest') { ink(coat.mane || K.ink); egg(0, -r * 0.95, r * 0.3, r * 0.3, r * 0.28, r * 0.45); }
        if (K.name === 'Panda') { ink(K.ink); [-1, 1].forEach((s) => egg(s * r * 0.4, -r * 0.14, r * 0.84, r * 0.25, r * 0.32, r * 0.12, [0, 0, s * 0.4])); }
        AGLook.face(o.face, [r * 1.01, r * 1.01, r * (K.name === 'Panda' ? 1.09 : 1.01)]);
        if (K.trunk) { ink(coat.head); for (let i = 0; i < 9; i++) egg(0, r * 0.12 + i * 5.4, r * 0.96 + sin(i * 0.42) * 9, r * (0.25 - i * 0.012)); }
        else if (K.snout) { ink(K.name === 'Cow' ? '#ffb9c8' : K.ink); egg(0, r * 0.14, r * 0.95, r * 0.34, r * 0.22, r * 0.2); ink('#7c3b4d'); [-1, 1].forEach((s) => egg(s * r * 0.13, r * 0.14, r * 1.13, r * 0.05, r * 0.08, r * 0.04)); }
        else { ink(K.name === 'Bunny' ? '#ff8fab' : '#3a2a28'); egg(0, r * 0.08, r * 1, r * 0.12, r * 0.09, r * 0.09); }
        if (K.nose) { ink(K.nose); [[0.98, 0.3, 1.15], [0.72, 0.17, 0.5]].forEach(([z, w, h], i) => { push(); translate(0, r * (i ? -0.62 : -0.02), r * z); rotateX(PI - (i ? 0.35 : 0.75)); translate(0, r * h * 0.4, 0); cone(r * w, r * h, 14, 1); pop(); }); }
        AGLook.hat(o.hat, [r * 1.02, r * 1.02, r * 1.02]);
        pop();
    }

    // A gold chain halfway up the neck, with its medal
    function drawChain(p, r) {
        const at = (k) => [num(p.chest[1], p.head[1], k), num(p.chest[2], p.head[2], k)], [y, z] = at(0.3), tilt = Math.atan2(p.head[2] - p.chest[2], p.head[1] - p.chest[1]);
        ink('#ffc21a'); emissiveMaterial(70, 46, 0);
        push(); translate(0, -y, z); rotateX(HALF_PI - tilt + 0.25);
        push(); scale(r * 1.2); AGShapes.draw({ shape: 'torus', r: 1, t: 0.17, n: 24 }); pop(); pop();
        push(); translate(0, -y + r * 0.95, z + r * 1.15); rotateX(HALF_PI - 0.25); cylinder(r * 0.52, r * 0.2, 20, 1); pop();
        emissiveMaterial(0, 0, 0);
    }

    /** A pose of Mannequin.js, in the angles of an animal. */
    function fromJoints(j) {
        const to = (a, b) => [b[0] - a[0], b[1] - a[1], b[2] - a[2]], mid = (a, b) => a.map((v, i) => (v + b[i]) / 2);
        const swing = (a, b) => { const d = to(a, b), L = Math.hypot(...d) || 1; return Math.acos(max(-1, min(1, -d[1] / L))) * (d[2] < -L * 0.12 ? -1 : 1); };
        const arm = (s) => { const a = swing(j[`s${s}`], j[`e${s}`]), b = swing(j[`e${s}`], j[`w${s}`]); return [a, b - a]; }, leg = (s) => { const a = swing(j[`h${s}`], j[`k${s}`]); return [max(-1.5, min(1.6, a)), max(0, a - swing(j[`k${s}`], j[`a${s}`]))]; };
        const A = arm('L'), B = arm('R'), up = (max(0, A[0] - 0.9) + max(0, B[0] - 0.9)) / 2, front = ([a, b]) => [max(-1.3, min(1.9, a)), max(0, min(2, abs(b) - 0.35))];
        const trunk = to(mid(j.hL, j.hR), j.neck), face = to(j.head, j.nose);
        return {
            legs: [front(A), front(B), leg('L'), leg('R')],
            pitch: max(-0.5, min(1, up * 0.7 - Math.atan2(trunk[2], trunk[1]) * 0.45)), roll: -Math.atan2(trunk[0], trunk[1]) * 0.6,
            lift: max(0, min(j.aL[1] - 7, j.aR[1] - 7, j.tL[1] - 3, j.tR[1] - 3)), neck: 0,
            nod: max(-0.7, min(0.9, -Math.atan2(face[1], Math.hypot(face[0], face[2])))), look: max(-1.3, min(1.3, Math.atan2(face[0], face[2]))), wag: B[0] * 0.3
        };
    }

    /** Where the joints of that animal are, by the names of a person's (y up). */
    function joints(kind, pose) {
        const p = solve(KINDS[kind] || KINDS.dog, { ...REST, ...pose }), out = { neck: p.chest, head: p.head };
        ['L', 'R'].forEach((s, i) => { ['s', 'e', 'w'].forEach((n, k) => { out[n + s] = p.legs[i][k]; }); ['h', 'k', 'a'].forEach((n, k) => { out[n + s] = p.legs[i + 2][k]; }); });
        return out;
    }

    /** What an animal of this kind looks like when nobody painted it. */
    const coat = (kind) => { const [head, body, limb, shoes] = (KINDS[kind] || KINDS.dog).coat; return { head, body, limb, shoes }; };

    function draw(kind, move, t, step = 0, o = {}) {
        const K = KINDS[kind] || KINDS.dog, name = AT[move] ? move : LIKE[move] || 'stand', { between, LIMB } = Mannequin.tools, colors = o.coat || coat(kind);
        // Short legs take more steps for the same distance.
        let q = { ...REST, ...(o.pose || AT[name](t, step * min(2, 95 / (K.leg + 28)), K)) };
        const m = o.memo;
        if (m && !o.pose) {                                                    // melt from one move into the next
            if (m.name !== name) { m.from = m.last; m.name = name; m.since = t; }
            const k = (t - m.since) / 0.16;
            if (m.from && k >= 0 && k < 1) q = mix(m.from, q, k * k * (3 - 2 * k));
            m.last = q;
        }
        const p = solve(K, q), wide = o.build === undefined ? 1 : 0.8 + o.build * 0.4, r = K.r * wide, thick = (K.thick || 1) * (K.leg > 55 ? 7 : 6.4) * wide;
        push();
        noStroke();
        if (q.roll) rotateZ(q.roll);
        ink(colors.body);
        push(); translate(0, -p.mid[1], 0); rotateX(-q.pitch);
        push(); rotateX(HALF_PI); scale(r, K.len * 0.5 + r * 0.42, r); AGShapes.draw(TRUNK); pop();
        if (K.spots) { ink(K.ink); [[0.7, -0.5, 0.36, 7], [-0.72, -0.45, 0.1, 8], [0.78, -0.2, -0.24, 8.5], [-0.66, -0.6, -0.42, 7.5], [0.1, -0.98, -0.1, 8]].forEach(([x, y, z, s]) => egg(x * r, y * r, z * K.len, s)); }
        pop();
        p.legs.forEach(([hip, knee, foot]) => {
            ink(colors.limb);
            between(LIMB, hip, knee, thick * 1.25, thick * 1.25);
            egg(knee[0], -knee[1], knee[2], thick * 0.86);
            between(LIMB, knee, foot, thick * 0.95, thick * 0.95);
            ink(colors.shoes);
            egg(foot[0], -foot[1], foot[2] + 2, thick * 0.98, 5, thick * 1.2);
        });
        ink(colors.body);
        between(LIMB, [p.chest[0], p.chest[1] - 4, p.chest[2] - 3], p.head, r * 0.72, r * 0.72);
        if (K.neck[0] > 60) { ink(K.ink); [0.25, 0.45, 0.65].forEach((k, i) => egg((i % 2 ? -1 : 1) * r * 0.42, -num(p.chest[1], p.head[1], k), num(p.chest[2], p.head[2], k) + 3, 6)); }
        if (K.mane === 'crest') { ink(colors.mane || K.ink); [0.2, 0.42, 0.64, 0.86, 1.08].forEach((k) => egg(0, -num(p.chest[1], p.head[1], k) - 5, num(p.chest[2], p.head[2], k) - r * 0.5, 5, 9, 9)); }
        if (o.chain) drawChain(p, r * 0.72);
        drawTail(K, p, q, colors);
        drawHead(K, p, q, o, colors);
        pop();
    }

    return {
        KINDS, MOVES, draw, coat, fromJoints, joints,
        height(kind) { const K = KINDS[kind] || KINDS.dog; return K.leg + K.r * 0.7 + K.neck[0] + K.hr; },
        /** The animal the player chose in ME. */
        mine(config) { const m = config.meta; return { kind: KINDS[m.animal] ? m.animal : 'dog', coat: m.coat || coat(m.animal) }; }
    };
})();

if (typeof window !== 'undefined') window.Quadruped = Quadruped;
