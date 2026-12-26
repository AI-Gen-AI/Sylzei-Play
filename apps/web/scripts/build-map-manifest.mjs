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
  made: "Edificios recortados con SAM (Apache-2.0) y PyMatting (MIT). El mundo es la lámina de Presidencia, recortada 11 px de alto y pasada a webp.",
  notCanon: "La lámina del mundo es nueva y se hizo para el juego a partir de SYL-NEX-01. La punta de la Torre no sale en la lámina y se ha completado. El Techdomo es un recorte de su entrada: no hay lámina de su exterior.",
  sources: [
    // Copia recibida en la conversación con Dirección. Si aparece un original más grande, se cambia aquí.
    { usedFor: "mundo", sourceName: "301021298_1798247657087943.jpeg", madeFrom: "SYL-NEX-01", sourceSha256: "e0a77bcb3da15c6f259aaba4e5c9f2ecee57568b0cd8057bb4b2cd9fea0a96e0", status: "PROVIDED_BY_PRESIDENCIA" },
    source("torre", "SYL-TOR-01_Torre_Semilla_Maestra.jpg", "1YDr5O1nBSiAIx-SiLESixNIdHaHyqhPn", "394b2555942610b2cd77db83e857b821e880a8761e8955843f8875dcaafabebd"),
    source("techdomo", "SYL-TEC-05_Techdomo_Entrada_Fuera.jpg", "1wLkKrLgwOYUNk6E8ULT5Lg0zPyp-j34S", "1f436a6800580b867eb1ae2823e833d56a90f57ee898183a7dd369986839afba"),
    source("jardines", "SYL-JAR-01_Jardines_Semilla_Maestra.jpg", "1QpX5foWYIpNKOvXhTIs7R12Re0w2v_Cj", "13f9523bfda76d89fe04a11326200edb4fdf3ec63dd2a5ae04845f09bb05a7b8"),
  ],
  assets,
}, null, 1)}\n`);
console.log(`${assets.length} dibujos, ${Math.round(assets.reduce((n, a) => n + a.bytes, 0) / 1000)} KB`);
