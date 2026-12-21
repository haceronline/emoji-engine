// src/studio/ui/StudioOverlay.js

class StudioOverlay {
    constructor(studio) {
        this.studio = studio;
        this.container = null;

        // References
        this.timelineScrubber = null;
        this.timeDisplay = null;
        this.inspectorContent = null;
        this.clipList = null;
        this.btnAutoKey = null;

        // CSS
        this._injectCSS();

        // DOM
        this._createDOM();
        this.refreshClipList();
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

    _createDOM() {
        this.container = document.createElement('div');
        this.container.id = 'studio-overlay';

        this._createLeftSidebar();
        this._createRightInspector();
        this._createTimeline();

        document.body.appendChild(this.container);
    }

    _createLeftSidebar() {
        this._injectLibraryCSS();
        let panel = document.createElement('div');
        panel.id = 'studio-sidebar-left';
        panel.className = 'studio-panel';

        // Header
        let header = document.createElement('div');
        header.className = 'studio-header';
        header.innerText = 'LIBRARY';
        panel.appendChild(header);

        // Search box — filters by name, tag or category.
        const search = document.createElement('input');
        search.type = 'text';
        search.placeholder = '🔍 Search clips, tags…';
        search.className = 'lib-search';
        search.value = this._librarySearch || '';
        search.oninput = (e) => { this._librarySearch = e.target.value; this._renderClipList(); };
        panel.appendChild(search);

        // List (categorised, scrollable)
        let list = document.createElement('div');
        list.className = 'studio-content';
        list.id = 'clip-list';
        this.clipList = list;
        this._renderClipList();
        panel.appendChild(list);

        // Footer (Buttons)
        let footer = document.createElement('div');
        footer.className = 'sidebar-footer';

        let btnNew = this._createBtn('New Clip', () => this.studio.createClip(), 'std-btn');
        let btnImport = this._createBtn('⇪ Import', () => this._importClip(), 'std-btn');
        let btnSave = this._createBtn('★ Save to Library', () => this.studio.saveToLibrary(), 'std-btn std-btn-primary');
        btnSave.style.gridColumn = '1 / span 2';
        let btnExport = this._createBtn('Export JSON', () => this.studio.exportClip(), 'std-btn');
        btnExport.style.gridColumn = '1 / span 2';

        footer.appendChild(btnNew);
        footer.appendChild(btnImport);
        footer.appendChild(btnSave);
        footer.appendChild(btnExport);
        panel.appendChild(footer);

        this.container.appendChild(panel);
    }

    _injectLibraryCSS() {
        if (document.getElementById('lib-css')) return;
        const s = document.createElement('style');
        s.id = 'lib-css';
        s.textContent = `
            .lib-search { width:100%; box-sizing:border-box; margin:0 0 8px; padding:6px 9px;
                background:#15171f; border:1px solid #2c3040; border-radius:6px; color:#cfd3e6;
                font-size:11px; font-family:var(--ag-font,sans-serif); }
            .lib-search:focus { outline:none; border-color:var(--c-accent,#5b7cfa); }
            .lib-cat { font:600 9px/1 var(--ag-font-display,monospace); letter-spacing:.14em;
                color:#5f667e; text-transform:uppercase; margin:11px 4px 5px; }
            .lib-item { position:relative; padding:6px 8px; border-radius:6px; cursor:pointer;
                margin-bottom:3px; border:1px solid transparent; }
            .lib-item:hover { background:#1b1e28; border-color:#2c3040; }
            .lib-item.active { background:#2b3a66; border-color:#4a6bd8; }
            .lib-item .lib-name { font-size:12px; color:#e2e4ee; display:block;
                white-space:nowrap; overflow:hidden; text-overflow:ellipsis; padding-right:42px; }
            .lib-item .lib-meta { font-size:9px; color:#6b7088; font-family:monospace; }
            .lib-item .lib-tags { font-size:9px; color:#7f86a8; margin-top:1px; }
            .lib-actions { position:absolute; right:5px; top:5px; display:none; gap:3px; }
            .lib-item:hover .lib-actions { display:flex; }
            .lib-actions button { background:#262a36; border:1px solid #3a3f50; color:#cdd2e6;
                border-radius:4px; font-size:10px; line-height:1; padding:2px 5px; cursor:pointer; }
            .lib-actions button:hover { background:#3a4156; color:#fff; }
            .lib-empty { color:#6b7088; font-size:11px; padding:14px 6px; text-align:center; }
        `;
        document.head.appendChild(s);
    }

    _createRightInspector() {
        let panel = document.createElement('div');
        panel.id = 'studio-inspector';
        panel.className = 'studio-panel';

        let header = document.createElement('div');
        header.className = 'studio-header';
        header.innerText = 'PROPERTIES';
        panel.appendChild(header);

        let content = document.createElement('div');
        content.className = 'studio-content';
        content.id = 'inspector-content';
        content.innerText = 'Select a joint...';
        this.inspectorContent = content;

        panel.appendChild(content);

        this.container.appendChild(panel);
    }

    _createTimeline() {
        let panel = document.createElement('div');
        panel.id = 'studio-timeline';
        panel.className = 'studio-panel';

        // Controls row
        let controls = document.createElement('div');
        controls.className = 'timeline-controls';

        // Transport
        controls.appendChild(this._createIconBtn('&#9664;&#9664;', () => this.studio.seek(0)));   // Start
        controls.appendChild(this._createIconBtn('&#9664;',        () => this.studio.step(-1)));  // Step Back
        controls.appendChild(this._createIconBtn('&#9658;',        () => this.studio.togglePlay())); // Play/Pause
        controls.appendChild(this._createIconBtn('&#9654;&#10072;',() => this.studio.step(1)));   // Step Fwd

        // Time display
        let timeDisp = document.createElement('span');
        timeDisp.style.fontFamily = 'monospace';
        timeDisp.style.marginLeft = '10px';
        timeDisp.innerText = '000 / 060';
        this.timeDisplay = timeDisp;
        controls.appendChild(timeDisp);

        let spacer = document.createElement('div');
        spacer.style.flex = '1';
        controls.appendChild(spacer);

        // ── Playback speed (slow-mo for reviewing fast clips) ─────────────
        let speedWrap = document.createElement('div');
        speedWrap.style.cssText = 'display:flex;align-items:center;gap:6px;margin-right:12px;';
        let speedLabel = document.createElement('span');
        speedLabel.style.cssText = 'font:600 9px/1 var(--ag-font-display,monospace);letter-spacing:.1em;color:#6f7891;';
        speedLabel.innerText = 'SPEED';
        let speedVal = document.createElement('span');
        speedVal.style.cssText = 'font-family:monospace;font-size:11px;color:#c8cbe0;min-width:34px;text-align:right;';
        speedVal.innerText = '1.00×';
        let speedSlider = document.createElement('input');
        speedSlider.type = 'range';
        speedSlider.min = '0.25'; speedSlider.max = '1'; speedSlider.step = '0.05';
        speedSlider.value = String(this.studio.playbackSpeed || 1);
        speedSlider.style.cssText = 'width:96px;accent-color:var(--c-accent,#5b7cfa);cursor:pointer;';
        speedSlider.title = 'Preview playback speed';
        speedSlider.oninput = (e) => {
            const v = Number(e.target.value);
            this.studio.setPlaybackSpeed(v);
            speedVal.innerText = v.toFixed(2) + '×';
        };
        speedWrap.appendChild(speedLabel);
        speedWrap.appendChild(speedSlider);
        speedWrap.appendChild(speedVal);
        controls.appendChild(speedWrap);

        // Auto Key
        let autoKeyBtn = this._createIconBtn('&#9679; REC', () => this.studio.toggleAutoKey());
        autoKeyBtn.id = 'btn-autokey';
        autoKeyBtn.style.fontSize = '12px';
        this.btnAutoKey = autoKeyBtn;
        controls.appendChild(autoKeyBtn);

        panel.appendChild(controls);

        // ─────────────────────────────────────────────
        //  Track area — scrubber + keyframe diamonds
        // ─────────────────────────────────────────────
        let trackArea = document.createElement('div');
        trackArea.className = 'timeline-track-area';
        trackArea.style.position = 'relative';
        trackArea.style.overflow = 'hidden';

        // Keyframe markers layer (rendered beneath the playhead)
        let markersLayer = document.createElement('div');
        markersLayer.id = 'timeline-markers';
        markersLayer.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;pointer-events:none;';
        trackArea.appendChild(markersLayer);
        this.markersLayer = markersLayer;

        // Playhead scrubber
        let scrubber = document.createElement('div');
        scrubber.id = 'timeline-scrubber';
        let head = document.createElement('div');
        head.id = 'timeline-scrubber-head';
        scrubber.appendChild(head);
        trackArea.appendChild(scrubber);
        this.timelineScrubber = scrubber;

        this.trackArea = trackArea;
        this._markerDrag = null;   // active dopesheet drag state

        // Drag-to-seek on the empty track (mousedown + mousemove on document).
        let _scrubbing = false;
        trackArea.addEventListener('mousedown', (e) => {
            if (this._markerDrag) return;   // a keyframe drag owns this gesture
            _scrubbing = true;
            this._handleScrub(e, trackArea);
            e.preventDefault();
        });
        document.addEventListener('mousemove', (e) => {
            if (this._markerDrag) { this._dragMarker(e); return; }
            if (_scrubbing) this._handleScrub(e, trackArea);
        });
        document.addEventListener('mouseup', (e) => {
            if (this._markerDrag) { this._endMarkerDrag(e); }
            _scrubbing = false;
        });

        panel.appendChild(trackArea);
        this.container.appendChild(panel);
    }

    _handleScrub(e, trackArea) {
        const rect = trackArea.getBoundingClientRect();
        const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        this.studio.seek(pct);
    }

    _timeFromClientX(clientX) {
        const rect = this.trackArea.getBoundingClientRect();
        const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        return pct * Math.max(0.01, this.studio.duration || 1);
    }

    // ── Dopesheet markers (interactive) ──────────────────────────────────────
    // Each diamond is a keyframe time across all tracks: click = seek, drag =
    // move all keys at that time, right-click = delete them.
    _refreshKeyframeMarkers() {
        if (!this.markersLayer) return;
        if (this._markerDrag) return;   // don't rebuild mid-drag
        const clip = this.studio.clip;
        const duration = Math.max(0.01, this.studio.duration || 1);

        const timesSet = new Set();
        if (clip && clip.tracks && typeof clip.tracks === 'object') {
            for (const track in clip.tracks) {
                const keys = clip.tracks[track];
                if (Array.isArray(keys)) keys.forEach(k => {
                    const t = (typeof k.t === 'number') ? k.t : (typeof k.time === 'number' ? k.time : null);
                    if (t !== null) timesSet.add(+t.toFixed(4));
                });
            }
        }

        const times = Array.from(timesSet).sort((a, b) => a - b);
        const currentHash = times.join(',');
        if (this._lastMarkerHash === currentHash) { this._highlightMarkers(); return; }
        this._lastMarkerHash = currentHash;

        this.markersLayer.innerHTML = '';
        this._markerEls = [];
        times.forEach((t) => {
            const pct = t / duration;
            const marker = document.createElement('div');
            marker.dataset.t = String(t);
            marker.style.cssText = `
                position:absolute; left:${(pct * 100).toFixed(2)}%; top:50%;
                transform:translate(-50%,-50%) rotate(45deg);
                width:10px; height:10px; background:#ffcc00; border:1px solid #1a1a1a;
                border-radius:2px; pointer-events:auto; cursor:grab; opacity:0.92;
                box-shadow:0 1px 3px rgba(0,0,0,.5);
            `;
            marker.addEventListener('mousedown', (e) => this._beginMarkerDrag(e, t, marker));
            marker.addEventListener('contextmenu', (e) => {
                e.preventDefault();
                this.studio.removeKeysAtTime(t);
                this._lastMarkerHash = null;  // force rebuild
            });
            this.markersLayer.appendChild(marker);
            this._markerEls.push(marker);
        });
        this._highlightMarkers();
    }

    // Brighten the diamond sitting under the playhead.
    _highlightMarkers() {
        if (!this._markerEls) return;
        const ct = this.studio.currentTime;
        this._markerEls.forEach((m) => {
            const t = parseFloat(m.dataset.t);
            const near = Math.abs(t - ct) < 0.03;
            m.style.background = near ? '#7fd6ff' : '#ffcc00';
            m.style.width = m.style.height = near ? '12px' : '10px';
        });
    }

    _beginMarkerDrag(e, t, el) {
        e.preventDefault();
        e.stopPropagation();
        el.style.cursor = 'grabbing';
        this._markerDrag = { origTime: t, el, moved: false, newTime: t };
        this.studio.seek(t / Math.max(0.01, this.studio.duration || 1));
    }

    _dragMarker(e) {
        const d = this._markerDrag;
        if (!d) return;
        const nt = this._timeFromClientX(e.clientX);
        d.newTime = nt;
        if (Math.abs(nt - d.origTime) > 0.005) d.moved = true;
        const pct = nt / Math.max(0.01, this.studio.duration || 1);
        d.el.style.left = (pct * 100).toFixed(2) + '%';
        this.studio.seek(pct);
    }

    _endMarkerDrag() {
        const d = this._markerDrag;
        this._markerDrag = null;
        if (!d) return;
        d.el.style.cursor = 'grab';
        if (d.moved) {
            this.studio.moveKeysAtTime(d.origTime, d.newTime);
            this._lastMarkerHash = null;   // rebuild at the new position
        }
    }

    _createBtn(text, onClick, className) {
        let btn = document.createElement('button');
        btn.innerText = text;
        btn.className = className || '';
        btn.onclick = onClick;
        return btn;
    }

    flashToast(msg) {
        let t = document.getElementById('studio-toast');
        if (!t) {
            t = document.createElement('div');
            t.id = 'studio-toast';
            t.style.cssText = `position:fixed;left:50%;top:64px;transform:translateX(-50%);z-index:2000;
                background:rgba(20,23,30,.95);border:1px solid #4af;color:#cfe6ff;padding:9px 18px;
                border-radius:8px;font-size:13px;font-weight:600;font-family:var(--ag-font,sans-serif);
                pointer-events:none;opacity:0;transition:opacity .2s;`;
            document.body.appendChild(t);
        }
        t.textContent = msg;
        t.style.opacity = '1';
        clearTimeout(this._toastTimer);
        this._toastTimer = setTimeout(() => { t.style.opacity = '0'; }, 1600);
    }

    _createIconBtn(html, onClick) {
        let btn = document.createElement('button');
        btn.innerHTML = html;
        btn.className = 'btn-icon';
        btn.onclick = onClick;
        return btn;
    }

    // --- Updates ---

    update() {
        if (!this.studio.enabled) return;

        // 1. Time display + playhead position
        const frames = Math.floor(this.studio.currentTime * 60);
        const totalFrames = Math.floor(this.studio.duration * 60);
        this.timeDisplay.innerText = `${frames.toString().padStart(3, '0')} / ${totalFrames}`;

        const pct = this.studio.currentTime / Math.max(0.1, this.studio.duration || 0.1);
        this.timelineScrubber.style.left = (pct * 100) + '%';

        // 2. Keyframe diamond markers
        this._refreshKeyframeMarkers();

        // 3. Inspector
        this._updateInspector();

        // 4. AutoKey state styling
        if (this.studio.autoKey) this.btnAutoKey.classList.add('active');
        else this.btnAutoKey.classList.remove('active');
    }

    _updateInspector() {
        const clip = this.studio.clip;
        if (!clip) {
            this.inspectorContent.innerHTML = `<div style="color:#8aa; font-size:12px; line-height:1.5">
                No clip selected.<br><br>
                1. Click <b>New Clip</b><br>
                2. Select a joint in viewport<br>
                3. Move gizmo or edit XYZ<br>
                4. Press Play to preview loop
            </div>`;
            return;
        }

        const clipKey = this.studio.currentClipName || '';
        const selectedId = this.studio.selection ? this.studio.selection.id : '';
        const procedural = typeof clip.getEditableParams === 'function';
        const modeKey = `${clipKey}|${selectedId}|${procedural ? 'proc' : 'key'}`;
        const currentMode = this.inspectorContent.getAttribute('data-mode');
        if (currentMode !== modeKey) {
            this.inspectorContent.setAttribute('data-mode', modeKey);
            this.inspectorContent.innerHTML = '';

            let clipHeader = document.createElement('div');
            clipHeader.innerHTML = `<b>${clipKey || 'Clip'}</b>`;
            clipHeader.style.marginBottom = '10px';
            clipHeader.className = 'inspector-header';
            this.inspectorContent.appendChild(clipHeader);

            this._createClipMetaFields(clip, procedural);

            let divider = document.createElement('div');
            divider.style.margin = '10px 0';
            divider.style.borderTop = '1px solid #333';
            this.inspectorContent.appendChild(divider);

            if (procedural) {
                let msg = document.createElement('div');
                msg.style.color = '#9aa';
                msg.style.fontSize = '12px';
                msg.style.lineHeight = '1.5';
                msg.innerHTML = `This is a built-in procedural clip.<br><br>
                    To author custom animation:<br>
                    1. Click <b>New Clip</b><br>
                    2. Pick a rig channel<br>
                    3. Edit X/Y/Z — keys are added automatically`;
                this.inspectorContent.appendChild(msg);

                // Bake: convert this procedural motion into editable keyframes —
                // the fast way to start from a good walk/run and tweak it.
                const bakeBtn = this._createBtn('⚙ Bake to Editable', () => this.studio.bakeCurrentClip(), 'std-btn std-btn-primary');
                bakeBtn.style.width = '100%';
                bakeBtn.style.marginTop = '10px';
                bakeBtn.title = 'Sample this clip into an editable keyframe clip (body + arms)';
                this.inspectorContent.appendChild(bakeBtn);

                const createBtn = this._createBtn('+ Blank Clip', () => this.studio.createClip(), 'std-btn');
                createBtn.style.width = '100%';
                createBtn.style.marginTop = '6px';
                this.inspectorContent.appendChild(createBtn);
                return;
            }

            // Rig channel grid — the whole body is reachable here (not just
            // raycaster-pickable leg joints).
            this._createChannelGrid();

            const sel = this.studio.selection;
            if (!sel) {
                let help = document.createElement('div');
                help.style.color = '#9aa';
                help.style.fontSize = '12px';
                help.style.lineHeight = '1.5';
                help.style.marginTop = '8px';
                help.innerHTML = `Pick a rig channel above to keyframe it.<br><br><small>Edits auto-key at the playhead. ● marks channels that already have keys.</small>`;
                this.inspectorContent.appendChild(help);
                return;
            }

            const isScalar = sel.type === 'scalar';
            let h = document.createElement('div');
            h.innerHTML = `<b>${sel.label || selectedId}</b> <span style="font-size:10px; color:#888">${isScalar ? 'Scalar' : 'Vector'}</span>`;
            h.style.margin = '10px 0';
            h.className = 'inspector-header';
            this.inspectorContent.appendChild(h);

            if (isScalar) this._createScalarInput(selectedId);
            else this._createVectorInput('Value', selectedId, 'pos');

            this._createEaseControl();
        }

        if (!procedural && this.studio.selection) {
            let pose = this.studio.game.character.animator.pose;
            let val = this.studio._getPoseValue(pose, this.studio.selection.id);
            if (val != null) {
                if (this.studio.selection.type === 'scalar') this._updateScalarInput(val);
                else this._updateVectorInput('pos', val);
            }
            this._updateEaseControl();
        }
    }

    // Per-key interpolation control + delete, for the selected channel's key at
    // the playhead. The "curve" of an animation is where its punch lives.
    _createEaseControl() {
        const wrap = document.createElement('div');
        wrap.style.cssText = 'margin-top:12px;border-top:1px solid #2a2d3a;padding-top:10px;';

        const lbl = document.createElement('div');
        lbl.className = 'prop-label';
        lbl.id = 'ease-label';
        lbl.style.marginBottom = '5px';
        lbl.innerText = 'Interpolation (key @ playhead)';
        wrap.appendChild(lbl);

        const row = document.createElement('div');
        row.style.cssText = 'display:flex;gap:6px;align-items:center;';

        const sel = document.createElement('select');
        sel.id = 'ease-select';
        sel.style.cssText = 'flex:1;background:#1a1c24;border:1px solid #353a4a;color:#cfd3e6;font-size:11px;padding:4px 6px;border-radius:4px;';
        [['spline', 'Spline (smooth)'], ['linear', 'Linear'], ['easeIn', 'Ease In'], ['easeOut', 'Ease Out'], ['easeInOut', 'Ease In-Out'], ['step', 'Step (hold)']]
            .forEach(([v, label]) => {
                const o = document.createElement('option'); o.value = v; o.textContent = label; sel.appendChild(o);
            });
        sel.onchange = (e) => { this.studio.setSelectionEase(e.target.value); };
        row.appendChild(sel);

        const del = document.createElement('button');
        del.id = 'ease-delkey';
        del.className = 'std-btn';
        del.textContent = '✕ Key';
        del.title = 'Delete the key at the playhead';
        del.style.fontSize = '10px';
        del.onclick = () => { this.studio.deleteSelectionKey(); };
        row.appendChild(del);

        wrap.appendChild(row);
        this.inspectorContent.appendChild(wrap);
        this._easeSelect = sel;
        this._easeDel = del;
        this._easeLabel = lbl;
    }

    // Reflect whether a key exists at the playhead and its current ease mode.
    _updateEaseControl() {
        if (!this._easeSelect || document.activeElement === this._easeSelect) return;
        const key = this.studio.currentSelectionKey();
        const has = !!key;
        this._easeSelect.disabled = !has;
        this._easeDel.disabled = !has;
        this._easeSelect.style.opacity = has ? '1' : '0.4';
        this._easeDel.style.opacity = has ? '1' : '0.4';
        if (has) {
            const mode = (typeof key.ease === 'string') ? key.ease : 'spline';
            if (this._easeSelect.value !== mode) this._easeSelect.value = mode;
            this._easeLabel.innerText = 'Interpolation (key @ playhead)';
        } else {
            this._easeLabel.innerText = 'Interpolation — no key here';
        }
    }

    // Grouped grid of riggable channels. Clicking selects a channel for keying.
    _createChannelGrid() {
        const wrap = document.createElement('div');
        const groups = {};
        Studio.RIG_CHANNELS.forEach((c) => { (groups[c.group] = groups[c.group] || []).push(c); });
        const selId = this.studio.selection ? this.studio.selection.id : '';
        const tracks = (this.studio.clip && this.studio.clip.tracks) || {};

        Object.keys(groups).forEach((g) => {
            const gl = document.createElement('div');
            gl.textContent = g;
            gl.style.cssText = 'font:600 9px/1 var(--ag-font-display,monospace);letter-spacing:.12em;color:#6f7891;margin:9px 0 4px;';
            wrap.appendChild(gl);

            const grid = document.createElement('div');
            grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
            groups[g].forEach((c) => {
                const b = document.createElement('button');
                const active = (c.id === selId);
                b.className = 'std-btn' + (active ? ' std-btn-primary' : '');
                const keyed = Array.isArray(tracks[c.id]) && tracks[c.id].length > 0;
                b.textContent = (keyed ? '● ' : '') + c.label;
                b.style.fontSize = '10px';
                b.style.padding = '4px 6px';
                b.title = c.id;
                b.onclick = () => {
                    this.studio.selectChannel(c.id);
                    this.inspectorContent.setAttribute('data-mode', '');  // force rebuild
                    this._updateInspector();
                };
                grid.appendChild(b);
            });
            wrap.appendChild(grid);
        });
        this.inspectorContent.appendChild(wrap);
    }

    _createScalarInput(id) {
        const group = document.createElement('div');
        group.className = 'prop-group';
        const lbl = document.createElement('div');
        lbl.className = 'prop-label';
        lbl.innerText = 'Value (rad)';
        group.appendChild(lbl);

        const row = document.createElement('div');
        row.style.cssText = 'display:flex;gap:8px;align-items:center;';
        const inp = document.createElement('input');
        inp.type = 'number'; inp.className = 'input-box'; inp.id = 'inp-scalar';
        inp.step = '0.05'; inp.style.width = '64px';
        const slider = document.createElement('input');
        slider.type = 'range'; slider.id = 'inp-scalar-slider';
        slider.min = '-3.14'; slider.max = '3.14'; slider.step = '0.02'; slider.style.flex = '1';
        slider.style.accentColor = 'var(--c-accent,#5b7cfa)';
        inp.onchange = (e) => { slider.value = e.target.value; this.studio.setSelectionScalar(parseFloat(e.target.value)); };
        slider.oninput = (e) => { inp.value = parseFloat(e.target.value).toFixed(2); this.studio.setSelectionScalar(parseFloat(e.target.value)); };
        row.appendChild(inp); row.appendChild(slider);
        group.appendChild(row);
        this.inspectorContent.appendChild(group);
    }

    _updateScalarInput(val) {
        const el = document.getElementById('inp-scalar');
        const sl = document.getElementById('inp-scalar-slider');
        if (el && document.activeElement !== el) el.value = Number(val).toFixed(2);
        if (sl && document.activeElement !== sl) sl.value = Number(val);
    }

    _createClipMetaFields(clip, procedural) {
        const row = document.createElement('div');
        row.style.display = 'grid';
        row.style.gridTemplateColumns = '1fr auto';
        row.style.gap = '6px';
        row.style.alignItems = 'center';
        row.style.marginBottom = '8px';

        const nameInp = document.createElement('input');
        nameInp.type = 'text';
        nameInp.className = 'input-box';
        nameInp.value = this.studio.currentClipName || '';
        nameInp.disabled = procedural;
        nameInp.title = procedural ? 'Procedural clips cannot be renamed here.' : 'Clip name';
        nameInp.onchange = (e) => {
            if (!this.studio.renameCurrentClip(e.target.value)) {
                e.target.value = this.studio.currentClipName || '';
            }
            this.refreshClipList();
        };
        row.appendChild(nameInp);

        const kind = document.createElement('span');
        kind.style.fontSize = '10px';
        kind.style.color = '#888';
        kind.innerText = procedural ? 'PROCEDURAL' : 'KEYFRAME';
        row.appendChild(kind);
        this.inspectorContent.appendChild(row);

        const durationRow = document.createElement('div');
        durationRow.style.display = 'flex';
        durationRow.style.alignItems = 'center';
        durationRow.style.justifyContent = 'space-between';
        durationRow.style.marginBottom = '8px';
        durationRow.innerHTML = `<span style="font-size:11px; color:#aaa">Duration (sec)</span>`;
        const durationInp = document.createElement('input');
        durationInp.type = 'number';
        durationInp.className = 'input-box';
        durationInp.step = '0.1';
        durationInp.min = '0.1';
        durationInp.style.width = '80px';
        durationInp.value = Number(this.studio.duration || clip.duration || 2).toFixed(2);
        durationInp.onchange = (e) => this.studio.setClipDuration(parseFloat(e.target.value));
        durationRow.appendChild(durationInp);
        this.inspectorContent.appendChild(durationRow);

        const loopRow = document.createElement('div');
        loopRow.style.display = 'flex';
        loopRow.style.alignItems = 'center';
        loopRow.style.gap = '8px';
        loopRow.style.marginBottom = '8px';
        const loopChk = document.createElement('input');
        loopChk.type = 'checkbox';
        loopChk.checked = !!this.studio.loop;
        loopChk.onchange = (e) => this.studio.setLoop(e.target.checked);
        const loopLabel = document.createElement('span');
        loopLabel.style.fontSize = '11px';
        loopLabel.style.color = '#aaa';
        loopLabel.innerText = 'Loop';
        loopRow.appendChild(loopChk);
        loopRow.appendChild(loopLabel);
        this.inspectorContent.appendChild(loopRow);

        if (!procedural) {
            const addKeyBtn = this._createBtn('Add Key @ Time', () => this.studio.addCurrentSelectionKey(), 'std-btn');
            addKeyBtn.style.width = '100%';
            this.inspectorContent.appendChild(addKeyBtn);
        }
    }

    _createParamInput(param) {
        const container = document.createElement('div');
        container.style.marginBottom = '10px';

        // Check for SECTION type
        if (param.type === 'section') {
            const header = document.createElement('h3');
            header.textContent = param.label;
            header.style.color = '#FFA500'; // Orange/Gold
            header.style.fontSize = '12px';
            header.style.textTransform = 'uppercase';
            header.style.borderBottom = '1px solid #444';
            header.style.paddingBottom = '4px';
            header.style.marginTop = '15px';
            header.style.marginBottom = '5px';
            container.appendChild(header);
            this.inspectorContent.appendChild(container);
            return container;
        }

        const label = document.createElement('label');
        label.textContent = param.label;
        label.style.display = 'block';
        label.style.marginBottom = '4px';
        label.style.fontSize = '12px';
        label.style.color = '#aaa';
        container.appendChild(label);

        let row = document.createElement('div');
        row.style.display = 'flex';
        row.style.alignItems = 'center';
        row.style.gap = '8px';

        if (param.type === 'number') {
            // Text Input
            let inp = document.createElement('input');
            inp.type = 'number';
            inp.className = 'input-box';
            inp.style.width = '50px'; // Fixed smaller width
            inp.value = param.value;
            inp.step = param.step || 0.1;

            // Slider
            let slider = document.createElement('input');
            slider.type = 'range';
            slider.style.flex = '1'; // Take remaining space
            slider.min = param.min !== undefined ? param.min : 0;
            slider.max = param.max !== undefined ? param.max : 10;
            slider.step = param.step || 0.1;
            slider.value = param.value;

            // Sync
            inp.oninput = (e) => {
                let val = parseFloat(e.target.value);
                slider.value = val;
                param.onChange(val);
            };

            slider.oninput = (e) => {
                let val = parseFloat(e.target.value);
                inp.value = val;
                param.onChange(val);
            };

            row.appendChild(inp);
            row.appendChild(slider);
        }

        container.appendChild(row);
        this.inspectorContent.appendChild(container);
    }

    _createVectorInput(label, id, prefix) {
        let group = document.createElement('div');
        group.className = 'prop-group';

        let lbl = document.createElement('div');
        lbl.className = 'prop-label';
        lbl.innerText = label;
        group.appendChild(lbl);

        let row = document.createElement('div');
        row.className = 'prop-row';

        ['x', 'y', 'z'].forEach(axis => {
            let inp = document.createElement('input');
            inp.type = 'number'; // or text
            inp.className = 'input-box';
            inp.id = `inp-${prefix}-${axis}`;
            inp.step = '0.1';
            inp.onchange = (e) => this.studio.setSelectionValue(axis, parseFloat(e.target.value));
            // Optional: Bind input to logic
            row.appendChild(inp);
        });

        group.appendChild(row);
        this.inspectorContent.appendChild(group);
    }

    _updateVectorInput(prefix, vec) {
        ['x', 'y', 'z'].forEach(axis => {
            let el = document.getElementById(`inp-${prefix}-${axis}`);
            if (el && document.activeElement !== el) {
                const v = typeof vec[axis] === 'number' ? vec[axis] : 0;
                el.value = v.toFixed(2);
            }
        });
    }

    // Categorised, searchable library browser.
    _renderClipList() {
        if (!this.clipList) return;
        this.clipList.innerHTML = '';

        const q = (this._librarySearch || '').trim().toLowerCase();
        const catalog = this.studio.libraryCatalog();
        const filtered = catalog.filter((e) => {
            if (!q) return true;
            return e.name.toLowerCase().includes(q)
                || e.category.toLowerCase().includes(q)
                || (e.tags || []).some((t) => t.toLowerCase().includes(q));
        });

        if (filtered.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'lib-empty';
            empty.textContent = q ? `No clips match “${this._librarySearch}”.` : 'No clips yet.';
            this.clipList.appendChild(empty);
            return;
        }

        const ORDER = ['Locomotion', 'Idle', 'Gestures', 'Combat', 'Custom', 'Imported', 'Other'];
        const groups = {};
        filtered.forEach((e) => { (groups[e.category] = groups[e.category] || []).push(e); });
        const cats = Object.keys(groups).sort((a, b) => {
            const ia = ORDER.indexOf(a), ib = ORDER.indexOf(b);
            return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
        });

        cats.forEach((cat) => {
            const h = document.createElement('div');
            h.className = 'lib-cat';
            h.textContent = `${cat} · ${groups[cat].length}`;
            this.clipList.appendChild(h);
            groups[cat].forEach((e) => this._renderLibItem(e));
        });
    }

    _renderLibItem(e) {
        const item = document.createElement('div');
        item.className = 'lib-item' + (e.name === this.studio.currentClipName ? ' active' : '');

        const kindIcon = e.kind === 'builtin' ? '⚙' : (e.kind === 'library' ? '★' : '✎');
        const name = document.createElement('div');
        name.className = 'lib-name';
        name.innerHTML = `${kindIcon} ${e.name}`;
        item.appendChild(name);

        const meta = document.createElement('div');
        meta.className = 'lib-meta';
        meta.textContent = e.editable
            ? `${e.frames}f · ${Number(e.duration).toFixed(1)}s${e.savedToLibrary ? ' · saved' : ''}`
            : 'procedural';
        item.appendChild(meta);

        if (e.tags && e.tags.length) {
            const tags = document.createElement('div');
            tags.className = 'lib-tags';
            tags.textContent = e.tags.map((t) => `#${t}`).join(' ');
            item.appendChild(tags);
        }

        // Hover actions
        const actions = document.createElement('div');
        actions.className = 'lib-actions';
        const act = (label, title, fn) => {
            const b = document.createElement('button');
            b.textContent = label; b.title = title;
            b.onclick = (ev) => { ev.stopPropagation(); fn(); };
            actions.appendChild(b);
        };
        act('⧉', 'Duplicate', () => { this.studio.duplicateClip(e.name); this._renderClipList(); });
        if (e.editable) {
            if (e.savedToLibrary) {
                act('#', 'Edit tags', () => this._editTags(e));
                act('🗑', 'Remove from library', () => {
                    if (confirm(`Remove "${e.name}" from the shared library?`)) this.studio.removeFromLibrary(e.name);
                });
            } else {
                act('★', 'Save to library', () => {
                    this.studio.selectClip(e.name);
                    this.studio.saveToLibrary();
                    this._renderClipList();
                });
            }
        }
        item.appendChild(actions);

        item.onclick = () => { this.studio.selectClip(e.name); this._renderClipList(); };
        this.clipList.appendChild(item);
    }

    _editTags(e) {
        const current = (e.tags || []).join(', ');
        const next = prompt(`Tags for "${e.name}" (comma-separated):`, current);
        if (next !== null) this.studio.setClipTags(e.name, next);
    }

    _importClip() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json,application/json';
        input.onchange = () => {
            const file = input.files && input.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
                const res = this.studio.importClipJSON(String(reader.result));
                if (res.ok) this.flashToast(`⇪ Imported "${res.name}"`);
                else this.flashToast(`Import failed: ${res.error}`);
            };
            reader.readAsText(file);
        };
        input.click();
    }

    refreshClipList() {
        this._renderClipList();
    }
}

if (typeof window !== 'undefined') {
    window.StudioOverlay = StudioOverlay;
}
