// src/tools/CustomizationEditor.js
// ME: who you are in every world. One panel of choices, the character on stage,
// and a button that takes you into the game as you are. Everything is applied and
// saved as you touch it.

const ME_EMOJIS = ['😀', '😎', '🥳', '🤖', '👻', '👽', '🤠', '💀', '🐱', '🐵', '🦊', '🐸', '🐼', '🔥', '⭐', '🌚', '🎃'];
const ME_MOVES = [
    ['IDLE', 'Idle'], ['WALK', 'Walk'], ['RUN', 'Run'], ['JUMP', 'Jump'],
    ['WAVE', 'Wave'], ['DANCE', 'Dance'], ['CELEBRATE', 'Celebrate']
];
// Moves only the mannequin has
const ME_OWN_MOVES = ['phone', 'talk', 'listen', 'look', 'point', 'crouch', 'sit', 'slide'];
// What each move looks like in one emoji; your own ones go by their name
const ME_ICONS = {
    IDLE: '🧍', WALK: '🚶', RUN: '🏃', JUMP: '🦘', WAVE: '👋', DANCE: '🕺', CELEBRATE: '🎉',
    'm:phone': '📱', 'm:talk': '💬', 'm:listen': '👂', 'm:look': '👀', 'm:point': '👉', 'm:crouch': '🧎', 'm:sit': '🪑', 'm:slide': '🛝', 'm:lie': '🛌'
};
const ME_ACCENTS = ['#5b7cfa', '#8b5cf6', '#e0529c', '#f0692e', '#12a37a'];

class CustomizationEditor {
    constructor() {
        this.config = CONFIG;
        this.camera = new OrbitCamera();
        this.camera.floor = 0;
        this.camera.theta = 0.45;
        this.camera.phi = 1.78;
        this.input = new InputManager();
        this.move = 'IDLE';
        this._makeCharacter();
        this._buildUI();
        this.render();
    }

    get isAnimal() { return !this.isCar && CONFIG.meta.skin === 'quadruped'; }
    /** What the panel shows: on two legs, on four, or driving. */
    get kind() { return this.isCar ? 'CAR' : this.isAnimal ? 'ANIMAL' : 'WALKER'; }
    get isCar() { return CONFIG.characterType === 'CAR'; }

    _makeCharacter() {
        this.character = this.isCar ? new Car(CONFIG) : new Character(CONFIG);
        if (!this.isCar) this.character.setState(this.move);
    }

    // ── What is unlocked ────────────────────────────────────────────────────
    _cost(type, id) {
        if (typeof AGProgress === 'undefined') return 0;
        const free = type === 'theme' ? AGProgress.isThemeUnlocked(id) : AGProgress.isHatUnlocked(id);
        return free ? 0 : AGProgress.costOf(type, id);
    }

    _blocked(type, id) {
        const cost = this._cost(type, id);
        if (cost) AGStage.toast(`Collect ${cost} gems in PLAY to unlock it`);
        return cost > 0;
    }

    // ── Changes ─────────────────────────────────────────────────────────────
    /** Something about the character changed: rebuild what depends on it, save. */
    apply(redraw = true) {
        updateAnatomyFromMeta();
        CONFIG.save();
        AGQuest.did('me');
        if (typeof this.character.refresh === 'function') this.character.refresh();
        if (redraw) this.render();
    }

    setCharacterType(type) {
        const meta = CONFIG.meta;
        if (type === 'ANIMAL') { if (meta.skin !== 'quadruped') meta.biped = meta.skin; meta.skin = 'quadruped'; }
        else if (type === 'WALKER') { if (meta.skin === 'quadruped') meta.skin = meta.biped || 'mannequin'; }
        else if (type !== 'CAR') return;
        if (this.move.startsWith('m:')) this.move = 'IDLE';
        CONFIG.characterType = type === 'CAR' ? 'CAR' : 'WALKER';
        CONFIG.save();
        AGQuest.did('me');
        this._makeCharacter();
        this.render();
    }

