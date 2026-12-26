# Maqueta 3 · referencia de experiencia

Capturas del recorrido que aprobó Presidencia como demostración el 25/12/2026. Sirven para el corte B y parte del C. Se copia **el recorrido y la claridad**, no el código ni las medidas exactas. Los textos y las voces buenos son los de `apps/web/src/content/torre`, que van por delante de la maqueta.

Arte de uso interno: no se publica ni se lleva a `apps/web` sin pasar por Arte y canon (G4).

| Captura | WBS | Qué tiene que notar el niño |
|---|---|---|
| [01 Inicio](01-inicio.webp) | 3.4.1.01 | Dos héroes grandes. Tocar uno es empezar; no hay otro botón que decidir |
| [02 Destino](02-destino.webp) | 3.4.2.01 | «Tú» encima de su héroe, un solo sitio encendido con flecha y una frase que dice adónde ir |
| [03 Ejemplo](03-ejemplo.webp) | 3.4.3.02 | Se ofrece aprender con una fácil o saltárselo, sin que saltar parezca peor |
| [04 Dos ideas](04-dos-ideas.webp) | 3.4.3.01 | Cada idea se dibuja sobre las piedras mientras se dice |
| [05 Predecir](05-predecir.webp) | 3.4.3.01 | Antes de destapar se dice qué se espera; cada opción lleva el nombre de quien lo cree |
| [06 Construir](06-construir.webp) | 3.4.3.01 | El hueco activo está marcado y las piezas quedan debajo, grandes y a mano |
| [07 Respuesta lista](07-respuesta-lista.webp) | 3.4.3.01 | La voz de Static tiene otro color. Aceptarla no castiga: se ve que falla y se puede mirar |
| [08 Nulls](08-nulls.webp) | 3.4.4.01 | Una decisión de historia, sin acierto ni error |
| [09 Mis Sylzei](09-mis-sylzei.webp) | corte C | Los que faltan son una pregunta, no un candado |
| [10 Canción](10-cancion.webp) | corte C | Nivel visible, oírla otra vez y pista siempre a mano |
| [11 Móvil](11-movil.webp) | todas | A 390×844: una flecha en el borde cuando el destino queda fuera de la vista |

## Cómo se comporta

- El héroe camina hasta el sitio y el reto empieza al llegar, no al tocar.
- El globo sale junto a quien habla, tiene botón para oírlo otra vez y espera un toque. No hay textos que se vayan solos.
- Al entrar en un reto la cámara se acerca a las piedras; al terminar vuelve a la escena, que ha cambiado.
- Los puntos suben con un aviso pequeño donde se han ganado. Nunca tapan la acción siguiente.
- Con movimiento reducido no hay cámara ni pasos: se aparece en el sitio.

## Defectos que no hay que copiar

1. Los tres personajes se tapan entre sí al reunirse. Cada uno necesita su sitio; el protagonista, delante y con un hueco claro.
2. Las etiquetas de los sitios quedan encima del héroe cuando llega. Deben ocultarse al llegar.
3. En móvil el héroe se sale del encuadre en la escena de la pantalla «Listo».
4. En móvil las piedras quedan pequeñas en la fila de seis; hay sitio de sobra debajo para agrandarlas o partirlas en dos filas de tres.

## Código de la maqueta

En [codigo/](codigo/) está el código de la última versión, para mirar cómo se resolvió algo. Es desechable: sin tipos ni pruebas, y sin las imágenes ni los audios, así que no arranca. **No se copia a `apps/web`.** Lo más útil de `juego.js`:

| Qué | Busca |
|---|---|
| Camino por las zonas de suelo, sin atravesar lo que no se pisa | `pisa`, `recta`, `cerca`, `ruta`, `anda`, `mueve` |
| Cámara que encuadra una zona sin enseñar bordes | `mide`, `encuadra`, `bucle` |
| Sonido en iPad: se despierta con el primer toque | `dice`, `chiton` |
| Rastro de luz y aviso si el niño se queda parado | `guia`, `siguiente`, `ensena1` |
| Mapa de cerca, arrastre y «Ver todo» | `mapa`, `viaja`, `camina` |
