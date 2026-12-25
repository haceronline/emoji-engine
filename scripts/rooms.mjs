// scripts/rooms.mjs — the rooms, without a browser: node scripts/rooms.mjs
import { registerHooks } from 'node:module';
import { start } from '../server/local.mjs';
import { look, state } from '../server/room.js';
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), S = (x, place = 'WALKER:a') => [place, 1, x, 0, 0, 0, 0, 0, 0, 1, 0, '', '', '', 0];
let bad = 0; const check = (name, ok) => { console.log(`  check ${name}: ${ok ? 'PASS' : 'FAIL'}`); if (!ok) bad++; };
const { port, server, rooms } = await start({ port: 0 });
const enter = (code, origin = 'http://localhost:1') => new Promise((ok) => { const ws = new WebSocket(`ws://127.0.0.1:${port}/room/${code}`, { headers: { origin } }), c = { ws, got: [], closed: 0, say: (m) => ws.send(typeof m === 'string' ? m : JSON.stringify(m)), of: (t) => c.got.filter((m) => m.t === t) }; ws.onmessage = (e) => c.got.push(JSON.parse(e.data)); ws.onclose = (e) => { c.closed = e.code; ok(c); }; ws.onopen = () => { c.say({ t: 'hi', look: { c: { head: '#ff0000' } } }); ok(c); }; ws.onerror = () => {}; });

const a = await enter('room-one'), b = await enter('room-one'), z = await enter('room-two'); await wait(60);
check('two-meet', a.of('in').length === 1 && b.of('you')[0].all.length === 1 && a.of('you')[0].tag !== b.of('you')[0].tag);
for (let i = 0; i < 10; i++) { a.say({ t: 's', s: S(i) }); await wait(20); } await wait(150);
check('moves-arrive-together', b.of('s').length > 0 && b.of('s').length < 6 && b.of('s').at(-1).l[0][3] === 9 && a.of('s').length === 0);
check('rooms-are-apart', z.of('s').length === 0 && z.of('in').length === 0);
a.say({ t: 'e', e: 'push' }); a.say({ t: 'e', e: 'rude' }); await wait(60);
check('only-known-events', b.of('e').length === 1 && b.of('e')[0].e === 'push');
['nope', '[]', 'null', '{"t":"s","s":[1]}', JSON.stringify({ t: 's', s: S('<b>') }), JSON.stringify({ t: 's', s: S(1, '<img>') })].forEach((m) => a.say(m)); const n = b.of('s').length; await wait(200);
check('nonsense-goes-nowhere', b.of('s').length === n && !a.closed && state(S(NaN)) === null && look({ a: { b: { c: 1 } } }).a.b === null);
b.ws.close(); await wait(60);
check('leaving-is-told', a.of('out').length === 1);
z.say('x'.repeat(5000)); await wait(60); check('too-big-is-out', z.closed === 4009);
for (let i = 0; i < 200; i++) a.say({ t: 's', s: S(i) }); await wait(120); check('too-fast-is-out', a.closed === 4008);
const many = []; for (let i = 0; i < 21; i++) many.push(await enter('room-big')); await wait(150);
check('twenty-and-no-more', many.filter((c) => c.closed === 4001).length === 1 && new Set(many.flatMap((c) => c.of('you').map((m) => m.tag))).size === 20);
const far = await enter('room-one', 'https://example.com'); check('other-pages-cannot', far.closed > 0 && !far.got.length);
many.forEach((c) => c.ws.close()); await wait(100); check('empty-rooms-go', rooms.size === 0);
server.close();

// Cloudflare's side with stand-ins for its sockets: that it wakes up with everyone still in.
registerHooks({ resolve: (s, c, next) => (s === 'cloudflare:workers' ? { url: 'data:text/javascript,export class DurableObject{constructor(ctx,env){this.ctx=ctx;this.env=env}}', shortCircuit: true } : next(s, c)) });
const pair = []; globalThis.WebSocketPair = class { constructor() { const s = { sent: [], send(m) { this.sent.push(JSON.parse(m)); }, close() {}, serializeAttachment(k) { this.kept = structuredClone(k); }, deserializeAttachment() { return this.kept || null; } }; pair.push(s); this[0] = {}; this[1] = s; } };
const Was = globalThis.Response; globalThis.Response = class { constructor(body, o = {}) { Object.assign(this, { body, status: 200 }, o); } };
const { Rooms, default: worker } = await import('../server/worker.js'), socks = [], ctx = { acceptWebSocket: (s) => socks.push(s), getWebSockets: () => socks, storage: { getAlarm: async () => null, setAlarm: async () => {} } };
const one = new Rooms(ctx, {}); await one.fetch(); await one.fetch(); pair.forEach((s) => one.webSocketMessage(s, '{"t":"hi","look":{}}'));
const two = new Rooms(ctx, {}); two.webSocketMessage(pair[0], JSON.stringify({ t: 's', s: S(5) })); await wait(150);
check('cloudflare-wakes-up', pair[1].sent.at(-1).t === 's' && pair[1].sent.at(-1).l[0][3] === 5);
const ask = (origin, path) => worker.fetch({ url: `https://x${path}`, headers: new Map([['Upgrade', 'websocket'], ['Origin', origin]]) }, { ORIGINS: 'https://haceronline.github.io', ROOMS: { idFromName: (s) => s, get: () => ({ fetch: () => ({ status: 101 }) }) } });
check('cloudflare-guards-the-door', (await ask('https://haceronline.github.io', '/room/abcd')).status === 101 && (await ask('https://example.com', '/room/abcd')).status === 403 && (await ask('https://haceronline.github.io', '/room/..')).status === 400);
globalThis.Response = Was;
console.log(`ROOMS: ${bad ? 'FAIL' : 'PASS'}`); process.exit(bad ? 1 : 0);
