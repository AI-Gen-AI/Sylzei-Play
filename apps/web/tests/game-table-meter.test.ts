import { describe, expect, it } from "vitest";
import {
  MESA_SIZES, MIN_TOUCH, measureTable, measureView, mesaVerdict, overlapArea,
  type MesaPiece, type MesaView,
} from "../tools/game-table-meter/meter.js";

// Un reto de mentira que cumple la mesa: objeto grande, un héroe, un rótulo al
// lado, una frase, dos botones de texto y un toque de dibujo.
const size = (name: string) => MESA_SIZES.find(item => item.name === name)!;
const piece = (id: string, x: number, y: number, width: number, height: number, extra: Partial<MesaPiece> = {}): MesaPiece =>
  ({ id, rect: { x, y, width, height }, ...extra });

function cleanView(name = "390x844"): MesaView {
  const screen = size(name);
  const objectWidth = Math.round(screen.width * 0.8);
  const objectHeight = Math.round(screen.height * 0.7);
  return {
    size: screen,
    object: piece("tablero", 10, 60, objectWidth, objectHeight),
    hero: piece("heroe", 20, 70, 60, 90),
    labels: [piece("pista", 10, screen.height - 30, 120, 20)],
    phrases: [piece("frase", 10, 10, 200, 24, { words: "Toca la pieza" })],
    buttons: [
      piece("Probar", 10, screen.height - 120, 100, 48, { words: "Probar" }),
      piece("Pista", 120, screen.height - 120, 100, 48, { words: "Pista" }),
    ],
    touches: [piece("piedra", 200, 200, 44, 44)],
  };
}

const only = (measures: ReturnType<typeof measureView>, id: string) => measures.find(measure => measure.id === id)!;

