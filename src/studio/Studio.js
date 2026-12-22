// src/studio/Studio.js

class Studio {
    constructor(game) {
        this.game = game;
        this.enabled = false;

        // Tools
        this.raycaster = new Raycaster(game.camera);
        this.gizmo = new Gizmo();

        // State
        this.selection = null; // { id: 'leftLeg.kneePos', pos: Vector }
        this.isDragging = false;
        this.dragStartMouse = createVector(0, 0);
        this.dragStartVal = null; // Original value of selected property

        // Timeline
        this.isPlaying = false;
        this.currentTime = 0;
        this.loop = true;
        this.duration = 2.0; // Default Clip Duration
        this.autoKey = true;

        // Clip Management
        this.currentClipName = '';
        this.clip = null;
        this.clipCounter = 0;
        this._zeroVelocity = createVector(0, 0, 0);

        // Preview playback speed (1 = real time). Drives animator.timeScale so
        // fast clips (RUN, CELEBRATE, PICKUP) can be reviewed in slow motion.
        this.playbackSpeed = 1.0;

        // Initial setup: select existing active clip, but don't create synthetic clips.
        const active = this.game.character.animator.activeClip;
        if (active && active.name) {
            this.selectClip(active.name);
        } else {
            const names = this.game.character.animator.getAllClipNames();
            if (names.length > 0) this.selectClip(names[0]);
        }

        // UI Overlay
        this.overlay = new StudioOverlay(this);
    }

    // --- Clip Management ---

    selectClip(name) {
        if (this.game.character.animator.clips[name]) {
            this.currentClipName = name;
            if (this.clip !== this.game.character.animator.clips[name]) { this._past = []; this._next = []; }
            this.clip = this.game.character.animator.clips[name];
            if (typeof AGContracts !== 'undefined' && this.clip && typeof this.clip.toJSON === 'function') {
                AGContracts.assertAnimationClip(this.clip.toJSON(), 'Studio.selectClip');
            }

            // If it's a procedural clip, we might treat it differently (read-only?)
            // For now, just play it.
            this.game.character.animator.play(name);
            this.duration = Math.max(0.1, this.clip.duration || 2.0); // Fallback
            this.loop = (this.clip.loop !== undefined) ? this.clip.loop : true;
            this.currentTime = 0;
            // Re-apply the chosen speed so review pacing persists across clips.
            this._applyPlaybackSpeed();

            if (this.overlay) this.overlay.refreshClipList();
        }
    }

    // Set preview playback speed (e.g. 0.25 = quarter speed for inspection).
    setPlaybackSpeed(s) {
        this.playbackSpeed = Math.max(0.05, Number(s) || 1);
        this._applyPlaybackSpeed();
    }

    _applyPlaybackSpeed() {
        const anim = this.game && this.game.character && this.game.character.animator;
        if (anim) anim.timeScale = this.playbackSpeed;
    }

    createClip() {
        this.clipCounter += 1;
        let name = `Clip_${this.clipCounter}`;
        while (this.game.character.animator.clips[name]) {
            this.clipCounter += 1;
            name = `Clip_${this.clipCounter}`;
        }
        let newClip = new KeyframeClip({ anatomy: CONFIG.anatomy }, { name: name, duration: 2.0, loop: true, tracks: {} });

        this.game.character.animator.addClip(name, newClip);
        this.selectClip(name);
    }

    generateProceduralClip() {
        if (this.game.activeContext === 'DRIFT') {
            this._generateCarClip();
        } else {
            this._generateWalkerClip();
        }
    }

    _generateCarClip() {
        let name = 'CarSpin_' + Math.floor(Math.random() * 100);
        let duration = 2.0;
        let clip = new KeyframeClip({ anatomy: CONFIG.anatomy }, { name: name, duration: duration, tracks: {} });

        const addKey = (track, time, val) => {
            if (!clip.tracks[track]) clip.tracks[track] = [];
            clip.tracks[track].push({ t: time, v: val });
        };

        // spin 360
        addKey('bodyRot', 0.0, createVector(0, 0, 0));
        addKey('bodyRot', 1.0, createVector(0, PI, 0));
        addKey('bodyRot', 2.0, createVector(0, TWO_PI, 0));

        // Bounce
        addKey('bodyPos', 0.0, createVector(0, 0, 0));
        addKey('bodyPos', 0.5, createVector(0, -20, 0)); // Up (Y- is up in Car logic?) No, Car draws with -height/2.
        addKey('bodyPos', 1.0, createVector(0, 0, 0));

        this.game.character.animator.addClip(name, clip);
        this.selectClip(name);
    }

