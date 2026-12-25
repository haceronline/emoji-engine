// src/games/platform/PlatformGame.js
// Platform: jump from block to block to the flag.
//
// Levels are written as a walk. Each block says how to get to it from the last:
//   [kind, gap, rise, width, depth, options]
// gap = empty space to jump, rise = how much higher it is. Options: turn (-1 left,
// 1 right), side (shift), gem (true or height), move ([dx, dy, dz, seconds]).
// Reach of a jump: 230 running, 290 with Shift; height 120, or 330 from a spring.
// Kinds: b block, c checkpoint, f falls when stepped on, s spring, e end.

// More options: foe (an emoji walks on it, jump on its head), spin (seconds a bar
// takes to go round), ice (slippery), rest is a matter of theme.
//
// WORLDS: what each level is made of. `body` is under the top, `tall` how deep it
// goes, `sea` the colour far below, `on` small things on the blocks, `isle` what
// stands on the islands around.

const PLATFORM_WORLDS = {
    meadow: { top: '#7ed36b', body: '#9a7350', sky: [[74, 152, 228], [212, 238, 252]], sea: null, foe: 'Sad', on: ['Flower', 'Mushroom', 'Bush'], isle: [['House', 'Tree'], ['Tree', 'Flower'], ['Birch', 'Bench'], ['Fountain', 'Bush']] },
    beach: { top: '#f2d596', body: '#c9a56b', sky: [[48, 154, 220], [206, 240, 246]], sea: '#2fb3d0', foe: 'Surprised', on: ['Rock', 'Flower', 'Barrel'], isle: [['Palm', 'Tent'], ['Palm', 'Rock'], ['Kiosk', 'Palm'], ['Palm', 'Boulder']] },
    city: { top: '#aeb6c6', body: '#8a5f4b', sky: [[214, 112, 84], [255, 214, 150]], sea: null, horizon: 'city', tall: 1100, windows: '#ffe2a0', foe: 'Robot', on: ['Plant', 'Barrel', 'Pipes'], isle: [['Bldg'], ['Bldg', 'Tank'], ['Shop', 'StreetLamp'], ['Bldg']] },
    ice: { top: '#e9f5fd', body: '#7fb6dd', sky: [[96, 150, 214], [232, 242, 252]], sea: '#bfe0f2', ice: true, foe: 'Ghost', on: ['Rock', 'Crystal'], isle: [['Pine', 'Pine'], ['House', 'Pine'], ['Pine', 'Boulder'], ['Pine', 'Tent']], grass: '#eef5fb' },
    jungle: { top: '#4fae5b', body: '#6c7b58', sky: [[58, 128, 118], [206, 230, 196]], sea: '#3f7f62', foe: 'Alien', on: ['Mushroom', 'Bush', 'Flower'], isle: [['Temple', 'Palm'], ['Palm', 'Bush'], ['Arch', 'Tree'], ['Boulder', 'Palm']], grass: '#4fa055' },
    lava: { top: '#5a4a52', body: '#33282f', sky: [[66, 22, 32], [240, 112, 58]], sea: '#ff6a2b', glow: true, foe: 'Skull', on: ['Rock', 'Torch'], isle: [['Boulder', 'Torch'], ['Skull', 'Rock'], ['Temple', 'Torch'], ['Boulder', 'Rock']], grass: '#4a3b42' },
    candy: { top: '#ff9ccb', body: '#fff0f7', sky: [[150, 120, 230], [255, 206, 232]], sea: '#ffd9ec', foe: 'Love', on: ['Balloon', 'Flower'], isle: [['Balloon', 'Tree'], ['Fountain', 'Balloon'], ['Kiosk', 'Balloon'], ['Arcade', 'Balloon']], grass: '#c7f0d8' },
    space: { top: '#8f86d8', body: '#3a3568', sky: [[6, 6, 24], [48, 32, 96]], sea: null, moon: true, foe: 'Alien', on: ['Crystal', 'Rock'], isle: [['Crystal', 'Rock'], ['Alien', 'Crystal'], ['Boulder', 'Crystal'], ['Robot', 'Tank']], grass: '#6a62a8' },
    crown: { top: '#ffe08a', body: '#7b5bd6', sky: [[86, 52, 168], [255, 190, 150]], sea: '#ffd9b0', foe: 'Skull', on: ['Balloon', 'Crystal', 'Torch'], isle: [['House', 'Tree'], ['Palm', 'Tent'], ['Temple', 'Torch'], ['Balloon', 'Arcade'], ['Pine', 'Pine'], ['Bldg']], grass: '#8fd694' }
};

