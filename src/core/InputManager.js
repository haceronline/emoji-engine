// InputManager.js
// Handles Keyboard and Mouse Input abstraction
// Maps physical keys to abstract Game Actions (Move, Jump, Camera)

const FINGER = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'];

class InputManager {
    static _ensureStats() {
        if (typeof window === 'undefined') return null;
        if (!window.__agInputStats) {
            window.__agInputStats = {
                instancesCreated: 0,
                instancesDisposed: 0,
                listenersBound: 0,
                listenersUnbound: 0,
                activeInstances: 0
            };
        }
        return window.__agInputStats;
    }

    static _onConstruct() {
        const stats = InputManager._ensureStats();
        if (!stats) return;
        stats.instancesCreated += 1;
        stats.activeInstances += 1;
    }

    static _onDispose() {
        const stats = InputManager._ensureStats();
        if (!stats) return;
        stats.instancesDisposed += 1;
        stats.activeInstances = Math.max(0, stats.activeInstances - 1);
    }

    static _onBind() {
        const stats = InputManager._ensureStats();
        if (!stats) return;
        stats.listenersBound += 2; // keydown + keyup
    }

    static _onUnbind() {
        const stats = InputManager._ensureStats();
        if (!stats) return;
        stats.listenersUnbound += 2; // keydown + keyup
    }

    constructor() {
        this.keys = {};
        this.taps = {};              // keys pressed since the last frame
        this.moveInput = createVector(0, 0); // X = Horizontal (Strafe), Y = Vertical (Forward/Back)
        this.mouseDelta = createVector(0, 0);
        this.isJumpPressed = false;
        this.isRunPressed = false;
        this.isWavePressed = false;
        this.isDancePressed = false;
        // Analog virtual stick (touch). When active it overrides key-based move.
        // Buttons (jump/run/interact/wave) are driven through `this.keys` directly
        // by the mobile layer, so only the analog axis needs a virtual channel.
        this.virtualMove = { x: 0, y: 0, active: false };
        this.dash = false;           // running without holding Shift
        // A finger on the picture looks around, as the mouse does.
        this._look = { id: null, x: 0, y: 0, dx: 0, dy: 0 };
        this._finger = (e) => {
            const k = this._look;
            if (e.pointerType !== 'touch') return;
            if (e.type === 'pointerdown') { if (k.id === null && e.target && e.target.tagName === 'CANVAS') { k.id = e.pointerId; k.x = e.clientX; k.y = e.clientY; } return; }
            if (e.pointerId !== k.id) return;
            if (e.type === 'pointermove') { k.dx += e.clientX - k.x; k.dy += e.clientY - k.y; k.x = e.clientX; k.y = e.clientY; } else k.id = null;
        };
        this._listenersBound = false;
        this._disposed = false;
        this._handleKeyDown = (e) => {
            const typing = e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
            if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
            if (!e.repeat) {
                this.taps[e.code] = true;
                // Twice the same way: you run until you let go. Many keyboards cannot take
                // Shift, an arrow and Space at once.
                if (/^(Key[WASD]|Arrow)/.test(e.code)) {
                    const now = performance.now();
                    if (this._last === e.code && now - this._lastAt < 300) this.dash = true;
                    this._last = e.code; this._lastAt = now;
                }
            }
            this.keys[e.code] = true;
            this.updateMoveInput();
        };
        this._handleKeyUp = (e) => {
            this.keys[e.code] = false;
            this.updateMoveInput();

            if (e.code === 'Space') this.isJumpPressed = false;
        };

        InputManager._onConstruct();
        this.initListeners();
    }

    initListeners() {
        if (this._listenersBound) return;
        this._listenersBound = true;

        // Keyboard Down
        window.addEventListener('keydown', this._handleKeyDown);

        // Keyboard Up
        window.addEventListener('keyup', this._handleKeyUp);
        InputManager._onBind();
        FINGER.forEach((n) => window.addEventListener(n, this._finger));

        // Mouse Movement (Pointer Lock mostly, but standard delta for now)
        // We might want to use p5's movedX/movedY but a native listener is robust
    }

