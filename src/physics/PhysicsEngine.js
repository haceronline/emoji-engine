// src/physics/PhysicsEngine.js
// Handles Pure Physics (Velocity, Acceleration, Gravity)

class PhysicsEngine {
    constructor(config) {
        this.config = config;
        this.velocity = createVector(0, 0, 0);
        this.acceleration = createVector(0, 0, 0);
        this.gravity = 0.5;
        this.groundHeight = 0;

        // We still track "State" to inform the Animation Controller what to play,
        // but we don't calculate limb positions here anymore.
        this.state = 'IDLE';
        this.onGround = true;
    }

    step(dt, moveInput, groundHeight) {
        // moveInput is Vector(x, z)

        this.groundHeight = groundHeight;

        // Simple kinematic movement for now (direct velocity control based on input)
        // In a real physics engine, we'd apply force.
        // But for this character controller style:

        // Check Landing
        // If we were in air and now bodyPos.y >= groundHeight (taking into account leg length?),
        // For now, let's assume Game.js handles the Position integration based on velocity?
        // Game.js has: this.playerPosition.x += vx;

        // Wait, Game.js was calculating position.
        // PhysicsEngine was just Animation Logic + "step()".
        // The previous "PhysicsEngine.step" was actually "updateAnimation".

        // So this class is now minimal. calculate velocity?

        this.velocity.set(moveInput.x, 0, moveInput.z);

        // Detect state
        if (moveInput.mag() > 0.1) {
            // Check run threshold?
            // InputManager 'getRun()' logic was in Game.js. 
            // We'll rely on calling code to set state or infer it from speed.
            let speed = moveInput.mag();
            if (speed > 5) this.state = 'RUN';
            else this.state = 'WALK';
        } else {
            this.state = 'IDLE';
        }

        return {
            velocity: this.velocity,
            state: this.state
        };
    }

    jump() {
        // Velocity Y impulse
    }
}

if (typeof window !== 'undefined') {
    window.PhysicsEngine = PhysicsEngine;
}
