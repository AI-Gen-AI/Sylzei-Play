import { createRoot } from "react-dom/client";
import { HomePage } from "../src/screens/HomePage";
import { activateSlot, db } from "../src/storage/db";
import { NarrativeProgressStateSchema } from "@sylzei/content-schemas";
import { ADVENTURE_IDS } from "../src/screens/ux3/progress.js";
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
const tick = () => new Promise(resolve => setTimeout(resolve, 20));
function check(value: unknown, message: string): asserts value { if (!value) throw Error(message); }
async function wait<T>(get: () => T | undefined | null | false, label: string): Promise<T> {
  for (let i = 0; i < 200; i++) { const value = get(); if (value) return value; await tick(); }
  throw Error(`Missing: ${label}`);
}

const root = createRoot(host);
const when = "2026-12-27T12:00:00.000Z";
async function renderHome() {
  host.replaceChildren();
  const next = createRoot(host);
  next.render(<HomePage />);
  await wait(() => host.querySelector("[data-start-hero]"), "start heroes");
  await tick(); await tick();
  return next;
}

if (query.get("capture") === "1") {
  const capture = async (step: string) => {
    host.replaceChildren();
    await db.delete(); await db.open();
    if (step === "vuelve") {
      await activateSlot("slot_1", "SPIRAL", when);
      await db.narrativeProgress.put(NarrativeProgressStateSchema.parse({
        slotId: "slot_1", adventureId: ADVENTURE_IDS.Nova, status: "IN_PROGRESS", currentNodeId: "N2",
        visitedNodeIds: ["N1", "N2"], unlockedRegionIds: [], updatedAtIso: when,
      }));
      try { localStorage.setItem("sylzei.play.lastSlot.v1", "slot_1"); } catch { /* nada */ }
    } else {
      try { localStorage.removeItem("sylzei.play.lastSlot.v1"); } catch { /* nada */ }
    }
    const next = createRoot(host);
    next.render(<HomePage />);
    await wait(() => host.querySelector("[data-start-hero]"), "start heroes");
    await tick(); await tick();
    return step;
  };
  root.render(<></>);
  Object.assign(window, { startHeroesCapture: capture, startHeroesReady: true });
} else {
  const cases: { name: string; ok: boolean; error?: string }[] = [];
  const cards = () => [...host.querySelectorAll<HTMLAnchorElement>("[data-start-hero]")];
  async function test(name: string, run: () => Promise<void>) {
    try { await run(); cases.push({ name, ok: true }); }
    catch (error) { cases.push({ name, ok: false, error: String(error) }); }
  }

  await test("3.4.1.01: dos heroes, un toque cada uno, lado a lado y sin otra entrada al juego", async () => {
    await db.delete(); await db.open();
    const tree = await renderHome();
    const [max, nova] = await wait(() => {
      const found = cards();
      return found.length === 2 ? found : null;
    }, "two hero cards");
    check(max.dataset.startHero === "max" && nova.dataset.startHero === "nova", "the two heroes are not Max and Nova");
    check(max.getAttribute("href") === "/jugar?hero=max", `Max does not enter as Max: ${max.getAttribute("href")}`);
    check(nova.getAttribute("href") === "/jugar?hero=nova", `Nova does not enter as Nova: ${nova.getAttribute("href")}`);
    check(max.className === nova.className && max.children.length === nova.children.length,
      "Nova and Max are not built the same way");
    const invite = host.querySelector(".start-heroes__invite");
    const words = invite?.textContent?.trim().split(/\s+/).filter(Boolean) ?? [];
    check(words.length > 0 && words.length < 15, `the instruction has ${words.length} words`);
    check(!host.querySelector(".hero-title"), "the old marketing hero is still on the home");
    const list = host.querySelector<HTMLElement>(".start-heroes__list")!;
    check(getComputedStyle(list).gridTemplateColumns.split(" ").length === 2, "the two heroes are not side by side");
    check(Math.abs(max.getBoundingClientRect().top - nova.getBoundingClientRect().top) < 1, "the two heroes are not on the same row");
    check(![...host.querySelectorAll("a, button")].some(control => /jugar ahora/i.test(control.textContent ?? "")),
      "there is another play entry below the heroes");
    tree.unmount();
  });

  await test("AC-084: quien vuelve ve primero a su heroe, con Seguir", async () => {
    await db.delete(); await db.open();
    await activateSlot("slot_1", "SPIRAL", when);
    await db.narrativeProgress.put(NarrativeProgressStateSchema.parse({
      slotId: "slot_1", adventureId: ADVENTURE_IDS.Nova, status: "IN_PROGRESS", currentNodeId: "N2",
      visitedNodeIds: ["N1", "N2"], unlockedRegionIds: [], updatedAtIso: when,
    }));
    try { localStorage.setItem("sylzei.play.lastSlot.v1", "slot_1"); } catch { /* nada */ }
    const tree = await renderHome();
    const first = await wait(() => host.querySelector<HTMLAnchorElement>("[data-start-hero]"), "first card");
    check(first.dataset.startHero === "nova", `the returning hero is not first: ${first.dataset.startHero}`);
    check(first.dataset.startReturning === "true", "the first card is not marked as the returning one");
    check(/seguir/i.test(first.textContent ?? ""), "the returning card does not say Seguir");
    const second = cards()[1]!;
    check(second.dataset.startHero === "max" && second.dataset.startReturning === undefined, "the other card is not Max without the marker");
    tree.unmount();
    try { localStorage.removeItem("sylzei.play.lastSlot.v1"); } catch { /* nada */ }
  });

  Object.assign(window, { startHeroesCases: cases, startHeroesReady: true });
}
