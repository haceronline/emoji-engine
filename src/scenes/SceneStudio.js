// src/scenes/SceneStudio.js
// CINEMATIC: place people and things, frame it shot by shot, play it, export it.
// Or start from a video: people become mannequins and the cuts become shots.
//
// It is one more game: same menu, goals and result as the others (GameShell.js
// talks to it through `window.game`, made in _asGame). The player can also act:
// T starts a take and the arrows, Shift and Space move the person live.
//
// The bright frame on screen is what the shot's camera sees. Dragging the empty set
// moves that camera; dragging a person or a thing moves it along the floor.
// World space here is y-up (see Mannequin.js); p5 gets -y.

const SCENE_KEY = AGEdition.key('scene_studio');
const SCENE_LOOKS = {
    world: { name: 'Your world', top: [62, 118, 204], bottom: [242, 222, 204], floor: [122, 128, 140], fog: 5600 },
    green: { name: 'Green screen', flat: [0, 177, 64] },
    studio: { name: 'Studio', top: [15, 16, 20], bottom: [58, 61, 71], floor: [58, 61, 70], fog: 2600 },
    white: { name: 'White', top: [225, 228, 233], bottom: [240, 241, 243], floor: [206, 208, 212], fog: 2600 },
    day: { name: 'Day', top: [92, 150, 214], bottom: [206, 226, 240], floor: [122, 128, 140], fog: 5200 },
    sunset: { name: 'Sunset', top: [52, 80, 142], bottom: [236, 172, 132], floor: [96, 92, 104], fog: 4200 }
};
const SCENE_ASPECTS = { '16:9': 16 / 9, '9:16': 9 / 16, '1:1': 1, '4:5': 4 / 5, '2.39:1': 2.39 };
const SCENE_COLORS = ['#f07a2b', '#eceae4', '#4b7bf0', '#f2bd42', '#e0529c', '#8b93a1', '#2f3138'];
const SCENE_CAMERAS = [
    ['still', 'Still'], ['push', 'Push in'], ['pull', 'Pull back'], ['left', 'Slide left'], ['right', 'Slide right'],
    ['orbitL', 'Orbit left'], ['orbitR', 'Orbit right'], ['up', 'Rise'], ['custom', 'Custom']
];
const SCENE_LENSES = [[24, 'Wide · 24'], [35, 'Natural · 35'], [50, 'Close · 50'], [85, 'Portrait · 85']];
// Moves of your own character for each mannequin move
const SCENE_ME = { stand: 'IDLE', walk: 'WALK', run: 'RUN', wave: 'WAVE', dance: 'DANCE', cheer: 'CELEBRATE' };

// What someone can do while they act, on keys 1 to 9
const SCENE_ACTS = ['wave', 'talk', 'phone', 'point', 'look', 'dance', 'cheer', 'sit', 'push'];
const SCENE_FPS = 20;

const scClamp = (v, a, b) => Math.max(a, Math.min(b, v));
const scMix = (a, b, k) => a + (b - a) * k;

class SceneStudio {
    constructor() {
        this.time = 0;
        this.playing = false;
        this.view = 'start';                  // start | end | top
        this.selected = null;                 // { kind: 'people' | 'objects', id }
        this.history = [];
        this.sets = new SceneRenderer();
        this.me = new Character(CONFIG);
        this.input = new InputManager();
        document.body.classList.add('sc');
        this.models = {};
        AssetRegistry.ensureDefaults();
        AssetRegistry.getAll().forEach((a) => { this.models[a.id.replace(/_1$/, '')] = a; });
        const saved = AGStorage.getLocal(SCENE_KEY);
        this.scene = this._valid(saved) ? saved : this._fresh('stairs');
        this._buildUI();
        this._bindStage();
        this._asGame();
        this.layout();
        this._changed(false);
    }

    // ── One of the games ────────────────────────────────────────────────────
    _asGame() {
        const studio = this, list = SceneTemplates.list;
        this.done = {};                       // what the director has done with this movie
        window.game = {
            id: 'SCENES', started: false, over: false, input: this.input,
            get level() { return Math.max(0, list.findIndex((t) => t.id === studio.scene.id)); },
            levels: () => list,
            loadLevel: (i) => studio.loadMovie(list[i].id),
            begin: () => studio.loadMovie(list[window.game.level].id),
            hud: () => ({ note: studio._mission() }),
            resume() { this.over = false; }
        };
    }

    loadMovie(id) {
        this.scene = this._fresh(id);
        this.time = 0; this.selected = null; this.view = 'start'; this.playing = false; this.done = {};
        window.game.over = false;
        this.layout();
        this._changed();
        window.dispatchEvent(new CustomEvent('ag-round-ready'));
        if (window.__mapSelector) window.__mapSelector.render();
    }

    // The next thing to try, one at a time.
    _mission() {
        const g = window.game, d = this.done;
        if (this.act) return this.act.wait > 0 ? String(Math.ceil(this.act.wait)) : `● ${(this.act.dur - this.act.t).toFixed(1)}`;
        if (this.playing || this.recorder || g.over || d.wrapped) return '';
        const touch = matchMedia('(pointer: coarse)').matches;
        if (!d.act) return touch ? '1/3 🎭' : '1/3 🎭 T';
        if (!d.camera) return '2/3 👆 🎥';
        return '3/3 ▶ 🍿';
    }

    _wrap() {
        const d = this.done, g = window.game;
        if (!d.act || d.wrapped || g.over) return;
        d.wrapped = g.over = true;
        this.playing = false;
        AGAudio.play('victory');
        const next = g.level + 1;
        window.dispatchEvent(new CustomEvent('ag-round-over', { detail: {
            mode: 'SCENES', win: true, level: `SCENES/${g.level}`, emoji: '🍿', stats: [['Shots', this.scene.shots.length], ['Seconds', this.length.toFixed(1)]],
            goals: [['Act a take', true], ['Place the camera yourself', !!d.camera], ['Use 3 shots or more', this.scene.shots.length >= 3]],
            again: ['Keep editing', () => { g.over = false; }], extra: ['Save the video', () => { g.over = false; this.exportVideo(); }],
            next: next < SceneTemplates.list.length ? () => g.loadLevel(next) : null
        } }));
        this._refresh();
    }

    // ── Acting ──────────────────────────────────────────────────────────────
    // The person is moved live while the shot runs; what they do is kept as a
    // list of [x, y, z, turn, move, stride], SCENE_FPS per second.
    startAct() {
        if (this.busy || this.recorder || this.act) return;
        if (!this.selected || this.selected.kind !== 'people') {
            const { i } = this.at(this.time), here = this.scene.people.find((p) => !this.takeOf(p, i).off);
            if (here) this.selected = { kind: 'people', id: here.id }; else this.addPerson('me');
        }
        const person = this.item(), { i, shot } = this.at(this.time);
        this.time = this.startOf(i);
        this.view = 'start';
        this.playing = false;
        const spot = this._where('people', person), was = this.takeOf(person, i), at = was.track || was.acted ? spot : was;
        this.body = this.body || new Body(this.me, { speed: 130, sprint: 300, jumpSpeed: 560, accel: 14 });
        this.body.place(at.x, 0, at.z, was.rot || 0);
        this.body.steps = 0;
        this.act = { person, shot, start: this.time, wait: 3, t: 0, dur: shot.dur, frames: [], emote: null };
        if (this.video) this.video.pause();
        document.body.classList.add('sc-acting');
        if (window.__mobileControls) window.__mobileControls._onMode();
        this.input.release();
        this.layout();
        this._refresh();
    }

    _emote(move) { if (this.act) { this.act.emote = this.act.emote === move ? null : move; AGAudio.play('tick'); this._showEmotes(); } }

    _actFrame(dt) {
        const a = this.act, b = this.body, input = this.input;
        input.update();
        if (a.wait > 0) {
            const was = Math.ceil(a.wait);
            a.wait -= dt;
            if (Math.ceil(a.wait) !== was) AGAudio.play(a.wait > 0 ? 'tick' : 'objective');
        } else {
            a.t = Math.min(a.dur, a.t + dt);
            this.time = Math.min(a.start + a.t, a.start + a.dur - 1e-4);
        }
        SCENE_ACTS.forEach((m, n) => { if (input.tap(`Digit${n + 1}`)) this._emote(m); });
        const s = input.getAxisInput(), amount = Math.min(1, s.mag()), turn = this.cameraAt(this.time).yaw + Math.PI - Math.atan2(s.x, s.y);
        if ((amount > 0.1 || input.tap('Space')) && a.emote && a.emote !== 'push') { a.emote = null; this._showEmotes(); }
        b.update(dt, { x: Math.sin(turn), z: Math.cos(turn), amount: amount > 0.08 ? amount : 0 }, { floor: () => 0 }, { sprint: input.getRun(), jump: input.tap('Space'), jumpHeld: input.getJump() });
        if (b.jumped) AGAudio.play('jump');
        const pace = b.pace, low = input.held('KeyC');
        const move = !b.grounded ? (b.vy > 120 ? 'fall' : 'jump') : pace > 200 ? 'run' : pace > 12 ? (low ? 'sneak' : a.emote === 'push' ? 'push' : 'walk') : low ? 'crouch' : a.emote || 'stand';
        a.now = [b.pos.x, -b.pos.y, b.pos.z, b.facing, move, b.steps / (Mannequin.MOVES[move].stride || 150)];
        if (a.wait <= 0) while (a.frames.length <= a.t * SCENE_FPS) a.frames.push(a.now.map((v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v)));
        input.endFrame();
        if (a.t >= a.dur) this.endAct(true);
    }

