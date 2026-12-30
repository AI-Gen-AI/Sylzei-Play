import { checkGenerationInput, type ChallengeFamily } from "../challenge-family.js";

export const ROUTE_ORDERS = ["F", "L", "R"] as const;
const headings = ["N", "E", "S", "W"] as const;
const vectors = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
export type RouteOrder = (typeof ROUTE_ORDERS)[number];
export type RouteHeading = (typeof headings)[number];
export type RoutePoint = Readonly<{ x: number; y: number }>;
export type RoutePosition = RoutePoint & Readonly<{ heading: RouteHeading }>;
export type RouteMode = "build" | "repair" | "predict";
/** `expect` es la casilla donde se para el carrito en los niveles de predecir (tabla aprobada, 28/12). */
export type RouteCase = Readonly<{ level: number; mode: RouteMode; rows: readonly string[]; initial: readonly RouteOrder[]; start: RoutePosition; goal: RoutePoint; expect?: RoutePoint }>;
export type RouteTrace = Readonly<{ position: RoutePosition; path: readonly RoutePosition[] }> & (
  Readonly<{ kind: "arrived" | "unfinished" }> | Readonly<{ kind: "blocked"; blockedAt: number; obstacle: "box" | "edge" }>
);
export type RouteState = Readonly<{ program: readonly RouteOrder[]; flag: RoutePoint | null; result: RouteTrace | null; help: 0 | 1 | 2 }>;
export type RouteAction = { kind: "append"; order: RouteOrder } | { kind: "replace"; index: number; order: RouteOrder }
  | { kind: "remove"; index: number } | { kind: "flag"; point: RoutePoint } | { kind: "run" | "hint" };

const isOrder = (value: unknown): value is RouteOrder => ROUTE_ORDERS.some(order => order === value);
const atGoal = (c: RouteCase, p: RoutePoint) => p.x === c.goal.x && p.y === c.goal.y;
const samePoint = (a: RoutePoint | null, b: RoutePoint | null) => !!a && !!b && a.x === b.x && a.y === b.y;
const floor = (c: RouteCase, p: RoutePoint) => Number.isInteger(p.x) && Number.isInteger(p.y)
  && p.y >= 0 && p.y < c.rows.length && p.x >= 0 && p.x < c.rows[p.y]!.length && c.rows[p.y]![p.x] !== "#";

function move(c: RouteCase, p: RoutePosition, order: RouteOrder): RoutePosition | "box" | "edge" {
  const h = headings.indexOf(p.heading);
  if (order !== "F") return { ...p, heading: headings[(h + (order === "L" ? 3 : 1)) % 4]! };
  const [dx, dy] = vectors[h]!;
  const x = p.x + dx, y = p.y + dy, cell = c.rows[y]?.[x];
  return cell === undefined ? "edge" : cell === "#" ? "box" : { x, y, heading: p.heading };
}

export function traceRoute(c: RouteCase, program: readonly RouteOrder[]): RouteTrace {
  let position = c.start;
  const path = [position];
  for (const [index, order] of program.entries()) {
    const next = move(c, position, order);
    if (typeof next === "string") return { kind: "blocked", position, path, blockedAt: index, obstacle: next };
    position = next;
    path.push(position);
  }
  return { kind: atGoal(c, position) ? "arrived" : "unfinished", position, path };
}

/** Gana construir y reparar al llegar a la meta; en predecir, cuando la bandera está donde el carrito se para. */
export function won(c: RouteCase, state: RouteState): boolean {
  if (c.mode === "predict") return !!state.result && samePoint(state.flag, state.result.position);
  return state.result?.kind === "arrived";
}

