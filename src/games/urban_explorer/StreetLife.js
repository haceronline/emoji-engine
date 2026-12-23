// src/games/urban_explorer/StreetLife.js
// People on the pavement and cars on the streets that cross the whole map.
// They need no setup: everything comes from the plots of the ground.

class StreetLife {
    constructor(env) {
        this.env = env;
        this.cars = [];
        this.people = [];
        const g = env._ground;
        if (!g || typeof MapZones === 'undefined') return;
        const plots = g.plots, X = g.pos.x, Z = g.pos.z, road = (x, y) => (plots[y] || '')[x] === 'r', rnd = (a, b) => MapZones.hash(a, b, 21);
        const [PX, PZ] = AGTerrain.plotsOf(g), far = PX > 8 || PZ > 8;
        for (let i = 0; i < Math.max(PX, PZ); i++) [0, 1].forEach((up) => {
            if (i >= (up ? PX : PZ) || !Array.from({ length: up ? PZ : PX }, (_, k) => k).every((k) => (up ? road(i, k) : road(k, i)))) return;
            [-1, 1].forEach((side) => {
                if (this.cars.length < (far ? 12 : 6)) this.cars.push({ pickup: g.around === 'desert' && this.cars.length % 2 === 0, up, side, at: rnd(i, up * 2 + side + 1) * 9000 - 2000, line: (up ? X : Z) + i * 640 + 320 + side * 118, from: (up ? Z : X) - 3400, long: 5120 + 6800, speed: 0, top: 330 + rnd(i + 9, side + 1) * 130, shade: Math.floor(rnd(i, side + 4) * 4), x: 0, z: 0 });
            });
        });
        // A stroll along each stretch of pavement.
        const walks = [];
        for (let y = 0; y < PZ; y++) for (let x = 0; x < PX; x++) {
            if (!road(x, y)) continue;
            [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(([a, b]) => {
                if (road(x + a, y + b) || x + a < 0 || x + a >= PX || y + b < 0 || y + b >= PZ) return;
                const cx = X + x * 640 + 320 + a * 280, cz = Z + y * 640 + 320 + b * 280;
                walks.push(a ? { x: cx, z: cz, ax: 0, az: 1 } : { x: cx, z: cz, ax: 1, az: 0 });
            });
        }
        const want = Math.min((AGEdition.on ? 12 : 7) * (far ? 2 : 1), Math.floor(walks.length / 3));
        for (let i = 0; i < want; i++) {
            const w = walks[Math.floor((i + 0.5) / want * walks.length)];
            this.people.push(new NPC({ id: `walk_${i}`, x: w.x, z: w.z, walk: w, speed: 70 + rnd(i, 3) * 40, color: ['#e0529c', '#5b7cfa', '#ffd24a', '#6ee7a8'][i % 4] }));
        }
        // Animals: pets in the city, others where there is no street.
        const greens = [];
        for (let y = 0; y < PZ; y++) for (let x = 0; x < PX; x++) if (/[,:]/.test((plots[y] || '')[x] || '')) greens.push([X + x * 640 + 320, Z + y * 640 + 320]);
        const kinds = want ? ['dog', 'cat', 'bunny', 'fox'] : ['horse', 'cow', 'lion', 'giraffe'];
        for (let i = 0; i < Math.min(4, greens.length); i++) {
            const [x, z] = greens[Math.floor((i + 0.5) / 4 * greens.length) % greens.length];
            this.people.push(new NPC({ id: `pet_${i}`, x, z, patrolRadius: 150, speed: 60 + i * 12, animal: kinds[i] }));
        }
    }

    /** Where there is desert, one in two is a pickup. */
    static kind(c) { if (c.low && AGBake.definition('Lowrider_1')) return 'Lowrider_1'; return c.pickup && AGBake.definition('Pickup_1') ? 'Pickup_1' : 'Car_1'; }

    update(dt, player, walls, height) {
        this.people.forEach((n) => n.update(dt, player, height, walls));
        this.cars.forEach((c) => {
            const way = -c.side * (c.up ? -1 : 1), room = this._room(c, way, player);
            c.speed += ((room < 260 ? 0 : room < 520 ? c.top * 0.45 : c.top) - c.speed) * (1 - Math.exp(-(room < 260 ? 7 : 1.6) * dt));
            c.at = (c.at + c.speed * dt + c.long) % c.long;
            const along = c.from + (way > 0 ? c.at : c.long - c.at);
            // Someone standing in the way: after a moment the driver goes round them.
            c.wait = room < 260 && c.speed < 40 ? (c.wait || 0) + dt : 0;
            if (c.wait > 1 && player) { const off = (c.up ? c.x - player.x : c.z - player.z) || 1; c.dodge = Math.sign(off) * 135 + (c.up ? player.x : player.z) - c.line; c.hold = 2.5; }
            c.hold = Math.max(0, (c.hold || 0) - dt);
            c.off = (c.off || 0) + ((c.hold ? Math.max(-150, Math.min(150, c.dodge)) : 0) - (c.off || 0)) * (1 - Math.exp(-3 * dt));
            const line = c.line + c.off;
            c.x = c.up ? line : along; c.z = c.up ? along : line;
            c.facing = c.up ? (way > 0 ? 0 : Math.PI) : (way > 0 ? Math.PI / 2 : -Math.PI / 2);
        });
    }

    // Free distance ahead: the player, someone on foot, or another car.
    _room(c, way, player) {
        let free = 9999;
        const look = (x, z, wide) => {
            const ahead = ((c.up ? z - c.z : x - c.x)) * way, side = Math.abs(c.up ? x - c.x : z - c.z);
            if (ahead > 0 && side < wide) free = Math.min(free, ahead);
        };
        if (player) look(player.x, player.z, 104);          // just less than push() keeps them apart, so nobody waits for ever
        this.people.forEach((n) => look(n.pos.x, n.pos.z, 100));
        this.cars.forEach((o) => { if (o !== c && !(o.up !== c.up && o.at < c.at)) look(o.x, o.z, o.up === c.up ? 60 : 210); });
        return free;
    }

    /** Push someone out of the cars. */
    push(x, z, r) {
        this.cars.forEach((c) => {
            const hx = (c.up ? 78 : 172) + r, hz = (c.up ? 172 : 78) + r, dx = x - c.x, dz = z - c.z;
            if (Math.abs(dx) >= hx || Math.abs(dz) >= hz) return;
            if (hx - Math.abs(dx) < hz - Math.abs(dz)) x = c.x + Math.sign(dx || 1) * hx; else z = c.z + Math.sign(dz || 1) * hz;
        });
        return { x, z };
    }

    /** `eye`: where the camera is in this world, when it is not the plain one. */
    draw(eye = { x: _renderer._curCamera.eyeX, z: _renderer._curCamera.eyeZ }, subject = null) {
        const near = (x, z, d) => Math.hypot(x - eye.x, z - eye.z) < d;
        this.people.forEach((n) => { if (near(n.pos.x, n.pos.z, 2600)) n.display(); });
        const mesh = this.cars.length && AGBake.definition('Car_1');
        if (!mesh) return;
        // Never a car across the picture, between the camera and `subject`.
        const between = (c) => {
            const dx = subject.x - eye.x, dz = subject.z - eye.z, l = Math.hypot(dx, dz) || 1, along = ((c.x - eye.x) * dx + (c.z - eye.z) * dz) / l;
            return along > -200 && along < l - 30 && Math.abs((c.x - eye.x) * dz - (c.z - eye.z) * dx) / l < 190;
        };
        const k = MapZones.sizeOf('Car_1');            // a pickup is as big as a car
        noStroke(); fill(255);
        this.cars.forEach((c) => {
            if (!near(c.x, c.z, 5200) || (subject && between(c))) return;
            push(); translate(c.x, 0, c.z); rotateY(c.facing); scale(k); model(AGBake.asset(StreetLife.kind(c), c.shade)); pop();
        });
    }
}

if (typeof window !== 'undefined') window.StreetLife = StreetLife;
