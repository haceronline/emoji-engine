// src/studio/GridEditor.js
// Ported from legacy script.js
// Handles 2D 8x8 Grid Editing and Syncs to Game

class GridEditor {
    constructor(game) {
        this.game = game;
        this.gridSize = (typeof MapContracts !== 'undefined' && typeof MapContracts.getRootGridSize === 'function')
            ? MapContracts.getRootGridSize()
            : 8;
        this.grid = this._createEmptyGrid();
        this.assets = {};
        this.assetCatalog = [];
        this.authoringCatalog = GridAuthoringCatalog.CATALOG;
        this.selectedTool = 'floor';
        this.selectedObjectId = null;
        this.isVisible = false;
        this.CELL_SIZE = 160;
        this.OFFSET_X = -1280;
        this.OFFSET_Z = -1280;

        // Configuration
        this.currentRotation = 0; // 0, 1, 2, 3 (x90 deg)
        this.brushSize = 1;
        this.brushMode = 'PAINT'; // PAINT | RECT | LINE
        this.isPointerDown = false;
        this.isEraseStroke = false;
        this._strokeBefore = null;
        this._strokeStartCell = null;
        this._strokeCurrentCell = null;
        this.history = [];
        this.historyIndex = -1;
        this.maxHistory = 80;
        this._handleKeyDown = (e) => {
            if (this.isVisible && e.key.toLowerCase() === 'r') {
                if (this.selectedTool === 'select' && this.selectedObjectId !== null) {
                    this.rotateSelectedObject();
                } else {
                    this.currentRotation = (this.currentRotation + 1) % 4;
                }
            }
            if (!this.isVisible) return;
            const isMac = typeof navigator !== 'undefined' && /Mac/.test(navigator.platform);
            const cmdOrCtrl = isMac ? e.metaKey : e.ctrlKey;
            if (cmdOrCtrl && e.key.toLowerCase() === 'z') {
                e.preventDefault();
                if (e.shiftKey) this.redo();
                else this.undo();
            }
        };
        this._handlePointerUp = () => this.endStroke();
        window.addEventListener('keydown', this._handleKeyDown);
        window.addEventListener('mouseup', this._handlePointerUp);

        this._injectCSS();
        this.initUI();
        this.loadAssets();
        this.loadState();
        this._pushHistory();
    }

    _createEmptyGrid() {
        return Array(this.gridSize).fill().map(() => Array(this.gridSize).fill(null));
    }

    _getLocal(key) {
        if (typeof AGStorage !== 'undefined') return AGStorage.getLocal(key, [key]);
        return localStorage.getItem(key);
    }

    _setLocal(key, value) {
        if (typeof AGStorage !== 'undefined') {
            AGStorage.setLocal(key, value, { legacyKeys: [key] });
            return;
        }
        localStorage.setItem(key, value);
    }

    _injectCSS() {
        if (!document.getElementById('studio-css')) {
            let link = document.createElement('link');
            link.id = 'studio-css';
            link.rel = 'stylesheet';
            link.href = 'src/studio/ui/studio.css';
            document.head.appendChild(link);
        }
    }

