/**
 * 3.6.7.05 · Medidor de dificultad y jugador automático por niveles.
 *
 * Por familia y nivel: pasos (gestos de verdad), alternativas, acierto de quien no mira el caso
 * y un caso dibujado. Señala los niveles que bajan y los que el azar acierta demasiado.
 * No usa la pantalla ni el reloj: mide el motor, que es lo que decide la dificultad.
 */
import {ROUTE_ORDERS, traceRoute, type ChallengeFamily, type RouteCase, type RouteOrder} from "@sylzei/core";

/** Lo que el medidor necesita saber de una familia sin tocar su motor. */
export type Probe<C, S, A> = {
  /** Jugadas legales en un estado: sirve para contar alternativas. */
  actions(c: C, s: S): readonly A[];
  won(c: C, s: S): boolean;
  /** Un intento de quien no mira el caso. */
  firstAttempt(c: C, random: () => number): readonly A[];
  /**
   * Gestos que necesita el niño cuando `solve` no los cuenta bien (por ejemplo, reparar una fila).
   * Sin esto se usa la longitud de la solución.
   */
  gestures?(c: C): {gestures: number; repairs: number};
  /**
   * Estado después de pedir la pista. Hay familias que no dan pista hasta que el niño la pide
   * (en Órdenes, `hint` devuelve null mientras `help` sea 0 y se pide con `{kind:"hint"}`).
   * Sin esto el medidor diría que la pista calla cuando lo que pasa es que nadie la ha pedido.
   */
  hintStep?(c: C, s: S): S;
};

export type LevelMeasure = {
  level: number;
  steps: number;
  repairs: number;
  /** Alternativas que se pueden sopesar a lo largo de la solución, sin contar la elegida. */
  decisions: number;
  answers: number;
  randomWins: number;
  /** Casos que se ganan pulsando comprobar sin haber tocado nada (AC-191: tienen que ser cero). */
  emptyWins: number;
  cases: number;
  drawing: string;
  /** Estados con trabajo por delante en los que la pista habla (AC-193: tiene que hablar). */
  hintGestures: number;
  /** Estados ya resueltos en los que la pista sigue hablando: toca de más. */
  hintExtra: number;
  /** Estados con trabajo por delante en los que la pista calla. */
  hintSilent: number;
  /** 0 a 1: cuánto se parece este nivel al anterior, con los mismos casos. */
  twin: number;
};

export type FamilyMeasure = {
  id: string;
  levels: LevelMeasure[];
  /** Niveles cuya puntuación baja respecto del anterior del mismo tramo. */
  drops: number[];
  /** Niveles donde quien no mira el caso acierta uno de cada cinco o más. */
  lucky: number[];
  /** Niveles que se ganan pulsando comprobar sin tocar nada. AC-191: ninguno. */
  withoutTouching: number[];
  /** Niveles fáciles a propósito, declarados por Dirección. */
  gentle: number[];
  /** Niveles donde la pista habla cuando ya no queda nada que hacer (AC-193). */
  hintsOver: number[];
  /** Niveles donde la pista calla teniendo trabajo por delante (AC-193). */
  hintsSilent: number[];
  /** Niveles que se parecen al anterior en cuatro de cada cinco casos o más. */
  twins: number[];
};

export type MeasureOptions = {
  cases?: number;
  gentle?: readonly number[];
  draw(c: unknown): string;
};

/** Generador reproducible: el medidor no puede cambiar de resultado entre pasadas. */
export function seeded(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state ^= state << 13; state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5; state >>>= 0;
    return state / 0x1_0000_0000;
  };
}

