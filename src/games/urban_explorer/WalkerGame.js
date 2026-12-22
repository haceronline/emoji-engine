// src/games/urban_explorer/WalkerGame.js
// Explorer: collect every gem of a map from MAPS, then reach its flag.
// Low things (benches, crates, cars) can be climbed; walls cannot.

class WalkerGame extends Game {
    constructor() {
        super();
        this.character = new Character(CONFIG);
        this.body = new Body(this.character, { speed: 300, sprint: 540, jumpSpeed: 640 });
        this.playerPosition = this.body.pos;      // the editors read it by this name
        this.environment = new Environment('WALKER');
        this.camera.floor = 0;
        this.camera.radius = 620;
        this.camera.phi = 1.86;                   // low enough to see the skyline
        this.objectiveCaptureRadius = 90;
        this.objectiveStatus = { total: 0, completed: 0, done: false };
        this.collectibleStatus = { total: 0, collected: 0 };
        this._nearInteriorDoorId = null;
        this._interiorState = { active: false, doorId: null, exteriorSnapshot: null, exteriorPlayer: null };
        this._npcs = [];
        this._world = {
            floor: (x, z, y) => this._floorUnder(x, z, y),
            walls: (x, z, y) => {
                const p = this.street ? this.street.push(x, z, this.body.radius) : { x, z };
                return this.environment.resolveCircleBlocksXZ(p.x, p.z, this.body.radius, y);
            }
        };
    }

    init() {
        super.init();
        this.resetFromMap();
        this._syncNPCs();
    }

    // ── The round ───────────────────────────────────────────────────────────
    recordId() { return `WALKER/${(typeof MapService !== 'undefined' && MapService.activeMapId && MapService.activeMapId('WALKER')) || 'mine'}`; }

    restart() {
        if (this._interiorState.active) this.exitInterior();
        const env = this.environment;
        env.getObjectives().forEach((o) => { o.metadata.completed = false; });
        env.getCollectibles().forEach((o) => { (o.metadata = o.metadata || {}).collected = false; });
        this.objectiveStatus = { total: env.getObjectives().length, completed: 0, done: false };
        this.collectibleStatus = { total: env.getCollectibles().length, collected: 0 };
        this._lock();
        this.resetFromMap();
        this._syncNPCs();
        this.par = this._par();
    }

    // The flags open when the last gem is collected.
    _lock() {
        const g = this.collectibleStatus, shut = g.collected < g.total;
        this.environment.getObjectives().forEach((o) => { o.metadata.locked = shut; });
        return shut;
    }

    // Time to beat: a run through every gem and then every flag, nearest first.
    _par() {
        let at = this.playerPosition, far = 0;
        [this.environment.getCollectibles(), this.environment.getObjectives()].forEach((group) => {
            const left = group.map((o) => o.pos);
            while (left.length) {
                const d = (p) => Math.hypot(p.x - at.x, p.z - at.z);
                left.sort((p, q) => d(p) - d(q));
                far += d(left[0]);
                at = left.shift();
            }
        });
        return Math.ceil(far * 1.5 / this.body.sprint + 4);
    }

    /** What to look for now: the nearest gem, or the nearest flag. */
    _nextStop() {
        const p = this.playerPosition, env = this.environment, near = (list) => list.sort((a, b) => Math.hypot(a.pos.x - p.x, a.pos.z - p.z) - Math.hypot(b.pos.x - p.x, b.pos.z - p.z))[0];
        const flags = env.getObjectives().filter((o) => !o.metadata.completed);
        if (!flags.length) return null;
        return near(env.getCollectibles().filter((o) => !o.metadata.collected)) || near(flags);
    }

    autopilot(dt) {
        const next = this._nextStop(), p = this.playerPosition;
        if (!this._pilot || this._pilot.env !== this.environment || this._pilotFor !== this.environment.obstacles) { this._pilot = new AGPilot.Pilot(this.environment, 40); this._pilotFor = this.environment.obstacles; }
        const to = next ? this._pilot.aim(p, next.pos, dt) : p;
        this.steerTo(to.x - p.x, to.z - p.z, next ? 1 : 0);
        this.input.keys.ShiftLeft = true;
        this.turnCameraTo(this.body.facing + Math.PI, dt, 1.1);
        return true;
    }

    /** Closed the result: keep walking around. */
    resume() { this.over = false; this.freeRoam = true; }

    hud() {
        const o = this.objectiveStatus, g = this.collectibleStatus;
        const door = this._interiorState.active ? 'E: go out' : this._nearInteriorDoorId ? 'E: go in' : '';
        return {
            stats: o.total && !this.freeRoam ? [['Time', AGShell.clock(this.time)], ...(o.total > 1 ? [['Flags', `${o.completed} / ${o.total}`]] : [])] : [],
            gems: [g.collected, g.total], note: door
        };
    }

