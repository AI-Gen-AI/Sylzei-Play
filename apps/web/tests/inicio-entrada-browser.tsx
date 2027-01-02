import { activateSlot, db } from "../src/storage/db";

// AC-084: tocar un héroe en el Inicio entra jugando. La prueba carga la aplicación
// real en un iframe, así que lo que se comprueba es la pantalla de verdad.
const query = new URLSearchParams(location.search);
if (location.hostname !== "127.0.0.1" || query.get("isolated") !== "1") {
  throw Error("Run on loopback with ?isolated=1 in a fresh, dedicated Chrome profile and port");
}

const LAST_SLOT = "sylzei.play.lastSlot.v1";
const cases: { name: string; ok: boolean; error?: string }[] = [];
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
function check(value: unknown, message: string): asserts value { if (!value) throw Error(message); }
async function waitFor<T>(get: () => T | undefined | null | false, label: string, timeout = 20000): Promise<T> {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) { const value = get(); if (value) return value; await delay(60); }
  throw Error(`Missing: ${label}`);
}

async function openEntry(hero: "max" | "nova", run: (doc: () => Document) => Promise<void>) {
  const frame = document.createElement("iframe");
  frame.src = `/jugar?hero=${hero}`;
  frame.width = "1024";
  frame.height = "768";
  document.body.append(frame);
  const doc = () => frame.contentDocument!;
  try { await run(doc); } finally { frame.remove(); }
}

async function test(name: string, run: () => Promise<void>) {
  await db.delete(); await db.open();
  try { localStorage.removeItem(LAST_SLOT); } catch { /* sin almacenamiento */ }
  try { await run(); cases.push({ name, ok: true }); }
  catch (error) { cases.push({ name, ok: false, error: String(error) }); }
  finally { await db.delete(); try { localStorage.removeItem(LAST_SLOT); } catch { /* nada */ } }
}

await test("AC-084: sin partida guardada, tocar a Nova entra en su territorio con la primera partida libre", async () => {
  await openEntry("nova", async doc => {
    await waitFor(() => doc().querySelector('[data-ux3-screen="territory"][data-territory="nova"]'), "territorio de Nova");
  });
  const slots = await db.saveSlots.toArray();
  check(slots.length === 1, `se esperaba una sola partida; hay ${slots.length}`);
  check(slots[0]!.slotId === "slot_1", `se esperaba la primera libre (slot_1); hay ${slots[0]!.slotId}`);
});

await test("AC-084: con partida guardada, tocar a Max sigue en su punto y entra en su territorio", async () => {
  const before = await activateSlot("slot_1", "SPIRAL", "2026-12-01T09:00:00.000Z");
  localStorage.setItem(LAST_SLOT, "slot_1");
  await openEntry("max", async doc => {
    await waitFor(() => doc().querySelector('[data-ux3-screen="territory"][data-territory="max"]'), "territorio de Max");
  });
  const after = await db.saveSlots.get("slot_1");
  check(!!after, "la partida ha desaparecido");
  check(after!.lastActiveAtIso !== before.lastActiveAtIso, "no se ha tocado el punto guardado de la partida");
  const slots = await db.saveSlots.toArray();
  check(slots.length === 1, `no debía crearse otra partida; hay ${slots.length}`);
});

Object.assign(window, { inicioEntradaCases: cases, inicioEntradaReady: true });
