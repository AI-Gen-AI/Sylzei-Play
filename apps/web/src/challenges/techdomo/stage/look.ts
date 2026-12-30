import * as THREE from "three";

import { MEDIDAS } from "../scene/medidas.js";

/** Madera, verde azulado y blanco roto: los colores de la maqueta. */
export const LOOK = {
  madera: "#7a5230",
  maderaOscura: "#4a301c",
  verde: "#1f5f63",
  verdeClaro: "#2d7d80",
  blanco: "#f4efe3",
  tinta: "#22303a",
  piezas: ["#2f66d6", "#e89422", "#f49ac4"] as const,
} as const;

export type Mood = "sleep" | "look" | "wrong" | "happy";
export type Place = "LEFT" | "RIGHT" | "UNSURE";

const L = MEDIDAS.bandejas.izquierda, R = MEDIDAS.bandejas.derecha;
export const CASA = { x: MEDIDAS.caja.x, z: MEDIDAS.caja.z };
export const BOTON = new THREE.Vector3(0, 0.3, -2.3);

/**
 * El sitio de cada personaje: la maqueta los pone de pie sobre sus tarimas, en el borde de atrás.
 * Aquí se dibuja el hueco, no la figura: el arte no entra sin aprobar.
 */
export const HUECO = {
  LEFT: { x: -3.4, z: 4.05, r: 0.46 },
  RIGHT: { x: 3.4, z: 4.05, r: 0.46 },
} as const;

/** El estante de «no se puede saber»: en la misma caja, a la derecha. */
// El estante tiene que caber lo que el nivel pide (hasta tres piezas) y seguir viéndose y tocándose.
export const SHELF = { x: CASA.x - 2.95, z: CASA.z - 0.1, w: 2.0, d: 1.8 } as const;
export const trayCenter = (place: Place): THREE.Vector3 => {
  if (place === "UNSURE") return new THREE.Vector3(SHELF.x, 0.16, SHELF.z);
  const [x0, x1, z0, z1] = place === "LEFT" ? L : R;
  return new THREE.Vector3((x0 + x1) / 2, 0.16, (z0 + z1) / 2);
};
export const traySize = (place: Place): [number, number] => {
  if (place === "UNSURE") return [SHELF.w, SHELF.d];
  const [x0, x1, z0, z1] = place === "LEFT" ? L : R;
  return [x1 - x0, z1 - z0];
};
/** La caja: tres por fila, con sitio de sobra para que no se tapen. */
export const boxSlot = (order: number): THREE.Vector3 =>
  new THREE.Vector3(CASA.x + ((order % 3) - 1) * 1.45, 0.22, CASA.z + (Math.floor(order / 3) - 0.5) * 1.35);

/**
 * Las piezas de una bandeja, repartidas en su ancho: dos por fila como mucho y, si son más,
 * una fila más atrás. `total` es cuántas van en esa bandeja, para que se repartan sin pisarse.
 */
export const traySlot = (place: Place, order: number, total = 1): THREE.Vector3 => {
  const c = trayCenter(place);
  const [w, d] = traySize(place);
  const n = Math.max(1, total);
  // En la bandeja ancha caben tres en fila; en la estrecha (la redonda), dos y una más detrás.
  const cols = n <= 1 ? 1 : w >= 2.9 ? 3 : 2;
  const rows = Math.ceil(n / cols);
  const pasoX = Math.min(1.05, (w - 0.25) / cols);
  const pasoZ = Math.min(0.95, (d - 0.2) / rows);
  const fila = Math.floor(order / cols), col = order % cols;
  return new THREE.Vector3(
    c.x + (col - (cols - 1) / 2) * pasoX,
    0.24,
    c.z + (fila - (rows - 1) / 2) * pasoZ,
  );
};