    _generateWalkerClip() {
        let name = 'ProcWalk_' + Math.floor(Math.random() * 100);
        let duration = 1.0; // 1 second cycle
        let clip = new KeyframeClip({ anatomy: CONFIG.anatomy }, { name: name, duration: duration, tracks: {} });

        // Generate Keyframes (Simple Walk Cycle)
        // 0.0: Left Fwd, Right Back
        // 0.5: Right Fwd, Left Back
        // 1.0: Left Fwd (Loop)

        const addKey = (track, time, val) => {
            if (!clip.tracks[track]) clip.tracks[track] = [];
            clip.tracks[track].push({ t: time, v: val });
        };

        // Hips (Forward/Back Swing)
        let stride = 0.5; // Radians

        // Left Leg
        addKey('leftLeg.hipRot', 0.0, createVector(-stride, 0, 0));
        addKey('leftLeg.hipRot', 0.5, createVector(stride, 0, 0));
        addKey('leftLeg.hipRot', 1.0, createVector(-stride, 0, 0));

        // Right Leg
        addKey('rightLeg.hipRot', 0.0, createVector(stride, 0, 0));
        addKey('rightLeg.hipRot', 0.5, createVector(-stride, 0, 0));
        addKey('rightLeg.hipRot', 1.0, createVector(stride, 0, 0));

        // Knees (Bend when moving forward/up)
        // Simple approximation
        addKey('leftLeg.kneeRot', 0.0, createVector(0.1, 0, 0));
        addKey('leftLeg.kneeRot', 0.25, createVector(0.5, 0, 0)); // Lift
        addKey('leftLeg.kneeRot', 0.5, createVector(0.1, 0, 0));

        addKey('rightLeg.kneeRot', 0.5, createVector(0.1, 0, 0));
        addKey('rightLeg.kneeRot', 0.75, createVector(0.5, 0, 0)); // Lift
        addKey('rightLeg.kneeRot', 1.0, createVector(0.1, 0, 0));

        // Arms (Opposite to legs)
        addKey('leftArm.shoulderRot', 0.0, createVector(stride, 0, 0));
        addKey('leftArm.shoulderRot', 0.5, createVector(-stride, 0, 0));
        addKey('leftArm.shoulderRot', 1.0, createVector(stride, 0, 0));

        addKey('rightArm.shoulderRot', 0.0, createVector(-stride, 0, 0));
        addKey('rightArm.shoulderRot', 0.5, createVector(stride, 0, 0));
        addKey('rightArm.shoulderRot', 1.0, createVector(-stride, 0, 0));

        this.game.character.animator.addClip(name, clip);
        this.selectClip(name);
    }

    // ── Bake procedural → keyframe ───────────────────────────────────────────
    // Sample the current clip (e.g. WALK/RUN/CELEBRATE) into an editable
    // KeyframeClip: body + legs come from evaluate(), arms from the renderer's
    // stateArm() so the upper body is captured too. The result is a faithful,
    // fully-editable starting point — no more authoring from an empty clip.
    bakeCurrentClip() {
        const src = this.clip;
        if (!src) return false;

        const dur = Math.max(0.2, Number(src.duration) || 2.0);
        const fps = 12;
        const n = Math.max(2, Math.round(dur * fps));
        const dt = dur / n;
        const state = (typeof src.name === 'string') ? src.name : '';

        let base = (src.name || 'Clip') + '_baked';
        let name = base, i = 1;
        while (this.game.character.animator.clips[name]) name = `${base}_${i++}`;

        const baked = new KeyframeClip({ anatomy: CONFIG.anatomy }, {
            name, duration: dur, loop: src.loop !== false, tracks: {}
        });

        const renderer = this.game.character.renderer;
        const zero = this._zeroVelocity;
        const vcopy = (v) => (v && typeof v.copy === 'function')
            ? v.copy()
            : createVector((v && v.x) || 0, (v && v.y) || 0, (v && v.z) || 0);

        for (let s = 0; s <= n; s++) {
            const t = Math.min(dur, s * dt);
            const pose = src.evaluate(t, zero, 0, 0);
            if (!pose) continue;

            if (pose.bodyPos) baked.addKeyframe('bodyPos', t, vcopy(pose.bodyPos));
            if (pose.bodyRot) baked.addKeyframe('bodyRot', t, vcopy(pose.bodyRot));
            baked.addKeyframe('hipRotZ', t, pose.hipRotZ || 0);

            ['leftLeg', 'rightLeg'].forEach((leg) => {
                const L = pose[leg];
                if (!L) return;
                if (L.hipPos)   baked.addKeyframe(`${leg}.hipPos`, t, vcopy(L.hipPos));
                if (L.kneePos)  baked.addKeyframe(`${leg}.kneePos`, t, vcopy(L.kneePos));
                if (L.anklePos) baked.addKeyframe(`${leg}.anklePos`, t, vcopy(L.anklePos));
            });

            // Arms: prefer the source's own pose arms; else the state logic.
            ['left', 'right'].forEach((side) => {
                let z, x, bend, zbend;
                if (pose.arms && pose.arms[side] && pose.arms[side].shoulder) {
                    const a = pose.arms[side];
                    z = a.shoulder.z; x = a.shoulder.x; bend = a.bend; zbend = a.zbend ? 1 : 0;
                } else if (renderer && typeof renderer.stateArm === 'function') {
                    const a = renderer.stateArm(side, t, state);
                    z = a.z; x = a.x; bend = a.bend; zbend = a.zbend ? 1 : 0;
                } else { return; }
                baked.addKeyframe(`arms.${side}.shoulder`, t, createVector(x, 0, z));
                baked.addKeyframe(`arms.${side}.bend`, t, bend);
                baked.addKeyframe(`arms.${side}.zbend`, t, zbend);
            });
        }

        this.game.character.animator.addClip(name, baked);
        this.selectClip(name);
        if (this.overlay && typeof this.overlay.flashToast === 'function') {
            this.overlay.flashToast(`⚙ Baked "${state}" → "${name}" (${n + 1} frames)`);
        }
        return true;
    }

    deleteClip() {
        if (!this.currentClipName) return;
        const clip = this.game.character.animator.clips[this.currentClipName];
        if (!clip) return;
        if (!(clip instanceof KeyframeClip)) return; // Protect built-in procedural clips.
        // Logic to remove from animator
        delete this.game.character.animator.clips[this.currentClipName];

        // Select another
        let keys = Object.keys(this.game.character.animator.clips);
        if (keys.length > 0) this.selectClip(keys[0]);
        else {
            this.currentClipName = '';
            this.clip = null;
        }
    }

