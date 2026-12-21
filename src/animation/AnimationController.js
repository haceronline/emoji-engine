// src/animation/AnimationController.js

class AnimationController {
    constructor(config) {
        this.config = config;
        this.clips = {};
        this.activeClip = null;
        this.fadeClip = null;
        this.fadeFactor = 0; // 0 to 1
        this.fadeDuration = 0;
        this.fadeTimer = 0;
        this.fadeTime = 0;
        this.currentTime = 0;
        this.timeScale = 1.0; // Speed/Direction Control

        // Pose State
        this.pose = {
            bodyPos: createVector(0, 0, 0),
            bodyRot: createVector(0, 0, 0),
            hipRotZ: 0,
            leftLeg: { hipPos: createVector(0, 0, 0), kneePos: createVector(0, 0, 0), anklePos: createVector(0, 0, 0), footAngle: 0, toeAngle: 0 },
            rightLeg: { hipPos: createVector(0, 0, 0), kneePos: createVector(0, 0, 0), anklePos: createVector(0, 0, 0), footAngle: 0, toeAngle: 0 },
            arms: {} // Placeholder
        };
    }

    addClip(name, clipInstance) {
        this.clips[name] = clipInstance;
    }

    play(name) {
        if (this.activeClip && this.activeClip.name === name) return;

        if (this.clips[name]) {
            this.activeClip = this.clips[name];
            this.activeClip.reset();
            this.fadeClip = null;
            this.currentTime = 0;
        }
    }

    crossFade(name, duration) {
        if (!this.activeClip || this.activeClip.name === name) return;

        if (this.clips[name]) {
            this.fadeClip = this.activeClip;
            this.fadeTime = this.currentTime;
            this.activeClip = this.clips[name];
            this.activeClip.reset();
            this.fadeDuration = Math.max(0.001, Number(duration) || 0.001);
            this.fadeTimer = 0;
            this.currentTime = 0;
        }
    }

    update(dt, velocity, groundHeight, rotationY = 0) {
        if (!this.activeClip) return this.pose;

        this.currentTime += dt * this.timeScale;

        // Delegate to active clip
        let nextPose = this.activeClip.evaluate(this.currentTime, velocity, groundHeight, rotationY);

        if (this.fadeClip) {
            this.fadeTime += dt * this.timeScale;
            const prevPose = this.fadeClip.evaluate(this.fadeTime, velocity, groundHeight, rotationY);
            const alpha = Math.max(0, Math.min(1, this.fadeTimer / this.fadeDuration));
            nextPose = this._blendPose(prevPose, nextPose, alpha);
            this.fadeTimer += Math.max(0, dt);
            if (this.fadeTimer >= this.fadeDuration) {
                this.fadeClip = null;
            }
        }

        this.pose = nextPose;
        return this.pose;
    }

    _blendPose(fromPose, toPose, alpha) {
        const lerpScalar = (a, b, t) => a + (b - a) * t;
        const lerpVec = (a, b, t) => createVector(
            lerpScalar(a && a.x || 0, b && b.x || 0, t),
            lerpScalar(a && a.y || 0, b && b.y || 0, t),
            lerpScalar(a && a.z || 0, b && b.z || 0, t)
        );
        const blendLeg = (la, lb) => ({
            hipPos: lerpVec(la && la.hipPos, lb && lb.hipPos, alpha),
            kneePos: lerpVec(la && la.kneePos, lb && lb.kneePos, alpha),
            anklePos: lerpVec(la && la.anklePos, lb && lb.anklePos, alpha),
            footAngle: lerpScalar(la && la.footAngle || 0, lb && lb.footAngle || 0, alpha),
            toeAngle: lerpScalar(la && la.toeAngle || 0, lb && lb.toeAngle || 0, alpha)
        });

        return {
            bodyPos: lerpVec(fromPose && fromPose.bodyPos, toPose && toPose.bodyPos, alpha),
            bodyRot: lerpVec(fromPose && fromPose.bodyRot, toPose && toPose.bodyRot, alpha),
            hipRotZ: lerpScalar(fromPose && fromPose.hipRotZ || 0, toPose && toPose.hipRotZ || 0, alpha),
            leftLeg: blendLeg(fromPose && fromPose.leftLeg, toPose && toPose.leftLeg),
            rightLeg: blendLeg(fromPose && fromPose.rightLeg, toPose && toPose.rightLeg),
            arms: toPose && toPose.arms ? toPose.arms : {},
            state: toPose && toPose.state ? toPose.state : '',
            time: toPose && typeof toPose.time === 'number' ? toPose.time : 0
        };
    }

    // Studio Helpers
    getClip(name) {
        return this.clips[name];
    }

    getAllClipNames() {
        return Object.keys(this.clips);
    }
}

if (typeof window !== 'undefined') {
    window.AnimationController = AnimationController;
}
