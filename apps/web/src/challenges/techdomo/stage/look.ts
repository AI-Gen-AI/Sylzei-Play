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
export const boxSlot = (order: number): THREE.Vector3 =>
  new THREE.Vector3(CASA.x + ((order % 3) - 1) * 1.05, 0.22, CASA.z + (Math.floor(order / 3) - 0.5) * 0.95);
export const traySlot = (place: Place, order: number): THREE.Vector3 => {
  const c = trayCenter(place);
  const [w, d] = traySize(place);
  return new THREE.Vector3(c.x + ((order % 2) - 0.5) * Math.min(1.1, w / 2.2), 0.22, c.z + (Math.floor(order / 2) - 0.5) * Math.min(1.1, d / 2.2));
};
