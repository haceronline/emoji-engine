// src/core/EmojiMapSpec.js
// GameSpec v1 — LLM-facing map authoring: an emoji grid compiles into the
// same preset shape MapPresetsPanel (MAPS) and MapSelector (PLAY) already
// consume, so a spec written by another LLM becomes a playable 3D map with
// zero extra plumbing.
//
// Spec format (tolerant, line-based — see docs/GAME_SPEC.md):
//
//   name: Bosque Encantado
//   mode: WALKER
//   legend:
//   🔥 = Torch_1
//   map:
//   🧱🧱🧱🧱🧱🧱🧱🧱
//   🧱🚩⬜🌲⬜💎🌀🧱
//   ...
//
// A bare emoji grid with no headers is also valid (all defaults).
//
// Compiler intelligence:
//   • Grapheme-safe parsing (emojis are multi-codepoint; VS16 is normalized).
//   • Auto-floor: walkable features (spawn/objective/gem/npc/door/props) also
//     emit a floor cell underneath — one glyph per cell can't express both.
//   • Auto wall orientation: a wall whose neighbors run vertically gets rot:1
//     (N-S facing), reproducing what we previously hand-authored per preset.
//
// Pure data — no DOM. Exposed as window.EmojiMapSpec and window.GameSpec.

(function () {
    'use strict';

    const GRID_LIMIT = 8;   // MapContracts.ROOT_GRID_SIZE (frozen)

    // ── Default legend ───────────────────────────────────────────────────
    // Gameplay tiles first (these win over same-emoji assets), then decor
    // assets using the exact emojis the engine's PrefabLibrary already uses.
    const DEFAULT_LEGEND = {
        // Void (nothing placed)
        '⬛': null, '▪': null, '.': null, '·': null, ' ': null,
        // Structure
        '🧱': 'wall',
        '⬜': 'floor', '🟦': 'floor', '🟩': 'grass', '🟫': 'wood', '🟨': 'sand', '⬛': 'road', '🌊': 'water',
        // Gameplay
        '🚩': 'spawn', '📍': 'spawn',
        '🌀': 'objective', '⭐': 'objective', '🏁': 'objective', '🎯': 'objective', '⎈': 'objective',
        '💎': 'collectible',
        '🧑': 'npc', '👮': 'npc', '🧍': 'npc', '🕵': 'npc',
        '🚪': 'interior_door',
        // Nature
        '🌳': 'Tree_1', '🌲': 'Pine_1', '🌴': 'Palm_1', '🪨': 'Rock_1',
        '🌿': 'Bush_1', '🌷': 'Flower_1', '🌸': 'Flower_1', '🍄': 'Mushroom_1',
        '🌵': 'Cactus_1', '🗿': 'Boulder_1',
        // Urban
        '🏢': 'Bldg_1', '🏠': 'House_1', '🏛': 'Temple_1', '⛲': 'Fountain_1',
        '💡': 'StreetLamp_1', '🪑': 'Bench_1',
        // Transit
        '🚦': 'TrafficLight_1', '⚠': 'Cone_1', '🚧': 'Barrier_1', '🪧': 'Sign_1',
        '🚏': 'BusStop_1', '⛽': 'GasPump_1', '🧯': 'Hydrant_1', '🚲': 'Bike_1',
        // Props / fun
        '🛢': 'Barrel_1', '🗑': 'TrashCan_1', '📦': 'Crate_1', '📐': 'Ramp_1',
        '🚕': 'Car_1', '🛋': 'Sofa_1', '🪴': 'Plant_1', '🥤': 'Vending_1', '📮': 'Mailbox_1', '🏪': 'Shop_1',
        '🏮': 'Lantern_1', '⛺': 'Tent_1', '🎈': 'Balloon_1', '🔥': 'Torch_1'
    };

    const GAMEPLAY_TYPES = new Set([
        'floor', 'grass', 'wood', 'sand', 'road', 'water', 'wall', 'spawn', 'objective', 'collectible', 'npc', 'interior_door'
    ]);

    // ── Grapheme helpers ─────────────────────────────────────────────────
    // Strip variation selectors / ZW space so 🗑️ (with VS16) and 🗑 match.
    function normGlyph(g) {
        return String(g).replace(/[︎️​]/g, '');
    }

    function splitGraphemes(line) {
        if (typeof Intl !== 'undefined' && Intl.Segmenter) {
            const seg = new Intl.Segmenter('es', { granularity: 'grapheme' });
            return Array.from(seg.segment(line), (s) => s.segment);
        }
        return Array.from(line);   // fallback: codepoints (ok for our legend)
    }

    // ── Parser ───────────────────────────────────────────────────────────
    // Returns { name, mode, autofloor, legend, rows, errors, warnings }.
    function parse(text) {
        const out = {
            name: 'GameSpec Map', mode: 'WALKER', autofloor: true,
            legend: Object.assign({}, DEFAULT_LEGEND),
            rows: [], errors: [], warnings: []
        };
        if (!text || !String(text).trim()) {
            out.errors.push('Nothing to build yet.');
            return out;
        }

        const lines = String(text).replace(/\r/g, '').split('\n');
        let section = 'head';   // head | legend | map

        for (const raw of lines) {
            const line = raw.trimEnd();
            const trimmed = line.trim();
            if (section !== 'map' && (trimmed === '' || trimmed.startsWith('#') || trimmed.startsWith('//'))) continue;

            // Section switches
            const lower = trimmed.toLowerCase();
            if (lower === 'legend:' || lower === 'leyenda:') { section = 'legend'; continue; }
            if (lower === 'map:' || lower === 'mapa:') { section = 'map'; continue; }

            if (section === 'map') {
                if (trimmed === '') { if (out.rows.length) break; else continue; }
                out.rows.push(trimmed);
                continue;
            }

            if (section === 'legend') {
                // "<emoji> = <type>"  (also accepts ":" as separator)
                const m = trimmed.match(/^(\S+)\s*[=:]\s*(\S+)/);
                if (m) {
                    out.legend[normGlyph(m[1])] = m[2] === 'null' || m[2] === 'void' ? null : m[2];
                } else {
                    out.warnings.push(`Legend line ignored: "${trimmed}"`);
                }
                continue;
            }

            // Header key: value
            const kv = trimmed.match(/^(\w+)\s*:\s*(.+)$/);
            if (kv) {
                const key = kv[1].toLowerCase(), val = kv[2].trim();
                if (key === 'name' || key === 'nombre') out.name = val;
                else if (key === 'mode' || key === 'modo') out.mode = val.toUpperCase();
                else if (key === 'autofloor') out.autofloor = !/^(off|false|no|0)$/i.test(val);
                // unknown headers are tolerated (authors may annotate freely)
                continue;
            }

            // A non key:value line before any section that LOOKS like a grid
            // row → treat the rest as a bare map (headerless spec).
            if (splitGraphemes(trimmed).some((g) => out.legend[normGlyph(g)] !== undefined)) {
                section = 'map';
                out.rows.push(trimmed);
            }
        }

        if (!out.rows.length) out.errors.push('No "map:" section with rows of emojis was found.');
        if (out.mode !== 'WALKER' && out.mode !== 'DRIFT') {
            out.warnings.push(`Mode "${out.mode}" has no maps; built as WALKER.`);
            out.mode = 'WALKER';
        }
        return out;
    }

    // ── Compiler ─────────────────────────────────────────────────────────
    // spec (from parse) → { preset, errors, warnings }
    // preset = { id, name, mode, emoji, description, cells } — the exact shape
    // MapPresetsPanel.applyPreset / MapSelector.applyPreset consume.
    function compile(spec) {
        const errors = [...spec.errors];
        const warnings = [...spec.warnings];
        const grid = [];   // grid[y][x] = resolved type or null

        spec.rows.forEach((row, y) => {
            if (y >= GRID_LIMIT) return;
            const glyphs = splitGraphemes(row).map(normGlyph).filter((g) => g !== '');
            if (glyphs.length > GRID_LIMIT) {
                warnings.push(`Row ${y + 1}: ${glyphs.length} cells, cut to ${GRID_LIMIT}.`);
            }
            const cols = [];
            glyphs.slice(0, GRID_LIMIT).forEach((g, x) => {
                if (Object.prototype.hasOwnProperty.call(spec.legend, g)) {
                    cols.push(spec.legend[g]);
                } else {
                    warnings.push(`(${x},${y}) "${g}" is not in the legend; left empty. Add it with "legend:".`);
                    cols.push(null);
                }
            });
            grid.push(cols);
        });
        if (spec.rows.length > GRID_LIMIT) {
            warnings.push(`${spec.rows.length} rows, cut to ${GRID_LIMIT}×${GRID_LIMIT}.`);
        }

        const isWall = (x, y) =>
            y >= 0 && y < grid.length && x >= 0 && grid[y] && grid[y][x] === 'wall';

        const cells = [];
        let spawns = 0, objectives = 0;

        grid.forEach((cols, y) => {
            cols.forEach((type, x) => {
                if (type === null || type === undefined) return;

                if (type === 'wall') {
                    // Auto-orientation: vertical runs face N-S (rot 1). Corners
                    // and horizontal runs stay rot 0 — mirrors the hand-tuned
                    // presets (lateral columns rot:1, top/bottom rows rot:0).
                    const vertical = isWall(x, y - 1) || isWall(x, y + 1);
                    const horizontal = isWall(x - 1, y) || isWall(x + 1, y);
                    const rot = (vertical && !horizontal) ? 1 : 0;
                    cells.push(rot ? { type: 'wall', x, y, rot } : { type: 'wall', x, y });
                    return;
                }

                if (['floor', 'grass', 'wood', 'sand', 'road', 'water'].includes(type)) { cells.push({ type, x, y }); return; }

                // Walkable feature or decor prop: lay floor underneath first
                // (one glyph per cell can't express "gem on floor").
                if (spec.autofloor) cells.push({ type: 'floor', x, y });
                cells.push({ type, x, y });

                if (type === 'spawn') spawns++;
                if (type === 'objective') objectives++;
            });
        });

        if (spawns === 0) warnings.push('No 🚩 start: add one to play.');
        if (objectives === 0) warnings.push('No 🌀/⭐ goal: the map cannot be won.');
        if (spawns > 1) warnings.push(`${spawns} starts: only the first is used.`);

        const preset = {
            id: 'spec-' + spec.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
            name: spec.name,
            mode: spec.mode,
            emoji: '📋',
            description: `${cells.length} cells, ${spawns} start, ${objectives} goal(s).`,
            cells
        };
        return { preset, errors, warnings };
    }

    // ── One-shot apply ───────────────────────────────────────────────────
    // Compiles a spec text and loads it into whichever surface is present:
    // MAPS studio grid (editable) or PLAY (playable). Returns a report.
    function apply(text) {
        const spec = parse(text);
        const { preset, errors, warnings } = compile(spec);
        if (errors.length) return { ok: false, errors, warnings, preset: null };

        let surface = null;
        if (typeof window !== 'undefined') {
            if (window.mapEditor && typeof window.mapEditor.applyPreset === 'function') {
                window.mapEditor.applyPreset(preset);
                surface = 'MAPS';
            } else if (window.__mapSelector && typeof window.__mapSelector.applyPreset === 'function') {
                window.__mapSelector.applyPreset(preset);
                surface = 'PLAY';
            }
        }
        if (!surface) {
            return { ok: false, errors: ['Ninguna superficie activa (abre PLAY o MAPS).'], warnings, preset };
        }
        return { ok: true, surface, cells: preset.cells.length, warnings, preset };
    }

    const api = { parse, compile, apply, DEFAULT_LEGEND, GRID_LIMIT };

    if (typeof window !== 'undefined') {
        window.EmojiMapSpec = api;
        window.GameSpec = api;   // ergonomic alias for LLM operators
    }
})();
