# La escalera de cien niveles

Dirección, 26/12/2026. **Aprobada por Presidencia el 26/12**, para todas las familias de retos y empezando por los 30 primeros niveles del Techdomo («Enseñar a la máquina»). Completa el frente 6 de [universo.md](universo.md) y sustituye en él «diez niveles» por «hasta cien».

## Las reglas

1. **Sube porque hay que pensar más, no porque haya más piezas.** Cada diez niveles, un tramo, entra una forma nueva de pensar. Un tramo que solo añade piezas se rechaza.
2. **El gesto no cambia.** Lo que se aprende a tocar en el nivel 1 sirve en el 100.
3. **El primer nivel de cada tramo enseña la idea nueva** y es más fácil que el último del tramo anterior. El décimo es especial: junta todo lo del tramo.
4. **Cien es el techo, no una cuota.** Cada familia declara cuántos niveles tiene de verdad. Cuarenta buenos valen más que cien repetidos.
5. **La historia termina antes.** Ninguna aventura pide un nivel por encima del 30. Lo demás es reto y premio.
6. **Nadie se queda atascado ni se aburre.** Fallar no cierra nada. Desde cualquier tramo abierto se puede probar el especial: si sale, abre el tramo siguiente.
7. **No se reparten puntos por cada nivel.** Con nueve familias, cien pagos por familia harían evolucionar por repetir. Paga **cerrar un tramo**, una vez por héroe. Las cantidades las fija Dirección en 2.3.1.05.
8. Los niveles normales los prepara un generador y los comprueba un programa. Los especiales los revisa además una persona.

## La escalera común

| Tramo | Niveles | Forma de pensar | En el Techdomo |
|---|---|---|---|
| 1 | 1–10 | Una sola regla | Elegir ejemplos en los que solo cambie lo que importa |
| 2 | 11–20 | No dejarse despistar | Más colores y dibujos que no cuentan |
| 3 | 21–30 | Predecir antes de mirar | Decir dónde pondrá la máquina cada pieza, y cuándo no se puede saber |
| 4 | 31–40 | Encontrar el fallo | Ejemplos mal puestos |
| 5 | 41–50 | Hacerlo con lo mínimo | Los menos ejemplos posibles |
| 6 | 51–60 | Dos condiciones a la vez | «Redonda y azul» |
| 7 | 61–70 | Una u otra, y excepciones | «Todas menos…» |
| 8 | 71–80 | Depende de lo anterior | La regla mira la pieza de antes |
| 9 | 81–90 | Encadenar | Lo que sale de una máquina entra en otra |
| 10 | 91–100 | Descubrir la regla con datos dudosos | Regla secreta, pocas pruebas y algún ejemplo falso |

## Los tres primeros tramos de cada familia

Es lo que se construye ahora. Los tramos 4 a 10 se detallan cuando el 1 a 3 de esa familia se haya jugado.

| Familia | 1 · Una regla | 2 · Despistes | 3 · Predecir |
|---|---|---|---|
| Órdenes y caminos | Llegar poniendo flechas | Órdenes que sobran, salidas giradas, caminos que parecen buenos | Ver la fila y señalar dónde acabará el carrito |
| Experimento justo | Cambiar una sola cosa | Condiciones que no influyen | Decir qué maceta crecerá más, o que no se sabe |
| Ordenar las pruebas | Poner la historia en orden | Imágenes que sobran o se parecen | Elegir qué se verá después |
| Explicar a otro | Decir los pasos en orden | Pasos de más y palabras con dos sentidos | Decir dónde se perderá el ayudante |
| Redes y conexiones | Unir para que llegue la luz | Hilos que no aportan | Decir quién se apaga si se corta un hilo |
| Medir y equilibrar | Igualar la balanza | Grandes que pesan poco | Decir hacia dónde se inclinará |
| Dos puntos de vista | Girar hasta que encaje | Piezas que se tapan | Elegir la sombra que verá el otro |
| Comprobar la respuesta | Encontrar dónde falla | Respuestas casi buenas | Decir dónde fallará antes de probar |
| Canciones de piedras | Las diez actuales | Tarjetas con ideas que empiezan igual | Elegir la piedra que desmentiría una idea |

En el tramo 3, «no se puede saber todavía» es una respuesta de pleno derecho en las familias donde tenga sentido. Reconocer que faltan datos es de lo más valioso que enseña el juego.

## Cambios en el contrato común

