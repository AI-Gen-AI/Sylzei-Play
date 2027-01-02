# Especificación v0.7 — aventura de la Torre

Contrato entre el cimiento (sin pantalla) y las pantallas. Escrito por Dirección el 25/12/2026; Desarrollo lo revisa antes de pasar cada tarea a SPEC_READY. Plan: [WBS v0.7](../../project/wbs/v0.7/README.md). Qué construye Desarrollo y en qué orden: [encargo](encargo-desarrollo.md). Todas las zonas y los frentes 5 a 8: [universo](universo.md).

## Regla general

La pantalla **no decide**: manda una acción, recibe un estado y una lista de efectos, guarda el estado y luego cuenta los efectos. Los puntos, los premios, el siguiente momento y la forma salen siempre de `@sylzei/core`.

```ts
const paso = stepStory(TORRE, estado, accion);          // no toca pantalla, sonido ni disco
await guardar(paso.state, momentosDe(paso.effects));    // una sola transacción
await contar(paso.effects);                             // en orden, después de guardar
```

Una acción fuera de lugar devuelve el mismo estado sin efectos. Por eso un doble toque o una animación tardía no necesitan un control aparte.

## Piezas

| Pieza | Dónde | Para qué |
|---|---|---|
| `TORRE` | `apps/web/src/content/torre/guion.ts` | Guion completo, comprobado al cargar |
| `startStory`, `stepStory`, `currentBeat` | `packages/core/src/story` | Empezar, avanzar y saber dónde se está |
| `castLine(line, hero)` | igual | Quién habla y con qué grabación según el héroe; `null` si esa frase no toca |
| `guideSpot`, `spotReady` | igual | Destino del rastro de luz y sitios encendidos |
| `resumeStory` | igual | Retomar lo guardado, aunque esté dañado o sea de una versión anterior |
| `newMoment`, `greatTrialMoment` | `packages/core/src/journey` | Únicas formas de crear un momento para guardarlo |
| `JOURNEY_POLICY`, `journeyStatus`, `journeyGains` | `packages/core/src/journey` | Puntos, forma, lo que falta y lo que sumó cada momento |
| `journeyFromEvidence` | igual | Méritos anteriores de Max |
| `TORRE_SONGS`, `songHelp`, `songMerit`, `FRESH_LEVELS`, `afterSong` | `apps/web/src/content/torre/canciones.ts` | Niveles, pistas con su voz, mérito y qué ofrecer al acabar |
| `songNotes`, `firstWrongStone`, `freshSong` | `packages/core/src/songs` | Solución, primer fallo y versión nueva |
| `voces.json` | `apps/web/src/content/torre` | Texto de cada grabación |
| `PUERTA`, `memoriesOf` | `apps/web/src/content/torre/puerta.ts` | Guion de la gran prueba y recuerdos reales que se enseñan en la sala |
| `knockDoor`, `startTrial`, `stepTrial`, `resumeTrial`, `trialScene` | `packages/core/src/trial` | Qué hace la puerta, empezar, avanzar, retomar y qué se dice |
| `trialIdea`, `glowingStones` | igual | Las dos filas que se comparan y las luces que brillan para orientar |
| `abilityOf` | `packages/core/src/journey` | Habilidad de cada héroe y sitios que abre, según su forma |
| `/assets/voice/torre/{voice}.mp3` | `apps/web/public` | Audio de cada frase: `voice` es la clave de `castLine` y de `voces.json` |
| `SCENES`, `PARALLAX` | `apps/web/src/content/torre/escenas.ts` | Capas de la Torre y los Jardines, zonas por las que se camina y tamaño del héroe. El orden de `layers` es solo el de carga: para pintar se usa `stackOrder` |
| `stackOrder`, `heroHeight`, `isWalkable` | igual | Quién tapa a quién, altura del héroe según lo lejos que está y si un punto es suelo |
| `/assets/environments/{escena}/{id}.webp` | `apps/web/public` | Imagen de cada capa |
| `WORLD`, `routeBetween`, `curveTo` | `apps/web/src/content/torre/mapa.ts` | Mapa del mundo: tamaño del héroe, edificios en pie, camino dibujado y sitios por descubrir. `zoom.near` es para pantalla ancha y `nearPortrait` para pantalla alta |
| `/assets/environments/mapa/{id}.webp` | `apps/web/public` | `mundo` es el fondo; los demás, un edificio por sitio |
| `scene-layers-preview-assets.json` | `docs/canon` | Manifiesto de las capas. No se carga en el juego. Se rehace con `apps/web/scripts/build-scene-manifest.mjs` |
| `world-map-preview-assets.json` | `docs/canon` | Manifiesto del mapa y de lo que no es canon en él. No se carga en el juego. Se rehace con `apps/web/scripts/build-map-manifest.mjs` |
| `voice-preview-assets.json` | `docs/canon` | Manifiesto de los audios. No se carga en el juego. Se rehace con `apps/web/scripts/build-voice-manifest.mjs` |

