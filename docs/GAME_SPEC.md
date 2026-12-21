# GameSpec v1 — Protocolo de diseño de juegos para LLMs

Este documento define cómo **otra conversación / otro LLM** le entrega diseño de
juego a este engine (ProceduralEngine, prototipado web WebGL). Todo lo que siga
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

- **UI**: página MAPS → panel "Preset Maps" → botón **📋 Pegar GameSpec…** → compilar. Queda editable en el grid y jugable con Playtest.
- **Programático** (para un LLM operando el navegador): `GameSpec.apply(textoDelSpec)` en consola de PLAY o MAPS. Devuelve `{ok, surface, cells, warnings}`.

## Cómo entregar un brief completo (para la otra conversación)

Un brief de juego útil para este engine incluye:

1. **Concepto** (2-4 líneas): fantasía del jugador, loop central.
2. **Modo base**: WALKER o DRIFT (o describir mecánica nueva — se evalúa esfuerzo).
3. **1-5 mapas en GameSpec** (formato de arriba), con intención de diseño por mapa (1 línea: "el jugador debe descubrir el paso este", etc.).
4. **Parámetros deseados** si difieren del default: velocidad, # de gemas, timing.
5. **Animaciones**: la librería tiene WALK/RUN/JUMP/WAVE/IDLE/CELEBRATE/PICKUP/DANCE + clips custom por keyframes (editor MOVES). Pide poses/gestos nuevos en texto y se autorizan aquí.
6. **Assets nuevos**: descríbelos por primitivas ("torre = 3 cubos apilados + cono"); el editor MODELS los construye.

Lo que NO hace v1 (pedir como texto, se implementa a mano): mecánicas de gameplay
nuevas, lógica de NPC custom, múltiples pisos, grids >8×8, modos distintos a
WALKER/DRIFT como specs directos.
