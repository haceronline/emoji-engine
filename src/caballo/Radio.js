// src/caballo/Radio.js
// The radio of Ciudad Constitución: instrumental beats by DRZUPREEME, sound only.
// None of it is in this project: it streams from his own SoundCloud, in SoundCloud's
// player. All you see is 📻 in the top bar (Music.js); a tap opens it: ‹ ⏯ › and whose
// it is. It lives on the page around the modules, so changing module never cuts it.
// Browsers only let sound start after a tap, so it starts with the first one. Without
// internet the games work the same.
//
// To add a beat: its name and the number SoundCloud gives it.

window.CaballoRadio = (function () {
    'use strict';

    const BEATS = [
        ['Domitila', 74533955], ['Crack City', 74532945], ['Ostrich', 74928596], ['Carmen', 74532267], ['2Gangsta4U', 74927689],
        ['Banderas', 74531441], ['Tritón', 74925057], ['Erika', 74530142], ['Streetbeat', 74926590], ['Donatella', 74526964],
        ['Listen to Me Now', 75070789], ['Emanuelle', 74521104], ['Sí y No', 74925852], ['Dolores', 74520118], ['Ángeles', 74425281]
    ].map(([name, id]) => ({ name, id })), KEY = 'caballo_radio', HOME = 'https://soundcloud.com/drzupreeme', LOUD = 65;
    const WORDS = { prev: ['Previous beat', 'Beat anterior'], next: ['Next beat (T)', 'Siguiente beat (T)'], on: ['Radio on', 'Radio prendida'], off: ['Radio off', 'Radio apagada'] };
    let state = { n: Math.floor(Date.now() / 86400000) % BEATS.length, at: 0, on: true }, widget = null, ready = false, playing = false, tapped = false, dead = 0, muted = false, gone = false;      // every day starts with another one
    let base = LOUD, duck = LOUD, volume = LOUD, ramp = 0;
    try { state = { ...state, ...JSON.parse(sessionStorage.getItem(KEY)) }; } catch (e) { /* the one of today */ }
    if (!BEATS[state.n]) state.n = 0;
    const lang = () => { try { return localStorage.getItem('caballo_lang') === 'en' ? 0 : 1; } catch (e) { return 1; } };
    const now = () => BEATS[state.n], sounds = () => state.on && !muted, track = () => `https://api.soundcloud.com/tracks/${now().id}`;
    const keep = () => { try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* it starts over */ } };
    const listeners = new Set(), tell = (what) => listeners.forEach((f) => { try { f(what); } catch (e) { listeners.delete(f); } });

    const box = document.createElement('aside');
    box.id = 'cb-song'; box.setAttribute('aria-label', 'Radio');
    box.innerHTML = `<div><button data-go="-1">‹</button><button data-play></button><button data-go="1">›</button><p><b></b><a href="${HOME}" target="_blank" rel="noopener">DRZUPREEME</a></p></div>`;
    const frame = document.createElement('iframe');
    frame.title = 'SoundCloud'; frame.allow = 'autoplay'; frame.tabIndex = -1;
    const address = `https://w.soundcloud.com/player/?url=${encodeURIComponent(track())}&auto_play=false&color=%23ff2b24&show_artwork=false&visual=false`;
    box.append(frame);
    const play = box.querySelector('[data-play]');
    /** The beat that sounds, for a moment, as when you get in a car. */
    const label = document.createElement('div');
    label.id = 'cb-station'; label.setAttribute('aria-live', 'polite');
    const put = () => document.body.append(box, label);
    if (document.body) put(); else document.addEventListener('DOMContentLoaded', put);

    // Louder and softer little by little, never at once.
    function level() {
        const to = Math.min(base, duck);
        clearInterval(ramp);
        if (!ready) { volume = to; return; }
        ramp = setInterval(() => { const d = to - volume; volume = Math.abs(d) < 4 ? to : volume + d * 0.22; widget.setVolume(Math.round(volume)); if (volume === to) clearInterval(ramp); }, 40);
    }
    function sign() {
        if (!sounds() || gone) return;
        label.innerHTML = `<b>${now().name}</b><small>DRZUPREEME</small>`;
        label.className = ''; void label.offsetWidth; label.className = 'on';
    }
    function show() {
        const on = sounds(), l = lang(), name = (b, w) => { b.title = WORDS[w][l]; b.setAttribute('aria-label', b.title); };
        box.querySelector('b').textContent = now().name;
        play.textContent = on ? '❚❚' : '▶';
        name(play, on ? 'off' : 'on'); name(box.querySelector('[data-go="-1"]'), 'prev'); name(box.querySelector('[data-go="1"]'), 'next');
        tell('state');
        if (!ready) return;
        if (on && (tapped || navigator.userActivation && navigator.userActivation.hasBeenActive)) widget.play(); else if (!on) widget.pause();
    }
    function turn(on) { state.on = on; if (on && muted) { muted = false; tell('unmute'); } keep(); show(); }
    function load() { if (ready) widget.load(track(), { auto_play: false, show_artwork: false, visual: false, callback() { widget.setVolume(Math.round(volume)); show(); } }); }
    function tune(step) { tapped = true; state.n = (state.n + step + BEATS.length) % BEATS.length; state.at = 0; if (!sounds()) turn(true); else { keep(); show(); } load(); sign(); }
    const open = (yes) => { box.classList.toggle('open', yes); if (yes) show(); tell('state'); };
    const back = () => window.CaballoShell && window.CaballoShell.focus();
    play.onclick = () => { tapped = true; turn(!sounds()); back(); };
    box.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => { tune(Number(b.dataset.go)); back(); }; });
    window.addEventListener('pagehide', keep);

    const over = () => { gone = true; box.remove(); label.remove(); tell('gone'); };
    const api = document.createElement('script');
    api.src = 'https://w.soundcloud.com/player/api.js';
    api.onload = () => {
        if (!window.SC || !SC.Widget) return;
        const E = SC.Widget.Events;
        widget = SC.Widget(frame);
        widget.bind(E.READY, () => { if (ready) return; ready = true; widget.setVolume(Math.round(volume)); show(); });
        widget.bind(E.PLAY, () => { playing = true; dead = 0; tell('state'); if (state.at > 4000) { widget.seekTo(state.at); state.at = 0; } });       // after a reload it goes on where it was
        widget.bind(E.PAUSE, () => { playing = false; tell('state'); });
        widget.bind(E.PLAY_PROGRESS, (e) => { if (!state.at || e.currentPosition > state.at) state.at = e.currentPosition; });
        widget.bind(E.FINISH, () => { state.n = (state.n + 1) % BEATS.length; state.at = 0; keep(); load(); });
        widget.bind(E.ERROR, () => { if (++dead < BEATS.length) { state.n = (state.n + 1) % BEATS.length; state.at = 0; load(); } else over(); });
    };
    api.onerror = over;
    // It is a whole page of its own: the game loads first.
    let coming = false;
    const come = () => { if (coming) return; coming = true; frame.src = address; document.head.append(api); };
    setTimeout(come, 9000);

    return {
        come,
        get state() { return state; }, get station() { return now(); }, get playing() { return playing; }, get on() { return sounds(); }, get gone() { return gone; }, get opened() { return box.classList.contains('open'); },
        tune, sign, open,
        /** The first tap, wherever it was. */
        tap() { if (tapped) return; tapped = true; show(); },
        mute(yes) { if (muted === yes) return; muted = yes; show(); },
        /** How loud, 0 to 1: the game where you make the beat needs silence. */
        level(k) { base = LOUD * k; level(); },
        /** `setVolume` lets a botonazo sound over the music. */
        player: { setVolume(v) { duck = v; level(); } },
        follow(f) { listeners.add(f); return () => listeners.delete(f); }
    };
})();
