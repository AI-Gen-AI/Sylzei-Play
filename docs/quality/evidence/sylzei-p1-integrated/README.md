# Sylzei Play P1 · Candidato integrado para G5 (3.3.6.05)

**Estado:** candidato privado de autor, no aceptación independiente. G5 verifica `5.1.7.01`; Dirección tramita el encargo y coordina con IT. No sustituye ni cierra DP-06.

| Entrada | Ref exacta | Uso |
| --- | --- | --- |
| [DP-06 #30](https://github.com/AI-Gen-AI/Sylzei-Play/pull/30) | `5db6bd540c354534b03045dbe99c8e47c6f10f8c` | Base DP-06 preservada, pendiente de validación propia. |
| Primer corte Instinct | `ab65dd199e83fa6960f4c6f0754be031224d5e2b` | Primer padre del merge local. Reutiliza la ruta, interacción y presentación de respaldo. |
| [OpenCode #31](https://github.com/AI-Gen-AI/Sylzei-Play/pull/31) | `9e61d92b06fbde1f82c8aa3bac03a161186a65e0` | Segundo padre, hijo de `3f95aa911817c7106f114cc584613f940fadc9c2`; importados núcleo y sus 11 pruebas. |

## Qué entra y qué no entra

- Entró el núcleo puro de OpenCode (`packages/core/src/exploration`): escena declarativa, huella circular, colisiones poligonales, estado efímero, proximidad y orden de profundidad. El adaptador de Instinct usa ese núcleo para teclado, toque y destinos. Se eliminó el motor local anterior. Una escena, una autoridad de movimiento, el mismo acceso Mundo → Explorar.
- Complementos sobre el núcleo: barrido de toda la huella entre puntos, incluso en trayectos de toque y durante los subpasos; línea de visión para no activar objetos tras un obstáculo; límites del mundo y de los pasos frente a tiempos fuera de rango; tratamiento de aristas degeneradas. En el primer corte se usa una zona transitable. Si más adelante se crean varias zonas, un trayecto directo se valida dentro de un solo polígono transitable; no se promete viaje regional ni planificación de rutas.
- No se incorporaron la segunda vista de demo de #31, su hook de controles globales, la cámara/escena alternativa ni el circuito recogible/palanca/compuerta. Esos archivos se conservan en el commit fuente, no en la app integrada. La geometría de este corte conserva sus destinos y una roca, y el núcleo es un mecanismo reutilizable: puede encenderse y apagarse. El estado visual solo cambia si el motor autoriza la acción; al salir o recargar se pierde. No hay escrituras de aventura ante desplazamiento o activación. Entrar al portal es un acto separado que invoca el callback preexistente.
- Nova usa su exploración y aventura previas. C03, Nova V01, Retos, reanudación y rejugado conservan sus archivos de ejecución. No se añaden dependencias, activos de terceros, persistencia, progresión ni WBS paralela. No entran Corrientes, Sinapsis, Libro ni Syn.
- El motor de OpenCode por sí solo no emite una pose de interacción. El adaptador toma `interacting` únicamente del evento confirmado `ACTIVATED`, y la presentación no gobierna trayecto, objetos ni guardado. En marcha y acción se usa el vector original **provisional de uso interno**; el reposo y la reducción de movimiento usan la pose de la forma guardada cuando está disponible. Esto no acredita atlas ni entrega de Gemini CLI/Muse-EFE.

## Interface para Gemini CLI (4.1.4.02)

Un solo consumidor de presentación (`apps/web/src/exploration/MaxExplorationActor.tsx`). El host pasa `phase` (`idle | moving | blocked | interacting`), `facing` (`UP | DOWN | LEFT | RIGHT`), arte de forma y si la forma es evolucionada. `engine.position` ubica externamente el pie en el sistema de escena, y `engine.revision` identifica la acción confirmada; no recalcular posición ni huella desde los píxeles del atlas. `prefers-reduced-motion` afecta solo a la presentación, sin cambiar la decisión de colisión. Un clip tardío, repetido o faltante no dispara llegada, acción, navegación ni guardado. La capa futura puede usar final de clip para limpiar un efecto visual, nunca como confirmación de juego. No se requiere voz para este corte.

Para integrar el atlas: entregar rama/PR y HEAD exacto, SHA base y rutas modificadas; activos con procedencia y aprobación de Muse/EFE; fotogramas/rejilla por reposo, marcha y acción, pie/ancla, orientación, duración y alternativa estática; pruebas de carga fallida, movimiento reducido y cambio de fase/revisión durante el clip. Coordinar por [Issue #22](https://github.com/AI-Gen-AI/Sylzei-Play/issues/22); no se registra confirmación bilateral hasta recibir respuesta atribuible ni se mezcla un atlas no aprobado.

## Prueba manual para G5: PC e iPad físico

1. Dirección entrega el SHA y el build exactos. Entra por Mundo → Explorar en una partida ficticia. Elige Núcleo directamente: Max sigue en Entrada y señala el bloqueo. Intenta activar desde lejos: el núcleo sigue apagado y el portal oculto.
2. Con el escenario enfocado, prueba WASD y flechas, suelta las teclas y cambia de foco en movimiento. Acércate a la roca y a los bordes. En iPad, toca una zona libre y luego detrás de la roca; usa las flechas y destinos táctiles. Verifica rotación, suspensión/reanudación y salida durante un trayecto. No debe haber saltos ni llegadas atrasadas. No es obligatorio arrastrar.
3. Sigue Entrada → Sendero → Claro → Núcleo. Verifica marcha, orientación, pose de acción y cambio visible del núcleo. Pulsa Apagar núcleo para restaurarlo. El portal solo aparece en rango y con el núcleo activado. Prueba movimiento reducido y confirma que la animación se elimina sin bloquear el desplazamiento.
4. Ilumina el núcleo, sal, cambia de personaje o recarga. Comprueba que Max vuelve a Entrada y el núcleo no persiste. Compara las tablas de dos partidas, descontando solo la hora de última actividad que puede actualizar el shell al reanudar. Ninguna gana mérito, evidencia, inventario, progreso, presentaciones pendientes ni cambios en ledger por explorar.
5. Abre Max por su portal, sal y vuelve a entrar para comprobar reanudación. Prueba la exploración original y el relé de Nova. Comprueba Max C03, Nova V01, Retos y rejugado sobre este SHA, sin trasladar aceptaciones de otros candidatos.

## Entrega a Dirección e IT

No se publica ni se reserva infraestructura en este corte. Para el preview privado, IT recibe el ZIP y el manifiesto y verifica SHA-256 antes de extraer. Debe servir esos bytes por el acceso corporativo que Dirección confirme, con el documento `index.html` como fallback en `/jugar`, MIME correctos para JS/CSS y sin exposición a Internet. No sobrescribir el preview de #30 mientras G5 lo necesite para su validación separada. En PC e iPad físico, G5 debe verificar el SHA servido mediante el manifiesto del build, el acceso privado y la ruta `/jugar`; ninguna de esas comprobaciones se acredita con Chrome de autor.

## Evidencia de autor de este candidato

Código y árbol probados: `a09faa4a59f07a8fe5bb905a6031a1b406fb042c`. El HEAD final de entrega agrega esta documentación, capturas y logs, sin cambios de runtime, dependencias ni pruebas.

- Typecheck, build y verify:no-debug PASS; aviso de tamaño de chunk no bloqueante.
- 158/158 unitarias y Zod (36 esquemas, 116 núcleo y seis del adaptador; 11 de las 116 son de OpenCode y cinco cierran los gaps del motor).
- 87/87 en Chrome y 87 nombres únicos en seis tramos disjuntos; 5/5 focales. Un primer pase focal en el volumen de trabajo tuvo un fallo de arranque previo a abrir el juego (`Game entry did not load`); conservado en [`focal-first-startup.log`](logs/focal-first-startup.log). Se ejecutaron y aprobaron todos los tramos y las focales de nuevo desde un checkout limpio. La ejecución de referencia no se basa en reutilizar un resultado de otro SHA ni en excluir el caso de arranque.
- 46 solicitudes en smoke de producción, todas locales, cero fallos de red o excepciones; prueba P1, Max C03, Nova V01 y recarga. El ensayo de IT en loopback verificó el fallback de `/jugar`, HTML/JS/CSS exactos, MIME y rechazo de otro Host. No prueba Tailscale, VPS, Safari ni acceso independiente.
- Capturas inspeccionadas: [Max activando el núcleo, 1024 × 768](p1-max-core-1024.webp), [Max con reducción de movimiento, 768 × 1024](p1-max-reduced-768.webp) y [Nova intacta con reducción de movimiento](p1-nova-reduced.webp). Las medidas describen los viewports emulados, no el tamaño del recorte ni un iPad real.
- [Logs y cobertura](logs/coverage.log), [smoke](logs/production-smoke.log), [comprobación IT local](logs/preview-it-local.log), [manual operativo](Preview-IT.md).