    update() {
        // Reset single-frame inputs if necessary
        // Update moveInput based on currently held keys
        this.updateMoveInput();

        // In p5, movedX and movedY are available globally in draw/main loop, 
        // but let's capture them if passed or poll them.
        // Actually, distinct mouse handling is better done via p5's events or just reading `movedX` in the update loop.
        // We'll store p5's movedX/Y here if the Game class passes them, or just read them directly if we assume global p5.
        // Let's assume global p5 for `movedX`, `movedY`.

        const k = this._look;
        if (k.id !== null || k.dx || k.dy) { this.mouseDelta.set(k.dx, k.dy); k.dx = k.dy = 0; } else this.mouseDelta.set(movedX, movedY);
    }

    updateMoveInput() {
        // Horizontal (A/D or Arrows)
        let x = 0;
        if (this.keys['KeyA'] || this.keys['ArrowLeft']) x -= 1;
        if (this.keys['KeyD'] || this.keys['ArrowRight']) x += 1;

        // Vertical (W/S or Arrows)
        // Forward is usuall -Z in 3D, dependent on camera. 
        // Here we just map Input: Up = 1, Down = -1. 
        // The Game/Camera/Physics will decide what "Up" means in world space.
        let y = 0;
        if (this.keys['KeyW'] || this.keys['ArrowUp']) y += 1;
        if (this.keys['KeyS'] || this.keys['ArrowDown']) y -= 1;

        // Touch stick overrides keyboard when engaged (analog, not normalized to 1
        // so the player can walk slowly by nudging the stick).
        if (this.virtualMove.active && (this.virtualMove.x !== 0 || this.virtualMove.y !== 0)) {
            this.moveInput.set(this.virtualMove.x, this.virtualMove.y);
            const m = this.moveInput.magSq();
            if (m > 1) this.moveInput.normalize();
        } else {
            this.moveInput.set(x, y);
            if (this.moveInput.magSq() > 0) this.moveInput.normalize();
        }

        if (x === 0 && y === 0) this.dash = false;
        // The stick all the way out is running, so the other thumb is free to jump.
        const s = this.virtualMove, far = s.active && s.x * s.x + s.y * s.y > 0.84, walks = !(window.game && window.game.id === 'DRIFT');
        this.isRunPressed = !!this.keys['ShiftLeft'] || !!this.keys['ShiftRight'] || (walks && (this.dash || far));
        // Jump is a trigger, effectively. 
        this.isJumpPressed = !!this.keys['Space'];
        this.isWavePressed = !!this.keys['KeyQ'];
        this.isDancePressed = !!this.keys['KeyF'];
    }

    // Set the analog touch stick (x,y in -1..1; forward = +y). Pass active=false
    // to release. Called by MobileControls.
    setVirtualMove(x, y, active = true) {
        this.virtualMove.x = x || 0;
        this.virtualMove.y = y || 0;
        this.virtualMove.active = !!active;
        this.updateMoveInput();
    }

    // Press/release a physical-key action from a virtual control (mobile buttons).
    setVirtualKey(code, pressed) {
        if (pressed && !this.keys[code]) this.taps[code] = true;
        this.keys[code] = !!pressed;
        this.updateMoveInput();
    }

    /** Was one of these keys pressed since the last frame? */
    tap(...codes) { return codes.some((c) => this.taps[c]); }
    held(...codes) { return codes.some((c) => this.keys[c]); }
    /** Any sign of the player wanting to play. */
    any() { return this.moveInput.magSq() > 0.02 || ['Space', 'ShiftLeft', 'KeyC', 'KeyF', 'KeyQ', 'KeyE'].some((c) => this.taps[c]); }
    endFrame() { this.taps = {}; }
    /** Let go of everything (a menu opened). */
    release() { this.keys = {}; this.taps = {}; this.dash = false; this.virtualMove.active = false; this.updateMoveInput(); }

    // Getters for cleaner API
    getAxisInput() {
        return this.moveInput;
    }

    getJump() {
        return this.isJumpPressed;
    }

    getWave() {
        return this.isWavePressed;
    }

    getDance() {
        return this.isDancePressed;
    }

    getRun() {
        return this.isRunPressed;
    }

    getMouseDelta() {
        return this.mouseDelta;
    }

    dispose() {
        if (this._disposed) return;
        if (this._listenersBound) {
            window.removeEventListener('keydown', this._handleKeyDown);
            window.removeEventListener('keyup', this._handleKeyUp);
            FINGER.forEach((n) => window.removeEventListener(n, this._finger));
            this._listenersBound = false;
            InputManager._onUnbind();
        }
        InputManager._onDispose();
        this._disposed = true;
    }
}

if (typeof window !== 'undefined') {
    window.InputManager = InputManager;
}
