/**
 * El viento de los niveles 11 a 20: se lleva las tablas de un hueco de 3 o más cuando ninguno de sus
 * dos lados es piedra ni orilla. Después de mirar el viento se mira la prueba, como siempre.
 */
import { check, type Prueba, type Puente, type Resultado, type Tramo } from "./duel.js";

const sostenes = (p: Puente): number[] => {
  const sitios = new Set<number>([0, 6]);
  for (const a of p.apoyos) sitios.add(a.sitio);
  if (p.fijo) sitios.add(p.fijo);
  return [...sitios].sort((a, b) => a - b);
};

const esPiedra = (p: Puente, sitio: number): boolean =>
  sitio === 0 || sitio === 6 || p.fijo === sitio || p.apoyos.some((a) => a.sitio === sitio && a.que === "p");

/** Los tramos que se lleva el viento. */
export function viento(p: Puente): Tramo[] {
  const s = sostenes(p);
  const caen: Tramo[] = [];
  for (let i = 1; i < s.length; i++) {
    const desde = s[i - 1]!, hasta = s[i]!;
    if (hasta - desde >= 3 && !esPiedra(p, desde) && !esPiedra(p, hasta)) caen.push({ desde, hasta });
  }
  return caen;
}

/** La prueba, con el viento delante: si el viento se lleva algo, el puente ya no aguanta. */
export function checkConViento(p: Puente, prueba: Prueba): Resultado {
  const volado = viento(p);
  if (volado.length) {
    // El viento se lleva las tablas del tramo: caen los apoyos de sus dos extremos que no son orilla.
    const apoyos = [...new Set(volado.flatMap((t) => [t.desde, t.hasta]))].filter((s) => s >= 1 && s <= 5).sort((a, b) => a - b);
    return { aguanta: false, caen: volado, apoyos };
  }
  return check(p, prueba);
}
