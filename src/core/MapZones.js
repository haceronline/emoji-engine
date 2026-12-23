// src/core/MapZones.js
// The world is a grid inside a grid: 8×8 plots, and 8×8 tiles in every plot.
//
//   plot  640 units (about 7 m)     tile  80 units     a person is 164 tall
//
// SIZE is how big each model stands in the world, measured against a person, so
// a bench is a bench and a tower is a tower wherever you put it.
// ZONES are ready-made plots (homes, park, beach…) written as text, 8 rows of 8:
//   a letter is a model, with its top left corner there · a ground character
//   changes the floor under it: , grass  ; stone  : sand  _ wood  = road  ~ water
// The bottom row is the front: it turns to face the street.

const MapZones = (() => {
    const TILE = 80, SIDE = 8, PLOT = TILE * SIDE;

    const SIZE = {
        House: 2, Bldg: 3.4, Shop: 2.2, Shutter: 1.7, Temple: 2.3, Arch: 2, Stairs: 1.2, Bridge: 1.7, Ramp: 1.5, Door: 1.05, Railing: 1,
        Tree: 2.1, Pine: 2.7, Birch: 2.2, Palm: 2.3, Bush: 1.2, Flower: 0.8, Mushroom: 0.5, Cactus: 1.6, Rock: 1.1, Boulder: 2.1, Log: 1.3,
        StreetLamp: 1.9, Bench: 1.15, Fountain: 1.75, Hydrant: 1.15, TrashCan: 1.05, Sign: 1.5, Vending: 1.05, Mailbox: 1.1, Kiosk: 1.6,
        Car: 1.6, Bike: 1.05, TrafficLight: 1.7, BusStop: 1.5, GasPump: 1.2, Barrier: 1.1, Flag: 2, Tires: 0.95,
        Casita: 1.75, CityHall: 1.95, Church: 1.95, Silo: 1.95, CitySign: 0.98, Statue: 1.9, HotDogs: 1.6, PowerPole: 1.7, Pickup: 1.6, HayBale: 1.1, Crops: 1.3, FanPalm: 1.75, Topiary: 1.25, Cardon: 1.7, OrangeTree: 1.35, Agave: 1.1,
        Taller: 1.9, Taqueria: 1.75, Stage: 1.95, WaterTower: 1.95, Greenhouse: 1.65, Mezquite: 2.1, Nopal: 1.3, Lowrider: 1.5, Billboard: 1.6, Bleachers: 1.5, FloodLight: 2.1, Cuatro: 1.35,
        Tank: 2.6, Container: 1.8, Crate: 1.15, Barrel: 1.05, Pallet: 1.1, Pipes: 1.25, Ladder: 1.3, Tent: 1.4, Torch: 1.1, Crystal: 1.4, Arcade: 1.05, Speaker: 1.15, Boombox: 0.9, Horseshoe: 1.1, TV: 1.05, Shelf: 1.05
    };
    // Things you bump into at the trunk or the post, not at the leaves or the lamp.
    const SLIM = { Tree: 34, Pine: 38, Birch: 24, Palm: 28, StreetLamp: 20, Sign: 14, TrafficLight: 20, FloorLamp: 16, Flag: 14, Torch: 14, Balloon: 8, FanPalm: 26, Topiary: 24, Cardon: 34, OrangeTree: 26, PowerPole: 14, Mezquite: 30, Nopal: 30, FloodLight: 16 };

    const name = (id) => String(id).split('_')[0];
    const sizeOf = (id) => (typeof PrefabLibrary !== 'undefined' && PrefabLibrary.META[name(id)] ? SIZE[name(id)] || 1 : 1);
    const spans = {};

    /** World size of a model: { w, h, d, k } (k = how much it is scaled). */
    function measure(id, model) {
        const box = AGShapes.size(model), k = sizeOf(id);
        return { w: box.w * k, h: box.h * k, d: box.d * k, k };
    }

    /** Tiles a model covers, [across, deep], before turning. */
    function tiles(id) {
        if (spans[id]) return spans[id];
        if (SLIM[name(id)]) return (spans[id] = SLIM[name(id)] > 23 ? [2, 2] : [1, 1]);
        const def = typeof AGBake !== 'undefined' && AGBake.definition(id);
        if (!def) return [1, 1];
        const s = measure(id, def.model), n = (v) => Math.max(1, Math.min(SIDE, Math.ceil((v - 24) / TILE)));
        return (spans[id] = [n(s.w), n(s.d)]);
    }

    const LETTER = {
        B: 'Bldg', H: 'House', S: 'Shop', Z: 'Shutter', T: 'Temple', A: 'Arch', K: 'Kiosk', F: 'Fountain', N: 'Tank', X: 'Container', J: 'Tent', R: 'Boulder',
        t: 'Tree', p: 'Pine', h: 'Birch', y: 'Palm', u: 'Bush', f: 'Flower', m: 'Mushroom', c: 'Cactus', r: 'Rock', g: 'Log',
        l: 'StreetLamp', e: 'Bench', d: 'Hydrant', a: 'TrashCan', i: 'Sign', v: 'Vending', M: 'Mailbox', C: 'Car', k: 'Bike', L: 'TrafficLight', O: 'BusStop', G: 'GasPump',
        n: 'Cone', b: 'Barrier', o: 'Tires', q: 'Crate', w: 'Barrel', P: 'Pipes', x: 'Campfire', j: 'Lantern', z: 'Table', s: 'Chair', W: 'Sofa', D: 'Bed', E: 'Shelf', Y: 'Desk', U: 'Plant', I: 'FloorLamp', V: 'TV', Q: 'Arcade', '*': 'Crystal', '^': 'Torch', '%': 'Pallet', '+': 'Flag',
        1: 'Casita', 2: 'CityHall', 3: 'Church', 4: 'Silo', 5: 'CitySign', 6: 'Statue', 7: 'FanPalm', 8: 'Topiary', 9: 'Cardon', 0: 'Agave', '@': 'OrangeTree', '#': 'Crops', $: 'HotDogs', '!': 'PowerPole', '&': 'Pickup', '-': 'Fence', '|': 'Fence', '?': 'HayBale',
        ñ: 'Taller', Ñ: 'Taqueria', '¢': 'Stage', '£': 'WaterTower', '§': 'Greenhouse', '¤': 'Mezquite', '¥': 'Nopal', ł: 'Lowrider', '¡': 'Billboard', '¶': 'Bleachers', '¦': 'FloodLight', '€': 'Cuatro', ß: 'Speaker'
    };
    const GROUND = { ',': 'grass', ';': 'floor', ':': 'sand', _: 'wood', '=': 'road', '~': 'water' };

    // `turn` gives quarter turns to letters; `solo` keeps a zone from turning to the street.
    const ZONES = [
        { id: 'tower', name: 'Tower', emoji: '🏢', ground: 'floor', plans: [
            { rows: ['B......l', '........', '.......a', '........', '........', '.......d', '........', 'u.e..u.M'] },
            { rows: ['B......u', '........', '.......u', '........', '.......u', '........', '.......l', 'M.u..e..'] }] },
        { id: 'homes', name: 'Homes', emoji: '🏠', ground: 'grass', plans: [
            { rows: ['H.....t.', '........', '......f.', '........', '......u.', '......f.', 'u..;;.u.', 'M.f;;f.l'] },
            { rows: ['..H.....', '........', 't.......', '........', 'f.......', '........', 'u..;;.u.', 'l.f;;f.M'] }] },
        { id: 'shops', name: 'Shops', emoji: '🏪', ground: 'floor', plans: [
            { rows: ['S.....v.', '........', '......U.', '........', '........', '......l.', 'z..z...a', 's..s..e.'] },
            { rows: ['.vS.....', '........', '.U......', '........', '........', '.l......', 'a..z..z.', 'e..s..s.'] }] },
        { id: 'plaza', name: 'Plaza', emoji: '⛲', ground: 'floor', solo: true, turn: { e: 0 }, plans: [
            { rows: ['l,,e.,,l', ',t...,t,', '..F.....', '........', '........', '........', ',t...,t,', 'l,,..,,l'] }] },
        { id: 'park', name: 'Park', emoji: '🌳', ground: 'grass', solo: true, plans: [
            { rows: ['t..u..h.', '....f...', '.e....u.', '...;;...', 'f..;;..f', '..u.....', 'h....t..', '...f...u'] },
            { rows: ['h...t..u', '..f.....', 'u....e..', '..f;;...', '...;;.f.', 't....u..', '.....h..', '.u.f....'] }] },
        { id: 'forest', name: 'Forest', emoji: '🌲', ground: 'grass', solo: true, plans: [
            { rows: ['p..u.p..', '...m....', 'h....r..', '..p...f.', '......h.', 'g..u....', '..p..p..', 'm......u'] },
            { rows: ['..p..h..', 'u.....m.', '..r.p...', 'p.......', '...f..p.', '.h......', '.....g..', 'p..m..u.'] }] },
        { id: 'beach', name: 'Beach', emoji: '🏖️', ground: 'sand', solo: true, plans: [
            { rows: ['y....r..', '........', '..J...y.', '........', '........', '.g..x...', 'r.....u.', '........'] },
            { rows: ['..y...u.', '........', 'r....y..', '........', '.z......', '.s....r.', 'y.......', '....g...'] }] },
        { id: 'desert', name: 'Desert', emoji: '🌵', ground: 'sand', solo: true, plans: [
            { rows: ['c...R...', '........', '........', '.r...c..', '........', 'R.......', '......r.', '...c....'] },
            { rows: ['....c...', 'R.......', '........', '......r.', '..c.....', '.....R..', 'r.......', '........'] }] },
        { id: 'camp', name: 'Camp', emoji: '⛺', ground: 'grass', solo: true, plans: [
            { rows: ['J....p..', '........', '.....q..', '........', '..x..g..', '........', 'g....J..', '.j......'] }] },
        { id: 'ruins', name: 'Ruins', emoji: '🏛️', ground: 'grass', plans: [
            { rows: ['T......u', '........', '.......r', '........', '........', '........', '........', '^.u..r.^'] }] },
        { id: 'market', name: 'Market', emoji: '🍊', ground: 'floor', plans: [
            { rows: ['K...K...', '........', '........', 'q..w...w', '........', '.K..q..l', '........', '.....z..'] }] },
        { id: 'yard', name: 'Port', emoji: '🚢', ground: 'floor', solo: true, plans: [
            { rows: ['X...X...', '........', '........', '........', '........', '........', '.q..w..n', 'q..P...l'] },
            { rows: ['X...N...', '........', '........', '........', '........', '....q.w.', '........', 'l..%..qw'] }] },
        { id: 'parking', name: 'Parking', emoji: '🚕', ground: 'road', plans: [
            { rows: ['C...C..l', '........', '........', '........', '........', '........', 'n......n', '...i....'] },
            { rows: ['..C....l', '........', '........', '........', '........', 'k.......', '........', 'n..O....'] }] },
        { id: 'garage', name: 'Garage', emoji: '⛽', ground: 'floor', plans: [
            { rows: ['Z....o.o', '........', '.....w.w', 'G..G....', '........', 'C.......', '........', '........'], turn: { C: 1 } }] },
        { id: 'lake', name: 'Lake', emoji: '🌊', ground: 'grass', solo: true, plans: [
            { rows: ['u,,,,,h,', ',~~~~~,,', '~~~~~~~,', '~~~~~~~,', '~~~~~~~,', ',~~~~~~,', ',,~~~~,,', 'r,,,f,,u'] }] },
        // A town in the desert: see Ciudad Constitución in MapPresets.js
        { id: 'casitas', name: 'Neighbourhood', emoji: '🏡', ground: 'sand', plans: [
            { rows: ['1....1..', '........', '........', '........', '7.......', '....8...', '..;;....', '!.;;.a..'] },
            { rows: ['1....7..', '........', '........', '.....@..', '........', '6.......', '..;;..C.', '..;;....'].map((r) => r.replace('6', '8').replace('C', '0')) }] },
        { id: 'cityhall', name: 'City hall', emoji: '🏛️', ground: 'floor', plans: [
            { rows: ['.2......', '........', '........', '........', '........', '8..e...8', '........', '7......7'], turn: { e: 0 } }] },
        { id: 'church', name: 'Church', emoji: '⛪', ground: 'floor', plans: [
            { rows: ['..3.....', '........', '........', '........', '........', '........', '8......8', '0..;;..0'] }] },
        { id: 'mill', name: 'Flour mill', emoji: '🏭', ground: 'sand', plans: [
            { rows: ['4.......', '........', '........', '........', '........', '?......7', '........', '&....!..'], turn: { '&': 1 } }] },
        { id: 'square', name: 'Main square', emoji: '🐴', ground: 'floor', solo: true, plans: [
            { rows: ['8..e...8', '........', '..6.....', 'e.......', '........', '........', '........', '8.0..0.8'] }] },
        { id: 'letters', name: 'Big letters', emoji: '🔤', ground: 'floor', solo: true, plans: [
            { rows: ['5.......', '0......0', '........', '........', '........', '........', '........', 'l......l'] }] },
        { id: 'hotdogs', name: 'Hot dogs', emoji: '🌭', ground: 'floor', plans: [
            { rows: ['7.....7.', '........', '..$.....', '........', 'z....z..', 's....s..', '........', 'a......l'] }] },
        { id: 'corral', name: 'Corral', emoji: '🤠', ground: 'sand', solo: true, plans: [
            { rows: ['-.-.-.-.', '|......|', '..?.....', '|......|', '........', '|....?.|', '........', '-.....-.'], turn: { '|': 1 } }] },
        { id: 'farm', name: 'Farm', emoji: '🌾', ground: 'sand', solo: true, plans: [
            { rows: ['#..#..@.', '........', '........', '#..#..@.', '........', '........', '?.....!.', '........'] },
            { rows: ['@..@..@.', '........', '........', '@..@..@.', '........', '........', '@..#..?.', '........'] }] },
        { id: 'cardones', name: 'Giant cacti', emoji: '🌵', ground: 'sand', solo: true, plans: [
            { rows: ['9....0..', '........', '...r....', '......9.', '0.......', '........', '..9...0.', '........'] },
            { rows: ['...9....', '0.....c.', '........', '.9......', '.....9..', '..0.....', '.......r', '...0....'] }] },
        // Its east side
        { id: 'taller', name: 'Garage shop', emoji: '🔧', ground: 'floor', plans: [
            { rows: ['ñ.....o.', '........', '......w.', '........', '........', '.C...ł..', '........', '........'] }] },
        { id: 'taqueria', name: 'Taco stand', emoji: '🌮', ground: 'floor', plans: [
            { rows: ['.Ñ.....7', '........', '........', '........', 'z..z..z.', 's..s..s.', '........', 'l......a'] }] },
        { id: 'foro', name: 'Live stage', emoji: '🎤', ground: 'floor', solo: true, plans: [
            { rows: ['¢.......', '........', '........', '........', '........', '........', 'ß......ß', '........'] }] },
        { id: 'cuatro', name: 'The 4:20 lot', emoji: '🍃', ground: 'sand', solo: true, plans: [
            { rows: ['¤..€....', '........', '.......¤', '..W.....', '........', '...x....', '¥.....w.', '...0....'], turn: { W: 0 } }] },
        { id: 'llanero', name: 'Ball park', emoji: '⚾', ground: 'sand', solo: true, plans: [
            { rows: ['¦.¶....¦', '........', '........', '...;....', '........', '.;...;..', '........', '¦..;...¦'] }] },
        { id: 'greenhouse', name: 'Greenhouse', emoji: '🥬', ground: 'sand', solo: true, plans: [
            { rows: ['§....#..', '........', '........', '.....#..', '........', '........', '?....#..', '...!....'] }] },
        { id: 'nopalera', name: 'Prickly pears', emoji: '🌵', ground: 'sand', solo: true, plans: [
            { rows: ['¤...¥...', '........', '......¤.', '.¥......', '....r...', '..¤....¥', '.....0..', '¥.......'] }] },
        { id: 'tinaco', name: 'Water tower', emoji: '🚰', ground: 'sand', plans: [
            { rows: ['.£......', '........', '........', '......¥.', '........', '........', '..¡.....', '0......!'] }] },
        { id: 'lowriders', name: 'Lowriders', emoji: '🚙', ground: 'floor', plans: [
            { rows: ['..¡.....', '........', 'ł..ł....', '........', '........', '........', 'l......l', '7......7'] }] },
        // Rooms, for maps indoors
        { id: 'living', name: 'Living room', emoji: '🛋️', ground: 'wood', solo: true, inside: true, plans: [
            { rows: ['U..V...I', '........', '........', '...z....', '........', '..W....U', '........', '........'], turn: { W: 2 } }] },
        { id: 'bedroom', name: 'Bedroom', emoji: '🛏️', ground: 'wood', solo: true, inside: true, plans: [
            { rows: ['D..I.E..', '........', '........', '........', 'U.......', '.....Y..', '.....s..', '........'], turn: { s: 2 } }] },
        { id: 'arcade', name: 'Game room', emoji: '🕹️', ground: 'wood', solo: true, inside: true, plans: [
            { rows: ['Q.Q.Q..U', '........', '........', '..z.....', '..s...*.', '........', 'W......I', '........'], turn: { W: 2 } }] }
    ];
    const byId = new Map(ZONES.map((z) => [z.id, z]));

    const hash = (x, y, k = 0) => {
        let h = (x * 374761393 + y * 668265263 + k * 974711) | 0;
        h = Math.imul(h ^ (h >>> 13), 1274126177);
        return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    };

    /** A quarter turn of a whole plot (+z goes to +x). */
    function quarter(items) {
        items.forEach((it) => {
            const { x, y, w = 1, h = 1 } = it;
            it.x = y; it.y = SIDE - x - w; it.w = h; it.h = w; it.rot = ((it.rot || 0) + 1) % 4;
        });
        return items;
    }

    /** Everything in a ready-made plot: items in tiles of the plot, 0 to 7. */
    function furnish(id, seed = 0, turn = 0) {
        const zone = byId.get(id);
        if (!zone) return [];
        const plan = zone.plans[seed % zone.plans.length], turns = { ...zone.turn, ...plan.turn }, items = [];
        plan.rows.forEach((row, y) => [...row].forEach((ch, x) => {
            if (GROUND[ch]) { if (GROUND[ch] !== zone.ground) items.push({ type: GROUND[ch], x, y, w: 1, h: 1, rot: 0 }); return; }
            if (!LETTER[ch]) return;
            const type = `${LETTER[ch]}_1`, rot = turns[ch] || 0, [a, b] = tiles(type), w = rot % 2 ? b : a, h = rot % 2 ? a : b;
            items.push({ type, x: Math.min(x, SIDE - w), y: Math.min(y, SIDE - h), w, h, rot });
        }));
        for (let i = 0; i < turn; i++) quarter(items);
        return items;
    }

    /** A tile of the plot with room around it, near the middle (for gems, people, the start). */
    function freeTile(items, room = 1, from = [3.5, 4.5]) {
        const busy = (x, y) => items.some((i) => (!GridAuthoringCatalog.GROUNDS[i.type] || i.type === 'water') && x >= i.x && x < i.x + i.w && y >= i.y && y < i.y + i.h);
        const spots = [];
        for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) spots.push([Math.hypot(x - from[0], y - from[1]), x, y]);
        spots.sort((a, b) => a[0] - b[0]);
        for (let r = room; r >= 0; r--) for (const [, x, y] of spots) {
            let ok = true;
            for (let j = -r; j <= r && ok; j++) for (let i = -r; i <= r; i++) if (busy(x + i, y + j)) { ok = false; break; }
            if (ok) return { x, y };
        }
        return { x: 3, y: 7 };
    }

    return { TILE, SIDE, PLOT, HALF: PLOT * SIDE / 2, SIZE, SLIM, ZONES, LETTER, get: (id) => byId.get(id), sizeOf, measure, tiles, furnish, quarter, freeTile, hash, nameOf: name, forgetSizes() { Object.keys(spans).forEach((k) => delete spans[k]); } };
})();

if (typeof window !== 'undefined') window.MapZones = MapZones;
