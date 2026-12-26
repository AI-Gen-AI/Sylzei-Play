# El Techdomo · ¿En qué se fija la máquina?

- **WBS:** 2.3.3.05. **Estado:** PROPUESTA. Las reglas y su motor se prueban ya. Revisión independiente (26/12/2026): 12 hallazgos; se corrigen todos menos uno. Las máquinas 2 y 3 añaden poco, y se decide con lo que se vea en la prueba con niños. El texto no se graba hasta que Presidencia lo apruebe.
- **En el juego:** `apps/web/src/content/techdomo/maquina.ts` (texto) y `packages/core/src/sorter` (reglas). La pantalla es de 3.4.5.02.
- **Fuentes:** Libro II, capítulo 21; decisiones de Presidencia del 24 al 26/12/2026.

## La idea

En el Techdomo hay una máquina que separa piezas en dos bandejas y nunca falla. En el capítulo 21, los protagonistas descubren que acertaba por casualidad: se fijaba en el color, y el taller necesitaba que mirase la forma. En sus ejemplos, color y forma iban siempre juntos.

El niño hace dos cosas que hace un científico:

1. **Averiguar.** Busca la pieza que cada idea mandaría a una bandeja distinta. Es lo mismo que aprendió con las luces de la Torre, ahora con objetos.
2. **Enseñar.** La máquina solo admite dos ejemplos. Funcionan los que son iguales en todo menos en lo que importa. Cambiar una sola cosa cada vez es la base de un experimento justo.

No hace falta para terminar la aventura ni para llegar a otra forma. Se abre con la forma II.

## Las máquinas

Cada pieza tiene cuatro rasgos con dos valores: forma (redonda, cuadrada), color (azul, ámbar), dibujo (liso, rayas) y tamaño (grande, pequeña). El dibujo y la forma se distinguen sin ver el color.

| Máquina | Rasgos que cambian | Ideas tras usar la habilidad | Piezas para probar | Piezas para enseñar | Parejas que sirven |
|---|---|---|---|---|---|
| 1 | 3 | 2 | 6 | 6 | 2 de 15 |
| 2 | 4 | 3 | 6 | 8 | 2 de 28 |
| 3 | 4 | 3 | 6 | 8 | 1 de 28 |

- La bandeja izquierda es redonda y la derecha cuadrada, como en el dibujo del Techdomo (`SYL-TEC-03`). La primera máquina pide siempre la forma: una redonda en la bandeja cuadrada se ve mal sin explicarlo.
- Lo demás sale al azar: los rasgos, el que mira la máquina, el que necesita el taller desde la segunda y qué bandeja toca a cada valor.
- Si el taller pide otra cosa, cada bandeja lleva un cartel con lo que va en ella.
- La máquina nunca mira ya lo que el taller necesita: siempre hay algo que arreglar.
- Los cuatro ejemplos del principio descartan justo un rasgo. La habilidad lo hace visible; quien se fije puede verlo antes.

## Reglas

1. Solo empieza si el héroe tiene la habilidad que abre el Techdomo (`abilityOf`).
2. La habilidad no cuenta como ayuda. Nova ve por dentro que un ojo no recibe luz. Max ve que ese rasgo no se repite en cada bandeja. Los dos descartan lo mismo.
3. Se pueden probar todas las piezas que se quiera. Tras dos que no separan ninguna idea, brillan las que sí.
4. Cuando una pieza desmiente una idea y aún quedan dos, esa idea se tacha en la pantalla (`crossedIdeas`). La última no se tacha: la dice el niño.
5. Decir la idea buena antes de tener la prueba no vale: el héroe responde que otra idea también encaja. Decir una desmentida enseña la pieza que la desmiente, y eso cuenta como ayuda.
6. En la primera máquina, antes de enseñar, se ve un ejemplo hecho: una pareja que cambia en todo y otra que cambia en una sola cosa. Esa cosa nunca es la que pide el taller.
7. Al enseñar, un fallo es poner las dos piezas y pulsar «Enseñar» sin que baste. La máquina enseña qué ha entendido mal con una pieza.
8. Al segundo fallo la ayuda llega sola: vuelve la pareja buena del ejemplo. Al tercero se cambian las piezas. Se sigue en el mismo paso.
9. Con ayuda, pedida o no, ese paso da menos puntos. Nunca se quitan puntos. No hay tiempo límite. Así, probar botones hasta acertar no vale lo mismo que pensarlo.
10. Cada máquina paga una vez por averiguar (`RECOGNIZE`) y otra por enseñar (`BUILD`). La explicación paga una vez (`TEACH`). Repetir se puede siempre.

