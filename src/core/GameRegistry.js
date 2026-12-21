// src/core/GameRegistry.js
// Registro central de todos los modos de juego disponibles en ProceduralEngine.
//
// Cada modo declara:
//   id         — identificador único (se guarda en CONFIG.gameMode)
//   label      — nombre visible en la UI
//   emoji      — ícono visual
//   description — una línea de descripción para el selector
//   character  — 'biped' | 'car' | 'ball'
//   goal        — qué hay que hacer, en una frase (se muestra al empezar)
//   keys, touch — controles: [tecla, qué hace] y botones [código, ícono, texto]
//   mapMode    — qué clave usa MapService ('WALKER', 'DRIFT', ...)
//   factory    — función () => new XxxGame()
//   color      — color de acento para la tarjeta del selector
//
// App.js llama a GameRegistry.loadGame(id) en lugar del switch hardcodeado.
// Solo los modos con factory definida están disponibles en runtime.

(function () {
    'use strict';

    const _registry = new Map();
    const _order    = [];   // para mantener el orden de registro

    const GameRegistry = {

        // ── Registro ──────────────────────────────────────────────────────
        register(def) {
            if (!def || !def.id) { console.warn('[GameRegistry] def.id requerido'); return; }
            _registry.set(def.id, def);
            if (!_order.includes(def.id)) _order.push(def.id);
        },

        // ── Consulta ──────────────────────────────────────────────────────
        get(id)   { return _registry.get(id) || null; },
        getAll()  { return _order.map(id => _registry.get(id)).filter(Boolean); },
        has(id)   { return _registry.has(id); },

        // Modos que tienen factory (listos para jugar)
        available() { return this.getAll().filter(d => typeof d.factory === 'function'); },

        // ── Instanciación ─────────────────────────────────────────────────
        // Devuelve { game, character } listos para asignar en App.loadGame()
        instantiate(id) {
            const def = _registry.get(id);
            if (!def) { console.error('[GameRegistry] modo desconocido:', id); return null; }
            if (typeof def.factory !== 'function') {
                console.warn('[GameRegistry] modo sin factory:', id); return null;
            }

            const game = def.factory();

            // Construir entidad de personaje según tipo.
            let character;
            const charType = def.character || 'biped';
            if (charType === 'car') {
                character = (typeof Car !== 'undefined') ? new Car(CONFIG) : null;
            } else {
                // biped (default) o ball — Character se ajusta via CONFIG.meta
                character = (typeof Character !== 'undefined') ? new Character(CONFIG) : null;
            }

            return { game, character };
        }
    };

    // ── Definiciones de los 8 modos ────────────────────────────────────────
    // Los modos ya implementados tienen factory. Los pendientes la reciben en null
    // y aparecen en el selector como "próximamente".

    GameRegistry.register({
        id:          'WALKER',
        label:       'Explorer',
        emoji:       '🏃',
        description: 'Roam the city, reach the goals, collect gems.',
        character:   'biped',
        goal:        "Collect every gem, then reach the flag.",
        keys:        [["WASD", "Move"], ["Shift", "Run"], ["Space", "Jump"], ["E", "Doors"], ["F", "Your move"]],
        touch:       [["Space", "⤴", "Jump"], ["ShiftLeft", "🏃", "Run"], ["KeyE", "🚪", "Doors"], ["KeyF", "🕺", "Move"]],
        mapMode:     'WALKER',
        color:       '#5b7cfa',
        factory:     () => new WalkerGame()
    });

    GameRegistry.register({
        id:          'DRIFT',
        label:       'Drift',
        emoji:       '🚗',
        description: 'Drive, slide and chain a score.',
        character:   'car',
        goal:        "Three laps. Slide in the corners to fill the boost.",
        keys:        [["WASD", "Drive"], ["Space", "Handbrake"], ["Shift", "Boost"]],
        touch:       [["Space", "🌀", "Slide"], ["ShiftLeft", "⚡", "Boost"]],
        mapMode:     'DRIFT',
        color:       '#f97316',
        factory:     () => new DriftGame()
    });

    GameRegistry.register({
        id:          'PLATFORM',
        label:       'Platform',
        emoji:       '🦘',
        description: 'Jump between floating platforms. Do not fall.',
        character:   'biped',
        goal:        "Get to the flag without falling.",
        keys:        [["WASD", "Move"], ["Space", "Jump; hold for higher"], ["Shift", "Run"]],
        touch:       [["Space", "⤴", "Jump"], ["ShiftLeft", "🏃", "Run"]],
        mapMode:     'PLATFORM',
        color:       '#22c55e',
        factory:     null     // se asigna cuando PlatformGame.js esté cargado
    });

    GameRegistry.register({
        id:          'STEALTH',
        label:        'Stealth',
        emoji:       '🕵️',
        description: 'Slip past the guards without being seen.',
        character:   'biped',
        goal:        "Reach the exit. Stay out of the light.",
        keys:        [["WASD", "Move"], ["C", "Crouch behind crates"], ["Shift", "Run, but they hear you"]],
        touch:       [["KeyC", "🤫", "Crouch"], ["ShiftLeft", "🏃", "Run"]],
        mapMode:     'STEALTH',
        color:       '#a855f7',
        factory:     null
    });

    GameRegistry.register({
        id:          'RUNNER',
        label:       'Runner',
        emoji:       '💨',
        description: 'Run, dodge, get as far as you can.',
        character:   'biped',
        goal:        "Get as far as you can.",
        keys:        [["A D", "Change lane"], ["Space", "Jump"], ["S", "Slide"]],
        touch:       [["Space", "⤴", "Jump"], ["KeyC", "🛝", "Slide"]],
        mapMode:     'RUNNER',
        color:       '#eab308',
        factory:     null
    });

    GameRegistry.register({
        id:          'GOLF',
        label:       'Golf',
        emoji:       '⛳',
        description: 'Sink the ball in as few shots as you can.',
        character:   'biped',
        goal:        "Get the ball in the hole in few shots.",
        keys:        [["Drag the ball", "Aim and shoot"], ["A D", "Aim"], ["Space", "Hold for power"]],
        touch:       [["Space", "🏌️", "Power"]],
        mapMode:     'GOLF',
        color:       '#14b8a6',
        factory:     null
    });

    GameRegistry.register({
        id:          'PUZZLE',
        label:       'Puzzle',
        emoji:       '🧩',
        description: 'Push every box onto its mark.',
        character:   'biped',
        goal:        "Push every box onto a mark.",
        keys:        [["WASD", "Move and push"], ["Z", "Undo"], ["R", "Start over"]],
        touch:       [["KeyZ", "↩", "Undo"], ["KeyR", "↺", "Restart"]],
        mapMode:     'PUZZLE',
        color:       '#ec4899',
        factory:     null
    });

    GameRegistry.register({
        id:          'ARENA',
        label:       'Arena',
        emoji:       '⚔️',
        description: 'Survive the waves. Grab power-ups.',
        character:   'biped',
        goal:        "Knock them off the ring before they get you.",
        keys:        [["WASD", "Move"], ["Space", "Dash into them"]],
        touch:       [["Space", "💥", "Dash"]],
        mapMode:     'ARENA',
        color:       '#ef4444',
        factory:     null
    });

    GameRegistry.register({
        id:          'SCENES',
        label:       'Scenes',
        emoji:       '🎬',
        description: 'Act, film and cut your own short movie.',
        character:   'biped',
        goal:        "Act a take, film it, and make your movie.",
        keys:        [["T", "Act a take"], ["Space", "Play"], ["Drag", "Move the camera, people and things"]],
        touch:       [["Space", "⤴", "Jump"], ["ShiftLeft", "🏃", "Run"]],
        color:       '#8b5cf6',
        levelsTitle: 'Movies',
        page:        'scene_studio.html',   // it has its own page and tools
        factory:     null
    });

    // ── Método de conveniencia para actualizar factory post-carga ──────────
    GameRegistry.setFactory = function(id, fn) {
        const def = _registry.get(id);
        if (def) def.factory = fn;
        else console.warn('[GameRegistry] setFactory: id desconocido', id);
    };

    if (typeof window !== 'undefined') window.GameRegistry = GameRegistry;
})();
