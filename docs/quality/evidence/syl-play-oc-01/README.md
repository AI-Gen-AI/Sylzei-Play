# Evidencia `SYL-PLAY-OC-01` — motor de exploración 2.5D

Fecha: 2026-12-24. Ejecutor: agente en entorno local autorizado. Revisión independiente: pendiente de PR.
Rama: `feat/sylzei-p1-exploration-engine`. Base: `3f95aa911817c7106f114cc584613f940fadc9c2`.
Worktree: `/home/aigenadmin/sylzei-play-p1-exploration-engine` (sin tocar `/home/aigenadmin/sylzei-play-dp06-b`).

## Archivos entregados

- `packages/core/src/exploration/{types,geometry,engine,index}.ts` y exportación en `packages/core/src/index.ts`.
- `packages/core/tests/exploration-engine.test.ts` (11 casos).
- `apps/web/src/content/max-exploration-scene.ts`.
- `apps/web/src/mechanics/exploration/{useExplorationEngine.ts,MaxExplorationDemo.tsx,exploration-engine.css}`.
- `apps/web/src/screens/ExplorationScreen.tsx`, `apps/web/src/screens/exploration-preview.css`.
- `apps/web/tests/play-ui-browser.ts` (2 casos browser nuevos).
- `docs/specs/v0.5-dual/exploration-engine.md` (contrato técnico y de animación).

## Comandos y resultados

| Comando | Log | Resultado |
| --- | --- | --- |
| `corepack pnpm -r --workspace-concurrency=1 typecheck` | `typecheck.log` | PASS (3 paquetes) |
| `corepack pnpm -r --workspace-concurrency=1 test` | `core-tests.log` | PASS (33 schemas + 108 core, incluye 11 de exploración) |
| `corepack pnpm -r --workspace-concurrency=1 build` | `build.log` | PASS; aviso ya existente de chunk >500 kB |
| `node apps/web/scripts/verify-no-debug.mjs` | `verify-no-debug.log` | PASS (`OK [S9]`) |
| `SYLZEI_TEST_FILTER="Motor 2.5D" node apps/web/scripts/test-storage-browser.mjs` | `browser-focused.log` | PASS 2/2 |
| `SYLZEI_TEST_FILTER="UX exploration\|P1 caminos vivos" node apps/web/scripts/test-storage-browser.mjs` | `browser-legacy-regression.log` | PASS 3/3 |
| `node apps/web/scripts/test-storage-browser.mjs` | `browser-full-regression.log`, `browser-full-regression-rerun.log` | 81/82 PASS en dos ejecuciones; fallo ajeno `DP06 B N3` («N3 action available during travel») |
| `SYLZEI_TEST_FILTER="DP06 B N3: distinct supports" node apps/web/scripts/test-storage-browser.mjs` | `browser-dp06-n3-isolated-pass.log` | PASS 1/1 en rerun aislado; ejecuciones posteriores mostraron intermitencia de arranque del runner (`Game entry did not load`), sin relación con archivos modificados |
| `python3 docs/quality/validate_wbs.py` | salida de consola | PASS de integridad documental; no acredita aceptación de producto |

## Evidencia visual

- `engine-demo-spawn.webp`: escena inicial, geometría transitable, roca, compuerta bloqueada, objetos y controles.
- `engine-demo-occlusion.webp`: Max detrás del oclusor de primer plano durante el recorrido.
- `engine-demo-portal.webp`: cristal recogido, palanca usada, compuerta abierta y portal disponible.
- `engine-demo-mobile.webp`: viewport de 390 px, cámara de seguimiento y controles táctiles sin desbordamiento horizontal.

## Criterios observables cubiertos

- Movimiento independiente de FPS, normalización diagonal, colisión poligonal, deslizamiento y límites de mundo: prueba unitaria y recorrido real en browser.
- Barrera dependiente de flags, proximidad, objetos de un solo uso y portal reutilizable: prueba unitaria y flujo browser.
- Oclusión por profundidad, orden de render, cámara con zoom móvil y transformaciones mundo/pantalla inversas: prueba unitaria y atributos visuales en browser.
- Pausa efectiva, teclado WASD/flechas/E, D-pad táctil, reinicio y controles de tamaño mínimo: prueba browser.
- Cero escrituras de aprendizaje o narrativa antes de entrar al portal: comprobación Dexie en browser.
- Aventura real de Max abierta desde el portal y exploración 2D previa intacta: prueba browser y regresión legacy.

## Desviación metodológica y límites

- No hubo RED histórico de producto: el motor se implementó antes de añadir la prueba unitaria. Los primeros fallos de esa prueba fueron expectativas incorrectas del fixture; se registran sin presentarlos como RED de comportamiento.
- El ajuste `settleIfIdle` del hook se añadió tras un fallo real de la prueba browser (la velocidad no se limpiaba al soltar el D-pad) y se verificó volviendo a ejecutar la prueba focal.
- No se verificó conexión a Google Drive ni canal directo con Gemini CLI; el contrato para animación/voz queda documentado en la especificación.
- No se ejecutó prueba en iPad físico; solo viewports emulados de 390 y 320 px.
