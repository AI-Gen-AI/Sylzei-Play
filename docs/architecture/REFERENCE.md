# Arquitectura técnica — referencia propuesta

Fuentes: [SYL-PLAY-08 v0.2](https://docs.google.com/document/d/1LE9mj_XOmU-NIooJeZXchpO2I7vHukLBdjyC8sDjqlA/edit) y [SYL-PLAY-09 v0.2](https://docs.google.com/document/d/1y6Wfhb_rLV2sGsHRMvylWsRSNTGC4tOVDFYCeWp9aOk/edit); estado propuesto/provisional, ratificación pendiente. [WBS y trazabilidad](../project/wbs/README.md).

- Tres unidades: packages/content-schemas (Zod), packages/core (motor determinista sin React/DOM/almacenamiento), apps/web (React 19, Vite 6, SVG, Dexie/IndexedDB). No Phaser/Pixi/WebGL en alpha.
- Cuatro versiones independientes: saveSchemaVersion, contentVersion, rubricVersion y policyVersion; identificador permanente sin sufijo de versión. Mecánicas discriminadas R1_AXIAL_SYMMETRY/R2_CAUSAL_DAG.
- Core: evaluación exacta, ledger everRevealedA2 irreversible, evidencias, competencia por slot y vínculo/evolución por personaje. Políticas JSON versionadas; no lógica pedagógica duplicada en UI.
- Transacción atómica antes de mostrar: evidencia, ledger, competencia, personaje, PendingPresentation y progreso narrativo coherentes. Reanudar PENDING y confirmar PRESENTED de forma idempotente. Historia y evolución independientes. Aislamiento y backup probado.
- Reproductor único, MP4 H.264/AAC faststart, WebVTT, rescate de play(), visibilitychange; iPad físico obligatorio. Transición aprobada 05→06 si no hay vídeo de metamorfosis.
- ADR-001/002/003/004 propuestos; ADR-005 provisional hasta iPad real. No cerrar por compilación. Pruebas iniciales VPS 08/12: 6 tests, build, typecheck y anti-debug PASS en línea base observada; nuevas suites de persistencia/E2E/iPad no acreditadas.
