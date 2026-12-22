# ProceduralEngine

> **A small, opinionated, p5.js-native 3D engine for people who'd rather sketch than configure.**

A 3D world-builder for the browser that scales from a 60-second sketch to a multi-hour interactive experience — without ever leaving the editor.

**▶ [Play it in your browser](https://haceronline.github.io/procedural-engine/)** (desktop or phone, nothing to install)

![The front page: every game, playing by itself](docs/screenshot.png)

![MAPS: 8 × 8 squares, and 8 × 8 more inside each](docs/maps.png)

ProceduralEngine is a sub-project of **[vidao.ai](https://vidao.ai)**, open source under the [MIT license](LICENSE). The interface is in English and Spanish (`EN | ES`, top right).

📜 **[VISION.md](docs/VISION.md)** — the conceptual manifesto
🏛️ **[ARCHITECTURE.md](docs/ARCHITECTURE.md)** — the technical map
🎛️ **[Strategic Dashboard](dashboard/index.html)** — live state, pillars, and roadmap

---

## What you get

Six integrated modules that all write into the same scene model:

| Module | What you do |
|---|---|
| **MODELS** | Build assets from primitives & procedural prefabs |
| **MOVES**  | Author animation clips on a rigged skeleton |
| **MAPS**   | Paint a city on an 8 × 8 grid, then go inside any square and furnish it on another 8 × 8 |
| **ME**     | Create the character (and car) you play as, everywhere |
| **PLAY**   | 9 games: Explorer, Drift, Platform, Stealth, Runner, Golf, Puzzle, Arena, and Scenes, where you act a take, film it and export your movie |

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
| Scene creator         | `/scene_studio.html` |
| Modeller              | `/modelling_studio.html` |
| Animation             | `/animation_studio.html` |
| Map editor            | `/map_studio.html` |
| Me                    | `/customization.html` |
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

## Roadmap

A proposal, open to discussion in [issues](https://github.com/haceronline/procedural-engine/issues). Also in the app, under **Info**.

- **Ready** — nine games, one of them a movie set, and four studios with shared light and shadows · scenes from a video · your character and saved moves come with you into the game · English and Spanish
- **Now** — one set of controls across every module · a five-minute guided tutorial
- **Next** — scenes that follow a moving camera, and hands and faces · variation per model (one tree, a whole forest) · bigger worlds that stay smooth on phones
- **Later** — plug in your own games, moves and models · reference and examples for developers

To add a language or fix a translation, see [`src/core/I18n.js`](src/core/I18n.js).

---

## Scenes from a video

![Scene creator](docs/scenes.png)

In **Scenes** (PLAY), *Use a video…* → *Copy the movement* finds the people in each frame, turns every cut into a shot and frames it like the original. It runs in the browser: the video is never uploaded. The motion reader ([MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker), about 20 MB) is downloaded only when you use it.

It reads one camera, so it has limits: up to 30 seconds and five people, a level and still camera within each shot, whole bodies in view, no hands or faces. Hidden limbs are a guess.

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
| A new model | `src/studio/PrefabLibrary.js` → a recipe of a few lines | `Pine` |
| A new kind of ground or map tile | `src/studio/GridAuthoringCatalog.js` | `grass` |
| A new mannequin move | `src/graphics/Mannequin.js` → `MOVES` | `wave` |
| A new starter scene | `src/scenes/SceneTemplates.js` | `stairs` |
| A new puzzle | `src/games/puzzle/PuzzleGame.js` (check it with `node scripts/solve-puzzles.mjs`) | `One push` |
| A new game context | `src/games/*/` + extend `Game` | `neon_drift` |
| A new map preset | `src/core/MapPresets.js` | `walker-sunset-plaza` |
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
- 12 strategic initiatives identified by multi-expert audit (see dashboard)

---

## Requirements

- Node.js 20+
- npm 10+
- A modern browser with WebGL2

---

*ProceduralEngine is built around one product rule:*
> **Minimize inputs, maximize outputs.** Every control should produce immediate, visible, reusable impact.
