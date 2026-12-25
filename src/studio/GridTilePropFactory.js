// src/studio/GridTilePropFactory.js
// Turns the cells of a map into the props a world is made of. No DOM, no game
// state: used by MAP while you edit and by PLAY when it loads a map.
//
// A cell covers whole plots (640 units). A ground cell may hold `sub`: things
// placed on the 8×8 tiles of that plot (80 units each). See MapZones.js.
//
// The ground is one prop, `__ground__`, with the kind of every tile as text.
// Models only carry their `assetId`: the mesh comes from the registry.

const GridTilePropFactory = (() => {
    const CODE = { floor: '.', grass: ',', sand: ':', wood: 'w', road: 'r', water: '~' };
    const flat = () => ({ x: 0, y: 0, z: 0 }), one = () => ({ x: 1, y: 1, z: 1 });
    const collision = (type, x, y, z, extra) => ({ type, aabb: { offset: flat(), halfExtents: { x, y, z } }, ...extra });

    function doorModel(id) {
        const cube = (n, y, sx, sy, sz, color) => ({ id: `${id}_${n}`, type: 'Cube', pos: { x: 0, y, z: 0 }, rot: flat(), scale: { x: sx, y: sy, z: sz }, color });
        return [cube('frame', -110, 2.8, 4.4, 0.5, '#4a5668'), cube('panel', -104, 2.3, 4.1, 0.6, '#c9a06a')];
    }

    /** One thing of the map at a point of the world. Returns null for a model that no longer exists. */
    function thing(cell, x, z, assets) {
        const at = `${Math.round(x)}_${Math.round(z)}`;
        const prop = { id: cell.id || `p_${at}`, type: cell.type, pos: { x, y: 0, z }, rot: { x: 0, y: (cell.rot || 0) * Math.PI / 2, z: 0 }, scale: one(), color: '#cccccc', metadata: { noDNA: true } };

        if (cell.type === 'spawn') return Object.assign(prop, {
            type: 'Spawn', assetId: '__spawn__', emoji: '🚩', displayName: 'Spawn', color: '#2f8fff', metadata: { role: 'player_spawn', noDNA: true },
            children: [{ id: `${prop.id}_mesh`, type: 'Cylinder', pos: { x: 0, y: -60, z: 0 }, rot: flat(), scale: { x: 1.2, y: 2.4, z: 1.2 }, color: '#2f8fff' }], collision: collision('none', 35, 35, 35)
        });
        if (cell.type === 'objective') return Object.assign(prop, {
            type: 'Objective', assetId: '__objective__', emoji: '⎈', displayName: 'Objective', color: '#00f3ff',
            metadata: { objectiveId: `obj_${at}`, completed: false, noDNA: true }, collision: collision(cell.collisionType || 'trigger', 45, 45, 45)
        });
        if (cell.type === 'collectible') return Object.assign(prop, {
            type: 'Collectible', assetId: '__collectible__', emoji: '💎', displayName: 'Collectible', color: '#ffd24a',
            metadata: { role: 'collectible', collectibleId: `gem_${at}`, collected: false, noDNA: true }, collision: collision(cell.collisionType || 'trigger', 40, 40, 40)
        });
        if (cell.type === 'npc') return Object.assign(prop, {
            type: 'NPC', assetId: '__npc__', emoji: '🧑', displayName: 'NPC', color: '#e2b06a', metadata: { role: 'npc', npcId: `npc_${at}`, noDNA: true }, collision: collision('none', 30, 50, 30)
        });
        if (cell.type === 'interior_door') return Object.assign(prop, {
            type: 'InteriorDoor', assetId: '__interior_door__', emoji: '🚪', displayName: 'InteriorDoor', color: '#5c6c82',
            metadata: { target: `interior_${at}`, role: 'interior_door', noDNA: true }, children: doorModel(prop.id), collision: collision(cell.collisionType || 'trigger', 75, 110, 45)
        });

        const asset = assets[cell.type];
        if (!asset) return null;
        const size = MapZones.measure(asset.id, asset.model), name = MapZones.nameOf(asset.id), base = asset.model.scale || one();
        const turned = (cell.rot || 0) % 2 === 1, wide = turned ? size.d : size.w, deep = turned ? size.w : size.d;
        const wild = (asset.tags || []).includes('cat:nature');
        const seed = MapZones.hash(Math.round(x), Math.round(z), 7);
        const tall = name === 'Bldg' ? 0.8 + seed * 0.55 : 1;            // no two towers alike
        const jitter = wild ? 0.88 + seed * 0.24 : 1, k = size.k * jitter, slim = MapZones.SLIM[name];
        if (wild) prop.rot.y += (seed - 0.5) * 0.5;
        // What you see is what you touch: the box follows the turned, scaled model.
        const c = Math.abs(Math.cos(prop.rot.y)), s = Math.abs(Math.sin(prop.rot.y)), hw = size.w * jitter / 2, hd = size.d * jitter / 2;
        const inset = wild ? 0.8 : 0.96;                                  // round things have no corners
        return Object.assign(prop, {
            type: 'Group', assetId: asset.id, emoji: asset.emoji || '📦', displayName: asset.name || asset.id, color: asset.model.color || prop.color,
            scale: { x: k * (base.x || 1), y: k * tall * (base.y || 1), z: k * (base.z || 1) }, shade: Math.floor(seed * 4),
            collision: collision(cell.collisionType || GridAuthoringCatalog.defaultCollisionType(cell.type),
                slim || Math.max(8, (hw * c + hd * s) * inset), size.h * jitter * tall, slim || Math.max(8, (hw * s + hd * c) * inset),
                { thin: !!slim || size.h < 200 || Math.min(wide, deep) < 70 })          // the camera looks over these
        });
    }

    /** One straight piece of wall. Pieces are made long enough to meet at the corners. */
    function wall(id, x, z, from, to, upright, thick, high, type) {
        const long = to - from, mid = (from + to) / 2;
        const block = (n, color, w, h, d, y) => ({ id: `${id}_${n}`, type: 'Shape', params: { shape: 'round', w, h, d, r: 2 }, pos: { x: 0, y: -y - h / 2, z: 0 }, rot: flat(), scale: one(), color });
        return {
            id, type: 'Group', assetId: '__wall__', emoji: '🧱', displayName: 'Wall', color: '#dccfb6',
            pos: { x: x + (upright ? 0 : mid), y: 0, z: z + (upright ? mid : 0) }, rot: { x: 0, y: upright ? Math.PI / 2 : 0, z: 0 }, scale: one(), metadata: { noDNA: true },
            children: [block('mesh', '#dccfb6', long, high - 12, thick, 0), block('cap', '#a08c6d', long + 6, 14, thick + 10, high - 14), block('foot', '#b7a786', long + 2, 18, thick + 6, 0)],
            collision: collision(type || 'block', upright ? thick / 2 : long / 2, high, upright ? long / 2 : thick / 2)
        };
    }

    /**
     * Every prop of a map.
     * @param {Array}  cells  { id, type, x, y, w, h, rot, ground, collisionType, sub }
     * @param {object} assets assetId → AssetRegistry entry
     * @param {object} opts   { OFFSET_X, OFFSET_Z, mode, around }
     */
    function buildAll(cells, assets, opts = {}) {
        const { TILE, SIDE, PLOT, HALF } = MapZones, GROUNDS = GridAuthoringCatalog.GROUNDS;
        const X0 = opts.OFFSET_X !== undefined ? opts.OFFSET_X : -HALF, Z0 = opts.OFFSET_Z !== undefined ? opts.OFFSET_Z : -HALF;
        // As big as its drawing, and never less than 8×8 plots.
        const reach = (at, size) => Math.max(SIDE, ...cells.map((c) => c[at] + (c[size] || 1))), W = opts.wide || reach('x', 'w'), H = opts.deep || reach('y', 'h'), NX = W * SIDE, NZ = H * SIDE;
        const tiles = Array.from({ length: NZ }, () => new Array(NX).fill(' ')), plots = Array.from({ length: H }, () => new Array(W).fill(' '));
        const props = [], walls = { big: new Map(), small: new Map() }, dry = new Set();
        const paint = (kind, x, y, w, h) => {
            if (!CODE[kind]) return;
            for (let j = Math.max(0, y); j < Math.min(NZ, y + h); j++) for (let i = Math.max(0, x); i < Math.min(NX, x + w); i++) tiles[j][i] = CODE[kind];
        };
        const add = (cell, tx, ty, w, h) => {                     // tx, ty, w, h in tiles of the world
            const p = thing(cell, X0 + (tx + w / 2) * TILE, Z0 + (ty + h / 2) * TILE, assets);
            if (!p) return;
            props.push(p);
            if (/^(Bridge|Pallet|Ramp)_/.test(cell.type)) for (let j = ty; j < ty + h; j++) for (let i = tx; i < tx + w; i++) dry.add(`${i}_${j}`);
        };

        cells.forEach((cell) => {
            const c = { w: 1, h: 1, ...cell }, ground = GROUNDS[c.type] ? c.type : c.ground, tx = c.x * SIDE, ty = c.y * SIDE;
            if (typeof DataModel !== 'undefined' && typeof AGContracts !== 'undefined') {
                AGContracts.assertMapInstance(DataModel.createMapInstance({ assetId: c.type, mode: opts.mode || 'WALKER',
                    transform: { position: { x: X0 + c.x * PLOT, y: 0, z: Z0 + c.y * PLOT }, rotation: flat(), scale: one() } }), 'GridTilePropFactory.buildAll');
            }
            for (let j = c.y; j < Math.min(H, c.y + c.h); j++) for (let i = c.x; i < Math.min(W, c.x + c.w); i++) plots[j][i] = CODE[ground] || ' ';
            paint(ground, tx, ty, c.w * SIDE, c.h * SIDE);
            (c.sub || []).forEach((s) => { if (GROUNDS[s.type] || s.ground) paint(GROUNDS[s.type] ? s.type : s.ground, tx + s.x, ty + s.y, s.w || 1, s.h || 1); });
            (c.sub || []).forEach((s) => {
                if (GROUNDS[s.type]) return;
                if (s.type === 'wall') walls.small.set(`${tx + s.x}_${ty + s.y}`, s);
                else add(s, tx + s.x, ty + s.y, s.w || 1, s.h || 1);
            });
            if (GROUNDS[c.type]) return;
            if (c.type === 'wall') for (let j = c.y; j < c.y + c.h; j++) for (let i = c.x; i < c.x + c.w; i++) walls.big.set(`${i}_${j}`, c);
            else add(c, tx, ty, c.w * SIDE, c.h * SIDE);
        });

        const doors = new Set(cells.filter((c) => c.type === 'interior_door').map((c) => `${c.x}_${c.y}`));
        [[walls.big, PLOT, 46, 280], [walls.small, TILE, 26, 240]].forEach(([set, step, thick, high]) => set.forEach((c, key) => {
            const [i, j] = key.split('_').map(Number), near = (a, b) => set.has(`${i + a}_${j + b}`) || (step === PLOT && doors.has(`${i + a}_${j + b}`));
            const W = near(-1, 0), E = near(1, 0), U = near(0, -1), D = near(0, 1), turned = (c.rot || 0) % 2 === 1;
            const across = W || E || (!U && !D && !turned), up = U || D || (!W && !E && turned), both = across && up;
            const x = X0 + (i + 0.5) * step, z = Z0 + (j + 0.5) * step, id = c.w > 1 || c.h > 1 || !c.id ? `wall_${step}_${key}` : c.id;
            const reach = (joined) => (both && !joined ? thick / 2 : step / 2);
            if (across) props.push(wall(id, x, z, -reach(W), reach(E), false, thick, high, c.collisionType));
            if (up) props.push(wall(both ? `${id}_v` : id, x, z, -reach(U), reach(D), true, thick, high, c.collisionType));
        }));

        // Water is solid, except under a bridge. As few boxes as possible.
        const taken = new Set(), wet = (i, j) => i < NX && j < NZ && tiles[j][i] === '~' && !dry.has(`${i}_${j}`) && !taken.has(`${i}_${j}`);
        for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
            if (!wet(i, j)) continue;
            let w = 1, h = 1;
            while (wet(i + w, j)) w++;
            while (Array.from({ length: w }, (_, n) => wet(i + n, j + h)).every(Boolean)) h++;
            for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) taken.add(`${i + a}_${j + b}`);
            props.push({
                id: `water_${i}_${j}`, type: 'Group', assetId: '__water__', pos: { x: X0 + (i + w / 2) * TILE, y: 0, z: Z0 + (j + h / 2) * TILE }, rot: flat(), scale: one(), metadata: { noDNA: true },
                collision: collision('block', w * TILE / 2, 3, h * TILE / 2, { thin: true })
            });
        }

        if (cells.length) props.unshift({
            id: 'ground', type: 'Group', assetId: '__ground__', displayName: 'Ground', pos: { x: X0, y: 0, z: Z0 }, rot: flat(), scale: one(), metadata: { noDNA: true },
            tiles: tiles.map((r) => r.join('')), plots: plots.map((r) => r.join('')), around: opts.around || surroundings(plots, cells), collision: collision('none', 1, 1, 1)
        });
        return props;
    }

    // ── What was changed by hand, on top of the drawing ─────────────────────
    // `live` is { things: [...] }. Each one is a thing of the drawing by its `home`
    // (what it is and where the drawing puts it) or a new one, with an id that starts
    // with live_. `gone` takes it away. See docs/GAME_SPEC.md.
    const KIND = { __collectible__: 'collectible', __objective__: 'objective', __npc__: 'npc', __spawn__: 'spawn' };
    const homeOf = (o) => `${o.assetId}@${Math.round(o.pos.x)}_${Math.round(o.pos.z)}`;

    /** One new thing, by asset id or by kind (collectible, objective, npc). */
    function single(asset, id, assets) {
        const p = thing({ type: KIND[asset] || asset, id, collisionType: GridAuthoringCatalog.defaultCollisionType(KIND[asset] || asset) }, 0, 0, assets), m = p && p.metadata;
        if (m) ['collectibleId', 'objectiveId', 'npcId'].forEach((k) => { if (m[k]) m[k] = id; });
        return p;
    }

    /** Where it is and how it looks. */
    function wear(o, s) {
        o.pos.x = s.x; o.pos.z = s.z;
        if (s.turn !== undefined) o.rot.y = s.turn;
        if (s.scale) Object.assign(o.scale, s.scale);
        if (s.shade !== undefined) o.shade = s.shade;
        if (s.half) Object.assign(o.collision.aabb.halfExtents, s.half);
        return o;
    }

    function dress(props, live, assets) {
        const seen = {}, byHome = {};
        props.forEach((o) => { if (o.assetId === '__ground__') return; const h = homeOf(o), n = seen[h] = (seen[h] || 0) + 1; o.home = n > 1 ? `${h}#${n}` : h; byHome[o.home] = o; });
        const gone = new Set(), fresh = [];
        ((live && live.things) || []).forEach((t) => {
            const old = byHome[t.id];
            if (t.gone) { if (old) gone.add(old); return; }
            if (old) { wear(old, t); return; }
            const o = /^live_/.test(t.id) && single(t.asset, t.id, assets);          // a thing whose drawing is gone goes with it
            if (o) fresh.push(wear(o, t));
        });
        return props.filter((o) => !gone.has(o)).concat(fresh);
    }

    // What the horizon looks like, from what the map is made of.
    function surroundings(plots, cells) {
        const count = {};
        plots.forEach((row, y) => row.forEach((c, x) => { if (x % 7 === 0 || y % 7 === 0) count[c] = (count[c] || 0) + 1; }));
        const zones = cells.map((c) => c.zone || '');
        if ((count['~'] || 0) > 6) return 'sea';
        if ((count[':'] || 0) > 12) return 'desert';
        if (zones.filter((z) => z === 'tower' || z === 'shops').length > 5) return 'city';
        return 'hills';
    }

    return { buildAll, wall, single, wear, dress, homeOf };
})();

if (typeof window !== 'undefined') window.GridTilePropFactory = GridTilePropFactory;
