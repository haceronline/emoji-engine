// src/studio/MapEditor.js
// Handles Map Creation logic

class MapEditor {
    constructor(game) {
        this.game = game;
        this.assets = []; // Shared registry assets
        this.previewOnly = true; // 2D grid is authoritative for edits.
        this._lastObjectCount = -1;
        this._playtestReady = false;

        this.selectedObject = null;
        this.dragMode = null; // 'MOVE', 'NONE'

        // Settings
        this.snapGrid = 50;

        this._injectCSS();
        this.initUI();
        this.loadAssets();

        this.refreshObjectList();
        this.refreshInspector();
        this.refreshPlaytestState();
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
        const el = (tag, className, host) => {
            const node = document.createElement(tag);
            if (className) node.className = className;
            if (host) host.appendChild(node);
            return node;
        };
        const button = (label, className, onClick, host) => {
            const b = el('button', className, host);
            b.innerText = label;
            b.onclick = onClick;
            return b;
        };

        // Left: what you build with
        this.leftPanel = el('div', 'ag-shell-panel ag-module-side ag-module-side-left', document.body);
        this.leftPanel.id = 'map-left-panel';
        el('h3', 'ag-shell-header', this.leftPanel).innerText = 'Build with';
        this.gridToolsHost = el('div', '', this.leftPanel);

        // Over the 3D view: status, starting points, and the way into the game
        this.rightPanel = el('div', 'ag-shell-panel ag-module-side ag-module-side-right', document.body);
        this.rightPanel.id = 'map-right-panel';
        this.levelStatusBox = el('div', '', this.rightPanel);
        this.levelStatusBox.id = 'map-status';

        this._presetsPanel = new MapPresetsPanel(this, this.rightPanel);

        const tabs = el('div', 'ag-seg', this.rightPanel);
        this._modeTabLayout = button('Edit', '', () => this.setMode('LAYOUT'), tabs);
        this._modeTabDynamics = button('3D view', '', () => this.setMode('DYNAMICS'), tabs);
        this.collisionOverlayBtn = button('Collisions', 'std-btn std-btn-quiet', () => this.toggleCollisionOverlay(), this.rightPanel);
        this.playtestBtn = button('Play this map', 'std-btn std-btn-primary', () => this.playtestCurrentMap(), this.rightPanel);

        const hint = el('div', '', document.body);
        hint.id = 'map-canvas-hint';
        hint.innerText = 'Drag to turn · scroll to zoom';

        // Undo, redo and tile options sit under the grid (see bindGridEditor).
        this.gridActionsHost = el('div');
        this.inspectorContent = el('div');

        // Set initial mode (will be re-confirmed in bindGridEditor)
        this.editorMode = 'LAYOUT';
        this._updateModeTabs();
    }

    // Preset maps are handled by MapPresetsPanel (see src/studio/MapPresetsPanel.js).
    // applyPreset delegates to the panel instance for external callers (e.g. tests).
    applyPreset(preset) {
        if (this._presetsPanel) this._presetsPanel.applyPreset(preset);
    }

    _showToast(msg) { AGStage.toast(msg); }

    setMode(mode) {
        this.editorMode = mode;
        const isLayout = mode === 'LAYOUT';
        document.body.classList.toggle('map-3d', !isLayout);
        this.collisionOverlayBtn.style.display = isLayout ? 'none' : '';
        if (this.gridEditor) this.gridEditor.toggle(isLayout);
        this._updateModeTabs();
        if (!isLayout) {
            this._teleportCharacterToSpawn();
            this.refreshInspector();
            this.refreshPlaytestState();
        }
    }

    _teleportCharacterToSpawn() {
        const start = this.game.environment.getSpawnPoint();
        const at = this.game.walker && this.game.walker.playerPosition;
        if (start && at) { at.x = start.x; at.z = start.z; }
    }

    _updateModeTabs() {
        const isLayout = this.editorMode === 'LAYOUT';
        this._modeTabLayout.classList.toggle('active', isLayout);
        this._modeTabDynamics.classList.toggle('active', !isLayout);
    }

    bindGridEditor(gridEditor) {
        this.gridEditor = gridEditor;
        if (gridEditor && gridEditor.mountControls) {
            gridEditor.container.appendChild(this.gridActionsHost);
            gridEditor.mountControls(this.gridToolsHost, this.gridActionsHost);
        }
        if (gridEditor) {
            gridEditor.onMapChanged = () => { if (this._presetsPanel) this._presetsPanel.rebuild(); };
            gridEditor.onMapChanged();
            gridEditor.onGridChanged = () => {
                this.refreshObjectList();
                this.refreshInspector();
                this.refreshPlaytestState();
            };
        }
        // Start in LAYOUT mode (2D grid visible)
        this.setMode('LAYOUT');
    }