    initUI() {
        // Create centered work area (between side columns), not a popup.
        this.container = document.createElement('div');
        this.container.id = 'map-grid-editor';
        this.container.className = 'ag-shell-panel';
        Object.assign(this.container.style, {
            position: 'absolute',
            top: '50px',
            left: '300px',
            right: '300px',
            bottom: '10px',
            display: 'none',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            background: 'rgba(10, 15, 20, 0.92)',
            zIndex: '1000',
            borderRadius: '6px',
            overflow: 'hidden',
            padding: '12px'
        });
        document.body.appendChild(this.container);

        const title = document.createElement('h3');
        title.className = 'ag-shell-header';
        title.innerText = 'TILE GRID';
        title.style.marginBottom = '10px';
        this.container.appendChild(title);

        const quickBar = document.createElement('div');
        Object.assign(quickBar.style, {
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '10px',
            gap: '8px',
            flexWrap: 'wrap'
        });

        const hint = document.createElement('div');
        hint.innerText = 'Click/drag to paint. Right-click drag to erase.';
        hint.style.fontSize = '11px';
        hint.style.color = '#9fb2c8';
        quickBar.appendChild(hint);

        const brushWrap = document.createElement('div');
        brushWrap.style.display = 'flex';
        brushWrap.style.gap = '4px';
        [1, 2, 4].forEach((size) => {
            const btn = document.createElement('button');
            btn.innerText = `${size}x${size}`;
            btn.className = 'std-btn';
            btn.onclick = () => {
                this.brushSize = size;
                this._updateBrushButtons();
            };
            btn.dataset.brushSize = String(size);
            brushWrap.appendChild(btn);
        });
        this._brushButtons = brushWrap;
        quickBar.appendChild(brushWrap);

        const modeWrap = document.createElement('div');
        modeWrap.style.display = 'flex';
        modeWrap.style.gap = '4px';
        [
            { id: 'PAINT', label: 'Paint' },
            { id: 'RECT', label: 'Rect' },
            { id: 'LINE', label: 'Line' }
        ].forEach((mode) => {
            const btn = document.createElement('button');
            btn.innerText = mode.label;
            btn.className = 'std-btn';
            btn.dataset.brushMode = mode.id;
            btn.onclick = () => {
                this.brushMode = mode.id;
                this._updateBrushModeButtons();
            };
            modeWrap.appendChild(btn);
        });
        this._brushModeButtons = modeWrap;
        quickBar.appendChild(modeWrap);
        this.container.appendChild(quickBar);
        this._updateBrushButtons();
        this._updateBrushModeButtons();

        // Grid Container — wrapped so we can frame it with cardinal labels.
        // Orientation matches GridTilePropFactory: row 0 → −Z (North, top),
        // col 0 → −X (West, left). This gives the user a stable spatial
        // reference, which the engine is acutely sensitive to (wall facing).
        let size = Math.max(420, Math.min(window.innerWidth - 740, window.innerHeight - 160));

        const gridWrap = document.createElement('div');
        Object.assign(gridWrap.style, {
            position: 'relative',
            width: `${size}px`, height: `${size}px`,
            margin: '22px auto'   // room for N/S labels above & below
        });

        this.gridEl = document.createElement('div');
        Object.assign(this.gridEl.style, {
            display: 'grid',
            gridTemplateColumns: `repeat(${this.gridSize}, 1fr)`,
            gridTemplateRows: `repeat(${this.gridSize}, 1fr)`,
            gap: '1px',
            width: '100%', height: '100%',
            background: '#111',
            border: '2px solid #333',
            boxShadow: '0 10px 30px rgba(0,0,0,0.5)'
        });
        gridWrap.appendChild(this.gridEl);

        // ── Cardinal labels (N/E/S/W) framing the grid ───────────────────
        const mkLabel = (text, sub, pos) => {
            const el = document.createElement('div');
            el.innerHTML = `<span style="font-weight:700">${text}</span>` +
                           `<span style="opacity:.5;margin-left:4px;font-size:9px">${sub}</span>`;
            Object.assign(el.style, {
                position: 'absolute',
                color: '#6f7891',
                font: '600 11px/1 var(--ag-font-display, monospace)',
                letterSpacing: '.14em',
                pointerEvents: 'none',
                userSelect: 'none',
                whiteSpace: 'nowrap'
            }, pos);
            gridWrap.appendChild(el);
        };
        mkLabel('N', '−Z', { top: '-18px',  left: '50%', transform: 'translateX(-50%)' });
        mkLabel('S', '+Z', { bottom: '-18px', left: '50%', transform: 'translateX(-50%)' });
        mkLabel('W', '−X', { left: '-16px',  top: '50%', transform: 'translate(-100%,-50%)' });
        mkLabel('E', '+X', { right: '-16px', top: '50%', transform: 'translate(100%,-50%)' });

        this.container.appendChild(gridWrap);

        this.renderGrid();
    }

    mountControls(toolsHost, actionsHost) {
        if (!toolsHost || !actionsHost) return;
        this.createPalette(toolsHost);
        this.createActions(actionsHost);
    }

    createPalette(parent) {
        parent.innerHTML = '';
        this.toolList = document.createElement('div');
        this.toolList.style.width = '100%';
        this.toolList.style.display = 'flex';
        this.toolList.style.flexDirection = 'column';
        this.toolList.style.gap = '6px';
        parent.appendChild(this.toolList);
        this.rebuildPalette();
    }