const PLATFORM_LEVELS = [
    {
        name: 'Green hills', emoji: '🌼', world: 'meadow', blocks: [
            ['b', 0, 0, 300, 300], ['b', 80, 0, 220, 260, { gem: true }], ['b', 110, 40, 200, 200, { gem: true }], ['b', 120, 40, 200, 200, { gem: 90 }],
            ['b', 110, 0, 420, 240, { foe: true, gem: true }], ['c', 120, 0, 240, 240, { turn: 1 }], ['b', 130, 60, 170, 170, { gem: true }], ['b', 130, 60, 170, 170, { gem: true, side: 80 }],
            ['s', 110, 0, 150, 150, { gem: 270 }], ['b', 90, 260, 260, 260, { gem: true, turn: 1 }], ['b', 130, -80, 180, 240, { gem: 90 }], ['b', 120, -60, 420, 240, { foe: true, gem: true }],
            ['b', 130, 40, 170, 170, { gem: true }], ['e', 140, 40, 320, 320]
        ]
    },
    {
        name: 'Sunny coast', emoji: '🏖️', world: 'beach', blocks: [
            ['b', 0, 0, 300, 280], ['b', 120, 50, 180, 180, { gem: true }], ['b', 200, 0, 180, 180, { move: [150, 0, 0, 4], gem: true }], ['c', 200, 0, 260, 240, { turn: -1 }],
            ['b', 110, 0, 180, 180, { move: [0, 160, 0, 4.5], gem: true }], ['b', 120, 150, 200, 200, { gem: true }], ['b', 120, 0, 460, 220, { foe: true, gem: true }], ['b', 210, 0, 180, 180, { move: [0, 0, 110, 3.6], gem: 90 }],
            ['c', 220, 0, 240, 240, { turn: 1 }], ['s', 110, 0, 150, 150, { gem: 260 }], ['b', 90, 250, 220, 220, { gem: true }], ['f', 130, 0, 160, 160], ['f', 120, 0, 160, 160, { gem: true, side: 90 }],
            ['b', 130, 40, 240, 240, { spin: 5, gem: true }], ['b', 140, 60, 170, 170, { side: -90, gem: true }], ['e', 150, 40, 320, 320]
        ]
    },
    {
        name: 'Rooftops', emoji: '🏙️', world: 'city', blocks: [
            ['b', 0, 0, 320, 320], ['b', 140, 40, 260, 260, { gem: true }], ['b', 150, 60, 240, 240, { gem: true }], ['b', 160, -90, 460, 300, { foe: true, gem: true, turn: 1 }], ['c', 160, 60, 260, 260],
            ['b', 200, 0, 170, 170, { move: [160, 0, 0, 3.8], gem: true, plank: true }], ['b', 200, 40, 280, 280, { spin: 4.6, gem: true }], ['s', 130, 0, 200, 200, { gem: 280, turn: -1 }], ['b', 110, 280, 300, 260, { gem: true }],
            ['c', 170, -60, 260, 260], ['f', 130, 20, 150, 150, { gem: true, plank: true }], ['f', 130, 20, 150, 150, { plank: true }], ['b', 140, 20, 480, 280, { foe: 2, gem: true, turn: 1 }],
            ['b', 120, 0, 170, 170, { move: [0, 190, 0, 4], gem: true, plank: true }], ['b', 120, 190, 220, 220, { gem: true }], ['b', 200, 0, 170, 170, { move: [0, 0, 120, 3.4], plank: true }], ['e', 210, 20, 360, 360]
        ]
    },
    {
        name: 'Frozen lake', emoji: '🧊', world: 'ice', blocks: [
            ['b', 0, 0, 300, 300], ['b', 100, 0, 240, 260, { gem: true }], ['b', 110, 40, 220, 220, { gem: true }], ['b', 110, 30, 460, 280, { gem: true, foe: true }], ['c', 120, 0, 260, 260, { turn: -1 }],
            ['b', 120, 0, 220, 220, { gem: true, side: 100 }], ['b', 120, 0, 220, 220, { gem: true, side: -200 }], ['b', 200, 0, 220, 220, { move: [140, 0, 0, 4.6], gem: true }], ['c', 190, 40, 260, 260, { turn: -1 }],
            ['s', 100, 0, 170, 170, { gem: 270 }], ['b', 90, 260, 300, 300, { spin: 5.4, gem: true }], ['f', 120, 0, 180, 180, { gem: true }], ['f', 120, 20, 180, 180], ['b', 130, 20, 480, 260, { foe: 2, gem: true }],
            ['b', 130, 50, 200, 200, { gem: 90 }], ['e', 140, 20, 340, 340]
        ]
    },
    {
        name: 'Lost temple', emoji: '🗿', world: 'jungle', blocks: [
            ['b', 0, 0, 280, 280], ['f', 110, 0, 160, 160, { gem: true }], ['f', 110, 30, 160, 160], ['f', 110, 30, 160, 160, { gem: true }], ['c', 120, 0, 240, 240, { turn: 1 }],
            ['s', 100, 0, 140, 140, { gem: 260 }], ['b', 90, 260, 260, 260, { gem: true, spin: 4 }], ['f', 130, 0, 140, 140, { side: 90 }], ['f', 130, 0, 140, 140, { side: -180, gem: true }], ['c', 130, 40, 240, 240, { turn: -1 }],
            ['b', 120, 0, 500, 240, { foe: 2, gem: true }], ['b', 120, 0, 170, 170, { move: [0, 180, 0, 4.2], gem: true }], ['b', 120, 180, 170, 170, { gem: true, turn: -1 }], ['f', 120, 30, 130, 130, { gem: true }],
            ['b', 190, 0, 160, 160, { move: [140, 0, 0, 3.4] }], ['s', 160, 0, 140, 140, { gem: 260 }], ['e', 90, 270, 340, 340]
        ]
    },
    {
        name: 'Volcano', emoji: '🌋', world: 'lava', blocks: [
            ['b', 0, 0, 260, 260], ['b', 150, 60, 150, 150, { gem: true }], ['f', 140, 30, 140, 140, { gem: true }], ['b', 140, 30, 280, 280, { spin: 3.6, gem: true, turn: -1 }], ['c', 140, 0, 220, 220],
            ['b', 200, 0, 150, 150, { move: [170, 0, 0, 3.4], gem: true }], ['b', 200, 0, 150, 150, { move: [-170, 0, 0, 3.4], gem: true }], ['b', 180, 40, 460, 230, { foe: 2, gem: true }], ['c', 140, 40, 220, 220, { turn: 1 }],
            ['f', 130, 40, 130, 130], ['f', 130, 40, 130, 130, { side: 110, gem: true }], ['f', 130, 40, 130, 130, { side: -110 }], ['s', 130, 0, 130, 130, { gem: 280 }], ['b', 100, 285, 280, 280, { spin: 3.4, gem: true }],
            ['c', 150, 0, 220, 220, { turn: 1 }], ['b', 190, 0, 140, 140, { move: [0, 0, 130, 3], gem: true }], ['b', 200, 30, 420, 220, { foe: true, gem: true }], ['e', 160, 60, 320, 320]
        ]
    },
    {
        name: 'Candy clouds', emoji: '🍭', world: 'candy', blocks: [
            ['b', 0, 0, 280, 280], ['s', 90, 0, 140, 140, { gem: 260 }], ['b', 90, 260, 200, 200, { gem: true }], ['s', 110, -40, 140, 140, { turn: 1, gem: 270 }], ['b', 90, 270, 200, 200, { gem: true }],
            ['c', 200, 0, 220, 220], ['b', 120, 0, 480, 220, { foe: 2, gem: true }], ['b', 200, 0, 150, 150, { move: [0, 170, 0, 3.6], gem: true }], ['b', 130, 170, 280, 280, { spin: 3.8, gem: true, turn: 1 }], ['f', 130, 40, 130, 130],
            ['f', 130, 40, 130, 130, { gem: true, side: 100 }], ['f', 130, 40, 130, 130, { side: -100 }], ['c', 130, 0, 220, 220, { turn: -1 }], ['b', 200, 0, 150, 150, { move: [160, 0, 0, 3], gem: true }], ['s', 190, 0, 130, 130, { gem: 280 }], ['s', 110, 250, 130, 130, { gem: 280 }], ['e', 100, 280, 340, 340]
        ]
    },
    {
        name: 'Moon walk', emoji: '🪐', world: 'space', blocks: [
            ['b', 0, 0, 280, 280], ['b', 260, 100, 170, 170, { gem: 120 }], ['b', 300, 120, 160, 160, { gem: true, turn: 1 }], ['b', 320, 0, 180, 180, { move: [0, 200, 0, 4.4], gem: true }], ['c', 280, 200, 220, 220],
            ['b', 320, 60, 480, 230, { foe: 2, gem: true }], ['b', 300, 140, 150, 150, { gem: 140, turn: 1 }], ['f', 300, 60, 150, 150, { gem: true }], ['f', 300, 60, 150, 150, { side: 160, gem: true }], ['c', 320, 80, 220, 220, { turn: 1 }],
            ['b', 380, 0, 170, 170, { move: [220, 0, 0, 4], gem: true }], ['b', 340, 60, 300, 300, { spin: 4, gem: true }], ['s', 240, 0, 140, 140, { gem: 420 }], ['b', 200, 480, 200, 200, { gem: true }], ['e', 360, 60, 380, 380]
        ]
    },
    {   // The end of the road (Quest.js): a little of every world, and the crown.
        name: 'The crown', emoji: '👑', world: 'crown', final: true, blocks: [
            ['b', 0, 0, 320, 320], ['b', 110, 30, 220, 220, { gem: true }], ['b', 120, 40, 460, 240, { foe: true, gem: true }], ['c', 120, 0, 260, 260, { turn: 1 }],
            ['b', 200, 0, 190, 190, { move: [150, 0, 0, 4.2], gem: true }], ['c', 200, 0, 260, 260], ['f', 120, 30, 170, 170, { gem: true }], ['f', 120, 30, 170, 170], ['c', 120, 30, 260, 260, { turn: -1 }],
            ['b', 120, 0, 300, 300, { spin: 5, gem: true }], ['c', 130, 40, 260, 260], ['b', 120, 0, 200, 200, { move: [0, 170, 0, 4.4], gem: true }], ['b', 120, 170, 460, 260, { foe: 2, gem: true, turn: 1 }], ['c', 120, 40, 260, 260],
            ['s', 100, 0, 170, 170, { gem: 270 }], ['b', 90, 260, 260, 260, { gem: true }], ['s', 100, 0, 170, 170, { gem: 270 }], ['e', 90, 260, 460, 460]
        ]
    }
];