    loadAssets() {
        try {
            if (typeof AssetRegistry !== 'undefined') {
                AssetRegistry.ensureDefaults();         // first visit: nothing saved yet
                this.assets = AssetRegistry.getAll();
            } else {
                this.assets = [];
                console.warn("MapEditor: AssetRegistry unavailable.");
            }
            this.updateAssetSelect();
        } catch (e) {
            console.error(e);
        }
    }

    updateAssetSelect() {
        if (!this.assetSelect) return;
        this.assetSelect.innerHTML = '';
        if (this.assets.length === 0) {
            let opt = document.createElement('option');
            opt.innerText = "No Models (Go to MODELS)";
            this.assetSelect.appendChild(opt);
            return;
        }
        this.assets.forEach((asset, idx) => {
            let opt = document.createElement('option');
            opt.value = idx;
            const emoji = asset.emoji || '📦';
            const label = asset.name || asset.id || `Model ${idx}`;
            opt.innerText = `${emoji} ${label}`;
            this.assetSelect.appendChild(opt);
        });
    }

    addCurrentAsset() {
        if (this.previewOnly) return;
        if (this.assets.length === 0) return;
        let idx = this.assetSelect.value;
        let assetDef = this.assets[idx];
        if (assetDef) {
            this.instantiateObject(assetDef);
        }
    }

    instantiateObject(assetDef) {
        let instance = JSON.parse(JSON.stringify(assetDef.model));
        if (!instance) return;
        if (!instance.pos) instance.pos = { x: 0, y: 0, z: 0 };
        if (!instance.rot) instance.rot = { x: 0, y: 0, z: 0 };
        if (!instance.scale) instance.scale = { x: 1, y: 1, z: 1 };
        // Reset Transform relative to world
        instance.pos.x = 0;
        instance.pos.z = 0;
        instance.pos.y = 0;
        instance.rot.y = 0; // Reset rotation

        instance.mapId = 'Inst_' + Date.now() + Math.floor(Math.random() * 100);
        instance.assetId = assetDef.id;
        instance.emoji = assetDef.emoji || '📦';
        instance.displayName = assetDef.name || assetDef.id;

        this.game.environment.addObstacle(instance);
        this.selectObject(instance);
        this.saveMap();
        this.refreshObjectList();
    }

    selectObject(obj) {
        this.selectedObject = obj;
        this.refreshObjectList(); // To highlight
        this.refreshInspector();
    }

    refreshObjectList() {
        if (!this.objectList) return;
        this.objectList.innerHTML = '';
        let list = this.game.environment.obstacles;

        list.forEach(obj => {
            // Only show objects that look like user props (have mapId or are models)
            // Default boxes don't have mapId usually.

            let div = document.createElement('div');
            div.className = 'ag-map-list-item';
            div.style.padding = '5px';
            div.style.cursor = 'pointer';

            let emoji = obj.emoji || '📦';
            let name = obj.displayName || obj.id || obj.type || 'Object';
            div.innerText = `${emoji} ${name}`;

            if (this.selectedObject === obj) {
                div.style.background = '#444';
                div.style.color = '#4af';
            } else {
                div.style.color = '#aaa';
            }

            div.onclick = () => this.selectObject(obj);
            this.objectList.appendChild(div);
        });
    }

    refreshInspector() {
        this.inspectorContent.innerHTML = '';
        if (!this.selectedObject) {
            this.inspectorContent.innerText = 'No object selected.';
            this.inspectorContent.style.color = '#666';
            return;
        }

        let obj = this.selectedObject;

        const createRow = (label, val, step, onChange) => {
            let row = document.createElement('div');
            row.style.marginBottom = '5px';
            row.style.display = 'flex';
            row.style.justifyContent = 'space-between';
            row.style.alignItems = 'center';

            let lbl = document.createElement('label');
            lbl.innerText = label;
            row.appendChild(lbl);

            let inp = document.createElement('input');
            inp.type = 'number';
            inp.value = val;
            inp.step = step;
            inp.style.width = '60px';
            inp.className = 'input-box';

            inp.onchange = () => onChange(parseFloat(inp.value));
            if (this.previewOnly) inp.disabled = true;

            row.appendChild(inp);
            this.inspectorContent.appendChild(row);
        };

        createRow('Pos X', obj.pos.x, 10, (v) => { obj.pos.x = v; this.saveMap(); });
        createRow('Pos Z', obj.pos.z, 10, (v) => { obj.pos.z = v; this.saveMap(); });
        createRow('Pos Y', obj.pos.y, 10, (v) => { obj.pos.y = v; this.saveMap(); }); // Usually 0
        createRow('Rot Y', obj.rot ? obj.rot.y : 0, 0.1, (v) => {
            if (!obj.rot) obj.rot = { x: 0, y: 0, z: 0 };
            obj.rot.y = v;
            this.saveMap();
        });

        if (this.previewOnly) {
            const info = document.createElement('div');
            info.innerText = 'Transform changes are disabled here. Use 2D GRID editor.';
            info.style.marginTop = '10px';
            info.style.fontSize = '11px';
            info.style.color = '#8ab';
            this.inspectorContent.appendChild(info);
        } else {
            let delBtn = document.createElement('button');
            delBtn.innerText = 'DELETE OBJECT';
            delBtn.style.marginTop = '10px';
            delBtn.style.width = '100%';
            delBtn.style.background = '#d33';
            delBtn.style.color = '#fff';
            delBtn.style.border = 'none';
            delBtn.style.padding = '8px';
            delBtn.style.cursor = 'pointer';
            delBtn.onclick = () => this.deleteSelected();
            this.inspectorContent.appendChild(delBtn);
        }
    }

