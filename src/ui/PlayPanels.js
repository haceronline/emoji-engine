// src/ui/PlayPanels.js
// The bar of emojis on the left: one per game (GameRegistry is the source of
// truth), and below them the levels of this game, start over, and edit the map.
// Names live in tooltips and labels. It is the same in PLAY and in CINEMATIC, which is
// one more game although it has its own page. While the levels are open, it pauses.

class PlayPanels {
    constructor() {
        this._injectCSS();
        this._createDOM();
        this.update();
    }

    _injectCSS() {
        const s = document.createElement('style');
        s.id = 'game-rail-css';
        s.textContent = `
            #game-rail { position: absolute; top: var(--ag-side-top); left: 12px; z-index: 950; display: flex; flex-direction: column; gap: 2px; padding: 5px; box-sizing: border-box;
                max-height: calc(100dvh - var(--ag-side-top) - 16px); overflow-y: auto; scrollbar-width: none; border-radius: 28px; background: #101217d1; border: 1px solid var(--c-border); }
            #game-rail::-webkit-scrollbar { display: none; }
            #game-rail button, #game-rail a { position: relative; flex: none; display: grid; place-items: center; width: 44px; height: 44px; padding: 0; border: 0; border-radius: 50%; background: none;
                font-size: 22px; line-height: 1; text-decoration: none; cursor: pointer; transition: background .2s, transform .2s; }
            #game-rail :is(button, a):hover { background: var(--c-hover); transform: scale(1.1); }
            #game-rail .active, #game-rail [aria-expanded=true] { background: #ffffff33; }
            #game-rail .active { box-shadow: inset 0 0 0 2px #fff; }
            #game-rail hr { width: 24px; margin: 4px auto; border: 0; border-top: 1px solid var(--c-border); flex: none; }
            #play-drawer { position: absolute; z-index: 940; top: var(--ag-side-top); left: 80px; display: none; max-height: calc(100dvh - var(--ag-side-top) - 32px); overflow-y: auto; padding: 10px; }
            body.play-panels-open #play-drawer { display: block; }
            @media (max-width: 760px) {
                #game-rail { left: 6px; padding: 3px; max-height: calc(100dvh - var(--ag-side-top) - 176px); }
                #game-rail button, #game-rail a { width: 38px; height: 38px; font-size: 19px; }
                #play-drawer { left: 60px; right: 8px; }
            }
        `;
        document.head.appendChild(s);
    }

    _button(emoji, name, run) {
        const b = document.createElement('button');
        b.textContent = emoji;
        b.title = name;
        b.setAttribute('aria-label', name);
        b.onclick = () => { run(); b.blur(); };
        this.rail.appendChild(b);
        return b;
    }

    _createDOM() {
        this.rail = document.createElement('nav');
        this.rail.id = 'game-rail';
        this.rail.setAttribute('aria-label', 'Games');
        GameRegistry.getAll().forEach((def) => {
            const b = this._button(def.emoji, def.label, () => this._switchMode(def.id));
            b.dataset.mode = def.id;
        });
        this.rail.appendChild(document.createElement('hr'));
        this._toggle = this._button('🗺️', 'Levels', () => this.setOpen(!document.body.classList.contains('play-panels-open')));
        this._again = this._button('🔄', 'Start over', () => { this.setOpen(false); if (window.game) window.game.begin(); });
        this._edit = document.createElement('a');
        this._edit.href = 'map/';
        this._edit.textContent = '✏️';
        this._edit.title = 'Edit this map';
        this._edit.setAttribute('aria-label', 'Edit this map');
        this.rail.appendChild(this._edit);

        this.levels = document.createElement('div');              // filled by MapSelector
        this.levels.id = 'play-drawer';
        this.levels.className = 'ag-shell-panel';
        document.body.append(this.rail, this.levels);

        this.levels.addEventListener('click', (e) => { if (e.target.closest('.ms-item')) this.setOpen(false); });
        document.addEventListener('pointerdown', (e) => { if (e.target.tagName === 'CANVAS') this.setOpen(false); });
        window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !document.querySelector('dialog[open], #settings-backdrop.open')) this.setOpen(!document.body.classList.contains('play-panels-open')); });
        window.addEventListener('antigravity-game-change', () => this.update());
        window.addEventListener('ag-round-ready', () => this.update());
    }

    setOpen(open) {
        if (/^(RUNNER|BEAT)$/.test(PlayPanels.mode())) open = false;          // it never ends, so it has no levels
        document.body.classList.toggle('play-panels-open', open);
        if (open && window.__mapSelector) window.__mapSelector.render();
        this._toggle.setAttribute('aria-expanded', String(open));
    }

    update() {
        const mode = PlayPanels.mode();
        this.rail.querySelectorAll('[data-mode]').forEach((b) => {
            const on = b.dataset.mode === mode;
            b.classList.toggle('active', on);
            b.setAttribute('aria-pressed', String(on));
            if (on && this.rail.scrollHeight > this.rail.clientHeight) b.scrollIntoView({ block: 'nearest' });
        });
        this._toggle.style.display = mode === 'RUNNER' || mode === 'BEAT' ? 'none' : '';
        this._toggle.textContent = mode === 'SCENES' ? '🎞️' : AGEdition.on ? '📍' : '🗺️';
        this._edit.style.display = (mode === 'WALKER' || mode === 'DRIFT') && (!AGEdition.pages || AGEdition.pages.includes('map')) ? '' : 'none';
        this._again.style.display = mode === 'SCENES' ? 'none' : '';
    }

    /** CINEMATIC lives on its own page; the other games share PLAY. */
    static mode() {
        if (document.documentElement.dataset.page === 'cinematic') return 'SCENES';
        return CONFIG.gameMode || 'WALKER';
    }

    _switchMode(mode) {
        this.setOpen(false);
        if (PlayPanels.mode() === mode) return;
        const def = GameRegistry.get(mode);
        if (def.page) { AGSeam.go(def.page); return; }
        CONFIG.gameMode = mode;
        CONFIG.save();
        if (PlayPanels.mode() === 'SCENES') { AGSeam.go('./'); return; }
        window.dispatchEvent(new CustomEvent('antigravity-game-change', { detail: { mode } }));
    }
}

window.PlayPanels = PlayPanels;
window.addEventListener('load', () => {
    if (/^(play|cinematic)$/.test(document.documentElement.dataset.page)) window.__playPanels = new PlayPanels();
});
