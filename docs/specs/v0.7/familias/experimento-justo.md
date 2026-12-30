# Experimento justo · tabla de 30 niveles (propuesta)

Desarrollo (Instinct), 28/12/2026, para revisión de Dirección y de Pedagogía (G2). Base `claude/friendly-goldberg-svinlp` @ `d3a1da6`. Versión 4: aplica la revisión del PR #61 y la regla de familias con pocas respuestas.

**Qué es.** Los treinta niveles de «Experimento justo», con un caso concreto por nivel, el estado en que se abre cada uno y la respuesta que se puede defender. Sigue siendo propuesta de juego: se ajusta si la prueba con niños dice otra cosa.

**Qué no es.** No es código de la familia, ni pantalla, ni una fórmula de crecimiento. No fija cuánto crece una planta, ni umbrales, ni premios.

## Lo que ya está decidido (Dirección, 27/12)

- **Las cuatro palancas valen:** agua y luz influyen; el color de la maceta y el sitio no. Para que el sitio no engañe, ventana y estante reciben la misma luz: la luz solo la cambia su palanca.
- **Agua contra luz da «no se puede saber».** Ninguna pesa más.
- **Sin ruido en estos treinta.** Llega del tramo 4 en adelante.

## Lo que hace el juego

Dos macetas. El niño mueve palancas en una de ellas y deja pasar los días. Después mira el resultado y dice qué se puede concluir. El comparador aceptado en 3.6.2.03 distingue tres cosas: las dos macetas son iguales, cambia una sola condición, o cambian dos o más. Lo que el comparador **no** hace es decidir cuánto crece nada: eso es la regla del mundo, y aquí se propone y se pide ratificar.

## Los tres tramos

De la [escalera aprobada](../niveles.md), sin cambiarla:

| Tramo | Niveles | Forma de pensar | En esta familia |
|---|---|---|---|
| 1 | 1–10 | Una sola regla | Cambiar una sola cosa |
| 2 | 11–20 | No dejarse despistar | Condiciones que no influyen |
| 3 | 21–30 | Predecir antes de mirar | Decir qué maceta crecerá más, o que no se sabe |

## Cambios de esta versión (revisión del PR #61)

- **Niveles repetidos.** 2 y 12, 4 y 15, 6 y 18, 8 y 14 tenían las mismas macetas y la misma conclusión. Ahora no hay dos niveles con el mismo par y la misma conclusión, y el programa lo comprueba: falla si aparece un repetido.
- **El 17.** Pedía cambiar también la maceta y las dos eran azules. Ahora la A va en maceta azul y la B en la roja, así que la frase se cumple.
- **El estado inicial.** Cada nivel de construir dice en qué estado se abre (columna «Al abrir»), y el programa falla si el nivel ya está resuelto al abrirlo. Los dos niveles de «que sean iguales» (3 y 6) abren con las macetas distintas, que es lo que hay que arreglar.
- **El esfuerzo.** El programa calcula el esfuerzo de cada nivel (palancas a mano, condiciones cambiadas y lo que cuesta la conclusión) y falla si baja dentro de un tramo. El 3 es un respiro declarado, y los dos especiales (10 y 20) van al final de su tramo.
- **Predecir no repite con la misma ganadora.** En 21 a 30 se pueden repetir las macetas de 1 a 20, pero no con la misma maceta ganadora; el programa lo comprueba.

## La tabla