    // Persist the current editable clip to the shared AnimationClipRegistry so
    // it shows up in ME (and anywhere else that installs registry clips).
    saveToLibrary() {
        if (this.clip) this.clip.fresh = false;
        if (!(this.clip instanceof KeyframeClip)) {
            alert('Only editable clips can be saved. Bake a procedural clip or create a new one first.');
            return;
        }
        if (typeof AnimationClipRegistry === 'undefined') {
            console.warn('AnimationClipRegistry not loaded.');
            return;
        }
        // Carry metadata so the library stays organised: category (auto), frame
        // count, source, and any tags already on the clip.
        const existing = AnimationClipRegistry.findByName(this.currentClipName);
        const prevMeta = (existing && existing.meta) || {};
        const meta = {
            category: prevMeta.category || this._categoryFor(this.currentClipName, true),
            tags: prevMeta.tags || [],
            source: prevMeta.source || (/_baked/i.test(this.currentClipName) ? 'baked' : 'authored'),
            frames: this._countFrames(this.clip),
            duration: this.clip.duration
        };
        const ok = AnimationClipRegistry.save(this.clip.toJSON(), meta);
        if (ok && this.overlay && typeof this.overlay.flashToast === 'function') {
            this.overlay.flashToast(`★ "${this.currentClipName}" saved to Library`);
        } else if (ok) {
            console.log(`Clip "${this.currentClipName}" saved to Library.`);
        }
        if (this.overlay) this.overlay.refreshClipList();
    }

    // ── Library catalog ──────────────────────────────────────────────────────
    // Built-in (code) procedural clips → their category. Baked/authored clips
    // are categorised by prefix match or fall back to Custom.
    static get BUILTIN_CATEGORIES() {
        return {
            WALK: 'Locomotion', RUN: 'Locomotion', JUMP: 'Locomotion', FALL: 'Locomotion',
            IDLE: 'Idle',
            WAVE: 'Gestures', CELEBRATE: 'Gestures', PICKUP: 'Gestures', DANCE: 'Gestures',
            HIT: 'Combat'
        };
    }

    _categoryFor(name, isKeyframe) {
        const map = Studio.BUILTIN_CATEGORIES;
        if (map[name]) return map[name];
        // Prefix match for baked clips, e.g. "WALK_baked" → Locomotion.
        const upper = String(name).toUpperCase();
        for (const key in map) {
            if (upper.indexOf(key) === 0) return map[key];
        }
        return isKeyframe ? 'Custom' : 'Other';
    }

    _countFrames(clip) {
        if (clip && typeof clip.allKeyTimes === 'function') return clip.allKeyTimes().length;
        return 0;
    }

    // Unified, browsable catalog of every clip available to the character:
    // built-in procedural, in-session keyframe, and library-saved.
    libraryCatalog() {
        const clips = this.game.character.animator.clips;
        const registryByName = {};
        if (typeof AnimationClipRegistry !== 'undefined') {
            AnimationClipRegistry.getAll().forEach((c) => { registryByName[c.name] = c; });
        }
        const entries = [];
        for (const name in clips) {
            const clip = clips[name];
            const isKeyframe = (typeof KeyframeClip !== 'undefined') && (clip instanceof KeyframeClip);
            const reg = registryByName[name];
            const meta = (reg && reg.meta) || {};
            entries.push({
                name,
                kind: reg ? 'library' : (isKeyframe ? 'session' : 'builtin'),
                editable: isKeyframe,
                savedToLibrary: !!reg,
                category: meta.category || this._categoryFor(name, isKeyframe),
                tags: meta.tags || [],
                frames: isKeyframe ? this._countFrames(clip) : null,
                duration: clip.duration || 2,
                source: meta.source || (isKeyframe ? 'authored' : 'builtin')
            });
        }
        return entries;
    }

    // Duplicate a clip (procedural or keyframe) into a new editable KeyframeClip.
    duplicateClip(name) {
        const src = this.game.character.animator.clips[name];
        if (!src) return false;
        // Procedural clips are duplicated by baking; keyframe clips by deep copy.
        if (!(src instanceof KeyframeClip)) {
            const prev = this.currentClipName;
            this.selectClip(name);
            const ok = this.bakeCurrentClip();
            return ok;
        }
        let base = name.replace(/_copy\d*$/, '') + '_copy';
        let newName = base, i = 1;
        while (this.game.character.animator.clips[newName]) newName = `${base}${i++}`;
        const json = JSON.parse(JSON.stringify(src.toJSON()));
        json.name = newName;
        const dup = new KeyframeClip({ anatomy: CONFIG.anatomy }, json);
        this.game.character.animator.addClip(newName, dup);
        this.selectClip(newName);
        if (this.overlay && this.overlay.flashToast) this.overlay.flashToast(`⧉ Duplicated → "${newName}"`);
        return true;
    }

    // Remove a clip from the shared library (keeps the in-session copy).
    removeFromLibrary(name) {
        if (typeof AnimationClipRegistry === 'undefined') return false;
        AnimationClipRegistry.remove(name);
        if (this.overlay) this.overlay.refreshClipList();
        return true;
    }

    // Edit the tags of a library clip (comma-separated string).
    setClipTags(name, tagsCsv) {
        if (typeof AnimationClipRegistry === 'undefined') return false;
        const tags = String(tagsCsv || '').split(',').map(s => s.trim()).filter(Boolean);
        const ok = AnimationClipRegistry.setMeta(name, { tags });
        if (ok && this.overlay) this.overlay.refreshClipList();
        return ok;
    }

