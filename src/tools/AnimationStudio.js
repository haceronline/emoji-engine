// src/tools/AnimationStudio.js
// Entry Point for animation_studio.html

let game;
let studio;

// Helper to show error on screen
function showError(e) {
    let d = document.getElementById('error-log');
    if (!d) {
        d = document.createElement('div');
        d.id = 'error-log';
        d.style.position = 'absolute';
        d.style.top = '10px';
        d.style.left = '10px';
        d.style.color = 'red';
        d.style.background = 'rgba(0,0,0,0.8)';
        d.style.padding = '10px';
        d.style.zIndex = '9999';
        document.body.appendChild(d);
    }
    d.innerText = e.toString() + "\n" + e.stack;
    console.error(e);
}

function setup() {
    try {
        // Initial Canvas
        createCanvas(windowWidth, windowHeight, WEBGL);

        // Config Setup
        updateAnatomyFromMeta(); // From Config.js

        // Initialize Game Engine (Shared Core)
        game = new StudioGame();
        game.init(); // Initialize both contexts
        game.setContext('WALKER'); // FORCE Walker Mode for Animation Studio
        // CRITICAL: Disable state control on the INNER games, otherwise they force 'IDLE' every frame
        game.walker.disableStateControl = true;
        game.drift.disableStateControl = true;

        // Bring previously-authored library clips into the animator so they
        // reappear in the MOVES clip list (the Creator Pipeline round-trip).
        if (typeof AnimationClipRegistry !== 'undefined') {
            AnimationClipRegistry.installInto(game.character.animator, { anatomy: CONFIG.anatomy });
        }

        // Initialize Studio Layer (always active in MOVES — no toggle needed)
        studio = new Studio(game);
        studio.toggle();

        // MOVES is always in studio mode; hide the toggle button permanently.
        if (studio.overlay && studio.overlay.toggleBtn) {
            studio.overlay.toggleBtn.style.display = 'none';
            studio.overlay.container.classList.add('active');
        }

        // MOVES shouldn't render the environment — character-focused view only.
        game.showEnvironment = false;

        // AUTO-LOAD MODELLER SCENE (Disabled per user request)
        /*
        try {
            let savedScene = localStorage.getItem('antigravity_scene');
            if (savedScene) {
                game.loadProps(savedScene);
                console.log("AnimationStudio: Loaded external scene.");
            }
        } catch (err) {
            console.warn("Could not load saved scene:", err);
        }
        */

        // Helper: Expose character to window
        window.character = game.character;
        window.game = game;
        window.studio = studio;

        // Resizing logic
        updateCanvasSize();
    } catch (e) {
        showError(e);
    }
}

function draw() {
    try {
        if (!game || !studio) return;

        // Game Update (Process Input, Physics, etc.)
        game.update();

        // Studio Override Update
        studio.update(1 / 60);

        // Draw Game (Environment + Character)
        game.draw();

        // Draw Studio Overlay (Gizmos)
        if (studio) studio.draw();
    } catch (e) {
        showError(e);
        noLoop();
    }
}

// Input Hooks (P5)
function mousePressed() {
    if (studio) studio.handleMousePressed();
}

function mouseDragged() {
    if (studio) studio.handleMouseDragged();
}

function mouseReleased() {
    if (studio) studio.handleMouseReleased();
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
    // Frame the actual character size instead of a hardcoded radius — the old
    // fixed 500–800 left the biped occupying ~20% of the viewport.
    if (game && game.camera && typeof game.camera.fitToSubject === 'function') {
        game.camera.fitToSubject(OrbitCamera.characterRenderHeight(CONFIG), 0.5);
    }
}
