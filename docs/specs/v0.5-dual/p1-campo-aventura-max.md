# Sylzei P1 · Del Campo a la aventura existente de Max

Base del tramo: `598177b0e56452069f4c7483bb49071373ca7a95` (#33). Se conserva el entorno único, el motor de exploración y la ruta de Max. Las referencias de trabajo siguen en #22 y la WBS histórica; no se abre otra WBS.

El jugador rodea la raíz, descubre una mesa en el claro y puede comparar la altura y distancia del reflejo. Las tres opciones en la mesa corresponden a los tres huecos de la pieza en el suelo; el cristal fijo marca la referencia y un surco dibuja el eje. Un error muestra si falla altura o distancia y deja volver a intentarlo. Cuando encaja, el mundo ilumina la veta hacia el núcleo. La posición y el alcance se confirman en el motor; ningún sprite ni animación concede alcance.

El descubrimiento no puntúa, no guarda progreso y no añade requisito de acceso. La activación del núcleo abre la misma aventura aunque el jugador no examine la mesa. Desde el Campo, la vista de la pasarela conecta N1–N5 con el mismo lugar: apertura, piedras grabadas, construcción, resonador y mirador. C03 mantiene sin cambios el orden A/B/C, los evaluadores, el registro de guía, recuperación de error y activos guardados. La presentación de la pasarela lee el nodo confirmado y no lo escribe. Las entradas previas, la repetición y las partidas guardadas no dependen del estado efímero del Campo.

En la rama provisional, la mesa y las vetas son arte SVG de uso interno; emplean las coordenadas del escenario. El módulo puro de la mesa es reutilizable y solo compara igual altura, mismos lados opuestos y distancia al eje. La evaluación de la orientación de las piezas permanece en C03, que usa sus validadores existentes.

No se cambia la progresión, evolución, reglas de méritos, IndexedDB, exportación de partidas, ledger, integración de Nova o DP-06. La aprobación visual final, el iPad físico y el preview privado los verifican Dirección, G5 e IT.
