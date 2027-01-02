# 3.6.2.02(a): primer corte de «Órdenes y caminos»

Base: `claude/friendly-goldberg-svinlp` @ `8403bd8d414da4e6cd76dc3ae19e77f9161ef49c`. Dirección define los seis casos en [Biblioteca](../../../specs/v0.7/biblioteca.md), introducidos en `1c23ff9`. Contrato de retos: [AC-156/157](../../../specs/v0.7/universo.md); escalera en [niveles](../../../specs/v0.7/niveles.md).

Alcance y revisión: Desarrollo prepara el parche; G2 revisa dificultad y ayuda; G5 revisa interacción. Solo seis casos fijos iniciales. Quitar y sustituir órdenes no borra el resto; se puede volver a probar sin límite pedagógico ni pérdida. El tablero y la fila muestran destino, flecha inicial, posición final y orden bloqueada. No tocar zonas, relato, guardado, puntos, canon, recursos ni ruta pública. El arnés dev local permite probarlo por separado. No cierra AC-157 (pendientes los diez niveles y revisión G2), ni 3.6.7.06 (1–30), ni 3.6.7.03 (gesto común).

| Caso | Criterio observable |
|---|---|
| TC-157-R1 | Los seis casos exactos se completan con una solución comprobada; se acepta otra fila válida, aunque no sea mínima. Pasar por la meta no basta. |
| TC-157-R2 | Girar no mueve; una caja o límite detiene antes del impacto; se marca el paso bloqueado y se conserva la fila. |
| TC-157-R3 | En el 3 y 5, una sola sustitución resuelve el tablero. La primera ayuda señala la orden que separa la fila de una solución (no la orden de choque); la segunda muestra la orientación previa, no el reemplazo. |
| TC-157-R4 | Se puede editar cada posición, quitar y reintentar con botones de toque o teclado, sin arrastre obligatorio. El texto comunica salida, estado y resultado sin depender del color. |
| TC-157-R5 | Se valida el tablero, se rechaza un nivel que no existe y una comprobación repetida devuelve el mismo resultado. Las ayudas no modifican la fila ni conceden victoria. |

## Comprobaciones de autor

- RED focal: sin módulo no se podía importar. Con un esqueleto sin reglas, cinco pruebas fallaron, incluida la aserción que exige los seis casos documentados. El esqueleto no se entrega.
- GREEN: `corepack pnpm --filter @sylzei/core test tests/challenges/routes.test.ts` (5/5). `corepack pnpm -r --workspace-concurrency=1 typecheck`, `test` (41 esquemas + 248 núcleo + 217 web), `build`, y `node apps/web/scripts/verify-no-debug.mjs` correctos. Vite advierte por el tamaño de un bloque existente. El ajuste final del texto se revalidó en typecheck web y Chrome.
- `node apps/web/scripts/test-orders-and-paths-browser.mjs`: Chrome local 390 × 844, con toque nativo mediante CDP, acción con Espacio y movimiento reducido. Falla en la orden 4 del caso 3, indica la 3 en la pista, una sustitución gana y no hay desborde horizontal. `SYLZEI_EVIDENCE_DIR` permite guardar los dos PNG en un directorio que ya exista. El selector de seis casos vive en `/tests/orders-and-paths.html` del servidor dev local y no se empaqueta en producción.
- Pendiente: QA independiente, Safari/iPad físico y comprensión infantil. La batería común completa presupone un grafo finito y exige un modelo de generación e inspección para los diez niveles; este corte comprueba los seis casos fijos, no presenta ese criterio como superado ni introduce un límite de órdenes para pasar la batería.
