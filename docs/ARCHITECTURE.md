# ProceduralEngine — Architecture

> A map of the moving parts. Read this once and you can navigate the codebase.

---

## 30-second model

```
┌─────────────────────────────────────────────────────────────┐
│                       p5.js (WEBGL)                          │  ← runtime
└─────────────────────────────────────────────────────────────┘
                              ▲
┌─────────────────────────────────────────────────────────────┐
│  CORE        Game · Camera · Input · Storage · DataModel    │  ← engine kernel
│              Contracts · AssetRegistry · MapService         │
└─────────────────────────────────────────────────────────────┘
                              ▲
┌─────────────────────────────────────────────────────────────┐
│  GRAPHICS    SceneRenderer (recursive draw + DNA variation) │
│              Shapes (rounded, turned, extruded solids)      │
│  PHYSICS     PhysicsEngine (AABB resolve, height query)     │
│  ANIMATION   AnimationController + Clip[] (Idle/Walk/Run…)  │
└─────────────────────────────────────────────────────────────┘
                              ▲
┌─────────────────────────────────────────────────────────────┐
│  GAMES       WalkerGame  ·  DriftGame      (modes)           │
│  ENTITIES    Character (Biped)  ·  Car                       │
└─────────────────────────────────────────────────────────────┘
                              ▲
┌─────────────────────────────────────────────────────────────┐
│  STUDIO      Modeller · MapEditor · GridEditor · Studio…    │  ← editors
│  TOOLS       Gizmo · Raycaster                              │
└─────────────────────────────────────────────────────────────┘
                              ▲
┌─────────────────────────────────────────────────────────────┐
│  UI          NavBar · GameShell · PlayPanels · InfoPanel     │  ← surfaces
│              ModellerOverlay (DOM panels)                   │
└─────────────────────────────────────────────────────────────┘
```

Six HTML entry points, each a thin shell that loads scripts in order:

- `index.html` — PLAY
- `scene_studio.html` — Scenes, the game of PLAY with a page of its own (`src/scenes/`: mannequins, starter scenes, video capture, the studio)
- `modelling_studio.html` — MODELS
- `animation_studio.html` — MOVES
- `map_studio.html` — MAPS
- `customization.html` — ME

What makes them feel like one place:

- `src/ui/Seam.js` keeps the last picture, the camera and the round when you change page, slides the controls out and the next ones in. Change page with `AGSeam.go(href)`.
- `src/graphics/Place.js` draws the Explorer map behind every studio, centred where your player stands.
- `src/ui/Feed.js` is the front page; `src/ui/Demos.js` plays each game by itself behind it.

A map is 8 × 8 plots, and a plot may hold 8 × 8 tiles of its own (`cell.sub`). `src/core/MapZones.js` has the real size of every model and the ready-made plots; `src/core/MyMaps.js` keeps the player's maps.

---

## Module pattern

Every source file follows the same shape:

```js
// src/path/Thing.js
class Thing {
  constructor() { /* … */ }
  doStuff() { /* … */ }
}
if (typeof window !== 'undefined') window.Thing = Thing;
```

No ES modules. No build step. Scripts are pulled in `<script>` order. The HTML *is* the dependency graph. This is intentional: a contributor can `cmd+click` any class name in DevTools and read its definition.

Trade-off: pollutes `window`. Mitigation: every name has a unique, namespaced shape (`MapPresets`, `SceneRenderer`, not `Editor` or `Map`).

---

## The data spine

Three contracts pass data between studios and runtime:

| Contract | Defined in | Producer | Consumer |
|---|---|---|---|
| **AssetDefinition** | `DataModel.createAssetDefinition` | Modeller | MapEditor, GridEditor palette, PLAY |
| **MapInstance**     | `DataModel.createMapInstance`     | GridEditor | WalkerGame.environment, DriftGame.environment |
| **StorageEnvelope** | `DataModel.createStorageEnvelope` | AssetRegistry, MapService | localStorage |

All cross-studio communication funnels through `AssetRegistry` (for models) and `MapService` (for maps). No studio reaches into another's internals.

Contracts are enforced at runtime by `AGContracts.assert*` calls. Failures log a clear error in dev; never crash production.

---

## The render path

1. `Game.draw()` calls `this.environment.draw()` plus the entity's `display()` / `draw()`.
2. The environment (or studio) hands an array of *prop objects* to `SceneRenderer.draw(list, selectionId)`.
3. `SceneRenderer._drawRecursive(list)`:
   - For each obj: `push() → translate/rotate/scale → fill/material → primitive draw → recurse into children → pop()`
   - DNA variation applied **per object** based on `metadata.dnaSeed` and `CONFIG.worldDNA` (unless `metadata.noDNA: true`)
