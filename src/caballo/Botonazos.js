// src/caballo/Botonazos.js
// Ten pads, as on a sampler. Each one is a phrase of the show turned into a power,
// and each beborrón you find brings one. They sound with the original recordings of
// the show, in botonazos/<clip>.mp3, and with nothing else: no made-up voices.
//
//   Botonazos.reset(ids)  the pads you have      Botonazos.hit(id)  press one
//   A power is POWERS[id](game), in Mundo.js.

(function () {
    'use strict';
    if (typeof WalkerGame === 'undefined') return;

    // cepa that brings it, icon, what it says, its recording, seconds to wait
    const PADS = [
        { id: 'atras', cepa: 'caballo', icon: '💨', say: '¡Brom en reversa!', clip: 'reversa', wait: 6 },
        { id: 'dando', cepa: 'rino', icon: '🔥', say: '¡Están tirando con lumbre!', clip: 'lumbre', wait: 14 },
        { id: 'cuadre', cepa: 'rombo', icon: '🧊', say: 'Para que usted se cuadre. Okay.', clip: 'cuadre', wait: 15 },
        { id: 'veloz', cepa: 'eje', icon: '🏎️', say: '¡Brom, brom!', clip: 'brom', wait: 11 },
        { id: 'nada', cepa: 'axis', icon: '🐔', say: '¡No, no, no!', clip: 'gallina', wait: 15 },
        { id: 'salgan', cepa: 'rongo', icon: '📣', say: '¡Órale, ese!', clip: 'orale', wait: 18 },
        { id: 'comida', cepa: 'tlacuache', icon: '🌭', say: 'La comida gratis me gusta a mí', clip: 'comida', wait: 20 },
        { id: 'dame', cepa: 'ecus', icon: '💸', say: 'Dame, dame bastante…', clip: 'dame', wait: 13 },
        { id: 'policia', cepa: 'caricatura', icon: '🚓', say: 'No le vas a llamar a la policía', clip: 'policia', wait: 9 },
        { id: 'gato', cepa: 'gato', icon: '🐈', say: '¡Borracho asqueroso!', clip: 'borracho', wait: 12 }
    ];
    // The pads, and the ones that sound on their own: when you arrive, fall, beat a boss and win.
    const CLIPS = Object.fromEntries([...PADS.map((p) => p.clip), 'ciudad', 'llevando', 'huevo', 'bbotoniza', 'dame', 'comer', 'subir', 'grabando', 'marihuanos'].map((n) => { const a = new Audio(`src/caballo/botonazos/${n}.mp3`); a.preload = 'auto'; return [n, a]; }));
    const { hype } = window.Caballo, by = Object.fromEntries(PADS.map((p) => [p.id, p]));
    let have = [], left = {}, clip = null;

    // ── The recordings: one at a time, with the radio lower meanwhile ───────
    const loud = (v) => { try { window.CaballoSong.player.setVolume(v); } catch (e) { /* no song */ } };
    Object.values(CLIPS).forEach((a) => { a.onplay = () => loud(22); a.onended = a.onerror = () => loud(65); });
    function play(name) {
        const next = CLIPS[name];
        if (AGAudio.muted() || !next) return;
        if (clip && clip !== next) clip.pause();
        clip = next; clip.currentTime = 0;
        clip.play().catch(() => loud(65));
    }

    /** What happens in the street has its phrase too, unless somebody just started talking. */
    const last = {};
    function say(name, every = 8) {
        const now = performance.now() / 1000;
        if (now - (last[name] || -99) < every || clip && !clip.paused && !clip.ended && clip.currentTime < 1.2) return;
        last[name] = now; play(name);
    }

    // ── The pads ────────────────────────────────────────────────────────────
    const box = document.createElement('div');
    box.id = 'cb-pads'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Botonazos');
    PADS.forEach((p, i) => {
        const b = document.createElement('button');
        b.type = 'button'; b.dataset.id = p.id; b.title = p.say; b.setAttribute('aria-label', p.say);
        b.innerHTML = `<i>${p.icon}</i><kbd>${(i + 1) % 10}</kbd>`;
        b.addEventListener('pointerdown', (e) => { e.preventDefault(); hit(p.id); });
        b.addEventListener('click', (e) => { if (!e.detail) hit(p.id); });           // from the keyboard
        box.append(b); p.key = b;
    });
    document.body.append(box);
    window.addEventListener('keydown', (e) => {
        if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '')) return;
        const n = /^(?:Digit|Numpad)(\d)$/.exec(e.code);
        if (n) hit(PADS[(Number(n[1]) + 9) % 10].id);
    });

    const live = () => { const g = window.game; return g && g.id === 'WALKER' && !g.demo && !g.over && !AGShell.paused() && !document.body.classList.contains('ag-feed') ? g : null; };
    function hit(id) {
        const p = by[id], g = live();
        if (!g || !g.mundo || !have.includes(id) || left[id] > 0) return false;
        if (!g.started) { g.started = true; g._emit('ag-round-start'); }
        left[id] = p.wait;
        p.key.classList.remove('hit'); void p.key.offsetWidth; p.key.classList.add('hit');
        play(p.clip); hype(3); g.mundo.pressed = g.mundo.t;
        Botonazos.shout(p.say);
        POWERS[id](g);
        return true;
    }
    function draw() { PADS.forEach((p) => { p.key.hidden = !have.includes(p.id); p.key.style.setProperty('--left', Math.max(0, (left[p.id] || 0) / p.wait).toFixed(3)); p.key.classList.toggle('ready', !(left[p.id] > 0)); }); }

    // The phrase, big, across the screen
    const words = document.createElement('div');
    words.id = 'cb-shout'; words.setAttribute('aria-hidden', 'true');
    document.body.append(words);
    const POWERS = {};
    const Botonazos = window.Botonazos = {
        PADS, POWERS, play, say, hit,
        shout(text, boss = false) { words.textContent = text; words.className = ''; void words.offsetWidth; words.className = boss ? 'on boss' : 'on'; },
        reset(ids) { have = PADS.filter((p) => ids.includes(p.cepa)).map((p) => p.id); left = {}; draw(); },
        /** The pad a cepa brings. */
        add(cepa) { const p = PADS.find((q) => q.cepa === cepa); if (p && !have.includes(p.id)) { have.push(p.id); draw(); p.key.classList.add('hit'); } return p; },
        tick(dt) { Object.keys(left).forEach((k) => { left[k] -= dt; }); draw(); },
        ready: (id) => have.includes(id) && !(left[id] > 0)
    };
})();
