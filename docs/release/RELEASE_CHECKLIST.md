# Release Checklist (Procedural Engine)

## 1. Calidad técnica (bloqueante)
- [ ] `npm run smoke` en verde.
- [ ] `npm run perf` en verde (sin regresión fuerte vs release anterior).
- [ ] Sin errores críticos en consola durante navegación principal.
- [ ] Flujo de cambio entre modos (`WALKER`/`DRIFT`) sin fugas de estado.

## 2. Mobile-first (bloqueante)
- [ ] `viewport` definido en todas las pantallas HTML.
- [ ] Interacciones principales usables en touch (tap/drag) sin depender de hover.
- [ ] No hay desbordes horizontales en pantallas <= 390px.
- [ ] Targets táctiles con tamaño utilizable (objetivo: ~44px).
- [ ] FPS estable y sin stutter severo en dispositivo móvil de referencia.

## 3. UX y producto (bloqueante)
- [ ] Ruta principal de uso demostrable en menos de 2 minutos.
- [ ] Mensajes de error/estado comprensibles para usuarios no técnicos.
- [ ] Navegación entre estudios clara (play, modelado, animación, mapas, custom).

## 4. Documentación formal (bloqueante)
- [ ] `README.md` actualizado (estado real del producto).
- [ ] Changelog/release notes actualizados con fecha y alcance.
- [ ] Limitaciones conocidas documentadas.
- [ ] Pasos de instalación y prueba reproducibles por terceros.

## 5. Publicación (bloqueante)
- [ ] Tag/version definida.
- [ ] Canal de distribución listo (GitHub Pages, Vercel, Netlify u otro).
- [ ] Prueba post-publicación en URL pública.
- [ ] Enlace de release compartible con contexto para tus conocidos.

## 6. Post-release (recomendado)
- [ ] Capturar feedback temprano (bugs + fricción de onboarding).
- [ ] Priorizar top 3 problemas reportados.
- [ ] Crear patch release si aparece issue crítico.
