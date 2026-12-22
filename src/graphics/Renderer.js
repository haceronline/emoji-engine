// Renderer.js
// Handles all P5.js drawing calls (No physics logic)

function agGetRenderDetail() {
    const mode = (typeof window !== 'undefined' && window.__agRenderQuality) ? window.__agRenderQuality : 'HIGH';
    if (mode === 'LOW') return { sphereX: 12, sphereY: 10, cylX: 12, cylY: 1 };
    if (mode === 'MEDIUM') return { sphereX: 18, sphereY: 14, cylX: 18, cylY: 1 };
    return { sphereX: 28, sphereY: 20, cylX: 24, cylY: 1 };
}

class BodyPart {
    constructor(radius, color, type, height = 0, dimensions = null, anchor = 'center') {
        this.radius = radius;
        this.color = color;
        this.type = type; // 'sphere', 'cylinder'
        this.height = height;
        this.dimensions = dimensions; // for scaling spheres like chest
        this.anchor = anchor; // 'center', 'top', 'bottom'
    }

    display() {
        push();
        fill(this.color);
        noStroke();
        const q = agGetRenderDetail();

        shininess(20);
        specularMaterial(50);
        ambientMaterial(this.color);

        if (this.type === 'sphere') {
            if (this.dimensions) {
                scale(this.dimensions.x / this.dimensions.y, 1, this.dimensions.z / this.dimensions.y);
                sphere(this.dimensions.y, q.sphereX, q.sphereY);
            } else {
                sphere(this.radius, q.sphereX, q.sphereY);
            }
        } else if (this.type === 'cylinder') {
            if (this.height > 0) {
                if (this.anchor === 'top') {
                    translate(0, this.height / 2, 0);
                } else if (this.anchor === 'bottom') {
                    translate(0, -this.height / 2, 0);
                }
                cylinder(this.radius, this.height, q.cylX, q.cylY);
            }
        }
        pop();
    }
}

class Foot {
    constructor(config) {
        this.config = config;
    }

    display(toeAngle) {
        let w = this.config.anatomy.footWidth;
        let l = this.config.anatomy.footLength;
        let h = this.config.anatomy.footHeight;
        let ar = this.config.anatomy.ankleRadius;
        let color = this.config.colors.shoes || this.config.colors.limb;

        push();
        fill(color);
        noStroke();
        const q = agGetRenderDetail();

        push();
        translate(0, ar, 0);
        box(w, h, w);
        pop();

        push();
        translate(0, ar, w / 2);
        rotateZ(PI / 2);
        cylinder(h / 2, w * 0.8, q.cylX, q.cylY);
        pop();

        push();
        translate(0, ar, w / 2);
        rotateX(toeAngle);
        translate(0, 0, l / 2);
        box(w * 0.8, h, l);
        pop();

        pop();
    }
}

class LegVisual {
    constructor(config) {
        this.config = config;
        this.jointRadius = config.anatomy.jointRadius;
        this.kneeRadius = config.anatomy.kneeRadius;
        this.ankleRadius = config.anatomy.ankleRadius;

        let thighRenderLen = config.anatomy.thighLength - this.jointRadius - this.kneeRadius + 5;
        let shinRenderLen = config.anatomy.shinLength - this.kneeRadius - this.ankleRadius + 5;

        this.thigh = new BodyPart(config.anatomy.limbRadius, config.colors.limb, 'cylinder', thighRenderLen, null, 'center');
        this.shin = new BodyPart(config.anatomy.shinRadius, config.colors.limb, 'cylinder', shinRenderLen, null, 'center');

        this.hipJoint = new BodyPart(this.jointRadius, config.colors.limb, 'sphere');
        this.kneeJoint = new BodyPart(this.kneeRadius, config.colors.limb, 'sphere');
        this.ankleJoint = new BodyPart(this.ankleRadius, config.colors.limb, 'sphere');

        this.foot = new Foot(config);
    }

