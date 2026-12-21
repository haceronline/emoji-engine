// src/animation/clips/RunClip.js

class RunClip extends AnimationClip {
    constructor(config) {
        super(config);
        this.name = 'RUN';

        // Default Params
        this.params = {
            // Head
            headStabilize: 0.8,
            // Body
            forwardLean: -0.4,
            torsoTwist: 0.3,
            // Arms
            armPump: 1.5,
            elbowBend: 2.0,
            // Hips
            verticalBounce: 20,
            hipTwist: 0.3,
            // Legs
            strideLength: 1.6,
            stepHeight: 1.8,
            airTime: 0.2, // Phase gap?
            aggressiveness: 3.0
        };
    }

    getEditableParams() {
        return [
            // Head
            { label: 'HEAD / NECK', type: 'section' },
            { label: 'Head Stabilize', type: 'number', min: 0, max: 1, step: 0.1, value: this.params.headStabilize, onChange: (v) => this.params.headStabilize = v },

            // Body
            { label: 'CHEST / BODY', type: 'section' },
            { label: 'Forward Lean', type: 'number', min: -1.0, max: 0.5, step: 0.1, value: this.params.forwardLean, onChange: (v) => this.params.forwardLean = v },
            { label: 'Torso Twist', type: 'number', min: 0, max: 1.0, step: 0.1, value: this.params.torsoTwist, onChange: (v) => this.params.torsoTwist = v },

            // Arms
            { label: 'ARMS', type: 'section' },
            { label: 'Arm Pump', type: 'number', min: 0, max: 3.0, step: 0.1, value: this.params.armPump, onChange: (v) => this.params.armPump = v },
            { label: 'Elbow Bend', type: 'number', min: 0, max: 3.0, step: 0.1, value: this.params.elbowBend, onChange: (v) => this.params.elbowBend = v },

            // Hips
            { label: 'HIPS', type: 'section' },
            { label: 'Vertical Bounce', type: 'number', min: 0, max: 50, step: 1, value: this.params.verticalBounce, onChange: (v) => this.params.verticalBounce = v },
            { label: 'Hip Twist', type: 'number', min: 0, max: 1.0, step: 0.1, value: this.params.hipTwist, onChange: (v) => this.params.hipTwist = v },

            // Legs
            { label: 'LEGS / FEET', type: 'section' },
            { label: 'Stride Length Mul', type: 'number', min: 0.5, max: 3.0, step: 0.1, value: this.params.strideLength, onChange: (v) => this.params.strideLength = v },
            { label: 'Step Height Mul', type: 'number', min: 0.5, max: 3.0, step: 0.1, value: this.params.stepHeight, onChange: (v) => this.params.stepHeight = v },
        ];
    }

    evaluate(time, velocity, groundHeight) {
        let speed = velocity.mag();
        // Run needs higher speed scaling or just fixed run speed visual
        let runSpeed = this.config.animation.walkSpeed * 2.5;

        // Scale time
        let t = time * 10.0;

        let leftPhase = t % TWO_PI;
        let rightPhase = (t + PI) % TWO_PI;

        let bounceAmp = this.params.verticalBounce;
        let bodyY = bounceAmp * Math.sin(t * 2 + PI) - 10;
        bodyY -= groundHeight;

        let hipRotZ = this.params.hipTwist * Math.sin(t);

        let animParams = {
            stepHeight: this.config.animation.stepHeight * this.params.stepHeight,
            stepLength: this.config.animation.stepLength * this.params.strideLength,
            aggressiveness: this.params.aggressiveness
        };

        // Solve Legs
        let leftLeg = this.solveLeg('Left', leftPhase, bodyY, animParams, groundHeight);
        let rightLeg = this.solveLeg('Right', rightPhase, bodyY, animParams, groundHeight);

        // Arms (Procedural logic added here for completeness if not in Renderer yet)
        // Simple counter-swing
        let armAngle = this.params.armPump * Math.cos(t);

        return {
            bodyPos: createVector(0, bodyY, 0),
            bodyRot: createVector(this.params.forwardLean, -armAngle * 0.2, 0), // Slight twist with arms
            hipRotZ: hipRotZ,
            leftLeg: leftLeg,
            rightLeg: rightLeg,
            time: t,
            state: 'RUN'
        };
    }

    solveLeg(side, phase, bodyHeight, params, groundHeight) {
        // ... (Same unique IK logic as before, potentially shared in a Helper or Base Class eventually)
        // For now, Duplicate to ensure isolation as requested.

        let hipOffset = this.config.anatomy.hipWidth * (side === 'Left' ? -1 : 1);
        let baseGroundY = this.config.anatomy.thighLength + this.config.anatomy.shinLength;
        let groundY = baseGroundY - groundHeight;

        let stepLift = 0;
        let stepForward = 0;
        let footTilt = 0;
        let toeTilt = 0;
        let agg = params.aggressiveness;

        if (phase < PI) {
            if (phase < PI / 2) {
                stepForward = map(phase, 0, PI / 2, -params.stepLength, 0);
                stepLift = map(phase, 0, PI / 2, 0, params.stepHeight);
                footTilt = map(phase, 0, PI / 2, 0, -0.5 * agg);
                toeTilt = map(phase, 0, PI / 2, 0, -0.1 * agg);
            } else {
                stepForward = map(phase, PI / 2, PI, 0, params.stepLength);
                stepLift = map(phase, PI / 2, PI, params.stepHeight, 0);
                footTilt = map(phase, PI / 2, PI, -0.5 * agg, 0.3 * agg);
                toeTilt = map(phase, PI / 2, PI, -0.6 * agg, 0);
            }
        } else {
            if (phase < 3 * PI / 2) {
                stepForward = map(phase, PI, 3 * PI / 2, params.stepLength, 0);
                toeTilt = map(phase, PI, 3 * PI / 2, 0, 0.3 * agg);
            } else {
                stepForward = map(phase, 3 * PI / 2, TWO_PI, 0, -params.stepLength);
                toeTilt = map(phase, 3 * PI / 2, TWO_PI, 0.3 * agg, 0);
            }
        }

        let hipPos = createVector(hipOffset, bodyHeight, 0);
        let targetFoot = createVector(hipOffset, groundY - stepLift, -40 + stepForward);
        let aimDir = createVector(0, 0, -100);

        let ikResult = InverseKinematics.solve(
            hipPos,
            targetFoot,
            this.config.anatomy.thighLength,
            this.config.anatomy.shinLength,
            aimDir
        );

        return {
            hipPos: ikResult.hipPos,
            kneePos: ikResult.kneePos,
            anklePos: ikResult.anklePos,
            footAngle: footTilt,
            toeAngle: toeTilt
        };
    }
}

if (typeof window !== 'undefined') {
    window.RunClip = RunClip;
}
