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
- **AC-179:** en todas las familias, ninguna estrategia que no mira el caso (tocar siempre el mismo sitio, probar todo, responder siempre lo mismo, comprobar para que el juego diga qué sobra) gana uno de cada cinco casos o más. Se mide con 1.000 casos por nivel; los niveles fáciles a propósito se declaran en su ficha.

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