    draw(legState) {
        let { hipPos, kneePos, anklePos, footAngle, toeAngle } = legState;

        // Draw Hip Joint
        push();
        translate(hipPos.x, hipPos.y, hipPos.z);
        this.hipJoint.display();
        pop();

        // Draw Thigh
        push();
        translate(hipPos.x, hipPos.y, hipPos.z);
        const thighDx = (kneePos.x - hipPos.x);
        const thighDy = (kneePos.y - hipPos.y);
        const thighDz = (kneePos.z - hipPos.z);
        translate(thighDx * 0.5, thighDy * 0.5, thighDz * 0.5);

        let thighAngleX = atan2(thighDz, thighDy);
        let thighAngleZ = atan2(thighDx, sqrt(thighDy * thighDy + thighDz * thighDz));
        rotateX(thighAngleX);
        rotateZ(-thighAngleZ);
        this.thigh.display();
        pop();

        // Draw Knee
        push();
        translate(kneePos.x, kneePos.y, kneePos.z);
        this.kneeJoint.display();
        pop();

        // Draw Shin
        push();
        translate(kneePos.x, kneePos.y, kneePos.z);
        const shinDx = (anklePos.x - kneePos.x);
        const shinDy = (anklePos.y - kneePos.y);
        const shinDz = (anklePos.z - kneePos.z);
        translate(shinDx * 0.5, shinDy * 0.5, shinDz * 0.5);

        let shinAngleX = atan2(shinDz, shinDy);
        let shinAngleZ = atan2(shinDx, sqrt(shinDy * shinDy + shinDz * shinDz));
        rotateX(shinAngleX);
        rotateZ(-shinAngleZ);
        this.shin.display();
        pop();

        // Draw Foot
        push();
        translate(anklePos.x, anklePos.y, anklePos.z);
        this.ankleJoint.display();
        rotateX(footAngle + shinAngleX);
        this.foot.display(toeAngle);
        pop();
    }
}

class CharacterRenderer {
    constructor(config) {
        this.config = config;

        this.parts = {
            body: new BodyPart(config.anatomy.bodyRadius, config.colors.body, 'sphere'),
            // Belly changed to Sphere per user request
            belly: new BodyPart(config.anatomy.bellyRadius, config.colors.belly, 'sphere'),
            chest: new BodyPart(config.anatomy.chestHeight, config.colors.chest, 'sphere', null, { x: config.anatomy.chestWidth, y: config.anatomy.chestHeight, z: config.anatomy.chestDepth }),
            shoulder: new BodyPart(config.anatomy.shoulderRadius, config.colors.shoulder, 'sphere'),
            neck: new BodyPart(config.anatomy.neckRadius, config.colors.neck, 'cylinder', config.anatomy.neckHeight, null, 'bottom'),
            head: new BodyPart(config.anatomy.headRadius, config.colors.head, 'sphere')
        };

        this.leftLegVisual = new LegVisual(config);
        this.rightLegVisual = new LegVisual(config);
    }

    get skin() {
        let skin = this.config.meta.skin;
        // MOVE poses a person, whoever you are in the games (in CABALLO MODE, the horse).
        if (skin === 'quadruped') { if (typeof Quadruped !== 'undefined' && (AGEdition.on || document.documentElement.dataset.page !== 'move')) return skin; skin = this.config.meta.biped; }
        return skin === 'mannequin' && typeof Mannequin !== 'undefined' && typeof AGShapes !== 'undefined' ? 'mannequin' : 'classic';
    }

    /**
     * extra: what the game knows and a clip does not (see Character).
     *   act: a move of the mannequin to play instead of the clip
     *   crouch: 0-1   onFeet: the game moves the character up and down itself
     */
    display(physicsState, extra = {}) {
        const skin = this.skin;
        if (skin === 'quadruped') { this._displayAnimal(physicsState, extra); return; }
        if (skin === 'mannequin') { this._displayMannequin(physicsState, extra); return; }
        const crouch = extra.crouch || 0;
        push();
        if (crouch) scale(1 + crouch * 0.12, 1 - crouch * 0.42, 1 + crouch * 0.12);
        if (extra.onFeet) translate(0, this._lift(physicsState) * 0.4, 0);
        this._displayClassic(physicsState);
        pop();
    }

    // How far a clip raises both feet off its own floor.
    _lift(pose) {
        const a = this.config.anatomy, floor = a.thighLength + a.shinLength;
        const low = Math.max(pose.leftLeg.anklePos.y, pose.rightLeg.anklePos.y);
        return Math.max(0, floor - low - 4);
    }

