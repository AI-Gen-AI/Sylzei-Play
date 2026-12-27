# Órdenes y caminos · tabla de 30 niveles (segunda versión)

Desarrollo (Instinct), 27/12/2026, para revisión de Dirección. Base `claude/friendly-goldberg-svinlp` @ `2557c2558139dc49a2712ab428f71ba441f2e453`. Versión corregida con las decisiones de Dirección del 27/12 y con AC-181.

**Qué es.** Los treinta niveles de la familia 3.6.2.02 / 3.6.7.06, con un caso de ejemplo por nivel y las comprobaciones que exige AC-181. Sigue siendo propuesta: Dirección aprueba o corrige.

**Qué no es.** No es código, ni pantalla, ni un cambio de motor. No fija puntos ni progresión.

## Lo que hace el carrito

Motor aceptado. El niño pone flechas en fila y suelta el carrito. Girar no cambia de casilla. Una caja o el borde lo paran antes de chocar, y se ve en qué paso.

Tres modos, con **el mismo gesto**: coger una pieza y ponerla en su sitio, tocando o arrastrando.

- **Construir:** las flechas van a la fila.
- **Reparar:** la fila viene puesta con un solo error; se cambia una orden o se quita una.
- **Predecir:** la pieza es una **bandera** y su sitio es una casilla del tablero. Se puede mover hasta pulsar el botón; después el carrito recorre la fila a la vista. Si choca, la bandera va donde se queda parado. En estos niveles **no se enseña la meta**: si estuviera a la vista, señalarla acertaría sin leer la fila. Al fallar sale otro caso del mismo nivel, porque el anterior ya enseñó la respuesta.

## Los tres tramos

De la [escalera aprobada](../niveles.md):

| Tramo | Niveles | Forma de pensar | En esta familia |
|---|---|---|---|
| 1 | 1–10 | Una sola regla | Llegar poniendo flechas |
| 2 | 11–20 | No dejarse despistar | Órdenes que sobran, salidas giradas, caminos que parecen buenos |
| 3 | 21–30 | Predecir antes de mirar | Poner la bandera donde acabará el carrito |

Los seis tableros de Biblioteca entran en los niveles 1 a 6 con las filas exactas de `ROUTES`, comprobadas contra su fuente por el programa. El 3 es un respiro declarado: pide una orden menos que el 2 porque estrena reparar.

## La tabla

| Nivel | Modo | Qué aparece de nuevo | Tablero de ejemplo | Órdenes | Giros | Fila | Comprobación |
|---|---|---|---|---|---|---|---|
| 1 | Construir | Tablero de Biblioteca: una fila recta, sin giros | E..* | 3 | 0 | FFF | — |
| 2 | Construir | Tablero de Biblioteca: una caja obliga a girar antes de seguir | ...* / E.#. | 6 | 2 | FLFRFF | — |
| 3 | Reparar | Tablero de Biblioteca: fila puesta con una orden equivocada. Respiro declarado | ..* / .#. / E.. | 5 | 1 | FFRFF | cambia la 3 (R → L) |
| 4 | Construir | Tablero de Biblioteca: la salida mira al sur | ...* / S.#. | 7 | 3 | LFLFRFF | — |
| 5 | Reparar | Tablero de Biblioteca: fila larga con un giro equivocado. Respiro declarado | ....* / E.#.. | 7 | 2 | FLFLFFF | cambia la 4 (L → R) |
| 6 | Construir | Tablero de Biblioteca: primer tablero de tres filas | E.#* / #... / .... | 8 | 3 | FRFLFFLF | — |
| 7 | Construir | Tres filas y una pared en medio del camino | E.#... / ..#... / .....* | 9 | 2 | FRFFLFFFF | — |
| 8 | Construir | Dos paredes y un hueco: hay más de un camino igual de corto | E....# / ..##.. / .....* | 9 | 2 | FFFFRFFLF | — |
| 9 | Reparar | El error está en medio de la fila | E.#... / .#.... / .....* | 9 | 3 | RFLLFFFFF | cambia la 3 (L → F) |
| 10 | Construir | Especial: cuatro filas, tres paredes y dos giros | E.#... / ..#... / ...#.. / .....* | 10 | 2 | FRFFFLFFFF | — |
| 11 | Construir | La salida mira al sur: el primer avance se aleja de la meta | S... / ...# / ...* | 6 | 1 | FFLFFF | — |
| 12 | Construir | La salida mira al oeste, con el borde a un paso | W... / .... / ..*. | 6 | 2 | LFFLFF | — |
| 13 | Construir | La salida mira al norte, contra el borde | N... / .... / ..*. | 6 | 2 | RFFRFF | — |
| 14 | Construir | El hueco está a la derecha: se avanza antes de bajar | E.... / ###.. / ....* | 7 | 1 | FFFFRFF | — |
| 15 | Reparar | Sobra una orden en medio de la fila | E.... / .#... / ....* | 8 | 2 | FFLFFRFF | quita la 3 |
| 16 | Construir | Dos pasillos parecidos: uno llega y el otro no | E..... / .##... / ..#... / .....* | 9 | 1 | FFFFFRFFF | — |
| 17 | Construir | El camino recto parece bueno y no llega | E..... / ..#### / .....* | 9 | 2 | FRFFLFFFF | — |
| 18 | Construir | El camino recto está tapado y el hueco no se ve de frente | E...... / ..####. / .....*. | 9 | 2 | FRFFLFFFF | — |
| 19 | Reparar | Sobra una orden al principio de la fila | E.#... / ..#... / .....* | 10 | 3 | FLRFFLFFFF | quita la 2 |
| 20 | Reparar | Especial: salida girada y una orden de más en medio | W..... / ..#... / .....* | 10 | 3 | LFLFLFFFFF | quita la 3 |
| 21 | Predecir (bandera) | Una fila corta que llega: la bandera va en la última casilla | E.* | 2 | 0 | FF | se para en (3, 1) · meta |
| 22 | Predecir (bandera) | Choca con una caja: la bandera va donde se queda parado | E.#. / .... / ..*. | 2 | 0 | FF | se para en (2, 1) · caja |
| 23 | Predecir (bandera) | Salida girada: el primer avance no lleva a la meta | S.... / ..... / ..*.. | 2 | 1 | RF | se para en (1, 1) · borde |
| 24 | Predecir (bandera) | Se queda corta: la bandera va donde se para | E..... / ...... / ..*... | 4 | 1 | FFRF | se para en (3, 2) |
| 25 | Predecir (bandera) | Un giro y llega: hay que seguir la fila de cabeza | E.... / ..... / ..*.. | 5 | 1 | FFRFF | se para en (3, 3) · meta |
| 26 | Predecir (bandera) | Sobra un avance al final: se pasa de largo | E.... / ..... / ...*. | 7 | 1 | FFFRFFF | se para en (4, 3) · borde |
| 27 | Predecir (bandera) | Lo para el borde, no una caja | N... / .... / ..*. | 7 | 2 | RFFFLFF | se para en (4, 1) · borde |
| 28 | Predecir (bandera) | Dos paredes y una fila larga que llega | E..... / ..##.. / .....* | 8 | 1 | FFFFFRFF | se para en (6, 3) · meta |
| 29 | Predecir (bandera) | Rodea una pared antes de llegar | E...# / ..##. / ....* | 8 | 2 | FRFFLFFF | se para en (5, 3) · meta |
| 30 | Predecir (bandera) | Especial: salida girada y fila larga que llega justo | W..... / ...#.. / .....* | 9 | 2 | LFFLFFFFF | se para en (6, 3) · meta |

