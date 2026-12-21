// src/studio/ui/ModellerOverlay.js

class ModellerOverlay {
    constructor(modeller) {
        this.modeller = modeller;
        this.container = null;

        // References
        this.objectList = null;
        this.inspectorContent = null;
        this._colorPickerEl = null;
        this._snapBtn = null;
        this._snapStepSel = null;
        this.toolButtons = {};

        // CSS
        this._injectCSS();

        // DOM
        this._createDOM();
    }

    _injectCSS() {
        if (!document.getElementById('studio-css')) {
            let link = document.createElement('link');
            link.id = 'studio-css';
            link.rel = 'stylesheet';
            link.href = 'src/studio/ui/studio.css';
            document.head.appendChild(link);
        }
        // Inject modeller-specific overrides
        if (!document.getElementById('modeller-css-extra')) {
            const style = document.createElement('style');
            style.id = 'modeller-css-extra';
            style.textContent = `
#modeller-overlay #studio-topbar { flex-wrap: wrap; gap: 6px; height: auto; min-height: 40px; }
.mod-tool-btn {
    background: #2a2a2a; border: 1px solid #444; color: #bbb;
    padding: 4px 10px; cursor: pointer; font-size: 12px; border-radius: 3px;
    display: flex; flex-direction: column; align-items: center; gap: 1px;
    min-width: 52px;
}
.mod-tool-btn .tb-icon { font-size: 14px; line-height: 1; }
.mod-tool-btn .tb-key  { font-size: 9px; color: #666; }
.mod-tool-btn.active   { background: #4a8fd8; border-color: #7ab5ff; color: #fff; }
.mod-tool-btn.active .tb-key { color: #cce; }
.mod-tool-btn:hover:not(.active) { background: #3a3a3a; color: #ddd; }
.mod-prim-grid { display: flex; flex-wrap: wrap; gap: 4px; }
.mod-prim-grid .std-btn { padding: 3px 7px; font-size: 11px; min-width: 54px; }
.mod-snap-row  { display: flex; align-items: center; gap: 6px; }
.mod-snap-row select { background:#1a1a1a; border:1px solid #444; color:#ccc;
    font-size:11px; padding:2px 4px; border-radius:3px; }
.mod-hint { font-size: 10px; color: #666; padding: 4px 6px; border-top: 1px solid #2a2a2a; }
#modeller-color-picker-overlay {
    position:fixed; z-index:500; pointer-events:auto;
    background:#1e1e1e; border:1px solid #444; border-radius:6px;
    padding:10px; display:flex; flex-direction:column; gap:6px;
    box-shadow: 0 4px 20px rgba(0,0,0,.6);
}
`;
            document.head.appendChild(style);
        }
    }

    _createDOM() {
        this.container = document.createElement('div');
        this.container.id = 'modeller-overlay';
        this.container.className = 'active';

        this._createTopBar();
        this._createLeftSidebar();
        this._createRightInspector();

        document.body.appendChild(this.container);
    }

