// src/tools/CustomizationEditor.js
// Standalone Editor Logic for Customization Module

class CustomizationEditor {
    constructor() {
        this.config = CONFIG;
        this._injectCSS('src/studio/ui/studio.css');
        this.gui = new lil.GUI({ title: 'Customize' });
        this.gui.domElement.classList.add('ag-shell-panel', 'ag-customs-gui');
        if (typeof CustomsPanels !== 'undefined') {
            this.panels = new CustomsPanels(this.config);
            this.panels.mountControls(this.gui.domElement);
            this.panels.onSelectCharacter = (type) => this.setCharacterType(type);
        }
        this.setupGUI();



        // Character Instance for Preview
        // Check Character Type
        this.charType = (CONFIG.characterType) ? CONFIG.characterType : 'WALKER';

        if (this.charType === 'CAR') {
            this.character = new Car(CONFIG);
            // Car doesn't have physics.groundHeight in same way, but Car entity handles itself
        } else {
            this.character = new Character(CONFIG);
            this.character.physics.groundHeight = 0;
        }

        this.camera = new OrbitCamera();
        this.input = new InputManager(); // For rotation

        // Instalar clips de la librería para que el personaje anime en preview.
        // La edición de animaciones vive en MOVES, no en CUSTOMS.
        this._installClipsInto(this.character);
        this._applyTypeVisibility();
        this._mountGemCounter();
    }

    // Install authored library clips onto a Character's animator (no-op for Car).
    _installClipsInto(character) {
        if (!character || !character.animator) return;
        if (typeof AnimationClipRegistry !== 'undefined') {
            AnimationClipRegistry.installInto(character.animator, { anatomy: CONFIG.anatomy });
        }
    }

    // A dropdown in the GUI to preview any built-in or authored animation.
    _setupAnimationPicker() {
        if (!this.gui) return;
        this._animState = { clip: 'IDLE' };
        this.animFolder = this.gui.addFolder('Animation');
        const names = (this.character && this.character.animator && this.character.animator.getAllClipNames)
            ? this.character.animator.getAllClipNames()
            : ['IDLE'];
        this.animClipCtrl = this.animFolder.add(this._animState, 'clip', names).name('Preview Clip').onChange((v) => {
            if (this.character && this.character.animator) this.character.animator.play(v);
        });
        this.animFolder.add({ refresh: () => this._refreshAnimList() }, 'refresh').name('↻ Reload Library');
        // Start on the current selection.
        if (this.character && this.character.animator) this.character.animator.play(this._animState.clip);
    }

    // Rebuild the dropdown options from the live animator (after a reload or
    // type switch). lil-gui can't mutate options in place, so swap the list.
    _refreshAnimList() {
        if (!this.animFolder || !this.character || !this.character.animator) return;
        this._installClipsInto(this.character);
        const names = this.character.animator.getAllClipNames();
        if (this.animClipCtrl && typeof this.animClipCtrl.options === 'function') {
            const keep = names.includes(this._animState.clip) ? this._animState.clip : 'IDLE';
            this.animClipCtrl = this.animClipCtrl.options(names).onChange((v) => {
                if (this.character && this.character.animator) this.character.animator.play(v);
            });
            this._animState.clip = keep;
            this.animClipCtrl.setValue(keep);
        }
    }