class PlatformGame extends Game {
    constructor() {
        super();
        this.backdrop = { theme: 'none', clouds: 14, ground: 900 };
        this.environment = null;                  // no map: the levels are here
        this.character = new Character(CONFIG);
        this.body = new Body(this.character, { speed: 330, sprint: 430, jumpSpeed: 640, accel: 12, airControl: 0.6, radius: 24 });
        this.playerPosition = this.body.pos;
        this._world = { floor: (x, z, y) => this._floor(x, z, y), walls: (x, z, y) => this._walls(x, z, y) };
        this.camera.radius = 640;
        this._build();
    }

    levels() { return PLATFORM_LEVELS; }

    // ── Level ───────────────────────────────────────────────────────────────
    _build() {
        const level = PLATFORM_LEVELS[this.level], world = this.world = PLATFORM_WORLDS[level.world];
        this.backdrop = { theme: world.horizon || 'none', clouds: world.moon ? 0 : 14, ground: 900, birds: world.moon || world.glow ? 0 : 6 };
        this.body.gravity = world.moon ? 880 : 1650;
        this.foes = []; this.lowest = 0;
        let x = 0, y = 0, z = 0, dir = 0, last = 0;       // dir: 0 = +z, 1 = -x, 2 = -z, 3 = +x (right turns)
        this.blocks = []; this._path = null; this.gems = [];
        const ways = [[0, 1], [-1, 0], [0, -1], [1, 0]];
        level.blocks.forEach(([kind, gap, rise, w, d, o = {}]) => {
            const [fx, fz] = ways[dir], move = o.move || null;
            const far = last + (this.blocks.length ? gap + d / 2 : 0);
            x += fx * far - fz * (o.side || 0);
            z += fz * far + fx * (o.side || 0);
            y -= rise;
            const across = dir % 2 === 1;
            // A move is given as [sideways, up, ahead]
            const m = move && { x: -fz * move[0] + fx * move[2], y: -move[1], z: fx * move[0] + fz * move[2], t: move[3] };
            const b = { kind, x, y, z, ox: x, oy: y, oz: z, w: across ? d : w, d: across ? w : d, h: 44, spin: o.spin || 0, plank: !!o.plank, long: across ? 'z' : 'x', move: m, i: this.blocks.length, fall: 0, press: 0 };
            this.blocks.push(b);
            this.lowest = Math.max(this.lowest, y);
            for (let k = 0; k < Number(o.foe || 0); k++) this.foes.push({ on: b, k, n: Number(o.foe), out: 0, x, z, t: k * 2.4 });
            if (o.gem) this.gems.push({ on: b, up: o.gem === true ? 34 : o.gem, got: false });
            if (o.turn) dir = (dir + o.turn + 4) % 4;
            last = (o.turn ? w : d) / 2;
            b.out = dir;
        });
        this.par = Math.round(this.blocks.length * 2.1 + 8);
        this._on = null;
    }

