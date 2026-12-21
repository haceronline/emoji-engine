// src/games/urban_explorer/WalkerGame.js
// The Urban Explorer Game Mode (Original Biped Character)

class WalkerGame extends Game {
    constructor() {
        super();
        // Override World State
        this.playerPosition = createVector(0, 0, 0);
        this.playerRotation = 0;

        // Entity
        // CONFIG is global
        this.character = new Character(CONFIG);

        // Environment Props
        this.environment = new Environment('WALKER');
        this.walkSpeed = 120;
        this.runSpeed = 260;
        this.objectiveCaptureRadius = 90;
        this.objectiveStatus = { total: 0, completed: 0, done: false };
        this.collectibleStatus = { total: 0, collected: 0 };
        this.collectibleCaptureRadius = 70;
        this._velocity = createVector(0, 0, 0);
        this.playerColliderRadius = 34;
        this._collisionTogglePressed = false;
        this._triggerInside = new Set();
        this._nextTriggerSet = new Set();
        this._interactPressed = false;
        // One-shot action override (CELEBRATE / PICKUP). While the timer runs
        // and the player stays still, locomotion state control is suspended.
        this._actionState = null;
        this._actionTimer = 0;
        this._nearInteriorDoorId = null;
        this._debugTriggerLogs = false;
        this._interiorState = {
            active: false,
            doorId: null,
            exteriorSnapshot: null,
            exteriorPlayer: null
        };

        // Load Saved Map (Handled by Environment now)
        // this.loadSavedMap();
    }

    init() {
        super.init();
        this.resetFromMap();
        this._syncNPCs();
    }

    // Build NPC instances from the map's NPC markers (reusing instances by id
    // so patrol state survives a map refresh that keeps the same markers).
    _syncNPCs() {
        if (!this._npcs) this._npcs = [];
        if (!this.environment || typeof this.environment.getNPCs !== 'function') { this._npcs = []; return; }
        const markers = this.environment.getNPCs();
        const byId = {};
        this._npcs.forEach((n) => { byId[n.id] = n; });
        const next = [];
        markers.forEach((m) => {
            const id = (m.metadata && m.metadata.npcId) ? m.metadata.npcId : m.id;
            const pos = m.pos || { x: 0, y: 0, z: 0 };
            let npc = byId[id];
            if (!npc && typeof NPC !== 'undefined') {
                npc = new NPC({ id, x: pos.x, z: pos.z, color: m.color || '#e2b06a' });
            } else if (npc) {
                npc.home.set(pos.x, 0, pos.z);
            }
            if (npc) next.push(npc);
        });
        this._npcs = next;
    }

    _updateNPCs(dt) {
        if (!this._npcs || !this._npcs.length) return;
        const getH = (x, z) => this.getFloorHeightAt(x, z);
        this._npcs.forEach((npc) => npc.update(dt, this.playerPosition, getH));
    }

    getFloorHeightAt(x, z) {
        return this.environment.getHeightAt(x, z);
    }

