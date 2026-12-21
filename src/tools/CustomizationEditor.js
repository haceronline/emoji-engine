// src/tools/CustomizationEditor.js
// ME: who you are in every world. One panel of choices, the character on stage,
// and a button that takes you into the game as you are. Everything is applied and
// saved as you touch it.

const ME_HATS = [
    { id: 'none', icon: '🙂', name: 'None' },
    { id: 'cap', icon: '🧢', name: 'Cap' },
    { id: 'wizard', icon: '🧙', name: 'Wizard' },
    { id: 'magician', icon: '🎩', name: 'Top hat' }
];
const ME_EMOJIS = ['😎', '😃', '🤖', '👻', '👽', '🤠', '💀', '🐱', '🐵', '🦊', '🐸', '🐼', '🔥', '⭐', '🌚', '🎃'];
const ME_MOVES = [
    ['IDLE', 'Idle'], ['WALK', 'Walk'], ['RUN', 'Run'], ['JUMP', 'Jump'],
    ['WAVE', 'Wave'], ['DANCE', 'Dance'], ['CELEBRATE', 'Celebrate']
];
const ME_ACCENTS = ['#5b7cfa', '#8b5cf6', '#e0529c', '#f0692e', '#12a37a'];

class CustomizationEditor {
    constructor() {
        this.config = CONFIG;
        this.camera = new OrbitCamera();
        this.camera.theta = 0.45;
        this.camera.phi = 1.78;
        this.input = new InputManager();
        this.move = 'IDLE';
        this._makeCharacter();
        this._buildUI();
        this.render();
    }

    get isCar() { return CONFIG.characterType === 'CAR'; }

    _makeCharacter() {
        this.character = this.isCar ? new Car(CONFIG) : new Character(CONFIG);
        if (!this.isCar) {
            this.character.physics.groundHeight = 0;
            this.character.animator.play(this.move);
        }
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
        if (typeof this.character.refresh === 'function') this.character.refresh();
        if (redraw) this.render();
    }

    setCharacterType(type) {
        if (type !== 'WALKER' && type !== 'CAR') return;
        CONFIG.characterType = type;
        CONFIG.save();
        this._makeCharacter();
        this.render();
    }

    setTheme(name) {
        const theme = CONFIG.themes[name];
        if (!theme || this._blocked('theme', name)) return;
        Object.assign(CONFIG.colors, theme);
        CONFIG.accessories.color = theme.limb;
        CONFIG.accessories.secondaryColor = theme.chest;
        this.apply();
    }

    setBodyColor(hex) {
        ['body', 'belly', 'chest', 'neck', 'head'].forEach((part) => { CONFIG.colors[part] = hex; });
        CONFIG.accessories.secondaryColor = hex;
        this.apply(false);
    }

    setLimbColor(hex) {
        CONFIG.colors.limb = CONFIG.colors.shoulder = CONFIG.accessories.color = hex;
        this.apply(false);
    }

    setHat(id) {
        if (this._blocked('hat', id)) return;
        CONFIG.accessories.type = id;
        this.apply();
    }

    setMove(name) {
        this.move = name;
        if (!this.isCar) this.character.animator.play(name);
        this.render();
    }

    randomize() {
        const pick = (list) => list[Math.floor(Math.random() * list.length)];
        CONFIG.meta.height = Math.random();
        CONFIG.meta.build = Math.random();
        const face = CONFIG.face;
        face.style = pick(['Geometric', 'Emoji']);
        face.emoji = pick(ME_EMOJIS);
        face.eyeSize = 3 + Math.random() * 7;
        face.eyeSpacing = 8 + Math.random() * 12;
        face.smile = Math.random() * 1.4 - 0.4;
        face.mouthWidth = 6 + Math.random() * 14;
        CONFIG.accessories.type = pick(ME_HATS.filter((h) => !this._cost('hat', h.id))).id;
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
        window.location.href = 'index.html';
    }