    createActions(parent) {
        parent.innerHTML = '';
        const wrap = document.createElement('div');
        wrap.style.display = 'flex';
        wrap.style.flexDirection = 'column';
        wrap.style.gap = '4px';

        const sectionLabel = (text) => {
            const el = document.createElement('div');
            el.innerText = text;
            Object.assign(el.style, {
                fontSize: '10px', color: '#556', letterSpacing: '0.08em',
                padding: '8px 2px 2px', textTransform: 'uppercase', userSelect: 'none'
            });
            wrap.appendChild(el);
        };

        const btn = (label, hint, onClick, danger = false) => {
            const b = document.createElement('button');
            b.className = 'std-btn';
            b.innerHTML = hint
                ? `${label} <span style="color:#445;font-size:10px;float:right">${hint}</span>`
                : label;
            Object.assign(b.style, {
                width: '100%', padding: '7px 8px', textAlign: 'left',
                ...(danger ? { color: '#f77', borderColor: '#633' } : {})
            });
            b.onclick = onClick;
            wrap.appendChild(b);
            return b;
        };

        // History
        sectionLabel('History');
        btn('Undo', 'Ctrl+Z', () => this.undo());
        btn('Redo', 'Shift+Z', () => this.redo());

        // Selection
        sectionLabel('Selection');
        btn('Rotate', 'R', () => this.rotateSelectedObject());
        btn('Delete', 'Del', () => this.deleteSelectedObject(), true);

        // Collision
        sectionLabel('Collision (selected)');
        btn('None', '', () => this.setSelectedCollisionType('none'));
        btn('Block', '', () => this.setSelectedCollisionType('block'));
        btn('Trigger', '', () => this.setSelectedCollisionType('trigger'));

        // Generate
        sectionLabel('Generate');
        btn('Create City', '', () => this.generateCity());
        btn('Clear All', '', () => this.clearGrid(), true);

        parent.appendChild(wrap);
    }

    updatePaletteUI(palette) {
        Array.from(palette.children).forEach(btn => {
            if (btn.dataset.id === this.selectedTool) {
                btn.style.background = '#00f3ff';
                btn.style.color = '#000';
                btn.style.boxShadow = '0 0 10px #00f3ff';
            } else if (btn.dataset.id) {
                btn.style.background = '#333';
                btn.style.color = '#fff';
                btn.style.boxShadow = 'none';
            }
        });
    }

    rebuildPalette() {
        if (!this.toolList) return;
        this.toolList.innerHTML = '';

        // --- STRUCTURE: hardcoded primitives ---
        this._addPaletteSection('STRUCTURE');
        this.authoringCatalog.forEach((tool) => {
            this._addPaletteBtn(tool.id, tool.icon, tool.name);
        });

        // --- ASSETS: models from AssetRegistry / MODELS studio ---
        // Grouped by category (emoji-keyboard style) when PrefabLibrary metadata
        // is available; otherwise falls back to a single flat ASSETS section.
        if (this.assetCatalog && this.assetCatalog.length > 0) {
            const canGroup = (typeof PrefabLibrary !== 'undefined' && PrefabLibrary.categories);
            if (canGroup) {
                // Bucket assets by category id.
                const buckets = {};
                this.assetCatalog.forEach((asset) => {
                    let cat = 'custom';
                    // Prefer an explicit tag ('cat:<id>'), else derive from the id.
                    const tag = (asset.tags || []).find((t) => String(t).startsWith('cat:'));
                    if (tag) cat = tag.slice(4);
                    else if (PrefabLibrary.categoryForId) cat = PrefabLibrary.categoryForId(asset.id);
                    (buckets[cat] = buckets[cat] || []).push(asset);
                });
                // Render in canonical category order, then any leftovers.
                PrefabLibrary.categories().forEach((c) => {
                    const items = buckets[c.id];
                    if (!items || !items.length) return;
                    this._addPaletteSection(`${c.emoji}  ${c.label}`);
                    items.forEach((asset) => this._addPaletteBtn(asset.id, asset.emoji || '📦', asset.name || asset.id));
                    delete buckets[c.id];
                });
                // Any uncategorized / custom-built models last.
                Object.keys(buckets).forEach((catId) => {
                    const items = buckets[catId];
                    if (!items || !items.length) return;
                    this._addPaletteSection('🧩  Personalizados');
                    items.forEach((asset) => this._addPaletteBtn(asset.id, asset.emoji || '📦', asset.name || asset.id));
                });
            } else {
                this._addPaletteSection('ASSETS');
                this.assetCatalog.forEach((asset) => {
                    this._addPaletteBtn(asset.id, asset.emoji || '📦', asset.name || asset.id);
                });
            }
        } else {
            const hint = document.createElement('div');
            hint.innerHTML = `<small style="color:#556">No assets yet — build models in <strong style="color:#9ecbff">MODELS</strong>.</small>`;
            Object.assign(hint.style, { padding: '8px 4px', fontSize: '11px', marginTop: '4px', display: 'block' });
            this.toolList.appendChild(hint);
        }

        // Validate selected tool across both catalogs
        const inStructure = this.authoringCatalog.find((t) => t.id === this.selectedTool);
        const inAssets = this.assetCatalog && this.assetCatalog.find((a) => a.id === this.selectedTool);
        if (!inStructure && !inAssets) this.selectedTool = 'floor';

        this.updatePaletteUI(this.toolList);
    }

