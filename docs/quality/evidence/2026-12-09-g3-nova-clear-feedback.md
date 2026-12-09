# Nova relay — distinguish queued and connected modules

Founder iPhone screenshot: order A, B, emitter, core; all four selected tiles appear green even though the evaluator correctly rejects the order. The sequence numbers also visually run together. Base 14e1a496188243136720892c9be707dc12ac0f96.

Changes: neutral queued state, explicit selected count and validation state; failed dependency and its prerequisite marked on the board; individually numbered sequence chips; dependency wires derived from the existing causal graph and illuminated only after SATISFIED; retry inside feedback. Existing evaluator, both valid orders, optional hints, undo/reset, local saves and other games unchanged. Illustrative circuit, not a physical electrical simulation.

RED 3d574357f9864b8782d03f7df53c5484: 49/51, two feedback tests failed because queued states were not distinguished. GREEN f15a52f426c04d599e4e0b042f8c214d: 51/51 Chrome/IndexedDB checks, exit 0. Reproduces founder's exact invalid order and checks both valid orders, correct-only wire illumination, marked failed dependency and prerequisite, retry/undo, mobile geometry. Regression 87a2facc72b14a2e921ed7d32dac37be: 128/128 unit/schema, typecheck/build/no-debug/diff PASS, exit 0. Total 179 checks. No independent physical iPhone test or canon/evolution change. No production promotion.
