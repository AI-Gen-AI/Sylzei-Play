import {playWalk, type Journey} from "./player";
import {playAdventure, playRapidTaps, playSavedGame} from "./story";
import {db, activateSlot} from "../../src/storage/db.js";
import {LAST_SLOT_KEY} from "../../src/storage/active-slot.js";

const params = new URLSearchParams(location.search);
const filter = params.get("filter");
const selected = filter ? new RegExp(filter,"i") : null;
const capture = params.has("capture");
const tests: {name: string; ok: boolean; error?: string}[] = [];
let registered = 0;

async function run(name: string, journey: Journey, url: string, expectedError?: string) {
  registered++;
  if (selected && !selected.test(name)) return;
  const frame = document.createElement("iframe");
  frame.title = name;
  frame.width = String(journey.width);
  frame.height = String(journey.height);
  frame.style.cssText = "display:block;border:0";
  frame.src = url;
  document.body.append(frame);
  try {
    let actual = "";
    try {
      await playWalk(frame, journey, {capture: capture && !expectedError, stepTimeout: expectedError ? 800 : 6500});
    } catch (e) {
      actual = String(e);
    }
    if (expectedError && actual !== `Error: ${expectedError}`) {
      throw Error(`Se esperaba «${expectedError}»; resultado: ${actual || "sin diagnóstico"}`);
    }
    if (!expectedError && actual) throw Error(actual);
    tests.push({name, ok: true});
  } catch (error) {
    tests.push({name, ok: false, error: String(error)});
  } finally {
    frame.remove();
  }
}

const sizes = [[1180,820],[820,1180],[390,844],[320,568]] as const;
const routes = [
  {scene:"torre", first:"carta", second:"baldosas", arrival:"Las baldosas"},
  {scene:"jardines", first:"plantas", second:"dibujos", arrival:"Los dibujos"},
];
for (const [width,height] of sizes) for (const hero of ["max","nova"] as const) for (const route of routes) {
  await run(`AC-159 ${width}x${height} ${hero} ${route.scene}: llegada por pantalla`,
    {...route, hero, width, height}, `/jugar/torre?hero=${hero}&scene=${route.scene}`);
}

await run("AC-159 390x844 max prueba: localiza la zona sin salida", {
  scene:"prueba", hero:"max", width:390, height:844, first:"entrada", second:"sin-salida", arrival:"Fin de prueba",
}, "./blocked.html", "prueba/max/390x844 · sin-salida: sin avance; se esperaba llegada «Fin de prueba»");

/** 3.6.4.01 segundo corte: diálogos, ejemplo guiado, reto con fallo y con pista, y salir a medias. */
async function runStory(name: string, hero: "max" | "nova", width: number, height: number,
  extra: {taps?: "single" | "double"; resumeAt?: string; partida?: boolean} = {}) {
  registered++;
  if (selected && !selected.test(name)) return;
  const frame = document.createElement("iframe");
  frame.title = name;
  frame.width = String(width);
  frame.height = String(height);
  frame.style.cssText = "display:block;border:0";
  frame.src = `/jugar/torre?modo=dialogo&hero=${hero}`;
  document.body.append(frame);
  try {
    if (extra.partida) {
      await db.zoneRuns.clear(); await db.storyRuns.clear(); await db.journeyEvents.clear(); await db.saveSlots.clear();
      await activateSlot("slot_1", "SPIRAL", new Date().toISOString());
      localStorage.setItem(LAST_SLOT_KEY, "slot_1");
    }
    await playAdventure(frame, {hero, width, height}, {capture, stepTimeout: 9000, taps: extra.taps, resumeAt: extra.resumeAt});
    tests.push({name, ok: true});
  } catch (error) {
    tests.push({name, ok: false, error: String(error)});
  } finally {
    frame.remove();
  }
}

for (const [width,height] of sizes) for (const hero of ["max","nova"] as const) {
  await runStory(`TC-159 ${width}x${height} ${hero}: la aventura entera con diálogos y retos`, hero, width, height);
}

async function runRapid(name: string, hero: "max" | "nova", width: number, height: number) {
  registered++;
  if (selected && !selected.test(name)) return;
  const frame = document.createElement("iframe");
  frame.title = name;
  frame.width = String(width);
  frame.height = String(height);
  frame.style.cssText = "display:block;border:0";
  frame.src = `/jugar/torre?modo=dialogo&hero=${hero}`;
  document.body.append(frame);
  try {
    await playRapidTaps(frame, {hero, width, height}, {capture, stepTimeout: 9000});
    tests.push({name, ok: true});
  } catch (error) {
    tests.push({name, ok: false, error: String(error)});
  } finally {
    frame.remove();
  }
}

await runRapid("TC-159 390x844 max: tocar sin parar no se salta ninguna frase", "max", 390, 844);

// AC-187 en todo el recorrido: cada botón se toca dos veces y solo puede contar una.
await runStory("TC-187 390x844 max: la aventura entera con doble toque en todos los botones", "max", 390, 844, {taps: "double"});

// 3.6.4.01: partida guardada, cerrar a medias y retomar.
async function runSaved(name: string, hero: "max" | "nova", width: number, height: number) {
  registered++;
  if (selected && !selected.test(name)) return;
  const frame = document.createElement("iframe");
  frame.title = name;
  frame.width = String(width);
  frame.height = String(height);
  frame.style.cssText = "display:block;border:0";
  frame.src = `/jugar/torre?modo=dialogo&hero=${hero}`;
  document.body.append(frame);
  try {
    await db.zoneRuns.clear(); await db.storyRuns.clear(); await db.journeyEvents.clear(); await db.saveSlots.clear();
    await activateSlot("slot_1", "SPIRAL", new Date().toISOString());
    localStorage.setItem(LAST_SLOT_KEY, "slot_1");
    await playSavedGame(frame, {hero, width, height}, {capture, stepTimeout: 9000});
    tests.push({name, ok: true});
  } catch (error) {
    tests.push({name, ok: false, error: String(error)});
  } finally {
    frame.remove();
    await db.zoneRuns.clear(); await db.storyRuns.clear(); await db.journeyEvents.clear(); await db.saveSlots.clear();
    localStorage.removeItem(LAST_SLOT_KEY);
  }
}

await runSaved("TC-159 390x844 max: partida guardada, cerrar a medias y retomar", "max", 390, 844);

Object.assign(window, {__sylzeiStorageTests:{tests,filter,registered}});
