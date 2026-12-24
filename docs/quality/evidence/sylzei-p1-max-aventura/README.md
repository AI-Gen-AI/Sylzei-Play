# Sylzei Play P1 · Campo y primera aventura de Max

| Control | Valor |
|---|---|
| `CANDIDATE_SHA` | `a3475b4a6fc5c29516933cc2ea02137a9cf21f8d` |
| Base exacta | `598177b0e56452069f4c7483bb49071373ca7a95`, [#33](https://github.com/AI-Gen-AI/Sylzei-Play/pull/33) |
| Referencias | [#22 coordinación](https://github.com/AI-Gen-AI/Sylzei-Play/issues/22) · [#30 QA DP-06](https://github.com/AI-Gen-AI/Sylzei-Play/pull/30) · [#31 motor](https://github.com/AI-Gen-AI/Sylzei-Play/pull/31) · [#32 integrado](https://github.com/AI-Gen-AI/Sylzei-Play/pull/32) |
| Estado | Segunda entrega para revisión independiente. No fusionada ni instalada en VPS; arte en evaluación. |

En **Mundo → Explorar → Max**: bordea la raíz, examina el relieve del Claro, compara la altura y distancia de los cristales y alinea su reflejo. El error se explica sin reiniciar; el acierto ilumina la veta del suelo. Al activar el núcleo, la investigación continúa en la misma pasarela con C03, dos tramos de construcción, el resonador y el mirador restaurado. El descubrimiento del reflejo no da mérito ni es requisito para entrar. Se conserva el estado canónico de la primera aventura, incluidos sus caminos directos, reentrada y práctica.

- [Grabación de 34 s desde el build candidato](P1-Max-aventura.mp4): del Campo al cierre N5. Incluye error recuperable, corrección y paso por C03 y construcción.
- [Mesa con aspecto tablet](p1-aventura-mesa-ipad.webp) y [primera prueba de C03 en la pasarela](p1-aventura-c03-768.webp), evidencias locales sin iPad físico.
- [Build exacto](SYLZEI-P1-MAX-QA-a3475b4a.zip), [hashes](SHA256SUMS.txt), [guion G5](Guion-QA-G5.md) e [instrucciones de preview para IT](Preview-IT.md).
- Pruebas de autor: [163/163 unitarias](logs/unit.log), [88/88 de navegador](logs/coverage.log), [build](logs/build.log), [typecheck](logs/typecheck.log), [sin rutas de depuración](logs/no-debug.log), [smoke del build](logs/production-network.log) con 48 peticiones locales, 0 externas y 0 errores. [Loopback](logs/preview-loopback.log) verificó bytes, MIME, hashes y rechazo de Host ajeno. El build sirve en reproducción privada local; IT y Dirección deben asignar y confirmar el acceso remoto sin desplazar #30 o #33.

El núcleo decorativo anterior se convierte en puerta de la misma experiencia. No se cambian evaluadores, reglas de C03, ledger, almacenamiento, evolución ni progresión. El terreno, la mesa y la animación provisional se mantienen identificados. G5 hace la revisión independiente con PC e iPad físico. Dirección decide aceptación visual. No hay producción, fusiones ni cierre de DP-06.
