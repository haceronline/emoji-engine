// src/games/urban_explorer/NPC.js
// Fase 4 — World Depth: lightweight NPC.
//
// Scoped on purpose (no pathfinding): an NPC patrols a small loop around its
// home point and, when the player comes near, stops and turns to face them
// with a friendly wave. They are the same mannequins that act in CINEMATIC.

class NPC {
    constructor(opts = {}) {
        this.home = createVector(opts.x || 0, 0, opts.z || 0);
        this.pos = this.home.copy();
        this.color = opts.color || '#e2b06a';
        this.id = opts.id || `npc_${Math.floor(Math.random() * 100000)}`;
        this.name = opts.name || 'Wanderer';

        this.patrolRadius = opts.patrolRadius || 105;
        this.walk = opts.walk || null;            // { x, z, ax, az }: up and down a straight line
        this.speed = opts.speed || 55;
        this.reactRadius = opts.reactRadius || 150;

        this.facing = 0;
        this.phase = Math.random() * Math.PI * 2; // desync patrols
        this.state = 'PATROL'; // 'PATROL' | 'REACT'
        this._walked = 0;
        this.phase0 = this.phase * 3;
        // Everyone looks different, but always the same: it depends on the id.
        let n = 7;
        for (const c of String(this.id)) n = Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0;
        n = Math.imul(n ^ (n >>> 15), 2246822519) >>> 0;
        const pick = (list, k) => list[(n >>> k) % list.length];
        this.look = {
            skin: '#ffc93c', top: pick([this.color, '#5b7cfa', '#e0529c', '#6ee7a8', '#ffd24a'], 5),
            legs: pick(['#27364f', '#3a3f4a', '#6b4a35'], 8), shoes: pick(['#ffffff', '#22252c'], 11), build: 0.3 + (n % 5) / 8,
            face: { ...CONFIG.factory.face, style: pick(['Geometric', 'happy', 'wink', 'cool', 'happy'], 3) },
            hat: { type: pick(['hair', 'cap', 'beanie', 'hair'], 6), color: pick(['#3b2417', '#1c1c22', '#b5562b', '#d8b25a'], 9), secondaryColor: '#ffffff' }
        };
        this._wave = 0;
        this.animal = opts.animal || null;        // on four legs: see Quadruped.js
        if (AGEdition.on) {
            this.animal = AGEdition.kind(n); this.dress = AGEdition.horse(n % 6, CONFIG); this.hello = n % 2 ? 'dance' : 'wave';
            this.look.top = AGEdition.people.tops[Math.floor(n / 101) % 7]; this.look.hat = { ...this.look.hat, type: AGEdition.people.hats[Math.floor(n / 977) % 7] };
        }
    }

    // dt seconds; playerPos is a p5.Vector (or {x,z}); getHeight(x,z) optional.
    update(dt, playerPos, getHeight, walls) {
        const px = playerPos ? playerPos.x : 0;
        const pz = playerPos ? playerPos.z : 0;
        const dx = px - this.pos.x;
        const dz = pz - this.pos.z;
        const distToPlayer = Math.sqrt(dx * dx + dz * dz);

        if (distToPlayer <= this.reactRadius) {
            // Greet: face the player, hold position, wave.
            this.state = 'REACT';
            const targetFacing = Math.atan2(dx, dz);
            this.facing = this._lerpAngle(this.facing, targetFacing, 1 - Math.exp(-10 * dt));
            this._wave = Math.min(1, this._wave + dt * 4);
        } else {
            // Patrol a gentle circle around home.
            this.state = 'PATROL';
            this._wave = Math.max(0, this._wave - dt * 4);
            this.phase += dt * (this.speed / Math.max(1, this.patrolRadius));
            let nx = this.home.x + Math.cos(this.phase) * this.patrolRadius;
            let nz = this.home.z + Math.sin(this.phase) * this.patrolRadius;
            if (this.walk) {                      // 290 each way, turning round at the ends
                const p = (this.phase * this.patrolRadius / 290) % 4, s = (p < 2 ? p - 1 : 3 - p) * 290;
                nx = this.home.x + this.walk.ax * s; nz = this.home.z + this.walk.az * s;
            }
            if (walls) { const free = walls(nx, nz, 26); nx = free.x; nz = free.z; }
            const mvx = nx - this.pos.x;
            const mvz = nz - this.pos.z;
            this._walked += Math.hypot(mvx, mvz);
            if (Math.abs(mvx) > 0.001 || Math.abs(mvz) > 0.001) {
                this.facing = this._lerpAngle(this.facing, Math.atan2(mvx, mvz), 1 - Math.exp(-8 * dt));
            }
            this.pos.x = nx;
            this.pos.z = nz;
        }

        if (typeof getHeight === 'function') this.pos.y = getHeight(this.pos.x, this.pos.z);
    }

