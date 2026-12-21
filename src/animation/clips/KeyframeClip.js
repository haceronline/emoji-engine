// src/animation/clips/KeyframeClip.js

class KeyframeClip extends AnimationClip {
    constructor(config, data = null) {
        super(config);
        this.name = data ? data.name : 'Untitled';
        this.duration = data ? data.duration : 1.0;
        this.loop = data ? data.loop : true;

        // Tracks: { "propertyName": [ { t: 0, v: value }, ... ] }
        this.tracks = data ? data.tracks : {};
        this._pathCache = {};
        this._cursorCache = {};
        this._poseCache = this._createPoseCache();
    }

    // Evaluate the clip at a specific time
    evaluate(time, velocity, groundHeight, rotationY) {
        const safeDuration = Math.max(0.001, Number(this.duration) || 0.001);
        let t = time;
        if (this.loop) {
            t = ((time % safeDuration) + safeDuration) % safeDuration;
        } else {
            t = Math.min(Math.max(time, 0), safeDuration);
        }

        // Base Pose (Default T-Poseish)
        let pose = this._poseCache;
        this._resetPoseCache(pose);

        // Apply Tracks
        // Properties map to dot notation strings, e.g., "bodyPos.y", "leftLeg.footAngle"
        for (let prop in this.tracks) {
            let value = this._evaluateTrack(prop, this.tracks[prop], t);
            this._applyValueToPose(pose, prop, value);
        }

        // Re-construct IK if needed? 
        // For now, we assume the specific tracks drive the IK targets (hipPos, anklePos) directly.
        // And the System solves specific joints if they are missing? 
        // Or better: The clip drives the *Targets*, and we run IK here?

        // Use AnimationController's philosophy: The clip returns the *Resulting Pose*.
        // But for IK, we usually animate the *Effector*.
        // Let's assume the tracks drive the Effector (anklePos), and we solve IK here?
        // Or we just animate the resulting joint positions directly if we want full FK?
        // Let's trust the tracks for now. If tracks move 'leftLeg.anklePos', that's where it goes.
        // We might need to run IK to fill in the Knee if it's not animated?
        // For simplicity Phase 1: We assume tracks act as overrides. 
        // If knee is not tracked, we might need a separate solver pass. 
        // Let's ensure we solve Leg IK if only Ankle is moved?
        // Implementing simple IK solver hook if needed.

        // For this MVP, let's assume we animate the fully solved joints OR we add a helper to solve.
        this._solveMissingLegJoints(pose, 'leftLeg');
        this._solveMissingLegJoints(pose, 'rightLeg');

        pose.state = this.name;
        pose.time = t;

        return pose;
    }

    _evaluateTrack(trackName, keyframes, time) {
        if (!keyframes || keyframes.length === 0) return 0;
        if (keyframes.length === 1) return this._keyValue(keyframes[0]);
        const duration = Math.max(0.001, Number(this.duration) || 0.001);

        // Cursor cache avoids rescanning from frame 0 on monotonic playback.
        let idx = this._cursorCache[trackName] || 0;
        if (idx >= keyframes.length - 1 || this._keyTime(keyframes[idx]) > time) idx = 0;
        while (idx < keyframes.length - 1 && this._keyTime(keyframes[idx + 1]) < time) {
            idx += 1;
        }
        this._cursorCache[trackName] = idx;

        const n = keyframes.length;
        const lastSeg = (idx === n - 1);
        let k1 = keyframes[idx];
        let k2;

        // Loop-aware: the segment after the last key wraps back to the first.
        if (lastSeg) {
            if (this.loop) k2 = { t: this._keyTime(keyframes[0]) + duration, v: this._keyValue(keyframes[0]) };
            else return this._keyValue(k1);
        } else {
            k2 = keyframes[idx + 1];
        }

        let t1 = this._keyTime(k1);
        let t2 = this._keyTime(k2);
        if (this.loop && t2 < t1) t2 += duration;
        if (t1 === t2) return this._keyValue(k1);

        let alpha = Math.max(0, Math.min(1, (time - t1) / (t2 - t1)));

        // Interpolation mode lives on the OUTGOING key (k1). Missing → 'spline'
        // (Catmull-Rom) for smooth, lifelike motion by default.
        const ease = this._keyEase(k1);
        if (ease === 'step') return this._keyValue(k1);

        if (ease === 'spline') {
            // Catmull-Rom needs the two neighbouring keys for tangents.
            const p0 = this._neighborValue(keyframes, idx - 1);
            const p3 = this._neighborValue(keyframes, lastSeg ? 1 : idx + 2);
            return this._catmull(p0, this._keyValue(k1), this._keyValue(k2), p3, alpha);
        }

        // Discrete easing curves remap alpha, then straight lerp.
        return this._lerpDecorators(this._keyValue(k1), this._keyValue(k2), this._applyEase(ease, alpha));
    }

