// src/animation/clips/DanceClip.js
// Baile en loop — se activa manteniendo F con el personaje quieto.
//
// Groove de dos tiempos: el peso alterna de cadera a cadera, el cuerpo
// rebota al ritmo y los talones se despegan alternados. Los brazos los
// dibuja el Renderer (state === 'DANCE') con un swing tipo disco.
//
// Es un loop infinito — el juego lo corta en cuanto el jugador se mueve
// o suelta la tecla.

class DanceClip extends AnimationClip {
    constructor(config) {
        super(config);
        this.name = 'DANCE';

        this.params = {
            tempo:      6.0,   // radianes/seg del beat principal
            bounce:     10,    // unidades de rebote vertical por beat
            hipSwing:   16,    // desplazamiento lateral del cuerpo
            hipRoll:    0.14,  // roll de cadera (radianes)
            torsoTwist: 0.18,  // giro del torso contra la cadera
            heelLift:   22     // unidades que sube el talón libre
        };
    }

    getEditableParams() {
        return [
            { label: 'RITMO', type: 'section' },
            { label: 'Tempo', type: 'number', min: 2, max: 12, step: 0.5,
              value: this.params.tempo, onChange: v => this.params.tempo = v },
            { label: 'Bounce', type: 'number', min: 0, max: 30, step: 1,
              value: this.params.bounce, onChange: v => this.params.bounce = v },
            { label: 'CADERA', type: 'section' },
            { label: 'Hip Swing', type: 'number', min: 0, max: 40, step: 2,
              value: this.params.hipSwing, onChange: v => this.params.hipSwing = v },
            { label: 'Hip Roll', type: 'number', min: 0, max: 0.4, step: 0.02,
              value: this.params.hipRoll, onChange: v => this.params.hipRoll = v },
            { label: 'PIES', type: 'section' },
            { label: 'Heel Lift', type: 'number', min: 0, max: 50, step: 2,
              value: this.params.heelLift, onChange: v => this.params.heelLift = v }
        ];
    }

    evaluate(time, velocity, groundHeight) {
        const beat = time * this.params.tempo;

        // El peso alterna a la mitad del tempo (un lado por compás)
        const weight = Math.sin(beat * 0.5);          // -1 (izq) .. +1 (der)
        const bounce = Math.abs(Math.sin(beat));      // rebote por beat

        const bodyY  = -(groundHeight || 0) - this.params.bounce * bounce;
        const swayX  = this.params.hipSwing * weight;
        const roll   = this.params.hipRoll * weight;
        const twist  = -this.params.torsoTwist * weight;

        // El talón del lado SIN peso se despega
        const liftL = Math.max(0,  weight) * this.params.heelLift * bounce;
        const liftR = Math.max(0, -weight) * this.params.heelLift * bounce;

        const leftLeg  = this._solveLeg('Left',  bodyY, swayX, liftL, groundHeight);
        const rightLeg = this._solveLeg('Right', bodyY, swayX, liftR, groundHeight);

        return {
            bodyPos: createVector(swayX, bodyY, 0),
            bodyRot: createVector(-0.05, twist, roll * 0.6),
            hipRotZ: roll,
            leftLeg,
            rightLeg,
            time:  time,
            state: 'DANCE'
        };
    }

    _solveLeg(side, bodyY, swayX, heelLift, groundHeight) {
        const sign      = side === 'Left' ? -1 : 1;
        const hipOffset = this.config.anatomy.hipWidth * sign;
        const thigh     = this.config.anatomy.thighLength;
        const shin      = this.config.anatomy.shinLength;
        const groundY   = thigh + shin - (groundHeight || 0);

        // La cadera acompaña el sway; los pies se quedan en su sitio
        const hipPos     = createVector(hipOffset + swayX, bodyY, 0);
        const targetFoot = createVector(hipOffset, groundY - heelLift, 0);
        const aimDir     = createVector(0, 0, -100);

        const ik = InverseKinematics.solve(hipPos, targetFoot, thigh, shin, aimDir);
        return {
            hipPos:   ik.hipPos,
            kneePos:  ik.kneePos,
            anklePos: ik.anklePos,
            footAngle: heelLift > 2 ? -0.35 : 0,
            toeAngle:  0
        };
    }
}

if (typeof window !== 'undefined') {
    window.DanceClip = DanceClip;
}
