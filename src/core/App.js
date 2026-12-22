// src/core/App.js
// Main Application Manager
// Handles Game Selection (Walker vs Drifter)

class App {
    constructor() {
        this.activeGame = null;
        this.mode = 'GAME'; // Default to GAME mode always
        this._handleGameChange = (e) => {
            if (e.detail && e.detail.mode) {
                this.loadGame(e.detail.mode);
            }
        };
        this._listeningGameChange = false;
        window.app = this; // Expose for NavBar
    }

    init() {
        console.log("App Initialized");
        if (typeof AGContracts !== 'undefined') {
            AGContracts.assert(typeof DataModel !== 'undefined', 'DATAMODEL_MISSING', 'DataModel must be loaded before App init');
            AGContracts.assert(typeof AGStorage !== 'undefined', 'STORAGE_MISSING', 'AGStorage must be loaded before App init');
        }

        // Listen for Global Switch
        if (!this._listeningGameChange) {
            window.addEventListener('antigravity-game-change', this._handleGameChange);
            this._listeningGameChange = true;
        }

        // Auto-load from Config to skip Menu (since we have NavBar now)
        if (typeof CONFIG !== 'undefined' && CONFIG.gameMode) {
            this.loadGame(CONFIG.gameMode);
        } else {
            this.loadGame('WALKER'); // Default fallback
        }

    }

    loadGame(gameType) {
        // Dispose active game
        if (this.activeGame) {
            if (typeof this.activeGame.dispose === 'function') this.activeGame.dispose();
            else if (typeof this.activeGame.unload === 'function') this.activeGame.unload();
            this.activeGame = null;
        }

        console.log('[App] Loading game mode:', gameType);

        // ── GameRegistry path (todos los modos) ──────────────────────────
        if (typeof GameRegistry !== 'undefined' && GameRegistry.has(gameType)) {
            const result = GameRegistry.instantiate(gameType);
            if (!result) {
                // Modo registrado pero sin factory todavía (próximamente)
                console.warn('[App] Modo sin factory:', gameType, '— usando WALKER como fallback');
                this.loadGame('WALKER');
                return;
            }
            const { game, character } = result;
            this.activeGame = game;

            if (this.activeGame) {
                this.activeGame.id = gameType;
                if (character) {
                    this.activeGame.character = character;
                    if (this.activeGame.body) this.activeGame.body.character = character;
                }
                this.activeGame.init();

                // Cargar snapshot de mapa del modo correcto
                const def = GameRegistry.get(gameType);
                const mapMode = (def && def.mapMode) ? def.mapMode : gameType;
                if (typeof MapService !== 'undefined' && this.activeGame.environment) {
                    const frozen = MapService.getPlaytestSnapshot(mapMode);
                    if (Array.isArray(frozen) && frozen.length > 0) {
                        this.activeGame.environment.obstacles = JSON.parse(JSON.stringify(frozen));
                        if (typeof this.activeGame.environment._rebuildBuckets === 'function') {
                            this.activeGame.environment._rebuildBuckets();
                        }
                        window.__agPlaytestSnapshotActive = true;
                    } else {
                        window.__agPlaytestSnapshotActive = false;
                    }
                }

                window.game = this.activeGame;
                if (this.activeGame.levels()) this.activeGame.level = Math.min(AGProgress.level(gameType), this.activeGame.levels().length - 1);
                this.activeGame.begin();
            }

        } else {
            // ── Fallback legacy para backward compat (WALKER/DRIFT) ───────
            if (gameType === 'DRIFT') {
                this.activeGame = new DriftGame();
                this.activeGame.character = new Car(CONFIG);
            } else {
                this.activeGame = new WalkerGame();
                this.activeGame.character = new Character(CONFIG);
            }
            if (this.activeGame) {
                this.activeGame.init();
                if (typeof this.activeGame.resetFromMap === 'function') this.activeGame.resetFromMap();
                window.game = this.activeGame;
            }
        }

        this.mode = 'GAME';
    }

    dispose() {
        if (this.activeGame) {
            if (typeof this.activeGame.dispose === 'function') this.activeGame.dispose();
            else if (typeof this.activeGame.unload === 'function') this.activeGame.unload();
            this.activeGame = null;
        }
        if (this._listeningGameChange) {
            window.removeEventListener('antigravity-game-change', this._handleGameChange);
            this._listeningGameChange = false;
        }
    }

    update(dt = 1 / 60) {
        if (this.activeGame) {
            if (typeof this.activeGame.tick === 'function') this.activeGame.tick(dt);
            else this.activeGame.update(dt);
        }
    }

    draw() {
        if (this.activeGame) {
            // PLAY light pipeline (shadows, sky, fog). Must be closed even if a
            // game throws, or the next frame would record twice.
            const world = (typeof AGWorld !== 'undefined') ? AGWorld : null;
            if (world) world.begin();
            const g = this.activeGame, p = g.playerPosition || (g.character && g.character.position) || { x: 0, y: 0, z: 0 };
            const gone = world && typeof AGSeam !== 'undefined' ? AGSeam.gone : 0;       // back from a grid: the world grows
            if (gone) world.setGone(gone, p);
            if (typeof AGSeam !== 'undefined') AGSeam.melt();
            try {
                g.draw();
                if (gone && g.environment) world.grid(p);
            }
            finally { if (world) world.end(); }
        } else {
            // Fallback if no game loaded yet (shouldn't happen with auto-load)
            background(20);
            fill(255);
            textAlign(CENTER, CENTER);
            text(AGI18n.t("Loading..."), 0, 0);
        }
    }
}
