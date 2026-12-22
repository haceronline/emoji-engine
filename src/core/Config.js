// src/core/Config.js
// Single Source of Truth for Character Data
// Now with Persistence (Session Storage)

const CONFIG = {
    // 1. Color System & Themes
    colors: {
        background: '#121212',
        limb: '#33406b',
        body: '#f4f6fb',
        belly: '#f4f6fb',
        chest: '#f4f6fb',
        shoulder: '#f4f6fb',
        neck: '#ffc93c',
        head: '#ffc93c',
        shoes: '#ffffff',
        // Atmospheric backdrop (golden-hour twilight) — drives WalkerGame._drawSky
        sky: { topR: 62, topG: 118, topB: 204, botR: 242, botG: 222, botB: 204 },
        // Ground discs — drives Environment._drawFloorGrid
        ground: { far: 20, farG: 22, farB: 30, near: 34, nearG: 38, nearB: 50 }
    },
    // Themes Preset Data
    themes: {
        'Smiley': {
            background: '#121212', limb: '#33406b', body: '#f4f6fb', belly: '#f4f6fb',
            chest: '#f4f6fb', shoulder: '#f4f6fb', neck: '#ffc93c', head: '#ffc93c', shoes: '#ffffff'
        },
        'Clay': {
            background: '#121212', limb: '#f07a2b', body: '#f07a2b', belly: '#f07a2b',
            chest: '#f07a2b', shoulder: '#f07a2b', neck: '#f07a2b', head: '#f07a2b', shoes: '#f07a2b'
        },
        'Street': {
            background: '#121212', limb: '#27364f', body: '#e8edf5', belly: '#dfe5ee',
            chest: '#e8edf5', shoulder: '#e8edf5', neck: '#b9794f', head: '#c68a5e', shoes: '#ffffff'
        },
        'Mint': {
            background: '#121212', limb: '#1f5f52', body: '#7fe0c0', belly: '#7fe0c0',
            chest: '#8be8ca', shoulder: '#1f5f52', neck: '#f3c9a5', head: '#f7d3b2', shoes: '#ffd24a'
        },
        'Mono': {
            background: '#121212', limb: '#2A2A2A', body: '#EEEEEE', belly: '#E0E0E0',
            chest: '#F5F5F5', shoulder: '#333333', neck: '#D0D0D0', head: '#FFFFFF', shoes: '#2A2A2A'
        },
        'Neon': {
            background: '#050510', limb: '#FF00FF', body: '#00FFFF', belly: '#FF0099',
            chest: '#00CCFF', shoulder: '#FF33CC', neck: '#0099FF', head: '#FF66FF', shoes: '#FFFFFF'
        },
        'Warm': {
            background: '#FFF5E6', limb: '#8B4513', body: '#D2691E', belly: '#CD853F',
            chest: '#FF7F50', shoulder: '#8B4513', neck: '#DEB887', head: '#FFE4B5', shoes: '#5C2E0E'
        },
        'Cool': {
            background: '#E0F7FA', limb: '#006064', body: '#00ACC1', belly: '#26C6DA',
            chest: '#4DD0E1', shoulder: '#00838F', neck: '#80DEEA', head: '#B2EBF2', shoes: '#FFFFFF'
        },
        'Dracula': {
            background: '#282a36', limb: '#44475a', body: '#ff79c6', belly: '#bd93f9',
            chest: '#ff5555', shoulder: '#6272a4', neck: '#8be9fd', head: '#f8f8f2', shoes: '#50fa7b'
        }
    },
    // Meta Controls
    meta: {
        height: 0.5,
        build: 0.5,
        skin: 'mannequin',       // 'mannequin' | 'classic' | 'quadruped'
        biped: 'mannequin',      // the one to go back to from an animal
        animal: 'dog',           // see Quadruped.js
        coat: null               // its colours, once painted
    },
    anatomy: {
        thighLength: 80,
        shinLength: 90,
        bodyRadius: 40,
        bellyRadius: 30,
        bellyHeight: 50,
        chestWidth: 70,
        chestHeight: 50,
        chestDepth: 35,
        shoulderRadius: 20,
        neckRadius: 15,
        neckHeight: 30,
        headRadius: 30,
        footWidth: 20,
        footLength: 40,
        footHeight: 12,
        ankleRadius: 12.5,
        jointRadius: 15,
        kneeRadius: 12,
        limbRadius: 10,
        shinRadius: 8,
        hipWidth: 40,
        // Calculated fields:
        maxLegExtension: 170
    },
    animation: {
        walkSpeed: 0.05,
        stepHeight: 80,
        stepLength: 50,
        armSwingAngle: 0.5
    },
    camera: {
        rotationVelocity: 0,
        stabilize: false
    },
    face: {
        eyeColor: '#3b2a12',
        eyeSize: 5,
        eyeSpacing: 12,
        eyeHeight: -2,
        mouthColor: '#3b2a12',
        mouthWidth: 17,
        mouthHeight: 3,
        mouthY: 12,
        smile: 1,
        noseColor: '#FFAAAA',
        noseSize: 6,
        noseY: 4,
        style: 'Geometric',
        emoji: '😎'
    },
    accessories: {
        type: 'none',
        color: '#2A2A2A',
        secondaryColor: '#F5F5F5'
    },
    view: {
        aspect: 'Full',
    },
    // Player-facing preferences (Phase 1)
    settings: {
        showFps: false,
        showHints: true,
        reduceMotion: false,
        muted: false,
        emote: 'DANCE',          // Move played with F in PLAY; chosen in ME
        accentColor: '#5b7cfa'   // Matches --c-accent default in studio.css
    },
    worldDNA: {
        enabled: true,
        seed: 1337,
        scaleJitter: 0.12,
        rotationJitter: 0.2,
        colorJitter: 0.14
    },
    // Global Game Context
    gameMode: 'WALKER', // 'WALKER' or 'DRIFT'
    characterType: 'WALKER', // 'WALKER' or 'CAR'

    // Persistence Methods (Session Storage)
    save: function () {
        const data = {
            colors: this.colors,
            meta: this.meta,
            face: this.face,
            accessories: this.accessories,
            view: this.view,
            settings: this.settings,
            worldDNA: this.worldDNA,
            gameMode: this.gameMode,
            characterType: this.characterType
        };
        if (typeof AGStorage !== 'undefined') {
            AGStorage.setSession(AGEdition.key('session_config'), data, { legacyKeys: AGEdition.on ? [] : ['ANTIGRAVITY_SESSION_CONFIG'] });
        } else if (typeof sessionStorage !== 'undefined') {
            sessionStorage.setItem('ANTIGRAVITY_SESSION_CONFIG', JSON.stringify(data));
        }
        // Who you are and your preferences outlive the tab.
        if (typeof AGStorage !== 'undefined') {
            const { sky, ground, ...colors } = this.colors;
            AGStorage.setLocal(AGEdition.key('profile'), {
                colors, meta: this.meta, face: this.face, accessories: this.accessories,
                settings: this.settings, characterType: this.characterType
            });
        }
        // Notify UI (save indicator, live settings consumers)
        if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
            window.dispatchEvent(new CustomEvent('antigravity-config-saved'));
        }
    },

    load: function () {
        const data = (typeof AGStorage !== 'undefined')
            ? (AGStorage.getSession(AGEdition.key('session_config'), AGEdition.on ? [] : ['ANTIGRAVITY_SESSION_CONFIG']) || AGStorage.getLocal(AGEdition.key('profile')))
            : ((typeof sessionStorage !== 'undefined')
                ? (() => {
                    const raw = sessionStorage.getItem('ANTIGRAVITY_SESSION_CONFIG');
                    return raw ? JSON.parse(raw) : null;
                })()
                : null);

        // Who never chose a look gets the smiling mannequin too.
        const c = data && data.colors;
        if (c && data.meta && data.meta.skin !== 'mannequin' && data.meta.skin !== 'quadruped' && c.head === '#FFFFFF' && c.body === '#EEEEEE' && c.limb === '#2A2A2A') { delete data.colors; delete data.meta; delete data.face; }

        if (data) {
            try {
                // Merge loaded data into current config
                if (data.colors) Object.assign(this.colors, { shoes: data.colors.limb || this.colors.shoes }, data.colors);
                if (data.meta) Object.assign(this.meta, data.meta);
                if (data.face) Object.assign(this.face, data.face);
                if (data.accessories) Object.assign(this.accessories, data.accessories);
                if (data.view) Object.assign(this.view, data.view);
                if (data.settings) Object.assign(this.settings, data.settings);
                if (data.worldDNA) Object.assign(this.worldDNA, data.worldDNA);
                if (data.gameMode) this.gameMode = data.gameMode;
                if (data.characterType) this.characterType = data.characterType;

                // Trigger updates if necessary
                if (typeof updateAnatomyFromMeta !== 'undefined') updateAnatomyFromMeta();

                // Apply persisted accent color to the CSS custom property immediately.
                if (data.settings && data.settings.accentColor && typeof document !== 'undefined') {
                    document.documentElement.style.setProperty('--c-accent', data.settings.accentColor);
                }

            } catch (e) {
                console.error('Failed to load config', e);
            }
        }
    }
};

