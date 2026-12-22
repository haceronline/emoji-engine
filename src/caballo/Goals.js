// src/caballo/Goals.js
// CABALLO MODE is three games with one goal each:
//
//   💪 work out        RUNNER   burn 100 kcal: distance, jumps and slides all count
//   💰 make money      WALKER   $1000: coins, whatever you smash, whoever you knock out
//   🏆 WIN THE GAME    DRIFT    first place against three horses, and the cup is yours

(function () {
    'use strict';
    if (typeof RunnerGame === 'undefined') return;                       // only PLAY has the games
    const { wrap, tune, hype } = window.Caballo, GOLD = AGEdition.GOLD;

    // ── 💪 Work out ─────────────────────────────────────────────────────────
    const KCAL = 100, r = RunnerGame.prototype;
    wrap(r, 'restart', function (run) { run(); this.jumps = this.slides = 0; this._burnt = 0; });
    r.kcal = function () { return Math.min(KCAL, this.far / 40 * 0.1 + this.jumps * 1.5 + this.slides * 1.5); };
    wrap(r, 'update', function (run, dt) {
        const air = this.y < 0, low = this.slide > 0, again = this._again;
        run(dt);
        const did = (!air && this.y < 0) || (again && !this._again && air) ? 'jumps' : !low && this.slide > 0 ? 'slides' : null;
        if (did) { this[did] += 1; this.fx.pop('🔥 +1.5', this.x + 60, this.y - 130, this.far); }
        const mark = Math.floor(this.kcal() / 25);
        if (mark > this._burnt && mark < 4) { this._burnt = mark; this.sound('objective'); this.fx.pop(`🔥 ${mark * 25}`, this.x, -240, this.far, true); }
        if (this.kcal() >= KCAL && !this.over) { this.sound('victory'); this._end(); }
    });
    r.hud = function () {
        return { stats: [['🔥', `${Math.floor(this.kcal())} kcal`], ['⤴️', String(this.jumps)]], hearts: [this.hearts, 3], meter: { label: '💪', value: this.kcal() / KCAL, color: '#ff5a36' }, note: this.form ? `${this.form.emoji} ${Math.ceil(this.formFor)}` : '' };
    };
    r._end = function () {
        const win = this.kcal() >= KCAL;
        this.finish({
            win, emoji: win ? '💪' : '😵', goals: [[`🔥 ${KCAL} kcal`, win], ['❤️❤️❤️', win && this.hearts === 3], ['⤴️ 20', this.jumps >= 20]],
            score: win ? { label: 'Time', value: this.time, best: 'low', time: true } : null, stats: [['🔥', `${Math.floor(this.kcal())} kcal`], ['📏', `${this.metres} m`]]
        });
    };

    // ── 💰 Make money ───────────────────────────────────────────────────────
    const RICH = 1000, FAST = 75, w = WalkerGame.prototype;
    const now = MapPresets.now;                                          // every city is about money here
    MapPresets.now = function (mode) { const m = now.call(this, mode); return mode === 'WALKER' ? { ...m, quest: 'gems', foes: m.foes || ['Robot', 3] } : m; };
    /** Money in, with its number floating up. */
    w.earn = function (n, x, y, z) {
        if (this.demo) return;
        if (this.over || this.freeRoam) return;
        this.cash = Math.min(RICH, this.cash + n);
        this.fx.pop(`+$${n}`, x, y, z, n >= 100);
        if (this.cash < RICH) return;
        this.sound('victory');
        this.fx.burst(x, y, z, GOLD, 34, 520, 14);
        this.finish({
            win: true, emoji: '💰', goals: [[`💵 $${RICH}`, true], ['❤️❤️❤️', !this.lives || this.lives[0] === 3], [`⏱️ ≤ ${FAST}`, this.time <= FAST]],
            score: { label: 'Time', value: this.time, best: 'low', time: true }, stats: [['💥', this.smashed]]
        });
    };
    wrap(w, 'restart', function (run) { this.cash = 0; this.smashed = 0; run(); this.icons = null; this.goal = null; this.environment.hideGems = this.environment.hideFlags = true; });
    w._pickUp = function () {
        const p = this.playerPosition;
        this.environment.getCollectibles().forEach((c) => {
            const m = c.metadata;
            if (m.collected) { if (this.time - m.at > 14) m.collected = false; return; }                // coins come back
            if (this._interiorState.active || Math.hypot(p.x - c.pos.x, p.z - c.pos.z) > 82) return;
            m.collected = true; m.at = this.time;
            this.sound('collect'); this.fx.burst(c.pos.x, c.pos.y - 60, c.pos.z, GOLD, 12, 260);
            this.earn(100, c.pos.x, c.pos.y - 110, c.pos.z);
        });
    };
    w._nextStop = function () {
        const p = this.playerPosition, d = (o) => Math.hypot(o.pos.x - p.x, o.pos.z - p.z);
        return this.environment.getCollectibles().filter((o) => !o.metadata.collected).sort((a, b) => d(a) - d(b))[0] || null;
    };
    w._par = () => FAST;
    wrap(w, '_trample', function (run, dt) {
        const n = this._flying.length;
        run(dt);
        this._flying.slice(n).forEach((f) => { this.smashed += 1; this.earn(25, f.home.x, -110, f.home.z); });
    });
    wrap(Foe.prototype, 'update', function (run, dt, ...more) { const what = run(dt, ...more), g = window.game; if (what === 'bonk' && g && g.earn) g.earn(50, this.x, -190, this.z); return what; });
    wrap(w, 'finish', function (run, result) {
        if (!result.win) Object.assign(result, { goals: [[`💵 $${RICH}`, false], ['❤️❤️❤️', false], [`⏱️ ≤ ${FAST}`, false]], stats: [['💵', `$${this.cash}`]] });
        run(result);
    });
    const hud = w.hud;
    w.hud = function () {
        const h = hud.call(this);
        return this.freeRoam ? { note: h.note } : { stats: [['💵', `$${this.cash}`], ['Time', AGShell.clock(this.time)]], hearts: this.lives, note: h.note, meter: { label: '💰', value: this.cash / RICH, color: GOLD } };
    };
    wrap(w, '_drawQuest', function (run) {
        run();
        const t = millis() / 1000, eye = _renderer._curCamera;
        this.environment.getCollectibles().forEach((c) => {
            const { x, y, z } = c.pos;
            if (c.metadata.collected || Math.hypot(x - eye.eyeX, z - eye.eyeZ) > 5200) return;
            push(); translate(x, y - 68 - Math.sin(t * 3 + x) * 9, z); rotateY(t * 2.6 + x); rotateX(HALF_PI); noStroke();
            fill(GOLD); emissiveMaterial(110, 72, 0); cylinder(40, 11, 28, 1);
            fill('#fff0b8'); emissiveMaterial(130, 100, 30); cylinder(27, 14, 24, 1); pop();
            this.ring(x, y, z, 58, GOLD, 5);
        });
    });

    // ── 🏆 Win the game ─────────────────────────────────────────────────────
    wrap(DriftGame.prototype, 'finish', function (run, result) {
        const first = !this.rivals || !this.rivals.length || this.place === 1;
        result.win = first;
        result.goals = [['Win the race', first], ['Finish the race', true], result.goals[2]];
        if (first) { hype(20); this.fx.burst(this.character.position.x, -90, this.character.position.z, GOLD, 40, 560, 14); }
        run(result);
    });
})();
