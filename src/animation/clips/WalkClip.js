// src/animation/clips/WalkClip.js

class WalkClip extends AnimationClip {
    constructor(config) {
        super(config);
        this.name = 'WALK';

        this.params = {
            // Head
            headBob: 5.0,
            lookAhead: 0,
            // Body
            torsoTwist: 0.2,
            leanForward: 0,
            // Arms
            armSwing: 1.0,
            armOffset: 0.2,
            // Hips
            hipSway: 0,
            hipSway: 0,
            hipTwist: 0, // Disabled to prevent leg detachment (Until IK handles rotation)
            verticalBob: 5.0,
            verticalBob: 5.0,
            // Legs
            stepHeight: config.animation.stepHeight,
            stepLength: config.animation.stepLength,
            strideWidth: 1.0,
            duration: 2.0
        };
    }

    getEditableParams() {
        return [
            { label: 'HEAD / NECK', type: 'section' },
            { label: 'Head Bob', type: 'number', min: 0, max: 20, step: 1, value: this.params.headBob, onChange: (v) => this.params.headBob = v },

            { label: 'CHEST / BODY', type: 'section' },
            { label: 'Torso Twist', type: 'number', min: 0, max: 1.0, step: 0.1, value: this.params.torsoTwist, onChange: (v) => this.params.torsoTwist = v },
            { label: 'Lean Forward', type: 'number', min: -0.5, max: 0.5, step: 0.1, value: this.params.leanForward, onChange: (v) => this.params.leanForward = v },

            { label: 'ARMS', type: 'section' },
            { label: 'Arm Swing', type: 'number', min: 0, max: 2.0, step: 0.1, value: this.params.armSwing, onChange: (v) => this.params.armSwing = v },
            { label: 'Arm Offset', type: 'number', min: 0, max: 1.0, step: 0.1, value: this.params.armOffset, onChange: (v) => this.params.armOffset = v },

            { label: 'HIPS', type: 'section' },
            { label: 'Hip Twist', type: 'number', min: 0, max: 0.5, step: 0.05, value: this.params.hipTwist, onChange: (v) => this.params.hipTwist = v },
            { label: 'Vertical Bob', type: 'number', min: 0, max: 20, step: 1, value: this.params.verticalBob, onChange: (v) => this.params.verticalBob = v },

            { label: 'LEGS / FEET', type: 'section' },
            { label: 'Step Height', type: 'number', min: 0, max: 200, step: 5, value: this.params.stepHeight, onChange: (v) => this.params.stepHeight = v },
            { label: 'Step Length', type: 'number', min: 0, max: 200, step: 5, value: this.params.stepLength, onChange: (v) => this.params.stepLength = v },
            { label: 'Duration', type: 'number', min: 0.5, max: 5.0, step: 0.1, value: this.params.duration, onChange: (v) => this.params.duration = v }
        ];
    }

    evaluate(time, velocity, groundHeight, rotationY = 0) {
        let t = time * 4.0; // Base speed scale

        // Robust Modulo for Negative Time (Backward Walk)
        let leftPhase = (t % TWO_PI + TWO_PI) % TWO_PI;
        let rightPhase = ((t + PI) % TWO_PI + TWO_PI) % TWO_PI;

        let bodyY = this.params.verticalBob * Math.sin(t * 2) - this.params.verticalBob;
        bodyY -= groundHeight;

        let hipRotZ = this.params.hipTwist * Math.sin(t);

        let animParams = {
            stepHeight: this.params.stepHeight,
            stepLength: this.params.stepLength,
            aggressiveness: 1.0
        };

        // Solve Legs
        let leftLeg = this.solveLeg('Left', leftPhase, bodyY, animParams, groundHeight);
        let rightLeg = this.solveLeg('Right', rightPhase, bodyY, animParams, groundHeight);

        return {
            bodyPos: createVector(0, bodyY, 0),
            bodyRot: createVector(this.params.leanForward, 0, 0),
            hipRotZ: hipRotZ,
            leftLeg: leftLeg,
            rightLeg: rightLeg,
            time: t,
            state: 'WALK'
        };
    }

    solveLeg(side, phase, bodyHeight, params, groundHeight) {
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

        // Apply Hip Rotation (Twist) to Hip Position
        let hipPos = createVector(hipOffset, bodyHeight, 0); // Local to body
        // Only Rotate around Body Y axis (which is Z in 2D clip logic? No, Y is Up/Down).
        // Wait, hipRotZ is passed as Z rotation in Renderer. For WalkClip logic:
        // hipRotZ is created as: this.params.hipTwist * sin(t).
        // It's intended to be around Y axis (Vertical).
        // So rotate Hip Position around Y (Vertical).
        // x' = x*cos(theta) - z*sin(theta)
        // z' = x*sin(theta) + z*cos(theta)
        // Here theta = hipRotZ (calculated in evaluate but not passed here? Ah, need to pass it).
        // Actually, easiest is to pass rotation or recalculate it.
        // Let's pass it in params? Or just recalculate.
        // Recalculating is safer: hipRotZ = params.hipTwist * sin(t); match phase.
        // But t is passed as 'phase' which is transformed.
        // Let's simplify: Just ignore twist on position for now as keyframe clip logic is complex.
        // Or better: update hipPos z offset.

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
    window.WalkClip = WalkClip;
}
