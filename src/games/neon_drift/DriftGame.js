// src/games/neon_drift/DriftGame.js
// Neon Drift Game Mode

class DriftGame extends Game {
    constructor() {
        super();
        // Chase camera: above and behind the car.
        this.camera.radius = 520;
        this.camera.phi = 1.95;            // slightly elevated, looking down at the car
        this._chaseTheta = this.character ? this.character.rotation + Math.PI : Math.PI;
        this._zeroMouse = createVector(0, 0);
        // Entity
        this.character = new Car(CONFIG); // Exposed as 'character' for tools compatibility
        this.environment = new Environment('DRIFT'); // Needs env for tools
        this.speed = 0;
        this.maxForwardSpeed = 420;
        this.maxReverseSpeed = 150;
        this.acceleration = 520;
        this.brakeForce = 720;
        this.drag = 260;
        this.turnSpeed = 2.4;
        this._forward = createVector(0, 0, 0);
        this.carColliderRadius = 42;
        this._collisionTogglePressed = false;
        this.objectiveStatus = { total: 0, completed: 0, done: false };
        this.objectiveCaptureRadius = 90;
    }

    init() {
        super.init();
        this.resetFromMap();
        console.log("Drift Game Started");
    }

    update(dt = 1 / 60) {
        super.update(dt);

        const input = this.input.getAxisInput();
        const throttle = input.y;
        const steer = input.x;
        const runBoost = this.input.getRun() ? 1.3 : 1.0;
        const maxForward = this.maxForwardSpeed * runBoost;

        if (throttle > 0) {
            this.speed += throttle * this.acceleration * dt;
        } else if (throttle < 0) {
            if (this.speed > 0) this.speed += throttle * this.brakeForce * dt;
            else this.speed += throttle * this.acceleration * 0.7 * dt;
        } else {
            const dragStep = this.drag * dt;
            if (Math.abs(this.speed) <= dragStep) this.speed = 0;
            else this.speed += (this.speed > 0 ? -dragStep : dragStep);
        }

        this.speed = constrain(this.speed, -this.maxReverseSpeed, maxForward);
        if (Math.abs(this.speed) < 0.5) this.speed = 0;

        const steerScale = constrain(Math.abs(this.speed) / Math.max(1, maxForward), 0, 1);
        const directionSign = this.speed >= 0 ? 1 : -1;
        // Negate steer: pressing D (right) must turn the car to the player's
        // right on screen. With the chase camera behind the car and the
        // forward vector (sin θ, 0, cos θ), a positive steer rotated the car
        // the wrong way, so left/right felt reversed.
        this.character.rotation += -steer * this.turnSpeed * steerScale * dt * directionSign;

        const forward = this._forward;
        forward.set(Math.sin(this.character.rotation), 0, Math.cos(this.character.rotation));
        const nextX = this.character.position.x + forward.x * this.speed * dt;
        const nextZ = this.character.position.z + forward.z * this.speed * dt;
        const resolved = this.environment.resolveCircleBlocksXZ(nextX, nextZ, this.carColliderRadius);
        this.character.position.x = resolved.x;
        this.character.position.z = resolved.z;
        this.character.position.y = this.environment.getHeightAt(this.character.position.x, this.character.position.z);

        this.character.speed = this.speed;
        if (this.character.physics && this.character.physics.velocity && this.character.physics.velocity.set) {
            this.character.physics.velocity.set(forward.x * this.speed, 0, forward.z * this.speed);
        }
        if (Math.abs(this.speed) < 20) this.character.setState('IDLE');
        else if (Math.abs(this.speed) < 250) this.character.setState('WALK');
        else this.character.setState('RUN');

        this.character.update(dt);

        if (this.input.keys && this.input.keys['KeyK']) {
            if (!this._collisionTogglePressed && this.environment && this.environment.toggleCollisionDebug) {
                this.environment.toggleCollisionDebug();
            }
            this._collisionTogglePressed = true;
        } else {
            this._collisionTogglePressed = false;
        }

        this._updateObjectives();

        // SFX: engine pitch follows speed.
        if (typeof AGAudio !== 'undefined') {
            if (!this._engineStarted) { AGAudio.startEngine(); this._engineStarted = true; }
            AGAudio.setEngine(Math.abs(this.speed) / Math.max(1, this.maxForwardSpeed));
        }

        this._updateChaseCamera(dt);
    }

