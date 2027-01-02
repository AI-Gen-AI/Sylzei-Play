import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
// @ts-expect-error El lanzador de Chrome es JavaScript sin tipos.
import { devToolsPort } from "../scripts/devtools-port.mjs";

let dir: string, file: string;
beforeEach(async () => { dir = await mkdtemp(join(tmpdir(), "sylzei-port-")); file = join(dir, "DevToolsActivePort"); });
afterEach(() => rm(dir, { recursive: true, force: true }));

describe("puerto de Chrome en las pruebas (1.1.4.02)", () => {
  it("espera si Chrome ya ha creado el archivo, pero aún no ha escrito el puerto", async () => {
    await writeFile(file, "");
    const port = devToolsPort(file, { every: 5 });
    setTimeout(() => void writeFile(file, "45515\n/devtools/browser/prueba"), 30);
    expect(await port).toBe("45515");
  });
  it("no acepta un puerto a medio escribir", async () => {
    await writeFile(file, "455");
    const port = devToolsPort(file, { every: 5 });
    setTimeout(() => void writeFile(file, "45515\n/devtools/browser/prueba"), 30);
    expect(await port).toBe("45515");
  });
  it("deja de esperar si Chrome se ha cerrado o se agota el plazo", async () => {
    expect(await devToolsPort(file, { every: 5, alive: () => false })).toBeNull();
    expect(await devToolsPort(file, { every: 1, tries: 3 })).toBeNull();
  });
});
