// src/ui/Feed.js
// The front page. One thing per screen, always alive: swipe, scroll or press the
// arrows for the next one, and a single button to get in. Behind each card runs
// the real game, or the real models, playing by itself (see Demos.js).
//
// It opens once per visit, and from the logo.

class Feed {
    constructor() {
        this.cards = [
            { id: 'WALKER', icon: '🏃', title: 'A tiny city, all yours', line: 'Grab the gems. Reach the flag.' },
            { id: 'DRIFT', icon: '🚗', title: 'Drift at midnight', line: 'Slide, boost, win.' },
            { id: 'ME', icon: '😎', title: 'Be anyone', line: 'Your face, your colors, your dance.', button: 'Make my character', href: 'customization.html' },
            { id: 'ARENA', icon: '⚔️', title: 'Last one standing', line: 'Push them off the ring.' },
            { id: 'MAPS', icon: '🗺️', title: 'Build your own city', line: 'Tap a square. Get a whole block.', button: 'Make a map', href: 'map_studio.html' },
            { id: 'RUNNER', icon: '💨', title: 'Do not stop', line: 'Dodge, jump, slide.' },
            { id: 'SCENES', icon: '🎬', title: 'Shoot a movie', line: 'You act. You film. You post it.', button: 'Make a movie', href: 'scene_studio.html' },
            { id: 'PLATFORM', icon: '🦘', title: 'Do not look down', line: 'Jump all the way to the flag.' },
            { id: 'MOVES', icon: '🕺', title: 'Invent a dance', line: 'Pose it. Play it. Use it in the games.', button: 'Make a move', href: 'animation_studio.html' },
            { id: 'GOLF', icon: '⛳', title: 'Pocket golf', line: 'Drag, aim, sink it.' },
            { id: 'MODELS', icon: '🧊', title: 'Make any thing', line: 'Stack shapes. Paint them. Put them in your map.', button: 'Make a thing', href: 'modelling_studio.html' },
            { id: 'STEALTH', icon: '🕵️', title: 'Nobody saw you', line: 'Stay out of the light.' },
            { id: 'PUZZLE', icon: '🧩', title: 'Just one more box', line: 'Push every box onto its mark.' }
        ];
        this.at = 0;
        this._build();
    }

    get open() { return document.body.classList.contains('ag-feed'); }

