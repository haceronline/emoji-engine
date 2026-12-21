// src/graphics/SceneRenderer.js
// Handles recursive drawing of Scene Objects (Props, Modeller Objects)

class SceneRenderer {
    constructor() {
        this._dnaCache = new Map();
        this._dnaStamp = '';
        this._colorCache = new Map();   // hex|variation → p5.Color, so strings are parsed once
    }

    draw(list, selectionId = null) {
        if (!list) return;
        this._drawRecursive(list, selectionId);
    }

    _drawRecursive(list, selectionId) {
        for (let i = 0; i < list.length; i++) {
            const obj = list[i];
            if (obj.visible === false) continue;

            push();

            const dna = this._resolveDNA(obj);

            // Transform
            const pos = obj.pos || { x: 0, y: 0, z: 0 };
            const rot = obj.rot || { x: 0, y: 0, z: 0 };
            const scl = obj.scale || { x: 1, y: 1, z: 1 };
            let px = pos.x || 0; let py = pos.y || 0; let pz = pos.z || 0;
            let rx = rot.x || 0; let ry = rot.y || 0; let rz = rot.z || 0;
            let sx = scl.x || 1; let sy = scl.y || 1; let sz = scl.z || 1;

            if (dna) {
                ry += dna.rotY;
                sx *= dna.scale;
                sy *= dna.scale;
                sz *= dna.scale;
            }

            translate(px, py, pz);
            // Rotation Order: Z, Y, X (Matches many editors, check against p5 default behavior)
            // p5 rotate() accumulates. 
            // Standard Euler: Y (Yaw), X (Pitch), Z (Roll).
            // Let's try Y, X, Z
            rotateY(ry);
            rotateX(rx);
            rotateZ(rz);
            scale(sx, sy, sz);

            // Material & Geometry
            if (obj.type !== 'Group') {
                if (obj.wireframe) {
                    noFill();
                    stroke(this._applyDNAColor(obj.color || 200, dna));
                    strokeWeight(1);
                } else {
                    noStroke();
                    // Handle p5 color object or hex string
                    const cDna = this._applyDNAColor(obj.color || '#cccccc', dna);
                    if (cDna && cDna.levels) {
                        fill(cDna.levels[0], cDna.levels[1], cDna.levels[2]);
                        ambientMaterial(cDna.levels[0], cDna.levels[1], cDna.levels[2]);
                    } else if (obj.color && obj.color.levels) {
                        fill(obj.color.levels[0], obj.color.levels[1], obj.color.levels[2]);
                        ambientMaterial(obj.color.levels[0], obj.color.levels[1], obj.color.levels[2]);
                    } else {
                        let c = cDna || obj.color || '#cccccc';
                        fill(c);
                        ambientMaterial(c);
                    }
                }

                // Geometry
                let dx = obj.params ? (obj.params.detailX || 16) : 16;
                let dy = obj.params ? (obj.params.detailY || 16) : 16;

                if (obj.type === 'Shape') AGShapes.draw(obj.params);
                else if (obj.type === 'Cube') box(50);
                else if (obj.type === 'Sphere') sphere(30, dx, dy);
                else if (obj.type === 'Cylinder') cylinder(25, 50, dx, 1);
                else if (obj.type === 'Cone') cone(25, 50, dx, 1, true);
                else if (obj.type === 'Plane') plane(50, 50);
                else if (obj.type === 'Ellipsoid') ellipsoid(40, 28, 32, dx, dy);
                else if (obj.type === 'Torus') torus(24, 8, dx, dy);
            }

            // Selection Highlight (Optional, mainly for Studio)
            if (selectionId && selectionId === obj.id) {
                push();
                noFill();
                stroke(255, 255, 0);
                strokeWeight(2);
                if (obj.type === 'Group') {
                    // Group Pivot
                    line(-10, 0, 0, 10, 0, 0);
                    line(0, -10, 0, 0, 10, 0);
                    line(0, 0, -10, 0, 0, 10);
                } else {
                    const h = AGShapes.half(obj);
                    box(h[0] * 2.08, h[1] * 2.08, h[2] * 2.08);
                }
                pop();
            }

            // Children
            if (obj.children && obj.children.length > 0) {
                this._drawRecursive(obj.children, selectionId);
            }

            pop();
        }
    }

