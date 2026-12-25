// src/games/runner/RunnerGame.js
// Runner: three lanes that get faster. Every row of obstacles has a way through:
//   n  low fence, jump it      u  beam, slide under it      X  wall, change lane
// 40 units are one metre.
//
// Hitting something costs a heart, never the rhythm: you bounce off it, and your body
// gets past it on its own (_solve) before you take over again.
//
// Whoever waits on the road lends you their body for a while, with their power.

const RUNNER_ROWS = [                     // [metres from which it appears, lanes]
    [0, 'X..'], [0, '..X'], [0, '.X.'], [0, 'nnn'], [40, 'uuu'], [60, 'XX.'], [60, '.XX'], [60, 'X.X'],
    [120, 'nXn'], [120, 'uXu'], [160, 'XnX'], [160, 'nXX'], [160, 'XXu'], [260, 'XuX'], [260, 'nuX'], [260, 'Xun']
];

// Every 400 metres, another place. `sides` stand along the road, `wall` fills the
// X obstacles, `low` the fences. The colours of the ground are road, line and side.
const RUNNER_PLACES = [
    { emoji: '🏙️', horizon: 'city', sky: [[62, 138, 222], [226, 238, 248]], road: '#565b72', side: '#b9b4a8', sides: ['Bldg', 'Shop', 'Bldg', 'House', 'Bldg', 'Shop'], near: ['StreetLamp', 'Bench', 'Hydrant', 'Tree', 'Mailbox', 'Vending'], wall: ['Vending', 'Container', 'Kiosk'], low: 'Barrier' },
    { emoji: '🏖️', horizon: 'sea', sky: [[40, 150, 220], [255, 226, 186]], road: '#c79a62', side: '#efd39a', sides: ['Palm', 'Kiosk', 'Palm', 'Tent', 'Palm', 'Boulder'], near: ['Palm', 'Rock', 'Barrel', 'Bench', 'Flower', 'Palm'], wall: ['Kiosk', 'Boulder', 'Container'], low: 'Log' },
    { emoji: '🌲', horizon: 'hills', sky: [[116, 170, 176], [220, 234, 214]], road: '#8d6f52', side: '#6fae5c', sides: ['Pine', 'Tree', 'Pine', 'Birch', 'House', 'Pine'], near: ['Bush', 'Mushroom', 'Log', 'Tree', 'Flower', 'Birch'], wall: ['Boulder', 'Tent', 'Boulder'], low: 'Log' },
    { emoji: '🏜️', horizon: 'desert', sky: [[222, 120, 84], [255, 220, 156]], road: '#b98a5a', side: '#e3bd80', sides: ['Boulder', 'Cactus', 'Temple', 'Cactus', 'Boulder', 'Arch'], near: ['Cactus', 'Rock', 'Skull', 'Cactus', 'Barrel', 'Torch'], wall: ['Boulder', 'Container', 'Boulder'], low: 'Log' },
    { emoji: '🌃', horizon: 'city', sky: [[12, 10, 44], [150, 44, 134]], road: '#2e3150', side: '#3f3f6b', sides: ['Bldg', 'Bldg', 'Shop', 'Bldg', 'Arch', 'Bldg'], near: ['StreetLamp', 'Arcade', 'Lantern', 'Vending', 'StreetLamp', 'Balloon'], wall: ['Arcade', 'Vending', 'Container'], low: 'Barrier', night: true }
];
const RUNNER_PLACE = 400;                 // metres
// Bodies to borrow. `kind` is an animal of Quadruped.js, `prop` a model `tall` units high.
//   leap  speed of the jump (your own is 660)   speed  how much faster      low   fits under beams
//   smash goes through what it hits             pass   nothing touches it   fly   goes over everything
//   magnet  gems come to it                     roll   turns like a ball
const RUNNER_BODIES = {
    bunny: { emoji: '🐰', kind: 'bunny', size: 1.15, secs: 10, leap: 980, low: true },
    horse: { emoji: '🐴', kind: 'horse', size: 1, secs: 9, leap: 960, speed: 1.35 },
    dog: { emoji: '🐶', kind: 'dog', size: 1.1, secs: 11, low: true, magnet: true },
    elephant: { emoji: '🐘', kind: 'elephant', size: 0.95, secs: 8, smash: true },
    car: { emoji: '🚗', prop: 'Car', tall: 92, secs: 7, speed: 1.55, smash: true },
    ghost: { emoji: '👻', prop: 'Ghost', tall: 128, secs: 9, pass: true },
    rock: { emoji: '🪨', prop: 'Boulder', tall: 112, secs: 8, speed: 1.2, smash: true, roll: true },
    balloon: { emoji: '🎈', prop: 'Balloon', tall: 175, secs: 9, fly: 250 }
};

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
        this.combo = 0; this.best = 0; this.got = 0; this.fix = null;
        this.rows = []; this.gems = []; this.gifts = []; this.form = null; this.formFor = 0; this.been = new Set(); this._bag = []; this._gift = 34; this._zone = 0;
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
            stats: [['Metres', String(this.metres)], ['Gems', String(this.got)], ['Bodies', `${this.been.size}/${Object.keys(RUNNER_BODIES).length}`]], hearts: [this.hearts, 3],
            note: this.form ? `${this.form.emoji} ${Math.ceil(this.formFor)}` : this.combo > 1 ? `${this.combo} in a row` : ''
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
        if (m > this._gift) {
            this._gift = m + 110 + Math.random() * 60;
            if (this.hearts < 3 && Math.random() < 0.4) this.gifts.push({ kind: 'Love', x: this.lanes[way], z: z + 260 });
            else {                                                      // each body once before any comes back
                if (!this._bag.length) this._bag = Object.keys(RUNNER_BODIES).sort(() => Math.random() - 0.5);
                this.gifts.push({ kind: this._bag.pop(), x: this.lanes[way], z: z + 260 });
            }
        }
        // Time to react shrinks slowly, never under 0.85 s.
        const pace = 420 + Math.min(1, m / 1500) * 480;
        this._next += pace * (0.85 + 0.65 * Math.exp(-m / 500)) + Math.random() * 120;
    }

    // ── Frame ───────────────────────────────────────────────────────────────
    update(dt) {
        super.update(dt);
        const input = this.input, sx = input.getAxisInput().x, sy = input.getAxisInput().y, swipe = this.fix ? null : this._swipe;
        this._swipe = null;
        const keys = input.keys;
        const stick = Math.abs(sx) > 0.5 && !keys.KeyA && !keys.KeyD && !keys.ArrowLeft && !keys.ArrowRight ? Math.sign(sx) : 0;
        let turn = (input.tap('KeyD', 'ArrowRight') || swipe === 'right' ? 1 : 0) - (input.tap('KeyA', 'ArrowLeft') || swipe === 'left' ? 1 : 0);
        if (stick && stick !== this._stick) turn = stick;
        this._stick = stick;
        if (turn && !this.fix) {
            const lane = constrain(this.lane + turn, 0, 2);
            if (lane !== this.lane) { this.lane = lane; this.sound('dash'); }
        }
        const down = !this.fix && (input.tap('KeyS', 'ArrowDown', 'KeyC') || swipe === 'down' || (sy < -0.7 && !this._low));
        this._low = sy < -0.7;
        this._wantJump = !this.fix && (input.tap('Space', 'KeyW', 'ArrowUp') || swipe === 'up') ? 0.14 : (this._wantJump || 0) - dt;

        // Speed builds up; a hit costs some of it.
        const form = this.form || {};
        const top = (420 + Math.min(1, this.metres / 1500) * 480) * (form.speed || 1);
        this.pace += (top - this.pace) * (1 - Math.exp(-1.6 * dt));
        if (this.fix) this._solve(dt);
        this.far += this.pace * dt;

        const ground = this.y >= 0;
        if (form.fly) { this._wantJump = 0; this.vy = 0; this.y += (-form.fly - this.y) * (1 - Math.exp(-4 * dt)); }
        if (this._wantJump > 0 && ground) { this.vy = -(form.leap || 660); this.y = -1; this.slide = 0; this._wantJump = 0; this.sound('jump'); this.fx.dust(this.x, 0, this.far, 4); }
        if (down && !form.fly) { if (ground) { this.slide = 0.62; this.sound('dash'); } else this.vy = Math.max(this.vy, 900); this._wantSlide = !ground; }
        this.slide -= dt;
        if (!form.fly && (!ground || this.vy < 0)) {
            this.vy += 2050 * dt; this.y += this.vy * dt;
            if (this.y >= 0) { this.y = 0; this.vy = 0; this.sound('land'); this.fx.dust(this.x, 0, this.far, 4); if (this._wantSlide) { this.slide = 0.5; this._wantSlide = false; } }
        }
        const goal = this.lanes[this.lane], before = this.x;
        this.x += (goal - this.x) * (1 - Math.exp(-15 * dt));
        this.safe -= dt;

        while (this._next < this.far + 4200) this._addRow();
        this._meet();
        if (this.form && (this.formFor -= dt) <= 0) this._become(null);
        this.gifts = this.gifts.filter((g) => {
            if (g.z < this.far - 200) return false;
            if (Math.abs(g.z - this.far) > 50 || Math.abs(g.x - this.x) > 62 || (this.y < -150 && !form.fly)) return true;
            if (g.kind === 'Love') {
                this.hearts = Math.min(3, this.hearts + 1);
                this.sound('objective'); this.fx.burst(g.x, -70, g.z, '#ffd24a', 18, 340); this.fx.pop('❤️', this.x, -240, this.far, true);
            } else this._become(g.kind);
            return false;
        });
        if (form.magnet || (this.lasts && this.lasts('magnet') > 0)) this.gems.forEach((g) => { const d = g.z - this.far; if (d < 620 && d > -80) { const k = 1 - Math.exp(-9 * dt); g.x += (this.x - g.x) * k; g.y += (this.y - g.y) * k; g.z += (this.far + 30 - g.z) * k * 0.6; } });
        this.gems = this.gems.filter((g) => {
            if (g.z < this.far - 300) return false;
            if (Math.abs(g.z - this.far) > 45 || Math.abs(g.x - this.x) > 52 || Math.abs(g.y - this.y) > 72) return true;
            this.got += 1;
            this.gotGem(g.x, g.y - 34, g.z);
            return false;
        });
        const mark = Math.floor(this.metres / 100);
        if (mark > this._told) { this._told = mark; this.sound('objective'); this.fx.pop(`${mark * 100} m`, this.x, -230, this.far, true); }
        const zone = Math.floor(this.metres / RUNNER_PLACE);
        if (zone > this._zone) { this._zone = zone; this.sound('victory'); this.fx.pop(RUNNER_PLACES[zone % 5].emoji, this.x, -260, this.far, true); }
        this._pose(dt, (this.x - before) / Math.max(dt, 0.001));
    }

    /** Leave this body for another one, or for your own (null). */
    _become(id) {
        const was = this.form, f = id ? RUNNER_BODIES[id] : null;
        this.form = f;
        this.formFor = f ? f.secs : 0;
        this._grow = 0;
        this.slide = 0;
        this.safe = Math.max(this.safe, f ? 0.6 : 1.3);                     // time to land and look around
        this.fx.burst(this.x, this.y - 70, this.far + 10, '#ffffff', 16, 420, 11);
        this.fx.burst(this.x, this.y - 70, this.far + 10, '#ffd24a', 16, 300, 14);
        this.sound(f ? 'victory' : 'dash');
        if (!f) return;
        const fresh = !this.been.has(id);
        this.been.add(id);
        this.fx.pop(f.emoji, this.x, this.y - 240, this.far, true);
        if (fresh && this.been.size === Object.keys(RUNNER_BODIES).length) this.fx.pop('🌍 ∞', this.x, -300, this.far, true);
        if (f.fly && !(was && was.fly)) {                                // up there, a road of gems
            const reach = this.pace * f.secs * 0.85;
            for (let d = 420, n = 0; d < reach; d += 120, n++) this.gems.push({ x: Math.sin(n * 0.32) * 125, y: -f.fly + 30, z: this.far + d });
        }
    }

    /** After a hit: thrown back, then a free lane (or a jump, or a slide) without you doing anything. */
    _crash(row) {
        const cost = (i) => row.lanes[i] === 'X' ? 99 : Math.abs(i - this.lane) + (row.lanes[i] === '.' ? 0 : 0.5), lane = [0, 1, 2].sort((a, b) => cost(a) - cost(b))[0];
        this.fix = { row, lane, kind: row.lanes[lane], t: 0 };
        row.hit = 0.6;
        this.vy = Math.min(this.vy, 0); this.slide = 0; this._wantSlide = false;
        this.far = Math.min(this.far, row.z - 44);
        this.fx.pop('💥', this.x, this.y - 150, row.z - 40, true);
    }

    _solve(dt) {
        const f = this.fix, was = f.t, left = f.row.z - this.far;
        f.t += dt;
        if (f.t < 0.42) { this.pace = -460 * (1 - f.t / 0.42); return; }                        // thrown back
        if (was < 0.42) { this.pace = 300; if (f.lane !== this.lane) { this.lane = f.lane; this.sound('dash'); } }
        if (f.kind === 'n' && !f.up && left < Math.max(80, this.pace * 0.32)) { f.up = true; this._wantJump = 0.14; }
        if (f.kind === 'u' && left < this.pace * 0.35 && this.y >= 0) this.slide = 0.2;
        if (left < -50) { this.fix = null; this.safe = 0.8; }
    }

    _meet() {
        const form = this.form || {};
        for (const row of this.rows) {
            // A wall right in front, or a fence nobody is jumping, is met at its face, not inside it.
            const cell = row.lanes[this.lane], straight = Math.abs(this.lanes[this.lane] - this.x) < 12, face = !row.done && straight && this.y >= 0 && (cell === 'X' || (cell === 'n' && this._wantJump <= 0)) ? 40 : 0;
            if (row.done || row.z - face > this.far) continue;
            row.done = true;
            if (this.fix && this.fix.row === row) continue;
            const kinds = new Set([0, 1, 2].filter((i) => Math.abs(this.lanes[i] - this.x) < 74).map((i) => row.lanes[i]));
            const hit = !form.pass && !form.fly && ((kinds.has('X') && this.y > -165) || (kinds.has('n') && this.y > -46) || (kinds.has('u') && this.slide <= 0 && this.y > -178 && !(form.low && this.y > -20)));
            if (!hit) { this.combo += 1; this.best = Math.max(this.best, this.combo); if (this.combo % 10 === 0) this.fx.pop(`${this.combo} in a row!`, this.x, -230, this.far, true); continue; }
            if (form.smash) { this.sound('hit'); this.fx.shake = Math.max(this.fx.shake, 8); this.fx.burst(this.x, -70, row.z, '#ffd24a', 16, 420, 12); row.gone = true; continue; }      // straight through
            if (this.safe > 0) continue;
            this.combo = 0; this.hearts -= 1; this._crash(row);
            this.sound('hit');
            this.fx.hit(22, 110);
            this.fx.burst(this.x, -60, this.far + 20, '#ff7d9a', 14, 300);
            if (this.hearts <= 0) this._end();
        }
        this.rows = this.rows.filter((r) => r.z > this.far - 700);
    }

    _end() {
        const m = this.metres;
        this.finish({
            win: m >= 300, title: m >= 300 ? 'Great run' : 'Try again',
            goals: [['Run 300 metres', m >= 300], ['Be 4 different things', this.been.size >= 4], ['Run 1000 metres', m >= 1000]],
            score: { label: 'Metres', value: m, best: 'high' }, stats: [['Gems', this.got], ['Bodies', [...this.been].map((id) => RUNNER_BODIES[id].emoji).join('') || '0'], ['Best streak', this.best]]
        });
    }

    _pose(dt, side) {
        const b = this.body, c = this.character;
        b.pos.set(this.x, this.y, this.far);
        c.onFeet = true;
        const air = this.y < 0, thrown = this.fix && this.fix.t < 0.42;
        this.rows.forEach((r) => { if (r.hit > 0) r.hit -= dt; });
        c.act = this.over ? 'lie' : thrown ? 'crash' : this.slide > 0 && !air ? 'slide' : air && this.vy > 60 ? 'fall' : null;
        c.crouch += ((this.slide > 0 ? 1 : 0) - c.crouch) * (1 - Math.exp(-20 * dt));
        c.setState(!this.started || this.over ? 'IDLE' : air || thrown ? 'JUMP_IDLE' : 'RUN');
        c.step = this.far / 260;
        c.animator.timeScale = air ? 0 : 1 + this.pace / 900;
        if (air) c.animator.currentTime = 0.19;
        b.facing = thrown ? Math.sin(this.fix.t * 34) * 0.25 : constrain(side / Math.max(300, this.pace), -0.6, 0.6);
        c.update(dt, createVector(0, 0, this.pace), 0, b.facing);
        this.camera.theta = PI;
        this.camera.smooth = 30;
        this.camera.update(createVector(this.x * 0.55, this.y * (this._sky = (this._sky || 0) + ((this.form && this.form.fly ? 0.95 : 0.25) - (this._sky || 0)) * (1 - Math.exp(-4 * dt))), this.far + 90), createVector(0, 0));
    }

    idle(dt) { this.pace *= 0.9; this._pose(dt, 0); }

    // ── Drawing ─────────────────────────────────────────────────────────────
    draw() {
        // The place changes on the way, a little at a time.
        const t = this.metres / RUNNER_PLACE, i = Math.floor(t) % 5, k = constrain((t % 1 - 0.85) / 0.15, 0, 1), a = RUNNER_PLACES[i], b = RUNNER_PLACES[(i + 1) % 5];
        const mix = (p, q) => p.map((v, n) => v + (q[n] - v) * k), low = mix(a.sky[1], b.sky[1]);
        this.backdrop.theme = (k > 0.5 ? b : a).horizon;
        background(...low);
        this._drawBackdropGradient(mix(a.sky[0], b.sky[0]), low);
        this.applyShake();
        const dark = (a.night ? 1 - k : 0) + (b.night ? k : 0);
        if (typeof AGWorld !== 'undefined') AGWorld.setFog(4600);
        ambientLight(112 - dark * 30, 110 - dark * 30, 122);
        directionalLight(255 - dark * 80, 236 - dark * 50, 206 + dark * 40, -0.45, 0.8, 0.35);
        const z0 = this.far, size = RUNNER_PLACE * 40, from = Math.floor((z0 - 700) / size), to = Math.floor((z0 + 4200) / size);
        for (let n = Math.max(0, from); n <= to; n++) {              // the ground of each place, up to where the next begins
            const p = RUNNER_PLACES[n % 5], z1 = Math.max(n * size, z0 - 700), z2 = Math.min((n + 1) * size, z0 + 4200), len = z2 - z1, mid = (z1 + z2) / 2;
            if (len <= 0) continue;
            this._slab(0, 0, mid, 430, len, p.road); this._slab(0, 7, mid, 9000, len, p.side);
            [-207, 207].forEach((x) => this._slab(x, -7, mid, 22, len, p.edge || (p.night ? '#e0529c' : '#f4efe4'), !!p.edge));
        }
        if (from < 0) { this._slab(0, 0, -400, 430, 800, RUNNER_PLACES[0].road); this._slab(0, 7, -400, 9000, 800, RUNNER_PLACES[0].side); }
        for (let n = Math.floor((z0 - 400) / 160); n < (z0 + 3000) / 160; n++) [-62, 62].forEach((x) => this.block(x, -1.5, n * 160, 6, 3, 80, '#e8e6da', 1));
        for (let n = Math.floor((z0 - 600) / 1600); n <= Math.floor((z0 + 3900) / 1600); n++) this._street(n);
        this.rows.forEach((r, n) => { if (r.z > z0 - 300 && !r.gone) {
            const k = r.hit > 0 ? r.hit / 0.6 : 0;                      // what was hit wobbles
            if (k) { push(); translate(0, 0, r.z); rotateX(-Math.sin(k * 16) * 0.16 * k); translate(0, 0, -r.z); }
            [0, 1, 2].forEach((l) => this._obstacle(r.lanes[l], this.lanes[l], r.z, l));
            if (k) pop();
        } });
        this.gems.forEach((g) => { if (g.z < z0 + 2600) this.drawGem(g.x, g.y + (g.low ? 6 : 0), g.z, 0.8); });
        const s = millis() / 1000;
        this.gifts.forEach((g) => {
            if (g.z > z0 + 3200) return;
            this.ring(g.x, 0, g.z, 58 + Math.sin(s * 5) * 5, '#ffd24a', 7);
            if (g.kind === 'Love') this.prop('Love', g.x, -26 - Math.sin(s * 4) * 10, g.z, 96, s * 2.4);
            else this._thing(g.kind, g.x, -Math.abs(Math.sin(s * 5)) * 16, g.z, PI, 'cheer', s);
        });
        if (this.y < 0) this.blob(this.x, 0, this.far, 34, 110);
        if (this.form) this.ring(this.x, this.y - 4, this.far, 60 + Math.sin(s * 14) * 6, this.form.magnet ? '#6fd3ff' : '#ffd24a', 9);
        if (this.fix || this.safe <= 0 || this.over || Math.floor(this.safe * 12) % 2 === 0) this._me(s);
        this.fx.draw();
    }

    // You: your own body, or the borrowed one wearing your hat (or a red cap).
    _me(s) {
        const f = this.form, last = f && this.formFor < 1.6 && Math.floor(this.formFor * 9) % 2 === 0;
        if (!f || last) { this.body.draw(); return; }
        this._grow = Math.min(1, (this._grow || 0) + deltaTime / 260);
        const k = this._grow, pop = 1 + Math.sin(k * Math.PI) * 0.45 - (1 - k) * 0.6, id = Object.keys(RUNNER_BODIES).find((n) => RUNNER_BODIES[n] === f);
        const act = this.over ? 'lie' : !this.started ? 'stand' : this.fix && this.fix.t < 0.42 ? 'crash' : this.slide > 0 ? 'lie' : this.y < 0 ? (this.vy > 60 ? 'fall' : 'jump') : 'run';
        this._thing(id, this.x, this.y, this.far, this.body.facing, act, s, pop, true);
    }

    _thing(id, x, y, z, turn, act, s, grow = 1, mine = false) {
        const f = RUNNER_BODIES[id], own = CONFIG.accessories, hat = !mine ? null : own && own.type && own.type !== 'none' ? own : { type: 'cap', color: '#e8443a', secondaryColor: '#ffffff' };
        push();
        translate(x, y, z); rotateY(turn); scale(grow);
        if (mine && act === 'crash' && !f.kind) rotateX(-0.35);
        if (f.kind) {
            scale(f.size);
            Quadruped.draw(f.kind, act, s, this.far / 260, { face: CONFIG.face, hat, coat: f.coat, chain: AGEdition.on, memo: mine ? this._memo || (this._memo = {}) : null });
        } else {
            const bob = f.pass ? -14 - Math.sin(s * 6) * 9 : 0, half = f.tall / 2;
            if (f.roll && mine) { push(); translate(0, -half, 0); rotateX(-this.far / half); this.prop(f.prop, 0, half, 0, f.tall); pop(); }
            else {
                if (f.pass || f.fly) rotateZ(Math.sin(s * 3) * 0.08);
                this.prop(f.prop, 0, bob, 0, f.tall);
            }
            if (hat) { const r = f.fly ? 20 : 30; translate(f.fly ? 6 : 0, bob - f.tall + r * (f.fly ? 1.1 : 0.72), 0); AGLook.hat(hat, [r, r, r]); }
        }
        pop();
    }

    _slab(x, y, z, w, d, c, glow) {
        push(); noStroke(); fill(c); ambientMaterial(c); if (glow) emissiveMaterial(c); translate(x, y, z); rotateX(HALF_PI); plane(w, d); pop();
    }

    // 1600 units of what stands on both sides, baked once for each place and variant.
    _street(n) {
        const zone = Math.max(0, Math.floor((n * 1600 + 800) / (RUNNER_PLACE * 40))) % 5, v = ((n % 2) + 2) % 2, key = `${zone}|${v}`;
        const set = RunnerGame.streets || (RunnerGame.streets = {});
        if (!set[key]) {
            const p = RUNNER_PLACES[zone], m = AGBake.mesh(), rnd = (q) => { const x = Math.sin(q * 91.7 + zone * 17 + v * 53) * 43758.5; return x - Math.floor(x); };
            const put = (id, x, z, turn, grow) => { const def = AGBake.definition(`${id}_1`); if (def) { const s = MapZones.sizeOf(id) * grow; m.model(def.model, AGBake.place({ x, y: 7, z }, { y: turn }, { x: s, y: s, z: s }), 0.94 + rnd(x + z) * 0.12); } };
            [-1, 1].forEach((side, q) => {
                for (let i = 0; i < 3; i++) { const id = p.sides[(i + q * 3 + v) % 6], big = /^(Bldg|House|Shop|Temple)$/.test(id); put(id, side * (id === 'Bldg' ? 720 : big ? 660 : 520 + rnd(i + q * 9) * 220), 270 + i * 533, big || id === 'Kiosk' || id === 'Arch' ? -side * HALF_PI : rnd(i + 30) * 6, big ? 0.95 : 1 + rnd(i + 60) * 0.3); }
                for (let i = 0; i < 4; i++) put(p.near[(i + q * 2 + v * 3) % 6], side * (292 + rnd(i + q * 5) * 60), 90 + i * 400 + rnd(i + 80) * 120, -side * HALF_PI, 0.9);
            });
            set[key] = m.done(`runner-${key}`);
        }
        push(); translate(0, 0, n * 1600); ambientMaterial(255); AGBake.draw(set[key]); pop();
    }

    _obstacle(kind, x, z, lane) {
        if (kind === '.') return;
        const p = RUNNER_PLACES[Math.floor(z / (RUNNER_PLACE * 40)) % 5];
        if (kind === 'n') {
            this.prop(p.low, x, 0, z, [116, 48, 34]);
            this.block(x, -53, z, 112, 7, 12, '#ffd24a', 3);
        } else if (kind === 'u') {
            this.block(x, -186, z, 124, 92, 24, p.edge || (p.night ? '#e0529c' : '#5b7cfa'), 7);
            this.block(x, -150, z - 13, 74, 18, 4, '#ffffff', 2);
            this.block(x, -97, z, 124, 9, 27, '#ffd24a', 3);
            [-60, 60].forEach((d) => this.block(x + d, -186, z, 9, 186, 12, '#3a3f55', 3));
        } else {
            this.prop(p.wall[(lane + Math.floor(z / 90)) % 3], x, 0, z + 20, [116, 178, 80], PI, lane);
            this.block(x, -4, z - 26, 116, 5, 10, '#e0525f', 2);
        }
    }
}

if (typeof window !== 'undefined') {
    window.RunnerGame = RunnerGame;
    if (typeof GameRegistry !== 'undefined') GameRegistry.setFactory('RUNNER', () => new RunnerGame());
}
