// src/animation/clips/CelebrateClip.js
// Celebración de victoria — one-shot de ~1.5 segundos.
//
// Se dispara al completar un objetivo. El personaje hace una pequeña
// anticipación (crouch), salta dos veces con los brazos al cielo y
// se asienta de vuelta en idle.
//
// Fases:
//   0    → 0.12 : anticipación — crouch rápido
//   0.12 → 0.85 : dos hops con brazos arriba (el Renderer dibuja los
//                 brazos en V cuando state === 'CELEBRATE')
//   0.85 → 1.0  : settle — vuelve a neutro, done=true al final
//
// El juego detecta done=true (o expira su timer) y vuelve a locomoción.

class CelebrateClip extends AnimationClip {
    constructor(config) {
        super(config);
        this.name = 'CELEBRATE';
        this.done = false;

        this.params = {
            duration:    1.5,   // segundos del one-shot completo
            hopHeight:   26,    // unidades de elevación en cada hop
            hopCount:    2,     // saltos dentro de la fase de hops
            crouchDepth: 18,    // unidades de anticipación hacia abajo
            bodySway:    0.12,  // roll lateral por hop (radianes)
            headBob:     0.1
        };
    }

    reset() {
        super.reset();
        this.done = false;
    }

    getEditableParams() {
        return [
            { label: 'TIMING', type: 'section' },
            { label: 'Duration (seg)', type: 'number', min: 0.8, max: 3.0, step: 0.1,
              value: this.params.duration, onChange: v => this.params.duration = v },
            { label: 'BODY', type: 'section' },
            { label: 'Hop Height', type: 'number', min: 0, max: 60, step: 2,
              value: this.params.hopHeight, onChange: v => this.params.hopHeight = v },
            { label: 'Hop Count', type: 'number', min: 1, max: 4, step: 1,
              value: this.params.hopCount, onChange: v => this.params.hopCount = v },
            { label: 'Crouch Depth', type: 'number', min: 0, max: 40, step: 2,
              value: this.params.crouchDepth, onChange: v => this.params.crouchDepth = v },
            { label: 'Body Sway', type: 'number', min: 0, max: 0.4, step: 0.02,
              value: this.params.bodySway, onChange: v => this.params.bodySway = v }
        ];
    }

    evaluate(time, velocity, groundHeight) {
        const D   = this.params.duration;
        const t01 = Math.min(1, Math.max(0, time / D));
        if (t01 >= 1) this.done = true;

        const ANTICIPATION = 0.12;
        const SETTLE       = 0.85;

        let bodyY = -(groundHeight || 0);
        let sway  = 0;
        let liftL = 0;   // elevación del pie izquierdo (hops)
        let liftR = 0;

        if (t01 < ANTICIPATION) {
            // Crouch de anticipación (ease-in)
            const p = t01 / ANTICIPATION;
            bodyY += this.params.crouchDepth * p * p;
        } else if (t01 < SETTLE) {
            // Hops: |sin| produce arcos limpios; los pies acompañan parte del arco
            const p   = (t01 - ANTICIPATION) / (SETTLE - ANTICIPATION);
            const arc = Math.abs(Math.sin(p * Math.PI * this.params.hopCount));
            bodyY -= this.params.hopHeight * arc;
            sway   = this.params.bodySway * Math.sin(p * Math.PI * this.params.hopCount * 2);
            liftL  = arc * this.params.hopHeight * 0.55;
            liftR  = arc * this.params.hopHeight * 0.55;
        } else {
            // Settle suave de vuelta a neutro
            const p = (t01 - SETTLE) / (1 - SETTLE);
            bodyY += this.params.crouchDepth * 0.3 * Math.sin(p * Math.PI);
        }

        const leftLeg  = this._solveLeg('Left',  bodyY, liftL, groundHeight);
        const rightLeg = this._solveLeg('Right', bodyY, liftR, groundHeight);

        return {
            bodyPos: createVector(0, bodyY, 0),
            bodyRot: createVector(-0.08, 0, sway),  // pecho ligeramente arriba
            hipRotZ: sway * 0.5,
            leftLeg,
            rightLeg,
            time:  t01,
            state: 'CELEBRATE',
            done:  this.done
        };
    }

    _solveLeg(side, bodyY, footLift, groundHeight) {
        const sign      = side === 'Left' ? -1 : 1;
        const hipOffset = this.config.anatomy.hipWidth * sign;
        const thigh     = this.config.anatomy.thighLength;
        const shin      = this.config.anatomy.shinLength;
        const groundY   = thigh + shin - (groundHeight || 0);

        const hipPos     = createVector(hipOffset, bodyY, 0);
        const targetFoot = createVector(hipOffset, groundY - footLift, 0);
        const aimDir     = createVector(0, 0, -100);

        const ik = InverseKinematics.solve(hipPos, targetFoot, thigh, shin, aimDir);
        return {
            hipPos:   ik.hipPos,
            kneePos:  ik.kneePos,
            anklePos: ik.anklePos,
            footAngle: footLift > 2 ? -0.3 : 0,   // puntas hacia abajo en el aire
            toeAngle:  0
        };
    }
}

if (typeof window !== 'undefined') {
    window.CelebrateClip = CelebrateClip;
}
