// src/games/platform/PlatformGame.js
// Platform: jump from block to block to the flag.
//
// Levels are written as a walk. Each block says how to get to it from the last:
//   [kind, gap, rise, width, depth, options]
// gap = empty space to jump, rise = how much higher it is. Options: turn (-1 left,
// 1 right), side (shift), gem (true or height), move ([dx, dy, dz, seconds]).
// Reach of a jump: 230 running, 290 with Shift; height 120, or 330 from a spring.
// Kinds: b block, c checkpoint, f falls when stepped on, s spring, e end.

const PLATFORM_LEVELS = [
    {
        name: 'First steps', color: '#6ee7a8', sky: [[96, 160, 226], [214, 236, 250]], blocks: [
            ['b', 0, 0, 260, 260], ['b', 90, 0, 200, 200, { gem: true }], ['b', 110, 40, 180, 180, { gem: true }], ['b', 120, 40, 180, 180, { gem: 90 }],
            ['c', 120, 0, 220, 220, { turn: 1 }], ['b', 130, 60, 160, 160, { gem: true }], ['b', 130, 60, 160, 160, { gem: true, side: 80 }],
            ['b', 130, -60, 160, 200, { gem: 90 }], ['e', 140, 40, 260, 260]
        ]
    },
    {
        name: 'Moving on', color: '#5b7cfa', sky: [[58, 82, 170], [168, 196, 244]], blocks: [
            ['b', 0, 0, 240, 240], ['b', 120, 50, 160, 160, { gem: true }], ['b', 200, 0, 170, 170, { move: [150, 0, 0, 4], gem: true }], ['c', 200, 0, 220, 220, { turn: -1 }],
            ['b', 110, 0, 160, 160, { move: [0, 160, 0, 4.5], gem: true }], ['b', 120, 150, 180, 180, { gem: true }], ['b', 210, 0, 160, 160, { move: [0, 0, 110, 3.6], gem: 90 }],
            ['c', 220, 0, 220, 220, { turn: 1 }], ['b', 140, 80, 140, 140, { gem: true }], ['b', 140, 80, 140, 140, { side: -90, gem: true }], ['e', 150, 40, 260, 260]
        ]
    },
    {
        name: 'Loose tiles', color: '#ff9d5c', sky: [[190, 92, 92], [255, 208, 156]], blocks: [
            ['b', 0, 0, 240, 240], ['f', 110, 0, 150, 150, { gem: true }], ['f', 110, 30, 150, 150], ['f', 110, 30, 150, 150, { gem: true }], ['c', 120, 0, 200, 200, { turn: 1 }],
            ['s', 100, 0, 130, 130, { gem: 260 }], ['b', 90, 260, 200, 200, { gem: true }], ['f', 130, 0, 130, 130, { side: 90 }], ['f', 130, 0, 130, 130, { side: -180, gem: true }], ['c', 130, 40, 200, 200, { turn: -1 }],
            ['f', 120, 30, 120, 120, { gem: true }], ['b', 190, 0, 150, 150, { move: [140, 0, 0, 3.4] }], ['s', 160, 0, 130, 130, { gem: 260 }], ['e', 90, 270, 260, 260]
        ]
    },
    {
        name: 'Sky tower', color: '#c084fc', sky: [[26, 22, 66], [142, 92, 178]], blocks: [
            ['b', 0, 0, 240, 240], ['b', 150, 80, 130, 130, { gem: true }], ['f', 150, 60, 130, 130, { turn: 1 }], ['b', 200, 0, 140, 140, { move: [0, 170, 0, 4], gem: true }], ['c', 120, 170, 180, 180, { turn: 1 }],
            ['f', 140, 50, 120, 120, { gem: true }], ['f', 140, 50, 120, 120, { side: 110 }], ['s', 140, 0, 120, 120, { gem: 270, turn: 1 }], ['b', 100, 280, 160, 160, { gem: true }], ['c', 220, 0, 180, 180, { turn: 1 }],
            ['b', 200, 0, 130, 130, { move: [170, 0, 0, 3.2], gem: true }], ['f', 200, 30, 120, 120], ['b', 190, 0, 130, 130, { move: [0, 0, 130, 3], gem: true }], ['s', 200, 0, 120, 120, { turn: 1, gem: 280 }], ['e', 100, 285, 280, 280]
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
        const level = PLATFORM_LEVELS[this.level];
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
            const b = { kind, x, y, z, ox: x, oy: y, oz: z, w: across ? d : w, d: across ? w : d, h: 44, move: m, i: this.blocks.length, fall: 0, press: 0 };
            this.blocks.push(b);
            if (o.gem) this.gems.push({ on: b, up: o.gem === true ? 34 : o.gem, got: false });
            if (o.turn) dir = (dir + o.turn + 4) % 4;
            last = (o.turn ? w : d) / 2;
            b.out = dir;
        });
        this.par = Math.round(this.blocks.length * 1.7 + 6);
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
        body.update(dt, this.heading(), this._world, { sprint: input.getRun(), jump: input.tap('Space'), jumpHeld: input.getJump() });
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
            if (g.got || Math.hypot(p.x - g.on.x, p.z - g.on.z) > 62 || Math.abs(p.y - 80 - y) > 115) return;
            g.got = true;
            this.gotGem(g.on.x, y, g.on.z);
        });

        if (p.y > this._lowest() + 520) {
            this.falls += 1;
            this.sound('deny');
            this.fx.hit(10, 0);
            this._spawn();
        }
        this._follow(dt);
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
            goals: [['Reach the flag', true], ['Collect every gem', got >= this.gems.length], [`Finish in ${this.par} seconds`, this.time <= this.par]],
            score: { label: 'Time', value: this.time, best: 'low', time: true }, stats: [['Gems', `${got} / ${this.gems.length}`], ['Falls', this.falls]]
        });
    }

    // ── Drawing ─────────────────────────────────────────────────────────────
    draw() {
        const level = PLATFORM_LEVELS[this.level], [top, low] = level.sky, p = this.body.pos;
        background(...low);
        this._drawBackdropGradient(top, low);
        this.applyShake();
        ambientLight(74, 80, 96);
        directionalLight(228, 218, 196, -0.45, 0.85, -0.35);
        this._clouds(p);
        AGDecor.draw(AGDecor.islands(this.level, this._path || (this._path = this.blocks.map((b) => ({ x: b.x, y: b.y, z: b.z }))), level.grass || '#7cc47a'));
        this.blocks.forEach((b) => this._drawBlock(b, level.color));
        this.gems.forEach((g) => { if (!g.got) this.drawGem(g.on.x, g.on.y - g.up, g.on.z); });
        const ground = this._floor(p.x, p.z, p.y);
        if (!this.body.grounded && ground !== null) this.blob(p.x, ground, p.z, constrain(40 - (ground - p.y) * 0.04, 20, 40), 120);
        this.body.draw();
        this.fx.draw();
    }

    _drawBlock(b, color) {
        const shake = b.kind === 'f' && b.fall > 0 && !b.gone ? Math.sin(b.fall * 70) * 3 : 0;
        const y = b.y + Math.sin(b.press * PI) * 5;
        const cap = { b: color, c: b.i <= this.saved.i ? '#6ee7a8' : '#ffffff', f: '#ffb27a', s: '#ff7d9a', e: '#ffd24a' }[b.kind];
        this.block(b.x + shake, y, b.z, b.w, 14, b.d, cap, 5);
        this.block(b.x + shake, y + 13, b.z, b.w - 10, b.h - 13, b.d - 10, b.kind === 'f' ? '#8a5a44' : '#474d61', 5);
        if (b.kind === 'f') this.block(b.x + shake, y - 2, b.z, b.w * 0.5, 3, 8, '#8a5a44', 1);
        if (b.kind === 's') this.block(b.x, y - 12 + Math.min(10, b.press * 9), b.z, 84, 12, 84, '#ffffff', 5);
        if (b.kind === 'c' || b.kind === 'e') this._flag(b.x - b.w * 0.36, y, b.z + b.d * 0.36, b.kind === 'e' ? '#ffd24a' : b.i <= this.saved.i && b.i ? '#6ee7a8' : '#9aa0ae', b.kind === 'e' ? 1.5 : 1);
        if (b.move) this.block(b.x, y - 2, b.z, 40, 3, 40, '#ffffff', 1);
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
