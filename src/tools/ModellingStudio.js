// src/tools/ModellingStudio.js
// Entry Point for modelling_studio.html

let game;
let modeller;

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
        AGStage.setup(() => game && game.walker && game.walker.camera, {
            panels: ['#studio-sidebar-left', '#studio-inspector', '#studio-topbar'], zoom: { min: 120, max: 1800 }
        });

        // Config Setup (if needed)
        // updateAnatomyFromMeta(); 

        // Initialize Game Engine (Shared Core)
        game = new StudioGame();
        game.init();
        // game.disableStateControl = true; 

        // Initialize Modeller (Exclusive to this page)
        modeller = new Modeller(game);

        // Auto-load
        modeller.loadFromLocalStorage();

        // Expose to window for debugging
        window.game = game;
        window.modeller = modeller;

        // Reset walker position to origin so camera focuses on modeller objects
        // (WalkerGame may load the saved map and place player at a large MAP coordinate)
        if (game.walker && game.walker.playerPosition) {
            game.walker.playerPosition.set(0, 0, 0);
        }
        // Also set a good initial camera angle for modelling.
        // In p5 WEBGL, +Y is DOWN, so phi must be > PI/2 to put the camera ABOVE the ground.
        if (game.walker && game.walker.camera) {
            game.walker.camera.phi = 2.0;    // ~115° from zenith — looking down from above
            game.walker.camera.theta = 0.4;  // slight side angle
            game.walker.camera.radius = 700;
            // Force immediate position (skip lerp) so the first frame is already framed
            const r = 700, p = 2.0, t = 0.4;
            game.walker.camera.position.set(
                r * Math.sin(p) * Math.sin(t),
                -82 + r * Math.cos(p),
                r * Math.sin(p) * Math.cos(t)
            );
        }

        AGSeam.arrive(game.walker.camera);

        // Resizing logic
        updateCanvasSize();
        AGStage.phoneSheets([['#studio-sidebar-left', 'Your models'], ['#studio-inspector', 'Properties']]);
    } catch (e) {
        showError(e);
    }
}

function draw() {
    try {
        if (!game || !modeller) return;

        const cam = game.walker.camera;
        game.sharedInput.update();
        cam.phi = Math.max(cam.phi, 1.6);
        cam.update(createVector(0, 0, 0), game.sharedInput.getMouseDelta());

        AGStage.lens();
        const shown = modeller._topLevelAncestorOf(modeller.selection);
        AGStage.begin({ space: 340, size: shown ? MapZones.sizeOf(shown.id) : 1 });
        modeller.update();
        modeller.draw();
        AGStage.end();

    } catch (e) {
        showError(e);
        noLoop();
    }
}

// Input Hooks (P5). Moving an object, or using a panel, holds the camera still.
function mousePressed(e) {
    const onScene = e && e.target && e.target.tagName === 'CANVAS';
    AGStage.locked = !onScene;
    if (!onScene || !modeller) return;
    modeller.handleMousePressed(mouseX, mouseY);
    AGStage.locked = !!modeller.dragState.active;
}

function mouseDragged() {
    if (modeller && AGStage.locked) modeller.handleMouseDragged(mouseX, mouseY, movedX, movedY);
}

function mouseReleased() {
    AGStage.locked = false;
    if (modeller) modeller.handleMouseReleased();
}

function windowResized() {
    updateCanvasSize();
}

function updateCanvasSize() {
    AGStage.resize();
}
