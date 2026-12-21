// src/games/golf/GolfGame.js
// Modo GOLF: apunta con el mouse, ajusta la potencia, lanza la bola al hoyo.
//
// Mecánicas:
//   - El personaje ES una bola (esfera p5 con física de rodadura y rebote)
//   - Clic izquierdo + arrastrar = apunta. Suelta = lanza con la potencia dada
//   - La bola rebota en muros (restitución 0.55)
//   - Alcanzar el hoyo (cilindro verde) completa el nivel
//   - Contador de tiros (par) y best per level

class GolfGame extends Game {
    constructor() {
        super();
        this.environment = new Environment('GOLF');
        this.character   = null;   // no se usa — la bola es el protagonista

        // ── Ball state ──────────────────────────────────────────────────
        this._ballPos  = { x: 0, y: 0, z: 0 };
        this._ballVel  = { x: 0, y: 0, z: 0 };
        this._ballR    = 28;
        this._rolling  = false;
        this._strokes  = 0;
        this._holeDone = false;

        // ── Aim state ───────────────────────────────────────────────────
        this._aiming   = false;
        this._aimStart = { x: 0, y: 0 };
        this._aimVec   = { x: 0, z: 0 };
        this._power    = 0;       // 0..1

        // ── Hole ────────────────────────────────────────────────────────
        this._holePos  = { x: 0, z: 0 };
        this._holeR    = 40;

        this.objectiveStatus = { total: 1, completed: 0, done: false };
        this.collectibleStatus = { total: 0, collected: 0 };
        this._emitGameEvent = WalkerGame.prototype._emitGameEvent;

        this.bestScore = this._loadBest();
    }

    _loadBest() { try { return parseInt(localStorage.getItem('ag_golf_best') || '99', 10); } catch(e) { return 99; } }
    _saveBest(s) { try { localStorage.setItem('ag_golf_best', String(s)); } catch(e) {} }

    init() {
        super.init();
        if (this.camera) {
            // phi > PI/2 = cámara por encima del campo (p5 WEBGL: Y+ es abajo;
            // con phi < PI/2 la cámara quedaba BAJO el césped).
            this.camera.radius = 820;
            this.camera.phi    = 2.3;   // vista elevada estilo minigolf
            this.camera.theta  = 0;
        }
        if (!this.environment.obstacles || !this.environment.obstacles.length) {
            this._seedGolfCourse();
        }
        this._resetBall();
        this._buildGolfHUD();
    }

    _resetBall() {
        const sp = this.environment.getSpawnPoint();
        if (sp && sp.pos) { this._ballPos = { x: sp.pos.x, y: 0, z: sp.pos.z }; }
        else { this._ballPos = { x: 0, y: 0, z: 0 }; }
        this._ballVel  = { x: 0, y: 0, z: 0 };
        this._rolling  = false;
        this._holeDone = false;
        this._strokes  = 0;

        // Find hole position from objectives
        const objectives = this.environment.getObjectives();
        if (objectives.length > 0) {
            this._holePos = { x: objectives[0].pos.x, z: objectives[0].pos.z };
        }
    }

