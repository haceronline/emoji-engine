// src/core/MapPresets.js
// Curated map presets for WALKER and DRIFT contexts.
// Each preset is a pure data definition that GridEditor applies cell-by-cell.
//
// Format:
//   { id, name, mode, emoji, description, cells: [{ type, x, y, w?, h?, rot? }, ...] }
//
// Asset cells use the asset's id as `type` (e.g. 'Palm_1', 'Cone_1', 'Bldg_1').
// The MAPS palette autodiscovers assets via AssetRegistry; presets reference
// them by stable IDs that are seeded by Modeller._ensureDefaultPresets().

(function () {
    'use strict';

    // ─────────────────────────────────────────────────────────────────────
    //  WALKER preset — "Sunset Plaza"
    //  An enclosed urban plaza with a central building, walkable paths,
    //  scenery (palm, pine, sign, trashcan, gas pump, bus stop) and a door
    //  on the south wall that hints at an interior.
    // ─────────────────────────────────────────────────────────────────────
    const SUNSET_PLAZA = {
        id: 'walker-sunset-plaza',
        name: 'Sunset Plaza',
        mode: 'WALKER',
        emoji: '🌅',
        description: 'Plaza con eje norte-sur claro: tres canales entre columnas interiores guían al jugador desde la entrada hasta el jardín norte.',
        cells: [
            // ── Perímetro exterior ─────────────────────────────────────────
            // Norte (fondo)
            { type: 'wall', x: 0, y: 0 }, { type: 'wall', x: 1, y: 0 },
            { type: 'wall', x: 2, y: 0 }, { type: 'wall', x: 3, y: 0 },
            { type: 'wall', x: 4, y: 0 }, { type: 'wall', x: 5, y: 0 },
            { type: 'wall', x: 6, y: 0 }, { type: 'wall', x: 7, y: 0 },
            // Sur (entrada) — puerta en x=3, paso libre en x=4
            { type: 'wall', x: 0, y: 7 }, { type: 'wall', x: 1, y: 7 },
            { type: 'wall', x: 2, y: 7 },
            { type: 'interior_door', x: 3, y: 7 },
            { type: 'wall', x: 4, y: 7 },
            { type: 'wall', x: 5, y: 7 }, { type: 'wall', x: 6, y: 7 }, { type: 'wall', x: 7, y: 7 },
            // Oeste
            { type: 'wall', x: 0, y: 1, rot: 1 }, { type: 'wall', x: 0, y: 2, rot: 1 },
            { type: 'wall', x: 0, y: 3, rot: 1 }, { type: 'wall', x: 0, y: 4, rot: 1 },
            { type: 'wall', x: 0, y: 5, rot: 1 }, { type: 'wall', x: 0, y: 6, rot: 1 },
            // Este
            { type: 'wall', x: 7, y: 1, rot: 1 }, { type: 'wall', x: 7, y: 2, rot: 1 },
            { type: 'wall', x: 7, y: 3, rot: 1 }, { type: 'wall', x: 7, y: 4, rot: 1 },
            { type: 'wall', x: 7, y: 5, rot: 1 }, { type: 'wall', x: 7, y: 6, rot: 1 },

            // ── Columnas interiores ────────────────────────────────────────
            // Dos pilares (x=2 y x=5, filas 2-4) dividen el interior en tres
            // canales N-S: alley oeste (x=1), plaza central (x=3,4), alley este (x=6).
            // La vista desde el spawn llega directamente al objetivo — no hay misterio
            // de qué hacer, pero los alleys ofrecen rutas alternas y coleccionables.
            { type: 'wall', x: 2, y: 2, rot: 1 }, { type: 'wall', x: 2, y: 3, rot: 1 }, { type: 'wall', x: 2, y: 4, rot: 1 },
            { type: 'wall', x: 5, y: 2, rot: 1 }, { type: 'wall', x: 5, y: 3, rot: 1 }, { type: 'wall', x: 5, y: 4, rot: 1 },

            // ── Piso — jardín norte (fila 1, franja completa) ─────────────
            { type: 'floor', x: 1, y: 1 }, { type: 'floor', x: 2, y: 1 },
            { type: 'floor', x: 3, y: 1 }, { type: 'floor', x: 4, y: 1 },
            { type: 'floor', x: 5, y: 1 }, { type: 'floor', x: 6, y: 1 },

            // ── Piso — alley oeste (x=1, filas 2-5) ───────────────────────
            { type: 'floor', x: 1, y: 2 }, { type: 'floor', x: 1, y: 3 },
            { type: 'floor', x: 1, y: 4 }, { type: 'floor', x: 1, y: 5 },

            // ── Piso — plaza central (x=3,4, filas 2-4) ───────────────────
            { type: 'floor', x: 3, y: 2 }, { type: 'floor', x: 4, y: 2 },
            { type: 'floor', x: 3, y: 3 }, { type: 'floor', x: 4, y: 3 },
            { type: 'floor', x: 3, y: 4 }, { type: 'floor', x: 4, y: 4 },

            // ── Piso — alley este (x=6, filas 2-5) ────────────────────────
            { type: 'floor', x: 6, y: 2 }, { type: 'floor', x: 6, y: 3 },
            { type: 'floor', x: 6, y: 4 }, { type: 'floor', x: 6, y: 5 },

            // ── Piso — franja de conexión sur (filas 5-6) ─────────────────
            { type: 'floor', x: 1, y: 6 }, { type: 'floor', x: 2, y: 6 },
            { type: 'floor', x: 3, y: 6 }, { type: 'floor', x: 4, y: 6 },
            { type: 'floor', x: 5, y: 6 }, { type: 'floor', x: 6, y: 6 },
            { type: 'floor', x: 2, y: 5 }, { type: 'floor', x: 3, y: 5 },
            { type: 'floor', x: 4, y: 5 }, { type: 'floor', x: 5, y: 5 },

            // ── Spawn y objetivo alineados en el eje central ───────────────
            // El jugador ve el objetivo directamente al entrar — lectura inmediata.
            { type: 'spawn',     x: 3, y: 6 },
            { type: 'objective', x: 3, y: 1 },

            // ── Coleccionables — reparten al jugador por los tres canales ──
            { type: 'collectible', x: 4, y: 1 },   // jardín norte (cerca del obj)
            { type: 'collectible', x: 1, y: 3 },   // alley oeste
            { type: 'collectible', x: 6, y: 3 },   // alley este
            { type: 'collectible', x: 3, y: 2 },   // entrada a la plaza
            { type: 'collectible', x: 4, y: 5 },   // franja sur, atrae hacia el este

            // ── NPCs ───────────────────────────────────────────────────────
            { type: 'npc', x: 4, y: 3 },   // en la plaza central
            { type: 'npc', x: 5, y: 6 },   // zona de entrada

            // ── Props — organizados por zona ────────────────────────────────
            // Jardín norte: dos árboles flanquean el objetivo → punto focal claro
            { type: 'Pine_1',       x: 2, y: 1 },
            { type: 'Palm_1',       x: 5, y: 1 },
            { type: 'Bench_1',      x: 1, y: 1 },
            { type: 'Flower_1',     x: 6, y: 1 },
            // Plaza central: fuente como punto de referencia visual
            { type: 'Fountain_1',   x: 4, y: 4 },
            // Alley oeste: iluminación funcional, invita a explorar
            { type: 'StreetLamp_1', x: 1, y: 2 },
            { type: 'Bench_1',      x: 1, y: 4 },
            { type: 'Lantern_1',    x: 1, y: 5 },
            // Alley este: ambiente de calle/comercio
            { type: 'Sign_1',       x: 6, y: 2 },
            { type: 'TrashCan_1',   x: 6, y: 4 },
            { type: 'StreetLamp_1', x: 6, y: 5 },
            // Zona de entrada: momento de llegada, orienta al jugador
            { type: 'BusStop_1',    x: 2, y: 6 },
            { type: 'GasPump_1',    x: 5, y: 6 }
        ]
    };

    // ─────────────────────────────────────────────────────────────────────
    //  DRIFT preset — "Neon Speedway"
    //  An oval racing circuit. Outer perimeter walls keep the car on track,
    //  inner "infield" contains a pit building, gas pump and cone apex
    //  markers. Flag at the start/finish line.
    // ─────────────────────────────────────────────────────────────────────
    const NEON_SPEEDWAY = {
        id: 'drift-neon-speedway',
        name: 'Neon Speedway',
        mode: 'DRIFT',
        emoji: '🏎️',
        description: 'Circuito ovalado con perímetro amurallado, pit garage central, conos en los ápices y flag de meta.',
        cells: [
            // ── Outer wall ring (collision barrier) ────────────────────
            // Top
            { type: 'wall', x: 0, y: 0 }, { type: 'wall', x: 1, y: 0 },
            { type: 'wall', x: 2, y: 0 }, { type: 'wall', x: 3, y: 0 },
            { type: 'wall', x: 4, y: 0 }, { type: 'wall', x: 5, y: 0 },
            { type: 'wall', x: 6, y: 0 }, { type: 'wall', x: 7, y: 0 },
            // Bottom
            { type: 'wall', x: 0, y: 7 }, { type: 'wall', x: 1, y: 7 },
            { type: 'wall', x: 2, y: 7 }, { type: 'wall', x: 3, y: 7 },
            { type: 'wall', x: 4, y: 7 }, { type: 'wall', x: 5, y: 7 },
            { type: 'wall', x: 6, y: 7 }, { type: 'wall', x: 7, y: 7 },
            // Left
            { type: 'wall', x: 0, y: 1, rot: 1 }, { type: 'wall', x: 0, y: 2, rot: 1 },
            { type: 'wall', x: 0, y: 3, rot: 1 }, { type: 'wall', x: 0, y: 4, rot: 1 },
            { type: 'wall', x: 0, y: 5, rot: 1 }, { type: 'wall', x: 0, y: 6, rot: 1 },
            // Right
            { type: 'wall', x: 7, y: 1, rot: 1 }, { type: 'wall', x: 7, y: 2, rot: 1 },
            { type: 'wall', x: 7, y: 3, rot: 1 }, { type: 'wall', x: 7, y: 4, rot: 1 },
            { type: 'wall', x: 7, y: 5, rot: 1 }, { type: 'wall', x: 7, y: 6, rot: 1 },

            // ── Track floor (ring around the infield) ──────────────────
            // Top straight
            { type: 'floor', x: 1, y: 1 }, { type: 'floor', x: 2, y: 1 },
            { type: 'floor', x: 3, y: 1 },
            { type: 'Flag_1', x: 4, y: 1 },     // Start/finish line (drivable)
            { type: 'floor', x: 5, y: 1 }, { type: 'floor', x: 6, y: 1 },
            // Sides
            { type: 'floor', x: 1, y: 2 }, { type: 'floor', x: 6, y: 2 },
            { type: 'floor', x: 1, y: 3 }, { type: 'floor', x: 6, y: 3 },
            { type: 'floor', x: 1, y: 4 }, { type: 'floor', x: 6, y: 4 },
            { type: 'floor', x: 1, y: 5 }, { type: 'floor', x: 6, y: 5 },
            // Bottom straight
            { type: 'floor', x: 1, y: 6 }, { type: 'floor', x: 2, y: 6 },
            { type: 'floor', x: 3, y: 6 },
            { type: 'spawn', x: 4, y: 6 },      // Car spawns just past the flag
            { type: 'floor', x: 5, y: 6 }, { type: 'floor', x: 6, y: 6 },

            // ── Infield apex markers (Cones) ───────────────────────────
            // Top apex
            { type: 'Cone_1', x: 2, y: 2 },
            { type: 'Cone_1', x: 5, y: 2 },
            // Bottom apex
            { type: 'Cone_1', x: 2, y: 5 },
            { type: 'Cone_1', x: 5, y: 5 },

            // ── Pit garage (2x2 building in the center of infield) ─────
            { type: 'Bldg_1', x: 3, y: 3, w: 2, h: 2 },

            // ── Pit gas pump ───────────────────────────────────────────
            // Lane between the pit and the bottom straight
            { type: 'GasPump_1', x: 3, y: 5 },

            // ── Objective: complete a lap (after start line) ───────────
            // Placed just past the flag on the inside of the loop
            { type: 'objective', x: 5, y: 5 }
        ]
    };

    // ─────────────────────────────────────────────────────────────────────
    //  WALKER preset 2 — "Park Path"
    //  Un parque abierto con caminos entre árboles. Layout en L, sin
    //  muros que encierren todo — solo el marco exterior. Más gemas,
    //  2 NPCs, 2 objetivos para un reto mayor.
    // ─────────────────────────────────────────────────────────────────────
    const PARK_PATH = {
        id: 'walker-park-path',
        name: 'Park Path',
        mode: 'WALKER',
        emoji: '🌿',
        description: 'Parque con tres clearings conectados por senderos entre islas de árboles. Dos objetivos en esquinas opuestas obligan a explorar el mapa completo.',
        cells: [
            // ── Perímetro ─────────────────────────────────────────────────
            { type: 'wall', x: 0, y: 0 }, { type: 'wall', x: 1, y: 0 },
            { type: 'wall', x: 2, y: 0 }, { type: 'wall', x: 3, y: 0 },
            { type: 'wall', x: 4, y: 0 }, { type: 'wall', x: 5, y: 0 },
            { type: 'wall', x: 6, y: 0 }, { type: 'wall', x: 7, y: 0 },
            { type: 'wall', x: 0, y: 7 }, { type: 'wall', x: 1, y: 7 },
            { type: 'wall', x: 2, y: 7 }, { type: 'wall', x: 3, y: 7 },
            { type: 'wall', x: 4, y: 7 }, { type: 'wall', x: 5, y: 7 },
            { type: 'wall', x: 6, y: 7 }, { type: 'wall', x: 7, y: 7 },
            { type: 'wall', x: 0, y: 1, rot: 1 }, { type: 'wall', x: 0, y: 2, rot: 1 },
            { type: 'wall', x: 0, y: 3, rot: 1 }, { type: 'wall', x: 0, y: 4, rot: 1 },
            { type: 'wall', x: 0, y: 5, rot: 1 }, { type: 'wall', x: 0, y: 6, rot: 1 },
            { type: 'wall', x: 7, y: 1, rot: 1 }, { type: 'wall', x: 7, y: 2, rot: 1 },
            { type: 'wall', x: 7, y: 3, rot: 1 }, { type: 'wall', x: 7, y: 4, rot: 1 },
            { type: 'wall', x: 7, y: 5, rot: 1 }, { type: 'wall', x: 7, y: 6, rot: 1 },

            // ── Senderos pavimentados ──────────────────────────────────────
            // El parque tiene TRES zonas claras:
            //   NW Clearing (x=1-2, y=1-3)  — donde está el spawn
            //   Centro (x=3-4, y=3-5)       — sendero de cruce
            //   SE Clearing (x=5-6, y=4-6)  — zona de exploración
            // Las islas de árboles (celdas sin floor) actúan como barreras naturales.

            // NW clearing
            { type: 'floor', x: 1, y: 1 }, { type: 'floor', x: 2, y: 1 },
            { type: 'floor', x: 1, y: 2 }, { type: 'floor', x: 2, y: 2 },
            { type: 'floor', x: 1, y: 3 }, { type: 'floor', x: 2, y: 3 },

            // Sendero norte — atraviesa las islas de árbol hacia el NE
            { type: 'floor', x: 3, y: 1 }, { type: 'floor', x: 4, y: 1 },
            { type: 'floor', x: 5, y: 1 }, { type: 'floor', x: 6, y: 1 },

            // NE — zona del primer objetivo
            { type: 'floor', x: 5, y: 2 }, { type: 'floor', x: 6, y: 2 },
            { type: 'floor', x: 6, y: 3 },

            // Sendero diagonal (pasarela que cruza de NW a SE)
            { type: 'floor', x: 3, y: 3 },
            { type: 'floor', x: 3, y: 4 }, { type: 'floor', x: 4, y: 4 },
            { type: 'floor', x: 4, y: 5 },

            // Sendero sur — atraviesa hacia el SW
            { type: 'floor', x: 1, y: 4 }, { type: 'floor', x: 2, y: 4 },
            { type: 'floor', x: 1, y: 5 }, { type: 'floor', x: 2, y: 5 },
            { type: 'floor', x: 1, y: 6 }, { type: 'floor', x: 2, y: 6 },

            // SE clearing — zona del segundo objetivo
            { type: 'floor', x: 5, y: 4 }, { type: 'floor', x: 6, y: 4 },
            { type: 'floor', x: 5, y: 5 }, { type: 'floor', x: 6, y: 5 },
            { type: 'floor', x: 5, y: 6 }, { type: 'floor', x: 6, y: 6 },
            { type: 'floor', x: 3, y: 6 }, { type: 'floor', x: 4, y: 6 },

            // ── Spawn y dos objetivos en esquinas opuestas ─────────────────
            { type: 'spawn',     x: 1, y: 2 },   // NW clearing — punto de partida
            { type: 'objective', x: 6, y: 2 },   // NE — primer objetivo (más cercano)
            { type: 'objective', x: 5, y: 6 },   // SE — segundo objetivo (requiere cruzar)

            // ── Coleccionables — marcan el sendero y premian la exploración ──
            { type: 'collectible', x: 2, y: 1 },   // NW clearing
            { type: 'collectible', x: 4, y: 1 },   // sendero norte (atrae hacia el NE)
            { type: 'collectible', x: 6, y: 3 },   // cerca del primer objetivo
            { type: 'collectible', x: 3, y: 4 },   // nodo de cruce central
            { type: 'collectible', x: 1, y: 5 },   // sendero SW
            { type: 'collectible', x: 6, y: 5 },   // SE clearing

            // ── NPCs ───────────────────────────────────────────────────────
            { type: 'npc', x: 2, y: 3 },   // en el NW clearing — guía inicial
            { type: 'npc', x: 4, y: 5 },   // nodo central — orienta hacia el SE

            // ── Vegetación — define la identidad de cada zona ─────────────
            // NW clearing: frondoso (pinos)
            { type: 'Pine_1',    x: 1, y: 1 },
            { type: 'Bush_1',    x: 2, y: 2 },
            // Islas de árboles (barrera visual natural entre clearings)
            { type: 'Pine_1',    x: 3, y: 2 },
            { type: 'Pine_1',    x: 4, y: 2 },
            { type: 'Palm_1',    x: 5, y: 3 },
            { type: 'Rock_1',    x: 4, y: 3 },
            { type: 'Pine_1',    x: 2, y: 6 },
            { type: 'Pine_1',    x: 3, y: 5 },
            // NE (objetivo 1): palmeras tropicales — identidad diferente al NW
            { type: 'Palm_1',    x: 5, y: 1 },
            { type: 'Flower_1',  x: 6, y: 1 },
            // SE (objetivo 2): jardín cálido
            { type: 'Palm_1',    x: 6, y: 6 },
            { type: 'Flower_1',  x: 4, y: 6 },
            { type: 'Mushroom_1',x: 3, y: 6 },
            // Farolas en los puntos de decisión — guían sin texto
            { type: 'StreetLamp_1', x: 1, y: 3 },
            { type: 'Lantern_1',    x: 5, y: 4 }
        ]
    };

    // ─────────────────────────────────────────────────────────────────────
    //  WALKER preset 3 — "Rooftop"
    //  Terraza urbana elevada. Plataformas conectadas por pasillos
    //  estrechos — diseñado para que se sienta distinto al nivel de calle.
    // ─────────────────────────────────────────────────────────────────────
    const ROOFTOP = {
        id: 'walker-rooftop',
        name: 'Rooftop',
        mode: 'WALKER',
        emoji: '🏙️',
        description: 'Dos terrazas separadas por un vacío central. El jugador debe cruzar el puente estrecho (fila central) para alcanzar el objetivo en la plataforma opuesta.',
        cells: [
            // ── Perímetro — barrera de borde de azotea ────────────────────
            { type: 'wall', x: 0, y: 0 }, { type: 'wall', x: 1, y: 0 },
            { type: 'wall', x: 2, y: 0 }, { type: 'wall', x: 3, y: 0 },
            { type: 'wall', x: 4, y: 0 }, { type: 'wall', x: 5, y: 0 },
            { type: 'wall', x: 6, y: 0 }, { type: 'wall', x: 7, y: 0 },
            { type: 'wall', x: 0, y: 7 }, { type: 'wall', x: 1, y: 7 },
            { type: 'wall', x: 2, y: 7 }, { type: 'wall', x: 3, y: 7 },
            { type: 'wall', x: 4, y: 7 }, { type: 'wall', x: 5, y: 7 },
            { type: 'wall', x: 6, y: 7 }, { type: 'wall', x: 7, y: 7 },
            { type: 'wall', x: 0, y: 1, rot: 1 }, { type: 'wall', x: 0, y: 2, rot: 1 },
            { type: 'wall', x: 0, y: 3, rot: 1 }, { type: 'wall', x: 0, y: 4, rot: 1 },
            { type: 'wall', x: 0, y: 5, rot: 1 }, { type: 'wall', x: 0, y: 6, rot: 1 },
            { type: 'wall', x: 7, y: 1, rot: 1 }, { type: 'wall', x: 7, y: 2, rot: 1 },
            { type: 'wall', x: 7, y: 3, rot: 1 }, { type: 'wall', x: 7, y: 4, rot: 1 },
            { type: 'wall', x: 7, y: 5, rot: 1 }, { type: 'wall', x: 7, y: 6, rot: 1 },

            // ── Terraza Oeste (x=1-2, filas 1-6) ──────────────────────────
            // Plataforma de inicio — amplia, con zona de lounge y vistas
            { type: 'floor', x: 1, y: 1 }, { type: 'floor', x: 2, y: 1 },
            { type: 'floor', x: 1, y: 2 }, { type: 'floor', x: 2, y: 2 },
            { type: 'floor', x: 1, y: 3 }, { type: 'floor', x: 2, y: 3 },
            { type: 'floor', x: 1, y: 4 }, { type: 'floor', x: 2, y: 4 },
            { type: 'floor', x: 1, y: 5 }, { type: 'floor', x: 2, y: 5 },
            { type: 'floor', x: 1, y: 6 }, { type: 'floor', x: 2, y: 6 },

            // ── Puente — fila 3 (nivel medio) ─────────────────────────────
            // Pasaje estrecho de 2 celdas que cruza el vacío.
            // La tensión del cruce + ver el objetivo al otro lado = lectura clara.
            { type: 'floor', x: 3, y: 3 }, { type: 'floor', x: 4, y: 3 },

            // ── Terraza Este (x=5-6, filas 1-6) ───────────────────────────
            // Plataforma de destino — más íntima, con el objetivo
            { type: 'floor', x: 5, y: 1 }, { type: 'floor', x: 6, y: 1 },
            { type: 'floor', x: 5, y: 2 }, { type: 'floor', x: 6, y: 2 },
            { type: 'floor', x: 5, y: 3 }, { type: 'floor', x: 6, y: 3 },
            { type: 'floor', x: 5, y: 4 }, { type: 'floor', x: 6, y: 4 },
            { type: 'floor', x: 5, y: 5 }, { type: 'floor', x: 6, y: 5 },
            { type: 'floor', x: 5, y: 6 }, { type: 'floor', x: 6, y: 6 },

            // ── Spawn y objetivo en extremos opuestos de las plataformas ──
            // El vacío entre ellos hace el reto visualmente inmediato.
            { type: 'spawn',     x: 1, y: 4 },   // centro de la terraza oeste
            { type: 'objective', x: 6, y: 4 },   // centro de la terraza este

            // ── Coleccionables — dos en cada terraza + uno en el puente ───
            { type: 'collectible', x: 1, y: 1 },   // rincón NO de la terraza oeste
            { type: 'collectible', x: 2, y: 6 },   // rincón SO de la terraza oeste
            { type: 'collectible', x: 3, y: 3 },   // inicio del puente (tienta a cruzar)
            { type: 'collectible', x: 5, y: 1 },   // rincón NE de la terraza este
            { type: 'collectible', x: 6, y: 6 },   // rincón SE de la terraza este

            // ── NPCs ───────────────────────────────────────────────────────
            { type: 'npc', x: 2, y: 2 },   // terraza oeste — da contexto narrativo
            { type: 'npc', x: 5, y: 5 },   // terraza este — espera al jugador

            // ── Props terraza oeste — ambiente lounge ──────────────────────
            { type: 'Bench_1',      x: 1, y: 2 },
            { type: 'Bench_1',      x: 2, y: 5 },
            { type: 'StreetLamp_1', x: 2, y: 3 },   // ilumina la entrada al puente
            { type: 'Lantern_1',    x: 1, y: 6 },
            { type: 'Sign_1',       x: 2, y: 1 },   // referencia visual (letrero)

            // ── Props puente — props mínimos para no bloquear el paso ──────
            { type: 'Lantern_1', x: 4, y: 3 },   // luz al final del puente → meta

            // ── Props terraza este — ambiente de destino ───────────────────
            { type: 'StreetLamp_1', x: 5, y: 3 },   // guía desde el puente
            { type: 'TrashCan_1',   x: 5, y: 6 },
            { type: 'Bench_1',      x: 6, y: 2 },
            { type: 'GasPump_1',    x: 6, y: 5 }
        ]
    };

    // ─────────────────────────────────────────────────────────────────────
    //  DRIFT preset 2 — "City Sprint"
    //  Circuito en S urbano — más estrecho y técnico que el óvalo.
    //  Requiere dominar el derrape en las curvas cerradas.
    // ─────────────────────────────────────────────────────────────────────
    const CITY_SPRINT = {
        id: 'drift-city-sprint',
        name: 'City Sprint',
        mode: 'DRIFT',
        emoji: '🌆',
        description: 'Circuito urbano en S con curvas cerradas. Más técnico.',
        cells: [
            // Perímetro completo
            { type: 'wall', x: 0, y: 0 }, { type: 'wall', x: 1, y: 0 },
            { type: 'wall', x: 2, y: 0 }, { type: 'wall', x: 3, y: 0 },
            { type: 'wall', x: 4, y: 0 }, { type: 'wall', x: 5, y: 0 },
            { type: 'wall', x: 6, y: 0 }, { type: 'wall', x: 7, y: 0 },
            { type: 'wall', x: 0, y: 7 }, { type: 'wall', x: 1, y: 7 },
            { type: 'wall', x: 2, y: 7 }, { type: 'wall', x: 3, y: 7 },
            { type: 'wall', x: 4, y: 7 }, { type: 'wall', x: 5, y: 7 },
            { type: 'wall', x: 6, y: 7 }, { type: 'wall', x: 7, y: 7 },
            { type: 'wall', x: 0, y: 1, rot: 1 }, { type: 'wall', x: 0, y: 2, rot: 1 },
            { type: 'wall', x: 0, y: 3, rot: 1 }, { type: 'wall', x: 0, y: 4, rot: 1 },
            { type: 'wall', x: 0, y: 5, rot: 1 }, { type: 'wall', x: 0, y: 6, rot: 1 },
            { type: 'wall', x: 7, y: 1, rot: 1 }, { type: 'wall', x: 7, y: 2, rot: 1 },
            { type: 'wall', x: 7, y: 3, rot: 1 }, { type: 'wall', x: 7, y: 4, rot: 1 },
            { type: 'wall', x: 7, y: 5, rot: 1 }, { type: 'wall', x: 7, y: 6, rot: 1 },

            // Divisores internos que forman el S (corren N-S → rot:1)
            { type: 'wall', x: 4, y: 1, rot: 1 }, { type: 'wall', x: 4, y: 2, rot: 1 },
            { type: 'wall', x: 4, y: 3, rot: 1 },
            { type: 'wall', x: 3, y: 4, rot: 1 }, { type: 'wall', x: 3, y: 5, rot: 1 },
            { type: 'wall', x: 3, y: 6, rot: 1 },

            // Track — mitad superior del S (lado izquierdo)
            { type: 'floor', x: 1, y: 1 }, { type: 'floor', x: 2, y: 1 }, { type: 'floor', x: 3, y: 1 },
            { type: 'floor', x: 1, y: 2 }, { type: 'floor', x: 2, y: 2 }, { type: 'floor', x: 3, y: 2 },
            { type: 'floor', x: 1, y: 3 }, { type: 'floor', x: 2, y: 3 }, { type: 'floor', x: 3, y: 3 },

            // Cruce del S (zona central)
            { type: 'floor', x: 1, y: 4 }, { type: 'floor', x: 2, y: 4 },
            { type: 'floor', x: 5, y: 3 }, { type: 'floor', x: 6, y: 3 },
            { type: 'floor', x: 4, y: 4 }, { type: 'floor', x: 5, y: 4 },

            // Track — mitad inferior del S (lado derecho)
            { type: 'floor', x: 4, y: 5 }, { type: 'floor', x: 5, y: 5 }, { type: 'floor', x: 6, y: 5 },
            { type: 'floor', x: 4, y: 6 }, { type: 'floor', x: 5, y: 6 }, { type: 'floor', x: 6, y: 6 },

            // Spawn al inicio del S, objetivo al final
            { type: 'spawn',     x: 2, y: 2 },
            { type: 'objective', x: 5, y: 6 },

            // Conos en las curvas
            { type: 'Cone_1', x: 3, y: 1 },
            { type: 'Cone_1', x: 1, y: 3 },
            { type: 'Flag_1', x: 6, y: 4 }
        ]
    };

    // ─────────────────────────────────────────────────────────────────────
    //  WALKER preset 4 — "Laberinto"
    //  Dos barreras horizontales (E-O) con salidas en lados opuestos trazan
    //  un recorrido en Z que obliga al jugador a cruzar el mapa en diagonal.
    //
    //  Flujo:
    //    Zona norte (y=1-2, libre) → barrera 1 (y=3, gap en x=5-6)
    //    → zona media (y=4, franja completa) → barrera 2 (y=5, gap en x=1-2)
    //    → zona sur (y=6) → objetivo en esquina SE
    // ─────────────────────────────────────────────────────────────────────
    const LABERINTO = {
        id: 'walker-laberinto',
        name: 'Laberinto',
        mode: 'WALKER',
        emoji: '🌀',
        description: 'Dos barreras horizontales con salidas en lados opuestos fuerzan un recorrido en Z. El jugador debe zigzaguear de norte a sur.',
        cells: [
            // ── Perímetro ─────────────────────────────────────────────────
            { type: 'wall', x: 0, y: 0 }, { type: 'wall', x: 1, y: 0 },
            { type: 'wall', x: 2, y: 0 }, { type: 'wall', x: 3, y: 0 },
            { type: 'wall', x: 4, y: 0 }, { type: 'wall', x: 5, y: 0 },
            { type: 'wall', x: 6, y: 0 }, { type: 'wall', x: 7, y: 0 },
            { type: 'wall', x: 0, y: 7 }, { type: 'wall', x: 1, y: 7 },
            { type: 'wall', x: 2, y: 7 }, { type: 'wall', x: 3, y: 7 },
            { type: 'wall', x: 4, y: 7 }, { type: 'wall', x: 5, y: 7 },
            { type: 'wall', x: 6, y: 7 }, { type: 'wall', x: 7, y: 7 },
            { type: 'wall', x: 0, y: 1, rot: 1 }, { type: 'wall', x: 0, y: 2, rot: 1 },
            { type: 'wall', x: 0, y: 3, rot: 1 }, { type: 'wall', x: 0, y: 4, rot: 1 },
            { type: 'wall', x: 0, y: 5, rot: 1 }, { type: 'wall', x: 0, y: 6, rot: 1 },
            { type: 'wall', x: 7, y: 1, rot: 1 }, { type: 'wall', x: 7, y: 2, rot: 1 },
            { type: 'wall', x: 7, y: 3, rot: 1 }, { type: 'wall', x: 7, y: 4, rot: 1 },
            { type: 'wall', x: 7, y: 5, rot: 1 }, { type: 'wall', x: 7, y: 6, rot: 1 },

            // ── Barrera 1 — y=3, bloquea x=1-4 (paso: x=5-6) ─────────────
            { type: 'wall', x: 1, y: 3 }, { type: 'wall', x: 2, y: 3 },
            { type: 'wall', x: 3, y: 3 }, { type: 'wall', x: 4, y: 3 },

            // ── Barrera 2 — y=5, bloquea x=3-6 (paso: x=1-2) ─────────────
            { type: 'wall', x: 3, y: 5 }, { type: 'wall', x: 4, y: 5 },
            { type: 'wall', x: 5, y: 5 }, { type: 'wall', x: 6, y: 5 },

            // ── Piso — zona norte (y=1-2, libre exploración) ───────────────
            { type: 'floor', x: 1, y: 1 }, { type: 'floor', x: 2, y: 1 },
            { type: 'floor', x: 3, y: 1 }, { type: 'floor', x: 4, y: 1 },
            { type: 'floor', x: 5, y: 1 }, { type: 'floor', x: 6, y: 1 },
            { type: 'floor', x: 1, y: 2 }, { type: 'floor', x: 2, y: 2 },
            { type: 'floor', x: 3, y: 2 }, { type: 'floor', x: 4, y: 2 },
            { type: 'floor', x: 5, y: 2 }, { type: 'floor', x: 6, y: 2 },

            // ── Piso — paso barrera 1 (gap en x=5-6 de y=3) ───────────────
            { type: 'floor', x: 5, y: 3 }, { type: 'floor', x: 6, y: 3 },

            // ── Piso — zona media (y=4, franja completa — conecta ambas barreras)
            { type: 'floor', x: 1, y: 4 }, { type: 'floor', x: 2, y: 4 },
            { type: 'floor', x: 3, y: 4 }, { type: 'floor', x: 4, y: 4 },
            { type: 'floor', x: 5, y: 4 }, { type: 'floor', x: 6, y: 4 },

            // ── Piso — paso barrera 2 (gap en x=1-2 de y=5) ───────────────
            { type: 'floor', x: 1, y: 5 }, { type: 'floor', x: 2, y: 5 },

            // ── Piso — zona sur (y=6) ──────────────────────────────────────
            { type: 'floor', x: 1, y: 6 }, { type: 'floor', x: 2, y: 6 },
            { type: 'floor', x: 3, y: 6 }, { type: 'floor', x: 4, y: 6 },
            { type: 'floor', x: 5, y: 6 }, { type: 'floor', x: 6, y: 6 },

            // ── Spawn (NO) y objetivo (SE) en extremos del zigzag ─────────
            { type: 'spawn',     x: 1, y: 1 },
            { type: 'objective', x: 6, y: 6 },

            // ── Coleccionables en dead-ends — recompensan explorar ─────────
            { type: 'collectible', x: 1, y: 2 },   // NO dead-end
            { type: 'collectible', x: 6, y: 2 },   // NE dead-end
            { type: 'collectible', x: 3, y: 4 },   // zona media
            { type: 'collectible', x: 1, y: 6 },   // SO dead-end
            { type: 'collectible', x: 5, y: 6 },   // cerca del objetivo

            // ── NPCs en nodos de decisión ──────────────────────────────────
            { type: 'npc', x: 4, y: 2 },   // norte: apunta visualmente hacia el gap
            { type: 'npc', x: 2, y: 4 },   // medio: apunta hacia el segundo gap

            // ── Props ──────────────────────────────────────────────────────
            { type: 'Pine_1',       x: 2, y: 1 },
            { type: 'Sign_1',       x: 6, y: 1 },           // letrero orientativo NE
            { type: 'Bench_1',      x: 1, y: 2 },
            { type: 'StreetLamp_1', x: 5, y: 2 },           // guía hacia el gap
            { type: 'Lantern_1',    x: 6, y: 3 },           // ilumina el paso 1
            { type: 'TrashCan_1',   x: 4, y: 4 },
            { type: 'Lantern_1',    x: 2, y: 5 },           // ilumina el paso 2
            { type: 'GasPump_1',    x: 3, y: 6 }
        ]
    };

    // ─────────────────────────────────────────────────────────────────────
    //  WALKER preset 5 — "Dos Mundos"
    //  Una pared central divide el mapa en dos plazas de carácter distinto.
    //  El umbral de paso está en el flanco ESTE de la pared — el jugador
    //  debe explorar la plaza norte antes de descubrir la transición.
    //
    //  Spatial flow:
    //    Plaza Norte (y=1-2, verde/frondosa)  — spawn al NO
    //    Pared divisora (y=3) con umbral en x=5-6 (desplazado)
    //    Plaza Sur (y=4-6, más urbana/diferente)  — objetivo en centro-SO
    // ─────────────────────────────────────────────────────────────────────
    const DOS_MUNDOS = {
        id: 'walker-dos-mundos',
        name: 'Dos Mundos',
        mode: 'WALKER',
        emoji: '🚪',
        description: 'Una pared central divide el espacio en dos plazas con identidades distintas. El umbral está desplazado al este — hay que buscarlo.',
        cells: [
            // ── Perímetro ─────────────────────────────────────────────────
            { type: 'wall', x: 0, y: 0 }, { type: 'wall', x: 1, y: 0 },
            { type: 'wall', x: 2, y: 0 }, { type: 'wall', x: 3, y: 0 },
            { type: 'wall', x: 4, y: 0 }, { type: 'wall', x: 5, y: 0 },
            { type: 'wall', x: 6, y: 0 }, { type: 'wall', x: 7, y: 0 },
            { type: 'wall', x: 0, y: 7 }, { type: 'wall', x: 1, y: 7 },
            { type: 'wall', x: 2, y: 7 }, { type: 'wall', x: 3, y: 7 },
            { type: 'wall', x: 4, y: 7 }, { type: 'wall', x: 5, y: 7 },
            { type: 'wall', x: 6, y: 7 }, { type: 'wall', x: 7, y: 7 },
            { type: 'wall', x: 0, y: 1, rot: 1 }, { type: 'wall', x: 0, y: 2, rot: 1 },
            { type: 'wall', x: 0, y: 3, rot: 1 }, { type: 'wall', x: 0, y: 4, rot: 1 },
            { type: 'wall', x: 0, y: 5, rot: 1 }, { type: 'wall', x: 0, y: 6, rot: 1 },
            { type: 'wall', x: 7, y: 1, rot: 1 }, { type: 'wall', x: 7, y: 2, rot: 1 },
            { type: 'wall', x: 7, y: 3, rot: 1 }, { type: 'wall', x: 7, y: 4, rot: 1 },
            { type: 'wall', x: 7, y: 5, rot: 1 }, { type: 'wall', x: 7, y: 6, rot: 1 },

            // ── Pared divisora — y=3, bloquea x=1-4; umbral en x=5-6 ─────
            // El umbral está DESPLAZADO al este: el jugador no lo ve desde
            // el spawn (NO). Debe recorrer la plaza norte para encontrarlo.
            { type: 'wall', x: 1, y: 3 }, { type: 'wall', x: 2, y: 3 },
            { type: 'wall', x: 3, y: 3 }, { type: 'wall', x: 4, y: 3 },
            // x=5 y x=6 son el umbral — solo floor, no wall

            // ── Piso — Plaza Norte (y=1-2) ────────────────────────────────
            { type: 'floor', x: 1, y: 1 }, { type: 'floor', x: 2, y: 1 },
            { type: 'floor', x: 3, y: 1 }, { type: 'floor', x: 4, y: 1 },
            { type: 'floor', x: 5, y: 1 }, { type: 'floor', x: 6, y: 1 },
            { type: 'floor', x: 1, y: 2 }, { type: 'floor', x: 2, y: 2 },
            { type: 'floor', x: 3, y: 2 }, { type: 'floor', x: 4, y: 2 },
            { type: 'floor', x: 5, y: 2 }, { type: 'floor', x: 6, y: 2 },
            // Umbral
            { type: 'floor', x: 5, y: 3 }, { type: 'floor', x: 6, y: 3 },

            // ── Piso — Plaza Sur (y=4-6) ──────────────────────────────────
            { type: 'floor', x: 1, y: 4 }, { type: 'floor', x: 2, y: 4 },
            { type: 'floor', x: 3, y: 4 }, { type: 'floor', x: 4, y: 4 },
            { type: 'floor', x: 5, y: 4 }, { type: 'floor', x: 6, y: 4 },
            { type: 'floor', x: 1, y: 5 }, { type: 'floor', x: 2, y: 5 },
            { type: 'floor', x: 3, y: 5 }, { type: 'floor', x: 4, y: 5 },
            { type: 'floor', x: 5, y: 5 }, { type: 'floor', x: 6, y: 5 },
            { type: 'floor', x: 1, y: 6 }, { type: 'floor', x: 2, y: 6 },
            { type: 'floor', x: 3, y: 6 }, { type: 'floor', x: 4, y: 6 },
            { type: 'floor', x: 5, y: 6 }, { type: 'floor', x: 6, y: 6 },

            // ── Spawn (NO de plaza norte) y objetivo (centro-SO de plaza sur)
            { type: 'spawn',     x: 1, y: 1 },
            { type: 'objective', x: 3, y: 6 },

            // ── Coleccionables: 2 norte + 1 en umbral + 2 sur ─────────────
            { type: 'collectible', x: 3, y: 1 },   // norte, atrae a explorar
            { type: 'collectible', x: 6, y: 2 },   // norte, cerca del umbral
            { type: 'collectible', x: 6, y: 3 },   // en el umbral
            { type: 'collectible', x: 1, y: 5 },   // sur, dead-end oeste
            { type: 'collectible', x: 5, y: 6 },   // sur, cerca del objetivo

            // ── NPCs ───────────────────────────────────────────────────────
            { type: 'npc', x: 3, y: 2 },   // plaza norte
            { type: 'npc', x: 2, y: 5 },   // plaza sur

            // ── Props Plaza Norte — carácter frondoso/verde ────────────────
            { type: 'Pine_1',       x: 2, y: 1 },
            { type: 'Palm_1',       x: 5, y: 1 },
            { type: 'Bench_1',      x: 1, y: 2 },
            { type: 'Flower_1',     x: 4, y: 1 },
            { type: 'StreetLamp_1', x: 5, y: 2 },   // señaliza el umbral

            // ── Props umbral — transición ──────────────────────────────────
            { type: 'Lantern_1',    x: 5, y: 3 },

            // ── Props Plaza Sur — más urbana ───────────────────────────────
            { type: 'Sign_1',       x: 4, y: 4 },
            { type: 'TrashCan_1',   x: 6, y: 4 },
            { type: 'Bench_1',      x: 6, y: 5 },
            { type: 'GasPump_1',    x: 1, y: 4 },
            { type: 'StreetLamp_1', x: 4, y: 6 }
        ]
    };

    const MapPresets = {
        SUNSET_PLAZA,
        PARK_PATH,
        ROOFTOP,
        LABERINTO,
        DOS_MUNDOS,
        NEON_SPEEDWAY,
        CITY_SPRINT,

        getAll() {
            return [SUNSET_PLAZA, PARK_PATH, ROOFTOP, LABERINTO, DOS_MUNDOS, NEON_SPEEDWAY, CITY_SPRINT];
        },

        getByMode(mode) {
            return this.getAll().filter(p => p.mode === mode);
        },

        getById(id) {
            return this.getAll().find(p => p.id === id) || null;
        }
    };

    if (typeof window !== 'undefined') {
        window.MapPresets = MapPresets;
    }
})();
