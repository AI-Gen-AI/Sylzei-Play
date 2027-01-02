import { currentBeat, guideSpot, startStory } from "@sylzei/core";
import type { Point } from "../src/content/torre/escenas.js";
import { walkRoute } from "../src/adventure/scene-walk.js";
import { startGrayZone } from "../src/zones/gray-zone-session.js";
import { createZoneRegistry } from "../src/zones/registry.js";
import { grayZone } from "./fixtures/gray-zone.js";

const main = document.querySelector<HTMLElement>("#review")!;
const hero = new URLSearchParams(location.search).get("hero") === "nova" ? "nova" : "max";
const name = hero === "max" ? "Max" : "Nova";
const text = (tag: string, value: string, className = "") => {
  const node = document.createElement(tag);
  node.textContent = value;
  if (className) node.className = className;
  return node;
};
const button = (label: string, action: () => void) => {
  const node = document.createElement("button");
  node.type = "button"; node.textContent = label; node.addEventListener("click", action, { once: true });
  return node;
};
const place = (el: HTMLElement, [x, y]: Point) => { el.style.left = `${x}%`; el.style.top = `${y}%`; };

async function run() {
  const pack = await createZoneRegistry({ "prueba-gris": async () => grayZone() }).load("prueba-gris");
  const engine = startGrayZone(pack, hero);
  const initialStory = startStory(pack.story, hero).state;
  let actor: Point = [50, 90];
  function render() {
    const view = engine.read(), header = text("h1", "Zona gris: prueba local");
    if (view.phase === "finished") header.setAttribute("tabindex", "-1");
    main.dataset.phase = view.phase;
    main.replaceChildren(header, text("p", `Historia sintética · ${name}`, "state"));
    const beat = currentBeat(pack.story, { ...initialStory, beatId: view.beatId });
    if (beat.kind === "WALK") {
      const location = pack.places[beat.place];
      if (location?.kind !== "scene") throw Error("Falta la escena de la prueba.");
      const terrain = pack.scenes[location.sceneId]!;
      const scene = text("section", "", "scene");
      scene.setAttribute("aria-label", "Sala de prueba");
      const floor = text("div", "", "floor"); floor.setAttribute("aria-hidden", "true");
      const avatar = text("span", name, "actor"); place(avatar, actor);
      scene.append(floor, avatar);
      if (view.phase === "story") {
        const spot = guideSpot(beat, { ...initialStory, beatId: beat.id });
        const target = button(spot.label, () => {
          if (!walkRoute(terrain, actor, spot.stand)) throw Error("No se puede llegar al sitio.");
          actor = spot.stand;
          engine.dispatch({ type: "STORY", beatId: beat.id, input: { type: "ARRIVE", spotId: spot.id } });
          render();
        });
        target.className = "spot"; place(target, spot.at); scene.append(target);
      }
      main.append(scene);
    }
    const copy = text("section", "", "copy");
    copy.setAttribute("aria-live", "polite");
    for (const line of view.lines) copy.append(text("p", line.text));
    if (view.phase === "placeholder") {
      copy.append(text("h2", "Reto provisional"), text("p", "Continúa sin sumar puntos."), button("Continuar sin puntos", () => {
        engine.dispatch({ type: "CONFIRM_PLACEHOLDER", token: view.token }); render();
      }));
    } else if (view.phase === "story" && beat.kind === "TALK") {
      copy.append(button("Continuar", () => { engine.dispatch({ type: "STORY", beatId: beat.id, input: { type: "NEXT" } }); render(); }));
    } else if (view.phase === "requires-adapter") {
      copy.append(text("p", "Este reto necesita su pantalla de juego."));
    }
    if (copy.childElementCount) main.append(copy);
    main.removeAttribute("aria-busy");
    main.querySelector("button")?.focus({ preventScroll: true });
    if (view.phase === "finished") header.focus({ preventScroll: true });
  }
  render();
}
void run().catch(() => { main.dataset.phase = "error"; main.textContent = "No se pudo abrir la historia sintética."; });
