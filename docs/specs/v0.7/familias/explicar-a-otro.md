# Explicar a otro (3.6.7.09)

Tabla de 30 niveles. El ayudante hace literalmente lo que se le dice: el programa ejecuta los pasos y mira dónde
se para, que es lo que pedía el encargo. Ninguna fila se escribe a mano.

## Lo que hace el juego

Hay que contar los pasos para que el ayudante consiga algo. Cada carta es una orden corta: «Ve a la caseta»,
«Coge la llave», «Abre la verja», «Enciende la luz». El ayudante no supone nada: si la orden no se puede dar
donde está, se para ahí y se ve el paso.

## Los tres tramos

| Tramo | Niveles | Qué se pide |
| --- | --- | --- |
| 1 · Una regla | 1 a 10 | Decir los pasos en orden |
| 2 · Despistes | 11 a 20 | Pasos de más: hay cartas que piden cosas que en esa casa no hay |
| 3 · Predecir | 21 a 30 | Decir dónde se perderá el ayudante |

## Las seis historias

Cortas y de casa, sin nombres ni sucesos de la serie: el patio, la cocina, el taller, el jardín, el desván y la
caseta. En cada una hay una llave en un sitio, una puerta con llave, y detrás de la puerta lo que hace falta para
encender la luz (un fusible, una bombilla, unas pilas). Los seis pasos son siempre los mismos y siempre están
forzados: sin la llave no se abre, sin abrir no se coge, sin lo de dentro no se enciende.

## La tabla

| Nivel | Historia | Cartas | Respuesta |
|---|---|---|---|
| 1 | el patio | 3 | Ve a gancho → Coge llave → Ve a cobertizo |
| 2 | la cocina | 3 | Ve a aparador → Coge llave → Ve a cocina |
| 3 | el taller | 4 | Ve a cajón → Coge llave → Ve a taller → Abre armario |
| 4 | el jardín | 4 | Ve a caseta → Coge llave → Ve a jardín → Abre verja |
| 5 | el desván | 5 | Ve a cómoda → Coge llave → Ve a desván → Abre baúl → Coge fusible |
| 6 | la caseta | 5 | Ve a estante → Coge llave → Ve a caseta → Abre taquilla → Coge pilas |
| 7 | el patio | 5 | Ve a gancho → Coge llave → Ve a cobertizo → Abre puerta → Coge fusible |
| 8 | la cocina | 6 | Ve a aparador → Coge llave → Ve a cocina → Abre despensa → Coge bombilla → Enciende luz |
| 9 | el taller | 6 | Ve a cajón → Coge llave → Ve a taller → Abre armario → Coge bombilla → Enciende luz |
| 10 | el jardín | 6 | Ve a caseta → Coge llave → Ve a jardín → Abre verja → Coge bombilla → Enciende luz |
| 11 | el desván | 7 | Ve a cómoda → Coge llave → Ve a desván → Abre baúl → Coge fusible → Enciende bombilla |
| 12 | la caseta | 7 | Ve a estante → Coge llave → Ve a caseta → Abre taquilla → Coge pilas → Enciende linterna |
| 13 | el patio | 7 | Ve a gancho → Coge llave → Ve a cobertizo → Abre puerta → Coge fusible → Enciende luz |
| 14 | la cocina | 7 | Ve a aparador → Coge llave → Ve a cocina → Abre despensa → Coge bombilla → Enciende luz |
| 15 | el taller | 7 | Ve a cajón → Coge llave → Ve a taller → Abre armario → Coge bombilla → Enciende luz |
| 16 | el jardín | 7 | Ve a caseta → Coge llave → Ve a jardín → Abre verja → Coge bombilla → Enciende luz |
| 17 | el desván | 8 | Ve a cómoda → Coge llave → Ve a desván → Abre baúl → Coge fusible → Enciende bombilla |
| 18 | la caseta | 8 | Ve a estante → Coge llave → Ve a caseta → Abre taquilla → Coge pilas → Enciende linterna |
| 19 | el patio | 8 | Ve a gancho → Coge llave → Ve a cobertizo → Abre puerta → Coge fusible → Enciende luz |
| 20 | la cocina | 8 | Ve a aparador → Coge llave → Ve a cocina → Abre despensa → Coge bombilla → Enciende luz |
| 21 | el patio | tirada de 6 y cuatro respuestas | se para en el paso 2 |
| 22 | la cocina | tirada de 6 y cuatro respuestas | se para en el paso 4 |
| 23 | el taller | tirada de 6 y cuatro respuestas | se para en el paso 2 |
| 24 | el jardín | tirada de 6 y cuatro respuestas | se para en el paso 4 |
| 25 | el desván | tirada de 6 y cuatro respuestas | se para en el paso 2 |
| 26 | la caseta | tirada de 6 y cuatro respuestas | se para en el paso 4 |
| 27 | el patio | tirada de 6 y cuatro respuestas | se para en el paso 4 |
| 28 | la cocina | tirada de 6 y cuatro respuestas | se para en el paso 2 |
| 29 | el taller | tirada de 6 y cuatro respuestas | se para en el paso 4 |
| 30 | el jardín | tirada de 6 y cuatro respuestas | se para en el paso 2 |
{
  "niveles": 30,
  "ok": true,
  "faltan": [],
  "filasMal": [],
  "problemas": [],
  "sitios": [
    1,
    3,
    2,
    4,
    1,
    3,
    4,
    2,
    3,
    1
  ],
  "comoVienen": 0
}

