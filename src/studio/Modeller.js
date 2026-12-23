// src/studio/Modeller.js

class Modeller {
    constructor(game) {
        this.game = game;

        // State
        this.objects = []; // Array of { id, type, pos, rot, scale, color, visible, wireframe, params }
        this.selection = null; // ID of selected object

        // Counter for unique names
        this.counters = this._freshCounters();

        this.groundColor = '#222222';
        this.toolMode = 'SELECT';
        this.dragState = {
            active: false,
            axis: null,
            startMouseX: 0,
            startMouseY: 0,
            startPos: null,
            startRot: null,
            startScale: null
        };
        this.raycaster = new Raycaster(game.camera);
        this.gizmo = new Gizmo();

        // Snap
        this.snapEnabled = false;
        this.snapStep = 10;

        // Keyboard bindings (attached on first draw/init)
        this._keyHandler = null;
        this._boundHandleKey = this._handleKeyDown.bind(this);

        // UI Overlay
        this.overlay = new ModellerOverlay(this);
    }

    _freshCounters() {
        const base = {
            Cube: 0, Sphere: 0, Plane: 0, Cylinder: 0, Ellipsoid: 0, Torus: 0, Group: 0
        };
        // Seed a counter for every prefab type so _nextName works for all.
        if (typeof PrefabLibrary !== 'undefined' && PrefabLibrary.types) {
            PrefabLibrary.types().forEach((t) => { base[t] = 0; });
        }
        return base;
    }

    _getLocal(key) {
        if (typeof AGStorage !== 'undefined') return AGStorage.getLocal(key, [key]);
        const raw = localStorage.getItem(key);
        return raw;
    }

    _setLocal(key, value) {
        if (typeof AGStorage !== 'undefined') {
            AGStorage.setLocal(key, value, { legacyKeys: [key] });
            return;
        }
        localStorage.setItem(key, value);
    }

    _removeLocal(key) {
        if (typeof AGStorage !== 'undefined') {
            AGStorage.removeLocal(key, { legacyKeys: [key] });
            return;
        }
        localStorage.removeItem(key);
    }

    _toAssetDefinitions() {
        if (typeof DataModel === 'undefined') return [];
        return this.objects.map((obj) => DataModel.createAssetDefinition({
            id: obj.id,
            name: obj.id,
            emoji: obj.emoji || '📦',
            model: obj,
            tags: obj.tags || []
        }));
    }

    _syncAssetRegistry() {
        if (typeof AssetRegistry === 'undefined') return;
        AssetRegistry.syncFromModelObjects(this.objects);
    }

    _assertAssetContracts() {
        if (typeof AGContracts === 'undefined') return;
        const defs = this._toAssetDefinitions();
        defs.forEach((asset) => AGContracts.assertAssetDefinition(asset, 'Modeller.saveSceneAs'));
    }

    _defaultEmojiForType(type, id) {
        if (type !== 'Group') return '';
        // PrefabLibrary.META is the single source of truth for emoji + category.
        if (typeof PrefabLibrary !== 'undefined' && id) {
            const base = String(id).split('_')[0];
            if (PrefabLibrary.META && PrefabLibrary.META[base]) {
                return PrefabLibrary.META[base].emoji;
            }
        }
        return '🧩';
    }

    // Category tag for an asset, derived from its id prefix (e.g. 'Tree_1').
    // Stored on the object's tags as 'cat:<id>' so palettes can group assets.
    _categoryTagForId(id) {
        if (typeof PrefabLibrary !== 'undefined' && PrefabLibrary.categoryForId) {
            return 'cat:' + PrefabLibrary.categoryForId(id);
        }
        return 'cat:props';
    }

    _nextName(base) {
        this.counters[base] = (this.counters[base] || 0) + 1;
        return `${base}_${this.counters[base]}`;
    }

    _getFirstObjectId(list = this.objects) {
        if (!Array.isArray(list) || list.length === 0) return null;
        return list[0].id || null;
    }

