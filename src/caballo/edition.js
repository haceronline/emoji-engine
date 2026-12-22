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
//   Caballo.js   what changes in the games: body, tricks, style meter, drums
//   Goals.js     its three games: work out, make money, win
//   Music.js     the song, in YouTube's own player

const AGEdition = (function () {
    'use strict';

    const KEY = 'ag_edition', root = document.documentElement, page = root.dataset.page || 'play';
    let on = /\/caballo\/(index\.html)?$/.test(location.pathname);
    try {
        if (on) sessionStorage.setItem(KEY, 'caballo');
        else if (page === 'play') sessionStorage.removeItem(KEY);          // the plain front page is the plain edition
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
        document.addEventListener('DOMContentLoaded', () => ['Caballo', 'Goals', 'Music'].forEach((n) => {
            const s = document.createElement('script');
            s.src = `src/caballo/${n}.js`; s.async = false;
            document.head.append(s);
        }));
    }

    return {
        on, GOLD, STABLE, coat,
        /** Simple on purpose: three modules, three games, three goals. The last one is the cup. */
        pages: on ? ['play', 'map', 'me'] : null,
        games: on ? ['RUNNER', 'WALKER', 'DRIFT'] : null,
        stars: on ? { RUNNER: 1, WALKER: 10, DRIFT: 6 } : null,
        stops: on ? [
            { icon: '💪', name: 'Work out', level: 'RUNNER/0' },
            { icon: '💰', name: 'Make money', level: 'WALKER/walker-sunset-plaza' },
            { icon: '🏆', name: 'WIN THE GAME', level: 'DRIFT/drift-neon-speedway', final: true }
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
            config.gameMode = 'RUNNER';
        },

        /** Everything Quadruped.draw needs for horse number n. */
        horse(n, config) {
            return { coat: coat(n), hat: { type: HATS[((n % 6) + 6) % 6], color: of(n).cap, secondaryColor: GOLD }, face: { ...config.factory.face, style: of(n).face, eyeColor: of(n).face === 'cool' ? '#0c0c10' : config.factory.face.eyeColor }, chain: true };
        },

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