### Momentos del guion

| Tipo | Qué muestra la pantalla | Acción |
|---|---|---|
| `TALK` | `lines` al entrar | `NEXT` al terminar |
| `WALK` | Sitios y destino de `guideSpot`, con su `goal` | `ARRIVE` cuando el héroe llega, no al tocar |
| `EXAMPLE` | Ejemplo resuelto por los dos; se puede saltar | `NEXT` |
| `IDEAS` | Dos ideas y las piedras que faltan | `REVEAL` |
| `BUILD` | Fila con huecos | `PLACE`, `CHECK`, `HINT` |
| `CHOICE` | Pregunta y opciones | `PICK` |
| `TEACH` | Pregunta y razones, en orden barajado | `PICK` con la posición original |
| `END` | Enganche final | — |

`TALK`, `ask`, `goal` y las frases de `IDEAS` se cuentan al entrar en el momento, también al reanudar. Los efectos `SAY` son lo nuevo que se dice a raíz de una acción.

### La puerta de la Torre

Texto y reglas aprobados: [gran-prueba.md](gran-prueba.md). Se usa igual que la historia: acción → estado y efectos → guardar → contar.

```ts
const { door, lines } = knockDoor(PUERTA, status, primeraVez);   // CLOSED, SINGING o CROSSED
const inicio = resumeTrial(PUERTA, guardado, heroe, status, semilla);  // null: no hay nada que empezar
const paso = stepTrial(PUERTA, estado, accion);
```

| Momento | Qué muestra la pantalla | Acción |
|---|---|---|
| `MEET` | La puerta y `buttons.MEET` | `PICK` |
| `EXAMPLE` | Frase a frase. Cada una trae su fila en `show`; la última se pone debajo de la anterior | `NEXT` |
| `DEFEND` | Las tres primeras luces y las dos ideas: `trialIdea(row.trio, "MIRROR_FIRST")` y `"REPEAT_FIRST"` | `PICK`: 0 espejo, 1 volver a empezar |
| `REVEAL` | Las dos ideas y la fila. Brillan `glowingStones(state)` | `REVEAL` |
| `TOGETHER`, `ALONE` | La fila con huecos, los tres números, `buttons.check` y `buttons.hint`. En `ALONE`, sin las ideas | `PLACE`, `CHECK`, `HINT` |
| `OFFER` | La pantalla de piedra, con `offerNote` bajo el primer botón | `PICK` |
| `OUT` | La fila apagada | `PICK` |
| `EXPLAIN` | Las tres razones, en orden barajado | `PICK` con la posición original |
| `ROOM` | Los pasos de `PUERTA.room`, uno a uno | `NEXT` al terminar todos |
| `EYES` | Fuera, con la forma nueva | `USE` al tocar la pantalla de piedra |