    _build() {
        const root = document.createElement('section');
        root.id = 'ag-feed';
        root.setAttribute('aria-label', 'ProceduralEngine');
        root.innerHTML = `
            <div class="fd-bars"><i></i><i></i><b>● REC</b></div>
            <div class="fd-card"><h2></h2><p></p><div><button class="fd-play std-btn std-btn-primary"></button></div></div>
            <div class="fd-rail">${this.cards.map((c, i) => `<button data-i="${i}">${c.icon}</button>`).join('')}</div>
            <button class="fd-next" aria-label="Next"><span>Swipe up</span><svg width="22" height="14" viewBox="0 0 22 14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m2 2 9 9 9-9"/></svg></button>`;
        document.body.appendChild(root);
        this.root = root;
        this.text = root.querySelector('.fd-card');
        root.querySelector('.fd-play').onclick = () => this.play();
        root.querySelector('.fd-next').onclick = () => this.go(1);
        root.querySelector('.fd-rail').onclick = (e) => { const b = e.target.closest('button'); if (b) this.go(Number(b.dataset.i) - this.at); };

        let from = null, wheel = 0;
        root.addEventListener('pointerdown', (e) => { from = e.target.closest('button') ? null : e.clientY; });
        window.addEventListener('pointerup', (e) => { if (from !== null && this.open && Math.abs(e.clientY - from) > 40) this.go(e.clientY < from ? 1 : -1); from = null; });
        root.addEventListener('wheel', (e) => { e.preventDefault(); const now = performance.now(); if (now - wheel < 900 || Math.abs(e.deltaY) < 8) return; wheel = now; this.go(e.deltaY > 0 ? 1 : -1); }, { passive: false });
        window.addEventListener('keydown', (e) => {
            if (!this.open || document.querySelector('dialog[open], #settings-backdrop.open') || e.metaKey || e.ctrlKey) return;
            const step = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1 }[e.key];
            if (step) this.go(step);
            else if ((e.key === 'Enter' || e.key === ' ') && !(document.activeElement && document.activeElement.closest('button, a'))) this.play();
            else if (e.key === 'Escape') this.play(true);
            else return;
            e.preventDefault();
            e.stopImmediatePropagation();
        }, true);
    }

    show(at = 0) {
        if (this.open) return;
        this._was = CONFIG.gameMode;
        document.body.classList.add('ag-feed');
        document.body.classList.remove('play-panels-open');
        this.at = at;
        this._load();
        this._write();
    }

    go(step) {
        if (!step || this._busy) return;
        this._busy = true;
        const canvas = document.querySelector('canvas.p5Canvas'), still = document.createElement('div'), up = step > 0 ? -1 : 1, calm = CONFIG.settings.reduceMotion;
        still.className = 'fd-still';
        try { still.style.backgroundImage = `url(${canvas.toDataURL('image/jpeg', 0.8)})`; } catch (e) { /* plain cover */ }
        document.body.appendChild(still);
        this.at = (this.at + step + this.cards.length) % this.cards.length;
        this.text.classList.add('away');
        // One frame for the picture, then the next world loads behind it.
        requestAnimationFrame(() => setTimeout(() => {
            this._load();
            const start = frameCount, slide = () => {
                if (frameCount < start + 2) { requestAnimationFrame(slide); return; }
                const how = { duration: calm ? 1 : 420, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' };
                still.animate([{ transform: 'none' }, { transform: `translateY(${up * 100}%)` }], how).onfinish = () => { still.remove(); this._busy = false; };
                canvas.animate([{ transform: `translateY(${-up * 100}%)` }, { transform: 'none' }], { ...how, fill: 'none' });
                this._write();
            };
            slide();
        }, 30));
    }

    _load() {
        const card = this.cards[this.at], mode = AGDemos.modeOf(card.id);
        CONFIG.gameMode = mode;
        app.loadGame(mode);
        if (window.__mapSelector) window.__mapSelector._autoSeedIfEmpty();
        window.game.demo = AGDemos.of(card.id);
        window.game.camera._cut = true;
    }

    _write() {
        const c = this.cards[this.at];
        this.text.querySelector('h2').textContent = AGI18n.t(c.title);
        this.text.querySelector('p').textContent = AGI18n.t(c.line);
        this.text.querySelector('button').textContent = AGI18n.t(c.button || 'Play');
        this.text.classList.remove('away');
        this.root.dataset.card = c.id;
        this.root.querySelectorAll('.fd-rail button').forEach((b, i) => {
            b.setAttribute('aria-label', AGI18n.t(this.cards[i].title));
            b.setAttribute('aria-current', String(i === this.at));
            if (i === this.at) b.scrollIntoView({ block: 'nearest', inline: 'center' });
        });
        this.root.classList.toggle('moved', this.at > 0);
    }

    /** Into what is on screen. `back`: into the game of before instead. */
    play(back = false) {
        const c = this.cards[this.at];
        try { sessionStorage.setItem('ag_feed', '1'); } catch (e) { /* asks again next time */ }
        if (c.href && !back) { CONFIG.gameMode = this._was; AGSeam.go(c.href); return; }
        const mode = c.href || back ? this._was : c.id;
        CONFIG.gameMode = mode;
        CONFIG.save();
        document.body.classList.remove('ag-feed');
        window.dispatchEvent(new CustomEvent('antigravity-game-change', { detail: { mode } }));
        if (document.activeElement) document.activeElement.blur();
    }
}

window.addEventListener('load', () => {
    const wait = () => {
        if (!window.game || !window.__mapSelector) { setTimeout(wait, 60); return; }
        const feed = window.__feed = new Feed(), logo = document.getElementById('nav-logo');
        if (logo) logo.addEventListener('click', (e) => { e.preventDefault(); feed.show(); });
        let seen = false;
        try { seen = !!sessionStorage.getItem('ag_feed'); } catch (e) { /* first time, then */ }
        const home = location.hash === '#feed';
        if (home) history.replaceState(null, '', location.pathname);
        if (home || (!seen && !AGSeam.last() && !window.__agPlaytestSnapshotActive)) feed.show();
    };
    wait();
});
