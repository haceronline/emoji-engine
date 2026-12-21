// src/games/arena/ArenaGame.js
// Modo ARENA: sobrevive oleadas de NPCs.
//
// Mecánicas:
//   - El jugador es un biped robusto en una arena circular
//   - NPCs se spawnean en oleadas y avanzan hacia el jugador
//   - El jugador los esquiva corriendo (no hay combate directo)
//   - Si un NPC toca al jugador → pierde 1 vida (max 3)
//   - Power-ups (gemas especiales) aparecen en el mapa:
//       💎 Azul  = velocidad x1.5 durante 5 seg
//       💎 Rojo  = repele NPCs (push back)
//       💎 Verde = restaura 1 vida
//   - Sobrevivir 60 seg = victoria → pantalla de celebración

class ArenaGame extends Game {
    constructor() {
        super();
        this.environment = new Environment('ARENA');
        this.character   = null;

        this.playerPosition = { x: 0, y: 0, z: 0 };
        this.playerRotation = 0;
        this._spawnPos      = { x: 0, y: 0, z: 0 };

        // ── Vida y estado ──────────────────────────────────────────────
        this.lives         = 3;
        this._maxLives     = 3;
        this._dead         = false;
        this._invincible   = 0;   // frames de invencibilidad tras golpe
        this._hitFlash     = 0;
        this._won          = false;

        // ── Oleadas ────────────────────────────────────────────────────
        this._wave         = 0;
        this._waveInterval = 12;  // seg entre oleadas (la dificultad escala con el tiempo)
        this._waveClock    = 0;   // tiempo acumulado desde la última oleada
        this._waveEnemies  = [];
        this._nextWaveCooldown = 0;

        // ── Power-ups ─────────────────────────────────────────────────
        this._powerups     = [];  // { x, z, type, collected }
        this._speedBoost   = 0;
        this._repelActive  = 0;

        // ── Timer de supervivencia ─────────────────────────────────────
        this._surviveTimer  = 90;  // segundos objetivo
        this._elapsed       = 0;
        this._objectiveCaptureR = 60;

        this.objectiveStatus   = { total: 1, completed: 0, done: false };
        this.collectibleStatus = { total: 0, collected: 0 };
        this._emitGameEvent = WalkerGame.prototype._emitGameEvent;
    }

    init() {
        super.init();
        if (this.camera) {
            // phi > PI/2 = cámara por encima (p5 WEBGL: Y+ es abajo)
            this.camera.radius = 760;
            this.camera.phi    = 2.15;  // vista elevada para ver toda la arena
            this.camera.theta  = Math.PI;
        }
        if (!this.environment.obstacles || !this.environment.obstacles.length) {
            this._seedArena();
        }
        this.resetFromMap();
        this._buildArenaHUD();
    }

    resetFromMap() {
        const sp = this.environment.getSpawnPoint();
        if (sp && sp.pos) {
            this._spawnPos = { x: sp.pos.x, y: 0, z: sp.pos.z };
        }
        this.playerPosition = { ...this._spawnPos };
        this._waveEnemies = [];
        this._powerups    = [];
        this._wave        = 0;
        this._waveClock   = 0;
        this._elapsed     = 0;
        this.lives        = this._maxLives;
        this._dead        = false;
        this._won         = false;
        this._spawnNextWave();
    }

    // ── Oleadas ──────────────────────────────────────────────────────────
    _spawnNextWave() {
        this._wave++;
        const count = 2 + this._wave * 2;
        const arenaR = 500;
        for (let i = 0; i < count; i++) {
            const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
            this._waveEnemies.push({
                x: Math.cos(angle) * arenaR,
                z: Math.sin(angle) * arenaR,
                id: `enemy_${this._wave}_${i}`,
                dead: false
            });
        }
        // Power-up cada 2 oleadas
        if (this._wave % 2 === 0) {
            const types = ['speed','repel','heal'];
            const a2 = Math.random() * Math.PI * 2;
            this._powerups.push({ x: Math.cos(a2)*200, z: Math.sin(a2)*200, type: types[Math.floor(Math.random()*3)], collected: false });
        }
        this._nextWaveCooldown = 0;
    }

