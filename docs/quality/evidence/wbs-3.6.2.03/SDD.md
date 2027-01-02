# 3.6.2.03(a) · Comparar condiciones de dos macetas

Base `claude/friendly-goldberg-svinlp` @ `8403bd8d414da4e6cd76dc3ae19e77f9161ef49c`. [Universo, 3.6.2.03 y AC-157](../../../specs/v0.7/universo.md): dos macetas, mover palancas, dejar pasar días; si cambian dos cosas, una diferencia no permite saber de cuál viene. [Escalera](../../../specs/v0.7/niveles.md): tramo 1 cambia una sola cosa; posteriores introducen condiciones que no influyen o inferencia con datos insuficientes. Desarrollo prepara el puerto; G2 valida los casos y el modelo.

Este corte solo compara las condiciones que la entrada declara y devuelve los identificadores de las que cambian. No deduce crecimiento ni causalidad: una condición distinta permite aislar **qué se está comparando**, no garantiza que el resultado cambie. No incluye tipos de maceta, variables concretas, magnitudes, ruido, animación, recompensas, guardado ni diez niveles. Los IDs A/B/C de prueba no son contenido del juego.

- TC-157-E1 · Con las mismas opciones en ambas macetas, devuelve «sin cambios». Con una sola opción distinta, identifica esa condición. Con dos o más, dice qué cambió sin atribuir cuál explica un resultado.
- TC-157-E2 · Si faltan condiciones, sobran opciones, se repiten IDs o una opción es ajena a la condición, rechaza la entrada y no emite un informe falso de aislamiento. Se permiten identificadores sin herencia del prototipo de objetos.
- TC-157-E3 · Permutar datos de las macetas no cambia qué condiciones difieren; el orden de presentación sale del caso, no del objeto JS. No hay reloj, aleatoriedad ni escrituras.

Siguiente decisión de Dirección/G2 para un corte jugable: qué palancas aparecen y con qué opciones, qué se observa al pasar los días y uno o dos primeros casos de referencia con resultado interpretado (incluido «no se sabe»). Los datos y el feedback no se deben inventar desde el motor.

Comprobaciones de autor: `corepack pnpm --filter @sylzei/core exec vitest run tests/challenges/fair-comparison.test.ts`, RED 3 fallos de conducta con el esqueleto, GREEN 3/3 con el comparador. También pasaron `corepack pnpm --filter @sylzei/core test` (299/299) y tipos de los tres paquetes. No hay pantalla en este incremento; no se declara evidencia de navegador ni cierre de AC-157.
