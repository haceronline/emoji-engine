# GameSpec v1 — Protocolo de diseño de juegos para LLMs

Este documento define cómo **otra conversación / otro LLM** le entrega diseño de
juego a este engine (Emoji Engine, prototipado web WebGL). Todo lo que siga
este formato se **compila automáticamente a un mapa 3D jugable**.

## La idea

Tú (el LLM diseñador) escribes mapas como **grids de emojis** — como ASCII art
pero con el vocabulario visual del engine. El compilador (`EmojiMapSpec`) los
convierte en el mismo formato de presets que usan los mapas hechos a mano, con
piso automático bajo cada elemento y orientación automática de muros.

## Formato

```
name: Bosque Encantado
mode: WALKER
legend:
🕳 = void
map:
🧱🧱🧱🧱🧱🧱🧱🧱
🧱🚩⬜🌲⬜💎⬜🧱
🧱⬜⬜⬜🪨⬜⬜🧱
🧱🌲⬜🧑⬜⬜💎🧱
🧱⬜⬜⬜⬜🌲⬜🧱
🧱💎⬜🪨⬜⬜⬜🧱
🧱⬜⬜⬜⬜⬜🌀🧱
🧱🧱🧱🧱🧱🧱🧱🧱
```

Reglas:
- **Grid: máximo 8×8** (contrato del engine, congelado). Filas/columnas extra se recortan con aviso.
- Headers opcionales (`name:`, `mode:`, `autofloor:`); un grid pelón sin headers también es válido.
- `mode:` → `WALKER` (explorar a pie, default) o `DRIFT` (circuito de coche). Otros modos existen en el engine pero aún no tienen pipeline de specs.
- `legend:` opcional — remapea o añade emojis (`<emoji> = <tipo>`). Los tipos válidos son los de la tabla de abajo o cualquier asset id del engine (`Torch_1`, `Tent_1`…).
- `autofloor: off` desactiva el piso automático bajo features (default: on).
- Un emoji = una celda. El compilador es tolerante a variation selectors (🗑️ y 🗑 son lo mismo).

## Vocabulario default

| Emoji | Significado |
|---|---|
| ⬛ `.` `·` | vacío (nada) |
| 🧱 | muro (orientación automática) |
| ⬜ 🟦 🟩 🟫 🟨 | piso |
| 🚩 📍 | spawn del jugador (exactamente 1) |
| 🌀 ⭐ 🏁 🎯 | objetivo (≥1 para condición de victoria) |
| 💎 | gema coleccionable |
| 🧑 👮 🧍 🕵 | NPC |
| 🚪 | puerta a interior |
| 🌳 🌲 🌴 🌵 🌿 🌷 🍄 🪨 🗿 | naturaleza (árbol, pino, palma, cactus, arbusto, flor, hongo, roca, monolito) |
| 🏢 🏠 🏛 ⛲ 💡 🪑 | urbano (edificio, casa, templo, fuente, farola, banca) |
| 🚦 ⚠ 🚧 🪧 🚏 ⛽ 🧯 🚲 | tránsito (semáforo, cono, barrera, letrero, parada, gasolina, hidrante, bici) |
| 🛢 🗑 📦 📐 🏮 ⛺ 🎈 🔥 | props (barril, bote, caja, rampa, linterna, tienda, globo, antorcha) |

## Inteligencia del compilador (no lo hagas tú)

- **Auto-floor**: spawn/objetivo/gema/NPC/props emiten piso debajo automáticamente.
- **Auto-orientación de muros**: corridas verticales de 🧱 miran N-S; horizontales y esquinas, E-O.
- **Validación**: te avisa si falta spawn, falta objetivo, hay emojis fuera de leyenda, o el grid excede 8×8.

## Cómo se carga

- **UI**: página MAP → panel "Preset Maps" → botón **📋 Pegar GameSpec…** → compilar. Queda editable en el grid y jugable con Playtest.
- **Programático** (para un LLM operando el navegador): `GameSpec.apply(textoDelSpec)` en consola de PLAY o MAP. Devuelve `{ok, surface, cells, warnings}`.

## Cómo entregar un brief completo (para la otra conversación)

Un brief de juego útil para este engine incluye:

1. **Concepto** (2-4 líneas): fantasía del jugador, loop central.
2. **Modo base**: WALKER o DRIFT (o describir mecánica nueva — se evalúa esfuerzo).
3. **1-5 mapas en GameSpec** (formato de arriba), con intención de diseño por mapa (1 línea: "el jugador debe descubrir el paso este", etc.).
4. **Parámetros deseados** si difieren del default: velocidad, # de gemas, timing.
5. **Animaciones**: la librería tiene WALK/RUN/JUMP/WAVE/IDLE/CELEBRATE/PICKUP/DANCE + clips custom por keyframes (editor MOVE). Pide poses/gestos nuevos en texto y se autorizan aquí.
6. **Assets nuevos**: descríbelos por primitivas ("torre = 3 cubos apilados + cono"); el editor MODEL los construye.

Lo que NO hace v1 (pedir como texto, se implementa a mano): mecánicas de gameplay
nuevas, lógica de NPC custom, múltiples pisos, grids >8×8, modos distintos a
WALKER/DRIFT como specs directos.

## Changes on top of the drawing: `live`

The editor inside the game (✏️ in PLAY, `src/editor/Live.js`) does not redraw the map: it keeps what
changed next to it. A person's map in `MyMaps` is `{ id, name, mode, grid, live, hour, quest, foes, boss, police, powers }`:

```json
{
  "hour": 0.5,
  "quest": "ghosts",
  "foes": ["Robot", 4],
  "boss": { "kind": "Robot", "hp": 6, "x": 400, "z": -900 },
  "police": true,
  "powers": ["turbo", "ice"],
  "live": { "things": [
    { "id": "Tree_1@-1640_-280", "x": -1600, "z": -240, "turn": 1.57 },
    { "id": "Bench_1@200_-520", "gone": true },
    { "id": "live_a1", "asset": "House_1", "x": 0, "z": 400 },
    { "id": "live_a2", "asset": "__collectible__", "x": 320, "z": 400 }
  ] }
}
```

- `hour`: 0 midday, 0.5 the last sun, 1 night. Without it the map keeps its own light.
- `quest`: `gems`, `ghosts` (gems with foes), `deliver` or `friends`. `foes`: `[Ghost | Robot | Alien | Skull, 1 to 8]` or `null`.
- `boss`: `{ kind: Ghost | Robot | Alien | Skull, hp: 1 to 20 }` or `null`. It guards the flag: find everything, beat it, and the flag opens. Without `x` and `z` it stands near the flag.
- `police`: `true` and breaking things or taking a car brings them.
- `powers`: any of `turbo`, `push`, `shield`, `ice`, `magnet`, on the keys 1 to 5. Left out, all of them; `[]`, none.
- Not rules, but in every Explorer map: any street car, `Car_*`, `Pickup_*` or `Lowrider_*` can be driven (E), and any `Fence_*` is a rail to slide on.
- A thing of the drawing is named by its asset and where the drawing puts it (`GridTilePropFactory.homeOf`). `gone` takes it away.
- A new thing has an id that starts with `live_`. Besides any asset it can be `__collectible__`, `__objective__` or `__npc__`.
- `turn`, `scale`, `shade` and `half` (half the size of its box) are optional.

`GridTilePropFactory.dress(props, live, assets)` puts it on, with no page needed.
