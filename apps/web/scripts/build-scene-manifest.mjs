// Describe las capas entregadas. Uso, desde la raíz: node apps/web/scripts/build-scene-manifest.mjs
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../../../", import.meta.url);
const scenes = JSON.parse(readFileSync(new URL("apps/web/src/content/torre/escenas.json", root), "utf8"));
const source = (sourceName, driveId, sourceSha256) => ({
  sourceName, sourceDriveUrl: `https://drive.google.com/file/d/${driveId}/view`, sourceSha256, status: "APPROVED_BY_PRESIDENCIA",
});
const assets = Object.entries(scenes).flatMap(([scene, { layers }]) => layers.map(({ id }) => {
  const publicPath = `/assets/environments/${scene}/${id}.webp`, file = readFileSync(new URL(`apps/web/public${publicPath}`, root));
  return { publicPath, sha256: createHash("sha256").update(file).digest("hex"), bytes: file.length };
}));
writeFileSync(new URL("docs/canon/scene-layers-preview-assets.json", root), `${JSON.stringify({
  scope: "Solo vista previa privada. Sin autorización de publicación.",
  made: "Recorte de láminas existentes con SAM (Apache-2.0) y PyMatting (MIT). Lo que tapaban los objetos se ha rellenado con LaMa (Apache-2.0): ese relleno no es canon y casi nunca se ve.",
  scenes: {
    torre: source("SYL-TOR-09_Torre_Sendero.jpg", "1v7246D93bvdoNP-BFbjsm61Zoa03VhlQ", "ba829c707d03f3411252c63fee95f7ef0490b9fdff68434d21b86857df4ce37c"),
    jardines: source("SYL-JAR-01_Jardines_Semilla_Maestra.jpg", "1QpX5foWYIpNKOvXhTIs7R12Re0w2v_Cj", "13f9523bfda76d89fe04a11326200edb4fdf3ec63dd2a5ae04845f09bb05a7b8"),
  },
  assets,
}, null, 1)}\n`);
console.log(`${assets.length} capas, ${Math.round(assets.reduce((n, a) => n + a.bytes, 0) / 1000)} KB`);
