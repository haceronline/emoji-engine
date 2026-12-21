// src/games/platform/PlatformGame.js
// Modo PLATFORM: plataformas elevadas, saltar entre ellas, alcanzar objetivos.
//
// Diferencias vs WalkerGame:
//   - Las plataformas flotan a distintas alturas (se generan como props elevados)
//   - El jugador cae si sale del área de una plataforma ("fall death")
//   - La cámara se ajusta al eje Y del jugador en tiempo real
//   - El personaje usa preset esbelto (height 0.7, build 0.3) para sentirse ágil
//   - El piso base es el "vacío" — caer lo suficiente reinicia desde spawn

class PlatformGame extends Game {
    constructor() {
        super();
        this.environment  = new Environment('PLATFORM');
        this.character    = null;    // asignado por App
        this.camera       = new OrbitCamera();

        this.playerPosition = { x: 0, y: 0, z: 0 };
        this.playerRotation = 0;
        this.playerVelocity = { x: 0, y: 0, z: 0 };

        this._spawnPos    = { x: 0, y: 0, z: 0 };
        this._jumpCooldown = 0;
        this._onGround    = false;
        this._coyoteTime  = 0;         // gracia de 4 frames para saltar al borde
        this._fallThresh  = -400;      // Y por debajo de la cual se reinicia
        this.objectiveStatus = { total: 0, completed: 0, done: false };
        this.collectibleStatus = { total: 0, collected: 0 };

        this._deathFlash  = 0;         // frames de flash rojo al morir
        this._camOffset   = 0;         // suavizado de cámara en Y

        this.objectiveCaptureRadius = 60;
        this._objSig  = '';
        this._emitGameEvent = WalkerGame.prototype._emitGameEvent;
    }

    init() {
        super.init();
        // En p5 WEBGL Y es DOWN; phi > pi/2 pone la cámara ARRIBA del objetivo.
        // phi=2.05 + radius=580 (subido desde 1.85/520): la versión anterior
        // quedaba casi a la altura de los ojos del personaje, llenando el
        // encuadre y sin dejar ver las plataformas de destino al saltar.
        if (this.camera) {
            this.camera.radius = 580;
            this.camera.phi    = 2.05;     // más arriba del objetivo — ve más plataforma por delante
            this.camera.theta  = 0;        // lado +Z: con PI, una plataforma tapaba al personaje al empezar
        }
        if (!this.environment.obstacles || !this.environment.obstacles.length) {
            this._seedDefaultMap();
        }
        this._migrateLegacyY();
        this.resetFromMap();
    }

    // Mapas guardados con la convención vieja (altura +Y) quedarían bajo el
    // suelo con el render actual. Si detectamos plataformas con y > 0, se
    // invierte el signo de toda la elevación una sola vez.
    _migrateLegacyY() {
        const props = this.environment.obstacles || [];
        const legacy = props.some(o => o && o.pos && (o.pos.y || 0) > 0 &&
            (o.assetId === '__floor__' || o.type === 'Floor' || o.type === 'Platform'));
        if (!legacy) return;
        props.forEach(o => { if (o && o.pos && o.pos.y) o.pos.y = -Math.abs(o.pos.y); });
        if (typeof this.environment._rebuildBuckets === 'function') this.environment._rebuildBuckets();
        this.environment.saveMap();
    }

    // ── Spawn ────────────────────────────────────────────────────────────
    resetFromMap() {
        const sp = this.environment.getSpawnPoint();
        if (sp && sp.pos) {
            // pos.y está en coords de render (-arriba) → altura lógica = -pos.y
            this._spawnPos = { x: sp.pos.x, y: -(sp.pos.y || 0), z: sp.pos.z };
        } else {
            this._spawnPos = { x: 0, y: 0, z: 0 };
        }
        this._respawn();
    }

    _respawn() {
        this.playerPosition.x = this._spawnPos.x;
        this.playerPosition.y = this._spawnPos.y;
        this.playerPosition.z = this._spawnPos.z;
        this.playerVelocity   = { x: 0, y: 0, z: 0 };
        this._onGround  = false;
        this._deathFlash = 0;
    }

