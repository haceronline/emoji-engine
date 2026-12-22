// src/games/runner/RunnerGame.js
// Runner: three lanes that get faster. Every row of obstacles has a way through:
//   n  low fence, jump it      u  beam, slide under it      X  wall, change lane
// 40 units are one metre.

const RUNNER_ROWS = [                     // [metres from which it appears, lanes]
    [0, 'X..'], [0, '..X'], [0, '.X.'], [0, 'nnn'], [40, 'uuu'], [60, 'XX.'], [60, '.XX'], [60, 'X.X'],
    [120, 'nXn'], [120, 'uXu'], [160, 'XnX'], [160, 'nXX'], [160, 'XXu'], [260, 'XuX'], [260, 'nuX'], [260, 'Xun']
];

class RunnerGame extends Game {
    constructor() {
        super();
        this.backdrop = { theme: 'city' };
        this.environment = null;
        this.character = new Character(CONFIG);
        this.body = new Body(this.character, { radius: 24 });
        this.playerPosition = this.body.pos;
        this.lane = 1;
        this.lanes = [125, 0, -125];          // the camera looks towards +z: +x is left
        this.camera.radius = 520;
        this.camera.phi = 2.02;
        this._touch = null;
        this._down = (e) => { if (e.target && e.target.tagName === 'CANVAS') this._touch = [e.clientX, e.clientY]; };
        this._move = (e) => {
            if (!this._touch) return;
            const dx = e.clientX - this._touch[0], dy = e.clientY - this._touch[1];
            if (Math.hypot(dx, dy) < 34) return;
            this._touch = null;
            if (Math.abs(dx) > Math.abs(dy)) this._swipe = dx > 0 ? 'right' : 'left'; else this._swipe = dy > 0 ? 'down' : 'up';
        };
        this._up = () => { this._touch = null; };
        window.addEventListener('pointerdown', this._down);
        window.addEventListener('pointermove', this._move);
        window.addEventListener('pointerup', this._up);
    }

    dispose() {
        window.removeEventListener('pointerdown', this._down);
        window.removeEventListener('pointermove', this._move);
        window.removeEventListener('pointerup', this._up);
        super.dispose();
    }

    restart() {
        this.lane = 1;
        this.far = 0; this.vy = 0; this.y = 0; this.x = 0;
        this.pace = 0; this.hearts = 3; this.safe = 0; this.slide = 0;
        this.combo = 0; this.best = 0; this.got = 0;
        this.rows = []; this.gems = [];
        this._next = 1100; this._last = null; this._told = 0;
        this._stick = 0; this._swipe = null;
        this.body.place(0, 0, 0, 0);
        this.camera.theta = PI;
        while (this._next < 4200) this._addRow();
    }

    wantsStart() { return !!this._swipe; }
    get metres() { return Math.floor(this.far / 40); }

    hud() {
        return {
            stats: [['Metres', String(this.metres)], ['Gems', String(this.got)]], hearts: [this.hearts, 3],
            note: this.combo > 1 ? `${this.combo} in a row` : ''
        };
    }

    // ── Track ───────────────────────────────────────────────────────────────
    _addRow() {
        const z = this._next, m = z / 40;
        const options = RUNNER_ROWS.filter(([from, lanes]) => from <= m && lanes !== this._last);
        const lanes = options[Math.floor(Math.random() * options.length)][1];
        this._last = lanes;
        this.rows.push({ z, lanes, done: false });
        // Gems show the way through; over a fence they draw the jump.
        const free = [0, 1, 2].filter((i) => lanes[i] !== 'X');
        const open = free.filter((i) => lanes[i] === '.');
        const way = (open.length ? open : free)[Math.floor(Math.random() * (open.length || free.length))];
        if (Math.random() < 0.62) {
            const kind = lanes[way];
            for (let i = -1; i <= 1; i++) this.gems.push({ x: this.lanes[way], y: kind === 'n' ? -(i ? 78 : 108) : 0, z: z + i * 85, low: kind === 'u' });
        }
        // Time to react shrinks slowly, never under 0.85 s.
        const pace = 420 + Math.min(1, m / 1500) * 480;
        this._next += pace * (0.85 + 0.65 * Math.exp(-m / 500)) + Math.random() * 120;
    }