| Nivel | Modo | Lo que se pide | Palancas | Al abrir (A / B) | Maceta A | Maceta B | Cambia | Lo que se puede concluir |
|---|---|---|---|---|---|---|---|---|
| 1 | Construir | Que solo cambie el agua | agua | agua=poco luz=sombra maceta=roja sitio=ventana / agua=poco luz=sombra maceta=roja sitio=ventana | agua=poco luz=sombra maceta=roja sitio=ventana | agua=mucho luz=sombra maceta=roja sitio=ventana | agua | crece más la B; se sabe que fue agua |
| 2 | Construir | Que solo cambie la luz | agua, luz | agua=poco luz=sombra maceta=roja sitio=ventana / agua=poco luz=sombra maceta=roja sitio=ventana | agua=poco luz=sombra maceta=roja sitio=ventana | agua=poco luz=sol maceta=roja sitio=ventana | luz | crece más la B; se sabe que fue luz |
| 3 | Construir | Que las dos macetas sean iguales | agua | agua=poco luz=sombra maceta=roja sitio=ventana / agua=mucho luz=sombra maceta=roja sitio=ventana | agua=poco luz=sombra maceta=roja sitio=ventana | agua=poco luz=sombra maceta=roja sitio=ventana | nada | crecen igual; no hay diferencia que explicar |
| 4 | Construir | Que solo cambie el agua y crezca más la A | agua, luz | agua=poco luz=sombra maceta=roja sitio=ventana / agua=poco luz=sombra maceta=roja sitio=ventana | agua=mucho luz=sombra maceta=roja sitio=ventana | agua=poco luz=sombra maceta=roja sitio=ventana | agua | crece más la A; se sabe que fue agua |
| 5 | Construir | Que solo cambie la luz y crezca más la A | agua, luz | agua=poco luz=sombra maceta=roja sitio=ventana / agua=poco luz=sombra maceta=roja sitio=ventana | agua=poco luz=sol maceta=roja sitio=ventana | agua=poco luz=sombra maceta=roja sitio=ventana | luz | crece más la A; se sabe que fue luz |
| 6 | Construir | Que las dos macetas sean iguales | agua, luz | agua=mucho luz=sombra maceta=roja sitio=ventana / agua=poco luz=sombra maceta=roja sitio=ventana | agua=mucho luz=sombra maceta=roja sitio=ventana | agua=mucho luz=sombra maceta=roja sitio=ventana | nada | crecen igual; no hay diferencia que explicar |
| 7 | Construir | Que no se pueda saber si fue el agua o la luz | agua, luz | agua=poco luz=sombra maceta=roja sitio=ventana / agua=poco luz=sombra maceta=roja sitio=ventana | agua=poco luz=sombra maceta=roja sitio=ventana | agua=mucho luz=sol maceta=roja sitio=ventana | agua + luz | crece más la B; no se sabe por cuál |
| 8 | Construir | Que no se pueda saber cuál crecerá más | agua, luz | agua=poco luz=sombra maceta=roja sitio=ventana / agua=poco luz=sombra maceta=roja sitio=ventana | agua=mucho luz=sombra maceta=roja sitio=ventana | agua=poco luz=sol maceta=roja sitio=ventana | agua + luz | no se puede saber cuál; no se sabe por cuál |
| 9 | Construir | Que no se pueda saber cuál crecerá más, con la A al sol | agua, luz | agua=poco luz=sombra maceta=roja sitio=ventana / agua=poco luz=sombra maceta=roja sitio=ventana | agua=poco luz=sol maceta=roja sitio=ventana | agua=mucho luz=sombra maceta=roja sitio=ventana | agua + luz | no se puede saber cuál; no se sabe por cuál |
| 10 | Construir | Que crezca más la A y no se sepa por cuál | agua, luz | agua=poco luz=sombra maceta=roja sitio=ventana / agua=poco luz=sombra maceta=roja sitio=ventana | agua=mucho luz=sol maceta=roja sitio=ventana | agua=poco luz=sombra maceta=roja sitio=ventana | agua + luz | crece más la A; no se sabe por cuál |
| 11 | Construir | Cambia solo la maceta y mira qué pasa | agua, luz, maceta | agua=poco luz=sombra maceta=roja sitio=ventana / agua=poco luz=sombra maceta=roja sitio=ventana | agua=poco luz=sombra maceta=roja sitio=ventana | agua=poco luz=sombra maceta=azul sitio=ventana | maceta | crecen igual; no hay diferencia que explicar |
| 12 | Construir | Que se sepa que fue la luz, con la maceta distinta | agua, luz, maceta | agua=poco luz=sombra maceta=roja sitio=ventana / agua=poco luz=sombra maceta=roja sitio=ventana | agua=poco luz=sombra maceta=roja sitio=estante | agua=poco luz=sol maceta=azul sitio=estante | luz + maceta | crece más la B; se sabe que fue luz |
| 13 | Construir | Que crezca más la A y se sepa que fue el agua | agua, luz, maceta, sitio | agua=poco luz=sombra maceta=roja sitio=ventana / agua=poco luz=sombra maceta=roja sitio=ventana | agua=mucho luz=sombra maceta=roja sitio=estante | agua=poco luz=sombra maceta=roja sitio=estante | agua | crece más la A; se sabe que fue agua |
| 14 | Construir | Que crezcan igual aunque cambies algo | agua, luz, maceta, sitio | agua=poco luz=sombra maceta=roja sitio=ventana / agua=poco luz=sombra maceta=roja sitio=ventana | agua=poco luz=sombra maceta=roja sitio=ventana | agua=poco luz=sombra maceta=roja sitio=estante | sitio | crecen igual; no hay diferencia que explicar |
| 15 | Construir | Que crezca más la A aunque cambies también la maceta | agua, luz, maceta, sitio | agua=poco luz=sombra maceta=roja sitio=ventana / agua=poco luz=sombra maceta=roja sitio=ventana | agua=mucho luz=sombra maceta=azul sitio=ventana | agua=poco luz=sombra maceta=roja sitio=ventana | agua + maceta | crece más la A; se sabe que fue agua |
| 16 | Construir | Cambia dos cosas que no influyan | agua, luz, maceta, sitio | agua=poco luz=sombra maceta=roja sitio=ventana / agua=poco luz=sombra maceta=roja sitio=ventana | agua=poco luz=sombra maceta=roja sitio=ventana | agua=poco luz=sombra maceta=azul sitio=estante | maceta + sitio | crecen igual; no hay diferencia que explicar |
| 17 | Construir | Que crezca más la B y no se sepa si fue el agua o la luz | agua, luz, maceta, sitio | agua=poco luz=sombra maceta=roja sitio=ventana / agua=poco luz=sombra maceta=roja sitio=ventana | agua=poco luz=sombra maceta=roja sitio=estante | agua=mucho luz=sol maceta=roja sitio=estante | agua + luz | crece más la B; no se sabe por cuál |
| 18 | Construir | Que no se pueda saber cuál crecerá más | agua, luz, maceta, sitio | agua=poco luz=sombra maceta=roja sitio=ventana / agua=poco luz=sombra maceta=roja sitio=ventana | agua=mucho luz=sombra maceta=azul sitio=ventana | agua=poco luz=sol maceta=azul sitio=ventana | agua + luz | no se puede saber cuál; no se sabe por cuál |
| 19 | Construir | Que no se pueda saber cuál crecerá más, con tres cosas cambiadas | agua, luz, maceta, sitio | agua=poco luz=sombra maceta=roja sitio=ventana / agua=poco luz=sombra maceta=roja sitio=ventana | agua=mucho luz=sombra maceta=roja sitio=ventana | agua=poco luz=sol maceta=azul sitio=ventana | agua + luz + maceta | no se puede saber cuál; no se sabe por cuál |
| 20 | Construir | Especial: que crezca más la A y se sepa que fue la luz | agua, luz, maceta, sitio | agua=poco luz=sombra maceta=roja sitio=ventana / agua=poco luz=sombra maceta=roja sitio=ventana | agua=mucho luz=sol maceta=roja sitio=ventana | agua=mucho luz=sombra maceta=roja sitio=ventana | luz | crece más la A; se sabe que fue luz |
| 21 | Predecir | ¿Cuál crecerá más? | — | — | agua=mucho luz=sombra maceta=azul sitio=ventana | agua=poco luz=sombra maceta=azul sitio=ventana | agua | crece más la A; se sabe que fue agua |
| 22 | Predecir | ¿Cuál crecerá más? | — | — | agua=poco luz=sombra maceta=azul sitio=ventana | agua=poco luz=sol maceta=azul sitio=ventana | luz | crece más la B; se sabe que fue luz |
| 23 | Predecir | ¿Cuál crecerá más y por qué? | — | — | agua=poco luz=sombra maceta=roja sitio=estante | agua=poco luz=sol maceta=roja sitio=estante | luz | crece más la B; se sabe que fue luz |
| 24 | Predecir | ¿Cuál crecerá más y por qué? | — | — | agua=poco luz=sombra maceta=roja sitio=estante | agua=poco luz=sombra maceta=azul sitio=estante | maceta | crecen igual; no hay diferencia que explicar |
| 25 | Predecir | ¿Cuál crecerá más y por qué? | — | — | agua=poco luz=sombra maceta=azul sitio=ventana | agua=poco luz=sombra maceta=roja sitio=ventana | maceta | crecen igual; no hay diferencia que explicar |
| 26 | Predecir | ¿Cuál crecerá más y por qué? | — | — | agua=mucho luz=sombra maceta=roja sitio=ventana | agua=poco luz=sombra maceta=roja sitio=estante | agua + sitio | crece más la A; se sabe que fue agua |
| 27 | Predecir | ¿Cuál crecerá más y por qué? | — | — | agua=poco luz=sombra maceta=azul sitio=estante | agua=poco luz=sol maceta=azul sitio=ventana | luz + sitio | crece más la B; se sabe que fue luz |
| 28 | Predecir | ¿Cuál crecerá más y por qué? | — | — | agua=mucho luz=sol maceta=azul sitio=ventana | agua=poco luz=sombra maceta=azul sitio=ventana | agua + luz | crece más la A; no se sabe por cuál |
| 29 | Predecir | ¿Cuál crecerá más? | — | — | agua=mucho luz=sombra maceta=roja sitio=estante | agua=poco luz=sol maceta=roja sitio=estante | agua + luz | no se puede saber cuál; no se sabe por cuál |
| 30 | Predecir | ¿Cuál crecerá más y por qué? | — | — | agua=mucho luz=sombra maceta=azul sitio=estante | agua=poco luz=sol maceta=azul sitio=estante | agua + luz | no se puede saber cuál; no se sabe por cuál |