describe("3.6.4.05 · medidor de la mesa de juego (AC-199)", () => {
  it("los cinco tamaños son los que pide AC-199, y solo esos", () => {
    expect(MESA_SIZES.map(item => `${item.width}x${item.height}`)).toEqual(["320x568", "390x844", "820x1180", "844x390", "1180x820"]);
  });

  it("una mesa limpia pasa las siete medidas", () => {
    const measures = measureTable(MESA_SIZES.map(item => cleanView(item.name)));
    expect(mesaVerdict(measures)).toEqual({ ok: true, failed: [] });
    expect(measures.filter(measure => measure.id === "rotulos")).toHaveLength(5);
  });

  it("el objeto por debajo de la mitad de la pantalla falla, y el aviso dice cuánto ocupa", () => {
    const view = cleanView();
    const width = Math.round(view.size.width * 0.9), height = Math.round(view.size.height * 0.45);
    view.object = piece("tablero", 10, 10, width, height);
    const measure = only(measureView(view), "objeto");
    expect(measure.ok).toBe(false);
    expect(measure.fails[0]).toMatch(/el objeto ocupa el \d+ % de la pantalla y pide el 50 %/);
    expect(Number(measure.fails[0].match(/el (\d+) %/)![1])).toBeLessThan(50);
  });

  it("tres botones de texto fallan; el dibujo con nombre para el lector no cuenta como texto", () => {
    const view = cleanView();
    view.buttons!.push(piece("Salir", 240, 700, 60, 48, { words: "Salir" }));
    expect(only(measureView(view), "botonesDeTexto").ok).toBe(false);
    const drawing = cleanView();
    drawing.buttons!.push(piece("regadera", 240, 700, 48, 48, { words: "" }));
    expect(only(measureView(drawing), "botonesDeTexto").ok).toBe(true);
  });

  it("dos frases a la vista fallan: la del personaje sustituye a la del sistema", () => {
    const view = cleanView();
    view.phrases!.push(piece("system", 10, 40, 200, 24, { words: "Elige una" }));
    const measure = only(measureView(view), "frases");
    expect(measure.ok).toBe(false);
    expect(measure.fails[0]).toContain("2 frases");
  });

  it("lo que se sale de la pantalla falla el encaje", () => {
    const view = cleanView();
    view.labels!.push(piece("cola", 300, 800, 120, 20));
    expect(only(measureView(view), "encaje").ok).toBe(false);
  });

  it("un toque de 43 por 48 falla los 44; uno de 44 por 44 pasa", () => {
    const small = cleanView();
    small.touches = [piece("ficha", 200, 200, 43, 48)];
    expect(only(measureView(small), "toques").ok).toBe(false);
    const just = cleanView();
    just.touches = [piece("ficha", 200, 200, MIN_TOUCH, MIN_TOUCH)];
    expect(only(measureView(just), "toques").ok).toBe(true);
  });

  it("nuevo · un rótulo encima del héroe falla, y el aviso dice cuánto lo tapa", () => {
    const view = cleanView();
    view.labels!.push(piece("cartel", 40, 90, 80, 30, { words: "Toca aquí" }));
    const measure = only(measureView(view), "rotulos");
    expect(measure.ok).toBe(false);
    expect(measure.fails[0]).toContain("héroe heroe");
    expect(measure.fails[0]).toContain("px²");
  });

  it("nuevo · un rótulo encima del objeto también falla, aunque no toque al héroe", () => {
    const view = cleanView();
    view.hero = piece("heroe", 20, 70, 60, 90);
    view.labels = [piece("cartel", 300, 500, 60, 20, { words: "Aquí" })];
    const measure = only(measureView(view), "rotulos");
    expect(measure.ok).toBe(false);
    expect(measure.fails[0]).toContain("objeto tablero");
  });

  it("nuevo · un rótulo al lado, sin tocar nada, pasa; y uno que va detrás y el objeto lo oculta se da por bueno", () => {
    expect(only(measureView(cleanView()), "rotulos").ok).toBe(true);
    const behind = cleanView();
    behind.labels = [piece("cartel", 40, 90, 80, 30, { words: "Aquí", above: false })];
    expect(only(measureView(behind), "rotulos").ok).toBe(true);
  });

  it("nuevo · el cruce se mide en píxeles cuadrados, y dos cajas que solo se rozan no cuentan", () => {
    expect(overlapArea({ x: 0, y: 0, width: 10, height: 10 }, { x: 5, y: 5, width: 10, height: 10 })).toBe(25);
    expect(overlapArea({ x: 0, y: 0, width: 10, height: 10 }, { x: 10, y: 0, width: 10, height: 10 })).toBe(0);
    const touching = cleanView();
    touching.object = piece("tablero", 0, 600, 200, 200);
    touching.hero = piece("heroe", 100, 100, 60, 90);
    touching.labels = [piece("cartel", 160, 100, 60, 20, { words: "Aquí" })];
    expect(only(measureView(touching), "rotulos").ok).toBe(true);
  });

  it("nuevo · todos los botones caben: uno que se sale a 320×568 falla aunque en los otros cuatro esté bien", () => {
    const views = MESA_SIZES.map(item => cleanView(item.name));
    const small = views.find(view => view.size.name === "320x568")!;
    small.buttons!.push(piece("Extra", 280, 500, 90, 48, { words: "Extra" }));
    for (const view of views) if (view.size.name !== "320x568") view.buttons!.push(piece("Extra", 280, 500, 60, 48, { words: "Extra" }));
    const measure = measureTable(views).find(item => item.id === "botonesCaben")!;
    expect(measure.ok).toBe(false);
    expect(measure.fails[0]).toContain("320x568");
  });

  it("nuevo · todos los botones caben: si falta uno de los cinco tamaños, la medida falla y lo dice", () => {
    const views = MESA_SIZES.filter(item => item.name !== "844x390").map(item => cleanView(item.name));
    const measure = measureTable(views).find(item => item.id === "botonesCaben")!;
    expect(measure.ok).toBe(false);
    expect(measure.fails[0]).toContain("falta el tamaño 844x390");
  });

  it("nuevo · todos los botones caben: un botón que desaparece a un tamaño no cabe en los cinco", () => {
    const views = MESA_SIZES.map(item => cleanView(item.name));
    const small = views.find(view => view.size.name === "320x568")!;
    small.buttons = small.buttons!.filter(button => button.id !== "Pista");
    const measure = measureTable(views).find(item => item.id === "botonesCaben")!;
    expect(measure.ok).toBe(false);
    expect(measure.fails[0]).toContain("Pista no aparece a 320x568");
  });

  it("nuevo · con las piezas declaradas, un rótulo encima de una piedra falla; uno en el hueco del tablero pasa y se apunta", () => {
    const over = cleanView();
    over.pieces = [piece("piedra 1", 200, 300, 44, 44)];
    over.labels = [piece("cartel", 190, 290, 60, 20, { words: "Aquí" })];
    const fails = only(measureView(over), "rotulos");
    expect(fails.ok).toBe(false);
    expect(fails.fails[0]).toContain("piedra 1");

    const gutter = cleanView();
    gutter.pieces = [piece("piedra 1", 200, 300, 44, 44)];
    gutter.labels = [piece("cartel", 20, 400, 60, 20, { words: "Aquí" })];
    const note = only(measureView(gutter), "rotulos");
    expect(note.ok).toBe(true);
    expect(note.notes?.[0]).toContain("sin tapar ninguna pieza");
  });

  it("las piezas del objeto también cuentan para el encaje y para los 44", () => {
    const view = cleanView();
    view.pieces = [piece("ficha", 200, 200, 40, 40)];
    const measures = measureView(view);
    expect(only(measures, "toques").ok).toBe(false);
    view.pieces = [piece("ficha", 380, 200, 44, 44)];
    expect(only(measureView(view), "encaje").ok).toBe(false);
  });

  it("la mesa entera, con un rótulo encima del héroe en un solo tamaño, se marca y dice dónde", () => {
    const views = MESA_SIZES.map(item => cleanView(item.name));
    views.find(view => view.size.name === "844x390")!.labels!.push(piece("cartel", 30, 80, 60, 24, { words: "Aquí" }));
    const verdict = mesaVerdict(measureTable(views));
    expect(verdict.ok).toBe(false);
    expect(verdict.failed).toEqual(["rotulos"]);
  });
});
