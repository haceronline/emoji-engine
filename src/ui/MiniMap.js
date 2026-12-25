// src/ui/MiniMap.js
// The map in the corner, in the games that have one (Explorer and Drift). It turns with
// nobody: north is always up. A tap or M and it fills the screen; the game waits.
// A game adds what it knows with `blips()`: [{ x, z, icon | color, r }], and `aim()` is
// where to go: it stays at the edge when it is far.

(function () {
    'use strict';
    if (AGEdition.on) return;                                   // CABALLO MODE has its own
    const PLOT = 640, INK = { r: '#4a4f5e', T: '#7b86a8', H: '#c08a5b', s: '#d1698a', m: '#e0a04a', F: '#d9d3c4', p: '#4f9d5a', f: '#357a45', ',': '#5fae5c', '.': '#a9b0bd', b: '#ecd59a', d: '#dfb873', y: '#7d7468', k: '#5c6170', g: '#8d6f9c', l: '#4aa3e0', R: '#9c927f', c: '#4f9d5a', '~': '#4aa3e0' };
    const map = document.createElement('div'), big = document.createElement('dialog');
    map.id = 'fx-map'; map.setAttribute('role', 'button'); map.tabIndex = 0; map.title = 'Open the map'; map.setAttribute('aria-label', 'Open the map'); map.innerHTML = '<canvas width="276" height="276"></canvas>';
    big.id = 'fx-big'; big.setAttribute('aria-label', 'Map'); big.innerHTML = '<canvas width="1200" height="1200"></canvas><button aria-label="Close">✕</button>';
    AGStyle.place(map, big);
    const small = map.firstChild.getContext('2d'), large = big.firstChild.getContext('2d');
    const shown = () => document.body.classList.contains('fx-map') && !(window.Live && window.Live.on);
    const look = (open) => { if (open && !big.open && shown()) { big.showModal(); paint(window.game, large, 1200); } else if (!open && big.open) big.close(); };
    map.onclick = () => look(true); big.onclick = () => look(false);
    map.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); look(true); } };
    window.addEventListener('keydown', (e) => { if (e.code === 'KeyM' && !e.repeat && !e.metaKey && !e.ctrlKey && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) look(!big.open); });

    // The town from above, drawn once: ground, houses, trees.
    let plan = null, planOf = null;
    const SIDE = 1200;
    function draft(g) {
        const env = g.environment, ground = env._ground;
        if (planOf === env._solids && plan && plan.n === env.obstacles.length) return plan;
        planOf = env._solids; plan = plan || document.createElement('canvas'); plan.width = plan.height = SIDE; plan.n = env.obstacles.length;
        const c = plan.getContext('2d'), [W, H] = AGTerrain.plotsOf(ground), S = SIDE / Math.max(W, H), k = S / PLOT, o = ground.pos;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { c.fillStyle = INK[(ground.plots[y] || '')[x]] || '#6b7180'; c.fillRect(x * S, y * S, S + 1, S + 1); }
        env._solids.filter((q) => q.collision && q.collision.aabb && (q.pos.y || 0) < 1000).forEach((q) => {
            const h = q.collision.aabb.halfExtents, w = Math.max(3, h.x * 2 * k), d = Math.max(3, h.z * 2 * k), x = (q.pos.x - o.x) * k, y = (q.pos.z - o.z) * k;
            if (/^(Tree|Pine|Birch|\w*Palm|Cact|Card|Bush|Orange|Mezq)/.test(q.assetId || '')) { c.fillStyle = '#2c7a4b'; c.beginPath(); c.arc(x, y, Math.max(w, d, S / 13) * 0.7, 0, 7); c.fill(); return; }
            const wall = h.y > 80 && Math.min(w, d) > S / 9;
            c.fillStyle = '#0003'; c.fillRect(x - w / 2 + 3, y - d / 2 + 4, w, d);
            c.fillStyle = wall ? '#f4ede2' : '#c9bfae'; c.fillRect(x - w / 2, y - d / 2, w, d);
        });
        return plan;
    }
    function paint(g, pen, size) {
        const near = pen === small, ground = g.environment._ground, o = ground.pos, span = Math.max(...AGTerrain.plotsOf(ground)) * PLOT, p = g.playerPosition || g.character.position;
        const view = near ? 2700 : span, k = size / view, X = near ? p.x - view / 2 : o.x, Z = near ? p.z - view / 2 : o.z, u = near ? 1 : 1.5, now = performance.now();
        const from = draft(g), q = SIDE / span;
        pen.fillStyle = '#20263a'; pen.fillRect(0, 0, size, size);
        pen.drawImage(from, (X - o.x) * q, (Z - o.z) * q, view * q, view * q, 0, 0, size, size);
        const at = (b) => [(b.x - X) * k, (b.z - Z) * k];
        pen.textAlign = 'center'; pen.textBaseline = 'middle';
        (g.blips ? g.blips() : []).forEach((b) => {
            const [x, y] = at(b);
            if (b.icon) { pen.font = `${30 * u}px sans-serif`; pen.fillText(b.icon, x, y); return; }
            const r = (b.r || 5) * u; pen.fillStyle = '#111114'; pen.beginPath(); pen.arc(x, y, r + 3, 0, 7); pen.fill(); pen.fillStyle = b.color; pen.beginPath(); pen.arc(x, y, r, 0, 7); pen.fill();
        });
        const to = g.aim && g.aim();
        if (to) {
            let [x, y] = at(to);
            if (near) { const c = size / 2, d = Math.hypot(x - c, y - c), m = c - 22; if (d > m) { x = c + (x - c) / d * m; y = c + (y - c) / d * m; } }
            pen.strokeStyle = '#ffffff'; pen.lineWidth = 6 * u; pen.beginPath(); pen.arc(x, y, (13 + Math.sin(now / 160) * 4) * u, 0, 7); pen.stroke();
        }
        const [x, y] = at(p), a = g.body ? g.body.facing : g.character.rotation;
        pen.save(); pen.translate(x, y); pen.rotate(Math.PI - a); pen.scale(u * 1.25, u * 1.25); pen.fillStyle = '#ffffff'; pen.strokeStyle = '#111114'; pen.lineWidth = 4; pen.beginPath(); pen.moveTo(0, -14); pen.lineTo(10, 10); pen.lineTo(0, 5); pen.lineTo(-10, 10); pen.closePath(); pen.stroke(); pen.fill(); pen.restore();
    }
    let n = 0;
    (function screen() {
        requestAnimationFrame(screen);
        if (!document.body) return;
        const g = window.game, on = !!(g && !g.demo && !g.over && g.blips && g.environment && g.environment._ground && !(g._interiorState && g._interiorState.active) && !document.body.classList.contains('ag-feed'));
        document.body.classList.toggle('fx-map', on);
        if (!on) { look(false); return; }
        if (n++ % 5 || (window.Live && window.Live.on)) return;
        paint(g, small, 276);
        if (big.open) paint(g, large, 1200);
    })();

    DriftGame.prototype.blips = function () { return [...this.course.map((c) => ({ x: c.pos.x, z: c.pos.z, color: '#6ee7a8', r: 5 })), ...(this.rivals || []).map((r, i) => ({ x: r.x, z: r.z, color: ['#ffd24a', '#7ddc6a', '#ff5c7a'][i % 3], r: 8 }))]; };
    DriftGame.prototype.aim = function () { const o = this._next(); return o && o.pos; };
    WalkerGame.prototype.blips = function () {
        const env = this.environment, a = this.action, find = { deliver: '#d9a15f', friends: '#6ee7a8' }[this.quest] || '#ffd24a';
        return [...env.getCollectibles().filter((c) => !c.metadata.collected).map((c) => ({ x: c.pos.x, z: c.pos.z, color: find, r: 6 })),
            ...env.getObjectives().filter((c) => !c.metadata.completed).map((c) => ({ x: c.pos.x, z: c.pos.z, icon: '🚩' })),
            ...(this.foes || []).filter((f) => f.out <= 0).map((f) => ({ x: f.x, z: f.z, color: '#ff4a5e', r: 6 })), ...(a ? a.blips() : [])];
    };
    WalkerGame.prototype.aim = function () { const o = !this.over && !this.freeRoam && this._nextStop(); return o && o.pos; };
})();
