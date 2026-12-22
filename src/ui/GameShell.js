// src/ui/GameShell.js
// Everything on screen around a game, the same for all of them (CINEMATIC too):
//   before    what to do and with which keys, until the first input
//   during    numbers, hearts, gems and a meter, from game.hud()
//   after     the three goals of the level as stars, the record, and what is next
// It also decides when a game is paused: whenever something covers it.

const AGShell = (function () {
    'use strict';

    const el = (tag, className, text) => {
        const e = document.createElement(tag);
        if (className) e.className = className;
        if (text !== undefined) e.textContent = text;
        return e;
    };
    const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}.${Math.floor(s * 10 % 10)}`;
    const touch = () => matchMedia('(pointer: coarse)').matches || !!window.__forceMobile;
    const calm = () => typeof CONFIG !== 'undefined' && CONFIG.settings.reduceMotion;

    // On screen, an emoji says it; the words stay for tooltips and screen readers.
    const ICONS = {
        Time: '⏱️', Falls: '🪂', Strokes: '🏌️', Par: '⛳', Moves: '👣', 'In place': '📦', Metres: '📏', Bodies: '🎭', 'Be 4 different things': '🎭 4', Gems: '💎', Lap: '🏁', Drift: '🌀', Score: '🌀', Flags: '🚩', Place: '🏆', 'Win the race': '🥇', 'Deliver every box': '📦', 'Take everyone to the party': '🎉', 'Keep all your hearts': '❤️', 'Do not fall': '🪂 0', 'Best lap': '⚡', 'Best streak': '🔥', Coins: '🪙',
        Boost: '⚡', 'To the flag': '🚩', Power: '💪', Checkpoint: '🚩', '+1 stroke': '💦 +1', 'The flag is open!': '🔓🚩', 'Last lap!': '🏁 1', 'E: go in': '🚪 E', 'E: go out': '🚪 E',
        'Hole in one!': '🤯', 'Under par!': '😎', Par_: '👍', 'In the hole': '⛳', 'Reach the flag': '🚩', 'Collect every gem': '💎', 'Get it in the hole': '⛳', 'Finish the race': '🏁', 'Pass every checkpoint': '🏁', 'Put every box in place': '📦',
        'Play again': '🔄', 'Try again': '🔄', Next: '▶', Seconds: '⏱️', 'Keep editing': '✏️', 'Save the video': '💾', 'Act it yourself': '🎭', 'Place the camera yourself': '🎥', 'Use 3 shots or more': '🎞️ ≥ 3'
    };
    const PATTERNS = [
        [/^Finish in ([\d.]+) seconds$/, '⏱️ ≤ $1'], [/^Use (\d+) strokes or fewer$/, '🏌️ ≤ $1'], [/^Use (\d+) moves or fewer$/, '👣 ≤ $1'], [/^Use (\d+) or fewer$/, '🏌️ ≤ $1'],
        [/^Run (\d+) metres$/, '📏 $1'], [/^Score (\d+) sliding$/, '🌀 $1'], [/^Lap (\d+): (.+)$/, '🏁 $2'], [/^(\d+) in a row!?$/, '🔥 $1']
    ];
    function icon(text) {
        if (ICONS[text]) return ICONS[text];
        for (const [p, out] of PATTERNS) if (p.test(text)) return text.replace(p, out);
        return text;
    }
    /** Shows the emoji, keeps the words. */
    const say = (node, text) => {
        const short = icon(text);
        node.textContent = short;
        if (short !== text) { node.title = text; node.setAttribute('aria-label', text); }
        return node;
    };

    let root, stats, hearts, meter, note, gems, intro, result, fps, card;
    let shown = {}, pending = null, resultAt = 0;

    function build() {
        root = el('div'); root.id = 'gs';
        card = el('div', 'gs-card'); card.id = 'gs-top';
        hearts = el('div', 'gs-hearts');
        stats = el('div', 'gs-stats');
        meter = el('div', 'gs-meter'); meter.append(el('span'), el('i'));
        note = el('div', 'gs-note');
        card.append(stats, hearts, meter, note);
        gems = el('div', 'gs-card'); gems.id = 'gs-gems';
        fps = el('div', 'gs-card'); fps.id = 'gs-fps';
        intro = el('div', 'gs-card'); intro.id = 'gs-intro';
        root.append(card, gems, fps, intro);
        result = el('div'); result.id = 'gs-result';
        result.setAttribute('role', 'dialog');
        document.body.append(root, result);

        window.addEventListener('ag-round-over', (e) => { pending = e.detail; resultAt = performance.now() + (e.detail.win ? 1100 : 700); });
        ['ag-round-ready', 'antigravity-game-change'].forEach((n) => window.addEventListener(n, () => { pending = null; close(); showIntro(); }));
        window.addEventListener('keydown', onKey, true);
        showIntro();
        requestAnimationFrame(loop);
    }

    // ── Before ──────────────────────────────────────────────────────────────
    const definition = () => (window.game && GameRegistry.get(window.game.id)) || null;

    function showIntro() {
        const g = window.game, def = definition();
        intro.textContent = '';
        if (!g || !def) return;
        const goal = el('div', 'gs-goal', g.icons || def.icons);
        goal.setAttribute('role', 'img');
        goal.setAttribute('aria-label', g.goal || def.goal);
        goal.title = g.goal || def.goal;
        intro.append(goal);
        if (touch() || !CONFIG.settings.showHints) return;
        const keys = el('div', 'gs-keys');
        (def.keys || []).forEach(([key, emoji, what]) => {
            const k = el('span');
            k.title = what;
            k.setAttribute('aria-label', `${key}: ${what}`);
            k.append(el('kbd', '', key), document.createTextNode(emoji));
            keys.append(k);
        });
        intro.append(keys);
    }

    // ── During ──────────────────────────────────────────────────────────────
    const put = (name, value, write) => { if (shown[name] !== value) { shown[name] = value; write(value); } };

    function drawHud() {
        const g = window.game;
        const h = (g && g.hud && g.hud()) || {};
        const list = h.stats || [];
        put('stats', JSON.stringify(list.map((s) => s[0])), () => {
            stats.textContent = '';
            list.forEach(([label]) => { const s = el('div'); s.append(say(el('span'), label), el('b')); stats.append(s); });
            shown.values = {};
        });
        list.forEach(([, value], i) => {
            if (shown.values[i] === value) return;
            shown.values[i] = value;
            const b = stats.children[i] && stats.children[i].lastChild;
            if (b) b.textContent = value;
        });
        put('hearts', h.hearts ? h.hearts.join() : '', () => { hearts.textContent = h.hearts ? '❤️'.repeat(Math.max(0, h.hearts[0])) + '🖤'.repeat(Math.max(0, h.hearts[1] - h.hearts[0])) : ''; });
        put('meter', h.meter ? 'on' : '', (v) => { meter.style.display = v ? '' : 'none'; });
        if (h.meter) {
            put('meterName', h.meter.label, (v) => say(meter.firstChild, v));
            meter.lastChild.style.setProperty('--v', Math.max(0, Math.min(1, h.meter.value)).toFixed(3));
            put('meterColor', h.meter.color || '', (v) => meter.lastChild.style.setProperty('--ink', v || 'var(--c-accent)'));
        }
        put('note', h.note || '', (v) => { say(note, v); note.style.display = v ? '' : 'none'; });
        put('card', !!(list.length || h.hearts || h.meter || h.note), (v) => { card.style.display = v ? '' : 'none'; });
        put('gems', h.gems && h.gems[1] ? `${h.gems[2] || '💎'} ${h.gems[0]}/${h.gems[1]}` : '', (v) => { gems.textContent = v; gems.style.display = v ? '' : 'none'; bump(gems); });
        put('intro', !!g && !g.started && !g.over && !result.classList.contains('show'), (v) => intro.classList.toggle('show', v));
    }

    function bump(node) { node.classList.remove('bump'); void node.offsetWidth; node.classList.add('bump'); }

    /** Words that float up from a point of the screen. */
    function pop(text, x, y, big) {
        if (!root || root.querySelectorAll('.gs-pop').length > 8) return;
        const p = el('div', 'gs-pop' + (big ? ' big' : ''), icon(text));
        p.style.left = `${Math.max(60, Math.min(innerWidth - 60, x))}px`;
        p.style.top = `${Math.max(90, Math.min(innerHeight - 60, y))}px`;
        root.append(p);
        setTimeout(() => p.remove(), 950);
    }

    // ── After ───────────────────────────────────────────────────────────────
    function open(r) {
        const g = window.game, stop = AGQuest.of(r.level), before = stop && AGQuest.isDone(stop);
        const score = r.score || null;
        const saved = r.goals.length || score
            ? AGProgress.saveRound(r.level, r.goals.map((q) => q[1]), score ? score.value : null, score && score.best)
            : { fresh: 0, stars: 0 };
        const reached = stop && !before && AGQuest.isDone(stop) ? stop : null;
        if (reached) AGQuest.tell(reached);
        if (reached && reached.final) { AGRoad.ending(); return; }
        const show = (v) => (score.time ? clock(v) : String(Math.round(v)));
        const box = el('div', 'gs-box');
        const x = el('button', 'btn-icon gs-x', '✕'); x.title = 'Close'; x.onclick = () => { close(); if (g.resume) g.resume(); };
        box.append(x, el('h2', '', r.emoji || (r.win ? '🏆' : '😵')));
        if (score) {
            const s = el('div', 'gs-score');
            s.append(el('b', '', show(score.value)), say(el('span'), score.label));
            box.append(s);
            const best = `🥇 ${show(saved.best)}`;
            box.append(el('div', 'gs-best' + (saved.isBest && !saved.first ? ' new' : ''), best));
        }
        if (r.goals.length) {
            const list = el('div', 'gs-goals');
            r.goals.forEach(([text, now], i) => {
                const had = !!(saved.stars >> i & 1), row = el('div', now ? 'on' : had ? 'had' : '');
                row.style.setProperty('--i', i);
                row.append(el('i', '', '★'), say(el('span'), text));
                list.append(row);
            });
            box.append(list);
        }
        if (r.stats.length) {
            const s = el('div', 'gs-facts');
            r.stats.forEach(([label, value]) => { const d = el('div'); d.append(say(el('span'), label), el('b', '', String(value))); s.append(d); });
            box.append(s);
        }
        if (saved.fresh) box.append(el('div', 'gs-prize', `+${saved.fresh * 2} 💎`));
        if (reached) box.append(AGRoad.strip(reached));
        const actions = el('div', 'gs-actions');
        const button = (text, main, run) => { const b = el('button', 'std-btn' + (main ? ' std-btn-primary' : '')); say(b, text); b.onclick = run; actions.append(b); return b; };
        if (r.extra) button(r.extra[0], false, () => { close(); r.extra[1](); });
        const again = r.again ? button(r.again[0], !r.next, () => { close(); r.again[1](); }) : button(r.win ? 'Play again' : 'Try again', !r.next || !r.win, () => { close(); g.begin(); });
        result._main = again;
        const onward = AGQuest.next();
        if (reached && onward) {                       // the road goes on
            const b = result._main = el('button', 'std-btn std-btn-primary', `▶ ${onward.icon}`);
            b.title = onward.name; b.setAttribute('aria-label', onward.name);
            again.classList.remove('std-btn-primary');
            b.onclick = () => { close(); AGQuest.go(); };
            actions.append(b);
        } else if (r.next && r.win) result._main = button('Next', true, () => { close(); r.next(); });
        box.append(actions);
        result.textContent = '';
        result.append(box);
        result.classList.add('show');
        result._since = performance.now();
        if (r.win && !calm()) confetti();
        if (window.__mapSelector) window.__mapSelector.render();
    }

    function close() { result.classList.remove('show'); }

    function onKey(e) {
        if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
        const open = result.classList.contains('show');
        if (open && (e.code === 'Enter' || e.code === 'Space') && !e.repeat) {
            e.preventDefault(); e.stopPropagation();
            if (performance.now() - result._since > 450) result._main.click();
        } else if (open && e.code === 'KeyR') { e.stopPropagation(); close(); window.game.begin(); }
        else if (open && e.code === 'Escape') { e.stopPropagation(); result.querySelector('.gs-x').click(); }
        else if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();   // no page scroll, no button click
    }

    function confetti() {
        const colors = ['#5b7cfa', '#6ee7a8', '#ffd24a', '#ff7d9a', '#ffffff'];
        for (let i = 0; i < 46; i++) {
            const c = el('i', 'gs-confetti');
            c.style.cssText = `left:${50 + (Math.random() - 0.5) * 20}%;background:${colors[i % 5]};--x:${(Math.random() - 0.5) * 90}vw;--y:${30 + Math.random() * 70}vh;--r:${Math.random() * 900}deg;animation-delay:${Math.random() * 0.15}s`;
            result.append(c);
        }
        setTimeout(() => result.querySelectorAll('.gs-confetti').forEach((c) => c.remove()), 2400);
    }

    // ── Frame ───────────────────────────────────────────────────────────────
    let tick = 0;
    function loop() {
        requestAnimationFrame(loop);
        drawHud();
        if (pending && performance.now() > resultAt) { const r = pending; pending = null; open(r); }
        if (tick++ % 20) return;
        const on = CONFIG.settings.showFps && window.__agPerfMonitor;
        fps.style.display = on ? '' : 'none';
        if (on) fps.textContent = `${Math.round(window.__agPerfMonitor.summary().fpsAvg || 0)} FPS`;
    }

    window.addEventListener('load', () => { if (window.game) build(); else setTimeout(() => window.game && build(), 400); });

    return {
        pop, clock,
        /** Something covers the game: it waits. */
        paused() {
            return document.body.classList.contains('play-panels-open')
                || !!document.querySelector('dialog[open], #settings-backdrop.open, #ag-win')
                || result && result.classList.contains('show');
        },
        refreshIntro: () => root && showIntro()
    };
})();

if (typeof window !== 'undefined') window.AGShell = AGShell;