    // ── Panel ───────────────────────────────────────────────────────────────
    _buildUI() {
        const panel = document.createElement('aside');
        panel.id = 'me-panel';
        panel.className = 'ag-shell-panel ag-module-side ag-module-side-right';
        panel.innerHTML = `
            <div id="me-scroll"></div>
            <div id="me-foot">
                <button class="std-btn std-btn-quiet" data-do="reset">Reset</button>
                <button class="std-btn" data-do="randomize">Surprise me</button>
                <button class="std-btn std-btn-primary" data-do="play">Play as me</button>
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
        else if (set === 'body') this.setBodyColor(el.value);
        else if (set === 'limb') this.setLimbColor(el.value);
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
        return ME_MOVES.concat(saved.filter((n) => !known.includes(n)).map((n) => [n, n]));
    }

    render() {
        const c = CONFIG.colors, face = CONFIG.face;
        const theme = Object.keys(CONFIG.themes).find((n) => ['body', 'limb', 'head'].every((k) => CONFIG.themes[n][k] === c[k]));
        const seg = (method, options, current) => `<div class="ag-seg">${options.map(([id, label]) =>
            `<button data-do="${method}" data-arg="${id}" aria-pressed="${id === current}">${label}</button>`).join('')}</div>`;
        const slider = (label, set, key, min, max) => `<label class="me-row"><span>${label}</span>
            <input type="range" data-set="${set}" data-key="${key}" min="${min}" max="${max}" step="${(max - min) / 100}" value="${CONFIG[set][key]}"></label>`;
        const tile = (method, id, pressed, cost, art, name) => `
            <button class="me-tile${cost ? ' locked' : ''}" data-do="${method}" data-arg="${id}" aria-pressed="${pressed}">
                ${art}<span>${cost ? `🔒 ${cost}` : name}</span></button>`;

        const themes = Object.keys(CONFIG.themes).map((name) => {
            const t = CONFIG.themes[name];
            return tile('setTheme', name, name === theme, this._cost('theme', name),
                `<i class="me-dot" style="background:linear-gradient(135deg, ${t.body} 50%, ${t.limb} 50%)"></i>`, name);
        }).join('');
        const hats = ME_HATS.map((h) => tile('setHat', h.id, CONFIG.accessories.type === h.id, this._cost('hat', h.id),
            `<i class="ico" style="font-style:normal">${h.icon}</i>`, h.name)).join('');

        const gems = (typeof AGProgress !== 'undefined') ? AGProgress.totalGems() : 0;
        const next = (typeof AGProgress !== 'undefined') ? AGProgress.CATALOG.find((i) => i.gemCost > gems) : null;

        const walkerOnly = this.isCar ? '' : `
            <section class="me-section"><h3>Body</h3>
                ${slider('Height', 'meta', 'height', 0, 1)}${slider('Build', 'meta', 'build', 0, 1)}
            </section>
            <section class="me-section"><h3>Face</h3>
                ${seg('setFace', [['Geometric', 'Drawn'], ['Emoji', 'Emoji']], face.style)}
                ${face.style === 'Emoji'
                ? `<div class="me-emojis">${ME_EMOJIS.map((e) => `<button data-do="setEmoji" data-arg="${e}" aria-pressed="${e === face.emoji}">${e}</button>`).join('')}</div>`
                : `<div style="margin-top:8px">${slider('Eyes', 'face', 'eyeSize', 1, 15)}${slider('Spacing', 'face', 'eyeSpacing', 0, 30)}
                    ${slider('Mood', 'face', 'smile', -1, 1)}${slider('Mouth', 'face', 'mouthWidth', 1, 30)}</div>`}
            </section>
            <section class="me-section"><h3>Hat</h3><div class="me-grid four">${hats}</div></section>
            <section class="me-section"><h3>Signature move</h3>
                <select class="ag-select" style="width:100%" data-set="emote" aria-label="Signature move">
                    ${this._allMoves().slice(4).map(([id, name]) => `<option value="${id}"${id === CONFIG.settings.emote ? ' selected' : ''}>${name}</option>`).join('')}
                </select>
                <p class="ag-panel-note" style="margin:8px 0 0">Hold F in the game. Create your own in MOVES.</p>
            </section>`;

        this.scroll.innerHTML = `
            ${seg('setCharacterType', [['WALKER', 'On foot'], ['CAR', 'Driving']], CONFIG.characterType)}
            <section class="me-section"><h3>Colors</h3>
                <div class="me-grid">${themes}</div>
                <label class="me-row" style="margin-top:10px"><span>${this.isCar ? 'Cabin' : 'Body'}</span><input class="me-color" type="color" data-set="body" value="${c.body}"></label>
                <label class="me-row"><span>${this.isCar ? 'Body' : 'Arms, legs'}</span><input class="me-color" type="color" data-set="limb" value="${c.limb}"></label>
                <div id="me-gems"><span>💎 <b>${gems}</b></span><span>${next ? `${next.gemCost - gems} more to unlock ${next.label}` : 'Everything unlocked'}</span></div>
                <div class="me-bar"><i style="width:${next ? Math.round(gems / next.gemCost * 100) : 100}%"></i></div>
            </section>
            ${walkerOnly}
            <section class="me-section" style="padding-bottom:12px"><h3>App color</h3>
                <div class="me-grid">${ME_ACCENTS.map((hex) => `<button class="me-tile" style="min-height:44px" data-do="setAccent" data-arg="${hex}"
                    aria-label="${hex}" aria-pressed="${hex === CONFIG.settings.accentColor}"><i class="me-dot" style="background:${hex}"></i></button>`).join('')}</div>
            </section>`;

        this.moves.style.display = this.isCar ? 'none' : '';
        this.moves.innerHTML = this._allMoves().map(([id, name]) =>
            `<button class="ag-pill" data-move="${id}" aria-pressed="${id === this.move}">${name}</button>`).join('');
    }

    // ── Frame ───────────────────────────────────────────────────────────────
    update() {
        this.input.update();
        // Slow turntable; it waits a moment after you let go.
        const now = millis();
        if (mouseIsPressed) this._lastInteract = now;
        else if (!CONFIG.settings.reduceMotion && now - (this._lastInteract || -2000) > 1500) this.camera.theta += 0.003;

        // `radius` is the zoom the user chose; the fit follows the body sliders.
        const size = this.isCar ? 130 : OrbitCamera.characterRenderHeight(CONFIG);
        if (size !== this._size) { this.camera.fitToSubject(size, 0.58); this._size = size; }
        const middle = this.isCar ? 25 : size * 0.5;
        this.camera.phi = Math.max(this.camera.phi, 1.6);        // never below the floor
        this.camera.update(createVector(0, 82 - middle, 0), this.input.getMouseDelta());
        this.character.update(1 / 60, createVector(0, 0, 0), 0, 0);
    }

    draw() {
        AGStage.lens();
        AGStage.begin();
        push();
        noStroke();
        fill(74, 77, 87);
        translate(0, 1, 0);
        cylinder(this.isCar ? 95 : 62, 5, 64, 1);
        pop();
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
    AGStage.setup(() => editor.camera, { panels: ['#me-panel', '#engine-navbar'], zoom: { min: 110, max: 900 } });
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