    _resolveDNA(obj) {
        if (!obj || !obj.metadata || typeof CONFIG === 'undefined' || !CONFIG.worldDNA) return null;
        const cfg = CONFIG.worldDNA;
        if (!cfg.enabled || obj.metadata.noDNA) return null;
        const stamp = `${Number(cfg.seed) || 0}|${Number(cfg.scaleJitter) || 0}|${Number(cfg.rotationJitter) || 0}|${Number(cfg.colorJitter) || 0}`;
        if (stamp !== this._dnaStamp) {
            this._dnaStamp = stamp;
            this._dnaCache.clear();
        }
        const seedBase = Number(obj.metadata.dnaSeed);
        if (!Number.isFinite(seedBase)) return null;
        const seed = (seedBase ^ (Number(cfg.seed) || 0)) >>> 0;
        if (this._dnaCache.has(seed)) return this._dnaCache.get(seed);
        const rs = (this._hashToUnit(seed ^ 0x9e3779b9) * 2 - 1) * (Number(cfg.scaleJitter) || 0);
        const rr = (this._hashToUnit(seed ^ 0x85ebca6b) * 2 - 1) * (Number(cfg.rotationJitter) || 0);
        const rc = (this._hashToUnit(seed ^ 0xc2b2ae35) * 2 - 1) * (Number(cfg.colorJitter) || 0);
        const dna = {
            scale: Math.max(0.65, 1 + rs),
            rotY: rr,
            colorMul: 1 + rc
        };
        this._dnaCache.set(seed, dna);
        return dna;
    }

    _hashToUnit(v) {
        let x = v >>> 0;
        x ^= x >>> 16;
        x = Math.imul(x, 0x7feb352d);
        x ^= x >>> 15;
        x = Math.imul(x, 0x846ca68b);
        x ^= x >>> 16;
        return (x >>> 0) / 4294967295;
    }

    _applyDNAColor(baseColor, dna) {
        if (!dna || typeof dna.colorMul !== 'number') return baseColor;
        if (baseColor && baseColor.levels) {
            return color(
                this._clampColor(baseColor.levels[0] * dna.colorMul),
                this._clampColor(baseColor.levels[1] * dna.colorMul),
                this._clampColor(baseColor.levels[2] * dna.colorMul)
            );
        }
        if (typeof baseColor === 'string' && baseColor[0] === '#' && (baseColor.length === 7 || baseColor.length === 4)) {
            const key = baseColor + dna.colorMul;
            const cached = this._colorCache.get(key);
            if (cached) return cached;
            const rgb = this._hexToRgb(baseColor);
            if (!rgb) return baseColor;
            if (this._colorCache.size > 4000) this._colorCache.clear();
            const result = color(
                this._clampColor(rgb.r * dna.colorMul),
                this._clampColor(rgb.g * dna.colorMul),
                this._clampColor(rgb.b * dna.colorMul)
            );
            this._colorCache.set(key, result);
            return result;
        }
        return baseColor;
    }

    _hexToRgb(hex) {
        const h = hex.replace('#', '').trim();
        if (h.length === 3) {
            const r = parseInt(h[0] + h[0], 16);
            const g = parseInt(h[1] + h[1], 16);
            const b = parseInt(h[2] + h[2], 16);
            return { r, g, b };
        }
        if (h.length === 6) {
            const r = parseInt(h.slice(0, 2), 16);
            const g = parseInt(h.slice(2, 4), 16);
            const b = parseInt(h.slice(4, 6), 16);
            return { r, g, b };
        }
        return null;
    }

    _clampColor(v) {
        return Math.max(0, Math.min(255, Math.round(v)));
    }
}

if (typeof window !== 'undefined') {
    window.SceneRenderer = SceneRenderer;
}
