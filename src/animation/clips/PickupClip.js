// src/animation/clips/PickupClip.js
// Recoger un objeto del suelo — one-shot de ~0.6 segundos.
//
// Se dispara al capturar un collectible. El personaje se inclina hacia
// adelante doblando las rodillas, alcanza con el brazo derecho (lo dibuja
// el Renderer cuando state === 'PICKUP') y vuelve a erguirse.
//
// La curva es un seno completo (0 → 1 → 0) sobre la duración, así la
// bajada y la subida son simétricas y suaves sin keyframes.

class PickupClip extends AnimationClip {
    constructor(config) {
        super(config);
        this.name = 'PICKUP';
        this.done = false;

        this.params = {
            duration:  0.6,   // segundos del one-shot completo
            bendAngle: 0.55,  // radianes de inclinación del torso
            dropDepth: 34,    // unidades que baja el cuerpo (rodillas dobladas)
            reachShift: 14    // desplazamiento del cuerpo hacia adelante
        };
    }

    reset() {
        super.reset();
        this.done = false;
    }

    getEditableParams() {
        return [
            { label: 'TIMING', type: 'section' },
            { label: 'Duration (seg)', type: 'number', min: 0.3, max: 1.2, step: 0.05,
              value: this.params.duration, onChange: v => this.params.duration = v },
            { label: 'BODY', type: 'section' },
            { label: 'Bend Angle (rad)', type: 'number', min: 0.2, max: 1.0, step: 0.05,
              value: this.params.bendAngle, onChange: v => this.params.bendAngle = v },
            { label: 'Drop Depth', type: 'number', min: 10, max: 70, step: 2,
              value: this.params.dropDepth, onChange: v => this.params.dropDepth = v }
        ];
    }

    evaluate(time, velocity, groundHeight) {
        const D   = this.params.duration;
        const t01 = Math.min(1, Math.max(0, time / D));
        if (t01 >= 1) this.done = true;

        // Curva de alcance: 0 → 1 → 0 (bajar y volver)
        const reach = Math.sin(t01 * Math.PI);

        const bodyY  = -(groundHeight || 0) + this.params.dropDepth * reach;
        const bendX  = this.params.bendAngle * reach;
        const shiftZ = -this.params.reachShift * reach;   // ligero avance del torso

        const leftLeg  = this._solveLeg('Left',  bodyY, groundHeight);
        const rightLeg = this._solveLeg('Right', bodyY, groundHeight);

        return {
            bodyPos: createVector(0, bodyY, shiftZ),
            bodyRot: createVector(bendX, 0, 0),
            hipRotZ: 0,
            leftLeg,
            rightLeg,
            time:  t01,
            state: 'PICKUP',
            done:  this.done
        };
    }

    _solveLeg(side, bodyY, groundHeight) {
        const sign      = side === 'Left' ? -1 : 1;
        const hipOffset = this.config.anatomy.hipWidth * sign;
        const thigh     = this.config.anatomy.thighLength;
        const shin      = this.config.anatomy.shinLength;
        const groundY   = thigh + shin - (groundHeight || 0);

        // Pies plantados; el cuerpo baja → la IK dobla las rodillas sola
        const hipPos     = createVector(hipOffset, bodyY, 0);
        const targetFoot = createVector(hipOffset, groundY, 0);
        const aimDir     = createVector(0, 0, -100);

        const ik = InverseKinematics.solve(hipPos, targetFoot, thigh, shin, aimDir);
        return {
            hipPos:   ik.hipPos,
            kneePos:  ik.kneePos,
            anklePos: ik.anklePos,
            footAngle: 0,
            toeAngle:  0
        };
    }
}

if (typeof window !== 'undefined') {
    window.PickupClip = PickupClip;
}
