import { createRoot } from "react-dom/client";
import { SiteHeader } from "../src/components/SiteHeader";
import { AdultZone } from "../src/screens/adults/AdultZone";
import "@fontsource/lato/400.css";
import "@fontsource/lato/700.css";
import "../src/styles/global.css";

const query = new URLSearchParams(location.search);
if (location.hostname !== "127.0.0.1" || query.get("isolated") !== "1") {
  throw Error("Run on loopback with ?isolated=1 in a fresh, dedicated Chrome profile and port");
}

const SESSION_KEY = "sylzei.play.session";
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
