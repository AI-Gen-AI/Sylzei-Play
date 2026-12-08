# G2 WBS 2.2.2 and 2.2.3 — learning progression, 08/12/2026

Base: 5803c38e72377d7a74aa412f4e24d2c81cb1fe9d. Scope: eligibility, assistance, competency and independent character evolution, tested using synthetic policy fixtures. No production policy ratification, UI, content bank, database or media changes.

RED: 1cd8764131c64405bf62fe2ac12d5681. Six failing tests out of 79 core tests: two new-session hint cases retained previous failure counts; construction mislabeled as true transfer granted false credit; duplicated event ID could inflate direct evidence count; cross-slot evidence and competency could trigger incorrect evolution.

GREEN: 82e4267ece9d45118cc919da52daaf05. Minimal corrections: reset session-local consecutive failures on new-session assistance, preserve lifetime A2 and first reveal, enforce R1 resonator for true transfer, count distinct direct evidence event IDs within the character's own slot, and scope competency lookup to matching slot and ID. 33 schema + 79 core tests PASS (112 total); all three packages typecheck, build and anti-debug PASS. Final strengthened integration-style core fixture persists per-variant ledgers across turns, uses a later session for unassisted retry after A1 and genuinely different repair geometry after A2; cc726fbac3834ec1b1adf006bc68dcfa: 112 tests and typecheck PASS.

Independent Gemini design/evidence review 3142a08711dcc9882722dc07e83966be: PASS on the six fixes. Review of described contract and results, not independent code execution. The initial QA design suggestion to increment failure count when requesting a hint was not adopted: requesting help is not a failed submission.

WBS 2.2.2/.3 core behavior verified under test fixtures. Policy/graph/catalog and derived bank work WBS 2.2.1/.4 remains open; final thresholds are not ratified. WBS 3.2 persistence (including atomic A2 before display, replay and transaction idempotence), UI and iPad acceptance remain pending.
