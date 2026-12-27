/**
 * Zona sintética de prueba para 3.6.1.02. No es canon, no es la Biblioteca y no
 * se carga desde el registro de producto: solo la usan los tests.
 *
 * Sin arte (la escena no tiene capas), sin voz (no hay grabaciones) y sin retos
 * (la zona no declara ningún caso). Sirve para comprobar que un guion nuevo se
 * juega entero con los dos héroes el mismo día en que se escribe.
 */
export const ZONA_GRIS_SINTETICA = {
  formatVersion: 1,
  id: "gris-sintetica",
  scenes: {
    caja: {
      width: 800,
      height: 600,
      layers: [],
      walk: [[[0, 50], [100, 50], [100, 100], [0, 100]]],
      hero: { y: 60, height: 20, perUnit: 0 },
    },
  },
  places: {
    patio: { kind: "scene", sceneId: "caja" },
    mapa: { kind: "map" },
  },
  cast: ["max", "nova", "static"],
  story: {
    id: "story.gris",
    contentVersion: "0.1.0",
    title: "Zona en gris de prueba",
    bookChapter: 1,
    start: "llega",
    beats: [
      {
        id: "llega",
        place: "patio",
        kind: "WALK",
        spots: [
          {
            id: "piedra",
            label: "Piedra",
            at: [20, 65],
            stand: [20, 70],
            goal: { who: "hero", text: "Vamos a la piedra.", voice: { max: "max_m001", nova: "nova_n001" } },
            next: "charla",
          },
          {
            id: "mirador",
            label: "Mirador",
            at: [70, 65],
            stand: [70, 70],
            optional: true,
            lines: [{ who: "static", text: "Desde aquí se ve todo.", voice: "static_l001" }],
          },
        ],
      },
      {
        id: "charla",
        place: "patio",
        kind: "TALK",
        lines: [
          { who: "hero", text: "Ya estamos.", voice: { max: "max_m002", nova: "nova_n002" } },
          { who: "static", text: "Escucha bien.", voice: "static_l002" },
        ],
        next: "decide",
      },
      {
        id: "decide",
        place: "patio",
        kind: "CHOICE",
        ask: { who: "static", text: "¿Seguimos?", voice: "static_l003" },
        options: [
          { text: "Sí", next: "fin" },
          { text: "Mejor después", next: "fin" },
        ],
      },
      {
        id: "fin",
        place: "mapa",
        kind: "END",
        hook: { who: "hero", text: "Esto continúa.", voice: { max: "max_m003", nova: "nova_n003" } },
      },
    ],
  },
  challenges: [],
  voices: {},
  opens: [],
};
