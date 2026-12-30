/**
 * Los niveles 21 a 30: dos puentes que aguantan casi lo mismo y una sola prueba para saber cuál cumple
 * el cartel. Una prueba que pasan los dos, o en la que caen los dos, no dice nada.
 */
import { check, type Prueba, type Puente } from "./duel.js";

/** Las pruebas que separan a los dos puentes: uno aguanta y el otro no. */
export function pruebasQueSeparan(a: Puente, b: Puente): Prueba[] {
  const todas: readonly Prueba[] = ["C0", "C1", "C2", "C3", "B2", "B3", "L"];
  return todas.filter((prueba) => check(a, prueba).aguanta !== check(b, prueba).aguanta);
}

/** Si la prueba elegida sirve para saber cuál cumple el cartel, y cuál lo cumple. */
export function cualCumple(
  a: Puente, b: Puente, prueba: Prueba, cartel: readonly Prueba[],
): { sirve: boolean; cumple: "a" | "b" | null } {
  const ca = check(a, prueba).aguanta, cb = check(b, prueba).aguanta;
  if (ca === cb) return { sirve: false, cumple: null };
  const ganaA = cartel.every((q) => check(a, q).aguanta);
  const ganaB = cartel.every((q) => check(b, q).aguanta);
  if (ganaA === ganaB) return { sirve: false, cumple: null };
  return { sirve: true, cumple: ganaA ? "a" : "b" };
}