    _lerpAngle(a, b, t) {
        let diff = b - a;
        while (diff < -Math.PI) diff += Math.PI * 2;
        while (diff > Math.PI) diff -= Math.PI * 2;
        return a + diff * Math.max(0, Math.min(1, t));
    }

    display() {
        const t = millis() / 1000 + this.phase0, greeting = this.state === 'REACT';
        if (this.animal) {
            push(); translate(this.pos.x, this.pos.y, this.pos.z); rotateY(this.facing);
            Quadruped.draw(this.animal, greeting ? 'sit' : 'walk', t, this._walked / 138, { face: this.look.face, ...this.dress, memo: this._memo || (this._memo = {}) });
            pop();
            return;
        }
        const j = Mannequin.pose(greeting ? this.hello || 'wave' : 'walk', t, this._walked / 138);
        push();
        translate(this.pos.x, this.pos.y, this.pos.z);
        rotateY(this.facing);
        Mannequin.draw(j, this.look);
        pop();
    }
}

// An emoji that chases whoever comes near. Ghosts go through walls; the others
// do not. A jump on the head knocks any of them out for a while.
class Foe {
    constructor(kind, x, z, n) {
        Object.assign(this, { kind, x, z, hx: x, hz: z, n, t: n * 1.7, facing: 0, out: 0, chase: 0, press: 0 });
        this.tall = kind === 'Ghost' ? 128 : 116;
        this.speed = kind === 'Robot' ? 285 : 262;
    }

    /** Returns 'hit' when it catches someone, 'bonk' when it is jumped on. */
    update(dt, player, falling, walls) {
        this.t += dt;
        this.press = Math.max(0, this.press - dt * 3);
        if (this.out > 0) { this.out -= dt; return null; }
        const dx = player.x - this.x, dz = player.z - this.z, d = Math.hypot(dx, dz), stray = Math.hypot(this.x - this.hx, this.z - this.hz);
        if (d < 470 && stray < 1000 && !this.tired) this.chase = 1.2; else this.chase -= dt;
        if (stray > 1100) this.tired = true; else if (stray < 220) this.tired = false;
        let tx = this.hx + Math.cos(this.t * 0.7) * 170, tz = this.hz + Math.sin(this.t * 0.7) * 170, v = 120;
        if (this.chase > 0) { tx = player.x; tz = player.z; v = this.speed; }
        const ax = tx - this.x, az = tz - this.z, l = Math.hypot(ax, az) || 1, step = Math.min(l, v * dt);
        let nx = this.x + ax / l * step, nz = this.z + az / l * step;
        if (this.kind !== 'Ghost' && walls) { const f = walls(nx, nz, 34); nx = f.x; nz = f.z; }
        this.x = nx; this.z = nz;
        let turn = (Math.atan2(ax, az) - this.facing) % (Math.PI * 2);
        if (turn > Math.PI) turn -= Math.PI * 2;
        if (turn < -Math.PI) turn += Math.PI * 2;
        this.facing += turn * (1 - Math.exp(-7 * dt));
        if (d > 74 || player.y < -this.tall - 40) return null;
        if (falling && player.y < -46) { this.out = 6; this.press = 1; return 'bonk'; }
        return player.y > -this.tall * 0.8 ? 'hit' : null;
    }

    draw(g) {
        const hop = this.kind === 'Ghost' ? -26 - Math.sin(this.t * 3) * 10 : -Math.abs(Math.sin(this.t * (this.chase > 0 ? 9 : 5))) * 22;
        if (this.out > 5.6) { g.prop(this.kind, this.x, 0, this.z, [130, 26, 110], this.facing); return; }
        if (this.out > 0) return;
        g.prop(this.kind, this.x, hop, this.z, this.tall, this.facing, 0, this.chase > 0 ? Math.sin(this.t * 14) * 0.1 : 0);
        g.blob(this.x, 0, this.z, 42, 70);
    }
}

if (typeof window !== 'undefined') {
    window.NPC = NPC;
    window.Foe = Foe;
}
