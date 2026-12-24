# GX04 P1e · Reanudar el rejugado y restaurar copias

Candidata privada `74ba3120915549fa4f63e1877393f518e2764f58`, sobre [P1d #41](https://github.com/AI-Gen-AI/Sylzei-Play/pull/41) `9401bba8690609360639d75452ce645874a29a42`. El origen de [GX03 #36](https://github.com/AI-Gen-AI/Sylzei-Play/pull/36), `e4e8cadcdded017171815511ece5cc91d72cb267`, no cambia. El cambio es local. No incluye servidor, despliegue, gasto ni ampliación de acceso.

## Qué cambia al jugar

- El rejugado genérico de Max y Nova vuelve al último punto **confirmado** del modo y recorrido correspondiente. Max recupera el resultado confirmado o el tablero correspondiente; Nova recupera la secuencia y las marcas de ayuda guardadas, sin abrir el panel de ayuda automáticamente. El estado de la aventura original y C03 narrativo se mantienen por separado. El reinicio explícito y los cambios confirmados se guardan antes de mostrarse. Un marcador antiguo o incompatible no se presenta como si fuera recuperable.
- Sigue habiendo un punto reemplazable por ranura y aventura. El punto indica si venía del recorrido completo o de un reto concreto; cambiar de modo no reanuda el otro. Confirmar un nuevo punto en el otro modo reemplaza el anterior. No guarda el borrador sin comprobar, posición/animación de paseo, panel abierto, aviso temporal ni métricas.
- Zei usa la misma fase narrativa guardada en Campo, el cierre directo y Mis Sylzei. En la ruta nueva reproducida, las tres pantallas muestran «Aplicación en práctica» y mantienen Comprender como la única etapa acreditada. Volver a cargar y abrir las vistas no cambia el estado. La sincronización automática de una colección que permanece abierta durante cambios en otra pestaña no se amplía en este incremento y requiere verificación de producto.

## Copia portable

La exportación usa **formato 2**, separado de la versión interna de la ranura, que sigue siendo 1. Incluye los puntos de rejugado migrables de la ranura elegida. Se comprueba que todas las filas pertenezcan a esa ranura y que las claves no se repitan; importar reemplaza los registros de la ranura de destino de una sola vez, incluido el punto de rejugado. Una validación o escritura fallida conserva el destino y deja las demás ranuras intactas. El contenido de un punto se comprueba de nuevo contra el recorrido al reanudar.

Las copias de formato 1 aún se leen y limpian los puntos anteriores del destino: esas copias no incluían rejugado. Las versiones antiguas de la app no deben usarse para leer una copia nueva de formato 2. No se incluyen los antiguos marcadores incompletos, borradores no confirmados, ubicación temporal, animaciones, ayudas abiertas o historial de pestañas. No se cambia la copia del progreso narrativo, aprendizajes, historial de ayuda existente o presentaciones pendientes. No descargar ni restaurar una partida personal para hacer QA.

## Revisión

[Vídeo](SYLZEI-GX04-P1E-Reanudar.mp4) · [Max PC](gx04-p1e-max-reanudado-1280x800.webp) · [Nova móvil](gx04-p1e-nova-reanudada-390x844.webp) · [Zei en Mis Sylzei](gx04-p1e-zei-collection-desktop.jpg) · [Guion G5](Guion-QA-G5.md) · [Procedimiento IT](Preview-IT.md) · [ZIP](SYLZEI-GX04-P1E-QA-74ba312.zip) · [Sumas](SHA256SUMS.txt).

Validación de autor: 175/175 unitarias, 98/98 en Chrome (17+17+16+16+16+16), 25/25 rutas de Nova, typecheck, build y sin depuración. El build exacto pasó 128 peticiones locales, 0 externas y 0 excepciones. No se probó Safari ni hardware físico. Se ejecutaron pruebas de recuperación exacta, ayuda, escritura fallida, separación de modos y ranuras, copia V1/V2, pertenencia/unicidad y reversión de ocho tablas. Las [dos pasadas iniciales](logs/) del bloque 6 se conservan: fallaron comprobaciones distintas en Nova. En N3 la prueba leía el estado tras un sondeo y podía llegar después del desplazamiento; el nuevo observador comprueba el botón desactivado durante un fotograma real de movimiento. Para el emisor, la prueba ahora espera que la posición esté dibujada y que el toque vaya al control real; no se añade un segundo toque automático. El ajuste no cambia Nova ni el paquete de producción (mismos hashes archivo a archivo). La revisión interna y G5 física son separadas, y el ZIP comprobado localmente no confirma una URL TLS remota.

No se han cambiado reglas de mérito, evaluadores, ledger canónico ni la política de Nova. El foco tras investigar, las pistas de ruta para VoiceOver y la instrucción táctil de Max quedan para P1f.
