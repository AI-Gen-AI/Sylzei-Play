# G3 — WBS 3.2.2 and 3.2.4: transactional learning adapter
Base eab01bbe875e91414be63ad3ccedd17e8a861239. Independent exploration PR #10 preserved.

RED 662bc239e5dd4457b24d95e19542a34e: 16/22 browser checks pass; six missing store-contract scenarios fail before implementation. GREEN 32a9ab43b53346c494a30011428910c4: 22/22, typecheck PASS.

Changes in db.ts: saveMaxAssistance validates slot/variant, reads current ledger and commits before returning; submitMaxTurn calculates using persisted state inside the write transaction, rejects conflicting event IDs, returns existing evidence for replay, writes evidence/ledger/competency/character/pending atomically; slot-scoped pending retrieval and idempotent acknowledgement. Removed unused precomputed-resolution and unscoped presentation confirmation API. No new dependency or DB migration.

Final observed verification 6a6090b7cda34752b80df121e32d2ebe: 25/25 browser checks, 33 schema and 95 core tests = 153 total, all workspace typecheck/build, anti-debug and diff check PASS. Includes manual and auto A2, last-table rollback, failed hint, duplicate and cross-slot event, concurrent distinct turns, independently loaded same-origin iframe and separate DB connection, recovered pending evolution and failed confirmation retry. All seven table snapshots unchanged on injected failure. Uses provisional policy fixtures; no official policy ratification.

Independent Gemini advisory review 90c44721ae722c71cbdb8138caee2867: PASS on the first six scenarios and described contract; not independent repository execution. Additional three scenarios verified by author.

Remaining: 3.2.2.01 fake-indexeddb suite/dependency not authorized or installed; actual UI waits for hint commit, approved graph/catalog/policies and narrative writes in same transaction, real two-tab browser walkthrough, persisted derived variant definitions, physical iPad and integrated P01-P15 acceptance. The same-origin iframe test is not a two-tab physical test. Do not mark the entire packages complete. No production deployment.
