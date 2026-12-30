# Encargo grande: cuatro carriles a la vez

Dirección, 30/12/2026. Presidencia quiere un juego de primer nivel: amplio, divertido y que apetezca volver a jugar. Desarrollo dispone de hasta cuatro agentes a la vez. Este documento dice qué hace cada uno, sin esperarse. Manda sobre el orden de [encargo-desarrollo.md](encargo-desarrollo.md); las reglas y los detalles de cada tarea siguen allí, en [universo.md](universo.md) y en [niveles.md](niveles.md).

## Dónde estamos de verdad

- **Hecho y bueno:** las reglas de cuatro familias de retos con treinta niveles, la Torre con los Jardines, el guion y las voces de la Biblioteca, el guardado y las pruebas.
- **El problema:** son piezas sueltas. `/` es una portada, `/jugar` abre el juego antiguo y la Torre, las canciones y el Techdomo viven en direcciones aparte. La Biblioteca ni siquiera tiene dirección. **Un niño que entra hoy no encuentra el juego nuevo.**
- **El segundo problema:** varias pantallas de retos siguen pareciendo formularios.

El objetivo de esta tanda es un solo juego: entrar, elegir héroe, andar por el mundo, resolver, ganar algo que se ve y querer ver qué hay detrás de la siguiente puerta.

## Qué hace que apetezca volver

Toda tarea se mide contra esta lista. Si no mejora al menos un punto, va detrás.

| Gancho | Cómo se nota en el juego |
|---|---|
| **Curiosidad** | Siempre se ve algo que todavía no se puede alcanzar, y se entiende qué falta |
| **Manos** | Tocar gusta por sí mismo: la pieza responde, pesa y suena en menos de 100 ms |
| **Error divertido** | Fallar enseña algo que da gusto ver, y repetir cuesta un toque |
| **Crecer** | El héroe cambia y puede hacer cosas nuevas, no solo tener más puntos |
| **Mundo que responde** | Lo que se resuelve cambia el sitio para siempre |
| **Hacer Syn** | Enseñar y ayudar une al niño con nuevos Sylzei. Sin azar y sin capturar |
| **Compartir** | El niño crea un reto y se lo pone a alguien que tiene al lado |

**Nunca:** rachas, avisos para volver, cuentas atrás, premios al azar, compras, comparación con otros niños ni castigo por faltar. Un reto dura de dos a cinco minutos y siempre se puede parar sin perder nada.

## Los cuatro carriles

Cada carril es dueño de sus archivos. Si necesita otro, lo pide en #22 y sigue con lo siguiente.

| Carril | Qué construye | Archivos |
|---|---|---|
| **1 · Un solo juego** | Entrar, viajar, guardar, evolucionar | `App.tsx`, `screens/HomePage.tsx`, `screens/SylzeiPlayApp.tsx`, `screens/adults/`, `adventure/map/`, `zones/`, `storage/` y, en `packages/core/src`, `progression/` |
| **2 · Retos que se tocan** | Las pantallas de los retos | `challenges/`, `mechanics/`, `screens/SongsScreen.tsx`, `screens/biblioteca/` y sus estilos |
| **3 · Retos que hacen pensar** | Tablas, reglas y niveles, sin pantalla | `packages/core/src/challenges/`, sus pruebas y programas, `docs/specs/v0.7/familias/` |
| **4 · Vida y calidad** | Álbum, Syn, ambiente, taller y pruebas | `adventure/album/`, `adventure/sound/`, carpetas nuevas `syn/` y `ambience/`, `apps/web/tools/`, `apps/web/tests/`, `apps/web/scripts/`, `.github/` |

Las rutas sin carpeta delante son de `apps/web/src/`. Todos pueden añadir pruebas propias. `docs/project/wbs` lo actualiza solo Dirección.

### Carril 1 · Un solo juego

1. **3.4.8.01 Un camino de principio a fin (nueva), en tres trozos.**
   - (a) `/jugar` abre la aventura nueva: elegir héroe y, en un toque, la Torre. Quien vuelve ve su héroe y «Seguir». El juego antiguo queda en la zona de adultos, para no perder partidas.
   - (b) Una función decide qué pantalla toca según lo guardado. Las pantallas no se llaman entre ellas.
   - (c) Mapa → Torre, Biblioteca, Techdomo y canciones, y vuelta al mismo punto. Lo que no tenga arte entra en gris y con el letrero «En obras» solo en la versión de prueba.
   - **AC-196:** desde `/`, sin escribir direcciones, un programa llega con los dos héroes a cada cosa jugable y vuelve al mapa. Cerrar en cualquier punto y volver sigue donde estaba.
