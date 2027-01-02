# 3.6.4.01 · Jugador automático

[Contrato del Taller y AC-159](../../../../docs/specs/v0.7/universo.md#36401-jugador-automático). Prerrequisito: 3.4.2.01 (escenas a pie aceptadas en la rama de Dirección). Implementa Desarrollo; revisa G5. No cambia la aplicación ni el registro de zonas.

Dos cortes en la misma herramienta:

- **Primer corte, el tramo a pie** (`player.ts`): Torre y Jardines, Max y Nova, cuatro tamaños, más la zona sin salida.
- **Segundo corte, la aventura entera** (`story.ts`): diálogos, ejemplo guiado, reto con fallo y con pista, y salir a medias. Es el trozo que el WBS daba por pendiente.

## Ficha SDD · AC-159

| Caso local | Dado | Cuando | Entonces |
|---|---|---|---|
| TC-159-A | Jugador aislado, Torre o Jardines, Max o Nova | Chrome toca el destino sugerido y luego el siguiente | El recorrido muestra los destinos en orden y la pantalla anuncia la llegada; se ofrece una captura por momento en 1180×820, 820×1180, 390×844 y 320×568. |
| TC-159-B | Página de prueba con el segundo destino visible y sin salida | Chrome toca el segundo destino | La espera termina desde la última acción y señala escena, héroe, tamaño, momento y señal esperada; no lo cuenta como una llegada. |
| TC-159-C | Aventura entera, un héroe y un tamaño | Chrome escucha cada frase, se equivoca, pide pista, prueba a salir y llega al cierre | La aventura termina con energía ganada y una captura por momento, sin que nada tape las piedras ni se salga de la pantalla. |
| TC-159-D | La primera pantalla de diálogo | Chrome toca «Sigue» dos veces seguidas | Avanza una frase y solo una; ningún toque de más salta el momento de caminar. |

La llegada no equivale a terminar una aventura. La reanudación persistente (3.2.5.01) sigue fuera de este tramo: el jugador recorre la aventura de una tirada, como un niño que no cierra la pestaña. Chrome local no sustituye al iPad físico.

## Qué juega el segundo corte

En `/jugar/torre?modo=dialogo`, con Max y con Nova:

1. **Perfecto** — el tramo a pie del primer corte y la entrada de la aventura.
2. **Con fallos** — una luz equivocada en el ejemplo guiado, una fila equivocada en el reto y una piedra que no ayuda. Comprueba que lo acertado se queda y que el fallo se explica.
3. **Pidiendo ayuda** — pide pista y comprueba que la ayuda no termina el reto sola.
4. **Saliendo a medias** — «Volver» pregunta y quedarse no pierde nada.
5. **Tocando sin parar** — dos toques seguidos avanzan una sola frase (TC-159-D).

Cada momento se nombra `story-<héroe>-<tamaño>-<nn>-<momento>`, con el nombre del momento tomado del `data-beat` de la pantalla (`llegada`, `carta`, `ejemplo-ofrecido`, `reto-fallo`, `reto-pista`, `mesa-ideas`, `ensenar`, `mapa`, `cierre`…), más los momentos propios del jugador (`ejemplo-fallo`, `salir-pregunta`). El nombre es único dentro de la pasada: una captura por momento.

## Ejecutar

Desde la raíz, con `corepack pnpm install --frozen-lockfile`, Node 22 y Chrome (o `CHROME_BIN`):

```sh
SYLZEI_ADVENTURE_PLAYER=1 node apps/web/scripts/test-storage-browser.mjs
```

Para guardar la hoja local y sus PNG de escala 1, usa además `SYLZEI_EVIDENCE_DIR` con un directorio nuevo. Abre `index.html` en ese directorio. Para una pasada focal usa `SYLZEI_TEST_FILTER`, por ejemplo `390x844.*nova`; la ejecución normal cubre las combinaciones completas.

La aventura entera tarda alrededor de dos minutos por héroe y tamaño, y el arnés corta la suite a los ocho minutos, así que la tanda completa se hace en cuatro pasadas, una por tamaño, y se unen al final:

```sh
for size in 1180x820 820x1180 390x844 320x568; do
  SYLZEI_ADVENTURE_PLAYER=1 SYLZEI_TEST_FILTER="$size" SYLZEI_EVIDENCE_DIR="/tmp/evidencia/$size" \
    node apps/web/scripts/test-storage-browser.mjs
done
node apps/web/tools/adventure-player/merge-evidence.mjs /tmp/evidencia "Taller Sylzei · tanda del 27/12 · diálogos y retos"
```

`merge-evidence.mjs` une las capturas de las cuatro carpetas en una sola hoja. No usa ningún servicio externo ni sube nada.

No uses otra instalación, servidor remoto, ni ningún perfil o partida real. El programa usa el perfil temporal y el servidor de bucle local de la suite ya existente. Las capturas usan movimiento reducido para fijar el momento, no cubren animación. Los PNG son evidencias, no arte nuevo ni referencias aprobadas. No incluyas los resultados generados en el bundle o el repo.

## Tanda del 27/12 · la tanda completa

Con la base `d3a1da6`, la aventura entera pasa con los dos héroes y los cuatro tamaños: ocho pasadas de 25 momentos, 200 capturas, más las 48 del tramo a pie. Se generan con una pasada por tamaño y se unen con `merge-evidence.mjs`.

Abrir la página incluye una compilación local en frío. Por eso la primera espera del jugador es de 30 s y no de los 9 s de cada paso: un arranque lento no es un callejón sin salida del juego. Con 9 s, la pasada de 1180×820 con Nova fallaba al abrir y no por un defecto de la pantalla.

## Doble toque y partida guardada (28/12)

- **TC-187, doble toque en todos los botones:** la aventura entera se juega tocando cada botón dos veces seguidas, a 16 ms, y tiene que llegar al cierre igual. Si un segundo toque repitiera la jugada, la pantalla se iría dos momentos por delante y el recorrido se pararía en el paso siguiente: el caso falla y dice en qué momento.
- **TC-159, partida guardada:** se activa una partida, se juega hasta un momento con nombre, se recarga la pestaña como quien cierra el navegador y se comprueba que vuelve al mismo momento, con los mismos destinos a la vista, y que sigue avanzando. La partida de la Torre trae su propio punto, así que el caso no exige empezar por el principio.
- Los dos casos limpian la base al empezar y al terminar: no dejan partida en el perfil temporal.

AC-190: el caso de la aventura entera gana, falla, pide pista, reintenta y llega al cierre en cada pasada, y las capturas van a los cuatro tamaños. Lo que aún no hace es recorrer «todos los niveles» de una familia de retos: eso entra con la pantalla de las canciones 11 a 30.

## En el CI

El jugador entra en `apps/web/scripts/test-browser-pr.mjs`, que es lo que corre en cada PR, con un trozo propio: la zona sin salida (AC-159), el toque que no para, el doble toque en todos los botones (AC-187) y la partida guardada. Son cuatro casos y algo menos de dos minutos. La tanda completa, a cuatro tamaños y con los dos héroes, se lanza a mano con el comando de arriba: no cabe en el tiempo del PR.

Un detalle del arranque: la primera espera de cada caso es de 30 s, no de los 9 s de cada paso. En el CI, con la máquina en frío, 9 s no bastaban y el caso de tocar sin parar fallaba al abrir, no por el juego. Y el paso del jugador se juzga por lo que el hijo escribe (`STORAGE_BROWSER n/n` sin ningún `FAIL`), no por su código de salida: al cerrar, la limpieza del perfil temporal puede fallar después de haber pasado todos los casos.