    // ── Update ──────────────────────────────────────────────────────────
    update(dt = 1/60) {
        super.update(dt);

        // InputManager guarda e.code ('KeyW', 'ShiftLeft', 'Space'...), no caracteres.
        const k = (...codes) => this.input && this.input.keys && codes.some(c => this.input.keys[c]);

        // R = reiniciar el hoyo (replay), también disponible tras embocar.
        if (k('KeyR')) { if (!this._rHeld) { this._resetBall(); this._rHeld = true; } }
        else this._rHeld = false;

        if (this._holeDone) { this._updateGolfHUD(); return; }
        const LAUNCH_SPEED = 900;

        if (!this._rolling) {
            // Aim direction with WASD/arrows
            let ax = 0, az = 0;
            if (k('KeyA', 'ArrowLeft'))  ax -= 1;
            if (k('KeyD', 'ArrowRight')) ax += 1;
            if (k('KeyW', 'ArrowUp'))    az -= 1;
            if (k('KeyS', 'ArrowDown'))  az += 1;
            const mag = Math.sqrt(ax*ax + az*az);
            if (mag > 0) { this._aimVec = { x: ax/mag, z: az/mag }; }

            // Power with shift (hold = more power)
            if (k('ShiftLeft', 'ShiftRight')) {
                this._power = Math.min(1, (this._power || 0) + dt * 1.2);
            } else {
                this._power = this._power || 0;
            }

            // Launch on space
            if (k('Space') && !this._spaceHeld) {
                this._spaceHeld = true;
                const spd = LAUNCH_SPEED * Math.max(0.25, this._power);
                this._ballVel = { x: this._aimVec.x * spd, y: 0, z: this._aimVec.z * spd };
                this._rolling = true;
                this._strokes++;
                this._power = 0;
                if (typeof AGAudio !== 'undefined') AGAudio.play('jump');
            }
            if (!k('Space')) this._spaceHeld = false;
        }

        // Physics
        if (this._rolling) {
            const FRICTION = 0.88;
            this._ballPos.x += this._ballVel.x * dt;
            this._ballPos.z += this._ballVel.z * dt;

            // Wall bouncing
            const col = this.environment.resolveCircleBlocksXZ(this._ballPos.x, this._ballPos.z, this._ballR);
            if (col.collided) {
                const dx = col.x - this._ballPos.x;
                const dz = col.z - this._ballPos.z;
                if (Math.abs(dx) > 0.1) this._ballVel.x *= -0.55;
                if (Math.abs(dz) > 0.1) this._ballVel.z *= -0.55;
            }
            this._ballPos.x = col.x;
            this._ballPos.z = col.z;

            // Friction
            this._ballVel.x *= Math.pow(FRICTION, dt * 60);
            this._ballVel.z *= Math.pow(FRICTION, dt * 60);

            const speed2 = this._ballVel.x**2 + this._ballVel.z**2;
            if (speed2 < 100) { this._rolling = false; this._ballVel = { x:0, y:0, z:0 }; }

            // Check hole
            const dx2 = this._ballPos.x - this._holePos.x;
            const dz2 = this._ballPos.z - this._holePos.z;
            if (Math.sqrt(dx2*dx2 + dz2*dz2) < this._holeR) {
                this._holeDone = true;
                if (this._strokes < this.bestScore) { this.bestScore = this._strokes; this._saveBest(this._strokes); }
                this.objectiveStatus = { total: 1, completed: 1, done: true };
                this._emitGameEvent('antigravity-level-complete', { mode: 'GOLF', strokes: this._strokes, best: this.bestScore,
                    mapId: (typeof MapService !== 'undefined') ? MapService.activeMapId('GOLF') : null });
            }
        }

        // Camera follows ball
        this.camera.update(createVector(this._ballPos.x, 0, this._ballPos.z), { x: 0, y: 0 });
        this._updateGolfHUD();
    }

    // ── Render ──────────────────────────────────────────────────────────
    draw() {
        background(30, 60, 30);
        this._drawBackdropGradient([70, 148, 214], [206, 232, 222]);

        // Luz de mediodía soleada — verde vibrante
        ambientLight(110, 130, 90);
        directionalLight(255, 255, 220, -0.4, 0.85, -0.3);
        directionalLight(100, 200, 120, 0.5, 0.3, 0.6);

        this.environment.draw();
        this._drawHole();
        this._drawBall();
        if (!this._rolling && !this._holeDone) this._drawAimIndicator();
    }

    _drawBall() {
        const tick = (typeof frameCount !== 'undefined' ? frameCount : 0);
        push();
        translate(this._ballPos.x, -this._ballR, this._ballPos.z);
        if (this._rolling) rotateX(tick * 0.15);
        noStroke(); fill(255, 255, 255);
        sphere(this._ballR, 16, 12);
        // Dimple suggestion
        fill(230, 230, 230);
        for (let i = 0; i < 6; i++) {
            push();
            rotateY((i / 6) * Math.PI * 2);
            translate(this._ballR * 0.6, 0, 0);
            sphere(4, 6, 4);
            pop();
        }
        pop();
        // Shadow
        push();
        translate(this._ballPos.x, -1, this._ballPos.z);
        rotateX(Math.PI/2);
        noStroke(); fill(0, 0, 0, 60);
        ellipse(0, 0, this._ballR * 2.2, this._ballR * 2.2, 16);
        pop();
    }

