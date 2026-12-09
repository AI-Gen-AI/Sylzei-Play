# DP-02 — full-body provisional companions, actual browser evidence

Parent #26, ed8044337cd21ffcb328f3ed46ea9dfbfdee0ed4. Product decision [#22 DP-02](https://github.com/AI-Gen-AI/Sylzei-Play/issues/22#issuecomment-7559556255). WBS 4.1.4.01, 3.1.5.01/.02, 5.1.6.01/.02. Author candidate, not independent artistic/learning/product approval.

## Assets and implementation
- Three PREVIEW_ONLY transparent PNGs derived from exact approved source crops (Max I, Max II, Nova concept first form). Hand-traced soft alpha matte, source pixels retained where visible, no new anatomy, generation or canon change. Source/delivery hashes, crop geometry and sizes: [manifest](../../canon/scene-companion-preview-assets.json); extraction script at scripts/extract-companion-preview.py. 3/3 delivery hashes matched; total 234865 bytes. Low-resolution source crops and edge/color spill remain provisional.
- Max N4 and N5: full-body actor in a dedicated path inside the world composition, never on a grid cell or axis; follows selected column, explicit row/column and existing selection highlight. Separate scroll container keeps the actor visible while the grid pans at narrow widths. Correct form derives from existing narrative/progression state; autonomous completion shows Apprentice, guided completion Explorer.
- Nova: fixed waypoints near all devices in both networks, no overlap of stationary body and device hit areas at 320/390 CSS px; device controls drawn above companion during translation, pointer events disabled on character. Initial, approach, interaction, work, blocked and verified result visual states; same source pose, lightweight position transition and glow, no fabricated gait. Nova closure shows full body. Existing context text/shape feedback and R1/R2 and storage unchanged. Reduced-motion stylesheet exists, OS/device setting not independently tested.
- No new dependency, paid inference, storage change, policy/evolution change or production promotion. Not a complete animation rig or final artistic integration.

## Real verification
First author regression 59/59 (session 1e2a7b58c7cb4acd911b370329d478f1); visual inspection showed grid scroll could carry Max away. Corrected with independently scrolling grid, increased body presentation, and layering. Final author regression 59/59 real Chrome/IndexedDB (6e96c4781a5c4b05880eab32a2c6aa1b, exit 0); body images load, state and form checked, Max avoids grid overlap and stays stationary during grid scroll, Nova both graph waypoints and mobile geometry checked, existing complete journeys and learning/persistence boundaries retained. 33/33 schema, 95/95 core, typecheck/build/S9/diff PASS and 3/3 asset hashes (498a285d17444e1d875d5cf0acb73dc2, exit 0). 187 combined checks are author regression, not G5 approval. No physical iPhone/iPad or child playtest.

## Actual captures (final candidate)
- [Max repair](dp02-companions/max-repair.webp), [Max restored](dp02-companions/max-restored.webp), [Max mobile](dp02-companions/max-mobile.webp), [Max Apprentice after verified completion](dp02-companions/max-apprentice.webp).
- [Nova partial](dp02-companions/nova-partial.webp), [Nova restored](dp02-companions/nova-restored.webp), [Nova mobile](dp02-companions/nova-mobile.webp), [Nova transfer](dp02-companions/nova-transfer.webp), [Nova closure](dp02-companions/nova-closure.webp).
- Before: [DP-01 circular markers and original scenes](2026-12-09-dp01-dual-scenes.md), [DP-02 functional controls](2026-12-09-dp02-controls.md). Final screenshots are actual browser captures, not generated mockups.

## Remaining
Independent G5, Product/manual experience and art/rights review; physical devices, formal accessibility/reduced-motion verification. Improve staged character poses and more organic scene composition rather than declare the current small actor/board treatment final. No locomotion or new reward/learning policy. Do not merge until parent chain and approvals.

## Consolidation correction — same PR #27

- Native modal departure confirmation blocks underlying pointer/focus; cancel restores trigger focus and preserves draft. Browser asserts modal state, attempts underlying focus and dispatches cancellation; no claim of physical keyboard/mobile Safari validation. Increased Max path height so its location label does not overlap its silhouette at 320/390 CSS px.
- Final author regression: 59/59 Chrome/IndexedDB, 128/128 schema/core, typecheck/build/S9/diff PASS. Captures above refreshed to this candidate.
- Independent local Qwen3 4B read-only review against parent 86d4662 timed out after 140 s; no answer or G5 approval. No paid fallback. GitHub checks at parent were Vercel deployment and comments only, not a full independent CI gate. Protected Vercel preview READY at parent; unauthenticated GET redirects to login, not a verified game page. Do not remove authentication.
- Preserve hold pending G5, Product/art and physical-device acceptance. No new WBS IDs, learning/canon changes or production promotion.
