# Sylzei Play — Monorepo Semilla (V0.0 / V0.1-alpha)

> **Continuidad del proyecto (08/12/2026):** consultar [AGENTS.md](AGENTS.md), [WBS v0.4](docs/project/wbs/README.md) y [especificaciones SDD](docs/specs/README.md) antes de desarrollar. La declaración de cero pruebas más abajo se refiere al entorno de generación original; en la línea base VPS posterior se observaron build, tipado, 6 pruebas y anti-debug correctos. Las pruebas nuevas de persistencia, E2E e iPad siguen pendientes.


Repositorio base de **Sylzei Play** preparado para continuar el desarrollo, la compilación y la ejecución de pruebas en el VPS de producción mediante un agente de programación con acceso al entorno real (Node.js + pnpm + TypeScript + Vitest).

## 1. Estado real de ejecución y pruebas (Declaración de integridad)

> **IMPORTANTE — CERO PRUEBAS EJECUTADAS EN EL ENTORNO DE GENERACIÓN:**
> - **Compilación (`tsc` / `vite build`):** **PENDIENTE DE EJECUCIÓN EN VPS** (no ejecutada en el entorno documental de origen; no se instaló Node.js, npm, pnpm ni TypeScript).
> - **Pruebas unitarias (`Vitest` en `packages/content-schemas` y `packages/core`):** **PENDIENTES DE EJECUCIÓN EN VPS** (archivos de test incluidos, **0 pruebas declaradas como superadas**).
> - **Pruebas transaccionales (`Dexie` / `fake-indexeddb`):** **PENDIENTES DE EJECUCIÓN EN VPS**.
> - **Verificación post-build de ausencia de depuración (`verify-no-debug.mjs`):** **PENDIENTE DE EJECUCIÓN EN VPS**.
> - **Prueba audiovisual y de suspensión en iPad físico (Safari / WebKit):** **PENDIENTE DE EJECUCIÓN EN DISPOSITIVO REAL**.

Ningún componente ni ADR asociado debe marcarse como verificado hasta ejecutar los comandos de la sección 4 en el VPS y registrar sus salidas reales.

---

## 2. Estructura del proyecto

```text
sylzei-play/
├── README.md
├── package.json
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── .gitignore
├── packages/
│   ├── content-schemas/                 # Contratos Zod puros (sin DOM, React ni IndexedDB)
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── src/
│   │   │   ├── ids.ts                   # IDs permanentes sin versión + 4 ejes SemVer
│   │   │   ├── taxonomy.schema.ts       # 6 familias, 19 especialidades, personajes y formas
│   │   │   ├── mechanics.schema.ts      # Unión discriminada: R1_AXIAL_SYMMETRY y R2_CAUSAL_DAG
│   │   │   ├── policies.schema.ts       # MasteryPolicy y EvolutionPolicy (characterBondRequirement)
│   │   │   ├── save.schema.ts           # SaveSlot, Ledger permanente A2, Evidencias y Backup
│   │   │   └── index.ts
│   │   └── tests/
│   │       └── schemas.test.ts          # Suite Zod pendiente de ejecutar en VPS
│   └── core/                            # Motor determinista puro en TypeScript
│       ├── package.json
│       ├── tsconfig.json
│       ├── src/
│       │   ├── contracts.ts             # Entradas y salidas tipadas UI <-> Core
│       │   ├── evaluators/
│       │   │   ├── r1-axial-symmetry.ts # Biyección exacta P = E, diagnóstico y resonador
│       │   │   └── r2-causal-dag.ts     # Orden topológico y precondiciones sobre DAG
│       │   ├── variants/
│       │   │   └── isomorphic-deriver.ts# Derivación isomórfica autovalidada ante banco agotado
│       │   ├── progression/
│       │   │   ├── eligibility.ts       # Memoria histórica irreversible everRevealedA2
│       │   │   ├── competency-engine.ts # Comprensión (A0/A1), Aplicación (A0), Transferencia (A0)
│       │   │   ├── evolution-engine.ts  # Evolución individual + vínculo de protagonista
│       │   │   └── turn-orchestrator.ts # Orquestador puro de turno de comprobación
│       │   └── index.ts
│       └── tests/
│           └── core-invariants.test.ts  # Suite de invariantes pendiente de ejecutar en VPS
└── apps/
    └── web/                             # Aplicación React + SVG + Dexie + Reproductor Safari
        ├── package.json
        ├── tsconfig.json
        ├── vite.config.ts
        ├── index.html
        ├── scripts/
        │   └── verify-no-debug.mjs      # Auditoría post-build de ausencia de símbolos debug
        ├── public/
        │   └── content/
        │       └── catalog.seed.json    # Semilla canónica Max (Núcleo Latente) + Fixture Nova
        └── src/
            ├── storage/
            │   └── db.ts                # Transacción atómica "guardar antes de animar" + backup
            ├── media/
            │   └── PersistentVideoStage.tsx # Único <video playsInline> + rescate de play()
            ├── mechanics/
            │   ├── AxialGlyphCanvas.tsx # Lienzo SVG accesible (arrastre + toque-colocar)
            │   └── CausalRelayCanvas.tsx# Fixture interactivo R2 para Nova (Tech-Scan)
            ├── screens/
            │   └── SylzeiPlayApp.tsx    # Esqueleto navegable UX-01 a UX-10
            └── main.tsx
```

