// Comprueba una tabla de «Ordenar las pruebas» con AC-186, historia por historia.
//
// Cada historia tiene sus propios rasgos y su propia causa (un vaso que se derrama, una vela que se acorta, huellas
// en la nieve, una planta que se riega, un hielo que se funde, un pastel que se reparte). Cada carta declara lo que
// se ve; entre dos cartas seguidas cambia una sola cosa, y la causa de esa historia decide si el cambio se puede
// dar. El programa prueba todos los órdenes y acepta el nivel solo si uno, y nada más que uno, no se contradice.
//
// Uso: node packages/core/scripts/ordenar-check.mjs

/** Un rasgo con sus valores, del primero al último (el orden es el que va de menos a más). */
export const rasgos = (valores) => valores;

/**
 * ¿Se contradicen dos cartas seguidas en esta historia? Devuelve el motivo, o null si encajan.
 * `historia.reglas` es una lista de funciones (antes, despues, cambio) => motivo | null.
 */
export function contradiction(historia, previous, next) {
  const a = previous.ve;
  const b = next.ve;
  const claves = Object.keys(historia.rasgos);
  const cambiadas = claves.filter((clave) => a[clave] !== b[clave]);
  if (cambiadas.length === 0) return "dos cartas enseñan lo mismo";
  if (cambiadas.length > 1) return "cambian dos cosas a la vez";
  for (const regla of historia.reglas) {
    const motivo = regla(a, b, cambiadas[0]);
    if (motivo) return motivo;
  }
  return null;
}

/** ¿El orden entero se sostiene? Devuelve el primer choque, o null. */
export function firstClash(historia, order) {
  for (let i = 1; i < order.length; i++) {
    const motivo = contradiction(historia, order[i - 1], order[i]);
    if (motivo) return { at: i, motivo };
  }
  return null;
}

/** Todos los órdenes de `cartas` que no se contradicen, de mayor a menor longitud. */
export function consistentOrders(historia, cartas) {
  const vistos = new Set();
  const validos = [];
  const walk = (izquierda, camino) => {
    if (camino.length > 0 && !firstClash(historia, camino)) {
      const clave = camino.map((c) => c.id).join(",");
      if (!vistos.has(clave)) {
        vistos.add(clave);
        validos.push(camino.map((c) => c.id));
      }
    }
    for (let i = 0; i < izquierda.length; i++) {
      walk([...izquierda.slice(0, i), ...izquierda.slice(i + 1)], [...camino, izquierda[i]]);
    }
  };
  walk(cartas, []);
  return validos.sort((a, b) => b.length - a.length || a.join(",").localeCompare(b.join(",")));
}

/** Comprueba un nivel de ordenar: { level, historia, cartas, respuesta }. */
export function checkLevel(level) {
  const ordenes = consistentOrders(level.historia, level.cartas);
  const largos = ordenes.filter((ids) => ids.length === (ordenes[0]?.length ?? 0));
  const querido = level.respuesta.join(",");
  return { level: level.level, ok: largos.length === 1 && largos[0].join(",") === querido, largos, querido, ordenes };
}

/**
 * Comprueba un nivel de predecir: { level, historia, cuerda, opciones, respuesta }. De las cuatro cartas que se
 * ofrecen solo una puede seguir, mirando la cuerda entera (una carta que repite un momento ya visto no vale).
 */
export function checkPredict(level) {
  const vistas = level.cuerda.map((c) => JSON.stringify(c.ve));
  const siguen = level.opciones.filter((carta) => {
    if (vistas.includes(JSON.stringify(carta.ve))) return false;
    return !contradiction(level.historia, level.cuerda[level.cuerda.length - 1], carta);
  });
  const ids = siguen.map((c) => c.id);
  return { level: level.level, ok: ids.length === 1 && ids[0] === level.respuesta, siguen: ids };
}

/** Comprueba la tabla entera. */
export function checkTable(niveles, predecir = []) {
  const filas = [...niveles.map(checkLevel), ...predecir.map(checkPredict)];
  const malas = filas.filter((fila) => !fila.ok);
  return { ok: malas.length === 0, total: filas.length, malas, filas };
}

const esPrincipal = process.argv[1]?.endsWith("ordenar-check.mjs");

if (esPrincipal) {
  // Resumen al lanzarlo a pelo: una historia de ejemplo y si se sostiene en un solo orden.
  const { HISTORIAS } = await import("./draft-order-ladder.mjs");
  const historia = HISTORIAS[0];
  const cartas = historia.cartas.slice(0, 4);
  const fila = checkLevel({ level: 0, historia, cartas, respuesta: cartas.map((c) => c.id) });
  console.log(JSON.stringify({
    historia: historia.nombre,
    rasgos: historia.rasgos,
    cartas: cartas.length,
    ordenes: fila.ordenes.length,
    unicoOrden: fila.largos,
    ok: fila.ok,
  }, null, 2));
}
