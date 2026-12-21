// src/ui/NavBar.js
// Semana 1 rediseño: 3 zonas, sin MODE ni RATIO.
// Izquierda: logo · Centro: 5 studios · Derecha: ⚙
// MODE vive en PLAY (toggle). RATIO vive en Settings.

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
                position: absolute; top: 0; left: 0; width: 100%; height: 44px;
                background: var(--c-surface, #161820);
                border-bottom: 1px solid var(--c-border, #252830);
                display: grid;
                grid-template-columns: 1fr auto 1fr;
                align-items: center;
                padding: 0 var(--s-3, 24px);
                box-sizing: border-box;
                z-index: 1000;
            }
            #nav-logo {
                font-family: var(--ag-font-display, monospace);
                font-size: 11px; font-weight: 700;
                letter-spacing: .08em; text-transform: uppercase;
                color: var(--c-text, #e2e4ed);
                text-decoration: none; user-select: none;
                display: flex; align-items: center; gap: 8px;
            }
            #nav-logo .nav-hex {
                font-size: 16px; opacity: .7;
            }
            #nav-links {
                display: flex; align-items: center; gap: 4px;
            }
            .nav-link {
                font-family: var(--ag-font-display, monospace);
                font-size: 10px; font-weight: 700;
                letter-spacing: .1em; text-transform: uppercase;
                color: var(--c-text-dim, #5a5f7a);
                text-decoration: none;
                padding: 6px 12px;
                border-radius: var(--radius, 6px);
                transition: color .15s, background .15s;
                position: relative;
            }
            .nav-link:hover { color: var(--c-text, #e2e4ed); background: var(--c-surface-2, #1c1e27); }
            .nav-link.active {
                color: var(--c-text, #e2e4ed);
            }
            .nav-link.active::after {
                content: ''; position: absolute; bottom: -2px; left: 12px; right: 12px;
                height: 2px; background: var(--c-accent, #5b7cfa); border-radius: 2px;
            }
            #nav-actions {
                display: flex; align-items: center; justify-content: flex-end; gap: 6px;
            }
            .nav-icon-btn {
                background: none; border: none;
                color: var(--c-text-dim, #5a5f7a);
                width: 32px; height: 32px; border-radius: var(--radius, 6px);
                cursor: pointer; font-size: 16px; line-height: 1;
                display: flex; align-items: center; justify-content: center;
                transition: color .15s, background .15s;
            }
            .nav-icon-btn:hover { color: var(--c-text, #e2e4ed); background: var(--c-surface-2, #1c1e27); }
            /* Phones: hexagon only, and the studio links scroll inside the bar
               instead of making the whole page wider than the screen. */
            @media (max-width: 760px) {
                #engine-navbar { grid-template-columns: auto minmax(0, 1fr) auto; gap: 8px; padding: 0 10px; }
                #nav-logo { font-size: 0; gap: 0; }
                #nav-links { overflow-x: auto; scrollbar-width: none; gap: 0; }
                .nav-link { padding: 14px 7px; font-size: 9px; letter-spacing: .04em; }
                .nav-link.active::after { left: 7px; right: 7px; bottom: 8px; }
                #nav-actions { gap: 0; }
            }
        `;
        document.head.appendChild(s);
    }

    createUI() {
        let existing = document.getElementById('engine-navbar');
        if (existing) existing.remove();

        const p = window.location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/index';
        const isPlay    = p.endsWith('/index') || p === '';
        const isModels  = p.endsWith('/modelling_studio');
        const isMoves   = p.endsWith('/animation_studio');
        const isMaps    = p.endsWith('/map_studio');
        const isCustoms = p.endsWith('/customization');

        const bar = document.createElement('nav');
        bar.id = 'engine-navbar';

        // ── Izquierda: logo ──────────────────────────────────────────────
        const logo = document.createElement('a');
        logo.id = 'nav-logo';
        logo.href = 'index.html';
        logo.innerHTML = `<span class="nav-hex">⬡</span> ProceduralEngine`;
        logo.setAttribute('aria-label', 'ProceduralEngine');
        bar.appendChild(logo);

        // ── Centro: 5 studios ────────────────────────────────────────────
        const links = document.createElement('div');
        links.id = 'nav-links';
        const pages = [
            { label: 'PLAY',    href: 'index.html',            active: isPlay },
            { label: 'MAPS',    href: 'map_studio.html',       active: isMaps },
            { label: 'MODELS',  href: 'modelling_studio.html', active: isModels },
            { label: 'MOVES',   href: 'animation_studio.html', active: isMoves },
            { label: 'CUSTOMS', href: 'customization.html',    active: isCustoms }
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

        // Fullscreen
        const fsBtn = this._iconBtn('⛶', 'Pantalla completa');
        const syncFs = () => { fsBtn.textContent = document.fullscreenElement ? '⤬' : '⛶'; };
        fsBtn.onclick = () => {
            if (document.fullscreenElement) { document.exitFullscreen && document.exitFullscreen(); }
            else { document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {}); }
        };
        document.addEventListener('fullscreenchange', syncFs);
        actions.appendChild(fsBtn);

        // Settings
        if (typeof SettingsPanel !== 'undefined') {
            const gear = this._iconBtn('⚙', 'Configuración');
            gear.onclick = () => {
                if (!window.__settingsPanel) window.__settingsPanel = new SettingsPanel();
                window.__settingsPanel.toggle();
            };
            actions.appendChild(gear);
        }

        bar.appendChild(actions);
        document.body.appendChild(bar);

        // Recibir cambio de modo desde PLAY toggle (para sincronizar si otros studios necesitan)
        window.addEventListener('antigravity-game-change', () => {});
    }

    _iconBtn(glyph, title) {
        const btn = document.createElement('button');
        btn.className = 'nav-icon-btn';
        btn.textContent = glyph;
        btn.title = title;
        return btn;
    }
}

window.addEventListener('load', () => { new NavBar(); });