export function measure<C, S, A>(family: ChallengeFamily<C, S, A>, probe: Probe<C, S, A>, options: MeasureOptions): FamilyMeasure {
  const cases = options.cases ?? 200;
  const total = (family as {levels?: number}).levels ?? 10;
  const gentle = [...(options.gentle ?? [])];
  const levels: LevelMeasure[] = [];
  for (let level = 1; level <= total; level++) {
    const sample = family.parseCase(family.generate(0, level));
    const solution = family.solve(sample);
    const gestures = probe.gestures?.(sample) ?? {gestures: solution.length, repairs: 0};
    let decisions = 0, state = family.start(sample);
    for (const action of solution) {
      const legal = probe.actions(sample, state).length;
      if (legal > 1) decisions += legal - 1;
      state = family.step(sample, state, action).state;
    }
    // AC-193: la pista tiene que hablar mientras quede trabajo y callarse al terminar.
    let hintGestures = 0, hintExtra = 0, hintSilent = 0;
    let walk = family.start(sample);
    for (const [index, action] of solution.entries()) {
      const remaining = solution.length - index;
      const asked = probe.hintStep ? probe.hintStep(sample, walk) : walk;
      const hint = family.hint(sample, asked);
      if (hint !== null && remaining > 0) hintGestures++;
      if (hint !== null && remaining === 0) hintExtra++;
      if (hint === null && remaining > 0) hintSilent++;
      walk = family.step(sample, walk, action).state;
    }
    if (family.hint(sample, probe.hintStep ? probe.hintStep(sample, walk) : walk) !== null) hintExtra++;

    // Parecido con el nivel anterior: mismos casos, misma solucion, mismo nivel de verdad.
    let same = 0;
    if (level > 1) {
      for (let seed = 0; seed < cases; seed++) {
        const here = JSON.stringify(family.solve(family.parseCase(family.generate(seed, level))));
        const before = JSON.stringify(family.solve(family.parseCase(family.generate(seed, level - 1))));
        if (here === before) same++;
      }
    }
    const twin = level > 1 && cases > 0 ? same / cases : 0;

    let randomWins = 0, emptyWins = 0;
    const random = seeded(0x574253 + level);
    for (let seed = 0; seed < cases; seed++) {
      const c = family.parseCase(family.generate(seed, level));
      const start = family.start(c);
      // AC-191: comprobar sin haber tocado nada nunca puede ganar.
      if (probe.won(c, start)) emptyWins++;
      let s = start;
      for (const action of probe.firstAttempt(c, random)) s = family.step(c, s, action).state;
      if (probe.won(c, s)) randomWins++;
    }
    levels.push({
      level, steps: gestures.gestures, repairs: gestures.repairs, decisions,
      answers: probe.actions(sample, family.start(sample)).length,
      randomWins, emptyWins, cases, drawing: options.draw(sample),
      hintGestures, hintExtra, hintSilent, twin,
    });
  }
  const drops: number[] = [];
  for (const [index, row] of levels.entries()) {
    if (index === 0 || row.level % 10 === 1 || gentle.includes(row.level)) continue;
    const before = levels[index - 1]!;
    if (row.steps < before.steps) drops.push(row.level);
  }
  return {
    id: family.id, levels, drops, gentle,
    // El mismo redondeo que la hoja: si la hoja enseña 20 % o más, el nivel va marcado.
    lucky: levels.filter(r => r.level >= 3 && (r.cases ? Math.round(r.randomWins * 100 / r.cases) >= 20 : false)).map(r => r.level),
    withoutTouching: levels.filter(r => r.emptyWins > 0).map(r => r.level),
    hintsOver: levels.filter(r => r.hintExtra > 0).map(r => r.level),
    hintsSilent: levels.filter(r => r.hintSilent > 0).map(r => r.level),
    twins: levels.filter(r => r.level > 1 && r.level % 10 !== 1 && !gentle.includes(r.level) && r.twin >= 0.8).map(r => r.level),
  };
}

/**
 * Gestos mínimos en Órdenes y caminos, reparando: cada orden que se pone, se cambia o se quita es un gesto.
 * `solve` vacía la fila y la vuelve a poner, y eso no es lo que hace un niño.
 */
