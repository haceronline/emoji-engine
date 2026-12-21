// src/animation/system/LocomotionBrain.js
// Sistema central de selección de animaciones para personajes biped.
//
// ── Por qué existe ─────────────────────────────────────────────────────────
// Sin LocomotionBrain, cada juego re-implementa la misma lógica:
//   "si speed > X → RUN, si en el aire → JUMP, si cayendo → FALL..."
// Con LocomotionBrain, cada juego reporta ESTADO FÍSICO y el sistema
// decide el clip correcto — incluyendo transiciones, cooldowns y prioridades.
//
// ── Uso ────────────────────────────────────────────────────────────────────
// const brain = new LocomotionBrain(character.animator, config);
// brain.additiveLayer = new AdditiveLayer();
//
// // En update() del juego:
// brain.update(dt, {
//   speed:        playerSpeed,          // unidades/seg en XZ
//   isGrounded:   onGround,             // boolean
//   isFalling:    velY < -FALL_THRESH,  // boolean
//   fallVelocity: Math.min(1, -velY / MAX_FALL_SPEED), // 0..1
//   isRunning:    shiftHeld,            // boolean
//   crouchFactor: crouching ? 0.8 : 0, // 0..1
//   hitDir:       null,                 // null o radianes si hay golpe
//   hitIntensity: 0.7
// });
//
// // Luego usar el character normalmente:
// character.animator.update(dt, velocity, groundH, rotation);
// const pose = brain.applyAdditive(character.animator.pose);
// character.renderer.display(pose);
//
// ── Árbol de decisión (orden de prioridad) ─────────────────────────────────
// 1. HIT      (override absoluto, one-shot)
// 2. FALL     (en el aire, velocidad vertical negativa)
// 3. JUMP     (en el aire, velocidad vertical positiva)
// 4. RUN      (en suelo, speed > RUN_THRESHOLD)
// 5. WALK     (en suelo, speed > WALK_THRESHOLD)
// 6. IDLE     (en suelo, sin movimiento)

class LocomotionBrain {
    constructor(animator, config) {
        this.animator       = animator;
        this.config         = config;
        this.additiveLayer  = null;  // AsignarAdditiveLayer externamente

        // ── Umbrales ──────────────────────────────────────────────────
        this.WALK_THRESHOLD = 10;    // unidades/seg para entrar en WALK
        this.RUN_THRESHOLD  = 220;   // unidades/seg para entrar en RUN

        // ── Estado interno ────────────────────────────────────────────
        this._prevClip       = 'IDLE';
        this._hitClip        = null;   // referencia al HitClip si existe
        this._hitActive      = false;
        this._wasGrounded    = true;
        this._airTime        = 0;      // segundos en el aire (para FallClip)
        this._crossfadeSpeed = 0.12;   // seg de transición por defecto

        // Asegurarse de que los nuevos clips están registrados
        this._ensureClips();
    }

    _ensureClips() {
        const a = this.animator;
        const c = this.config;
        if (!a) return;

        // Registrar clips si no existen aún
        if (!a.clips['FALL'] && typeof FallClip !== 'undefined') {
            a.addClip('FALL', new FallClip(c));
        }
        if (!a.clips['HIT'] && typeof HitClip !== 'undefined') {
            a.addClip('HIT', new HitClip(c));
            this._hitClip = a.clips['HIT'];
        }
        // Clips base (ya deberían existir desde Character)
        if (!a.clips['IDLE']  && typeof IdleClip !== 'undefined') a.addClip('IDLE',  new IdleClip(c));
        if (!a.clips['WALK']  && typeof WalkClip !== 'undefined') a.addClip('WALK',  new WalkClip(c));
        if (!a.clips['RUN']   && typeof RunClip  !== 'undefined') a.addClip('RUN',   new RunClip(c));
        if (!a.clips['JUMP']  && typeof JumpClip !== 'undefined') a.addClip('JUMP',  new JumpClip(c));
        if (!a.clips['WAVE']  && typeof WaveClip !== 'undefined') a.addClip('WAVE',  new WaveClip(c));
        // Action clips (opcionales — solo si la página los carga)
        if (!a.clips['CELEBRATE'] && typeof CelebrateClip !== 'undefined') a.addClip('CELEBRATE', new CelebrateClip(c));
        if (!a.clips['PICKUP']    && typeof PickupClip    !== 'undefined') a.addClip('PICKUP',    new PickupClip(c));
        if (!a.clips['DANCE']     && typeof DanceClip     !== 'undefined') a.addClip('DANCE',     new DanceClip(c));

        // Guardar referencia al HitClip
        if (!this._hitClip) this._hitClip = a.clips['HIT'] || null;
    }