    // ── Update ───────────────────────────────────────────────────────────
    update(dt = 1/60) {
        super.update(dt);
        if (!this.input) return;

        // InputManager guarda e.code ('KeyW', 'Space', 'ShiftLeft'...), no caracteres.
        const k = (...codes) => this.input.keys && codes.some(c => this.input.keys[c]);

        const spd   = 260;
        const run   = k('ShiftLeft', 'ShiftRight');
        const speed = run ? spd * 1.6 : spd;
        const GRAV  = 980;
        const JUMP  = 520;

        const camYaw = this.camera.theta || 0;
        let moveX = 0, moveZ = 0;
        if (k('KeyW', 'ArrowUp'))    { moveX -= Math.sin(camYaw); moveZ -= Math.cos(camYaw); }
        if (k('KeyS', 'ArrowDown'))  { moveX += Math.sin(camYaw); moveZ += Math.cos(camYaw); }
        if (k('KeyA', 'ArrowLeft'))  { moveX -= Math.cos(camYaw); moveZ += Math.sin(camYaw); }
        if (k('KeyD', 'ArrowRight')) { moveX += Math.cos(camYaw); moveZ -= Math.sin(camYaw); }

        // Normalizar diagonal
        const mag = Math.sqrt(moveX * moveX + moveZ * moveZ);
        if (mag > 0.001) { moveX /= mag; moveZ /= mag; }

        // Física horizontal
        this.playerPosition.x += moveX * speed * dt;
        this.playerPosition.z += moveZ * speed * dt;
        if (mag > 0.001) this.playerRotation = Math.atan2(moveX, moveZ);

        // Colisión horizontal vs muros
        const col = this.environment.resolveCircleBlocksXZ(this.playerPosition.x, this.playerPosition.z, 22);
        this.playerPosition.x = col.x;
        this.playerPosition.z = col.z;

        // Gravedad + suelo de plataformas
        this.playerVelocity.y -= GRAV * dt;
        this.playerPosition.y += this.playerVelocity.y * dt;

        const groundY = this._platformHeightAt(this.playerPosition.x, this.playerPosition.z);
        if (this.playerPosition.y <= groundY) {
            this.playerPosition.y = groundY;
            this.playerVelocity.y = 0;
            this._onGround   = true;
            this._coyoteTime = 4;
        } else {
            this._onGround = false;
            if (this._coyoteTime > 0) this._coyoteTime--;
        }

        // Salto
        if (this._jumpCooldown > 0) this._jumpCooldown--;
        const jumpPressed = k('Space');
        if (jumpPressed && this._coyoteTime > 0 && this._jumpCooldown === 0) {
            this.playerVelocity.y = JUMP;
            this._onGround   = false;
            this._coyoteTime = 0;
            this._jumpCooldown = 12;
            if (typeof AGAudio !== 'undefined') AGAudio.play('jump');
        }

        // Fall death
        if (this.playerPosition.y < this._fallThresh) {
            this._deathFlash = 20;
            this._respawn();
        }
        if (this._deathFlash > 0) this._deathFlash--;

        // Objetivos
        this._updateObjectives();
        this._updateCollectibles();

        // Animación del personaje según estado físico
        if (this.character) {
            if (!this._onGround) {
                this.character.setState('JUMP_IDLE');
            } else if (mag > 0.001) {
                this.character.setState(run ? 'RUN' : 'WALK');
            } else {
                this.character.setState('IDLE');
            }
            this.character.update(dt, createVector(moveX * speed, 0, moveZ * speed), 0, this.playerRotation);
        }

        // Suavizar offset de cámara en Y
        this._camOffset += (this.playerPosition.y - this._camOffset) * 0.08;
    }

    // ── Plataforma más alta BAJO el jugador ─────────────────────────────
    // Solo considera plataformas que estén a o por debajo de la posición
    // actual del jugador (evita que plataformas superiores lo atrapen).
    //
    // La lógica del juego usa +Y = arriba; p5 WEBGL renderiza +Y = abajo.
    // Los props se guardan en coordenadas de RENDER (negativo = elevado),
    // así que la altura lógica es -pos.y.
    _platformHeightAt(x, z) {
        const BASE_Y = -5000; // sin plataforma = caer
        let best = BASE_Y;
        const playerFeet = this.playerPosition.y;
        for (const obj of this.environment._propObstacles) {
            if (!obj.pos || !obj.scale) continue;
            if (obj.assetId !== '__floor__' && obj.type !== 'Floor' && obj.type !== 'Platform') continue;
            const px = obj.pos.x, pz = obj.pos.z;
            const he = obj.collision && obj.collision.aabb && obj.collision.aabb.halfExtents;
            if (!he) continue;
            const hx = he.x, hz = he.z;
            if (x < px - hx || x > px + hx || z < pz - hz || z > pz + hz) continue;
            const top = -(obj.pos.y || 0);
            // Solo plataformas que estén a o por debajo del jugador (+4 unidades de tolerancia)
            if (top > playerFeet + 4) continue;
            if (top > best) best = top;
        }
        return best;
    }