    restart() {
        this._build();
        this.falls = 0;
        this.saved = this.blocks[0];
        this._spawn();
    }

    _spawn() {
        const b = this.saved, a = [0, -HALF_PI, PI, HALF_PI][b.out];
        this.body.place(b.x, b.y, b.z, a);
        this.camera.theta = a + PI;
        this.camera._cut = true;
        this._eye = b.y;
        this._reach = b.i;
    }

    hud() {
        return {
            stats: [['Time', AGShell.clock(this.time)], ['Falls', String(this.falls)]],
            gems: [this.gems.filter((g) => g.got).length, this.gems.length],
            meter: { label: 'To the flag', value: this._reach / (this.blocks.length - 1) }
        };
    }

    // ── World ───────────────────────────────────────────────────────────────
    _floor(x, z, y) {
        let best = null;
        for (const b of this.blocks) {
            if (b.gone || Math.abs(x - b.x) > b.w / 2 + 12 || Math.abs(z - b.z) > b.d / 2 + 12 || b.y < y - 14) continue;
            if (best === null || b.y < best) { best = b.y; this._under = b; }
        }
        return best;
    }

    _walls(x, z, y) {
        for (const b of this.blocks) {
            if (b.gone || b.y >= y - 14 || b.y + b.h < y - 150) continue;
            const r = this.body.radius, dx = x - b.x, dz = z - b.z, px = b.w / 2 + r - Math.abs(dx), pz = b.d / 2 + r - Math.abs(dz);
            if (px <= 0 || pz <= 0) continue;
            if (px < pz) x += Math.sign(dx || 1) * px; else z += Math.sign(dz || 1) * pz;
        }
        return { x, z };
    }

