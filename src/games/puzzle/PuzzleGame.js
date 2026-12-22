// src/games/puzzle/PuzzleGame.js
// Puzzle: push every box onto a mark. You can push, never pull.
//
// '#' wall, '$' box, '.' mark, '@' you, ' ' floor. `best` is the fewest moves
// that solve it (found by scripts/solve-puzzles.mjs, which also checks them).

const PUZZLE_LEVELS = [
    { name: 'One push', best: 6, map: ['#######', '##  . #', '##   ##', '#     #', '#  $  #', '#  @  #', '#######'] },
    { name: 'Two of them', best: 12, map: ['########', '#.     #', '#    $ #', '# @$   #', '# #   .#', '#   # ##', '########'] },
    { name: 'Opposite ways', best: 18, map: ['########', '#    # #', '#  #  .#', '#@ $   #', '#    $ #', '# # #  #', '#.# #  #', '########'] },
    { name: 'Go around', best: 26, map: ['#########', '#    #  #', '##$   $@#', '#     # #', '#    #  #', '#      .#', '#   . # #', '#########'] },
    { name: 'Three corners', best: 27, map: ['#########', '#    #  #', '#.  #   #', '##    $.#', '#   $ $@#', '#       #', '#.  # # #', '#########'] },
    { name: 'Tight group', best: 36, map: ['#########', '# . ##  #', '#   #   #', '##      #', '#  .$ #.#', '#  # $$ #', '#   @ ###', '#       #', '#########'] },
    { name: 'The columns', best: 44, map: ['##########', '#     . ##', '# #.   # #', '#        #', '# $$###$ #', '#   # #  #', '# @    # #', '#.#    # #', '##########'] },
    { name: 'Long way home', best: 63, map: ['##########', '#   ##   #', '# $  ##  #', '##  $ #..#', '## ##  @ #', '#    #   #', '#   $.   #', '# ## ##  #', '##########'] }
];

class PuzzleGame extends Game {
    constructor() {
        super();
        this.backdrop = { theme: 'hills', ground: 60 };
        this.environment = null;
        this.character = new Character(CONFIG);
        this.body = new Body(this.character);
        this.playerPosition = this.body.pos;
        this.cell = 110;
        this.stepTime = 0.17;
        this.camera.phi = 2.5;
        this._build();
    }

    levels() { return PUZZLE_LEVELS; }

    _build() {
        this.map = PUZZLE_LEVELS[this.level].map;
        this.rows = this.map.length; this.cols = this.map[0].length;
        this.boxes = []; this.marks = [];
        this.map.forEach((line, y) => [...line].forEach((c, x) => {
            if ('$*'.includes(c)) this.boxes.push({ x, y, fx: x, fy: y, press: 0 });
            if ('.*+'.includes(c)) this.marks.push({ x, y });
            if ('@+'.includes(c)) this.me = { x, y, fx: x, fy: y };
        }));
    }

    restart() {
        this._build();
        this.moves = 0; this.past = []; this.k = 1; this.pushing = null;
        this.camera.theta = PI;
        this.camera.radius = Math.max(this.rows, this.cols) * this.cell * 1.02 * (height > width ? 1.45 : 1);
        this._place();
        this.body.facing = 0;
    }

    limits() { const b = PUZZLE_LEVELS[this.level].best; return [Math.ceil(b * 1.6), Math.ceil(b * 1.15)]; }

    hud() {
        return { stats: [['Moves', String(this.moves)], ['In place', `${this.boxes.filter((b) => this._mark(b.x, b.y)).length} / ${this.marks.length}`]] };
    }

    // ── Rules ───────────────────────────────────────────────────────────────
    _wall(x, y) { return (this.map[y] || '#')[x] === '#'; }
    _mark(x, y) { return this.marks.some((m) => m.x === x && m.y === y); }
    _box(x, y) { return this.boxes.find((b) => b.x === x && b.y === y); }

    /** One step. Returns false if something is in the way. */
    step(dx, dy) {
        const x = this.me.x + dx, y = this.me.y + dy, box = this._box(x, y);
        this._want = Math.atan2(-dx, -dy);
        if (this._wall(x, y) || (box && (this._wall(x + dx, y + dy) || this._box(x + dx, y + dy)))) {
            if (!this._bumped) { this._bumped = true; this.sound('step'); this.lean = 1; }
            return false;
        }
        this.past.push({ me: [this.me.x, this.me.y], boxes: this.boxes.map((b) => [b.x, b.y]) });
        this.me.fx = this.me.x; this.me.fy = this.me.y; this.me.x = x; this.me.y = y;
        this.pushing = null;
        if (box) {
            box.fx = box.x; box.fy = box.y; box.x += dx; box.y += dy;
            this.pushing = box;
            this.sound('push');
        }
        this.moves += 1; this.k = 0;
        return true;
    }

    undo() {
        const was = this.past.pop();
        if (!was) return;
        Object.assign(this.me, { x: was.me[0], y: was.me[1], fx: was.me[0], fy: was.me[1] });
        this.boxes.forEach((b, i) => { [b.x, b.y] = was.boxes[i]; b.fx = b.x; b.fy = b.y; });
        this.moves -= 1; this.k = 1; this.pushing = null;
        this.sound('ui');
    }

