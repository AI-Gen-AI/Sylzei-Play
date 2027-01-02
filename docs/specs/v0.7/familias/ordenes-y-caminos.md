# Órdenes y caminos · tabla de 30 niveles (tercera versión)

Desarrollo (Instinct), 27/12/2026, para revisión de Dirección. Base `claude/friendly-goldberg-svinlp` @ `d3a1da6`. Tercera versión: aplica la revisión del PR #60 (errores de reparar repartidos, bandera de la esquina, filas repetidas, frases que su tablero no cumplía y comprobación propia en predecir).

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

## Cambios de esta versión (revisión del PR #60)

- **Reparar.** El 3 se queda como está, porque es tablero aprobado. El 9 pasa a la segunda orden, el 15 a la sexta y el 20 a la cuarta: ninguna posición se repite más de dos veces y una cae en la segunda mitad de la fila.
- **Predecir.** La meta de 27, 28, 29 y 30 ya no cae en la esquina de abajo a la derecha. Poner la bandera ahí acierta solo el 21, que presenta el gesto, y nunca el 30.
- **Filas repetidas.** El 7 y el 17 cambian de tablero, y el programa comprueba que dentro de un tramo no se repite ninguno.
- **Frases que su tablero no cumplía.** El 11 ahora dice lo que pasa: hay que girar antes de acercarse. El 26 se pasa de largo de verdad, con la meta lejos del borde.
- **La comprobación de la novedad en predecir.** Cada fila de predecir verifica su frase con el motor: se pasa de largo, se queda corta, lo para el borde o llega.

## La tabla

| Nivel | Modo | Qué aparece de nuevo | Tablero de ejemplo | Órdenes | Giros | Fila | Comprobación |
|---|---|---|---|---|---|---|---|
| 1 | Construir | Tablero de Biblioteca: una fila recta, sin giros | E..* | 3 | 0 | FFF | — |
| 2 | Construir | Tablero de Biblioteca: una caja obliga a girar antes de seguir | ...* / E.#. | 6 | 2 | FLFRFF | — |
| 3 | Reparar | Tablero de Biblioteca: fila puesta con una orden equivocada. Respiro declarado | ..* / .#. / E.. | 5 | 1 | FFRFF | cambia la 3 (R → L) |
| 4 | Construir | Tablero de Biblioteca: la salida mira al sur | ...* / S.#. | 7 | 3 | LFLFRFF | — |
| 5 | Reparar | Tablero de Biblioteca: fila larga con un giro equivocado. Respiro declarado | ....* / E.#.. | 7 | 2 | FLFLFFF | cambia la 4 (L → R) |
| 6 | Construir | Tablero de Biblioteca: primer tablero de tres filas | E.#* / #... / .... | 8 | 3 | FRFLFFLF | — |
| 7 | Construir | Tres filas y una pared en medio del camino | E.#... / ..#..# / .....* | 9 | 2 | FRFFLFFFF | — |
| 8 | Construir | Dos paredes y un hueco: hay más de un camino igual de corto | E....# / ..##.. / .....* | 9 | 2 | FFFFRFFLF | — |
| 9 | Reparar | El error está en medio de la fila | E.#... / .#.... / .....* | 9 | 3 | RLFLFFFFF | cambia la 2 (L → F) |
| 10 | Construir | Especial: cuatro filas, tres paredes y dos giros | E.#... / ..#... / ...#.. / .....* | 10 | 2 | FRFFFLFFFF | — |
| 11 | Construir | La salida mira al sur: hay que girar antes de acercarse a la meta | S... / ...# / ...* | 6 | 1 | FFLFFF | — |
| 12 | Construir | La salida mira al oeste, con el borde a un paso | W... / .... / ..*. | 6 | 2 | LFFLFF | — |
| 13 | Construir | El hueco está a la derecha: se avanza antes de bajar | E.... / ###.. / ....* | 7 | 1 | FFFFRFF | — |
| 14 | Construir | La salida mira al norte, contra el borde | N.... / ..... / ...*. | 7 | 2 | RFFFRFF | — |
| 15 | Reparar | Sobra una orden en medio de la fila | E.... / .#... / ....* | 8 | 2 | FFFFRLFF | quita la 6 |
| 16 | Construir | Dos pasillos parecidos: uno llega y el otro no | E..... / .##... / ..#... / .....* | 9 | 1 | FFFFFRFFF | — |
| 17 | Construir | El camino recto parece bueno y no llega | E..... / ..#### / .....* | 9 | 2 | FRFFLFFFF | — |
| 18 | Construir | El camino recto está tapado y el hueco no se ve de frente | E...... / ..####. / .....*. | 9 | 2 | FRFFLFFFF | — |
| 19 | Reparar | Sobra una orden al principio de la fila | E.#... / ..#... / .....* | 10 | 3 | FLRFFLFFFF | quita la 2 |
| 20 | Reparar | Especial: salida girada y una orden de más en medio | W..... / ..#... / .....* | 10 | 3 | LFFRLFFFFF | quita la 4 |
| 21 | Predecir (bandera) | Una fila corta que llega: la bandera va en la última casilla | E.* | 2 | 0 | FF | se para en (3, 1) · meta |
| 22 | Predecir (bandera) | Choca con una caja: la bandera va donde se queda parado | E.#. / .... / ..*. | 2 | 0 | FF | se para en (2, 1) · caja |
| 23 | Predecir (bandera) | Salida girada: el primer avance no lleva a la meta | S.... / ..... / ..*.. | 2 | 1 | RF | se para en (1, 1) · borde |
| 24 | Predecir (bandera) | Se queda corta: la bandera va donde se para | E..... / ...... / ..*... | 4 | 1 | FFRF | se para en (3, 2) |
| 25 | Predecir (bandera) | Un giro y llega: hay que seguir la fila de cabeza | E.... / ..... / ..*.. | 5 | 1 | FFRFF | se para en (3, 3) · meta |
| 26 | Predecir (bandera) | Sobra un avance al final: se pasa de largo | E..... / ....*. / ...... | 7 | 1 | FFFFRFF | se para en (5, 3) |
| 27 | Predecir (bandera) | Dos paredes y una fila larga que llega | E..... / ..##.. / ....*. | 7 | 1 | FFFFRFF | se para en (5, 3) · meta |
| 28 | Predecir (bandera) | Lo para el borde, no una caja | N... / .... / ..*. | 7 | 2 | RFFFLFF | se para en (4, 1) · borde |
| 29 | Predecir (bandera) | Rodea una pared antes de llegar | E...# / ..##. / ...*. | 7 | 2 | FRFFLFF | se para en (4, 3) · meta |
| 30 | Predecir (bandera) | Especial: salida girada y fila larga que llega justo | W..... / ...#.. / ...*.. | 7 | 2 | LFFLFFF | se para en (4, 3) · meta |

