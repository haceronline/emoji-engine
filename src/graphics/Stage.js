// src/graphics/Stage.js
// The set of MODEL, MOVE and ME: an endless grid, wheel zoom, and a view that stays
// centred in the space the panels leave free. Needs WorldLight.js.

const AGStage = (function () {
    'use strict';

    let getCamera = () => null;
    let zoom = { min: 160, max: 2600 };
    let panels = [];
    let slowMs = 0, step = 0;
    let fov = Math.PI / 3;           // OrbitCamera.fitToSubject assumes this lens

    // Free rectangle left by the panels: narrow ones take a side, wide ones an end.
    function freeArea() {
        const W = window.innerWidth, H = window.innerHeight;
        const box = { left: 0, right: W, top: 0, bottom: H };
        panels.forEach((selector) => {
            const el = document.querySelector(selector);
            if (!el || !el.offsetWidth) return;
            const r = el.getBoundingClientRect();
            if (r.width > W * 0.6 || r.width > r.height * 2.5) {
                if (r.top + r.bottom > box.top + box.bottom) box.bottom = Math.min(box.bottom, r.top);
                else box.top = Math.max(box.top, r.bottom);
            } else if (r.left + r.right < W) box.left = Math.max(box.left, r.right);
            else box.right = Math.min(box.right, r.left);
        });
        if (box.right - box.left < W * 0.2) { box.left = 0; box.right = W; }
        if (box.bottom - box.top < H * 0.2) { box.top = 0; box.bottom = H; }
        return box;
    }

    return {
        /** true while something in the scene is being dragged: the camera stays put. */
        locked: false,

        /** Call right after createCanvas(). `camera` returns the active OrbitCamera. */
        setup(camera, options = {}) {
            getCamera = camera;
            zoom = Object.assign(zoom, options.zoom);
            panels = options.panels || [];
            if (typeof AGSeam !== 'undefined') AGSeam.watch(getCamera);
            pixelDensity(Math.min(window.devicePixelRatio || 1, 2));
            if (typeof AGWorld !== 'undefined') AGWorld.install(_renderer);
            window.addEventListener('wheel', (e) => {
                const cam = getCamera();
                if (!cam || !e.target || e.target.tagName !== 'CANVAS') return;
                e.preventDefault();
                cam.radius = Math.max(zoom.min, Math.min(zoom.max, cam.radius * Math.exp(e.deltaY * 0.0012)));
            }, { passive: false });
            this.resize();
        },

        /** Free size of the page. innerWidth also counts whatever sticks out of it. */
        room() {
            const w = document.documentElement.clientWidth || windowWidth;
            return [w, Math.round(windowHeight * w / windowWidth)];
        },

        resize() {
            resizeCanvas(...this.room());
        },

        /**
         * On phones there is room for one panel at a time: a switch picks which
         * (tap it again for none). `sheets` = [[selector, label], …].
         */
        phoneSheets(sheets) {
            const seg = document.createElement('div');
            seg.id = 'ag-sheets';
            seg.className = 'ag-seg';
            const show = (index) => sheets.forEach(([selector], i) => {
                const el = document.querySelector(selector);
                if (el) el.classList.toggle('ag-sheet-off', i !== index);
                seg.children[i].classList.toggle('active', i === index);
            });
            sheets.forEach(([, label], i) => {
                const b = document.createElement('button');
                b.textContent = label;
                b.onclick = () => show(b.classList.contains('active') ? -1 : i);
                seg.appendChild(b);
            });
            document.body.appendChild(seg);
            show(-1);
        },

        /** Lens for this frame; also shifts the picture into the free area. */
        lens() {
            if (typeof AGSeam !== 'undefined') AGSeam.step();
            const box = freeArea();
            // Keep the subject's size relative to the free height and width.
            const freeW = box.right - box.left, freeH = box.bottom - box.top;
            const room = Math.min(freeH / height, freeW / height * 1.15, 1);
            perspective(2 * Math.atan(Math.tan(fov / 2) / room), width / height, 5, 14000);
            const cam = _renderer._curCamera;
            const sx = (box.left + box.right) / width - 1;
            const sy = 1 - (box.top + box.bottom) / height;
            [cam.projMatrix.mat4, _renderer.uPMatrix.mat4].forEach((m) => { m[8] = -sx; m[9] = -sy; });
        },

        /** Start a frame. The camera must already be placed. The set is an endless
         *  grid; coming from PLAY or MAP, their world dissolves and leaves it. */
        begin(options = {}) {
            const world = typeof AGWorld !== 'undefined' && AGWorld.ready;
            const gone = typeof AGSeam === 'undefined' ? 1 : AGSeam.gone, top = AGEdition.on ? [7, 4, 34] : [13, 15, 23], bottom = AGEdition.on ? [112, 24, 104] : [38, 43, 58];
            if (typeof AGSeam !== 'undefined') AGSeam.melt();
            if (world && gone < 1 && typeof AGPlace !== 'undefined' && AGPlace.ready) {
                AGWorld.begin();
                AGPlace.draw({ ...options, gone, top, bottom });
                return;
            }
            if (!world) background(bottom[0], bottom[1], bottom[2]);
            else {
                AGWorld.begin();
                AGWorld.setFog(9000);
                AGWorld.sky(top, bottom);
                AGWorld.grid();
            }
            ambientLight(104, 108, 124);
            directionalLight(226, 214, 196, -0.5, 0.85, -0.4);
            directionalLight(120, 150, 210, 0.7, 0.3, 0.4);
            if (AGEdition.on && (!world || AGWorld.lit)) { pointLight(255, 60, 170, -330, -300, 120); pointLight(40, 200, 255, 330, -300, 120); }
            if (world) return;
            push();
            noStroke();
            fill(40, 44, 58);
            translate(0, 1.5, 0);
            rotateX(Math.PI / 2);
            plane(24000, 24000);
            pop();
        },

        end() {
            if (typeof AGWorld !== 'undefined' && AGWorld.ready) AGWorld.end();
            // Slow GPU: drop pixel density first, then shadows.
            const ms = deltaTime || 16;
            if (document.hidden || ms > 400) return;
            slowMs = ms > 30 ? slowMs + ms : Math.max(0, slowMs - ms * 2);
            if (slowMs < 1500 || step > 1) return;
            slowMs = 0;
            if (step++ === 0) { pixelDensity(1); this.resize(); }
            else if (typeof AGWorld !== 'undefined') AGWorld.setShadows(false);
        },

        toast(message) {
            let t = document.getElementById('ag-toast');
            if (!t) {
                t = document.createElement('div');
                t.id = 'ag-toast';
                t.className = 'ag-toast';
                t.setAttribute('role', 'status');
                document.body.appendChild(t);
            }
            t.textContent = message;
            t.classList.add('show');
            clearTimeout(this._toastTimer);
            this._toastTimer = setTimeout(() => t.classList.remove('show'), 2000);
        }
    };
})();

// World point → canvas pixels (top-left origin), z = distance. This is what the
// Raycaster and the Gizmo use to know what the mouse is touching.
function screenPosition(x, y, z) {
    const v = _renderer._curCamera.cameraMatrix.mat4;
    const p = _renderer.uPMatrix.mat4;
    const e = [0, 1, 2].map((r) => v[r] * x + v[4 + r] * y + v[8 + r] * z + v[12 + r]);
    const w = -e[2];
    if (w <= 0) return createVector(Infinity, Infinity, Infinity);
    const nx = (p[0] * e[0] + p[8] * e[2]) / w;
    const ny = (p[5] * e[1] + p[9] * e[2]) / w;
    return createVector((nx + 1) / 2 * width, (1 - ny) / 2 * height, w);
}

if (typeof window !== 'undefined') {
    window.AGStage = AGStage;
    window.screenPosition = screenPosition;
}