    _getHumanScale() {
        if (typeof CONFIG !== 'undefined' && CONFIG.anatomy) {
            const a = CONFIG.anatomy;
            const h = (a.thighLength || 80) + (a.shinLength || 90) + (a.bellyHeight || 50) + (a.chestHeight || 50) + (a.neckHeight || 30) + ((a.headRadius || 30) * 2);
            return Math.max(0.7, Math.min(1.6, h / 340));
        }
        return 1;
    }

    // Ready-made models are refreshed once per library version. What the user
    // edited is kept as it is, and what they deleted does not come back.
    _ensureDefaultPresets() {
        if (typeof PrefabLibrary === 'undefined') return;
        const KEY = 'modeller_library_version';
        const fresh = !this.objects.length;
        if (!fresh && Number(this._getLocal(KEY)) === PrefabLibrary.VERSION) return;
        PrefabLibrary.types().forEach((type) => {
            const at = this.objects.findIndex((o) => o && o.id === `${type}_1`);
            if (at >= 0 && !PrefabLibrary.isUntouched(this.objects[at])) return;
            if (at >= 0) this.objects.splice(at, 1);
            const counter = this.counters[type] || 0;
            this.counters[type] = 0;
            PrefabLibrary.spawn(type, this, true);
            this.counters[type] = Math.max(1, counter);
        });
        this.selection = this._getFirstObjectId();
        this._setLocal(KEY, PrefabLibrary.VERSION);
        this._syncAssetRegistry();
        this.overlay.refreshList();
        this.overlay.refreshInspector();
    }

    // --- Actions ---

    addGroup() {
        let name = this._nextName('Group');

        let newObj = {
            id: name,
            type: 'Group',
            pos: createVector(0, 0, 0),
            rot: createVector(0, 0, 0),
            scale: createVector(1, 1, 1),
            emoji: this._defaultEmojiForType('Group', name),
            color: '#ffffff',
            visible: true,
            wireframe: false,
            children: []
        };

        this.objects.push(newObj);

        // Force select AND refresh
        this.selectObject(name);
        this.overlay.refreshList();
        this._syncAssetRegistry();
    }

    addPrimitive(type) {
        let name = this._nextName(type);

        let newObj = {
            id: name,
            type: type,
            pos: createVector(0, 0, 0),
            rot: createVector(0, 0, 0),
            scale: createVector(1, 1, 1),
            color: '#ffffff',
            visible: true,
            wireframe: false,
            children: [],
            params: { detailX: 16, detailY: 16 }
        };

        // Random bright color - REMOVED per user request
        // newObj.color = "#ffffff";

        newObj.pos.x = (Math.random() - 0.5) * 200;
        newObj.pos.z = (Math.random() - 0.5) * 200;
        this.objects.push(newObj);

        this.selectObject(name);
        this.overlay.refreshList();
        this._syncAssetRegistry();
    }

    deleteObject(id) {
        // Recursive delete
        const deleteFromList = (list) => {
            for (let i = 0; i < list.length; i++) {
                if (list[i].id === id) {
                    list.splice(i, 1);
                    return true;
                }
                if (list[i].children && list[i].children.length > 0) {
                    if (deleteFromList(list[i].children)) return true;
                }
            }
            return false;
        };

        if (deleteFromList(this.objects)) {
            if (this.selection === id) {
                this.selection = this._getFirstObjectId();
                this.overlay.refreshInspector();
            }
            this.overlay.refreshList();
            this._syncAssetRegistry();
        }
    }

    clearScene() {
        this.objects    = [];
        this.selection  = null;
        this.counters   = this._freshCounters();
        this._seedDefaults();
    }

    selectObject(id) {
        if (!id && this.objects.length > 0) {
            this.selection = this._getFirstObjectId();
        } else if (id && !this._findObjectById(id) && this.objects.length > 0) {
            this.selection = this._getFirstObjectId();
        } else {
            this.selection = id;
        }
        this.overlay.refreshList(); // To update active state
        this.overlay.refreshInspector();
    }