    endAct(keep) {
        const a = this.act;
        if (!a) return;
        this.act = null;
        document.body.classList.remove('sc-acting');
        this.input.release();
        this.time = a.start;
        if (keep) {
            a.person.takes[a.shot.id] = { x: a.frames[0][0], z: a.frames[0][2], rot: a.frames[0][3], move: 'acted', acted: { fps: SCENE_FPS, frames: a.frames } };
            this.done.act = true;
            AGAudio.play('collect');
            AGStage.toast('Good take!');
            this.view = 'start';
        }
        this.layout();
        this._changed(keep);
        if (keep) { this.playing = true; this._one = a.start + a.dur; this.layout(); this._refresh(); }      // watch it once
    }

    _actedAt(acted, local) {
        const { fps, frames } = acted, f = local * fps, a = scClamp(Math.floor(f), 0, frames.length - 1), b = Math.min(a + 1, frames.length - 1), k = scClamp(f - a, 0, 1);
        const A = frames[a], B = frames[b];
        let turn = (B[3] - A[3]) % (Math.PI * 2);
        if (turn > Math.PI) turn -= Math.PI * 2;
        if (turn < -Math.PI) turn += Math.PI * 2;
        // The move before this one, if it changed a moment ago: melt out of it.
        let from = null, since = 0;
        for (let n = 1; n <= 3 && a - n >= 0; n++) if (frames[a - n][4] !== A[4]) { from = frames[a - n][4]; since = (n - 1 + k) / 3; break; }
        return { x: scMix(A[0], B[0], k), y: scMix(A[1], B[1], k), z: scMix(A[2], B[2], k), rot: A[3] + turn * k, move: A[4], step: A[4] === B[4] ? scMix(A[5], B[5], k) : A[5], from, since };
    }

    _actedJoints(s, time) {
        const pose = (m) => { const j = Mannequin.pose(m, time, s.step); return m === 'jump' || m === 'fall' ? Mannequin.ground(j, 0) || j : j; };
        let j = pose(s.move);
        if (s.from) j = Mannequin.blend(pose(s.from), j, s.since);
        return Mannequin.place(j, s.x, s.y, s.z, s.rot);
    }

    // ── Data ────────────────────────────────────────────────────────────────
    _valid(s) { return !!(s && Array.isArray(s.people) && Array.isArray(s.objects) && Array.isArray(s.shots) && s.shots.length); }

    _uid() { return Math.random().toString(36).slice(2, 8); }

    _fresh(id) {
        const s = SceneTemplates.get(id);
        [...s.people, ...s.objects].forEach((o) => { o.id = this._uid(); });
        return s;
    }

    get length() { return this.scene.shots.reduce((sum, s) => sum + s.dur, 0); }

    /** Which shot is on at a time, and how far into it. */
    at(time) {
        let start = 0;
        const shots = this.scene.shots;
        for (let i = 0; i < shots.length; i++) {
            if (time < start + shots[i].dur || i === shots.length - 1) return { i, shot: shots[i], start, local: scClamp(time - start, 0, shots[i].dur) };
            start += shots[i].dur;
        }
        return null;
    }

    get shot() { return this.at(this.time).shot; }

    startOf(index) { return this.scene.shots.slice(0, index).reduce((sum, s) => sum + s.dur, 0); }

    /** What a person does in a shot: its own take, or where the last one left them. */
    takeOf(person, index) {
        for (let i = index; i >= 0; i--) {
            const take = person.takes[this.scene.shots[i].id];
            if (!take) continue;
            if (i === index) return take;
            const after = { ...take };
            if (take.track) return { ...take, off: true };
            if (take.acted) { const end = take.acted.frames[take.acted.frames.length - 1]; return { x: end[0], z: end[2], rot: end[3], move: ['walk', 'run', 'sneak', 'jump', 'fall', 'push'].includes(end[4]) ? 'stand' : end[4] }; }
            if (take.to) { after.rot = Math.atan2(take.to.x - take.x, take.to.z - take.z); after.x = take.to.x; after.z = take.to.z; delete after.to; if (Mannequin.MOVES[take.move] && Mannequin.MOVES[take.move].stride) after.move = 'stand'; }
            return after;
        }
        const first = this.scene.shots.find((s) => person.takes[s.id]);
        return first ? { ...person.takes[first.id], off: !!person.takes[first.id].track || person.takes[first.id].off } : { x: 0, z: 0, rot: 0, move: 'stand' };
    }

    /** The take to change: makes this shot's own copy if it was inherited. */
    editTake(person) {
        const { i, shot } = this.at(this.time);
        if (!person.takes[shot.id]) person.takes[shot.id] = { ...this.takeOf(person, i) };
        return person.takes[shot.id];
    }

    item(sel = this.selected) { return sel ? this.scene[sel.kind].find((o) => o.id === sel.id) : null; }

    _changed(remember = true) {
        const json = JSON.stringify(this.scene);
        if (remember || !this.history.length) {
            if (this.history[this.history.length - 1] !== json) this.history.push(json);
            if (this.history.length > 40) this.history.shift();
        }
        try { AGStorage.setLocal(SCENE_KEY, this.scene); } catch (e) { AGStage.toast('Too big to save here. Export it before you close.'); }
        this.time = Math.min(this.time, this.length);
        this._refresh();
        clearTimeout(this._thumbTimer);
        this._thumbTimer = setTimeout(() => { this._thumbs = this.scene.shots.map((_, i) => i); }, 350);
    }

    undo() {
        if (this.history.length < 2) return;
        this.history.pop();
        this.scene = JSON.parse(this.history[this.history.length - 1]);
        if (!this.item()) this.selected = null;
        this._changed(false);
    }

    // ── Camera ──────────────────────────────────────────────────────────────
    static endFor(move, from) {
        const to = { ...from }, side = from.dist * 0.45;
        const slide = (k) => { to.x += Math.cos(from.yaw) * k; to.z -= Math.sin(from.yaw) * k; };
        if (move === 'push') to.dist *= 0.72;
        if (move === 'pull') to.dist *= 1.38;
        if (move === 'left') slide(-side);
        if (move === 'right') slide(side);
        if (move === 'orbitL') to.yaw -= 0.7;
        if (move === 'orbitR') to.yaw += 0.7;
        if (move === 'up') { to.pitch = Math.min(1.3, to.pitch + 0.4); to.y *= 0.9; }
        return to;
    }

    cameraAt(time) {
        const { shot, local } = this.at(time);
        if (shot.move === 'still' || !shot.to) return shot.from;
        const p = local / shot.dur, k = p * p * (3 - 2 * p), out = {};
        Object.keys(shot.from).forEach((n) => { out[n] = scMix(shot.from[n], shot.to[n], k); });
        return out;
    }

    static eye(c) {
        return { x: c.x + c.dist * Math.cos(c.pitch) * Math.sin(c.yaw), y: c.y + c.dist * Math.sin(c.pitch), z: c.z + c.dist * Math.cos(c.pitch) * Math.cos(c.yaw) };
    }

    get liveCamera() { return this.view === 'top' && !this.playing && !this.recorder ? this.over : this.cameraAt(this.time); }

    /** Change the framing the user is looking at. */
    _aim(change) {
        if (this.view !== 'top') this.done.camera = true;
        if (this.view === 'top') { change(this.over); return; }
        const { shot, i } = this.at(this.time);
        const end = this.view === 'end' && shot.move !== 'still';
        this.time = this.startOf(i) + (end ? shot.dur - 1e-4 : 0);
        this.view = end ? 'end' : 'start';
        const camera = end ? shot.to : shot.from;
        change(camera);
        camera.pitch = scClamp(camera.pitch, -0.3, 1.5);
        camera.dist = scClamp(camera.dist, 60, 3000);
        if (end) shot.move = 'custom';
        else if (shot.move !== 'custom' && shot.move !== 'still') shot.to = SceneStudio.endFor(shot.move, shot.from);
    }

    setView(view) {
        const { i, shot } = this.at(this.time);
        this.playing = false;
        this.view = view;
        if (view === 'top') this.over = this.over || { x: 0, y: 0, z: 0, yaw: 0.35, pitch: 0.95, dist: 1300, fov: SceneTemplates.lens(35) };
        else this.time = this.startOf(i) + (view === 'end' ? shot.dur - 1e-4 : 0);
        this._refresh();
    }

    // ── Drawing ─────────────────────────────────────────────────────────────
    /** The animal this actor is, or null for people. */
    animalOf(person) { return person.who === 'me' ? (CONFIG.meta.skin === 'quadruped' ? Quadruped.mine(CONFIG).kind : null) : person.animal || null; }

