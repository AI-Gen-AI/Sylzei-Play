import {zones} from "../../src/zones/registry";
import {stackOrder} from "../../src/content/torre/escenas";
import {moveMarker, toDraftJson, type Coordinate} from "./draft";

const root = document.querySelector<HTMLElement>("#editor")!;
const status = document.querySelector<HTMLElement>("#status")!;
const stage = document.querySelector<HTMLElement>("#scene")!;
const beats = document.querySelector<HTMLSelectElement>("#beat")!;
const spots = document.querySelector<HTMLSelectElement>("#spot")!;
const x = document.querySelector<HTMLInputElement>("#x")!;
const y = document.querySelector<HTMLInputElement>("#y")!;
const form = document.querySelector<HTMLFormElement>("#coordinates")!;
const exportButton = document.querySelector<HTMLButtonElement>("#export")!;
const svgNS = "http://www.w3.org/2000/svg";
const round = (value: number) => Math.min(100,Math.max(0,Math.round(value*10)/10));
const percent = (value: number) => `${value}%`;

async function openEditor() {
  let draft = await zones.load("torre");
  type Walk = Extract<(typeof draft.story.beats)[number],{kind:"WALK"}>;
  const walks = () => draft.story.beats.filter((beat): beat is Walk => beat.kind === "WALK" && draft.places[beat.place]?.kind === "scene");
  const selectedBeat = () => walks().find(beat => beat.id === beats.value)!;
  const selectedSpot = () => selectedBeat().spots.find(spot => spot.id === spots.value)!;
  let moving: {id:number;clientX:number;clientY:number;before:Coordinate;last:Coordinate} | undefined;
  let marker = document.createElement("button");

  function paint(position: Coordinate) {
    marker.style.left = percent(position[0]);
    marker.style.top = percent(position[1]);
    x.value = String(position[0]);
    y.value = String(position[1]);
  }

  function apply(position: Coordinate) {
    try {
      draft = moveMarker(draft,{beatId:beats.value,spotId:spots.value},position);
      paint(position);
      status.textContent = `Marca de «${selectedSpot().label}» actualizada en el borrador.`;
    } catch (error) {
      status.textContent = error instanceof Error ? error.message : "No se pudo mover la marca.";
    }
  }

  function render() {
    moving = undefined;
    stage.replaceChildren();
    const place = draft.places[selectedBeat().place];
    if (place?.kind !== "scene") return;
    const scene = draft.scenes[place.sceneId]!;
    const spot = selectedSpot();
    stage.style.aspectRatio = `${scene.width}/${scene.height}`;
    for (const layer of scene.layers) {
      if (!draft.sceneAssetRoot) break;
      const img = document.createElement("img");
      img.src = `${draft.sceneAssetRoot}/${place.sceneId}/${layer.id}.webp`;
      img.alt = "";
      Object.assign(img.style, {left:percent(layer.x),top:percent(layer.y),width:percent(layer.w),height:percent(layer.h),zIndex:String(stackOrder(layer))});
      stage.append(img);
    }
    const geometry = document.createElementNS(svgNS,"svg");
    geometry.setAttribute("viewBox","0 0 100 100");
    geometry.setAttribute("preserveAspectRatio","none");
    geometry.setAttribute("aria-hidden","true");
    for (const polygon of scene.walk) {
      const area = document.createElementNS(svgNS,"polygon");
      area.setAttribute("points",polygon.map(point => point.join(",")).join(" "));
      area.setAttribute("fill","#8bdaff28");
      area.setAttribute("stroke","#8bdaff");
      area.setAttribute("stroke-width","1");
      area.setAttribute("vector-effect","non-scaling-stroke");
      geometry.append(area);
    }
    stage.append(geometry);
    const stand = document.createElement("span");
    stand.className = "stand";
    stand.setAttribute("aria-hidden","true");
    stand.style.left = percent(spot.stand[0]);
    stand.style.top = percent(spot.stand[1]);
    marker = document.createElement("button");
    marker.type = "button";
    marker.className = "marker";
    marker.setAttribute("aria-label",`Marca de ${spot.label}. Usa las flechas para moverla.`);
    marker.textContent = "+";
    paint(spot.at);
    stage.append(stand,marker);

    marker.addEventListener("pointerdown", event => {
      if (moving || event.button !== 0) return;
      marker.setPointerCapture(event.pointerId);
      const at = selectedSpot().at;
      moving = {id:event.pointerId,clientX:event.clientX,clientY:event.clientY,before:at,last:at};
    });
    marker.addEventListener("pointermove", event => {
      if (moving?.id !== event.pointerId) return;
      const rect = stage.getBoundingClientRect();
      moving.last = [round(moving.before[0]+100*(event.clientX-moving.clientX)/rect.width),round(moving.before[1]+100*(event.clientY-moving.clientY)/rect.height)];
      paint(moving.last);
    });
    marker.addEventListener("pointerup", event => {
      if (moving?.id !== event.pointerId) return;
      const before = moving.before, last = moving.last;
      moving = undefined;
      if (before.some((value,i) => value !== last[i])) apply(last);
    });
    marker.addEventListener("lostpointercapture", () => {
      if (moving) paint(moving.before);
      moving = undefined;
    });
    marker.addEventListener("keydown", event => {
      const delta = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
      if (!delta) return;
      event.preventDefault();
      const at = selectedSpot().at;
      apply([round(at[0]+delta[0]!),round(at[1]+delta[1]!)]);
    });
  }

  function renderSpots() {
    spots.replaceChildren(...selectedBeat().spots.map(spot => new Option(spot.label,spot.id)));
    render();
  }
  const options = walks();
  if (!options.length) throw Error("La Torre no tiene momentos que se puedan editar.");
  beats.replaceChildren(...options.map(beat => new Option(`${beat.id} (${beat.place})`,beat.id)));
  beats.addEventListener("change",renderSpots);
  spots.addEventListener("change",render);
  form.addEventListener("submit",event => {event.preventDefault(); apply([x.valueAsNumber,y.valueAsNumber]);});
  exportButton.addEventListener("click",() => {
    try {
      const json = toDraftJson(draft);
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([json],{type:"application/json"}));
      link.download = `${draft.id}-borrador.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href),1000);
      status.textContent = "Borrador validado. Descarga solicitada; el juego no ha cambiado.";
    } catch {
      status.textContent = "El borrador no encaja en el contrato de la zona. No se ha descargado.";
    }
  });
  renderSpots();
  root.hidden = false;
  status.textContent = "Selecciona un sitio para mover su marca.";
}

void openEditor().catch(() => {status.textContent = "No se pudo abrir la Torre desde el registro local.";});