    // ── Frame ───────────────────────────────────────────────────────────────
    update(dt = 1 / 60) {
        super.update(dt);
        const input = this.input, body = this.body;
        const emote = input.getWave() ? 'WAVE' : input.getDance() ? (CONFIG.settings.emote || 'DANCE') : null;
        if (this._cheer > 0) this._cheer -= dt;
        const want = emote ? { x: 0, z: 0, amount: 0 } : this.heading();
        body.update(dt, want, this._world, { sprint: input.getRun(), jump: input.tap('Space'), jumpHeld: input.getJump() });
        if (body.jumped) this.sound('jump');
        if (body.landed && body.fallSpeed > 250) { this.sound('land'); this.fx.dust(body.pos.x, body.pos.y, body.pos.z, 6); }
        this._stepDust(dt);
        body.emote = emote || (this._cheer > 0 ? 'CELEBRATE' : null);
        body.animate(dt);

        if (input.tap('KeyK')) this.environment.toggleCollisionDebug();
        this._nearInteriorDoorId = this.environment.collectTriggerHitsXZ(body.pos.x, body.pos.z, body.radius)
            .find((id) => this.environment.hasInteriorDoorId(id)) || null;
        if (input.tap('KeyE')) {
            if (this._interiorState.active) this.exitInterior();
            else if (this._nearInteriorDoorId) this.enterInterior(this._nearInteriorDoorId);
        }
        this._pickUp();
        this._updateNPCs(dt);
        this.followTurn(dt);
        this.camera.update(this._lookAt(dt), input.getMouseDelta(), this.environment._propObstacles);
    }

    idle(dt) {
        this.body.vx = this.body.vz = 0;
        this.body.emote = this.over ? 'CELEBRATE' : null;
        this.body.animate(dt);
        this._updateNPCs(dt);
        this.camera.update(this._lookAt(dt), this.input.getMouseDelta(), this.environment._propObstacles);
    }

    // The camera follows the ground more than the jump, so the horizon stays calm.
    _lookAt(dt) {
        const p = this.playerPosition;
        if (this._eyeY === undefined || Math.abs(this._eyeY - p.y) > 400) this._eyeY = p.y;
        this._eyeY += (p.y - this._eyeY) * (1 - Math.exp(-(this.body.grounded ? 9 : 2.5) * dt));
        return createVector(p.x, this._eyeY, p.z);
    }

    _stepDust(dt) {
        this._dust = (this._dust || 0) - dt;
        if (this._dust > 0 || !this.body.grounded || this.body.pace < 340) return;
        this._dust = 0.13;
        this.fx.dust(this.body.pos.x, this.body.pos.y, this.body.pos.z, 1);
    }

    // Highest thing under the feet that they can stand on (y is down).
    _floorUnder(x, z, y) {
        let ground = this.getFloorHeightAt(x, z);
        this.environment._solids.forEach((o) => {
            const h = o.collision.aabb.halfExtents, top = -this.environment.topOf(o);
            if (top && Math.abs(x - o.pos.x) < h.x + 12 && Math.abs(z - o.pos.z) < h.z + 12 && top >= y - 12 && top < ground) ground = top;
        });
        return ground;
    }

    getFloorHeightAt(x, z) { return -this.environment.getHeightAt(x, z); }

    _pickUp() {
        const p = this.playerPosition, env = this.environment;
        env.getCollectibles().forEach((gem) => {
            if (gem.metadata.collected || Math.hypot(p.x - gem.pos.x, p.z - gem.pos.z) > 66) return;
            gem.metadata.collected = true;
            this.collectibleStatus.collected += 1;
            this.gotGem(gem.pos.x, gem.pos.y - 60, gem.pos.z);
            if (!this._lock() && this.objectiveStatus.total && !this.freeRoam) { this.sound('objective'); this.fx.pop('The flag is open!', p.x, p.y - 200, p.z, true); }
        });
        if (this._interiorState.active) return;
        env.getObjectives().forEach((goal) => {
            if (goal.metadata.completed || goal.metadata.locked || Math.hypot(p.x - goal.pos.x, p.z - goal.pos.z) > this.objectiveCaptureRadius) return;
            goal.metadata.completed = true;
            this.objectiveStatus.completed += 1;
            this._cheer = 0.9;
            this.fx.burst(goal.pos.x, goal.pos.y - 60, goal.pos.z, '#6ee7a8', 18, 320);
            const o = this.objectiveStatus;
            if (o.completed < o.total) { this.sound('objective'); this.fx.pop(`${o.completed} / ${o.total}`, p.x, p.y - 190, p.z, true); }
            if (o.completed >= o.total && !this.freeRoam) this._win();
        });
    }

    _win() {
        this.objectiveStatus.done = true;
        this.sound('victory');
        const slow = Math.ceil(this.par * 1.6);
        const goals = [['Reach the flag', true], [`Finish in ${slow} seconds`, this.time <= slow], [`Finish in ${this.par} seconds`, this.time <= this.par]];
        this.finish({ goals, score: { label: 'Time', value: this.time, best: 'low', time: true } });
    }