    // Where an animal is and what it does; people have joints instead.
    _animalAt(person, time) {
        const { i, shot, local } = this.at(time), take = this.takeOf(person, i);
        if (take.off) return null;
        if (this.act && this.act.person === person && this.act.now) { const n = this.act.now; return { x: n[0], y: n[1], z: n[2], rot: n[3], move: n[4], step: n[5], t: millis() / 1000 }; }
        if (take.acted) return { ...this._actedAt(take.acted, local), t: time };
        const spot = this._spot(take, local, shot.dur), move = take.move || 'stand', stride = (Mannequin.MOVES[move] || {}).stride;
        return { x: spot.x, y: move === 'sit' ? take.seat || 0 : 0, z: spot.z, rot: spot.rot, move, step: stride ? spot.gone / stride : 0, t: time + (person.phase || 0) };
    }

    _drawAnimal(person, kind, time) {
        const a = this._animalAt(person, time), l = person.look;
        if (!a) return;
        const coat = person.who === 'me' ? Quadruped.mine(CONFIG).coat : l && l.skin ? { head: l.skin, body: l.top, limb: l.legs, shoes: l.shoes, mane: l.mane } : null;
        const face = { ...CONFIG.factory.face, style: l && l.face !== 'none' ? l.face : 'Geometric' }, hat = person.who === 'me' ? CONFIG.accessories : l && { type: l.hat, color: l.hatColor, secondaryColor: '#ffffff' };
        push();
        translate(a.x, -a.y, a.z);
        rotateY(a.rot);
        Quadruped.draw(kind, a.move, a.t, a.step, { coat, face: person.who === 'me' ? CONFIG.face : face, hat, build: person.who === 'me' ? CONFIG.meta.build : undefined, chain: AGEdition.on });
        pop();
    }

    jointsAt(person, time) {
        const { i, shot, local } = this.at(time);
        const take = this.takeOf(person, i);
        if (take.off) return null;
        if (take.track) {
            const { fps, frames } = take.track;
            const f = local * fps - 0.5, a = scClamp(Math.floor(f), 0, frames.length - 1), b = Math.min(a + 1, frames.length - 1);
            const A = frames[a] || frames[b], B = frames[b] || frames[a], k = scClamp(f - a, 0, 1);
            if (!A) return null;
            const out = {};
            Mannequin.JOINTS.forEach((n, j) => { out[n] = [0, 1, 2].map((q) => scMix(A[j * 3 + q], B[j * 3 + q], k) + (q === 0 ? take.x : q === 2 ? take.z : 0)); });
            return out;
        }
        if (this.act && this.act.person === person && this.act.now) { const n = this.act.now; return this._actedJoints({ x: n[0], y: n[1], z: n[2], rot: n[3], move: n[4], step: n[5] }, millis() / 1000); }
        if (take.acted) return this._actedJoints(this._actedAt(take.acted, local), time);
        const move = Mannequin.MOVES[take.move] || Mannequin.MOVES.stand;
        const spot = this._spot(take, local, shot.dur);
        const lift = take.move === 'sit' ? (take.seat || 0) : 0;
        return Mannequin.place(Mannequin.pose(take.move, time + (person.phase || 0), move.stride ? spot.gone / move.stride : 0), spot.x, lift, spot.z, spot.rot);
    }

    _spot(take, local, dur) {
        if (!take.to) return { x: take.x, z: take.z, rot: take.rot, gone: 0 };
        const dx = take.to.x - take.x, dz = take.to.z - take.z, k = local / dur;
        return { x: take.x + dx * k, z: take.z + dz * k, rot: Math.hypot(dx, dz) > 5 ? Math.atan2(dx, dz) : take.rot, gone: Math.hypot(dx, dz) * k };
    }

    render(time, helpers, live = false) {
        const look = SCENE_LOOKS[this.scene.look] || SCENE_LOOKS.studio;
        const c = live || helpers || this.playing || this.recorder ? this.liveCamera : this.cameraAt(time), eye = SceneStudio.eye(c);
        // On a chroma key the video needs clean green: no floor, fog or sky.
        const flat = look.flat;
        // The frame is a window inside a wider picture: same lens, seen beyond its edges.
        const f = this.recorder || this._big ? { x: 0, y: 0, w: width, h: height } : this.frameBox;
        perspective(2 * Math.atan(Math.tan(c.fov / 2) * height / f.h), width / height, 5, 14000);
        [_renderer.uPMatrix.mat4, _renderer._curCamera.projMatrix.mat4].forEach((m) => { m[8] = 1 - (f.x + f.w / 2) / width * 2; m[9] = (f.y + f.h / 2) / height * 2 - 1; });
        camera(eye.x, -eye.y, eye.z, c.x, -c.y, c.z, 0, 1, 0);
        const world = AGWorld.ready;
        const place = this.scene.look === 'world' && world && AGPlace.ready;        // the map of the Explorer, around the set
        if (place) { AGWorld.begin(); AGPlace.draw({ space: 620, fog: look.fog + c.dist }); }
        else if (world) {
            AGWorld.begin();
            AGWorld.setFog(flat ? 1e7 : look.fog + c.dist);
            AGWorld.sky(flat ? [120, 130, 140] : look.top, flat ? [150, 155, 165] : look.bottom);
        }
        if (flat || !world) background(...(flat || look.bottom));
        if (!place) {
            ambientLight(112, 116, 128);
            directionalLight(255, 246, 232, -0.45, 0.8, -0.5);
            directionalLight(120, 150, 210, 0.7, 0.3, 0.4);
        }
        noStroke();
        if (!flat && !place) {
            push();
            fill(...look.floor);
            translate(0, 1.5, 0);
            rotateX(Math.PI / 2);
            plane(24000, 24000);
            pop();
        }
        this.sets.draw(this.scene.objects.map((o) => this._prop(o)).filter(Boolean));
        this.scene.people.forEach((p) => this._drawPerson(p, time));
        if (helpers) this._drawHelpers();
        if (world) AGWorld.end();
    }

    _prop(o) {
        const asset = this.models[o.model];
        if (!asset) return null;
        const s = asset.model.scale || { x: 1, y: 1, z: 1 };
        return { ...asset.model, metadata: { noDNA: true }, pos: { x: o.x, y: 0, z: o.z }, rot: { x: 0, y: o.rot, z: 0 }, scale: { x: s.x * o.size, y: s.y * o.size, z: s.z * o.size } };
    }

    _drawPerson(person, time) {
        const { i, local, shot } = this.at(time), take = this.takeOf(person, i);
        if (take.off) return;
        const kind = this.animalOf(person);
        if (kind && !take.track) { this._drawAnimal(person, kind, time); return; }
        const live = this.act && this.act.person === person ? this.act.now : null;
        if (person.who !== 'me' || take.track || (CONFIG.meta.skin === 'mannequin' && !AnimationClipRegistry.names().includes(take.move))) {
            const joints = this.jointsAt(person, time);
            if (joints) Mannequin.draw(joints, this._styleOf(person));
            return;
        }
        const acted = live ? { x: live[0], y: live[1], z: live[2], rot: live[3], move: live[4], step: live[5] } : take.acted ? this._actedAt(take.acted, local) : null;
        const spot = acted || this._spot(take, local, shot.dur), move = acted ? acted.move : take.move, animator = this.me.animator;
        const clip = SCENE_ME[move] || (animator.clips[move] ? move : 'IDLE');
        animator.play(clip);
        animator.activeClip = animator.clips[clip];
        animator.fadeClip = null;
        animator.currentTime = Math.max(0, time);
        if (acted && (clip === 'WALK' || clip === 'RUN')) animator.currentTime = acted.step * Math.PI * 2 / (clip === 'RUN' ? 10 : 4);
        if (clip === 'JUMP') animator.currentTime = 0.19;
        this.me.act = null;
        this.me.onFeet = !!acted;
        this.me.crouch = move === 'crouch' || move === 'sneak' || move === 'sit' ? 1 : 0;
        this.me.update(0, createVector(0, 0, 0), 0, 0);
        push();
        translate(spot.x, -(spot.y || 0), spot.z);
        rotateY(spot.rot);
        scale(160 / OrbitCamera.characterRenderHeight(CONFIG));
        this.me.display();
        pop();
    }

    _styleOf(person) {
        if (person.who === 'me') return AGLook.style(CONFIG);
        const l = person.look;
        if (!l) return { skin: person.color, top: person.color, legs: person.color, shoes: person.color, face: { ...CONFIG.factory.face, style: 'Geometric' } };
        return { skin: l.skin, top: l.top, legs: l.legs, shoes: l.shoes, face: { ...CONFIG.factory.face, style: l.face }, hat: { type: l.hat, color: l.hatColor, secondaryColor: '#ffffff' } };
    }

