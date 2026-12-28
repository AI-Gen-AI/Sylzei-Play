# 3.6.7.04 (a) · Sesión de juego del Techdomo, sin pantalla

Trozo (a) de la [tanda del 27/12/2026](encargo-desarrollo.md), con la [maqueta aprobada](maqueta-techdomo/README.md) como referencia.

## Qué hace

`apps/web/src/challenges/techdomo/session.ts` compone el motor real (`teachFamily`) con las frases aprobadas y con las ayudas, en el mismo orden que la maqueta:

- **Enseñar (1–6 y 8–20).** Primero el cartel de las bandejas y lo nuevo del nivel; al segundo intento, la pista; al tercero, «prueba con estas» y brillan unas piezas que sirven. Al fallar se repite el mismo caso y se dice qué entendió mal la máquina.
- **Encontrar el malo (7).** Se dice la regla y se busca la pieza mal puesta. Tocar una que ya estaba bien no acierta y gasta el «a la primera».
- **Predecir (21–30).** Los ejemplos y lo que la máquina ya ha colocado se cuentan en orden; al fallar llega **otro caso** del mismo nivel, y desde el tercer intento se tachan las ideas imposibles. «No se puede saber» es una respuesta de pleno derecho.
- **Cierre de tramo.** El 10 y el 20 avisan de que se piensa de otra manera; el 30 cierra con «No estaba rota…» y «¡El taller vuelve a funcionar!».

## Qué no hace

No dibuja, no elige piezas, no decide si se gana y no guarda nada. No da puntos: `AWARD` y la partida son de otros carriles. No cambia `packages/core`, los esquemas ni `apps/web/src/content/torre`.

## Frases

Todas salen de `apps/web/src/content/techdomo/frases.ts`, copiadas tal cual de `maqueta-techdomo/codigo/voces.json`, que Presidencia aprobó el 27/12/2026. **No se escribe ninguna frase nueva.** Cada frase lleva su clave de grabación (`pixel_…`, `nova_…`, `max_…`); el audio se añade cuando se suba.

## Criterios

- **AC-168.** Colocar y quitar se puede siempre; la máquina no empieza hasta pulsar «Enseñar», y comprobar con piezas de menos no gasta intento.
- **AC-185, en la sesión.** Tras un intento fallido de enseñar, la sesión manda `classified` con dónde pone la máquina cada pieza que no era ejemplo.
- **AC-184.** Todo fallo de enseñar deja ver el fallo: o hay una pieza que va a la otra bandeja, o la sesión entrega la pieza extra que lo descubre.
- **AC-177, en lo que es texto.** Al fallar prediciendo sale otro caso, desde el tercer intento se tachan las ideas imposibles y «a la primera» no se da si hubo algún fallo. El motor no lo impone: lo lleva la sesión.
- Los 30 niveles se terminan, acertando y fallando, sin quedarse sin salida.

## El ejemplo guiado del nivel 1

`tutorial.ts` cuenta el ejemplo tal como lo cuenta la maqueta, con las mismas frases aprobadas: el niño ordena cuatro piezas donde quiera, la máquina le copia, se equivoca con una y no sigue hasta que el niño la pone en su sitio. Dura hasta que el niño ha visto que la máquina no estaba rota, solo había aprendido otra cosa. La pantalla decide cuándo encadenarlo con el nivel 1.

## La pieza de justicia (AC-184)

Cuando la máquina aprende otra cosa pero acierta con todas las piezas que quedan, el niño oiría que ha fallado sin verlo. La sesión entrega entonces una pieza más, como la maqueta: la misma que una de las que quedan, cambiada solo en lo que importa, de modo que la máquina la pondría en la otra bandeja. Sale como `extra` en los efectos del fallo y la pantalla la coloca.

Se comprobó con todos los grupos de ejemplos, no con uno por semilla: en el nivel 1, semilla 1, con las piezas 1 y 2 (redonda naranja y cuadrada azul), la máquina aprende el color y acierta con las otras dos, así que sin la pieza extra el fallo sería invisible. La prueba recorre los 30 niveles y comprueba que todo fallo de enseñar o enseña el fallo o trae la pieza que lo descubre.

## Pendiente

- Encadenar el ejemplo con el nivel 1 en la pantalla.
- La pantalla (b) y el dedo y los niveles (c), que se montan sobre esta sesión.
- La comparación lado a lado con la maqueta y el iPad físico: son de Dirección.
