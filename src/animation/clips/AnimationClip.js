// src/animation/clips/AnimationClip.js

class AnimationClip {
    constructor(config) {
        this.config = config;
        this.name = 'Base';
    }

    reset() {
        this.startTime = 0;
    }

    evaluate(time, velocity, groundHeight) {
        // Return a Pose object
        return {};
    }
}

if (typeof window !== 'undefined') {
    window.AnimationClip = AnimationClip;
}
