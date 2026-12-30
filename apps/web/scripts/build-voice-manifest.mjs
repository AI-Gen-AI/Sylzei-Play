// Describe los audios entregados. Uso, desde la raíz: node apps/web/scripts/build-voice-manifest.mjs
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../../../", import.meta.url);
const ZONES = ["torre", "biblioteca"];
const spoken = ZONES.flatMap((zone) => Object.entries(JSON.parse(readFileSync(new URL(`apps/web/src/content/${zone}/voces.json`, root), "utf8")))
  .map(([id, { text }]) => ({ zone, id, text })));
const BITRATE = 96_000; // Fijo: la duración sale del peso.
const chosen = (choice) => ({ choice, status: "CHOSEN_BY_PRESIDENCIA", rights: "PENDING_4.1.5.03" });

const assets = spoken.sort((a, b) => (a.id < b.id ? -1 : 1)).map(({ zone, id, text }) => {
  const publicPath = `/assets/voice/${zone}/${id}.mp3`;
  const file = readFileSync(new URL(`apps/web/public${publicPath}`, root));
  return {
    id, character: id.split("_")[0], text, publicPath,
    sha256: createHash("sha256").update(file).digest("hex"), bytes: file.length, seconds: Math.round((file.length * 80) / BITRATE) / 10,
  };
});
const manifest = {
  scope: "Solo vista previa privada. Sin autorización de publicación hasta cerrar 4.1.5.03.",
  made: "Voces sintéticas de timbre inventado, con marca de agua inaudible. Programas: VoxCPM2 (Apache-2.0) y Chatterbox Multilingual (MIT).",
  credit: "El acento se ha creado a partir del corpus Sharvard, de la Universidad de Edimburgo (CC BY 3.0), modificado.",
  characters: { max: chosen("Max 1"), nova: chosen("Nova 1"), static: chosen("Static 1"), pixel: chosen("Pixel 1"), nulls: chosen("Nulos 1") },
  assets,
};
writeFileSync(new URL("docs/canon/voice-preview-assets.json", root), `${JSON.stringify(manifest, null, 1)}\n`);
console.log(`${assets.length} audios, ${(assets.reduce((n, a) => n + a.bytes, 0) / 1e6).toFixed(1)} MB`);
