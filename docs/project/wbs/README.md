# WBS / EDT — SYL-PLAY-10

## Plan activo: v0.7

Desde el 25/12/2026 el plan operativo es la [WBS v0.7](v0.7/README.md), por mandato de Presidencia. Lo que sigue se conserva como historia.

## Plan operativo v0.5 — alcance dual

Decisión de Presidencia del 09/12/2026, [#22](https://github.com/AI-Gen-AI/Sylzei-Play/issues/22): Max y Nova desde el inicio, desarrollo paralelo y desbloqueo progresivo de otros Sylzei. Leer el [delta v0.5](v0.5/README.md), sus [15 actividades adicionales](v0.5/activities-delta.csv) y el [contrato del primer incremento dual](../../specs/v0.5-dual/first-increment.md). La planificación combina las 144 actividades originales con el delta (159 en total); estimaciones, responsables nominales y cronograma del alcance ampliado siguen pendientes de revisión técnica. No equivale a implementación ni aprobación de canon nuevo.

## Línea base histórica v0.4

Referencia original del corte interno V0.1-alpha: cinco cuentas de control, diez entregables, 37 paquetes, 144 actividades y 15 casos de aceptación integrada.

## Fuentes de datos
- [EDT](v0.4/edt.csv): jerarquía orientada a entregables. Nivel 0 proyecto, nivel 1 cuenta, nivel 2 entregable, nivel 3 paquete.
- [Actividades](v0.4/actividades.csv): nivel 4, dependencias FS, criterios, estado original, campos de esfuerzo/fechas y evidencia.
- [Guía](v0.4/guia.csv), [aceptación](v0.4/aceptacion.csv) y [fuentes](v0.4/fuentes.csv).
- [Proveniencia y hashes](v0.4/source.json). CSV conserva todas las celdas de las cinco hojas originales, sin índice sintético. [Excel de datos](v0.4/SYL-PLAY-10_EDT_WBS_v0.4_datos.xlsx) reconstruido para lectura; no es una copia binaria del original, que conserva su SHA.
- [Especificaciones](../../specs/README.md) y [matriz](../../quality/traceability.csv).

CSV v0.4 es snapshot de referencia; cambios de alcance requieren nueva versión y aprobación. Estado/fechas se actualizan por evidencia, con estimaciones y decisiones trazables. La aceptación del padre depende de todos los hijos requeridos; una decisión condicional no es un cierre automático. Los códigos de la v0.2/v0.3 se preservan. Ningún agente puede declarar una tarea ejecutada por tener una ficha.