    // ── Update ─────────────────────────────────────────────────────────
    update(dt = 1/60) {
        super.update(dt);
        if (this._dead || this._won) return;

        this._elapsed += dt;
        if (this._elapsed >= this._surviveTimer && !this._won) {
            this._won = true;
            this.objectiveStatus = { total: 1, completed: 1, done: true };
            this._emitGameEvent('antigravity-level-complete', { mode: 'ARENA',
                mapId: (typeof MapService !== 'undefined') ? MapService.activeMapId('ARENA') : null });
        }

        // InputManager guarda e.code ('KeyW', 'ArrowUp'...), no caracteres.
        const k = (...codes) => this.input && this.input.keys && codes.some(c => this.input.keys[c]);
        const camYaw = this.camera.theta || 0;
        let mx = 0, mz = 0;
        if (k('KeyW', 'ArrowUp'))    { mx -= Math.sin(camYaw); mz -= Math.cos(camYaw); }
        if (k('KeyS', 'ArrowDown'))  { mx += Math.sin(camYaw); mz += Math.cos(camYaw); }
        if (k('KeyA', 'ArrowLeft'))  { mx -= Math.cos(camYaw); mz += Math.sin(camYaw); }
        if (k('KeyD', 'ArrowRight')) { mx += Math.cos(camYaw); mz -= Math.sin(camYaw); }
        const mag = Math.sqrt(mx*mx+mz*mz);
        if (mag>0.001) { mx/=mag; mz/=mag; this.playerRotation=Math.atan2(mx,mz); }
        const spd = 240 * (this._speedBoost > 0 ? 1.6 : 1);
        this.playerPosition.x += mx * spd * dt;
        this.playerPosition.z += mz * spd * dt;

        // Animación del personaje (esquivar se siente mejor corriendo)
        if (this.character) {
            this.character.setState(mag > 0.001 ? 'RUN' : 'IDLE');
            this.character.update(dt, createVector(mx * spd, 0, mz * spd), 0, this.playerRotation);
        }

        // Arena boundary
        const px=this.playerPosition.x, pz=this.playerPosition.z;
        const dist2 = Math.sqrt(px*px+pz*pz);
        if (dist2 > 560) {
            this.playerPosition.x = (px/dist2)*560;
            this.playerPosition.z = (pz/dist2)*560;
        }

        // Collide with walls (doors, obstacles)
        const col = this.environment.resolveCircleBlocksXZ(this.playerPosition.x, this.playerPosition.z, 24);
        this.playerPosition.x = col.x; this.playerPosition.z = col.z;

        if (this._invincible > 0) this._invincible--;
        if (this._hitFlash   > 0) this._hitFlash--;
        if (this._speedBoost > 0) this._speedBoost--;
        if (this._repelActive > 0) this._repelActive--;

        // Move enemies toward player
        const ENEMY_SPD = 80 + this._wave * 12;
        for (const enemy of this._waveEnemies) {
            if (enemy.dead) continue;
            const edx = this.playerPosition.x - enemy.x;
            const edz = this.playerPosition.z - enemy.z;
            const ed = Math.sqrt(edx*edx+edz*edz);
            if (ed > 1) {
                // Repel?
                if (this._repelActive > 0) {
                    enemy.x -= (edx/ed) * ENEMY_SPD * dt * 3;
                    enemy.z -= (edz/ed) * ENEMY_SPD * dt * 3;
                    // Empujados más allá del borde de la arena → eliminados.
                    if (Math.sqrt(enemy.x*enemy.x + enemy.z*enemy.z) > 640) enemy.dead = true;
                } else {
                    enemy.x += (edx/ed) * ENEMY_SPD * dt;
                    enemy.z += (edz/ed) * ENEMY_SPD * dt;
                }
            }
            // Hit player?
            if (ed < 50 && this._invincible === 0) {
                this.lives--;
                this._invincible = 80;
                this._hitFlash = 25;
                if (this.lives <= 0) {
                    this._dead = true;
                    this._emitGameEvent('antigravity-arena-dead', { wave: this._wave });
                }
            }
        }

        // Nueva oleada por tiempo: la dificultad escala aunque no haya combate
        // directo. Si no queda ningún enemigo vivo, adelanta la siguiente.
        this._waveClock += dt;
        const aliveCount = this._waveEnemies.filter(e => !e.dead).length;
        if (this._waveClock >= this._waveInterval || aliveCount === 0) {
            this._waveClock = 0;
            this._spawnNextWave();
        }
        // Descarta enemigos eliminados para no acumular el array entre oleadas.
        if (this._waveEnemies.length > 40) {
            this._waveEnemies = this._waveEnemies.filter(e => !e.dead);
        }

        // Collect power-ups
        for (const pu of this._powerups) {
            if (pu.collected) continue;
            const ddx = this.playerPosition.x - pu.x;
            const ddz = this.playerPosition.z - pu.z;
            if (Math.sqrt(ddx*ddx+ddz*ddz) < 55) {
                pu.collected = true;
                if (pu.type === 'speed')  this._speedBoost  = 300;
                if (pu.type === 'repel')  this._repelActive = 180;
                if (pu.type === 'heal' && this.lives < this._maxLives) this.lives++;
                this._emitGameEvent('antigravity-collectible', { collectibleId: `arena_pu_${pu.type}` });
            }
        }

        this.camera.update(
            createVector(this.playerPosition.x, 0, this.playerPosition.z),
            this.input && this.input.getMouseDelta ? this.input.getMouseDelta() : { x:0, y:0 }
        );
        this._updateArenaHUD();
    }