- `ChallengeFamily.levels?: number`, de 1 a 100. Sin él, la familia tiene diez: nada de lo hecho se rompe.
- `checkGenerationInput(seed, level, levels = 10)`.
- La batería recorre todos los niveles declarados.
- **AC-165:** una familia con 30 niveles pasa la batería en los 30; pedir el 31 se rechaza; la familia de diez canciones sigue con 10 y sus pruebas no cambian. La escalera de treinta la contiene (AC-173).
- **AC-179:** en todas las familias, ninguna estrategia que no mira el caso (tocar siempre el mismo sitio, probar todo, responder siempre lo mismo, comprobar para que el juego diga qué sobra) gana uno de cada cinco casos o más. Se mide con 1.000 casos por nivel; los niveles fáciles a propósito se declaran en su ficha. En los niveles con menos de seis respuestas posibles se mide el nivel entero, con sus casos seguidos (ver «Familias con pocas respuestas»).

## Techdomo, niveles 1 a 30

Motor sin pantalla: `packages/core/src/challenges/teach/`. Las piezas tienen forma, color, agujero, tamaño y dibujo. En cada nivel cambian algunos rasgos y los demás se quedan quietos.

**Lo que hace la máquina.** Mira una sola cosa. Un rasgo «encaja» si ningún valor suyo aparece en las dos bandejas. Al enseñar, con varios que encajan elige el que no toca: así un ejemplo flojo siempre se nota. Al predecir no se le atribuye ninguno: si no se ponen de acuerdo, la respuesta es «no se puede saber».

**Enseñar (1–20, menos el 7).** El niño pone unos pocos ejemplos. Gana solo si el único rasgo que encaja es el que importa. Vale cualquier grupo que lo cumpla.

**Encontrar el malo (7).** Hay ejemplos ya puestos y uno está en la bandeja que no es. Basta con tocarlo: no hay botón. La pantalla enseña la regla, porque sin ella puede haber dos respuestas. Adelanta el tramo 4.

**Predecir (21–30).** Los ejemplos ya están puestos. El niño lleva cada pieza a la bandeja donde cree que la pondrá la máquina, o al estante de «no se sabe» cuando las ideas que encajan no se ponen de acuerdo. Después la máquina las coloca a la vista; las que no se pueden saber se quedan en el estante. A veces ha aprendido otra cosa: hay que predecir lo que hará, no lo que querría el taller.

| Nivel | Qué aparece de nuevo |
|---|---|
| 1 | Cuatro piezas; solo cambian forma y color |
| 2 | Agujero; seis piezas |
| 3 | Tamaño: cuatro cosas a la vez y una sola pareja buena |
| 4 | Parejas que se parecen mucho, pero cambian dos cosas |
| 5 | La regla es el agujero |
| 6 | La regla es el tamaño |
| 7 | Un ejemplo mal puesto. Es un respiro: más fácil que el 6 |
| 8 | No hay dos casi iguales: hacen falta tres ejemplos |
| 9 | La regla es el color; siete piezas |
| 10 | Especial: tres ejemplos y cualquier regla. Mide lo mismo que el 9: con cuatro cosas y siete piezas no hay casos más difíciles |
| 11 | Tercer color |
| 12 | Dibujo: lisa o con rayas |
| 13 | La regla es el dibujo |
| 14 | Ocho piezas, cinco cosas a la vez y una sola pareja buena |
| 15 | Muchas parejas trampa |
| 16 | Tercera forma, que despista |
| 17 | Tres ejemplos con tres colores |
| 18 | Tres ejemplos y cinco cosas a la vez |
| 19 | Lo mismo con tres colores |
| 20 | Especial: ocho piezas y un solo trío que sirve |
| 21 | Predecir tres piezas; la máquina aprendió bien |
| 22 | La máquina aprendió otra cosa: una pieza que ya ha colocado la delata |
| 23 | Cuatro cosas a la vez |
| 24 | Los ejemplos dejan tres ideas; una pieza basta para separarlas |
| 25 | Hacen falta las dos piezas que ha colocado |
| 26 | Aparece «no se puede saber» |
| 27 | Un color que la máquina no ha visto nunca |
| 28 | Cuatro piezas por predecir |
| 29 | Muchas ideas vivas y pocas pistas |
| 30 | Especial: cuatro piezas, cinco cosas y una máquina que aprendió otra cosa |

### Cómo se ve

Sale del boceto jugable. La pantalla final lo respeta:

