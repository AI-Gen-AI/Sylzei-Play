# El universo entero · guía y encargo de los frentes nuevos

Dirección, 26/12/2026. Presidencia pide abrir varios frentes y pensar en todo el universo. Esta guía dice hacia dónde va el juego y qué puede construirse ya. El trabajo de la primera aventura sigue en [encargo-desarrollo.md](encargo-desarrollo.md).

**La idea:** no se programan dieciséis zonas una a una. Se construye **una fábrica de zonas** y una colección de **retos reutilizables**. Después, cada zona nueva es una historia, unos dibujos y unas voces, sin pantallas nuevas.

**Lo que no cambia:** la Torre es la que se termina con calidad final y se prueba con niños antes que ninguna. Las demás avanzan **en gris**: se juegan enteras con cajas y texto, y sirven para descubrir pronto qué divierte. Ninguna zona gris se enseña fuera de la prueba privada.

> El repositorio es público. Aquí no se escribe ningún secreto de los libros: solo lugares y juegos. Si una tarea necesita saber más de la historia, se pregunta en #22 sin contarla.

## La historia del juego

**Decidido por Presidencia el 28/12/2026, para esta fase:**

- El juego cuenta **historias paralelas**, como episodios aparte de los libros. Mismo mundo y mismos temas.
- Las referencias al pasado, al presente y al futuro son las mismas que en los libros. Una historia del juego no las contradice ni las cambia.
- Las zonas, su descubrimiento, la evolución y los demás personajes siguen lo ya definido. No se inventan otros.
- Cada episodio se entiende sin haber visto la serie ni leído los libros, y no cuenta sus sorpresas.
- La Torre y los Jardines se quedan como están: ya están aprobados y grabados.

## Las zonas

**Primera etapa: descubrir y comprobar.** Mismos lugares y temas que la temporada 1, con historias propias del juego.

| N.º | Zona | Lo que se vive | Lo que se aprende | Reto |
|---|---|---|---|---|
| 1 | Biblioteca y su árbol pequeño | Llevar un cristal en un carrito | Dar órdenes en orden y encontrar el paso que falla | Órdenes y caminos |
| 2 | Techdomo | Una máquina que se equivoca con seguridad | Elegir ejemplos que enseñen lo que importa | Enseñar a la máquina |
| 3 | Torre Logizei | Un patrón con dos explicaciones | Buscar el dato que las separa | Canciones de piedras |
| 4 | Jardines Naturzei | Una planta que se inclina | Cambiar una sola cosa cada vez | Experimento justo |
| 5 | Gran Árbol, la rama apagada | Dos mensajes que no cuentan lo mismo | Ordenar pruebas y ver qué falta | Ordenar las pruebas |
| 6 | Cámaras de Resonancia | Explicar algo a quien no estuvo | Contar los pasos que se dan por sabidos | Explicar a otro |
| 7 | Techdomo, segunda visita | Respuestas para todo, al instante | Saber cuándo una respuesta sirve | Comprobar la respuesta |
| 8 | Gran Árbol, todas las ramas | Repartirse el trabajo | Elegir la herramienta adecuada | Mezcla de los siete |

**Segunda etapa: conectar y cuidar.**

| N.º | Zona | Lo que se aprende | Reto |
|---|---|---|---|
| 9 | Bosques de Conexión | Qué pasa en una red si falta un hilo | Redes y conexiones |
| 10 | Cañones y su puente | Dos personas ven cosas distintas y las dos aciertan | Dos puntos de vista |
| 11 | Llanuras de la Práctica | Practicar cambia lo que sabes hacer | Reflejos y simetría |
| 12 | Montañas | Medir, comparar y equilibrar | Medir y equilibrar |
| 13 | Mar de las Ideas | Unir dos ideas en una nueva | Por diseñar |
| 14 | Refugios Ancestrales | De dónde sale lo que sabemos | Ordenar las pruebas |
| 15 | Abismo del Olvido | Qué merece guardarse y cómo | Por diseñar |
| 16 | Islas Emergentes | Crear un reto para otra persona | Taller del niño |

El orden, los títulos y las historias son una **propuesta pendiente de Presidencia**. Construir los retos y la fábrica no depende de esa decisión.

## Quién hace qué

| Dirección | Desarrollo |
|---|---|
| Historias, frases, voces y arte | Fábrica de zonas y pantallas |
| Qué se aprende y con qué dificultad | Motor de cada familia de retos, con generador y solucionador |
| La primera versión del reto más difícil de cada etapa | Taller, jugador automático y medidas |
| Revisar cada entrega y jugarla | Zonas en gris a partir de los guiones |

---

# Frentes nuevos

