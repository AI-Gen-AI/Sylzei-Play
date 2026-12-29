// Hoja local del medidor: una sección por familia, sin servicio externo ni nada que subir.
const esc = text => String(text).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));

export function difficultySheet(families, title = "Medidor de dificultad · Sylzei", notes = []) {
  const notesHtml = notes.length ? `<p class="notes">${notes.map((note) => String(note)).join(" ")}</p>` : "";
  const sections = families.map(family => {
    const rows = family.levels.map(row => {
      const down = family.drops.includes(row.level), lucky = family.lucky.includes(row.level), gentle = family.gentle.includes(row.level);
      const rate = row.cases ? Math.round(row.randomWins * 100 / row.cases) : 0;
      const marks = [down ? "baja" : "", lucky ? "azar" : "", gentle ? "fácil a propósito" : ""].filter(Boolean).join(", ");
      return `<tr class="${down ? "down" : ""}${lucky ? " lucky" : ""}"><th scope="row">${row.level}${marks ? ` <small>${marks}</small>` : ""}</th>`
        + `<td>${row.steps}${row.repairs ? ` <small>(${row.repairs} de reparar)</small>` : ""}</td>`
        + `<td>${row.decisions}</td><td>${row.answers}</td><td>${rate} % <small>(${row.randomWins}/${row.cases})</small></td><td>${row.drawing}</td></tr>`;
    }).join("\n");
  const summary = [
      `Bajan: ${family.drops.length ? family.drops.join(", ") : "ninguno"}.`,
      `El azar llega al 20 %: ${family.lucky.length ? family.lucky.join(", ") : "en ninguno"}.`,
      `Fáciles a propósito: ${family.gentle.length ? family.gentle.join(", ") : "ninguno"}.`,
    ].join(" ");
    return `<section><h2>${esc(family.id)}</h2><p>${family.levels.length} niveles. ${esc(summary)}</p>`
      + `<table><thead><tr><th>Nivel</th><th>Gestos</th><th>Alternativas</th><th>Respuestas</th><th>Acierto al azar</th><th>Un caso</th></tr></thead><tbody>${rows}</tbody></table></section>`;
  }).join("\n");
  return `<!doctype html>
<html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>body{font:1rem system-ui;background:#141925;color:#f7f4ee;margin:2rem}section{margin-bottom:2.5rem}table{border-collapse:collapse;width:100%}th,td{border-bottom:1px solid #2c3648;padding:.4rem .6rem;text-align:left;vertical-align:middle}thead th{color:#9fb0c9;font-weight:600}tr.down{background:#3a2230}tr.lucky{outline:1px solid #b4722e}small{color:#9fb0c9}.pieces{display:flex;gap:.25rem;flex-wrap:wrap;align-items:center}.row{margin:.25rem 0 0;font:600 .85rem ui-monospace,monospace;color:#9fb0c9}.chip{font-size:.75rem;padding:.1rem .35rem;border-radius:.3rem;background:#2c3648}.chip.heard{background:#2f5d3f}.chip.covered{background:#3d3a52}.chip.missing{background:#3a4a5e}.chip.broken{background:#4a2f3a}</style>
<h1>${esc(title)}</h1>${notesHtml}<p>Gestos: lo que toca el niño, con reparar contando uno. Alternativas: jugadas que puede sopesar a lo largo de la solución. El acierto al azar es el de quien no mira el caso. <strong>baja</strong>: puntúa menos que el nivel anterior del mismo tramo. <strong>azar</strong>: llega al 20 %. <strong>fácil a propósito</strong>: respiro declarado.</p>
${sections}</html>\n`;
}
