// src/games/stealth/StealthGame.js
// Modo STEALTH: infiltra sin ser detectado por los NPCs.
//
// Mecánicas nuevas vs WalkerGame:
//   - Cada NPC proyecta un cono de visión hacia adelante (ángulo 60°, largo 320u)
//   - Si el jugador entra en el cono de un NPC → estado DETECTED → restart
//   - El jugador se mueve más despacio (sigilo), puede agacharse (Ctrl) para ser
//     invisible a NPCs alejados (>180u)
//   - HUD muestra estado SAFE / ALERT / DETECTED con barra de detección
//   - El objetivo es llegar al marcador sin ser detectado

class StealthGame extends Game {
    constructor() {
        super();
        this.environment  = new Environment('STEALTH');
        this.character    = null;
        this.camera       = new OrbitCamera();

        this.playerPosition = { x: 0, y: 0, z: 0 };
        this.playerRotation = 0;
        this._spawnPos      = { x: 0, y: 0, z: 0 };
        this._crouching     = false;

        this.objectiveStatus   = { total: 0, completed: 0, done: false };
        this.collectibleStatus = { total: 0, collected: 0 };
        this.objectiveCaptureRadius = 65;

        // ── Estado de detección ────────────────────────────────────────
        this.detectionLevel = 0;      // 0..100
        this.detectionState = 'SAFE'; // SAFE | ALERT | DETECTED
        this._detectFlash   = 0;      // frames de flash rojo al ser detectado

        this._emitGameEvent = WalkerGame.prototype._emitGameEvent;
    }

    init() {
        super.init();
        // Subido desde radius=560/phi=2.0: quedaba casi a la altura de los
        // ojos, sin ver los conos de visión de los guardias hasta estar
        // encima de ellos. Más alto + más lejos da margen de reacción.
        if (this.camera) {
            this.camera.radius = 600;
            this.camera.phi    = 2.15;
            this.camera.theta  = Math.PI;
        }
        if (!this.environment.obstacles || !this.environment.obstacles.length) {
            this._seedDefaultMap();
        }
        this.resetFromMap();
        this._buildDetectionHUD();
    }

    resetFromMap() {
        const sp = this.environment.getSpawnPoint();
        if (sp && sp.pos) {
            this._spawnPos = { x: sp.pos.x, y: 0, z: sp.pos.z };
        } else {
            this._spawnPos = { x: 0, y: 0, z: 0 };
        }
        this._respawn();
    }

    _respawn() {
        this.playerPosition.x = this._spawnPos.x;
        this.playerPosition.y = this._spawnPos.y;
        this.playerPosition.z = this._spawnPos.z;
        this.detectionLevel   = 0;
        this.detectionState   = 'SAFE';
        this._detectFlash     = 0;
        this._updateDetectionHUD();
    }

    // ── Update ─────────────────────────────────────────────────────────
    update(dt = 1/60) {
        super.update(dt);
        if (!this.input) return;
        if (this.detectionState === 'DETECTED') { this._detectFlash--; if (this._detectFlash <= 0) this._respawn(); return; }

        // InputManager guarda e.code ('KeyW', 'ControlLeft'...), no caracteres.
        const k = (...codes) => this.input.keys && codes.some(c => this.input.keys[c]);
        this._crouching = k('ControlLeft', 'ControlRight', 'KeyC');
        const spd = this._crouching ? 80 : 150;   // sigilo = más lento

        const camYaw = this.camera.theta || 0;
        let mx = 0, mz = 0;
        if (k('KeyW', 'ArrowUp'))    { mx -= Math.sin(camYaw); mz -= Math.cos(camYaw); }
        if (k('KeyS', 'ArrowDown'))  { mx += Math.sin(camYaw); mz += Math.cos(camYaw); }
        if (k('KeyA', 'ArrowLeft'))  { mx -= Math.cos(camYaw); mz += Math.sin(camYaw); }
        if (k('KeyD', 'ArrowRight')) { mx += Math.cos(camYaw); mz -= Math.sin(camYaw); }
        const mag = Math.sqrt(mx*mx + mz*mz);
        if (mag > 0.001) { mx /= mag; mz /= mag; this.playerRotation = Math.atan2(mx, mz); }
        this.playerPosition.x += mx * spd * dt;
        this.playerPosition.z += mz * spd * dt;

        const col = this.environment.resolveCircleBlocksXZ(this.playerPosition.x, this.playerPosition.z, 22);
        this.playerPosition.x = col.x;
        this.playerPosition.z = col.z;

        // Animación del personaje (caminar lento de sigilo / idle)
        if (this.character) {
            this.character.setState(mag > 0.001 ? 'WALK' : 'IDLE');
            this.character.animator.timeScale = this._crouching ? 0.7 : 1.0;
            this.character.update(dt, createVector(mx * spd, 0, mz * spd), 0, this.playerRotation);
        }

        this.camera.update(
            createVector(this.playerPosition.x, this.playerPosition.y, this.playerPosition.z),
            this.input.getMouseDelta ? this.input.getMouseDelta() : { x: 0, y: 0 }
        );

        this._updateGuards(dt);
        this._updateDetection();
        this._updateObjectives();
        this._updateCollectibles();
    }