    // Interpolation mode of a key's outgoing segment.
    _keyEase(k) {
        return (k && typeof k.ease === 'string') ? k.ease : 'spline';
    }

    // Neighbour key value for spline tangents — clamps at ends (non-loop) or
    // wraps (loop) so endpoints stay well-behaved.
    _neighborValue(keyframes, i) {
        const n = keyframes.length;
        if (this.loop) i = ((i % n) + n) % n;
        else i = Math.max(0, Math.min(n - 1, i));
        return this._keyValue(keyframes[i]);
    }

    // Remap [0,1] alpha for the discrete easing modes.
    _applyEase(mode, a) {
        switch (mode) {
            case 'linear':  return a;
            case 'easeIn':  return a * a * a;                         // slow start
            case 'easeOut': return 1 - Math.pow(1 - a, 3);            // slow end
            case 'ease':
            case 'easeInOut': return a < 0.5 ? 4 * a * a * a : 1 - Math.pow(-2 * a + 2, 3) / 2;
            default: return a;
        }
    }

    // Catmull-Rom spline value at t∈[0,1] for the p1→p2 segment. Handles scalar
    // and vector tracks; the smooth tangents are what give motion its "life"
    // (and a touch of natural overshoot = punch).
    _catmull(p0, p1, p2, p3, t) {
        const sc = (a, b, c, d) => {
            const t2 = t * t, t3 = t2 * t;
            return 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        };
        if (typeof p1 === 'number') {
            return sc(this._num(p0), p1, p2, this._num(p3));
        }
        if (p1 && typeof p1.x === 'number') {
            return createVector(
                sc(p0.x, p1.x, p2.x, p3.x),
                sc(p0.y, p1.y, p2.y, p3.y),
                sc(p0.z, p1.z, p2.z, p3.z)
            );
        }
        return p1;
    }

    _num(v) { return (typeof v === 'number') ? v : 0; }

    _keyTime(keyframe) {
        if (typeof keyframe.t === 'number') return keyframe.t;
        if (typeof keyframe.time === 'number') return keyframe.time;
        return 0;
    }

    _keyValue(keyframe) {
        if (Object.prototype.hasOwnProperty.call(keyframe, 'v')) return keyframe.v;
        if (Object.prototype.hasOwnProperty.call(keyframe, 'value')) return keyframe.value;
        return 0;
    }

    _lerpDecorators(v1, v2, alpha) {
        // Handle Vector (p5.Vector or object) vs Scalar
        if (typeof v1 === 'number') {
            return k1_v_scalar(v1, v2, alpha);
        } else if (v1 && typeof v1.x === 'number') {
            // p5.Vector-like
            return createVector(
                k1_v_scalar(v1.x, v2.x, alpha),
                k1_v_scalar(v1.y, v2.y, alpha),
                k1_v_scalar(v1.z, v2.z, alpha)
            );
        }
        return v1; // Fallback
    }

    _applyValueToPose(pose, path, value) {
        let parts = this._pathCache[path];
        if (!parts) {
            parts = path.split('.');
            this._pathCache[path] = parts;
        }
        let target = pose;
        for (let i = 0; i < parts.length - 1; i++) {
            if (!target[parts[i]]) target[parts[i]] = {};
            target = target[parts[i]];
        }
        const leaf = parts[parts.length - 1];
        const existing = target[leaf];
        // Copy vector components INTO the pose's own vector rather than adopting
        // the value's reference. Critical: a single-keyframe track returns the
        // stored vector by reference; adopting it would let the next frame's
        // _resetPoseCache().set() mutate — and corrupt — the keyframe itself.
        if (existing && typeof existing.set === 'function' && value && typeof value.x === 'number') {
            existing.set(value.x, value.y, value.z);
        } else {
            target[leaf] = value;
        }
    }

