// src/studio/GridEditor.js
// The drawing board of MAP: a map is 8×8 plots, and every plot opens into its
// own 8×8 tiles. Both levels use the same board, brushes and palette.
//
//   root    the 8×8 plots of the map
//   inside  { x, y } of the open plot, or null
//   grid    what the board shows now: `root`, or the things of the open plot
//   under   ground of each tile of the open plot (null: the plot's own)

class GridEditor {
    constructor(game) {
        this.game = game;
        this.gridSize = (typeof MapContracts !== 'undefined' && typeof MapContracts.getRootGridSize === 'function')
            ? MapContracts.getRootGridSize()
            : 8;
        this.grid = this.root = this._createEmptyGrid();
        this.inside = null;
        this.under = null;
        this.hover = null;
        this.map = null;                          // { id, name, mode, around }; an id of ours means nothing changed yet
        this.assets = {};
        this.assetCatalog = [];
        this.authoringCatalog = GridAuthoringCatalog.CATALOG;
        this.selectedTool = 'zone:park';
        this.selectedObjectId = null;
        this.isVisible = false;
        this.CELL_SIZE = MapZones.PLOT;
        this.OFFSET_X = -MapZones.HALF;
        this.OFFSET_Z = -MapZones.HALF;

        // Configuration
        this.currentRotation = 0; // 0, 1, 2, 3 (x90 deg)
        this.zoom = 1;                           // 1 the whole board, 2 a quarter of it, 4 four squares
        this.look = { x: 0, y: 0 };              // first square in view
        this._near = { x: 4, y: 4 };             // the last one touched: zooming goes there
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
            if (/INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName)) return;
            if (this.isVisible && e.key.toLowerCase() === 'r') {
                if (this.selectedTool === 'select' && this.selectedObjectId !== null) {
                    this.rotateSelectedObject();
                } else {
                    this.currentRotation = (this.currentRotation + 1) % 4;
                }
            }
            if (!this.isVisible) return;
            if (e.key === 'Escape' && this.inside) this.close();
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
        this._handleGame = () => { if (this.map && this.game.activeContext !== this.map.mode) this.loadState(); };
        window.addEventListener('antigravity-game-change', this._handleGame);

        this._injectCSS();
        this.initUI();
        this.loadAssets();
        this.loadState();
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
        // Where you are: the map, or one of its plots
        this.crumbs = document.createElement('div');
        this.crumbs.className = 'map-crumbs';
        this.container.appendChild(this.crumbs);

        const bar = document.createElement('div');
        bar.className = 'map-bar map-brushes';
        this._brushModeButtons = seg('brushMode', [['PAINT', 'Paint'], ['RECT', 'Rectangle'], ['LINE', 'Line'], ['OPEN', 'Go inside']], (id) => {
            this.brushMode = id;
            this._updateBrushModeButtons();
        });
        this._brushButtons = seg('zoom', [[1, '🔍 1×'], [2, '2×'], [4, '4×']], (zoom) => this.setZoom(zoom));
        bar.append(this._brushModeButtons, this._brushButtons);
        this.container.appendChild(bar);
        this._updateBrushButtons();
        this._updateBrushModeButtons();

