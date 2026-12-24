# GX04 P1e2 · Impedir que una pestaña obsoleta sobrescriba la práctica

Candidata privada `892dfa4b6696c044dd9814835a681216fc42680c`, sobre [P1e #42](https://github.com/AI-Gen-AI/Sylzei-Play/pull/42) `74ba3120915549fa4f63e1877393f518e2764f58`. El origen de [GX03 #36](https://github.com/AI-Gen-AI/Sylzei-Play/pull/36), `e4e8cadcdded017171815511ece5cc91d72cb267`, no cambia. Cambio local: sin servidor, despliegue, gasto ni ampliación de acceso.

## El defecto que corrige

La revisión interna de #42 encontró una pérdida de práctica confirmada: dos pestañas de la misma práctica podían confirmar desde el mismo prefijo y, al recargar, desaparecía la confirmación de una de ellas. Lo mismo ocurría con una pestaña abierta antes de importar una copia. No era sincronización entre pestañas: se escribía sin leer antes el punto ya confirmado.

## Qué cambia al jugar

- Abrir la práctica devuelve una **expectativa** del punto: ranura, aventura, recorrido, revisión local del punto y generación de importación de la ranura.
- Confirmar compara esa expectativa con el estado real **dentro de la misma transacción** de lectura y escritura, antes de guardar. Si no coincide, no se escribe nada y la práctica muestra un aviso con un botón «Abrir el punto guardado». No hay reintento a ciegas ni sobrescritura del punto confirmado.
- Importar una copia avanza una generación local de la ranura dentro de la transacción de importación existente, incluso si la copia no tiene punto de práctica o lo trae idéntico. Una página abierta antes de importar tampoco puede escribir encima.
- La recuperación explícita relee el punto guardado y continúa desde él. El borrador no comprobado se descarta; lo confirmado se conserva.
- Las revisiones son metadatos locales: no viajan en la copia portable. El formato 2 y la lectura del formato 1 no cambian, y las revisiones antiguas sin revisión local se comparan por su contenido completo.

## Qué no cambia

- No hay sincronización en vivo ni fusión entre pestañas: hay detección y recuperación. Un aviso obsoleto entre pestañas sigue siendo alcance de producto.
- Sigue habiendo un punto reemplazable por ranura y aventura. No cambia mérito, evaluadores, ledger canónico, narrativa, C03 narrativo, política de Nova ni el paquete portable.
- La protección de colisión de IDs globales de evidencia y presentaciones en el mismo origen se mantiene tal cual: es intencionada.

## Pruebas ejecutadas (Chrome real, IndexedDB real)

- Almacenamiento: importación con punto vacío e importación con punto idéntico invalidan una vista previa; la escritura obsoleta falla sin tocar ninguna tabla; la recuperación explícita guarda el paso nuevo; las revisiones locales no aparecen en la copia; una importación fallida no cambia la generación.
- Dos contextos: dos páginas independientes de la app comparten almacenamiento, reanudan el mismo prefijo y confirman; la segunda recibe el conflicto, no cambia lo guardado y se recupera con «Abrir el punto guardado». Una página abierta mientras se importa la misma copia tampoco escribe. Una recarga real conserva lo confirmado.
- Max C: recarga con el intento C sin comprobar (no se restaura el borrador, se conserva el puntero C y el cursor guardado no cambia) y recarga inmediatamente después de confirmar C (se restaura el resultado confirmado).
- A2 fallido en un rejugado con punto guardado: no se muestra la guía, el cursor y su revisión local no cambian y las ocho tablas quedan idénticas tras recargar.
- Suite completa por particiones 17+17+16+17+17+17 = 101 casos. Unitarias 21/21. typecheck, build y verificación sin depuración. Build exacto en producción: 120 peticiones locales, 0 externas, 0 violaciones, 0 excepciones.

## Dos fallos preexistentes, ajenos a este incremento

`P1 AC-01` («Clear terrain tap did not move Max») y `GX04 P1c exploration` («Existing portal did not open at the nucleus») fallan también en la base `74ba312` sin estos cambios, en el mismo entorno headless (comprobado apartando el cambio). No se tocan aquí; quedan para revisión de QA.

## Límites de esta entrega

- Sin Safari ni hardware físico; la revisión G5 es independiente.
- Sin origen TLS remoto: el ZIP se comprobó solo en local.
- **Sin vídeo MP4 en este incremento.** La evidencia son las pruebas reales y las capturas: [conflicto al importar](gx04-p1e2-conflicto-importacion.webp) y [Max C reanudado en móvil](gx04-p1e2-max-c-reanudada-390x844.webp), más las [sumas](SHA256SUMS.txt).
- No se publicó rama ni PR desde este entorno: falta la credencial de GitHub que usó P1e. El commit local es `892dfa4b6696c044dd9814835a681216fc42680c`.

[Guion G5](Guion-QA-G5.md) · [Procedimiento IT](Preview-IT.md) · [ZIP](SYLZEI-GX04-P1E2-QA-892dfa4.zip) · [Ficheros](FILES-SHA256.txt)

## Vídeo del conflicto entre pestañas

[Ver vídeo de 35 s](SYLZEI-GX04-P1E2-Conflicto-892dfa4.mp4). Build de producción exacto `892dfa4b6696c044dd9814835a681216fc42680c`. Dos contextos de Chrome del mismo origen abren la práctica desde un núcleo guardado. B confirma el canal A. A intenta confirmar el canal B desde un punto anterior, ve el conflicto y abre el punto confirmado. El canal A reaparece y sigue guardado tras recargar. El ensayo registra 66 peticiones locales, ninguna externa y 0 excepciones. El primer intento de captura tenía una comprobación heredada de contenido de Max que no aplica a este ensayo de Nova; se conserva la traza junto a la repetición válida.
