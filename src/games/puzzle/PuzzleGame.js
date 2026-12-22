// src/games/puzzle/PuzzleGame.js
// Puzzle: push every box onto a mark. You can push, never pull.
//
// '#' wall, '$' box, '.' mark, '@' you, ' ' floor. `best` is the fewest moves
// that solve it (found by scripts/solve-puzzles.mjs, which also checks them).

// On ice a box does not stop until something is in the way. `way` is one of the
// shortest solutions (U D L R), for the player that shows how it goes.

const PUZZLE_WORLDS = {
    garden: { sky: [[120, 182, 232], [232, 244, 236]], land: '#a9d18a', floor: ['#ece3d3', '#e2d7c4'], wall: ['#5fae63', '#6bbb6c'], theme: 'hills', on: ['Flower', 'Mushroom'], near: ['Bush', 'Flower', 'Bench', 'Mushroom', 'Flower', 'Rock'], far: ['Tree', 'Birch', 'House', 'Pine', 'Tree', 'Fountain'] },
    store: { sky: [[206, 120, 84], [255, 224, 170]], land: '#b9a58c', floor: ['#cfc7b8', '#c5bcab'], wall: ['#b5763f', '#c4854a'], theme: 'city', on: ['Barrel', 'Crate'], near: ['Barrel', 'Crate', 'Pipes', 'Barrier', 'Crate', 'Barrel'], far: ['Bldg', 'Container', 'Tank', 'Bldg', 'Container', 'Shop'] },
    ice: { sky: [[104, 158, 220], [234, 244, 252]], land: '#eef5fb', floor: ['#c9ecf7', '#d8f3fb'], wall: ['#7fa9d8', '#8db7e4'], theme: 'hills', ice: true, on: ['Crystal', 'Rock'], near: ['Rock', 'Crystal', 'Log', 'Bush', 'Rock', 'Crystal'], far: ['Pine', 'Pine', 'House', 'Pine', 'Boulder', 'Pine'] },
    space: { sky: [[8, 8, 30], [70, 44, 124]], land: '#4a4388', floor: ['#8d86c9', '#827abf'], wall: ['#4b56a8', '#5763b8'], theme: 'none', on: ['Crystal', 'Lantern'], near: ['Crystal', 'Rock', 'Alien', 'Lantern', 'Rock', 'Crystal'], far: ['Boulder', 'Robot', 'Boulder', 'Tank', 'Crystal', 'Boulder'] }
};

