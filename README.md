# Emoji Engine

> **A small, opinionated, p5.js-native 3D engine for people who'd rather sketch than configure.**

Every tree, building, character and emoji is made of WebGL primitives: no imported 3D models, no textures. A 3D world-builder for the browser that scales from a 60-second sketch to a multi-hour interactive experience — without ever leaving the editor.

**▶ [Play it in your browser](https://haceronline.github.io/emoji-engine/)** (desktop or phone, nothing to install)

![Six of the games: Explorer, Drift, Platform, Runner, Golf and Puzzle](docs/screenshot.png)

![MAP: 8 × 8 squares, and 8 × 8 more inside each](docs/maps.png)

Emoji Engine is a sub-project of **[vidao.ai](https://vidao.ai)**, open source under the [MIT license](LICENSE). The interface is in English and Spanish (`EN | ES`, top right).

📜 **[VISION.md](docs/VISION.md)** — the conceptual manifesto
🏛️ **[ARCHITECTURE.md](docs/ARCHITECTURE.md)** — the technical map
🎛️ **[Strategic Dashboard](dashboard/index.html)** — live state, pillars, and roadmap

---

## What you get

Five integrated modules that all write into the same scene model:

| Module | What you do |
|---|---|
| **MODEL** | Build assets from primitives & procedural prefabs |
| **MOVE**  | An animation desk: walks with attitude, actions, one-tap principles, onion skin, arcs, spacing and lessons |
| **MAP**   | The game is the editor: press ✏️ (or B), touch anything to change it, ▶ and keep playing from there. For streets and ground there is an 8 × 8 grid, with another 8 × 8 inside each square |
| **ME**     | Create who you play as, everywhere: on two legs, on four (eleven animals), or on wheels |
| **PLAY**   | 7 games: Explorer, Drift, Platform, Runner, Golf, Puzzle, and Cinematic, where you act a take, film it and export your movie. Every game shares the same body, style meter, powers (keys 1 to 5) and night lights; an Explorer map can also have a boss, police and cars to drive |

…all in vanilla JavaScript, p5.js as the only runtime, no build step.

---

## Playing with others 👥

In Explorer, Drift and Platform: a link brings your friends beside you, up to 20, with no accounts and no chat. Everyone is an emoji. The rooms are in [`server/`](server/).

## Modo Caballo 🐴

A special edition at [`/caballo`](https://haceronline.github.io/emoji-engine/caballo/), in Spanish by default: you
are a horse, it is always night, and everything is neon. It is a finished game, so it has no editors: only PLAY and ME.

- 🗺️ **The town**: an open world in **Ciudad Constitución**, Baja California Sur, drawn after the real one: the
  boulevard with palms, the square, the big letters, the flour mill, the farms of the valley, and its people.
  Its horses carry the nicknames of the regulars of the BBOLIVE chat.
  Fences are rails: jump on one and slide. Touch the little map (or press M) to see it full screen.
- 🐸 **The lore** of BBOLIVE: three frogs open three realities (no gravity, pure mathematics, the mirror) where the
  Z of DRZUPREEME unrolls the twelve dimensions, a boss changes heads, and a black satellite with an eye watches you.
- 💪 **Work out** and 💰 **make money**: two short games with one goal each.
- 🏆 **Win the game**: make a hip hop beat. You step on four pads in time, and what you hit stays in the loop.
  The drums are yours; the other four tracks belong to the horses you find in the town.

The modules change inside one page, so nothing cuts: not the picture, and not the radio, which plays beats by
[DRZUPREEME](https://soundcloud.com/drzupreeme) (key T changes the beat) streamed from his SoundCloud; they are not
part of this repository. The code lives in `src/caballo/`, and its two pages are made with
`node scripts/make-caballo.mjs`.

## Quick start

```bash
git clone https://github.com/haceronline/emoji-engine.git
cd emoji-engine
npm install
npx serve . -p 5500   # then open http://localhost:5500/
```

Open `index.html` and you're walking around in 10 seconds.

| Surface | URL |
|---|---|
| Play (6 games)        | `/index.html` |
| Cinematic             | `/cinematic/` |
| Modeller              | `/model/` |
| Animation             | `/move/` |
| Map editor            | `/map/` |
| Me                    | `/me/` |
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

A proposal, open to discussion in [issues](https://github.com/haceronline/emoji-engine/issues). Also in the app, under **Info**.

- **Ready** — a road through every game and tool with a crown at the end · an animation desk with walks, actions, principles and lessons · seven games with worlds, missions, rivals and enemies · four editors that feed the games · people, animals and cars to play as · movies from a video · English and Spanish
- **Now** — the same controls in every module
- **Next** — your own moves for animals · share a map, a model or a character with a link · Cinematic that follows a moving camera, and hands and faces · variations of every model · bigger worlds that stay smooth on phones
- **Later** — play with friends · plug in your own games · reference and examples for developers

To add a language or fix a translation, see [`src/core/I18n.js`](src/core/I18n.js).

---

## Movies from a video

![Cinematic](docs/cinematic.png)

In **Cinematic** (PLAY), *Use a video…* → *Copy the movement* finds the people in each frame, turns every cut into a shot and frames it like the original. It runs in the browser: the video is never uploaded. The motion reader ([MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker), about 20 MB) is downloaded only when you use it.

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
| A new animal | `src/graphics/Quadruped.js` → `KINDS` | `dog` |
| A new body for the Runner | `src/games/runner/RunnerGame.js` → `RUNNER_BODIES` | `horse` |
| A walk or an action for MOVE | `src/animation/Craft.js` → `WALKS`, `ACTIONS` | `strut` |
| A stop on the road to the crown | `src/core/Quest.js` → `STOPS` | `PLATFORM/0` |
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

Validated locally on **2026-12-22**:
- `npm run smoke` — PASS
- `npm run perf` — PASS (Explorer 38 fps, Drift 26 fps, target 24)
- 12 strategic initiatives identified by multi-expert audit (see dashboard)

---

## Requirements

- Node.js 20+
- npm 10+
- A modern browser with WebGL2

---

*Emoji Engine is built around one product rule:*
> **Minimize inputs, maximize outputs.** Every control should produce immediate, visible, reusable impact.