    // ─────────────────────────────────────────────────────────────────────────
    //  TOP BAR
    // ─────────────────────────────────────────────────────────────────────────
    _createTopBar() {
        const bar = document.createElement('div');
        bar.id = 'studio-topbar';
        bar.className = 'studio-panel';
        bar.style.cssText = 'display:flex;flex-direction:row;align-items:center;padding:5px 10px;gap:6px;flex-wrap:wrap;height:auto;';

        // ── PRIMITIVES GROUP ──────────────────────────────────────────────
        const primWrap = document.createElement('div');
        primWrap.className = 'mod-prim-grid';

        const grpBtn = this._createBtn('+ Group', () => this.modeller.addGroup(), 'std-btn');
        grpBtn.style.cssText += 'border:1px solid #668;background:#223;';
        primWrap.appendChild(grpBtn);

        ['Plane', 'Cube', 'Cylinder', 'Sphere', 'Ellipsoid', 'Torus'].forEach(t => {
            primWrap.appendChild(this._createBtn(`${t}`, () => this.modeller.addPrimitive(t), 'std-btn'));
        });
        bar.appendChild(primWrap);

        // ── SEPARATOR ─────────────────────────────────────────────────────
        bar.appendChild(this._sep());

        // ── PREFABS DROPDOWN ─────────────────────────────────────────────
        bar.appendChild(this._createPrefabsDropdown());

        // ── SEPARATOR ─────────────────────────────────────────────────────
        bar.appendChild(this._sep());

        // ── TOOL MODE BUTTONS ─────────────────────────────────────────────
        const toolsWrap = document.createElement('div');
        toolsWrap.style.cssText = 'display:flex;gap:4px;';
        this.toolButtons = {};
        [
            { id: 'SELECT', icon: '↖', key: 'Q' },
            { id: 'MOVE',   icon: '✥', key: 'W' },
            { id: 'ROTATE', icon: '↺', key: 'E' },
            { id: 'SCALE',  icon: '⤡', key: 'R' },
            { id: 'PAINT',  icon: '🎨', key: 'P' }
        ].forEach(t => {
            const btn = document.createElement('button');
            btn.className = 'mod-tool-btn';
            btn.dataset.toolMode = t.id;
            btn.innerHTML = `<span class="tb-icon">${t.icon}</span><span class="tb-key">${t.key}</span>`;
            btn.title = `${t.id} (${t.key})`;
            btn.onclick = () => this.modeller.setToolMode(t.id);
            this.toolButtons[t.id] = btn;
            toolsWrap.appendChild(btn);
        });
        bar.appendChild(toolsWrap);

        // ── SEPARATOR ─────────────────────────────────────────────────────
        bar.appendChild(this._sep());

        // ── SNAP ──────────────────────────────────────────────────────────
        const snapRow = document.createElement('div');
        snapRow.className = 'mod-snap-row';

        this._snapBtn = document.createElement('button');
        this._snapBtn.className = 'std-btn';
        this._snapBtn.title = 'Toggle grid snap';
        this._updateSnapBtn();
        this._snapBtn.onclick = () => this.modeller.toggleSnap();
        snapRow.appendChild(this._snapBtn);

        this._snapStepSel = document.createElement('select');
        this._snapStepSel.className = '';
        this._snapStepSel.style.cssText = 'background:#1a1a1a;border:1px solid #444;color:#ccc;font-size:11px;padding:2px 4px;border-radius:3px;';
        [1, 5, 10, 25, 50].forEach(v => {
            const opt = document.createElement('option');
            opt.value = v; opt.textContent = `${v} u`;
            if (v === this.modeller.snapStep) opt.selected = true;
            this._snapStepSel.appendChild(opt);
        });
        this._snapStepSel.onchange = (e) => this.modeller.setSnapStep(Number(e.target.value));
        snapRow.appendChild(this._snapStepSel);
        bar.appendChild(snapRow);

        // ── FRAME / RESET VIEW ────────────────────────────────────────────
        // Surfaces the camera reset that was previously keyboard-only (F).
        bar.appendChild(this._sep());
        const frameBtn = this._createBtn('⛶ Frame', () => this.modeller.resetView(), 'std-btn');
        frameBtn.title = 'Reset camera to default framing (F)';
        bar.appendChild(frameBtn);

        // ── SPACER ────────────────────────────────────────────────────────
        const spacer = document.createElement('div');
        spacer.style.flex = '1';
        bar.appendChild(spacer);

        // ── PERSISTENCE ───────────────────────────────────────────────────
        bar.appendChild(this._createBtn('Save', () => this.modeller.saveToLocalStorage(), 'std-btn'));
        bar.appendChild(this._createBtn('Save As…', () => {
            const name = prompt('Save Scene As:', 'MyScene');
            if (name) this.modeller.saveSceneAs(name);
        }, 'std-btn'));
        bar.appendChild(this._createBtn('Open', () => this._showOpenDialog(), 'std-btn'));

        // Asset Library browser (export/manage published assets).
        bar.appendChild(this._createBtn('📦 Library', () => {
            if (!this._assetManager && typeof AssetManager !== 'undefined') {
                this._assetManager = new AssetManager(this.modeller);
            }
            if (this._assetManager) this._assetManager.open();
        }, 'std-btn'));

        bar.appendChild(this._sep());

        const clrBtn = this._createBtn('Clear', () => {
            if (confirm('Clear all objects?')) this.modeller.clearScene();
        }, 'std-btn');
        clrBtn.style.color = '#f55';
        bar.appendChild(clrBtn);

        this.container.appendChild(bar);
        this.refreshToolMode();
    }

