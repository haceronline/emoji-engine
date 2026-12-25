// src/net/Net.js
// Playing with others: 👥 in the bar. An invitation is a link; whoever opens it is
// beside you. No accounts, no names, no chat: everyone is an emoji.
//
// Every game that has a place to be in can use it (PLACES). Each person plays their own
// round; what travels is where they are and what their body does, ten times a second.
// The rooms live in server/ (README there). Without a server there is no button.

(function () {
    'use strict';
    if ((document.documentElement.dataset.page || 'play') !== 'play' || AGEdition.shell && window.parent === window) return;

    const SERVER = 'wss://emoji-engine-rooms.onlinehacer.workers.dev';      // the published rooms (server/README.md)
    const near = /^(localhost|127\.0\.0\.1|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname);
    const URL_ = near ? `ws://${location.hostname}:${new URLSearchParams(location.search).get('port') || 8787}` : SERVER;
    if (!URL_) return;

    const T = (es, en) => (AGI18n.lang === 'es' ? es : en), KEY = AGEdition.key('ag_room'), LATE = 230, EVERY = 100;
    const { max, min, hypot, sin, cos, abs } = Math, has = (o, k) => Object.prototype.hasOwnProperty.call(o || {}, k);
    const peers = new Map(), PLACES = ['WALKER', 'DRIFT', 'PLATFORM'];
    let ws = null, code = '', me = null, tries = 0, again = 0, follow = false, sent = '', sentAt = 0, status = 'off';

    // ── Where I am, and what I look like ────────────────────────────────────
    function place() {
        const g = window.game; if (!g || g.demo || !PLACES.includes(g.id) || document.body.classList.contains('ag-feed')) return '';
        const id = g.id === 'PLATFORM' ? g.level : MapService.activeMapId(g.id) || MapPresets.getByMode(g.id)[0].id;
        if (g.id !== 'PLATFORM' && MyMaps.isMine(id)) return `${g.id}:own.${me ? me.id : 0}`;         // nobody else has your map
        return `${g.id}:${id}${g._interiorState && g._interiorState.active ? '.in' : ''}`;
    }
    const pick = (o, keys) => Object.fromEntries(keys.filter((k) => has(o, k)).map((k) => [k, o[k]]));
    const COLORS = ['limb', 'body', 'belly', 'chest', 'shoulder', 'neck', 'head', 'shoes'], COAT = ['head', 'body', 'limb', 'shoes', 'mane'];
    const FACE = { eyeSize: 12, eyeSpacing: 24, eyeHeight: 24, mouthWidth: 40, mouthHeight: 12, mouthY: 28, smile: 2 };
    const mine = () => ({ skin: CONFIG.meta.skin, animal: CONFIG.meta.animal, build: CONFIG.meta.build, height: CONFIG.meta.height, colors: pick(CONFIG.colors, COLORS), coat: CONFIG.meta.coat && pick(CONFIG.meta.coat, COAT),
        face: pick(CONFIG.face, ['style', 'emoji', 'eyeColor', 'mouthColor', ...Object.keys(FACE)]), hat: pick(CONFIG.accessories, ['type', 'color', 'secondaryColor']) });
    /** What came from outside, turned into someone the game can draw. Whatever is not as expected stays as in the factory. */
    const SHIRTS = ['#5b7cfa', '#e0529c', '#2fb980', '#ff8a3d', '#8b5cf6', '#19b5c9', '#e5484d', '#c9a227'];
    function dress(look, id = 0) {
        const F = CONFIG.factory, q = look && typeof look === 'object' ? look : {}, hex = (v, or) => (/^#[0-9a-f]{6}$/i.test(v) ? v : or), n = (v, lo, hi, or) => (typeof v === 'number' && v >= lo && v <= hi ? v : or);
        const c = JSON.parse(JSON.stringify({ colors: F.colors || CONFIG.colors, meta: F.meta || CONFIG.meta, anatomy: CONFIG.anatomy, animation: CONFIG.animation, face: F.face, accessories: F.accessories || { type: 'none', color: '#2A2A2A', secondaryColor: '#F5F5F5' } }));
        c.settings = CONFIG.settings;
        COLORS.forEach((k) => { c.colors[k] = hex((q.colors || {})[k], c.colors[k]); });
        c.meta.skin = AGEdition.on ? 'quadruped' : ['mannequin', 'classic', 'quadruped'].includes(q.skin) ? q.skin : 'mannequin';
        c.meta.animal = AGEdition.on ? 'horse' : has(Quadruped.KINDS, q.animal) ? q.animal : 'dog';
        c.meta.build = n(q.build, 0, 1, 0.5); c.meta.height = n(q.height, 0, 1, 0.5);
        const full = q.coat && COAT.slice(0, 4).every((k) => hex(q.coat[k])); c.meta.coat = full ? Object.fromEntries(COAT.filter((k) => hex(q.coat[k])).map((k) => [k, q.coat[k]])) : null;
        // Straight from the factory everyone is the same: another shirt, or another horse of the stable.
        if (AGEdition.on) { const same = AGEdition.coat(0); if (!c.meta.coat || COAT.every((k) => c.meta.coat[k] === same[k])) c.meta.coat = AGEdition.coat(id % AGEdition.STABLE.length); }
        else if (c.meta.skin !== 'quadruped' && COLORS.every((k) => c.colors[k] === F.colors[k])) ['body', 'belly', 'chest', 'shoulder'].forEach((k) => { c.colors[k] = SHIRTS[id % SHIRTS.length]; });
        const f = q.face || {}; Object.entries(FACE).forEach(([k, top]) => { c.face[k] = n(f[k], /Size|Spacing|Width|mouthHeight/.test(k) ? 0 : -top, top, c.face[k]); });
        c.face.eyeColor = hex(f.eyeColor, c.face.eyeColor); c.face.mouthColor = hex(f.mouthColor, c.face.mouthColor);
        c.face.style = f.style === 'Emoji' || f.style === 'none' || has(AGLook.EXPRESSIONS, f.style) ? f.style : 'Geometric';
        if (c.face.style === 'Emoji') { if (/^\p{Extended_Pictographic}[\p{Extended_Pictographic}\p{Emoji_Modifier}\u200d\ufe0f]{0,6}$/u.test(f.emoji)) c.face.emoji = f.emoji; else c.face.style = 'Geometric'; }      // a face, never words
        const h = q.hat || {}; c.accessories = { type: has(AGLook.HATS, h.type) ? h.type : 'none', color: hex(h.color, '#2A2A2A'), secondaryColor: hex(h.secondaryColor, '#F5F5F5') };
        return c;
    }

    /** The body in this moment, in the order of STATE (server/room.js). */
    function pose() {
        const g = window.game, r = (v, k = 1) => Math.round(v * k) / k, where = place();
        if (!where) return null;
        if (g.vel) { const c = g.character, p = c.position; return [where, 0, r(p.x), r(p.y), r(p.z), r(c.rotation, 100), r(g.vel.x), r(g.vel.z), r(c.wheelRotation, 10), 1, r(c.lean || 0, 100), '', '', '', 0]; }
        const b = g.body, p = b.pos, ride = (g.action && g.action.car) || (g.mundo && g.mundo.car), shield = g.lasts && g.lasts('shield') > 0;
        return [where, 0, r(p.x), r(p.y), r(p.z), r(b.facing, 100), r(b.vx), r(b.vz), r(b.steps), (b.grounded ? 1 : 0) | (shield ? 2 : 0), r(b._flip || 0, 100), b.emote || '', b.character.act || '', ride ? ride.id || StreetLife.kind(ride) : '', ride ? ride.shade || 0 : 0];
    }
    const say = (m) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };
    function report() {
        if (!me) return; const s = pose(); if (!s) { if (sent !== 'none') { sent = 'none'; say({ t: 's', s: ['', Date.now(), 0, 0, 0, 0, 0, 0, 0, 0, 0, '', '', '', 0] }); } else if (Date.now() - sentAt < 4000) return; else say({ t: 's', s: ['', Date.now(), 0, 0, 0, 0, 0, 0, 0, 0, 0, '', '', '', 0] }); sentAt = Date.now(); return; }
        const what = s.join(), t = Date.now(); if (what === sent && t - sentAt < 4000) return;         // still: a word now and then
        sent = what; sentAt = t; s[1] = t; say({ t: 's', s });
    }

    // ── Everyone else ───────────────────────────────────────────────────────
    class Peer {
        constructor({ id, tag, look, s }) { this.id = id; this.tag = tag; this.past = []; this.behind = Infinity; this.wear(look); if (s) this.hear(s); this.sign = el('span', 'net-sign', tag); signs.append(this.sign); }
        wear(look) { this.config = dress(look, this.id); this.body = new Body(new Character(this.config)); this.car = null; }
        hear(s) {
            // Their clock and mine: the quickest word says how far apart they are.
            this.heard = Date.now(); const lag = this.heard - s[1]; this.behind = min(this.behind + 0.5, lag);
            const last = this.past.at(-1);
            if (last && s[1] <= last[1]) return;
            if (last && (last[0] !== s[0] || hypot(last[2] - s[2], last[4] - s[4]) > 700)) this.past = [];      // another place: not a walk
            this.past.push(s); if (this.past.length > 12) this.past.shift();
        }
        get where() { const s = this.past.at(-1); return s ? s[0] : ''; }
        get asleep() { return Date.now() - this.heard > 12000; }
        /** Where they were a moment ago, between two words: always smooth, a little late. */
        now() {
            const l = this.past, t = Date.now() - this.behind - LATE; if (!l.length) return null;
            let i = l.length - 1; while (i > 0 && l[i][1] > t) i--;
            const a = l[i], b = l[i + 1];
            if (!b) { const more = max(0, min(250, t - a[1])) / 1000, s = [...a]; s[2] += a[6] * more; s[4] += a[7] * more; if (t - a[1] > 250 && !this.quiet(a)) { s[6] = s[7] = 0; } return s; }
            const k = max(0, min(1, (t - a[1]) / (b[1] - a[1]))), s = [...(k < 0.5 ? a : b)], mix = (n) => a[n] + (b[n] - a[n]) * k;
            [2, 3, 4, 6, 7, 8].forEach((n) => { s[n] = mix(n); });
            let turn = (b[5] - a[5]) % TWO_PI; if (turn > PI) turn -= TWO_PI; if (turn < -PI) turn += TWO_PI; s[5] = a[5] + turn * k;
            return s;
        }
        quiet(s) { return !s[6] && !s[7]; }
        step(dt) {
            const s = this.now(); this.at = null; if (!s || s[0] !== here) return;
            const b = this.body; this.at = { x: s[2], y: s[3], z: s[4] }; this.s = s;
            if (window.game.vel) return;
            b.pos.set(s[2], s[3], s[4]); b.facing = s[5]; b.vx = s[6]; b.vz = s[7]; b.vy = 0; b.steps = s[8]; b.grounded = !!(s[9] & 1); b._flip = s[10];
            const known = (m) => (m && (has(Mannequin.MOVES, m) || has(b.character.animator.clips, m)) ? m : null);
            b.emote = s[11].startsWith('m:') ? (known(s[11].slice(2)) ? s[11] : null) : known(s[11]) || (/^(WAVE|DANCE|CELEBRATE)$/.test(s[11]) ? s[11] : null);
            b.animate(dt, { act: s[13] ? 'sit' : known(s[12]) });
        }
        draw() {
            if (!this.at) return; const s = this.s, b = this.body, p = this.at, cam = _renderer._curCamera, far = hypot(p.x - cam.eyeX, p.z - cam.eyeZ); if (far > 5200) return;
            if (window.game.vel) { this.race(s); return; }
            const id = /^(Car|Pickup|Lowrider)_1$/.test(s[13]) && AGBake.definition(s[13]) ? s[13] : '';
            if (id) {
                const k = MapZones.sizeOf('Car_1'), tall = AGShapes.size(AGBake.definition(id).model).h * k;
                push(); translate(p.x, p.y, p.z); rotateY(s[5]); push(); scale(k); noStroke(); fill(255); ambientMaterial(255); model(AGBake.asset(id, max(0, Math.floor(s[14])) % 4)); pop(); translate(0, 6 - tall, 0); b.character.display(); pop();
                this.high = tall;
            } else { b.draw(); this.high = 0; if (!b.grounded) { const f = window.game.getFloorHeightAt; if (f) window.game.blob(p.x, f.call(window.game, p.x, p.z), p.z, 34); } }
            if (s[9] & 2 && window.AGPowers && AGPowers.shieldAt) AGPowers.shieldAt(p);
        }
        race(s) {
            const c = this.car || (this.car = new Car(this.config)), v = hypot(s[6], s[7]);
            if (AGEdition.on) { push(); translate(s[2], s[3], s[4]); rotateY(s[5]); rotateZ(s[10] * 0.16); scale(1.29); Quadruped.draw('horse', v > 20 ? 'run' : 'stand', millis() / 1000 + this.id, s[8] * 10 * 1.9 / 430, { coat: this.config.meta.coat, face: this.config.face, hat: this.config.accessories, build: this.config.meta.build, chain: true, memo: this.memo || (this.memo = {}) }); pop(); return; }
            c.position.set(s[2], s[3], s[4]); c.rotation = s[5]; c.lean = s[10]; c.wheelRotation = s[8]; c.speed = v; c.state = v > 40 ? 'RUN' : 'IDLE';
            push(); translate(s[2], s[3], s[4]); scale(1.95); translate(-s[2], -s[3], -s[4]); c.display(); pop();
        }
    }
    let here = '';
    /** Nobody from outside can stop the game: who breaks something is no longer drawn. */
    const safely = (p, what) => { if (p.broken) return; try { what(); } catch (e) { p.broken = true; p.at = null; console.warn('[Net]', e.message); } };
    const tick = Game.prototype.tick;
    Game.prototype.tick = function (dt) { tick.call(this, dt); if (this !== window.game || !me) return; here = place(); peers.forEach((p) => safely(p, () => p.step(dt))); };
    // Every game draws its effects last: that is when the others are drawn.
    const last = GameFx.prototype.draw;
    GameFx.prototype.draw = function () {
        const g = window.game;
        if (me && g && g.fx === this && here) { peers.forEach((p) => safely(p, () => p.draw())); label(); }
        last.call(this);
    };
    function label() {
        const box = document.querySelector('canvas.p5Canvas').getBoundingClientRect(), k = box.width / width, race = !!window.game.vel;
        peers.forEach((p) => {
            let show = false;
            if (p.at) {
                const cam = _renderer._curCamera, ax = cam.centerX - cam.eyeX, az = cam.centerZ - cam.eyeZ, ahead = (p.at.x - cam.eyeX) * ax + (p.at.z - cam.eyeZ) * az > 0;
                const q = ahead && screenPosition(p.at.x, p.at.y - (race ? 150 : 200) - (p.high || 0), p.at.z);
                if (q && Number.isFinite(q.x) && q.x > 0 && q.x < width && q.y > 0 && q.y < height) { show = true; p.sign.style.transform = `translate(${box.left + q.x * k}px,${box.top + q.y * k}px)`; }
            }
            p.sign.classList.toggle('on', show); if (show) p.sign.textContent = p.asleep ? '💤' : p.tag;
        });
    }

    // On the little map too.
    [WalkerGame, DriftGame].forEach((G) => { const was = G.prototype.blips; if (was) G.prototype.blips = function () { return [...was.call(this), ...blips()]; }; });
    const blips = () => [...peers.values()].filter((p) => p.at).map((p) => ({ x: p.at.x, z: p.at.z, icon: p.tag }));

    // ── The connection ──────────────────────────────────────────────────────
    const make = () => { const abc = 'abcdefghjkmnpqrstuvwxyz23456789'; return [...crypto.getRandomValues(new Uint8Array(10))].map((n) => abc[n % abc.length]).join(''); };
    /** The room of everybody. If it is full there is another one beside it. */
    let open = 0;
    const lobby = () => `open-${AGEdition.on ? 'caballo' : 'engine'}-${open + 1}`;
    function enter(to, come = false) {
        leave(true); code = to; follow = come; tries = 0; if (!/^open-/.test(to)) open = 0;
        try { sessionStorage.setItem(KEY, to); } catch (e) { /* only until this page closes */ }
        connect();
    }
    function connect() {
        clearTimeout(again); status = 'wait'; paint();
        const s = ws = new WebSocket(`${URL_}/room/${code}`);
        // A room that does not answer is as good as a closed one: try again.
        let answered = false; const mute = setTimeout(() => { if (s === ws && !answered) { s.onclose({ code: 0 }); s.close(); } }, 9000);
        s.onopen = () => { if (s === ws) say({ t: 'hi', look: mine() }); };
        s.onmessage = (e) => { if (s !== ws) return; let m; try { m = JSON.parse(e.data); } catch (q) { return; } answered = true; hear(m); };
        s.onclose = (e) => {
            clearTimeout(mute); if (s !== ws) return; ws = null; clear();
            if (e.code === 4001 && /^open-/.test(code) && open < 30) { open += 1; enterOpen(); return; }
            if (e.code === 4001) { leave(); toast(T('Sala llena', 'The room is full')); return; }
            status = 'wait'; paint(); again = setTimeout(connect, min(15000, 700 * 2 ** tries++) * (0.7 + Math.random() * 0.6));
        };
    }
    function enterOpen() { const n = open; enter(lobby()); open = n; }
    function clear() { me = null; sent = ''; peers.forEach((p) => p.sign.remove()); peers.clear(); }
    function leave(soft = false) {
        clearTimeout(again); const s = ws; ws = null; if (s) s.close(); clear(); status = 'off'; code = '';
        if (!soft) { open = 0; try { sessionStorage.removeItem(KEY); } catch (e) { /* nothing kept */ } }
        paint();
    }
    function hear(m) {
        if (m.t === 'you') { clear(); me = { id: m.id, tag: m.tag }; tries = 0; status = 'on'; m.all.forEach((p) => peers.set(p.id, new Peer(p))); if (follow) { follow = false; const p = [...peers.values()].find((q) => q.where); if (p) join(p); } }
        else if (m.t === 'in') { const p = peers.get(m.id); if (p) p.wear(m.look); else { peers.set(m.id, new Peer(m)); toast(`${m.tag} 👋`); if (window.game) window.game.sound('collect'); } }
        else if (m.t === 'out') { const p = peers.get(m.id); if (p) { p.sign.remove(); peers.delete(m.id); toast(`${p.tag} 💨`); } }
        else if (m.t === 's') { m.l.forEach(([id, ...s]) => { const p = peers.get(id); if (p) { const was = p.where; p.hear(s); if (was !== p.where) paint(); } }); return; }
        else if (m.t === 'e') { did(m); return; }
        paint();
    }
    function did({ id, e, p: where, x, z }) {
        const p = peers.get(id), g = window.game; if (!p) return;
        if (e === 'win') { toast(`${p.tag} ${AGEdition.on ? '🏆' : '👑'}`); return; }
        if (e === 'hey') { toast(`${p.tag} 👋`); return; }
        if (e !== 'push' || !here || where !== here || !g.body || !g.started || g.over) return;
        if (g.fx.wave) g.fx.wave(x, g.body.pos.y, z, '#ffffff');
        const b = g.body, dx = b.pos.x - x, dz = b.pos.z - z, d = hypot(dx, dz) || 1;
        if (d > 620 || g.id === 'PLATFORM' || g.lasts && g.lasts('shield') > 0 || performance.now() - (did.at || -9e9) < 1500) return;
        did.at = performance.now(); const k = 900 * (1 - d / 900); b.vx += dx / d * k; b.vz += dz / d * k; b.vy = -380; b.grounded = false; b.launched = true; g.sound('hit'); g.fx.hit(9, 0);
    }
    /** Go where someone is: their game, their map, beside them. */
    function join(p) {
        const [mode, id = ''] = p.where.split(':'), to = id.replace(/\.in$/, ''), preset = mode !== 'PLATFORM' && MapPresets.getById(to);
        if (!PLACES.includes(mode) || !GameRegistry.has(mode) || (mode === 'PLATFORM' ? !/^\d{1,2}$/.test(to) : !preset || preset.mode !== mode)) { toast(T(`${p.tag} está en otro lado`, `${p.tag} is somewhere else`)); return; }
        try { sessionStorage.setItem(AGEdition.key('ag_feed'), '1'); } catch (e) { /* the front page once more */ }
        document.body.classList.remove('ag-feed');
        if (window.Live && window.Live.on) window.Live.leave();
        if (window.game.id !== mode || window.game.demo) { CONFIG.gameMode = mode; window.dispatchEvent(new CustomEvent('antigravity-game-change', { detail: { mode } })); }
        let left = 80; (function wait() {
            const g = window.game; if (!(g && g.id === mode && !g.demo && (mode === 'PLATFORM' || window.__mapSelector && g.environment))) { if (left--) setTimeout(wait, 80); return; }
            if (mode === 'PLATFORM') { if (g.level !== +to) g.loadLevel(+to); }
            else if (!place().startsWith(`${mode}:${to}`)) window.__mapSelector.applyPreset(preset);
            if (mode === 'WALKER') setTimeout(() => { const s = p.past.at(-1); if (!s || /\.in$/.test(s[0]) || !g.body) return; const at = g.environment.resolveCircleBlocksXZ(s[2] + 110, s[4] + 40, 40); g.body.place(at.x, g.getFloorHeightAt(at.x, at.z), at.z, g.body.facing); g.camera._cut = true; }, 150);
        })();
    }

    // ── 👥 ──────────────────────────────────────────────────────────────────
    const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
    const button = el('button', 'nav-icon-btn nav-glyph', '👥<b></b>'), card = el('div', '', ''), signs = el('div'), said = el('div');
    button.id = 'net-btn'; card.id = 'net-card'; card.setAttribute('role', 'dialog'); signs.id = 'net-signs'; signs.setAttribute('aria-hidden', 'true'); said.id = 'net-said'; said.setAttribute('role', 'status');
    function toast(text) { const e = el('p'); e.textContent = text; said.append(e); while (said.children.length > 3) said.firstChild.remove(); setTimeout(() => e.remove(), 3200); }
    const link = () => { const u = new URL(AGEdition.on ? 'caballo/' : './', document.baseURI); u.search = `?room=${code}`; return u.href; };
    async function invite() {
        if (!code || /^open-/.test(code)) enter(make());
        const url = link(), text = AGEdition.on ? 'MODO CABALLO 🐴' : 'Emoji Engine 🧊';
        if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title: text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
        try { await navigator.clipboard.writeText(url); toast(T('🔗 Enlace copiado', '🔗 Link copied')); } catch (e) { const i = card.querySelector('input'); if (i) { i.hidden = false; i.select(); } }
    }
    function paint() {
        const n = peers.size; button.querySelector('b').textContent = n ? n + 1 : ''; button.dataset.state = status; button.title = T('Jugar con otros', 'Play with others'); button.setAttribute('aria-label', button.title);
        card.setAttribute('aria-label', button.title); card.textContent = '';
        if (status !== 'off') {
            const row = el('div', 'net-row'), self = el('span', 'net-who me'); self.textContent = me ? me.tag : '⏳'; self.title = T('Tú', 'You'); row.append(self);
            peers.forEach((p) => { const b = el('button', 'net-who'), at = p.where.split(':')[0], def = at && GameRegistry.get(at); b.textContent = p.tag; b.title = T(`Ir con ${p.tag}`, `Go to ${p.tag}`); b.setAttribute('aria-label', b.title); if (p.where && p.where !== place() && def) { const i = el('i'); i.textContent = def.emoji; b.append(i); } b.onclick = () => { show(false); join(p); }; row.append(b); });
            card.append(row);
        }
        const act = (icon, name, run, on) => { const b = el('button', `net-do${on ? ' on' : ''}`), i = el('i'), s = el('span'); i.textContent = icon; s.textContent = name; b.append(i, s); b.onclick = run; card.append(b); };
        act('🔗', T('Invitar', 'Invite'), invite);
        if (/^open-/.test(code)) act('🌍', T('Con todos', 'With everyone'), () => {}, true); else act('🌍', T('Con todos', 'With everyone'), () => { open = 0; enter(lobby(), true); });
        if (status !== 'off') { act('🚪', T('Salir', 'Leave'), () => { leave(); show(false); }); const i = el('input'); i.readOnly = true; i.hidden = true; i.value = link(); i.setAttribute('aria-label', T('Enlace', 'Link')); card.append(i); }
    }
    const show = (yes) => { card.classList.toggle('open', yes); button.setAttribute('aria-expanded', yes); if (yes) paint(); };
    button.onclick = () => show(!card.classList.contains('open'));
    window.addEventListener('pointerdown', (e) => { if (!card.contains(e.target) && !button.contains(e.target)) show(false); }, true);
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && card.classList.contains('open')) { e.stopPropagation(); show(false); button.focus(); } }, true);

    window.addEventListener('ag-round-over', (e) => { if (e.detail.win) say({ t: 'e', e: 'win' }); });
    window.addEventListener('pagehide', () => { const s = ws; ws = null; if (s) s.close(); });
    window.addEventListener('pageshow', (e) => { if (e.persisted && code) connect(); });
    window.addEventListener('online', () => { if (status === 'wait') { tries = 0; connect(); } });
    setInterval(report, EVERY);

    window.addEventListener('DOMContentLoaded', () => {
        const css = el('link'); css.rel = 'stylesheet'; css.href = 'src/net/net.css'; document.head.append(css);
        document.body.append(signs, said, card);
        (function hang() { const bar = document.getElementById('nav-actions'); if (bar) bar.prepend(button); else setTimeout(hang, 50); })();
        paint();
    });
    window.addEventListener('load', () => {
        const q = new URLSearchParams(location.search), asked = q.get('room'); let kept = null; try { kept = sessionStorage.getItem(KEY); } catch (e) { /* none */ }
        if (asked) { q.delete('room'); const rest = q.toString(); history.replaceState(null, '', location.pathname + (rest ? `?${rest}` : '') + location.hash); }
        const to = /^[a-z0-9-]{4,40}$/.test(asked) ? asked : kept; if (!to) return;
        if (/^open-/.test(to)) open = max(0, (parseInt(to.split('-').at(-1), 10) || 1) - 1);
        const n = open; (function wait() { if (window.game && window.__mapSelector) { enter(to, !!asked); open = n; } else setTimeout(wait, 100); })();
    });
    window.Net = { enter, leave, invite, join, say, blips, peers, get me() { return me; }, get code() { return code; }, get status() { return status; }, did: (e) => say({ t: 'e', e }) };
})();
