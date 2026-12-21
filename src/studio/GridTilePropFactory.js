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

        // ── FLOOR ──────────────────────────────────────────────────────────────
        if (cell.type === 'floor') {
            // Cool slate floor with an inset top tile → reads as a paved plaza.
            const FLOOR_BASE = '#36435e';
            const FLOOR_TOP  = '#3f5074';
            prop.type        = 'Group';
            prop.assetId     = '__floor__';
            prop.emoji       = '🟦';
            prop.displayName = 'Floor';
            prop.color       = FLOOR_BASE;
            prop.rot         = { x: 0, y: 0, z: 0 };
            prop.scale       = { x: cell.w * 3.2, y: 0.16, z: cell.h * 3.2 };
            prop.metadata    = { noDNA: true };
            prop.children    = [
                {
                    id: `${cell.id}_mesh`, type: 'Cube',
                    pos: { x: 0, y: 0, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 },
                    color: FLOOR_BASE
                },
                // Inset paver — a slightly smaller, lighter slab on top for a
                // tiled, beveled look without extra geometry cost.
                {
                    id: `${cell.id}_top`, type: 'Cube',
                    pos: { x: 0, y: -6, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.94, y: 0.55, z: 0.94 },
                    color: FLOOR_TOP
                }
            ];
            prop.collision = {
                type: 'none',
                aabb: { offset: { x: 0, y: 0, z: 0 }, halfExtents: { x: (CELL_SIZE * cell.w) / 2, y: 5, z: (CELL_SIZE * cell.h) / 2 } }
            };

        // ── WALL ───────────────────────────────────────────────────────────────
        } else if (cell.type === 'wall') {
            const wallRotated    = ((cell.rot || 0) % 2 === 1);
            const WALL_THICK_SCALE = 0.22;
            const WALL_THICK_HALF  = 11;
            // Warm sandstone wall + a darker capstone band along the top, so the
            // golden key light makes walls glow against the cool floor.
            const WALL_BASE = '#b9a17e';
            const WALL_CAP  = '#7d6b50';
            prop.type        = 'Group';
            prop.assetId     = '__wall__';
            prop.emoji       = '🧱';
            prop.displayName = 'Wall';
            prop.color       = WALL_BASE;
            prop.scale       = { x: cell.w * 3.2, y: 5.5, z: WALL_THICK_SCALE };
            prop.metadata    = { noDNA: true };
            prop.children    = [
                {
                    id: `${cell.id}_mesh`, type: 'Cube',
                    pos: { x: 0, y: 0, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 },
                    color: WALL_BASE
                },
                // Capstone — thin darker band at the top edge of the wall.
                {
                    id: `${cell.id}_cap`, type: 'Cube',
                    pos: { x: 0, y: -27, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 1.04, y: 0.12, z: 1.5 },
                    color: WALL_CAP
                }
            ];
            prop.collision = {
                type: cell.collisionType || 'block',
                aabb: {
                    offset: { x: 0, y: 0, z: 0 },
                    halfExtents: wallRotated
                        ? { x: WALL_THICK_HALF, y: CELL_SIZE / 1.6, z: (CELL_SIZE * cell.w) / 2 }
                        : { x: (CELL_SIZE * cell.w) / 2, y: CELL_SIZE / 1.6, z: WALL_THICK_HALF }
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

            prop.rot.y = (cell.rot || 0) * (Math.PI / 2);
            prop.scale = { x: cell.w * 1.0, y: 1.0, z: cell.h * 1.0 };

            const colType = cell.collisionType || 'none';
            prop.collision = {
                type: colType,
                aabb: {
                    offset: { x: 0, y: 0, z: 0 },
                    halfExtents: {
                        x: (CELL_SIZE * cell.w) / 2,
                        y: CELL_SIZE / 2,
                        z: (CELL_SIZE * cell.h) / 2
                    }
                }
            };
        }

        return prop;
    }

    return { build };
})();

if (typeof window !== 'undefined') window.GridTilePropFactory = GridTilePropFactory;