    _sep() {
        const s = document.createElement('div');
        s.style.cssText = 'width:1px;height:28px;background:#333;align-self:center;';
        return s;
    }

    _createPrefabsDropdown() {
        // Catalog (label, emoji, generator method on Modeller)
        const PREFABS = [
            // Architectural
            { label: 'Door',         emoji: '🚪', fn: 'generateDoor',         cat: 'Arch' },
            { label: 'House',        emoji: '🏠', fn: 'generateHouse',        cat: 'Arch' },
            { label: 'Building',     emoji: '🏢', fn: 'generateBuilding',     cat: 'Arch' },
            { label: 'Temple',       emoji: '🏛️', fn: 'generateTemple',       cat: 'Arch' },
            { label: 'Ramp',         emoji: '📐', fn: 'generateRamp',         cat: 'Arch' },
            // Nature
            { label: 'Tree',         emoji: '🌳', fn: 'generateTree',         cat: 'Nature' },
            { label: 'Pine',         emoji: '🌲', fn: 'generatePine',         cat: 'Nature' },
            { label: 'Palm',         emoji: '🌴', fn: 'generatePalm',         cat: 'Nature' },
            { label: 'Rock',         emoji: '🪨', fn: 'generateRock',         cat: 'Nature' },
            // Circuit Racing
            { label: 'Flag',         emoji: '🏁', fn: 'generateFlag',         cat: 'Racing' },
            { label: 'Barrier',      emoji: '🚧', fn: 'generateBarrier',      cat: 'Racing' },
            { label: 'Barrel',       emoji: '🛢️', fn: 'generateBarrel',       cat: 'Racing' },
            { label: 'Cone',         emoji: '⚠️', fn: 'generateCone',         cat: 'Racing' },
            { label: 'Gas Pump',     emoji: '⛽', fn: 'generateGasPump',      cat: 'Racing' },
            // Urban / Street furniture
            { label: 'Traffic Light',emoji: '🚦', fn: 'generateTrafficLight', cat: 'Urban' },
            { label: 'Bus Stop',     emoji: '🚏', fn: 'generateBusStop',      cat: 'Urban' },
            { label: 'Sign',         emoji: '🪧', fn: 'generateSign',         cat: 'Urban' },
            { label: 'Trash Can',    emoji: '🗑️', fn: 'generateTrashCan',     cat: 'Urban' },
            { label: 'Bike',         emoji: '🚲', fn: 'generateBicycle',      cat: 'Urban' },
            { label: 'Chair',        emoji: '🪑', fn: 'generateChair',        cat: 'Urban' }
        ];

        const wrap = document.createElement('div');
        wrap.style.cssText = 'position:relative;';

        const btn = document.createElement('button');
        btn.className = 'std-btn';
        btn.innerHTML = '➕ Prefab ▾';
        btn.style.cssText += 'background:#2a3a4a;border-color:#456;';
        wrap.appendChild(btn);

        const menu = document.createElement('div');
        menu.style.cssText = `
position:absolute;top:32px;left:0;z-index:1000;
background:#1e1e1e;border:1px solid #555;border-radius:4px;
padding:6px;display:none;
grid-template-columns:repeat(2,1fr);gap:3px;
min-width:240px;max-height:340px;overflow-y:auto;
box-shadow:0 4px 16px rgba(0,0,0,.6);
`;

        // Group by category
        const cats = {};
        PREFABS.forEach(p => { (cats[p.cat] = cats[p.cat] || []).push(p); });

        Object.keys(cats).forEach(cat => {
            const head = document.createElement('div');
            head.textContent = cat.toUpperCase();
            head.style.cssText = 'grid-column:1/-1;font-size:10px;color:#888;padding:6px 4px 2px;border-bottom:1px solid #333;margin-top:4px;letter-spacing:.5px;font-weight:700;';
            menu.appendChild(head);
            cats[cat].forEach(p => {
                const item = document.createElement('button');
                item.className = 'std-btn';
                item.style.cssText = 'text-align:left;padding:6px 8px;font-size:12px;display:flex;align-items:center;gap:6px;';
                item.innerHTML = `<span style="font-size:16px;">${p.emoji}</span><span>${p.label}</span>`;
                item.onclick = () => {
                    if (typeof this.modeller[p.fn] === 'function') {
                        this.modeller[p.fn]();
                    }
                    menu.style.display = 'none';
                };
                menu.appendChild(item);
            });
        });

        wrap.appendChild(menu);

        btn.onclick = (e) => {
            e.stopPropagation();
            const open = menu.style.display !== 'none' && menu.style.display !== '';
            menu.style.display = open ? 'none' : 'grid';
        };
        document.addEventListener('click', (e) => {
            if (!wrap.contains(e.target)) menu.style.display = 'none';
        });

        return wrap;
    }

