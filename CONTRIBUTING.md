# Contributing to ProceduralEngine

Thanks for being here. This document gets you from clone to merged PR.

> Before reading, please skim [`docs/VISION.md`](docs/VISION.md). It defines what the engine *is* and what it *will not become* — the criteria every PR is judged against.

---

## Quick start

```bash
git clone <this-repo>
cd 3dEngine
npm install
npm run dev          # serves on http://localhost:5500/
```

Open `index.html` and you're in. No build step, no bundler.

---

## How the project is organized

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the full map. The 30-second version:

- `src/core/` — engine kernel (Game, Camera, Input, contracts, registries)
- `src/graphics/` — rendering (SceneRenderer, OrbitCamera)
- `src/physics/` — collision and resolve
- `src/animation/` — clips and IK
- `src/games/` — game contexts (WalkerGame, DriftGame)
- `src/studio/` — authoring tools (Modeller, MapEditor, GridEditor)
- `src/tools/` — entry points for each HTML surface
- `src/ui/` — DOM panels and overlays
- `docs/` — vision, architecture, release playbook
- `dashboard/` — strategic state and initiative tracker

Five HTML files (`index.html`, `modelling_studio.html`, `animation_studio.html`, `map_studio.html`, `customization.html`) are the entry points. Each loads scripts in order and boots its surface.

---

## The non-negotiable pillars

Every PR is reviewed against these (from VISION.md):

1. 🎨 **Creative ergonomics first** — more outputs per input
2. 🧱 **Composable, not monolithic** — studios share data, never internals
3. 💻 **Read it in an afternoon** — file size budget is **~800 LOC**
4. 🌐 **Browser-native, no build step** — vanilla JS + p5.js, that's it
5. 🌀 **Procedural as first-class**
6. 📱 **Mobile-first**
7. ⚡ **Honest performance**

If your PR adds a build dependency or pushes a file past 800 LOC, expect a request to refactor or extract.

---

## Style conventions

### Modules
Every source file ends with:
```js
class Thing { /* … */ }
if (typeof window !== 'undefined') window.Thing = Thing;
```
No ES modules. No imports. Script tag order in the HTML is the dependency graph.

### Naming
- Classes: `PascalCase` and **globally unique** (no `Editor`, prefer `MapEditor`)
- Private methods: `_underscorePrefix`
- Constants in the engine: `SCREAMING_SNAKE_CASE`
- DOM IDs: `kebab-case`
- CSS classes: `kebab-case`, BEM-ish for components (`.module-card__head`)

### File size
- Aim for **< 500 LOC** per file
- **Warn at 800 LOC** — extract sub-modules
- Monoliths are smells (see Initiative I12)

### Comments
- Use comments to explain *why*, not *what*
- ASCII section headers help when files grow:
  ```js
  // ─────────────────────────────────────────────────────────────────
  //  SECTION NAME
  // ─────────────────────────────────────────────────────────────────
  ```
- JSDoc on public APIs in `src/core/` (in progress — see Initiative I11)

### p5.js conventions
- **`+Y` is DOWN** in p5 WEBGL. The camera's `phi` must be `> PI/2` to sit above the ground.
- Base primitives: `box(50)`, `sphere(30)`, `cylinder(25,50)`, `plane(50,50)`. **Scale is multiplicative on these base units.**
- Always `push()`/`pop()` around transformations.
- Use `metadata.noDNA: true` to opt an object out of procedural variation.

---

## Where to add things

| You want to add… | Edit | Canonical example |
|---|---|---|
| A new procedural prefab | `src/studio/Modeller.js` → `generateX()` | `generatePine` |
| A new map tile type | `src/studio/GridAuthoringCatalog.js` → `CATALOG` + `getEmoji` + `defaultCollisionType`; then `src/studio/GridTilePropFactory.js` → `build()` | `interior_door` |
| A new game context | new folder under `src/games/` + extend `Game` + wire in `StudioGame` | `neon_drift` |
| A new map preset | `src/core/MapPresets.js` — pure data | `SUNSET_PLAZA` |
| A new animation clip | `src/animation/clips/*.js` → extend `AnimationClip` | `IdleClip` |

---

## Running tests

```bash
npm run smoke         # Playwright loads every surface, asserts no console errors
npm run perf          # Headless benchmark, asserts FPS budget
npm run release:check # both
```

Tests must pass before requesting review. CI should run `release:check` on every PR (TBD — Initiative I02).

---

## PR process

1. **Discuss first for big changes.** Open an issue describing the problem before writing 500+ lines.
2. **Branch naming**: `feat/short-description`, `fix/short-description`, `docs/short-description`.
3. **Commit messages**: imperative ("Add X", "Fix Y"), under 70 chars on the first line, body if needed.
4. **PR description**: link the issue if any, summarize the change in 3–5 lines, include screenshots for UI changes.
5. **Self-review checklist** (in the PR template):
   - [ ] `npm run release:check` passes locally
   - [ ] No file exceeds 800 LOC
   - [ ] No new build dependencies
   - [ ] Tested on a phone if it's a UI change
   - [ ] VISION.md pillars not violated
6. **Be patient**: this is a small project; maintainers respond when they can.

---

## What we welcome

- New procedural prefabs (the more variety, the more inspiring the catalog)
- New map presets for WALKER or DRIFT contexts
- Bug fixes with a clear reproduction
- Documentation improvements (especially diagrams and tutorials)
- Performance work with before/after measurements
- Examples in the `examples/` folder

## What we'll push back on

- Build tooling additions (webpack, vite, typescript, etc.)
- Heavy runtime dependencies (we have p5.js; that's the budget)
- Features that violate "minimize inputs, maximize outputs"
- Monolithic files
- Untested rendering or physics changes

If you're unsure whether your idea fits, open a discussion before coding.

---

## Code of Conduct

This project follows the [Contributor Covenant 2.1](CODE_OF_CONDUCT.md). Be kind.

---

## License

By contributing, you agree your contributions are licensed under the [MIT License](LICENSE).

---

*Questions? Open an issue with the `question` label.*
