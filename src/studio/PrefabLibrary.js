// src/studio/PrefabLibrary.js
// The models every world starts with. One recipe per type, made of a few parts:
//
//   B  bevelled box      C  cylinder / cone     L  turned profile
//   S  ellipsoid         P  extruded outline    T  ring
//   R  rock              F  foliage
//
// Units: a person is 160 tall; a map cell is 160 wide. y is the height of the
// part's base above the ground (of its centre for S, T, R and F). Angles are in
// degrees. Fronts look towards +z. Keep a model near 15 parts: maps draw dozens.
//
//   PrefabLibrary.spawn('Tree', modeller);   // creates + selects in scene
//   PrefabLibrary.types();                   // list of type names

const PrefabLibrary = (() => {

    const INK = '#2f3138', STEEL = '#8d949e', WHITE = '#f2eee6', CREAM = '#e8dcc3', WOOD = '#b07c4f', BARK = '#7b5639',
        RED = '#d24b41', ORANGE = '#e9863c', YELLOW = '#f2bd42', GREEN = '#6fa75f', PINE = '#3f7d58', TEAL = '#3f918d',
        BLUE = '#4b7bc6', NAVY = '#34466c', PINK = '#e893a4', STONE = '#b3b0a7', SLATE = '#83827d', GLASS = '#a5d3e2', GLOW = '#ffedb8';

    const DEG = Math.PI / 180;
    const part = (color, params, x, y, z, rot, scale) => ({
        type: 'Shape', params, color,
        pos: { x, y: -y, z },
        rot: { x: (rot ? rot[0] : 0) * DEG, y: (rot ? rot[1] : 0) * DEG, z: (rot ? rot[2] : 0) * DEG },
        scale: { x: scale ? scale[0] : 1, y: scale ? scale[1] : 1, z: scale ? scale[2] : 1 }
    });
    const B = (c, w, h, d, x = 0, y = 0, z = 0, r = 3, rot) => part(c, { shape: 'round', w, h, d, r }, x, y + h / 2, z, rot);
    const L = (c, p, x = 0, y = 0, z = 0, n = 20, smooth = false, rot) => part(c, { shape: 'lathe', p, n, smooth }, x, y + (p[0][1] + p[p.length - 1][1]) / 2, z, rot);
    const C = (c, r0, r1, h, x = 0, y = 0, z = 0, n = 18, rot) => L(c, [[0, 0], [r0, 0], [r1, h], [0, h]], x, y, z, n, false, rot);
    const P = (c, p, d, x = 0, y = 0, z = 0, rot) => part(c, { shape: 'prism', p, d }, x, y + Math.max(...p.map((q) => q[1])) / 2, z, rot);
    const T = (c, r, t, x = 0, y = 0, z = 0, rot) => part(c, { shape: 'torus', r, t }, x, y, z, rot);
    const S = (c, rx, ry, rz, x = 0, y = 0, z = 0, rot) => ({ ...part(c, { detailX: 20, detailY: 14 }, x, y, z, rot, [rx / 30, ry / 30, rz / 30]), type: 'Sphere' });
    const R = (c, rx, ry, rz, x = 0, y = 0, z = 0, seed = 1, rot) => part(c, { shape: 'rock', seed }, x, y, z, rot, [rx, ry, rz]);
    const F = (c, rx, ry, rz, x = 0, y = 0, z = 0, seed = 1) => part(c, { shape: 'leaf', seed }, x, y, z, null, [rx, ry, rz]);

    const each = (list, fn) => list.map(fn);
    const legs = (c, w, d, h, t = 5) => each([[-1, -1], [1, -1], [-1, 1], [1, 1]], ([x, z]) => B(c, t, h, t, x * w / 2, 0, z * d / 2, 1.5));
    const wheel = (r, t, x, z, y = r) => [C(INK, r, r, t, x, y - t / 2, z, 20, [0, 0, 90]), C(STEEL, r * 0.5, r * 0.5, t + 2, x, y - t / 2 - 1, z, 12, [0, 0, 90])];
    // Emoji heads: a ball with a face that reads from across the map.
    const head = (c, face) => [S(c, 46, 46, 46, 0, 46, 0), ...face];
    const eyes = (c = INK, y = 56, r = 6) => [S(c, r, r * 1.4, 4, -16, y, 42), S(c, r, r * 1.4, 4, 16, y, 42)];

    // A little face for things that are alive (and some that are not): y, z, size
    const cute = (y, z, k = 1, x = 0) => [[INK, 4, 6, 3, -12, 0], [INK, 4, 6, 3, 12, 0], ['#7c2f25', 6, 4, 3, 0, -9], [PINK, 5, 3, 2, -21, -8], [PINK, 5, 3, 2, 21, -8]].map(([c, a, b, d, u, v]) => {
        const p = S(c, a * k, b * k, d * k, x + u * k, y + v * k, z - abs(u) * 0.12 * k);
        p.params = { detailX: 10, detailY: 8 };
        return p;
    });
    const abs = Math.abs;

    const RECIPES = {
        // ── Buildings ───────────────────────────────────────────────────
        House: () => [B(CREAM, 190, 120, 160, 0, 0, 0, 3), P('#b5533f', [[-112, 0], [112, 0], [0, 82]], 184, 0, 118, 0), B('#8f5a45', 22, 60, 22, 54, 150, -30, 2),
            B(TEAL, 42, 84, 6, -40, 0, 80, 2), S(YELLOW, 3, 3, 3, -26, 42, 85), B(WHITE, 60, 50, 6, 42, 44, 80, 2), B(GLASS, 50, 40, 8, 42, 49, 80, 1), B(STONE, 62, 8, 30, -40, 0, 92, 2)],
        Bldg: () => [B('#5c6a80', 150, 420, 150, 0, 0, 0, 4), B('#48546a', 160, 12, 160, 0, 418, 0, 3), B(INK, 130, 66, 6, 0, 0, 74, 2), B(GLASS, 118, 54, 8, 0, 6, 74, 1),
            ...each([84, 121, 158, 195, 232, 269, 306, 343, 380], (y) => B(GLASS, 153, 21, 128, 0, y, 0, 1)), ...each([84, 121, 158, 195, 232, 269, 306, 343, 380], (y) => B(GLASS, 128, 21, 153, 0, y, 0, 1)),
            ...each([-32, 0, 32], (x) => B('#5c6a80', 7, 330, 156, x, 80, 0, 1)), ...each([-32, 0, 32], (z) => B('#5c6a80', 156, 330, 7, 0, 80, z, 1)), B(STEEL, 46, 26, 40, 30, 428, -20, 3), C(STEEL, 2, 1, 70, -44, 428, 30, 6)],
        Shop: () => [B('#d9cbb0', 200, 170, 120, 0, 0, -10, 3), B('#8c4a3f', 206, 14, 128, 0, 168, -10, 3), B(NAVY, 186, 30, 8, 0, 128, 52, 3), B(YELLOW, 90, 8, 10, 0, 139, 52, 2),
            B(GLASS, 96, 78, 6, -40, 32, 50, 1), B(WHITE, 104, 32, 10, -40, 0, 50, 2), B(TEAL, 46, 108, 6, 62, 0, 50, 2), B(GLASS, 32, 50, 8, 62, 48, 50, 1),
            ...each([-80, -40, 0, 40, 80], (x, i) => B(i % 2 ? WHITE : RED, 40, 5, 54, x, 112, 72, 1.5, [-22, 0, 0]))],
        Shutter: () => [B('#a9a294', 200, 210, 20, 0, 0, -6, 3), B(STEEL, 160, 168, 6, 0, 0, 6, 1), ...each([14, 38, 62, 86, 110, 134, 158], (y) => B('#a3aab4', 158, 14, 5, 0, y, 9, 2)), B(INK, 172, 22, 26, 0, 166, 8, 3)],
        Temple: () => [B(STONE, 230, 12, 200, 0, 0, 0, 2), B(WHITE, 206, 12, 176, 0, 12, 0, 2), ...each([[-84, 70], [-28, 70], [28, 70], [84, 70], [-84, -70], [84, -70]], ([x, z]) => L(WHITE, [[0, 0], [15, 0], [15, 6], [10, 12], [8.5, 130], [14, 138], [14, 144], [0, 144]], x, 24, z, 14)),
            B(CREAM, 214, 18, 184, 0, 168, 0, 2), P(WHITE, [[-116, 0], [116, 0], [0, 46]], 192, 0, 186, 0)],
        Arch: () => [B(STONE, 40, 190, 50, -70, 0, 0, 3), B(STONE, 40, 190, 50, 70, 0, 0, 3), B(CREAM, 196, 34, 60, 0, 190, 0, 3), B(SLATE, 48, 12, 58, -70, 0, 0, 2), B(SLATE, 48, 12, 58, 70, 0, 0, 2), P(CREAM, [[-86, 0], [86, 0], [0, 30]], 54, 0, 224, 0)],
        Stairs: () => [...each([0, 1, 2, 3, 4, 5, 6, 7], (i) => B(i % 2 ? '#7b8593' : '#8b95a3', 104, 6, 26, 0, 14 + i * 20, 70 - i * 20, 1.5)),
            ...each([-54, 54], (x) => B(BLUE, 6, 14, 236, x, 74, 0, 2, [-45, 0, 0])), ...each([-54, 54], (x) => B(BLUE, 5, 5, 224, x, 158, 6, 2, [-45, 0, 0])),
            ...each([[-54, 68, 28], [54, 68, 28], [-54, -72, 160], [54, -72, 160]], ([x, z, y]) => B(BLUE, 5, 66, 5, x, y - 6, z, 1.5)), B('#8b95a3', 116, 8, 60, 0, 168, -102, 2)],
        Railing: () => [...each([-74, -25, 25, 74], (x) => B(BLUE, 5, 92, 5, x, 0, 0, 1.5)), ...each([30, 60, 90], (y) => C(BLUE, 3, 3, 158, 0, y - 77, 0, 10, [0, 0, 90]))],
        Bridge: () => [B(BARK, 160, 5, 92, 0, 0, 0, 1), ...each([-64, -32, 0, 32, 64], (x) => B(WOOD, 29, 4, 96, x, 4, 0, 1)), ...each([-46, 46], (z) => B(BARK, 160, 6, 6, 0, 60, z, 2)), ...each([[-74, -46], [74, -46], [-74, 46], [74, 46]], ([x, z]) => B(BARK, 8, 66, 8, x, 0, z, 2))],
        Ramp: () => [P('#9aa2ae', [[-80, 0], [80, 0], [80, 62]], 120, 0, 0, 0, [0, 90, 0]), ...each([-30, 0, 30], (x) => B(YELLOW, 10, 2, 60, x, 30.5, 0, 0.5, [-21, 0, 0]))],
        Door: () => [B(WHITE, 104, 206, 14, 0, 0, 0, 2), B(TEAL, 86, 194, 16, 0, 0, 0, 2), B('#357d7a', 62, 70, 19, 0, 108, 0, 2), B('#357d7a', 62, 70, 19, 0, 20, 0, 2), S(YELLOW, 5, 5, 5, 34, 92, 12), S(YELLOW, 5, 5, 5, 34, 92, -12)],

        // ── Nature ──────────────────────────────────────────────────────
        Tree: () => [L(BARK, [[0, 0], [19, 0], [11, 24], [9, 110], [0, 110]], 0, 0, 0, 10, true), F(GREEN, 64, 52, 60, 0, 160, 0, 2), F('#7fb56a', 44, 38, 42, 32, 196, 12, 5), F('#5f9654', 42, 36, 40, -36, 178, -10, 8), ...cute(162, 61, 1.7)],
        Pine: () => [C(BARK, 10, 7, 40, 0, 0, 0, 9), C(PINE, 60, 14, 84, 0, 32, 0, 11), C('#478a62', 48, 9, 78, 0, 84, 0, 11), C('#52976d', 34, 0.5, 78, 0, 134, 0, 11), ...cute(104, 45, 1.1)],
        Birch: () => [C('#ece7da', 7, 5, 150, 0, 0, 0, 9), ...each([28, 66, 98], (y) => B(INK, 12, 3, 13, 0, y, 0, 1)), F('#c9c65a', 40, 56, 40, 0, 178, 0, 3), F('#dcd36a', 28, 36, 28, 18, 214, 8, 6), ...cute(184, 40, 1.3)],
        Palm: () => [...each([0, 1, 2, 3, 4], (i) => C(i % 2 ? '#94704a' : '#a27d55', 10 - i, 8 - i * 0.8, 42, i * i * 1.8, i * 40, 0, 9, [0, 0, 4 + i * 2])),
            ...each([0, 60, 120, 180, 240, 300], (a) => S('#5d9c58', 50, 4, 13, 32 + Math.cos(a * DEG) * 42, 196, -Math.sin(a * DEG) * 42, [0, a, -20])), S('#6b4a30', 8, 8, 8, 38, 188, 8), S('#6b4a30', 8, 8, 8, 24, 187, -5)],
        Bush: () => [F(GREEN, 44, 34, 38, 0, 28, 0, 4), F('#7fb56a', 28, 24, 26, 30, 22, 12, 7), F('#5f9654', 28, 24, 26, -30, 22, 8, 9), ...cute(32, 39, 1.1)],
        Flower: () => each([[-26, 8, PINK, 44], [4, -8, YELLOW, 56], [28, 12, WHITE, 38]], ([x, z, c, h]) => [C(GREEN, 2, 1.5, h, x, 0, z, 6), S(c, 13, 5, 13, x, h, z), S(c === YELLOW ? ORANGE : YELLOW, 5, 6, 5, x, h + 2, z), S(GREEN, 10, 2, 4, x + 8, h * 0.4, z, [0, 0, 25])]).flat(),
        Mushroom: () => [L(WHITE, [[0, 0], [16, 0], [10, 20], [11, 48], [0, 48]], 0, 0, 0, 14, true), L(RED, [[0, 0], [40, 0], [44, 8], [34, 28], [16, 40], [0, 43]], 0, 42, 0, 20, true), S(WHITE, 7, 4, 7, 16, 76, 16), S(WHITE, 6, 4, 6, -18, 73, 14), S(WHITE, 5, 3, 5, 2, 66, 34), ...cute(28, 12, 0.55)],
        Cactus: () => [L(PINE, [[0, 0], [17, 0], [20, 60], [18, 120], [9, 138], [0, 142]], 0, 0, 0, 12, true), C(PINE, 9, 9, 34, 30, 52, 0, 10, [0, 0, 90]), L(PINE, [[0, 0], [10, 0], [10, 34], [5, 44], [0, 46]], 44, 64, 0, 10, true), C(PINE, 8, 8, 30, -28, 32, 0, 10, [0, 0, 90]), L(PINE, [[0, 0], [9, 0], [9, 44], [5, 54], [0, 56]], -40, 42, 0, 10, true), S(PINK, 8, 6, 8, 0, 143, 0), ...cute(92, 20, 0.85)],
        Rock: () => [R(STONE, 42, 30, 36, 0, 20, 0, 2), R(SLATE, 20, 15, 18, 40, 9, 16, 5)],
        Boulder: () => [R(STONE, 70, 62, 62, 0, 44, 0, 4), R(SLATE, 36, 30, 32, 58, 20, 24, 8), F(GREEN, 34, 7, 28, -6, 98, 2, 3), ...cute(52, 62, 1.5)],
        Log: () => [C(BARK, 20, 18, 130, 0, -45, 0, 12, [0, 0, 90]), C('#d8b585', 15, 15, 132, 0, -46, 0, 12, [0, 0, 90]), F(GREEN, 26, 6, 14, -14, 38, 0, 6)],

        // ── Street ──────────────────────────────────────────────────────
        StreetLamp: () => [L(INK, [[0, 0], [14, 0], [13, 10], [6, 18], [4.5, 220], [0, 220]], 0, 0, 0, 12), C(INK, 3.5, 3.5, 60, 26, 186, 0, 8, [0, 0, 90]), B(INK, 40, 8, 18, 46, 212, 0, 3), B(GLOW, 32, 4, 13, 46, 209, 0, 1.5)],
        Bench: () => [...each([-17, 0, 17], (z) => B(WOOD, 124, 5, 14, 0, 40, z, 2)), ...each([58, 76], (y) => B(WOOD, 124, 14, 5, 0, y, -27, 2, [-8, 0, 0])), ...each([-46, 46], (x) => B(INK, 6, 40, 42, x, 0, -2, 2)), ...each([-46, 46], (x) => B(INK, 6, 54, 5, x, 38, -27, 2, [-8, 0, 0]))],
        Fountain: () => [L(STONE, [[0, 0], [78, 0], [78, 30], [68, 30], [66, 18], [0, 18]], 0, 0, 0, 28), C('#6fb8d6', 67, 67, 4, 0, 20, 0, 28), L(STONE, [[0, 0], [14, 0], [9, 12], [9, 44], [14, 52], [34, 62], [36, 68], [0, 68]], 0, 20, 0, 20), C('#8fcbe2', 31, 31, 3, 0, 86, 0, 20), L('#d2eef7', [[0, 0], [5, 0], [3, 34], [0, 40]], 0, 88, 0, 10, true)],
        Hydrant: () => [L(RED, [[0, 0], [18, 0], [18, 6], [13, 8], [13, 44], [17, 46], [17, 51], [12, 60], [4, 65], [0, 65]], 0, 0, 0, 16), C(YELLOW, 6, 6, 40, 0, 12, 0, 10, [0, 0, 90]), C(YELLOW, 7, 7, 12, 0, 24, 14, 10, [90, 0, 0])],
        TrashCan: () => [L(PINE, [[0, 0], [20, 0], [24, 66], [0, 66]], 0, 0, 0, 18), L(INK, [[0, 0], [27, 0], [27, 6], [20, 16], [0, 18]], 0, 66, 0, 18), ...each([18, 42], (y) => T('#326647', 23, 1.6, 0, y, 0, [90, 0, 0])), ...cute(40, 24, 0.8)],
        Sign: () => [C(STEEL, 3, 3, 150, 0, 0, 0, 8), B(WHITE, 84, 46, 5, 0, 100, 2, 4), B(BLUE, 78, 40, 6, 0, 103, 2, 3), P(WHITE, [[0, 0], [0, 20], [18, 10]], 2, 16, 113, 6), B(WHITE, 32, 6, 2, -10, 120, 6, 0.8)],
        Vending: () => [B(RED, 80, 176, 62, 0, 0, 0, 5), B(INK, 54, 112, 6, -8, 50, 30, 3), ...each([60, 86, 112, 136], (y, i) => B([YELLOW, TEAL, ORANGE, WHITE][i], 44, 16, 5, -8, y, 33, 3)), B(WHITE, 12, 26, 5, 30, 90, 30, 2), B(INK, 50, 18, 6, -8, 20, 30, 3)],
        Mailbox: () => [B(BLUE, 46, 62, 42, 0, 22, 0, 4), C(BLUE, 21, 21, 46, 0, 61, 0, 20, [0, 0, 90]), ...legs(NAVY, 36, 32, 24, 6), B(INK, 34, 5, 4, 0, 88, 20, 1), B(WHITE, 24, 16, 3, 0, 46, 21, 1.5), ...cute(70, 22, 0.9)],
        Kiosk: () => [B(TEAL, 150, 70, 90, 0, 0, 0, 4), B(CREAM, 160, 6, 100, 0, 70, 0, 2), ...each([[-70, 40], [70, 40], [-70, -40], [70, -40]], ([x, z]) => B(WHITE, 6, 90, 6, x, 74, z, 1.5)), ...each([-64, -32, 0, 32, 64], (x, i) => B(i % 2 ? WHITE : ORANGE, 32, 8, 118, x, 162, 0, 2)), ...each([-44, 0, 44], (x, i) => B([RED, YELLOW, GREEN][i], 32, 16, 28, x, 76, 22, 3))],

        // ── Transit ─────────────────────────────────────────────────────
        Car: () => [B(YELLOW, 104, 38, 216, 0, 20, 0, 12), B(INK, 88, 34, 116, 0, 54, -10, 12), B(YELLOW, 80, 8, 92, 0, 82, -12, 4), ...each([-34, 34], (x) => B(GLOW, 20, 10, 5, x, 38, 107, 2)), ...each([-34, 34], (x) => B(RED, 20, 9, 5, x, 40, -107, 2)), B(INK, 88, 9, 6, 0, 22, 107, 2), ...each([[-46, 66], [46, 66], [-46, -66], [46, -66]], ([x, z]) => wheel(21, 18, x, z)).flat()],
        Bike: () => [...each([-44, 44], (x) => T(INK, 28, 3, x, 31, 0)), ...each([-44, 44], (x) => C(STEEL, 4, 4, 10, x, 26, 0, 10, [90, 0, 0])), C(TEAL, 3, 3, 52, -19, 30, 0, 8, [0, 0, 52]), C(TEAL, 3, 3, 56, 14, 31, 0, 8, [0, 0, 40]), C(TEAL, 3, 3, 52, 6, 48, 0, 8, [0, 0, 90]), C(TEAL, 3, 3, 46, -14, 34, 0, 8, [0, 0, -18]), C(TEAL, 3, 3, 56, 38, 30, 0, 8, [0, 0, -14]), B(INK, 26, 6, 12, -22, 80, 0, 3), C(INK, 2.5, 2.5, 46, 31, 66, 0, 8, [90, 0, 0]), C(STEEL, 9, 9, 4, -4, 27, 0, 12, [90, 0, 0])],
        TrafficLight: () => [L(INK, [[0, 0], [12, 0], [11, 8], [4, 12], [4, 172], [0, 172]], 0, 0, 0, 10), B(INK, 34, 84, 26, 0, 150, 6, 6), ...each([[210, RED], [186, YELLOW], [162, GREEN]], ([y, c]) => S(c, 9, 9, 5, 0, y, 19)), B(INK, 42, 5, 30, 0, 233, 6, 2)],
        BusStop: () => [...each([[-72, -30], [72, -30], [-72, 26], [72, 26]], ([x, z]) => B(INK, 6, 170, 6, x, 0, z, 1.5)), B(NAVY, 168, 9, 84, 0, 170, 0, 3), B(GLASS, 138, 120, 3, 0, 34, -30, 1), B(WOOD, 104, 6, 26, -12, 42, -12, 2), B(INK, 5, 42, 20, -52, 0, -12, 1.5), B(INK, 5, 42, 20, 28, 0, -12, 1.5), B(BLUE, 5, 96, 50, 72, 42, -2, 2), B(WHITE, 7, 60, 38, 72, 66, -2, 1)],
        GasPump: () => [B(STONE, 84, 12, 60, 0, 0, 0, 3), B(WHITE, 58, 132, 38, 0, 12, 0, 5), B(RED, 62, 30, 42, 0, 118, 0, 5), B(INK, 40, 26, 5, 0, 80, 18, 2), B(GLASS, 34, 20, 6, 0, 83, 18, 1), B(INK, 9, 26, 14, 34, 66, 6, 3), T(INK, 20, 2.6, 36, 46, 6, [0, 90, 0])],
        Cone: () => [B(INK, 46, 5, 46, 0, 0, 0, 2), L(ORANGE, [[0, 0], [17, 0], [4, 58], [0, 58]], 0, 5, 0, 18), C(WHITE, 13.5, 10, 14, 0, 22, 0, 18), C(WHITE, 8.2, 5.8, 9, 0, 43, 0, 18)],
        Barrier: () => [...each([-54, 54], (x) => B(STEEL, 6, 92, 6, x, 0, 0, 1.5)), ...each([-54, 54], (x) => B(STEEL, 8, 5, 60, x, 0, 0, 2)), ...each([44, 72], (y) => B(WHITE, 138, 18, 5, 0, y, 4, 2)), ...each([-52, -17, 18, 53], (x) => B(RED, 17, 18, 6, x, 72, 4, 1)), ...each([-35, 0, 35], (x) => B(RED, 17, 18, 6, x, 44, 4, 1))],
        Tires: () => [...each([12, 34, 56], (y, i) => T([INK, '#3a3d45', INK][i], 24, 11, i * 2 - 2, y, 0, [90, 0, 0])), T(RED, 24, 11.2, 0, 78, 0, [90, 0, 0])],
        Flag: () => [L(INK, [[0, 0], [16, 0], [14, 6], [3, 9], [2.5, 190], [0, 190]], 0, 0, 0, 10), B(WHITE, 72, 48, 3, 38, 138, 0, 1), ...each([[14, 0], [50, 0], [32, 1], [68, 1], [14, 2], [50, 2]], ([x, r]) => B(INK, 18, 16, 4, x - 1, 170 - r * 16, 0, 0.5))],

        // ── Home ────────────────────────────────────────────────────────
        Table: () => [B(WOOD, 130, 7, 78, 0, 66, 0, 3), ...legs(BARK, 110, 58, 67, 7), L(WHITE, [[0, 0], [8, 0], [10, 16], [0, 16]], -26, 73, 8, 14), L(TEAL, [[0, 0], [8, 0], [10, 16], [0, 16]], 28, 73, -6, 14)],
        Chair: () => [B(WOOD, 48, 6, 46, 0, 40, 0, 3), ...legs(BARK, 38, 36, 41, 5), ...each([-19, 19], (x) => B(BARK, 5, 52, 5, x, 44, -20, 1.5, [-6, 0, 0])), B(WOOD, 46, 20, 5, 0, 76, -23, 3, [-6, 0, 0])],
        Sofa: () => [B(TEAL, 170, 28, 76, 0, 12, 0, 7), B(TEAL, 170, 60, 20, 0, 30, -30, 9), ...each([-78, 78], (x) => B('#357d7a', 22, 50, 78, x, 12, 0, 9)), ...each([-34, 34], (x) => B('#4ea39f', 64, 14, 54, x, 38, 6, 6)), ...each([[-74, 28], [74, 28], [-74, -28], [74, -28]], ([x, z]) => C(BARK, 4, 5, 12, x, 0, z, 8)), B(YELLOW, 34, 34, 12, -48, 50, -10, 6, [-16, 0, 8])],
        Bed: () => [B(WOOD, 124, 22, 190, 0, 10, 0, 4), B(WHITE, 116, 20, 180, 0, 30, 2, 8), B(BLUE, 120, 14, 120, 0, 40, 32, 7), ...each([-28, 28], (x) => B(WHITE, 46, 14, 30, x, 48, -66, 6)), B(WOOD, 128, 76, 8, 0, 8, -96, 4)],
        Shelf: () => [...each([-58, 58], (x) => B(WOOD, 6, 180, 34, x, 0, 0, 2)), ...each([4, 60, 116, 172], (y) => B(WOOD, 116, 5, 34, 0, y, 0, 1.5)), ...each([[-40, 9, RED], [-26, 9, NAVY], [-12, 9, YELLOW], [30, 65, TEAL], [16, 65, CREAM], [-34, 121, ORANGE]], ([x, y, c]) => B(c, 12, 38, 24, x, y, 0, 1.5)), S(WHITE, 13, 13, 13, 30, 134, 0)],
        Desk: () => [B(CREAM, 140, 6, 68, 0, 68, 0, 2), B(NAVY, 36, 68, 60, 48, 0, 0, 3), B(INK, 5, 68, 60, -62, 0, 0, 1.5), B(INK, 64, 40, 5, -10, 86, -14, 3), B(GLASS, 58, 34, 6, -10, 89, -13, 1), B(INK, 8, 14, 6, -10, 74, -16, 1), B(STEEL, 50, 3, 18, -10, 74, 14, 1)],
        Plant: () => [L(ORANGE, [[0, 0], [16, 0], [22, 34], [25, 34], [25, 40], [0, 40]], 0, 0, 0, 16), ...each([0, 72, 144, 216, 288], (a, i) => S(i % 2 ? GREEN : '#5f9654', 9, 40, 5, Math.cos(a * DEG) * 17, 74, -Math.sin(a * DEG) * 17, [0, a, -24])), S('#7fb56a', 9, 42, 6, 0, 84, 0)],
        FloorLamp: () => [L(INK, [[0, 0], [20, 0], [19, 4], [2.5, 6], [2.5, 140], [0, 140]], 0, 0, 0, 16), L(GLOW, [[0, 0], [28, 0], [19, 36], [0, 36]], 0, 126, 0, 20)],
        TV: () => [B(WOOD, 130, 34, 36, 0, 8, 0, 3), ...legs(BARK, 110, 24, 10, 5), B(INK, 118, 70, 7, 0, 50, 0, 3), B('#3c5f86', 110, 62, 8, 0, 54, 0, 1), B(INK, 34, 8, 14, 0, 42, 0, 2)],

        // ── Objects ─────────────────────────────────────────────────────
        Crate: () => [B('#c69a63', 74, 74, 74, 0, 0, 0, 2), ...each([0, 64], (y) => B(WOOD, 80, 10, 80, 0, y, 0, 2)), ...each([[-35, 35], [35, 35], [-35, -35], [35, -35]], ([x, z]) => B(WOOD, 10, 74, 10, x, 0, z, 2)), B(WOOD, 9, 86, 78, 0, -6, 0, 2, [0, 0, 45])],
        Barrel: () => [L(BLUE, [[0, 0], [25, 0], [26, 3], [26, 27], [28, 29], [28, 31], [26, 33], [26, 57], [28, 59], [28, 61], [26, 63], [26, 86], [24, 90], [22, 86], [0, 86]], 0, 0, 0, 22), C(STEEL, 4, 4, 4, 11, 86, 6, 10)],
        Tank: () => [L('#4f9a5f', [[0, 0], [52, 0], [62, 12], [62, 150], [50, 172], [26, 182], [0, 184]], 0, 12, 0, 28, true), ...each([44, 124], (y) => T('#3f7f4d', 62, 3, 0, y, 0, [90, 0, 0])), C(STEEL, 10, 10, 20, 0, 190, 0, 12), ...each([0, 120, 240], (a) => B(INK, 10, 20, 10, Math.cos(a * DEG) * 46, 0, Math.sin(a * DEG) * 46, 2)), B(YELLOW, 40, 28, 4, 0, 92, 62, 2), C(INK, 14, 14, 6, 0, 54, 62, 16, [90, 0, 0])],
        Container: () => [B('#c9573f', 160, 130, 300, 0, 4, 0, 3), ...each([-120, -80, -40, 0, 40, 80, 120], (z) => B('#b54b35', 166, 116, 12, 0, 11, z, 2)), ...each([-39, 39], (x) => B('#d96a50', 74, 116, 5, x, 11, 151, 2)), ...each([-14, 14], (x) => B(STEEL, 4, 112, 5, x, 13, 155, 1))],
        Pallet: () => [...each([-44, 0, 44], (x) => B(BARK, 10, 9, 90, x, 0, 0, 1.5)), ...each([-39, -19.5, 0, 19.5, 39], (z) => B(WOOD, 100, 4, 14, 0, 9, z, 1))],
        Pipes: () => [...each([[-62, 0], [62, 0]], ([x]) => L(STEEL, [[0, 0], [16, 0], [16, 5], [10, 6], [10, 150], [0, 150]], x, 0, 0, 14)), C(STEEL, 10, 10, 128, 0, 86, 0, 14, [0, 0, 90]), ...each([-62, 62], (x) => S('#a3aab4', 14, 14, 14, x, 150, 0)), T(RED, 15, 3, 0, 150, 18), C(RED, 2.5, 2.5, 18, 0, 141, 9, 8, [90, 0, 0])],
        Ladder: () => [...each([-22, 22], (x) => B(YELLOW, 6, 200, 6, x, 0, 0, 2)), ...each([20, 48, 76, 104, 132, 160, 186], (y) => C(STEEL, 2.5, 2.5, 42, 0, y - 21, 0, 8, [0, 0, 90]))],
        Lantern: () => [L(INK, [[0, 0], [12, 0], [10, 6], [2.5, 8], [2.5, 70], [0, 70]], 0, 0, 0, 10), L('#e8604c', [[0, 0], [12, 0], [24, 12], [26, 24], [24, 36], [12, 48], [0, 48]], 0, 70, 0, 14, true), C(INK, 13, 13, 5, 0, 68, 0, 12), C(INK, 13, 13, 5, 0, 115, 0, 12)],

        // ── Fun ─────────────────────────────────────────────────────────
        Tent: () => [P(ORANGE, [[-76, 0], [76, 0], [0, 104]], 150, 0, 0, 0), P('#7c3b26', [[-34, 0], [34, 0], [0, 76]], 3, 0, 0, 75), B(CREAM, 6, 6, 160, 0, 101, 0, 2), ...each([-1, 1], (s) => P('#f3a35d', [[0, 0], [26, 0], [0, 78]].map(([x, y]) => [x * s, y]), 4, s * 46, 0, 78, [0, s * -28, 0]))],
        Campfire: () => [...each([0, 60, 120], (a) => C(BARK, 6, 5, 66, 0, -20, 0, 8, [0, a, 82])), ...each([0, 51, 103, 154, 206, 257, 309], (a, i) => R(SLATE, 11, 9, 10, Math.cos(a * DEG) * 38, 6, Math.sin(a * DEG) * 38, i)), L(ORANGE, [[0, 0], [15, 6], [17, 18], [7, 42], [0, 58]], 0, 14, 0, 9, true), L(GLOW, [[0, 0], [9, 5], [10, 13], [4, 28], [0, 36]], 3, 15, 5, 8, true)],
        Balloon: () => each([[-14, 128, RED], [16, 146, YELLOW], [2, 112, BLUE]], ([x, y, c]) => [S(c, 21, 25, 21, x, y, 0), C(c, 4, 0.5, 6, x, y - 30, 0, 8), C(WHITE, 0.6, 0.6, y - 32, x * 0.55, 2, 0, 5, [0, 0, x * -0.35])]).flat().concat([B(STONE, 12, 10, 12, 0, 0, 0, 3)]),
        Torch: () => [C(BARK, 5, 6, 96, 0, 0, 0, 9), L(INK, [[0, 0], [8, 0], [13, 16], [0, 16]], 0, 92, 0, 12), L(ORANGE, [[0, 0], [10, 4], [12, 14], [5, 32], [0, 44]], 0, 104, 0, 9, true), L(GLOW, [[0, 0], [6, 3], [7, 9], [3, 20], [0, 27]], 1, 105, 5, 8, true)],
        Crystal: () => each([[0, 0, 15, 92, 0, 0], [22, 6, 10, 58, 0, -18], [-20, 8, 11, 66, 0, 16], [4, -18, 9, 48, 14, 0], [6, 20, 8, 38, -18, -6]], ([x, z, r, h, a, b]) => L('#8f7be0', [[0, 0], [r * 0.7, 0], [r, h * 0.7], [0, h]], x, 0, z, 6, false, [a, 0, b])).concat([R(SLATE, 38, 9, 34, 0, 3, 0, 3)]),
        Arcade: () => [B(NAVY, 64, 168, 60, 0, 0, -6, 5), B(PINK, 66, 28, 66, 0, 142, -3, 4), B(INK, 54, 46, 8, 0, 92, 24, 3, [-12, 0, 0]), B(TEAL, 46, 38, 9, 0, 96, 25, 2, [-12, 0, 0]), B(PINK, 62, 8, 32, 0, 76, 32, 3, [12, 0, 0]), C(INK, 2, 2, 12, -14, 84, 34, 8), S(RED, 5, 5, 5, -14, 98, 34), ...each([[8, YELLOW], [20, WHITE]], ([x, c]) => C(c, 4, 4, 3, x, 83, 36, 10))],
        Boombox: () => [B(INK, 150, 78, 44, 0, 0, 0, 9), B(STEEL, 138, 20, 5, 0, 52, 21, 2), ...each([-48, 48], (x) => [C(STEEL, 27, 27, 5, x, 26, 20, 24, [90, 0, 0]), C('#17181d', 22, 18, 5, x, 26, 23, 24, [90, 0, 0]), S(YELLOW, 8, 8, 5, x, 28, 26)]).flat(), B(RED, 34, 24, 5, 0, 18, 21, 2), ...each([-24, -8, 8, 24], (x) => B(YELLOW, 9, 5, 9, x, 78, 8, 1)), ...each([-58, 58], (x) => B(STEEL, 7, 24, 9, x, 76, -6, 2)), B(STEEL, 123, 8, 10, 0, 98, -6, 3)],
        Speaker: () => [B('#22232a', 104, 200, 76, 0, 0, 0, 7), ...each([[52, 38], [136, 30]], ([y, r]) => [C(STEEL, r + 4, r + 4, 5, 0, y - 2, 38, 28, [90, 0, 0]), C('#0f1014', r, r * 0.7, 6, 0, y - 3, 41, 28, [90, 0, 0]), S(YELLOW, r * 0.34, r * 0.34, 7, 0, y, 42)]).flat(), ...each([-26, 0, 26], (x) => S(RED, 7, 7, 5, x, 182, 38))],
        Horseshoe: () => [...each([-58, -35, -12, 12, 35, 58].map((a) => a * 2.4), (a) => B(YELLOW, 26, 44, 16, Math.sin(a * DEG) * 52, 66 - Math.cos(a * DEG) * 52 - 22, 0, 5, [0, 0, a - 90])), ...each([-108, -40, 40, 108], (a) => S(INK, 5, 5, 4, Math.sin(a * DEG) * 52, 66 - Math.cos(a * DEG) * 52, 9))],
        FilmLight: () => [...each([0, 120, 240], (a) => C(INK, 2.5, 2.5, 96, Math.cos(a * DEG) * 16, -4, -Math.sin(a * DEG) * 16, 7, [0, a, 20])), C(STEEL, 3, 3, 100, 0, 80, 0, 8), B(INK, 56, 44, 26, 0, 168, 0, 4, [14, 0, 0]), B(GLOW, 48, 36, 6, 0, 169, 13, 2, [14, 0, 0]), ...each([-1, 1], (s) => B(INK, 3, 40, 26, s * 36, 164, 24, 1, [14, s * 28, 0]))],
        FilmCamera: () => [...each([90, 210, 330], (a) => C(INK, 2.5, 2.5, 116, Math.cos(a * DEG) * 20, -4, -Math.sin(a * DEG) * 20, 7, [0, a, 20])), B(INK, 30, 34, 58, 0, 110, -4, 4), C(INK, 12, 14, 26, 0, 114, 36, 16, [-90, 0, 0]), C(GLASS, 11, 11, 3, 0, 125.5, 49, 16, [90, 0, 0]), ...each([-18, 14], (z) => C('#3f424b', 17, 17, 9, 0, 152, z, 18, [0, 0, 90])), B(STEEL, 14, 12, 18, 16, 128, -26, 3)],

        // ── Faces ───────────────────────────────────────────────────────
        Grin: () => head(YELLOW, [...eyes(), S('#7c2f25', 22, 13, 6, 0, 32, 41), S(WHITE, 18, 5, 5, 0, 39, 44)]),
        Neutral: () => head(YELLOW, [...eyes(), B(INK, 30, 5, 5, 0, 28, 41, 2)]),
        Sad: () => head('#8fb4e8', [...eyes(INK, 54), S(INK, 14, 3, 4, 0, 27, 42), S(INK, 4, 7, 4, -14, 22, 40, [0, 0, 25]), S(INK, 4, 7, 4, 14, 22, 40, [0, 0, -25]), S(WHITE, 5, 8, 4, -24, 38, 39)]),
        Cool: () => head(YELLOW, [B(INK, 34, 20, 8, -19, 48, 40, 7), B(INK, 34, 20, 8, 19, 48, 40, 7), B(INK, 84, 5, 10, 0, 62, 34, 2), S(INK, 14, 3, 4, 4, 28, 43, [0, 0, 12])]),
        Love: () => head(YELLOW, [...each([-18, 18], (x) => [S(RED, 7, 7, 4, x - 5, 61, 41, [0, 0, 20]), S(RED, 7, 7, 4, x + 5, 61, 41, [0, 0, -20]), S(RED, 7, 8, 4, x, 54, 42)]).flat(), S('#7c2f25', 18, 11, 6, 0, 30, 41)]),
        Surprised: () => head(YELLOW, [...eyes(INK, 60, 7), S('#7c2f25', 9, 12, 6, 0, 30, 42)]),
        Robot: () => [B('#b9c3cf', 84, 68, 72, 0, 6, 0, 12), B(INK, 62, 26, 6, 0, 36, 35, 7), ...each([-15, 15], (x) => S('#64e0f0', 7, 7, 4, x, 49, 38)), B(INK, 34, 6, 5, 0, 18, 36, 2), C(STEEL, 2, 2, 16, 0, 74, 0, 8), S(RED, 6, 6, 6, 0, 93, 0), ...each([-45, 45], (x) => C(STEEL, 11, 11, 10, x, 35, 0, 12, [0, 0, 90]))],
        Ghost: () => [L(WHITE, [[0, 4], [40, 0], [40, 50], [34, 74], [20, 90], [0, 96]], 0, 6, 0, 22, true), ...each([-26, 0, 26], (x) => S(WHITE, 14, 12, 14, x, 10, 24)), ...eyes(INK, 66, 6).map((e) => ({ ...e, pos: { ...e.pos, z: 34 } })), S('#7c2f25', 7, 9, 5, 0, 46, 39), ...each([-44, 44], (x) => S(WHITE, 14, 9, 10, x, 48, 6, [0, 0, x > 0 ? -30 : 30]))],
        Alien: () => [L('#9ccf6a', [[0, 0], [14, 2], [30, 22], [42, 56], [36, 84], [18, 98], [0, 100]], 0, 0, 0, 22, true), S(INK, 9, 17, 6, -18, 54, 33, [0, -20, 25]), S(INK, 9, 17, 6, 18, 54, 33, [0, 20, -25]), B(INK, 14, 3, 4, 0, 17, 24, 1), ...each([-14, 14], (x) => [C('#9ccf6a', 1.8, 1.8, 24, x * 1.3, 92, 0, 6, [0, 0, x]), S(YELLOW, 5, 5, 5, x * 1.6, 117, 0)]).flat()],
        Skull: () => [S(WHITE, 44, 42, 46, 0, 56, 0), B(WHITE, 48, 30, 44, 0, 4, 12, 8), ...each([-17, 17], (x) => S(INK, 12, 13, 8, x, 50, 39)), P(INK, [[-6, 0], [6, 0], [0, 11]], 4, 0, 28, 43), ...each([-14, -5, 5, 14], (x) => B(INK, 2.5, 15, 3, x, 4, 34, 0.5))]
    };
    // The colour a model shows in lists, where it is not its first part's.
    const MAIN = { House: CREAM, Tree: GREEN, Pine: PINE, Bush: GREEN, Rock: STONE, Boulder: STONE, Car: YELLOW, Crystal: '#8f7be0', Barrel: BLUE, Tent: ORANGE };

    const build = (type) => {
        const children = RECIPES[type]().map((p, i) => ({ id: `${type}Part_${i + 1}`, ...p }));
        return { color: MAIN[type] || (children[0] && children[0].color) || WHITE, children };
    };

    // ─────────────────────────────────────────────────────────────────
    //  CATEGORIES
    // ─────────────────────────────────────────────────────────────────
    const CATEGORIES = [
        { id: 'build',   label: 'Buildings', emoji: '🏠' },
        { id: 'nature',  label: 'Nature',    emoji: '🌿' },
        { id: 'urban',   label: 'Street',    emoji: '🏙️' },
        { id: 'transit', label: 'Transit',   emoji: '🚦' },
        { id: 'home',    label: 'Home',      emoji: '🛋️' },
        { id: 'props',   label: 'Objects',   emoji: '📦' },
        { id: 'fun',     label: 'Fun',       emoji: '🎪' },
        { id: 'faces',   label: 'Faces',     emoji: '😀' }
    ];

    // Bump when recipes change: untouched models are refreshed, edited ones stay.
    const VERSION = 6;
    // Only what is seen counts: storing a model adds fields of the editor to it.
    const xyz = (v) => v && { x: v.x, y: v.y, z: v.z };
    const plain = (c) => {
        const o = { id: c.id, type: c.type, params: c.params, color: c.color, pos: xyz(c.pos), rot: xyz(c.rot), scale: xyz(c.scale) };
        if (c.visible === false) o.visible = false;
        if (c.wireframe) o.wireframe = true;
        if (c.children && c.children.length) o.children = c.children.map(plain);
        return o;
    };
    const signature = (model) => {
        const seen = JSON.stringify([model.color, xyz(model.scale), (model.children || []).map(plain)], (k, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v));
        let h = 0;
        for (let i = 0; i < seen.length; i++) h = (Math.imul(h, 31) + seen.charCodeAt(i)) | 0;
        return h;
    };

    const META = {};
    const cat = (id, list) => list.split(' ').forEach((pair) => { const [type, emoji] = pair.split(':'); META[type] = { emoji, cat: id }; });
    cat('build', 'House:🏠 Bldg:🏢 Shop:🏪 Shutter:🏬 Temple:🏛️ Arch:⛩️ Stairs:🪜 Railing:🚸 Bridge:🌉 Ramp:📐 Door:🚪');
    cat('nature', 'Tree:🌳 Pine:🌲 Birch:🍂 Palm:🌴 Bush:🌿 Flower:🌷 Mushroom:🍄 Cactus:🌵 Rock:🪨 Boulder:🗿 Log:🪵');
    cat('urban', 'StreetLamp:💡 Bench:🪑 Fountain:⛲ Hydrant:🧯 TrashCan:🗑️ Sign:🪧 Vending:🥤 Mailbox:📮 Kiosk:🍊');
    cat('transit', 'Car:🚕 Bike:🚲 TrafficLight:🚦 BusStop:🚏 GasPump:⛽ Cone:🔶 Barrier:🚧 Tires:🛞 Flag:🏁');
    cat('home', 'Table:🍽️ Chair:💺 Sofa:🛋️ Bed:🛏️ Shelf:📚 Desk:🖥️ Plant:🪴 FloorLamp:🔆 TV:📺');
    cat('props', 'Crate:📦 Barrel:🛢️ Tank:🟢 Container:🟥 Pallet:🟫 Pipes:🔧 Ladder:🧗 Lantern:🏮');
    cat('fun', 'Tent:⛺ Campfire:🔥 Balloon:🎈 Torch:🕯️ Crystal:🔮 Arcade:🕹️ Boombox:📻 Speaker:🔊 Horseshoe:🧲 FilmLight:🔦 FilmCamera:🎥');
    cat('faces', 'Grin:😀 Neutral:😐 Sad:😢 Cool:😎 Love:😍 Surprised:😮 Robot:🤖 Ghost:👻 Alien:👽 Skull:💀');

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
        spawn(type, m, quiet = false) {
            const recipe = RECIPES[type];
            if (!recipe) { console.warn('[PrefabLibrary] Unknown prefab type:', type); return null; }
            const { color, children } = build(type);
            const id = m._nextName(type);
            const obj = m._pushGroup(id, color, children, quiet);
            obj.metadata = { stock: signature(obj) };
            return obj;
        },

        VERSION,

        /**
         * May this stored model be replaced by the current recipe? Yes when it
         * is one of ours and nobody has changed it since it was built.
         */
        isUntouched(model) {
            const stock = model && model.metadata && model.metadata.stock;
            return stock === undefined ? !(model && model.metadata && model.metadata.kept) : stock === signature(model);
        },

        /** 'TrafficLight_2' → 'Traffic Light 2'. The first of a kind has no number. */
        labelForId(id) {
            const [, type, n] = /^(.*?)(?:_(\d+))?$/.exec(String(id));
            if (!RECIPES[type]) return String(id);
            const name = type === 'Bldg' ? 'Building' : type.replace(/([a-z])([A-Z])/g, '$1 $2');
            return n && n !== '1' ? `${name} ${n}` : name;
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
         * Modeller — used to seed AssetRegistry so PLAY/MAP always have the
         * full prefab catalog even before the MODEL studio is opened.
         * @param {string} type
         * @returns {object|null} { id, name, emoji, tags, model }
         */
        buildDefaultAsset(type) {
            const recipe = RECIPES[type];
            if (!recipe) return null;
            const { color, children } = build(type);
            const id = `${type}_1`;
            const model = {
                id, type: 'Group',
                pos: { x: 0, y: 0, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 },
                color, children
            };
            model.metadata = { stock: signature(model) };
            return { id, name: this.labelForId(id), emoji: this.emojiFor(type), tags: ['cat:' + this.categoryFor(type)], model };
        },

        /** Build default AssetDefinitions for every prefab type. */
        buildDefaultAssets() {
            return Object.keys(RECIPES).map((t) => this.buildDefaultAsset(t)).filter(Boolean);
        }
    };
})();

if (typeof window !== 'undefined') window.PrefabLibrary = PrefabLibrary;
