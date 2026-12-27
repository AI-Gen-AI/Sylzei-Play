# Biblioteca · tableros del reto «Órdenes y caminos»

Dirección, 26/12/2026. Adelanto de 2.6.1.02 para que Desarrollo pueda hacer 3.6.2.02 con casos fijos. **Los diálogos no están escritos:** esperan a que Presidencia decida si el juego cuenta la misma historia que la serie. Los tableros no dependen de eso.

## Reglas
- El niño pone órdenes en fila y suelta el carrito. Tres órdenes: **F** avanzar una casilla, **L** girar a la izquierda, **R** girar a la derecha. Girar no mueve de sitio.
- El carrito hace justo lo que se le ha dicho. Si la orden siguiente lo lleva contra una caja o fuera del suelo, se para antes, sin golpe. Esa orden queda iluminada en la fila.
- Llegar es terminar en el destino. Si pasa por él y sigue, no ha llegado.
- Vale cualquier fila que llegue, no solo la más corta. No se premia la rapidez ni usar menos órdenes.
- Se cambia una orden sin borrar las demás. Volver a probar es gratis.
- La flecha de salida se ve siempre: mirar hacia dónde empieza es parte del reto.

## Los seis tableros
`.` suelo · `#` caja · `*` destino · `N E S W` salida y hacia dónde mira. La primera fila es la del fondo.

| N.º | Tablero | Qué se descubre | Solución más corta |
|---|---|---|---|
| 1, ejemplo | `E..*` | Cada orden es un paso | FFF |
| 2 | `...*` / `E.#.` | El camino recto no sirve | FLFRFF o LFRFFF |
| 3, arreglar | `..*` / `.#.` / `E..` con FFRFF puesto | Se para en la 4.ª, pero la que falla es la 3.ª | FFLFF |
| 4 | `...*` / `S.#.` | Mismo sitio, otra salida: cambia todo | LFLFRFF, LLFRFFF o RRFRFFF |
| 5, arreglar | `....*` / `E.#..` con FLFLFFF puesto | Se para en la 6.ª, pero la que falla es la 4.ª | FLFRFFF |
| 6, final | `E.#*` / `#...` / `....` | Juntar todo | FRFLFFLF |

En los dos de arreglar hay **una sola orden** que, cambiada, lo resuelve. Las soluciones están comprobadas con un buscador que recorre todos los estados. Desarrollo las repite en su batería.

## Ayuda
1. Señala la primera orden donde el camino se separa de uno que llega. No dice cuál poner.
2. Enseña hacia dónde mira el carrito justo antes de esa orden.

## Pieza nueva de la historia
Las historias necesitan poder abrir cualquier familia. **Ratificada por Dirección el 27/12/2026** para 3.6.1.02:

```ts
z.strictObject({ ...base, kind: z.literal("CHALLENGE"), goal,
  familyId: referenceId, caseId: referenceId,      // los mismos de `challenges` en la zona
  firstMiss: LineSchema, hints: z.array(LineSchema).min(1).max(2),
  done: z.array(LineSchema).default([]), award: AwardSchema, next: BeatId })
```

Con ella, los momentos propios de las canciones (`IDEAS`, `BUILD`) siguen igual.

- Los seis tableros se llaman `biblioteca.1` a `biblioteca.6`, en el orden de `ROUTES`. Un nombre publicado no cambia ni se reutiliza.
- La historia usa casos fijos. Los niveles 7 a 30 se juegan fuera de ella y no necesitan nombre.
- **AC-182:** una zona con un momento `CHALLENGE` se rechaza, con el sitio exacto, si su caso no está en `challenges`, si la familia no existe o si la familia no lo conoce. Los méritos se dan una sola vez y solo cuando el motor de la familia dice que está resuelto. En la zona en gris, el sustituto no da ninguno.
