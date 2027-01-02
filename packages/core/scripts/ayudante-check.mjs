// Comprueba una tabla de «Explicar a otro» ejecutando los pasos, como hace el ayudante: literalmente lo que se le
// dice, sin suponer nada. Un paso que no se puede dar se para ahí, y se ve dónde.
//
// Cada paso es una orden corta con un verbo y una cosa. El mundo es pequeño: sitios, cosas y lo que se lleva en la
// mano. Nada de esto dibuja ni juega: comprueba la tabla. Se lanza con `node packages/core/scripts/ayudante-check.mjs`.

/**
 * Un mundo de partida: dónde está el ayudante, qué lleva en la mano y cómo están las cosas.
 * cosas: { id, sitio, abierta?, llave?, encendida? }
 */
export function mundo({ sitio, cosas, mano = [] }) {
  return {
    sitio,
    mano: [...mano],
    cosas: cosas.map((c) => ({ abierta: false, encendida: false, ...c })),
  };
}

const copia = (m) => ({ sitio: m.sitio, mano: [...m.mano], cosas: m.cosas.map((c) => ({ ...c })) });
const cosa = (m, id) => m.cosas.find((c) => c.id === id);
const enLaMano = (m, id) => m.mano.includes(id);

/**
 * Busca lo que dice la orden. Una cosa puede tener `nombre` distinto de su `id`: así se prueban las palabras con
 * dos sentidos (la llave de la puerta y la llave del grifo son dos cosas que se llaman «llave»). El ayudante hace
 * lo que se le dice: coge la que tiene a mano, y si no tiene ninguna, se para.
 */
function buscar(m, palabra, donde) {
  const iguales = m.cosas.filter((c) => (c.nombre ?? c.id) === palabra);
  if (iguales.length === 0) return { falla: `no hay ${palabra}` };
  if (donde === "mano") {
    const enMano = iguales.find((c) => enLaMano(m, c.id));
    return enMano ? { cosa: enMano } : { falla: `no lleva ${palabra} en la mano` };
  }
  const aqui = iguales.filter((c) => c.sitio === m.sitio && !enLaMano(m, c.id));
  if (aqui.length === 0) return { falla: `${palabra} no está donde está el ayudante` };
  // Si hay dos con el mismo nombre a mano, coge la primera: eso es lo que hace un ayudante literal.
  return { cosa: aqui[0] };
}

/** Da un paso. Devuelve { mundo } si se puede, o { falla } con lo que el ayudante no puede hacer. */
export function paso(m, orden) {
  const n = copia(m);
  switch (orden.op) {
    case "ir": {
      if (!n.cosas.length) return { falla: "no hay a dónde ir" };
      n.sitio = orden.a;
      return { mundo: n };
    }
    case "coger": {
      if (n.cosas.some((x) => (x.nombre ?? x.id) === orden.que && enLaMano(n, x.id))) return { falla: `ya lleva ${orden.que} en la mano` };
      const busca = buscar(n, orden.que, "sitio");
      if (busca.falla) return { falla: busca.falla };
      const c = busca.cosa;
      if (c.tras) {
        const puerta = cosa(n, c.tras);
        if (!puerta || !puerta.abierta) return { falla: `${orden.que} está detras de ${c.tras} y no esta abierta` };
      }
      n.mano.push(c.id);
      c.sitio = "mano";
      return { mundo: n };
    }
    case "dejar": {
      const busca = buscar(n, orden.que, "mano");
      if (busca.falla) return { falla: busca.falla };
      const c = busca.cosa;
      n.mano = n.mano.filter((x) => x !== c.id);
      c.sitio = n.sitio;
      return { mundo: n };
    }
    case "abrir": {
      const busca = buscar(n, orden.que, "sitio");
      if (busca.falla) return { falla: busca.falla };
      const c = busca.cosa;
      if (c.abierta) return { falla: `${orden.que} ya está abierta` };
      if (c.llave && !enLaMano(n, c.llave)) return { falla: `${orden.que} está cerrada con llave y no la lleva` };
      c.abierta = true;
      return { mundo: n };
    }
    case "encender": {
      const busca = buscar(n, orden.que, "sitio");
      if (busca.falla) return { falla: busca.falla };
      const c = busca.cosa;
      if (c.necesitaAbierta && !c.abierta) return { falla: `${orden.que} está cerrada` };
      if (c.tras) {
        const puerta = cosa(n, c.tras);
        if (!puerta || !puerta.abierta) return { falla: `${orden.que} está detras de ${c.tras} y no esta abierta` };
      }
      if (c.encendida) return { falla: `${orden.que} ya está encendida` };
      if (c.llave && !enLaMano(n, c.llave)) return { falla: `${orden.que} no se enciende sin ${c.llave}` };
      c.encendida = true;
      return { mundo: n };
    }
    case "cerrar": {
      const busca = buscar(n, orden.que, "sitio");
      if (busca.falla) return { falla: busca.falla };
      const c = busca.cosa;
      if (!c.abierta) return { falla: `${orden.que} ya está cerrada` };
      if (enLaMano(n, orden.que)) return { falla: `${orden.que} está en la mano` };
      c.abierta = false;
      return { mundo: n };
    }
    case "apagar": {
      const busca = buscar(n, orden.que, "sitio");
      if (busca.falla) return { falla: busca.falla };
      const c = busca.cosa;
      if (!c.encendida) return { falla: `${orden.que} ya está apagada` };
      c.encendida = false;
      return { mundo: n };
    }
    default:
      return { falla: `no entiende «${orden.op}»` };
  }
}