## Revisión del 29/12 (Desarrollo, para Dirección)

La revisión de #80 dejó tres cosas. Esta versión las corrige en el motor y en la tabla.

**La frase del 13** queda como decidió Dirección: «Que crezca más la A, se sepa que fue el agua y el
sitio sea distinto». Su condición vive en la misma fila (`growth: A`, `attribution: agua`,
`alsoChanged: [sitio]`). La del 15 vale tal cual. Las dos se miden con la jugada ciega de la prueba:
el 13 acierta el 0,1 % de las veces y el 15 el 9,7 %, por debajo del 20 %.

**La pista** ya no manda a pasar los días con una respuesta equivocada puesta: mientras la respuesta no
sea la que se defiende, la pista es cambiarla (nivel 1 «mira otra vez el par», nivel 2 la respuesta
entera, crecimiento y por qué, en un solo gesto). En construir, la segunda pista dice la maceta y el
valor (`a:agua:mucho`), no solo el valor. Seguir las pistas gana con el mínimo de gestos desde
cualquier posición, y eso lo comprueba una prueba nueva en cada nivel y semilla.

**La escalera de 21 a 30** sale ahora de la fila: qué respuestas admite la frase, si pide el por qué y
si el par lleva maceta y sitio distintos como distracción. El generador sortea dos pares con respuestas
distintas entre las que la frase admite, así que repetir la primera respuesta no gana.