    // Selection ring, walking path and, from above, the shot's camera.
    _drawHelpers() {
        const ring = (x, z, r, color, weight = 3) => {
            push(); translate(x, -2, z); rotateX(Math.PI / 2); noFill(); stroke(color); strokeWeight(weight); ellipse(0, 0, r * 2, r * 2, 40); pop();
        };
        const { i } = this.at(this.time);
        this.scene.people.forEach((p) => {
            const take = this.takeOf(p, i), mine = this.selected && this.selected.id === p.id;
            if (take.off || (!mine && this.view !== 'top')) return;
            const spot = this._where('people', p);
            if (mine) ring(spot.x, spot.z, 34, '#ffffff');
            if (!take.to) return;
            push(); stroke(mine ? '#ffffff' : '#ffffff88'); strokeWeight(3); line(take.x, -2, take.z, take.to.x, -2, take.to.z); pop();
            ring(take.to.x, take.to.z, 18, mine ? '#5b7cfa' : '#ffffff88', 5);
        });
        if (this.selected && this.selected.kind === 'objects') { const o = this.item(); if (o) ring(o.x, o.z, this._radius(o) + 8, '#ffffff'); }
        if (this.view !== 'top') return;
        const c = this.cameraAt(this.time), eye = SceneStudio.eye(c), film = this.models.FilmCamera;
        const reach = Math.min(c.dist, 900), half = Math.atan(Math.tan(c.fov / 2) * SCENE_ASPECTS[this.scene.aspect]);
        push(); stroke('#5b7cfa'); strokeWeight(3);
        [-half, half].forEach((a) => line(eye.x, -3, eye.z, eye.x - Math.sin(c.yaw + a) * reach, -3, eye.z - Math.cos(c.yaw + a) * reach));
        pop();
        noStroke();
        if (film) this.sets.draw([{ ...film.model, metadata: { noDNA: true }, pos: { x: eye.x, y: 0, z: eye.z }, rot: { x: 0, y: c.yaw + Math.PI, z: 0 }, scale: { x: 1, y: 1, z: 1 } }]);
    }

    _radius(o) {
        const a = this.models[o.model];
        if (!a) return 40;
        const s = a._size || (a._size = AGShapes.size(a.model));
        return Math.max(18, Math.max(s.w, s.d) / 2 * o.size);
    }

    _where(kind, o) {
        if (kind === 'objects') return { x: o.x, z: o.z };
        const a = this.animalOf(o) && !this.takeOf(o, this.at(this.time).i).track ? this._animalAt(o, this.time) : null;
        if (a) return { x: a.x, z: a.z };
        const j = this.jointsAt(o, this.time);
        if (!j) return { x: 0, z: 0 };
        return { x: (j.hL[0] + j.hR[0]) / 2, z: (j.hL[2] + j.hR[2]) / 2 };
    }

    // Called by p5 every frame.
    frame() {
        if (this.busy) return;
        const step = Math.min(deltaTime, 100) / 1000;
        if (this.act) { if (!AGShell.paused()) this._actFrame(Math.min(step, 0.05)); this.render(this.time, false, true); this._tick(); return; }
        if (AGShell.paused()) this.playing = false;
        if (this.recorder) { this._recordFrame(); return; }
        if (this.playing) {
            this.time += step;
            if (this._one && this.time >= this._one) { this.time = this._one - 1e-3; this._one = 0; this.playing = false; this.goto(this.at(this.time).i); this.layout(); }
            else if (this.time >= this.length) { this.time = 0; if (this.video) this.video.currentTime = 0; this._wrap(); if (!this.playing) this.layout(); }
            this._syncVideo();
        } else if (this._thumbs && this._thumbs.length) {
            const i = this._thumbs.shift(), cell = this.strip.children[i], canvas = cell && cell.querySelector('canvas');
            if (canvas) {
                this.render(this.startOf(i) + this.scene.shots[i].dur * 0.35, false);
                const w = canvas.width = Math.max(2, cell.clientWidth * 2), h = canvas.height = Math.max(2, cell.clientHeight * 2);
                const src = drawingContext.canvas, d = src.width / width, f = this.frameBox, k = Math.max(w / f.w, h / f.h), sw = w / k, sh = h / k;
                canvas.getContext('2d').drawImage(src, (f.x + (f.w - sw) / 2) * d, (f.y + (f.h - sh) * 0.3) * d, sw * d, sh * d, 0, 0, w, h);
            }
        }
        this.render(this.time, !this.playing);
        this._tick();
    }

    // ── Mouse and touch on the picture ──────────────────────────────────────
    _ray(e) {
        const b = this.canvas.getBoundingClientRect(), F = this.frameBox, r = { left: b.left + F.x, top: b.top + F.y, width: F.w, height: F.h }, c = this.liveCamera, eye = SceneStudio.eye(c);
        const t = Math.tan(c.fov / 2), nx = ((e.clientX - r.left) / r.width * 2 - 1) * t * r.width / r.height, ny = (1 - (e.clientY - r.top) / r.height * 2) * t;
        const f = [-Math.cos(c.pitch) * Math.sin(c.yaw), -Math.sin(c.pitch), -Math.cos(c.pitch) * Math.cos(c.yaw)];
        const right = [Math.cos(c.yaw), 0, -Math.sin(c.yaw)];
        const up = [-Math.sin(c.pitch) * Math.sin(c.yaw), Math.cos(c.pitch), -Math.sin(c.pitch) * Math.cos(c.yaw)];
        const d = [0, 1, 2].map((i) => f[i] + right[i] * nx + up[i] * ny), l = Math.hypot(...d);
        return { eye, d: d.map((v) => v / l) };
    }

    _floor({ eye, d }) {
        if (d[1] > -0.015) return null;
        const k = -eye.y / d[1];
        return k > 6000 ? null : { x: eye.x + d[0] * k, z: eye.z + d[2] * k };
    }

    /** Nearest thing under the pointer: each one is an upright cylinder. */
    _pick(ray) {
        let best = null, near = Infinity;
        const test = (x, z, r, h, hit) => {
            const ox = ray.eye.x - x, oz = ray.eye.z - z, a = ray.d[0] ** 2 + ray.d[2] ** 2;
            const b = ox * ray.d[0] + oz * ray.d[2], q = b * b - a * (ox * ox + oz * oz - r * r);
            if (q < 0 || a < 1e-6) return;
            const from = (-b - Math.sqrt(q)) / a, to = (-b + Math.sqrt(q)) / a;
            const y0 = ray.eye.y + ray.d[1] * from, y1 = ray.eye.y + ray.d[1] * to;
            if (to < 0 || Math.max(y0, y1) < 0 || Math.min(y0, y1) > h || from > near) return;
            near = from; best = hit;
        };
        const { i } = this.at(this.time);
        this.scene.people.forEach((p) => {
            const take = this.takeOf(p, i);
            if (take.off) return;
            const w = this._where('people', p);
            test(w.x, w.z, take.move === 'lie' ? 60 : 24, take.move === 'lie' ? 25 : 165, { kind: 'people', id: p.id });
            if (take.to && (this.view === 'top' || (this.selected && this.selected.id === p.id))) test(take.to.x, take.to.z, 26, 6, { kind: 'people', id: p.id, target: true });
        });
        this.scene.objects.forEach((o) => {
            const a = this.models[o.model];
            if (a) test(o.x, o.z, this._radius(o) * 0.85, AGShapes.size(a.model).h * o.size, { kind: 'objects', id: o.id });
        });
        return best;
    }

