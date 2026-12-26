import {playWalk, type Journey} from "./player";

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

Object.assign(window, {__sylzeiStorageTests:{tests,filter,registered}});
