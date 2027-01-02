# Maqueta del Techdomo · referencia de experiencia

Séptima versión, **aprobada por Presidencia el 27/12/2026** tras jugar los niveles 1 a 19: se entiende, la dificultad está bien, y frases y voces valen. Pidió mejorar el detalle de cómo se integran los personajes en la escena; eso lo lleva Dirección (4.1.6.08).

Es la referencia de 3.6.7.04. **La pantalla final no puede quedar por debajo de esta.** Antes de aceptarla, Dirección la compara lado a lado con la maqueta.

Faltan a propósito las imágenes, el modelo de la máquina y los audios: el repositorio es público y Presidencia no quiere subirlos hasta cerrarlo. Por eso `codigo/` no arranca. Es desechable, sin tipos ni pruebas: sirve para ver cómo se resolvió algo y no se copia tal cual a `apps/web`.

| Archivo | Qué hay |
|---|---|
| `juego.js` | Recorrido de los 30 niveles, gestos, cámara, máquina, pizarra y ayudas |
| `actores.js` | Personajes con luz, sombra y hiedra (Dirección) |
| `voces.json` | Las frases aprobadas y su audio. No se inventan frases nuevas |
| `medidas.json` | Medidas de la mesa, las bandejas y la caja, para montar la escena |
| `index.html` | Estructura y estilos |

## Cómo se comporta
- Se arrastra o se toca una pieza y después su sitio. Se puede quitar y cambiar hasta pulsar el botón.
- Nada arranca solo: el botón se enciende cuando hay algo que probar.
- Tras un fallo la máquina enseña lo que ha entendido, en la pizarra, y deja cambiar piezas.
- Cada decena estrena una forma de pensar, con un ejemplo antes. Las reglas están en [niveles.md](../niveles.md), «Techdomo, niveles 1 a 30» y «Cómo se ve».
- Siempre se dice si importa el color o la forma: fue la duda que más se repitió.

## Octava versión (4.1.6.08, 27/12/2026)

Cambia solo el aspecto; las reglas y los niveles son los mismos. Pendiente del visto bueno de Presidencia.

- Personajes con más resolución y borde de pelo. `codigo/clips.json` trae las medidas nuevas de cada tira de fotogramas.
- El lienzo de cada personaje pasa de 512 a 768 px; el sombreado aclara la parte baja del cuerpo.
- Fondo del taller con más detalle, algo menos nítido que la mesa.
- Las imágenes siguen fuera del repositorio mientras sea público.