const PUZZLE_LEVELS = [
    { name: 'One push', emoji: '🌱', world: 'garden', best: 6, way: 'UUULUR', map: ['#######', '##  . #', '##   ##', '#     #', '#  $  #', '#  @  #', '#######'] },
    { name: 'Two of them', emoji: '🌷', world: 'garden', best: 12, way: 'RRRURDUULLLL', map: ['########', '#.     #', '#    $ #', '# @$   #', '# #   .#', '#   # ##', '########'] },
    { name: 'Opposite ways', emoji: '🐝', world: 'garden', best: 18, way: 'RRRDRDRUULLLLULDDD', map: ['########', '#    # #', '#  #  .#', '#@ $   #', '#    $ #', '# # #  #', '#.# #  #', '########'] },
    { name: 'Go around', emoji: '📦', world: 'store', best: 26, way: 'LLLULDDDUUULDDDDRLLDRRURRR', map: ['#########', '#    #  #', '##$   $@#', '#     # #', '#    #  #', '#      .#', '#   . # #', '#########'] },
    { name: 'Three corners', emoji: '🚚', world: 'store', best: 27, way: 'LRULLDLLURRRDDLLLLULDRUURUL', map: ['#########', '#    #  #', '#.  #   #', '##    $.#', '#   $ $@#', '#       #', '#.  # # #', '#########'] },
    { name: 'Tight group', emoji: '🏗️', world: 'store', best: 36, way: 'RUULURURRDDDLLULDRDLLDLUUUUURDRRRURD', map: ['#########', '# . ##  #', '#   #   #', '##      #', '#  .$ #.#', '#  # $$ #', '#   @ ###', '#       #', '#########'] },
    { name: 'First slide', emoji: '🧊', world: 'ice', best: 14, way: 'DRUURULLDLURUL', map: ['#######', '#.  # #', '##    #', '#     #', '#  @$##', '##    #', '#######'] },
    { name: 'Two on ice', emoji: '⛄', world: 'ice', best: 24, way: 'DDDLLUUULDLDRDRUURULLDLU', map: ['########', '##. #  #', '##    @#', '#  $   #', '#    # #', '# # $  #', '#  .####', '########'] },
    { name: 'Curling', emoji: '🐧', world: 'ice', best: 41, way: 'DDDLLUULURRRDDLDLUDLUUURRRRDRRUULDRDLLULD', map: ['#########', '#.  #  .#', '# ###   #', '#   @   #', '# $#    #', '#$ $  # #', '#   . # #', '#########'] },
    { name: 'The columns', emoji: '🛸', world: 'space', best: 44, way: 'RUULRUURRRDRRDDLURULLLLULDLLDDDRRUUULLUURRRR', map: ['##########', '#     . ##', '# #.   # #', '#        #', '# $$###$ #', '#   # #  #', '# @    # #', '#.#    # #', '##########'] },
    { name: 'Dark side', emoji: '🌙', world: 'space', best: 48, way: 'URRDRRRRUUULLLDLDDRRUULLUURURRRDDDULLLULDRDLLDLU', map: ['#########', '#  .    #', '# #  ## #', '#.#   $ #', '#     #$#', '#   #$ .#', '#@#     #', '#########'] },
    { name: 'Long way home', emoji: '🚀', world: 'space', best: 63, way: 'LLULULULDDDDRDRRRRDRUULLDLLLULLDRRRRRURRUDDDLUUULLULLULDDDLDRRR', map: ['##########', '#   ##   #', '# $  ##  #', '##  $ #..#', '## ##  @ #', '#    #   #', '#   $.   #', '# ## ##  #', '##########'] }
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
        this.world = PUZZLE_WORLDS[PUZZLE_LEVELS[this.level].world];
        this.backdrop = { theme: this.world.theme, ground: 60 };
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
            while (this.world.ice && !this._wall(box.x + dx, box.y + dy) && !this._box(box.x + dx, box.y + dy)) { box.x += dx; box.y += dy; }
            this.pushing = box;
            this.sound('push');
        }
        this.stepTime = 0.17 + (box ? (Math.abs(box.x - box.fx) + Math.abs(box.y - box.fy) - 1) * 0.05 : 0);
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
        const W = this.world;
        background(...W.sky[1]);
        this._drawBackdropGradient(...W.sky);
        this.applyShake();
        ambientLight(72, 72, 84);
        directionalLight(224, 212, 190, -0.45, 0.85, -0.35);
        const c = this.cell;
        this.block(0, 34, 0, this.cols * c + 5200, 30, this.rows * c + 5200, W.land, 4);
        const list = (l) => l.map((n) => `${n}_1`);
        AGDecor.draw(AGDecor.around(`puzzle${this.level}`, { w: this.cols * c, d: this.rows * c, y: 34, gap: 330, count: 54, camera: PI, near: list(W.near), far: list(W.far) }));
        this.map.forEach((line, y) => [...line].forEach((ch, x) => {
            const p = this._at(x, y);
            if (ch === '#') {
                this.block(p.x, -62, p.z, c - 2, 96, c - 2, W.wall[(x + y) % 2], 9);
                const n = (x * 7 + y * 13) % 9;
                if (n < 2 && y < this.rows - 2) this.prop(W.on[n], p.x, -62, p.z, 52, n * 2 + x);
            } else this.block(p.x, 0, p.z, c, 34, c, W.floor[(x + y) % 2], 4);
        }));
        this.marks.forEach((m) => { const p = this._at(m.x, m.y); this.ring(p.x, 1, p.z, 33, '#f0705c', 6); this.block(p.x, -2, p.z, 24, 4, 24, '#f0705c', 2); });
        this.boxes.forEach((b) => {
            const k = b === this.pushing ? this.k : 1, p = this._at(b.fx + (b.x - b.fx) * k, b.fy + (b.y - b.fy) * k);
            const on = k >= 1 && this._mark(b.x, b.y), s = 1 + Math.sin(b.press * PI) * 0.1;
            // Sad until it gets where it wants to be.
            const t = millis() / 1000 + b.x, hop = on ? Math.abs(Math.sin(t * 4)) * 8 : 0;
            this.block(p.x, -14, p.z, 78, 14, 78, on ? '#6ecf96' : '#d9a15f', 6);
            this.prop(on ? 'Grin' : 'Sad', p.x, -14 - hop, p.z, 88 * s, this.camera.theta, 0, on ? Math.sin(t * 4) * 0.08 : 0);
        });
        this.body.draw();
        this.fx.draw();
    }
}

if (typeof window !== 'undefined') {
    window.PuzzleGame = PuzzleGame;
    if (typeof GameRegistry !== 'undefined') GameRegistry.setFactory('PUZZLE', () => new PuzzleGame());
}