/** El ayudante hace los pasos en fila. Devuelve dónde se para, o el mundo final si llega al final. */
export function ejecutar(inicio, pasos) {
  let m = copia(inicio);
  for (let i = 0; i < pasos.length; i++) {
    const r = paso(m, pasos[i]);
    if (r.falla) return { para: i, falla: r.falla, mundo: m };
    m = r.mundo;
  }
  return { para: null, mundo: m };
}

/** ¿Se ha conseguido lo que se pedía? `meta` es una lista de condiciones sobre las cosas. */
export function conseguido(m, meta) {
  return meta.every((cond) => {
    if ("helperAt" in cond) return m.sitio === cond.helperAt;
    const c = cosa(m, cond.que);
    if (!c) return false;
    if ("abierta" in cond && c.abierta !== cond.abierta) return false;
    if ("encendida" in cond && c.encendida !== cond.encendida) return false;
    if ("sitio" in cond && c.sitio !== cond.sitio) return false;
    if ("enMano" in cond && m.mano.includes(cond.que) !== cond.enMano) return false;
    return true;
  });
}

/** Todos los órdenes de las cartas que llegan a la meta sin pararse. */
export function ordenesValidos(level) {
  const validos = [];
  const walk = (left, path) => {
    if (path.length > 0 && (level.pasosMax === undefined || path.length <= level.pasosMax)) {
      const r = ejecutar(level.inicio, path.map((c) => c.paso));
      if (r.para === null && conseguido(r.mundo, level.meta)) validos.push(path.map((c) => c.id));
    }
    if (path.length === level.cartas.length) {
      const r = ejecutar(level.inicio, path.map((c) => c.paso));
      if (r.para === null && conseguido(r.mundo, level.meta)) validos.push(path.map((c) => c.id));
      return;
    }
    for (let i = 0; i < left.length; i++) {
      walk([...left.slice(0, i), ...left.slice(i + 1)], [...path, left[i]]);
    }
  };
  walk(level.cartas, []);
  const vistos = new Set();
  return validos.filter((ids) => {
    const key = ids.join(',');
    if (vistos.has(key)) return false;
    vistos.add(key);
    return true;
  });
}

/** El nivel vale si hay un solo orden válido y es el de la tabla. */
export function checkLevel(level) {
  const validos = ordenesValidos(level);
  const largos = validos.filter((ids) => ids.length === Math.max(0, ...validos.map((v) => v.length)));
  const wanted = level.respuesta.join(",");
  return { level: level.level, ok: largos.length === 1 && largos[0].join(",") === wanted, validos, largos, wanted };
}

/**
 * Predecir: dónde se para el ayudante. Se da una tirada ya escrita y se ofrecen respuestas; solo una dice el
 * paso donde se para de verdad.
 */
export function checkPredict(level) {
  const r = ejecutar(level.inicio, level.pasos.map((c) => c.paso));
  const correcta = r.para;
  const aciertan = level.opciones.filter((o) => o.para === correcta).map((o) => o.id);
  return { level: level.level, ok: aciertan.length === 1 && aciertan[0] === level.respuesta, para: correcta, aciertan };
}

/** Comprueba la tabla entera. */
export function checkTable(levels, predicts = []) {
  const rows = [...levels.map(checkLevel), ...predicts.map(checkPredict)];
  const bad = rows.filter((row) => !row.ok);
  return { ok: bad.length === 0, total: rows.length, bad, rows };
}

/** Resumen al lanzarlo a pelo: el mundo de ejemplo, los verbos que entiende y donde se para. */
const esPrincipal = process.argv[1]?.endsWith("ayudante-check.mjs");

if (esPrincipal) {
  const ejemplo = mundo({
    sitio: "patio",
    cosas: [
      { id: "llave", sitio: "gancho" },
      { id: "puerta", sitio: "cobertizo", llave: "llave" },
      { id: "fusible", sitio: "cobertizo", tras: "puerta" },
      { id: "luz", sitio: "cobertizo", tras: "puerta", llave: "fusible" },
    ],
  });
  const orden = [
    { op: "ir", a: "gancho" },
    { op: "coger", que: "llave" },
    { op: "ir", a: "cobertizo" },
    { op: "abrir", que: "puerta" },
    { op: "coger", que: "fusible" },
    { op: "encender", que: "luz" },
  ];
  const bien = ejecutar(ejemplo, orden);
  const mal = ejecutar(ejemplo, [{ op: "abrir", que: "puerta" }, ...orden.slice(1)]);
  const meta = [{ que: "fusible", enMano: true }, { que: "luz", encendida: true }];
  const cartas = orden.map((paso, i) => ({ id: `paso-${i + 1}`, texto: `${paso.op} ${paso.que ?? paso.a}`, paso }));
  console.log(JSON.stringify({
    verbos: ["ir", "coger", "dejar", "abrir", "encender", "apagar"],
    ejemplo: "el patio",
    pasos: orden.length,
    llega: bien.para === null && conseguido(bien.mundo, meta),
    sePara: mal.para,
    falla: mal.falla,
    ordenesValidos: ordenesValidos({ cartas, inicio: ejemplo, meta }).length,
  }, null, 2));
}
