// src/core/Game.js
// Abstract Base Class for Games

class Game {
    constructor(options = {}) {
        const createInput = options.createInput !== false;
        this.input = createInput ? new InputManager() : null;
        this._ownsInput = createInput;
        this._isInitialized = false;
        this._isDisposed = false;
        this.camera = new OrbitCamera(); // Common to most games, but can be overridden
        this.renderer = new SceneRenderer();
    }

    init() {
        if (this._isInitialized && !this._isDisposed) return;
        this._isInitialized = true;
        this._isDisposed = false;
    }

    update(dt = 1 / 60) {
        if (this.input && typeof this.input.update === 'function') {
            this.input.update();
        }
        // Child classes should call super.update() or handle input update themselves
    }

    draw() {
        // Child classes must override
    }

    // ── Helpers de fondo en screen-space ─────────────────────────────────
    // Un quad con resetMatrix() escribe depth a ~la distancia de la cámara
    // default y OCLUYE toda la geometría más lejana. Después de dibujarlo se
    // limpia el z-buffer para que actúe solo como telón de fondo.
    _clearDepth() {
        if (typeof drawingContext !== 'undefined' && drawingContext.DEPTH_BUFFER_BIT) {
            drawingContext.clear(drawingContext.DEPTH_BUFFER_BIT);
        }
    }

    /** Gradiente vertical de fondo. top/bottom = [r,g,b]. */
    _drawBackdropGradient(top, bottom) {
        if (typeof AGWorld !== 'undefined' && AGWorld.ready) { AGWorld.sky(top, bottom); return; }
        try {
            push(); resetMatrix(); noStroke();
            const w = (typeof width  !== 'undefined' ? width  : 800);
            const h = (typeof height !== 'undefined' ? height : 600);
            beginShape();
            fill(top[0], top[1], top[2]);       vertex(-w, -h, 0);
            fill(top[0], top[1], top[2]);       vertex( w, -h, 0);
            fill(bottom[0], bottom[1], bottom[2]); vertex( w, h, 0);
            fill(bottom[0], bottom[1], bottom[2]); vertex(-w, h, 0);
            endShape(CLOSE);
            pop();
        } catch (e) { /* el background() plano ya cubre */ }
        this._clearDepth();
    }

    /** Flash de pantalla completa (daño/muerte). Dibujar AL FINAL del draw. */
    _drawScreenFlash(r, g, b, alpha) {
        if (!(alpha > 0)) return;
        if (typeof AGWorld !== 'undefined' && AGWorld.ready) { AGWorld.flash(r, g, b, alpha); return; }
        try {
            push(); resetMatrix(); noStroke();
            const w = (typeof width  !== 'undefined' ? width  : 800);
            const h = (typeof height !== 'undefined' ? height : 600);
            this._clearDepth();   // garantiza que el flash quede ENCIMA de la escena
            fill(r, g, b, alpha);
            rect(-w, -h, w * 2, h * 2);
            pop();
        } catch (e) {}
    }

    setInputManager(inputManager, options = {}) {
        const ownsInput = options.ownsInput === true;
        if (this.input && this._ownsInput && this.input !== inputManager && typeof this.input.dispose === 'function') {
            this.input.dispose();
        }
        this.input = inputManager || null;
        this._ownsInput = ownsInput;
    }

    dispose() {
        if (this._isDisposed) return;
        this._isDisposed = true;
        this._isInitialized = false;
        if (this.input && this._ownsInput && typeof this.input.dispose === 'function') {
            this.input.dispose();
        }
        if (this._ownsInput) this.input = null;
    }

    unload() {
        this.dispose();
    }

    // Helper to expose to window
    static expose(instance) {
        window.game = instance;
    }
}

// Global Export
if (typeof window !== 'undefined') {
    window.Game = Game;
}
