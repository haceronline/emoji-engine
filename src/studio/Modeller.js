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

    _hasObjectWithPrefix(prefix, list = this.objects) {
        for (const obj of list) {
            if (obj && typeof obj.id === 'string' && obj.id.startsWith(prefix)) return true;
            if (obj && Array.isArray(obj.children) && obj.children.length > 0) {
                if (this._hasObjectWithPrefix(prefix, obj.children)) return true;
            }
        }
        return false;
    }

    _removeObjectsWithPrefix(prefix, list = this.objects) {
        for (let i = list.length - 1; i >= 0; i--) {
            const obj = list[i];
            if (obj && typeof obj.id === 'string' && obj.id.startsWith(prefix)) {
                list.splice(i, 1);
                continue;
            }
            if (obj && Array.isArray(obj.children) && obj.children.length > 0) {
                this._removeObjectsWithPrefix(prefix, obj.children);
            }
        }
    }

    _ensureDefaultPresets() {
        // PrefabLibrary.types() is the canonical list — no duplication needed here.
        const types = (typeof PrefabLibrary !== 'undefined') ? PrefabLibrary.types() : [];
        let addedAny = false;
        types.forEach((type) => {
            this._removeObjectsWithPrefix(type); // always refresh from latest recipe
            if (!this._hasObjectWithPrefix(type)) {
                PrefabLibrary.spawn(type, this);
                addedAny = true;
            }
        });
        if (addedAny) {
            this._syncAssetRegistry();
            this.overlay.refreshList();
            this.overlay.refreshInspector();
        }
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
    // (or the first object): child primitives are ~50 units at scale 1, so each
    // child's extent ≈ |offset| + 35·maxScale, all scaled by the parent group.
    _subjectRadius() {
        const top = this._topLevelAncestorOf(this.selection) || this.objects[0];
        if (!top) return 300;
        const kids = (top.children && top.children.length) ? top.children : [top];
        let r = 40;
        kids.forEach((c) => {
            const cp = c.pos || { x: 0, y: 0, z: 0 };
            const cs = c.scale || { x: 1, y: 1, z: 1 };
            const ext = Math.sqrt(cp.x * cp.x + cp.y * cp.y + cp.z * cp.z)
                + 35 * Math.max(cs.x || 1, cs.y || 1, cs.z || 1);
            r = Math.max(r, ext);
        });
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
            cam.fitToSubject(this._subjectRadius() * 2, 0.5);
            // Keep the grid readable: never closer than 260 nor absurdly far.
            r = Math.max(260, Math.min(1500, cam.radius));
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

    saveSceneAs(filename) {
        if (!filename) return;
        this._assertAssetContracts();
        this._syncAssetRegistry();
        let key = `antigravity_scene_${filename}`;
        this._setLocal(key, this.toJSON());
        this._setLocal('antigravity_current_scene', filename);
        this.overlay.showToast(`Saved "${filename}"`);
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

    loadScene(filename) {
        let key = `antigravity_scene_${filename}`;
        let json = this._getLocal(key);
        if (json) {
            this.loadFromJSON(json);
            this._setLocal('antigravity_current_scene', filename);
            this.overlay.showToast(`Loaded "${filename}"`);
        } else {
            console.warn(`[Modeller] Scene not found: ${filename}`);
        }
    }

    // Default load (last active)
    loadFromLocalStorage() {
        let current = this._getLocal('antigravity_current_scene');
        if (current) {
            this.loadScene(current);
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
    // Gives the MODELS scene tree an accordion feel so only one model's parts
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
        this.saveToLocalStorage();
    }

    saveToLocalStorage() {
        // Quick save to current
        let current = this._getLocal('antigravity_current_scene') || 'default';
        this.saveSceneAs(current);
    }

    // ─────────────────────────────────────────────────────────────────
    //  PROCEDURAL GENERATORS
    //  Recipes live in PrefabLibrary.js — see that file for geometry.
    //  _pushGroup is the common insertion helper called by PrefabLibrary.spawn().
    // ─────────────────────────────────────────────────────────────────

    _pushGroup(id, color, children, pos) {
        const obj = {
            id, type: 'Group',
            pos: pos || { x: 0, y: 0, z: 0 },
            rot: { x: 0, y: 0, z: 0 },
            scale: { x: 1, y: 1, z: 1 },
            emoji: this._defaultEmojiForType('Group', id),
            tags: [this._categoryTagForId(id)],
            color, visible: true, children
        };
        this.objects.push(obj);
        this.selectObject(id);
        this.overlay.refreshList();
        this._syncAssetRegistry();
        return obj;
    }

    // ─────────────────────────────────────────────────────────────────
    //  Prefab generators — all implementations live in PrefabLibrary.js.
    //  These one-liners keep the existing public API intact so that
    //  ModellerOverlay.js and _ensureDefaultPresets() still work.
    // ─────────────────────────────────────────────────────────────────
    generateRamp()         { return PrefabLibrary.spawn('Ramp',         this); }
    generateCone()         { return PrefabLibrary.spawn('Cone',         this); }
    generateTree()         { return PrefabLibrary.spawn('Tree',         this); }
    generateBuilding()     { return PrefabLibrary.spawn('Bldg',         this); }
    generateRock()         { return PrefabLibrary.spawn('Rock',         this); }
    generateChair()        { return PrefabLibrary.spawn('Chair',        this); }
    generateTrafficLight() { return PrefabLibrary.spawn('TrafficLight', this); }
    generateBicycle()      { return PrefabLibrary.spawn('Bike',         this); }
    generateHouse()        { return PrefabLibrary.spawn('House',        this); }
    generateTemple()       { return PrefabLibrary.spawn('Temple',       this); }
    generateDoor()         { return PrefabLibrary.spawn('Door',         this); }
    generateFlag()         { return PrefabLibrary.spawn('Flag',         this); }
    generateBarrier()      { return PrefabLibrary.spawn('Barrier',      this); }
    generateBarrel()       { return PrefabLibrary.spawn('Barrel',       this); }
    generateGasPump()      { return PrefabLibrary.spawn('GasPump',      this); }
    generatePine()         { return PrefabLibrary.spawn('Pine',         this); }
    generatePalm()         { return PrefabLibrary.spawn('Palm',         this); }
    generateSign()         { return PrefabLibrary.spawn('Sign',         this); }
    generateTrashCan()     { return PrefabLibrary.spawn('TrashCan',     this); }
    generateBusStop()      { return PrefabLibrary.spawn('BusStop',      this); }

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
            this.gizmo.draw();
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
                this.dragState.active = true;
                this.dragState.axis = axis;
                this.dragState.startMouseX = mouseX;
                this.dragState.startMouseY = mouseY;
                this.dragState.startPos = { x: selectedObj.pos.x || 0, y: selectedObj.pos.y || 0, z: selectedObj.pos.z || 0 };
                this.dragState.startRot = { x: selectedObj.rot?.x || 0, y: selectedObj.rot?.y || 0, z: selectedObj.rot?.z || 0 };
                this.dragState.startScale = { x: selectedObj.scale?.x || 1, y: selectedObj.scale?.y || 1, z: selectedObj.scale?.z || 1 };
                this.gizmo.selectedAxis = axis;
                return;
            }
        }

        const hit = this._pickObjectAt(mouseX, mouseY);
        if (hit && hit.id) this.selectObject(hit.id);
    }

    handleMouseDragged(mouseX, mouseY, movedX, movedY) {
        const obj = this._findObjectById(this.selection);
        if (!obj || this.toolMode === 'SELECT') return;

        if (!this.dragState.active) {
            this.dragState.active = true;
            this.dragState.axis = null;
            this.dragState.startMouseX = mouseX;
            this.dragState.startMouseY = mouseY;
            this.dragState.startPos = { x: obj.pos?.x || 0, y: obj.pos?.y || 0, z: obj.pos?.z || 0 };
            this.dragState.startRot = { x: obj.rot?.x || 0, y: obj.rot?.y || 0, z: obj.rot?.z || 0 };
            this.dragState.startScale = { x: obj.scale?.x || 1, y: obj.scale?.y || 1, z: obj.scale?.z || 1 };
        }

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
                next.x += movedX * speed;
                next.z += movedY * speed;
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
        stroke(100);
        strokeWeight(1);
        let size = 1000;
        let step = 100;

        // Ground Grid
        for (let x = -size; x <= size; x += step) {
            line(x, 0, -size, x, 0, size);
        }
        for (let z = -size; z <= size; z += step) {
            line(-size, 0, z, size, 0, z);
        }
        pop();

        // Ground Plane (Visual Only)
        push();
        noStroke();
        // Use a default ground color or configurable?
        let groundColor = this.groundColor || '#222';
        fill(groundColor);
        translate(0, 1, 0); // 1 unit below 0
        rotateX(PI / 2);
        plane(2000, 2000);
        pop();

    }
}

if (typeof window !== 'undefined') {
    window.Modeller = Modeller;
}
