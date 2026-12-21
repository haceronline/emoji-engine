// src/ui/PlayPanels.js
// Shell de PLAY: panel izquierdo (Maps) y panel derecho (Session).
// El panel derecho ahora muestra el selector visual de los 8 modos de juego
// usando GameRegistry como fuente de verdad. Los modos sin factory aparecen
// como "próximamente" para comunicar el roadmap al jugador.

class PlayPanels {
    constructor(app) {
        this.app = app;
        this.leftPanel  = null;
        this.rightPanel = null;
        this.modeLabel  = document.createElement('span');  // compat legacy
        this.charLabel  = document.createElement('span');  // compat legacy

        this._injectCSS();
        this._injectModeCardsCSS();
        this._createDOM();
        this.update();
    }

    _injectCSS() {
        if (document.getElementById('studio-css')) return;
        const link = document.createElement('link');
        link.id = 'studio-css'; link.rel = 'stylesheet';
        link.href = 'src/studio/ui/studio.css';
        document.head.appendChild(link);
    }

    _injectModeCardsCSS() {
        if (document.getElementById('mode-cards-css')) return;
        const s = document.createElement('style');
        s.id = 'mode-cards-css';
        s.textContent = `
            /* ── Selector de modos ──────────────────────────────────────── */
            .ag-mode-grid {
                display: grid; grid-template-columns: 1fr 1fr;
                gap: var(--s-1, 8px); margin-bottom: var(--s-2, 16px);
            }
            .ag-mode-card {
                position: relative; padding: 10px 8px 8px;
                border: 1px solid var(--c-border, #252830);
                border-radius: var(--radius, 6px);
                background: var(--c-surface-2, #1c1e27);
                cursor: pointer; text-align: center;
                transition: border-color .15s, transform .08s, box-shadow .15s;
                user-select: none;
            }
            .ag-mode-card:hover:not(.ag-mode-card--soon) {
                border-color: var(--card-accent, var(--c-accent, #5b7cfa));
                transform: translateY(-1px);
                box-shadow: 0 4px 14px rgba(0,0,0,.35);
            }
            .ag-mode-card.active {
                border-color: var(--card-accent, var(--c-accent));
                background: color-mix(in srgb, var(--card-accent, var(--c-accent)) 14%, var(--c-surface-2));
                box-shadow: 0 0 0 1px color-mix(in srgb, var(--card-accent) 35%, transparent);
            }
            .ag-mode-card--soon {
                cursor: default; opacity: .48;
            }
            .ag-mode-card--soon::after {
                content: 'Pronto';
                position: absolute; bottom: 4px; right: 6px;
                font-family: var(--ag-font-display, monospace);
                font-size: 7px; letter-spacing: .08em; text-transform: uppercase;
                color: var(--c-text-dim, #5a5f7a);
            }
            .ag-mode-card__emoji { font-size: 22px; line-height: 1; margin-bottom: 4px; }
            .ag-mode-card__label {
                font-family: var(--ag-font-display, monospace);
                font-size: 8px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase;
                color: var(--c-text, #e2e4ed); margin-bottom: 2px;
            }
            .ag-mode-card__desc {
                font-size: 9px; color: var(--c-text-dim, #5a5f7a);
                line-height: 1.35; display: none;
            }
            /* Show desc only on current active card */
            .ag-mode-card.active .ag-mode-card__desc { display: block; }

            /* ── Reset + utilidades ─────────────────────────────────────── */
            .ag-session-actions {
                display: flex; flex-direction: column; gap: var(--s-1, 8px);
                margin-top: auto; padding-top: var(--s-2, 16px);
                border-top: 1px solid var(--c-border, #252830);
            }
        `;
        document.head.appendChild(s);
    }