- **La puerta que canta:** `knockDoor` no trae frases en `SINGING`, porque al tocarla empieza `MEET`. `door.sings` se dice una vez, al llegar los puntos (la pantalla guarda que ya se dijo), y `door.goal` es la meta que queda escrita.
- **`trialScene`:** se dice al entrar en un momento desde otro y al abrir el juego. No se repite al pasar de `OFFER` a `ALONE`: ahí manda lo que traen los efectos.
- **Color de los recuerdos:** el mismo de cada punto en el medidor, también el de Syn.
- **`PICK` de `OUT`:** 0 otra fila, 1 canciones, 2 salir.
- **Semilla:** un entero nuevo cada vez que se empieza. Las filas salen de ella: cerrar y volver no las cambia.
- **`TRIAL_PASSED`:** en esa misma transacción se guarda `greatTrialMoment(status, { …, assistance })`. Después se cuentan los efectos.
- **Pasos de la sala:** `ENTER` se cierra la puerta; `RESONANCE` late la luz; `MEMORIES` aparecen `memoriesOf(…)`; `ATTUNE` mantener el dedo, con un botón de un toque al lado; `REST` el capullo, que se puede pasar; `EMERGE` primero la silueta y después la forma II; `BOND` el brillo entre los dos.
- **El Techdomo:** la niebla se quita según `abilityOf(heroe, status.formTier)`, no según `OPEN_PLACE`, que solo dice cuándo contarlo.
- **El dibujo de la puerta** está en `puerta-dibujo.ts`. `doorLook(door, estado)` dice cuántas luces brillan y cuántas hojas están abiertas. Las piezas van encima del suelo y debajo de objetos y personajes. En el plano cercano de la prueba no se pinta la capa `carteles`, que tapa el pie de la puerta.
- **La sala** es `DOOR.room`: llena la pantalla, centrada en el héroe, que se coloca y se mide con `DOOR.room.hero`.
- **La puerta en el patio** es un sitio opcional con `activity: "TRIAL"`. No tiene frases propias: las da `knockDoor`.

### La máquina del Techdomo

Texto propuesto y reglas: [techdomo.md](techdomo.md). Acción → estado y efectos → guardar → contar, como la historia.

```ts
const inicio = resumeSorter(MAQUINA, guardado, heroe, status.formTier, { seed, level: nextMachineLevel(momentos, heroe), explained });
const paso = stepSorter(MAQUINA, estado, accion);
const maquina = dealMachine(estado);   // piezas, bandejas y rasgos de la máquina que toca
```

| Momento | Qué muestra la pantalla | Acción |
|---|---|---|
| `MEET`, `AGAIN` | La máquina parada y sus dos botones | `PICK` |
| `WATCH` | `examples`, una a una, caen en `trayFor(maquina, hidden, pieza)` | `NEXT` al terminar |
| `SCAN` | La máquina con un ojo por cada rasgo de `features` | `USE` al tocarla |
| `TEST` | Las piezas `tests`, las tarjetas de ideas (apagada la de `ruledOut`, tachadas las de `crossedIdeas(estado)`) y las dos bandejas con lo ya probado. Brillan `glowingPieces(estado)` | `TEST`, `NAME`, `HINT` |
| `SHOW` | La pareja `demo.bad` con su frase y luego `demo.good` con la suya. Solo en la primera máquina | `NEXT` al terminar |
| `TEACH` | Las piezas `lessons`, los dos huecos y cada bandeja con el dibujo de lo que necesita el taller. Con `REMIND` o la segunda pista, también la pareja `demo.good`, con el rótulo «Ejemplo» para que no parezca la solución | `PLACE`, `CHECK`, `HINT` |
| `EXPLAIN` | Las razones, en orden barajado | `PICK` con la posición original |

- **Tiempo para leer:** con «reducir movimiento» se quitan las animaciones, nunca el tiempo de lectura de cada frase.
- **Teclado:** al repintar la mesa, el foco vuelve a la misma pieza o al primer botón útil.