    _updateObjectives() {
        if (!this.environment) return;
        const objectives = this.environment.getObjectives();
        const total = objectives.length;
        const wasDone = this.objectiveStatus.done;
        let completed = 0, anyNew = false;
        objectives.forEach(obj => {
            if (!obj.metadata) obj.metadata = { objectiveId: `obj_${obj.id}`, completed: false };
            if (!obj.metadata.completed) {
                const d = Math.sqrt(
                    Math.pow(this.playerPosition.x - obj.pos.x, 2) +
                    Math.pow(this.playerPosition.z - obj.pos.z, 2)
                );
                if (d <= this.objectiveCaptureRadius) {
                    obj.metadata.completed = true; anyNew = true;
                    this._emitGameEvent('antigravity-objective-complete', { objectiveId: obj.metadata.objectiveId });
                }
            }
            if (obj.metadata.completed) completed++;
        });
        if (anyNew) this.environment.saveMap();
        this.objectiveStatus = { total, completed, done: total > 0 && completed >= total };
        if (this.objectiveStatus.done && !wasDone) {
            this._emitGameEvent('antigravity-level-complete', {
                mode: 'PLATFORM', total, completed,
                mapId: (typeof MapService !== 'undefined') ? MapService.activeMapId('PLATFORM') : null
            });
        }
    }

    _updateCollectibles() {
        if (!this.environment) return;
        const gems = this.environment.getCollectibles();
        let collected = 0;
        gems.forEach(gem => {
            if (!gem.metadata) return;
            if (!gem.metadata.collected) {
                const d = Math.sqrt(
                    Math.pow(this.playerPosition.x - gem.pos.x, 2) +
                    Math.pow(this.playerPosition.z - gem.pos.z, 2)
                );
                if (d <= 50) {
                    gem.metadata.collected = true;
                    this._emitGameEvent('antigravity-collectible', { collectibleId: gem.metadata.collectibleId });
                }
            }
            if (gem.metadata.collected) collected++;
        });
        this.collectibleStatus = { total: gems.length, collected };
    }

    // ── Render ───────────────────────────────────────────────────────────
    draw() {
        // Cielo — azul-verde vibrante, energético
        background(18, 28, 44);
        this._drawBackdropGradient([44, 112, 196], [176, 222, 226]);

        // Iluminación de plataformas — fresca y nítida
        ambientLight(80, 90, 110);
        directionalLight(220, 240, 255, -0.4, 0.85, -0.3);
        directionalLight(80, 200, 140, 0.5, 0.3, 0.5);

        // Cámara sigue al jugador en Y suavizado (lógica +Y arriba → render -Y)
        const camTarget = { x: this.playerPosition.x, y: -this._camOffset, z: this.playerPosition.z };
        this.camera.update(createVector(camTarget.x, camTarget.y, camTarget.z), this.input && this.input.getMouseDelta ? this.input.getMouseDelta() : { x: 0, y: 0 }, this.environment._propObstacles);

        // Entorno (plataformas + props)
        this.environment.draw();

        // Personaje (la Y lógica se invierte para p5)
        if (this.character) {
            push();
            translate(this.playerPosition.x, -this.playerPosition.y, this.playerPosition.z);
            rotateY(this.playerRotation);
            this.character.display();
            pop();
        }

        // Flash de muerte — al final para quedar encima de la escena
        if (this._deathFlash > 0) {
            this._drawScreenFlash(220, 40, 40, Math.floor((this._deathFlash / 20) * 120));
        }
    }

    // ── Mapa default si PLATFORM está vacío ─────────────────────────────
    _seedDefaultMap() {
        if (typeof MapPresets !== 'undefined') {
            const p = MapPresets.getById('platform-sky-hop');
            if (p && window.__mapSelector) {
                window.__mapSelector.applyPreset(p);
                return;
            }
        }
        // Fallback inline — una secuencia de plataformas ascendentes
        const props = this._buildSkyHopMap();
        this.environment.updateData(props, { persist: true });
    }

