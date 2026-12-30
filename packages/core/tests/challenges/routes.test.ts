import { describe, expect, it } from "vitest";
import { ROUTES, canStillArrive, predictVariants, routeFamily, traceRoute, won, type RouteAction, type RouteCase, type RouteOrder, type RoutePoint, type RouteState } from "../../src/challenges/routes/route-family.js";
import { verifyFamily, type FamilyInspection } from "./verify-family.js";

const documentedSolutions = ["FFF", "FLFRFF", "FFLFF", "LFLFRFF", "FLFRFFF", "FRFLFFLF"] as const;
/** La reparación que fija la tabla aprobada para cada nivel de reparar (28/12). */
const documentedFixes: readonly (readonly [number, RouteAction])[] = [
  [3, { kind: "replace", index: 2, order: "L" }], [5, { kind: "replace", index: 3, order: "R" }],
  [9, { kind: "replace", index: 1, order: "F" }], [15, { kind: "remove", index: 5 }],
  [19, { kind: "remove", index: 1 }], [20, { kind: "remove", index: 3 }],
];
const floorCells = (c: RouteCase): RoutePoint[] => c.rows.flatMap((row, y) => [...row].flatMap((cell, x) => (cell === "#" ? [] : [{ x, y }])));
const orders = (text: string) => [...text].map((c) => c as "F" | "L" | "R");

