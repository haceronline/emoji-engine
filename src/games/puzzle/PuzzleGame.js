// src/games/puzzle/PuzzleGame.js
// Modo PUZZLE: empuja cajas a sus marcas de destino (Sokoban 3D).
//
// Mecánicas:
//   - El jugador empuja cajas moviéndose contra ellas (movimiento en pasos)
//   - Cada caja tiene una marca de destino (rombo amarillo en el suelo)
//   - Cuando todas las cajas están en sus marcas → nivel completado
//   - R = reiniciar el nivel
//   - No se puede mover una caja contra una pared u otra caja

class PuzzleGame extends Game {
    constructor() {
        super();
        this.environment = new Environment('PUZZLE');
        this.character   = null;

        this._CELL       = 160;   // unidades por celda de puzzle
        this._playerCell = { col: 0, row: 0 };
        this._boxes      = [];    // { col, row, targetCol, targetRow, id }
        this._walls      = new Set();  // "col,row"
        this._gridW      = 7;
        this._gridH      = 7;
        this._moveQueue  = [];    // animaciones pendientes
        this._anim       = null;  // animación activa
        this._animT      = 0;

        this._moveCooldown = 0;
        this._levelIndex = 0;     // nivel actual (para reinicio y avance correctos)
        this._moves      = 0;     // contador de movimientos del nivel
        this._winTimer   = 0;     // cuenta atrás antes de pasar al siguiente nivel
        this.objectiveStatus = { total: 0, completed: 0, done: false };
        this.collectibleStatus = { total: 0, collected: 0 };
        this._emitGameEvent = WalkerGame.prototype._emitGameEvent;
    }

    init() {
        super.init();
        if (this.camera) {
            // phi > PI/2 = cámara ARRIBA del tablero (en p5 WEBGL, Y+ es abajo;
            // con phi < PI/2 la cámara queda BAJO el piso y no se ve nada).
            this.camera.radius = 1350;
            this.camera.phi    = 2.6;   // casi cenital para ver el puzzle completo
            this.camera.theta  = 0;
        }
        this._buildPuzzleHUD();   // construir HUD ANTES de cargar (el load lo actualiza)
        this._loadPuzzle(0);
    }

    // ── Puzzle data ──────────────────────────────────────────────────────
    _loadPuzzle(idx) {
        const puzzles = this._getPuzzles();
        this._levelIndex = ((idx % puzzles.length) + puzzles.length) % puzzles.length;
        const p = puzzles[this._levelIndex];
        this._gridW  = p.w; this._gridH = p.h;
        this._walls  = new Set(p.walls.map(([c,r]) => `${c},${r}`));
        this._playerCell = { col: p.spawn[0], row: p.spawn[1] };
        this._boxes  = p.boxes.map((b,i) => ({ col:b[0], row:b[1], targetCol:b[2], targetRow:b[3], id:`box_${i}` }));
        this._moves    = 0;
        this._winTimer = 0;
        this.objectiveStatus = { total: p.boxes.length, completed: 0, done: false };
        this._updatePuzzleHUD();
    }

    _getPuzzles() {
        return [
            {
                w: 7, h: 7,
                walls: [[0,0],[1,0],[2,0],[3,0],[4,0],[5,0],[6,0],
                         [0,6],[1,6],[2,6],[3,6],[4,6],[5,6],[6,6],
                         [0,1],[0,2],[0,3],[0,4],[0,5],
                         [6,1],[6,2],[6,3],[6,4],[6,5],
                         [2,2],[4,4]],
                spawn: [1,1],
                boxes: [[2,1,5,5],[3,3,1,5],[4,1,5,1]]
            },
            {
                w: 7, h: 7,
                walls: [[0,0],[1,0],[2,0],[3,0],[4,0],[5,0],[6,0],
                         [0,6],[1,6],[2,6],[3,6],[4,6],[5,6],[6,6],
                         [0,1],[0,2],[0,3],[0,4],[0,5],
                         [6,1],[6,2],[6,3],[6,4],[6,5],
                         [3,1],[3,2],[1,3],[5,3]],
                spawn: [1,1],
                boxes: [[2,1,5,5],[4,1,1,5],[2,4,5,1]]
            }
        ];
    }

    _cellToWorld(col, row) {
        const offX = -(this._gridW / 2) * this._CELL;
        const offZ = -(this._gridH / 2) * this._CELL;
        return { x: offX + col * this._CELL + this._CELL/2, z: offZ + row * this._CELL + this._CELL/2 };
    }

