// 3.6.4.05 · Medidor de la mesa de juego (AC-199)
//
// Mide la pantalla de un reto, no el motor: qué tamaño tiene el objeto, cuántos
// botones de texto hay, cuántas frases se ven, si todo cabe en la pantalla, si
// todo lo que se toca llega a 44 por 44, si algún rótulo tapa al héroe o al
// objeto, y si todos los botones caben en los cinco tamaños.
//
// No dibuja la pantalla ni la cambia: recibe rectángulos medidos en el navegador
// y devuelve el veredicto de cada medida. El colector que los mide vive en
// `collect.ts` y el contrato de atributos, en el README.

/** Los cinco tamaños que pide AC-199, en el orden en que se enseñan. */
export const MESA_SIZES = [
  { name: "320x568", width: 320, height: 568 },
  { name: "390x844", width: 390, height: 844 },
  { name: "820x1180", width: 820, height: 1180 },
  { name: "844x390", width: 844, height: 390 },
  { name: "1180x820", width: 1180, height: 820 },
] as const;

/** La mesa de juego pide el objeto a la mitad de la pantalla o más. */
export const OBJECT_SHARE = 0.5;
/** Dos botones de texto como mucho: probar y pista. */
export const MAX_TEXT_BUTTONS = 2;
/** Una sola frase a la vista. */
export const MAX_PHRASES = 1;
/** Todo lo que se toca, de 44 por 44 o más. */
export const MIN_TOUCH = 44;
/** Medio píxel de holgura: el navegador redondea y no queremos fallos por eso. */
const SLACK = 0.5;

export type MesaRect = { x: number; y: number; width: number; height: number };
export type MesaSize = { name: string; width: number; height: number };

export type MesaPiece = {
  /** Nombre estable de la pieza: se usa para compararla entre tamaños. */
  id: string;
  rect: MesaRect;
  /** Lo que se lee en la pieza. Sin palabras, no es un botón de texto. */
  words?: string;
  /**
   * Solo en rótulos: si se pinta por encima de lo que tapa. `false` cuando la
   * pieza va detrás y el objeto la oculta; sin dato se da por encima, que es lo
   * que hay que demostrar.
   */
  above?: boolean;
};

export type MesaView = {
  size: MesaSize;
  object?: MesaPiece;
  hero?: MesaPiece;
  labels?: MesaPiece[];
  phrases?: MesaPiece[];
  buttons?: MesaPiece[];
  touches?: MesaPiece[];
  /** Las piezas tocables del objeto: lo que de verdad hay que ver y tocar. */
  pieces?: MesaPiece[];
};

export type MesaMeasure = {
  id: string;
  title: string;
  ok: boolean;
  detail: string;
  fails: string[];
  /** Lo que no rompe la medida pero hay que mirar. */
  notes?: string[];
};

const round = (value: number) => Math.round(value * 10) / 10;
const area = (rect: MesaRect) => Math.max(0, rect.width) * Math.max(0, rect.height);

/** Área del cruce de dos rectángulos, en píxeles cuadrados. */
export function overlapArea(a: MesaRect, b: MesaRect): number {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return width > 0 && height > 0 ? width * height : 0;
}

/** Si la pieza está entera dentro de la pantalla. */
export function fitsInside(piece: MesaPiece, size: MesaSize): boolean {
  const { x, y, width, height } = piece.rect;
  return x >= -SLACK && y >= -SLACK && x + width <= size.width + SLACK && y + height <= size.height + SLACK;
}

/** Un botón de texto es el que enseña palabras; el dibujo con nombre para el lector no cuenta. */
export function isTextButton(piece: MesaPiece): boolean {
  return /[\p{L}\p{N}]/u.test(piece.words ?? "");
}

const describe = (piece: MesaPiece) => `${piece.id} (${round(piece.rect.x)},${round(piece.rect.y)} ${round(piece.rect.width)}×${round(piece.rect.height)})`;