export function routeGestures(c: RouteCase): {gestures: number; repairs: number} {
  // Predecir no se resuelve tocando la fila: el gesto es poner la bandera.
  if (c.mode === "predict") return {gestures: 1, repairs: 0};
  const key = (program: readonly RouteOrder[]) => program.join("");
  const seen = new Set([key(c.initial)]);
  let frontier: {program: RouteOrder[]; repairs: number}[] = [{program: [...c.initial], repairs: 0}];
  for (let depth = 1; depth <= 12 && frontier.length; depth++) {
    const next: typeof frontier = [];
    for (const node of frontier) {
      const edits: {program: RouteOrder[]; repairs: number}[] = [];
      for (const [index, current] of node.program.entries()) {
        for (const order of ROUTE_ORDERS) if (order !== current) edits.push({program: node.program.map((o, i) => (i === index ? order : o)), repairs: node.repairs + 1});
        edits.push({program: node.program.filter((_, i) => i !== index), repairs: node.repairs});
      }
      for (const order of ROUTE_ORDERS) edits.push({program: [...node.program, order], repairs: node.repairs});
      for (const edit of edits) {
        const id = key(edit.program);
        if (seen.has(id)) continue;
        seen.add(id);
        if (traceRoute(c, edit.program).kind === "arrived") return {gestures: depth, repairs: edit.repairs};
        next.push(edit);
      }
    }
    frontier = next;
  }
  return {gestures: 0, repairs: 0};
}

const esc = (text: string) => text.replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]!));

/**
 * Un tablero de Órdenes y caminos: cajas, meta, salida y carrito, con la fila de órdenes puesta.
 * AC-194: cada rasgo que las reglas nombran se ve (la caja, la meta, hacia dónde mira la salida y hacia
 * dónde mira el carrito), y el carrito se dibuja con su dirección, no como un punto.
 */
export function drawRoute(c: {
  rows: readonly string[];
  initial: readonly string[];
  cart?: { x: number; y: number; heading: "N" | "E" | "S" | "W" };
}): string {
  const cell = 26, height = c.rows.length * cell, width = Math.max(...c.rows.map(r => r.length)) * cell;
  const marks = c.rows.map((row, y) => [...row].map((value, x) => {
    const at = `x="${x * cell + 2}" y="${y * cell + 2}" width="${cell - 4}" height="${cell - 4}"`;
    if (value === "#") return `<rect ${at} fill="#6b5b4a"/>`;
    if (value === "*") return `<rect ${at} fill="none" stroke="#f2c14e" stroke-width="3"/><path d="M${x * cell + cell / 2} ${y * cell + 7} l4 7 h-8 z" fill="#f2c14e"/>`;
    if ("NESW".includes(value)) {
      // La salida también se ve hacia dónde mira: un círculo no lo diría.
      const turn = { N: 0, E: 90, S: 180, W: 270 }[value as "N" | "E" | "S" | "W"];
      return `<circle cx="${x * cell + cell / 2}" cy="${y * cell + cell / 2}" r="9" fill="#7fb3d5"/>`
        + `<g transform="translate(${x * cell + cell / 2},${y * cell + cell / 2}) rotate(${turn})"><path d="M0 -6 L4 5 L0 3 L-4 5 Z" fill="#14243a"/></g>`;
    }
    return `<rect ${at} fill="none" stroke="#3a4356"/>`;
  }).join("")).join("");
  const spin = { N: 0, E: 90, S: 180, W: 270 } as const;
  const cart = c.cart
    ? `<g transform="translate(${c.cart.x * cell + cell / 2},${c.cart.y * cell + cell / 2}) rotate(${spin[c.cart.heading]})"><path d="M0 -8 L6 7 L0 4 L-6 7 Z" fill="#baf3ff" stroke="#14243a" stroke-width="1"/></g>`
    : "";
  return `<svg viewBox="0 0 ${width + 4} ${height + 4}" width="${width + 4}" height="${height + 4}" role="img">${marks}${cart}</svg><p class="row">${esc(c.initial.join("") || "sin fila")}</p>`;
}

/**
 * Una pieza del Techdomo como la pinta la maqueta aprobada: forma, color, agujero, tamaño y dibujo.
 * Los rasgos del motor son números: forma 0 redonda, 1 cuadrada, 2 triangular; color 0 azul,
 * 1 naranja, 2 rosa claro; agujero 0/1; tamaño 0 grande, 1 pequeña; dibujo 0 lisa, 1 rayas.
 */