    _updateSnapBtn() {
        if (!this._snapBtn) return;
        const on = this.modeller.snapEnabled;
        this._snapBtn.textContent = on ? '⊞ Snap ON' : '⊞ Snap';
        this._snapBtn.style.color = on ? '#4af' : '';
        this._snapBtn.style.borderColor = on ? '#4af' : '';
    }

    refreshSnapUI() {
        this._updateSnapBtn();
    }

    refreshToolMode() {
        if (!this.toolButtons) return;
        Object.keys(this.toolButtons).forEach((key) => {
            const btn = this.toolButtons[key];
            btn.classList.toggle('active', key === this.modeller.toolMode);
        });
    }

    // ─────────────────────────────────────────────────────────────────────────
    //  LEFT SIDEBAR — Scene Objects
    // ─────────────────────────────────────────────────────────────────────────
    _createLeftSidebar() {
        const panel = document.createElement('div');
        panel.id = 'studio-sidebar-left';
        panel.className = 'studio-panel';

        const header = document.createElement('div');
        header.className = 'studio-header';
        header.innerText = 'SCENE OBJECTS';
        panel.appendChild(header);

        const list = document.createElement('div');
        list.className = 'studio-content';
        list.id = 'object-list';
        this.objectList = list;
        panel.appendChild(list);

        // Keyboard hint footer
        const hint = document.createElement('div');
        hint.className = 'mod-hint';
        hint.innerHTML = 'Q Select · W Move · E Rotate · R Scale · P Paint<br>Del Delete · Ctrl+D Duplicate · F Focus';
        panel.appendChild(hint);

        this.container.appendChild(panel);
    }

    // ─────────────────────────────────────────────────────────────────────────
    //  RIGHT INSPECTOR
    // ─────────────────────────────────────────────────────────────────────────
    _createRightInspector() {
        const panel = document.createElement('div');
        panel.id = 'studio-inspector';
        panel.className = 'studio-panel';

        const header = document.createElement('div');
        header.className = 'studio-header';
        header.innerText = 'PROPERTIES';
        panel.appendChild(header);

        const content = document.createElement('div');
        content.className = 'studio-content';
        content.id = 'inspector-content';
        content.innerText = 'Select an object…';
        this.inspectorContent = content;
        panel.appendChild(content);

        this.container.appendChild(panel);
    }