    updateObject(id, prop, value) {
        let obj = this._findObjectById(id);
        if (!obj) return;

        // prop examples: 'pos.x', 'visible', 'params.detailX'
        let parts = prop.split('.');

        if (parts.length === 1) {
            // Direct property (visible, color, wireframe, id)
            obj[parts[0]] = value;
            if (parts[0] === 'id') {
                // If renaming, we need to update selection reference if it was selected
                if (this.selection === id) this.selection = value;
                this.overlay.refreshList(); // Refresh name in list
            }
            if (parts[0] === 'id' || parts[0] === 'emoji' || parts[0] === 'tags') {
                this._syncAssetRegistry();
            }
        } else if (parts.length === 2 && obj[parts[0]]) {
            // Nested (pos.x, params.detail)
            obj[parts[0]][parts[1]] = value;
        }
    }

    setToolMode(mode) {
        const allowed = ['SELECT', 'MOVE', 'ROTATE', 'SCALE', 'PAINT'];
        if (!allowed.includes(mode)) return;
        this.toolMode = mode;
        this.dragState.active = false;
        this.dragState.axis = null;
        this.gizmo.selectedAxis = null;
        this.overlay.refreshToolMode();
    }

    toggleSnap() {
        this.snapEnabled = !this.snapEnabled;
        this.overlay.refreshSnapUI();
    }

    setSnapStep(step) {
        this.snapStep = step;
    }

    _snap(val) {
        if (!this.snapEnabled || !this.snapStep) return val;
        return Math.round(val / this.snapStep) * this.snapStep;
    }

    duplicateObject(id) {
        const src = this._findObjectById(id);
        if (!src) return;
        const deepClone = (obj) => JSON.parse(JSON.stringify(obj));
        const restore = (obj) => {
            const base = this._nextName(obj.id.replace(/_\d+$/, '') || 'Cube');
            return {
                ...obj,
                id: base,
                pos: createVector((obj.pos.x || 0) + 30, obj.pos.y || 0, (obj.pos.z || 0) + 30),
                rot: createVector(obj.rot?.x || 0, obj.rot?.y || 0, obj.rot?.z || 0),
                scale: createVector(obj.scale?.x || 1, obj.scale?.y || 1, obj.scale?.z || 1),
                children: (obj.children || []).map(c => ({
                    ...deepClone(c),
                    pos: { ...c.pos },
                    rot: { ...c.rot },
                    scale: { ...c.scale }
                }))
            };
        };
        const cloned = restore(deepClone(src));
        this.objects.push(cloned);
        this.selectObject(cloned.id);
        this.overlay.refreshList();
        this._syncAssetRegistry();
    }

    _handleKeyDown(e) {
        // Skip if focus is on an input/textarea
        const tag = document.activeElement && document.activeElement.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

        const key = e.key.toLowerCase();
        if (key === 'q') this.setToolMode('SELECT');
        else if (key === 'w') this.setToolMode('MOVE');
        else if (key === 'e') this.setToolMode('ROTATE');
        else if (key === 'r') this.setToolMode('SCALE');
        else if (key === 'p') this.setToolMode('PAINT');
        else if (key === 'delete' || key === 'backspace') {
            if (this.selection) { this.deleteObject(this.selection); e.preventDefault(); }
        } else if (key === 'd' && (e.ctrlKey || e.metaKey)) {
            if (this.selection) { this.duplicateObject(this.selection); e.preventDefault(); }
        } else if (key === 'f') {
            // Frame / reset the view to the default modelling angle.
            this.resetView();
        }
    }

    // Approximate bounding radius of the model that owns the current selection
    // (or the first object).
    _subjectRadius() {
        const top = this._topLevelAncestorOf(this.selection) || this.objects[0];
        if (!top) return 300;
        const box = AGShapes.size({ ...top, scale: null });
        const r = Math.max(40, Math.hypot(box.w, box.h, box.d) / 2);
        const ps = top.scale || { x: 1, y: 1, z: 1 };
        const off = top.pos ? Math.sqrt(top.pos.x ** 2 + top.pos.y ** 2 + top.pos.z ** 2) : 0;
        return r * Math.max(ps.x || 1, ps.y || 1, ps.z || 1) + off;
    }

