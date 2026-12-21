// src/ui/SettingsPanel.js
// Global settings modal (Phase 1: 1.3 settings menu + 1.6 fullscreen).
// Opened from the NavBar gear. Persists toggles into CONFIG.settings and
// broadcasts 'antigravity-settings-change' so live consumers (PlayHUD) react.

class SettingsPanel {
    constructor() {
        this._open = false;
        this._onKeyDown = (e) => { if (e.key === 'Escape' && this._open) this.close(); };
        this._onFsChange = () => this._syncFullscreenLabel();

        this._injectCSS();
        this._buildDOM();
        this._bind();
    }

    _settings() {
        if (typeof CONFIG === 'undefined') return { showFps: false, showHints: true, reduceMotion: false };
        if (!CONFIG.settings) {
            CONFIG.settings = { showFps: false, showHints: true, reduceMotion: false };
        }
        return CONFIG.settings;
    }

    _injectCSS() {
        if (document.getElementById('settings-panel-css')) return;
        const style = document.createElement('style');
        style.id = 'settings-panel-css';
        style.textContent = `
            #settings-backdrop {
                position: fixed; inset: 0;
                background: rgba(8, 10, 14, 0.6);
                backdrop-filter: blur(4px);
                z-index: 2000; display: none;
                align-items: center; justify-content: center;
                font-family: var(--ag-font, sans-serif);
            }
            #settings-backdrop.open { display: flex; }
            #settings-modal {
                width: 340px; max-width: 92vw;
                background: var(--c-surface, #161820);
                border: 1px solid var(--c-border, #252830);
                border-radius: var(--radius, 6px);
                box-shadow: 0 24px 60px rgba(0,0,0,0.55);
                color: var(--c-text, #e2e4ed);
                overflow: hidden;
            }
            #settings-modal .sp-head {
                display: flex; align-items: center; justify-content: space-between;
                padding: var(--s-2, 16px);
                background: var(--c-surface-2, #1c1e27);
                border-bottom: 1px solid var(--c-border, #252830);
            }
            #settings-modal .sp-head h3 {
                margin: 0;
                font-family: var(--ag-font-display, monospace);
                font-size: 10px; font-weight: 700;
                letter-spacing: .1em; text-transform: uppercase;
                color: var(--c-text, #e2e4ed);
            }
            #settings-modal .sp-close {
                background: none; border: none; color: var(--c-text-dim, #5a5f7a);
                font-size: 16px; cursor: pointer; line-height: 1;
                width: 28px; height: 28px; border-radius: var(--radius, 6px);
                display: flex; align-items: center; justify-content: center;
                transition: background .1s, color .1s;
            }
            #settings-modal .sp-close:hover {
                background: var(--c-surface, #161820); color: var(--c-text, #e2e4ed);
            }
            #settings-modal .sp-body { padding: var(--s-1, 8px) var(--s-2, 16px) var(--s-2, 16px); }
            #settings-modal .sp-row {
                display: flex; align-items: center; justify-content: space-between;
                padding: 11px 0; border-bottom: 1px solid var(--c-border, #252830);
            }
            #settings-modal .sp-row:last-child { border-bottom: none; }
            #settings-modal .sp-label { font-size: 12px; color: var(--c-text, #e2e4ed); }
            #settings-modal .sp-sub { font-size: 10px; color: var(--c-text-dim, #5a5f7a); margin-top: 2px; }
            /* Toggle switch */
            #settings-modal .sw {
                position: relative; width: 38px; height: 20px;
                background: var(--c-border, #252830); border-radius: 10px; cursor: pointer;
                transition: background .15s; flex: 0 0 auto;
                border: 1px solid var(--c-border, #252830);
            }
            #settings-modal .sw.on { background: var(--c-accent, #5b7cfa); border-color: var(--c-accent, #5b7cfa); }
            #settings-modal .sw::after {
                content: ''; position: absolute; top: 2px; left: 2px;
                width: 14px; height: 14px; border-radius: 50%;
                background: var(--c-text-dim, #5a5f7a); transition: left .15s, background .15s;
            }
            #settings-modal .sw.on::after { left: 20px; background: #fff; }
            #settings-modal .sp-fsbtn {
                width: 100%; margin-top: var(--s-2, 16px);
                background: var(--c-surface-2, #1c1e27);
                color: var(--c-text, #e2e4ed);
                border: 1px solid var(--c-border, #252830);
                border-radius: var(--radius, 6px);
                padding: 9px; font-size: 12px; font-family: var(--ag-font, sans-serif);
                cursor: pointer; transition: background .1s;
            }
            #settings-modal .sp-fsbtn:hover { background: var(--c-border, #252830); }
        `;
        document.head.appendChild(style);
    }