    _drawHole() {
        const tick = (typeof frameCount !== 'undefined' ? frameCount : 0);
        push();
        translate(this._holePos.x, -2, this._holePos.z);
        // Hole circle
        rotateX(Math.PI/2); noStroke();
        fill(10, 40, 10);
        ellipse(0, 0, this._holeR * 2, this._holeR * 2, 20);
        // Pulse ring
        const pulse = 1 + Math.sin(tick * 0.08) * 0.12;
        noFill(); stroke(100, 220, 100, 120); strokeWeight(2);
        ellipse(0, 0, this._holeR * 2 * pulse, this._holeR * 2 * pulse, 20);
        pop();
        // Flag
        push();
        translate(this._holePos.x + this._holeR, -2, this._holePos.z);
        noStroke(); fill(50, 50, 50);
        cylinder(3, 120, 6, 1);
        translate(12, -100, 0);
        fill(220, 40, 40); box(24, 16, 4);
        pop();
    }

    _drawAimIndicator() {
        if (!this._aimVec || (Math.abs(this._aimVec.x) < 0.01 && Math.abs(this._aimVec.z) < 0.01)) return;
        const pwr = Math.max(0.25, this._power);
        push();
        translate(this._ballPos.x, -2, this._ballPos.z);
        rotateX(Math.PI/2);
        noFill();
        const col = pwr > 0.7 ? [255, 80, 80] : [255, 220, 60];
        stroke(...col, 180); strokeWeight(3);
        // Arrow line in aim direction
        const len = 80 + pwr * 200;
        line(0, 0, this._aimVec.x * len, this._aimVec.z * len);
        // Arrowhead
        const ax = this._aimVec.x * len, az = this._aimVec.z * len;
        const perp = { x: -this._aimVec.z * 18, z: this._aimVec.x * 18 };
        line(ax, az, ax - this._aimVec.x * 22 + perp.x, az - this._aimVec.z * 22 + perp.z);
        line(ax, az, ax - this._aimVec.x * 22 - perp.x, az - this._aimVec.z * 22 - perp.z);
        pop();
    }

    _buildGolfHUD() {
        if (document.getElementById('golf-hud')) return;
        const hud = document.createElement('div');
        hud.id = 'golf-hud';
        hud.style.cssText = `position:absolute;top:58px;right:310px;
            background:rgba(14,15,17,.88);border:1px solid var(--c-border,#252830);
            border-radius:var(--radius,6px);backdrop-filter:blur(10px);
            padding:8px 14px;pointer-events:none;z-index:860;
            font-family:var(--ag-font-display,monospace);`;
        hud.innerHTML = `
            <div style="font-size:9px;letter-spacing:.1em;text-transform:uppercase;color:var(--c-text-dim);margin-bottom:4px;">TIROS</div>
            <div id="golf-strokes" style="font-size:22px;font-weight:700;color:var(--c-text);font-variant-numeric:tabular-nums;">0</div>
            <div id="golf-best" style="font-size:9px;letter-spacing:.08em;text-transform:uppercase;color:var(--c-text-dim);">Best: --</div>
        `;
        document.body.appendChild(hud);
        const tip = document.createElement('div');
        tip.id = 'golf-tip';
        tip.style.cssText = `position:absolute;bottom:60px;left:50%;transform:translateX(-50%);
            background:rgba(14,15,17,.88);border:1px solid var(--c-border,#252830);
            border-radius:var(--radius,6px);padding:6px 14px;pointer-events:none;z-index:860;
            font-family:var(--ag-font-display,monospace);font-size:9px;letter-spacing:.08em;text-transform:uppercase;
            color:var(--c-text-dim);`;
        tip.textContent = '←→ Apuntar · Shift = Potencia · Espacio = Lanzar · R = Reiniciar';
        document.body.appendChild(tip);
    }

    _updateGolfHUD() {
        const sel = document.getElementById('golf-strokes');
        const bel = document.getElementById('golf-best');
        if (sel) sel.textContent = String(this._strokes);
        if (bel) bel.textContent = this.bestScore < 99 ? `Best: ${this.bestScore}` : 'Best: --';
    }

    dispose() {
        const hud = document.getElementById('golf-hud');
        if (hud) hud.remove();
        const tip = document.getElementById('golf-tip');
        if (tip) tip.remove();
        super.dispose();
    }

    _seedGolfCourse() {
        this.environment.updateData(this._buildCourse(), { persist: true });
    }