## Cómo se comprueba (AC-181)

`node packages/core/scripts/draft-route-ladder.mjs`, con el motor compilado:

1. **La novedad de cada fila se cumple en su caso.** Cada nivel lleva una comprobación ejecutable: la salida mira al sur, el camino recto no llega, hay más de un camino igual de corto, el plan mide nueve órdenes, el arreglo cae en la posición que dice la fila. Si el tablero cambia y la frase deja de ser cierta, el programa falla.
2. **Una estrategia que no mira el caso no gana.** En cada nivel de reparar se prueban cinco estrategias ciegas: cambiar la última, cambiar la primera, quitar la última, quitar la primera y quitar la penúltima. Ninguna resuelve ningún nivel. Los errores de reparar caen en cuatro posiciones distintas (la 2, la 3, la 4 y la 6) y ninguna se repite más de dos veces, con una en la segunda mitad de la fila. En predecir se prueba además poner la bandera en la esquina de abajo a la derecha: acierta un solo nivel, el 21, que presenta el gesto, y nunca el 30.
3. **La dificultad no baja dentro de un tramo**, salvo el primer nivel y los respiros declarados. Se mide con órdenes y giros; los tramos 2 y 3 se ordenan por esa medida.
4. **Ningún caso repite tablero y respuesta de otro nivel,** y dentro de un tramo no se repite el tablero.
5. **Lo aprobado entra idéntico:** los seis tableros se comparan fila a fila y orden a orden con `ROUTES`.

Además, cada nivel de la segunda mitad declara un camino señuelo que parece bueno y no llega, y el programa comprueba que de verdad no llega. En predecir, la frase de cada fila también se comprueba: donde dice «se pasa de largo», la fila sin el último avance llega y con él no se queda en la meta; donde dice «se queda corta», no llega; y donde dice «lo para el borde», el obstáculo es el borde y no una caja.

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

## Revisión del 29/12 (Desarrollo, para Dirección)

**Predecir: tres casos por nivel, con respuestas distintas (decisión 4).** El primer caso de cada nivel
es el de la tabla aprobada; los otros dos son la misma fila con otro final, y cada uno se para en una
casilla distinta. Al fallar se juega otro caso del mismo nivel, así que el anterior no enseña la
respuesta. La pista en predecir tiene tres pasos: mira la fila, la casilla donde acaba el carrito, y
suelta el carrito; con el intento ya cerrado, la pista es pasar a otro caso.

| Nivel | Tablero | Caso 1 | Caso 2 | Caso 3 |
|---|---|---|---|---|
| 21 | E.* | FF a (2,0) | RFF a (0,0) | FRFF a (1,0) |
| 22 | E.#. / .... / ..*. | FF a (1,0) | RFF a (0,2) | LFF a (0,0) |
| 23 | S.... / ..... / ..*.. | RF a (0,0) | LRF a (0,1) | LFRF a (1,1) |
| 24 | E..... / ...... / ..*... | FFRF a (2,1) | FFRFF a (2,2) | FFRFRFF a (0,1) |
| 25 | E.... / ..... / ..*.. | FFRFF a (2,2) | FFRFFRFF a (0,2) | FFRFFLFF a (4,2) |
| 26 | E..... / ....*. / ...... | FFFFRFF a (4,2) | FFFFRFFLFF a (5,2) | RFFFFRFF a (0,2) |
| 27 | E..... / ..##.. / ....*. | RFFFFRFF a (0,2) | RRFFFFRFF a (0,0) | FRFFFFRFF a (1,2) |
| 28 | N... / .... / ..*. | RFFFLFF a (3,0) | LRFFFLFF a (0,0) | RFRFFFLFF a (1,2) |
| 29 | E...# / ..##. / ...*. | FRFFLFF a (3,2) | FRFFLFFF a (4,2) | FRFFLFFFLF a (4,1) |
| 30 | W..... / ...#.. / ...*.. | LFFLFFFF a (4,2) | LFFLFFFFF a (5,2) | LFFLFFFFLFF a (4,0) |