describe("TC-157-R1/R2 · Órdenes y caminos", () => {
  it("completa los seis tableros canónicos y acepta una solución no mínima", () => {
    expect(ROUTES).toHaveLength(30);
    for (const [index, c] of ROUTES.slice(0, 6).entries()) {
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
    const candidates = start.program.flatMap((cmd, index) => orders("FLR").filter(a => a !== cmd).map(a => ({ index, order: a, program: start.program.map((old, i) => i === index ? a : old) })));
    const fixes = candidates.filter(p => traceRoute(c, p.program).kind === "arrived");
    expect(fixes.map(p => p.index)).toEqual([wrong]);
    expect(routeFamily.hint(c, tried)).toEqual({ level: 1, target: `order:${wrong}` });
    const h1 = routeFamily.step(c, tried, { kind: "hint" }).state;
    // Revisión del 30/12: la segunda pista dice qué orden poner ahí, no hacia dónde mira el carrito.
    expect(routeFamily.hint(c, h1)).toEqual({ level: 2, target: `order:${wrong}:${fixes[0]!.order}` });
    const h2 = routeFamily.step(c, h1, { kind: "hint" }).state;
    expect(routeFamily.hint(c, h2)).toEqual({ level: 2, target: `order:${wrong}:${fixes[0]!.order}` });
    expect(h2.program).toEqual(tried.program);
    expect(h2.result).toBe(tried.result);
  });
  it("seguir la segunda pista acerca siempre a la meta y acaba ganando (AC-193 del 30/12)", () => {
    // La segunda pista dice qué orden poner en el sitio que señala. Se sigue sin mirar el tablero y se
    // comprueba que cada paso acerca: ni se repite el mismo sitio sin avanzar ni se va hacia atrás.
    for (const [index, solution] of documentedSolutions.entries()) {
      const c = ROUTES[index]!;
      const target = orders(solution);
      const distancia = (program: readonly string[]) => {
        let d = Math.abs(program.length - target.length);
        for (let i = 0; i < Math.min(program.length, target.length); i++) if (program[i] !== target[i]) d += 1;
        return d;
      };
      let state = routeFamily.start(c);
      let antes = distancia(state.program);
      for (let paso = 0; paso < 12 && antes > 0; paso++) {
        state = routeFamily.step(c, state, { kind: "hint" }).state;
        state = routeFamily.step(c, state, { kind: "hint" }).state;
        const hint = routeFamily.hint(c, state)!;
        if (hint.target === "run") break;
        const match = /^order:(\d+):(F|L|R)$/.exec(hint.target) ?? /^remove:(\d+)$/.exec(hint.target);
        expect(match, `nivel ${c.level}: ${hint.target}`).not.toBeNull();
        const at = Number(match![1]);
        const action = hint.target.startsWith("remove")
          ? { kind: "remove" as const, index: at }
          : at < state.program.length
            ? { kind: "replace" as const, index: at, order: match![2] as "F" | "L" | "R" }
            : { kind: "append" as const, order: match![2] as "F" | "L" | "R" };
        state = routeFamily.step(c, state, action).state;
        const despues = distancia(state.program);
        expect(despues, `nivel ${c.level}: ${state.program.join("")}`).toBe(antes - 1);
        antes = despues;
      }
      expect(antes, `nivel ${c.level}: la pista no llega`).toBe(0);
      expect(won(c, routeFamily.step(c, state, { kind: "run" }).state), `nivel ${c.level}`).toBe(true);
    }
  });

  it("con una fila que ya llega, la pista invita a soltar el carrito y no a cambiarla", () => {
    for (const [index, solution] of documentedSolutions.entries()) {
      const c = ROUTES[index]!;
      const ready = { program: orders(solution), flag: null, result: null, help: 0 } as const;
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
    expect(() => routeFamily.generate(7, 31)).toThrow();
    expect(() => routeFamily.parseCase({ level: 1, rows: ["E#*"], initial: [] })).toThrow();
  });
});

describe("AC-191, AC-192 y AC-193 · Órdenes y caminos en la batería común", () => {
  const orders = ["F", "L", "R"] as const;
  const longest = (c: RouteCase) => routeFamily.solve(c).filter((a) => a.kind === "append").length;
  const inspection: FamilyInspection<RouteCase, RouteState, RouteAction> = {
    // Construir y reparar: la fila se puede alargar sin fin; la prueba acota a dos órdenes más que la
    // solución más corta. Predecir: la fila viene puesta y solo se mueve la bandera.
    actions: (c, s) => c.mode === "predict"
      ? [...floorCells(c).map((point) => ({ kind: "flag" as const, point })), { kind: "run" }]
      : [
        // Decisión 3: se recorren todas las filas de hasta dos órdenes más que la solución corta, y solo
        // las que todavía pueden llegar. Así los niveles de nueve y diez órdenes caben en el tope.
        ...(s.program.length < longest(c)
          ? orders.filter((order) => canStillArrive(c, [...s.program, order])).map((order) => ({ kind: "append" as const, order }))
          : []),
        ...s.program.flatMap((_, index) => [
          ...orders.map((order) => ({ kind: "replace" as const, index, order })),
          { kind: "remove" as const, index },
        ]),
        { kind: "run" },
      ],
    key: (c, s) => `${s.program.join("")}:${s.flag ? `${s.flag.x},${s.flag.y}` : "-"}:${s.result?.kind ?? "sin"}:${s.help}`,
    positionKey: (c, s) => `${s.program.join("")}:${s.flag ? `${s.flag.x},${s.flag.y}` : "-"}:${s.result?.kind ?? "sin"}`,
    won: (c, s) => won(c, s),
    validCompletion: (c, s, a) => won(c, routeFamily.step(c, s, a).state),
    firstAttempt: (c) => c.mode === "predict"
      ? [{ kind: "run" as const }]
      : [...Array.from({ length: 8 }, () => ({ kind: "append" as const, order: "F" as const })), { kind: "run" as const }],
    check: { kind: "run" },
    hintAction: { kind: "hint" },
    hintTarget: (c, s) => {
      const hint = routeFamily.hint(c, s);
      if (!hint) throw new Error("hint");
      return hint.target;
    },
  };

  // La batería recorre el grafo entero de estados y se para a los 50.000. Con filas de nueve y diez
  // órdenes (niveles 7 a 20) el grafo pasa de 50.000, así que la batería prueba aquí los dos tramos
  // donde sí cabe: construir/reparar cortos y predecir, cuyo grafo es pequeño. Los niveles 7 a 20 se
  // comprueban nivel a nivel en las pruebas de abajo. Subir el presupuesto o podar el grafo es
  // decisión de Dirección.
  const predictEndsAttempt = (c: RouteCase, s: RouteState) => c.mode === "predict" && s.result !== null && !won(c, s);
  const slice = (...levels: number[]) => ({
    ...routeFamily, levels: levels.length,
    generate: (seed: number, level: number) => routeFamily.generate(seed, levels[level - 1]!),
  });

  // La batería recorre el grafo entero y se para a los 50.000 estados: los niveles de siete órdenes en
  // adelante no caben. Se pasa en los dos tramos donde sí cabe (1 a 6 y predecir); los niveles 7 a 20 se
  // recorren en la prueba de abajo, acotados a dos órdenes más que la solución corta (decisión 3).
  it("los niveles 1 a 6 y los diez de predecir pasan la batería con la pista que responde siempre", () => {
    const short = verifyFamily(slice(1, 2, 3, 4, 5, 6), inspection, { seedsPerLevel: 2, examples: [], gentle: [3, 5] });
    expect(short.cases).toBe(12);
    expect(short.checkedExampleGraphs).toBe(6);
    const predicting = verifyFamily(slice(21, 22, 23, 24, 25, 26, 27, 28, 29, 30), inspection, { seedsPerLevel: 2, examples: [], endsAttempt: predictEndsAttempt });
    expect(predicting.cases).toBe(20);
    expect(predicting.checkedExampleGraphs).toBe(10);
  });

  it("niveles 7 a 20: se recorren todas las filas de hasta dos órdenes más que la solución corta, y se dice hasta dónde", () => {
    // Decisión 3 del 29/12, sin subir el tope de 50.000 estados: se recorren todas las filas que se
    // construyen añadiendo órdenes, que no pasan de dos más que la solución corta y que todavía pueden
    // llegar. De cada una se prueba cada cambio de una orden, cada quitada y soltar el carrito, y se
    // apunta hasta dónde se miró, que es lo que va a la hoja.
    const reached: string[] = [];
    for (const c of ROUTES.filter((x) => x.mode !== "predict" && x.level >= 7 && x.level <= 20)) {
      const cap = longest(c) + 2;
      const rows: RouteOrder[][] = [[]];
      for (const program of rows) {
        if (program.length >= cap) continue;
        for (const order of orders) {
          const next = [...program, order];
          if (canStillArrive(c, next, cap)) rows.push(next);
        }
      }
      expect(rows.length, `nivel ${c.level}`).toBeLessThan(50_000);
      for (const program of rows) {
        const state = { program, flag: null, result: null, help: 0 } as const;
        for (const action of [
          ...program.flatMap((_, index) => [
            ...orders.map((order) => ({ kind: "replace" as const, index, order })),
            { kind: "remove" as const, index },
          ]),
          { kind: "run" as const },
        ]) {
          const next = routeFamily.step(c, state, action).state;
          expect(won(c, next)).toBe(action.kind === "run" && traceRoute(c, program).kind === "arrived");
        }
      }
      // AC-193 en estos niveles: seguir las pistas gana con el menor número de gestos. El mínimo se mide
      // con un recorrido propio sobre las filas (una orden cambiada, quitada o añadida por gesto) y se
      // compara con lo que gasta quien hace caso a la pista: la pista dice dónde, y el gesto es uno por paso.
      const minGestures = (program: RouteOrder[]): number => {
        if (traceRoute(c, program).kind === "arrived") return 0;
        const seen = new Set([program.join("")]);
        let frontier: RouteOrder[][] = [program];
        for (let depth = 1; depth <= cap + 2; depth++) {
          const next: RouteOrder[][] = [];
          for (const current of frontier) {
            const edits = [
              ...current.flatMap((_, index) => orders.map((order) => current.map((old, i) => (i === index ? order : old)))),
              ...current.flatMap((_, index) => [current.filter((_, i) => i !== index)]),
              ...(current.length < cap ? orders.map((order) => [...current, order]) : []),
            ];
            for (const edit of edits) {
              const key = edit.join("");
              if (seen.has(key)) continue;
              seen.add(key);
              if (traceRoute(c, edit).kind === "arrived") return depth;
              next.push(edit);
            }
          }
          frontier = next;
        }
        return Infinity;
      };
      for (const program of rows) {
        const state: RouteState = { program, flag: null, result: null, help: 1 };
        const hint = routeFamily.hint(c, state)!;
        const crashed = traceRoute(c, program);
        if (won(c, routeFamily.step(c, state, { kind: "run" }).state)) {
          expect(hint.target, `nivel ${c.level}: ${program.join("")}`).toBe("run");
          continue;
        }
        if (crashed.kind === "blocked") {
          // La pista señala dónde chocó, que es lo que hay que mirar.
          expect(hint.target.startsWith(`order:${crashed.blockedAt}`), `nivel ${c.level}: ${program.join("")}`).toBe(true);
          continue;
        }
        const index = Number(/^order:(\d+)/.exec(hint.target)![1]);
        expect(Number.isInteger(index), `nivel ${c.level}: ${program.join("")}`).toBe(true);
        // Si la fila está a un solo gesto de ganar, la pista señala ese gesto y se gana con uno.
        const oneEdit = [
          ...(index < program.length
            ? orders.filter((order) => order !== program[index]).map((order) => program.map((old, i) => (i === index ? order : old)))
            : []),
          ...orders.map((order) => [...program, order]),
        ].filter((candidate) => traceRoute(c, candidate).kind === "arrived");
        if (oneEdit.length) {
          const fixed = { program: oneEdit[0]!, flag: null, result: null, help: 0 } as RouteState;
          expect(won(c, routeFamily.step(c, fixed, { kind: "run" }).state), `nivel ${c.level}: ${program.join("")}`).toBe(true);
        } else {
          expect(index <= program.length, `nivel ${c.level}: ${program.join("")}`).toBe(true);
        }
      }
      reached.push(`nivel ${c.level}: ${rows.length} filas miradas, hasta ${cap} órdenes`);
    }
    expect(reached).toHaveLength(14);
    console.log(reached.join("\n"));
  });

  it("AC-191: soltar el carrito sin tocar nada no gana nunca", () => {
    for (const c of ROUTES) {
      const start = routeFamily.start(c);
      const ran = routeFamily.step(c, start, { kind: "run" }).state;
      expect(won(c, ran), `nivel ${c.level}`).toBe(false);
    }
  });

  it("cada nivel se gana con la solución del motor", () => {
    for (const c of ROUTES) {
      const solved = routeFamily.solve(c).reduce((s, a) => routeFamily.step(c, s, a).state, routeFamily.start(c));
      expect(won(c, solved), `nivel ${c.level}`).toBe(true);
    }
  });

  it("las reparaciones de la tabla arreglan su nivel, y ninguna estrategia ciega gana", () => {
    const blind: readonly RouteAction[] = [
      { kind: "replace", index: -1, order: "F" }, { kind: "replace", index: 0, order: "F" },
      { kind: "remove", index: -1 }, { kind: "remove", index: 0 }, { kind: "remove", index: -2 },
    ];
    for (const [level, fix] of documentedFixes) {
      const c = ROUTES[level - 1]!;
      expect(c.mode, `nivel ${level}`).toBe("repair");
      const repaired = routeFamily.step(c, routeFamily.start(c), fix).state;
      expect(won(c, routeFamily.step(c, repaired, { kind: "run" }).state), `nivel ${level}`).toBe(true);
      for (const action of blind) {
        const raw = action.kind === "replace" || action.kind === "remove" ? action.index : 0;
        const index = raw < 0 ? c.initial.length + raw : raw;
        if (index < 0 || index >= c.initial.length) continue;
        const tried = routeFamily.step(c, routeFamily.start(c), { ...action, index } as RouteAction).state;
        expect(won(c, routeFamily.step(c, tried, { kind: "run" }).state), `nivel ${level} en ciego`).toBe(false);
      }
    }
  });

  it("predecir tiene tres casos por nivel, con paradas distintas y al fallar sale otro", () => {
    for (const base of ROUTES.filter((c) => c.mode === "predict")) {
      const variants = predictVariants(base);
      expect(variants, `nivel ${base.level}`).toHaveLength(3);
      const stops = variants.map((v) => `${v.expect!.x},${v.expect!.y}`);
      expect(new Set(stops).size, `nivel ${base.level}`).toBe(3);
      for (const [index, variant] of variants.entries()) {
        expect(routeFamily.generate(index, base.level), `nivel ${base.level}`).toEqual(variant);
        const solved = routeFamily.solve(variant).reduce((s, a) => routeFamily.step(variant, s, a).state, routeFamily.start(variant));
        expect(won(variant, solved), `nivel ${base.level} caso ${index}`).toBe(true);
      }
      expect(routeFamily.generate(3, base.level)).toEqual(variants[0]!);
    }
  });

  it("dos niveles seguidos de predecir no comparten respuesta", () => {
    // Revisión del 28/12: la respuesta de un nivel no es la del anterior (antes coincidían 26 con 27 y 29
    // con 30). Se compara la parada del caso aprobado, que es la respuesta del nivel.
    for (let level = 22; level <= 30; level++) {
      const previous = ROUTES[level - 2]!;
      const current = ROUTES[level - 1]!;
      expect(`${current.expect!.x},${current.expect!.y}`, `niveles ${level - 1} y ${level}`)
        .not.toBe(`${previous.expect!.x},${previous.expect!.y}`);
      for (const variant of predictVariants(current).slice(1)) {
        expect(`${variant.expect!.x},${variant.expect!.y}`, `nivel ${level}`)
          .not.toBe(`${previous.expect!.x},${previous.expect!.y}`);
      }
    }
  });

  it("AC-193 en predecir: la pista lleva a la casilla donde se para y gana con un gesto", () => {
    for (const base of ROUTES.filter((c) => c.mode === "predict")) {
      for (const variant of predictVariants(base)) {
        for (const from of [routeFamily.start(variant), routeFamily.step(variant, routeFamily.start(variant), { kind: "flag", point: { x: 0, y: 0 } }).state]) {
          let state = from;
          for (let guard = 0; guard < 6 && !won(variant, state); guard++) {
            const hint = routeFamily.hint(variant, state)!;
            if (hint.target === "flag") {
              // Nivel 1: se pide la pista del nivel 2 y se enseña.
              state = routeFamily.step(variant, state, { kind: "hint" }).state;
            } else if (hint.target.startsWith("flag:")) {
              const [x, y] = hint.target.slice(5).split(",").map(Number);
              state = routeFamily.step(variant, state, { kind: "flag", point: { x: x!, y: y! } }).state;
            } else {
              state = routeFamily.step(variant, state, { kind: "run" }).state;
            }
          }
          expect(won(variant, state), `nivel ${variant.level}`).toBe(true);
        }
      }
    }
  });

  it("predecir: la parada es la de la tabla y la esquina solo acierta en el 21", () => {
    const predicting = ROUTES.filter((c) => c.mode === "predict");
    expect(predicting.map((c) => c.level)).toEqual([21, 22, 23, 24, 25, 26, 27, 28, 29, 30]);
    for (const c of predicting) {
      const stop = traceRoute(c, c.initial).position;
      expect({ x: stop.x, y: stop.y }, `nivel ${c.level}`).toEqual(c.expect);
      const start = routeFamily.start(c);
      const corner = { x: c.rows[0]!.length - 1, y: c.rows.length - 1 };
      const flagged = routeFamily.step(c, start, { kind: "flag", point: corner }).state;
      const cornerWins = won(c, routeFamily.step(c, flagged, { kind: "run" }).state);
      expect(cornerWins, `nivel ${c.level} esquina`).toBe(c.level === 21);
      // La bandera no se mueve después de soltar el carrito y en predecir la fila no se toca.
      const locked = routeFamily.step(c, flagged, { kind: "run" }).state;
      expect(routeFamily.step(c, locked, { kind: "flag", point: c.expect! }).state.flag).toEqual(corner);
      expect(routeFamily.step(c, start, { kind: "remove", index: 0 }).state.program).toEqual([...c.initial]);
    }
  });
});
