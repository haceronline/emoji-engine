// src/games/urban_explorer/NPC.js
// Fase 4 — World Depth: lightweight NPC.
//
// Scoped on purpose (no pathfinding): an NPC patrols a small loop around its
// home point and, when the player comes near, stops and turns to face them
// with a friendly wave. They are the same mannequins that act in SCENES.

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
            skin: pick(['#f2c9a4', '#c68a5e', '#8d5a3b', '#e8b48c'], 2), top: pick([this.color, '#5b7cfa', '#e0529c', '#6ee7a8', '#ffd24a'], 5),
            legs: pick(['#27364f', '#3a3f4a', '#6b4a35'], 8), shoes: pick(['#ffffff', '#22252c'], 11), build: 0.3 + (n % 5) / 8,
            face: { ...CONFIG.factory.face, style: pick(['Geometric', 'happy'], 3) },
            hat: { type: pick(['hair', 'cap', 'beanie', 'hair'], 6), color: pick(['#3b2417', '#1c1c22', '#b5562b', '#d8b25a'], 9), secondaryColor: '#ffffff' }
        };
        this._wave = 0;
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
        const j = Mannequin.pose(greeting ? 'wave' : 'walk', t, this._walked / 138);
        push();
        translate(this.pos.x, this.pos.y, this.pos.z);
        rotateY(this.facing);
        Mannequin.draw(j, this.look);
        pop();
    }
}

if (typeof window !== 'undefined') {
    window.NPC = NPC;
}