        // Row 0 is −Z (far side of the 3D view), column 0 is −X (left).
        this.gridEl = document.createElement('div');
        this.gridEl.id = 'map-board';
        this.frame = document.createElement('div');
        this.frame.id = 'map-frame';
        this.frame.appendChild(this.gridEl);
        [['←', -1, 0, 'Left'], ['→', 1, 0, 'Right'], ['↑', 0, -1, 'Up'], ['↓', 0, 1, 'Down']].forEach(([icon, x, y, name]) => {
            const b = document.createElement('button');
            b.className = `map-pan ${name.toLowerCase()}`; b.textContent = icon; b.setAttribute('aria-label', name);
            b.onclick = () => this.pan(x, y);
            this.frame.appendChild(b);
        });
        let turned = 0;
        this.frame.addEventListener('wheel', (e) => {
            if (this.zoom === 1) return;
            e.preventDefault();
            if (e.timeStamp - turned < 140 || Math.hypot(e.deltaX, e.deltaY) < 4) return;
            turned = e.timeStamp;
            if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) this.pan(Math.sign(e.deltaX), 0); else this.pan(0, Math.sign(e.deltaY));
        }, { passive: false });
        this.container.appendChild(this.frame);
        this.gridEl.onmouseleave = () => { this.hover = null; };

        this.pan(0, 0);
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
        this.openBtn = btn(this.selectionBar, 'Open', '', () => { const c = this._selected(); if (c) this.open(c.x, c.y); });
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
        const cell = this._selected();
        this.selectionBar.style.display = cell ? '' : 'none';
        this.gridHint.style.display = cell ? 'none' : '';
        this.gridHint.innerText = this.selectedTool === 'select' ? 'Choose something to turn it, delete it or make it solid.'
            : this.inside ? 'Click or drag to place. Right-click erases.'
                : 'Click or drag to paint. ⤢ goes inside a square.';
        if (!cell) return;
        this.openBtn.style.display = !this.inside && cell.type !== 'wall' ? '' : 'none';
        this.collisionSelect.style.display = cell.sub || GridAuthoringCatalog.GROUNDS[cell.type] ? 'none' : '';
        this.collisionSelect.value = cell.collisionType || 'none';
    }

    _selected() {
        return this.selectedObjectId === null ? null : this.grid.flat().find((c) => c && c.id === this.selectedObjectId) || null;
    }

    updatePaletteUI(palette) {
        palette.querySelectorAll('.map-tool').forEach((btn) => btn.classList.toggle('active', btn.dataset.id === this.selectedTool));
        this._updateSelectionUI();
    }

    rebuildPalette() {
        if (!this.toolList) return;
        this.toolList.innerHTML = '';

        // Whole furnished plots, the quickest way to a map with life
        if (!this.inside) {
            this._addPaletteSection('Ready-made places');
            MapZones.ZONES.forEach((z) => this._addPaletteBtn(`zone:${z.id}`, z.emoji, z.name));
        }

        // --- STRUCTURE: hardcoded primitives ---
        this._addPaletteSection('Basics');
        this.authoringCatalog.forEach((tool) => {
            this._addPaletteBtn(tool.id, tool.icon, tool.name);
        });

        // --- ASSETS: models from AssetRegistry / MODEL studio ---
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
            hint.innerText = 'No models yet. Build some in MODEL.';
            this.toolList.appendChild(hint);
        }

        // Validate selected tool across both catalogs
        const inStructure = this.authoringCatalog.find((t) => t.id === this.selectedTool);
        const inAssets = this.assetCatalog && this.assetCatalog.find((a) => a.id === this.selectedTool);
        const inZones = !this.inside && String(this.selectedTool).startsWith('zone:');
        if (!inStructure && !inAssets && !inZones) this.selectedTool = this.inside ? 'Tree_1' : 'zone:park';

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
        btn.title = String(name).replace(/_1$/, '');
        btn.setAttribute('aria-label', btn.title);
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

    // --- Going in and out of a plot ---

    /** Open a plot: the board now shows its 8×8 tiles. */
    open(x, y) {
        this.endStroke();
        if (this.brushMode === 'OPEN') { this.brushMode = 'PAINT'; this._updateBrushModeButtons(); }
        if (this.inside) this.close(false);
        let cell = this.root[y][x];
        if (cell && cell.type === 'wall') { AGStage.toast(AGI18n.t('A wall fills the whole square. Erase it first.')); return false; }
        if (!cell) cell = this.root[y][x] = this._cell('grass', x, y);
        if (!GridAuthoringCatalog.GROUNDS[cell.type]) {            // one thing alone on the plot: it moves inside
            const sub = [];
            this._putInside(sub, cell.type, cell.rot, cell.collisionType);
            cell = this.root[y][x] = { ...this._cell(cell.ground || 'floor', x, y), sub };
        }
        this.inside = { x, y };
        this._unfold(cell);
        this._moved();
        return true;
    }

    /** Back to the whole map. */
    close(redraw = true) {
        if (!this.inside) return;
        this.endStroke();
        this._fold();
        this.inside = null;
        this.under = null;
        this.grid = this.root;
        if (redraw) this._moved();
    }

    _moved() {
        this.selectedObjectId = null;
        this.hover = null;
        this.rebuildPalette();
        this.renderGrid();
    }

    // The things of a plot, laid out on the board…
    _unfold(cell) {
        this.grid = this._createEmptyGrid();
        this.under = this._createEmptyGrid();
        const things = [];
        (cell.sub || []).forEach((s) => {
            if (!GridAuthoringCatalog.GROUNDS[s.type]) { things.push(s); return; }
            for (let j = s.y; j < Math.min(8, s.y + (s.h || 1)); j++) for (let i = s.x; i < Math.min(8, s.x + (s.w || 1)); i++) this.under[j][i] = s.type;
        });
        things.forEach((s) => {
            const o = { w: 1, h: 1, rot: 0, collisionType: GridAuthoringCatalog.defaultCollisionType(s.type), ...s, id: s.id || this._id() };
            this._each(o, (i, j) => { this.grid[j][i] = o; });
        });
    }

    // …and back into the plot.
    _fold() {
        if (!this.inside) return;
        const { x, y } = this.inside, cell = this.root[y][x], sub = [], seen = new Set();
        if (!cell) return;
        this.under.forEach((row, j) => row.forEach((g, i) => { if (g && g !== cell.type) sub.push({ type: g, x: i, y: j, w: 1, h: 1, rot: 0 }); }));
        this.grid.forEach((row) => row.forEach((o) => { if (o && !seen.has(o.id)) { seen.add(o.id); sub.push({ ...o }); } }));
        cell.sub = sub;
    }

    _each(o, fn) {
        for (let j = o.y; j < Math.min(this.gridSize, o.y + (o.h || 1)); j++) for (let i = o.x; i < Math.min(this.gridSize, o.x + (o.w || 1)); i++) fn(i, j);
    }

    _id() { return `obj_${Date.now()}_${Math.floor(Math.random() * 1000000)}`; }

    _cell(type, x, y) { return { type, id: this._id(), x, y, w: 1, h: 1, rot: 0, collisionType: GridAuthoringCatalog.defaultCollisionType(type) }; }

    // Adds a thing to the contents of a plot, wherever there is room for it.
    _putInside(sub, type, rot = 0, collisionType) {
        const [w, h] = this._span(type, rot), busy = (i, j) => sub.some((s) => (!GridAuthoringCatalog.GROUNDS[s.type] || s.type === 'water') && i >= s.x && i < s.x + (s.w || 1) && j >= s.y && j < s.y + (s.h || 1));
        const spots = [];
        for (let y = 0; y <= 8 - h; y++) for (let x = 0; x <= 8 - w; x++) {
            let ok = true;
            for (let j = 0; j < h && ok; j++) for (let i = 0; i < w; i++) if (busy(x + i, y + j)) { ok = false; break; }
            if (ok) spots.push([Math.hypot(x + w / 2 - 4, y + h / 2 - 4.5), x, y]);
        }
        if (!spots.length) return false;
        const [, x, y] = spots.sort((a, b) => a[0] - b[0])[0];
        sub.push({ type, id: this._id(), x, y, w, h, rot: rot || 0, collisionType: collisionType || GridAuthoringCatalog.defaultCollisionType(type) });
        return true;
    }

    /** Tiles a thing takes inside a plot. */
    _span(type, rot = 0) {
        if (!this.assets[type]) return [1, 1];
        const [w, h] = MapZones.tiles(type);
        return rot % 2 ? [h, w] : [w, h];
    }

    // --- Logic ---

    /** See the whole board (1), a quarter (2) or four squares (4), around the last one touched. */
    setZoom(zoom) {
        this.zoom = zoom;
        const n = this.gridSize / zoom;
        this.look = { x: Math.round(this._near.x + 0.5 - n / 2), y: Math.round(this._near.y + 0.5 - n / 2) };
        this.pan(0, 0);
        this._updateBrushButtons();
        this.renderGrid();
    }

    /** Move what is in view by some squares. */
    pan(x, y) {
        const n = this.gridSize / this.zoom, last = this.gridSize - n, to = (v) => Math.max(0, Math.min(last, v));
        this.look = { x: to(this.look.x + x), y: to(this.look.y + y) };
        if (x || y) this._near = { x: this.look.x + n / 2 - 0.5, y: this.look.y + n / 2 - 0.5 };
        this.gridEl.style.width = `${this.zoom * 100}%`;
        this.gridEl.style.transform = `translate(${-this.look.x / this.gridSize * 100}%, ${-this.look.y / this.gridSize * 100}%)`;
        const at = { left: this.look.x > 0, right: this.look.x < last, up: this.look.y > 0, down: this.look.y < last };
        this.frame.querySelectorAll('.map-pan').forEach((b) => { b.hidden = !at[b.classList[1]]; });
    }

    handleCellClick(x, y, forcedTool = null) {
        const tool = forcedTool || this.selectedTool;
        this._near = { x, y };
        if (tool === 'select') {
            const obj = this.grid[y][x];
            this.selectedObjectId = obj ? obj.id : null;
            this.renderGrid();
            return false;
        }
        const changed = this.inside ? this._paintTile(x, y, tool) : this._paintPlot(x, y, tool);
        if (changed) this.renderGrid();
        return changed;
    }

    _paintPlot(x, y, tool) {
        const { GROUNDS } = GridAuthoringCatalog, old = this.grid[y][x];
        const kept = old && old.sub ? old.sub.filter((s) => ['spawn', 'objective', 'collectible', 'npc'].includes(s.type)) : [];
        if (tool === 'erase') {
            if (old && old.sub && old.sub.length) { this.grid[y][x] = this._cell(old.type, x, y); return true; }    // first what is on it, then the ground
            return this.deleteObject(x, y, false);
        }
        if (tool.startsWith('zone:')) {
            const zone = tool.slice(5);
            if (old && old.zone === zone && this._fresh && this._fresh.has(`${x}_${y}`)) return false;                 // same stroke
            this._painted(x, y);
            const again = old && old.zone === zone ? (old.look || 0) + 1 : 0;                                           // click again for another version
            this._furnish(x, y, zone, again, old && !old.sub && !GROUNDS[old.type] && old.type !== 'wall' ? [old] : kept);
            return true;
        }
        if (GROUNDS[tool]) {
            if (old && !GROUNDS[old.type]) { if (old.type === 'wall' || old.ground === tool) return false; old.ground = tool; return true; }
            if (old && old.type === tool && !(old.sub || []).some((s) => !kept.includes(s))) return false;
            const cell = this._cell(tool, x, y);
            if (kept.length && tool !== 'water') { cell.sub = []; kept.forEach((s) => this._putInside(cell.sub, s.type, s.rot, s.collisionType)); }
            this.grid[y][x] = cell;
            return true;
        }
        if (tool === 'wall') {
            if (old && (old.type === 'wall' || kept.length || (!GROUNDS[old.type]))) return false;
            this.placeObject(x, y, 'wall', 1, 1, this.currentRotation, false);
            return true;
        }
        if (old && old.sub && old.sub.length) {                       // a furnished plot: it goes inside, where there is room
            if (tool === 'spawn') this._deleteByType('spawn');
            if (this._putInside(old.sub, tool, this.currentRotation)) return true;
            AGStage.toast(AGI18n.t('No room left here'));
            return false;
        }
        if (this.isColliding(x, y, 1, 1)) return false;
        this.placeObject(x, y, tool, 1, 1, this.currentRotation, false);
        return true;
    }

    _painted(x, y) { (this._fresh = this._fresh || new Set()).add(`${x}_${y}`); }

    // A ready-made plot, turned to face the street next to it.
    _furnish(x, y, zone, look = 0, keep = []) {
        const def = MapZones.get(zone), cell = this._cell(def.ground, x, y);
        const near = [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([a, b]) => (this.root[y + b] || [])[x + a]);
        let turn = near.findIndex((c) => c && c.type === 'road' && !c.zone);
        if (turn < 0) turn = Math.max(0, near.findIndex((c) => c && ['floor', 'wood', 'grass', 'sand'].includes(c.type) && !c.zone));
        cell.zone = zone;
        cell.look = look;
        cell.sub = MapZones.furnish(zone, Math.floor(MapZones.hash(x, y, 1) * 8) + look, def.solo ? Math.floor(look / 2) % 4 : turn);
        cell.sub.forEach((s) => { s.id = this._id(); });
        keep.forEach((s) => this._putInside(cell.sub, s.type, s.rot, s.collisionType));
        this.grid[y][x] = cell;
    }

    _paintTile(x, y, tool) {
        const { GROUNDS } = GridAuthoringCatalog, base = this.root[this.inside.y][this.inside.x].type;
        if (tool === 'erase') {
            if (this.grid[y][x]) return this.deleteObject(x, y, false);
            if (!this.under[y][x]) return false;
            this.under[y][x] = null;
            return true;
        }
        if (GROUNDS[tool]) {
            const next = tool === base ? null : tool;
            if (this.under[y][x] === next) return false;
            this.under[y][x] = next;
            return true;
        }
        const [w, h] = this._span(tool, this.currentRotation), px = Math.min(x, 8 - w), py = Math.min(y, 8 - h);
        if (this.isColliding(px, py, w, h)) return false;
        this.placeObject(px, py, tool, w, h, this.currentRotation, false);
        return true;
    }

    isColliding(tx, ty, w, h) {
        for (let y = ty; y < ty + h; y++) {
            for (let x = tx; x < tx + w; x++) {
                const cell = this.grid[y][x];
                if (cell && (this.inside || !GridAuthoringCatalog.GROUNDS[cell.type])) return true;
            }
        }
        return false;
    }

    placeObject(x, y, type, w, h, rot = 0, sync = true, ground = null, extra = null) {
        if (type === 'spawn') this._deleteByType('spawn');
        const under = this.grid[y][x];
        if (!this.inside && !GridAuthoringCatalog.GROUNDS[type] && under) ground = ground || (GridAuthoringCatalog.GROUNDS[under.type] ? under.type : under.ground);
        const obj = { ...this._cell(type, x, y), w, h, rot, ...extra };
        if (ground) obj.ground = ground;
        this._each(obj, (i, j) => { this.grid[j][i] = obj; });
        if (sync) this._commit();
    }

    // There is only one start, whatever level it is on.
    _deleteByType(type) {
        const clean = (grid) => grid.forEach((row) => row.forEach((o, x) => { if (o && o.type === type) row[x] = o.ground ? this._cell(o.ground, o.x, o.y) : null; }));
        clean(this.root);
        if (this.inside) clean(this.grid);
        this.root.forEach((row) => row.forEach((c) => { if (c && c.sub) c.sub = c.sub.filter((s) => s.type !== type); }));
    }

    deleteObject(x, y, sync = true) {
        const obj = this.grid[y][x];
        if (!obj) return false;
        this.grid.forEach((row, j) => row.forEach((o, i) => {
            if (o && o.id === obj.id) row[i] = !this.inside && obj.ground ? this._cell(obj.ground, i, j) : null;
        }));
        if (sync) this._commit();
        return true;
    }

    clearGrid() {
        if (this.inside) { this.grid = this._createEmptyGrid(); this.under = this._createEmptyGrid(); }
        else { this.grid = this.root = this._createEmptyGrid(); if (this.map && MyMaps.isMine(this.map.id)) MyMaps.save({ id: this.map.id, live: null }); }
        this._commit();
    }

    /** After any change: show it, build it, keep it. */
    _commit() {
        this._fold();
        this.renderGrid();
        this.syncToGame();
        this._pushHistory();
    }

    // Streets every few plots and a different place in each block. Always playable.
    generateCity() {
        const pick = (list) => list[Math.floor(Math.random() * list.length)];
        const streets = pick([[2, 5], [1, 4], [1, 5], [2, 6], [3, 6]]), avenues = pick([[2, 5], [1, 4], [1, 6], [3, 6]]);
        const road = [], blocks = [], cells = [];
        this.close(false);
        this.map = { id: null, name: AGI18n.t('My city'), mode: this.game.activeContext, around: 'city' };
        this.grid = this.root = this._createEmptyGrid();
        for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
            if (streets.includes(y) || avenues.includes(x)) { road.push([x, y]); this.root[y][x] = this._cell('road', x, y); } else blocks.push([x, y]);
        }
        blocks.forEach(([x, y]) => this._furnish(x, y, pick(['tower', 'tower', 'tower', 'homes', 'homes', 'shops', 'shops', 'park', 'park', 'plaza', 'market', 'parking'])));
        const put = (list, type) => { const [x, y] = pick(list), c = this.root[y][x]; c.sub = c.sub || []; this._putInside(c.sub, type); };
        const near = (n, far) => road.slice().sort((a, b) => (far ? 1 : -1) * ((a[0] + a[1]) - (b[0] + b[1]))).slice(0, n);
        put(near(2, false), 'spawn');
        put(near(2, true), 'objective');
        const spots = blocks.slice().sort(() => Math.random() - 0.5);
        spots.slice(0, 6).forEach((s) => put([s], 'collectible'));
        spots.slice(6, 10).forEach((s) => put([s], 'npc'));
        this._commit();
    }

    /** Show a map (ours, theirs, or any { cells }). Nothing is saved until it changes. */
    applyPreset(preset) {
        const mine = MyMaps.isMine(preset.id), ours = MapPresets.getById(preset.id);
        this.close(false);
        this.map = { id: mine || ours ? preset.id : null, name: preset.name || AGI18n.t('My map'), mode: preset.mode || this.game.activeContext, around: preset.around };
        this.grid = this.root = this._createEmptyGrid();
        this.selectedObjectId = null;
        MapPresets.toCells(preset).forEach(({ x, y, w, h, type, rot, ground, ...extra }) => {
            if (x + w > this.gridSize || y + h > this.gridSize) return;
            this.placeObject(x, y, type, w, h, rot, false, ground, extra);
        });
        this._borrowed = !!ours || mine;
        this.renderGrid();
        this.rebuildPalette();
        this.syncToGame();
        this._borrowed = false;
        this.history = [];
        this.historyIndex = -1;
        this._pushHistory();
        if (this.map.id) MapService.setActiveMapId(this.map.mode, this.map.id);
    }

    renderGrid() {
        document.body.classList.toggle('map-inside', !!this.inside);
        this.gridEl.innerHTML = '';
        this._updateSelectionUI();
        this._renderCrumbs();
        const { GROUNDS } = GridAuthoringCatalog, plot = this.inside && this.root[this.inside.y][this.inside.x];

        for (let y = 0; y < this.gridSize; y++) for (let x = 0; x < this.gridSize; x++) {
            const cell = document.createElement('div'), obj = this.grid[y][x];
            cell.className = 'map-cell';
            cell.style.gridArea = `${y + 1} / ${x + 1}`;
            cell.oncontextmenu = (e) => e.preventDefault();
            cell.onmousedown = (e) => {
                e.preventDefault();
                if (this.brushMode === 'OPEN' && !this.inside) { this.open(x, y); return; }
                if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
                this.beginStroke(e.button === 2, x, y);
                if (this.selectedTool === 'select' || this.brushMode === 'PAINT') this.handleCellClick(x, y, e.button === 2 ? 'erase' : null);
            };
            cell.onmouseenter = () => {
                this.hover = { x, y };
                if (!this.isPointerDown) return;
                this._strokeCurrentCell = { x, y };
                if (this.brushMode === 'PAINT') this.handleCellClick(x, y, this.isEraseStroke ? 'erase' : null);
            };
            if (this.inside) cell.style.background = this._cellColor(this.under[y][x] || plot.type);
            else if (obj) {
                cell.style.background = this._cellColor(GROUNDS[obj.type] || obj.type === 'wall' ? obj.type : obj.ground);
                if (obj.sub && obj.sub.length) cell.appendChild(this._thumb(obj));
            }
            if (!this.inside && !(obj && obj.type === 'wall')) {
                const go = document.createElement('button');
                go.className = 'map-open';
                go.textContent = '⤢';
                go.title = AGI18n.t('Go inside');
                go.setAttribute('aria-label', go.title);
                go.onmousedown = (e) => e.stopPropagation();
                go.onclick = () => this.open(x, y);
                cell.appendChild(go);
            }
            this.gridEl.appendChild(cell);
        }

        // Things on top, as large as the squares they take
        const seen = new Set();
        this.grid.forEach((row) => row.forEach((o) => {
            if (!o || seen.has(o.id)) return;
            seen.add(o.id);
            const chosen = this.selectedObjectId !== null && o.id === this.selectedObjectId, plain = GROUNDS[o.type] || (o.type === 'wall' && !this.inside);
            if (plain && !chosen) return;
            const el = document.createElement('div');
            el.className = `map-thing${chosen ? ' chosen' : ''}${o.type === 'wall' ? ' wall' : ''}`;
            el.style.gridArea = `${o.y + 1} / ${o.x + 1} / span ${o.h || 1} / span ${o.w || 1}`;
            if (!plain && o.type !== 'wall') {
                const icon = document.createElement('span');
                icon.textContent = GridAuthoringCatalog.getEmoji(o.type, this.assets);
                icon.style.fontSize = `${Math.min(110 * this.zoom, (6 + 20 * Math.min(o.w || 1, o.h || 1)) * this.zoom)}px`;
                el.appendChild(icon);
            }
            this.gridEl.appendChild(el);
        }));
    }

    // A plot seen from above, tile by tile.
    _thumb(cell) {
        const c = document.createElement('canvas'), u = this.zoom > 1 ? 40 : 16;
        c.width = c.height = u * 8;
        const g = c.getContext('2d'), { GROUNDS } = GridAuthoringCatalog;
        const marks = [];
        g.textAlign = 'center'; g.textBaseline = 'middle';
        cell.sub.forEach((s) => { if (GROUNDS[s.type]) { g.fillStyle = GROUNDS[s.type]; g.fillRect(s.x * u, s.y * u, (s.w || 1) * u, (s.h || 1) * u); } });
        cell.sub.forEach((s) => {
            if (GROUNDS[s.type]) return;
            if (['spawn', 'objective', 'collectible', 'npc'].includes(s.type)) { marks.push(s); return; }
            const w = (s.w || 1) * u, h = (s.h || 1) * u, x = s.x * u, y = s.y * u;
            if (s.type === 'wall') { g.fillStyle = '#dccfb6'; g.fillRect(x, y, w, h); return; }
            g.font = `${Math.max(15, Math.min(w, h) * 1.05)}px sans-serif`;
            g.fillText(GridAuthoringCatalog.getEmoji(s.type, this.assets), x + w / 2, y + h / 2 + 1);
        });
        marks.forEach((s) => {
            const r = u * 1.5, x = Math.max(r, Math.min(u * 8 - r, (s.x + 0.5) * u)), y = Math.max(r, Math.min(u * 8 - r, (s.y + 0.5) * u));
            g.fillStyle = '#0d0f14d0'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
            g.font = `${u * 1.9}px sans-serif`; g.fillText(GridAuthoringCatalog.getEmoji(s.type, this.assets), x, y + 2);
        });
        return c;
    }

    _renderCrumbs() {
        if (!this.crumbs) return;
        this.crumbs.innerHTML = '';
        const add = (tag, text, onclick, className = '') => {
            const el = document.createElement(tag);
            el.textContent = text;
            el.className = className;
            if (onclick) el.onclick = onclick;
            this.crumbs.appendChild(el);
            return el;
        };
        if (!this.inside) {
            const name = add('input', '');
            name.id = 'map-name';
            name.value = this.map ? AGI18n.t(this.map.name) : '';
            name.setAttribute('aria-label', AGI18n.t('Name of the map'));
            name.maxLength = 32;
            name.onchange = () => { if (this.map && name.value.trim()) { this.map.name = name.value.trim(); this.saveState(); this._told(); } };
            return;
        }
        const { x, y } = this.inside, zone = MapZones.get((this.root[y][x] || {}).zone);
        add('button', '←', () => this.close(), 'std-btn std-btn-quiet').setAttribute('aria-label', AGI18n.t('Back to the map'));
        add('button', 'Map', () => this.close(), 'map-up');
        add('span', '›');
        add('b', zone ? `${zone.emoji} ${AGI18n.t(zone.name)}` : AGI18n.t('Square'));
        const moves = document.createElement('div');
        [['←', -1, 0], ['↑', 0, -1], ['↓', 0, 1], ['→', 1, 0]].forEach(([label, a, b]) => {
            const btn = document.createElement('button'), to = (this.root[y + b] || [])[x + a];
            btn.textContent = label;
            btn.className = 'std-btn std-btn-quiet';
            btn.disabled = x + a < 0 || x + a > 7 || y + b < 0 || y + b > 7 || !!(to && to.type === 'wall');
            btn.onclick = () => this.open(x + a, y + b);
            moves.appendChild(btn);
        });
        this.crumbs.appendChild(moves);
    }

    _told() { if (typeof this.onMapChanged === 'function') this.onMapChanged(); }

    _cellColor(type) {
        if (type === 'wall') return '#dccfb6';
        return GridAuthoringCatalog.GROUNDS[type] || '#2b303a';
    }

    // --- Sync & Persistence ---

    syncToGame() {
        if (!this.game) return;
        const cells = [], seen = new Set(), mode = this.game.activeContext || 'WALKER';
        this.root.forEach((row) => row.forEach((c) => { if (c && !seen.has(c.id)) { seen.add(c.id); cells.push(c); } }));
        const kept = this.map && MyMaps.isMine(this.map.id) ? MyMaps.get(this.map.id) : null;          // what was changed inside the game stays
        const props = GridTilePropFactory.dress(GridTilePropFactory.buildAll(cells, this.assets, { OFFSET_X: this.OFFSET_X, OFFSET_Z: this.OFFSET_Z, mode, around: this.map && this.map.around }), kept && kept.live, this.assets);

        if (this.game.updateMap) this.game.updateMap(props);
        else if (this.game.updateMapData) this.game.updateMapData(props);
        if (!this._borrowed) {
            if (typeof MapService !== 'undefined') MapService.save(mode, props);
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

    /** Keep the map in the person's list. One of ours becomes a copy of theirs. */
    saveState() {
        if (!this.map) this.map = { id: null, name: AGI18n.t('My map'), mode: this.game.activeContext };
        const isNew = !MyMaps.isMine(this.map.id);
        const from = isNew && MapPresets.getById(this.map.id), rules = from ? { from: from.id, mood: from.mood, quest: from.quest, foes: from.foes || null } : {};
        this.map.id = MyMaps.save({ ...rules, ...this.map, id: isNew ? null : this.map.id, name: isNew ? AGI18n.t(this.map.name) : this.map.name, grid: this.root });
        if (isNew) this.map.name = MyMaps.get(this.map.id).name;
        MapService.setActiveMapId(this.map.mode, this.map.id);
        if (isNew) this._told();
    }

    /** The map being played, so that MAP opens where PLAY left off. */
    loadState() {
        const mode = (this.game && this.game.activeContext) || 'WALKER', old = mode === 'WALKER' ? MyMaps.importOld() : null;
        const map = MyMaps.find(old || MapService.activeMapId(mode)) || MapPresets.getByMode(mode)[0];
        try { this.applyPreset(map); } catch (e) { console.error('Grid load failed', e); }
        this._told();
    }

    beginStroke(erase = false, x = 0, y = 0) {
        this.isPointerDown = true;
        this.isEraseStroke = erase;
        this._strokeBefore = JSON.stringify(this._snapshotGrid());
        this._fresh = new Set();
        this._strokeStartCell = { x, y };
        this._strokeCurrentCell = { x, y };
    }

    endStroke() {
        if (!this.isPointerDown) return;
        this.isPointerDown = false;
        if (!this._strokeBefore) return;
        const tool = this.isEraseStroke ? 'erase' : this.selectedTool, from = this._strokeStartCell, to = this._strokeCurrentCell;
        this.isEraseStroke = false;
        if (tool !== 'select' && from && to && this.brushMode !== 'PAINT') {
            const draw = this.brushMode === 'RECT' ? GridAuthoringCatalog.applyRectStroke : GridAuthoringCatalog.applyLineStroke;
            draw(from, to, this.gridSize, (x, y) => this.handleCellClick(x, y, tool));
        }
        if (this._strokeBefore !== JSON.stringify(this._snapshotGrid())) { this._commit(); AGQuest.did('map'); }
        this._strokeBefore = this._strokeStartCell = this._strokeCurrentCell = this._fresh = null;
    }

    _snapshotGrid() {
        this._fold();
        return JSON.parse(JSON.stringify(this.root));
    }

    _pushHistory() {
        const snap = JSON.stringify(this._snapshotGrid());
        if (this.history[this.historyIndex] === snap) return;
        this.history = this.history.slice(0, this.historyIndex + 1);
        this.history.push(snap);
        if (this.history.length > this.maxHistory) this.history.shift();
        this.historyIndex = this.history.length - 1;
    }

    undo() { this._travel(-1); }

    redo() { this._travel(1); }

    _travel(step) {
        const to = this.historyIndex + step;
        if (to < 0 || to >= this.history.length) return;
        this.historyIndex = to;
        this.root = JSON.parse(this.history[to]);
        this.selectedObjectId = null;
        const cell = this.inside && this.root[this.inside.y][this.inside.x];
        if (cell && GridAuthoringCatalog.GROUNDS[cell.type]) this._unfold(cell);
        else { const was = this.inside; this.inside = null; this.under = null; this.grid = this.root; if (was) this.rebuildPalette(); }
        this.renderGrid();
        this.syncToGame();
    }

    _updateBrushButtons() {
        if (!this._brushButtons) return;
        this._brushButtons.querySelectorAll('button').forEach((b) => b.classList.toggle('active', Number(b.dataset.zoom) === this.zoom));
    }

    _updateBrushModeButtons() {
        if (!this._brushModeButtons) return;
        this._brushModeButtons.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.brushMode === this.brushMode));
    }

    rotateSelectedObject() {
        const o = this._selected();
        if (!o) return;
        if (o.sub) MapZones.quarter(o.sub);                         // the whole plot turns
        else if (!this.inside || o.w === o.h) o.rot = ((o.rot || 0) + 1) % 4;
        else {
            this._each(o, (i, j) => { this.grid[j][i] = null; });
            const x = Math.min(o.x, 8 - o.h), y = Math.min(o.y, 8 - o.w);
            if (!this.isColliding(x, y, o.h, o.w)) { [o.w, o.h] = [o.h, o.w]; o.x = x; o.y = y; o.rot = ((o.rot || 0) + 1) % 4; }
            else o.rot = ((o.rot || 0) + 2) % 4;                    // no room sideways: turn it round
            this._each(o, (i, j) => { this.grid[j][i] = o; });
        }
        this._commit();
    }

    deleteSelectedObject() {
        const o = this._selected();
        if (!o) return;
        this.selectedObjectId = null;
        if (this.inside) this.deleteObject(o.x, o.y, false); else this._paintPlot(o.x, o.y, 'erase');
        this._commit();
    }

    setSelectedCollisionType(type) {
        if (!['none', 'block', 'trigger'].includes(type)) return;
        const id = this.selectedObjectId;
        let changed = false;
        if (id !== null) this.grid.forEach((row) => row.forEach((o) => { if (o && o.id === id) { o.collisionType = type; changed = true; } }));
        if (changed) this._commit();
    }

    dispose() {
        this.endStroke();
        window.removeEventListener('keydown', this._handleKeyDown);
        window.removeEventListener('mouseup', this._handlePointerUp);
        window.removeEventListener('antigravity-game-change', this._handleGame);
        if (this.container && this.container.parentNode) {
            this.container.parentNode.removeChild(this.container);
        }
    }
}

if (typeof window !== 'undefined') {
    window.GridEditor = GridEditor;
}
