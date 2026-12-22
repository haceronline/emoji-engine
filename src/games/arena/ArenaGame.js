// src/games/arena/ArenaGame.js
// Arena: a ring over the void. Dash into them and they fly; whoever leaves the
// ring is out, you too. Each wave brings more, and other kinds.

const ARENA_KINDS = {
    //        speed  weight  size  look
    chaser:  { speed: 150, weight: 1, size: 0.95, top: '#e0525f', legs: '#7c2430', hat: 'none', face: 'angry' },
    fast:    { speed: 125, weight: 0.8, size: 0.82, top: '#ffb347', legs: '#8a5a1c', hat: 'beanie', face: 'cool', lunge: true },
    brute:   { speed: 95, weight: 2.3, size: 1.35, top: '#7a5ad0', legs: '#3b2a75', hat: 'none', face: 'angry', build: 1 },
    thrower: { speed: 110, weight: 0.9, size: 0.95, top: '#4fb3a5', legs: '#1f5a55', hat: 'wizard', face: 'wow', throws: true }
};

class ArenaGame extends Game {
    constructor() {
        super();
        this.backdrop = { theme: 'desert', ground: 500 };
        this.environment = null;
        this.character = new Character(CONFIG);
        this.body = new Body(this.character, { speed: 330, sprint: 330, accel: 13, radius: 30 });
        this.playerPosition = this.body.pos;
        this.R = 640;
        this._world = { floor: (x, z) => (Math.hypot(x, z) < this.R + 14 ? 0 : null) };
        this.camera.radius = 900;
        this.camera.phi = 2.36;
    }

    restart() {
        this.body.place(0, 0, 0, 0);
        this.camera.theta = PI;
        this.enemies = []; this.shots = []; this.drops = [];
        this.wave = 0; this.kos = 0; this.hearts = 3; this.safe = 0;
        this.dash = 0; this.cool = 0; this.mega = 0; this.pause = 0.6; this.combo = 0; this._comboT = 0; this.stop = 0;
    }

    hud() {
        return {
            stats: [['Waves', String(Math.max(1, this.wave))], ['Knocked out', String(this.kos)]], hearts: [this.hearts, 3],
            meter: { label: this.mega > 0 ? 'Mega dash' : 'Dash', value: this.mega > 0 ? this.mega / 7 : 1 - this.cool / 0.5, color: this.mega > 0 ? '#ffd24a' : '' }
        };
    }

    // ── Waves ───────────────────────────────────────────────────────────────
    _nextWave() {
        this.wave += 1;
        const w = this.wave, list = [];
        const add = (kind, n) => { for (let i = 0; i < n; i++) list.push(kind); };
        add('chaser', Math.min(6, 1 + w));
        if (w >= 2) add('fast', Math.min(4, Math.floor(w / 2)));
        if (w >= 3) add('thrower', Math.min(3, Math.floor((w - 1) / 2)));
        if (w >= 4) add('brute', Math.min(3, Math.floor((w - 2) / 2)));
        const turn = Math.random() * 6;
        list.slice(0, 11).forEach((kind, i, all) => {
            const a = turn + i / all.length * TWO_PI, r = this.R * 0.72;
            this.enemies.push({ kind, ...ARENA_KINDS[kind], x: Math.cos(a) * r, z: Math.sin(a) * r, y: -520 - i * 60, vx: 0, vz: 0, vy: 0, facing: 0, steps: 0, state: 'drop', t: Math.random() * 2, hit: 0 });
        });
        this.sound('objective');
        this.fx.pop(`Wave ${w}`, this.body.pos.x, -230, this.body.pos.z, true);
        if (w > 1) this._drop(w % 3 === 0 ? 'mega' : this.hearts < 3 ? 'heart' : 'gem');
    }

    _drop(kind) { const a = Math.random() * TWO_PI, r = Math.random() * this.R * 0.55; this.drops.push({ kind, x: Math.cos(a) * r, z: Math.sin(a) * r }); }

