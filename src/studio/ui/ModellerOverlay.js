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
#modeller-color-picker-overlay { position: fixed; z-index: 500; pointer-events: auto; display: flex; flex-direction: column; gap: 8px;
    padding: 12px; background: var(--c-solid); border: 1px solid var(--c-border); border-radius: 12px; box-shadow: 0 16px 40px #0009; }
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

        bar.appendChild(this._createAddMenu());

        const tools = document.createElement('div');
        tools.className = 'ag-seg mod-tools';
        this.toolButtons = {};
        [['SELECT', 'Select', 'Q'], ['MOVE', 'Move', 'W'], ['ROTATE', 'Rotate', 'E'], ['SCALE', 'Scale', 'R'], ['PAINT', 'Paint', 'P']]
            .forEach(([id, label, key]) => {
                const btn = document.createElement('button');
                btn.dataset.toolMode = id;
                btn.innerHTML = `<span>${label}</span><kbd>${key}</kbd>`;
                btn.onclick = () => this.modeller.setToolMode(id);
                this.toolButtons[id] = btn;
                tools.appendChild(btn);
            });
        bar.appendChild(tools);

        this._snapBtn = this._createBtn('Snap', () => this.modeller.toggleSnap(), 'std-btn std-btn-quiet');
        this._snapBtn.title = 'Toggle grid snap';
        bar.appendChild(this._snapBtn);
        this._snapStepSel = document.createElement('select');
        this._snapStepSel.className = 'ag-select';
        this._snapStepSel.style.flex = 'none';
        this._snapStepSel.setAttribute('aria-label', 'Snap');
        [1, 5, 10, 25, 50].forEach((v) => {
            const opt = document.createElement('option');
            opt.value = v; opt.textContent = `${v} u`;
            opt.selected = v === this.modeller.snapStep;
            this._snapStepSel.appendChild(opt);
        });
        this._snapStepSel.onchange = (e) => this.modeller.setSnapStep(Number(e.target.value));
        bar.appendChild(this._snapStepSel);

        const frameBtn = this._createBtn('Center', () => this.modeller.resetView(), 'std-btn std-btn-quiet');
        frameBtn.title = 'Reset camera to default framing (F)';
        bar.appendChild(frameBtn);

        const spacer = document.createElement('div');
        spacer.style.flex = '1';
        bar.appendChild(spacer);

        const file = this._menu('File', 'std-btn std-btn-quiet', 'right');
        const entry = (label, fn, cls = '') => file.list.appendChild(this._createBtn(label, () => { file.close(); fn(); }, `std-btn ${cls}`));
        entry('Open…', () => this._showOpenDialog());
        entry('Save as…', () => {
            const name = prompt('Save Scene As:', 'MyScene');
            if (name) this.modeller.saveSceneAs(name);
        });
        entry('Library…', () => {
            if (!this._assetManager && typeof AssetManager !== 'undefined') this._assetManager = new AssetManager(this.modeller);
            if (this._assetManager) this._assetManager.open();
        });
        entry('Clear all', () => { if (confirm('Clear all objects?')) this.modeller.clearScene(); }, 'std-btn-danger');
        bar.appendChild(file.el);
        bar.appendChild(this._createBtn('Save', () => this.modeller.saveToLocalStorage(), 'std-btn std-btn-primary'));

        this.container.appendChild(bar);
        this._updateSnapBtn();
        this.refreshToolMode();
    }

    _menu(label, className, side = '') {
        const el = document.createElement('div');
        el.className = `mod-menu ${side}`;
        const btn = this._createBtn(label, null, className);
        const list = document.createElement('div');
        const close = () => { el.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); };
        btn.onclick = () => btn.setAttribute('aria-expanded', String(el.classList.toggle('open')));
        document.addEventListener('click', (e) => { if (!el.contains(e.target)) close(); });
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
        el.append(btn, list);
        return { el, list, close };
    }

    _createAddMenu() {
        const menu = this._menu('Add', 'std-btn');
        const section = (title) => {
            const h = document.createElement('div');
            h.className = 'prop-label';
            h.textContent = title;
            menu.list.appendChild(h);
        };
        const item = (icon, label, fn) => {
            const b = this._createBtn('', () => { fn(); menu.close(); }, 'std-btn');
            b.innerHTML = `<span>${icon}</span>`;
            b.title = label;
            b.setAttribute('aria-label', label);
            b.classList.add('mod-thing');
            menu.list.appendChild(b);
        };

        section('Shapes');
        [['⬛', 'Cube'], ['⚪', 'Sphere'], ['🛢', 'Cylinder'], ['⬜', 'Plane'], ['🥚', 'Ellipsoid'], ['⭕', 'Torus']]
            .forEach(([icon, type]) => item(icon, type, () => this.modeller.addPrimitive(type)));
        item('📁', 'Empty group', () => this.modeller.addGroup());

        const byCategory = PrefabLibrary.typesByCategory();
        PrefabLibrary.categories().forEach((c) => {
            section(c.label);
            byCategory[c.id].forEach((type) => item(PrefabLibrary.emojiFor(type), PrefabLibrary.labelForId(type), () => PrefabLibrary.spawn(type, this.modeller)));
        });
        return menu.el;
    }

    _updateSnapBtn() {
        if (!this._snapBtn) return;
        const on = this.modeller.snapEnabled;
        this._snapBtn.setAttribute('aria-pressed', String(on));
        this._snapBtn.classList.toggle('std-btn-quiet', !on);
        this._snapStepSel.style.display = on ? '' : 'none';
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
        header.innerText = 'Your models';
        panel.appendChild(header);

        const list = document.createElement('div');
        list.className = 'studio-content';
        list.id = 'object-list';
        this.objectList = list;
        panel.appendChild(list);

        // Keyboard hint footer
        const hint = document.createElement('div');
        hint.className = 'mod-hint';
        hint.innerText = 'Saved models appear in MAP. Drag to turn, scroll to zoom.';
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
        header.innerText = 'Properties';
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
            empty.style.cssText = 'padding:10px;color:var(--c-text-dim);font-style:italic;';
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
                    if (relY < h * 0.25) div.style.borderTop = '2px solid var(--c-accent)';
                    else if (relY > h * 0.75) div.style.borderBottom = '2px solid var(--c-accent)';
                    else div.style.background = 'var(--c-accent)';
                };

                div.ondragleave = (e) => {
                    e.preventDefault(); e.stopPropagation();
                    div.style.background = (this.modeller.selection === obj.id) ? 'var(--c-border)' : 'transparent';
                    div.style.borderTop = 'none'; div.style.borderBottom = 'none';
                };

                div.ondrop = (e) => {
                    e.preventDefault(); e.stopPropagation();
                    div.style.background = (this.modeller.selection === obj.id) ? 'var(--c-border)' : 'transparent';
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
                    tog.style.cssText = 'font-size:10px;cursor:pointer;margin-right:5px;color:var(--c-text-dim);';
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
                nameSpan.innerText = emoji ? `${emoji} ${obj.id.replace(/_1$/, '')}` : obj.id;
                nameSpan.style.cssText = 'flex:1;pointer-events:none;';
                div.appendChild(nameSpan);

                // Color swatch (quick visual)
                if (obj.color) {
                    const swatch = document.createElement('span');
                    swatch.style.cssText = `display:inline-block;width:10px;height:10px;border-radius:2px;background:${obj.color};margin-right:4px;flex-shrink:0;border:1px solid var(--c-border);`;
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

                div.style.background = (this.modeller.selection === obj.id) ? 'var(--c-border)' : 'transparent';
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
        rootDrop.style.cssText = 'padding:10px;margin-top:10px;border:1px dashed var(--c-border);color:var(--c-text-dim);text-align:center;font-size:10px;border-radius:4px;';
        rootDrop.ondragover = (e) => { e.preventDefault(); rootDrop.style.borderColor = 'var(--c-text-dim)'; rootDrop.style.color = 'var(--c-text-dim)'; };
        rootDrop.ondragleave = () => { rootDrop.style.borderColor = 'var(--c-border)'; rootDrop.style.color = 'var(--c-text-dim)'; };
        rootDrop.ondrop = (e) => {
            e.preventDefault();
            const childId = e.dataTransfer.getData('text/plain');
            if (childId) this.modeller.reparentObject(childId, null);
            rootDrop.style.borderColor = 'var(--c-border)'; rootDrop.style.color = 'var(--c-text-dim)';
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
        headerRow.style.cssText = 'display:flex;gap:5px;margin-bottom:10px;border-bottom:1px solid var(--c-border);padding-bottom:10px;';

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
        lbl.style.cssText = 'font-size:12px;color:var(--c-text);font-weight:600;';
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
        box.style.cssText = 'background:var(--c-surface-2);border:1px solid var(--c-border);padding:20px;border-radius:5px;width:300px;max-height:400px;display:flex;flex-direction:column;';

        const title = document.createElement('h3');
        title.innerText = 'Open Scene';
        title.style.cssText = 'margin-top:0;color:var(--c-text);';
        box.appendChild(title);

        const list = document.createElement('div');
        list.style.cssText = 'flex:1;overflow-y:auto;margin-bottom:10px;border:1px solid var(--c-surface-2);background:#111;';

        files.forEach(f => {
            const item = document.createElement('div');
            item.innerText = f;
            item.style.cssText = 'padding:8px;cursor:pointer;color:var(--c-text);border-bottom:1px solid var(--c-surface-2);';
            item.onmouseover = () => { item.style.background = 'var(--c-surface-2)'; item.style.color = '#fff'; };
            item.onmouseout = () => { item.style.background = 'transparent'; item.style.color = 'var(--c-text)'; };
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
        toast.style.cssText = 'position:fixed;bottom:20px;right:20px;background:var(--c-accent);color:#fff;padding:10px 20px;border-radius:4px;z-index:300;box-shadow:0 2px 10px rgba(0,0,0,.5);font-family:Segoe UI,sans-serif;font-size:14px;';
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
