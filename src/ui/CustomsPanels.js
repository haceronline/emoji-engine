// src/ui/CustomsPanels.js
// Shared left/right shell for CUSTOMS module.

class CustomsPanels {
    constructor(config) {
        this.config = config;
        this.modelsList = null;
        this.controlsMount = null;
        // Hook assigned by CustomizationEditor: fired when a character archetype
        // is picked in the left list, so the editor can swap + center it and
        // refresh the right-hand customization controls.
        this.onSelectCharacter = null;

        // The objects the right-hand panel can actually customize.
        this.characters = [
            { type: 'WALKER', emoji: '🧍', name: 'Explorer' },
            { type: 'CAR',    emoji: '🚗', name: 'Drift Car' }
        ];

        this._injectCSS();
        this._createDOM();
        this.update();
    }

    _injectCSS() {
        if (document.getElementById('studio-css')) return;
        const link = document.createElement('link');
        link.id = 'studio-css';
        link.rel = 'stylesheet';
        link.href = 'src/studio/ui/studio.css';
        document.head.appendChild(link);
    }

    _createDOM() {
        if (document.getElementById('customs-left-panel') || document.getElementById('customs-right-panel')) return;

        const left = document.createElement('div');
        left.id = 'customs-left-panel';
        left.className = 'ag-shell-panel ag-module-side ag-module-side-left';
        left.innerHTML = `<h3 class="ag-shell-header">OBJECTS</h3>`;
        this.modelsList = document.createElement('div');
        left.appendChild(this.modelsList);
        document.body.appendChild(left);

        const right = document.createElement('div');
        right.id = 'customs-right-panel';
        right.className = 'ag-shell-panel ag-module-side ag-module-side-right';
        right.innerHTML = `<h3 class="ag-shell-header">CUSTOMIZE</h3>`;
        this.controlsMount = document.createElement('div');
        this.controlsMount.id = 'customs-controls-mount';
        right.appendChild(this.controlsMount);
        document.body.appendChild(right);
    }

    update() {
        if (!this.modelsList) return;
        this.modelsList.innerHTML = '';

        const activeType = (this.config && this.config.characterType) ? this.config.characterType : 'WALKER';

        // ── CHARACTERS (selectable & customizable) ───────────────────────────
        const charHead = document.createElement('div');
        charHead.className = 'ag-list-subhead';
        charHead.innerText = 'Characters';
        this.modelsList.appendChild(charHead);

        this.characters.forEach((c) => {
            const row = document.createElement('div');
            row.className = 'ag-map-list-item' + (c.type === activeType ? ' selected' : '');
            row.innerText = `${c.emoji} ${c.name}`;
            row.title = `Customize the ${c.name}`;
            row.onclick = () => {
                if (typeof this.onSelectCharacter === 'function') this.onSelectCharacter(c.type);
            };
            this.modelsList.appendChild(row);
        });

        // ── WORLD MODELS (reference — authored in the MODELS studio) ─────────
        const assets = (typeof AssetRegistry !== 'undefined' && AssetRegistry.getAll)
            ? AssetRegistry.getAll()
            : [];

        const modHead = document.createElement('div');
        modHead.className = 'ag-list-subhead';
        modHead.innerText = 'World Models';
        this.modelsList.appendChild(modHead);

        if (!assets.length) {
            const empty = document.createElement('div');
            empty.className = 'ag-panel-note';
            empty.innerText = 'No models yet. Create assets in the MODELS studio.';
            this.modelsList.appendChild(empty);
            return;
        }
        assets.forEach((asset) => {
            const row = document.createElement('div');
            row.className = 'ag-map-list-item';
            row.style.opacity = '0.6';
            row.title = 'Edit world models in the MODELS studio';
            row.innerText = `${asset.emoji || '📦'} ${asset.name || asset.id || 'Model'}`;
            this.modelsList.appendChild(row);
        });
    }

    mountControls(guiDomElement) {
        if (!this.controlsMount || !guiDomElement) return;
        guiDomElement.style.position = 'static';
        guiDomElement.style.top = '';
        guiDomElement.style.right = '';
        guiDomElement.style.left = '';
        guiDomElement.style.margin = '0';
        guiDomElement.style.width = '100%';
        this.controlsMount.appendChild(guiDomElement);
    }
}

if (typeof window !== 'undefined') {
    window.CustomsPanels = CustomsPanels;
}
