// src/games/stealth/StealthGame.js
// Stealth: get to the exit without being caught. Guards walk a route, see in a
// cone that stops at walls, and hear someone who runs near them.
//
// Levels: '#' wall, 'c' crate (hides you if you crouch), 'S' start, 'E' exit,
// '*' gem, '.' floor. guards: the cells of each route, [column, row].

const STEALTH_LEVELS = [
    {
        name: 'Night shift', map: [
            '###########',
            '#S..#....E#',
            '#...#.....#',
            '#..c#..*..#',
            '#.*.......#',
            '#...#..c..#',
            '#...#.....#',
            '###########'],
        guards: [[[5, 1], [5, 6], [9, 6], [9, 3]]]
    },
    {
        name: 'Storage', map: [
            '#############',
            '#S...c...#.*#',
            '#........#..#',
            '##.###.###..#',
            '#...*.......#',
            '#.c....cc...#',
            '#...........#',
            '##.####.#####',
            '#*...c.....E#',
            '#############'],
        guards: [[[10, 1], [10, 4], [3, 4], [10, 4]], [[1, 6], [11, 6]]]
    },
    {
        name: 'The gallery', map: [
            '##############',
            '#S..#....#..*#',
            '#...#.cc.#...#',
            '#............#',
            '##.###..###.##',
            '#...c........#',
            '#.*.c....c...#',
            '#...####.....#',
            '#......#..*..#',
            '###.####..####',
            '#...........E#',
            '##############'],
        guards: [[[5, 1], [8, 1], [8, 3], [5, 3]], [[12, 5], [12, 8], [8, 8], [8, 5]], [[1, 10], [10, 10]]]
    },
    {
        name: 'The vault', map: [
            '###############',
            '#S....#..*...##',
            '#..c..#......c#',
            '#.....#.###...#',
            '###.###.#*#.###',
            '#...........c.#',
            '#.cc...c......#',
            '#........#.####',
            '####.#####....#',
            '#*......c.....#',
            '#..c........c.#',
            '#.......#....E#',
            '###############'],
        guards: [[[7, 1], [12, 1], [12, 3], [7, 3]], [[1, 5], [8, 5]], [[9, 9], [13, 9]], [[2, 9], [7, 9], [7, 11], [2, 11]]]
    }
];

class StealthGame extends Game {
    constructor() {
        super();
        this.backdrop = { theme: 'city' };
        this.environment = null;
        this.character = new Character(CONFIG);
        this.body = new Body(this.character, { speed: 210, sprint: 370, radius: 26 });
        this.playerPosition = this.body.pos;
        this._world = { floor: () => 0, walls: (x, z) => this._walls(x, z) };
        this.camera.radius = 900;
        this.camera.phi = 2.5;
        this.cell = 150;
        this.sight = 520;
        this.half = 0.52;             // half the cone, in radians
        this._build();
    }

    levels() { return STEALTH_LEVELS; }

    // ── Level ───────────────────────────────────────────────────────────────
    _build() {
        const level = STEALTH_LEVELS[this.level], c = this.cell;
        this.map = level.map;
        this.cols = this.map[0].length; this.rows = this.map.length;
        this.at = (col, row) => ({ x: (col - (this.cols - 1) / 2) * c, z: ((this.rows - 1) / 2 - row) * c });
        this.gems = []; this.crates = []; this.walls = [];
        this.map.forEach((line, row) => {
            let from = -1;
            [...line, '.'].forEach((ch, col) => {
                if (ch === '#') { if (from < 0) from = col; }
                else if (from >= 0) {                       // one long wall instead of many cubes
                    const a = this.at(from, row), b = this.at(col - 1, row);
                    this.walls.push({ x: (a.x + b.x) / 2, z: a.z, w: b.x - a.x + c });
                    from = -1;
                }
                if (ch === '*') this.gems.push({ ...this.at(col, row), got: false });
                if (ch === 'c') this.crates.push(this.at(col, row));
                if (ch === 'S') this.start = this.at(col, row);
                if (ch === 'E') this.exit = this.at(col, row);
            });
        });
        this.guards = level.guards.map((route, i) => {
            const p = this.at(...route[0]), q = this.at(...route[1]);
            return { route, next: 1, x: p.x, z: p.z, facing: Math.atan2(q.x - p.x, q.z - p.z), state: 'patrol', path: [], wait: 0, steps: 0, look: i % 2 ? 1 : -1 };
        });
        this.par = 12 + this.rows * 3 + this.cols;
    }