    setTheme(name) {
        const theme = CONFIG.themes[name];
        if (!theme || this._blocked('theme', name)) return;
        if (this.isAnimal) { CONFIG.meta.coat = { head: theme.head, body: theme.body, limb: theme.limb, shoes: theme.shoes }; this.apply(); return; }
        Object.assign(CONFIG.colors, theme);
        CONFIG.accessories.color = theme.limb;
        CONFIG.accessories.secondaryColor = theme.chest;
        this.apply();
    }

    /** Another animal, in its own colours. */
    setAnimal(kind) { CONFIG.meta.animal = kind; CONFIG.meta.coat = null; this.apply(); }

    setSkin(skin) {
        CONFIG.meta.skin = skin;
        if (skin === 'classic' && this.move.startsWith('m:')) this.move = 'IDLE';
        this.apply();
        this.setMove(this.move);
    }

    /** One of the four colours of a person (or the two of a car). */
    setColor(part, hex) {
        if (this.isAnimal) { CONFIG.meta.coat = { ...Quadruped.mine(CONFIG).coat, [part]: hex }; this.apply(false); return; }
        const parts = { head: ['head', 'neck'], body: ['body', 'belly', 'chest'], limb: ['limb', 'shoulder'], shoes: ['shoes'] }[part];
        parts.forEach((key) => { CONFIG.colors[key] = hex; });
        this.apply(false);
    }

    setHat(id) {
        if (this._blocked('hat', id)) return;
        CONFIG.accessories.type = id;
        this.apply();
    }

    setMove(name) {
        this.move = name;
        if (!this.isCar) this.character.setState(name);
        this.render();
    }

    randomize() {
        const pick = (list) => list[Math.floor(Math.random() * list.length)];
        CONFIG.meta.height = Math.random();
        CONFIG.meta.build = Math.random();
        const face = CONFIG.face;
        if (this.isAnimal) { CONFIG.meta.animal = pick(Object.keys(Quadruped.KINDS)); CONFIG.meta.coat = null; } else CONFIG.meta.skin = pick(['classic', 'mannequin']);
        face.style = pick(Object.keys(AGLook.EXPRESSIONS).concat('Emoji'));
        face.emoji = pick(ME_EMOJIS);
        face.eyeSize = 3 + Math.random() * 7;
        face.eyeSpacing = 8 + Math.random() * 12;
        face.smile = Math.random() * 1.4 - 0.4;
        face.mouthWidth = 6 + Math.random() * 14;
        CONFIG.accessories.type = pick(Object.keys(AGLook.HATS).filter((id) => !this._cost('hat', id)));
        if (this.isAnimal) { this.apply(); return; }
        this.setTheme(pick(Object.keys(CONFIG.themes).filter((t) => !this._cost('theme', t))));
    }

    reset() {
        const factory = JSON.parse(JSON.stringify(CONFIG.factory));
        Object.keys(factory).forEach((key) => Object.assign(CONFIG[key], factory[key]));
        this.apply();
    }

    play() {
        if (this.isCar) CONFIG.gameMode = 'DRIFT';
        else if (CONFIG.gameMode === 'DRIFT') CONFIG.gameMode = 'WALKER';
        CONFIG.save();
        AGSeam.go('./');
    }

    // ── Panel ───────────────────────────────────────────────────────────────
    _buildUI() {
        const panel = document.createElement('aside');
        panel.id = 'me-panel';
        panel.className = 'ag-shell-panel ag-module-side ag-module-side-right';
        panel.innerHTML = `
            <div id="me-scroll"></div>
            <div id="me-foot">
                <button class="std-btn std-btn-quiet" data-do="reset" title="Reset" aria-label="Reset">🔄</button>
                <button class="std-btn" data-do="randomize" title="Surprise me" aria-label="Surprise me">🎲</button>
                <button class="std-btn std-btn-primary" data-do="play" title="Play as me" aria-label="Play as me">▶</button>
            </div>`;
        panel.addEventListener('click', (e) => {
            const b = e.target.closest('button[data-do]');
            if (b) this[b.dataset.do](b.dataset.arg);
        });
        panel.addEventListener('input', (e) => this._onInput(e.target));
        document.body.appendChild(panel);
        this.scroll = panel.querySelector('#me-scroll');

        this.moves = document.createElement('div');
        this.moves.id = 'me-moves';
        this.moves.addEventListener('click', (e) => {
            if (e.target.dataset.move) this.setMove(e.target.dataset.move);
        });
        document.body.appendChild(this.moves);
    }