    _buildDOM() {
        if (document.getElementById('settings-backdrop')) {
            this.backdrop = document.getElementById('settings-backdrop');
            return;
        }
        const backdrop = document.createElement('div');
        backdrop.id = 'settings-backdrop';
        backdrop.innerHTML = `
            <div id="settings-modal" role="dialog" aria-modal="true" aria-label="Settings">
                <div class="sp-head">
                    <h3>⚙ Settings</h3>
                    <button class="sp-close" aria-label="Close">✕</button>
                </div>
                <div class="sp-body">
                    <div class="sp-row" data-key="showHints">
                        <div>
                            <div class="sp-label">Hints de control</div>
                            <div class="sp-sub">Leyenda de teclas en pantalla</div>
                        </div>
                        <div class="sw" data-sw="showHints"></div>
                    </div>
                    <div class="sp-row" data-key="showFps">
                        <div>
                            <div class="sp-label">Contador de FPS</div>
                            <div class="sp-sub">Rendimiento en tiempo real</div>
                        </div>
                        <div class="sw" data-sw="showFps"></div>
                    </div>
                    <div class="sp-row" data-key="reduceMotion">
                        <div>
                            <div class="sp-label">Reducir movimiento</div>
                            <div class="sp-sub">Transiciones y efectos más suaves</div>
                        </div>
                        <div class="sw" data-sw="reduceMotion"></div>
                    </div>
                    <div class="sp-row" data-key="muted">
                        <div>
                            <div class="sp-label">Silenciar sonido</div>
                            <div class="sp-sub">Apaga todos los SFX del engine</div>
                        </div>
                        <div class="sw" data-sw="muted"></div>
                    </div>
                    <div class="sp-row" id="sp-row-ratio">
                        <div>
                            <div class="sp-label">Proporción del canvas</div>
                            <div class="sp-sub">Relación de aspecto de la vista 3D</div>
                        </div>
                        <select id="sp-ratio-select" style="
                            background: var(--c-surface-2,#1c1e27); color: var(--c-text,#e2e4ed);
                            border: 1px solid var(--c-border,#252830); border-radius: var(--radius,6px);
                            padding: 4px 8px; font-size: 11px; font-family: var(--ag-font,monospace); cursor: pointer;">
                            <option value="Full">Full</option>
                            <option value="Square">Square</option>
                            <option value="Vertical">Vertical</option>
                            <option value="Horizontal">Horizontal</option>
                        </select>
                    </div>
                    <button class="sp-fsbtn">⛶ Pantalla completa</button>
                </div>
            </div>
        `;
        document.body.appendChild(backdrop);
        this.backdrop = backdrop;
        this.modal = backdrop.querySelector('#settings-modal');
        this.fsBtn = backdrop.querySelector('.sp-fsbtn');
    }

    _bind() {
        this.backdrop.addEventListener('mousedown', (e) => {
            if (e.target === this.backdrop) this.close();
        });
        this.backdrop.querySelector('.sp-close').addEventListener('click', () => this.close());
        this.fsBtn.addEventListener('click', () => this._toggleFullscreen());

        this.backdrop.querySelectorAll('.sw').forEach((sw) => {
            sw.addEventListener('click', () => {
                const key = sw.getAttribute('data-sw');
                const s = this._settings();
                s[key] = !s[key];
                this._syncSwitches();
                if (typeof CONFIG !== 'undefined' && typeof CONFIG.save === 'function') CONFIG.save();
                window.dispatchEvent(new CustomEvent('antigravity-settings-change', { detail: { key, value: s[key] } }));
            });
        });

        // Ratio selector (previously in NavBar)
        const ratioSel = this.backdrop.querySelector('#sp-ratio-select');
        if (ratioSel) {
            ratioSel.value = (typeof CONFIG !== 'undefined' && CONFIG.view) ? (CONFIG.view.aspect || 'Full') : 'Square';
            ratioSel.onchange = () => {
                if (typeof CONFIG !== 'undefined' && CONFIG.view) {
                    CONFIG.view.aspect = ratioSel.value;
                    CONFIG.save();
                    if (window.updateCanvasSize) window.updateCanvasSize();
                }
            };
        }

        document.addEventListener('keydown', this._onKeyDown);
        document.addEventListener('fullscreenchange', this._onFsChange);
    }

    _syncSwitches() {
        const s = this._settings();
        this.backdrop.querySelectorAll('.sw').forEach((sw) => {
            const key = sw.getAttribute('data-sw');
            sw.classList.toggle('on', !!s[key]);
        });
        // Keep ratio selector in sync.
        const ratioSel = this.backdrop.querySelector('#sp-ratio-select');
        if (ratioSel && typeof CONFIG !== 'undefined' && CONFIG.view) {
            ratioSel.value = CONFIG.view.aspect || 'Full';
        }
    }

    _syncFullscreenLabel() {
        const fs = !!document.fullscreenElement;
        this.fsBtn.textContent = fs ? '⛶ Salir de pantalla completa' : '⛶ Pantalla completa';
    }

    _toggleFullscreen() {
        if (document.fullscreenElement) {
            if (document.exitFullscreen) document.exitFullscreen();
        } else {
            const el = document.documentElement;
            if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
        }
    }

    open() {
        this._syncSwitches();
        this._syncFullscreenLabel();
        this.backdrop.classList.add('open');
        this._open = true;
    }

    close() {
        this.backdrop.classList.remove('open');
        this._open = false;
    }

    toggle() {
        if (this._open) this.close();
        else this.open();
    }
}

if (typeof window !== 'undefined') {
    window.SettingsPanel = SettingsPanel;
}
