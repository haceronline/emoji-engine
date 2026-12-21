// src/scenes/Mannequin.js
// The actors of SCENES: a smooth, faceless figure drawn from 17 joints. The
// joints come from a move below, or from a video (see VideoPose.js).
//
// Space: y is up, the ground is 0, a person is 160 tall and faces +z, so their
// left hand is on +x. Drawing converts to p5, where y is down.

const Mannequin = (function () {
    'use strict';

    const JOINTS = ['head', 'neck', 'sL', 'sR', 'eL', 'eR', 'wL', 'wR', 'hL', 'hR', 'kL', 'kR', 'aL', 'aR', 'tL', 'tR', 'nose'];
    const THIGH = 40, SHIN = 38, SOLE = 7, SPINE = 52, UPPER = 28, FORE = 26;
    const { sin, cos, PI, max, min, abs } = Math;

    // ── Moves ───────────────────────────────────────────────────────────────
    // t = seconds, step = walking cycles so far. Angles in radians.
    //   leg/arm: [forward, outwards, bend]   arms also: inwards (4th)
    const breathe = (t) => 0.02 * sin(t * 1.9);
    const rest = (t) => ({ lean: breathe(t), aL: [0.05, 0.14, 0.2], aR: [0.05, 0.14, 0.2], lL: [0, 0.07, 0.03], lR: [0, 0.07, 0.03] });
    const seated = (t) => ({ hips: 47, lean: 0.04 + breathe(t), lL: [1.5, 0.14, 1.5], lR: [1.5, 0.14, 1.5], aL: [0.45, 0.1, 0.95, 0.25], aR: [0.45, 0.1, 0.95, 0.25] });
    const gait = (step, swing, knee, arm, bend) => {
        const p = step * 2 * PI, a = sin(p), v = cos(p);
        return {
            twist: a * 0.14,
            lL: [a * swing, 0.03, 0.1 + knee * max(0, v) ** 1.4], lR: [-a * swing, 0.03, 0.1 + knee * max(0, -v) ** 1.4],
            aL: [-a * arm, 0.1, bend + 0.15 * a], aR: [a * arm, 0.1, bend - 0.15 * a]
        };
    };

    const MOVES = {
        stand: { name: 'Stand', icon: '🧍', at: rest },
        walk: { name: 'Walk', icon: '🚶', stride: 138, speed: 95, at: (t, step) => ({ lean: 0.05, ...gait(step, 0.46, 0.85, 0.42, 0.3) }) },
        run: { name: 'Run', icon: '🏃', stride: 235, speed: 260, at: (t, step) => ({ lean: 0.24, lift: 7 * abs(sin(step * 2 * PI)), ...gait(step, 0.8, 1.5, 0.85, 1.45) }) },
        sit: { name: 'Sit', icon: '🪑', at: seated },
        talk: { name: 'Talk', icon: '💬', at: (t) => ({ ...rest(t), nod: 0.06 * sin(t * 3.1), look: 0.12 * sin(t * 0.9), aL: [0.35 + 0.2 * sin(t * 2.3), 0.2, 1.3 + 0.35 * sin(t * 3.4)], aR: [0.3 + 0.22 * sin(t * 1.9 + 2), 0.22, 1.2 + 0.4 * sin(t * 2.8 + 1)] }) },
        listen: { name: 'Listen', icon: '👂', at: (t) => ({ ...rest(t), nod: 0.1 * max(0, sin(t * 2.4)) * (sin(t * 0.7) > 0 ? 1 : 0), aL: [0.55, 0.12, 1.75, 0.95], aR: [0.5, 0.12, 1.85, 0.95] }) },
        phone: { name: 'Phone', icon: '📱', at: (t) => ({ ...rest(t), nod: 0.42, aR: [0.62, 0.08, 1.35, 0.35], aL: [0.05, 0.14, 0.2] }) },
        wave: { name: 'Wave', icon: '👋', at: (t) => ({ ...rest(t), side: -0.04, aR: [0.25, 2.25, 0.35, -0.35 * sin(t * 7)] }) },
        point: { name: 'Point', icon: '👉', at: (t) => ({ ...rest(t), lean: 0.05, aR: [1.52, 0.06, 0.04], twist: 0.18 }) },
        look: { name: 'Look around', icon: '👀', at: (t) => ({ ...rest(t), look: 0.95 * sin(t * 1.3), twist: -0.2 * sin(t * 1.3) }) },
        crouch: { name: 'Crouch', icon: '🧎', at: (t) => ({ lean: 0.45 + breathe(t), nod: -0.3, lL: [1.55, 0.15, 2.05], lR: [0.75, 0.15, 1.85], aL: [0.7, 0.2, 1.1], aR: [0.5, 0.2, 1.0] }) },
        push: { name: 'Push', icon: '✋', stride: 90, speed: 45, at: (t, step) => ({ lean: 0.42, nod: -0.2, ...gait(step, 0.42, 0.7, 0, 0), twist: 0, aL: [1.35, 0.05, 0.25], aR: [1.35, 0.05, 0.25] }) },
        cheer: { name: 'Cheer', icon: '🙌', at: (t) => ({ lift: 16 * abs(sin(t * 5)), lL: [0.1, 0.12, 0.25], lR: [0.1, 0.12, 0.25], aL: [0.2, 2.5 + 0.2 * sin(t * 10), 0.3], aR: [0.2, 2.5 - 0.2 * sin(t * 10), 0.3], nod: -0.2 }) },
        dance: { name: 'Dance', icon: '🕺', at: (t) => { const a = sin(t * 5.2), b = sin(t * 2.6); return { side: 0.14 * b, twist: 0.35 * a, look: 0.3 * b, lL: [0.2 + 0.2 * a, 0.16, 0.45 + 0.35 * a], lR: [0.2 - 0.2 * a, 0.16, 0.45 - 0.35 * a], aL: [0.9 + 0.5 * a, 0.7, 1.4], aR: [0.9 - 0.5 * a, 0.7, 1.4] }; } },
        lie: { name: 'Lie down', icon: '🛌', at: (t) => ({ flat: true, lean: breathe(t), aL: [0.02, 0.22, 0.12], aR: [0.02, 0.22, 0.12], lL: [0, 0.09, 0.02], lR: [0, 0.09, 0.02] }) }
    };

    // Angles → joints (forward kinematics), feet resting on the ground.
    function solve(p) {
        const j = {}, lean = p.lean || 0, side = p.side || 0, twist = p.twist || 0;
        const drop = ([a, , k]) => THIGH * cos(a) + SHIN * cos(a - k);
        const hy = (p.hips || max(drop(p.lL), drop(p.lR)) + SOLE) + (p.lift || 0);
        const up = [sin(side), cos(lean) * cos(side), sin(lean)];
        const add = (o, d, k) => [o[0] + d[0] * k, o[1] + d[1] * k, o[2] + d[2] * k];
        const hip = [0, hy, 0];
        j.neck = add(hip, up, SPINE);
        const chest = add(hip, up, SPINE - 7);
        const nod = lean * 0.4 + (p.nod || 0), look = twist * 0.4 + (p.look || 0);
        j.head = add(j.neck, [sin(side) * 0.5, cos(nod), sin(nod)], 17);
        j.nose = add(j.head, [sin(look) * cos(nod), -sin(nod), cos(look) * cos(nod)], 11);
        [['L', 1], ['R', -1]].forEach(([s, k]) => {
            j[`s${s}`] = add(chest, [cos(twist) * k, 0, -sin(twist) * k], 18);
            const [f, out, bend, inward = 0] = p[`a${s}`];
            const arm = (a, o) => { const x = sin(o) * k, y = -cos(a) * cos(o), z = sin(a) * cos(o); return [x * cos(twist) + z * sin(twist), y, z * cos(twist) - x * sin(twist)]; };
            j[`e${s}`] = add(j[`s${s}`], arm(f, out), UPPER);
            j[`w${s}`] = add(j[`e${s}`], arm(f + bend, out - inward), FORE);
            const [a, open, knee] = p[`l${s}`];
            const leg = (v) => [sin(open) * k, -cos(v), sin(v)];
            j[`h${s}`] = add(hip, [cos(twist * 0.4) * k, 0, sin(twist * 0.4) * k], 9);
            j[`k${s}`] = add(j[`h${s}`], leg(a), THIGH);
            j[`a${s}`] = add(j[`k${s}`], leg(a - knee), SHIN);
            const tilt = min(0.9, max(0, (j[`a${s}`][1] - SOLE) / 30));
            j[`t${s}`] = add(j[`a${s}`], [0.12 * k, -sin(tilt) - 0.2, cos(tilt)], 15);
        });
        if (p.flat) JOINTS.forEach((n) => { const [x, y, z] = j[n]; j[n] = [x, 10 + max(-3, z), 85 - y]; });
        return j;
    }

    // ── Drawing ─────────────────────────────────────────────────────────────
    const LIMB = { shape: 'lathe', p: [[0, 0], [0.8, 0], [1, 0.14], [1.02, 0.32], [0.74, 1], [0, 1]], n: 16, smooth: true };
    const TORSO = { shape: 'lathe', p: [[0, 0], [0.62, 0], [0.72, 0.14], [0.78, 0.35], [0.98, 0.68], [0.98, 0.82], [0.7, 0.94], [0.34, 1], [0, 1]], n: 24, smooth: true };
    const HEAD = { shape: 'lathe', p: [[0, 0], [0.42, 0.03], [0.72, 0.22], [0.95, 0.52], [0.97, 0.68], [0.8, 0.87], [0.45, 0.98], [0, 1]], n: 22, smooth: true };

    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const len = (a) => Math.hypot(a[0], a[1], a[2]);
    const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const flip = (a) => [a[0], -a[1], a[2]];

    // A solid from a to b; `right` says where its own x axis points.
    function between(shape, a, b, rx, rz, right) {
        const A = flip(a), B = flip(b), d = sub(A, B), l = len(d);
        if (l < 0.01) return;
        const y = unit(d);
        let x = flip(right || [1, 0, 0]);
        const k = x[0] * y[0] + x[1] * y[1] + x[2] * y[2];
        x = [x[0] - y[0] * k, x[1] - y[1] * k, x[2] - y[2] * k];
        if (len(x) < 0.05) x = cross(y, [0, 0, 1]);
        x = unit(x);
        const z = cross(x, y);
        push();
        applyMatrix(x[0] * rx, x[1] * rx, x[2] * rx, 0, y[0] * l, y[1] * l, y[2] * l, 0, z[0] * rz, z[1] * rz, z[2] * rz, 0,
            (A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2, 1);
        AGShapes.draw(shape);
        pop();
    }

    function ball(p, r) {
        push();
        translate(p[0], -p[1], p[2]);
        sphere(r, 16, 12);
        pop();
    }

    function draw(j, color) {
        noStroke();
        fill(color);
        ambientMaterial(color);
        const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
        const lerpTo = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
        const hips = mid(j.hL, j.hR), across = sub(j.sL, j.sR), hipLine = sub(j.hL, j.hR);
        const wide = min(24, max(15, len(across) / 2 + 3));
        between(TORSO, lerpTo(hips, j.neck, 0.12), lerpTo(hips, j.neck, 1.02), wide, 12, across);
        between(LIMB, lerpTo(hips, j.neck, 0.26), lerpTo(hips, j.neck, -0.14), 15.5, 11.5, hipLine);
        const up = unit(sub(j.head, j.neck)), face = sub(j.nose, j.head);
        between(LIMB, lerpTo(j.neck, j.head, -0.25), lerpTo(j.neck, j.head, 0.6), 6, 6);
        const at = (k) => [j.head[0] + up[0] * k, j.head[1] + up[1] * k, j.head[2] + up[2] * k];
        between(HEAD, at(-13), at(14), 10, 11.8, cross(up, face));
        ['L', 'R'].forEach((s) => {
            ball(j[`s${s}`], 7);
            between(LIMB, j[`s${s}`], j[`e${s}`], 6.6, 6.6);
            ball(j[`e${s}`], 5);
            between(LIMB, j[`e${s}`], j[`w${s}`], 5.4, 5.4);
            const f = unit(sub(j[`w${s}`], j[`e${s}`])), w = j[`w${s}`];
            between(HEAD, [w[0] - f[0], w[1] - f[1], w[2] - f[2]], [w[0] + f[0] * 15, w[1] + f[1] * 15, w[2] + f[2] * 15], 3.4, 5.2);
            between(LIMB, j[`h${s}`], j[`k${s}`], 9.6, 9.6);
            ball(j[`k${s}`], 7.2);
            between(LIMB, j[`k${s}`], j[`a${s}`], 7.4, 7.4);
            ball(j[`a${s}`], 5.2);
            const a = j[`a${s}`], t = j[`t${s}`], d = unit(sub(t, a));
            const heel = [a[0] - d[0] * 6, a[1] - 3 - d[1] * 4, a[2] - d[2] * 6];
            between(HEAD, [t[0] + d[0] * 3, t[1] - 0.5, t[2] + d[2] * 3], heel, 5.4, 4.2, cross([0, 1, 0], d));
        });
    }

    return {
        JOINTS, MOVES, draw,
        /** Joints for a move, standing at the origin and facing +z. */
        pose(move, t, step = 0) { return solve((MOVES[move] || MOVES.stand).at(t, step)); },
        /** Turn and place joints in the world. */
        place(j, x, y, z, rot) {
            const c = cos(rot), s = sin(rot), out = {};
            JOINTS.forEach((n) => { const p = j[n]; out[n] = [x + p[0] * c + p[2] * s, y + p[1], z + p[2] * c - p[0] * s]; });
            return out;
        }
    };
})();

if (typeof window !== 'undefined') window.Mannequin = Mannequin;