    // Restore the orbit camera to the default modelling framing, fitting the
    // radius to the selected model's actual size (a tiny prop and a building
    // no longer share one hardcoded distance). Recovers the most common lost
    // state (orbited or zoomed away and can't find the model). The studio
    // re-centers the camera on the origin each frame, so the levers that
    // persist are radius/theta/phi.
    resetView() {
        const cam = (this.game && this.game.walker && this.game.walker.camera)
            ? this.game.walker.camera
            : (this.game && this.game.camera) ? this.game.camera : null;
        if (!cam) return;
        const p = 2.0, t = 0.4;
        let r = 700;
        if (typeof cam.fitToSubject === 'function') {
            cam.fitToSubject(this._subjectRadius() * 2, 0.9);
            // Keep the grid readable: never closer than 260 nor absurdly far.
            r = Math.max(200, Math.min(1500, cam.radius));
        }
        cam.radius = r; cam.phi = p; cam.theta = t;
        // Snap position immediately so the reset is instant (skip the lerp).
        if (cam.position && typeof cam.position.set === 'function') {
            cam.position.set(
                r * Math.sin(p) * Math.sin(t),
                -82 + r * Math.cos(p),
                r * Math.sin(p) * Math.cos(t)
            );
        }
    }

    attachKeyboardShortcuts() {
        if (this._keyHandler) return;
        this._keyHandler = true;
        document.addEventListener('keydown', this._boundHandleKey);
    }

    detachKeyboardShortcuts() {
        document.removeEventListener('keydown', this._boundHandleKey);
        this._keyHandler = null;
    }

    _findObjectById(id, list = this.objects) {
        if (!id) return null;
        for (let obj of list) {
            if (obj.id === id) return obj;
            if (obj.children && obj.children.length > 0) {
                let found = this._findObjectById(id, obj.children);
                if (found) return found;
            }
        }
        return null;
    }

    // Returns the root-level object that is, or contains, the given id.
    // Used by draw() for solo-view rendering.
    _topLevelAncestorOf(id) {
        if (!id) return null;
        for (let top of this.objects) {
            if (top.id === id) return top;
            if (top.children && top.children.length > 0 && this._findObjectById(id, top.children)) return top;
        }
        return null;
    }

    // --- Persistence (File System) ---

    saveSceneAs(filename, quiet = false) {
        if (!filename) return;
        this._assertAssetContracts();
        this._syncAssetRegistry();
        let key = `antigravity_scene_${filename}`;
        this._setLocal(key, this.toJSON());
        this._setLocal('antigravity_current_scene', filename);
        if (!quiet) this.overlay.showToast(`Saved "${filename}"`);
    }

    getSceneList() {
        let files = [];
        for (let i = 0; i < localStorage.length; i++) {
            let key = localStorage.key(i);
            if (key.startsWith('antigravity_scene_')) {
                files.push(key.replace('antigravity_scene_', ''));
            }
        }
        return files;
    }

    deleteScene(filename) {
        this._removeLocal(`antigravity_scene_${filename}`);
    }

    loadScene(filename, quiet = false) {
        let key = `antigravity_scene_${filename}`;
        let json = this._getLocal(key);
        if (json) {
            this.loadFromJSON(json);
            this._setLocal('antigravity_current_scene', filename);
            if (!quiet) this.overlay.showToast(`Loaded "${filename}"`);
        } else {
            console.warn(`[Modeller] Scene not found: ${filename}`);
        }
    }

