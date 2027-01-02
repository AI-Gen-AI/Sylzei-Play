# DP-03 — Nova animated runtime candidate

Parent 4aab090cab5caad76e398ed656ce24a2281094d6; Product [#22](https://github.com/AI-Gen-AI/Sylzei-Play/issues/22#issuecomment-7565766687). Reused isolated candidate patch ff695fbe9aa24611671f02923171758053bed346700a810e7001f6503d19ad9e; no second application.

- Three verified V02 mobile atlases, idle 48 / walk 23 / activate 48 frames, 12 fps; 930666 bytes plus fallback 82169 bytes; manifest records SHA-256. No ZIP, master video, audio or new dependencies. Animation purely visual, no R2, persistence, learning rules or Max mechanics changed.
- Walk finite, activation only after successful transaction, stale visual timers cancelled. Real reduced-motion preference, visible fallback on failed load, retry on next idle, rapid input and reset checked.
- Author regression 62/62 actual Chrome/IndexedDB (session 20b3d1d4d2524f65be3de63b18715844, exit 0); 33/33 schema, 95/95 core, typecheck, production build, S9 and diff passed (session 840d6fe23093463eaf106c86edca829c, exit 0). 190/190 combined author checks. Seven browser captures in dp03-nova/.
- Independent Gemini static review (job 559125fbcf3e23c109431f7dc78e47ad) of unchanged Nova persistence excerpt on base 4aab090: no demonstrated blocker in supplied excerpt; slot isolation, stale actions, valid prefix, A2 before disclosure, no learning credit. No real execution by reviewer, no whole-project or artwork approval. Prior Qwen, Nemotron, DeepSeek, GLM and Muse attempts returned no usable verdict. G5 partial, not complete.
- PREVIEW_ONLY: residual silhouette/perspective/gait quality and physical Windows/iOS tests; no production promotion, paid generation or full G5 acceptance. Keep #24–27 HOLD.
