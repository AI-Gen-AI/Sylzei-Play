import { checkGenerationInput, type ChallengeFamily } from "../challenge-family.js";

export const ROUTE_ORDERS = ["F", "L", "R"] as const;
const headings = ["N", "E", "S", "W"] as const;
const vectors = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
export type RouteOrder = (typeof ROUTE_ORDERS)[number];
export type RouteHeading = (typeof headings)[number];
export type RoutePoint = Readonly<{ x: number; y: number }>;
export type RoutePosition = RoutePoint & Readonly<{ heading: RouteHeading }>;
export type RouteCase = Readonly<{ level: number; rows: readonly string[]; initial: readonly RouteOrder[]; start: RoutePosition; goal: RoutePoint }>;
export type RouteTrace = Readonly<{ position: RoutePosition; path: readonly RoutePosition[] }> & (
  Readonly<{ kind: "arrived" | "unfinished" }> | Readonly<{ kind: "blocked"; blockedAt: number; obstacle: "box" | "edge" }>
);
export type RouteState = Readonly<{ program: readonly RouteOrder[]; result: RouteTrace | null; help: 0 | 1 | 2 }>;
export type RouteAction = { kind: "append"; order: RouteOrder } | { kind: "replace"; index: number; order: RouteOrder }
  | { kind: "remove"; index: number } | { kind: "run" | "hint" };

const isOrder = (value: unknown): value is RouteOrder => ROUTE_ORDERS.some(order => order === value);
const atGoal = (c: RouteCase, p: RoutePoint) => p.x === c.goal.x && p.y === c.goal.y;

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
  const { level, rows, initial } = raw as Record<string, unknown>;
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
  const c: RouteCase = { level, rows: rows.slice(), initial: initial.slice(), start: starts[0]!, goal: goals[0]! };
  if (shortest(c) === null) throw new RangeError("routes.unreachable");
  return c;
}

/** Six fixed cases from Biblioteca, WBS 2.6.1.02. No generated levels are claimed in this slice. */
export const ROUTES: readonly RouteCase[] = [
  [["E..*"], ""], [["...*", "E.#."], ""], [["..*", ".#.", "E.."], "FFRFF"],
  [["...*", "S.#."], ""], [["....*", "E.#.."], "FLFLFFF"], [["E.#*", "#...", "...."], ""],
].map(([rows, initial], index) => parseCase({ level: index + 1, rows, initial: [...initial!] }));

function nextHint(c: RouteCase, state: RouteState): number {
  const { program } = state, trace = traceRoute(c, program);
  // A repair can become impossible earlier than the moment when the car hits a box or an edge.
  for (const [index, order] of program.entries()) {
    if (trace.kind === "blocked" && index > trace.blockedAt) break;
    if (ROUTE_ORDERS.some(candidate => candidate !== order && traceRoute(c, program.map((o, i) => index === i ? candidate : o)).kind === "arrived")) return index;
  }
  return trace.kind === "blocked" ? trace.blockedAt : program.length;
}

export const routeFamily: ChallengeFamily<RouteCase, RouteState, RouteAction> = {
  id: "routes",
  levels: ROUTES.length,
  parseCase,
  generate(seed, level) { checkGenerationInput(seed, level, ROUTES.length); return ROUTES[level - 1]!; },
  start: c => ({ program: c.initial.slice(), result: null, help: 0 }),
  step(c, state, action) {
    const same = { state, effects: [] };
    switch (action.kind) {
      case "run": {
        if (state.program.length === 0) return same;
        const result = traceRoute(c, state.program);
        return { state: { ...state, result }, effects: result.kind === "arrived" && state.result?.kind !== "arrived" ? ["completed"] : [] };
      }
      case "hint":
        return state.result?.kind === "arrived" || state.help === 2 ? same : { state: { ...state, help: state.help === 0 ? 1 : 2 }, effects: [] };
      case "append": case "replace": case "remove": {
        const program = [...state.program];
        const index = action.kind === "append" ? program.length : action.index;
        if (!Number.isInteger(index) || index < 0 || (action.kind !== "append" && index >= program.length)) return same;
        if (action.kind === "remove") program.splice(index, 1);
        else if (isOrder(action.order)) program[index] = action.order;
        else return same;
        return { state: { program, result: null, help: 0 }, effects: [] };
      }
    }
  },
  solve(c) {
    return [...c.initial.map(() => ({ kind: "remove", index: 0 } as const)), ...shortest(c)!.map(order => ({ kind: "append", order } as const)), { kind: "run" }];
  },
  hint(c, state) {
    // AC-191/AC-192/AC-193: la pista responde siempre que no se haya ganado, con su nivel. Decisión
    // provisional del 28/12: nivel 1 al empezar y nivel 2 tras pedirla. La pantalla decide si la enseña.
    if (state.result?.kind === "arrived") return null;
    // A finished line that has not been tried yet needs a run, not a repair.
    const level = state.help === 0 ? 1 : 2;
    if (traceRoute(c, state.program).kind === "arrived") return { level, target: "run" };
    const index = nextHint(c, state);
    const trace = traceRoute(c, state.program.slice(0, index));
    return { level, target: `order:${index}${level === 2 ? `:${trace.position.heading}` : ""}` };
  },
};
