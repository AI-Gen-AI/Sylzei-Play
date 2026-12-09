# SYL-PLAY-10 — WBS v0.5 (delta operativo dual)

Fecha: 09/12/2026. Decisión de Presidencia en [#22](https://github.com/AI-Gen-AI/Sylzei-Play/issues/22): Max y Nova son protagonistas iniciales, se desarrollan en paralelo y se desbloquean otros Sylzei progresivamente. No autoriza gasto, publicación ni cambios de canon. Dirección de Producto coordina las dos Skills de diseño y acepta la experiencia; la línea técnica dirige la implementación backend/frontend, pruebas e integración. G5 conserva independencia.

## Lectura y estado

[Registro operativo DP-01](execution-status.md): estados y evidencias observadas, separados del delta inicial.

La versión operativa propuesta es v0.4 + [delta de 15 actividades](activities-delta.csv). Los 144 IDs, estados históricos, fuentes y hashes de v0.4 permanecen intactos. Se añaden paquetes 1.2.4, 2.2.5, 3.1.5, 3.3.6, 4.1.4, 5.1.6, bajo sus entregables existentes; no renumerar. Las precedencias nuevas son propuestas hasta que el integrador confirme recursos, revisión SDD y capacidad. No es un cronograma ratificado: no inferir fecha del corte ampliado ni esfuerzo. Todas las actividades nuevas quedan BACKLOG hasta completar revisión SDD (SPEC_READY) y dependencias/recursos (READY). El contrato de dirección está redactado, no es una tarea despachada ni implementación verificada.

## Ajustes explícitos a v0.4

| ID/paquete heredado | Ajuste de alcance |
|---|---|
| 1.2.1.01/.04 | Sustituir exclusión de aventura Nova por alcance dual autorizado. Mantener otras decisiones pendientes (D-FAM, D-MAX, voz, ADR, pruebas físicas). |
| 1.2.3.01–.05 | Reestimar solo delta y dependencias; no usar fecha objetivo antigua como compromiso. |
| 2.1.3 y 2.2.1.04 | Conservar R2, ampliar catálogo y política de Nova mediante 2.2.5; no invalidar R1. |
| 3.1.3.02 | Fixture ya alcanzado como demo de ingeniería; ampliar mediante 3.1.5.02, no repetir el prototipo. |
| 3.2.2 / 3.2.4 | Conservar atomicidad, A2 previa, idempotencia, recuperación y slots; aplicar a aventura Nova y alternancia. |
| 3.3.1.04 | Nexo con Max/Nova iniciales; sustituir etiqueta de fixture cuando exista aventura R2 persistente. |
| 3.3.2 | Conservar N1–N5 Max implementado; mejorar interacción de forma incremental, no reescribir. |
| 3.3.4 | Reutilizar ficha viva y recuerdo de Max de #15; completar experiencia dual sin confundir objetos con aprendizaje. |
| 4.1 / 4.2 | Aprovechar medios existentes, adaptar los aprobados para ambos; no sustituir revisión de canon/derechos. |
| 5.1 y P01–P15 | Conservar aceptación original pertinente y añadir AC-DUAL; ampliar dispositivo físico a iPhone además de iPad obligatorio. |

## Evidencia de partida (rama integrada, no aceptación final)

| Entrega | Estado comprobado de GitHub | Brecha |
|---|---|---|
| [#13](https://github.com/AI-Gen-AI/Sylzei-Play/pull/13) | Fusionada: Max N1–N5 persistente; autor reporta 40/40 navegador, 128/128 unit/schema. | Experiencia visual y validación independiente/dispositivo. |
| [#15](https://github.com/AI-Gen-AI/Sylzei-Play/pull/15) | Fusionada: ficha viva y recuerdo provisional; 41/41 Chrome/IndexedDB. | Objeto no canónico; no inventario general. |
| [#16](https://github.com/AI-Gen-AI/Sylzei-Play/pull/16), [#17](https://github.com/AI-Gen-AI/Sylzei-Play/pull/17) | Medios ilustrados y compañero interactivo de Max. | Activos/animaciones finales y revisión artística/sonora. |
| [#18](https://github.com/AI-Gen-AI/Sylzei-Play/pull/18) | Fusionada: exploración y acceso a ambos; 48/48 navegador reportadas. | Retratos provisionales; no locomoción plena. No fusionar #10 por defecto: comparar lo ya incorporado por #18. |
| [#19](https://github.com/AI-Gen-AI/Sylzei-Play/pull/19), [#20](https://github.com/AI-Gen-AI/Sylzei-Play/pull/20), [#21](https://github.com/AI-Gen-AI/Sylzei-Play/pull/21) | Fusionadas: R2 jugable, tacto y feedback corregidos; #21 evidencia 51/51 Chrome/IndexedDB + 128/128 unit/schema, no son 179 pruebas independientes de aprendizaje. | Nova sigue siendo demo sin acreditación/persistencia propia; comprensión causal, inmersión, iPhone físico y aceptación pendientes. |

Los estados de las PR se comprobaron en GitHub. Los recuentos se citan como evidencia del equipo, no ejecución nueva del director. No marcar tareas originales DONE sin comprobar sus criterios completos.

## Dirección de ejecución

P0: partir de #21 y [especificación del primer incremento dual](../../../specs/v0.5-dual/first-increment.md). Dos verticales pequeñas en paralelo; G3 puede trabajar escenas Max/Nova aisladas, G2 avanza contenido/política R2 y G4 medios en paralelo. Confirmar ejecutores nominales y evitar conflicto sobre ficheros comunes; integrador único para los contratos compartidos. No abrir una línea paralela de código desde la dirección de producto. La selección/retoma y transacciones son plataforma común, no se implementan dos veces. QA independiente después de integración. G3-M y G3-N son líneas de trabajo de G3, no agentes permanentes nuevos. El mínimo audiovisual obligatorio se entrega en 4.1.4.01 (P0) y se integra en 3.1.5.01/.02; G5 lo verifica en 5.1.6.01/.02. El acabado avanzado de 4.1.4.02 (P1) no bloquea la primera aceptación dual. P1 colección/arte/control mejorado; P2 colaboración y siguiente Sylzei. No posponer la experiencia jugable a completar toda la WBS.

El resultado que debe entregar el equipo técnico es **una versión interna que se pueda jugar con los dos personajes**, con evidencia y revisión de producto; no más botones ni optimización aislada como fin en sí mismo.