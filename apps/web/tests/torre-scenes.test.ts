import { cameraFrame, cameraLeft, facingOf, HERO_SPEED, labelPosition } from "../src/adventure/walk-frame";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SCENES, heroHeight, isWalkable, stackOrder } from "../src/content/torre/escenas";
import { staysInWalk, walkRoute } from "../src/adventure/scene-walk";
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


describe("3.4.2.01: walk routes", () => {
  it("routes around a missing corner without cutting through it", () => {
    const scene = { ...SCENES.torre, walk: [[[0, 0], [20, 0], [20, 8], [0, 8]], [[12, 0], [20, 0], [20, 25], [12, 25]]] } as const;
    const from = [2, 2] as const, to = [17, 22] as const;
    expect(staysInWalk(scene, from, to)).toBe(false);
    const path = walkRoute(scene, from, to)!;
    expect(path).not.toBeNull();
    expect(path.length).toBeGreaterThan(2);
    expect(path.at(0)).toEqual(from);
    expect(path.at(-1)).toEqual(to);
    for (let i = 1; i < path.length; i++) expect(staysInWalk(scene, path[i - 1]!, path[i]!)).toBe(true);
    expect(walkRoute(scene, from, [7, 12])).toBeNull();
  });

  it("finds legal routes for 100 deterministic pairs per scene, including a change mid-route", () => {
    let seed = 391;
    const next = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 2 ** 32);
    for (const scene of Object.values(SCENES)) {
      const sample = (): readonly [number, number] => {
        for (let tries = 0; tries < 1000; tries++) {
          const point = [100 * next(), 100 * next()] as const;
          if (isWalkable(scene, point)) return point;
        }
        throw Error("Expected a walkable point");
      };
      for (let i = 0; i < 100; i++) {
        const from = sample(), to = sample(), redirect = sample();
        const path = walkRoute(scene, from, to)!;
        expect(path, `route ${i}`).not.toBeNull();
        expect(path.at(-1)).toEqual(to);
        for (let k = 1; k < path.length; k++) expect(staysInWalk(scene, path[k - 1]!, path[k]!)).toBe(true);
        const first = path[1]!, middle = [(from[0] + first[0]) / 2, (from[1] + first[1]) / 2] as const;
        const changed = walkRoute(scene, middle, redirect)!;
        expect(changed).not.toBeNull();
        expect(changed.at(-1)).toEqual(redirect);
        for (let k = 1; k < changed.length; k++) expect(staysInWalk(scene, changed[k - 1]!, changed[k]!)).toBe(true);
      }
    }
  });
});


describe("walking scene presentation", () => {
  it("uses the facing of each segment and preserves it when stopped", () => {
    expect(facingOf([4,6],[2,6],"derecha")).toBe("izquierda");
    expect(facingOf([2,6],[4,7],"izquierda")).toBe("derecha");
    expect(facingOf([4,7],[4,5],"derecha")).toBe("arriba");
    expect(facingOf([4,5],[4,8],"arriba")).toBe("abajo");
    expect(facingOf([4,5],[4,5],"derecha")).toBe("derecha");
  });
  it("takes ~400ms to settle, limits per-frame camera displacement and snaps with reduced motion", () => {
    const shifts: number[] = [0];
    for (let i=0;i<25;i++) shifts.push(cameraFrame(shifts.at(-1)!, 140, 16, false));
    expect(Math.max(...shifts.slice(1).map((x,i) => x - shifts[i]!))).toBeLessThanOrEqual(19);
    expect(shifts.at(-1)).toBeGreaterThan(137);
    expect(cameraFrame(0,140,16,true)).toBe(140);
    expect(cameraLeft(200, 850, 320, 1050)).toBeLessThan(200);
    expect(HERO_SPEED*1000).toBe(15);
  });
  it("drops offscreen labels and only shows the current target as an edge arrow", () => {
    const viewport = { width: 320, height: 508 };
    expect(labelPosition([-10,100],viewport,[],false)).toBeNull();
    expect(labelPosition([-10,100],viewport,[],true)).toMatchObject({side:"left",width:44,x:30});
    expect(labelPosition([330,100],viewport,[],true)).toMatchObject({side:"right",width:44,x:290});
  });
});
