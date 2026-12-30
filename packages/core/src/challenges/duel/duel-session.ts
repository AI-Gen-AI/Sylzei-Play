/**
 * La partida seguida del duelo: qué hay puesto, qué se prueba y qué pasa al fallar.
 * Fallar no quita nada: el puente se queda como estaba. El pilar antiguo es de cada nivel.
 */
import { check, type Apoyo, type Prueba, type Puente, type Resultado, type Sitio } from "./duel.js";
import { NIVELES_DUELO, type NivelDuelo } from "./duel-levels.js";

export interface Intento {
  readonly prueba: Prueba;
  readonly caen: Resultado["caen"];
}

export interface SesionDuelo {
  readonly nivel: NivelDuelo;
  readonly puestos: readonly Apoyo[];
  readonly intentos: readonly Intento[];
}

export const empieza = (nivel: number): SesionDuelo => {
  const fila = NIVELES_DUELO.find((n) => n.nivel === nivel);
  if (!fila) throw new RangeError(`duelo.nivel: ${nivel}`);
  return { nivel: fila, puestos: [], intentos: [] };
};

/** El puente que hay ahora: lo puesto más el pilar del nivel, y nada más. */
export const puente = (s: SesionDuelo): Puente => ({
  apoyos: s.puestos,
  ...(s.nivel.fijo ? { fijo: s.nivel.fijo } : {}),
});

const libres = (s: SesionDuelo) => {
  const usados = new Set<number>([...(s.nivel.fijo ? [s.nivel.fijo] : []), ...s.puestos.map((a) => a.sitio)]);
  const quedan = {
    m: s.nivel.piezas.m - s.puestos.filter((a) => a.que === "m").length,
    p: s.nivel.piezas.p - s.puestos.filter((a) => a.que === "p").length,
  };
  return { usados, quedan };
};

/** Pone un apoyo si hay pieza de ese tipo y el sitio está libre. Si no, la partida no cambia. */
export const coloca = (s: SesionDuelo, apoyo: Apoyo): SesionDuelo => {
  const { usados, quedan } = libres(s);
  if (usados.has(apoyo.sitio) || quedan[apoyo.que] <= 0) return s;
  return { ...s, puestos: [...s.puestos, apoyo] };
};

export const quita = (s: SesionDuelo, sitio: Sitio): SesionDuelo =>
  s.puestos.some((a) => a.sitio === sitio) ? { ...s, puestos: s.puestos.filter((a) => a.sitio !== sitio) } : s;

/** Prueba el puente. Si falla, se apunta lo que cae y el puente se queda como estaba. */
export const comprueba = (s: SesionDuelo, prueba: Prueba): { sesion: SesionDuelo; resultado: Resultado } => {
  const resultado = check(puente(s), prueba);
  return { sesion: { ...s, intentos: [...s.intentos, { prueba, caen: resultado.caen }] }, resultado };
};

/** Pasa al nivel siguiente con la caja llena y solo el pilar del nivel nuevo. */
export const siguiente = (s: SesionDuelo): SesionDuelo => empieza(s.nivel.nivel + 1);
