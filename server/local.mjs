// server/local.mjs
// The same rooms on this computer, with nothing to install.
//   node server/local.mjs             only this computer: ws://localhost:8787
//   node server/local.mjs --lan       phones on the same wifi can join too
import http from 'node:http';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { Room, CODE, MAX } from './room.js';

const HOME = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$/;

/** One message, as the browser reads it. */
function frame(op, data) {
    const n = data.length, head = n < 126 ? Buffer.from([0x80 | op, n]) : n < 65536 ? Buffer.from([0x80 | op, 126, n >> 8, n & 255]) : Buffer.concat([Buffer.from([0x80 | op, 127, 0, 0, 0, 0]), Buffer.from(Uint32Array.of(n).buffer).reverse()]);
    return Buffer.concat([head, data]);
}

export function start({ port = 8787, host = '127.0.0.1', origins = HOME } = {}) {
    const rooms = new Map();
    const server = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' }); r.end(`🧊 Emoji Engine: ${rooms.size}`); });
    server.on('upgrade', (q, socket) => {
        const code = decodeURIComponent(q.url.split('?')[0]).replace(/^\/room\//, ''), key = q.headers['sec-websocket-key'];
        if (!key || !CODE.test(code) || !origins.test(q.headers.origin || '')) { socket.end('HTTP/1.1 403 Forbidden\r\n\r\n'); return; }
        socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${createHash('sha1').update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64')}\r\n\r\n`);
        socket.setNoDelay(true);
        if (!rooms.has(code)) rooms.set(code, new Room({ send: (s, text) => { if (s.writable) s.write(frame(1, Buffer.from(text))); }, close: (s, n, why) => { if (s.writable) s.end(frame(8, Buffer.concat([Buffer.from([n >> 8, n & 255]), Buffer.from(why)]))); } }));
        const room = rooms.get(code); room.add(socket);
        let left = Buffer.alloc(0);
        socket.on('data', (chunk) => {
            left = Buffer.concat([left, chunk]);
            while (left.length >= 6) {
                let n = left[1] & 127, at = 2;
                if (n === 126) { if (left.length < 8) return; n = left.readUInt16BE(2); at = 4; }
                if (n === 127 || n > MAX * 4 || !(left[1] & 128) || !(left[0] & 128)) { socket.destroy(); return; }
                if (left.length < at + 4 + n) return;
                const op = left[0] & 15, mask = left.subarray(at, at + 4), data = Buffer.from(left.subarray(at + 4, at + 4 + n)).map((b, i) => b ^ mask[i & 3]);
                left = left.subarray(at + 4 + n);
                if (op === 8) { socket.end(frame(8, data.subarray(0, 2))); return; }
                if (op === 9) socket.write(frame(10, data)); else if (op === 1) room.message(socket, data.toString());
            }
        });
        const out = () => { room.gone(socket); if (!room.size) rooms.delete(code); };
        socket.on('close', out); socket.on('error', out);
    });
    const sweep = setInterval(() => rooms.forEach((r) => r.sweep()), 20000);
    server.on('close', () => clearInterval(sweep));
    return new Promise((ok, no) => { server.on('error', no); server.listen(port, host, () => ok({ server, rooms, port: server.address().port })); });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const lan = process.argv.includes('--lan'), { port } = await start({ port: Number(process.env.PORT) || 8787, host: lan ? '0.0.0.0' : '127.0.0.1' });
    console.log(`🧊 ws://localhost:${port}${lan ? '  (and this wifi)' : ''}`);
}
