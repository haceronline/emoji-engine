// src/graphics/Bake.js
// Turns many small pieces into one mesh with its colours inside, so a tree of
// fifteen parts, or the ground of a whole town, is a single draw.
//
//   const m = AGBake.mesh();  m.quad(...); m.part(...); m.model(asset.model);
//   AGBake.draw(m.done('my-id'));
//   AGBake.asset('Tree_1', 2);      a registry model, in one of 4 shades

const AGBake = (function () {
    'use strict';

    const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];      // 3 rows of 4
    const rgb = {};

    function colorOf(c) {
        if (Array.isArray(c)) return c;
        if (c && c.levels) return c.levels.slice(0, 3);
        const hex = String(c || '#cccccc');
        if (!rgb[hex]) {
            let h = hex.replace('#', '');
            if (h.length === 3) h = [...h].map((x) => x + x).join('');
            const n = parseInt(h.slice(0, 6), 16);
            rgb[hex] = Number.isFinite(n) ? [n >> 16, n >> 8 & 255, n & 255] : [204, 204, 204];
        }
        return rgb[hex];
    }

    function times(a, b) {
        const o = new Array(12);
        for (let r = 0; r < 12; r += 4) for (let c = 0; c < 4; c++) {
            o[r + c] = a[r] * b[c] + a[r + 1] * b[4 + c] + a[r + 2] * b[8 + c] + (c === 3 ? a[r + 3] : 0);
        }
        return o;
    }

    /** Move, turn (Y, X, Z, like SceneRenderer) and scale, as one matrix. */
    function place(pos, rot, scale) {
        const p = pos || {}, r = rot || {}, s = scale || {};
        let m = [1, 0, 0, p.x || 0, 0, 1, 0, p.y || 0, 0, 0, 1, p.z || 0];
        const turn = (a, make) => { if (a) m = times(m, make(Math.cos(a), Math.sin(a))); };
        turn(r.y, (c, n) => [c, 0, n, 0, 0, 1, 0, 0, -n, 0, c, 0]);
        turn(r.x, (c, n) => [1, 0, 0, 0, 0, c, -n, 0, 0, n, c, 0]);
        turn(r.z, (c, n) => [c, -n, 0, 0, n, c, 0, 0, 0, 0, 1, 0]);
        return times(m, [s.x || 1, 0, 0, 0, 0, s.y || 1, 0, 0, 0, 0, s.z || 1, 0]);
    }

    // p5's own primitives, as shapes of the same size.
    const ring = (r, h, top = r) => ({ shape: 'lathe', p: [[0, 0], [r, 0], [top, h], [0, h]], n: 16 });
    const ball = { shape: 'lathe', p: Array.from({ length: 9 }, (_, i) => [30 * Math.sin(i / 8 * Math.PI) + 0.001, 30 - 30 * Math.cos(i / 8 * Math.PI)]), n: 16, smooth: true };
    // Spheres get as many sides as their size deserves.
    const orb = (rows, n) => ({ shape: 'lathe', p: Array.from({ length: rows + 1 }, (_, i) => [30 * Math.sin(i / rows * Math.PI) + 0.001, 30 - 30 * Math.cos(i / rows * Math.PI)]), n, smooth: true });
    const ORBS = [orb(6, 10), ball, orb(13, 26)];
    const PRIMITIVE = {
        Cube: [{ shape: 'round', w: 50, h: 50, d: 50, r: 0.5 }], Sphere: [ball], Cylinder: [ring(25, 50)], Cone: [ring(25, 50, 0.01), { x: 1, y: -1, z: 1 }],
        Plane: [{ shape: 'round', w: 50, h: 50, d: 1, r: 0.2 }], Ellipsoid: [ball, { x: 40 / 30, y: 28 / 30, z: 32 / 30 }], Torus: [{ shape: 'torus', r: 24, t: 8, n: 20 }]
    };

    // What a surface is made of, for the shader of the world (WorldLight.js). It travels where
    // a texture would have its coordinates, which these meshes do not use.
    const MATTER = { none: 0, sand: 1, asphalt: 2, paving: 3, grass: 4, wood: 5, water: 6, plaster: 7, metal: 8, glass: 9, paint: 10, leaf: 11, glow: 12, rock: 13, rubber: 14 };
    const KNOWN = { '#8d949e': 'metal', '#a3aab4': 'metal', '#9aa3ad': 'metal', '#d8dbe0': 'metal', '#a5d3e2': 'glass', '#d8f0f6': 'glass', '#2e3a48': 'glass', '#3d4a5c': 'glass', '#ffedb8': 'glow', '#b07c4f': 'wood', '#7b5639': 'wood', '#8a5a3c': 'wood', '#8a6242': 'wood', '#8d6d4d': 'wood', '#2f3138': 'rubber', '#24262d': 'rubber', '#b3b0a7': 'paving', '#6fb8d6': 'water', '#8fcbe2': 'water' };
    const PAINTED = /^(Car|Pickup|Lowrider|Bike|Hydrant|Mailbox|Vending|GasPump|Barrel|Arcade|HotDogs)/, BUILT = /^(Casita|CityHall|Church|Silo|Shop|House|Bldg|Shutter|Taller|Taqueria|Arch|Temple|Median|Fountain|Wall)/;
    const matter = (o, kind) => {
        if (o.params && o.params.matter) return MATTER[o.params.matter] || 0;
        const known = KNOWN[String(o.color).toLowerCase()];
        if (known) return MATTER[known];
        if (o.params && o.params.shape === 'leaf') return MATTER.leaf;
        if (o.params && o.params.shape === 'rock') return MATTER.rock;
        return PAINTED.test(kind) ? MATTER.paint : BUILT.test(kind) ? MATTER.plaster : 0;
    };

    class Mesh {
        constructor() { this.v = []; this.n = []; this.c = []; this.f = []; this.u = []; this.matter = 0; this.fine = false; }

        /** What comes next is made of this (a key of MATTER). */
        of(name) { this.matter = MATTER[name] || 0; return this; }

        vertex(x, y, z, nx, ny, nz, color, shade = 1) {
            this.v.push(new p5.Vector(x, y, z));
            this.n.push(new p5.Vector(nx, ny, nz));
            this.c.push(Math.min(1, color[0] / 255 * shade), Math.min(1, color[1] / 255 * shade), Math.min(1, color[2] / 255 * shade), 1);
            this.u.push(10 + this.matter, 0);
            return this.v.length - 1;
        }

        /** Four corners in order around the edge. */
        quad(a, b, c, d, n, color, shade = 1) {
            const k = colorOf(color), i = [a, b, c, d].map((q) => this.vertex(q[0], q[1], q[2], n[0], n[1], n[2], k, shade));
            this.f.push([i[0], i[1], i[2]], [i[0], i[2], i[3]]);
        }

        /** A flat rectangle on the ground (y is down). */
        flat(x, z, w, d, y, color, shade = 1) {
            this.quad([x, y, z], [x + w, y, z], [x + w, y, z + d], [x, y, z + d], [0, -1, 0], color, shade);
        }

        /** An AGShapes shape through a matrix. `tint(color, x, y, z, ny)` may repaint each point. */
        part(params, matrix, color, tint = null) {
            const g = AGShapes.geometry(this.fine ? { ...params, fine: 1 } : params);
            if (!g) return this;
            const m = matrix || IDENTITY, base = this.v.length, k = colorOf(color);
            const s = [0, 1, 2].map((c) => m[c] * m[c] + m[4 + c] * m[4 + c] + m[8 + c] * m[8 + c] || 1);
            g.vertices.forEach((p, i) => {
                const q = g.vertexNormals[i], ax = q.x / s[0], ay = q.y / s[1], az = q.z / s[2];
                let nx = m[0] * ax + m[1] * ay + m[2] * az, ny = m[4] * ax + m[5] * ay + m[6] * az, nz = m[8] * ax + m[9] * ay + m[10] * az;
                const l = Math.hypot(nx, ny, nz) || 1;
                nx /= l; ny /= l; nz /= l;
                const x = m[0] * p.x + m[1] * p.y + m[2] * p.z + m[3], y = m[4] * p.x + m[5] * p.y + m[6] * p.z + m[7], z = m[8] * p.x + m[9] * p.y + m[10] * p.z + m[11];
                this.vertex(x, y, z, nx, ny, nz, tint ? tint(k, x, y, z, ny) : k);
            });
            g.faces.forEach(([a, b, c]) => this.f.push([a + base, b + base, c + base]));
            return this;
        }

        /** A model from MODEL (its own position is ignored). */
        model(object, matrix = null, shade = 1, paint = null) {
            const kind = String(object.id || ''), was = this.matter, first = this.v.length, parts = [];
            const walk = (o, m, root) => {
                if (o.visible === false) return;
                const from = this.v.length;
                const here = times(m, place(root ? null : o.pos, root ? null : o.rot, root ? null : o.scale));
                const c = colorOf(paint && paint[String(o.color).toLowerCase()] || o.color), k = shade === 1 ? c : c.map((x) => Math.min(255, x * shade));
                this.matter = matter(o, kind);
                if (o.type === 'Shape') this.part(o.params, here, k);
                else if (o.type === 'Sphere') { const r = 30 * Math.max(Math.hypot(here[0], here[4], here[8]), Math.hypot(here[1], here[5], here[9])); this.part(ORBS[r < 9 ? 0 : r < 26 ? 1 : 2], here, k); }
                else if (PRIMITIVE[o.type]) this.part(PRIMITIVE[o.type][0], PRIMITIVE[o.type][1] ? times(here, place(null, null, PRIMITIVE[o.type][1])) : here, k);
                if (this.v.length > from) parts.push([from, this.v.length]);
                (o.children || []).forEach((q) => walk(q, here, false));
            };
            walk(object, IDENTITY, true);
            this.matter = was;
            this._light(first, parts);
            if (matrix) this._move(first, matrix);
            return this;
        }

        /** Soft light that costs nothing later: darker by the ground, underneath, and where one part meets another. */
        _light(first, parts) {
            const v = this.v, n = this.n, c = this.c, boxes = parts.map(([a, b]) => {
                const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
                for (let i = a; i < b; i++) [v[i].x, v[i].y, v[i].z].forEach((q, k) => { lo[k] = Math.min(lo[k], q); hi[k] = Math.max(hi[k], q); });
                return { lo, hi, a, b, big: Math.min(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) > 16 };
            });
            const top = Math.max(1, -Math.min(0, ...boxes.map((b) => b.lo[1]))), rise = Math.min(110, top * 0.7), big = boxes.filter((b) => b.big);
            for (let i = first; i < v.length; i++) {
                const p = v[i], q = n[i], t = Math.min(1, Math.max(0, -p.y / rise)), x = p.x + q.x * 11, y = p.y + q.y * 11, z = p.z + q.z * 11;
                let k = 0.78 + 0.24 * t * (2 - t);
                if (q.y > 0.4) k *= 0.84;
                if (big.some((b) => (i < b.a || i >= b.b) && x > b.lo[0] && x < b.hi[0] && y > b.lo[1] && y < b.hi[1] && z > b.lo[2] && z < b.hi[2])) k *= 0.86;
                for (let j = 0; j < 3; j++) c[i * 4 + j] = Math.min(1, c[i * 4 + j] * k);
            }
        }

        _move(first, m) {
            for (let i = first; i < this.v.length; i++) {
                const { x, y, z } = this.v[i], q = this.n[i], a = m[0] * q.x + m[1] * q.y + m[2] * q.z, b = m[4] * q.x + m[5] * q.y + m[6] * q.z, d = m[8] * q.x + m[9] * q.y + m[10] * q.z, l = Math.hypot(a, b, d) || 1;
                this.v[i].set(m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]);
                q.set(a / l, b / l, d / l);
            }
        }

        done(id) {
            const g = new p5.Geometry(1, 1, function () {});
            g.vertices = this.v;
            g.vertexNormals = this.n;
            g.vertexColors = this.c;
            g.uvs = this.u;
            g.faces = this.f;
            g.gid = `bake|${id}`;
            solid(g);
            this.v = this.n = this.c = this.f = this.u = null;
            return g;
        }
    }

    // p5 works out the outline of every model it uploads, in case somebody asks for it.
    // These are never outlined, and it was most of the time a world took to appear.
    const none = [[0, 0]], same = function () { return this; };
    const solid = (g) => { g.edges = none; g._makeTriangleEdges = g._edgesToVertices = same; return g; };

    const assets = new Map();
    let library = null;          // id → model, read once per page
    const SHADES = [1, 0.95, 1.04, 0.9];
    // The same model in other colours, so a street is not a row of copies.
    const PAINT = {
        Pickup: { '#e8e4da': ['#e8e4da', '#b5432f', '#2f5f8f', '#33363f'] },
        Casita: { '#f0b89a': ['#f0b89a', '#9fd0c4', '#f3d27e', '#c9b3dd'], '#d98262': ['#d98262', '#5fa394', '#d9a43c', '#9a7fb8'] },
        Car: { '#f2bd42': ['#f2bd42', '#d24b41', '#4b7bc6', '#f2eee6'] },
        House: { '#e8dcc3': ['#e8dcc3', '#cfe0dc', '#f0cdb0', '#f2eee6'], '#b5533f': ['#b5533f', '#4d6a86', '#8a4a3c', '#5f7f5c'] },
        Shop: { '#d9cbb0': ['#d9cbb0', '#c4d6de', '#e9c7b4', '#d6dcc0'], '#d24b41': ['#d24b41', '#3f918d', '#4b7bc6', '#e9863c'], '#8c4a3f': ['#8c4a3f', '#3d5560', '#6a4a62', '#80603c'] },
        Bldg: { '#5c6a80': ['#5c6a80', '#b98567', '#d8d2c4', '#7c9a92'], '#48546a': ['#48546a', '#8e5f47', '#b3ab9b', '#577068'] },
        Container: { '#c9573f': ['#c9573f', '#3f7fa8', '#d9a441', '#4f8a5d'], '#b54b35': ['#b54b35', '#346b8f', '#bf8d33', '#43764f'], '#d96a50': ['#d96a50', '#4f92bc', '#e6b656', '#5f9b6c'] },
        Tent: { '#e9863c': ['#e9863c', '#3f918d', '#4b7bc6', '#d24b41'], '#f3a35d': ['#f3a35d', '#5fb0ab', '#6f98d6', '#e3736a'] }
    };

    const AGBake = {
        mesh: () => new Mesh(),
        place, times, colorOf,

        draw(g) {
            noStroke();
            fill(255);
            model(g);
        },

        /** Forget a mesh that will not be used again (its memory lives in the GPU). */
        drop(g) { if (g && typeof _renderer !== 'undefined') _renderer._freeBuffers(g.gid); },

        /** The definition of a model by id, or null. */
        definition(id) {
            if (!library) this.refresh();
            return library.get(id) || null;
        },

        /** Read the models again (after editing them). */
        refresh() {
            library = new Map();
            if (typeof AssetRegistry !== 'undefined') AssetRegistry.getAll().forEach((a) => { if (a && a.id && a.model) library.set(a.id, a); });
            assets.forEach((g) => this.drop(g));
            assets.clear();
        },

        /** Extra parts of a model seen from near: (definition) => parts (Detail.js of CABALLO MODE). */
        details: null,

        /** Mesh of a registry model. `shade` 0-3 gives small colour differences; `near`: with everything it has. */
        asset(id, shade = 0, near = false) {
            const key = `${id}|${shade & 3}${near ? '|near' : ''}`;
            if (near && !assets.has(key)) {                     // at most one a frame: nobody waits for a model
                if (this._made === frameCount) return this.asset(id, shade);
                this._made = frameCount;
            }
            if (!assets.has(key)) {
                const def = this.definition(id), swap = PAINT[String(id).split('_')[0]], paint = swap && {};
                if (swap) Object.keys(swap).forEach((c) => { paint[c] = swap[c][shade & 3]; });
                const m = def && this.mesh(), more = near && def && this.details && this.details(def);
                if (near && def) m.fine = true;
                assets.set(key, def ? m.model(more ? { ...def.model, children: [...(def.model.children || []), ...more] } : def.model, null, swap ? 1 : SHADES[shade & 3], paint).done(key) : null);
            }
            return assets.get(key);
        }
    };
    AGBake.solid = solid;
    return AGBake;
})();

if (typeof window !== 'undefined') window.AGBake = AGBake;
