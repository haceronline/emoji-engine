// src/core/Game.js
// What every game shares: the round (start, clock, result, restart), input that
// works the same with keys, stick and buttons, a body that runs and jumps, and
// the small effects that make actions feel good.
//
// A game fills in:
//   restart()        put everything at the start of the level
//   update(dt)       only runs while the round is being played
//   idle(dt)         before the first input and after the end
//   hud()            what the screen shows: { stats, meter, hearts, note }
//   levels()         its own levels [{ name }], if it has them; loadLevel(i)
// and calls finish({...}) when the round ends. GameShell.js draws the rest.

class Game {
    constructor(options = {}) {
        const createInput = options.createInput !== false;
        this.input = createInput ? new InputManager() : null;
        this._ownsInput = createInput;
        this._isInitialized = false;
        this._isDisposed = false;
        this.camera = new OrbitCamera(); // Common to most games, but can be overridden
        this.renderer = new SceneRenderer();
        this.fx = new GameFx();
        this.time = 0;                // seconds played this round
        this.started = false;         // false until the player touches something
        this.over = false;
        this.level = 0;
        this.lives = null;             // [left, of], in games with hearts
    }

    // ── The round ───────────────────────────────────────────────────────────
    /** Called by App every frame. */
    tick(dt) {
        if (this.demo) { this.demo.step(this, dt); this.fx.update(dt); this.input.endFrame(); return; }      // the front page
        if (typeof AGShell !== 'undefined' && AGShell.paused()) {
            if (this.input) { this.input.update(); this.input.release(); }
            if (!this.started) this.idle(dt);        // the place stays alive behind the menu
            return;
        }
        if (this.input && this.input.tap('KeyR') && this.canRestart()) { this.begin(); return; }
        if (!this.started && this.input && (this.input.any() || this.wantsStart())) {
            this.started = true;
            this._emit('ag-round-start');
        }
        if (this.started && !this.over) { this.time += dt; this.update(dt); }
        else { if (this.input) this.input.update(); this.idle(dt); }
        this.fx.update(dt);
        if (this.input) this.input.endFrame();
    }

    /** Start the round again (R, Restart, Try again). */
    begin() {
        this.time = 0;
        this.started = false;
        this.over = false;
        this.fx.clear();
        this.camera._cut = true;      // jump to the new place, don't fly there
        this.restart();
        this._emit('ag-round-ready');
    }

    restart() {}
    canRestart() { return true; }
    wantsStart() { return false; }
    idle() { this.camera.update(createVector(0, 0, 0), this.input.getMouseDelta()); }
    hud() { return {}; }
    levels() { return null; }

    /** Change level and start it. */
    loadLevel(i) {
        const all = this.levels();
        if (!all) return;
        this.level = Math.max(0, Math.min(all.length - 1, i));
        if (typeof AGProgress !== 'undefined') AGProgress.setLevel(this.id, this.level);
        this.begin();
    }

    /**
     * End of the round.
     *   win     false = "try again"
     *   goals   three [text, reached]: each one is a star, kept between rounds
     *   score   { label, value, best: 'high' | 'low', time }  the number to beat
     *   stats   [[label, value]…]
     */
    finish(result) {
        if (this.over) return;
        this.over = true;
        const levels = this.levels();
        this._emit('ag-round-over', {
            mode: this.id, win: true, goals: [], stats: [], level: this.recordId(),
            next: levels && this.level < levels.length - 1 && !(levels[this.level + 1].final && !AGQuest.open()) ? () => this.loadLevel(this.level + 1) : null, ...result
        });
    }

    /** Where this level's record is kept. */
    recordId() { return `${this.id}/${this.level}`; }

    // ── Input ───────────────────────────────────────────────────────────────
    /** Where the player wants to go, in the world: { x, z, amount 0-1 }. */
    heading() {
        const s = this.input.getAxisInput(), amount = Math.min(1, s.mag());
        if (amount < 0.08) return { x: 0, z: 0, amount: 0 };
        const a = this.camera.theta + Math.PI - Math.atan2(s.x, s.y);
        return { x: Math.sin(a), z: Math.cos(a), amount };
    }

    /** Lean the stick towards a point of the world (the previews use it). */
    steerTo(x, z, amount = 1) {
        const rel = this.camera.theta + Math.PI - Math.atan2(x, z);
        this.input.virtualMove = { x: Math.sin(rel) * amount, y: Math.cos(rel) * amount, active: amount > 0 };
    }

    /** Plays by itself for the front page. Games that can, override it. */
    autopilot() { return false; }