    _moveBlocks(dt) {
        const t = this.time, p = this.body.pos, on = this.body.grounded ? this._on : null;
        this.blocks.forEach((b) => {
            const x = b.x, y = b.y, z = b.z;
            if (b.move) {
                const k = Math.sin(t / b.move.t * TWO_PI);
                b.x = b.ox + b.move.x * k; b.y = b.oy + b.move.y * (0.5 - 0.5 * Math.cos(t / b.move.t * TWO_PI)); b.z = b.oz + b.move.z * k;
            }
            if (b.kind === 'f') {
                if (b.fall > 0) b.fall += dt;
                b.gone = b.fall > 0.7;
                if (b.gone) b.y += 900 * dt * (b.fall - 0.4);
                if (b.fall > 3.2) { b.fall = 0; b.gone = false; b.y = b.oy; }
            }
            b.press = Math.max(0, b.press - dt * 4);
            if (b === on && !b.gone) { p.x += b.x - x; p.y += b.y - y; p.z += b.z - z; }
        });
    }

    // ── Frame ───────────────────────────────────────────────────────────────
    update(dt) {
        super.update(dt);
        const body = this.body, input = this.input, p = body.pos;
        this._moveBlocks(dt);
        body.accel = this.world.ice ? 3.4 : 12;
        body.update(dt, this.heading(), this._world, { sprint: input.getRun(), jump: input.tap('Space'), jumpHeld: input.getJump() });
        if (this._danger(dt)) return;
        if (body.jumped) { this.sound('jump'); this.fx.dust(p.x, p.y, p.z, 3, '#ffffff'); }
        if (body.grounded) {
            const b = this._on = this._under;
            if (body.landed) { this.sound('land'); b.press = 1; this.fx.dust(p.x, p.y, p.z, 5, '#ffffff'); }
            if (b.i > this._reach) this._reach = b.i;
            if (b.kind === 'f' && !b.fall) { b.fall = 0.01; this.sound('tick'); }
            if (b.kind === 's') {
                body.vy = -1070; body.grounded = false; body.launched = true; b.press = 1.4;
                this.sound('spring'); this.fx.burst(p.x, p.y, p.z, '#ff7d9a', 10, 220);
            }
            if (b.kind === 'c' && b.i > this.saved.i) {
                this.saved = b;
                this.sound('objective'); this.fx.burst(b.x, b.y - 40, b.z, '#6ee7a8', 16, 260); this.fx.pop('Checkpoint', p.x, p.y - 190, p.z);
            }
            if (b.kind === 'e') this._win();
        } else this._on = null;
        body.animate(dt);

        this.gems.forEach((g) => {
            const y = g.on.y - g.up - 30;
            if (g.got || Math.hypot(p.x - g.on.x, p.z - g.on.z) > (this.reach || 62) || Math.abs(p.y - 80 - y) > Math.max(115, this.reach || 0)) return;
            g.got = true;
            this.gotGem(g.on.x, y, g.on.z);
        });

        if (p.y > this._lowest() + 520) this._lose();
        this._follow(dt);
    }

