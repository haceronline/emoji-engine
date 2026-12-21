// src/tools/MapStudio.js
// Entry Point for map_studio.html

let game;
let mapEditor;
let gridEditor;
let mapCamera;      // looks at the whole map, not at the player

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
        AGStage.setup(() => mapCamera, {
            panels: ['#map-left-panel', '#map-grid-editor', '#map-right-panel'], zoom: { min: 300, max: 4200 }
        });
        mapCamera = new OrbitCamera();
        mapCamera.radius = 1500;
        mapCamera.phi = 2.35;
        mapCamera.theta = 0.35;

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

        game.update();
        mapEditor.update();

        // Centre of the 8×8 map
        const g = gridEditor, half = g.gridSize * g.CELL_SIZE / 2;
        mapCamera.phi = constrain(mapCamera.phi, 1.7, 3.05);
        mapCamera.update(createVector(g.OFFSET_X + half, 82, g.OFFSET_Z + half), game.sharedInput.getMouseDelta());
        AGStage.lens();
        AGWorld.begin();
        AGWorld.setFog(6500);
        game.draw();            // the same world PLAY renders
        mapEditor.draw();
        AGStage.end();
    } catch (e) {
        showError(e);
        noLoop();
    }
}

function mousePressed(e) {
    const onScene = e && e.target && e.target.tagName === 'CANVAS';
    AGStage.locked = !onScene;
    if (onScene && mapEditor) mapEditor.handleMousePressed();
}

function mouseDragged() {
    if (mapEditor && !AGStage.locked) mapEditor.handleMouseDragged();
}

function mouseReleased() {
    AGStage.locked = false;
    if (mapEditor) mapEditor.handleMouseReleased();
}

function windowResized() {
    updateCanvasSize();
}

function updateCanvasSize() {
    // The grid takes what the height allows, up to 40% of the width.
    const side = Math.min(window.innerHeight - 220, window.innerWidth * 0.4, 560);
    document.documentElement.style.setProperty('--map-grid', `${Math.max(300, Math.round(side))}px`);
    AGStage.resize();
}