    update(dt = 1 / 60) {
        // Base update (Input)
        super.update(dt);

        // Game Logic
        let moveInput = this.input.getAxisInput();
        let isMoving = moveInput.magSq() > 0.01 && !this.input.getWave();

        // SFX: jump on the press edge.
        const jumpNow = this.input.getJump();
        if (jumpNow && !this._jumpPrev && typeof AGAudio !== 'undefined') AGAudio.play('jump');
        this._jumpPrev = jumpNow;

        let velocity = this._velocity;
        velocity.set(0, 0, 0);

        if (isMoving) {
            let speed = this.input.getRun() ? this.runSpeed : this.walkSpeed;
            // Camera is inherited from Game
            let inputAngle = atan2(moveInput.x, moveInput.y);
            let worldAngle = this.camera.theta + Math.PI - inputAngle;

            let vx = speed * sin(worldAngle);
            let vz = speed * cos(worldAngle);
            velocity.set(vx, 0, vz);

            const nextX = this.playerPosition.x + vx * dt;
            const nextZ = this.playerPosition.z + vz * dt;
            const resolved = this.environment.resolveCircleBlocksXZ(nextX, nextZ, this.playerColliderRadius);
            this.playerPosition.x = resolved.x;
            this.playerPosition.z = resolved.z;

            // Smooth Rotation
            let targetRot = worldAngle;
            let isBackwards = (moveInput.y < -0.8 && abs(moveInput.x) < 0.4);
            if (isBackwards) targetRot = worldAngle + Math.PI;

            let diff = targetRot - this.playerRotation;
            while (diff < -PI) diff += TWO_PI;
            while (diff > PI) diff -= TWO_PI;
            const rotLerp = 1 - Math.exp(-10 * dt);
            this.playerRotation += diff * rotLerp;

            if (!this.disableStateControl) {
                // State Logic
                let targetState = 'WALK';
                if (this.input.getRun()) targetState = 'RUN';
                if (this.input.getJump()) targetState = 'JUMP_IDLE'; // Simplified for now

                // BACKWARD Logic
                // If moving backwards (s key), reverse animation
                if (isBackwards) {
                    this.character.animator.timeScale = -1.0;
                } else {
                    this.character.animator.timeScale = 1.0;
                }

                this.character.setState(targetState);
            }
        } else {
            if (!this.disableStateControl) {
                // Reset Speed when idle
                this.character.animator.timeScale = 1.0;

                let targetState = 'IDLE';
                if (this.input.getJump()) targetState = 'JUMP_IDLE';

                // Action override: one-shots (celebrate/pickup) win over idle,
                // then dance while F is held. Jump cancels everything.
                if (targetState === 'IDLE') {
                    if (this._actionTimer > 0) {
                        this._actionTimer -= dt;
                        targetState = this._actionState;
                    } else if (this.input.getDance && this.input.getDance()) {
                        const emote = CONFIG.settings && CONFIG.settings.emote;
                        targetState = this.character.animator.clips[emote] ? emote : 'DANCE';
                    }
                }

                this.character.setState(targetState);
            }
        }

        // Moving or jumping cancels any pending action one-shot.
        if (isMoving || this.input.getJump()) this._actionTimer = 0;

        // Match locomotion cycle speed to world speed to reduce foot sliding.
        const worldSpeed = Math.sqrt(velocity.x * velocity.x + velocity.z * velocity.z);
        const walkStride = Math.max(1, CONFIG.animation.stepLength * 2);
        const runStride = Math.max(1, CONFIG.animation.stepLength * 2 * 1.6);
        const clipBaseOmega = this.character.physics.state === 'RUN' ? 10.0 : 4.0;
        const stride = this.character.physics.state === 'RUN' ? runStride : walkStride;
        const desiredOmega = (stride > 0) ? (TWO_PI * (worldSpeed / stride)) : clipBaseOmega;
        let autoScale = desiredOmega / clipBaseOmega;
        autoScale = constrain(autoScale, 0.35, 2.5);
        const backwards = (moveInput.y < -0.8 && abs(moveInput.x) < 0.4);
        if (isMoving) this.character.animator.timeScale = backwards ? -autoScale : autoScale;

        // Gravity / Ground Snapping
        let groundH = this.getFloorHeightAt(this.playerPosition.x, this.playerPosition.z);
        // Soft snap or hard snap? Hard snap for now to prevent sinking.
        this.playerPosition.y = groundH;

        // Update Character (Animation)
        // Pass 0 as groundHeight because we have already moved the Root to the Ground level.
        // The Animation Clip calculates relative to Root.
        this.character.update(dt, velocity, 0, this.playerRotation);

        if (this.input.keys && this.input.keys['KeyK']) {
            if (!this._collisionTogglePressed && this.environment && this.environment.toggleCollisionDebug) {
                this.environment.toggleCollisionDebug();
            }
            this._collisionTogglePressed = true;
        } else {
            this._collisionTogglePressed = false;
        }

        const triggerHits = this.environment.collectTriggerHitsXZ(this.playerPosition.x, this.playerPosition.z, this.playerColliderRadius);
        const nextTriggerSet = this._nextTriggerSet;
        nextTriggerSet.clear();
        for (let i = 0; i < triggerHits.length; i++) nextTriggerSet.add(triggerHits[i]);
        this._nearInteriorDoorId = null;
        nextTriggerSet.forEach((id) => {
            if (!this._nearInteriorDoorId && this.environment.hasInteriorDoorId(id)) this._nearInteriorDoorId = id;
        });

        nextTriggerSet.forEach((id) => {
            if (!this._triggerInside.has(id)) {
                window.__agLastTriggerHit = id;
                if (this._debugTriggerLogs) console.log(`[PLAY] Trigger entered: ${id}`);
            }
        });
        this._triggerInside.clear();
        nextTriggerSet.forEach((id) => this._triggerInside.add(id));

        if (this.input.keys && this.input.keys['KeyE']) {
            if (!this._interactPressed) {
                if (this._interiorState.active) this.exitInterior();
                else if (this._nearInteriorDoorId) this.enterInterior(this._nearInteriorDoorId);
            }
            this._interactPressed = true;
        } else {
            this._interactPressed = false;
        }

        this._updateObjectives();
        this._updateCollectibles();
        this._updateNPCs(dt);
        this.camera.update(this.playerPosition, this.input.getMouseDelta(), this.environment._propObstacles);
    }