    // ── Frame ───────────────────────────────────────────────────────────────
    update(dt) {
        super.update(dt);
        const input = this.input, sx = input.getAxisInput().x, sy = input.getAxisInput().y, swipe = this._swipe;
        this._swipe = null;
        const keys = input.keys;
        const stick = Math.abs(sx) > 0.5 && !keys.KeyA && !keys.KeyD && !keys.ArrowLeft && !keys.ArrowRight ? Math.sign(sx) : 0;
        let turn = (input.tap('KeyD', 'ArrowRight') || swipe === 'right' ? 1 : 0) - (input.tap('KeyA', 'ArrowLeft') || swipe === 'left' ? 1 : 0);
        if (stick && stick !== this._stick) turn = stick;
        this._stick = stick;
        if (turn) {
            const lane = constrain(this.lane + turn, 0, 2);
            if (lane !== this.lane) { this.lane = lane; this.sound('dash'); }
        }
        const down = input.tap('KeyS', 'ArrowDown', 'KeyC') || swipe === 'down' || (sy < -0.7 && !this._low);
        this._low = sy < -0.7;
        this._wantJump = input.tap('Space', 'KeyW', 'ArrowUp') || swipe === 'up' ? 0.14 : (this._wantJump || 0) - dt;

        // Speed builds up; a hit costs some of it.
        const top = 420 + Math.min(1, this.metres / 1500) * 480;
        this.pace += (top - this.pace) * (1 - Math.exp(-1.6 * dt));
        this.far += this.pace * dt;

        const ground = this.y >= 0;
        if (this._wantJump > 0 && ground) { this.vy = -660; this.y = -1; this.slide = 0; this._wantJump = 0; this.sound('jump'); this.fx.dust(this.x, 0, this.far, 4); }
        if (down) { if (ground) { this.slide = 0.62; this.sound('dash'); } else this.vy = Math.max(this.vy, 900); this._wantSlide = !ground; }
        this.slide -= dt;
        if (!ground || this.vy < 0) {
            this.vy += 2050 * dt; this.y += this.vy * dt;
            if (this.y >= 0) { this.y = 0; this.vy = 0; this.sound('land'); this.fx.dust(this.x, 0, this.far, 4); if (this._wantSlide) { this.slide = 0.5; this._wantSlide = false; } }
        }
        const goal = this.lanes[this.lane], before = this.x;
        this.x += (goal - this.x) * (1 - Math.exp(-15 * dt));
        this.safe -= dt;

        while (this._next < this.far + 4200) this._addRow();
        this._meet();
        this.gems = this.gems.filter((g) => {
            if (g.z < this.far - 300) return false;
            if (Math.abs(g.z - this.far) > 45 || Math.abs(g.x - this.x) > 52 || Math.abs(g.y - this.y) > 72) return true;
            this.got += 1;
            this.gotGem(g.x, g.y - 34, g.z);
            return false;
        });
        const mark = Math.floor(this.metres / 100);
        if (mark > this._told) { this._told = mark; this.sound('objective'); this.fx.pop(`${mark * 100} m`, this.x, -230, this.far, true); }
        this._pose(dt, (this.x - before) / Math.max(dt, 0.001));
    }

    _meet() {
        for (const row of this.rows) {
            if (row.done || row.z > this.far) continue;
            row.done = true;
            const kinds = new Set([0, 1, 2].filter((i) => Math.abs(this.lanes[i] - this.x) < 74).map((i) => row.lanes[i]));
            const hit = kinds.has('X') || (kinds.has('n') && this.y > -46) || (kinds.has('u') && this.slide <= 0);
            if (!hit) { this.combo += 1; this.best = Math.max(this.best, this.combo); if (this.combo % 10 === 0) this.fx.pop(`${this.combo} in a row!`, this.x, -230, this.far, true); continue; }
            if (this.safe > 0) continue;
            this.combo = 0; this.hearts -= 1; this.safe = 1.5; this.pace *= 0.45;
            this.sound('hit');
            this.fx.hit(22, 110);
            this.fx.burst(this.x, -60, this.far + 20, '#ff7d9a', 14, 300);
            if (this.hearts <= 0) this._end();
        }
        this.rows = this.rows.filter((r) => r.z > this.far - 500);
    }

    _end() {
        const m = this.metres;
        this.finish({
            win: m >= 300, title: m >= 300 ? 'Great run' : 'Try again',
            goals: [['Run 300 metres', m >= 300], ['Run 800 metres', m >= 800], ['Run 1500 metres', m >= 1500]],
            score: { label: 'Metres', value: m, best: 'high' }, stats: [['Gems', this.got], ['Best streak', this.best]]
        });
    }

