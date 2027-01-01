# Explicar a otro (3.6.7.09)

Tabla del tramo 1 (niveles 1 a 10), rehecha con la revisión del 30/12. El ayudante hace literalmente lo que se le
dice: el programa ejecuta los pasos y mira dónde se para.

## Lo que cambió el 30/12

Dirección dijo que del 8 al 20 la respuesta era siempre la misma: ve, coge la llave, ve, abre, coge, enciende. Ahora
las casas cambian de verdad y cada nivel tiene su forma:

| Forma | Qué la distingue | Niveles |
| --- | --- | --- |
| Una llave y una puerta | lo básico: ir a por la llave, abrir y coger lo que hay detrás | 1 |
| Un tope de pasos | dos caminos; el rodeo no llega porque se acaban los pasos | 2 |
| Un paso que deshace otro | lo que se abre para entrar se cierra al salir, y hay que cerrarlo | 3 y 5 |
| Abrir para encender y volver a cerrar | la ventana se abre para llegar al interruptor y se cierra después | 4 |
| Dos cerraduras en fila | la segunda llave está detrás de la primera puerta | 6 |
| Dos puertas, una abierta al final | la puerta tiene que quedar abierta para el que venga | 7 |
| Guardar lo que se llevó | hay que volver a dejar la llave donde estaba | 8 |
| Cerrar lo que se abrió, al final | cerrar antes deja lo que se busca dentro | 9 y 10 |

## La tabla del tramo 1

| Nivel | Casa | Cartas | Respuesta |
|---|---|---|---|
| 1 | el patio | 5 | Ve al gancho → Coge llave → Ve al cobertizo → Abre puerta → Coge regadera |
| 2 | el desván | 5 | Ve al portal → Coge llave → Ve al desván → Abre puerta → Enciende bombilla |
| 3 | el patio, al salir | 6 | Ve al gancho → Coge llave → Ve al cobertizo → Abre puerta → Coge regadera → Cierra puerta |
| 4 | el jardín | 6 | Ve a la caseta → Coge llave → Ve al jardín → Abre ventana → Enciende luz → Cierra ventana |
| 5 | el desván, con la puerta cerrada | 6 | Ve al portal → Coge llave → Ve al desván → Abre puerta → Enciende bombilla → Cierra puerta |
| 6 | la cocina | 7 | Ve al aparador → Coge llave → Ve a la cocina → Abre armario → Coge llave2 → Abre despensa → Coge harina |
| 7 | el taller | 7 | Ve al cajón → Coge llave → Ve al taller → Abre puerta → Coge llave2 → Abre armario → Enciende luz |
| 8 | el jardín, dejando la llave | 8 | Ve a la caseta → Coge llave → Ve al jardín → Abre ventana → Enciende luz → Cierra ventana → Ve a la caseta → Deja llave |
| 9 | la cocina, con la despensa cerrada | 8 | Ve al aparador → Coge llave → Ve a la cocina → Abre armario → Coge llave2 → Abre despensa → Coge harina → Cierra despensa |
| 10 | el taller, con el armario cerrado | 8 | Ve al cajón → Coge llave → Ve al taller → Abre puerta → Coge llave2 → Abre armario → Enciende luz → Cierra armario |

Los pasos no bajan dentro del tramo (5, 5, 6, 6, 6, 7, 7, 8, 8, 8), ningún nivel repite el tablero y la respuesta
de otro, y ninguna estrategia ciega gana: dejar las cartas como vienen acierta 0 de 10 y darlas la vuelta, 0.

## Cómo se comprueba

```
node packages/core/scripts/draft-helper-ladder.mjs          # la tabla entera y las estrategias ciegas
node packages/core/scripts/draft-helper-ladder.mjs --tabla  # la tabla en markdown
npx vitest run packages/core/tests/challenges/ayudante-check.test.ts
```

