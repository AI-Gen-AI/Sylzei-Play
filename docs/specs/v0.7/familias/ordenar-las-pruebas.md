# Ordenar las pruebas (3.6.7.08)

Tabla de 30 niveles rehecha con AC-186 sobre `5905bbef`. Las cartas ya no se ordenan por lo que cuenta una
historia escrita a mano: cada carta declara lo que se ve, y el programa prueba todos los órdenes y acepta el
nivel solo si uno, y nada más que uno, no se contradice.

## Lo que declara cada carta

Tres rasgos, los mismos en todas las historias:

| rasgo | valores |
| --- | --- |
| hilo | atado, suelto, colgando |
| rama (o luz, o cable) | encendida, apagada |
| quién | arriba, abajo |

Entre dos cartas seguidas cambia **una sola cosa**.

## Las reglas del mundo

Están en `packages/core/scripts/ordenar-check.mjs`, iguales para todas las historias:

- atar el hilo pide estar arriba y haberlo visto colgando;
- soltar el hilo pide estar arriba y haberlo visto atado;
- el hilo cuelga solo después de soltarse, y no se suelta solo desde colgando;
- la rama no se enciende con el hilo sin atar, ni se apaga con el hilo atado;
- subir con el hilo suelto y la rama encendida no vale;
- una carta que solo cambia quién está no sigue a la anterior: quien sube o baja lo hace para tocar el hilo.

La última regla sale del comprobador, no de la cabeza: con «quién» cambiando solo, un cuento de cuatro cartas
admitía dos órdenes y el nivel no podía valer. Va a #22 como provisional; con la regla tal cual, en esta tabla
«quién» está siempre arriba y el rasgo no distingue nada. Si Dirección quiere que distinga, hay que darle
dirección visible a la carta (una flecha de sube o baja) o dejar que viaje con el cambio del hilo.

## Las seis historias

Cortas y de casa, sin nombres ni sucesos de la serie: la rama del nogal, el farol del muelle, la guirnalda del
patio, la cuerda del pozo, la lámpara del taller y la luz del portal. Cada una cuenta los mismos seis momentos
con sus palabras, y cada nivel toma una tirada seguida de una de ellas. La de la rama es provisional, como
dijo Dirección: no es canon.

## La tabla

Las filas no se escriben a mano: las busca `draft-order-ladder.mjs` probando tiradas y cartas que sobran hasta
que el comprobador acepta una, y después cada fila se vuelve a comprobar con `checkTable`.

| Nivel | Historia | Cartas en la mesa | Respuesta |
|---|---|---|---|
| 1 | el farol del muelle | 3 | El cable está atado y el farol encendido → Aflojan el cable → El cable queda colgando |
| 2 | la guirnalda del patio | 3 | La guirnalda está atada y encendida → Sueltan la guirnalda de un tirón → La guirnalda cuelga de un clavo |
| 3 | la cuerda del pozo | 3 | La cuerda está atada y la luz del pozo encendida → Sueltan la cuerda → La cuerda cuelga dentro del pozo |
| 4 | la lámpara del taller | 4 | El hilo de la lámpara está atado y la lámpara encendida → Sueltan el hilo de la lámpara → El hilo de la lámpara cuelga → La lámpara se apaga |
| 5 | la luz del portal | 4 | El hilo del portal está atado y la luz encendida → Sueltan el hilo del portal → El hilo del portal cuelga → La luz del portal se apaga |
| 6 | la rama del nogal | 5 | El hilo está atado y la rama encendida → Una mano suelta el hilo → El hilo queda colgando de la rama → La rama se apaga → Atan el hilo otra vez |
| 7 | el farol del muelle | 5 | El cable está atado y el farol encendido → Aflojan el cable → El cable queda colgando → El farol se apaga → Atan el cable de nuevo |
| 8 | la guirnalda del patio | 6 | La guirnalda está atada y encendida → Sueltan la guirnalda de un tirón → La guirnalda cuelga de un clavo → La guirnalda se apaga → Atan la guirnalda al clavo → La guirnalda queda suelta |
| 9 | la cuerda del pozo | 6 | La cuerda está atada y la luz del pozo encendida → Sueltan la cuerda → La cuerda cuelga dentro del pozo → La luz del pozo se apaga → Atan la cuerda al gancho → La cuerda queda suelta |
| 10 | la lámpara del taller | 6 | El hilo de la lámpara está atado y la lámpara encendida → Sueltan el hilo de la lámpara → El hilo de la lámpara cuelga → La lámpara se apaga → Atan el hilo a la viga → El hilo queda suelto |
| 11 | la luz del portal | 6 | Sueltan el hilo del portal → El hilo del portal cuelga → La luz del portal se apaga → Atan el hilo a la argolla → El hilo queda suelto |
| 12 | la rama del nogal | 6 | Una mano suelta el hilo → El hilo queda colgando de la rama → La rama se apaga → Atan el hilo otra vez → El hilo vuelve a estar suelto |
| 13 | el farol del muelle | 6 | Aflojan el cable → El cable queda colgando → El farol se apaga → Atan el cable de nuevo → El cable queda flojo |
| 14 | la guirnalda del patio | 6 | Sueltan la guirnalda de un tirón → La guirnalda cuelga de un clavo → La guirnalda se apaga → Atan la guirnalda al clavo → La guirnalda queda suelta |
| 15 | la cuerda del pozo | 6 | Sueltan la cuerda → La cuerda cuelga dentro del pozo → La luz del pozo se apaga → Atan la cuerda al gancho → La cuerda queda suelta |
| 16 | la lámpara del taller | 6 | Sueltan el hilo de la lámpara → El hilo de la lámpara cuelga → La lámpara se apaga → Atan el hilo a la viga → El hilo queda suelto |
| 17 | la luz del portal | 6 | El hilo del portal cuelga → La luz del portal se apaga → Atan el hilo a la argolla → El hilo queda suelto |
| 18 | la rama del nogal | 6 | El hilo queda colgando de la rama → La rama se apaga → Atan el hilo otra vez → El hilo vuelve a estar suelto |
| 19 | el farol del muelle | 6 | El cable queda colgando → El farol se apaga → Atan el cable de nuevo → El cable queda flojo |
| 20 | la guirnalda del patio | 6 | La guirnalda cuelga de un clavo → La guirnalda se apaga → Atan la guirnalda al clavo → La guirnalda queda suelta |
| 21 | la cuerda del pozo | cuerda de 1 + 4 | Sueltan la cuerda (sitio 2) |
| 22 | la lámpara del taller | cuerda de 1 + 4 | Sueltan el hilo de la lámpara (sitio 4) |
| 23 | la luz del portal | cuerda de 2 + 4 | El hilo del portal cuelga (sitio 1) |
| 24 | la rama del nogal | cuerda de 2 + 4 | El hilo queda colgando de la rama (sitio 3) |
| 25 | el farol del muelle | cuerda de 3 + 4 | Atan el cable de nuevo (sitio 2) |
| 26 | la guirnalda del patio | cuerda de 3 + 4 | Atan la guirnalda al clavo (sitio 4) |
| 27 | la cuerda del pozo | cuerda de 4 + 4 | Atan la cuerda al gancho (sitio 3) |
| 28 | la lámpara del taller | cuerda de 4 + 4 | El hilo queda suelto (sitio 1) |
| 29 | la luz del portal | cuerda de 5 + 4 | El hilo queda suelto (sitio 4) |
| 30 | la guirnalda del patio | cuerda de 5 + 4 | La guirnalda queda suelta (sitio 2) |
{
  "niveles": 30,
  "ok": true,
  "filasMal": [],
  "problemas": [],
  "sitiosPredecir": [
    2,
    4,
    1,
    3,
    2,
    4,
    3,
    1,
    4,
    2
  ],
  "aciertosPaso": 1,
  "faltan": [],
  "necesitaAntes": 8,
  "sitiosSobrante": [
    1,
    2,
    1,
    3,
    4,
    2,
    3,
    5,
    4,
    5
  ]
}