    _onInput(el) {
        const { set, key } = el.dataset;
        if (!set) return;
        if (set === 'meta' || set === 'face') { CONFIG[set][key] = Number(el.value); this.apply(false); }
        else if (set === 'color') this.setColor(key, el.value);
        else if (set === 'hat') { CONFIG.accessories[key] = el.value; this.apply(false); }
        else if (set === 'ink') { CONFIG.face.eyeColor = CONFIG.face.mouthColor = el.value; this.apply(false); }
        else if (set === 'emote') { CONFIG.settings.emote = el.value; CONFIG.save(); this.setMove(el.value); }
    }

    setFace(style) { CONFIG.face.style = style; this.apply(); }
    setEmoji(emoji) { CONFIG.face.emoji = emoji; this.apply(); }
    setAccent(hex) {
        CONFIG.settings.accentColor = hex;
        document.documentElement.style.setProperty('--c-accent', hex);
        CONFIG.save();
        this.render();
    }

    _allMoves() {
        const known = ME_MOVES.map(([id]) => id);
        const saved = (typeof AnimationClipRegistry !== 'undefined') ? AnimationClipRegistry.names() : [];
        if (this.isAnimal) return ME_MOVES.concat([['m:sit', 'Sit'], ['m:lie', 'Lie down'], ['m:look', 'Look around']]);
        const own = CONFIG.meta.skin === 'mannequin' ? ME_OWN_MOVES.map((id) => ['m:' + id, Mannequin.MOVES[id].name]) : [];
        return ME_MOVES.concat(own, saved.filter((n) => !known.includes(n)).map((n) => [n, n]));
    }

