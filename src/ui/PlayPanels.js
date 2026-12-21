// src/ui/PlayPanels.js
// Selector de PLAY: una píldora con el juego actual que abre un cajón con los
// modos (GameRegistry es la fuente de verdad) y los mapas del modo.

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
            .ag-mode-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
            .ag-mode-card { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; min-height: 68px; box-sizing: border-box;
                padding: 6px 2px; border: 1px solid transparent; border-radius: 10px; background: var(--c-surface-2); color: var(--c-text-dim);
                font-size: 12px; cursor: pointer; }
            .ag-mode-card:hover { background: var(--c-hover); color: var(--c-text); }
            .ag-mode-card.active { border-color: var(--c-accent); color: var(--c-text); }
            .ag-mode-card--wide { grid-column: 1 / -1; flex-direction: row; justify-content: flex-start; gap: 12px; padding: 6px 14px; text-decoration: none; min-height: 56px; }
            .ag-mode-card--wide b { display: block; color: var(--c-text); font-weight: 600; }
            .ag-mode-card--soon { opacity: .45; cursor: default; }
            .ag-mode-card__emoji { font-size: 22px; line-height: 1; }
            #play-mode-desc { margin: 12px 0 20px; }
            .ag-session-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 16px; }
            .ag-session-actions a { display: flex; align-items: center; justify-content: center; text-decoration: none; }
        `;
        document.head.appendChild(s);
    }

    _createDOM() {
        if (document.getElementById('play-left-panel') || document.getElementById('play-right-panel')) return;

        // Un solo cajón: qué juego, en qué mapa. Cerrado, la escena es todo.
        const drawer = document.createElement('div');
        drawer.id = 'play-drawer';
        drawer.className = 'ag-shell-panel';
        document.body.appendChild(drawer);

        this.rightPanel = document.createElement('div');
        this.rightPanel.id = 'play-right-panel';
        this.rightPanel.innerHTML = `<h3 class="ag-shell-header">Game</h3>`;
        this._modeGrid = document.createElement('div');
        this._modeGrid.className = 'ag-mode-grid';
        this._buildModeCards();
        this.rightPanel.appendChild(this._modeGrid);
        this._modeDesc = document.createElement('div');
        this._modeDesc.id = 'play-mode-desc';
        this._modeDesc.className = 'ag-panel-note';
        this.rightPanel.appendChild(this._modeDesc);
        drawer.appendChild(this.rightPanel);

        this.leftPanel = document.createElement('div');
        this.leftPanel.id = 'play-left-panel';
        this.leftPanel.innerHTML = `<h3 class="ag-shell-header">Maps</h3>`;
        drawer.appendChild(this.leftPanel);

        const actions = document.createElement('div');
        actions.className = 'ag-session-actions';
        const resetBtn = document.createElement('button');
        resetBtn.className = 'std-btn';
        resetBtn.textContent = 'Restart';
        resetBtn.onclick = () => { this._resetObjectives(); this.setOpen(false); };
        actions.appendChild(resetBtn);
        this._editLink = document.createElement('a');
        this._editLink.className = 'std-btn';
        this._editLink.href = 'map_studio.html';
        this._editLink.textContent = 'Edit this map';
        actions.appendChild(this._editLink);
        drawer.appendChild(actions);

        this._toggle = document.createElement('button');
        this._toggle.id = 'play-panels-toggle';
        this._toggle.className = 'ag-pill';
        this._toggle.title = 'Change game';
        this._toggle.addEventListener('click', () => { this.setOpen(!document.body.classList.contains('play-panels-open')); this._toggle.blur(); });
        document.body.appendChild(this._toggle);
        this.setOpen(false);

        this.leftPanel.addEventListener('click', (e) => { if (e.target.closest('.ms-item')) this.setOpen(false); });
        document.addEventListener('pointerdown', (e) => { if (e.target.tagName === 'CANVAS') this.setOpen(false); });
        window.addEventListener('keydown', (e) => { if (e.key === 'Escape') this.setOpen(false); });
        window.addEventListener('antigravity-game-change', () => this.update());
    }

    setOpen(open) {
        document.body.classList.toggle('play-panels-open', open);
        this._toggle.setAttribute('aria-expanded', String(open));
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
            const card = document.createElement('button');
            card.className = 'ag-mode-card' +
                (isActive    ? ' active'          : '') +
                (!isAvailable ? ' ag-mode-card--soon' : '');
            card.style.setProperty('--card-accent', def.color || 'var(--c-accent)');
            card.dataset.mode = def.id;
            card.innerHTML = `
                <div class="ag-mode-card__emoji">${def.emoji || '🎮'}</div>
                <div class="ag-mode-card__label">${def.label || def.id}</div>
            `;
            if (isAvailable) {
                card.onclick = () => this._switchMode(def.id);
            }
            this._modeGrid.appendChild(card);
        });
        // The scene creator sits with the games, on a page of its own.
        const scenes = document.createElement('a');
        scenes.className = 'ag-mode-card ag-mode-card--wide';
        scenes.href = 'scene_studio.html';
        scenes.innerHTML = '<div class="ag-mode-card__emoji">🎬</div><div><b>Scene creator</b><span>Direct mannequins, shots and video</span></div>';
        this._modeGrid.appendChild(scenes);
    }

    update() {
        const mode = (typeof CONFIG !== 'undefined' && CONFIG.gameMode) ? CONFIG.gameMode : 'WALKER';
        const def = (typeof GameRegistry !== 'undefined') ? GameRegistry.getAll().find((d) => d.id === mode) : null;
        if (def) {
            this._toggle.innerHTML = `${def.emoji} <span>${def.label}</span> <span aria-hidden="true">▾</span>`;
            this._modeDesc.textContent = def.description || '';
        }
        const hasMaps = mode === 'WALKER' || mode === 'DRIFT';
        this.leftPanel.style.display = this._editLink.style.display = hasMaps ? '' : 'none';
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