function measure(id: string, title: string, fails: string[], okDetail: string, notes: string[] = []): MesaMeasure {
  return {
    id, title, ok: fails.length === 0,
    detail: fails.length ? `${fails.length} ${fails.length === 1 ? "fallo" : "fallos"}` : okDetail,
    fails, ...(notes.length ? { notes } : {}),
  };
}

/** Las medidas de un tamaño: las cinco de AC-199 más los rótulos. */
export function measureView(view: MesaView): MesaMeasure[] {
  const { size } = view;
  const labels = view.labels ?? [];
  const phrases = view.phrases ?? [];
  const buttons = view.buttons ?? [];
  const touches = view.touches ?? [];

  // 1 · El objeto ocupa al menos la mitad de la pantalla.
  const objectFails: string[] = [];
  if (!view.object) objectFails.push(`${size.name}: el reto no declara objeto`);
  else {
    const share = area(view.object.rect) / (size.width * size.height);
    if (share + 1e-9 < OBJECT_SHARE) objectFails.push(`${size.name}: el objeto ocupa el ${Math.round(share * 100)} % de la pantalla y pide el ${Math.round(OBJECT_SHARE * 100)} %`);
  }

  // 2 · Botones de texto, dos como mucho.
  const textButtons = buttons.filter(isTextButton);
  const buttonFails = textButtons.length > MAX_TEXT_BUTTONS
    ? [`${size.name}: ${textButtons.length} botones de texto (${textButtons.map(button => button.id).join(", ")}), y son dos como mucho`]
    : [];

  // 3 · Una sola frase a la vista.
  const phraseFails = phrases.length > MAX_PHRASES
    ? [`${size.name}: ${phrases.length} frases a la vista (${phrases.map(phrase => phrase.id).join(", ")}) y solo puede haber una`]
    : [];

  // 4 · Todo dentro de la pantalla.
  const pieces = view.pieces ?? [];
  const all = [view.object, view.hero, ...labels, ...phrases, ...buttons, ...touches, ...pieces].filter((piece): piece is MesaPiece => Boolean(piece));
  const seen = new Set<string>();
  const fitFails: string[] = [];
  for (const piece of all) {
    if (seen.has(piece.id)) continue;
    seen.add(piece.id);
    if (!fitsInside(piece, size)) fitFails.push(`${size.name}: ${describe(piece)} se sale de la pantalla`);
  }

  // 5 · Todo lo que se toca, de 44 por 44 o más.
  const touchFails: string[] = [];
  const touched = new Map<string, MesaPiece>();
  for (const piece of [...touches, ...buttons, ...pieces]) if (!touched.has(piece.id)) touched.set(piece.id, piece);
  for (const piece of touched.values()) {
    const small = piece.rect.width + SLACK < MIN_TOUCH || piece.rect.height + SLACK < MIN_TOUCH;
    if (small) touchFails.push(`${size.name}: ${describe(piece)} se toca y no llega a ${MIN_TOUCH} por ${MIN_TOUCH}`);
  }

  // 6 · Ningún rótulo tapa al héroe ni al objeto.
  // Al objeto se le llega por sus piezas: un rótulo puede vivir en el hueco del
  // tablero, pero no encima de una piedra, una ficha o una pieza que se toca.
  // Si el objeto no declara piezas, se mira su rectángulo entero.
  const coverFails: string[] = [];
  const coverNotes: string[] = [];
  for (const label of labels) {
    if (label.above === false) continue;
    if (view.hero) {
      const overlap = overlapArea(label.rect, view.hero.rect);
      if (overlap > 0) coverFails.push(`${size.name}: el rótulo ${describe(label)} tapa al héroe ${view.hero.id} en ${round(overlap)} px²`);
    }
    let coversPiece = false;
    for (const piece of pieces) {
      const overlap = overlapArea(label.rect, piece.rect);
      if (overlap > 0) {
        coversPiece = true;
        coverFails.push(`${size.name}: el rótulo ${describe(label)} tapa la pieza ${piece.id} en ${round(overlap)} px²`);
      }
    }
    if (!view.object) continue;
    const objectOverlap = overlapArea(label.rect, view.object.rect);
    if (objectOverlap > 0 && !pieces.length) {
      coverFails.push(`${size.name}: el rótulo ${describe(label)} tapa al objeto ${view.object.id} en ${round(objectOverlap)} px²`);
    } else if (objectOverlap > 0 && !coversPiece) {
      coverNotes.push(`${size.name}: el rótulo ${describe(label)} se apoya en el objeto ${view.object.id} (${round(objectOverlap)} px²) sin tapar ninguna pieza`);
    }
  }

  return [
    measure("objeto", "El objeto ocupa al menos la mitad de la pantalla", objectFails,
      view.object ? `${size.name}: el objeto ocupa el ${Math.round((area(view.object.rect) / (size.width * size.height)) * 100)} % de la pantalla` : ""),
    measure("botonesDeTexto", "Botones de texto, dos como mucho", buttonFails,
      `${size.name}: ${textButtons.length} de ${buttons.length} botones son de texto`),
    measure("frases", "Una sola frase a la vista", phraseFails,
      `${size.name}: ${phrases.length} ${phrases.length === 1 ? "frase" : "frases"} a la vista`),
    measure("encaje", "Todo dentro de la pantalla", fitFails,
      `${size.name}: ${seen.size} piezas dentro de la pantalla`),
    measure("toques", `Todo lo que se toca llega a ${MIN_TOUCH} por ${MIN_TOUCH}`, touchFails,
      `${size.name}: ${touched.size} cosas que se tocan, todas de ${MIN_TOUCH} por ${MIN_TOUCH} o más`),
    measure("rotulos", "Ningún rótulo tapa al héroe ni al objeto", coverFails,
      `${size.name}: ${labels.length} ${labels.length === 1 ? "rótulo" : "rótulos"}, ninguno encima de lo que importa`, coverNotes),
  ];
}

