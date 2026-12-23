// src/graphics/Shapes.js
// Geometry the models are made of, beyond p5's own box and sphere: bevelled
// boxes, turned (lathe) shapes, extruded outlines, rocks and foliage.
//
// An object with type 'Shape' describes itself in `params`, so it saves as JSON:
//   { shape: 'round',  w, h, d, r }          bevelled box
//   { shape: 'lathe',  p: [[radius, y]…], n, smooth }   y goes up from the base
//   { shape: 'prism',  p: [[x, y]…], d }     outline extruded along z (convex)
//   { shape: 'torus',  r, t, n }
//   { shape: 'tube',   p: [[x, y, z]…], t }  a stroke through the points
//   { shape: 'rock' | 'leaf', seed }         radius 1; size comes from scale
// Every shape is centred on its middle. Each one is built once and reused.

const AGShapes = (function () {
    'use strict';

    const cache = new Map();

    function mesh(gid, fill) {
        const g = new p5.Geometry(1, 1, function () {});
        const out = {
            v(x, y, z, nx, ny, nz) {
                g.vertices.push(new p5.Vector(x, y, z));
                g.vertexNormals.push(new p5.Vector(nx, ny, nz));
                g.uvs.push(0, 0);
                return g.vertices.length - 1;
            },
            f(a, b, c) { g.faces.push([a, b, c]); },
            flat(points) {            // convex polygon with its own flat normal
                const [a, b, c] = points;
                const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
                const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
                const l = Math.hypot(...n) || 1;
                const ids = points.map((p) => out.v(p[0], p[1], p[2], n[0] / l, n[1] / l, n[2] / l));
                for (let i = 1; i < ids.length - 1; i++) out.f(ids[0], ids[i], ids[i + 1]);
            }
        };
        fill(out);
        g.gid = gid;
        return g;
    }

    // A sphere pulled apart into eight corners: flat faces, round edges.
    function round(o, { w, h, d, r, fine }) {
        r = Math.max(0.01, Math.min(r, w / 2, h / 2, d / 2));
        const k = fine && Math.min(w, h, d) > 12 ? 4 : 2, rows = [];
        const cx = w / 2 - r, cy = h / 2 - r, cz = d / 2 - r;
        for (let half = 0; half < 2; half++) for (let i = 0; i <= k; i++) {
            const lat = (half + i / k) * Math.PI / 2, ny = -Math.cos(lat), s = Math.sin(lat), row = [];
            for (let q = 0; q < 4; q++) for (let j = 0; j <= k; j++) {
                const lon = (q + j / k) * Math.PI / 2, nx = Math.cos(lon) * s, nz = Math.sin(lon) * s;
                const sx = q === 0 || q === 3 ? 1 : -1, sz = q < 2 ? 1 : -1, sy = half ? 1 : -1;
                row.push(o.v(nx * r + sx * cx, ny * r + sy * cy, nz * r + sz * cz, nx, ny, nz));
            }
            rows.push(row);
        }
        for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < rows[i].length; j++) {
            const n = (j + 1) % rows[i].length;
            o.f(rows[i][j], rows[i][n], rows[i + 1][n]);
            o.f(rows[i][j], rows[i + 1][n], rows[i + 1][j]);
        }
        [rows[0], rows[rows.length - 1]].forEach((row) => {
            const c = [0, 1, 2, 3].map((q) => row[q * (k + 1)]);
            o.f(c[0], c[1], c[2]);
            o.f(c[0], c[2], c[3]);
        });
    }

    function lathe(o, { p, n = 20, smooth, fine }) {
        if (fine && n > 6) n = Math.min(40, Math.round(n * 1.8));
        const mid = (Math.min(...p.map((q) => q[1])) + Math.max(...p.map((q) => q[1]))) / 2;
        const segment = [];
        for (let i = 0; i < p.length - 1; i++) {
            const dr = p[i + 1][0] - p[i][0], dy = p[i + 1][1] - p[i][1], l = Math.hypot(dr, dy) || 1;
            segment.push([dy / l, -dr / l]);
        }
        const ring = (q, nr, ny) => {
            const ids = [];
            for (let j = 0; j <= n; j++) {
                const a = j / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
                ids.push(o.v(c * q[0], mid - q[1], s * q[0], c * nr, -ny, s * nr));
            }
            return ids;
        };
        const mix = (a, b) => { const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
        segment.forEach((s, i) => {
            const a = smooth && i ? mix(s, segment[i - 1]) : s;
            const b = smooth && i < segment.length - 1 ? mix(s, segment[i + 1]) : s;
            const lo = ring(p[i], a[0], a[1]), hi = ring(p[i + 1], b[0], b[1]);
            for (let j = 0; j < n; j++) { o.f(lo[j], hi[j], hi[j + 1]); o.f(lo[j], hi[j + 1], lo[j + 1]); }
        });
    }

    function prism(o, { p, d }) {
        const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
        const mx = (Math.min(...xs) + Math.max(...xs)) / 2, my = (Math.min(...ys) + Math.max(...ys)) / 2;
        const at = (q, z) => [q[0] - mx, my - q[1], z];
        o.flat(p.map((q) => at(q, d / 2)));
        o.flat(p.map((q) => at(q, -d / 2)).reverse());
        p.forEach((q, i) => {
            const next = p[(i + 1) % p.length];
            o.flat([at(q, -d / 2), at(next, -d / 2), at(next, d / 2), at(q, d / 2)]);
        });
    }

    function torus(o, { r, t, n = 24 }) {
        const m = 10, rows = [];
        for (let i = 0; i <= n; i++) {
            const a = i / n * Math.PI * 2, row = [];
            for (let j = 0; j <= m; j++) {
                const b = j / m * Math.PI * 2, c = Math.cos(b), s = Math.sin(b);
                row.push(o.v(Math.cos(a) * (r + t * c), Math.sin(a) * (r + t * c), t * s, Math.cos(a) * c, Math.sin(a) * c, s));
            }
            rows.push(row);
        }
        for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
            o.f(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1]);
            o.f(rows[i][j], rows[i + 1][j + 1], rows[i][j + 1]);
        }
    }

    function tube(o, { p, t }) {
        const m = 8, rows = [], unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
        const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
        const way = (i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)]; return unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); };
        const ring = (c, d, r, back) => {
            const x = unit(cross(d, [0, 0.3, 1])), y = cross(d, x), row = [];
            for (let j = 0; j <= m; j++) {
                const a = j / m * Math.PI * 2, n = [0, 1, 2].map((k) => x[k] * Math.cos(a) + y[k] * Math.sin(a));
                row.push(o.v(c[0] + n[0] * r + d[0] * back, c[1] + n[1] * r + d[1] * back, c[2] + n[2] * r + d[2] * back, n[0], n[1], n[2]));
            }
            rows.push(row);
        };
        p.forEach((c, i) => {
            const d = way(i);
            if (!i) { ring(c, d, 0.01, -t); ring(c, d, t * 0.75, -t * 0.65); }
            ring(c, d, t, 0);
            if (i === p.length - 1) { ring(c, d, t * 0.75, t * 0.65); ring(c, d, 0.01, t); }
        });
        for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < m; j++) {
            o.f(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1]);
            o.f(rows[i][j], rows[i + 1][j + 1], rows[i][j + 1]);
        }
    }

    // Icosphere with a seeded bump on each vertex. Rocks are faceted; leaves are soft.
    function lump(o, { shape, seed = 1, fine }) {
        const t = (1 + Math.sqrt(5)) / 2, unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
        const v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(unit);
        let f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
        const rock = shape === 'rock';
        for (let pass = 0; pass < (rock ? 1 : 2) + (fine ? 1 : 0); pass++) {
            const mids = {}, next = [];
            const mid = (a, b) => {
                const key = a < b ? `${a}_${b}` : `${b}_${a}`;
                if (mids[key] === undefined) { v.push(unit([0, 1, 2].map((i) => v[a][i] + v[b][i]))); mids[key] = v.length - 1; }
                return mids[key];
            };
            f.forEach(([a, b, c]) => {
                const x = mid(a, b), y = mid(b, c), z = mid(c, a);
                next.push([a, x, z], [b, y, x], [c, z, y], [x, y, z]);
            });
            f = next;
        }
        const wave = (q) => Math.sin(q[0] * 5.1 + seed * 1.7) * Math.sin(q[1] * 4.3 + seed * 2.9) * Math.sin(q[2] * 4.7 + seed * 0.7);
        const pos = v.map((q) => {
            const k = 1 + wave(q) * (rock ? 0.5 : 0.2) + (fine ? (rock ? 0.05 : 0.11) * Math.sin(q[0] * 17 + seed) * Math.sin(q[1] * 19 + seed * 2) * Math.sin(q[2] * 16 + 1) : 0);
            return q.map((x) => x * k);
        });
        if (rock) { f.forEach((t3) => o.flat(t3.map((i) => pos[i]))); return; }
        const normals = pos.map(() => [0, 0, 0]);
        f.forEach(([a, b, c]) => {
            const u = pos[b].map((x, i) => x - pos[a][i]), w = pos[c].map((x, i) => x - pos[a][i]);
            const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
            [a, b, c].forEach((i) => n.forEach((x, j) => { normals[i][j] += x; }));
        });
        pos.forEach((q, i) => { const n = unit(normals[i]); o.v(q[0], q[1], q[2], n[0], n[1], n[2]); });
        f.forEach(([a, b, c]) => o.f(a, b, c));
    }

    const BUILD = { round, lathe, prism, torus, tube, rock: lump, leaf: lump };

    return {
        /** The p5.Geometry of a shape; built the first time, then reused. */
        geometry(params) {
            const gid = params && params.shape === 'round' ? `ag|round|${params.w}|${params.h}|${params.d}|${params.r}` : `ag|${JSON.stringify(params)}`;
            let g = cache.get(gid);
            if (!g) {
                if (!params || !BUILD[params.shape]) return null;
                g = mesh(gid, (o) => BUILD[params.shape](o, params));
                if (typeof AGBake !== 'undefined') AGBake.solid(g);
                cache.set(gid, g);
            }
            return g;
        },

        draw(params) {
            const g = this.geometry(params);
            if (g) model(g);
        },

        /** Half size of an object's own shape, before its scale. */
        half(obj) {
            const p = obj.params || {};
            const span = (i) => { const a = p.p.map((q) => q[i]); return (Math.max(...a) - Math.min(...a)) / 2; };
            if (obj.type !== 'Shape') return obj.type === 'Group' ? [0, 0, 0] : [25, 25, 25];
            if (p.shape === 'round') return [p.w / 2, p.h / 2, p.d / 2];
            if (p.shape === 'lathe') { const r = Math.max(...p.p.map((q) => q[0])); return [r, span(1), r]; }
            if (p.shape === 'prism') return [span(0), span(1), p.d / 2];
            if (p.shape === 'tube') return [0, 1, 2].map((i) => span(i) + p.t);
            if (p.shape === 'torus') return [p.r + p.t, p.r + p.t, p.t];
            return [1, 1, 1];
        },

        /** Rough box around a model: { w, h, d } with the ground at 0. */
        size(model) {
            let w = 0, h = 0, d = 0;
            const walk = (o, x, y, z, s) => {
                const pos = o.pos || {}, sc = o.scale || {}, r = o.rot || {};
                const k = [s[0] * (sc.x || 1), s[1] * (sc.y || 1), s[2] * (sc.z || 1)];
                let e = AGShapes.half(o).map((v, i) => v * k[i]);
                const c = Math.abs(Math.cos(r.y || 0)), n = Math.abs(Math.sin(r.y || 0));
                e = [e[0] * c + e[2] * n, e[1], e[2] * c + e[0] * n];
                if (Math.abs(Math.sin(r.x || 0)) > 0.7) e = [e[0], e[2], e[1]];
                if (Math.abs(Math.sin(r.z || 0)) > 0.7) e = [e[1], e[0], e[2]];
                const px = x + (pos.x || 0) * s[0], py = y + (pos.y || 0) * s[1], pz = z + (pos.z || 0) * s[2];
                w = Math.max(w, Math.abs(px) + e[0]); h = Math.max(h, e[1] - py); d = Math.max(d, Math.abs(pz) + e[2]);
                (o.children || []).forEach((q) => walk(q, px, py, pz, k));
            };
            walk(Object.assign({}, model, { pos: null }), 0, 0, 0, [1, 1, 1]);
            return { w: w * 2, h, d: d * 2 };
        }
    };
})();

if (typeof window !== 'undefined') window.AGShapes = AGShapes;