    // Default load (last active)
    loadFromLocalStorage() {
        let current = this._getLocal('antigravity_current_scene');
        if (current) {
            this.loadScene(current, true);
        } else {
            // Fallback to legacy key if exists
            let legacy = this._getLocal('antigravity_scene');
            if (legacy) this.loadFromJSON(legacy);
        }

        if (this.objects.length === 0) {
            this._seedDefaults();
        } else {
            this._ensureDefaultPresets();
        }
        if (!this.selection && this.objects.length > 0) this.selectObject(this.objects[0].id);
        // Default view: only the selected top-level model expanded.
        this._collapseTopLevel(this.selection);
        if (this.overlay) this.overlay.refreshList();
    }

    // Collapse every top-level model group except `keepId`, which stays open.
    // Gives the MODEL scene tree an accordion feel so only one model's parts
    // are visible at a time instead of the whole list expanded at once.
    _collapseTopLevel(keepId = null) {
        let kept = false;
        this.objects.forEach((o) => {
            if (o.children && o.children.length > 0) {
                const keep = (o.id === keepId);
                o.collapsed = !keep;
                if (keep) kept = true;
            }
        });
        // If keepId wasn't a top-level group, open the first collapsible one.
        if (!kept) {
            const first = this.objects.find((o) => o.children && o.children.length > 0);
            if (first) first.collapsed = false;
        }
    }

    _seedDefaults() {
        this.objects   = [];
        this.selection = null;
        this.counters  = this._freshCounters();
        this._ensureDefaultPresets();
        if (!this.selection && this.objects.length > 0) this.selection = this.objects[0].id;
        this._collapseTopLevel(this.selection);
        this.overlay.refreshList();
        this._syncAssetRegistry();
        this.saveToLocalStorage(true);
    }

    saveToLocalStorage(quiet = false) {
        // Quick save to current
        let current = this._getLocal('antigravity_current_scene') || 'default';
        this.saveSceneAs(current, quiet);
    }

    // ─────────────────────────────────────────────────────────────────
    //  PROCEDURAL GENERATORS
    //  Recipes live in PrefabLibrary.js — see that file for geometry.
    //  _pushGroup is the common insertion helper called by PrefabLibrary.spawn().
    // ─────────────────────────────────────────────────────────────────

    _pushGroup(id, color, children, quiet = false) {
        const obj = {
            id, type: 'Group',
            pos: { x: 0, y: 0, z: 0 },
            rot: { x: 0, y: 0, z: 0 },
            scale: { x: 1, y: 1, z: 1 },
            emoji: this._defaultEmojiForType('Group', id),
            tags: [this._categoryTagForId(id)],
            color, visible: true, children
        };
        this.objects.push(obj);
        if (quiet) return obj;
        this.selectObject(id);
        this.overlay.refreshList();
        this._syncAssetRegistry();
        return obj;
    }

    // --- Hierarchy Managment ---

    reparentObject(childId, parentId, index = null) {
        // 1. Find Child and remove from current parent
        let childObj = null;

        const removeRecursive = (list) => {
            for (let i = 0; i < list.length; i++) {
                if (list[i].id === childId) {
                    childObj = list[i];
                    list.splice(i, 1);
                    return true;
                }
                if (list[i].children && removeRecursive(list[i].children)) return true;
            }
            return false;
        };

        if (!removeRecursive(this.objects)) return; // Not found

        // 2. Find Parent and insert
        let targetList = this.objects; // Default to root

        if (parentId) {
            let parentObj = this._findObjectById(parentId);
            if (parentObj) {
                // Eliminate cycles: Is Parent inside Child?
                if (this._findObjectById(parentId, childObj.children)) {
                    console.warn("Cannot parent Node inside its own Child!");
                    // Fallback to root
                } else {
                    targetList = parentObj.children;
                }
            }
        }

        // 3. Insert at specific index or push
        if (index !== null && index >= 0 && index <= targetList.length) {
            targetList.splice(index, 0, childObj);
        } else {
            targetList.push(childObj);
        }

        this.overlay.refreshList();
        this._syncAssetRegistry();
    }

    toJSON() {
        return JSON.stringify(this.objects, null, 2);
    }

