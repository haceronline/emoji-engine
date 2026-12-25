// src/graphics/Place.js
// The world of the game around something that is not a game: the set of CINEMATIC, and
// what dissolves on the way to MODEL, MOVE and ME (see Stage.js). It all happens
// where the player is standing in the Explorer map: the world is moved and turned
// so that this spot is the origin and the way they look is +z.

const AGPlace = (function () {
    'use strict';

    let env = null, spot = null, street = null, failed = false, clear = 0, eye = null, near = 1;

    function load() {
        if (env || failed) return !failed;
        try {
            env = new Environment('WALKER');
            if (!env.obstacles.some((o) => o.assetId === '__ground__')) {
                const map = MyMaps.find(MapService.activeMapId('WALKER')) || MapPresets.getByMode('WALKER')[0], assets = {};
                AssetRegistry.ensureDefaults();
                AssetRegistry.getAll().forEach((a) => { if (a && a.model) assets[a.id] = a; });
                env.obstacles = GridTilePropFactory.dress(GridTilePropFactory.buildAll(MapPresets.toCells(map).map((c, i) => ({ ...c, id: `pl_${i}` })), assets, { mode: 'WALKER', around: map.around }), map.live, assets).map((o) => env._normalizeObstacle(o));
                env._rebuildBuckets();
            }
            env.shift = true;
            env.skip = skip;
            env._bake();
            const start = env.getSpawnPoint(), goal = env.getObjectives()[0], was = AGSeam.spot();
            const at = was || { x: start ? start.pos.x : 0, z: start ? start.pos.z : 0, facing: start && goal ? Math.atan2(goal.pos.x - start.pos.x, goal.pos.z - start.pos.z) : 0 };
            spot = { ...room(at), facing: at.facing };
            if (typeof StreetLife !== 'undefined' && typeof NPC !== 'undefined') {
                street = new StreetLife(env);
                street.cars = street.cars.filter((c) => Math.abs(c.line - (c.up ? spot.x : spot.z)) > 230);
                street.people = street.people.filter((n) => Math.hypot(n.home.x - spot.x, n.home.z - spot.z) > 420);
            }
        } catch (e) { console.warn('[AGPlace] no world behind this panel', e); failed = true; }
        return !failed;
    }

    // The closest point with space around it for a camera to turn.
    function room(at) {
        const free = (x, z, r) => { const f = env.resolveCircleBlocksXZ(x, z, r); return !f.collided; };
        for (const [need, far] of [[230, 420], [150, 900], [60, 3000]]) for (let d = 0; d <= far; d += 40) {
            const n = Math.max(1, Math.round(d / 14));
            for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, x = at.x + Math.sin(a) * d, z = at.z + Math.cos(a) * d; if (free(x, z, need)) return { x, z }; }
        }
        return { x: at.x, z: at.z };
    }

    // Nothing of the world stands on the subject, or between it and the camera.
    function skip(o) {
        const dx = o.pos.x - spot.x, dz = o.pos.z - spot.z, r = o._reach, h = o.collision ? o.collision.aabb.halfExtents : { x: r * 0.5, z: r * 0.5 }, big = Math.max(h.x, h.z) > 120;
        if (clear && Math.hypot(dx, dz) < clear + (big ? Math.min(h.x, h.z) : 0)) return true;
        const L = Math.hypot(eye.x - spot.x, eye.z - spot.z) || 1, ux = (eye.x - spot.x) / L, uz = (eye.z - spot.z) / L;
        const along = Math.max(0, Math.min(L + 40, dx * ux + dz * uz)), wide = big ? 1 : 0.62;
        if (big) { const px = Math.max(0, Math.abs(dx - ux * along) - h.x), pz = Math.max(0, Math.abs(dz - uz * along) - h.z); return Math.hypot(px, pz) < 40; }
        return Math.hypot(dx - ux * along, dz - uz * along) < Math.min(r * wide, 170) && r * 1.1 > L * 0.12;
    }

    const turned = (x, z, a) => [x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a)];

    return {
        get ready() { return typeof Environment !== 'undefined' && typeof AGTerrain !== 'undefined' && typeof AGWorld !== 'undefined' && AGWorld.ready && load(); },
        get spot() { return spot; },

        /** Sky, light and world. The camera must be placed. `space`: radius kept empty around the origin.
         *  `size`: how much larger than drawn the subject is in this world (see MapZones.SIZE). */
        draw({ space = 0, fog = 5200, size = 1, gone = 0, top: endTop, bottom: endBottom } = {}) {
            near += (1 / size - near) * 0.12;
            const f = spot.facing, mood = MapPresets.now('WALKER').mood, fade = (a, b) => (b ? a.map((v, i) => v + (b[i] - v) * gone) : a), top = fade(mood.top, endTop), bottom = fade(mood.low, endBottom);
            const cam = _renderer._curCamera, [ex, ez] = turned(cam.eyeX, cam.eyeZ, f);
            eye = { x: spot.x + ex / near, z: spot.z + ez / near };
            clear = space / near;
            env.shrink = near;
            AGWorld.setFog(fog);
            AGWorld.sky(top, bottom);
            AGBackdrop.draw(top, bottom, { theme: (env._ground || {}).around || 'hills', turn: -f, fade: gone, disc: mood.disc });
            if (gone) { AGWorld.setGone(gone, { x: 0, y: 0, z: 0 }); AGWorld.grid(); AGWorld.setGone(gone); }
            const way = mood.from || [-0.5, 0.85, -0.35], sun = turned(way[0], way[2], -f), fill2 = turned(0.6, 0.5, -f);
            ambientLight(...mood.shade);
            directionalLight(...mood.sun, sun[0], way[1], sun[1]);
            directionalLight(120, 150, 200, fill2[0], 0.4, fill2[1]);
            push();
            scale(near);
            rotateY(-f);
            translate(-spot.x, 0, -spot.z);
            env.drawScenery();
            if (street) {
                const dt = Math.min(0.05, (deltaTime || 16) / 1000), walls = (x, z, r) => env.resolveCircleBlocksXZ(x, z, r);
                street.update(dt, null, walls, (x, z) => -env.getHeightAt(x, z));
                street.draw(eye);
            }
            pop();
            if (gone) AGWorld.setGone(0);
        }
    };
})();

if (typeof window !== 'undefined') window.AGPlace = AGPlace;