    // Import a clip from JSON text → add to the animator and the library.
    importClipJSON(text) {
        let data;
        try { data = JSON.parse(text); } catch (e) { return { ok: false, error: 'Invalid JSON' }; }
        if (!data || !data.name || !data.tracks) return { ok: false, error: 'Not an animation clip' };
        let name = data.name, i = 1;
        while (this.game.character.animator.clips[name]) name = `${data.name}_${i++}`;
        data.name = name;
        const clip = new KeyframeClip({ anatomy: CONFIG.anatomy }, data);
        this.game.character.animator.addClip(name, clip);
        if (typeof AnimationClipRegistry !== 'undefined') {
            AnimationClipRegistry.save(clip.toJSON(), {
                category: this._categoryFor(name, true), source: 'imported', frames: this._countFrames(clip)
            });
        }
        this.selectClip(name);
        if (this.overlay) this.overlay.refreshClipList();
        return { ok: true, name };
    }

    exportClip() {
        if (this.clip instanceof KeyframeClip) {
            if (typeof AGContracts !== 'undefined') {
                AGContracts.assertAnimationClip(this.clip.toJSON(), 'Studio.exportClip');
            }
            let json = JSON.stringify(this.clip.toJSON(), null, 2);
            this._downloadFile(this.currentClipName + '.json', json);
        } else {
            console.warn("Cannot export procedural clip as JSON (yet).");
            alert("This is a procedural code clip. Cannot export to JSON.");
        }
    }

    _downloadFile(filename, content) {
        let element = document.createElement('a');
        element.setAttribute('href', 'data:text/plain;charset=utf-8,' + encodeURIComponent(content));
        element.setAttribute('download', filename);
        element.style.display = 'none';
        document.body.appendChild(element);
        element.click();
        document.body.removeChild(element);
    }

    toggle() {
        this.enabled = !this.enabled;
        if (this.enabled) {
            // Enter Studio Mode
            this.game.character.animator.play(this.currentClipName);
        } else {
            // Exit Studio Mode
            this.isPlaying = false;
        }
        // UI updates via overlay directly using state or callback
        // The overlay handles its own toggle button state in _updateToggleState
    }

    togglePlay() {
        this.isPlaying = !this.isPlaying;
        if (this.isPlaying && this.currentClipName) {
            this.game.character.animator.play(this.currentClipName);
        }
    }

    stop() {
        this.isPlaying = false;
        this.currentTime = 0;
    }

    seek(pct) {
        const d = Math.max(0.1, this.duration || 0.1);
        this.currentTime = pct * d;
        this._clampTime();
    }

    step(frames) {
        this.currentTime = (Math.round(this.currentTime * 24) + frames) / 24;
        this._clampTime();
        this.isPlaying = false;
    }

    toggleAutoKey() {
        this.autoKey = !this.autoKey;
    }

    _clampTime() {
        this.duration = Math.max(0.1, this.duration || 0.1);
        if (this.currentTime < 0) this.currentTime = 0;
        if (this.currentTime > this.duration) this.currentTime = this.duration;
    }

    setClipDuration(duration) {
        const next = Math.max(0.1, Number(duration) || 0.1);
        this.duration = next;
        if (this.clip && typeof this.clip === 'object') {
            this.clip.duration = next;
        }
        this._clampTime();
    }

    setLoop(loopEnabled) {
        const enabled = !!loopEnabled;
        this.loop = enabled;
        if (this.clip && typeof this.clip === 'object') {
            this.clip.loop = enabled;
        }
    }

    renameCurrentClip(nextName) {
        const trimmed = String(nextName || '').trim();
        if (!trimmed || !this.currentClipName || trimmed === this.currentClipName) return false;
        if (this.game.character.animator.clips[trimmed]) return false;

        const clip = this.game.character.animator.clips[this.currentClipName];
        if (!clip) return false;
        if (!(clip instanceof KeyframeClip)) return false;

        delete this.game.character.animator.clips[this.currentClipName];
        clip.name = trimmed;
        this.game.character.animator.clips[trimmed] = clip;
        this.currentClipName = trimmed;
        this.clip = clip;
        this.game.character.animator.play(trimmed);
        if (this.overlay) this.overlay.refreshClipList();
        return true;
    }

    // ── Rig channels ────────────────────────────────────────────────────────
    // The riggable degrees of freedom exposed in the inspector so the whole body
    // (not just raycaster-pickable leg joints) can be keyframed. Each maps to a
    // pose path. 'vec' channels edit X/Y/Z; 'scalar' channels edit one value.
    static get RIG_CHANNELS() {
        return [
            { group: 'Body', id: 'bodyRot',           label: 'Hips Rot',   type: 'vec' },
            { group: 'Body', id: 'bodyPos',           label: 'Hips Pos',   type: 'vec' },
            { group: 'Body', id: 'hipRotZ',           label: 'Hip Twist',  type: 'scalar' },
            { group: 'Body', id: 'spine',             label: 'Spine Rot',  type: 'vec' },
            { group: 'Head', id: 'head',              label: 'Head Rot',   type: 'vec' },
            { group: 'Arms', id: 'arms.left.shoulder',  label: 'L Shoulder', type: 'vec' },
            { group: 'Arms', id: 'arms.left.bend',      label: 'L Elbow',    type: 'scalar' },
            { group: 'Arms', id: 'arms.right.shoulder', label: 'R Shoulder', type: 'vec' },
            { group: 'Arms', id: 'arms.right.bend',     label: 'R Elbow',    type: 'scalar' },
            { group: 'Legs', id: 'leftLeg.anklePos',  label: 'L Foot',     type: 'vec' },
            { group: 'Legs', id: 'rightLeg.anklePos', label: 'R Foot',     type: 'vec' }
        ];
    }

    // Select a rig channel by id (from the inspector channel grid), independent
    // of the viewport raycaster so the full body is reachable.
    selectChannel(id) {
        const ch = Studio.RIG_CHANNELS.find((c) => c.id === id);
        if (!ch) return false;
        this.selection = { id: ch.id, type: ch.type, label: ch.label, channel: true };
        this.isDragging = false;
        if (this.gizmo) this.gizmo.selectedAxis = null;
        return true;
    }

