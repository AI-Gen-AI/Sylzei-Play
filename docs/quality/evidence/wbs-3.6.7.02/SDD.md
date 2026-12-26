# 3.6.7.02(a) · Pantalla común de niveles

Base `claude/friendly-goldberg-svinlp` @ `8403bd8d414da4e6cd76dc3ae19e77f9161ef49c`. [Escalera](../../../specs/v0.7/niveles.md), 2.6.2.01 aceptada, AC-170. Hasta cien niveles declarados por familia, en tramos de diez. La pantalla recibe la forma de pensar de cada tramo con su dibujo y el estado de disponibilidad; no decide progresión, persistencia, puntos ni dificultad. Diseño visual de prueba sin activos nuevos ni acceso público. Dirección revisa el encaje, G5 la interacción.

- TC-170-1: se presenta primero el tramo actual, se distingue el nivel actual, y se puede abrir cualquier tramo para leer sus niveles. Con 100, se pueden encontrar los 100 sin duplicados y usar la pantalla sin desplazamiento lateral a 390 px.
- TC-170-2: cada tramo indica su idea mediante dibujo y texto. La prueba usa pictogramas neutros del arnés, no canon. Se distingue el especial de cada diez y no se convierte el último de una lista parcial en especial.
- TC-170-3: se indica si un nivel está hecho o si aún no se puede abrir, sin candados, penalizaciones ni recompensa. La pantalla no llama a abrir si el anfitrión no declara el nivel disponible. Se navega con botones nativos y al cambiar el tramo el foco se mueve al encabezado.
- TC-170-4: la pantalla no presume 100 niveles si la familia declara menos; se comprueban configuraciones de 1, 6, 36 y 100. CI local en Chrome; iPad físico revisa G5 sobre la integración, pendiente.

## Evidencia local

- RED: fallaron las tres pruebas de agrupación con la implementación provisional. GREEN: 3/3 y 220/220 en la suite de `@sylzei/web`; comprobación de tipos del espacio de trabajo, compilación web y control S9 del paquete de producción pasaron.
- En Chrome, el arnés comprueba 100 niveles distintos, lectura por teclado, foco al cambiar de tramo, niveles que no se abren, dibujos y texto por idea y controles de al menos 44 px. No se observó desplazamiento horizontal en 390×844, 320×568, 820×1180 ni 1180×820; capturas revisadas a esos tamaños.
- El arnés no es una ruta del juego. Pendientes la integración con el estado real de una familia, los dibujos aprobados y la revisión física en iPad por G5.