Dos niveles seguidos no comparten respuesta (revisión del 28/12). Por eso el 27 y el 30 cambian la fila
de su caso aprobado: antes el 27 se paraba en (4,2) como el 26 y el 30 en (3,2) como el 29. El tablero es
el mismo; lo que cambia es la fila con la que se abre el caso, que ahora se para en otra casilla. Los casos
extra de cada nivel tampoco repiten la parada del nivel anterior.

Las casillas son columna y fila contadas desde cero, como en el motor.

**Niveles 7 a 20: hasta dónde se mira (decisión 3).** Sin subir el tope de 50.000 estados de la batería,
en esos catorce niveles se recorren todas las filas que se construyen añadiendo órdenes, que todavía
pueden llegar y que no pasan de dos órdenes más que la solución corta. De cada fila se prueba cambiar una
orden, quitar una y soltar el carrito. Lo mirado, por nivel:

| Nivel | Filas miradas | Hasta |
|---|---|---|
| 7 | 283 | 11 órdenes |
| 8 | 416 | 11 órdenes |
| 9 | 140 | 11 órdenes |
| 10 | 356 | 12 órdenes |
| 11 | 102 | 8 órdenes |
| 12 | 111 | 8 órdenes |
| 13 | 107 | 9 órdenes |
| 14 | 146 | 9 órdenes |
| 15 | 128 | 9 órdenes |
| 16 | 187 | 11 órdenes |
| 17 | 283 | 11 órdenes |
| 18 | 293 | 11 órdenes |
| 19 | 155 | 12 órdenes |
| 20 | 178 | 12 órdenes |

El tope de cada nivel es la solución corta más dos órdenes. La hoja de dificultad lleva esta frase.

## Revisión del 30/12: la segunda pista dice qué orden poner

Dirección cambia AC-193: la primera pista dice **dónde mirar** y la segunda dice **qué orden poner ahí**, y
seguirla acerca siempre a la meta. Nadie se queda atascado.

Lo que se hace: la segunda pista sale del camino corto del nivel. Se compara la fila que hay con ese camino y se
señala el primer sitio donde se apartan; si a la fila le sobran órdenes al final, lo que sobra es una orden y la
pista dice que se quite. Así, cada vez que se sigue la pista la fila se acerca un paso, sin dar vueltas.

Antes la segunda pista decía hacia dónde miraba el carrito antes de esa orden, que es mirar, no arreglar. La
pantalla lo dice con las palabras del juego: «En la orden 3 va «Girar a la izquierda».» y «Sobra la orden 4:
quítala y mira la fila.».

**La prueba.** `packages/core/tests/challenges/routes.test.ts`, «seguir la segunda pista acerca siempre a la
meta y acaba ganando»: para cada nivel se pide la pista, se pone la orden que dice, y se comprueba que la
distancia al camino corto baja exactamente uno. Al final el carrito llega. Si alguna vez la pista dejara la fila
igual o más lejos, la prueba falla.

## Revisión del 30/12: «Otro caso» y el texto tras fallar

En predecir, después de soltar el carrito el botón se llamaba «Probar otra vez» y el texto mandaba «mira otra vez
la fila y pon la bandera». La fila que se acaba de mirar ya no vuelve: al tocar, entra otro caso del mismo nivel.
Queda así: el botón dice «Otro caso», el texto dice dónde se paró el carrito y que ese caso ya está visto, y la
pista, cuando el intento está cerrado, también manda a «Otro caso». El botón de la pista pasa a decir «Dime qué
orden va» cuando ya se pidió la primera, porque lo que da es la orden que falta, no hacia dónde mira el carrito.

## Revisión del 30/12: el aspecto del tablero

El tablero parecía un formulario: celdas con borde, botones de texto y un fondo azul de panel. Ahora es una
bandeja de madera con losas de camino: la caja es un cajón de tablones, la meta una losa con estrella, la salida
una flecha y el carrito un dibujo que gira con la fila, así que se ve hacia dónde mira sin leer nada. Las órdenes
son fichas redondas con su número, los mandos son botones de madera y lo que dice el juego va en un bocadillo.

Todo lo que se toca mide 44×44 o más, también en la pantalla baja (antes bajaba a 36 px). La prueba de Chrome lo
mide en las dos pantallas y falla si algo queda por debajo: `apps/web/scripts/test-orders-and-paths-browser.mjs`,
que además juega el nivel 3 con toques de verdad, comprueba la pista, el teclado y el modo predecir.