    _updateObjectives() {
        if (!this.environment || typeof this.environment.getObjectives !== 'function') return;
        const objectives = this.environment.getObjectives();
        const total = objectives.length;
        let completed = 0;
        const wasDone = this.objectiveStatus.done;
        let anyNewlyCompleted = false;

        const px = this.character && this.character.position ? this.character.position.x : 0;
        const pz = this.character && this.character.position ? this.character.position.z : 0;

        objectives.forEach((obj) => {
            if (!obj.metadata) obj.metadata = { objectiveId: `obj_${obj.id || Math.random()}`, completed: false };
            const pos = obj.pos || { x: 0, y: 0, z: 0 };
            if (!obj.metadata.completed) {
                const d = dist(px, pz, pos.x, pos.z);
                if (d <= this.objectiveCaptureRadius) {
                    obj.metadata.completed = true;
                    anyNewlyCompleted = true;
                    this._emitGameEvent('antigravity-objective-complete', {
                        objectiveId: obj.metadata.objectiveId,
                        pos: { x: pos.x, y: pos.y, z: pos.z }
                    });
                }
            }
            if (obj.metadata.completed) completed += 1;
        });
        if (anyNewlyCompleted) this.environment.saveMap();

        this.objectiveStatus.total = total;
        this.objectiveStatus.completed = completed;
        this.objectiveStatus.done = total > 0 && completed >= total;

        if (this.objectiveStatus.done && !wasDone) {
            this._emitGameEvent('antigravity-level-complete', {
                mode: 'DRIFT',
                total: total,
                completed: completed,
                mapId: (typeof MapService !== 'undefined' && typeof MapService.activeMapId === 'function') ? MapService.activeMapId('DRIFT') : null
            });
        }
    }

    _emitGameEvent(name, detail) {
        if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
            window.dispatchEvent(new CustomEvent(name, { detail: detail || {} }));
        }
    }

    // Keep the camera locked behind the car (theta = heading + PI), smoothing
    // across the -PI/PI seam so it never spins the long way around.
    _updateChaseCamera(dt) {
        const desired = this.character.rotation + Math.PI;
        let diff = desired - this._chaseTheta;
        while (diff < -Math.PI) diff += Math.PI * 2;
        while (diff > Math.PI) diff -= Math.PI * 2;
        const follow = 1 - Math.exp(-6 * dt); // snappy but smooth
        this._chaseTheta += diff * follow;
        this.camera.theta = this._chaseTheta;
        // Pass a zero mouse delta so the chase stays locked behind the car.
        this.camera.update(this.character.position, this._zeroMouse);
    }

    updateMapData(mapData) {
        if (!this.environment) return;
        this.environment.updateData(mapData);
        this.resetFromMap();
    }

    resetFromMap() {
        if (!this.environment || typeof this.environment.getSpawnPoint !== 'function') return;
        const spawn = this.environment.getSpawnPoint();
        if (!spawn || !spawn.pos || !this.character || !this.character.position) return;
        this.character.position.x = Number(spawn.pos.x) || 0;
        this.character.position.z = Number(spawn.pos.z) || 0;
        this.character.position.y = this.environment.getHeightAt(this.character.position.x, this.character.position.z);
    }

    draw() {
        // Neon night gradient backdrop (magenta horizon glow)
        background(8, 9, 20);
        this._drawBackdropGradient([10, 8, 34], [128, 34, 118]);

        // ── Neon lighting: cool ambient + magenta/cyan rim accents ─────────
        ambientLight(70, 72, 95);
        directionalLight(180, 200, 255, -0.4, 0.8, -0.4);   // cool key
        pointLight(255, 70, 180, this.character.position.x - 200, -260, this.character.position.z);   // magenta
        pointLight(70, 220, 255, this.character.position.x + 200, -260, this.character.position.z);   // cyan

        this.environment.draw();

        // Draw Car
        this.character.display();
    }

    dispose() {
        if (typeof AGAudio !== 'undefined') AGAudio.stopEngine();
        this._engineStarted = false;
        if (typeof super.dispose === 'function') super.dispose();
    }
}