/**
 * La mesa entera: las medidas de cada tamaño más la de los botones, que solo
 * tiene sentido mirando los cinco a la vez.
 */
export function measureTable(views: MesaView[]): MesaMeasure[] {
  const measures = views.flatMap(measureView);

  const buttonFails: string[] = [];
  const byName = new Map(views.map(view => [view.size.name, view]));
  for (const size of MESA_SIZES) if (!byName.has(size.name)) buttonFails.push(`falta el tamaño ${size.name}`);
  const names = new Set(views.map(view => view.size.name));
  for (const name of names) {
    const view = byName.get(name)!;
    for (const button of view.buttons ?? []) {
      if (!fitsInside(button, view.size)) buttonFails.push(`${name}: el botón ${describe(button)} no cabe en la pantalla`);
    }
  }
  // Un botón que existe a un tamaño y desaparece a otro no cabe en los cinco.
  const perSize = new Map<string, Set<string>>();
  for (const view of views) perSize.set(view.size.name, new Set((view.buttons ?? []).map(button => button.id)));
  const everyButton = new Set([...perSize.values()].flatMap(ids => [...ids]));
  for (const id of everyButton) {
    const missing = views.filter(view => !perSize.get(view.size.name)!.has(id)).map(view => view.size.name);
    if (missing.length) buttonFails.push(`el botón ${id} no aparece a ${missing.join(", ")}`);
  }
  const total = views.reduce((sum, view) => sum + (view.buttons ?? []).length, 0);

  return [...measures, measure("botonesCaben", "Todos los botones caben en los cinco tamaños", buttonFails,
    `${views.length} tamaños medidos, ${total} botones, todos dentro de su pantalla y presentes en los cinco`)];
}

/** El resumen de una mesa: si pasa todo y qué medidas fallan. */
export function mesaVerdict(measures: MesaMeasure[]): { ok: boolean; failed: string[] } {
  const failed = measures.filter(measure => !measure.ok).map(measure => measure.id);
  return { ok: failed.length === 0, failed: [...new Set(failed)] };
}
