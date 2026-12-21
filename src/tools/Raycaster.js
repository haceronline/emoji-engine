// src/tools/Raycaster.js

class Raycaster {
    constructor(camera) {
        this.camera = camera;
    }

    // Returns the closest object from the list that intersects with the mouse ray
    intersectObjects(mouseX, mouseY, objects) {
        let closest = null;
        let best = Infinity;

        for (let obj of objects) {
            // obj: { id: 'LeftKnee', pos: vector(x,y,z), radius: 10 }
            let sPos = this._toScreen(obj.pos);

            // Dist check in screen space
            let d = dist(mouseX, mouseY, sPos.x, sPos.y);

            // Use radius if provided, else default
            let r = obj.radius || 20;

            // The one nearest the cursor wins; depth only settles near ties.
            const score = d + sPos.z * 0.001;
            if (d < r && score < best) {
                best = score;
                closest = obj;
            }
        }
        return closest;
    }

    // `transform` (optional) maps a raw pose-space vector into the same world
    // space the mesh is rendered in, so hit-testing lines up with what the user
    // sees. The returned hit keeps the original pose id for editing.
    intersectJoints(mouseX, mouseY, pose, transform) {
        // Construct a list of interactable points from the pose
        let targets = [];

        // Walk the pose to find vectors
        // Helper to add
        const add = (id, vec, r = 10) => {
            if (vec) targets.push({ id: id, pos: transform ? transform(vec) : vec, radius: r });
        };

        // Body
        add('bodyPos', pose.bodyPos, 20);

        // Legs
        if (pose.leftLeg) {
            add('leftLeg.hipPos', pose.leftLeg.hipPos);
            add('leftLeg.kneePos', pose.leftLeg.kneePos);
            add('leftLeg.anklePos', pose.leftLeg.anklePos);
        }
        if (pose.rightLeg) {
            add('rightLeg.hipPos', pose.rightLeg.hipPos);
            add('rightLeg.kneePos', pose.rightLeg.kneePos);
            add('rightLeg.anklePos', pose.rightLeg.anklePos);
        }

        // Arms — positions derived by Studio._computeArmPositions. The 'arm.*'
        // ids are handled specially: shoulder/elbow drag = FK, wrist drag = IK.
        if (pose.leftArm) {
            add('arm.left.shoulder', pose.leftArm.shoulderPos, 11);
            add('arm.left.elbow', pose.leftArm.elbowPos, 11);
            add('arm.left.wrist', pose.leftArm.wristPos, 13);
        }
        if (pose.rightArm) {
            add('arm.right.shoulder', pose.rightArm.shoulderPos, 11);
            add('arm.right.elbow', pose.rightArm.elbowPos, 11);
            add('arm.right.wrist', pose.rightArm.wristPos, 13);
        }

        return this.intersectObjects(mouseX, mouseY, targets);
    }

    _toScreen(pos) {
        if (!pos) return createVector(Infinity, Infinity, Infinity);
        return projectToScreen(pos);
    }

    // Helper to get Ray Direction for Gizmo dragging (Future)
    getRay(mouseX, mouseY) {
        // ... implementation for 3D dragging
        return createVector(0, 0, 1);
    }
}

function projectToScreen(arg1, arg2, arg3) {
    if (typeof window !== 'undefined' && typeof window.screenPosition === 'function') {
        if (arg1 && typeof arg1.x === 'number') {
            return window.screenPosition(arg1.x, arg1.y, arg1.z);
        }
        return window.screenPosition(arg1, arg2, arg3);
    }
    // No projection helper available in this runtime.
    return createVector(Infinity, Infinity, Infinity);
}

if (typeof window !== 'undefined') {
    window.Raycaster = Raycaster;
    window.antigravityProjectToScreen = projectToScreen;
}
