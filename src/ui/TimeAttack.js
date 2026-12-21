// src/ui/TimeAttack.js
// Semana 4 — Loop de Contenido: modo Time Attack para PLAY.
//
// El jugador presiona "⏱ Time Attack" en el panel SESSION. Empieza un
// cronómetro que corre mientras el mapa está activo. Al completar todos
// los objetivos muestra el tiempo del run y el mejor tiempo guardado para
// ese mapa. Sin nuevos modos de juego — reutiliza todo lo existente.
//
// Persiste best times vía localStorage (fuera de AGProgress para no
// contaminar la progresión de mapas).

class TimeAttack {
    constructor() {
        this._running = false;
        this._startMs = 0;
        this._elapsed = 0;
        this._raf = null;
        this._onComplete = this._onComplete.bind(this);
        this._onModeChange = () => this.stop();

        this._injectCSS();
        this._buildDOM();

        window.addEventListener('antigravity-level-complete', this._onComplete);
        window.addEventListener('antigravity-game-change', this._onModeChange);
    }

    // ── Public API ──────────────────────────────────────────────────────
    toggle() {
        if (this._running) this.stop();
        else this.start();
    }

    start() {
        this._elapsed = 0;
        this._startMs = performance.now();
        this._running = true;
        this.root.classList.add('show');
        this._btn.textContent = '⏹ Parar';
        this._tick();
    }

    stop() {
        if (!this._running) return;
        this._running = false;
        if (this._raf) { cancelAnimationFrame(this._raf); this._raf = null; }
        this.root.classList.remove('show');
        this._btn.textContent = '⏱ Time Attack';
    }

    // ── Internal ────────────────────────────────────────────────────────
    _mapId() {
        if (typeof MapService !== 'undefined' && MapService.activeMapId) {
            const mode = (typeof CONFIG !== 'undefined' && CONFIG.gameMode === 'DRIFT') ? 'DRIFT' : 'WALKER';
            return MapService.activeMapId(mode);
        }
        return null;
    }

    _bestKey(mapId) { return `ag_ta_best_${mapId || 'unknown'}`; }

    _loadBest(mapId) {
        try { return parseFloat(localStorage.getItem(this._bestKey(mapId))) || null; }
        catch (e) { return null; }
    }

    _saveBest(mapId, secs) {
        try { localStorage.setItem(this._bestKey(mapId), String(secs)); } catch (e) {}
    }

    _fmt(secs) {
        const m = Math.floor(secs / 60);
        const s = (secs % 60).toFixed(2).padStart(5, '0');
        return `${m}:${s}`;
    }

    _tick() {
        if (!this._running) return;
        this._elapsed = (performance.now() - this._startMs) / 1000;
        this._timerEl.textContent = this._fmt(this._elapsed);
        this._raf = requestAnimationFrame(() => this._tick());
    }

    _onComplete() {
        if (!this._running) return;
        this.stop();
        const t = this._elapsed;
        const mapId = this._mapId();
        const prev = this._loadBest(mapId);
        const isNew = !prev || t < prev;
        if (isNew && mapId) this._saveBest(mapId, t);

        // Mostrar resultado breve (3.5 seg)
        this._resultEl.innerHTML = isNew
            ? `⭐ Nuevo récord: <b>${this._fmt(t)}</b>`
            : `⏱ ${this._fmt(t)} &nbsp;·&nbsp; Récord: ${this._fmt(prev)}`;
        this._resultEl.style.opacity = '1';
        clearTimeout(this._hideTimer);
        this._hideTimer = setTimeout(() => { this._resultEl.style.opacity = '0'; }, 3500);
    }

    _injectCSS() {
        if (document.getElementById('time-attack-css')) return;
        const s = document.createElement('style');
        s.id = 'time-attack-css';
        s.textContent = `
            #ag-time-attack {
                position: absolute; top: 58px; left: 50%; transform: translateX(-50%);
                background: rgba(14,15,17,.9); border: 1px solid var(--c-border,#252830);
                border-radius: var(--radius,6px); backdrop-filter: blur(10px);
                padding: 6px 16px; display: none; align-items: center; gap: 12px;
                z-index: 855; pointer-events: none;
            }
            #ag-time-attack.show { display: flex; }
            #ag-time-attack .ta-ico { font-size: 14px; }
            #ag-time-attack .ta-time {
                font-family: var(--ag-font-display,monospace); font-size: 20px; font-weight: 700;
                color: var(--c-text,#e2e4ed); font-variant-numeric: tabular-nums;
                min-width: 80px; text-align: center;
            }
            #ag-ta-result {
                position: absolute; top: 112px; left: 50%; transform: translateX(-50%);
                background: rgba(14,15,17,.95); border: 1px solid var(--c-border,#252830);
                border-radius: var(--radius,6px); backdrop-filter: blur(10px);
                padding: 8px 20px; font-size: 12px; color: var(--c-text,#e2e4ed);
                font-family: var(--ag-font,monospace); white-space: nowrap;
                opacity: 0; transition: opacity .3s; pointer-events: none; z-index: 855;
            }
        `;
        document.head.appendChild(s);
    }

    _buildDOM() {
        if (document.getElementById('ag-time-attack')) { this.root = document.getElementById('ag-time-attack'); return; }
        const root = document.createElement('div');
        root.id = 'ag-time-attack';
        root.innerHTML = `<span class="ta-ico">⏱</span><span class="ta-time">0:00.00</span>`;
        document.body.appendChild(root);
        this.root = root;
        this._timerEl = root.querySelector('.ta-time');

        const result = document.createElement('div');
        result.id = 'ag-ta-result';
        document.body.appendChild(result);
        this._resultEl = result;
    }

    // Botón expuesto para ser llamado desde PlayPanels.
    createButton() {
        const btn = document.createElement('button');
        btn.className = 'std-btn';
        btn.textContent = '⏱ Time Attack';
        btn.style.cssText = 'margin-top:var(--s-2,16px);width:100%;';
        btn.onclick = () => this.toggle();
        this._btn = btn;
        return btn;
    }
}

if (typeof window !== 'undefined') {
    window.TimeAttack = TimeAttack;

    window.addEventListener('load', () => {
        const p = window.location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/index';
        if (p.endsWith('/index') || p === '') {
            if (!window.__timeAttack) {
                window.__timeAttack = new TimeAttack();
                // Inyectar el botón en el panel SESSION
                const inject = () => {
                    const panel = document.getElementById('play-right-panel');
                    if (!panel) { setTimeout(inject, 300); return; }
                    if (!document.getElementById('ta-btn-host')) {
                        const host = document.createElement('div');
                        host.id = 'ta-btn-host';
                        host.appendChild(window.__timeAttack.createButton());
                        panel.appendChild(host);
                    }
                };
                setTimeout(inject, 600);
            }
        }
    });
}
