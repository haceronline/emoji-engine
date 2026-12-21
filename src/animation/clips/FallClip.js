// src/animation/clips/FallClip.js
// Loop procedural de caída libre.
//
// Comunica visualmente que el personaje está en el aire y cayendo,
// aumentando la tensión corporal con la velocidad de caída.
//
// Parámetros externos:
//   fallVelocity   (0..1) — qué tan rápido cae; cambia la pose de relajado a tenso
//   time           — tiempo acumulado en el aire (drive del ciclo de ondulación)
//
// La pose base: piernas abiertas, brazos extendidos para dar sensación de vuelo.
// A mayor fallVelocity: piernas se cierran, brazos van hacia arriba, cuerpo más vertical.

class FallClip extends AnimationClip {
    constructor(config) {
        super(config);
        this.name = 'FALL';
        this.params = {
            // ── Visual ─────────────────────────────────────────────────
            legSpread:    1.4,    // apertura lateral de piernas (0 = cerradas)
            legForward:   30,     // piernas ligeramente hacia adelante
            kneeFlexBase: 0.35,   // flexión de rodilla en reposo
            kneeFlexTense:0.65,   // flexión extra a máxima velocidad
            armSpread:    1.2,    // brazos extendidos lateralmente
            bodyPitch:   -0.15,   // ligero lean hacia adelante
            ondulation:   6.0,    // amplitud de la ondulación de cuerpo en el aire
            ondulationRate:1.4    // velocidad de la ondulación
        };
    }

    getEditableParams() {
        return [
            { label: 'BODY', type: 'section' },
            { label: 'Body Pitch', type: 'number', min: -0.8, max: 0.2, step: 0.05,
              value: this.params.bodyPitch, onChange: v => this.params.bodyPitch = v },
            { label: 'Ondulation Amp', type: 'number', min: 0, max: 20, step: 1,
              value: this.params.ondulation, onChange: v => this.params.ondulation = v },
            { label: 'LEGS', type: 'section' },
            { label: 'Leg Spread', type: 'number', min: 0, max: 3, step: 0.1,
              value: this.params.legSpread, onChange: v => this.params.legSpread = v },
            { label: 'Knee Flex (base)', type: 'number', min: 0, max: 1, step: 0.05,
              value: this.params.kneeFlexBase, onChange: v => this.params.kneeFlexBase = v },
        ];
    }

    evaluate(time, velocity, groundHeight, rotationY = 0) {
        // fallVelocity: 0 = inicio de caída (relajado), 1 = caída rápida (tenso)
        // Se puede pasar como velocidad vertical normalizada o simplemente el tiempo en el aire.
        const fallVelocity = Math.min(1, Math.max(0, (typeof velocity === 'object'
            ? 0 : Number(velocity) || 0)));

        const t = time;

        // Cuerpo: ondulación suave + lean según tensión
        const ondulation = Math.sin(t * this.params.ondulationRate) * this.params.ondulation * (1 - fallVelocity * 0.5);
        const bodyY = ondulation - (groundHeight || 0);
        const pitch  = this.params.bodyPitch - fallVelocity * 0.12; // más vertical al caer rápido

        // Spread de piernas disminuye con la tensión (caída libre vs caída controlada)
        const spreadFactor = this.params.legSpread * (1 - fallVelocity * 0.5);
        const kneeFlex     = this.params.kneeFlexBase + fallVelocity * (this.params.kneeFlexTense - this.params.kneeFlexBase);

        const leftLeg  = this._solveFallLeg('Left',  bodyY, spreadFactor, kneeFlex, groundHeight);
        const rightLeg = this._solveFallLeg('Right', bodyY, spreadFactor, kneeFlex, groundHeight);

        return {
            bodyPos: createVector(0, bodyY, 0),
            bodyRot: createVector(pitch, 0, Math.sin(t * 0.8) * 0.04),  // ligera oscillación de roll
            hipRotZ: 0,
            leftLeg,
            rightLeg,
            time:  t,
            state: 'FALL',
            // Exportar para que AdditiveLayer pueda leer la tensión
            fallVelocity
        };
    }

    _solveFallLeg(side, bodyY, spread, kneeFlex, groundHeight) {
        const sign       = side === 'Left' ? -1 : 1;
        const hipBase    = this.config.anatomy.hipWidth;
        const thigh      = this.config.anatomy.thighLength;
        const shin       = this.config.anatomy.shinLength;
        const fullLen    = thigh + shin;

        // Cadera: separada lateralmente
        const hipOffset  = hipBase * spread * sign;
        const hipPos     = createVector(hipOffset, bodyY, 0);

        // Tobillo: piernas abiertas, ligeramente adelante, rodillas flexionadas
        const kneeOutX   = hipBase * spread * sign * 0.4;
        const ankleX     = hipOffset * 0.6;
        const ankleY     = bodyY + fullLen * (1 - kneeFlex * 0.35);
        const ankleZ     = -this.params.legForward;

        const anklePos   = createVector(ankleX, ankleY, ankleZ);

        // Rodilla: punto intermedio de la cadena
        const kneeX      = kneeOutX;
        const kneeY      = bodyY + thigh * 0.85;
        const kneeZ      = ankleZ * 0.5;
        const kneePos    = createVector(kneeX, kneeY, kneeZ);

        return {
            hipPos,
            kneePos,
            anklePos,
            footAngle: -0.3 - kneeFlex * 0.15,  // pie apunta hacia abajo en la caída
            toeAngle:  -0.1
        };
    }
}

if (typeof window !== 'undefined') {
    window.FallClip = FallClip;
}
