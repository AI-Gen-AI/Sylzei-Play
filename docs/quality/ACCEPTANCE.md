# SYL-PLAY-11 — criterios integrados V0.1-alpha (borrador)

Propuesta para G5. 15 casos tomados de WBS v0.4. No implica aprobación del corte ni reemplaza validación independiente. Preparar datos sintéticos, registrar SHA, entorno, pasos, resultado real y evidencia. Estado de referencia original conservado.

## P01 — Build/contratos/anti-debug

**Criterio original:** Typecheck, esquemas, build y S9 sobre SHA integrado.

**Escenario:** Clon limpio y SHA integrado: instalar con lockfile, ejecutar tipado, esquemas, core/web tests, build y anti-debug; registrar exit codes y artefacto exacto.

**Precondición:** actividades 1.1.2.04,5.1.5.02; especificación revisada, fixture y candidato identificado. **Esperado:** todas las condiciones del criterio satisfechas y defectos adversos no aceptados. **Evidencia:** ejecución reproducible y resultado observado, no autodeclaración. **Verificador:** G5 independiente. **Estado inicial de WBS:** Parcial; ejecución de este caso pendiente.

## P02 — Exactitud R1

**Criterio original:** Vertical, horizontal, diagonales, orientacion, diagnostico y reparacion sin falsos positivos.

**Escenario:** Tableros vertical/horizontal/diagonal principal y anti, orientaciones, sellos y resonador; ejecutar soluciones exactas y mutaciones independientes (extra, duplicado, fuera de rango, tipo/orientación).

**Precondición:** actividades 2.1.1.05,2.1.2.03,5.1.2.01; especificación revisada, fixture y candidato identificado. **Esperado:** todas las condiciones del criterio satisfechas y defectos adversos no aceptados. **Evidencia:** ejecución reproducible y resultado observado, no autodeclaración. **Verificador:** G5 independiente. **Estado inicial de WBS:** Parcial; ejecución de este caso pendiente.

## P03 — Causalidad R2

**Criterio original:** Ordenes validos alternativos; precondiciones y datos invalidos rechazados.

**Escenario:** DAG A y B antes de C; probar dos órdenes válidos y pasos ausentes, repetidos, prohibidos/desconocidos o prematuros.

**Precondición:** actividades 2.1.3.03,5.1.2.01; especificación revisada, fixture y candidato identificado. **Esperado:** todas las condiciones del criterio satisfechas y defectos adversos no aceptados. **Evidencia:** ejecución reproducible y resultado observado, no autodeclaración. **Verificador:** G5 independiente. **Estado inicial de WBS:** Parcial; ejecución de este caso pendiente.

## P04 — Ayudas y ledger

**Criterio original:** A2 persistida antes de mostrar; A0/A1 coherentes; recarga no acredita A2.

**Escenario:** A0 accesibilidad, A1 comprensión y A2 manual/auto; comprobar persistencia antes de mostrar y recarga/nueva sesión; simular fallo de escritura.

**Precondición:** actividades 2.2.2.04,3.2.2.03,5.1.2.02; especificación revisada, fixture y candidato identificado. **Esperado:** todas las condiciones del criterio satisfechas y defectos adversos no aceptados. **Evidencia:** ejecución reproducible y resultado observado, no autodeclaración. **Verificador:** G5 independiente. **Estado inicial de WBS:** Parcial; ejecución de este caso pendiente.

## P05 — Evidencia diversa

**Criterio original:** 2 grupos A0 distintos; reparacion transferencia; sin credito doble.

**Escenario:** Comprensión y dos grupos A0 genuinos; repetición del primer grupo, variante A1 y diagonal constructiva no consolidan; reparación A0 sí si cumple política.

**Precondición:** actividades 2.2.3.04,5.1.2.02; especificación revisada, fixture y candidato identificado. **Esperado:** todas las condiciones del criterio satisfechas y defectos adversos no aceptados. **Evidencia:** ejecución reproducible y resultado observado, no autodeclaración. **Verificador:** G5 independiente. **Estado inicial de WBS:** Pendiente; ejecución de este caso pendiente.

## P06 — Evolucion independiente

**Criterio original:** Vinculo directo Max, no ascenso pasivo de Nova; manifestaciones correctas.

**Escenario:** Partidas y personajes con evidencias directas suficientes/insuficientes; Max puede ascender conforme a política, Nova no por progreso compartido; operadores no acreditados latentes.

**Precondición:** actividades 2.2.3.04,5.1.2.02; especificación revisada, fixture y candidato identificado. **Esperado:** todas las condiciones del criterio satisfechas y defectos adversos no aceptados. **Evidencia:** ejecución reproducible y resultado observado, no autodeclaración. **Verificador:** G5 independiente. **Estado inicial de WBS:** Pendiente; ejecución de este caso pendiente.

## P07 — Banco agotado

**Criterio original:** Variante fresca o pausa, reintentos opcionales, no bloqueo.

**Escenario:** Consumir banco estático con A2; solicitar variante fresca válida o pausa; salir y regresar sin falso crédito ni bloqueo.

**Precondición:** actividades 2.2.4.04,5.1.3.03; especificación revisada, fixture y candidato identificado. **Esperado:** todas las condiciones del criterio satisfechas y defectos adversos no aceptados. **Evidencia:** ejecución reproducible y resultado observado, no autodeclaración. **Verificador:** G5 independiente. **Estado inicial de WBS:** Pendiente; ejecución de este caso pendiente.

## P08 — Tres partidas