- La pantalla nunca enseña `hidden` antes de que el niño lo diga.
- `explained` es si este héroe ya tiene `merit.techdomo.explicar`.
- Cada `AWARD` se guarda en la misma transacción que el estado, con `newMoment`.

## Datos que se guardan

- `journeyEvents`: un `JourneyEvent` por premio, creado siempre con `newMoment(anteriores, momento)`: si hoy ya se usó más ayuda en ese mérito, la conserva. Clave `eventId`; índice `[slotId+characterId]`. Nunca se borra ni se corrige uno: los puntos se recalculan.
- `eventId`: estable para el mismo premio, por ejemplo partida, héroe, intento y `meritKey`. Reintentar no duplica.
- Canciones: la `meritKey` es `songMerit(nivel)`, también en las versiones nuevas. Repetir otro día completa lo que faltó por usar pistas; no paga dos veces.
- Un mérito paga lo mejor que se haya hecho en él. Añadir un momento nunca resta, venga con el reloj que venga.
- Gran prueba: se guarda lo que devuelve `greatTrialMoment`. La forma sale de ese momento guardado y no se pierde aunque cambien los puntos necesarios.
- `localDay`: `localDayOf(timestampIso)`.
- `storyRuns`: un `StoryState` por partida, héroe y aventura.
- La gran prueba guarda un `TrialState` por partida y héroe, con las mismas reglas de revisión y de dos pestañas.
- La migración desde la versión 2 no toca las tablas actuales. Los méritos de Max se convierten con `journeyFromEvidence` al leer. La forma concedida entra como `grantedFormTier`.
- Cada guardado comprueba la revisión de la que partía. Gana la primera escritura válida; la otra pestaña recarga lo vigente y **descarta su gesto**, también si la partida se borró o se importó una copia mientras tanto. No se avisa con un error: se muestra el momento actual.
- Cerrar entre guardar y contar: el premio ya cuenta y no se repite. Al volver se cuenta la entrada del momento recuperado, sin repetir los efectos `SAY` ni la animación de puntos; el marcador ya sale con el total. Excepción para 3.4.5.01: si se cerró antes de ver la evolución, se enseña al volver, porque es el momento que el niño ha ganado.
- Reintentar la misma acción conserva su `eventId`. Otro intento otro día tiene un `eventId` nuevo con la misma `meritKey`.
- Al abrir una aventura se usa siempre `resumeStory`. Si el momento guardado ya no existe, vuelve al principio conservando los momentos vividos.

## Criterios y casos

Los casos con ruta ya existen y pasan. Los demás los escribe quien hace la tarea, antes de programarla.