    // ── Patrulla: los guardias barren su cono de visión de lado a lado ──
    // Cada guardia oscila ±36° alrededor de su orientación original, con una
    // fase distinta para que no miren todos al mismo tiempo. Tanto la detección
    // como el dibujo del cono leen npc.rot.y, así que ambos quedan en sync.
    _updateGuards(dt) {
        const npcs = this.environment.getNPCs ? this.environment.getNPCs() : [];
        this._guardClock = (this._guardClock || 0) + dt;
        npcs.forEach((npc, i) => {
            if (!npc || !npc.rot) return;
            if (npc._baseFacing === undefined) npc._baseFacing = npc.rot.y || 0;
            npc.rot.y = npc._baseFacing + Math.sin(this._guardClock * 0.7 + i * 1.7) * (Math.PI / 5);
        });
    }

    // ── Detección: NPC cono de visión ──────────────────────────────────
    _updateDetection() {
        const npcs = this.environment.getNPCs ? this.environment.getNPCs() : [];
        const CONE_ANGLE  = Math.PI / 3;   // 60°
        const CONE_RANGE  = 320;
        const CROUCH_INVIS= 180;           // agachado invisible a >180u

        let maxExposure = 0;

        npcs.forEach(npc => {
            if (!npc || !npc.pos) return;
            const dx = this.playerPosition.x - npc.pos.x;
            const dz = this.playerPosition.z - npc.pos.z;
            const dist = Math.sqrt(dx*dx + dz*dz);
            if (dist > CONE_RANGE) return;
            if (this._crouching && dist > CROUCH_INVIS) return;

            // Ángulo del NPC (usa su rot.y si existe, sino patrulla en X/Z)
            const npcFacing = (npc.rot && npc.rot.y) ? npc.rot.y : 0;
            const angleToPlayer = Math.atan2(dx, dz);
            let delta = Math.abs(angleToPlayer - npcFacing);
            if (delta > Math.PI) delta = Math.PI * 2 - delta;

            if (delta <= CONE_ANGLE / 2) {
                const exposure = (1 - dist / CONE_RANGE) * (1 - delta / (CONE_ANGLE / 2));
                maxExposure = Math.max(maxExposure, exposure);
            }
        });

        if (maxExposure > 0) {
            this.detectionLevel = Math.min(100, this.detectionLevel + maxExposure * 180 * (1/60));
        } else {
            this.detectionLevel = Math.max(0, this.detectionLevel - 40 * (1/60));
        }

        const prev = this.detectionState;
        if      (this.detectionLevel >= 100) this.detectionState = 'DETECTED';
        else if (this.detectionLevel > 30)   this.detectionState = 'ALERT';
        else                                  this.detectionState = 'SAFE';

        if (this.detectionState === 'DETECTED' && prev !== 'DETECTED') {
            this._detectFlash = 50;
            this._emitGameEvent('antigravity-stealth-detected', {});
        }
        this._updateDetectionHUD();
    }

