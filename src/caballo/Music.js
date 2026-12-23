// src/caballo/Music.js
// 📻 in the top bar of every module. The radio itself is in Radio.js, on the page
// around the modules, or on this one when it was opened on its own.
//   T  next beat

(function () {
    'use strict';

    const R = AGEdition.shell ? window.parent.CaballoRadio : window.CaballoRadio;
    if (!R || R.gone) return;
    const button = document.createElement('button'), actions = document.getElementById('nav-actions');
    button.className = 'nav-icon-btn nav-glyph'; button.id = 'cb-song-btn'; button.innerHTML = '📻<i></i>';
    if (actions) actions.prepend(button);
    const sync = (what) => {
        if (what === 'gone') { button.remove(); return; }
        if (what === 'unmute') { CONFIG.settings.muted = false; CONFIG.save(); window.dispatchEvent(new CustomEvent('antigravity-settings-change', { detail: { key: 'muted', value: false } })); }
        button.title = `Radio · ${R.station.name}`; button.setAttribute('aria-label', button.title);
        button.setAttribute('aria-expanded', String(R.opened));
        button.classList.toggle('off', !R.on); button.classList.toggle('playing', R.playing);
    };
    const drop = R.follow(sync);
    window.addEventListener('pagehide', drop);
    R.mute(!!CONFIG.settings.muted); sync();

    button.onclick = () => { R.open(!R.opened); button.blur(); };
    window.addEventListener('pointerdown', (e) => { if (!button.contains(e.target) && !(e.target.closest && e.target.closest('#cb-song'))) R.open(false); }, true);
    ['pointerup', 'keydown'].forEach((n) => window.addEventListener(n, () => R.tap(), true));
    window.addEventListener('keydown', (e) => {
        if (e.code === 'Escape') R.open(false);
        if (e.code === 'KeyT' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '')) R.tune(1);
    });
    window.addEventListener('antigravity-settings-change', (e) => { if (e.detail && e.detail.key === 'muted') R.mute(!!e.detail.value); });
    window.CaballoSong = R;
})();