    _addPaletteSection(label) {
        const header = document.createElement('div');
        header.innerText = label;
        Object.assign(header.style, {
            fontSize: '10px', color: '#556', letterSpacing: '0.08em',
            padding: '8px 4px 2px', textTransform: 'uppercase', userSelect: 'none'
        });
        this.toolList.appendChild(header);
    }

    _addPaletteBtn(id, icon, name) {
        const btn = document.createElement('div');
        btn.innerHTML = `<span style="margin-right:10px">${icon}</span>${name}`;
        Object.assign(btn.style, {
            padding: '10px 12px', background: '#2a2a35', color: '#ccc',
            cursor: 'pointer', border: '1px solid #333', borderRadius: '4px',
            fontSize: '13px', fontFamily: 'sans-serif', transition: '0.15s',
            display: 'flex', alignItems: 'center'
        });
        btn.dataset.id = id;
        btn.onclick = () => {
            this.selectedTool = id;
            this.updatePaletteUI(this.toolList);
        };
        this.toolList.appendChild(btn);
    }

    toggle(show) {
        this.isVisible = show !== undefined ? show : !this.isVisible;
        this.container.style.display = this.isVisible ? 'flex' : 'none';
    }

    // --- Logic ---

    handleCellClick(x, y, forcedTool = null) {
        const tool = forcedTool || this.selectedTool;
        const size = this.brushSize;
        let changed = false;

        if (tool === 'select') {
            const obj = this.grid[y][x];
            this.selectedObjectId = obj ? obj.id : null;
            this.renderGrid();
            return false;
        }

        if (tool === 'erase') {
            for (let yy = y; yy < y + size && yy < this.gridSize; yy++) {
                for (let xx = x; xx < x + size && xx < this.gridSize; xx++) {
                    changed = this.deleteObject(xx, yy, false) || changed;
                }
            }
            return changed;
        }

        let w = size, h = size;

        if (x + w > this.gridSize || y + h > this.gridSize) return;
        if (this.isColliding(x, y, w, h)) return false; // Occupied

        this.placeObject(x, y, tool, w, h, this.currentRotation, false);
        return true;
    }

    isColliding(tx, ty, w, h) {
        for (let y = ty; y < ty + h; y++) {
            for (let x = tx; x < tx + w; x++) {
                if (this.grid[y][x] !== null) return true;
            }
        }
        return false;
    }

    placeObject(x, y, type, w, h, rot = 0, sync = true) {
        const id = `obj_${Date.now()}_${Math.floor(Math.random() * 1000000)}`;
        if (type === 'spawn') {
            this._deleteByType('spawn');
        }
        // Store Ref in all cells
        const obj = {
            type, id, x, y, w, h, rot,
            collisionType: GridAuthoringCatalog.defaultCollisionType(type)
        };
        for (let iy = y; iy < y + h; iy++) {
            for (let ix = x; ix < x + w; ix++) {
                this.grid[iy][ix] = obj;
            }
        }
        this.renderGrid();
        if (sync) {
            this.syncToGame();
            this._pushHistory();
        }
    }

