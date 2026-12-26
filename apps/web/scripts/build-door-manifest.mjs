// Describe los dibujos de la puerta. Uso, desde la raíz: node apps/web/scripts/build-door-manifest.mjs
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";

const root = new URL("../../../", import.meta.url), folder = new URL("apps/web/public/assets/environments/puerta/", root);
const assets = readdirSync(folder).sort().map((name) => {
  const file = readFileSync(new URL(name, folder));
  return { publicPath: `/assets/environments/puerta/${name}`, sha256: createHash("sha256").update(file).digest("hex"), bytes: file.length };
});
writeFileSync(new URL("docs/canon/door-preview-assets.json", root), `${JSON.stringify({
  scope: "Solo vista previa privada. Sin autorización de publicación.",
  made: "Dibujado con código por Dirección (Claude) sobre la puerta de la lámina SYL-TOR-09, ya aprobada. La sala es esa misma puerta con luz de noche.",
  status: "APPROVED_BY_PRESIDENCIA",
  approvedOn: "2026-12-26",
  assets,
}, null, 1)}\n`);
console.log(`${assets.length} dibujos, ${Math.round(assets.reduce((n, a) => n + a.bytes, 0) / 1000)} KB`);
