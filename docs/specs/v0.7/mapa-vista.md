# 3.4.5.03 · Vista del mapa

Implementación del contrato de `encargo-desarrollo.md`, 3.4.5.03. Lee `WORLD`, `curveTo` y `routeBetween`; no copia coordenadas ni nombres. Reutiliza el fondo, los edificios y los héroes que ya constan en los recursos aprobados de la vista privada.

- Empieza de cerca, centrado donde está el héroe, con desplazamiento por los bordes. «Ver todo» muestra la lámina entera; «Acercar» vuelve al punto del héroe (TC-110). En un móvil estrecho, las pistas numeradas se seleccionan debajo de la lámina para no superponer los botones.
- Solo los destinos abiertos que habilita el recorrido se pueden elegir. El héroe pasa por los puntos del camino existente; con movimiento reducido llega sin animación. Al llegar, la vista notifica el destino al recorrido (TC-109). «Volver a la aventura» cancela un viaje pendiente y no escribe datos por su cuenta.
- Un edificio cerrado no se dibuja y conserva la niebla. Los lugares desconocidos exponen las pistas escritas en `WORLD.unknown`, sin revelar sus nombres ni inventar cómo se abren.
- Este contrato de vista no integra el mapa en la aventura, no cambia la lógica de desbloqueo y no guarda avance. Integración y pruebas físicas pendientes.