| Nivel | Respuestas que admite | Pide el por qué | Maceta y sitio distintos |
|---|---|---|---|
| 21 | crece A, crece B | no | no |
| 22 | crece A, crece B | no | sí |
| 23 | crece A, crece B, iguales | no | no |
| 24 | crece A, crece B, iguales | no | sí |
| 25 | las cuatro | no | no |
| 26 | las cuatro | no | sí |
| 27 | las cuatro | sí | no |
| 28 | las cuatro | sí | sí |
| 29 | las cuatro | sí | sí, con más de un cambio |
| 30 | las cuatro | sí | sí, con tres cosas cambiadas |

Los tableros de ejemplo de la tabla de arriba siguen valiendo como un caso de cada nivel. Lo que cambia
es que el nivel no se juega con un solo par fijo.

## Cómo se comprueba (AC-181, con la regla del 27/12)

`node packages/core/scripts/draft-fair-ladder.mjs`, con el comparador aceptado. El programa genera esta misma tabla y falla si algo no se cumple.

1. **La novedad de cada fila se cumple en su caso.** El comparador dice qué cambia y de qué tipo es; el programa comprueba además la frase de cada fila que estrena algo (11, 14, 15, 16, 19, 24, 28 y 30) y que el crecimiento y la atribución son los que la fila declara.
2. **Una estrategia que no mira el caso no gana más de lo que da el azar.** Por tramo y entre niveles con las mismas cuatro respuestas, ninguna respuesta fija acierta más de ⌈n/4⌉ ni sale tres veces seguida. Las estrategias ciegas de palanca se miden igual: en los veinte niveles de construir, no cambiar nada acierta 2, cambiar siempre el agua 3, siempre la luz 3, siempre la maceta 1 y siempre el sitio 1, sin pasar del tope por tramo ni encadenar tres.
3. **La dificultad no baja dentro de un tramo,** salvo el respiro declarado (3) y los especiales, que van al final. Se mide con palancas, condiciones cambiadas y coste de la conclusión.
4. **Ningún caso repite las macetas y la conclusión de otro nivel,** y en predecir no se repite el par de construir con la misma ganadora.
5. **Lo aprobado entra idéntico:** las cuatro palancas y sus valores son los del comparador aceptado; el programa lee el comparador de `packages/core`, no una copia.

