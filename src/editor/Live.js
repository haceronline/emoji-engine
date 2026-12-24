// src/editor/Live.js — a draft of the editor that lives inside the game (open with ?crear)
//
// There is no editor to go to: Tab lifts the camera and stops the world, you change what
// you touch, Tab again and you are playing it. Three things to decide and nothing else:
//   what there is   → touch it, or take a piece from the bar
//   what happens    → the story above; each step shows its pins in the town, and pins move
//   how it feels    → the sun
// Everything is kept in this browser under its own name and never touches your maps.

(function () {
    'use strict';
    if (!/[?&]crear\b/.test(location.search)) return;
    const KEY = 'ag_live_draft', TILE = MapZones.TILE, { sin, cos, max, min, abs, hypot, round, PI } = Math;
    const HAND = ['Taqueria', 'Taller', 'Casita', 'FanPalm', 'Cardon', 'Lowrider', 'Bench', 'Billboard'];
    const STORY = [['hoops', '💪'], ['fauna', '🦏'], ['dompe', '👹'], ['zeta', '🐸'], ['cash', '💰'], ['cara', '👺'], ['ojo', '👁️'], ['crew', '🎧']];
    let on = false, env = null, sel = null, hover = null, hand = null, step = null, view = null, eye = null, look = null, basis = null, sun = 0.5, made = 0, born = new Map(), undo = [], pad, root, dock, halo, pins, sheet, story, touched = new Map();
    const game = () => window.game, world = () => game() && game().id === 'WALKER' && game().mundo;
    const el = (tag, cls, html = '') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
    const es = () => AGI18n.lang === 'es', T = (a, b) => (es() ? a : b), nameOf = (type) => AGI18n.t(PrefabLibrary.labelForId(`${type}_1`));
    const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

    // ── The sun: one mood melts into the next ───────────────────────────────
    const NOON = { top: [70, 142, 224], low: [255, 226, 186], sun: [246, 226, 190], shade: [104, 108, 128], fog: 7200, day: 1, from: [-0.5, 0.8, -0.35], disc: { x: 5200, z: 5600, up: 2600, size: 1.2, color: [255, 240, 196] } };
    function moodAt(k) {
        const A = k < 0.5 ? NOON : MapPresets.MOODS.gold, B = k < 0.5 ? MapPresets.MOODS.gold : MapPresets.MOODS.block, f = k < 0.5 ? k * 2 : k * 2 - 1, n = (a, b) => (a || 0) + ((b || 0) - (a || 0)) * f, v = (a, b) => a.map((x, i) => n(x, b[i]));
        return { top: v(A.top, B.top), low: v(A.low, B.low), sun: v(A.sun, B.sun), shade: v(A.shade, B.shade), fog: n(A.fog, B.fog), day: n(A.day, B.day), neon: true, from: v(A.from, B.from), disc: { x: 5200, z: 5600, up: n(A.disc.up, B.disc.up), size: n(A.disc.size, B.disc.size), color: v(A.disc.color, B.disc.color) } };
    }
    const now = MapPresets.now;
    MapPresets.now = function (mode) { const o = now.call(MapPresets, mode); return mode === 'WALKER' && world() ? { ...o, mood: moodAt(sun) } : o; };

    // ── Things ──────────────────────────────────────────────────────────────
    const sizeOf = (o) => { const s = AGShapes.size(AGBake.definition(o.assetId).model), c = abs(cos(o.rot.y)), k = abs(sin(o.rot.y)); return { x: (s.w * o.scale.x * c + s.d * o.scale.z * k) / 2, y: s.h * o.scale.y, z: (s.w * o.scale.x * k + s.d * o.scale.z * c) / 2 }; };
    function build(type) {
        const assets = {}; assets[`${type}_1`] = AGBake.definition(`${type}_1`);
        const o = GridTilePropFactory.buildAll([{ type: 'floor', x: 0, y: 0, sub: [{ type: `${type}_1`, x: 3, y: 3, w: 1, h: 1, rot: 0, collisionType: GridAuthoringCatalog.defaultCollisionType(`${type}_1`) }] }], assets, { mode: 'WALKER' }).find((p) => p.assetId === `${type}_1`);
        o.id = `live_${Date.now().toString(36)}_${++made}`;
        return o;
    }
    const measure = (o) => { const s = AGShapes.size(AGBake.definition(o.assetId).model); Object.defineProperty(o, '_reach', { value: hypot(s.w * o.scale.x, s.h * o.scale.y, s.d * o.scale.z) / 2, configurable: true }); };
    const refresh = () => { env._models = env._models.slice(); };                // the lights of the signs follow
    function put(o) { env._ensureCollisionSchema(o); measure(o); if (!env.obstacles.includes(o)) env.obstacles.push(o); if (!env._propObstacles.includes(o)) env._propObstacles.push(o); if (o.collision.type === 'block' && !env._solids.includes(o)) env._solids.push(o); if (!env._models.includes(o)) env._models.push(o); refresh(); }
    function take(o) { [env.obstacles, env._propObstacles, env._solids, env._models].forEach((l) => { const i = l.indexOf(o); if (i >= 0) l.splice(i, 1); }); refresh(); }
    const state = (o) => ({ x: o.pos.x, z: o.pos.z, turn: o.rot.y, scale: { ...o.scale }, shade: o.shade, half: { ...o.collision.aabb.halfExtents } });
    const wear = (o, s) => { o.pos.x = s.x; o.pos.z = s.z; o.rot.y = s.turn; Object.assign(o.scale, s.scale); o.shade = s.shade; Object.assign(o.collision.aabb.halfExtents, s.half); measure(o); refresh(); };
    const pop = (o) => born.set(o, performance.now());
    function did(back, o) { undo.push(back); if (undo.length > 200) undo.shift(); if (o) touched.set(o.id, o); root.classList.add('can-undo'); keep(); }
    function change(o, f) { const was = state(o); f(o); measure(o); refresh(); did(() => { wear(o, was); }, o); }
    function turn(o) { change(o, () => { o.rot.y += PI / 2; const h = o.collision.aabb.halfExtents, x = h.x; h.x = h.z; h.z = x; }); pop(o); }
    function paint(o) { change(o, () => { o.shade = ((o.shade || 0) + 1) % 4; }); pop(o); }
    function grow(o) { change(o, () => { const s = AGShapes.size(AGBake.definition(o.assetId).model), base = MapZones.sizeOf(o.assetId), k = o.scale.x / base, to = k < 0.9 ? 1 : k < 1.2 ? 1.4 : 0.7, f = base * to / o.scale.x; ['x', 'y', 'z'].forEach((a) => { o.scale[a] *= f; o.collision.aabb.halfExtents[a] *= f; }); }); pop(o); }
    function remove(o) { take(o); if (sel === o) pick(null); touched.set(o.id, null); did(() => { put(o); touched.set(o.id, o); pop(o); }); }
    function copy(o) { const c = build(MapZones.nameOf(o.assetId)); wear(c, state(o)); hold(c); }
    const paintable = (o) => AGBake.asset(o.assetId, 0) !== AGBake.asset(o.assetId, 1);

    // ── Keeping ─────────────────────────────────────────────────────────────
    let later = 0;
    function keep() {
        clearTimeout(later);
        later = setTimeout(() => {
            const m = world(); if (!m) return;
            const things = [...touched].map(([id, o]) => (o ? { id, asset: o.assetId, fresh: /^live_/.test(id), ...state(o) } : { id, gone: true })).filter((t) => !(t.gone && /^live_/.test(t.id)));
            const spots = {}; STORY.forEach(([id]) => { if (id !== 'cash') spots[id] = targets(id).map((p) => [round(p.x), round(p.z)]); });
            try { localStorage.setItem(KEY, JSON.stringify({ things, spots, sun })); } catch (e) { /* not kept */ }
        }, 300);
    }
    function recall() {
        let d = null; try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* nothing */ }
        if (!d) return;
        sun = d.sun === undefined ? 0.5 : d.sun;
        d.things.forEach((t) => {
            let o = env.obstacles.find((p) => p.id === t.id);
            if (t.gone) { if (o) take(o); touched.set(t.id, null); return; }
            if (!o && t.fresh && AGBake.definition(t.asset)) { o = build(MapZones.nameOf(t.asset)); o.id = t.id; put(o); }
            if (o && o.assetId === t.asset) { wear(o, t); touched.set(t.id, o); }
        });
        Object.entries(d.spots || {}).forEach(([id, l]) => targets(id).forEach((p, i) => { if (l[i] && hypot(l[i][0] - p.x, l[i][1] - p.z) > 2) p.set(l[i][0], l[i][1]); }));
    }

    // ── The story: where each step happens ──────────────────────────────────
    function targets(id) {
        const m = world(), at = (o, icon, also) => ({ icon, get x() { return o.x; }, get z() { return o.z; }, set(x, z) { const dx = x - o.x, dz = z - o.z; o.x = x; o.z = z; if (o.home && o.home !== o) o.home = { x, z }; if (also) also(dx, dz); } });
        if (!m) return [];
        if (id === 'hoops') return m.hoops.map((h, i) => at(h, i + 1));
        if (id === 'fauna') return m.cepas.map((c) => at(c, '🦏'));
        if (id === 'zeta') return m.frogs.map((f) => at(f, '🐸', (dx, dz) => m.zetas.filter((z) => z.realm === f.n).forEach((z) => { z.x += dx; z.z += dz; })));
        if (id === 'crew') return m.crew.map((c) => at(c, '🎧'));
        if (id === 'cash') return env.getCollectibles().map((c) => ({ icon: '🪙', get x() { return c.pos.x; }, get z() { return c.pos.z; }, set(x, z) { c.pos.x = x; c.pos.z = z; } }));
        const b = m.bosses[id];
        return [at(b, STORY.find((s) => s[0] === id)[1], id === 'ojo' ? (dx, dz) => [b.lamp, ...m.masts, m.hat].forEach((q) => { q.x += dx; q.z += dz; }) : null)];
    }
    const you = () => { const p = game().playerPosition; return { icon: '🐴', you: true, get x() { return p.x; }, get z() { return p.z; }, set(x, z) { const f = env.resolveCircleBlocksXZ(x, z, 40); p.x = f.x; p.z = f.z; p.y = 0; } }; };
    function show(id) {
        step = step === id ? null : id; pick(null);
        [...story.children].forEach((b) => b.classList.toggle('on', b.dataset.id === step));
        pins.innerHTML = ''; pins.list = [you(), ...(step ? targets(step) : [])].map((t) => { const e = el('button', `lv-pin${t.you ? ' you' : ''}`, `<i><b>${t.icon}</b></i>`); e.setAttribute('aria-label', t.you ? T('Tú', 'You') : T('Misión', 'Mission')); pins.append(e); drag(e, t); return { e, t }; });
        const l = pins.list.filter((p) => !p.t.you);
        if (l.length) fit(l.map((p) => [p.t.x, p.t.z]));
    }
    /** As near as it can be with every point on screen, clear of the two bars. */
    function fit(points) {
        const c = (i) => (max(...points.map((p) => p[i])) + min(...points.map((p) => p[i]))) / 2, P = _renderer._curCamera.projMatrix.mat4, tx = 1 / abs(P[0]), ty = 1 / abs(P[5]);
        const mx = c(0), mz = c(1), tilt = 0.72, need = (turn) => {
            let far = 1300;
            for (; far < 15000; far *= 1.05) if (points.every(([x, z]) => {
                const a = x - mx, b = z - mz, side = a * cos(turn) - b * sin(turn), back = a * sin(turn) + b * cos(turn), deep = far - back * sin(tilt), down = back * cos(tilt);
                return deep > 200 && abs(side) < deep * tx * 0.86 && down < deep * ty * 0.66 && down > -deep * ty * 0.62;
            })) break;
            return far;
        };
        // It only turns around when that brings everything much nearer.
        let turn = view.turn, far = need(turn);
        for (let i = 1; i < 16; i++) { const to = view.turn + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * PI / 8, d = need(to); if (d < far * 0.85) { far = d; turn = to; } }
        Object.assign(view, { x: mx, z: mz, tilt, turn, far });
    }
    function drag(e, t) {
        let was = null;
        e.addEventListener('pointerdown', (v) => { v.preventDefault(); v.stopPropagation(); e.setPointerCapture(v.pointerId); fingers.set(v.pointerId, { x: v.clientX, y: v.clientY }); if (fingers.size === 2) { pinch(); return; } was = [t.x, t.z]; e.classList.add('held'); });
        e.addEventListener('pointermove', (v) => { if (act && act.kind === 'pinch') { if (was) { t.set(...was); was = null; e.classList.remove('held'); } move(v); return; } if (!was) return; const p = floorAt(v.clientX, v.clientY + 34); if (p) t.set(p.x, p.z); });
        const up = (v) => { fingers.delete(v.pointerId); if (!fingers.size && act && act.kind === 'pinch') act = null; if (!was) return; const w = was; was = null; e.classList.remove('held'); if (!t.you) { const f = env.resolveCircleBlocksXZ(t.x, t.z, 60); t.set(f.x, f.z); } if (hypot(w[0] - t.x, w[1] - t.z) > 5) did(() => t.set(w[0], w[1])); };
        e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up);
    }

    // ── The camera of the editor ────────────────────────────────────────────
    function aim(dt) {
        view.x = max(-3400, min(9000, view.x)); view.z = max(-3400, min(3400, view.z)); view.far = max(420, min(15000, view.far)); view.tilt = max(0.35, min(1.38, view.tilt));
        const k = 1 - Math.exp(-(view.quick ? 30 : 8) * dt), to = { x: view.x + view.far * sin(view.tilt) * sin(view.turn), y: -view.far * cos(view.tilt) - 40, z: view.z + view.far * sin(view.tilt) * cos(view.turn) }, at = { x: view.x, y: -40, z: view.z };
        ['x', 'y', 'z'].forEach((a) => { eye[a] += (to[a] - eye[a]) * k; look[a] += (at[a] - look[a]) * k; });
        camera(eye.x, eye.y, eye.z, look.x, look.y, look.z, 0, 1, 0);
        const f = unit([look.x - eye.x, look.y - eye.y, look.z - eye.z]), d = unit([-f[1] * f[0], 1 - f[1] * f[1], -f[1] * f[2]]), r = [f[1] * d[2] - f[2] * d[1], f[2] * d[0] - f[0] * d[2], f[0] * d[1] - f[1] * d[0]], P = _renderer._curCamera.projMatrix.mat4, box = document.querySelector('main canvas, canvas.p5Canvas').getBoundingClientRect();
        basis = { f, d, r, tx: 1 / abs(P[0]), ty: 1 / abs(P[5]), box };
    }
    const unit = (v) => { const l = hypot(...v) || 1; return v.map((n) => n / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    function screen(x, y, z) { const v = [x - eye.x, y - eye.y, z - eye.z], b = basis, far = dot(v, b.f); return far < 20 ? null : { x: b.box.left + b.box.width / 2 * (1 + dot(v, b.r) / far / b.tx), y: b.box.top + b.box.height / 2 * (1 + dot(v, b.d) / far / b.ty), far }; }
    function ray(cx, cy) { const b = basis, x = ((cx - b.box.left) / b.box.width * 2 - 1) * b.tx, y = ((cy - b.box.top) / b.box.height * 2 - 1) * b.ty; return unit([0, 1, 2].map((i) => b.f[i] + b.r[i] * x + b.d[i] * y)); }
    function floorAt(cx, cy) { if (!basis) return null; const d = ray(cx, cy); if (d[1] < 0.02) return null; const k = -eye.y / d[1]; return k > 22000 ? null : { x: eye.x + d[0] * k, z: eye.z + d[2] * k }; }
    function thingAt(cx, cy) {
        const d = ray(cx, cy), o0 = [eye.x, eye.y, eye.z]; let best = null, near = Infinity;
        env._models.forEach((o) => {
            if (o === hand || /^Median/.test(o.assetId)) return;
            const s = sizeOf(o), lo = [o.pos.x - s.x, -s.y, o.pos.z - s.z], hi = [o.pos.x + s.x, 0, o.pos.z + s.z]; let a = 0, b = near;
            for (let i = 0; i < 3; i++) { const p = (lo[i] - o0[i]) / d[i], q = (hi[i] - o0[i]) / d[i]; a = max(a, min(p, q)); b = min(b, max(p, q)); }
            if (a > 1 && a <= b) { near = a; best = o; }
        });
        return best;
    }

    // ── Hands ───────────────────────────────────────────────────────────────
    const snap = (v) => round(v / (TILE / 2)) * TILE / 2;
    function pick(o) {
        sel = o; halo.innerHTML = ''; halo.classList.toggle('on', !!o); root.classList.toggle('has-sel', !!o);
        if (!o) return;
        const acts = [['🔄', T('Girar', 'Turn'), turn], ...(paintable(o) ? [['🎨', T('Color', 'Colour'), paint]] : []), ['↕️', T('Tamaño', 'Size'), grow], ['＋', T('Copiar', 'Copy'), copy], ['🗑️', T('Quitar', 'Remove'), remove]];
        acts.forEach(([icon, label, f], i) => { const b = el('button', 'lv-act', icon), a = (-90 + (i - (acts.length - 1) / 2) * 42) * PI / 180; b.title = label; b.setAttribute('aria-label', label); b.style.setProperty('--x', `${cos(a) * 92}px`); b.style.setProperty('--y', `${sin(a) * 92}px`); b.style.transitionDelay = `${i * 22}ms`; b.onclick = () => f(o); halo.append(b); });
        requestAnimationFrame(() => requestAnimationFrame(() => halo.classList.add('open'))); halo.classList.remove('open');
    }
    function hold(o) { if (hand) drop(false); pick(null); hand = o; env._ensureCollisionSchema(o); measure(o); o.pos.x = 1e6; env._models.push(o); refresh(); root.classList.add('holding'); }
    function drop(keepIt) {
        const o = hand; if (!o) return; hand = null; root.classList.remove('holding'); [...dock.querySelectorAll('.on')].forEach((b) => b.classList.remove('on'));
        const i = env._models.indexOf(o); if (i >= 0) env._models.splice(i, 1);
        if (!keepIt || o.pos.x > 9e5) { refresh(); return; }
        put(o); pop(o); did(() => { take(o); touched.delete(o.id); if (sel === o) pick(null); }, o); pick(o);
        if (window.game.fx) window.game.fx.dust(o.pos.x, 0, o.pos.z, 8);
    }
    const fingers = new Map(); let act = null;
    function pinch() { if (act && act.kind === 'thing' && act.moved) { wear(act.o, act.was); halo.classList.add('open'); } const [a, b] = [...fingers.values()]; act = { kind: 'pinch', d: hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x), far: view.far, turn: view.turn }; }
    function down(e) {
        e.preventDefault(); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); sheet.classList.remove('on');
        pad.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (fingers.size === 2) { pinch(); return; }
        if (hand) { follow(e); act = { kind: 'place' }; return; }
        if (e.button === 2 || e.shiftKey || e.altKey) { act = { kind: 'orbit', x: e.clientX, y: e.clientY, turn: view.turn, tilt: view.tilt }; return; }
        const o = thingAt(e.clientX, e.clientY), g = floorAt(e.clientX, e.clientY);
        act = { kind: o ? 'thing' : 'pan', o, g, x: e.clientX, y: e.clientY, was: o && state(o), off: o && g ? { x: o.pos.x - g.x, z: o.pos.z - g.z } : null, moved: false };
    }
    function follow(e) { const g = floorAt(e.clientX, e.clientY); if (g && hand) { const x = snap(g.x), z = snap(g.z); if (x !== hand.pos.x || z !== hand.pos.z) { hand.pos.x = x; hand.pos.z = z; soon(); } } }
    let wait = 0; const soon = () => { const t = performance.now(); if (t - wait > 90) { wait = t; refresh(); } };
    function move(e) {
        if (fingers.has(e.pointerId)) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (hand && (!act || act.kind === 'place')) { follow(e); return; }
        if (!act) { if (e.pointerType === 'mouse') { const o = thingAt(e.clientX, e.clientY); if (o !== hover) { hover = o; pad.style.cursor = o ? 'pointer' : 'grab'; } } return; }
        if (act.kind === 'pinch') { if (fingers.size < 2) return; const [a, b] = [...fingers.values()]; view.far = act.far * act.d / max(20, hypot(a.x - b.x, a.y - b.y)); view.turn = act.turn + Math.atan2(b.y - a.y, b.x - a.x) - act.a; return; }
        const dx = e.clientX - act.x, dy = e.clientY - act.y; if (!act.moved && hypot(dx, dy) < 6) return; act.moved = true;
        if (act.kind === 'orbit') { view.turn = act.turn - dx * 0.006; view.tilt = act.tilt - dy * 0.005; }
        else if (act.kind === 'pan') { const g = floorAt(e.clientX, e.clientY); if (g && act.g) { const q = max(-400, min(400, act.g.x - g.x)), w = max(-400, min(400, act.g.z - g.z)); view.x += q; view.z += w; eye.x += q; eye.z += w; look.x += q; look.z += w; } }
        else if (act.off) { if (sel !== act.o) pick(act.o); halo.classList.remove('open'); const g = floorAt(e.clientX, e.clientY); if (g) { act.o.pos.x = snap(g.x + act.off.x); act.o.pos.z = snap(g.z + act.off.z); soon(); } }
    }
    function up(e) {
        fingers.delete(e.pointerId); const a = act; if (!a) return; if (a.kind === 'pinch') { if (!fingers.size) act = null; return; } act = null;
        if (a.kind === 'place') { const more = e.shiftKey && MapZones.nameOf(hand.assetId); drop(true); if (more) hold(build(more)); return; }
        if (a.kind === 'orbit') return;
        if (!a.moved) { pick(a.kind === 'thing' && a.o !== sel ? a.o : null); return; }
        if (a.kind === 'thing') { refresh(); halo.classList.add('open'); pop(a.o); const o = a.o, w = a.was; did(() => wear(o, w), o); }
    }

    // ── In and out ──────────────────────────────────────────────────────────
    function enter() {
        const g = game(); if (on || !world() || g.demo && !(g.demo = null)) return;
        env = g.environment; on = true;
        const c = _renderer._curCamera, p = g.playerPosition; eye = { x: c.eyeX, y: c.eyeY, z: c.eyeZ }; look = { x: c.centerX, y: c.centerY, z: c.centerZ };
        view = { x: p.x, z: p.z, far: 1900, tilt: 0.86, turn: g.camera.theta };
        env.grow = (o) => { const b = born.get(o), t = b ? (performance.now() - b) / 380 : 1; if (b && t >= 1) born.delete(o); return (t < 1 ? 1 + sin(t * PI) * 0.16 * (1 - t * 0.4) : 1) * (o === hand ? 1.03 : o === hover && o !== sel ? 1.035 : 1); };
        g.fogFar = 24000; env._sight = env.sight; env.sight = 17000; document.body.classList.add('live-on'); step = 'x'; show('x'); if (window.Caballo) window.Caballo.drum('hat');
    }
    function leave() {
        if (!on) return; drop(false); pick(null); on = false; hover = null; env.grow = null; env.sight = env._sight; game().fogFar = 0; you().set(you().x, you().z); sheet.classList.remove('on');
        const g = game(), c = g.camera; c.position.set(eye.x, eye.y, eye.z); c.theta = view.turn; g.started = true; g.safe = max(g.safe || 0, 1.5); document.body.classList.remove('live-on'); if (g.input && g.input.release) g.input.release();
        if (window.Caballo) window.Caballo.drum('kick');
    }
    const tick = Game.prototype.tick;
    Game.prototype.tick = function (dt) {
        if (!on || this !== game()) { tick.call(this, dt); return; }
        this.fx.update(dt); aim(dt);
        const place = (e, x, y, z, ring) => { const s = screen(x, y, z); e.style.display = s ? '' : 'none'; if (!s) return; const X = ring ? max(122, min(innerWidth - 122, s.x)) : s.x, Y = ring ? max(190, min(innerHeight - 130, s.y)) : s.y; e.style.transform = `translate(${X}px,${Y}px)`; };
        if (sel) { const s = sizeOf(sel); place(halo, sel.pos.x, -s.y * 0.55, sel.pos.z, true); }
        pins.list.forEach(({ e, t }) => { place(e, t.x, 0, t.z); if (t.you) e.style.opacity = sel ? 0.25 : ''; });
        if (this.input) { this.input.update(); this.input.endFrame(); }
    };
    const draw = WalkerGame.prototype.draw;
    WalkerGame.prototype.draw = function () { const b = this.backdrop, theme = b && b.theme; if (on && b) b.theme = 'none'; draw.call(this); if (b) b.theme = theme; if (!on || this !== game()) return; [[hand || sel, AGEdition.GOLD || '#ffc21a', 9], [hover !== sel && !hand ? hover : null, '#ffffff', 4]].forEach(([o, c, w]) => { if (!o || o.pos.x > 9e5) return; const s = sizeOf(o); this.ring(o.pos.x, 0, o.pos.z, max(s.x, s.z) * 1.08 + 14, c, w); }); };

    // ── What you see ────────────────────────────────────────────────────────
    function piece(type) {
        const b = el('button', 'lv-piece', PrefabLibrary.emojiFor(type)), label = nameOf(type); b.title = label; b.setAttribute('aria-label', label);
        let from = null;
        b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); from = [e.clientX, e.clientY]; if (hand) drop(false); hold(build(type)); b.classList.add('on'); });
        b.addEventListener('pointermove', (e) => { if (from && hypot(e.clientX - from[0], e.clientY - from[1]) > 24) { sheet.classList.remove('on'); follow(e); } });
        b.addEventListener('pointerup', (e) => { if (!from) return; const far = hypot(e.clientX - from[0], e.clientY - from[1]) > 40; from = null; if (far) drop(true); else sheet.classList.remove('on'); });
        b.addEventListener('pointercancel', () => { from = null; drop(false); });
        b.addEventListener('keydown', (e) => { if (e.key === 'Enter') { hold(build(type)); hand.pos.x = snap(view.x); hand.pos.z = snap(view.z); drop(true); } });
        return b;
    }
    function search() {
        const q = plain(sheet.querySelector('input').value.trim()), box = sheet.querySelector('.lv-all'); box.innerHTML = '';
        PrefabLibrary.types().filter((t) => AGBake.definition(`${t}_1`) && !/^(Grin|Neutral|Sad|Cool|Love|Surprised|Robot|Ghost|Alien|Skull|Median)$/.test(t) && (!q || plain(`${nameOf(t)} ${t}`).includes(q))).forEach((t) => box.append(piece(t)));
        if (!box.children.length) box.append(el('p', 'lv-none', '🤷'));
    }
    function mount() {
        const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'src/editor/live.css'; document.head.append(css);
        root = el('div', 'lv'); root.id = 'live'; pad = el('div', 'lv-pad'); pins = el('div', 'lv-pins'); pins.list = []; halo = el('div', 'lv-halo'); story = el('nav', 'lv-story'); dock = el('div', 'lv-dock'); sheet = el('div', 'lv-sheet');
        const pen = el('button', 'lv-pen', '✏️'); pen.title = `${T('Editar', 'Edit')} · Tab`; pen.setAttribute('aria-label', T('Editar', 'Edit')); pen.onclick = enter;
        story.setAttribute('aria-label', T('La historia', 'The story')); STORY.forEach(([id, icon]) => { const b = el('button', '', icon); b.dataset.id = id; b.setAttribute('aria-label', id); b.onclick = () => show(id); story.append(b); });
        const back = el('button', 'lv-undo', '↩'); back.title = '⌘Z'; back.setAttribute('aria-label', T('Deshacer', 'Undo')); back.onclick = revert;
        const more = el('button', 'lv-more', '🔍'); more.setAttribute('aria-label', T('Buscar', 'Search')); more.onclick = find;
        const day = el('label', 'lv-sun', '<span>☀️</span><input type="range" min="0" max="1" step="0.01" value="0.5"><span>🌙</span>'); const range = day.querySelector('input'); range.setAttribute('aria-label', T('Hora', 'Time')); range.oninput = () => { sun = +range.value; keep(); };
        const play = el('button', 'lv-play', '▶'); play.title = 'Tab'; play.setAttribute('aria-label', T('Jugar', 'Play')); play.onclick = leave;
        const row = el('div', 'lv-row'); HAND.forEach((t) => row.append(piece(t))); dock.append(back, row, more, day, play);
        sheet.innerHTML = `<input type="text" placeholder="🔍" aria-label="${T('Buscar', 'Search')}"><div class="lv-all"></div><button class="lv-reset">↺ ${T('Pueblo original', 'Original town')}</button>`;
        sheet.querySelector('input').oninput = search; sheet.querySelector('.lv-reset').onclick = () => { if (sheet.dataset.sure) { clearTimeout(later); localStorage.removeItem(KEY); location.reload(); } else { sheet.dataset.sure = 1; sheet.querySelector('.lv-reset').textContent = T('¿Seguro? Toca otra vez', 'Sure? Touch again'); } };
        root.append(pad, pins, halo, story, sheet, dock, pen); document.body.append(root);
        pad.addEventListener('pointerdown', down); pad.addEventListener('pointermove', move); pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up); pad.addEventListener('contextmenu', (e) => e.preventDefault());
        root.addEventListener('wheel', (e) => { if (!on || e.target.closest('.lv-sheet')) return; e.preventDefault(); view.far *= Math.exp(max(-60, min(60, e.deltaY)) * (e.ctrlKey ? 0.012 : 0.0035)); }, { passive: false });
        ['pointerdown', 'pointermove', 'pointerup', 'mousedown', 'mousemove', 'mouseup', 'touchstart', 'touchmove', 'touchend', 'click', 'wheel'].forEach((n) => root.addEventListener(n, (e) => { if (on || e.target.closest('.lv-pen')) e.stopPropagation(); }));
        AGI18n.apply && AGI18n.apply(root);
    }
    function find() { sheet.classList.toggle('on'); if (sheet.classList.contains('on')) { pick(null); search(); const i = sheet.querySelector('input'); if (matchMedia('(hover:hover)').matches) i.focus(); } }
    function revert() { const f = undo.pop(); if (f) { pick(null); f(); keep(); } root.classList.toggle('can-undo', !!undo.length); }
    window.addEventListener('keydown', (e) => {
        if (e.code === 'Tab' && world() && !e.shiftKey && !document.querySelector('dialog[open]')) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) (on ? leave : enter)(); return; }
        if (!on) return;
        const typing = e.target.matches && e.target.matches('.lv-sheet input'); if (typing && e.code !== 'Escape') { e.stopImmediatePropagation(); return; }
        if (e.target.closest && e.target.closest('.lv button, .lv-sun') && /^(Enter|Space|Arrow)/.test(e.code)) { e.stopImmediatePropagation(); return; }
        e.stopImmediatePropagation(); const c = e.code, far = view.far * 0.09, go = (a, b) => { view.x += (a * cos(view.turn) + b * sin(view.turn)) * far; view.z += (-a * sin(view.turn) + b * cos(view.turn)) * far; };
        if ((e.metaKey || e.ctrlKey) && c === 'KeyZ') { e.preventDefault(); revert(); } else if (e.metaKey || e.ctrlKey) return;
        else if (c === 'Escape') { if (hand) drop(false); else if (sheet.classList.contains('on')) sheet.classList.remove('on'); else if (sel) pick(null); else leave(); }
        else if (c === 'KeyW' || c === 'ArrowUp') go(0, -1); else if (c === 'KeyS' || c === 'ArrowDown') go(0, 1); else if (c === 'KeyA' || c === 'ArrowLeft') go(-1, 0); else if (c === 'KeyD' || c === 'ArrowRight') go(1, 0);
        else if (c === 'KeyQ') view.turn -= PI / 8; else if (c === 'KeyE') view.turn += PI / 8;
        else if (c === 'KeyR' && (hand || sel)) { if (hand) { hand.rot.y += PI / 2; const h = hand.collision.aabb.halfExtents, x = h.x; h.x = h.z; h.z = x; refresh(); } else turn(sel); }
        else if (c === 'KeyC' && sel) copy(sel); else if ((c === 'Delete' || c === 'Backspace') && sel) remove(sel); else if (c === 'Slash') { e.preventDefault(); find(); }
        else if (/^Digit[1-8]$/.test(c)) hold(build(HAND[+c[5] - 1]));
    }, true);
    window.addEventListener('load', () => { mount(); const wait = setInterval(() => { if (world() && game().environment._models) { clearInterval(wait); env = game().environment; recall(); dock.querySelector('input').value = sun; document.body.classList.add('live-ready'); } }, 200); });
    window.Live = { enter, leave, get on() { return on; }, get view() { return view; }, get sel() { return sel; }, screen, thingAt, targets };
})();