    deleteSelected() {
        if (this.previewOnly) return;
        if (this.selectedObject) {
            this.game.environment.removeObstacle(this.selectedObject);
            this.selectedObject = null;
            this.saveMap();
            this.refreshObjectList();
            this.refreshInspector();
        }
    }

    clearMap() {
        if (this.previewOnly) return;
        if (confirm('Clear entire map?')) {
            this.game.environment.clear();
            this.saveMap();
            this.refreshObjectList();
            this.selectedObject = null;
            this.refreshInspector();
        }
    }

    saveMap() {
        if (this.game && this.game.updateMapData) {
            this.game.updateMapData(this.game.environment.obstacles, this.game.activeContext || 'WALKER');
        } else if (this.game && this.game.environment && this.game.environment.saveMap) {
            this.game.environment.saveMap();
        }
    }

    playtestCurrentMap() {
        this.refreshPlaytestState();
        if (!this._playtestReady) return;
        const mode = (this.game && this.game.activeContext) ? this.game.activeContext : 'WALKER';
        const snapshot = (this.game && this.game.environment && Array.isArray(this.game.environment.obstacles))
            ? this.game.environment.obstacles
            : [];
        if (typeof MapService !== 'undefined' && typeof MapService.freezePlaytestSnapshot === 'function') {
            MapService.freezePlaytestSnapshot(mode, snapshot);
            console.log(`[MapEditor] Playtest snapshot frozen for ${mode}. Objects: ${snapshot.length}`);
        }
        AGSeam.go('index.html');
    }

    summarizeLevel() {
        const summary = { floor: 0, wall: 0, spawn: 0, objective: 0, interiorDoor: 0, total: 0 };
        if (!this.game || !this.game.environment || !Array.isArray(this.game.environment.obstacles)) return summary;
        const list = this.game.environment.obstacles;
        summary.total = list.length;
        for (let i = 0; i < list.length; i++) {
            const o = list[i] || {};
            if (o.type === 'Spawn') summary.spawn += 1;
            else if (o.type === 'Objective') summary.objective += 1;
            else if (o.type === 'InteriorDoor') summary.interiorDoor += 1;
            else if (o.assetId === '__ground__') summary.floor += 1;
            else if ((o.assetId || '') === '__wall__') summary.wall += 1;
        }
        return summary;
    }

    refreshPlaytestState() {
        const s = this.summarizeLevel();
        const reasons = [];
        if (s.spawn < 1) reasons.push('Spawn');
        if (s.objective < 1) reasons.push('Objective');
        const ready = reasons.length === 0;
        this._playtestReady = ready;

        if (this.playtestBtn) {
            this.playtestBtn.disabled = !ready;
        }
        if (this.levelStatusBox) {
            this.levelStatusBox.innerText = ready ? 'Ready to play'
                : reasons.length > 1 ? 'Add a start and a goal to play'
                    : reasons[0] === 'Spawn' ? 'Add a start to play' : 'Add a goal to play';
        }
        window.__agLastMapValidation = { ready, reasons, summary: s };
    }

    toggleCollisionOverlay() {
        let next = false;
        if (this.game && this.game.currentGame && this.game.currentGame.environment && this.game.currentGame.environment.toggleCollisionDebug) {
            next = this.game.currentGame.environment.toggleCollisionDebug();
        }
        if (this.game && this.game.walker && this.game.walker.environment) {
            this.game.walker.environment.showCollisionDebug = next;
        }
        if (this.game && this.game.drift && this.game.drift.environment) {
            this.game.drift.environment.showCollisionDebug = next;
        }
        if (this.collisionOverlayBtn) {
            this.collisionOverlayBtn.classList.toggle('std-btn-quiet', !next);
        }
    }

