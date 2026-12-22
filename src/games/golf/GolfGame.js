// src/games/golf/GolfGame.js
// Golf: pull back from the ball and let go, or aim with A / D and hold Space.
//
// Holes: 'T' tee, 'H' hole, '#' wall, '.' grass, 's' sand (slow), 'w' water (one
// stroke more), 'o' bumper, 'M' windmill, '^v<>' pushes that way, '1' '2' pairs of
// holes that lead to each other, 'X' a wall that slides sideways, ' ' nothing.

const GOLF_WORLDS = {
    park: { sky: [[70, 156, 230], [216, 242, 250]], land: '#8fcb74', green: ['#5bbd62', '#64c86b'], wall: '#f4ead6', theme: 'hills', near: ['Bush', 'Flower', 'Bench', 'Mushroom', 'Flower'], far: ['Tree', 'House', 'Birch', 'Tree', 'Pine'] },
    beach: { sky: [[36, 146, 216], [206, 240, 246]], land: '#efd39a', green: ['#63c18a', '#6ecb94'], wall: '#ffffff', theme: 'sea', near: ['Rock', 'Barrel', 'Flower', 'Tent', 'Rock'], far: ['Palm', 'Palm', 'Kiosk', 'Boulder', 'Palm'] },
    desert: { sky: [[210, 116, 84], [255, 220, 160]], land: '#e3bd80', green: ['#8fb35a', '#9abd64'], wall: '#a8643f', theme: 'desert', near: ['Cactus', 'Rock', 'Skull', 'Barrel', 'Cactus'], far: ['Boulder', 'Cactus', 'Temple', 'Palm', 'Boulder'] },
    snow: { sky: [[120, 162, 216], [238, 244, 252]], land: '#eef4fb', green: ['#a9d9e4', '#b6e2ec'], wall: '#7d95c4', theme: 'hills', near: ['Rock', 'Bush', 'Crystal', 'Log', 'Rock'], far: ['Pine', 'Pine', 'House', 'Pine', 'Pine'] },
    night: { sky: [[12, 10, 44], [150, 44, 134]], land: '#34345c', green: ['#2f8f86', '#36a096'], wall: '#e0529c', theme: 'city', near: ['Arcade', 'Lantern', 'Vending', 'Balloon', 'Bench'], far: ['Bldg', 'Shop', 'Bldg', 'Arch', 'Bldg'] }
};

const GOLF_HOLES = [
    { name: 'Warm up', emoji: '🌼', world: 'park', par: 2, map: ['#######', '#..H..#', '#.....#', '#.o.o.#', '#.....#', '#.....#', '#..T..#', '#######'] },
    { name: 'The corner', emoji: '↩️', world: 'park', par: 3, map: ['##########', '#.......H#', '#..o.....#', '#...######', '#...#     ', '#.s.#     ', '#.s.#     ', '#...#     ', '#.T.#     ', '#####     '] },
    { name: 'Windmill', emoji: '🌀', world: 'park', par: 3, map: ['#########', '#...H...#', '#.......#', '###...###', '  #.M.#  ', '###...###', '#.s...s.#', '#.......#', '#...T...#', '#########'] },
    { name: 'The pond', emoji: '🌊', world: 'beach', par: 3, map: ['#########', '#...H...#', '#.......#', '#.wwwww.#', '#.wwwww.#', '#.ww.ww.#', '#...o...#', '#.......#', '#...T...#', '#########'] },
    { name: 'Tide', emoji: '🏝️', world: 'beach', par: 4, map: ['###########', '#H..>>>...#', '#.........#', '#wwwwwww..#', '#wwwwwww..#', '#...^.....#', '#..ss.o...#', '#..ss.....#', '#.........#', '#...T.....#', '###########'] },
    { name: 'Two doors', emoji: '🚪', world: 'desert', par: 3, map: ['###########', '#1..#....H#', '#...#.o...#', '#...#..s..#', '#.o.#..s..#', '#...#....1#', '#...#######', '#.T.#      ', '#####      '] },
    { name: 'Canyon', emoji: '🏜️', world: 'desert', par: 4, map: ['###########', '#....X....#', '#.........#', '#..#####..#', '#..#   #..#', '#..#   #.H#', '#..#   ####', '#^.#       ', '#..#       ', '#.T#       ', '####       '] },
    { name: 'Ice rink', emoji: '⛸️', world: 'snow', par: 4, map: ['###########', '#H...#....#', '#....#.o..#', '#..o.#....#', '#....X....#', '#.o..#..o.#', '#....#....#', '######..T.#', '     ######'] },
    { name: 'Pinball', emoji: '🎰', world: 'night', par: 4, map: ['##########', '#H..s...o#', '#...s....#', '#ss...o..#', '#.....o..#', '#..o.....#', '#.....o.<#', '########^#', '       #^#', '       #.#', '       #T#', '       ###'] },
    { name: 'Grand tour', emoji: '🎡', world: 'night', par: 6, map: ['############', '#H...#.....#', '#....#..o..#', '#ss....M...#', '#####......#', '    #..1...#', '#####.######', '#1....^..ww#', '#........ww#', '#.o..X.....#', '#..........#', '#.T........#', '############'] }
];