const PIECE_COLOURS = ["#2f66d6", "#e89422", "#f49ac4"] as const;
export function drawTeachPiece(piece: {shape: number; color: number; hole: number; size: number; mark: number}): string {
  const fill = PIECE_COLOURS[piece.color] ?? "#8a8f98";
  const r = piece.size ? 9 : 15;
  const body = piece.shape === 1
    ? `<rect x="${20 - r}" y="${20 - r}" width="${2 * r}" height="${2 * r}" rx="3" fill="${fill}"/>`
    : piece.shape === 2
      ? `<polygon points="20,${20 - r} ${20 + r},${20 + r} ${20 - r},${20 + r}" fill="${fill}"/>`
      : `<circle cx="20" cy="20" r="${r}" fill="${fill}"/>`;
  const clip = piece.shape === 1
    ? `<rect x="${20 - r}" y="${20 - r}" width="${2 * r}" height="${2 * r}" rx="3"/>`
    : piece.shape === 2 ? `<polygon points="20,${20 - r} ${20 + r},${20 + r} ${20 - r},${20 + r}"/>` : `<circle cx="20" cy="20" r="${r}"/>`;
  const stripes = piece.mark
    ? `<g clip-path="url(#p${piece.shape}${piece.color}${piece.size})"><path d="M6 26 L34 12 M6 34 L34 20 M6 18 L34 4" stroke="${piece.color === 2 ? "#7d2f58" : "#fff8e8"}" stroke-width="3"/></g><defs><clipPath id="p${piece.shape}${piece.color}${piece.size}">${clip}</clipPath></defs>`
    : "";
  const hole = piece.hole ? `<circle cx="20" cy="20" r="4" fill="#141925"/>` : "";
  return `<svg viewBox="0 0 40 40" width="40" height="40" role="img">${body}${stripes}${hole}</svg>`;
}

export function drawTeach(c: {pieces: readonly {shape: number; color: number; hole: number; size: number; mark: number}[]; mode: string; target?: string}): string {
  const pieces = c.pieces.map(piece => drawTeachPiece(piece)).join("");
  return `<div class="pieces">${pieces}</div><p class="row">${esc(c.mode)}${c.target ? ` · ${esc(c.target)}` : ""}</p>`;
}

/** Una canción: la regla, las piedras que ya suenan y las que faltan. */
export function drawSong(c: {level: number; length: number; visible: number; rule: {kind: string}}): string {
  const stone = (filled: boolean, i: number) => `<svg viewBox="0 0 18 18" width="18" height="18" role="img"><circle cx="9" cy="9" r="8" fill="${filled ? "#f2c14e" : "none"}" stroke="#8b979d" stroke-width="2"/><text x="9" y="13" font-size="9" text-anchor="middle" fill="${filled ? "#141925" : "#8b979d"}">${filled ? "" : "?"}</text></svg>`;
  const stones = Array.from({length: c.length}, (_, i) => stone(i < c.visible, i)).join("");
  return `<div class="pieces">${stones}</div><p class="row">${esc(c.rule.kind)}</p>`;
}

/**
 * Una maceta del Experimento justo, dibujada: lo que la frase nombra se ve sin leer (AC-194).
 * Color de la maceta, agua (gotas), luz (sol o sombra) y sitio (ventana o estante). El dibujo no
 * escribe ningún valor: si lo escribiera, se podría acertar leyendo en vez de mirando.
 */