    update() {
        const currentCount = (this.game && this.game.environment && this.game.environment.obstacles)
            ? this.game.environment.obstacles.length
            : 0;
        if (currentCount !== this._lastObjectCount) {
            this._lastObjectCount = currentCount;
            this.refreshObjectList();
            this.refreshInspector();
            this.refreshPlaytestState();
        }

        if (this.previewOnly) return;
        // Input Logic
        // Key checking moved to global key events or p5 hooks
        if (this.game.input.keys['KeyR'] && !this.rPressed) {
            this.rPressed = true;
            if (this.selectedObject) {
                if (!this.selectedObject.rot) this.selectedObject.rot = { x: 0, y: 0, z: 0 };
                this.selectedObject.rot.y += Math.PI / 2;
                this.refreshInspector();
                this.saveMap();
            }
        }
        if (!this.game.input.keys['KeyR']) this.rPressed = false;

        if (this.game.input.keys['Backspace'] || this.game.input.keys['Delete']) {
            if (this.selectedObject && !this.delPressed) {
                this.deleteSelected();
                this.delPressed = true;
            }
        } else {
            this.delPressed = false;
        }
    }

    draw() {
        // The square under the mouse and the open plot, marked on the ground
        const g = this.gridEditor, plot = MapZones.PLOT, tile = MapZones.TILE;
        const frame = (x, z, size, color, line) => {
            push(); noStroke(); fill(color); emissiveMaterial(color); translate(x + size / 2, -5, z + size / 2);
            [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(([a, b]) => { push(); translate(a * size / 2, 0, b * size / 2); box(a ? line : size + line, 10, a ? size + line : line); pop(); });
            pop();
        };
        if (g && g.isVisible) {
            const ox = g.OFFSET_X, oz = g.OFFSET_Z, i = g.inside, h = g.hover;
            if (i) frame(ox + i.x * plot, oz + i.y * plot, plot, '#5b7cfa', 12);
            if (h) frame(ox + (i ? i.x * plot + h.x * tile : h.x * plot), oz + (i ? i.y * plot + h.y * tile : h.y * plot), i ? tile : plot, '#ffd24a', i ? 6 : 22);
        }
        if (this.selectedObject) {
            let pos = this.selectedObject.pos;
            push();
            translate(pos.x, pos.y + 1, pos.z);
            noFill();
            stroke(0, 255, 0);
            strokeWeight(3);
            ellipse(0, 0, 150, 150);
            pop();
        }
    }

    handleMousePressed() {
        if (this.previewOnly) return;
        // Simple Screen Space Selection
        let bestDist = 100;
        let bestObj = null;

        for (let obj of this.game.environment.obstacles) {
            let screenPos = this.worldToScreen(obj.pos.x, obj.pos.y, obj.pos.z);
            // Check if on screen
            if (screenPos.x > 0 && screenPos.x < width && screenPos.y > 0 && screenPos.y < height) {
                let d = dist(winMouseX, winMouseY, screenPos.x, screenPos.y);
                if (d < bestDist) {
                    bestDist = d;
                    bestObj = obj;
                }
            }
        }

        if (bestObj) {
            this.selectObject(bestObj);
            this.dragMode = 'MOVE';
        } else {
            this.dragMode = null;
        }
    }

    handleMouseDragged() {
        if (this.previewOnly) return;
        if (this.selectedObject && this.dragMode === 'MOVE') {
            // Move relative to camera logic
            // Assuming Top Down or High Angle
            let scaleFactor = 2.0;

            // Adjust for camera rotation
            let theta = this.game.camera.theta;
            let dx = movedX * scaleFactor;
            let dy = movedY * scaleFactor;

            // Rotate delta
            let wx = dx * cos(theta) - dy * sin(theta);
            let wz = dx * sin(theta) + dy * cos(theta);

            this.selectedObject.pos.x += wx;
            this.selectedObject.pos.z += wz;

            // Snap
            if (this.snapGrid > 0) {
                this.selectedObject.pos.x = Math.round(this.selectedObject.pos.x / this.snapGrid) * this.snapGrid;
                this.selectedObject.pos.z = Math.round(this.selectedObject.pos.z / this.snapGrid) * this.snapGrid;
            }

            this.refreshInspector();
            this.saveMap();
        }
    }

    handleMouseReleased() {
        this.dragMode = null;
    }

    worldToScreen(x, y, z) {
        let screenPos;
        if (typeof window !== 'undefined' && typeof window.antigravityProjectToScreen === 'function') {
            screenPos = window.antigravityProjectToScreen(x, y, z);
        } else {
            screenPos = createVector(Infinity, Infinity, Infinity);
        }
        return createVector(screenPos.x + width / 2, screenPos.y + height / 2, 0);
    }
}
