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

## La pantalla

`TechdomoScreen` monta las frases aprobadas, el tablero y los botones. No guarda nada ni decide nada: pide la frase a `techdomoPhrases` y el paso a `stepTechdomo`.

- **Las frases** salen de una en una con el botón «Siguiente», con el nombre de quien habla delante. Cada frase lleva en `data-voice` la clave aprobada (`nova_u00`, `pixel_v02`…), que es la que usará el audio cuando se grabe. Mientras habla alguien, el tablero y «Enseñar» están apagados.
- **Al empezar** la pantalla pasa de `intro` a `play` en el último «Siguiente»; al fallar, el siguiente vuelve a intentarlo con otro caso.
- **«Enseñar»** solo se enciende cuando están puestas todas las piezas del caso: enseñar con dos de cuatro no es un intento.
- **«Una pista»** pide la pista a la sesión, que enciende las piezas que sirven.
- **Al ganar**, el botón pasa a «Nivel siguiente» y llama a `onLevel`; la pantalla no navega por su cuenta.
- La marca de lo que hace la máquina es la misma del tablero: anillo cian en la pieza. Queda por decidir si eso basta o pide una etiqueta, que sería texto nuevo.

## La revisión del 28/12

- **La ruta.** `/jugar/techdomo?nivel=7&semilla=3&hero=max`. El nivel vive en la ruta para que «Nivel siguiente» avance de verdad; sin `nivel`, empieza en el 1. La pantalla sigue sin navegar sola.
- **Avanzar.** «Siguiente» ya no vuelve a la primera frase: pasa las frases, y al final de la entrada empieza a jugar y al final del fallo reintenta. Una frase suelta se pasa y se calla.
- **Reintentar.** Tras fallar, el tablero se abre, las piezas se pueden tocar y el intento nuevo cuenta.
- **La pista enseña.** La pantalla atiende `lit` (enciende la pieza o los ejemplos), `rule` (enciende las bandejas cuando la pista es el rasgo) y `say`. La frase de la pista se dice cuando se pide y se calla al mover una pieza; antes se repetía en cada movimiento y bloqueaba el tablero.
- **Lo demás que faltaba.** Se atienden `extra` (la pieza de justicia de AC-184 va a la bandeja que le toca) y `crossed` (solo se tachan las ideas que no encajan). Lo que pone la máquina ya no se repite en la caja. Cada pieza de la máquina lleva el anillo y un dibujo pequeño, sin texto a la vista, y el lector de pantalla dice «puesta por la máquina».
- **El intento inválido avisa:** la pieza vuelve marcada y la elección no se pierde.
- **AC-190.** La prueba de la sesión recorre los 30 niveles con tres semillas cada uno: entra, pide pista dos veces, gana, falla, reintenta y pasa al siguiente. La del navegador juega el nivel 1 entero en la pantalla: pista que enciende, fallo con lo que hace la máquina, reintento que se puede tocar y botón de nivel que avanza. Las dos entran en el CI, que ya lanza la batería de navegador.

## Pendiente

- La comparación lado a lado con la maqueta de la pantalla entera, momento por momento, y la cámara y los personajes.
- Decidir cómo se distingue lo que pone la máquina de lo que pone el niño (anillo o etiqueta). La etiqueta sería texto nuevo y necesita aprobación.
- El dedo (3.6.7.03) y la pantalla de niveles (3.6.7.02) conectados aquí.
- La ficha de 3D y, si la aprueba, la escena con `three` detrás de esta misma interfaz.
