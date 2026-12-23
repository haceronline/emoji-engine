// src/graphics/Terrain.js
// The ground of a map as a single mesh, and the neighbourhood around it.
// Every tile is its own patch at the same height: nothing overlaps, so nothing
// flickers and nobody sinks. Water is a step lower, with a bank.

const AGTerrain = (function () {
    'use strict';

    const T = 80;
    /** How many plots a ground has, [across, deep], and its size in the world. */
    const plotsOf = (g) => [Math.max(8, (g.plots[0] || '').length), Math.max(8, g.plots.length)], span = (g) => plotsOf(g).map((n) => n * 640);
    const COLOR = { '.': [160, 156, 148], ',': [104, 162, 80], ':': [208, 176, 118], w: [168, 122, 80], r: [70, 74, 84], '~': [48, 158, 196] };
    const WALK = [178, 174, 166], KERB = [132, 129, 122], LINE = [236, 232, 218], WATER = 16;
    const BASE = { city: '.', hills: ',', desert: ':', sea: ':', snow: ',' }, SNOW = { ',': [236, 242, 250], '~': [150, 206, 232], '.': [196, 202, 212] };
    const EDGE = 200;                       // how far past the map you can walk
    const MADE = { '.': 'paving', ',': 'grass', ':': 'sand', w: 'wood', r: 'asphalt', '~': 'water' };
    const h2 = (x, y, k) => MapZones.hash(x, y, k);

    /** Ground mesh of a `__ground__` prop. `race` paints the kerbs red and white. */
    function ground(prop, id, race) {
        const [PX, PZ] = plotsOf(prop), NX = PX * 8, NZ = PZ * 8, [SX, SZ] = span(prop);
        const m = AGBake.mesh(), { tiles, plots, around } = prop, X = prop.pos.x, Z = prop.pos.z, base = BASE[around] || ',', snow = around === 'snow';
        const plot = (x, y) => (plots[y] || '')[x];
        const kind = (i, j) => { const c = (tiles[j] || '')[i]; return c === undefined ? null : c === ' ' ? base : c; };
        const road = (x, y) => plot(x, y) === 'r';
        // A street leaves the map only where it runs into the edge head on.
        const leaves = (x, y, dx, dy) => road(x, y) && road(x - dx, y - dy) && !(road(x + dy, y + dx) && road(x - dy, y - dx)) && around !== 'sea';
        const joins = (x, y, dx, dy) => { const a = x + dx, b = y + dy; return a < 0 || a >= PX || b < 0 || b >= PZ ? leaves(x, y, dx, dy) : road(a, b); };

        for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
            const c = kind(i, j), x = X + i * T, z = Z + j * T, a = i & 7, b = j & 7, px = i >> 3, py = j >> 3;
            let color = (snow && SNOW[c]) || COLOR[c] || COLOR['.'], shade = 1 + (h2(i, j, 1) - 0.5) * 0.05, y = 0;
            if (AGEdition.on) shade = 1 + (h2(i, j, 1) - 0.5) * 0.02;                     // the shader paints the grain
            m.of(snow ? 'none' : MADE[c] || 'paving');
            if (AGEdition.on) { /* as it is */ } else if (c === '.') shade *= (i + j) & 1 ? 0.965 : 1.02;
            if (AGEdition.on) { /* as it is */ } else if (c === 'w') shade *= j & 1 ? 0.95 : 1.02;
            if (AGEdition.on) { /* as it is */ } else if (c === ',') shade *= 0.97 + 0.06 * Math.sin(i * 0.35) * Math.cos(j * 0.3);
            if (c === '~') {
                y = WATER;
                [[0, -1, [x, z], [x + T, z]], [0, 1, [x, z + T], [x + T, z + T]], [-1, 0, [x, z], [x, z + T]], [1, 0, [x + T, z], [x + T, z + T]]].forEach(([dx, dz, p, q]) => {
                    const other = kind(i + dx, j + dz);
                    if (other === '~' || (other === null && around === 'sea')) return;
                    m.quad([p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], WATER, q[1]], [p[0], WATER, p[1]], [-dx, 0, -dz], '#8d8474');
                    m.flat(dx > 0 ? x + T - 9 : x, dz > 0 ? z + T - 9 : z, dx ? 9 : T, dz ? 9 : T, WATER - 1.5, [205, 238, 244]);      // foam
                });
            }
            // A street has two lanes, a pavement on the sides without street, and its lines.
            if (c === 'r' && road(px, py)) {
                const w = !joins(px, py, -1, 0), e = !joins(px, py, 1, 0), n = !joins(px, py, 0, -1), s = !joins(px, py, 0, 1);
                const corner = (dx, dy, u, v) => u && v && !road(px + dx, py + dy) && px + dx >= 0 && px + dx < PX && py + dy >= 0 && py + dy < PZ;
                const side = (w && a === 0) || (e && a === 7) || (n && b === 0) || (s && b === 7);
                if (side || corner(-1, -1, a === 0, b === 0) || corner(1, -1, a === 7, b === 0) || corner(-1, 1, a === 0, b === 7) || corner(1, 1, a === 7, b === 7)) {
                    color = WALK; m.of('paving'); shade *= (i + j) & 1 ? 0.97 : 1.01;
                    const strip = race ? ((i + j) & 1 ? [214, 66, 58] : [240, 238, 232]) : KERB, t = race ? 16 : 8;
                    if (w && a === 0) m.flat(x + T - t, z, t, T, -1.2, strip);
                    if (e && a === 7) m.flat(x, z, t, T, -1.2, strip);
                    if (n && b === 0) m.flat(x, z + T - t, T, t, -1.2, strip);
                    if (s && b === 7) m.flat(x, z, T, t, -1.2, strip);
                }
            }
            m.flat(x, z, T, T, y, color, shade);
            m.of('none');
            if (c === ',' && snow) { if (h2(i, j, 5) > 0.93) pebble(m, x + 40, z + 40, 16 + h2(i, j, 6) * 14, '#ffffff'); } else if (c === ',') grass(m, i, j, x, z);
            else if (c === ':' && h2(i, j, 5) > 0.8) pebble(m, x + 20 + h2(i, j, 6) * 40, z + 20 + h2(i, j, 7) * 40, 5 + h2(i, j, 8) * 6, '#c8ab78');
        }

        m.of('asphalt');
        for (let y = 0; y < PZ; y++) for (let x = 0; x < PX; x++) if (road(x, y)) lines(m, X + x * 640, Z + y * 640, [joins(x, y, 0, -1), joins(x, y, 1, 0), joins(x, y, 0, 1), joins(x, y, -1, 0)], (dx, dy) => cross(road, x + dx, y + dy));

        // The land beyond, in four pieces around the map.
        const out = around === 'sea' ? COLOR['~'] : (snow && SNOW[base]) || COLOR[base], R = 13000, oy = around === 'sea' ? WATER : 0;
        m.of(around === 'sea' ? 'water' : snow ? 'none' : MADE[base]);
        m.flat(X - R, Z - R, SX + 2 * R, R, oy, out);
        m.flat(X - R, Z + SZ, SX + 2 * R, R, oy, out);
        m.flat(X - R, Z, R, SZ, oy, out);
        m.flat(X + SX, Z, R, SZ, oy, out);
        if (around === 'sea') {
            for (let i = 0; i < Math.max(NX, NZ); i++) [[i, 0, 0, -1], [i, NZ - 1, 0, 1], [0, i, -1, 0], [NX - 1, i, 1, 0]].forEach(([a, b, dx, dz]) => {
                if (a >= NX || b >= NZ || kind(a, b) === '~') return;
                const x = X + (a + (dx > 0 ? 1 : 0)) * T, z = Z + (b + (dz > 0 ? 1 : 0)) * T;
                m.quad([x, 0, z], [x + (dz ? T : 0), 0, z + (dx ? T : 0)], [x + (dz ? T : 0), WATER, z + (dx ? T : 0)], [x, WATER, z], [dx, 0, dz], '#8d8474');
            });
        } else {
            m.of('asphalt');
            // Streets go on past the edge; a low fence says how far you can go.
            for (let k = 0; k < Math.max(PX, PZ); k++) {
                [[k, 0, 'n', 0, -1], [k, PZ - 1, 's', 0, 1], [0, k, 'w', -1, 0], [PX - 1, k, 'e', 1, 0]].forEach(([x, y, side, dx, dy]) => {
                    if (!leaves(x, y, dx, dy)) return;
                    const L = 5200, cx = X + x * 640, cz = Z + y * 640;
                    if (side === 'n') m.flat(cx, Z - L, 640, L, -1, COLOR.r);
                    else if (side === 's') m.flat(cx, Z + SZ, 640, L, -1, COLOR.r);
                    else if (side === 'w') m.flat(X - L, cz, L, 640, -1, COLOR.r);
                    else m.flat(X + SX, cz, L, 640, -1, COLOR.r);
                });
            }
            m.of('wood');
            fence(m, X, Z, leaves, PX, PZ);
        }
        return m.done(id);
    }

    const cross = (road, x, y) => road(x, y) && [road(x, y - 1), road(x + 1, y), road(x, y + 1), road(x - 1, y)].filter(Boolean).length > 2;

    // Middle line, and a zebra where a street meets a crossing.
    function lines(m, x, z, [n, e, s, w], crossing) {
        const count = [n, e, s, w].filter(Boolean).length, y = -1.4;
        if (count > 2) return;
        if (n && s) {
            for (let i = 0; i < 4; i++) m.flat(x + 316, z + 40 + i * 160, 8, 80, y, LINE);
            if (crossing(0, -1)) for (let i = 0; i < 6; i++) m.flat(x + 100 + i * 78, z + 16, 44, 76, y - 0.4, LINE);
            if (crossing(0, 1)) for (let i = 0; i < 6; i++) m.flat(x + 100 + i * 78, z + 548, 44, 76, y - 0.4, LINE);
        } else if (e && w) {
            for (let i = 0; i < 4; i++) m.flat(x + 40 + i * 160, z + 316, 80, 8, y, LINE);
            if (crossing(-1, 0)) for (let i = 0; i < 6; i++) m.flat(x + 16, z + 100 + i * 78, 76, 44, y - 0.4, LINE);
            if (crossing(1, 0)) for (let i = 0; i < 6; i++) m.flat(x + 548, z + 100 + i * 78, 76, 44, y - 0.4, LINE);
        }
    }

    // Blades and flowers: three thin leaves each.
    function grass(m, i, j, x, z) {
        const r = h2(i, j, 2);
        if (r > 0.42) return;
        const cx = x + 14 + h2(i, j, 3) * 52, cz = z + 14 + h2(i, j, 4) * 52, tall = 13 + r * 34, green = [96 + r * 60, 158 + r * 50, 74];
        for (let k = 0; k < 3; k++) {
            const a = k * 2.1 + r * 9, dx = Math.cos(a) * 5, dz = Math.sin(a) * 5, lx = Math.sin(a) * 7, lz = Math.cos(a) * 7;
            const p = m.vertex(cx - dx, 0, cz - dz, 0, -1, 0, green, 0.8), q = m.vertex(cx + dx, 0, cz + dz, 0, -1, 0, green, 0.8), t = m.vertex(cx + lx, -tall, cz + lz, 0, -1, 0, green, 1.12);
            m.f.push([p, q, t]);
        }
        if (r < 0.07) {
            const c = [[255, 214, 92], [255, 255, 255], [240, 128, 160], [150, 130, 240]][Math.floor(h2(i, j, 9) * 4)];
            pebble(m, cx, cz, 7, c, -tall);
        }
    }

    function pebble(m, x, z, r, color, y = 0) {
        const c = AGBake.colorOf(color), top = m.vertex(x, y - r, z, 0, -1, 0, c, 1.05);
        const ring = [0, 1, 2, 3, 4].map((k) => m.vertex(x + Math.cos(k * 1.2566) * r, y, z + Math.sin(k * 1.2566) * r, Math.cos(k * 1.2566) * 0.7, -0.7, Math.sin(k * 1.2566) * 0.7, c, 0.85));
        ring.forEach((p, k) => m.f.push([top, p, ring[(k + 1) % 5]]));
    }

    function fence(m, X, Z, leaves, PX, PZ) {
        [[0, 0], [0, 1], [1, 0], [1, 1]].forEach(([up, end]) => {
            const plots = up ? PZ : PX, other = up ? PX : PZ, a = -EDGE, b = plots * 640 + EDGE, at = end ? other * 640 + EDGE : -EDGE, posts = Math.round((b - a) / 145), step = (b - a) / posts;
            for (let k = 0; k < posts; k++) {
                const from = a + k * step, mid = from + step / 2, n = Math.floor(mid / 640), edge = end ? other - 1 : 0;
                const open = n >= 0 && n < plots && (up ? leaves(edge, n, edge ? 1 : -1, 0) : leaves(n, edge, 0, edge ? 1 : -1));
                const put = (w, h, d, y, off, color) => {
                    const p = up ? [X + at, Z + from + off] : [X + from + off, Z + at];
                    m.part({ shape: 'round', w, h, d, r: 2 }, AGBake.place({ x: p[0], y: -y - h / 2, z: p[1] }, { y: up ? Math.PI / 2 : 0 }), color);
                };
                if (!open) put(12, 78, 12, 0, 0, '#8a6a4a');
                if (open) { if (k % 4 === 0) put(26, 2, 26, 0, 0, '#f0c040'); continue; }          // streets stay open for the cars
                put(142, 9, 6, 50, step / 2, '#a5825d'); put(142, 9, 6, 24, step / 2, '#a5825d');
            }
        });
    }

    /** What stands outside the fence: [{ assetId, pos, rot, scale, shade }]. Only for looks. */
    function neighbours(prop) {
        const [PX, PZ] = plotsOf(prop), [SX, SZ] = span(prop), list = [], { plots, around } = prop, X = prop.pos.x, Z = prop.pos.z, seed = MapZones.hash(plots.join('').length, plots[3].charCodeAt(2), plots[0].charCodeAt(1));
        const pick = {
            city: ['Bldg', 'Bldg', 'Bldg', 'Bldg', 'House', 'Tree'], hills: ['Pine', 'Tree', 'Pine', 'Birch', 'Tree', 'Boulder', 'House'],
            snow: ['Pine', 'Pine', 'Pine', 'Boulder', 'Pine', 'House'],
            desert: ['Cardon', 'Cactus', 'Boulder', 'Cardon', 'Agave', 'FanPalm', 'Rock'], sea: []
        }[around] || [];
        const put = (type, x, z, rot, grow = 1) => {
            const id = `${type}_1`, def = AGBake.definition(id);
            if (!def) return;
            const k = MapZones.sizeOf(id) * grow, r = MapZones.hash(Math.round(x), Math.round(z), 3);
            list.push({ assetId: id, pos: { x: X + x, y: 0, z: Z + z }, rot: { x: 0, y: rot, z: 0 }, scale: { x: k, y: k * (type === 'Bldg' ? 0.7 + r * 0.9 : 0.85 + r * 0.4), z: k }, shade: Math.floor(r * 4) });
        };
        if (!pick.length) {                                   // open water: a few islets
            for (let i = 0; i < 6; i++) {
                const a = i * 1.047 + seed * 3, d = 0.78 + MapZones.hash(i, 3, 1) * 0.35, x = SX / 2 + Math.sin(a) * d * SX, z = SZ / 2 + Math.cos(a) * d * SZ;
                put('Boulder', x, z, a, 2.2);
                put('Palm', x + 60, z - 20, a * 2, 1);
                put('Palm', x - 90, z + 40, a * 3, 0.8);
            }
            return list;
        }
        for (let ring = 1; ring <= 2; ring++) for (let j = -ring; j < PZ + ring; j++) for (let i = -ring; i < PX + ring; i++) {
            if (i > -ring && i < PX - 1 + ring && j > -ring && j < PZ - 1 + ring) continue;
            const inLine = (j >= 0 && j < PZ && plots[j][i < 0 ? 0 : PX - 1] === 'r') || (i >= 0 && i < PX && plots[j < 0 ? 0 : PZ - 1][i] === 'r');
            if (inLine) continue;
            const n = around === 'city' ? 1 : ring === 1 ? 2 : 1;
            for (let k = 0; k < n; k++) {
                const r = (q) => MapZones.hash(i + 20, j + 20, q + k * 11), type = pick[Math.floor(r(1) * pick.length)], away = 330 + (ring - 1) * 120, push = (v, n) => (v < 0 ? -away : v >= n ? away : 0);
                const jx = around === 'city' ? 0 : (r(2) - 0.5) * 420, jz = around === 'city' ? 0 : (r(3) - 0.5) * 420;
                put(type, i * 640 + 320 + push(i, PX) + jx, j * 640 + 320 + push(j, PZ) + jz, type === 'Bldg' || type === 'House' ? Math.floor(r(4) * 4) * Math.PI / 2 : r(4) * 6, type === 'Bldg' ? 1 : 0.9 + r(5) * 0.5);
            }
        }
        return list;
    }

    return { ground, neighbours, EDGE, plotsOf, span };
})();

if (typeof window !== 'undefined') window.AGTerrain = AGTerrain;