    setupGUI() {
        // ── 1. PERSONAJE ─────────────────────────────────────────────────
        // Tipo, preset de color, cuerpo, cara.
        const personaje = this.gui.addFolder('Personaje');

        this._modeCtrl = { type: CONFIG.characterType || 'WALKER' };
        this.charTypeCtrl = personaje.add(this._modeCtrl, 'type', ['WALKER', 'CAR'])
            .name('Tipo').onChange(v => this.setCharacterType(v));

        // Presets de color — los bloqueados muestran su coste en 💎
        const themeObj = { current: 'Mono' };
        const themeOptions = this._buildThemeOptions();
        this._themeCtrl = personaje.add(themeObj, 'current', themeOptions)
            .name('Preset').onChange(label => {
                // Extraer el nombre real del tema (sin el suffix de coste)
                const themeName = label.split(' ')[0];
                if (!this._isThemeFree(themeName)) {
                    const cost = (typeof AGProgress !== 'undefined') ? AGProgress.costOf('theme', themeName) : 0;
                    const have = (typeof AGProgress !== 'undefined') ? AGProgress.totalGems() : 0;
                    this._showToast(`Necesitas ${cost}💎 · Tienes ${have}💎`);
                    return;
                }
                const t = this.config.themes[themeName];
                if (t) {
                    for (const k in t) this.config.colors[k] = t[k];
                    this.config.accessories.color = t.limb;
                    this.config.accessories.secondaryColor = t.chest;
                    this.onUpdate();
                }
            });

        // Accesorios bloqueados — también filtrar
        // (manejado en la sección Cosméticos más abajo)

        // Cuerpo
        this.bodyFolder = personaje.addFolder('Cuerpo');
        this.bodyFolder.add(this.config.meta, 'height', 0, 1).name('Altura').onChange(() => this.onUpdate());
        this.bodyFolder.add(this.config.meta, 'build', 0, 1).name('Complexión').onChange(() => this.onUpdate());

        // Cara
        this.faceFolder = personaje.addFolder('Cara');
        this.faceFolder.add(this.config.face, 'style', ['Geometric', 'Emoji'])
            .name('Estilo').onChange(() => { this.updateFaceUI(); this.onUpdate(); });
        this.emojiControls = [];
        this.emojiControls.push(
            this.faceFolder.add(this.config.face, 'emoji').name('Emoji').onChange(() => this.onUpdate())
        );
        this.geoFolder = this.faceFolder.addFolder('Rasgos');
        this.geoFolder.add(this.config.face, 'eyeSize', 1, 15).name('Ojos').onChange(() => this.onUpdate());
        this.geoFolder.add(this.config.face, 'eyeSpacing', 0, 30).name('Separación').onChange(() => this.onUpdate());
        this.geoFolder.add(this.config.face, 'smile', -1, 1).name('Expresión').onChange(() => this.onUpdate());
        this.geoFolder.add(this.config.face, 'mouthWidth', 1, 30).name('Boca').onChange(() => this.onUpdate());

        // ── 2. COSMÉTICOS ────────────────────────────────────────────────
        // Accesorios y apariencia del personaje.
        this.accFolder = this.gui.addFolder('Cosméticos');
        const hatOptions = this._buildHatOptions();
        this._hatCtrl = this.accFolder.add({ hat: 'none' }, 'hat', hatOptions)
            .name('Sombrero').onChange(label => {
                const hatName = label.split(' ')[0];
                if (!this._isHatFree(hatName)) {
                    const cost = (typeof AGProgress !== 'undefined') ? AGProgress.costOf('hat', hatName) : 0;
                    const have = (typeof AGProgress !== 'undefined') ? AGProgress.totalGems() : 0;
                    this._showToast(`Necesitas ${cost}💎 · Tienes ${have}💎`);
                    return;
                }
                this.config.accessories.type = hatName;
                this.onUpdate();
            });

        // ── 3. APARIENCIA ────────────────────────────────────────────────
        // Color de acento del engine (aplica a toda la UI), más acciones.
        // World DNA se gestiona desde MAPS. Animaciones desde MOVES.
        const apariencia = this.gui.addFolder('Apariencia');

        const savedAccent = (CONFIG.settings && CONFIG.settings.accentColor)
            ? CONFIG.settings.accentColor : '#5b7cfa';
        this._appearance = { accentColor: savedAccent };
        apariencia.addColor(this._appearance, 'accentColor')
            .name('Acento UI').onChange(v => {
                document.documentElement.style.setProperty('--c-accent', v);
                if (CONFIG.settings) CONFIG.settings.accentColor = v;
                CONFIG.save();
            });

        apariencia.add({ fn: () => this.randomize() }, 'fn').name('✦ Sorpréndeme');
        apariencia.add({
            fn: () => {
                if (typeof AGStorage !== 'undefined') {
                    AGStorage.removeSession('session_config', { legacyKeys: ['ANTIGRAVITY_SESSION_CONFIG'] });
                } else if (typeof sessionStorage !== 'undefined') {
                    sessionStorage.removeItem('ANTIGRAVITY_SESSION_CONFIG');
                }
                window.location.reload();
            }
        }, 'fn').name('Restaurar defaults');

        this.updateFaceUI();
        this._applyTypeVisibility();
    }