    addCurrentSelectionKey() {
        if (!this.selection || !this.clip || !(this.clip instanceof KeyframeClip)) return false;
        const pose = this.game.character.animator.pose;
        const currentVal = this._getPoseValue(pose, this.selection.id);
        if (currentVal == null) return false;
        let value;
        if (typeof currentVal === 'number') value = currentVal;
        else value = currentVal.copy ? currentVal.copy() : createVector(currentVal.x || 0, currentVal.y || 0, currentVal.z || 0);
        this.clip.addKeyframe(this.selection.id, this.currentTime, value);
        return true;
    }

    // Key a single scalar channel (e.g. elbow bend, hip twist) at current time.
    setSelectionScalar(rawValue) {
        if (!this.selection || !this.clip || !(this.clip instanceof KeyframeClip)) return false;
        const val = Number(rawValue);
        if (!Number.isFinite(val)) return false;
        this.clip.addKeyframe(this.selection.id, this.currentTime, val);
        return true;
    }

    // The key (if any) on the selected channel at the current playhead time.
    currentSelectionKey() {
        if (!this.selection || !this.clip || !(this.clip instanceof KeyframeClip)) return null;
        return this.clip.getKeyframeAt(this.selection.id, this.currentTime);
    }

    // Set the easing/interpolation mode of the selected channel's key here.
    setSelectionEase(mode) {
        if (!this.selection || !this.clip || !(this.clip instanceof KeyframeClip)) return false;
        return this.clip.setKeyframeEase(this.selection.id, this.currentTime, mode);
    }

    // Delete the selected channel's key at the current time.
    deleteSelectionKey() {
        if (!this.selection || !this.clip || !(this.clip instanceof KeyframeClip)) return false;
        return this.clip.removeKeyframe(this.selection.id, this.currentTime);
    }

    // ── Dopesheet operations (move/delete all keys at a time) ────────────────
    moveKeysAtTime(from, to) {
        if (!(this.clip instanceof KeyframeClip)) return 0;
        this.checkpoint();
        (this.clip.marks || []).forEach((m) => { if (Math.abs(m.t - from) < 0.02) m.t = to; });
        const clamped = Math.max(0, Math.min(this.duration, to));
        return this.clip.moveKeyframesAtTime(from, clamped);
    }

    removeKeysAtTime(time) {
        if (!(this.clip instanceof KeyframeClip)) return 0;
        this.checkpoint();
        this.clip.marks = (this.clip.marks || []).filter((m) => Math.abs(m.t - time) >= 0.02);
        return this.clip.removeKeyframesAtTime(time);
    }

    setSelectionValue(axis, rawValue) {
        if (!this.selection || !this.clip || !(this.clip instanceof KeyframeClip)) return false;
        if (!['x', 'y', 'z'].includes(axis)) return false;
        const val = Number(rawValue);
        if (!Number.isFinite(val)) return false;

        const pose = this.game.character.animator.pose;
        const currentVal = this._getPoseValue(pose, this.selection.id);
        if (!currentVal) return false;
        const next = currentVal.copy ? currentVal.copy() : createVector(currentVal.x || 0, currentVal.y || 0, currentVal.z || 0);
        next[axis] = val;

        // MOVE authoring is keyframe-based. Manual inspector edits always key at current frame.
        this.clip.addKeyframe(this.selection.id, this.currentTime, next);
        return true;
    }

    update(dt) {
        if (!this.enabled) return;

        // Timeline Logic
        if (this.isPlaying) {
            this.currentTime += dt;
            if (this.currentTime > this.duration) {
                if (this.loop) this.currentTime %= this.duration;
                else {
                    this.currentTime = this.duration;
                    this.isPlaying = false;
                }
            }
        }

        // Force Animator to specific time
        const held = this.view && this.view.twos ? Math.floor(this.currentTime * 12 + 1e-6) / 12 : this.currentTime;
        this.game.character.animator.currentTime = held;
        // Pass zero velocity and ground height 0 for Studio preview to avoid NaN
        this.game.character.animator.update(0, this._zeroVelocity, 0); // Force pose recalculation

        // Derive arm joint world positions (FK) so the skeleton overlay can draw
        // the arms and the raycaster can pick shoulder/elbow/wrist for direct
        // manipulation. Studio-only — keeps this cost out of gameplay.
        this._computeArmPositions(this.game.character.animator.pose);

        // Update Gizmo Position only for viewport (raycaster) joint selections.
        // Channel selections are edited numerically, so they get no 3D gizmo
        // (the value is a rotation, not a world position).
        if (this.selection && !this.selection.channel) {
            // Re-fetch position from current pose to stay synced
            let pose = this.game.character.animator.pose;
            let currentPos = this._getPoseValue(pose, this.selection.id);
            if (currentPos && typeof currentPos.x === 'number') {
                // Gizmo lives in mesh world space so it sits on the joint.
                const figure = this.figureJoints && this.figureJoints(), on = figure && figure[this.selection.id];
                this.gizmo.setPosition(on ? createVector(on[0], on[1], on[2]) : this._poseToWorld(currentPos));
            }
        }

        // Update UI
        if (this.overlay) this.overlay.update();
    }

    draw() {
        if (!this.enabled) return;

        // Joints and gizmo go on top of the body, so they can always be grabbed.
        const gl = drawingContext;
        gl.disable(gl.DEPTH_TEST);
        if (this.drawGuides) this.drawGuides();
        const figure = this.figureJoints && this.figureJoints();
        if (figure) { if (!this.isPlaying) this.drawFigureRig(figure); }
        else this._drawSkeleton(this.game.character.animator.pose);

        // Draw Gizmo only for viewport joint selections (not numeric channels).
        if (this.selection && !this.selection.channel) {
            this.gizmo.draw();
        }
        gl.enable(gl.DEPTH_TEST);
    }

