import { BIBLIOTECA_CHALLENGES, BIBLIOTECA_STORY, BIBLIOTECA_VOICES } from "../content/biblioteca/guion";

/**
 * Biblioteca · zona en gris (WBS 3.6.1.02). La sala todavía no tiene arte: un suelo liso,
 * sin capas y sin carpeta de recursos. Los puntos donde se para el héroe son provisionales
 * y los fija el carril de arte; lo que no cambia es el guion ni los seis retos.
 */
const SALA = {
  width: 800, height: 600, layers: [],
  walk: [[[0, 45], [100, 45], [100, 100], [0, 100]]],
  hero: { y: 60, height: 20, perUnit: 0 },
};

export default {
  formatVersion: 1,
  id: "biblioteca",
  scenes: { sala: SALA },
  places: { biblioteca: { kind: "scene", sceneId: "sala" } },
  cast: ["max", "nova"],
  story: BIBLIOTECA_STORY,
  challenges: [...BIBLIOTECA_CHALLENGES],
  voices: BIBLIOTECA_VOICES,
  opens: [],
};
