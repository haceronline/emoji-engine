// src/animation/clips/IdleClip.js

class IdleClip extends AnimationClip {
    constructor(config) {
        super(config);
        this.name = 'IDLE';

        this.params = {
            // Head
            lookX: 0,
            lookY: 0,
            headBob: 0.05,
            // Body
            breathRate: 2.0,
            breathDepth: 10,
            bodySway: 2.0,
            // Arms
            armRelax: 1.0,
            // Hips
            hipSway: 0.5,
            // Legs
            stanceWidth: 1.0, // Multiplier for hip width
            kneeFlex: 0
        };
    }

    getEditableParams() {
        return [
            { label: 'HEAD / NECK', type: 'section' },
            { label: 'Head Bob', type: 'number', min: 0, max: 0.5, step: 0.01, value: this.params.headBob, onChange: (v) => this.params.headBob = v },

            { label: 'CHEST / BODY', type: 'section' },
            { label: 'Breath Rate', type: 'number', min: 0.1, max: 5.0, step: 0.1, value: this.params.breathRate, onChange: (v) => this.params.breathRate = v },
            { label: 'Breath Depth', type: 'number', min: 0, max: 20, step: 1, value: this.params.breathDepth, onChange: (v) => this.params.breathDepth = v },
            { label: 'Body Sway', type: 'number', min: 0, max: 10, step: 0.5, value: this.params.bodySway, onChange: (v) => this.params.bodySway = v },

            { label: 'HIPS', type: 'section' },
            { label: 'Hip Sway', type: 'number', min: 0, max: 5, step: 0.1, value: this.params.hipSway, onChange: (v) => this.params.hipSway = v },

            { label: 'LEGS / FEET', type: 'section' },
            { label: 'Stance Width', type: 'number', min: 0.5, max: 2.0, step: 0.1, value: this.params.stanceWidth, onChange: (v) => this.params.stanceWidth = v },
        ];
    }

    evaluate(time, velocity, groundHeight, rotationY = 0) {
        let t = time;

        // Breathing
        let breath = Math.sin(t * this.params.breathRate) * (this.params.breathDepth / 200); // Gentle heave scale

        // Body Sway
        let swayX = Math.sin(t * 0.5) * this.params.bodySway;

        // Vertical Bob
        let bodyY = -groundHeight + (Math.sin(t * this.params.breathRate) * (this.params.breathDepth * 0.2));

        // Legs
        let leftLeg = this.solveStandLeg('Left', bodyY, groundHeight, swayX);
        let rightLeg = this.solveStandLeg('Right', bodyY, groundHeight, swayX);

        return {
            bodyPos: createVector(swayX, bodyY + this.params.breathDepth, 0),
            bodyRot: createVector(breath, 0, 0), // Slight chest rotation
            hipRotZ: 0,
            leftLeg: leftLeg,
            rightLeg: rightLeg,
            time: t,
            state: 'IDLE'
        };
    }

    solveStandLeg(side, bodyHeight, groundHeight, swayX) {
        let hipOffset = (this.config.anatomy.hipWidth * this.params.stanceWidth) * (side === 'Left' ? -1 : 1);
        let baseGroundY = this.config.anatomy.thighLength + this.config.anatomy.shinLength;
        let groundY = baseGroundY - groundHeight;

        let hipPos = createVector(hipOffset + swayX, bodyHeight, 0); // Sway follows body
        let targetFoot = createVector(hipOffset, groundY, 0); // Feet stay planted

        // Slightly forward for balance?
        targetFoot.z = 0;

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
            footAngle: 0,
            toeAngle: 0
        };
    }
}

if (typeof window !== 'undefined') {
    window.IdleClip = IdleClip;
}
