# WBS / EDT — SYL-PLAY-10 v0.4

Referencia aprobada para organizar el trabajo, no cronograma ratificado. Alcance: corte interno V0.1-alpha, no producto completo. Cinco cuentas de control, diez entregables, 37 paquetes, 144 actividades; 15 casos de aceptación integrada.

## Fuentes de datos
- [EDT](v0.4/edt.csv): jerarquía orientada a entregables. Nivel 0 proyecto, nivel 1 cuenta, nivel 2 entregable, nivel 3 paquete.
- [Actividades](v0.4/actividades.csv): nivel 4, dependencias FS, criterios, estado original, campos de esfuerzo/fechas y evidencia.
- [Guía](v0.4/guia.csv), [aceptación](v0.4/aceptacion.csv) y [fuentes](v0.4/fuentes.csv).
- [Proveniencia y hashes](v0.4/source.json). CSV conserva todas las celdas de las cinco hojas originales, sin índice sintético. [Excel de datos](v0.4/SYL-PLAY-10_EDT_WBS_v0.4_datos.xlsx) reconstruido para lectura; no es una copia binaria del original, que conserva su SHA.
- [Especificaciones](../../specs/README.md) y [matriz](../../quality/traceability.csv).

CSV v0.4 es snapshot de referencia; cambios de alcance requieren nueva versión y aprobación. Estado/fechas se actualizan por evidencia, con estimaciones y decisiones trazables. La aceptación del padre depende de todos los hijos requeridos; una decisión condicional no es un cierre automático. Los códigos de la v0.2/v0.3 se preservan. Ningún agente puede declarar una tarea ejecutada por tener una ficha.