    loadFromJSON(json) {
        try {
            let data = JSON.parse(json);
            if (Array.isArray(data)) {
                // We need a recursive restoration function to restore p5 vectors
                const restore = (list) => {
                    return list.map(obj => ({
                        ...obj,
                        pos: createVector(obj.pos.x, obj.pos.y, obj.pos.z),
                        rot: createVector(obj.rot.x, obj.rot.y, obj.rot.z),
                        scale: createVector(obj.scale.x, obj.scale.y, obj.scale.z),
                        // Ensure params exist if loading old data
                        params: obj.params || { detailX: 16, detailY: 16 },
                        emoji: obj.type === 'Group' ? (obj.emoji || this._defaultEmojiForType('Group', obj.id)) : '',
                        visible: (obj.visible !== undefined) ? obj.visible : true,
                        wireframe: (obj.wireframe !== undefined) ? obj.wireframe : false,
                        collapsed: (obj.collapsed !== undefined) ? obj.collapsed : false,
                        children: obj.children ? restore(obj.children) : []
                    }));
                };

                this.objects = restore(data);
                // Open the scene tree as a tidy accordion: every top-level model
                // collapsed except the first one (pain point: list too cluttered).
                this._collapseTopLevel(this.objects.length ? this.objects[0].id : null);
                this.overlay.refreshList();
                this.overlay.refreshInspector();
                this._syncAssetRegistry();;
            }
        } catch (e) {
            console.error("Failed to load JSON:", e);
        }
    }

    // --- Core Loop ---

    update() {
        const selectedObj = this._findObjectById(this.selection);
        if (selectedObj && selectedObj.pos) this.gizmo.setPosition(selectedObj.pos);
    }

    draw() {
        // Lazily attach keyboard shortcuts
        if (!this._keyHandler) this.attachKeyboardShortcuts();

        this._drawGrid();

        // Use Unified Renderer
        if (!this.renderer) this.renderer = new SceneRenderer();
        if (this.objects.length === 0) {
            this.renderer.draw([], null);
            return;
        }

        if (!this.selection) {
            this.selection = this._getFirstObjectId();
            this.overlay.refreshList();
            this.overlay.refreshInspector();
        }

        const selectedObj = this._findObjectById(this.selection) || this.objects[0];

        // Solo-view: render ONLY the top-level model that contains the current
        // selection. This prevents all models piling up in the viewport; the
        // user selects one at a time from the left list.
        const topLevel = this._topLevelAncestorOf(this.selection);
        const renderList = topLevel ? [topLevel] : this.objects;
        this.renderer.draw(renderList, this.selection);

        // Show gizmo only in transform modes
        if (this.toolMode !== 'SELECT' && this.toolMode !== 'PAINT' && selectedObj && selectedObj.pos) {
            this.gizmo.setPosition(selectedObj.pos);
            AGWorld.flush();
            drawingContext.disable(drawingContext.DEPTH_TEST);     // always reachable
            this.gizmo.draw();
            AGWorld.flush();
            drawingContext.enable(drawingContext.DEPTH_TEST);
        }
    }

    _pickObjectAt(mouseX, mouseY) {
        const targets = [];
        const visit = (list) => {
            list.forEach((obj) => {
                if (!obj || obj.visible === false || !obj.pos) return;
                targets.push({ id: obj.id, pos: obj.pos, radius: 24 });
                if (obj.children && obj.children.length > 0) visit(obj.children);
            });
        };
        visit(this.objects);
        return this.raycaster.intersectObjects(mouseX, mouseY, targets);
    }

    handleMousePressed(mouseX, mouseY) {
        // PAINT mode: pick object and open color picker
        if (this.toolMode === 'PAINT') {
            const hit = this._pickObjectAt(mouseX, mouseY);
            if (hit && hit.id) {
                this.selectObject(hit.id);
                this.overlay.triggerColorPicker(hit.id);
            }
            return;
        }

        const selectedObj = this._findObjectById(this.selection);
        if (selectedObj && selectedObj.pos && this.toolMode !== 'SELECT') {
            const axis = this.gizmo.checkHit(mouseX, mouseY);
            if (axis) {
                this._beginDrag(mouseX, mouseY, axis);
                this.gizmo.selectedAxis = axis;
                return;
            }
        }

        const hit = this._pickObjectAt(mouseX, mouseY);
        if (!hit || !hit.id) return;
        this.selectObject(hit.id);
        if (this.toolMode !== 'SELECT') this._beginDrag(mouseX, mouseY, null);
    }