function shortest(c: RouteCase, from = c.start): readonly RouteOrder[] | null {
  const queue: { position: RoutePosition; program: RouteOrder[] }[] = [{ position: from, program: [] }];
  const seen = new Set<string>();
  for (let i = 0; i < queue.length; i++) {
    const { position, program } = queue[i]!;
    const key = `${position.x},${position.y},${position.heading}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (atGoal(c, position)) return program;
    for (const order of ROUTE_ORDERS) {
      const next = move(c, position, order);
      if (typeof next !== "string") queue.push({ position: next, program: [...program, order] });
    }
  }
  return null;
}

function parseCase(raw: unknown): RouteCase {
  if (!raw || typeof raw !== "object") throw new TypeError("routes.case");
  const { level, rows, initial, mode, expect } = raw as Record<string, unknown>;
  const routeMode: RouteMode = mode === undefined ? "build" : mode as RouteMode;
  if (routeMode !== "build" && routeMode !== "repair" && routeMode !== "predict") throw new TypeError("routes.mode");
  if (typeof level !== "number" || !Number.isSafeInteger(level) || level < 1 || level > 100 || !Array.isArray(rows)
    || rows.length === 0 || !rows.every(r => typeof r === "string" && /^[.#*NESW]+$/.test(r) && r.length === rows[0].length)
    || !Array.isArray(initial) || !initial.every(isOrder)) throw new TypeError("routes.board");
  const starts: RoutePosition[] = [], goals: RoutePoint[] = [];
  (rows as string[]).forEach((row, y) => [...row].forEach((cell, x) => {
    const heading = headings.find(h => h === cell);
    if (heading) starts.push({ x, y, heading });
    if (cell === "*") goals.push({ x, y });
  }));
  if (starts.length !== 1 || goals.length !== 1) throw new TypeError("routes.markers");
  const c: RouteCase = { level, mode: routeMode, rows: rows.slice(), initial: initial.slice(), start: starts[0]!, goal: goals[0]!, ...(expect === undefined ? {} : { expect: expect as RoutePoint }) };
  if (c.expect !== undefined) {
    if (routeMode !== "predict" || !floor(c, c.expect)) throw new TypeError("routes.expect");
  } else if (routeMode === "predict") throw new TypeError("routes.expect");
  if (shortest(c) === null) throw new RangeError("routes.unreachable");
  return c;
}

/**
 * Los 30 niveles de la tabla aprobada (docs/specs/v0.7/familias/ordenes-y-caminos.md, 28/12):
 * construir, reparar y predecir. Las seis primeras son los tableros de Biblioteca y no cambian.
 * `expect` es la casilla de parada que la tabla fija para cada nivel de predecir.
 */
type TableRow = readonly [mode: RouteMode, rows: readonly string[], program: string, expect?: [number, number]];
const TABLE: readonly TableRow[] = [
  ["build", ["E..*"], "FFF"],
  ["build", ["...*", "E.#."], "FLFRFF"],
  ["repair", ["..*", ".#.", "E.."], "FFRFF"],
  ["build", ["...*", "S.#."], "LFLFRFF"],
  ["repair", ["....*", "E.#.."], "FLFLFFF"],
  ["build", ["E.#*", "#...", "...."], "FRFLFFLF"],
  ["build", ["E.#...", "..#..#", ".....*"], "FRFFLFFFF"],
  ["build", ["E....#", "..##..", ".....*"], "FFFFRFFLF"],
  ["repair", ["E.#...", ".#....", ".....*"], "RLFLFFFFF"],
  ["build", ["E.#...", "..#...", "...#..", ".....*"], "FRFFFLFFFF"],
  ["build", ["S...", "...#", "...*"], "FFLFFF"],
  ["build", ["W...", "....", "..*."], "LFFLFF"],
  ["build", ["E....", "###..", "....*"], "FFFFRFF"],
  ["build", ["N....", ".....", "...*."], "RFFFRFF"],
  ["repair", ["E....", ".#...", "....*"], "FFFFRLFF"],
  ["build", ["E.....", ".##...", "..#...", ".....*"], "FFFFFRFFF"],
  ["build", ["E.....", "..####", ".....*"], "FRFFLFFFF"],
  ["build", ["E......", "..####.", ".....*."], "FRFFLFFFF"],
  ["repair", ["E.#...", "..#...", ".....*"], "FLRFFLFFFF"],
  ["repair", ["W.....", "..#...", ".....*"], "LFFRLFFFFF"],
  ["predict", ["E.*"], "FF", [2, 0]],
  ["predict", ["E.#.", "....", "..*."], "FF", [1, 0]],
  ["predict", ["S....", ".....", "..*.."], "RF", [0, 0]],
  ["predict", ["E.....", "......", "..*..."], "FFRF", [2, 1]],
  ["predict", ["E....", ".....", "..*.."], "FFRFF", [2, 2]],
  ["predict", ["E.....", "....*.", "......"], "FFFFRFF", [4, 2]],
  ["predict", ["E.....", "..##..", "....*."], "RFFFFRFF", [0, 2]],
  ["predict", ["N...", "....", "..*."], "RFFFLFF", [3, 0]],
  ["predict", ["E...#", "..##.", "...*."], "FRFFLFF", [3, 2]],
  ["predict", ["W.....", "...#..", "...*.."], "LFFLFFFF", [4, 2]],
];

export const ROUTES: readonly RouteCase[] = TABLE.map(([mode, rows, program, expect], index) => parseCase({
  level: index + 1, mode, rows, initial: mode === "build" ? [] : [...program],
  ...(expect ? { expect: { x: expect[0], y: expect[1] } } : {}),
}));

/**
 * Decisión 4 (29/12): en predecir, tres casos por nivel con respuestas distintas. El primero es el de la
 * tabla aprobada; los otros dos son la misma fila con otro final, buscados en un orden fijo, y cada uno
 * se para en una casilla distinta. Al fallar, la pantalla pide el siguiente caso.
 */
const PREDICT_VARIANTS = new Map<number, readonly RouteCase[]>();
export function predictVariants(base: RouteCase): readonly RouteCase[] {
  const cached = PREDICT_VARIANTS.get(base.level);
  if (cached) return cached;
  // Dos niveles seguidos no comparten respuesta (revisión del 28/12): las paradas del nivel anterior no
  // valen aquí. Si el caso aprobado pisa una de ellas, se cambia su fila por otra del mismo tablero.
  const previous = ROUTES.find((c) => c.level === base.level - 1 && c.mode === "predict");
  // La respuesta del nivel anterior no se repite aquí (revisión del 28/12). Se mira el caso aprobado del
  // nivel anterior, que es su respuesta; los casos extra solo evitan esa casilla.
  const forbidden = previous ? [`${previous.expect!.x},${previous.expect!.y}`] : [];
  const stops = [`${base.expect!.x},${base.expect!.y}`];
  const cases: RouteCase[] = [base];
  const start = base.initial.join("");
  const suffixes = ["F", "FF", "FFF", "RFF", "LFF", "FRF", "FLF", "FRFF", "FLFF", "FFR", "FFL", "FRFFL", "FLFFR"];
  const prefixes = ["R", "L", "F", "RF", "LF", "FR", "FL", "FF", "RFF", "LFF"];
  const candidates = [
    ...suffixes.map((suffix) => `${start}${suffix}`),
    ...prefixes.map((prefix) => `${prefix}${start}`),
    ...prefixes.flatMap((prefix) => suffixes.slice(0, 6).map((suffix) => `${prefix}${start}${suffix}`)),
  ];
  for (const candidate of candidates) {
    const program = [...candidate] as RouteOrder[];
    const stop = traceRoute(base, program).position;
    const key = `${stop.x},${stop.y}`;
    if (stops.includes(key) || forbidden.includes(key)) continue;
    stops.push(key);
    cases.push({ ...base, initial: program, expect: { x: stop.x, y: stop.y } });
    if (cases.length === 3) break;
  }
  if (cases.length < 3) throw new Error(`routes.predict-variants:${base.level}`);
  PREDICT_VARIANTS.set(base.level, cases);
  return cases;
}

/**
 * ¿Se puede seguir desde esta fila y llegar? La batería lo usa para recorrer todas las filas de hasta dos
 * órdenes más que la solución corta sin pasarse del tope de estados (decisión 3 del 29/12).
 */
export function canStillArrive(c: RouteCase, program: readonly RouteOrder[], budget = Infinity): boolean {
  const trace = traceRoute(c, program);
  if (trace.kind === "blocked") return false;
  const rest = shortest(c, trace.position);
  return rest !== null && program.length + rest.length <= budget;
}

function nextHint(c: RouteCase, state: RouteState): number {
  const { program } = state, trace = traceRoute(c, program);
  // A repair can become impossible earlier than the moment when the car hits a box or an edge.
  for (const [index, order] of program.entries()) {
    if (trace.kind === "blocked" && index > trace.blockedAt) break;
    if (ROUTE_ORDERS.some(candidate => candidate !== order && traceRoute(c, program.map((o, i) => index === i ? candidate : o)).kind === "arrived")) return index;
  }
  return trace.kind === "blocked" ? trace.blockedAt : program.length;
}

/**
 * El primer sitio donde la fila se aparta del camino corto, y qué orden va ahí. Si la fila lleva órdenes de
 * más al final, lo que sobra es una orden y hay que quitarla.
 */
function nextStep(c: RouteCase, state: RouteState): { index: number; order?: RouteOrder; quitar?: boolean } {
  const solution = shortest(c)!;
  const { program } = state;
  for (let index = 0; index < program.length; index++) {
    if (index >= solution.length) return { index, quitar: true };
    if (program[index] !== solution[index]) return { index, order: solution[index]! };
  }
  return { index: program.length, order: solution[program.length]! };
}

export const routeFamily: ChallengeFamily<RouteCase, RouteState, RouteAction> = {
  id: "routes",
  levels: ROUTES.length,
  parseCase,
  generate(seed, level) {
    checkGenerationInput(seed, level, ROUTES.length);
    const base = ROUTES[level - 1]!;
    if (base.mode !== "predict") return base;
    const variants = predictVariants(base);
    return variants[seed % variants.length]!;
  },
  start: c => ({ program: c.initial.slice(), flag: null, result: null, help: 0 }),
  step(c, state, action) {
    const same = { state, effects: [] };
    switch (action.kind) {
      case "run": {
        if (state.program.length === 0) return same;
        const result = traceRoute(c, state.program);
        const next = { ...state, result };
        return { state: next, effects: won(c, next) && !won(c, state) ? ["completed"] : [] };
      }
      case "flag": {
        // La bandera se mueve hasta soltar el carrito; después queda donde estaba.
        if (c.mode !== "predict" || state.result !== null || !floor(c, action.point)) return same;
        return { state: { ...state, flag: { x: action.point.x, y: action.point.y } }, effects: [] };
      }
      case "hint":
        return won(c, state) || state.help === 2 ? same : { state: { ...state, help: state.help === 0 ? 1 : 2 }, effects: [] };
      case "append": case "replace": case "remove": {
        // En predecir la fila viene puesta: solo se mueve la bandera.
        if (c.mode === "predict") return same;
        const program = [...state.program];
        const index = action.kind === "append" ? program.length : action.index;
        if (!Number.isInteger(index) || index < 0 || (action.kind !== "append" && index >= program.length)) return same;
        if (action.kind === "remove") program.splice(index, 1);
        else if (isOrder(action.order)) program[index] = action.order;
        else return same;
        return { state: { ...state, program, result: null, help: 0 }, effects: [] };
      }
    }
  },
  solve(c) {
    if (c.mode === "predict") return [{ kind: "flag", point: c.expect! }, { kind: "run" }];
    return [...c.initial.map(() => ({ kind: "remove", index: 0 } as const)), ...shortest(c)!.map(order => ({ kind: "append", order } as const)), { kind: "run" }];
  },
  hint(c, state) {
    // AC-191/AC-192/AC-193: la pista responde siempre que no se haya ganado, con su nivel. Decisión
    // provisional del 28/12: nivel 1 al empezar y nivel 2 tras pedirla. La pantalla decide si la enseña.
    if (won(c, state)) return null;
    const level = state.help === 0 ? 1 : 2;
    // Predecir: primero mirar la fila, después la casilla donde acaba el carrito y, con la bandera ya
    // puesta, soltar el carrito. Si el intento ya se cerró, el caso cambia (decisión 4).
    if (c.mode === "predict") {
      if (state.result !== null) return { level, target: "otro caso" };
      if (state.flag && samePoint(state.flag, c.expect!)) return { level, target: "run" };
      return { level, target: level === 1 ? "flag" : `flag:${c.expect!.x},${c.expect!.y}` };
    }
    // A finished line that has not been tried yet needs a run, not a repair.
    if (traceRoute(c, state.program).kind === "arrived") return { level, target: "run" };
    // Revisión del 30/12: la primera dice dónde mirar y la segunda, qué orden poner ahí. La segunda sale
    // del camino corto, así que seguirla acerca siempre a la meta y nadie se queda atascado.
    const { index, order, quitar } = nextStep(c, state);
    if (level === 1) return { level, target: `order:${index}` };
    return { level, target: quitar ? `remove:${index}` : `order:${index}:${order}` };
  },
};