2. Inicio: fuera la portada antigua y `NexoBand`. Es la rama `feat/inicio-portada`.
3. **2.3.1.03** la forma sale solo del recorrido. Después **3.4.4.02**, el medidor.
4. **3.6.1.03** viajar y guardar varias zonas. **3.6.1.04** el mapa crece con el registro.
5. **3.4.1.02** y **3.2.5.02** zona de adultos y copia. **5.2.1.06** partidas de la prueba.
6. **3.4.5.01** gran prueba y transformación en pantalla. **3.4.5.02** usar la habilidad. **2.2.3.05** al terminar.
7. **3.6.6.02 El mundo recuerda (nueva).** Cada zona tiene de tres a cinco estados, y lo resuelto se queda encendido, abierto o florecido. Primero en la Torre, con las luces y capas que ya existen.
   - **AC-197:** dos capturas del mismo sitio, antes y después, se distinguen sin leer; el estado se recupera al volver y sale de lo guardado, no de la pantalla.

### Carril 2 · Retos que se tocan

1. **Órdenes (#98), los cinco puntos de abajo.** La Biblioteca es la segunda zona del juego: tiene que lucir.
2. **Canciones (3.6.7.14):** la tarjeta es un solo objeto y «Probar» se ve en 320×568 y 844×390.
3. **Biblioteca:** las chispas que se anuncian son las que se suman.
4. **Techdomo (3.6.7.04):** pantalla de niveles delante (3.6.7.02), arrastrar con el dedo (3.6.7.03), pago por tramo (rama `feat/ac-171-pago-por-tramo`) y entrada desde el mapa. En vertical queda vacía la mitad de abajo: la mesa sube de tamaño. Personajes, luz y máquina final los pone Dirección.
5. **Experimento justo (3.6.7.15):** la sesión sin pantalla y el tablero, con las correcciones de la ficha.
6. **Ordenar, Explicar, Redes, Medir, Dos puntos de vista y Comprobar:** una ficha dibujada por familia (niveles 1, 11 y 21) en cuanto el carril 3 tenga su tabla. Después, la pantalla.
7. **3.6.7.16 Práctica libre (nueva):** una sala con todas las familias abiertas, para jugar sin historia.
   - **AC-198:** desde el mapa se llega a cualquier nivel abierto en tres toques; ganar ahí paga igual que en la historia y nunca dos veces.

**La mesa de juego.** Regla común de aspecto para todos los retos, para no volver a hacer formularios:

- El objeto del reto ocupa **al menos la mitad** de la pantalla. En vertical no quedan zonas vacías grandes.
- Se toca **la cosa**, no un botón con su nombre. Las flechas son fichas; el agua se toca en la regadera; el hilo se tira.
- Botones de texto, dos como mucho: probar y pista. Lo demás es objeto o dibujo con su nombre para el lector de pantalla.
- Una sola frase a la vista. La del personaje sustituye a la del sistema: no se apilan.
- Cada toque responde en menos de 100 ms. El resultado dura entre uno y tres segundos y se puede saltar.
- **AC-199:** un programa mide todo esto en cada reto a 320×568, 390×844, 820×1180, 844×390 y 1180×820: tamaño del objeto, botones de texto, frases a la vista, todo dentro de la pantalla y todo lo que se toca de 44×44 o más.

### Carril 3 · Retos que hacen pensar

1. **Ordenar (3.6.2.04) y Explicar (3.6.2.05):** retoques de la revisión de abajo, motor con el contrato común y tramos 2 y 3.
2. **Redes (3.6.2.06 y 3.6.7.10):** tabla de 30 y motor.
3. **Medir (3.6.2.08 y 3.6.7.12), Dos puntos de vista (3.6.2.07 y 3.6.7.11), Comprobar (3.6.2.09 y 3.6.7.13):** igual.
4. **3.6.2.10 Dos familias por diseñar (nueva):** reflejos y simetría para las Llanuras, y unir dos ideas para el Mar de las Ideas. Una propuesta de una página por familia: el gesto, el error que enseña y treinta niveles en tres tramos.
5. **3.6.2.11 El reto del niño (nueva):** crear un nivel de Órdenes, Techdomo o Canciones y dárselo a quien está al lado. El programa avisa si no tiene solución.
   - **AC-200:** todo reto creado se puede resolver o no se deja guardar; no sale del aparato, no pide nombre ni acepta texto libre.
6. **Medidor (3.6.7.05)** con cada familia nueva, y hoja de dificultad al día en cada PR.

La tabla de cada familia se sube de diez en diez. **No se espera el visto bueno para empezar la familia siguiente.** Se permite adelantar el motor del tramo 1 junto a su tabla.

### Carril 4 · Vida y calidad

1. **3.6.4.05 Medidor de la mesa de juego (nueva):** el programa de AC-199, en cada PR. Lo primero, porque frena las pantallas pobres antes de que lleguen a Dirección.
2. **3.6.4.01 Jugador automático de punta a punta:** recorre el camino del carril 1 con los dos héroes y entrega una hoja con una captura por momento.
3. **3.4.5.04 y 3.6.5.01 Mis Sylzei:** álbum preparado para mil. Conocidos con dibujo aprobado y el resto en silueta. Datos de prueba neutros: «Prueba 001».
4. **3.6.5.02 Syn (nueva): en pausa,** a la espera de decisión de producto. Se pasa al punto 5.
5. **3.6.6.01 Ambiente:** luz según la hora, partículas, pasos y fondo que baja cuando alguien habla. Los sonidos fabricados o libres se proponen con su licencia: los aprueba Presidencia.
6. **3.4.5.05** la canción de cada día.
7. **3.4.6.01** carga: la primera pantalla, útil en menos de 3 s con red lenta, y nada de otra zona en la primera descarga. **3.4.6.02** accesibilidad del camino entero. Las dos se miden desde ya; se cierran tras 5.1.8.01.
8. **3.6.3.01** taller de zonas para Dirección. **3.6.4.03** comparar pantallas, en todas las nuevas.
9. **Orden en el repositorio (1.1.4.03):** cerrar #57, #58, #60, #61, #63, #64, #69, #74, #78 y #90 si su trabajo ya está dentro, cada uno con el commit que lo contiene. Si algo falta, se dice. De #10 y #24 a #44, solo la lista: decide Presidencia.

### Syn: conocer a un Sylzei (3.6.5.02)

> **En pausa desde el 30/12/2026.** Presidencia confirma el nombre y que Syn es la conexión entre humano y Sylzei. **La prueba, los pasos y AC-201 no están decididos:** es una decisión de producto. No se programa nada de esta tarea hasta que Dirección lo avise. El álbum (3.4.5.04 y 3.6.5.01) sigue.

Presidencia, 30/12/2026: el nombre es **Syn**, la conexión entre el humano y el Sylzei, y se llega a más Sylzei **ganando Syn**. Sustituye a «encuentros». Los pasos de abajo son la propuesta de Dirección; se construyen en gris y Presidencia los ve antes de darles aspecto.

1. **Ganar Syn.** Como ahora: enseñando lo aprendido y trayéndolo a casa. No hay otra forma de conseguirlo.
2. **Una luz responde.** Al llegar a cierta cantidad, un Sylzei de una zona abierta enciende su luz. El niño elige a cuál acercarse si hay varias.
3. **Mirar.** En su sitio se ve qué le pasa o qué le falta. Es observar una escena, no seguir huellas.
4. **La prueba de Syn, entre dos.** El niño ve una mitad y el Sylzei la otra: ninguno puede resolverla solo. Usa las familias de retos que ya existen.
5. **Queda unido.** Un hilo de luz lo une al niño en «Mis Sylzei». El Sylzei sigue viviendo en su casa y se le puede visitar.

- El Syn **abre y no se gasta**. No baja nunca, ni por fallar ni por faltar días.
- Conocer Sylzei **no es obligatorio** para que el héroe crezca ni para seguir la historia.
- Las cantidades son un dato aparte, provisional, que fija Dirección. El motor no las lleva escritas.
- **AC-201:** con el mismo recorrido se encienden siempre las mismas luces, sin azar ni fecha; el Syn no disminuye en ninguna acción; la prueba no se puede ganar con la información de una sola mitad; irse a medias no pierde nada.

**Para que sea nuestro.** Nada de capturar, lanzar objetos, combatir, entrenar para pelear, equipos ni catálogo numerado. Tampoco nombres, siluetas, sonidos o pantallas que recuerden a otra marca. Los datos de prueba se llaman «Prueba 001» y no llevan dibujo. Los dibujos y los nombres definitivos los aprueba Presidencia.

## Qué hace Dirección

- El aspecto final: escena del Techdomo, arte de la Biblioteca, personajes y animaciones.
- **2.6.3.01 (nueva):** la primera mesa de juego terminada, la de Órdenes en la Biblioteca, como modelo para las demás.
- Los guiones del Gran Árbol y de las Cámaras, y los tramos 4 a 10 del Techdomo.
- Todas las voces.
- Jugar y revisar cada entrega, y fusionar las que pasan.

## Cómo se entrega

1. **Un trozo que se juega, por PR.** Borrador, unas 600 líneas como guía, base en la rama de Dirección.
2. **Otro agente lo juega antes de llegar a Dirección.** El 1 revisa al 2, el 2 al 3, el 3 al 4 y el 4 al 1. Nadie revisa lo suyo. Pone qué jugó, con qué tamaño y qué encontró.
3. **Se juega con toques en la pantalla,** no llamando a `click()`, y se mira la captura.
4. **CI en verde antes de pedir revisión.** Un PR en rojo no se revisa.
5. **En cada pantalla:** captura a los cinco tamaños, al lado de la referencia aprobada.
6. **Nadie espera.** Con cuatro PR sin revisar en un carril, se pasa a la siguiente tarea independiente. Una duda se apunta y se elige lo más fácil de deshacer.
7. **Un parte al día en #22,** por carril: qué se puede jugar hoy que ayer no, qué PR está listo y qué está parado. Sin listas de archivos.

**Hecho no es que compile.** Hecho es que se puede jugar desde el inicio, se entiende sin que nadie lo explique y dan ganas de repetir.

**Primera meta: el camino.** Inicio → héroe → Torre → mapa → Biblioteca → Techdomo → volver, guardado y sin salirse del juego. Hasta que exista, los puntos 1 de los cuatro carriles van delante de todo.

Siguen los límites de siempre: 0 EUR, sin cuentas, datos de niños, telemetría ni compras, sin publicar, y sin arte, voces ni historia que no estén aprobados. **Las animaciones, el modelo del Techdomo y sus voces no se suben mientras el repositorio sea público.**

---

## Tercera revisión del 30/12

**Dentro:** #75, #81, #95 y #99. **Vuelve:** #98.

**#75, Techdomo.** Los cuatro puntos están resueltos. Jugados con toques de dedo dieciocho niveles a 390×844, entre ellos todos los que se atascaban, y otros cuatro a 320×568 y 844×390: todos se ganan y ninguna pieza queda tapada. Entra como base jugable. 3.6.7.04 no se acepta aún: falta el punto 4 del carril 2 y la escena final. Un arreglo de Dirección al fusionar: el primer toque podía perderse al abrir el nivel, porque el reinicio corría también al montar. Lo cazaba TC-185, pero el PR chocaba con la rama y su CI no llegó a correr. **Un PR que choca se pone al día antes de pedir revisión.**

**#81, medidor.** Entra. Que Órdenes ayude sin pedirlo es correcto con la regla actual.

**#95, Ordenar y Explicar.** Entran los comprobadores y las tablas del tramo 1, con estos retoques en el siguiente PR:

1. **Ordenar, colocación:** se varía. Los niveles 1 a 3 no pueden ganarse con el mismo gesto. Una prueba mide que ningún orden de salida se repite más de dos veces en el tramo entre niveles con las mismas cartas.
2. **Ordenar, frases:** «Sigue ardiendo», «Al rato» o «acaba» dicen el orden. La carta es un dibujo sin texto; el lector de pantalla describe lo que se ve («Vela corta, encendida»), sin contar lo que pasó antes.
3. **Explicar, arranque:** cinco cartas es mucho para el nivel 1, que lo hace un niño de 6 años. Los niveles 1 y 2 bajan a tres o cuatro pasos.
4. **Explicar, nombres:** «llave2» se ve como otra llave distinta, por su forma y su color.

**#99, ficha del Experimento justo.** Entra como estudio; la pantalla que dibuja **no** se aprueba. Correcciones:

1. **Mucha agua tapa la maceta roja y la vuelve azul,** igual que la maceta azul. El agua no se pinta encima: se ve en la tierra oscura y en la regadera llena o casi vacía.
2. **La sombra parece una luna.** Con sol entra luz por la ventana; en sombra, la persiana está bajada.
3. **Es un formulario:** ocho botones con palabras. Se toca la regadera, la persiana, la maceta y el sitio, sobre la propia planta.
4. **El 21 mide más de 900 px de alto** y enseña el resultado a la vez que hace la pregunta. Primero se predice, después pasan los días en las mismas dos macetas.

**#98, Órdenes.** Las reglas de la segunda pista van bien. Vuelve por esto:

1. **Rompe la prueba de navegador de la Biblioteca:** cambia el texto del botón de la segunda pista y la prueba busca el anterior. Se actualizan juntos, y siguen saliendo las frases aprobadas del guion.
2. **El tablero mide 174 px de ancho en una pantalla de 390,** y media pantalla queda vacía.
3. **El carrito es de supermercado y se ve tumbado al girar.** Se dibuja desde arriba, con el frente claro.
4. **Los botones miden de 36 a 38 px en la Biblioteca,** aunque el PR dice 44. La captura se hace dentro de la zona, no en el tablero suelto.
5. **Sigue habiendo cinco botones con texto y tres mensajes apilados.** Se aplica la mesa de juego: fichas de flecha, una frase.
