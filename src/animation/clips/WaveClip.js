// src/animation/clips/WaveClip.js

class WaveClip extends AnimationClip {
    constructor(config) {
        super(config);
        this.name = 'WAVE';

        this.params = {
            // Head
            headTilt: 0.1,
            // Body
            torsoLean: 0.1,
            // Arms
            waveSpeed: 10.0,
            waveAmp: 0.5,
            armHeight: 2.5, // 0 to 3 (Low to High)
            // Hips
            weightShift: 0.5,
            // Legs
            footTap: 0
        };
    }

    getEditableParams() {
        return [
            { label: 'HEAD / NECK', type: 'section' },
            { label: 'Head Tilt', type: 'number', min: -0.5, max: 0.5, step: 0.1, value: this.params.headTilt, onChange: (v) => this.params.headTilt = v },

            { label: 'CHEST / BODY', type: 'section' },
            { label: 'Torso Lean', type: 'number', min: -0.5, max: 0.5, step: 0.1, value: this.params.torsoLean, onChange: (v) => this.params.torsoLean = v },

            { label: 'ARMS', type: 'section' },
            { label: 'Wave Speed', type: 'number', min: 1, max: 20, step: 1, value: this.params.waveSpeed, onChange: (v) => this.params.waveSpeed = v },
            { label: 'Wave Amp', type: 'number', min: 0, max: 1.0, step: 0.1, value: this.params.waveAmp, onChange: (v) => this.params.waveAmp = v },
            { label: 'Arm Height', type: 'number', min: 0, max: 3.5, step: 0.1, value: this.params.armHeight, onChange: (v) => this.params.armHeight = v },
        ];
    }

    evaluate(time, velocity, groundHeight) {
        let t = time * 2.5;

        let bodyY = 1 * Math.sin(t * 2) - 1;
        bodyY -= groundHeight;

        let hipRotZ = this.params.weightShift * 0.1 * Math.sin(t);

        // Legs: Static Idle-like
        let leftLeg = this.solveIdleLeg('Left', bodyY, groundHeight);
        let rightLeg = this.solveIdleLeg('Right', bodyY, groundHeight);

        // Arm Wave Math
        // We can pass this to renderer or solve IK here if we wanted.
        // For now, let's just pass params via 'bodyRot' x/y/z or state params

        let waveRot = Math.sin(time * this.params.waveSpeed) * this.params.waveAmp;

        return {
            bodyPos: createVector(0, bodyY, 0),
            bodyRot: createVector(this.params.torsoLean, this.params.armHeight, waveRot), // Hack: Encoded arm data in BodyRot for now? Or just use state.
            // Ideally we return explicit arm pose, but keeping consistent with "state" flagged approach for now.
            hipRotZ: hipRotZ,
            leftLeg: leftLeg,
            rightLeg: rightLeg,
            time: t,
            state: 'WAVE',
            waveArm: true,
            waveParams: this.params // Pass full params to renderer if it supports it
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
    window.WaveClip = WaveClip;
}
