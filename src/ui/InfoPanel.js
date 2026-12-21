// src/ui/InfoPanel.js
// Info: what this is, where it is going, and the license. Opened from the nav.
// The roadmap mirrors the initiatives in dashboard/app.js.

const INFO_REPO = 'https://github.com/haceronline/procedural-engine';
const INFO_MODULES = [
    ['PLAY', 'index.html', 'Where it all comes alive'],
    ['SCENES', 'scene_studio.html', 'Where you direct: mannequins, shots and video'],
    ['MAPS', 'map_studio.html', 'Where it happens'],
    ['MODELS', 'modelling_studio.html', 'What the world is made of'],
    ['MOVES', 'animation_studio.html', 'How you move'],
    ['ME', 'customization.html', 'Who you are']
];
const INFO_ROADMAP = [
    ['Ready', ['Eight games, a scene creator and four studios, with shared light and shadows', 'Your character and saved moves come with you into the game', 'Scenes from a video: people become mannequins, cuts become shots', 'English and Spanish']],
    ['Now', ['One set of controls across every module', 'A five-minute guided tutorial']],
    ['Next', ['Scenes that follow a moving camera, and hands and faces', 'Variation per model: one tree, a whole forest', 'Bigger worlds that stay smooth on phones']],
    ['Later', ['Plug in your own games, moves and models', 'Reference and examples for developers']]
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
            #ag-info .mods, #ag-info .road { display: grid; grid-template-columns: 96px 1fr; gap: 8px 16px; margin: 24px 0 0; }
            #ag-info .road { margin: 0; gap: 14px 16px; }
            #ag-info dt { font-weight: 600; }
            #ag-info dt a { text-decoration: none; }
            #ag-info dd { margin: 0; color: var(--c-text-dim); }
            #ag-info dd div + div { margin-top: 4px; }
            #ag-info .now { color: var(--c-accent); }
            #ag-info .links { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 18px; }
            #ag-info .links a { display: inline-flex; align-items: center; min-height: 40px; text-decoration: none; }
            #ag-info .x { position: sticky; float: right; top: 16px; margin: 16px 16px 0 0; }
            @media (max-width: 560px) { #ag-info .in { padding: 24px 20px 28px; } #ag-info .mods, #ag-info .road { grid-template-columns: 78px 1fr; } }
        `;
        document.head.appendChild(style);

        const row = (term, body) => `<dt>${term}</dt><dd>${body}</dd>`;
        this.el = document.createElement('dialog');
        this.el.id = 'ag-info';
        this.el.innerHTML = `
            <button class="btn-icon x" aria-label="Close">✕</button>
            <div class="in">
                <h2>A 3D world-builder that lives in your browser</h2>
                <p>ProceduralEngine is a sub-project of <a href="https://vidao.ai" target="_blank" rel="noopener">vidao.ai</a>. Six connected modules: what you make in one appears in the others, and all of it ends up in the game.</p>
                <dl class="mods">${INFO_MODULES.map(([name, href, what]) => row(`<a href="${href}">${name}</a>`, what)).join('')}</dl>
                <h3>Roadmap</h3>
                <dl class="road">${INFO_ROADMAP.map(([when, items]) =>
                    row(`<span class="${when === 'Now' ? 'now' : ''}">${when}</span>`, items.map((i) => `<div>${i}</div>`).join(''))).join('')}</dl>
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