## Cómo se comprueba

```
node packages/core/scripts/draft-helper-ladder.mjs          # la tabla entera y las estrategias ciegas
node packages/core/scripts/draft-helper-ladder.mjs --tabla  # la tabla en markdown
npx vitest run packages/core/tests/challenges/ayudante-check.test.ts
```

`ayudante-check.mjs` ejecuta los pasos sobre un mundo pequeño (sitios, cosas y lo que se lleva en la mano) y
devuelve dónde se para el ayudante. `checkLevel` acepta el nivel solo si hay un único orden que consigue la meta
sin pararse, y es el de la tabla. `checkPredict` exige que de las cuatro respuestas ofrecidas solo una diga el
paso donde se para de verdad.

Una carta de más **no puede ser un paso repetido**: sería intercambiable con el original y el nivel admitiría dos
órdenes. Lo que sobra pide algo que en esa casa no hay («Coge la escalera», «Abre la ventana»), y el ayudante se
para en cuanto lo intenta.

## Las estrategias ciegas, medidas

| Estrategia | Resultado |
|---|---|
| Dejar las cartas en el orden en que vienen | 0 de 20 |
| Predecir con un sitio fijo | como mucho 3 de 10 por sitio (tope 3) |
| Repetir el sitio de la respuesta anterior | nunca tres seguidas |

Los sitios de la respuesta en predecir son 1, 3, 2, 4, 1, 3, 4, 2, 3, 1.

## Lo que cumple de la revisión

- El programa ejecuta los pasos y mira el resultado, como pedía el encargo del 29/12.
- Un caso en 1 a 20 y dos distintos en 21 a 30.
- Las cartas en la mesa no bajan dentro de un tramo: 3, 3, 4, 4, 5, 5, 5, 6, 6, 6 y después 7, 7, 7, 7, 7, 7,
  8, 8, 8, 8.
- Ningún nivel repite el tablero y la respuesta de otro.

## Lo que falta

- **Palabras con dos sentidos.** El tramo 2 pedía también palabras que se pueden entender de dos maneras (dos
  puertas con el mismo nombre y el ayudante abre la que tiene a mano). El motor lo admite —una cosa puede tener
  nombre repetido— pero la tabla todavía no trae ningún nivel así: hace falta decidir qué palabras se prestan.
- El motor de la familia y el dibujo de las cartas para AC-194.
- El papel del ayudante en pantalla: cuánto tarda en hacer cada paso y si se puede parar. Es presentación y no
  está decidido.