    // ─────────────────────────────────────────────────────────────────────────
    //  SCENE LIST
    // ─────────────────────────────────────────────────────────────────────────
    refreshList() {
        this.objectList.innerHTML = '';

        this.objectList.ondragover = (e) => e.preventDefault();
        this.objectList.ondrop = (e) => {
            e.preventDefault();
            if (e.target === this.objectList) {
                const childId = e.dataTransfer.getData('text/plain');
                if (childId) this.modeller.reparentObject(childId, null);
            }
        };

        if (this.modeller.objects.length === 0) {
            const empty = document.createElement('div');
            empty.style.cssText = 'padding:10px;color:#666;font-style:italic;';
            empty.innerText = 'Scene is empty';
            this.objectList.appendChild(empty);
            this._addRootDropZone();
            return;
        }

        const renderNode = (list, depth, parentId) => {
            list.forEach((obj, index) => {
                const div = document.createElement('div');
                div.className = 'clip-item';
                div.style.paddingLeft = `${10 + depth * 15}px`;
                div.draggable = true;
                div.style.position = 'relative';

                div.ondragstart = (e) => { e.dataTransfer.setData('text/plain', obj.id); e.stopPropagation(); };

                div.ondragover = (e) => {
                    e.preventDefault(); e.stopPropagation();
                    const rect = div.getBoundingClientRect();
                    const relY = e.clientY - rect.top;
                    const h = rect.height;
                    div.style.background = 'transparent';
                    div.style.borderTop = 'none'; div.style.borderBottom = 'none';
                    if (relY < h * 0.25) div.style.borderTop = '2px solid #4af';
                    else if (relY > h * 0.75) div.style.borderBottom = '2px solid #4af';
                    else div.style.background = '#445566';
                };

                div.ondragleave = (e) => {
                    e.preventDefault(); e.stopPropagation();
                    div.style.background = (this.modeller.selection === obj.id) ? '#444' : 'transparent';
                    div.style.borderTop = 'none'; div.style.borderBottom = 'none';
                };

                div.ondrop = (e) => {
                    e.preventDefault(); e.stopPropagation();
                    div.style.background = (this.modeller.selection === obj.id) ? '#444' : 'transparent';
                    div.style.borderTop = 'none'; div.style.borderBottom = 'none';
                    const childId = e.dataTransfer.getData('text/plain');
                    if (!childId || childId === obj.id) return;
                    const rect = div.getBoundingClientRect();
                    const relY = e.clientY - rect.top;
                    const h = rect.height;
                    if (relY < h * 0.25) {
                        let off = 0;
                        const ci = list.findIndex(o => o.id === childId);
                        if (ci !== -1 && ci < index) off = -1;
                        this.modeller.reparentObject(childId, parentId, index + off);
                    } else if (relY > h * 0.75) {
                        let off = 0;
                        const ci = list.findIndex(o => o.id === childId);
                        if (ci !== -1 && ci < index) off = -1;
                        this.modeller.reparentObject(childId, parentId, index + 1 + off);
                    } else {
                        this.modeller.reparentObject(childId, obj.id);
                    }
                };

                // Collapse toggle
                if (obj.children && obj.children.length > 0) {
                    const tog = document.createElement('span');
                    tog.innerText = obj.collapsed ? '▶' : '▼';
                    tog.style.cssText = 'font-size:10px;cursor:pointer;margin-right:5px;color:#aaa;';
                    tog.onclick = (e) => {
                        e.stopPropagation();
                        const willExpand = obj.collapsed;
                        obj.collapsed = !obj.collapsed;
                        // Accordion: at the root only one model stays open at a time.
                        if (willExpand && depth === 0) {
                            this.modeller.objects.forEach((o) => {
                                if (o !== obj && o.children && o.children.length > 0) o.collapsed = true;
                            });
                        }
                        this.refreshList();
                    };
                    div.appendChild(tog);
                } else {
                    const sp = document.createElement('span');
                    sp.style.cssText = 'width:12px;display:inline-block;';
                    div.appendChild(sp);
                }

                // Name
                const nameSpan = document.createElement('span');
                const emoji = obj.type === 'Group' ? (obj.emoji || this.modeller._defaultEmojiForType('Group', obj.id)) : '';
                nameSpan.innerText = emoji ? `${emoji} ${obj.id}` : obj.id;
                nameSpan.style.cssText = 'flex:1;pointer-events:none;';
                div.appendChild(nameSpan);

                // Color swatch (quick visual)
                if (obj.color) {
                    const swatch = document.createElement('span');
                    swatch.style.cssText = `display:inline-block;width:10px;height:10px;border-radius:2px;background:${obj.color};margin-right:4px;flex-shrink:0;border:1px solid #555;`;
                    div.appendChild(swatch);
                }

                // Visibility toggle — only for internal parts (depth > 0).
                // Top-level models are selected (not hidden) from the left list.
                if (depth > 0) {
                    const eyeBtn = document.createElement('span');
                    eyeBtn.innerHTML = '&#128065;';
                    eyeBtn.style.cssText = `opacity:${obj.visible ? '1' : '0.3'};padding:0 5px;font-size:14px;cursor:pointer;`;
                    eyeBtn.onclick = (e) => {
                        e.stopPropagation();
                        this.modeller.updateObject(obj.id, 'visible', !obj.visible);
                        this.refreshList();
                    };
                    div.appendChild(eyeBtn);
                }

                div.style.background = (this.modeller.selection === obj.id) ? '#444' : 'transparent';
                div.onclick = () => this.modeller.selectObject(obj.id);

                this.objectList.appendChild(div);
                if (!obj.collapsed && obj.children && obj.children.length > 0) {
                    renderNode(obj.children, depth + 1, obj.id);
                }
            });
        };

        renderNode(this.modeller.objects, 0, null);
        this._addRootDropZone();
    }

