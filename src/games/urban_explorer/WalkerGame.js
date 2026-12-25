// src/games/urban_explorer/WalkerGame.js
// Explorer: collect every gem of a map from MAP, then reach its flag.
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
        const env = this.environment, now = MapPresets.now('WALKER');
        this.quest = now.quest;
        this.icons = MapPresets.QUESTS[now.quest].icons;
        this.goal = MapPresets.QUESTS[now.quest].goal;
        this.carry = null; this.line = []; this.trail = []; this.safe = 0;
        env.hideGems = this.quest === 'deliver' || this.quest === 'friends';
        env.getObjectives().forEach((o) => { o.metadata.completed = false; });
        env.getCollectibles().forEach((o) => { (o.metadata = o.metadata || {}).collected = false; });
        this.objectiveStatus = { total: env.getObjectives().length, completed: 0, done: false };
        this.collectibleStatus = { total: env.getCollectibles().length, collected: 0 };
        this._lock();
        this.resetFromMap();
        this._syncNPCs();
        this._foes(now.foes);
        this.par = this._par();
    }

    // They wait by the gems, never next to where the player starts.
    _foes(def) {
        const p = this.playerPosition, spots = this.environment.getCollectibles().map((o) => o.pos).filter((q) => Math.hypot(q.x - p.x, q.z - p.z) > 900);
        this.foes = [];
        this.lives = def && spots.length ? [3, 3] : null;
        if (def && spots.length) for (let i = 0; i < def[1]; i++) { const q = spots[Math.floor(i * spots.length / def[1])]; this.foes.push(new Foe(def[0], q.x + (i % 2 ? 130 : -130), q.z + 90, i)); }
        // Friends to find: each one is somebody else.
        this._people = this.quest === 'friends' ? this.environment.getCollectibles().map((o, i) => new NPC({ id: `friend${i * 5}`, x: o.pos.x, z: o.pos.z, color: ['#e0529c', '#5b7cfa', '#ffd24a', '#6ee7a8', '#ff9d5c'][i % 5], animal: [null, 'dog', null, 'panda', null, 'pig', null, 'bunny'][i % 8] })) : [];
    }

    // The flags open when the last gem is collected; with boxes, while one is being carried.
    _lock() {
        const g = this.collectibleStatus, shut = this.quest === 'deliver' ? !this.carry : g.collected < g.total;
        this.environment.getObjectives().forEach((o) => { o.metadata.locked = shut; });
        return shut;
    }

    // Time to beat: a run through every gem and then every flag, nearest first.
    _par() {
        let at = this.playerPosition, far = 0;
        const flag = this.environment.getObjectives()[0];
        if (this.quest === 'deliver' && flag) {
            const gems = this.environment.getCollectibles(), to = (p) => Math.hypot(p.x - flag.pos.x, p.z - flag.pos.z);
            return Math.ceil((gems.reduce((sum, o) => sum + to(o.pos) * 2, 0) + to(at)) * 1.45 / this.body.sprint + 6);
        }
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
        if (this.carry) return near(flags);
        return near(env.getCollectibles().filter((o) => !o.metadata.collected)) || near(flags);
    }

    autopilot(dt) {
        const next = this._nextStop(), p = this.playerPosition;
        if (!this._pilot || this._pilot.env !== this.environment || this._pilotFor !== this.environment.obstacles) { this._pilot = new AGPilot.Pilot(this.environment, 40); this._pilotFor = this.environment.obstacles; }
        const to = next ? this._pilot.aim(p, next.pos, dt) : p;
        this.steerTo(to.x - p.x, to.z - p.z, next ? 1 : 0);
        this.input.keys.ShiftLeft = true;
        // Someone in the way: over their head.
        const foe = (this.foes || []).find((f) => f.out <= 0 && Math.hypot(f.x - p.x, f.z - p.z) < 330 && ((f.x - p.x) * this.body.vx + (f.z - p.z) * this.body.vz) > 0);
        if (foe) { if (this.body.grounded && Math.hypot(foe.x - p.x, foe.z - p.z) < 290) this.input.taps.Space = true; this.input.keys.Space = true; if (!this.body.grounded) this.steerTo(foe.x - p.x, foe.z - p.z, 1); }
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
            gems: [g.collected, g.total, { deliver: '📦', friends: '🙋' }[this.quest]], hearts: this.lives, note: door
        };
    }

    // ── Frame ───────────────────────────────────────────────────────────────
    update(dt = 1 / 60) {
        super.update(dt);
        const input = this.input, body = this.body;
        const emote = input.getWave() ? 'WAVE' : input.getDance() ? (CONFIG.settings.emote || 'DANCE') : null;
        if (this._cheer > 0) this._cheer -= dt;
        const want = emote ? { x: 0, z: 0, amount: 0 } : this.heading();
        body.update(dt, want, this._world, { sprint: input.getRun(), slow: this.carry ? 0.86 : 1, jump: input.tap('Space'), jumpHeld: input.getJump() });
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
        this._chased(dt);
        this._follow(dt);
        this._updateNPCs(dt);
        this.followTurn(dt);
        this.camera.update(this._lookAt(dt), input.getMouseDelta(), this.environment._propObstacles);
    }

    idle(dt) {
        this.body.vx = this.body.vz = 0;
        this.body.emote = this.over ? 'CELEBRATE' : null;
        this.body.animate(dt);
        this._updateNPCs(dt);
        if (!this.over && this.foes) this.foes.forEach((f) => f.update(dt, { x: 1e6, y: 0, z: 1e6 }));
        this.camera.update(this._lookAt(dt), this.input.getMouseDelta(), this.environment._propObstacles);
    }

    _chased(dt) {
        this.safe -= dt;
        if (this.freeRoam || this._interiorState.active) return;
        const p = this.playerPosition, body = this.body, walls = (x, z, r) => this.environment.resolveCircleBlocksXZ(x, z, r);
        for (const f of this.foes || []) {
            const what = f.update(dt, p, body.vy > 60, walls);
            if (what === 'bonk') { body.vy = -560; body.grounded = false; body.launched = true; this.sound('spring'); this.fx.burst(f.x, -60, f.z, '#ffffff', 14, 280); this.fx.pop('💫', f.x, -150, f.z); }
            if (what !== 'hit' || this.safe > 0) continue;
            this.safe = 2.2;
            this.lives[0] -= 1;
            f.chase = 0; f.tired = true; f.hx += (f.hx > p.x ? 1 : -1) * 5;
            const d = Math.hypot(p.x - f.x, p.z - f.z) || 1;
            body.vx = (p.x - f.x) / d * 700; body.vz = (p.z - f.z) / d * 700; body.vy = -320; body.grounded = false;
            this.sound('hit'); this.fx.hit(20, 110);
            this.fx.pop('💔', p.x, p.y - 190, p.z, true);
            if (this.lives[0] <= 0) { this._lost(); return; }
        }
    }

    /** No hearts left. */
    _lost() { this.finish({ win: false, goals: [['Reach the flag', false], ['Keep all your hearts', false], [`Finish in ${this.par} seconds`, false]], stats: [['Gems', `${this.collectibleStatus.collected} / ${this.collectibleStatus.total}`]] }); }

    // Everyone found walks behind, in a line, along the same way.
    _follow(dt) {
        if (this.quest !== 'friends') return;
        const p = this.playerPosition, t = this.trail, last = t[0];
        if (!last || Math.hypot(last.x - p.x, last.z - p.z) > 14) { t.unshift({ x: p.x, z: p.z }); if (t.length > 160) t.pop(); }
        this.line.forEach((n, i) => {
            const to = t[Math.min(t.length - 1, (i + 1) * 6)] || p, dx = to.x - n.pos.x, dz = to.z - n.pos.z, d = Math.hypot(dx, dz), v = Math.min(d, Math.max(60, d * 5) * dt);
            if (d > 6) { n.pos.x += dx / d * v; n.pos.z += dz / d * v; n._walked += v; n.facing = n._lerpAngle(n.facing, Math.atan2(dx, dz), 1 - Math.exp(-9 * dt)); }
            n.gait = d > 30 ? (this.body.pace > 330 ? 'run' : 'walk') : 'stand';
        });
    }

    _drawQuest() {
        const env = this.environment, t = millis() / 1000, eye = _renderer._curCamera;
        if (this.quest === 'deliver') env.getCollectibles().forEach((o) => {
            if (o.metadata.collected || o === this.carry) return;
            this.prop('Crate', o.pos.x, o.pos.y - 8 - Math.abs(Math.sin(t * 2.4 + o.pos.x)) * 14, o.pos.z, 74, t * 0.8 + o.pos.x);
            this.ring(o.pos.x, o.pos.y, o.pos.z, 62, '#ffd24a', 5);
        });
        if (this.carry) { const p = this.playerPosition; this.prop('Crate', p.x, p.y - 8 - this.character.tall, p.z, 62, this.body.facing); }
        (this._people || []).forEach((n) => {
            if (Math.hypot(n.pos.x - eye.eyeX, n.pos.z - eye.eyeZ) > 3400) return;
            const inLine = this.line.includes(n), step = n._walked / (n.gait === 'run' ? 250 : 138), pose = this.over ? 'dance' : inLine ? (n.gait || 'stand') : 'wave';
            push(); translate(n.pos.x, this.getFloorHeightAt(n.pos.x, n.pos.z), n.pos.z); rotateY(n.facing);
            if (n.animal) Quadruped.draw(n.animal, pose, t + n.phase0, step, { face: n.look.face, ...n.dress, memo: n._memo || (n._memo = {}) });
            else Mannequin.draw(Mannequin.pose(pose, t + n.phase0, step), n.look);
            pop();
            if (!inLine) this.ring(n.pos.x, 0, n.pos.z, 58, '#ffd24a', 5);
        });
        (this.foes || []).forEach((f) => f.draw(this));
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
            if (gem.metadata.collected || Math.hypot(p.x - gem.pos.x, p.z - gem.pos.z) > (this.reach || 66)) return;
            if (this.quest === 'deliver') {
                if (this.carry || this.freeRoam) return;
                this.carry = gem; this._lock();
                this.sound('collect'); this.fx.burst(gem.pos.x, -60, gem.pos.z, '#d9a15f', 8, 190);
                return;
            }
            gem.metadata.collected = true;
            this.collectibleStatus.collected += 1;
            if (this.quest === 'friends') { const n = this._people[env.getCollectibles().indexOf(gem)]; if (n) this.line.push(n); }
            this.gotGem(gem.pos.x, gem.pos.y - 60, gem.pos.z);
            if (!this._lock() && this.objectiveStatus.total && !this.freeRoam) { this.sound('objective'); this.fx.pop('The flag is open!', p.x, p.y - 200, p.z, true); }
        });
        if (this._interiorState.active) return;
        env.getObjectives().forEach((goal) => {
            if (goal.metadata.completed || goal.metadata.locked || Math.hypot(p.x - goal.pos.x, p.z - goal.pos.z) > this.objectiveCaptureRadius) return;
            if (this.carry) {
                const g = this.collectibleStatus;
                this.carry.metadata.collected = true; this.carry = null;
                g.collected += 1;
                this.gotGem(goal.pos.x, goal.pos.y - 80, goal.pos.z);
                this._lock();
                if (g.collected < g.total) { this.sound('objective'); this.fx.pop(`📦 ${g.collected} / ${g.total}`, p.x, p.y - 190, p.z, true); return; }
            }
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
        const first = { deliver: 'Deliver every box', friends: 'Take everyone to the party' }[this.quest] || 'Reach the flag';
        const goals = [[first, true], this.lives ? ['Keep all your hearts', this.lives[0] === this.lives[1]] : [`Finish in ${slow} seconds`, this.time <= slow], [`Finish in ${this.par} seconds`, this.time <= this.par]];
        this.finish({ goals, score: { label: 'Time', value: this.time, best: 'low', time: true } });
    }

    // ── Drawing ─────────────────────────────────────────────────────────────
    _drawSky() {
        const { top, low } = this.mood;
        background(...low);
        if (this.backdrop) this.backdrop.disc = this.mood.disc;
        this._drawBackdropGradient(top, low);
    }

    draw() {
        this.mood = MapPresets.now('WALKER').mood;
        this._drawSky();
        window.__agRenderQuality = 'HIGH';
        if (typeof AGWorld !== 'undefined') AGWorld.setFog(this.fogFar || this.mood.fog || 6200);
        this.applyShake();
        ambientLight(...this.mood.shade);
        directionalLight(...this.mood.sun, ...(this.mood.from || [-0.5, 0.85, -0.35]));   // sun
        if (typeof AGWorld !== 'undefined' && AGWorld.lit) directionalLight(120, 150, 200, 0.6, 0.4, 0.5);        // sky
        if (!(this.demo && this.demo.replaces)) this.clearView(this.playerPosition);
        if (this.demo && this.demo.replaces) this.environment.drawScenery(); else this.environment.draw();
        if (this.demo && this.demo.replaces) { this.demo.draw(this); if (this.street) this.street.draw(undefined, this.playerPosition); return; }
        if (this.camera.near === undefined || this.camera.near > 110) if (!(this.safe > 0) || this.over || Math.floor(this.safe * 11) % 2) this.body.draw();      // with the camera on top of them, look past
        const p = this.playerPosition;
        if (!this.body.grounded) this.blob(p.x, this._floorUnder(p.x, p.z, p.y), p.z, 34);
        if (typeof AGShell !== 'undefined' && !this.over && !this._interiorState.active) {
            const next = this._nextStop();
            if (next) this.guide(p, next.pos, this._floorUnder(p.x, p.z, p.y), next.metadata.locked === undefined ? '#ffd24a' : '#6ee7a8');
        }
        this._npcs.forEach((npc) => npc.display());
        if (!this._interiorState.active) this._drawQuest();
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
            round: this.over || this.demo ? null : { map: this._mapMark(), time: this.time, started: this.started, lives: this.lives, gems: ids(env.getCollectibles(), 'collected'), flags: ids(env.getObjectives(), 'completed') }
        };
    }

    comeBack({ spot, round }) {
        if (!spot || !round || round.map !== this._mapMark()) return false;
        const env = this.environment;
        env.getCollectibles().forEach((o) => { o.metadata.collected = round.gems.includes(o.id); });
        env.getObjectives().forEach((o) => { o.metadata.completed = round.flags.includes(o.id); });
        this.collectibleStatus.collected = round.gems.length;
        if (this.quest === 'friends') env.getCollectibles().forEach((o, i) => { if (o.metadata.collected && this._people[i]) { this.line.push(this._people[i]); this._people[i].pos.set(spot.x, 0, spot.z); } });
        if (this.lives && round.lives) this.lives = round.lives;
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
