// src/core/Environment.js
// Manages the static world (Floor, Obstacles, Terrain)

class Environment {
    constructor(mode = 'WALKER') {
        this.gridSize = 2000;
        this.tileSize = 100;
        this.mode = mode;
        this.showCollisionDebug = false;

        // Start empty — loadMap() will populate from the saved map immediately below.
        // A non-empty default caused a one-frame flash of placeholder geometry before the real map rendered.
        this.obstacles = [];
        this._legacyObstacles = [];
        this._propObstacles = [];
        this._objectives = [];
        this._interiorDoors = [];
        this._interiorDoorById = {};
        this._tmpAabb = { cx: 0, cy: 0, cz: 0, halfX: 1, halfY: 1, halfZ: 1 };

        // Try Load user map
        this.loadMap();
        this._rebuildBuckets();
    }

    loadMap() {
        try {
            let data = (typeof MapService !== 'undefined')
                ? MapService.load(this.mode)
                : null;

            if (data && Array.isArray(data) && data.length > 0) {
                this.obstacles = data.map((obj) => this._normalizeObstacle(obj));
                this._rebuildBuckets();
                console.log("Environment: Loaded User Map.");
            } else if (this.mode === 'DRIFT' && typeof MapPresets === 'undefined') {
                // First-run: seed a default drift circuit so the player has
                // something to drive around immediately.
                const defaults = this._buildDefaultDriftTrack();
                this.obstacles = defaults.map((obj) => this._normalizeObstacle(obj));
                this._rebuildBuckets();
                if (typeof MapService !== 'undefined') {
                    MapService.save('DRIFT', defaults);
                }
                console.log("Environment: Seeded default DRIFT track.");
            }
        } catch (e) {
            console.error(e);
        }
    }

    // ─── Default DRIFT track ────────────────────────────────────────────────
    // A rectangular circuit with barrier walls and a centred spawn point.
    // Uses the same prop format as GridTilePropFactory so SceneRenderer and
    // the collision system handle it correctly.
    //
    // SceneRenderer renders children: Cube → box(50) scaled by parent.scale.
    // So visual half-width = scale.x * 25.  Collision halfExtents match.
    //
    //  Track dimensions (world units):
    //    Width  (X): 2 400   → walls at x = ±1 200
    //    Depth  (Z): 1 600   → walls at z = ±800
    _buildDefaultDriftTrack() {
        const instances = [];
        let n = 0;
        const uid = () => `dft_${++n}`;

        // ── Wall factory ───────────────────────────────────────────────────
        // sx / sz drive visual size (box base = 50).  he = collision halfExtents.
        const wall = (px, pz, sx, sz, hx, hz) => ({
            id: uid(), type: 'Group', assetId: '__wall__',
            emoji: '🧱', displayName: 'Wall', color: '#4a6880',
            pos: { x: px, y: 0, z: pz },
            rot: { x: 0, y: 0, z: 0 },
            scale: { x: sx, y: 2.4, z: sz },
            metadata: { noDNA: true },
            children: [{
                id: uid() + 'm', type: 'Cube',
                pos: { x: 0, y: 0, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 },
                color: '#4a6880'
            }],
            collision: {
                type: 'block',
                aabb: { offset: { x: 0, y: 0, z: 0 }, halfExtents: { x: hx, y: 60, z: hz } }
            }
        });

        // ── Perimeter walls ────────────────────────────────────────────────
        //  Top    (z = -800)  long in X, thin in Z
        instances.push(wall(   0, -800,  48, 0.22, 1200,  11));
        //  Bottom (z = +800)  long in X, thin in Z
        instances.push(wall(   0,  800,  48, 0.22, 1200,  11));
        //  Left   (x = -1200) thin in X, long in Z
        instances.push(wall(-1200,   0, 0.22,  32,   11, 800));
        //  Right  (x = +1200) thin in X, long in Z
        instances.push(wall( 1200,   0, 0.22,  32,   11, 800));

        // ── Inner island walls (creates a doughnut / oval-ish track) ───────
        //  These walls are inset ~600/400 from the outer ring.
        instances.push(wall(   0, -380,  24, 0.22,  600,  11));
        instances.push(wall(   0,  380,  24, 0.22,  600,  11));
        instances.push(wall(-580,    0, 0.22,  15,   11, 375));
        instances.push(wall( 580,    0, 0.22,  15,   11, 375));

        // ── Decorative barriers / chicane (centre of top straight) ─────────
        instances.push(wall(-300, -590, 0.22, 4.0,   11, 100));
        instances.push(wall( 300, -590, 0.22, 4.0,   11, 100));

        // ── Spawn point (bottom straight, pointing forward) ─────────────────
        instances.push({
            id: uid(), type: 'Spawn', assetId: '__spawn__',
            emoji: '🚩', displayName: 'Spawn', color: '#2f8fff',
            pos: { x: 0, y: 0, z: 590 },
            rot: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 },
            metadata: { role: 'player_spawn', noDNA: true },
            children: [{
                id: uid() + 'm', type: 'Cylinder',
                pos: { x: 0, y: -25, z: 0 }, rot: { x: 0, y: 0, z: 0 }, scale: { x: 0.35, y: 1.1, z: 0.35 },
                color: '#2f8fff'
            }],
            collision: { type: 'none', aabb: { offset: { x: 0, y: 0, z: 0 }, halfExtents: { x: 35, y: 35, z: 35 } } }
        });