    render() {
        const animal = this.isAnimal, c = animal ? Quadruped.mine(CONFIG).coat : CONFIG.colors, face = CONFIG.face;
        const theme = Object.keys(CONFIG.themes).find((n) => ['body', 'limb', 'head', 'shoes'].every((k) => CONFIG.themes[n][k] === c[k]));
        const seg = (method, options, current) => `<div class="ag-seg">${options.map(([id, label]) =>
            `<button data-do="${method}" data-arg="${id}" title="${label[1]}" aria-label="${label[1]}" aria-pressed="${id === current}">${label[0]}</button>`).join('')}</div>`;
        const slider = (icon, label, set, key, min, max) => `<label class="me-row" title="${label}"><span aria-label="${label}">${icon}</span>
            <input type="range" data-set="${set}" data-key="${key}" min="${min}" max="${max}" step="${(max - min) / 100}" value="${CONFIG[set][key]}"></label>`;
        const tile = (method, id, pressed, cost, art, name) => `
            <button class="me-tile${cost ? ' locked' : ''}" data-do="${method}" data-arg="${id}" title="${name}" aria-label="${name}" aria-pressed="${pressed}">
                ${art}${cost ? `<span>💎 ${cost}</span>` : ''}</button>`;

        const themes = Object.keys(CONFIG.themes).map((name) => {
            const t = CONFIG.themes[name];
            return tile('setTheme', name, name === theme, this._cost('theme', name),
                `<i class="me-dot" style="background:linear-gradient(135deg, ${t.body} 50%, ${t.limb} 50%)"></i>`, name);
        }).join('');
        const hats = Object.entries(AGLook.HATS).map(([id, h]) => tile('setHat', id, CONFIG.accessories.type === id, this._cost('hat', id),
            `<i class="ico" style="font-style:normal">${h.icon}</i>`, h.name)).join('');
        const faces = Object.entries(AGLook.EXPRESSIONS).concat([['Emoji', { icon: '🤖', name: 'Emoji' }]]).map(([id, f]) =>
            tile('setFace', id, face.style === id, 0, `<i class="ico" style="font-style:normal">${f.icon}</i>`, f.name)).join('');
        const swatch = (icon, label, set, key, value) => `<label class="me-swatch" title="${label}"><input class="me-color" type="color" data-set="${set}" data-key="${key}" value="${value}" aria-label="${label}"><span>${icon}</span></label>`;
        const mannequin = CONFIG.meta.skin === 'mannequin';

        const gems = (typeof AGProgress !== 'undefined') ? AGProgress.totalGems() : 0;
        const next = (typeof AGProgress !== 'undefined') ? AGProgress.CATALOG.find((i) => i.gemCost > gems) : null;

        const walkerOnly = this.isCar ? '' : `
            <section class="me-section">
                ${slider('📏', 'Height', 'meta', 'height', 0, 1)}${slider('💪', 'Build', 'meta', 'build', 0, 1)}
            </section>
            <section class="me-section">
                <div class="me-grid">${faces}</div>
                ${face.style === 'Emoji'
                ? `<div class="me-emojis">${ME_EMOJIS.map((e) => `<button data-do="setEmoji" data-arg="${e}" aria-pressed="${e === face.emoji}">${e}</button>`).join('')}</div>`
                : face.style === 'none' ? '' : `<div style="margin-top:8px">${slider('👀', 'Eyes', 'face', 'eyeSize', 1, 12)}${slider('↔️', 'Spacing', 'face', 'eyeSpacing', 5, 20)}
                    ${slider('↕️', 'Height', 'face', 'eyeHeight', -12, 8)}${slider('👄', 'Mouth', 'face', 'mouthWidth', 1, 26)}
                    ${face.style === 'Geometric' ? slider('🙂', 'Mood', 'face', 'smile', -1, 1) : ''}
                    <label class="me-row" title="Ink"><span aria-label="Ink">✒️</span><input class="me-color" type="color" data-set="ink" value="${face.eyeColor}"></label></div>`}
            </section>
            <section class="me-section"><div class="me-grid four">${hats}</div>
                ${CONFIG.accessories.type === 'none' || CONFIG.accessories.type === 'crown' ? '' : `<div class="me-swatches two">${swatch('🎨', 'Main', 'hat', 'color', CONFIG.accessories.color)}
                    ${CONFIG.accessories.type === 'hair' ? '' : swatch('✨', 'Detail', 'hat', 'secondaryColor', CONFIG.accessories.secondaryColor)}</div>`}
            </section>
            <section class="me-section">
                <select class="ag-select" style="width:100%" data-set="emote" aria-label="Signature move" title="Signature move: hold F in the game">
                    ${this._allMoves().slice(4).map(([id, name]) => `<option value="${id}"${id === CONFIG.settings.emote ? ' selected' : ''}>${ME_ICONS[id] || '⭐'} ${AGI18n.t(name)}</option>`).join('')}
                </select>
            </section>`;

        this.scroll.innerHTML = `
            ${seg('setCharacterType', [['WALKER', ['🧍', 'Two legs']], ['ANIMAL', ['🐕', 'Four legs']], ['CAR', ['🚗', 'Driving']]], this.kind)}
            ${animal ? `<section class="me-section"><div class="me-grid four">${Object.entries(Quadruped.KINDS).map(([id, k]) => tile('setAnimal', id, id === Quadruped.mine(CONFIG).kind, 0, `<i class="ico" style="font-style:normal">${k.icon}</i>`, k.name)).join('')}</div></section>`
            : this.isCar ? '' : `<section class="me-section"><div class="me-grid two">
                ${tile('setSkin', 'mannequin', mannequin, 0, '<i class="ico" style="font-style:normal">🧍</i>', 'Mannequin')}
                ${tile('setSkin', 'classic', !mannequin, 0, '<i class="ico" style="font-style:normal">🤖</i>', 'Classic')}</div></section>`}
            <section class="me-section">
                <div class="me-grid four">${themes}</div>
                <div class="me-swatches${this.isCar ? ' two' : ''}">${this.isCar
                ? swatch('🚗', 'Body', 'color', 'limb', c.limb) + swatch('🪟', 'Cabin', 'color', 'body', c.chest)
                : swatch('🙂', 'Head', 'color', 'head', c.head) + swatch(animal ? '🧥' : '👕', animal ? 'Body' : 'Top', 'color', 'body', c.body)
                    + swatch(animal ? '🦵' : '👖', mannequin || animal ? 'Legs' : 'Limbs', 'color', 'limb', c.limb) + swatch(animal ? '🐾' : '👟', animal ? 'Paws' : 'Shoes', 'color', 'shoes', c.shoes)}</div>
                <div id="me-gems"><span>💎 <b>${gems}</b></span><span>${next ? `🔒 ${next.gemCost}` : '🏆'}</span></div>
                <div class="me-bar"><i style="width:${next ? Math.round(gems / next.gemCost * 100) : 100}%"></i></div>
            </section>
            ${walkerOnly}
            <section class="me-section" style="padding-bottom:12px">
                <div class="me-grid">${ME_ACCENTS.map((hex) => `<button class="me-tile" style="min-height:44px" data-do="setAccent" data-arg="${hex}"
                    aria-label="${hex}" aria-pressed="${hex === CONFIG.settings.accentColor}"><i class="me-dot" style="background:${hex}"></i></button>`).join('')}</div>
            </section>`;

        this.moves.style.display = this.isCar ? 'none' : '';
        this.moves.innerHTML = this._allMoves().map(([id, name]) =>
            `<button class="ag-pill" data-move="${id}" title="${name}" aria-label="${name}" aria-pressed="${id === this.move}">${ME_ICONS[id] || name}</button>`).join('');
    }

