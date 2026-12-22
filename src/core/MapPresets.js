// src/core/MapPresets.js
// The maps the engine ships with, drawn as text: 8 rows of 8 plots.
//
//   . stone   , grass   : sand   w wood   r street   ~ water   # wall
//   any other letter is a ready-made plot (see ZONE below and MapZones.js)
//
// A second drawing of the same size puts life on top:
//   S start   G goal   * gem   P person   D door
//
// `toCells()` turns a map into what MAPS edits and PLAY loads.

(function () {
    'use strict';

    const GROUND = { '.': 'floor', ',': 'grass', ':': 'sand', w: 'wood', r: 'road', '~': 'water' };
    const GROUNDS = new Set(Object.values(GROUND));
    const GAME = { S: 'spawn', G: 'objective', '*': 'collectible', P: 'npc', D: 'interior_door' };
    const ZONE = {
        T: 'tower', H: 'homes', s: 'shops', F: 'plaza', p: 'park', f: 'forest', b: 'beach', d: 'desert', c: 'camp', R: 'ruins', m: 'market',
        y: 'yard', k: 'parking', g: 'garage', l: 'lake', L: 'living', B: 'bedroom', A: 'arcade'
    };

    const map = (id, name, mode, emoji, description, rows, life, around) => {
        const preset = { id, name, mode, emoji, description, rows, life, around };
        let cells = null;                       // furnished the first time it is needed
        Object.defineProperty(preset, 'cells', { enumerable: true, get: () => cells || (cells = cellsOf(preset)) });
        return preset;
    };

    /** Turn a plot so that its front looks at a street (or at a path, or at the middle). */
    function facing(rows, x, y) {
        const near = [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([a, b]) => (rows[y + b] || '')[x + a]);
        for (const open of ['r', '.w', ',:', 'FpkbcR']) { const i = near.findIndex((c) => c && open.includes(c)); if (i >= 0) return i; }
        return 0;
    }

    const plot = (zone, x, y, turn) => {
        const def = MapZones.get(zone);
        return { type: def.ground, zone, x, y, w: 1, h: 1, rot: 0, sub: MapZones.furnish(zone, Math.floor(MapZones.hash(x, y, 1) * 8), def.solo ? 0 : turn) };
    };

    function cellsOf({ rows, life }) {
        const cells = [];
        rows.forEach((row, y) => [...row].forEach((ch, x) => {
            if (ch === ' ') return;
            const cell = ch === '#' ? { type: 'wall', x, y, ground: groundNear(rows, x, y) } : GROUND[ch] ? { type: GROUND[ch], x, y } : plot(ZONE[ch], x, y, facing(rows, x, y));
            cells.push(cell);
            [...((life[y] || '')[x] || ' ').trim()].forEach((mark) => {
                cell.sub = cell.sub || [];
                const street = cell.type === 'road' && !cell.zone;
                cell.sub.push({ type: GAME[mark], ...MapZones.freeTile(cell.sub, 1, street ? [3.5, 3.5] : undefined), w: 1, h: 1, rot: 0 });
            });
        }));
        return cells;
    }

    function groundNear(rows, x, y) {
        for (const [a, b] of [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const g = GROUND[(rows[y + b] || '')[x + a]]; if (g && g !== 'water') return g; }
        return 'floor';
    }

    const ALL = [
        // ── On foot ─────────────────────────────────────────────────────
        map('walker-sunset-plaza', 'Sunset Plaza', 'WALKER', '🌅', 'Shops, homes and a big fountain. The flag is across town.', [
            'TTrsTrTH',
            'TprssrHp',
            'rrrrrrrr',
            'smrFprHH',
            'sprpFrHp',
            'rrrrrrrr',
            'HprTTrkT',
            'HHrsTrTp'
        ], [
            '     G  ',
            ' *      ',
            '*  P   *',
            '   *   P',
            ' P  *   ',
            '  S   * ',
            ' *      ',
            '   P    '
        ]),

        map('walker-park-path', 'Park Path', 'WALKER', '🌳', 'A lake in the middle and two flags at opposite ends.', [
            'ffpffppf',
            'p,,,p,,p',
            'f,l~~l,f',
            'p,~~~~,p',
            'R,~~~~,c',
            'p,l~~l,f',
            'f,,p,,,p',
            'ffppffHf'
        ], [
            '        ',
            ' G  * P ',
            '      * ',
            '*      *',
            '*     P ',
            ' P     *',
            ' S *  G ',
            '        '
        ]),

        map('walker-rooftop', 'Port Town', 'WALKER', '⚓', 'Cranes of containers on one side, wooden piers on the other.', [
            'yyr~~~~~',
            'yyrwwww~',
            'rrr~~~w~',
            'yyrw~~~~',
            'gkrwwww~',
            'rrr~~~w~',
            'TsrmF~~~',
            'TTrsH~~~'
        ], [
            '        ',
            '  *  *  ',
            '      G ',
            '  *     ',
            '    * * ',
            'P       ',
            '  * P   ',
            '  S     '
        ], 'sea'),

        map('walker-laberinto', 'Labyrinth', 'WALKER', '🌀', 'High walls and only one way through.', [
            '########',
            '#,pf,fp#',
            '#####,##',
            '#fp,pRp#',
            '#p######',
            '#fp,fpf#',
            '#c##p#p#',
            '########'
        ], [
            '        ',
            ' S * *  ',
            '        ',
            ' * P *  ',
            '        ',
            ' * *    ',
            '    * G ',
            '        '
        ], 'hills'),

        map('walker-dos-mundos', 'Two Worlds', 'WALKER', '🌗', 'A wall between the forest and the city. Find the opening.', [
            'fffp#TTT',
            'f,,,#rrr',
            'fc,f#rsm',
            ',,,,,rrr',
            'f,Rf#rFk',
            'p,,,#rrr',
            'fp,l#TsT',
            'ffff#TTT'
        ], [
            '        ',
            ' G P  * ',
            ' *      ',
            '*  *   *',
            '      * ',
            ' *P    S',
            '   *    ',
            '        '
        ], 'city'),

        map('walker-desert-camp', 'Desert Oasis', 'WALKER', '🏜️', 'Cross the dunes, rest by the water, find the ruins.', [
            'dddddddd',
            'd:::d::d',
            'd:b~~b:d',
            '::~~~~::',
            'd:b~~b:R',
            'd:::c::d',
            'dd:::d:d',
            'dddddddd'
        ], [
            '        ',
            ' G *  * ',
            '*     P ',
            '*      *',
            ' P     *',
            '  * *   ',
            '  S   * ',
            '        '
        ], 'desert'),

        map('walker-harbor', 'Island', 'WALKER', '🏝️', 'A beach all around and a village in the middle.', [
            '~~~~~~~~',
            '~bb::bb~',
            '~brrrrb~',
            '~:rmHr:~',
            '~brFpr:w',
            '~brrrrbw',
            '~bb::bb~',
            '~~~~~~~~'
        ], [
            '        ',
            ' *  G * ',
            '   *    ',
            ' P  P  ',
            ' * *   *',
            '  *   *P',
            '  * S * ',
            '        '
        ], 'sea'),

        map('walker-loft', 'Giant House', 'WALKER', '🛋️', 'Eight rooms and a game room. Who left the lamp on?', [
            '########',
            '#LA#BLA#',
            '#wL#wAL#',
            '#B##w###',
            '#LwAwLw#',
            '#Bw#wAB#',
            '#LB#LwA#',
            '########'
        ], [
            '        ',
            ' *  * * ',
            ' P   *  ',
            '        ',
            '   *    ',
            ' * PS * ',
            ' G*    *',
            '        '
        ], 'hills'),

        // ── At the wheel ────────────────────────────────────────────────
        map('drift-neon-speedway', 'Neon Speedway', 'DRIFT', '🏎️', 'A wide oval around the garages. Learn to slide here.', [
            'TTsTTsTT',
            'TrrrrrrT',
            'srgkkgrs',
            'Trkp,krT',
            'TrkFpkrT',
            'srgkkgrs',
            'TrrrrrrT',
            'TTsTTsTT'
        ], [
            '        ',
            ' G  G G ',
            '        ',
            '      G ',
            ' G      ',
            '        ',
            ' G S  G ',
            '        '
        ], 'city'),

        map('drift-city-sprint', 'City Sprint', 'DRIFT', '🏙️', 'A street circuit between towers, with tight corners.', [
            'TTTsTTTT',
            'TrrrrTsT',
            'srTsrrrT',
            'TrrTpFrs',
            'TTrsmprT',
            'srrTrrrT',
            'TrrrrTTs',
            'TTsTTTTT'
        ], [
            '        ',
            ' G  G   ',
            '      G ',
            '        ',
            '      G ',
            ' G  G   ',
            '   S    ',
            '        '
        ], 'city'),

        map('drift-desert-rally', 'Desert Rally', 'DRIFT', '🌵', 'One long loop between dunes and an oasis.', [
            'dddddddd',
            'drrrrrrd',
            'dr:dd:rd',
            'drrr:brd',
            'dddr:~rd',
            'drrr:brd',
            'drdddcrd',
            'drrrrrrd'
        ], [
            '        ',
            ' G  G G ',
            '        ',
            ' G    G ',
            '   G    ',
            ' G      ',
            '        ',
            '   S  G '
        ], 'desert')
    ];

    /** The cells of a preset: one per plot, each with what stands inside (`sub`). */
    function toCells(preset) {
        const grid = {};
        (preset.cells || []).forEach((c) => {
            const cell = { w: 1, h: 1, rot: 0, ...c }, key = `${c.x}_${c.y}`, old = grid[key];
            if (old && GROUNDS.has(old.type) && !GROUNDS.has(cell.type)) cell.ground = cell.ground || old.type;
            else if (old && GROUNDS.has(cell.type) && !GROUNDS.has(old.type)) { old.ground = old.ground || cell.type; return; }
            if (cell.sub) cell.sub = cell.sub.map((s) => ({ ...s }));
            grid[key] = cell;
        });
        return Object.values(grid);
    }

    window.MapPresets = {
        GROUNDS,
        toCells, plot, facing,
        getAll() { return ALL.slice(); },
        getByMode(mode) { return ALL.filter((p) => p.mode === mode); },
        getById(id) { return ALL.find((p) => p.id === id) || null; }
    };
})();
