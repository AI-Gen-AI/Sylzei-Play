# 3.6.7.03(a) · Tocar, arrastrar y devolver

Base `claude/friendly-goldberg-svinlp` @ `8403bd8d414da4e6cd76dc3ae19e77f9161ef49c`. Entrada: 2.6.2.01 aceptada y [AC-172 en niveles](../../../specs/v0.7/niveles.md#tocar-con-el-dedo). Desarrollo prepara; Dirección y G5 prueban la interacción. Este módulo no decide si la pieza es correcta, no escribe progreso y no cambia ninguna escena o familia ya integrada. Primera integración en una pantalla de familia va en su actividad; comprobar en iPad físico allí.

- TC-172-1: del punto inicial hasta 26 px inclusive se trata como toque, aunque se mueva y suelte. Pasar de 26 px lo convierte en arrastre, aunque vuelva hacia el inicio; el puntero secundario no toma su lugar.
- TC-172-2: si la caja y una bandeja coinciden al soltar, gana la caja; si no coincide ningún destino, no se cambia la pieza. La vista debe marcar las piezas que se pueden devolver y ofrecer una acción visible de toque independiente del arrastre y accesible con teclado.
- TC-172-3: cancelar o perder captura no confirma ni toque ni destino. Los cambios de color, posición y animación los decide la vista, nunca la evaluación del reto.
- Prueba: lógica determinista y recorrido con eventos táctiles nativos de Chrome; iPad físico queda fuera de la evidencia de autor.

## Consumo y evidencia

`bindChallengeTouch(surface, callbacks)` captura únicamente el dedo primario, devuelve una función de limpieza y permite previsualizar mientras se arrastra. `layout` lee las cajas al soltar, en coordenadas de ventana; la caja tiene prioridad sobre cualquier bandeja. La pantalla sigue siendo responsable de marcar con flecha las piezas retornables y mantener botones de toque/teclado para todas las acciones. No reaplicar una acción a partir del click de compatibilidad tras procesar el gesto de puntero. Aplicar `touch-action: none` a la pieza movible, no al tablero, para conservar el desplazamiento en el resto de la página.

RED focal con esqueleto: los tres casos fallan por resultados nulos. GREEN focal: tres casos pasan. `corepack pnpm -r --workspace-concurrency=1 typecheck`, `test` (41 esquemas + 243 núcleo + 220 web), `build` y `node apps/web/scripts/verify-no-debug.mjs` correctos. `node apps/web/scripts/test-challenge-touch-browser.mjs`: Chrome local 390 × 844, 26 px mantiene toque; cancelar no confirma; arrastrar a la bandeja muestra una marca y botón alternativo; soltar en el solape devuelve a caja; Espacio en el botón alternativo también devuelve. El arnés no se empaqueta en producción. No es evidencia de iPad físico ni implanta el gesto en una familia.
