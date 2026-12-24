# Sylzei Play P1 · Campo de los Ensayos, tramo visual

| Control | Valor |
|---|---|
| `CANDIDATE_SHA` | `598177b0e56452069f4c7483bb49071373ca7a95` |
| Base exacta | `5f30d4d5db0c41b28276bf79543b737942c0d6fb`, [#32](https://github.com/AI-Gen-AI/Sylzei-Play/pull/32) |
| Referencias | [#22 coordinación y activos](https://github.com/AI-Gen-AI/Sylzei-Play/issues/22) · [#30 QA DP-06](https://github.com/AI-Gen-AI/Sylzei-Play/pull/30) · [#31 motor](https://github.com/AI-Gen-AI/Sylzei-Play/pull/31) |
| Estado | Tramo para G5 y Dirección. Arte provisional; QA independiente y acceso remoto pendientes. |

En la aplicación actual: **Mundo → Explorar → Max**. La superficie tiene el mismo contorno visual y de colisión. La raíz obliga a rodear y deja marcas al examinarla. Max se apoya en el terreno, ajusta su escala por profundidad y puede quedar parcialmente oculto. El núcleo se ilumina o se apaga; la apertura de la aventura existente depende de que esté iluminado y Max esté al alcance. La guía de puntos no cubre el escenario y las acciones siguen disponibles fuera del mapa mediante toque o teclado.

La ilustración canónica del Campo se usa como horizonte. El suelo y las poses animadas son provisionales. No se añade un segundo nivel, un motor paralelo ni un segundo registro de progreso. El reto de simetría en el mundo y el recorrido completo son la segunda entrega, no una propiedad de este SHA. Este cambio no toca C03, la ruta de Nova, almacenamiento, ledger, evolución ni reglas de mérito.

- [Vídeo de juego desde el build, 14 s](P1-Campo-gameplay.mp4): rodeo, examen de raíz, núcleo reversible y entrada a N1.
- [Fotograma del escenario activo](P1-Campo-captura.webp) y [pose con movimiento reducido](p1-max-reduced-768.webp), sobre fixture de navegador y datos sintéticos. No confundir con iPad físico.
- [ZIP exacto para prueba privada](SYLZEI-P1-CAMPO-QA-598177b0.zip) y [checksums](SHA256SUMS.txt). [Instrucciones IT](Preview-IT.md) y [guion G5](Guion-QA-G5.md).
- Pruebas de autor: [160/160 unitarias](logs/unit.log), [87/87 navegador en seis grupos](logs/coverage.log), [typecheck](logs/typecheck.log), [build](logs/build.log), [sin rutas de depuración](logs/no-debug.log), [recorrido de build, 56 peticiones locales, 0 externas](logs/production-network.log). La prueba de [loopback](logs/preview-loopback.log) verificó ZIP, rutas, MIME, hashes y rechazo de otros Host.

**Apertura de QA privado:** IT/Dirección deben confirmar la ventana y URL de Tailnet, sin sustituir #30 durante sus pruebas. G5 verifica PC y iPad físico. No se ha desplegado a producción ni fusionado ninguna PR; DP-06 permanece abierta.
