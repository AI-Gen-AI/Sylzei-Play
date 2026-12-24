# Motor de exploración 2.5D — demo privada de Max

Mandato: `SYL-PLAY-OC-01`. Estado: demo interna implementada y verificada localmente; no publicada, sin coste adicional, sin cambios de canon ni de políticas pedagógicas.

## Alcance

- Motor reutilizable en `packages/core/src/exploration/`, sin React, DOM, almacenamiento ni dependencias nuevas.
- Primera demo privada de Max en `apps/web/src/mechanics/exploration/` sobre el Campo de los Ensayos existente.
- Punto de entrada explícito desde `ExplorationScreen`: la exploración 2D previa sigue siendo el modo por defecto.
- El portal de la demo reutiliza `onOpenMax` de la aplicación para entrar en la aventura real de Max; el motor no escribe evidencias, competencias, progreso narrativo ni ledger.
- No se modifica `apps/web/src/mechanics/NovaN2Scene.tsx`, el worktree de DP-06, la aventura de Nova, el canon ni activos aprobados.

## Arquitectura

### Núcleo puro (`packages/core/src/exploration/`)

- `types.ts`: contrato declarativo `ExplorationScene`, estado `ExplorationState`, eventos de interacción, proximidad, render, cámara y movimiento.
- `geometry.ts`: operaciones vectoriales, `pointInPolygon`, distancia a segmento/polígono, `circleContainedInPolygon`, `circleIntersectsPolygon` y `polygonMaxY`.
- `engine.ts`: validación de escena, estado inicial, ocupación, avance por `deltaTime`, pausa, interacción por proximidad, desbloqueo de barreras, orden de profundidad, oclusión y cámara.
- `index.ts`: exportaciones públicas; `packages/core/src/index.ts` reexporta el módulo.

API principal:

- `validateExplorationScene(scene)` / `createExplorationState(scene)`
- `canOccupy(scene, state, position)`
- `stepExploration(scene, state, input, dtSeconds)`
- `setExplorationPaused(state, paused)`
- `getProximityInteraction(scene, state)` / `interactExploration(scene, state, targetId?)`
- `getUnlockedBarrierIds(scene, state)` / `getOccludingIds(scene, state)` / `isActorOccluded(scene, state)`
- `computeRenderOrder(scene, state)`
- `computeCamera(scene, focus, viewport)` / `worldToScreen(...)` / `screenToWorld(...)`
- `actorMotion(state)`

Reglas:

- El actor es un círculo de radio configurable. La zona transitable se valida con polígonos; no se usan límites rectangulares como colisión.
- El movimiento normaliza la entrada, se subdivide para no atravesar geometría y desliza por ejes cuando el movimiento completo está bloqueado.
- La velocidad se expresa en unidades de mundo por segundo y se integra con `deltaTime` acotado por el bucle de presentación; no depende de FPS.
- Los obstáculos `STATIC` bloquean siempre. Los obstáculos `BARRIER` referencian una barrera con `requiredFlags`; al reunir los flags dejan de bloquear y cambian de estado visual.
- Los objetos `COLLECTIBLE`, `MECHANISM` y `PORTAL` se activan por proximidad. Los recogibles y mecanismos son de un solo uso por defecto; el portal es reutilizable.
- Los eventos distinguen éxito, bloqueo por rango/requisitos/uso y ausencia de objetivo. La pausa invalida interacción y movimiento.
- El orden de renderizado es determinista por profundidad `Y` y, en empate, por tipo e ID. Un oclusor marca primer plano y oculta al actor cuando su `depthY` es mayor y el actor está dentro de su polígono.
- La cámara sigue al actor con zoom `1.65` en viewports de hasta `600 px` y encuadre `16:9`; se limita a los límites del mundo. Las funciones mundo/pantalla son inversas.

### Presentación (`apps/web/src/mechanics/exploration/`)

- `useExplorationEngine.ts`: bucle `requestAnimationFrame`, teclado `WASD`/flechas/E, D-pad táctil con pointer events, pausa, reinicio y limpieza de velocidad al soltar.
- `MaxExplorationDemo.tsx`: escenario React + SVG + DOM. Fondo existente `ENVIRONMENT_ART.campoEnsayos`, polígono transitable, roca, compuerta, arco de oclusión, cristal, palanca, portal y `SceneCompanion` con el arte de forma actual de Max.
- `exploration-engine.css`: capa visual, HUD de objetivos, estado accesible, controles de 52 px (48/44 px en móvil), foco visible, pausa y reducción de movimiento. Sin Canvas ni migración de motores.
- La cámara se aplica con `transform` CSS sobre el mundo de 1280×720; los objetos mantienen coordenadas de mundo y profundidad calculada por el núcleo.

### Escena demo

