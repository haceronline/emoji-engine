// src/core/Pilot.js
// Finds a way through a map and follows it. Drives the live previews of the
// front page, and lets the checks finish every map on their own.

const AGPilot = (() => {
    const T = 80;

    /** Points from `from` to `to` that keep clear of everything solid, or null. */
    function route(env, from, to, radius) {
        const g = env._ground;
        if (!g) return [to];
        const X = g.pos.x, Z = g.pos.z, [N, M] = AGTerrain.plotsOf(g).map((n) => n * 8), cell = (p) => [Math.max(0, Math.min(N - 1, Math.floor((p.x - X) / T))), Math.max(0, Math.min(M - 1, Math.floor((p.z - Z) / T)))];
        const id = (x, z) => z * N + x, mid = (k) => ({ x: X + (k % N + 0.5) * T, z: Z + (Math.floor(k / N) + 0.5) * T });
        const open = (k) => { const p = mid(k), f = env.resolveCircleBlocksXZ(p.x, p.z, radius); return Math.hypot(f.x - p.x, f.z - p.z) < 1; };
        const a = id(...cell(from)), b = id(...cell(to)), back = new Map([[a, -1]]), queue = [a];
        while (queue.length && !back.has(b)) {
            const k = queue.shift(), x = k % N, z = Math.floor(k / N);
            [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([i, j]) => {
                const n = id(x + i, z + j);
                if (x + i < 0 || x + i >= N || z + j < 0 || z + j >= M || back.has(n) || (n !== b && !open(n))) return;
                back.set(n, k); queue.push(n);
            });
        }
        if (!back.has(b)) return null;
        const path = [to];
        for (let k = back.get(b); k > -1; k = back.get(k)) path.unshift(mid(k));
        return path;
    }

    const clear = (env, a, b, radius) => {
        const far = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(far / 30);
        for (let i = 1; i <= n; i++) { const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n, f = env.resolveCircleBlocksXZ(x, z, radius); if (Math.hypot(f.x - x, f.z - z) > 1) return false; }
        return true;
    };

    /** One per traveller. `aim()` gives the point to head for right now. */
    class Pilot {
        constructor(env, radius, sight = 900) { this.env = env; this.radius = radius; this.sight = sight; this.path = null; this.goal = null; this.age = 0; }

        aim(at, goal, dt = 1 / 60) {
            this.age += dt;
            if (goal !== this.goal || this.age > 2.5 || !this.path) { this.goal = goal; this.age = 0; this.path = route(this.env, at, goal, this.radius) || route(this.env, at, goal, this.radius * 0.55); this.lost = !this.path; }
            if (!this.path) return goal;
            // The farthest point it can go to in a straight line.
            let best = 0;
            for (let i = this.path.length - 1; i > 0; i--) if (Math.hypot(this.path[i].x - at.x, this.path[i].z - at.z) < this.sight && clear(this.env, at, this.path[i], this.radius * 0.95)) { best = i; break; }
            if (best) this.path.splice(0, best);
            else if (this.path.length > 1 && Math.hypot(this.path[0].x - at.x, this.path[0].z - at.z) < 50) this.path.shift();
            return this.path[0];
        }
    }

    return { route, Pilot };
})();

if (typeof window !== 'undefined') window.AGPilot = AGPilot;
