// Hoja local del medidor: una sección por familia, sin servicio externo ni nada que subir.
const esc = text => String(text).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));

export function difficultySheet(families, title = "Medidor de dificultad · Sylzei") {
  const sections = families.map(family => {
    const rows = family.levels.map(row => {
      const flagged = family.drops.includes(row.level);
      const rate = row.cases ? Math.round(row.randomWins * 100 / row.cases) : 0;
      return `<tr${flagged ? ' class="down"' : ""}><th scope="row">${row.level}${flagged ? " ⚠" : ""}</th><td>${row.steps}</td><td>${row.decisions}</td>`
        + `<td>${row.answers}</td><td>${rate} % <small>(${row.randomWins}/${row.cases})</small></td><td>${row.drawing}</td></tr>`;
    }).join("\n");
    return `<section><h2>${esc(family.id)}</h2>`
      + `<p>${family.levels.length} niveles. Bajan: ${family.drops.length ? family.drops.join(", ") : "ninguno"}.</p>`
      + `<table><thead><tr><th>Nivel</th><th>Pasos</th><th>Decisiones</th><th>Respuestas</th><th>Acierto al azar</th><th>Un caso</th></tr></thead><tbody>${rows}</tbody></table></section>`;
  }).join("\n");
  return `<!doctype html>
<html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>body{font:1rem system-ui;background:#141925;color:#f7f4ee;margin:2rem}section{margin-bottom:2.5rem}table{border-collapse:collapse;width:100%}th,td{border-bottom:1px solid #2c3648;padding:.4rem .6rem;text-align:left;vertical-align:middle}thead th{color:#9fb0c9;font-weight:600}tr.down{background:#3a2230}small{color:#9fb0c9}.pieces{display:flex;gap:.25rem}.row{margin:.25rem 0 0;font:600 .85rem ui-monospace,monospace;color:#9fb0c9}</style>
<h1>${esc(title)}</h1><p>Pasos y decisiones salen de la solución del motor. El acierto al azar es el de quien no mira el caso. La fila marcada es un nivel que baja respecto del anterior del mismo tramo.</p>
${sections}</html>\n`;
}
