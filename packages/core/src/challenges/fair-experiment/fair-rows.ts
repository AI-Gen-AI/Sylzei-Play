// Filas de la tabla aprobada (docs/specs/v0.7/familias/experimento-justo.md, versión 4).
// Cada fila lleva su frase y SOLO lo que la frase pide (AC-192): ni un detalle de más.
import type { ExperimentSettings } from "./compare-conditions.js";

export type FairRequires = Readonly<{
  changed?: readonly string[];
  changedCount?: number;
  changedNonInfluential?: number;
  alsoChanged?: readonly string[];
  growth?: string;
  attribution?: string;
  aLuz?: string;
}>;

export type FairRow = Readonly<{
  level: number;
  available: readonly string[];
  predict: boolean;
  ask: string;
  open: Readonly<{ a: ExperimentSettings; b: ExperimentSettings }>;
  requires: FairRequires;
}>;

export const ROWS: readonly FairRow[] = [
  { level: 1, available: ["agua"], predict: false, ask: "Que solo cambie el agua", open: { a: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" }, b: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" } }, requires: { changed: ["agua"] } },
  { level: 2, available: ["agua", "luz"], predict: false, ask: "Que solo cambie la luz", open: { a: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" }, b: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" } }, requires: { changed: ["luz"] } },
  { level: 3, available: ["agua"], predict: false, ask: "Que las dos macetas sean iguales", open: { a: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" }, b: { agua: "mucho", luz: "sombra", maceta: "roja", sitio: "ventana" } }, requires: { growth: "iguales" } },
  { level: 4, available: ["agua", "luz"], predict: false, ask: "Que solo cambie el agua y crezca más la A", open: { a: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" }, b: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" } }, requires: { changed: ["agua"], growth: "A" } },
  { level: 5, available: ["agua", "luz"], predict: false, ask: "Que solo cambie la luz y crezca más la A", open: { a: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" }, b: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" } }, requires: { changed: ["luz"], growth: "A" } },
  { level: 6, available: ["agua", "luz"], predict: false, ask: "Que las dos macetas sean iguales", open: { a: { agua: "mucho", luz: "sombra", maceta: "roja", sitio: "ventana" }, b: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" } }, requires: { growth: "iguales" } },
  { level: 7, available: ["agua", "luz"], predict: false, ask: "Que no se pueda saber si fue el agua o la luz", open: { a: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" }, b: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" } }, requires: { attribution: "no se sabe" } },
  { level: 8, available: ["agua", "luz"], predict: false, ask: "Que no se pueda saber cuál crecerá más", open: { a: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" }, b: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" } }, requires: { growth: "no se sabe" } },
  { level: 9, available: ["agua", "luz"], predict: false, ask: "Que no se pueda saber cuál crecerá más, con la A al sol", open: { a: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" }, b: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" } }, requires: { growth: "no se sabe", aLuz: "sol" } },
  { level: 10, available: ["agua", "luz"], predict: false, ask: "Que crezca más la A y no se sepa por cuál", open: { a: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" }, b: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" } }, requires: { growth: "A", attribution: "no se sabe" } },
  { level: 11, available: ["agua", "luz", "maceta"], predict: false, ask: "Cambia solo la maceta y mira qué pasa", open: { a: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" }, b: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" } }, requires: { changed: ["maceta"] } },
  { level: 12, available: ["agua", "luz", "maceta"], predict: false, ask: "Que se sepa que fue la luz, con la maceta distinta", open: { a: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" }, b: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" } }, requires: { alsoChanged: ["maceta"], attribution: "luz" } },
  { level: 13, available: ["agua", "luz", "maceta", "sitio"], predict: false, ask: "Que crezca más la A y se sepa que fue el agua", open: { a: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" }, b: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" } }, requires: { growth: "A", attribution: "agua" } },
  { level: 14, available: ["agua", "luz", "maceta", "sitio"], predict: false, ask: "Que crezcan igual aunque cambies algo", open: { a: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" }, b: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" } }, requires: { growth: "iguales" } },
  { level: 15, available: ["agua", "luz", "maceta", "sitio"], predict: false, ask: "Que crezca más la A aunque cambies también la maceta", open: { a: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" }, b: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" } }, requires: { alsoChanged: ["maceta"], growth: "A" } },
  { level: 16, available: ["agua", "luz", "maceta", "sitio"], predict: false, ask: "Cambia dos cosas que no influyan", open: { a: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" }, b: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" } }, requires: { changedNonInfluential: 2 } },
  { level: 17, available: ["agua", "luz", "maceta", "sitio"], predict: false, ask: "Que crezca más la B y no se sepa si fue el agua o la luz", open: { a: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" }, b: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" } }, requires: { growth: "B" } },
  { level: 18, available: ["agua", "luz", "maceta", "sitio"], predict: false, ask: "Que no se pueda saber cuál crecerá más", open: { a: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" }, b: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" } }, requires: { growth: "no se sabe" } },
  { level: 19, available: ["agua", "luz", "maceta", "sitio"], predict: false, ask: "Que no se pueda saber cuál crecerá más, con tres cosas cambiadas", open: { a: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" }, b: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" } }, requires: { changedCount: 3, growth: "no se sabe" } },
  { level: 20, available: ["agua", "luz", "maceta", "sitio"], predict: false, ask: "Especial: que crezca más la A y se sepa que fue la luz", open: { a: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" }, b: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" } }, requires: { growth: "A", attribution: "luz" } },
  { level: 21, available: [], predict: true, ask: "¿Cuál crecerá más?", open: { a: { agua: "mucho", luz: "sombra", maceta: "azul", sitio: "ventana" }, b: { agua: "poco", luz: "sombra", maceta: "azul", sitio: "ventana" } }, requires: {  } },
  { level: 22, available: [], predict: true, ask: "¿Cuál crecerá más?", open: { a: { agua: "poco", luz: "sombra", maceta: "azul", sitio: "ventana" }, b: { agua: "poco", luz: "sol", maceta: "azul", sitio: "ventana" } }, requires: {  } },
  { level: 23, available: [], predict: true, ask: "¿Cuál crecerá más y por qué?", open: { a: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "estante" }, b: { agua: "poco", luz: "sol", maceta: "roja", sitio: "estante" } }, requires: {  } },
  { level: 24, available: [], predict: true, ask: "¿Cuál crecerá más y por qué?", open: { a: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "estante" }, b: { agua: "poco", luz: "sombra", maceta: "azul", sitio: "estante" } }, requires: {  } },
  { level: 25, available: [], predict: true, ask: "¿Cuál crecerá más y por qué?", open: { a: { agua: "poco", luz: "sombra", maceta: "azul", sitio: "ventana" }, b: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" } }, requires: {  } },
  { level: 26, available: [], predict: true, ask: "¿Cuál crecerá más y por qué?", open: { a: { agua: "mucho", luz: "sombra", maceta: "roja", sitio: "ventana" }, b: { agua: "poco", luz: "sombra", maceta: "roja", sitio: "estante" } }, requires: {  } },
  { level: 27, available: [], predict: true, ask: "¿Cuál crecerá más y por qué?", open: { a: { agua: "poco", luz: "sombra", maceta: "azul", sitio: "estante" }, b: { agua: "poco", luz: "sol", maceta: "azul", sitio: "ventana" } }, requires: {  } },
  { level: 28, available: [], predict: true, ask: "¿Cuál crecerá más y por qué?", open: { a: { agua: "mucho", luz: "sol", maceta: "azul", sitio: "ventana" }, b: { agua: "poco", luz: "sombra", maceta: "azul", sitio: "ventana" } }, requires: {  } },
  { level: 29, available: [], predict: true, ask: "¿Cuál crecerá más?", open: { a: { agua: "mucho", luz: "sombra", maceta: "roja", sitio: "estante" }, b: { agua: "poco", luz: "sol", maceta: "roja", sitio: "estante" } }, requires: {  } },
  { level: 30, available: [], predict: true, ask: "¿Cuál crecerá más y por qué?", open: { a: { agua: "mucho", luz: "sombra", maceta: "azul", sitio: "estante" }, b: { agua: "poco", luz: "sol", maceta: "azul", sitio: "estante" } }, requires: {  } },
];