**Criterio original:** Aislamiento y cambio sin fuga.

**Escenario:** Crear tres slots sintéticos, darles progreso y preferencias diferentes; cambiar, cerrar y reabrir; comparar registros y UI de cada uno.

**Precondición:** actividades 3.2.1.04,5.1.2.03; especificación revisada, fixture y candidato identificado. **Esperado:** todas las condiciones del criterio satisfechas y defectos adversos no aceptados. **Evidencia:** ejecución reproducible y resultado observado, no autodeclaración. **Verificador:** G5 independiente. **Estado inicial de WBS:** Pendiente; ejecución de este caso pendiente.

## P09 — Transaccion y recarga

**Criterio original:** Rollback, doble evento, reentrada y concurrencia.

**Escenario:** Inyectar fallo de escritura en transacción; comparar todas las tablas; reenviar eventId y simular cierre antes de presentar; una sola concesión y recuperación.

**Precondición:** actividades 3.2.2.05,3.2.4.04,5.1.2.03; especificación revisada, fixture y candidato identificado. **Esperado:** todas las condiciones del criterio satisfechas y defectos adversos no aceptados. **Evidencia:** ejecución reproducible y resultado observado, no autodeclaración. **Verificador:** G5 independiente. **Estado inicial de WBS:** Pendiente; ejecución de este caso pendiente.

## P10 — Respaldo

**Criterio original:** Valido restaura; corrupto aborta; no colision.

**Escenario:** Exportar/restaurar copia válida; alterar checksum/versión y crear colisión de IDs; comparar datos pre/post y comprobar aislamiento.

**Precondición:** actividades 3.2.3.04,5.1.2.03; especificación revisada, fixture y candidato identificado. **Esperado:** todas las condiciones del criterio satisfechas y defectos adversos no aceptados. **Evidencia:** ejecución reproducible y resultado observado, no autodeclaración. **Verificador:** G5 independiente. **Estado inicial de WBS:** Pendiente; ejecución de este caso pendiente.

## P11 — Recorrido autonomo

**Criterio original:** N1-N5 completos y forma II persistida.

**Escenario:** Desde slot vacío, resolver N1–N5 autónomamente, observar cierre y forma II persistida solo si evidencia cumple política; comprobar ficha y reentrada.

**Precondición:** actividades 5.1.3.01; especificación revisada, fixture y candidato identificado. **Esperado:** todas las condiciones del criterio satisfechas y defectos adversos no aceptados. **Evidencia:** ejecución reproducible y resultado observado, no autodeclaración. **Verificador:** G5 independiente. **Estado inicial de WBS:** Pendiente; ejecución de este caso pendiente.

## P12 — Recorrido con ayuda

**Criterio original:** Historia COMPLETED con forma I, retomar voluntario.

**Escenario:** Desde slot vacío, pedir A2 y llegar a N5 COMPLETED con forma I; volver al Nexo, retomar desde ficha y acreditar posteriormente sin reiniciar historia.

**Precondición:** actividades 5.1.3.02; especificación revisada, fixture y candidato identificado. **Esperado:** todas las condiciones del criterio satisfechas y defectos adversos no aceptados. **Evidencia:** ejecución reproducible y resultado observado, no autodeclaración. **Verificador:** G5 independiente. **Estado inicial de WBS:** Pendiente; ejecución de este caso pendiente.

## P13 — Presentacion y no regresion

**Criterio original:** PENDING recuperado; operadores latentes; rejuego sin doble ascenso.

**Escenario:** Cerrar tras commit PENDING, reabrir, presentar, confirmar y rejugar; conservar forma y operadores latentes; no doble ascenso/presentación.

**Precondición:** actividades 5.1.3.02,5.1.3.03; especificación revisada, fixture y candidato identificado. **Esperado:** todas las condiciones del criterio satisfechas y defectos adversos no aceptados. **Evidencia:** ejecución reproducible y resultado observado, no autodeclaración. **Verificador:** G5 independiente. **Estado inicial de WBS:** Pendiente; ejecución de este caso pendiente.

## P14 — Activos y accesibilidad

**Criterio original:** Canon, voz, subtitulos, toque/arrastre y no solo color.

**Escenario:** Revisar assets/voz aprobados, toque y arrastre, foco/teclado, diferenciación sin color, subtítulos, audio y legibilidad; registrar resultados por condición.

**Precondición:** actividades 5.1.3.04,5.1.4.02; especificación revisada, fixture y candidato identificado. **Esperado:** todas las condiciones del criterio satisfechas y defectos adversos no aceptados. **Evidencia:** ejecución reproducible y resultado observado, no autodeclaración. **Verificador:** G5 independiente. **Estado inicial de WBS:** Pendiente; ejecución de este caso pendiente.

## P15 — iPad fisico

**Criterio original:** Video A, glifo, video B, suspension, regreso; sin bloqueo.

**Escenario:** En iPad físico con Safari sobre candidato exacto: gesto→vídeo A→glifo con estado→vídeo B→suspensión 30 s→regreso; demostrar reanudación, sin pérdida ni pantalla negra. No sustituir por simulación.

**Precondición:** actividades 4.2.3.04,5.1.3.05; especificación revisada, fixture y candidato identificado. **Esperado:** todas las condiciones del criterio satisfechas y defectos adversos no aceptados. **Evidencia:** ejecución reproducible y resultado observado, no autodeclaración. **Verificador:** G5 independiente. **Estado inicial de WBS:** Pendiente; ejecución de este caso pendiente.
