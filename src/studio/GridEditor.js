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
        this.container = document.createElement('div');
        this.container.id = 'map-grid-editor';
        this.container.className = 'ag-shell-panel';
        this.container.style.display = 'none';
        document.body.appendChild(this.container);

        const seg = (attribute, options, pick) => {
            const el = document.createElement('div');
            el.className = 'ag-seg';
            options.forEach(([id, label]) => {
                const btn = document.createElement('button');
                btn.innerText = label;
                btn.dataset[attribute] = String(id);
                btn.onclick = () => pick(id);
                el.appendChild(btn);
            });
            return el;
        };
        const bar = document.createElement('div');
        bar.className = 'map-bar';
        this._brushModeButtons = seg('brushMode', [['PAINT', 'Paint'], ['RECT', 'Rectangle'], ['LINE', 'Line']], (id) => {
            this.brushMode = id;
            this._updateBrushModeButtons();
        });
        this._brushButtons = seg('brushSize', [[1, '1'], [2, '2'], [4, '4']], (size) => {
            this.brushSize = size;
            this._updateBrushButtons();
        });
        bar.append(this._brushModeButtons, this._brushButtons);
        this.container.appendChild(bar);
        this._updateBrushButtons();
        this._updateBrushModeButtons();

        // Row 0 is −Z (far side of the 3D view), column 0 is −X (left).
        const gridWrap = document.createElement('div');
        gridWrap.style.cssText = 'width:100%;aspect-ratio:1;flex:none;';

        this.gridEl = document.createElement('div');
        Object.assign(this.gridEl.style, {
            display: 'grid',
            gridTemplateColumns: `repeat(${this.gridSize}, 1fr)`,
            gridTemplateRows: `repeat(${this.gridSize}, 1fr)`,
            gap: '3px', width: '100%', height: '100%'
        });
        gridWrap.appendChild(this.gridEl);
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
        parent.appendChild(this.toolList);
        this.rebuildPalette();
    }

    createActions(parent) {
        parent.innerHTML = '';
        const btn = (host, label, hint, onClick) => {
            const b = document.createElement('button');
            b.className = 'std-btn std-btn-quiet';
            b.innerText = label;
            if (hint) b.title = hint;
            b.onclick = onClick;
            host.appendChild(b);
            return b;
        };
        const row = document.createElement('div');
        row.className = 'map-bar';
        btn(row, 'Undo', 'Ctrl+Z', () => this.undo());
        btn(row, 'Redo', 'Shift+Ctrl+Z', () => this.redo());
        parent.appendChild(row);

        // Only useful with a tile selected
        this.selectionBar = document.createElement('div');
        this.selectionBar.className = 'map-bar';
        btn(this.selectionBar, 'Rotate', 'R', () => this.rotateSelectedObject());
        btn(this.selectionBar, 'Delete', '', () => this.deleteSelectedObject());
        this.collisionSelect = document.createElement('select');
        this.collisionSelect.className = 'ag-select';
        this.collisionSelect.innerHTML = '<option value="none">Pass through</option><option value="block">Solid</option><option value="trigger">Trigger</option>';
        this.collisionSelect.onchange = (e) => this.setSelectedCollisionType(e.target.value);
        this.selectionBar.appendChild(this.collisionSelect);
        parent.appendChild(this.selectionBar);

        this.gridHint = document.createElement('div');
        this.gridHint.className = 'ag-panel-note';
        parent.appendChild(this.gridHint);
        this._updateSelectionUI();
    }

    _updateSelectionUI() {
        if (!this.selectionBar) return;
        const cell = this.selectedObjectId === null ? null : this.grid.flat().find((c) => c && c.id === this.selectedObjectId);
        this.selectionBar.style.display = cell ? '' : 'none';
        this.gridHint.style.display = cell ? 'none' : '';
        this.gridHint.innerText = this.selectedTool === 'select'
            ? 'Choose a tile to rotate it, delete it or change its collision.'
            : 'Click or drag to paint. Right-click erases.';
        if (cell) this.collisionSelect.value = cell.collisionType || 'none';
    }

    updatePaletteUI(palette) {
        palette.querySelectorAll('.map-tool').forEach((btn) => btn.classList.toggle('active', btn.dataset.id === this.selectedTool));
        this._updateSelectionUI();
    }

    rebuildPalette() {
        if (!this.toolList) return;
        this.toolList.innerHTML = '';

        // --- STRUCTURE: hardcoded primitives ---
        this._addPaletteSection('Basics');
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
                    this._addPaletteSection(c.label);
                    items.forEach((asset) => this._addPaletteBtn(asset.id, asset.emoji || '📦', asset.name || asset.id));
                    delete buckets[c.id];
                });
                // Any uncategorized / custom-built models last.
                Object.keys(buckets).forEach((catId) => {
                    const items = buckets[catId];
                    if (!items || !items.length) return;
                    this._addPaletteSection('Your own');
                    items.forEach((asset) => this._addPaletteBtn(asset.id, asset.emoji || '📦', asset.name || asset.id));
                });
            } else {
                this._addPaletteSection('Models');
                this.assetCatalog.forEach((asset) => {
                    this._addPaletteBtn(asset.id, asset.emoji || '📦', asset.name || asset.id);
                });
            }
        } else {
            const hint = document.createElement('div');
            hint.className = 'ag-panel-note';
            hint.innerText = 'No models yet. Build some in MODELS.';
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
        header.className = 'map-section';
        header.innerText = label;
        this._paletteGroup = document.createElement('div');
        this._paletteGroup.className = 'map-tools';
        this.toolList.append(header, this._paletteGroup);
    }

    _addPaletteBtn(id, icon, name) {
        const btn = document.createElement('button');
        btn.className = 'map-tool';
        btn.innerHTML = `<span>${icon}</span>`;
        btn.append(String(name).replace(/_1$/, ''));
        btn.dataset.id = id;
        btn.onclick = () => {
            this.selectedTool = id;
            if (id !== 'select' && this.selectedObjectId !== null) { this.selectedObjectId = null; this.renderGrid(); }
            this.updatePaletteUI(this.toolList);
        };
        this._paletteGroup.appendChild(btn);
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
        // Painting ground goes under what is there; a thing goes on top of ground.
        if (GridAuthoringCatalog.GROUNDS[tool]) {
            for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) {
                const old = this.grid[yy][xx];
                if (old && !GridAuthoringCatalog.GROUNDS[old.type]) {
                    if (old.ground !== tool) { old.ground = tool; changed = true; }
                } else if (!old || old.type !== tool) {
                    this.placeObject(xx, yy, tool, 1, 1, 0, false);
                    changed = true;
                }
            }
            return changed;
        }
        if (this.isColliding(x, y, w, h)) return false; // Occupied

        this.placeObject(x, y, tool, w, h, this.currentRotation, false);
        return true;
    }

    isColliding(tx, ty, w, h) {
        for (let y = ty; y < ty + h; y++) {
            for (let x = tx; x < tx + w; x++) {
                const cell = this.grid[y][x];
                if (cell && !GridAuthoringCatalog.GROUNDS[cell.type]) return true;
            }
        }
        return false;
    }

    placeObject(x, y, type, w, h, rot = 0, sync = true, ground = null) {
        const id = `obj_${Date.now()}_${Math.floor(Math.random() * 1000000)}`;
        if (type === 'spawn') {
            this._deleteByType('spawn');
        }
        const under = this.grid[y][x];
        if (!GridAuthoringCatalog.GROUNDS[type] && under) ground = ground || (GridAuthoringCatalog.GROUNDS[under.type] ? under.type : under.ground);
        // Store Ref in all cells
        const obj = {
            type, id, x, y, w, h, rot,
            collisionType: GridAuthoringCatalog.defaultCollisionType(type)
        };
        if (ground) obj.ground = ground;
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
                    if (obj.ground) this.placeObject(ix, iy, obj.ground, 1, 1, 0, false);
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

    // Streets every few squares, buildings and life in between. Always playable.
    generateCity() {
        const pick = (list) => list[Math.floor(Math.random() * list.length)];
        const streets = pick([[2, 5], [1, 4], [1, 5], [2, 6], [3, 6]]), avenues = pick([[2, 5], [1, 4], [1, 6], [3, 6]]);
        const cells = [];
        const road = [];
        for (let y = 0; y < this.gridSize; y++) for (let x = 0; x < this.gridSize; x++) {
            if (streets.includes(y) || avenues.includes(x)) { road.push([x, y]); cells.push({ type: 'road', x, y }); continue; }
            const green = Math.random() < 0.35;
            const model = pick(green ? ['Tree', 'Tree', 'Bush', 'Birch', 'Bench', 'Flower', null] : ['Bldg', 'Bldg', 'Bldg', 'Kiosk', 'StreetLamp', 'Vending', 'Mailbox', null]);
            cells.push({ type: green ? 'grass' : 'floor', x, y });
            if (model) cells.push({ type: `${model}_1`, x, y, rot: avenues.includes(x + 1) ? 1 : avenues.includes(x - 1) ? 3 : streets.includes(y - 1) ? 2 : 0 });
        }
        const first = road.slice().sort((a, b) => (b[0] + b[1]) - (a[0] + a[1]))[0];
        // Nothing tall right behind the start, where the camera sits.
        cells.forEach((c) => { if (c.type === 'Bldg_1' && Math.abs(c.x - first[0]) <= 1 && c.y > first[1]) c.type = 'Bush_1'; });
        cells.push({ type: 'spawn', x: first[0], y: first[1] }, { type: 'objective', x: road[0][0], y: road[0][1] });
        [0.3, 0.5, 0.7].forEach((t) => { const [x, y] = road[Math.floor(road.length * t)]; cells.push({ type: 'collectible', x, y }); });
        this.applyPreset({ cells });
    }

    /** Replace the grid with a preset (or any { cells }). */
    applyPreset(preset) {
        this.grid = this._createEmptyGrid();
        this.selectedObjectId = null;
        MapPresets.toCells(preset).forEach((c) => {
            if (c.x + c.w <= this.gridSize && c.y + c.h <= this.gridSize) this.placeObject(c.x, c.y, c.type, c.w, c.h, c.rot, false, c.ground);
        });
        this.renderGrid();
        this.syncToGame();
        this._pushHistory();
    }

    renderGrid() {
        this.gridEl.innerHTML = '';
        this._selectedCell = null;
        this._updateSelectionUI();

        for (let y = 0; y < this.gridSize; y++) {
            for (let x = 0; x < this.gridSize; x++) {
                const cell = document.createElement('div');
                Object.assign(cell.style, {
                    background: 'var(--c-surface-2)', borderRadius: '6px', cursor: 'pointer', userSelect: 'none',
                    display: 'flex', justifyContent: 'center', alignItems: 'center', fontSize: '24px'
                });

                // Interaction
                cell.onmouseover = () => { cell.style.boxShadow = 'inset 0 0 0 2px var(--c-text-dim)'; };
                cell.onmouseout = () => { cell.style.boxShadow = this._selectedCell === cell ? 'inset 0 0 0 2px var(--c-accent)' : ''; };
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

                const obj = this.grid[y][x];
                if (obj) {
                    cell.style.background = this._cellColor(GridAuthoringCatalog.GROUNDS[obj.type] || obj.type === 'wall' ? obj.type : obj.ground);
                    if (obj.x === x && obj.y === y) {
                        // Floor and wall read as colour; everything else as its icon.
                        if (obj.type !== 'wall' && !GridAuthoringCatalog.GROUNDS[obj.type]) cell.innerText = GridAuthoringCatalog.getEmoji(obj.type, this.assets);
                        cell.style.transform = `rotate(${(obj.rot || 0) * 90}deg)`;
                        if (this.selectedObjectId !== null && obj.id === this.selectedObjectId) {
                            this._selectedCell = cell;
                            cell.style.boxShadow = 'inset 0 0 0 2px var(--c-accent)';
                        }

                        // Span Logic via CSS Grid
                        if (obj.w > 1 || obj.h > 1) {
                            cell.style.gridColumn = `${x + 1} / span ${obj.w}`;
                            cell.style.gridRow = `${y + 1} / span ${obj.h}`;
                            cell.style.fontSize = '40px';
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

    _cellColor(type) {
        if (type === 'wall') return '#dccfb6';
        return GridAuthoringCatalog.GROUNDS[type] || '#46536a';
    }

    // --- Sync & Persistence ---

    syncToGame() {
        if (!this.game) return;

        const cells        = [];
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
                cells.push(cell);
            }
        }
        const props = GridTilePropFactory.buildAll(cells, this.assets, factoryOpts);

        if (this.game.updateMap) this.game.updateMap(props);
        else if (this.game.updateMapData) this.game.updateMapData(props);
        if (!this._borrowed) {
            if (typeof MapService !== 'undefined') MapService.save(factoryOpts.mode, props);
            this.saveState();
        }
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
        } else if (typeof MapPresets !== 'undefined') {
            // First visit: open the map being played, never an empty square.
            const mode = (this.game && this.game.activeContext) || 'WALKER';
            const id = typeof MapService !== 'undefined' ? MapService.activeMapId(mode) : null;
            this._borrowed = true;   // not the user's until they change something
            this.applyPreset(MapPresets.getById(id) || MapPresets.getByMode(mode)[0]);
            this._borrowed = false;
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
        this._brushButtons.querySelectorAll('button').forEach((b) => b.classList.toggle('active', Number(b.dataset.brushSize) === this.brushSize));
    }

    _updateBrushModeButtons() {
        if (!this._brushModeButtons) return;
        this._brushModeButtons.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.brushMode === this.brushMode));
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
        const obj = this.grid.flat().find((c) => c && c.id === this.selectedObjectId);
        if (!obj) return;
        this.selectedObjectId = null;
        this.deleteObject(obj.x, obj.y);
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
