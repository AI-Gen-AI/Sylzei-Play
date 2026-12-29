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

/** El estante de «no se puede saber»: en la misma caja, a la derecha. */
export const SHELF = { x: CASA.x - 2.75, z: CASA.z - 0.15, w: 1.4, d: 1.3 } as const;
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
  // Si la bandeja es estrecha (la redonda), las piezas van en columna: dos no caben de lado.
  const cols = n <= 1 ? 1 : w < 2.6 ? 1 : n <= 4 ? 2 : 3;
  const rows = Math.ceil(n / cols);
  const pasoX = Math.min(1.5, (w - 0.4) / cols);
  const pasoZ = Math.min(1.15, (d - 0.3) / rows);
  const fila = Math.floor(order / cols), col = order % cols;
  return new THREE.Vector3(
    c.x + (col - (cols - 1) / 2) * pasoX,
    0.24,
    c.z + (fila - (rows - 1) / 2) * pasoZ,
  );
};
