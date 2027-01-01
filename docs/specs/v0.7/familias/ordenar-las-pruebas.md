# Ordenar las pruebas (3.6.7.08)

Tabla del tramo 1 (niveles 1 a 10) rehecha con AC-186 y con la revisión del 30/12 de Dirección. Cada carta declara
lo que se ve, y el programa prueba todos los órdenes y acepta el nivel solo si uno, y nada más que uno, no se
contradice.

## Lo que cambió el 30/12

Dirección dijo que las seis historias eran la misma cadena con otros nombres, y tenía razón: todas eran hilo
atado, suelto, colgando, rama apagada. Ahora cada historia tiene **su propia causa y sus propios rasgos**, y los
seis juegos de rasgos son distintos entre sí (la prueba lo comprueba):

| Historia | Lo que se ve | La causa |
| --- | --- | --- |
| El vaso que se derrama | vaso lleno, a la mitad o vacío; servilleta seca o mojada; mesa limpia o con charco | se bebe, se vuelca, el agua corre y se seca |
| La vela que se acorta | vela alta, mediana o corta; llama encendida o apagada; plato limpio o manchado | solo mengua mientras arde, y la cera cae |
| Huellas en la nieve | nieve lisa, pisada o derretida; ninguna, unas o muchas huellas; charco sí o no | se pisa, se marcan huellas, sale el sol |
| La planta que se riega | tierra seca o húmeda; hoja caída o levantada; flor cerrada o abierta | la hoja se levanta con la tierra húmeda y después sale la flor |
| El hielo que se funde | hielo entero, a medias o agua; vaso seco o mojado; plato seco o mojado | mengua, moja el vaso y acaba rebosando |
| El pastel que se reparte | pastel entero, cortado o repartido; plato vacío o con trozo; cuchillo limpio o sucio | se corta, se mancha el cuchillo, se pone el trozo y se reparte |

Entre dos cartas seguidas cambia **una sola cosa**, y la causa de esa historia decide si el cambio se puede dar.
Eso es lo que obligó a escribir los cuentos momento a momento: en el vaso, por ejemplo, el agua no puede hacer
charco con el vaso ya vacío, y el hilo de la servilleta no se seca con el charco en la mesa.

## La tabla del tramo 1

Las filas no se escriben a mano: las busca `draft-order-ladder.mjs` y después `checkTable` las vuelve a comprobar.

| Nivel | Historia | Cartas | Respuesta |
|---|---|---|---|
| 1 | el vaso que se derrama | 3 | El vaso está lleno y la mesa, limpia → Beben un trago: el vaso queda a la mitad → Se vuelca el vaso y la servilleta se moja |
| 2 | la vela que se acorta | 3 | La vela está entera y encendida → Arde un rato y baja hasta la mitad → Sigue ardiendo y se queda corta |
| 3 | huellas en la nieve | 3 | La nieve está lisa, sin huellas → Alguien cruza por la nieve → Quedan unas huellas marcadas |
| 4 | la planta que se riega | 4 | La tierra está seca y la hoja, caída → Riegan y la tierra queda húmeda → Al rato la hoja se levanta → La flor se abre |
| 5 | el hielo que se funde | 4 | El cubo está entero y el vaso, seco → El cubo mengua hasta la mitad → Aparecen las primeras gotas en el vaso → El cubo acaba siendo agua |
| 6 | el pastel que se reparte | 4 | El pastel está entero y el plato, vacío → Cortan el pastel en porciones → El cuchillo queda lleno de crema → Ponen un trozo en el plato |
| 7 | el vaso que se derrama | 5 | El vaso está lleno y la mesa, limpia → Beben un trago: el vaso queda a la mitad → Se vuelca el vaso y la servilleta se moja → El agua corre por la mesa → El vaso acaba vacío |
| 8 | la vela que se acorta | 5 | La vela está entera y encendida → Arde un rato y baja hasta la mitad → Sigue ardiendo y se queda corta → La cera cae y mancha el plato → Apagan la vela con los dedos |
| 9 | huellas en la nieve | 5 | La nieve está lisa, sin huellas → Alguien cruza por la nieve → Quedan unas huellas marcadas → Pasa más gente y las huellas se juntan → Sale el sol y la nieve se derrite |
| 10 | la planta que se riega | 5 | La tierra está seca y la hoja, caída → Riegan y la tierra queda húmeda → Al rato la hoja se levanta → La flor se abre → La tierra se vuelve a secar |

Las cartas en la mesa no bajan (3, 3, 3, 4, 4, 4, 5, 5, 5, 5), ningún nivel repite el tablero y la respuesta de
otro, y ninguna estrategia ciega gana: dejar las cartas como vienen acierta 0 de 10, y darlas la vuelta, 0.

## Cómo se comprueba

```
node packages/core/scripts/draft-order-ladder.mjs          # la tabla entera y las estrategias ciegas
node packages/core/scripts/draft-order-ladder.mjs --tabla  # la tabla en markdown
npx vitest run packages/core/tests/challenges/ordenar-check.test.ts
```

