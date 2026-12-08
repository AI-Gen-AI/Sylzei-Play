import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const distDir = new URL("../dist", import.meta.url).pathname;
const FORBIDDEN_TOKENS = ["sylzei_play_dev_sandbox", "__SYLZEI_DEBUG_FORCE_EVOLUTION__"];

function scanDir(dir) {
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    const st = statSync(fullPath);
    if (st.isDirectory()) {
      scanDir(fullPath);
    } else if (fullPath.endsWith(".js")) {
      const content = readFileSync(fullPath, "utf8");
      for (const token of FORBIDDEN_TOKENS) {
        if (content.includes(token)) {
          console.error(`ERROR [S9]: Se detectó símbolo de depuración '${token}' en ${fullPath}`);
          process.exit(1);
        }
      }
    }
  }
}

scanDir(distDir);
console.log("OK [S9]: Bundle de producción verificado sin rutas ni bases de depuración.");