    /** The camera swings behind a player who turns, unless it is being dragged. */
    followTurn(dt, strength = 0.9) {
        if (mouseIsPressed) return;
        this.camera.theta -= this.input.getAxisInput().x * strength * dt;
    }

    turnCameraTo(angle, dt, speed = 1.6) {
        if (mouseIsPressed && !AGStageLocked()) return;
        let d = (angle - this.camera.theta) % TWO_PI;
        if (d > PI) d -= TWO_PI;
        if (d < -PI) d += TWO_PI;
        this.camera.theta += d * (1 - Math.exp(-speed * dt));
    }

    sound(name) { if (typeof AGAudio !== 'undefined') AGAudio.play(name); }

    _emit(name, detail = {}) {
        if (this.demo) return;                    // nothing counts while it plays by itself
        if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(name, { detail }));
    }

    /** A gem was picked up: it counts for the round and for unlocking things. */
    gotGem(x, y, z) {
        this.sound('collect');
        this.fx.burst(x, y, z, '#ffd24a', 10, 190);
        this.fx.pop('+1 💎', x, y - 40, z);
        this._emit('antigravity-collectible');
    }

    // ── Things many games draw ──────────────────────────────────────────────
    drawGem(x, y, z, size = 1) {
        const t = millis() / 1000;
        push();
        noStroke();
        translate(x, y - 34 * size + Math.sin(t * 3 + x * 0.01 + z * 0.01) * 6, z);
        rotateY(t * 2.4);
        fill('#ffd24a'); ambientMaterial('#ffd24a');
        push(); translate(0, 13 * size, 0); cone(18 * size, 26 * size, 6, 1); pop();
        push(); translate(0, -7 * size, 0); rotateX(PI); cone(18 * size, 14 * size, 6, 1); pop();
        pop();
    }

    /** The crown everybody is after. y = what it stands on. */
    drawCrown(x, y, z, size = 1) {
        const t = millis() / 1000, gold = '#ffd24a';
        push();
        noStroke();
        translate(x, y - 46 * size + Math.sin(t * 2) * 8, z);
        rotateY(t * 1.1); scale(size);
        fill(gold); ambientMaterial(gold); emissiveMaterial(120, 84, 10);
        cylinder(46, 26, 24, 1);
        for (let i = 0; i < 6; i++) {
            const a = i * TWO_PI / 6;
            push();
            translate(Math.sin(a) * 38, -30, Math.cos(a) * 38);
            push(); rotateX(PI); cone(14, 40, 10, 1); pop();
            fill(i % 2 ? '#ff5c7a' : '#5bd0ff'); ambientMaterial(i % 2 ? '#ff5c7a' : '#5bd0ff');
            translate(0, -22, 0); sphere(8, 12, 10);
            pop();
            fill(gold); ambientMaterial(gold);
        }
        pop();
    }

    block(x, y, z, w, h, d, color, r = 6) {      // y = its top
        push();
        noStroke();
        fill(color); ambientMaterial(color);
        translate(x, y + h / 2, z);
        AGShapes.draw({ shape: 'round', w, h, d, r });
        pop();
    }

    /** A model from MODEL, `tall` high (or `tall` = [w, h, d] to fill a box). */
    prop(id, x, y, z, tall, turn = 0, shade = 0, roll = 0) {
        const def = AGBake.definition(`${id}_1`);
        if (!def) return;
        const s = Game.sizes[id] || (Game.sizes[id] = AGShapes.size(def.model)), box = Array.isArray(tall);
        push();
        noStroke(); fill(255); ambientMaterial(255);
        translate(x, y, z);
        if (turn) rotateY(turn);
        if (roll) rotateZ(roll);
        if (box) scale(tall[0] / s.w, tall[1] / s.h, tall[2] / s.d); else scale(tall / s.h);
        model(AGBake.asset(`${id}_1`, shade));
        pop();
    }

    /** Leaves, rocks and posts between the camera and the player are not drawn. */
    clearView(p) {
        const cam = _renderer._curCamera, ex = cam.eyeX, ez = cam.eyeZ, L = Math.hypot(p.x - ex, p.z - ez) || 1, ux = (p.x - ex) / L, uz = (p.z - ez) / L;
        this.environment.skip = (o) => {
            const dx = o.pos.x - ex, dz = o.pos.z - ez;
            if (dx * dx + dz * dz > 1.6e6 || !/^(Tree|Pine|Birch|Palm|Cactus|Boulder|StreetLamp|Sign|Tank|Bush|TrafficLight|Balloon)_/.test(o.assetId)) return false;
            const r = o._reach * 0.55, along = dx * ux + dz * uz;
            return along > -r && along < L - 50 && Math.abs(dx * uz - dz * ux) < r + 30;
        };
    }

    /** Dark spot under someone in the air: it shows where they will land. */
    blob(x, y, z, r, alpha = 90) {
        push();
        noStroke();
        translate(x, y - 1.5, z);
        rotateX(HALF_PI);
        fill(0, 0, 0, alpha);
        ellipse(0, 0, r * 2, r * 2, 20);
        pop();
    }

    /** A ring of light on the ground. */
    ring(x, y, z, r, color, weight = 7) {
        push();
        noStroke();
        translate(x, y - 3, z);
        rotateX(HALF_PI);
        scale(r);
        emissiveMaterial(color);
        fill(color);
        AGShapes.draw({ shape: 'torus', r: 1, t: Math.round(weight / r * 200) / 200, n: 36 });
        pop();
    }

    /** Arrow on the floor, around the player, that points at the next goal. */
    guide(from, to, y = 0, color = '#ffffff') {
        const dx = to.x - from.x, dz = to.z - from.z, far = Math.hypot(dx, dz);
        if (far < 190) return;
        push();
        noStroke();
        fill(color); emissiveMaterial(color);
        const near = 88 + Math.sin(millis() / 160) * 5;
        translate(from.x + dx / far * near, y - 6, from.z + dz / far * near);
        rotateY(Math.atan2(dx, dz));
        rotateX(-HALF_PI);
        [-1, 1].forEach((s) => {                 // two halves, each drawn from its middle
            push();
            translate(s * 11.5, 0, 0);
            AGShapes.draw({ shape: 'prism', p: s < 0 ? [[0, 26], [-23, -12], [0, -3]] : [[0, 26], [0, -3], [23, -12]], d: 6 });
            pop();
        });
        pop();
    }

    /** Camera shake, called just before drawing. */
    applyShake() {
        const s = this.fx.shake;
        if (s <= 0.1 || CONFIG.settings.reduceMotion) return;
        translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s, 0);
    }

    init() {
        if (this._isInitialized && !this._isDisposed) return;
        this._isInitialized = true;
        this._isDisposed = false;
    }

    update(dt = 1 / 60) {
        if (this.input && typeof this.input.update === 'function') {
            this.input.update();
        }
        // Child classes should call super.update() or handle input update themselves
    }

    draw() {
        // Child classes must override
    }

    // ── Helpers de fondo en screen-space ─────────────────────────────────
    // Un quad con resetMatrix() escribe depth a ~la distancia de la cámara
    // default y OCLUYE toda la geometría más lejana. Después de dibujarlo se
    // limpia el z-buffer para que actúe solo como telón de fondo.
    _clearDepth() {
        if (typeof drawingContext !== 'undefined' && drawingContext.DEPTH_BUFFER_BIT) {
            AGWorld.flush();
            drawingContext.clear(drawingContext.DEPTH_BUFFER_BIT);
        }
    }

    /** Gradiente vertical de fondo. top/bottom = [r,g,b]. */
    _drawBackdropGradient(top, bottom) {
        if (typeof AGWorld !== 'undefined' && AGWorld.ready) {
            AGWorld.sky(top, bottom);
            if (typeof AGBackdrop !== 'undefined') AGBackdrop.draw(top, bottom, this.backdrop);
            return;
        }
        try {
            push(); resetMatrix(); noStroke();
            const w = (typeof width  !== 'undefined' ? width  : 800);
            const h = (typeof height !== 'undefined' ? height : 600);
            beginShape();
            fill(top[0], top[1], top[2]);       vertex(-w, -h, 0);
            fill(top[0], top[1], top[2]);       vertex( w, -h, 0);
            fill(bottom[0], bottom[1], bottom[2]); vertex( w, h, 0);
            fill(bottom[0], bottom[1], bottom[2]); vertex(-w, h, 0);
            endShape(CLOSE);
            pop();
        } catch (e) { /* el background() plano ya cubre */ }
        this._clearDepth();
    }

    /** Flash de pantalla completa (daño/muerte). Dibujar AL FINAL del draw. */
    _drawScreenFlash(r, g, b, alpha) {
        if (!(alpha > 0)) return;
        if (typeof AGWorld !== 'undefined' && AGWorld.ready) { AGWorld.flash(r, g, b, alpha); return; }
        try {
            push(); resetMatrix(); noStroke();
            const w = (typeof width  !== 'undefined' ? width  : 800);
            const h = (typeof height !== 'undefined' ? height : 600);
            this._clearDepth();   // garantiza que el flash quede ENCIMA de la escena
            fill(r, g, b, alpha);
            rect(-w, -h, w * 2, h * 2);
            pop();
        } catch (e) {}
    }

    setInputManager(inputManager, options = {}) {
        const ownsInput = options.ownsInput === true;
        if (this.input && this._ownsInput && this.input !== inputManager && typeof this.input.dispose === 'function') {
            this.input.dispose();
        }
        this.input = inputManager || null;
        this._ownsInput = ownsInput;
    }

    dispose() {
        if (this._isDisposed) return;
        this._isDisposed = true;
        this._isInitialized = false;
        if (this.input && this._ownsInput && typeof this.input.dispose === 'function') {
            this.input.dispose();
        }
        if (this._ownsInput) this.input = null;
    }

    unload() {
        this.dispose();
    }

    // Helper to expose to window
    static expose(instance) {
        window.game = instance;
    }
}

