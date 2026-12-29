// Comprueba una tabla de «Ordenar las pruebas» con AC-186.
//
// Cada carta declara lo que se ve en ella: el hilo (atado, suelto o colgando), la rama (encendida o apagada)
// y quién está (abajo o arriba). El programa prueba todos los órdenes y acepta el nivel solo si uno, y nada
// más que uno, no se contradice. Una carta sobra porque contradice algo que se ve en las otras.
// En 21 a 30, de las cuatro cartas que se ofrecen para seguir, solo una puede seguir.
//
// Este script no dibuja ni juega: comprueba la tabla. Se lanza con `node packages/core/scripts/ordenar-check.mjs`.

/** Las reglas del mundo, iguales para todas las historias. */
export const REGLAS = {
  // ¿Puede cambiar solo quién está arriba, sin tocar el hilo ni la rama? Si no, subir y bajar van pegados a
  // un cambio del hilo (soltarlo pide estar arriba; atarlo, también).
  quienCambiaSolo: false,
};

/**
 * ¿Se contradicen dos cartas seguidas? Devuelve el motivo, o null si encajan.
 */
export function contradiction(previous, next, reglas = REGLAS) {
  const a = previous.sees;
  const b = next.sees;
  const changed = ["thread", "branch", "who"].filter((key) => a[key] !== b[key]);
  if (changed.length === 0) return "dos cartas enseñan lo mismo";
  if (changed.length > 1) return "cambian dos cosas a la vez";
  const key = changed[0];
  if (key === "who") {
    if (!reglas.quienCambiaSolo) return "solo cambia quién está, sin tocar el hilo";
    if (b.who === "above" && a.branch === "on" && a.thread !== "tied") return "sube con el hilo suelto";
    return null;
  }
  if (key === "thread") {
    if (b.thread === "tied" && (b.who !== "above" || a.thread !== "hanging")) return "ata el hilo sin estar arriba o sin verlo colgando";
    if (b.thread === "loose" && (b.who !== "above" || a.thread !== "tied")) return "suelta el hilo sin estar arriba o sin verlo atado";
    if (b.thread === "hanging" && a.thread !== "loose") return "el hilo cuelga sin haberse soltado";
    if (b.thread === "loose" && a.thread === "hanging") return "el hilo se suelta solo";
  }
  if (key === "branch") {
    if (b.branch === "on" && b.thread !== "tied") return "la rama se enciende con el hilo sin atar";
    if (b.branch === "off" && b.thread === "tied") return "la rama se apaga con el hilo atado";
  }
  return null;
}

/** ¿El orden entero se sostiene? Devuelve el primer choque, o null. */
export function firstClash(order, reglas = REGLAS) {
  for (let i = 1; i < order.length; i++) {
    const why = contradiction(order[i - 1], order[i], reglas);
    if (why) return { at: i, why };
  }
  return null;
}

/** Todos los órdenes de `cards` que no se contradicen, de mayor a menor longitud. */
export function consistentOrders(cards, reglas = REGLAS) {
  const found = [];
  const walk = (left, path) => {
    if (path.length > 0 && !firstClash(path, reglas)) found.push(path.map((card) => card.id));
    for (let i = 0; i < left.length; i++) {
      walk([...left.slice(0, i), ...left.slice(i + 1)], [...path, left[i]]);
    }
  };
  walk(cards, []);
  const seen = new Set();
  return found
    .filter((ids) => {
      const key = ids.join(",");
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => b.length - a.length || a.join(",").localeCompare(b.join(",")));
}

/**
 * Comprueba un nivel de ordenar: { level, cards, answer, opening? }. El nivel vale si el único orden que no se
 * contradice es el que da la tabla. Si sobra una carta, el orden bueno no la lleva y no puede haber otro.
 */
export function checkLevel(level, reglas = REGLAS) {
  // Si el nivel abre con una carta fija, solo cuentan los órdenes que empiezan por ella.
  const opening = level.opening;
  const orders = consistentOrders(level.cards, reglas).filter((ids) => !opening || ids[0] === opening);
  const longest = orders.filter((ids) => ids.length === orders[0]?.length).map((ids) => ids.join(","));
  const wanted = level.answer.join(",");
  const ok = longest.length === 1 && longest[0] === wanted;
  return { level: level.level, ok, longest, wanted, orders };
}

/**
 * Comprueba un nivel de predecir: { level, prefix, options, answer }. Solo una de las cartas ofrecidas puede
 * seguir al prefijo.
 */
export function checkPredict(level, reglas = REGLAS) {
  const fitting = level.options
    .filter((option) => !firstClash([...level.prefix, option], reglas))
    .map((option) => option.id);
  const ok = fitting.length === 1 && fitting[0] === level.answer;
  return { level: level.level, ok, fitting, answer: level.answer };
}

/** Comprueba la tabla entera y devuelve un resumen. */
export function checkTable(levels, predicts = [], reglas = REGLAS) {
  const rows = [...levels.map((level) => checkLevel(level, reglas)), ...predicts.map((level) => checkPredict(level, reglas))];
  const bad = rows.filter((row) => !row.ok);
  return { ok: bad.length === 0, total: rows.length, bad, rows };
}

/** Resumen al lanzarlo a pelo: las reglas, un cuento de ejemplo y si se sostiene en un solo orden. */
const esPrincipal = process.argv[1]?.endsWith("ordenar-check.mjs");

if (esPrincipal) {
  const S = (thread, branch, who) => ({ thread, branch, who });
  const carta = (id, thread, branch, who) => ({ id, text: id, sees: S(thread, branch, who) });
  const cuento = [
    carta("ata", "tied", "on", "above"),
    carta("suelta", "loose", "on", "above"),
    carta("cuelga", "hanging", "on", "above"),
    carta("apaga", "hanging", "off", "above"),
  ];
  const fila = checkLevel({ level: 0, cards: cuento, answer: cuento.map((c) => c.id), opening: "ata" });
  console.log(JSON.stringify({
    reglas: REGLAS,
    rasgos: { hilo: ["tied", "loose", "hanging"], rama: ["on", "off"], quien: ["above", "below"] },
    ejemplo: "el cuento de la rama",
    cartas: cuento.length,
    ordenes: fila.orders.length,
    unicoOrden: fila.longest,
    ok: fila.ok,
  }, null, 2));
}
