// src/tools/MapStudio.js
// Entry Point for map_studio.html

let game;
let mapEditor;
let gridEditor;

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
        createCanvas(windowWidth, windowHeight, WEBGL);

        // Initialize Game Engine (Shared Core)
        game = new StudioGame();
        game.init();
        game.disableStateControl = true; // No character control in Map Editor

        // Initialize Map Editor
        mapEditor = new MapEditor(game);

        // Initialize Grid Editor (2D Overlay)
        if (typeof GridEditor !== 'undefined') {
            gridEditor = new GridEditor(game);
            window.gridEditor = gridEditor;
            gridEditor.toggle(true);
            if (mapEditor && mapEditor.bindGridEditor) {
                mapEditor.bindGridEditor(gridEditor);
            }
        }

        window.game = game;
        window.mapEditor = mapEditor;

        updateCanvasSize();
    } catch (e) {
        showError(e);
    }
}

function draw() {
    try {
        if (!game || !mapEditor) return;

        background(30);

        ambientLight(180);
        directionalLight(255, 255, 255, 0.5, 0.8, -0.5);

        // Update IO
        // We override camera control in mapEditor sometimes, but let's allow Orbit for now
        // Shielding logic similar to ModellingStudio
        let elem = document.elementFromPoint(winMouseX, winMouseY);
        let isCanvas = elem && (elem.tagName === 'CANVAS' || elem.id === 'defaultCanvas0');

        if (!isCanvas && !window.isDraggingCanvas) {
            movedX = 0;
            movedY = 0;
        }

        game.update();
        mapEditor.update();

        // Draw
        // 1. Grid (Environment)
        // 2. Map Objects
        game.draw(); // Draws Environment + Character (maybe hide character?)

        // Draw Editor Gizmos / Highlights
        mapEditor.draw();

    } catch (e) {
        showError(e);
        noLoop();
    }
}

function mousePressed() {
    let elem = document.elementFromPoint(winMouseX, winMouseY);
    if (elem && (elem.tagName === 'CANVAS' || elem.id === 'defaultCanvas0')) {
        window.isDraggingCanvas = true;
        if (mapEditor) mapEditor.handleMousePressed();
    } else {
        window.isDraggingCanvas = false;
    }
}

function mouseDragged() {
    if (mapEditor) mapEditor.handleMouseDragged();
    return false;
}

function mouseReleased() {
    window.isDraggingCanvas = false;
    if (mapEditor) mapEditor.handleMouseReleased();
}

function windowResized() {
    updateCanvasSize();
}

function updateCanvasSize() {
    if (CONFIG && CONFIG.view && CONFIG.view.aspect) {
        let mode = CONFIG.view.aspect;
        if (mode === 'Square') {
            resizeCanvas(600, 600);
        } else if (mode === 'Vertical') {
            resizeCanvas(400, 711);
        } else if (mode === 'Horizontal') {
            resizeCanvas(800, 450);
        } else {
            resizeCanvas(windowWidth, windowHeight);
        }
    } else {
        resizeCanvas(windowWidth, windowHeight);
    }
}