export function drawFairPot(name: string, settings: Readonly<Record<string, string>>): string {
  const pot = settings.maceta === "azul" ? "#274f9e" : "#a3342a";
  const drops = settings.agua === "mucho" ? 3 : 1;
  const sun = settings.luz === "sol";
  const shelf = settings.sitio === "estante";
  // El estante va sobre pared clara, como la ventana: si el fondo se oscureciera, cambiar solo el sitio
  // parecería un cambio de luz (aviso de QA del 29/12).
  const place = shelf
    ? `<rect x="6" y="8" width="108" height="98" fill="#f4ecdf"/><rect x="6" y="112" width="108" height="8" rx="2" fill="#c9a97a"/><rect x="6" y="120" width="108" height="12" fill="#e0cba6"/>`
    : `<rect x="8" y="10" width="104" height="86" fill="#cfe4f5"/><rect x="58" y="10" width="5" height="86" fill="#9db8cd"/><rect x="8" y="52" width="104" height="5" fill="#9db8cd"/>`;
  const light = sun
    ? `<circle cx="102" cy="20" r="10" fill="#f2c14e"/>` +
      [0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
        const rad = (deg * Math.PI) / 180;
        return `<line x1="${102 + Math.cos(rad) * 13}" y1="${20 + Math.sin(rad) * 13}" x2="${102 + Math.cos(rad) * 19}" y2="${20 + Math.sin(rad) * 19}" stroke="#f2c14e" stroke-width="2"/>`;
      }).join("")
    : `<path d="M70 8 q16 14 32 0 q-6 20 -32 20 q-8 -10 0 -20" fill="#7d8fa3"/>`;
  // El agua se ve dentro de la maceta: un nivel azul que sube con «mucho».
  const waterTop = settings.agua === "mucho" ? 106 : 120;
  return `<svg viewBox="0 0 120 140" width="120" height="140" role="img" aria-label="maceta ${name}">` +
    `${place}${light}` +
    `<rect x="40" y="84" width="6" height="22" fill="#3f7d3f"/>` +
    `<ellipse cx="43" cy="82" rx="13" ry="7" fill="#4f9b4f"/>` +
    `<path d="M26 104 h68 l-8 34 h-52 z" fill="${pot}"/>` +
    `<rect x="24" y="98" width="72" height="8" rx="2" fill="${pot}"/>` +
    `<path d="M${(26 + 8 * ((waterTop - 104) / 34)).toFixed(1)} ${waterTop} H ${(94 - 8 * ((waterTop - 104) / 34)).toFixed(1)} L 86 138 H 34 Z" fill="#29b6f6"/>` +
    `<line x1="${(26 + 8 * ((waterTop - 104) / 34)).toFixed(1)}" y1="${waterTop}" x2="${(94 - 8 * ((waterTop - 104) / 34)).toFixed(1)}" y2="${waterTop}" stroke="#8ee6ff" stroke-width="3"/>` +
    `${Array.from({ length: drops }, (_, i) => `<circle cx="${42 + i * 16}" cy="${waterTop - 4}" r="2.5" fill="#29b6f6"/>`).join("")}` +
    `</svg>`;
}

/** Las dos macetas del primer caso, una al lado de la otra. */
export function drawFairPair(a: Readonly<Record<string, string>>, b: Readonly<Record<string, string>>): string {
  return `<div class="pieces">${drawFairPot("A", a)}${drawFairPot("B", b)}</div>`;
}

/** Un caso del Experimento justo: las dos macetas de la primera ronda y lo que se pregunta. */
export function drawFair(c: {
  predict: boolean;
  rounds: readonly {open: {a: Readonly<Record<string, string>>; b: Readonly<Record<string, string>>}; ask: {
    why: boolean;
    requires?: {
      changed?: readonly string[];
      changedCount?: number;
      changedNonInfluential?: number;
      alsoChanged?: readonly string[];
      growth?: string;
      attribution?: string;
    };
  }}[];
}): string {
  const round = c.rounds[0]!;
  const requires = round.ask.requires ?? {};
  const parts: string[] = [];
  if (requires.changed?.length) parts.push(`cambia ${requires.changed.join(", ")}`);
  if (requires.changedCount !== undefined) parts.push(`cambia ${requires.changedCount}`);
  if (requires.changedNonInfluential !== undefined) parts.push(`${requires.changedNonInfluential} que no influyen`);
  if (requires.alsoChanged?.length) parts.push(`también ${requires.alsoChanged.join(", ")}`);
  if (requires.growth) parts.push(`responde ${requires.growth}`);
  if (requires.attribution) parts.push(`fue ${requires.attribution}`);
  const ask = `${parts.length ? parts.join("; ") : "sin condición"}${round.ask.why ? " y di por qué" : ""}`;
  return `${drawFairPair(round.open.a, round.open.b)}<p class="row">${esc(ask)}</p>`;
}

/** Un caso de tarjetas: las tarjetas y las piedras que se oyen, se tapan o faltan. */
export function drawIdeas(c: {level: number; cards: readonly unknown[]; spots: readonly string[]}): string {
  const spot = (kind: string) => `<span class="chip ${kind.toLowerCase()}">${esc(kind === "HEARD" ? "suena" : kind === "COVERED" ? "tapada" : kind === "MISSING" ? "falta" : "rota")}</span>`;
  return `<p class="row">${c.cards.length} tarjetas</p><div class="pieces">${c.spots.map(spot).join("")}</div>`;
}