    // --- Interaction ---

    handleMousePressed() {
        if (!this.enabled) return false;

        // 1. Check Gizmo (only for viewport position joints — not arm/channel
        //    selections, which use free-drag or numeric editing).
        if (this.selection && !this.selection.channel && !this.selection.arm) {
            let axis = this.gizmo.checkHit(mouseX, mouseY, this.game.camera);
            if (axis) {
                this.checkpoint();
                this.isDragging = true;
                this.gizmo.selectedAxis = axis;
                this.dragStartMouse.set(mouseX, mouseY);
                // Store original value
                let pose = this.game.character.animator.pose;
                let val = this._getPoseValue(pose, this.selection.id);
                this.dragStartVal = val.copy(); // Configured as Vector
                return true; // Consumed
            }
        }

        // 2. Check Joints
        let pose = this.game.character.animator.pose;
        const figure = this.figureJoints && this.figureJoints();
        let hit = figure
            ? this.raycaster.intersectObjects(mouseX, mouseY, Object.keys(figure).filter((id) => id !== 'neck').map((id) => ({ id, pos: createVector(figure[id][0], figure[id][1], figure[id][2]), radius: 14 })))
            : this.raycaster.intersectJoints(mouseX, mouseY, pose, (p) => this._poseToWorld(p));
        if (hit) {
            if (hit.id.indexOf('arm.') === 0) {
                this._beginArmDrag(hit);
            } else {
                this.selection = hit;
            }
            return true;
        }

        return false;
    }

    // Start dragging an arm joint. shoulder/elbow drag = FK; wrist = IK reach.
    // The inspector selection is mapped to the matching rotation channel so the
    // numeric editor stays in sync with the viewport handle.
    _beginArmDrag(hit) {
        this.checkpoint();
        const parts = hit.id.split('.');          // arm.<side>.<joint>
        const side = parts[1], joint = parts[2];
        const isElbow = (joint === 'elbow');
        this.selection = {
            id: isElbow ? `arms.${side}.bend` : `arms.${side}.shoulder`,
            type: isElbow ? 'scalar' : 'vec',
            label: `${side === 'left' ? 'L' : 'R'} ${joint[0].toUpperCase()}${joint.slice(1)}`,
            channel: true, arm: true, side, joint
        };
        const pose = this.game.character.animator.pose;
        const armData = pose.arms[side];
        const armPos = pose[side + 'Arm'];
        this._armDrag = {
            active: true, side, joint,
            startMouse: createVector(mouseX, mouseY),
            startShoulder: armData.shoulder.copy(),
            startBend: armData.bend,
            startWrist: (armPos && armPos.wristPos) ? armPos.wristPos.copy() : this._shoulderBase(side)
        };
        if (this.overlay) this.overlay.refreshClipList();
    }

    // Apply an in-progress arm drag to the pose + keyframe (when REC/autoKey).
    _dragArm() {
        const d = this._armDrag;
        const dx = mouseX - d.startMouse.x;
        const dy = mouseY - d.startMouse.y;
        const clip = this.clip;
        const canKey = this.autoKey && clip && clip instanceof KeyframeClip;
        const pose = this.game.character.animator.pose;
        const arm = pose.arms[d.side];
        const sgn = d.side === 'left' ? 1 : -1;

        if (d.joint === 'shoulder') {
            const k = 0.012;
            const sh = d.startShoulder.copy();
            sh.z = d.startShoulder.z + dx * k * sgn;   // drag horizontal → raise to side
            sh.x = d.startShoulder.x + dy * k;          // drag vertical → pitch
            arm.shoulder.set(sh.x, sh.y, sh.z);
            if (canKey) clip.addKeyframe(`arms.${d.side}.shoulder`, this.currentTime, sh);
        } else if (d.joint === 'elbow') {
            const k = 0.012;
            const b = d.startBend + dy * k;             // drag vertical → bend
            arm.bend = b;
            if (canKey) clip.addKeyframe(`arms.${d.side}.bend`, this.currentTime, b);
        } else if (d.joint === 'wrist') {
            // IK reach: move the wrist target in the camera plane, solve 2-bone.
            const cam = this.game.camera;
            const theta = (cam && typeof cam.theta === 'number') ? cam.theta : 0;
            const speed = 0.35 / this._rigScale();
            const target = d.startWrist.copy();
            target.x += Math.cos(theta) * dx * speed;   // screen horizontal → world XZ
            target.z += -Math.sin(theta) * dx * speed;
            target.y += dy * speed;                      // screen vertical → world Y
            const sol = this._solveArmIK(d.side, target);
            arm.shoulder.set(sol.shoulder.x, sol.shoulder.y, sol.shoulder.z);
            arm.bend = sol.bend;
            if (canKey) {
                clip.addKeyframe(`arms.${d.side}.shoulder`, this.currentTime, sol.shoulder);
                clip.addKeyframe(`arms.${d.side}.bend`, this.currentTime, sol.bend);
            }
        }
    }

