import { useState } from "react";
import { createRoot } from "react-dom/client";
import { SiteHeader } from "../src/components/SiteHeader";
import { AdultZone } from "../src/screens/adults/AdultZone";
import { activateSlot, db } from "../src/storage/db";
import { ADVENTURE_IDS } from "../src/screens/ux3/progress.js";
import { JourneyEventSchema, NarrativeProgressStateSchema } from "@sylzei/content-schemas";
import "@fontsource/lato/400.css";
import "@fontsource/lato/700.css";
import "../src/styles/global.css";

const query = new URLSearchParams(location.search);
if (location.hostname !== "127.0.0.1" || query.get("isolated") !== "1") {
  throw Error("Run on loopback with ?isolated=1 in a fresh, dedicated Chrome profile and port");
}

const SESSION_KEY = "sylzei.play.session";
const when = "2026-12-27T12:00:00.000Z";
const cases: { name: string; ok: boolean; error?: string }[] = [];
const host = document.querySelector<HTMLElement>("#root")!;
const tick = () => new Promise(resolve => setTimeout(resolve, 20));
function check(value: unknown, message: string): asserts value { if (!value) throw Error(message); }
async function wait<T>(get: () => T | undefined | null | false, label: string): Promise<T> {
  for (let i = 0; i < 200; i++) { const value = get(); if (value) return value; await tick(); }
  throw Error(`Missing: ${label}`);
}

async function test(name: string, run: () => Promise<void>) {
  localStorage.removeItem(SESSION_KEY);
  try { await run(); cases.push({ name, ok: true }); }
  catch (error) { cases.push({ name, ok: false, error: String(error) }); }
  finally { localStorage.removeItem(SESSION_KEY); host.replaceChildren(); }
}


