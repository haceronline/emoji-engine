// src/core/MapPresets.js
// The maps the engine ships with, drawn as text: 8 rows of 8 characters.
//
//   S start   G goal   * gem   P person   # wall   D door
//   . stone   , grass   : sand   w wood   r road   ~ water   (space) nothing
//   - covered by the bigger model that starts above or to its left
//   any other letter is a model: see MODELS below, or a map's own `models`
//
// A model stands on whatever ground is closest to it. `toCells()` turns a map
// into the cells MAPS edits and PLAY loads: { type, x, y, w, h, rot, ground }.

(function () {
    'use strict';

    const GROUND = { '.': 'floor', ',': 'grass', ':': 'sand', w: 'wood', r: 'road', '~': 'water' };
    const GROUNDS = new Set(Object.values(GROUND));
    const GAME = { S: 'spawn', G: 'objective', '*': 'collectible', P: 'npc', '#': 'wall', D: 'interior_door' };

    // letter: [model, quarter turns, width, height, ground]
    const MODELS = {
        t: ['Tree'], p: ['Pine'], y: ['Palm'], b: ['Birch'], u: ['Bush'], f: ['Flower'], m: ['Mushroom'], c: ['Cactus'], O: ['Boulder'], o: ['Rock'], g: ['Log'],
        B: ['Bldg'], H: ['House', 0, 2, 2], s: ['Shop', 0, 2, 1], F: ['Fountain', 0, 2, 2], A: ['Arch'], K: ['Tank'], C: ['Crate'], j: ['Tent'], x: ['Campfire'],
        l: ['StreetLamp'], L: ['Lantern'], e: ['Bench'], v: ['Vending'], k: ['Kiosk'], M: ['Mailbox'], n: ['Cone'], T: ['Tires'],
        '=': ['Bridge', 0, 1, 1, 'water'], '%': ['Bridge', 1, 1, 1, 'water']
    };

    const map = (id, name, mode, emoji, description, rows, models = {}) => {
        const preset = { id, name, mode, emoji, description, rows, models };
        preset.cells = cellsOf(preset);
        return preset;
    };

    function nearestGround(rows, x, y) {
        for (let r = 1; r < 8; r++) {
            const count = {};
            for (let j = y - r; j <= y + r; j++) for (let i = x - r; i <= x + r; i++) {
                const g = GROUND[(rows[j] || '')[i]];
                if (g && g !== 'water') count[g] = (count[g] || 0) + 1;
            }
            const best = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
            if (best) return best;
        }
        return 'floor';
    }

    function cellsOf({ rows, models }) {
        const cells = [];
        rows.forEach((row, y) => [...row].forEach((ch, x) => {
            if (ch === ' ' || ch === '-') return;
            if (GROUND[ch] && !models[ch]) { cells.push({ type: GROUND[ch], x, y }); return; }
            const ground = nearestGround(rows, x, y);
            if (GAME[ch]) { cells.push({ type: GAME[ch], x, y, ground }); return; }
            const [name, rot = 0, w = 1, h = 1, own] = models[ch] || MODELS[ch];
            cells.push({ type: `${name}_1`, x, y, w, h, rot, ground: own || ground });
        }));
        return cells;
    }

    const ALL = [
        // ── On foot ─────────────────────────────────────────────────────
        map('walker-sunset-plaza', 'Sunset Plaza', 'WALKER', '🌅', 'Shops, trees and a fountain. The goal waits by the north side.', [
            's-Bs-Bs-',
            'l..G...*',
            't,u..u,t',
            'E..F-..Q',
            'E..--..Q',
            't,u..u,t',
            '*..P...l',
            'uM.S..vu'
        ], { E: ['Bench', 1], Q: ['Bench', 3], v: ['Vending', 2], M: ['Mailbox', 2] }),

        map('walker-park-path', 'Park Path', 'WALKER', '🌳', 'A pond, a bridge and two goals in opposite corners.', [
            'pbpptpbp',
            'pG..,*,p',
            't,.,~~,b',
            'u,..==.Q',
            'p,.,~~.p',
            'tf.P,,.t',
            'p,S.g,Gp',
            'bpubptpp'
        ], { Q: ['Bench', 3] }),

        map('walker-rooftop', 'Rooftop', 'WALKER', '🌇', 'Two terraces and one narrow bridge over the pool.', [
            'aaaaaaaa',
            'iK*wwuGi',
            'iYwwwPwi',
            '~~~%~~~~',
            '~~~%~~~~',
            'iqwwww*i',
            'iUwSwoLi',
            'aaaaaaaa'
        ], { a: ['Railing'], i: ['Railing', 1], Y: ['Table'], q: ['Plant'], U: ['Arcade', 1], o: ['Sofa', 2], u: ['Plant'] }),

        map('walker-laberinto', 'Labyrinth', 'WALKER', '🌀', 'Two barriers force a zigzag from north to south.', [
            '########',
            '#S,,,,L#',
            '######,#',
            '#*,,,,,#',
            '#,######',
            '#,,,,P,#',
            '#L#f#*G#',
            '########'
        ]),

        map('walker-dos-mundos', 'Two Worlds', 'WALKER', '🌗', 'One wall between the forest and the city. Find the way through.', [
            'ptpp#BkB',
            'pG,j#..v',
            'p,x,#l.M',
            'b,,,...*',
            'pf,g#...',
            'to,P#.V-',
            'u*,,#S.l',
            'pbup#uks'
        ], { v: ['Vending', 3], M: ['Mailbox', 3], V: ['Bike', 0, 2, 1], s: ['Bldg'] }),

        map('walker-desert-camp', 'Desert Camp', 'WALKER', '🏜️', 'Cross the oasis and warm up by the fire.', [
            'OcOOcOOO',
            'O:*:::GO',
            'c::::A:c',
            'O~~:::::',
            'y~~:x:PO',
            'O:y:j-:O',
            'c::S--*N',
            'OOcOcOOO'
        ], { j: ['Tent', 3, 2, 2], N: ['Barrel'], }),

        map('walker-harbor', 'Harbor', 'WALKER', '⚓', 'Containers on one side, water on the other. Walk out on the pier.', [
            'XXKX~~~~',
            '--.-~~Gw',
            '*....www',
            'XC.C~~~~',
            '-..P~w*~',
            'C.X..w~~',
            'KS-.~~~~',
            'CC.l~~~~'
        ], { X: ['Container', 0, 1, 2] }),

        map('walker-loft', 'Loft', 'WALKER', '🛋️', 'Two rooms, one doorway. Who left the lamp on?', [
            '########',
            '#bhNwhd#',
            '#-wwwwc#',
            '#*wwwwG#',
            '###w####',
            '#VwwY*q#',
            '#twSwwP#',
            '########'
        ], { b: ['Bed', 0, 1, 2], h: ['Shelf'], N: ['FloorLamp'], d: ['Desk'], c: ['Chair', 2], V: ['TV', 1], Y: ['Sofa', 3], q: ['Plant'], t: ['Table'] }),

        // ── At the wheel ────────────────────────────────────────────────
        map('drift-neon-speedway', 'Neon Speedway', 'DRIFT', '🏎️', 'A walled oval with a garage in the middle and cones on the corners.', [
            '########',
            '#nrrrrn#',
            '#rrrrrr#',
            '#rrH-rr#',
            '#rr--rr#',
            '#rrrrrr#',
            '#nSrrGn#',
            '########'
        ]),

        map('drift-city-sprint', 'City Sprint', 'DRIFT', '🏙️', 'A street circuit between towers, with tight corners.', [
            'BtBkBtBB',
            'BrrrrrrB',
            'lr,fu,rt',
            'BrrGr,rB',
            'tu,ur,rl',
            'B,t,r,rB',
            'uuM,rSru',
            'tuultuut'
        ]),

        map('drift-desert-rally', 'Desert Rally', 'DRIFT', '🌵', 'Loose sand, tall rocks and one long loop.', [
            'OOcOOcOO',
            'O:rrrr:O',
            'crr::rrO',
            'Or:Ty:rc',
            'Gr:oT:rO',
            'crr::rrO',
            'O:rSrr:c',
            'OOOcOOOO'
        ])
    ];

    /** Final cells of a preset: one thing per square, each with its ground. */
    function toCells(preset) {
        const grid = {};
        (preset.cells || []).forEach((c) => {
            const cell = { w: 1, h: 1, rot: 0, ...c };
            const key = `${c.x}_${c.y}`, old = grid[key];
            if (old && GROUNDS.has(old.type) && !GROUNDS.has(cell.type)) cell.ground = cell.ground || old.type;
            else if (old && GROUNDS.has(cell.type) && !GROUNDS.has(old.type)) { old.ground = old.ground || cell.type; return; }
            grid[key] = cell;
        });
        return Object.values(grid);
    }

    window.MapPresets = {
        GROUNDS,
        toCells,
        getAll() { return ALL.slice(); },
        getByMode(mode) { return ALL.filter((p) => p.mode === mode); },
        getById(id) { return ALL.find((p) => p.id === id) || null; }
    };
})();
