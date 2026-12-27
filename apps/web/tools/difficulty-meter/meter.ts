/**
 * 3.6.7.05 · Medidor de dificultad y jugador automático por niveles.
 *
 * Por familia y nivel: pasos, decisiones, acierto de quien no mira el caso y un caso dibujado.
 * Señala los niveles que bajan dentro de un tramo, con los respiros declarados. No usa la pantalla
 * ni el reloj: mide el motor, que es lo que decide la dificultad.
 */
import type { ChallengeFamily } from "@sylzei/core";

/** Lo que el medidor necesita saber de una familia sin tocar su motor. */
export type Probe<C, S, A> = {
  /** Jugadas legales en un estado: sirve para contar decisiones. */
  actions(c: C, s: S): readonly A[];
  won(c: C, s: S): boolean;
  /** Un intento de quien no mira el caso. */
  firstAttempt(c: C, random: () => number): readonly A[];
};

export type LevelMeasure = {
  level: number;
  steps: number;
  decisions: number;
  answers: number;
  randomWins: number;
  cases: number;
  drawing: string;
};

export type FamilyMeasure = {
  id: string;
  levels: LevelMeasure[];
  /** Niveles cuya puntuación baja respecto del anterior del mismo tramo. */
  drops: number[];
};

export type MeasureOptions = {
  /** Casos por nivel para medir el acierto al azar. */
  cases?: number;
  /** Niveles fáciles a propósito (presentan un gesto nuevo). */
  gentle?: readonly number[];
  /** Un caso dibujado por nivel. */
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
  const levels: LevelMeasure[] = [];
  for (let level = 1; level <= total; level++) {
    const sample = family.parseCase(family.generate(0, level));
    const solution = family.solve(sample);
    // Decisiones: los momentos de la solución en los que había más de una jugada legal.
    let decisions = 0, state = family.start(sample);
    for (const action of solution) {
      if (probe.actions(sample, state).length > 1) decisions++;
      state = family.step(sample, state, action).state;
    }
    let randomWins = 0;
    const random = seeded(0x574253 + level);
    for (let seed = 0; seed < cases; seed++) {
      const c = family.parseCase(family.generate(seed, level));
      let s = family.start(c);
      for (const action of probe.firstAttempt(c, random)) s = family.step(c, s, action).state;
      if (probe.won(c, s)) randomWins++;
    }
    levels.push({
      level, steps: solution.length, decisions, answers: probe.actions(sample, family.start(sample)).length,
      randomWins, cases, drawing: options.draw(sample),
    });
  }
  const gentle = new Set(options.gentle ?? []);
  const drops: number[] = [];
  for (const [index, row] of levels.entries()) {
    if (row.level % 10 === 1 || gentle.has(row.level) || index === 0) continue;
    const before = levels[index - 1]!;
    if (row.steps + row.decisions < before.steps + before.decisions) drops.push(row.level);
  }
  return {id: family.id, levels, drops};
}

const esc = (text: string) => text.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Un tablero de Órdenes y caminos: cajas, meta y salida, con la fila de órdenes puesta. */
export function drawRoute(c: {rows: readonly string[]; initial: readonly string[]}): string {
  const cell = 26, height = c.rows.length * cell, width = Math.max(...c.rows.map(r => r.length)) * cell;
  const marks = c.rows.map((row, y) => [...row].map((value, x) => {
    const at = `x="${x * cell + 2}" y="${y * cell + 2}" width="${cell - 4}" height="${cell - 4}"`;
    if (value === "#") return `<rect ${at} fill="#6b5b4a"/>`;
    if (value === "*") return `<rect ${at} fill="none" stroke="#f2c14e" stroke-width="3"/>`;
    if ("NESW".includes(value)) return `<circle cx="${x * cell + cell / 2}" cy="${y * cell + cell / 2}" r="8" fill="#7fb3d5"/>`;
    return `<rect ${at} fill="none" stroke="#3a4356"/>`;
  }).join(""));
  return `<svg viewBox="0 0 ${width + 4} ${height + 4}" width="${width + 4}" height="${height + 4}" role="img">${marks}</svg><p class="row">${esc(c.initial.join("") || "sin fila")}</p>`;
}

/** Una pieza del Techdomo: forma, color, agujero, tamaño y dibujo, tal como llegan del motor. */
export function drawTeachPiece(piece: {shape?: string; color?: string; hole?: boolean; size?: string; mark?: string}): string {
  const colours: Record<string, string> = {azul: "#5b8dd6", naranja: "#e08a3c", rosa: "#e8a7bd", rojo: "#c8553d", verde: "#6aa84f", amarillo: "#e8c547"};
  const fill = colours[String(piece.color)] ?? "#8a8f98";
  const r = piece.size === "grande" ? 15 : piece.size === "pequeño" ? 9 : 12;
  const body = piece.shape === "cuadrada" ? `<rect x="${20 - r}" y="${20 - r}" width="${2 * r}" height="${2 * r}" fill="${fill}"/>`
    : piece.shape === "triangular" ? `<polygon points="20,${20 - r} ${20 + r},${20 + r} ${20 - r},${20 + r}" fill="${fill}"/>`
    : `<circle cx="20" cy="20" r="${r}" fill="${fill}"/>`;
  const hole = piece.hole ? `<circle cx="20" cy="20" r="3" fill="#141925"/>` : "";
  const mark = piece.mark === "rayas" ? `<path d="M12 26 L28 14" stroke="#141925" stroke-width="2"/>` : "";
  return `<svg viewBox="0 0 40 40" width="40" height="40" role="img">${body}${hole}${mark}</svg>`;
}

export function drawTeach(c: {pieces: readonly {shape?: string; color?: string; hole?: boolean; size?: string; mark?: string}[]; mode: string; target?: string}): string {
  const pieces = c.pieces.map(piece => drawTeachPiece(piece)).join("");
  return `<div class="pieces">${pieces}</div><p class="row">${esc(c.mode)}${c.target ? ` · ${esc(c.target)}` : ""}</p>`;
}