- **Enseñar:** la pizarra compara «Nuestra regla» con «La máquina cree». Las bandejas llevan dibujado lo que va en ellas.
- **Predecir:** las bandejas quedan lisas y la pizarra pregunta «¿En qué se fija la máquina?», con una tarjeta por cada cosa que cambia. Al terminar se tachan las ideas que no encajan. Nuestra regla no aparece: mezclar las dos cosas parecía un error del juego.
- La pieza que ha colocado la máquina lleva su cara. La que se puede devolver lleva una flecha.
- El sitio de «no se puede saber» está en la misma caja, a la derecha, con una interrogación.
- Al fallar una predicción sale **otro caso** del mismo nivel, porque el anterior ya ha enseñado la respuesta. Repitiendo el mismo se ganaría por descarte.
- «A la primera» solo cuenta si no ha habido ningún fallo, tampoco en el 7. A partir del tercero, las ideas imposibles vienen tachadas.
- Al fallar enseñando se repite el mismo caso. Al tercero, brilla un grupo que sirve.
- Si la máquina ha aprendido otra cosa pero acierta con todas las piezas que quedan, llega una más que lo descubre. Sin ella, perder parecería injusto.
- El tercer color es rosa claro: azul, naranja y rosa se distinguen también por lo claros que son.

- **AC-166:** los 30 niveles pasan la batería común con 10.000 casos por nivel. En cada cambio se pasan 200; los 10.000 se pasan a mano al tocar el generador (`TEACH_SEEDS=10000`, unos diez minutos) y se anota el resultado en el WBS.
- **AC-167:** ningún nivel sale igual que el anterior aunque se repita la semilla, cada nivel cumple la novedad de su fila en todos los casos, y la dificultad media no baja dentro de un tramo, salvo en su primer nivel y en el respiro del 7.
- **AC-168:** quitar y cambiar una pieza siempre es posible antes de probar. La máquina no empieza hasta que se pulsa el botón. En el 7 no hay nada que probar y no se aplica.
- **AC-177:** la pantalla cumple «Cómo se ve». En particular, al fallar una predicción sale otro caso, desde el tercero se tachan las ideas imposibles y «a la primera» no se da si hubo algún fallo. El motor no lo impone.

## Órdenes y caminos, niveles 1 a 30

Decisiones de Dirección del 27/12/2026 sobre la primera tabla de Desarrollo (3.6.7.06). La tabla vuelve con cambios: ver «Qué corregir».

**El gesto de predecir.** Es el mismo de siempre: coger una pieza y ponerla en su sitio, tocando o arrastrando. En los niveles 21 a 30 la pieza es una **bandera** y su sitio es una casilla del tablero. Se puede mover hasta pulsar el botón verde; después el carrito recorre la fila a la vista. No hace falta ninguna excepción a la regla 2. Si el carrito choca, la bandera va donde se queda parado.

**Sin estrella al predecir.** Si la meta está a la vista, señalarla acierta sin leer la fila. En 21 a 30 el tablero no enseña meta. Si se falla, sale **otro caso** del mismo nivel, porque el anterior ya ha enseñado la respuesta.

**El orden de Biblioteca se queda.** El 3 pide una orden menos que el 2, pero estrena reparar: es un respiro y se declara. Los seis tableros entran con las filas que ya están en `ROUTES`, sin cambiarlas.

**Fuera de estos tramos:** órdenes con nombre y dos carritos. Van del tramo 4 en adelante. Tampoco hay «no se puede saber»: aquí todo está a la vista.

**Casos.** Del 1 al 6 son fijos. Del 7 al 30 cada nivel tiene generador; el tablero de la tabla es un ejemplo, no el nivel.

### Segunda tabla (#60), revisada el 27/12

Las filas aprobadas ya son exactas, el programa da la misma tabla y otro comprobador la confirma. Los niveles 3 y 5 quedan como respiros. Falta:

- **Reparar.** La orden que falla es la tercera en cuatro de los seis niveles (3, 9, 15 y 20). El 3 no se toca; en 9, 15 y 20 el error va a otros sitios, uno de ellos en la segunda mitad de la fila.
- **Predecir.** Poner la bandera en la esquina de abajo a la derecha acierta 21, 28, 29 y 30: los tres últimos seguidos. Al menos dos deben acabar en otro sitio, y el 30 no puede ser uno que se acierte así.
- **La misma fila tres veces.** 7, 17 y 18 se resuelven con `FRFFLFFFF`, y 17 y 18 son casi el mismo tablero. Dentro de un tramo no se repite la fila.
- **Frases que su tablero no cumple.** En el 11 el primer avance acerca a la meta, no la aleja. En el 26 no se pasa de largo: el borde lo para justo en la meta.
- **La comprobación de la novedad.** El programa mira en el 11 solo la salida, y en predecir no comprueba la frase. Cada fila necesita la suya.
- La ficha dice que los errores caen en cuatro posiciones; son tres (2, 3 y 4).