    // Switch the customizable object (driven by the left list OR the GUI
    // dropdown). Swaps the previewed character (already centered at the scene
    // origin in draw()), keeps the GUI dropdown in sync, hides controls that
    // don't apply to the chosen type, and refreshes the left list highlight.
    setCharacterType(type) {
        if (type !== 'WALKER' && type !== 'CAR') return;
        CONFIG.characterType = type;
        CONFIG.save();
        if (this._modeCtrl) this._modeCtrl.type = type;
        if (this.charTypeCtrl) this.charTypeCtrl.updateDisplay();
        this.onUpdate();                 // rebuilds the character if the type changed
        this._applyTypeVisibility();
        if (this.panels && this.panels.update) this.panels.update();
    }

    // ── Helpers de desbloqueo ────────────────────────────────────────────

    _gems() {
        return (typeof AGProgress !== 'undefined') ? AGProgress.totalGems() : 0;
    }

    _isThemeFree(name) {
        if (typeof AGProgress === 'undefined') return true;
        return AGProgress.isThemeUnlocked(name);
    }

    _isHatFree(name) {
        if (typeof AGProgress === 'undefined') return true;
        return AGProgress.isHatUnlocked(name);
    }

    // Construye las opciones del dropdown de temas con locks visibles.
    _buildThemeOptions() {
        return Object.keys(this.config.themes).map(name => {
            if (this._isThemeFree(name)) return name;
            const cost = (typeof AGProgress !== 'undefined') ? AGProgress.costOf('theme', name) : 0;
            return `${name} 🔒${cost}💎`;
        });
    }

    _buildHatOptions() {
        const hats = ['none', 'wizard', 'magician', 'cap'];
        return hats.map(h => {
            if (this._isHatFree(h)) return h;
            const cost = (typeof AGProgress !== 'undefined') ? AGProgress.costOf('hat', h) : 0;
            return `${h} 🔒${cost}💎`;
        });
    }

    // Toast pequeño para informar de ítems bloqueados.
    _showToast(msg) {
        let t = document.getElementById('customs-toast');
        if (!t) {
            t = document.createElement('div');
            t.id = 'customs-toast';
            t.style.cssText = `position:fixed;top:60px;left:50%;transform:translateX(-50%);
                z-index:2100;background:var(--c-surface,#161820);
                border:1px solid var(--c-border,#252830);color:var(--c-text,#e2e4ed);
                padding:8px 18px;border-radius:var(--radius,6px);font-size:12px;
                font-family:var(--ag-font,monospace);pointer-events:none;
                opacity:0;transition:opacity .2s;`;
            document.body.appendChild(t);
        }
        t.textContent = msg;
        t.style.opacity = '1';
        clearTimeout(this._toastTimer);
        this._toastTimer = setTimeout(() => { t.style.opacity = '0'; }, 1800);
    }

    // Cuerpo/Cara/Cosméticos solo aplican al humanoid Explorer.
    _applyTypeVisibility() {
        const isCar = (CONFIG.characterType === 'CAR');
        const setVis = (folder, show) => { if (folder) { show ? folder.show() : folder.hide(); } };
        setVis(this.bodyFolder, !isCar);
        setVis(this.faceFolder, !isCar);
        setVis(this.accFolder, !isCar);
    }

