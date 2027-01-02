// El colector: lo que se ejecuta dentro de la página para convertir una pantalla
// en los rectángulos que mide `meter.ts`. Se pasa como texto a Chrome, así que
// no puede importar nada ni usar nada que no exista en el navegador.

/**
 * Devuelve el nombre estable de una pieza. Es lo que se compara entre tamaños,
 * así que no puede depender del estado (una piedra tapada y una destapada son
 * la misma piedra) ni del tamaño.
 */
const NAMING = String.raw`
  const name = (el, fallback) => {
    if (el.dataset.mesaId) return el.dataset.mesaId;
    if (el.id) return el.id;
    if (el.dataset.stone !== undefined) return "piedra " + (Number(el.dataset.stone) + 1);
    if (el.dataset.card !== undefined && el.dataset.note !== undefined) return "tarjeta " + (Number(el.dataset.card) + 1) + " nota " + (Number(el.dataset.note) + 1);
    if (el.dataset.card !== undefined) return "tarjeta " + (Number(el.dataset.card) + 1);
    if (el.dataset.piece !== undefined) return "pieza " + (Number(el.dataset.piece) + 1);
    if (el.dataset.tray !== undefined) return "bandeja " + el.dataset.tray;
    const aria = (el.getAttribute("aria-label") || "").trim();
    if (aria) return aria.slice(0, 40);
    const words = (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim();
    if (words) return words.slice(0, 40);
    return fallback;
  };
`;

/** El colector entero, como texto para `Runtime.evaluate`. */
export const COLLECT = `(function (roles) {
  const round = value => Math.round(value * 10) / 10;
  const rectOf = el => { const r = el.getBoundingClientRect(); return { x: round(r.x), y: round(r.y), width: round(r.width), height: round(r.height) }; };
  const wordsOf = el => (el.innerText || el.textContent || "").replace(/\\s+/g, " ").trim().slice(0, 40);
  const visible = el => {
    if (!el.getClientRects().length) return false;
    const style = getComputedStyle(el);
    return style.visibility !== "hidden" && style.display !== "none" && Number(style.opacity) > 0;
  };
  ${NAMING}
  const all = selector => selector ? [...document.querySelectorAll(selector)].filter(visible) : [];
  const pieceOf = (el, fallback) => ({ id: name(el, fallback), rect: rectOf(el), words: wordsOf(el) });
  const list = (selector, prefix) => all(selector).map((el, index) => pieceOf(el, prefix + " " + (index + 1)));
  const object = all(roles.objeto)[0] || null;
  const hero = all(roles.heroe)[0] || null;
  const buttons = [...document.querySelectorAll("button, [role='button']")].filter(visible)
    .map((el, index) => pieceOf(el, "boton " + (index + 1)));
  return {
    size: { name: roles.size.name, width: innerWidth, height: innerHeight },
    object: object ? pieceOf(object, "objeto") : undefined,
    hero: hero ? pieceOf(hero, "heroe") : undefined,
    labels: list(roles.rotulos, "rotulo"),
    phrases: list(roles.frases, "frase"),
    pieces: list(roles.piezas, "pieza"),
    touches: list(roles.toques, "toque"),
    buttons,
  };
})`;
