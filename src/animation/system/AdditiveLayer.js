// src/animation/system/AdditiveLayer.js
// Capa de modificaciones procedurales que se aplican sobre cualquier pose base.
//
// En lugar de clips especializados (CrouchClip, SlideClip, LeanClip, LookAtClip),
// AdditiveLayer modifica la pose YA calculada por el clip activo añadiendo
// transformaciones independientes del personaje.
//
// ── Por qué esto elimina trabajo duplicado ─────────────────────────────────
// Stealth necesita "agacharse" → crouchFactor = 0.8 sobre WalkClip
// Runner necesita "deslizarse" → crouchFactor = 0.9 + leanAngle hacia adelante
// Arena  necesita "lean" al esquivar → leanAngle lateral sobre RunClip
// Todo esto es AdditiveLayer, no clips nuevos.
//
// ── API ────────────────────────────────────────────────────────────────────
// const layer = new AdditiveLayer();
// layer.set({ crouchFactor: 0.7, leanAngle: 0.2, leanAxis: 'z' });
// const modifiedPose = layer.apply(basePose);
//
// Todos los modificadores transicionan suavemente con lerp interno.

class AdditiveLayer {
    constructor() {
        // Valores actuales (suavizados)
        this._crouch     = 0;   // 0 = erguido, 1 = completamente agachado
        this._leanZ      = 0;   // roll lateral (inclinación izquierda/derecha)
        this._leanX      = 0;   // pitch adelante/atrás (extra sobre el clip)
        this._lookYaw    = 0;   // giro de cabeza (futuro: LookAt)
        this._speedScale = 1;   // escala de longitud de pasos (expresivo a alta vel)

        // Targets (el juego los setea, la capa hace lerp hacia ellos)
        this._tCrouch     = 0;
        this._tLeanZ      = 0;
        this._tLeanX      = 0;
        this._tSpeedScale = 1;

        // Velocidad de transición
        this.transitionSpeed = 8;  // factor de lerp por segundo
    }

    // ── API pública ────────────────────────────────────────────────────────

    /**
     * Setea los modificadores objetivo. El layer hace lerp automáticamente.
     * Todos los parámetros son opcionales.
     *
     * @param {object} mods
     * @param {number} [mods.crouchFactor]  — 0 (erguido) .. 1 (totalmente agachado)
     * @param {number} [mods.leanZ]         — roll lateral en radianes (+= derecha)
     * @param {number} [mods.leanX]         — pitch extra en radianes (+= hacia atrás)
     * @param {number} [mods.speedScale]    — escala de pasos (1 = normal, 1.5 = expresivo)
     */
    set(mods) {
        if (mods.crouchFactor !== undefined) this._tCrouch     = Math.max(0, Math.min(1, mods.crouchFactor));
        if (mods.leanZ        !== undefined) this._tLeanZ      = mods.leanZ;
        if (mods.leanX        !== undefined) this._tLeanX      = mods.leanX;
        if (mods.speedScale   !== undefined) this._tSpeedScale = Math.max(0.1, mods.speedScale);
    }

    /** Resetea todo a neutro de inmediato (sin lerp). */
    reset() {
        this._crouch = this._tCrouch = 0;
        this._leanZ  = this._tLeanZ  = 0;
        this._leanX  = this._tLeanX  = 0;
        this._speedScale = this._tSpeedScale = 1;
    }

    // ── Update (llamar antes de apply cada frame) ───────────────────────────
    update(dt) {
        const lerpF = Math.min(1, this.transitionSpeed * dt);
        this._crouch     += (this._tCrouch     - this._crouch)     * lerpF;
        this._leanZ      += (this._tLeanZ      - this._leanZ)      * lerpF;
        this._leanX      += (this._tLeanX      - this._leanX)      * lerpF;
        this._speedScale += (this._tSpeedScale - this._speedScale) * lerpF;
    }

    // ── Aplicar sobre la pose base ──────────────────────────────────────────
    /**
     * Modifica una pose existente con los modificadores actuales.
     * No muta la pose original — devuelve una nueva.
     *
     * @param {object} pose — pose tal como la devuelve AnimationController.update()
     * @param {object} config — CONFIG del personaje (para anatomía)
     * @returns {object} pose modificada
     */
    apply(pose, config) {
        if (!pose) return pose;

        // Clonamos solo lo que vamos a modificar para no mutar el original
        const p = Object.assign({}, pose);
        p.bodyPos = pose.bodyPos ? pose.bodyPos.copy() : createVector(0, 0, 0);
        p.bodyRot = pose.bodyRot ? pose.bodyRot.copy() : createVector(0, 0, 0);

        // ── Crouch ───────────────────────────────────────────────────────
        if (this._crouch > 0.001) {
            const c = this._crouch;
            const anat = config && config.anatomy ? config.anatomy : {};
            const thigh = anat.thighLength || 80;
            const shin  = anat.shinLength  || 90;

            // 1. Elevar el bodyPos.y (el cuerpo baja, los pies se quedan)
            p.bodyPos.y += c * (thigh * 0.45);

            // 2. Inclinar el torso hacia adelante
            p.bodyRot.x += c * 0.28;

            // 3. Comprimir el cuerpo levemente en Y si el juego escala externamente
            //    (se deja al juego hacer scale() si quiere el efecto visual de aplastar)

            // 4. Doblar rodillas — ajustar anklePos para que los pies toquen el suelo
            //    La diferencia de altura se redistribuye en las piernas
            const shift = c * (thigh * 0.3);
            if (p.leftLeg) {
                p.leftLeg = Object.assign({}, p.leftLeg);
                if (p.leftLeg.anklePos) {
                    p.leftLeg.anklePos = p.leftLeg.anklePos.copy();
                    p.leftLeg.anklePos.y -= shift;
                }
                if (p.leftLeg.kneePos) {
                    p.leftLeg.kneePos = p.leftLeg.kneePos.copy();
                    p.leftLeg.kneePos.y -= shift * 0.5;
                }
            }
            if (p.rightLeg) {
                p.rightLeg = Object.assign({}, p.rightLeg);
                if (p.rightLeg.anklePos) {
                    p.rightLeg.anklePos = p.rightLeg.anklePos.copy();
                    p.rightLeg.anklePos.y -= shift;
                }
                if (p.rightLeg.kneePos) {
                    p.rightLeg.kneePos = p.rightLeg.kneePos.copy();
                    p.rightLeg.kneePos.y -= shift * 0.5;
                }
            }
        }

        // ── Lean lateral (roll) ───────────────────────────────────────────
        if (Math.abs(this._leanZ) > 0.001) {
            p.bodyRot.z = (p.bodyRot.z || 0) + this._leanZ;
        }

        // ── Lean adelante/atrás (pitch extra) ────────────────────────────
        if (Math.abs(this._leanX) > 0.001) {
            p.bodyRot.x = (p.bodyRot.x || 0) + this._leanX;
        }

        return p;
    }

    // ── Getters (LocomotionBrain los lee para saber el estado actual) ───────
    get crouchFactor() { return this._crouch; }
    get leanZ()        { return this._leanZ; }
    get speedScale()   { return this._speedScale; }
}

if (typeof window !== 'undefined') {
    window.AdditiveLayer = AdditiveLayer;
}
