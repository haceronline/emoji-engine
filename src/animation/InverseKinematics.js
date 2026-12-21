// src/animation/InverseKinematics.js

class InverseKinematics {
    static solve(hipPos, targetFootPos, thighLen, shinLen, aimDir) {
        let anklePos = targetFootPos.copy();
        let hip = hipPos.copy();

        let hipToAnkle = p5.Vector.sub(anklePos, hip);
        let dist = hipToAnkle.mag();

        let maxDist = thighLen + shinLen - 0.1;
        if (dist > maxDist) {
            hipToAnkle.setMag(maxDist);
            anklePos = p5.Vector.add(hip, hipToAnkle);
            dist = maxDist;
        }

        let numer = thighLen * thighLen + shinLen * shinLen - dist * dist;
        let denom = 2 * thighLen * shinLen;
        let cosKnee = numer / denom;

        cosKnee = Math.max(-1, Math.min(1, cosKnee));
        let kneeAngle = Math.acos(cosKnee);

        let midPoint = p5.Vector.lerp(hip, anklePos, 0.5);

        let dir = hipToAnkle.copy().normalize();
        let perp = aimDir.cross(dir).normalize();
        if (perp.magSq() === 0) perp = createVector(1, 0, 0);

        let numerThigh = thighLen * thighLen + dist * dist - shinLen * shinLen;
        let denomThigh = 2 * thighLen * dist;
        let cosThigh = numerThigh / denomThigh;
        cosThigh = Math.max(-1, Math.min(1, cosThigh));
        let thighAngleRel = Math.acos(cosThigh);

        let c = Math.cos(thighAngleRel);
        let s = Math.sin(thighAngleRel);

        let cp = perp.cross(dir);
        let kneeDir = p5.Vector.mult(dir, c).add(p5.Vector.mult(cp, s)).normalize();

        let kneePos = p5.Vector.add(hip, p5.Vector.mult(kneeDir, thighLen));

        return {
            hipPos: hip,
            kneePos: kneePos,
            anklePos: anklePos,
            kneeAngle: kneeAngle
        };
    }
}

// Export for module systems or global window
if (typeof window !== 'undefined') {
    window.InverseKinematics = InverseKinematics;
}
