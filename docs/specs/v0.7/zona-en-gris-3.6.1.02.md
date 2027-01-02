# 3.6.1.02 · Zona en gris · ficha para revisión

**Estado:** DRAFT_REVIEW. Diseño de prueba y primer arnés; no es aceptación ni pantalla terminada.
**Base:** `claude/friendly-goldberg-svinlp` @ `69c560a5fe5fb916c58a3090abd8fce4de0805c1`.
**Criterio:** AC-152 (un guion nuevo se juega de principio a fin con los dos héroes el mismo día en que se escribe). Se apoya en AC-151 y AC-164, ya incorporados.

## Qué es una zona, en producto

Un archivo de datos, no una pantalla: escenas con el suelo que se pisa y el punto donde se para el héroe en cada sitio; sitios con su frase de objetivo; reparto; la historia como momentos; los retos que usa, por referencia de familia y caso; el mapa de voces; y qué zonas abre al terminar. El registro carga cada zona por separado, de modo que abrir una no descarga otra, y una zona mal escrita se rechaza diciendo qué falla y en qué sitio.

Una zona no decide reglas. El motor de la familia decide si un reto está bien; la pantalla no decide nada y la zona no guarda nada por su cuenta.

## Qué es una zona en gris

La versión de revisión privada de una zona que todavía no tiene arte, voz ni reto propio:

- **Sin arte:** cada escena se dibuja con cajas y nombres, sin capas ni imágenes.
- **Sin voz:** todo se lee como texto. La falta de grabación es un aviso, no un error, y el guion sigue.
- **Sin reto:** un sustituto que se resuelve en un toque y **nunca da puntos**, nunca abre una actividad y nunca escribe en la partida.
- **Sin premios:** una zona en gris puede no declarar ningún premio. El recorrido termina igual.

Una zona gris no se enseña fuera de la prueba privada y no sustituye a un reto real en un candidato jugable: allí, un caso declarado y ausente es un bloqueo, no un sustituto.

## Qué se puede fabricar hoy sin arte ni voz nuevos

- Zonas de datos completas con un guion sintético, sin canon y sin la Biblioteca.
- Rechazo con el sitio exacto (punto de llegada fuera del suelo, sin camino desde otro sitio, capa fuera del dibujo) y avisos que no bloquean (frase sin grabación, grabación que nadie dice, canción sin retos).
- Registro con carga por zona, identificador que debe coincidir y una sola lectura por zona.
- Recorrido entero por el motor, sin pantalla, con Max y con Nova.

## Qué falta y de quién depende

| Pieza | Estado | De quién |
|---|---|---|
| Controlador en gris: cajas y nombres, cola de efectos en orden, sustituto de un toque sin premio | Entregado como parche complementario sobre esta misma base: 4/4 y arnés de Chrome | Desarrollo |
| Montaje del controlador en una vista de revisión, fuera de `apps/web/src/adventure/` | Entregado en el mismo parche (`gray-zone-review`) | Desarrollo |
| Momento `CHALLENGE` con `familyId` y `caseId`, e IDs estables de los casos de Órdenes | Ratificado el 27/12: ver [biblioteca.md](biblioteca.md), AC-182. Falta programarlo | Desarrollo |
| Guion de Biblioteca (2.6.1.02) y orden y títulos de las dieciséis zonas | Pendiente; la fábrica no depende de ello | Dirección / Presidencia |
| Aspecto de escena y mapa | Reservado a Dirección | Dirección |

## Casos (TC-152)

1. La zona sintética, sin capas, sin grabaciones y sin retos, se acepta; los únicos avisos son de grabación que falta y dicen que se mantiene el texto. **Verde** en `apps/web/tests/gray-zone-3-6-1-02.test.ts`.
2. Max y Nova llegan al final con la misma secuencia de momentos, sin ningún premio y sin abrir ninguna actividad. **Verde**, mismo archivo.
3. Enumerar el registro no carga ninguna zona y abrir una no abre otra. **Verde**, mismo archivo.
4. Una zona con el punto de llegada fuera del suelo se rechaza con la ruta exacta del sitio. **Verde**, mismo archivo.
5. El sustituto se resuelve con una confirmación, no da puntos, no abre actividad y no escribe partida; un segundo toque o un identificador viejo no lo repiten. Un `TRIAL` o un `SONGS` con casos reales no se sustituyen: exigen adaptador. **Verde** en `apps/web/tests/gray-zone-session.test.ts`; el arnés de Chrome confirma cero bases IndexedDB.
6. Sin arte se ven cajas y nombres por escena; sin voz se lee el texto y el recorrido sigue. **Verde**: `node apps/web/scripts/test-gray-zone-review.mjs` recorre la zona con Max y con Nova, sin peticiones de voz ni activos de acompañante, y la captura a 390×844 se inspeccionó.

Queda fuera de este corte: los momentos con tablero (dos ideas, construir, enseñar) todavía no se dibujan en gris, así que un guion que los use no avanzaría. Se sabrá si hace falta cuando se conozca si la Biblioteca los lleva.

Un solo `ARRIVE` puede producir `AWARD`, `OPEN_ACTIVITY`, `ENTER`, `SAY` y `FINISH` juntos: la cola del controlador debe mostrarlos en orden, y nunca saltarse el sustituto ni pagar dos veces.

## Evidencia ejecutada

```
corepack pnpm exec vitest run apps/web/tests/gray-zone-3-6-1-02.test.ts
→ 6/6 en verde
corepack pnpm exec vitest run apps/web/tests/zone-registry.test.ts apps/web/tests/zone-validation.test.ts apps/web/tests/gray-zone-3-6-1-02.test.ts
→ 17/17 en verde
corepack pnpm exec vitest run apps/web/tests/zone-registry.test.ts apps/web/tests/zone-validation.test.ts apps/web/tests/gray-zone-session.test.ts apps/web/tests/gray-zone-3-6-1-02.test.ts
→ 21/21 en verde, con el parche del controlador aplicado encima
node apps/web/scripts/test-gray-zone-review.mjs
→ Max y Nova: toque, cierre, foco, 0 bases IndexedDB y 0 voces o activos de acompañante
corepack pnpm -r --workspace-concurrency=1 typecheck
→ tipos correctos en los tres paquetes
```

## Fronteras

- No toca `apps/web/src/adventure/`, ni el aspecto, ni la persistencia, ni el canon.
- No es la Biblioteca (3.6.1.05) ni viajar entre zonas (3.6.1.03, que espera al guardado).
- Cero gasto, sin arte ni voces nuevas, sin publicar y sin enseñar la zona gris fuera de la prueba privada.