    fit() {
        const size = this.isCar ? 130 : OrbitCamera.characterRenderHeight(CONFIG);
        if (size !== this._size) { this.camera.fitToSubject(size, 0.58); this._size = size; }
        return size;
    }

    // ── Frame ───────────────────────────────────────────────────────────────
    update() {
        this.input.update();
        // Slow turntable; it waits a moment after you let go.
        const now = millis();
        if (mouseIsPressed) this._lastInteract = now;
        else if (!AGSeam.moving && !CONFIG.settings.reduceMotion && now - (this._lastInteract || -2000) > 1500) this.camera.theta += 0.003;

        // `radius` is the zoom the user chose; the fit follows the body sliders.
        const size = this.fit();
        const middle = this.isCar ? 25 : size * 0.5;
        this.camera.phi = Math.max(this.camera.phi, 1.6);        // never below the floor
        this.camera.update(createVector(0, 82 - middle, 0), this.input.getMouseDelta());
        this.character.update(1 / 60, createVector(0, 0, 0), 0, 0);
    }

    draw() {
        AGStage.lens();
        AGStage.begin();
        push();
        translate(0, -1.5, 0);
        this.character.display();
        pop();
        AGStage.end();
    }
}

let editor;

function setup() {
    createCanvas(windowWidth, windowHeight, WEBGL);
    updateAnatomyFromMeta();
    editor = new CustomizationEditor();
    AGStage.setup(() => editor.camera, { panels: ['#me-panel', '#me-moves', '#engine-navbar'], zoom: { min: 110, max: 900 } });
    editor.fit();
    AGSeam.arrive(editor.camera);
}

function draw() {
    editor.update();
    editor.draw();
}

function mousePressed(e) {
    // Dragging a slider must not turn the camera.
    AGStage.locked = !!(e && e.target && e.target.tagName !== 'CANVAS');
}

function mouseReleased() { AGStage.locked = false; }

function windowResized() { AGStage.resize(); }