    _displayAnimal(pose, extra) {
        const { kind, coat } = Quadruped.mine(this.config), act = extra.act || (extra.crouch > 0.5 ? 'lie' : Mannequin.TWINS[pose.state]) || 'dance';
        const step = extra.step !== undefined ? extra.step : (pose.time || 0) / TWO_PI, t = millis() / 1000;
        // A move of your own: the horse does it its way.
        const own = AGEdition.on && !extra.act && (!Mannequin.TWINS[pose.state] || pose.spine || (pose.arms && pose.arms.left)) ? Quadruped.fromJoints(this._joints(pose, extra)) : null;
        push();
        if (!own && act === 'jump' && !extra.onFeet) translate(0, -60 * Math.max(0, sin(t * 3.4)), 0);
        scale(OrbitCamera.characterRenderHeight(this.config) / 160);
        Quadruped.draw(kind, act, t, step, { coat, face: this.config.face, hat: this.config.accessories, build: this.config.meta.build, chain: AGEdition.on, pose: own, memo: this._memo || (this._memo = {}) });
        pop();
    }

    // The joints of a person for a pose of the animator.
    _joints(pose, extra = {}) {
        const a = this.config.anatomy;
        return Mannequin.fromPose({ ...pose, lift: extra.onFeet ? 0 : this._lift(pose) * 78 / (a.thighLength + a.shinLength) }, (side) => this.stateArm(side, pose.time || 0, pose.state));
    }

    _displayMannequin(pose, extra) {
        const now = millis() / 1000, M = Mannequin;
        const act = extra.act || M.TWINS[pose.state];
        const step = extra.step !== undefined ? extra.step : (pose.time || 0) / TWO_PI;
        let j;
        if (act && !(pose.spine || (pose.arms && pose.arms.left))) {
            j = M.pose(act, extra.act ? now : (pose.state === 'JUMP' ? pose.time / 3.4 : now), step);
            if (extra.crouch) {
                const walking = act === 'walk' || act === 'run' || act === 'sneak';
                j = M.blend(j, M.pose(walking ? 'sneak' : 'crouch', now, step), extra.crouch);
            }
            if (extra.onFeet && act !== 'slide' && act !== 'lie') M.ground(j, 0);
        } else {
            j = this._joints(pose, extra);
        }
        // Changing move: melt into it for a moment instead of jumping there.
        const name = act || pose.state;
        if (name !== this._shown) { this._from = this._last; this._shown = name; this._since = now; }
        const k = (now - this._since) / 0.16;
        if (this._from && k < 1) j = M.blend(this._from, j, k * k * (3 - 2 * k));
        this._last = j;
        push();
        scale(OrbitCamera.characterRenderHeight(this.config) / 160);
        M.draw(j, AGLook.style(this.config));
        pop();
    }