    _updateCollectibles() {
        if (!this.environment || typeof this.environment.getCollectibles !== 'function') return;
        const gems = this.environment.getCollectibles();
        let collected = 0;
        let anyNew = false;
        gems.forEach((gem) => {
            if (!gem.metadata) gem.metadata = { collected: false };
            const pos = gem.pos || { x: 0, y: 0, z: 0 };
            if (!gem.metadata.collected) {
                const d = dist(this.playerPosition.x, this.playerPosition.z, pos.x, pos.z);
                if (d <= this.collectibleCaptureRadius) {
                    gem.metadata.collected = true;
                    anyNew = true;
                    if (typeof AGAudio !== 'undefined') AGAudio.play('collect');
                    this._playAction('PICKUP', 0.65);
                    this._emitGameEvent('antigravity-collectible', { collectibleId: gem.metadata.collectibleId });
                }
            }
            if (gem.metadata.collected) collected += 1;
        });
        if (anyNew) this.environment.saveMap();
        this.collectibleStatus.total = gems.length;
        this.collectibleStatus.collected = collected;
    }

    // Vertical gradient backdrop — drawn in screen space before the 3D scene
    // so it sits behind everything. Falls back to a flat fill if anything is
    // unavailable. Colors come from CONFIG.colors.sky (themeable).
    _drawSky() {
        const sky = (typeof CONFIG !== 'undefined' && CONFIG.colors && CONFIG.colors.sky)
            ? CONFIG.colors.sky
            : { topR: 26, topG: 32, topB: 48, botR: 58, botG: 54, botB: 70 };
        // Base clear (covers any gaps / depth)
        background((sky.topR + sky.botR) / 2, (sky.topG + sky.botG) / 2, (sky.topB + sky.botB) / 2);
        this._drawBackdropGradient([sky.topR, sky.topG, sky.topB], [sky.botR, sky.botG, sky.botB]);
    }

    draw() {
        this._drawSky();
        const obstacleCount = (this.environment && this.environment.obstacles) ? this.environment.obstacles.length : 0;
        if (typeof window !== 'undefined') {
            if (obstacleCount >= 120) window.__agRenderQuality = 'LOW';
            else if (obstacleCount >= 70) window.__agRenderQuality = 'MEDIUM';
            else window.__agRenderQuality = 'HIGH';
        }

        // ── Cinematic lighting ──────────────────────────────────────────────
        // Lower ambient so geometry keeps its form; a warm key light from the
        // upper-right + a cool fill from the left reads as "golden hour".
        ambientLight(95, 100, 118);
        directionalLight(255, 244, 214, -0.5, 0.85, -0.35);   // warm key (sun)
        directionalLight(120, 150, 200, 0.6, 0.4, 0.5);        // cool fill (sky bounce)
        if (obstacleCount < 120) {
            // Soft warm rim light that follows the player → keeps the hero lit.
            pointLight(255, 226, 196, this.playerPosition.x, -320, this.playerPosition.z + 260);
        }

        // Draw Static Environment
        this.environment.draw();

        // Draw Character
        push();
        translate(this.playerPosition.x, this.playerPosition.y, this.playerPosition.z);
        rotateY(this.playerRotation); // Face Movement direction (PI offset removed)
        this.character.display();
        pop();

        // Draw NPCs
        if (this._npcs && this._npcs.length) {
            for (let npc of this._npcs) npc.display();
        }

        this._drawObjectiveHud();
        this._drawInteractionHud();
    }

    // Interface for Map Editor
    updateMapData(mapData) {
        if (this.environment) {
            this.environment.updateData(mapData);
            this.objectiveStatus = { total: 0, completed: 0, done: false };
            this.resetFromMap();
            this._syncNPCs();
        }
    }

