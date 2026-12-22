// src/core/MapPresets.js
// The maps the engine ships with, drawn as text: 8 rows of 8 plots.
//
//   . stone   , grass   : sand   w wood   r street   ~ water   # wall
//   any other letter is a ready-made plot (see ZONE below and MapZones.js)
//
// A second drawing of the same size puts life on top:
//   S start   G goal   * gem   P person   D door
//
// `toCells()` turns a map into what MAP edits and PLAY loads.

(function () {
    'use strict';

    const GROUND = { '.': 'floor', ',': 'grass', ':': 'sand', w: 'wood', r: 'road', '~': 'water' };
    const GROUNDS = new Set(Object.values(GROUND));
    const GAME = { S: 'spawn', G: 'objective', '*': 'collectible', P: 'npc', D: 'interior_door' };
    const ZONE = {
        T: 'tower', H: 'homes', s: 'shops', F: 'plaza', p: 'park', f: 'forest', b: 'beach', d: 'desert', c: 'camp', R: 'ruins', m: 'market',
        y: 'yard', k: 'parking', g: 'garage', l: 'lake', L: 'living', B: 'bedroom', A: 'arcade'
    };

    // The light of a map: sky from top to bottom, sun, light in the shade, how far you see.
    const MOODS = {
        sunset: { top: [62, 118, 204], low: [242, 222, 204], sun: [255, 244, 214], shade: [95, 100, 118] },
        day: { top: [52, 140, 226], low: [206, 234, 250], sun: [255, 250, 232], shade: [98, 106, 120] },
        golden: { top: [214, 112, 84], low: [255, 214, 150], sun: [255, 214, 160], shade: [104, 88, 96] },
        mist: { top: [120, 158, 160], low: [214, 228, 214], sun: [226, 236, 206], shade: [92, 108, 104], fog: 3600 },
        desert: { top: [80, 160, 214], low: [252, 226, 176], sun: [255, 238, 196], shade: [112, 100, 92] },
        snow: { top: [126, 166, 214], low: [236, 242, 250], sun: [255, 240, 226], shade: [104, 112, 134], fog: 4600 },
        night: { top: [12, 16, 52], low: [62, 58, 128], sun: [150, 170, 240], shade: [66, 70, 112], fog: 4200 },
        haunted: { top: [16, 20, 40], low: [70, 96, 104], sun: [130, 190, 190], shade: [58, 78, 92], fog: 2700 },
        neon: { top: [10, 8, 34], low: [128, 34, 118], sun: [180, 200, 255], shade: [70, 72, 95], fog: 5200, neon: true }
    };

    // What there is to do. `icons` is all the player reads.
    const QUESTS = {
        gems: { icons: '💎 → 🚩', goal: 'Collect every gem, then reach the flag.' },
        ghosts: { icons: '💎 → 🚩  💨👻', goal: 'Collect every gem, then reach the flag. Run from them, or jump on their heads.' },
        deliver: { icons: '📦 → 🚩  🔁', goal: 'Carry each box to the flag, one at a time.' },
        friends: { icons: '🙋 → 🎉', goal: 'Find everyone and take them to the party.' }
    };

    /** `extra`: { mood, quest, foes: [model, how many] } */
    const map = (id, name, mode, emoji, description, rows, life, around, extra = {}) => {
        const preset = { id, name, mode, emoji, description, rows, life, around, ...extra };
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
        ], 'city', { mood: 'day' }),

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
        ], 'hills', { mood: 'mist', quest: 'friends' }),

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
        ], 'sea', { mood: 'golden', quest: 'deliver' }),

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
        ], 'hills', { mood: 'haunted', quest: 'ghosts', foes: ['Ghost', 3] }),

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
        ], 'city', { mood: 'night', quest: 'ghosts', foes: ['Alien', 4] }),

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
        ], 'desert', { mood: 'desert', quest: 'ghosts', foes: ['Skull', 4] }),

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
        ], 'sea', { mood: 'sunset', quest: 'friends' }),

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
        ], 'hills', { mood: 'golden', quest: 'ghosts', foes: ['Robot', 3] }),

        map('walker-snow', 'Snow Village', 'WALKER', '⛄', 'The post office is closed: every parcel is yours to carry.', [
            'ffffffff',
            'fHHrsHff',
            'fp,r,,cf',
            'rrrrrrrr',
            'fHprF,Hf',
            'f,~r,HHf',
            'fc,rsp,f',
            'ffffffff'
        ], [
            '        ',
            ' *    * ',
            '    P   ',
            '   G   *',
            '  *   * ',
            '  P     ',
            '*  S    ',
            '        '
        ], 'snow', { mood: 'snow', quest: 'deliver' }),

        map('walker-ghost-town', 'Ghost Town', 'WALKER', '👻', 'Everyone left. Almost everyone.', [
            'fRff##RR',
            'fHrrrrHf',
            'R,rsTrpf',
            'ffrTFr,c',
            'c,rpsrRf',
            'fHrrrrHf',
            'fp,rR,pf',
            'RfffffRR'
        ], [
            '        ',
            ' *    * ',
            '     G  ',
            '      * ',
            ' *      ',
            ' *    * ',
            '  *S    ',
            '        '
        ], 'hills', { mood: 'haunted', quest: 'ghosts', foes: ['Ghost', 6] }),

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
        ], 'city', { mood: 'neon' }),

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
        ], 'city', { mood: 'golden' }),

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
        ], 'desert', { mood: 'desert' }),

        map('drift-harbor', 'Harbor Loop', 'DRIFT', '🚢', 'Between containers and the water. Do not look down.', [
            'yyyyyyy~',
            'yrrrrrry',
            'yr~~~wry',
            'yrrr~wry',
            '~~yr~krs',
            'srrr~Frs',
            'sr,~~,rT',
            'srrrrrrT'
        ], [
            '        ',
            ' G    G ',
            '        ',
            '        ',
            '      G ',
            ' G      ',
            '        ',
            ' G S  G '
        ], 'sea', { mood: 'sunset' }),

        map('drift-snow-pass', 'Snow Pass', 'DRIFT', '❄️', 'A mountain road under the pines.', [
            'ffffffff',
            'frrrrrff',
            'fr,,,rrf',
            'frrf,,rf',
            'ffrf,rrf',
            'frrf,rff',
            'fr,c,rrf',
            'frrrrrrf'
        ], [
            '        ',
            ' G   G  ',
            '        ',
            '      G ',
            '        ',
            ' G      ',
            '        ',
            ' G S  G '
        ], 'snow', { mood: 'snow' }),

        map('drift-forest-rally', 'Forest Rally', 'DRIFT', '🌲', 'Fog, a lake and seven corners.', [
            'ffffffff',
            'frrrffff',
            'fr,rrrrf',
            'fr,,,lrf',
            'frrrf,rf',
            'f,,r,,rf',
            'flfrrrrf',
            'ffffffff'
        ], [
            '        ',
            ' G      ',
            '      G ',
            '        ',
            ' G      ',
            '        ',
            '   GS G ',
            '        '
        ], 'hills', { mood: 'mist' })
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
        GROUNDS, MOODS, QUESTS,
        /** The map being played in a game: its light and what to do. */
        now(mode) {
            const p = (typeof MapService !== 'undefined' && MapService.activeMapId && api.getById(MapService.activeMapId(mode))) || {};
            return { mood: MOODS[p.mood || (mode === 'DRIFT' ? 'neon' : 'sunset')], quest: p.quest || 'gems', foes: p.foes || null };
        },
        toCells, plot, facing,
        getAll() { return ALL.slice(); },
        getByMode(mode) { return ALL.filter((p) => p.mode === mode); },
        getById(id) { return ALL.find((p) => p.id === id) || null; }
    };
    const api = window.MapPresets;
})();