    // ── Frame ───────────────────────────────────────────────────────────────
    update(dt) {
        super.update(dt);
        if (this.stop > 0) { this.stop -= dt; this._look(); return; }      // a blink on every hit
        const body = this.body, p = body.pos, want = this.heading();
        this.safe -= dt; this.cool = Math.max(0, this.cool - dt); this.mega = Math.max(0, this.mega - dt);
        if ((this._comboT -= dt) < 0) this.combo = 0;

        if (this.input.tap('Space', 'ShiftLeft')) this._want = 0.16;
        this._want = (this._want || 0) - dt;
        if (this._want > 0 && this.cool <= 0 && body.grounded) {
            const a = want.amount > 0.1 ? this._aim(Math.atan2(want.x, want.z)) : this._aim(body.facing);
            this.dash = 0.2; this.cool = 0.5; this._want = 0;
            this.dir = [Math.sin(a), Math.cos(a)];
            body.facing = a;
            this.sound('dash');
            this.fx.dust(p.x, 0, p.z, 5);
        }
        if (this.dash > 0) {
            this.dash -= dt;
            const v = this.mega > 0 ? 1500 : 1250;
            body.vx = this.dir[0] * v; body.vz = this.dir[1] * v;
            // The dash never throws you out by itself: it brakes at the edge.
            if (Math.hypot(p.x + body.vx * 0.06, p.z + body.vz * 0.06) > this.R - 12) { this.dash = 0; body.vx *= 0.1; body.vz *= 0.1; }
            if (this.dash <= 0) { body.vx *= 0.3; body.vz *= 0.3; }
            p.x += body.vx * dt; p.z += body.vz * dt;
            body.steps += 1250 * dt;
        } else body.update(dt, want, this._world);
        body.animate(dt, { act: this.dash > 0 ? 'push' : null });

        this._enemies(dt);
        this._shots(dt);
        this.drops = this.drops.filter((d) => {
            if (Math.hypot(d.x - p.x, d.z - p.z) > 62) return true;
            if (d.kind === 'gem') this.gotGem(d.x, -40, d.z);
            else { this.sound('collect'); this.fx.burst(d.x, -50, d.z, '#ff7d9a', 12); if (d.kind === 'heart') this.hearts = Math.min(3, this.hearts + 1); else this.mega = 7; this.fx.pop(d.kind === 'heart' ? '+1 ❤️' : 'Mega dash!', p.x, -210, p.z, true); }
            return false;
        });
        if (p.y > 460) {
            this._hurt(true);
            if (!this.over) { body.place(0, 0, 0, 0); this.safe = 2; }
        }
        if (!this.enemies.length && !this.over) { this.pause -= dt; if (this.pause <= 0) { this._nextWave(); this.pause = 1.1; } }
        this._look();
    }

    // A little help: the dash bends towards an enemy who is almost in line.
    _aim(a) {
        let best = a, less = 0.5;
        this.enemies.forEach((e) => {
            const dx = e.x - this.body.pos.x, dz = e.z - this.body.pos.z;
            if (Math.hypot(dx, dz) > 380 || e.state !== 'walk') return;
            let d = (Math.atan2(dx, dz) - a) % TWO_PI;
            if (d > PI) d -= TWO_PI;
            if (d < -PI) d += TWO_PI;
            if (Math.abs(d) < less) { less = Math.abs(d); best = a + d; }
        });
        return best;
    }

