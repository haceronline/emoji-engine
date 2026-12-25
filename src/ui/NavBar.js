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
                position: relative; display: flex; gap: 2px; padding: 3px; border-radius: 99px;
                background: var(--c-surface); border: 1px solid var(--c-border);
            }
            #nav-pill { position: absolute; left: 0; top: 3px; bottom: 3px; border-radius: 99px; background: #ffffff2b; }
            #nav-pill.go { transition: transform .3s cubic-bezier(.3,.8,.3,1), width .3s cubic-bezier(.3,.8,.3,1); }
            .nav-link {
                position: relative; transition: color .2s;
                display: flex; align-items: center; min-height: 32px; padding: 0 16px; border-radius: 99px;
                font-size: 13px; font-weight: 500; color: var(--c-text-dim); text-decoration: none; white-space: nowrap;
            }
            .nav-link:hover { color: var(--c-text); }
            .nav-link.active { color: var(--c-text); }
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

        const here = document.documentElement.dataset.page, page = here === 'cinematic' ? 'play' : here;      // Cinematic is one of the games

        const bar = document.createElement('nav');
        bar.id = 'engine-navbar';

        // ── Izquierda: logo ──────────────────────────────────────────────
        const logo = document.createElement('a');
        logo.id = 'nav-logo';
        logo.href = `${AGEdition.home}#feed`;
        logo.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 1.5 29.5 9v14L16 30.5 2.5 23V9z" fill="#ffc93c"/><path d="M16 1.5 29.5 9 16 16.5 2.5 9z" fill="#ffe28a"/><path d="M29.5 9v14L16 30.5v-14z" fill="#f0a92b"/><path d="M6.2 15.2v3.2M11.6 18.2v3.2" stroke="#3b2a12" stroke-width="2.2" stroke-linecap="round"/><path d="M5.8 21.3q3 5 6.4 3.6" stroke="#3b2a12" stroke-width="2" fill="none" stroke-linecap="round"/></svg><span>Emoji Engine</span>`;
        logo.setAttribute('aria-label', 'Emoji Engine');
        bar.appendChild(logo);

        // ── Centro: módulos ────────────────────────────────────────────
        const links = document.createElement('div');
        links.id = 'nav-links';
        const pages = [
            ['PLAY', AGEdition.home, 'play'], ['MAP', './?edit', 'map'], ['MODEL', 'model/', 'model'], ['MOVE', 'move/', 'move'], ['ME', 'me/', 'me']
        ];
        pages.forEach(([label, href, id]) => {
            if (AGEdition.pages && !AGEdition.pages.includes(id)) return;
            const a = document.createElement('a');
            a.textContent = label;
            a.href = href;
            a.dataset.page = id;
            a.className = 'nav-link' + (id === page ? ' active' : '');
            if (id === page) a.setAttribute('aria-current', 'page');
            links.appendChild(a);
        });
        // The highlight is one thing that slides under the names. It leaves with the
        // click, so by the time the next page opens it is already in its place.
        const pill = document.createElement('i');
        pill.id = 'nav-pill';
        links.prepend(pill);
        const put = (a) => { pill.style.transform = `translateX(${a.offsetLeft}px)`; pill.style.width = `${a.offsetWidth}px`; };
        const rest = () => { const a = links.querySelector('.active'); if (a) put(a); };
        new ResizeObserver(rest).observe(links);
        window.addEventListener('pageshow', rest);
        window.addEventListener('ag-leaving', (e) => {
            const to = [...links.querySelectorAll('a')].find((a) => a.dataset.page === e.detail.page);
            if (!to) return;
            links.querySelector('.active').classList.remove('active');
            to.classList.add('active');
            pill.classList.add('go');
            put(to);
        });
        bar.appendChild(links);

        // ── Derecha: acciones ────────────────────────────────────────────
        const actions = document.createElement('div');
        actions.id = 'nav-actions';

        // What this is, roadmap and license
        if (typeof InfoPanel !== 'undefined' && !AGEdition.on) {
            const info = this._iconBtn('💡', 'About this project');
            info.classList.add('nav-glyph');
            info.onclick = () => {
                if (!window.__infoPanel) window.__infoPanel = new InfoPanel();
                window.__infoPanel.open();
            };
            actions.appendChild(info);
        }

        // Fullscreen
        const fsBtn = this._iconBtn('⛶', 'Full screen');
        fsBtn.classList.add('nav-fs', 'nav-glyph');
        const whole = AGEdition.shell ? window.parent.document : document;      // it must outlive this panel
        const syncFs = () => { fsBtn.textContent = whole.fullscreenElement ? '⤬' : '⛶'; };
        fsBtn.onclick = () => {
            if (whole.fullscreenElement) { whole.exitFullscreen && whole.exitFullscreen(); }
            else { whole.documentElement.requestFullscreen && whole.documentElement.requestFullscreen().catch(() => {}); }
        };
        whole.addEventListener('fullscreenchange', syncFs);
        window.addEventListener('pagehide', () => whole.removeEventListener('fullscreenchange', syncFs));
        syncFs();
        actions.appendChild(fsBtn);

        // Settings
        if (typeof SettingsPanel !== 'undefined') {
            const gear = this._iconBtn('⚙️', 'Settings');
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
        btn.setAttribute('aria-label', title);
        return btn;
    }
}

document.addEventListener('DOMContentLoaded', () => { new NavBar(); });       // before the first picture: it never blinks
