import { describe, expect, it } from "vitest";
import { checkLevel, checkPredict, ejecutar, mundo } from "../../scripts/ayudante-check.mjs";
import * as ladder from "../../scripts/draft-helper-ladder.mjs";

type Nivel = { level: number; cartas: { id: string }[]; respuesta: string[] };
const niveles = ladder.niveles as Nivel[];
const resumen = ladder.resumen as { niveles: number; ok: boolean; filasMal: number[]; faltan: unknown[]; problemas: string[]; casas: unknown[] };

// Explicar a otro: el ayudante hace literalmente lo que se le dice, y se para donde no puede seguir.
const inicio = mundo({
  sitio: "patio",
  cosas: [
    { id: "llave", sitio: "gancho" },
    { id: "puerta", sitio: "cobertizo", llave: "llave" },
    { id: "fusible", sitio: "cobertizo", tras: "puerta" },
    { id: "luz", sitio: "cobertizo", tras: "puerta", llave: "fusible" },
  ],
});

const carta = (id: string, paso: Record<string, string>) => ({ id, texto: id, paso });

describe("3.6.7.09 · el ayudante hace lo que se le dice", () => {
  it("se para en el paso que no puede dar y dice por qué", () => {
    const pasos = [carta("abre", { op: "abrir", que: "puerta" }), carta("coge", { op: "coger", que: "llave" })];
    const r = ejecutar(inicio, pasos.map((c) => c.paso));
    expect(r.para).toBe(0);
    expect(r.falla).toContain("puerta");
  });

  it("no coge lo que está detrás de una puerta cerrada", () => {
    const pasos = [
      carta("ir-gancho", { op: "ir", a: "gancho" }),
      carta("coge-llave", { op: "coger", que: "llave" }),
      carta("ir-cobertizo", { op: "ir", a: "cobertizo" }),
      carta("coge-fusible", { op: "coger", que: "fusible" }),
    ];
    const r = ejecutar(inicio, pasos.map((c) => c.paso));
    expect(r.para).toBe(3);
  });

  it("sin el fusible la luz no se enciende", () => {
    const pasos = [
      carta("ir-gancho", { op: "ir", a: "gancho" }),
      carta("coge-llave", { op: "coger", que: "llave" }),
      carta("ir-cobertizo", { op: "ir", a: "cobertizo" }),
      carta("abre", { op: "abrir", que: "puerta" }),
      carta("luz", { op: "encender", que: "luz" }),
    ];
    const r = ejecutar(inicio, pasos.map((c) => c.paso));
    expect(r.para).toBe(4);
  });

  it("un solo orden consigue la meta, y es el de la tabla", () => {
    const cartas = [
      carta("ir-gancho", { op: "ir", a: "gancho" }),
      carta("coge-llave", { op: "coger", que: "llave" }),
      carta("ir-cobertizo", { op: "ir", a: "cobertizo" }),
      carta("abre", { op: "abrir", que: "puerta" }),
      carta("coge-fusible", { op: "coger", que: "fusible" }),
      carta("luz", { op: "encender", que: "luz" }),
    ];
    const level = {
      level: 99,
      inicio,
      cartas,
      meta: [{ que: "fusible", enMano: true }, { que: "luz", encendida: true }],
      respuesta: ["ir-gancho", "coge-llave", "ir-cobertizo", "abre", "coge-fusible", "luz"],
    };
    expect(checkLevel(level).ok).toBe(true);
  });

  it("en predecir, de las cuatro respuestas solo una dice dónde se para", () => {
    const tirada = [
      carta("a", { op: "ir", a: "gancho" }),
      carta("b", { op: "coger", que: "llave" }),
      carta("c", { op: "abrir", que: "puerta" }),
      carta("d", { op: "ir", a: "cobertizo" }),
    ];
    const opciones = tirada.map((c, i) => ({ id: `s${i + 1}`, texto: c.texto, para: i }));
    const r = checkPredict({ level: 99, inicio, pasos: tirada, opciones, respuesta: "s3" });
    expect(r.para).toBe(2);
    expect(r.aciertan).toEqual(["s3"]);
    expect(r.ok).toBe(true);
  });

  it("una palabra con dos sentidos: el ayudante coge la que tiene a mano", () => {
    // Tramo 2: dos cosas se llaman «llave» y el ayudante no adivina; coge la que está donde él está.
    const dos = mundo({
      sitio: "cocina",
      cosas: [
        { id: "llave-puerta", nombre: "llave", sitio: "gancho" },
        { id: "llave-grifo", nombre: "llave", sitio: "cocina" },
        { id: "puerta", sitio: "cobertizo", llave: "llave-puerta" },
      ],
    });
    const coge = ejecutar(dos, [{ op: "coger", que: "llave" }]);
    expect(coge.falla).toBeUndefined();
    expect(coge.mundo.mano).toEqual(["llave-grifo"]);
    const abre = ejecutar(dos, [
      { op: "coger", que: "llave" },
      { op: "ir", a: "cobertizo" },
      { op: "abrir", que: "puerta" },
    ]);
    expect(abre.para).toBe(2);
    expect(abre.falla).toContain("llave");
  });

  it("con una «llave» en la mano no coge otra que se llame igual (regla declarada)", () => {
    // Lo que avisó QA: el ayudante no distingue dos cosas por su nombre. Si ya lleva una «llave», pedir «coge
    // llave» se para, aunque la otra esté en el suelo a sus pies. Es a propósito: el ayudante hace lo que se le
    // dice y no elige por su cuenta. Los niveles del tramo 2 no pueden depender de esto sin decirlo.
    const dos = mundo({
      sitio: "cocina",
      cosas: [
        { id: "llave-puerta", nombre: "llave", sitio: "gancho" },
        { id: "llave-grifo", nombre: "llave", sitio: "cocina" },
      ],
    });
    const r = ejecutar(dos, [{ op: "coger", que: "llave" }, { op: "coger", que: "llave" }]);
    expect(r.para).toBe(1);
    expect(r.falla).toContain("ya lleva llave en la mano");
  });

  it("si la llave buena no está a mano, la puerta no se abre", () => {
    const dos = mundo({
      sitio: "cocina",
      cosas: [
        { id: "llave-puerta", nombre: "llave", sitio: "gancho" },
        { id: "llave-grifo", nombre: "llave", sitio: "cocina" },
        { id: "puerta", sitio: "cobertizo", llave: "llave-puerta" },
      ],
    });
    const bien = ejecutar(dos, [
      { op: "ir", a: "gancho" },
      { op: "coger", que: "llave" },
      { op: "ir", a: "cobertizo" },
      { op: "abrir", que: "puerta" },
    ]);
    expect(bien.para).toBeNull();
    expect(bien.mundo.cosas.find((c: { id: string }) => c.id === "puerta")!.abierta).toBe(true);
  });

  it("la tabla del tramo 1 pasa: diez casas distintas y ninguna estrategia ciega", () => {
    expect(resumen.niveles).toBe(10);
    expect(resumen.filasMal).toEqual([]);
    expect(resumen.faltan).toEqual([]);
    expect(resumen.problemas).toEqual([]);
    expect(resumen.ok).toBe(true);
    expect(niveles.length).toBe(10);
    expect(resumen.casas.length).toBeGreaterThanOrEqual(5);
  });

  it("los pasos no bajan dentro del tramo", () => {
    for (let i = 1; i < niveles.length; i++) {
      expect(niveles[i]!.cartas.length).toBeGreaterThanOrEqual(niveles[i - 1]!.cartas.length);
    }
  });
});
