# Mobile-First Playbook

## Objetivo
Que la experiencia principal del engine sea utilizable y estable primero en móvil, y luego escale a desktop.

## Principios
1. Diseñar primero para ancho pequeño (320px-430px).
2. Priorizar interacciones touch sobre hover.
3. Minimizar carga visual y costo de render en pantallas móviles.
4. Mantener legibilidad y targets táctiles cómodos.

## Estándares mínimos
- Viewport:
  - `<meta name="viewport" content="width=device-width, initial-scale=1.0">`
- Layout:
  - Sin `overflow-x` involuntario.
  - Side panels colapsables en móvil.
- Inputs:
  - Botones con altura útil (~44px).
  - Distancia entre controles suficiente para evitar taps accidentales.
- Performance:
  - FPS objetivo móvil: >= 24 en flujo principal.
  - Evitar picos frecuentes de frame time por encima de 50ms.
- Accesibilidad básica:
  - Contraste razonable.
  - Texto legible sin zoom forzado.

## Matriz mínima de pruebas
- iPhone (Safari): pantalla chica/mediana.
- Android (Chrome): gama media.
- Desktop (Chrome): validación de regresión.

## Escenarios de prueba
1. Abrir `index.html`, iniciar modo `WALKER`.
2. Cambiar a `DRIFT` y volver.
3. Entrar a cada studio (`modelling`, `animation`, `map`, `customization`).
4. Validar interacción touch en controles principales.
5. Revisar ausencia de bloqueos y errores de consola.

## Criterio de salida para release
No publicar si falla alguno:
- Smoke/perf
- Flujo principal móvil
- Regresión visual grave en viewport móvil