    resetFromMap() {
        if (!this.environment || typeof this.environment.getSpawnPoint !== 'function') return;
        const spawn = this.environment.getSpawnPoint();
        if (!spawn || !spawn.pos) return;
        this.playerPosition.x = Number(spawn.pos.x) || 0;
        this.playerPosition.z = Number(spawn.pos.z) || 0;
        this.playerPosition.y = this.getFloorHeightAt(this.playerPosition.x, this.playerPosition.z);
    }

    _updateObjectives() {
        if (!this.environment || typeof this.environment.getObjectives !== 'function') return;
        const objectives = this.environment.getObjectives();
        let total = objectives.length;
        let completed = 0;

        const wasDone = this.objectiveStatus.done;
        let anyNewlyCompleted = false;
        objectives.forEach((obj) => {
            if (!obj.metadata) obj.metadata = { objectiveId: `obj_${obj.id || Math.random()}`, completed: false };
            const pos = obj.pos || { x: 0, y: 0, z: 0 };
            if (!obj.metadata.completed) {
                const d = dist(this.playerPosition.x, this.playerPosition.z, pos.x, pos.z);
                if (d <= this.objectiveCaptureRadius) {
                    obj.metadata.completed = true;
                    anyNewlyCompleted = true;
                    this._playAction('CELEBRATE', 1.6);
                    this._emitGameEvent('antigravity-objective-complete', {
                        objectiveId: obj.metadata.objectiveId,
                        pos: { x: pos.x, y: pos.y, z: pos.z }
                    });
                }
            }
            if (obj.metadata.completed) completed += 1;
        });
        // Persist only once per capture event — not on every frame after completion.
        if (anyNewlyCompleted) this.environment.saveMap();

        this.objectiveStatus.total = total;
        this.objectiveStatus.completed = completed;
        this.objectiveStatus.done = total > 0 && completed >= total;

        // Fire the level-complete event exactly once, on the transition.
        if (this.objectiveStatus.done && !wasDone) {
            this._emitGameEvent('antigravity-level-complete', {
                mode: 'WALKER',
                total: total,
                completed: completed,
                mapId: (typeof MapService !== 'undefined' && typeof MapService.activeMapId === 'function') ? MapService.activeMapId('WALKER') : null
            });
        }
    }

    // Queue a one-shot action animation. CELEBRATE outranks PICKUP so reaching
    // an objective while grabbing a gem shows the celebration, not the bend.
    _playAction(state, duration) {
        if (!this.character || !this.character.animator || !this.character.animator.clips[state]) return;
        if (this._actionState === 'CELEBRATE' && this._actionTimer > 0 && state !== 'CELEBRATE') return;
        this._actionState = state;
        this._actionTimer = duration;
    }

