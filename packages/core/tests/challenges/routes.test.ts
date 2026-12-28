import { describe, expect, it } from "vitest";
import { ROUTES, routeFamily, traceRoute, type RouteAction, type RouteCase, type RouteState } from "../../src/challenges/routes/route-family.js";
import { verifyFamily, type FamilyInspection } from "./verify-family.js";

const documentedSolutions = ["FFF", "FLFRFF", "FFLFF", "LFLFRFF", "FLFRFFF", "FRFLFFLF"] as const;
const orders = (text: string) => [...text].map((c) => c as "F" | "L" | "R");

describe("TC-157-R1/R2 · Órdenes y caminos", () => {
  it("completa los seis tableros canónicos y acepta una solución no mínima", () => {
    expect(ROUTES).toHaveLength(6);
    for (const [index, c] of ROUTES.entries()) {
      expect(traceRoute(c, orders(documentedSolutions[index]!)).kind).toBe("arrived");
      const solved = routeFamily.solve(c).reduce((s, a) => routeFamily.step(c, s, a).state, routeFamily.start(c));
      expect(solved.result?.kind).toBe("arrived");
    }
    expect(traceRoute(ROUTES[0]!, orders("RLFFFLR")).kind).toBe("arrived");
    expect(traceRoute(ROUTES[0]!, orders("FFFRRFF")).kind).toBe("unfinished");
  });
  it("gira en su sitio, para antes del choque y conserva el inicio al volver a probar", () => {
    const c = ROUTES[1]!;
    expect(traceRoute(c, orders("LR")).path.at(-1)).toEqual({ x: 0, y: 1, heading: "E" });
    const result = traceRoute(c, orders("FFF"));
    expect(result).toMatchObject({ kind: "blocked", blockedAt: 1, position: { x: 1, y: 1, heading: "E" } });
    expect(result.path).toHaveLength(2);
    expect(traceRoute(c, orders("FFF"))).toEqual(result);
  });
});

describe("TC-157-R3/R5 · ayuda y estado", () => {
  it.each([[3, 3, 2, "E"], [5, 5, 3, "N"]] as const)("señala la orden equivocada en tablero %s, no la del choque", (level, impact, wrong, heading) => {
    const c = ROUTES[level - 1]!;
    const start = routeFamily.start(c);
    const tried = routeFamily.step(c, start, { kind: "run" }).state;
    expect(tried.result).toMatchObject({ kind: "blocked", blockedAt: impact });
    const candidates = start.program.flatMap((cmd, index) => orders("FLR").filter(a => a !== cmd).map(a => ({ index, program: start.program.map((old, i) => i === index ? a : old) })));
    expect(candidates.filter(p => traceRoute(c, p.program).kind === "arrived").map(p => p.index)).toEqual([wrong]);
    expect(routeFamily.hint(c, tried)).toEqual({ level: 1, target: `order:${wrong}` });
    const h1 = routeFamily.step(c, tried, { kind: "hint" }).state;
    expect(routeFamily.hint(c, h1)).toEqual({ level: 2, target: `order:${wrong}:${heading}` });
    const h2 = routeFamily.step(c, h1, { kind: "hint" }).state;
    expect(routeFamily.hint(c, h2)).toEqual({ level: 2, target: `order:${wrong}:${heading}` });
    expect(h2.program).toEqual(tried.program);
    expect(h2.result).toBe(tried.result);
  });
  it("con una fila que ya llega, la pista invita a soltar el carrito y no a cambiarla", () => {
    for (const [index, solution] of documentedSolutions.entries()) {
      const c = ROUTES[index]!;
      const ready = { program: orders(solution), result: null, help: 0 } as const;
      expect(routeFamily.hint(c, ready)).toEqual({ level: 1, target: "run" });
      const h1 = routeFamily.step(c, ready, { kind: "hint" }).state;
      expect(routeFamily.hint(c, h1)).toEqual({ level: 2, target: "run" });
    }
  });
  it("edita solo una orden, mantiene el caso y rechaza datos inválidos", () => {
    const c = routeFamily.generate(7, 3);
    const s = routeFamily.start(c);
    const edited = routeFamily.step(c, s, { kind: "replace", index: 2, order: "L" }).state;
    expect(edited.program).toEqual(orders("FFLFF"));
    expect(s.program).toEqual(orders("FFRFF"));
    expect(routeFamily.step(c, s, { kind: "remove", index: 2 }).state.program).toEqual(orders("FFFF"));
    expect(routeFamily.generate(7, 3)).toEqual(c);
    expect(() => routeFamily.generate(7, 7)).toThrow();
    expect(() => routeFamily.parseCase({ level: 1, rows: ["E#*"], initial: [] })).toThrow();
  });
});

describe("AC-191, AC-192 y AC-193 · Órdenes y caminos en la batería común", () => {
  const orders = ["F", "L", "R"] as const;
  const longest = (c: RouteCase) => routeFamily.solve(c).filter((a) => a.kind === "append").length;
  const inspection: FamilyInspection<RouteCase, RouteState, RouteAction> = {
    // La fila se puede alargar sin fin; la prueba acota a dos órdenes más que la solución más corta,
    // que es donde el juego deja de tener sentido, para que el grafo de estados sea finito.
    actions: (c, s) => [
      ...(s.program.length < longest(c) ? orders.map((order) => ({ kind: "append" as const, order })) : []),
      ...s.program.flatMap((_, index) => [
        ...orders.map((order) => ({ kind: "replace" as const, index, order })),
        { kind: "remove" as const, index },
      ]),
      { kind: "run" },
    ],
    key: (c, s) => `${s.program.join("")}:${s.result?.kind ?? "sin"}:${s.help}`,
    positionKey: (c, s) => `${s.program.join("")}:${s.result?.kind ?? "sin"}`,
    won: (c, s) => s.result?.kind === "arrived",
    validCompletion: (c, s, a) => routeFamily.step(c, s, a).state.result?.kind === "arrived",
    firstAttempt: () => [...Array.from({ length: 8 }, () => ({ kind: "append" as const, order: "F" as const })), { kind: "run" as const }],
    check: { kind: "run" },
    hintAction: { kind: "hint" },
    hintTarget: (c, s) => {
      const hint = routeFamily.hint(c, s);
      if (!hint) throw new Error("hint");
      return hint.target;
    },
  };

  it("los seis tableros pasan la batería con la pista que responde siempre", () => {
    const result = verifyFamily(routeFamily, inspection, { seedsPerLevel: 2, examples: [], gentle: [3, 5] });
    expect(result.cases).toBe(12);
    expect(result.checkedExampleGraphs).toBe(6);
  });

  it("AC-191: soltar el carrito sin tocar la fila no gana nunca", () => {
    for (const c of ROUTES) {
      const start = routeFamily.start(c);
      const ran = routeFamily.step(c, start, { kind: "run" }).state;
      expect(ran.result?.kind).not.toBe("arrived");
    }
  });
});
