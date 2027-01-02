import { describe, expect, it } from "vitest";
import { checkLevel, checkPredict, consistentOrders, contradiction } from "../../scripts/ordenar-check.mjs";
import { HISTORIAS } from "../../scripts/draft-order-ladder.mjs";

// AC-186: cada carta declara lo que se ve; el programa prueba todos los órdenes y el nivel solo vale si uno,
// y nada más que uno, no se contradice. Cada historia tiene sus propios rasgos y su propia causa.
const historia = HISTORIAS.find((h) => h.id === "vela")!;
const carta = (id: string, ve: Record<string, string>) => ({ id, texto: id, ve });

describe("AC-186 · comprobador de Ordenar las pruebas", () => {
  it("el camino de una historia se sostiene y no se puede desordenar", () => {
    const cartas = historia.cartas.slice(0, 4);
    const ordenes = consistentOrders(historia, cartas);
    expect(ordenes[0]).toEqual(cartas.map((c: { id: string }) => c.id));
  });

  it("cambiar dos cosas a la vez se contradice", () => {
    const a = carta("a", { vela: "alta", llama: "encendida", plato: "limpio" });
    const b = carta("b", { vela: "corta", llama: "apagada", plato: "limpio" });
    expect(contradiction(historia, a, b)).not.toBeNull();
  });

  it("la vela solo se acorta si está encendida, y no vuelve a crecer", () => {
    const encendida = carta("e", { vela: "alta", llama: "encendida", plato: "limpio" });
    const apagada = carta("a", { vela: "alta", llama: "apagada", plato: "limpio" });
    const corta = carta("c", { vela: "mediada", llama: "apagada", plato: "limpio" });
    const mediada = carta("l", { vela: "mediada", llama: "encendida", plato: "limpio" });
    const alta2 = carta("m", { vela: "alta", llama: "encendida", plato: "limpio" });
    expect(contradiction(historia, apagada, corta)).not.toBeNull();
    expect(contradiction(historia, corta, alta2)).not.toBeNull();
    expect(contradiction(historia, encendida, mediada)).toBeNull();
  });

  it("cada historia tiene su causa: seis rasgos distintos", () => {
    const formas = new Set(HISTORIAS.map((h) => Object.keys(h.rasgos).sort().join(",")));
    expect(HISTORIAS).toHaveLength(6);
    expect(formas.size).toBe(6);
  });

  it("en predecir, de las cuatro cartas ofrecidas solo una puede seguir", () => {
    const cuerda = historia.cartas.slice(0, 2);
    const opciones = [
      historia.cartas[2]!,
      historia.cartas[0]!,
      carta("x", { vela: "alta", llama: "apagada", plato: "limpio" }),
      carta("y", { vela: "corta", llama: "apagada", plato: "manchado" }),
    ];
    const r = checkPredict({ level: 21, historia, cuerda, opciones, respuesta: historia.cartas[2]!.id });
    expect(r.siguen).toEqual([historia.cartas[2]!.id]);
    expect(r.ok).toBe(true);
  });

  it("una carta que repite un momento de la cuerda no puede seguir", () => {
    const cuerda = historia.cartas.slice(0, 2);
    const repetida = { ...cuerda[0]!, id: "repetida" };
    const r = checkPredict({ level: 22, historia, cuerda, opciones: [repetida], respuesta: "repetida" });
    expect(r.siguen).toEqual([]);
    expect(r.ok).toBe(false);
  });

  it("una carta que se parece pero no encaja se queda fuera (lo que pedirá el tramo 2)", () => {
    // Tramo 2: una carta casi igual a una de la mesa, cambiada en un solo rasgo, que no encaja en ningún sitio.
    // En el hielo: «el cubo es agua y el vaso está seco», que se parece a «el cubo acaba siendo agua» pero no puede
    // pasar: no hay agua sin vaso mojado.
    const hielo = HISTORIAS.find((h) => h.id === "hielo")!;
    const cartas = hielo.cartas.slice(0, 3);
    const parecida = carta("parecida", { hielo: "agua", vaso: "seco", plato: "seco" });
    const conParecida = [...cartas, parecida];
    const respuesta = cartas.map((c: { id: string }) => c.id);
    const r = checkLevel({ level: 11, historia: hielo, cartas: conParecida, respuesta });
    expect(r.ok).toBe(true);
    expect(r.largos[0]).toEqual(respuesta);
    // Y no vale colarla en el orden: el nivel no admitiría dos respuestas.
    const colada = checkLevel({ level: 11, historia: hielo, cartas: conParecida, respuesta: [...respuesta, "parecida"] });
    expect(colada.ok).toBe(false);
  });

  it("checkLevel acepta solo el orden de la tabla", () => {
    const cartas = historia.cartas.slice(0, 3);
    const bien = checkLevel({ level: 1, historia, cartas, respuesta: cartas.map((c: { id: string }) => c.id) });
    const mal = checkLevel({ level: 1, historia, cartas, respuesta: [...cartas].reverse().map((c: { id: string }) => c.id) });
    expect(bien.ok).toBe(true);
    expect(mal.ok).toBe(false);
  });
});
