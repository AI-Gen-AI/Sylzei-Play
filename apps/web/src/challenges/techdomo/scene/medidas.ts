/**
 * Las medidas de la maqueta aprobada (`docs/specs/v0.7/maqueta-techdomo/codigo/medidas.json`).
 * Se copian aquí porque `docs/` no entra en el paquete; si cambian allí, se cambian aquí.
 * Unidades de la maqueta: la mesa mide 9 de ancho (T) y 16 de fondo (TD).
 */
export const MEDIDAS = {
  mesa: { ancho: 9, fondo: 16 },
  bandejas: { izquierda: [-5, -1.85, 1.02, 3], derecha: [2.85, 5.1, 1.02, 3], borde: 0.22 },
  caja: { x: 0, z: -3.86, ancho: 3.2, fondo: 1.6 },
  maquina: { ancho: 3.4, alto: 2.2, fondo: 1.6, z: 5.4 },
  pieza: 1.1,
  camara: { x: 0, y: 6.4, z: -8.6, mira: [0, 0.6, 1.2] as const, campo: 42 },
} as const;
