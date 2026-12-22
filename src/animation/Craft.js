// src/animation/Craft.js
// What animators know, as functions: key poses for walks and actions, and tools
// that change a clip (anticipation, overlap, settle, weight…). Pure data in, pure
// data out, so everything it makes stays an ordinary clip that can be edited.
//
// Time is counted in drawings, 24 a second. The craft is the classic one (see the
// guide in MOVE); names, numbers and words here are our own.

const Craft = (function () {
    'use strict';

    const FPS = 24, REST = 0.21;
    const { sin, cos, PI, max, min, abs, sqrt, round } = Math;
    const mix = (a, b, k) => a + (b - a) * k;
    const isVec = (v) => v && typeof v === 'object';
    const each = (v, f) => (isVec(v) ? { x: f(v.x || 0, 'x'), y: f(v.y || 0, 'y'), z: f(v.z || 0, 'z') } : f(v || 0, 'v'));
    const two = (a, b, f) => (isVec(a) || isVec(b) ? { x: f((a || {}).x || 0, (b || {}).x || 0), y: f((a || {}).y || 0, (b || {}).y || 0), z: f((a || {}).z || 0, (b || {}).z || 0) } : f(a || 0, b || 0));
    const legOf = (a) => a.thighLength + a.shinLength;

    // ── Poses ───────────────────────────────────────────────────────────────
    // A pose in the words of an animator. Angles in radians, lengths in rig units:
    //   f      drawing it falls on          ease  how it leaves (see KeyframeClip)
    //   body   [sideways, down, forward]    lean, turn, tilt    of the hips
    //   chest  [lean, turn, tilt]           head  [nod, look, cock]
    //   aL aR  [forward, outwards, bend, across]
    //   fL fR  [outwards, up, forward, pitch of the sole (+ toes up)]
    function compile(poses, a, duration) {
        const L = legOf(a), W = a.hipWidth, tracks = {};
        const put = (name, p, v) => { const k = { t: p.f / FPS, v }; if (p.ease) k.ease = p.ease; (tracks[name] = tracks[name] || []).push(k); };
        poses.forEach((p) => {
            const b = p.body || [0, 0, 0], c = p.chest || [0, 0, 0], h = p.head || [0, 0, 0];
            put('bodyPos', p, { x: b[0], y: b[1], z: b[2] || 0 });
            put('bodyRot', p, { x: -(p.lean || 0), y: p.turn || 0, z: 0 });
            put('hipRotZ', p, p.tilt || 0);
            put('spine', p, { x: -c[0], y: c[1] || 0, z: c[2] || 0 });
            put('head', p, { x: -h[0], y: h[1] || 0, z: h[2] || 0 });
            [['left', 'L', -1], ['right', 'R', 1]].forEach(([side, s, k]) => {
                const arm = p[`a${s}`] || [0.05, 0, 0.25], f = p[`f${s}`] || [0, 0, 0, 0];
                put(`arms.${side}.shoulder`, p, { x: arm[0], y: (arm[3] || 0) * -k, z: -k * (PI / 6 + arm[1]) });
                put(`arms.${side}.bend`, p, arm[2]);
                put(`${side}Leg.anklePos`, p, { x: k * (W + f[0]), y: L - f[1], z: f[2] });
                put(`${side}Leg.footPitch`, p, f[3] || 0);
            });
        });
        return { duration: duration / FPS, tracks };
    }

    // ── Walks ───────────────────────────────────────────────────────────────
    // Four poses a step: contact, down, passing, up. All the rest is attitude.
    const WALK = { step: 12, stride: 58, bounce: 0.5, weight: 0.45, swing: 0.5, sway: 0.4, lean: 0.03, lift: 24, crouch: 0, bend: 0.3, out: 0, chest: 0, head: 0, twist: 0.16, arms: 0, hop: 0, run: 0, wide: 0 };
    const WALKS = {
        natural: { icon: '🚶', name: 'Natural', p: {} },
        strut: { icon: '😎', name: 'Strut', p: { step: 14, stride: 62, bounce: 0.9, sway: 1, swing: 0.6, lean: -0.08, chest: -0.12, head: -0.05, twist: 0.3, out: 0.12, bend: 0.5 } },
        happy: { icon: '🥳', name: 'Skip', p: { step: 11, stride: 60, bounce: 1.3, swing: 0.95, lift: 50, hop: 1, head: -0.12, bend: 0.8, chest: -0.08 } },
        sad: { icon: '😔', name: 'Sad', p: { step: 20, stride: 34, bounce: 0.15, weight: 0.9, swing: 0.14, sway: 0.25, lean: 0.1, chest: 0.32, head: 0.42, lift: 8, twist: 0.06, bend: 0.1, crouch: 6 } },
        sneak: { icon: '🥷', name: 'Sneak', p: { step: 22, stride: 60, bounce: 0.6, weight: 0.8, swing: 0.25, lean: 0.35, chest: 0.2, head: -0.35, lift: 62, crouch: 34, bend: 1.5, arms: 0.7, twist: 0.1, sway: 0.5 } },
        march: { icon: '🪖', name: 'March', p: { step: 12, stride: 52, bounce: 0.35, weight: 0.2, swing: 0.95, sway: 0, lift: 62, bend: 0.12, twist: 0.04, chest: -0.1 } },
        heavy: { icon: '🦍', name: 'Heavy', p: { step: 18, stride: 56, bounce: 1.1, weight: 1.5, swing: 0.4, sway: 1.3, lean: 0.16, chest: 0.14, head: -0.12, out: 0.34, bend: 0.7, lift: 26, crouch: 14, wide: 16, twist: 0.24 } },
        old: { icon: '🧓', name: 'Old', p: { step: 17, stride: 24, bounce: 0.25, weight: 0.6, swing: 0.12, sway: 0.3, lean: 0.3, chest: 0.28, head: -0.4, bend: 0.9, arms: 0.2, lift: 7, crouch: 16, twist: 0.05 } },
        zombie: { icon: '🧟', name: 'Zombie', p: { step: 21, stride: 36, bounce: 0.3, weight: 1, swing: 0.06, sway: 1.1, lean: 0.1, chest: 0.12, head: 0.2, arms: 1.35, bend: 0.15, lift: 9, crouch: 8, twist: 0.22 } },
        tiptoe: { icon: '🤫', name: 'Tiptoe', p: { step: 8, stride: 26, bounce: 0.35, weight: 0.1, swing: 0.1, lean: 0.12, lift: 34, bend: 1.9, arms: 0.35, crouch: 12, twist: 0.05, sway: 0.2 } },
        jog: { icon: '🏃', name: 'Run', p: { step: 8, stride: 74, bounce: 0.8, weight: 0.6, swing: 0.95, lean: 0.2, lift: 58, bend: 1.5, run: 1, twist: 0.26, sway: 0.1 } },
        sprint: { icon: '⚡', name: 'Sprint', p: { step: 6, stride: 96, bounce: 0.6, weight: 0.4, swing: 1.35, lean: 0.42, chest: 0.08, head: -0.2, lift: 78, bend: 1.6, run: 1, twist: 0.34, sway: 0 } }
    };

    function walkPoses(q, a) {
        const L = legOf(a), S = q.step, s = q.stride * L / 170, k = L / 170, out = [];
        const drop = (z) => L - sqrt(max(0, L * L - z * z));
        const low = 0.6 + q.crouch * k;
        // [part of the stride, height, pitch] of a foot for the eight poses after its own contact
        const foot = q.run
            ? [[0.5, 0, 0.12], [0.02, 0, 0], [-0.72, 14, -0.75], [-0.95, 0.62 * q.lift, -1.35], [-0.62, 0.95 * q.lift, -1.25], [-0.02, q.lift, -0.6], [0.6, 0.72 * q.lift, 0], [0.72, 0.3 * q.lift, 0.2]]
            : [[1, 2, 0.36], [0.52, 0, 0], [0, 0, 0], [-0.5, 5, -0.22], [-1, 16, -0.58], [-0.86, 10 + 0.72 * q.lift, -0.95], [0.02, q.lift, -0.42], [0.72, 0.55 * q.lift, 0.12]];
        for (let i = 0; i < 8; i++) {
            const half = i >> 2, n = i % 4, side = half ? 1 : -1;            // -1: standing on the left foot
            const F = (o) => { const [z, up, pitch] = foot[(i + o) % 8]; return [q.wide, up * k, z * s, pitch]; };
            const b = q.bounce, w = q.weight;
            const down = q.run
                ? [8 + 6 * w, 14 + 16 * w, 2, -16 * b - 4][n]
                : [drop(s), drop(s * 0.52) + 5 * b + 11 * w, 0.4 + 3 * (1 - min(1, b)) - 14 * q.hop, -2 - 3 * b - 10 * q.hop][n];
            const over = [0.25, 0.85, 1, 0.6][n] * side * q.sway;             // the hips travel over the foot that carries
            const turn = cos((i / 4) * PI) * q.twist;                         // the hip follows its leg
            const swing = [0.86, 1, 0.1, -0.62][n] * (half ? -1 : 1) * q.swing;     // widest just after the contact
            out.push({
                f: i * S / 4, body: [over * 15 * k, max(-40, down * k) + low, 0], lean: q.lean, turn: turn * 0.6, tilt: -over * 0.1,
                chest: [q.chest + [0, 0.05, 0, -0.03][n] * (w + b), -turn * 1.5, over * 0.15],
                head: [q.head + [0.02, 0.07, 0, -0.05][n] * (w + b), turn * 0.9, -over * 0.05],
                aL: [q.arms - swing, q.out + 0.03, q.bend + max(0, -swing) * 0.5], aR: [q.arms + swing, q.out + 0.03, q.bend + max(0, swing) * 0.5],
                fL: F(0), fR: F(4)
            });
        }
        return out;
    }

    /** A walking clip from its attitude: { step, stride, bounce, weight … }. */
    function walk(params, anatomy) {
        const q = { ...WALK, ...params }, clip = compile(walkPoses(q, anatomy), anatomy, q.step * 2);
        const names = q.run ? ['Contact', 'Down', 'Push', 'Air'] : ['Contact', 'Down', 'Passing', 'Up'];
        return { ...clip, loop: true, marks: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ t: i * q.step / 4 / FPS, n: names[i % 4] })), recipe: { kind: 'walk', params: q } };
    }

    // ── Actions ─────────────────────────────────────────────────────────────
    // Each one tells: get ready → do it → feel it → rest.
    const easy = { aL: [0.06, 0, 0.28], aR: [0.06, 0, 0.28], fL: [0, 0, 0, 0], fR: [0, 0, 0, 0], body: [0, 3, 0] };
    const P = (f, n, more) => ({ ...easy, f, n, ...more });
    const ACTIONS = {
        jump: { icon: '🦘', name: 'Jump', poses: () => [
            P(0), P(5, 'Ready', { body: [0, 1, 0], chest: [-0.05, 0, 0], ease: 'easeInOut' }),
            P(14, 'Anticipation', { body: [0, 66, -8], lean: 0.42, chest: [0.3, 0, 0], head: [-0.35, 0, 0], aL: [-0.95, 0.1, 0.2], aR: [-0.95, 0.1, 0.2] }),
            P(17, '', { body: [0, 70, -8], lean: 0.44, chest: [0.32, 0, 0], head: [-0.4, 0, 0], aL: [-1, 0.1, 0.2], aR: [-1, 0.1, 0.2], ease: 'easeIn' }),
            P(20, 'Stretch', { body: [0, -28, 6], lean: 0.05, chest: [-0.12, 0, 0], head: [-0.2, 0, 0], aL: [2.3, 0.1, 0.1], aR: [2.3, 0.1, 0.1], fL: [0, 28, -10, -1], fR: [0, 28, -10, -1] }),
            P(26, 'Top', { body: [0, -112, 6], chest: [0.12, 0, 0], aL: [2, 0.75, 0.35], aR: [2, 0.75, 0.35], fL: [4, 158, 18, -0.5], fR: [4, 146, -8, -0.8] }),
            P(29, '', { body: [0, -110, 6], chest: [0.14, 0, 0], head: [0.15, 0, 0], aL: [1.9, 0.95, 0.35], aR: [1.9, 0.95, 0.35], fL: [4, 152, 20, -0.4], fR: [4, 142, 2, -0.6] }),
            P(34, 'Contact', { body: [0, 0, 0], lean: 0.12, aL: [1.4, 1, 0.3], aR: [1.4, 1, 0.3], fL: [6, 6, 10, -0.3], fR: [6, 6, 6, -0.3] }),
            P(37, 'Squash', { body: [0, 60, -6], lean: 0.4, chest: [0.32, 0, 0], head: [0.2, 0, 0], aL: [0.4, 0.5, 0.5], aR: [0.4, 0.5, 0.5], fL: [6, 0, 8, 0], fR: [6, 0, 4, 0] }),
            P(45, 'Settle', { body: [0, -1, 0], lean: -0.04, chest: [-0.06, 0, 0], head: [-0.06, 0, 0], aL: [-0.14, 0.05, 0.2], aR: [-0.14, 0.05, 0.2], fL: [6, 0, 8, 0], fR: [6, 0, 4, 0] }),
            P(54, 'Rest', { fL: [6, 0, 8, 0], fR: [6, 0, 4, 0] }), P(60, '', { fL: [6, 0, 8, 0], fR: [6, 0, 4, 0] })] },
        punch: { icon: '👊', name: 'Punch', poses: () => {
            const feet = { fL: [10, 0, 34, 0], fR: [10, 0, -34, -0.1] }, guard = { ...feet, body: [0, 14, 0], turn: 0.35, lean: 0.08, aL: [0.95, 0, 1.75], aR: [0.75, 0, 2.05] };
            return [P(0, 'Guard', guard), P(4, '', { ...guard, body: [0, 16, 0] }),
                P(11, 'Anticipation', { ...guard, body: [4, 22, -18], turn: 0.75, chest: [0.05, 0.45, 0], head: [0, -0.9, 0], aL: [1.1, 0, 1.7], aR: [-0.7, 0.15, 1.95], ease: 'easeIn' }),
                P(14, 'Hit', { ...guard, body: [-4, 22, 24], turn: -0.35, lean: 0.22, chest: [0.12, -0.55, 0], head: [0, 0.7, 0], aL: [0.3, 0.2, 2.2], aR: [1.62, -0.35, 0], fR: [10, 14, -30, -0.6] }),
                P(18, 'Follow through', { ...guard, body: [-6, 24, 28], turn: -0.42, lean: 0.25, chest: [0.14, -0.62, 0], head: [0, 0.8, 0], aL: [0.2, 0.2, 2.2], aR: [1.55, -0.45, 0.12], fR: [10, 14, -28, -0.6] }),
                P(29, 'Settle', { ...guard, body: [0, 12, -3], turn: 0.4 }), P(38, 'Rest', guard), P(44, '', guard)];
        } },
        throw: { icon: '⚾', name: 'Throw', poses: () => [
            P(0), P(4, '', { body: [0, 5, 0] }),
            P(12, 'Anticipation', { body: [10, 14, -26], turn: 0.85, lean: -0.18, chest: [-0.1, 0.4, 0.1], head: [0, -1, 0], aL: [1.35, 0, 0.3], aR: [-0.6, 0.9, 1.4], fL: [4, 46, 26, 0.1], fR: [6, 0, -24, 0] }),
            P(17, 'Lag', { body: [2, 16, 4], turn: 0.55, lean: -0.05, chest: [-0.15, 0.5, 0], head: [0, -0.8, 0], aL: [0.9, 0.3, 0.5], aR: [-0.35, 1.15, 1.9], fL: [4, 3, 62, 0.3], fR: [6, 0, -24, -0.1], ease: 'easeIn' }),
            P(21, 'Release', { body: [-6, 20, 34], turn: -0.35, lean: 0.25, chest: [0.18, -0.4, 0], head: [-0.1, 0.6, 0], aL: [-0.3, 0.2, 0.9], aR: [2.3, 0.1, 0.15], fL: [4, 0, 62, 0], fR: [6, 18, -30, -0.8] }),
            P(26, 'Follow through', { body: [-10, 30, 44], turn: -0.8, lean: 0.55, chest: [0.35, -0.5, 0], head: [-0.35, 0.8, 0], aL: [-0.75, 0.2, 0.7], aR: [0.65, -0.55, 0.35], fL: [4, 0, 62, 0], fR: [8, 40, -6, -0.9] }),
            P(38, 'Settle', { body: [0, 8, 30], turn: -0.15, lean: 0.05, fL: [4, 0, 50, 0], fR: [6, 0, 14, 0] }),
            P(48, 'Rest', { body: [0, 4, 30], fL: [4, 0, 50, 0], fR: [6, 0, 14, 0] }), P(54, '', { body: [0, 4, 30], fL: [4, 0, 50, 0], fR: [6, 0, 14, 0] })] },
        take: { icon: '😱', name: 'Surprise', poses: () => [
            P(0, 'Sees it', { head: [0, 0.35, 0] }), P(8, '', { head: [0, 0.35, 0], ease: 'easeInOut' }),
            P(14, 'Squash', { body: [0, 34, 0], lean: 0.2, chest: [0.4, 0, 0], head: [0.55, 0.1, 0], aL: [0.5, 0, 1.5], aR: [0.5, 0, 1.5] }),
            P(17, '', { body: [0, 37, 0], lean: 0.22, chest: [0.42, 0, 0], head: [0.6, 0.1, 0], aL: [0.55, 0, 1.55], aR: [0.55, 0, 1.55], ease: 'easeIn' }),
            P(20, 'Stretch', { body: [0, -14, -10], lean: -0.16, chest: [-0.28, 0, 0], head: [-0.3, 0.35, 0], aL: [0.6, 1.75, 0.3], aR: [0.6, 1.75, 0.3], fL: [14, 20, 4, -0.7], fR: [14, 20, -4, -0.7] }),
            P(24, '', { body: [0, 2, -12], lean: -0.12, chest: [-0.2, 0, 0], head: [-0.2, 0.4, 0], aL: [0.55, 1.5, 0.55], aR: [0.55, 1.5, 0.55], fL: [16, 0, 4, 0], fR: [16, 0, -4, 0] }),
            P(40, 'Hold', { body: [0, 5, -13], lean: -0.1, chest: [-0.17, 0, 0], head: [-0.16, 0.42, 0], aL: [0.6, 1.42, 0.65], aR: [0.6, 1.42, 0.65], fL: [16, 0, 4, 0], fR: [16, 0, -4, 0] }),
            P(54, 'Settle', { body: [0, 4, -6], head: [0, 0.2, 0], aL: [0.8, 0, 1.9, 0.5], aR: [0.1, 0, 0.3], fL: [16, 0, 4, 0], fR: [16, 0, -4, 0] }),
            P(62, '', { body: [0, 4, -6], head: [0, 0.2, 0], aL: [0.8, 0, 1.9, 0.5], aR: [0.1, 0, 0.3], fL: [16, 0, 4, 0], fR: [16, 0, -4, 0] })] },
        lift: { icon: '🏋️', name: 'Lift', poses: () => {
            const feet = { fL: [16, 0, 4, 0], fR: [16, 0, -4, 0] }, low = { ...feet, body: [0, 78, -16], lean: 0.75, chest: [0.3, 0, 0], aL: [0.95, 0, 0.1], aR: [0.95, 0, 0.1] };
            return [P(0, '', feet), P(12, 'Down', low),
                P(20, 'Strain', { ...low, body: [3, 70, -18], lean: 0.62, chest: [0.15, 0, 0.04], head: [-0.4, 0, 0] }), P(26, '', { ...low, body: [-3, 72, -18], lean: 0.66, chest: [0.18, 0, -0.04], head: [-0.3, 0, 0], ease: 'easeIn' }),
                P(36, 'Knees', { ...feet, body: [0, 44, -10], lean: 0.3, chest: [-0.1, 0, 0], head: [-0.2, 0, 0], aL: [0.75, 0, 1.3], aR: [0.75, 0, 1.3] }),
                P(42, 'Dip', { ...feet, body: [0, 54, -8], lean: 0.18, aL: [0.8, 0, 1.9], aR: [0.8, 0, 1.9], ease: 'easeIn' }),
                P(50, 'Up', { ...feet, body: [0, -1, 0], lean: -0.06, chest: [-0.12, 0, 0], head: [-0.3, 0, 0], aL: [2.75, 0, 0.1], aR: [2.75, 0, 0.1] }),
                P(56, 'Settle', { ...feet, body: [3, 9, 0], chest: [-0.05, 0, 0.03], aL: [2.65, 0, 0.35], aR: [2.65, 0, 0.35] }),
                P(66, '', { ...feet, body: [-3, 5, 0], chest: [-0.06, 0, -0.03], aL: [2.72, 0, 0.2], aR: [2.72, 0, 0.2] }), P(76, 'Hold', { ...feet, body: [2, 6, 0], aL: [2.7, 0, 0.25], aR: [2.7, 0, 0.25] })];
        } },
        kick: { icon: '🦵', name: 'Kick', poses: () => {
            const L = [2, 0, 12, 0];
            return [P(0), P(10, 'Anticipation', { body: [-14, 10, 2], turn: -0.3, lean: 0.12, chest: [0.05, 0.4, 0], aL: [-0.6, 0.3, 0.6], aR: [0.9, 0.3, 0.8], fL: L, fR: [0, 62, -66, -1.3], ease: 'easeIn' }),
                P(14, 'Hit', { body: [-14, 2, 2], turn: 0.35, lean: -0.32, chest: [0.3, -0.5, 0], head: [0.1, 0, 0], aL: [1.2, 0.5, 0.4], aR: [-0.8, 0.5, 0.4], fL: [2, 6, 12, -0.2], fR: [0, 128, 118, 0.5] }),
                P(18, 'Follow through', { body: [-14, 3, 4], turn: 0.42, lean: -0.36, chest: [0.36, -0.55, 0], head: [0.15, 0, 0], aL: [1.35, 0.5, 0.4], aR: [-0.95, 0.5, 0.4], fL: [2, 6, 12, -0.2], fR: [-8, 140, 108, 0.6] }),
                P(28, 'Down', { body: [0, 24, 26], lean: 0.18, chest: [0.12, 0, 0], aL: [0.3, 0.3, 0.6], aR: [0.1, 0.3, 0.6], fL: L, fR: [2, 2, 58, 0.2] }),
                P(38, 'Settle', { body: [0, 5, 28], fL: [2, 0, 12, 0], fR: [2, 0, 46, 0] }), P(46, 'Rest', { body: [0, 7, 28], fL: [2, 0, 12, 0], fR: [2, 0, 46, 0] })];
        } },
        turn: { icon: '👀', name: 'Look', poses: () => [
            P(0, 'Look', { head: [0, 0.95, 0], chest: [0, 0.18, 0] }), P(16, '', { head: [0.02, 0.98, 0], chest: [0, 0.2, 0], ease: 'easeInOut' }),
            P(21, 'Dip', { body: [0, 8, 0], head: [0.34, 0.15, 0.05], chest: [0.06, 0.12, 0] }), P(26, 'Past it', { head: [-0.06, -1.08, 0], chest: [0, -0.12, 0] }),
            P(31, 'Settle', { head: [0, -0.95, 0], chest: [0, -0.2, 0] }), P(52, 'Hold', { head: [0.02, -0.98, 0], chest: [0, -0.22, 0], ease: 'easeInOut' }),
            P(57, 'Dip', { body: [0, 8, 0], head: [0.34, -0.15, -0.05], chest: [0.06, -0.12, 0] }), P(62, '', { head: [-0.06, 1.05, 0], chest: [0, 0.12, 0] }), P(67, 'Settle', { head: [0, 0.94, 0], chest: [0, 0.18, 0] })], loop: true },
        breathe: { icon: '🌬️', name: 'Breathe', poses: () => [
            P(0, 'Out', { body: [3, 6, 0], tilt: 0.02, chest: [0.05, 0, -0.02], head: [0.05, 0.03, 0], aL: [0.08, 0, 0.3], aR: [0.04, 0, 0.26] }),
            P(26, 'In', { body: [4, 2, 0], tilt: 0.02, chest: [-0.06, 0.02, -0.02], head: [-0.03, 0.08, 0], aL: [0.02, 0.09, 0.24], aR: [0, 0.09, 0.2] }),
            P(36, '', { body: [2, 3, 0], tilt: 0.01, chest: [-0.05, 0.03, -0.01], head: [-0.04, 0.08, 0], aL: [0.02, 0.08, 0.24], aR: [0, 0.08, 0.2] })], length: 68, loop: true },
        bow: { icon: '🙇', name: 'Bow', poses: () => [
            P(0), P(8, 'Up first', { body: [0, 0, 2], lean: -0.1, chest: [-0.12, 0, 0], head: [-0.12, 0, 0] }),
            P(22, 'Bow', { body: [0, 6, -20], lean: 0.75, chest: [0.42, 0, 0], head: [0.3, 0, 0], aL: [0.5, 0, 1.6, 0.7], aR: [-0.6, 0.3, 0.3] }),
            P(38, 'Hold', { body: [0, 7, -21], lean: 0.79, chest: [0.45, 0, 0], head: [0.36, 0, 0], aL: [0.5, 0, 1.65, 0.7], aR: [-0.66, 0.32, 0.3], ease: 'easeInOut' }),
            P(54, 'Past it', { body: [0, 1, 2], lean: -0.05, chest: [-0.07, 0, 0], head: [-0.02, 0, 0], aL: [0, 0, 0.2], aR: [0.12, 0, 0.3] }), P(64, 'Rest'), P(70)] },
        laugh: { icon: '😂', name: 'Laugh', poses: () => {
            const out = [P(0, 'Breath in', { chest: [-0.15, 0, 0], head: [-0.25, 0, 0] })];
            for (let i = 0; i < 6; i++) {
                const up = i % 2 === 0, fade = 1 - i * 0.07, base = 0.25;
                out.push(P(6 + i * 8, i ? '' : 'Laugh', { body: [0, 14 * fade, -8], lean: -0.05, chest: [base + 0.22 * fade, 0.05, 0], head: [-0.1, 0, 0.06 * (up ? 1 : -1)], aL: [0.55, -0.1, 1.75, 0.8], aR: [0.55, -0.1, 1.75, 0.8] }));
                out.push(P(10 + i * 8, '', { body: [0, 5, -8], lean: -0.1, chest: [base - 0.16 * fade, 0.05, 0], head: [-0.4, 0, 0.06 * (up ? 1 : -1)], aL: [0.6, -0.05, 1.7, 0.8], aR: [0.6, -0.05, 1.7, 0.8] }));
            }
            return out;
        }, length: 58, loop: true }
    };

    function action(id, anatomy) {
        const d = ACTIONS[id], k = legOf(anatomy) / 170;
        const poses = d.poses().map((p) => ({ ...p, body: p.body.map((v) => v * k), fL: p.fL.map((v, i) => (i < 3 ? v * k : v)), fR: p.fR.map((v, i) => (i < 3 ? v * k : v)) }));
        const clip = compile(poses, anatomy, d.length || poses[poses.length - 1].f);
        return { ...clip, loop: !!d.loop, marks: poses.filter((p) => p.n).map((p) => ({ t: p.f / FPS, n: p.n })), recipe: { kind: 'action', id } };
    }

    // ── Tools ───────────────────────────────────────────────────────────────
    // Every tool takes { duration, loop, tracks, marks } with plain keys { t, v, ease }
    // and changes it in place.
    const EPS = 0.012;
    const planted = (n) => /anklePos|kneePos|hipPos|footPitch|footAngle|toeAngle|zbend/.test(n);
    const near = (track, t) => track.find((k) => abs(k.t - t) < EPS);
    const times = (c) => { const s = []; Object.values(c.tracks).forEach((tr) => tr.forEach((k) => { if (!s.some((t) => abs(t - k.t) < EPS)) s.push(k.t); })); return s.sort((a, b) => a - b); };
    const names = (c) => Object.keys(c.tracks);
    const sort = (tr) => tr.sort((a, b) => a.t - b.t);
    // How far apart two values are, in the size a viewer notices.
    const size = (n, a, b) => { const d = two(a, b, (x, y) => abs(x - y)), m = isVec(d) ? max(d.x, d.y, d.z) : d; return /Pos/.test(n) ? m / 60 : m; };

    /** The clip as plain data, whatever made it. */
    function plain(clip) {
        const tracks = {};
        Object.entries(clip.tracks || {}).forEach(([n, tr]) => { tracks[n] = sort((tr || []).map((k) => { const v = 'v' in k ? k.v : k.value, o = { t: 't' in k ? k.t : k.time || 0, v: isVec(v) ? { x: v.x || 0, y: v.y || 0, z: v.z || 0 } : v }; if (k.ease) o.ease = k.ease; return o; })); });
        return { duration: clip.duration, loop: clip.loop !== false, tracks, marks: (clip.marks || []).map((m) => ({ ...m })), recipe: clip.recipe ? JSON.parse(JSON.stringify(clip.recipe)) : undefined };
    }

    // The strongest move of the clip: from which key pose to which.
    function strongest(c) {
        const T = times(c);
        let best = null;
        for (let i = 0; i < T.length - 1; i++) {
            let d = 0;
            names(c).forEach((n) => { const a = near(c.tracks[n], T[i]), b = near(c.tracks[n], T[i + 1]); if (a && b) d += size(n, a.v, b.v); });
            d /= sqrt(max(1 / FPS, T[i + 1] - T[i]));
            if (!best || d > best.d) best = { d, from: T[i], to: T[i + 1] };
        }
        return best && best.d > 0 ? best : null;
    }
    const push = (c, after, by) => {
        names(c).forEach((n) => c.tracks[n].forEach((k) => { if (k.t > after + EPS) k.t += by; }));
        c.marks.forEach((m) => { if (m.t > after + EPS) m.t += by; });
        c.duration += by;
    };
    const mark = (c, t, n) => { c.marks = c.marks.filter((m) => abs(m.t - t) > EPS); c.marks.push({ t, n }); c.marks.sort((a, b) => a.t - b.t); };

    const TOOLS = {
        // Before going one way, a little the other way.
        anticipation(c, k = 1) {
            const m = strongest(c);
            if (!m) return false;
            const gap = 6 / FPS;
            push(c, m.from, gap);
            names(c).forEach((n) => {
                const tr = c.tracks[n], a = near(tr, m.from), b = near(tr, m.to + gap);
                if (!a || !b) return;
                const v = planted(n) ? a.v : two(a.v, b.v, (x, y) => x - (y - x) * 0.28 * k);
                if (n === 'bodyPos') v.y = max(v.y, a.v.y + 12 * k);
                tr.push({ t: m.from + gap, v, ease: 'easeIn' });
                sort(tr);
            });
            mark(c, m.from + gap, 'Anticipation');
            return true;
        },
        // Go past the pose, then come back to it.
        settle(c, k = 1) {
            const m = strongest(c);
            if (!m) return false;
            const gap = 5 / FPS;
            push(c, m.to, gap);
            names(c).forEach((n) => {
                const tr = c.tracks[n], a = near(tr, m.from), b = near(tr, m.to);
                if (!a || !b) return;
                const rest = each(b.v, (x) => x);
                if (!planted(n)) b.v = two(b.v, a.v, (x, y) => x + (x - y) * 0.2 * k);
                tr.push({ t: m.to + gap, v: rest });
                sort(tr);
            });
            mark(c, m.to + gap, 'Settle');
            return true;
        },
        // The hips lead; chest, head, arms and forearms arrive later, one after another.
        overlap(c, k = 1) {
            const late = (n) => (/^spine$/.test(n) ? 1 : /^head$/.test(n) ? 2.5 : /shoulder/.test(n) ? 2 : /arms.*bend/.test(n) ? 3.5 : 0) * k / FPS;
            const D = c.duration;
            names(c).forEach((n) => {
                const by = late(n), tr = c.tracks[n];
                if (!by || tr.length < 2) return;
                if (c.loop) {
                    if (abs(tr[tr.length - 1].t - D) < EPS && abs(tr[0].t) < EPS) tr.pop();
                    tr.forEach((q) => { q.t = (q.t + by) % D; });
                    sort(tr);
                } else {
                    const first = { ...tr[0], v: each(tr[0].v, (x) => x) };
                    tr.forEach((q) => { q.t += by; });
                    if (first.t < EPS) tr.unshift(first);
                }
            });
            if (!c.loop) c.duration += 3.5 * k / FPS;
            return true;
        },
        // Bigger version of the same idea: every pose further from the average.
        exaggerate(c, k = 1) {
            names(c).forEach((n) => {
                if (planted(n)) return;
                const tr = c.tracks[n], mean = tr.reduce((s, q) => two(s, q.v, (x, y) => x + y / tr.length), isVec(tr[0].v) ? { x: 0, y: 0, z: 0 } : 0);
                tr.forEach((q) => { q.v = two(q.v, mean, (x, m) => m + (x - m) * (1 + 0.3 * k)); });
            });
            return true;
        },
        // Heavy things take longer to start and stop, and sink more.
        weight(c, k = 1) {
            const s = 1 + 0.18 * k, body = c.tracks.bodyPos;
            names(c).forEach((n) => c.tracks[n].forEach((q) => { q.t *= s; }));
            c.marks.forEach((m) => { m.t *= s; });
            c.duration *= s;
            if (body) { const top = min(...body.map((q) => q.v.y)); body.forEach((q) => { q.v.y = top + (q.v.y - top) * (1 + 0.45 * k) + 5 * k; }); }
            if (c.tracks.spine) c.tracks.spine.forEach((q) => { q.v.x -= 0.05 * k; });
            return true;
        },
        // Nobody freezes: a hold keeps drifting a little towards what comes next.
        hold(c, k = 1, at = 0) {
            const T = times(c), t = T.reduce((a, b) => (abs(b - at) < abs(a - at) ? b : a), T[0]), next = T.find((x) => x > t + EPS), prev = [...T].reverse().find((x) => x < t - EPS), gap = 12 * k / FPS;
            if (t === undefined) return false;
            push(c, t, gap);
            names(c).forEach((n) => {
                const tr = c.tracks[n], a = near(tr, t);
                if (!a) return;
                const b = next !== undefined ? near(tr, next + gap) : near(tr, prev), way = next !== undefined ? 1 : -1;
                tr.push({ t: t + gap, v: b && !planted(n) ? two(a.v, b.v, (x, y) => x + (y - x) * 0.07 * way) : each(a.v, (x) => x), ease: a.ease });
                a.ease = 'easeInOut';
                sort(tr);
            });
            mark(c, t + gap, 'Hold');
            return true;
        },
        // Both hands doing the same at the same time looks stiff: free one of them.
        untwin(c) {
            const swap = { shoulder: 1.8 / FPS, bend: 2.6 / FPS };
            Object.entries(swap).forEach(([part, by]) => {
                const tr = c.tracks[`arms.right.${part}`];
                if (!tr) return;
                tr.forEach((q, i) => { if (i && q.t < c.duration - by) q.t += by; q.v = isVec(q.v) ? { ...q.v, x: q.v.x * 0.86 } : q.v * 0.9; });
                sort(tr);
            });
            return true;
        },
        // The other side does it.
        mirror(c) {
            const other = (n) => n.replace(/left|right/, (s) => (s === 'left' ? 'right' : 'left')), out = {};
            names(c).forEach((n) => {
                out[other(n)] = c.tracks[n].map((q) => {
                    const v = each(q.v, (x) => x);
                    if (n === 'hipRotZ') return { ...q, v: -v };
                    if (/Pos$/.test(n)) v.x = -v.x; else if (isVec(v)) { v.y = -v.y; v.z = -v.z; } else if (/bend/.test(n) && zbent(c, n)) return { ...q, v: -v };
                    return { ...q, v };
                });
            });
            c.tracks = out;
            return true;
        },
        // The end becomes the start again.
        loop(c) {
            c.loop = true;
            names(c).forEach((n) => { const tr = c.tracks[n], a = tr[0], z = near(tr, c.duration); if (z && a.t < EPS) { if (tr.length > 1) z.v = each(a.v, (x) => x); } });
            return true;
        },
        // Every key on a whole drawing.
        clean(c) {
            names(c).forEach((n) => { const seen = {}; c.tracks[n].forEach((q) => { q.t = round(q.t * FPS) / FPS; seen[q.t] = q; }); c.tracks[n] = sort(Object.values(seen)); });
            c.duration = max(1, round(c.duration * FPS)) / FPS;
            c.marks.forEach((m) => { m.t = round(m.t * FPS) / FPS; });
            return true;
        }
    };
    const zbent = (c, n) => (c.tracks[n.replace('bend', 'zbend')] || []).some((q) => q.v);

    /** A drawing in between the key poses around `t`, nearer to one of them. favour 0…1 */
    function breakdown(c, t, favour, arc = 0) {
        const T = times(c), a = [...T].reverse().find((x) => x < t - EPS), b = T.find((x) => x > t + EPS);
        if (a === undefined || b === undefined) return false;
        names(c).forEach((n) => {
            const tr = c.tracks[n], p = near(tr, a), q = near(tr, b);
            if (!p || !q) return;
            const v = two(p.v, q.v, (x, y) => mix(x, y, favour));
            if (arc && n === 'bodyPos') v.y += arc;
            if (arc && n === 'head') v.x -= arc * 0.02;
            const old = near(tr, t);
            if (old) old.v = v; else tr.push({ t, v });
            sort(tr);
        });
        mark(c, t, 'Breakdown');
        return true;
    }

    /** How every channel leaves the key pose at `t` (or one channel only). */
    function spacing(c, t, ease, only) {
        let done = 0;
        names(c).forEach((n) => { if (only && n !== only) return; const k = near(c.tracks[n], t); if (k) { k.ease = ease; done += 1; } });
        return done;
    }

    function retime(c, drawings) {
        const s = drawings / FPS / c.duration;
        names(c).forEach((n) => c.tracks[n].forEach((k) => { k.t *= s; }));
        c.marks.forEach((m) => { m.t *= s; });
        c.duration = drawings / FPS;
        return true;
    }

    // ── A second pair of eyes ───────────────────────────────────────────────
    // `path` are the joints of each drawing: [{ head, wL, wR, aL, aR, hip … }].
    function review(c, path) {
        const out = [], T = times(c), arms = ['shoulder', 'bend'].every((p) => { const l = c.tracks[`arms.left.${p}`], r = c.tracks[`arms.right.${p}`]; return l && r && l.length > 2 && l.length === r.length && l.every((k, i) => abs(k.t - r[i].t) < EPS && abs((isVec(k.v) ? k.v.x : k.v) - (isVec(r[i].v) ? r[i].v.x : r[i].v)) < 0.02); });
        const gaps = T.slice(1).map((t, i) => t - T[i]);
        if (arms && !c.recipe && c.tracks['arms.left.shoulder'].some((k, i, l) => abs(k.v.x - l[0].v.x) > 0.3)) out.push({ icon: '👯', text: 'Both arms do the same', fix: 'untwin' });
        if (!c.loop && !c.marks.some((m) => /Anticipation|Ready|Dip|Up first|Squash|Down/.test(m.n)) && strongest(c) && T.length > 1) out.push({ icon: '🏹', text: 'It starts without getting ready', fix: 'anticipation' });
        if (!c.loop && !c.marks.some((m) => /Settle|Hold/.test(m.n)) && T.length > 1) out.push({ icon: '🎯', text: 'It stops dead', fix: 'settle' });
        if (names(c).length > 3 && !c.recipe && gaps.length > 2 && gaps.length < 12 && max(...gaps) - min(...gaps) < 0.02) out.push({ icon: '⏱️', text: 'All the poses last the same' });
        if (path && path.length > 5) {
            const step = (n, i) => { const a = path[i][n], b = path[(i + 1) % path.length][n]; return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); };
            const all = ['wL', 'wR', 'head'].map((n) => path.slice(0, -1).map((_, i) => step(n, i)));
            let pop = -1;
            all.forEach((v) => v.forEach((d, i) => { if (i && i < v.length - 1 && d > 40 && d > 5 * max(v[i - 1], v[i + 1])) pop = i; }));
            if (pop >= 0) out.push({ icon: '⚡', text: 'Something jumps between two drawings', at: pop / FPS });
            if (c.loop) { const a = path[0], z = path[path.length - 1], d = max(...['wL', 'wR', 'head', 'aL', 'aR'].map((n) => Math.hypot(a[n][0] - z[n][0], a[n][1] - z[n][1], a[n][2] - z[n][2]))); if (d > 9 + 1.6 * max(...all.map((v) => max(...v)))) out.push({ icon: '🔁', text: 'The loop jumps at the end', fix: 'loop' }); }
        }
        return out;
    }

    return { FPS, WALK, WALKS, ACTIONS, TOOLS, walk, action, plain, times, breakdown, spacing, retime, review, strongest, compile };
})();

if (typeof window !== 'undefined') window.Craft = Craft;
