# Sylzei Play — instrucciones comunes de trabajo

Vigentes para cualquier agente/modelo que trabaje en este proyecto. Metodología autorizada por Jesús García el 08/12/2026: WBS → SDD → criterios de aceptación → TDD → QA independiente → integración. No amplía permisos de producción, gasto ni publicación.

## Leer antes de actuar
1. [Alcance y decisiones](docs/product/REFERENCE.md).
2. [Arquitectura y ADR](docs/architecture/REFERENCE.md).
3. [WBS v0.7](docs/project/wbs/v0.7/README.md), plan activo desde el 25/12/2026, y su [especificación](docs/specs/v0.7/README.md). v0.4 y v0.5 quedan como historia; sus IDs se conservan.
4. [Especificaciones SDD](docs/specs/README.md), localizar ID; [primer incremento dual](docs/specs/v0.5-dual/first-increment.md); [trazabilidad](docs/quality/traceability.csv); [aceptación integrada](docs/quality/ACCEPTANCE.md).
5. Canon: docs/canon/web-preview-assets.json y referencias aprobadas vinculadas en fuentes.csv. Los documentos Drive citados conservan su autoridad y estado de decisión.

## Definition of Ready
- Actividad con ID WBS, archivos/interfaces definidos, dependencias FS comprobadas, ejecutor nominal único, revisor separado y especificación revisada con casos observables. Resolver ambigüedades y decisiones de las que dependa el encargo.
- Los 144 contratos iniciales son DRAFT_REVIEW. No todos están READY y no constituyen aprobación de políticas pedagógicas, estimaciones, ADR ni cambios de alcance.
- G1–G5 son líneas funcionales de Sylzei, no los agentes homónimos de C2Pro. No crear agentes permanentes ni duplicar trabajo. Revisar rama y PR existentes antes de tocar código.
- Un test de comportamiento nuevo puede ejecutarse RED antes de la implementación: el entregable de la actividad de diseño de prueba es un test reproducible, no aceptación de la funcionalidad. No exigir GREEN antes de la tarea que implementa el comportamiento.

## SDD
Una actividad por ficha, AC-ID, escenario TC-ID, salvaguarda y entregable. Antes de programar, confirmar contrato, rutas reales, interfaces, fixtures y valores esperados. Si hay contradicción o caso nuevo, ajustar y revisar la especificación; no decidir arbitrariamente desde código. Mantener el ID WBS y trazar fuentes. TC es identificador de diseño, no test ejecutado; registrar nombres/rutas reales al implementarlo.

## TDD (código de producto)
1. RED: escribir prueba mínima del criterio aprobado y observar fallo por el motivo esperado en la base. No confundir error de configuración con comportamiento faltante.
2. GREEN: implementar solo lo necesario; reejecutar prueba focal y toda la suite aplicable. Si ya existe el comportamiento y pasa, registrar regresión y evitar cambios innecesarios; no fabricar RED.
3. REFACTOR: solo mejora justificada sin modificar comportamiento; mantener GREEN. No relajar aserciones ni alterar resultado esperado para forzar PASS.
4. Entregar evidencia RED/GREEN/regresión (comando, test, resultado, SHA), diff y referencia WBS. Los candidatos históricos max-adventure.ts y max-adventure-store.ts no integrados no constituyen trabajo TDD; mantener aislados y desarrollar el comportamiento aprobado desde tests.
5. Para documentación, decisiones, activos, iPad y QA aplicar evidencia verificable específica; no simular TDD para trabajo que no cambia código de producto.

## Definition of Done
- Criterio y casos satisfechos, salvaguardas y dependencias comprobadas, excepciones documentadas, pruebas integradas y revisión independiente en alcance pertinente. No aceptar solo compilación, captura o informe del autor.
- BACKLOG → SPEC_READY (revisada) → READY (dependencias/recursos/autoridad) → IN_PROGRESS → QA_REVIEW → ACCEPTED → DONE. BLOCKED/CHANGES_REQUESTED cuando corresponda. Estado de fuente importado no se modifica sin evidencia.
- No declarar progreso global por conteo. Actualizar seguimiento por ID; cronograma tras estimaciones bottom-up y recursos reales.
- Ramas aisladas y commits limitados por actividad/paquete; PR con IDs, tests y evidencia. No integrar producción, publicar URL nueva a familias, iniciar gasto/modelos de pago ni modificar canon sin autorización pertinente.

## Restricciones de producto
Alpha interna: Max N1–N5 y primera aventura persistente de Nova, ambos disponibles desde el inicio y desarrollados en paralelo según #22. Nova sigue siendo fixture en el código existente hasta integrar esa aventura. Preparar desbloqueo progresivo de otros Sylzei; orden, reglas y canon pendientes de aprobación. Dirección de Producto define experiencia, prioridades y aceptación; dirección técnica coordina backend/frontend, pruebas e integración. Tres slots locales; 0 EUR incremental. Sin cuentas infantiles, PII, telemetría externa de aprendizaje ni compra. Historia completada incluso con A2; evolución por puntos Syl, Zei y Syn más una gran prueba (Presidencia, 24/12/2026). No penalizar inactividad. A2 irreversible antes de revelar; guardar antes de animar. No Phaser en alpha. Prueba iPad físico obligatoria, no sustituible por emulación. No usar activos/voz no aprobados.

## Comandos
Desde la raíz: `corepack pnpm install --frozen-lockfile`; `corepack pnpm -r --workspace-concurrency=1 typecheck`; `corepack pnpm -r --workspace-concurrency=1 test`; `corepack pnpm -r --workspace-concurrency=1 build`; `node apps/web/scripts/verify-no-debug.mjs`. Las futuras suites web requieren preparación aprobada. Nunca declarar verde una suite sin ejecutar y leer la salida. Validación documental: `python3 docs/quality/validate_wbs.py` y `python3 docs/quality/validate_wbs_v07.py`.