    _lose() {
        this.falls += 1;
        this.sound('deny');
        this.fx.hit(12, 60);
        this._spawn();
    }

    // Emojis that walk on a block, and the bars that go round. True when the player is out.
    _danger(dt) {
        const body = this.body, p = body.pos;
        for (const f of this.foes) {
            f.t += dt; f.out = Math.max(0, f.out - dt); f.flat = Math.max(0, (f.flat || 0) - dt * 3);
            const b = f.on, half = (b.long === 'x' ? b.w : b.d) / 2 - 52, s = Math.sin(f.t * 1.25) * half, across = (f.k - (f.n - 1) / 2) * 86, was = b.long === 'x' ? f.x : f.z;
            f.x = b.x + (b.long === 'x' ? s : across); f.z = b.z + (b.long === 'x' ? across : s); f.y = b.y;
            const way = Math.sign((b.long === 'x' ? f.x : f.z) - was) || 1;
            f.a = b.long === 'x' ? way * HALF_PI : way > 0 ? 0 : PI;
            if (f.out > 0 || Math.hypot(p.x - f.x, p.z - f.z) > 62 || p.y > f.y + 20 || p.y < f.y - 110) continue;
            if (body.vy > 40 && p.y < f.y - 34) {
                f.out = 5; f.flat = 1; body.vy = -620; body.grounded = false; body.launched = true;
                this.sound('spring'); this.fx.burst(f.x, f.y - 40, f.z, '#ffffff', 12, 260); this.fx.pop('💫', f.x, f.y - 130, f.z);
            } else if (body.grounded || p.y > f.y - 34) { this._lose(); return true; }
        }
        this._swept = (this._swept || 0) - dt;
        for (const b of this.blocks) {
            if (this._swept > 0) break;
            if (!b.spin || Math.abs(p.y - b.y) > 60 && p.y < b.y || p.y > b.y + 20) continue;
            const a = this.time / b.spin * TWO_PI, L = Math.min(b.w, b.d) / 2 - 16, ux = Math.sin(a), uz = Math.cos(a), dx = p.x - b.x, dz = p.z - b.z, along = dx * ux + dz * uz, off = dx * uz - dz * ux;
            if (Math.abs(along) > L || Math.abs(off) > 34 || b.y - p.y > 40) continue;
            const push = Math.sign(along) || 1, side = off >= 0 ? 1 : -1;            // it sweeps you off
            body.vx = (uz * side * 0.8 + ux * push * 0.5) * 620; body.vz = (-ux * side * 0.8 + uz * push * 0.5) * 560; body.vy = -230; body.grounded = false; this._swept = 1.1;
            this.sound('hit'); this.fx.hit(12, 0);
        }
        return false;
    }