    // ── Drawing ─────────────────────────────────────────────────────────────
    _drawSky() {
        const sky = CONFIG.colors.sky;
        background((sky.topR + sky.botR) / 2, (sky.topG + sky.botG) / 2, (sky.topB + sky.botB) / 2);
        this._drawBackdropGradient([sky.topR, sky.topG, sky.topB], [sky.botR, sky.botG, sky.botB]);
    }

    draw() {
        this._drawSky();
        window.__agRenderQuality = 'HIGH';
        if (typeof AGWorld !== 'undefined') AGWorld.setFog(this.fogFar || 6200);
        this.applyShake();
        ambientLight(95, 100, 118);
        directionalLight(255, 244, 214, -0.5, 0.85, -0.35);   // sun
        if (typeof AGWorld !== 'undefined' && AGWorld.lit) directionalLight(120, 150, 200, 0.6, 0.4, 0.5);        // sky
        if (this.demo && this.demo.replaces) this.environment.drawScenery(); else this.environment.draw();
        if (this.demo && this.demo.replaces) { this.demo.draw(this); if (this.street) this.street.draw(undefined, this.playerPosition); return; }
        if (this.camera.near === undefined || this.camera.near > 110) this.body.draw();      // with the camera on top of them, look past
        const p = this.playerPosition;
        if (!this.body.grounded) this.blob(p.x, this._floorUnder(p.x, p.z, p.y), p.z, 34);
        if (typeof AGShell !== 'undefined' && !this.over && !this._interiorState.active) {
            const next = this._nextStop();
            if (next) this.guide(p, next.pos, this._floorUnder(p.x, p.z, p.y), next.metadata.locked === undefined ? '#ffd24a' : '#6ee7a8');
        }
        this._npcs.forEach((npc) => npc.display());
        if (this.street) this.street.draw(undefined, this.playerPosition);
        this.fx.draw();
    }

    // ── The map ─────────────────────────────────────────────────────────────
    /** People of the map; the ones already there keep walking. */
    _syncNPCs() {
        if (typeof NPC === 'undefined') { this._npcs = []; return; }
        this.street = typeof StreetLife !== 'undefined' && !this._interiorState.active ? new StreetLife(this.environment) : null;
        this.backdrop = { theme: (this.environment._ground || {}).around || 'hills' };      // the studios show the map without people
        const old = {};
        this._npcs.forEach((n) => { old[n.id] = n; });
        this._npcs = this.environment.getNPCs().map((m) => {
            const id = (m.metadata && m.metadata.npcId) || m.id, npc = old[id] || new NPC({ id, x: m.pos.x, z: m.pos.z, color: m.color });
            npc.home.set(m.pos.x, 0, m.pos.z);
            return npc;
        });
    }

    _updateNPCs(dt) {
        const walls = (x, z, r) => this.environment.resolveCircleBlocksXZ(x, z, r), high = (x, z) => this.getFloorHeightAt(x, z);
        this._npcs.forEach((npc) => npc.update(dt, this.playerPosition, high, walls));
        if (this.street) this.street.update(dt, this.playerPosition, walls, high);
    }

    // ── Leaving for another panel and coming back ───────────────────────────
    _mapMark() { return `${this.environment.obstacles.length}:${JSON.stringify((this.environment._ground || {}).tiles || '').length}:${typeof MapService !== 'undefined' ? MapService.activeMapId('WALKER') : ''}`; }

    keep() {
        if (this._interiorState.active) return null;
        const p = this.playerPosition, env = this.environment, ids = (list, key) => list.filter((o) => o.metadata[key]).map((o) => o.id);
        return {
            spot: { x: p.x, z: p.z, facing: this.body.facing },
            round: this.over || this.demo ? null : { map: this._mapMark(), time: this.time, started: this.started, gems: ids(env.getCollectibles(), 'collected'), flags: ids(env.getObjectives(), 'completed') }
        };
    }

    comeBack({ spot, round }) {
        if (!spot || !round || round.map !== this._mapMark()) return false;
        const env = this.environment;
        env.getCollectibles().forEach((o) => { o.metadata.collected = round.gems.includes(o.id); });
        env.getObjectives().forEach((o) => { o.metadata.completed = round.flags.includes(o.id); });
        this.collectibleStatus.collected = round.gems.length;
        this.objectiveStatus.completed = round.flags.length;
        this._lock();
        this.time = round.time;
        this.started = round.started;
        this.body.place(spot.x, this.getFloorHeightAt(spot.x, spot.z), spot.z, spot.facing);
        this.camera.theta = spot.facing + Math.PI;
        return true;
    }

    updateMapData(mapData) {
        this.environment.updateData(mapData);
        this.freeRoam = false;
        this.restart();
    }

    resetFromMap() {
        const spawn = this.environment.getSpawnPoint();
        const x = spawn ? Number(spawn.pos.x) || 0 : 0, z = spawn ? Number(spawn.pos.z) || 0 : 0;
        const first = this.environment.getObjectives()[0];
        this.body.place(x, this.getFloorHeightAt(x, z), z, first ? Math.atan2(first.pos.x - x, first.pos.z - z) : 0);
        this.camera.theta = this.body.facing + Math.PI;
        this.freeRoam = false;
        this._cheer = 0;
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