`apps/web/src/content/max-exploration-scene.ts` deriva la zona transitable y el spawn de `layout.max` de `scene-contract/layout.mjs` (porcentajes del Campo de los Ensayos convertidos a 1280×720):

1. Recoger `Cristal de equilibrio` (zonas `[340, 560]`).
2. Accionar `Palanca de luz` (`[720, 455]`), que requiere el cristal y desbloquea `gate.pasarela`.
3. Cruzar la compuerta y entrar por `Acceso al misterio de Max` (`[1080, 590]`).
4. El portal llama a la acción existente de la app para abrir la aventura real de Max.

La roca `roca_sendero` obliga a rodearla; el arco `arco_esporas` demuestra la capa de oclusión al pasar por detrás. Los datos `data-exploration-*`, `data-actor-*`, `data-barrier-*`, `data-object-*` y `data-occluder-*` son atributos de presentación accesibles para pruebas, no hooks de depuración ni API pública.

## Contrato para animación y voz (Gemini CLI)

No se encontró un canal directo verificado con Gemini CLI en este entorno. El contrato queda documentado en el repositorio para integración posterior:

- Animación: el núcleo expone `actorMotion(state) ∈ {"idle","walk","interact","blocked"}` y `state.facing ∈ {"UP","DOWN","LEFT","RIGHT"}`. La presentación actual usa la pose aprobada estática de `SceneCompanion` (`max-explorer.png` o forma vigente) y la traslada como un todo; no fabrica marcha ni morph.
- Voz/audio: el núcleo expone eventos `COLLECTED`, `ACTIVATED`, `PORTAL`, `BLOCKED`, `NONE` con `targetId`, etiqueta y flags. Un adaptador futuro puede reproducir pistas solo si existen activos aprobados; el motor no contiene texto de voz ni audio.
- Guardado: el estado de exploración es efímero y no persiste en Dexie. El único efecto de salida es la navegación existente de Max.

## Integración y archivos

- `apps/web/src/screens/ExplorationScreen.tsx`: botón «Abrir demo 2.5D de Max» y alternancia con la exploración 2D.
- `apps/web/src/screens/exploration-preview.css`: estilo de la entrada a la demo.
- `apps/web/src/content/max-exploration-scene.ts`: escena declarativa de la demo.
- `apps/web/src/mechanics/exploration/`: hook, componente, estilos.
- `packages/core/src/exploration/`: motor puro y contratos.
- `packages/core/tests/exploration-engine.test.ts`: 11 pruebas unitarias.
- `apps/web/tests/play-ui-browser.ts`: dos casos browser nuevos al final de la suite existente.

## Verificación

- `corepack pnpm -r --workspace-concurrency=1 typecheck`: PASS.
- `corepack pnpm -r --workspace-concurrency=1 test`: 33 pruebas de schemas + 108 de core, PASS.
- `corepack pnpm -r --workspace-concurrency=1 build`: PASS; aviso informativo de tamaño de chunk >500 kB ya existente.
- `node apps/web/scripts/verify-no-debug.mjs`: PASS.
- Browser focal `Motor 2.5D`: 2/2 PASS (flujo completo con teclado, oclusión, compuerta y portal; pausa, D-pad táctil, cámara móvil y controles).
- Regresión legacy `UX exploration|P1 caminos vivos`: 3/3 PASS.
- Suite browser completa: 81/82 PASS. El único fallo es `DP06 B N3` («N3 action available during travel»), ajeno a este cambio; una ejecución aislada posterior pasó (`1/1`) y ejecuciones aisladas posteriores mostraron intermitencia de arranque (`Game entry did not load`) en el entorno Vite/Chrome del runner. No se modifica Nova ni DP-06 en esta rama.
- `python3 docs/quality/validate_wbs.py`: PASS de integridad documental (5/5 CSV, 144 actividades).

Nota TDD: la primera implementación del núcleo se escribió antes de añadir las pruebas unitarias; no se registra un RED histórico de producto. Los fallos iniciales de la prueba fueron correcciones de expectativas del fixture (geometría y cámara), no defectos del motor. Las pruebas browser se diseñaron antes de ejecutar la integración y fallaron inicialmente por el estado de velocidad al soltar el D-pad; se corrigió el hook con `settleIfIdle` y quedaron en verde. No se fabrica RED posterior.

## Evidencia

`docs/quality/evidence/syl-play-oc-01/` contiene logs de typecheck, tests, build, anti-debug, browser focal/regresión y capturas WebP de la demo en escritorio, oclusión, portal y móvil.

## Limitaciones y pendientes

- Demo privada; no publicada ni entregada a familias.
- No se creó documento en Google Drive ni se coordinó directamente con Gemini CLI por falta de canal verificado en este entorno.
- No se ejecutó prueba en iPad físico; la evidencia móvil es emulación de viewport.
- La suite browser completa conserva un fallo intermitente ajeno en DP-06 B N3; no se tocó ese alcance.
