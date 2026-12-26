# La puerta de la Torre · gran prueba y transformación a la forma II

- **WBS:** 2.3.3.03. **Estado:** APROBADO por Presidencia el 26/12/2026: el guion y lo que gana cada héroe al crecer. Presidencia hará en Flow el dibujo grande de Nova en la forma II.
- **En el juego:** `apps/web/src/content/torre/puerta.ts` (texto) y `packages/core/src/trial` (reglas). Cómo se usa: [especificación](README.md#la-puerta-de-la-torre). La pantalla es de 3.4.5.01 y 3.4.5.02.
- **Fuentes:** Libro I, 07.3 y 07.4; Libro III, 36.4, 37.1 y 38.1; Libro II, 22; decisiones de Presidencia del 24 y 25/12/2026.

## La idea

La Torre tiene una puerta que se ve desde el primer minuto, con doce luces apagadas en el arco. Cuando los puntos llegan, la puerta empieza a cantar. En la aventura, repetir y hacer espejo eran ideas rivales. Aquí valen las dos y hay que descubrir **cuál va primero**.

La prueba no transforma al héroe por sí sola. Lo dice el Libro I («No conocemos una prueba que garantice por sí sola una transformación») y lo dice el héroe: es por todo lo aprendido.

## Las filas

Tres números distintos del 1 al 6 forman el primer grupo. Los otros tres grupos son ese mismo (→) o ese al revés (←).

| Orden | Fila | Con 1, 2, 3 |
|---|---|---|
| Primero espejo, después vuelve a empezar | → ← → ← | 1 2 3 · 3 2 1 · 1 2 3 · 3 2 1 |
| Primero vuelve a empezar, después espejo | → → ← ← | 1 2 3 · 1 2 3 · 3 2 1 · 3 2 1 |

- Hay 240 filas.
- Las dos ideas se diferencian siempre en las luces 4, 6, 7 y 9. En las demás dicen lo mismo. Con las tres primeras y una de esas cuatro, el orden queda decidido en las 240.
- Las dos filas son un `MIRROR` con la mitad `abccba` o `abcabc`: no hace falta una regla nueva. `isFairSong` solo mira comienzos seguidos, así que en TC-112 la unicidad se comprueba contra los dos órdenes.
- No vale enseñar ocho luces seguidas en la hoja 2: el último grupo va al revés en los dos órdenes y se acertaría sin entenderlo.

| | Hoja 1, juntos | Hoja 2, sin las ideas delante |
|---|---|---|
| Se ven | Las 3 primeras, y las que se destapen | Las 3 primeras y una suelta: la 4, la 6, la 7 o la 9 |
| Ideas escritas | Las dos | Ninguna |
| Se encienden | Las que falten, 8 como mucho | 8 |
| Orden | Al azar | El contrario al de la hoja 1. Si se repite la hoja 2, al azar |

## Reglas

1. Solo empieza si está abierta (`next.trialOpen`). Antes, la puerta se puede mirar y enseña lo que falta.
2. Al tercer fallo de una hoja, su fila se apaga. No se pierden puntos ni la hoja ya abierta. Se puede seguir en el momento, con otra fila.
3. Un fallo es tocar «Escuchar la canción», con la fila completa, y que haya una luz equivocada. Destapar una luz que no decide, o defender la idea que no era, no es fallo.
   La luz destapada se queda encendida. Tras dos que no deciden, brillan las que sí.
4. Las pistas salen con el botón «Una pista» y valen. Ver la respuesta anula esa fila, se avisa antes de elegir y se puede seguir con otra.
5. La forma se guarda al encender la última luz de la hoja 2, antes de la explicación y de cualquier animación.
6. Si se cierra el juego después, al volver a la Torre empieza la escena de la sala. La explicación se salta: no da ni quita nada.
7. No hay tiempo límite, ni aviso por no volver.
8. En móvil, la fila de doce se parte en dos de seis para que cada luz mida al menos 44 px.

Suerte, simulada con 30.000 partidas y sin pistas. Tocando al azar entre los tres números, la hoja 2 sale el 0,7 % de las veces y las dos hojas seguidas, ninguna. Quien ya sabe que en un grupo no se repite número, el 25 % y el 6 %. Quien además sabe que cada grupo va igual o al revés la abre siempre, porque solo le queda una duda y tiene dos fallos: para llegar ahí ya ha entendido las dos reglas.

## Guion

**H** es el héroe elegido. **C** es quien le acompaña (Max si se juega con Nova, y al revés). Cada una de sus frases se graba con las dos voces. Los textos que se tocan no llevan voz.

### 0 · La puerta, desde el primer día

Sitio opcional en el patio, visible en la primera aventura.

| Nº | Quién | Frase | Cuándo |
|---|---|---|---|
| P1 | H | Una puerta sin cerradura. Arriba hay doce luces apagadas. | Primera vez |
| P2 | H | Aún no responde. Se despertará cuando aprendamos más. | Si aún no está abierta; se ve el medidor |

### 1 · La puerta canta

| Nº | Quién | Frase | Cuándo |
|---|---|---|---|
| A1 | H | ¿Lo oyes? La puerta de la Torre está cantando. | Al llegar los puntos |
| A2 | H | Vamos a la puerta de la Torre. | Meta |
| A3 | C | Se abre con una canción. Y nunca canta dos veces la misma. | Al llegar |
| A4 | H | ¿Lo intentamos? Si hoy no sale, no perdemos nada. | Botones: «Vamos» / «Ahora no» |

### 2 · Primera hoja: entre los dos

| Nº | Quién | Frase | Cuándo |
|---|---|---|---|
| B1 | H | Tiene dos hojas. Esta la abrimos tú y yo. | |
| B2 | C | Mirad: primero hago espejo. Uno, dos, dos, uno. | Ejemplo con dos números: 1 2 · 2 1 |
| B3 | C | Y después, todo eso vuelve a empezar. | 1 2 · 2 1 · 1 2 · 2 1 |
| B4 | C | Si cambio el orden, sale otra canción. ¿Cuál será la de la puerta? | Debajo, 1 2 · 1 2 · 2 1 · 2 1 |
| B5 | H | Elige una idea, aunque dudes. Yo me quedo con la otra. | Dos tarjetas: «Primero espejo» / «Primero vuelve a empezar». Cada una enseña su fila |
| B6 | H | Busca una luz con números distintos en las dos ideas. Tócala. | Las dos filas, una encima de otra |
| B7 | H | Ahí las dos dicen lo mismo. Prueba en otra. | Luz que no decide |
| B8 | H | ¡Era la tuya! Esa luz lo demuestra. | Si acertó |
| B9 | H | ¡Era la mía! Qué bien que hayamos mirado. | Si no |
| B10 | H | Ahora enciende las que faltan. | Meta |
| B11 | H | Casi. La canción se ha parado en esta luz. | Primer y segundo fallo |
| B12 | C | Miradla en grupos de tres. | Pista 1 |
| B13 | C | Cada grupo es igual que el primero, o está al revés. | Pista 2 |
| B14 | C | ¡Una hoja abierta! | |

### 3 · Segunda hoja: tu turno

| Nº | Quién | Frase | Cuándo |
|---|---|---|---|
| C1 | H | Esta la piensas tú. Yo te acompaño. | |
| C2 | H | Aquí no hay tarjetas. Fíjate bien en la luz suelta. | Suenan las tres primeras y la suelta |
| C3 | H | Enciende las que faltan. | Meta. Fallos: B11 |
| C4 | H | Imagina las dos ideas. ¿En cuál encaja la luz suelta? | Pista 1 |
| C5 | H | Cada grupo es igual que el primero, o está al revés. | Pista 2 |
| C6 | Static, sin nombre | Puedo abrirla yo. Así terminamos antes. | Una vez, tras el primer fallo. Botones: «Ver la respuesta» (debajo: «Esta fila no contará. Después habrá otra») / «No, gracias» |
| C7 | H | Ya están todas… y la puerta no se mueve. | Si se ve la respuesta |
| C8 | H | Creo que quiere oír cómo lo pensamos. ¿Vamos con otra? | Fila nueva |
| C9 | H | Gracias. Esta la queremos pensar. | Si dice que no |

### Si la fila se apaga

| Nº | Quién | Frase | Cuándo |
|---|---|---|---|
| D1 | H | Se ha apagado. Pero lo que sabemos sigue aquí. | Botones: «Probar con otra» / «Practicar una canción» / «Volver otro día» |

### 4 · Explícamelo

| Nº | Quién | Frase | Cuándo |
|---|---|---|---|
| E1 | H | Espera. ¿Cómo hemos sabido qué iba primero? | Tres respuestas |
| | | «Por una luz donde las dos ideas no coinciden» | Buena |
| E2 | H | Las tres primeras son iguales en las dos ideas. No nos lo dicen. | «Por las tres primeras luces» |
| E3 | H | Si fuera suerte, mañana no sabríamos abrirla. | «Ha sido suerte» |
| E4 | H | ¡Eso es! Lo has explicado tú, y ahora lo sé yo. | |

### 5 · La sala tranquila

Solo están el héroe y quien juega. Es la escena de Syn, que une a un humano con su Sylzei. Sigue las cuatro fases del Libro I.

| Nº | Fase | Quién | Frase | Qué pasa |
|---|---|---|---|---|
| F1 | | C | Adelante. Yo espero fuera. | Se abre la puerta |
| F2 | Resonancia | H | Siempre brillo un poco cuando descubrimos algo. Esta vez no se apaga. | El héroe late con luz |
| F3 | | H | No es por esta puerta. Es por todo lo que hemos aprendido. | Aparecen sus momentos reales: hasta cinco, sacados de lo que ha jugado («Encontraste el mensaje», «Preferiste mirar», «Me lo explicaste») |
| F4 | Armonización | H | Me gusta tenerte aquí. Apoya el dedo, sin prisa. | Los momentos giran hacia el héroe: Syl azul, Zei dorado. Botón de un toque al lado. Soltar no pierde nada |
| | Metamorfosis | | *Sin voz.* Texto: «Está descansando. No hay que hacer nada.» | Capullo de luz. Se puede pasar con un toque |
| F5 | Emergencia | H | ¿Sigues ahí? Yo sigo siendo yo. | Primero la silueta; después, la forma II |
| F6 | | Nova | ¡Y veo cosas que antes no veía! | |
| F6 | | Max | Y ahora tengo todavía más preguntas. | |
| F7 | | H | Entre tú y yo hay algo que ahora brilla más. Es Syn. | |

### 6 · Ojos nuevos

La habilidad se usa nada más salir, en la pantalla de piedra que ya conocen: la que decía que el mapa estaba completo.

| Nº | Quién | Frase | Cuándo |
|---|---|---|---|
| G1 | C | ¡Has crecido! ¿Qué se siente? | |
| G2 | Nova | Las mismas ganas de tocarlo todo. | |
| G2 | Max | Las mismas ganas de saber qué viene después. | |
| G3 | H | Toca la pantalla. Verás lo que veo yo. | Meta |
| G4 | Nova | ¡Hay un hilo de luz dentro! Llega hasta el Techdomo. | Tech-Scan: sigue la energía por dentro |
| G4 | Max | Es medio mapa. Si lo doblo como un espejo… ¡sale el Techdomo! | Pattern-Logic: ve dónde se dobla y dónde se repite |
| G5 | H | El Techdomo siempre estuvo ahí. Nos faltaba saber mirar. | En el mapa se va la niebla |

## Lo que hace falta y no existe

- Dibujo aprobado de Nova en la forma II. De Max existe `SYL-MAX-06`; de Nova, solo el dibujo pequeño de su lámina.
- Movimientos de los dos en la forma II: quieto, andar, hablar y celebrar.
- Fondo de la sala tranquila, y la puerta con sus doce luces, cerrada y abierta.
- Algo que hacer en el Techdomo desde el primer día. Abrirlo vacío estropearía el premio.

## Diferencia con los libros

En el Libro II nadie cambia de forma hasta después del capítulo 27, y en el Libro III la forma Aprendiz llega años después de las primeras aventuras. En el juego llega antes, porque crece al ritmo de quien juega. Los libros no se cambian.
