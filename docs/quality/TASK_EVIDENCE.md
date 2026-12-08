# Registro mínimo de evidencia por actividad

- ID WBS / AC / TC; enlace a la ficha revisada y versión.
- Ejecutor nominal, revisor, rama, SHA de base y SHA entregado; predecesoras aceptadas o excepción ratificada.
- Comportamiento o entregable definido y archivos modificados.
- Para TDD: test real (archivo/nombre), comando RED y motivo observado, código mínimo, comando GREEN y resultado, refactor si procede, regresión completa. Si ya pasaba en base, registrar comprobación de regresión sin inventar RED.
- Para activos/documentación/decisiones/iPad: artefacto, fuente y estado de autorización, pasos y resultado observado. Dispositivo físico cuando corresponda.
- Evidencia reproducible sin PII, secretos ni rutas de producción innecesarias.
- Resultado de cada AC/TC: PASS, FAIL, BLOCKED o NOT_RUN; defecto o limitación; dictamen independiente; decisión de integración y estado actualizado.

Un test focal verde no equivale a aceptación de producto. Si la especificación cambia, revisar la modificación antes de modificar el resultado esperado del test.
