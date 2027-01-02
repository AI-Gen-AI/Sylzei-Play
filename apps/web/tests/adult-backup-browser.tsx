import { createRoot } from "react-dom/client";
import type { ReactElement } from "react";
import { JourneyEventSchema, type SlotId } from "@sylzei/content-schemas";
import { startStory } from "@sylzei/core";
import { AdultBackupPanel } from "../src/screens/adults/AdultBackupPanel";
import { TORRE } from "../src/content/torre/guion";
import { activateSlot, db } from "../src/storage/db";
import "@fontsource/lato/400.css";
import "@fontsource/lato/700.css";
import "@fontsource/lato/900.css";
import "../src/styles/global.css";

const query = new URLSearchParams(location.search);
if (location.hostname !== "127.0.0.1" || query.get("isolated") !== "1") {
  throw Error("Run on loopback with ?isolated=1 in a fresh, dedicated Chrome profile and port");
}
const cases: { name: string; ok: boolean; error?: string }[] = [];
const host = document.querySelector<HTMLElement>("#root")!;
const when = "2026-12-26T12:00:00.000Z";
const tick = () => new Promise(resolve => setTimeout(resolve, 20));
function check(value: unknown, message: string): asserts value { if (!value) throw Error(message); }
async function wait<T>(get: () => T | undefined | null | false, label: string): Promise<T> {
  for (let i = 0; i < 200; i++) { const value = get(); if (value) return value; await tick(); }
  throw Error(`Missing: ${label}`);
}
const button = (label: string) => [...host.querySelectorAll("button")].find(control => control.textContent === label);
async function press(label: string) {
  const control = await wait(() => button(label), label);
  check(!control.matches(":disabled"), `${label} unexpectedly disabled`);
  control.click();
}
async function select(slot: SlotId) {
  const control = await wait(() => host.querySelector<HTMLSelectElement>("select:not(:disabled)"), "slot picker");
  control.value = slot;
  control.dispatchEvent(new Event("change", { bubbles: true }));
  await tick();
}
async function choose(value: unknown) {
  const input = await wait(() => host.querySelector<HTMLInputElement>('input[type="file"]:not(:disabled)'), "file picker");
  const data = new DataTransfer();
  data.items.add(new File([JSON.stringify(value)], "copia-local.json", { type: "application/json" }));
  input.files = data.files;
  input.dispatchEvent(new Event("change", { bubbles: true }));
}
const text = (needle: string) => wait(() => host.textContent?.includes(needle), needle);
async function snapshot(slotId?: SlotId) {
  return JSON.stringify(await Promise.all(db.tables.map(table => table.filter(row => !slotId || row.slotId === slotId).toArray())));
}
function checksum(payload: unknown) {
  const string = JSON.stringify(payload);
  let hash = 2166136261;
  for (let i = 0; i < string.length; i++) hash = Math.imul(hash ^ string.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(16).padStart(8, "0");
}
async function seed() {
  await db.delete(); await db.open();
  await activateSlot("slot_1", "SPIRAL", when);
  await activateSlot("slot_2", "STAR", when);
  await db.storyRuns.put({ slotId: "slot_1", hero: "max", story: startStory(TORRE,"max").state, revision: "synthetic" });
  await db.journeyEvents.put(JourneyEventSchema.parse({ slotId: "slot_1", eventId: "backup.fixture", characterId: "char.max",
    meritKey: "merit.backup.fixture", kind: "REPAIR", assistance: "A0", timestampIso: when, localDay: "2026-12-26" }));
}
async function captureCopy(slot: SlotId = "slot_1") {
  await select(slot);
  const oldUrl = host.querySelector<HTMLAnchorElement>('a[download]')?.href;
  await press("Preparar copia");
  const link = await wait(() => {
    const candidate = host.querySelector<HTMLAnchorElement>('a[download]');
    return candidate?.href !== oldUrl ? candidate : null;
  }, "new download link");
  check(link.href.startsWith("blob:") && link.download === `sylzei-partida-${slot.at(-1)}.json`, "export destination or filename incorrect");
  return fetch(link.href).then(response => response.json());
}
async function test(name: string, run: () => Promise<void>, element: () => ReactElement = () => <AdultBackupPanel />) {
  await seed();
  const root = createRoot(host);
  root.render(element());
  try { await run(); cases.push({ name, ok: true }); }
  catch (error) { cases.push({ name, ok: false, error: String(error) }); }
  finally { root.unmount(); }
}

if (query.has("visual")) {
  await seed();
  const root = createRoot(host);
  root.render(<AdultBackupPanel />);
  const copy = await captureCopy();
  const payload = { ...copy.payload, journeyEvents: [...copy.payload.journeyEvents, { broken: true }] };
  await choose({ ...copy, payload, checksumHex: checksum(payload) });
  await text("Se apartará 1 dato");
  if (query.get("visual") === "confirm") {
    await select("slot_2");
    await press("Revisar restauración");
    await text("Confirmar restauración");
  }
} else {
  await test("TC-081: explicit selection, export, cancel, delete and restore with point and merit", async () => {
    await wait(() => host.querySelector('select:not(:disabled)'), "slot picker");
    check(button("Preparar copia")?.disabled && button("Revisar borrado")?.disabled, "implicit slot action enabled");
    const before = await snapshot(), other = await snapshot("slot_2");
    const copy = await captureCopy();
    check(copy.saveSchemaVersion === 3 && copy.payload.slot.slotId === "slot_1", "wrong V3 source");
    check(await snapshot() === before, "export wrote to IndexedDB");
    await press("Revisar borrado");
    await text("Confirmar borrado");
    // AC-189: la confirmación dice qué se pierde y ofrece la copia también al borrar.
    await text("de energía");
    await text("último día 26/12/2026");
    await press("Guardar copia de lo que hay");
    await wait(() => host.querySelector<HTMLAnchorElement>('.adult-backup__confirm a[download]'), "keep copy before delete");
    check(await snapshot() === before, "keeping a copy before deleting wrote to IndexedDB");
    // AC-189: the focused button is the one that does nothing.
    await wait(() => document.activeElement === button("Cancelar"), "confirmation focus on cancel");
    check(await snapshot() === before, "review wrote before confirmation");
    await press("Cancelar");
    await wait(() => document.activeElement === button("Revisar borrado"), "cancel returns focus");
    check(await snapshot() === before, "cancel wrote to IndexedDB");
    await press("Revisar borrado"); await press("Borrar partida"); await text("Se ha borrado Partida 1");
    check((await db.saveSlots.get("slot_1")) === undefined, "confirmed deletion left slot");
    check(await snapshot("slot_2") === other, "deletion touched another slot");
    await choose(copy); await text("Formato actual");
    await press("Revisar restauración"); await text("Partida 1, que está vacía");
    check((await db.saveSlots.get("slot_1")) === undefined, "preview wrote a slot");
    await press("Restaurar copia"); await text("Copia restaurada en Partida 1");
    const restored = await captureCopy();
    check(JSON.stringify(restored.payload) === JSON.stringify(copy.payload), "round trip changed point, merit or settings");
    check(await snapshot("slot_2") === other, "restore touched another slot");
  });
  await test("TC-130: damaged file blocked, recoverable row shown before confirmed replacement", async () => {
    const original = (await db.journeyEvents.where("slotId").equals("slot_1").first())!;
    await db.journeyEvents.put({ ...original, eventId: "backup.broken", localDay: "not-a-date" });
    const before = await snapshot(), source = await snapshot("slot_1");
    const copy = await captureCopy();
    await text("No incluye 1 dato");
    check(copy.skippedRows === 1 && copy.payload.journeyEvents.length === 1 && await snapshot() === before, "export omission count, valid rows or source changed");
    const payload = { ...copy.payload, journeyEvents: [...copy.payload.journeyEvents, { broken: true }] };
    await choose({ ...copy, payload }); await text("está dañado");
    check(button("Revisar restauración")?.disabled && await snapshot() === before, "damaged file accepted or wrote");
    await choose({ ...copy, payload, checksumHex: checksum(payload) }); await text("Se apartará 1 dato");
    await select("slot_2");
    await press("Revisar restauración"); await text("sustituirá por completo el contenido de Partida 2");
    check(await snapshot() === before, "replacement review wrote to IndexedDB");
    await press("Restaurar copia"); await text("Se ha apartado 1 dato");
    check(await db.journeyEvents.where("slotId").equals("slot_2").count() === 1, "valid journey row not restored");
    check(await snapshot("slot_1") === source, "replacement touched source");
  });
  await test("TC-081: stale empty target needs fresh review, legacy preview remains valid", async () => {
    const legacy = await captureCopy("slot_2");
    check(legacy.saveSchemaVersion === 2, "expected real V2 engine export");
    await choose(legacy); await text("Formato antiguo");
    await select("slot_3");
    await press("Revisar restauración"); await text("Partida 3, que está vacía");
    await activateSlot("slot_3", "LEAF", when);
    const before = await snapshot();
    await press("Restaurar copia"); await text("Partida 3 cambió");
    check(await snapshot() === before, "empty target became an unconfirmed replacement");
    await press("Revisar restauración"); await text("sustituirá por completo el contenido de Partida 3");
    await press("Restaurar copia"); await text("Copia restaurada en Partida 3");
    check((await db.saveSlots.get("slot_3"))?.emblemId === "STAR", "legacy file did not restore");
  });
  let playing = false;
  await test("AC-189: antes de restaurar se ofrece una copia de lo que hay y una partida en curso bloquea la confirmación", async () => {
    const copy = await captureCopy("slot_1");
    await choose(copy); await text("Formato actual");
    await select("slot_2");
    await press("Revisar restauración"); await text("Confirmar restauración");
    const before = await snapshot();
    await press("Guardar copia de lo que hay");
    await wait(() => host.querySelector<HTMLAnchorElement>('.adult-backup__confirm a[download]'), "keep copy download");
    check(await snapshot() === before, "keeping a copy wrote to IndexedDB");
    playing = true;
    await press("Restaurar copia"); await text("Hay una partida en curso");
    check(await snapshot() === before, "a running game did not stop the restore");
    playing = false;
    await press("Revisar restauración"); await text("Confirmar restauración");
    await press("Restaurar copia"); await text("Copia restaurada en Partida 2");
  }, () => <AdultBackupPanel isGameRunning={() => playing} />);
  await test("AC-130: una fila narrativeProgress dañada se aparta, se cuenta y el resto se importa", async () => {
    const broken = { slotId: "slot_1", adventureId: "adv.max.symmetry_core", status: "BROKEN", currentNodeId: "N3",
      visitedNodeIds: [], unlockedRegionIds: [], updatedAtIso: when };
    await db.narrativeProgress.put(broken as never);
    const copy = await captureCopy("slot_1");
    check(copy.saveSchemaVersion === 3 && copy.skippedRows === 1 && copy.payload.narrativeProgress.length === 0,
      `export did not set the damaged row aside: ${copy.saveSchemaVersion}/${copy.skippedRows}/${copy.payload.narrativeProgress.length}`);
    await text("No incluye 1 dato");
    const payload = { ...copy.payload, narrativeProgress: [broken] };
    await choose({ ...copy, payload, checksumHex: checksum(payload) });
    await text("Se apartará 1 dato");
    await select("slot_3");
    await press("Revisar restauración"); await text("Partida 3, que está vacía");
    await press("Restaurar copia"); await text("Se ha apartado 1 dato");
    check((await db.saveSlots.get("slot_3"))?.emblemId === "SPIRAL", "the rest of the copy was not imported");
    check(await db.narrativeProgress.where("slotId").equals("slot_3").count() === 0, "the damaged row was written");
  });
}
Object.assign(window, { adultBackupCases: cases, adultBackupReady: true });