**Cuántos casos por nivel.** Aquí la respuesta es fija entre cuatro (crece la A, crece la B, crecen igual, no se puede saber), así que ninguna tabla baja del 25 % con una sola pregunta. Por la regla del 27/12, cada nivel se gana con **dos casos distintos seguidos**, y al fallar sale otro caso y la cuenta vuelve a cero. Eso deja el acierto sin mirar por debajo de uno de cada cinco.

## Lo que esta tabla no decide

1. **Cuánto crece una planta.** Los niveles dicen quién crece más, no cuánto. Sin magnitudes, agua contra luz no se puede resolver, y así se queda.
2. **El ruido.** La guía de la familia lo pide «al subir». Aquí no hay: Dirección lo deja para el tramo 4.
3. **Cómo se ve.** Tres días, una planta que se dibuja más alta, sin cifras ni gráficas: es presentación y la revisa Dirección con la pantalla.
4. **Los días que pasan y las parejas iguales de macetas** con las que se enseña «no se puede saber»: cuántas y en qué orden, cuando exista el motor.
5. **Progresión y medición.** Nada repartido aquí; AC-179 y AC-165 se medirán con el generador del motor.

## Qué falta para que esto se juegue

- **El motor de 30 niveles sin pantalla,** que es el siguiente trozo: contrato completo (caso, estado, acciones, solución, pistas) con `levels: 30`, la regla del mundo como dato del caso y el generador que produce casos distintos con la misma idea.
- La pantalla con las palancas y los días.
- La batería común sobre los treinta y un caso dibujado por nivel en el PR.

Con la tabla aprobada, el siguiente trozo es el motor, como en Órdenes y caminos.

## Revisión del 30/12

Dirección jugó el motor y midió los pares de los dos últimos niveles: el 29 decía «hay más de un cambio» y en
74 de 600 pares solo había uno; el 30 decía «tres cosas cambian» y en 380 de 600 no eran tres. La pista y la
escalera quedaban bien.

**Arreglado.** La frase y su cuenta viven en la fila (AC-192): el 29 pide `changedMin: 2` y el 30 pide
`changedCount: 3`. El generador ajusta el par con las condiciones que no influyen, así que la conclusión no
cambia: si faltan cambios, los pone; si sobran, los quita empezando por el sitio y dejando la maceta, que es la
distracción de siempre. Medido en 600 pares por nivel: cero pares del 29 con menos de dos cambios y cero pares
del 30 que no tengan tres.

**Decidido por Dirección (segunda revisión del 30/12):** el 30 se queda con tres respuestas. «Iguales» exige que
no cambie ninguna condición que influya, y las que no influyen son solo dos (maceta y sitio), así que no puede
llegar a tres cambios; una condición más obligaría a rehacer la tabla. Del 25 al 29 siguen las cuatro respuestas.

## Ficha de la pantalla (3.6.7.15)

Dirección aprueba la pantalla antes de que se programe: va en Jardines de la Luz, con Nova, y lo primero es la
ficha con los niveles 1, 11 y 21 dibujados a 390 px. La ficha está hecha y se regenera con
`node apps/web/tools/fair-screen-sheet.mjs`, que deja la lámina entera y los recuadros de cada nivel.

Lo que enseña cada nivel de la ficha:

| Nivel | Qué se ve | Qué se toca |
| --- | --- | --- |
| 1 | Dos macetas iguales, una con poca agua y otra con mucha. Después de tres días, la de más agua está más alta. | Solo el agua; los otros tres mandos están apagados. |
| 11 | Las dos macetas iguales salvo el color. Después de tres días crecen igual. | Agua, luz y maceta. |
| 21 | Una maceta con mucha agua y otra con poca; después de tres días crece la A. Se pregunta cuál crecerá más y por qué. | Los cuatro mandos y las cuatro respuestas, con «Comprobar». |

Lo que la ficha fija para cuando se programe:

- **Las dos macetas de verdad, una al lado de la otra,** en una bandeja de madera, como el tablero de Órdenes.
- **Los cuatro rasgos se distinguen sin leer** (AC-194): el agua se ve dentro de la maceta por su nivel, la luz por
  el sol o la nube, la maceta por su color y el sitio por la ventana o el estante sobre pared clara.
- **El crecimiento se ve** en la planta, no en una cifra: después de los días, la que crece está más alta.
- **Todo lo que se toca mide 44×44 o más,** también las cuatro respuestas del 21. La ficha lo mide al generarse y
  avisa si algo queda por debajo.
- El botón del 21 a 30 dice «Comprobar», como decidió Dirección.