class GolfGame extends Game {
    constructor() {
        super();
        this.backdrop = { theme: 'hills', ground: 40 };
        this.environment = null;
        this.character = new Character(CONFIG);
        this.body = new Body(this.character);
        this.playerPosition = this.body.pos;
        this.cell = 120;
        this.slow = 250;
        this.r = 11;                 // ball
        this.cup = 23;
        this.top = 1050;
        this.camera.phi = 2.3;
        this._build();
    }

    levels() { return GOLF_HOLES; }

    _build() {
        const { map, world } = GOLF_HOLES[this.level];
        this.world = GOLF_WORLDS[world];
        this.backdrop = { theme: this.world.theme, ground: 40 };
        this.slow = world === 'snow' ? 150 : 250;             // ice: it rolls and rolls
        this.doors = {}; this.sliders = [];
        this.map = map; this.rows = map.length; this.cols = map[0].length;
        this.bumpers = []; this.mills = [];
        map.forEach((line, y) => [...line].forEach((c, x) => {
            const p = this._at(x, y);
            if (c === 'T') this.tee = p;
            if (c === 'H') this.hole = p;
            if (c === 'o') this.bumpers.push({ ...p, r: 34, press: 0 });
            if (c === '1' || c === '2') (this.doors[c] = this.doors[c] || []).push(p);
            if (c === 'X') this.sliders.push({ ...p, ox: p.x, w: 96, d: 34 });
            if (c === 'M') this.mills.push({ ...p, len: 150, a: 0 });
        }));
    }

    restart() {
        this._build();
        this.ball = { x: this.tee.x, z: this.tee.z, vx: 0, vz: 0, y: 0, vy: 0 };
        this.safe = { x: this.tee.x, z: this.tee.z };
        this.strokes = 0; this.power = 0; this.charge = -1; this.pull = null; this.rolling = false; this.sunk = 0;
        this.trail = [];
        this.aim = this._towardsHole();
        this.camera.theta = this.aim + PI;
        this.camera.radius = 640;
        const s = this._stance();
        this.body.place(s.x, 0, s.z, s.a);
    }

