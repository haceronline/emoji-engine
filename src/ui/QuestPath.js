// src/ui/QuestPath.js
// The road to the crown on screen: a crown in the bar that always says how far you
// are, the map of the road behind it, a line on the pages where something is to be
// made, and the big ending. What the road is made of lives in Quest.js.

(function () {
    'use strict';

    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
    const page = document.documentElement.dataset.page || 'play';
    const Q = AGQuest, total = Q.STOPS.length, PRIZE = Q.STOPS[total - 1].icon, cup = AGEdition.on;      // a crown; a cup in CABALLO MODE
    let pill, coach, road;

    const css = el('style');
    css.textContent = `
        #nav-quest { position: relative; display: flex; align-items: center; gap: 8px; height: 36px; margin-right: 6px; padding: 0 12px; border: 0; border-radius: 99px; overflow: hidden; background: #ffd24a26; color: #ffe08a;
            font: 600 13px/1 inherit; font-family: inherit; font-variant-numeric: tabular-nums; white-space: nowrap; cursor: pointer; }
        #nav-quest::before { content: ''; position: absolute; inset: 0; background: #ffd24a3d; transform: scaleX(var(--v, 0)); transform-origin: left; transition: transform .6s cubic-bezier(.2,.8,.2,1); }
        #nav-quest > * { position: relative; }
        #nav-quest i { font-style: normal; font-size: 17px; }
        #nav-quest:hover { background: #ffd24a40; }
        #nav-quest.bump { animation: q-bump .5s; }
        @keyframes q-bump { 40% { transform: scale(1.18); } }
        #ag-coach { position: fixed; z-index: 930; top: calc(var(--ag-side-top) + 4px); left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 10px; min-height: 44px; padding: 0 8px 0 16px; border: 1px solid #ffd24a66; border-radius: 99px;
            background: #1b1a14ee; color: #fff; font-size: 14px; font-weight: 500; white-space: nowrap; box-shadow: 0 8px 30px #0006; }
        #ag-coach.done { border-color: #6ee7a8; background: #10241aee; }
        #ag-coach.small { padding: 0 6px; } #ag-coach.small span { display: none; }
        html[data-page='move'] #ag-coach.small { left: 284px; transform: none; }
        #ag-coach button { min-height: 32px; border-radius: 99px; }
        #ag-coach .go { background: #ffd24a; color: #2b2107; font-weight: 700; padding: 0 16px; }
        #ag-road { width: min(680px, calc(100vw - 20px)); max-height: calc(100dvh - 24px); box-sizing: border-box; padding: 26px 26px 24px; border: 1px solid var(--c-border); border-radius: 24px; background: var(--c-solid); color: var(--c-text); text-align: center; }
        #ag-road::backdrop { background: #08090cc9; }
        #ag-road h2 { margin: 0; font-size: 28px; letter-spacing: -.02em; }
        #ag-road p { margin: 6px 0 0; color: var(--c-text-dim); }
        #ag-road .x { position: absolute; top: 12px; right: 12px; }
        .q-stops { position: relative; display: grid; grid-template-columns: repeat(5, 1fr); gap: 26px 0; margin: 26px 0 24px; }
        .q-stops svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
        .q-stop { position: relative; justify-self: center; display: grid; place-items: center; width: 68px; height: 68px; padding: 0; border: 3px solid #ffffff1f; border-radius: 50%; background: #262932; font-size: 30px; line-height: 1; cursor: pointer; transition: transform .2s; }
        .q-stop:hover { transform: scale(1.08); }
        .q-stop.off { filter: grayscale(1) brightness(.6); }
        .q-stop.done { border-color: #ffd24a; background: #4a3f1c; }
        .q-stop.done::after { content: '★'; position: absolute; right: -6px; bottom: -6px; width: 24px; height: 24px; border-radius: 50%; background: #ffd24a; color: #2b2107; font-size: 14px; line-height: 24px; }
        .q-stop.now { border-color: #fff; background: #5b7cfa; animation: q-now 1.4s ease-in-out infinite; }
        @keyframes q-now { 50% { box-shadow: 0 0 0 10px #5b7cfa40; } }
        .q-stop.end { width: 86px; height: 86px; font-size: 42px; }
        #ag-road .go { min-width: 200px; min-height: 52px; border-radius: 99px; background: #ffd24a; color: #2b2107; font-size: 18px; font-weight: 700; }
        .gs-road { display: flex; justify-content: center; gap: 5px; margin: 16px 0 4px; }
        .fd-road .gs-road { justify-content: flex-start; margin: -8px 0 22px; }
        .gs-road i { width: 16px; height: 6px; border-radius: 9px; background: #ffffff26; }
        .gs-road i.on { background: #ffd24a; } .gs-road i.new { animation: q-light .7s .3s both; }
        @keyframes q-light { 0% { transform: scale(1); background: #ffffff26; } 50% { transform: scale(2); } 100% { background: #ffd24a; } }
        #ag-win { position: fixed; inset: 0; z-index: 1200; display: grid; place-items: center; align-content: center; gap: 10px; overflow: hidden; text-align: center; color: #fff; background: radial-gradient(circle at 50% 38%, #ffcf4a55, #1a1230d9 62%); animation: q-in .5s; }
        @keyframes q-in { from { opacity: 0; } }
        #ag-win .crown { font-size: clamp(110px, 22vh, 210px); line-height: 1; filter: drop-shadow(0 12px 40px #ffb300a0); animation: q-drop 1s cubic-bezier(.3,1.5,.5,1); }
        @keyframes q-drop { from { transform: translateY(-90vh) rotate(-40deg); } }
        #ag-win h2 { margin: 0; padding: 0 16px; font-size: clamp(40px, 8vw, 92px); line-height: 1; letter-spacing: -.045em; text-wrap: balance; }
        #ag-win .facts { display: flex; gap: 26px; margin: 10px 0 14px; font-size: 20px; font-weight: 600; }
        #ag-win .acts { position: relative; z-index: 2; display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; margin-bottom: 90px; }
        #ag-win .acts button { min-height: 54px; padding: 0 26px; border-radius: 99px; font-size: 17px; }
        #ag-win .crowd { position: absolute; left: 0; right: 0; bottom: 10px; display: flex; justify-content: center; gap: 1vw; font-size: clamp(30px, 5vw, 58px); pointer-events: none; }
        #ag-win .crowd span { animation: q-hop .7s ease-in-out infinite alternate; }
        @keyframes q-hop { to { transform: translateY(-34px) rotate(8deg); } }
        #ag-win .rain { position: absolute; top: -8vh; font-size: 30px; animation: q-rain linear infinite; pointer-events: none; }
        @keyframes q-rain { to { transform: translateY(118vh) rotate(500deg); } }
        @media (max-width: 760px) {
            #nav-quest { padding: 0 9px; gap: 5px; margin-right: 0; } #nav-quest .to { display: none; }
            #nav-logo { font-size: 14px; }
            html[data-page='move'] #ag-coach.small { left: 10px; }
            #ag-coach { font-size: 13px; max-width: calc(100vw - 20px); }
            html[data-page='map'] #ag-coach { top: auto; bottom: 112px; } html[data-page='model'] #ag-coach { top: 210px; }
            #ag-road { padding: 22px 14px; } .q-stops { grid-template-columns: repeat(4, 1fr); gap: 20px 0; } .q-stop { width: 58px; height: 58px; font-size: 26px; } .q-stop.end { width: 70px; height: 70px; }
        }
        @media (max-width: 440px) { #nav-logo span { display: none; } }
        @media (prefers-reduced-motion: reduce) { #ag-win *, .q-stop, #ag-win { animation: none !important; } #ag-win .rain { display: none; } }`;
    document.head.append(css);

    // ── The crown in the bar ────────────────────────────────────────────────
    function refresh(bump) {
        if (!pill) return;
        const next = Q.next(), stars = Q.stars();
        pill.replaceChildren(el('i', '', PRIZE), el('span', '', next ? `${Q.done()}/${total}` : `★ ${stars.got}/${stars.of}`));
        if (next) pill.append(el('span', 'to', '›'), el('i', 'to', next.icon));
        pill.style.setProperty('--v', next ? Q.done() / total : stars.got / stars.of);
        if (bump) { pill.classList.remove('bump'); void pill.offsetWidth; pill.classList.add('bump'); }
        guide();
    }

    // ── Where something is to be made: what, and then the way on ────────────
    let made = null;
    function guide() {
        const next = Q.next(), ask = next && next.page === page ? next : null, stop = made || ask;
        if (coach) { coach.remove(); coach = null; }
        if (!stop) return;
        coach = el('div', made ? 'done' : ''); coach.id = 'ag-coach'; coach.setAttribute('role', 'status');
        coach.append(el('span', '', made ? '✅' : stop.icon), el('span', '', stop.name));
        if (made && next) { const b = el('button', 'std-btn go', `▶ ${next.icon}`); b.setAttribute('aria-label', 'Next stop'); b.title = next.name; b.onclick = () => Q.go(); coach.append(b); }
        else coach.append(Object.assign(el('button', 'btn-icon', PRIZE), { onclick: show, title: cup ? 'WIN THE GAME' : 'The road to the crown' }));
        document.body.append(coach);
        const mine = coach;
        setTimeout(() => mine.classList.add('small'), made ? 3500 : 7000);       // said once, then out of the way
    }

    // ── The road ────────────────────────────────────────────────────────────
    function show() {
        if (!road) { road = el('dialog'); road.id = 'ag-road'; document.body.append(road); road.addEventListener('click', (e) => { if (e.target === road) road.close(); }); }
        const next = Q.next(), cols = innerWidth <= 760 ? 4 : 5, stops = el('div', 'q-stops');
        const x = el('button', 'btn-icon x', '✕'); x.title = 'Close'; x.onclick = () => road.close();
        Q.STOPS.forEach((s, i) => {
            const done = Q.isDone(s), row = Math.floor(i / cols), k = i % cols, b = el('button', `q-stop${done ? ' done' : s === next ? ' now' : ' off'}${s.final ? ' end' : ''}`, s.icon);
            b.style.gridRow = row + 1;
            b.style.gridColumn = (row % 2 ? cols - 1 - k : k) + 1;             // it winds, like a road
            b.title = s.name; b.setAttribute('aria-label', s.name);
            b.disabled = !!s.final && !Q.open();
            b.onclick = () => { road.close(); Q.go(s); };
            stops.append(b);
        });
        const go = el('button', 'std-btn go', next ? `▶ ${next.icon}` : PRIZE);
        go.setAttribute('aria-label', next ? 'Next stop' : 'Close');
        go.onclick = () => { road.close(); if (next) Q.go(); };
        const title = el('h2', '', next ? (cup ? 'WIN THE GAME' : 'Win the crown') : 'You won the game!'), sub = el('p', '', next ? next.name : 'Now get every star');
        title.dataset.words = sub.dataset.words = '';
        road.replaceChildren(x, title, sub, stops, go);
        road.showModal();
        go.focus();
        // The line through the middle of the stops, lit as far as you are.
        const box = stops.getBoundingClientRect(), at = [...stops.children].map((b) => { const r = b.getBoundingClientRect(); return [r.left + r.width / 2 - box.left, r.top + r.height / 2 - box.top]; });
        const line = (list, ink) => (list.length > 1 ? `<polyline points="${list.map((p) => p.join()).join(' ')}" fill="none" stroke="${ink}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>` : '');
        const upTo = next ? Q.STOPS.indexOf(next) + 1 : total;
        stops.insertAdjacentHTML('afterbegin', `<svg aria-hidden="true">${line(at, '#ffffff1a')}${line(at.slice(0, upTo), '#ffd24a')}</svg>`);
    }

    // ── The end ─────────────────────────────────────────────────────────────
    function ending() {
        const w = el('div'); w.id = 'ag-win'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', 'You won the game!');
        const stars = Q.stars(), facts = el('div', 'facts'), acts = el('div', 'acts'), crowd = el('div', 'crowd'), title = el('h2', '', 'You won the game!');
        title.dataset.words = '';
        facts.append(el('span', '', `🏁 ${Q.done()}/${total}`), el('span', '', `★ ${stars.got}/${stars.of}`), el('span', '', `💎 ${AGProgress.totalGems()}`));
        const button = (text, run, main) => { const b = el('button', 'std-btn' + (main ? ' std-btn-primary' : ''), text); b.dataset.words = ''; b.onclick = () => { w.remove(); run(); }; acts.append(b); return b; };
        const wear = cup ? button('🔄 Play again', () => { if (window.game) window.game.begin(); }, true) : button('👑 Wear it', () => { CONFIG.accessories.type = 'crown'; CONFIG.save(); AGSeam.go('me/'); }, true);
        button('★ Get every star', () => { if (window.game && window.game.begin) window.game.begin(); show(); });
        [...(AGEdition.on ? '🐴🐎🏇🐴🐎🏇🐴🐎🏇🐴' : '🥳🐶🤖🐱👽🦊😎🐸🐯🥰🦁🐼')].forEach((c, i) => { const s = el('span', '', c); s.style.animationDelay = `${-i * 0.13}s`; crowd.append(s); });
        for (let i = 0; i < 26; i++) { const r = el('span', 'rain', ['🎉', '⭐', '💛', '🎊', '✨'][i % 5]); r.style.cssText = `left:${Math.random() * 100}%;animation-duration:${3 + Math.random() * 3}s;animation-delay:${-Math.random() * 5}s`; w.append(r); }
        w.append(el('div', 'crown', PRIZE), title, facts, acts, crowd);
        document.body.append(w);
        wear.focus();
        if (typeof AGAudio !== 'undefined') AGAudio.play('victory');
    }

    document.addEventListener('DOMContentLoaded', () => {
        const actions = document.getElementById('nav-actions');
        if (!actions) return;
        pill = el('button'); pill.id = 'nav-quest'; pill.title = cup ? 'WIN THE GAME' : 'The road to the crown'; pill.setAttribute('aria-label', pill.title);
        pill.onclick = () => { show(); pill.blur(); };
        actions.prepend(pill);
        refresh();
    });
    window.addEventListener('ag-quest', (e) => { made = e.detail.stop.page === page ? e.detail.stop : null; if (made && typeof AGAudio !== 'undefined') AGAudio.play('objective'); refresh(true); });
    window.addEventListener('ag-gems-changed', () => { if (pill && !Q.next()) refresh(); });

    window.AGRoad = {
        show, ending,
        /** The road in one line, for the end of a round. `stop` was just reached. */
        strip(stop) {
            const s = el('div', 'gs-road');
            Q.STOPS.forEach((q) => s.append(el('i', Q.isDone(q) ? (q === stop ? 'on new' : 'on') : '')));
            return s;
        }
    };
})();