    _solveMissingLegJoints(pose, legName) {
        // If we have hip and ankle but no knee, solve IK.
        // Or if we have targets.
        // Let's rely on the existence of InverseKinematics helper globally.
        let leg = pose[legName];
        if (leg.hipPos && leg.anklePos && (!leg.kneePos || leg.kneePos.magSq() === 0)) {
            // Need to solve. Default aim dir?
            let aimDir = createVector(0, 0, 100); // Forward for knees
            let ik = InverseKinematics.solve(leg.hipPos, leg.anklePos, this.config.anatomy.thighLength, this.config.anatomy.shinLength, aimDir);
            leg.kneePos = ik.kneePos;
        }
    }

    _createPoseCache() {
        // Neutral arm pose mirrors the renderer's relaxed default so a keyframe
        // clip with no arm tracks still shows arms hanging naturally at the
        // sides. shoulder = {x:pitch, y:twist, z:abduction}; bend = elbow.
        const NEUTRAL_ABD = Math.PI / 6;
        const NEUTRAL_BEND = Math.PI / 6;
        return {
            bodyPos: createVector(0, 0, 0),
            bodyRot: createVector(0, 0, 0),
            hipRotZ: 0,
            leftLeg: {
                hipPos: createVector(-this.config.anatomy.hipWidth, 0, 0),
                kneePos: createVector(0, 0, 0),
                anklePos: createVector(0, 0, 0),
                footAngle: 0,
                toeAngle: 0
            },
            rightLeg: {
                hipPos: createVector(this.config.anatomy.hipWidth, 0, 0),
                kneePos: createVector(0, 0, 0),
                anklePos: createVector(0, 0, 0),
                footAngle: 0,
                toeAngle: 0
            },
            // Full-body rig: arms are now pose-driven (FK). Spine/head rotations
            // are optional overrides the renderer applies when present.
            arms: {
                left:  { shoulder: createVector(0, 0,  NEUTRAL_ABD), bend: NEUTRAL_BEND, zbend: false },
                right: { shoulder: createVector(0, 0, -NEUTRAL_ABD), bend: NEUTRAL_BEND, zbend: false }
            },
            spine: createVector(0, 0, 0),
            head:  createVector(0, 0, 0)
        };
    }

    _resetPoseCache(pose) {
        pose.bodyPos.set(0, 0, 0);
        pose.bodyRot.set(0, 0, 0);
        pose.hipRotZ = 0;
        pose.leftLeg.hipPos.set(-this.config.anatomy.hipWidth, 0, 0);
        pose.leftLeg.kneePos.set(0, 0, 0);
        pose.leftLeg.anklePos.set(0, 0, 0);
        pose.leftLeg.footAngle = 0;
        pose.leftLeg.toeAngle = 0;
        pose.rightLeg.hipPos.set(this.config.anatomy.hipWidth, 0, 0);
        pose.rightLeg.kneePos.set(0, 0, 0);
        pose.rightLeg.anklePos.set(0, 0, 0);
        pose.rightLeg.footAngle = 0;
        pose.rightLeg.toeAngle = 0;
        // Reset arms / spine / head to neutral each frame before tracks apply.
        const NEUTRAL_ABD = Math.PI / 6;
        const NEUTRAL_BEND = Math.PI / 6;
        if (pose.arms && pose.arms.left && pose.arms.right) {
            pose.arms.left.shoulder.set(0, 0, NEUTRAL_ABD);
            pose.arms.left.bend = NEUTRAL_BEND;
            pose.arms.left.zbend = false;
            pose.arms.right.shoulder.set(0, 0, -NEUTRAL_ABD);
            pose.arms.right.bend = NEUTRAL_BEND;
            pose.arms.right.zbend = false;
        }
        if (pose.spine) pose.spine.set(0, 0, 0);
        if (pose.head) pose.head.set(0, 0, 0);
        pose.state = '';
        pose.time = 0;
    }