    /** Squares from the ball to the hole, going round walls and water. */
    stepsLeft() {
        const id = (x, y) => y * this.cols + x, at = (p) => [Math.round((this.cols - 1) / 2 - p.x / this.cell), Math.round((this.rows - 1) / 2 - p.z / this.cell)];
        if (this._wayFor !== this.map) {
            this._wayFor = this.map; this._way = { [id(...at(this.hole))]: 0 };
            const q = [at(this.hole)];
            while (q.length) {
                const [x, y] = q.shift(), next = this._way[id(x, y)] + 1, c = this.map[y][x], twin = this.doors[c] && this.doors[c].map(at).find(([i, j]) => i !== x || j !== y);
                [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1], ...(twin ? [twin] : [])].forEach(([i, j]) => { const k = (this.map[j] || '')[i]; if (!k || '# w'.includes(k) || this._way[id(i, j)] !== undefined) return; this._way[id(i, j)] = next; q.push([i, j]); });
            }
        }
        const s = this._way[id(...at(this.ball))];
        return s === undefined ? 60 : s;
    }

    _towardsHole() { return Math.atan2(this.hole.x - this.ball.x, this.hole.z - this.ball.z); }
    _at(x, y) { return { x: ((this.cols - 1) / 2 - x) * this.cell, z: ((this.rows - 1) / 2 - y) * this.cell }; }
    _char(x, z) { const c = Math.round((this.cols - 1) / 2 - x / this.cell), r = Math.round((this.rows - 1) / 2 - z / this.cell); return (this.map[r] || '')[c] || ' '; }

    hud() {
        const aiming = this.pull || this.charge >= 0;
        return {
            stats: [['Strokes', String(this.strokes)], ['Par', String(GOLF_HOLES[this.level].par)]],
            meter: { label: 'Power', value: aiming ? this.power : 0, color: this.power > 0.85 ? '#ff5c5c' : this.power > 0.5 ? '#ffd24a' : '#6ee7a8' }
        };
    }

    // ── Aim ─────────────────────────────────────────────────────────────────
    _onBall() {
        if (!mouseIsPressed) return false;
        const p = screenPosition(this.ball.x, -this.r, this.ball.z), e = document.elementFromPoint(mouseX, mouseY);
        return e && e.tagName === 'CANVAS' && Math.hypot(p.x - mouseX, p.y - mouseY) < 95;
    }

    wantsStart() { return !this._pressed && this._onBall(); }

    _aimWithMouse() {
        const press = mouseIsPressed && !this._pressed;
        this._pressed = mouseIsPressed;
        if (press && this._onBall()) this.pull = { x: mouseX, y: mouseY };
        AGStage.locked = !!this.pull;
        if (!this.pull) return;
        const dx = mouseX - this.pull.x, dy = mouseY - this.pull.y, far = Math.hypot(dx, dy);
        this.power = constrain((far - 12) / Math.min(230, height * 0.32), 0, 1);
        if (far > 12) this.aim = this.camera.theta + PI - Math.atan2(-dx, dy);
        if (!mouseIsPressed) { this.pull = null; AGStage.locked = false; if (this.power > 0.03) this._shoot(); }
    }

    _aimWithKeys(dt) {
        const s = this.input.getAxisInput();
        this._turn = Math.abs(s.x) > 0.1 ? Math.min(1.7, (this._turn || 0.3) + dt * 1.6) : 0.3;    // slow first, to be precise
        if (!this.pull && Math.abs(s.x) > 0.1) { this.aim -= s.x * this._turn * dt; this._byKeys = true; }
        if (this.input.held('Space') && !this.pull) {
            this.charge = this.charge < 0 ? 0 : this.charge + dt;
            this.power = 0.5 - 0.5 * Math.cos(this.charge * 2.3);
        } else if (this.charge >= 0) { this.charge = -1; if (this.power > 0.03) this._shoot(); }
    }

    _shoot() {
        const b = this.ball, v = 90 + Math.pow(this.power, 1.35) * (this.top - 90);
        this.strokes += 1;
        this.safe = { x: b.x, z: b.z };
        b.vx = Math.sin(this.aim) * v; b.vz = Math.cos(this.aim) * v;
        this.rolling = true; this._swing = 0.35; this.power = 0; this.trail.length = 0;
        this.sound('swing');
        this.fx.dust(b.x, 0, b.z, 4, '#c8f0b0');
    }

    // ── Ball ────────────────────────────────────────────────────────────────
    _roll(dt) {
        const b = this.ball, v = Math.hypot(b.vx, b.vz), n = Math.max(1, Math.ceil(v * dt / 7)), h = dt / n;
        for (let i = 0; i < n; i++) {
            b.x += b.vx * h; b.z += b.vz * h;
            this._bounce();
            const c = this._char(b.x, b.z), now = Math.hypot(b.vx, b.vz);
            const slow = Math.max(0, now - (c === 's' ? 1000 : this.slow) * h) / (now || 1);
            b.vx *= slow; b.vz *= slow;
            const dx = this.hole.x - b.x, dz = this.hole.z - b.z, d = Math.hypot(dx, dz);
            if (d < this.cup) {
                if (now < 430) { this._sink(); return; }
                b.vx += dx / d * 900 * h; b.vz += dz / d * 900 * h;      // too fast: it only bends
            }
            const push = { '^': [0, 1], v: [0, -1], '<': [1, 0], '>': [-1, 0] }[c];
            if (push) { b.vx += push[0] * 1500 * h; b.vz += push[1] * 1500 * h; if (!this._pushed) { this._pushed = true; this.sound('dash'); } } else this._pushed = false;
            if ('12'.includes(c) && c !== ' ' && this._through(c)) continue;
            if (c === 'w') { this._water(); return; }
        }
        if (Math.hypot(b.vx, b.vz) < 6) { b.vx = b.vz = 0; this.rolling = false; this._ready(); }
    }

    // In through one door and out of the other, with the same speed.
    _through(c) {
        const b = this.ball, [p, q] = this.doors[c];
        const here = Math.hypot(b.x - p.x, b.z - p.z) < 40 ? p : q && Math.hypot(b.x - q.x, b.z - q.z) < 40 ? q : null;
        if (!here) { if (this._door && Math.hypot(b.x - this._door.x, b.z - this._door.z) > 46) this._door = null; return false; }
        if (this._door === here || !q) return false;
        const out = here === p ? q : p;
        this.fx.burst(b.x, -12, b.z, '#c084fc', 12, 240);
        this._door = out; b.x = out.x; b.z = out.z;
        const v = Math.hypot(b.vx, b.vz), least = 170;
        if (v < least) { const a = v > 1 ? least / v : 0; b.vx *= a; b.vz *= a; }
        this.sound('collect'); this.fx.burst(b.x, -12, b.z, '#c084fc', 12, 240);
        return true;
    }

    _reflect(nx, nz, keep) {
        const b = this.ball, into = b.vx * nx + b.vz * nz;
        if (into >= 0) return 0;
        b.vx -= nx * into * (1 + keep); b.vz -= nz * into * (1 + keep);
        return -into;
    }

    _bounce() {
        const b = this.ball, c = this.cell, r = this.r;
        const cx = Math.round((this.cols - 1) / 2 - b.x / c), cy = Math.round((this.rows - 1) / 2 - b.z / c);
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
            if ((this.map[cy + i] || '')[cx + j] !== '#') continue;
            const p = this._at(cx + j, cy + i), qx = constrain(b.x, p.x - c / 2, p.x + c / 2), qz = constrain(b.z, p.z - c / 2, p.z + c / 2);
            const dx = b.x - qx, dz = b.z - qz, d = Math.hypot(dx, dz);
            if (d >= r || d === 0) continue;
            b.x = qx + dx / d * r; b.z = qz + dz / d * r;
            if (this._reflect(dx / d, dz / d, 0.72) > 60) { this.sound('step'); this.fx.dust(b.x, 0, b.z, 2); }
        }
        this.sliders.forEach((o) => {
            const qx = constrain(b.x, o.x - o.w / 2, o.x + o.w / 2), qz = constrain(b.z, o.z - o.d / 2, o.z + o.d / 2), dx = b.x - qx, dz = b.z - qz, d = Math.hypot(dx, dz);
            if (d >= r) return;
            const nx = d ? dx / d : 0, nz = d ? dz / d : Math.sign(b.z - o.z) || 1;
            b.x = qx + nx * r; b.z = d ? qz + nz * r : o.z + nz * (o.d / 2 + r);
            if (this._reflect(nx, nz, 0.72) > 60) this.sound('step');
        });
        this.bumpers.forEach((o) => {
            const dx = b.x - o.x, dz = b.z - o.z, d = Math.hypot(dx, dz);
            if (d >= o.r + r || d === 0) return;
            b.x = o.x + dx / d * (o.r + r); b.z = o.z + dz / d * (o.r + r);
            this._reflect(dx / d, dz / d, 1);
            b.vx += dx / d * 170; b.vz += dz / d * 170;
            o.press = 1;
            this.sound('spring');
        });
        this.mills.forEach((m) => {
            [0, HALF_PI].forEach((off) => {
                const ux = Math.sin(m.a + off), uz = Math.cos(m.a + off), dx = b.x - m.x, dz = b.z - m.z;
                const along = constrain(dx * ux + dz * uz, -m.len, m.len), ox = dx - ux * along, oz = dz - uz * along, d = Math.hypot(ox, oz);
                if (d >= r + 7 || d === 0) return;
                const nx = ox / d, nz = oz / d;
                b.x = m.x + ux * along + nx * (r + 7); b.z = m.z + uz * along + nz * (r + 7);
                this._reflect(nx, nz, 0.7);
                const push = 0.9 * Math.abs(along);       // the arm carries it
                b.vx += nx * push * 0.5; b.vz += nz * push * 0.5;
                this.sound('step');
            });
        });
    }

    _water() {
        const b = this.ball;
        this.sound('splash');
        this.fx.burst(b.x, 0, b.z, '#9fe0ff', 16, 240);
        this.fx.pop('+1 stroke', b.x, -70, b.z);
        this.strokes += 1;
        Object.assign(b, { x: this.safe.x, z: this.safe.z, vx: 0, vz: 0 });
        this.rolling = false;
        this._ready();
    }

    _ready() {
        this.aim = this._towardsHole();
        this._byKeys = true;
        this.sound('tick');
    }

    _sink() {
        const b = this.ball, par = GOLF_HOLES[this.level].par, n = this.strokes;
        Object.assign(b, { x: this.hole.x, z: this.hole.z, vx: 0, vz: 0 });
        this.rolling = false; this.sunk = 0.01;
        this.sound('victory');
        this.fx.burst(b.x, -10, b.z, '#ffd24a', 22, 380);
        const name = n === 1 ? 'Hole in one!' : n < par ? 'Under par!' : n === par ? 'Par' : 'In the hole';
        this.fx.pop(name, b.x, -120, b.z, true);
        this.finish({
            title: name, goals: [['Get it in the hole', true], [`Use ${par} strokes or fewer`, n <= par], [`Use ${par - 1} or fewer`, n <= par - 1]],
            score: { label: 'Strokes', value: n, best: 'low' }
        });
    }

    // ── Frame ───────────────────────────────────────────────────────────────
    update(dt) {
        super.update(dt);
        this._scene(dt);
        if (this.rolling) { this._pressed = mouseIsPressed; this._roll(dt); }
        else { this._aimWithMouse(); if (!this.rolling) this._aimWithKeys(dt); }
        this._walk(dt);
        this._look(dt);
    }

    idle(dt) { this._scene(dt); this._pressed = mouseIsPressed && !this._onBall(); this._walk(dt); this._look(dt); }

    _scene(dt) {
        this.mills.forEach((m) => { m.a += dt * 0.9; });
        this.clock = (this.clock || 0) + dt;
        this.sliders.forEach((o) => { o.x = o.ox + Math.sin(this.clock * 1.5) * 120; });
        this.bumpers.forEach((o) => { o.press = Math.max(0, o.press - dt * 4); });
        if (this.sunk) this.sunk = Math.min(1, this.sunk + dt * 4);
    }

    _stance() {
        const b = this.ball, a = this.aim, side = 52;
        return { x: b.x + Math.cos(a) * side - Math.sin(a) * 8, z: b.z - Math.sin(a) * side - Math.cos(a) * 8, a: a - HALF_PI };
    }

    // The player walks to the ball when it stops, and stands next to it.
    _walk(dt) {
        const b = this.body, c = this.character, s = this._stance(), p = b.pos;
        this._swing = Math.max(0, (this._swing || 0) - dt);
        const dx = s.x - p.x, dz = s.z - p.z, d = Math.hypot(dx, dz);
        const go = !this.rolling && !this.over && d > 4, v = Math.min(d / Math.max(dt, 0.001), constrain(d * 4, 120, 900));
        if (go) { p.x += dx / d * v * dt; p.z += dz / d * v * dt; b.steps += v * dt; }
        b.turn(go && d > 40 ? Math.atan2(dx, dz) : this.rolling ? Math.atan2(this.ball.x - p.x, this.ball.z - p.z) : s.a, dt, 12);
        c.onFeet = true;
        c.act = this._swing > 0 ? 'push' : null;
        c.setState(this.over ? 'CELEBRATE' : go && v > 200 ? 'RUN' : go && v > 40 ? 'WALK' : 'IDLE');
        c.step = b.steps / (v > 200 ? 250 : 150);
        c.update(dt, createVector(0, 0, 0), 0, b.facing);
    }

    _look(dt) {
        const b = this.ball;
        if (this._byKeys && !this.pull && !mouseIsPressed) this.turnCameraTo(this.aim + PI, dt, 5);
        if (mouseIsPressed) this._byKeys = false;
        if (this.rolling && !mouseIsPressed) this.turnCameraTo(Math.atan2(b.vx, b.vz) + PI, dt, 0.7);
        this._eye = this._eye || { x: b.x, z: b.z };
        const k = 1 - Math.exp(-7 * dt);
        this._eye.x += (b.x - this._eye.x) * k; this._eye.z += (b.z - this._eye.z) * k;
        this.camera.phi = constrain(this.camera.phi, 1.8, 3);
        this.camera.update(createVector(this._eye.x, 40, this._eye.z), this.input.getMouseDelta());
    }

    dispose() { if (typeof AGStage !== 'undefined') AGStage.locked = false; super.dispose(); }

    // ── Drawing ─────────────────────────────────────────────────────────────
    draw() {
        const W = this.world, t = millis() / 1000, c = this.cell, b = this.ball, h = this.hole;
        background(...W.sky[1]);
        this._drawBackdropGradient(...W.sky);
        this.applyShake();
        ambientLight(70, 78, 84);
        directionalLight(224, 214, 188, -0.45, 0.85, -0.35);
        this.block(0, 26, 0, this.cols * c + 5200, 30, this.rows * c + 5200, W.land, 4);
        const list = (l) => l.map((n) => `${n}_1`);
        AGDecor.draw(AGDecor.around(`golf${this.level}`, { w: this.cols * c, d: this.rows * c, y: 26, gap: 720, count: 64, near: list(W.near), far: list(W.far) }));
        this.map.forEach((line, y) => [...line].forEach((ch, x) => {
            if (ch === ' ') return;
            const p = this._at(x, y);
            if (ch === '#') { this.block(p.x, -34, p.z, c, 60, c, W.wall, 5); return; }
            if (ch === 'w') { this.block(p.x, 9 + Math.sin(t * 2 + x + y) * 1.5, p.z, c, 20, c, '#3f9fd8', 1); return; }
            this.block(p.x, 0, p.z, c, 26, c, ch === 's' ? '#ecd28e' : W.green[(x + y) % 2], 1);
            const turn = { '^': 0, v: PI, '<': HALF_PI, '>': -HALF_PI }[ch];
            if (turn !== undefined) [0, 1].forEach((i) => {
                const go = ((t * 1.4 + i / 2) % 1 - 0.5) * 84;
                push(); noStroke(); translate(p.x, -2, p.z); rotateY(turn); translate(0, 0, go); rotateX(-HALF_PI); fill('#ffd24a'); emissiveMaterial('#ffd24a');
                [-1, 1].forEach((s) => { push(); translate(s * 17, 0, 0); AGShapes.draw({ shape: 'prism', p: s < 0 ? [[17, 20], [-17, -8], [-17, -20], [17, 6]] : [[-17, 20], [-17, 6], [17, -20], [17, -8]], d: 3 }); pop(); }); pop();
            });
        }));
        Object.values(this.doors).forEach((d, k) => d.forEach((p) => {
            const ink = ['#c084fc', '#6fd3ff'][k % 2];
            push(); noStroke(); translate(p.x, -0.8, p.z); fill('#1d1430'); ambientMaterial('#1d1430'); cylinder(36, 1.6, 28, 1); pop();
            this.ring(p.x, 0, p.z, 40 + Math.sin(t * 4) * 2, ink, 7); this.ring(p.x, 0, p.z, 18 + (t * 26) % 20, ink, 3);
        }));
        this.sliders.forEach((o) => { this.block(o.x, -36, o.z, o.w, 36, o.d, '#ff9d5c', 8); this.block(o.x, -38, o.z, o.w * 0.6, 4, o.d * 0.4, '#ffffff', 2); });
        push(); noStroke(); translate(h.x, -0.6, h.z); fill('#16301c'); ambientMaterial('#16301c'); cylinder(this.cup, 1.4, 28, 1); pop();
        const near = constrain((190 - Math.hypot(b.x - h.x, b.z - h.z)) / 100, 0, 1) * 130;      // the flag lifts when the ball is near
        push(); noStroke(); translate(h.x, -near, h.z); fill(255); ambientMaterial(255);
        push(); translate(0, -80, 0); cylinder(2.6, 160, 8, 1); pop();
        fill('#ff5c5c'); ambientMaterial('#ff5c5c'); translate(24, -142, 0); rotateY(Math.sin(millis() / 300) * 0.2); box(46, 30, 2.5); pop();
        this.bumpers.forEach((o) => {
            push(); noStroke(); translate(o.x, -20, o.z); scale(1 + Math.sin(o.press * PI) * 0.16);
            fill('#ff7d9a'); ambientMaterial('#ff7d9a'); cylinder(o.r, 40, 28, 1); pop();
            this.prop(o.press > 0 ? 'Surprised' : 'Grin', o.x, -40, o.z, 58 + o.press * 12, this.camera.theta);
        });
        this.mills.forEach((m) => {
            push(); translate(m.x, -20, m.z); rotateY(m.a); noStroke();
            fill('#ff9d5c'); ambientMaterial('#ff9d5c'); box(14, 32, m.len * 2); box(m.len * 2, 32, 14);
            fill(255); ambientMaterial(255); cylinder(26, 44, 24, 1); pop();
        });
        if (this.sunk < 1) {
            push(); noStroke(); translate(b.x, -this.r + this.sunk * 30, b.z); fill(255); ambientMaterial(255); sphere(this.r, 20, 14); pop();
        }
        if (!this.rolling && !this.over) this._drawAim();
        this.body.draw();
        this.fx.draw();
    }

    // Dots: where the ball will go, and how far at this power.
    _drawAim() {
        const b = this.ball, dx = Math.sin(this.aim), dz = Math.cos(this.aim);
        const v = 90 + Math.pow(this.power, 1.35) * (this.top - 90), far = this.power > 0.03 ? v * v / 500 : 170;
        const n = Math.min(16, Math.ceil(far / 48)), c = this.power > 0.85 ? '#ff5c5c' : this.power > 0.5 ? '#ffd24a' : '#ffffff';
        this.ring(b.x, 0, b.z, 26, c, 4);
        for (let i = 1; i <= n; i++) {
            const d = 26 + i * Math.min(far, 900) / n;
            if (this._char(b.x + dx * d, b.z + dz * d) === '#') break;
            push(); noStroke(); fill(c); emissiveMaterial(c); translate(b.x + dx * d, -4, b.z + dz * d); sphere(6.5 - i * 0.22, 10, 8); pop();
        }
    }
}

if (typeof window !== 'undefined') {
    window.GolfGame = GolfGame;
    if (typeof GameRegistry !== 'undefined') GameRegistry.setFactory('GOLF', () => new GolfGame());
}