    _deleteByType(type) {
        for (let y = 0; y < this.gridSize; y++) {
            for (let x = 0; x < this.gridSize; x++) {
                const obj = this.grid[y][x];
                if (obj && obj.type === type) this.grid[y][x] = null;
            }
        }
    }

    deleteObject(x, y, sync = true) {
        const obj = this.grid[y][x];
        if (!obj) return false;
        for (let iy = 0; iy < this.gridSize; iy++) {
            for (let ix = 0; ix < this.gridSize; ix++) {
                if (this.grid[iy][ix] && this.grid[iy][ix].id === obj.id) {
                    this.grid[iy][ix] = null;
                }
            }
        }
        this.renderGrid();
        if (sync) {
            this.syncToGame();
            this._pushHistory();
        }
        return true;
    }

    clearGrid() {
        this.grid = this._createEmptyGrid();
        this.renderGrid();
        this.syncToGame();
        this._pushHistory();
    }

    generateCity() {
        // Procedural City Generation
        this.clearGrid();
        if (this.assetCatalog.length === 0) return;
        for (let y = 0; y < this.gridSize; y++) {
            for (let x = 0; x < this.gridSize; x++) {
                if (this.grid[y][x]) continue;
                if (Math.random() < 0.08) {
                    const asset = this.assetCatalog[Math.floor(Math.random() * this.assetCatalog.length)];
                    this.placeObject(x, y, asset.id, 1, 1);
                }
            }
        }

        this.renderGrid();
        this.syncToGame();
    }

    renderGrid() {
        this.gridEl.innerHTML = '';
        const cellSizePx = this.gridEl.clientWidth / this.gridSize;

        for (let y = 0; y < this.gridSize; y++) {
            for (let x = 0; x < this.gridSize; x++) {
                const cell = document.createElement('div');
                Object.assign(cell.style, {
                    background: '#222', border: '1px solid #333', cursor: 'pointer',
                    display: 'flex', justifyContent: 'center', alignItems: 'center', fontSize: '10px'
                });

                // Interaction
                cell.onmouseover = () => cell.style.background = '#333';
                cell.onmouseout = () => cell.style.background = '#222';
                cell.oncontextmenu = (e) => e.preventDefault();
                cell.onmousedown = (e) => {
                    e.preventDefault();
                    this.beginStroke(e.button === 2, x, y);
                    const forcedTool = e.button === 2 ? 'erase' : null;
                    if (this.selectedTool === 'select' || this.brushMode === 'PAINT') {
                        this.handleCellClick(x, y, forcedTool);
                    }
                };
                cell.onmouseenter = () => {
                    if (!this.isPointerDown) return;
                    this._strokeCurrentCell = { x, y };
                    if (this.brushMode !== 'PAINT') return;
                    const forcedTool = this.isEraseStroke ? 'erase' : null;
                    this.handleCellClick(x, y, forcedTool);
                };

                // Player Marker (Center: 8,8)
                const center = Math.floor(this.gridSize / 2);
                if (x === center && y === center) {
                    let player = document.createElement('div');
                    player.innerText = '👤';
                    Object.assign(player.style, {
                        position: 'absolute', pointerEvents: 'none', fontSize: '12px',
                        filter: 'drop-shadow(0 0 5px white)', zIndex: '100'
                    });
                    cell.appendChild(player);
                }

                const obj = this.grid[y][x];
                if (obj) {
                    cell.style.background = '#333';
                    if (obj.x === x && obj.y === y) {
                        cell.innerText = GridAuthoringCatalog.getEmoji(obj.type, this.assets);
                        cell.style.transform = `rotate(${(obj.rot || 0) * 90}deg)`;
                        if (this.selectedObjectId !== null && obj.id === this.selectedObjectId) {
                            cell.style.border = '2px solid #ffd966';
                            cell.style.boxShadow = '0 0 0 2px rgba(255, 217, 102, 0.35) inset';
                        }

                        // Span Logic via CSS Grid
                        if (obj.w > 1 || obj.h > 1) {
                            cell.style.gridColumn = `${x + 1} / span ${obj.w}`;
                            cell.style.gridRow = `${y + 1} / span ${obj.h}`;
                            cell.style.border = '2px solid #00f3ff';
                            cell.style.fontSize = '20px'; // Larger emoji for Car
                            cell.style.zIndex = '10';
                        }
                    } else if (obj.w === 1 && obj.h === 1) {
                        cell.style.transform = `rotate(${(obj.rot || 0) * 90}deg)`;
                    } else {
                        cell.style.display = 'none';
                    }
                }

                this.gridEl.appendChild(cell);
            }
        }
    }