Game.sizes = {};

const AGStageLocked = () => typeof AGStage !== 'undefined' && AGStage.locked;

// ── A body that runs, jumps and falls ───────────────────────────────────────
// Used by every game with someone on foot, so they all handle the same way.
// `pos` is a p5 vector (y down). The world is a function: floor(x, z, y) gives the
// height of the ground under a point, or null over a void; walls(x, z, y) pushes
// a point out of solid things.
class Body {
    constructor(character, options = {}) {
        this.character = character;
        this.pos = createVector(0, 0, 0);
        this.vx = 0; this.vy = 0; this.vz = 0;
        this.facing = 0;
        this.radius = 30;
        this.speed = 260;            // jog
        this.sprint = 430;           // with Shift
        this.accel = 11;             // how fast it reaches the speed it wants
        this.airControl = 0.55;
        this.gravity = 1650;
        this.jumpSpeed = 600;        // about 110 high
        this.steps = 0;              // strides walked, for the feet
        this.emote = null;
        Object.assign(this, options);
        this.place(0, 0, 0, 0);
    }

    place(x, y, z, facing = this.facing) {
        this.pos.set(x, y, z);
        this.vx = this.vy = this.vz = 0;
        this.facing = facing;
        this.grounded = true;
        this._sinceGround = 0;
        this._sinceJump = 9;
        this.landed = this.jumped = false;
    }