    _isWall(col, row) {
        return this._walls.has(`${col},${row}`);
    }

    _boxAt(col, row) {
        return this._boxes.find(b => b.col === col && b.row === row) || null;
    }

    _onTarget(box) {
        return box.col === box.targetCol && box.row === box.targetRow;
    }

    // ── Update ───────────────────────────────────────────────────────────
    update(dt = 1/60) {
        super.update(dt);

        // InputManager guarda e.code ('KeyW', 'ArrowUp'...), no caracteres.
        const k = (...codes) => this.input && this.input.keys && codes.some(c => this.input.keys[c]);

        // Cámara y animación del personaje corren SIEMPRE (también en cooldown),
        // si no, el tablero solo se encuadra después del primer movimiento.
        this._updateCamera();
        this._updateCharacterAnim(dt);

        // Nivel completado: espera un momento y avanza al siguiente automáticamente.
        if (this.objectiveStatus.done) {
            this._winTimer -= dt;
            if (this._winTimer <= 0) this._loadPuzzle(this._levelIndex + 1);
            return;
        }

        // Animate step
        if (this._anim) {
            this._animT = Math.min(1, this._animT + dt * 8);
            if (this._animT >= 1) this._anim = null;
        }

        if (this._moveCooldown > 0) { this._moveCooldown--; return; }

        if (k('KeyR')) { this._loadPuzzle(this._levelIndex); return; }

        let dc = 0, dr = 0;
        if (k('KeyA', 'ArrowLeft'))       dc = -1;
        else if (k('KeyD', 'ArrowRight')) dc =  1;
        else if (k('KeyW', 'ArrowUp'))    dr = -1;
        else if (k('KeyS', 'ArrowDown'))  dr =  1;

        if (dc === 0 && dr === 0) return;

        const nc = this._playerCell.col + dc;
        const nr = this._playerCell.row + dr;

        if (nc < 0 || nc >= this._gridW || nr < 0 || nr >= this._gridH) return;
        if (this._isWall(nc, nr)) return;

        // Check box
        const box = this._boxAt(nc, nr);
        if (box) {
            const bc2 = nc + dc, br2 = nr + dr;
            if (bc2 < 0 || bc2 >= this._gridW || br2 < 0 || br2 >= this._gridH) return;
            if (this._isWall(bc2, br2)) return;
            if (this._boxAt(bc2, br2)) return;
            box.col = bc2; box.row = br2;
        }

        this._playerCell.col = nc;
        this._playerCell.row = nr;
        this._facing = Math.atan2(dc, dr);
        this._moveCooldown = 8;
        this._moves++;

        // Check win
        const done = this._boxes.every(b => this._onTarget(b));
        const completed = this._boxes.filter(b => this._onTarget(b)).length;
        const wasDone = this.objectiveStatus.done;
        this.objectiveStatus = { total: this._boxes.length, completed, done };
        if (done && !wasDone) {
            this._winTimer = 1.3;   // pausa breve antes de pasar al siguiente nivel
            this._emitGameEvent('antigravity-level-complete', {
                mode: 'PUZZLE', total: this._boxes.length, completed,
                mapId: (typeof MapService !== 'undefined') ? MapService.activeMapId('PUZZLE') : null
            });
        }

        this._updatePuzzleHUD();
    }

    _updateCamera() {
        if (!this.camera) return;
        const {x, z} = this._cellToWorld(this._playerCell.col, this._playerCell.row);
        // Encuadra ligeramente sesgado hacia el jugador, centrado en el tablero
        this.camera.update(createVector(x * 0.2, 0, z * 0.2), { x: 0, y: 0 });
    }

    _updateCharacterAnim(dt) {
        if (!this.character) return;
        const moving = this._moveCooldown > 0;
        this.character.setState(moving ? 'WALK' : 'IDLE');
        this.character.animator.timeScale = moving ? 1.8 : 1.0;
        this.character.update(dt, createVector(0, 0, 0), 0, this._facing || 0);
    }

    // ── Render ───────────────────────────────────────────────────────────
    draw() {
        background(20, 22, 32);
        this._drawBackdropGradient([22, 22, 52], [96, 68, 146]);

        ambientLight(100, 95, 130);
        directionalLight(200, 180, 255, -0.4, 0.85, -0.3);
        directionalLight(150, 100, 255, 0.5, 0.2, 0.5);

        this._drawPuzzleGrid();
        this._drawBoxes();
        this._drawPlayer();
    }

