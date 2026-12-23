// src/graphics/Backdrop.js
// What is far away, in every game and every panel: clouds, birds, stars and a
// horizon (hills, a skyline, mesas, islands). It takes its colours from the sky
// of the moment and stays around the camera, so it never runs out.

const AGBackdrop = (function () {
    'use strict';

    const FAR = 9000, meshes = {};
    const mix = (a, b, k) => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * k);
    const rnd = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
    const wave = (a, seed) => 0.5 + 0.25 * Math.sin(a * 3 + seed) + 0.17 * Math.sin(a * 7 + seed * 2.3) + 0.08 * Math.sin(a * 17 + seed * 5.1);
    const once = (id, make) => meshes[id] || (meshes[id] = make());

    // A curtain around the camera whose top edge draws the horizon.
    function curtain(id, steps, top, blocky) {
        return once(id, () => {
            const m = AGBake.mesh();
            for (let i = 0; i < steps; i++) {
                const a = i / steps * Math.PI * 2, b = (i + 1) / steps * Math.PI * 2, h0 = top(a, i), h1 = blocky ? h0 : top(b, i + 1);
                if (h0 <= 0 && h1 <= 0) continue;
                const p = (t, h) => [Math.sin(t) * FAR, -h, Math.cos(t) * FAR];
                m.quad(p(a, -700), p(b, -700), p(b, h1), p(a, h0), [0, -1, 0], '#fff');
            }
            const g = m.done(id);
            g.vertexColors = [];               // painted with the colour of the moment
            return g;
        });
    }

    const HORIZON = {
        hills: [() => curtain('hills-a', 120, (a) => 500 + wave(a, 1) * 1500), () => curtain('hills-b', 120, (a) => 140 + wave(a, 4.4) * 800)],
        city: [() => curtain('city-a', 150, (a, i) => 700 + rnd(i) * 1900 * wave(a, 2) * 1.5, true), () => curtain('city-b', 110, (a, i) => 300 + rnd(i + 500) * 1100, true)],
        desert: [() => curtain('mesa-a', 64, (a, i) => (rnd(Math.floor(i / 3)) > 0.45 ? 900 + rnd(Math.floor(i / 3) + 90) * 700 : 160)), () => curtain('mesa-b', 120, (a) => 90 + wave(a, 7) * 420)],
        sea: [() => curtain('isle-a', 96, (a) => Math.max(0, wave(a, 3) - 0.62) * 3600), () => curtain('isle-b', 96, (a) => Math.max(0, wave(a, 9) - 0.7) * 2200)]
    };

    // One soft cloud: a flat-bottomed heap of puffs.
    const cloud = (n) => once(`cloud-${n}`, () => {
        const m = AGBake.mesh();
        for (let i = 0; i < 6; i++) {
            const x = (i - 2.5) * 210 + rnd(n * 9 + i) * 80, s = 170 + rnd(n * 5 + i * 3) * 190 * (1 - Math.abs(i - 2.5) / 3.4);
            m.part({ shape: 'leaf', seed: 1 + i % 3 }, [s * 1.35, 0, 0, x, 0, s * 0.62, 0, -s * 0.3, 0, 0, s, (rnd(n + i * 7) - 0.5) * 200], '#fff', (k, px, py, pz, ny) => (ny < -0.1 ? [255, 255, 255] : [226, 232, 242]));
        }
        return m.done(`cloud-${n}`);
    });

    const stars = () => once('stars', () => {
        const m = AGBake.mesh();
        for (let i = 0; i < 170; i++) {
            const a = rnd(i) * Math.PI * 2, u = 0.12 + rnd(i + 200) * 0.8, r = Math.sqrt(1 - u * u), s = 9 + rnd(i + 400) * 16;
            const c = [Math.sin(a) * r * FAR, -u * FAR, Math.cos(a) * r * FAR], x = [Math.cos(a) * s, 0, -Math.sin(a) * s];
            m.quad([c[0] - x[0], c[1], c[2] - x[2]], [c[0], c[1] - s, c[2]], [c[0] + x[0], c[1], c[2] + x[2]], [c[0], c[1] + s, c[2]], [0, 1, 0], '#fff');
        }
        const g = m.done('stars');
        g.vertexColors = [];
        return g;
    });

    // Two eyes and a mouth on a ball of radius r
    function smile(r, x, y, z, turn, color) {
        push();
        translate(x, y, z); if (turn) rotateY(turn);
        fill(color);
        const dot = (u, v, w, h) => { push(); translate(u * r, v * r, Math.sqrt(1 - u * u - v * v) * r); scale(w * r, h * r, w * r * 0.6); sphere(1, 10, 8); pop(); };
        dot(-0.3, -0.18, 0.09, 0.14); dot(0.3, -0.18, 0.09, 0.14);
        for (let i = -4; i <= 4; i++) dot(i * 0.095, 0.4 - i * i * 0.0125, 0.055, 0.055);
        pop();
    }

    HORIZON.snow = HORIZON.hills;
    const show = (g, c) => { fill(c[0], c[1], c[2]); model(g); };

    return {
        /**
         * Call right after the sky, before any light. `theme` is a key of HORIZON
         * or 'none'; `ground` is the height the horizon stands on.
         */
        draw(top, bottom, { theme = 'hills', ground = 0, clouds = 7, birds = 6, turn = 0, fade = 0, disc = null } = {}) {
            if (typeof AGWorld === 'undefined' || !AGWorld.ready || typeof AGBake === 'undefined') return;
            const cam = _renderer._curCamera, t = millis() / 1000, dark = (top[0] + top[1] + top[2] + bottom[0] + bottom[1] + bottom[2]) / 6 < 78;
            AGWorld.quiet(true);
            push();
            noStroke();
            translate(cam.eyeX, 0, cam.eyeZ);
            if (turn) rotateY(turn);
            if (dark || disc) { push(); translate(0, cam.eyeY, 0); show(stars(), [214, 220, 255]); pop(); }
            if (!dark && !disc && clouds) for (let i = 0; i < clouds; i++) {
                const a = i / clouds * Math.PI * 2 + rnd(i) * 0.7 + t * 0.004, r = 4300 + rnd(i + 20) * 2600;
                push();
                translate(Math.sin(a) * r, ground - 1700 - rnd(i + 40) * 1500, Math.cos(a) * r);
                rotateY(a);
                scale(Math.max(0.001, 1 - fade));
                model(cloud(i % 3));
                if (i % 2 === 0) smile(230, 0, -40, -300, PI, '#7d8ba3');
                pop();
            }
            if (!fade) this._sun(dark, cam, t, disc);
            const line = HORIZON[theme];
            if (line) {
                translate(0, ground, 0);
                const ink = mix(top, [40, 58, 78], dark ? 0.2 : 0.35);
                scale(1.12); show(line[0](), mix(bottom, ink, 0.24 * (1 - fade))); scale(1 / 1.12);
                show(line[1](), mix(bottom, ink, 0.42 * (1 - fade)));
            }
            pop();
            if (!dark && birds && !fade) this._birds(cam, t, ground, birds, mix(top, [20, 24, 34], 0.75));
            AGWorld.quiet(false);
        },

        // The sun, or the moon at night, always in a good mood.
        _sun(dark, cam, t, disc) {
            push();
            translate(disc ? disc.x : 2900, cam.eyeY - (disc ? disc.up : 2150), disc ? disc.z : 7000);
            rotateY(disc ? Math.PI + Math.atan2(disc.x, disc.z) : Math.PI + 0.39);
            if (!disc) rotateX(-0.27);
            const c = disc ? disc.color : dark ? [255, 244, 205] : [255, 208, 62];
            if (disc) scale(disc.size);
            if (!dark && !disc) for (let i = 0; i < 12; i++) { push(); rotateZ(i / 12 * TWO_PI + t * 0.05); translate(0, -860, 60); fill(255, 172, 51); rotateX(Math.PI); cone(130, 300, 4, 1); pop(); }
            fill(c[0], c[1], c[2]);
            sphere(620, 28, 20);
            smile(620, 0, 0, 0, 0, dark ? '#a58a55' : '#7a4a12');
            pop();
        },

        _birds(cam, t, ground, count, ink) {
            const a = t * 0.05, cx = cam.eyeX + Math.sin(a) * 1500, cz = cam.eyeZ + Math.cos(a) * 1500;
            fill(ink[0], ink[1], ink[2]);
            for (let i = 0; i < count; i++) {
                const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1, flap = Math.sin(t * 7 + i * 1.3) * 0.55;
                push();
                translate(cx + side * row * 70, ground - 900 - Math.sin(t * 0.6 + i) * 26 + row * 14, cz - row * 62);
                rotateY(a + Math.PI / 2);
                [-1, 1].forEach((s) => {
                    push();
                    rotateZ(flap * s);
                    translate(s * 17, 0, 0);
                    AGShapes.draw({ shape: 'prism', p: [[-17, 0], [17, 0], [17, 2]], d: 9 });
                    pop();
                });
                pop();
            }
        }
    };
})();

if (typeof window !== 'undefined') window.AGBackdrop = AGBackdrop;