    _lowest() { const i = this._reach; return Math.max(this.saved.y, ...this.blocks.slice(Math.max(0, i - 1), i + 2).map((b) => (b.gone ? b.oy : b.y))); }

    idle(dt) {
        this.body.vx = this.body.vz = 0;
        this.body.emote = this.over ? 'CELEBRATE' : null;
        this.body.animate(dt);
        this._follow(dt);
    }

    _follow(dt) {
        const p = this.body.pos;
        this._eye += (p.y - this._eye) * (1 - Math.exp(-(this.body.grounded || p.y > this._eye ? 7 : 2.2) * dt));
        // Look towards the next block, unless the player is looking around.
        const next = this.blocks[Math.min(this.blocks.length - 1, this._reach + 1)];
        if (mouseIsPressed) this._looked = 1.6;
        this._looked = (this._looked || 0) - dt;
        if (!this.over && this._looked < 0 && Math.hypot(next.ox - p.x, next.oz - p.z) > 60) this.turnCameraTo(Math.atan2(next.ox - p.x, next.oz - p.z) + PI, dt, 1.5);
        this.camera.update(createVector(p.x, this._eye, p.z), this.input.getMouseDelta());
    }

    _win() {
        const got = this.gems.filter((g) => g.got).length;
        this.sound('victory');
        const b = this.blocks[this.blocks.length - 1];
        this.fx.burst(b.x, b.y - 120, b.z, '#ffd24a', 24, 380);
        this.finish({
            goals: [['Reach the flag', true], ['Do not fall', this.falls === 0], ['Collect every gem', got >= this.gems.length]],
            score: { label: 'Time', value: this.time, best: 'low', time: true }, stats: [['Gems', `${got} / ${this.gems.length}`], ['Falls', this.falls]]
        });
    }

    // ── Drawing ─────────────────────────────────────────────────────────────
    draw() {
        const world = this.world, [top, low] = world.sky, p = this.body.pos, t = millis() / 1000;
        background(...low);
        this._drawBackdropGradient(top, low);
        this.applyShake();
        if (typeof AGWorld !== 'undefined') AGWorld.setFog(world.glow ? 5200 : 7600);
        if (world.moon) ambientLight(92, 88, 124); else ambientLight(74, 80, 96);
        directionalLight(228, 218, 196, -0.45, 0.85, -0.35);
        if (world.sea) {                                         // water, lava or fog a long way down
            push(); noStroke(); translate(p.x, this.lowest + 640 + Math.sin(t) * 8, p.z); rotateX(HALF_PI); fill(world.sea);
            if (world.glow) emissiveMaterial(world.sea); else ambientMaterial(world.sea);
            plane(16000, 16000); pop();
        } else if (!world.moon && !world.tall) this._clouds(p);
        AGDecor.draw(AGDecor.islands(`${this.level}`, this._path || (this._path = this.blocks.map((b) => ({ x: b.x, y: b.y, z: b.z }))), world.grass || '#7cc47a', world.isle, world.tall ? 1500 : 0));
        this.blocks.forEach((b) => this._drawBlock(b, world));
        this.foes.forEach((f) => {
            if (f.out > 0 && !(f.flat > 0)) return;
            if (f.flat > 0) { this.prop(world.foe, f.x, f.y, f.z, [110, 22, 100], f.a); return; }
            this.prop(world.foe, f.x, f.y - Math.abs(Math.sin(f.t * 6)) * 14, f.z, 92, f.a, 0, Math.sin(f.t * 6) * 0.08);
        });
        this.gems.forEach((g) => { if (!g.got) this.drawGem(g.on.x, g.on.y - g.up, g.on.z); });
        const ground = this._floor(p.x, p.z, p.y);
        if (!this.body.grounded && ground !== null) this.blob(p.x, ground, p.z, constrain(40 - (ground - p.y) * 0.04, 20, 40), 120);
        this.body.draw();
        this.fx.draw();
    }