    _buildSkyHopMap() {
        const props = [];
        let n = 0;
        const uid = () => `pf_${++n}`;
        const CELL = 160;

        const platform = (px, py, pz, w, d, color = '#3f5074') => {
            const id = uid();
            return {
                id, type: 'Group', assetId: '__floor__',
                emoji: '🟦', displayName: 'Platform', color,
                pos: { x: px, y: py, z: pz },
                rot: { x: 0, y: 0, z: 0 },
                scale: { x: w * 3.2, y: 0.16, z: d * 3.2 },
                metadata: { noDNA: true },
                children: [
                    { id: id + '_b', type: 'Cube', pos: { x: 0, y: 0, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 }, color },
                    { id: id + '_t', type: 'Cube', pos: { x: 0, y: -6, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.94, y: 0.55, z: 0.94 },
                      color: color === '#3f5074' ? '#4a6090' : '#7a9060' }
                ],
                collision: { type: 'none', aabb: { offset: { x: 0, y: 0, z: 0 }, halfExtents: { x: w * CELL / 2, y: 5, z: d * CELL / 2 } } }
            };
        };

        // Plataforma de spawn (grande y plana)
        props.push(platform(0, 0, 0, 3, 3));

        // Spawn
        props.push({
            id: uid(), type: 'Spawn', assetId: '__spawn__', emoji: '🚩', displayName: 'Spawn',
            pos: { x: 0, y: 0, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 },
            metadata: { role: 'player_spawn', noDNA: true },
            children: [{ id: uid()+'m', type: 'Cylinder', pos: { x: 0, y: -25, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.35, y: 1.1, z: 0.35 }, color: '#2f8fff' }],
            collision: { type: 'none', aabb: { offset: { x: 0, y: 0, z: 0 }, halfExtents: { x: 35, y: 35, z: 35 } } }
        });

        // Secuencia de plataformas ascendentes en espiral.
        // y = altura LÓGICA (+arriba); al construir el prop se invierte el signo
        // porque p5 WEBGL renderiza +Y hacia abajo.
        const sequence = [
            { x: 280, y: 60,  z: 0,    w: 2, d: 2, color: '#4a6090' },
            { x: 280, y: 120, z: -240, w: 2, d: 2, color: '#5a7050' },
            { x: 0,   y: 190, z: -320, w: 2, d: 2, color: '#4a6090' },
            { x: -280,y: 260, z: -180, w: 1, d: 2, color: '#5a7050' },
            { x: -320,y: 330, z: 80,   w: 2, d: 1, color: '#4a6090' },
            { x: -100,y: 410, z: 280,  w: 2, d: 2, color: '#5a7050' },
            { x: 200, y: 490, z: 200,  w: 2, d: 2, color: '#4a6090' },
            { x: 320, y: 570, z: 0,    w: 2, d: 2, color: '#5a7050' },
            { x: 0,   y: 650, z: -100, w: 3, d: 3, color: '#6a5090' }, // cumbre
        ];
        sequence.forEach(p => props.push(platform(p.x, -p.y, p.z, p.w, p.d, p.color)));

        // Gemas en algunas plataformas intermedias
        [2, 4, 6].forEach((i, j) => {
            const p = sequence[i];
            props.push({
                id: uid(), type: 'Collectible', assetId: '__collectible__', emoji: '💎', displayName: 'Collectible',
                pos: { x: p.x, y: -(p.y + 60), z: p.z },
                rot: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 },
                color: '#ffd24a',
                metadata: { role: 'collectible', collectibleId: `gem_pf_${j}`, collected: false, noDNA: true },
                collision: { type: 'trigger', aabb: { offset: { x: 0, y: 0, z: 0 }, halfExtents: { x: 40, y: 40, z: 40 } } }
            });
        });

        // Objetivo en la cima
        const top = sequence[sequence.length - 1];
        props.push({
            id: uid(), type: 'Objective', assetId: '__objective__', emoji: '⎈', displayName: 'Objective',
            pos: { x: top.x, y: -(top.y + 60), z: top.z },
            rot: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 },
            color: '#00f3ff',
            metadata: { objectiveId: 'obj_pf_summit', completed: false, noDNA: true },
            collision: { type: 'trigger', aabb: { offset: { x: 0, y: 0, z: 0 }, halfExtents: { x: 55, y: 55, z: 55 } } }
        });

        return props;
    }
}

if (typeof window !== 'undefined') {
    window.PlatformGame = PlatformGame;
    // Registrar factory en GameRegistry cuando esté disponible
    if (typeof GameRegistry !== 'undefined') {
        GameRegistry.setFactory('PLATFORM', () => new PlatformGame());
    }
}
