// src/studio/CraftDesk.js
// The animator's desk of MOVE: walks and actions to start from, tools that apply a
// principle to the whole clip, onion skin, arcs and spacing, an undo, and lessons
// that show each principle with and without it. The craft itself is in Craft.js.

(function () {
    'use strict';

    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
    const button = (cls, text, title, run) => { const b = el('button', cls, text); if (title) { b.title = title; b.setAttribute('aria-label', title); } b.onclick = run; return b; };
    const FPS = Craft.FPS;

    const TOOLS = [
        ['anticipation', '🏹', 'Anticipation'], ['settle', '🎯', 'Overshoot and settle'], ['overlap', '🌊', 'Overlap'], ['exaggerate', '💥', 'Exaggerate'],
        ['weight', '🪨', 'Weight'], ['hold', '⏸️', 'Moving hold'], ['untwin', '👯', 'Break the symmetry'], ['mirror', '🪞', 'Mirror'], ['loop', '🔁', 'Close the loop'], ['clean', '🧹', 'Keys on whole drawings']
    ];
    const SLIDERS = [
        ['step', '⏱️', 'Drawings per step', 5, 28, 1], ['stride', '📏', 'Stride', 12, 105, 1], ['bounce', '🏀', 'Bounce', 0, 2, 0.05], ['weight', '🪨', 'Weight', 0, 2, 0.05],
        ['swing', '💪', 'Arm swing', 0, 1.6, 0.05], ['sway', '💃', 'Hip sway', 0, 2, 0.05], ['lift', '🦵', 'Knee lift', 4, 90, 1], ['lean', '📐', 'Lean', -0.3, 0.6, 0.01],
        ['chest', '😌', 'Chest', -0.35, 0.6, 0.01], ['head', '🙂', 'Head', -0.5, 0.7, 0.01], ['crouch', '🧎', 'Crouch', 0, 55, 1], ['bend', '🦾', 'Elbows', 0, 2, 0.05]
    ];
    // How a pose leaves: where the drawings fall between this pose and the next.
    const SPACINGS = [['spline', 'Smooth'], ['easeIn', 'Slow out'], ['easeOut', 'Slow in'], ['easeInOut', 'Slow out and in'], ['linear', 'Even'], ['step', 'Hold']];
    const curve = { spline: (a) => a * a * (3 - 2 * a), easeIn: (a) => a ** 3, easeOut: (a) => 1 - (1 - a) ** 3, easeInOut: (a) => (a < 0.5 ? 4 * a ** 3 : 1 - (2 - 2 * a) ** 3 / 2), linear: (a) => a, step: () => 0 };
    const chart = (id) => `<svg viewBox="0 0 60 16" aria-hidden="true"><path d="M3 8h54"/>${[0, 1, 2, 3, 4, 5, 6].map((i) => `<circle cx="${3 + 54 * (i === 6 ? 1 : curve[id](i / 6))}" cy="8" r="${i % 6 ? 2 : 3.4}"/>`).join('')}</svg>`;

    // ── Lessons: the same move without the principle and with it ────────────
    const A = () => CONFIG.anatomy;
    const act = (id) => Craft.action(id, A()), step = (p) => Craft.walk(p, A());
    const drop = (clip, ...names) => {               // take key poses out by their name
        clip.marks.filter((m) => names.includes(m.n)).forEach((m) => Object.values(clip.tracks).forEach((tr) => { const i = tr.findIndex((k) => Math.abs(k.t - m.t) < 0.01); if (i > 0) tr.splice(i, 1); }));
        clip.marks = clip.marks.filter((m) => !names.includes(m.n));
        return clip;
    };
    const eases = (clip, ease) => { Object.values(clip.tracks).forEach((tr) => tr.forEach((k) => { if (ease) k.ease = ease; else delete k.ease; })); return clip; };
    const use = (clip, tool, k) => { Craft.TOOLS[tool](clip, k); return clip; };
    const LESSONS = [
        { icon: '⏱️', title: 'Timing', text: 'How many drawings a move takes. Fewer is light and angry, more is heavy or calm.', make: [() => { const c = act('turn'); Craft.retime(c, 150); return c; }, () => act('turn')] },
        { icon: '📏', title: 'Spacing', text: 'Where those drawings fall. Close together is slow, far apart is fast.', view: { spacing: true, arcs: true }, make: [() => eases(act('throw'), 'linear'), () => act('throw')] },
        { icon: '🔑', title: 'Key poses', text: 'Tell the story with a few strong poses. Then fill in between.', view: { onion: true }, make: [() => eases(act('lift'), 'step'), () => act('lift')] },
        { icon: '🌈', title: 'Arcs', text: 'Living things move in curves. A head that turns also dips.', view: { arcs: true }, make: [() => drop(eases(act('turn'), 'linear'), 'Dip', 'Past it'), () => act('turn')] },
        { icon: '🏹', title: 'Anticipation', text: 'Before going one way, go a little the other way. The eye gets ready.', make: [() => { const c = drop(act('jump'), 'Anticipation'); return c; }, () => act('jump')] },
        { icon: '🫓', title: 'Squash and stretch', text: 'Long when fast, short when it lands. A body does it by bending.', make: [() => drop(act('jump'), 'Squash', 'Stretch'), () => act('jump')] },
        { icon: '🎯', title: 'Overshoot and settle', text: 'Go past the pose, then come back to rest.', make: [() => drop(eases(act('punch'), 'linear'), 'Follow through', 'Settle'), () => act('punch')] },
        { icon: '🌊', title: 'Overlap', text: 'Not everything arrives together. Hips lead, the chest follows, hands come last.', view: { arcs: true }, make: [() => step({ swing: 0.8, bounce: 0.9 }), () => use(step({ swing: 0.8, bounce: 0.9 }), 'overlap', 1.5)] },
        { icon: '🚶', title: 'The walk', text: 'Contact, down, passing, up. Four poses for each step.', view: { onion: true, labels: true }, make: [() => step({ bounce: 0, weight: 0, sway: 0, twist: 0, swing: 0.2 }), () => step({})] },
        { icon: '🏃', title: 'The run', text: 'A run flies: for a moment no foot touches the ground.', view: { labels: true }, make: [() => step({ step: 7, stride: 74 }), () => step(Craft.WALKS.jog.p)] },
        { icon: '🪨', title: 'Weight', text: 'Heavy things are slow to start, slow to stop, and sink more.', make: [() => step({ step: 9, bounce: 0.3, weight: 0 }), () => step(Craft.WALKS.heavy.p)] },
        { icon: '🎭', title: 'Attitude', text: 'The same walk tells who it is. Change the chest and the head first.', make: [() => step(Craft.WALKS.sad.p), () => step(Craft.WALKS.strut.p)] },
        { icon: '⏸️', title: 'Moving hold', text: 'A pose that stops completely dies. Let it keep drifting.', make: [() => { const c = act('breathe'); Object.values(c.tracks).forEach((tr) => tr.splice(1)); return c; }, () => act('breathe')] },
        { icon: '👯', title: 'Twinning', text: 'Both arms doing the same looks stiff. Change one of them.', make: [() => act('jump'), () => use(act('jump'), 'untwin')] },
        { icon: '💥', title: 'Exaggeration', text: 'Find the idea of the pose and push it further.', make: [() => use(act('take'), 'exaggerate', -1.8), () => use(act('take'), 'exaggerate', 0.6)] },
        { icon: '✌️', title: 'On ones, on twos', text: '24 drawings a second flow. 12, each held twice, have snap.', make: [() => step(Craft.WALKS.happy.p), () => step(Craft.WALKS.happy.p)], twos: [false, true] }
    ];

    // ── Studio ──────────────────────────────────────────────────────────────
    Object.assign(Studio.prototype, {
        /** Put a clip made by Craft on the desk, in place of one that was never touched. */
        openCraft(name, data) {
            const clips = this.game.character.animator.clips, old = this.clip;
            if (old && old.fresh) delete clips[this.currentClipName];
            let id = name, i = 2;
            while (clips[id]) id = `${name} ${i++}`;
            const clip = new KeyframeClip({ anatomy: A() }, { ...data, name: id });
            clip.fresh = true;
            this.game.character.animator.addClip(id, clip);
            this._past = []; this._next = [];
            this.selectClip(id);
            if (!this.isPlaying) this.togglePlay();
            this.craftChanged();
        },
        craftChanged() { this.craftRev = (this.craftRev || 0) + 1; if (this.overlay) this.overlay._lastMarkerHash = null; },

        _write(data) {
            const c = this.clip;
            c.tracks = data.tracks; c.marks = data.marks; c.recipe = data.recipe; c.loop = data.loop; c._cursorCache = {};
            this.loop = c.loop;
            this.setClipDuration(data.duration);
            this.craftChanged();
        },
        /** Remember how the clip is now, to come back. */
        checkpoint() {
            if (!this.canCraft) return;
            this._past = [...(this._past || []), JSON.stringify(Craft.plain(this.clip))].slice(-60);
            this._next = [];
            this.clip.fresh = false;
            AGQuest.did('move');
        },
        travel(back) {
            const from = back ? this._past : this._next, to = back ? this._next : this._past;
            if (!this.canCraft || !from || !from.length) return false;
            to.push(JSON.stringify(Craft.plain(this.clip)));
            this._write(JSON.parse(from.pop()));
            return true;
        },
        applyCraft(run, keepRecipe) {
            if (!this.canCraft && !this.bakeCurrentClip()) return false;
            const data = Craft.plain(this.clip);
            if (!Object.keys(data.tracks).length || run(data) === false) { AGStage.toast('Not in this move'); return false; }
            this.checkpoint();
            if (!keepRecipe) delete data.recipe;
            this._write(data);
            return true;
        },
        craftTool(id) { return this.applyCraft((c) => Craft.TOOLS[id](c, 1, this.currentTime)); },
        shapeWalk(key, value) {
            const c = this.clip;
            if (!c.recipe) return;
            const params = { ...c.recipe.params, [key]: value }, at = this.currentTime / this.duration;
            this._write({ ...Craft.walk(params, A()) });
            this.craftRev -= 1;                                             // the sliders stay as they are
            this.currentTime = at * this.duration;
        },

        // ── Looking at the move ─────────────────────────────────────────────
        /** World positions of the joints at any time of the clip. */
        jointsAt(t) {
            const c = this.clip, anatomy = A();
            if (!this._probe || this._probe.source !== c) { this._probe = new KeyframeClip({ anatomy }, { name: c.name, duration: c.duration, loop: c.loop, tracks: c.tracks }); this._probe.source = c; }
            const probe = this._probe;
            probe.tracks = c.tracks; probe.duration = c.duration; probe.loop = c.loop; probe.name = c.name;
            // The end of a loop is its first drawing again: look at the last moment before it.
            const pose = probe.evaluate(c.loop ? Math.min(t, c.duration - 1e-4) : t, this._zeroVelocity, 0, 0), renderer = this.game.character.renderer, out = {};
            if (renderer.skin === 'mannequin') {
                const k = OrbitCamera.characterRenderHeight(CONFIG) / 160;
                const j = Mannequin.fromPose({ ...pose, lift: renderer._lift(pose) * 78 / (anatomy.thighLength + anatomy.shinLength) }, (side) => renderer.stateArm(side, 0, ''));
                Object.keys(j).forEach((n) => { out[n] = [j[n][0] * k, -j[n][1] * k, j[n][2] * k]; });
                return out;
            }
            if (renderer.skin === 'quadruped') {
                const k = OrbitCamera.characterRenderHeight(CONFIG) / 160, j = Quadruped.joints(CONFIG.meta.animal, Quadruped.fromJoints(renderer._joints(pose)));
                Object.keys(j).forEach((n) => { out[n] = [j[n][0] * k, -j[n][1] * k, j[n][2] * k]; });
                return out;
            }
            this._computeArmPositions(pose);
            const put = (n, v) => { const w = this._poseToWorld(v); out[n] = [w.x, w.y, w.z]; };
            [['L', 'right'], ['R', 'left']].forEach(([s, side]) => {
                const leg = pose[`${side}Leg`], arm = pose[`${side}Arm`];
                put(`h${s}`, leg.hipPos); put(`k${s}`, leg.kneePos); put(`a${s}`, leg.anklePos);
                put(`s${s}`, arm.shoulderPos); put(`e${s}`, arm.elbowPos); put(`w${s}`, arm.wristPos);
            });
            const up = -(anatomy.bellyHeight + 25);
            put('neck', { x: pose.bodyPos.x, y: pose.bodyPos.y + up, z: pose.bodyPos.z - Math.sin(pose.bodyRot.x + pose.spine.x) * up });
            out.head = [out.neck[0], out.neck[1] - 30, out.neck[2]];
            return out;
        },
        /** The whole move, one entry for every drawing. Made again only when the clip changes. */
        motion() {
            const c = this.clip;
            if (!this.canCraft) return null;
            let h = c.duration * 7 + (c.loop ? 1 : 0), n = 0;
            for (const name in c.tracks) for (const k of c.tracks[name]) { n += 1; const v = k.v, s = typeof v === 'number' ? v : v ? v.x + v.y * 3.1 + v.z * 7.7 : 0; h += (k.t + 0.37) * (n % 97 + 1) * 1.7 + s * (n % 89 + 1) + (k.ease ? k.ease.length * n : 0); }
            if (this._motion && this._motion.clip === c && this._motion.h === h) return this._motion;
            const total = Math.max(1, Math.round(c.duration * FPS)), path = [];
            for (let i = 0; i <= total; i++) path.push(this.jointsAt(Math.min(c.duration, i / FPS)));
            const speed = path.slice(1).map((p, i) => Math.max(...['wL', 'wR', 'aL', 'aR', 'head'].map((j) => Math.hypot(p[j][0] - path[i][j][0], p[j][1] - path[i][j][1], p[j][2] - path[i][j][2]))));
            this._motion = { clip: c, h, path, speed, total, keys: Craft.times(Craft.plain(c)) };
            return this._motion;
        },
        /** Handles of the smooth figure sit on the smooth figure. null: the classic body, which has its own. */
        figureJoints() {
            if (!this.canCraft || this.game.character.renderer.skin === 'classic') return null;
            const j = this.jointsAt(this.view && this.view.twos ? Math.floor(this.currentTime * 12 + 1e-6) / 12 : this.currentTime);
            // The rig calls the arm on its -x side left.
            return { 'leftLeg.hipPos': j.hR, 'leftLeg.kneePos': j.kR, 'leftLeg.anklePos': j.aR, 'rightLeg.hipPos': j.hL, 'rightLeg.kneePos': j.kL, 'rightLeg.anklePos': j.aL,
                bodyPos: j.hL.map((v, i) => (v + j.hR[i]) / 2), neck: j.neck,
                'arm.left.shoulder': j.sR, 'arm.left.elbow': j.eR, 'arm.left.wrist': j.wR, 'arm.right.shoulder': j.sL, 'arm.right.elbow': j.eL, 'arm.right.wrist': j.wL };
        },
        drawFigureRig(f) {
            const chain = (...n) => { beginShape(); n.forEach((k) => vertex(f[k][0], f[k][1], f[k][2])); endShape(); };
            push();
            noFill(); stroke(255, 255, 255, 120); strokeWeight(1);
            chain('leftLeg.anklePos', 'leftLeg.kneePos', 'leftLeg.hipPos', 'bodyPos', 'rightLeg.hipPos', 'rightLeg.kneePos', 'rightLeg.anklePos');
            chain('arm.left.wrist', 'arm.left.elbow', 'arm.left.shoulder', 'arm.right.shoulder', 'arm.right.elbow', 'arm.right.wrist');
            noStroke(); fill(255);
            Object.keys(f).forEach((k) => { if (k === 'neck') return; push(); translate(f[k][0], f[k][1], f[k][2]); sphere(k === 'bodyPos' ? 3.2 : 2.4, 10, 8); pop(); });
            pop();
        },
        drawGuides() {
            const v = this.view, m = this.motion();
            if (!m || !(v.onion || v.arcs)) return;
            const line3 = (list) => { beginShape(); list.forEach((p) => vertex(p[0], p[1], p[2])); endShape(); };
            push();
            noFill();
            if (v.onion) {
                const now = this.currentTime, before = m.keys.filter((t) => t < now - 0.02).slice(-2), after = m.keys.filter((t) => t > now + 0.02).slice(0, 2);
                const ghost = (t, i, ink) => {
                    const j = m.path[Math.min(m.total, Math.round(t * FPS))];
                    if (!j) return;
                    stroke(ink[0], ink[1], ink[2], i ? 90 : 190);
                    strokeWeight(i ? 1.6 : 2.6);
                    line3([j.wL, j.eL, j.sL, j.neck, j.sR, j.eR, j.wR]);
                    line3([j.aL, j.kL, j.hL, j.hR, j.kR, j.aR]);
                    line3([j.neck, [(j.hL[0] + j.hR[0]) / 2, (j.hL[1] + j.hR[1]) / 2, (j.hL[2] + j.hR[2]) / 2]]);
                    line3(Array.from({ length: 13 }, (_, k) => [j.head[0] + Math.cos(k * PI / 6) * 13, j.head[1] + Math.sin(k * PI / 6) * 13, j.head[2]]));
                };
                before.reverse().forEach((t, i) => ghost(t, i, [120, 170, 255]));
                after.forEach((t, i) => ghost(t, i, [255, 170, 90]));
            }
            if (v.arcs) {
                const frame = Math.round(this.currentTime * FPS);
                [['head', [255, 214, 74]], ['wL', [255, 122, 150]], ['wR', [110, 231, 168]], ['aL', [255, 160, 90]], ['aR', [120, 170, 255]]].forEach(([n, ink]) => {
                    stroke(ink[0], ink[1], ink[2], 130);
                    strokeWeight(1.4);
                    line3(m.path.map((p) => p[n]));
                    stroke(ink[0], ink[1], ink[2]);
                    strokeWeight(5);
                    beginShape(POINTS);
                    m.path.forEach((p) => vertex(p[n][0], p[n][1], p[n][2]));
                    endShape();
                    const p = m.path[Math.min(m.total, frame)];
                    strokeWeight(11);
                    beginShape(POINTS); vertex(p[n][0], p[n][1], p[n][2]); endShape();
                });
            }
            pop();
        },
        checkMove() {
            const m = this.motion();
            return m ? Craft.review(Craft.plain(this.clip), m.path) : [];
        }
    });

    Object.defineProperty(Studio.prototype, 'canCraft', { get() { return this.clip instanceof KeyframeClip; } });

    // ── The panels ──────────────────────────────────────────────────────────
    Object.assign(StudioOverlay.prototype, {
        _craftTabs(panel, before) {
            const seg = el('div', 'ag-seg'), page = el('div', 'studio-content');
            seg.id = 'craft-tabs'; page.id = 'craft-list'; page.hidden = true;
            const tabs = [['library', '📚', 'Your moves'], ['walks', '🚶', 'Walks'], ['actions', '💥', 'Actions'], ['learn', '🎓', 'Learn']];
            this.showTab = (id) => {
                [...seg.children].forEach((b, i) => { b.classList.toggle('active', tabs[i][0] === id); b.setAttribute('aria-pressed', String(tabs[i][0] === id)); });
                const lib = id === 'library';
                panel.querySelector('.lib-search').hidden = this.clipList.hidden = panel.querySelector('.sidebar-footer').hidden = !lib;
                page.hidden = lib;
                page.textContent = '';
                if (id === 'walks') this._cards(page, Craft.WALKS, (w) => this.studio.openCraft(w.name, Craft.walk(w.p, CONFIG.anatomy)));
                if (id === 'actions') this._cards(page, Craft.ACTIONS, (a, key) => this.studio.openCraft(a.name, Craft.action(key, CONFIG.anatomy)));
                if (id === 'learn') this._lessons(page);
            };
            tabs.forEach(([id, icon, title]) => seg.appendChild(button('', icon, title, () => this.showTab(id))));
            panel.insertBefore(seg, before);
            panel.insertBefore(page, panel.querySelector('.sidebar-footer'));
            this.showTab('library');
        },
        _cards(page, list, run) {
            const grid = el('div', 'craft-cards');
            Object.entries(list).forEach(([key, item]) => {
                const b = button('', '', '', () => { run(item, key); AGQuest.did('move'); [...grid.children].forEach((x) => x.classList.toggle('active', x === b)); });
                b.append(el('i', '', item.icon));
                const name = el('span', '', item.name); name.dataset.words = '';
                b.append(name);
                grid.append(b);
            });
            page.append(grid);
        },
        _lessons(page) {
            LESSONS.forEach((q, n) => {
                const card = el('div', 'craft-lesson'), head = el('b', '', ''), title = el('span', '', q.title);
                title.dataset.words = '';
                head.append(el('i', '', q.icon), title);
                const seg = el('div', 'ag-seg'), text = el('p', '', q.text);
                const show = (on) => {
                    page.querySelectorAll('.ag-seg button').forEach((b) => b.classList.remove('active'));
                    seg.children[on].classList.add('active');
                    this.studio.view.twos = q.twos ? q.twos[on] : false;
                    ['onion', 'arcs'].forEach((k) => { this.studio.view[k] = !!(q.view && q.view[k]); });
                    this._syncView();
                    this.studio.openCraft(q.title, q.make[on]());
                };
                seg.append(button('', '✕', 'Without it', () => show(0)), button('', '✓', 'With it', () => show(1)));
                card.append(head, text, seg);
                page.append(card);
                card.id = `lesson-${n}`;
            });
            page.append(el('p', 'craft-note', 'Classic animation craft, explained our way. To go deeper, read The Animator’s Survival Kit by Richard Williams and The Illusion of Life by Frank Thomas and Ollie Johnston.'));
        },

        _craftSections(clip) {
            const box = this.inspectorContent, s = this.studio;
            const title = (text) => { const h = el('div', 'prop-label', text); h.dataset.words = ''; box.append(h); };
            if (clip.recipe && clip.recipe.kind === 'walk') {
                title('Attitude');
                SLIDERS.forEach(([key, icon, name, lo, hi, by]) => {
                    const row = el('label', 'craft-row'), input = el('input');
                    row.title = name;
                    Object.assign(input, { type: 'range', min: lo, max: hi, step: by });
                    input.value = clip.recipe.params[key];
                    input.setAttribute('aria-label', name);
                    input.onpointerdown = () => s.checkpoint();
                    input.oninput = () => { s.clip.fresh = false; s.shapeWalk(key, Number(input.value)); };
                    row.append(el('i', '', icon), input);
                    box.append(row);
                });
            }
            title('Principles');
            const grid = el('div', 'craft-tools');
            TOOLS.forEach(([id, icon, name]) => grid.append(button('', icon, name, () => { if (s.craftTool(id)) AGStage.toast(`${icon} ${AGI18n.t(name)}`); })));
            box.append(grid);

            title('Spacing');
            const charts = el('div', 'craft-charts');
            SPACINGS.forEach(([id, name]) => {
                const b = button('', '', name, () => {
                    const keys = s.motion().keys, at = [...keys].reverse().find((t) => t <= s.currentTime + 0.02);
                    s.applyCraft((c) => Craft.spacing(c, at === undefined ? keys[0] : at, id) > 0);
                });
                b.innerHTML = chart(id);
                charts.append(b);
            });
            box.append(charts);

            title('In between');
            const mid = el('div', 'craft-tools three');
            [['◔', 'Closer to the pose before', 0.25], ['◑', 'Halfway', 0.5], ['◕', 'Closer to the next pose', 0.75]].forEach(([icon, name, k]) => mid.append(button('', icon, name, () => s.applyCraft((c) => Craft.breakdown(c, Math.round(s.currentTime * FPS) / FPS, k)))));
            box.append(mid);

            const checks = el('div'); checks.id = 'craft-checks';
            box.append(checks);
            this._checked = null;
            this._review();
        },
        // What a teacher would say, with a button that fixes it.
        _review() {
            const host = document.getElementById('craft-checks'), s = this.studio, m = s.motion();
            if (!host || !m || this._checked === m.h || !m.keys.length) return;
            this._checked = m.h;
            const list = s.checkMove();
            host.textContent = '';
            if (!list.length) { host.append(el('div', 'craft-check ok', '✅ 👏')); return; }
            list.forEach((q) => {
                const row = el('div', 'craft-check'), text = el('span', '', q.text);
                row.append(el('i', '', q.icon), text);
                if (q.fix) row.append(button('std-btn', '🪄', 'Fix it', () => s.craftTool(q.fix)));
                else if (q.at !== undefined) row.append(button('std-btn', '👀', 'Show me', () => { s.isPlaying = false; s.currentTime = q.at; }));
                host.append(row);
            });
        },

        _craftBar(controls, before) {
            const s = this.studio;
            s.view = s.view || { onion: false, arcs: false, twos: false };
            const make = (key, icon, title) => { const b = button('btn-icon craft-view', icon, title, () => { s.view[key] = !s.view[key]; this._syncView(); }); b.dataset.view = key; return b; };
            const list = [button('btn-icon', '↩️', 'Undo', () => s.travel(true)), button('btn-icon', '↪️', 'Redo', () => s.travel(false)), make('onion', '👻', 'Onion skin'), make('arcs', '🌈', 'Arcs'), make('twos', '✌️', 'On twos')];
            list.forEach((b) => controls.insertBefore(b, before));
            this._syncView = () => list.slice(2).forEach((b) => b.setAttribute('aria-pressed', String(!!s.view[b.dataset.view])));
            this._syncView();
            window.addEventListener('keydown', (e) => {
                if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== 'range') return;
                if ((e.metaKey || e.ctrlKey) && e.code === 'KeyZ') { e.preventDefault(); s.travel(!e.shiftKey); return; }
                if (e.metaKey || e.ctrlKey || e.altKey) return;
                if (e.code === 'Space') { e.preventDefault(); if (document.activeElement) document.activeElement.blur(); s.togglePlay(); }
                else if (e.key === ',' || e.key === '.') s.step(e.key === '.' ? 1 : -1);
            });
        },
        // Behind the keys: one bar for each drawing, as tall as the move is fast there.
        _drawSpacing() {
            const m = this.studio.motion(), host = this.trackArea;
            if (!this._bars) { this._bars = el('canvas', 'craft-bars'); this._names = el('div', 'craft-names'); host.prepend(this._bars); host.append(this._names); }
            const w = host.clientWidth, h = host.clientHeight, key = m ? `${m.h}|${w}` : '';
            this._bars.style.display = this._names.style.display = m ? '' : 'none';
            if (!m || key === this._barsKey) return;
            this._barsKey = key;
            const c = this._bars, r = Math.min(2, devicePixelRatio || 1), g = c.getContext('2d'), top = Math.max(6, ...m.speed), each = w / m.total;
            c.width = w * r; c.height = h * r;
            g.scale(r, r);
            m.speed.forEach((v, i) => {
                const tall = 3 + (h - 8) * v / top;
                g.fillStyle = `hsla(${225 - 190 * v / top}, 85%, 66%, .38)`;
                g.fillRect(i * each + 0.5, h - tall, Math.max(1, each - 1), tall);
            });
            this._names.textContent = '';
            let last = -99;
            (this.studio.clip.marks || []).forEach((q) => {
                const x = q.t / this.studio.duration * w;
                if (!q.n || x - last < 58 || x > w - 30) return;
                last = x;
                const n = el('span', '', q.n); n.dataset.words = ''; n.style.left = `${x}px`;
                this._names.append(n);
            });
        }
    });

    const css = el('style');
    css.textContent = `
        #craft-tabs { margin: 12px 12px 8px; flex: none; }
        #studio-sidebar-left .studio-header { display: none; }
        #craft-tabs button { font-size: 17px; padding: 0; }
        #studio-sidebar-left [hidden] { display: none !important; }
        #craft-list { flex: 1; overflow-y: auto; min-height: 0; }
        .craft-cards { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
        .craft-cards button { min-height: 72px; border: 0; border-radius: 12px; background: var(--c-surface-2); color: var(--c-text); font-size: 12px; cursor: pointer; }
        .craft-cards button:hover { background: var(--c-hover); }
        .craft-cards button.active { box-shadow: inset 0 0 0 2px var(--c-accent); }
        .craft-cards i { display: block; font-size: 26px; font-style: normal; margin-bottom: 4px; }
        .craft-lesson { padding: 12px; margin-bottom: 8px; border-radius: 12px; background: var(--c-surface-2); font-size: 13px; }
        .craft-lesson b { display: flex; align-items: center; gap: 8px; font-weight: 600; }
        .craft-lesson i, .craft-check i, .craft-row i { font-style: normal; font-size: 17px; }
        .craft-lesson p { margin: 6px 0 10px; line-height: 1.45; color: var(--c-text-dim); }
        .craft-lesson .ag-seg button.active:first-child { background: #7a2d3a; color: #fff; }
        .craft-lesson .ag-seg button.active:last-child { background: #1f7a4d; color: #fff; }
        .craft-note { font-size: 12px; line-height: 1.5; color: var(--c-text-dim); }
        .craft-row { display: grid; grid-template-columns: 26px 1fr; align-items: center; min-height: 30px; }
        .craft-row input { width: 100%; accent-color: var(--c-accent); }
        .craft-tools { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
        .craft-tools.three { grid-template-columns: repeat(3, 1fr); }
        .craft-tools button, .craft-charts button { min-height: 38px; padding: 0; border: 0; border-radius: 10px; background: var(--c-surface-2); color: var(--c-text); font-size: 18px; cursor: pointer; }
        .craft-tools button:hover, .craft-charts button:hover { background: var(--c-hover); }
        .craft-tools button:active, .craft-charts button:active { transform: scale(.94); }
        .craft-charts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
        .craft-charts svg { width: 52px; vertical-align: middle; fill: currentColor; stroke: #ffffff50; }
        .craft-charts circle { stroke: none; }
        #craft-checks { margin-top: 14px; display: grid; gap: 6px; }
        .craft-check { display: grid; grid-template-columns: auto 1fr auto; gap: 8px; align-items: center; padding: 8px 10px; border-radius: 10px; background: var(--c-surface-2); font-size: 12px; line-height: 1.35; }
        .craft-check.ok { display: block; text-align: center; font-size: 16px; }
        .craft-check .std-btn { min-height: 32px; padding: 0 8px; }
        .craft-view[aria-pressed=true] { background: #ffffff2b; }
        #studio-timeline .btn-icon { font-size: 15px; }
        .craft-bars { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
        .craft-names span { position: absolute; top: 3px; padding-left: 9px; font-size: 11px; color: var(--c-text-dim); pointer-events: none; white-space: nowrap; }
        .craft-joints summary { cursor: pointer; font-size: 12px; color: var(--c-text-dim); margin-top: 14px; min-height: 28px; }
        @media (max-width: 760px) {
            #studio-timeline .timeline-controls { padding: 0 4px; gap: 0; }
            #studio-timeline .btn-icon { min-width: 31px; }
            #btn-autokey span, #studio-timeline .speed-wrap { display: none !important; }
        }`;
    document.head.append(css);
})();
