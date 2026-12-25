import http from 'http';
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';

const root = process.cwd();
const host = '127.0.0.1';
const port = Number(process.env.PORT) || 4173;
const only = process.argv.slice(2);      // node scripts/smoke.mjs play cinematic   runs just those pages

function mime(file) {
  if (file.endsWith('.html')) return 'text/html';
  if (file.endsWith('.js')) return 'application/javascript';
  if (file.endsWith('.css')) return 'text/css';
  return 'text/plain';
}

function createServer() {
  return http.createServer((req, res) => {
    const reqPath = decodeURIComponent((req.url || '/').split('?')[0]);
    const clean = reqPath.endsWith('/') ? reqPath + 'index.html' : reqPath;
    const filePath = path.normalize(path.join(root, clean));
    if (!filePath.startsWith(root)) {
      res.writeHead(403);
      res.end('forbidden');
      return;
    }
    fs.readFile(filePath, (err, data) => {
      if (err) {
        res.writeHead(404);
        res.end('not found');
        return;
      }
      res.writeHead(200, { 'Content-Type': mime(filePath) });
      res.end(data);
    });
  });
}

async function runPage(context, name, url, checks) {
  if (only.length && !only.includes(name)) return { name, ok: true, skipped: true, detail: [], errors: [] };
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
  });

  const detail = [];
  let ok = true;
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForTimeout(3000);
    for (const check of checks) {
      const result = await check(page);
      detail.push(result);
      if (!result.ok) ok = false;
    }
  } catch (e) {
    ok = false;
    errors.push(`exception: ${e.message}`);
  }

  if (errors.length) ok = false;
  await page.close();
  return { name, ok, detail, errors };
}

function printResults(results) {
  for (const result of results) {
    if (result.skipped) continue;
    console.log(`PAGE ${result.name}: ${result.ok ? 'PASS' : 'FAIL'}`);
    for (const d of result.detail) {
      console.log(`  check ${d.name}: ${d.ok ? 'PASS' : 'FAIL'}`);
    }
    for (const e of result.errors.slice(0, 8)) {
      console.log(`  error ${e}`);
    }
  }
}

