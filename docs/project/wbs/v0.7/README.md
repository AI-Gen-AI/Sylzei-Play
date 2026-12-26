# WBS v0.7 — plan operativo

Fecha: 25/12/2026. Mandato de Presidencia del mismo día: Claude dirige Sylzei Play (producto y coordinación) e Instinct lidera el desarrollo. Sustituye como plan activo a v0.5.1 y a la candidata v0.6, y a los nombramientos anteriores de dirección. Los identificadores y los CSV anteriores no se tocan.

**Objetivo:** una sola aventura, «El patrón que cambió», terminada con calidad de producto y probada con 5–8 niños de 8 a 10 años en dos días distintos. Hasta entonces ninguna otra se termina con arte y voces finales. Desde el 26/12, por encargo de Presidencia, las demás zonas avanzan en gris y los retos se construyen en paralelo: [el universo entero](../../../specs/v0.7/universo.md).

- [Actividades](actividades.csv): 96 tareas con responsable, revisor, dependencias, talla y criterio.
- [Conciliación](conciliacion.csv): qué pasa con cada una de las 171 anteriores. 78 se conservan, 81 continúan en una tarea nueva y 12 se aplazan.
- [Contratos y casos de prueba](../../../specs/v0.7/README.md).
- Comprobación: `python3 docs/quality/validate_wbs_v07.py`.

## Quién hace qué

| Responsable | Se encarga de | Archivos |
|---|---|---|
| Dirección (Claude) | Plan, reglas del juego sin pantalla, guiones, voces, preparación de arte, prueba con niños | `packages/content-schemas`, `packages/core/src/{journey,songs,story,trial}`, `apps/web/src/content/torre`, `docs/project/wbs/v0.7`, `docs/specs/v0.7` |
| Desarrollo (Instinct) | Integración, pruebas de navegador, automatización, pantallas, guardado, iPad | El resto de `apps/web`, `.github`, `packages/core/src/progression` |
| QA independiente (G5) | Revisa cada corte antes de unirlo | — |
| Pedagogía (G2) y arte y canon (G4) | Revisan retos, textos y dibujos | — |
| Presidencia | Fusiona, elige voces y arte, prueba en iPad, reúne a las familias | — |

Nadie revisa su propio trabajo. Si Instinct necesita cambiar un archivo del cimiento, lo propone en #22 con una prueba que lo demuestre; si Dirección necesita cambiar una pantalla, hace lo mismo.

## Cortes

Cada corte termina en algo que se puede jugar. El siguiente no empieza hasta cumplir la condición de salida.

| Corte | Qué se consigue | Condición de salida |
|---|---|---|
| A. Base visible | PR unidos, comprobaciones automáticas, vista previa privada y cimiento integrado | Tres pasadas seguidas de 106/106 y Presidencia abre el juego en su iPad |
| B. Aventura 1 entera | Elegir héroe, caminar, ejemplo, retos, enseñar, final, voces, puntos y guardado | QA termina la aventura con los dos héroes y Presidencia la juega en un iPad real |
| C. Evolución y colección | Gran prueba y habilidad nueva; después, mapa, Mis Sylzei y canción diaria | Un adulto que no conoce el juego llega a la forma II sin explicación |
| D. Prueba con niños | Dos sesiones y una decisión | Informe comparado con los umbrales |
| E. Consolidar | Arreglos y ajuste de puntos según lo observado | Las cuatro condiciones de consolidación |
| F. Aventura 2 | «La semilla impaciente» sobre la misma base | Mismos umbrales |
| G. Universo, en paralelo | Fábrica de zonas, ocho familias de retos, taller y jugador automático | Una zona nueva se juega en gris el día que se escribe su guion |

Orden dentro del corte B: guardado (3.2.5.01) → inicio (3.4.1.01) → escena (3.4.2.01) → retos (3.4.3.01) → el resto. El mapa, Mis Sylzei y la canción diaria no retrasan la prueba con niños: si no están a tiempo, se terminan antes de consolidar la aventura. La preparación de la prueba con niños (5.2.1.01 y .02) avanza en paralelo, porque reunir familias tarda más que programar.

