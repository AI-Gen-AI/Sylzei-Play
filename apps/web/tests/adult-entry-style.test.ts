import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// AC-189 / revisión del 28/12: la entrada «Para adultos» se pinta en la cabecera,
// que carga global.css. Si su estilo vive en la hoja de la zona (perezosa), el
// botón sale gris hasta que alguien abre la zona. Esta prueba lo impide.
const read = (relative: string) => readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");

describe("AC-189: el estilo de la entrada viaja con la cabecera", () => {
  it("global.css define la entrada del menú", () => {
    expect(read("../src/styles/global.css")).toContain(".site-nav__adults");
  });

  it("la hoja de la zona ya no es la dueña de ese estilo", () => {
    expect(read("../src/screens/adults/adult-zone.css")).not.toContain(".site-nav__adults {");
  });
});