    randomize() {
        // 1. Body
        this.config.meta.height = Math.random();
        this.config.meta.build = Math.random();

        // 2. Face
        this.config.face.style = Math.random() > 0.5 ? 'Geometric' : 'Emoji';
        if (this.config.face.style === 'Geometric') {
            this.config.face.eyeSize = 1 + Math.random() * 14;
            this.config.face.eyeSpacing = Math.random() * 30;
            this.config.face.smile = -1 + Math.random() * 2;
            this.config.face.mouthWidth = 1 + Math.random() * 29;
        } else {
            const emojis = ['😃', '😎', '🤖', '👻', '👽', '🤡', '🤠', '💀'];
            this.config.face.emoji = emojis[Math.floor(Math.random() * emojis.length)];
        }

        // 3. Accessories
        const hats = ['none', 'wizard', 'magician', 'cap'];
        this.config.accessories.type = hats[Math.floor(Math.random() * hats.length)];

        // 4. Colors (Pick a random theme)
        const themes = Object.keys(this.config.themes);
        const randomTheme = themes[Math.floor(Math.random() * themes.length)];
        const t = this.config.themes[randomTheme];
        if (t) {
            for (let k in t) this.config.colors[k] = t[k];
            this.config.accessories.color = t.limb;
            this.config.accessories.secondaryColor = t.chest;
        }

        // 5. World DNA seed reroll
        this.config.worldDNA.seed = 1 + Math.floor(Math.random() * 9999);

        // Update UI logic
        this.updateFaceUI();
        this.onUpdate();

        // Sync GUI controllers
        this.gui.controllersRecursive().forEach(c => c.updateDisplay());
    }

    updateFaceUI() {
        const isEmoji = this.config.face.style === 'Emoji';
        this.emojiControls.forEach(ctrl => isEmoji ? ctrl.show() : ctrl.hide());
        if (isEmoji) this.geoFolder.hide();
        else this.geoFolder.show();
    }

    onUpdate() {
        // Trigger anatomy recalc (fast — just math)
        updateAnatomyFromMeta();

        // Save to Persistence
        CONFIG.save();
        if (this.panels && this.panels.update) this.panels.update();

        // Refresh character visuals without the cost of a full reconstruction.
        // Only rebuild from scratch when the character TYPE changes.
        const needsTypeSwitch = (CONFIG.characterType === 'CAR') !== (this.character instanceof Car);
        if (needsTypeSwitch) {
            if (CONFIG.characterType === 'CAR') {
                this.character = new Car(CONFIG);
            } else {
                this.character = new Character(CONFIG);
                // New animator instance — reinstall library clips and resume the
                // previewed animation so the picker keeps working after a switch.
                this._installClipsInto(this.character);
                if (this._animState && this.character.animator) {
                    const names = this.character.animator.getAllClipNames();
                    const nm = names.includes(this._animState.clip) ? this._animState.clip : 'IDLE';
                    this.character.animator.play(nm);
                }
            }
        } else if (typeof this.character.refresh === 'function') {
            // Character.refresh() rebuilds renderer+physics in-place — no clip state lost
            this.character.refresh();
        }
        // Car reads config.colors on every update() already — no explicit refresh needed.
    }

    update() {
        this.input.update();

        // Idle turntable: slowly orbit the preview so the user sees the whole
        // 3D character while customizing. Pauses while they interact (drag to
        // orbit, or adjust a slider — both hold the mouse button) and resumes
        // after a short grace period so it doesn't jump the instant they let go.
        const now = (typeof millis === 'function') ? millis() : Date.now();
        const interacting = (typeof mouseIsPressed !== 'undefined' && mouseIsPressed)
            || (typeof document !== 'undefined' && document.pointerLockElement);
        if (interacting) {
            this._lastInteract = now;
        } else if (!this._lastInteract || (now - this._lastInteract) > 900) {
            this.camera.theta += 0.005;   // ~one revolution every ~21s at 60fps
        }

        // Live re-fit: body sliders change anatomy every frame, so keep the
        // framing glued to the character's real height. The Car preview isn't
        // a biped — keep a fixed comfortable radius for it.
        if (typeof this.camera.fitToSubject === 'function') {
            if (CONFIG.characterType === 'CAR') this.camera.radius = 700;
            else this.camera.fitToSubject(OrbitCamera.characterRenderHeight(CONFIG), 0.5);
        }

        this.camera.update(createVector(0, 0, 0), this.input.getMouseDelta());
        this.character.update(0.016, createVector(0, 0, 0), 0, 0);
    }