    _displayClassic(physicsState) {
        let { bodyPos, bodyRot, hipRotZ, leftLeg, rightLeg, time, state, waveArm, arms, head, spine } = physicsState;

        push();
        // Global Scale: Fit to Grid (Height ~72 units)
        scale(0.4);

        // Global Offset: derive from anatomy to keep feet grounded across scale/body edits.
        let legLen = (this.config.anatomy.thighLength || 0)
            + (this.config.anatomy.shinLength || 0)
            + (this.config.anatomy.ankleRadius || 0)
            + ((this.config.anatomy.footHeight || 0) * 0.5)
            - 6;
        translate(0, -legLen, 0);

        // --- Draw Legs (Offset Only, Independent of Body Lean) ---
        this.leftLegVisual.draw(leftLeg);
        this.rightLegVisual.draw(rightLeg);

        // --- Draw Body (Includes Lean/Twist) ---
        push();
        rotateY(bodyRot.y);
        rotateX(bodyRot.x); // Lean Forward

        // Torso Translation (Bobbing)
        push();
        translate(bodyPos.x, bodyPos.y, bodyPos.z);

        // Hip Internal Rotation (Sway)
        if (state === 'WAVE') {
            let waveSway = 0.05 * sin(time * 2);
            rotateZ(hipRotZ + waveSway);
        } else {
            rotateZ(hipRotZ);
        }

        // 1. Body (Hip / Pelvis)
        this.parts.body.display();

        // Pose-driven spine rotation (keyframe/FK): bends the whole upper body
        // (belly → chest → neck → head → arms) around the hip pivot, without
        // moving pelvis or legs. Completes the rig — the channel existed in the
        // pose but was never consumed here.
        const hasSpine = spine && ((spine.x || 0) !== 0 || (spine.y || 0) !== 0 || (spine.z || 0) !== 0);
        push();
        if (hasSpine) {
            rotateY(spine.y || 0);
            rotateX(spine.x || 0);
            rotateZ(spine.z || 0);
        }

        let bH = this.config.anatomy.bellyHeight;
        let cH = this.config.anatomy.chestHeight;
        let nH = this.config.anatomy.neckHeight;
        let headR = this.config.anatomy.headRadius;

        // 2. Belly 
        push();
        translate(0, -bH * 0.5, 0);
        this.parts.belly.display();
        pop();

        // 3. Chest (Raised)
        let chestLift = 25;
        let chestY = -bH - chestLift; // Absolute Y relative to Hip

        push();
        translate(0, chestY, 0);
        this.parts.chest.display();
        pop();

        // 4. Neck
        let neckY = chestY - (cH / 2);
        push();
        translate(0, neckY, 0);
        this.parts.neck.display();
        pop();

        // 5. Head
        let headY = neckY - nH - headR + 10;
        push();
        translate(0, headY, 0);

        // Pose-driven head rotation (keyframe/FK). Falls back to the subtle
        // idle sway only when no explicit head data is supplied.
        if (head) {
            rotateX(head.x || 0);
            rotateY(head.y || 0);
            rotateZ(head.z || 0);
        } else if (state === 'IDLE') {
            let headSway = 0.05 * sin(time * 0.8);
            rotateZ(headSway);
            rotateX(headSway * 0.5);
        }

        const r = this.parts.head.radius;
        this.parts.head.display();
        if (typeof AGLook !== 'undefined') {
            AGLook.face(this.config.face, [r, r, r]);
            AGLook.hat(this.config.accessories, [r, r, r]);
        }
        pop();

        // --- Arms ---
        push();
        translate(0, chestY, 0);
        this.displayArm('Left', time, state, arms && arms.left);
        this.displayArm('Right', time, state, arms && arms.right);
        pop();

        pop(); // End Spine
        pop(); // End HipZ
        pop(); // End Body Rot

        pop(); // End Global
    }

    // Compute the procedural arm pose for a given gameplay state, as the rig
    // rotation channels: { z: abduction, x: pitch, bend, zbend }. This is the
    // single source of truth for state-driven arms — used by displayArm's
    // fallback AND by the MOVE "bake procedural → keyframe" feature so a baked
    // clip reproduces the arms exactly.
    stateArm(side, time, state) {
        const isLeft = (side === 'Left' || side === 'left');
        const swingPhase = isLeft ? (time + PI) % TWO_PI : time % TWO_PI;

        let armAngle = 0;
        let armOut = 0;
        let forearmBend = PI / 6;
        let armRotZ = 0;
        let useZBend = false;

        if (state === 'RUN') {
            armAngle = (this.config.animation.armSwingAngle * 2.5) * cos(swingPhase);
            forearmBend = PI / 2.5;
        } else if (state === 'WALK') {
            armAngle = this.config.animation.armSwingAngle * cos(swingPhase);
        } else if (state === 'IDLE') {
            armAngle = 0.1 * sin(time + (isLeft ? 0 : PI));
        } else if (state === 'JUMP') {
            let jumpPhase = time % TWO_PI;
            let jumpCycle = sin(jumpPhase);
            if (jumpCycle > 0) {
                armAngle = -1.0 * pow(sin(jumpPhase), 0.5);
            } else {
                armAngle = 0.5 * abs(jumpCycle);
            }
            armOut = 0.2;
        } else if (state === 'WAVE') {
            if (!isLeft) {
                armAngle = 0;
                let waveSpeed = time * 8;
                armRotZ = -PI / 2 - (PI / 6);
                useZBend = true;
                forearmBend = (-PI / 3) + (0.5 * sin(waveSpeed));
            } else {
                armAngle = 0.05 * sin(time);
            }
        } else if (state === 'CELEBRATE') {
            useZBend = true;
            let bounce = 0.2 * sin(time * TWO_PI * 4);
            armRotZ = (isLeft ? 1 : -1) * (PI / 2 + PI / 5 + bounce);
            forearmBend = (isLeft ? 1 : -1) * (PI / 5);
        } else if (state === 'PICKUP') {
            let reach = sin(constrain(time, 0, 1) * PI);
            if (!isLeft) {
                armAngle = -1.15 * reach;
                forearmBend = 0.15;
            } else {
                armAngle = 0.45 * reach;
            }
        } else if (state === 'DANCE') {
            useZBend = true;
            let beat = time * 6;
            armRotZ = (isLeft ? 1 : -1) * (PI / 3 + 0.35 * sin(beat * 0.5 + (isLeft ? 0 : PI)));
            forearmBend = (isLeft ? 1 : -1) * (PI / 3 + 0.3 * cos(beat));
        }

        let baseZ = isLeft ? PI / 6 : -PI / 6;
        if ((state === 'WAVE' && !isLeft) || state === 'CELEBRATE' || state === 'DANCE') {
            baseZ = armRotZ;
        } else {
            baseZ += isLeft ? armOut : -armOut;
        }

        return { z: baseZ, x: -armAngle, bend: forearmBend, zbend: useZBend };
    }