async function main() {
  const server = createServer();
  await new Promise((resolve) => server.listen(port, host, resolve));

  const browser = await chromium.launch({
    headless: true,
    channel: process.env.PW_CHANNEL || undefined,   // e.g. PW_CHANNEL=chrome uses the installed Chrome
    args: [
      '--use-angle=swiftshader',
      '--use-gl=angle',
      '--ignore-gpu-blocklist',
      '--enable-webgl',
      '--disable-gpu-sandbox'
    ]
  });
  const context = await browser.newContext({ acceptDownloads: true });
  await context.addInitScript(() => sessionStorage.setItem('ag_feed', '1'));      // straight to the games, past the front page

  const base = `http://${host}:${port}`;
  const results = [];

  // CABALLO MODE, without SoundCloud: the games must not need the song
  results.push(
    await (async () => {
      const own = await browser.newContext();
      await own.addInitScript(() => sessionStorage.setItem('caballo_ag_feed', '1'));
      await own.route(/soundcloud/, (route) => route.fulfill({ contentType: 'text/javascript', body: '' }));
      const result = await runPage(own, 'caballo', `${base}/caballo/play/`, [
        async (page) => ({ name: 'a-horse-by-default', ok: await page.evaluate(() => AGEdition.on && CONFIG.meta.skin === 'quadruped' && CONFIG.meta.animal === 'horse' && !!window.Caballo) }),
        async (page) => ({ name: 'spanish-town-and-radio', ok: await page.evaluate(() => AGI18n.lang === 'es' && MapPresets.getByMode('WALKER')[0].name === 'Ciudad Constitución' && !!window.CaballoSong && !!CaballoSong.station.id && document.querySelectorAll('#cb-song [data-go]').length === 2) }),
        async (page) => ({ name: 'every-pad-has-its-recording', ok: await page.evaluate(async () => (await Promise.all(Botonazos.PADS.map((p) => fetch(`src/caballo/botonazos/${p.clip}.mp3`).then((r) => r.ok)))).every(Boolean)) }),
        async (page) => ({ name: 'the-lore-is-in-the-town', ok: await page.evaluate(async () => {
          window.app.loadGame('WALKER');
          const m = window.game.mundo; m.hoop = 9; m.cepas.forEach((c) => { c.found = true; }); m.beat.dompe = true;
          const before = Lore.open(m); m.zetas.forEach((z) => { z.got = true; });
          const saved = m.save(), clips = await Promise.all(['grabando', 'marihuanos'].map((n) => fetch(`src/caballo/botonazos/${n}.mp3`).then((r) => r.ok)));
          return before === 3 && Lore.open(m) === 12 && saved.zetas.length === 9 && m.frogs.length === 3 && m.now.id === 'cash' && clips.every(Boolean);
        }) }),
        async (page) => ({ name: 'the-horses-have-names', ok: await page.evaluate(async () => {
          const g = window.game; g.demo = null;
          for (let i = 0; i < 100 && !(g.mundo.named || []).length; i++) await new Promise((r) => setTimeout(r, 50));
          const names = g.mundo.named.map((n) => n.nick);
          return names.length >= 9 && names.every(Boolean) && new Set(names).size === names.length;
        }) }),
        async (page) => ({ name: 'the-map-opens-full-screen-and-the-game-waits', ok: await page.evaluate(async () => {
          window.game.started = true; window.game.demo = null;
          const wait = (ms) => new Promise((r) => setTimeout(r, ms)), big = document.getElementById('cb-big');
          const until = async (f) => { for (let i = 0; i < 100 && !f(); i++) await wait(50); };
          await until(() => document.body.classList.contains('cb-mundo')); document.getElementById('cb-map').click(); await wait(500);
          const c = big.querySelector('canvas'), open = big.open && AGShell.paused() && Math.min(innerWidth, innerHeight) - c.clientHeight < 140 && c.getContext('2d').getImageData(c.width / 2, c.height / 2, 1, 1).data[3] > 0;
          big.querySelector('button').click(); await until(() => !AGShell.paused());
          return open && !big.open && !AGShell.paused();
        }) }),
        async (page) => ({ name: 'two-modules-four-games', ok: await page.evaluate(() => document.querySelectorAll('.nav-link').length === 2 && getComputedStyle(document.querySelector('#game-rail a')).display === 'none' && document.querySelectorAll('#game-rail [data-mode]').length === 4 && AGQuest.STOPS.length === 4 && AGQuest.STOPS[3].level === 'BEAT/0') }),
        async (page) => ({ name: 'horse-in-every-game', ok: await page.evaluate(async () => {
          for (const id of AGEdition.games) {
            window.app.loadGame(id);
            const draw = Quadruped.draw; let horses = 0;
            window.game.demo = null;
            Quadruped.draw = function (kind) { if (kind === 'horse') horses++; return draw.apply(this, arguments); };
            for (let i = 0; i < 160 && !horses; i++) await new Promise((r) => setTimeout(r, 50));      // without a graphics card a frame can take a second
            Quadruped.draw = draw;
            if (!horses) return false;
          }
          return true;
        }) })
      ]);
      await own.close();
      return result;
    })()
  );

  // Its modules change inside one page: the radio never goes away, and one module is left each time
  results.push(
    await (async () => {
      const own = await browser.newContext();
      await own.addInitScript(() => sessionStorage.setItem('caballo_ag_feed', '1'));
      await own.route(/soundcloud/, (route) => route.fulfill({ contentType: 'text/javascript', body: '' }));
      const result = await runPage(own, 'caballo-shell', `${base}/caballo/`, [
        async (page) => ({ name: 'modules-change-without-a-cut', ok: await page.evaluate(async () => {
          const until = async (f) => { for (let i = 0; i < 300 && !f(); i++) await new Promise((r) => setTimeout(r, 50)); return f(); };
          const radio = window.CaballoRadio;
          for (const to of ['play', 'me', 'play', 'me']) {
            if (window.CaballoShell.page && window.CaballoShell.page !== to) window.CaballoShell.inner.AGSeam.go(to === 'play' ? './' : `${to}/`);
            if (!await until(() => window.CaballoShell.page === to)) return false;
            if (!await until(() => document.querySelectorAll('body > iframe').length === 1)) return false;
            if (window.CaballoShell.inner.CaballoSong !== radio) return false;
          }
          return true;
        }) })
      ]);
      await own.close();
      return result;
    })()
  );

  results.push(
    await runPage(context, 'play', `${base}/`, [
      async (page) => ({
        name: 'app-init',
        ok: await page.evaluate(() => !!window.app && !!window.game)
      }),
      async (page) => ({
        name: 'core-contracts-loaded',
        ok: await page.evaluate(() => !!window.DataModel && !!window.AGStorage && !!window.AGContracts && !!window.MapService && !!window.AssetRegistry)
      }),
      // PLAY shell contract: PlayPanels mounts a left panel (map selector)
      // and a right panel (mode cards). This replaced the earlier "no side
      // panels" design this check used to assert.
      async (page) => ({
        name: 'play-shell-panels',
        ok: await page.evaluate(() => !!document.getElementById('game-rail') && !!document.getElementById('play-drawer'))
      }),
      async (page) => ({
        name: 'the-game-is-the-editor',
        ok: await page.evaluate(async () => {
          const wait = (ms) => new Promise((r) => setTimeout(r, ms)), until = async (f) => { for (let i = 0; i < 120 && !f(); i++) await wait(50); return f(); };
          const map = MapPresets.getByMode('WALKER')[0], was = MyMaps.list().length;
          CONFIG.gameMode = 'WALKER'; Live.begin();
          if (!(await until(() => Live.on))) return false;
          window.__mapSelector.applyPreset(map); Live.leave(); Live.enter();
          const gems = () => game.environment.getCollectibles().length, n = gems(), press = (sel) => document.querySelector(sel).click();
          press('.lv-story [data-id=find]'); press('.lv-opts button:nth-child(4)');
          press('.lv-story [data-id=foes]'); press('.lv-opts button:nth-child(3)');
          Live.leave();
          const id = MapService.activeMapId('WALKER'), copy = MyMaps.isMine(id) && gems() === n + 1 && game.collectibleStatus.total === n + 1 && game.foes.length > 0 && game.started;
          window.__mapSelector.applyPreset(MyMaps.find(id));                       // built again from what was kept
          const kept = gems() === n + 1 && game.foes.length > 0;
          window.__mapSelector.applyPreset(map);
          const ours = gems() === n && !game.foes.length;
          MyMaps.remove(id);
          return copy && kept && ours && MyMaps.list().length === was;
        })
      }),
      async (page) => ({
        name: 'mode-isolated-map-storage',
        ok: await page.evaluate(() => {
          try {
            window.app.loadGame('WALKER');
            window.game.environment.updateData([{ type: 'box', x: 0, z: 0, w: 10, d: 10, h: 0 }]);
            window.app.loadGame('DRIFT');
            window.game.environment.updateData([
              { type: 'box', x: 0, z: 0, w: 10, d: 10, h: 0 },
              { type: 'box', x: 30, z: 0, w: 10, d: 10, h: 0 }
            ]);
            const w = window.MapService.load('WALKER') || [];
            const d = window.MapService.load('DRIFT') || [];
            return Array.isArray(w) && Array.isArray(d) && w.length === 1 && d.length === 2;
          } catch (e) {
            return false;
          }
        })
      }),
      async (page) => ({
        name: 'map-storage-envelope-versioned',
        ok: await page.evaluate(() => {
          try {
            if (!window.MapService) return false;
            window.MapService.save('WALKER', [{
              id: 'env_1',
              type: 'Group',
              assetId: 'box',
              pos: { x: 1, y: 0, z: 2 },
              rot: { x: 0, y: 0, z: 0 },
              scale: { x: 1, y: 1, z: 1 }
            }]);
            const raw = window.MapService.inspect('WALKER');
            if (!raw || raw.schema !== 'map_snapshot') return false;
            if (raw.storageVersion !== 1) return false;
            return !!(raw.payload && Array.isArray(raw.payload.instances) && raw.payload.instances.length === 1);
          } catch (e) {
            return false;
          }
        })
      }),
      async (page) => ({
        name: 'map-storage-legacy-array-migrates',
        ok: await page.evaluate(() => {
          try {
            if (window.AGStorage && typeof window.AGStorage.removeLocal === 'function') {
              window.AGStorage.removeLocal('map_walker', { legacyKeys: ['antigravity_map_walker'] });
            }
            const legacy = [{
              id: 'legacy_1',
              type: 'Group',
              assetId: 'legacy',
              pos: { x: 10, y: 0, z: 15 },
              rot: { x: 0, y: 0, z: 0 },
              scale: { x: 1, y: 1, z: 1 }
            }];
            localStorage.setItem('antigravity_map_walker', JSON.stringify(legacy));
            const loaded = window.MapService.load('WALKER');
            if (!Array.isArray(loaded) || loaded.length !== 1) return false;
            return loaded[0].id === 'legacy_1' && loaded[0].assetId === 'legacy';
          } catch (e) {
            return false;
          }
        })
      }),
      async (page) => ({
        name: 'single-game-change-handler',
        ok: await page.evaluate(() => {
          try {
            const original = window.app.loadGame.bind(window.app);
            let callCount = 0;
            window.app.loadGame = (mode) => {
              callCount += 1;
              return original(mode);
            };

            window.app.init();
            window.app.init();

            callCount = 0;
            window.dispatchEvent(new CustomEvent('antigravity-game-change', { detail: { mode: 'WALKER' } }));

            window.app.loadGame = original;
            return callCount === 1;
          } catch (e) {
            return false;
          }
        })
      }),
      async (page) => ({
        name: 'lifecycle-switch-100-no-input-leak',
        ok: await page.evaluate(() => {
          try {
            if (!window.app || !window.__agInputStats) return false;
            const start = { ...window.__agInputStats };
            for (let i = 0; i < 100; i++) {
              const mode = (i % 2 === 0) ? 'WALKER' : 'DRIFT';
              window.app.loadGame(mode);
            }
            const end = window.__agInputStats;
            if (!end) return false;
            const netListeners = (end.listenersBound - start.listenersBound) - (end.listenersUnbound - start.listenersUnbound);
            return end.activeInstances === 1 && netListeners === 0;
          } catch (e) {
            return false;
          }
        })
      }),
      async (page) => ({
        name: 'playtest-snapshot-overrides-runtime-map',
        ok: await page.evaluate(() => {
          try {
            if (!window.MapService || !window.app) return false;
            const mode = 'WALKER';
            const snapshot = [
              {
                id: 'pt_1',
                type: 'Group',
                assetId: 'pt',
                pos: { x: 100, y: 0, z: 100 },
                rot: { x: 0, y: 0, z: 0 },
                scale: { x: 1, y: 1, z: 1 },
                color: '#ccc',
                children: []
              },
              {
                id: 'pt_2',
                type: 'Objective',
                assetId: '__objective__',
                pos: { x: 200, y: 0, z: 200 },
                rot: { x: 0, y: 0, z: 0 },
                scale: { x: 1, y: 1, z: 1 },
                metadata: { objectiveId: 'pt_goal', completed: false }
              }
            ];
            window.MapService.freezePlaytestSnapshot(mode, snapshot);
            window.app.loadGame(mode);
            const obs = (window.game && window.game.environment && window.game.environment.obstacles) || [];
            if (obs.length !== snapshot.length) return false;
            return obs[0].id === 'pt_1' && obs[1].id === 'pt_2';
          } catch (e) {
            return false;
          }
        })
      }),
      async (page) => ({
        name: 'play-lowest-quality-keeps-its-colors',
        ok: await page.evaluate(async () => {
          const was = CONFIG.gameMode, go = (mode) => window.dispatchEvent(new CustomEvent('antigravity-game-change', { detail: { mode } }));
          AGWorld.setLite(true);
          let ok = true;
          for (const mode of ['DRIFT', 'PLATFORM', 'WALKER', 'DRIFT']) {
            go(mode);
            await new Promise((r) => setTimeout(r, 400));
            const gl = _renderer.GL, w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4);
            gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
            let white = 0;
            for (let k = 0; k < px.length; k += 4) if (px[k] > 250 && px[k + 1] > 250 && px[k + 2] > 250) white++;
            ok = ok && white / (w * h) < 0.2;
          }
          AGWorld.setLite(false);
          go(was);
          await new Promise((r) => setTimeout(r, 400));
          return ok;
        })
      }),
      async (page) => ({
        name: 'play-collision-block-and-trigger-runtime',
        ok: await page.evaluate(() => {
          try {
            if (!window.MapService || !window.app) return false;
            const mode = 'WALKER';
            const snapshot = [
              {
                id: 'blk_1',
                type: 'Group',
                assetId: 'wall',
                pos: { x: 120, y: 0, z: 0 },
                rot: { x: 0, y: 0, z: 0 },
                scale: { x: 1, y: 1, z: 1 },
                color: '#ccc',
                children: [],
                collision: {
                  type: 'block',
                  aabb: { offset: { x: 0, y: 0, z: 0 }, halfExtents: { x: 40, y: 40, z: 40 } }
                }
              },
              {
                id: 'trg_1',
                type: 'Objective',
                assetId: '__objective__',
                pos: { x: 260, y: 0, z: 0 },
                rot: { x: 0, y: 0, z: 0 },
                scale: { x: 1, y: 1, z: 1 },
                metadata: { objectiveId: 'goal_1', completed: false },
                collision: {
                  type: 'trigger',
                  aabb: { offset: { x: 0, y: 0, z: 0 }, halfExtents: { x: 50, y: 50, z: 50 } }
                }
              }
            ];
            window.MapService.freezePlaytestSnapshot(mode, snapshot);
            window.app.loadGame(mode);
            const env = window.game.environment;
            const blocked = env.resolveCircleBlocksXZ(120, 0, 30);
            const triggerHits = env.collectTriggerHitsXZ(260, 0, 20);
            return blocked.collided === true && Array.isArray(triggerHits) && triggerHits.includes('goal_1');
          } catch (e) {
            return false;
          }
        })
      }),
      async (page) => ({
        name: 'play-spawn-from-map-snapshot',
        ok: await page.evaluate(() => {
          try {
            if (!window.MapService || !window.app) return false;
            const mode = 'WALKER';
            const snapshot = [
              {
                id: 'spawn_1',
                type: 'Spawn',
                assetId: '__spawn__',
                pos: { x: 480, y: 0, z: -320 },
                rot: { x: 0, y: 0, z: 0 },
                scale: { x: 1, y: 1, z: 1 },
                metadata: { role: 'player_spawn' },
                collision: {
                  type: 'none',
                  aabb: { offset: { x: 0, y: 0, z: 0 }, halfExtents: { x: 30, y: 30, z: 30 } }
                }
              }
            ];
            window.MapService.freezePlaytestSnapshot(mode, snapshot);
            window.app.loadGame(mode);
            const p = window.game && window.game.playerPosition;
            if (!p) return false;
            return Math.abs(p.x - 480) < 1 && Math.abs(p.z + 320) < 1;
          } catch (e) {
            return false;
          }
        })
      }),
      async (page) => ({
        name: 'play-interior-enter-exit-flow',
        ok: await page.evaluate(() => {
          try {
            if (!window.MapService || !window.app) return false;
            const mode = 'WALKER';
            const snapshot = [
              {
                id: 'spawn_exterior',
                type: 'Spawn',
                assetId: '__spawn__',
                pos: { x: 0, y: 0, z: 0 },
                rot: { x: 0, y: 0, z: 0 },
                scale: { x: 1, y: 1, z: 1 },
                metadata: { role: 'player_spawn' },
                collision: {
                  type: 'none',
                  aabb: { offset: { x: 0, y: 0, z: 0 }, halfExtents: { x: 30, y: 30, z: 30 } }
                }
              },
              {
                id: 'door_exterior',
                type: 'InteriorDoor',
                assetId: '__interior_door__',
                pos: { x: 120, y: 0, z: 0 },
                rot: { x: 0, y: 0, z: 0 },
                scale: { x: 1, y: 1, z: 1 },
                metadata: { role: 'interior_door' },
                collision: {
                  type: 'trigger',
                  aabb: { offset: { x: 0, y: 0, z: 0 }, halfExtents: { x: 60, y: 80, z: 40 } }
                }
              }
            ];
            window.MapService.freezePlaytestSnapshot(mode, snapshot);
            window.app.loadGame(mode);
            const g = window.game;
            if (!g || typeof g.enterInterior !== 'function' || typeof g.exitInterior !== 'function') return false;
            const exteriorCount = (g.environment && g.environment.obstacles) ? g.environment.obstacles.length : -1;
            if (exteriorCount !== 2) return false;
            const entered = g.enterInterior('door_exterior');
            if (!entered) return false;
            const interiorCount = (g.environment && g.environment.obstacles) ? g.environment.obstacles.length : 0;
            if (interiorCount < 6) return false;
            const hasInteriorExit = g.environment.obstacles.some((o) => o && o.id === 'interior_exit_door');
            if (!hasInteriorExit) return false;
            const exited = g.exitInterior();
            if (!exited) return false;
            const restoredCount = (g.environment && g.environment.obstacles) ? g.environment.obstacles.length : -1;
            return restoredCount === exteriorCount;
          } catch (e) {
            return false;
          }
        })
      })
    ])
  );

  // What Explorer's maps and every game took from CABALLO MODE: rules, powers, tricks.
  results.push(
    await runPage(context, 'action', `${base}/`, [
      async (page) => ({ name: 'boss-guards-the-flag', ok: await page.evaluate(() => {
        document.body.classList.remove('ag-feed');
        __mapSelector.applyPreset(MapPresets.getById('walker-ghost-town'));
        const g = window.game, step = (n, f) => { for (let i = 0; i < n; i++) { if (f && f()) return; g.update(1 / 60); } }, p = g.playerPosition, flag = () => g.environment.getObjectives()[0];
        g.demo = null; g.started = true;
        const a = g.action, b = a.boss, shut = flag().metadata.locked;
        g.environment.getCollectibles().forEach((c) => { p.x = c.pos.x; p.z = c.pos.z; p.y = 0; g.lives[0] = 5; step(4); });
        const still = flag().metadata.locked, there = g._nextStop().pos.x === b.x;
        p.x = b.x + 300; p.z = b.z;
        step(9000, () => {
          g.lives[0] = 5; if (b.state === 'gone') return true;
          if (b.state === 'dizzy' && !b.inv) { const d = Math.hypot(p.x - b.x, p.z - b.z) || 1; if (d > 240) { p.x = b.x + (p.x - b.x) / d * 230; p.z = b.z + (p.z - b.z) / d * 230; } g.body.vx = (b.x - p.x) / d * 600; g.body.vz = (b.z - p.z) / d * 600; }
        });
        const open = b.state === 'gone' && !flag().metadata.locked;
        p.x = flag().pos.x; p.z = flag().pos.z; p.y = 0; step(120);
        return shut && still && there && open && g.over;
      }) }),
      async (page) => ({ name: 'take-a-car-and-it-all-comes-back', ok: await page.evaluate(() => {
        __mapSelector.applyPreset(MapPresets.getById('walker-dos-mundos'));
        const g = window.game, env = g.environment, n = env._solids.length, c = env._solids.find((o) => /^Car_/.test(o.assetId));
        g.demo = null; g.started = true; g.playerPosition.x = c.pos.x + 110; g.playerPosition.z = c.pos.z; g.update(1 / 60);
        const took = g.action.drive() && !!g.action.car && g.action.stars === 1; g.update(1 / 60);
        const fast = g.body.sprint > 900; g.restart(); g.update(1 / 60);
        return took && fast && env._solids.length === n && g.body.radius === 30 && g.body.sprint === 540;
      }) }),
      async (page) => ({ name: 'editor-keeps-boss-police-and-powers', ok: await page.evaluate(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms)), st = (id) => document.querySelector(`.lv-story [data-id=${id}]`).click(), op = (t) => [...document.querySelectorAll('.lv-opts button')].find((b) => b.textContent === t).click();
        Live.enter(); await wait(400);
        st('boss'); op('👽'); op('＋'); Live.targets('boss')[0].set(300, -500); st('police'); op('🚫'); st('powers'); op('🧲'); await wait(700); Live.leave(); await wait(300);
        const m = MyMaps.list('WALKER')[0], q = MapPresets.rulesOf(m), b = window.game.action.boss;
        MyMaps.remove(m.id);
        return q.boss.kind === 'Alien' && q.boss.hp === 7 && q.boss.x === 300 && q.boss.z === -500 && q.police === false && q.powers.length === 4 && b.kind === 'Alien' && b.x === 300;
      }) }),
      async (page) => ({ name: 'powers-in-every-game', ok: await page.evaluate(async () => {
        for (const [id, n, power] of [['WALKER', 5, 'turbo'], ['DRIFT', 3, 'ice'], ['PLATFORM', 3, 'float'], ['RUNNER', 3, 'push'], ['GOLF', 1, null], ['PUZZLE', 0, null]]) {
          window.app.loadGame(id); window.game.demo = null; window.game.started = true;
          for (let i = 0; i < 160 && document.querySelectorAll('#fx-pads button').length !== n; i++) await new Promise((r) => setTimeout(r, 50));
          if (document.querySelectorAll('#fx-pads button').length !== n || (power && !AGPowers.hit(power))) return false;
        }
        return true;
      }) })
    ])
  );

  results.push(
    await (async () => {
      if (only.length && !only.includes('net')) return { name: 'net', ok: true, skipped: true, detail: [], errors: [] };
      const { start } = await import('../server/local.mjs');
      let rooms = await start({ port: 0 }); const at = rooms.port;
      const own = await browser.newContext(), friend = await own.newPage(), until = async (page, f, arg) => { try { await page.waitForFunction(f, arg, { timeout: 25000 }); return true; } catch (e) { return false; } };
      await friend.addInitScript(() => { if (location.pathname === '/') sessionStorage.setItem('ag_feed', '1'); });
      await friend.goto(`${base}/?port=${at}`); await until(friend, () => window.game && window.__mapSelector && window.Net);
      await friend.evaluate(() => { __mapSelector.applyPreset(MapPresets.getById('walker-harbor')); game.started = true; Net.enter('smoke-room'); });
      await until(friend, () => Net.me);
      const result = await runPage(own, 'net', `${base}/?room=smoke-room&port=${at}`, [
        async (page) => ({ name: 'a-link-brings-you-beside-them', ok: await until(page, () => { const p = [...Net.peers.values()][0]; return p && p.at && MapService.activeMapId('WALKER') === 'walker-harbor' && Math.hypot(p.at.x - game.body.pos.x, p.at.z - game.body.pos.z) < 400 && !/room=/.test(location.search); }) }),
        async (page) => { await friend.evaluate(() => { const p = game.environment.resolveCircleBlocksXZ(game.body.pos.x + 300, game.body.pos.z, 40); game.body.place(p.x, 0, p.z); window.__at = [p.x, p.z]; }); const to = await friend.evaluate(() => window.__at); return { name: 'you-see-them-move', ok: await until(page, ([x, z]) => { const p = [...Net.peers.values()][0]; return p && p.at && Math.hypot(p.at.x - x, p.at.z - z) < 60; }, to) }; },
        async (page) => { const a = await page.evaluate(() => { game.started = true; const p = [...Net.peers.values()][0].at, q = game.environment.resolveCircleBlocksXZ(p.x + 120, p.z, 40); game.body.place(q.x, 0, q.z); window.__from = [q.x, q.z]; return true; }); await friend.evaluate(() => Net.did('push')); return { name: 'a-push-moves-you', ok: a && await until(page, () => Math.hypot(game.body.pos.x - __from[0], game.body.pos.z - __from[1]) > 40) }; },
        async (page) => { const bad = new WebSocket(`ws://127.0.0.1:${at}/room/smoke-room`, { headers: { origin: 'http://localhost:1' } }); await new Promise((ok) => { bad.onopen = ok; });
          bad.send(JSON.stringify({ t: 'hi', look: { skin: 'quadruped', animal: 'constructor', hat: { type: 'constructor' }, face: { style: 'Emoji', emoji: '<b>hi</b>' } } }));
          const s = await page.evaluate(() => ['WALKER:walker-harbor', Date.now(), game.body.pos.x + 90, 0, game.body.pos.z + 90, 0, 0, 0, 0, 1, 0, 'constructor', '__proto__', 'Tank_1', 9]); bad.send(JSON.stringify({ t: 's', s }));
          const ok = await until(page, () => Net.peers.size === 2 && [...Net.peers.values()][1].at) && await page.evaluate(async () => { const f = frameCount; await new Promise((r) => setTimeout(r, 1500)); return frameCount > f && ![...Net.peers.values()].some((p) => p.broken); });
          bad.close(); return { name: 'nobody-can-break-your-game', ok }; }
      ]);
      // The connection falls and comes back on its own.
      await friend.evaluate(() => { window.__me = Net.me; }); rooms.server.closeAllConnections(); rooms.rooms.forEach((r) => [...r.all.keys()].forEach((s) => s.destroy())); await new Promise((r) => rooms.server.close(r));
      const fell = await until(friend, () => Net.status === 'wait'); rooms = await start({ port: at });
      const back = { name: 'comes-back-on-its-own', ok: fell && await until(friend, () => Net.status === 'on') }; result.detail.push(back); if (!back.ok) result.ok = false;
      await own.close(); rooms.server.closeAllConnections(); rooms.server.close();
      return result;
    })()
  );

  results.push(
    await runPage(context, 'models', `${base}/model/`, [
      async (page) => ({
        name: 'modeller-init',
        ok: await page.evaluate(() => !!window.modeller && !!window.game)
      }),
      async (page) => ({
        name: 'add-primitive',
        ok: await page.evaluate(() => {
          const before = window.modeller.objects.length;
          window.modeller.addPrimitive('Cube');
          return window.modeller.objects.length === before + 1;
        })
      }),
      async (page) => ({
        name: 'asset-contract-valid',
        ok: await page.evaluate(() => {
          const defs = window.modeller._toAssetDefinitions();
          if (!defs.length) return false;
          const result = window.DataModel.validateAssetDefinition(defs[0]);
          return result.ok;
        })
      }),
      async (page) => ({
        name: 'registry-sync-from-models',
        ok: await page.evaluate(() => {
          const defs = window.AssetRegistry.getAll();
          return Array.isArray(defs) && defs.length === window.modeller.objects.length;
        })
      }),
      async (page) => ({
        name: 'asset-registry-envelope-versioned',
        ok: await page.evaluate(() => {
          try {
            const raw = window.AGStorage ? window.AGStorage.getLocal('asset_registry') : null;
            if (!raw || typeof raw !== 'object') return false;
            if (raw.schema !== 'asset_registry') return false;
            if (raw.storageVersion !== 1) return false;
            return !!(raw.payload && Array.isArray(raw.payload.assets));
          } catch (e) {
            return false;
          }
        })
      })
    ])
  );

  results.push(
    await runPage(context, 'moves', `${base}/move/`, [
      async (page) => ({
        name: 'studio-init',
        ok: await page.evaluate(() => !!window.studio && !!window.game)
      }),
      async (page) => ({
        name: 'create-clip',
        ok: await (async () => {
          const before = await page.evaluate(() => Object.keys(window.game.character.animator.clips).length);
          await page.evaluate(() => window.studio.overlay.showTab('library'));
          await page.getByRole('button', { name: 'New', exact: true }).click({ timeout: 8000 });
          await page.waitForTimeout(150);
          const after = await page.evaluate(() => Object.keys(window.game.character.animator.clips).length);
          return after > before;
        })()
      }),
      async (page) => ({
        name: 'moves-no-newclip-ghost-default',
        ok: await page.evaluate(() => {
          try {
            const names = Object.keys(window.game.character.animator.clips || {});
            if (!Array.isArray(names) || names.length === 0) return false;
            return !names.includes('NewClip');
          } catch (e) {
            return false;
          }
        })
      }),
      async (page) => ({
        name: 'moves-new-clip-default-loop',
        ok: await page.evaluate(() => {
          try {
            const clips = window.game.character.animator.clips || {};
            const names = Object.keys(clips).filter((n) => /^Clip_\d+$/.test(n));
            if (!names.length) return false;
            const clip = clips[names[names.length - 1]];
            return !!clip && clip.loop === true && Math.abs((clip.duration || 0) - 2.0) < 0.001;
          } catch (e) {
            return false;
          }
        })
      }),
      async (page) => ({
        name: 'moves-craft',
        ok: await page.evaluate(() => {
          const s = window.studio, a = CONFIG.anatomy;
          const all = Object.values(Craft.WALKS).map((w) => Craft.walk(w.p, a)).concat(Object.keys(Craft.ACTIONS).map((id) => Craft.action(id, a)));
          return all.every((clip) => Object.keys(Craft.TOOLS).every((tool) => {
            s.openCraft('Check', JSON.parse(JSON.stringify(clip)));
            const long = s.duration, used = s.craftTool(tool), path = s.motion().path;
            const good = path.every((j) => Object.values(j).every((v) => v.every(Number.isFinite)));
            if (used) s.travel(true);
            return good && Math.abs(s.duration - long) < 1e-6;
          }));
        })
      }),
      async (page) => ({
        name: 'animation-clip-contract',
        ok: await page.evaluate(() => {
          const clip = window.studio.clip && window.studio.clip.toJSON ? window.studio.clip.toJSON() : null;
          if (!clip) return false;
          return window.DataModel.validateAnimationClip(window.DataModel.createAnimationClip(clip)).ok;
        })
      })
    ])
  );

  results.push(
    await runPage(context, 'cinematic', `${base}/cinematic/`, [
      async (page) => ({
        name: 'scene-init',
        ok: await page.evaluate(() => sceneStudio.scene.people.length > 0 && sceneStudio.scene.shots.length > 0)
      }),
      async (page) => ({
        name: 'scene-templates-use-known-models',
        ok: await page.evaluate(() => SceneTemplates.list.every((t) =>
          t.objects.every((o) => sceneStudio.models[o.model]) &&
          t.people.every((p) => Object.values(p.takes).every((k) => Mannequin.MOVES[k.move]))))
      }),
      async (page) => ({
        name: 'scene-add-person-and-shot',
        ok: await page.evaluate(() => {
          const s = sceneStudio.scene, people = s.people.length, shots = s.shots.length;
          sceneStudio.addPerson('mannequin');
          sceneStudio.addShot();
          return s.people.length === people + 1 && s.shots.length === shots + 1;
        })
      }),
      // CINEMATIC is one more game: same shell, and a take can be acted live.
      async (page) => ({
        name: 'scene-uses-the-game-shell',
        ok: await page.evaluate(() => !!document.getElementById('gs') && !!document.getElementById('play-drawer') && window.game.id === 'SCENES')
      }),
      async (page) => ({
        name: 'scene-act-a-take',
        ok: await page.evaluate(async () => {
          document.querySelectorAll('.tut-start').forEach((b) => b.click());
          sceneStudio.loadMovie('stairs');
          sceneStudio.startAct();
          const act = sceneStudio.act;
          act.wait = 0; act.dur = 0.6;
          for (let i = 0; i < 100 && sceneStudio.act; i++) await new Promise((r) => setTimeout(r, 100));
          const take = act.person.takes[act.shot.id];
          return !sceneStudio.act && take.acted.frames.length > 8 && !!sceneStudio.jointsAt(act.person, 0.3);
        })
      })
    ])
  );

  results.push(
    await runPage(context, 'maps', `${base}/map/`, [
      async (page) => ({
        name: 'map-init',
        ok: await page.evaluate(() => !!window.mapEditor && !!window.gridEditor && !!window.game)
      }),
      async (page) => ({
        name: 'map-contract-fixed-8',
        ok: await page.evaluate(() => {
          if (!window.MapContracts) return false;
          return window.MapContracts.ROOT_GRID_SIZE === 8
            && window.MapContracts.SUBGRID_SIZE === 8
            && window.MapContracts.MAX_FRACTAL_DEPTH === 3;
        })
      }),
      async (page) => ({
        name: 'grid-root-is-8x8',
        ok: await page.evaluate(() => {
          const g = window.gridEditor;
          if (!g) return false;
          if (g.gridSize !== 8) return false;
          if (!Array.isArray(g.grid) || g.grid.length !== 8) return false;
          return g.grid.every((row) => Array.isArray(row) && row.length === 8);
        })
      }),
      async (page) => ({
        name: 'legacy-grid-16-migrates-to-8',
        ok: await page.evaluate(() => {
          try {
            const legacy = Array(16).fill().map(() => Array(16).fill(null));
            const legacyObj = { type: 'objective', id: 'legacy_obj_1', x: 4, y: 6, w: 2, h: 2, rot: 1 };
            for (let y = 6; y < 8; y++) {
              for (let x = 4; x < 6; x++) legacy[y][x] = legacyObj;
            }
            localStorage.setItem('antigravity_grid', JSON.stringify(legacy));
            window.gridEditor.loadState();
            const g = window.gridEditor.grid;
            if (!Array.isArray(g) || g.length !== 8) return false;
            if (!g.every((row) => Array.isArray(row) && row.length === 8)) return false;
            let hasLegacy = false;
            for (let y = 0; y < 8; y++) {
              for (let x = 0; x < 8; x++) {
                const c = g[y][x];
                if (c && c.id === 'legacy_obj_1') hasLegacy = true;
              }
            }
            return hasLegacy;
          } catch (e) {
            return false;
          }
        })
      }),
      async (page) => ({
        name: 'grid-sync-map-instance-contract',
        ok: await page.evaluate(() => {
          window.gridEditor.clearGrid();
          window.gridEditor.placeObject(0, 0, 'wall', 1, 1, 2);
          const list = window.game.environment.obstacles || [];
          if (!list.length) return false;
          const last = list[list.length - 1];
          const mapInstance = window.DataModel.createMapInstance({
            assetId: last.assetId || last.type || 'wall',
            mode: window.game.activeContext || 'WALKER',
            transform: {
              position: last.pos || { x: 0, y: 0, z: 0 },
              rotation: last.rot || { x: 0, y: 0, z: 0 },
              scale: last.scale || { x: 1, y: 1, z: 1 }
            }
          });
          return window.DataModel.validateMapInstance(mapInstance).ok;
        })
      }),
      async (page) => ({
        name: 'maps-catalog-equals-registry',
        ok: await page.evaluate(() => {
          const reg = window.AssetRegistry.getAll().map((a) => a.id).sort();
          const map = window.mapEditor.assets.map((a) => a.id).sort();
          if (reg.length !== map.length) return false;
          return reg.every((id, i) => id === map[i]);
        })
      }),
      async (page) => ({
        name: 'maps-collision-explicit-per-instance',
        ok: await page.evaluate(() => {
          try {
            window.gridEditor.clearGrid();
            window.gridEditor.placeObject(0, 0, 'wall', 1, 1, 0);
            const cell = window.gridEditor.grid[0][0];
            if (!cell) return false;
            window.gridEditor.selectedObjectId = cell.id;
            window.gridEditor.setSelectedCollisionType('block');
            const obs = window.game.environment.obstacles || [];
            const target = obs.find((o) => o.id === cell.id);
            return !!(target && target.collision && target.collision.type === 'block' && target.collision.aabb && target.collision.aabb.halfExtents);
          } catch (e) {
            return false;
          }
        })
      }),
      async (page) => ({
        name: 'maps-authoring-kit-minimal',
        ok: await page.evaluate(() => {
          // Full authoring kit: collectible + npc joined the minimal set when
          // presets/games started using them (gems, guards, plaza NPCs).
          const expected = ['select', 'floor', 'grass', 'sand', 'wood', 'road', 'water', 'wall', 'spawn', 'objective', 'collectible', 'npc', 'interior_door', 'erase'];
          const list = (window.gridEditor && window.gridEditor.authoringCatalog) || [];
          const ids = list.map((x) => x.id);
          if (ids.length !== expected.length) return false;
          return expected.every((id, idx) => ids[idx] === id);
        })
      }),
      // GameSpec v1: an emoji-grid spec must compile into an applicable preset
      // (auto-floor under features, auto wall orientation) and load onto the
      // editable grid. This is the LLM-facing authoring contract.
      async (page) => ({
        name: 'maps-gamespec-emoji-compile',
        ok: await page.evaluate(() => {
          try {
            const text = [
              'name: SmokeSpec', 'mode: WALKER', 'map:',
              '🧱🧱🧱🧱🧱🧱🧱🧱',
              '🧱🚩⬜🌲⬜💎⬜🧱',
              '🧱⬜⬜⬜⬜⬜🌀🧱',
              '🧱🧱🧱🧱🧱🧱🧱🧱'
            ].join('\n');
            const spec = window.EmojiMapSpec.parse(text);
            const { preset, errors } = window.EmojiMapSpec.compile(spec);
            if (errors.length) return false;
            const t = (ty) => preset.cells.filter((c) => c.type === ty).length;
            // 20 walls (8+8 top/bottom + 2+2 sides), 1 spawn, 1 gem,
            // 1 objective, 1 pine + auto-floors
            if (!(t('wall') === 20 && t('spawn') === 1 && t('collectible') === 1
                && t('objective') === 1 && t('Pine_1') === 1 && t('floor') >= 10)) return false;
            // vertical wall runs must auto-orient rot:1 (side columns)
            const sideWall = preset.cells.find((c) => c.type === 'wall' && c.x === 0 && c.y === 1);
            if (!sideWall || sideWall.rot !== 1) return false;
            // and it must apply onto the editable grid end-to-end
            const res = window.GameSpec.apply(text);
            return !!(res.ok && res.surface === 'MAPS' && window.__agLastMapValidation
              && window.__agLastMapValidation.ready === true);
          } catch (e) {
            return false;
          }
        })
      }),
      async (page) => ({
        name: 'maps-playtest-validation-guard',
        ok: await page.evaluate(() => {
          try {
            window.gridEditor.clearGrid();
            window.mapEditor.refreshPlaytestState();
            const first = window.__agLastMapValidation;
            if (!first || first.ready !== false) return false;
            if (!Array.isArray(first.reasons) || first.reasons.length < 2) return false;

            window.gridEditor.placeObject(0, 0, 'spawn', 1, 1, 0);
            window.gridEditor.placeObject(1, 0, 'objective', 1, 1, 0);
            window.mapEditor.refreshPlaytestState();
            const second = window.__agLastMapValidation;
            if (!second || second.ready !== true) return false;
            return second.summary.spawn === 1 && second.summary.objective === 1;
          } catch (e) {
            return false;
          }
        })
      })
    ])
  );

  await browser.close();
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));

  printResults(results);
  const failed = results.some((r) => !r.ok);
  if (failed) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
