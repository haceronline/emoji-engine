# ProceduralEngine

> **A small, opinionated, p5.js-native 3D engine for people who'd rather sketch than configure.**

A 3D world-builder for the browser that scales from a 60-second sketch to a multi-hour interactive experience — without ever leaving the editor.

**▶ [Play it in your browser](https://haceronline.github.io/procedural-engine/)** (desktop or phone, nothing to install)

![Explorer mode](docs/screenshot.png)

📜 **[VISION.md](docs/VISION.md)** — the conceptual manifesto
🏛️ **[ARCHITECTURE.md](docs/ARCHITECTURE.md)** — the technical map
🎛️ **[Strategic Dashboard](dashboard/index.html)** — live state, pillars, and roadmap

---

## What you get

Five integrated studios that all write into the same scene model:

| Studio | What you do |
|---|---|
| **MODELS** | Build assets from primitives & procedural prefabs |
| **MOVES**  | Author animation clips on a rigged skeleton |
| **MAPS**   | Paint 2D grids that become 3D worlds with collision |
| **CUSTOMS**| Tune procedural variation (DNA) & global style |
| **PLAY**   | 8 modes: Explorer, Drift, Platform, Stealth, Runner, Golf, Puzzle, Arena |

…all in vanilla JavaScript, p5.js as the only runtime, no build step.

---

## Quick start

```bash
git clone https://github.com/haceronline/procedural-engine.git
cd procedural-engine
npm install
npx serve . -p 5500   # then open http://localhost:5500/
```

Open `index.html` and you're walking around in 10 seconds.

| Surface | URL |
|---|---|
| Play (8 modes)        | `/index.html` |
| Modeller              | `/modelling_studio.html` |
| Animation             | `/animation_studio.html` |
| Map editor            | `/map_studio.html` |
| Customization         | `/customization.html` |
| Strategic dashboard   | `/dashboard/` |

---

## Pillars (non-negotiables)

1. 🎨 **Creative ergonomics first** — more outputs per input
2. 🧱 **Composable, not monolithic** — studios share data via registries
3. 💻 **Read it in an afternoon** — files under ~800 LOC
4. 🌐 **Browser-native, no build step** — vanilla JS + p5.js
5. 🌀 **Procedural as first-class** — DNA, seeds, parameter spaces
6. 📱 **Mobile-first** — touch beats hover
7. ⚡ **Honest performance** — published frame budgets per studio

See [`VISION.md`](docs/VISION.md) for the full rationale.

---

## Audiences (in priority order)

1. **Creative coders** — p5.js lovers who want to think in 3D worlds
2. **Game devs prototyping fast** — needs a sandbox that feels like an engine
3. **Technical artists** — procedural variation, DNA systems, parameter spaces
4. **OSS contributors** — codebase small enough to *read* in an afternoon
5. **Educators** — something students can fork and ship

---

## Verifications

```bash
npm run smoke         # Playwright loads every surface, asserts no errors
npm run perf          # Headless benchmark, asserts FPS budget
npm run release:check # both
```

The scripts need a browser: run `npx playwright install chromium` once, or use the Chrome
you already have with `PW_CHANNEL=chrome npm run smoke`.

---

## Where to add things

| You want to add… | Edit | Canonical example |
|---|---|---|
| A new procedural prefab | `src/studio/Modeller.js` → `generateX()` | `generatePine` |
| A new map tile type | `src/studio/GridEditor.js` → catalog + `syncToGame` | `interior_door` |
| A new game context | `src/games/*/` + extend `Game` | `neon_drift` |
| A new map preset | `src/core/MapPresets.js` | `SUNSET_PLAZA` |
| A new animation clip | `src/animation/clips/*.js` | `IdleClip` |

See [`ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the full module map.

---

## Documentation

| Document | What it's for |
|---|---|
| [`docs/VISION.md`](docs/VISION.md) | The why — manifesto, pillars, audiences |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | The how — module map, contracts, render path |
| [`docs/release/MOBILE_FIRST.md`](docs/release/MOBILE_FIRST.md) | Mobile-first playbook |
| [`docs/release/RELEASE_CHECKLIST.md`](docs/release/RELEASE_CHECKLIST.md) | Pre-release gate |
| [`docs/release/CHANGELOG_TEMPLATE.md`](docs/release/CHANGELOG_TEMPLATE.md) | Release notes format |
| [`dashboard/`](dashboard/) | Live strategic state + initiative tracker |

---

## Status

Validated locally on **2026-12-21**:
- `npm run smoke` — PASS
- All 8 modes at 60 fps on an Apple M3 Ultra
- `npm run perf` renders in software (no GPU) and lands at 18–21 fps, below its 24 fps target
- 4 of 5 modules stable, 1 in progress (see dashboard)
- 12 strategic initiatives identified by multi-expert audit (see dashboard)

---

## Requirements

- Node.js 20+
- npm 10+
- A modern browser with WebGL2

---

*ProceduralEngine is built around one product rule:*
> **Minimize inputs, maximize outputs.** Every control should produce immediate, visible, reusable impact.