// Global helper to update anatomy based on meta sliders
function updateAnatomyFromMeta() {
    const h = CONFIG.meta.height;
    const b = CONFIG.meta.build;

    const _map = (typeof map !== 'undefined') ? map : (n, start1, stop1, start2, stop2) => {
        return (n - start1) / (stop1 - start1) * (stop2 - start2) + start2;
    };

    CONFIG.anatomy.thighLength = _map(h, 0, 1, 50, 120);
    CONFIG.anatomy.shinLength = _map(h, 0, 1, 60, 130);
    CONFIG.anatomy.bellyHeight = _map(h, 0, 1, 40, 90);
    CONFIG.anatomy.chestHeight = _map(h, 0, 1, 40, 70);
    CONFIG.anatomy.neckHeight = _map(h, 0, 1, 20, 50);

    // Radii
    let chestDepth = _map(b, 0, 1, 25, 60);
    let chestWidth = _map(b, 0, 1, 50, 120);

    let maxBellyR = Math.min(chestDepth, chestWidth) - 2;
    let rawBellyR = _map(b, 0, 1, 20, 65);

    CONFIG.anatomy.bellyRadius = Math.min(rawBellyR, maxBellyR);

    CONFIG.anatomy.bodyRadius = _map(b, 0, 1, 25, 70);

    CONFIG.anatomy.chestDepth = chestDepth;
    CONFIG.anatomy.chestWidth = chestWidth;
    CONFIG.anatomy.hipWidth = _map(b, 0, 1, 25, 65);

    CONFIG.anatomy.shoulderRadius = _map(b, 0, 1, 15, 30);
    CONFIG.anatomy.limbRadius = _map(b, 0, 1, 7, 20);
    CONFIG.anatomy.shinRadius = _map(b, 0, 1, 5, 16);
    CONFIG.anatomy.headRadius = _map(b, 0, 1, 25, 40);
    CONFIG.anatomy.footWidth = _map(b, 0, 1, 15, 35);

    CONFIG.anatomy.neckRadius = _map(b, 0, 1, 10, 22);
    CONFIG.anatomy.maxLegExtension = CONFIG.anatomy.thighLength + CONFIG.anatomy.shinLength - 10;
}

if (AGEdition.on) AGEdition.dress(CONFIG);

// The factory look, for "Reset" in ME
CONFIG.factory = JSON.parse(JSON.stringify({
    colors: CONFIG.colors, meta: CONFIG.meta, face: CONFIG.face, accessories: CONFIG.accessories
}));

// Auto Load
CONFIG.load();

// Attach to window
if (typeof window !== 'undefined') {
    window.CONFIG = CONFIG;
    window.updateAnatomyFromMeta = updateAnatomyFromMeta;
}