    // ── Render ────────────────────────────────────────────────────────
    draw() {
        background(25, 10, 10);
        this._drawBackdropGradient([30, 8, 16], [172, 54, 32]);

        ambientLight(100, 60, 60);
        directionalLight(255, 120, 80, -0.4, 0.85, -0.3);
        directionalLight(180, 60, 60, 0.5, 0.3, 0.5);

        this.environment.draw();
        this._drawArenaFloor();
        this._drawEnemies();
        this._drawPowerups();

        if (this.character) {
            const flickerHidden = this._invincible > 0 && Math.floor(this._invincible / 4) % 2 === 0;
            if (!flickerHidden) {
                push();
                translate(this.playerPosition.x, this.playerPosition.y, this.playerPosition.z);
                rotateY(this.playerRotation);
                this.character.display();
                pop();
            }
        }

        // Hit flash — al final para quedar encima de la escena
        if (this._hitFlash > 0) {
            this._drawScreenFlash(220, 30, 30, Math.floor((this._hitFlash / 25) * 130));
        }
    }

    _drawArenaFloor() {
        // Arena circular con bordes de roca
        push();
        translate(0, 1, 0);   // above Environment's disc (y=2): same height flickers
        rotateX(Math.PI/2);
        noStroke();
        fill(50, 28, 28);
        ellipse(0, 0, 1120, 1120, 48);
        translate(0, 0, 0.8);
        fill(42, 22, 22);
        ellipse(0, 0, 900, 900, 48);
        // Center mark
        stroke(100, 40, 40, 100); strokeWeight(2); noFill();
        ellipse(0, 0, 200, 200, 24);
        pop();
    }

    _drawEnemies() {
        const tick = typeof frameCount !== 'undefined' ? frameCount : 0;
        for (const enemy of this._waveEnemies) {
            if (enemy.dead) continue;
            push();
            translate(enemy.x, 0, enemy.z);
            noStroke();
            // Pulsating red enemy
            const pulse = 1 + Math.sin(tick * 0.1 + enemy.x * 0.02) * 0.08;
            scale(pulse, pulse, pulse);
            fill(200, 40, 40);
            sphere(28, 10, 8);
            fill(230, 60, 60);
            translate(0, -34, 0);
            sphere(18, 8, 6);
            pop();
        }
    }

    _drawPowerups() {
        const tick = typeof frameCount !== 'undefined' ? frameCount : 0;
        const typeColors = { speed:[100,160,255], repel:[255,80,80], heal:[80,255,120] };
        for (const pu of this._powerups) {
            if (pu.collected) continue;
            const col = typeColors[pu.type] || [255,255,0];
            const bob = Math.sin(tick*0.07 + pu.x*0.01) * 12;
            push();
            translate(pu.x, -40+bob, pu.z);
            rotateY(tick*0.05);
            noStroke(); fill(...col);
            push(); cone(20, 26, 6, 1); pop();
            push(); rotateX(Math.PI); cone(20, 26, 6, 1); pop();
            pop();
            // Glow ring
            push();
            translate(pu.x, -3, pu.z);
            rotateX(Math.PI/2); noFill();
            stroke(...col, 100); strokeWeight(2);
            ellipse(0,0,70,70,16);
            pop();
        }
    }

