// src/games/runner/RunnerGame.js
// Modo RUNNER: endless runner procedural.
//
// El personaje avanza automáticamente. El jugador solo controla:
//   - A/D o ←/→ para cambiar de carril (izquierda / derecha)
//   - Espacio para saltar sobre obstáculos
//   - Shift para deslizarse bajo obstáculos bajos
//
// La pista se genera proceduralmente hacia adelante: segmentos de 3 carriles,
// obstáculos variados (muros, barriles, barreras) y gemas coleccionables.
// Score = distancia recorrida + gemas. El juego termina al chocar o caer.

class RunnerGame extends Game {
    constructor() {
        super();
        this.environment  = null;   // no usa Environment — genera la pista inline
        this.character    = null;

        // ── Player state ───────────────────────────────────────────────
        this._lane        = 1;       // 0 = izq, 1 = centro, 2 = der
        this._laneWidth   = 220;
        this._targetX     = 0;
        this._posX        = 0;
        this._posZ        = 0;
        this._posY        = 0;
        this._velY        = 0;
        this._onGround    = true;
        this._crouching   = false;
        this._speed       = 400;     // unidades/seg de avance
        this._distance    = 0;
        this._dead        = false;
        this._deadFrames  = 0;

        // ── Lane switching ────────────────────────────────────────────
        this._lanePressed = false;

        // ── Pista procedural ─────────────────────────────────────────
        this._segments    = [];      // segmentos visibles
        this._segLength   = 320;     // largo de cada segmento
        this._segWidth    = this._laneWidth * 3;
        this._horizon     = 3000;    // distancia de generación
        this._segZ        = 0;       // Z del segmento más lejano generado

        // ── Score ─────────────────────────────────────────────────────
        this.score        = 0;
        this.bestScore    = this._loadBest();
        this.collectibleStatus = { total: 0, collected: 0 };
        this.objectiveStatus   = { total: 0, completed: 0, done: false };

        this._emitGameEvent = WalkerGame.prototype._emitGameEvent;
    }

    _loadBest() { try { return parseInt(localStorage.getItem('ag_runner_best') || '0', 10); } catch(e) { return 0; } }
    _saveBest() { try { localStorage.setItem('ag_runner_best', String(this.score)); } catch(e) {} }

    init() {
        super.init();
        // Subido desde radius=480/phi=1.95 — en un endless runner el tiempo
        // de reacción a obstáculos es LA mecánica crítica; la cámara anterior
        // apenas mostraba un tramo de pista antes de que el obstáculo llegara.
        if (this.camera) {
            this.camera.radius = 580;
            this.camera.phi    = 2.15;
            this.camera.theta  = Math.PI;
        }
        this._buildRunnerHUD();
        this._reset();
    }

    _reset() {
        this._lane     = 1;
        this._targetX  = 0;
        this._posX     = 0;
        this._posZ     = 0;
        this._posY     = 0;
        this._velY     = 0;
        this._onGround = true;
        this._dead     = false;
        this._deadFrames = 0;
        this._distance = 0;
        this.score     = 0;
        this._segments = [];
        this._segZ     = 300;  // primera sección siempre limpia delante
        this._gemsCollected = 0;
        this._generateAhead();
    }

    // ── Update ────────────────────────────────────────────────────────
    update(dt = 1/60) {
        super.update(dt);
        if (this._dead) {
            this._deadFrames--;
            if (this._deadFrames <= 0) this._reset();
            return;
        }

        // InputManager guarda e.code ('KeyA', 'Space'...), no caracteres.
        const k = (...codes) => this.input && this.input.keys && codes.some(c => this.input.keys[c]);

        // Lane change
        const leftNow  = k('KeyA', 'ArrowLeft');
        const rightNow = k('KeyD', 'ArrowRight');
        if (!this._lanePressed) {
            if (leftNow  && this._lane > 0) { this._lane--; this._lanePressed = true; }
            if (rightNow && this._lane < 2) { this._lane++; this._lanePressed = true; }
        }
        if (!leftNow && !rightNow) this._lanePressed = false;

        // Smooth lane transition
        this._targetX  = (this._lane - 1) * this._laneWidth;
        this._posX    += (this._targetX - this._posX) * 0.18;

        // Jump
        const GRAV = 1200, JUMP = 560;
        this._crouching = k('ControlLeft', 'ControlRight', 'KeyC', 'KeyS', 'ArrowDown');
        if (k('Space', 'KeyW', 'ArrowUp') && this._onGround) {
            this._velY   = JUMP;
            this._onGround = false;
            if (typeof AGAudio !== 'undefined') AGAudio.play('jump');
        }
        this._velY    -= GRAV * dt;
        this._posY    += this._velY * dt;
        if (this._posY <= 0) { this._posY = 0; this._velY = 0; this._onGround = true; }

        // Advance
        this._speed    = Math.min(800, 400 + this._distance * 0.04);
        this._posZ    -= this._speed * dt;
        this._distance += this._speed * dt;
        this.score     = Math.floor(this._distance / 100) + this._gemsCollected * 5;

        // Generate more track
        this._generateAhead();
        // Cull far-behind segments. Forward motion DECREASES _posZ, so "ahead"
        // means z < posZ and "behind" means z > posZ. Keep anything not more
        // than 400 units behind — i.e. z less than posZ+400. (The previous
        // `s.z > this._posZ - 400` had this backwards: it discarded every
        // freshly-generated segment near the horizon the same frame it was
        // created, and never actually culled the old ones. Net effect: track
        // generation silently stalled after the first ~340 units — no more
        // obstacles or gems ever appeared for the rest of the run.)
        this._segments = this._segments.filter(s => s.z < this._posZ + 400);

        // Collision with obstacles
        this._checkCollisions();

        // Collect gems
        this._collectGems();

        // Animación del personaje: corre siempre, salta en el aire
        if (this.character) {
            this.character.setState(this._onGround ? 'RUN' : 'JUMP_IDLE');
            this.character.update(dt, createVector(0, 0, -this._speed), 0, Math.PI);
        }

        // Camera
        this.camera.update(
            createVector(this._posX, -this._posY, this._posZ),
            { x: 0, y: 0 }
        );

        // HUD
        this._updateRunnerHUD();
    }

