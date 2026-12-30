// Hoja local del medidor de la mesa: una sección por pantalla medida, sin
// servicio externo y sin nada que subir.
const esc = text => String(text).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

const MEASURES = [
  ["objeto", "Objeto a la mitad"],
  ["botonesDeTexto", "Botones de texto"],
  ["frases", "Una frase"],
  ["encaje", "Todo dentro"],
  ["toques", "44 por 44"],
  ["rotulos", "Rótulos"],
  ["botonesCaben", "Botones en los cinco"],
];

/** `tables`: [{ id, title, sizes: [{ name, measures }], measures, verdict }] */
export function mesaSheet(tables, title = "Medidor de la mesa de juego · Sylzei", notes = []) {
  const notesHtml = notes.length ? `<p class="notes">${notes.map(note => esc(note)).join(" ")}</p>` : "";
  const head = `<tr><th>Pantalla</th><th>Tamaño</th>${MEASURES.map(([, label]) => `<th>${esc(label)}</th>`).join("")}</tr>`;
  const sections = tables.map(table => {
    const rows = table.sizes.map(size => {
      const cells = MEASURES.map(([id]) => {
        const measure = size.measures.find(item => item.id === id);
        if (!measure) return `<td class="none">—</td>`;
        return `<td class="${measure.ok ? "ok" : "bad"}" title="${esc(measure.fails.join(" · "))}">${measure.ok ? "sí" : "no"}</td>`;
      }).join("");
      return `<tr><th scope="row">${esc(table.title ?? table.id)}</th><td>${esc(size.name)}</td>${cells}</tr>`;
    }).join("\n");
    const all = table.measures ?? table.sizes.flatMap(size => size.measures);
    const failing = all.filter(measure => !measure.ok);
    if (!all.length) {
      // Una pantalla que no abrió no se da por buena: se dice y no se pinta la tabla.
      return `<section><h2>${esc(table.title ?? table.id)}</h2><p class="verdict bad">Sin medir</p><p>${esc(table.note ?? "no se pudo abrir la pantalla")}</p></section>`;
    }
    const detail = failing.length
      ? `<ul>${failing.flatMap(measure => measure.fails.map(fail => `<li><strong>${esc(measure.title)}:</strong> ${esc(fail)}</li>`)).join("")}</ul>`
      : `<p class="clean">Pasa las siete medidas a los cinco tamaños.</p>`;
    return `<section><h2>${esc(table.title ?? table.id)}</h2><p class="verdict ${failing.length ? "bad" : "ok"}">${failing.length ? `${failing.length} ${failing.length === 1 ? "medida en rojo" : "medidas en rojo"}` : "En verde"}</p>${detail}<table><thead>${head}</thead><tbody>${rows}</tbody></table></section>`;
  }).join("\n");
  return `<!doctype html>
<html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>body{font:1rem system-ui;background:#141925;color:#f7f4ee;margin:2rem}section{margin-bottom:2.5rem}table{border-collapse:collapse;width:100%}th,td{border-bottom:1px solid #2c3648;padding:.35rem .5rem;text-align:left}thead th{color:#9fb0c9;font-weight:600}td.ok{color:#8fd3a4}td.bad{color:#f0a1a1;font-weight:700}td.none{color:#5a6a80}.verdict.ok{color:#8fd3a4}.verdict.bad{color:#f0a1a1;font-weight:700}ul{margin:.3rem 0 1rem;color:#f0c9c9}small,.notes{color:#9fb0c9}</style>
<h1>${esc(title)}</h1>${notesHtml}
<p>Los cinco tamaños de AC-199: 320×568, 390×844, 820×1180, 844×390 y 1180×820. <strong>Objeto a la mitad</strong>: el objeto del reto ocupa al menos la mitad de la pantalla. <strong>Botones de texto</strong>: dos como mucho. <strong>Una frase</strong>: la del personaje sustituye a la del sistema. <strong>Todo dentro</strong>: nada se sale de la pantalla. <strong>44 por 44</strong>: todo lo que se toca llega a 44 por 44. <strong>Rótulos</strong>: ninguno tapa al héroe ni al objeto. <strong>Botones en los cinco</strong>: todos los botones caben y están en los cinco tamaños.</p>
${sections}</html>
`;
}