    _buildArenaHUD() {
        if (document.getElementById('arena-hud')) return;
        const hud = document.createElement('div');
        hud.id = 'arena-hud';
        hud.style.cssText = `position:absolute;top:58px;right:310px;
            background:rgba(14,15,17,.88);border:1px solid var(--c-border,#252830);
            border-radius:var(--radius,6px);backdrop-filter:blur(10px);
            padding:8px 14px;pointer-events:none;z-index:860;
            font-family:var(--ag-font-display,monospace);min-width:110px;`;
        hud.innerHTML = `
            <div style="font-size:9px;letter-spacing:.1em;text-transform:uppercase;color:#e05555;margin-bottom:4px;">VIDAS</div>
            <div id="arena-lives" style="font-size:18px;font-weight:700;color:var(--c-text);">❤️❤️❤️</div>
            <div id="arena-wave" style="font-size:9px;letter-spacing:.08em;text-transform:uppercase;color:var(--c-text-dim);margin-top:6px;">Oleada 0</div>
            <div id="arena-timer" style="font-size:9px;letter-spacing:.08em;color:var(--c-text-dim);margin-top:2px;">00:00</div>
            <div id="arena-boost" style="font-size:9px;color:#6dffa6;margin-top:4px;display:none;"></div>
        `;
        document.body.appendChild(hud);
    }

    _updateArenaHUD() {
        const lel = document.getElementById('arena-lives');
        const wel = document.getElementById('arena-wave');
        const tel = document.getElementById('arena-timer');
        const bel = document.getElementById('arena-boost');
        if (lel) lel.textContent = '❤️'.repeat(Math.max(0,this.lives)) + '🖤'.repeat(Math.max(0,this._maxLives-this.lives));
        if (wel) wel.textContent = `Oleada ${this._wave}`;
        if (tel) {
            const remain = Math.max(0, this._surviveTimer - this._elapsed);
            const m = Math.floor(remain/60), s = Math.floor(remain%60);
            tel.textContent = `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
        }
        if (bel) {
            const b = this._speedBoost > 0 ? '⚡ Velocidad' : (this._repelActive > 0 ? '🔴 Repel' : '');
            bel.textContent = b; bel.style.display = b ? 'block' : 'none';
        }
    }

    dispose() {
        const hud = document.getElementById('arena-hud');
        if (hud) hud.remove();
        super.dispose();
    }

    _seedArena() {
        const props = []; let n = 0; const uid = () => `ar_${++n}`;
        // Spawn central
        props.push({
            id:uid(),type:'Spawn',assetId:'__spawn__',emoji:'🚩',displayName:'Spawn',color:'#2f8fff',
            pos:{x:0,y:0,z:0},rot:{x:0,y:0,z:0},scale:{x:1,y:1,z:1},
            metadata:{role:'player_spawn',noDNA:true},
            children:[{id:uid()+'m',type:'Cylinder',pos:{x:0,y:-25,z:0},rot:{x:0,y:0,z:0},scale:{x:0.35,y:1.1,z:0.35},color:'#2f8fff'}],
            collision:{type:'none',aabb:{offset:{x:0,y:0,z:0},halfExtents:{x:35,y:35,z:35}}}
        });
        // Algunos props decorativos en la arena para dar cover
        const covers = [{x:200,z:0},{x:-200,z:0},{x:0,z:200},{x:0,z:-200},{x:150,z:150},{x:-150,z:-150}];
        covers.forEach(({x,z}) => {
            props.push({
                id:uid(),type:'Group',assetId:'Boulder_1',emoji:'🗿',displayName:'Boulder',color:'#555',
                pos:{x,y:0,z},rot:{x:0,y:Math.random()*Math.PI*2,z:0},scale:{x:1.2,y:1.2,z:1.2},
                metadata:{noDNA:false},children:[],
                collision:{type:'block',aabb:{offset:{x:0,y:0,z:0},halfExtents:{x:40,y:60,z:40}}}
            });
        });
        this.environment.updateData(props, { persist: true });
    }
}

if (typeof window !== 'undefined') {
    window.ArenaGame = ArenaGame;
    if (typeof GameRegistry !== 'undefined') {
        GameRegistry.setFactory('ARENA', () => new ArenaGame());
    }
}
