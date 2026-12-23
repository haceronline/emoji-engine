// src/caballo/Goals.js
// The goals of two of the games of CABALLO MODE:
//
//   💪 work out        RUNNER   burn 100 kcal: distance, jumps and slides all count
//   💰 make money      DRIFT    first place against three horses takes the purse, $1000
//
// The world is in Mundo.js and the game to win in Beat.js.

(function () {
    'use strict';
    if (typeof RunnerGame === 'undefined') return;                       // only PLAY has the games
    const { wrap, hype } = window.Caballo, GOLD = AGEdition.GOLD;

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
    const PURSE = 1000;                                                  // for the first one across the line
    wrap(DriftGame.prototype, 'finish', function (run, result) {
        const first = !this.rivals || !this.rivals.length || this.place === 1;
        result.win = first;
        result.goals = [[`💵 $${PURSE}`, first], ['Finish the race', true], result.goals[2]];
        result.emoji = first ? '💰' : '😵';
        if (first) { if (window.Botonazos && !this.demo) window.Botonazos.say('dame', 1); hype(20); this.fx.burst(this.character.position.x, -90, this.character.position.z, GOLD, 40, 560, 14); }
        run(result);
    });
})();
