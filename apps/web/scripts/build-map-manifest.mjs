// Describe los dibujos del mapa. Uso, desde la raíz: node apps/web/scripts/build-map-manifest.mjs
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";

const root = new URL("../../../", import.meta.url), folder = "/assets/environments/mapa";
const source = (usedFor, sourceName, driveId, sourceSha256) => ({
  usedFor, sourceName, sourceDriveUrl: `https://drive.google.com/file/d/${driveId}/view`, sourceSha256, status: "APPROVED_BY_PRESIDENCIA",
});
const assets = readdirSync(new URL(`apps/web/public${folder}`, root)).sort().map((name) => {
  const file = readFileSync(new URL(`apps/web/public${folder}/${name}`, root));
  return { publicPath: `${folder}/${name}`, sha256: createHash("sha256").update(file).digest("hex"), bytes: file.length };
});
writeFileSync(new URL("docs/canon/world-map-preview-assets.json", root), `${JSON.stringify({
  scope: "Solo vista previa privada. Sin autorización de publicación.",
  made: "Edificios recortados con SAM (Apache-2.0) y PyMatting (MIT). El mapa se ha ampliado al doble con Swin2SR (Apache-2.0).",
  notCanon: "Se han quitado los rótulos pintados y tapado su hueco con LaMa (Apache-2.0) y con bosque del propio mapa. La punta de la Torre no sale en la lámina y se ha completado. El Techdomo es un recorte de su entrada: no hay lámina de su exterior.",
  sources: [
    source("mundo", "SYL-NEX-01_Nexo_del_Saber_Panoramica_Maestra_V1_APROBADA.png", "1AcQNuePVVQFvMGp3w056AIMSDmPN1TXJ", "30c64373cfab4bd655f1eac64fe5ea598a46130520515ba76a037b2464e5ad70"),
    source("torre", "SYL-TOR-01_Torre_Semilla_Maestra.jpg", "1YDr5O1nBSiAIx-SiLESixNIdHaHyqhPn", "394b2555942610b2cd77db83e857b821e880a8761e8955843f8875dcaafabebd"),
    source("techdomo", "SYL-TEC-05_Techdomo_Entrada_Fuera.jpg", "1wLkKrLgwOYUNk6E8ULT5Lg0zPyp-j34S", "1f436a6800580b867eb1ae2823e833d56a90f57ee898183a7dd369986839afba"),
    source("jardines", "SYL-JAR-01_Jardines_Semilla_Maestra.jpg", "1QpX5foWYIpNKOvXhTIs7R12Re0w2v_Cj", "13f9523bfda76d89fe04a11326200edb4fdf3ec63dd2a5ae04845f09bb05a7b8"),
  ],
  assets,
}, null, 1)}\n`);
console.log(`${assets.length} dibujos, ${Math.round(assets.reduce((n, a) => n + a.bytes, 0) / 1000)} KB`);
