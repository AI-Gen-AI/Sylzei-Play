# 3.6.7.05 · Medidor de dificultad y jugador automático por niveles

[WBS 3.6.7.05](../../../../docs/project/wbs/v0.7/actividades.csv) y [escalera de niveles](../../../../docs/specs/v0.7/niveles.md). Implementa Desarrollo; revisa QA independiente. No cambia la aplicación ni el motor: mide lo que ya hay.

## Qué mide

Por familia y por nivel, con el motor, no con la pantalla ni el reloj:

- **Pasos:** longitud de la solución que da el motor (`solve`).
- **Decisiones:** momentos de esa solución en los que había más de una jugada legal.
- **Respuestas:** jugadas legales al empezar, que es la *k* de la tabla de niveles.
- **Acierto al azar:** cuántos casos gana quien no mira el caso, con el intento a la vista que declara la propia familia. Se mide caso a caso con un generador reproducible.
- **Un caso dibujado por nivel:** el tablero de Órdenes y caminos y las piezas del Techdomo, dibujados desde los datos del motor.
- **Niveles que bajan:** los que puntúan menos que el anterior del mismo tramo. No se marcan los primeros de tramo ni los respiros declarados (`gentle`).

La hoja HTML lleva una sección por familia con la tabla de niveles y los que bajan marcados.

## Ejecutar

Desde la raíz, con `corepack pnpm install --frozen-lockfile`:

```sh
SYLZEI_DIFFICULTY_DIR=/tmp/dificultad corepack pnpm --filter @sylzei/web exec vitest run tests/difficulty-meter.test.ts
```

Sin `SYLZEI_DIFFICULTY_DIR` la prueba solo mide y comprueba; con él escribe `dificultad.html` y `dificultad.json` en ese directorio. Abre `dificultad.html` en el navegador. No hay servicio externo, ni subida, ni nada que forme parte del bundle.

La prueba incluye una familia de control que baja a propósito, para comprobar que el medidor lo señala, y mide las familias que hoy tienen motor y escalera: Órdenes y caminos (6 niveles) y Techdomo (30). Las canciones y las ideas entran cuando su escalera esté aprobada, sin tocar el medidor.

## Lo que ya ha encontrado

- **Órdenes y caminos, niveles 4 y 6:** puntúan menos que el nivel anterior. Coincide con lo que Dirección anotó en `niveles.md` sobre esa tabla.
- **Techdomo, nivel 24:** con 50 casos el azar llegó justo al 20 %; con 200 baja al 10,5 %. Es ruido de muestra pequeña, no un fallo del nivel: el umbral de AC-179 se mide con 200 casos o más, como ya hace la batería de la familia. El aviso queda en la salida de la prueba para no volver a leerlo como un hallazgo.

## Lo que no hace

No aprueba una tanda ni sustituye a QA, al iPad real ni a la revisión de Dirección. No dibuja la pantalla: dibuja el caso del motor. Los números de dificultad son una hipótesis hasta que los niños jueguen.
