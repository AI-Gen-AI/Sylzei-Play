# 3.6.7.05 · Medidor de dificultad y jugador automático por niveles

[WBS 3.6.7.05](../../../../docs/project/wbs/v0.7/actividades.csv) y [escalera de niveles](../../../../docs/specs/v0.7/niveles.md). Implementa Desarrollo; revisa QA independiente. No cambia la aplicación ni el motor: mide lo que ya hay.

## Qué mide

Por familia y por nivel, con el motor, no con la pantalla ni el reloj:

- **Gestos:** lo que toca el niño. Cuando `solve` no lo cuenta bien se mide aparte: en Órdenes y caminos, `solve` vacía la fila y la vuelve a poner, y un niño repara. Reparar una orden es **un** gesto, y la hoja dice cuántos de los gestos son de reparar.
- **Alternativas:** jugadas que puede sopesar a lo largo de la solución, sin contar la elegida. No es lo mismo que los gestos: mide cuánto hay que decidir en cada uno.
- **Respuestas:** jugadas legales al empezar, que es la *k* de la tabla de niveles.
- **Acierto al azar:** cuántos casos gana quien no mira el caso, con el intento que declara la propia familia y un generador reproducible. Se marca el nivel que llega al 20 %, con el mismo redondeo con el que la hoja escribe el porcentaje: si la hoja enseña 20 % o más, el nivel va marcado.
- **Comprobar sin tocar:** cuántos casos se dan por ganados al pulsar comprobar sin haber tocado nada. AC-191 dice que nunca puede pasar, así que cualquier nivel con uno solo sale marcado en rojo en la hoja.
- **Un caso dibujado por nivel:** el tablero de Órdenes y caminos, las piezas del Techdomo con su forma, color, agujero, tamaño y dibujo tal como los define la maqueta aprobada, la canción con sus piedras y las tarjetas con lo que suena, se tapa o falta.
- **Pista contra el mínimo (AC-193):** recorre la solución mínima preguntando a la familia en cada estado. Antes de juzgarla **se pide**, con `hintStep`, porque hay familias que no dan pista hasta que el niño la pide (en Órdenes, `hint` devuelve null mientras `help` sea 0); sin ese paso el medidor diría que la pista calla cuando nadie la ha pedido. Cuenta los estados con trabajo por delante en los que la pista habla (`hintGestures`), los estados ya resueltos en los que sigue hablando (`hintExtra`, «pista de más») y los estados con trabajo en los que calla (`hintSilent`). AC-193 pide que hable mientras falte algo y que se calle al terminar.
- **Parecido con el nivel anterior:** con los mismos casos, compara la solución del nivel con la del anterior. Si coinciden en cuatro de cada cinco casos o más, el nivel se marca como gemelo. No se marcan los primeros de tramo ni los respiros declarados.
- **Niveles que bajan:** los que necesitan menos gestos que el anterior del mismo tramo. No se marcan los primeros de tramo ni los respiros que declara Dirección, que la hoja señala como «fácil a propósito».

## Ejecutar

Desde la raíz, con `corepack pnpm install --frozen-lockfile`:

```sh
SYLZEI_DIFFICULTY_DIR=/tmp/dificultad corepack pnpm --filter @sylzei/web exec vitest run tests/difficulty-meter.test.ts
```

Sin `SYLZEI_DIFFICULTY_DIR` la prueba solo mide y comprueba; con él escribe `dificultad.html` y `dificultad.json` en ese directorio. Abre `dificultad.html` en el navegador. No hay servicio externo, ni subida, ni nada que forme parte del bundle.

La prueba incluye una familia de control que baja a propósito, comprueba que dos piezas distintas del Techdomo se dibujan distintas y que reparar cuenta un gesto, y mide las familias que hoy tienen motor y escalera: Órdenes y caminos (6 niveles), Techdomo (30), canciones (30) y el Experimento justo (30, con el motor del PR #80).

## Lo que ya ha encontrado

- **Canciones, nivel 6:** necesita menos gestos que el 5. Los diez primeros son las canciones de siempre, ordenadas por dificultad estimada y no medidas: la escalera de verdad empieza en el 11.
- **Canciones, nivel 28:** menos gestos que el 27.
- **Canciones, 21 y 22:** el azar llega al 20 %. Son los dos niveles que solo presentan el gesto, declarados fáciles a propósito en `niveles.md`; la hoja los marca como tales para que no se lean como un fallo.
- **Órdenes y caminos y Techdomo:** ningún nivel baja. Los niveles 3 y 5 de Órdenes, que estrenan reparar, dan un solo gesto y salen marcados como respiro.

## Lo que no hace

No aprueba una tanda ni sustituye a QA, al iPad real ni a la revisión de Dirección. No dibuja la pantalla: dibuja el caso del motor. Los números de dificultad son una hipótesis hasta que los niños jueguen.
