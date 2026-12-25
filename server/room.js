// server/room.js
// One room: up to 20 people who see each other. It knows nothing about the games and
// keeps nothing: it checks what arrives, and passes it on. Runs the same on your
// computer (local.mjs) and on Cloudflare (worker.js).
//
//   in    { t:'hi', look }            who you look like; first message of all
//         { t:'s', s:[…] }            where you are and what you do (STATE)
//         { t:'e', e:'push'|'win'|'hey', x, z }
//   out   { t:'you', id, tag, all }   you are in, with everybody who was there
//         { t:'in' | 'out' | 'e', … } someone came, left or did something
//         { t:'s', l:[[id, …s]] }     everyone who moved, together, TICK times a second
//
// There is no chat, no names and no accounts: everyone is an emoji.

export const FULL = 20, TICK = 100, MAX = 2048, QUIET = 100000;
const RATE = 25, BURST = 60;
export const TAGS = [...'🦊🐼🐸🦁🐵🐙🦄🐯🐨🐷🐰🦉🐢🦖🐝🦋🐳🦜🦩🦥'];
export const CODE = /^[a-z0-9-]{4,40}$/;

// place, clock, x, y, z, facing, speed x, speed z, strides, flags, flip, emote, act, car, shade
const text = (max) => (v) => (typeof v === 'string' && v.length <= max && /^[\w:.@-]*$/.test(v) ? v : null);
const num = (max) => (v) => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= max ? Math.round(v * 100) / 100 : null);
const STATE = [text(60), num(1e13), num(2e5), num(2e5), num(2e5), num(1e5), num(6000), num(6000), num(1e9), num(15), num(1), text(24), text(24), text(16), num(9)];
const EVENTS = new Set(['push', 'win', 'hey']);

export function state(s) {
    if (!Array.isArray(s) || s.length !== STATE.length) return null;
    const out = s.map((v, i) => STATE[i](v));
    return out.includes(null) ? null : out;
}

/** What someone looks like: colours, numbers and short words, two levels deep. The game checks the rest. */
export function look(v, deep = 0) {
    if (v === null || typeof v === 'boolean') return v;
    if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
    if (typeof v === 'string') return v.slice(0, 24);
    if (typeof v !== 'object' || Array.isArray(v) || deep > 1) return null;
    return Object.fromEntries(Object.entries(v).slice(0, 24).map(([k, q]) => [k.slice(0, 20), look(q, deep + 1)]));
}

export class Room {
    /** `send(who, text)` and `close(who, code, why)` belong to whoever has the sockets. */
    constructor({ send, close, now = Date.now }) { Object.assign(this, { send, close, now, all: new Map(), moved: new Set(), timer: null }); }

    get size() { return this.all.size; }
    add(who, kept) { this.all.set(who, { id: 0, tag: '', look: null, s: null, seen: this.now(), left: BURST, at: this.now(), ...kept }); }

    tell(message, but) { const text = JSON.stringify(message); this.all.forEach((p, who) => { if (p.id && who !== but) this.send(who, text); }); }

    /** Returns what has to be remembered about them, when it changes. */
    message(who, raw) {
        const p = this.all.get(who), t = this.now(); if (!p) return null;
        p.left = Math.min(BURST, p.left + (t - p.at) / 1000 * RATE); p.at = p.seen = t;
        if (--p.left < 0) { this.drop(who, 4008, 'too fast'); return null; }
        if (typeof raw !== 'string' || raw.length > MAX) { this.drop(who, 4009, 'too big'); return null; }
        let m; try { m = JSON.parse(raw); } catch (e) { return null; }
        if (!m || typeof m !== 'object') return null;
        if (m.t === 'hi') {
            const first = !p.id; p.look = look(m.look) || {};
            if (first) {
                const people = [...this.all.values()].filter((q) => q.id);
                if (people.length >= FULL) { this.drop(who, 4001, 'full'); return null; }
                p.id = people.reduce((n, q) => Math.max(n, q.id), 0) + 1;
                p.tag = TAGS.find((g) => !people.some((q) => q.tag === g));
                this.send(who, JSON.stringify({ t: 'you', id: p.id, tag: p.tag, all: people.map(({ id, tag, look, s }) => ({ id, tag, look, s })) }));
            }
            this.tell({ t: 'in', id: p.id, tag: p.tag, look: p.look }, who);
            return { id: p.id, tag: p.tag, look: p.look };
        }
        if (!p.id) return null;
        if (m.t === 's') {
            const s = state(m.s); if (!s) return null;
            p.s = s; this.moved.add(who);
            if (!this.timer) this.timer = setTimeout(() => this.flush(), TICK);
        } else if (m.t === 'e' && EVENTS.has(m.e) && p.s) {
            if (t - (p.did || 0) < 400) return null;
            p.did = t; this.tell({ t: 'e', id: p.id, e: m.e, p: p.s[0], x: p.s[2], z: p.s[4] }, who);
        }
        return null;
    }

    flush() {
        this.timer = null;
        const moved = [...this.moved].filter((w) => this.all.has(w)); this.moved.clear();
        this.all.forEach((p, who) => {
            if (!p.id) return;
            const l = moved.filter((w) => w !== who).map((w) => { const q = this.all.get(w); return [q.id, ...q.s]; });
            if (l.length) this.send(who, JSON.stringify({ t: 's', l }));
        });
    }

    /** Someone left, or their connection did. */
    gone(who) { const p = this.all.get(who); if (!p) return; this.all.delete(who); this.moved.delete(who); if (p.id) this.tell({ t: 'out', id: p.id }); }
    drop(who, code, why) { this.gone(who); this.close(who, code, why); }
    /** Whoever has said nothing for a long time is not there any more. */
    sweep() { const t = this.now(); [...this.all].forEach(([who, p]) => { if (t - p.seen > QUIET) this.drop(who, 4002, 'quiet'); }); }
}