## Guion

**H** es el héroe elegido. **P** es Pixel. No hablan más de dos a la vez.

| Nº | Momento | Quién | Frase | Cuándo |
|---|---|---|---|---|
| A1 | Llegar | P | ¡Habéis venido! Esta máquina separa piezas y no falla nunca. | |
| A2 | | H | ¿Nunca? Vamos a ver cómo lo hace. | «Vamos» / «Ahora no» |
| B1 | Mirar | H | Cuatro piezas, cuatro aciertos. Pero ¿en qué se fija? | Pasan las cuatro |
| C1 | Habilidad | Nova | Toca la máquina. Voy a mirarla por dentro. | |
| C1 | | Max | Toca la máquina. Voy a buscar lo que se repite. | |
| C2 | | Nova | A este ojo no le llega luz. Ahí no se fija. | Se apaga una idea |
| C2 | | Max | En las dos bandejas hay de los dos tipos. Ahí no se fija. | Se apaga una idea |
| D1 | Averiguar | H | Quedan dos ideas. Busca una pieza que manden a bandejas distintas. | |
| D1b | | H | Quedan tres ideas. Busca una pieza que no manden todas a la misma bandeja. | Desde la segunda máquina |
| D2 | | H | Con esa pieza, las ideas que quedan dicen lo mismo. Prueba otra. | No separa |
| D3 | | H | ¡Esta sí! Ya podemos tachar una idea. | Separa, pero quedan dos ideas |
| D3b | | H | Ya lo tenemos. ¿En qué se fija la máquina? | Solo queda una idea posible |
| D4 | | H | Puede ser. Pero otra idea también encaja. | Aún sin prueba |
| D5 | | H | Si se fijara en eso, esta pieza habría ido a la otra bandeja. | Idea desmentida |
| D6 | | H | Mira una pieza. ¿A qué bandeja la mandaría cada idea? | Pista |
| D7 | | H | ¡Eso es! Se fijaba en el color. | También: la forma, el dibujo, el tamaño |
| S1 | Ejemplo | H | Estas dos son distintas en todo. No sabría en qué fijarse. | Solo en la primera máquina |
| S2 | | H | Estas dos solo cambian en una cosa. Así aprende a mirar esa. | |
| E1 | Enseñar | P | Pues el taller necesita que mire la forma. | También: el color, el dibujo, el tamaño |
| E2 | | H | Vamos a enseñarle otra vez. Solo caben dos piezas. | |
| E3 | | H | Las dos tendrían que ir a la misma bandeja. Pon una de cada. | Fallo |
| E4 | | H | Tus piezas cambian en más de una cosa. Ahora mira la que no es. | Fallo |
| E5 | | H | Pon una pieza de cada bandeja. | Pista 1 |
| E6 | | H | Que sean iguales en todo, menos en lo que importa. | Pista 2, y sola al segundo fallo |
| E7 | | H | Cambiamos las piezas. Lo que sabemos sigue aquí. | Tercer fallo |
| E8 | | P | ¡Mirad! Ahora se fija en lo que queremos y acierta todas. | Pasan cuatro más |
| F1 | Explicar | H | Una cosa. ¿Por qué parecía que no fallaba nunca? | Solo la primera vez |
| | | | «Porque en sus ejemplos varias cosas iban siempre juntas» | Buena |
| F2 | | H | Hacía siempre lo que había aprendido. No estaba rota. | «Porque estaba rota» |
| F3 | | H | Con cien piezas iguales a esas, habría aprendido lo mismo. | «Porque había visto pocas piezas» |
| F4 | | H | ¡Eso es! Acertar no basta. Hay que saber por qué. | |
| G1 | Otra | P | Tengo otra máquina. ¿Os atrevéis? | «Otra máquina» / «Volver al mapa» |

## Diferencia con los libros

En el Libro II van al Techdomo antes que a la Torre, y la máquina es de un Techzei sin nombre. Aquí es otra máquina y otro día, y la enseña Pixel, que en ese capítulo prueba sus colores con ella. La «respuesta definitiva» que llega de fuera se guarda para la aventura de ese capítulo.
