# G2 WBS 2.1 — deterministic evaluators, 08/12/2026

Base: 87236ecb2461d0559353e6ecc3583a786a83a037. Scope: R1 and R2 exact response evaluation, no UI, storage or progression changes.

## Acceptance and regression

- 2.1.1.01–05: original R1 test plus literal horizontal, vertical, main-diagonal and anti-diagonal cases, all four orientations, and independent adverse placements.
- 2.1.2.01–03: exact diagnostic seal selection and resonator repair; wrong/missing/extra pieces and shard retained are not SATISFIED. This tests the configured seal truth labels, not the scientific accuracy of future visual seal assets.
- 2.1.3.01–03: alternative valid causal orders, early/missing/duplicate/unknown/forbidden learner steps; valid optional acyclic disconnected branch is allowed.

Seven false SATISFIED cases reproduced: empty reference, duplicate reference cell, fractional reference, out-of-bounds reference, cycle in unused optional branch, unknown edge endpoint in unused branch, duplicate configured node ID. Fail closed with INSUFFICIENT and empty criteria; no rounding, no invented required connectivity, no exceptions from these guards. Unknown-endpoint regression was added after the initial Kahn implementation and explicitly failed against the original baseline before restoring the fix.

Evidence of observed RED: AI-GEN Ops sessions 745a74823eee4de5ac9c8161245e1399 (3 failures), b7fdf8c2806f46d5af7c9ca0f3e2b027 (2 failures against original R2, including newly covered unknown endpoint), 9c4507a67f2c4fff91d10cebf74f601 (3 new failures after initial correction).
Final GREEN session c1fa5833ebb144f89346a4ae7513e4ac: 33 schema tests + 52 core tests (37 R1 new, 12 R2 new, 3 original core) = 85 PASS; all three packages typecheck, build and anti-debug PASS; git diff --check PASS.

Independent Gemini advisory review cbcfff80c87884aa42c49e9e18fedd26: CHANGES. Addressed valid reference coordinate validation, duplicate nodes and tested optional acyclic graph. Rejected unsupported assumptions of learner-provided edges and mandatory graph connectivity, and rounding invalid coordinates; contract accepts a learner step sequence against a configured DAG. Re-review 268c47ff168ef4e937b72da6a4159f84: PASS. Review was of the described contract/test design, not an independent execution of the repository.

G2 scope verified locally. Full content-bank validity, pedagogical policies, integration UI, physical tablet and P01–P15 acceptance remain separate.