    _drawPuzzleGrid() {
        const CELL = this._CELL;
        for (let row = 0; row < this._gridH; row++) {
            for (let col = 0; col < this._gridW; col++) {
                const {x, z} = this._cellToWorld(col, row);
                const isWall = this._isWall(col, row);
                const isTarget = this._boxes.some(b => b.targetCol === col && b.targetRow === row);
                push(); translate(x, 0, z); noStroke();
                if (isWall) {
                    fill(60, 50, 90); box(CELL*0.96, 80, CELL*0.96);
                    fill(80, 65, 110); translate(0,-42,0); box(CELL*0.96,4,CELL*0.96);
                } else {
                    fill(38, 36, 58); box(CELL*0.96, 20, CELL*0.96);
                    fill(52, 48, 75); translate(0,-11,0); box(CELL*0.92,4,CELL*0.92);
                    if (isTarget) {
                        translate(0,-2,0); noFill(); stroke(255,200,50,180); strokeWeight(3);
                        const s = CELL*0.4;
                        const tick = typeof frameCount!=='undefined'?frameCount:0;
                        const pulse = 1+Math.sin(tick*0.1)*0.08;
                        rotateX(Math.PI/2);
                        // Draw diamond
                        beginShape();
                        vertex(0,-s*pulse,0); vertex(s*pulse,0,0); vertex(0,s*pulse,0); vertex(-s*pulse,0,0);
                        endShape(CLOSE);
                    }
                }
                pop();
            }
        }
    }

    _drawBoxes() {
        const CELL = this._CELL;
        // OJO: la variable del loop no puede llamarse `box` — sombrearía la
        // función global box() de p5 y truena el render.
        for (const crate of this._boxes) {
            const {x, z} = this._cellToWorld(crate.col, crate.row);
            const onTarget = this._onTarget(crate);
            push();
            translate(x, -44, z);
            noStroke();
            fill(onTarget ? 80 : 160, onTarget ? 200 : 110, onTarget ? 80 : 60);
            box(CELL*0.7, 80, CELL*0.7);
            fill(onTarget ? 100 : 180, onTarget ? 220 : 130, onTarget ? 100 : 80);
            translate(0,-42,0); box(CELL*0.7, 4, CELL*0.7);
            pop();
        }
    }

    _drawPlayer() {
        const CELL = this._CELL;
        const {x, z} = this._cellToWorld(this._playerCell.col, this._playerCell.row);
        if (this.character) {
            push(); translate(x, 0, z); rotateY(this._facing || 0); this.character.display(); pop();
        } else {
            push(); translate(x, -50, z); noStroke(); fill(180, 140, 255); sphere(24, 12, 8); pop();
        }
    }

    dispose() {
        const hud = document.getElementById('puzzle-hud');
        if (hud) hud.remove();
        super.dispose();
    }

    _buildPuzzleHUD() {
        if (document.getElementById('puzzle-hud')) return;
        const hud = document.createElement('div');
        hud.id = 'puzzle-hud';
        hud.style.cssText = `position:absolute;top:58px;right:310px;
            background:rgba(14,15,17,.88);border:1px solid var(--c-border,#252830);
            border-radius:var(--radius,6px);backdrop-filter:blur(10px);
            padding:8px 14px;pointer-events:none;z-index:860;
            font-family:var(--ag-font-display,monospace);`;
        hud.innerHTML = `
            <div style="font-size:9px;letter-spacing:.1em;text-transform:uppercase;color:var(--c-text-dim);">NIVEL <span id="puzzle-level">1</span> · CAJAS</div>
            <div id="puzzle-boxes" style="font-size:18px;font-weight:700;color:var(--c-text);font-variant-numeric:tabular-nums;">0/0</div>
            <div style="font-size:9px;letter-spacing:.08em;text-transform:uppercase;color:var(--c-text-dim);margin-top:4px;">Pasos: <span id="puzzle-moves">0</span> · R = Reiniciar</div>
        `;
        document.body.appendChild(hud);
    }

    _updatePuzzleHUD() {
        const el = document.getElementById('puzzle-boxes');
        if (el) el.textContent = `${this.objectiveStatus.completed}/${this.objectiveStatus.total}`;
        const lv = document.getElementById('puzzle-level');
        if (lv) lv.textContent = String(this._levelIndex + 1);
        const mv = document.getElementById('puzzle-moves');
        if (mv) mv.textContent = String(this._moves);
    }
}

if (typeof window !== 'undefined') {
    window.PuzzleGame = PuzzleGame;
    if (typeof GameRegistry !== 'undefined') {
        GameRegistry.setFactory('PUZZLE', () => new PuzzleGame());
    }
}
