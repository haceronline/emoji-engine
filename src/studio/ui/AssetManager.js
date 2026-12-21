// src/studio/ui/AssetManager.js
// Fase 3 — Creator Pipeline: Asset Library browser for the MODELS studio.
//
// The Modeller auto-publishes top-level scene objects into AssetRegistry, which
// is what the MAPS palette and PLAY render from. This modal lets the creator
// see that published library, export individual assets (or the whole set) as
// reusable JSON, and remove an asset (which deletes its scene object).
//
// Opened from a top-bar "📦 Library" button. Self-contained (own CSS + DOM).

class AssetManager {
    constructor(modeller) {
        this.modeller = modeller;
        this._injectCSS();
        this._build();
    }

    _injectCSS() {
        if (document.getElementById('asset-manager-css')) return;
        const s = document.createElement('style');
        s.id = 'asset-manager-css';
        s.textContent = `
            #asset-mgr-backdrop {
                position: fixed; inset: 0; z-index: 2000; display: none;
                align-items: center; justify-content: center;
                background: rgba(8,10,14,0.6); backdrop-filter: blur(3px);
                font-family: var(--ag-font, sans-serif);
            }
            #asset-mgr-backdrop.open { display: flex; }
            #asset-mgr {
                width: 480px; max-width: 92vw; max-height: 80vh; display: flex; flex-direction: column;
                background: var(--ag-panel-bg, var(--c-solid)); border: 1px solid var(--ag-border, var(--c-surface-2));
                border-radius: 10px; box-shadow: 0 20px 60px rgba(0,0,0,.5); color: var(--ag-text, var(--c-text));
                overflow: hidden;
            }
            #asset-mgr .am-head {
                display: flex; align-items: center; justify-content: space-between;
                padding: 13px 16px; background: var(--ag-panel-bg-2, #252525); border-bottom: 1px solid var(--ag-border,var(--c-surface-2));
            }
            #asset-mgr .am-head h3 { margin: 0; font-size: 14px; color: #fff; }
            #asset-mgr .am-close { background: none; border: none; color: #9aa6b4; font-size: 18px; cursor: pointer; }
            #asset-mgr .am-close:hover { color: #fff; }
            #asset-mgr .am-body { padding: 8px 10px; overflow-y: auto; flex: 1; }
            #asset-mgr .am-row {
                display: flex; align-items: center; gap: 10px; padding: 9px 10px; margin-bottom: 5px;
                background: #181c22; border: 1px solid #2a2f37; border-radius: 7px;
            }
            #asset-mgr .am-emoji { font-size: 22px; }
            #asset-mgr .am-meta { flex: 1; min-width: 0; }
            #asset-mgr .am-name { font-weight: 700; color: #e7eef8; font-size: 13px; }
            #asset-mgr .am-sub { font-size: 11px; color: #7f8a98; }
            #asset-mgr .am-act { background: #2a3340; border: 1px solid #3a4452; color: #d6e4f5;
                border-radius: 5px; padding: 5px 9px; font-size: 11px; cursor: pointer; }
            #asset-mgr .am-act:hover { background: #354056; }
            #asset-mgr .am-act.danger { color: #ff8a8a; border-color: #5a3340; }
            #asset-mgr .am-act.danger:hover { background: #3a2530; }
            #asset-mgr .am-empty { padding: 30px 10px; text-align: center; color: #7f8a98; font-size: 13px; }
            #asset-mgr .am-foot {
                display: flex; align-items: center; justify-content: space-between; gap: 10px;
                padding: 11px 16px; border-top: 1px solid var(--ag-border,var(--c-surface-2)); background: var(--ag-panel-bg-2,#252525);
            }
            #asset-mgr .am-hint { font-size: 11px; color: #7f8a98; }
        `;
        document.head.appendChild(s);
    }

    _build() {
        if (document.getElementById('asset-mgr-backdrop')) { this.backdrop = document.getElementById('asset-mgr-backdrop'); return; }
        const bd = document.createElement('div');
        bd.id = 'asset-mgr-backdrop';
        bd.innerHTML = `
            <div id="asset-mgr">
                <div class="am-head"><h3>📦 Asset Library</h3><button class="am-close">✕</button></div>
                <div class="am-body"></div>
                <div class="am-foot">
                    <span class="am-hint">These assets appear in the MAPS palette.</span>
                    <button class="am-act am-export-all">⬇ Export All</button>
                </div>
            </div>`;
        document.body.appendChild(bd);
        this.backdrop = bd;
        this.body = bd.querySelector('.am-body');
        bd.querySelector('.am-close').onclick = () => this.close();
        bd.querySelector('.am-export-all').onclick = () => this._exportAll();
        bd.addEventListener('mousedown', (e) => { if (e.target === bd) this.close(); });
    }

    _assets() {
        return (typeof AssetRegistry !== 'undefined' && AssetRegistry.getAll) ? AssetRegistry.getAll() : [];
    }

    open() {
        this._render();
        this.backdrop.classList.add('open');
    }
    close() { this.backdrop.classList.remove('open'); }
    toggle() { this.backdrop.classList.contains('open') ? this.close() : this.open(); }

    _render() {
        const assets = this._assets();
        this.body.innerHTML = '';
        if (!assets.length) {
            const e = document.createElement('div');
            e.className = 'am-empty';
            e.innerText = 'No assets yet. Build a model in MODELS — top-level objects are published here automatically.';
            this.body.appendChild(e);
            return;
        }
        assets.forEach((asset) => {
            const parts = (asset.model && Array.isArray(asset.model.children)) ? asset.model.children.length : 0;
            const row = document.createElement('div');
            row.className = 'am-row';
            row.innerHTML = `
                <span class="am-emoji">${asset.emoji || '📦'}</span>
                <div class="am-meta">
                    <div class="am-name">${asset.name || asset.id}</div>
                    <div class="am-sub">${parts} part${parts === 1 ? '' : 's'}</div>
                </div>
                <button class="am-act am-locate">Select</button>
                <button class="am-act am-export">Export</button>
                <button class="am-act danger am-del">✕</button>`;
            row.querySelector('.am-locate').onclick = () => {
                if (this.modeller && typeof this.modeller.selectObject === 'function') this.modeller.selectObject(asset.id);
                this.close();
            };
            row.querySelector('.am-export').onclick = () => this._exportOne(asset);
            row.querySelector('.am-del').onclick = () => {
                if (confirm(`Remove "${asset.name || asset.id}" from the library?\nThis deletes its scene object.`)) {
                    if (this.modeller && typeof this.modeller.deleteObject === 'function') this.modeller.deleteObject(asset.id);
                    this._render();
                }
            };
            this.body.appendChild(row);
        });
    }

    _exportOne(asset) {
        this._download(`${asset.id || 'asset'}.json`, JSON.stringify(asset, null, 2));
    }
    _exportAll() {
        this._download('asset-library.json', JSON.stringify(this._assets(), null, 2));
    }

    _download(filename, content) {
        const a = document.createElement('a');
        a.setAttribute('href', 'data:application/json;charset=utf-8,' + encodeURIComponent(content));
        a.setAttribute('download', filename);
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    }
}

if (typeof window !== 'undefined') {
    window.AssetManager = AssetManager;
}
