// src/caballo/Shell.js
// The page of CABALLO MODE. Each module (PLAY, ME) still is a page of its own, but
// here they open inside this one: the next one loads and draws behind the one you see,
// and only when it is ready they cross. The game does not stop meanwhile, and the radio
// never does, because it lives here (Radio.js).
//
// It loads only in caballo/index.html. The modules find it as AGEdition.shell:
//   go(page, who)      a module asks for the next one; who = { last, bye, stay }
//   ready(win, shown)  the next one has a picture

window.CaballoShell = (function () {
    'use strict';

    const SRC = { play: 'caballo/play/', me: 'me/' }, NAME = { play: 'Modo Caballo 🐴 Emoji Engine', me: 'Me 🐴 Modo Caballo' };
    const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches, CROSS = 620;
    let now = null, next = null, late = 0;
    const bar = document.createElement('i');
    bar.id = 'cs-bar';

    const asked = () => { const h = location.hash.slice(1); return SRC[h] ? h : 'play'; };

    /** A module, behind everything that is on screen. */
    function load(page, who, back, hash = '') {
        const el = document.createElement('iframe');
        el.title = NAME[page]; el.allow = 'autoplay; fullscreen; gamepad; clipboard-write'; el.dataset.page = page;
        el.src = SRC[page] + (page === 'play' && location.search || '') + hash;
        next = { el, page, who, back };
        document.body.prepend(el);
        bar.className = now ? 'on' : '';
        clearTimeout(late);
        late = setTimeout(() => { if (next && next.el === el) drop(); }, 25000);     // no connection: you stay where you were
    }
    function drop() { if (!now) return; const n = next; next = null; n.el.remove(); bar.className = ''; if (n.who) n.who.stay(); if (n.back) history.replaceState(null, '', now.page === 'play' ? location.pathname + location.search : `#${now.page}`); }

    const hush = (win) => { try { const a = win.AGAudio; if (a && a.ctx && a.master) a.master.gain.setTargetAtTime(0, a.ctx.currentTime, 0.14); } catch (e) { /* it had no sound */ } };

    const api = {
        go(page, who = null, back = false, hash = '') {
            if (!SRC[page] || next && next.page === page) return;
            if (next) { const n = next; next = null; n.el.remove(); }
            if (who) who.last();
            load(page, who, back, hash);
        },
        ready(win, shown) {
            if (!next || next.el.contentWindow !== win) { shown(); return; }
            const old = now, n = next;
            now = n; next = null; clearTimeout(late); bar.className = '';
            document.title = NAME[n.page];
            if (old && !n.back) history.pushState(null, '', n.page === 'play' ? location.pathname + location.search : `#${n.page}`);
            if (n.who) n.who.bye();
            // One more picture, so the first thing seen is already moving.
            requestAnimationFrame(() => {
                shown(); win.focus();
                if (window.CaballoRadio) setTimeout(CaballoRadio.come, 600);
                if (!old) { n.el.classList.add('in'); return; }
                hush(old.el.contentWindow);
                old.el.style.pointerEvents = 'none';
                const end = () => { old.el.remove(); };
                old.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: calm() ? 1 : CROSS, easing: 'cubic-bezier(.4,0,.3,1)', fill: 'forwards' }).onfinish = end;
                setTimeout(end, CROSS + 400);                                    // even if nobody is looking
            });
        },
        /** Back to the controls after touching something of this page. */
        focus() { if (now) now.el.contentWindow.focus(); },
        get page() { return now && now.page; },
        get inner() { return now && now.el.contentWindow; },
        get changing() { return !!next; }
    };

    window.addEventListener('popstate', () => {
        const page = asked();
        if (next) drop();
        if (now && now.page !== page) { const w = now.el.contentWindow; if (w.AGSeam && w.AGSeam.back) w.AGSeam.back(page); else api.go(page, null, true); }
    });
    document.addEventListener('DOMContentLoaded', () => { document.body.append(bar); load(asked(), null, true); });
    window.addEventListener('focus', () => setTimeout(api.focus, 0));
    return api;
})();
