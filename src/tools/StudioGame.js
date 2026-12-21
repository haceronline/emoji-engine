// src/tools/StudioGame.js
// A wrapper Game class for Studios that allows switching between Walker and Drift context

class StudioGame extends Game {
    constructor() {
        super({ createInput: false });
        this.activeContext = 'WALKER'; // Default
        this.walker = new WalkerGame();
        this.drift = new DriftGame();
        this.sharedInput = new InputManager();
        if (typeof this.walker.setInputManager === 'function') {
            this.walker.setInputManager(this.sharedInput, { ownsInput: false });
        }
        if (typeof this.drift.setInputManager === 'function') {
            this.drift.setInputManager(this.sharedInput, { ownsInput: false });
        }
        this._handleGameChange = (e) => {
            if (e.detail && e.detail.mode) {
                this.setContext(e.detail.mode);
            }
        };
        this._listeningGameChange = false;

        // Initialize default
        this.currentGame = this.walker;

        // Expose components
        this.environment = this.walker.environment;
        this.character = this.walker.character;
    }

    init() {
        super.init();
        this.walker.init();
        this.drift.init();

        // Initial Context from Config
        if (typeof CONFIG !== 'undefined' && CONFIG.gameMode) {
            this.setContext(CONFIG.gameMode);
        }

        // Listen for Global Navbar changes
        if (!this._listeningGameChange) {
            window.addEventListener('antigravity-game-change', this._handleGameChange);
            this._listeningGameChange = true;
        }
    }

    setContext(mode) {
        if (mode === 'WALKER') {
            this.currentGame = this.walker;
            this.environment = this.walker.environment;
            this.character = this.walker.character; // The Biped
            this.activeContext = 'WALKER';
            if (this.camera) this.camera.radius = 600;
        } else if (mode === 'DRIFT') {
            this.currentGame = this.drift;
            this.environment = this.drift.environment;
            this.character = this.drift.character; // The Car
            this.activeContext = 'DRIFT';
            if (this.camera) this.camera.radius = 800;
        }
    }

    update(dt = 1 / 60) {
        this.currentGame.update(dt);
        // Sync camera (optional, careful with override)
    }

    draw() {
        // If showEnvironment is false, we might need a way to tell currentGame not to draw env?
        // Or we draw character directly here?
        // Simpler: methods in Game classes to drawOnlyCharacter?

        if (this.showEnvironment === false) {
            background(30);

            // Character-focused studios (MOVES) draw the character at the ORIGIN,
            // not at the inner game's playerPosition. The inner game's camera was
            // already pointed at its faraway spawn point during update(), which
            // would frame empty space. Re-aim our own orbit camera at the origin
            // so the character is centered — and so the Studio gizmo/raycaster
            // (which read game.camera) match the camera that's actually applied.
            if (this.camera && typeof this.camera.update === 'function') {
                this.camera.update(createVector(0, 0, 0), createVector(0, 0));
            }

            // Lighting needs to be here if we skip game.draw()
            ambientLight(180);
            directionalLight(255, 255, 255, 0.5, 0.8, -0.5);

            if (this.character && this.character.display) this.character.display();
            // For drift car
            if (this.character && this.character.draw) this.character.draw();
        } else {
            this.currentGame.draw();
        }
    }

    updateMapData(data, mode = this.activeContext) {
        if (mode === 'DRIFT') {
            if (typeof this.drift.updateMapData === 'function') this.drift.updateMapData(data);
            else if (this.drift.environment) this.drift.environment.updateData(data);
            return;
        }
        if (typeof this.walker.updateMapData === 'function') this.walker.updateMapData(data);
        else if (this.walker.environment) this.walker.environment.updateData(data);
    }

    updateMap(data, mode = this.activeContext) {
        this.updateMapData(data, mode);
    }

    dispose() {
        if (this.walker && typeof this.walker.dispose === 'function') this.walker.dispose();
        if (this.drift && typeof this.drift.dispose === 'function') this.drift.dispose();
        if (this.sharedInput && typeof this.sharedInput.dispose === 'function') {
            this.sharedInput.dispose();
            this.sharedInput = null;
        }
        if (this._listeningGameChange) {
            window.removeEventListener('antigravity-game-change', this._handleGameChange);
            this._listeningGameChange = false;
        }
        super.dispose();
    }

    unload() {
        this.dispose();
    }
}