    restart() {
        this._build();
        this.alarm = 0;                 // how sure the guards are: 1 = caught
        this.seen = false; this.spotted = false;
        const a = Math.atan2(this.exit.x - this.start.x, this.exit.z - this.start.z);
        this.body.place(this.start.x, 0, this.start.z, a);
        this.camera.theta = Math.round(a / HALF_PI) * HALF_PI + PI;      // looking the way that has to be walked
        this.crouched = false;
    }

    hud() {
        const got = this.gems.filter((g) => g.got).length;
        return {
            stats: [['Time', AGShell.clock(this.time)]],
            gems: [got, this.gems.length],
            meter: { label: this.alarm > 0.02 ? 'They see you!' : this.crouched ? 'Hidden low' : 'Out of sight', value: this.alarm, color: this.alarm > 0.5 ? '#ff5c5c' : '#ffd24a' }
        };
    }

    // ── World ───────────────────────────────────────────────────────────────
    _char(x, z) {
        const col = Math.round(x / this.cell + (this.cols - 1) / 2), row = Math.round((this.rows - 1) / 2 - z / this.cell);
        return this.map[row] ? this.map[row][col] || '#' : '#';
    }

    _walls(x, z) {
        const c = this.cell, r = this.body.radius;
        const col = Math.round(x / c + (this.cols - 1) / 2), row = Math.round((this.rows - 1) / 2 - z / c);
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
            const ch = (this.map[row + i] || '')[col + j];
            if (ch !== '#' && ch !== 'c') continue;
            const p = this.at(col + j, row + i), h = ch === 'c' ? 46 : c / 2;
            const nx = constrain(x, p.x - h, p.x + h), nz = constrain(z, p.z - h, p.z + h);
            const dx = x - nx, dz = z - nz, d = Math.hypot(dx, dz);
            if (d >= r) continue;
            if (d > 0.001) { x = nx + dx / d * r; z = nz + dz / d * r; }
            else if (Math.abs(x - p.x) > Math.abs(z - p.z)) x = p.x + Math.sign(x - p.x) * (h + r); else z = p.z + Math.sign(z - p.z) * (h + r);
        }
        return { x, z };
    }

    /** How far a look goes from (x, z) towards `a`. `low`: crates stop it too. */
    _ray(x, z, a, far, low) {
        const dx = Math.sin(a), dz = Math.cos(a);
        for (let d = 20; d < far; d += 15) {
            const px = x + dx * d, pz = z + dz * d, ch = this._char(px, pz);
            if (ch === '#') return d;
            if (low && ch === 'c') {
                const c = this.cell, qx = px / c + (this.cols - 1) / 2, qz = (this.rows - 1) / 2 - pz / c;
                if (Math.abs(qx - Math.round(qx)) * c < 46 && Math.abs(qz - Math.round(qz)) * c < 46) return d;
            }
        }
        return far;
    }

    _path(from, to) {                   // shortest way on the grid
        const key = (p) => `${p[0]},${p[1]}`;
        const cell = (p) => [Math.round(p.x / this.cell + (this.cols - 1) / 2), Math.round((this.rows - 1) / 2 - p.z / this.cell)];
        const a = cell(from), b = cell(to), back = { [key(a)]: null }, queue = [a];
        while (queue.length) {
            const p = queue.shift();
            if (key(p) === key(b)) {
                const out = [];
                for (let q = p; q && back[key(q)] !== null; q = back[key(q)]) out.unshift(q);
                return out;
            }
            [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([i, j]) => {
                const n = [p[0] + i, p[1] + j], ch = (this.map[n[1]] || '')[n[0]];
                if (!ch || ch === '#' || ch === 'c' || key(n) in back) return;
                back[key(n)] = p; queue.push(n);
            });
        }
        return [];
    }

    // ── Frame ───────────────────────────────────────────────────────────────
    update(dt) {
        super.update(dt);
        const input = this.input, body = this.body, p = body.pos;
        if (input.tap('KeyC', 'Space')) { this.crouched = !this.crouched; this.sound('step'); }
        const run = input.getRun() && body.pace > 100;
        if (run) this.crouched = false;
        body.update(dt, this.heading(), this._world, { sprint: input.getRun(), slow: this.crouched ? 0.55 : 1 });
        body.animate(dt, { crouch: this.crouched ? 1 : 0 });
        this.gems.forEach((g) => { if (!g.got && Math.hypot(g.x - p.x, g.z - p.z) < 60) { g.got = true; this.gotGem(g.x, -40, g.z); } });

        // Running can be heard: a ring on the floor shows how far.
        this._noise = Math.max(0, (this._noise || 0) - dt * 2);
        if (run && (this._beat = (this._beat || 0) - dt) < 0) { this._beat = 0.34; this._noise = 1; this._heard(p); }

        let sure = 0;
        this.guards.forEach((g) => { sure = Math.max(sure, this._guard(g, dt)); });
        if (sure > 0) {
            if (!this.seen) { this.sound('alert'); this.seen = true; }
            this.alarm += sure * dt;
        } else { this.alarm = Math.max(0, this.alarm - dt * 0.4); if (!this.alarm) this.seen = false; }
        if (this.alarm > 0.35) this.spotted = true;
        if (this.alarm >= 1 || this.guards.some((g) => Math.hypot(g.x - p.x, g.z - p.z) < 48)) { this._caught(); return; }
        if (Math.hypot(p.x - this.exit.x, p.z - this.exit.z) < 60) this._win();
        this._look();
    }

    idle(dt) {
        this.body.vx = this.body.vz = 0;
        this.body.emote = this.over && !this.lost ? 'CELEBRATE' : null;
        this.body.animate(dt);
        if (!this.over) this.guards.forEach((g) => this._guard(g, dt));
        this._look();
    }

    _look() { this.camera.update(createVector(this.body.pos.x, 40, this.body.pos.z), this.input.getMouseDelta()); }

    _heard(p) {
        this.guards.forEach((g) => {
            if (Math.hypot(g.x - p.x, g.z - p.z) > 380) return;
            if (g.state === 'patrol') this.sound('tick');
            g.state = 'search'; g.path = this._path(g, p); g.wait = 0.5;
        });
    }

    /** Moves a guard; returns how fast it is recognising the player (0 = can't see). */
    _guard(g, dt) {
        const p = this.body.pos, dx = p.x - g.x, dz = p.z - g.z, far = Math.hypot(dx, dz);
        let off = (Math.atan2(dx, dz) - g.facing) % TWO_PI;
        if (off > PI) off -= TWO_PI;
        if (off < -PI) off += TWO_PI;
        const sees = this.started && !this.over && far < this.sight && (Math.abs(off) < this.half || far < 90) && this._ray(g.x, g.z, g.facing + off, far, this.crouched) >= far;
        if (sees) {
            g.state = 'search';
            if ((g.think = (g.think || 0) - dt) < 0) { g.think = 0.35; g.path = this._path(g, p); }
            g.wait = 0;
            g.sees = 0.25;
        } else g.sees = Math.max(0, (g.sees || 0) - dt);

        let to = null;
        if (g.wait > 0) {                      // stopped: looking to both sides
            g.wait -= dt;
            g.facing += Math.sin(this.time * 3.2 + g.look) * 1.1 * dt;
        } else if (g.state === 'search') {
            if (g.path.length) to = this.at(...g.path[0]);
            else if (!g.looked) { g.looked = true; g.wait = 1.8; }
            else { g.looked = false; g.state = 'patrol'; g.path = this._path(g, this.at(...g.route[g.next])); }
        } else to = this.at(...(g.path.length ? g.path[0] : g.route[g.next]));
        g.moving = false;
        if (to) {
            const x = to.x - g.x, z = to.z - g.z, d = Math.hypot(x, z), step = (sees ? 215 : g.state === 'search' ? 165 : 105) * dt;
            let turn = (Math.atan2(x, z) - g.facing) % TWO_PI;
            if (turn > PI) turn -= TWO_PI;
            if (turn < -PI) turn += TWO_PI;
            g.facing += constrain(turn, -4.2 * dt, 4.2 * dt);
            if (d < step + 3) {
                if (g.path.length) g.path.shift(); else { g.next = (g.next + 1) % g.route.length; g.wait = 0.7; }
            } else if (Math.abs(turn) < 0.9) { g.x += x / d * step; g.z += z / d * step; g.steps += step; g.moving = true; }
        }
        return sees ? 0.9 + (1 - far / this.sight) * 2.4 : 0;
    }

    _caught() {
        this.lost = true;
        this.sound('hit');
        this.fx.hit(20, 120);
        this.finish({ win: false, title: 'Caught!', text: 'Walk behind them, or crouch behind a crate.' });
    }

    _win() {
        this.lost = false;
        const got = this.gems.filter((g) => g.got).length;
        this.sound('victory');
        this.finish({
            goals: [['Reach the exit', true], ['Collect every gem', got >= this.gems.length], ['Never be noticed', !this.spotted]],
            score: { label: 'Time', value: this.time, best: 'low', time: true }
        });
    }

    // ── Drawing ─────────────────────────────────────────────────────────────
    draw() {
        background(10, 13, 24);
        this._drawBackdropGradient([10, 14, 30], [34, 44, 74]);
        this.applyShake();
        ambientLight(82, 92, 126);
        directionalLight(170, 192, 255, -0.5, 0.8, -0.3);
        const c = this.cell;
        this.block(0, 6, 0, this.cols * c + 5200, 20, this.rows * c + 5200, '#262d42', 4);
        AGDecor.draw(AGDecor.around('yard', { w: this.cols * c, d: this.rows * c, y: 6, gap: 260, count: 56, shade: 0.62, near: ['Barrel_1', 'Pallet_1', 'Crate_1', 'Tires_1', 'Barrier_1'], far: ['Container_1', 'Tank_1', 'Container_1', 'StreetLamp_1', 'Pine_1', 'Car_1', 'Bldg_1'] }));
        this.block(0, 2, 0, this.cols * c, 20, this.rows * c, '#353d56', 4);
        this.map.forEach((line, row) => [...line].forEach((ch, col) => {        // tiles, to judge distances
            if (ch === '#' || (row + col) % 2) return;
            const p = this.at(col, row);
            this.block(p.x, 0, p.z, c, 8, c, '#404966', 1);
        }));
        this.walls.forEach((w) => { this.block(w.x, -120, w.z, w.w, 120, c, '#232a3f', 5); this.block(w.x, -126, w.z, w.w, 7, c, '#4a567c', 3); });
        this.crates.forEach((p) => { this.block(p.x, -78, p.z, 92, 78, 92, '#8d6a48', 5); this.block(p.x, -82, p.z, 98, 10, 98, '#a9825a', 4); });
        this.gems.forEach((g) => { if (!g.got) this.drawGem(g.x, 0, g.z); });
        this.ring(this.exit.x, 0, this.exit.z, 54 + Math.sin(millis() / 250) * 3, '#6ee7a8');
        this.block(this.exit.x, -4, this.exit.z, 60, 4, 60, '#6ee7a8', 2);
        if (this._noise > 0) this.ring(this.body.pos.x, 0, this.body.pos.z, 380 * (1 - this._noise * 0.6), '#7d8bb5', 4);
        this.guards.forEach((g) => this._drawGuard(g));
        this.guide(this.body.pos, this.exit, 0, '#6ee7a8');
        this.body.draw();
        this.fx.draw();
    }

    _drawGuard(g) {
        const hot = g.sees > 0, near = g.state === 'search', color = hot ? '#ff5c5c' : near ? '#ff9d5c' : '#ffd24a';
        push();
        translate(g.x, 0, g.z); rotateY(g.facing);
        Mannequin.draw(Mannequin.pose(g.moving ? (hot ? 'run' : 'walk') : g.wait > 0 ? 'look' : 'stand', millis() / 1000 + g.look, g.steps / (hot ? 235 : 138)),
            { skin: '#e2b48c', top: hot ? '#b83240' : '#33415f', legs: '#1d2436', shoes: '#0f1320', build: 0.75, hat: { type: 'cap', color: '#1d2436', secondaryColor: '#ffd24a' }, face: { ...CONFIG.factory.face, style: hot ? 'angry' : 'Geometric' } });
        pop();
        if (near) this.fx.bits.length < 60 && !hot && g.wait <= 0 && Math.random() < 0.03 && this.fx.pop('?', g.x, -190, g.z);
        // What it can see, cut by the walls.
        noStroke();
        fill(color); emissiveMaterial(red(color), green(color), blue(color), 80);
        fill(red(color), green(color), blue(color), hot ? 105 : 62);
        const n = 16;
        beginShape(TRIANGLES);
        let px, pz;
        for (let i = 0; i <= n; i++) {
            const a = g.facing - this.half + this.half * 2 * i / n, d = this._ray(g.x, g.z, a, this.sight, this.crouched);
            const x = g.x + Math.sin(a) * d, z = g.z + Math.cos(a) * d;
            if (i) { vertex(g.x, -2.5, g.z); vertex(px, -2.5, pz); vertex(x, -2.5, z); }
            px = x; pz = z;
        }
        endShape();
    }
}

if (typeof window !== 'undefined') {
    window.StealthGame = StealthGame;
    if (typeof GameRegistry !== 'undefined') GameRegistry.setFactory('STEALTH', () => new StealthGame());
}