### Qué corregir en la primera tabla

- **Reparar se gana sin mirar.** En los niveles 3, 5 y 9 el error es siempre la última orden y se arregla poniendo «avanzar». En 16, 18, 19 y 20 siempre sobra la penúltima. El error debe caer al principio, en medio y al final, repartido.
- Las filas de los niveles 3 y 5 no son las aprobadas (`FFRFF` y `FLFLFFF`).
- La columna «Comprobación» de 3, 5 y 9 dice «a L», que es la orden equivocada; el arreglo es «a F».
- Hay descripciones que no cumplen su tablero. En el 8 no hay un solo hueco: tiene tres soluciones igual de cortas. En el 15 no se baja primero: se avanza y luego se baja. En el 17 llegan los dos caminos. En el 26 sobra un avance, no un giro. En el 27 lo para el borde, no una caja.
- El tramo 3 sube y baja: 3, 5, 2, 2, 4, 6, 2, 6, 8 y 8 órdenes. El 27 es de los más fáciles.
- El 30 repite el tablero y el recorrido del 20, y el 29 el tablero del 19. Un especial no puede tener la respuesta ya vista.
- El tramo 2 necesita más caminos que parecen buenos y no llegan. Hoy no hay ninguno.

## Cómo se entrega una tabla de niveles

Vale para todas las familias. Se comprueba antes de programar el motor:

- **AC-181:** la tabla trae un programa que la genera y que falla si no se cumple algo de esto:
  1. La novedad escrita en cada fila se cumple en su caso, comprobada por el programa y no solo descrita.
  2. Una estrategia que no mira el caso no gana más de lo que da el azar. En la tabla, dentro de cada tramo y entre los niveles con las mismas *k* respuestas posibles, ninguna respuesta fija acierta más de ⌈n/k⌉ de esos *n* niveles, y nunca tres seguidos. Se prueba al menos: siempre la misma posición, siempre la última, siempre la penúltima, siempre la misma respuesta, la misma que en el nivel anterior y siempre lo que más destaca en pantalla. La prueba fuerte se hace con el generador, nivel a nivel (AC-179).
  3. La dificultad no baja dentro de un tramo, salvo en su primer nivel y en los respiros declarados.
  4. Ningún caso repite el tablero y la respuesta de otro nivel.
  5. Lo ya aprobado entra idéntico, comparado con su fuente.

**Familias con pocas respuestas.** Con cuatro respuestas posibles, responder siempre lo mismo ya gana uno de cada cuatro: ninguna tabla puede bajar de ahí. Desarrollo lo señaló el 27/12 y tiene razón. Queda así:

- Con el generador, 1.000 casos por nivel: ninguna respuesta fija acierta una parte mayor que 1/k más cinco puntos (con cuatro respuestas, 30 %).
- Con seis respuestas posibles o más se pasa el nivel con un caso. Con tres, cuatro o cinco hacen falta **dos casos distintos seguidos**; con dos, **tres**. Si se falla, sale otro caso y se empieza la cuenta, sin restar nada. Los casos del mismo nivel son cortos y la pantalla enseña cuántos quedan.
- Así, el nivel entero cumple AC-179: menos de uno de cada cinco sin mirar.
- No se inventan respuestas de relleno para llegar a seis.
- *k* cuenta la respuesta entera, no una parte. Ordenar tres cartas y apartar la que sobra entre cuatro son 24 respuestas: basta un caso.

## Experimento justo, niveles 1 a 30

