// sketch.js
// Main Entry Point
// Responsibilities: Setup, P5 Hooks, resizing.
// Logic delegated to App instance.

let app;
let perfMonitor;

function createPerfMonitor(maxSamples = 3600) {
    const samples = [];
    return {
        reset() {
            samples.length = 0;
        },
        record(ms) {
            if (!Number.isFinite(ms) || ms <= 0) return;
            samples.push(ms);
            if (samples.length > maxSamples) samples.shift();
        },
        summary() {
            if (!samples.length) return { count: 0, fpsAvg: 0, msAvg: 0, msP50: 0, msP95: 0 };
            const sorted = samples.slice().sort((a, b) => a - b);
            const p50 = sorted[Math.floor((sorted.length - 1) * 0.5)];
            const p95 = sorted[Math.floor((sorted.length - 1) * 0.95)];
            const sum = samples.reduce((acc, x) => acc + x, 0);
            const avg = sum / samples.length;
            return {
                count: samples.length,
                fpsAvg: avg > 0 ? (1000 / avg) : 0,
                msAvg: avg,
                msP50: p50,
                msP95: p95
            };
        }
    };
}

function setup() {
    // Initial Canvas
    // Above 2x the extra pixels cost a lot and are not visible; phones get 1.5x.
    const touch = navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) < 900;
    pixelDensity(Math.min(window.devicePixelRatio || 1, touch ? 1.5 : 2));
    createCanvas(windowWidth, windowHeight, WEBGL);
    if (typeof AGWorld !== 'undefined') AGWorld.install(_renderer);

    // Config Setup
    updateAnatomyFromMeta(); // From Config.js

    // Initialize App Manager
    app = new App();
    app.init();
    perfMonitor = createPerfMonitor();
    if (typeof window !== 'undefined') window.__agPerfMonitor = perfMonitor;

    // Resizing logic
    updateCanvasSize();
    recallQuality();

    // Back from another panel: the same place, the same round, the camera on its way
    AGSeam.watch(() => app.activeGame && app.activeGame.camera, (state) => {
        const g = app.activeGame, kept = g && g.keep ? g.keep() : {};
        const turn = kept && kept.spot ? kept.spot.facing : 0;
        if (!kept || !kept.spot) return { camera: null };       // another game: its angle means nothing outside
        if (state.camera) state.camera.theta -= turn;
        return kept;
    });
    const last = AGSeam.last(), g = app.activeGame;
    if (last && g && g.comeBack && g.comeBack(last)) AGSeam.arrive(g.camera, last.spot.facing, 1400);
}

function draw() {
    // Game Loop
    if (app) {
        const dt = constrain((deltaTime || 16.67) / 1000, 1 / 240, 0.05);
        AGSeam.step(dt);
        app.update(dt);
        app.draw();
        if (perfMonitor) perfMonitor.record((deltaTime || 16.67));
        adaptQuality(deltaTime || 16.67);
    }
}

// Keeps the game smooth on slow GPUs: after 1.5 s below ~38 fps, drop one step.
// Steps only go down, so quality never oscillates while playing.
const QUALITY_STEPS = [
    () => AGWorld.setGlow(false),
    () => setDensity(1),
    () => AGWorld.setShadows(false),
    () => setDensity(0.6),
    () => AGWorld.setLite(true),
    () => setDensity(0.5)                // no graphics card at all
];
let qualityStep = 0;
let slowMs = 0, settled = 0, frozen = 0;
// What this machine could take last time, so the next visit does not start by stuttering (one better, in case it was a bad moment).
const QUALITY_KEY = 'ag_quality', QUALITY_DAYS = 3 * 86400000;
function recallQuality() {
    try {
        const last = JSON.parse(localStorage.getItem(QUALITY_KEY));
        if (last && Date.now() - last.at < QUALITY_DAYS) while (qualityStep < Math.min(last.step, QUALITY_STEPS.length) - 1) QUALITY_STEPS[qualityStep++]();
    } catch (e) { /* first time */ }
}
const settle = () => { slowMs = 0; settled = performance.now() + 2500; };
['antigravity-game-change', 'ag-round-ready', 'load'].forEach((n) => window.addEventListener(n, settle));

function setDensity(d) {
    if (pixelDensity() <= d) return false;
    pixelDensity(d);
    updateCanvasSize();
}

function adaptQuality(ms) {
    // A tab switch or a game being loaded is not a slow GPU.
    if (document.hidden || performance.now() < settled) { frozen = 0; return; }
    if (ms > 400 && ++frozen < 4) return;             // but four in a row is one
    if (ms <= 400) frozen = 0;
    slowMs = ms > 26 ? slowMs + ms : Math.max(0, slowMs - ms * 2);
    if (slowMs < 1500) return;
    slowMs = 0;
    // A step that changes nothing here (density already low) goes straight to the next.
    while (qualityStep < QUALITY_STEPS.length && QUALITY_STEPS[qualityStep++]() === false);
    try { localStorage.setItem(QUALITY_KEY, JSON.stringify({ step: qualityStep, at: Date.now() })); } catch (e) { /* not kept */ }
}

// innerWidth also counts whatever sticks out of the page: a canvas made from it
// would keep the page too wide for good.
function room() {
    const w = document.documentElement.clientWidth || windowWidth;
    return [w, Math.round(windowHeight * w / windowWidth)];
}

function windowResized() {
    updateCanvasSize();
}

function updateCanvasSize() {
    const fixed = { Square: [600, 600], Vertical: [400, 711], Horizontal: [800, 450] };
    const aspect = (typeof CONFIG !== 'undefined' && CONFIG.view) ? CONFIG.view.aspect : 'Full';
    const [w, h] = fixed[aspect] || room();
    resizeCanvas(w, h);
    // Fixed lens, so the framing doesn't depend on window size. Tall screens get
    // a wider one to keep the sides of the scene visible.
    perspective(w >= h ? 0.87 : 1.15, w / h, 20, 14000);
}
