// src/caballo/Music.js
// The song of CABALLO MODE: "Poniendo Good Sh*t Like This", by DRZUPREEME. It is
// not in this project: it plays from YouTube, in YouTube's own player, which stays
// in view while it sounds. Browsers only let sound start after a tap, so it starts
// with the first one. It goes on from the same second when you change module, stops
// with the sound setting, and without internet the games work the same.

(function () {
    'use strict';

    const ID = '3FoQvwjghNA', KEY = 'caballo_song', LINK = `https://www.youtube.com/watch?v=${ID}`;
    let state = { at: 0, on: true }, player = null, ready = false, tapped = false;
    try { state = { ...state, ...JSON.parse(sessionStorage.getItem(KEY)) }; } catch (e) { /* from the start */ }
    const muted = () => CONFIG.settings.muted;
    // The board of MAP fills a phone: there the player waits until you ask for it.
    let here = document.documentElement.dataset.page !== 'map' || (innerWidth >= 760 && innerHeight >= 500);

    const box = document.createElement('aside');
    box.id = 'cb-song';
    box.setAttribute('aria-label', 'Music');
    box.innerHTML = `<div><a href="${LINK}" target="_blank" rel="noopener">DRZUPREEME ↗</a><button aria-label="Close" title="Close">✕</button></div><section><i id="cb-player"></i></section>`;
    const strip = document.createElement('div');
    strip.id = 'cb-room';
    document.body.append(strip, box);

    // The gold bar drags it wherever it is least in the way.
    const bar = box.firstChild, put = (x, y) => { box.style.cssText = `left:${Math.max(0, Math.min(innerWidth - box.offsetWidth, x))}px;top:${Math.max(0, Math.min(innerHeight - box.offsetHeight, y))}px;right:auto;bottom:auto`; };
    let grab = null;
    bar.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; const r = box.getBoundingClientRect(); grab = { x: e.clientX - r.left, y: e.clientY - r.top, sx: e.clientX, sy: e.clientY, far: false }; });
    window.addEventListener('pointermove', (e) => {
        if (!grab || !grab.far && Math.hypot(e.clientX - grab.sx, e.clientY - grab.sy) < 6) return;
        grab.far = true; box.classList.add('moving'); put(e.clientX - grab.x, e.clientY - grab.y);
    });
    ['pointerup', 'pointercancel'].forEach((n) => window.addEventListener(n, () => { if (grab && grab.far) { bar.dataset.moved = 1; setTimeout(() => delete bar.dataset.moved); room(); } grab = null; box.classList.remove('moving'); }));
    bar.addEventListener('dragstart', (e) => e.preventDefault());
    bar.addEventListener('click', (e) => { if (bar.dataset.moved) { e.preventDefault(); e.stopPropagation(); } }, true);
    window.addEventListener('resize', () => { if (box.style.left) put(box.offsetLeft, box.offsetTop); });

    // On a phone the games look a little lower, so the player is not on the horse.
    const sketch = typeof updateCanvasSize === 'function' ? updateCanvasSize : null;
    function room() {
        if (!sketch || typeof _renderer === 'undefined' || !_renderer || !_renderer._curCamera) return;
        const r = box.getBoundingClientRect(), covers = r.height && innerWidth < 760 && innerHeight > innerWidth && r.top < innerHeight * 0.3;
        [_renderer._curCamera.projMatrix.mat4, _renderer.uPMatrix.mat4].forEach((m) => { m[9] = covers ? 0.26 : 0; });
    }
    if (sketch) window.updateCanvasSize = function () { sketch(); room(); };

    // The studios frame what they show in the space the player leaves.
    if (typeof AGStage !== 'undefined' && document.documentElement.dataset.page !== 'map') { const setup = AGStage.setup; AGStage.setup = function (cam, o = {}) { return setup.call(this, cam, { ...o, panels: [...(o.panels || []), innerWidth < 760 && document.documentElement.dataset.page !== 'me' ? '#cb-room' : '#cb-song'] }); }; }

    const button = document.createElement('button');
    button.className = 'nav-icon-btn nav-glyph'; button.id = 'cb-song-btn';
    const actions = document.getElementById('nav-actions');
    if (actions) actions.prepend(button);

    const keep = () => {
        try {
            if (ready && player.getCurrentTime) state.at = Math.floor(player.getCurrentTime()) || state.at;
            sessionStorage.setItem(KEY, JSON.stringify(state));
        } catch (e) { /* it starts over */ }
    };
    function show() {
        const on = state.on && here && !muted();
        document.documentElement.classList.toggle('cb-song-on', on);
        button.textContent = on ? '🎵' : '🔇';
        button.title = on ? 'Music on' : 'Music off';
        button.setAttribute('aria-label', button.title);
        button.setAttribute('aria-pressed', String(on));
        room();
        if (!ready) return;
        if (on && (tapped || navigator.userActivation && navigator.userActivation.hasBeenActive)) player.playVideo();
        else if (!on) player.pauseVideo();
    }
    function turn(on) { state.on = on; if (on) here = true; if (on && muted()) { CONFIG.settings.muted = false; CONFIG.save(); window.dispatchEvent(new CustomEvent('antigravity-settings-change', { detail: { key: 'muted', value: false } })); } keep(); show(); }

    button.onclick = () => { turn(!(state.on && here && !muted())); button.blur(); };
    box.querySelector('button').onclick = () => turn(false);
    window.addEventListener('antigravity-settings-change', (e) => { if (e.detail && e.detail.key === 'muted') show(); });
    const first = () => { tapped = true; ['pointerup', 'keydown'].forEach((n) => window.removeEventListener(n, first, true)); show(); };
    ['pointerup', 'keydown'].forEach((n) => window.addEventListener(n, first, true));
    window.addEventListener('pagehide', keep);
    setInterval(keep, 4000);

    window.onYouTubeIframeAPIReady = () => {
        player = new YT.Player('cb-player', {
            host: 'https://www.youtube-nocookie.com', videoId: ID, width: '100%', height: '100%',
            playerVars: { playsinline: 1, rel: 0, loop: 1, playlist: ID, start: state.at },
            events: {
                onReady() { ready = true; player.setVolume(65); show(); },
                onStateChange(e) { box.classList.toggle('playing', e.data === YT.PlayerState.PLAYING); if (e.data === YT.PlayerState.PLAYING) tapped = true; },
                onError() { box.remove(); button.remove(); document.documentElement.classList.remove('cb-song-on'); }
            }
        });
    };
    const api = document.createElement('script');
    api.src = 'https://www.youtube.com/iframe_api';
    api.onerror = () => { box.remove(); button.remove(); };
    document.head.append(api);
    show();
    window.CaballoSong = { get state() { return state; }, get player() { return player; } };
})();
