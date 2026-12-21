# ProceduralEngine — Vision

> **A 3D world-builder for the browser, built on p5.js, that scales from a 60-second sketch to a multi-hour interactive experience — without ever leaving the editor.**

---

## What this is

ProceduralEngine is a **browser-native, p5.js-rooted 3D engine** designed around five integrated studios that author *one shared scene model*:

| Studio | What you do | Output |
|---|---|---|
| **MODELS** | Build assets from primitives & procedural prefabs | A registry of reusable 3D models |
| **MOVES**  | Author animation clips on a rigged skeleton          | Reusable motion clips |
| **MAPS**   | Paint 2D grids that become 3D worlds with collision  | Playable level data |
| **CUSTOMS**| Tune procedural variation (DNA) & global style       | Per-asset variant ranges |
| **PLAY**   | Run the experience in WALKER or DRIFT context        | The actual game loop |

Every studio writes into the same data spine (`AssetRegistry`, `MapService`, `Contracts`). That spine is the engine.

---

## Why this exists

Most 3D web engines force a choice:

- **Big engines** (Three.js, Babylon, PlayCanvas) — powerful but heavy. You're a programmer first, creator second.
- **Sketch tools** (p5.js, Processing) — instant creativity but you build the whole stack each time.
- **Game makers** (Unity Web, Godot) — full-featured but you leave the browser, the workflow, the language.

ProceduralEngine occupies the gap: **the creative-coding ergonomics of p5.js, the structure of a real engine, the immediacy of a notebook**. You can:

- Open `index.html` and walk around in 10 seconds
- Build a tree from primitives in the inspector in 2 minutes
- Paint a playable level grid in 5 minutes
- Add a new game context with one class extension

…all in vanilla JavaScript, all in the browser, all without a build step.

---

## Audiences (in order of priority)

1. **Creative coders** — people who already love p5.js and want to think in 3D worlds
2. **Game devs prototyping fast** — needs a sandbox that feels like an engine without the install
3. **Technical artists** — wants procedural variation, DNA systems, parameter spaces
4. **OSS contributors** — wants a codebase that's small enough to *read* in an afternoon
5. **Educators** — wants something students can fork and ship

What we are *not* optimizing for: AAA production pipelines, photorealism, large studio teams.

---

## Pillars

These are the non-negotiables. Every PR is judged against them.

### 1. 🎨 Creative ergonomics first
A new asset takes minutes, not hours. A new world takes one session, not one weekend. We measure success in *outputs per input* (the product rule).

### 2. 🧱 Composable, not monolithic
Studios share data, never each other's internals. New game modes, asset sources, and clips plug in via registries — no editing five files to add a feature.

### 3. 💻 Read it in an afternoon
The engine is small on purpose. If a file passes 800 lines, it's a smell. If a module's job can't be summarized in one sentence, it's two modules.

### 4. 🌐 Browser-native, no build step
Open the HTML, see the engine. Vanilla JS, p5.js as the only runtime dependency. The codebase that ships is the codebase you read.

### 5. 🌀 Procedural as a first-class verb
DNA, seed-based variation, parameter spaces, generative geometry — these are not features bolted on, they are how the engine *thinks*. Every asset can have a variation range; every world can be reseeded.

### 6. 📱 Mobile-first interaction
If it doesn't work on a phone, it doesn't ship. Touch beats hover; thumb-reachable targets beat dense toolbars.

### 7. ⚡ Honest performance
We publish frame-time budgets per studio. We measure them. We don't ship regressions.

---

## What "done" looks like for the v1 release

A first-time visitor can:

- Land on the public demo URL → understand what this is in 10 seconds
- Walk through the urban map with the keyboard in 30 seconds
- Open MODELS, drag a primitive, see it in PLAY immediately in 2 minutes
- Read VISION.md + ARCHITECTURE.md and feel oriented in 10 minutes
- Read ONE module's source and want to contribute

A returning creator can:

- Build a 10-asset library + a playable map in one sitting
- Switch between WALKER and DRIFT contexts with the same assets
- Tune asset DNA ranges in CUSTOMS and see crowds of variant instances

A contributor can:

- Add a new procedural prefab in ~50 lines (see `Modeller.generatePine` as canon)
- Add a new game mode by extending `Game` and registering it
- Add a new asset format by implementing a `AssetSource` interface

---

## The identity, in one sentence

> **A small, opinionated, p5.js-native 3D engine for people who'd rather sketch than configure.**

If a future feature pulls us toward "configurable for every use case" or "big enough to need a build step," it's the wrong feature.

---

*See also: [`ARCHITECTURE.md`](./ARCHITECTURE.md) for the technical map of how the pieces fit.*