`ayudante-check.mjs` ejecuta los pasos sobre un mundo pequeño (sitios, cosas y lo que se lleva en la mano) y
devuelve dónde se para el ayudante. `checkLevel` acepta el nivel solo si hay un único orden que consigue la meta sin
pararse, y es el de la tabla. El mundo entiende ir, coger, dejar, abrir, cerrar, encender y apagar; una cosa puede
estar detrás de otra (`tras`) o cerrada con llave (`llave`), y un nivel puede fijar un tope de pasos.

**La regla que hace falta recordar:** una carta de más no puede ser un paso repetido, porque sería intercambiable
con el original y el nivel admitiría dos órdenes. Lo que sobra pide algo que en esa casa no hay.

## Lo que falta

- **Los tramos 2 y 3.** Dirección pidió subir primero los diez niveles del tramo 1 y seguir cuando estén aprobados.
  Cuando toque: en el 2, pasos de más y palabras con dos sentidos («llave» de puerta y de grifo, «hoja» de árbol y
  de papel, «banco» de sentarse y de carpintero, que son las que aprobó Dirección); en el 3, decir dónde se perderá
  el ayudante, con dos casos por nivel.
- **El motor de la familia** y el dibujo de la casa y del ayudante, que esperan a la tabla aprobada.

## Preparado para el tramo 2: palabras con dos sentidos

Dirección aprobó tres palabras que se pueden entender de dos maneras: «llave» (de puerta y de grifo), «hoja» (de
árbol y de papel) y «banco» (de sentarse y de carpintero). El simulador ya las admite: una cosa puede llevar un
`nombre` distinto de su identificador, así que puede haber dos «llave» en la casa.

El ayudante hace lo que se le dice y no adivina: coge la que tiene a mano. Si la que coge no es la de la puerta, se
para al abrirla y se ve dónde. Lo comprueban dos pruebas de `ayudante-check.test.ts`; los niveles del tramo 2 se
escribirán cuando Dirección apruebe el tramo 1.

**La regla, dicha entera.** El ayudante no distingue dos cosas por su nombre: si ya lleva una «llave» en la mano y
le pides «coge llave», se para y dice que ya la lleva, aunque la otra esté en el suelo a sus pies. Es a propósito:
hace lo que se le dice y no elige por su cuenta. Los niveles del tramo 2 no pueden depender de ese detalle sin
decirlo en la frase del nivel; lo apuntó QA al aprobar el motor.

## Diseño del tramo 2, sin filas todavía

Dirección pidió «pasos de más y palabras con dos sentidos» para el tramo 2, y aprobó tres palabras: «llave» (de
puerta y de grifo), «hoja» (de árbol y de papel) y «banco» (de sentarse y de carpintero). Esto es lo que hará falta
cuando apruebe el tramo 1; no hay ninguna fila escrita.

**Formas de casa para el tramo 2**, cada una con su trampa:

| Forma | La trampa | Qué aprende |
| --- | --- | --- |
| La casa de las dos llaves | dos cosas se llaman «llave»; el ayudante coge la que tiene a mano y la puerta no abre | que una palabra sola no basta si hay dos iguales |
| El banco del jardín | «banco» es el de sentarse y el de carpintero, y están en sitios distintos | que hay que decir cuál |
| La hoja de papel y la hoja del árbol | «hoja» se coge o se señala, y solo una sirve para escribir | que el nombre no dice para qué sirve |
| Los pasos de más | una carta pide algo que en esa casa no hay, y el ayudante se para si la usa | que las órdenes que sobran estorban |
| El paso que ya está hecho | una carta repite algo que ya se hizo, y repetirlo para al ayudante | que el orden importa, no solo la lista |

**Cómo se comprobará**, igual que el tramo 1: un solo orden llega a la meta sin pararse, y es el de la tabla. Con
palabras de dos sentidos, el nivel tiene que dejar claro cuál se coge: si las dos están al alcance, el nivel no vale
porque admitiría dos respuestas.

