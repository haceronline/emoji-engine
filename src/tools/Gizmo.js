// src/tools/Gizmo.js

class Gizmo {
    constructor() {
        this.position = createVector(0, 0, 0);
        this.size = 60;          // slightly larger arrows
        this.hitThreshold = 28;  // px — was 20, more forgiving
        this.selectedAxis = null;
        this.hoverAxis = null;

        this.axisColors = {
            X: [255, 60,  60],
            Y: [60,  220, 60],
            Z: [60,  80,  255]
        };
        this.hoverColor = [255, 230, 50];
    }

    setPosition(pos) {
        this.position.set(pos.x, pos.y, pos.z);
    }

    draw() {
        push();
        translate(this.position.x, this.position.y, this.position.z);
        noStroke();

        // X — red arrow pointing right (+X)
        this._drawArrow('X',  this.size,  0,        0,        -PI / 2, 0, 0);

        // Y — green arrow pointing up (−Y in p5 WebGL)
        this._drawArrow('Y',  this.size,  0,        0,         PI,     0, 0);

        // Z — blue arrow pointing toward viewer (+Z)
        this._drawArrow('Z',  this.size,  PI / 2,   0,         0,      1, 0);

        // Center cube (white)
        fill(255, 255, 255, 220);
        box(6);

        pop();
    }

    _drawArrow(axis, len, rotX, rotY, rotZ) {
        push();
        if (rotX) rotateX(rotX);
        if (rotY) rotateY(rotY);
        if (rotZ) rotateZ(rotZ);

        const active = (this.hoverAxis === axis || this.selectedAxis === axis);
        const col = active ? this.hoverColor : this.axisColors[axis];
        fill(col);

        // Shaft
        translate(0, -len / 2, 0);
        cylinder(active ? 3 : 2, len);

        // Arrow head
        translate(0, -len / 2, 0);
        cone(active ? 9 : 7, 18);

        pop();
    }

    // Screen-space hit detection against each axis arrow
    // Returns 'X', 'Y', 'Z' or null
    checkHit(mouseX, mouseY) {
        const center = this._toScreen(this.position);

        const axes = {
            X: createVector(this.size,       0,           0),
            Y: createVector(0,          -this.size,       0),
            Z: createVector(0,           0,          this.size)
        };

        let closestDist = this.hitThreshold;
        let hit = null;

        for (const axis in axes) {
            const worldEnd = p5.Vector.add(this.position, axes[axis]);
            const end = this._toScreen(worldEnd);
            const d = this._distToSegment(mouseX, mouseY, center.x, center.y, end.x, end.y);
            if (d < closestDist) {
                closestDist = d;
                hit = axis;
            }
        }

        this.hoverAxis = hit;
        return hit;
    }

    _distToSegment(px, py, x1, y1, x2, y2) {
        const l2 = distSq(x1, y1, x2, y2);
        if (l2 === 0) return dist(px, py, x1, y1);
        const t = Math.max(0, Math.min(1, ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / l2));
        return dist(px, py, x1 + t * (x2 - x1), y1 + t * (y2 - y1));
    }

    _toScreen(pos) {
        if (typeof window !== 'undefined' && typeof window.antigravityProjectToScreen === 'function') {
            return window.antigravityProjectToScreen(pos);
        }
        return createVector(Infinity, Infinity, Infinity);
    }
}

function distSq(x1, y1, x2, y2) {
    return (x1 - x2) * (x1 - x2) + (y1 - y2) * (y1 - y2);
}

if (typeof window !== 'undefined') {
    window.Gizmo = Gizmo;
}