    _addRootDropZone() {
        const rootDrop = document.createElement('div');
        rootDrop.innerText = '[ Drop here to move to Root ]';
        rootDrop.style.cssText = 'padding:10px;margin-top:10px;border:1px dashed #444;color:#666;text-align:center;font-size:10px;border-radius:4px;';
        rootDrop.ondragover = (e) => { e.preventDefault(); rootDrop.style.borderColor = '#aaa'; rootDrop.style.color = '#aaa'; };
        rootDrop.ondragleave = () => { rootDrop.style.borderColor = '#444'; rootDrop.style.color = '#666'; };
        rootDrop.ondrop = (e) => {
            e.preventDefault();
            const childId = e.dataTransfer.getData('text/plain');
            if (childId) this.modeller.reparentObject(childId, null);
            rootDrop.style.borderColor = '#444'; rootDrop.style.color = '#666';
        };
        this.objectList.appendChild(rootDrop);
    }

    // ─────────────────────────────────────────────────────────────────────────
    //  INSPECTOR
    // ─────────────────────────────────────────────────────────────────────────
    refreshInspector() {
        this.inspectorContent.innerHTML = '';

        if (!this.modeller.selection) {
            this.inspectorContent.innerText = 'Select an object…';
            return;
        }

        const obj = this.modeller._findObjectById(this.modeller.selection);
        if (!obj) {
            this.modeller.selection = null;
            this.inspectorContent.innerText = 'Select an object…';
            return;
        }

        // ── HEADER ────────────────────────────────────────────────────────
        const headerRow = document.createElement('div');
        headerRow.style.cssText = 'display:flex;gap:5px;margin-bottom:10px;border-bottom:1px solid #444;padding-bottom:10px;';

        const nameInp = document.createElement('input');
        nameInp.type = 'text'; nameInp.value = obj.id;
        nameInp.className = 'input-box';
        nameInp.style.cssText = 'text-align:left;flex:1;';
        nameInp.onchange = (e) => this.modeller.updateObject(obj.id, 'id', e.target.value);
        headerRow.appendChild(nameInp);

        if (obj.type === 'Group') {
            const emojiInp = document.createElement('input');
            emojiInp.type = 'text'; emojiInp.maxLength = 4;
            emojiInp.value = obj.emoji || this.modeller._defaultEmojiForType('Group', obj.id);
            emojiInp.className = 'input-box';
            emojiInp.style.cssText = 'width:46px;text-align:center;';
            emojiInp.title = 'Emoji icon';
            emojiInp.onchange = (e) => {
                const next = (e.target.value || '').trim() || this.modeller._defaultEmojiForType('Group', obj.id);
                this.modeller.updateObject(obj.id, 'emoji', next);
                this.refreshList();
            };
            headerRow.appendChild(emojiInp);
        }

        // Duplicate
        const dupBtn = this._createBtn('⎘', () => this.modeller.duplicateObject(obj.id), 'std-btn');
        dupBtn.title = 'Duplicate (Ctrl+D)';
        dupBtn.style.cssText += 'padding:4px 8px;';
        headerRow.appendChild(dupBtn);

        // Delete
        const delBtn = this._createBtn('🗑', () => this.modeller.deleteObject(obj.id), 'std-btn');
        delBtn.title = 'Delete (Del)';
        delBtn.style.cssText += 'padding:4px 8px;background:#522;border-color:#733;';
        headerRow.appendChild(delBtn);

        this.inspectorContent.appendChild(headerRow);

        // ── APPEARANCE ────────────────────────────────────────────────────
        this._createSectionHeader('Appearance');
        this._createColorInput('Color', obj.color || '#ffffff', (val) => this.modeller.updateObject(obj.id, 'color', val));
        if (obj.type !== 'Group') {
            this._createCheckbox('Wireframe', obj.wireframe, (val) => this.modeller.updateObject(obj.id, 'wireframe', val));
        }

        // ── TRANSFORM ─────────────────────────────────────────────────────
        this._createSectionHeader('Transform');

        // Reset button
        const resetRow = document.createElement('div');
        resetRow.style.cssText = 'margin-bottom:6px;display:flex;gap:4px;';
        ['Pos', 'Rot', 'Scale'].forEach((lbl, i) => {
            const btn = this._createBtn(`↺ ${lbl}`, () => {
                if (i === 0) { this.modeller.updateObject(obj.id,'pos.x',0); this.modeller.updateObject(obj.id,'pos.y',0); this.modeller.updateObject(obj.id,'pos.z',0); }
                if (i === 1) { this.modeller.updateObject(obj.id,'rot.x',0); this.modeller.updateObject(obj.id,'rot.y',0); this.modeller.updateObject(obj.id,'rot.z',0); }
                if (i === 2) { this.modeller.updateObject(obj.id,'scale.x',1); this.modeller.updateObject(obj.id,'scale.y',1); this.modeller.updateObject(obj.id,'scale.z',1); }
                this.refreshInspector();
            }, 'std-btn');
            btn.style.cssText += 'flex:1;font-size:10px;padding:3px 4px;';
            resetRow.appendChild(btn);
        });
        this.inspectorContent.appendChild(resetRow);

        this._createVectorInput('Position', obj.pos, (axis, val) => this.modeller.updateObject(obj.id, `pos.${axis}`, val));
        this._createVectorInput('Rotation', obj.rot, (axis, val) => this.modeller.updateObject(obj.id, `rot.${axis}`, val), 0.1);
        this._createVectorInput('Scale', obj.scale, (axis, val) => this.modeller.updateObject(obj.id, `scale.${axis}`, val), 0.1);

        // ── GEOMETRY ──────────────────────────────────────────────────────
        if (obj.type === 'Sphere' || obj.type === 'Cylinder') {
            this._createSectionHeader('Geometry');
            const detailX = obj.params ? obj.params.detailX : 16;
            this._createSlider('Detail X', detailX, 3, 32, 1, (val) => this.modeller.updateObject(obj.id, 'params.detailX', val));
            if (obj.type === 'Sphere') {
                const detailY = obj.params ? obj.params.detailY : 16;
                this._createSlider('Detail Y', detailY, 3, 32, 1, (val) => this.modeller.updateObject(obj.id, 'params.detailY', val));
            }
        }
    }