        return instances;
    }

    addObstacle(obj) {
        this.obstacles.push(obj);
        this._rebuildBuckets();
        this.saveMap();
    }

    removeObstacle(obj) {
        let idx = this.obstacles.indexOf(obj);
        if (idx > -1) this.obstacles.splice(idx, 1);
        this._rebuildBuckets();
        this.saveMap();
    }

    updateData(newData, options = {}) {
        this.obstacles = Array.isArray(newData) ? newData.map((obj) => this._normalizeObstacle(obj)) : [];
        this._rebuildBuckets();
        if (options.persist !== false) {
            this.saveMap();
        }
        console.log("Environment: Map data updated (" + this.obstacles.length + " items)");
    }

    saveMap() {
        if (typeof MapService !== 'undefined') {
            MapService.save(this.mode, this.obstacles);
        }
    }

    clear() {
        this.obstacles = [];
        this._rebuildBuckets();
    }

    _normalizeObstacle(obj) {
        if (!obj || typeof obj !== 'object') return obj;
        if (obj.type === 'Spawn') {
            if (!obj.metadata || typeof obj.metadata !== 'object') obj.metadata = {};
            obj.metadata.role = 'player_spawn';
            return obj;
        }
        if (obj.type === 'Objective') {
            const md = obj.metadata || {};
            obj.metadata = {
                objectiveId: md.objectiveId || `obj_${Math.floor(Math.random() * 100000)}`,
                completed: !!md.completed
            };
            if (!obj.collision) {
                obj.collision = {
                    type: 'trigger',
                    aabb: {
                        offset: { x: 0, y: 0, z: 0 },
                        halfExtents: { x: 45, y: 45, z: 45 }
                    }
                };
            }
            return obj;
        }

        // Assign deterministic DNA metadata to map props so similar assets can vary subtly.
        if (obj.pos) {
            if (!obj.metadata || typeof obj.metadata !== 'object') obj.metadata = {};
            if (typeof obj.metadata.dnaSeed !== 'number') {
                obj.metadata.dnaSeed = this._seedFromObstacle(obj);
            }
            if (!obj.metadata.dnaGroup) {
                obj.metadata.dnaGroup = obj.assetId || obj.id || obj.type || 'Object';
            }
        }
        return obj;
    }

    _defaultCollisionFor(obj) {
        if (!obj || !obj.pos) return null;
        if (obj.type === 'Objective') {
            return {
                type: 'trigger',
                aabb: {
                    offset: { x: 0, y: 0, z: 0 },
                    halfExtents: { x: 45, y: 45, z: 45 }
                }
            };
        }
        const scale = obj.scale || { x: 1, y: 1, z: 1 };
        const sx = Math.max(1, Number(scale.x) || 1);
        const sz = Math.max(1, Number(scale.z) || 1);
        return {
            type: 'none',
            aabb: {
                offset: { x: 0, y: 0, z: 0 },
                halfExtents: { x: 80 * sx, y: 80, z: 80 * sz }
            }
        };
    }

    _ensureCollisionSchema(obj) {
        if (!obj || !obj.pos) return;
        if (!obj.collision || typeof obj.collision !== 'object') {
            obj.collision = this._defaultCollisionFor(obj);
            return;
        }
        if (!obj.collision.type) obj.collision.type = (obj.type === 'Objective') ? 'trigger' : 'none';
        if (!obj.collision.aabb || typeof obj.collision.aabb !== 'object') {
            const d = this._defaultCollisionFor(obj);
            obj.collision.aabb = d ? d.aabb : { offset: { x: 0, y: 0, z: 0 }, halfExtents: { x: 50, y: 50, z: 50 } };
        }
        if (!obj.collision.aabb.offset) obj.collision.aabb.offset = { x: 0, y: 0, z: 0 };
        if (!obj.collision.aabb.halfExtents) obj.collision.aabb.halfExtents = { x: 50, y: 50, z: 50 };
    }

    _seedFromObstacle(obj) {
        const pos = obj.pos || { x: 0, y: 0, z: 0 };
        const key = [
            obj.assetId || obj.id || obj.type || 'Object',
            Math.round(pos.x),
            Math.round(pos.y),
            Math.round(pos.z)
        ].join('|');
        let h = 2166136261;
        for (let i = 0; i < key.length; i++) {
            h ^= key.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        return Math.abs(h >>> 0);
    }

    getObjectives() {
        return this._objectives;
    }

    getSpawnPoint() {
        for (let i = 0; i < this._propObstacles.length; i++) {
            const obj = this._propObstacles[i];
            if (!obj || !obj.pos) continue;
            if (obj.type === 'Spawn') return obj;
            if (obj.metadata && obj.metadata.role === 'player_spawn') return obj;
        }
        return null;
    }

    getInteriorDoors() {
        return this._interiorDoors;
    }

    hasInteriorDoorId(id) {
        return !!(id && this._interiorDoorById[id]);
    }

    getInteriorDoorById(id) {
        return (id && this._interiorDoorById[id]) ? this._interiorDoorById[id] : null;
    }

    getHeightAt(x, z) {
        let maxH = 0;
        for (let obj of this._legacyObstacles) {
            // Normalize Pos
            let ox = obj.pos ? obj.pos.x : obj.x;
            let oz = obj.pos ? obj.pos.z : obj.z;

            let halfW = obj.w / 2;
            let halfD = obj.d / 2;

            if (x >= ox - halfW && x <= ox + halfW &&
                z >= oz - halfD && z <= oz + halfD) {

                if (obj.type === 'box' || obj.type === 'Cube') {
                    maxH = Math.max(maxH, obj.h);
                } else if (obj.type === 'ramp') {
                    let rampH = 0;
                    if (obj.dir === 'Z+') {
                        let progress = (z - (oz - halfD)) / obj.d;
                        rampH = progress * obj.h;
                    }
                    maxH = Math.max(maxH, rampH);
                }
                // TODO: Handle other primitives if they have collision
            }
        }
        return maxH;
    }

    _rebuildBuckets() {
        this._legacyObstacles = [];
        this._propObstacles = [];
        this._objectives = [];
        this._collectibles = [];
        this._npcs = [];
        this._interiorDoors = [];
        this._interiorDoorById = {};

        for (let i = 0; i < this.obstacles.length; i++) {
            const obj = this.obstacles[i];
            if (!obj) continue;
            this._ensureCollisionSchema(obj);
            if (obj.type === 'Objective') this._objectives.push(obj);
            else if (obj.type === 'Collectible') this._collectibles.push(obj);
            else if (obj.type === 'NPC') this._npcs.push(obj);
            else if (obj.pos) {
                this._propObstacles.push(obj);
                if (obj.type === 'InteriorDoor' && obj.id) {
                    this._interiorDoors.push(obj);
                    this._interiorDoorById[obj.id] = obj;
                }
            }
            else this._legacyObstacles.push(obj);
        }
    }

    getCollectibles() {
        return this._collectibles || [];
    }

    getNPCs() {
        return this._npcs || [];
    }

    _aabbForInstance(obj, out = null) {
        if (!obj || !obj.pos || !obj.collision || !obj.collision.aabb) return null;
        const aabb = obj.collision.aabb;
        const offset = aabb.offset || { x: 0, y: 0, z: 0 };
        const he = aabb.halfExtents || { x: 50, y: 50, z: 50 };
        const target = out || {};
        target.cx = (obj.pos.x || 0) + (offset.x || 0);
        target.cy = (obj.pos.y || 0) + (offset.y || 0);
        target.cz = (obj.pos.z || 0) + (offset.z || 0);
        target.halfX = Math.max(1, Number(he.x) || 1);
        target.halfY = Math.max(1, Number(he.y) || 1);
        target.halfZ = Math.max(1, Number(he.z) || 1);
        target.instance = obj;
        return target;
    }

    /** `feetY` (y down): things whose top is under the feet don't get in the way. */
    resolveCircleBlocksXZ(nextX, nextZ, radius = 28, feetY = null) {
        let x = nextX;
        let z = nextZ;
        let collided = false;
        for (let i = 0; i < this._propObstacles.length; i++) {
            const obj = this._propObstacles[i];
            if (!obj.collision || obj.collision.type !== 'block') continue;
            const aabbRaw = obj.collision.aabb || {};
            const heRaw = aabbRaw.halfExtents || { x: 50, z: 50 };
            if (feetY !== null && heRaw.y > 8 && (Math.min(heRaw.x, heRaw.z) > 16 || obj.assetId === '__wall__') && -(obj.assetId === '__wall__' ? 139 : heRaw.y) >= feetY - 12) continue;
            const broadX = Math.max(1, Number(heRaw.x) || 1) + radius + 2;
            const broadZ = Math.max(1, Number(heRaw.z) || 1) + radius + 2;
            const centerX = (obj.pos && obj.pos.x) || 0;
            const centerZ = (obj.pos && obj.pos.z) || 0;
            if (Math.abs(x - centerX) > broadX || Math.abs(z - centerZ) > broadZ) continue;
            const aabb = this._aabbForInstance(obj, this._tmpAabb);
            if (!aabb) continue;
            const minX = aabb.cx - aabb.halfX;
            const maxX = aabb.cx + aabb.halfX;
            const minZ = aabb.cz - aabb.halfZ;
            const maxZ = aabb.cz + aabb.halfZ;
            const closestX = Math.max(minX, Math.min(x, maxX));
            const closestZ = Math.max(minZ, Math.min(z, maxZ));
            let dx = x - closestX;
            let dz = z - closestZ;
            let distSq = dx * dx + dz * dz;
            if (distSq >= radius * radius) continue;
            collided = true;
            if (distSq < 0.0001) {
                const pushX = Math.min(Math.abs(x - minX), Math.abs(maxX - x));
                const pushZ = Math.min(Math.abs(z - minZ), Math.abs(maxZ - z));
                if (pushX < pushZ) {
                    x = (x < aabb.cx) ? (minX - radius) : (maxX + radius);
                } else {
                    z = (z < aabb.cz) ? (minZ - radius) : (maxZ + radius);
                }
            } else {
                const dist = Math.sqrt(distSq);
                const push = (radius - dist) + 0.001;
                x += (dx / dist) * push;
                z += (dz / dist) * push;
            }
        }
        return { x, z, collided };
    }

    collectTriggerHitsXZ(x, z, radius = 28) {
        const hits = [];
        // Props (with collision) + dedicated objectives share the same circle-vs-AABB test.
        // Both lists are scanned and results are unified to avoid code duplication.
        const scanList = (list) => {
            for (let i = 0; i < list.length; i++) {
                const obj = list[i];
                if (!obj.collision || obj.collision.type !== 'trigger') continue;
                const heRaw = (obj.collision.aabb && obj.collision.aabb.halfExtents) || { x: 50, z: 50 };
                const broadX = Math.max(1, Number(heRaw.x) || 1) + radius + 2;
                const broadZ = Math.max(1, Number(heRaw.z) || 1) + radius + 2;
                const centerX = (obj.pos && obj.pos.x) || 0;
                const centerZ = (obj.pos && obj.pos.z) || 0;
                if (Math.abs(x - centerX) > broadX || Math.abs(z - centerZ) > broadZ) continue;
                const aabb = this._aabbForInstance(obj, this._tmpAabb);
                if (!aabb) continue;
                const closestX = Math.max(aabb.cx - aabb.halfX, Math.min(x, aabb.cx + aabb.halfX));
                const closestZ = Math.max(aabb.cz - aabb.halfZ, Math.min(z, aabb.cz + aabb.halfZ));
                const dx = x - closestX;
                const dz = z - closestZ;
                if ((dx * dx + dz * dz) <= radius * radius) {
                    hits.push(obj.metadata && obj.metadata.objectiveId
                        ? obj.metadata.objectiveId
                        : (obj.id || obj.assetId || 'trigger'));
                }
            }
        };
        scanList(this._propObstacles);
        scanList(this._objectives);
        return hits;
    }

    toggleCollisionDebug() {
        this.showCollisionDebug = !this.showCollisionDebug;
        return this.showCollisionDebug;
    }

    draw() {
        this._drawFloorGrid();
        this._drawObstacles();
    }

    _drawFloorGrid() {
        // Palette can be themed per-mode; resolved once per draw.
        const g = (typeof CONFIG !== 'undefined' && CONFIG.colors && CONFIG.colors.ground)
            ? CONFIG.colors.ground : null;

        // ── Layered ground: a large base disc + an inset accent disc give a
        //    subtle "stage" / vignette feel instead of a flat gray slab. ──
        push();
        noStroke();

        // Outer ground (extends to horizon)
        push();
        translate(0, 3, 0);
        rotateX(PI / 2);
        fill(g ? g.far : 18, g ? g.farG : 20, g ? g.farB : 26);
        plane(30000, 30000);   // the fog swallows it long before the edge
        pop();

        // Inner "play field" disc — lighter, warmer, frames the action
        push();
        translate(0, 2, 0);
        rotateX(PI / 2);
        fill(g ? g.near : 30, g ? g.nearG : 34, g ? g.nearB : 44);
        ellipse(0, 0, 3200, 3200, 48);
        pop();

        // The guide grid is for empty worlds; a map brings its own ground.
        if (this._propObstacles.some((o) => o.assetId === '__floor__')) { pop(); return; }

        // ── Grid lines that fade toward the edge (drawn as discrete strokes
        //    whose alpha drops with distance from centre). ──
        rotateX(PI / 2);
        strokeWeight(1.5);
        const count = 10;
        const gap = 140;
        const size = count * gap;
        for (let i = -count; i <= count; i++) {
            const t = 1 - Math.abs(i) / count;        // 1 at centre → 0 at edge
            const a = 22 + t * 46;                     // fade alpha
            stroke(120, 140, 170, a);
            line(i * gap, -size, i * gap, size);
            line(-size, i * gap, size, i * gap);
        }
        pop();
    }

    _drawObstacles() {
        // Draw Props (Using Shared Renderer style)
        // Ideally Environment should have its own renderer instance or use a global one
        if (this._propObstacles.length > 0) {
            if (!this.renderer) this.renderer = new SceneRenderer();
            // The spawn marker is an editor aid; in PLAY it would stick through the player.
            const playing = typeof window !== 'undefined' && !!window.app;
            this.renderer.draw(playing
                ? this._propObstacles.filter((o) => o.type !== 'Spawn')
                : this._propObstacles);
        }

        // Draw gameplay objectives
        for (let marker of this._objectives) {
            const pos = marker.pos || { x: 0, y: 0, z: 0 };
            const done = !!(marker.metadata && marker.metadata.completed);
            const shut = !!(marker.metadata && marker.metadata.locked);      // its turn has not come yet
            const t = millis() / 1000, ink = done ? '#3b8f63' : shut ? '#7d8494' : '#6ee7a8';
            push();
            noStroke();
            fill(ink); emissiveMaterial(ink);
            push(); translate(pos.x, pos.y - 5, pos.z); rotateX(PI / 2); scale(1, 1, 0.5);
            const pulse = done ? 0.8 : 1 + Math.sin(t * 4) * 0.05;
            scale(pulse); torus(52, 4.5, 32, 6); pop();
            if (!done && !(shut && this.mode === 'DRIFT')) {      // a flag you can see from far away
                const x = pos.x, y = pos.y, z = pos.z;
                push(); translate(x, y - 85, z); cylinder(3.5, 170, 8, 1); pop();
                push(); translate(x + 30, y - 146 + Math.sin(t * 3) * 2, z); rotateY(Math.sin(t * 3) * 0.12); box(56, 36, 3); pop();
            }
            pop();
        }

        // Draw collectibles (spinning gems) — skip already-collected ones.
        const gemSpin = (typeof frameCount !== 'undefined' ? frameCount : 0);
        for (let gem of (this._collectibles || [])) {
            if (gem.metadata && gem.metadata.collected) continue;
            const pos = gem.pos || { x: 0, y: 0, z: 0 };
            const bob = Math.sin(gemSpin * 0.06 + (pos.x + pos.z) * 0.01) * 10;
            push();
            translate(pos.x, pos.y - 55 + bob, pos.z);
            rotateY(gemSpin * 0.05);
            noStroke();
            fill(gem.color || '#ffd24a');
            // Octahedron-ish gem: two cones base-to-base.
            push(); translate(0, 13, 0); cone(22, 26, 6, 1); pop();
            push(); translate(0, -7, 0); rotateX(PI); cone(22, 14, 6, 1); pop();
            // Soft glow ring under it.
            pop();
            push();
            translate(pos.x, pos.y - 3, pos.z);
            rotateX(PI / 2);
            noFill();
            strokeWeight(2);
            stroke(255, 210, 74, 120);
            ellipse(0, 0, 60, 60);
            pop();
        }

        // Draw Legacy
        for (let obj of this._legacyObstacles) {
            push();
            translate(obj.x, 0, obj.z);

            // Check for Color object or string (standardize)
            let c = obj.color;
            if (c && c.levels) fill(c.levels[0], c.levels[1], c.levels[2]);
            else fill(c || 200);

            if (obj.type === 'box') {
                translate(0, -obj.h / 2, 0); // Box origin is center
                box(obj.w, obj.h, obj.d);
            } else if (obj.type === 'ramp') {
                let hw = obj.w / 2;
                let hd = obj.d / 2;
                translate(-hw, 0, -hd);
                beginShape();
                if (obj.dir === 'Z+') {
                    // Side 1
                    vertex(0, 0, 0); vertex(obj.w, 0, 0); vertex(obj.w, 0, obj.d); vertex(0, 0, obj.d);
                    // Slope
                    vertex(0, 0, 0); vertex(obj.w, 0, 0); vertex(obj.w, -obj.h, obj.d); vertex(0, -obj.h, obj.d);
                }
                endShape(CLOSE);
                // Ramp Sides for solid look
                beginShape();
                vertex(0, 0, 0); vertex(0, -obj.h, obj.d); vertex(0, 0, obj.d);
                endShape(CLOSE);
                beginShape();
                vertex(obj.w, 0, 0); vertex(obj.w, -obj.h, obj.d); vertex(obj.w, 0, obj.d);
                endShape(CLOSE);
            }
            pop();
        }

        if (this.showCollisionDebug) {
            this._drawCollisionOverlay();
        }
    }

    _drawCollisionOverlay() {
        for (let i = 0; i < this._propObstacles.length; i++) {
            const obj = this._propObstacles[i];
            if (!obj.collision || obj.collision.type === 'none') continue;
            const aabb = this._aabbForInstance(obj);
            if (!aabb) continue;
            push();
            noFill();
            strokeWeight(2);
            if (obj.collision.type === 'block') stroke('#ff6666');
            else if (obj.collision.type === 'trigger') stroke('#00f3ff');
            else stroke('#999999');
            translate(aabb.cx, aabb.cy, aabb.cz);
            box(aabb.halfX * 2, aabb.halfY * 2, aabb.halfZ * 2);
            pop();
        }
    }
}

if (typeof window !== 'undefined') {
    window.Environment = Environment;
}
