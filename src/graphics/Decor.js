// src/graphics/Decor.js
// What stands around the small games, so none of them floats in an empty world.
// Each set is baked once into a single mesh: a whole garden costs one draw call.

const AGDecor = (function () {
    'use strict';

    const rnd = (n) => { const v = Math.sin(n * 91.7 + 47.3) * 43758.5453; return v - Math.floor(v); };
    const pick = (list, n) => list[Math.floor(rnd(n) * list.length) % list.length];
    const made = new Map();

    /** Keep the last few sets; free the rest. */
    function once(key, make) {
        if (!made.has(key)) {
            if (made.size > 5) { const [old, set] = made.entries().next().value; [].concat(set).forEach((g) => AGBake.drop(g)); made.delete(old); }
            made.set(key, make());
        }
        return made.get(key);
    }

    /** One model of the library, at its real size, into a mesh. */
    function put(mesh, id, x, y, z, turn = 0, k = 1, shade = 1) {
        const def = AGBake.definition(id);
        if (!def) return;
        const s = MapZones.sizeOf(id) * k;
        mesh.model(def.model, AGBake.place({ x, y, z }, { y: turn }, { x: s, y: s, z: s }), shade);
    }

    /**
     * Things around a w × d rectangle. `near` stand by the edge and stay low;
     * `far` are tall and keep `gap` away. Nothing tall on the side of `camera`.
     */
    function around(key, { w, d, near, far, gap = 420, y = 0, camera = null, count = 34, shade = 1 }) {
        return once(`around|${key}|${w}|${d}`, () => {
            const m = AGBake.mesh(), taken = [];
            for (let i = 0; i < count * 3 && taken.length < count; i++) {
                const tall = taken.length % 5 < 3, id = pick(tall ? far : near, i + 5), out = tall ? gap + rnd(i + 11) * 900 : 90 + rnd(i + 12) * 260, room = tall ? 300 : 120;
                const a = rnd(i + 3) * TWO_PI, sx = Math.sin(a), cz = Math.cos(a), edge = Math.min((w / 2 + out) / Math.abs(sx || 1e-6), (d / 2 + out) / Math.abs(cz || 1e-6)), x = sx * edge, z = cz * edge;
                if (tall && camera !== null && Math.cos(a - camera) > 0.35) continue;
                if (taken.some((t) => Math.hypot(t.x - x, t.z - z) < (t.room + room) / 2)) continue;
                taken.push({ x, z, room });
                put(m, id, x, y, z, /^(House|Shop|Bldg|Bench|Kiosk|Tent)/.test(id) ? Math.round((a + PI) / HALF_PI) * HALF_PI : rnd(i + 8) * TWO_PI, 0.9 + rnd(i + 9) * 0.25, shade);
            }
            return m.done(`around-${key}-${w}-${d}`);
        });
    }

    /** Rows of seats around a ring, with people on them: [stand, group, group, group]. */
    function stands(R) {
        return once(`stands|${R}`, () => {
            const SHIRTS = ['#f07a2b', '#5b7cfa', '#e0529c', '#ffd24a', '#6ee7a8', '#8b5cf6', '#f4f1ea'], SKIN = ['#f1c7a3', '#8d5a3b', '#c98d63', '#5b3a29'];
            const stand = AGBake.mesh(), people = [0, 1, 2].map(() => AGBake.mesh()), steps = [];
            for (let s = 0; s < 4; s++) steps.push([R + s * 110, s * 62], [R + s * 110, s * 62 + 62]);
            stand.part({ shape: 'lathe', p: [[R, -400], ...steps, [R + 470, 248], [R + 470, -400]], n: 56 }, AGBake.place({ y: 196 }), '#6b4a6e');
            for (let s = 0; s < 4; s++) {
                const r = R + s * 110 + 55, n = Math.floor(TWO_PI * r / 92), y = 120 - (s + 1) * 62;
                for (let i = 0; i < n; i++) {
                    if (rnd(s * 100 + i) < 0.14) continue;
                    const a = (i + (s % 2) / 2) / n * TWO_PI, m = people[Math.floor(rnd(i * 3 + s) * 3) % 3], at = (h) => AGBake.place({ x: Math.sin(a) * r, y: y - h, z: Math.cos(a) * r }, { y: a + PI });
                    m.part({ shape: 'round', w: 46, h: 66, d: 30, r: 13 }, at(33), pick(SHIRTS, i + s * 31));
                    m.part({ shape: 'round', w: 32, h: 36, d: 32, r: 14 }, at(82), pick(SKIN, i * 7 + s));
                }
            }
            for (let i = 0; i < 8; i++) put(stand, 'Torch_1', Math.sin(i / 8 * TWO_PI) * (R - 60), 120, Math.cos(i / 8 * TWO_PI) * (R - 60), 0, 2);
            return [stand.done(`stand-${R}`), ...people.map((m, i) => m.done(`crowd-${R}-${i}`))];
        });
    }

    /** Small islands that float beside a path of points. */
    function islands(key, points, color) {
        return once(`islands|${key}`, () => {
            const m = AGBake.mesh(), kept = [], ON = [['House_1', 'Tree_1'], ['Pine_1', 'Rock_1'], ['Temple_1'], ['Palm_1', 'Tent_1'], ['Birch_1', 'Bench_1'], ['Tree_2', 'Flower_1'], ['Arch_1', 'Bush_1']];
            points.forEach((p, i) => [-1, 1].forEach((side) => {
                const n = i * 2 + (side > 0 ? 1 : 0), x = p.x + side * (850 + rnd(n) * 900), z = p.z + (rnd(n + 50) - 0.5) * 500, y = p.y + 40 + rnd(n + 90) * 420, r = 170 + rnd(n + 20) * 130;
                if (kept.some((k) => Math.hypot(k.x - x, k.z - z) < 640) || points.some((q) => Math.hypot(q.x - x, q.z - z) < 780)) return;
                kept.push({ x, z });
                m.part({ shape: 'lathe', p: [[0.01, 0], [r * 0.32, r * 0.35], [r * 0.7, r * 0.85], [r, r * 1.1], [0.01, r * 1.12]], n: 11 }, AGBake.place({ x, y: y + r * 0.56 + 20, z }), '#9a7b68');
                m.part({ shape: 'lathe', p: [[0.01, 0], [r * 1.04, 0], [r * 1.02, 24], [0.01, 26]], n: 11 }, AGBake.place({ x, y: y + 13, z }), color);
                ON[kept.length % ON.length].forEach((id, j) => put(m, id, x + j * r * 0.55, y, z + (j ? r * 0.35 : 0), rnd(n + 7) * TWO_PI, j ? 0.8 : 0.72));
            }));
            return m.done(`islands-${key}`);
        });
    }

    const draw = (g) => { push(); ambientMaterial(255); AGBake.draw(g); pop(); };
    return { around, stands, islands, draw };
})();

if (typeof window !== 'undefined') window.AGDecor = AGDecor;