    get pace() { return Math.hypot(this.vx, this.vz); }

    /** want: { x, z, amount } from Game.heading(). */
    update(dt, want, world, input = {}) {
        this.landed = this.jumped = false;
        const top = (input.sprint ? this.sprint : this.speed) * (input.slow || 1);
        const k = 1 - Math.exp(-this.accel * (this.grounded ? 1 : this.airControl) * dt);
        this.vx += (want.x * want.amount * top - this.vx) * k;
        this.vz += (want.z * want.amount * top - this.vz) * k;

        // Forgiving jumps: a moment after leaving an edge, or just before landing.
        this._sinceGround = this.grounded ? 0 : this._sinceGround + dt;
        this._sinceJump = input.jump ? 0 : this._sinceJump + dt;
        if (this._sinceJump < 0.13 && this._sinceGround < 0.11) {
            this.vy = -this.jumpSpeed;
            this.grounded = false;
            this.jumped = true;
            this._sinceGround = this._sinceJump = 9;
        }
        // Letting go early makes a smaller jump.
        const pull = this.vy < 0 && !input.jumpHeld && !this.launched ? 2.3 : 1;
        this.vy = Math.min(1500, this.vy + this.gravity * pull * dt);
        if (this.vy >= 0) this.launched = false;

        const x0 = this.pos.x, z0 = this.pos.z, y0 = this.pos.y;
        // In short steps, so no wall is thin enough to be jumped over.
        const steps = world.walls ? Math.max(1, Math.ceil(this.pace * dt / (this.radius * 0.4))) : 1;
        for (let i = 0; i < steps; i++) {
            const nx = this.pos.x + this.vx * dt / steps, nz = this.pos.z + this.vz * dt / steps, free = world.walls ? world.walls(nx, nz, y0) : { x: nx, z: nz };
            this.pos.x = free.x; this.pos.z = free.z;
        }
        const y = y0 + this.vy * dt;
        const ground = world.floor(this.pos.x, this.pos.z, y0);
        if (ground !== null && this.vy >= 0 && y >= ground - (this.grounded ? 14 : 0)) {
            this.landed = !this.grounded;
            this.fallSpeed = this.vy;
            this.pos.y = ground; this.vy = 0; this.grounded = true;
        } else { this.pos.y = y; this.grounded = false; }

        if (want.amount > 0.05) this.turn(Math.atan2(want.x, want.z), dt, this.grounded ? 13 : 8);
        this.steps += Math.hypot(this.pos.x - x0, this.pos.z - z0);
    }