Decisiones de Dirección del 27/12/2026 sobre la primera tabla (#61). Son una propuesta de juego: se ajustan si la prueba con niños dice otra cosa.

- **Las cuatro palancas valen:** agua y luz influyen; el color de la maceta y el sitio no. Para que el sitio no engañe, ventana y estante reciben la misma luz a la vista: la luz solo la cambia su palanca.
- **Agua contra luz da «no se puede saber».** Ninguna pesa más. Para enseñarlo, al pasar los días salen varias parejas iguales de macetas, y en unas crece más la A y en otras la B.
- **Sin ruido en estos treinta.** Llega del tramo 4 en adelante.

Qué corregir, junto con el motor:

- **Niveles repetidos.** 2 y 12, 4 y 15, 6 y 18, y 8 y 14 tienen las mismas macetas y la misma conclusión. La ficha dice que ninguno se repite y el programa no lo mira. En los de 11 a 20 tiene que intervenir una condición que no influye.
- **El 17 no cumple su frase.** Dice «aunque cambies también la maceta» y las dos macetas son azules.
- **Falta cómo empieza cada nivel.** Sin eso no se sabe si «que sean iguales» (3 y 7) ya está resuelto al abrirlo.
- **La dificultad no se comprueba.** La ficha explica una medida que el programa no calcula.
- En 21 a 30 se pueden repetir las macetas de 1 a 20, porque allí se construyen y aquí se predicen, pero no con la A y la B en el mismo lado.

## Ordenar las pruebas, niveles 1 a 30

Decisiones de Dirección del 27/12/2026 sobre la primera tabla (#63). La tabla vuelve con cambios.

- **Las cartas de más se pueden defender.** «La rama se apaga a medias» cabe justo antes de «se apaga»; «el hilo se ve tenso», antes de soltarlo; «alguien mira desde abajo», antes de subir; el pájaro y la lluvia, en cualquier sitio. También se puede ver el hilo colgando antes de que se apague la rama. Un niño que lo razone bien perdería.
- **El programa no lo puede ver,** porque el orden está escrito a mano y a las que sobran se les ha puesto que sobran.
- **AC-186:** cada carta declara lo que se ve en ella (hilo atado o suelto, rama encendida o apagada, quién está arriba). El programa prueba todos los órdenes y acepta el nivel solo si uno, y nada más que uno, no se contradice. Una carta sobra porque contradice algo que se ve en las otras. En 21 a 30, solo una de las cuatro puede seguir.
- **Predecir pregunta siempre lo mismo.** Solo cuenta la última carta de la cuerda, y 23 y 28, 25 y 30, y 27 y 29 son la misma pregunta. Al menos la mitad de los niveles deben necesitar algo que se vio antes.
- **La respuesta avanza un sitio cada vez** (1, 2, 3, 4, 1, 2, 3, 4, 2, 3): seguir ese paso acierta ocho de nueve. Se añade a las estrategias que se prueban.
- **Hacen falta varias historias.** Con una sola, desde el nivel 10 se juega de memoria. Al menos seis, cortas y cotidianas, sin nombres ni sucesos de la serie. La de la rama puede ser una, como provisional: no es canon.
- **Cuántos casos seguidos:** uno en 1 a 20 y dos distintos en 21 a 30.
- El 20 dice seis cartas y tiene cinco. El 26 dice que dos se parecen a las de la cuerda y solo es una.

## Canciones de piedras, niveles 11 a 30

Los diez primeros no cambian. Se midieron todas las canciones posibles con las diez reglas actuales: casi ninguna empieza igual que otra (cuatro formas distintas de parecerse). «Dos reglas que empiezan igual» no da para diez niveles si hay que adivinarlas de la nada. Por eso **las ideas están a la vista**, cada una en su tarjeta con su dibujo y su sonido, y se comparan entre ellas.

**Despistes (11–20).** Hay dos o tres tarjetas. Las primeras piedras encajan con varias; alguna de las que ya suenan descarta las demás. El niño aparta las tarjetas que no valen y pone las piedras que faltan. El gesto es el de siempre. Apartar una tarjeta no la juzga: se puede devolver, y todo se comprueba al pulsar el botón.

**Desmentir (21–30).** Las piedras que suenan encajan con todas las tarjetas y el resto está tapado. El niño destapa una piedra que haga que las tarjetas no estén de acuerdo. Vale cualquiera que descarte alguna; si no basta, destapa otra. Si elige una que da igual, la oye, ve que no ha cambiado nada y sale otro caso: así no se acierta probando todas. No cuesta puntos. Después aparta las tarjetas que no valen. No se puede terminar sin haber destapado, salvo al decir «no se puede saber»: acertar de casualidad no es saber. El 21 y el 22 solo presentan el gesto y ahí es fácil acertar. Desde el 23 puede haber **piedras rotas**, que no suenan ni se destapan. Enseña a buscar la prueba que puede quitarnos la razón, no la que nos la da.

Los niveles que presentan un gesto (11, 12, 14, 21 y 22) usan solo canciones que se siguen de oído, sin contar ni sumar.

Medido antes de programar: hay cientos de parejas de cada clase, salvo dos canciones que solo se diferencien en una piedra, que casi no existen (una entre miles). Por eso las filas 15, 23 y 28 no lo piden.

| Nivel | Qué aparece de nuevo |
|---|---|
| 11 | Dos tarjetas; la tercera piedra ya las separa |
| 12 | Se separan más tarde |
| 13 | Dos grupos que se repiten, uno más largo que el otro |
| 14 | Tres tarjetas |
| 15 | Dos tarjetas que coinciden en más de la mitad de las piedras |
| 16 | Una tarjeta salta cada vez más |
| 17 | Una tarjeta mezcla dos canciones |
| 18 | Tres tarjetas y se separan tarde |
| 19 | Una tarjeta falsa encaja hasta la última piedra que suena |
| 20 | Especial: tres tarjetas y faltan cuatro piedras |
| 21 | Dos tarjetas; casi cualquier piedra las separa (al menos cuatro de cada cinco) |
| 22 | Solo la mitad de las tapadas las separa |
| 23 | Hay piedras rotas y solo una de las tapadas las separa |
| 24 | Cinco tapadas, una sola útil, y no es la siguiente |
| 25 | Tres tarjetas; una piedra las separa todas y otras solo descartan una |
| 26 | Tres tarjetas; pueden hacer falta dos piedras y hay que elegir bien la primera |
| 27 | Después de destapar, se termina la canción |
| 28 | A veces solo se separan en las piedras rotas: «no se puede saber» |
| 29 | Tres tarjetas y una sola piedra útil |
| 30 | Especial: tres tarjetas, hasta dos pruebas y terminar la canción |

- **AC-173:** los niveles 1 a 10 dan exactamente las mismas canciones que antes para la misma semilla.
- **AC-174:** en 11–20, un comprobador escrito aparte confirma que con las piedras oídas queda una sola tarjeta y que con una menos de las que separan quedaban al menos dos.
- **AC-175:** en 21–30, todas las tarjetas encajan con lo oído. Se acepta cualquier piedra que separe alguna y ninguna que no separe. Una que no separa, un «no se puede saber» equivocado o haber apartado la tarjeta buena avisan con `new-case`: tampoco se prueban las tarjetas una a una. En 11–30, comprobar con más de una tarjeta sin apartar solo dice `cards-left`, no cuál sobra.
- **AC-176:** cada nivel cumple la novedad de su fila, el azar gana menos de uno de cada cinco casos desde el 23, tampoco gana más quien toca siempre el mismo sitio y la misma clase de tarjeta, y la batería común pasa. En el 28 no se puede saber una de cada cuatro veces, así que contestar siempre eso gana solo esas.
- **AC-178:** al recibir `new-case`, la pantalla saca otro caso del mismo nivel después de dejar oír la piedra. No resta nada ni cuenta como repetición para los puntos.

## Avanzar por la escalera

- **AC-169:** se guarda por héroe y familia qué niveles están hechos y con qué ayuda. Repetir no resta. Superar un especial abre el tramo siguiente aunque falten niveles.
- **AC-170:** la pantalla de niveles se lee a 390 px con cien niveles, enseña primero el tramo por el que vas, no usa candados y dice con un dibujo qué idea nueva trae cada tramo.
- **AC-171:** a los tres fallos se ofrece otro caso del mismo nivel, sin perder nada.

## Tocar con el dedo

La maqueta del Techdomo pasó sus pruebas con ratón y falló con dedos de verdad. Vale para todas las familias:

- **AC-172:** un toque que tiembla hasta 26 px es un toque, no un arrastre. Soltar en la caja devuelve a la caja aunque una bandeja esté cerca. Lo que se puede devolver lleva una señal a la vista. Se prueba con eventos táctiles, no solo de ratón.

## Reparto

| Dirección | Desarrollo |
|---|---|
| Escalera común y qué trae cada tramo | Motor de los tramos 1–3 de las demás familias |
| Contrato hasta cien y motor del Techdomo 1–30 | Guardado, puntos por tramo y pantalla de niveles |
| Boceto jugable de los 30 y visto bueno de Presidencia | Pantalla final del Techdomo, a partir del boceto aprobado |
| Los tramos más difíciles, del 6 al 10 | Medidor de dificultad y jugador automático por niveles |
| Revisar y jugar cada entrega | |
