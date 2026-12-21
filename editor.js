// editor.js
// Handles GUI and Customization Logic
// Minimalist UI for Game Engine

class CharacterEditor {
    constructor(config, onUpdate) {
        this.config = config;
        this.onUpdate = onUpdate; // Callback when critical config changes
        this.gui = new lil.GUI();

        this.setupGUI();
    }

    setupGUI() {
        // 1. Format / Aspect Ratio
        const formatFolder = this.gui.addFolder('Format');
        formatFolder.add(this.config.view, 'aspect', ['Square', 'Vertical', 'Horizontal'])
            .name('Canvas Ratio')
            .onChange(() => {
                if (window.updateCanvasSize) window.updateCanvasSize();
            });

        // 2. Main Controls (Customization)
        // Grouping everything under one "Customization" dropdown
        const customFolder = this.gui.addFolder('Customization');

        // A. Color Theme (Global)
        // Replaces manual color tweaking
        const themeObj = { current: 'Mono' };
        customFolder.add(themeObj, 'current', Object.keys(this.config.themes)).name('Color Theme').onChange(v => {
            const t = this.config.themes[v];
            if (t) {
                // Apply theme colors to config
                for (let k in t) this.config.colors[k] = t[k];
                // Should also apply to accessories if we want global palette consistency
                // But accessories have their own fields. 
                // Let's leave accessory colors as is (theme doesn't cover them explicitly in Config.js yet), 
                // OR we map them. 
                // User said "accesories Main Color shouldn't be there, should be included in Color Theme".
                // We'll trust the Theme keys (limb, body, etc) cover the main parts.
                // We might want to auto-set accessory color to 'limb' or 'head' color to simulate theme.

                this.config.accessories.color = t.limb; // Auto-match theme
                this.config.accessories.secondaryColor = t.chest;

                this.onUpdate();
            }
        });

        // B. Body Customization (Sub-folder)
        const bodyFolder = customFolder.addFolder('Body');
        bodyFolder.add(this.config.meta, 'height', 0, 1).name('Height').onChange(() => {
            if (window.updateAnatomyFromMeta) window.updateAnatomyFromMeta();
            this.onUpdate();
        });
        bodyFolder.add(this.config.meta, 'build', 0, 1).name('Build').onChange(() => {
            if (window.updateAnatomyFromMeta) window.updateAnatomyFromMeta();
            this.onUpdate();
        });

        // C. Face Customization (Sub-folder)
        const faceFolder = customFolder.addFolder('Face');

        // Style Selector
        faceFolder.add(this.config.face, 'style', ['Geometric', 'Emoji'])
            .name('Style')
            .onChange(v => {
                this.updateFaceUI();
                this.onUpdate();
            });

        // Emoji Controls
        this.emojiControls = [];
        this.emojiControls.push(
            faceFolder.add(this.config.face, 'emoji').name('Emoji').onChange(this.onUpdate)
        );

        // Geometric Controls
        this.geoFolder = faceFolder.addFolder('Features');

        // Exact requested order and naming
        this.geoFolder.add(this.config.face, 'eyeSize', 1, 15).name('Eye Size').onChange(this.onUpdate);
        this.geoFolder.add(this.config.face, 'eyeSpacing', 0, 30).name('Eye Spacing').onChange(this.onUpdate);
        this.geoFolder.add(this.config.face, 'smile', -1, 1).name('Mouth Expression').onChange(this.onUpdate);
        this.geoFolder.add(this.config.face, 'mouthWidth', 1, 30).name('Mouth Width').onChange(this.onUpdate);

        // D. Accessories (Sub-folder)
        const accFolder = customFolder.addFolder('Accessories');
        accFolder.add(this.config.accessories, 'type', ['none', 'wizard', 'magician', 'cap']).name('Headwear').onChange(this.onUpdate);
        // Colors removed.

        // Initial UI State check
        this.updateFaceUI();
    }

    updateFaceUI() {
        const isEmoji = this.config.face.style === 'Emoji';

        // Toggle Emoji Controls
        this.emojiControls.forEach(ctrl => isEmoji ? ctrl.show() : ctrl.hide());

        // Toggle Geometric Folder
        if (isEmoji) {
            this.geoFolder.hide();
        } else {
            this.geoFolder.show();
        }
    }
}
