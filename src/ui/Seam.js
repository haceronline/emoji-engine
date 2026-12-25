// src/ui/Seam.js
// Makes the panels feel like one place although each one is a page. On leaving, it
// keeps the last picture, the camera and where the player stands; the next page
// opens on that picture and its camera starts from the same angle.
// Loads first, in <head>.

const AGSeam = (function () {
    'use strict';

    const KEY = AGEdition.key('ag_seam'), FRESH = 20000, page = document.documentElement.dataset.page || 'play';
    const bare = (p) => p === 'model' || p === 'move' || p === 'me';       // these have a grid instead of a world
    const still = () => typeof CONFIG !== 'undefined' && CONFIG.settings && CONFIG.settings.reduceMotion;
    let was = null, camera = null, extra = null, tween = null, cover = null;
    try { was = JSON.parse(sessionStorage.getItem(KEY)); } catch (e) { was = null; }
    const fresh = !!was && Date.now() - was.at < FRESH;

    // Inside the page of an edition nothing reloads: this panel waits, drawn, behind the old one.
    const shell = AGEdition.shell;
    let shown = !shell, sent = false;

    // First paint: the last picture, before anything has loaded.
    if (fresh && was.picture && !shell) {
        const root = document.documentElement;
        root.style.background = `#20242c url(${was.picture}) center / cover no-repeat`;
        document.addEventListener('DOMContentLoaded', () => {
            cover = document.createElement('div');
            cover.id = 'ag-seam';
            cover.style.cssText = `position:fixed;inset:0;z-index:5;pointer-events:none;background:${root.style.background};transition:opacity .5s ease`;
            document.body.appendChild(cover);
            const began = performance.now(), wait = () => {
                const drawn = typeof frameCount === 'number' && frameCount > 3;
                if (!drawn && performance.now() - began < 6000) { requestAnimationFrame(wait); return; }
                cover.style.opacity = 0;
                setTimeout(() => { cover.remove(); root.style.background = ''; }, 550);
            };
            wait();
        });
    }

    function leave() {
        const canvas = document.querySelector('canvas.p5Canvas'), now = { at: Date.now(), page, spot: was && was.spot, round: was && was.round };
        try {
            if (canvas && !shell) {
                const k = Math.min(1, 1100 / canvas.width), c = document.createElement('canvas');
                c.width = canvas.width * k; c.height = canvas.height * k;
                c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height);
                now.picture = c.toDataURL('image/jpeg', 0.7);
            }
            const cam = camera && camera();
            if (cam) now.camera = { theta: cam.theta, phi: cam.phi, radius: cam.radius };
            if (extra) Object.assign(now, extra(now));
        } catch (e) { /* the next page simply opens on its own */ }
        try { sessionStorage.setItem(KEY, JSON.stringify(now)); } catch (e) { sessionStorage.removeItem(KEY); }
    }
    window.addEventListener('pagehide', () => { if (!sent) leave(); });

    // ── Controls: the ones of this panel slide away, the next ones slide in ──
    const PARTS = ['.ag-shell-panel', '#studio-topbar', '#studio-timeline', '#studio-sidebar-left', '#studio-inspector', '#map-grid-editor', '#me-panel', '#me-moves', '#sc-strip', '#sc-emotes', '#ag-sheets', '#gs-top', '#gs-gems', '#gs-intro', '#game-rail', '#mobile-controls > *', '.fd-card', '.fd-rail', '.fd-next'].join(',');
    let going = false;

    /** What is on screen, and the nearest edge of each: [element, 'x y']. */
    function parts() {
        const W = innerWidth, H = innerHeight;
        return [...document.querySelectorAll(PARTS)].filter((e) => !(e.parentElement && e.parentElement.closest(PARTS)) && e.getClientRects().length).map((e) => {
            const r = e.getBoundingClientRect(), wide = r.width > W * 0.45, x = r.left + r.width / 2 - W / 2, y = r.top + r.height / 2 - H / 2;
            const side = !wide && Math.abs(x) > W * 0.1;
            return [e, side ? `${Math.sign(x) * 44}px 0` : `0 ${(Math.sign(y) || 1) * 44}px`];
        });
    }
    const slide = (enter) => parts().map(([e, off], i) => {
        const out = { translate: off, opacity: 0 }, now = { translate: '0 0', opacity: getComputedStyle(e).opacity };
        return e.animate(enter ? [out, now] : [now, out], enter ? { duration: 420, delay: Math.min(i, 5) * 45, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' } : { duration: 170, easing: 'ease-in', fill: 'forwards' });
    });

    const named = (path) => (/\/(map|model|move|me)\/(index\.html)?$/.exec(path) || [0, 'play'])[1];
    /** The same inside the page of an edition: everything goes on here until the next panel is ready. */
    function onward(href, back) {
        const url = new URL(href, document.baseURI), to = named(url.pathname);
        if (to === page) return;
        going = true;
        window.dispatchEvent(new CustomEvent('ag-leaving', { detail: { page: to } }));
        shell.go(to, {
            // Called when the next one is about to load: it opens where this one is now.
            last() { leave(); sent = true; },
            bye() { if (!still()) slide(false); },
            stay() { going = sent = false; window.dispatchEvent(new CustomEvent('ag-leaving', { detail: { page } })); }
        }, back, url.hash);
    }
    if (shell) window.addEventListener('load', () => {
        const wait = () => { if (!(typeof frameCount === 'number' && frameCount > 5)) { requestAnimationFrame(wait); return; } shell.ready(window, () => { shown = true; }); };
        wait();
    });

    /** Go to another panel. */
    function go(href) {
        if (href.startsWith('./')) href = AGEdition.home + href.slice(2);      // the front page of this edition
        if (going) return;
        if (shell) { onward(href); return; }
        if (still()) { location.href = href; return; }
        going = true;
        const away = slide(false), to = new URL(href, document.baseURI);
        if (location.protocol === 'file:' && to.pathname.endsWith('/')) to.pathname += 'index.html';
        window.dispatchEvent(new CustomEvent('ag-leaving', { detail: { page: /[?&]edit\b/.test(to.search) ? 'map' : named(to.pathname) } }));
        setTimeout(() => { location.href = to.href; }, 260);
        // Back through the history, or a page that did not open: everything returns.
        const back = () => { going = false; away.forEach((a) => a.cancel()); };
        window.addEventListener('pageshow', (e) => { if (e.persisted) back(); }, { once: true });
        setTimeout(() => { if (document.visibilityState === 'visible') back(); }, 6000);
    }
    document.addEventListener('click', (e) => {
        const a = e.target.closest && e.target.closest('a[href]');
        if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || a.target || a.origin !== location.origin || !/(\/|\.html)$/.test(a.pathname)) return;
        e.preventDefault();
        if (a.pathname !== location.pathname || a.hash !== location.hash) go(a.href);
    });

    if (fresh) {
        document.documentElement.classList.add('ag-arriving');
        window.addEventListener('load', () => {
            const began = performance.now(), wait = () => {
                if (!shown || !(typeof frameCount === 'number' && frameCount > 2) && performance.now() - began < 2500) { requestAnimationFrame(wait); return; }
                document.documentElement.classList.remove('ag-arriving');
                if (!still()) slide(true);
            };
            wait();
        });
    }

    const near = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return b + d; };
    ['wheel', 'pointerdown', 'keydown'].forEach((n) => window.addEventListener(n, (e) => { if (n === 'keydown' || (e.target && e.target.tagName === 'CANVAS')) tween = null; }, { passive: true }));

    // ── The world dissolves into the grid, or grows out of it ───────────────
    const melts = fresh && !still() && was.page && bare(was.page) !== bare(page);
    let melting = melts ? 0 : 1;

    return {
        go,
        /** The back button of the browser, when an edition holds the panels. */
        back: (to) => { if (!going) onward(to === 'play' ? './' : `${to}/`, true); },
        page,
        /** This panel happens on a grid, with no world around. */
        bare: bare(page),
        /** How much of the world is gone right now, 0 to 1. */
        get gone() {
            const k = melting < 1 ? melting * melting * (3 - 2 * melting) : 1;
            return bare(page) ? k : 1 - k;
        },
        /** Once per frame. */
        melt() { if (shown && melting < 1 && typeof frameCount === 'number' && frameCount > 4) melting = Math.min(1, melting + Math.min(0.05, (deltaTime || 16) / 1000) / 1.5); },
        /** What the previous page left: { spot, camera, round }, or null when it is old. */
        last: () => (fresh ? was : null),
        /** Where the player stood the last time PLAY was open in this tab. */
        spot: () => (was && was.spot) || null,

        /** This page's camera. `more(state)` may add to what is kept (its angles must be relative to the player). */
        watch(getCamera, more) { camera = getCamera; extra = more || null; },

        /** Start from the angle of the previous page and settle into this one's. `facing` turns it into the world. */
        arrive(cam, facing = 0, far = 2600) {
            if (!fresh || !was.camera || still()) return;
            const home = { theta: cam.theta, phi: cam.phi, radius: cam.radius };
            cam.theta = near(was.camera.theta + facing, home.theta);
            cam.phi = was.camera.phi;
            cam.radius = Math.min(far, was.camera.radius);
            cam._cut = true;
            tween = { cam, from: { theta: cam.theta, phi: cam.phi, radius: cam.radius }, home, t: 0 };
        },

        /** Every frame, before the camera is used. */
        step(dt = Math.min(0.05, (deltaTime || 16) / 1000)) {
            if (!tween || !shown) return;
            tween.t = Math.min(1, tween.t + dt / 1.1);
            const k = tween.t < 0.5 ? 4 * tween.t ** 3 : 1 - (-2 * tween.t + 2) ** 3 / 2;
            ['theta', 'phi', 'radius'].forEach((n) => { tween.cam[n] = tween.from[n] + (tween.home[n] - tween.from[n]) * k; });
            if (tween.t === 1) tween = null;
        },

        get moving() { return !!tween; }
    };
})();

window.AGSeam = AGSeam;
