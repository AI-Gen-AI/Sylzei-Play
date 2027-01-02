// Une las capturas de varias pasadas (una por tamaño) en una sola hoja, sin servicio externo.
import {readdir, writeFile} from "node:fs/promises";
import {join, relative} from "node:path";
import {evidenceSheet} from "./evidence-sheet.mjs";

const [root, title] = process.argv.slice(2);
if (!root) throw Error("uso: node merge-evidence.mjs <carpeta> [título]");

async function walk(dir) {
  const entries = await readdir(dir, {withFileTypes: true});
  const files = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...await walk(path));
    else if (/^[a-z0-9-]+\.png$/.test(entry.name)) files.push(relative(root, path));
  }
  return files;
}

const files = (await walk(root)).sort();
await writeFile(join(root, "index.html"), evidenceSheet(files, title ?? "Taller Sylzei · jugador automático"));
console.log(`${files.length} capturas · ${join(root, "index.html")}`);