    _generateAhead() {
        while (this._segZ > this._posZ - this._horizon) {
            this._segments.push(this._makeSegment(this._segZ));
            this._segZ -= this._segLength;
        }
    }

    _makeSegment(z) {
        const seg = { z, tiles: [], obstacles: [], gems: [] };
        // 3 floor tiles (one per lane)
        for (let lane = 0; lane < 3; lane++) {
            seg.tiles.push({ x: (lane - 1) * this._laneWidth, z: z - this._segLength / 2, w: this._laneWidth * 0.92, d: this._segLength * 0.98 });
        }
        // Random obstacle (skip first 1500u for breathing room)
        if (this._distance > 800 || this._segZ < -800) {
            const hasObs = Math.random() < 0.55;
            if (hasObs) {
                const obsLane = Math.floor(Math.random() * 3);
                const obsType = Math.random() < 0.5 ? 'wall' : (Math.random() < 0.5 ? 'barrier' : 'barrel');
                seg.obstacles.push({ x: (obsLane - 1) * this._laneWidth, z: z - this._segLength * 0.5, lane: obsLane, type: obsType });
            }
        }
        // Gems (up to 2 per segment)
        for (let i = 0; i < 2; i++) {
            if (Math.random() < 0.35) {
                const gl = Math.floor(Math.random() * 3);
                seg.gems.push({ x: (gl-1)*this._laneWidth, z: z - this._segLength*0.25 - i*this._segLength*0.35, lane: gl, collected: false });
            }
        }
        return seg;
    }

    _checkCollisions() {
        if (this._dead) return;
        const px = this._posX, pz = this._posZ, py = this._posY;
        for (const seg of this._segments) {
            for (const obs of seg.obstacles) {
                const dx = Math.abs(px - obs.x);
                const dz = Math.abs(pz - obs.z);
                if (dx > 90 || dz > 80) continue;
                // Wall: full height. Barrier: low (slide under). Barrel: medium.
                const obsH = obs.type === 'wall' ? 200 : (obs.type === 'barrier' ? 70 : 100);
                if (this._crouching && py < 30 && obs.type === 'barrier') continue; // slide under
                if (py < obsH) {  // hit
                    this._die();
                    return;
                }
            }
        }
    }

    _collectGems() {
        const px = this._posX, pz = this._posZ;
        for (const seg of this._segments) {
            for (const gem of seg.gems) {
                if (gem.collected) continue;
                if (Math.abs(px - gem.x) < 80 && Math.abs(pz - gem.z) < 70) {
                    gem.collected = true;
                    this._gemsCollected++;
                    this._emitGameEvent('antigravity-collectible', { collectibleId: `run_gem_${pz}` });
                }
            }
        }
        this.collectibleStatus = { total: this._gemsCollected + 3, collected: this._gemsCollected };
    }

    _die() {
        if (this.score > this.bestScore) { this.bestScore = this.score; this._saveBest(); }
        this._dead = true;
        this._deadFrames = 60;
        this._emitGameEvent('antigravity-runner-dead', { score: this.score, best: this.bestScore });
    }

