import {comparePixels, pairScreens} from "./compare";

const form = document.querySelector("form")!;
const approvedInput = document.querySelector<HTMLInputElement>("#approved")!;
const candidateInput = document.querySelector<HTMLInputElement>("#candidate")!;
const submit = form.querySelector("button")!;
const progress = document.querySelector<HTMLElement>("#progress")!;
const results = document.querySelector<HTMLElement>("#results")!;
const urls: string[] = [];
const number = new Intl.NumberFormat("es-ES");
const pngSignature = [137,80,78,71,13,10,26,10];

function revokePreviews() {
  for (const url of urls.splice(0)) URL.revokeObjectURL(url);
}

function images(input: HTMLInputElement) {
  const found = new Map<string, File>();
  for (const file of Array.from(input.files ?? [])) {
    if (!file.name.toLowerCase().endsWith(".png") || file.webkitRelativePath.split("/").length > 2) continue;
    found.set(file.name, file);
  }
  return found;
}

async function pixels(file: File) {
  const signature = new Uint8Array(await file.slice(0,8).arrayBuffer());
  if (!pngSignature.every((value,i) => signature[i] === value)) throw Error("No es un PNG");
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = new OffscreenCanvas(bitmap.width,bitmap.height);
    const ctx = canvas.getContext("2d", {willReadFrequently:true})!;
    ctx.drawImage(bitmap,0,0);
    return ctx.getImageData(0,0,bitmap.width,bitmap.height);
  } finally {
    bitmap.close();
  }
}

function figure(file: Blob, label: string) {
  const url = URL.createObjectURL(file);
  urls.push(url);
  const figure = document.createElement("figure");
  const link = document.createElement("a");
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener";
  const img = document.createElement("img");
  img.src = url;
  img.alt = label;
  img.loading = "lazy";
  const caption = document.createElement("figcaption");
  caption.textContent = label;
  link.append(img);
  figure.append(link,caption);
  return figure;
}

function addResult(name: string, message: string, images: HTMLElement[] = []) {
  const row = document.createElement("article");
  const title = document.createElement("h2");
  const text = document.createElement("p");
  title.textContent = name;
  text.textContent = message;
  row.append(title,text);
  if (images.length) {
    const group = document.createElement("div");
    group.className = "captures";
    group.append(...images);
    row.append(group);
  }
  results.append(row);
}

async function run(approved: Map<string,File>, candidate: Map<string,File>) {
  const pairs = pairScreens([...approved.keys()],[...candidate.keys()]);
  const equal: string[] = [];
  for (const [i, pair] of pairs.entries()) {
    const {name,kind} = pair;
    progress.textContent = `Comparando ${i+1} de ${pairs.length}…`;
    if (kind === "missing") { addResult(name,"Falta en la tanda candidata."); continue; }
    if (kind === "added") { addResult(name,"Pantalla nueva, sin captura aprobada."); continue; }
    const before = approved.get(name)!, after = candidate.get(name)!;
    try {
      const left = await pixels(before), right = await pixels(after);
      const diff = comparePixels(left,right);
      if (diff.kind === "equal") { equal.push(name); continue; }
      if (diff.kind === "size") {
        addResult(name, `Tamaño distinto: ${left.width} × ${left.height} frente a ${right.width} × ${right.height}.`,
          [figure(before,"Aprobada"),figure(after,"Candidata")]);
        continue;
      }
      const canvas = new OffscreenCanvas(right.width,right.height);
      const ctx = canvas.getContext("2d")!;
      const overlay = ctx.createImageData(right.width,right.height);
      overlay.data.set(diff.mask);
      ctx.putImageData(overlay,0,0);
      const marked = await canvas.convertToBlob({type:"image/png"});
      addResult(name, `${number.format(diff.count)} ${diff.count === 1 ? "píxel distinto" : "píxeles distintos"}. El rosa señala la diferencia.`,
        [figure(before,"Aprobada"),figure(after,"Candidata"),figure(marked,"Diferencias en rosa")]);
    } catch {
      addResult(name,"No se pudo leer o comparar el PNG.");
    }
  }
  if (equal.length) {
    const details = document.createElement("details");
    const summary = document.createElement("summary");
    const list = document.createElement("ul");
    summary.textContent = `Iguales (${equal.length})`;
    for (const name of equal) {
      const li = document.createElement("li");
      li.textContent = name;
      list.append(li);
    }
    details.append(summary,list);
    results.append(details);
  }
  progress.textContent = `${pairs.length} pantallas: ${equal.length} iguales y ${pairs.length-equal.length} para revisar.`;
}

for (const input of [approvedInput,candidateInput]) input.addEventListener("change", () => {
  const count = images(input).size;
  document.getElementById(`${input.id}-summary`)!.textContent = `${number.format(count)} ${count === 1 ? "captura PNG" : "capturas PNG"}`;
});

form.addEventListener("submit", async event => {
  event.preventDefault();
  if (submit.disabled) return;
  const approved = images(approvedInput), candidate = images(candidateInput);
  revokePreviews();
  results.replaceChildren();
  if (!approved.size || !candidate.size) {
    progress.textContent = "Cada carpeta debe contener al menos un PNG en el primer nivel.";
    return;
  }
  submit.disabled = approvedInput.disabled = candidateInput.disabled = true;
  try {
    await run(approved,candidate);
  } finally {
    submit.disabled = approvedInput.disabled = candidateInput.disabled = false;
  }
});
