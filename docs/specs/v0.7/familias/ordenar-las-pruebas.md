# Ordenar las pruebas (3.6.7.08)

Comprobador de la tabla con AC-186, escrito antes que la tabla. Todavía no hay tabla: este documento fija
lo que cada carta declara, las reglas que el programa aplica y lo que el comprobador ya ha dejado claro.

## Lo que pide AC-186

> cada carta declara lo que se ve en ella (hilo atado o suelto, rama encendida o apagada, quién está arriba).
> El programa prueba todos los órdenes y acepta el nivel solo si uno, y nada más que uno, no se contradice.
> Una carta sobra porque contradice algo que se ve en las otras. En 21 a 30, solo una de las cuatro puede seguir.

## Lo que declara cada carta

Tres rasgos, los mismos en todas las historias:

| rasgo | valores |
| --- | --- |
| hilo | `tied` (atado), `loose` (suelto), `hanging` (colgando) |
| rama | `on` (encendida), `off` (apagada) |
| quién | `above` (arriba), `below` (abajo) |

Entre dos cartas seguidas cambia **una sola cosa**. Eso es lo que hace que un orden se pueda leer como un
momento detrás de otro.

## Las reglas del mundo

Están en `packages/core/scripts/ordenar-check.mjs`, iguales para todas las historias:

- atar el hilo pide estar arriba y haberlo visto colgando;
- soltar el hilo pide estar arriba y haberlo visto atado;
- el hilo cuelga solo después de soltarse, y no se suelta solo desde colgando;
- la rama no se enciende con el hilo sin atar, ni se apaga con el hilo atado;
- subir con el hilo suelto y la rama encendida no vale;
- una carta que solo cambia quién está no sigue a la anterior: quien sube o baja lo hace para tocar el hilo.

La última regla es la que ha salido del comprobador, no de la cabeza: con «quién» cambiando solo, un cuento
de cuatro cartas admitía dos órdenes y el nivel no podía valer.

## Cómo se comprueba

```
node packages/core/scripts/ordenar-check.mjs        # tabla entera
npx vitest run packages/core/tests/challenges/ordenar-check.test.ts
```

`checkLevel({ level, cards, answer, opening? })` prueba todos los órdenes y devuelve los que no se
contradicen. El nivel vale si el único orden más largo es el que da la tabla. `opening` fija la primera carta
cuando el cuento la necesita para no admitir dos principios. `checkPredict({ level, prefix, options, answer })`
exige que de las cuatro cartas ofrecidas solo una pueda seguir. `checkTable` recorre la tabla entera y
devuelve las filas que fallan.

Una carta que sobra no cabe en ningún orden completo, así que el orden bueno es el más largo: el nivel se
queda con él y la carta de más se descarta sin nombrarla.

## La historia de la rama

El cuento que sostiene las cartas, en estados:

1. el hilo atado, la rama encendida, alguien arriba;
2. suelta el hilo;
3. el hilo queda colgando;
4. la rama se apaga;
5. ata el hilo (ya desde abajo no se puede: hay que subir antes, y subir pide tocar el hilo).

Ese camino de cuatro cartas se sostiene en un solo orden y el comprobador lo confirma.

## Lo que falta

- las 30 filas, con seis historias cortas (los tramos 1 a 20 y 21 a 30 no pueden vivir de una sola);
- el 20 dice seis cartas y tiene cinco, y el 26 dice que dos se parecen y solo es una: las dos se arreglan al
  escribir la tabla;
- en 1 a 20 un caso de ordenar; en 21 a 30, dos de predecir con respuestas distintas;
- medir la estrategia ciega «la respuesta avanza un sitio cada vez (1, 2, 3, 4, 1, 2, 3, 4, 2, 3)» antes de
  dar la tabla por buena.
