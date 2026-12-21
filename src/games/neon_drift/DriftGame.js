// src/games/neon_drift/DriftGame.js
// Drift: three laps through the checkpoints of the track, in order. The car keeps going where it was
// going (`vel`) while the nose points elsewhere: that is a slide. Sliding scores
// and fills the boost.

class DriftGame extends Game {
    constructor() {
        super();
        this.camera.radius = 560;
        this.camera.phi = 1.95;            // a little above, looking down at the car
        this._zeroMouse = createVector(0, 0);
        this.character = new Car(CONFIG);  // 'character' for the studios
        this.environment = new Environment('DRIFT');
        this.carColliderRadius = 42;
        this.objectiveCaptureRadius = 105;
        this.objectiveStatus = { total: 0, completed: 0, done: false };
        this.vel = { x: 0, z: 0 };
        this.speed = 0;
        this.maxSpeed = 430;
        this.boostSpeed = 680;
        this.marks = [];
        this.course = [];
    }

    init() { super.init(); this.restart(); }

    recordId() { return `DRIFT/${(typeof MapService !== 'undefined' && MapService.activeMapId && MapService.activeMapId('DRIFT')) || 'mine'}`; }

    restart() {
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
        return Math.ceil((d(p, c[0].pos) + lap * this.laps - d(c[c.length - 1].pos, c[0].pos)) * 2.8 / this.maxSpeed + 3);
    }

    resume() { this.over = false; this.freeRoam = true; }

    hud() {
        const o = this.objectiveStatus, stats = [];
        if (o.total && !this.freeRoam) {
            stats.push(['Time', AGShell.clock(this.time)]);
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
        this.speed = car.speed = ahead;
        car.setState(pace < 20 ? 'IDLE' : pace < 250 ? 'WALK' : 'RUN');
        car.lean = this.steer * constrain(pace / 400, 0, 1);
        car.wheelTurn = this.steer;
        car.update(dt);

        this._scoreSlide(dt, side, pace);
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
        const car = this.character, v = this.vel, p = car.position;
        const x = p.x + v.x * dt, z = p.z + v.z * dt;
        const free = this.environment.resolveCircleBlocksXZ(x, z, this.carColliderRadius);
        const px = free.x - x, pz = free.z - z, push = Math.hypot(px, pz);
        p.x = free.x; p.z = free.z;
        p.y = -this.environment.getHeightAt(p.x, p.z);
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

    _scoreSlide(dt, side, pace) {
        const p = this.character.position;
        if (this.sliding) {
            this._rest = 0;
            this._slid += dt;
            this.run += Math.min(260, side) * pace * dt / 1100;
            this.combo = 1 + Math.min(4, Math.floor(this._slid / 1.1));
            this.boost = Math.min(1, this.boost + dt * 0.34);
            this._mark();
            if ((this._smoke = (this._smoke || 0) - dt) < 0) { this._smoke = 0.05; const b = this.character.rotation; this.fx.dust(p.x - Math.sin(b) * 36, p.y, p.z - Math.cos(b) * 36, 1, '#aeb4c8', 16); }
        } else if (this.run > 0 && (this._rest += dt) > 0.7) {
            const won = Math.round(this.run * this.combo);
            this.score += won;
            if (won > 60) { this.fx.pop(`+${won}`, p.x, p.y - 110, p.z, won > 400); this.sound('tick'); }
            this.run = 0; this.combo = 1; this._slid = 0;
        }
    }

    _mark() {
        const p = this.character.position, last = this._lastMark;
        if (last && Math.hypot(p.x - last.x, p.z - last.z) < 26) return;
        this._lastMark = { x: p.x, z: p.z };
        this.marks.push({ x: p.x, y: p.y, z: p.z, r: this.character.rotation });
        if (this.marks.length > 44) this.marks.shift();
    }

    _flame() {
        const p = this.character.position, r = this.character.rotation;
        this.fx.bits.length < 60 && this.fx.bits.push({ x: p.x - Math.sin(r) * 44, y: p.y - 18, z: p.z - Math.cos(r) * 44, vx: 0, vy: -20, vz: 0, life: 0.25, age: 0, size: 17, color: Math.random() < 0.5 ? '#ffd24a' : '#ff5c8a', g: 0 });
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
        this.sound('victory');
        this.finish({
            goals: [[this.laps > 1 ? 'Finish the race' : 'Pass every checkpoint', true], [`Finish in ${this.par} seconds`, this.time <= this.par], ['Score 800 sliding', total >= 800]],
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
        const far = 500 + pace * 0.22 + (this.boosting ? 60 : 0);
        this.camera.radius += (far - this.camera.radius) * (1 - Math.exp(-3 * dt));
        this.camera.update(car.position, this._zeroMouse, this.environment._propObstacles);
    }

    // ── The map ─────────────────────────────────────────────────────────────
    updateMapData(mapData) {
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
        background(8, 9, 20);
        this._drawBackdropGradient([10, 8, 34], [128, 34, 118]);
        this.applyShake();
        const p = this.character.position;
        ambientLight(70, 72, 95);
        directionalLight(180, 200, 255, -0.4, 0.8, -0.4);
        pointLight(255, 70, 180, p.x - 200, -260, p.z);
        pointLight(70, 220, 255, p.x + 200, -260, p.z);
        this.environment.draw();
        noStroke();
        this.marks.forEach((m, i) => {
            fill(12, 12, 20, 60 + i * 2);
            [-19, 19].forEach((off) => {
                push();
                translate(m.x + Math.cos(m.r) * off, m.y - 1.2, m.z - Math.sin(m.r) * off);
                rotateY(m.r); rotateX(HALF_PI);
                plane(9, 30);
                pop();
            });
        });
        if (typeof AGShell !== 'undefined' && !this.over) {
            const next = this._next();
            if (next) this.guide(p, next.pos, p.y, '#6ee7a8');
        }
        this.character.display();
        this.fx.draw();
    }

    dispose() {
        if (typeof AGAudio !== 'undefined') AGAudio.stopEngine();
        this._engineStarted = false;
        super.dispose();
    }
}
