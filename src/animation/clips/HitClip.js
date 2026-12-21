// src/animation/clips/HitClip.js
// Reacción a impacto — one-shot de 0.4 segundos.
//
// Un solo clip cubre cualquier dirección de golpe gracias al parámetro
// `hitDirection` (ángulo en radianes). El body se inclina en la dirección
// del impacto y vuelve a neutro con un rebound suave.
//
// Fases:
//   0 → 0.3 seg : impacto — cuerpo va hacia la dirección del golpe
//   0.3 → 0.6   : rebound — vuelve al centro con pequeño overshoot
//   > 0.6 seg   : recovery — se reporta como terminado (done=true)
//
// El LocomotionBrain detecta done=true y pasa al clip anterior.
//
// Parámetros dinámicos (seteados antes de play()):
//   hitDirection  — ángulo (radianes) desde donde viene el golpe
//   hitIntensity  — 0..1, cuánto se mueve el cuerpo

class HitClip extends AnimationClip {
    constructor(config) {
        super(config);
        this.name = 'HIT';

        // ── Configurables via MOVES studio ────────────────────────────
        this.params = {
            duration:       0.55,  // segundos del one-shot completo
            impactPhase:    0.28,  // fracción del tiempo en la fase de impacto
            maxLean:        0.45,  // radianes máximos de inclinación del cuerpo
            maxBodyShift:   28,    // unidades de desplazamiento lateral del cuerpo
            armFlail:       1.2,   // cuánto se abren los brazos al recibir el golpe
            rebound:        0.25,  // overshoot de vuelta al centro
            kneeCollapse:   0.18   // ligero colapso de rodillas en el impacto
        };

        // ── Dinámicos — seteados por el juego via setHit() ───────────
        this.hitDirection = 0;     // ángulo del impacto (0 = golpe desde adelante)
        this.hitIntensity = 0.7;   // fuerza del golpe (0..1)
        this.done         = false;
    }

    // API pública para que LocomotionBrain configure el golpe antes de play()
    setHit(direction, intensity = 0.7) {
        this.hitDirection = direction;
        this.hitIntensity = Math.max(0, Math.min(1, intensity));
        this.done         = false;
    }

    reset() {
        super.reset();
        this.done = false;
    }

    getEditableParams() {
        return [
            { label: 'TIMING', type: 'section' },
            { label: 'Duration (seg)', type: 'number', min: 0.2, max: 1.2, step: 0.05,
              value: this.params.duration, onChange: v => this.params.duration = v },
            { label: 'Impact Phase', type: 'number', min: 0.1, max: 0.8, step: 0.05,
              value: this.params.impactPhase, onChange: v => this.params.impactPhase = v },
            { label: 'BODY', type: 'section' },
            { label: 'Max Lean (rad)', type: 'number', min: 0, max: 1.2, step: 0.05,
              value: this.params.maxLean, onChange: v => this.params.maxLean = v },
            { label: 'Rebound', type: 'number', min: 0, max: 0.8, step: 0.05,
              value: this.params.rebound, onChange: v => this.params.rebound = v },
        ];
    }

    evaluate(time, velocity, groundHeight) {
        const D   = this.params.duration;
        const ip  = this.params.impactPhase;

        // Normalizar tiempo en el one-shot [0..1]
        const t01 = Math.min(1, time / D);

        if (t01 >= 1) {
            this.done = true;
        }

        // ── Calcular cuánto se inclina el cuerpo ──────────────────────
        // Fase 0→ip : lean crece hasta su máximo (ease-in cuadrático)
        // Fase ip→1 : lean vuelve + overshoot + settle
        let lean;
        const intensity = this.hitIntensity;
        const maxLean   = this.params.maxLean * intensity;

        if (t01 < ip) {
            // Ease-in hacia el impacto
            const p = t01 / ip;
            lean = maxLean * (1 - (1 - p) * (1 - p));
        } else {
            // Rebound con overshoot suave
            const p = (t01 - ip) / (1 - ip);
            const overshoot = -this.params.rebound * maxLean * Math.sin(p * Math.PI);
            lean = maxLean * (1 - p) + overshoot;
            lean = Math.max(0, lean);
        }

        // ── Dirección del impacto → inclinación X y Z del cuerpo ─────
        // hitDirection 0 = golpe desde adelante → body lean hacia atrás (+X pitch)
        // hitDirection PI/2 = golpe desde la derecha → body lean izquierda (+Z roll)
        const sinD  = Math.sin(this.hitDirection);
        const cosD  = Math.cos(this.hitDirection);
        const bodyPitch = lean * cosD;   // inclinación adelante/atrás
        const bodyRoll  = lean * sinD;   // inclinación lateral

        // Desplazamiento lateral del cuerpo
        const shiftX = this.params.maxBodyShift * intensity * sinD * (1 - t01);
        const bodyY  = -(groundHeight || 0);

        // Rodillas: ligero colapso en la fase de impacto
        const kneeCollapse = this.params.kneeCollapse * intensity * (1 - t01);

        const leftLeg  = this._solveHitLeg('Left',  bodyY, kneeCollapse, groundHeight);
        const rightLeg = this._solveHitLeg('Right', bodyY, kneeCollapse, groundHeight);

        return {
            bodyPos: createVector(shiftX, bodyY, 0),
            bodyRot: createVector(bodyPitch, 0, bodyRoll),
            hipRotZ: bodyRoll * 0.3,
            leftLeg,
            rightLeg,
            time:  t01,
            state: 'HIT',
            done:  this.done
        };
    }

    _solveHitLeg(side, bodyY, kneeCollapse, groundHeight) {
        const sign      = side === 'Left' ? -1 : 1;
        const hipOffset = this.config.anatomy.hipWidth * sign;
        const thigh     = this.config.anatomy.thighLength;
        const shin      = this.config.anatomy.shinLength;
        const baseGY    = thigh + shin;
        const groundY   = baseGY - (groundHeight || 0);

        const hipPos    = createVector(hipOffset, bodyY, 0);
        // Rodillas se doblan ligeramente en el impacto
        const targetFoot = createVector(hipOffset, groundY + kneeCollapse * 30, 0);
        const aimDir     = createVector(0, 0, -100);

        const ik = InverseKinematics.solve(hipPos, targetFoot, thigh, shin, aimDir);
        return {
            hipPos:   ik.hipPos,
            kneePos:  ik.kneePos,
            anklePos: ik.anklePos,
            footAngle: kneeCollapse * 0.2,
            toeAngle:  0
        };
    }
}

if (typeof window !== 'undefined') {
    window.HitClip = HitClip;
}