## Cómo se comprueba

```
node packages/core/scripts/draft-order-ladder.mjs          # la tabla entera y las estrategias ciegas
node packages/core/scripts/draft-order-ladder.mjs --tabla  # la tabla en markdown
npx vitest run packages/core/tests/challenges/ordenar-check.test.ts
```

`checkLevel` acepta el nivel solo si el único orden más largo es el de la tabla. Una carta que sobra no cabe en
ningún orden completo, así que el orden bueno es el más largo y la carta de más se descarta sin nombrarla: eso
arregla el defecto de «las cartas de más se pueden defender», porque ya no hay ninguna que se pueda colocar.
`checkPredict` exige que de las cuatro cartas ofrecidas solo una pueda seguir, mirando la cuerda entera: una
carta que repite un momento que ya está en la cuerda encaja con la última y se descarta mirando antes.

## Las estrategias ciegas, medidas

| Estrategia | Resultado |
|---|---|
| Dejar las cartas como vienen | 0 de 20 |
| Darles la vuelta | 0 de 20 |
| «La que sobra está en el sitio N», con 6 cartas | como mucho 2 de 10 por sitio (tope 2) |
| Repetir el sitio de la que sobra | nunca tres seguidas |
| Predecir con un sitio fijo | como mucho 3 de 10 por sitio (tope 3) |
| Repetir el sitio de la respuesta anterior | nunca tres seguidas |
| El paso «avanza un sitio cada vez» (1, 2, 3, 4, 1, 2, 3, 4, 2, 3) | 1 de 10 |
| Niveles de predecir que necesitan mirar antes de la última carta | 8 de 10 (pedido: al menos la mitad) |

Los sitios de la carta que sobra son 1, 2, 1, 3, 4, 2, 3, 5, 4, 5 y los de la respuesta en
predecir, 2, 4, 1, 3, 2, 4, 3, 1, 4, 2.

## Lo que cumple de la revisión del 27/12

- Las cartas de más ya no se pueden defender: el programa las descarta por contradicción.
- En 21 a 30, de las cuatro cartas solo una puede seguir, y 8 de los 10 niveles necesitan
  algo que se vio antes de la última carta.
- La respuesta no sigue un paso fijo: el paso «avanza un sitio cada vez» acierta 1 de 10.
- Seis historias, cortas y cotidianas.
- Un caso en 1 a 20 y dos distintos en 21 a 30: aquí la tabla fija el caso; el motor repite con otro cuando se
  falla.
- El 20 lleva seis cartas en la mesa. El 26 ya no dice que dos cartas se parecen: lo que trae son cartas que
  repiten un momento de la cuerda, y el comprobador lo comprueba.
- Las cartas en la mesa no bajan dentro de un tramo (3, 3, 3, 4, 4, 5, 5, 6, 6, 6 y luego 6 en todo el tramo 2);
  la cuerda de predecir crece de 1 a 5.

## Lo que falta

- El motor de la familia: no existe. Hace falta el contrato completo (cartas, cuerda, reproducción, comprobación,
  pistas) con `levels: 30`, y la historia como dato del caso.
- El dibujo de cada carta para AC-194: hilo atado, suelto y colgando; rama encendida y apagada; quién arriba y
  abajo, todo distinguible sin leer. Sin eso no hay pantalla que jugar.
- La decisión de #22 sobre el rasgo «quién».
