# DP-04 — Mundo, mapa y viajes — contrato de producto v0.5.1

09/12/2026. Aprobación de Presidencia en la conversación de Dirección de Sylzei: mapa principal y movilidad híbrida (caminos, viaje regional y viaje rápido). [Orden previa #22](https://github.com/AI-Gen-AI/Sylzei-Play/issues/22#issuecomment-7566464656). Esta especificación concreta la implementación; revisión técnica, artística y QA independiente pendientes. No autoriza gasto, publicación, nuevas reglas de dominio ni alterar canon.

## Referencias y alcance

- [Mitología, capítulo XVIII, adenda aprobada 04/12/2026](https://docs.google.com/document/d/1NKLAbZ7FF7cHHNvNrhSHGYqcF87rhWZKfvWFabgRa4g/edit): caminos vivos para recorridos físicos; corrientes Syl entre territorios; Sinapsis internas hacia regiones remotas, ocultas o dimensionalmente separadas. Gran Árbol y Ciudadela en corazón central; Campo de los Ensayos dentro de Llanuras de la Práctica. No fijar coordenadas, escalas, distancias, conexiones particulares ni fronteras como hechos canónicos.
- [SYL-PLAY-03 v0.2](https://docs.google.com/document/d/10fiO_hFsnxSE1RmYxIN8fUxbBYaYz_1zTBcyXXoIRqQ/edit): control directo y exploración progresiva. [Contrato dual previo](first-increment.md) conserva reglas de aprendizaje, A2, persistencia, protagonistas y calidad.
- [Activos](../../canon/web-preview-assets.json): SYL-NEX-01 es panorámica maestra aprobada, derivado web PREVIEW_ONLY (1600×900, 550888 bytes). Usar el activo real, no paisaje genérico ni tarjetas que lo oculten. SYL-CIU-01, SYL-LLA-01/02 y SYL-ARB-01 para detalle local. G4 coteja composición y hotspots con referencias individuales. Los puntos en pantalla son coordenadas de interfaz, no geografía ratificada.
- Mantener Max N1–N5 y Nova N1–N4 candidatos, ambos accesibles desde el inicio. Mantener historias individuales, exploración compartida fuera de misión, tres slots locales. No reescribir R1/R2, Dexie, motor, persistencia narrativa, recompensas ni animación DP-03.

## Flujo P0 — entrega mínima que se pueda jugar

Jugar → (solo si primera entrada sin selección válida: continuar una partida existente o crear una; aviso breve de almacenamiento local) → Mundo → elegir región → misión disponible o retomar → escena existente → Mundo.
Si existe último slot válido, ir directamente a Mundo; conservar la selección explícita de partida desde Configuración. Si hay partidas anteriores pero no una selección válida, ofrecer continuarlas, no elegir o sobrescribir silenciosamente. Si hay error de lectura, mostrar recuperación/reintento; nunca confundirlo con ausencia de partidas. No omitir el gesto explícito cuando sea necesario para activar audio. Mantener avisos de pérdida local/backup accesibles en Configuración y cuando sean pertinentes, no sobre el mapa.

Composición: panorama interactivo protagonista, barra pequeña de navegación (Mundo, Mis Sylzei, Colección, Diario, Configuración; agrupar subfunciones si no están implementadas). En escritorio, detalle contextual lateral no modal cuando sea viable; en móvil, panel inferior no obstructivo. No mostrar botones falsos para funciones futuras. Hotspots HTML accesibles sobre fondo con proporción original o encuadre controlado; evitar recorte que deje inaccesibles destinos; ofrecer acceso equivalente en lista compacta, foco visible, teclado y toque. Zoom/paneo solo si aporta valor, nunca únicos modos de acceso.

Destinos iniciales:
- Ciudadela Central: Nova, misión El relé de la Ciudadela; acceso a aventura persistente al integrar #25.
- Llanuras de la Práctica: Max, Campo de los Ensayos y Núcleo Latente de Simetría; acceso a aventura existente.
- Gran Árbol y restantes regiones canónicas: presencia visual o punto informativo si aprobado; marcar futuras zonas como «Por descubrir» sin prometer juego inexistente ni sugerir que se desbloquean por una condición todavía no definida.

Estado de cada misión: DISPONIBLE (sin inicio), EN_CURSO (progreso guardado), COMPLETADA (cierre guardado); error/lectura pendiente por separado. Derivar del slot activo y fuentes narrativas existentes, no duplicar ni inventar progreso. Mostrar reanudación, no obligar a repetir la historia. Si hay PendingPresentation de Max, respetar su reanudación atómica; no descartar silenciosamente borradores temporales. Completar misión con ayuda no acredita automáticamente dominio/evolución ni bloquea otra aventura. Retorno directo desde una región o misión.

## Movilidad P1 — aprobada como dirección de producto, parámetros de diseño revisables

- Caminos vivos: en una escena local, seleccionar destino transitable con clic/toque; teclado mediante foco y flechas/WASD cuando no interfieran con otros controles. Mostrar objetivo/camino y movimiento finito del Sylzei. Correr opcional (control explícito accesible, no depender de doble toque). Colisión/waypoints restringen desplazamiento; no cruzar objetos ni confundir gesto con activación. Los estados de movimiento son presentación; investigar/activar exige acción real y feedback del juego. Reutilizar exploración #18, activos #27/DP-03 y fallback estático. No migrar framework.
- Corrientes Syl: seleccionar destino habilitado entre territorios; recorrido simbólico o transición breve de energía, omisible desde el primer viaje; acceso directo a aventura como alternativa. Sin esperar minutos ni consumir moneda. Duración orientativa de animación 1–3 s como objetivo UX de prueba, no ley del universo. No inventar una conexión concreta si no la confirma arte/canon.
- Sinapsis internas: viaje rápido hacia destinos remotos/ocultos/dimensionales cuando su acceso y conexión estén aprobados; no poder personal ni requisito previo para las dos aventuras iniciales. Retorno a un destino ya habilitado sin repetir un recorrido. No coste ni pérdida por ausencia.

Contrato de presentación de viaje: AT_REST → DESTINATION_SELECTED → TRAVELLING → ARRIVED; CANCELLED/FAILED recuperan origen y opción de reintentar. Antes de iniciar: validar slot, destino y acceso; si no está disponible, informar sin mutar progreso. Si se selecciona otro destino, cancelar la animación anterior o impedir doble confirmación; al saltar, llegar una vez. Movimiento reducido usa llegada directa/sin destello; navegación alternativa no depende de la animación. Si falla la imagen o el atlas, usar indicador de personaje estático y enlace funcional. Si se sale o recarga durante viaje, recuperar último destino confirmado o Mundo, sin conceder una llegada/evidencia falsa. No introducir persistencia de coordenadas, tiempo real o física abierta en P0. El modo P1 no es prerrequisito de aceptación funcional P0.

## Criterios de aceptación / casos de prueba de diseño (no ejecutados)

| AC / TC | WBS | Evidencia esperada |
|---|---|---|
| AC-WORLD-01 / TC-W01 | 3.3.1.01/.02, 3.3.6.01 | En dispositivo nuevo, primera entrada clara; elegir/crear slot sin datos personales. Reabrir entra al último válido; cambiar slot muestra su progreso, no lo sobreescribe. Error de lectura recuperable. |
| AC-WORLD-02 / TC-W02 | 3.3.1.03/.04, 3.3.6.01 | Mapa real como vista principal; Max/Nova visibles y accesibles con un toque/clic/tecla en hotspot y acción contextual; no cuatro tarjetas dominantes. Cualquier destino futuro no jugable está identificado y no inicia una misión ficticia. |
| AC-WORLD-03 / TC-W03 | 3.3.6.01/.02 | Abrir Max, guardar avance, volver, abrir Nova, guardar prefijo, volver y recargar; ambos estados correctos; aislamiento entre slots, protección de borrador y A2/PendingPresentation intactos. Progreso de Nova narrativo, no dominio. |
| AC-WORLD-04 / TC-W04 | 3.1.5.03, 4.1.4.02 (P1) | Clic/toque/teclado inicia desplazamiento visible hasta punto válido; reposo al llegar, cancelación/reselección, fallback estático. No activar objeto por caminar. |
| AC-WORLD-05 / TC-W05 | 3.1.5.03 (P1) | Viaje de conexión habilitada, omitir, cambiar destino, fallo de carga y recarga; llegada única, sin coste/avance pedagógico. Sinapsis no concede acceso a destino no habilitado. |
| AC-WORLD-06 / TC-W06 | 5.1.6.01/.02 | Revisión de autor y G5 separadas; escritorio (1024+ CSS px), móvil 320/390 px, teclado, zoom, contraste, toque, audio apagado y movimiento reducido. Prueba física iPhone/iPad y recorrido interno adulto sin instrucciones; no inferir disfrute/aprendizaje de menores. |

Propuesta de objetivo UX P0: una vez elegido el slot, identificar ambas regiones y llegar a cualquiera de las dos aventuras en máximo dos decisiones desde Mundo; ninguna navegación innecesaria. Medirlo en una prueba real, no declararlo cumplido por esquema. P1 requiere revisión de arte y canon de conexiones antes de declarar mapa final.

## Entrega y responsables

G1: rebasar contrato sobre trabajo vigente #24–27/DP-03, estimar y coordinar una sola línea de integración, revisar la Definition of Ready. G3: componente de mapa y navegación de app existente; mantener callbacks de guardado y rutas, adaptar E2E sin eliminar aserciones de aislamiento. G4: composiciones, hotspots, regiones, cuerpo/sprites reutilizables; no gastar créditos. G2: proveer estados narrativos veraces y futura regla declarativa de desbloqueo; no definir umbrales u orden de otros Sylzei sin aprobación separada. G5: validar contra los casos y regresión integrada. Dirección de Producto: aceptar claridad e inmersión con capturas/recorrido real.

No fusionar ni desplegar al público por esta aprobación; conservar gates existentes. Prioridad P0 mapa funcional sin exigir locomoción avanzada. Mantener mejoras de las aventuras Max/Nova y DP-03 en paralelo cuando no haya conflicto.
