# Especificación v0.7 — aventura de la Torre

Contrato entre el cimiento (sin pantalla) y las pantallas. Escrito por Dirección el 25/12/2026; Desarrollo lo revisa antes de pasar cada tarea a SPEC_READY. Plan: [WBS v0.7](../../project/wbs/v0.7/README.md).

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
| `StoryStateSchema` | `packages/content-schemas` | Punto guardado; validarlo al leer |
| `JOURNEY_POLICY`, `journeyStatus`, `journeyGains` | `packages/core/src/journey` | Puntos, forma, lo que falta y lo que sumó cada momento |
| `journeyFromEvidence` | igual | Méritos anteriores de Max |
| `TORRE_SONGS`, `songVoice`, `hintsFor`, `FRESH_LEVELS`, `afterSong` | `apps/web/src/content/torre/canciones.ts` | Niveles, pistas, voces y qué ofrecer al acabar |
| `songNotes`, `firstWrongStone`, `freshSong` | `packages/core/src/songs` | Solución, primer fallo y versión nueva |
| `voces.json` | `apps/web/src/content/torre` | Texto de cada grabación |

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

## Datos que se guardan

- `journeyEvents`: un `JourneyEvent` por premio. Clave `eventId`; índice `[slotId+characterId]`. Nunca se borra ni se corrige uno: los puntos se recalculan.
- `eventId`: estable para el mismo premio, por ejemplo partida, héroe, intento y `meritKey`. Reintentar no duplica.
- `localDay`: `localDayOf(timestampIso)`.
- `storyRuns`: un `StoryState` por partida, héroe y aventura.
- La migración desde la versión 2 no toca las tablas actuales. Los méritos de Max se convierten con `journeyFromEvidence` al leer. La forma concedida entra como `grantedFormTier`.
- Si cambia `contentVersion` y el momento guardado ya no existe, se vuelve al principio de la aventura conservando los momentos vividos.

## Criterios y casos

Los casos con ruta ya existen y pasan. Los demás los escribe quien hace la tarea, antes de programarla.

| WBS | Criterio | Caso | Prueba |
|---|---|---|---|
| 2.3.1.01 | AC-071 Un mérito paga una vez, llegue como llegue | TC-071 | `packages/core/tests/journey.test.ts` |
| 2.3.1.01 | AC-072 La gran prueba solo cuenta abierta y sin ver la solución | TC-072 | igual |
| 2.3.1.02 | AC-073 Los méritos anteriores cuentan y no se duplican | TC-073 | igual |
| 2.2.2.05 | AC-074 Salir a medias conserva pistas y fallos | TC-074 | `packages/core/tests/eligibility.test.ts` |
| 2.3.2.01 | AC-075 Cada comienzo tiene un único final razonable | TC-075 | `packages/core/tests/songs.test.ts`, `apps/web/tests/torre-content.test.ts` |
| 2.3.3.01 | AC-076 Tocar al azar no rompe, no cobra dos veces ni salta retos | TC-076 | `apps/web/tests/torre-content.test.ts` |
| 2.3.3.02 | AC-077 Lo que se lee es lo que se oye | TC-077 | igual |
| 3.2.5.01 | AC-078 Si falla el guardado no se cuenta ningún efecto y se puede reintentar | TC-078 | por escribir |
| 3.2.5.01 | AC-079 Cerrar entre guardar y contar no pierde ni repite el premio | TC-079 | por escribir |
| 3.2.5.01 | AC-080 Dos pestañas con la misma partida no duplican ni retroceden | TC-080 | por escribir |
| 3.2.5.02 | AC-081 Exportar, borrar e importar devuelve los mismos puntos y el mismo momento | TC-081 | por escribir |
| 2.3.1.03 | AC-082 Un solo diagnóstico sin ayuda no cambia la forma | TC-082 | por escribir |
| 2.3.1.03 | AC-083 Una partida que ya tenía la forma II la conserva | TC-083 | por escribir |
| 3.4.1.01 | AC-084 Partida nueva: un toque en Nova y se está en la Torre con ella | TC-084 | por escribir |
| 3.4.2.01 | AC-085 A 1180×820 y 390×844 el destino y el botón principal se ven sin deslizar | TC-085 | por escribir |
| 3.4.2.01 | AC-086 Tocar otro sitio mientras camina cambia el destino, y el reto se abre al llegar | TC-086 | por escribir |
| 3.4.2.02 | AC-087 Diez toques seguidos en Continuar no se saltan una decisión | TC-087 | por escribir |
| 3.4.2.03 | AC-088 Sin archivo de voz se lee el texto y el juego sigue | TC-088 | por escribir |
| 3.4.3.01 | AC-089 A 320 px las seis piedras caben y miden 44 px o más de alto | TC-089 | por escribir |
| 3.4.3.01 | AC-090 Tras un fallo quedan puestas las piedras acertadas | TC-090 | `apps/web/tests/torre-content.test.ts`; falta en pantalla |
| 3.4.3.03 | AC-091 La razón correcta no está siempre en el mismo sitio | TC-091 | por escribir |
| 3.4.4.02 | AC-092 El medidor lleno y la gran prueba abierta coinciden siempre | TC-092 | `packages/core/tests/journey.test.ts`; falta en pantalla |

## Salvaguardas

- Ninguna frase del juego dice «acreditación», «evidencia», «A1» o similares.
- Voces y arte provisionales solo en la vista previa privada.
- Un `GREAT_TRIAL` no se crea hasta tener el guion de la tarea 2.3.3.03.
- La aventura de simetría de Max y el relé de Nova siguen accesibles como práctica.