    // --- Editor Methods ---

    addKeyframe(trackName, time, value) {
        if (!this.tracks[trackName]) this.tracks[trackName] = [];
        let track = this.tracks[trackName];

        // Store an independent copy of vectors so later mutation of the caller's
        // vector (or the pose) can't corrupt the keyframe.
        const stored = (value && typeof value.x === 'number' && typeof value.copy === 'function')
            ? value.copy() : value;

        // Remove existing key at roughly same time?
        let existingIdx = track.findIndex(k => Math.abs(this._keyTime(k) - time) < 0.01);
        if (existingIdx !== -1) {
            if (Object.prototype.hasOwnProperty.call(track[existingIdx], 'v')) {
                track[existingIdx].v = stored;
            } else {
                track[existingIdx].value = stored;
            }
        } else {
            track.push({ t: time, v: stored });
            track.sort((a, b) => this._keyTime(a) - this._keyTime(b));
        }
    }

    getTrack(trackName) {
        return this.tracks[trackName];
    }

    // Return the key on a track at (approximately) the given time, or null.
    getKeyframeAt(trackName, time) {
        const track = this.tracks[trackName];
        if (!track) return null;
        return track.find(k => Math.abs(this._keyTime(k) - time) < 0.02) || null;
    }

    // Set the interpolation mode of the key at a time (its outgoing segment).
    setKeyframeEase(trackName, time, ease) {
        const k = this.getKeyframeAt(trackName, time);
        if (!k) return false;
        k.ease = ease;
        return true;
    }

    // Remove the key at a time on a track. Returns true if one was removed.
    removeKeyframe(trackName, time) {
        const track = this.tracks[trackName];
        if (!track) return false;
        const i = track.findIndex(k => Math.abs(this._keyTime(k) - time) < 0.02);
        if (i === -1) return false;
        track.splice(i, 1);
        if (track.length === 0) delete this.tracks[trackName];
        return true;
    }

    // Move every key at `from` to `to` across all tracks (dopesheet drag).
    moveKeyframesAtTime(from, to) {
        let moved = 0;
        for (const name in this.tracks) {
            const track = this.tracks[name];
            if (!Array.isArray(track)) continue;
            track.forEach((k) => {
                if (Math.abs(this._keyTime(k) - from) < 0.02) {
                    if (Object.prototype.hasOwnProperty.call(k, 't')) k.t = to; else k.time = to;
                    moved++;
                }
            });
            track.sort((a, b) => this._keyTime(a) - this._keyTime(b));
            delete this._cursorCache[name];
        }
        return moved;
    }

    // Delete every key at `time` across all tracks (dopesheet delete).
    removeKeyframesAtTime(time) {
        let removed = 0;
        for (const name in Object.assign({}, this.tracks)) {
            const track = this.tracks[name];
            if (!Array.isArray(track)) continue;
            const before = track.length;
            const kept = track.filter((k) => Math.abs(this._keyTime(k) - time) >= 0.02);
            removed += before - kept.length;
            if (kept.length === 0) delete this.tracks[name];
            else this.tracks[name] = kept;
            delete this._cursorCache[name];
        }
        return removed;
    }

    // All distinct keyframe times across every track (sorted) — for the dopesheet.
    allKeyTimes() {
        const set = new Set();
        for (const name in this.tracks) {
            const t = this.tracks[name];
            if (Array.isArray(t)) t.forEach(k => set.add(+this._keyTime(k).toFixed(4)));
        }
        return Array.from(set).sort((a, b) => a - b);
    }

    toJSON() {
        // Clean export
        return {
            name: this.name,
            duration: this.duration,
            loop: this.loop,
            tracks: this.tracks
        };
    }
}

// Optimization for lerp
function k1_v_scalar(start, end, amt) {
    return start + (end - start) * amt;
}

if (typeof window !== 'undefined') {
    window.KeyframeClip = KeyframeClip;
}
