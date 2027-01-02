# INST-SYL-P0-01 · Evidencia de autor

Base: [`3f95aa911817c7106f114cc584613f940fadc9c2`](https://github.com/AI-Gen-AI/Sylzei-Play/commit/3f95aa911817c7106f114cc584613f940fadc9c2). Referencias: [Issue #22](https://github.com/AI-Gen-AI/Sylzei-Play/issues/22), [Max C03](https://github.com/AI-Gen-AI/Sylzei-Play/issues/22#issuecomment-7690164450), [Nova V01](https://github.com/AI-Gen-AI/Sylzei-Play/issues/22#issuecomment-7690833610), [criterio jugable](https://github.com/AI-Gen-AI/Sylzei-Play/issues/22#issuecomment-7752224790) y [recuperación UX-V03](https://github.com/AI-Gen-AI/Sylzei-Play/issues/22#issuecomment-7752880244). Alcance P0: WBS 3.1.5.01, 3.1.5.02 y 3.3.6.02. QA independiente y físico: 5.1.6.01 y 5.1.6.02.

## Diagnóstico anterior a los cambios

La referencia de partida era 72/80. Sobre la base exacta, un primer intento sin filtro agotó el tiempo disponible sin devolver un total. Con los 80 casos originales repartidos por nombre en ocho grupos disjuntos, el resultado observado fue **79/80**. [Resultados por caso de la base](base-casos.txt). No se dispone de un log que identifique los otros siete fallos históricos y no se afirma haberlos reproducido ni corregido.

| Observación | Causa comprobada o límite | Corrección y prueba |
| --- | --- | --- |
| `play-ui-browser.ts`, `DP06 B N3: distinct supports, safe travel, hidden dependencies, A2 and failed commits`: `N3 action available during travel` en un grupo de la base | El mensaje cubre dos posibilidades: que el botón esté habilitado o que el muestreo no capture la fase `TRAVELLING`. No se pudo distinguir en ese fallo; dos repeticiones aisladas de la base pasaron. | Se mantuvo la aserción. El mismo caso pasó en el candidato. Se verificó la llegada antes de habilitar la acción con movimiento normal y se comprobó que una interacción durante el trayecto no altera el estado. No se atribuye este resultado a un arreglo de movimiento. |
| Max N2 de la base presentaba dos pasos y exigía un envío conjunto; no ofrecía un arrastre en el primer recorrido | El tablero de diagnóstico y su validador aceptaban la combinación C01/C02, no A, B y C por separado. | La partida nueva tiene tres validadores independientes y los guarda como práctica. La partida anterior conserva su recorrido; sus aserciones se mantienen con una partida previa de prueba. Nuevos casos C03 de navegador, motor y Zod. |
| El control principal de Max quedaba bajo la barra fija a 390 × 844 | La escena empezaba después del bloque opcional de audio; la acción empezaba en y=767, la barra en y=769. | El tablero precede al audio, se reserva el espacio de desplazamiento de la barra y se conserva la instrucción del espejo. Se inspeccionaron píxeles y se verificaron límites, tamaño y capacidad de pulsar los controles principales. |
| El intento inválido de Nova conservaba el prefijo activado, pero cambiaba la revisión del guardado | `applyNovaAction` actualizaba la partida incluso cuando la evaluación rechazaba la acción. | El rechazo devuelve el estado original y solo cambia el mensaje de la escena. Resultado reproducido y verificado con ambas órdenes de los canales; la revisión se conserva y no se guardan cambios. |

## Verificación del candidato

Entorno: Node 22.24.0, pnpm 9.15.0, Chrome 159.0.8154.58. Todos los datos utilizados fueron sintéticos.

| Comando o recorrido | Resultado |
| --- | --- |
| `pnpm typecheck` | PASS |
| `pnpm test` | 136/136: 100 de motor y 36 de esquemas |
| `node apps/web/scripts/test-storage-browser.mjs` | 82/82: los 80 casos originales y 2 C03, en ocho grupos disjuntos con cobertura exacta. [Resultados por caso](candidato-casos.txt). Se usó `SYLZEI_TEST_FILTER` para repartir los casos, sin saltar ninguno; no se afirma un PASS en una sola ejecución sin filtro. |
| `pnpm build` | PASS. Continúa el aviso de Vite por tamaño del bloque principal; no bloquea el build. |
| `pnpm verify:no-debug` | PASS, cero rutas o bases de depuración en el bundle de producción. |
| `node apps/web/scripts/test-production-network.mjs` | PASS: 43 peticiones al origen local, 0 externas, 0 violaciones, 0 excepciones no capturadas. |
| Max | Entrada desde Aventuras. A/B/C independientes, arrastre de ratón y toque emulado, selección de destino y teclado; continuación por N3/N4 hasta el cierre N5 y restauración tras recarga. Tras retomar A2, la respuesta se guarda como `PRACTICE`. Retos repite el nuevo reto sin duplicar su único hito narrativo. La vía anterior mantiene su cobertura de mérito ya ratificado. |
| Nova | Entrada desde Retos y retoma desde Aventuras. Cuatro destinos, llegada física con movimiento normal, ambos órdenes intermedios, rechazo sin escrituras, A2 guardada antes de revelar. Las dos redes completadas hasta el cierre y restauradas tras recarga, sin nueva evidencia ni evolución. |
| IndexedDB | Respuesta persistida antes del resultado visible; reenvío idempotente; error de escritura no consolida; retoma y aislamiento de tres partidas. |

C03 conserva la política pendiente de G2: el hito narrativo de este reto no concede dominio, reconocimiento ni evolución nuevos. Los méritos anteriores no se borran ni se recalculan. No hay funciones P1/P2 añadidas, dependencias de ejecución nuevas, telemetría ni recogida de PII.

## Capturas

El mismo shell UX-V03, escenas y recursos aprobados. Las capturas muestran Chrome a 844 px de alto; las acciones principales se probaron visibles y con objetivos de al menos 44 CSS px. La anchura del documento correspondió a la del viewport. El scroll sigue disponible para controles auxiliares y estados con más contenido. No equivale a una prueba en un dispositivo físico.

| Anchura | Max | Nova |
| --- | --- | --- |
| 320 px | [C · Reparar](max-c-320.webp) | [Cuatro destinos y activación](nova-320.webp) |
| 390 px | [A · Reconocer](max-a-390.webp), [B · Identificar](max-b-390.webp), [C · Reparar](max-c-390.webp) | [Cuatro destinos y activación](nova-390.webp) |
| 1280 px | [C · Reparar](max-c-1280.webp) | [Cuatro destinos y activación](nova-1280.webp) |

Pendiente: QA de G5 separado, comprobación física en iPad y comparación del 72/80 si aparece su log. Las pruebas de autor no levantan ningún dictamen de Producto ni autorizan una fusión.
