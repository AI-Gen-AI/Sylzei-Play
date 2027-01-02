# El duelo de los puentes: contrato para el motor

**Muestra aprobada por Presidencia el 30/12/2026** («ok por ahora», diez duelos ganados de diez): se entiende, engancha, y valen el escenario y las frases. Pide seguir en desarrollo con más niveles y mejores texturas. Tareas 3.6.5.03 (escena, Dirección) y 3.6.5.04 (motor y escalera, Desarrollo). La muestra es privada: aquí van solo las reglas, sin imágenes, modelos, voces ni animaciones.

## Qué hace el niño

1. Mira el cartel: qué tendrá que aguantar el puente.
2. El rival pone el suyo al instante y se da por satisfecho.
3. El niño coloca apoyos en cinco sitios, toca la campana y los dos puentes aguantan un carro vacío.
4. Elige **con qué ponerlos a prueba**. La misma prueba pasa por los dos.
5. Gana si el suyo cumple todo el cartel. Si el del rival también lo cumple, gana dándole la razón.

## Reglas

Sitios 1 a 5; las orillas son 0 y 6 y siempre sostienen. Apoyo `m` (madera) o `p` (piedra). Un hueco es la distancia entre dos apoyos vecinos, contando las orillas.

| Prueba | Aguanta si | Al fallar cae |
|---|---|---|
| Carro con 0, 1, 2 o 3 cristales | Ningún hueco pasa de 4, 4, 3 o 2 | El tramo de ese hueco |
| Barca, estrecha (2) o ancha (3) | Hay un hueco de esa anchura o más | Los apoyos del hueco mayor y sus tramos |
| Lluvia | No hay madera en 2, 3 ni 4 | Esas maderas y lo que sostenían |

**Pilar antiguo** (`fijo`): piedra que ya está en el río, igual para los dos. Sostiene, estorba, no se gasta de las piezas, no se quita y no cae. Tampoco sale en la lista de apoyos que caen.

**Qué apoyos caen:** con el carro y con el viento, ninguno: solo se van las tablas. Con la barca, los dos del hueco mayor, menos las orillas y el pilar antiguo. Con la lluvia, las maderas mojadas.

## Los diez primeros

`C2` es carro con dos, `B3` barca ancha, `L` lluvia. «Sobran» son pruebas que se ofrecen y el cartel no pide.

| Nivel | Pide | Sobran | Piezas | Fijo | Rival | El rival falla en |
|---|---|---|---|---|---|---|
| 1 | C2 | — | 2m | — | 2m | C2 |
| 2 | C3, B2 | — | 4m | — | 1m 2m 3m 4m 5m | B2 |
| 3 | C2, L | B2 | 2m 1p | — | 3m | L |
| 4 | C3, B2 | L | 3m | — | 2m 4m | nada |
| 5 | C2, B3 | L | 3m | — | 2m 4m | B3 |
| 6 | C2, B3, L | — | 2m 1p | — | 2m 5m | L |
| 7 | C2, B3, L | — | 2m | 4p | 2p | B3 |
| 8 | C3, B2, L | B3 | 2m 1p | 2p | 4m | L |
| 9 | C2, B3, L | C3 | 1m 1p | 5p | 2p | nada |
| 10 | C2, B3, L | C3 | 3m | 3p | 1m 5m | B3 |

## Los veinte siguientes

Desarrollo propone la tabla; Dirección la revisa antes de programar la pantalla.

**11 a 20 · Prever.** Antes de la campana, el niño señala qué tramo caerá con la prueba que se le enseña, o dice que no cae ninguno. Fallar la previsión no hace perder: se ve qué pasa y se sigue. Entra el **viento**: se lleva las tablas de un hueco de 3 o más si ninguno de sus dos lados es piedra u orilla.

Lo que se prevé es **un puente ya puesto**, no el del niño: si fuera el suyo y cumpliera el cartel, la respuesta sería casi siempre «no cae nada». La respuesta cambia de un nivel a otro: «no cae ninguno» acierta en tres de diez como mucho, y el viento decide al menos cuatro. La parte de construir también tiene que pedir algo: no gana el puente vacío, el carro sin cristales no va en el cartel (ya se prueba siempre) y colocar al azar gana como mucho la mitad de las veces del 11 al 14 y una de cada tres del 15 al 20.

**21 a 30 · Distinguir.** Dos puentes que aguantan casi lo mismo y una sola prueba para saber cuál cumple el cartel. Se elige la que los separa. Una prueba que pasan los dos, o en la que caen los dos, no dice nada, y el juego lo enseña sin regañar. Diez parejas distintas; el puente bueno está en cada lado cinco veces y nunca más de dos seguidas. Cada nivel dice qué pruebas se ofrecen, entre tres y cinco, y elegir siempre la misma acierta como mucho en cinco de diez.

## Lo que se comprueba (AC-203)

- `check(puente, prueba)` devuelve si aguanta y dónde falla. No conoce de quién es el puente: las reglas son las mismas para los dos.
- Los diez niveles de arriba dan exactamente ese fallo del rival. Todos tienen dos soluciones o más con las piezas que se dan, y el puente del rival aguanta siempre el carro vacío.
- El rival acierta en dos niveles de cada diez, nunca en el mismo sitio de cada tramo. Quien le da siempre la razón, o nunca, pierde.
- Se mide qué parte de las colocaciones al azar gana en cada nivel. Del 1 al 10: 50, 39, 11, 27, 42, 10, 18, 15, 19 y 20 %. Los niveles 1, 2, 4 y 5 son fáciles a propósito. Desde el 7 no pasa de una de cada cinco. El 02/01/2027 Dirección aceptó la propuesta de Desarrollo de pedir también lluvia en el 7 y el 10; en el 7 el pilar del rival pasa a ser de piedra para que falle solo en la barca.
- El tiempo no existe en el motor. Fallar no quita nada: el niño recupera su puente como estaba.
- **La partida se prueba seguida,** del primer nivel al último y con un fallo por nivel, no solo nivel a nivel. En cada paso, los apoyos que hay son los puestos más el fijo, ni uno más. En la muestra se escapó un fallo así: el pilar antiguo se quedaba en el nivel siguiente.

## Lo que tiene que cumplir la pantalla

- Cuando algo cede, se ve cómo cae y adónde va; nada desaparece de golpe.
- Ningún rótulo tapa al héroe, al cartel ni los puentes. Se mide en cinco tamaños.
- Con cinco pruebas, todas caben y miden 44 por 44 o más.
- El fijo se distingue de la piedra normal por color y forma, y el lector de pantalla dice que no se mueve.

## Fuera de este encargo

La escena, los personajes, las voces y las frases son de Dirección. Ningún texto nombra al rival. No se suben imágenes ni animaciones de la muestra.
