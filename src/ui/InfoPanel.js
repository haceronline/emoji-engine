// src/ui/InfoPanel.js
// Info: what this is, where it is going, and the license. Opened from the nav.
// The roadmap mirrors the initiatives in dashboard/app.js.

const INFO_REPO = 'https://github.com/haceronline/emoji-engine';
const INFO_MODULES = [
    ['▶️', 'PLAY', 'index.html', 'Seven games, from exploring a city to shooting your own movie. Every map and level can be played right away.'],
    ['🗺️', 'MAP', 'map/', 'Build a world on a grid of 8 × 8 plots. Open any plot and there are 8 × 8 squares more inside.'],
    ['🧊', 'MODEL', 'model/', 'Make anything out of simple shapes: move them, paint them, group them. It is saved to the library and ready for your maps.'],
    ['🕺', 'MOVE', 'move/', 'Start from a walk or an action, change its attitude, and apply the principles of animation with one tap: anticipation, weight, overlap, arcs. Your moves work in the games.'],
    ['🙂', 'ME', 'me/', 'Choose a body, a face, a hat, colors and a car. That is who you are in every game.']
];
const INFO_STEPS = [
    ['🔺', 'Shapes', 'Boxes, spheres, tubes, and outlines that are turned or pulled into volume'],
    ['🌳', 'Models', 'A tree, a taxi or an emoji: from a handful to a few dozen shapes, written as a short recipe'],
    ['🏘️', 'Plots', 'A park, a street or a harbor: a set of models placed by simple rules'],
    ['🌍', 'Worlds', '64 plots, plus the light, the sky and a mission']
];
const INFO_TECH = [
    ['🖼️', 'Drawing', 'WebGL 2 through p5.js, with our own shader for sunlight, soft shadows, fog and sky'],
    ['⚡', 'Speed', 'Each model is baked into one mesh that stays on the graphics card, and only what the camera sees is drawn'],
    ['🧩', 'Code', 'Plain JavaScript with no build step: open a file, change it, reload'],
    ['💾', 'Data', 'The modules share one library. Everything you make is kept in this browser, with no account and no server'],
    ['🎥', 'Video', 'Cinematic can read the people in a video with MediaPipe. It runs on your device: the video is never uploaded'],
    ['🌐', 'Hosting', 'A static site on GitHub Pages. It runs on computers and phones, with nothing to install']
];
const INFO_ROADMAP = [
    ['✅', 'Ready', ['A road through every game and tool, with a crown at the end', 'An animation desk with walks, actions, principles and lessons', 'Seven games, with worlds, missions, rivals and enemies', 'Four editors that feed the games', 'People, eleven animals and cars to play as', 'A Runner where you become whoever you meet', 'Movies from a video: people become mannequins, cuts become shots', 'English and Spanish']],
    ['🔨', 'Now', ['The same controls in every module']],
    ['🔜', 'Next', ['Your own moves for animals', 'Share a map, a model or a character with a link', 'Cinematic that follows a moving camera, and hands and faces', 'One tree, a whole forest: variations of every model', 'Bigger worlds that stay smooth on phones']],
    ['🔭', 'Later', ['Play with friends', 'Plug in your own games', 'Reference and examples for developers']]
];