4. Primitives are p5's: `box(50)`, `sphere(30)`, `cylinder(25,50)`, `plane(50,50)`, `ellipsoid(40,28,32)`, `torus(24,8)`.

### Lighting in PLAY (`src/graphics/WorldLight.js`)

`App.draw()` wraps the active game in `AGWorld.begin()` / `end()`. In between, lit geometry uses our shader instead of p5's: sun shadows, hemisphere ambient, tone mapping, and fog that blends into the sky.

- **Shadows cost no extra p5 work.** The frame's solids are recorded as they are drawn, then replayed with raw WebGL into a depth map that the next frame samples.
- **Games don't know about it.** They call `ambientLight()` / `directionalLight()`; the first directional light is the sun.
- **It degrades.** `adaptQuality()` in `sketch.js` lowers resolution, then shadows, then returns to p5 lighting. Without WebGL2 it never installs.
- Studios keep p5's plain lighting, which is easier to edit under.

**Scale is multiplicative on the base unit.** A `Cube` with `scale: {x: 2, y: 1, z: 2}` renders as `100×50×100` units. Everything in the engine respects this convention.

---

## Game contexts (WALKER vs DRIFT)

`StudioGame` is a wrapper that owns both a `WalkerGame` (Biped character + urban environment) and a `DriftGame` (Car + neon environment). One is active at a time via `setContext('WALKER' | 'DRIFT')`.

Studios use `StudioGame` so they can preview the active map in either context without rewiring. PLAY uses the raw game class for the active context.

The `antigravity-game-change` `CustomEvent` (fired by `NavBar`) is the cross-cutting signal for context switches.

---

## Procedural / DNA system

`SceneRenderer._resolveDNA(obj)` looks up:

- `CONFIG.worldDNA.enabled` — global on/off
- `obj.metadata.noDNA` — per-object opt-out (used by floors, walls, doors)
- `obj.metadata.dnaSeed` — deterministic seed; falls back to `obj.id` hash

Returns a small object with `{ scale, rotY, colorShift }` that the renderer applies on top of the authored transform. Same seed + same DNA config = same visual.

**Future direction** (see ME roadmap): per-asset `variantConfig` ranges instead of a single global DNA.

---

## Tests & releases

- `npm run smoke` — Playwright loads every surface and asserts no console errors.
- `npm run perf` — Headless benchmark, asserts FPS budget.
- `npm run release:check` — runs both.

The `docs/release/` folder has the playbook: `MOBILE_FIRST.md`, `RELEASE_CHECKLIST.md`, `CHANGELOG_TEMPLATE.md`.

---

## Where to add things

| You want to add… | Edit | Pattern to follow |
|---|---|---|
| A new procedural prefab | `src/studio/Modeller.js` → `generateThing()` | `generatePine` is the canonical example |
| A new map tile type | `src/studio/GridEditor.js` → `_buildAuthoringCatalog` + `syncToGame` switch | `interior_door` is the smallest example |
| A new game context | New folder under `src/games/` + extend `Game` + register in `StudioGame` | `neon_drift` is the smallest example |
| A new map preset | `src/core/MapPresets.js` — pure data | `walker-sunset-plaza` is the canonical example |
| A new animation clip | `src/animation/clips/*.js` → extend `AnimationClip` | `IdleClip` is the smallest example |

---

## Known sharp edges

- **p5 WEBGL Y axis** — `+Y` is DOWN. The camera's `phi` must be `> PI/2` to sit above the ground. Most bugs that look like "objects disappeared" are this.
- **Globals via window** — Tests must reset shared state between specs. See `smoke.mjs`.
- **Studio cross-loading** — A studio that loads a saved map will adopt the player position from that map. Reset `playerPosition` on studio init if you want a fresh frame (see `ModellingStudio.js`).
- **One thing per grid cell** — `GridEditor` cells hold *one* object. Decorative props share a cell with a floor only because `applyPreset` clears the floor before stamping.

---

## Glossary

- **Studio** — A surface for authoring (MODELS, MOVES, MAPS, ME).
- **Context** — A runtime game mode (WALKER, DRIFT).
- **Prop** — A renderable object: `{id, type, pos, rot, scale, color, children, metadata, collision}`.
- **Asset** — A reusable model in the registry: `{id, name, emoji, model, tags}`.
- **DNA** — Deterministic per-object variation (scale/rot/color jitter).
- **Preset** — A curated, hand-authored map in `MapPresets`.

---

*See also: [`VISION.md`](./VISION.md) for the why.*
