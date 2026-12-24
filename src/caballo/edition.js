// src/caballo/edition.js
// CABALLO MODE: the same Emoji Engine, all horse, all hip hop. It opens at
// /caballo/ and follows you through every module until you open the plain front
// page again. Loads first, in <head>, on every page; when the edition is off it
// does nothing else.
//
// The edition keeps its own character, records and road (`key`), so nobody's own
// person or best times are touched. Maps, models and moves are shared.
//
//   edition.js   is it on, who you are, the stable every other horse comes from
//   Shell.js     the page around the modules: they change without a cut
//   Radio.js     DRZUPREEME's beats, from his SoundCloud, on the page that never leaves
//   Caballo.js   what changes in the games: body, tricks, style meter, drums
//   Goals.js     two of its games: work out and make money
//   Fauna.js     the beborrones of the world and the two bosses, drawn
//   Botonazos.js ten pads, each one with its phrase, its sound and its power
//   Mundo.js     the open world: missions, cars, police, bosses
//   Neon.js      the lights of the night, in every game
//   Detail.js    what the models have when you are close
//   Crew.js      the talented horses of the town
//   Lore.js      twelve dimensions, the Z, the satellite, the heads and the 404
//   Beat.js      the game to win: make a hip hop beat with the crew you found
//   Music.js     the button of the radio in the bar

const AGEdition = (function () {
    'use strict';

    const KEY = 'ag_edition', root = document.documentElement, page = root.dataset.page || 'play';
    // The page that holds every module, the radio and the change from one to the next (Shell.js).
    let shell = null;
    try { shell = window.parent !== window && window.parent.CaballoShell || null; } catch (e) { /* inside somebody else's page */ }
    let on = !!shell || /\/caballo\/(play\/)?(index\.html)?$/.test(location.pathname);
    try {
        if (on) sessionStorage.setItem(KEY, 'caballo');
        else if (page !== 'me') sessionStorage.removeItem(KEY);            // the front page and the editors belong to the engine
        else on = sessionStorage.getItem(KEY) === 'caballo';
    } catch (e) { /* storage blocked: only the front page is a horse */ }

    const GOLD = '#ffc21a';
    // head, body, legs, hooves, mane, cap, face
    const STABLE = [
        { coat: ['#2b2530', '#2b2530', '#211c26', GOLD, '#e0245e'], cap: '#e0245e', face: 'cool' },
        { coat: ['#f3ece0', '#f3ece0', '#ded3c2', '#2b2530', '#7c3aed'], cap: '#7c3aed', face: 'cool' },
        { coat: ['#a4552a', '#a4552a', '#8d4521', '#f3ece0', '#2a1a14'], cap: '#1e9e6a', face: 'happy' },
        { coat: ['#d9a441', '#d9a441', '#c58f2f', '#ffffff', '#fff3d6'], cap: '#2563eb', face: 'cool' },
        { coat: ['#8b919c', '#8b919c', '#747a86', '#22252c', '#e8ebf0'], cap: '#f97316', face: 'wink' },
        { coat: ['#5a3524', '#5a3524', '#482a1c', GOLD, '#f2c14e'], cap: '#111114', face: 'cool' }
    ];
    const HATS = ['cap', 'headphones', 'beanie', 'cap', 'cap', 'headphones'];
    const of = (n) => STABLE[((n % STABLE.length) + STABLE.length) % STABLE.length];
    const coat = (n) => { const [head, body, limb, shoes, mane] = of(n).coat; return { head, body, limb, shoes, mane }; };

    if (on) {
        root.dataset.edition = 'caballo';
        const css = document.createElement('link');
        css.rel = 'stylesheet'; css.href = 'src/caballo/caballo.css';
        document.head.append(css);
        // After every script of the page, before its load event.
        document.addEventListener('DOMContentLoaded', () => [...(shell ? [] : ['Radio']), 'Caballo', 'Goals', 'Fauna', 'Botonazos', 'Neon', 'Detail', 'Crew', 'Lore', 'Mundo', 'Beat', 'Music', ...(/[?&]crear\b/.test(location.search) ? ['../editor/Live'] : [])].forEach((n) => {
            const s = document.createElement('script');
            s.src = `src/caballo/${n}.js`; s.async = false;
            document.head.append(s);
        }));
    }

    return {
        on, GOLD, STABLE, coat, shell,
        /** It is a finished game, so no editors: two modules, and four games with one goal each. The world comes first; the last one is the cup. */
        pages: on ? ['play', 'me'] : null,
        games: on ? ['WALKER', 'RUNNER', 'DRIFT', 'BEAT'] : null,
        stars: on ? { WALKER: 1, RUNNER: 1, DRIFT: 1, BEAT: 1 } : null,
        stops: on ? [
            { icon: '🗺️', name: 'The town', level: 'WALKER/walker-ciudad-constitucion' },
            { icon: '💪', name: 'Work out', level: 'RUNNER/0' },
            { icon: '💰', name: 'Make money', level: 'DRIFT/drift-neon-speedway' },
            { icon: '🏆', name: 'WIN THE GAME', level: 'BEAT/0', final: true }
        ] : null,
        /** Where PLAY is. */
        home: on ? 'caballo/' : './',
        /** The name something is stored under in this edition. */
        key: (name) => (on ? `caballo_${name}` : name),

        /** Who you are before you touch ME. */
        dress(config) {
            Object.assign(config.meta, { skin: 'quadruped', animal: 'horse', coat: coat(0) });
            Object.assign(config.accessories, { type: 'cap', color: '#111114', secondaryColor: GOLD });
            config.face.style = 'cool';
            config.settings.accentColor = GOLD;
            config.gameMode = 'WALKER';
        },

        /** Everything Quadruped.draw needs for horse number n. */
        horse(n, config) {
            return { coat: coat(n), hat: { type: HATS[((n % 6) + 6) % 6], color: of(n).cap, secondaryColor: GOLD }, face: { ...config.factory.face, style: of(n).face, eyeColor: of(n).face === 'cool' ? '#0c0c10' : config.factory.face.eyeColor }, chain: true };
        },

        /** Who walks the streets: people like anywhere, horses, and the real OGs, the rhinos. null is a person. */
        kind: (n) => (n % 5 < 3 ? null : n % 7 > 4 ? 'rhino' : 'horse'),
        /** The town dresses for the desert and for the block. */
        people: { hats: ['cap', 'cowboy', 'beanie', 'cowboy', 'headphones', 'hair', 'cap'], tops: ['#e0245e', '#f3ece0', '#2563eb', '#1e9e6a', '#ffc21a', '#22252c', '#c9684a'] },

        /** People of CINEMATIC, in the terms of their panel. */
        actor(person, n) {
            const c = coat(n);
            person.animal = 'horse';
            person.look = { skin: c.head, top: c.body, legs: c.limb, shoes: c.shoes, mane: c.mane, face: of(n).face, hat: HATS[n % 6], hatColor: of(n).cap };
            return person;
        }
    };
})();

window.AGEdition = AGEdition;
