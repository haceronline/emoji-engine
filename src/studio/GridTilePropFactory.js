// src/studio/GridTilePropFactory.js
// Pure cell → 3D-prop converter used by GridEditor.syncToGame().
// No DOM, no game state — only a data transform.

const GridTilePropFactory = (() => {

    function _findCustomDoorAsset(assets) {
        for (const id of Object.keys(assets)) {
            if (id.toLowerCase().includes('door')) return assets[id];
        }
        return null;
    }

    /**
     * Convert a single grid cell into a 3D prop descriptor.
     * @param {object} cell   — GridEditor cell { id, type, x, y, w, h, rot, collisionType }
     * @param {object} assets — map of assetId → AssetRegistry entry
     * @param {object} opts   — { OFFSET_X, OFFSET_Z, CELL_SIZE, mode }
     * @returns {object|null} prop descriptor, or null if asset is missing
     */
    function build(cell, assets, opts = {}) {
        const OFFSET_X  = opts.OFFSET_X  !== undefined ? opts.OFFSET_X  : -1280;
        const OFFSET_Z  = opts.OFFSET_Z  !== undefined ? opts.OFFSET_Z  : -1280;
        const CELL_SIZE = opts.CELL_SIZE !== undefined ? opts.CELL_SIZE : 160;
        const mode      = opts.mode || 'WALKER';

        const prop = {
            id:    cell.id,
            type:  cell.type,
            pos: {
                x: OFFSET_X + (cell.x * CELL_SIZE) + (cell.w * CELL_SIZE / 2),
                y: 0,
                z: OFFSET_Z + (cell.y * CELL_SIZE) + (cell.h * CELL_SIZE / 2)
            },
            rot:   { x: 0, y: (cell.rot || 0) * (Math.PI / 2), z: 0 },
            scale: { x: cell.w, y: 1, z: cell.h },
            color: '#CCCCCC'
        };

        // Contract validation (no-op when DataModel / AGContracts are absent)
        if (typeof DataModel !== 'undefined' && typeof AGContracts !== 'undefined') {
            const mapInstance = DataModel.createMapInstance({
                assetId:   cell.type,
                mode,
                transform: { position: prop.pos, rotation: prop.rot, scale: prop.scale }
            });
            AGContracts.assertMapInstance(mapInstance, 'GridTilePropFactory.build');
        }

        // ── GROUND ─────────────────────────────────────────────────────────────
        if (GridAuthoringCatalog.GROUNDS[cell.type]) {
            const W = cell.w * CELL_SIZE, D = cell.h * CELL_SIZE;
            const top = GridAuthoringCatalog.GROUNDS[cell.type];
            const water = cell.type === 'water';
            const slab = (color, w, d, h, y, x = 0, z = 0) => ({
                id: `${cell.id}_${prop.children.length}`, type: 'Shape', params: { shape: 'round', w, h, d, r: 0.5 },
                pos: { x, y, z }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 }, color
            });
            prop.type        = 'Group';
            prop.assetId     = '__floor__';
            prop.emoji       = '🟦';
            prop.displayName = 'Floor';
            prop.color       = top;
            prop.rot         = { x: 0, y: 0, z: 0 };
            prop.scale       = { x: 1, y: 1, z: 1 };
            prop.metadata    = { noDNA: true };
            prop.children    = [];
            prop.children.push(slab(top, W, D, 5, water ? 1 : -0.5));
            // Joints between slabs, or boards
            if (cell.type === 'floor') {
                for (let i = 1; i < cell.w * 2; i++) prop.children.push(slab('#6a7282', 2.5, D, 1, -3, i * CELL_SIZE / 2 - W / 2));
                for (let i = 1; i < cell.h * 2; i++) prop.children.push(slab('#6a7282', W, 2.5, 1, -3, 0, i * CELL_SIZE / 2 - D / 2));
            } else if (cell.type === 'wood') {
                for (let i = 0; i < cell.h * 4; i++) prop.children.push(slab('#916741', W, 2, 1, -3, 0, i * CELL_SIZE / 4 - D / 2 + 20));
            }
            (cell.dashes || []).forEach(([x, z, along]) => prop.children.push(slab('#d9d3bd', along ? 50 : 5, along ? 5 : 50, 1, -3, x * CELL_SIZE - W / 2 + 80, z * CELL_SIZE - D / 2 + 80)));
            prop.collision = {
                type: water ? 'block' : 'none',
                aabb: { offset: { x: 0, y: 0, z: 0 }, halfExtents: { x: W / 2, y: 3, z: D / 2 } }
            };

        // ── WALL ───────────────────────────────────────────────────────────────
        } else if (cell.type === 'wall') {
            // `from`/`to` are set by buildAll() so that corners and ends meet.
            const upright = (cell.rot || 0) % 2 === 1;
            const from = cell.from !== undefined ? cell.from : -80, to = cell.to !== undefined ? cell.to : 80;
            const long = (to - from) + (cell.w - 1) * CELL_SIZE, mid = (from + to) / 2;
            const block = (n, color, w, h, d, y) => ({
                id: `${cell.id}_${n}`, type: 'Shape', params: { shape: 'round', w, h, d, r: 2 },
                pos: { x: 0, y: -y - h / 2, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 }, color
            });
            prop.type        = 'Group';
            prop.assetId     = '__wall__';
            prop.emoji       = '🧱';
            prop.displayName = 'Wall';
            prop.color       = '#dccfb6';
            prop.rot         = { x: 0, y: upright ? Math.PI / 2 : 0, z: 0 };
            prop.scale       = { x: 1, y: 1, z: 1 };
            if (upright) prop.pos.z += mid; else prop.pos.x += mid;
            prop.metadata    = { noDNA: true };
            prop.children    = [block('mesh', '#dccfb6', long, 132, 22, 0), block('cap', '#a08c6d', long + 6, 9, 30, 130), block('foot', '#b7a786', long + 2, 12, 26, 0)];
            prop.collision = {
                type: cell.collisionType || 'block',
                aabb: {
                    offset: { x: 0, y: 0, z: 0 },
                    halfExtents: upright ? { x: 13, y: 100, z: long / 2 } : { x: long / 2, y: 100, z: 13 }
                }
            };

        // ── SPAWN ──────────────────────────────────────────────────────────────
        } else if (cell.type === 'spawn') {
            prop.type        = 'Spawn';
            prop.assetId     = '__spawn__';
            prop.emoji       = '🚩';
            prop.displayName = 'Spawn';
            prop.metadata    = { role: 'player_spawn', noDNA: true };
            prop.scale       = { x: 1, y: 1, z: 1 };
            prop.color       = '#2f8fff';
            prop.children    = [{
                id: `${cell.id}_mesh`, type: 'Cylinder',
                pos: { x: 0, y: -25, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.35, y: 1.1, z: 0.35 },
                color: '#2f8fff'
            }];
            prop.collision = {
                type: 'none',
                aabb: { offset: { x: 0, y: 0, z: 0 }, halfExtents: { x: 35, y: 35, z: 35 } }
            };

        // ── OBJECTIVE ──────────────────────────────────────────────────────────
        } else if (cell.type === 'objective') {
            prop.type        = 'Objective';
            prop.assetId     = '__objective__';
            prop.emoji       = '⎈';
            prop.displayName = 'Objective';
            prop.metadata    = { objectiveId: `obj_${cell.x}_${cell.y}`, completed: false, noDNA: true };
            prop.scale       = { x: 1, y: 1, z: 1 };
            prop.color       = '#00f3ff';
            prop.collision   = {
                type: cell.collisionType || 'trigger',
                aabb: { offset: { x: 0, y: 0, z: 0 }, halfExtents: { x: 45, y: 45, z: 45 } }
            };

        // ── COLLECTIBLE ────────────────────────────────────────────────────────
        } else if (cell.type === 'collectible') {
            prop.type        = 'Collectible';
            prop.assetId     = '__collectible__';
            prop.emoji       = '💎';
            prop.displayName = 'Collectible';
            prop.metadata    = { role: 'collectible', collectibleId: `gem_${cell.x}_${cell.y}`, collected: false, noDNA: true };
            prop.scale       = { x: 1, y: 1, z: 1 };
            prop.color       = '#ffd24a';
            prop.collision   = {
                type: cell.collisionType || 'trigger',
                aabb: { offset: { x: 0, y: 0, z: 0 }, halfExtents: { x: 40, y: 40, z: 40 } }
            };

        // ── NPC ──────────────────────────────────────────────────────────────
        } else if (cell.type === 'npc') {
            prop.type        = 'NPC';
            prop.assetId     = '__npc__';
            prop.emoji       = '🧑';
            prop.displayName = 'NPC';
            prop.metadata    = { role: 'npc', npcId: `npc_${cell.x}_${cell.y}`, noDNA: true };
            prop.scale       = { x: 1, y: 1, z: 1 };
            prop.color       = '#e2b06a';
            prop.collision   = {
                type: 'none',
                aabb: { offset: { x: 0, y: 0, z: 0 }, halfExtents: { x: 30, y: 50, z: 30 } }
            };

        // ── INTERIOR DOOR ──────────────────────────────────────────────────────
        } else if (cell.type === 'interior_door') {
            prop.type        = 'InteriorDoor';
            prop.assetId     = '__interior_door__';
            prop.emoji       = '🚪';
            prop.displayName = 'InteriorDoor';
            prop.metadata    = { target: `interior_${cell.x}_${cell.y}`, role: 'interior_door', noDNA: true };
            prop.collision   = {
                type: cell.collisionType || 'trigger',
                aabb: { offset: { x: 0, y: 0, z: 0 }, halfExtents: { x: 65, y: 110, z: 35 } }
            };

            const customDoor = _findCustomDoorAsset(assets);
            if (customDoor && customDoor.model) {
                prop.scale    = customDoor.model.scale    || { x: 1, y: 1, z: 1 };
                prop.color    = customDoor.model.color    || '#5c6c82';
                prop.children = JSON.parse(JSON.stringify(customDoor.model.children || []));
            } else {
                prop.scale    = { x: 1, y: 1, z: 1 };
                prop.color    = '#5c6c82';
                prop.children = [
                    {
                        id: `${cell.id}_frame`, type: 'Cube',
                        pos: { x: 0, y: -75, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 2.2, y: 4.0, z: 0.28 },
                        color: '#4a5668'
                    },
                    {
                        id: `${cell.id}_panel`, type: 'Cube',
                        pos: { x: 0, y: -72, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 1.9, y: 3.6, z: 0.18 },
                        color: '#5c6c82'
                    }
                ];
            }

        // ── CUSTOM ASSET ───────────────────────────────────────────────────────
        } else {
            const asset = assets[cell.type];
            if (!asset) return null;

            prop.type        = 'Group';
            prop.children    = JSON.parse(JSON.stringify(asset.model.children || []));
            prop.emoji       = asset.emoji       || '📦';
            prop.displayName = asset.name        || asset.id;
            prop.assetId     = asset.id;
            if (asset.model.color) prop.color = asset.model.color;

            // Bigger footprint, bigger model; never wider than its squares.
            const size = AGShapes.size(asset.model);
            const turned = (cell.rot || 0) % 2 === 1;
            const wide = turned ? size.d : size.w, deep = turned ? size.w : size.d;
            const k = Math.min(Math.min(cell.w, cell.h) * 1.15, (CELL_SIZE * cell.w + 6) / (wide || 1), (CELL_SIZE * cell.h + 6) / (deep || 1));
            const fit = cell.w === 1 && cell.h === 1 ? Math.min(1, k) : k;
            const base = asset.model.scale || { x: 1, y: 1, z: 1 };
            prop.rot.y = (cell.rot || 0) * (Math.PI / 2);
            prop.scale = { x: fit * (base.x || 1), y: fit * (base.y || 1), z: fit * (base.z || 1) };
            // Only plants and rocks vary in turn and size; a railing must line up.
            const cat = (asset.tags || []).includes('cat:nature');
            if (!cat) prop.metadata = { noDNA: true };

            // A tree stops you at its trunk, not at its leaves.
            const name = String(asset.id).split('_')[0];
            const slim = { Tree: 18, Pine: 26, Birch: 14, Palm: 16, StreetLamp: 14, Sign: 10, TrafficLight: 14, FloorLamp: 16, Cactus: 26 }[name];
            prop.collision = {
                type: cell.collisionType || 'none',
                thin: !!slim || size.h * fit < 130 || Math.min(wide, deep) * fit < 60,   // the camera ignores it
                aabb: {
                    offset: { x: 0, y: 0, z: 0 },
                    halfExtents: { x: slim || Math.max(8, wide * fit / 2 - 4), y: size.h * fit, z: slim || Math.max(8, deep * fit / 2 - 4) }
                }
            };
        }

        return prop;
    }

    /**
     * Convert every cell of a map. Knows the neighbours, so walls join at the
     * corners, roads get their dashes and equal ground becomes one big slab.
     */
    function buildAll(cells, assets, opts = {}) {
        const GROUNDS = GridAuthoringCatalog.GROUNDS;
        const at = {}, ground = {}, props = [];
        cells.forEach((c) => {
            for (let y = c.y; y < c.y + c.h; y++) for (let x = c.x; x < c.x + c.w; x++) {
                at[`${x}_${y}`] = c.type;
                const g = GROUNDS[c.type] ? c.type : c.ground;
                if (g) ground[`${x}_${y}`] = g;
            }
        });
        const push = (cell) => { const p = build(cell, assets, opts); if (p) props.push(p); };

        // Ground: grow each rectangle right, then down.
        const taken = new Set();
        const keys = Object.keys(ground).map((k) => k.split('_').map(Number)).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
        keys.forEach(([x, y]) => {
            if (taken.has(`${x}_${y}`)) return;
            const type = ground[`${x}_${y}`];
            const same = (i, j) => ground[`${i}_${j}`] === type && !taken.has(`${i}_${j}`) && (type !== 'water' || solidWater(i, j) === solidWater(x, y));
            let w = 1, h = 1;
            while (same(x + w, y)) w++;
            while (Array.from({ length: w }, (_, i) => same(x + i, y + h)).every(Boolean)) h++;
            const dashes = [];
            for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
                taken.add(`${x + i}_${y + j}`);
                if (type !== 'road') continue;
                const r = (dx, dy) => ground[`${x + i + dx}_${y + j + dy}`] === 'road';
                const across = r(-1, 0) || r(1, 0), along = r(0, -1) || r(0, 1);
                if (across !== along) dashes.push([i, j, across]);
            }
            const p = build({ id: `ground_${x}_${y}`, type, x, y, w, h, rot: 0, dashes }, assets, opts);
            if (type === 'water' && !solidWater(x, y)) p.collision.type = 'none';   // under a bridge
            props.push(p);
        });
        function solidWater(x, y) { return at[`${x}_${y}`] === 'water'; }

        cells.forEach((c) => {
            if (GROUNDS[c.type]) return;
            if (c.type !== 'wall' || c.w > 1 || c.h > 1) { push(c); return; }
            const wall = (dx, dy) => ['wall', 'interior_door'].includes(at[`${c.x + dx}_${c.y + dy}`]);
            const W = wall(-1, 0), E = wall(1, 0), N = wall(0, -1), S = wall(0, 1);
            const flat = W || E || (!N && !S && (c.rot || 0) % 2 === 0), up = N || S || (!W && !E && (c.rot || 0) % 2 === 1);
            const both = flat && up;
            if (flat) push({ ...c, rot: 0, from: both && !W ? -11 : -80, to: both && !E ? 11 : 80 });
            if (up) push({ ...c, id: both ? `${c.id}_v` : c.id, rot: 1, from: both && !N ? -11 : -80, to: both && !S ? 11 : 80 });
        });
        return props;
    }

    return { build, buildAll };
})();

if (typeof window !== 'undefined') window.GridTilePropFactory = GridTilePropFactory;
