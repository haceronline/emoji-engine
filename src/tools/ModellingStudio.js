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

        // Resizing logic
        updateCanvasSize();
    } catch (e) {
        showError(e);
    }
}

function draw() {
    try {
        if (!game || !modeller) return;

        // Clear background
        background(30);

        // Lighting (Required for 3D materials to show)
        ambientLight(180);
        directionalLight(255, 255, 255, 0.5, 0.8, -0.5);

        // Game Update (mostly for Camera/Input)
        // Game Update (mostly for Camera/Input)

        // Shielding: Only allow camera movement if mouse is over Canvas AND not dragging a UI element
        // We use document.elementFromPoint to be sure what is under the cursor
        // IMPORTANT: elementFromPoint requires client coordinates (Viewport), so we use winMouseX/winMouseY
        let elem = document.elementFromPoint(winMouseX, winMouseY);
        let isCanvas = elem && (elem.tagName === 'CANVAS' || elem.id === 'defaultCanvas0');

        // Check if we are dragging the canvas (started click on it)
        if (!isCanvas && !window.isDraggingCanvas) {
            // Hovering UI -> No camera drift
            movedX = 0;
            movedY = 0;
        }

        game.update();

        // Modeller Update (Selection, Gizmo interactions if any)
        modeller.update();

        // Draw Scene (Objects)
        modeller.draw();

    } catch (e) {
        showError(e);
        noLoop();
    }
}

// Input Hooks (P5)
function mousePressed() {
    // Check if clicking on Canvas using Viewport coordinates
    let elem = document.elementFromPoint(winMouseX, winMouseY);
    if (elem && (elem.tagName === 'CANVAS' || elem.id === 'defaultCanvas0')) {
        window.isDraggingCanvas = true;
        if (modeller && typeof modeller.handleMousePressed === 'function') {
            modeller.handleMousePressed(winMouseX, winMouseY);
        }
    } else {
        window.isDraggingCanvas = false;
    }
}

function mouseDragged() {
    if (window.isDraggingCanvas && modeller && typeof modeller.handleMouseDragged === 'function') {
        modeller.handleMouseDragged(winMouseX, winMouseY, movedX, movedY);
    }
    // prevent default browser dragging of canvas image
    return false;
}

function mouseReleased() {
    window.isDraggingCanvas = false;
    if (modeller && typeof modeller.handleMouseReleased === 'function') {
        modeller.handleMouseReleased();
    }
}

function windowResized() {
    updateCanvasSize();
}

function updateCanvasSize() {
    if (typeof CONFIG !== 'undefined' && CONFIG.view && CONFIG.view.aspect) {
        let mode = CONFIG.view.aspect;
        if (mode === 'Square') {
            resizeCanvas(600, 600);
            if (game) game.camera.radius = 600;
        } else if (mode === 'Vertical') {
            resizeCanvas(400, 711);
            if (game) game.camera.radius = 500;
        } else if (mode === 'Horizontal') {
            resizeCanvas(800, 450);
            if (game) game.camera.radius = 800;
        } else {
            resizeCanvas(windowWidth, windowHeight);
            if (game) game.camera.radius = 600;
        }
    } else {
        resizeCanvas(windowWidth, windowHeight);
        if (game) game.camera.radius = 600;
    }
}
