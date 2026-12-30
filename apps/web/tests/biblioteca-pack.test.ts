import assert from "node:assert/strict";
import { test } from "vitest";
import { ROUTES } from "@sylzei/core";
import { startGrayZone } from "../src/zones/gray-zone-session.js";
import { zones } from "../src/zones/registry.js";

test("la zona de la Biblioteca se carga y solo avisa de las voces que faltan", async () => {
  // `load` es el camino del juego: si un punto queda fuera del suelo o falta un reto, revienta aquí.
  await zones.load("biblioteca");
  const { pack, warnings } = await zones.inspect("biblioteca");
  assert.equal(pack.id, "biblioteca");
  assert.equal(pack.story.beats.length, 16);
  // Todavía no hay grabaciones: cada frase avisa y ninguna se declara de más.
  assert.ok(warnings.length > 0);
  for (const warning of warnings) assert.equal(warning.code, "MISSING_VOICE", `${warning.code}: ${warning.message}`);
  assert.equal(warnings.filter((warning) => warning.code === "UNUSED_VOICE").length, 0);
});

test("los seis retos de la zona son los seis tableros de Órdenes y caminos", async () => {
  const pack = await zones.load("biblioteca");
  assert.equal(pack.challenges.length, 6);
  for (const { familyId, caseId } of pack.challenges) {
    assert.equal(familyId, "routes");
    const level = Number(caseId.split(".")[1]);
    assert.ok(ROUTES[level - 1], `falta el caso ${caseId} en la familia`);
  }
});

test("la sesion retoma el punto guardado y devuelve el estado para guardarlo", async () => {
  const pack = await zones.load("biblioteca");
  const saved = { scriptId: pack.story.id, contentVersion: pack.story.contentVersion, hero: "max" as const,
    beatId: "pagina-3", visited: [], board: null, opened: [], finished: false };
  const zone = startGrayZone(pack, "max", saved);
  assert.equal(zone.read().beatId, "pagina-3");
  assert.equal(zone.state().beatId, "pagina-3");
  // Y un punto guardado de otra aventura no se cuela: se empieza por el principio.
  const ajeno = startGrayZone(pack, "max", { ...saved, scriptId: "adv.torre.pattern" });
  assert.equal(ajeno.read().beatId, "llegada");
});

test("AC-182: al tablero no se le gana con un avanzar suelto, solo cuando la familia dice que ha llegado", async () => {
  const pack = await zones.load("biblioteca");
  const zone = startGrayZone(pack, "max");
  const start = zone.read();
  assert.equal(start.beatId, "llegada");

  // Llegada → sala: se cuenta y se avanza.
  zone.dispatch({ type: "STORY", beatId: "llegada", input: { type: "NEXT" } });
  assert.equal(zone.read().beatId, "sala");
  // Primero la nota del atril; hasta tocarla, el carrito no abre nada.
  zone.dispatch({ type: "STORY", beatId: "sala", input: { type: "ARRIVE", spotId: "carrito" } });
  assert.equal(zone.read().beatId, "sala", "sin leer la nota no se puede ir al carrito");
  zone.dispatch({ type: "STORY", beatId: "sala", input: { type: "ARRIVE", spotId: "nota" } });
  assert.equal(zone.read().beatId, "sala");
  zone.dispatch({ type: "STORY", beatId: "sala", input: { type: "ARRIVE", spotId: "carrito" } });
  assert.equal(zone.read().beatId, "carrito");
  zone.dispatch({ type: "STORY", beatId: "carrito", input: { type: "NEXT" } });
  const board = zone.read();
  assert.equal(board.beatId, "pagina-1");
  assert.deepEqual(board.challenge, { familyId: "routes", caseId: "biblioteca.1" });

  // Un avanzar suelto no cambia de momento, y un SOLVED fuera de un reto tampoco.
  zone.dispatch({ type: "STORY", beatId: "pagina-1", input: { type: "NEXT" } });
  assert.equal(zone.read().beatId, "pagina-1");
  zone.dispatch({ type: "SOLVED", beatId: "pagina-1" });
  assert.equal(zone.read().beatId, "pagina-2");
  // Un aviso de llegada atrasado (de un tablero que ya pasó) no adelanta nada.
  zone.dispatch({ type: "SOLVED", beatId: "pagina-1" });
  assert.equal(zone.read().beatId, "pagina-2", "un SOLVED atrasado no puede saltarse un tablero");
});