    // ── Frame ───────────────────────────────────────────────────────────────
    update(dt) {
        super.update(dt);
        const want = this.heading();
        if (want.amount < 0.4) this._bumped = false;
        if (this.input.tap('KeyZ', 'KeyU', 'Backspace')) this.undo();
        // A quick tap in the middle of a step is remembered.
        if (this.input.tap('KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight')) { this._bumped = false; this._next = this._way(want); }
        if (this.k < 1) {
            const before = this.k;
            this.k = Math.min(1, this.k + dt / this.stepTime);
            if (this.k >= 1 && before < 1) this._arrived();
        }
        if (this.k >= 1 && !this.over) {
            const way = this._next || (want.amount > 0.4 ? this._way(want) : null);
            this._next = null;
            if (way && !this._bumped) this.step(way[0], way[1]);
        }
        this._pose(dt, want.amount > 0.4);
        this._look();
    }

    _way(want) {
        if (want.amount < 0.4) return null;
        return Math.abs(want.x) > Math.abs(want.z) ? [want.x > 0 ? -1 : 1, 0] : [0, want.z > 0 ? -1 : 1];
    }

    _arrived() {
        const b = this.pushing;
        if (!b || !this._mark(b.x, b.y)) return;
        const p = this._at(b.x, b.y);
        b.press = 1;
        const done = this.boxes.every((q) => this._mark(q.x, q.y));
        this.sound(done ? 'victory' : 'objective');
        this.fx.burst(p.x, -60, p.z, '#6ee7a8', 12, 260);
        if (!done) return;
        const [good, great] = this.limits();
        this.finish({
            title: 'Solved', goals: [['Put every box in place', true], [`Use ${good} moves or fewer`, this.moves <= good], [`Use ${great} moves or fewer`, this.moves <= great]],
            score: { label: 'Moves', value: this.moves, best: 'low' }
        });
    }

    idle(dt) {
        if (this.k < 1) this.k = Math.min(1, this.k + dt / this.stepTime);
        this._pose(dt, false);
        this._look();
    }

    _at(x, y) { return { x: ((this.cols - 1) / 2 - x) * this.cell, z: ((this.rows - 1) / 2 - y) * this.cell }; }

    _place() {
        const k = this.k, m = this.me, p = this._at(m.fx + (m.x - m.fx) * k, m.fy + (m.y - m.fy) * k);
        this.body.pos.set(p.x, 0, p.z);
    }

    _pose(dt, going) {
        const b = this.body, x = b.pos.x, z = b.pos.z;
        this._place();
        b.steps += Math.hypot(b.pos.x - x, b.pos.z - z);
        if (this._want !== undefined) { b.turn(this._want, dt, 18); }
        this.lean = Math.max(0, (this.lean || 0) - dt * 5);
        const c = b.character, moving = this.k < 1 || (going && !this._bumped);
        c.onFeet = true;
        c.act = this.pushing && moving || this.lean > 0 ? 'push' : null;
        c.setState(this.over ? 'CELEBRATE' : moving ? 'WALK' : 'IDLE');
        c.step = b.steps / (this.pushing ? 95 : 150);
        c.animator.timeScale = moving ? 1.8 : 1;
        c.update(dt, createVector(moving ? 100 : 0, 0, 0), 0, b.facing);
        this.boxes.forEach((q) => { q.press = Math.max(0, q.press - dt * 3); });
    }

    _look() {
        this.camera.phi = constrain(this.camera.phi, 2, 3);
        this.camera.update(createVector(this.body.pos.x * 0.12, 82, this.body.pos.z * 0.12 - 20), this.input.getMouseDelta());
    }

    // ── Drawing ─────────────────────────────────────────────────────────────
    draw() {
        background(236, 226, 210);
        this._drawBackdropGradient([176, 198, 226], [246, 232, 212]);
        this.applyShake();
        ambientLight(72, 72, 84);
        directionalLight(224, 212, 190, -0.45, 0.85, -0.35);
        const c = this.cell;
        this.block(0, 34, 0, this.cols * c + 5200, 30, this.rows * c + 5200, '#a9d18a', 4);
        AGDecor.draw(AGDecor.around('garden', { w: this.cols * c, d: this.rows * c, y: 34, gap: 330, count: 54, camera: PI, near: ['Bush_1', 'Flower_1', 'Bench_1', 'Mushroom_1', 'Flower_1', 'Rock_1'], far: ['Tree_1', 'Birch_1', 'House_1', 'Pine_1', 'Tree_1', 'Fountain_1'] }));
        this.map.forEach((line, y) => [...line].forEach((ch, x) => {
            const p = this._at(x, y);
            if (ch === '#') this.block(p.x, -62, p.z, c - 2, 96, c - 2, (x + y) % 2 ? '#6b7fb0' : '#7388bb', 9);
            else this.block(p.x, 0, p.z, c, 34, c, (x + y) % 2 ? '#ece3d3' : '#e2d7c4', 4);
        }));
        this.marks.forEach((m) => { const p = this._at(m.x, m.y); this.ring(p.x, 1, p.z, 33, '#f0705c', 6); this.block(p.x, -2, p.z, 24, 4, 24, '#f0705c', 2); });
        this.boxes.forEach((b) => {
            const k = b === this.pushing ? this.k : 1, p = this._at(b.fx + (b.x - b.fx) * k, b.fy + (b.y - b.fy) * k);
            const on = k >= 1 && this._mark(b.x, b.y), s = 1 + Math.sin(b.press * PI) * 0.1;
            push();
            translate(p.x, 0, p.z); scale(s);
            this.block(0, -82, 0, 84, 82, 84, on ? '#6ecf96' : '#d9a15f', 9);
            this.block(0, -86, 0, 60, 8, 60, on ? '#a5ecc1' : '#efc48b', 4);
            pop();
        });
        this.body.draw();
        this.fx.draw();
    }
}

if (typeof window !== 'undefined') {
    window.PuzzleGame = PuzzleGame;
    if (typeof GameRegistry !== 'undefined') GameRegistry.setFactory('PUZZLE', () => new PuzzleGame());
}
