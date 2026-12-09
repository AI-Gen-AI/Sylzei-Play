# Primer incremento dual — contrato de producto y experiencia

Referencia: #22 (alcance aprobado), #9 (UX), #14 (colección), #13/#15/#17/#18/#19–21 (entregas). WBS v0.5: 1.2.4.02, 3.1.5.01/.02, 3.3.6.01/.02, 4.1.4.01, 5.1.6.01/.02. **Diseño propuesto por Dirección de Producto; revisión técnica y de canon pendiente.** No altera exactitud del motor, no implica ratificación pedagógica de Nova ni publicación.

## Reparto
Dirección de Producto: Game Design, UX/UI, dirección artística, decisión de prioridad y aceptación de experiencia. G1/integrador: plan y contratos técnicos, asignación nominal, PR e integración. G2: contenido/motor. G3: frontend, interacción, narrativa y persistencia de aplicación. G4: activos/animación/audio. G5: QA independiente. Dos líneas de escena, una plataforma. Los cambios se tramitan mediante PR pequeñas, con evidencia y decisión de producto; no duplicar repositorio ni agentes.

## Max — reconstrucción visible (primer corte)
- Mantener aventura N1–N5 y lógica R1. Elegir una escena de construcción/reparación existente; convertir piezas y tablero en objetos de mundo coherentes con canon (cristales, filamentos, núcleo). Mostrar objetivo dentro de la escena, permitir elegir/mover/retirar y deshacer con toque o teclado. Max participa con acción/reacción visible tras la decisión del jugador; la evaluación exacta sigue en el core. Si falta activo canónico, usar recurso provisional etiquetado, no declarar sprite final.
- La pista explica el patrón antes de ofrecer una solución; A2 se registra antes de revelar. El éxito cambia el estado visible del escenario; error no resta progreso. Retomar partida y mantener rutas guiada y autónoma. No rediseñar el resto de N1–N5 antes de probar esta escena.

## Nova — laboratorio/relé de la Ciudadela (primer corte)
- Partir de CausalRelayCanvas y #21; preservar ambos órdenes válidos A/B, núcleo antes de ambos, emisor tras ambos. El relé es una red ficticia de dependencias, no una simulación eléctrica real. No añadir reglas físicas no verificadas.
- Objetivo comprensible: restablecer la conexión. Un toque/tecla en un dispositivo hace que Nova se acerque o reaccione, y muestra qué dispositivo puede funcionar y qué falta. Proponer transición de energía a través de enlaces satisfechos y estados visuales inactivo/preparado/conectado/bloqueado; no presentar como conectado un módulo meramente elegido ni energizar un enlace cuya dependencia no se cumple. Si el diseño introduce feedback inmediato, distinguir selección/inspección de intento evaluado y revisar con G2 la clasificación de ayuda/evidencia; no regalar autonomía por guía.
- El usuario experimenta, deshace, recibe una explicación causal contextual y vuelve a intentar. Mantener ambos órdenes válidos; no obligar a memorizar una lista. Acción principal sobre el escenario, no sobre un formulario de botones. Cierre visible cuando el motor confirma éxito; sonido opcional, texto/forma además de color, reducción de movimiento, salida disponible.
- Primera aventura completa: entrada narrativa, al menos un reto R2 con variante de transferencia revisada (si aún no hay política de dominio, conservar el resultado de historia sin acreditación), cierre y regreso al Nexo, retoma persistente por personaje/slot. A2 irreversible antes de revelar; no otorgar evolución Nova hasta aprobar matriz de aprendizaje y activos. Preparar contenido y feedback en paralelo; no bloquear la mejora visual por falta de ratificación de umbrales.

## Plataforma y colección
Selección Max/Nova desde nueva partida; regreso y reanudación de cualquiera sin contaminar estados. Reusar core, catálogo y almacenamiento existentes; confirmar rutas y esquemas antes de programar. Los demás Sylzei pueden mostrarse como descubrimientos futuros sin fijar orden o poder; el desbloqueo efectivo requiere contrato y canon aprobados. Separar historia, conocimiento/evolución y colección. El recuerdo provisional de Max ya existe; conservar idempotencia e independencia de slot. No prometer colecciones nuevas sin arte/reglas. No introducir registro, datos de menores, compras, telemetría externa, nuevas dependencias, gasto o publicación.

## Criterios observables (SDD para revisión técnica)
| ID | Escenario y resultado esperado |
|---|---|
| AC-DUAL-01 | Desde partida nueva, elegir ambos; avanzar, volver, alternar, recargar. Retomar cada aventura y conservar progreso; otra partida aislada. |
| AC-DUAL-02-M | Completar escena R1 con acierto/error y corrección; Max reacciona al resultado, piezas exactas; sin instrucciones externas, con toque/teclado. |
| AC-DUAL-02-N | Intento emisor antes de canales: dependencia incumplida visible sin falso verde. Núcleo→A→B→emisor y núcleo→B→A→emisor completan. Inspección/reintento no acredita por sí; explicación contextual, enlaces coherentes, retorno y cierre. Ver en escena, no solo aserciones. |
| AC-DUAL-03 | Fallo de escritura, reentrada, A2, evento repetido, ruta guiada y autónoma: guardar antes de mostrar, sin crédito duplicado ni evolución pasiva, sin perder logros. |
| AC-DUAL-04 | Colección: conservar primer recuerdo por cierre confirmado, único por slot; sin efecto pedagógico ni penalización. Desbloqueo posterior no habilitado hasta reglas y activos aprobados. |
| AC-DUAL-05 | Revisar diff y pruebas R1/R2, navegador, accesibilidad y rendimiento. Probar iPhone e iPad físicos, incluyendo lectura y toque, sonido desactivado, movimiento reducido, pausa/retoma. Captura/vídeo de los dos recorridos; revisión independiente G5 y aceptación de producto separadas. |

Criterio de Dirección: un jugador nuevo identifica objetivo y primera acción sin que un adulto le dicte una secuencia; comprobar con recorrido de adulto interno sin instrucción previa. No declarar aprendizaje/disfrute de niños a partir de pruebas automatizadas. Ninguna prueba con menores sin protocolo/consentimiento y revisión apropiada. La prueba física y el feedback real son pendientes. 

## Entrega inmediata de ejecución
1. Confirmar rama/PR activas y qué partes existentes satisfacen los contratos. No repetir #18 ni #21.
2. Presentar una mejora pequeña de cada escena en paralelo, con arte disponible y decisión de diseño visible. G2 preparar contrato Nova persistente; G4 inventario de activos.
3. Entregar PR, criterios revisados, resultados reales (RED/GREEN/regresión cuando aplique), vídeo/captura y enlace de preview interna existente si autorizado. Dirección de Producto valora antes de aumentar número de juegos. No despliegue nuevo ni gasto.