    // ─────────────────────────────────────────────────────────────────────────
    //  PAINT MODE — floating color picker
    // ─────────────────────────────────────────────────────────────────────────
    triggerColorPicker(objId) {
        const obj = this.modeller._findObjectById(objId);
        if (!obj) return;

        // Remove old picker
        if (this._colorPickerEl) this._colorPickerEl.remove();

        const picker = document.createElement('div');
        picker.id = 'modeller-color-picker-overlay';
        this._colorPickerEl = picker;

        const lbl = document.createElement('div');
        lbl.textContent = `Paint: ${objId}`;
        lbl.style.cssText = 'font-size:12px;color:#ccc;font-weight:600;';
        picker.appendChild(lbl);

        const inp = document.createElement('input');
        inp.type = 'color';
        inp.value = obj.color || '#ffffff';
        inp.style.cssText = 'width:100%;height:40px;border:none;cursor:pointer;background:none;';
        inp.oninput = (e) => {
            this.modeller.updateObject(objId, 'color', e.target.value);
            this.refreshList();
        };
        picker.appendChild(inp);

        const closeRow = document.createElement('div');
        closeRow.style.cssText = 'display:flex;gap:6px;';

        const applyBtn = this._createBtn('Apply', () => {
            picker.remove(); this._colorPickerEl = null;
            this.refreshInspector();
        }, 'std-btn std-btn-primary');
        applyBtn.style.flex = '1';
        closeRow.appendChild(applyBtn);

        const cancelBtn = this._createBtn('Cancel', () => {
            this.modeller.updateObject(objId, 'color', obj.color); // restore
            picker.remove(); this._colorPickerEl = null;
        }, 'std-btn');
        cancelBtn.style.flex = '1';
        closeRow.appendChild(cancelBtn);
        picker.appendChild(closeRow);

        // Position near center
        picker.style.left = '50%';
        picker.style.top = '50%';
        picker.style.transform = 'translate(-50%,-50%)';

        document.body.appendChild(picker);
    }

