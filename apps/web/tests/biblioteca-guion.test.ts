import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "vitest";
import { linesIn } from "@sylzei/content-schemas";
import { ZonePackSchema } from "../../../packages/content-schemas/src/zone.schema";
import { JOURNEY_POLICY, ROUTES, sparksTotal } from "@sylzei/core";
import { BIBLIOTECA_CHALLENGES, BIBLIOTECA_STORY, BIBLIOTECA_VOICES } from "../src/content/biblioteca/guion.js";
import voces from "../src/content/biblioteca/voces.json";

/** Paquete mínimo para probar los topes de la zona sin inventar arte. */
function pack(challenges: readonly { familyId: string; caseId: string }[]) {
  return {
    formatVersion: 1 as const,
    id: "biblioteca",
    scenes: {},
    places: { biblioteca: { kind: "map" as const } },
    cast: ["max", "nova"],
    story: BIBLIOTECA_STORY,
    challenges: [...challenges],
    voices: BIBLIOTECA_VOICES,
    opens: [],
  };
}

test("el guion es el aprobado: los momentos y su orden", () => {
  assert.deepEqual(BIBLIOTECA_STORY.beats.map((beat) => beat.id), [
    "llegada", "sala", "carrito",
    "pagina-1", "pagina-2", "pagina-3", "pagina-4",
    "flechas-de-nadie", "que-hacemos", "se-para", "las-seguimos",
    "pagina-5", "pagina-6", "pregunta", "el-cuento", "fin",
  ]);
  assert.equal(BIBLIOTECA_STORY.title, "El cuento de las seis páginas");
  assert.equal(BIBLIOTECA_STORY.start, "llegada");
});

/** La tabla que aprobó Presidencia: cada frase dicha, en su orden. Las opciones se leen, no se dicen. */
function approvedLines(): string[] {
  const doc = readFileSync(new URL("../../../docs/specs/v0.7/biblioteca-guion.md", import.meta.url), "utf8");
  const table = doc.slice(doc.indexOf("| Momento | Tipo | Quién | Frase |")).split("\n\n")[0]!;
  return table.split("\n").slice(2).flatMap((row) => {
    const [, , , who, text] = row.split("|").map((cell) => cell.trim());
    if (who === "Opción buena") return [];
    if (who === "Opción") { const reply = text!.match(/→ «(.+)»$/); return reply ? [reply[1]!] : []; }
    return [text!];
  });
}

test("cada frase es la aprobada, no sobra ni falta ninguna, y su voz lleva el número de su orden en la tabla", () => {
  const approved = approvedLines();
  assert.equal(approved.length, 45);
  const said = BIBLIOTECA_STORY.beats.flatMap(linesIn).map((line) => ({ text: line.text, voice: line.voice }));
  const byOrder = said.sort((a, b) => (a.voice as { nova: string }).nova.localeCompare((b.voice as { nova: string }).nova));
  assert.deepEqual(byOrder.map(({ text }) => text), approved);
  assert.deepEqual(byOrder.map(({ voice }) => voice), approved.map((_, i) => ({ nova: `nova_n${401 + 2 * i}`, max: `max_m${402 + 2 * i}` })));
});

test("seis páginas, seis retos de Órdenes y caminos, en el orden en que se juegan", () => {
  const retos = BIBLIOTECA_STORY.beats.flatMap((beat) => beat.kind === "CHALLENGE" ? [`${beat.familyId}:${beat.caseId}`] : []);
  assert.deepEqual(retos, BIBLIOTECA_CHALLENGES.map(({ familyId, caseId }) => `${familyId}:${caseId}`));
  assert.equal(retos.length, 6);
  // Cada caso declarado tiene su tablero de verdad en la familia.
  for (const { familyId, caseId } of BIBLIOTECA_CHALLENGES) {
    assert.equal(familyId, "routes");
    const level = Number(caseId.split(".")[1]);
    assert.ok(ROUTES[level - 1], `la familia no tiene el caso ${caseId}`);
  }
});