    _drawBlock(b, world) {
        const shake = b.kind === 'f' && b.fall > 0 && !b.gone ? Math.sin(b.fall * 70) * 3 : 0, x = b.x + shake, z = b.z;
        const y = b.y + Math.sin(b.press * PI) * 5, light = b.move || b.kind === 'f' || b.kind === 's' || b.plank;
        const cap = { b: world.top, c: b.i <= this.saved.i ? '#6ee7a8' : '#ffffff', f: '#ffb27a', s: '#ff7d9a', e: '#ffd24a' }[b.kind], under = b.kind === 'f' ? '#8a5a44' : b.move ? '#f4f6fb' : world.body;
        const deep = light ? b.h - 13 : world.tall || 74;
        this.block(x, y, z, b.w, 16, b.d, cap, 5);
        this.block(x, y + 14, z, b.w - 12, deep, b.d - 12, under, 5);
        if (!light && !world.tall) {                              // it narrows down, like a piece of land
            this.block(x, y + 14 + deep - 4, z, b.w * 0.72, 56, b.d * 0.72, under, 8);
            this.block(x, y + 62 + deep, z, b.w * 0.4, 48, b.d * 0.4, under, 8);
        }
        if (!light && world.tall) for (let k = 0; k < 4; k++) {   // floors with their lights on
            this.block(x, y + 74 + k * 120, z, b.w - 6, 46, b.d * 0.72, world.windows, 2);
            this.block(x, y + 74 + k * 120, z, b.w * 0.72, 46, b.d - 6, world.windows, 2);
        }
        if (b.kind === 'f') this.block(x, y - 2, z, b.w * 0.5, 3, 8, '#8a5a44', 1);
        if (b.kind === 's') this.block(b.x, y - 12 + Math.min(10, b.press * 9), b.z, 84, 12, 84, '#ffffff', 5);
        if (b.kind === 'e' && this.world === PLATFORM_WORLDS.crown) { this.block(b.x, y - 60, b.z + b.d * 0.2, 110, 60, 110, '#ffffff', 8); this.drawCrown(b.x, y - 74, b.z + b.d * 0.2, 1.5); }
        else if (b.kind === 'c' || b.kind === 'e') this._flag(b.x - b.w * 0.36, y, b.z + b.d * 0.36, b.kind === 'e' ? '#ffd24a' : b.i <= this.saved.i && b.i ? '#6ee7a8' : '#9aa0ae', b.kind === 'e' ? 1.5 : 1);
        if (b.move) this.block(b.x, y - 2, b.z, 40, 3, 40, '#5b7cfa', 1);
        if (b.kind === 'b' && !light && !b.spin && b.i % 2) {      // something small in two corners
            const on = world.on, k = b.i % on.length, w = b.w / 2 - 30, d = b.d / 2 - 30;
            this.prop(on[k], x - w, y, z + d, on[k] === 'Balloon' ? 120 : 46, b.i);
            this.prop(on[(k + 1) % on.length], x + w, y, z - d, on[(k + 1) % on.length] === 'Balloon' ? 120 : 34, b.i * 2);
        }
        if (b.spin) {
            const L = Math.min(b.w, b.d) - 32;
            this.block(x, y - 44, z, 34, 46, 34, '#ffffff', 6);
            push(); translate(x, y - 18, z); rotateY(this.time / b.spin * TWO_PI); this.block(0, -14, 0, 24, 24, L, '#ff5c5c', 8); this.block(0, -15, 0, 25, 25, L * 0.3, '#ffffff', 8); pop();
        }
    }

    _flag(x, y, z, color, size) {
        const t = millis() / 300;
        push();
        noStroke();
        translate(x, y, z); scale(size);
        fill('#ffffff'); ambientMaterial('#ffffff');
        push(); translate(0, -65, 0); cylinder(3.5, 130, 10, 1); pop();
        fill(color); ambientMaterial(color);
        translate(27, -108 + Math.sin(t) * 2, 0); rotateY(Math.sin(t) * 0.18); box(50, 34, 3);
        pop();
    }

    _clouds(p) {
        noStroke();
        fill(255); emissiveMaterial(255);
        for (let i = 0; i < 9; i++) {
            const a = i * 2.4, r = 1800 + (i % 3) * 520;
            push();
            translate(p.x * 0.6 + Math.cos(a) * r, this.saved.y + 380 + (i % 4) * 110, p.z * 0.6 + Math.sin(a) * r);
            scale(1, 0.36, 0.8);
            sphere(190 + (i % 3) * 60, 14, 10);
            pop();
        }
    }
}

if (typeof window !== 'undefined') {
    window.PlatformGame = PlatformGame;
    if (typeof GameRegistry !== 'undefined') GameRegistry.setFactory('PLATFORM', () => new PlatformGame());
}
