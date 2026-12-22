// OrbitCamera.js
// Third-Person Camera controller
// Follows a target with smooth damping

class OrbitCamera {
    constructor() {
        this.position = createVector(0, -140, 420);
        this.lookAt = createVector(0, 0, 0); // The target we are looking at

        // Spherical Coordinates
        // Theta = Angle around Y (Yaw)
        // Phi = Angle up/down (Pitch)
        this.theta = 0;   // Behind the character along +Z in this project setup
        this.phi = 2.09;  // Slightly above, low enough to keep the horizon in frame
        this.radius = 560;

        // Smoothing
        this.currentThrow = createVector(0, 0); // For mouse velocity
    }

    // ── Fit-to-subject framing ──────────────────────────────────────────────
    // Set the orbit radius so a subject of `height` world units fills `fill`
    // (0..1) of the viewport vertically, given p5's default ~60° vertical fov:
    // visibleHeight(d) = 2·d·tan(30°). Studios use this instead of hardcoded
    // radii so the preview frames the actual character/model size.
    fitToSubject(height, fill = 0.55) {
        const h = Math.max(1, Number(height) || 1);
        const f = Math.max(0.1, Math.min(0.95, Number(fill) || 0.55));
        this.radius = h / (f * 2 * Math.tan(Math.PI / 6));
    }

    // Render-space height of the biped character: mirrors Renderer.display's
    // global 0.4 scale and its anatomy stack (legs + belly + chest lift +
    // half chest + neck + head), so callers don't duplicate that math.
    static characterRenderHeight(config) {
        const a = (config && config.anatomy) || {};
        const legLen = (a.thighLength || 0) + (a.shinLength || 0)
            + (a.ankleRadius || 0) + ((a.footHeight || 0) * 0.5) - 6;
        const upper = (a.bellyHeight || 0) + 25 + ((a.chestHeight || 0) / 2)
            + (a.neckHeight || 0) + (a.headRadius || 0) * 2;
        return (legLen + upper) * 0.4;
    }

    // Fraction of the way from the target to the eye that is free of walls and
    // platforms (1 = clear view). Segment vs AABB, slab method.
    _clearFraction(from, dx, dy, dz, occluders) {
        let nearest = 1;
        for (const o of occluders) {
            const c = o.collision;
            if (!o.pos || !c || !c.aabb || c.thin || (c.type !== 'block' && o.assetId !== '__floor__')) continue;
            const he = c.aabb.halfExtents;
            const off = c.aabb.offset || { x: 0, y: 0, z: 0 };
            let enter = 0, exit = nearest;
            for (const [p, d, mid, half] of [
                [from.x, dx, o.pos.x + off.x, he.x],
                [from.y, dy, o.pos.y + off.y, he.y],
                [from.z, dz, o.pos.z + off.z, he.z]
            ]) {
                if (Math.abs(d) < 1e-6) {
                    if (Math.abs(p - mid) > half) { exit = -1; break; }
                    continue;
                }
                const a = (mid - half - p) / d, b = (mid + half - p) / d;
                enter = Math.max(enter, Math.min(a, b));
                exit = Math.min(exit, Math.max(a, b));
            }
            if (exit > enter && enter > 0) nearest = enter;
        }
        return nearest;
    }

    // occluders (optional): props the camera should not end up behind.
    update(targetPos, mouseDelta, occluders = null) {
        // 1. Handle Input
        // Mouse X -> Theta (Yaw)
        // Mouse Y -> Phi (Pitch)

        let sensitivity = 0.005;

        const locked = typeof AGStage !== 'undefined' && AGStage.locked;   // dragging an object
        if (!locked && (mouseIsPressed || document.pointerLockElement)) {
            this.theta -= mouseDelta.x * sensitivity;
            this.phi += mouseDelta.y * sensitivity;
        }

        // Clamp Pitch (Phi) to avoid flipping
        // 0.01 to PI-0.01 to avoid gimbal lock at poles
        this.phi = constrain(this.phi, 0.01, PI - 0.01);

        // 2. Calculate Desired Position(Spherical -> Cartesian)
        // p5 WebGL: Y is Down.
        // We Use Y as UP in logic, but p5 Y+ is Down. 
        // Let's standard Y-UP math and invert for p5 if needed.
        // x = r * sin(phi) * sin(theta)
        // y = r * cos(phi)
        // z = r * sin(phi) * cos(theta)

        // In p5 default camera: 
        // 0,0,0 is center. 
        // Eye at 0,0,800.
        // Up is 0,1,0. 

        let ox = this.radius * sin(this.phi) * sin(this.theta);
        let oy = this.radius * cos(this.phi);
        let oz = this.radius * sin(this.phi) * cos(this.theta);

        // 3. Smooth Follow Target
        // Look at upper-body level to keep a slight downward framing.
        let targetCenter = targetPos.copy().add(0, -82, 0);

        // DIRECT LookAt (No Lerp on LookAt to avoid "Swimming")
        this.lookAt.set(targetCenter);
        // OR very fast lerp
        // this.lookAt.lerp(targetCenter, 0.5);

        if (occluders) {
            const free = this._clearFraction(targetCenter, ox, oy, oz, occluders);
            if (free < 1) {
                const k = Math.max(0.12, free * 0.9);
                ox *= k; oy *= k; oz *= k;
            }
        }

        // Never under the ground.
        if (this.floor !== undefined && this.lookAt.y + oy > this.floor - 24) oy = this.floor - 24 - this.lookAt.y;

        // Actual Camera Position is relative to Target
        let desiredPos = p5.Vector.add(this.lookAt, createVector(ox, oy, oz));

        // Smoothly interpolate Position (Faster Follow)
        // 0.25 is snappier than 0.1
        // (the same speed at any frame rate)
        const dt = typeof deltaTime === 'number' ? Math.min(0.05, deltaTime / 1000) : 1 / 60;
        if (this._cut) { this.position.set(desiredPos); this._cut = false; }
        else {
            // Coming closer because of a wall is quick: the view never crosses it.
            const closer = occluders && desiredPos.dist(this.lookAt) < this.position.dist(this.lookAt) - 20;
            this.position.lerp(desiredPos, 1 - Math.exp(-(closer ? 40 : this.smooth || 17) * dt));
        }
        this.near = this.position.dist(this.lookAt);

        // 4. Update p5 Camera
        camera(
            this.position.x, this.position.y, this.position.z, // Eye
            this.lookAt.x, this.lookAt.y, this.lookAt.z,       // Center
            0, 1, 0                                            // Up
        );
    }
}

if (typeof window !== 'undefined') {
    window.OrbitCamera = OrbitCamera;
}
