import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { WORLD, routeBetween, spotOf, type PlaceId } from "../src/content/torre/mapa";
import { TORRE } from "../src/content/torre/guion";

const PUBLIC = new URL("../public", import.meta.url).pathname;
const MANIFEST = new URL("../../../docs/canon/world-map-preview-assets.json", import.meta.url).pathname;
const places = Object.entries(WORLD.places);

describe("mapa del mundo a escala", () => {
  it("el héroe se ve pequeño junto a los edificios", () => {
    const heights = places.flatMap(([, p]) => p.figure ? [p.figure.h] : []);
    expect(heights.length).toBe(3);
    for (const h of heights) expect(h / WORLD.heroHeight).toBeGreaterThan(2);
    expect(WORLD.places.torre.figure!.h / WORLD.heroHeight).toBeGreaterThan(5);
  });
  it("cada edificio conserva la proporción de su dibujo y cabe en el mapa", () => {
    for (const [id, { figure: f }] of places) if (f) {
      expect((f.w * WORLD.width) / (f.h * WORLD.height), id).toBeCloseTo(f.ratio, 2);
      expect(f.x >= 0 && f.y >= 0 && f.x + f.w <= 100 && f.y + f.h <= 100, id).toBe(true);
    }
  });
  it("los edificios no se pisan entre sí ni se tapan unos a otros", () => {
    const figures = places.flatMap(([id, p]) => p.figure ? [{ id, ...p.figure }] : []);
    for (const a of figures) for (const b of figures) if (a.id < b.id)
      expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${a.id} y ${b.id}`).toBe(true);
  });
  it("el héroe se para al lado del edificio y por delante, nunca detrás", () => {
    for (const [id, p] of places) if (p.figure) expect(p.stand[1], id).toBeGreaterThan(p.figure.y + p.figure.h);
  });
  it("va de un sitio a otro por el camino dibujado, pasando por los intermedios y en los dos sentidos", () => {
    const go = routeBetween("ciudadela", "jardines"), back = routeBetween("jardines", "ciudadela");
    expect(go[0]).toEqual(spotOf("ciudadela"));
    expect(go.at(-1)).toEqual(spotOf("jardines"));
    for (const stop of ["techdomo", "torre"] as const) expect(go).toContainEqual(spotOf(stop));
    expect(back).toEqual([...go].reverse());
    for (let i = 1; i < go.length; i++) expect(Math.hypot(go[i]![0] - go[i - 1]![0], go[i]![1] - go[i - 1]![1])).toBeLessThan(5);
    expect(routeBetween("torre", "torre")).toEqual([spotOf("torre")]);
  });
  it("todo sitio al que lleva el guion desde el mapa está en el mapa, y el héroe se para en el mismo punto", () => {
    const spots = TORRE.beats.flatMap((b) => b.kind === "WALK" && b.place === "mapa" ? b.spots : []);
    expect(spots.length).toBeGreaterThan(0);
    for (const s of spots) expect([s.id, s.stand]).toEqual([s.id, WORLD.places[s.id as PlaceId]?.stand]);
  });
  it("lo que falta por descubrir no enseña su nombre, y cada sitio tiene una pista distinta", () => {
    expect(WORLD.unknown.length).toBe(8);
    for (const u of WORLD.unknown) expect(u.hint).not.toContain(u.name);
    expect(new Set(WORLD.unknown.map((u) => u.hint)).size).toBe(WORLD.unknown.length);
  });
  it("los archivos son los descritos, no sobra ninguno y pesan menos de 1,2 MB", () => {
    const manifest = JSON.parse(readFileSync(MANIFEST, "utf8")) as { sources: { usedFor: string; status: string; sourceSha256: string }[]; assets: { publicPath: string; sha256: string; bytes: number }[] };
    const expected = ["mundo", ...places.flatMap(([id, p]) => p.figure ? [id] : [])].map((n) => `${n}.webp`).sort();
    expect(readdirSync(`${PUBLIC}/assets/environments/mapa`).sort()).toEqual(expected);
    expect(manifest.assets.map((a) => a.publicPath.split("/").at(-1)).sort()).toEqual(expected);
    for (const a of manifest.assets) {
      const file = readFileSync(`${PUBLIC}${a.publicPath}`);
      expect([a.publicPath, a.bytes, a.sha256]).toEqual([a.publicPath, file.length, createHash("sha256").update(file).digest("hex")]);
    }
    expect(manifest.assets.reduce((n, a) => n + a.bytes, 0)).toBeLessThan(1_200_000);
    for (const s of manifest.sources) expect([s.status, s.sourceSha256.length]).toEqual([s.usedFor === "mundo" ? "PROVIDED_BY_PRESIDENCIA" : "APPROVED_BY_PRESIDENCIA", 64]);
  });
});