Se suman a los cuatro carriles de la primera aventura. Permiso nuevo: Desarrollo **puede añadir archivos** en `packages/content-schemas` y `packages/core/src`, sin cambiar los que ya existen.

**Si falta capacidad, este orden manda:** carriles 2 y 3 (la aventura) → carriles 1 y 4 → frente 5 → 6 → 7 → 8.

## Frente 5 · Fábrica de zonas

Archivos: `packages/content-schemas/src/zone.schema.ts`, `apps/web/src/zones/`.

### 3.6.1.01 Una zona es un archivo de datos
- `ZonePack`: escenas por capas, suelo que se pisa, sitios, reparto, historia (`Story`), retos que usa, voces y lo que abre al terminar.
- Un registro carga cada zona por separado: abrir una no descarga otra.
- Una zona mal escrita se rechaza diciendo qué falla y dónde.
- **AC-151:** la Torre pasa a ser un `ZonePack` y se juega igual, con sus pruebas sin tocar. Añadir una zona de ejemplo no cambia ninguna pantalla.
- **AC-164:** una zona se rechaza, con el sitio exacto, si un `stand` queda fuera del suelo o si no hay camino a él desde los demás sitios de la misma escena. Se avisa, sin rechazar, de las frases sin grabación, las grabaciones que nadie dice y una actividad `SONGS` sin retos: así una zona en gris se puede jugar y se sabe qué le falta.

### 3.6.1.02 Zona en gris
- Sin arte, cada escena se dibuja con cajas y nombres; sin voz, con texto; sin reto, con un sustituto que se resuelve en un toque y **nunca da puntos**.
- **AC-152:** un guion nuevo se juega de principio a fin con los dos héroes el mismo día en que se escribe.

### 3.6.1.03 Viajar y guardar varias zonas
- Cada zona recuerda por dónde ibas. Se puede dejar una a medias y entrar en otra. Los puntos son comunes.
- **AC-153:** con tres zonas a medias, cerrar y volver recupera las tres. Una zona retirada no rompe la partida.

### 3.6.1.04 El mapa crece
- Los sitios del mapa salen del registro. Estados: por descubrir, se intuye, abierta, terminada. Nunca un candado.
- **AC-154:** con dieciséis zonas se lee a 390 px y se recorre con teclado.

### 3.6.1.05 Biblioteca en gris
- Primera zona hecha con la fábrica, con el guion que entrega Dirección (2.6.1.02) y el reto de órdenes. Los tableros ya están: [biblioteca.md](biblioteca.md).
- **AC-155:** se termina con los dos héroes sin escribir código propio de la zona, salvo el dibujo del reto.

## Frente 6 · Familias de retos

Archivos: `packages/core/src/challenges/{familia}/`. Primero sin pantalla; después, una pantalla por familia en `apps/web/src/challenges/{familia}/`.

### 3.6.2.01 El contrato común
```ts
export interface ChallengeFamily<Case, State, Action> {
  id: string;
  parseCase(raw: unknown): Case;                       // rechaza lo que no se puede resolver
  generate(seed: number, level: number): Case;         // misma semilla, mismo caso
  start(c: Case): State;
  step(c: Case, s: State, a: Action): { state: State; effects: readonly string[] };
  solve(c: Case): readonly Action[];                   // una solución completa
  hint(c: Case, s: State): { level: 1 | 2; target: string } | null;
}
```
La pantalla no decide nada. El motor no contiene frases. Una batería común se pasa a todas las familias:

1. **Se puede resolver:** 10.000 casos generados por nivel, todos con solución encontrada por `solve`.
2. **Justo:** si hay varias soluciones, se aceptan todas.
3. **Sin atajos:** tocar al azar no basta. Un jugador aleatorio acierta a la primera menos del 20 % desde el nivel 3.
4. **Nunca sin salida:** desde cualquier estado alcanzable se puede terminar o deshacer.
5. **La ayuda ayuda:** la primera pista señala dónde mirar; la segunda, qué tocar. Ninguna termina el reto sola.
6. **Sin prisa:** el tiempo no influye en nada.

- **AC-156:** la batería falla con una familia de mentira que incumple cada punto, y pasa con las canciones de la Torre envueltas en este contrato, sin cambiar su motor.

### Las familias

Cada una se entiende **con un solo gesto** y sin leer. **El error tiene que enseñar:** el niño ve qué ha pasado, no solo que está mal. Los niveles siguen la [escalera común](niveles.md): el 1 lo hace un niño de 6 años; los últimos hacen pensar a un adulto. Diez bastan para la primera entrega de cada familia.

