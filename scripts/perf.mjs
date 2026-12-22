import http from 'http';
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';

const root = process.cwd();
const host = '127.0.0.1';
const port = 4173;
const MIN_FPS = Number(process.env.MIN_FPS || 24);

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

function makeStressSnapshot(mode, count = 80) {
  const list = [];
  const side = Math.ceil(Math.sqrt(count));
  const spacing = 90;
  const origin = -Math.floor(side / 2) * spacing;

  list.push({
    id: `${mode}_spawn`,
    type: 'Spawn',
    assetId: '__spawn__',
    pos: { x: 0, y: 0, z: 0 },
    rot: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    metadata: { role: 'player_spawn' },
    collision: {
      type: 'none',
      aabb: { offset: { x: 0, y: 0, z: 0 }, halfExtents: { x: 28, y: 28, z: 28 } }
    }
  });

  list.push({
    id: `${mode}_goal`,
    type: 'Objective',
    assetId: '__objective__',
    pos: { x: 200, y: 0, z: 200 },
    rot: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    metadata: { objectiveId: `${mode}_goal`, completed: false },
    collision: {
      type: 'trigger',
      aabb: { offset: { x: 0, y: 0, z: 0 }, halfExtents: { x: 45, y: 45, z: 45 } }
    }
  });

  let idx = 0;
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      if (idx >= count) break;
      const px = origin + x * spacing;
      const pz = origin + y * spacing;
      if (Math.abs(px) < 140 && Math.abs(pz) < 140) continue; // keep spawn area clear
      list.push({
        id: `${mode}_obj_${idx}`,
        type: 'Group',
        assetId: '__wall__',
        pos: { x: px, y: 0, z: pz },
        rot: { x: 0, y: 0, z: 0 },
        scale: { x: 1.6, y: 1.8, z: 1.6 },
        color: '#7d8793',
        children: [{
          id: `${mode}_obj_${idx}_mesh`,
          type: 'Cube',
          pos: { x: 0, y: 0, z: 0 },
          rot: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
          color: '#7d8793'
        }],
        collision: {
          type: 'block',
          aabb: { offset: { x: 0, y: 0, z: 0 }, halfExtents: { x: 45, y: 70, z: 45 } }
        }
      });
      idx += 1;
    }
    if (idx >= count) break;
  }

  return list;
}

// warmup: the first scenario waits for adaptQuality() (sketch.js) to settle.
async function runScenario(page, mode, warmup) {
  const summary = await page.evaluate(async ({ mode, snapshot, warmup }) => {
    if (!window.app || !window.MapService || !window.__agPerfMonitor) {
      return { ok: false, reason: 'missing globals' };
    }
    window.MapService.freezePlaytestSnapshot(mode, snapshot);
    window.app.loadGame(mode);

    const game = window.game;
    if (!game || !game.input) return { ok: false, reason: 'missing game/input' };

    // Warmup
    await new Promise((r) => setTimeout(r, warmup));
    window.__agPerfMonitor.reset();

    // Simulate sustained gameplay input
    game.input.keys['KeyW'] = true;
    game.input.keys['ShiftLeft'] = true;
    await new Promise((r) => setTimeout(r, 10000));
    game.input.keys['KeyW'] = false;
    game.input.keys['ShiftLeft'] = false;

    const perf = window.__agPerfMonitor.summary();
    return { ok: true, mode, ...perf };
  }, { mode, snapshot: makeStressSnapshot(mode), warmup });

  return summary;
}

function format(summary) {
  return `${summary.mode}: fpsAvg=${summary.fpsAvg.toFixed(1)} msAvg=${summary.msAvg.toFixed(2)} msP50=${summary.msP50.toFixed(2)} msP95=${summary.msP95.toFixed(2)} count=${summary.count}`;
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
  const context = await browser.newContext();
  await context.addInitScript(() => sessionStorage.setItem('ag_feed', '1'));      // straight to the games, past the front page
  const page = await context.newPage();
  await page.goto(`http://${host}:${port}/index.html`, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.waitForTimeout(2500);

  const walker = await runScenario(page, 'WALKER', 9000);
  const drift = await runScenario(page, 'DRIFT', 1500);

  console.log(`PERF TARGET: fpsAvg >= ${MIN_FPS} (set MIN_FPS=30 on real desktop hardware)`);
  if (walker.ok) console.log(format(walker));
  else console.log(`WALKER: FAIL (${walker.reason || 'unknown'})`);
  if (drift.ok) console.log(format(drift));
  else console.log(`DRIFT: FAIL (${drift.reason || 'unknown'})`);

  const pass = walker.ok && drift.ok && walker.fpsAvg >= MIN_FPS && drift.fpsAvg >= MIN_FPS;
  await browser.close();
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));

  process.exit(pass ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