    _bindStage() {
        const el = this.canvas = drawingContext.canvas, fingers = new Map();
        el.style.touchAction = 'none';
        let drag = null, pinch = 0;
        const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
        el.addEventListener('contextmenu', (e) => e.preventDefault());
        el.addEventListener('pointerdown', (e) => {
            if (this.recorder || this.busy || this.act) return;
            window.game.started = true;
            if (this.playing) { this.togglePlay(); return; }
            el.setPointerCapture(e.pointerId);
            fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
            this.playing = false;
            if (this.video) this.video.pause();
            if (fingers.size === 2) { pinch = spread(); if (drag) drag.hit = null; return; }
            const ray = this._ray(e), hit = e.button === 0 && !e.shiftKey ? this._pick(ray) : null, floor = this._floor(ray);
            drag = { hit, x: e.clientX, y: e.clientY, pan: e.button !== 0 || e.shiftKey, moved: false };
            if (hit) {
                this.selected = { kind: hit.kind, id: hit.id };
                const o = this.item(), take = hit.kind === 'people' ? this.takeOf(o, this.at(this.time).i) : o;
                const base = hit.target ? take.to : take;
                drag.off = floor ? { x: base.x - floor.x, z: base.z - floor.z } : null;
            }
            this._refresh();
        });
        el.addEventListener('pointermove', (e) => {
            const f = fingers.get(e.pointerId);
            if (!f) { if (!this.recorder && !this.act && e.pointerType === 'mouse') el.style.cursor = this._pick(this._ray(e)) ? 'grab' : 'default'; return; }
            const dx = e.clientX - f.x, dy = e.clientY - f.y;
            f.x = e.clientX; f.y = e.clientY;
            if (fingers.size === 2) {
                const now = spread();
                this._aim((c) => { c.dist *= pinch / Math.max(1, now); this._pan(c, dx / 2, dy / 2); });
                pinch = now;
                if (drag) drag.moved = true;
                return;
            }
            if (!drag || (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4)) return;
            drag.moved = true;
            if (drag.hit) {
                const floor = this._floor(this._ray(e));
                if (!floor || !drag.off) return;
                const x = scClamp(floor.x + drag.off.x, -3000, 3000), z = scClamp(floor.z + drag.off.z, -3000, 3000), o = this.item();
                if (!o) return;
                if (drag.hit.kind === 'objects') { o.x = x; o.z = z; return; }
                const take = this.editTake(o);
                if (drag.hit.target) { take.to = { x, z }; return; }
                if (take.to) { take.to.x += x - take.x; take.to.z += z - take.z; }
                take.x = x; take.z = z;
                return;
            }
            this._aim((c) => { if (drag.pan) this._pan(c, dx, dy); else { c.yaw -= dx * 0.006; c.pitch += dy * 0.006; } });
        });
        const up = (e) => {
            if (!fingers.delete(e.pointerId) || fingers.size) return;
            if (drag && drag.moved) this._changed();
            else if (drag && !drag.hit) { this.selected = null; this._refresh(); }
            drag = null;
        };
        el.addEventListener('pointerup', up);
        el.addEventListener('pointercancel', up);
        let wheel = 0;
        el.addEventListener('wheel', (e) => {
            e.preventDefault();
            if (this.recorder || this.busy || this.act || this.playing) return;
            this._aim((c) => { c.dist *= Math.exp(e.deltaY * 0.0012); });
            clearTimeout(wheel);
            wheel = setTimeout(() => this._changed(), 300);
        }, { passive: false });
        window.addEventListener('keydown', (e) => {
            if (/SELECT|TEXTAREA/.test(e.target.tagName) || (e.target.tagName === 'INPUT' && e.target.type !== 'range') || AGShell.paused()) return;
            window.game.started = true;
            if (this.act) { if (e.key === 'Escape') { e.stopImmediatePropagation(); this.endAct(false); } return; }
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); this.undo(); }
            else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') { e.preventDefault(); this.duplicate(); }
            else if (e.metaKey || e.ctrlKey) return;
            else if (e.code === 'Space') { e.preventDefault(); this.togglePlay(); }
            else if (e.key === 'Delete' || e.key === 'Backspace') this.remove();
            else if (e.key.toLowerCase() === 't' && !e.repeat) { this.input.release(); this.startAct(); }
            else if (e.key.toLowerCase() === 'r') this._turn(Math.PI / 4);
            else if (e.key === 'Escape' && (this.playing || this.selected)) { e.stopImmediatePropagation(); if (this.playing) this.togglePlay(); else { this.selected = null; this._refresh(); } }
        }, true);
    }

    _pan(c, dx, dy) {
        const k = c.dist * Math.tan(c.fov / 2) * 2 / this.frameBox.h;
        c.x -= Math.cos(c.yaw) * dx * k; c.z += Math.sin(c.yaw) * dx * k;
        if (this.view === 'top') { c.x -= Math.sin(c.yaw) * dy * k; c.z -= Math.cos(c.yaw) * dy * k; } else c.y = scClamp(c.y + dy * k, 0, 600);
    }

    // ── Actions ─────────────────────────────────────────────────────────────
    addPerson(who) {
        const { shot, i } = this.at(this.time), n = this.scene.people.length;
        const c = shot.from, side = ((n % 5) - 2) * 60;
        const p = { id: this._uid(), who, color: SCENE_COLORS[n % 3], phase: n * 0.7, takes: {} };
        if (who === 'animal') p.animal = Object.keys(Quadruped.KINDS)[n % Object.keys(Quadruped.KINDS).length];
        const spot = { x: Math.round(c.x + Math.cos(c.yaw) * side), z: Math.round(c.z - Math.sin(c.yaw) * side), rot: c.yaw, move: 'stand' };
        p.takes[this.scene.shots[0].id] = spot;
        if (i) p.takes[shot.id] = { ...spot };
        this.scene.people.push(p);
        this.selected = { kind: 'people', id: p.id };
        AGAudio.play('collect');
        this._changed();
    }

    addObject(model) {
        const c = this.shot.from, r = (this.scene.objects.length % 4) * 50;
        const o = { id: this._uid(), model, x: Math.round(c.x - Math.sin(c.yaw) * (90 + r)), z: Math.round(c.z - Math.cos(c.yaw) * (90 + r)), rot: 0, size: 1 };
        this.scene.objects.push(o);
        this.selected = { kind: 'objects', id: o.id };
        AGAudio.play('collect');
        this._changed();
    }

    remove() {
        if (!this.selected) return;
        const list = this.scene[this.selected.kind];
        list.splice(list.findIndex((o) => o.id === this.selected.id), 1);
        this.selected = null;
        this._changed();
    }

    duplicate() {
        const o = this.item();
        if (!o) return;
        const copy = JSON.parse(JSON.stringify(o));
        copy.id = this._uid();
        if (copy.takes) Object.values(copy.takes).forEach((t) => { t.x += 60; if (t.to) t.to.x += 60; });
        else copy.x += 60;
        this.scene[this.selected.kind].push(copy);
        this.selected.id = copy.id;
        this._changed();
    }

    _turn(by) {
        const o = this.item();
        if (!o) return;
        const t = this.selected.kind === 'people' ? this.editTake(o) : o;
        t.rot = Math.atan2(Math.sin(t.rot + by), Math.cos(t.rot + by));
        this._changed();
    }

    setMove(person, move) {
        const take = this.editTake(person), def = Mannequin.MOVES[move];
        delete take.track; delete take.acted; delete take.to; delete take.seat;
        take.move = move;
        if (def && def.stride) {
            const far = Math.min(700, def.speed * this.shot.dur);
            take.to = { x: Math.round(take.x + Math.sin(take.rot) * far), z: Math.round(take.z + Math.cos(take.rot) * far) };
        }
        this._changed();
    }

    addShot() {
        const { shot, i } = this.at(this.time), last = shot.move === 'still' || !shot.to ? shot.from : shot.to;
        this.scene.shots.splice(i + 1, 0, { id: this._uid(), dur: 3, move: 'still', from: { ...last } });
        this.goto(i + 1);
        this._changed();
    }

    removeShot() {
        if (this.scene.shots.length < 2) return;
        const { shot, i } = this.at(this.time), next = this.scene.shots[i + 1];
        // Whoever only appears from this shot on keeps their place in the next one.
        this.scene.people.forEach((p) => {
            if (next && p.takes[shot.id] && !p.takes[next.id]) p.takes[next.id] = { ...this.takeOf(p, i + 1) };
            delete p.takes[shot.id];
        });
        this.scene.people = this.scene.people.filter((p) => Object.keys(p.takes).length);
        this.scene.shots.splice(i, 1);
        this.goto(Math.max(0, i - 1));
        this._changed();
    }

    goto(index) {
        this.time = this.startOf(index);
        if (this.view === 'end') this.view = 'start';
        this._seekVideo();
        this._refresh();
    }

    togglePlay() {
        if (this.busy || this.recorder) return;
        this.playing = !this.playing;
        this._one = 0;
        window.game.started = true;
        if (this.playing && this.time > this.length - 0.05) this.time = 0;
        this._seekVideo();
        if (this.video) { if (this.playing) this.video.play().catch(() => {}); else this.video.pause(); }
        this.layout();
        this._refresh();
    }

    // ── A video as reference, or as source ──────────────────────────────────
    _seekVideo() { if (this.video) this.video.currentTime = Math.min(this.time, (this.video.duration || 0) - 0.02); }

    _syncVideo() {
        const v = this.video;
        if (!v) return;
        if (this.time >= v.duration) { v.pause(); return; }
        if (v.paused) v.play().catch(() => {});
        if (Math.abs(v.currentTime - this.time) > 0.15) v.currentTime = this.time;
    }

    openVideo(file) {
        this.closeVideo();
        const v = document.createElement('video');
        v.muted = true; v.playsInline = true; v.preload = 'auto';
        v.src = URL.createObjectURL(file);
        v.onerror = () => { this.closeVideo(); AGStage.toast('This browser cannot open that video'); };
        v.onloadeddata = () => { this.video = v; v.id = 'sc-video'; document.body.appendChild(v); this._seekVideo(); this.layout(); this._refresh(); };
    }

    closeVideo() {
        if (!this.video) return;
        this.video.pause();
        URL.revokeObjectURL(this.video.src);
        this.video.remove();
        this.video = null;
        this.layout();
        this._refresh();
    }

    async copyVideo() {
        if (!this.video || this.busy) return;
        this.playing = false;
        this.video.pause();
        this.busy = true;
        this._cancel = false;
        const said = document.createElement('div');
        said.id = 'sc-busy';
        said.innerHTML = '<div><b></b><div class="me-bar"><i style="width:0"></i></div><p>Your video stays on this device.</p><button class="std-btn">Cancel</button></div>';
        const stopped = new Promise((done) => { said.querySelector('button').onclick = () => { this._cancel = true; done(null); }; });
        document.body.appendChild(said);
        try {
            const found = await Promise.race([stopped, VideoPose.capture(this.video, (done, stage) => {
                said.querySelector('b').textContent = stage === 'load' ? 'Getting the motion reader ready…' : 'Reading the movement…';
                said.querySelector('i').style.width = `${Math.round(done * 100)}%`;
                return !this._cancel;
            })]);
            if (found && !found.shots.some((s) => s.people.length)) AGStage.toast('No people found in this video');
            else if (found) this._useCapture(found);
        } catch (e) {
            console.warn('[CINEMATIC] capture:', e.message);
            AGStage.toast(navigator.onLine === false ? 'The first time needs a connection' : 'This video could not be read');
        }
        said.remove();
        this.busy = false;
        this._seekVideo();
    }

    _useCapture({ aspect, shots }) {
        const near = Object.keys(SCENE_ASPECTS).sort((a, b) => Math.abs(Math.log(SCENE_ASPECTS[a] / aspect)) - Math.abs(Math.log(SCENE_ASPECTS[b] / aspect)))[0];
        const most = Math.max(...shots.map((s) => s.people.length));
        const people = Array.from({ length: most }, (_, i) => ({ id: this._uid(), who: 'mannequin', color: SCENE_COLORS[i % SCENE_COLORS.length], takes: {} }));
        const list = shots.map((s) => {
            const id = this._uid();
            people.forEach((p, i) => { p.takes[id] = s.people[i] ? { x: 0, z: 0, rot: 0, move: 'video', track: s.people[i] } : { x: 0, z: 0, rot: 0, move: 'stand', off: true }; });
            return { id, dur: Math.round(s.duration * 100) / 100, move: 'still', from: s.camera };
        });
        this.scene = { id: 'video', name: 'From video', look: this.scene.look, aspect: near, people, objects: [], shots: list };
        this.time = 0; this.view = 'start'; this.selected = null;
        this.layout();
        this._changed();
    }

    // ── Export ──────────────────────────────────────────────────────────────
    _exportSize() {
        const a = SCENE_ASPECTS[this.scene.aspect];
        const even = (n) => Math.round(n / 2) * 2;
        return a >= 1 ? [even(Math.min(1920, 1080 * a)), even(Math.min(1080, 1920 / a))] : [1080, even(1080 / a)];
    }

    _bigCanvas() {
        this._shown = [this.canvas.style.width, this.canvas.style.height, pixelDensity()];
        const [w, h] = this._exportSize();
        this._big = true;
        pixelDensity(1);
        resizeCanvas(w, h);
        const f = this.frameBox;
        Object.assign(this.canvas.style, { left: `${f.x}px`, top: `${f.y}px`, width: `${f.w}px`, height: `${f.h}px` });
        return [w, h];
    }

    _normalCanvas() { this._big = false; pixelDensity(this._shown[2]); this.layout(); }

    _save(blob, ext) {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `scene.${ext}`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 20000);
    }

    exportImage() {
        this.playing = false;
        this._bigCanvas();
        this.render(this.time, false);
        this.render(this.time, false);          // shadows arrive one frame late
        this.canvas.toBlob((blob) => { this._normalCanvas(); this._save(blob, 'png'); }, 'image/png');
    }

    exportVideo(withReference = false) {
        if (typeof MediaRecorder === 'undefined' || !this.canvas.captureStream) { AGStage.toast('This browser cannot export video. Try Chrome.'); return; }
        const type = ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
        this.selected = null;
        this.playing = false;
        const [w, h] = this._bigCanvas();
        let source = this.canvas;
        this._sheet = null;
        if (withReference && this.video) {      // video above, scene below; side by side when tall
            const tall = h > w;
            source = document.createElement('canvas');
            source.width = tall ? w * 2 : w;
            source.height = tall ? h : h * 2;
            this._sheet = { ctx: source.getContext('2d'), w, h, tall };
        }
        const rec = new MediaRecorder(source.captureStream(30), { mimeType: type, videoBitsPerSecond: 14e6 }), parts = [];
        rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
        rec.onstop = () => {
            const keep = !this._cancel;
            this.recorder = null;
            this.time = 0;
            document.body.classList.remove('sc-recording');
            if (this.video) this.video.pause();
            this._normalCanvas();
            this._refresh();
            if (keep) { this._save(new Blob(parts, { type: type.split(';')[0] }), type.includes('mp4') ? 'mp4' : 'webm'); AGStage.toast('Your scene is ready'); }
        };
        this._cancel = false;
        this.time = 0;
        this.recorder = rec;
        this._recStart = 0;
        document.body.classList.add('sc-recording');
        this._seekVideo();
        this._refresh();
    }

    _recordFrame() {
        const now = performance.now();
        // Two warm-up frames, so the first one already has its shadows.
        if (!this._recStart || this._recStart < 0) {
            this._recStart--;
            this.render(0, false);
            if (this._recStart > -3) return;
            this._compose();
            this._recStart = now;
            this.recorder.start(250);
            if (this.video) this.video.play().catch(() => {});
        }
        this.time = Math.min((now - this._recStart) / 1000, this.length - 1e-4);
        this._syncVideo();
        this.render(this.time, false);
        this._compose();
        this._tick();
        if (this._cancel || (now - this._recStart) / 1000 >= this.length) { if (this.recorder.state !== 'inactive') this.recorder.stop(); noLoop(); setTimeout(() => loop(), 60); }
    }

    _compose() {
        const s = this._sheet;
        if (!s) return;
        const v = this.video, k = Math.max(s.w / v.videoWidth, s.h / v.videoHeight), dw = s.w / k, dh = s.h / k;
        s.ctx.drawImage(v, (v.videoWidth - dw) / 2, (v.videoHeight - dh) / 2, dw, dh, 0, 0, s.w, s.h);
        s.ctx.drawImage(this.canvas, s.tall ? s.w : 0, s.tall ? 0 : s.h, s.w, s.h);
    }

    exportProject() { this._save(new Blob([JSON.stringify(this.scene)], { type: 'application/json' }), 'json'); }

    async openProject(file) {
        try {
            const s = JSON.parse(await file.text());
            if (!this._valid(s)) throw new Error('shape');
            this.scene = s; this.time = 0; this.selected = null; this.view = 'start';
            this.layout();
            this._changed();
        } catch (e) { AGStage.toast('That file is not a scene'); }
    }

    // ── Layout: the picture fills the window; the frame, what the panels leave ──
    layout() {
        const [W, H] = AGStage.room(), phone = W <= 760;
        const cinema = !!(this.playing || this.recorder || this.act);          // the panels step aside
        document.body.classList.toggle('sc-cinema', cinema);
        const rect = (id) => { const el = document.getElementById(id); return el && el.offsetWidth ? el.getBoundingClientRect() : null; };
        const left = rect('sc-left'), right = rect('sc-right'), strip = rect('sc-strip'), under = this.act ? (phone ? 190 : 84) : 24;
        const box = cinema ? { l: phone ? 0 : 24, r: W - (phone ? 0 : 24), t: phone ? 104 : 68, b: Math.min(H - under, strip ? strip.top - 16 : H) }
            : phone ? { l: 8, r: W - 8, t: 142, b: Math.min(...[left, right, strip].filter(Boolean).map((r) => r.top)) - 8 }
                : { l: left.right + 16, r: right.left - 16, t: 104, b: strip.top - 16 };
        const a = SCENE_ASPECTS[this.scene.aspect] || 16 / 9, two = !!this.video, beside = two && a < 1;
        const aw = box.r - box.l, ah = Math.max(80, box.b - box.t);
        const w = Math.floor(Math.min(beside ? (aw - 8) / 2 : aw, (two && !beside ? (ah - 8) / 2 : ah) * a)), h = Math.floor(w / a);
        const cx = (box.l + box.r) / 2, cy = (box.t + box.b) / 2;
        const spot = !two ? [cx - w / 2, cy - h / 2] : beside ? [cx + 4, cy - h / 2] : [cx - w / 2, cy + 4];
        const f = this.frameBox = { x: Math.round(spot[0]), y: Math.round(spot[1]), w, h };
        const place = (el, x, y, w, h) => Object.assign(el.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
        if (!this._big) { if (width !== W || height !== H) resizeCanvas(W, H); place(this.canvas, 0, 0, W, H); }
        this.canvas.id = 'sc-canvas';
        place(this.mask, f.x, f.y, f.w, f.h);
        if (two) place(this.video, beside ? Math.round(cx - w - 4) : f.x, beside ? f.y : Math.round(cy - h - 4), w, h);
    }

    // ── Panels ──────────────────────────────────────────────────────────────
    _el(tag, cls, text, on) {
        const e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text !== undefined && text !== null) e.textContent = text;
        if (on) e.onclick = on;
        return e;
    }

    _buildUI() {
        const el = this._el.bind(this);
        this.left = el('aside', 'ag-shell-panel ag-module-side ag-module-side-left');
        this.left.id = 'sc-left';
        this.right = el('aside', 'ag-shell-panel ag-module-side ag-module-side-right');
        this.right.id = 'sc-right';
        const strip = el('section', 'ag-shell-panel');
        strip.id = 'sc-strip';
        this.mask = el('div');
        this.mask.id = 'sc-frame';
        this.emotes = el('div');
        this.emotes.id = 'sc-emotes';
        SCENE_ACTS.forEach((m, n) => { const b = el('button', 'ag-pill', null, () => { b.blur(); this._emote(m); }); b.dataset.move = m; b.append(el('kbd', '', String(n + 1)), el('span', '', Mannequin.MOVES[m].name)); this.emotes.append(b); });
        this.emotes.append(el('button', 'ag-pill', 'Cancel', () => this.endAct(false)));
        document.body.append(this.mask, this.left, this.right, strip, this.emotes);

        // Left: how to start, what to add
        const pick = (accept, then) => {
            const input = document.createElement('input');
            input.type = 'file'; input.accept = accept;
            input.onchange = () => { if (input.files[0]) then(input.files[0]); };
            return input;
        };
        const openFile = pick('.json,application/json', (f) => this.openProject(f));
        this.videoInput = pick('video/*', (f) => this.openVideo(f));
        this.videoInput.id = 'sc-file';
        this.videoInput.hidden = true;
        this.videoBox = el('div', '');
        this.videoBox.id = 'sc-videobox';

        const people = el('div', 'map-tools');
        [['🧍', 'Mannequin', 'mannequin'], ['🐕', 'Animal', 'animal'], ['🙂', 'Me', 'me']].forEach(([icon, name, who]) => people.append(this._tile(icon, name, () => this.addPerson(who))));
        const cats = el('select', 'ag-select');
        cats.setAttribute('aria-label', 'Objects');
        PrefabLibrary.categories().forEach((c) => cats.append(new Option(c.label, c.id)));
        const own = Object.keys(this.models).filter((k) => !PrefabLibrary.META[k]);
        if (own.length) cats.append(new Option('Your own', 'own'));
        const things = el('div', 'map-tools');
        const fill = () => {
            const list = cats.value === 'own' ? own : PrefabLibrary.typesByCategory()[cats.value].filter((t) => this.models[t]);
            things.replaceChildren(...list.map((t) => this._tile(this.models[t].emoji, this.models[t].name, () => this.addObject(t))));
        };
        cats.onchange = fill;
        fill();
        this.left.append(this.videoInput, el('div', 'map-section', 'People'), people, el('div', 'map-section', 'Objects'), cats, things, el('div', 'map-section', 'From a video'), this.videoBox);

        // Bottom: the shots
        const bar = el('div', 'sc-bar');
        this.playBtn = el('button', 'std-btn std-btn-primary sc-play', '▶', () => this.togglePlay());
        this.playBtn.setAttribute('aria-label', 'Play / pause');
        this.actBtn = el('button', 'std-btn sc-act', null, () => { this.actBtn.blur(); window.game.started = true; this.startAct(); });
        this.actBtn.append(el('i'), el('span', '', 'Act'));
        this.actBtn.title = 'Act a take (T)';
        this.clock = el('span', 'sc-clock', '');
        this.views = el('div', 'ag-seg');
        [['start', 'Start'], ['end', 'End'], ['top', 'From above']].forEach(([id, name]) => { const b = el('button', '', name, () => this.setView(id)); b.dataset.view = id; this.views.append(b); });
        this.undoBtn = el('button', 'std-btn std-btn-quiet sc-undo', 'Undo', () => this.undo());
        const look = el('select', 'ag-select'), aspect = el('select', 'ag-select');
        look.setAttribute('aria-label', 'Background');
        aspect.setAttribute('aria-label', 'Screen shape');
        Object.keys(SCENE_LOOKS).forEach((id) => look.append(new Option(SCENE_LOOKS[id].name, id)));
        Object.keys(SCENE_ASPECTS).forEach((id) => aspect.append(new Option(id, id)));
        look.onchange = () => { this.scene.look = look.value; this._changed(); };
        aspect.onchange = () => { this.scene.aspect = aspect.value; this.layout(); this._changed(); };
        this.lookSel = look; this.aspectSel = aspect;
        const out = el('div', 'mod-menu right sc-export'), outList = el('div');
        const outBtn = el('button', 'std-btn std-btn-primary', 'Export', () => out.classList.toggle('open'));
        document.addEventListener('click', (e) => { if (!out.contains(e.target)) out.classList.remove('open'); });
        const entry = (name, fn) => { const b = el('button', 'std-btn', name, () => { out.classList.remove('open'); fn(); }); outList.append(b); return b; };
        entry('Video', () => this.exportVideo());
        this.splitEntry = entry('Video with reference', () => this.exportVideo(true));
        entry('Image', () => this.exportImage());
        entry('Scene file', () => this.exportProject());
        entry('Open a scene file…', () => { openFile.value = ''; openFile.click(); });
        out.append(outBtn, outList);
        const gap = el('span'); gap.style.flex = '1';
        const stop = el('button', 'std-btn sc-stop', 'Cancel', () => { this._cancel = true; });
        bar.append(this.playBtn, this.actBtn, this.clock, this.views, this.undoBtn, gap, look, aspect, stop, out);

        if (window.innerWidth <= 760) this.left.prepend(this._row('Background', look), this._row('Screen shape', aspect));      // no room in the bar

        const rail = el('div', 'sc-rail');
        this.strip = el('div', 'sc-shots');
        this.head = el('i', 'sc-head');
        const add = el('button', 'std-btn sc-add', '+ Shot', () => this.addShot());
        const lane = el('div', 'sc-lane');
        lane.append(this.strip, this.head);
        rail.append(lane, add);
        strip.append(bar, rail);
        const scrub = (e) => {
            const r = this.strip.getBoundingClientRect();
            this.playing = false;
            if (this.view === 'end') this.view = 'start';
            this.time = scClamp((e.clientX - r.left) / r.width, 0, 0.9999) * this.length;
            this._seekVideo();
        };
        lane.addEventListener('pointerdown', (e) => { if (this.recorder || this.busy) return; lane.setPointerCapture(e.pointerId); this._from = e.clientX; scrub(e); this._refresh(); });
        lane.addEventListener('pointermove', (e) => { if (lane.hasPointerCapture(e.pointerId)) scrub(e); });
        lane.addEventListener('pointerup', (e) => {
            // A click chooses the shot; a drag leaves the playhead where it is.
            if (Math.abs(e.clientX - this._from) < 4) { this.selected = null; this.goto(this.at(this.time).i); } else this._refresh();
        });
        [this.left, this.right, strip].forEach((e) => e.addEventListener('pointerdown', () => { window.game.started = true; }));
        AGStage.phoneSheets([['#sc-left', 'Add'], ['#sc-right', 'Edit']]);
        document.getElementById('ag-sheets').addEventListener('click', () => this.layout());
    }

    _showEmotes() { [...this.emotes.children].forEach((b) => b.classList.toggle('active', !!this.act && b.dataset.move === this.act.emote)); }

    _tile(icon, name, on) {
        const b = this._el('button', 'map-tool', null, on);
        b.append(this._el('span', '', icon));
        b.title = name;
        b.setAttribute('aria-label', name);
        return b;
    }

    _row(label, control) {
        const r = this._el('label', 'me-row');
        r.append(this._el('span', '', label), control);
        return r;
    }

    _slider(label, value, low, high, step, set) {
        const i = document.createElement('input');
        Object.assign(i, { type: 'range', min: low, max: high, step });
        i.value = value;
        i.oninput = () => set(Number(i.value));
        i.onchange = () => this._changed();
        return this._row(label, i);
    }

    _refresh() {
        if (!this.right) return;
        const el = this._el.bind(this), { shot, i } = this.at(this.time);
        this._showEmotes();
        // Strip
        const key = JSON.stringify(this.scene.shots.map((s) => [s.id, s.dur]));
        if (key !== this._stripKey) {
            this._stripKey = key;
            this.strip.replaceChildren(...this.scene.shots.map((s, n) => {
                const b = el('button', 'sc-shot');
                b.style.flex = `${s.dur} 1 0`;
                b.append(document.createElement('canvas'), el('span', '', `${n + 1} · ${s.dur}s`));
                return b;
            }));
        }
        [...this.strip.children].forEach((b, n) => b.classList.toggle('active', n === i));
        this._shotShown = i;
        [...this.views.children].forEach((b) => { b.classList.toggle('active', b.dataset.view === this.view); if (b.dataset.view === 'end') b.disabled = shot.move === 'still'; });
        this.undoBtn.disabled = this.history.length < 2;
        this.lookSel.value = this.scene.look;
        this.aspectSel.value = this.scene.aspect;
        this.splitEntry.style.display = this.video ? '' : 'none';
        this.playBtn.textContent = this.playing ? '❚❚' : '▶';
        // Video box
        const box = [];
        if (this.video) {
            box.push(el('button', 'std-btn std-btn-primary', 'Copy the movement', () => this.copyVideo()), el('button', 'std-btn std-btn-quiet', 'Remove video', () => this.closeVideo()),
                el('p', 'ag-panel-note', 'People become mannequins and each cut becomes a shot. It works best with a still camera and whole bodies in view. Up to 30 seconds.'));
        } else {
            box.push(el('button', 'std-btn', 'Use a video…', () => { this.videoInput.value = ''; this.videoInput.click(); }),
                el('p', 'ag-panel-note', 'As a reference, or to turn its people into mannequins. It never leaves your device.'));
        }
        this.videoBox.replaceChildren(...box);
        this._inspector(shot, i);
    }

    _inspector(shot, i) {
        const el = this._el.bind(this), o = this.item(), out = [];
        const seg = (options, value, set) => { const s = el('div', 'ag-seg sc-wrap'); options.forEach(([id, name]) => { const b = el('button', id === value ? 'active' : '', name, () => set(id)); s.append(b); }); return s; };
        const foot = () => {
            const f = el('div', 'sc-foot');
            f.append(el('button', 'std-btn', 'Duplicate', () => this.duplicate()), el('button', 'std-btn std-btn-danger', 'Delete', () => this.remove()));
            return f;
        };
        if (o && this.selected.kind === 'people') {
            const take = this.takeOf(o, i), kind = this.animalOf(o), title = el('h3', 'ag-shell-header', o.who === 'me' ? 'Me' : kind ? Quadruped.KINDS[kind].name : 'Mannequin');
            const here = document.createElement('input');
            here.type = 'checkbox'; here.checked = !take.off;
            here.onchange = () => { this.editTake(o).off = !here.checked; this._changed(); };
            out.push(title, this._row('In this shot', here));
            if (o.who !== 'me' && kind) {
                const kinds = el('div', 'sc-moves');
                Object.entries(Quadruped.KINDS).forEach(([id, k]) => { const b = this._tile(k.icon, k.name, () => { o.animal = id; delete o.look; this._changed(); }); b.classList.toggle('active', id === kind); kinds.append(b); });
                out.push(kinds, ...this._outfit(o));
            } else if (o.who !== 'me') {
                const dots = el('div', 'sc-dots');
                SCENE_COLORS.forEach((c) => { const b = el('button', '', null, () => { o.color = c; delete o.look; this._changed(); }); b.style.background = c; b.setAttribute('aria-pressed', String(o.color === c && !o.look)); b.setAttribute('aria-label', c); dots.append(b); });
                out.push(dots, ...this._outfit(o));
            }
            if (take.track) out.push(el('p', 'ag-panel-note', 'Moves as in the video. Pick a move below to replace it.'));
            const act = el('button', 'std-btn sc-act', null, () => this.startAct());
            act.append(el('i'), el('span', '', take.acted ? 'Act it again' : 'Act it yourself'));
            out.push(act);
            out.push(el('div', 'map-section', 'Move in this shot'));
            const moves = el('div', 'sc-moves');
            const add = (id, icon, name) => { const b = this._tile(icon, name, () => this.setMove(o, id)); b.classList.toggle('active', take.move === id && !take.track && !take.acted); moves.append(b); };
            if (kind) [...Quadruped.MOVES.filter((id) => id !== 'jump'), 'push'].forEach((id) => { const m = Mannequin.MOVES[id]; if (m) add(id, m.icon, m.name); });
            else Object.entries(Mannequin.MOVES).forEach(([id, m]) => { if (o.who !== 'me' || SCENE_ME[id] || CONFIG.meta.skin === 'mannequin') add(id, m.icon, m.name); });
            if (o.who === 'me' && !kind && typeof AnimationClipRegistry !== 'undefined') AnimationClipRegistry.names().forEach((n) => add(n, '⭐', n));
            out.push(moves);
            if (!take.track && !take.acted && !take.off) {
                if (take.to) out.push(el('p', 'ag-panel-note', 'Drag the blue ring to choose where they go.'));
                else out.push(this._slider('Turn', Math.round(take.rot * 180 / Math.PI), -180, 180, 1, (v) => { this.editTake(o).rot = v * Math.PI / 180; }));
                if (take.move === 'sit') out.push(this._slider('Seat height', take.seat || 0, -30, 60, 1, (v) => { this.editTake(o).seat = v; }));
                const walk = el('button', 'std-btn', take.to ? 'Stay in place' : 'Walk somewhere', () => { if (take.to) { delete this.editTake(o).to; this._changed(); } else this.setMove(o, 'walk'); });
                out.push(walk);
            }
            out.push(foot());
        } else if (o) {
            const a = this.models[o.model];
            out.push(el('h3', 'ag-shell-header', a ? a.name : o.model),
                this._slider('Turn', Math.round(o.rot * 180 / Math.PI), -180, 180, 1, (v) => { o.rot = v * Math.PI / 180; }),
                this._slider('Size', o.size, 0.3, 3, 0.05, (v) => { o.size = v; }), foot());
        } else {
            const title = el('h3', 'ag-shell-header');
            title.append(el('span', '', 'Shot'), ` ${i + 1}`);
            const lens = SCENE_LENSES.map(([mm, name]) => [mm, name]), mm = 12 / Math.tan(shot.from.fov / 2);
            const now = lens.reduce((a, b) => (Math.abs(b[0] - mm) < Math.abs(a[0] - mm) ? b : a))[0];
            const secs = el('span', 'sc-value', `${shot.dur}s`);
            const length = this._slider('Length', shot.dur, 0.5, 15, 0.5, (v) => { shot.dur = v; secs.textContent = `${v}s`; });
            length.append(secs);
            out.push(title, length, el('div', 'map-section', 'Camera'),
                seg(SCENE_CAMERAS.filter(([id]) => id !== 'custom' || shot.move === 'custom'), shot.move, (id) => {
                    shot.move = id;
                    if (id === 'still') delete shot.to; else if (id !== 'custom') shot.to = SceneStudio.endFor(id, shot.from);
                    if (this.view === 'end') this.view = 'start';
                    this._changed();
                }),
                el('div', 'map-section', 'Lens'),
                // Changing the lens keeps the subject the same size, as on a real set.
                seg(lens, now, (v) => { const fov = SceneTemplates.lens(v); [shot.from, shot.to].forEach((c) => { if (c) { c.dist *= Math.tan(c.fov / 2) / Math.tan(fov / 2); c.fov = fov; } }); this._changed(); }),
                el('p', 'ag-panel-note', 'Drag the picture to move the camera, scroll to get closer. Drag people and objects to place them.'));
            const f = el('div', 'sc-foot'), del = el('button', 'std-btn std-btn-danger', 'Delete shot', () => this.removeShot());
            del.disabled = this.scene.shots.length < 2;
            f.append(del);
            out.push(f);
        }
        this.right.replaceChildren(...out);
    }

    // Clothes, face and hat of a mannequin: the same pieces as in ME.
    _outfit(o) {
        const el = this._el.bind(this);
        const fur = o.animal ? Quadruped.coat(o.animal) : null, bare = fur ? { skin: fur.head, top: fur.body, legs: fur.limb, shoes: fur.shoes, face: 'Geometric' } : { skin: o.color, top: o.color, legs: o.color, shoes: o.color, face: 'Geometric' };
        const dress = (part) => { o.look = { ...(o.look || { ...bare, hat: 'none', hatColor: '#3b2417' }), ...part }; this._changed(); };
        const swatches = el('div', 'me-swatches');
        [['skin', 'Head'], ['top', fur ? 'Body' : 'Top'], ['legs', 'Legs'], ['shoes', fur ? 'Paws' : 'Shoes']].forEach(([part, name]) => {
            const w = el('label', 'me-swatch'), i = document.createElement('input');
            i.type = 'color'; i.value = (o.look || bare)[part];
            i.onchange = () => dress({ [part]: i.value });
            w.append(i, el('span', '', name));
            swatches.append(w);
        });
        const choose = (label, list, value, part) => {
            const s = el('select', 'ag-select');
            list.forEach(([id, name]) => s.append(new Option(name, id)));
            s.value = value;
            s.onchange = () => dress({ [part]: s.value });
            return this._row(label, s);
        };
        const clothes = el('button', 'std-btn std-btn-quiet', 'Surprise me', () => {
            const pick = (a) => a[Math.floor(Math.random() * a.length)], themes = Object.values(CONFIG.themes).filter((t) => t.head !== t.body), t = pick(themes);
            dress({ skin: pick(['#ffc93c', '#ffc93c', t.head]), top: t.body, legs: t.limb, shoes: t.shoes, face: pick(['Geometric', 'happy', 'wink', 'cool']), hat: pick(['hair', 'cap', 'beanie', 'headphones']), hatColor: pick(['#3b2417', '#1c1c22', '#b5562b', '#d8b25a', t.limb]) });
        });
        const names = (list) => Object.entries(list).map(([id, v]) => [id, v.name || v.label || v]);
        return [swatches, choose('Face', names(AGLook.EXPRESSIONS).filter(([id]) => id !== 'Emoji'), (o.look || bare).face, 'face'), choose('Hat', names(AGLook.HATS), o.look ? o.look.hat : 'none', 'hat'), clothes];
    }

    _tick() {
        const total = this.length, clock = `${this.time.toFixed(1)} / ${total.toFixed(1)}s`;
        if (this.clock.textContent !== clock) this.clock.textContent = clock;
        this.head.style.left = `${this.time / total * 100}%`;
        if (this.at(this.time).i !== this._shotShown) this._refresh();
    }
}

let sceneStudio;

function setup() {
    createCanvas(windowWidth, windowHeight, WEBGL);
    pixelDensity(Math.min(window.devicePixelRatio || 1, 2));
    AGWorld.install(_renderer);
    updateAnatomyFromMeta();
    sceneStudio = new SceneStudio();
}

function draw() { sceneStudio.frame(); }
function windowResized() { if (sceneStudio) sceneStudio.layout(); }
