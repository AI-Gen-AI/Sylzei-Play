import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import torre from "../src/content/torre/voces.json";
import biblioteca from "../src/content/biblioteca/voces.json";

const PUBLIC = new URL("../public", import.meta.url).pathname;
const MANIFEST = new URL("../../../docs/canon/voice-preview-assets.json", import.meta.url).pathname;
const ZONES: Record<string, Record<string, { text: string }>> = { torre, biblioteca };
const TEXTS = { ...ZONES.torre, ...ZONES.biblioteca };
type Entry = { id: string; character: string; text: string; publicPath: string; sha256: string; bytes: number; seconds: number };
type Manifest = { scope: string; credit: string; characters: Record<string, { choice: string; status: string; rights: string }>; assets: Entry[] };
const manifest = (): Manifest => JSON.parse(readFileSync(MANIFEST, "utf8"));
const ids = Object.keys(TEXTS).sort();
const zoneOf = (id: string) => id in ZONES.torre! ? "torre" : "biblioteca";

describe("voces de la Torre y de la Biblioteca", () => {
  it("cada frase tiene su archivo, y no sobra ninguno", () => {
    expect(ids).toHaveLength(Object.values(ZONES).reduce((n, zone) => n + Object.keys(zone).length, 0));
    for (const [zone, texts] of Object.entries(ZONES)) {
      const dir = `${PUBLIC}/assets/voice/${zone}`;
      expect(existsSync(dir) ? readdirSync(dir).sort() : []).toEqual(Object.keys(texts).sort().map((id) => `${id}.mp3`));
    }
  });
  it("el manifiesto describe exactamente lo que se entrega", () => {
    const { assets } = manifest();
    expect(assets.map((a) => a.id).sort()).toEqual(ids);
    for (const a of assets) {
      const file = readFileSync(`${PUBLIC}${a.publicPath}`);
      expect([a.id, a.publicPath, a.text, a.character, a.bytes, a.sha256]).toEqual([
        a.id, `/assets/voice/${zoneOf(a.id)}/${a.id}.mp3`, TEXTS[a.id]!.text, a.id.split("_")[0], file.length, createHash("sha256").update(file).digest("hex"),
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
    // La gran prueba (del 300 en adelante) y la Biblioteca (del 400) se descargan aparte de la aventura.
    const weigh = (block: 0 | 3 | 4) => assets.filter((a) => { const n = Number(a.id.slice(-3)); return (n >= 400 ? 4 : n >= 300 ? 3 : 0) === block; }).reduce((n, a) => n + a.bytes, 0);
    expect(weigh(0)).toBeLessThan(9_000_000);
    expect(weigh(3)).toBeLessThan(4_000_000);
    expect(weigh(4)).toBeLessThan(4_000_000);
    for (const a of assets) { expect(a.bytes).toBeLessThan(150_000); expect(a.seconds).toBeGreaterThan(0.5); expect(a.seconds).toBeLessThan(9); }
  });
});