    _buildCourse() {
        const props = []; let n = 0; const uid = () => `gf_${++n}`; const CELL = 160;
        const floor = (x,z,w,d,color='#2a5c2a') => {
            const id=uid();
            return { id,type:'Group',assetId:'__floor__',emoji:'🟩',displayName:'Fairway',color,
                pos:{x,y:0,z},rot:{x:0,y:0,z:0},scale:{x:w*3.2,y:0.1,z:d*3.2},
                metadata:{noDNA:true},
                children:[{id:id+'b',type:'Cube',pos:{x:0,y:0,z:0},rot:{x:0,y:0,z:0},scale:{x:1,y:1,z:1},color},
                          {id:id+'t',type:'Cube',pos:{x:0,y:-3,z:0},rot:{x:0,y:0,z:0},scale:{x:0.95,y:0.4,z:0.95},color:'#3a7a3a'}],
                collision:{type:'none',aabb:{offset:{x:0,y:0,z:0},halfExtents:{x:w*CELL/2,y:3,z:d*CELL/2}}}
            };
        };
        const wall = (x,z,sx,sz) => {
            const id=uid();
            return {id,type:'Group',assetId:'__wall__',emoji:'🧱',displayName:'Wall',color:'#a87850',
                pos:{x,y:0,z},rot:{x:0,y:0,z:0},scale:{x:sx*3.2,y:1.2,z:sz*0.22},
                metadata:{noDNA:true},
                children:[{id:id+'m',type:'Cube',pos:{x:0,y:0,z:0},rot:{x:0,y:0,z:0},scale:{x:1,y:1,z:1},color:'#a87850'}],
                collision:{type:'block',aabb:{offset:{x:0,y:0,z:0},halfExtents:{x:sx*CELL/2,y:60,z:11}}}
            };
        };
        const spawn = (x,z) => ({
            id:uid(),type:'Spawn',assetId:'__spawn__',emoji:'🚩',displayName:'Tee',color:'#fff',
            pos:{x,y:0,z},rot:{x:0,y:0,z:0},scale:{x:1,y:1,z:1},
            metadata:{role:'player_spawn',noDNA:true},
            children:[{id:uid()+'m',type:'Cylinder',pos:{x:0,y:-12,z:0},rot:{x:0,y:0,z:0},scale:{x:0.16,y:0.3,z:0.16},color:'#fff'}],
            collision:{type:'none',aabb:{offset:{x:0,y:0,z:0},halfExtents:{x:25,y:25,z:25}}}
        });
        const objective = (x,z) => ({
            id:uid(),type:'Objective',assetId:'__objective__',emoji:'⎈',displayName:'Hole',color:'#22c55e',
            pos:{x,y:0,z},rot:{x:0,y:0,z:0},scale:{x:1,y:1,z:1},
            metadata:{objectiveId:'hole_1',completed:false,noDNA:true},
            collision:{type:'trigger',aabb:{offset:{x:0,y:0,z:0},halfExtents:{x:45,y:45,z:45}}}
        });

        // Dog-leg fairway con obstáculos
        props.push(floor(0, 0, 3, 5, '#2a5c2a'));          // zona de salida
        props.push(floor(400, -560, 3, 4, '#336633'));      // codo
        props.push(floor(640, -1040, 2, 3, '#2a5c2a'));     // zona del hoyo

        // Rough (más oscuro)
        props.push(floor(-280, -300, 1, 7, '#1e4a1e'));
        props.push(floor(280, -300, 1, 7, '#1e4a1e'));

        // Muros perimetrales
        props.push(wall(0, 400, 3, 1));
        props.push(wall(0, -400, 3, 1));
        props.push(wall(-480, 0, 1, 5));
        props.push(wall(480, 0, 1, 5));
        props.push(wall(640, -880, 2, 1));
        props.push(wall(640, -1280, 2, 1));
        props.push(wall(960, -1080, 1, 3));
        props.push(wall(320, -1080, 1, 3));

        // Obstáculo: árbol en el codo
        props.push({ id:uid(), type:'Group', assetId:'Tree_1', emoji:'🌳', displayName:'Tree', color:'#228B22',
            pos:{x:200,y:0,z:-400},rot:{x:0,y:0,z:0},scale:{x:1,y:1,z:1},
            metadata:{noDNA:false},children:[],
            collision:{type:'block',aabb:{offset:{x:0,y:0,z:0},halfExtents:{x:30,y:80,z:30}}} });

        props.push(spawn(0, 240));
        props.push(objective(640, -1100));
        return props;
    }
}

if (typeof window !== 'undefined') {
    window.GolfGame = GolfGame;
    if (typeof GameRegistry !== 'undefined') {
        GameRegistry.setFactory('GOLF', () => new GolfGame());
    }
}