    // ── API principal ──────────────────────────────────────────────────────
    /**
     * Llama esto ANTES de character.animator.update() en el game loop.
     * Selecciona el clip apropiado basado en el estado físico del personaje.
     *
     * @param {number} dt
     * @param {object} state
     * @param {number} state.speed        — velocidad XZ en unidades/seg
     * @param {boolean} state.isGrounded  — está tocando el suelo
     * @param {boolean} [state.isFalling] — velocidad vertical < 0 (cayendo)
     * @param {number}  [state.fallVelocity] — 0..1 intensidad de caída
     * @param {boolean} [state.isRunning] — botón de correr activo
     * @param {number}  [state.crouchFactor] — 0..1 nivel de agachado
     * @param {number|null} [state.hitDir]   — ángulo del golpe en radianes, o null
     * @param {number}  [state.hitIntensity] — 0..1 intensidad del golpe
     * @param {boolean} [state.isWaving]  — wave/interact input
     */
    update(dt, state) {
        const {
            speed        = 0,
            isGrounded   = true,
            isFalling    = false,
            fallVelocity = 0,
            isRunning    = false,
            crouchFactor = 0,
            hitDir       = null,
            hitIntensity = 0.7,
            isWaving     = false
        } = state;

        // Actualizar capa aditiva
        if (this.additiveLayer) {
            this.additiveLayer.set({ crouchFactor });
            this.additiveLayer.update(dt);
        }

        // Air time acumulado (para pasar a FallClip)
        if (!isGrounded) {
            this._airTime += dt;
        } else {
            this._airTime = 0;
        }

        // ── Hit override ─────────────────────────────────────────────
        if (hitDir !== null && !this._hitActive) {
            if (this._hitClip) {
                this._hitClip.setHit(hitDir, hitIntensity);
            }
            this._hitActive = true;
            this._selectClip('HIT', 0.05);
            return;
        }
        if (this._hitActive) {
            const hitDone = this._hitClip && this._hitClip.done;
            if (hitDone) {
                this._hitActive = false;
                // Volver al clip anterior
                this._selectClip(this._prevClip, 0.1);
            }
            return;  // no cambiar mientras el hit está activo
        }

        // ── Wave override ────────────────────────────────────────────
        if (isWaving) {
            this._selectClip('WAVE', 0.1);
            return;
        }

        // ── Árbol de locomoción ──────────────────────────────────────
        let targetClip;

        if (!isGrounded) {
            // En el aire: distinguir subida (JUMP) de bajada (FALL)
            if (isFalling && this._airTime > 0.12) {
                // FallClip: timeScale refleja la velocidad de caída
                targetClip = 'FALL';
                if (this.animator.clips['FALL']) {
                    this.animator.timeScale = 0.6 + fallVelocity * 0.4;
                }
            } else {
                targetClip = 'JUMP';
            }
        } else if (speed > this.RUN_THRESHOLD || isRunning) {
            targetClip = 'RUN';
        } else if (speed > this.WALK_THRESHOLD) {
            targetClip = 'WALK';
        } else {
            targetClip = 'IDLE';
        }

        this._selectClip(targetClip);
        this._wasGrounded = isGrounded;
    }

    // ── Selección con crossfade inteligente ────────────────────────────────
    _selectClip(name, overrideFade) {
        if (!this.animator || !this.animator.clips[name]) return;
        const current = this.animator.activeClip ? this.animator.activeClip.name : null;
        if (current === name) return;

        // Guardar el clip anterior (para recuperar después de hit/wave)
        if (name !== 'HIT' && name !== 'WAVE') {
            this._prevClip = name;
        }

        const fade = overrideFade !== undefined ? overrideFade : this._fadeDuration(current, name);
        this.animator.crossFade(name, fade);
    }

    // Duraciones de crossfade según la transición
    _fadeDuration(from, to) {
        if (!from) return 0.05;
        // Aterrizaje: transición rápida para sentir el impacto
        if ((from === 'FALL' || from === 'JUMP') && (to === 'IDLE' || to === 'WALK' || to === 'RUN')) return 0.08;
        // Despegue: rápido para no ver la pose de suelo en el aire
        if ((from === 'IDLE' || from === 'WALK' || from === 'RUN') && (to === 'JUMP' || to === 'FALL')) return 0.06;
        // Locomotion a locomotion: suave
        if ((from === 'WALK' && to === 'RUN') || (from === 'RUN' && to === 'WALK')) return 0.14;
        if ((from === 'IDLE' && to === 'WALK') || (from === 'WALK' && to === 'IDLE')) return 0.10;
        if ((from === 'IDLE' && to === 'RUN'))  return 0.12;
        // Hit/Wave: rápido para responsividad
        if (to === 'HIT' || to === 'WAVE') return 0.05;
        return this._crossfadeSpeed;
    }

    // ── Aplicar capa aditiva sobre la pose actual ──────────────────────────
    /**
     * Llamar DESPUÉS de character.animator.update() para obtener la pose
     * con los modificadores de AdditiveLayer aplicados.
     *
     * @param {object} basePose — pose de animator.pose
     * @returns {object} pose modificada (nueva, no muta basePose)
     */
    applyAdditive(basePose) {
        if (!this.additiveLayer || !basePose) return basePose;
        return this.additiveLayer.apply(basePose, this.config);
    }

    // ── Compatibilidad con AnimationClipRegistry (MOVES studio) ───────────
    // Permite que clips authored desde MOVES studio coexistan con los
    // clips procedurales del brain sin colisión.
    registerClip(name, clip) {
        if (this.animator) this.animator.addClip(name, clip);
    }
}

if (typeof window !== 'undefined') {
    window.LocomotionBrain = LocomotionBrain;
}