    _updateObjectives() {
        if (!this.environment) return;
        const objectives = this.environment.getObjectives();
        const total = objectives.length;
        const wasDone = this.objectiveStatus.done;
        let completed = 0;
        objectives.forEach(obj => {
            if (!obj.metadata) obj.metadata = { objectiveId: `obj_${obj.id}`, completed: false };
            if (!obj.metadata.completed) {
                const d = Math.sqrt(
                    Math.pow(this.playerPosition.x - obj.pos.x, 2) +
                    Math.pow(this.playerPosition.z - obj.pos.z, 2)
                );
                if (d <= this.objectiveCaptureRadius) {
                    obj.metadata.completed = true;
                    this._emitGameEvent('antigravity-objective-complete', { objectiveId: obj.metadata.objectiveId });
                }
            }
            if (obj.metadata.completed) completed++;
        });
        this.objectiveStatus = { total, completed, done: total > 0 && completed >= total };
        if (this.objectiveStatus.done && !wasDone) {
            this._emitGameEvent('antigravity-level-complete', {
                mode: 'STEALTH', total, completed,
                mapId: (typeof MapService !== 'undefined') ? MapService.activeMapId('STEALTH') : null
            });
        }
    }

    _updateCollectibles() {
        if (!this.environment) return;
        const gems = this.environment.getCollectibles();
        let collected = 0;
        gems.forEach(gem => {
            if (!gem.metadata || gem.metadata.collected) { if (gem.metadata && gem.metadata.collected) collected++; return; }
            const d = Math.sqrt(Math.pow(this.playerPosition.x - gem.pos.x, 2) + Math.pow(this.playerPosition.z - gem.pos.z, 2));
            if (d <= 50) { gem.metadata.collected = true; this._emitGameEvent('antigravity-collectible', { collectibleId: gem.metadata.collectibleId }); collected++; }
        });
        this.collectibleStatus = { total: gems.length, collected };
    }

    // ── Render ─────────────────────────────────────────────────────────
    draw() {
        background(8, 8, 14);
        this._drawBackdropGradient([8, 10, 28], [54, 46, 98]);

        // Iluminación oscura y tensa
        ambientLight(55, 55, 70);
        directionalLight(140, 130, 180, -0.4, 0.9, -0.2);
        directionalLight(80, 60, 120, 0.5, 0.2, 0.5);

        // Dibujar conos de visión en el suelo
        this._drawVisionCones();

        this.environment.draw();

        if (this.character) {
            push();
            translate(this.playerPosition.x, this.playerPosition.y, this.playerPosition.z);
            if (this._crouching) scale(1, 0.65, 1);  // achatar el personaje agachado
            rotateY(this.playerRotation);
            this.character.display();
            pop();
        }

        // Flash de detección — al final para quedar encima de la escena
        if (this._detectFlash > 0 && this.detectionState === 'DETECTED') {
            this._drawScreenFlash(200, 20, 20, Math.floor((this._detectFlash / 50) * 140));
        }
    }

    _drawVisionCones() {
        const npcs = this.environment.getNPCs ? this.environment.getNPCs() : [];
        const CONE_ANGLE = Math.PI / 3;
        const CONE_RANGE = 320;

        npcs.forEach(npc => {
            if (!npc || !npc.pos) return;
            const facing = (npc.rot && npc.rot.y) ? npc.rot.y : 0;
            const steps  = 12;

            push();
            translate(npc.pos.x, -2, npc.pos.z);
            rotateX(Math.PI / 2);
            noStroke();

            // Color del cono según nivel de alerta del jugador cerca de este NPC
            const dx = this.playerPosition.x - npc.pos.x;
            const dz = this.playerPosition.z - npc.pos.z;
            const dist = Math.sqrt(dx*dx + dz*dz);
            const alert = dist < CONE_RANGE && this.detectionLevel > 30;
            const col   = alert ? [255, 60, 60, 80] : [255, 220, 60, 50];

            fill(col[0], col[1], col[2], col[3]);
            beginShape(TRIANGLE_FAN);
            vertex(0, 0, 0);
            for (let i = 0; i <= steps; i++) {
                const a = facing - CONE_ANGLE / 2 + (CONE_ANGLE / steps) * i;
                vertex(Math.sin(a) * CONE_RANGE, Math.cos(a) * CONE_RANGE, 0);
            }
            endShape();
            pop();
        });
    }

