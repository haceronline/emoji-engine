// src/games/urban_explorer/NPC.js
// Fase 4 — World Depth: lightweight NPC.
//
// Scoped on purpose (no pathfinding): an NPC patrols a small loop around its
// home point and, when the player comes near, stops and turns to face them
// with a friendly wave. Rendered as a simple capsule character so it's cheap
// and visually distinct from the player.

class NPC {
    constructor(opts = {}) {
        this.home = createVector(opts.x || 0, 0, opts.z || 0);
        this.pos = this.home.copy();
        this.color = opts.color || '#e2b06a';
        this.id = opts.id || `npc_${Math.floor(Math.random() * 100000)}`;
        this.name = opts.name || 'Wanderer';

        this.patrolRadius = opts.patrolRadius || 120;
        this.speed = opts.speed || 55;
        this.reactRadius = opts.reactRadius || 150;

        this.facing = 0;
        this.phase = Math.random() * Math.PI * 2; // desync patrols
        this.state = 'PATROL'; // 'PATROL' | 'REACT'
        this._bob = 0;
        this._wave = 0;
    }

    // dt seconds; playerPos is a p5.Vector (or {x,z}); getHeight(x,z) optional.
    update(dt, playerPos, getHeight) {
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
            const nx = this.home.x + Math.cos(this.phase) * this.patrolRadius;
            const nz = this.home.z + Math.sin(this.phase) * this.patrolRadius;
            const mvx = nx - this.pos.x;
            const mvz = nz - this.pos.z;
            if (Math.abs(mvx) > 0.001 || Math.abs(mvz) > 0.001) {
                this.facing = this._lerpAngle(this.facing, Math.atan2(mvx, mvz), 1 - Math.exp(-8 * dt));
            }
            this.pos.x = nx;
            this.pos.z = nz;
        }

        if (typeof getHeight === 'function') this.pos.y = getHeight(this.pos.x, this.pos.z);
        // Walking bob (only while patrolling).
        this._bob += dt * (this.state === 'PATROL' ? 8 : 0);
    }

    _lerpAngle(a, b, t) {
        let diff = b - a;
        while (diff < -Math.PI) diff += Math.PI * 2;
        while (diff > Math.PI) diff -= Math.PI * 2;
        return a + diff * Math.max(0, Math.min(1, t));
    }

    display() {
        const bob = Math.sin(this._bob) * 3;
        push();
        translate(this.pos.x, this.pos.y + bob, this.pos.z);
        rotateY(this.facing);
        noStroke();

        // Legs (two short cylinders)
        fill('#3a3f4a');
        push(); translate(-9, -18, 0); cylinder(6, 36, 8, 1); pop();
        push(); translate(9, -18, 0); cylinder(6, 36, 8, 1); pop();

        // Body
        fill(this.color);
        push(); translate(0, -52, 0); cylinder(17, 40, 12, 1); pop();

        // Head
        push(); translate(0, -82, 0);
        sphere(15, 12, 10);
        // Eyes
        fill('#222');
        push(); translate(-6, -2, 13); sphere(2.6, 6, 6); pop();
        push(); translate(6, -2, 13); sphere(2.6, 6, 6); pop();
        pop();

        // Waving arm when greeting; resting arm otherwise.
        fill(this.color);
        const waveAng = this._wave * (Math.sin(this._bob * 2.2) * 0.5 - 1.0);
        push();
        translate(18, -64, 0);
        rotateZ(-0.3 + waveAng);
        translate(0, 16, 0);
        cylinder(5, 34, 8, 1);
        pop();

        push();
        translate(-18, -64, 0);
        rotateZ(0.3);
        translate(0, 16, 0);
        cylinder(5, 34, 8, 1);
        pop();

        pop();

        // "!" bubble when reacting.
        if (this.state === 'REACT' && this._wave > 0.5) {
            push();
            translate(this.pos.x, this.pos.y - 110, this.pos.z);
            rotateY((typeof frameCount !== 'undefined' ? frameCount : 0) * 0.03);
            fill('#ffe08a');
            textAlign(CENTER, CENTER);
            textSize(28);
            text('👋', 0, 0);
            pop();
        }
    }
}

if (typeof window !== 'undefined') {
    window.NPC = NPC;
}