    _createDOM() {
        if (document.getElementById('play-left-panel') || document.getElementById('play-right-panel')) return;

        // ── Panel izquierdo — lista de mapas ─────────────────────────────
        this.leftPanel = document.createElement('div');
        this.leftPanel.id = 'play-left-panel';
        this.leftPanel.className = 'ag-shell-panel ag-module-side ag-module-side-left';
        this.leftPanel.innerHTML = `<h3 class="ag-shell-header">Maps</h3>`;
        document.body.appendChild(this.leftPanel);

        // Only visible on phones (studio.css). Picking a mode or map closes the panels.
        const toggle = document.createElement('button');
        toggle.id = 'play-panels-toggle';
        const setOpen = (open) => {
            document.body.classList.toggle('play-panels-open', open);
            toggle.textContent = open ? '✕' : '☰';
            toggle.setAttribute('aria-label', open ? 'Cerrar paneles' : 'Mapas y modos');
            toggle.setAttribute('aria-expanded', String(open));
        };
        setOpen(false);
        toggle.addEventListener('click', () => setOpen(!document.body.classList.contains('play-panels-open')));
        window.addEventListener('antigravity-game-change', () => setOpen(false));
        document.body.appendChild(toggle);

        // ── Panel derecho — selector de modo + acciones ───────────────────
        this.rightPanel = document.createElement('div');
        this.rightPanel.id = 'play-right-panel';
        this.rightPanel.className = 'ag-shell-panel ag-module-side ag-module-side-right';
        this.rightPanel.style.display = 'flex';
        this.rightPanel.style.flexDirection = 'column';
        this.rightPanel.innerHTML = `<h3 class="ag-shell-header">Modo de Juego</h3>`;

        // Grid de tarjetas de modo
        this._modeGrid = document.createElement('div');
        this._modeGrid.className = 'ag-mode-grid';
        this._buildModeCards();
        this.rightPanel.appendChild(this._modeGrid);

        // Acciones de sesión
        const actions = document.createElement('div');
        actions.className = 'ag-session-actions';

        const resetBtn = document.createElement('button');
        resetBtn.className = 'std-btn';
        resetBtn.textContent = '↺ Reiniciar';
        resetBtn.onclick = () => this._resetObjectives();
        actions.appendChild(resetBtn);

        this.rightPanel.appendChild(actions);
        document.body.appendChild(this.rightPanel);

        window.addEventListener('antigravity-game-change', () => this.update());
    }

    _buildModeCards() {
        this._modeGrid.innerHTML = '';
        const modes = (typeof GameRegistry !== 'undefined')
            ? GameRegistry.getAll()
            : [{ id: 'WALKER', label: 'Explorer', emoji: '🏃', color: '#5b7cfa', factory: true },
               { id: 'DRIFT',  label: 'Drift',    emoji: '🚗', color: '#f97316', factory: true }];

        const current = (typeof CONFIG !== 'undefined' && CONFIG.gameMode) ? CONFIG.gameMode : 'WALKER';

        modes.forEach((def) => {
            const isAvailable = typeof def.factory === 'function';
            const isActive    = def.id === current;
            const card = document.createElement('div');
            card.className = 'ag-mode-card' +
                (isActive    ? ' active'          : '') +
                (!isAvailable ? ' ag-mode-card--soon' : '');
            card.style.setProperty('--card-accent', def.color || 'var(--c-accent)');
            card.dataset.mode = def.id;
            card.innerHTML = `
                <div class="ag-mode-card__emoji">${def.emoji || '🎮'}</div>
                <div class="ag-mode-card__label">${def.label || def.id}</div>
                <div class="ag-mode-card__desc">${def.description || ''}</div>
            `;
            if (isAvailable) {
                card.onclick = () => this._switchMode(def.id);
            }
            this._modeGrid.appendChild(card);
        });
    }

    update() {
        const mode = (typeof CONFIG !== 'undefined' && CONFIG.gameMode) ? CONFIG.gameMode : 'WALKER';
        // Actualizar estado activo de las tarjetas
        if (this._modeGrid) {
            this._modeGrid.querySelectorAll('.ag-mode-card').forEach((card) => {
                card.classList.toggle('active', card.dataset.mode === mode);
            });
        }
    }

    _switchMode(mode) {
        if (typeof CONFIG === 'undefined') return;
        if (CONFIG.gameMode === mode) return;
        CONFIG.gameMode = mode;
        if (typeof CONFIG.save === 'function') CONFIG.save();
        window.dispatchEvent(new CustomEvent('antigravity-game-change', { detail: { mode } }));
        this.update();
    }

    _resetObjectives() {
        const g = window.game;
        if (!g) return;
        if (g.environment && g.environment._objectives) {
            g.environment._objectives.forEach(o => { if (o.metadata) o.metadata.completed = false; });
        }
        if (g.objectiveStatus) { g.objectiveStatus.completed = 0; g.objectiveStatus.done = false; }
        if (g.environment && typeof g.environment.saveMap === 'function') g.environment.saveMap();
        // Si el juego tiene su propio reset, usarlo
        if (typeof g.reset === 'function') g.reset();
    }

    // Compat: PlayPanels._switchMode era llamado con solo WALKER/DRIFT antes
    // Mantenemos la firma pública por si algún código externo la usa.
    get modeToggle() { return this._modeGrid; }
}

if (typeof window !== 'undefined') {
    window.PlayPanels = PlayPanels;

    window.addEventListener('load', () => {
        const p = window.location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/index';
        if (p.endsWith('/index') || p === '') {
            window.__playPanels = new PlayPanels(window.app || null);
        }
    });
}