    // --- Sync & Persistence ---

    syncToGame() {
        if (!this.game) return;

        const props        = [];
        const processedIds = new Set();
        const factoryOpts  = {
            OFFSET_X:  this.OFFSET_X,
            OFFSET_Z:  this.OFFSET_Z,
            CELL_SIZE: this.CELL_SIZE,
            mode:      (this.game && this.game.activeContext) ? this.game.activeContext : 'WALKER'
        };

        for (let y = 0; y < this.gridSize; y++) {
            for (let x = 0; x < this.gridSize; x++) {
                const cell = this.grid[y][x];
                if (!cell || processedIds.has(cell.id)) continue;
                processedIds.add(cell.id);
                const prop = GridTilePropFactory.build(cell, this.assets, factoryOpts);
                if (prop) props.push(prop);
            }
        }

        if (this.game.updateMap) this.game.updateMap(props);
        else if (this.game.updateMapData) this.game.updateMapData(props);
        if (typeof MapService !== 'undefined') {
            MapService.save(factoryOpts.mode, props);
        }

        this.saveState();
        if (typeof this.onGridChanged === 'function') this.onGridChanged(props);
    }

    loadAssets() {
        if (typeof AssetRegistry === 'undefined') return;
        // Seed any missing default prefab assets (incl. new categorized models).
        if (AssetRegistry.ensureDefaults) {
            try { AssetRegistry.ensureDefaults(); } catch (e) { /* non-fatal */ }
        }
        const defs = AssetRegistry.getAll();
        this.assets = {};
        this.assetCatalog = defs.filter((def) => def && def.id && def.model);
        this.assetCatalog.forEach((def) => {
            this.assets[def.id] = def;
        });
        this.rebuildPalette();
    }

    saveState() {
        this._setLocal('antigravity_grid', JSON.stringify(this.grid));
    }

    loadState() {
        const raw = this._getLocal('antigravity_grid');
        if (raw) {
            try {
                const parsed = (typeof raw === 'string') ? JSON.parse(raw) : raw;
                const normalized = this._normalizeLoadedGrid(parsed);
                this.grid = normalized;
                this.renderGrid();
                this.syncToGame();
            } catch (e) {
                console.error("Grid load failed", e);
            }
        }
    }

    _normalizeLoadedGrid(parsed) {
        // Delegates to GridMigration — handles canonical check + legacy 16×16 → 8×8 migration.
        return GridMigration.normalize(parsed, this.gridSize);
    }

    beginStroke(erase = false, x = 0, y = 0) {
        this.isPointerDown = true;
        this.isEraseStroke = erase;
        this._strokeBefore = this._snapshotGrid();
        this._strokeStartCell = { x, y };
        this._strokeCurrentCell = { x, y };
    }

    endStroke() {
        if (!this.isPointerDown) return;
        this.isPointerDown = false;
        this.isEraseStroke = false;
        if (!this._strokeBefore) return;
        const forcedTool = this.isEraseStroke ? 'erase' : this.selectedTool;
        if (this.brushMode === 'RECT' && this._strokeStartCell && this._strokeCurrentCell) {
            GridAuthoringCatalog.applyRectStroke(this._strokeStartCell, this._strokeCurrentCell, this.gridSize, (x, y) => this.handleCellClick(x, y, forcedTool));
        } else if (this.brushMode === 'LINE' && this._strokeStartCell && this._strokeCurrentCell) {
            GridAuthoringCatalog.applyLineStroke(this._strokeStartCell, this._strokeCurrentCell, this.gridSize, (x, y) => this.handleCellClick(x, y, forcedTool));
        }
        const before = JSON.stringify(this._strokeBefore);
        const after = JSON.stringify(this.grid);
        if (before !== after) {
            this.syncToGame();
            this._pushHistory();
        }
        this._strokeBefore = null;
        this._strokeStartCell = null;
        this._strokeCurrentCell = null;
    }

