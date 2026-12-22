// src/tools/MapStudio.js
// Entry Point for map/

let game;
let mapEditor;
let gridEditor;
let mapCamera;      // looks at the map, not at the player
const view = { key: null, x: 0, z: 0, radius: 0 };
window.addEventListener('wheel', () => { view.radius = 0; }, { passive: true });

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
            panels: ['#map-left-panel', '#map-grid-editor', '#map-right-panel'], zoom: { min: 300, max: 9500 }
        });
        mapCamera = new OrbitCamera();
        mapCamera.radius = 6600;
        mapCamera.floor = 0;
        mapCamera.phi = 2.42;
        mapCamera.theta = 0.35;

        // Initialize Game Engine (Shared Core)
        game = new StudioGame();
        game.init();
        [game.walker, game.drift].forEach((g) => { g.fogFar = 16000; g.environment.sight = 16000; });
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

        // Rise from where the player is standing to see the whole map
        const from = AGSeam.last() && AGSeam.spot();
        if (from && !CONFIG.settings.reduceMotion) {
            Object.assign(view, { x: from.x, z: from.z, key: 'map|1', radius: mapCamera.radius });
            const pose = AGSeam.last().camera;
            if (pose) { mapCamera.radius = Math.min(1600, pose.radius); mapCamera.phi = pose.phi; mapCamera.theta = pose.theta + from.facing; mapCamera._cut = true; view.phi = 2.42; }
        }
        AGSeam.watch(() => mapCamera, () => ({ camera: null }));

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

        // The whole map, or close over the open plot: the camera travels between them
        const g = gridEditor, plot = g.CELL_SIZE, at = g.inside, n = g.gridSize / g.zoom, key = `${at ? `${at.x}_${at.y}` : 'map'}|${g.zoom}`, k = 1 - Math.exp(-5 * Math.min(0.05, deltaTime / 1000));
        if (view.key !== key) { if (view.key !== null) view.radius = (at ? 1150 : 6600) / Math.pow(g.zoom, at ? 0.7 : 0.85); view.key = key; }
        const mid = [(g.look.x + n / 2) / g.gridSize, (g.look.y + n / 2) / g.gridSize];      // what the board shows, 0 to 1
        const to = at ? [g.OFFSET_X + (at.x + mid[0]) * plot, g.OFFSET_Z + (at.y + mid[1]) * plot] : [g.OFFSET_X * (1 - 2 * mid[0]), g.OFFSET_Z * (1 - 2 * mid[1])];
        view.x += (to[0] - view.x) * k; view.z += (to[1] - view.z) * k;
        if (view.radius) { mapCamera.radius += (view.radius - mapCamera.radius) * k; if (Math.abs(view.radius - mapCamera.radius) < 8) view.radius = 0; }
        if (view.phi) { mapCamera.phi += (view.phi - mapCamera.phi) * k; if (mouseIsPressed || Math.abs(view.phi - mapCamera.phi) < 0.01) view.phi = 0; }
        mapCamera.phi = constrain(mapCamera.phi, 1.7, 3.05);
        mapCamera.update(createVector(view.x, 82, view.z), game.sharedInput.getMouseDelta());
        AGStage.lens();
        AGWorld.begin();
        AGWorld.setFog(15000);
        const gone = AGSeam.gone, middle = { x: view.x, y: 0, z: view.z };       // back from a grid: the world grows out of it
        if (gone) AGWorld.setGone(gone, middle);
        AGSeam.melt();
        game.draw();            // the same world PLAY renders
        if (gone) AGWorld.grid(middle);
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
