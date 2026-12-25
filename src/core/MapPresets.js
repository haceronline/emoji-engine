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
        y: 'yard', k: 'parking', g: 'garage', l: 'lake', L: 'living', B: 'bedroom', A: 'arcade',
        1: 'casitas', 2: 'cityhall', 3: 'church', 4: 'mill', 5: 'letters', 6: 'square', 7: 'hotdogs', 8: 'corral', 9: 'cardones', 0: 'farm',
        e: 'taller', t: 'taqueria', o: 'foro', v: 'cuatro', z: 'llanero', i: 'greenhouse', n: 'nopalera', a: 'tinaco', q: 'lowriders'
    };

    // The light of a map: sky from top to bottom, sun, light in the shade, how far you see.
    const MOODS = {
        sunset: { top: [62, 118, 204], low: [242, 222, 204], sun: [255, 244, 214], shade: [95, 100, 118] },
        day: { top: [52, 140, 226], low: [206, 234, 250], sun: [255, 250, 232], shade: [98, 106, 120] },
        golden: { top: [214, 112, 84], low: [255, 214, 150], sun: [255, 214, 160], shade: [104, 88, 96] },
        mist: { top: [120, 158, 160], low: [214, 228, 214], sun: [226, 236, 206], shade: [92, 108, 104], fog: 3600 },
        desert: { top: [80, 160, 214], low: [252, 226, 176], sun: [255, 238, 196], shade: [112, 100, 92] },
        snow: { top: [126, 166, 214], low: [236, 242, 250], sun: [255, 240, 226], shade: [104, 112, 134], fog: 4600 },
        night: { top: [12, 16, 52], low: [62, 58, 128], sun: [150, 170, 240], shade: [66, 70, 112], fog: 4200, neon: true },
        haunted: { top: [16, 20, 40], low: [70, 96, 104], sun: [130, 190, 190], shade: [58, 78, 92], fog: 2700, neon: true },
        // The last light, with the sun half behind the mesas. `disc`: that sun; `from`: where its light comes from; `neon`: the signs are on.
        dusk: { top: [34, 20, 78], low: [255, 116, 82], sun: [214, 104, 74], shade: [58, 44, 98], fog: 6400, neon: true, from: [-0.66, 0.5, -0.56], disc: { x: 5200, z: 5600, up: 420, size: 1.7, color: [255, 82, 54] } },
        neon: { top: [10, 8, 34], low: [128, 34, 118], sun: [180, 200, 255], shade: [70, 72, 95], fog: 5200, neon: true },
        // An hour earlier: the sun still over the mesas, and the first signs coming on.
        gold: { top: [58, 50, 128], low: [255, 150, 92], sun: [206, 134, 84], shade: [72, 66, 108], fog: 6400, neon: true, day: 1, from: [-0.68, 0.46, -0.57], disc: { x: 5200, z: 5600, up: 1050, size: 1.6, color: [255, 176, 84] } },
        // CABALLO MODE is always out at night: this one, on every map but the town.
        block: { top: [7, 4, 34], low: [176, 28, 138], sun: [92, 88, 186], shade: [44, 30, 88], fog: 5800, neon: true, from: [-0.5, 0.72, -0.48], disc: { x: 5200, z: 5600, up: 900, size: 1.55, color: [255, 74, 158] } }
    };

    // What there is to do. `icons` is all the player reads.
    const QUESTS = {
        gems: { icons: '💎 → 🚩', goal: 'Collect every gem, then reach the flag.' },
        ghosts: { icons: '💎 → 🚩  💨👻', goal: 'Collect every gem, then reach the flag. Run from them, or jump on their heads.' },
        deliver: { icons: '📦 → 🚩  🔁', goal: 'Carry each box to the flag, one at a time.' },
        friends: { icons: '🙋 → 🎉', goal: 'Find everyone and take them to the party.' }
    };

    /** `extra`: { mood, quest, foes: [model, how many], boss: { kind, hp }, police, powers,
     *  rails: [x, z, turned] of each row of three fences to slide on } */
    const map = (id, name, mode, emoji, description, rows, life, around, extra = {}) => {
        const preset = { id, name, mode, emoji, description, rows, life, around, ...extra };
        if (extra.rails) preset.live = { things: extra.rails.flatMap(([x, z, turned], i) => [-158, 0, 158].map((d, j) => ({ id: `live_rail_${i}${j}`, asset: 'Fence_1', fresh: true, x: turned ? x : x + d, z: turned ? z + d : z, turn: turned ? Math.PI / 2 : 0 }))) };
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

    // Down the middle of a street from side to side: a strip with palms and round trees. You can cross it anywhere.
    const median = (x) => [{ type: 'Median_1', x: 0, w: 8 }, ...[[0, 'Topiary'], [2, 'FanPalm'], [4, 'Topiary'], [6, x % 2 ? 'FanPalm' : 'Agave']].map(([at, n]) => ({ type: `${n}_1`, x: at, w: 2 }))].map((s) => ({ ...s, y: 3, h: 2, rot: 0, collisionType: /Median|Agave/.test(s.type) ? 'none' : undefined }));

    function cellsOf({ rows, life, boulevard = [] }) {
        const cells = [];
        rows.forEach((row, y) => [...row].forEach((ch, x) => {
            if (ch === ' ') return;
            const cell = ch === '#' ? { type: 'wall', x, y, ground: groundNear(rows, x, y) } : GROUND[ch] ? { type: GROUND[ch], x, y } : plot(ZONE[ch], x, y, facing(rows, x, y));
            cells.push(cell);
            if (boulevard.includes(y) && ch === 'r' && (rows[y - 1] || '')[x] !== 'r' && (rows[y + 1] || '')[x] !== 'r') cell.sub = median(x);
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
        ], 'city', { mood: 'day', rails: [[2140, -1720, 1], [220, -280, 0], [2140, 360, 0]] }),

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
        ], 'hills', { mood: 'mist', quest: 'friends', rails: [[860, -2280, 1], [-980, -2200, 0], [2220, -1560, 0]] }),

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
        ], 'sea', { mood: 'golden', quest: 'deliver', police: true }),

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
        ], 'city', { mood: 'night', quest: 'ghosts', foes: ['Alien', 4], police: true, rails: [[-340, -2200, 0], [-1860, -1720, 1], [620, -1000, 1]] }),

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
        ], 'desert', { mood: 'desert', quest: 'ghosts', foes: ['Skull', 4], boss: { kind: 'Skull', hp: 5 } }),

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
        ], 'sea', { mood: 'sunset', quest: 'friends', rails: [[220, 360, 0]] }),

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
        ], 'hills', { mood: 'golden', quest: 'ghosts', foes: ['Robot', 3], boss: { kind: 'Robot', hp: 5 } }),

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
        ], 'snow', { mood: 'snow', quest: 'deliver', rails: [[-980, -1160, 0], [540, -1160, 0], [1020, 280, 1]] }),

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
        ], 'hills', { mood: 'haunted', quest: 'ghosts', foes: ['Ghost', 6], boss: { kind: 'Ghost', hp: 6 } }),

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

    // Ciudad Constitución as it is: a grid of wide streets in the desert, around a boulevard
    // with palms down the middle, a square, the letters, the mill and the farms of the valley. It is the world of CABALLO
    // MODE; the plain edition has it too, as one more city.
    // There the town is twice as long: the east side (the stage, the 4:20 lot, tacos, the ball park).
    const TOWN = 'walker-ciudad-constitucion', east = (rows, more) => (AGEdition.on ? rows.map((r, i) => r + more[i]) : rows);
    ALL[AGEdition.on ? 'unshift' : 'push'](map(TOWN, 'Ciudad Constitución', 'WALKER', '🌵', 'A town in the desert of Baja California Sur: a dump, a plaza and wide open fields.', east([
        'y.r41r99',
        '..r81r:0',
        'rrrrrrrr',
        's1r65r00',
        'gsr23r71',
        'rrrrrrrr',
        '9:rs7r,,',
        '99r11r,,'
    ], ['rnvri0r9', 'rqer0irn', 'rrrrrrrr', 'rotrzsr1', 'r.7rgar1', 'rrrrrrrr', 'r1nraqr,', 'r,1r9nr,']), east([
        '  *P    ',
        '*   P * ',
        '    *   ',
        ' P PG*P ',
        '   P  P ',
        '*  S  * ',
        ' * PP   ',
        '   P * *'
    ], ['  *  P  ', '*P   *  ', '   *   *', ' P  P * ', '* P  *  ', '   P   *', ' P *  P ', '*   P * ']), 'desert', { mood: 'dusk', boulevard: [2, 5], police: true, boss: { kind: 'Alien', hp: 6 } }));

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

    let hour = null;
    window.MapPresets = {
        GROUNDS, MOODS, QUESTS,
        /** Besides the light, what a map says about its game. A copy takes all of them. */
        RULES: ['mood', 'quest', 'foes', 'boss', 'police', 'powers', 'hour'], POWERS: ['turbo', 'push', 'shield', 'ice', 'magnet'],
        rulesOf: (m) => Object.fromEntries(api.RULES.map((k) => [k, (m || {})[k]])),
        /** The map being played in a game: its light and what to do. */
        now(mode) {
            const p = (typeof MapService !== 'undefined' && MapService.activeMapId && api.ruling(MapService.activeMapId(mode))) || {};
            return { mood: !AGEdition.on && typeof p.hour === 'number' ? api.atHour(p.hour) : MOODS[AGEdition.on ? (p.id === TOWN ? 'gold' : 'block') : p.mood || (mode === 'DRIFT' ? 'neon' : 'sunset')], quest: p.quest || 'gems', foes: p.foes || null, boss: p.boss || null, police: !!p.police, powers: p.powers || api.POWERS };
        },
        ruling: (id) => (String(id).startsWith('my-') ? MyMaps.rules(id) : api.getById(id)),
        /** The light at any time, from 0 (midday) through 0.5 (the last sun) to 1 (night). */
        atHour(k) {
            if (hour && hour.k === k) return hour.mood;
            const [A, B, f] = k < 0.5 ? [MOODS.day, MOODS.golden, k * 2] : [MOODS.golden, MOODS.night, k * 2 - 1], n = (a, b) => a + (b - a) * f, v = (key) => A[key].map((a, i) => n(a, B[key][i]));
            hour = { k, mood: { top: v('top'), low: v('low'), sun: v('sun'), shade: v('shade'), fog: n(A.fog || 6200, B.fog || 6200), neon: k > 0.6 } };
            return hour.mood;
        },
        hourOf: (name) => ({ day: 0, snow: 0.1, desert: 0.15, sunset: 0.2, mist: 0.2, golden: 0.5, gold: 0.5, dusk: 0.7, haunted: 0.95 }[name] || (/night|neon|block/.test(name) ? 1 : 0.2)),
        toCells, plot, facing,
        getAll() { return ALL.slice(); },
        getByMode(mode) { return ALL.filter((p) => p.mode === mode); },
        getById(id) { return ALL.find((p) => p.id === id) || null; }
    };
    const api = window.MapPresets;
})();