    // ── Detection HUD ──────────────────────────────────────────────────
    _buildDetectionHUD() {
        if (document.getElementById('stealth-hud')) return;
        const hud = document.createElement('div');
        hud.id = 'stealth-hud';
        hud.style.cssText = `
            position:absolute; bottom:60px; left:50%; transform:translateX(-50%);
            display:flex; flex-direction:column; align-items:center; gap:4px;
            pointer-events:none; z-index:860;
            font-family:var(--ag-font-display,monospace);
        `;
        hud.innerHTML = `
            <div id="stealth-state" style="font-size:10px;letter-spacing:.12em;text-transform:uppercase;
                color:#6dffa6;transition:color .2s;">SAFE</div>
            <div style="width:120px;height:4px;background:rgba(255,255,255,.12);border-radius:2px;">
                <div id="stealth-bar" style="height:100%;width:0%;border-radius:2px;
                    background:#6dffa6;transition:width .15s,background .2s;"></div>
            </div>
        `;
        document.body.appendChild(hud);
    }

    _updateDetectionHUD() {
        const stateEl = document.getElementById('stealth-state');
        const barEl   = document.getElementById('stealth-bar');
        if (!stateEl || !barEl) return;
        const colors = { SAFE: '#6dffa6', ALERT: '#ffd479', DETECTED: '#ff4444' };
        stateEl.textContent  = this.detectionState;
        stateEl.style.color  = colors[this.detectionState] || '#6dffa6';
        barEl.style.width    = `${Math.min(100, this.detectionLevel)}%`;
        barEl.style.background = colors[this.detectionState] || '#6dffa6';
    }

    dispose() {
        const hud = document.getElementById('stealth-hud');
        if (hud) hud.remove();
        super.dispose();
    }

    // ── Mapa default ───────────────────────────────────────────────────
    _seedDefaultMap() {
        this.environment.updateData(this._buildStealthMap(), { persist: true });
    }