    handleMouseDragged() {
        if (!this.enabled) return false;

        // Arm drag: shoulder/elbow = FK (rotate), wrist = IK (reach).
        if (this._armDrag && this._armDrag.active) {
            this._dragArm();
            return true;
        }

        if (!this.isDragging || !this.selection) return false;

        const dx = mouseX - this.dragStartMouse.x;
        const dy = mouseY - this.dragStartMouse.y;

        // Map screen drag to world-space delta using camera orientation so the
        // gizmo arrow always moves in the direction the user drags, regardless
        // of camera angle. We project the primary drag direction (horizontal or
        // vertical screen motion) onto the active world axis using the camera's
        // right/up vectors derived from theta and phi.
        const cam = this.game.camera;
        const theta = (cam && typeof cam.theta === 'number') ? cam.theta : 0;
        const phi   = (cam && typeof cam.phi   === 'number') ? cam.phi   : Math.PI / 2;
        const speed = 0.35;

        // Camera right vector (horizontal in screen = strafe direction)
        const camRight = {
            x:  Math.cos(theta),
            y:  0,
            z: -Math.sin(theta)
        };
        // Camera forward-ish vector projected to XZ (for Z axis drag)
        const camFwd = {
            x: Math.sin(theta),
            y: 0,
            z: Math.cos(theta)
        };

        let delta = createVector(0, 0, 0);
        const ax = this.gizmo.selectedAxis;

        if (ax === 'X') {
            // Project horizontal screen drag onto world X via camera right
            const dot = camRight.x;  // right.x component
            delta.x = (Math.abs(dot) > 0.5 ? dx : -dy) * speed;
        } else if (ax === 'Y') {
            // Vertical screen drag maps directly to world Y (always up/down)
            delta.y = dy * speed;   // p5: +Y is down, like the screen
        } else if (ax === 'Z') {
            // Project horizontal screen drag onto world Z via camera forward
            const dot = camFwd.z;
            delta.z = (Math.abs(dot) > 0.5 ? -dy : dx) * speed;
        }

        // Drag is computed in mesh world space; the pose value lives in raw
        // (unscaled) space, so divide by the rig scale to keep cursor tracking.
        delta.mult(1 / this._rigScale());
        const newVal = p5.Vector.add(this.dragStartVal, delta);

        if (this.autoKey && this.clip && this.clip instanceof KeyframeClip) {
            this.clip.addKeyframe(this.selection.id, this.currentTime, newVal);
        }

        return true;
    }

    handleMouseReleased() {
        if (this.isDragging) {
            this.isDragging = false;
            this.gizmo.selectedAxis = null;
        }
        if (this._armDrag) this._armDrag.active = false;
    }

    // --- Helpers ---

    _getPoseValue(pose, path) {
        let parts = path.split('.');
        let target = pose;
        for (let i = 0; i < parts.length; i++) {
            if (!target) return null;
            target = target[parts[i]];
        }
        return target;
    }

    // ── Arm forward kinematics ───────────────────────────────────────────────
    // Anatomy constants shared with the renderer's arm chain.
    _armConsts() {
        const a = (this.game && this.game.character && this.game.character.config
            && this.game.character.config.anatomy) || {};
        return {
            chestW: a.chestWidth || 70,
            chestY: -(a.bellyHeight || 50) - 25,   // matches Renderer chestY
            UP: 60, FORE: 60                        // upper-arm / forearm lengths
        };
    }

    // Rotate a vector by the renderer's shoulder order: rotateZ, rotateY,
    // rotateX post-multiply, so world = Rz·Ry·Rx·local → apply Rx, Ry, Rz.
    _armRot(v, rz, ry, rx) {
        let x = v.x, y = v.y, z = v.z;
        // Rx
        const cx = Math.cos(rx), sx = Math.sin(rx);
        let y1 = y * cx - z * sx, z1 = y * sx + z * cx, x1 = x;
        // Ry
        const cyy = Math.cos(ry), syy = Math.sin(ry);
        let x2 = x1 * cyy + z1 * syy, z2 = -x1 * syy + z1 * cyy, y2 = y1;
        // Rz
        const cz = Math.cos(rz), sz = Math.sin(rz);
        return createVector(x2 * cz - y2 * sz, x2 * sz + y2 * cz, z2);
    }

    _shoulderBase(side) {
        const c = this._armConsts();
        return createVector(side === 'left' ? -c.chestW : c.chestW, c.chestY, 0);
    }

    // Populate pose.leftArm / rightArm with {shoulderPos, elbowPos, wristPos}
    // derived from the arm rotation channels, in raw rig pose-space.
    _computeArmPositions(pose) {
        if (!pose || !pose.arms) { pose.leftArm = null; pose.rightArm = null; return; }
        const c = this._armConsts();
        const solveSide = (side, armData) => {
            if (!armData) return null;
            const sh = armData.shoulder || {};
            const defZ = side === 'left' ? Math.PI / 6 : -Math.PI / 6;
            const fz = (typeof sh.z === 'number') ? sh.z : defZ;
            const fy = (typeof sh.y === 'number') ? sh.y : 0;
            const fx = (typeof sh.x === 'number') ? sh.x : 0;
            const bend = (typeof armData.bend === 'number') ? armData.bend : Math.PI / 6;
            const zbend = !!armData.zbend;

            const shoulderPos = this._shoulderBase(side);
            const upDir = this._armRot(createVector(0, 1, 0), fz, fy, fx);
            const elbowPos = p5.Vector.add(shoulderPos, p5.Vector.mult(upDir, c.UP));
            // forearm direction = shoulder rotation applied to the bent local axis
            const localFore = zbend
                ? createVector(-Math.sin(bend), Math.cos(bend), 0)
                : createVector(0, Math.cos(bend), Math.sin(bend));
            const foreDir = this._armRot(localFore, fz, fy, fx);
            const wristPos = p5.Vector.add(elbowPos, p5.Vector.mult(foreDir, c.FORE));
            return { shoulderPos, elbowPos, wristPos };
        };
        pose.leftArm = solveSide('left', pose.arms.left);
        pose.rightArm = solveSide('right', pose.arms.right);
    }

