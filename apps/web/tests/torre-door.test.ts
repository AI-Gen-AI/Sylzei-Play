import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { TrialPhase, TrialState } from "@sylzei/content-schemas";
import { SCENES } from "../src/content/torre/escenas";
import { DOOR, doorLook } from "../src/content/torre/puerta-dibujo";
import { PUERTA } from "../src/content/torre/puerta";
import { TORRE } from "../src/content/torre/guion";

const PUBLIC = new URL("../public", import.meta.url).pathname;
const MANIFEST = new URL("../../../docs/canon/door-preview-assets.json", import.meta.url).pathname;
const at = (phase: TrialPhase, leaf: 1 | 2): TrialState => ({ trialId: PUERTA.id, hero: "nova", phase, seed: 1, dealt: 1, leaf, row: null, board: null, defended: null, offered: false, helped: false });

describe("AC-121: la puerta dibujada cuenta en qué punto está la prueba", () => {
  it("está apagada hasta que llegan los puntos y entonces enciende las doce luces", () => {
    expect(doorLook("CLOSED")).toEqual({ lights: 0, leaves: 0 });
    expect(doorLook("SINGING")).toEqual({ lights: 12, leaves: 0 });
  });
  it("sigue entera durante la primera hoja, aunque su fila se apague", () => {
    for (const phase of ["MEET", "EXAMPLE", "DEFEND", "REVEAL", "TOGETHER", "OUT"] as const) expect(doorLook("SINGING", at(phase, 1)), phase).toEqual({ lights: 12, leaves: 0 });
  });
  it("con la primera hoja abierta quedan seis luces, y no se cierra al fallar", () => {
    for (const phase of ["ALONE", "OFFER", "OUT"] as const) expect(doorLook("SINGING", at(phase, 2)), phase).toEqual({ lights: 6, leaves: 1 });
  });
  it("se abre del todo al acabar la segunda fila y ya no se cierra", () => {
    for (const phase of ["EXPLAIN", "ROOM", "EYES", "DONE"] as const) expect(doorLook("SINGING", at(phase, 2)), phase).toEqual({ lights: 12, leaves: 2 });
    expect(doorLook("CROSSED")).toEqual({ lights: 12, leaves: 2 });
  });
  it("una prueba guardada no enciende una puerta cerrada", () => {
    expect(doorLook("CLOSED", at("ALONE", 2))).toEqual({ lights: 0, leaves: 0 });
  });
});

describe("AC-121: el dibujo encaja en la Torre", () => {
  const { layer, lights, light } = DOOR;
  it("cabe en la lámina y tiene doce luces dentro del arco, sin encimarse", () => {
    expect(layer.x + layer.w).toBeLessThan(100);
    expect(layer.y + layer.h).toBeLessThan(100);
    expect(lights).toHaveLength(12);
    for (const [x, y] of lights) {
      expect(x).toBeGreaterThan(layer.x); expect(x).toBeLessThan(layer.x + layer.w);
      expect(y).toBeGreaterThan(layer.y); expect(y).toBeLessThan(layer.y + layer.h);
    }
    // En píxeles: el resplandor se cruza, pero cada gema se ve suelta.
    const { width, height } = SCENES.torre, px = lights.map(([x, y]) => [(x * width) / 100, (y * height) / 100] as const);
    for (let i = 1; i < 12; i++) expect(Math.hypot(px[i]![0] - px[i - 1]![0], px[i]![1] - px[i - 1]![1])).toBeGreaterThan((light.w * width) / 200);
    // De izquierda a derecha: las seis primeras quedan sobre la hoja que se abre antes.
    for (const [x] of lights.slice(0, 6)) expect(x).toBeLessThan(lights[6]![0]);
  });
  it("el sitio donde se para el héroe está delante de la puerta", () => {
    const spot = TORRE.beats.flatMap((b) => (b.kind === "WALK" && b.place === "torre" ? b.spots : [])).find((s) => s.id === "puerta")!;
    expect(spot.at[0]).toBeGreaterThan(layer.x); expect(spot.at[0]).toBeLessThan(layer.x + layer.w);
    expect(spot.stand[1]).toBeGreaterThan(spot.at[1]);
  });
  it("los archivos son los descritos, no sobra ninguno y pesan menos de 150 KB", () => {
    const m = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, "utf8")) as { status: string; assets: { publicPath: string; bytes: number; sha256: string }[] } : { status: "", assets: [] };
    expect(m.status).toBe("APPROVED_BY_PRESIDENCIA");
    expect(m.assets.map((a) => a.publicPath).sort()).toEqual(readdirSync(`${PUBLIC}/assets/environments/puerta`).map((f) => `/assets/environments/puerta/${f}`).sort());
    expect(m.assets.map((a) => a.publicPath).sort()).toEqual([...Object.values(DOOR.files), DOOR.room.file].sort());
    for (const a of m.assets) {
      const file = readFileSync(`${PUBLIC}${a.publicPath}`);
      expect([a.publicPath, a.bytes, a.sha256]).toEqual([a.publicPath, file.length, createHash("sha256").update(file).digest("hex")]);
    }
    expect(m.assets.reduce((n, a) => n + a.bytes, 0)).toBeLessThan(150_000);
  });
});
