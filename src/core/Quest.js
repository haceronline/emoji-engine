// src/core/Quest.js
// The road to the crown: one clear goal over all of Emoji Engine, WIN THE GAME.
// Twelve short stops take you through every game and every tool, one at a time, and
// the last one is the crown. Nothing is timed, nothing is lost by leaving, and any
// other level can be played at any moment.
//
// A stop is a level to win (level: 'MODE/id', as in AGProgress records; winning is
// its first star) or something to make on a page.

const AGQuest = (function () {
    'use strict';

    const KEY = AGEdition.key('ag_quest'), GO = AGEdition.key('ag_go');
    const STOPS = AGEdition.stops || [
        { icon: '🌅', name: 'Cross the city', level: 'WALKER/walker-sunset-plaza' },
        { icon: '🙂', name: 'Choose who you are', page: 'me' },
        { icon: '🦘', name: 'Jump to the flag', level: 'PLATFORM/0' },
        { icon: '🏎️', name: 'Finish a race', level: 'DRIFT/drift-neon-speedway' },
        { icon: '🕺', name: 'Invent a move', page: 'move' },
        { icon: '🧩', name: 'Solve a puzzle', level: 'PUZZLE/0' },
        { icon: '🌳', name: 'Find your friends', level: 'WALKER/walker-park-path' },
        { icon: '💨', name: 'Run 300 metres', level: 'RUNNER/0' },
        { icon: '🗺️', name: 'Build something', page: 'map' },
        { icon: '⛳', name: 'Get it in the hole', level: 'GOLF/0' },
        { icon: '🎬', name: 'Shoot a scene', level: 'SCENES/0' },
        { icon: '🏖️', name: 'Reach the coast', level: 'PLATFORM/1' },
        { icon: '👑', name: 'Win the crown', level: 'PLATFORM/8', final: true }
    ];
    // Levels that can give stars, for whoever wants more after the crown.
    const ALL_STARS = AGEdition.stars || { WALKER: 11, DRIFT: 6, PLATFORM: 9, RUNNER: 1, GOLF: 10, PUZZLE: 12 };
    const page = () => document.documentElement.dataset.page || 'play';
    const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
    const tell = (stop) => window.dispatchEvent(new CustomEvent('ag-quest', { detail: { stop } }));

    const isDone = (stop) => (stop.page ? !!(read().made || {})[stop.page] : !!(AGProgress.record(stop.level).stars & 1));

    const Quest = {
        STOPS, isDone,
        done: () => STOPS.filter(isDone).length,
        next: () => STOPS.find((s) => !isDone(s)) || null,
        won: () => isDone(STOPS[STOPS.length - 1]),
        /** The last stop opens when the others are done. */
        open: () => AGEdition.on || STOPS.every((s) => s.final || isDone(s)),
        stars: () => ({ got: Object.entries(ALL_STARS).reduce((n, [m, k]) => n + Math.min(k * 3, AGProgress.starsIn(m)), 0), of: Object.values(ALL_STARS).reduce((a, b) => a + b * 3, 0) }),

        /** Something was made on this page. */
        did(what) {
            const stop = STOPS.find((s) => s.page === what);
            if (!stop || isDone(stop)) return;
            const data = read();
            data.made = { ...data.made, [what]: Date.now() };
            try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { return; }
            AGProgress.addGems(3);
            tell(stop);
        },
        /** The stop of a level, if it is one. */
        of: (level) => STOPS.find((s) => s.level === level) || null,
        tell,

        /** Take the player to a stop (the next one, if none is given). */
        go(stop = Quest.next()) {
            if (!stop || (stop.final && !Quest.open())) return;
            const here = page();
            if (stop.page) { if (here !== stop.page) AGSeam.go(`${stop.page}/`); return; }
            const [mode, id] = stop.level.split('/'), number = /^\d+$/.test(id);
            if (number) AGProgress.setLevel(mode, Number(id));
            try { sessionStorage.setItem(AGEdition.key('ag_feed'), '1'); } catch (e) { /* it only opens the front page once more */ }
            if (mode === 'SCENES') { if (here === 'cinematic') window.game.loadLevel(Number(id)); else AGSeam.go('cinematic/'); return; }
            CONFIG.gameMode = mode;
            CONFIG.save();
            if (here !== 'play') { try { sessionStorage.setItem(GO, stop.level); } catch (e) { /* opens the game, on its last map */ } AGSeam.go('./'); return; }
            document.body.classList.remove('ag-feed', 'play-panels-open');
            window.dispatchEvent(new CustomEvent('antigravity-game-change', { detail: { mode } }));
            Quest.place(stop.level);
        },
        /** In PLAY, with the right game already open: put its level. */
        place(level) {
            const [mode, id] = level.split('/'), g = window.game;
            if (!g || g.id !== mode) return;
            if (g.levels && g.levels()) g.loadLevel(Number(id));
            else if (/^walker-|^drift-/.test(id)) window.__mapSelector.applyPreset(MapPresets.getByMode(mode).find((p) => p.id === id));
        }
    };

    // Coming from another page with a stop in the hand.
    window.addEventListener('load', () => {
        if (page() !== 'play') return;
        let level = null;
        try { level = sessionStorage.getItem(GO); sessionStorage.removeItem(GO); } catch (e) { return; }
        if (!level) return;
        const wait = () => { if (window.game && window.__mapSelector) Quest.place(level); else setTimeout(wait, 60); };
        wait();
    });
    return Quest;
})();

if (typeof window !== 'undefined') window.AGQuest = AGQuest;
