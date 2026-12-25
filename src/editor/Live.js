// src/editor/Live.js — the editor that lives inside the game
//
// There is no editor to go to: ✏️ (or B) lifts the camera and stops the world, you
// change what you touch, ▶ and you are playing it. Three things to decide:
//   what there is   → touch it, or take a piece from the bar
//   what happens    → the story above; each step shows its pins on the map, and pins move
//   how it feels    → the sun
//
// Any map of WALKER and DRIFT. The first change to one of ours makes a copy in MyMaps;
// the changes are kept there as `live`, on top of the drawing, and GridTilePropFactory.dress
// puts them on wherever the map is built. In CABALLO MODE it is a draft, only with ?crear,
// kept under its own name.

(function () {
    'use strict';
    const TOWN = AGEdition.on;
    if (document.documentElement.dataset.page !== 'play' && !TOWN || TOWN && !/[?&]crear\b/.test(location.search)) return;
    const KEY = 'ag_live_draft', TILE = MapZones.TILE, { sin, cos, max, min, abs, hypot, round, random, PI } = Math;
    const HAND = ['Taqueria', 'Taller', 'Casita', 'FanPalm', 'Cardon', 'Lowrider', 'Bench', 'Billboard'];
    const TALE = [['hoops', '💪'], ['fauna', '🦏'], ['dompe', '👹'], ['zeta', '🐸'], ['cash', '💰'], ['cara', '👺'], ['ojo', '👁️'], ['crew', '🎧']];
    let deck = HAND, dirty = { things: false, story: false }, opts, maps, chosen = null, on = false, env = null, sel = null, hover = null, hand = null, step = null, view = null, eye = null, look = null, basis = null, sun = 0.5, made = 0, born = new Map(), undo = [], pad, root, dock, halo, pins, sheet, story, touched = new Map();
    const game = () => window.game, world = () => {
        const g = game(); if (!g) return null;
        if (TOWN) return g.id === 'WALKER' && g.mundo || null;
        return /^(WALKER|DRIFT)$/.test(g.id) && !g.demo && g.environment && g.environment._ground && !(g._interiorState && g._interiorState.active) ? g : null;
    };
    const mode = () => game().id, hero = () => game().playerPosition || game().character.position, mapId = () => MapService.activeMapId(mode());
    const el = (tag, cls, html = '') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
    const es = () => AGI18n.lang === 'es', T = (a, b) => (es() ? a : b), typeOf = (id) => id.replace(/_\d+$/, ''), ours = (id) => PrefabLibrary.types().includes(typeOf(id)), custom = (id) => (AssetRegistry.getAll().find((a) => a.id === id) || {}), nameOf = (id) => (ours(id) ? AGI18n.t(PrefabLibrary.labelForId(id)) : custom(id).name || id), iconOf = (id) => (ours(id) ? PrefabLibrary.emojiFor(typeOf(id)) : custom(id).emoji || '📦');
    const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

    // ── The sun: one mood melts into the next ───────────────────────────────
    const NOON = { top: [70, 142, 224], low: [255, 226, 186], sun: [246, 226, 190], shade: [104, 108, 128], fog: 7200, day: 1, from: [-0.5, 0.8, -0.35], disc: { x: 5200, z: 5600, up: 2600, size: 1.2, color: [255, 240, 196] } };
    function moodAt(k) {
        const A = k < 0.5 ? NOON : MapPresets.MOODS.gold, B = k < 0.5 ? MapPresets.MOODS.gold : MapPresets.MOODS.block, f = k < 0.5 ? k * 2 : k * 2 - 1, n = (a, b) => (a || 0) + ((b || 0) - (a || 0)) * f, v = (a, b) => a.map((x, i) => n(x, b[i]));
        return { top: v(A.top, B.top), low: v(A.low, B.low), sun: v(A.sun, B.sun), shade: v(A.shade, B.shade), fog: n(A.fog, B.fog), day: n(A.day, B.day), neon: true, from: v(A.from, B.from), disc: { x: 5200, z: 5600, up: n(A.disc.up, B.disc.up), size: n(A.disc.size, B.disc.size), color: v(A.disc.color, B.disc.color) } };
    }
    const now = MapPresets.now;
    if (TOWN) MapPresets.now = function (mode) { const o = now.call(MapPresets, mode); return mode === 'WALKER' && world() ? { ...o, mood: moodAt(sun) } : o; };

    // ── Things ──────────────────────────────────────────────────────────────
    const sizeOf = (o) => { const s = AGShapes.size(AGBake.definition(o.assetId).model), c = abs(cos(o.rot.y)), k = abs(sin(o.rot.y)); return { x: (s.w * o.scale.x * c + s.d * o.scale.z * k) / 2, y: s.h * o.scale.y, z: (s.w * o.scale.x * k + s.d * o.scale.z * c) / 2 }; };
    function build(id) {
        const assets = {}, def = AGBake.definition(id); if (def) assets[id] = def;
        return env._normalizeObstacle(GridTilePropFactory.single(id, `live_${Date.now().toString(36)}_${++made}`, assets));
    }
    const LISTS = { Objective: '_objectives', Collectible: '_collectibles', NPC: '_npcs' };
    const measure = (o) => { const s = AGShapes.size(AGBake.definition(o.assetId).model); Object.defineProperty(o, '_reach', { value: hypot(s.w * o.scale.x, s.h * o.scale.y, s.d * o.scale.z) / 2, configurable: true }); };
    const refresh = () => { env._models = env._models.slice(); };                // the lights of the signs follow
    function put(o) {
        if (LISTS[o.type]) { [env.obstacles, env[LISTS[o.type]]].forEach((l) => { if (!l.includes(o)) l.push(o); }); return; }
        env._ensureCollisionSchema(o); measure(o); if (!env.obstacles.includes(o)) env.obstacles.push(o); if (!env._propObstacles.includes(o)) env._propObstacles.push(o); if (o.collision.type === 'block' && !env._solids.includes(o)) env._solids.push(o); if (!env._models.includes(o)) env._models.push(o); refresh(); }
    function take(o) { [env.obstacles, env._propObstacles, env._solids, env._models, env._objectives, env._collectibles, env._npcs].forEach((l) => { const i = l.indexOf(o); if (i >= 0) l.splice(i, 1); }); refresh(); }
    const state = (o) => ({ x: o.pos.x, z: o.pos.z, turn: o.rot.y, scale: { ...o.scale }, shade: o.shade, half: { ...o.collision.aabb.halfExtents } });
    const wear = (o, s) => { GridTilePropFactory.wear(o, s); if (!LISTS[o.type] && o.type !== 'Spawn') { measure(o); refresh(); } };
    const key = (o) => (TOWN || /^live_/.test(o.id) ? o.id : o.home || (o.home = GridTilePropFactory.homeOf(o)));
    const pop = (o) => born.set(o, performance.now());
    function did(back, o) { undo.push(back); if (undo.length > 200) undo.shift(); if (o) { touched.set(key(o), o); dirty.things = true; } root.classList.add('can-undo'); keep(); }
    function change(o, f) { const was = state(o); f(o); measure(o); refresh(); did(() => { wear(o, was); }, o); }
    function turn(o) { change(o, () => { o.rot.y += PI / 2; const h = o.collision.aabb.halfExtents, x = h.x; h.x = h.z; h.z = x; }); pop(o); }
    function paint(o) { change(o, () => { o.shade = ((o.shade || 0) + 1) % 4; }); pop(o); }
    function grow(o) { change(o, () => { const s = AGShapes.size(AGBake.definition(o.assetId).model), base = MapZones.sizeOf(o.assetId), k = o.scale.x / base, to = k < 0.9 ? 1 : k < 1.2 ? 1.4 : 0.7, f = base * to / o.scale.x; ['x', 'y', 'z'].forEach((a) => { o.scale[a] *= f; o.collision.aabb.halfExtents[a] *= f; }); }); pop(o); }
    function remove(o) { take(o); if (sel === o) pick(null); touched.set(key(o), null); dirty.things = true; did(() => { put(o); touched.set(key(o), o); pop(o); }); }
    function copy(o) { const c = build(o.assetId); wear(c, state(o)); hold(c); }
    const paintable = (o) => AGBake.asset(o.assetId, 0) !== AGBake.asset(o.assetId, 1);

    // ── Keeping ─────────────────────────────────────────────────────────────
    let later = 0;
    const things = () => [...touched].map(([id, o]) => (o ? { id, asset: o.assetId, fresh: /^live_/.test(id), ...state(o) } : { id, gone: true })).filter((t) => !(t.gone && /^live_/.test(t.id)));
    /** The map to change: a copy of ours the first time. */
    function mine() {
        const id = mapId(); if (MyMaps.isMine(id) && MyMaps.get(id)) return id;
        let copy = null; try { copy = MyMaps.fork(MyMaps.find(id) || MapPresets.getByMode(mode())[0]); } catch (e) { /* no room */ }
        if (!copy) { if (window.__mapSelector) window.__mapSelector._toast(T('No hay espacio para guardar', 'No room to save it')); return null; }
        MapService.setActiveMapId(mode(), copy); if (window.__mapSelector) window.__mapSelector.render();
        return copy;
    }
    function flush() {
        if (!later) return; clearTimeout(later); later = 0;
        const id = mine(); if (!id) return;
        try { MyMaps.save({ id, live: { things: things() }, ...MapPresets.rulesOf(MyMaps.rules(id)) }); env.saveMap(); } catch (e) { if (window.__mapSelector) window.__mapSelector._toast(T('No hay espacio para guardar', 'No room to save it')); }
    }
    function keep() {
        clearTimeout(later);
        if (!TOWN) { later = setTimeout(flush, 300); return; }
        later = setTimeout(() => {
            const m = world(); if (!m) return;
            const spots = {}; TALE.forEach(([id]) => { if (id !== 'cash') spots[id] = targets(id).map((p) => [round(p.x), round(p.z)]); });
            try { localStorage.setItem(KEY, JSON.stringify({ things: things(), spots, sun })); } catch (e) { /* not kept */ }
        }, 300);
    }
    function recall() {
        let d = null; try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* nothing */ }
        if (!d) return;
        sun = d.sun === undefined ? 0.5 : d.sun;
        d.things.forEach((t) => {
            let o = env.obstacles.find((p) => p.id === t.id);
            if (t.gone) { if (o) take(o); touched.set(t.id, null); return; }
            if (!o && t.fresh && AGBake.definition(t.asset)) { o = build(t.asset); o.id = t.id; put(o); }
            if (o && o.assetId === t.asset) { wear(o, t); touched.set(t.id, o); }
        });
        Object.entries(d.spots || {}).forEach(([id, l]) => targets(id).forEach((p, i) => { if (l[i] && hypot(l[i][0] - p.x, l[i][1] - p.z) > 2) p.set(l[i][0], l[i][1]); }));
    }

    /** The map on screen, as it was kept. Undo goes back to here. */
    let open = null;
    function session() {
        env = game().environment; if (env._stale || !env._models) env._bake();
        if (TOWN || open && open.env === env && open.list === env.obstacles) return;
        open = { env, list: env.obstacles }; undo = []; touched = new Map(); root.classList.remove('can-undo'); dirty = { things: false, story: false };
        const kept = MyMaps.isMine(mapId()) && MyMaps.get(mapId()), by = new Map(env.obstacles.filter((o) => o.pos && o.assetId !== '__ground__').map((o) => [key(o), o]));
        ((kept && kept.live && kept.live.things) || []).forEach((t) => { if (t.gone) touched.set(t.id, null); else if (by.has(t.id)) touched.set(t.id, by.get(t.id)); });
        const r = MapPresets.now(mode()), p = MapPresets.ruling(mapId()) || {}; sun = typeof p.hour === 'number' ? p.hour : MapPresets.hourOf(p.mood || (mode() === 'DRIFT' ? 'neon' : 'sunset'));
        dock.querySelector('.lv-sun input').value = sun;
        // The bar starts with what this map is made of.
        const count = {}; env._models.forEach((o) => { if (ours(o.assetId) && !/^Median/.test(o.assetId)) count[typeOf(o.assetId)] = (count[typeOf(o.assetId)] || 0) + 1; });
        deck = [...new Set([...Object.keys(count).sort((a, b) => count[b] - count[a]), 'Tree', 'House', 'Bench', 'Car', 'Rock', 'StreetLamp', 'Bldg', 'Crate'])].filter((t) => AGBake.definition(`${t}_1`)).slice(0, 8);
        bar();
    }
    function bar() { const row = dock.querySelector('.lv-row'); row.innerHTML = ''; deck.forEach((t) => row.append(piece(/_\d+$/.test(t) ? t : `${t}_1`))); }

    // ── What happens, in any map ────────────────────────────────────────────
    const FOES = [['Ghost', '👻'], ['Robot', '🤖'], ['Alien', '👽'], ['Skull', '💀']], FIND = [['gems', '💎'], ['deliver', '📦'], ['friends', '🙋']];
    const rule = () => { const r = MapPresets.now(mode()); return { ...r, quest: r.quest === 'ghosts' ? 'gems' : r.quest }; };
    const setRule = (quest, foes) => decide({ quest: quest === 'gems' && foes ? 'ghosts' : quest, foes: foes || null });
    /** Change some rules of this map, with its way back. */
    function decide(next) {
        const id = mine(); if (!id) return; const rules = MyMaps.rules(id), was = Object.fromEntries(Object.keys(next).map((k) => [k, rules[k]]));
        MyMaps.tune(id, next); did(() => { MyMaps.tune(id, was); retell(); }); retell();
    }
    function steps() {
        if (TOWN) return TALE;
        if (mode() === 'DRIFT') return [['start', '🟢', T('Salida', 'Start')], ['goal', '🏁', T('Puntos de la pista', 'Checkpoints')]];
        const { quest, foes, boss, police, powers } = rule();
        return [['start', '🟢', T('Salida', 'Start')], ['find', FIND.find((q) => q[0] === quest)[1], T('Qué buscar', 'What to find')], ['foes', foes ? (FOES.find((f) => f[0] === foes[0]) || FOES[0])[1] : '👻', T('Enemigos', 'Enemies'), !foes], ['boss', '👹', T('Jefe', 'Boss'), !boss], ['police', '🚨', T('Policía', 'Police'), !police], ['powers', '⚡', T('Poderes', 'Powers'), !powers.length], ['goal', '🚩', T('Meta', 'Goal')], ['people', '🧑', T('Gente', 'People')]];
    }
    const KINDS = { find: '__collectible__', goal: '__objective__', people: '__npc__' }, listOf = (id) => ({ find: env._collectibles, goal: env._objectives, people: env._npcs }[id] || []);
    /** The story, and under it what can be decided about the step that is open. */
    function tell() {
        story.innerHTML = '';
        if (!TOWN) { const b = el('button', 'lv-maps-go', '🗺️'); b.setAttribute('aria-label', T('Mapas', 'Maps')); b.title = T('Mapas', 'Maps'); b.onclick = atlas; story.append(b); }
        steps().forEach(([id, icon, label, off]) => { const b = el('button', `${id === step ? 'on' : ''}${off ? ' off' : ''}`, icon); b.dataset.id = id; b.title = label || ''; b.setAttribute('aria-label', label || id); b.onclick = () => show(id); story.append(b); });
        opts.innerHTML = ''; if (TOWN) return;
        const add = (icon, label, run, now, off) => { const b = el('button', now ? 'on' : '', icon); b.setAttribute('aria-label', label); b.title = label; b.disabled = !!off; b.onclick = run; opts.append(b); return b; };
        const { quest, foes, boss, police, powers } = mode() === 'DRIFT' ? {} : rule();
        if (step === 'find') FIND.forEach(([q, icon]) => add(icon, { gems: T('Juntar', 'Collect'), deliver: T('Entregar', 'Deliver'), friends: T('Encontrar amigos', 'Find friends') }[q], () => setRule(q, foes), q === quest));
        if (step === 'foes') {
            add('🚫', T('Sin enemigos', 'No enemies'), () => setRule(quest, null), !foes);
            FOES.forEach(([k, icon]) => add(icon, AGI18n.t(k), () => setRule(quest, [k, foes ? foes[1] : 3]), foes && foes[0] === k));
            if (foes) { add('−', T('Menos', 'Fewer'), () => setRule(quest, [foes[0], foes[1] - 1]), false, foes[1] < 2); opts.append(el('b', '', foes[1])); add('＋', T('Más', 'More'), () => setRule(quest, [foes[0], foes[1] + 1]), false, foes[1] > 7); }
        }
        if (step === 'boss') {
            const but = (more) => decide({ boss: { ...boss, ...more } });
            add('🚫', T('Sin jefe', 'No boss'), () => decide({ boss: null }), !boss);
            FOES.forEach(([k, icon]) => add(icon, AGI18n.t(k), () => but({ kind: k, hp: boss ? boss.hp : 6 }), boss && boss.kind === k));
            if (boss) { add('−', T('Menos vida', 'Less life'), () => but({ hp: boss.hp - 1 }), false, boss.hp < 2); opts.append(el('b', '', `❤️${boss.hp}`)); add('＋', T('Más vida', 'More life'), () => but({ hp: boss.hp + 1 }), false, boss.hp > 19); }
        }
        if (step === 'police') [['🚫', false, T('Sin policía', 'No police')], ['🚨', true, T('Si rompes o te llevas un auto, llegan', 'Break things or take a car and they come')]].forEach(([icon, yes, label]) => add(icon, label, () => decide({ police: yes }), police === yes));
        if (step === 'powers') MapPresets.POWERS.forEach((k) => add(AGPowers[k].icon, AGI18n.t(AGPowers[k].name), () => decide({ powers: MapPresets.POWERS.filter((q) => (q === k) !== powers.includes(q)) }), powers.includes(k)));
        if (KINDS[step]) {
            add('＋', T('Poner uno más', 'Add one more'), () => { const o = build(KINDS[step]), at = env.resolveCircleBlocksXZ(view.x + (random() - 0.5) * 160, view.z + (random() - 0.5) * 160, 60); o.pos.x = at.x; o.pos.z = at.z; put(o); chosen = o; did(() => { take(o); touched.delete(key(o)); if (chosen === o) chosen = null; retell(); }, o); retell(); }, false, listOf(step).length > 39);
            if (chosen) add('🗑️', T('Quitar', 'Remove'), dropPin, false, step !== 'people' && listOf(step).length < 2);
        }
        opts.classList.toggle('on', !!opts.children.length);
    }
    function dropPin() {
        const o = chosen; if (!o || step !== 'people' && listOf(step).length < 2) return; const id = step;
        const l = listOf(id), i = l.indexOf(o); take(o); touched.set(key(o), null); chosen = null;
        did(() => { put(o); const m = listOf(id); m.splice(m.indexOf(o), 1); m.splice(i, 0, o); touched.set(key(o), o); retell(); }); retell();
    }

    // ── Which map ───────────────────────────────────────────────────────────
    function blank() {
        const sub = { 27: 'spawn', 36: 'objective', 10: 'collectible', 21: 'collectible', 50: 'collectible' }, cells = [];
        for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const c = { type: 'grass', x, y, w: 1, h: 1, rot: 0 }, n = sub[y * 8 + x]; if (n) c.sub = [{ type: n, x: 3, y: 3, w: 2, h: 2, rot: 0 }]; cells.push(c); }
        if (mode() === 'DRIFT') { cells.forEach((c) => { delete c.sub; const edge = min(c.x, c.y, 7 - c.x, 7 - c.y); if (edge === 1) c.type = 'road'; }); [[1, 3, 'spawn'], [1, 1, 'objective'], [6, 1, 'objective'], [6, 6, 'objective'], [1, 6, 'objective']].forEach(([x, y, t]) => { cells[y * 8 + x].sub = [{ type: t, x: 3, y: 3, w: 2, h: 2, rot: 0 }]; }); }
        const id = MyMaps.fork({ name: T('Mapa nuevo', 'New map'), mode: mode(), around: 'hills', cells });
        if (id) enterMap(MyMaps.find(id));
    }
    function enterMap(map) {
        flush(); if (hand) drop(false); pick(null); env.grow = null; maps.classList.remove('on');
        if (!window.__mapSelector || !map) return; window.__mapSelector.applyPreset(map); start(); const p = hero(); Object.assign(view, { x: p.x, z: p.z, far: 2600, tilt: 0.8 });
    }
    function atlas() {
        if (maps.classList.toggle('on') === false) return;
        sheet.classList.remove('on'); pick(null); flush(); const now = mapId(), box = maps.querySelector('.lv-list'); box.innerHTML = '';
        const row = (m, own) => { const b = el('button', m.id === now ? 'on' : '', `<span>${own ? '✏️' : m.emoji || '🗺️'}</span><small></small>`); b.querySelector('small').textContent = own ? m.name : AGI18n.t(m.name); b.onclick = () => (m.id === now ? maps.classList.remove('on') : enterMap(MyMaps.find(m.id))); box.append(b); };
        const add = el('button', '', `<span>＋</span><small>${T('Vacío', 'Blank')}</small>`); add.onclick = blank; box.append(add);
        MyMaps.list(mode()).forEach((m) => row(m, true)); MapPresets.getByMode(mode()).forEach((m) => row(m));
        const kept = MyMaps.isMine(now) && MyMaps.get(now), back = maps.querySelector('.lv-reset'); delete back.dataset.sure; back.textContent = `↺ ${T('Quitar mis cambios', 'Undo all my changes')}`;
        back.style.display = kept && (kept.live && kept.live.things.length || typeof kept.hour === 'number') ? '' : 'none';
    }
    function original() {
        const back = maps.querySelector('.lv-reset'); if (!back.dataset.sure) { back.dataset.sure = 1; back.textContent = T('¿Seguro? Toca otra vez', 'Sure? Touch again'); return; }
        const id = mapId(), m = MyMaps.get(id), from = m && MapPresets.getById(m.from) || {}; clearTimeout(later); later = 0;
        MyMaps.save({ id, live: null, ...MapPresets.rulesOf(from) }); enterMap(MyMaps.find(id));
    }

    // ── The story: where each step happens ──────────────────────────────────
    function targets(id) {
        const m = world(), at = (o, icon, also) => ({ icon, get x() { return o.x; }, get z() { return o.z; }, set(x, z) { const dx = x - o.x, dz = z - o.z; o.x = x; o.z = z; if (o.home && o.home !== o) o.home = { x, z }; if (also) also(dx, dz); } });
        if (!m) return [];
        if (!TOWN) {
            const of = (o, icon) => ({ icon, o, get x() { return o.pos.x; }, get z() { return o.pos.z; }, set(x, z) {
                const n = o.type === 'NPC' && (game()._npcs || []).find((q) => q.id === (o.metadata.npcId || o.id)); if (n) { n.pos.x += x - o.pos.x; n.pos.z += z - o.pos.z; }
                o.pos.x = x; o.pos.z = z; dirty.story = true; } });
            if (id === 'start') { const o = env.getSpawnPoint(); return o ? [of(o, '🟢')] : []; }
            if (id === 'foes') return (game().foes || []).map((f) => ({ icon: (FOES.find((k) => k[0] === f.kind) || FOES[0])[1], fixed: true, x: f.hx, z: f.hz }));
            if (id === 'boss') { const a = game().action, b = () => game().action.boss; return a && a.boss ? [{ icon: FOES.find((k) => k[0] === a.boss.kind)[1], get x() { return b().x; }, get z() { return b().z; }, set(x, z) {
                const q = b(), i = mine(); if (!q || !i) return; q.x = q.home.x = x; q.z = q.home.z = z; MyMaps.tune(i, { boss: { ...MyMaps.rules(i).boss, x: round(x), z: round(z) } }); } }] : []; }
            return listOf(id).map((o, i) => of(o, id === 'goal' ? (mode() === 'DRIFT' ? '🏁' : '🚩') : id === 'people' ? '🧑' : steps()[1][1]));
        }
        if (id === 'hoops') return m.hoops.map((h, i) => at(h, i + 1));
        if (id === 'fauna') return m.cepas.map((c) => at(c, '🦏'));
        if (id === 'zeta') return m.frogs.map((f) => at(f, '🐸', (dx, dz) => m.zetas.filter((z) => z.realm === f.n).forEach((z) => { z.x += dx; z.z += dz; })));
        if (id === 'crew') return m.crew.map((c) => at(c, '🎧'));
        if (id === 'cash') return env.getCollectibles().map((c) => ({ icon: '🪙', get x() { return c.pos.x; }, get z() { return c.pos.z; }, set(x, z) { c.pos.x = x; c.pos.z = z; } }));
        const b = m.bosses[id];
        return [at(b, TALE.find((s) => s[0] === id)[1], id === 'ojo' ? (dx, dz) => [b.lamp, ...m.masts, m.hat].forEach((q) => { q.x += dx; q.z += dz; }) : null)];
    }
    const you = () => { const p = hero(); return { icon: TOWN ? '🐴' : mode() === 'DRIFT' ? '🚗' : '🙂', you: true, get x() { return p.x; }, get z() { return p.z; }, set(x, z) { const f = env.resolveCircleBlocksXZ(x, z, 40); p.x = f.x; p.z = f.z; p.y = 0; } }; };
    /** The game counts everything again, and you stay where you were. */
    function again() {
        const g = game(), p = hero(), at = { x: p.x, z: p.z }; g.begin(); g.started = true;
        if (mode() === 'WALKER') { const q = env.resolveCircleBlocksXZ(at.x, at.z, 40); g.body.place(q.x, g.getFloorHeightAt(q.x, q.z), q.z, g.body.facing); }
    }
    const retell = () => { dirty.story = true; if (!TOWN && mode() === 'WALKER') again(); pinned(); };
    function pinned() {
        pins.innerHTML = '';
        pins.list = [you(), ...(step ? targets(step) : [])].map((t) => {
            const e = el('button', `lv-pin${t.you ? ' you' : ''}${t.fixed ? ' fixed' : ''}${t.o && t.o === chosen ? ' chosen' : ''}`, `<i><b>${t.icon}</b></i>`);
            e.setAttribute('aria-label', t.you ? T('Tú', 'You') : T('Misión', 'Mission')); pins.append(e); if (!t.fixed) drag(e, t); return { e, t };
        });
        tell();
    }
    function show(id) {
        step = step === id ? null : id; chosen = null; pick(null); maps.classList.remove('on'); sheet.classList.remove('on'); pinned();
        const l = pins.list.filter((p) => !p.t.you);
        if (l.length) fit(l.map((p) => [p.t.x, p.t.z]));
    }
    /** As near as it can be with every point on screen, clear of the two bars. */
    function fit(points) {
        const c = (i) => (max(...points.map((p) => p[i])) + min(...points.map((p) => p[i]))) / 2, P = _renderer._curCamera.projMatrix.mat4, tx = 1 / abs(P[0]), ty = 1 / abs(P[5]);
        const mx = c(0), mz = c(1), tilt = TOWN ? 0.72 : 0.42, need = (turn) => {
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
        const up = (v) => { fingers.delete(v.pointerId); if (!fingers.size && act && act.kind === 'pinch') act = null; if (!was) return; const w = was; was = null; e.classList.remove('held'); if (!t.you) { const f = env.resolveCircleBlocksXZ(t.x, t.z, 60); t.set(f.x, f.z); } if (hypot(w[0] - t.x, w[1] - t.z) > 5) { if (TOWN || !t.you) { did(() => { t.set(w[0], w[1]); if (!TOWN) retell(); }, t.o); if (!TOWN && !(t.o && t.o.type === 'Spawn')) retell(); } } else if (t.o && t.o.type !== 'Spawn') { chosen = chosen === t.o ? null : t.o; pinned(); } };
        e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up);
    }

    // ── The camera of the editor ────────────────────────────────────────────
    function aim(dt) {
        const lim = env._limits || [-2600, 7700, -2600, 2600]; view.x = max(lim[0] - 800, min(lim[1] + 800, view.x)); view.z = max(lim[2] - 800, min(lim[3] + 800, view.z)); view.far = max(420, min(15000, view.far)); view.tilt = max(0.35, min(1.38, view.tilt));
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
            if (o === hand || /^Median/.test(o.assetId) || inTheWay(o)) return;
            const s = sizeOf(o), lo = [o.pos.x - s.x, -s.y, o.pos.z - s.z], hi = [o.pos.x + s.x, 0, o.pos.z + s.z]; let a = 0, b = near;
            for (let i = 0; i < 3; i++) { const p = (lo[i] - o0[i]) / d[i], q = (hi[i] - o0[i]) / d[i]; a = max(a, min(p, q)); b = min(b, max(p, q)); }
            if (a > 1 && a <= b) { near = a; best = o; }
        });
        return best;
    }

    /** A tall thing between you and what you are looking at: it steps aside. */
    function inTheWay(o) {
        if (TOWN || o === sel || o === hand) return false;
        const top = sizeOf(o).y, L = hypot(view.x - eye.x, view.z - eye.z) || 1, ux = (view.x - eye.x) / L, uz = (view.z - eye.z) / L, dx = o.pos.x - eye.x, dz = o.pos.z - eye.z, along = dx * ux + dz * uz, r = o._reach * 0.6;
        return along > -r && along < L - r && abs(dx * uz - dz * ux) < r + L * 0.16 && top > -eye.y * (1 - max(0, along + r) / L) * 0.9;
    }
    const clear = Game.prototype.clearView;
    Game.prototype.clearView = function (p) { if (on && !TOWN && this === game()) this.environment.skip = inTheWay; else clear.call(this, p); };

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
        put(o); pop(o); did(() => { take(o); touched.delete(key(o)); if (sel === o) pick(null); }, o); pick(o);
        if (window.game.fx) window.game.fx.dust(o.pos.x, 0, o.pos.z, 8);
    }
    const fingers = new Map(); let act = null;
    function pinch() { if (act && act.kind === 'thing' && act.moved) { wear(act.o, act.was); halo.classList.add('open'); } const [a, b] = [...fingers.values()]; act = { kind: 'pinch', d: hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x), far: view.far, turn: view.turn }; }
    function down(e) {
        e.preventDefault(); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); sheet.classList.remove('on'); maps.classList.remove('on'); if (chosen) { chosen = null; pinned(); }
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
        if (a.kind === 'place') { const more = e.shiftKey && hand.assetId; drop(true); if (more) hold(build(more)); return; }
        if (a.kind === 'orbit') return;
        if (!a.moved) { pick(a.kind === 'thing' && a.o !== sel ? a.o : null); return; }
        if (a.kind === 'thing') { refresh(); halo.classList.add('open'); pop(a.o); const o = a.o, w = a.was; did(() => wear(o, w), o); }
    }

    // ── In and out ──────────────────────────────────────────────────────────
    /** The world of this moment, ready to be changed. */
    function start() {
        const g = game(); if (g._tidy) g._tidy(); session();
        env.grow = (o) => { const b = born.get(o), t = b ? (performance.now() - b) / 380 : 1; if (b && t >= 1) born.delete(o); return (t < 1 ? 1 + sin(t * PI) * 0.16 * (1 - t * 0.4) : 1) * (o === hand ? 1.03 : o === hover && o !== sel ? 1.035 : 1); };
        g.fogFar = 24000; env._sight = env.sight; env.sight = 17000; g.started = true; step = null; chosen = null; pinned();
    }
    function enter() {
        const g = game(); if (on || !world() || g.demo) return;
        on = true; const c = _renderer._curCamera, p = hero(); eye = { x: c.eyeX, y: c.eyeY, z: c.eyeZ }; look = { x: c.centerX, y: c.centerY, z: c.centerZ };
        view = { x: p.x, z: p.z, far: 1900, tilt: 0.86, turn: g.camera.theta };
        document.body.classList.remove('play-panels-open'); start(); document.body.classList.add('live-on'); if (g._emit) g._emit('ag-round-start'); if (window.Caballo) window.Caballo.drum('hat');
    }
    function leave() {
        if (!on) return; drop(false); pick(null); flush(); on = false; hover = null; env.grow = null; env.sight = env._sight; [sheet, maps].forEach((q) => q.classList.remove('on'));
        const g = game(), c = g.camera, theta = view.turn; g.fogFar = 0; you().set(you().x, you().z);
        // The game counts again what there is to find, who is there and where the streets are free.
        if (!TOWN && (dirty.things || dirty.story)) {
            env.obstacles = env.obstacles.slice(); env._rebuildBuckets(); open.list = env.obstacles;
            if (g.over || dirty.story || mode() === 'DRIFT') again(); else g._syncNPCs();
            dirty = { things: false, story: false }; if (g._emit) g._emit('ag-round-start');
        }
        if (TOWN || mode() === 'WALKER') { c.position.set(eye.x, eye.y, eye.z); c.theta = theta; c._cut = false; }
        g.started = true; g.safe = max(g.safe || 0, 1.5); document.body.classList.remove('live-on'); if (g.input && g.input.release) g.input.release();
        if (window.Caballo) window.Caballo.drum('kick');
    }
    /** From anywhere in PLAY: the front page, another game, or the map on screen. */
    function begin() {
        if (on) return; if (world()) { enter(); return; }
        const next = /^(WALKER|DRIFT)$/.test(CONFIG.gameMode) ? CONFIG.gameMode : 'WALKER'; CONFIG.gameMode = next; CONFIG.save();
        try { sessionStorage.setItem(AGEdition.key('ag_feed'), '1'); } catch (e) { /* it only opens the front page once more */ }
        document.body.classList.remove('ag-feed'); window.dispatchEvent(new CustomEvent('antigravity-game-change', { detail: { mode: next } }));
        let tries = 60; const wait = () => { if (world() && window.__mapSelector) enter(); else if (tries--) setTimeout(wait, 80); }; setTimeout(wait, 80);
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
    [WalkerGame, DriftGame].forEach((G) => { const draw = G.prototype.draw;
    G.prototype.draw = function () { const b = this.backdrop, theme = b && b.theme; if (on && b) b.theme = 'none'; draw.call(this); if (b) b.theme = theme; if (!on || this !== game()) return; [[hand || sel, '#ffc21a', 9], [hover !== sel && !hand ? hover : null, '#ffffff', 4]].forEach(([o, c, w]) => { if (!o || o.pos.x > 9e5) return; const s = sizeOf(o); this.ring(o.pos.x, 0, o.pos.z, max(s.x, s.z) * 1.08 + 14, c, w); }); }; });

    // ── What you see ────────────────────────────────────────────────────────
    function piece(type) {
        const b = el('button', 'lv-piece', iconOf(type)), label = nameOf(type); b.title = label; b.setAttribute('aria-label', label);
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
        [...AssetRegistry.getAll().filter((a) => a && a.model && !ours(a.id)).map((a) => a.id), ...PrefabLibrary.types().map((t) => `${t}_1`)].filter((t) => AGBake.definition(t) && !/^(Grin|Neutral|Sad|Cool|Love|Surprised|Robot|Ghost|Alien|Skull|Median)$/.test(typeOf(t)) && (!q || plain(`${nameOf(t)} ${t}`).includes(q))).forEach((t) => box.append(piece(t)));
        if (!box.children.length) box.append(el('p', 'lv-none', '🤷'));
    }
    function mount() {
        const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'src/editor/live.css'; document.head.append(css);
        root = el('div', 'lv'); root.id = 'live'; pad = el('div', 'lv-pad'); pins = el('div', 'lv-pins'); pins.list = []; halo = el('div', 'lv-halo'); story = el('nav', 'lv-story'); opts = el('div', 'lv-opts'); maps = el('div', 'lv-sheet lv-maps'); dock = el('div', 'lv-dock'); sheet = el('div', 'lv-sheet');
        const pen = el('button', 'lv-pen', '✏️'); pen.title = `${T('Editar', 'Edit')} · B`; pen.setAttribute('aria-label', T('Editar', 'Edit')); pen.onclick = enter;
        story.setAttribute('aria-label', T('La historia', 'The story'));
        const back = el('button', 'lv-undo', '↩'); back.title = '⌘Z'; back.setAttribute('aria-label', T('Deshacer', 'Undo')); back.onclick = revert;
        const more = el('button', 'lv-more', '🔍'); more.setAttribute('aria-label', T('Buscar', 'Search')); more.onclick = find;
        const day = el('label', 'lv-sun', '<span>☀️</span><input type="range" min="0" max="1" step="0.01" value="0.5"><span>🌙</span>'); const range = day.querySelector('input'); range.setAttribute('aria-label', T('Hora', 'Time')); let before = null;
        range.oninput = () => { sun = +range.value; if (!TOWN) { const id = mine(); if (!id) return; if (before === null) before = MyMaps.rules(id).hour; MyMaps.tune(id, { hour: sun }); } keep(); };
        range.onchange = () => { if (TOWN) return; const was = before, id = mapId(); before = null; did(() => { MyMaps.tune(id, { hour: was }); sun = typeof was === 'number' ? was : MapPresets.hourOf(MyMaps.rules(id).mood || 'sunset'); range.value = sun; }); };
        const play = el('button', 'lv-play', '▶'); play.title = 'B'; play.setAttribute('aria-label', T('Jugar', 'Play')); play.onclick = leave;
        const row = el('div', 'lv-row'); dock.append(back, row, more, day, play); bar();
        sheet.innerHTML = `<input type="text" placeholder="🔍" aria-label="${T('Buscar', 'Search')}"><div class="lv-all"></div>${TOWN ? `<button class="lv-reset">↺ ${T('Pueblo original', 'Original town')}</button>` : ''}`;
        sheet.querySelector('input').oninput = search; if (TOWN) sheet.querySelector('.lv-reset').onclick = () => { if (sheet.dataset.sure) { clearTimeout(later); localStorage.removeItem(KEY); location.reload(); } else { sheet.dataset.sure = 1; sheet.querySelector('.lv-reset').textContent = T('¿Seguro? Toca otra vez', 'Sure? Touch again'); } };
        maps.innerHTML = `<div class="lv-list"></div><div class="lv-foot"><a href="map/">🧱 ${T('Calles y suelo', 'Streets and ground')}</a><button class="lv-reset"></button></div>`;
        maps.querySelector('.lv-reset').onclick = original; maps.querySelector('a').addEventListener('click', flush);
        root.append(pad, pins, halo, story, opts, sheet, maps, dock, pen); document.body.append(root);
        pad.addEventListener('pointerdown', down); pad.addEventListener('pointermove', move); pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up); pad.addEventListener('contextmenu', (e) => e.preventDefault());
        root.addEventListener('wheel', (e) => { if (!on || e.target.closest('.lv-sheet')) return; e.preventDefault(); view.far *= Math.exp(max(-60, min(60, e.deltaY)) * (e.ctrlKey ? 0.012 : 0.0035)); }, { passive: false });
        ['pointerdown', 'pointermove', 'pointerup', 'mousedown', 'mousemove', 'mouseup', 'touchstart', 'touchmove', 'touchend', 'click', 'wheel'].forEach((n) => root.addEventListener(n, (e) => { if ((on || e.target.closest('.lv-pen')) && !e.target.closest('.lv-maps a')) e.stopPropagation(); }));
        AGI18n.apply && AGI18n.apply(root);
    }
    function find() { maps.classList.remove('on'); sheet.classList.toggle('on'); if (sheet.classList.contains('on')) { pick(null); search(); const i = sheet.querySelector('input'); if (matchMedia('(hover:hover)').matches) i.focus(); } }
    function revert() { const f = undo.pop(); if (f) { pick(null); f(); dirty.things = true; keep(); } root.classList.toggle('can-undo', !!undo.length); }
    window.addEventListener('keydown', (e) => {
        if (e.code === 'KeyB' && world() && !e.metaKey && !e.ctrlKey && !(e.target.matches && e.target.matches('input:not([type=range]), textarea, select')) && !document.querySelector('dialog[open]')) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) (on ? leave : enter)(); return; }
        if (!on || e.code === 'Tab') return;
        const typing = e.target.matches && e.target.matches('.lv-sheet input'); if (typing && e.code !== 'Escape') { e.stopImmediatePropagation(); return; }
        if (e.target.closest && e.target.closest('.lv button, .lv a, .lv-sun') && /^(Enter|Space|Arrow)/.test(e.code)) { e.stopImmediatePropagation(); return; }
        e.stopImmediatePropagation(); const c = e.code, far = view.far * 0.09, go = (a, b) => { view.x += (a * cos(view.turn) + b * sin(view.turn)) * far; view.z += (-a * sin(view.turn) + b * cos(view.turn)) * far; };
        if ((e.metaKey || e.ctrlKey) && c === 'KeyZ') { e.preventDefault(); revert(); } else if (e.metaKey || e.ctrlKey) return;
        else if (c === 'Escape') { if (hand) drop(false); else if (sheet.classList.contains('on') || maps.classList.contains('on')) { sheet.classList.remove('on'); maps.classList.remove('on'); } else if (sel) pick(null); else leave(); }
        else if (c === 'KeyW' || c === 'ArrowUp') go(0, -1); else if (c === 'KeyS' || c === 'ArrowDown') go(0, 1); else if (c === 'KeyA' || c === 'ArrowLeft') go(-1, 0); else if (c === 'KeyD' || c === 'ArrowRight') go(1, 0);
        else if (c === 'KeyQ') view.turn -= PI / 8; else if (c === 'KeyE') view.turn += PI / 8;
        else if (c === 'KeyR' && (hand || sel)) { if (hand) { hand.rot.y += PI / 2; const h = hand.collision.aabb.halfExtents, x = h.x; h.x = h.z; h.z = x; refresh(); } else turn(sel); }
        else if (c === 'KeyC' && sel) copy(sel); else if ((c === 'Delete' || c === 'Backspace') && sel) remove(sel); else if ((c === 'Delete' || c === 'Backspace') && chosen) dropPin(); else if (c === 'Slash') { e.preventDefault(); find(); }
        else if (/^Digit[1-8]$/.test(c)) { const t = deck[+c[5] - 1]; if (t) hold(build(/_\d+$/.test(t) ? t : `${t}_1`)); }
    }, true);
    // The other panels open it with ./?edit
    const asked = !TOWN && /[?&]edit\b/.test(location.search);
    if (asked) { try { sessionStorage.setItem(AGEdition.key('ag_feed'), '1'); } catch (e) { /* the front page opens first */ } history.replaceState(null, '', location.pathname); }
    window.addEventListener('load', () => { mount(); 
        if (TOWN) { const wait = setInterval(() => { if (world() && game().environment._models) { clearInterval(wait); env = game().environment; recall(); dock.querySelector('input').value = sun; document.body.classList.add('live-ready'); } }, 200); return; }
        setInterval(() => document.body.classList.toggle('live-ready', !!world()), 300);
        window.addEventListener('pagehide', flush);
        [document.querySelector('.nav-link[data-page=map]'), document.querySelector('#game-rail a')].forEach((a) => a && a.addEventListener('click', (e) => { e.preventDefault(); begin(); }));
        if (asked) begin();
    });
    window.Live = { begin, get step() { return step; }, enter, leave, get on() { return on; }, get view() { return view; }, get sel() { return sel; }, screen, thingAt, targets };
})();