    // Draw one arm as an FK chain (shoulder rotation → upper arm → elbow bend
    // → forearm → hand). The arm pose can come from two sources:
    //   • armData present  → pose-driven (keyframe/FK): explicit shoulder
    //     rotation {x:pitch, y:twist, z:abduction} + elbow bend.
    //   • armData absent    → legacy state-driven switch (gameplay clips). This
    //     path is byte-for-byte the previous behaviour so the 8 games are
    //     visually unchanged.
    displayArm(side, time, state, armData) {
        let isLeft = side === 'Left';
        let swingPhase = isLeft ? (time + PI) % TWO_PI : time % TWO_PI;

        // Fix: Shoulders strictly at chest sides per user request
        let shoulderX = this.config.anatomy.chestWidth;
        let currentShoulderX = isLeft ? -shoulderX : shoulderX;

        push();
        translate(currentShoulderX, 0, 0);
        this.parts.shoulder.display();

        push();
        fill(this.config.colors.limb);
        noStroke();
        const q = agGetRenderDetail();

        // Unified arm locals, resolved from either pose data or state.
        //   finalZ     → rotateZ (shoulder abduction, arm raised to the side)
        //   finalY     → rotateY (shoulder twist; 0 on the legacy path)
        //   finalPitch → rotateX (shoulder forward/back swing)
        //   finalBend  → elbow bend; finalZBend chooses its axis
        let finalZ, finalY = 0, finalPitch, finalBend, finalZBend;

        if (armData) {
            // ── Pose-driven (FK / keyframe) ──────────────────────────────
            const sh = armData.shoulder || {};
            const defZ = isLeft ? PI / 6 : -PI / 6;
            finalZ     = (typeof sh.z === 'number') ? sh.z : defZ;
            finalY     = (typeof sh.y === 'number') ? sh.y : 0;
            finalPitch = (typeof sh.x === 'number') ? sh.x : 0;
            finalBend  = (typeof armData.bend === 'number') ? armData.bend : (PI / 6);
            finalZBend = !!armData.zbend;
        } else {
            // ── State-driven (legacy). Single source of truth shared with the
            //    MOVE "bake procedural → keyframe" feature. ────────────────
            const sa = this.stateArm(side, time, state);
            finalZ = sa.z;
            finalPitch = sa.x;
            finalBend = sa.bend;
            finalZBend = sa.zbend;
        }

        rotateZ(finalZ);
        if (finalY) rotateY(finalY);
        rotateX(finalPitch);

        translate(0, 30, 0);
        cylinder(this.config.anatomy.limbRadius * 1.5, 60, q.cylX, q.cylY);
        translate(0, 30, 0);
        sphere(this.config.anatomy.jointRadius, q.sphereX, q.sphereY);

        if (finalZBend) {
            rotateZ(finalBend);
        } else {
            rotateX(finalBend);
        }

        translate(0, 30, 0);
        cylinder(this.config.anatomy.limbRadius * 1.2, 60, q.cylX, q.cylY);
        translate(0, 30, 0);
        sphere(this.config.anatomy.jointRadius * 0.8, q.sphereX, q.sphereY);

        translate(0, 15, 0);
        // Hand
        push();
        let s = map(this.config.meta.build, 0, 1, 0.8, 1.5);
        scale(s);
        box(20, 15, 10);
        pop();

        pop();
        pop();
    }
}

if (typeof window !== 'undefined') {
    window.Renderer = CharacterRenderer;
}
