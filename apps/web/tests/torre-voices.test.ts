import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import voces from "../src/content/torre/voces.json";

const PUBLIC = new URL("../public", import.meta.url).pathname;
const DIR = `${PUBLIC}/assets/voice/torre`;
const MANIFEST = new URL("../../../docs/canon/voice-preview-assets.json", import.meta.url).pathname;
const TEXTS = voces as Record<string, { text: string }>;
type Entry = { id: string; character: string; text: string; publicPath: string; sha256: string; bytes: number; seconds: number };
type Manifest = { scope: string; credit: string; characters: Record<string, { choice: string; status: string; rights: string }>; assets: Entry[] };
const manifest = (): Manifest => JSON.parse(readFileSync(MANIFEST, "utf8"));
const ids = Object.keys(TEXTS).sort();

describe("voces de la Torre", () => {
  it("cada frase tiene su archivo, y no sobra ninguno", () => {
    expect(existsSync(DIR) ? readdirSync(DIR).sort() : []).toEqual(ids.map((id) => `${id}.mp3`));
  });
  it("el manifiesto describe exactamente lo que se entrega", () => {
    const { assets } = manifest();
    expect(assets.map((a) => a.id).sort()).toEqual(ids);
    for (const a of assets) {
      const file = readFileSync(`${PUBLIC}${a.publicPath}`);
      expect([a.id, a.publicPath, a.text, a.character, a.bytes, a.sha256]).toEqual([
        a.id, `/assets/voice/torre/${a.id}.mp3`, TEXTS[a.id]!.text, a.id.split("_")[0], file.length, createHash("sha256").update(file).digest("hex"),
      ]);
    }
  });
  it("cada voz está elegida y dice qué falta para usarla fuera de la prueba privada", () => {
    const { characters, credit, assets } = manifest();
    expect(Object.keys(characters).sort()).toEqual([...new Set(assets.map((a) => a.character))].sort());
    for (const c of Object.values(characters)) expect([c.status, c.rights]).toEqual(["CHOSEN_BY_PRESIDENCIA", "PENDING_4.1.5.03"]);
    expect(credit).toContain("Sharvard");
  });
  it("pesan poco y ninguna frase se hace larga", () => {
    const { assets } = manifest();
    // La gran prueba (del 300 en adelante) se descarga aparte de la aventura.
    const weigh = (trial: boolean) => assets.filter((a) => Number(a.id.slice(-3)) >= 300 === trial).reduce((n, a) => n + a.bytes, 0);
    expect(weigh(false)).toBeLessThan(9_000_000);
    expect(weigh(true)).toBeLessThan(4_000_000);
    for (const a of assets) { expect(a.bytes).toBeLessThan(150_000); expect(a.seconds).toBeGreaterThan(0.5); expect(a.seconds).toBeLessThan(9); }
  });
});
