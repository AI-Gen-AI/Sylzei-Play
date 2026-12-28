import { createRoot } from "react-dom/client";
import { HomePage } from "../src/screens/HomePage";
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
root.render(<HomePage />);

if (query.get("capture") === "1") {
  await wait(() => host.querySelector("[data-start-hero]"), "start heroes");
  Object.assign(window, { startHeroesReady: true });
} else {
  try {
    const cards = await wait(() => {
      const found = [...host.querySelectorAll<HTMLAnchorElement>("[data-start-hero]")];
      return found.length === 2 ? found : null;
    }, "two hero cards");
    const [max, nova] = cards;
    check(max.dataset.startHero === "max" && nova.dataset.startHero === "nova", "the two heroes are not Max and Nova");
    check(max.getAttribute("href") === "/jugar?hero=max", `Max does not enter as Max: ${max.getAttribute("href")}`);
    check(nova.getAttribute("href") === "/jugar?hero=nova", `Nova does not enter as Nova: ${nova.getAttribute("href")}`);
    check(max.className === nova.className && max.children.length === nova.children.length,
      "Nova and Max are not built the same way");
    check(max.tagName === "A" && nova.tagName === "A", "a hero card is not a single tap target");
    const invite = host.querySelector(".start-heroes__invite");
    const words = invite?.textContent?.trim().split(/\s+/).filter(Boolean) ?? [];
    check(words.length > 0 && words.length < 15, `the instruction has ${words.length} words`);
    check(!host.querySelector(".hero-title"), "the old marketing hero is still on the home");
    cases.push({ name: "3.4.1.01: dos héroes, un toque cada uno, misma estructura y menos de quince palabras", ok: true });
  } catch (error) {
    cases.push({ name: "3.4.1.01: dos héroes, un toque cada uno, misma estructura y menos de quince palabras", ok: false, error: String(error) });
  }
  Object.assign(window, { startHeroesCases: cases, startHeroesReady: true });
}