test("AC-182: un reto que la historia cuenta y la zona no declara se rechaza en su momento", () => {
  const completo = ZonePackSchema.safeParse(pack(BIBLIOTECA_CHALLENGES));
  assert.equal(completo.success, true, completo.success ? "" : JSON.stringify(completo.error.issues));

  const falta = ZonePackSchema.safeParse(pack(BIBLIOTECA_CHALLENGES.filter(({ caseId }) => caseId !== "biblioteca.4")));
  assert.equal(falta.success, false);
  const issue = falta.error!.issues.find((item) => item.path.join(".") === "story.beats.6");
  assert.ok(issue, `se esperaba el aviso en el momento del tablero 4: ${JSON.stringify(falta.error!.issues)}`);
  assert.match(issue.message, /routes:biblioteca\.4/);
});

test("los puntos son los de la tabla aprobada, una vez cada uno", () => {
  // Tabla aprobada (biblioteca-guion.md, «Puntos»): la nota descubre; 2 y 4 construyen;
  // 3 y 5 reparan; 6 construye; seguir las flechas descubre; la pregunta enseña.
  const esperado: Record<string, [string, number]> = {
    "nota": ["DISCOVER", 5],
    "pagina-2": ["BUILD", 25], "pagina-3": ["REPAIR", 30], "pagina-4": ["BUILD", 25],
    "pagina-5": ["REPAIR", 30], "pagina-6": ["BUILD", 25],
    "las-seguimos": ["DISCOVER", 5], "pregunta": ["TEACH", 15],
  };
  const pagos = BIBLIOTECA_STORY.beats.flatMap((beat) => {
    const propios = "award" in beat && beat.award ? [[beat.id, beat.award] as const] : [];
    const sitios = beat.kind === "WALK" ? beat.spots.flatMap((spot) => spot.award ? [[spot.id, spot.award] as const] : []) : [];
    const opciones = beat.kind === "CHOICE" ? beat.options.flatMap((option) => option.award ? [[beat.id, option.award] as const] : []) : [];
    return [...propios, ...sitios, ...opciones];
  });
  for (const [id, award] of pagos) {
    const clave = id === "que-hacemos" ? "las-seguimos" : id;
    const fila = esperado[clave];
    assert.ok(fila, `paga algo que la tabla no dice: ${clave}`);
    assert.equal(award.kind, fila[0], `${clave}: tipo de premio`);
    assert.equal(sparksTotal(JOURNEY_POLICY.award[award.kind]!), fila[1], `${clave}: chispas`);
  }
  assert.equal(pagos.length, Object.keys(esperado).length, "pagan justo los momentos de la tabla");
  const meritos = pagos.map(([, award]) => award.meritKey);
  assert.equal(new Set(meritos).size, meritos.length, "dos momentos pagan el mismo merito");
  const ejemplo = BIBLIOTECA_STORY.beats.find((beat) => beat.id === "pagina-1");
  assert.ok(ejemplo?.kind === "CHALLENGE" && !ejemplo.award, "el ejemplo no paga");
});

test("las voces de estas frases son un bloque reservado y cada una tiene su grabación, con el mismo texto", () => {
  const ids = BIBLIOTECA_STORY.beats.flatMap(linesIn).flatMap((line) =>
    typeof line.voice === "string" ? [line.voice] : [line.voice.nova, line.voice.max]);
  assert.ok(ids.length > 0);
  for (const id of ids) assert.match(id, /^(nova_n|max_m)4\d\d$/, `${id} se sale del bloque reservado`);
  assert.equal(new Set(ids).size, ids.length, "dos frases comparten voz");
  assert.deepEqual(Object.keys(BIBLIOTECA_VOICES).sort(), [...ids].sort());
  for (const line of BIBLIOTECA_STORY.beats.flatMap(linesIn)) for (const id of Object.values(line.voice as object) as string[]) {
    assert.equal((voces as Record<string, { text: string }>)[id]?.text, line.text, `${id} no dice lo que pone el guion`);
    assert.equal(BIBLIOTECA_VOICES[id], `/assets/voice/biblioteca/${id}.mp3`);
  }
});

test("ninguna frase pasa de 16 palabras, que es lo que cabe en un globo", () => {
  for (const line of BIBLIOTECA_STORY.beats.flatMap(linesIn)) {
    const words = line.text.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
    assert.ok(words <= 16, `${words} palabras: ${line.text}`);
  }
});
