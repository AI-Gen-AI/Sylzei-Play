// The runner admits only predictable lowercase slugs before constructing filenames.
export function evidenceSheet(files) {
  const frames = files.map(file => `<figure><a href="${file}"><img src="${file}" alt="${file.slice(0,-4)}" loading="lazy"></a><figcaption>${file.slice(0,-4)}</figcaption></figure>`).join("\n");
  return `<!doctype html>
<html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Taller Sylzei · recorrido a pie</title>
<style>body{font:1rem system-ui;background:#141925;color:#f7f4ee;margin:2rem}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,16rem),1fr));gap:1rem}figure{margin:0;background:#232c3d;padding:.75rem;border-radius:.5rem}img{width:100%;height:11rem;object-fit:contain}figcaption{margin-top:.5rem;overflow-wrap:anywhere}</style>
<h1>Taller Sylzei · recorrido a pie</h1><p>${files.length} capturas. Abre una imagen para verla en su tamaño original.</p><main>${frames}</main></html>\n`;
}