    _snapshotGrid() {
        return JSON.parse(JSON.stringify(this.grid));
    }

    _pushHistory() {
        const snap = this._snapshotGrid();
        const current = this.history[this.historyIndex];
        if (current && JSON.stringify(current) === JSON.stringify(snap)) return;
        this.history = this.history.slice(0, this.historyIndex + 1);
        this.history.push(snap);
        if (this.history.length > this.maxHistory) {
            this.history.shift();
        }
        this.historyIndex = this.history.length - 1;
    }

    undo() {
        if (this.historyIndex <= 0) return;
        this.historyIndex -= 1;
        this.grid = this._snapshotFromHistory(this.historyIndex);
        this.selectedObjectId = null;
        this.renderGrid();
        this.syncToGame();
    }

    redo() {
        if (this.historyIndex >= this.history.length - 1) return;
        this.historyIndex += 1;
        this.grid = this._snapshotFromHistory(this.historyIndex);
        this.selectedObjectId = null;
        this.renderGrid();
        this.syncToGame();
    }

    _snapshotFromHistory(index) {
        const snap = this.history[index] || this._createEmptyGrid();
        return JSON.parse(JSON.stringify(snap));
    }

    _updateBrushButtons() {
        if (!this._brushButtons) return;
        const children = this._brushButtons.querySelectorAll('button[data-brush-size]');
        children.forEach((btn) => {
            const size = Number(btn.dataset.brushSize || '1');
            const active = size === this.brushSize;
            btn.style.background = active ? '#00f3ff' : '#333';
            btn.style.color = active ? '#000' : '#ddd';
            btn.style.borderColor = active ? '#00f3ff' : '#444';
        });
    }

    _updateBrushModeButtons() {
        if (!this._brushModeButtons) return;
        const children = this._brushModeButtons.querySelectorAll('button[data-brush-mode]');
        children.forEach((btn) => {
            const active = btn.dataset.brushMode === this.brushMode;
            btn.style.background = active ? '#8bffb5' : '#333';
            btn.style.color = active ? '#03150a' : '#ddd';
            btn.style.borderColor = active ? '#8bffb5' : '#444';
        });
    }

    rotateSelectedObject() {
        if (this.selectedObjectId === null) return;
        let target = null;
        for (let y = 0; y < this.gridSize && !target; y++) {
            for (let x = 0; x < this.gridSize && !target; x++) {
                const obj = this.grid[y][x];
                if (obj && obj.id === this.selectedObjectId) target = obj;
            }
        }
        if (!target) return;
        target.rot = ((target.rot || 0) + 1) % 4;
        this.renderGrid();
        this.syncToGame();
        this._pushHistory();
    }

    deleteSelectedObject() {
        if (this.selectedObjectId === null) return;
        let removed = false;
        for (let y = 0; y < this.gridSize; y++) {
            for (let x = 0; x < this.gridSize; x++) {
                const obj = this.grid[y][x];
                if (obj && obj.id === this.selectedObjectId) {
                    this.grid[y][x] = null;
                    removed = true;
                }
            }
        }
        if (!removed) return;
        this.selectedObjectId = null;
        this.renderGrid();
        this.syncToGame();
        this._pushHistory();
    }

    setSelectedCollisionType(type) {
        if (!['none', 'block', 'trigger'].includes(type)) return;
        if (this.selectedObjectId === null) return;
        let changed = false;
        for (let y = 0; y < this.gridSize; y++) {
            for (let x = 0; x < this.gridSize; x++) {
                const obj = this.grid[y][x];
                if (obj && obj.id === this.selectedObjectId) {
                    obj.collisionType = type;
                    changed = true;
                }
            }
        }
        if (!changed) return;
        this.renderGrid();
        this.syncToGame();
        this._pushHistory();
    }

    dispose() {
        this.endStroke();
        window.removeEventListener('keydown', this._handleKeyDown);
        window.removeEventListener('mouseup', this._handlePointerUp);
        if (this.container && this.container.parentNode) {
            this.container.parentNode.removeChild(this.container);
        }
    }
}

if (typeof window !== 'undefined') {
    window.GridEditor = GridEditor;
}