if (query.get("capture") === "1") {
  // AC-190: the same page drives the screenshots at four sizes.
  await db.delete(); await db.open();
  await activateSlot("slot_1", "SPIRAL", when);
  await activateSlot("slot_2", "STAR", when);
  // A partida with a hero in progress, so the adult sees what is at stake.
  await db.narrativeProgress.put(NarrativeProgressStateSchema.parse({
    slotId: "slot_1", adventureId: ADVENTURE_IDS.Max, status: "IN_PROGRESS", currentNodeId: "N2",
    visitedNodeIds: ["N1", "N2"], unlockedRegionIds: [], updatedAtIso: when,
  }));
  for (const eventId of ["zone.1", "zone.2"]) {
    await db.journeyEvents.put(JourneyEventSchema.parse({
      slotId: "slot_1", eventId, characterId: "char.max", meritKey: `merit.${eventId}`, kind: "REPAIR",
      assistance: "A0", timestampIso: when, localDay: "2026-12-27",
    }));
  }
  let setStep: (value: string) => void = () => {};
  function CaptureHost() {
    const [step, set] = useState("menu");
    setStep = set;
    // A new key remounts the header, so each capture starts from a clean state.
    return <SiteHeader key={step} isHome />;
  }
  const root = createRoot(host);
  root.render(<CaptureHost />);
  const entryButton = async () => wait(() => [...host.querySelectorAll<HTMLButtonElement>("#site-menu button")]
    .find(control => control.textContent === "Para adultos"), "adult entry");
  Object.assign(window, {
    adultZoneCapture: async (step: string) => {
      localStorage.removeItem(SESSION_KEY);
      if (step === "blocked") localStorage.setItem(SESSION_KEY, JSON.stringify({ otra: Date.now() }));
      setStep(step);
      await tick(); await tick();
      const toggle = await wait(() => host.querySelector<HTMLButtonElement>('button[aria-controls="site-menu"]'), "menu toggle");
      toggle.click();
      if (step === "menu") return "menu";
      const entry = await entryButton();
      entry.click();
      if (step === "blocked") { await wait(() => host.querySelector('[role="alert"]'), "blocked notice"); return "blocked"; }
      const panel = await wait(() => host.querySelector<HTMLElement>(".adult-backup"), "backup panel");
      if (step === "zone") return "zone";
      if (step === "settings") {
        const layer = await wait(() => host.querySelector<HTMLElement>(".adult-zone"), "zone layer");
        layer.scrollTop = layer.scrollHeight;
        // Show the switches in their chosen state, which is what the adult sees after using them.
        for (const control of host.querySelectorAll<HTMLInputElement>('.adult-settings input[type="checkbox"]')) control.click();
        await tick();
        return "settings";
      }
      const picker = await wait(() => panel.querySelector<HTMLSelectElement>("select:not(:disabled)"), "slot picker");
      picker.value = "slot_1";
      picker.dispatchEvent(new Event("change", { bubbles: true }));
      await tick();
      const review = await wait(() => [...panel.querySelectorAll<HTMLButtonElement>("button")]
        .find(control => control.textContent === "Revisar borrado"), "review delete");
      review.click();
      await wait(() => panel.querySelector(".adult-backup__confirm"), "confirmation");
      return "confirm";
    },
    adultZoneReady: true,
  });
} else {
await test("AC-189: «Para adultos» es el último del menú, abre la zona y Escape la cierra devolviendo el foco", async () => {
  const root = createRoot(host);
  root.render(<SiteHeader isHome />);
  const toggle = await wait(() => host.querySelector<HTMLButtonElement>('button[aria-controls="site-menu"]'), "menu toggle");
  toggle.click();
  const nav = await wait(() => host.querySelector<HTMLElement>("#site-menu"), "menu");
  const entry = nav.lastElementChild as HTMLElement | null;
  check(entry?.textContent === "Para adultos", `the adult entry is not the last item of the menu: ${entry?.textContent}`);
  check(entry?.getAttribute("aria-haspopup") === "dialog", "the adult entry does not announce a dialog");
  entry.click();
  const dialog = await wait(() => host.querySelector<HTMLElement>('[role="dialog"]'), "adult zone");
  check(dialog.getAttribute("aria-modal") === "true", "the zone is not modal");
  check(dialog.getAttribute("aria-labelledby") === "adult-zone-title", "the zone is not labelled by its title");
  await wait(() => dialog.textContent?.includes("Copia de seguridad") && true, "backup panel");
  check(dialog.textContent?.includes("Versión") && dialog.textContent?.includes("Compilación"),
    "the zone does not show the build version for adults");
  check(dialog.textContent?.includes("Voces pendientes de acreditar"), "the zone does not say the voices are not credited yet");
  const switches = [...dialog.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')];
  check(switches.length === 2, `the zone has ${switches.length} device switches`);
  for (const control of switches) {
    check(!control.checked, "a device switch starts on without the adult having chosen");
    control.click();
  }
  check(localStorage.getItem("sylzei.audio.muted") === "1" && localStorage.getItem("sylzei.motion.reduced") === "1",
    "the switches did not store the device preference");
  for (const control of switches) control.click();
  check(localStorage.getItem("sylzei.audio.muted") === "0" && localStorage.getItem("sylzei.motion.reduced") === "0",
    "the switches did not store the choice to turn off");
  const close = dialog.querySelector<HTMLButtonElement>(".adult-zone__close");
  check(document.activeElement === close, "focus is not on the zone's close button");
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  await wait(() => !host.querySelector('[role="dialog"]') && true, "zone closed with Escape");
  check(document.activeElement === toggle, "focus did not return to the menu button");
  root.unmount();
});

await test("AC-189: con una partida en curso la entrada no aparece y la zona no enseña el panel", async () => {
  localStorage.setItem(SESSION_KEY, JSON.stringify({ otra: Date.now() }));
  const header = createRoot(host);
  header.render(<SiteHeader isHome />);
  const toggle = await wait(() => host.querySelector<HTMLButtonElement>('button[aria-controls="site-menu"]'), "menu toggle");
  toggle.click();
  const nav = await wait(() => host.querySelector<HTMLElement>("#site-menu"), "menu");
  await tick();
  check(![...nav.querySelectorAll("button")].some(control => control.textContent === "Para adultos"),
    "the adult entry is offered while a game is running");
  header.unmount();

  const zone = createRoot(host);
  zone.render(<AdultZone onClose={() => {}} />);
  const dialog = await wait(() => host.querySelector<HTMLElement>('[role="dialog"]'), "adult zone");
  const notice = await wait(() => dialog.querySelector('[role="alert"]'), "blocked notice");
  check(notice.textContent?.includes("Hay una partida en curso"), "the notice does not explain the block");
  check(!dialog.textContent?.includes("Copia de seguridad"), "the panel is rendered while a game is running");
  zone.unmount();
});

Object.assign(window, { adultZoneCases: cases, adultZoneReady: true });
}