    _beginDrag(mouseX, mouseY, axis) {
        const obj = this._findObjectById(this.selection);
        if (!obj) return;
        const xyz = (v, d) => ({ x: v?.x ?? d, y: v?.y ?? d, z: v?.z ?? d });
        Object.assign(this.dragState, {
            active: true, axis, startMouseX: mouseX, startMouseY: mouseY,
            startPos: xyz(obj.pos, 0), startRot: xyz(obj.rot, 0), startScale: xyz(obj.scale, 1)
        });
    }

    handleMouseDragged(mouseX, mouseY, movedX, movedY) {
        const obj = this._findObjectById(this.selection);
        if (!obj || this.toolMode === 'SELECT') return;

        if (!this.dragState.active) return;     // empty space: that drag turns the camera

        const dx = mouseX - this.dragState.startMouseX;
        const dy = mouseY - this.dragState.startMouseY;
        const axis = this.dragState.axis;

        if (this.toolMode === 'MOVE') {
            const speed = 0.75;
            const next = { ...this.dragState.startPos };
            if (axis === 'X') next.x += dx * speed;
            else if (axis === 'Y') next.y += dy * speed;
            else if (axis === 'Z') next.z += -dy * speed;
            else {
                next.x += dx * speed;
                next.z += dy * speed;
            }
            this.updateObject(obj.id, 'pos.x', this._snap(next.x));
            this.updateObject(obj.id, 'pos.y', this._snap(next.y));
            this.updateObject(obj.id, 'pos.z', this._snap(next.z));
        } else if (this.toolMode === 'ROTATE') {
            const speed = 0.01;
            const next = { ...this.dragState.startRot };
            if (axis === 'X') next.x += dy * speed;
            else if (axis === 'Y') next.y += dx * speed;
            else if (axis === 'Z') next.z += dx * speed;
            else next.y += dx * speed;
            this.updateObject(obj.id, 'rot.x', next.x);
            this.updateObject(obj.id, 'rot.y', next.y);
            this.updateObject(obj.id, 'rot.z', next.z);
        } else if (this.toolMode === 'SCALE') {
            const speed = 0.01;
            const delta = Math.max(0.05, 1 + (dx - dy) * speed);
            const next = { ...this.dragState.startScale };
            if (axis === 'X') next.x = Math.max(0.05, this.dragState.startScale.x * delta);
            else if (axis === 'Y') next.y = Math.max(0.05, this.dragState.startScale.y * delta);
            else if (axis === 'Z') next.z = Math.max(0.05, this.dragState.startScale.z * delta);
            else {
                next.x = Math.max(0.05, this.dragState.startScale.x * delta);
                next.y = Math.max(0.05, this.dragState.startScale.y * delta);
                next.z = Math.max(0.05, this.dragState.startScale.z * delta);
            }
            this.updateObject(obj.id, 'scale.x', next.x);
            this.updateObject(obj.id, 'scale.y', next.y);
            this.updateObject(obj.id, 'scale.z', next.z);
        }
        this.overlay.refreshInspector();
    }

    handleMouseReleased() {
        this.dragState.active = false;
        this.dragState.axis = null;
        this.gizmo.selectedAxis = null;
    }

    _drawGrid() {
        push();
        stroke(255, 255, 255, 26);
        strokeWeight(1);
        const size = 600, step = 50;
        for (let i = -size; i <= size; i += step) {
            line(i, 0, -size, i, 0, size);
            line(-size, 0, i, size, 0, i);
        }
        pop();
    }
}

if (typeof window !== 'undefined') {
    window.Modeller = Modeller;
}
