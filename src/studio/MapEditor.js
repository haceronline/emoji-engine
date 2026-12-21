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

        // Load map last
        this.game.environment.loadMap();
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
        // --- LEFT PANEL ---
        this.leftPanel = document.createElement('div');
        this.leftPanel.id = 'map-left-panel';
        this.leftPanel.className = 'ag-shell-panel ag-module-side ag-module-side-left';
        Object.assign(this.leftPanel.style, { color: '#eee' });
        document.body.appendChild(this.leftPanel);

        let h1 = document.createElement('h3');
        h1.innerText = 'MAP AUTHORING';
        h1.className = 'ag-shell-header';
        this.leftPanel.appendChild(h1);

        let h2b = document.createElement('h3');
        h2b.innerText = '2D TOOLS';
        h2b.style.marginTop = '10px';
        h2b.className = 'ag-shell-header';
        this.leftPanel.appendChild(h2b);

        this.gridToolsHost = document.createElement('div');
        this.leftPanel.appendChild(this.gridToolsHost);

        // --- RIGHT PANEL ---
        this.rightPanel = document.createElement('div');
        this.rightPanel.id = 'map-right-panel';
        this.rightPanel.className = 'ag-shell-panel ag-module-side ag-module-side-right';
        Object.assign(this.rightPanel.style, { color: '#eee' });
        document.body.appendChild(this.rightPanel);

        // Mode Toggle Tabs
        const modeTabBar = document.createElement('div');
        Object.assign(modeTabBar.style, {
            display: 'flex', gap: '4px',
            marginBottom: '12px',
            borderBottom: '1px solid #333',
            paddingBottom: '10px'
        });

        this._modeTabLayout = document.createElement('button');
        this._modeTabLayout.innerText = '2D';
        this._modeTabLayout.className = 'std-btn std-btn-primary';
        Object.assign(this._modeTabLayout.style, { flex: '1', padding: '7px', fontWeight: 'bold' });
        this._modeTabLayout.onclick = () => this.setMode('LAYOUT');

        this._modeTabDynamics = document.createElement('button');
        this._modeTabDynamics.innerText = '3D';
        this._modeTabDynamics.className = 'std-btn';
        Object.assign(this._modeTabDynamics.style, { flex: '1', padding: '7px' });
        this._modeTabDynamics.onclick = () => this.setMode('DYNAMICS');

        modeTabBar.appendChild(this._modeTabLayout);
        modeTabBar.appendChild(this._modeTabDynamics);
        this.rightPanel.appendChild(modeTabBar);

        // --- LAYOUT SECTION (2D grid authoring) ---
        this.layoutSection = document.createElement('div');
        this.rightPanel.appendChild(this.layoutSection);

        this.levelStatusBox = document.createElement('div');
        Object.assign(this.levelStatusBox.style, {
            marginBottom: '10px', padding: '8px',
            border: '1px solid #3a4554', background: '#151b23',
            fontSize: '11px', lineHeight: '1.35', borderRadius: '4px'
        });
        this.layoutSection.appendChild(this.levelStatusBox);

        // --- PRESET MAPS ---
        this._presetsPanel = new MapPresetsPanel(this, this.layoutSection);

        // 3D Live indicator
        const liveIndicator = document.createElement('div');
        liveIndicator.innerHTML = `<span style="color:#4f4">● 3D LIVE</span> — paint tiles and preview updates instantly.`;
        Object.assign(liveIndicator.style, {
            fontSize: '11px', color: '#778', padding: '6px 8px',
            marginBottom: '8px', border: '1px solid #2a3a2a',
            background: '#0e1a0e', borderRadius: '4px'
        });
        this.layoutSection.appendChild(liveIndicator);

        // Grid actions host (Undo, Redo, Rotate, Delete, Collision, Create City, Clear)
        this.gridActionsHost = document.createElement('div');
        this.gridActionsHost.style.marginTop = '6px';
        this.layoutSection.appendChild(this.gridActionsHost);

        // --- DYNAMICS SECTION (3D preview + playtest) ---
        this.dynamicsSection = document.createElement('div');
        this.dynamicsSection.style.display = 'none';
        this.rightPanel.appendChild(this.dynamicsSection);

        let inspectorHead = document.createElement('h3');
        inspectorHead.innerText = 'INSPECTOR';
        inspectorHead.className = 'ag-shell-header';
        this.dynamicsSection.appendChild(inspectorHead);

        this.inspectorContent = document.createElement('div');
        this.dynamicsSection.appendChild(this.inspectorContent);

        const sep = document.createElement('div');
        Object.assign(sep.style, {
            borderTop: '1px solid #333', margin: '14px 0 10px'
        });
        this.dynamicsSection.appendChild(sep);

        this.collisionOverlayBtn = document.createElement('button');
        this.collisionOverlayBtn.innerText = 'SHOW COLLISIONS';
        Object.assign(this.collisionOverlayBtn.style, { width: '100%', padding: '8px', marginBottom: '6px' });
        this.collisionOverlayBtn.className = 'std-btn';
        this.collisionOverlayBtn.onclick = () => this.toggleCollisionOverlay();
        this.dynamicsSection.appendChild(this.collisionOverlayBtn);

        this.playtestBtn = document.createElement('button');
        this.playtestBtn.innerText = 'PLAYTEST';
        Object.assign(this.playtestBtn.style, { width: '100%', padding: '10px', marginBottom: '6px', fontWeight: 'bold' });
        this.playtestBtn.className = 'std-btn std-btn-primary';
        this.playtestBtn.onclick = () => this.playtestCurrentMap();
        this.dynamicsSection.appendChild(this.playtestBtn);

        let clearBtn = document.createElement('button');
        clearBtn.innerText = 'CLEAR MAP';
        Object.assign(clearBtn.style, {
            width: '100%', padding: '7px', marginTop: '4px',
            background: '#932', color: '#fff', cursor: 'pointer', borderRadius: '4px'
        });
        clearBtn.className = 'std-btn';
        clearBtn.onclick = () => {
            if (this.gridEditor) this.gridEditor.clearGrid();
            else this.clearMap();
        };
        this.dynamicsSection.appendChild(clearBtn);

        const cameraHint = document.createElement('div');
        cameraHint.innerHTML = `🖱 <strong>Drag</strong> to orbit &nbsp;·&nbsp; <strong>Scroll</strong> to zoom`;
        Object.assign(cameraHint.style, {
            marginTop: '8px', padding: '6px 8px', fontSize: '11px',
            color: '#667', border: '1px solid #222', borderRadius: '4px',
            background: '#0d0f14'
        });
        this.dynamicsSection.appendChild(cameraHint);

        const dynamicsHint = document.createElement('div');
        dynamicsHint.innerHTML = `✏ Switch to <strong style="color:#9ecbff">2D</strong> to add or paint tiles.`;
        Object.assign(dynamicsHint.style, { marginTop: '8px', display: 'block', fontSize: '11px', color: '#445' });
        this.dynamicsSection.appendChild(dynamicsHint);

        // Set initial mode (will be re-confirmed in bindGridEditor)
        this.editorMode = 'LAYOUT';
        this._updateModeTabs();
    }

    // Preset maps are handled by MapPresetsPanel (see src/studio/MapPresetsPanel.js).
    // applyPreset delegates to the panel instance for external callers (e.g. tests).
    applyPreset(preset) {
        if (this._presetsPanel) this._presetsPanel.applyPreset(preset);
    }

    _showToast(msg) {
        const t = document.createElement('div');
        t.innerText = msg;
        Object.assign(t.style, {
            position: 'fixed', bottom: '20px', right: '20px',
            background: '#1a2a3a', border: '1px solid #4af', color: '#fff',
            padding: '10px 16px', borderRadius: '4px',
            fontSize: '13px', zIndex: '9999',
            boxShadow: '0 2px 16px rgba(0,0,0,.6)'
        });
        document.body.appendChild(t);
        setTimeout(() => {
            t.style.transition = 'opacity .6s';
            t.style.opacity = '0';
            setTimeout(() => t.remove(), 700);
        }, 2200);
    }

    setMode(mode) {
        this.editorMode = mode;
        const isLayout = mode === 'LAYOUT';
        this.layoutSection.style.display = isLayout ? 'block' : 'none';
        this.dynamicsSection.style.display = isLayout ? 'none' : 'block';
        if (this.gridEditor) this.gridEditor.toggle(isLayout);
        this._updateModeTabs();
        if (!isLayout) {
            this._teleportCharacterToSpawn();
            this.refreshInspector();
            this.refreshPlaytestState();
        }
    }

    _teleportCharacterToSpawn() {
        if (!this.gridEditor || !this.game || !this.game.walker) return;
        const grid = this.gridEditor.grid;
        const gs = this.gridEditor.gridSize;
        const CS = this.gridEditor.CELL_SIZE;
        const OX = this.gridEditor.OFFSET_X;
        const OZ = this.gridEditor.OFFSET_Z;

        let spawnCell = null;
        outer: for (let y = 0; y < gs; y++) {
            for (let x = 0; x < gs; x++) {
                const cell = grid[y][x];
                if (cell && cell.type === 'spawn') { spawnCell = cell; break outer; }
            }
        }
        if (!spawnCell) return;

        const wx = OX + spawnCell.x * CS + CS / 2;
        const wz = OZ + spawnCell.y * CS + CS / 2;

        if (this.game.walker.playerPosition) {
            this.game.walker.playerPosition.x = wx;
            this.game.walker.playerPosition.z = wz;
        }
        if (this.game.camera) {
            this.game.camera.targetX = wx;
            this.game.camera.targetZ = wz;
        }
    }

    _updateModeTabs() {
        const isLayout = this.editorMode === 'LAYOUT';
        if (this._modeTabLayout) {
            this._modeTabLayout.className = isLayout ? 'std-btn std-btn-primary' : 'std-btn';
            this._modeTabLayout.style.fontWeight = isLayout ? 'bold' : 'normal';
        }
        if (this._modeTabDynamics) {
            this._modeTabDynamics.className = isLayout ? 'std-btn' : 'std-btn std-btn-primary';
            this._modeTabDynamics.style.fontWeight = isLayout ? 'normal' : 'bold';
        }
    }

    bindGridEditor(gridEditor) {
        this.gridEditor = gridEditor;
        if (gridEditor && gridEditor.mountControls) {
            gridEditor.mountControls(this.gridToolsHost, this.gridActionsHost);
        }
        if (gridEditor) {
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
        window.location.href = 'index.html';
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
            else if ((o.assetId || '') === '__floor__') summary.floor += 1;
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
            this.playtestBtn.style.opacity = ready ? '1' : '0.6';
            this.playtestBtn.title = ready ? 'Launch playtest.' : `Missing: ${reasons.join(', ')}`;
        }

        if (this.levelStatusBox) {
            const spawnOk = s.spawn >= 1;
            const objOk = s.objective >= 1;
            // Which mode's map is being edited — WALKER and DRIFT maps are
            // separate documents, but nothing on screen said which one you
            // were changing until now.
            const mode = (this.game && this.game.activeContext) ? this.game.activeContext : 'WALKER';
            const modeColor = mode === 'DRIFT' ? '#f97316' : '#5b7cfa';
            this.levelStatusBox.innerHTML =
                `<div style="display:flex;align-items:center;gap:6px;margin-bottom:5px">` +
                `<span style="font:700 9px/1 var(--ag-font-display,monospace);letter-spacing:.12em;` +
                `color:${modeColor};border:1px solid ${modeColor};border-radius:4px;padding:3px 6px;">` +
                `EDITING: ${mode} MAP</span>` +
                `</div>` +
                `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:4px">` +
                `<span style="color:${spawnOk ? '#5d5' : '#f66'}">${spawnOk ? '✓' : '✗'} Spawn</span>` +
                `<span style="color:${objOk ? '#5d5' : '#f66'}">${objOk ? '✓' : '✗'} Objective</span>` +
                `</div>` +
                `<div style="color:#446;font-size:10px">` +
                `Floor ${s.floor} · Wall ${s.wall} · Door ${s.interiorDoor}` +
                `</div>`;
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
            this.collisionOverlayBtn.innerText = next ? 'HIDE COLLISIONS' : 'SHOW COLLISIONS';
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
