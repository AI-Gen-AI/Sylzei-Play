# 3.6.7.04 (b) · Tablero provisional del Techdomo

Trozo (b) de la [tanda del 27/12/2026](encargo-desarrollo.md), en su parte que no depende de la ficha de 3D.

## Qué es

`apps/web/src/challenges/techdomo/TechdomoBoard.tsx` es la **escena provisional** del reto: enseña el caso, mueve piezas y reacciona. Detrás hay una interfaz pequeña y estable —`case`, `placed`, `lit`, `crossed`, `selected`, `onSelect`, `onPlace`, `onRemove`— para que Dirección ponga después su escena y sus personajes sin tocar la pantalla ni la sesión.

- **Formas simples, sin arte inventado.** Cada pieza se dibuja con su forma, su color, su agujero, su tamaño y su dibujo, que son los datos del caso. Las bandejas llevan dibujado lo que va en ellas. La pieza que la máquina ha colocado lleva su marca; la que brilla, su halo; la idea que no encaja, su tachón.
- **Nada de texto nuevo.** Los nombres de las piezas son etiquetas accesibles para el lector de pantalla; lo que ve el niño son dibujos y las frases aprobadas de la sesión.
- **Sin dependencias nuevas.** No se añade `three`: la ficha de 3.4.5.02 (a) sigue pendiente y la tanda deja ese contenedor para cuando esté. `medidas.json` son coordenadas de la escena 3D; este tablero no las usa.

## Lo que enseña el caso (AC-185)

El tablero no guarda nada por su cuenta: pinta lo que trae el caso y lo que le pasa la sesión.

- **El 7 (encontrar el malo):** las seis piezas salen ya en sus bandejas, como dice `trays`, y el niño toca la que está mal puesta.
- **Predecir (21 a 30):** se ven los ejemplos que tuvo la máquina y lo que ya ha colocado (`examples` y `shown`), cada uno marcado; si no, solo se podría adivinar.
- **Después de cada intento:** la sesión manda `classified` con dónde pone la máquina cada pieza que no era ejemplo, y el tablero las coloca con su marca. El fallo deja de ser invisible.
- **La bandeja elegible** se enciende al elegir una pieza, en vez de quedarse atenuada y vacía.

## Criterios

- **AC-168.** Se elige una pieza y después su bandeja; la bandeja no acepta nada antes. Una pieza colocada se puede devolver a la caja.
- **AC-172, en lo que es tablero.** Las piezas y las bandejas son blancos de 44 px o más a 390 y a 320, y el tablero no se desplaza de lado a 320.
- **AC-185.** El tablero enseña todo lo que hace falta para decidir: las piezas del 7 en sus bandejas, los ejemplos y lo ya colocado al predecir, y lo que la máquina hace tras cada intento. Cada pieza tiene su nombre: la rosa es rosa y la triangular es triangular.
- **AC-177, en lo que es tablero.** El estante de «no se puede saber» solo aparece cuando el caso lo ofrece; las piezas que sirven brillan y las ideas imposibles se tachan.

## Pendiente

- La pantalla completa: frases, pizarra, botón de enseñar, cámara y personajes. Es el siguiente trozo y necesita la comparación lado a lado con la maqueta.
- El dedo (3.6.7.03) y la pantalla de niveles (3.6.7.02) conectados aquí.
- La ficha de 3D y, si la aprueba, la escena con `three` detrás de esta misma interfaz.