`ordenar-check.mjs` recibe la historia con sus reglas y prueba todos los órdenes de las cartas: el nivel vale solo
si el único orden más largo es el de la tabla. Una carta que sobra no cabe en ningún orden completo, así que el
orden bueno es el más largo y la carta de más se descarta sin nombrarla. En predecir, de las cuatro cartas
ofrecidas solo una puede seguir, y se mira la cuerda entera: una carta que repite un momento ya visto no vale.

## Lo que falta

- **Los tramos 2 y 3.** Dirección pidió subir primero los diez niveles del tramo 1 y seguir cuando estén
  aprobados. Cuando toque: en el 2, cartas que sobran y cartas que se parecen; en el 3, predecir qué se verá
  después, con dos casos por nivel.
- **El motor de la familia** y el dibujo de las cartas para AC-194: cada rasgo tiene que distinguirse sin leer.
  Sin tabla aprobada no se codifica.
- Si Dirección quiere más de cinco cartas en los últimos niveles, cada historia necesita uno o dos momentos más;
  hoy llegan a cinco porque cada cuento tiene seis o siete momentos y la ventana de cinco es la que cabe entera.

## Preparado para el tramo 2: la carta que se parece y no encaja

El tramo 2 pide cartas de más y cartas que se parecen. El comprobador ya sabe con las dos: una carta que se parece
a otra de la mesa pero cambia un rasgo que la causa no permite no cabe en ningún orden, así que el nivel se queda
con el orden bueno y esa carta se descarta. Lo comprueba una prueba con el hielo: «el cubo es agua y el vaso está
seco» se parece a «el cubo acaba siendo agua», pero no puede pasar, porque no hay agua sin vaso mojado.

Los niveles del tramo 2 se escribirán cuando Dirección apruebe el tramo 1.

## Diseño del tramo 2, sin filas todavía

Dirección pidió para el tramo 2 «cartas que sobran y cartas que se parecen». Lo que sigue es el diseño de esos diez
niveles; no hay ninguna fila escrita y no se escribirá hasta que apruebe el tramo 1.

Lo que el comprobador ya sabe hacer, que es de donde sale el diseño:

- Una carta de más ya se descarta sola: el nivel vale si el orden más largo que no se contradice es único, y la
  carta que no cabe en ninguno se queda fuera sin que haya que nombrarla. Por eso el tramo 1 ya la usa.
- La carta que se parece también, como cuenta la sección de arriba: el hielo que se funde con el vaso seco.
- Lo que todavía no está probado es lo que hace distinto al tramo 2: dos cartas de más a la vez, la carta que
  repite un momento con otras palabras y la ventana de seis cartas. De las tres, la primera ya la he medido: con dos
  cartas de más en el hielo (agua con el vaso seco, y el cubo entero con el vaso ya mojado) `checkLevel` sigue
  aceptando el nivel y el orden bueno es único. Las otras dos se prueban cuando haya filas.

**Formas para el tramo 2**, dos niveles cada una:

| Forma | La trampa | Qué aprende |
| --- | --- | --- |
| Dos cartas que sobran | seis cartas en la mesa para una cadena de cuatro; dos no caben en ningún orden | que sobrar puede ser más de una, y que el orden bueno sigue siendo uno solo |
| La carta que se parece | un momento que cambia un solo rasgo y por eso parece el siguiente, pero la causa lo prohíbe | que parecerse no es encajar; hay que mirar la causa, no el dibujo |
| La carta que repite un momento | el mismo momento contado con otras palabras; si se pudiera usar, el nivel admitiría dos órdenes | que una historia no pasa dos veces por el mismo sitio |
| La carta que va antes de tiempo | un momento que sí existe en la historia, pero más tarde; al principio parece que encaja | que el orden importa, no solo la lista |
| La ventana de seis | una cadena de seis cartas, que hoy solo cabe en tres de las seis historias | que una historia larga se ordena igual, de dos en dos |

**Cómo se comprobará**, con lo que ya hay: `checkLevel` sigue aceptando el nivel solo si el orden más largo que no se
contradice es único y es el de la tabla, y `checkTable` comprueba además que ningún nivel repite el tablero ni la
respuesta de otro y que ninguna estrategia ciega gana. Para el dibujo, AC-194: dos cartas que solo se diferencian en
un rasgo tienen que verse distintas, y la prueba compara las dos piezas.

**Lo que hay que decidir con Dirección antes de escribir filas:**

- Si la ventana crece a seis. Medido con el comprobador de hoy: el vaso llega a 7 momentos, la nieve y el pastel a 6,
  y la vela, la planta y el hielo se quedan en 5. Para seis cartas hacen falta un momento más en esas tres, y eso se
  escribe en el cuento antes que en la tabla.
- Si el tramo 2 sigue con las seis historias del tramo 1 o entra alguna nueva. Con seis historias y diez niveles,
  cuatro de ellas se repiten y dos no, y eso se nota.
