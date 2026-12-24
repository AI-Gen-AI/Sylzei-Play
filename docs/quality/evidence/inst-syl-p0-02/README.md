# INST-SYL-P0-02 · Evidencia de autor

Base exacta: `f438397e86cfa665a8934f86075167baada0f20c` ([PR #29](https://github.com/AI-Gen-AI/Sylzei-Play/pull/29)). Código y pruebas del candidato: `48b0fa796883b9c97d270dfaf39580ff68ee28d9`. El siguiente commit solo agrega este anexo; el `CANDIDATE_SHA` de entrega es el HEAD indicado en la PR. Destino: `feat/sylzei-p0-02-ux-direct-manipulation` → `fix/dp06-p0-browser-80-80`.

Referencias: [#22](https://github.com/AI-Gen-AI/Sylzei-Play/issues/22), [MAX-UX-C03](https://github.com/AI-Gen-AI/Sylzei-Play/issues/22#issuecomment-7690164450), [NOVA-UX-V01](https://github.com/AI-Gen-AI/Sylzei-Play/issues/22#issuecomment-7690833610), [UX-V03](https://github.com/AI-Gen-AI/Sylzei-Play/issues/22#issuecomment-7752880244), [producto](../../../product/REFERENCE.md), [aceptación P01–P15](../../ACCEPTANCE.md) y [evidencia anterior](../inst-syl-p0-01/README.md). WBS de referencia: 3.1.5.01, 3.1.5.02, 3.3.6.02; validación separada 5.1.6.01/.02.

## Cambios y comprobaciones

| Criterio | Cambio | Prueba observable |
|---|---|---|
| AC-01 · Max | Paleta de Cristal, Filamento y Anclaje, colocación directa y arrastre, giro horario con clic/toque/`R`/`↻`, retiro con `×`, clic secundario, teclado o arrastre fuera del tablero. Deshacer revierte un cambio. El control con flechas está plegado por defecto. | Clic y toque reales de Chrome; tecla `R` y `Delete`, arrastre, menú contextual y deshacer. El borrador no concede mérito. La regresión también conserva Max C03 A/B/C, incluidas ayuda y retoma. |
| AC-02 · Rejugar | En Aventuras se distinguen el sello, «Volver a jugar» y «Ver el cierre». Retos y territorios abren prácticas sin volver a conceder mérito. Las nuevas prácticas escriben un punto de control reemplazable por partida y aventura, en una tabla separada; no escriben el ledger ni el progreso original. Cada repetición libre abre un recorrido nuevo. Se mantiene la reentrada histórica de C03 desde Retos. | Reentrada de Max y Nova; un hito C03 original, misma narrativa, méritos, recuerdos y ledger, y sin cambios en las otras dos partidas. Un fallo simulado de escritura no muestra acierto de práctica; la repetición tras el fallo escribe en el punto de control esperado. Nova usa el mismo movimiento y evaluador causal. |
| AC-03 · Pantalla | Lienzo `100dvh`; tablero, personaje, acciones y paleta visibles en PC/iPad, cuatro dispositivos de Nova y llegada antes de activar. Barra inferior y objetivos táctiles de 44 CSS px. | Comprueba 1280×720/800 y 1024×768/768×1024 sin scroll de documento en los estados de juego probados. A 390×844 verifica también los mandos al rotar. A 320 px las cuadrículas de ocho columnas mantienen objetivos de 44 px con desplazamiento horizontal **dentro** del tablero, sin desbordar toda la página. |
| Respuesta del juego | Giro, microescala, pulso del eje al encajar reflejos, señal en una pieza propia discordante, reacción tras guardado. Cuatro avisos Web Audio, mute local por partida y respeto de `prefers-reduced-motion`; 0 € y sin dependencias nuevas. | Reglas de animación con movimiento reducido, persistencia del mute, regresiones de audio, comprobación de fallo previo al acierto. Sin cambios en los motores R1/R2, `NovaN2Scene.tsx` ni contenidos/activos canónicos. |

## Resultados en Chrome

Node 22.24.0, pnpm 9.15.0, Chrome 159.0.8154.58. Datos sintéticos, sin PII. No se añadió P1, recogida, Libro del Saber ni Syn/P2.

| Comando | Resultado |
|---|---|
| `pnpm typecheck` | PASS · [log](logs/typecheck.txt) |
| `pnpm test` | **136/136**, 100 motor y 36 esquemas Zod · [log](logs/unitarias-y-zod.txt) |
| `node apps/web/scripts/test-storage-browser.mjs` | **85/85**, 82 previos y 3 obligatorios. Seis particiones disjuntas mediante `SYLZEI_TEST_SHARD` de `1/6` a `6/6`, sin filtro ni casos omitidos; no se declara ejecución monolítica. [1](logs/navegador-1.txt) · [2](logs/navegador-2.txt) · [3](logs/navegador-3.txt) · [4](logs/navegador-4.txt) · [5](logs/navegador-5.txt) · [6](logs/navegador-6.txt) |
| `pnpm build` | PASS; aviso no bloqueante de Vite por tamaño de bloque · [log](logs/build.txt) |
| `pnpm verify:no-debug` | PASS, sin rutas ni bases de depuración · [log](logs/no-debug.txt) |
| `node apps/web/scripts/test-production-network.mjs` | PASS, sin peticiones externas, violaciones ni excepciones en el recorrido del smoke · [log](logs/red-produccion.txt) |

[RED de los tres casos en la base exacta](logs/base-red.txt): falta de control de giro directo, falta de botón de rejugado y corte/scroll del campo de juego. El test de geometría se amplió después a Nova, N4 y comprobaciones móviles del contexto seleccionado. Se adaptaron solo las interacciones de los tests anteriores que pedían el selector de orientación retirado: ahora verifican el giro de 90° y el D-pad desplegable, sin relajar las aserciones geométricas ni de guardado.

## Capturas comparativas

Cada enlace lleva a una imagen del viewport. La columna de giro de la base documenta la alternativa anterior con orientación fija, no un giro directo inexistente en ese SHA.

| Viewport | Lienzo Max | Pieza orientada / giro por clic | Aventuras completadas |
|---|---|---|---|
| PC 1280×800 | [Base](base/canvas-1280x800.webp) · [Candidato](candidate/canvas-1280x800.webp) | [Base](base/rotate-1280x800.webp) · [Candidato](candidate/rotate-1280x800.webp) | [Base](base/completed-1280x800.webp) · [Candidato](candidate/completed-1280x800.webp) |
| iPad horizontal 1024×768 | [Base](base/canvas-1024x768.webp) · [Candidato](candidate/canvas-1024x768.webp) | [Base](base/rotate-1024x768.webp) · [Candidato](candidate/rotate-1024x768.webp) | [Base](base/completed-1024x768.webp) · [Candidato](candidate/completed-1024x768.webp) |
| iPad vertical 768×1024 | [Base](base/canvas-768x1024.webp) · [Candidato](candidate/canvas-768x1024.webp) | [Base](base/rotate-768x1024.webp) · [Candidato](candidate/rotate-768x1024.webp) | [Base](base/completed-768x1024.webp) · [Candidato](candidate/completed-768x1024.webp) |
| Móvil 390×844 | [Base](base/canvas-390x844.webp) · [Candidato](candidate/canvas-390x844.webp) | [Base](base/rotate-390x844.webp) · [Candidato](candidate/rotate-390x844.webp) | [Base](base/completed-390x844.webp) · [Candidato](candidate/completed-390x844.webp) |

Adicional: [Max 1280×720](candidate/canvas-1280x720.webp), [reparación N4 1280×720](candidate/repair-1280x720.webp), [Max 320×844](candidate/canvas-320x844.webp). Nova: [1280×800](candidate/nova-1280x800.webp), [1280×720](candidate/nova-1280x720.webp), [1024×768](candidate/nova-1024x768.webp), [768×1024](candidate/nova-768x1024.webp), [390×844](candidate/nova-390x844.webp), [320×844](candidate/nova-320x844.webp).

## Estado DP-06

El objetivo técnico de 80 casos queda superado, pero estas son pruebas de autor. Revisión independiente de G5, comprobación en iPad físico y aceptación de Producto siguen pendientes. Una captura con viewport de iPad no sustituye un iPad físico. No se ha fusionado ni desplegado a producción.

### Entrega a G5 e IT

- [Guion de QA en iPad físico](Guion-QA-iPad.md) y [manual para IT](Preview-IT.md).
- [ZIP para G5 e IT](INST-SYL-P0-02-paquete-QA.zip) · [SHA-256 del paquete](PAQUETE-QA-SHA256.txt) · [SHA-256 del build](BUILD-SHA256.txt) · [manifiesto de 41 archivos](FILES-SHA256.txt) · [SHA exacto](CANDIDATE_SHA.txt).
- [Contrato de P1 y conciliación WBS](../../../project/p1/wbs-y-contrato-tecnico.md). La PR #30 conserva 5db6bd54: la rama documental no cambia su SHA ni su código.
- GitHub Actions no se ejecutó: la cuenta colaboradora no puede verificar una cuota o un runner sin coste. El ZIP está en esta rama privada, no en un servicio externo.
