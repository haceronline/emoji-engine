// src/tools/AnimationStudio.js
// Entry Point for move/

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
        AGStage.setup(() => game && game.camera, {
            panels: ['#studio-sidebar-left', '#studio-inspector', '#studio-timeline', '#engine-navbar'], zoom: { min: 110, max: 1200 }
        });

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
        // reappear in the MOVE clip list (the Creator Pipeline round-trip).
        if (typeof AnimationClipRegistry !== 'undefined') {
            AnimationClipRegistry.installInto(game.character.animator, { anatomy: CONFIG.anatomy });
        }

        // Initialize Studio Layer (always active in MOVE — no toggle needed)
        studio = new Studio(game);
        studio.toggle();

        // MOVE is always in studio mode; hide the toggle button permanently.
        if (studio.overlay && studio.overlay.toggleBtn) {
            studio.overlay.toggleBtn.style.display = 'none';
            studio.overlay.container.classList.add('active');
        }

        // MOVE shouldn't render the environment — character-focused view only.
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

        updateCanvasSize();
        game.camera.floor = 0;
        game.camera.theta = 0.5;
        AGSeam.arrive(game.camera);
        AGStage.phoneSheets([['#studio-sidebar-left', '📚'], ['#studio-inspector', '🎛️']]);
        studio.overlay.showTab('walks');
        studio.openCraft('Strut', Craft.walk(Craft.WALKS.strut.p, CONFIG.anatomy));     // open in motion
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

// Input Hooks (P5). Grabbing a joint, or using a panel, holds the camera still.
function mousePressed(e) {
    if (!studio) return;
    const onScene = e && e.target && e.target.tagName === 'CANVAS';
    AGStage.locked = !onScene || !!studio.handleMousePressed();
}

function mouseDragged() {
    if (studio) studio.handleMouseDragged();
}

function mouseReleased() {
    AGStage.locked = false;
    if (studio) studio.handleMouseReleased();
}

function windowResized() {
    updateCanvasSize();
}

function updateCanvasSize() {
    AGStage.resize();
    if (game && game.camera) game.camera.fitToSubject(OrbitCamera.characterRenderHeight(CONFIG), 0.66);
}
