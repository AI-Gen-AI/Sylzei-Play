# Especificaciones SDD — V0.1-alpha

## Alcance dual v0.5 — #22

Consultar [primer incremento dual](v0.5-dual/first-increment.md), [motor de exploración 2.5D](v0.5-dual/exploration-engine.md) y [delta WBS](../project/wbs/v0.5/README.md). Este contrato inicial de producto requiere revisión técnica y fichas SDD por actividad antes de declarar READY. Se conservan las especificaciones históricas v0.4.

## Línea base v0.4

144 fichas, una por actividad WBS. Agrupadas en 37 archivos por paquete. Cada ficha conserva el criterio de la WBS, concreta un escenario y salvaguarda y distingue diseño de prueba, ejecución, implementación, revisión o decisión. Estado DRAFT_REVIEW: no son tareas despachadas ni pruebas ya ejecutadas.

[Registro JSON](v0.1-alpha/specifications.json) · [Matriz de trazabilidad](../quality/traceability.csv) · [WBS](../project/wbs/README.md) · [AGENTS.md](../../AGENTS.md).

## Paquetes
- [1.1.1 — Entorno reproducible](v0.1-alpha/1.1.1.md): 3 actividades
- [1.1.2 — Contratos de contenido y guardado](v0.1-alpha/1.1.2.md): 4 actividades
- [1.1.3 — Compilacion y control de bundle](v0.1-alpha/1.1.3.md): 3 actividades
- [1.2.1 — Linea base de alcance](v0.1-alpha/1.2.1.md): 4 actividades
- [1.2.2 — Registros de arquitectura](v0.1-alpha/1.2.2.md): 5 actividades
- [1.2.3 — Plan de ejecucion y capacidad](v0.1-alpha/1.2.3.md): 5 actividades
- [2.1.1 — Geometria de construccion R1](v0.1-alpha/2.1.1.md): 5 actividades
- [2.1.2 — Diagnostico y reparacion R1](v0.1-alpha/2.1.2.md): 3 actividades
- [2.1.3 — Evaluador causal R2](v0.1-alpha/2.1.3.md): 3 actividades
- [2.2.1 — Contenido y politicas declarativas](v0.1-alpha/2.2.1.md): 4 actividades
- [2.2.2 — Elegibilidad y ledger](v0.1-alpha/2.2.2.md): 4 actividades
- [2.2.3 — Competencia y evolucion](v0.1-alpha/2.2.3.md): 4 actividades
- [2.2.4 — Banco y derivacion de variantes](v0.1-alpha/2.2.4.md): 4 actividades
- [3.1.1 — Diagnostico interactivo](v0.1-alpha/3.1.1.md): 3 actividades
- [3.1.2 — Construccion interactiva](v0.1-alpha/3.1.2.md): 4 actividades
- [3.1.3 — Reparacion y fixture Nova](v0.1-alpha/3.1.3.md): 3 actividades
- [3.1.4 — Accesibilidad y ayudas](v0.1-alpha/3.1.4.md): 4 actividades
- [3.2.1 — Identidad de partidas](v0.1-alpha/3.2.1.md): 4 actividades
- [3.2.2 — Transaccion de aprendizaje](v0.1-alpha/3.2.2.md): 5 actividades
- [3.2.3 — Respaldo y restauracion](v0.1-alpha/3.2.3.md): 4 actividades
- [3.2.4 — Recuperacion y concurrencia](v0.1-alpha/3.2.4.md): 4 actividades
- [3.3.1 — Entrada y navegacion](v0.1-alpha/3.3.1.md): 4 actividades
- [3.3.2 — Grafo narrativo de Max](v0.1-alpha/3.3.2.md): 5 actividades
- [3.3.3 — Progreso y practica retomable](v0.1-alpha/3.3.3.md): 4 actividades
- [3.3.4 — Mis Sylzei y evolucion](v0.1-alpha/3.3.4.md): 4 actividades
- [3.3.5 — Preferencias y espacio familiar](v0.1-alpha/3.3.5.md): 3 actividades
- [4.1.1 — Inventario binario y canon](v0.1-alpha/4.1.1.md): 4 actividades
- [4.1.2 — Derivados graficos y video](v0.1-alpha/4.1.2.md): 4 actividades
- [4.1.3 — Voz y pistas de audio](v0.1-alpha/4.1.3.md): 3 actividades
- [4.2.1 — Reproductor persistente](v0.1-alpha/4.2.1.md): 4 actividades
- [4.2.2 — Medios de aventura](v0.1-alpha/4.2.2.md): 4 actividades
- [4.2.3 — Prueba fisica temprana](v0.1-alpha/4.2.3.md): 4 actividades
- [5.1.1 — Plan y trazabilidad de aceptacion](v0.1-alpha/5.1.1.md): 3 actividades
- [5.1.2 — Verificacion independiente de motor y datos](v0.1-alpha/5.1.2.md): 3 actividades
- [5.1.3 — Recorridos y dispositivo](v0.1-alpha/5.1.3.md): 5 actividades
- [5.1.4 — Privacidad, canon y derechos](v0.1-alpha/5.1.4.md): 3 actividades
- [5.1.5 — Corte interno y decision](v0.1-alpha/5.1.5.md): 5 actividades

No fabricar RED de comportamiento que ya existe. Si la especificación necesita decisión (D-FAM, matriz de Max, F2/F5, señalamiento de discordancia), resolver y revisar el contrato antes de programar.