    // ── Arm inverse kinematics ───────────────────────────────────────────────
    // Closed-form 2-bone solve matching the renderer's arm chain exactly:
    // shoulder = Rz(z)·Rx(x) (no twist), elbow = Rx(bend). In the shoulder-local
    // frame the wrist offset is W = (0, L1+L2·cosβ, L2·sinβ) — always x_local=0.
    // So Rz(z)·Rx(x)·W = target-offset solves in closed form with zero error.
    // Returns { shoulder:Vector(pitch,twist,abduction), bend }.
    _solveArmIK(side, target) {
        const c = this._armConsts();
        const L1 = c.UP, L2 = c.FORE;
        const shoulderPos = this._shoulderBase(side);

        let T = p5.Vector.sub(target, shoulderPos);
        let raw = T.mag();
        const dist = Math.max(1, Math.min(raw, L1 + L2 - 1));
        // Rescale onto the reachable sphere so the solve stays consistent.
        if (raw < 1e-4) T.set(0, dist, 0); else T.mult(dist / raw);

        const clamp = (v) => Math.max(-1, Math.min(1, v));
        const cosB = clamp((dist * dist - L1 * L1 - L2 * L2) / (2 * L1 * L2));
        const bend = Math.acos(cosB);
        const wy = L1 + L2 * cosB;
        const wz = L2 * Math.sin(bend);

        // Pitch (x): solve wy·sin x + wz·cos x = T.z  ⇒  dist·sin(x+φ) = T.z
        const phi = Math.atan2(wz, wy);
        const x = Math.asin(clamp(T.z / dist)) - phi;
        // Abduction (z): -a·sin z = T.x, a·cos z = T.y
        const z = Math.atan2(-T.x, T.y);

        return { shoulder: createVector(x, 0, z), bend };
    }

    // ── Rig <-> mesh transform ──────────────────────────────────────────────
    // CharacterRenderer.display() draws the mesh wrapped in `scale(0.4)` then
    // `translate(0, -legLen, 0)` (see src/graphics/Renderer.js). The studio
    // overlays (skeleton, gizmo, joint hit-testing) operate on raw pose-space
    // coordinates, so without applying the SAME transform the rig renders at
    // 1/0.4 = 2.5x size and floats above the character. These helpers keep the
    // overlay aligned with the visible mesh.
    _rigScale() { return 0.4; }

    _rigLegLen() {
        const a = (this.game && this.game.character && this.game.character.config
            && this.game.character.config.anatomy) || {};
        return (a.thighLength || 0)
            + (a.shinLength || 0)
            + (a.ankleRadius || 0)
            + ((a.footHeight || 0) * 0.5)
            - 6;
    }

    // Transform a raw pose-space vector into the same world space as the mesh.
    _poseToWorld(pos) {
        if (!pos) return pos;
        const s = this._rigScale();
        const off = this._rigLegLen();
        return createVector(pos.x * s, (pos.y - off) * s, pos.z * s);
    }

    _drawSkeleton(pose) {
        push();
        // Match the mesh transform so the rig overlays the character body.
        scale(this._rigScale());
        translate(0, -this._rigLegLen(), 0);
        // Compensate stroke for the scale-down so lines stay readable.
        strokeWeight(1 / this._rigScale());
        noFill();

        // ─────────────────────────────────────────────
        //  Helpers
        // ─────────────────────────────────────────────
        const seg = (a, b) => {
            if (!a || !b) return;
            line(a.x, a.y, a.z, b.x, b.y, b.z);
        };

        const joint = (pos, r = 4) => {
            if (!pos) return;
            r *= 1.6;
            push();
            translate(pos.x, pos.y, pos.z);
            noStroke();
            fill(255);
            sphere(r, 10, 8);
            pop();
        };

        // ─────────────────────────────────────────────
        //  Legs
        // ─────────────────────────────────────────────
        stroke(255, 255, 255, 150);
        const drawLeg = (leg) => {
            if (!leg) return;
            seg(leg.hipPos, leg.kneePos);
            seg(leg.kneePos, leg.anklePos);
            joint(leg.hipPos,   5, '#ffdd55');
            joint(leg.kneePos,  4, '#ffaa33');
            joint(leg.anklePos, 4, '#ff8800');
        };
        if (pose.leftLeg)  drawLeg(pose.leftLeg);
        if (pose.rightLeg) drawLeg(pose.rightLeg);

        // ─────────────────────────────────────────────
        //  Arms
        // ─────────────────────────────────────────────
        stroke(255, 255, 255, 150);
        const drawArm = (arm) => {
            if (!arm) return;
            seg(arm.shoulderPos, arm.elbowPos);
            seg(arm.elbowPos, arm.wristPos);
            joint(arm.shoulderPos, 5, '#55ccff');
            joint(arm.elbowPos,    4, '#3399ff');
            joint(arm.wristPos,    4, '#2266ff');
        };
        if (pose.leftArm)  drawArm(pose.leftArm);
        if (pose.rightArm) drawArm(pose.rightArm);

        // ─────────────────────────────────────────────
        //  Spine / Head
        // ─────────────────────────────────────────────
        stroke(255, 255, 255, 150);
        if (pose.hipPos && pose.chestPos) {
            seg(pose.hipPos, pose.chestPos);
            joint(pose.hipPos,   5, '#aaffaa');
            joint(pose.chestPos, 5, '#88ff88');
        }
        if (pose.chestPos && pose.neckPos) {
            seg(pose.chestPos, pose.neckPos);
            joint(pose.neckPos, 4, '#66ff66');
        }
        if (pose.neckPos && pose.headPos) {
            seg(pose.neckPos, pose.headPos);
            joint(pose.headPos, 6, '#44ee44');
        }

        pop();
    }
}

if (typeof window !== 'undefined') {
    window.Studio = Studio;
}