    _pose(dt, side) {
        const b = this.body, c = this.character;
        b.pos.set(this.x, this.y, this.far);
        c.onFeet = true;
        const air = this.y < 0;
        c.act = this.over ? 'fall' : this.slide > 0 && !air ? 'slide' : air && this.vy > 60 ? 'fall' : null;
        c.crouch += ((this.slide > 0 ? 1 : 0) - c.crouch) * (1 - Math.exp(-20 * dt));
        c.setState(!this.started ? 'IDLE' : air ? 'JUMP_IDLE' : 'RUN');
        c.step = this.far / 260;
        c.animator.timeScale = air ? 0 : 1 + this.pace / 900;
        if (air) c.animator.currentTime = 0.19;
        b.facing = constrain(side / Math.max(300, this.pace), -0.6, 0.6);
        c.update(dt, createVector(0, 0, this.pace), 0, b.facing);
        this.camera.theta = PI;
        this.camera.smooth = 30;
        this.camera.update(createVector(this.x * 0.55, this.y * 0.25, this.far + 90), createVector(0, 0));
    }

    idle(dt) { this.pace *= 0.9; this._pose(dt, 0); }

    // ── Drawing ─────────────────────────────────────────────────────────────
    draw() {
        // The day goes by: a new sky every 500 metres.
        const skies = [[[255, 150, 110], [255, 214, 170], '#d9825f'], [[70, 60, 140], [230, 120, 160], '#7a5a9c'], [[16, 20, 52], [58, 74, 140], '#3f4a80'], [[90, 170, 230], [220, 240, 250], '#5fa3b8']];
        const t = this.metres / 500, i = Math.floor(t) % 4, k = constrain((t % 1 - 0.8) * 5, 0, 1), a = skies[i], b = skies[(i + 1) % 4];
        const mix = (p, q) => p.map((v, n) => v + (q[n] - v) * k);
        const low = mix(a[1], b[1]);
        background(...low);
        this._drawBackdropGradient(mix(a[0], b[0]), low);
        this.applyShake();
        ambientLight(120, 112, 124);
        directionalLight(255, 230, 200, -0.45, 0.8, 0.35);
        const z0 = this.far, side = lerpColor(color(a[2]), color(b[2]), k);
        this.block(0, 0, z0 + 1500, 430, 40, 4400, '#565b72', 6);
        this.block(0, 8, z0 + 1500, 3200, 30, 4400, side, 4);
        for (let n = Math.floor((z0 - 400) / 160); n < (z0 + 3400) / 160; n++) {
            [-62, 62].forEach((x) => this.block(x, -1.5, n * 160, 6, 3, 80, '#8a90aa', 1));
        }
        for (let n = Math.floor((z0 - 300) / 420); n < (z0 + 3600) / 420; n++) this._scenery(n, side);
        this.rows.forEach((r) => [0, 1, 2].forEach((l) => this._obstacle(r.lanes[l], this.lanes[l], r.z)));
        this.gems.forEach((g) => { if (g.z < z0 + 2600) this.drawGem(g.x, g.y + (g.low ? 6 : 0), g.z, 0.8); });
        if (this.y < 0) this.blob(this.x, 0, this.far, 34, 110);
        if (this.safe <= 0 || this.over || Math.floor(this.safe * 12) % 2 === 0) this.body.draw();
        this.fx.draw();
    }

    _scenery(n, side) {
        const r = (k) => { const v = Math.sin(n * 127.1 + k * 311.7) * 43758.5; return v - Math.floor(v); };
        [-1, 1].forEach((s, k) => {
            const h = 160 + Math.floor(r(k) * 7) * 70, w = 150 + Math.floor(r(k + 5) * 3) * 50,   // few sizes: each one is built once
                x = s * (430 + r(k + 9) * 260), z = n * 420 + r(k + 3) * 180;
            this.block(x, -h, z, w, h, w, lerpColor(side, color('#20243a'), 0.25 + r(k + 7) * 0.4), 8);
            this.block(x, -h - 10, z, w * 0.7, 12, w * 0.7, '#ffd9a0', 4);
        });
    }

    _obstacle(kind, x, z) {
        if (kind === 'n') {
            this.block(x, -46, z, 112, 14, 14, '#ffd24a', 4);
            this.block(x, -26, z, 112, 9, 10, '#ffffff', 3);
            [-48, 48].forEach((d) => this.block(x + d, -50, z, 11, 50, 16, '#3a3f55', 3));
        } else if (kind === 'u') {
            this.block(x, -178, z, 124, 88, 22, '#5b7cfa', 7);
            this.block(x, -96, z, 124, 9, 25, '#dfe6ff', 3);
            [-60, 60].forEach((d) => this.block(x + d, -178, z, 9, 178, 12, '#3a3f55', 3));
        } else if (kind === 'X') {
            this.block(x, -172, z, 114, 172, 62, '#e0525f', 9);
            this.block(x, -118, z - 32, 82, 34, 5, '#ffffff', 4);
        }
    }
}

if (typeof window !== 'undefined') {
    window.RunnerGame = RunnerGame;
    if (typeof GameRegistry !== 'undefined') GameRegistry.setFactory('RUNNER', () => new RunnerGame());
}