    draw() {
        // Use Configured Background
        background(CONFIG.colors.background);

        // Lights
        ambientLight(100);
        directionalLight(255, 255, 255, 0.5, 0.5, -0.5);

        push();
        this.character.display();
        pop();
    }

    // Gem counter — visible encima de la GUI, se actualiza en tiempo real.
    _mountGemCounter() {
        if (document.getElementById('customs-gem-bar')) return;
        const bar = document.createElement('div');
        bar.id = 'customs-gem-bar';
        bar.style.cssText = `
            position:fixed; top:44px; right:0; width:var(--ag-side-width,280px);
            background:var(--c-surface-2,#1c1e27); border-bottom:1px solid var(--c-border,#252830);
            padding:8px 16px; display:flex; align-items:center; gap:8px;
            font-family:var(--ag-font-display,monospace); font-size:10px;
            letter-spacing:.08em; text-transform:uppercase; color:var(--c-text-dim,#5a5f7a);
            box-sizing:border-box; z-index:950;
        `;
        const ico = document.createElement('span');
        ico.textContent = '💎';
        ico.style.fontSize = '14px';
        const count = document.createElement('span');
        count.id = 'customs-gem-count';
        const n = (typeof AGProgress !== 'undefined') ? AGProgress.totalGems() : 0;
        count.textContent = `${n} Gemas`;
        const hint = document.createElement('span');
        hint.style.cssText = 'margin-left:auto;font-size:9px;color:var(--c-text-dim,#5a5f7a);';
        hint.textContent = 'colecta en PLAY';
        bar.appendChild(ico); bar.appendChild(count); bar.appendChild(hint);
        document.body.appendChild(bar);
        // Actualizar cuando cambien las gemas
        window.addEventListener('ag-gems-changed', (e) => {
            const el = document.getElementById('customs-gem-count');
            if (el) el.textContent = `${(e && e.detail && e.detail.total) || 0} Gemas`;
        });
    }

    _injectCSS(href) {
        if (!document || !document.head) return;
        if (document.querySelector(`link[data-ag-css="${href}"]`)) return;
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = href;
        link.dataset.agCss = href;
        document.head.appendChild(link);
    }
}


// Global Setup for P5
let editor;
function setup() {
    createCanvas(windowWidth, windowHeight, WEBGL);
    updateAnatomyFromMeta(); // Ensure initial state is correct from loaded config
    editor = new CustomizationEditor();

    // Initial Resize Check
    updateCanvasSize();
}

function draw() {
    editor.update();
    editor.draw();
}

function windowResized() {
    updateCanvasSize();
}

function updateCanvasSize() {
    if (CONFIG && CONFIG.view && CONFIG.view.aspect) {
        let mode = CONFIG.view.aspect;
        if (mode === 'Square') resizeCanvas(600, 600);
        else if (mode === 'Vertical') resizeCanvas(400, 711);
        else if (mode === 'Horizontal') resizeCanvas(800, 450);
        else resizeCanvas(windowWidth, windowHeight);
    } else {
        resizeCanvas(windowWidth, windowHeight);
    }
    // Frame the character to its real size (anatomy sliders change it live),
    // instead of the old hardcoded 500–800 radius that left it tiny. The
    // customizer is exactly where body proportions change, so re-fit here.
    if (editor && editor.camera && typeof editor.camera.fitToSubject === 'function') {
        editor.camera.fitToSubject(OrbitCamera.characterRenderHeight(CONFIG), 0.5);
    }
}
