// src/studio/PrefabLibrary.js
// ─────────────────────────────────────────────────────────────────────────────
//  All procedural prefab recipes for the Modeller.
//
//  Each recipe(u) receives the human-scale factor and returns:
//    { color: String, children: Array, pos?: {x,y,z} }
//
//  Usage:
//    PrefabLibrary.spawn('Tree', modeller);   // creates + selects in scene
//    PrefabLibrary.types();                   // → list of type names
//
//  Separation from Modeller.js keeps generators out of the core editor loop
//  and lets Modeller stay under the 800-LOC style budget.
// ─────────────────────────────────────────────────────────────────────────────

const PrefabLibrary = (() => {

    // ─────────────────────────────────────────────────────────────────
    //  Shared scale factor (mirrors Modeller._getHumanScale)
    // ─────────────────────────────────────────────────────────────────
    const humanScale = () => {
        if (typeof CONFIG !== 'undefined' && CONFIG.anatomy) {
            const a = CONFIG.anatomy;
            const h = (a.thighLength || 80) + (a.shinLength || 90) +
                      (a.bellyHeight || 50) + (a.chestHeight || 50) +
                      (a.neckHeight || 30) + ((a.headRadius || 30) * 2);
            return Math.max(0.7, Math.min(1.6, h / 340));
        }
        return 1;
    };

    // ─────────────────────────────────────────────────────────────────
    //  ARCHITECTURE / STRUCTURAL
    // ─────────────────────────────────────────────────────────────────

    const recipeRamp = (u) => ({
        color: '#777777',
        children: [
            { type: 'Cube', id: 'Base',
              pos: { x: 0, y: -32 * u, z: 0 },
              rot: { x: -0.42, y: 0, z: 0 },
              scale: { x: 3.2 * u, y: 0.45 * u, z: 6.2 * u },
              color: '#666666' }
        ]
    });

    const recipeCone = (u) => ({
        color: '#ff8800',
        children: [
            { type: 'Cylinder', id: 'Base',
              pos: { x: 0, y: -12 * u, z: 0 }, rot: { x: 0, y: 0, z: 0 },
              scale: { x: 1.35 * u, y: 0.5 * u, z: 1.35 * u }, color: '#ff7700' },
            { type: 'Cylinder', id: 'Top',
              pos: { x: 0, y: -36 * u, z: 0 }, rot: { x: Math.PI, y: 0, z: 0 },
              scale: { x: 0.7 * u, y: 1.2 * u, z: 0.7 * u }, color: '#ffb000',
              params: { detailX: 12, detailY: 1 } }
        ]
    });

    const recipeHouse = (u) => {
        const w = 180 * u, h = 125 * u, d = 180 * u;
        const sx = w / 50, sy = h / 50, sz = d / 50;
        return {
            color: '#eec',
            children: [
                { type: 'Cube',     id: 'Base', pos: { x: 0, y: -h / 2, z: 0 },      rot: { x: 0, y: 0, z: 0 },                scale: { x: sx, y: sy, z: sz },               color: '#eec' },
                { type: 'Cylinder', id: 'Roof', pos: { x: 0, y: -(h + 24 * u), z: 0 }, rot: { x: Math.PI, y: Math.PI / 4, z: 0 }, scale: { x: sx * 1.05, y: 0.62, z: sz * 1.05 }, color: '#a52',
                  params: { detailX: 4, detailY: 1 } },
                { type: 'Cube', id: 'Door', pos: { x: 0, y: -(h * 0.34), z: d / 2 + 2 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.8 * u, y: 1.1 * u, z: 0.12 * u }, color: '#642' }
            ]
        };
    };

    const recipeTemple = (u) => {
        const colH = 150 * u, dist = 92 * u;
        const addCol = (x, z) => ({ type: 'Cylinder', id: `Col_${x}_${z}`,
            pos: { x, y: -20 - colH / 2, z }, rot: { x: 0, y: 0, z: 0 },
            scale: { x: 0.2, y: colH / 50, z: 0.2 }, color: '#eee' });
        return {
            color: '#ccc',
            children: [
                { type: 'Cube', id: 'Step1',   pos: { x: 0, y: -10 * u, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 4.2 * u, y: 0.28 * u, z: 4.2 * u }, color: '#ccc' },
                { type: 'Cube', id: 'Step2',   pos: { x: 0, y: -28 * u, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 3.5 * u, y: 0.24 * u, z: 3.5 * u }, color: '#ddd' },
                addCol( dist,  dist), addCol(-dist,  dist),
                addCol( dist, -dist), addCol(-dist, -dist),
                { type: 'Cube', id: 'Ceiling', pos: { x: 0, y: -20 - colH, z: 0 },        rot: { x: 0, y: 0, z: 0 }, scale: { x: 3.6 * u, y: 0.24 * u, z: 3.6 * u }, color: '#ddd' },
                { type: 'Cube', id: 'Pediment',pos: { x: 0, y: -20 - colH - 18 * u, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 3.2 * u, y: 0.5 * u, z: 3.2 * u },  color: '#ccc' }
            ]
        };
    };

    // ─────────────────────────────────────────────────────────────────
    //  NATURE
    // ─────────────────────────────────────────────────────────────────

    const recipeTree = (u) => {
        const height = (220 + Math.random() * 140) * u;
        const trunkColor = '#5C4033';
        const leafColor = Math.random() > 0.5 ? '#228B22' : '#006400';
        return {
            color: leafColor,
            pos: { x: (Math.random() - 0.5) * 200, y: 0, z: (Math.random() - 0.5) * 200 },
            children: [
                { type: 'Cylinder', id: 'Trunk', pos: { x: 0, y: -height / 2, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.55 * u, y: height / 50, z: 0.55 * u }, color: trunkColor },
                { type: 'Sphere', id: 'Leaves',  pos: { x: 0, y: -(height + 28 * u), z: 0 }, rot: { x: 0, y: 0, z: 0 },
                  scale: { x: (2.1 + Math.random() * 0.8) * u, y: (2.0 + Math.random() * 0.8) * u, z: (2.1 + Math.random() * 0.8) * u }, color: leafColor }
            ]
        };
    };

    const recipePine = (u) => {
        const trunkH = 60 * u, tierH = 90 * u, tiers = 3;
        const greens = ['#0d3d1f', '#1a4d2a', '#0a3318'];
        const leafColor = greens[Math.floor(Math.random() * greens.length)];
        const children = [
            { type: 'Cylinder', id: 'Trunk', pos: { x: 0, y: -trunkH / 2, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.3, y: trunkH / 50, z: 0.3 }, color: '#3e2415' }
        ];
        for (let i = 0; i < tiers; i++) {
            const yBase = -(trunkH + i * tierH * 0.55);
            const scl = (1 - i * 0.25);
            children.push({
                type: 'Cylinder', id: `Tier_${i}`,
                pos: { x: 0, y: yBase - tierH / 2, z: 0 }, rot: { x: Math.PI, y: 0, z: 0 },
                scale: { x: 1.4 * scl, y: tierH / 50, z: 1.4 * scl }, color: leafColor,
                params: { detailX: 12, detailY: 1 }
            });
        }
        return { color: leafColor, children };
    };

    const recipePalm = (u) => {
        const trunkH = 280 * u, segments = 6, segH = trunkH / segments;
        const children = [];
        for (let i = 0; i < segments; i++) {
            const lean = i * 4 * u;
            children.push({
                type: 'Cylinder', id: `Trunk_${i}`,
                pos: { x: lean, y: -segH / 2 - i * segH, z: 0 }, rot: { x: 0, y: 0, z: -0.04 },
                scale: { x: 0.34 - i * 0.015, y: segH / 50, z: 0.34 - i * 0.015 },
                color: i % 2 === 0 ? '#7a5a2e' : '#6e5128', params: { detailX: 10, detailY: 1 }
            });
        }
        const crownX = segments * 4 * u, crownY = -trunkH;
        const frondCount = 6;
        for (let i = 0; i < frondCount; i++) {
            const ang = (i / frondCount) * Math.PI * 2;
            children.push({
                type: 'Cube', id: `Frond_${i}`,
                pos: { x: crownX + Math.cos(ang) * 50 * u, y: crownY + 4 * u, z: Math.sin(ang) * 50 * u },
                rot: { x: 0, y: -ang, z: -0.4 }, scale: { x: 2.4, y: 0.08, z: 0.4 }, color: '#2d6b2d'
            });
        }
        for (let i = 0; i < 3; i++) {
            const a = i * 1.7;
            children.push({
                type: 'Sphere', id: `Coco_${i}`,
                pos: { x: crownX + Math.cos(a) * 14 * u, y: crownY + 14 * u, z: Math.sin(a) * 14 * u },
                rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.4, y: 0.4, z: 0.4 }, color: '#3e2415',
                params: { detailX: 8, detailY: 6 }
            });
        }
        return { color: '#2d6b2d', children };
    };

    // ─────────────────────────────────────────────────────────────────
    //  URBAN
    // ─────────────────────────────────────────────────────────────────

    const recipeBuilding = (u) => {
        const floors = 3 + Math.floor(Math.random() * 4);
        const width = (130 + Math.random() * 80) * u;
        const floorHeight = 70 * u;
        const color = ['#333', '#444', '#555', '#223'][Math.floor(Math.random() * 4)];
        const children = [];
        for (let i = 0; i < floors; i++) {
            const yPos = -((i * floorHeight) + (floorHeight / 2));
            children.push({ type: 'Cube', id: `Floor_${i}`, pos: { x: 0, y: yPos, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: width / 50, y: floorHeight / 50, z: width / 50 }, color });
            const wx = width * 0.23, wz = width / 2 + 2 * u, wy = yPos;
            const wsc = { x: 0.26 * u, y: 0.45 * u, z: 0.08 * u };
            const win = (name, x, z) => children.push({ type: 'Cube', id: name, pos: { x, y: wy, z }, rot: { x: 0, y: 0, z: 0 }, scale: wsc, color: '#66f6ff' });
            win(`WinF_L_${i}`, -wx, wz); win(`WinF_R_${i}`, wx, wz);
            win(`WinB_L_${i}`, -wx, -wz); win(`WinB_R_${i}`, wx, -wz);
        }
        return {
            color,
            pos: { x: (Math.random() - 0.5) * 200, y: 0, z: (Math.random() - 0.5) * 200 },
            children
        };
    };

    const recipeRock = (u) => {
        const count = 3 + Math.floor(Math.random() * 3);
        const children = [];
        for (let i = 0; i < count; i++) {
            const s = (1.0 + Math.random() * 1.2) * u;
            children.push({
                type: 'Sphere', id: `Part_${i}`,
                pos: { x: (Math.random() - 0.5) * 38 * u, y: (Math.random() - 0.5) * 10 * u, z: (Math.random() - 0.5) * 38 * u },
                rot: { x: 0, y: 0, z: 0 }, scale: { x: s, y: s, z: s }, color: '#777',
                params: { detailX: 4, detailY: 3 }
            });
        }
        return {
            color: '#777',
            pos: { x: (Math.random() - 0.5) * 200, y: 0, z: (Math.random() - 0.5) * 200 },
            children
        };
    };

    const recipeChair = (u) => {
        const seatH = 20 * u, legH = 44 * u, lo = 20 * u;
        const legScale = { x: 0.12 * u, y: legH / 50, z: 0.12 * u };
        return {
            color: '#8B4513',
            children: [
                { type: 'Cube',     id: 'Seat', pos: { x: 0, y: -(legH + seatH * 0.25), z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 1.1 * u, y: 0.2 * u, z: 1.1 * u }, color: '#8B4513' },
                { type: 'Cylinder', id: 'LegFR', pos: { x:  lo, y: -legH / 2, z:  lo }, rot: { x: 0, y: 0, z: 0 }, scale: legScale, color: '#5C4033' },
                { type: 'Cylinder', id: 'LegFL', pos: { x: -lo, y: -legH / 2, z:  lo }, rot: { x: 0, y: 0, z: 0 }, scale: legScale, color: '#5C4033' },
                { type: 'Cylinder', id: 'LegBR', pos: { x:  lo, y: -legH / 2, z: -lo }, rot: { x: 0, y: 0, z: 0 }, scale: legScale, color: '#5C4033' },
                { type: 'Cylinder', id: 'LegBL', pos: { x: -lo, y: -legH / 2, z: -lo }, rot: { x: 0, y: 0, z: 0 }, scale: legScale, color: '#5C4033' },
                { type: 'Cube',     id: 'Back',  pos: { x: 0, y: -(legH + 32 * u), z: -22 * u }, rot: { x: -0.05, y: 0, z: 0 }, scale: { x: 1.1 * u, y: 1.0 * u, z: 0.12 * u }, color: '#8B4513' }
            ]
        };
    };

    const recipeTrafficLight = (u) => {
        const poleH = 220 * u;
        return {
            color: '#333',
            children: [
                { type: 'Cylinder', id: 'Pole',   pos: { x: 0, y: -poleH / 2, z: 0 },       rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.24 * u, y: poleH / 50, z: 0.24 * u }, color: '#333' },
                { type: 'Cube',     id: 'Box',    pos: { x: 0, y: -(poleH + 18 * u), z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.62 * u, y: 1.65 * u, z: 0.62 * u }, color: '#222' },
                { type: 'Sphere',   id: 'Red',    pos: { x: 0, y: -(poleH + 34 * u), z: 12 * u }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.36 * u, y: 0.36 * u, z: 0.36 * u }, color: '#ff0000' },
                { type: 'Sphere',   id: 'Yellow', pos: { x: 0, y: -(poleH + 14 * u), z: 12 * u }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.36 * u, y: 0.36 * u, z: 0.36 * u }, color: '#ffff00' },
                { type: 'Sphere',   id: 'Green',  pos: { x: 0, y: -(poleH -  6 * u), z: 12 * u }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.36 * u, y: 0.36 * u, z: 0.36 * u }, color: '#00ff00' }
            ]
        };
    };

    const recipeBicycle = (u) => {
        const wheelR = 28 * u, wheelZ = 48 * u, wsc = 1.9 * u;
        return {
            color: '#ff0000',
            children: [
                { type: 'Cylinder', id: 'WheelF',   pos: { x: 0, y: -wheelR, z:  wheelZ }, rot: { x: 0, y: 0, z: Math.PI / 2 }, scale: { x: wsc, y: 0.08, z: wsc }, color: '#111' },
                { type: 'Cylinder', id: 'WheelB',   pos: { x: 0, y: -wheelR, z: -wheelZ }, rot: { x: 0, y: 0, z: Math.PI / 2 }, scale: { x: wsc, y: 0.08, z: wsc }, color: '#111' },
                { type: 'Cube', id: 'TopTube',    pos: { x: 0, y: -52 * u, z:  -4 * u }, rot: { x: -0.2,  y: 0, z: 0 }, scale: { x: 0.16 * u, y: 0.16 * u, z: 1.9 * u }, color: '#ff0000' },
                { type: 'Cube', id: 'DownTube',   pos: { x: 0, y: -42 * u, z:  19 * u }, rot: { x:  0.45, y: 0, z: 0 }, scale: { x: 0.14 * u, y: 0.14 * u, z: 1.35 * u }, color: '#ff0000' },
                { type: 'Cube', id: 'ChainStay',  pos: { x: 0, y: -30 * u, z: -26 * u }, rot: { x: -0.3,  y: 0, z: 0 }, scale: { x: 0.1 * u, y: 0.1 * u, z: 1.7 * u }, color: '#cc2222' },
                { type: 'Cylinder', id: 'SeatPost', pos: { x: 0, y: -62 * u, z: -22 * u }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.1 * u, y: 0.65 * u, z: 0.1 * u }, color: '#888' },
                { type: 'Cube', id: 'Seat',       pos: { x: 0, y: -76 * u, z: -24 * u }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.45 * u, y: 0.08 * u, z: 0.3 * u }, color: '#333' },
                { type: 'Cylinder', id: 'Fork',    pos: { x: 0, y: -46 * u, z:  40 * u }, rot: { x: 0.25, y: 0, z: 0 }, scale: { x: 0.09 * u, y: 0.9 * u, z: 0.09 * u }, color: '#999' },
                { type: 'Cylinder', id: 'Handlebar',pos: { x: 0, y: -66 * u, z: 34 * u }, rot: { x: 0, y: 0, z: Math.PI / 2 }, scale: { x: 0.1 * u, y: 0.65 * u, z: 0.1 * u }, color: '#888' }
            ]
        };
    };

    const recipeDoor = (u) => {
        const h = 110 * u, w = 60 * u;
        return {
            color: '#6b4a2b',
            children: [
                { type: 'Cube',   id: 'Frame', pos: { x: 0,        y: -h / 2,    z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: (w + 6) / 50, y: (h + 6) / 50, z: 0.18 }, color: '#3a2a1a' },
                { type: 'Cube',   id: 'Panel', pos: { x: 0,        y: -h / 2,    z: 2 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: w / 50, y: h / 50, z: 0.12 }, color: '#6b4a2b' },
                { type: 'Sphere', id: 'Knob',  pos: { x: w * 0.35, y: -h * 0.45, z: 5 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.16, y: 0.16, z: 0.16 }, color: '#d4af37', params: { detailX: 10, detailY: 8 } }
            ]
        };
    };

    const recipeFlag = (u) => {
        const poleH = 180 * u;
        const children = [
            { type: 'Cylinder', id: 'Pole', pos: { x: 0, y: -poleH / 2, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.1, y: poleH / 50, z: 0.1 }, color: '#222' }
        ];
        const cols = 5, rows = 3, cellW = 14 * u, cellH = 14 * u;
        const flagX0 = 12 * u, flagY = -(poleH - cellH);
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                children.push({
                    type: 'Cube', id: `Check_${r}_${c}`,
                    pos: { x: flagX0 + c * cellW + cellW / 2, y: flagY + r * cellH, z: 0 },
                    rot: { x: 0, y: 0, z: 0 }, scale: { x: cellW / 50, y: cellH / 50, z: 0.04 },
                    color: (r + c) % 2 === 0 ? '#111' : '#fff'
                });
            }
        }
        return { color: '#fff', children };
    };

    const recipeBarrier = (u) => {
        const w = 160 * u, h = 60 * u;
        const children = [
            { type: 'Cube', id: 'Bottom', pos: { x: 0, y:  -8 * u, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: w / 50, y: 0.16, z: 0.4 }, color: '#777' },
            { type: 'Cube', id: 'Top',    pos: { x: 0, y: -h + 8 * u, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: w / 50, y: 0.16, z: 0.4 }, color: '#777' },
            { type: 'Cube', id: 'FootL',  pos: { x: -w * 0.4, y: -4 * u, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.2, y: 0.1, z: 0.6 }, color: '#444' },
            { type: 'Cube', id: 'FootR',  pos: { x:  w * 0.4, y: -4 * u, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.2, y: 0.1, z: 0.6 }, color: '#444' }
        ];
        const stripes = 7, stripeW = (w * 0.85) / stripes;
        for (let i = 0; i < stripes; i++) {
            children.push({
                type: 'Cube', id: `Stripe_${i}`,
                pos: { x: -w * 0.42 + i * stripeW + stripeW / 2, y: -h / 2, z: 0 },
                rot: { x: 0, y: 0, z: 0.5 },
                scale: { x: stripeW / 50 * 0.9, y: (h - 16 * u) / 50, z: 0.2 },
                color: i % 2 === 0 ? '#ff7700' : '#fff'
            });
        }
        return { color: '#ff7700', children };
    };

    const recipeBarrel = (u) => {
        const r = 28 * u, h = 80 * u;
        const bodyColor = ['#a63232', '#3e62a6', '#2e7d32', '#444'][Math.floor(Math.random() * 4)];
        const band = (id, y) => ({
            type: 'Cylinder', id,
            pos: { x: 0, y, z: 0 }, rot: { x: 0, y: 0, z: 0 },
            scale: { x: (r + 1) / 25, y: 0.1, z: (r + 1) / 25 }, color: '#9a9a9a',
            params: { detailX: 16, detailY: 1 }
        });
        return {
            color: bodyColor,
            children: [
                { type: 'Cylinder', id: 'Body', pos: { x: 0, y: -h / 2, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: r / 25, y: h / 50, z: r / 25 }, color: bodyColor, params: { detailX: 16, detailY: 1 } },
                band('BandTop', -h + 6 * u),
                band('BandMid', -h / 2),
                band('BandBot', -6 * u)
            ]
        };
    };

    const recipeGasPump = (u) => {
        const baseH = 12 * u, bodyH = 130 * u;
        return {
            color: '#c63131',
            children: [
                { type: 'Cube',     id: 'Base',    pos: { x: 0, y: -baseH / 2, z: 0 },               rot: { x: 0, y: 0, z: 0 }, scale: { x: 1.2, y: baseH / 50, z: 0.9 }, color: '#555' },
                { type: 'Cube',     id: 'Body',    pos: { x: 0, y: -baseH - bodyH / 2, z: 0 },         rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.9, y: bodyH / 50, z: 0.7 }, color: '#c63131' },
                { type: 'Cube',     id: 'Display', pos: { x: 0, y: -baseH - bodyH * 0.7, z: 18 * u },  rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.6, y: 0.5, z: 0.04 }, color: '#0d2a1d' },
                { type: 'Cube',     id: 'Brand',   pos: { x: 0, y: -baseH - bodyH + 8 * u, z: 0 },     rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.95, y: 0.18, z: 0.75 }, color: '#fff' },
                { type: 'Cylinder', id: 'Hose',    pos: { x: 30 * u, y: -baseH - bodyH * 0.35, z: 0 }, rot: { x: 0, y: 0, z: 0.4 }, scale: { x: 0.1, y: 0.6, z: 0.1 }, color: '#222', params: { detailX: 8, detailY: 1 } },
                { type: 'Cube',     id: 'Nozzle',  pos: { x: 40 * u, y: -baseH - bodyH * 0.5, z: 0 },  rot: { x: 0, y: 0, z: 0.4 }, scale: { x: 0.18, y: 0.5, z: 0.18 }, color: '#3a3a3a' }
            ]
        };
    };

    const recipeSign = (u) => {
        const poleH = 140 * u;
        return {
            color: '#f5d142',
            children: [
                { type: 'Cylinder', id: 'Pole',  pos: { x: 0, y: -poleH / 2,      z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.12, y: poleH / 50, z: 0.12 }, color: '#555' },
                { type: 'Cube',     id: 'Board', pos: { x: 0, y: -poleH + 4 * u,  z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 1.6, y: 0.9, z: 0.08 }, color: '#f5d142' },
                { type: 'Cube',     id: 'Trim',  pos: { x: 0, y: -poleH + 4 * u,  z: 4 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 1.45, y: 0.75, z: 0.04 }, color: '#222' }
            ]
        };
    };

    const recipeTrashCan = (u) => {
        const h = 90 * u, r = 32 * u;
        const color = ['#2e6b3e', '#1f4a8a', '#666', '#7d2e2e'][Math.floor(Math.random() * 4)];
        return {
            color,
            children: [
                { type: 'Cylinder', id: 'Body',   pos: { x: 0, y: -h / 2,      z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: r / 25, y: h / 50, z: r / 25 }, color, params: { detailX: 14, detailY: 1 } },
                { type: 'Cylinder', id: 'Lid',    pos: { x: 0, y: -h + 4 * u,  z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: (r + 3) / 25, y: 0.16, z: (r + 3) / 25 }, color: '#2a2a2a', params: { detailX: 14, detailY: 1 } },
                { type: 'Torus',    id: 'Handle', pos: { x: 0, y: -h + 12 * u, z: 0 }, rot: { x: Math.PI / 2, y: 0, z: 0 }, scale: { x: 0.45, y: 0.45, z: 0.45 }, color: '#888' }
            ]
        };
    };

    const recipeBusStop = (u) => {
        const poleH = 230 * u;
        return {
            color: '#1565c0',
            children: [
                { type: 'Cylinder', id: 'Pole',   pos: { x: 0, y: -poleH / 2,      z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.14, y: poleH / 50, z: 0.14 }, color: '#444' },
                { type: 'Cube',     id: 'Sign',   pos: { x: 0, y: -poleH + 30 * u, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 1.0, y: 1.0, z: 0.1 }, color: '#1565c0' },
                { type: 'Cube',     id: 'Stripe', pos: { x: 0, y: -poleH + 30 * u, z: 5 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.95, y: 0.18, z: 0.04 }, color: '#fff' },
                { type: 'Cube',     id: 'Roof',   pos: { x: 0, y: -poleH - 6 * u,  z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 1.4, y: 0.08, z: 0.6 }, color: '#222' }
            ]
        };
    };

    // ═════════════════════════════════════════════════════════════════
    //  NUEVOS MODELOS — agrupados por categoría (estilo teclado emoji)
    // ═════════════════════════════════════════════════════════════════

    // ── NATURE ────────────────────────────────────────────────────────
    const recipeBush = (u) => {
        const greens = ['#2e7d32', '#388e3c', '#43a047'];
        const c = greens[Math.floor(Math.random() * greens.length)];
        const children = [];
        const blobs = 5;
        for (let i = 0; i < blobs; i++) {
            const ang = (i / blobs) * Math.PI * 2;
            const s = (0.7 + Math.random() * 0.4) * u;
            children.push({ type: 'Sphere', id: `Blob_${i}`,
                pos: { x: Math.cos(ang) * 24 * u, y: -22 * u, z: Math.sin(ang) * 24 * u }, rot: { x: 0, y: 0, z: 0 },
                scale: { x: s, y: s * 0.85, z: s }, color: c, params: { detailX: 8, detailY: 6 } });
        }
        children.push({ type: 'Sphere', id: 'Top', pos: { x: 0, y: -34 * u, z: 0 }, rot: { x: 0, y: 0, z: 0 },
            scale: { x: 1.0 * u, y: 0.9 * u, z: 1.0 * u }, color: c, params: { detailX: 8, detailY: 6 } });
        return { color: c, children };
    };

    const recipeFlower = (u) => {
        const stemH = 70 * u;
        const petalColors = ['#e91e63', '#ff9800', '#ffeb3b', '#9c27b0', '#f44336'];
        const pc = petalColors[Math.floor(Math.random() * petalColors.length)];
        const children = [
            { type: 'Cylinder', id: 'Stem', pos: { x: 0, y: -stemH / 2, z: 0 }, rot: { x: 0, y: 0, z: 0 },
              scale: { x: 0.06 * u, y: stemH / 50, z: 0.06 * u }, color: '#2e7d32' },
            { type: 'Sphere', id: 'Center', pos: { x: 0, y: -stemH - 4 * u, z: 0 }, rot: { x: 0, y: 0, z: 0 },
              scale: { x: 0.32 * u, y: 0.32 * u, z: 0.32 * u }, color: '#ffd54f', params: { detailX: 8, detailY: 6 } }
        ];
        const petals = 6;
        for (let i = 0; i < petals; i++) {
            const a = (i / petals) * Math.PI * 2;
            children.push({ type: 'Sphere', id: `Petal_${i}`,
                pos: { x: Math.cos(a) * 14 * u, y: -stemH - 4 * u, z: Math.sin(a) * 14 * u }, rot: { x: 0, y: 0, z: 0 },
                scale: { x: 0.34 * u, y: 0.12 * u, z: 0.20 * u }, color: pc, params: { detailX: 6, detailY: 4 } });
        }
        children.push({ type: 'Sphere', id: 'Leaf', pos: { x: 8 * u, y: -stemH * 0.5, z: 0 }, rot: { x: 0, y: 0, z: 0.6 },
            scale: { x: 0.3 * u, y: 0.06 * u, z: 0.14 * u }, color: '#43a047', params: { detailX: 6, detailY: 4 } });
        return { color: pc, children };
    };

    const recipeMushroom = (u) => {
        const stemH = 46 * u;
        const children = [
            { type: 'Cylinder', id: 'Stem', pos: { x: 0, y: -stemH / 2, z: 0 }, rot: { x: 0, y: 0, z: 0 },
              scale: { x: 0.26 * u, y: stemH / 50, z: 0.26 * u }, color: '#f3ead9' },
            { type: 'Sphere', id: 'Cap', pos: { x: 0, y: -stemH - 6 * u, z: 0 }, rot: { x: 0, y: 0, z: 0 },
              scale: { x: 1.0 * u, y: 0.6 * u, z: 1.0 * u }, color: '#c62828', params: { detailX: 12, detailY: 8 } }
        ];
        for (let i = 0; i < 5; i++) {
            const a = i * 1.3;
            children.push({ type: 'Sphere', id: `Dot_${i}`,
                pos: { x: Math.cos(a) * 18 * u, y: -stemH - 12 * u, z: Math.sin(a) * 18 * u }, rot: { x: 0, y: 0, z: 0 },
                scale: { x: 0.14 * u, y: 0.08 * u, z: 0.14 * u }, color: '#fff5e1', params: { detailX: 6, detailY: 4 } });
        }
        return { color: '#c62828', children };
    };

    const recipeCactus = (u) => {
        const bodyH = 150 * u, c = '#3a7d44';
        return { color: c, children: [
            { type: 'Cylinder', id: 'Body', pos: { x: 0, y: -bodyH / 2, z: 0 }, rot: { x: 0, y: 0, z: 0 },
              scale: { x: 0.5 * u, y: bodyH / 50, z: 0.5 * u }, color: c, params: { detailX: 10, detailY: 1 } },
            { type: 'Sphere', id: 'Top', pos: { x: 0, y: -bodyH, z: 0 }, rot: { x: 0, y: 0, z: 0 },
              scale: { x: 0.5 * u, y: 0.5 * u, z: 0.5 * u }, color: c, params: { detailX: 10, detailY: 6 } },
            { type: 'Cylinder', id: 'ArmLh', pos: { x: -26 * u, y: -bodyH * 0.55, z: 0 }, rot: { x: 0, y: 0, z: Math.PI / 2 },
              scale: { x: 0.28 * u, y: 0.5 * u, z: 0.28 * u }, color: c, params: { detailX: 8, detailY: 1 } },
            { type: 'Cylinder', id: 'ArmLv', pos: { x: -38 * u, y: -bodyH * 0.72, z: 0 }, rot: { x: 0, y: 0, z: 0 },
              scale: { x: 0.28 * u, y: 0.7 * u, z: 0.28 * u }, color: c, params: { detailX: 8, detailY: 1 } },
            { type: 'Cylinder', id: 'ArmRh', pos: { x: 26 * u, y: -bodyH * 0.45, z: 0 }, rot: { x: 0, y: 0, z: Math.PI / 2 },
              scale: { x: 0.26 * u, y: 0.45 * u, z: 0.26 * u }, color: c, params: { detailX: 8, detailY: 1 } },
            { type: 'Cylinder', id: 'ArmRv', pos: { x: 36 * u, y: -bodyH * 0.6, z: 0 }, rot: { x: 0, y: 0, z: 0 },
              scale: { x: 0.26 * u, y: 0.6 * u, z: 0.26 * u }, color: c, params: { detailX: 8, detailY: 1 } }
        ] };
    };

    const recipeBoulder = (u) => {
        const grays = ['#6b6b72', '#5f5f66', '#777'];
        const children = [];
        for (let i = 0; i < 4; i++) {
            const s = (1.4 + Math.random() * 1.4) * u;
            children.push({ type: 'Sphere', id: `Mass_${i}`,
                pos: { x: (Math.random() - 0.5) * 60 * u, y: -20 * u + (Math.random() - 0.5) * 20 * u, z: (Math.random() - 0.5) * 60 * u },
                rot: { x: 0, y: 0, z: 0 }, scale: { x: s, y: s * 0.8, z: s }, color: grays[i % grays.length], params: { detailX: 5, detailY: 4 } });
        }
        return { color: '#6b6b72', children };
    };

    // ── URBAN ─────────────────────────────────────────────────────────
    const recipeFountain = (u) => {
        const stone = '#9a958c';
        return { color: stone, children: [
            { type: 'Cylinder', id: 'Basin', pos: { x: 0, y: -12 * u, z: 0 }, rot: { x: 0, y: 0, z: 0 },
              scale: { x: 2.6 * u, y: 0.5 * u, z: 2.6 * u }, color: stone, params: { detailX: 20, detailY: 1 } },
            { type: 'Cylinder', id: 'Water', pos: { x: 0, y: -18 * u, z: 0 }, rot: { x: 0, y: 0, z: 0 },
              scale: { x: 2.3 * u, y: 0.12 * u, z: 2.3 * u }, color: '#3fa9e8', params: { detailX: 20, detailY: 1 } },
            { type: 'Cylinder', id: 'Pillar', pos: { x: 0, y: -40 * u, z: 0 }, rot: { x: 0, y: 0, z: 0 },
              scale: { x: 0.5 * u, y: 1.2 * u, z: 0.5 * u }, color: stone, params: { detailX: 12, detailY: 1 } },
            { type: 'Cylinder', id: 'Bowl', pos: { x: 0, y: -66 * u, z: 0 }, rot: { x: 0, y: 0, z: 0 },
              scale: { x: 1.2 * u, y: 0.3 * u, z: 1.2 * u }, color: stone, params: { detailX: 16, detailY: 1 } },
            { type: 'Sphere', id: 'Jet', pos: { x: 0, y: -86 * u, z: 0 }, rot: { x: 0, y: 0, z: 0 },
              scale: { x: 0.3 * u, y: 0.6 * u, z: 0.3 * u }, color: '#7fd0f5', params: { detailX: 8, detailY: 6 } }
        ] };
    };

    const recipeStreetLamp = (u) => {
        const poleH = 230 * u;
        return { color: '#33363b', children: [
            { type: 'Cylinder', id: 'Pole', pos: { x: 0, y: -poleH / 2, z: 0 }, rot: { x: 0, y: 0, z: 0 },
              scale: { x: 0.14 * u, y: poleH / 50, z: 0.14 * u }, color: '#33363b' },
            { type: 'Cylinder', id: 'Arm', pos: { x: 18 * u, y: -poleH - 2 * u, z: 0 }, rot: { x: 0, y: 0, z: Math.PI / 2.4 },
              scale: { x: 0.1 * u, y: 0.7 * u, z: 0.1 * u }, color: '#33363b' },
            { type: 'Sphere', id: 'Lamp', pos: { x: 34 * u, y: -poleH - 6 * u, z: 0 }, rot: { x: 0, y: 0, z: 0 },
              scale: { x: 0.4 * u, y: 0.34 * u, z: 0.4 * u }, color: '#ffe9a8', params: { detailX: 8, detailY: 6 } },
            { type: 'Cylinder', id: 'Base', pos: { x: 0, y: -6 * u, z: 0 }, rot: { x: 0, y: 0, z: 0 },
              scale: { x: 0.3 * u, y: 0.12 * u, z: 0.3 * u }, color: '#2a2a2a', params: { detailX: 10, detailY: 1 } }
        ] };
    };

    const recipeBench = (u) => {
        const seatY = -40 * u, legH = 40 * u, wood = '#8a5a2b';
        return { color: wood, children: [
            { type: 'Cube', id: 'Seat', pos: { x: 0, y: seatY, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 2.4 * u, y: 0.12 * u, z: 0.8 * u }, color: wood },
            { type: 'Cube', id: 'Back', pos: { x: 0, y: seatY - 26 * u, z: -16 * u }, rot: { x: -0.15, y: 0, z: 0 }, scale: { x: 2.4 * u, y: 0.5 * u, z: 0.1 * u }, color: wood },
            { type: 'Cube', id: 'LegL', pos: { x: -44 * u, y: -legH / 2, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.1 * u, y: legH / 50, z: 0.7 * u }, color: '#444' },
            { type: 'Cube', id: 'LegR', pos: { x: 44 * u, y: -legH / 2, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.1 * u, y: legH / 50, z: 0.7 * u }, color: '#444' }
        ] };
    };

    // ── TRANSIT ───────────────────────────────────────────────────────
    const recipeHydrant = (u) => {
        const c = '#cf2f2f';
        return { color: c, children: [
            { type: 'Cylinder', id: 'Base', pos: { x: 0, y: -6 * u, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.5 * u, y: 0.16 * u, z: 0.5 * u }, color: '#8a1f1f', params: { detailX: 10, detailY: 1 } },
            { type: 'Cylinder', id: 'Body', pos: { x: 0, y: -40 * u, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.4 * u, y: 0.9 * u, z: 0.4 * u }, color: c, params: { detailX: 12, detailY: 1 } },
            { type: 'Sphere', id: 'Top', pos: { x: 0, y: -66 * u, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.42 * u, y: 0.4 * u, z: 0.42 * u }, color: c, params: { detailX: 10, detailY: 8 } },
            { type: 'Cylinder', id: 'CapL', pos: { x: -16 * u, y: -42 * u, z: 0 }, rot: { x: 0, y: 0, z: Math.PI / 2 }, scale: { x: 0.18 * u, y: 0.16 * u, z: 0.18 * u }, color: '#e8b22e', params: { detailX: 8, detailY: 1 } },
            { type: 'Cylinder', id: 'CapR', pos: { x: 16 * u, y: -42 * u, z: 0 }, rot: { x: 0, y: 0, z: Math.PI / 2 }, scale: { x: 0.18 * u, y: 0.16 * u, z: 0.18 * u }, color: '#e8b22e', params: { detailX: 8, detailY: 1 } },
            { type: 'Cylinder', id: 'CapF', pos: { x: 0, y: -42 * u, z: 16 * u }, rot: { x: Math.PI / 2, y: 0, z: 0 }, scale: { x: 0.18 * u, y: 0.16 * u, z: 0.18 * u }, color: '#e8b22e', params: { detailX: 8, detailY: 1 } }
        ] };
    };

    // ── PROPS ─────────────────────────────────────────────────────────
    const recipeCrate = (u) => {
        const s = 60 * u, wood = '#a9763b', edge = '#7a5328';
        return { color: wood, children: [
            { type: 'Cube', id: 'Box', pos: { x: 0, y: -s / 2, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: s / 50, y: s / 50, z: s / 50 }, color: wood },
            { type: 'Cube', id: 'D1', pos: { x: 0, y: -s / 2, z: s / 2 + 1 }, rot: { x: 0, y: 0, z: 0.6 }, scale: { x: s / 35, y: 0.1, z: 0.04 }, color: edge },
            { type: 'Cube', id: 'D2', pos: { x: 0, y: -s / 2, z: s / 2 + 1 }, rot: { x: 0, y: 0, z: -0.6 }, scale: { x: s / 35, y: 0.1, z: 0.04 }, color: edge },
            { type: 'Cube', id: 'FT', pos: { x: 0, y: -s + 2, z: s / 2 + 1 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: s / 45, y: 0.12, z: 0.04 }, color: edge },
            { type: 'Cube', id: 'FB', pos: { x: 0, y: -2, z: s / 2 + 1 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: s / 45, y: 0.12, z: 0.04 }, color: edge }
        ] };
    };

    const recipeLantern = (u) => {
        const c = '#e8483f';
        return { color: c, children: [
            { type: 'Cylinder', id: 'Post', pos: { x: 0, y: -40 * u, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.08 * u, y: 0.8 * u, z: 0.08 * u }, color: '#33261a' },
            { type: 'Sphere', id: 'Globe', pos: { x: 0, y: -92 * u, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.5 * u, y: 0.6 * u, z: 0.5 * u }, color: c, params: { detailX: 12, detailY: 8 } },
            { type: 'Cylinder', id: 'CapT', pos: { x: 0, y: -118 * u, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.2 * u, y: 0.06 * u, z: 0.2 * u }, color: '#222', params: { detailX: 8, detailY: 1 } },
            { type: 'Cylinder', id: 'CapB', pos: { x: 0, y: -66 * u, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.2 * u, y: 0.06 * u, z: 0.2 * u }, color: '#222', params: { detailX: 8, detailY: 1 } }
        ] };
    };

    // ── FUN ───────────────────────────────────────────────────────────
    const recipeTent = (u) => {
        const c = '#d9534f', w = 120 * u, h = 110 * u, d = 160 * u;
        return { color: c, children: [
            { type: 'Cube', id: 'RoofL', pos: { x: -w * 0.28, y: -h * 0.5, z: 0 }, rot: { x: 0, y: 0, z: 0.62 }, scale: { x: h / 40, y: 0.08, z: d / 50 }, color: c },
            { type: 'Cube', id: 'RoofR', pos: { x: w * 0.28, y: -h * 0.5, z: 0 }, rot: { x: 0, y: 0, z: -0.62 }, scale: { x: h / 40, y: 0.08, z: d / 50 }, color: '#c1413d' },
            { type: 'Cylinder', id: 'Ridge', pos: { x: 0, y: -h + 4 * u, z: 0 }, rot: { x: Math.PI / 2, y: 0, z: 0 }, scale: { x: 0.08 * u, y: d / 50, z: 0.08 * u }, color: '#5b3a1a' },
            { type: 'Cube', id: 'Flap', pos: { x: 0, y: -h * 0.32, z: d / 2 + 1 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.5 * u, y: 1.4 * u, z: 0.04 }, color: '#3a2218' }
        ] };
    };

    const recipeBalloon = (u) => {
        const cols = ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#8e24aa'];
        const c = cols[Math.floor(Math.random() * cols.length)];
        const h = 160 * u;
        return { color: c, children: [
            { type: 'Cylinder', id: 'String', pos: { x: 0, y: -h * 0.4, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.02 * u, y: h * 0.8 / 50, z: 0.02 * u }, color: '#ccc' },
            { type: 'Sphere', id: 'Body', pos: { x: 0, y: -h - 10 * u, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.8 * u, y: 0.95 * u, z: 0.8 * u }, color: c, params: { detailX: 12, detailY: 10 } },
            { type: 'Sphere', id: 'Knot', pos: { x: 0, y: -h + 24 * u, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.12 * u, y: 0.12 * u, z: 0.12 * u }, color: c, params: { detailX: 6, detailY: 4 } }
        ] };
    };

    const recipeTorch = (u) => {
        const poleH = 120 * u;
        return { color: '#5b3a1a', children: [
            { type: 'Cylinder', id: 'Pole', pos: { x: 0, y: -poleH / 2, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.1 * u, y: poleH / 50, z: 0.1 * u }, color: '#5b3a1a' },
            { type: 'Cylinder', id: 'Bowl', pos: { x: 0, y: -poleH - 4 * u, z: 0 }, rot: { x: Math.PI, y: 0, z: 0 }, scale: { x: 0.34 * u, y: 0.3 * u, z: 0.34 * u }, color: '#2a2a2a', params: { detailX: 10, detailY: 1 } },
            { type: 'Sphere', id: 'Flame1', pos: { x: 0, y: -poleH - 22 * u, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.34 * u, y: 0.5 * u, z: 0.34 * u }, color: '#ff7518', params: { detailX: 8, detailY: 6 } },
            { type: 'Sphere', id: 'Flame2', pos: { x: 0, y: -poleH - 30 * u, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.2 * u, y: 0.36 * u, z: 0.2 * u }, color: '#ffd54f', params: { detailX: 8, detailY: 6 } }
        ] };
    };

    const recipeCrystal = (u) => {
        const cols = ['#7e57c2', '#26c6da', '#ec407a'];
        const c = cols[Math.floor(Math.random() * cols.length)];
        const children = [];
        const shards = 4;
        for (let i = 0; i < shards; i++) {
            const a = (i / shards) * Math.PI * 2;
            const hh = (60 + Math.random() * 60) * u;
            children.push({ type: 'Cylinder', id: `Shard_${i}`,
                pos: { x: Math.cos(a) * 18 * u, y: -hh / 2, z: Math.sin(a) * 18 * u }, rot: { x: 0.15 * Math.cos(a), y: 0, z: 0.15 * Math.sin(a) },
                scale: { x: 0.22 * u, y: hh / 50, z: 0.22 * u }, color: c, params: { detailX: 5, detailY: 1 } });
        }
        children.push({ type: 'Cylinder', id: 'Core', pos: { x: 0, y: -70 * u, z: 0 }, rot: { x: 0, y: 0, z: 0 },
            scale: { x: 0.3 * u, y: 2.8 * u, z: 0.3 * u }, color: c, params: { detailX: 6, detailY: 1 } });
        return { color: c, children };
    };

    // ═════════════════════════════════════════════════════════════════
    //  CARAS / SMILEYS — esfera + rasgos, todo con primitivos WebGL
    //  Helpers compartidos para no repetir geometría de cabeza/ojos/boca.
    //  Convención: -Y = arriba (la cara descansa sobre el suelo), +Z = frente.
    // ═════════════════════════════════════════════════════════════════

    // Esfera de radio r (sphere base = 30, así que scale = r/30).
    const _ball = (id, x, y, z, r, color, dx = 10, dy = 8) => ({
        type: 'Sphere', id, pos: { x, y, z }, rot: { x: 0, y: 0, z: 0 },
        scale: { x: r / 30, y: r / 30, z: r / 30 }, color, params: { detailX: dx, detailY: dy }
    });

    // Boca como arco de esferitas. curve>0 sonríe, <0 enoja, 0 recta.
    const _mouth = (children, cy, fz, R, curve, color = '#5a2a2a') => {
        const n = 5, span = 0.42 * R, my = cy + 0.30 * R, rr = 0.06 * R;
        for (let i = 0; i < n; i++) {
            const t = (i / (n - 1)) * 2 - 1;                 // -1..1
            const x = t * span;
            const y = my - curve * (1 - t * t) * 0.22 * R;
            children.push(_ball(`M${i}`, x, y, fz * 0.99, rr, color, 6, 5));
        }
    };

    // Cabeza esférica + ojos estándar. Devuelve { R, cy, fz, skin, children }.
    const _head = (u, o = {}) => {
        const R   = (o.r || 52) * u;
        const cy  = -R;                       // centro de la cabeza (descansa en el suelo)
        const fz  = R * 0.84;                 // profundidad frontal de los rasgos
        const skin = o.skin || '#ffd83d';
        const eyeC = o.eyeColor || '#2a2a2a';
        const children = [ _ball('Head', 0, cy, 0, R, skin, 22, 18) ];
        if (o.eyes !== false) {
            const eo = (o.eyeSpread || 0.32) * R;
            const ey = cy - (o.eyeRaise || 0.10) * R;
            const es = (o.eyeSize  || 0.11) * R;
            children.push(_ball('EyeL', -eo, ey, fz, es, eyeC, 8, 6));
            children.push(_ball('EyeR',  eo, ey, fz, es, eyeC, 8, 6));
        }
        return { R, cy, fz, skin, children };
    };

    const recipeGrin = (u) => {
        const f = _head(u);
        _mouth(f.children, f.cy, f.fz, f.R, 1, '#5a2a2a');
        return { color: f.skin, children: f.children };
    };

    const recipeNeutral = (u) => {
        const f = _head(u);
        _mouth(f.children, f.cy, f.fz, f.R, 0);
        return { color: f.skin, children: f.children };
    };

    const recipeSad = (u) => {
        const f = _head(u);
        _mouth(f.children, f.cy, f.fz, f.R, -1, '#4a3a6a');
        f.children.push(_ball('Tear', -0.30 * f.R, f.cy + 0.02 * f.R, f.fz * 0.96, 0.07 * f.R, '#4fc3f7', 8, 6));
        return { color: f.skin, children: f.children };
    };

    const recipeCool = (u) => {
        const f = _head(u, { eyes: false });
        const gy = f.cy - 0.08 * f.R;
        f.children.push({ type: 'Cube', id: 'Visor', pos: { x: 0, y: gy, z: f.fz * 0.98 }, rot: { x: 0, y: 0, z: 0 },
            scale: { x: 0.9 * f.R / 50, y: 0.26 * f.R / 50, z: 0.08 * f.R / 50 }, color: '#15151c' });
        f.children.push(_ball('LensL', -0.30 * f.R, gy, f.fz, 0.16 * f.R, '#0a0a12', 8, 6));
        f.children.push(_ball('LensR',  0.30 * f.R, gy, f.fz, 0.16 * f.R, '#0a0a12', 8, 6));
        _mouth(f.children, f.cy, f.fz, f.R, 0.6, '#5a2a2a');
        return { color: f.skin, children: f.children };
    };

    const recipeLove = (u) => {
        const f = _head(u, { eyes: false });
        const heart = (id, cx) => {
            f.children.push(_ball(id + 'a', cx - 0.06 * f.R, f.cy - 0.14 * f.R, f.fz, 0.09 * f.R, '#ff5277', 6, 5));
            f.children.push(_ball(id + 'b', cx + 0.06 * f.R, f.cy - 0.14 * f.R, f.fz, 0.09 * f.R, '#ff5277', 6, 5));
            f.children.push(_ball(id + 'c', cx,             f.cy - 0.02 * f.R, f.fz, 0.10 * f.R, '#ff5277', 6, 5));
        };
        heart('HL', -0.30 * f.R); heart('HR', 0.30 * f.R);
        _mouth(f.children, f.cy, f.fz, f.R, 1, '#5a2a2a');
        return { color: f.skin, children: f.children };
    };

    const recipeSurprised = (u) => {
        const f = _head(u);
        f.children.push({ type: 'Torus', id: 'Mouth', pos: { x: 0, y: f.cy + 0.30 * f.R, z: f.fz * 0.97 },
            rot: { x: Math.PI / 2, y: 0, z: 0 }, scale: { x: 0.012 * f.R, y: 0.012 * f.R, z: 0.012 * f.R },
            color: '#5a2a2a', params: { detailX: 12, detailY: 8 } });
        return { color: f.skin, children: f.children };
    };

    const recipeRobot = (u) => {
        const R = 50 * u, cy = -R, fz = R * 0.9, metal = '#9aa7b4';
        const children = [
            { type: 'Cube', id: 'Head', pos: { x: 0, y: cy, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: R * 1.6 / 50, y: R * 1.5 / 50, z: R * 1.4 / 50 }, color: metal },
            _ball('EyeL', -0.28 * R, cy - 0.08 * R, fz, 0.12 * R, '#37d6ff', 8, 6),
            _ball('EyeR',  0.28 * R, cy - 0.08 * R, fz, 0.12 * R, '#37d6ff', 8, 6),
            { type: 'Cube', id: 'Mouth', pos: { x: 0, y: cy + 0.32 * R, z: fz }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.7 * R / 50, y: 0.12 * R / 50, z: 0.06 * R / 50 }, color: '#2b2f36' },
            { type: 'Cylinder', id: 'Antenna', pos: { x: 0, y: cy - 0.95 * R, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.05 * R / 25, y: 0.5 * R / 50, z: 0.05 * R / 25 }, color: '#6b7782' },
            _ball('Bulb', 0, cy - 1.15 * R, 0, 0.10 * R, '#ff5277', 8, 6)
        ];
        return { color: metal, children };
    };

    const recipeGhost = (u) => {
        const R = 52 * u, cy = -R, fz = R * 0.82, white = '#f4f6ff';
        const children = [
            _ball('Head', 0, cy, 0, R, white, 18, 14),
            { type: 'Cylinder', id: 'Body', pos: { x: 0, y: cy + 0.5 * R, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: R / 25, y: 0.7 * R / 50, z: R / 25 }, color: white, params: { detailX: 16, detailY: 1 } },
            _ball('EyeL', -0.28 * R, cy - 0.05 * R, fz, 0.10 * R, '#1c1c28', 8, 6),
            _ball('EyeR',  0.28 * R, cy - 0.05 * R, fz, 0.10 * R, '#1c1c28', 8, 6),
            _ball('Mouth', 0, cy + 0.22 * R, fz, 0.12 * R, '#1c1c28', 8, 6)
        ];
        for (let i = 0; i < 3; i++) children.push(_ball('Foot' + i, (i - 1) * 0.5 * R, cy + 0.95 * R, 0, 0.28 * R, white, 10, 8));
        return { color: white, children };
    };

    const recipeAlien = (u) => {
        const R = 46 * u, cy = -R * 1.1, fz = R * 0.8, green = '#7ed957';
        const children = [
            { type: 'Ellipsoid', id: 'Head', pos: { x: 0, y: cy, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: R * 1.2 / 40, y: R * 1.4 / 28, z: R * 1.1 / 32 }, color: green, params: { detailX: 18, detailY: 14 } },
            { type: 'Ellipsoid', id: 'EyeL', pos: { x: -0.32 * R, y: cy + 0.05 * R, z: fz }, rot: { x: 0, y: 0.4, z: 0.3 }, scale: { x: 0.4, y: 0.7, z: 0.3 }, color: '#101018', params: { detailX: 8, detailY: 6 } },
            { type: 'Ellipsoid', id: 'EyeR', pos: { x:  0.32 * R, y: cy + 0.05 * R, z: fz }, rot: { x: 0, y: -0.4, z: -0.3 }, scale: { x: 0.4, y: 0.7, z: 0.3 }, color: '#101018', params: { detailX: 8, detailY: 6 } }
        ];
        return { color: green, children };
    };

    const recipeSkull = (u) => {
        const R = 50 * u, cy = -R, fz = R * 0.82, bone = '#eceae0';
        const children = [
            _ball('Cranium', 0, cy, 0, R, bone, 20, 16),
            { type: 'Cube', id: 'Jaw', pos: { x: 0, y: cy + 0.6 * R, z: 0.1 * R }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.9 * R / 50, y: 0.5 * R / 50, z: 0.8 * R / 50 }, color: bone },
            { type: 'Sphere', id: 'SockL', pos: { x: -0.28 * R, y: cy - 0.02 * R, z: fz }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.16 * R / 30, y: 0.18 * R / 30, z: 0.12 * R / 30 }, color: '#15151a', params: { detailX: 10, detailY: 8 } },
            { type: 'Sphere', id: 'SockR', pos: { x:  0.28 * R, y: cy - 0.02 * R, z: fz }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.16 * R / 30, y: 0.18 * R / 30, z: 0.12 * R / 30 }, color: '#15151a', params: { detailX: 10, detailY: 8 } },
            { type: 'Cube', id: 'Nose', pos: { x: 0, y: cy + 0.18 * R, z: fz }, rot: { x: 0, y: 0, z: Math.PI / 4 }, scale: { x: 0.12 * R / 50, y: 0.12 * R / 50, z: 0.06 * R / 50 }, color: '#15151a' }
        ];
        for (let i = 0; i < 4; i++) children.push({ type: 'Cube', id: 'Tooth' + i, pos: { x: (i - 1.5) * 0.16 * R, y: cy + 0.66 * R, z: 0.42 * R }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.1 * R / 50, y: 0.18 * R / 50, z: 0.08 * R / 50 }, color: '#ffffff' });
        return { color: bone, children };
    };

    // ─────────────────────────────────────────────────────────────────
    //  Registry — maps type names to recipe functions
    // ─────────────────────────────────────────────────────────────────
    const RECIPES = {
        // Faces 😀
        Grin:         recipeGrin,
        Neutral:      recipeNeutral,
        Sad:          recipeSad,
        Cool:         recipeCool,
        Love:         recipeLove,
        Surprised:    recipeSurprised,
        Robot:        recipeRobot,
        Ghost:        recipeGhost,
        Alien:        recipeAlien,
        Skull:        recipeSkull,
        // Existing
        Ramp:         recipeRamp,
        Cone:         recipeCone,
        Tree:         recipeTree,
        Bldg:         recipeBuilding,
        Rock:         recipeRock,
        Chair:        recipeChair,
        TrafficLight: recipeTrafficLight,
        Bike:         recipeBicycle,
        House:        recipeHouse,
        Temple:       recipeTemple,
        Door:         recipeDoor,
        Flag:         recipeFlag,
        Barrier:      recipeBarrier,
        Barrel:       recipeBarrel,
        GasPump:      recipeGasPump,
        Pine:         recipePine,
        Palm:         recipePalm,
        Sign:         recipeSign,
        TrashCan:     recipeTrashCan,
        BusStop:      recipeBusStop,
        // New — Nature
        Bush:         recipeBush,
        Flower:       recipeFlower,
        Mushroom:     recipeMushroom,
        Cactus:       recipeCactus,
        Boulder:      recipeBoulder,
        // New — Urban
        Fountain:     recipeFountain,
        StreetLamp:   recipeStreetLamp,
        Bench:        recipeBench,
        // New — Transit
        Hydrant:      recipeHydrant,
        // New — Props
        Crate:        recipeCrate,
        Lantern:      recipeLantern,
        // New — Fun
        Tent:         recipeTent,
        Balloon:      recipeBalloon,
        Torch:        recipeTorch,
        Crystal:      recipeCrystal
    };

    // ─────────────────────────────────────────────────────────────────
    //  CATEGORIES — emoji-keyboard style grouping
    //  Each category: { id, label, emoji }. META maps type → { emoji, cat }.
    // ─────────────────────────────────────────────────────────────────
    const CATEGORIES = [
        { id: 'faces',   label: 'Caras',      emoji: '😀' },
        { id: 'nature',  label: 'Naturaleza', emoji: '🌿' },
        { id: 'urban',   label: 'Urbano',     emoji: '🏙️' },
        { id: 'transit', label: 'Tránsito',   emoji: '🚦' },
        { id: 'props',   label: 'Objetos',    emoji: '📦' },
        { id: 'fun',     label: 'Diversión',  emoji: '🎪' }
    ];

    const META = {
        // Faces 😀
        Grin:      { emoji: '😀', cat: 'faces' },
        Neutral:   { emoji: '😐', cat: 'faces' },
        Sad:       { emoji: '😢', cat: 'faces' },
        Cool:      { emoji: '😎', cat: 'faces' },
        Love:      { emoji: '😍', cat: 'faces' },
        Surprised: { emoji: '😮', cat: 'faces' },
        Robot:     { emoji: '🤖', cat: 'faces' },
        Ghost:     { emoji: '👻', cat: 'faces' },
        Alien:     { emoji: '👽', cat: 'faces' },
        Skull:     { emoji: '💀', cat: 'faces' },
        // Nature 🌿
        Tree:     { emoji: '🌳', cat: 'nature' },
        Pine:     { emoji: '🌲', cat: 'nature' },
        Palm:     { emoji: '🌴', cat: 'nature' },
        Rock:     { emoji: '🪨', cat: 'nature' },
        Bush:     { emoji: '🌿', cat: 'nature' },
        Flower:   { emoji: '🌷', cat: 'nature' },
        Mushroom: { emoji: '🍄', cat: 'nature' },
        Cactus:   { emoji: '🌵', cat: 'nature' },
        Boulder:  { emoji: '🗿', cat: 'nature' },
        // Urban 🏙️
        Bldg:     { emoji: '🏢', cat: 'urban' },
        House:    { emoji: '🏠', cat: 'urban' },
        Temple:   { emoji: '🏛️', cat: 'urban' },
        Fountain: { emoji: '⛲', cat: 'urban' },
        StreetLamp:{ emoji: '💡', cat: 'urban' },
        Bench:    { emoji: '🪑', cat: 'urban' },
        // Transit 🚦
        TrafficLight: { emoji: '🚦', cat: 'transit' },
        Cone:     { emoji: '⚠️', cat: 'transit' },
        Barrier:  { emoji: '🚧', cat: 'transit' },
        Sign:     { emoji: '🪧', cat: 'transit' },
        BusStop:  { emoji: '🚏', cat: 'transit' },
        GasPump:  { emoji: '⛽', cat: 'transit' },
        Hydrant:  { emoji: '🧯', cat: 'transit' },
        Bike:     { emoji: '🚲', cat: 'transit' },
        // Props 📦
        Chair:    { emoji: '🪑', cat: 'props' },
        Barrel:   { emoji: '🛢️', cat: 'props' },
        TrashCan: { emoji: '🗑️', cat: 'props' },
        Door:     { emoji: '🚪', cat: 'props' },
        Flag:     { emoji: '🏁', cat: 'props' },
        Ramp:     { emoji: '📐', cat: 'props' },
        Crate:    { emoji: '📦', cat: 'props' },
        Lantern:  { emoji: '🏮', cat: 'props' },
        // Fun 🎪
        Tent:     { emoji: '⛺', cat: 'fun' },
        Balloon:  { emoji: '🎈', cat: 'fun' },
        Torch:    { emoji: '🔥', cat: 'fun' },
        Crystal:  { emoji: '💎', cat: 'fun' }
    };

    // ─────────────────────────────────────────────────────────────────
    //  Public API
    // ─────────────────────────────────────────────────────────────────
    return {
        /**
         * Spawn a prefab into the modeller scene.
         * @param {string} type  - One of PrefabLibrary.types()
         * @param {Modeller} m   - Modeller instance (provides _nextName, _pushGroup, etc.)
         * @returns {object|null} The created scene object, or null if type unknown.
         */
        spawn(type, m) {
            const recipe = RECIPES[type];
            if (!recipe) { console.warn('[PrefabLibrary] Unknown prefab type:', type); return null; }
            const u = humanScale();
            const { color, children, pos } = recipe(u);
            const id = m._nextName(type);
            return m._pushGroup(id, color, children, pos);
        },

        /** List of all registered prefab type names. */
        types() { return Object.keys(RECIPES); },

        /** Category metadata (ordered like an emoji keyboard). */
        categories() { return CATEGORIES.slice(); },

        /** Per-type metadata map: type → { emoji, cat }. */
        META,

        /** Emoji for a type (📦 fallback). */
        emojiFor(type) { return (META[type] && META[type].emoji) || '📦'; },

        /** Category id for a type ('props' fallback). */
        categoryFor(type) { return (META[type] && META[type].cat) || 'props'; },

        /** Category id from an asset id like 'Tree_1' → 'nature'. */
        categoryForId(id) {
            if (!id) return 'props';
            const base = String(id).split('_')[0];
            return this.categoryFor(base);
        },

        /** { categoryId: [typeName, ...] } in category order. */
        typesByCategory() {
            const out = {};
            CATEGORIES.forEach((c) => { out[c.id] = []; });
            Object.keys(RECIPES).forEach((t) => {
                const cat = this.categoryFor(t);
                (out[cat] = out[cat] || []).push(t);
            });
            return out;
        },

        /**
         * Build a standalone AssetDefinition for a prefab type WITHOUT a
         * Modeller — used to seed AssetRegistry so PLAY/MAPS always have the
         * full prefab catalog even before the MODELS studio is opened.
         * @param {string} type
         * @returns {object|null} { id, name, emoji, tags, model }
         */
        buildDefaultAsset(type) {
            const recipe = RECIPES[type];
            if (!recipe) return null;
            const u = humanScale();
            const { color, children, pos } = recipe(u);
            const id = `${type}_1`;
            return {
                id, name: id, emoji: this.emojiFor(type),
                tags: ['cat:' + this.categoryFor(type)],
                model: {
                    id, type: 'Group',
                    pos: pos || { x: 0, y: 0, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 },
                    color, children
                }
            };
        },

        /** Build default AssetDefinitions for every prefab type. */
        buildDefaultAssets() {
            return Object.keys(RECIPES).map((t) => this.buildDefaultAsset(t)).filter(Boolean);
        }
    };
})();

if (typeof window !== 'undefined') window.PrefabLibrary = PrefabLibrary;
