# 3.6.4.05 · Medidor de la mesa de juego (AC-199)

[WBS 3.6.4.05](../../../../docs/project/wbs/v0.7/actividades.csv) y [encargo de cuatro carriles](../../../../docs/specs/v0.7/encargo-cuatro-carriles.md), AC-199. Implementa Desarrollo; revisa QA independiente. No cambia la aplicación: mide la pantalla del reto tal como está.

## Qué mide

Las cinco medidas de AC-199, a los cinco tamaños (320×568, 390×844, 820×1180, 844×390 y 1180×820), más las dos que pidió Dirección el 30/12:

1. **El objeto ocupa al menos la mitad de la pantalla.** Área del objeto entre área de la pantalla. Por debajo del 50 %, en rojo, y el aviso dice cuánto ocupa.
2. **Botones de texto, dos como mucho.** Cuenta los botones que enseñan palabras. Un dibujo con su nombre para el lector de pantalla no es un botón de texto.
3. **Una sola frase a la vista.** La del personaje sustituye a la del sistema: si se apilan, en rojo.
4. **Todo dentro de la pantalla.** Ninguna pieza medida se sale del ancho ni del alto.
5. **Todo lo que se toca llega a 44 por 44.** Botones y piezas tocables, con medio píxel de holgura por el redondeo del navegador.
6. **Nuevo · Ningún rótulo tapa al héroe ni al objeto.** Cruce de rectángulos en píxeles cuadrados. Al héroe, cualquier cruce lo tapa. Al objeto se le llega por sus piezas: un rótulo encima de una piedra, una ficha o una pieza que se toca lo tapa; uno que solo se apoya en el hueco del tablero no, y se apunta como aviso para que se vea. Dos cajas que solo se rozan no cuentan, y un rótulo que va detrás y el objeto lo oculta tampoco.
7. **Nuevo · Todos los botones caben en los cinco tamaños.** Los cinco tamaños medidos (si falta uno, en rojo), cada botón entero dentro de su pantalla, y el mismo botón presente en los cinco. Un botón que desaparece a 320×568 es un botón que no cabe: se dice con su nombre y el tamaño donde falta.

La séptima es a propósito estricta. Si una pantalla esconde un botón a un tamaño porque ahí no tiene sitio, eso es justo lo que hay que ver antes de que llegue a Dirección. Si Dirección prefiere que un botón pueda desaparecer a algún tamaño, se cambia en un sitio: `measureTable`, en `meter.ts`.

## El contrato de la pantalla

El medidor no adivina qué es cada cosa. Cada reto declara, con atributos, qué es qué:

| Atributo | Qué marca |
|---|---|
| `data-mesa="objeto"` | El objeto del reto: lo que se toca, el tablero, la planta, la máquina |
| `data-mesa="heroe"` | El héroe o el acompañante dibujado sobre la mesa |
| `data-mesa="rotulo"` | Cualquier cartel con palabras que se pinta sobre la mesa (pista, aviso, «En obras») |
| `data-mesa="frase"` | La frase única a la vista |
| `data-mesa="toque"` | Una pieza que se toca y no es un `button` |

Los botones no necesitan atributo: se cogen todos los `button` y `[role="button"]`. El nombre estable de una pieza sale de su `id`, su `data-mesa-id` o sus palabras, y es lo que se compara entre tamaños.

Mientras una pantalla no declare el contrato, el medidor la marca **sin contrato** en vez de darla por buena. Los adaptadores que leen las pantallas de hoy sin tocarlas viven en este mismo directorio, que es del carril 4: no hace falta pedirle archivos a nadie.

## Ejecutar

Desde la raíz, con `corepack pnpm install --frozen-lockfile`:

```sh
# Las siete medidas, con mesas de mentira (corre en cada PR con `pnpm -r test`)
corepack pnpm --filter @sylzei/web exec vitest run tests/game-table-meter.test.ts

# Las pantallas de verdad, a los cinco tamaños, con toques reales
SYLZEI_MESA_DIR=/tmp/mesa corepack pnpm --filter @sylzei/web run mesa
```

La prueba unitaria comprueba las siete medidas: objeto corto, tres botones de texto, dos frases, una pieza fuera de la pantalla, un toque de 43, un rótulo encima del héroe, otro encima de una piedra, uno en el hueco del tablero, uno que va detrás, un botón que se sale solo a 320×568, un tamaño que falta y un botón que desaparece a un tamaño.

El recorrido abre cada pantalla de `screens.mjs` en Chrome, entra en el reto con toques de verdad (nunca `click()`), mide y deja `mesa.html` y `mesa.json` en `SYLZEI_MESA_DIR`. Sale con 1 si alguna medida se pone en rojo. Con `SYLZEI_MESA_SHOTS=<carpeta>` guarda una captura por pantalla y tamaño, que es lo que se mira antes de creerse el número.

## Lo que ya ha encontrado

Canciones, nivel 11, medido el 30/12 con el programa:

- **La mesa ocupa el 24 % de la pantalla a 390×844, el 15 % a 820×1180 y a 1180×820 y el 41 % a 844×390.** AC-199 pide la mitad. En vertical quedan dos desiertos, arriba y abajo, que es justo lo que la revisión del 30/12 le reprochaba a otras pantallas.
- **Tres botones de texto:** Pista, Salir y Probar. La mesa de juego admite dos.
- **Las piedras y las notas miden 42 de ancho por 44 de alto**, no 44 por 44.
- **A 844×390, Probar se sale por abajo:** su caja acaba en 405 px de una pantalla de 390. La captura lo enseña cortado.
- Los rótulos «Canción 1» y «Canción 2» se apoyan en la mesa sin tapar ninguna pieza: la medida los apunta pero no los marca en rojo.

Órdenes y caminos, nivel 1, medido por la página de prueba de la Biblioteca (todavía no tiene dirección propia):

- **El tablero ocupa el 2 % de la pantalla a 1180×820** y el resto es cielo. Es el modelo de la mesa según el encargo y es el que peor sale.
- **Cinco botones de texto:** Avanzar, Girar a la izquierda, Girar a la derecha, Soltar el carrito y Pedir pista. La mesa de juego admite dos, y las flechas deberían ser fichas.
- **Las casillas del tablero miden 36,8 por 36,8** a 1180×820 y los botones de la fila 36 de alto: nada de eso llega a 44.

Techdomo **no se ha medido**: en este entorno el paquete `three` no queda enlazado en `apps/web/node_modules` y la pantalla no abre, así que la hoja la marca «sin medir» y no en verde. El adaptador está escrito pero **sin probar contra la pantalla**; lo probará la primera pasada donde las dependencias estén completas.

## Lo que falta (siguiente trozo)

- **El resto de familias** en cuanto tengan pantalla: Ordenar, Explicar, Redes, Medir, Dos puntos de vista, Comprobar y el Experimento justo.
- **Frenar de verdad en cada PR:** el paso del CI ya está, pero con `continue-on-error` para que no tumbe los PR de otros carriles mientras estas pantallas estén en rojo. Se quita esa línea y el medidor frena.

## Lo que no hace

No aprueba una pantalla ni sustituye a Dirección ni a QA. No mide el tacto ni el sonido, ni si el reto es divertido: mide lo que AC-199 dice que se puede medir con un rectángulo. Un objeto grande y feo pasa la primera medida, y eso no lo arregla este programa.
