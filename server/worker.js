// server/worker.js
// The rooms on Cloudflare: each code is a Durable Object that lives while someone is in it.
//   npx wrangler deploy        (from this folder; see README.md)
import { DurableObject } from 'cloudflare:workers';
import { Room, CODE, FULL, QUIET } from './room.js';

const allowed = (origin, env) => (env.ORIGINS || '').split(',').map((s) => s.trim()).includes(origin);

export default {
    async fetch(request, env) {
        const code = new URL(request.url).pathname.replace(/^\/room\//, '');
        if (request.headers.get('Upgrade') !== 'websocket') return new Response('🧊 Emoji Engine', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
        if (!allowed(request.headers.get('Origin') || '', env)) return new Response('origin', { status: 403 });
        if (!CODE.test(code)) return new Response('room', { status: 400 });
        return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(request);
    }
};

export class Rooms extends DurableObject {
    constructor(ctx, env) {
        super(ctx, env);
        this.room = new Room({ send: (ws, text) => { try { ws.send(text); } catch (e) { /* it is leaving */ } }, close: (ws, code, why) => { try { ws.close(code, why); } catch (e) { /* it left */ } } });
        // The object may sleep while nobody moves: the sockets stay, and each one remembers who it is.
        ctx.getWebSockets().forEach((ws) => this.room.add(ws, ws.deserializeAttachment() || {}));
    }

    async fetch() {
        const [client, server] = Object.values(new WebSocketPair());
        this.ctx.acceptWebSocket(server);
        if (this.room.size > FULL + 4) { server.close(4001, 'full'); return new Response(null, { status: 101, webSocket: client }); }
        this.room.add(server);
        if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + QUIET);
        return new Response(null, { status: 101, webSocket: client });
    }

    webSocketMessage(ws, message) {
        if (!this.room.all.has(ws)) this.room.add(ws, ws.deserializeAttachment() || {});       // nobody who is connected goes unheard
        const kept = this.room.message(ws, message); if (kept) ws.serializeAttachment(kept);
    }
    webSocketClose(ws) { this.room.gone(ws); }
    webSocketError(ws) { this.room.gone(ws); }
    async alarm() { this.room.sweep(); if (this.room.size) await this.ctx.storage.setAlarm(Date.now() + QUIET); }
}