Los tableros se leen por filas: `E`, `S`, `N` o `W` es la salida y hacia dónde mira; `*` es la meta; `#` es una caja; `.` es suelo. En los niveles 21 a 30 la meta existe en el caso pero la pantalla no la enseña. «Órdenes» mide la solución más corta que encuentra el motor, o la fila que se le da al niño cuando viene puesta. Los niveles 1 a 6 son fijos; del 7 al 30 el tablero de la tabla es un ejemplo de lo que debe generar el generador de ese nivel, no el nivel entero.

## Cómo se comprueba (AC-181)

`node packages/core/scripts/draft-route-ladder.mjs`, con el motor compilado:

1. **La novedad de cada fila se cumple en su caso.** Cada nivel lleva una comprobación ejecutable: la salida mira al sur, el camino recto no llega, hay más de un camino igual de corto, el plan mide nueve órdenes, el arreglo cae en la posición 3. Si el tablero cambia y la frase deja de ser cierta, el programa falla.
2. **Una estrategia que no mira el caso no gana.** En cada nivel de reparar se prueban cinco estrategias ciegas: cambiar la última, cambiar la primera, quitar la última, quitar la primera y quitar la penúltima. Ninguna resuelve ningún nivel. Además, los errores caen en cuatro posiciones distintas (2, 3, 4 y el final de la fila puesta), así que no hay un sitio fijo donde buscar.
3. **La dificultad no baja dentro de un tramo**, salvo el primer nivel y los respiros declarados. Se mide con órdenes y giros; los tramos 2 y 3 se ordenan por esa medida.
4. **Ningún caso repite tablero y respuesta de otro nivel.**
5. **Lo aprobado entra idéntico:** los seis tableros se comparan fila a fila y orden a orden con `ROUTES`.

Además, cada nivel de la segunda mitad declara un camino señuelo que parece bueno y no llega, y el programa comprueba que de verdad no llega.

## Lo que queda abierto

- **El 5 también mide menos que el 4.** Con las filas aprobadas, el 5 pide siete órdenes y dos giros y el 4 siete y tres. Como las filas no se tocan, lo declaro respiro igual que el 3. Si Dirección prefiere otra cosa, es su decisión, no un cambio mío.
- **El generador de cada nivel, del 7 al 30.** Esta tabla fija la idea y un ejemplo; el generador que produce casos distintos con la misma idea es el siguiente trozo, y su prueba es la batería común sobre los treinta.
- **Medición.** AC-179 y AC-165 se medirán sobre el motor de 30 niveles cuando exista. Aquí no se adelanta ningún resultado.
- **Progresión.** Nada: solo la política ratificada, Syl y Zei, y se paga por cerrar tramo.

## Qué falta para que esto se juegue

- Motor de la familia con `levels: 30` y generador por nivel, conservando los seis tableros aprobados.
- Pantalla con la bandera en el tramo 3 y sin meta a la vista.
- Batería común sobre los treinta y un caso dibujado por nivel en el PR.

Con la tabla aprobada, el siguiente trozo es el motor de 30 niveles sin pantalla.