    _enemies(dt) {
        const p = this.body.pos;
        this.enemies.forEach((e) => {
            e.t += dt; e.hit -= dt;
            const dx = p.x - e.x, dz = p.z - e.z, far = Math.hypot(dx, dz) || 1;
            if (e.state === 'drop') {
                e.vy += 1700 * dt; e.y += e.vy * dt;
                if (e.y >= 0) { e.y = 0; e.vy = 0; e.state = 'walk'; e.t = Math.random(); this.fx.dust(e.x, 0, e.z, 5); }
                return;
            }
            const v = Math.hypot(e.vx, e.vz), fly = e.state === 'fly';
            if (fly) { const k = Math.exp(-1.9 * dt); e.vx *= k; e.vz *= k; if (v < 130) e.state = 'walk'; }
            else if (e.state === 'walk') {
                let sx = dx / far, sz = dz / far, speed = e.speed * (1 + Math.min(0.5, this.wave * 0.03));
                if (e.throws && far < 330) { sx = -sx; sz = -sz; if (Math.hypot(e.x + sx * 60, e.z + sz * 60) > this.R - 60) speed = 0; }
                if (e.throws && far >= 330 && far < 560) speed = 0;
                // Keep apart from the others, so they surround instead of queueing.
                this.enemies.forEach((o) => { const ox = e.x - o.x, oz = e.z - o.z, d = Math.hypot(ox, oz); if (o !== e && d < 95 && d > 0) { sx += ox / d * 0.7; sz += oz / d * 0.7; } });
                const k = 1 - Math.exp(-6 * dt);
                e.vx += (sx * speed - e.vx) * k; e.vz += (sz * speed - e.vz) * k;
                e.facing = Math.atan2(dx, dz);
                if (e.lunge && far < 330 && e.t > 1.7) { e.state = 'ready'; e.t = 0; }
                if (e.throws && e.t > 2.4 && far < 760) { e.t = 0; e.arm = 0.4; this.shots.push({ x: e.x, z: e.z, vx: dx / far * 330, vz: dz / far * 330, life: 4, from: e }); this.sound('swing'); }
                e.arm = Math.max(0, (e.arm || 0) - dt);
            } else if (e.state === 'ready') {            // a moment of warning
                e.vx = e.vz = 0;
                if (e.t < 0.35) e.facing = Math.atan2(dx, dz);
                if (e.t > 0.6) { e.state = 'lunge'; e.t = 0; e.vx = Math.sin(e.facing) * 820; e.vz = Math.cos(e.facing) * 820; this.sound('dash'); }
            } else if (e.state === 'lunge' && e.t > 0.4) { e.state = 'walk'; e.t = 0; e.vx *= 0.2; e.vz *= 0.2; }
            e.x += e.vx * dt; e.z += e.vz * dt;
            if (!fly) e.steps += v * dt;

            if (Math.hypot(e.x, e.z) > this.R + 10 && e.state !== 'out') {
                if (fly || e.state === 'lunge') { e.state = 'out'; e.vy = -120; this._ko(e); }
                else { const r = Math.hypot(e.x, e.z); e.x *= this.R / r; e.z *= this.R / r; }
            }
            if (e.state === 'out') { e.vy += 1500 * dt; e.y += e.vy * dt; return; }

            // Someone flying knocks down whoever is behind.
            if (fly && v > 300) this.enemies.forEach((o) => {
                if (o === e || o.hit > 0 || (o.state !== 'walk' && o.state !== 'ready')) return;
                const ox = o.x - e.x, oz = o.z - e.z, d = Math.hypot(ox, oz);
                if (d < 74) { o.state = 'fly'; o.hit = 0.3; o.vx = ox / d * v * 0.85 / o.weight; o.vz = oz / d * v * 0.85 / o.weight; e.vx *= 0.5; e.vz *= 0.5; this.sound('hit'); }
            });

            const reach = 30 + 32 * e.size;
            if (far < reach + (this.dash > 0 ? 22 : 0) && p.y > -60 && p.y < 60) {
                if (this.dash > 0 && e.hit <= 0) this._strike(e);
                else if (this.dash <= 0 && e.state !== 'fly' && this.safe <= 0 && e.hit <= 0) {
                    const push = e.state === 'lunge' ? 900 : 560;
                    this.body.vx = -(-dx / far) * push; this.body.vz = dz / far * push;
                    this._hurt(false);
                    e.vx = -dx / far * 200; e.vz = -dz / far * 200;
                }
            }
        });
        this.enemies = this.enemies.filter((e) => e.y < 900);
    }

    _strike(e) {
        const power = (this.mega > 0 ? 1900 : 1150) / e.weight;
        e.state = 'fly'; e.hit = 0.35;
        e.vx = this.dir[0] * power; e.vz = this.dir[1] * power;
        this.cool = Math.min(this.cool, 0.18);          // a hit gives the next dash sooner
        this.safe = Math.max(this.safe, 0.3);
        this.stop = 0.05;
        this.sound('hit');
        this.fx.hit(12, 0);
        this.fx.burst(e.x, -80, e.z, e.top, 10, 320);
    }

    _ko(e) {
        this.kos += 1; this.combo += 1; this._comboT = 1.6;
        this.sound('collect');
        this.fx.burst(e.x, -40, e.z, '#ffffff', 14, 360);
        this.fx.pop(this.combo > 1 ? `${this.combo} at once!` : 'Out!', e.x * 0.9, -120, e.z * 0.9, this.combo > 1);
        if (this.combo === 3) this._drop('gem');
    }

    _shots(dt) {
        const p = this.body.pos;
        this.shots = this.shots.filter((s) => {
            s.x += s.vx * dt; s.z += s.vz * dt; s.life -= dt;
            if (s.back) {
                const e = this.enemies.find((o) => o.state === 'walk' && Math.hypot(o.x - s.x, o.z - s.z) < 70);
                if (e) { this.dir = [s.vx / 900, s.vz / 900]; this._strike(e); return false; }
            } else if (Math.hypot(s.x - p.x, s.z - p.z) < 52) {
                if (this.dash > 0) { s.back = true; s.vx *= -2.7; s.vz *= -2.7; s.life = 2; this.sound('swing'); this.fx.pop('Returned!', p.x, -200, p.z); return true; }
                if (this.safe <= 0) { this._hurt(false); return false; }
            }
            return s.life > 0;
        });
    }

    _hurt(fell) {
        if (this.over) return;
        this.hearts -= 1; this.safe = 1.3;
        this.sound(fell ? 'deny' : 'hit');
        this.fx.hit(20, 110);
        if (this.hearts > 0) return;
        const w = this.wave;
        this.finish({
            win: w >= 3, title: w >= 3 ? 'Good fight' : 'Try again',
            goals: [['Reach wave 3', w >= 3], ['Reach wave 6', w >= 6], ['Reach wave 10', w >= 10]],
            score: { label: 'Knocked out', value: this.kos, best: 'high' }, stats: [['Waves', w]]
        });
    }

