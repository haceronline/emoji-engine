// src/games/neon_drift/DriftGame.js
// Drift: three laps through the checkpoints of the track, in order. The car keeps going where it was
// going (`vel`) while the nose points elsewhere: that is a slide. Sliding scores
// and fills the boost.

const DRIFT_SCALE = 1.9;                   // streets are wide: the car covers this much ground per unit of speed

class DriftGame extends Game {
    constructor() {
        super();
        this.camera.radius = 560;
        this.camera.phi = 1.95;            // a little above, looking down at the car
        this._zeroMouse = createVector(0, 0);
        this.character = new Car(CONFIG);  // 'character' for the studios
        this.environment = new Environment('DRIFT');
        this.carColliderRadius = 44;
        this.camera.floor = 0;
        this.backdrop = { theme: 'city' };
        this.objectiveCaptureRadius = 300;
        this.objectiveStatus = { total: 0, completed: 0, done: false };
        this.vel = { x: 0, z: 0 };
        this.speed = 0;
        this.maxSpeed = 430;
        this.boostSpeed = 680;
        this.marks = [];
        this._flying = [];
        this.course = [];
    }

    init() { super.init(); this.restart(); }

    recordId() { return `DRIFT/${(typeof MapService !== 'undefined' && MapService.activeMapId && MapService.activeMapId('DRIFT')) || 'mine'}`; }

    restart() {
        this._tidy();
        const goals = this.environment.getObjectives(), n = goals.length;
        this.resetFromMap();
        // The checkpoints go around the track, starting where the car is.
        const c = goals.reduce((m, o) => ({ x: m.x + o.pos.x / n, z: m.z + o.pos.z / n }), { x: 0, z: 0 }), p = this.character.position;
        const from = Math.atan2(p.x - c.x, p.z - c.z), turn = (o) => (Math.atan2(o.pos.x - c.x, o.pos.z - c.z) - from + TWO_PI * 2 + 0.01) % TWO_PI;
        this.course = goals.slice().sort((a, b) => turn(a) - turn(b));
        this.laps = n > 2 ? 3 : 1;
        this.objectiveStatus = { total: n * this.laps, completed: 0, done: false };
        this._signal();
        if (n) this._face(this.course[0].pos);
        this.lapTimes = [];
        this.par = this._par();
        this._grid();
    }