    turn(angle, dt, speed = 13) {
        let d = (angle - this.facing) % TWO_PI;
        if (d > PI) d -= TWO_PI;
        if (d < -PI) d += TWO_PI;
        this.facing += d * (1 - Math.exp(-speed * dt));
    }

    /** Choose the move that matches what the body is doing. */
    animate(dt, options = {}) {
        const c = this.character, pace = this.pace;
        c.onFeet = true;
        c.crouch += ((options.crouch || 0) - c.crouch) * (1 - Math.exp(-14 * dt));
        let state = 'IDLE', act = options.act || null, stride = 150;
        if (!this.grounded && !act) { state = 'JUMP_IDLE'; act = this.vy > 120 ? 'fall' : null; }
        else if (pace > 200) { state = 'RUN'; stride = 250; }
        else if (pace > 14) state = 'WALK';
        else if (this.emote) state = this.emote;
        c.act = act;
        c.setState(state);
        c.step = pace > 14 || act ? this.steps / stride : undefined;
        // The classic clips run on time: match it to the ground covered.
        c.animator.timeScale = state === 'RUN' ? constrain(pace / 250 * TWO_PI / 10, 0.5, 2) : state === 'WALK' ? constrain(pace / 130 * TWO_PI / 4, 0.4, 2.2) : 1;
        if (state === 'JUMP_IDLE') { c.animator.timeScale = 0; c.animator.currentTime = 0.19; }
        c.update(dt, createVector(this.vx, 0, this.vz), 0, this.facing);
    }

    draw() {
        push();
        translate(this.pos.x, this.pos.y, this.pos.z);
        rotateY(this.facing);
        this.character.display();
        pop();
    }
}

// ── Small effects ───────────────────────────────────────────────────────────
class GameFx {
    constructor() { this.bits = []; this.shake = 0; this.flash = 0; this.flashColor = [255, 60, 60]; }

    clear() { this.bits.length = 0; this.shake = 0; this.flash = 0; }

    /** Pieces flying out of a point. */
    burst(x, y, z, color, count = 12, speed = 260, size = 8) {
        if (typeof CONFIG !== 'undefined' && CONFIG.settings.reduceMotion) count = Math.ceil(count / 3);
        for (let i = 0; i < count && this.bits.length < 70; i++) {
            const a = Math.random() * Math.PI * 2, up = Math.random(), s = speed * (0.4 + Math.random() * 0.6);
            this.bits.push({ x, y, z, vx: Math.cos(a) * s, vy: -up * s * 1.1, vz: Math.sin(a) * s, life: 0.45 + Math.random() * 0.35, age: 0, size: size * (0.6 + Math.random() * 0.8), color, g: 900 });
        }
    }

    /** A puff on the ground: running, landing, sliding. */
    dust(x, y, z, count = 3, color = '#cfd3da', size = 9) {
        for (let i = 0; i < count && this.bits.length < 70; i++) {
            const a = Math.random() * Math.PI * 2;
            this.bits.push({ x: x + Math.cos(a) * 10, y: y - 4, z: z + Math.sin(a) * 10, vx: Math.cos(a) * 55, vy: -30, vz: Math.sin(a) * 55, life: 0.4, age: 0, size, color, g: -20 });
        }
    }

    hit(amount = 18, flash = 90, color = [255, 60, 60]) { this.shake = Math.max(this.shake, amount); this.flash = flash; this.flashColor = color; }

    /** Words that rise from a point of the world. */
    pop(text, x, y, z, big = false) {
        if (typeof AGShell === 'undefined' || typeof screenPosition === 'undefined') return;
        const p = screenPosition(x, y, z);
        if (Number.isFinite(p.x)) AGShell.pop(text, p.x, p.y, big);
    }

    update(dt) {
        this.shake *= Math.exp(-9 * dt);
        this.flash = Math.max(0, this.flash - 260 * dt);
        for (let i = this.bits.length - 1; i >= 0; i--) {
            const b = this.bits[i];
            b.age += dt;
            if (b.age > b.life) { this.bits.splice(i, 1); continue; }
            b.vy += b.g * dt;
            b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        }
    }

    draw() {
        noStroke();
        this.bits.forEach((b) => {
            const s = b.size * (1 - b.age / b.life);
            push();
            fill(b.color); emissiveMaterial(b.color);
            translate(b.x, b.y, b.z);
            rotateY(b.age * 6); rotateX(b.age * 5);
            box(s);
            pop();
        });
    }
}

// Global Export
if (typeof window !== 'undefined') {
    window.Game = Game;
    window.Body = Body;
    window.GameFx = GameFx;
}