    _emitGameEvent(name, detail) {
        if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
            window.dispatchEvent(new CustomEvent(name, { detail: detail || {} }));
        }
    }

    _drawObjectiveHud() {
        // When the DOM HUD (PlayHUD) is mounted it owns the objective display.
        if (typeof window !== 'undefined' && window.__agDomHud) return;
        const total = this.objectiveStatus.total || 0;
        if (total <= 0) return;

        push();
        resetMatrix();
        translate(-width / 2 + 18, -height / 2 + 28);
        fill('#c8f5ff');
        textAlign(LEFT, TOP);
        textSize(13);
        text(AGI18n.t('Objectives'), 10, 10);

        const done = this.objectiveStatus.completed || 0;
        const line = `${done}/${total} reached`;
        fill(this.objectiveStatus.done ? '#77ff99' : '#ffffff');
        textSize(12);
        text(AGI18n.t(line), 10, 34);
        pop();
    }

    _drawInteractionHud() {
        const canInteract = !!this._nearInteriorDoorId || this._interiorState.active;
        if (!canInteract) return;
        push();
        resetMatrix();
        fill('#d9ecff');
        textAlign(CENTER, TOP);
        textSize(12);
        const label = this._interiorState.active ? 'Press E to exit interior' : 'Press E to enter interior';
        text(AGI18n.t(label), 0, -height / 2 + 18);
        pop();
    }

    enterInterior(doorId) {
        if (!doorId || this._interiorState.active || !this.environment) return false;
        const door = this.environment.getInteriorDoorById(doorId);
        if (!door || !door.pos) return false;

        this._interiorState.active = true;
        this._interiorState.doorId = doorId;
        this._interiorState.exteriorSnapshot = JSON.parse(JSON.stringify(this.environment.obstacles || []));
        this._interiorState.exteriorPlayer = {
            x: this.playerPosition.x,
            y: this.playerPosition.y,
            z: this.playerPosition.z
        };

        const interior = this._buildInteriorSnapshot(door);
        this.environment.updateData(interior, { persist: false });
        this.resetFromMap();
        this._triggerInside.clear();
        this._nearInteriorDoorId = null;
        return true;
    }

    exitInterior() {
        if (!this._interiorState.active || !this.environment) return false;
        const snapshot = this._interiorState.exteriorSnapshot || [];
        this.environment.updateData(snapshot, { persist: false });

        const prev = this._interiorState.exteriorPlayer || { x: 0, y: 0, z: 0 };
        this.playerPosition.x = prev.x;
        this.playerPosition.z = prev.z;
        this.playerPosition.y = this.getFloorHeightAt(prev.x, prev.z);

        this._interiorState.active = false;
        this._interiorState.doorId = null;
        this._interiorState.exteriorSnapshot = null;
        this._interiorState.exteriorPlayer = null;
        this._triggerInside.clear();
        this._nearInteriorDoorId = null;
        return true;
    }

    _buildInteriorSnapshot(door) {
        const centerX = 0;
        const centerZ = 0;
        const half = 360;
        const wallThick = 40;
        const wallH = 180;
        const floorY = 0;
        const wallColor = '#70839b';
        const floorColor = '#2b3341';

        const makeBlock = (id, x, z, sx, sy, sz, colorHex) => ({
            id,
            type: 'Group',
            assetId: '__interior_block__',
            pos: { x, y: floorY, z },
            rot: { x: 0, y: 0, z: 0 },
            scale: { x: sx, y: sy, z: sz },
            color: colorHex,
            children: [{
                id: `${id}_mesh`,
                type: 'Cube',
                pos: { x: 0, y: 0, z: 0 },
                rot: { x: 0, y: 0, z: 0 },
                scale: { x: 1, y: 1, z: 1 },
                color: colorHex
            }]
        });

        const floor = makeBlock('interior_floor', centerX, centerZ, 16, 0.08, 16, floorColor);
        floor.collision = {
            type: 'none',
            aabb: { offset: { x: 0, y: 0, z: 0 }, halfExtents: { x: half, y: 5, z: half } }
        };

        const north = makeBlock('interior_wall_n', centerX, centerZ - half, 16, 2.2, wallThick / 50, wallColor);
        const south = makeBlock('interior_wall_s', centerX, centerZ + half, 16, 2.2, wallThick / 50, wallColor);
        const west = makeBlock('interior_wall_w', centerX - half, centerZ, wallThick / 50, 2.2, 16, wallColor);
        const east = makeBlock('interior_wall_e', centerX + half, centerZ, wallThick / 50, 2.2, 16, wallColor);
        [north, south, west, east].forEach((wall) => {
            wall.collision = {
                type: 'block',
                aabb: { offset: { x: 0, y: 0, z: 0 }, halfExtents: { x: (wall.scale.x * 50) / 2, y: wallH / 2, z: (wall.scale.z * 50) / 2 } }
            };
        });

        const spawn = {
            id: 'interior_spawn',
            type: 'Spawn',
            assetId: '__spawn__',
            pos: { x: centerX, y: 0, z: 140 },
            rot: { x: 0, y: 0, z: 0 },
            scale: { x: 1, y: 1, z: 1 },
            metadata: { role: 'player_spawn' },
            collision: {
                type: 'none',
                aabb: { offset: { x: 0, y: 0, z: 0 }, halfExtents: { x: 30, y: 30, z: 30 } }
            }
        };

        const exitDoor = {
            id: 'interior_exit_door',
            type: 'InteriorDoor',
            assetId: '__interior_door__',
            pos: { x: centerX, y: 0, z: half - 55 },
            rot: { x: 0, y: 0, z: 0 },
            scale: { x: 1, y: 1, z: 1 },
            color: '#5c6c82',
            metadata: {
                role: 'interior_exit',
                sourceDoorId: door.id
            },
            collision: {
                type: 'trigger',
                aabb: { offset: { x: 0, y: 0, z: 0 }, halfExtents: { x: 55, y: 80, z: 35 } }
            }
        };

        return [floor, north, south, west, east, spawn, exitDoor];
    }
}