Desde el 26/12 Desarrollo trabaja en ocho frentes a la vez, cuatro de la aventura 1 y cuatro del universo, sin esperar fusiones: [encargo](../../../specs/v0.7/encargo-desarrollo.md). La condición de salida de cada corte no cambia.

El orden de las zonas es una propuesta pendiente de Presidencia. Todavía no hay fechas.

Horas activas estimadas por Desarrollo el 25/12/2026, sin contar esperas de revisión ni de Presidencia: corte A, 12–27 h; las cuatro primeras tareas del corte B, 27–51 h (guardado 7–13, inicio 3–6, escena 9–17, retos 8–15). El resto del corte B se estima al terminar el A.

La referencia visual de las pantallas está en [maqueta 3](../../../specs/v0.7/maqueta-3/README.md).

### Condiciones para consolidar una aventura

1. 5 de 6 niños saben qué hacer en menos de 60 segundos sin ayuda y 4 de 6 la terminan.
2. 4 de 6 resuelven un caso nuevo otro día.
3. Funciona con fluidez en un iPad real y no se pierde ninguna partida.
4. Arte, animación y voces son los definitivos y están aprobados.

Además, 3 de 6 eligen seguir jugando cuando pueden parar.

## Que apetezca volver, sin trampas

El juego debe enganchar porque entretiene y porque el niño nota que sabe más.

| Sí | No |
|---|---|
| Un final que deja una pregunta abierta | Avisos o mensajes que culpan por no jugar |
| Una canción nueva cada día, sin consecuencias si se salta | Rachas que se pierden |
| Siluetas que dicen cómo se consiguen | Premios al azar, de pago o que caducan |
| Un medidor que solo sube | Quitar puntos, vidas o energía |
| Una habilidad que abre caminos | Héroes tristes si el niño se va |
| Cada reto aprendido sirve en el siguiente | Premiar la velocidad o el tiempo de uso |

Se comprueba con dos preguntas: ¿elige seguir cuando puede parar? ¿Sabe hacer hoy, sin ayuda, algo que no sabía? Si solo se cumple la primera, el diseño está mal.

## Mejora continua

1. Al cerrar un corte, Dirección lo juega entero, lo captura y elige como máximo tres mejoras.
2. Cada mejora se convierte en una tarea con su criterio. El resto se descarta o espera.
3. Un fallo grave detiene el corte. Es grave si pierde una partida, acredita algo no aprendido, impide continuar o expone datos.
4. Una regla del juego solo cambia con una prueba, con lo observado en niños o por decisión de Presidencia.

## Punto de partida comprobado

Revisión del 25/12/2026 sobre `c642c0e` (PR #44).

- Funciona: tipos, 175 de 175 pruebas unitarias, compilación y control de depuración. Max y Nova se terminan sin errores de consola.
- Inestable: cuatro pruebas de navegador fallan bajo carga y pasan a solas. La primera pasada fue 102 de 106.
- Jugando: no se elige héroe, se pide resolver sin enseñar, todo depende de leer, a veces el botón de seguir queda fuera de la vista y el final no celebra. Con Max se leen unas 290 palabras antes de la primera decisión.
- Se conserva: el guardado parcial, corregir sin perder avance, la escena del relé de Nova, el tablero ilustrado y el arte de los escenarios.
- Sin comprobar: iPad real y niños.

## Riesgos

| Riesgo | Qué se hace |
|---|---|
| Presidencia no puede abrir la última versión | La vista previa privada va en el corte A |
| Las voces nuevas aún no suenan en el juego | Audios y manifiesto listos (4.1.5.02); los conecta 3.4.2.03. Sin audio, el juego sigue con texto |
| Derechos de las voces | Las nuevas permiten uso comercial citando las grabaciones base en los créditos; uso solo privado hasta cerrar 4.1.5.03 |
| La dificultad de las canciones es una estimación | Se corrige con la prueba con niños |
| Demasiado alcance | Teens, Mentor, Libro del Saber completo, misiones conjuntas, cuentas y servidor esperan a la prueba |

## Límites

0 EUR adicionales. Sin cuentas infantiles, datos personales, seguimiento, compras ni publicación. Sin arte, voz ni canon no aprobados fuera de la prueba privada. Prueba en iPad real obligatoria.
