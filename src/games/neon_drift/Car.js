// src/games/neon_drift/Car.js
// Vehicle Entity for Neon Drift

class Car {
    constructor(config) {
        this.config = config;
        this.width = 40;
        this.length = 80;
        this.height = 30;
        // Use Config Themes
        this.color = config.colors.limb; // Default to 'Limb' color for Body
        this.cabinColor = config.colors.chest; // 'Chest' color for Cabin

        // Transform
        this.position = createVector(0, 0, 0);
        this.rotation = 0;
        this.wheelRotation = 0;
        this.verticalOffset = 0; // For Jump/Bounce
        this.scaleMult = 1;
        this.speed = 0;

        // Physics Stub (For Game compatibility)
        this.physics = {
            velocity: createVector(0, 0, 0),
            groundHeight: 0
        };

        // State Machine
        this.state = 'IDLE';
        this.stateTime = 0;

        // Animator Component (for Studio)
        this.animator = new AnimationController(config);

        // Initialize Pose to current transform
        this.animator.pose.bodyPos = this.position.copy();
        this.animator.pose.bodyRot = createVector(0, this.rotation, 0);
    }

    setState(newState) {
        if (this.state === newState) return;
        this.state = newState;
        this.stateTime = 0;

        // Trigger specific one-shots
        if (newState === 'JUMP') {
            this.verticalOffset = 0;
        }
    }

    update(dt) {
        this.stateTime += dt;

        // Update Themes live (for Customization)
        this.color = this.config.colors.limb;
        this.cabinColor = this.config.colors.chest;

        // Update Animator
        this.animator.update(dt);

        // Sync Transform from Animator Pose (Studio Override)
        if (this.animator.activeClip) {
            this.position.set(this.animator.pose.bodyPos);
            this.rotation = this.animator.pose.bodyRot.y;
        }

        // Procedural State Animations (If not driven by Studio Clip)
        if (!this.animator.activeClip || !(this.animator.activeClip instanceof KeyframeClip)) {
            this._updateProceduralAnimation(dt);
        }

        // Wheel angular velocity from linear speed (r ~= 10).
        this.wheelRotation += (this.speed / 10) * dt;
    }

    _updateProceduralAnimation(dt) {
        // IDLE: Engine rumble (Vibrate)
        if (this.state === 'IDLE') {
            this.verticalOffset = Math.sin(this.stateTime * 20) * 0.5;
            this.scaleMult = 1.0;
        }
        // WALK (Slow Drive): Bobbing
        else if (this.state === 'WALK') {
            this.verticalOffset = Math.sin(this.stateTime * 10) * 1.0;
        }
        // RUN (Fast Drive): Tilt Back + Shake
        else if (this.state === 'RUN') {
            this.verticalOffset = Math.sin(this.stateTime * 15) * 1.5;
            // Visual tilt handled in display
        }
        // JUMP: Parabolic Arc (Fake)
        else if (this.state === 'JUMP' || this.state === 'JUMP_IDLE') {
            // Simple bounce logic
            this.verticalOffset = Math.abs(Math.sin(this.stateTime * 5)) * 40;
        }
        // WAVE: Spin or Tilt Side-to-Side
        else if (this.state === 'WAVE') {
            this.rotation += dt * 5; // Spin!
            this.verticalOffset = Math.sin(this.stateTime * 10) * 5;
        }
    }

    display() {
        const box = (a, b, c) => AGShapes.draw({ shape: 'round', w: Math.round(a), h: b, d: Math.round(c), r: Math.min(5, b / 2.2) });
        const w = this.width;
        const len = this.length;
        const wheelR = 13;
        const wheelW = 10;
        // Lift the whole car so the wheels sit on the ground (y=0 is ground here).
        const ride = wheelR;

        push();
        translate(this.position.x, this.position.y - ride - this.verticalOffset, this.position.z);
        rotateY(this.rotation);

        // Run Tilt (lean back under acceleration)
        if (this.state === 'RUN') rotateX(-0.04);
        if (this.lean) rotateZ(this.lean * 0.09);      // the body leans out of the turn

        noStroke();

        // --- Lower chassis (wide, flat) ---
        push();
        translate(0, -8, 0);
        fill(this._shade(this.color, 0.7));
        box(w + 4, 14, len);
        pop();

        // --- Main body (tapered: nose lower than tail) ---
        push();
        translate(0, -22, 0);
        fill(this.color);
        box(w, 18, len * 0.92);
        pop();

        // --- Hood / trunk slopes ---
        push();
        translate(0, -30, len * 0.34);   // nose
        fill(this._shade(this.color, 1.12));
        box(w * 0.86, 10, len * 0.22);
        pop();

        // --- Cabin / greenhouse ---
        push();
        translate(0, -40, -len * 0.04);
        fill(this.cabinColor);
        box(w * 0.78, 22, len * 0.42);
        pop();

        // --- Windshield accent (front of cabin) ---
        push();
        translate(0, -40, len * 0.18);
        fill(30, 40, 60);
        box(w * 0.72, 18, 4);
        pop();

        // --- Headlights ---
        push();
        translate(0, -26, len * 0.46);
        fill(255, 240, 200);
        translate(w * 0.3, 0, 0); box(8, 6, 4);
        translate(-w * 0.6, 0, 0); box(8, 6, 4);
        pop();

        // --- Tail lights (neon) ---
        push();
        translate(0, -26, -len * 0.46);
        fill(255, 40, 90);
        translate(w * 0.3, 0, 0); box(8, 6, 4);
        translate(-w * 0.6, 0, 0); box(8, 6, 4);
        pop();

        // --- Wheels (axle along X, sitting at the four corners) ---
        const wx = w / 2 + wheelW / 2 - 2;
        const wz = len * 0.32;
        this.drawWheel(wx, 0, wz, wheelR, wheelW, this.wheelTurn);
        this.drawWheel(-wx, 0, wz, wheelR, wheelW, this.wheelTurn);
        this.drawWheel(wx, 0, -wz, wheelR, wheelW);
        this.drawWheel(-wx, 0, -wz, wheelR, wheelW);

        pop();
    }

    // Lighten/darken a hex color for cheap shading.
    _shade(hex, factor) {
        const s = (typeof hex === 'string') ? hex : '#888888';
        const m = s.replace('#', '');
        if (m.length < 6) return hex;
        let r = parseInt(m.slice(0, 2), 16);
        let g = parseInt(m.slice(2, 4), 16);
        let b = parseInt(m.slice(4, 6), 16);
        r = Math.max(0, Math.min(255, Math.round(r * factor)));
        g = Math.max(0, Math.min(255, Math.round(g * factor)));
        b = Math.max(0, Math.min(255, Math.round(b * factor)));
        return `rgb(${r},${g},${b})`;
    }

    drawWheel(x, y, z, r, ww, turn = 0) {
        push();
        translate(x, y, z);
        if (turn) rotateY(-turn * 0.45);
        // p5 cylinder axis is Y; rotate so the axle points along X (left-right).
        rotateZ(HALF_PI);
        // Spin around the axle from linear speed.
        rotateY(this.wheelRotation);
        noStroke();
        fill(24, 24, 28);
        cylinder(r, ww);
        // Hub cap accent
        push();
        translate(0, ww / 2 + 0.5, 0);
        fill(180, 190, 205);
        cylinder(r * 0.45, 1.5);
        pop();
        pop();
    }
}
