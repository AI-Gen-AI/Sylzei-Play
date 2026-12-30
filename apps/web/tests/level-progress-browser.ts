import { SylzeiPlayDatabase, deleteSlotSafely } from "../src/storage/db.js";
import { payClosedStretches, readLevelProgress, recordLevelResult, stretchMeritKey } from "../src/storage/level-progress.js";

const when = "2026-12-28T09:00:00.000Z";

/** WBS 3.6.7.01: level progress is kept per hero and family, and repeating or failing takes nothing away. */
export async function levelProgressCases(test: (name: string, run: () => Promise<void>) => Promise<void>) {
  const fresh = () => new SylzeiPlayDatabase(`sylzei_test_levels_${crypto.randomUUID()}`);

  await test("AC-169: a passed level stays passed and keeps the least help it was passed with", async () => {
    const db = fresh();
    try {
      const base = { slotId: "slot_1" as const, hero: "max" as const, familyId: "ordenes-caminos", nowIso: when };
      await recordLevelResult(db, { ...base, level: 1, passed: true, assistance: "A0" });
      // Repetir con más ayuda no resta ni baja la ayuda con la que se pasó.
      const again = await recordLevelResult(db, { ...base, level: 1, passed: true, assistance: "A2" });
      const row = again.rows.find(entry => entry.level === 1)!;
      if (!row.done || row.assistance !== "A0") throw Error(`A repeat lowered the level: ${JSON.stringify(row)}`);
      if (row.attempts !== 2) throw Error("The repeat was not counted as a try");
      if (row.doneIso !== when) throw Error("The repeat moved the date the level was first passed");
      // Y un intento fallido no lo borra.
      const failed = await recordLevelResult(db, { ...base, level: 1, passed: false, assistance: "A1" });
      if (!failed.rows.find(entry => entry.level === 1)!.done) throw Error("A failure erased a passed level");
    } finally { await db.delete(); }
  });

  await test("AC-169: a special opens the next stretch even with levels missing, and nothing else does", async () => {
    const db = fresh();
    try {
      const base = { slotId: "slot_1" as const, hero: "max" as const, familyId: "ordenes-caminos", nowIso: when };
      if ((await readLevelProgress(db, "slot_1", "max", "ordenes-caminos")).openStretches !== 1) throw Error("The first stretch is not open");
      // Niveles sueltos del tramo 2 no lo abren.
      await recordLevelResult(db, { ...base, level: 11, passed: true, assistance: "A0" });
      await recordLevelResult(db, { ...base, level: 12, passed: true, assistance: "A0" });
      if ((await readLevelProgress(db, "slot_1", "max", "ordenes-caminos")).openStretches !== 1) throw Error("Loose levels opened a stretch");
      // El especial del tramo 1 sí, aunque falten niveles por hacer.
      const opened = await recordLevelResult(db, { ...base, level: 10, passed: true, assistance: "A1" });
      if (opened.openStretches !== 2) throw Error(`The special did not open the next stretch: ${opened.openStretches}`);
      // Fallar el especial del tramo 2 no abre el 3.
      const failed = await recordLevelResult(db, { ...base, level: 20, passed: false, assistance: "A0" });
      if (failed.openStretches !== 2) throw Error("A failed special opened a stretch");
    } finally { await db.delete(); }
  });

  await test("AC-169: progress is kept per hero and per family", async () => {
    const db = fresh();
    try {
      const base = { slotId: "slot_1" as const, nowIso: when, passed: true as const, assistance: "A0" as const };
      await recordLevelResult(db, { ...base, hero: "max", familyId: "ordenes-caminos", level: 10 });
      const nova = await readLevelProgress(db, "slot_1", "nova", "ordenes-caminos");
      if (nova.rows.length || nova.openStretches !== 1) throw Error("Nova inherited Max's stretch");
      const other = await readLevelProgress(db, "slot_1", "max", "experimento-justo");
      if (other.rows.length || other.openStretches !== 1) throw Error("Another family inherited the stretch");
      const otherSlot = await readLevelProgress(db, "slot_2", "max", "ordenes-caminos");
      if (otherSlot.rows.length) throw Error("Another partida inherited the level");
    } finally { await db.delete(); }
  });

  await test("AC-169: deleting a partida takes its level progress with it and leaves the other", async () => {
    // Deleting a partida runs on the app's own database, so this case uses it and cleans up after itself.
    const db = (await import("../src/storage/db.js")).db;
    try {
      const base = { hero: "max" as const, familyId: "ordenes-caminos", nowIso: when, passed: true as const, assistance: "A0" as const };
      await db.saveSlots.put({ slotId: "slot_1", emblemId: "SPIRAL", createdAtIso: when, lastActiveAtIso: when, activeCompanionId: "char.max", saveSchemaVersion: 1 });
      await db.saveSlots.put({ slotId: "slot_2", emblemId: "COMET", createdAtIso: when, lastActiveAtIso: when, activeCompanionId: "char.max", saveSchemaVersion: 1 });
      await recordLevelResult(db, { ...base, slotId: "slot_1", level: 10 });
      await recordLevelResult(db, { ...base, slotId: "slot_2", level: 10 });
      await deleteSlotSafely("slot_1");
      if ((await db.levelProgress.where("slotId").equals("slot_1").count()) !== 0) throw Error("Deleting the partida left its level progress behind");
      if ((await db.levelProgress.where("slotId").equals("slot_2").count()) !== 1) throw Error("Deleting one partida touched the other");
    } finally {
      await db.levelProgress.where("slotId").anyOf(["slot_1", "slot_2"]).delete();
      await db.saveSlots.where("slotId").anyOf(["slot_1", "slot_2"]).delete();
    }
  });

  await test("AC-169: la ayuda guardada es la del intento que pasa", async () => {
    const db = fresh();
    try {
      const base = { slotId: "slot_1" as const, hero: "max" as const, familyId: "ordenes-caminos", level: 3, nowIso: when };
      // Falla sin ayuda y luego pasa con A2: queda pasado con A2, no con la ayuda del fallo.
      await recordLevelResult(db, { ...base, passed: false, assistance: "A0" });
      const passed = await recordLevelResult(db, { ...base, passed: true, assistance: "A2" });
      const row = passed.rows.find(entry => entry.level === 3)!;
      if (row.assistance !== "A2") throw Error(`guardó ${row.assistance} en vez de la ayuda del intento que pasa`);
      if (!row.done) throw Error("el nivel no quedó pasado");
      // Un fallo posterior no la toca.
      const failed = await recordLevelResult(db, { ...base, passed: false, assistance: "A0" });
      if (failed.rows.find(entry => entry.level === 3)!.assistance !== "A2") throw Error("un fallo cambió la ayuda guardada");
      // Y pasar de nuevo con menos ayuda sí la mejora.
      const better = await recordLevelResult(db, { ...base, passed: true, assistance: "A0" });
      if (better.rows.find(entry => entry.level === 3)!.assistance !== "A0") throw Error("una pasada con menos ayuda no mejoró la guardada");
      // Pasar de nuevo con más ayuda no la empeora.
      const worse = await recordLevelResult(db, { ...base, passed: true, assistance: "A1" });
      if (worse.rows.find(entry => entry.level === 3)!.assistance !== "A0") throw Error("una pasada con más ayuda empeoró la guardada");
    } finally { await db.delete(); }
  });

  await test("AC-171: cerrar un tramo paga una sola vez, y no paga el nivel suelto", async () => {
    const db = fresh();
    try {
      const base = { slotId: "slot_1" as const, hero: "max" as const, familyId: "ordenes-caminos", nowIso: when };
      const pay = () => payClosedStretches(db, { ...base });
      if ((await pay()).length !== 0) throw Error("pagó sin ningún tramo cerrado");
      // Niveles sueltos no pagan.
      await recordLevelResult(db, { ...base, level: 11, passed: true, assistance: "A0" });
      await recordLevelResult(db, { ...base, level: 12, passed: true, assistance: "A0" });
      if ((await pay()).length !== 0) throw Error("pagó un tramo que no está cerrado");
      // Cerrar el tramo paga, una sola vez.
      await recordLevelResult(db, { ...base, level: 10, passed: true, assistance: "A1" });
      const first = await pay();
      if (first.length !== 1 || first[0]!.meritKey !== stretchMeritKey("ordenes-caminos", 1)) throw Error("no pagó el tramo cerrado: " + JSON.stringify(first));
      if ((await pay()).length !== 0) throw Error("volvió a pagar el mismo tramo");
      if ((await db.journeyEvents.where("slotId").equals("slot_1").count()) !== 1) throw Error("el mérito del tramo no quedó guardado una sola vez");
      // El tramo siguiente se paga aparte.
      await recordLevelResult(db, { ...base, level: 20, passed: true, assistance: "A0" });
      const second = await pay();
      if (second.length !== 1 || second[0]!.meritKey !== stretchMeritKey("ordenes-caminos", 2)) throw Error("no pagó el segundo tramo");
      // Otro héroe cobra el suyo.
      await recordLevelResult(db, { ...base, hero: "nova", level: 10, passed: true, assistance: "A0" });
      const nova = await payClosedStretches(db, { ...base, hero: "nova" });
      if (nova.length !== 1) throw Error("Nova no cobró su tramo");
    } finally { await db.delete(); }
  });
}
