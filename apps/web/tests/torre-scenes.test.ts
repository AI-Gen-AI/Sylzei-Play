import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SCENES, heroHeight, isWalkable, stackOrder } from "../src/content/torre/escenas";
import { TORRE } from "../src/content/torre/guion";

const PUBLIC = new URL("../public", import.meta.url).pathname;
const MANIFEST = new URL("../../../docs/canon/scene-layers-preview-assets.json", import.meta.url).pathname;
type Entry = { publicPath: string; sha256: string; bytes: number };
const manifest = (): { scope: string; scenes: Record<string, { sourceDriveUrl: string; sourceSha256: string; status: string }>; assets: Entry[] } => JSON.parse(readFileSync(MANIFEST, "utf8"));
const scenes = Object.entries(SCENES);

describe("fondos por capas", () => {
  it("cada escena tiene fondo lejano, suelo, primer plano y objetos sueltos, en ese orden", () => {
    for (const [id, s] of scenes) {
      expect([id, ...s.layers.slice(0, 2).map((l) => l.plane)]).toEqual([id, "far", "ground"]);
      expect(s.layers.filter((l) => l.plane === "near").length).toBeGreaterThanOrEqual(2);
      expect(s.layers.filter((l) => l.plane === "object").length).toBeGreaterThanOrEqual(3);
      for (const l of s.layers) {
        expect(l.x >= 0 && l.y >= 0 && l.x + l.w <= 100.01 && l.y + l.h <= 100.01, `${id}/${l.id} se sale`).toBe(true);
        // El pie del objeto está dentro del propio dibujo: con él se decide quién tapa a quién.
        expect(l.plane === "object", `${id}/${l.id}`).toBe(l.base !== undefined);
        if (l.base !== undefined) expect(l.base > l.y && l.base <= l.y + l.h + 1.5, `${id}/${l.id} pisa en ${l.base}`).toBe(true);
      }
    }
  });
  it("el héroe pasa por detrás de lo que está delante y por delante de lo que está detrás", () => {
    for (const [id, objectId, behind, front] of [["torre", "carteles", [52, 63], [50, 90]], ["jardines", "arco", [82, 46], [80, 56]]] as const) {
      const scene = SCENES[id], object = scene.layers.find((l) => l.id === objectId)!;
      for (const p of [behind, front]) expect(isWalkable(scene, p), `${id} ${p}`).toBe(true);
      expect(stackOrder({ y: behind[1] })).toBeLessThan(stackOrder(object));
      expect(stackOrder({ y: front[1] })).toBeGreaterThan(stackOrder(object));
      expect(stackOrder(scene.layers.find((l) => l.plane === "near")!)).toBeGreaterThan(stackOrder({ y: 100 }));
    }
  });
  it("todos los sitios donde el guion para al héroe son suelo", () => {
    for (const b of TORRE.beats) if (b.kind === "WALK" && b.place in SCENES)
      for (const spot of b.spots) expect(isWalkable(SCENES[b.place as keyof typeof SCENES], spot.stand), `${b.id}/${spot.id}`).toBe(true);
  });
  it("ningún objeto tapa al héroe donde se para", () => {
    for (const b of TORRE.beats) if (b.kind === "WALK" && b.place in SCENES) for (const { id, stand: [x, y] } of b.spots) {
      const over = SCENES[b.place as keyof typeof SCENES].layers.filter((l) => l.base !== undefined && l.base > y && l.x < x && x < l.x + l.w && l.y < y);
      expect([`${b.id}/${id}`, over.map((l) => l.id)]).toEqual([`${b.id}/${id}`, []]);
    }
  });
  it("el héroe se ve más pequeño cuanto más lejos está", () => {
    for (const [id, s] of scenes) {
      const ys = s.walk.flat().map(([, y]) => y), far = Math.min(...ys), near = Math.max(...ys);
      expect(heroHeight(s, far)).toBeLessThan(heroHeight(s, near));
      // Ni en el punto más lejano al que se llega deja de verse bien.
      expect(heroHeight(s, far), `${id} en ${far}`).toBeGreaterThan(8);
    }
  });
  it("los archivos son los descritos, no sobra ninguno y pesan poco", () => {
    const { assets, scenes: origin } = manifest();
    const expected = scenes.flatMap(([id, s]) => s.layers.map((l) => `/assets/environments/${id}/${l.id}.webp`)).sort();
    expect(assets.map((a) => a.publicPath).sort()).toEqual(expected);
    for (const [id, s] of scenes) {
      const dir = `${PUBLIC}/assets/environments/${id}`;
      expect(existsSync(dir) ? readdirSync(dir).length : 0).toBe(s.layers.length);
      expect(origin[id]!.sourceDriveUrl).toContain("drive.google.com");
      expect(origin[id]!.status).toBe("APPROVED_BY_PRESIDENCIA");
      // Lo que se descarga para entrar en una escena.
      expect(assets.filter((a) => a.publicPath.includes(`/${id}/`)).reduce((n, a) => n + a.bytes, 0)).toBeLessThan(900_000);
    }
    for (const a of assets) {
      const file = readFileSync(`${PUBLIC}${a.publicPath}`);
      expect([a.publicPath, a.bytes, a.sha256]).toEqual([a.publicPath, file.length, createHash("sha256").update(file).digest("hex")]);
    }
  });
});