| Tarea | Familia | El gesto | El error se ve así | Cómo sube |
|---|---|---|---|---|
| 3.6.2.02 | Órdenes y caminos | Poner flechas en fila y soltar el carrito | El carrito hace justo lo que le has dicho y se para en el paso que falla | Más giros, repetir, órdenes con nombre, dos carritos |
| 3.6.2.03 | Experimento justo | Mover palancas de dos macetas y dejar pasar los días | Si cambian dos cosas, crecen distinto y no se sabe por cuál | Más condiciones, medidas con ruido, conclusión que elegir |
| 3.6.2.04 | Ordenar las pruebas | Colocar imágenes en una cuerda y ampliar el encuadre | La historia se reproduce en ese orden y algo no encaja | Imágenes recortadas, pruebas que sobran, hueco que descubrir |
| 3.6.2.05 | Explicar a otro | Elegir y ordenar los pasos para un ayudante | El ayudante hace literalmente lo que has dicho | Ayudantes que saben cosas distintas, pasos ocultos |
| 3.6.2.06 | Redes y conexiones | Tender un hilo de árbol a árbol | La luz viaja y se ve hasta dónde llega | Menos hilos, uno que se rompe, dos caminos |
| 3.6.2.07 | Dos puntos de vista | Girar una figura hasta que cada uno vea su silueta | Se ve la sombra que recibe cada lado | Más piezas, una vista que falta |
| 3.6.2.08 | Medir y equilibrar | Poner pesos en una balanza | La balanza se inclina lo que toca | Pesos desconocidos, menos pesadas, dos balanzas |
| 3.6.2.09 | Comprobar la respuesta | Probar una respuesta en un sitio nuevo | Funciona aquí y falla allí, a la vista | Respuestas casi buenas, elegir la prueba que decide |

Orden: 3.6.2.01 → 02 → 04 → 03 → 05 → 06 → 08 → 07 → 09. Los niveles y la dificultad son una hipótesis: Dirección los ajusta y los niños deciden.

- **AC-157, para cada familia:** pasa la batería común, sus diez niveles se ordenan de menos a más pasos y decisiones, y un caso de cada nivel queda dibujado en el PR para revisarlo de un vistazo.

## Frente 7 · Taller y comprobación a lo grande

Archivos: `apps/web/tools/`, `apps/web/tests/`. Nada de esto entra en la versión que juegan los niños.

### 3.6.3.01 Taller de zonas
- Página solo local para Dirección: arrastrar sitios, dibujar el suelo que se pisa, ordenar capas, escuchar cada frase y jugar desde cualquier momento. Exporta el archivo de la zona.
- **AC-158:** mover un sitio de la Torre en el taller y exportar cambia solo ese dato.

### 3.6.4.01 Jugador automático
- Un programa que juega cada aventura por la pantalla, con los dos héroes: perfecto, con fallos, pidiendo ayuda, saliendo a medias y tocando sin parar.
- Entrega una hoja con una captura por momento, a los cuatro tamaños.
- **AC-159:** una zona sin salida puesta a propósito se detecta y se dice en qué momento.

### 3.6.4.02 Guardado a prueba de golpes
- Cortar en cada escritura, disco lleno, dos pestañas, reloj que retrocede, copia antigua y copia estropeada.
- **AC-160:** en mil partidas al azar con cortes nunca se pierde un punto ya enseñado ni se da dos veces.

### 3.6.4.03 Comparar pantallas
- Captura de cada momento contra la última aprobada, con diferencia a la vista. Sin servicios externos.
- **AC-161:** cambiar un color a propósito marca solo las pantallas afectadas.

## Frente 8 · Un mundo vivo

### 3.6.5.01 Mis Sylzei, de cien a mil
- Formato por Sylzei: familia (19), dónde aparece, qué le gusta, cómo se conoce y si su dibujo está aprobado. Ninguno se inventa: los que faltan son datos vacíos.
- **AC-162:** con mil fichas de prueba, el álbum se desplaza sin tirones y ocupa lo mismo en memoria que con cien.

### 3.6.6.01 Ambiente
- Capa de ambiente por zona: luz según la hora local, partículas, sonido de fondo que baja cuando alguien habla y pasos según el suelo. Con «menos movimiento» se queda quieto.
- Los sonidos se fabrican o son libres, con su licencia apuntada. Presidencia los escucha antes de usarse.
- **AC-163:** el ambiente no baja la fluidez más de un 10 % ni tapa ninguna voz.

---

## Reglas de los frentes nuevos

- Hasta cuatro PR sin revisar por frente. Al llegar ahí, cambia de frente.
- Lo de la primera aventura pasa delante cuando compiten por la misma persona o el mismo archivo.
- Prueba que falla, código, prueba que pasa. Una familia de retos puede ir en dos PR: motor y pantalla.
- Una duda no para: elige lo más fácil de deshacer, anótalo y sigue.
- 0 EUR, sin datos de niños, sin arte, voz ni historia inventados.