    idle(dt) {
        const b = this.body;
        if (this.over && b.pos.y < 900) b.update(dt, { x: 0, z: 0, amount: 0 }, this._world);
        b.animate(dt, { act: this.over ? (b.grounded ? 'sit' : 'fall') : null });
        this._look();
    }

    _look() { const p = this.body.pos; this.camera.update(createVector(p.x * 0.55, 60, p.z * 0.55), this.input.getMouseDelta()); }

    // ── Drawing ─────────────────────────────────────────────────────────────
    draw() {
        background(18, 10, 24);
        this._drawBackdropGradient([24, 14, 48], [150, 58, 84]);
        this.applyShake();
        ambientLight(100, 84, 112);
        directionalLight(255, 222, 200, -0.45, 0.85, -0.3);
        const disc = (r, y, h, c) => { push(); noStroke(); fill(c); ambientMaterial(c); translate(0, y + h / 2, 0); cylinder(r, h, 56, 1); pop(); };
        disc(this.R, 0, 40, '#4d4668'); disc(this.R * 0.94, 40, 60, '#332d49'); disc(this.R * 0.62, -1, 4, '#5b5379'); disc(this.R * 0.6, -1.6, 4, '#4d4668');
        this.ring(0, 0, 0, this.R - 10, '#ff7d9a', 9);
        const [stand, ...crowd] = AGDecor.stands(this.R + 330);
        AGDecor.draw(stand);
        crowd.forEach((g, i) => { push(); translate(0, -Math.abs(Math.sin(millis() / (this.shots.length || this.dash > 0 ? 130 : 260) + i * 1.1)) * 14, 0); AGDecor.draw(g); pop(); });
        const p = this.body.pos;
        this.drops.forEach((d) => {
            if (d.kind === 'gem') { this.drawGem(d.x, 0, d.z); return; }
            const y = -48 + Math.sin(millis() / 300) * 6, c = d.kind === 'heart' ? '#ff5c7a' : '#ffd24a';
            this.ring(d.x, 0, d.z, 34, c, 5);
            push(); noStroke(); fill(c); ambientMaterial(c); translate(d.x, y, d.z); rotateY(millis() / 600);
            if (d.kind === 'heart') { [-10, 10].forEach((x) => { push(); translate(x, -8, 0); sphere(13, 14, 10); pop(); }); translate(0, 8, 0); rotateZ(QUARTER_PI); box(23, 23, 18); }
            else { cone(20, 34, 5, 1); translate(0, -14, 0); rotateX(PI); cone(20, 34, 5, 1); }
            pop();
        });
        this.enemies.forEach((e) => this._drawEnemy(e));
        this.shots.forEach((s) => { push(); noStroke(); fill(s.back ? '#ffffff' : '#6ef0dc'); emissiveMaterial(s.back ? '#ffffff' : '#6ef0dc'); translate(s.x, -84, s.z); sphere(15, 14, 10); pop(); this.blob(s.x, 0, s.z, 15, 80); });
        if (this.mega > 0) this.ring(p.x, p.y, p.z, 46, '#ffd24a', 5);
        if (this.safe <= 0 || this.over || this.dash > 0 || Math.floor(this.safe * 12) % 2 === 0) this.body.draw();
        this.fx.draw();
    }

    _drawEnemy(e) {
        if (e.state === 'drop') this.blob(e.x, 0, e.z, 36 * constrain(1 + e.y / 700, 0.2, 1), 110);
        const fly = e.state === 'fly' || e.state === 'out', v = Math.hypot(e.vx, e.vz), ready = e.state === 'ready';
        if (ready) this.ring(e.x, 0, e.z, 40 + e.t * 30, '#ffffff', 5);
        const move = fly || e.state === 'drop' ? 'fall' : ready ? 'crouch' : e.arm > 0 ? 'point' : v > 190 ? 'run' : v > 20 ? 'walk' : 'stand';
        const c = CONFIG.factory.face;
        push();
        translate(e.x, e.y, e.z); rotateY(e.facing); scale(e.size);
        if (fly) rotateX(-0.5);
        Mannequin.draw(Mannequin.pose(move, millis() / 1000 + e.x, e.steps / (v > 190 ? 235 : 138) / e.size),
            { skin: ready ? '#ffffff' : '#f0d9c0', top: e.top, legs: e.legs, shoes: '#1c1826', build: e.build || 0.5, hat: { type: e.hat, color: e.legs, secondaryColor: '#ffffff' }, face: { ...c, style: fly ? 'wow' : e.face } });
        pop();
    }
}

if (typeof window !== 'undefined') {
    window.ArenaGame = ArenaGame;
    if (typeof GameRegistry !== 'undefined') GameRegistry.setFactory('ARENA', () => new ArenaGame());
}
