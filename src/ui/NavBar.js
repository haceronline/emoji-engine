// src/ui/NavBar.js
// Izquierda: logo · Centro: los módulos · Derecha: Info, ajustes, EN | ES

class NavBar {
    constructor() {
        this._injectCSS();
        this.createUI();
    }

    _injectCSS() {
        if (document.getElementById('navbar-css')) return;
        const s = document.createElement('style');
        s.id = 'navbar-css';
        s.textContent = `
            #engine-navbar {
                position: absolute; inset: 0 0 auto 0; height: var(--ag-nav, 56px); z-index: 1000;
                display: grid; grid-template-columns: 1fr auto 1fr; align-items: center;
                padding: 0 16px 0 20px; box-sizing: border-box; pointer-events: none;
                background: linear-gradient(#0b0d12a6, #0b0d1200);
            }
            #engine-navbar > * { pointer-events: auto; }
            #nav-logo {
                justify-self: start; display: flex; align-items: center; gap: 10px;
                font-size: 15px; font-weight: 600; letter-spacing: -.01em; color: var(--c-text); text-decoration: none;
            }
            #nav-logo svg { width: 22px; height: 22px; flex: none; }
            #nav-links {
                display: flex; gap: 2px; padding: 3px; border-radius: 99px;
                background: var(--c-surface); border: 1px solid var(--c-border);
            }
            .nav-link {
                display: flex; align-items: center; min-height: 32px; padding: 0 16px; border-radius: 99px;
                font-size: 13px; font-weight: 500; color: var(--c-text-dim); text-decoration: none; white-space: nowrap;
            }
            .nav-link:hover { color: var(--c-text); }
            .nav-link.active { background: #ffffff24; color: var(--c-text); }
            #nav-actions { justify-self: end; display: flex; align-items: center; gap: 4px; }
            #nav-actions .ag-lang { margin-left: 6px; }
            .nav-icon-btn {
                min-width: 36px; height: 36px; padding: 0 8px; border: 0; border-radius: 99px; background: none;
                color: var(--c-text); font-size: 13px; font-weight: 500; cursor: pointer;
            }
            .nav-glyph { font-size: 18px; }
            .nav-icon-btn:hover { background: var(--c-surface); }
            /* Phones: modules move to a second row, in reach and never cut off. */
            @media (max-width: 760px) {
                #engine-navbar { height: 100px; grid-template-columns: auto 1fr; grid-template-rows: 52px 44px; padding: 0 10px; }
                #nav-links { grid-row: 2; grid-column: 1 / -1; }
                .nav-link { flex: 1; justify-content: center; padding: 0 2px; font-size: 12px; }
                .nav-fs { display: none; }
            }
        `;
        document.head.appendChild(s);
    }

    createUI() {
        let existing = document.getElementById('engine-navbar');
        if (existing) existing.remove();

        const p = window.location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/index';
        const isPlay    = p.endsWith('/index') || p === '' || p.endsWith('/scene_studio');      // Scenes is one of the games
        const isModels  = p.endsWith('/modelling_studio');
        const isMoves   = p.endsWith('/animation_studio');
        const isMaps    = p.endsWith('/map_studio');
        const isMe = p.endsWith('/customization');

        const bar = document.createElement('nav');
        bar.id = 'engine-navbar';

        // ── Izquierda: logo ──────────────────────────────────────────────
        const logo = document.createElement('a');
        logo.id = 'nav-logo';
        logo.href = 'index.html#feed';
        logo.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 2 29 9v14l-13 7L3 23V9z" fill="var(--c-accent)"/><path d="M16 16 29 9v14l-13 7z" fill="#0004"/><path d="M16 16 3 9l13-7 13 7z" fill="#fff7"/></svg><span>ProceduralEngine</span>`;
        logo.setAttribute('aria-label', 'ProceduralEngine');
        bar.appendChild(logo);

        // ── Centro: módulos ────────────────────────────────────────────
        const links = document.createElement('div');
        links.id = 'nav-links';
        const pages = [
            { label: 'PLAY',    href: 'index.html',            active: isPlay },
            { label: 'MAPS',    href: 'map_studio.html',       active: isMaps },
            { label: 'MODELS',  href: 'modelling_studio.html', active: isModels },
            { label: 'MOVES',   href: 'animation_studio.html', active: isMoves },
            { label: 'ME',      href: 'customization.html',    active: isMe }
        ];
        pages.forEach(({ label, href, active }) => {
            const a = document.createElement('a');
            a.textContent = label;
            a.href = href;
            a.className = 'nav-link' + (active ? ' active' : '');
            links.appendChild(a);
        });
        bar.appendChild(links);

        // ── Derecha: acciones ────────────────────────────────────────────
        const actions = document.createElement('div');
        actions.id = 'nav-actions';

        // What this is, roadmap and license
        if (typeof InfoPanel !== 'undefined') {
            const info = this._iconBtn('Info', 'Info');
            info.onclick = () => {
                if (!window.__infoPanel) window.__infoPanel = new InfoPanel();
                window.__infoPanel.open();
            };
            actions.appendChild(info);
        }

        // Fullscreen
        const fsBtn = this._iconBtn('⛶', 'Full screen');
        fsBtn.classList.add('nav-fs', 'nav-glyph');
        const syncFs = () => { fsBtn.textContent = document.fullscreenElement ? '⤬' : '⛶'; };
        fsBtn.onclick = () => {
            if (document.fullscreenElement) { document.exitFullscreen && document.exitFullscreen(); }
            else { document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {}); }
        };
        document.addEventListener('fullscreenchange', syncFs);
        actions.appendChild(fsBtn);

        // Settings
        if (typeof SettingsPanel !== 'undefined') {
            const gear = this._iconBtn('⚙', 'Settings');
        gear.classList.add('nav-glyph');
            gear.onclick = () => {
                if (!window.__settingsPanel) window.__settingsPanel = new SettingsPanel();
                window.__settingsPanel.toggle();
            };
            actions.appendChild(gear);
        }

        if (typeof AGI18n !== 'undefined') actions.appendChild(AGI18n.createSwitch());

        bar.appendChild(actions);
        document.body.appendChild(bar);

    }

    _iconBtn(glyph, title) {
        const btn = document.createElement('button');
        btn.className = 'nav-icon-btn';
        btn.textContent = glyph;
        btn.title = title;
        return btn;
    }
}

document.addEventListener('DOMContentLoaded', () => { new NavBar(); });       // before the first picture: it never blinks