---

## 3. Decisiones y ajustes técnicos implementados en el código

1. **Identificadores permanentes separados de versiones (`AJ-01`):** `PermanentIdSchema` rechaza sufijos `.v1` o `_v2`; las versiones viajan en `saveSchemaVersion`, `contentVersion`, `rubricVersion` y `policyVersion`.
2. **Evaluador `R1` por biyección geométrica exacta:** Verifica ausencia de coordenadas duplicadas, pertenencia al tablero, no solapamiento con anclas fijas, reflexión exacta de coordenadas y orientación (`0/90/180/270`) en ejes vertical, horizontal y diagonales (`±45°`), y doble inclusión `missing = E \ P` y `extraneous = P \ E`.
3. **Memoria permanente de ayuda reveladora (`everRevealedA2`, `AJ-03` / `AJ-04`):** Tanto pedir solución como el rescate automático tras fallos reiterados marcan `everRevealedA2 = true` de manera irreversible en `VariantAttemptLedger`. Si se resuelve sin ayuda en otra sesión, solo puede registrar `RETENTION_CHECK`, nunca `INDEPENDENT_APPLICATION` ni `TRUE_TRANSFER`.
4. **Generalización cercana vs. Transferencia real (`AJ-02`):** Cambiar el eje a diagonal en `CONSTRUCT_MIRROR` cuenta como `APPLICATION`; la transferencia real (`TRUE_TRANSFER`) requiere el submodo `RESONATOR_EQUILIBRIUM` (retirar cristal corrupto asimétrico y colocar receptor conjugado).
5. **Coherencia `A0` / `A1`:** Los apoyos de accesibilidad y la capacidad innata inicial del Sylzei cuentan como `A0`. Comprensión admite `A0` o `A1`; Aplicación y Transferencia exigen `A0` estricto.
6. **Especialidad compartida (`characterBondRequirement`):** Las competencias viven en la partida (`slotId`), pero evolucionar un personaje exige además evidencias autónomas directas obtenidas con ese personaje como protagonista.
7. **Desbloqueo ante banco agotado:** `deriveVerifiedIsomorphicVariant` deriva una variante geométricamente válida y autoverificada por `R1` cuyo `semanticHash` no colisione con variantes reveladas previamente.
8. **Persistencia atómica y privacidad (`ADR-004`):** `commitTurnResolutionAtomic` en Dexie guarda evidencia, ledger, competencia, personaje y `PendingPresentation` en una sola transacción antes de mostrar cualquier animación, usando base de datos aislada en `import.meta.env.DEV`.

---

## 4. Instrucciones de compilación y pruebas pendientes en el VPS

Requisitos recomendados en el VPS: **Node.js >= 20 LTS** y **pnpm >= 9**.

### Paso 1 — Instalación de dependencias
```bash
pnpm install
```

### Paso 2 — Comprobación estricta de tipos TypeScript (Pendiente)
```bash
pnpm -r typecheck
```

### Paso 3 — Ejecución de suites unitarias de esquemas e invariantes (Pendiente)
```bash
pnpm -r test
```
Pruebas pendientes que deben verificarse en esta fase:
- [ ] `packages/content-schemas/tests/schemas.test.ts`: rechazo de IDs con sufijo de versión y validación del catálogo semilla (`catalog.seed.json`).
- [ ] `packages/core/tests/core-invariants.test.ts`:
  - [ ] Biyección `R1` (rechazo de pintado masivo, piezas extra, duplicadas, ausentes y orientación errónea).
  - [ ] Evaluador `R2` sobre grafo dirigido (aceptación de múltiples órdenes topológicos válidos y detección de precondición incumplida).
  - [ ] Bloqueo permanente de `everRevealedA2` entre sesiones distintas (clasificación como `RETENTION_CHECK`).
  - [ ] Exigencia estricta de `A0` en aplicación/transferencia y admisión de `A1` en comprensión.
  - [ ] Aislamiento evolutivo entre `char.max`, `char.nova` y un segundo `Techzei` (`char.byte`).
  - [ ] Derivación isomórfica verificada cuando todas las variantes estáticas tienen `everRevealedA2 = true`.

### Paso 4 — Compilación de producción y auditoría anti-debug (Pendiente)
```bash
pnpm --filter @sylzei/web build
node apps/web/scripts/verify-no-debug.mjs
```

### Paso 5 — Pruebas adicionales a completar en el VPS e iPad físico
- [ ] Añadir suite de integración de almacenamiento con `fake-indexeddb` para `commitTurnResolutionAtomic`, aislamiento `slot_1..slot_3` e importación de JSON corrupto.
- [ ] Vincular en `apps/web/public/` los activos reales auditados en `SYL-PLAY-12` (`SYL-MAX-05`, `SYL-MAX-06`, `SYL-MAX-08`, fondos `SYL-CIU-01` y `SYL-LLA-01`, logo `SYL-MARCA-01`, clips remultiplexados con `ffmpeg -movflags +faststart` y voz vigente confirmada de Max).
- [ ] Ejecutar prueba en iPad físico (Safari / iPadOS): gesto en `UX-01` -> vídeo A -> glifo SVG (arrastre y tocar-colocar) -> vídeo B -> suspensión 30 s -> regreso con manejo limpio de `play()`.