    _buildStealthMap() {
        const props = []; let n = 0;
        const uid = () => `st_${++n}`;
        const CELL = 160;

        const floor = (x, y, z, w, d) => {
            const id = uid();
            return { id, type:'Group', assetId:'__floor__', emoji:'🟦', displayName:'Floor', color:'#2a2a38',
                pos:{x,y,z}, rot:{x:0,y:0,z:0}, scale:{x:w*3.2,y:0.16,z:d*3.2},
                metadata:{noDNA:true},
                children:[
                    {id:id+'_b',type:'Cube',pos:{x:0,y:0,z:0},rot:{x:0,y:0,z:0},scale:{x:1,y:1,z:1},color:'#2a2a38'},
                    {id:id+'_t',type:'Cube',pos:{x:0,y:-6,z:0},rot:{x:0,y:0,z:0},scale:{x:0.94,y:0.55,z:0.94},color:'#353548'}
                ],
                collision:{type:'none',aabb:{offset:{x:0,y:0,z:0},halfExtents:{x:w*CELL/2,y:5,z:d*CELL/2}}}
            };
        };
        const wall = (x, z, sx, sz) => {
            const id = uid();
            return { id, type:'Group', assetId:'__wall__', emoji:'🧱', displayName:'Wall', color:'#4a4060',
                pos:{x,y:0,z}, rot:{x:0,y:0,z:0}, scale:{x:sx*3.2,y:2.4,z:sz*0.22},
                metadata:{noDNA:true},
                children:[{id:id+'m',type:'Cube',pos:{x:0,y:0,z:0},rot:{x:0,y:0,z:0},scale:{x:1,y:1,z:1},color:'#4a4060'}],
                collision:{type:'block',aabb:{offset:{x:0,y:0,z:0},halfExtents:{x:sx*CELL/2,y:60,z:11}}}
            };
        };
        const npc = (x, z, facingY) => ({
            id:uid(), type:'NPC', assetId:'__npc__', emoji:'🧑', displayName:'Guard', color:'#cc4444',
            pos:{x,y:0,z}, rot:{x:0,y:facingY,z:0}, scale:{x:1,y:1,z:1},
            metadata:{role:'npc', npcId:`guard_${n}`, noDNA:true},
            collision:{type:'none',aabb:{offset:{x:0,y:0,z:0},halfExtents:{x:30,y:50,z:30}}}
        });
        const spawn = (x,z) => ({
            id:uid(), type:'Spawn', assetId:'__spawn__', emoji:'🚩', displayName:'Spawn', color:'#2f8fff',
            pos:{x,y:0,z}, rot:{x:0,y:0,z:0}, scale:{x:1,y:1,z:1},
            metadata:{role:'player_spawn',noDNA:true},
            children:[{id:uid()+'m',type:'Cylinder',pos:{x:0,y:-25,z:0},rot:{x:0,y:0,z:0},scale:{x:0.35,y:1.1,z:0.35},color:'#2f8fff'}],
            collision:{type:'none',aabb:{offset:{x:0,y:0,z:0},halfExtents:{x:35,y:35,z:35}}}
        });
        const objective = (x,z) => ({
            id:uid(), type:'Objective', assetId:'__objective__', emoji:'⎈', displayName:'Objective', color:'#a855f7',
            pos:{x,y:0,z}, rot:{x:0,y:0,z:0}, scale:{x:1,y:1,z:1},
            metadata:{objectiveId:'obj_stealth_exit',completed:false,noDNA:true},
            collision:{type:'trigger',aabb:{offset:{x:0,y:0,z:0},halfExtents:{x:55,y:55,z:55}}}
        });
        const gem = (x,z,i) => ({
            id:uid(), type:'Collectible', assetId:'__collectible__', emoji:'💎', displayName:'Collectible', color:'#ffd24a',
            pos:{x,y:0,z}, rot:{x:0,y:0,z:0}, scale:{x:1,y:1,z:1},
            metadata:{role:'collectible',collectibleId:`st_gem_${i}`,collected:false,noDNA:true},
            collision:{type:'trigger',aabb:{offset:{x:0,y:0,z:0},halfExtents:{x:40,y:40,z:40}}}
        });

        // Layout: corredor con salas y guardias mirando distintas direcciones
        // Sala 1 (entrada)
        props.push(floor(0, 0, 0, 5, 3));
        // Corredor central
        props.push(floor(640, 0, 0, 1, 7));
        // Sala 2 (salida)
        props.push(floor(960, 0, 320, 3, 3));

        // Muros de la sala 1
        props.push(wall(0, -240, 5, 1));
        props.push(wall(0, 240, 5, 1));
        props.push(wall(-400, 0, 1, 3));

        // Muros del corredor
        props.push(wall(640, -80, 1, 1));
        props.push(wall(640, 80, 1, 1));

        // Muros sala 2
        props.push(wall(960, 160, 3, 1));
        props.push(wall(1200, 320, 1, 3));

        // Spawn y objetivo
        props.push(spawn(-280, 0));
        props.push(objective(1100, 460));

        // Guardias: 3 NPCs mirando en distintas direcciones
        props.push(npc(0, 0, 0));               // mira hacia +Z
        props.push(npc(640, -20, Math.PI/2));   // mira hacia +X
        props.push(npc(960, 280, Math.PI));      // mira hacia -Z

        // Gemas en zonas de riesgo
        props.push(gem(0, -100, 0));
        props.push(gem(640, 40, 1));
        props.push(gem(960, 300, 2));

        return props;
    }
}

if (typeof window !== 'undefined') {
    window.StealthGame = StealthGame;
    if (typeof GameRegistry !== 'undefined') {
        GameRegistry.setFactory('STEALTH', () => new StealthGame());
    }
}
