// src/core/GameRegistry.js
// Registro central de todos los modos de juego disponibles en ProceduralEngine.
//
// Cada modo declara:
//   id         — identificador único (se guarda en CONFIG.gameMode)
//   label      — nombre visible en la UI
//   emoji      — ícono visual
//   description — una línea de descripción para el selector
//   character  — 'biped' | 'car' | 'ball'
//   characterPreset — overrides de CONFIG.meta para el biped (opcional)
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

            // Aplicar preset de personaje ANTES de instanciar el biped.
            if (def.characterPreset && typeof CONFIG !== 'undefined') {
                Object.assign(CONFIG.meta, def.characterPreset);
                if (typeof updateAnatomyFromMeta !== 'undefined') updateAnatomyFromMeta();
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
        description: 'Explora mapas urbanos. Alcanza objetivos y colecta gemas.',
        character:   'biped',
        characterPreset: { height: 0.5, build: 0.5 },
        mapMode:     'WALKER',
        color:       '#5b7cfa',
        factory:     () => new WalkerGame()
    });

    GameRegistry.register({
        id:          'DRIFT',
        label:       'Drift',
        emoji:       '🚗',
        description: 'Conduce y derrapa. Acumula score de drift en circuitos.',
        character:   'car',
        characterPreset: null,
        mapMode:     'DRIFT',
        color:       '#f97316',
        factory:     () => new DriftGame()
    });

    GameRegistry.register({
        id:          'PLATFORM',
        label:       'Platform',
        emoji:       '🦘',
        description: 'Salta entre plataformas elevadas. No caigas al vacío.',
        character:   'biped',
        characterPreset: { height: 0.7, build: 0.3 },
        mapMode:     'PLATFORM',
        color:       '#22c55e',
        factory:     null     // se asigna cuando PlatformGame.js esté cargado
    });

    GameRegistry.register({
        id:          'STEALTH',
        label:        'Stealth',
        emoji:       '🕵️',
        description: 'Evita los conos de visión NPC. Llega sin ser detectado.',
        character:   'biped',
        characterPreset: { height: 0.4, build: 0.4 },
        mapMode:     'STEALTH',
        color:       '#a855f7',
        factory:     null
    });

    GameRegistry.register({
        id:          'RUNNER',
        label:       'Runner',
        emoji:       '💨',
        description: 'Corre sin parar. Esquiva obstáculos y llega lo más lejos posible.',
        character:   'biped',
        characterPreset: { height: 0.6, build: 0.6 },
        mapMode:     'RUNNER',
        color:       '#eab308',
        factory:     null
    });

    GameRegistry.register({
        id:          'GOLF',
        label:       'Golf',
        emoji:       '⛳',
        description: 'Apunta y lanza. Emboca la bola en el menor número de tiros.',
        character:   'ball',
        characterPreset: null,
        mapMode:     'GOLF',
        color:       '#14b8a6',
        factory:     null
    });

    GameRegistry.register({
        id:          'PUZZLE',
        label:       'Puzzle',
        emoji:       '🧩',
        description: 'Empuja cajas a sus marcas. Piensa antes de moverte.',
        character:   'biped',
        characterPreset: { height: 0.4, build: 0.5 },
        mapMode:     'PUZZLE',
        color:       '#ec4899',
        factory:     null
    });

    GameRegistry.register({
        id:          'ARENA',
        label:       'Arena',
        emoji:       '⚔️',
        description: 'Sobrevive oleadas de NPCs. Recoge power-ups y aguanta.',
        character:   'biped',
        characterPreset: { height: 0.5, build: 0.8 },
        mapMode:     'ARENA',
        color:       '#ef4444',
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