| WBS | Criterio | Caso | Prueba |
|---|---|---|---|
| 2.3.1.01 | AC-071 Un mérito paga una vez, llegue como llegue | TC-071 | `packages/core/tests/journey.test.ts` |
| 2.3.1.01 | AC-072 La gran prueba solo se guarda si estaba abierta y sin ver la solución | TC-072 | igual |
| 2.3.1.02 | AC-073 Los méritos anteriores cuentan y no se duplican | TC-073 | igual |
| 2.2.2.05 | AC-074 Salir a medias conserva pistas y fallos | TC-074 | `packages/core/tests/eligibility.test.ts` |
| 2.3.2.01 | AC-075 Cada comienzo tiene un único final razonable | TC-075 | `packages/core/tests/songs.test.ts`, `apps/web/tests/torre-content.test.ts` |
| 2.3.3.01 | AC-076 Tocar al azar no rompe, no cobra dos veces ni salta retos | TC-076 | `apps/web/tests/torre-content.test.ts` |
| 2.3.3.02 | AC-077 Lo que se lee es lo que se oye | TC-077 | igual |
| 3.2.5.01 | AC-078 Si falla el guardado no se cuenta ningún efecto y se puede reintentar | TC-078 | por escribir |
| 3.2.5.01 | AC-079 Cerrar entre guardar y contar no pierde ni repite el premio, y al volver no se repiten sus efectos | TC-079 | por escribir |
| 3.2.5.01 | AC-080 Dos pestañas con la misma partida no duplican ni retroceden; el gesto atrasado se descarta, también tras borrar o importar | TC-080 | por escribir |
| 3.2.5.02 | AC-081 Exportar, borrar e importar devuelve los mismos puntos y el mismo momento | TC-081 | por escribir |
| 2.3.1.03 | AC-082 Un solo diagnóstico sin ayuda no cambia la forma | TC-082 | por escribir |
| 2.3.1.03 | AC-083 Una partida que ya tenía la forma II la conserva | TC-083 | por escribir |
| 3.4.1.01 | AC-084 Partida nueva: un toque en Nova y se está en la Torre con ella | TC-084 | por escribir |
| 3.4.2.01 | AC-085 A 1180×820 y 390×844 el destino y el botón principal se ven sin deslizar | TC-085 | por escribir |
| 3.4.2.01 | AC-086 Tocar otro sitio mientras camina cambia el destino, y el reto se abre al llegar | TC-086 | por escribir |
| 3.4.2.02 | AC-087 Diez toques seguidos en Continuar no se saltan una decisión | TC-087 | `apps/web/tests/dialogue-panel-browser.ts` |
| 3.4.2.03 | AC-088 Sin archivo de voz se lee el texto y el juego sigue | TC-088 | `apps/web/tests/voice.test.ts` |
| 3.4.3.01 | AC-089 A 320 px las seis piedras caben y miden 44 px o más de alto | TC-089 | `apps/web/tests/dialogue-panel-browser.ts` (TC-180 a 320 px) |
| 3.4.3.01 | AC-090 Tras un fallo quedan puestas las piedras acertadas | TC-090 | `apps/web/tests/torre-content.test.ts` y `apps/web/tests/dialogue-panel-browser.ts` |
| 3.4.3.03 | AC-091 La razón correcta no está siempre en el mismo sitio | TC-091 | `apps/web/tests/dialogue-panel-browser.ts` |
| 3.4.4.02 | AC-092 El medidor lleno y la gran prueba abierta coinciden siempre | TC-092 | `packages/core/tests/journey.test.ts`; falta en pantalla |
| 2.3.1.01 | AC-093 Añadir un momento nunca resta y la forma ganada no se pierde | TC-093 | `packages/core/tests/journey.test.ts` |
| 2.3.1.01 | AC-094 Con pistas en la mitad y habiendo aceptado la respuesta fácil, la gran prueba se abre en la segunda sesión | TC-094 | `apps/web/tests/torre-content.test.ts` |
| 2.3.2.01 | AC-095 Las pistas y la explicación de una versión nueva siguen siendo verdad | TC-095 | igual |
| 2.3.3.01 | AC-096 Una partida dañada o de otra versión se retoma o empieza de nuevo, y siempre se puede terminar | TC-096 | igual |
| 2.3.3.02 | AC-097 Nunca hablan más de dos personajes en un mismo momento, con ninguno de los dos héroes | TC-097 | igual |
| 4.1.5.02 | AC-098 Cada frase tiene su audio, con el mismo texto, huella, personaje, voz elegida y estado de derechos; no sobra ninguno | TC-098 | `apps/web/tests/torre-voices.test.ts` |
| 4.1.5.03 | AC-099 Ninguna grabación junta «pon» con «la» o «las», que dicho deprisa suena a palabrota | TC-099 | `apps/web/tests/torre-content.test.ts` |
| 2.3.3.01 | AC-100 Un guion con un dato fuera de su sitio, o con un ejemplo en el que no falta ninguna piedra, se rechaza solo | TC-100 | `apps/web/tests/torre-content.test.ts` |
| 2.3.3.01 | AC-101 Si lo guardado es de otro héroe, se empieza de nuevo con el actual | TC-101 | igual |
| 2.3.1.02 | AC-102 Una fecha ilegible en los datos antiguos no impide convertir el resto | TC-102 | `packages/core/tests/journey.test.ts` |
| 4.1.6.01 | AC-103 El héroe pasa por detrás de lo que está delante, y todo sitio del guion es suelo | TC-103 | `apps/web/tests/torre-scenes.test.ts` |
| 4.1.6.01 | AC-104 Cada escena pesa menos de 900 KB y cada capa coincide con su huella | TC-104 | igual |
| 2.3.2.01 | AC-105 Una versión nueva no admite otro final razonable, tampoco el de volver a empezar entera | TC-105 | `packages/core/tests/songs.test.ts` |
| 2.3.3.02 | AC-106 Quien acepta la respuesta lista descubre que falla al destapar la piedra, no porque alguien lo diga antes | TC-106 | `apps/web/tests/torre-content.test.ts` y `apps/web/tests/dialogue-panel-browser.ts` |
| 2.3.3.02 | AC-107 Ningún texto del juego nombra a Static. Su globo se rotula «…» | TC-107 | `apps/web/tests/torre-content.test.ts`; falta en pantalla (3.4.2.02) |
| 4.1.6.04 | AC-108 En el mapa, la Torre mide más de cinco veces lo que el héroe y los demás edificios más de dos | TC-108 | `apps/web/tests/torre-map.test.ts` |
| 4.1.6.04 | AC-109 El héroe va de un sitio a otro por el camino dibujado, en los dos sentidos, y se para delante del edificio | TC-109 | igual; falta en pantalla (3.4.5.03) |
| 3.4.5.03 | AC-110 El mapa se abre de cerca, se arrastra hasta sus bordes y «Ver todo» lo enseña entero y vuelve | TC-110 | falta (3.4.5.03) |
| 2.3.3.04 | AC-111 La gran prueba solo empieza si los puntos la han abierto, y cerrada dice qué pasa | TC-111 | `apps/web/tests/torre-trial.test.ts` |
| 2.3.3.04 | AC-112 Lo que se ve en cada fila deja un solo orden posible, y ninguna fila se repite seguida | TC-112 | igual |
| 2.3.3.04 | AC-113 Se termina sin pantalla con los dos héroes y la forma se gana una vez, al encender la última luz | TC-113 | igual |
| 2.3.3.04 | AC-114 Con pistas vale; ver la respuesta anula la fila y no abre nada | TC-114 | igual |
| 2.3.3.04 | AC-115 Al tercer fallo se apaga la fila, y se conservan los puntos y la hoja abierta | TC-115 | igual |
| 2.3.3.04 | AC-116 Cerrar y volver sigue donde estaba; con la forma ganada, enseña la transformación; un guardado dañado empieza de nuevo | TC-116 | igual; falta en pantalla (3.4.5.01) |
| 2.3.3.04 | AC-117 Los recuerdos de la sala son solo cosas que se han vivido | TC-117 | igual |
| 2.3.1.04 | AC-118 Regla de la habilidad: cada héroe tiene la suya desde la forma II, abre el Techdomo y no hace falta para terminar una historia. Verlo en pantalla es de 3.4.5.02 | TC-118 | igual |
| 3.4.5.01 | AC-119 Mantener el dedo y tocar una vez llevan al mismo sitio, y soltar no pierde nada | TC-119 | por escribir |
| 3.4.5.01 | AC-120 A 320 px cada luz mide 44 px o más: la fila de doce se parte en dos de seis | TC-120 | por escribir |
| 4.1.6.07 | AC-121 La puerta dibujada enseña en qué punto está la prueba, encaja en la Torre y pesa menos de 150 KB con la sala | TC-121 | `apps/web/tests/torre-door.test.ts` |
| 1.1.4.02 | AC-122 Un fallo puesto a propósito deja el PR en rojo; al quitarlo, verde | TC-122 | por escribir |
| 1.1.4.02 | AC-123 Menos de 10 minutos | TC-123 | por escribir |
| 1.1.4.03 | AC-124 Todo PR cerrado cita un commit alcanzable desde la rama base, o explica por qué se descarta | TC-124 | por escribir |
| 1.1.4.04 | AC-125 Pide acceso, lleva `noindex` y enseña el SHA en la zona de adultos | TC-125 | por escribir |
| 3.4.6.02 | AC-126 Se termina la aventura entera solo con teclado | TC-126 | por escribir |
| 3.4.6.01 | AC-127 Abrir el inicio no descarga ningún audio de la aventura. La medida en iPad real es aparte y no se sustituye | TC-127 | por escribir |
| 3.2.5.01 | AC-128 Una partida de la versión 2 se abre con los mismos méritos y formas, y se puede volver a abrir | TC-128 | por escribir |
| 2.3.1.03 | AC-129 Ningún archivo de `apps/web` decide una forma por su cuenta. Compruébalo con una prueba que busque las llamadas antiguas | TC-129 | por escribir |
| 3.2.5.02 | AC-130 Una fila dañada se aparta y se cuenta; el resto se importa | TC-130 | por escribir |
| 5.2.1.06 | AC-131 Dos partidas alternadas en el mismo iPad conservan momento, puntos y forma. Sobrescribir un código pide confirmación | TC-131 | por escribir |
| 3.2.5.03 | AC-132 Cerrar el aviso sin elegir conserva la práctica guardada | TC-132 | por escribir |
| 2.2.3.05 | AC-133 Desde cualquier partida existe al menos un camino para demostrar cada competencia. Compruébalo recorriendo estados, no con un ejemplo | TC-133 | por escribir |
| 3.4.5.04 | AC-134 Solo se dibuja un Sylzei si está en la lista de diseños aprobados; cualquier otro sale en silueta | TC-134 | por escribir |
| 3.4.2.01 | AC-135 El héroe nunca pisa fuera de `walk`, tampoco al cambiar de destino. Compruébalo con cien pares de puntos al azar | TC-135 | por escribir |
| 3.4.2.03 | AC-136 En cien avances rápidos nunca suenan dos frases a la vez | TC-136 | `apps/web/tests/voice.test.ts` |
| 3.4.3.02 | AC-137 El ejemplo no crea ningún `JourneyEvent`, ni entero ni repetido | TC-137 | `apps/web/tests/dialogue-panel-browser.ts` (TC-180) |
| 3.4.3.04 | AC-138 Rechazar «¿subimos?» o bajar de nivel no cambia puntos ni muestra un mensaje triste | TC-138 | por escribir |
| 3.4.4.01 | AC-139 Al terminar hay una acción clara para seguir y otra para parar, y parar no pierde nada | TC-139 | por escribir |
| 3.4.1.02 | AC-140 Una búsqueda automática en las pantallas del niño no encuentra «guardado local», «acreditación», «provisional», «evidencia» ni códigos | TC-140 | por escribir |
| 3.4.5.01 | AC-141 Cerrar en cada paso de la sala y volver enseña la transformación una vez y no la pierde | TC-141 | por escribir |
| 3.4.5.02 | AC-142 Desde el final de la transformación se llega a usar la habilidad en tres toques o menos | TC-142 | por escribir |
| 3.4.5.05 | AC-143 Saltarse días no cambia nada visible. No hay racha, aviso ni contador | TC-143 | por escribir |
| 2.3.3.05 | AC-144 El Techdomo solo empieza con la habilidad que lo abre, y salir no gasta nada | TC-144 | `apps/web/tests/techdomo-sorter.test.ts` |
| 2.3.3.05 | AC-145 Toda máquina tiene solución: los ejemplos descartan justo un rasgo, hay prueba que decide y una o dos parejas que enseñan bien | TC-145 | igual |
| 2.3.3.05 | AC-146 Acertar en qué se fija sin tener la prueba no vale, y una idea desmentida enseña por qué | TC-146 | igual |
| 2.3.3.05 | AC-147 Solo enseña la pareja igual en todo menos en lo que importa; al tercer fallo cambian las piezas y no se pierde nada | TC-147 | igual |
| 2.3.3.05 | AC-148 Se termina con los dos héroes; tocar al azar no rompe ni cobra dos veces; cerrar y volver sigue en el mismo punto | TC-148 | igual |
| 2.3.3.05 | AC-149 Cada frase cabe en un globo y no hablan más de dos | TC-149 | igual |
| 2.3.3.05 | AC-150 Antes de enseñar por primera vez se ve un ejemplo hecho; al segundo fallo la ayuda llega sola; con ayuda el paso da menos puntos | TC-150 | igual |
| 3.4.2.02 | AC-180 La aventura entera se juega en la web, de la primera frase a «Continuará…», con Max y con Nova, sin que nada tape las piedras ni se salga de la pantalla, en tableta y en móvil de pie y tumbado (1180×820, 390×844, 320×568, 844×390, 667×375). «Volver» pregunta antes de perder la partida, la luz equivocada se queda a la vista mientras se explica y «Cambiar una luz» también se dice con palabras | TC-180 | `apps/web/tests/dialogue-panel-browser.ts` |