class InfoPanel {
    constructor() {
        const style = document.createElement('style');
        style.textContent = `
            #ag-info { width: min(640px, calc(100vw - 24px)); max-height: calc(100dvh - 48px); padding: 0; box-sizing: border-box;
                border: 1px solid var(--c-border); border-radius: 18px; background: var(--c-solid); color: var(--c-text); font-size: 14px; line-height: 1.55; }
            #ag-info::backdrop { background: #08090ccc; }
            #ag-info .in { padding: 36px 40px 40px; }
            #ag-info h2 { margin: 0 48px 12px 0; font-size: 26px; font-weight: 600; line-height: 1.2; letter-spacing: -.02em; }
            #ag-info h3 { margin: 32px 0 12px; font-size: 16px; font-weight: 600; }
            #ag-info p { margin: 0; color: var(--c-text-dim); }
            #ag-info a:not(.std-btn) { color: var(--c-text); text-underline-offset: 3px; }
            #ag-info dl { display: grid; grid-template-columns: 28px 84px 1fr; gap: 12px 8px; margin: 0; }
            #ag-info dl > i { font-style: normal; font-size: 18px; line-height: 1.2; }
            #ag-info dt { font-weight: 600; }
            #ag-info dt a { text-decoration: none; }
            #ag-info dd { margin: 0; color: var(--c-text-dim); }
            #ag-info dd div + div { margin-top: 4px; }
            #ag-info p + dl, #ag-info dl + p { margin-top: 14px; }
            #ag-info .logo { font-size: 44px; line-height: 1; margin-bottom: 14px; }
            #ag-info .links { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 18px; }
            #ag-info .links a { display: inline-flex; align-items: center; min-height: 40px; text-decoration: none; }
            #ag-info .x { position: sticky; float: right; top: 16px; margin: 16px 16px 0 0; background: var(--c-solid); }
            @media (max-width: 560px) { #ag-info .in { padding: 24px 20px 28px; } #ag-info dl { grid-template-columns: 24px 1fr; } #ag-info dd { grid-column: 2; margin-top: -10px; } }
        `;
        document.head.appendChild(style);

        const row = (icon, term, body) => `<i aria-hidden="true">${icon}</i><dt>${term}</dt><dd>${body}</dd>`, list = (rows) => `<dl data-words>${rows.map((r) => row(...r)).join('')}</dl>`;
        this.el = document.createElement('dialog');
        this.el.id = 'ag-info';
        this.el.innerHTML = `
            <button class="btn-icon x" aria-label="Close">✕</button>
            <div class="in">
                <div class="logo" aria-hidden="true">🧊🙂</div>
                <h2>A 3D engine you can play</h2>
                <p>Emoji Engine is a place to make small 3D worlds and play in them, all inside the browser. What you make in one module shows up in the others, and all of it ends up in the game. It is a sub-project of <a href="https://vidao.ai" target="_blank" rel="noopener">vidao.ai</a>.</p>
                <h3>What you can do</h3>
                ${list(INFO_MODULES.map(([icon, name, href, what]) => [icon, `<a href="${href}">${name}</a>`, what]))}
                <h3>Everything is made of simple shapes</h3>
                <p>No 3D files and no pictures are loaded. Every tree, building, character and emoji is made with code from basic shapes, drawn with WebGL, the part of the browser that talks to your graphics card.</p>
                ${list(INFO_STEPS)}
                <h3>How it works inside</h3>
                ${list(INFO_TECH)}
                <h3>Roadmap</h3>
                ${list(INFO_ROADMAP.map(([icon, when, items]) => [icon, when, items.map((i) => `<div>${i}</div>`).join('')]))}
                <h3>Open source</h3>
                <p>Free to use, change and share, also commercially, under the MIT license. Ideas, bug reports and code are welcome.</p>
                <div class="links">
                    <a class="std-btn std-btn-primary" href="${INFO_REPO}" target="_blank" rel="noopener">View the code</a>
                    <a class="std-btn" href="${INFO_REPO}/issues/new" target="_blank" rel="noopener">Suggest an idea</a>
                    <a class="std-btn std-btn-quiet" href="${INFO_REPO}/blob/main/LICENSE" target="_blank" rel="noopener">Read the license</a>
                </div>
            </div>`;
        this.el.addEventListener('click', (e) => {
            if (e.target === this.el || e.target.closest('.x')) this.el.close();
        });
        document.body.appendChild(this.el);
    }

    open() { this.el.showModal(); this.el.scrollTop = 0; }
}

window.InfoPanel = InfoPanel;
