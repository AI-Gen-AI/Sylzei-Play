# G1 WBS 1.1.2.01–04 — contract regression, 08/12/2026
Base: e19bc7eea176e34b503afa6bdf59d08aef93dbe5.
Owner: ChatGPT integration, after OpenCode bounded job exited 124 without diff.
Acceptance: AC-1.1.2.02/.03 and TC-1.1.2.02/.03. Existing behaviors covered by tests, not fabricated RED; production schemas unchanged.
Evidence: packages/content-schemas/tests/domain-contracts.test.ts tests actual R1/R2 discriminator, incompatible required structure, valid board bounds, 3 slots, 4 version axes and ID rejection.
Gemini native worker 3f8a60242e57b03dd91c7e20eb5f0375 independently reviewed synthetic test design, PASS with observations about board limits and cyclic DAG. Board bounds tests use actual 4..12 range, not reviewer's suggested invalid examples 8x7/9x6, which are valid under the current contract. Cyclic/invalid graph content is deferred to R2/content validation WBS 2.1.3.02/.03 and 2.2.1.03; do not imply G1 verifies acyclicity. Strict unknown-key rejection is not ratified; test rejects incompatible/missing required fields.
Prior run 76bac804bf8d4d6c9a791c3c75911932: full schemas/core suite 31 tests, build and anti-debug PASS. Final run after adding five board boundary tests: 33 schema tests + 3 core tests, typecheck PASS; see verification attached to PR. No app functional acceptance or iPad test.