    // ── The others ──────────────────────────────────────────────────────────
    // The racing line goes through every checkpoint; three emojis drive along it.
    _grid() {
        this.rivals = []; this.pads = []; this.line = null; this.place = 1; this._at = 0; this.lapsRun = 0;
        const env = this.environment, c = this.course;
        if (c.length < 3) return;
        if (this._lineFor !== env.obstacles) {
            this._lineFor = env.obstacles; this._line = null;
            let pts = [];
            for (let i = 0; i < c.length; i++) {
                const a = c[i].pos, b = c[(i + 1) % c.length].pos, way = AGPilot.route(env, a, b, 105) || AGPilot.route(env, a, b, 60);
                if (!way) { pts = null; break; }
                pts.push(a, ...way.slice(0, -1));
            }
            if (pts) {
                for (let k = 0; k < 5; k++) pts = pts.map((p, i) => { const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length], q = { x: (a.x + p.x * 2 + b.x) / 4, z: (a.z + p.z * 2 + b.z) / 4 }, f = env.resolveCircleBlocksXZ(q.x, q.z, 92); return { x: f.x, z: f.z }; });
                const out = []; let rest = 0;
                pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], d = Math.hypot(q.x - p.x, q.z - p.z); while (rest < d) { out.push({ x: p.x + (q.x - p.x) * rest / d, z: p.z + (q.z - p.z) * rest / d }); rest += 60; } rest -= d; });
                out.forEach((p, i) => { const a = out[(i + out.length - 4) % out.length], b = out[(i + 4) % out.length], u = Math.atan2(p.x - a.x, p.z - a.z), v = Math.atan2(b.x - p.x, b.z - p.z); p.bend = Math.abs(Math.atan2(Math.sin(v - u), Math.cos(v - u))); });
                this._line = out;
            }
        }
        const line = this.line = this._line;
        if (!line) return;
        const p = this.character.position, near = this._nearest(p, 0, line.length);
        this._at = this._from = near;
        const ends = this._nearest(c[c.length - 1].pos, 0, line.length);
        this.goalAt = (this.laps - 1) * line.length + ((ends - near + line.length) % line.length);
        const pace = this.goalAt * 60 / this.par;          // the one in front finishes about on par
        this.rivals = [['Cool', 1, 0], ['Alien', 0.93, 1], ['Robot', 0.86, 3]].map(([face, k, shade], i) => ({ face, shade, pace: pace * k, s: 3 + i * 3.4, v: 0, side: i % 2 ? -78 : 78, x: 0, z: 0, a: 0, push: 0 }));
        this.rivals.forEach((r) => this._drive(r, 0));
        // Boost pads on the straights
        let last = -40;
        line.forEach((q, i) => { const run = Array.from({ length: 9 }, (_, k) => line[(i + k) % line.length].bend); if (i - last > 34 && Math.max(...run) < 0.12 && this.pads.length < 5) { last = i; const n = line[(i + 1) % line.length]; this.pads.push({ x: q.x, z: q.z, a: Math.atan2(n.x - q.x, n.z - q.z), wait: 0 }); } });
    }

    _nearest(p, from, span) {
        const line = this.line, n = line.length;
        let best = 0, far = 1e12;
        for (let k = 0; k < span; k++) { const i = (((from + k) % n) + n) % n, d = (line[i].x - p.x) ** 2 + (line[i].z - p.z) ** 2; if (d < far) { far = d; best = i; } }
        return best;
    }

    _drive(r, dt) {
        const line = this.line, n = line.length, at = r.s + this._from, i = Math.floor(at), k = at - i, a = line[i % n], b = line[(i + 1) % n], c = line[(i + 5) % n];
        const x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k, to = Math.atan2(c.x - x, c.z - z);
        const mine = this._run(), gap = r.s - mine, top = r.pace * (1 - Math.min(0.42, line[(i + 5) % n].bend * 0.75)) * 1.14 * (gap > 14 ? 0.88 : gap < -14 ? 1.1 : 1);
        r.v += (top - r.v) * (1 - Math.exp(-(top < r.v ? 4 : 1.1) * dt));
        r.s += r.v / 60 * dt;
        const side = r.side + r.push, free = this.environment.resolveCircleBlocksXZ(x + Math.cos(to) * side, z - Math.sin(to) * side, 70);
        r.push *= Math.exp(-2 * dt);
        const e = dt ? 1 - Math.exp(-12 * dt) : 1;
        r.x += (free.x - r.x) * e; r.z += (free.z - r.z) * e;
        let d = (to - r.a) % TWO_PI;
        if (d > PI) d -= TWO_PI;
        if (d < -PI) d += TWO_PI;
        r.a += d * (dt ? 1 - Math.exp(-9 * dt) : 1); r.lean = d;
    }

    /** How much of the race the player has done, in points of the line. */
    _run() { return this.lapsRun * this.line.length + ((this._at - this._from + this.line.length) % this.line.length) - (this._behind ? this.line.length : 0); }

    _race(dt) {
        if (!this.line) return;
        const p = this.character.position, v = this.vel, n = this.line.length, was = (this._at - this._from + n) % n;
        this._at = this._nearest(p, this._at - 12, 30);
        const now = (this._at - this._from + n) % n;
        if (was > n * 0.8 && now < n * 0.2) { if (this._behind) this._behind = false; else this.lapsRun += 1; }
        if (was < n * 0.2 && now > n * 0.8) { if (this.lapsRun) this.lapsRun -= 1; else this._behind = true; }
        this.rivals.forEach((r) => {
            this._drive(r, dt);
            const dx = p.x - r.x, dz = p.z - r.z, d = Math.hypot(dx, dz) || 1;
            if (d < 128) {                       // side by side: both give way
                const nx = dx / d, nz = dz / d, k = 128 - d, into = -(v.x * nx + v.z * nz);
                p.x += nx * k * 0.6; p.z += nz * k * 0.6;
                r.push -= (nx * Math.cos(r.a) - nz * Math.sin(r.a)) * k * 0.7;
                if (into > 40) { v.x += nx * into * 0.7; v.z += nz * into * 0.7; r.v *= 0.93; if (into > 120) { this.sound('hit'); this.fx.hit(8, 0); this.fx.burst((p.x + r.x) / 2, -50, (p.z + r.z) / 2, '#ffd24a', 7, 260, 6); } }
            }
        });
        const place = 1 + this.rivals.filter((r) => r.done || r.s > this._run()).length;
        this.rivals.forEach((r) => { if (r.s > this.goalAt) r.done = true; });
        if (place < this.place && this.time > 2) { this.fx.pop(['', '🥇', '🥈', '🥉'][place] || '', p.x, p.y - 150, p.z, true); this.sound('collect'); }
        this.place = place;
        this.pads.forEach((q) => {
            q.wait -= dt;
            if (q.wait > 0 || Math.hypot(q.x - p.x, q.z - p.z) > 105) return;
            q.wait = 1.2;
            const pace = Math.max(this.boostSpeed, Math.hypot(v.x, v.z)), a = this.character.rotation;
            v.x = Math.sin(a) * pace; v.z = Math.cos(a) * pace;
            this.boost = Math.min(1, this.boost + 0.35);
            this.sound('spring'); this.fx.shake = Math.max(this.fx.shake, 6); this.fx.burst(p.x, -30, p.z, '#ffd24a', 12, 320);
        });
    }

    _drawRace() {
        const t = millis() / 1000;
        (this.pads || []).forEach((q) => {
            const on = q.wait > 0 ? '#ffffff' : '#ffd24a';
            [0, 1, 2].forEach((i) => {
                push(); noStroke(); translate(q.x, -3, q.z); rotateY(q.a); translate(0, 0, (i - 1) * 62 + (t * 70) % 62 - 30); rotateX(-HALF_PI); fill(on); emissiveMaterial(on); scale(2.2);
                [-1, 1].forEach((s) => { push(); translate(s * 17, 0, 0); AGShapes.draw({ shape: 'prism', p: s < 0 ? [[17, 20], [-17, -8], [-17, -20], [17, 6]] : [[-17, 20], [-17, 6], [17, -20], [17, -8]], d: 3 }); pop(); }); pop();
            });
        });
        (this.rivals || []).forEach((r) => {
            const roll = Math.max(-0.12, Math.min(0.12, (r.lean || 0) * 0.3));
            this.prop('Car', r.x, 0, r.z, 112, r.a, r.shade, roll);
            this.prop(r.face, r.x, -102 - Math.abs(Math.sin(t * 7 + r.side)) * 4, r.z, 78, r.a, 0, roll * 2);
        });
    }

    _next() { const o = this.objectiveStatus; return o.completed < o.total ? this.course[o.completed % this.course.length] : null; }

    // Only the next checkpoint is lit.
    _signal() {
        const next = this._next();
        this.course.forEach((o) => { o.metadata.completed = false; o.metadata.locked = o !== next; });
    }

    _par() {
        const c = this.course, p = this.character.position;
        if (!c.length) return 0;
        const d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
        const lap = c.reduce((far, o, i) => far + d(o.pos, c[(i + 1) % c.length].pos), 0);
        return Math.ceil((d(p, c[0].pos) + lap * this.laps - d(c[c.length - 1].pos, c[0].pos)) * 1.35 / (this.maxSpeed * DRIFT_SCALE) + 4);
    }

    autopilot(dt) {
        const next = this._next(), car = this.character, p = car.position;
        if (!this._pilot || this._pilotFor !== this.environment.obstacles) { this._pilot = new AGPilot.Pilot(this.environment, 105, 1100); this._pilotFor = this.environment.obstacles; }
        if (!next) return true;
        const to = this._pilot.aim(p, next.pos, dt), pace = Math.hypot(this.vel.x, this.vel.z), far = Math.hypot(to.x - p.x, to.z - p.z);
        let d = (Math.atan2(to.x - p.x, to.z - p.z) - car.rotation) % TWO_PI;
        if (d > PI) d -= TWO_PI;
        if (d < -PI) d += TWO_PI;
        const top = Math.abs(d) > 0.5 ? 190 : 240 + far * 0.3;
        this.input.virtualMove = { x: Math.max(-1, Math.min(1, -d * 2.4)), y: pace > top + 60 ? -0.6 : pace > top ? 0 : 1, active: true };
        this.input.keys.Space = Math.abs(d) > 0.75 && pace > 230;
        return true;
    }

    resume() { this.over = false; this.freeRoam = true; }

    hud() {
        const o = this.objectiveStatus, stats = [];
        if (o.total && !this.freeRoam) {
            stats.push(['Time', AGShell.clock(this.time)]);
            if (this.rivals && this.rivals.length) stats.push(['Place', `${this.place} / ${this.rivals.length + 1}`]);
            if (this.laps > 1) stats.push(['Lap', `${Math.min(this.laps, 1 + Math.floor(o.completed / this.course.length))} / ${this.laps}`]);
        }
        stats.push(['Drift', String(Math.round(this.score + this.run * this.combo))]);
        return {
            stats, meter: { label: this.boosting ? 'Boost!' : 'Boost', value: this.boost, color: this.boosting ? '#ffd24a' : '' },
            note: this.run > 15 ? `${Math.round(this.run)} × ${this.combo}` : ''
        };
    }

    // ── Frame ───────────────────────────────────────────────────────────────
    update(dt = 1 / 60) {
        super.update(dt);
        const car = this.character, v = this.vel, input = this.input.getAxisInput();
        const brake = this.input.held('Space');

        // The nose turns with the wheel; a sliding tail helps it.
        const pace = Math.hypot(v.x, v.z);
        let fx = Math.sin(car.rotation), fz = Math.cos(car.rotation);
        let ahead = v.x * fx + v.z * fz;
        // (with the throttle on, it turns even stuck against a wall)
        const grip = Math.max(constrain(pace / 190, 0, 1), Math.abs(input.y) * 0.4) * (ahead < -10 ? -1 : 1);
        this.steer += (input.x - this.steer) * (1 - Math.exp(-12 * dt));
        car.rotation -= this.steer * (brake ? 4 : 3.05) * grip * (1 - 0.25 * constrain(pace / this.boostSpeed, 0, 1)) * dt;
        fx = Math.sin(car.rotation); fz = Math.cos(car.rotation);

        // Speed split along the nose and sideways.
        ahead = v.x * fx + v.z * fz;
        let sx = v.x - fx * ahead, sz = v.z - fz * ahead;
        const side = Math.hypot(sx, sz);
        this.sliding = side > 70 && pace > 150;

        this.boosting = this.input.getRun() && this.boost > 0 && input.y >= 0 && this.started;
        const top = this.boosting ? this.boostSpeed : this.maxSpeed;
        if (this.boosting) { this.boost = Math.max(0, this.boost - dt / 2.2); ahead += 1000 * dt; this._flame(); }
        else if (input.y > 0) ahead += input.y * 560 * dt * (ahead < 0 ? 2 : 1);
        else if (input.y < 0) ahead += input.y * (ahead > 0 ? 900 : 420) * dt;
        else ahead -= Math.sign(ahead) * Math.min(Math.abs(ahead), 200 * dt);
        if (brake) ahead -= Math.sign(ahead) * Math.min(Math.abs(ahead), 150 * dt);
        if (ahead > top) ahead += (top - ahead) * (1 - Math.exp(-2.2 * dt));
        ahead = Math.max(-170, ahead);

        // Tyres pull the slide back into the direction of the nose.
        const hold = Math.exp(-(brake ? 1.1 : this.sliding ? 2.7 : 8) * dt);
        if (input.y > 0 && !brake) ahead += side * (1 - hold) * 0.55;
        sx *= hold; sz *= hold;
        v.x = fx * ahead + sx; v.z = fz * ahead + sz;

        this._move(dt);
        this._fly(dt);
        this.speed = car.speed = ahead;
        car.setState(pace < 20 ? 'IDLE' : pace < 250 ? 'WALK' : 'RUN');
        car.lean = this.steer * constrain(pace / 400, 0, 1);
        car.wheelTurn = this.steer;
        car.update(dt);

        this._scoreSlide(dt, side, pace);
        this._race(dt);
        this._checkpoints();
        if (this.input.tap('KeyK')) this.environment.toggleCollisionDebug();
        if (typeof AGAudio !== 'undefined') {
            if (!this._engineStarted) { AGAudio.startEngine(); this._engineStarted = true; }
            AGAudio.setEngine(Math.min(1, pace / this.maxSpeed * (this.boosting ? 1.2 : 0.9)));
        }
        this._chase(dt);
    }

    idle(dt) {
        const car = this.character;
        this.vel.x *= 0.96; this.vel.z *= 0.96;
        this._move(dt);
        car.speed = Math.hypot(this.vel.x, this.vel.z);
        car.setState('IDLE');
        car.update(dt);
        if (this._engineStarted && typeof AGAudio !== 'undefined') AGAudio.setEngine(0);
        this._chase(dt);
    }

    _move(dt) {
        const car = this.character, v = this.vel, p = car.position, env = this.environment, r = this.carColliderRadius;
        // Two circles, nose and tail, moved in short steps.
        const fx = Math.sin(car.rotation) * 36, fz = Math.cos(car.rotation) * 36, steps = Math.max(1, Math.ceil(Math.hypot(v.x, v.z) * DRIFT_SCALE * dt / 16));
        let px = 0, pz = 0;
        this._smash();
        for (let i = 0; i < steps; i++) {
            p.x += v.x * DRIFT_SCALE * dt / steps; p.z += v.z * DRIFT_SCALE * dt / steps;
            for (let pass = 0; pass < 2; pass++) [1, -1].forEach((end) => {
                const x = p.x + fx * end, z = p.z + fz * end, free = env.resolveCircleBlocksXZ(x, z, r);
                if (!free.collided) return;
                p.x += free.x - x; p.z += free.z - z;
                px += free.x - x; pz += free.z - z;
            });
        }
        const push = Math.hypot(px, pz);
        p.y = -env.getHeightAt(p.x, p.z);
        if (push < 0.01) return;
        // Against a wall: lose what goes into it, keep what goes along it.
        const nx = px / push, nz = pz / push, into = -(v.x * nx + v.z * nz);
        if (into <= 0) return;
        v.x += nx * into * 1.25; v.z += nz * into * 1.25;
        if (into > 130 && this.started && !this.over) {
            this.sound('hit');
            this.fx.hit(Math.min(26, into / 14), 0);
            this.fx.burst(p.x - nx * 40, p.y - 24, p.z - nz * 40, '#ffb347', 8, 240, 6);
            this.run = 0; this.combo = 1; this._rest = 0;
        }
    }

    /** Small street things fly away instead of stopping the car. */
    _smash() {
        const p = this.character.position, v = this.vel, pace = Math.hypot(v.x, v.z), env = this.environment;
        if (pace < 60) return;
        for (let i = env._solids.length - 1; i >= 0; i--) {
            const o = env._solids[i], h = o.collision.aabb.halfExtents;
            if (Math.abs(o.pos.x - p.x) > h.x + 92 || Math.abs(o.pos.z - p.z) > h.z + 92) continue;
            if (Math.min(h.x, h.z) > 58 || Math.max(h.x, h.z) > 110 || String(o.assetId).startsWith('__') || /^(Tree|Pine|Birch|Palm|Tank)_/.test(o.assetId)) continue;
            env._solids.splice(i, 1);
            this._flying.push({ o, home: { ...o.pos }, turn: { ...o.rot }, vx: v.x * 1.7 + (Math.random() - 0.5) * 200, vy: -260 - pace * 0.7, vz: v.z * 1.7 + (Math.random() - 0.5) * 200, age: 0 });
            this.sound('hit');
            this.fx.hit(5, 0);
            this.fx.burst(o.pos.x, -40, o.pos.z, '#ffd9a0', 7, 260, 7);
            v.x *= 0.95; v.z *= 0.95;
        }
    }

    _fly(dt) {
        this._flying.forEach((f) => {
            if (f.age > 1.6) return;
            f.age += dt; f.vy += 1300 * dt;
            const p = f.o.pos;
            p.x += f.vx * dt; p.y = Math.min(0, p.y + f.vy * dt); p.z += f.vz * dt;
            f.o.rot.x += 6 * dt; f.o.rot.z = (f.o.rot.z || 0) + 4 * dt;
            if (f.age > 1.6) p.y = 9000;             // gone until the next round
        });
    }

    _tidy() {
        (this._flying || []).forEach((f) => { Object.assign(f.o.pos, f.home); f.o.rot = f.turn; this.environment._solids.push(f.o); });
        this._flying = [];
    }

    _scoreSlide(dt, side, pace) {
        const p = this.character.position;
        if (this.sliding) {
            this._rest = 0;
            this._slid += dt;
            this.run += Math.min(260, side) * pace * dt / 1100;
            this.combo = 1 + Math.min(4, Math.floor(this._slid / 1.1));
            this.boost = Math.min(1, this.boost + dt * 0.34);
            this._mark();
            if ((this._smoke = (this._smoke || 0) - dt) < 0) { this._smoke = 0.05; const b = this.character.rotation; this.fx.dust(p.x - Math.sin(b) * 62, p.y, p.z - Math.cos(b) * 62, 1, '#aeb4c8', 16); }
        } else if (this.run > 0 && (this._rest += dt) > 0.7) {
            const won = Math.round(this.run * this.combo);
            this.score += won;
            if (won > 60) { this.fx.pop(`+${won}`, p.x, p.y - 110, p.z, won > 400); this.sound('tick'); }
            this.run = 0; this.combo = 1; this._slid = 0;
        }
    }

    _mark() {
        const p = this.character.position, last = this._lastMark;
        if (last && Math.hypot(p.x - last.x, p.z - last.z) < 50) return;
        this._lastMark = { x: p.x, z: p.z };
        this.marks.push({ x: p.x, y: p.y, z: p.z, r: this.character.rotation });
        if (this.marks.length > 60) this.marks.shift();
    }

    _flame() {
        const p = this.character.position, r = this.character.rotation;
        this.fx.bits.length < 60 && this.fx.bits.push({ x: p.x - Math.sin(r) * 76, y: p.y - 30, z: p.z - Math.cos(r) * 76, vx: 0, vy: -20, vz: 0, life: 0.25, age: 0, size: 28, color: Math.random() < 0.5 ? '#ffd24a' : '#ff5c8a', g: 0 });
        this.fx.shake = Math.max(this.fx.shake, 2.5);
    }

    _checkpoints() {
        const p = this.character.position, o = this.objectiveStatus;
        const goal = this._next();
        if (!goal || this.freeRoam || Math.hypot(p.x - goal.pos.x, p.z - goal.pos.z) > this.objectiveCaptureRadius) return;
        o.completed += 1;
        this._signal();
        this.boost = Math.min(1, this.boost + 0.12);
        this.fx.burst(goal.pos.x, goal.pos.y - 50, goal.pos.z, '#6ee7a8', 14, 340);
        const lapDone = o.completed % this.course.length === 0;
        this.sound(lapDone ? 'objective' : 'collect');
        if (lapDone) {
            const lap = this.time - this.lapTimes.reduce((a, b) => a + b, 0);
            this.lapTimes.push(lap);
            if (o.completed < o.total) this.fx.pop(o.total - o.completed === this.course.length ? 'Last lap!' : `Lap ${this.lapTimes.length}: ${AGShell.clock(lap)}`, p.x, p.y - 130, p.z, true);
        }
        if (o.completed >= o.total) this._win();
    }

    _win() {
        const total = Math.round(this.score + this.run * this.combo);
        this.objectiveStatus.done = true;
        const raced = this.rivals && this.rivals.length, place = raced ? this.place : 0;
        this.sound('victory');
        this.finish({
            emoji: raced ? ['🥇', '🥈', '🥉', '🏁'][place - 1] : undefined,
            goals: [[this.laps > 1 ? 'Finish the race' : 'Pass every checkpoint', true], raced ? ['Win the race', place === 1] : [`Finish in ${this.par} seconds`, this.time <= this.par], ['Score 800 sliding', total >= 800]],
            score: { label: 'Time', value: this.time, best: 'low', time: true }, stats: [['Drift', total], ...(this.lapTimes.length > 1 ? [['Best lap', AGShell.clock(Math.min(...this.lapTimes))]] : [])]
        });
    }

    // The camera looks between where the nose points and where the car goes, so
    // a slide is seen from the side.
    _chase(dt) {
        const car = this.character, pace = Math.hypot(this.vel.x, this.vel.z);
        let want = car.rotation;
        if (pace > 120 && this.speed > 0) {
            let d = (Math.atan2(this.vel.x, this.vel.z) - car.rotation) % TWO_PI;
            if (d > PI) d -= TWO_PI;
            if (d < -PI) d += TWO_PI;
            want += d * 0.45;
        }
        let diff = (want + PI - this.camera.theta) % TWO_PI;
        if (diff > PI) diff -= TWO_PI;
        if (diff < -PI) diff += TWO_PI;
        this.camera.theta += diff * (1 - Math.exp(-5.5 * dt));
        const far = 640 + pace * 0.4 + (this.boosting ? 90 : 0);
        this.camera.radius += (far - this.camera.radius) * (1 - Math.exp(-3 * dt));
        this.camera.update(car.position, this._zeroMouse, this.environment._propObstacles);
    }

    // ── The map ─────────────────────────────────────────────────────────────
    updateMapData(mapData) {
        this._flying = [];
        this.environment.updateData(mapData);
        this.freeRoam = false;
        this.restart();
    }

    resetFromMap() {
        const spawn = this.environment.getSpawnPoint(), p = this.character.position;
        const x = spawn ? Number(spawn.pos.x) || 0 : 0, z = spawn ? Number(spawn.pos.z) || 0 : 0;
        p.set(x, -this.environment.getHeightAt(x, z), z);
        this._face(null);
        this.vel.x = this.vel.z = this.speed = this.steer = 0;
        this.score = this.run = this._slid = this._rest = 0;
        this.combo = 1;
        this.boost = 0.4;
        this.boosting = this.sliding = this.freeRoam = false;
        this.marks.length = 0;
    }

    _face(to) {
        const p = this.character.position;
        this.character.rotation = to ? Math.atan2(to.x - p.x, to.z - p.z) : 0;
        this.camera.theta = this.character.rotation + PI;
    }

    draw() {
        const mood = MapPresets.now('DRIFT').mood;
        this.backdrop.theme = (this.environment._ground || {}).around || 'city';
        background(...mood.low);
        this._drawBackdropGradient(mood.top, mood.low);
        this.applyShake();
        const p = this.character.position;
        ambientLight(...mood.shade);
        directionalLight(...mood.sun, -0.4, 0.8, -0.4);
        if (mood.neon && (typeof AGWorld === 'undefined' || AGWorld.lit)) {            // neon, where the machine can afford it
            pointLight(255, 70, 180, p.x - 330, -320, p.z);
            pointLight(70, 220, 255, p.x + 330, -320, p.z);
        }
        if (typeof AGWorld !== 'undefined') AGWorld.setFog(this.fogFar || mood.fog || 6000);
        this.clearView(p);
        this.environment.draw();
        this._drawRace();
        noStroke();
        this.marks.forEach((m, i) => {
            fill(12, 12, 20, 60 + i * 2);
            [-32, 32].forEach((off) => {
                push();
                translate(m.x + Math.cos(m.r) * off, m.y - 1.2, m.z - Math.sin(m.r) * off);
                rotateY(m.r); rotateX(HALF_PI);
                plane(15, 60);
                pop();
            });
        });
        if (typeof AGShell !== 'undefined' && !this.over) {
            const next = this._next();
            if (next) this.guide(p, next.pos, p.y, '#6ee7a8');
        }
        push();
        translate(p.x, p.y, p.z); scale(1.95); translate(-p.x, -p.y, -p.z);
        this.character.display();
        pop();
        this.fx.draw();
    }

    dispose() {
        if (typeof AGAudio !== 'undefined') AGAudio.stopEngine();
        this._engineStarted = false;
        super.dispose();
    }
}