    // ─────────────────────────────────────────────────────────────────────────
    //  INSPECTOR HELPERS — delegate to InspectorHelpers (src/studio/ui/InspectorHelpers.js)
    // ─────────────────────────────────────────────────────────────────────────
    _createSectionHeader(text)                      { InspectorHelpers.sectionHeader(this.inspectorContent, text); }
    _createColorInput(label, value, onChange)        { InspectorHelpers.colorInput(this.inspectorContent, label, value, onChange); }
    _createCheckbox(label, value, onChange)          { InspectorHelpers.checkbox(this.inspectorContent, label, value, onChange); }
    _createSlider(label, value, min, max, step, cb)  { InspectorHelpers.slider(this.inspectorContent, label, value, min, max, step, cb); }
    _createVectorInput(label, vec, onChange, step=1) { InspectorHelpers.vectorInput(this.inspectorContent, label, vec, onChange, step); }

    // ─────────────────────────────────────────────────────────────────────────
    //  SHARED HELPERS
    // ─────────────────────────────────────────────────────────────────────────
    _createBtn(text, onClick, className) {
        const btn = document.createElement('button');
        btn.innerText = text;
        btn.className = className || '';
        btn.onclick = onClick;
        return btn;
    }

    _showOpenDialog() {
        const files = this.modeller.getSceneList();
        if (files.length === 0) { alert('No saved scenes found.'); return; }

        const modal = document.createElement('div');
        modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,.7);z-index:200;display:flex;justify-content:center;align-items:center;';

        const box = document.createElement('div');
        box.style.cssText = 'background:#222;border:1px solid #444;padding:20px;border-radius:5px;width:300px;max-height:400px;display:flex;flex-direction:column;';

        const title = document.createElement('h3');
        title.innerText = 'Open Scene';
        title.style.cssText = 'margin-top:0;color:#eee;';
        box.appendChild(title);

        const list = document.createElement('div');
        list.style.cssText = 'flex:1;overflow-y:auto;margin-bottom:10px;border:1px solid #333;background:#111;';

        files.forEach(f => {
            const item = document.createElement('div');
            item.innerText = f;
            item.style.cssText = 'padding:8px;cursor:pointer;color:#ccc;border-bottom:1px solid #222;';
            item.onmouseover = () => { item.style.background = '#333'; item.style.color = '#fff'; };
            item.onmouseout = () => { item.style.background = 'transparent'; item.style.color = '#ccc'; };
            item.onclick = () => { this.modeller.loadScene(f); document.body.removeChild(modal); };

            const del = document.createElement('span');
            del.innerText = '×'; del.style.cssText = 'float:right;color:#f55;font-weight:bold;';
            del.onclick = (e) => { e.stopPropagation(); if (confirm(`Delete "${f}"?`)) { this.modeller.deleteScene(f); list.removeChild(item); } };
            item.appendChild(del);
            list.appendChild(item);
        });
        box.appendChild(list);

        const closeBtn = this._createBtn('Cancel', () => document.body.removeChild(modal), 'std-btn');
        box.appendChild(closeBtn);

        modal.appendChild(box);
        document.body.appendChild(modal);
    }

    showToast(msg) {
        const toast = document.createElement('div');
        toast.innerText = msg;
        toast.style.cssText = 'position:fixed;bottom:20px;right:20px;background:#4af;color:#fff;padding:10px 20px;border-radius:4px;z-index:300;box-shadow:0 2px 10px rgba(0,0,0,.5);font-family:Segoe UI,sans-serif;font-size:14px;';
        document.body.appendChild(toast);
        setTimeout(() => {
            toast.style.transition = 'opacity 1s'; toast.style.opacity = '0';
            setTimeout(() => document.body.removeChild(toast), 1000);
        }, 2000);
    }
}

if (typeof window !== 'undefined') {
    window.ModellerOverlay = ModellerOverlay;
}
