// src/games/urban_explorer/Action.js
// What an Explorer map can have besides gems and a flag. Every one is a rule of the
// map, so a person (✏️) or an agent (docs/GAME_SPEC.md) turns it on:
//
//   boss    { kind, hp, x, z }   guards the flag. It throws, it charges, it gets dizzy:
//                                that is when you run into it or jump on it
//   police  true                 breaking things and taking cars brings them
//   powers  ['turbo', …]         the row of powers (Powers.js)
//
// And always: E takes the nearest car, any fence is a rail to slide on.

(function () {
    'use strict';
    const { wrap, hype, slowMo } = AGStyle, { sin, cos, abs, min, max, hypot, floor, atan2, random } = Math;
    const toward = (a, b, k) => { let d = (b - a) % TWO_PI; if (d > PI) d -= TWO_PI; if (d < -PI) d += TWO_PI; return a + d * k; };
    const RAIL = AGEdition.on ? /^Fence/ : /^(Fence|Railing)/;
    const far = (a, b) => hypot(a.x - b.x, a.z - b.z);

    // ── Fences are rails ────────────────────────────────────────────────────
    // You can stand on them, and once up there you slide: sparks, money and speed.
    wrap(Environment.prototype, 'topOf', function (run, o) { return RAIL.test(o.assetId || '') ? o.collision.aabb.halfExtents.y : run(o); });
    function rail(g, dt, { free, gold, on, pay }) {
        const b = g.body, p = b.pos, was = g._rail || 0;
        if ((g._hop = max(0, (g._hop || 0) - dt)) > 0) { g._rail = 0; g._on = null; return; }
        let o = b.grounded && p.y < -30 && free && g.environment._solids.find((s) => { if (!RAIL.test(s.assetId || '')) return false; const h = s.collision.aabb.halfExtents; return abs(p.x - s.pos.x) < h.x + 16 && abs(p.z - s.pos.z) < h.z + 16 && abs(h.y + p.y) < 14; });
        // Coming down close to one, the hooves find it.
        if (!o && !was && !b.grounded && b.vy > 0 && free) {
            o = g.environment._solids.find((s) => { if (!RAIL.test(s.assetId || '')) return false; const h = s.collision.aabb.halfExtents, along = h.x > h.z; return abs(p.x - s.pos.x) < h.x + (along ? 6 : 74) && abs(p.z - s.pos.z) < h.z + (along ? 74 : 6) && -p.y > h.y - 34 && -p.y < h.y + 26; });
            if (o) { p.y = -o.collision.aabb.halfExtents.y; b.vy = 0; b.grounded = true; b.landed = true; }
        }
        // Round the corner, onto the next one: a corral is a whole lap.
        if (!o && was && b.vy >= 0 && free && g._on) {
            const from = g._on, wide = (s) => s.collision.aabb.halfExtents.x > s.collision.aabb.halfExtents.z, y = -from.collision.aabb.halfExtents.y;
            const reach = (s) => { const h = s.collision.aabb.halfExtents; return hypot(max(0, abs(p.x - s.pos.x) - h.x), max(0, abs(p.z - s.pos.z) - h.z)); };
            o = g.environment._solids.filter((s) => RAIL.test(s.assetId || '') && s !== from && wide(s) !== wide(from) && reach(s) < 105).sort((s, q) => reach(s) - reach(q))[0];
            if (o) { const h = o.collision.aabb.halfExtents, k = wide(o) ? 'x' : 'z', e = h[k] - 14; g._way = p[k] < o.pos[k] ? 1 : -1; p.x = max(o.pos.x - h.x, min(o.pos.x + h.x, p.x)); p.z = max(o.pos.z - h.z, min(o.pos.z + h.z, p.z)); p[k] = max(o.pos[k] - e, min(o.pos[k] + e, p[k])); p.y = y; b.vy = 0; b.vx = b.vz = 0; b.grounded = true; g.fx.burst(p.x, p.y, p.z, gold, 8, 300, 8); }
        }
        g._on = o || null;
        if (!o) { if (was && !b.grounded && b.vy < 0) b.vy *= 1.08; if (was > 0.5) hype(2); g._rail = 0; return; }
        const h = o.collision.aabb.halfExtents, long = h.x > h.z ? 'x' : 'z', thin = long === 'x' ? 'z' : 'x', v = `v${long}`, want = g.heading();
        if (want.amount > 0.5 && abs(want[thin]) > 0.86) { g._rail = 0; return; }                         // you want to get down
        if (!was) { const f = long === 'x' ? sin(b.facing) : cos(b.facing); g._way = Math.sign(abs(b[v]) > 60 ? b[v] : f) || 1; on(p); hype(3); }
        if (want.amount > 0.5 && abs(want[long]) > 0.8) g._way = Math.sign(want[long]);
        // A wall against the fence: jump off to the side with room, never push for ever.
        g._halt = was && g._at && abs(p[long] - g._at[long]) < 120 * dt ? (g._halt || 0) + dt : 0;
        g._at = { x: p.x, z: p.z };
        if (g._halt > 0.12) {
            const room = (d) => !g.environment.resolveCircleBlocksXZ(p.x + (thin === 'x' ? d : 0), p.z + (thin === 'z' ? d : 0), 40).collided;
            const side = room(130) ? 1 : room(-130) ? -1 : 0;
            b.vy = -900; b.grounded = false; b[`v${thin}`] = side * 420; b[v] = side ? 0 : -g._way * 520;
            g._rail = g._halt = 0; g._on = null; g._hop = 0.7; g.fx.burst(p.x, p.y, p.z, gold, 8, 300, 8); hype(2);
            return;
        }
        p[thin] += (o.pos[thin] - p[thin]) * (1 - Math.exp(-16 * dt));
        b[`v${thin}`] = 0; b[v] = g._way * max(620, abs(b[v]));
        b.facing = toward(b.facing, long === 'x' ? g._way * HALF_PI : g._way > 0 ? 0 : PI, 1 - Math.exp(-14 * dt));
        g._rail = was + dt;
        g.fx.burst(p.x - (long === 'x' ? g._way * 30 : 0), p.y - 4, p.z - (long === 'z' ? g._way * 30 : 0), random() < 0.5 ? gold : '#ff3d8b', 1, 260, 6);
        if (g._rail < 6 && floor(g._rail / 0.3) > floor(was / 0.3)) { pay(p); hype(1); }
    }


    window.AGRail = rail;
    if (AGEdition.on) return;                                   // CABALLO MODE has a whole world of its own (Mundo.js)

    const GOLD = '#ffd24a', RED = '#ff2e3d', DIZZY = 3.4, VEHICLE = /^(Car|Pickup|Lowrider)_/;
    const MARK = { Ghost: '👻', Robot: '🤖', Alien: '👽', Skull: '💀' };

    class Action {
        constructor(g) {
            const { boss, police } = MapPresets.now('WALKER');
            this.g = g; this.t = 0; this.police = !!police; this.heat = 0; this.calm = 0;
            this.cops = []; this.shots = []; this.waves = []; this.parked = []; this.car = null; this.taken = [];
            this.boss = boss ? this._wake(boss) : null;
        }

        _wake(rule) {
            const flag = this.g.environment.getObjectives()[0], home = typeof rule.x === 'number' ? { x: rule.x, z: rule.z } : this.spot(flag ? flag.pos : this.g.playerPosition, 170);
            const hp = max(1, min(20, rule.hp || 6));
            return { kind: MARK[rule.kind] ? rule.kind : 'Robot', x: home.x, z: home.z, home, hp, of: hp, state: 'sleep', at: 0, inv: 0, facing: 0, phase: 1, turn: 0, shot: 0, squash: 0 };
        }

        /** The nearest place with r free around it, and a little away from `p`. */
        spot(p, r) {
            const env = this.g.environment;
            for (let size = r; size > 40; size *= 0.8) for (let d = 190; d < 1200; d += 70) for (let i = 0; i < 12; i++) {
                const x = p.x + sin(i * 0.5236) * d, z = p.z + cos(i * 0.5236) * d, f = env.resolveCircleBlocksXZ(x, z, size), L = env._limits;
                if (L && (x < L[0] + size || x > L[1] - size || z < L[2] + size || z > L[3] - size)) continue;
                if (hypot(f.x - x, f.z - z) < 1) return { x, z };
            }
            return { x: p.x, z: p.z + 200 };
        }

        /** The boss still has the flag. */
        get guarded() { return !!this.boss && this.boss.state !== 'gone' && !this.g.demo; }
        /** It is its turn: there is nothing left to find (or it is a map of errands). */
        get due() { const c = this.g.collectibleStatus; return this.guarded && (this.g.quest === 'deliver' || c.collected >= c.total); }
        get fight() { const b = this.boss; return b && b.state !== 'sleep' && b.state !== 'gone' ? b : null; }
        get stars() { return min(3, floor(this.heat)); }

        crime(n) {
            const g = this.g; if (!this.police || g.demo || g.over || g.freeRoam) return;
            const was = this.stars, p = g.playerPosition; this.heat = min(3.99, this.heat + n); this.calm = 0;
            if (this.stars > was) { g.sound('alert'); g.fx.pop(`🚨${'⭐'.repeat(this.stars)}`, p.x, p.y - 210, p.z, true); }
        }

        hurt(from, push = 700) {
            const g = this.g, p = g.playerPosition, b = g.body, d = far(p, from) || 1;
            if (g.safe > 0 || g.over || g.demo || g.freeRoam || !g.lives) return false;
            if (g.lasts('shield') > 0) { g.safe = 0.5; g.fx.pop('🛡️', p.x, p.y - 190, p.z); return false; }
            g.safe = 1.8; g.lives[0] -= 1;
            b.vx = (p.x - from.x) / d * push; b.vz = (p.z - from.z) / d * push; b.vy = -300; b.grounded = false;
            g.sound('hit'); g.fx.hit(20, 110); g.fx.pop('💔', p.x, p.y - 190, p.z, true);
            if (g.lives[0] <= 0) g._lost();
            return true;
        }

        knock(e, from, power = 760) {
            const d = far(e, from) || 1, g = this.g;
            e.fly = 1.3; e.vx = (e.x - from.x) / d * power; e.vz = (e.z - from.z) / d * power; e.y = -10; e.vy = -480;
            g.sound('hit'); g.fx.burst(e.x, -70, e.z, '#ffffff', 10, 260); hype(1);
        }
        /** Everyone around a point: the police fly, the boss loses `dmg`. */
        blast(at, r, dmg = 1) {
            this.cops.forEach((c) => { if (!(c.fly > 0) && far(c, at) < r) this.knock(c, at, 900); });
            this.shots = [];
            const b = this.fight; if (b && far(b, at) < r + 90) this.wound(b, dmg);
        }
        wound(b, n) {
            if (b.inv > 0 || b.state === 'intro') return false;
            const g = this.g;
            b.hp -= n; b.inv = 1.1; b.squash = 1;
            g.sound('spring'); g.fx.hit(16, 0); slowMo(0.16); hype(4);
            g.fx.burst(b.x, -200, b.z, GOLD, 20, 460, 12); g.fx.pop(`💥${n > 1 ? ` ×${n}` : ''}`, b.x, -330, b.z, true);
            if (b.hp <= 0) { this.beaten(b); return true; }
            if (b.phase === 1 && b.hp <= b.of / 2) { b.phase = 2; this._go(b, 'intro', 1.2); this.shots = []; g.sound('alert'); g.fx.wave(b.x, 0, b.z, RED); g.fx.pop('😡', b.x, -380, b.z, true); }
            return true;
        }
        beaten(b) {
            const g = this.g, p = g.playerPosition;
            b.state = 'gone'; this.shots = []; this.waves = []; this.heat = 0;
            g.sound('victory'); slowMo(0.8); hype(20);
            for (let i = 0; i < 4; i++) g.fx.burst(b.x, -80 - i * 70, b.z, [GOLD, '#ff2e63', '#ffffff', '#3ddc84'][i], 16, 620, 16);
            g.fx.wave(b.x, 0, b.z, GOLD);
            if (g.lives) g.lives[0] = g.lives[1];
            if (!g._lock()) g.fx.pop('The flag is open!', p.x, p.y - 200, p.z, true);
        }

        // ── Frame ───────────────────────────────────────────────────────────
        update(dt) {
            const g = this.g, p = g.playerPosition, body = g.body;
            this.t += dt;
            body.heavy = !!this.car; body.radius = this.car ? 58 : 30; body.jumpSpeed = this.car ? 420 : 640;
            if (!g.freeRoam && !g.over) { this._police(dt, p, body); if (this.boss) this._boss(this.boss, dt, p, body); }
            this._things(dt, p);
            // A bigger fight, a wider picture
            const wide = this.fight ? 220 : this.car ? 170 : 0, w = this._wide || 0, n = w + (wide - w) * (1 - Math.exp(-2.5 * dt));
            g.camera.radius += n - w; this._wide = n;
            if (this.fight && !this.car) g.turnCameraTo(atan2(p.x - this.fight.x, p.z - this.fight.z), dt, 1.4);
        }
        /** As it was, before the next round. */
        end() {
            const g = this.g, env = g.environment;
            g.camera.radius -= this._wide || 0; this._wide = 0;
            Object.assign(g.body, { heavy: false, radius: 30, jumpSpeed: 640 });
            this.taken.forEach(({ o, y }) => { o.pos.y = y; if (env.obstacles.includes(o) && !env._solids.includes(o)) env._solids.push(o); });
            this.taken = []; this.car = null; this.parked = [];
        }

        _walk(e, to, v, dt, r) {
            const dx = to.x - e.x, dz = to.z - e.z, d = hypot(dx, dz) || 1, s = min(d, v * dt), f = this.g.environment.resolveCircleBlocksXZ(e.x + dx / d * s, e.z + dz / d * s, r);
            e.x = f.x; e.z = f.z; e.facing = toward(e.facing, atan2(dx, dz), 1 - Math.exp(-9 * dt));
        }

        _police(dt, p, b) {
            const g = this.g, n = this.stars, want = n && !this.fight ? n + 1 : 0;
            this.calm += dt;
            if (this.calm > 5 && this.heat > 0) this.heat = max(0, this.heat - dt * 0.16);
            if (this.cops.length < want && (this._call = (this._call || 0) - dt) <= 0) {
                this._call = 1.4;
                const a = g.camera.theta + (random() - 0.5) * 2, f = g.environment.resolveCircleBlocksXZ(p.x + sin(a) * 900, p.z + cos(a) * 900, 60);
                this.cops.push({ x: f.x, z: f.z, y: 0, facing: 0, t: random() * 9, fly: 0 });
            }
            for (let i = this.cops.length - 1; i >= 0; i--) {
                const c = this.cops[i], d = far(c, p);
                c.t += dt;
                if (c.fly > 0) { c.fly -= dt; c.vy += 1500 * dt; c.y = min(0, c.y + c.vy * dt); c.x += c.vx * dt; c.z += c.vz * dt; if (c.fly <= 0) this.cops.splice(i, 1); continue; }
                if (!want || d > 2600) { this.cops.splice(i, 1); g.fx.dust(c.x, 0, c.z, 5); continue; }
                if (g.lasts('ice') > 0) continue;
                this._walk(c, p, 270 + n * 40, dt, 34);
                if (d > 82) continue;
                if ((this.car || g.lasts('turbo') > 0) && b.pace > 420 || b.vy > 60 && p.y < -40) { this.knock(c, p, 900); if (b.vy > 60) { b.vy = -520; b.launched = true; } } else if (p.y > -90) this.hurt(c);
            }
        }

        _go(b, state, secs) { b.state = state; b.at = secs; }
        _boss(b, dt, p, body) {
            const g = this.g, d = far(b, p), slow = b.kind === 'Skull' ? 0.9 : 1;
            b.inv = max(0, b.inv - dt); b.squash = max(0, b.squash - dt * 3);
            if (b.state === 'gone' || g.demo) return;
            if (b.state === 'sleep') {
                b.facing = toward(b.facing, atan2(p.x - b.x, p.z - b.z), 1 - Math.exp(-3 * dt));
                if (d > 640) return;
                if (!this.due) { if ((b.hint = (b.hint || 0) - dt) <= 0) { b.hint = 4; g.fx.pop(`🔒 ${{ friends: '🙋' }[g.quest] || '💎'}`, b.x, -400, b.z, true); } return; }
                this._go(b, 'intro', 1.6); g.sound('alert'); g.fx.hit(16, 0); g.fx.wave(b.x, 0, b.z, RED); g.fx.pop(MARK[b.kind], b.x, -380, b.z, true); this.heat = 0;
                return;
            }
            const look = (k = 6) => { b.facing = toward(b.facing, atan2(p.x - b.x, p.z - b.z), 1 - Math.exp(-k * dt)); };
            if (g.lasts('ice') > 0 && b.state !== 'intro' && b.state !== 'dizzy') this._go(b, 'dizzy', DIZZY);
            b.at -= dt;
            if (b.state === 'intro') { look(); if (b.at <= 0) this._go(b, 'aim', 0.7); }
            else if (b.state === 'aim') {
                look(); const lost = far(b, b.home) > 620;
                if (lost || d > 420) this._walk(b, lost ? b.home : p, lost ? 420 : 190, dt, 110);
                if (b.at <= 0) this._go(b, b.turn % 2 ? 'toss' : 'fire', b.phase > 1 ? 2.6 : 2);
            } else if (b.state === 'fire') {
                look(3);
                if ((b.shot -= dt) <= 0) {
                    if (b.phase > 1 && (b.odd = !b.odd)) { b.shot = 0.75; this.waves.push({ x: b.x, z: b.z, r: 90, hit: false }); g.sound('push'); g.fx.hit(6, 0); }
                    else { b.shot = 0.62; g.sound('swing'); for (let i = -1; i <= 1; i++) { const a = atan2(p.x - b.x, p.z - b.z) + i * 0.26; this.shots.push({ x: b.x + sin(a) * 120, z: b.z + cos(a) * 120, vx: sin(a) * 560 * slow, vz: cos(a) * 560 * slow, t: 0 }); } }
                }
                if (b.at <= 0) this._go(b, 'warn', 0.8);
            } else if (b.state === 'toss') {
                look(3);
                if ((b.shot -= dt) <= 0) { b.shot = b.phase > 1 ? 0.3 : 0.45; const k = 0.4 + random() * 0.4; this.shots.push({ bomb: true, t: 0, of: 1.2, x0: b.x, z0: b.z, x1: p.x + body.vx * k + (random() - 0.5) * 240, z1: p.z + body.vz * k + (random() - 0.5) * 240 }); g.sound('swing'); }
                if (b.at <= 0) this._go(b, 'warn', 0.8);
            } else if (b.state === 'warn') { look(9); if (b.at <= 0) { b.dir = atan2(p.x - b.x, p.z - b.z); b.facing = b.dir; this._go(b, 'dash', 1.05); g.sound('dash'); } }
            else if (b.state === 'dash') {
                const v = b.phase > 1 ? 1000 : 860, x = b.x + sin(b.dir) * v * dt, z = b.z + cos(b.dir) * v * dt, f = g.environment.resolveCircleBlocksXZ(x, z, 110);
                const wall = hypot(f.x - x, f.z - z) > 4, out = far(f, b.home) > 720 && far(f, b.home) > far(b, b.home); b.x = f.x; b.z = f.z;      // it fights on its own ground
                g.fx.dust(b.x, 0, b.z, 2, undefined, 16);
                if (wall) { g.fx.hit(18, 0); g.sound('land'); }
                if (wall || b.at <= 0 || out) this._go(b, 'dizzy', DIZZY);
            } else if (b.state === 'dizzy' && b.at <= 0) { b.turn += 1; this._go(b, 'aim', 0.6); }
            // Touching it: when it is dizzy it is you who hits.
            if (far(b, p) >= (this.car ? 200 : 165) || b.state === 'intro') return;
            if (b.state === 'dizzy') {
                if ((body.pace > 280 || body.vy > 60) && this.wound(b, this.car ? 2 : 1)) { const k = far(b, p) || 1; body.vx = (p.x - b.x) / k * 620; body.vz = (p.z - b.z) / k * 620; body.vy = -520; body.launched = true; body.grounded = false; g.safe = max(g.safe, 0.8); }
            } else if (p.y > -250) this.hurt(b, 900);
            if (b.state !== 'gone' && far(b, p) < 120) { const k = far(b, p) || 1, f = g.environment.resolveCircleBlocksXZ(b.x + (p.x - b.x) / k * 124, b.z + (p.z - b.z) / k * 124, body.radius); p.x = f.x; p.z = f.z; }
        }

        _things(dt, p) {
            const g = this.g;
            this.shots = this.shots.filter((s) => {
                s.t += dt;
                if (s.bomb) {
                    if (s.t < s.of) return true;
                    g.fx.burst(s.x1, -20, s.z1, '#ff9a3d', 9, 300, 11); g.sound('land');
                    if (hypot(p.x - s.x1, p.z - s.z1) < 112 && p.y > -90) this.hurt({ x: s.x1, z: s.z1 }, 420);
                    return false;
                }
                s.x += s.vx * dt; s.z += s.vz * dt;
                if (hypot(p.x - s.x, p.z - s.z) < 58 && p.y > -62) { this.hurt(s, 420); return false; }
                return s.t < 2.4 && !g.environment.resolveCircleBlocksXZ(s.x, s.z, 12).collided;
            });
            this.waves = this.waves.filter((w) => {
                w.r += 600 * dt;
                if (!w.hit && abs(far(w, p) - w.r) < 34 && p.y > -26) { w.hit = true; this.hurt(w, 460); }
                return w.r < 1000;
            });
        }

        // ── Cars: the ones that pass, the ones you left, and the ones of the map ─
        nearCar() {
            const g = this.g, p = g.playerPosition; if (g._interiorState.active) return null;
            const all = [...(g.street ? g.street.cars.map((c) => ({ c, x: c.x, z: c.z, d: far(c, p), from: 'street' })) : []), ...this.parked.map((c) => ({ c, x: c.x, z: c.z, d: far(c, p), from: 'parked' })),
                ...g.environment._solids.filter((o) => VEHICLE.test(o.assetId || '')).map((o) => ({ c: o, x: o.pos.x, z: o.pos.z, d: far(o.pos, p), from: 'map' }))];
            return all.filter((q) => q.d < 270).sort((a, b) => a.d - b.d)[0] || null;
        }
        drive() {
            const g = this.g, p = g.playerPosition, b = g.body, env = g.environment;
            if (this.car) {
                const f = b.facing;
                this.parked.push({ ...this.car, x: p.x, z: p.z, up: abs(cos(f)) > 0.7, facing: f }); if (this.parked.length > 5) this.parked.shift();
                this.car = null; b.radius = 30; b.heavy = false;
                const s = g._world.walls(p.x + cos(f) * 130, p.z - sin(f) * 130, p.y); p.x = s.x; p.z = s.z; b.vx = b.vz = 0; b.vy = -380; b.grounded = false; g.sound('dash');
                return true;
            }
            const q = this.nearCar();
            if (!q || g.carry) return false;
            const c = q.c;
            if (q.from === 'street') { g.street.cars.splice(g.street.cars.indexOf(c), 1); this.car = { id: StreetLife.kind(c), shade: c.shade }; this.crime(1); }
            else if (q.from === 'parked') { this.parked.splice(this.parked.indexOf(c), 1); this.car = { id: c.id, shade: c.shade }; }
            else { env._solids.splice(env._solids.indexOf(c), 1); this.taken.push({ o: c, y: c.pos.y || 0 }); c.pos.y = 9000; this.car = { id: c.assetId, shade: c.shade || 0 }; this.crime(1); }
            b.radius = 58; const s = env.resolveCircleBlocksXZ(q.x, q.z, 58); p.x = s.x; p.z = s.z; p.y = g.getFloorHeightAt(p.x, p.z); b.facing = q.from === 'map' ? c.rot.y || 0 : c.facing; b.vx = b.vz = 0;
            g.sound('spring'); g.fx.dust(p.x, 0, p.z, 8); g.fx.pop('🚗💨', p.x, -230, p.z, true); hype(3);
            return true;
        }

        blips() { const b = this.boss; return [...this.parked.map((c) => ({ x: c.x, z: c.z, color: '#5b8cff', r: 5 })), ...this.cops.map((c) => ({ x: c.x, z: c.z, color: floor(millis() / 150) % 2 ? RED : '#2f6bff', r: 6 })), ...(b && b.state !== 'gone' ? [{ x: b.x, z: b.z, icon: MARK[b.kind] }] : [])]; }
        /** `save` and `load`: leaving for another panel and coming back. */
        save() { return { boss: this.boss && { hp: this.boss.hp, gone: this.boss.state === 'gone', phase: this.boss.phase } }; }
        load(s) { if (this.boss && s && s.boss) { this.boss.hp = s.boss.hp; this.boss.phase = s.boss.phase; if (s.boss.gone) this.boss.state = 'gone'; } }

        // ── Drawing ─────────────────────────────────────────────────────────
        draw() {
            const g = this.g, t = millis() / 1000, eye = _renderer._curCamera, see = (o, d = 3200) => hypot(o.x - eye.eyeX, o.z - eye.eyeZ) < d, ice = g.lasts('ice') > 0;
            this.cops.forEach((c) => {
                if (!see(c)) return; const up = c.fly > 0;
                g.prop('Robot', c.x, up ? c.y : -abs(sin(c.t * 9)) * 18, c.z, 128, up ? c.t * 9 : c.facing, 0, up ? c.t * 7 : 0);
                push(); translate(c.x, (up ? c.y : 0) - 150, c.z); noStroke(); [-1, 1].forEach((k) => { const on = floor(t * 3) % 2 === (k > 0 ? 1 : 0), color = k > 0 ? '#2f6bff' : RED; fill(color); emissiveMaterial(on ? color : '#111114'); push(); translate(k * 13, 0, 0); sphere(11, 10, 8); pop(); }); pop(); emissiveMaterial(0, 0, 0);
                if (ice && !up) AGPowers.frost(c.x, c.z, 120, 150);
            });
            const b = this.boss;
            if (b && b.state !== 'gone' && !g.demo && see(b, 5200)) {
                const angry = b.phase > 1, tall = 300 + (angry ? 30 : 0), hop = b.state === 'dash' ? 0 : b.state === 'dizzy' ? 0 : -abs(sin(t * (b.state === 'sleep' ? 1.6 : 4))) * (b.state === 'sleep' ? 10 : 26), roll = b.state === 'dizzy' ? sin(t * 5) * 0.22 : b.state === 'warn' ? sin(t * 40) * 0.05 : 0;
                push(); translate(b.x, 0, b.z); const q = sin(b.squash * PI) * 0.3; scale(1 + q, 1 - q, 1 + q);
                g.prop(b.kind, 0, hop, 0, tall, b.facing, 0, roll);
                push(); rotateY(b.facing); translate(0, hop, 0); rotateZ(roll); translate(0, -tall * 0.93, 0); noStroke(); fill(angry ? RED : '#3a3f52'); emissiveMaterial(angry ? 120 : 0, angry ? 16 : 0, angry ? 20 : 0); [-1, 1].forEach((k) => { push(); translate(k * tall * 0.26, 0, 0); rotateZ(k * 0.45); rotateX(PI); cone(tall * 0.075, tall * 0.26, 12, 1); pop(); }); emissiveMaterial(0, 0, 0); pop();
                if (b.state === 'dizzy') for (let i = 0; i < 4; i++) { const a = t * 4 + i * HALF_PI; push(); translate(sin(a) * 110, hop - tall - 30, cos(a) * 110); noStroke(); fill(GOLD); emissiveMaterial(GOLD); sphere(13, 8, 6); pop(); }
                emissiveMaterial(0, 0, 0); pop();
                g.blob(b.x, 0, b.z, 110, 90);
                if (b.state === 'dizzy') g.ring(b.x, 0, b.z, 175 + sin(t * 9) * 12, '#3ddc84', 10); else if (b.state === 'warn') g.ring(b.x, 0, b.z, 190, RED, 12);
                if (ice) AGPowers.frost(b.x, b.z, 260, 340);
                if (this.due && b.state === 'sleep') { push(); translate(b.x, -1100, b.z); noStroke(); fill(RED); emissiveMaterial(RED); cylinder(8, 1300, 8, 1); pop(); emissiveMaterial(0, 0, 0); }
            }
            this.shots.forEach((s) => {
                noStroke();
                if (!s.bomb) { push(); translate(s.x, -46, s.z); fill('#ff9a3d'); emissiveMaterial('#ff6a1f'); sphere(24, 14, 10); fill('#fff0b8'); emissiveMaterial('#ffe08a'); sphere(15 + sin(t * 30) * 2, 10, 8); pop(); emissiveMaterial(0, 0, 0); return; }
                const k = s.t / s.of; push(); translate(s.x0 + (s.x1 - s.x0) * k, -280 * (1 - k) - sin(k * PI) * 380, s.z0 + (s.z1 - s.z0) * k); rotateX(t * 8); fill('#2b2f3a'); sphere(30, 16, 12); translate(0, -30, 0); fill('#ffb02e'); emissiveMaterial('#ffb02e'); sphere(8, 8, 6); pop(); emissiveMaterial(0, 0, 0);
                g.ring(s.x1, 0, s.z1, 112 * (0.4 + k * 0.6), RED, 8);
            });
            this.waves.forEach((w) => { g.ring(w.x, 0, w.z, w.r, '#ff7a2e', 14); g.ring(w.x, -22, w.z, w.r, GOLD, 8); });
            this.parked.forEach((c) => { if (see(c, 4000)) this._car(c.x, 0, c.z, c.facing, c); });
        }
        _car(x, y, z, turn, car) { if (!AGBake.definition(car.id)) return; push(); translate(x, y, z); rotateY(turn); scale(MapZones.sizeOf('Car_1')); noStroke(); fill(255); ambientMaterial(255); model(AGBake.asset(car.id, car.shade || 0)); pop(); }
    }
    window.AGAction = Action;

    // ── In the game ─────────────────────────────────────────────────────────
    const w = WalkerGame.prototype, B = Body.prototype;
    wrap(w, 'restart', function (run) {
        if (this.action) this.action.end();
        this.action = null; run();
        const a = this.action = new Action(this);
        if (a.boss) { this.lives = [5, 5]; this.par += 30; this.icons = this.icons.replace('🚩', `${MARK[a.boss.kind]} → 🚩`); } else if (a.police && !this.lives) this.lives = [3, 3];
        this._lock();
    });
    wrap(w, 'updateMapData', function (run) { if (this.action) this.action.end(); this.action = null; run(); });
    wrap(w, 'enterInterior', function (run) { if (this.action && this.action.car) this.action.drive(); return run(); });
    wrap(w, '_lock', function (run) { const shut = run() || !!(this.action && this.action.guarded); this.environment.getObjectives().forEach((o) => { o.metadata.locked = shut; }); return shut; });
    const point = { pos: {}, metadata: {} };
    wrap(w, '_nextStop', function (run) { const a = this.action; if (!a || !a.due || this.freeRoam) return run(); point.pos.x = a.boss.x; point.pos.z = a.boss.z; return point; });
    wrap(w, '_syncNPCs', function (run) {
        run();
        const s = this.street, game = this;
        if (s) s.push = (x, z, r) => StreetLife.prototype.push.call({ cars: [...s.cars, ...(game.action ? game.action.parked : [])] }, x, z, r);      // the ones you left are solid too
    });
    wrap(w, '_trample', function (run, dt) { const n = (this._flying || []).length; run(dt); const more = this._flying.length - n; if (more > 0 && this.action) this.action.crime(0.22 * more); });
    wrap(w, 'update', function (run, dt) {
        const a = this.action, door = this._nearInteriorDoorId || this._interiorState.active;
        if (a && !door && this.input.tap('KeyE') && a.drive()) this.input.taps.KeyE = false;
        if (a && a.car) this.input.taps.KeyQ = this.input.keys.KeyF = false;
        run(dt);
        if (!this.action || this._interiorState.active) return;
        rail(this, dt, { free: !this.action.car, gold: GOLD, on: (p) => { this.sound('dash'); this.fx.pop('🛹', p.x, p.y - 190, p.z, true); }, pay: () => this.sound('tick') });
        this.action.update(dt);
    });
    wrap(w, '_drawQuest', function (run) { run(); if (this.action) this.action.draw(); });
    wrap(w, 'hud', function (run) {
        const h = run(), a = this.action; if (!a) return h;
        const b = a.fight, near = !a.car && !this._interiorState.active && !this._nearInteriorDoorId && a.nearCar();
        if (b) h.meter = { label: MARK[b.kind], value: b.hp / b.of, color: RED };
        // The same button opens doors and takes cars: it shows which.
        const e = document.querySelector('.mc-btn[data-code=KeyE] .mc-ico'), icon = a.car || near ? '🚗' : '🚪'; if (e && e.textContent !== icon) e.textContent = icon;
        h.note = h.note || (b && b.state === 'dizzy' ? '💫 → 💥' : a.stars ? `🚨 ${'⭐'.repeat(a.stars)}` : a.car || near ? '🚗 E' : '');
        return h;
    });
    wrap(w, 'keep', function (run) { const k = run(); if (k && k.round && this.action) k.round.action = this.action.save(); return k; });
    wrap(w, 'comeBack', function (run, k) { const ok = run(); if (ok && this.action) { this.action.load(k.round.action); this._lock(); } return ok; });

    // In a car you ride on the roof.
    wrap(B, 'animate', function (run, dt, options) { const g = window.game, a = g && g.body === this && g.action; run(dt, a && a.car ? { ...options, act: 'sit' } : options); });
    wrap(B, 'draw', function (run) {
        const g = window.game, a = g && g.body === this && g.action;
        if (!a || !a.car) { run(); return; }
        const p = this.pos, tall = AGShapes.size(AGBake.definition(a.car.id).model).h * MapZones.sizeOf('Car_1');
        a._car(p.x, p.y, p.z, this.facing, a.car);
        push(); translate(p.x, p.y - tall + 6, p.z); rotateY(this.facing); this.character.display(); pop();
    });
})();
