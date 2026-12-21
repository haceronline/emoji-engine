// src/animation/clips/JumpClip.js

class JumpClip extends AnimationClip {
    constructor(config) {
        super(config);
        this.name = 'JUMP';

        this.params = {
            // Head
            lookUp: -0.2,
            // Body
            leanForward:   -0.2,
            tuckAmount:     1.0,
            // ── Anticipación (pre-salto) ─────────────────────────────
            // El personaje hace un crouch breve antes de despegar.
            // Activa cuando el clip se reproduce con anticipationFrames > 0.
            anticipation:   0.18,  // fracción del ciclo dedicada a la anticipación
            anticipationDip: 22,   // unidades de descenso del cuerpo en anticipación
            // Arms
            armThrow: 1.5,
            armTuck:  1.0,
            // Hips
            explosiveness: 1.0,
            // Legs
            jumpHeight: 120,
            kneeTuck:   0.5,
            // ── Landing paramétrico ──────────────────────────────────
            // impactForce se setea externamente (0 = soft, 1 = hard crash)
            landingSquash: 1.0,
            landingDuration: 0.22  // fracción del ciclo para el squash
        };

        // Parámetro dinámico: fuerza de aterrizaje (lo setea LocomotionBrain)
        this.impactForce = 0.4;  // 0 = aterrizaje suave, 1 = caída fuerte
    }

    getEditableParams() {
        return [
            { label: 'HEAD / NECK', type: 'section' },
            { label: 'Look Up Angle', type: 'number', min: -1.0, max: 1.0, step: 0.1, value: this.params.lookUp, onChange: (v) => this.params.lookUp = v },

            { label: 'CHEST / BODY', type: 'section' },
            { label: 'Lean Forward', type: 'number', min: -1.0, max: 1.0, step: 0.1, value: this.params.leanForward, onChange: (v) => this.params.leanForward = v },

            { label: 'ARMS', type: 'section' },
            { label: 'Arm Throw', type: 'number', min: 0, max: 3.0, step: 0.1, value: this.params.armThrow, onChange: (v) => this.params.armThrow = v },

            { label: 'LEGS / FEET', type: 'section' },
            { label: 'Jump Height', type: 'number', min: 50, max: 300, step: 10, value: this.params.jumpHeight, onChange: (v) => this.params.jumpHeight = v },
            { label: 'Knee Tuck', type: 'number', min: 0, max: 1.0, step: 0.1, value: this.params.kneeTuck, onChange: (v) => this.params.kneeTuck = v },
        ];
    }

    evaluate(time, velocity, groundHeight) {
        // Standard Jump (Two feet)
        // Adjust speed
        let t = time * 8.0;

        // We need a clear Phase 0->PI (Air) -> 2PI (Land)

        let phase = t; // Use scaled time as phase

        let jumpHeight = 0;
        let lean = this.params.leanForward;
        let leftLeg, rightLeg;

        if (phase < PI) {
            // Air Phase
            jumpHeight = -this.params.jumpHeight * Math.sin(phase);

            // Legs Tuck
            leftLeg = this.setLegAir('Left', jumpHeight, 0, this.params.kneeTuck);
            rightLeg = this.setLegAir('Right', jumpHeight, 0, this.params.kneeTuck);
        } else {
            // Recovery
            let recoveryPhase = phase - PI;
            // Squash on land
            if (recoveryPhase < PI / 2) {
                jumpHeight = 10 * this.params.landingSquash * Math.sin(recoveryPhase * 2);
            } else {
                jumpHeight = 10 * this.params.landingSquash * (1 - Math.sin((recoveryPhase - PI / 2) * 2));
            }

            lean = 0.1;
            leftLeg = this.solveIdleLeg('Left', jumpHeight, groundHeight);
            rightLeg = this.solveIdleLeg('Right', jumpHeight, groundHeight);
        }

        let bodyY = jumpHeight - groundHeight;

        // Arm angle was being passed into Body Rot Y/Z... causing weird twists. 
        // We should NOT rotate the body with arm parameters unless specifically desired.
        // Rotation Vector is (X=Pitch, Y=Yaw, Z=Roll)

        let pitch = lean; // Forward/Back lean
        let yaw = 0;
        let roll = 0;

        return {
            bodyPos: createVector(0, bodyY, 0),
            bodyRot: createVector(pitch, yaw, roll),
            hipRotZ: 0,
            leftLeg: leftLeg,
            rightLeg: rightLeg,
            time: phase,
            state: 'JUMP',
            armPhase: phase // Pass phase for arms if needed
        };
    }

    setLegAir(side, bodyY, zOffset, footAngle) {
        let hipOffset = this.config.anatomy.hipWidth * (side === 'Left' ? -1 : 1);
        let fullLen = this.config.anatomy.thighLength + this.config.anatomy.shinLength;

        let hipPos = createVector(hipOffset, bodyY, 0);
        let anklePos = createVector(hipOffset, bodyY + fullLen, zOffset);
        let kneePos = createVector(hipOffset, bodyY + this.config.anatomy.thighLength, zOffset / 2);

        return {
            hipPos: hipPos,
            kneePos: kneePos,
            anklePos: anklePos,
            footAngle: footAngle,
            toeAngle: 0
        };
    }

    solveIdleLeg(side, bodyHeight, groundHeight) {
        let hipOffset = this.config.anatomy.hipWidth * (side === 'Left' ? -1 : 1);
        let baseGroundY = this.config.anatomy.thighLength + this.config.anatomy.shinLength;
        let groundY = baseGroundY - groundHeight;

        let hipPos = createVector(hipOffset, bodyHeight, 0);
        let targetFoot = createVector(hipOffset, groundY, 0);

        let aimDir = createVector(0, 0, -100);
        let ikResult = InverseKinematics.solve(hipPos, targetFoot, this.config.anatomy.thighLength, this.config.anatomy.shinLength, aimDir);

        return {
            hipPos: ikResult.hipPos,
            kneePos: ikResult.kneePos,
            anklePos: ikResult.anklePos,
            footAngle: 0,
            toeAngle: 0
        };
    }
}

if (typeof window !== 'undefined') {
    window.JumpClip = JumpClip;
}