    // ── Render ────────────────────────────────────────────────────────
    draw() {
        // Cielo naranja-rosa de atardecer — muy distinto a los otros modos
        background(40, 18, 12);
        this._drawBackdropGradient([72, 32, 66], [240, 124, 64]);

        // Iluminación naranja cálida + rebote dorado
        ambientLight(90, 70, 50);
        directionalLight(255, 180, 100, -0.5, 0.8, -0.3);
        directionalLight(255, 140, 60, 0.4, 0.3, 0.5);

        // Pista
        this._drawTrack();

        // Personaje (mira hacia -Z, la dirección de avance)
        if (this.character) {
            push();
            translate(this._posX, -this._posY, this._posZ);
            if (this._crouching && this._onGround) scale(1, 0.6, 1);
            rotateY(Math.PI);
            this.character.display();
            pop();
        }

        // Flash de muerte — al final para quedar encima de la escena
        if (this._dead) {
            this._drawScreenFlash(220, 50, 20, Math.floor((this._deadFrames / 60) * 160));
        }
    }

    dispose() {
        const hud = document.getElementById('runner-hud');
        if (hud) hud.remove();
        super.dispose();
    }

    _drawTrack() {
        const COLORS = {
            track:    [50, 38, 30],
            trackTop: [70, 54, 42],
            wall:     [180, 80, 40],
            barrier:  [200, 160, 40],
            barrel:   [120, 60, 40],
            gem:      [255, 210, 70]
        };
        const tick = (typeof frameCount !== 'undefined' ? frameCount : 0);

        noStroke();
        for (const seg of this._segments) {
            // Floor tiles
            for (const tile of seg.tiles) {
                push();
                translate(tile.x, 0, tile.z);
                // Base
                fill(...COLORS.track);
                box(tile.w, 18, tile.d);
                // Top surface
                fill(...COLORS.trackTop);
                translate(0, -10, 0);
                box(tile.w * 0.95, 4, tile.d * 0.97);
                pop();
            }
            // Obstacles
            for (const obs of seg.obstacles) {
                push();
                translate(obs.x, 0, obs.z);
                if (obs.type === 'wall') {
                    fill(...COLORS.wall);
                    box(120, 220, 60);
                    fill(220, 100, 60);
                    translate(0, -100, 0);
                    box(110, 20, 50);
                } else if (obs.type === 'barrier') {
                    fill(...COLORS.barrier);
                    box(160, 80, 50);
                    for (let si = -1; si <= 1; si += 2) {
                        push(); translate(si*58, 30, 0);
                        fill(220, 180, 50); box(14, 60, 40);
                        pop();
                    }
                } else {
                    fill(...COLORS.barrel);
                    cylinder(32, 110, 12, 1);
                    fill(170, 170, 170);
                    translate(0, 55, 0); cylinder(35, 8, 12, 1);
                    translate(0, -55, 0);
                    cylinder(35, 8, 12, 1);
                }
                pop();
            }
            // Gems
            for (const gem of seg.gems) {
                if (gem.collected) continue;
                const bob = Math.sin(tick * 0.08 + gem.z * 0.01) * 10;
                push();
                translate(gem.x, -55 + bob, gem.z);
                rotateY(tick * 0.06);
                fill(...COLORS.gem);
                push(); cone(18, 22, 6, 1); pop();
                push(); rotateX(Math.PI); cone(18, 22, 6, 1); pop();
                pop();
            }
        }
    }

    // ── HUD del runner ────────────────────────────────────────────────
    _buildRunnerHUD() {
        if (document.getElementById('runner-hud')) return;
        const hud = document.createElement('div');
        hud.id = 'runner-hud';
        hud.style.cssText = `position:absolute;top:58px;right:310px;
            background:rgba(14,15,17,.88);border:1px solid var(--c-border,#252830);
            border-radius:var(--radius,6px);backdrop-filter:blur(10px);
            padding:8px 14px;pointer-events:none;z-index:860;text-align:right;
            font-family:var(--ag-font-display,monospace);`;
        hud.innerHTML = `
            <div id="runner-score" style="font-size:18px;font-weight:700;color:var(--c-text,#e2e4ed);font-variant-numeric:tabular-nums;">0</div>
            <div id="runner-best" style="font-size:9px;letter-spacing:.08em;text-transform:uppercase;color:var(--c-text-dim,#5a5f7a);">Best: 0</div>
        `;
        document.body.appendChild(hud);
    }

    _updateRunnerHUD() {
        const sc = document.getElementById('runner-score');
        const be = document.getElementById('runner-best');
        if (sc) sc.textContent = String(this.score);
        if (be) be.textContent = `Best: ${this.bestScore}`;
    }
}

if (typeof window !== 'undefined') {
    window.RunnerGame = RunnerGame;
    if (typeof GameRegistry !== 'undefined') {
        GameRegistry.setFactory('RUNNER', () => new RunnerGame());
    }
}