### Decisiones de la revisión del 25/12

- **Méritos anteriores.** Al convertir partidas antiguas cuenta el mejor resultado de cada reto, aunque fueran del mismo día. La regla de «otro día» solo vale para lo que se juegue desde ahora.
- **N2 resuelto con C03.** No da mérito de diagnóstico, porque nunca se definió su equivalencia. Se resuelve en 2.2.3.05.
- **Capas de la Torre y los Jardines.** Lo que había detrás de cada objeto está rellenado por programa. No es canon y solo asoma unos píxeles al moverse la cámara: no mover un objeto suelto de su sitio.
- **Respuesta lista en la mesa.** Al entrar en `mesa-ideas` desde `respuesta-lista`, las luces de Static siguen puestas en la fila de abajo. Se apagan al destapar la piedra en la que las dos ideas dicen cosas distintas.
- **Static.** En el manuscrito del Libro II V0.16 se le identifica en el capítulo 24 y habla por primera vez en el 26. En el juego habla antes, sin nombre.
- **Grabaciones en reserva.** `max_m017`, `nova_n016`, `pixel_p085`, `max_m106`, `nova_n105`, `max_m178`, `max_m180`, `nova_n177` y `nova_n179` no se usan en la Torre. No lanzarlas sin revisar antes si encajan.
- **Orden de las canciones.** El nivel 8 puede ser más difícil que el 9 y el 10. Se decide con la prueba con niños.
- **Tamaños en el mapa (26/12, Presidencia).** El mundo tiene que parecer grande. En el mapa el héroe mide un 3,7 % del alto del dibujo; la Torre, un 19 %, y el Techdomo y los Jardines, un 8,6 %. Se empieza de cerca y un botón enseña el mundo entero. Los rótulos son texto, nunca parte de la imagen.
- **Movimiento dentro de cada zona.** No hace falta otro plano: se camina hacia los lados y hacia el fondo, y el tamaño del héroe cambia con la distancia. Una zona más grande se hace con un dibujo más ancho, no con otra pantalla intermedia.
- **Con «menos movimiento»** activado, `PARALLAX` vale cero.

## Salvaguardas

- Ninguna frase del juego dice «acreditación», «evidencia», «A1» o similares.
- Voces y arte provisionales solo en la vista previa privada.
- Un `GREAT_TRIAL` solo se crea al recibir `TRIAL_PASSED`.
- La aventura de simetría de Max y el relé de Nova siguen accesibles como práctica.
